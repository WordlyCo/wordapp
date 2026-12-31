"""How hard the words are for each player: the level check and moving up."""

import random
from typing import List

import asyncpg
from fastapi import Depends

from app.config.db import get_pool
from app.models.levels import (
    CHECK_LENGTH,
    CheckAnswer,
    CheckQuestion,
    CheckStep,
    Level,
)
from app.services.games import LEARNED, TOP_LEVEL, WORDS_TO_MOVE_UP, PlayerError

NAMES = [
    "Newcomer",
    "Explorer",
    "Storyteller",
    "Traveler",
    "Thinker",
    "Debater",
    "Critic",
    "Scholar",
    "Expert",
    "Wordmaster",
]
FIRST_CHECK_LEVEL = 4
# How far each answer moves the check. It takes big steps first, then settles.
STEPS = [2, 2] + [1] * (CHECK_LENGTH - 2)
SETTLED = 5

def clamp(level: int) -> int:
    return max(1, min(TOP_LEVEL, level))


def check_levels(results: List[bool]) -> List[int]:
    """The level of every question asked so far, and of the next one."""
    levels = [FIRST_CHECK_LEVEL]
    for step, right in zip(STEPS, results):
        levels.append(clamp(levels[-1] + (step if right else -step)))
    return levels


def final_level(results: List[bool]) -> int:
    """Where the check settled: the average of the last few levels."""
    last = check_levels(results)[-SETTLED:]
    return clamp(round(sum(last) / len(last)))


class LevelService:
    def __init__(self, pool: asyncpg.Pool):
        self.pool = pool

    async def get(self, user_id: int) -> Level:
        row = await self.pool.fetchrow(
            f"""SELECT COALESCE(u.word_level, 1) AS level, {LEARNED} AS learned
            FROM user_preferences u WHERE u.user_id = $1""",
            user_id,
        )
        return Level(
            level=row["level"],
            name=NAMES[row["level"] - 1],
            top_level=TOP_LEVEL,
            learned=min(row["learned"], WORDS_TO_MOVE_UP),
            needed=WORDS_TO_MOVE_UP,
        )

    async def skip_check(self, user_id: int) -> Level:
        """Start from the easiest words. Never lowers a level already set."""
        await self.pool.execute(
            """UPDATE user_preferences SET word_level = 1
            WHERE user_id = $1 AND word_level IS NULL""",
            user_id,
        )
        return await self.get(user_id)

    async def check(self, user_id: int, answers: List[CheckAnswer]) -> CheckStep:
        word_ids = [answer.word_id for answer in answers]
        if len(set(word_ids)) != len(word_ids):
            raise PlayerError("Something got mixed up. Please start again.")
        meanings = {
            row["id"]: row["definition"]
            for row in await self.pool.fetch(
                "SELECT id, definition FROM words WHERE id = ANY($1)", word_ids
            )
        }
        results = [meanings.get(a.word_id) == a.answer for a in answers]

        if len(answers) < CHECK_LENGTH:
            question = await self._ask(check_levels(results)[-1], word_ids)
            if question:
                return CheckStep(number=len(answers) + 1, question=question)
        await self.pool.execute(
            "UPDATE user_preferences SET word_level = $2 WHERE user_id = $1",
            user_id,
            final_level(results),
        )
        return CheckStep(number=len(answers), result=await self.get(user_id))

    async def _ask(self, level: int, asked: List[int]) -> CheckQuestion | None:
        row = await self.pool.fetchrow(
            """SELECT w.id, w.word, q.options
            FROM words w JOIN quizzes q ON q.word_id = w.id
            WHERE w.definition = ANY(q.options) AND w.id <> ALL($2::int[])
            ORDER BY ABS(w.level - $1), RANDOM() LIMIT 1""",
            level,
            asked,
        )
        if not row:
            return None
        options = random.sample(row["options"], len(row["options"]))
        return CheckQuestion(word_id=row["id"], word=row["word"], options=options)


async def get_level_service(pool: asyncpg.Pool = Depends(get_pool)) -> LevelService:
    return LevelService(pool)

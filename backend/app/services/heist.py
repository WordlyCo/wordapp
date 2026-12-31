"""Word Heist: one word a day, the same for everyone, guessed from clues."""

import re
from datetime import date, datetime, time, timedelta, timezone
from typing import List

import asyncpg
from fastapi import Depends

from app.config.db import get_pool
from app.models.heist import Heist, HeistClue
from app.models.word import Word
from app.services.users import UserService, get_user_service

DIAMONDS_PER_CLUE_LEFT = 2
MAX_USAGE_SCORE = 5


class HeistError(Exception):
    """The guess can't be used. The message is safe to show."""


class NoWordsError(Exception):
    pass


def today() -> date:
    return datetime.now(timezone.utc).date()


def hide_word(word: str, text: str) -> str:
    """Blank out the word and its other forms: cite, cites, cited, citing."""
    stem = word[:-1] if len(word) > 3 and word[-1] in "ey" else word
    return re.sub(rf"\b{re.escape(stem)}\w*", "_____", text, flags=re.IGNORECASE)


def make_clues(word: Word) -> List[HeistClue]:
    """From hardest to easiest. Clues the word has no material for are left out."""
    sentence = next(iter(word.examples or []), None)
    letters = f"Starts with {word.word[0].upper()} and has {len(word.word)} letters"
    clues = [
        ("opposite", ", ".join(word.antonyms or [])),
        ("similar", ", ".join(word.synonyms or [])),
        ("sentence", sentence),
        ("meaning", word.definition),
    ]
    return [
        HeistClue(kind=kind, text=hide_word(word.word, text))
        for kind, text in clues
        if text
    ] + [HeistClue(kind="letters", text=letters)]


def clean(guess: str) -> str:
    return " ".join(guess.lower().split())


class HeistService:
    def __init__(self, pool: asyncpg.Pool, user_service: UserService):
        self.pool = pool
        self.user_service = user_service

    async def get_today(self, user_id: int) -> Heist:
        day = today()
        word = await self._get_daily_word(day)
        play = await self.pool.fetchrow(
            "SELECT * FROM heist_plays WHERE user_id = $1 AND day = $2", user_id, day
        )
        return await self._describe(day, word, play)

    async def guess(self, user_id: int, day: date, guess: str) -> Heist:
        if day != today():
            raise HeistError("A new word is out. Let's crack that one!")
        word = await self._get_daily_word(day)
        total = len(make_clues(word))
        guess = clean(guess)

        async with self.pool.acquire() as connection, connection.transaction():
            await connection.execute(
                """INSERT INTO heist_plays (user_id, day) VALUES ($1, $2)
                ON CONFLICT DO NOTHING""",
                user_id,
                day,
            )
            # The lock makes a double tap wait, so it can't be paid twice.
            play = await connection.fetchrow(
                """SELECT * FROM heist_plays
                WHERE user_id = $1 AND day = $2 FOR UPDATE""",
                user_id,
                day,
            )
            if play["finished_at"]:
                raise HeistError("You already finished today's heist.")
            if guess and guess in play["guesses"]:
                raise HeistError("You already tried that word.")

            solved = guess == clean(word.word)
            guesses = [*play["guesses"], guess]
            finished = solved or len(guesses) >= total
            reward = self._reward(total, len(play["guesses"])) if solved else 0
            play = await connection.fetchrow(
                """UPDATE heist_plays SET guesses = $3, solved = $4, reward = $5,
                    finished_at = CASE WHEN $6 THEN now() END
                WHERE user_id = $1 AND day = $2 RETURNING *""",
                user_id,
                day,
                guesses,
                solved,
                reward,
                finished,
            )
            if finished:
                await self._collect(connection, user_id, word.id, solved, reward)

        if finished:
            await self.user_service.update_user_streak(user_id)
        return await self._describe(day, word, play)

    @staticmethod
    def _reward(total_clues: int, turns_used: int) -> int:
        return DIAMONDS_PER_CLUE_LEFT * (total_clues - turns_used)

    @staticmethod
    async def _collect(connection, user_id, word_id, solved, reward) -> None:
        """Add the word to the player's collection and pay the reward."""
        await connection.execute(
            """INSERT INTO word_progress
                (user_id, word_id, recognition_mastery_score, usage_mastery_score,
                 practice_count, success_count)
            VALUES ($1, $2, 0, $3, 1, $3)
            ON CONFLICT (user_id, word_id) DO UPDATE SET
                usage_mastery_score = GREATEST(
                    word_progress.usage_mastery_score,
                    LEAST(word_progress.usage_mastery_score + $3, $4)
                ),
                practice_count = word_progress.practice_count + 1,
                success_count = word_progress.success_count + $3,
                updated_at = CURRENT_TIMESTAMP""",
            user_id,
            word_id,
            int(solved),
            MAX_USAGE_SCORE,
        )
        await connection.execute(
            "UPDATE user_stats SET diamonds = diamonds + $2 WHERE user_id = $1",
            user_id,
            reward,
        )

    async def _get_daily_word(self, day: date) -> Word:
        query = """SELECT w.* FROM daily_words d JOIN words w ON w.id = d.word_id
            WHERE d.day = $1"""
        record = await self.pool.fetchrow(query, day)
        if not record:
            # The first player of the day picks; words not used lately go first.
            await self.pool.execute(
                """INSERT INTO daily_words (day, word_id)
                SELECT $1, w.id FROM words w
                LEFT JOIN daily_words d ON d.word_id = w.id
                GROUP BY w.id
                ORDER BY MAX(d.day) NULLS FIRST, RANDOM()
                LIMIT 1
                ON CONFLICT DO NOTHING""",
                day,
            )
            record = await self.pool.fetchrow(query, day)
        if not record:
            raise NoWordsError()
        return Word(**record)

    async def _describe(self, day: date, word: Word, play) -> Heist:
        clues = make_clues(word)
        guesses = list(play["guesses"]) if play else []
        finished = bool(play and play["finished_at"])
        solvers = await self.pool.fetchval(
            "SELECT COUNT(*) FROM heist_plays WHERE day = $1 AND solved", day
        )
        return Heist(
            day=day,
            next_at=datetime.combine(day + timedelta(days=1), time(), timezone.utc),
            clues=clues if finished else clues[: len(guesses) + 1],
            total_clues=len(clues),
            guesses=guesses,
            finished=finished,
            solved=bool(play and play["solved"]),
            reward=play["reward"] if play else 0,
            next_reward=0 if finished else self._reward(len(clues), len(guesses)),
            solvers=solvers,
            word=word if finished else None,
        )


async def get_heist_service(
    pool: asyncpg.Pool = Depends(get_pool),
    user_service: UserService = Depends(get_user_service),
) -> HeistService:
    return HeistService(pool, user_service)

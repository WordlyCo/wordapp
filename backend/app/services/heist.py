"""Word Heist: one word a day, the same for everyone, guessed from clues."""

import re
from datetime import date, datetime, time, timedelta, timezone
from typing import List

import asyncpg
from fastapi import Depends

from app.config.db import get_pool
from app.models.heist import Heist, HeistClue
from app.models.word import Word
from app.services.games import (
    NoWordsError,
    PlayerError,
    collect_word,
    pay,
    today,
    word_stem,
)
from app.services.users import UserService, get_user_service

FULL_REWARD = 50
CLUE_COST = 10
# Everyone gets the same word, so it's neither too easy nor too rare.
HEIST_LEVELS = (3, 7)


def hide_word(word: str, text: str) -> str:
    """Blank out the word and its other forms: cite, cites, cited, citing."""
    return re.sub(rf"\b{re.escape(word_stem(word))}\w*", "_____", text, flags=re.IGNORECASE)


def make_clues(word: Word) -> List[HeistClue]:
    """From hardest to easiest. Clues the word has no material for are left out."""
    sentence = next(iter(word.examples or []), None)
    # The boxes for the guess already show how long it is.
    letters = f"Starts with {word.word[0].upper()} and ends with {word.word[-1].upper()}"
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
            raise PlayerError("A new word is out. Let's crack that one!")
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
                raise PlayerError("You already finished today's heist.")
            if guess and guess in play["guesses"]:
                raise PlayerError("You already tried that word.")

            solved = guess == clean(word.word)
            guesses = [*play["guesses"], guess]
            finished = solved or len(guesses) >= total
            reward = self._reward(len(play["guesses"])) if solved else 0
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
                await collect_word(
                    connection, user_id, word.id, solved, "usage_mastery_score"
                )
                await pay(connection, user_id, reward)

        if finished:
            await self.user_service.update_user_streak(user_id)
        return await self._describe(day, word, play)

    @staticmethod
    def _reward(turns_used: int) -> int:
        return max(CLUE_COST, FULL_REWARD - CLUE_COST * turns_used)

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
                ORDER BY MAX(d.day) NULLS FIRST,
                    w.level BETWEEN $2 AND $3 DESC, RANDOM()
                LIMIT 1
                ON CONFLICT DO NOTHING""",
                day,
                *HEIST_LEVELS,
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
            letters=len(word.word),
            guesses=guesses,
            finished=finished,
            solved=bool(play and play["solved"]),
            reward=play["reward"] if play else 0,
            next_reward=0 if finished else self._reward(len(guesses)),
            solvers=solvers,
            word=word if finished else None,
        )


async def get_heist_service(
    pool: asyncpg.Pool = Depends(get_pool),
    user_service: UserService = Depends(get_user_service),
) -> HeistService:
    return HeistService(pool, user_service)

"""Fake or Fact: is this the word's real meaning, or did a friend make it up?"""

import random
import re
from typing import List, Optional

import asyncpg
from fastapi import Depends

from app.config.db import get_pool
from app.models.games import FakeCard, FakeResult, WordToFake
from app.services.friends import FRIEND_IDS
from app.services.games import PlayerError, collect_word, pay, today, word_stem
from app.services.text_filter import is_offensive
from app.services.users import UserService, get_user_service

CARDS_PER_ROUND = 10
CORRECT_REWARD = 1
FOOLED_REWARD = 1
# Levels between the word and the player; one either way makes no difference.
HOW_FAR = """GREATEST(1, ABS(w.level - (
    SELECT COALESCE(word_level, 1) FROM user_preferences WHERE user_id = $1)))"""


def tidy(definition: str) -> str:
    """Written like our own definitions, so style doesn't give a fake away."""
    text = " ".join(definition.split()).rstrip(".! ")
    return text[:1].lower() + text[1:]


class FakeService:
    def __init__(self, pool: asyncpg.Pool, user_service: UserService):
        self.pool = pool
        self.user_service = user_service

    async def get_round(self, user_id: int) -> List[FakeCard]:
        """Words not answered today: friends' fakes and own words come first."""
        rows = await self.pool.fetch(
            f"""WITH round AS MATERIALIZED (
            SELECT w.*, f.fake FROM words w
            LEFT JOIN word_progress p ON p.word_id = w.id AND p.user_id = $1
            LEFT JOIN LATERAL (
                SELECT d.definition AS fake FROM fake_definitions d
                WHERE d.word_id = w.id AND d.author_id IN ({FRIEND_IDS})
                  AND NOT EXISTS (SELECT 1 FROM fake_answers a
                                  WHERE a.fake_id = d.id AND a.user_id = $1)
                ORDER BY RANDOM() LIMIT 1
            ) f ON TRUE
            WHERE NOT EXISTS (SELECT 1 FROM fake_answers a
                WHERE a.user_id = $1 AND a.word_id = w.id AND a.day = $2)
            ORDER BY f.fake IS NULL, p.word_id IS NULL, {HOW_FAR}, RANDOM()
            LIMIT $3
            )
            SELECT w.id, w.word, w.part_of_speech, w.definition, w.fake, o.other
            FROM round w
            LEFT JOIN LATERAL (
                SELECT x.definition AS other FROM words x
                WHERE x.definition <> w.definition
                  -- A close meaning would make the card unfair.
                  AND NOT (x.word::text || COALESCE(x.synonyms, '{{}}'))
                      && (w.word::text || COALESCE(w.synonyms, '{{}}'))
                ORDER BY x.part_of_speech IS NOT DISTINCT FROM w.part_of_speech DESC,
                    ABS(x.level - w.level) > 1, RANDOM()
                LIMIT 1
            ) o ON TRUE""",
            user_id,
            today(),
            CARDS_PER_ROUND,
        )
        cards = [
            FakeCard(
                word_id=row["id"],
                word=row["word"],
                part_of_speech=row["part_of_speech"],
                definition=(random.random() < 0.5 and (row["fake"] or row["other"]))
                or row["definition"],
            )
            for row in rows
        ]
        random.shuffle(cards)
        return cards

    async def answer(
        self, user_id: int, word_id: int, definition: str, said_fact: bool
    ) -> FakeResult:
        real = await self.pool.fetchval(
            "SELECT definition FROM words WHERE id = $1", word_id
        )
        if real is None:
            raise PlayerError("That word is gone. Try the next one.")
        fact = definition == real
        fake = None
        if not fact:
            fake = await self.pool.fetchrow(
                f"""SELECT d.id, d.author_id, u.username
                FROM fake_definitions d JOIN users u ON u.id = d.author_id
                WHERE d.word_id = $2 AND d.definition = $3
                  AND d.author_id IN ({FRIEND_IDS})
                LIMIT 1""",
                user_id,
                word_id,
                definition,
            )
            if not fake and not await self.pool.fetchval(
                "SELECT EXISTS (SELECT 1 FROM words WHERE definition = $1)", definition
            ):
                raise PlayerError("That card has changed. Try the next one.")

        correct = said_fact == fact
        reward = CORRECT_REWARD if correct else 0
        async with self.pool.acquire() as connection, connection.transaction():
            added = await connection.execute(
                """INSERT INTO fake_answers (user_id, word_id, day, fake_id, correct)
                VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING""",
                user_id,
                word_id,
                today(),
                fake["id"] if fake else None,
                correct,
            )
            if added == "INSERT 0 0":
                raise PlayerError("You already answered that word today.")
            await collect_word(
                connection, user_id, word_id, correct, "recognition_mastery_score"
            )
            await pay(connection, user_id, reward)
            if fake and not correct:
                await pay(connection, fake["author_id"], FOOLED_REWARD)
        await self.user_service.update_user_streak(user_id)
        return FakeResult(
            correct=correct,
            fact=fact,
            definition=real,
            author=fake["username"] if fake else None,
            author_id=fake["author_id"] if fake else None,
            fake_id=fake["id"] if fake else None,
            reward=reward,
        )

    async def get_word_to_fake(self, user_id: int) -> Optional[WordToFake]:
        row = await self.pool.fetchrow(
            f"""SELECT w.id AS word_id, w.word, w.part_of_speech, w.definition
            FROM words w
            LEFT JOIN word_progress p ON p.word_id = w.id AND p.user_id = $1
            WHERE NOT EXISTS (SELECT 1 FROM fake_definitions d
                WHERE d.author_id = $1 AND d.word_id = w.id)
            ORDER BY p.word_id IS NULL, {HOW_FAR}, RANDOM() LIMIT 1""",
            user_id,
        )
        return WordToFake(**row) if row else None

    async def write_fake(
        self, user_id: int, word_id: int, definition: str
    ) -> Optional[WordToFake]:
        """Save it, and hand back the next word to fake."""
        word = await self.pool.fetchrow(
            "SELECT word, definition FROM words WHERE id = $1", word_id
        )
        if word is None:
            raise PlayerError("That word is gone.")
        text = tidy(definition)
        if len(text) < 5:
            raise PlayerError("Make it a bit longer.")
        if text.lower() == tidy(word["definition"]).lower():
            raise PlayerError("That's the real meaning. Make one up!")
        if re.search(rf"\b{re.escape(word_stem(word['word']))}", text, re.IGNORECASE):
            raise PlayerError("Don't use the word itself.")
        if is_offensive(text):
            raise PlayerError("Let's keep it friendly. Try another one.")
        saved = await self.pool.execute(
            """INSERT INTO fake_definitions (word_id, author_id, definition)
            VALUES ($1, $2, $3) ON CONFLICT DO NOTHING""",
            word_id,
            user_id,
            text,
        )
        if saved == "INSERT 0 0":
            raise PlayerError("You already wrote a fake for that word.")
        return await self.get_word_to_fake(user_id)


async def get_fake_service(
    pool: asyncpg.Pool = Depends(get_pool),
    user_service: UserService = Depends(get_user_service),
) -> FakeService:
    return FakeService(pool, user_service)

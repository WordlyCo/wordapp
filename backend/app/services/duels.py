"""Sentence Duel: two friends each use the same word, and AI scores them."""

import re
from typing import Optional

import asyncpg
from fastapi import Depends

from app.config.db import get_pool
from app.config.env import env
from app.models.games import Duel, Duels, ScoredSentence
from app.services import sentence_scorer
from app.services.friends import FRIEND_IDS
from app.services.games import (
    NoWordsError,
    PlayerError,
    collect_word,
    pay,
    today,
    word_stem,
)
from app.services.safety import hidden
from app.services.text_filter import is_offensive
from app.services.users import UserService, get_user_service

WIN_REWARD = 5
DRAW_REWARD = 2
GOOD_SCORE = 60
SHOWN = 20

DUEL_QUERY = f"""
    SELECT d.id, d.finished_at, d.word_id, w.word, w.part_of_speech, w.definition,
        u.username AS opponent, u.id AS opponent_id,
        m.sentence AS my_sentence, m.score AS my_score, m.reason AS my_reason,
        t.sentence AS their_sentence, t.score AS their_score, t.reason AS their_reason
    FROM duels d
    JOIN words w ON w.id = d.word_id
    JOIN users u ON u.id =
        CASE WHEN d.challenger_id = $1 THEN d.opponent_id ELSE d.challenger_id END
    LEFT JOIN duel_sentences m ON m.duel_id = d.id AND m.user_id = $1
    LEFT JOIN duel_sentences t ON t.duel_id = d.id AND t.user_id = u.id
    WHERE $1 IN (d.challenger_id, d.opponent_id) AND NOT {hidden('u.id')}
"""


def rewards(mine: int, theirs: int) -> tuple[str, int]:
    if mine == theirs:
        return "draw", DRAW_REWARD
    return ("won", WIN_REWARD) if mine > theirs else ("lost", 0)


def describe(row) -> Duel:
    finished = row["finished_at"] is not None
    result, reward = (
        rewards(row["my_score"], row["their_score"]) if finished else (None, 0)
    )

    def scored(side: str) -> Optional[ScoredSentence]:
        if row[f"{side}_score"] is None:
            return None
        return ScoredSentence(
            sentence=row[f"{side}_sentence"],
            score=row[f"{side}_score"],
            reason=row[f"{side}_reason"],
        )

    return Duel(
        id=row["id"],
        word=row["word"],
        part_of_speech=row["part_of_speech"],
        definition=row["definition"],
        opponent=row["opponent"],
        mine=scored("my"),
        # Kept secret until both have played, so nobody can copy.
        theirs=scored("their") if finished else None,
        opponent_played=row["their_score"] is not None,
        result=result,
        reward=reward,
    )


class DuelService:
    def __init__(self, pool: asyncpg.Pool, user_service: UserService):
        self.pool = pool
        self.user_service = user_service

    async def list(self, user_id: int) -> Duels:
        rows = await self.pool.fetch(
            DUEL_QUERY
            + "ORDER BY d.finished_at IS NOT NULL, d.finished_at DESC, d.id DESC "
            "LIMIT $2",
            user_id,
            SHOWN,
        )
        used = await self.pool.fetchval(
            "SELECT used FROM sentence_checks WHERE user_id = $1 AND day = $2",
            user_id,
            today(),
        )
        return Duels(
            available=sentence_scorer.is_available(),
            sentences_left=max(0, env.daily_sentence_limit - (used or 0)),
            duels=[describe(row) for row in rows],
        )

    async def get(self, user_id: int, duel_id: int) -> Duel:
        return describe(await self._fetch(user_id, duel_id))

    async def start(self, user_id: int, friend_id: int) -> Duel:
        self._check_available()
        if not await self.pool.fetchval(
            f"SELECT $2::int IN ({FRIEND_IDS})", user_id, friend_id
        ):
            raise PlayerError("You can only duel friends.")
        # A word these two haven't duelled with, if possible one the player knows.
        word_id = await self.pool.fetchval(
            """SELECT w.id FROM words w
            LEFT JOIN word_progress p ON p.word_id = w.id AND p.user_id = $1
            ORDER BY EXISTS (
                SELECT 1 FROM duels d WHERE d.word_id = w.id
                AND LEAST(d.challenger_id, d.opponent_id) = LEAST($1::int, $2::int)
                AND GREATEST(d.challenger_id, d.opponent_id)
                    = GREATEST($1::int, $2::int)
            ), p.word_id IS NULL, ABS(w.level - (
                SELECT MIN(COALESCE(word_level, 1)) FROM user_preferences
                WHERE user_id IN ($1, $2)
            )), RANDOM() LIMIT 1""",
            user_id,
            friend_id,
        )
        if word_id is None:
            raise NoWordsError()
        try:
            duel_id = await self.pool.fetchval(
                """INSERT INTO duels (challenger_id, opponent_id, word_id)
                VALUES ($1, $2, $3) RETURNING id""",
                user_id,
                friend_id,
                word_id,
            )
        except asyncpg.UniqueViolationError:
            raise PlayerError("Finish your open duel with this friend first.")
        return await self.get(user_id, duel_id)

    async def play(self, user_id: int, duel_id: int, sentence: str) -> Duel:
        self._check_available()
        duel = await self._fetch(user_id, duel_id)
        if duel["my_score"] is not None:
            raise PlayerError("You already played this duel.")
        # Checked here first, because asking the AI costs money.
        stem = re.escape(word_stem(duel["word"]))
        if not re.search(rf"\b{stem}", sentence, re.IGNORECASE):
            raise PlayerError(f'Your sentence needs the word "{duel["word"]}".')
        if is_offensive(sentence):
            raise PlayerError("Let's keep it friendly. Try another sentence.")
        await self._use_one_check(user_id)

        try:
            scored = await sentence_scorer.score_sentence(
                duel["word"], duel["definition"], sentence
            )
        except sentence_scorer.ScorerUnavailableError:
            raise PlayerError("The judge isn't answering. Please try again later.")
        if not scored.appropriate:
            raise PlayerError("Let's keep it friendly. Try another sentence.")

        async with self.pool.acquire() as connection, connection.transaction():
            # The lock makes sure that the second of two players sees the first.
            if not await connection.fetchrow(
                "SELECT 1 FROM duels WHERE id = $1 FOR UPDATE", duel_id
            ):
                raise PlayerError("That duel is no longer there.")
            added = await connection.execute(
                """INSERT INTO duel_sentences
                    (duel_id, user_id, sentence, score, reason)
                VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING""",
                duel_id,
                user_id,
                sentence,
                scored.score,
                scored.reason,
            )
            if added == "INSERT 0 0":
                raise PlayerError("You already played this duel.")
            await collect_word(
                connection,
                user_id,
                duel["word_id"],
                scored.score >= GOOD_SCORE,
                "usage_mastery_score",
            )
            opponent_id = duel["opponent_id"]
            their_score = await connection.fetchval(
                "SELECT score FROM duel_sentences WHERE duel_id = $1 AND user_id = $2",
                duel_id,
                opponent_id,
            )
            if their_score is not None:
                await connection.execute(
                    "UPDATE duels SET finished_at = now() WHERE id = $1", duel_id
                )
                prizes = {
                    user_id: rewards(scored.score, their_score)[1],
                    opponent_id: rewards(their_score, scored.score)[1],
                }
                # Always in the same order, so two duels can't block each other.
                for player_id in sorted(prizes):
                    await pay(connection, player_id, prizes[player_id])
        await self.user_service.update_user_streak(user_id)
        return await self.get(user_id, duel_id)

    @staticmethod
    def _check_available() -> None:
        if not sentence_scorer.is_available():
            raise PlayerError("Sentence Duel isn't open yet.")

    async def _fetch(self, user_id: int, duel_id: int):
        row = await self.pool.fetchrow(DUEL_QUERY + "AND d.id = $2", user_id, duel_id)
        if row is None:
            raise PlayerError("That duel is no longer there.")
        return row

    async def _use_one_check(self, user_id: int) -> None:
        """Counted before asking the AI, so requests sent together can't pass it."""
        used = await self.pool.fetchval(
            """INSERT INTO sentence_checks (user_id, day, used)
            SELECT $1, $2, 1 WHERE $3 > 0
            ON CONFLICT (user_id, day) DO UPDATE SET used = sentence_checks.used + 1
                WHERE sentence_checks.used < $3
            RETURNING used""",
            user_id,
            today(),
            env.daily_sentence_limit,
        )
        if used is None:
            raise PlayerError("That's all your sentences for today. Back tomorrow!")


async def get_duel_service(
    pool: asyncpg.Pool = Depends(get_pool),
    user_service: UserService = Depends(get_user_service),
) -> DuelService:
    return DuelService(pool, user_service)

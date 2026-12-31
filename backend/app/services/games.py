"""What the games share."""

from datetime import date, datetime, timezone

MAX_SCORE = 5
TOP_LEVEL = 10
WORDS_TO_MOVE_UP = 30

# Words the player got right at least once, at their level or harder.
LEARNED = """(SELECT COUNT(*) FROM word_progress p JOIN words w ON w.id = p.word_id
    WHERE p.user_id = $1 AND p.success_count > 0
      AND w.level >= COALESCE(u.word_level, 1))"""


class PlayerError(Exception):
    """The player can't do that. The message is safe to show."""


class NoWordsError(Exception):
    pass


def today() -> date:
    return datetime.now(timezone.utc).date()


def word_stem(word: str) -> str:
    """The part that other forms share: cit for cite, cites, cited, citing."""
    return word[:-1] if len(word) > 3 and word[-1] in "ey" else word


async def collect_word(
    connection, user_id: int, word_id: int, success: bool, score: str
) -> None:
    """Put the word in the player's collection; a success earns it a point.

    score is usage_mastery_score or recognition_mastery_score.
    """
    if score not in ("usage_mastery_score", "recognition_mastery_score"):
        raise ValueError(score)
    await connection.execute(
        """INSERT INTO word_progress
            (user_id, word_id, recognition_mastery_score, usage_mastery_score,
             practice_count, success_count)
        VALUES ($1, $2, 0, 0, 0, 0)
        ON CONFLICT DO NOTHING""",
        user_id,
        word_id,
    )
    await connection.execute(
        f"""UPDATE word_progress SET
            {score} = GREATEST({score}, LEAST({score} + $3, $4)),
            practice_count = practice_count + 1,
            success_count = success_count + $3,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1 AND word_id = $2""",
        user_id,
        word_id,
        int(success),
        MAX_SCORE,
    )
    if success:
        await move_up(connection, user_id)


async def move_up(connection, user_id: int) -> None:
    """Raise the player's level once they know enough words at it."""
    await connection.execute(
        f"""UPDATE user_preferences u SET word_level = COALESCE(word_level, 1) + 1
        WHERE user_id = $1 AND COALESCE(word_level, 1) < $2 AND {LEARNED} >= $3""",
        user_id,
        TOP_LEVEL,
        WORDS_TO_MOVE_UP,
    )


async def pay(connection, user_id: int, diamonds: int) -> None:
    if diamonds:
        await connection.execute(
            "UPDATE user_stats SET diamonds = diamonds + $2 WHERE user_id = $1",
            user_id,
            diamonds,
        )

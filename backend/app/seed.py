"""Load the word lists in app/content/starter.json into the database.

    python -m app.seed

Safe to run again: it adds what is missing and updates what changed, and never
deletes anything, so users keep their lists and progress.
"""

import asyncio
import json
from pathlib import Path
from typing import Any, Dict

import asyncpg

from app.config.env import env

CONTENT = Path(__file__).parent / "content" / "starter.json"
# Any fixed number: stops two containers that start together from both loading.
LOCK_ID = 726_001


async def load(connection: asyncpg.Connection, content: Dict[str, Any]) -> None:
    async with connection.transaction():
        await connection.execute("SELECT pg_advisory_xact_lock($1)", LOCK_ID)

        category_ids = {}
        for category in content["categories"]:
            category_ids[category["name"]] = await connection.fetchval(
                """
                INSERT INTO categories
                    (name, description, difficulty_level, icon_name, accent_color)
                VALUES ($1, $2, 'beginner', $3, $4)
                ON CONFLICT (name) DO UPDATE SET
                    description = EXCLUDED.description,
                    icon_name = EXCLUDED.icon_name,
                    accent_color = EXCLUDED.accent_color
                RETURNING id
                """,
                category["name"],
                category["description"],
                category["icon_name"],
                category["accent_color"],
            )

        for word_list in content["lists"]:
            list_id = await save_list(connection, word_list)
            for name in word_list["categories"]:
                await connection.execute(
                    """
                    INSERT INTO list_categories (list_id, category_id)
                    VALUES ($1, $2) ON CONFLICT DO NOTHING
                    """,
                    list_id,
                    category_ids[name],
                )
            for word in word_list["words"]:
                word_id = await save_word(
                    connection, word, word_list["difficulty_level"]
                )
                added = await connection.fetchval(
                    """
                    INSERT INTO list_words (list_id, word_id)
                    VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING word_id
                    """,
                    list_id,
                    word_id,
                )
                if added:
                    await give_to_existing_owners(connection, list_id, word_id)


async def save_list(connection: asyncpg.Connection, word_list: Dict[str, Any]) -> int:
    values = (
        word_list["name"],
        word_list["description"],
        word_list["difficulty_level"],
        word_list["icon_name"],
    )
    # List names aren't unique in the database, so ON CONFLICT can't be used.
    list_id = await connection.fetchval(
        """
        UPDATE lists SET description = $2, difficulty_level = $3, icon_name = $4
        WHERE id = (SELECT min(id) FROM lists WHERE name = $1) RETURNING id
        """,
        *values,
    )
    return list_id or await connection.fetchval(
        """
        INSERT INTO lists (name, description, difficulty_level, icon_name)
        VALUES ($1, $2, $3, $4) RETURNING id
        """,
        *values,
    )


async def save_word(
    connection: asyncpg.Connection, word: Dict[str, Any], difficulty_level: str
) -> int:
    word_id = await connection.fetchval(
        """
        INSERT INTO words
            (word, definition, part_of_speech, difficulty_level,
             examples, synonyms, antonyms, tags)
        VALUES ($1, $2, $3, $4, $5, $6, $7, '{}')
        ON CONFLICT (word) DO UPDATE SET
            definition = EXCLUDED.definition,
            part_of_speech = EXCLUDED.part_of_speech,
            difficulty_level = EXCLUDED.difficulty_level,
            examples = EXCLUDED.examples,
            synonyms = EXCLUDED.synonyms,
            antonyms = EXCLUDED.antonyms
        RETURNING id
        """,
        word["word"],
        word["definition"],
        word["part_of_speech"],
        difficulty_level,
        word["examples"],
        word["synonyms"],
        word["antonyms"],
    )
    for quiz in word["quizzes"]:
        values = (word_id, quiz["question"], quiz["options"], quiz["correct_options"])
        updated = await connection.fetchval(
            """
            UPDATE quizzes SET options = $3, correct_options = $4
            WHERE word_id = $1 AND question = $2 RETURNING id
            """,
            *values,
        )
        if not updated:
            await connection.execute(
                """
                INSERT INTO quizzes
                    (word_id, question, options, correct_options, quiz_type)
                VALUES ($1, $2, $3, $4, $5)
                """,
                *values,
                quiz["quiz_type"],
            )
    return word_id


async def give_to_existing_owners(
    connection: asyncpg.Connection, list_id: int, word_id: int
) -> None:
    """A word added to a list later should also reach people who have the list."""
    await connection.execute(
        """
        INSERT INTO word_progress
            (user_id, word_id, recognition_mastery_score, usage_mastery_score,
             practice_count, success_count)
        SELECT user_id, $2, 0, 0, 0, 0 FROM user_lists WHERE list_id = $1
        ON CONFLICT DO NOTHING
        """,
        list_id,
        word_id,
    )


async def main() -> None:
    content = json.loads(CONTENT.read_text(encoding="utf-8"))
    connection = await asyncpg.connect(env.database_url)
    try:
        await load(connection, content)
    finally:
        await connection.close()
    print(f"Loaded {len(content['lists'])} word lists")


if __name__ == "__main__":
    asyncio.run(main())

"""Load the word bank in app/content into the database.

    python -m app.seed

Safe to run again: it adds what is missing and updates what changed, and never
deletes anything, so users keep their lists and progress.
"""

import asyncio
from typing import Any, Dict, List

import asyncpg

from app.config.env import env
from app.content.bank import difficulty, read_content

# Any fixed number: stops two containers that start together from both loading.
LOCK_ID = 726_001
WORD_COLUMNS = (
    "definition",
    "part_of_speech",
    "difficulty_level",
    "level",
    "examples",
    "synonyms",
    "antonyms",
)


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

        words = [w for word_list in content["lists"] for w in word_list["words"]]
        await save_words(connection, words)
        word_ids = {
            row["word"]: row["id"]
            for row in await connection.fetch("SELECT id, word FROM words")
        }
        await save_quizzes(connection, words, word_ids)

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
            added = await connection.fetch(
                """
                INSERT INTO list_words (list_id, word_id)
                SELECT $1, unnest($2::int[])
                ON CONFLICT DO NOTHING RETURNING word_id
                """,
                list_id,
                [word_ids[word["word"]] for word in word_list["words"]],
            )
            if added:
                await give_to_existing_owners(
                    connection, list_id, [row["word_id"] for row in added]
                )


async def save_list(connection: asyncpg.Connection, word_list: Dict[str, Any]) -> int:
    values = (
        word_list["name"],
        word_list["description"],
        difficulty(word_list["level"]),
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


async def save_words(
    connection: asyncpg.Connection, words: List[Dict[str, Any]]
) -> None:
    """Write only what differs, so a restart with the same words is quick."""
    columns = ", ".join(WORD_COLUMNS)
    saved = {
        row["word"]: tuple(row)[1:]
        for row in await connection.fetch(f"SELECT word, {columns} FROM words")
    }
    changed = []
    for word in words:
        word = {**word, "difficulty_level": difficulty(word["level"])}
        values = tuple(word[column] for column in WORD_COLUMNS)
        if saved.get(word["word"]) != values:
            changed.append((word["word"], *values))
    await connection.executemany(
        f"""
        INSERT INTO words (word, {columns}, tags)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '{{}}')
        ON CONFLICT (word) DO UPDATE SET
            {", ".join(f"{column} = EXCLUDED.{column}" for column in WORD_COLUMNS)}
        """,
        changed,
    )


async def save_quizzes(
    connection: asyncpg.Connection,
    words: List[Dict[str, Any]],
    word_ids: Dict[str, int],
) -> None:
    saved = {
        (row["word_id"], row["question"]): (row["options"], row["correct_options"])
        for row in await connection.fetch("SELECT * FROM quizzes")
    }
    new, changed = [], []
    for word in words:
        for quiz in word["quizzes"]:
            key = (word_ids[word["word"]], quiz["question"])
            answers = (quiz["options"], quiz["correct_options"])
            if key not in saved:
                new.append((*key, *answers, quiz["quiz_type"]))
            elif saved[key] != answers:
                changed.append((*key, *answers))
    await connection.executemany(
        """
        INSERT INTO quizzes (word_id, question, options, correct_options, quiz_type)
        VALUES ($1, $2, $3, $4, $5)
        """,
        new,
    )
    await connection.executemany(
        """
        UPDATE quizzes SET options = $3, correct_options = $4
        WHERE word_id = $1 AND question = $2
        """,
        changed,
    )


async def give_to_existing_owners(
    connection: asyncpg.Connection, list_id: int, word_ids: List[int]
) -> None:
    """Words added to a list later should also reach people who have the list."""
    await connection.execute(
        """
        INSERT INTO word_progress
            (user_id, word_id, recognition_mastery_score, usage_mastery_score,
             practice_count, success_count)
        SELECT user_id, unnest($2::int[]), 0, 0, 0, 0
        FROM user_lists WHERE list_id = $1
        ON CONFLICT DO NOTHING
        """,
        list_id,
        word_ids,
    )


async def main() -> None:
    content = read_content()
    connection = await asyncpg.connect(env.database_url)
    try:
        await load(connection, content)
    finally:
        await connection.close()
    words = sum(len(word_list["words"]) for word_list in content["lists"])
    print(f"Loaded {words} words in {len(content['lists'])} lists")


if __name__ == "__main__":
    asyncio.run(main())

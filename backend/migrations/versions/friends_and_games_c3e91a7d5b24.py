"""friends_and_games

Revision ID: c3e91a7d5b24
Revises: 8b2d6f4e1c30
Create Date: 2026-12-31 11:00:00

"""

from typing import Sequence, Union

from alembic import op

revision: str = "c3e91a7d5b24"
down_revision: Union[str, None] = "8b2d6f4e1c30"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = [
    """
    CREATE TABLE friendships (
        requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        addressee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        accepted BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (requester_id, addressee_id),
        CHECK (requester_id <> addressee_id)
    )
    """,
    # One row per pair, whoever asked first.
    """
    CREATE UNIQUE INDEX friendships_pair_key ON friendships
        (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id))
    """,
    "CREATE INDEX idx_friendships_addressee ON friendships (addressee_id)",
    """
    CREATE TABLE fake_definitions (
        id SERIAL PRIMARY KEY,
        word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
        author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        definition TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (author_id, word_id)
    )
    """,
    # The key allows one answer per word a day.
    """
    CREATE TABLE fake_answers (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
        day DATE NOT NULL,
        fake_id INTEGER REFERENCES fake_definitions(id) ON DELETE SET NULL,
        correct BOOLEAN NOT NULL,
        PRIMARY KEY (user_id, word_id, day)
    )
    """,
    "CREATE INDEX idx_fake_answers_fake ON fake_answers (fake_id)",
    """
    CREATE TABLE duels (
        id SERIAL PRIMARY KEY,
        challenger_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        opponent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        finished_at TIMESTAMPTZ
    )
    """,
    # One open duel per pair of friends.
    """
    CREATE UNIQUE INDEX duels_open_pair_key ON duels
        (LEAST(challenger_id, opponent_id), GREATEST(challenger_id, opponent_id))
        WHERE finished_at IS NULL
    """,
    "CREATE INDEX idx_duels_challenger ON duels (challenger_id)",
    "CREATE INDEX idx_duels_opponent ON duels (opponent_id)",
    """
    CREATE TABLE duel_sentences (
        duel_id INTEGER NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        sentence TEXT NOT NULL,
        score INTEGER NOT NULL,
        reason TEXT NOT NULL,
        PRIMARY KEY (duel_id, user_id)
    )
    """,
    """
    CREATE TABLE sentence_checks (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day DATE NOT NULL,
        used INTEGER NOT NULL,
        PRIMARY KEY (user_id, day)
    )
    """,
]


def upgrade() -> None:
    for statement in TABLES:
        op.execute(statement)


def downgrade() -> None:
    op.execute(
        "DROP TABLE sentence_checks, duel_sentences, duels, fake_answers, "
        "fake_definitions, friendships"
    )

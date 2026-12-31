"""word_heist

Revision ID: 8b2d6f4e1c30
Revises: 4c1f0e7a9b52
Create Date: 2026-12-31 10:30:00

"""

from typing import Sequence, Union

from alembic import op

revision: str = "8b2d6f4e1c30"
down_revision: Union[str, None] = "4c1f0e7a9b52"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE daily_words (
            day DATE PRIMARY KEY,
            word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE
        )
        """
    )
    # An empty string in guesses is a pass.
    op.execute(
        """
        CREATE TABLE heist_plays (
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            day DATE NOT NULL REFERENCES daily_words(day) ON DELETE CASCADE,
            guesses TEXT[] NOT NULL DEFAULT '{}',
            solved BOOLEAN NOT NULL DEFAULT FALSE,
            reward INTEGER NOT NULL DEFAULT 0,
            finished_at TIMESTAMPTZ,
            PRIMARY KEY (user_id, day)
        )
        """
    )
    op.execute("CREATE INDEX idx_heist_plays_day ON heist_plays (day)")


def downgrade() -> None:
    op.execute("DROP TABLE heist_plays")
    op.execute("DROP TABLE daily_words")

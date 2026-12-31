"""word_levels

Revision ID: d5a2f86c0e13
Revises: c3e91a7d5b24
Create Date: 2026-12-31 15:00:00

"""

from typing import Sequence, Union

from alembic import op

revision: str = "d5a2f86c0e13"
down_revision: Union[str, None] = "c3e91a7d5b24"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # How hard a word is, from 1 to 10. Loading the word bank sets exact levels.
    op.execute(
        """ALTER TABLE words ADD COLUMN level SMALLINT NOT NULL DEFAULT 1
        CHECK (level BETWEEN 1 AND 10)"""
    )
    op.execute(
        """UPDATE words SET level = CASE difficulty_level
            WHEN 'advanced' THEN 9 WHEN 'intermediate' THEN 5 ELSE 2 END"""
    )
    op.execute("CREATE INDEX idx_words_level ON words (level)")
    # The player's level. Empty until they take or skip the level check.
    op.execute(
        """ALTER TABLE user_preferences ADD COLUMN word_level SMALLINT
        CHECK (word_level BETWEEN 1 AND 10)"""
    )


def downgrade() -> None:
    op.execute("ALTER TABLE user_preferences DROP COLUMN word_level")
    op.execute("ALTER TABLE words DROP COLUMN level")

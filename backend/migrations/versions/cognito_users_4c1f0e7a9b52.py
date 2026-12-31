"""cognito_users

Revision ID: 4c1f0e7a9b52
Revises: 91725e7254c0
Create Date: 2026-12-31 08:00:00

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "4c1f0e7a9b52"
down_revision: Union[str, None] = "91725e7254c0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# These tables had no link to users, words or lists, so deleting an account
# left its progress behind.
PROGRESS_LINKS = [
    ("word_progress", "user_id", "users"),
    ("word_progress", "word_id", "words"),
    ("list_progress", "user_id", "users"),
    ("list_progress", "list_id", "lists"),
]


def upgrade() -> None:
    op.alter_column("users", "clerk_id", new_column_name="auth_id")
    op.execute(
        "ALTER TABLE users RENAME CONSTRAINT users_clerk_id_key TO users_auth_id_key"
    )
    # 20 characters is too short for names like America/Argentina/Buenos_Aires.
    op.alter_column("user_preferences", "time_zone", type_=sa.String(length=64))
    for table, column, target in PROGRESS_LINKS:
        op.execute(
            f"DELETE FROM {table} WHERE {column} NOT IN (SELECT id FROM {target})"
        )
        op.create_foreign_key(
            f"{table}_{column}_fkey",
            table,
            target,
            [column],
            ["id"],
            ondelete="CASCADE",
        )


def downgrade() -> None:
    for table, column, _ in PROGRESS_LINKS:
        op.drop_constraint(f"{table}_{column}_fkey", table, type_="foreignkey")
    op.execute(
        "UPDATE user_preferences SET time_zone = DEFAULT WHERE length(time_zone) > 20"
    )
    op.alter_column("user_preferences", "time_zone", type_=sa.String(length=20))
    op.execute(
        "ALTER TABLE users RENAME CONSTRAINT users_auth_id_key TO users_clerk_id_key"
    )
    op.alter_column("users", "auth_id", new_column_name="clerk_id")

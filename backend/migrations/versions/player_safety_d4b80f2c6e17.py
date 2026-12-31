"""player_safety

Revision ID: d4b80f2c6e17
Revises: c3e91a7d5b24
Create Date: 2026-12-31 12:00:00

"""

from typing import Sequence, Union

from alembic import op

revision: str = "d4b80f2c6e17"
down_revision: Union[str, None] = "c3e91a7d5b24"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

STATEMENTS = [
    "ALTER TABLE users ADD COLUMN suspended_at TIMESTAMPTZ",
    """
    CREATE TABLE blocks (
        blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (blocker_id, blocked_id),
        CHECK (blocker_id <> blocked_id)
    )
    """,
    "CREATE INDEX idx_blocks_blocked ON blocks (blocked_id)",
    # content is a copy, so the report still makes sense after a change.
    """
    CREATE TABLE reports (
        id SERIAL PRIMARY KEY,
        reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        reported_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        fake_id INTEGER REFERENCES fake_definitions(id) ON DELETE SET NULL,
        reason TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        resolved_at TIMESTAMPTZ,
        resolution TEXT
    )
    """,
    "CREATE INDEX idx_reports_reporter ON reports (reporter_id, created_at)",
    "CREATE INDEX idx_reports_reported ON reports (reported_id)",
    "CREATE INDEX idx_reports_open ON reports (created_at) WHERE resolved_at IS NULL",
]


def upgrade() -> None:
    for statement in STATEMENTS:
        op.execute(statement)


def downgrade() -> None:
    op.execute("DROP TABLE reports, blocks")
    op.execute("ALTER TABLE users DROP COLUMN suspended_at")

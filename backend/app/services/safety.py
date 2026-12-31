"""Blocking and reporting players, and dealing with the reports."""

import logging
import secrets
from typing import List, Optional

import asyncpg
from fastapi import Depends

from app.config.db import get_pool
from app.models.games import Friend
from app.models.safety import NewReport, Report
from app.services import photos
from app.services.games import PlayerError

logger = logging.getLogger(__name__)

REPORTS_PER_DAY = 20


def hidden(player: str, viewer: str = "$1") -> str:
    """SQL: true if either one blocked the other, or the player is suspended."""
    return f"""(EXISTS (SELECT 1 FROM blocks b WHERE
            (b.blocker_id, b.blocked_id) IN
                (({viewer}, {player}), ({player}, {viewer})))
        OR EXISTS (SELECT 1 FROM users s
            WHERE s.id = {player} AND s.suspended_at IS NOT NULL))"""


class SafetyService:
    def __init__(self, pool: asyncpg.Pool):
        self.pool = pool

    async def list_blocked(self, user_id: int) -> List[Friend]:
        rows = await self.pool.fetch(
            """SELECT u.id, u.username, u.profile_picture_url
            FROM blocks b JOIN users u ON u.id = b.blocked_id
            WHERE b.blocker_id = $1 ORDER BY lower(u.username)""",
            user_id,
        )
        return [Friend(**row) for row in rows]

    async def block(self, user_id: int, blocked_id: int) -> List[Friend]:
        await self._check_other_player(user_id, blocked_id)
        async with self.pool.acquire() as connection, connection.transaction():
            await connection.execute(
                """INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)
                ON CONFLICT DO NOTHING""",
                user_id,
                blocked_id,
            )
            for query in (
                """DELETE FROM friendships WHERE
                    (requester_id, addressee_id) IN (($1, $2), ($2, $1))""",
                """DELETE FROM duels WHERE finished_at IS NULL AND
                    (challenger_id, opponent_id) IN (($1, $2), ($2, $1))""",
            ):
                await connection.execute(query, user_id, blocked_id)
        return await self.list_blocked(user_id)

    async def unblock(self, user_id: int, blocked_id: int) -> List[Friend]:
        await self.pool.execute(
            "DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2",
            user_id,
            blocked_id,
        )
        return await self.list_blocked(user_id)

    async def report(self, user_id: int, report: NewReport) -> None:
        await self._check_other_player(user_id, report.user_id)
        content = await self._reported_content(report)
        # Reporting the same thing twice changes nothing.
        if await self.pool.fetchval(
            """SELECT EXISTS (SELECT 1 FROM reports WHERE reporter_id = $1
                AND reported_id = $2 AND content = $3 AND resolved_at IS NULL)""",
            user_id,
            report.user_id,
            content,
        ):
            return
        today = await self.pool.fetchval(
            """SELECT COUNT(*) FROM reports WHERE reporter_id = $1
            AND created_at > now() - interval '1 day'""",
            user_id,
        )
        if today >= REPORTS_PER_DAY:
            raise PlayerError("That's a lot of reports today. Please email us instead.")
        report_id = await self.pool.fetchval(
            """INSERT INTO reports (reporter_id, reported_id, fake_id, reason, content)
            VALUES ($1, $2, $3, $4, $5) RETURNING id""",
            user_id,
            report.user_id,
            report.fake_id,
            report.reason.value,
            content,
        )
        logger.warning("New player report %s: %s", report_id, report.reason.value)

    async def list_reports(self) -> List[Report]:
        """Oldest first, because those have waited longest."""
        rows = await self.pool.fetch(
            """SELECT r.id, r.reported_id, u.username, r.reason, r.content, r.created_at
            FROM reports r JOIN users u ON u.id = r.reported_id
            WHERE r.resolved_at IS NULL ORDER BY r.created_at LIMIT 100"""
        )
        return [Report(**row) for row in rows]

    async def resolve(self, report_id: int, action: str) -> List[Report]:
        photo = None
        async with self.pool.acquire() as connection, connection.transaction():
            report = await connection.fetchrow(
                """UPDATE reports SET resolved_at = now(), resolution = $2
                WHERE id = $1 AND resolved_at IS NULL RETURNING *""",
                report_id,
                action,
            )
            if report is None:
                raise PlayerError("That report is no longer open.")
            if action != "dismiss":
                photo = await self._take_down(connection, report)
            if action == "suspend":
                await self._suspend(connection, report["reported_id"])
        await photos.delete(photo)
        return await self.list_reports()

    @staticmethod
    async def _take_down(connection, report) -> Optional[str]:
        """Returns the photo file to delete, if there is one."""
        if report["fake_id"]:
            await connection.execute(
                "DELETE FROM fake_definitions WHERE id = $1", report["fake_id"]
            )
            return None
        if report["content"].startswith("Fake definition"):
            return None  # Its author already deleted it.
        photo = await connection.fetchval(
            "SELECT profile_picture_url FROM users WHERE id = $1", report["reported_id"]
        )
        await connection.execute(
            """UPDATE users SET username = $2, profile_picture_url = NULL
            WHERE id = $1""",
            report["reported_id"],
            f"learner-{secrets.token_hex(4)}",
        )
        return photo

    @staticmethod
    async def _suspend(connection, user_id: int) -> None:
        for query in (
            "UPDATE users SET suspended_at = now() WHERE id = $1",
            "DELETE FROM friendships WHERE $1 IN (requester_id, addressee_id)",
            """DELETE FROM duels
            WHERE finished_at IS NULL AND $1 IN (challenger_id, opponent_id)""",
            """UPDATE reports SET resolved_at = now(), resolution = 'suspend'
            WHERE reported_id = $1 AND resolved_at IS NULL""",
        ):
            await connection.execute(query, user_id)

    async def _check_other_player(self, user_id: int, other_id: int) -> None:
        if user_id == other_id:
            raise PlayerError("That's you.")
        if not await self.pool.fetchval(
            "SELECT EXISTS (SELECT 1 FROM users WHERE id = $1)", other_id
        ):
            raise PlayerError("That player is no longer here.")

    async def _reported_content(self, report: NewReport) -> str:
        if report.fake_id is None:
            row = await self.pool.fetchrow(
                "SELECT username, profile_picture_url FROM users WHERE id = $1",
                report.user_id,
            )
            photo = row["profile_picture_url"] or "none"
            return f"Profile: {row['username']}, photo: {photo}"
        fake = await self.pool.fetchrow(
            """SELECT d.definition, w.word FROM fake_definitions d
            JOIN words w ON w.id = d.word_id WHERE d.id = $1 AND d.author_id = $2""",
            report.fake_id,
            report.user_id,
        )
        if fake is None:
            raise PlayerError("That definition is already gone.")
        return f"Fake definition of {fake['word']}: {fake['definition']}"


async def get_safety_service(pool: asyncpg.Pool = Depends(get_pool)) -> SafetyService:
    return SafetyService(pool)

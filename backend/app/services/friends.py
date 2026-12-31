import asyncpg
from fastapi import Depends

from app.config.db import get_pool
from app.models.games import Friend, Friends
from app.services.games import PlayerError
from app.services.safety import hidden

# Friends of player $1, for use in other queries.
FRIEND_IDS = """
    SELECT CASE WHEN requester_id = $1 THEN addressee_id ELSE requester_id END
    FROM friendships WHERE accepted AND $1 IN (requester_id, addressee_id)
"""


class FriendService:
    def __init__(self, pool: asyncpg.Pool):
        self.pool = pool

    async def list(self, user_id: int) -> Friends:
        rows = await self.pool.fetch(
            """SELECT u.id, u.username, u.profile_picture_url,
                f.accepted, f.requester_id
            FROM friendships f
            JOIN users u ON u.id =
                CASE WHEN f.requester_id = $1
                    THEN f.addressee_id ELSE f.requester_id END
            WHERE $1 IN (f.requester_id, f.addressee_id)
            ORDER BY lower(u.username)""",
            user_id,
        )
        lists = Friends(friends=[], incoming=[], outgoing=[])
        for row in rows:
            if row["accepted"]:
                group = lists.friends
            elif row["requester_id"] == user_id:
                group = lists.outgoing
            else:
                group = lists.incoming
            group.append(
                Friend(
                    id=row["id"],
                    username=row["username"],
                    profile_picture_url=row["profile_picture_url"],
                )
            )
        return lists

    async def request(self, user_id: int, username: str) -> Friends:
        friend_id = await self.pool.fetchval(
            f"SELECT id FROM users WHERE username = $2 AND NOT {hidden('users.id')}",
            user_id,
            username,
        )
        if friend_id is None:
            raise PlayerError("No player has that username.")
        if friend_id == user_id:
            raise PlayerError("That's your own username.")
        # If they had already asked, this is the answer.
        await self.pool.execute(
            """INSERT INTO friendships (requester_id, addressee_id) VALUES ($1, $2)
            ON CONFLICT (LEAST(requester_id, addressee_id),
                         GREATEST(requester_id, addressee_id))
            DO UPDATE SET accepted = friendships.accepted
                OR friendships.requester_id <> $1""",
            user_id,
            friend_id,
        )
        return await self.list(user_id)

    async def accept(self, user_id: int, friend_id: int) -> Friends:
        done = await self.pool.execute(
            """UPDATE friendships SET accepted = TRUE
            WHERE requester_id = $2 AND addressee_id = $1""",
            user_id,
            friend_id,
        )
        if done == "UPDATE 0":
            raise PlayerError("That request is no longer there.")
        return await self.list(user_id)

    async def remove(self, user_id: int, friend_id: int) -> Friends:
        """Also declines or takes back a request, and drops their open duel."""
        async with self.pool.acquire() as connection, connection.transaction():
            for query in (
                """DELETE FROM friendships WHERE
                    (requester_id, addressee_id) IN (($1, $2), ($2, $1))""",
                """DELETE FROM duels WHERE finished_at IS NULL AND
                    (challenger_id, opponent_id) IN (($1, $2), ($2, $1))""",
            ):
                await connection.execute(query, user_id, friend_id)
        return await self.list(user_id)


async def get_friend_service(pool: asyncpg.Pool = Depends(get_pool)) -> FriendService:
    return FriendService(pool)

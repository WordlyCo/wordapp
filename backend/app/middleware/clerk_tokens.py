"""Verification of Clerk session tokens against Clerk's published signing keys."""

import asyncio
import time
from typing import Any, Dict, Optional

import httpx
import jwt

from app.config.env import env

KEY_CACHE_SECONDS = 3600
# Minimum gap between key downloads, so that tokens with made-up key IDs (or a
# Clerk outage) can't make us call Clerk once per request.
REFRESH_COOLDOWN_SECONDS = 30
CLOCK_SKEW_SECONDS = 10


class InvalidTokenError(Exception):
    pass


class KeysUnavailableError(Exception):
    """Clerk's signing keys can't be loaded, so no token can be judged."""


class ClerkKeys:
    def __init__(self) -> None:
        self._keys: Dict[str, Any] = {}
        self._fetched_at: Optional[float] = None
        self._attempted_at: Optional[float] = None
        self._lock = asyncio.Lock()

    async def _download(self) -> Dict[str, Any]:
        url = env.get_clerk_jwks_url()
        if not url:
            raise KeysUnavailableError("CLERK_ISSUER is not configured")
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.get(url)
            response.raise_for_status()
            return response.json()

    def _is_fresh(self) -> bool:
        return (
            self._fetched_at is not None
            and time.monotonic() - self._fetched_at < KEY_CACHE_SECONDS
        )

    async def _refresh(self) -> None:
        self._attempted_at = time.monotonic()
        try:
            key_set = jwt.PyJWKSet.from_dict(await self._download())
        except (httpx.HTTPError, ValueError, AttributeError, jwt.PyJWTError) as e:
            # Keep using the keys we already have if Clerk is briefly down.
            print(f"Could not load Clerk signing keys: {e!r}")
            return
        self._keys = {k.key_id: k.key for k in key_set.keys if k.key_id}
        self._fetched_at = time.monotonic()

    async def get(self, key_id: str) -> Any:
        if not (self._is_fresh() and key_id in self._keys):
            async with self._lock:
                cooling_down = (
                    self._attempted_at is not None
                    and time.monotonic() - self._attempted_at < REFRESH_COOLDOWN_SECONDS
                )
                if not cooling_down and not (self._is_fresh() and key_id in self._keys):
                    await self._refresh()
        if key_id in self._keys:
            return self._keys[key_id]
        if not self._keys:
            raise KeysUnavailableError("No Clerk signing keys loaded")
        raise InvalidTokenError("Unknown signing key")


clerk_keys = ClerkKeys()


async def verify_session_token(token: str) -> str:
    """Return the Clerk user ID of a valid session token, or raise."""
    if not env.clerk_issuer:
        raise KeysUnavailableError("CLERK_ISSUER is not configured")
    try:
        key_id = jwt.get_unverified_header(token).get("kid")
        if not key_id:
            raise InvalidTokenError("Token has no key ID")
        payload = jwt.decode(
            token,
            await clerk_keys.get(key_id),
            algorithms=["RS256"],
            issuer=env.clerk_issuer.rstrip("/"),
            leeway=CLOCK_SKEW_SECONDS,
            options={"require": ["exp", "iat", "iss", "sub"], "verify_aud": False},
        )
    except jwt.PyJWTError as e:
        raise InvalidTokenError(str(e))
    if not payload["sub"]:
        raise InvalidTokenError("Token has no user ID")
    return payload["sub"]

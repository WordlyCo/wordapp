"""Profile photos, kept in a private S3 bucket and served by this API.

boto3 finds its permission by itself: on AWS the container has a role that may
only touch this bucket, so there are no keys to store or leak.
"""

import asyncio
import re
import secrets
from functools import lru_cache
from typing import Any, Optional

import boto3
from botocore.exceptions import BotoCoreError, ClientError

from app.config.env import env

MAX_BYTES = 2 * 1024 * 1024
KEY_PATTERN = re.compile(r"^photos/[A-Za-z0-9_-]{20,}\.(jpg|png)$")


class PhotosUnavailableError(Exception):
    pass


class PhotoNotFoundError(Exception):
    pass


def image_type(data: bytes) -> Optional[str]:
    """Look at the file itself: a file name or header can claim anything."""
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    return None


@lru_cache
def _client() -> Any:
    return boto3.client("s3")


async def _s3(action: str, **kwargs: Any) -> Any:
    if not env.photos_bucket:
        raise PhotosUnavailableError("PHOTOS_BUCKET is not set")

    def call() -> Any:
        response = getattr(_client(), action)(Bucket=env.photos_bucket, **kwargs)
        return response["Body"].read() if action == "get_object" else None

    try:
        # boto3 blocks while it waits, so keep it off the event loop.
        return await asyncio.to_thread(call)
    except ClientError as e:
        if e.response["Error"]["Code"] in ("NoSuchKey", "404"):
            raise PhotoNotFoundError(kwargs.get("Key"))
        raise PhotosUnavailableError(str(e))
    except BotoCoreError as e:
        raise PhotosUnavailableError(str(e))


async def save(data: bytes, extension: str) -> str:
    # A new random name each time: names can't be guessed, and phones that
    # cached the old photo fetch the new one.
    key = f"photos/{secrets.token_urlsafe(24)}.{extension}"
    await _s3("put_object", Key=key, Body=data)
    return key


async def read(key: str) -> bytes:
    return await _s3("get_object", Key=key)


async def delete(key: Optional[str]) -> None:
    """Best effort: a leftover file must not block what the user asked for."""
    if not key or not KEY_PATTERN.match(key):
        return
    try:
        await _s3("delete_object", Key=key)
    except (PhotosUnavailableError, PhotoNotFoundError) as e:
        print(f"Could not delete photo {key}: {e}")

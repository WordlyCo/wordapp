"""Verification of Clerk webhooks, which are signed with the Svix scheme.

https://docs.svix.com/receiving/verifying-payloads/how-manual
"""

import base64
import binascii
import hashlib
import hmac
import time

from fastapi import HTTPException, Request, status

from app.config.env import env

TOLERANCE_SECONDS = 5 * 60


def is_valid_signature(
    secret: str, message_id: str, timestamp: str, body: bytes, signatures: str
) -> bool:
    try:
        key = base64.b64decode(secret.removeprefix("whsec_"), validate=True)
    except (binascii.Error, ValueError):
        print("A CLERK_WEBHOOK_SECRET value is not a valid signing secret")
        return False
    if not key:
        return False
    signed = f"{message_id}.{timestamp}.".encode() + body
    expected = base64.b64encode(hmac.new(key, signed, hashlib.sha256).digest())
    # The header can hold several "v1,<signature>" entries during key rotation.
    return any(
        version == "v1" and hmac.compare_digest(signature.encode(), expected)
        for version, _, signature in (s.partition(",") for s in signatures.split())
    )


async def verify_clerk_webhook(request: Request) -> None:
    secrets = env.get_clerk_webhook_secrets()
    if not secrets:
        print("Rejected a webhook: CLERK_WEBHOOK_SECRET is not configured")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Webhooks are not configured",
        )

    message_id = request.headers.get("svix-id", "")
    timestamp = request.headers.get("svix-timestamp", "")
    signatures = request.headers.get("svix-signature", "")
    try:
        is_recent = abs(time.time() - int(timestamp)) <= TOLERANCE_SECONDS
    except ValueError:
        is_recent = False

    body = await request.body()
    if not (
        message_id
        and is_recent
        and any(
            is_valid_signature(secret, message_id, timestamp, body, signatures)
            for secret in secrets
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid webhook signature",
        )

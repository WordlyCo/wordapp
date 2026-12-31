"""Calls to Cognito on behalf of the signed-in user.

GetUser and DeleteUser are authorised by the user's own access token, so the
backend needs no AWS permissions or keys for them.
"""

from typing import Any, Dict

import httpx

from app.config.env import env


class CognitoRejectedError(Exception):
    """Cognito no longer accepts this token, or the account is gone."""


class CognitoUnavailableError(Exception):
    pass


async def _call(action: str, access_token: str) -> Dict[str, Any]:
    region = (env.cognito_user_pool_id or "").split("_")[0]
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.post(
                f"https://cognito-idp.{region}.amazonaws.com/",
                json={"AccessToken": access_token},
                headers={
                    "Content-Type": "application/x-amz-json-1.1",
                    "X-Amz-Target": f"AWSCognitoIdentityProviderService.{action}",
                },
            )
        body = response.json() if response.content else {}
    except (httpx.HTTPError, ValueError) as e:
        raise CognitoUnavailableError(f"{action} failed: {e!r}")
    if response.is_success:
        return body
    error = str(body.get("__type", "")).split("#")[-1]
    if error in ("NotAuthorizedException", "UserNotFoundException"):
        # The message separates "revoked" from a missing scope, a setup mistake.
        print(f"Cognito rejected {action}: {error}: {body.get('message')}")
        raise CognitoRejectedError(error)
    raise CognitoUnavailableError(f"{action} failed: {response.status_code} {error}")


async def get_attributes(access_token: str) -> Dict[str, str]:
    body = await _call("GetUser", access_token)
    return {a["Name"]: a.get("Value", "") for a in body.get("UserAttributes", [])}


async def delete_account(access_token: str) -> None:
    await _call("DeleteUser", access_token)

import hmac
import secrets
from typing import Optional

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.config.env import env
from app.middleware.cognito_tokens import (
    InvalidTokenError,
    KeysUnavailableError,
    verify_access_token,
)
from app.models.user import User, UserCreate
from app.services import cognito
from app.services.users import (
    UserAlreadyExistsError,
    UserNotFoundError,
    UserService,
    get_user_service,
)

security = HTTPBearer()


def login_unavailable(reason: Exception) -> HTTPException:
    print(f"Login unavailable: {reason}")
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Login is temporarily unavailable",
    )


async def get_access_token(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    return credentials.credentials


async def get_auth_id(token: str = Depends(get_access_token)) -> str:
    try:
        return await verify_access_token(token)
    except InvalidTokenError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {e}"
        )
    except KeysUnavailableError as e:
        raise login_unavailable(e)


async def create_user_on_first_login(
    auth_id: str, token: str, user_service: UserService
) -> User:
    try:
        attributes = await cognito.get_attributes(token)
    except cognito.CognitoRejectedError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Please sign in again"
        )
    except cognito.CognitoUnavailableError as e:
        raise login_unavailable(e)

    # Otherwise someone could claim an address that belongs to another person.
    if not attributes.get("email") or attributes.get("email_verified") != "true":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Verify your email address first",
        )

    try:
        return await user_service.create_user(
            UserCreate(
                auth_id=auth_id,
                email=attributes["email"],
                # Shown on the leaderboard, so never derived from the email.
                username=f"learner-{secrets.token_hex(4)}",
                first_name=(attributes.get("given_name") or "")[:50] or None,
                last_name=(attributes.get("family_name") or "")[:50] or None,
            )
        )
    except UserAlreadyExistsError:
        pass

    # The app sends several requests at once after login: another one may have
    # just created this user. If not, the email belongs to a different login.
    try:
        return await user_service.get_user_by_auth_id(auth_id)
    except UserNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email already has an account. "
            "Sign in the way you did the first time.",
        )


async def get_account(
    auth_id: str = Depends(get_auth_id),
    token: str = Depends(get_access_token),
    user_service: UserService = Depends(get_user_service),
) -> User:
    try:
        return await user_service.get_user_by_auth_id(auth_id)
    except UserNotFoundError:
        return await create_user_on_first_login(auth_id, token, user_service)


async def get_current_user(user: User = Depends(get_account)) -> User:
    # Suspended players can still delete their account, which uses get_account.
    if user.suspended_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="This account is suspended"
        )
    return user


async def require_admin(x_admin_key: Optional[str] = Header(default=None)) -> None:
    """Allow content changes only with ADMIN_API_KEY; without one, allow none."""
    if (
        not env.admin_api_key
        or not x_admin_key
        or not hmac.compare_digest(x_admin_key.encode(), env.admin_api_key.encode())
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required"
        )

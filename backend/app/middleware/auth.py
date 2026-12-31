import hmac
from typing import Optional

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.config.env import env
from app.middleware.clerk_tokens import (
    InvalidTokenError,
    KeysUnavailableError,
    verify_session_token,
)
from app.services.users import UserNotFoundError, UserService, get_user_service

security = HTTPBearer()


async def get_clerk_id(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    try:
        return await verify_session_token(credentials.credentials)
    except InvalidTokenError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {e}"
        )
    except KeysUnavailableError as e:
        print(f"Cannot verify logins: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Login is temporarily unavailable",
        )


async def get_current_user(
    clerk_id: str = Depends(get_clerk_id),
    user_service: UserService = Depends(get_user_service),
):
    try:
        return await user_service.get_user_by_clerk_id(clerk_id)
    except UserNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )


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

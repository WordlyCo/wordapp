import logging
from typing import Awaitable, TypeVar

from app.api.errors import NOT_ALLOWED, NOT_FOUND, SERVER_ERROR
from app.models.base import Response
from app.services.games import NoWordsError, PlayerError

T = TypeVar("T")
logger = logging.getLogger(__name__)


async def reply(work: Awaitable[T]) -> Response[T]:
    """Wrap a game's result, and never show players an internal error."""
    try:
        return Response(success=True, message="OK", payload=await work)
    except PlayerError as e:
        return Response(success=False, message=str(e), error_code=NOT_ALLOWED)
    except NoWordsError:
        return Response(
            success=False, message="There are no words yet.", error_code=NOT_FOUND
        )
    except Exception:
        logger.exception("Game request failed")
        return Response(
            success=False,
            message="Something went wrong. Please try again.",
            error_code=SERVER_ERROR,
        )

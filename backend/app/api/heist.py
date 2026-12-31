import logging

from fastapi import APIRouter, Depends

from app.api.errors import NOT_FOUND, SERVER_ERROR
from app.middleware.auth import get_current_user
from app.models.base import Response
from app.models.heist import Heist, HeistGuess
from app.models.user import User
from app.services.heist import (
    HeistError,
    HeistService,
    NoWordsError,
    get_heist_service,
)

GUESS_REFUSED = "GUESS_REFUSED"

logger = logging.getLogger(__name__)
router = APIRouter()


async def reply(heist) -> Response[Heist]:
    try:
        return Response(success=True, message="Today's heist", payload=await heist)
    except HeistError as e:
        return Response(success=False, message=str(e), error_code=GUESS_REFUSED)
    except NoWordsError:
        return Response(
            success=False, message="There are no words yet.", error_code=NOT_FOUND
        )
    except Exception:
        logger.exception("Word Heist failed")
        return Response(
            success=False,
            message="Something went wrong. Please try again.",
            error_code=SERVER_ERROR,
        )


@router.get("/today", response_model=Response[Heist])
async def get_todays_heist(
    user: User = Depends(get_current_user),
    service: HeistService = Depends(get_heist_service),
) -> Response[Heist]:
    return await reply(service.get_today(user.id))


@router.post("/guess", response_model=Response[Heist])
async def guess_todays_word(
    body: HeistGuess,
    user: User = Depends(get_current_user),
    service: HeistService = Depends(get_heist_service),
) -> Response[Heist]:
    return await reply(service.guess(user.id, body.day, body.guess))

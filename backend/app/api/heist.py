from fastapi import APIRouter, Depends

from app.api.replies import reply
from app.middleware.auth import get_current_user
from app.models.base import Response
from app.models.heist import Heist, HeistGuess
from app.models.user import User
from app.services.heist import HeistService, get_heist_service

router = APIRouter()


@router.get("/today", response_model=Response[Heist])
async def get_todays_heist(
    user: User = Depends(get_current_user),
    service: HeistService = Depends(get_heist_service),
):
    return await reply(service.get_today(user.id))


@router.post("/guess", response_model=Response[Heist])
async def guess_todays_word(
    body: HeistGuess,
    user: User = Depends(get_current_user),
    service: HeistService = Depends(get_heist_service),
):
    return await reply(service.guess(user.id, body.day, body.guess))

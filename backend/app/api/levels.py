from fastapi import APIRouter, Depends

from app.api.replies import reply
from app.middleware.auth import get_current_user
from app.models.base import Response
from app.models.levels import CheckAnswers, CheckStep, Level
from app.models.user import User
from app.services.levels import LevelService, get_level_service

router = APIRouter()


@router.get("/me", response_model=Response[Level])
async def get_my_level(
    user: User = Depends(get_current_user),
    service: LevelService = Depends(get_level_service),
):
    return await reply(service.get(user.id))


@router.post("/check", response_model=Response[CheckStep])
async def check_my_level(
    body: CheckAnswers,
    user: User = Depends(get_current_user),
    service: LevelService = Depends(get_level_service),
):
    return await reply(service.check(user.id, body.answers))


@router.post("/skip", response_model=Response[Level])
async def skip_the_check(
    user: User = Depends(get_current_user),
    service: LevelService = Depends(get_level_service),
):
    return await reply(service.skip_check(user.id))

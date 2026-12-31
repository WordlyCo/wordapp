from fastapi import APIRouter, Depends

from app.api.replies import reply
from app.middleware.auth import get_current_user
from app.models.base import Response
from app.models.games import Duel, Duels, NewDuel, NewSentence
from app.models.user import User
from app.services.duels import DuelService, get_duel_service

router = APIRouter()


@router.get("/", response_model=Response[Duels])
async def get_duels(
    user: User = Depends(get_current_user),
    service: DuelService = Depends(get_duel_service),
):
    return await reply(service.list(user.id))


@router.post("/", response_model=Response[Duel])
async def start_duel(
    body: NewDuel,
    user: User = Depends(get_current_user),
    service: DuelService = Depends(get_duel_service),
):
    return await reply(service.start(user.id, body.friend_id))


@router.get("/{duel_id}", response_model=Response[Duel])
async def get_duel(
    duel_id: int,
    user: User = Depends(get_current_user),
    service: DuelService = Depends(get_duel_service),
):
    return await reply(service.get(user.id, duel_id))


@router.post("/{duel_id}/sentence", response_model=Response[Duel])
async def play_duel(
    duel_id: int,
    body: NewSentence,
    user: User = Depends(get_current_user),
    service: DuelService = Depends(get_duel_service),
):
    return await reply(service.play(user.id, duel_id, body.sentence))

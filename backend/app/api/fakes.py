from typing import List, Optional

from fastapi import APIRouter, Depends

from app.api.replies import reply
from app.middleware.auth import get_current_user
from app.models.base import Response
from app.models.games import (
    FakeAnswer,
    FakeCard,
    FakeResult,
    NewFake,
    WordToFake,
)
from app.models.user import User
from app.services.fakes import FakeService, get_fake_service

router = APIRouter()


@router.get("/round", response_model=Response[List[FakeCard]])
async def get_round(
    user: User = Depends(get_current_user),
    service: FakeService = Depends(get_fake_service),
):
    return await reply(service.get_round(user.id))


@router.post("/answer", response_model=Response[FakeResult])
async def answer_card(
    body: FakeAnswer,
    user: User = Depends(get_current_user),
    service: FakeService = Depends(get_fake_service),
):
    return await reply(
        service.answer(user.id, body.word_id, body.definition, body.said_fact)
    )


@router.get("/write", response_model=Response[Optional[WordToFake]])
async def get_word_to_fake(
    user: User = Depends(get_current_user),
    service: FakeService = Depends(get_fake_service),
):
    return await reply(service.get_word_to_fake(user.id))


@router.post("/write", response_model=Response[Optional[WordToFake]])
async def write_fake(
    body: NewFake,
    user: User = Depends(get_current_user),
    service: FakeService = Depends(get_fake_service),
):
    return await reply(service.write_fake(user.id, body.word_id, body.definition))

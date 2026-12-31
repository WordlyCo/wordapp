from fastapi import APIRouter, Depends

from app.api.replies import reply
from app.middleware.auth import get_current_user
from app.models.base import Response
from app.models.games import FriendRequest, Friends
from app.models.user import User
from app.services.friends import FriendService, get_friend_service

router = APIRouter()


@router.get("/", response_model=Response[Friends])
async def get_friends(
    user: User = Depends(get_current_user),
    service: FriendService = Depends(get_friend_service),
):
    return await reply(service.list(user.id))


@router.post("/", response_model=Response[Friends])
async def ask_to_be_friends(
    body: FriendRequest,
    user: User = Depends(get_current_user),
    service: FriendService = Depends(get_friend_service),
):
    return await reply(service.request(user.id, body.username))


@router.post("/{friend_id}/accept", response_model=Response[Friends])
async def accept_friend(
    friend_id: int,
    user: User = Depends(get_current_user),
    service: FriendService = Depends(get_friend_service),
):
    return await reply(service.accept(user.id, friend_id))


@router.delete("/{friend_id}", response_model=Response[Friends])
async def remove_friend(
    friend_id: int,
    user: User = Depends(get_current_user),
    service: FriendService = Depends(get_friend_service),
):
    return await reply(service.remove(user.id, friend_id))

from typing import List

from fastapi import APIRouter, Depends

from app.api.replies import reply
from app.middleware.auth import get_current_user, require_admin
from app.models.base import Response
from app.models.games import Friend
from app.models.safety import NewReport, PlayerToBlock, Report, Resolution
from app.models.user import User
from app.services.safety import SafetyService, get_safety_service

router = APIRouter()


@router.get("/blocks", response_model=Response[List[Friend]])
async def get_blocked_players(
    user: User = Depends(get_current_user),
    service: SafetyService = Depends(get_safety_service),
):
    return await reply(service.list_blocked(user.id))


@router.post("/blocks", response_model=Response[List[Friend]])
async def block_player(
    body: PlayerToBlock,
    user: User = Depends(get_current_user),
    service: SafetyService = Depends(get_safety_service),
):
    return await reply(service.block(user.id, body.user_id))


@router.delete("/blocks/{user_id}", response_model=Response[List[Friend]])
async def unblock_player(
    user_id: int,
    user: User = Depends(get_current_user),
    service: SafetyService = Depends(get_safety_service),
):
    return await reply(service.unblock(user.id, user_id))


@router.post("/reports", response_model=Response[None])
async def report_player(
    body: NewReport,
    user: User = Depends(get_current_user),
    service: SafetyService = Depends(get_safety_service),
):
    return await reply(service.report(user.id, body))


@router.get(
    "/reports",
    response_model=Response[List[Report]],
    dependencies=[Depends(require_admin)],
)
async def get_open_reports(service: SafetyService = Depends(get_safety_service)):
    return await reply(service.list_reports())


@router.post(
    "/reports/{report_id}/resolve",
    response_model=Response[List[Report]],
    dependencies=[Depends(require_admin)],
)
async def resolve_report(
    report_id: int,
    body: Resolution,
    service: SafetyService = Depends(get_safety_service),
):
    return await reply(service.resolve(report_id, body.action))

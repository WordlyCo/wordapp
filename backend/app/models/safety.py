from datetime import datetime
from enum import Enum
from typing import Literal, Optional

from pydantic import Field

from .base import CamelModel


class ReportReason(str, Enum):
    OFFENSIVE = "offensive"
    HARASSMENT = "harassment"
    SPAM = "spam"
    OTHER = "other"


class PlayerToBlock(CamelModel):
    user_id: int


class NewReport(CamelModel):
    user_id: int
    fake_id: Optional[int] = Field(None, description="The fake definition, if any")
    reason: ReportReason


class Report(CamelModel):
    id: int
    reported_id: int
    username: str
    reason: str
    content: str = Field(..., description="What was reported, as it was then")
    created_at: datetime


class Resolution(CamelModel):
    action: Literal["dismiss", "remove", "suspend"] = Field(
        ...,
        description="dismiss: nothing was wrong. remove: take down what was reported. "
        "suspend: also lock the player out.",
    )

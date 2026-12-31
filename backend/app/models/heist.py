from datetime import date, datetime
from typing import List, Optional

from pydantic import Field

from .base import CamelModel
from .word import Word


class HeistClue(CamelModel):
    kind: str
    text: str


class HeistGuess(CamelModel):
    day: date
    guess: str = Field("", max_length=100, description="Empty to pass")


class Heist(CamelModel):
    day: date
    next_at: datetime
    clues: List[HeistClue]
    total_clues: int
    letters: int = Field(..., description="How long the word is")
    guesses: List[str]
    finished: bool
    solved: bool
    reward: int
    next_reward: int = Field(..., description="Diamonds for solving it right now")
    solvers: int
    word: Optional[Word] = Field(None, description="Only once the round is over")

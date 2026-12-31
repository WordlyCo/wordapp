from typing import List, Optional

from pydantic import Field

from .base import CamelModel

CHECK_LENGTH = 10


class Level(CamelModel):
    level: int
    name: str
    top_level: int
    # Words got right at this level or above, and how many it takes to move up.
    learned: int
    needed: int


class CheckAnswer(CamelModel):
    word_id: int
    # Empty means "I don't know".
    answer: str = Field(max_length=255)


class CheckAnswers(CamelModel):
    """Everything answered so far; the server keeps nothing in between."""

    answers: List[CheckAnswer] = Field(max_length=CHECK_LENGTH)


class CheckQuestion(CamelModel):
    word_id: int
    word: str
    options: List[str]


class CheckStep(CamelModel):
    """The next question or, at the end, the result."""

    number: int
    total: int = CHECK_LENGTH
    question: Optional[CheckQuestion] = None
    result: Optional[Level] = None

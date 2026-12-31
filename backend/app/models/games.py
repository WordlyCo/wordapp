from typing import Annotated, List, Literal, Optional

from pydantic import Field, StringConstraints

from .base import CamelModel

Trimmed = StringConstraints(strip_whitespace=True)


class Friend(CamelModel):
    id: int
    username: str
    profile_picture_url: Optional[str] = None


class Friends(CamelModel):
    friends: List[Friend]
    incoming: List[Friend] = Field(..., description="Waiting for this player's answer")
    outgoing: List[Friend] = Field(..., description="Waiting for the other player")


class FriendRequest(CamelModel):
    username: Annotated[str, Trimmed, Field(min_length=1, max_length=50)]


class FakeCard(CamelModel):
    word_id: int
    word: str
    part_of_speech: Optional[str] = None
    definition: str = Field(..., description="May be real or fake")


class FakeAnswer(CamelModel):
    word_id: int
    definition: str = Field(..., max_length=1000)
    said_fact: bool


class FakeResult(CamelModel):
    correct: bool
    fact: bool
    definition: str = Field(..., description="The real one")
    author: Optional[str] = Field(None, description="The friend who wrote the fake")
    author_id: Optional[int] = None
    fake_id: Optional[int] = Field(None, description="For reporting the fake")
    reward: int


class WordToFake(CamelModel):
    word_id: int
    word: str
    part_of_speech: Optional[str] = None
    definition: str


class NewFake(CamelModel):
    word_id: int
    definition: Annotated[str, Trimmed, Field(min_length=5, max_length=120)]


class NewDuel(CamelModel):
    friend_id: int


class NewSentence(CamelModel):
    sentence: Annotated[str, Trimmed, Field(min_length=1, max_length=200)]


class ScoredSentence(CamelModel):
    sentence: str
    score: int
    reason: str


class Duel(CamelModel):
    id: int
    word: str
    part_of_speech: Optional[str] = None
    definition: str
    opponent: str
    mine: Optional[ScoredSentence] = None
    theirs: Optional[ScoredSentence] = Field(None, description="Only once both played")
    opponent_played: bool
    result: Optional[Literal["won", "lost", "draw"]] = None
    reward: int


class Duels(CamelModel):
    available: bool = Field(..., description="False when no OpenAI key is set")
    sentences_left: int
    duels: List[Duel]

import pytz
from pydantic import EmailStr, BaseModel, ConfigDict, Field, field_validator
from typing import Optional
from datetime import datetime
from app.services.text_filter import is_offensive
from .base import BaseEntity, CamelModel

# User Stats


class UserStats(BaseModel):
    id: Optional[int] = None
    user_id: int
    diamonds: int = 0
    total_words_learned: int = 0
    current_streak: int = 0
    longest_streak: int = 0
    total_practice_time: int = 0
    average_accuracy: float = 0.0
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class UserStatsUpdate(BaseModel):
    diamonds: Optional[int] = None
    total_words_learned: Optional[int] = None
    current_streak: Optional[int] = None
    longest_streak: Optional[int] = None
    total_practice_time: Optional[int] = None
    average_accuracy: Optional[float] = None


class DailyProgress(BaseModel):
    wordsPracticed: int = 0
    dailyWordGoal: int = 10
    practiceTime: int = 0
    dailyPracticeTimeGoal: int = 5


class LearningInsights(BaseModel):
    wordsMastered: int = 0
    accuracy: float = 0.0


class FullUserStats(BaseModel):
    diamonds: int = 0
    streak: int = 0
    lastActive: Optional[datetime] = None
    dailyProgress: DailyProgress
    learningInsights: LearningInsights


# User Preferences


class UserPreferences(BaseEntity):
    user_id: int
    daily_word_goal: int = 10
    daily_practice_time_goal: int = 5
    difficulty_level: str
    notifications_enabled: bool = True
    time_zone: str = "America/Los_Angeles"
    theme: str = "light"
    profile_background_color: Optional[str] = None
    # Empty until they take or skip the level check.
    word_level: Optional[int] = None


class UserPreferencesUpdate(CamelModel):
    daily_word_goal: Optional[int] = Field(None, ge=1, le=1000)
    daily_practice_time_goal: Optional[int] = Field(None, ge=1, le=1440)
    difficulty_level: Optional[str] = Field(None, max_length=20)
    notifications_enabled: Optional[bool] = None
    time_zone: Optional[str] = None
    theme: Optional[str] = Field(None, max_length=20)
    profile_background_color: Optional[str] = Field(None, max_length=20)

    @field_validator("time_zone")
    @classmethod
    def known_time_zone(cls, value: Optional[str]) -> Optional[str]:
        # Streaks are worked out in this time zone, so a bad one breaks them.
        if value is not None and value not in pytz.all_timezones_set:
            raise ValueError("Unknown time zone")
        return value


class User(BaseEntity):
    id: int
    auth_id: str
    username: str
    email: EmailStr
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    profile_picture_url: Optional[str] = None
    bio: Optional[str] = None
    user_stats: Optional[FullUserStats] = None
    preferences: Optional[UserPreferences] = None
    suspended_at: Optional[datetime] = Field(None, exclude=True)
    model_config = ConfigDict(from_attributes=True)


class UserCreate(BaseModel):
    email: EmailStr
    username: str
    auth_id: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    profile_picture_url: Optional[str] = None
    bio: Optional[str] = None
    time_zone: Optional[str] = "America/Los_Angeles"
    theme: Optional[str] = "dark"


class UserRegister(CamelModel):
    username: str
    email: EmailStr
    auth_id: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None


class UserLogin(CamelModel):
    email: str
    password: str


class UserLoginResponse(CamelModel):
    token: str
    refresh_token: str
    user: User


class ProfileUpdate(CamelModel):
    """What users may change about themselves."""

    # Usernames are public, so this also keeps email addresses out of them.
    username: Optional[str] = Field(None, pattern=r"^[A-Za-z0-9_.-]{3,30}$")
    first_name: Optional[str] = Field(None, max_length=50)
    last_name: Optional[str] = Field(None, max_length=50)
    bio: Optional[str] = Field(None, max_length=255)
    preferences: Optional[UserPreferencesUpdate] = None

    @field_validator("username")
    @classmethod
    def friendly_username(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and is_offensive(value):
            raise ValueError("Please choose a different username")
        return value


class LoginRequest(CamelModel):
    username: str
    password: str


class RefreshTokenRequest(CamelModel):
    refresh_token: str


# User Lists


class UserList(BaseEntity):
    user_id: int
    list_id: int


class UserListCreate(CamelModel):
    list_id: int


# User Progress


class WordProgress(BaseEntity):
    user_id: int
    word_id: int
    recognition_mastery_score: int = 0
    usage_mastery_score: int = 0
    practice_count: int = 0
    success_count: int = 0
    last_practiced: Optional[datetime] = None
    number_of_times_to_practice: int = 5


class WordProgressUpdate(CamelModel):
    word_id: int
    recognition_mastery_score: Optional[int] = None
    usage_mastery_score: Optional[int] = None
    practice_count: Optional[int] = None
    success_count: Optional[int] = None
    last_practiced: Optional[datetime] = None
    number_of_times_to_practice: Optional[int] = None


class UserListUpdate(CamelModel):
    is_favorite: Optional[bool] = None


class UserListsQueryParams(CamelModel):
    search_query: Optional[str] = None
    filter_by: Optional[str] = None


class TopFiveUsers(CamelModel):
    id: int
    username: str
    profile_picture_url: Optional[str] = None
    total_words_learned: int
    total_practice_time: int
    total_diamonds: int
    total_streak: int
    last_active: Optional[datetime] = None


# User Errors


class UserNotFoundError(Exception):
    pass


class UserAlreadyExistsError(Exception):
    pass


class UserListAlreadyExistsError(Exception):
    pass


class UserListNotFoundError(Exception):
    pass

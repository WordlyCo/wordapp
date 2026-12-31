from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.config.env import env
from app.main import app
from app.middleware import clerk_tokens
from app.models.user import User
from app.services.lists import get_list_service
from app.services.quizzes import get_quiz_service
from app.services.users import UserNotFoundError, get_user_service
from app.services.words import get_word_service
from tests.helpers import ADMIN_KEY, ISSUER, SIGNING_KEY, WEBHOOK_SECRET, public_jwk


class FakeUserService:
    """Stands in for the database; records what the webhooks ask for."""

    def __init__(self):
        self.calls = []

    async def get_user_by_clerk_id(self, clerk_id):
        if clerk_id == "user_db_down":
            raise Exception("database password is hunter2")
        if clerk_id != "user_1":
            raise UserNotFoundError(clerk_id)
        return User(id=1, clerk_id=clerk_id, username="ada", email="ada@example.com")

    async def get_user_by_id(self, user_id):
        return await self.get_user_by_clerk_id("user_1")

    async def create_user(self, user):
        self.calls.append(("create", user.clerk_id))
        return SimpleNamespace(id=1)

    async def update_user_by_clerk_id(self, clerk_id, update):
        self.calls.append(("update", clerk_id))

    async def delete_user_by_clerk_id(self, clerk_id):
        self.calls.append(("delete", clerk_id))


class FakeWordService:
    async def insert_word(self, word):
        return word


@pytest.fixture
def clerk(monkeypatch):
    """Clerk's key endpoint: change .keys, set .down, read .downloads."""
    state = SimpleNamespace(
        keys=[public_jwk(SIGNING_KEY, "key-1")], down=False, downloads=0
    )

    async def download(self):
        state.downloads += 1
        if state.down:
            raise clerk_tokens.httpx.ConnectError("down")
        return {"keys": state.keys}

    monkeypatch.setattr(clerk_tokens, "clerk_keys", clerk_tokens.ClerkKeys())
    monkeypatch.setattr(clerk_tokens.ClerkKeys, "_download", download)
    monkeypatch.setattr(env, "clerk_issuer", ISSUER)
    return state


@pytest.fixture
def users():
    return FakeUserService()


@pytest.fixture
def client(clerk, users, monkeypatch):
    monkeypatch.setattr(env, "clerk_webhook_secret", WEBHOOK_SECRET)
    monkeypatch.setattr(env, "admin_api_key", ADMIN_KEY)
    app.dependency_overrides = {
        get_user_service: lambda: users,
        get_word_service: FakeWordService,
        get_list_service: lambda: None,
        get_quiz_service: lambda: None,
    }
    yield TestClient(app, raise_server_exceptions=False)
    app.dependency_overrides = {}

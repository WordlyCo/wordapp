from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.config.env import env
from app.main import app
from app.middleware import cognito_tokens
from app.models.user import User
from app.services import cognito as cognito_service
from app.services.lists import get_list_service
from app.services.quizzes import get_quiz_service
from app.services.users import UserNotFoundError, get_user_service
from app.services.words import get_word_service
from tests.helpers import ADMIN_KEY, CLIENT_ID, POOL_ID, SIGNING_KEY, public_jwk


class FakeUserService:
    async def get_user_by_auth_id(self, auth_id):
        if auth_id == "user_db_down":
            raise Exception("database password is hunter2")
        if auth_id != "user_1":
            raise UserNotFoundError(auth_id)
        return User(id=1, auth_id=auth_id, username="ada", email="ada@example.com")

    async def get_user_by_id(self, user_id):
        return await self.get_user_by_auth_id("user_1")

    async def set_photo(self, user_id, key):
        user = await self.get_user_by_id(user_id)
        return user.model_copy(update={"profile_picture_url": key})


class FakeWordService:
    async def insert_word(self, word):
        return word


@pytest.fixture
def cognito(monkeypatch):
    """Stands in for AWS: change .keys and .attributes, set .down or .error,
    read .downloads and .calls."""
    state = SimpleNamespace(
        keys=[public_jwk(SIGNING_KEY, "key-1")],
        down=False,
        downloads=0,
        attributes={"email": "new@example.com", "email_verified": "true"},
        error=None,
        calls=[],
    )

    async def download(self):
        state.downloads += 1
        if state.down:
            raise cognito_tokens.httpx.ConnectError("down")
        return {"keys": state.keys}

    async def call(action, access_token):
        state.calls.append(action)
        if state.error:
            raise state.error
        return {
            "UserAttributes": [
                {"Name": k, "Value": v} for k, v in state.attributes.items()
            ]
        }

    monkeypatch.setattr(cognito_tokens, "cognito_keys", cognito_tokens.CognitoKeys())
    monkeypatch.setattr(cognito_tokens.CognitoKeys, "_download", download)
    monkeypatch.setattr(cognito_service, "_call", call)
    monkeypatch.setattr(env, "cognito_user_pool_id", POOL_ID)
    monkeypatch.setattr(env, "cognito_client_id", CLIENT_ID)
    monkeypatch.setattr(env, "admin_api_key", ADMIN_KEY)
    return state


@pytest.fixture
def client(cognito):
    app.dependency_overrides = {
        get_user_service: FakeUserService,
        get_word_service: FakeWordService,
        get_list_service: lambda: None,
        get_quiz_service: lambda: None,
    }
    yield TestClient(app, raise_server_exceptions=False)
    app.dependency_overrides = {}

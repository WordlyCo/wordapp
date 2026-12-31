import os
import subprocess
import sys

import pytest
from fastapi.routing import APIRoute

from app.config.env import env
from app.main import app
from tests.helpers import ADMIN_KEY, bearer, make_token

ROUTES = [
    (method, route.path)
    for route in app.routes
    if isinstance(route, APIRoute) and route.path.startswith("/api/")
    for method in sorted(route.methods)
]
CONTENT_CHANGES = [
    ("POST", "/api/v1/words/"),
    ("PATCH", "/api/v1/words/1"),
    ("POST", "/api/v1/quizzes/"),
    ("POST", "/api/v1/lists/"),
    ("POST", "/api/v1/lists/categories"),
    ("POST", "/api/v1/lists/1/words/1"),
]
WORD = {"word": "apt", "definition": "fitting", "difficultyLevel": "beginner"}


# Photos load from image tags, which can't send a login.
PUBLIC = [("GET", "/api/v1/photos/{name}")]


@pytest.mark.parametrize("method, path", [r for r in ROUTES if r not in PUBLIC])
def test_every_api_route_refuses_strangers(client, method, path):
    for name in ("category_id", "list_id", "word_id", "amount"):
        path = path.replace("{%s}" % name, "1")
    assert client.request(method, path).status_code in (401, 403)


@pytest.mark.parametrize("method, path", CONTENT_CHANGES)
def test_ordinary_users_cannot_change_content(client, method, path):
    for key in ({}, {"X-Admin-Key": "wrong"}, {"X-Admin-Key": ""}):
        headers = {**bearer(make_token()), **key}
        assert client.request(method, path, headers=headers).status_code == 403


def test_admin_key_can_add_a_word(client):
    headers = {"X-Admin-Key": ADMIN_KEY}
    response = client.post("/api/v1/words/", json=WORD, headers=headers)
    assert response.status_code == 200
    assert response.json()["payload"]["word"] == "apt"


@pytest.mark.parametrize("configured", [None, ""])
def test_without_an_admin_key_nobody_can_change_content(
    client, monkeypatch, configured
):
    monkeypatch.setattr(env, "admin_api_key", configured)
    response = client.post("/api/v1/words/", json=WORD, headers={"X-Admin-Key": ""})
    assert response.status_code == 403


def run_app(code, **settings):
    """Load the app in a fresh process, since these settings are read at startup."""
    return subprocess.run(
        [sys.executable, "-c", code],
        env={**os.environ, "OPENAI_API_KEY": "", "COGNITO_CLIENT_ID": "", **settings},
        capture_output=True,
        text=True,
    )


STRANGER = """
from fastapi.testclient import TestClient
from app.main import app
body = {"word": "apt", "sentence": "An apt test."}
print(TestClient(app).post("/api/v1/llm/check-sentence", json=body).status_code)
"""


@pytest.mark.parametrize("key, status", [("", "404"), ("sk-test", "403")])
def test_sentence_checker_is_off_without_a_key_and_needs_login_with_one(key, status):
    result = run_app(STRANGER, OPENAI_API_KEY=key)
    assert result.stdout.strip() == status, result.stderr


def test_production_refuses_to_start_without_cognito_settings():
    result = run_app("import app.main", ENV="production", COGNITO_USER_POOL_ID="r_1")
    assert "COGNITO_CLIENT_ID must be set in production" in result.stderr
    result = run_app(
        "import app.main",
        ENV="production",
        COGNITO_USER_POOL_ID="r_1",
        COGNITO_CLIENT_ID="app",
    )
    assert result.returncode == 0, result.stderr

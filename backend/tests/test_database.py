"""Tests against a real PostgreSQL, because these features live in SQL.

Set TEST_DATABASE_URL to run them. The database is erased.
"""

import asyncio
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse

import asyncpg
import pytest
from fastapi.testclient import TestClient

from app import seed
from app.config.env import env
from app.main import app
from app.services.cognito import CognitoRejectedError, CognitoUnavailableError
from tests.helpers import ADMIN_KEY, signed_in
from tests.test_photos import JPEG, PNG, s3  # noqa: F401

URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL is not set")


def sql(query, *args):
    async def run():
        connection = await asyncpg.connect(URL)
        try:
            return await connection.fetch(query, *args)
        finally:
            await connection.close()

    return asyncio.run(run())


def alembic(*args):
    subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        env={**os.environ, "DATABASE_URL": URL},
        check=True,
        capture_output=True,
    )


@pytest.fixture(scope="module")
def schema():
    if not urlparse(URL).path.endswith("_test"):
        pytest.exit("TEST_DATABASE_URL must name a database ending in _test")
    sql("DROP SCHEMA public CASCADE")
    sql("CREATE SCHEMA public")
    alembic("upgrade", "head")


@pytest.fixture
def api(schema, cognito, monkeypatch):
    sql(
        "TRUNCATE users, words, lists, categories, word_progress RESTART IDENTITY CASCADE"
    )
    monkeypatch.setattr(env, "database_url", URL)
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client


@pytest.fixture
def lists(api):
    """Two lists that share the word 'both'."""

    def add(name, category, words):
        body = {
            "name": name,
            "difficultyLevel": "beginner",
            "categories": [category],
            "words": [
                {
                    "word": w,
                    "definition": w,
                    "difficultyLevel": "beginner",
                    "quizzes": [],
                }
                for w in words
            ],
        }
        headers = {"X-Admin-Key": ADMIN_KEY}
        return api.post("/api/v1/lists/", json=body, headers=headers).json()["payload"]

    return add("Fruit", "Food", ["apple", "both"]), add(
        "Trees", "Nature", ["oak", "both"]
    )


def practise_everything(api, user):
    for row in sql("SELECT word_id FROM word_progress"):
        word = row["word_id"]
        body = {"wordId": word, "recognitionMasteryScore": 3}
        url = f"/api/v1/users/progress/words/{word}"
        assert api.put(url, json=body, headers=signed_in(user)).json()["success"]


def scores():
    rows = sql(
        """SELECT w.word, p.recognition_mastery_score AS score
        FROM word_progress p JOIN words w ON w.id = p.word_id"""
    )
    return {row["word"]: row["score"] for row in rows}


# First login


def test_first_login_creates_the_user_once(api, cognito):
    cognito.attributes.update(given_name="Ada", family_name="Lovelace")
    first = api.get("/api/v1/users/me", headers=signed_in("new")).json()["payload"]
    again = api.get("/api/v1/users/me", headers=signed_in("new")).json()["payload"]
    assert (first["email"], first["firstName"]) == ("new@example.com", "Ada")
    assert first["preferences"]["dailyWordGoal"] == 10
    assert first["id"] == again["id"]
    assert cognito.calls == ["GetUser"]


def test_requests_sent_together_at_first_login_all_work(api):
    def me(_):
        return api.get("/api/v1/users/me", headers=signed_in("new"))

    with ThreadPoolExecutor(8) as threads:
        replies = list(threads.map(me, range(8)))
    assert [r.status_code for r in replies] == [200] * 8
    assert len({r.json()["payload"]["id"] for r in replies}) == 1


@pytest.mark.parametrize("verified", ["false", None])
def test_unverified_email_is_refused(api, cognito, verified):
    cognito.attributes = {"email": "victim@example.com"}
    if verified:
        cognito.attributes["email_verified"] = verified
    assert api.get("/api/v1/users/me", headers=signed_in("new")).status_code == 403
    assert sql("SELECT 1 FROM users") == []


def test_same_email_through_another_login_is_explained(api):
    api.get("/api/v1/users/me", headers=signed_in("password-login"))
    response = api.get("/api/v1/users/me", headers=signed_in("google-login"))
    assert response.status_code == 409
    assert "already has an account" in response.json()["detail"]


@pytest.mark.parametrize(
    "error, status", [(CognitoRejectedError(), 401), (CognitoUnavailableError(), 503)]
)
def test_first_login_when_cognito_says_no(api, cognito, error, status):
    cognito.error = error
    assert api.get("/api/v1/users/me", headers=signed_in("new")).status_code == status
    assert sql("SELECT 1 FROM users") == []


def test_leaderboard_never_shows_emails(api):
    response = api.get("/api/v1/users/top-five-users", headers=signed_in("new"))
    (entry,) = response.json()["payload"]
    assert entry["username"].startswith("learner-")
    assert "example.com" not in response.text


# Profile


def patch_me(api, body, user="new"):
    return api.patch("/api/v1/users/me", json=body, headers=signed_in(user))


def test_profile_can_be_changed_bit_by_bit(api):
    patch_me(api, {"username": "ada.l", "firstName": "Ada"})
    body = {"preferences": {"timeZone": "America/Argentina/Buenos_Aires"}}
    user = patch_me(api, body).json()["payload"]
    assert (user["username"], user["firstName"]) == ("ada.l", "Ada")
    assert user["preferences"]["timeZone"] == "America/Argentina/Buenos_Aires"
    assert user["preferences"]["dailyWordGoal"] == 10
    assert patch_me(api, {}).json()["payload"]["username"] == "ada.l"


def test_taken_username(api, cognito):
    patch_me(api, {"username": "ada"}, "first")
    cognito.attributes["email"] = "second@example.com"
    response = patch_me(api, {"username": "ada", "firstName": "Bob"}, "second").json()
    assert (response["success"], response["errorCode"]) == (False, "USERNAME_TAKEN")
    assert sql("SELECT 1 FROM users WHERE first_name = 'Bob'") == []


@pytest.mark.parametrize(
    "body",
    [
        {"username": "me@example.com"},
        {"username": "x"},
        {"preferences": {"timeZone": "Mars/Olympus"}},
        {"preferences": {"dailyWordGoal": 0}},
    ],
)
def test_bad_profile_values_are_refused(api, body):
    assert patch_me(api, body).status_code == 422


# Deleting an account


def test_delete_account_removes_everything(api, cognito, lists):
    headers = signed_in("new")
    api.post("/api/v1/users/lists", json={"listId": lists[0]["id"]}, headers=headers)
    response = api.delete("/api/v1/users/me", headers=headers)
    assert response.json()["success"]
    assert cognito.calls == ["GetUser", "DeleteUser"]
    for table in ("users", "user_stats", "user_preferences", "user_lists"):
        assert sql(f"SELECT 1 FROM {table}") == [], table
    assert scores() == {}


def test_photos_are_replaced_shown_and_deleted_with_the_account(
    api, cognito, s3
):  # noqa: F811
    headers = signed_in("new")
    for data in (JPEG, PNG):
        api.put("/api/v1/users/me/photo", content=data, headers=headers)
    me = api.get("/api/v1/users/me", headers=headers).json()["payload"]
    assert s3.files == {me["profilePictureUrl"]: PNG}
    api.delete("/api/v1/users/me", headers=headers)
    assert s3.files == {}


def test_half_finished_deletion_can_be_retried(api, cognito):
    api.get("/api/v1/users/me", headers=signed_in("new"))
    cognito.error = CognitoUnavailableError()
    response = api.delete("/api/v1/users/me", headers=signed_in("new"))
    assert response.status_code == 503
    cognito.error = None
    response = api.delete("/api/v1/users/me", headers=signed_in("new"))
    assert response.json()["success"]
    assert sql("SELECT 1 FROM users") == []


# Lists


def test_removing_a_list_keeps_progress_on_the_others(api, lists):
    fruit, trees = lists
    headers = signed_in("new")
    for item in lists:
        body = {"listId": item["id"]}
        assert api.post("/api/v1/users/lists", json=body, headers=headers).json()[
            "success"
        ]
    practise_everything(api, "new")
    api.delete(f"/api/v1/users/lists/{fruit['id']}", headers=headers)
    assert scores() == {"oak": 3, "both": 3}
    # Removing a list the user doesn't have changes nothing.
    api.delete(f"/api/v1/users/lists/{fruit['id']}", headers=headers)
    assert scores() == {"oak": 3, "both": 3}


def test_adding_a_list_keeps_progress_on_shared_words(api, lists):
    fruit, trees = lists
    headers = signed_in("new")
    api.post("/api/v1/users/lists", json={"listId": fruit["id"]}, headers=headers)
    practise_everything(api, "new")
    body = {"listId": trees["id"]}
    assert api.post("/api/v1/users/lists", json=body, headers=headers).json()["success"]
    assert scores() == {"apple": 3, "both": 3, "oak": 0}


def test_category_shows_only_its_own_lists(api, lists):
    headers = signed_in("new")
    items = api.get("/api/v1/lists/categories", headers=headers).json()["payload"]
    categories = {c["name"]: c["id"] for c in items["items"]}
    url = f"/api/v1/lists/by-category/{categories['Nature']}"
    page = api.get(url, headers=headers).json()["payload"]
    assert [item["name"] for item in page["items"]] == ["Trees"]
    assert page["pageInfo"]["totalItems"] == 1


# Starter content


def run_seed():
    asyncio.run(seed.main())


def test_starter_content_works_from_adding_a_list_to_the_daily_quiz(api):
    run_seed()
    headers = signed_in("new")
    page = api.get("/api/v1/lists/?per_page=100", headers=headers).json()["payload"]
    assert [item["wordCount"] for item in page["items"]] == [10] * 6
    body = {"listId": page["items"][0]["id"]}
    api.post("/api/v1/users/lists", json=body, headers=headers)
    [mine] = api.get("/api/v1/users/lists", headers=headers).json()["payload"]
    assert (mine["wordCount"], len(mine["categories"])) == (10, 1)
    quiz = api.get("/api/v1/quizzes/daily-quiz", headers=headers).json()["payload"]
    assert len(quiz) == 10
    assert all(len(word["quiz"]["options"]) == 4 for word in quiz)


def test_loading_again_repairs_without_duplicates_or_lost_progress(api):
    run_seed()
    list_id = sql("SELECT id FROM lists WHERE name = 'Words for Work'")[0]["id"]
    body = {"listId": list_id}
    api.post("/api/v1/users/lists", json=body, headers=signed_in("new"))
    practise_everything(api, "new")
    counts = "SELECT (SELECT count(*) FROM words) w, (SELECT count(*) FROM lists) l, (SELECT count(*) FROM quizzes) q, (SELECT count(*) FROM list_words) lw"
    before = sql(counts)
    sql("UPDATE words SET definition = 'typo' WHERE word = 'concise'")
    sql("DELETE FROM words WHERE word = 'delegate'")
    run_seed()
    assert sql(counts) == before
    assert sql("SELECT 1 FROM words WHERE definition = 'typo'") == []
    # The re-added word reaches the user; the rest of their progress is intact.
    assert scores().pop("delegate") == 0
    assert sorted(scores().values()) == [0] + [3] * 9


# Migration


def test_migration_keeps_users_and_can_be_undone(schema):
    alembic("downgrade", "91725e7254c0")
    try:
        sql("TRUNCATE users, words, word_progress CASCADE")
        sql(
            "INSERT INTO users (clerk_id, username, email) VALUES ('old', 'o', 'o@x.co')"
        )
        sql(
            "INSERT INTO words (word, definition, difficulty_level) VALUES ('a','a','b')"
        )
        columns = """word_progress (user_id, word_id, recognition_mastery_score,
            usage_mastery_score, practice_count, success_count)"""
        sql(
            f"INSERT INTO {columns} SELECT u.id, w.id, 4, 0, 0, 0 FROM users u, words w"
        )
        sql(f"INSERT INTO {columns} SELECT 9999, id, 1, 0, 0, 0 FROM words")
    finally:
        alembic("upgrade", "head")
    assert sql("SELECT auth_id FROM users")[0]["auth_id"] == "old"
    assert scores() == {"a": 4}

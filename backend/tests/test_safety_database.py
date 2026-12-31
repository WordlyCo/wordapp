"""Blocking, reporting and the text filter. Needs TEST_DATABASE_URL."""

import pytest

from tests.helpers import ADMIN_KEY, signed_in
from tests.test_database import api, pytestmark, schema, sql  # noqa: F401
from tests.test_games_database import (  # noqa: F401
    call,
    friends,
    judge,
    names,
    players,
)


@pytest.fixture
def admin(api):  # noqa: F811
    def send(method, path, body=None):
        url = f"/api/v1/safety/{path}"
        return api.request(method, url, json=body, headers={"X-Admin-Key": ADMIN_KEY})

    return send


@pytest.fixture
def fake(call, friends):  # noqa: F811
    """bob's made-up definition, which his friend ada can see."""
    word_id = sql("SELECT id FROM words WHERE word = 'vivid'")[0]["id"]
    body = {"wordId": word_id, "definition": "a kind of small boat"}
    assert call("bob", "POST", "fakes/write", body)["success"]
    return sql("SELECT id, word_id FROM fake_definitions")[0]


def report(call, who, user_id, **more):  # noqa: F811
    body = {"userId": user_id, "reason": "offensive", **more}
    return call(who, "POST", "safety/reports", body)


def leaderboard(call, who):  # noqa: F811
    return {p["username"] for p in call(who, "GET", "users/top-five-users")["payload"]}


def test_blocking_hides_both_players_from_each_other(call, friends, judge):  # noqa: F811
    call("ada", "POST", "duels/", {"friendId": friends["bob"]})
    blocked = call("ada", "POST", "safety/blocks", {"userId": friends["bob"]})
    assert [p["username"] for p in blocked["payload"]] == ["bob"]
    for me, other in (("ada", "bob"), ("bob", "ada")):
        assert names(call(me, "GET", "friends/"), "friends") == []
        assert call(me, "GET", "duels/")["payload"]["duels"] == []
        assert leaderboard(call, me) == {me, "eve"}
        # The same words as for a name nobody has, so a block isn't given away.
        asked = call(me, "POST", "friends/", {"username": other})
        assert asked["message"] == "No player has that username."
    assert leaderboard(call, "eve") == {"ada", "bob", "eve"}
    assert call("bob", "GET", "safety/blocks")["payload"] == []


def test_only_the_blocker_can_unblock(call, friends):  # noqa: F811
    call("ada", "POST", "safety/blocks", {"userId": friends["bob"]})
    call("bob", "DELETE", f"safety/blocks/{friends['ada']}")
    assert not call("bob", "POST", "friends/", {"username": "ada"})["success"]
    call("ada", "DELETE", f"safety/blocks/{friends['bob']}")
    assert call("bob", "POST", "friends/", {"username": "ada"})["success"]


def test_blocked_players_fakes_disappear(call, friends, fake):  # noqa: F811
    call("ada", "POST", "safety/blocks", {"userId": friends["bob"]})
    body = {
        "wordId": fake["word_id"],
        "definition": "a kind of small boat",
        "saidFact": True,
    }
    assert "changed" in call("ada", "POST", "fakes/answer", body)["message"]


@pytest.mark.parametrize("path", ["safety/blocks", "safety/reports"])
def test_players_cannot_block_or_report_themselves_or_nobody(
    call, players, path  # noqa: F811
):
    for user_id in (players["ada"], 999_999):
        body = {"userId": user_id, "reason": "spam"}
        assert not call("ada", "POST", path, body)["success"]


def test_a_reported_fake_can_be_taken_down(call, friends, fake, admin):  # noqa: F811
    body = {
        "wordId": fake["word_id"],
        "definition": "a kind of small boat",
        "saidFact": True,
    }
    shown = call("ada", "POST", "fakes/answer", body)["payload"]
    assert (shown["authorId"], shown["fakeId"]) == (friends["bob"], fake["id"])
    for _ in range(2):  # Twice counts once.
        assert report(call, "ada", friends["bob"], fakeId=fake["id"])["success"]
    [found] = admin("GET", "reports").json()["payload"]
    assert found["content"] == "Fake definition of vivid: a kind of small boat"
    assert (found["username"], found["reason"]) == ("bob", "offensive")
    left = admin("POST", f"reports/{found['id']}/resolve", {"action": "remove"}).json()
    assert left["payload"] == []
    assert sql("SELECT 1 FROM fake_definitions") == []
    again = admin("POST", f"reports/{found['id']}/resolve", {"action": "remove"})
    assert not again.json()["success"]


def test_a_fake_is_only_reported_against_its_author(call, friends, fake):  # noqa: F811
    assert not report(call, "ada", friends["eve"], fakeId=fake["id"])["success"]


def test_a_reported_profile_gets_a_neutral_name(call, players, admin):  # noqa: F811
    report(call, "ada", players["bob"])
    [found] = admin("GET", "reports").json()["payload"]
    admin("POST", f"reports/{found['id']}/resolve", {"action": "remove"})
    assert call("bob", "GET", "users/me")["payload"]["username"].startswith("learner-")


def test_dismissing_changes_nothing(call, players, admin):  # noqa: F811
    report(call, "ada", players["bob"])
    [found] = admin("GET", "reports").json()["payload"]
    admin("POST", f"reports/{found['id']}/resolve", {"action": "dismiss"})
    assert call("bob", "GET", "users/me")["payload"]["username"] == "bob"


def test_suspended_players_are_locked_out_but_can_delete_their_account(
    api, call, friends, admin  # noqa: F811
):
    for reporter in ("ada", "eve"):
        report(call, reporter, friends["bob"])
    found = admin("GET", "reports").json()["payload"][0]
    left = admin("POST", f"reports/{found['id']}/resolve", {"action": "suspend"})
    assert left.json()["payload"] == []
    bob = signed_in("bob")
    assert api.get("/api/v1/users/me", headers=bob).status_code == 403
    assert names(call("ada", "GET", "friends/"), "friends") == []
    assert leaderboard(call, "ada") == {"ada", "eve"}
    assert api.delete("/api/v1/users/me", headers=bob).json()["success"]
    assert sql("SELECT 1 FROM reports") == []


def test_reports_have_a_daily_limit(call, players, monkeypatch):  # noqa: F811
    monkeypatch.setattr("app.services.safety.REPORTS_PER_DAY", 1)
    assert report(call, "ada", players["bob"])["success"]
    assert not report(call, "ada", players["eve"])["success"]


def test_players_cannot_read_or_resolve_reports(api, players):  # noqa: F811
    ada = signed_in("ada")
    assert api.get("/api/v1/safety/reports", headers=ada).status_code == 403
    url = "/api/v1/safety/reports/1/resolve"
    reply = api.post(url, json={"action": "suspend"}, headers=ada)
    assert reply.status_code == 403


def test_offensive_text_is_refused(api, call, friends, fake):  # noqa: F811
    word_id = sql("SELECT id FROM words WHERE word = 'weary'")[0]["id"]
    body = {"wordId": word_id, "definition": "full of sh1t today"}
    assert "friendly" in call("ada", "POST", "fakes/write", body)["message"]
    reply = api.patch(
        "/api/v1/users/me", json={"username": "fuck_you"}, headers=signed_in("ada")
    )
    assert reply.status_code == 422

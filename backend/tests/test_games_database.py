"""Friends, Fake or Fact and Sentence Duel. Needs TEST_DATABASE_URL."""

import json
from concurrent.futures import ThreadPoolExecutor

import pytest

from app.config.env import env
from app.services import sentence_scorer
from app.services.fakes import tidy
from app.services.sentence_scorer import ScorerUnavailableError, SentenceScore
from tests.helpers import ADMIN_KEY, signed_in
from tests.test_database import api, pytestmark, schema, sql  # noqa: F401

REAL = {"brief": "lasting a short time", "vivid": "very bright", "weary": "very tired"}


@pytest.fixture
def call(api):  # noqa: F811
    def send(user, method, path, body=None):
        url = f"/api/v1/{path}"
        return api.request(method, url, json=body, headers=signed_in(user)).json()

    return send


@pytest.fixture
def players(api, call, cognito):  # noqa: F811
    """ada, bob and eve, and three words. Returns their ids."""
    for word, definition in REAL.items():
        body = {"word": word, "definition": definition, "difficultyLevel": "beginner"}
        api.post("/api/v1/words/", json=body, headers={"X-Admin-Key": ADMIN_KEY})
    ids = {}
    for name in ("ada", "bob", "eve"):
        cognito.attributes["email"] = f"{name}@example.com"
        ids[name] = call(name, "GET", "users/me")["payload"]["id"]
        sql("UPDATE users SET username = $1 WHERE id = $2", name, ids[name])
    return ids


@pytest.fixture
def friends(call, players):
    """ada and bob are friends; eve is a stranger."""
    call("ada", "POST", "friends/", {"username": "bob"})
    call("bob", "POST", f"friends/{players['ada']}/accept")
    return players


@pytest.fixture
def judge(monkeypatch):
    """Stands in for the AI: a sentence scores its length."""
    calls = []

    async def score(word, definition, sentence):
        calls.append(sentence)
        if "outage" in sentence:
            raise ScorerUnavailableError()
        return SentenceScore(
            score=len(sentence), reason="ok", appropriate="rude" not in sentence
        )

    monkeypatch.setattr(env, "openai_api_key", "test-key")
    monkeypatch.setattr(sentence_scorer, "score_sentence", score)
    return calls


def diamonds(user_id):
    return sql("SELECT diamonds FROM user_stats WHERE user_id = $1", user_id)[0][0]


def names(reply, group):
    return [f["username"] for f in reply["payload"][group]]


# Friends


def test_friend_request_is_seen_by_both_and_must_be_accepted(call, players):
    sent = call("ada", "POST", "friends/", {"username": " bob "})
    assert names(sent, "outgoing") == ["bob"] and names(sent, "friends") == []
    assert names(call("bob", "GET", "friends/"), "incoming") == ["ada"]
    # The sender can't accept it themselves.
    assert not call("ada", "POST", f"friends/{players['bob']}/accept")["success"]
    call("ada", "POST", "friends/", {"username": "bob"})
    assert names(call("ada", "GET", "friends/"), "friends") == []
    call("bob", "POST", f"friends/{players['ada']}/accept")
    assert names(call("ada", "GET", "friends/"), "friends") == ["bob"]


def test_asking_each_other_makes_friends(call, players):
    call("ada", "POST", "friends/", {"username": "bob"})
    assert names(call("bob", "POST", "friends/", {"username": "ada"}), "friends") == [
        "ada"
    ]


@pytest.mark.parametrize("name, words", [("nobody", "No player"), ("ada", "your own")])
def test_bad_friend_requests_are_explained(call, players, name, words):
    assert words in call("ada", "POST", "friends/", {"username": name})["message"]


def test_friends_never_reveal_emails(call, friends):
    assert "@" not in json.dumps(call("ada", "GET", "friends/"))


def test_unfriending_works_for_both_and_ends_the_open_duel(call, friends, judge):
    call("ada", "POST", "duels/", {"friendId": friends["bob"]})
    call("bob", "DELETE", f"friends/{friends['ada']}")
    assert names(call("ada", "GET", "friends/"), "friends") == []
    assert call("ada", "GET", "duels/")["payload"]["duels"] == []


# Fake or Fact


def write_fake(call, user, word, text):
    word_id = sql("SELECT id FROM words WHERE word = $1", word)[0]["id"]
    body = {"wordId": word_id, "definition": text}
    return word_id, call(user, "POST", "fakes/write", body)


def answer(call, user, word_id, definition, said_fact):
    body = {"wordId": word_id, "definition": definition, "saidFact": said_fact}
    return call(user, "POST", "fakes/answer", body)


def test_round_has_each_unanswered_word_once_without_the_truth(call, friends):
    cards = call("ada", "GET", "fakes/round")["payload"]
    assert sorted(c["word"] for c in cards) == sorted(REAL)
    assert set(cards[0]) == {"wordId", "word", "partOfSpeech", "definition"}
    assert all(c["definition"] in REAL.values() for c in cards)
    answer(call, "ada", cards[0]["wordId"], cards[0]["definition"], True)
    left = call("ada", "GET", "fakes/round")["payload"]
    assert len(left) == 2 and cards[0]["word"] not in [c["word"] for c in left]


def shown(call, user, tries=40):
    return {
        card["definition"]
        for _ in range(tries)
        for card in call(user, "GET", "fakes/round")["payload"]
    }


def test_only_friends_see_a_fake(call, friends):
    write_fake(call, "bob", "brief", "A tiny suitcase.")
    assert "a tiny suitcase" in shown(call, "ada")
    assert "a tiny suitcase" not in shown(call, "eve")
    assert "a tiny suitcase" not in shown(call, "bob")


def test_fooling_a_friend_pays_the_author(call, friends):
    word_id, _ = write_fake(call, "bob", "brief", "a tiny suitcase")
    result = answer(call, "ada", word_id, "a tiny suitcase", True)["payload"]
    assert result == {
        "correct": False,
        "fact": False,
        "definition": REAL["brief"],
        "author": "bob",
        "authorId": friends["bob"],
        "fakeId": sql("SELECT id FROM fake_definitions")[0]["id"],
        "reward": 0,
    }
    assert (diamonds(friends["ada"]), diamonds(friends["bob"])) == (0, 1)


def test_a_right_answer_pays_once_even_when_sent_twice(call, friends):
    word_id, _ = write_fake(call, "bob", "brief", "a tiny suitcase")
    with ThreadPoolExecutor(5) as threads:
        replies = list(
            threads.map(
                lambda _: answer(call, "ada", word_id, "a tiny suitcase", False),
                range(5),
            )
        )
    assert [r["success"] for r in replies].count(True) == 1
    assert (diamonds(friends["ada"]), diamonds(friends["bob"])) == (1, 0)
    card = sql("SELECT recognition_mastery_score, practice_count FROM word_progress")
    assert [tuple(c) for c in card] == [(1, 1)]


def test_a_made_up_card_is_refused(call, friends):
    word_id, _ = write_fake(call, "bob", "brief", "a tiny suitcase")
    assert not answer(call, "eve", word_id, "a tiny suitcase", False)["success"]
    assert not answer(call, "ada", word_id, "free diamonds", False)["success"]


@pytest.mark.parametrize(
    "text", ["Lasting a short time.", "a briefer chat", "  a  .", "x" * 121]
)
def test_poor_fakes_are_refused(call, players, text):
    assert not write_fake(call, "ada", "brief", text)[1].get("success")


def test_writing_a_fake_offers_another_word_until_none_are_left(call, players):
    nexts = [
        write_fake(call, "ada", word, "a kind of old boat")[1]["payload"]
        for word in REAL
    ]
    assert nexts[0]["word"] != "brief" and nexts[2] is None
    assert not write_fake(call, "ada", "brief", "something else")[1]["success"]


def test_tidy_matches_our_own_style():
    assert tidy("  A  small   Boat. ") == "a small Boat"


# Sentence Duel


@pytest.fixture
def duel(call, friends, judge):
    return call("ada", "POST", "duels/", {"friendId": friends["bob"]})["payload"]


def play(call, user, duel, text):
    body = {"sentence": f"{duel['word']} {text}".strip()}
    return call(user, "POST", f"duels/{duel['id']}/sentence", body)


def test_the_better_sentence_wins_and_stays_secret_until_both_play(call, friends, duel):
    first = play(call, "ada", duel, "long enough " * 6)["payload"]
    assert first["mine"]["score"] >= 60 and first["result"] is None
    waiting = call("bob", "GET", f"duels/{duel['id']}")["payload"]
    assert waiting["opponentPlayed"] and waiting["theirs"] is None
    lost = play(call, "bob", duel, "short")["payload"]
    assert (lost["result"], lost["reward"]) == ("lost", 0)
    assert "long enough" in lost["theirs"]["sentence"]
    won = call("ada", "GET", "duels/")["payload"]["duels"][0]
    assert (won["result"], won["reward"]) == ("won", 5)
    assert (diamonds(friends["ada"]), diamonds(friends["bob"])) == (5, 0)
    usage = sql("SELECT user_id, usage_mastery_score AS s FROM word_progress")
    scores = {r["user_id"]: r["s"] for r in usage}
    assert scores == {friends["ada"]: 1, friends["bob"]: 0}


def test_both_playing_at_once_still_finishes_the_duel(call, friends, duel):
    with ThreadPoolExecutor(2) as threads:
        list(threads.map(lambda who: play(call, who, duel, "same"), ["ada", "bob"]))
    done = call("ada", "GET", f"duels/{duel['id']}")["payload"]
    assert (done["result"], done["reward"]) == ("draw", 2)
    assert (diamonds(friends["ada"]), diamonds(friends["bob"])) == (2, 2)


def test_a_second_sentence_is_refused(call, duel):
    play(call, "ada", duel, "one")
    assert "already" in play(call, "ada", duel, "two")["message"]


def test_a_sentence_without_the_word_never_reaches_the_ai(call, duel, judge):
    url = f"duels/{duel['id']}/sentence"
    reply = call("ada", "POST", url, {"sentence": "Nothing here."})
    assert duel["word"] in reply["message"] and judge == []


def test_the_daily_limit_holds_even_when_requests_arrive_together(
    call, duel, judge, monkeypatch
):
    monkeypatch.setattr(env, "daily_sentence_limit", 3)
    with ThreadPoolExecutor(8) as threads:
        list(threads.map(lambda _: play(call, "ada", duel, "outage"), range(8)))
    assert len(judge) == 3
    assert "for today" in play(call, "ada", duel, "again")["message"]
    assert call("ada", "GET", "duels/")["payload"]["sentencesLeft"] == 0
    assert call("bob", "GET", "duels/")["payload"]["sentencesLeft"] == 3


def test_a_limit_of_zero_turns_scoring_off(call, duel, judge, monkeypatch):
    monkeypatch.setattr(env, "daily_sentence_limit", 0)
    assert not play(call, "ada", duel, "hello")["success"] and judge == []


def test_an_outage_or_a_rude_sentence_saves_nothing(call, duel):
    assert "judge" in play(call, "ada", duel, "outage")["message"]
    assert "friendly" in play(call, "ada", duel, "rude")["message"]
    assert play(call, "ada", duel, "fine now")["success"]


def test_only_the_two_players_can_open_a_duel(call, friends, duel):
    assert not call("eve", "GET", f"duels/{duel['id']}")["success"]
    assert not play(call, "eve", duel, "let me in")["success"]
    assert not call("eve", "POST", "duels/", {"friendId": friends["ada"]})["success"]


def test_one_open_duel_per_pair(call, friends, duel):
    assert not call("bob", "POST", "duels/", {"friendId": friends["ada"]})["success"]


def test_friends_get_a_new_word_each_time(call, friends, judge):
    words = set()
    for challenger, other in (("ada", "bob"), ("bob", "ada"), ("ada", "bob")):
        body = {"friendId": friends[other]}
        duel = call(challenger, "POST", "duels/", body)["payload"]
        words.add(duel["word"])
        play(call, "ada", duel, "one")
        play(call, "bob", duel, "two")
    assert words == set(REAL)


def test_without_a_key_the_game_is_closed(call, friends, monkeypatch):
    monkeypatch.setattr(env, "openai_api_key", "")
    assert call("ada", "GET", "duels/")["payload"]["available"] is False
    assert not call("ada", "POST", "duels/", {"friendId": friends["bob"]})["success"]


@pytest.mark.parametrize("path", ["friends/", "fakes/round", "fakes/write", "duels/"])
def test_the_games_need_a_login(api, path):  # noqa: F811
    assert api.get(f"/api/v1/{path}").status_code == 403


def test_deleting_an_account_removes_its_games(call, friends, duel, judge):
    play(call, "ada", duel, "hello")
    write_fake(call, "ada", "brief", "a tiny suitcase")
    sql("DELETE FROM users WHERE id = $1", friends["ada"])
    for table in ("friendships", "duels", "duel_sentences", "fake_definitions"):
        assert sql(f"SELECT 1 FROM {table}") == []

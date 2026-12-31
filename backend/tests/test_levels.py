"""The level check, practice at the right level, and moving up."""

import pytest

from app.models.levels import CHECK_LENGTH
from app.services.games import WORDS_TO_MOVE_UP
from app.services.levels import check_levels, final_level
from tests.helpers import signed_in
from tests.test_database import (  # noqa: F401
    api,
    pytestmark as needs_database,
    run_seed,
    schema,
    sql,
)

ME = signed_in("new")


def call(api, method, path, body=None):  # noqa: F811
    response = api.request(method, f"/api/v1{path}", json=body, headers=ME)
    assert response.status_code == 200, response.text
    return response.json()


def take_check(api, knows):  # noqa: F811
    """Answer the whole check, getting the words right that knows(level) allows."""
    words = {r["id"]: r for r in sql("SELECT id, level, definition FROM words")}
    answers = []
    while True:
        step = call(api, "POST", "/levels/check", {"answers": answers})["payload"]
        if step["result"]:
            return step["result"], len(answers)
        question = step["question"]
        assert "definition" not in question and len(question["options"]) == 4
        word = words[question["wordId"]]
        answer = word["definition"] if knows(word["level"]) else ""
        answers.append({"wordId": word["id"], "answer": answer})


def set_level(level):
    sql("UPDATE user_preferences SET word_level = $1", level)


def practise(api, goal=10):  # noqa: F811
    sql("UPDATE user_preferences SET daily_word_goal = $1", goal)
    return call(api, "GET", "/quizzes/daily-quiz")["payload"]


def answer(api, word, right=True):  # noqa: F811
    done = word["wordProgress"] or {}
    body = {
        "wordId": word["id"],
        "practiceCount": done.get("practiceCount", 0) + 1,
        "successCount": done.get("successCount", 0) + right,
        "recognitionMasteryScore": done.get("recognitionMasteryScore", 0) + right,
    }
    assert call(api, "PUT", f"/users/progress/words/{word['id']}", body)["success"]


def levels_of(words):
    ids = [word["id"] for word in words]
    return [r["level"] for r in sql("SELECT level FROM words WHERE id = ANY($1)", ids)]


def test_the_check_gets_harder_and_easier():
    assert check_levels([]) == [4]
    assert check_levels([True, True, False]) == [4, 6, 8, 7]
    assert final_level([True] * CHECK_LENGTH) == 10
    assert final_level([False] * CHECK_LENGTH) == 1


@pytest.fixture
def player(api):  # noqa: F811
    run_seed()
    call(api, "GET", "/users/me")
    return api


pytestmark = []


@needs_database
@pytest.mark.parametrize("true_level", [1, 3, 5, 8, 10])
def test_the_check_finds_the_players_level(player, true_level):
    result, asked = take_check(player, lambda level: level <= true_level)
    assert asked == CHECK_LENGTH
    assert abs(result["level"] - true_level) <= 1
    me = call(player, "GET", "/users/me")["payload"]
    assert me["preferences"]["wordLevel"] == result["level"]


@needs_database
def test_new_players_have_no_level_until_they_check_or_skip(player):
    me = call(player, "GET", "/users/me")["payload"]
    assert me["preferences"]["wordLevel"] is None
    assert call(player, "POST", "/levels/skip")["payload"]["level"] == 1
    set_level(6)
    assert call(player, "POST", "/levels/skip")["payload"]["level"] == 6


@needs_database
def test_a_repeated_answer_is_refused(player):
    twice = [{"wordId": 1, "answer": ""}] * 2
    reply = call(player, "POST", "/levels/check", {"answers": twice})
    assert not reply["success"]


@needs_database
def test_the_level_cannot_be_set_through_the_profile(player):
    call(player, "PATCH", "/users/me", {"preferences": {"wordLevel": 9}})
    me = call(player, "GET", "/users/me")["payload"]
    assert me["preferences"]["wordLevel"] is None


@needs_database
def test_practice_needs_no_list_and_new_words_are_never_easier(player):
    set_level(6)
    words = practise(player)
    assert len(words) == 10
    assert set(levels_of(words)) == {6}
    # Once the level runs out, the words get harder.
    sql(
        """INSERT INTO word_progress (user_id, word_id, recognition_mastery_score,
            usage_mastery_score, practice_count, success_count)
        SELECT 1, id, 5, 5, 5, 5 FROM words WHERE level = 6"""
    )
    assert set(levels_of(practise(player))) == {7}


@needs_database
def test_reviews_come_back_after_a_while_and_leave_room_for_new_words(player):
    set_level(5)
    first = practise(player)
    for word in first:
        answer(player, word)
    ids = {word["id"] for word in first}
    assert not ids & {word["id"] for word in practise(player)}
    sql("UPDATE word_progress SET updated_at = now() - INTERVAL '2 days'")
    again = {word["id"] for word in practise(player)}
    assert len(ids & again) == 5 and len(again) == 10


@needs_database
def test_a_wrong_answer_comes_back_soon(player):
    set_level(5)
    word = practise(player)[0]
    answer(player, word, right=False)
    assert word["id"] in {w["id"] for w in practise(player)}


@needs_database
def test_an_easy_list_only_takes_a_small_part_of_practice(player):
    set_level(8)
    [easy] = sql("SELECT id FROM lists WHERE name = 'Around the House'")
    call(player, "POST", "/users/lists", {"listId": easy["id"]})
    assert sorted(levels_of(practise(player))) == [1] * 2 + [8] * 8


@needs_database
def test_enough_right_answers_move_the_player_up(player):
    set_level(4)
    words = practise(player, goal=WORDS_TO_MOVE_UP + 1)
    answer(player, words[0], right=False)
    for word in words[1:-1]:
        answer(player, word)
    level = call(player, "GET", "/levels/me")["payload"]
    assert (level["level"], level["learned"]) == (4, WORDS_TO_MOVE_UP - 1)
    answer(player, words[-1])
    level = call(player, "GET", "/levels/me")["payload"]
    assert (level["level"], level["learned"], level["name"]) == (5, 0, "Thinker")
    assert min(levels_of(practise(player, goal=3))) >= 4


@needs_database
def test_nobody_goes_past_the_top_level(player):
    set_level(10)
    for word in practise(player, goal=WORDS_TO_MOVE_UP):
        answer(player, word)
    level = call(player, "GET", "/levels/me")["payload"]
    assert (level["level"], level["learned"]) == (10, WORDS_TO_MOVE_UP)


@needs_database
def test_games_use_words_near_the_players_level(player):
    set_level(9)
    cards = call(player, "GET", "/fakes/round")["payload"]
    levels = [
        r["level"]
        for r in sql(
            "SELECT level FROM words WHERE id = ANY($1)", [c["wordId"] for c in cards]
        )
    ]
    assert len(levels) == 10 and min(levels) >= 8
    call(player, "GET", "/heist/today")
    [heist] = sql("SELECT level FROM words w JOIN daily_words d ON d.word_id = w.id")
    assert 3 <= heist["level"] <= 7

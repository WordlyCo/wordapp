"""Checks on the word bank, so a slip in a file can't reach users."""

import re
from collections import Counter

import pytest

from app.content.bank import could_be_confused, read_content
from app.models.quiz import QuizType
from app.services.games import word_stem

DATA = read_content()
WORDS = [word for word_list in DATA["lists"] for word in word_list["words"]]
BY_NAME = {word["word"]: word for word in WORDS}
QUIZZES = [(word["word"], quiz) for word in WORDS for quiz in word["quizzes"]]


def test_there_are_plenty_of_words_at_every_level():
    assert len(WORDS) >= 1000
    levels = Counter(word["level"] for word in WORDS)
    assert set(levels) == set(range(1, 11))
    assert min(levels.values()) >= 100


@pytest.mark.parametrize("key", ["word", "definition"])
def test_no_word_or_meaning_is_there_twice(key):
    counts = Counter(word[key] for word in WORDS)
    assert [value for value, count in counts.items() if count > 1] == []


def test_lists_are_unique_and_use_known_categories():
    names = [word_list["name"] for word_list in DATA["lists"]]
    assert len(names) == len(set(names))
    categories = {c["name"] for c in DATA["categories"]}
    for word_list in DATA["lists"]:
        assert word_list["categories"] and set(word_list["categories"]) <= categories


def test_words_are_complete():
    for word in WORDS:
        assert word["definition"] and word["examples"] and word["synonyms"]
        assert not set(word["synonyms"]) & set(word["antonyms"]), word["word"]
        stem = re.escape(word_stem(word["word"]))
        for example in word["examples"]:
            assert re.search(rf"\b{stem}", example, re.IGNORECASE), example
        for text in [word["definition"], *word["synonyms"], *word["antonyms"]]:
            assert not re.search(rf"\b{stem}", text, re.IGNORECASE), word["word"]


def test_each_quiz_has_one_right_answer_among_four():
    for word, quiz in QUIZZES:
        assert QuizType(quiz["quiz_type"])
        assert len(quiz["options"]) == len(set(quiz["options"])) == 4, word
        assert len(quiz["correct_options"]) == 1, word
        assert quiz["correct_options"][0] in quiz["options"], word
        assert all(len(option) <= 255 for option in quiz["options"]), word


def test_every_word_can_be_asked_in_the_level_check():
    for word in WORDS:
        assert any(word["definition"] in q["options"] for q in word["quizzes"])


def test_made_questions_never_offer_a_close_meaning_as_wrong():
    for word, quiz in QUIZZES:
        if quiz["question"].startswith("Which word means"):
            right, *wrong = [BY_NAME[option] for option in quiz["options"]]
            assert right["word"] == word
            assert not any(could_be_confused(right, other) for other in wrong)


def test_questions_stay_the_same_between_runs():
    assert read_content() == DATA


def test_blanks_do_not_offer_a_synonym_as_a_wrong_answer():
    synonyms = {w["word"]: set(w["synonyms"]) for w in WORDS}
    for word, quiz in QUIZZES:
        if quiz["quiz_type"] == QuizType.FILL_IN_THE_BLANK:
            assert quiz["question"].count("_____") == 1, word
            assert not synonyms[word] & set(quiz["options"]), word

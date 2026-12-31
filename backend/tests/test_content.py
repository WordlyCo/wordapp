"""Checks on the starter word lists, so a slip in the file can't reach users."""

import json
import re

from app.models.quiz import QuizType
from app.seed import CONTENT

DATA = json.loads(CONTENT.read_text(encoding="utf-8"))
WORDS = [word for word_list in DATA["lists"] for word in word_list["words"]]
QUIZZES = [(word["word"], quiz) for word in WORDS for quiz in word["quizzes"]]


def test_words_and_lists_are_unique():
    for names in ([w["word"] for w in WORDS], [x["name"] for x in DATA["lists"]]):
        assert len(names) == len(set(names))


def test_lists_use_known_categories_and_levels():
    categories = {c["name"] for c in DATA["categories"]}
    for word_list in DATA["lists"]:
        assert word_list["categories"] and set(word_list["categories"]) <= categories
        assert word_list["difficulty_level"] in (
            "beginner",
            "intermediate",
            "advanced",
        )


def test_words_are_complete():
    for word in WORDS:
        assert word["definition"] and word["examples"] and word["synonyms"]
        assert len(word["quizzes"]) == 2, word["word"]
        assert word["word"] not in word["synonyms"] + word["antonyms"]
        stem = word["word"][:4]
        for example in word["examples"]:
            assert re.search(stem, example, re.IGNORECASE), example


def test_each_quiz_has_one_right_answer_among_four():
    for word, quiz in QUIZZES:
        assert QuizType(quiz["quiz_type"])
        assert len(quiz["options"]) == len(set(quiz["options"])) == 4, word
        assert len(quiz["correct_options"]) == 1, word
        assert quiz["correct_options"][0] in quiz["options"], word
        assert all(len(option) <= 255 for option in quiz["options"]), word


def test_blanks_do_not_offer_a_synonym_as_a_wrong_answer():
    synonyms = {w["word"]: set(w["synonyms"]) for w in WORDS}
    for word, quiz in QUIZZES:
        if quiz["quiz_type"] == QuizType.FILL_IN_THE_BLANK:
            assert quiz["question"].count("_____") == 1, word
            assert not synonyms[word] & set(quiz["options"]), word

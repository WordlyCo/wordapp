import json

import pytest

from app.seed import CONTENT
from app.services.text_filter import is_offensive


@pytest.mark.parametrize(
    "text",
    ["what the fuck", "FUCKER", "f.u.c.k", "f u c k this", "fuuuuck", "sh1t", "$hit",
     "b!tch", "asssshole", "a dick", "xx_fuck_xx", "fück", "two cunts", "bitch.99"],
)  # fmt: skip
def test_offensive_text_is_caught(text):
    assert is_offensive(text)


@pytest.mark.parametrize(
    "text",
    ["a bunch of grapes", "to snigger quietly", "a class assessment", "Scunthorpe",
     "a peacock", "the therapist", "learner-5a1c9f00", "a cocktail", "to push it hard",
     "analysis of data", "a b c", "an assassin", "Dickens", "accumulate", ""],
)  # fmt: skip
def test_ordinary_text_is_allowed(text):
    assert not is_offensive(text)


def test_our_own_words_pass():
    for word_list in json.loads(CONTENT.read_text(encoding="utf-8"))["lists"]:
        for word in word_list["words"]:
            for text in (word["word"], word["definition"], *word["examples"]):
                assert not is_offensive(text), text

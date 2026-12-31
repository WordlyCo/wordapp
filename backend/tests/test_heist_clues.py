import json
import re
from pathlib import Path

import pytest

from app.models.word import Word
from app.services.heist import hide_word, make_clues

CONTENT = Path(__file__).parent.parent / "app" / "content" / "starter.json"
WORDS = [w for li in json.loads(CONTENT.read_text())["lists"] for w in li["words"]]


@pytest.mark.parametrize("entry", WORDS, ids=lambda w: w["word"])
def test_starter_clues_never_give_the_word_away(entry):
    clues = make_clues(Word(**{**entry, "difficulty_level": "beginner", "quizzes": []}))
    # Some words, like "appliance", have no true opposite or synonym.
    has = {"opposite": entry["antonyms"], "similar": entry["synonyms"]}
    kinds = ["opposite", "similar", "sentence", "meaning", "letters"]
    assert [c.kind for c in clues] == [k for k in kinds if has.get(k, True)]
    shown = " ".join(c.text for c in clues)
    assert not re.search(rf"\b{entry['word'][:-1]}", shown, re.IGNORECASE)
    assert "_____" in next(c.text for c in clues if c.kind == "sentence")


@pytest.mark.parametrize("form", ["cite", "Cites", "cited", "citing"])
def test_other_forms_are_hidden_too(form):
    assert hide_word("cite", f"I {form} it") == "I _____ it"


def test_a_word_with_little_material_still_has_clues():
    word = Word(word="apple", definition="a round fruit", difficulty_level="beginner")
    assert [c.kind for c in make_clues(word)] == ["meaning", "letters"]

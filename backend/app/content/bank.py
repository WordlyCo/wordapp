"""The word bank: every word the app teaches, with its questions.

app/content/words/level_01.txt (easiest) to level_10.txt hold most of it, one
word a line:

    word | n, v, a or r | meaning | similar words | opposites or - | example

Lines starting with # begin a list: name | category | icon | description.
starter.json holds the first lists, whose questions were written by hand.
"""

import json
import random
import re
from pathlib import Path
from typing import Any, Dict, List

from app.models.quiz import QuizType

FOLDER = Path(__file__).parent
LEVELS = range(1, 11)
PARTS_OF_SPEECH = {"n": "noun", "v": "verb", "a": "adjective", "r": "adverb"}
# Too common to say that two meanings are close.
FILLER = set(
    """about after again against also always another away because been before
    being between cannot does doing done down each easily even every from give
    giving have having into it's just keep kind like made make making many more
    most much needed needs never often only other others over people person
    place same sees show showing shows small some someone something than that
    the their them then these they thing things this those through time used
    using usual very want wanting way well what when where which while who with
    without words work your yourself""".split()
)


def difficulty(level: int) -> str:
    if level <= 3:
        return "beginner"
    return "intermediate" if level <= 7 else "advanced"


def split(text: str) -> List[str]:
    return [] if text == "-" else [part.strip() for part in text.split(",")]


def read_level(level: int) -> List[Dict[str, Any]]:
    lists = []
    path = FOLDER / "words" / f"level_{level:02}.txt"
    for line in path.read_text(encoding="utf-8").splitlines():
        parts = [part.strip() for part in line.lstrip("#").split("|")]
        if line.startswith("#"):
            name, category, icon, description = parts
            lists.append(
                {
                    "name": name,
                    "description": description,
                    "level": level,
                    "icon_name": icon,
                    "categories": [category],
                    "words": [],
                }
            )
        elif line.strip():
            word, part, definition, synonyms, antonyms, example = parts
            lists[-1]["words"].append(
                {
                    "word": word,
                    "level": level,
                    "part_of_speech": PARTS_OF_SPEECH[part],
                    "definition": definition,
                    "examples": [example],
                    "synonyms": split(synonyms),
                    "antonyms": split(antonyms),
                }
            )
    return lists


def main_words(definition: str) -> set:
    return {
        word[:5]
        for word in re.findall(r"[a-z']+", definition.lower())
        if len(word) > 3 and word not in FILLER
    }


def could_be_confused(one: Dict[str, Any], two: Dict[str, Any]) -> bool:
    """Close enough in meaning that both might look right in one question."""

    def shares(key: str) -> bool:
        return bool(set(one[key]) & set(two[key]))

    return bool(
        {one["word"], *one["synonyms"]} & {two["word"], *two["synonyms"]}
        or shares("antonyms")
        or main_words(one["definition"]) & main_words(two["definition"])
    )


def make_quizzes(
    word: Dict[str, Any], words: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    """Three questions. The same words always give the same questions."""
    dice = random.Random(word["word"])
    others = [other for other in words if other is not word]
    dice.shuffle(others)
    # Wrong answers of the same kind and difficulty don't stand out.
    others.sort(
        key=lambda other: (
            other["part_of_speech"] != word["part_of_speech"],
            abs(other["level"] - word["level"]),
        )
    )
    wrong: List[Dict[str, Any]] = []
    for other in others:
        if not any(could_be_confused(other, chosen) for chosen in [word, *wrong]):
            wrong.append(other)
        if len(wrong) == 3:
            break

    def quiz(question: str, pick) -> Dict[str, Any]:
        options = [pick(choice) for choice in [word, *wrong]]
        return {
            "quiz_type": QuizType.MULTIPLE_CHOICE.value,
            "question": question,
            "options": options,
            "correct_options": options[:1],
        }

    name = word["word"]
    return [
        quiz(f'What does "{name}" mean?', lambda w: w["definition"]),
        quiz(f"Which word means: {word['definition']}?", lambda w: w["word"]),
        quiz(f'Which is closest to "{name}"?', lambda w: w["synonyms"][0]),
    ]


def read_content() -> Dict[str, Any]:
    content = json.loads((FOLDER / "starter.json").read_text(encoding="utf-8"))
    for word_list in content["lists"]:
        for word in word_list["words"]:
            word["level"] = word_list["level"]
    bank = [word_list for level in LEVELS for word_list in read_level(level)]
    words = [word for word_list in bank for word in word_list["words"]]
    for word in words:
        word["quizzes"] = make_quizzes(word, words)
    content["lists"] += bank
    return content

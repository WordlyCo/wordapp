"""Stops the plainly offensive words. Reports are there for everything else."""

import re
import unicodedata

# Offensive wherever they appear, even inside a longer word.
ANYWHERE = (
    "fuck", "motherfuck", "shit", "bitch", "nigger", "nigga", "faggot", "asshole",
    "arsehole", "dickhead", "cocksuck", "blowjob", "handjob", "jackoff", "porn",
    "hitler", "whore", "wetback", "raghead", "towelhead", "cumshot", "dildo",
)  # fmt: skip
# Offensive only as a whole word: "rape" is also in "grape".
WHOLE = (
    "cunt", "cock", "dick", "pussy", "slut", "fag", "kike", "chink", "gook", "spic",
    "tranny", "retard", "rape", "rapist", "wank", "wanker", "twat", "tits", "penis",
    "vagina", "cum", "jizz", "nazi", "kys", "paki", "dyke", "boner", "anal", "pedo",
    "bastard", "piss", "ass", "arse", "sex", "sexy", "nude", "nudes",
)  # fmt: skip
HARMLESS = re.compile(r"snigger|shitake|matsushita|spice[sd]")
LOOKALIKES = str.maketrans("013457@$!", "oieastasi")

ANYWHERE_PATTERN = re.compile("|".join(ANYWHERE))
WHOLE_PATTERN = re.compile(rf"(?<![a-z])(?:{'|'.join(WHOLE)})(?:e?s|ed)?(?![a-z])")
SPELLED_OUT = re.compile(r"(?<![a-z])(?:[a-z][\s._*-]+){2,}[a-z](?![a-z])")


def is_offensive(text: str) -> bool:
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    plain = plain.lower().translate(LOOKALIKES)
    # f.u.c.k and f u c k
    plain = SPELLED_OUT.sub(lambda m: re.sub(r"[^a-z]", "", m[0]), plain)
    # fuuuck, and asssshole, whose double letter belongs there
    for repeated in (r"\1", r"\1\1"):
        version = HARMLESS.sub("", re.sub(r"(.)\1{2,}", repeated, plain))
        if ANYWHERE_PATTERN.search(version) or WHOLE_PATTERN.search(version):
            return True
    return False

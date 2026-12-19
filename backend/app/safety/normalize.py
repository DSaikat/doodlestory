"""Normalises text so evasions like leetspeak, spacing and look-alike letters still match."""

import re
import unicodedata

LEET = str.maketrans(
    {
        "0": "o",
        "1": "i",
        "3": "e",
        "@": "a",
        "$": "s",
        "а": "a",
        "е": "e",
        "о": "o",
        "р": "p",
        "с": "c",
        "у": "y",
        "х": "x",
        "і": "i",
    }
)

MAX_PHRASE_WORDS = 3
MAX_SPELLED = 12
_REPEATS = re.compile(r"(.)\1+")


def _fold(text: str) -> str:
    """Lowercase, strip accents, and map look-alike characters to plain letters."""
    decomposed = unicodedata.normalize("NFKD", text.lower())
    without_accents = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return without_accents.translate(LEET)


def words(text: str) -> list[str]:
    """Plain lowercase words, with anything that is not a letter treated as a space."""
    return re.findall(r"[^\W\d_]+", _fold(text))


def _merge_spaced_letters(tokens: list[str]) -> list[str]:
    """Joins runs of single letters, so "k i l l" becomes "kill"."""
    merged: list[str] = []
    run: list[str] = []
    for token in tokens:
        if len(token) == 1:
            run.append(token)
            continue
        merged.extend(["".join(run)] if len(run) >= 2 else run)
        run = []
        merged.append(token)
    merged.extend(["".join(run)] if len(run) >= 2 else run)
    return merged


def _single_letter_runs(tokens: list[str]) -> list[list[str]]:
    """Maximal runs of one-letter words, such as the letters of "f u c k"."""
    runs: list[list[str]] = []
    run: list[str] = []
    for token in tokens:
        if len(token) == 1:
            run.append(token)
            continue
        if run:
            runs.append(run)
        run = []
    if run:
        runs.append(run)
    return runs


def candidates(text: str) -> set[str]:
    """Every form of the text a blocklist term could match.

    Covers each word, phrases of neighbouring words, and words made of spaced letters
    ("f u c k", including the start of a run after the article "a").
    """
    tokens = words(text)
    found = set(tokens)
    for run in _single_letter_runs(tokens):
        for start in range(len(run)):
            for end in range(start + 2, min(len(run), start + MAX_SPELLED) + 1):
                found.add("".join(run[start:end]))
    for variant in (tokens, _merge_spaced_letters(tokens)):
        found.update(variant)
        for size in range(2, MAX_PHRASE_WORDS + 1):
            for start in range(len(variant) - size + 1):
                found.add(" ".join(variant[start : start + size]))
    return found


def collapse(text: str) -> str:
    """Repeated letters become one, so "blooood" and "blood" compare equal."""
    return " ".join(_REPEATS.sub(r"\1", word) for word in text.split())

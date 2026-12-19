"""Blocklist lookup. Self-harm wins over every other category."""

from functools import cache
from pathlib import Path

from .normalize import candidates, collapse

BLOCKLIST_PATH = Path(__file__).with_name("blocklist.txt")
PRIORITY = [
    "self_harm",
    "weapons",
    "violence",
    "death",
    "sexual",
    "drugs",
    "hate",
    "profanity",
    "brand",
]


@cache
def _terms() -> dict[str, str]:
    """Maps each blocklist term to its category."""
    terms: dict[str, str] = {}
    for line in BLOCKLIST_PATH.read_text().splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        category, term = line.split("|", 1)
        terms[term.strip()] = category.strip()
    return terms


def match_category(text: str) -> str | None:
    """The most serious blocked category found in `text`, or None."""
    keys = {collapse(form) for form in candidates(text)}
    hits = {category for term, category in _terms().items() if collapse(term) in keys}
    for category in PRIORITY:
        if category in hits:
            return category
    return None

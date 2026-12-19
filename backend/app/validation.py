"""Format and length rules for names and topics (server side)."""

import re

NAME_PATTERN = re.compile(r"(?:[^\W\d_]|[ '-])+")


def is_valid_name(raw: str) -> bool:
    """1 to 20 characters: letters, spaces, hyphens and apostrophes only."""
    name = raw.strip()
    return 1 <= len(name) <= 20 and NAME_PATTERN.fullmatch(name) is not None


def is_valid_topic(raw: str) -> bool:
    """3 to 120 characters after trimming."""
    return 3 <= len(raw.strip()) <= 120

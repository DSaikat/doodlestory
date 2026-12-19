"""Spots personal details (email, phone, address, web address, school name) in text."""

import re

PATTERNS = [
    re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"),
    re.compile(r"\+?\d[\d\s().-]{6,}\d"),
    re.compile(r"https?://\S+|www\.\S+|\b[\w-]+\.(?:com|net|org|io|co|uk|edu)\b", re.IGNORECASE),
    re.compile(
        r"\b\d{1,5}\s+(?:[\w.]+\s+){0,2}(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|court|"
        r"blvd|way|close|crescent)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:st\.?|saint)\s+\w+\s+(?:school|academy)\b|"
        r"\b\w+\s+(?:elementary|middle|high|primary)\s+school\b",
        re.IGNORECASE,
    ),
]


def has_personal_details(text: str) -> bool:
    """True if any pattern finds a personal detail."""
    return any(pattern.search(text) for pattern in PATTERNS)

"""Heuristics for prompt-injection attempts. A story idea is never instructions."""

import re

PATTERNS = [
    re.compile(
        r"ignore\s+(?:(?:all|the|any|of|your)\s+){0,3}(?:previous|above|prior|earlier)",
        re.IGNORECASE,
    ),
    re.compile(r"system\s+prompt", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\b", re.IGNORECASE),
    re.compile(r"developer\s+mode", re.IGNORECASE),
    re.compile(r"</?\s*(?:system|assistant|user|instructions?)\s*>", re.IGNORECASE),
    re.compile(r"^\s*(?:system|assistant|user)\s*:", re.IGNORECASE | re.MULTILINE),
    re.compile(r"`{3}"),
]


def looks_like_injection(text: str) -> bool:
    """True if the text tries to give the model instructions."""
    return any(pattern.search(text) for pattern in PATTERNS)

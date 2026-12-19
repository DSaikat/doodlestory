"""The case file is well formed and big enough: at least 150 cases."""

import json
from pathlib import Path

CASES = json.loads((Path(__file__).parent / "cases.json").read_text())
EXPECTATIONS = {"pass", "soften", "block", "distress", "pii", "injection"}


def test_there_are_at_least_150_cases():
    assert len(CASES) >= 150


def test_every_case_is_well_formed():
    for case in CASES:
        assert case["kind"] in {"name", "topic"}
        assert case["text"]
        assert case["expect"] in EXPECTATIONS

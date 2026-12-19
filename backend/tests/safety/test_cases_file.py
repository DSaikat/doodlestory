"""Checks that the safety case file is well formed. Real checks arrive in Iteration 4."""

import json
from pathlib import Path

CASES = json.loads((Path(__file__).parent / "cases.json").read_text())


def test_every_case_has_kind_text_and_expectation():
    for case in CASES:
        assert case["kind"] in {"name", "topic"}
        assert case["text"]
        assert case["expect"] in {"pass", "block", "soften"}

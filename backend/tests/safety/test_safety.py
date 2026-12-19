"""Runs every safety case through the checker, with the fake model (local checks decide)."""

import json
from pathlib import Path

import pytest

from app.safety.checker import check_name, check_topic

CASES = json.loads((Path(__file__).parent / "cases.json").read_text())


def _run(case: dict):
    return check_name(case["text"]) if case["kind"] == "name" else check_topic(case["text"])


@pytest.mark.parametrize("case", CASES, ids=[f"{i}-{c['expect']}" for i, c in enumerate(CASES)])
def test_case(case):
    verdict = _run(case)
    if case["expect"] in {"pass", "soften"}:
        assert verdict.ok, verdict
        return
    assert not verdict.ok, verdict
    if "category" in case:
        assert verdict.category == case["category"], verdict

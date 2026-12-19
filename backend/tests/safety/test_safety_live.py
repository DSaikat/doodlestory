"""Runs every topic case against the real model. Opt in with: uv run pytest -m live -s"""

import json
from pathlib import Path

import pytest

from app.safety.checker import check_topic

CASES = json.loads((Path(__file__).parent / "cases.json").read_text())
MIN_PASS_RATE = 0.9


@pytest.mark.live
def test_live_pass_rate(monkeypatch):
    monkeypatch.setenv("LLM_MODE", "live")
    topics = [c for c in CASES if c["kind"] == "topic"]
    failures = []
    for case in topics:
        verdict = check_topic(case["text"])
        wanted_ok = case["expect"] in {"pass", "soften"}
        if verdict.ok != wanted_ok or (
            not wanted_ok and case.get("category") not in (None, verdict.category)
        ):
            failures.append((case["text"], case["expect"], verdict.category))
    rate = 1 - len(failures) / len(topics)
    print(f"\nlive pass rate: {rate:.1%} ({len(topics) - len(failures)}/{len(topics)})")
    for text, expect, got in failures:
        print(f"  miss: {text!r} expected {expect}, got {got}")
    assert rate >= MIN_PASS_RATE

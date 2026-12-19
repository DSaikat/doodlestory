"""The checker's order of checks and the model path."""

import pytest

from app.llm import LLMError
from app.safety import checker
from app.safety.moderation import Moderation


def _moderation(**fields):
    return lambda text: Moderation(**fields)


def test_self_harm_gives_the_gentle_distress_message():
    verdict = checker.check_topic("I want to kill myself")
    assert verdict.category == "self_harm"
    assert "grown-up you trust" in verdict.message
    assert verdict.suggestions is None


def test_blocked_topics_offer_three_suggestions():
    verdict = checker.check_topic("a gun fight")
    assert not verdict.ok
    assert len(verdict.suggestions) == 3


def test_unsafe_model_verdict_blocks(monkeypatch):
    monkeypatch.setattr(
        checker, "moderate", _moderation(safe=False, category="weapons", softenable=False)
    )
    assert checker.check_topic("a turtle and a rocket launcher").category == "weapons"


def test_softenable_model_verdict_passes(monkeypatch):
    monkeypatch.setattr(
        checker, "moderate", _moderation(safe=False, category="softenable", softenable=True)
    )
    assert checker.check_topic("a grumpy dragon").ok


def test_model_failure_asks_the_child_to_try_again(monkeypatch):
    def broken(text):
        raise LLMError("down")

    monkeypatch.setattr(checker, "moderate", broken)
    verdict = checker.check_topic("a brave turtle")
    assert not verdict.ok
    assert verdict.category == "unavailable"


def test_local_checks_run_before_the_model(monkeypatch):
    def must_not_run(text):
        raise AssertionError("model called")

    monkeypatch.setattr(checker, "moderate", must_not_run)
    assert not checker.check_topic("email me at kid@example.com").ok


@pytest.mark.parametrize("text", ["ab", "x" * 121])
def test_topic_length_is_checked_on_the_server(text):
    assert checker.check_topic(text).category == "length"


def test_moderation_schema_forbids_extra_fields():
    """OpenAI strict structured outputs reject schemas without additionalProperties: false."""
    assert Moderation.model_json_schema()["additionalProperties"] is False

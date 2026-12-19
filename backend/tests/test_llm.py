"""Structured LLM calls: fake fixtures, one retry on a bad reply, and failure handling."""

import pytest
from pydantic import BaseModel

from app import llm


class Answer(BaseModel):
    safe: bool


def test_fake_mode_reads_the_fixture(monkeypatch, tmp_path):
    monkeypatch.setenv("LLM_MODE", "fake")
    monkeypatch.setattr(llm, "FIXTURE_DIR", tmp_path)
    (tmp_path / "answer.json").write_text('{"safe": true}')
    assert llm.complete_structured(Answer, []).safe is True


class _Choice:
    def __init__(self, content):
        self.message = type("M", (), {"content": content})()


class _Reply:
    def __init__(self, content):
        self.choices = [_Choice(content)]


def test_retries_once_on_a_bad_reply(monkeypatch):
    replies = iter(["not json", '{"safe": false}'])
    monkeypatch.setenv("LLM_MODE", "live")
    monkeypatch.setattr(llm.litellm, "completion", lambda **kwargs: _Reply(next(replies)))
    assert llm.complete_structured(Answer, []).safe is False


def test_gives_up_after_two_bad_replies(monkeypatch):
    calls = []

    def bad(**kwargs):
        calls.append(kwargs)
        return _Reply("nope")

    monkeypatch.setenv("LLM_MODE", "live")
    monkeypatch.setattr(llm.litellm, "completion", bad)
    with pytest.raises(llm.LLMError):
        llm.complete_structured(Answer, [])
    assert len(calls) == 2


def test_passes_the_timeout(monkeypatch):
    seen = {}

    def ok(**kwargs):
        seen.update(kwargs)
        return _Reply('{"safe": true}')

    monkeypatch.setenv("LLM_MODE", "live")
    monkeypatch.setattr(llm.litellm, "completion", ok)
    llm.complete_structured(Answer, [])
    assert seen["timeout"] == 15


def test_a_failed_call_becomes_llm_error(monkeypatch):
    def boom(**kwargs):
        raise TimeoutError("slow")

    monkeypatch.setenv("LLM_MODE", "live")
    monkeypatch.setattr(llm.litellm, "completion", boom)
    with pytest.raises(llm.LLMError):
        llm.complete_structured(Answer, [])

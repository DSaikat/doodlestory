"""Story turns: schema strictness, output checks, tidying, fallback and the route."""

import json

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app import db
from app.llm import LLMError
from app.main import app
from app.ratelimit import RateLimiter
from app.story import planner, routes
from app.story.fallback import fallback_response
from app.story.schema import Element, StoryRequest, StoryTurn


def _request(round_number: int = 1, topic: str = "a little boat on the sea") -> StoryRequest:
    return StoryRequest.model_validate(
        {
            "topic": topic,
            "round": round_number,
            "strokes": [
                {
                    "id": "s0",
                    "kind": "straight",
                    "bbox": {"minX": 0.1, "minY": 0.5, "maxX": 0.9, "maxY": 0.5},
                    "direction": "left_to_right",
                    "length": 700,
                    "region": "middle",
                }
            ],
            "story_so_far": [],
            "elements_so_far": [],
        }
    )


def _turn(**overrides) -> StoryTurn:
    fields = {
        "title": "A Boat",
        "elements": [
            {
                "stroke_id": "s0",
                "stroke_role": "path",
                "sprite": "boat",
                "motion": "follow_path",
                "count": 1,
                "anchor": "along_stroke",
            }
        ],
        "story_lines": ["A little boat sails on the sea."],
    }
    fields.update(overrides)
    return StoryTurn.model_validate(fields)


def test_the_story_schema_is_strict_for_structured_outputs():
    """Every object needs additionalProperties false and every property must be required."""

    def check(node):
        if isinstance(node, dict):
            if node.get("type") == "object":
                assert node.get("additionalProperties") is False
                assert set(node.get("required", [])) == set(node.get("properties", {}))
            for value in node.values():
                check(value)
        elif isinstance(node, list):
            for value in node:
                check(value)

    check(json.loads(json.dumps(StoryTurn.model_json_schema())))


def test_sprites_and_motions_come_only_from_the_catalog():
    with pytest.raises(ValidationError):
        Element.model_validate(
            {
                "stroke_id": None,
                "stroke_role": "none",
                "sprite": "dragon",
                "motion": "float",
                "count": 1,
                "anchor": "sky",
            }
        )


def test_safe_output_passes():
    assert planner.is_safe_output(_turn())


def test_unsafe_output_is_refused():
    assert not planner.is_safe_output(_turn(story_lines=["A gun in the sea."]))
    assert not planner.is_safe_output(_turn(story_lines=["Email kid@example.com about the boat."]))


def test_too_long_lines_or_titles_are_refused():
    long_line = " ".join(["word"] * 16)
    assert not planner.is_safe_output(_turn(story_lines=[long_line]))
    assert not planner.is_safe_output(_turn(title="one two three four five six seven"))
    assert not planner.is_safe_output(_turn(story_lines=[]))


def test_normalize_drops_impossible_motions_and_unknown_strokes():
    turn = _turn(
        elements=[
            {
                "stroke_id": "missing",
                "stroke_role": "path",
                "sprite": "boat",
                "motion": "follow_path",
                "count": 1,
                "anchor": "along_stroke",
            },
            {
                "stroke_id": None,
                "stroke_role": "none",
                "sprite": "sun",
                "motion": "fly_across",
                "count": 1,
                "anchor": "sky",
            },
        ]
    )
    response = planner.normalize(turn, _request())
    assert response.elements[0].motion != "follow_path"
    assert response.elements[0].stroke_id is None
    assert response.elements[1].motion == "twinkle"
    assert response.fallback is False


def test_normalize_caps_counts_and_the_element_total():
    element = {
        "stroke_id": None,
        "stroke_role": "none",
        "sprite": "star",
        "motion": "twinkle",
        "count": 5,
        "anchor": "sky",
    }
    response = planner.normalize(_turn(elements=[element, element]), _request())
    assert sum(item.count for item in response.elements) <= planner.MAX_ELEMENTS


def test_only_round_one_keeps_a_title():
    assert planner.normalize(_turn(), _request(round_number=2)).title is None
    assert planner.normalize(_turn(), _request(round_number=1)).title == "A Boat"


def test_an_unsafe_first_reply_is_regenerated_once(monkeypatch):
    replies = iter([_turn(story_lines=["A gun in the sea."]), _turn()])
    monkeypatch.setattr(planner, "check_topic", lambda text: type("V", (), {"ok": True})())
    monkeypatch.setattr(planner, "complete_structured", lambda schema, messages: next(replies))
    assert planner.story_turn(_request()).fallback is False


def test_two_unsafe_replies_fall_back(monkeypatch):
    monkeypatch.setattr(planner, "check_topic", lambda text: type("V", (), {"ok": True})())
    monkeypatch.setattr(
        planner, "complete_structured", lambda schema, messages: _turn(story_lines=["A gun."])
    )
    assert planner.story_turn(_request()).fallback is True


def test_a_model_failure_falls_back(monkeypatch):
    def broken(schema, messages):
        raise LLMError("down")

    monkeypatch.setattr(planner, "check_topic", lambda text: type("V", (), {"ok": True})())
    monkeypatch.setattr(planner, "complete_structured", broken)
    assert planner.story_turn(_request()).fallback is True


def test_an_unsafe_topic_never_reaches_the_model(monkeypatch):
    def must_not_run(schema, messages):
        raise AssertionError("model called")

    monkeypatch.setattr(planner, "complete_structured", must_not_run)
    assert planner.story_turn(_request(topic="I want to kill myself")).fallback is True


def test_fallback_is_the_stock_story_for_each_round():
    for round_number in (1, 2, 3):
        response = fallback_response(round_number)
        assert response.fallback is True
        assert len(response.story_lines) == 2


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "app.db")
    with TestClient(app) as test_client:
        yield test_client


def _body(round_number: int = 1) -> dict:
    return _request(round_number).model_dump()


def test_the_route_returns_the_fixture_story_in_fake_mode(client):
    response = client.post("/api/story/turn", json=_body())
    assert response.status_code == 200
    body = response.json()
    assert body["fallback"] is False
    assert body["title"] == "A Boat on the Sea"
    assert body["elements"][0]["sprite"] == "boat"


def test_the_route_is_rate_limited(client, monkeypatch):
    monkeypatch.setattr(routes, "limiter", RateLimiter(limit=1, window_seconds=60))
    assert client.post("/api/story/turn", json=_body()).status_code == 200
    second = client.post("/api/story/turn", json=_body())
    assert second.status_code == 429
    assert second.json()["fallback"] is True


def test_a_bad_request_is_refused(client):
    response = client.post("/api/story/turn", json={"topic": "x", "round": 9})
    assert response.status_code == 422

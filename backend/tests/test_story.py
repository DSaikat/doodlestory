"""Story turns: schema strictness, output checks, stroke limits, fallback and the route."""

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
from app.story.schema import PenStroke, StoryRequest, StoryTurn


def _stroke(points: int = 3, colour: str = "sea", width: float = 4) -> dict:
    pts = [{"x": 0.1 * i, "y": 0.1 * i} for i in range(points)]
    return {"points": pts, "colour": colour, "width": width, "filled": False}


def _turn(**overrides) -> StoryTurn:
    fields = {
        "title": "A Boat",
        "strokes": [_stroke()],
        "story_lines": ["A little boat sails on the sea."],
        "background": {"colours": ["sky"]},
    }
    fields.update(overrides)
    return StoryTurn.model_validate(fields)


def _request(topic: str = "a little boat on the sea") -> StoryRequest:
    return StoryRequest(topic=topic)


def _fake_topic_check(monkeypatch):
    monkeypatch.setattr(planner, "check_topic", lambda text: type("V", (), {"ok": True})())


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


def test_colours_come_only_from_the_palette():
    with pytest.raises(ValidationError):
        PenStroke.model_validate(_stroke(colour="neon-pink"))


def test_safe_output_passes():
    assert planner.is_safe_output(_turn())


def test_unsafe_output_is_refused():
    assert not planner.is_safe_output(_turn(story_lines=["A gun in the sea."]))
    assert not planner.is_safe_output(_turn(story_lines=["Email kid@example.com about the boat."]))


def test_too_many_or_too_long_lines_and_titles_are_refused():
    assert not planner.is_safe_output(_turn(story_lines=[" ".join(["word"] * 16)]))
    assert not planner.is_safe_output(_turn(title="one two three four five six seven"))
    assert not planner.is_safe_output(_turn(story_lines=[]))
    assert not planner.is_safe_output(_turn(story_lines=["A line."] * 6))


def test_points_are_clamped_to_the_canvas():
    wild = _stroke(points=3)
    wild["points"] = [{"x": 9, "y": -9}, {"x": 0, "y": 0}, {"x": 0.2, "y": 0.1}]
    (stroke,) = planner.tidy_strokes([PenStroke.model_validate(wild)])
    assert (stroke.points[0].x, stroke.points[0].y) == (1, 0)


def test_widths_are_clamped():
    thin, thick = (
        planner.tidy_strokes([PenStroke.model_validate(_stroke(width=w))])[0] for w in (0, 99)
    )
    assert thin.width == planner.MIN_WIDTH
    assert thick.width == planner.MAX_WIDTH


def test_strokes_with_too_few_points_are_dropped():
    kept = planner.tidy_strokes(
        [PenStroke.model_validate(_stroke(points=1)), PenStroke.model_validate(_stroke(points=4))]
    )
    assert len(kept) == 1


def test_stroke_and_point_counts_are_capped():
    many = [PenStroke.model_validate(_stroke(points=40)) for _ in range(30)]
    kept = planner.tidy_strokes(many)
    assert len(kept) <= planner.MAX_STROKES
    assert sum(len(stroke.points) for stroke in kept) <= planner.MAX_TOTAL_POINTS


def test_an_unsafe_first_reply_is_regenerated_once(monkeypatch):
    replies = iter([_turn(story_lines=["A gun in the sea."]), _turn()])
    _fake_topic_check(monkeypatch)
    monkeypatch.setattr(planner, "complete_structured", lambda schema, messages: next(replies))
    assert planner.story_turn(_request()).fallback is False


def test_two_unsafe_replies_fall_back(monkeypatch):
    _fake_topic_check(monkeypatch)
    monkeypatch.setattr(
        planner, "complete_structured", lambda schema, messages: _turn(story_lines=["A gun."])
    )
    assert planner.story_turn(_request()).fallback is True


def test_a_reply_with_no_drawable_strokes_is_not_used(monkeypatch):
    _fake_topic_check(monkeypatch)
    monkeypatch.setattr(
        planner, "complete_structured", lambda schema, messages: _turn(strokes=[])
    )
    assert planner.story_turn(_request()).fallback is True


def test_a_model_failure_falls_back(monkeypatch):
    def broken(schema, messages):
        raise LLMError("down")

    _fake_topic_check(monkeypatch)
    monkeypatch.setattr(planner, "complete_structured", broken)
    assert planner.story_turn(_request()).fallback is True


def test_an_unsafe_topic_never_reaches_the_model(monkeypatch):
    def must_not_run(schema, messages):
        raise AssertionError("model called")

    monkeypatch.setattr(planner, "complete_structured", must_not_run)
    assert planner.story_turn(_request(topic="I want to kill myself")).fallback is True


def test_the_prompt_carries_the_topic_in_tags_and_the_palette():
    user = planner.build_messages(_request("a dragon"))[1]["content"]
    assert "<topic>a dragon</topic>" in user
    assert '"allowed_colours"' in user


def test_fallback_is_the_stock_story_with_strokes_and_lines():
    response = fallback_response()
    assert response.fallback is True
    assert response.title
    assert 4 <= len(response.story_lines) <= planner.MAX_LINES
    assert response.strokes


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "app.db")
    with TestClient(app) as test_client:
        yield test_client


def test_the_route_returns_the_fixture_story_in_fake_mode(client):
    response = client.post("/api/story/turn", json={"topic": "a little boat on the sea"})
    assert response.status_code == 200
    body = response.json()
    assert body["fallback"] is False
    assert body["title"] == "A Boat on the Sea"
    assert len(body["story_lines"]) == 2
    assert body["strokes"][0]["colour"] == "bark"


def test_the_route_is_rate_limited(client, monkeypatch):
    monkeypatch.setattr(routes, "limiter", RateLimiter(limit=1, window_seconds=60))
    body = {"topic": "a little boat on the sea"}
    assert client.post("/api/story/turn", json=body).status_code == 200
    second = client.post("/api/story/turn", json=body)
    assert second.status_code == 429
    assert second.json()["fallback"] is True


def test_a_bad_request_is_refused(client):
    response = client.post("/api/story/turn", json={})
    assert response.status_code == 422

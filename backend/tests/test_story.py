"""Story turns: schema strictness, output checks, drawing limits, fillers, fallback and the route."""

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
from app.story.schema import Drawing, Shape, StoryRequest, StoryTurn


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
            "objects_on_canvas": [],
        }
    )


def _shape(kind: str = "polygon", points: int = 3, colour: str = "sea") -> dict:
    pts = [{"x": 0.1 * i, "y": 0.1 * i} for i in range(points)]
    return {"kind": kind, "points": pts, "rx": 0, "ry": 0, "colour": colour, "filled": True}


def _drawing(**overrides) -> dict:
    fields = {
        "name": "boat",
        "sprite": None,
        "shapes": [_shape()],
        "motion": "bounce",
        "stroke_id": None,
        "anchor_x": 0.5,
        "anchor_y": 0.5,
        "size": 0.3,
    }
    fields.update(overrides)
    return fields


def _turn(objects=None, **overrides) -> StoryTurn:
    fields = {
        "title": "A Boat",
        "objects": objects if objects is not None else [_drawing()],
        "story_lines": ["A little boat sails on the sea."],
        "background": {"colours": ["sky"]},
    }
    fields.update(overrides)
    return StoryTurn.model_validate(fields)


def _fake_checks(monkeypatch):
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


def test_sprites_colours_and_motions_come_only_from_the_catalog():
    with pytest.raises(ValidationError):
        Drawing.model_validate(_drawing(sprite="dragon"))
    with pytest.raises(ValidationError):
        Shape.model_validate(_shape(colour="neon-pink"))
    with pytest.raises(ValidationError):
        Drawing.model_validate(_drawing(motion="teleport"))


def test_safe_output_passes():
    assert planner.is_safe_output(_turn())


def test_unsafe_output_is_refused():
    assert not planner.is_safe_output(_turn(story_lines=["A gun in the sea."]))
    assert not planner.is_safe_output(_turn(story_lines=["Email kid@example.com about the boat."]))


def test_too_long_lines_or_titles_are_refused():
    assert not planner.is_safe_output(_turn(story_lines=[" ".join(["word"] * 16)]))
    assert not planner.is_safe_output(_turn(title="one two three four five six seven"))
    assert not planner.is_safe_output(_turn(story_lines=[]))


def test_shapes_are_clamped_to_the_object_box():
    wild = _shape(points=3)
    wild["points"] = [{"x": 9, "y": -9}, {"x": 0, "y": 0}, {"x": 0.2, "y": 0.1}]
    response = planner.normalize(_turn(objects=[_drawing(shapes=[wild])]), _request())
    point = response.objects[0].shapes[0].points[0]
    assert point.x <= planner.MAX_RADIUS and point.y >= -planner.MAX_RADIUS


def test_shapes_that_cannot_be_drawn_are_dropped():
    two_point_polygon = _shape(points=2)
    response = planner.normalize(
        _turn(objects=[_drawing(shapes=[two_point_polygon, _shape(points=3)])]), _request()
    )
    assert len(response.objects[0].shapes) == 1


def test_an_object_per_turn_and_shapes_per_object_are_capped():
    many = [_drawing(shapes=[_shape() for _ in range(12)]) for _ in range(9)]
    response = planner.normalize(_turn(objects=many), _request())
    assert len(response.objects) <= planner.MAX_OBJECTS
    assert all(len(obj.shapes) <= planner.MAX_SHAPES_PER_OBJECT for obj in response.objects)
    assert sum(len(obj.shapes) for obj in response.objects) <= planner.MAX_SHAPES_TOTAL


def test_fillers_are_added_so_the_canvas_is_not_empty():
    response = planner.normalize(_turn(objects=[_drawing()]), _request())
    assert len(response.objects) >= planner.MIN_OBJECTS
    fillers = [obj for obj in response.objects if obj.sprite]
    assert len({obj.sprite for obj in fillers}) == len(fillers)


def test_a_sprite_object_keeps_its_sprite_and_drops_its_shapes():
    sprite = _drawing(sprite="sun", motion="twinkle", shapes=[_shape()])
    response = planner.normalize(_turn(objects=[sprite]), _request())
    first = response.objects[0]
    assert first.sprite == "sun"
    assert first.shapes == []


def test_follow_path_needs_a_stroke():
    response = planner.normalize(
        _turn(objects=[_drawing(motion="follow_path", stroke_id="nope")]), _request()
    )
    assert response.objects[0].motion != "follow_path"
    attached = planner.normalize(
        _turn(objects=[_drawing(motion="follow_path", stroke_id="s0")]), _request()
    )
    assert attached.objects[0].motion == "follow_path"
    assert attached.objects[0].stroke_id == "s0"


def test_only_round_one_keeps_a_title():
    assert planner.normalize(_turn(), _request(round_number=2)).title is None
    assert planner.normalize(_turn(), _request(round_number=1)).title == "A Boat"


def test_an_unsafe_first_reply_is_regenerated_once(monkeypatch):
    replies = iter([_turn(story_lines=["A gun in the sea."]), _turn()])
    _fake_checks(monkeypatch)
    monkeypatch.setattr(planner, "complete_structured", lambda schema, messages: next(replies))
    assert planner.story_turn(_request()).fallback is False


def test_two_unsafe_replies_fall_back(monkeypatch):
    _fake_checks(monkeypatch)
    monkeypatch.setattr(
        planner, "complete_structured", lambda schema, messages: _turn(story_lines=["A gun."])
    )
    assert planner.story_turn(_request()).fallback is True


def test_a_model_failure_falls_back(monkeypatch):
    def broken(schema, messages):
        raise LLMError("down")

    _fake_checks(monkeypatch)
    monkeypatch.setattr(planner, "complete_structured", broken)
    assert planner.story_turn(_request()).fallback is True


def test_an_unsafe_topic_never_reaches_the_model(monkeypatch):
    def must_not_run(schema, messages):
        raise AssertionError("model called")

    monkeypatch.setattr(planner, "complete_structured", must_not_run)
    assert planner.story_turn(_request(topic="I want to kill myself")).fallback is True


def test_the_prompt_includes_what_is_already_on_the_canvas():
    body = StoryRequest.model_validate(
        {**_request().model_dump(), "objects_on_canvas": [{"name": "boat", "x": 0.4, "y": 0.5}]}
    )
    user = planner.build_messages(body)[1]["content"]
    assert '"objects_on_canvas": [{"name": "boat", "x": 0.4, "y": 0.5}]' in user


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


def test_the_route_returns_the_fixture_drawing_in_fake_mode(client):
    response = client.post("/api/story/turn", json=_body())
    assert response.status_code == 200
    body = response.json()
    assert body["fallback"] is False
    assert body["title"] == "A Boat on the Sea"
    assert body["objects"][0]["shapes"][0]["colour"] == "sea"


def test_the_route_is_rate_limited(client, monkeypatch):
    monkeypatch.setattr(routes, "limiter", RateLimiter(limit=1, window_seconds=60))
    assert client.post("/api/story/turn", json=_body()).status_code == 200
    second = client.post("/api/story/turn", json=_body())
    assert second.status_code == 429
    assert second.json()["fallback"] is True


def test_a_bad_request_is_refused(client):
    response = client.post("/api/story/turn", json={"topic": "x", "round": 9})
    assert response.status_code == 422


def test_background_colours_come_from_the_palette_and_are_capped():
    from app.story.schema import Background

    assert planner.normalize(
        _turn(background=Background(colours=["sky", "sea", "leaf", "sun"])), _request()
    ).background.colours == ["sky", "sea", "leaf"]
    assert planner.normalize(
        _turn(background=Background(colours=[])), _request()
    ).background.colours == ["sky"]
    assert fallback_response(1).background.colours == ["sky", "sand"]

"""One story turn: check the topic, ask the model, check its output, and tidy the result."""

from app.catalog import fallback_motion, sprite_by_id
from app.llm import LLMError, complete_structured
from app.safety.blocklist import match_category
from app.safety.checker import check_topic
from app.safety.pii import has_personal_details
from app.story.fallback import fallback_response
from app.story.prompts import build_messages
from app.story.schema import (
    Background,
    Drawing,
    Point2,
    Shape,
    StoryRequest,
    StoryResponse,
    StoryTurn,
)

MAX_OBJECTS = 6
MIN_OBJECTS = 3
MAX_SHAPES_PER_OBJECT = 8
MAX_SHAPES_TOTAL = 40
MAX_POINTS_PER_SHAPE = 12
MAX_RADIUS = 0.6
MAX_LINE_WORDS = 15
MAX_TITLE_WORDS = 6
MAX_LINES = 3
MAX_NAME_LENGTH = 30
MAX_BACKGROUND_COLOURS = 3
ATTEMPTS = 2
# Filler objects keep the canvas from looking empty. Spots are (x, y) on the canvas.
FILLER_SPRITES = ["cloud", "tree", "flower", "sun"]
FILLER_SPOTS = [(0.2, 0.2), (0.8, 0.22), (0.15, 0.8), (0.85, 0.8), (0.5, 0.15)]


def _clamp(value: float, low: float, high: float) -> float:
    return min(high, max(low, value))


def _text_is_safe(text: str) -> bool:
    return match_category(text) is None and not has_personal_details(text)


def is_safe_output(turn: StoryTurn) -> bool:
    """Lengths, the blocklist and personal details, checked on every line and the title."""
    if not 1 <= len(turn.story_lines) <= MAX_LINES:
        return False
    if any(len(line.split()) > MAX_LINE_WORDS for line in turn.story_lines):
        return False
    if turn.title is not None and len(turn.title.split()) > MAX_TITLE_WORDS:
        return False
    texts = [*turn.story_lines, *([turn.title] if turn.title else [])]
    return all(_text_is_safe(text) for text in texts)


def _tidy_shape(shape: Shape) -> Shape | None:
    """Clamps points and radii. Returns None for a shape that cannot be drawn."""
    points = [
        Point2(x=_clamp(p.x, -MAX_RADIUS, MAX_RADIUS), y=_clamp(p.y, -MAX_RADIUS, MAX_RADIUS))
        for p in shape.points[:MAX_POINTS_PER_SHAPE]
    ]
    if shape.kind == "ellipse":
        if not points or shape.rx <= 0 or shape.ry <= 0:
            return None
        rx, ry = _clamp(shape.rx, 0.01, MAX_RADIUS), _clamp(shape.ry, 0.01, MAX_RADIUS)
        return Shape(
            kind="ellipse",
            points=points[:1],
            rx=rx,
            ry=ry,
            colour=shape.colour,
            filled=shape.filled,
        )
    minimum = 3 if shape.kind == "polygon" else 2
    if len(points) < minimum:
        return None
    return Shape(
        kind=shape.kind, points=points, rx=0, ry=0, colour=shape.colour, filled=shape.filled
    )


def _tidy_object(drawing: Drawing, stroke_ids: set[str], budget: int) -> tuple[Drawing | None, int]:
    """Tidies one object. Returns the object (or None) and how many shapes it used."""
    motion = drawing.motion
    stroke_id = drawing.stroke_id if drawing.stroke_id in stroke_ids else None
    size = _clamp(drawing.size, 0.08, 0.5)
    anchor_x, anchor_y = _clamp(drawing.anchor_x, 0.05, 0.95), _clamp(drawing.anchor_y, 0.05, 0.95)
    if drawing.sprite is not None:
        allowed = sprite_by_id(drawing.sprite)["allowed_motions"]
        if motion not in allowed or (motion == "follow_path" and stroke_id is None):
            motion = fallback_motion(drawing.sprite)
        tidy = Drawing(
            name=drawing.name[:MAX_NAME_LENGTH],
            sprite=drawing.sprite,
            shapes=[],
            motion=motion,
            stroke_id=stroke_id,
            anchor_x=anchor_x,
            anchor_y=anchor_y,
            size=size,
        )
        return tidy, 0
    if motion == "follow_path" and stroke_id is None:
        motion = "float"
    shapes = []
    for shape in drawing.shapes[:MAX_SHAPES_PER_OBJECT]:
        if len(shapes) >= budget:
            break
        tidied = _tidy_shape(shape)
        if tidied is not None:
            shapes.append(tidied)
    if not shapes:
        return None, 0
    tidy = Drawing(
        name=drawing.name[:MAX_NAME_LENGTH],
        sprite=None,
        shapes=shapes,
        motion=motion,
        stroke_id=stroke_id,
        anchor_x=anchor_x,
        anchor_y=anchor_y,
        size=size,
    )
    return tidy, len(shapes)


def _filler(index: int, taken: set[str]) -> Drawing | None:
    """A catalog sprite placed in a spare spot, so the picture is not empty."""
    for sprite_id in FILLER_SPRITES:
        if sprite_id in taken:
            continue
        sprite = sprite_by_id(sprite_id)
        x, y = FILLER_SPOTS[index % len(FILLER_SPOTS)]
        return Drawing(
            name=sprite_id,
            sprite=sprite_id,
            shapes=[],
            motion=fallback_motion(sprite_id),
            stroke_id=None,
            anchor_x=x,
            anchor_y=y,
            size=sprite["default_size"],
        )
    return None


def normalize(turn: StoryTurn, request: StoryRequest) -> StoryResponse:
    """Tidies every object, caps the counts, and adds filler objects when there are too few."""
    stroke_ids = {stroke.id for stroke in request.strokes}
    objects: list[Drawing] = []
    budget = MAX_SHAPES_TOTAL
    for drawing in turn.objects:
        if len(objects) >= MAX_OBJECTS:
            break
        tidy, used = _tidy_object(drawing, stroke_ids, budget)
        if tidy is not None:
            objects.append(tidy)
            budget -= used
    taken = {obj.sprite for obj in objects if obj.sprite}
    index = 0
    while len(objects) < MIN_OBJECTS and len(objects) < MAX_OBJECTS:
        filler = _filler(index, taken)
        if filler is None:
            break
        objects.append(filler)
        taken.add(filler.sprite or "")
        index += 1
    return StoryResponse(
        title=turn.title if request.round == 1 else None,
        objects=objects,
        story_lines=turn.story_lines,
        background=Background(colours=turn.background.colours[:MAX_BACKGROUND_COLOURS] or ["sky"]),
        fallback=False,
    )


def story_turn(request: StoryRequest) -> StoryResponse:
    """The story and drawing for this round. Falls back to stock lines on any problem."""
    if not check_topic(request.topic).ok:
        return fallback_response(request.round)
    for _ in range(ATTEMPTS):
        try:
            turn = complete_structured(StoryTurn, build_messages(request))
        except LLMError:
            break
        if is_safe_output(turn):
            return normalize(turn, request)
    return fallback_response(request.round)

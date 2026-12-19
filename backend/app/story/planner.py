"""One story turn: check the topic, ask the model, check its output, and tidy the result."""

from app.catalog import fallback_motion, sprite_by_id
from app.llm import LLMError, complete_structured
from app.safety.blocklist import match_category
from app.safety.checker import check_topic
from app.safety.pii import has_personal_details
from app.story.fallback import fallback_response
from app.story.prompts import build_messages
from app.story.schema import Element, StoryRequest, StoryResponse, StoryTurn

MAX_ELEMENTS = 6
MAX_COUNT = 5
MAX_LINE_WORDS = 15
MAX_TITLE_WORDS = 6
MAX_LINES = 3
ATTEMPTS = 2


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


def normalize(turn: StoryTurn, request: StoryRequest) -> StoryResponse:
    """Drops impossible motions, caps counts and the element total, and keeps known strokes only."""
    stroke_ids = {stroke.id for stroke in request.strokes}
    elements: list[Element] = []
    budget = MAX_ELEMENTS
    for element in turn.elements:
        if budget <= 0:
            break
        allowed = sprite_by_id(element.sprite)["allowed_motions"]
        stroke_id = element.stroke_id if element.stroke_id in stroke_ids else None
        motion = element.motion if element.motion in allowed else fallback_motion(element.sprite)
        if motion == "follow_path" and stroke_id is None:
            motion = fallback_motion(element.sprite)
        count = min(max(element.count, 1), MAX_COUNT, budget)
        elements.append(
            Element(
                stroke_id=stroke_id,
                stroke_role=element.stroke_role,
                sprite=element.sprite,
                motion=motion,
                count=count,
                anchor=element.anchor,
            )
        )
        budget -= count
    return StoryResponse(
        title=turn.title if request.round == 1 else None,
        elements=elements,
        story_lines=turn.story_lines,
        fallback=False,
    )


def story_turn(request: StoryRequest) -> StoryResponse:
    """The story for this round. Falls back to stock lines on any problem, never raises."""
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

"""One story turn: check the topic, ask the model, check its output, and tidy the picture."""

from app.llm import LLMError, complete_structured
from app.safety.blocklist import match_category
from app.safety.checker import check_topic
from app.safety.pii import has_personal_details
from app.story.fallback import fallback_response
from app.story.prompts import build_messages
from app.story.schema import Background, PenStroke, Point2, StoryRequest, StoryResponse, StoryTurn

MAX_LINES = 5
MAX_LINE_WORDS = 15
MAX_TITLE_WORDS = 6
MAX_STROKES = 14
MAX_POINTS_PER_STROKE = 30
MAX_TOTAL_POINTS = 600
MIN_POINTS = 2
MIN_WIDTH = 2
MAX_WIDTH = 16
MAX_BACKGROUND_COLOURS = 3
ATTEMPTS = 2
# A whole picture plus story is much longer than a moderation reply: about 25 s in testing.
STORY_TIMEOUT_SECONDS = 60


def _clamp(value: float, low: float, high: float) -> float:
    return min(high, max(low, value))


def _text_is_safe(text: str) -> bool:
    return match_category(text) is None and not has_personal_details(text)


def is_safe_output(turn: StoryTurn) -> bool:
    """Counts and lengths, the blocklist and personal details, checked on the title and every line."""
    if not 1 <= len(turn.story_lines) <= MAX_LINES:
        return False
    if any(len(line.split()) > MAX_LINE_WORDS for line in turn.story_lines):
        return False
    if len(turn.title.split()) > MAX_TITLE_WORDS:
        return False
    return all(_text_is_safe(text) for text in [turn.title, *turn.story_lines])


def _tidy_stroke(stroke: PenStroke) -> PenStroke | None:
    """Clamps points and width. Returns None for a stroke with too few points to draw."""
    points = [
        Point2(x=_clamp(p.x, 0, 1), y=_clamp(p.y, 0, 1))
        for p in stroke.points[:MAX_POINTS_PER_STROKE]
    ]
    if len(points) < MIN_POINTS:
        return None
    return PenStroke(
        points=points,
        colour=stroke.colour,
        width=_clamp(stroke.width, MIN_WIDTH, MAX_WIDTH),
        filled=stroke.filled,
    )


def tidy_strokes(strokes: list[PenStroke]) -> list[PenStroke]:
    """Keeps at most MAX_STROKES strokes and MAX_TOTAL_POINTS points in all."""
    kept: list[PenStroke] = []
    budget = MAX_TOTAL_POINTS
    for stroke in strokes[:MAX_STROKES]:
        tidy = _tidy_stroke(stroke)
        if tidy is None:
            continue
        if len(tidy.points) > budget:
            break
        kept.append(tidy)
        budget -= len(tidy.points)
    return kept


def story_turn(request: StoryRequest) -> StoryResponse:
    """The story and picture for this topic. Falls back to the stock story on any problem."""
    if not check_topic(request.topic).ok:
        return fallback_response()
    for _ in range(ATTEMPTS):
        try:
            turn = complete_structured(
                StoryTurn, build_messages(request), timeout_seconds=STORY_TIMEOUT_SECONDS
            )
        except LLMError:
            break
        strokes = tidy_strokes(turn.strokes)
        if strokes and is_safe_output(turn):
            return StoryResponse(
                title=turn.title,
                background=Background(colours=turn.background.colours[:MAX_BACKGROUND_COLOURS] or ["sky"]),
                strokes=strokes,
                story_lines=turn.story_lines,
                fallback=False,
            )
    return fallback_response()

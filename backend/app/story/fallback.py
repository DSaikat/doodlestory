"""The stock story, for when the model is unavailable or its output is not safe."""

from app.catalog import FALLBACK
from app.story.schema import Background, StoryResponse


def fallback_response() -> StoryResponse:
    """The stock title, background, strokes and lines from `catalog/fallback-story.json`."""
    return StoryResponse(
        title=FALLBACK["title"],
        background=Background(colours=FALLBACK["background"]),
        strokes=FALLBACK["strokes"],
        story_lines=FALLBACK["lines"],
        fallback=True,
    )

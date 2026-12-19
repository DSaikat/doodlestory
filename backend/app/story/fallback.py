"""Gentle stock story for when the model is unavailable or its output is not safe."""

from app.catalog import FALLBACK
from app.story.schema import Background, StoryResponse


def fallback_response(round_number: int) -> StoryResponse:
    """The stock lines for this round. The browser adds the local scene plan."""
    return StoryResponse(
        title=FALLBACK["title"] if round_number == 1 else None,
        objects=[],
        story_lines=FALLBACK["lines"][round_number - 1],
        background=Background(colours=FALLBACK["background"]),
        fallback=True,
    )

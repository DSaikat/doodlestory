"""Story shapes: what the model must return, and what the browser receives.

The picture is a painted background plus a list of brush strokes. Each stroke is a polyline of
points in 0..1 canvas coordinates, painted in a palette colour at a width in canvas pixels.
The browser only paints them.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.catalog import COLOUR_NAMES

Colour = Literal[COLOUR_NAMES]


class Strict(BaseModel):
    """Every field is required and no extra fields are allowed (strict structured outputs)."""

    model_config = ConfigDict(extra="forbid")


class Point2(Strict):
    x: float
    y: float


class PenStroke(Strict):
    """A brush stroke. A filled stroke is a closed shape painted solid in its colour."""

    points: list[Point2]
    colour: Colour
    width: float
    filled: bool


class Background(Strict):
    """The painted background, top to bottom, as 1 to 3 palette colours."""

    colours: list[Colour]


class StoryRequest(Strict):
    topic: str


class StoryTurn(Strict):
    """What the model returns: a title, the painted background, the strokes and the story lines."""

    title: str
    background: Background
    strokes: list[PenStroke]
    story_lines: list[str]


class StoryResponse(Strict):
    title: str
    background: Background
    strokes: list[PenStroke]
    story_lines: list[str]
    fallback: bool


class ThinkingLine(Strict):
    """One quirky line shown while the story is being made."""

    line: str


class ThinkingResponse(Strict):
    line: str
    fallback: bool


class ButtonLabel(Strict):
    """A short, clever call-to-action for the topic button."""

    label: str


class ButtonLabelResponse(Strict):
    label: str
    fallback: bool

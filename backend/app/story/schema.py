"""Story turn shapes: what the model must return, and what the browser receives.

An object is either a catalog sprite (`sprite` set) or a drawing made of simple shapes in a
fixed palette (`shapes`). The browser draws shapes with its own code; nothing is executed.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.catalog import COLOUR_NAMES, MOTION_IDS, SPRITE_IDS

SpriteId = Literal[SPRITE_IDS]
MotionId = Literal[MOTION_IDS]
Colour = Literal[COLOUR_NAMES]
ShapeKind = Literal["ellipse", "polygon", "line"]
Kind = Literal["dot", "straight", "curve", "wave", "loop", "spiral", "scribble"]
Direction = Literal["left_to_right", "right_to_left", "up", "down", "none"]
Region = Literal["sky", "middle", "ground"]


class Strict(BaseModel):
    """Every field is required and no extra fields are allowed (strict structured outputs)."""

    model_config = ConfigDict(extra="forbid")


class Point2(Strict):
    x: float
    y: float


class Shape(Strict):
    """One shape in object coordinates: the object is centred on (0, 0), about -0.5..0.5 wide.

    An ellipse uses `points[0]` as its centre and `rx`/`ry` as radii. Polygons and lines use
    `points` as their outline. `rx` and `ry` are 0 for polygons and lines.
    """

    kind: ShapeKind
    points: list[Point2]
    rx: float
    ry: float
    colour: Colour
    filled: bool


class Drawing(Strict):
    name: str
    sprite: SpriteId | None
    shapes: list[Shape]
    motion: MotionId
    stroke_id: str | None
    anchor_x: float
    anchor_y: float
    size: float


class Background(Strict):
    """The picture's background, top to bottom, as 1 to 3 palette colours (a gradient if 2 or 3)."""

    colours: list[Colour]


class StoryTurn(Strict):
    title: str | None
    objects: list[Drawing]
    story_lines: list[str]
    background: Background


class BBox(Strict):
    minX: float
    minY: float
    maxX: float
    maxY: float


class StrokeInfo(Strict):
    """A stroke as geometry only. Raw points never leave the browser."""

    id: str
    kind: Kind
    bbox: BBox
    direction: Direction
    length: float
    region: Region


class CanvasObject(Strict):
    """Something already on the canvas: its name and where it sits (0..1)."""

    name: str
    x: float
    y: float


class StoryRequest(Strict):
    topic: str
    round: Literal[1, 2, 3]
    strokes: list[StrokeInfo] = Field(max_length=10)
    story_so_far: list[str] = Field(max_length=20)
    objects_on_canvas: list[CanvasObject] = Field(max_length=30)


class StoryResponse(Strict):
    title: str | None
    objects: list[Drawing]
    story_lines: list[str]
    background: Background
    fallback: bool

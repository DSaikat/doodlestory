"""Story turn shapes: what the model must return, and what the browser receives."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.catalog import MOTION_IDS, SPRITE_IDS

SpriteId = Literal[SPRITE_IDS]
MotionId = Literal[MOTION_IDS]
Role = Literal["path", "ground", "hill", "river", "string", "sun", "ball", "none"]
Anchor = Literal["along_stroke", "stroke_start", "stroke_end", "on_stroke", "sky", "ground"]
Kind = Literal["dot", "straight", "curve", "wave", "loop", "spiral", "scribble"]
Direction = Literal["left_to_right", "right_to_left", "up", "down", "none"]
Region = Literal["sky", "middle", "ground"]


class Strict(BaseModel):
    """Every field is required and no extra fields are allowed (strict structured outputs)."""

    model_config = ConfigDict(extra="forbid")


class Element(Strict):
    stroke_id: str | None
    stroke_role: Role
    sprite: SpriteId
    motion: MotionId
    count: int
    anchor: Anchor


class StoryTurn(Strict):
    title: str | None
    elements: list[Element]
    story_lines: list[str]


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


class SpriteOnCanvas(Strict):
    sprite: str
    motion: str


class StoryRequest(Strict):
    topic: str
    round: Literal[1, 2, 3]
    strokes: list[StrokeInfo] = Field(max_length=10)
    story_so_far: list[str] = Field(max_length=20)
    elements_so_far: list[SpriteOnCanvas] = Field(max_length=30)


class StoryResponse(Strict):
    title: str | None
    elements: list[Element]
    story_lines: list[str]
    fallback: bool

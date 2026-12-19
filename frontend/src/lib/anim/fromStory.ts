/** Turns the server's story objects into placed objects. Deterministic for a seed. */
import { spriteById } from "../catalog";
import { PALETTE } from "../palette";
import type { StoryDrawing } from "../story";
import type { Point, Stroke } from "../strokes/types";
import type { CustomShape, Placed } from "./scene";

const MAX_OBJECTS = 6;

function strokeFor(id: string | null, strokes: Stroke[]): Stroke | undefined {
  const match = id?.match(/^s(\d+)$/);
  return match ? strokes[Number(match[1])] : undefined;
}

function toShape(shape: StoryDrawing["shapes"][number]): CustomShape {
  return {
    kind: shape.kind,
    points: shape.points,
    rx: shape.rx,
    ry: shape.ry,
    colour: PALETTE[shape.colour] ?? PALETTE.ink,
    filled: shape.filled,
  };
}

function motionFor(motion: string, stroke: Stroke | undefined): string {
  return motion === "follow_path" && !stroke ? "float" : motion;
}

export function placedFromStory(
  objects: StoryDrawing[],
  strokes: Stroke[],
  round: number,
  seed: number,
): Placed[] {
  const placed: Placed[] = [];
  objects.slice(0, MAX_OBJECTS).forEach((drawing, index) => {
    const stroke = strokeFor(drawing.stroke_id, strokes);
    const isSprite = drawing.sprite !== null;
    if (isSprite && !spriteById(drawing.sprite ?? "")) return;
    if (!isSprite && drawing.shapes.length === 0) return;
    const motion = motionFor(drawing.motion, stroke);
    const onPath = motion === "follow_path" && stroke;
    const rest = onPath ? stroke.points[stroke.points.length - 1] : { x: drawing.anchor_x, y: drawing.anchor_y };
    placed.push({
      id: `r${round}-o${index}`,
      name: drawing.name,
      sprite: drawing.sprite,
      shapes: isSprite ? null : drawing.shapes.map(toShape),
      motion,
      x: rest.x,
      y: rest.y,
      size: drawing.size,
      seed: seed + round * 101 + index * 13,
      path: onPath ? (stroke as Stroke).points : ([] as Point[]),
    });
  });
  return placed;
}

/** Turns the server's story elements into placed sprites. Deterministic for a seed. */
import { spriteById, type SpriteDef } from "../catalog";
import type { StoryElement } from "../story";
import type { Point, Stroke } from "../strokes/types";
import { mulberry32 } from "./rng";
import type { Placed } from "./scene";

const MAX_ELEMENTS = 6;
const MAX_COUNT = 5;

function strokeFor(id: string | null, strokes: Stroke[]): Stroke | undefined {
  const match = id?.match(/^s(\d+)$/);
  return match ? strokes[Number(match[1])] : undefined;
}

function motionFor(sprite: SpriteDef, motion: string, stroke: Stroke | undefined): string {
  const needsPath = motion === "follow_path";
  const allowed = sprite.allowed_motions.includes(motion) && (!needsPath || stroke !== undefined);
  return allowed ? motion : sprite.allowed_motions.find((m) => m !== "follow_path") ?? "float";
}

function restPoint(
  motion: string,
  stroke: Stroke | undefined,
  anchor: string,
  rng: () => number,
): Point {
  const sky = { x: 0.15 + 0.7 * rng(), y: 0.12 + 0.2 * rng() };
  if (!stroke) return anchor === "ground" ? { x: sky.x, y: 0.72 + 0.18 * rng() } : sky;
  const points = stroke.points;
  if (motion === "follow_path" || anchor === "stroke_end") return points[points.length - 1];
  if (anchor === "stroke_start") return points[0];
  if (anchor === "sky") return sky;
  const box = stroke.descriptor.bbox;
  return { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
}

export function placedFromStory(
  elements: StoryElement[],
  strokes: Stroke[],
  round: number,
  seed: number,
): Placed[] {
  const rng = mulberry32(seed + round * 4409);
  const placed: Placed[] = [];
  elements.forEach((element, index) => {
    const sprite = spriteById(element.sprite);
    if (!sprite) return;
    const stroke = strokeFor(element.stroke_id, strokes);
    const motion = motionFor(sprite, element.motion, stroke);
    const count = Math.min(Math.max(element.count, 1), MAX_COUNT);
    for (let copy = 0; copy < count && placed.length < MAX_ELEMENTS; copy++) {
      const at = restPoint(motion, stroke, element.anchor, rng);
      placed.push({
        id: `r${round}-e${index}-${copy}`,
        sprite: sprite.id,
        motion,
        x: Math.min(0.95, at.x + 0.06 * copy),
        y: at.y,
        size: sprite.default_size,
        seed: seed + round * 101 + index * 13 + copy,
        path: motion === "follow_path" && stroke ? stroke.points : [],
      });
    }
  });
  return placed;
}

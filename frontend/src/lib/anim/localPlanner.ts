/** Local scene planner: turns a round's strokes and topic into sprites. No AI, fully seeded. */
import { SPRITES, spriteById, type SpriteDef } from "../catalog";
import type { Stroke } from "../strokes/types";
import { mulberry32 } from "./rng";
import type { Placed } from "./scene";

export const MAX_ELEMENTS_PER_ROUND = 6;
const MAX_STROKE_ELEMENTS = 5;

export type PlanInput = { topic: string; round: number; strokes: Stroke[]; seed: number };

const STROKE_SPRITE: Record<string, { sprite: string; motion: string }> = {
  dot: { sprite: "sun", motion: "twinkle" },
  loop: { sprite: "balloon", motion: "float" },
  spiral: { sprite: "butterfly", motion: "float" },
  scribble: { sprite: "tree", motion: "sway" },
};

const PATH_KINDS = new Set(["straight", "curve", "wave"]);

function topicWords(topic: string): Set<string> {
  return new Set(topic.toLowerCase().split(/[^a-z]+/).filter(Boolean));
}

/** Sprites whose tags match a topic word, optionally only those allowing `motion`. */
export function spritesForTopic(topic: string, motion?: string): SpriteDef[] {
  const words = topicWords(topic);
  return SPRITES.filter(
    (sprite) =>
      sprite.tags.some((tag) => words.has(tag)) &&
      (motion === undefined || sprite.allowed_motions.includes(motion)),
  );
}

function elementForStroke(stroke: Stroke, index: number, round: number, topic: string, seed: number): Placed {
  const kind = stroke.descriptor.kind;
  const box = stroke.descriptor.bbox;
  const centre = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  const id = `r${round}-s${index}`;
  const elementSeed = seed + round * 101 + index * 13;

  if (PATH_KINDS.has(kind)) {
    const mover = spritesForTopic(topic, "follow_path")[0] ?? spriteById("bird")!;
    const end = stroke.points[stroke.points.length - 1];
    return { id, name: mover.id, sprite: mover.id, shapes: null, motion: "follow_path", x: end.x, y: end.y, size: mover.default_size, seed: elementSeed, path: stroke.points };
  }

  const mapped = STROKE_SPRITE[kind] ?? STROKE_SPRITE.dot;
  const sprite = spriteById(mapped.sprite)!;
  const at = kind === "scribble" ? { x: centre.x, y: box.maxY } : centre;
  return { id, name: sprite.id, sprite: sprite.id, shapes: null, motion: mapped.motion, x: at.x, y: at.y, size: sprite.default_size, seed: elementSeed, path: [] };
}

/** One extra sprite that matches a word in the topic, placed in a seeded spot. */
function topicElement(topic: string, round: number, seed: number): Placed | null {
  const candidates = spritesForTopic(topic).filter((sprite) => sprite.allowed_motions.some((m) => m !== "follow_path"));
  if (candidates.length === 0) return null;
  const rng = mulberry32(seed + round * 7919);
  const sprite = candidates[Math.floor(rng() * candidates.length)];
  const motions = sprite.allowed_motions.filter((m) => m !== "follow_path");
  const motion = motions[Math.floor(rng() * motions.length)];
  return {
    id: `r${round}-topic`,
    name: sprite.id,
    sprite: sprite.id,
    shapes: null,
    motion,
    x: 0.15 + 0.7 * rng(),
    y: 0.3 + 0.4 * rng(),
    size: sprite.default_size,
    seed: seed + round * 7919 + 1,
    path: [],
  };
}

/** Places this round's sprites. Same input always gives the same output. */
export function planRound({ topic, round, strokes, seed }: PlanInput): Placed[] {
  const placed = strokes
    .slice(0, MAX_STROKE_ELEMENTS)
    .map((stroke, index) => elementForStroke(stroke, index, round, topic, seed));
  const extra = topicElement(topic, round, seed);
  return extra && placed.length < MAX_ELEMENTS_PER_ROUND ? [...placed, extra] : placed;
}

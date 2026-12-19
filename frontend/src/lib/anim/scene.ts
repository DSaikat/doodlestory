/** What the renderer draws: strokes, placed sprites and how far the colouring has got. */
import type { Point, Stroke } from "../strokes/types";

/** A catalog sprite placed on the canvas. Positions are normalised 0..1. */
export type Placed = {
  id: string;
  sprite: string;
  motion: string;
  x: number;
  y: number;
  size: number;
  seed: number;
  /** Normalised path for `follow_path`; empty otherwise. */
  path: Point[];
};

export type Colour = "none" | "progressive" | "full";

/** Everything the renderer needs except the stroke being drawn. */
export type SceneBase = {
  strokes: Stroke[];
  /** Strokes from this index on are drawn in during the animation. */
  drawInFrom: number;
  /** Sprites from earlier rounds, shown at rest. */
  resting: Placed[];
  /** This round's sprites, animated while the timeline plays. */
  moving: Placed[];
  colour: Colour;
};

export type Scene = SceneBase & {
  /** The stroke being drawn right now, if any. */
  live: Point[] | null;
};

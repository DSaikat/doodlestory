/** What the renderer draws: strokes, placed sprites and how far the colouring has got. */
import type { Point, Stroke } from "../strokes/types";

/** One shape of a drawn object. Points are in object coordinates, centred on (0, 0). */
export type CustomShape = {
  kind: "ellipse" | "polygon" | "line";
  points: Point[];
  rx: number;
  ry: number;
  /** Hex colour from the shared palette. */
  colour: string;
  filled: boolean;
};

/** An object on the canvas: a catalog sprite (`sprite`) or a drawing (`shapes`). Positions are 0..1. */
export type Placed = {
  id: string;
  name: string;
  sprite: string | null;
  shapes: CustomShape[] | null;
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
  /** The picture's background, top to bottom, as hex colours. */
  background: string[];
};

export type Scene = SceneBase & {
  /** The stroke being drawn right now, if any. */
  live: Point[] | null;
};

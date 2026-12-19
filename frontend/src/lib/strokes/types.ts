/** Stroke types. Points are normalised to 0..1 of the canvas. */

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;

export type Point = { x: number; y: number };

export type StrokeKind = "dot" | "straight" | "curve" | "wave" | "loop" | "spiral" | "scribble";

export type Region = "sky" | "middle" | "ground";

export type Direction = "left_to_right" | "right_to_left" | "up" | "down" | "none";

export type StrokeDescriptor = {
  kind: StrokeKind;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  direction: Direction;
  /** Path length in canvas pixels (960 x 540 space). */
  length: number;
  region: Region;
};

export type Stroke = {
  /** Simplified points, at most 64. */
  points: Point[];
  /** Number of raw points captured, counted against the per-round limit. */
  rawCount: number;
  descriptor: StrokeDescriptor;
};

/** A drawing is a list of simple parts in sprite units (about -0.5..0.5). */
export type Point2 = [number, number];

/** `fill` is an index into the sprite's palette, or null for outline only. */
export type Part =
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number; fill: number | null }
  | { kind: "polygon"; points: Point2[]; fill: number | null }
  | { kind: "line"; points: Point2[] };

export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: number | null = 0): Part =>
  ({ kind: "ellipse", cx, cy, rx, ry, fill });

export const polygon = (points: Point2[], fill: number | null = 0): Part =>
  ({ kind: "polygon", points, fill });

export const line = (points: Point2[]): Part => ({ kind: "line", points });

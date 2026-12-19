/** Builds a stored stroke from the raw points captured on the canvas. */
import { simplify } from "./simplify";
import { describePoints } from "./classify";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Point, type Stroke } from "./types";

export function makeStroke(raw: Point[]): Stroke {
  const px = raw.map((p) => ({ x: p.x * CANVAS_WIDTH, y: p.y * CANVAS_HEIGHT }));
  const points = simplify(px).map((p) => ({ x: p.x / CANVAS_WIDTH, y: p.y / CANVAS_HEIGHT }));
  return { points, rawCount: raw.length, descriptor: describePoints(points) };
}

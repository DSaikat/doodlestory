/** Ramer-Douglas-Peucker simplification, in canvas pixel space. */
import type { Point } from "./types";

const MAX_POINTS = 64;

function distanceToChord(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return Math.hypot(point.x - start.x, point.y - start.y);
  return Math.abs(dy * point.x - dx * point.y + end.x * start.y - end.y * start.x) / length;
}

/** Keeps the points that stick out more than `epsilon` from the chord. */
export function rdp(points: Point[], epsilon: number): Point[] {
  if (points.length < 3) return points;
  const last = points.length - 1;
  let maxDistance = 0;
  let split = 0;
  for (let i = 1; i < last; i++) {
    const distance = distanceToChord(points[i], points[0], points[last]);
    if (distance > maxDistance) {
      maxDistance = distance;
      split = i;
    }
  }
  if (maxDistance <= epsilon) return [points[0], points[last]];
  const left = rdp(points.slice(0, split + 1), epsilon);
  const right = rdp(points.slice(split), epsilon);
  return [...left.slice(0, -1), ...right];
}

/** Simplifies to at most 64 points by loosening the tolerance until it fits. */
export function simplify(points: Point[]): Point[] {
  let epsilon = 1;
  let result = rdp(points, epsilon);
  while (result.length > MAX_POINTS) {
    epsilon *= 1.5;
    result = rdp(points, epsilon);
  }
  return result;
}

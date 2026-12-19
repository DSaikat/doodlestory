/**
 * Motion presets. Each takes progress p in 0..1 over the move window and returns
 * the offset from the resting pose, so every motion lands exactly at rest when p = 1.
 */
import { easeOut } from "./easing";
import type { Point } from "../strokes/types";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "../strokes/types";

export type Pose = { dx: number; dy: number; scale: number; rot: number; alpha: number };

export const REST_POSE: Pose = { dx: 0, dy: 0, scale: 1, rot: 0, alpha: 1 };

const TAU = 2 * Math.PI;

/** Point at fraction p (by arc length) along a normalised path. */
export function pointAlong(path: Point[], p: number): Point {
  if (path.length === 0) return { x: 0, y: 0 };
  if (path.length === 1) return path[0];
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x;
    const dy = path[i].y - path[i - 1].y;
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy));
  }
  const total = lengths[lengths.length - 1];
  const target = total * Math.min(1, Math.max(0, p));
  let i = 1;
  while (i < lengths.length - 1 && lengths[i] < target) i++;
  const span = lengths[i] - lengths[i - 1] || 1;
  const f = (target - lengths[i - 1]) / span;
  return {
    x: path[i - 1].x + (path[i].x - path[i - 1].x) * f,
    y: path[i - 1].y + (path[i].y - path[i - 1].y) * f,
  };
}

const MOTIONS: Record<string, (p: number, path: Point[]) => Pose> = {
  follow_path(p, path) {
    const here = pointAlong(path, p);
    const end = pointAlong(path, 1);
    return { ...REST_POSE, dx: (here.x - end.x) * CANVAS_WIDTH, dy: (here.y - end.y) * CANVAS_HEIGHT };
  },
  bounce: (p) => ({ ...REST_POSE, dy: -60 * Math.abs(Math.sin(TAU * p)) }),
  float: (p) => ({ ...REST_POSE, dx: 10 * Math.sin(2 * TAU * p), dy: 14 * Math.sin(TAU * p) }),
  fly_across: (p) => ({ ...REST_POSE, dx: -0.35 * CANVAS_WIDTH * (1 - p) ** 2 }),
  grow: (p) => ({ ...REST_POSE, scale: 0.6 + 0.4 * easeOut(p) }),
  sway: (p) => ({ ...REST_POSE, rot: 0.18 * Math.sin(2 * TAU * p) }),
  spin_slow: (p) => ({ ...REST_POSE, rot: TAU * (1 - p) }),
  hop: (p) => ({ ...REST_POSE, dy: -50 * Math.abs(Math.sin(1.5 * TAU * p)) }),
  twinkle: (p) => ({ ...REST_POSE, alpha: 0.55 + 0.45 * Math.abs(Math.cos(2 * TAU * p)) }),
  rise: (p) => ({ ...REST_POSE, dy: 0.3 * CANVAS_HEIGHT * (1 - p) ** 2 }),
};

/** Pose offset for a motion at progress p. Unknown motions stay at rest. */
export function poseFor(motion: string, p: number, path: Point[]): Pose {
  const fn = MOTIONS[motion];
  return fn ? fn(p, path) : REST_POSE;
}

export const MOTION_IDS = Object.keys(MOTIONS);

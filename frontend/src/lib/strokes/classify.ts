/** Deterministic stroke classifier and descriptor. Uses geometry only, never what a drawing depicts. */
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Direction, type Point, type Region, type StrokeDescriptor, type StrokeKind } from "./types";

const DOT_EXTENT = 20; // px: smaller strokes are dots
const CLOSED_GAP_RATIO = 0.2; // end-to-end gap relative to extent
const STRAIGHT_RATIO = 0.95; // chord / length
const SPIRAL_TURN = 3 * Math.PI; // total signed turning, 1.5 full turns
const WAVE_OFFSET = 12; // px a point must stray from the chord to count
const WAVE_CROSSINGS = 2;
const SCRIBBLE_CROSSINGS = 6;

const toPx = (p: Point): Point => ({ x: p.x * CANVAS_WIDTH, y: p.y * CANVAS_HEIGHT });

function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pathLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

/** Signed turn angle at each interior vertex, in radians. */
function turnAngles(points: Point[]): number[] {
  const turns: number[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const v1x = points[i].x - points[i - 1].x;
    const v1y = points[i].y - points[i - 1].y;
    const v2x = points[i + 1].x - points[i].x;
    const v2y = points[i + 1].y - points[i].y;
    turns.push(Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y));
  }
  return turns;
}

/** How often the stroke swings from one side of its own chord to the other, by a visible amount. */
function chordCrossings(px: Point[]): number {
  const first = px[0];
  const last = px[px.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const length = Math.hypot(dx, dy);
  let crossings = 0;
  let previous = 0;
  for (const p of px) {
    const offset = (dx * (p.y - first.y) - dy * (p.x - first.x)) / length;
    if (Math.abs(offset) < WAVE_OFFSET) continue;
    const side = Math.sign(offset);
    if (previous !== 0 && side !== previous) crossings++;
    previous = side;
  }
  return crossings;
}

function extent(points: Point[]): number {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
}

/** Picks the stroke class. Checks run in order: the first match wins. */
export function classifyPoints(points: Point[]): StrokeKind {
  const size = extent(points);
  if (size < DOT_EXTENT) return "dot";

  const length = pathLength(points);
  const gap = distance(points[0], points[points.length - 1]);
  if (gap < CLOSED_GAP_RATIO * size) return "loop";
  if (gap / length >= STRAIGHT_RATIO) return "straight";

  const turns = turnAngles(points);
  const signedTotal = turns.reduce((sum, t) => sum + t, 0);
  if (Math.abs(signedTotal) >= SPIRAL_TURN) return "spiral";

  const crossings = chordCrossings(points);
  if (crossings >= SCRIBBLE_CROSSINGS) return "scribble";
  if (crossings >= WAVE_CROSSINGS) return "wave";
  return "curve";
}

/** Direction of the chord from first to last point, given in canvas pixels. */
function directionOf(px: Point[]): Direction {
  const first = px[0];
  const last = px[px.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  if (Math.hypot(dx, dy) < DOT_EXTENT) return "none";
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "left_to_right" : "right_to_left";
  return dy < 0 ? "up" : "down";
}

function regionOf(points: Point[]): Region {
  const meanY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  if (meanY < 1 / 3) return "sky";
  if (meanY > 2 / 3) return "ground";
  return "middle";
}

/** Full descriptor for simplified normalised points. */
export function describePoints(points: Point[]): StrokeDescriptor {
  const px = points.map(toPx);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    kind: classifyPoints(px),
    bbox: {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    },
    direction: directionOf(px),
    length: Math.round(pathLength(px)),
    region: regionOf(points),
  };
}

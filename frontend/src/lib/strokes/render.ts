/** Canvas 2D drawing of strokes with perfect-freehand outlines. */
import { getStroke } from "perfect-freehand";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Point, type Stroke } from "./types";

const INK = "#2E2E3A";
const PAPER = "#FFFDF6";

const OUTLINE_OPTIONS = { size: 6, thinning: 0.5, smoothing: 0.5, streamline: 0.5 };

function fillStroke(ctx: CanvasRenderingContext2D, points: Point[]): void {
  const outline = getStroke(
    points.map((p) => [p.x * CANVAS_WIDTH, p.y * CANVAS_HEIGHT]),
    OUTLINE_OPTIONS,
  );
  if (outline.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);
  for (const [x, y] of outline.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

/** Paints the paper, every finished stroke, and the stroke in progress. */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  strokes: Stroke[],
  live: Point[] | null,
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = INK;
  for (const stroke of strokes) fillStroke(ctx, stroke.points);
  if (live) fillStroke(ctx, live);
}

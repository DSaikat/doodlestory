/** Draws one frame of a round at time t (ms). A pure function of time and the scene. */
import { getStroke } from "perfect-freehand";
import rough from "roughjs";
import type { Drawable } from "roughjs/bin/core";
import type { RoughCanvas } from "roughjs/bin/canvas";
import { spriteById, type SpriteDef } from "../catalog";
import { DRAWINGS } from "../sprites/registry";
import type { Part } from "../sprites/parts";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Point } from "../strokes/types";
import { easeInOut, easeOut } from "./easing";
import { poseFor, REST_POSE, type Pose } from "./motions";
import type { Placed, Scene } from "./scene";
import { COLOUR_START_MS, DRAW_IN_END_MS, MOVE_END_MS, progress, ROUND_MS } from "./timeline";

const PAPER = "#FFFDF6";
const WASH = "#7CC8F0";
const INK = "#2E2E3A";
const STROKE_OUTLINE = { size: 6, thinning: 0.5, smoothing: 0.5, streamline: 0.5 };

const generator = rough.generator();
const roughCanvases = new WeakMap<HTMLCanvasElement, RoughCanvas>();
const layerCache = new Map<string, Layers>();
let washCache: Drawable | null = null;

type Layers = { outline: Drawable[]; fills: Drawable[] };

function roughFor(canvas: HTMLCanvasElement): RoughCanvas {
  let rc = roughCanvases.get(canvas);
  if (!rc) {
    rc = rough.canvas(canvas);
    roughCanvases.set(canvas, rc);
  }
  return rc;
}

function scaled(points: [number, number][], size: number): [number, number][] {
  return points.map(([x, y]) => [x * size, y * size]);
}

/** A roughjs drawable for one part, in pixels for a sprite of `size` px. */
function toDrawable(part: Part, size: number, options: Record<string, unknown>): Drawable {
  switch (part.kind) {
    case "ellipse":
      return generator.ellipse(part.cx * size, part.cy * size, 2 * part.rx * size, 2 * part.ry * size, options);
    case "polygon":
      return generator.polygon(scaled(part.points, size), options);
    case "line":
      return generator.linearPath(scaled(part.points, size), options);
  }
}

/** Outline and fill drawables for a sprite. Cached per sprite, seed and size. */
function layersFor(sprite: SpriteDef, seed: number, size: number): Layers {
  const key = `${sprite.id}|${seed}|${size}`;
  const cached = layerCache.get(key);
  if (cached) return cached;
  const outline: Drawable[] = [];
  const fills: Drawable[] = [];
  DRAWINGS[sprite.id]().forEach((part, index) => {
    outline.push(toDrawable(part, size, { seed: seed + index, stroke: INK, strokeWidth: 2.5, roughness: 1 }));
    if (part.kind !== "line" && part.fill !== null) {
      fills.push(
        toDrawable(part, size, {
          seed: seed + index,
          stroke: "none",
          fill: sprite.palette[part.fill],
          fillStyle: sprite.fill_style,
          roughness: 1,
        }),
      );
    }
  });
  const layers = { outline, fills };
  layerCache.set(key, layers);
  return layers;
}

/** Colours the whole canvas, left to right, in a gradient of the story's background colours. */
function paintWash(ctx: CanvasRenderingContext2D, amount: number, colours: string[]): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_WIDTH * amount, CANVAS_HEIGHT);
  ctx.clip();
  const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  colours.forEach((colour, index) => {
    gradient.addColorStop(colours.length === 1 ? 0 : index / (colours.length - 1), colour);
  });
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();
}

function fillStroke(ctx: CanvasRenderingContext2D, points: Point[]): void {
  const outline = getStroke(
    points.map((p) => [p.x * CANVAS_WIDTH, p.y * CANVAS_HEIGHT]),
    STROKE_OUTLINE,
  );
  if (outline.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);
  for (const [x, y] of outline.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

/** Draws the user's strokes. Strokes from `drawInFrom` on fade out as the picture takes shape. */
function paintStrokes(ctx: CanvasRenderingContext2D, scene: Scene, t: number): void {
  const drawIn = progress(t, 0, DRAW_IN_END_MS);
  ctx.fillStyle = INK;
  scene.strokes.forEach((stroke, index) => {
    const fading = index >= scene.drawInFrom;
    ctx.globalAlpha = fading ? 1 - 0.85 * progress(t, 400, 2000) : 1;
    const count = fading ? Math.max(1, Math.ceil(stroke.points.length * drawIn)) : stroke.points.length;
    fillStroke(ctx, stroke.points.slice(0, count));
  });
  ctx.globalAlpha = 1;
  if (scene.live) fillStroke(ctx, scene.live);
}

/** Pose of a sprite that is moving this round: draw-in, motion, then settle to rest. */
export function movingPose(el: Placed, t: number): Pose {
  const drawIn = progress(t, 0, DRAW_IN_END_MS);
  const move = poseFor(el.motion, progress(t, DRAW_IN_END_MS, MOVE_END_MS), el.path);
  const settle = 1 - easeInOut(progress(t, MOVE_END_MS, ROUND_MS));
  return {
    dx: move.dx * settle,
    dy: move.dy * settle,
    rot: move.rot * settle,
    scale: (1 + (move.scale - 1) * settle) * (0.85 + 0.15 * easeOut(drawIn)),
    alpha: drawIn * (1 - (1 - move.alpha) * settle),
  };
}

function withPose(ctx: CanvasRenderingContext2D, el: Placed, pose: Pose, draw: () => void): void {
  ctx.save();
  ctx.translate(el.x * CANVAS_WIDTH + pose.dx, el.y * CANVAS_HEIGHT + pose.dy);
  ctx.rotate(pose.rot);
  ctx.scale(pose.scale, pose.scale);
  ctx.globalAlpha = pose.alpha;
  draw();
  ctx.restore();
}

/** Drawn objects: their own colours from the start. Cached per shapes, seed and size. */
function customLayersFor(el: Placed, size: number): Layers {
  const key = `custom|${el.seed}|${size}|${JSON.stringify(el.shapes)}`;
  const cached = layerCache.get(key);
  if (cached) return cached;
  const outline: Drawable[] = (el.shapes ?? []).map((shape, index) => {
    const options = {
      seed: el.seed + index,
      stroke: INK,
      strokeWidth: 2,
      roughness: 1,
      ...(shape.filled ? { fill: shape.colour, fillStyle: "solid" } : {}),
    };
    if (shape.kind === "ellipse") {
      const [centre] = shape.points;
      return generator.ellipse(centre.x * size, centre.y * size, 2 * shape.rx * size, 2 * shape.ry * size, options);
    }
    const points = scaled(
      shape.points.map((p) => [p.x, p.y] as [number, number]),
      size,
    );
    return shape.kind === "polygon"
      ? generator.polygon(points, options)
      : generator.linearPath(points, options);
  });
  const layers = { outline, fills: [] };
  layerCache.set(key, layers);
  return layers;
}

/** Colour fill for a sprite: the colour sweeps left to right, `amount` of the way across. */
function drawElement(
  ctx: CanvasRenderingContext2D,
  el: Placed,
  pose: Pose,
  colourAmount: number,
  shapeAlphas?: number[],
): void {
  if (pose.alpha <= 0) return;
  if (el.shapes) {
    const custom = customLayersFor(el, el.size * CANVAS_HEIGHT);
    const drawing = roughFor(ctx.canvas);
    withPose(ctx, el, pose, () =>
      custom.outline.forEach((d, index) => {
        ctx.globalAlpha = pose.alpha * (shapeAlphas?.[index] ?? 1);
        drawing.draw(d);
      }),
    );
    return;
  }
  const sprite = spriteById(el.sprite ?? "");
  if (!sprite) return;
  const layers = layersFor(sprite, el.seed, el.size * CANVAS_HEIGHT);
  const rc = roughFor(ctx.canvas);
  if (colourAmount > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, CANVAS_WIDTH * colourAmount, CANVAS_HEIGHT);
    ctx.clip();
    withPose(ctx, el, pose, () => layers.fills.forEach((d) => rc.draw(d)));
    ctx.restore();
  }
  withPose(ctx, el, pose, () => layers.outline.forEach((d) => rc.draw(d)));
}

function colourAt(scene: Scene, t: number): number {
  if (scene.colour === "full") return 1;
  if (scene.colour === "progressive") return progress(t, COLOUR_START_MS, ROUND_MS);
  return 0;
}

/** Paints the whole canvas for time t (ms into the round). */
/** Each shape of a drawn object appears in turn, from the start of the animation. */
function revealAlphas(count: number, t: number): number[] {
  return Array.from({ length: count }, (_, index) => {
    const start = 100 + (index / count) * 900;
    return progress(t, start, start + 300);
  });
}

/** Paints the whole canvas for time t (ms into the round). */
export function renderFrame(scene: Scene, t: number, ctx: CanvasRenderingContext2D): void {
  const dpr = ctx.canvas.width / CANVAS_WIDTH;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const colour = colourAt(scene, t);
  if (colour > 0) paintWash(ctx, colour, scene.background);
  paintStrokes(ctx, scene, t);
  scene.resting.forEach((el) => drawElement(ctx, el, REST_POSE, colour));
  scene.moving.forEach((el) => {
    if (el.shapes) {
      const pose = { ...movingPose(el, t), alpha: 1 };
      drawElement(ctx, el, pose, colour, revealAlphas(el.shapes.length, t));
      return;
    }
    drawElement(ctx, el, movingPose(el, t), colour);
  });
}

/** Paints the picture at time t (ms into the animation). A pure function of time and the picture. */
import { getStroke } from "perfect-freehand";
import { PALETTE } from "../palette";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type PenStroke, type Picture, type Point } from "../picture";
import { mulberry32 } from "../rng";
import { ANIMATE_MS, DRAW_MS, progress } from "./timeline";

const PAPER = "#FFFDF6";
const INK = "#2E2E3A";
const FALLBACK_COLOUR = "#8ED1F5";
const BRUSH_SIZE_PER_PIXEL = 1.6;
const BRUSH = { thinning: 0.45, smoothing: 0.6, streamline: 0.55, simulatePressure: true };
const GRAIN_SIZE = 128;
const GRAIN_ALPHA_MAX = 12;

type Dab = { x: number; y: number; rx: number; ry: number; angle: number; colour: number; alpha: number };

/** Brush dabs laid across the background. Fixed seed, so every run paints the same dabs. */
const DABS: Dab[] = (() => {
  const random = mulberry32(7);
  return Array.from({ length: 160 }, () => ({
    x: random() * CANVAS_WIDTH,
    y: random() * CANVAS_HEIGHT,
    rx: 30 + random() * 90,
    ry: 6 + random() * 14,
    angle: (random() - 0.5) * 0.8,
    colour: random(),
    alpha: 0.05 + random() * 0.08,
  }));
})();

let grain: HTMLCanvasElement | null = null;

/** A small paper-grain tile, made once. Fixed seed, so it is the same every run. */
function grainTile(): HTMLCanvasElement {
  if (grain) return grain;
  const random = mulberry32(11);
  const tile = document.createElement("canvas");
  tile.width = GRAIN_SIZE;
  tile.height = GRAIN_SIZE;
  const ctx = tile.getContext("2d") as CanvasRenderingContext2D;
  const image = ctx.createImageData(GRAIN_SIZE, GRAIN_SIZE);
  for (let i = 0; i < image.data.length; i += 4) {
    const shade = random() < 0.5 ? 0 : 255;
    image.data[i] = shade;
    image.data[i + 1] = shade;
    image.data[i + 2] = shade;
    image.data[i + 3] = Math.floor(random() * GRAIN_ALPHA_MAX);
  }
  ctx.putImageData(image, 0, 0);
  grain = tile;
  return tile;
}

/** Paints the whole canvas for time t. The background is laid across from left to right while strokes draw. */
export function renderFrame(picture: Picture, t: number, ctx: CanvasRenderingContext2D): void {
  const dpr = ctx.canvas.width / CANVAS_WIDTH;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  paintBackground(ctx, picture.background, progress(t, 0, DRAW_MS));
  const share = DRAW_MS / Math.max(1, picture.strokes.length);
  picture.strokes.forEach((stroke, index) => {
    const amount = progress(t, index * share, (index + 1) * share);
    if (amount > 0) paintStroke(ctx, stroke, amount);
  });
  paintGrain(ctx);
  if (picture.strokes.length > 0) paintVignette(ctx, progress(t, DRAW_MS, ANIMATE_MS));
}

/** A top-to-bottom colour gradient with brush dabs, revealed left to right by `amount`. */
function paintBackground(ctx: CanvasRenderingContext2D, colours: string[], amount: number): void {
  if (colours.length === 0 || amount <= 0) return;
  const hex = colours.map((name) => PALETTE[name] ?? FALLBACK_COLOUR);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_WIDTH * amount, CANVAS_HEIGHT);
  ctx.clip();
  const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  hex.forEach((colour, index) => {
    gradient.addColorStop(hex.length === 1 ? 0 : index / (hex.length - 1), colour);
  });
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  for (const dab of DABS) {
    ctx.save();
    ctx.globalAlpha = dab.alpha;
    ctx.fillStyle = hex[Math.floor(dab.colour * hex.length)];
    ctx.translate(dab.x, dab.y);
    ctx.rotate(dab.angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, dab.rx, dab.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Paints the first part of a stroke as a tapered brush shape, with a soft highlight along it. */
function paintStroke(ctx: CanvasRenderingContext2D, stroke: PenStroke, amount: number): void {
  const count = Math.max(2, Math.ceil(stroke.points.length * amount));
  const visible = stroke.points.slice(0, count);
  const colour = PALETTE[stroke.colour] ?? INK;
  if (stroke.filled && count >= 3) {
    paintSolid(ctx, visible, colour);
    return;
  }
  const outline = getStroke(
    visible.map((p) => [p.x * CANVAS_WIDTH, p.y * CANVAS_HEIGHT]),
    { size: stroke.width * BRUSH_SIZE_PER_PIXEL, ...BRUSH },
  );
  if (outline.length > 0) {
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = colour;
    fillPolygon(ctx, outline);
    ctx.restore();
  }
  highlightLine(ctx, visible, Math.max(1, stroke.width * 0.25));
}

/** Paints a closed shape solid. Its outline is smoothed through the midpoints of the points, so it looks organic. */
function paintSolid(ctx: CanvasRenderingContext2D, points: Point[], colour: string): void {
  const px = (p: Point) => p.x * CANVAS_WIDTH;
  const py = (p: Point) => p.y * CANVAS_HEIGHT;
  const mid = (a: Point, b: Point) => ({ x: (px(a) + px(b)) / 2, y: (py(a) + py(b)) / 2 });
  const start = mid(points[points.length - 1], points[0]);
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  points.forEach((p, index) => {
    const next = points[(index + 1) % points.length];
    const m = mid(p, next);
    ctx.quadraticCurveTo(px(p), py(p), m.x, m.y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function fillPolygon(ctx: CanvasRenderingContext2D, outline: number[][]): void {
  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);
  for (const [x, y] of outline.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function highlightLine(ctx: CanvasRenderingContext2D, points: Point[], width: number): void {
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach((p, index) => {
    const x = p.x * CANVAS_WIDTH;
    const y = p.y * CANVAS_HEIGHT;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}

/** Paper grain over the whole canvas, so the paint looks like it sits on paper. */
function paintGrain(ctx: CanvasRenderingContext2D): void {
  const pattern = ctx.createPattern(grainTile(), "repeat");
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();
}

/** A soft darkening at the corners, fading in during the hold, as a finished painting is framed. */
function paintVignette(ctx: CanvasRenderingContext2D, amount: number): void {
  if (amount <= 0) return;
  const gradient = ctx.createRadialGradient(
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    CANVAS_HEIGHT * 0.35,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    CANVAS_WIDTH * 0.6,
  );
  gradient.addColorStop(0, "rgba(34, 34, 59, 0)");
  gradient.addColorStop(1, `rgba(34, 34, 59, ${0.35 * amount})`);
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();
}

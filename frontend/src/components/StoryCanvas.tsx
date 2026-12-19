import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { messages } from "../content/messages";
import { drawScene } from "../lib/strokes/render";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Point, type Stroke } from "../lib/strokes/types";

type Props = {
  strokes: Stroke[];
  locked: boolean;
  pointsLeft: number;
  strokesLeft: number;
  onStroke: (points: Point[]) => void;
};

type LiveStroke = { points: Point[]; pointLimit: number };

/** Drawing surface: pointer capture for mouse, touch and pen, drawn with Canvas 2D. */
export function StoryCanvas({ strokes, locked, pointsLeft, strokesLeft, onStroke }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dprRef = useRef(1);
  const liveRef = useRef<LiveStroke | null>(null);
  const strokesRef = useRef<Stroke[]>(strokes);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    dprRef.current = window.devicePixelRatio || 1;
    canvas.width = CANVAS_WIDTH * dprRef.current;
    canvas.height = CANVAS_HEIGHT * dprRef.current;
  }, []);

  useEffect(() => {
    strokesRef.current = strokes;
    paint();
  }, [strokes]);

  /** Always paints the latest committed strokes, so a late frame never shows stale ones. */
  function paint() {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawScene(ctx, dprRef.current, strokesRef.current, liveRef.current?.points ?? null);
  }

  function schedulePaint() {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      paint();
    });
  }

  function pointFromEvent(event: ReactPointerEvent<HTMLCanvasElement>): Point {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (locked || strokesLeft < 1 || pointsLeft < 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    liveRef.current = { points: [pointFromEvent(event)], pointLimit: pointsLeft };
    schedulePaint();
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const live = liveRef.current;
    if (!live || live.points.length >= live.pointLimit) return;
    live.points.push(pointFromEvent(event));
    schedulePaint();
  }

  function handlePointerEnd() {
    const live = liveRef.current;
    if (!live) return;
    liveRef.current = null;
    onStroke(live.points);
    paint();
  }

  return (
    <canvas
      ref={canvasRef}
      className="canvas"
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      role="img"
      aria-label={messages.canvas.label}
      aria-disabled={locked}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    />
  );
}

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { messages } from "../content/messages";
import { renderFrame } from "../lib/anim/renderer";
import type { SceneBase } from "../lib/anim/scene";
import { ROUND_MS } from "../lib/anim/timeline";
import { installTestHooks } from "../lib/testHooks";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Point } from "../lib/strokes/types";

type Props = {
  scene: SceneBase;
  animating: boolean;
  locked: boolean;
  pointsLeft: number;
  strokesLeft: number;
  onStroke: (points: Point[]) => void;
};

type LiveStroke = { points: Point[]; pointLimit: number };

/** Drawing surface and animation clock. Strokes are captured with pointer capture. */
export function StoryCanvas({ scene, animating, locked, pointsLeft, strokesLeft, onStroke }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef(scene);
  const liveRef = useRef<LiveStroke | null>(null);
  const timeRef = useRef(ROUND_MS);
  const frameRef = useRef<number | null>(null);
  const manualRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_WIDTH * dpr;
    canvas.height = CANVAS_HEIGHT * dpr;
  }, []);

  /** Paints the latest scene. Reads the scene from a ref so late frames never show stale strokes. */
  function paint(t: number) {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    renderFrame({ ...sceneRef.current, live: liveRef.current?.points ?? null }, t, ctx);
  }

  useEffect(() => {
    sceneRef.current = scene;
    manualRef.current = false;
    if (!animating) {
      timeRef.current = ROUND_MS;
      paint(ROUND_MS);
      return;
    }
    const start = performance.now();
    let id = 0;
    const tick = (now: number) => {
      if (manualRef.current) return;
      const t = Math.min(ROUND_MS, now - start);
      timeRef.current = t;
      paint(t);
      if (t < ROUND_MS) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [animating, scene]);

  useEffect(() => {
    installTestHooks({
      seek: (ms) => {
        manualRef.current = true;
        timeRef.current = ms;
        paint(ms);
      },
    });
  });

  function schedulePaint() {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      paint(timeRef.current);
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
    paint(timeRef.current);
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

import { useEffect, useRef } from "react";
import { messages } from "../content/messages";
import { renderFrame } from "../lib/anim/renderer";
import { ANIMATE_MS } from "../lib/anim/timeline";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Picture } from "../lib/picture";
import { installTestHooks } from "../lib/testHooks";

type Props = { picture: Picture; animating: boolean };

/** The picture. While animating, a clock paints the strokes frame by frame; otherwise it shows the finished picture. */
export function StoryCanvas({ picture, animating }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pictureRef = useRef(picture);
  const manualRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_WIDTH * dpr;
    canvas.height = CANVAS_HEIGHT * dpr;
  }, []);

  function paint(t: number) {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) renderFrame(pictureRef.current, t, ctx);
  }

  useEffect(() => {
    pictureRef.current = picture;
    manualRef.current = false;
    if (!animating) {
      paint(ANIMATE_MS);
      return;
    }
    const start = performance.now();
    let id = 0;
    const tick = (now: number) => {
      if (manualRef.current) return;
      const t = Math.min(ANIMATE_MS, now - start);
      paint(t);
      if (t < ANIMATE_MS) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [animating, picture]);

  useEffect(() => {
    installTestHooks({
      seek: (ms) => {
        manualRef.current = true;
        paint(ms);
      },
    });
  });

  return (
    <canvas
      ref={canvasRef}
      className="canvas"
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      role="img"
      aria-label={messages.canvas.label}
    />
  );
}

import type { PointerEvent as ReactPointerEvent } from "react";
import { messages } from "../content/messages";
import type { Dot } from "../lib/storyMachine";

const WIDTH = 960;
const HEIGHT = 540;

type Props = {
  dots: Dot[];
  locked: boolean;
  onDot: (dot: Dot) => void;
};

/** Placeholder canvas: each tap adds a dot. Real strokes arrive in Iteration 2. */
export function StoryCanvas({ dots, locked, onDot }: Props) {
  function handlePointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    if (locked) return;
    const box = event.currentTarget.getBoundingClientRect();
    onDot({
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    });
  }

  return (
    <svg
      className="canvas"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={messages.canvas.label}
      aria-disabled={locked}
      onPointerDown={handlePointerDown}
    >
      <rect width={WIDTH} height={HEIGHT} fill="#FFFDF6" />
      {dots.map((dot, index) => (
        <circle key={index} cx={dot.x * WIDTH} cy={dot.y * HEIGHT} r={10} fill="#2E2E3A" />
      ))}
    </svg>
  );
}

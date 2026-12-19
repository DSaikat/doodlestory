import { describe, expect, it } from "vitest";
import { describePoints } from "./classify";
import { makeStroke } from "./stroke";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Point, type StrokeKind } from "./types";

/** Builds `count` samples along t in 0..1, in canvas pixels, then normalises them. */
function sample(count: number, at: (t: number) => Point): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const p = at(i / (count - 1));
    return { x: p.x / CANVAS_WIDTH, y: p.y / CANVAS_HEIGHT };
  });
}

const fixtures: Record<StrokeKind, Point[]> = {
  dot: [{ x: 0.5, y: 0.5 }],
  straight: sample(20, (t) => ({ x: 100 + 700 * t, y: 270 })),
  curve: sample(40, (t) => ({
    x: 480 + 250 * Math.cos(Math.PI * t),
    y: 270 + 250 * Math.sin(Math.PI * t),
  })),
  wave: sample(80, (t) => ({ x: 100 + 800 * t, y: 270 + 80 * Math.sin(2 * Math.PI * 2 * t) })),
  loop: sample(60, (t) => ({
    x: 480 + 200 * Math.cos(2 * Math.PI * t),
    y: 270 + 200 * Math.sin(2 * Math.PI * t),
  })),
  spiral: sample(120, (t) => {
    const angle = 4 * Math.PI * t;
    const radius = 200 - 150 * t;
    return { x: 480 + radius * Math.cos(angle), y: 270 + radius * Math.sin(angle) };
  }),
  scribble: sample(200, (t) => ({ x: 300 + 300 * t, y: 270 + 60 * Math.sin(2 * Math.PI * 8 * t) })),
};

describe("classifier, through the same path the app uses", () => {
  it.each(Object.entries(fixtures))("recognises a %s stroke", (kind, points) => {
    expect(makeStroke(points).descriptor.kind).toBe(kind);
  });
});

describe("zigzag", () => {
  it("is classed as wave", () => {
    const corners: Point[] = [
      { x: 100, y: 200 },
      { x: 250, y: 400 },
      { x: 400, y: 200 },
      { x: 550, y: 400 },
      { x: 700, y: 200 },
      { x: 850, y: 400 },
    ].map((p) => ({ x: p.x / CANVAS_WIDTH, y: p.y / CANVAS_HEIGHT }));
    expect(describePoints(corners).kind).toBe("wave");
  });
});

describe("makeStroke", () => {
  it("keeps at most 64 points for a long stroke", () => {
    const long = sample(2000, (t) => ({ x: 50 + 860 * t, y: 270 + 200 * Math.sin(20 * t) }));
    const stroke = makeStroke(long);
    expect(stroke.points.length).toBeLessThanOrEqual(64);
    expect(stroke.rawCount).toBe(2000);
  });

  it("collapses a straight line to its two ends", () => {
    const stroke = makeStroke(fixtures.straight);
    expect(stroke.points).toHaveLength(2);
    expect(stroke.descriptor.kind).toBe("straight");
  });
});

describe("descriptor fields", () => {
  it("gives direction left to right for a horizontal line", () => {
    expect(describePoints(fixtures.straight).direction).toBe("left_to_right");
  });

  it("gives direction up for a stroke that goes up the page", () => {
    const up = sample(10, (t) => ({ x: 480, y: 450 - 300 * t }));
    expect(describePoints(up).direction).toBe("up");
  });

  it("maps the canvas into sky, middle and ground", () => {
    const at = (y: number) => describePoints(sample(5, (t) => ({ x: 100 + 700 * t, y })));
    expect(at(60).region).toBe("sky");
    expect(at(270).region).toBe("middle");
    expect(at(500).region).toBe("ground");
  });

  it("gives the bounding box in 0..1 coordinates", () => {
    const { bbox } = describePoints(fixtures.straight);
    expect(bbox.minX).toBeCloseTo(100 / CANVAS_WIDTH);
    expect(bbox.maxX).toBeCloseTo(800 / CANVAS_WIDTH);
  });
});

describe("hand jitter", () => {
  const jitter = (t: number, amount: number) => amount * Math.sin(97 * t) * Math.cos(31 * t);

  it("keeps a slightly wobbly straight line straight", () => {
    const wobbly = sample(60, (t) => ({ x: 100 + 700 * t, y: 270 + jitter(t, 4) }));
    expect(makeStroke(wobbly).descriptor.kind).toBe("straight");
  });

  it("keeps a slightly wobbly arc as a curve", () => {
    const wobbly = sample(60, (t) => ({
      x: 480 + 250 * Math.cos(Math.PI * t) + jitter(t, 3),
      y: 270 + 250 * Math.sin(Math.PI * t) + jitter(t + 0.5, 3),
    }));
    expect(makeStroke(wobbly).descriptor.kind).toBe("curve");
  });
});

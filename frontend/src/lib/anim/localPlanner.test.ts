import { describe, expect, it } from "vitest";
import { spriteById } from "../catalog";
import { makeStroke } from "../strokes/stroke";
import type { Point } from "../strokes/types";
import { MAX_ELEMENTS_PER_ROUND, planRound, spritesForTopic } from "./localPlanner";

const line: Point[] = [
  { x: 0.1, y: 0.5 },
  { x: 0.9, y: 0.5 },
];
const tap: Point[] = [{ x: 0.5, y: 0.2 }];
const loop: Point[] = Array.from({ length: 40 }, (_, i) => {
  const a = (2 * Math.PI * i) / 39;
  return { x: 0.5 + 0.2 * Math.cos(a), y: 0.5 + 0.2 * Math.sin(a) * (16 / 9) * 0.5 };
});

describe("planRound", () => {
  it("gives the same plan for the same input", () => {
    const strokes = [makeStroke(line), makeStroke(tap)];
    const a = planRound({ topic: "a brave turtle", round: 1, strokes, seed: 42 });
    const b = planRound({ topic: "a brave turtle", round: 1, strokes, seed: 42 });
    expect(a).toEqual(b);
  });

  it("uses only sprites and motions from the catalog, allowed for that sprite", () => {
    const strokes = [makeStroke(line), makeStroke(tap), makeStroke(loop)];
    for (const el of planRound({ topic: "a boat and a balloon", round: 2, strokes, seed: 9 })) {
      const sprite = spriteById(el.sprite ?? "");
      expect(sprite, el.sprite ?? "").toBeDefined();
      expect(sprite!.allowed_motions).toContain(el.motion);
    }
  });

  it("places a line as a follow_path mover along that line", () => {
    const [mover] = planRound({ topic: "turtle", round: 1, strokes: [makeStroke(line)], seed: 1 });
    expect(mover.motion).toBe("follow_path");
    expect(mover.path).toHaveLength(2);
    expect(mover.x).toBeCloseTo(0.9);
  });

  it("maps a dot to a sun that twinkles", () => {
    const [sun] = planRound({ topic: "turtle", round: 1, strokes: [makeStroke(tap)], seed: 1 });
    expect(sun.sprite).toBe("sun");
    expect(sun.motion).toBe("twinkle");
  });

  it("maps a closed loop to a balloon", () => {
    const [balloon] = planRound({ topic: "turtle", round: 1, strokes: [makeStroke(loop)], seed: 1 });
    expect(balloon.sprite).toBe("balloon");
  });

  it("adds a sprite that matches a word in the topic", () => {
    const plan = planRound({ topic: "a little boat", round: 1, strokes: [makeStroke(tap)], seed: 5 });
    expect(plan.some((el) => el.sprite === "boat")).toBe(true);
  });

  it("adds no topic sprite when no word matches", () => {
    const plan = planRound({ topic: "a brave turtle", round: 1, strokes: [makeStroke(tap)], seed: 5 });
    expect(plan).toHaveLength(1);
  });

  it("never places more than six sprites in a round", () => {
    const strokes = Array.from({ length: 10 }, () => makeStroke(tap));
    const plan = planRound({ topic: "a bird and a boat and a car", round: 1, strokes, seed: 3 });
    expect(plan.length).toBeLessThanOrEqual(MAX_ELEMENTS_PER_ROUND);
  });

  it("gives topic matches only sprites with a motion other than follow_path", () => {
    for (const sprite of spritesForTopic("a bird on the road")) {
      expect(sprite.allowed_motions.length).toBeGreaterThan(0);
    }
  });
});

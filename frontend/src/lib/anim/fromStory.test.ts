import { describe, expect, it } from "vitest";
import { spriteById } from "../catalog";
import { makeStroke } from "../strokes/stroke";
import type { Point } from "../strokes/types";
import { placedFromStory } from "./fromStory";

const line: Point[] = [
  { x: 0.1, y: 0.5 },
  { x: 0.9, y: 0.5 },
];

const element = (overrides: Partial<Parameters<typeof placedFromStory>[0][number]>) => ({
  stroke_id: null,
  stroke_role: "none",
  sprite: "sun",
  motion: "twinkle",
  count: 1,
  anchor: "sky",
  ...overrides,
});

describe("placedFromStory", () => {
  it("places a sprite that follows the stroke it is attached to", () => {
    const [boat] = placedFromStory(
      [element({ stroke_id: "s0", sprite: "boat", motion: "follow_path", anchor: "along_stroke" })],
      [makeStroke(line)],
      1,
      7,
    );
    expect(boat.motion).toBe("follow_path");
    expect(boat.path).toHaveLength(2);
    expect(boat.x).toBeCloseTo(0.9);
  });

  it("replaces a motion the sprite does not allow", () => {
    const [sun] = placedFromStory([element({ sprite: "sun", motion: "fly_across" })], [], 1, 7);
    expect(spriteById("sun")!.allowed_motions).toContain(sun.motion);
    expect(sun.motion).not.toBe("fly_across");
  });

  it("does not use follow_path without a stroke", () => {
    const [bird] = placedFromStory([element({ sprite: "bird", motion: "follow_path" })], [], 1, 7);
    expect(bird.motion).not.toBe("follow_path");
    expect(bird.path).toEqual([]);
  });

  it("expands counts but never places more than six sprites", () => {
    const placed = placedFromStory(
      [element({ sprite: "star", motion: "twinkle", count: 5 }), element({ sprite: "star", motion: "twinkle", count: 5 })],
      [],
      2,
      9,
    );
    expect(placed).toHaveLength(6);
  });

  it("gives the same sprites for the same seed", () => {
    const input = [element({ sprite: "cloud", motion: "float", anchor: "sky" })];
    expect(placedFromStory(input, [], 1, 42)).toEqual(placedFromStory(input, [], 1, 42));
  });

  it("skips sprites that are not in the catalog", () => {
    expect(placedFromStory([element({ sprite: "dragon" })], [], 1, 7)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import type { StoryDrawing } from "../story";
import type { Point } from "../strokes/types";
import { makeStroke } from "../strokes/stroke";
import { PALETTE } from "../palette";
import { placedFromStory } from "./fromStory";

const line: Point[] = [
  { x: 0.1, y: 0.5 },
  { x: 0.9, y: 0.5 },
];

const drawing = (overrides: Partial<StoryDrawing> = {}): StoryDrawing => ({
  name: "boat",
  sprite: null,
  shapes: [
    { kind: "polygon", points: [{ x: -0.3, y: 0 }, { x: 0.3, y: 0 }, { x: 0, y: 0.2 }], rx: 0, ry: 0, colour: "sea", filled: true },
  ],
  motion: "bounce",
  stroke_id: null,
  anchor_x: 0.4,
  anchor_y: 0.3,
  size: 0.3,
  ...overrides,
});

describe("placedFromStory", () => {
  it("places a drawn object at its anchor, in its palette colour", () => {
    const [boat] = placedFromStory([drawing()], [], 1, 7);
    expect(boat.shapes).toHaveLength(1);
    expect(boat.shapes![0].colour).toBe(PALETTE.sea);
    expect(boat.x).toBeCloseTo(0.4);
    expect(boat.y).toBeCloseTo(0.3);
    expect(boat.sprite).toBeNull();
  });

  it("places a catalog sprite object by its sprite id", () => {
    const [sun] = placedFromStory([drawing({ name: "sun", sprite: "sun", shapes: [], motion: "twinkle" })], [], 1, 7);
    expect(sun.sprite).toBe("sun");
    expect(sun.shapes).toBeNull();
  });

  it("follows a stroke when the object is attached to one", () => {
    const [mover] = placedFromStory(
      [drawing({ motion: "follow_path", stroke_id: "s0" })],
      [makeStroke(line)],
      1,
      7,
    );
    expect(mover.motion).toBe("follow_path");
    expect(mover.path).toHaveLength(2);
    expect(mover.x).toBeCloseTo(0.9);
  });

  it("does not follow a path without a stroke", () => {
    const [object] = placedFromStory([drawing({ motion: "follow_path", stroke_id: null })], [], 1, 7);
    expect(object.motion).not.toBe("follow_path");
    expect(object.path).toEqual([]);
  });

  it("drops objects that are neither a sprite nor drawn", () => {
    expect(placedFromStory([drawing({ sprite: "dragon", shapes: [] })], [], 1, 7)).toEqual([]);
    expect(placedFromStory([drawing({ shapes: [] })], [], 1, 7)).toEqual([]);
  });

  it("never places more than six objects", () => {
    const many = Array.from({ length: 9 }, () => drawing());
    expect(placedFromStory(many, [], 2, 9)).toHaveLength(6);
  });

  it("gives the same objects for the same seed", () => {
    const input = [drawing()];
    expect(placedFromStory(input, [], 1, 42)).toEqual(placedFromStory(input, [], 1, 42));
  });

  it("forms an object where the child drew its stroke, at about the stroke size", () => {
    const [object] = placedFromStory(
      [drawing({ stroke_id: "s0", motion: "bounce" })],
      [makeStroke(line)],
      1,
      7,
    );
    expect(object.x).toBeCloseTo(0.5);
    expect(object.y).toBeCloseTo(0.5);
    expect(object.size).toBeGreaterThan(0.4);
  });
});

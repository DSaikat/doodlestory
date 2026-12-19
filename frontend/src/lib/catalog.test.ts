import { describe, expect, it } from "vitest";
import { MOTIONS, SPRITES } from "./catalog";

describe("catalog", () => {
  it("lists the first twelve sprites", () => {
    expect(SPRITES.map((s) => s.id).sort()).toEqual(
      [
        "balloon", "bird", "boat", "butterfly", "car", "cloud", "fish",
        "flower", "house", "star", "sun", "tree",
      ].sort(),
    );
  });

  it("only refers to motions that exist", () => {
    const motionIds = new Set(MOTIONS.map((m) => m.id));
    for (const sprite of SPRITES) {
      for (const motion of sprite.allowed_motions) expect(motionIds.has(motion)).toBe(true);
    }
  });

  it("gives every sprite a palette and a size", () => {
    for (const sprite of SPRITES) {
      expect(sprite.palette.length).toBeGreaterThan(0);
      expect(sprite.default_size).toBeGreaterThan(0);
    }
  });
});

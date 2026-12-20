import { describe, expect, it } from "vitest";
import { ANIMATE_MS, DRAW_MS, progress } from "./timeline";

describe("timeline", () => {
  it("draws in before the picture holds", () => {
    expect(DRAW_MS).toBeLessThan(ANIMATE_MS);
  });

  it("clamps progress between 0 and 1", () => {
    expect(progress(-10, 0, 100)).toBe(0);
    expect(progress(50, 0, 100)).toBe(0.5);
    expect(progress(500, 0, 100)).toBe(1);
  });
});

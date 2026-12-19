import { describe, expect, it } from "vitest";
import { SPRITES, MOTIONS } from "../catalog";
import { DRAWINGS } from "../sprites/registry";
import { movingPose } from "./renderer";
import { MOTION_IDS, REST_POSE, pointAlong, poseFor } from "./motions";
import { hashString, mulberry32 } from "./rng";
import { ROUND_MS } from "./timeline";
import { easeInOut, easeOut } from "./easing";
import type { Placed } from "./scene";

const path = [
  { x: 0.1, y: 0.5 },
  { x: 0.5, y: 0.2 },
  { x: 0.9, y: 0.5 },
];

describe("seeded randomness", () => {
  it("gives the same sequence for the same seed", () => {
    const a = mulberry32(hashString("a brave turtle"));
    const b = mulberry32(hashString("a brave turtle"));
    expect(Array.from({ length: 5 }, () => a())).toEqual(Array.from({ length: 5 }, () => b()));
  });

  it("gives different sequences for different seeds", () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  it("returns values in [0, 1)", () => {
    const next = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("motion presets", () => {
  it("has a function for every catalog motion", () => {
    expect(MOTION_IDS.sort()).toEqual(MOTIONS.map((m) => m.id).sort());
  });

  it.each(MOTION_IDS)("%s lands at rest when progress reaches 1", (motion) => {
    const pose = poseFor(motion, 1, path);
    expect(pose.dx).toBeCloseTo(0, 6);
    expect(pose.dy).toBeCloseTo(0, 6);
    expect(pose.rot).toBeCloseTo(0, 6);
    expect(pose.scale).toBeCloseTo(1, 6);
    expect(pose.alpha).toBeCloseTo(1, 6);
  });

  it("follow_path starts at the start of the path", () => {
    const start = pointAlong(path, 0);
    expect(start.x).toBeCloseTo(path[0].x);
    expect(start.y).toBeCloseTo(path[0].y);
  });

  it("unknown motions stay at rest", () => {
    expect(poseFor("no_such_motion", 0.5, path)).toEqual(REST_POSE);
  });
});

describe("easing", () => {
  it("starts at 0 and ends at 1", () => {
    for (const ease of [easeOut, easeInOut]) {
      expect(ease(0)).toBeCloseTo(0);
      expect(ease(1)).toBeCloseTo(1);
    }
  });
});

describe("timeline", () => {
  const sprite: Placed = {
    id: "p",
    name: "bird",
    shapes: null,
    sprite: "bird",
    motion: "bounce",
    x: 0.5,
    y: 0.5,
    size: 0.2,
    seed: 3,
    path: [],
  };

  it("is exactly 5000 ms", () => {
    expect(ROUND_MS).toBe(5000);
  });

  it("keeps a moving sprite invisible at the start and at rest at the end", () => {
    expect(movingPose(sprite, 0).alpha).toBe(0);
    const end = movingPose(sprite, ROUND_MS);
    expect(end.dy).toBeCloseTo(0);
    expect(end.scale).toBeCloseTo(1);
    expect(end.alpha).toBeCloseTo(1);
  });

  it("is a pure function of time", () => {
    expect(movingPose(sprite, 2500)).toEqual(movingPose(sprite, 2500));
  });
});

describe("catalog drawings", () => {
  it("has at least one part per sprite", () => {
    for (const sprite of SPRITES) expect(DRAWINGS[sprite.id]().length).toBeGreaterThan(0);
  });
});

import { describe, expect, it } from "vitest";
import { SPRITES } from "../catalog";
import { DRAWINGS } from "./registry";

describe("sprite registry", () => {
  it("has a drawing for every catalog sprite", () => {
    for (const sprite of SPRITES) expect(DRAWINGS[sprite.id]).toBeTypeOf("function");
  });

  it("uses only palette indexes that exist", () => {
    for (const sprite of SPRITES) {
      for (const part of DRAWINGS[sprite.id]()) {
        if (part.kind !== "line" && part.fill !== null) {
          expect(part.fill).toBeLessThan(sprite.palette.length);
        }
      }
    }
  });
});

import { describe, expect, it } from "vitest";
import { isValidName, isValidTopic } from "./validation";

describe("isValidName", () => {
  it.each(["Mia", "Jean-Luc", "O'Neil", "Mary Ann", "Zoë"])("accepts %s", (name) => {
    expect(isValidName(name)).toBe(true);
  });

  it.each(["", "   ", "Mia2", "555-1234", "a".repeat(21), "@mia", "<b>x</b>"])(
    "rejects %j",
    (name) => {
      expect(isValidName(name)).toBe(false);
    },
  );
});

describe("isValidTopic", () => {
  it("accepts a normal idea", () => {
    expect(isValidTopic("a brave little turtle")).toBe(true);
  });

  it("checks length after trimming", () => {
    expect(isValidTopic("ab")).toBe(false);
    expect(isValidTopic("   ab   ")).toBe(false);
    expect(isValidTopic("abc")).toBe(true);
    expect(isValidTopic("a".repeat(120))).toBe(true);
    expect(isValidTopic("a".repeat(121))).toBe(false);
  });
});

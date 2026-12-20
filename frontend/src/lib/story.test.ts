import { afterEach, describe, expect, it, vi } from "vitest";
import { requestStory, stockStory } from "./story";

afterEach(() => vi.unstubAllGlobals());

describe("requestStory", () => {
  it("returns the server's story", async () => {
    const story = {
      title: "A Turtle",
      background: { colours: ["sky"] },
      strokes: [],
      story_lines: ["A turtle naps."],
      fallback: false,
    };
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(story), { status: 200 }));
    expect((await requestStory("a turtle")).story_lines).toEqual(["A turtle naps."]);
  });

  it("falls back to the stock story when the request fails", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("network down");
    });
    expect(await requestStory("a turtle")).toEqual(stockStory());
  });

  it("falls back to the stock story when the server answers with an error", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 429 }));
    expect((await requestStory("a turtle")).fallback).toBe(true);
  });
});

describe("stockStory", () => {
  it("has a title, drawable strokes and 4 or 5 lines", () => {
    const story = stockStory();
    expect(story.title).toBeTruthy();
    expect(story.strokes.length).toBeGreaterThan(0);
    expect(story.story_lines.length).toBeGreaterThanOrEqual(4);
    expect(story.story_lines.length).toBeLessThanOrEqual(5);
  });
});

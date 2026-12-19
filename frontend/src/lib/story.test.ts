import { afterEach, describe, expect, it, vi } from "vitest";
import { requestStory, stockStory, type TurnRequest } from "./story";

const body: TurnRequest = {
  topic: "a brave little turtle",
  round: 2,
  strokes: [],
  story_so_far: [],
  elements_so_far: [],
};

afterEach(() => vi.unstubAllGlobals());

describe("requestStory", () => {
  it("returns the server's story when it is good", async () => {
    const story = { title: null, elements: [], story_lines: ["A turtle naps."], fallback: false };
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(story), { status: 200 }));
    expect((await requestStory(body)).story_lines).toEqual(["A turtle naps."]);
  });

  it("falls back to the stock story when the request fails", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("network down");
    });
    const story = await requestStory(body);
    expect(story).toEqual(stockStory(2));
    expect(story.elements).toBeNull();
  });

  it("falls back when the server says it used the stock story", async () => {
    const stock = { title: null, elements: [], story_lines: ["x"], fallback: true };
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(stock), { status: 200 }));
    expect((await requestStory(body)).elements).toBeNull();
  });
});

describe("stockStory", () => {
  it("has a title only in round one", () => {
    expect(stockStory(1).title).not.toBeNull();
    expect(stockStory(2).title).toBeNull();
  });

  it("has two lines for every round", () => {
    for (const round of [1, 2, 3]) expect(stockStory(round).story_lines).toHaveLength(2);
  });
});

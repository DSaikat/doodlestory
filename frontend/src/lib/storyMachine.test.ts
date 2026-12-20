import { describe, expect, it } from "vitest";
import type { StoryResult } from "./story";
import { initialState, storyReducer, type StoryEvent, type StoryState } from "./storyMachine";

const story: StoryResult = {
  title: "A Brave Turtle",
  background: { colours: ["sky"] },
  strokes: [{ points: [{ x: 0.1, y: 0.5 }, { x: 0.9, y: 0.5 }], colour: "sea", width: 4, filled: false }],
  story_lines: ["A turtle sets out.", "It reaches the sea."],
  fallback: false,
};

function run(events: StoryEvent[], from: StoryState = initialState): StoryState {
  return events.reduce(storyReducer, from);
}

const atTopic = run([{ type: "NAME_SUBMITTED", name: "Mia" }]);
const atThink = run([{ type: "TOPIC_SUBMITTED", topic: "a brave little turtle" }], atTopic);

describe("story flow", () => {
  it("goes NAME, TOPIC, THINK, ANIMATE, END", () => {
    expect(atTopic.step).toBe("TOPIC");
    expect(atThink.step).toBe("THINK");
    const animating = run([{ type: "THINK_DONE", story }], atThink);
    expect(animating.step).toBe("ANIMATE");
    expect(animating.strokes).toEqual(story.strokes);
    expect(animating.title).toBe("A Brave Turtle");
    const ended = run([{ type: "ANIMATE_DONE" }], animating);
    expect(ended.step).toBe("END");
  });

  it("shows the story lines only once the animation has ended", () => {
    const animating = run([{ type: "THINK_DONE", story }], atThink);
    expect(animating.storyLines).toEqual([]);
    const ended = run([{ type: "ANIMATE_DONE" }], animating);
    expect(ended.storyLines).toEqual(story.story_lines);
    expect(ended.pendingLines).toEqual([]);
  });

  it("starts a new story from END, keeping the name and clearing the picture", () => {
    const ended = run([{ type: "THINK_DONE", story }, { type: "ANIMATE_DONE" }], atThink);
    const next = storyReducer(ended, { type: "START_NEW_STORY" });
    expect(next.step).toBe("TOPIC");
    expect(next.name).toBe("Mia");
    expect(next.strokes).toEqual([]);
    expect(next.storyLines).toEqual([]);
    expect(next.title).toBeNull();
  });

  it("ignores invalid events and returns the same state", () => {
    expect(storyReducer(atTopic, { type: "ANIMATE_DONE" })).toBe(atTopic);
    expect(storyReducer(atTopic, { type: "THINK_DONE", story })).toBe(atTopic);
    expect(storyReducer(atThink, { type: "TOPIC_SUBMITTED", topic: "again please" })).toBe(atThink);
    expect(storyReducer(atTopic, { type: "START_NEW_STORY" })).toBe(atTopic);
    expect(storyReducer(initialState, { type: "TOPIC_SUBMITTED", topic: "a turtle" })).toBe(initialState);
  });

  it("rejects an invalid name and topic", () => {
    expect(storyReducer(initialState, { type: "NAME_SUBMITTED", name: "R2D2" })).toBe(initialState);
    expect(storyReducer(atTopic, { type: "TOPIC_SUBMITTED", topic: "hi" })).toBe(atTopic);
  });
});

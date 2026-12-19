import { describe, expect, it } from "vitest";
import {
  canFinishDrawing,
  initialState,
  storyReducer,
  type StoryEvent,
  type StoryState,
} from "./storyMachine";

const dot = { x: 0.5, y: 0.5 };

function run(events: StoryEvent[], from: StoryState = initialState): StoryState {
  return events.reduce(storyReducer, from);
}

const toDrawOne = run([
  { type: "NAME_SUBMITTED", name: "Mia" },
  { type: "TOPIC_SUBMITTED", topic: "a brave little turtle" },
]);

/** Draw one dot, press Done, finish thinking and animating: ends on the next draw step. */
function finishRound(state: StoryState, lines: string[]): StoryState {
  return run(
    [
      { type: "STROKE_ADDED", dot },
      { type: "DONE" },
      { type: "THINK_DONE" },
      { type: "ANIMATE_DONE", lines },
    ],
    state,
  );
}

describe("storyReducer: happy path", () => {
  it("walks NAME to END through three rounds", () => {
    let state = toDrawOne;
    expect(state.step).toBe("DRAW_1");
    state = finishRound(state, ["one"]);
    expect(state.step).toBe("DRAW_2");
    state = finishRound(state, ["two"]);
    expect(state.step).toBe("DRAW_3");
    state = finishRound(state, ["three"]);
    expect(state.step).toBe("END");
    expect(state.storyLines).toEqual(["one", "two", "three"]);
  });

  it("starts a new story on TOPIC, keeping the name and clearing the rest", () => {
    const ended = run([{ type: "STROKE_ADDED", dot }], toDrawOne);
    const finished = finishRound(finishRound(finishRound(ended, ["a"]), ["b"]), ["c"]);
    const again = storyReducer(finished, { type: "START_NEW_STORY" });
    expect(again).toEqual({ ...initialState, name: "Mia", step: "TOPIC" });
  });
});

describe("storyReducer: valid transitions", () => {
  it("NAME to TOPIC with a trimmed name", () => {
    const state = storyReducer(initialState, { type: "NAME_SUBMITTED", name: "  Mia  " });
    expect(state).toMatchObject({ step: "TOPIC", name: "Mia" });
  });

  it("TOPIC to DRAW_1 with a trimmed topic", () => {
    expect(toDrawOne).toMatchObject({ step: "DRAW_1", topic: "a brave little turtle" });
  });

  it("DRAW to THINK after Done", () => {
    const state = run([{ type: "STROKE_ADDED", dot }, { type: "DONE" }], toDrawOne);
    expect(state.step).toBe("THINK_1");
  });

  it("THINK to ANIMATE and ANIMATE to the next DRAW", () => {
    const thinking = run([{ type: "STROKE_ADDED", dot }, { type: "DONE" }], toDrawOne);
    const animating = storyReducer(thinking, { type: "THINK_DONE" });
    expect(animating.step).toBe("ANIMATE_1");
    expect(storyReducer(animating, { type: "ANIMATE_DONE", lines: ["x"] }).step).toBe("DRAW_2");
  });
});

describe("storyReducer: invalid events are ignored", () => {
  it("rejects a name that fails validation", () => {
    expect(storyReducer(initialState, { type: "NAME_SUBMITTED", name: "Mia2" })).toBe(initialState);
  });

  it("rejects a topic that fails validation", () => {
    const state = run([{ type: "NAME_SUBMITTED", name: "Mia" }]);
    expect(storyReducer(state, { type: "TOPIC_SUBMITTED", topic: "x" })).toBe(state);
  });

  it("ignores NAME_SUBMITTED outside NAME", () => {
    expect(storyReducer(toDrawOne, { type: "NAME_SUBMITTED", name: "Kim" })).toBe(toDrawOne);
  });

  it("ignores TOPIC_SUBMITTED outside TOPIC", () => {
    expect(storyReducer(toDrawOne, { type: "TOPIC_SUBMITTED", topic: "a moon" })).toBe(toDrawOne);
  });

  it("ignores strokes outside draw steps", () => {
    const thinking = run([{ type: "STROKE_ADDED", dot }, { type: "DONE" }], toDrawOne);
    expect(storyReducer(thinking, { type: "STROKE_ADDED", dot })).toBe(thinking);
    expect(storyReducer(initialState, { type: "STROKE_ADDED", dot })).toBe(initialState);
  });

  it("refuses Done with no new stroke in this round", () => {
    expect(storyReducer(toDrawOne, { type: "DONE" })).toBe(toDrawOne);
  });

  it("refuses Done during THINK and ANIMATE", () => {
    const thinking = run([{ type: "STROKE_ADDED", dot }, { type: "DONE" }], toDrawOne);
    expect(storyReducer(thinking, { type: "DONE" })).toBe(thinking);
    const animating = storyReducer(thinking, { type: "THINK_DONE" });
    expect(storyReducer(animating, { type: "DONE" })).toBe(animating);
  });

  it("needs a new stroke after each animation before Done", () => {
    const next = finishRound(toDrawOne, ["one"]);
    expect(canFinishDrawing(next)).toBe(false);
    expect(storyReducer(next, { type: "DONE" })).toBe(next);
  });

  it("ignores THINK_DONE and ANIMATE_DONE in the wrong step", () => {
    expect(storyReducer(toDrawOne, { type: "THINK_DONE" })).toBe(toDrawOne);
    expect(storyReducer(toDrawOne, { type: "ANIMATE_DONE", lines: ["x"] })).toBe(toDrawOne);
  });

  it("ignores START_NEW_STORY outside END", () => {
    expect(storyReducer(toDrawOne, { type: "START_NEW_STORY" })).toBe(toDrawOne);
  });
});

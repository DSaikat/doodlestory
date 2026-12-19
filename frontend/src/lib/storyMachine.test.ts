import { describe, expect, it } from "vitest";
import type { Point } from "./strokes/types";
import {
  canFinishDrawing,
  initialState,
  roundBudget,
  storyReducer,
  type StoryEvent,
  type StoryState,
} from "./storyMachine";

/** A stock story (no sprites), so the local planner places this round's sprites. */
const story = (lines: string[]) => ({ title: null, objects: null, story_lines: lines, background: { colours: ["sky"] }, fallback: true });

const tap: Point[] = [{ x: 0.5, y: 0.5 }];
const line: Point[] = [
  { x: 0.1, y: 0.5 },
  { x: 0.9, y: 0.5 },
];

function run(events: StoryEvent[], from: StoryState = initialState): StoryState {
  return events.reduce(storyReducer, from);
}

const toDrawOne = run([
  { type: "NAME_SUBMITTED", name: "Mia" },
  { type: "TOPIC_SUBMITTED", topic: "a brave little turtle" },
]);

/** Add one tap, press Done, finish thinking and animating: ends on the next draw step. */
function finishRound(state: StoryState, lines: string[]): StoryState {
  return run(
    [
      { type: "STROKE_ADDED", points: tap },
      { type: "DONE" },
      { type: "THINK_DONE", story: story(lines) },
      { type: "ANIMATE_DONE" },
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
    const finished = finishRound(finishRound(finishRound(toDrawOne, ["a"]), ["b"]), ["c"]);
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
    const state = run([{ type: "STROKE_ADDED", points: tap }, { type: "DONE" }], toDrawOne);
    expect(state.step).toBe("THINK_1");
  });

  it("THINK to ANIMATE and ANIMATE to the next DRAW", () => {
    const thinking = run([{ type: "STROKE_ADDED", points: tap }, { type: "DONE" }], toDrawOne);
    const animating = storyReducer(thinking, { type: "THINK_DONE", story: story(["x"]) });
    expect(animating.step).toBe("ANIMATE_1");
    expect(storyReducer(animating, { type: "ANIMATE_DONE" }).step).toBe("DRAW_2");
  });

  it("stores a stroke with its descriptor", () => {
    const state = storyReducer(toDrawOne, { type: "STROKE_ADDED", points: line });
    expect(state.strokes).toHaveLength(1);
    expect(state.strokes[0].descriptor.kind).toBe("straight");
    expect(state.strokes[0].rawCount).toBe(2);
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
    const thinking = run([{ type: "STROKE_ADDED", points: tap }, { type: "DONE" }], toDrawOne);
    expect(storyReducer(thinking, { type: "STROKE_ADDED", points: tap })).toBe(thinking);
    expect(storyReducer(initialState, { type: "STROKE_ADDED", points: tap })).toBe(initialState);
  });

  it("ignores an empty stroke", () => {
    expect(storyReducer(toDrawOne, { type: "STROKE_ADDED", points: [] })).toBe(toDrawOne);
  });

  it("refuses Done with no stroke in this round", () => {
    expect(storyReducer(toDrawOne, { type: "DONE" })).toBe(toDrawOne);
  });

  it("refuses Done during THINK and ANIMATE", () => {
    const thinking = run([{ type: "STROKE_ADDED", points: tap }, { type: "DONE" }], toDrawOne);
    expect(storyReducer(thinking, { type: "DONE" })).toBe(thinking);
    const animating = storyReducer(thinking, { type: "THINK_DONE", story: story(["x"]) });
    expect(storyReducer(animating, { type: "DONE" })).toBe(animating);
  });

  it("needs a new stroke after each animation before Done", () => {
    const next = finishRound(toDrawOne, ["one"]);
    expect(canFinishDrawing(next)).toBe(false);
    expect(storyReducer(next, { type: "DONE" })).toBe(next);
  });

  it("ignores THINK_DONE and ANIMATE_DONE in the wrong step", () => {
    expect(storyReducer(toDrawOne, { type: "THINK_DONE", story: story(["x"]) })).toBe(toDrawOne);
    expect(storyReducer(toDrawOne, { type: "ANIMATE_DONE" })).toBe(toDrawOne);
  });

  it("ignores START_NEW_STORY outside END", () => {
    expect(storyReducer(toDrawOne, { type: "START_NEW_STORY" })).toBe(toDrawOne);
  });
});

describe("storyReducer: per-round limits", () => {
  it("allows at most 10 strokes per round", () => {
    let state = toDrawOne;
    for (let i = 0; i < 10; i++) state = storyReducer(state, { type: "STROKE_ADDED", points: tap });
    expect(state.strokes).toHaveLength(10);
    expect(roundBudget(state).strokesLeft).toBe(0);
    expect(storyReducer(state, { type: "STROKE_ADDED", points: tap })).toBe(state);
  });

  it("allows at most 2000 raw points per round", () => {
    const big = Array.from({ length: 1500 }, (_, i) => ({ x: i / 1500, y: 0.5 }));
    const once = storyReducer(toDrawOne, { type: "STROKE_ADDED", points: big });
    expect(roundBudget(once).pointsLeft).toBe(500);
    const tooBig = Array.from({ length: 501 }, () => ({ x: 0.5, y: 0.5 }));
    expect(storyReducer(once, { type: "STROKE_ADDED", points: tooBig })).toBe(once);
    const fits = Array.from({ length: 500 }, () => ({ x: 0.5, y: 0.5 }));
    expect(storyReducer(once, { type: "STROKE_ADDED", points: fits }).strokes).toHaveLength(2);
  });

  it("resets the budget for the next round", () => {
    const after = finishRound(toDrawOne, ["one"]);
    expect(roundBudget(after)).toEqual({ strokesLeft: 10, pointsLeft: 2000 });
  });
});

describe("storyReducer: sprites and animation plan", () => {
  it("sets the seed from the topic", () => {
    expect(toDrawOne.seed).not.toBe(0);
    expect(toDrawOne.seed).toBe(run([
      { type: "NAME_SUBMITTED", name: "Kim" },
      { type: "TOPIC_SUBMITTED", topic: "a brave little turtle" },
    ]).seed);
  });

  it("sets this round's sprites when the story arrives, not before", () => {
    const thinking = run([{ type: "STROKE_ADDED", points: tap }, { type: "DONE" }], toDrawOne);
    expect(thinking.plan).toEqual([]);
    const animating = storyReducer(thinking, { type: "THINK_DONE", story: story(["x"]) });
    expect(animating.plan.length).toBeGreaterThan(0);
    expect(animating.elements).toEqual([]);
  });

  it("commits the plan to the resting sprites when the animation ends", () => {
    const thinking = run([{ type: "STROKE_ADDED", points: tap }, { type: "DONE" }], toDrawOne);
    const animating = storyReducer(thinking, { type: "THINK_DONE", story: story(["x"]) });
    const planned = animating.plan;
    const after = storyReducer(animating, { type: "ANIMATE_DONE" });
    expect(after.elements).toEqual(planned);
    expect(after.plan).toEqual([]);
  });

  it("keeps earlier sprites on the canvas in later rounds", () => {
    const next = finishRound(toDrawOne, ["one"]);
    const second = run(
      [{ type: "STROKE_ADDED", points: line }, { type: "DONE" }, { type: "THINK_DONE", story: story(["y"]) }],
      next,
    );
    expect(second.elements.length).toBeGreaterThan(0);
    expect(second.plan.length).toBeGreaterThan(0);
  });

  it("clears the sprites when a new story starts", () => {
    const finished = finishRound(finishRound(finishRound(toDrawOne, ["a"]), ["b"]), ["c"]);
    expect(storyReducer(finished, { type: "START_NEW_STORY" }).elements).toEqual([]);
  });
});

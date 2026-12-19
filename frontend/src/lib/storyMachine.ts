/** Pure state machine for the whole story flow. Invalid events return the same state. */
import { isValidName, isValidTopic } from "./validation";

export type DrawStep = "DRAW_1" | "DRAW_2" | "DRAW_3";
export type ThinkStep = "THINK_1" | "THINK_2" | "THINK_3";
export type AnimateStep = "ANIMATE_1" | "ANIMATE_2" | "ANIMATE_3";
export type Step = "NAME" | "TOPIC" | DrawStep | ThinkStep | AnimateStep | "END";

export type Dot = { x: number; y: number };

export type StoryState = {
  step: Step;
  name: string;
  topic: string;
  dots: Dot[];
  roundStart: number;
  storyLines: string[];
};

export type StoryEvent =
  | { type: "NAME_SUBMITTED"; name: string }
  | { type: "TOPIC_SUBMITTED"; topic: string }
  | { type: "STROKE_ADDED"; dot: Dot }
  | { type: "DONE" }
  | { type: "THINK_DONE" }
  | { type: "ANIMATE_DONE"; lines: string[] }
  | { type: "START_NEW_STORY" };

export const initialState: StoryState = {
  step: "NAME",
  name: "",
  topic: "",
  dots: [],
  roundStart: 0,
  storyLines: [],
};

const THINK_AFTER_DRAW: Record<DrawStep, ThinkStep> = {
  DRAW_1: "THINK_1",
  DRAW_2: "THINK_2",
  DRAW_3: "THINK_3",
};

const ANIMATE_AFTER_THINK: Record<ThinkStep, AnimateStep> = {
  THINK_1: "ANIMATE_1",
  THINK_2: "ANIMATE_2",
  THINK_3: "ANIMATE_3",
};

const NEXT_AFTER_ANIMATE: Record<AnimateStep, Step> = {
  ANIMATE_1: "DRAW_2",
  ANIMATE_2: "DRAW_3",
  ANIMATE_3: "END",
};

/** The round number (1-3) of a DRAW, THINK or ANIMATE step. */
export function roundOf(step: Step): number {
  return Number(step.split("_")[1]);
}

export function isDrawStep(step: Step): step is DrawStep {
  return step.startsWith("DRAW");
}

function isThinkStep(step: Step): step is ThinkStep {
  return step.startsWith("THINK");
}

function isAnimateStep(step: Step): step is AnimateStep {
  return step.startsWith("ANIMATE");
}

/** True when Done may be pressed: a draw step with at least one new stroke. */
export function canFinishDrawing(state: StoryState): boolean {
  return isDrawStep(state.step) && state.dots.length > state.roundStart;
}

export function storyReducer(state: StoryState, event: StoryEvent): StoryState {
  switch (event.type) {
    case "NAME_SUBMITTED":
      if (state.step !== "NAME" || !isValidName(event.name)) return state;
      return { ...state, step: "TOPIC", name: event.name.trim() };

    case "TOPIC_SUBMITTED":
      if (state.step !== "TOPIC" || !isValidTopic(event.topic)) return state;
      return { ...state, step: "DRAW_1", topic: event.topic.trim() };

    case "STROKE_ADDED":
      if (!isDrawStep(state.step)) return state;
      return { ...state, dots: [...state.dots, event.dot] };

    case "DONE":
      if (!isDrawStep(state.step) || !canFinishDrawing(state)) return state;
      return { ...state, step: THINK_AFTER_DRAW[state.step] };

    case "THINK_DONE":
      if (!isThinkStep(state.step)) return state;
      return { ...state, step: ANIMATE_AFTER_THINK[state.step] };

    case "ANIMATE_DONE":
      if (!isAnimateStep(state.step)) return state;
      return {
        ...state,
        step: NEXT_AFTER_ANIMATE[state.step],
        storyLines: [...state.storyLines, ...event.lines],
        roundStart: state.dots.length,
      };

    case "START_NEW_STORY":
      if (state.step !== "END") return state;
      return { ...initialState, name: state.name, step: "TOPIC" };
  }
}

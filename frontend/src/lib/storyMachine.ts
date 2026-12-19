/** Pure state machine for the whole story flow. Invalid events return the same state. */
import { placedFromStory } from "./anim/fromStory";
import { planRound } from "./anim/localPlanner";
import { PALETTE } from "./palette";
import type { Placed } from "./anim/scene";
import { hashString } from "./anim/rng";
import type { StoryResult } from "./story";
import { makeStroke } from "./strokes/stroke";
import type { Point, Stroke } from "./strokes/types";
import { isValidName, isValidTopic } from "./validation";

export type DrawStep = "DRAW_1" | "DRAW_2" | "DRAW_3";
export type ThinkStep = "THINK_1" | "THINK_2" | "THINK_3";
export type AnimateStep = "ANIMATE_1" | "ANIMATE_2" | "ANIMATE_3";
export type Step = "NAME" | "TOPIC" | DrawStep | ThinkStep | AnimateStep | "END";

export const MAX_STROKES_PER_ROUND = 10;
export const MAX_POINTS_PER_ROUND = 2000;

export type StoryState = {
  step: Step;
  name: string;
  topic: string;
  strokes: Stroke[];
  /** Index in `strokes` where the current round starts. */
  roundStart: number;
  storyLines: string[];
  /** Seed for every seeded choice in this story, taken from the topic. */
  seed: number;
  /** Sprites placed by earlier rounds. */
  elements: Placed[];
  /** This round's sprites, set when the story arrives and shown during the animation. */
  plan: Placed[];
  /** This round's story lines, added to the panel when the animation ends. */
  pendingLines: string[];
  /** The story title, from round 1. */
  title: string | null;
  /** The picture's background colours (hex), from the latest story turn. */
  background: string[];
};

export type StoryEvent =
  | { type: "NAME_SUBMITTED"; name: string }
  | { type: "TOPIC_SUBMITTED"; topic: string }
  | { type: "STROKE_ADDED"; points: Point[] }
  | { type: "DONE" }
  | { type: "THINK_DONE"; story: StoryResult }
  | { type: "ANIMATE_DONE" }
  | { type: "START_NEW_STORY" };

export const initialState: StoryState = {
  step: "NAME",
  name: "",
  topic: "",
  strokes: [],
  roundStart: 0,
  storyLines: [],
  seed: 0,
  elements: [],
  plan: [],
  pendingLines: [],
  title: null,
  background: [PALETTE.sky],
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

/** Strokes drawn in the current round. */
export function roundStrokes(state: StoryState): Stroke[] {
  return state.strokes.slice(state.roundStart);
}

/** How many more strokes and raw points this round may take. */
export function roundBudget(state: StoryState): { strokesLeft: number; pointsLeft: number } {
  const strokes = roundStrokes(state);
  const points = strokes.reduce((sum, stroke) => sum + stroke.rawCount, 0);
  return {
    strokesLeft: MAX_STROKES_PER_ROUND - strokes.length,
    pointsLeft: MAX_POINTS_PER_ROUND - points,
  };
}

/** True when Done may be pressed: a draw step with at least one stroke this round. */
export function canFinishDrawing(state: StoryState): boolean {
  return isDrawStep(state.step) && roundStrokes(state).length > 0;
}

export function storyReducer(state: StoryState, event: StoryEvent): StoryState {
  switch (event.type) {
    case "NAME_SUBMITTED":
      if (state.step !== "NAME" || !isValidName(event.name)) return state;
      return { ...state, step: "TOPIC", name: event.name.trim() };

    case "TOPIC_SUBMITTED":
      if (state.step !== "TOPIC" || !isValidTopic(event.topic)) return state;
      return { ...state, step: "DRAW_1", topic: event.topic.trim(), seed: hashString(event.topic.trim()) };

    case "STROKE_ADDED": {
      if (!isDrawStep(state.step) || event.points.length === 0) return state;
      const budget = roundBudget(state);
      if (budget.strokesLeft < 1 || event.points.length > budget.pointsLeft) return state;
      return { ...state, strokes: [...state.strokes, makeStroke(event.points)] };
    }

    case "DONE":
      if (!isDrawStep(state.step) || !canFinishDrawing(state)) return state;
      return { ...state, step: THINK_AFTER_DRAW[state.step] };

    case "THINK_DONE": {
      if (!isThinkStep(state.step)) return state;
      const round = roundOf(state.step);
      const strokes = roundStrokes(state);
      const { story } = event;
      const plan = story.objects
        ? placedFromStory(story.objects, strokes, round, state.seed)
        : planRound({ topic: state.topic, round, strokes, seed: state.seed });
      return {
        ...state,
        step: ANIMATE_AFTER_THINK[state.step],
        plan,
        pendingLines: story.story_lines,
        background: story.background.colours.map((colour) => PALETTE[colour] ?? PALETTE.sky),
        title: round === 1 ? story.title : state.title,
      };
    }

    case "ANIMATE_DONE":
      if (!isAnimateStep(state.step)) return state;
      return {
        ...state,
        step: NEXT_AFTER_ANIMATE[state.step],
        storyLines: [...state.storyLines, ...state.pendingLines],
        pendingLines: [],
        roundStart: state.strokes.length,
        elements: [...state.elements, ...state.plan],
        plan: [],
      };

    case "START_NEW_STORY":
      if (state.step !== "END") return state;
      return { ...initialState, name: state.name, step: "TOPIC" };
  }
}

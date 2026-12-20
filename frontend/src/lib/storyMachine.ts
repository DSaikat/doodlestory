/** Pure state machine for the story flow: NAME, TOPIC, THINK, ANIMATE, END. Invalid events return the same state. */
import type { PenStroke } from "./picture";
import type { StoryResult } from "./story";
import { isValidName, isValidTopic } from "./validation";

export type Step = "NAME" | "TOPIC" | "THINK" | "ANIMATE" | "END";

export type StoryState = {
  step: Step;
  name: string;
  topic: string;
  /** The painted background colour names, set when the story arrives. */
  background: string[];
  /** The picture's strokes, set when the story arrives and drawn during ANIMATE. */
  strokes: PenStroke[];
  /** The story title. */
  title: string | null;
  /** This story's lines, added to the panel when the animation ends. */
  pendingLines: string[];
  /** The lines shown in the story panel. */
  storyLines: string[];
};

export type StoryEvent =
  | { type: "NAME_SUBMITTED"; name: string }
  | { type: "TOPIC_SUBMITTED"; topic: string }
  | { type: "THINK_DONE"; story: StoryResult }
  | { type: "ANIMATE_DONE" }
  | { type: "START_NEW_STORY" };

export const initialState: StoryState = {
  step: "NAME",
  name: "",
  topic: "",
  background: [],
  strokes: [],
  title: null,
  pendingLines: [],
  storyLines: [],
};

export function storyReducer(state: StoryState, event: StoryEvent): StoryState {
  switch (event.type) {
    case "NAME_SUBMITTED":
      if (state.step !== "NAME" || !isValidName(event.name)) return state;
      return { ...state, step: "TOPIC", name: event.name.trim() };

    case "TOPIC_SUBMITTED":
      if (state.step !== "TOPIC" || !isValidTopic(event.topic)) return state;
      return { ...state, step: "THINK", topic: event.topic.trim() };

    case "THINK_DONE":
      if (state.step !== "THINK") return state;
      return {
        ...state,
        step: "ANIMATE",
        background: event.story.background.colours,
        strokes: event.story.strokes,
        title: event.story.title,
        pendingLines: event.story.story_lines,
      };

    case "ANIMATE_DONE":
      if (state.step !== "ANIMATE") return state;
      return { ...state, step: "END", storyLines: state.pendingLines, pendingLines: [] };

    case "START_NEW_STORY":
      if (state.step !== "END") return state;
      return { ...initialState, name: state.name, step: "TOPIC" };
  }
}

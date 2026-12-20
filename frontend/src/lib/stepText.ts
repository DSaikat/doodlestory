/** The helper message each step shows. */
import { messages } from "../content/messages";
import type { StoryState } from "./storyMachine";

export function helperFor(state: StoryState): string[] {
  switch (state.step) {
    case "TOPIC":
      return [messages.topic.welcome(state.name), messages.topic.intro];
    case "THINK":
      return [messages.think.great];
    default:
      return [];
  }
}

/** Stand-in for the story engine until Iteration 3 (animation) and Iteration 5 (AI). */
import { messages } from "../content/messages";

export const THINK_MS = 2000;
export const ANIMATE_MS = 5000;

export function placeholderLines(round: number): string[] {
  return [...messages.placeholderStory[round - 1]];
}

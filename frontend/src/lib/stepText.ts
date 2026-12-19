/** Which helper message and waiting icon each step shows. */
import { messages } from "../content/messages";
import { isDrawStep, roundBudget, type StoryState } from "./storyMachine";

export type Helper = { lines: string[]; waiting: boolean };

export function helperFor(state: StoryState): Helper {
  const helper = baseHelper(state);
  if (isDrawStep(state.step) && isOutOfBudget(state)) {
    return { ...helper, lines: [...helper.lines, messages.draw.limit] };
  }
  return helper;
}

function isOutOfBudget(state: StoryState): boolean {
  const { strokesLeft, pointsLeft } = roundBudget(state);
  return strokesLeft === 0 || pointsLeft === 0;
}

function baseHelper(state: StoryState): Helper {
  switch (state.step) {
    case "TOPIC":
      return { lines: [messages.topic.welcome(state.name), messages.topic.intro], waiting: false };
    case "DRAW_1":
      return { lines: [messages.draw.first, messages.draw.firstDone], waiting: true };
    case "THINK_1":
    case "THINK_2":
      return { lines: [messages.think.great], waiting: false };
    case "THINK_3":
      return { lines: [messages.think.beauty], waiting: false };
    case "DRAW_2":
      return { lines: [messages.draw.more, messages.draw.moreDone], waiting: false };
    case "DRAW_3":
      return { lines: [messages.draw.continue, messages.draw.continueDone], waiting: false };
    case "END":
      return { lines: [messages.end], waiting: false };
    default:
      return { lines: [], waiting: false };
  }
}

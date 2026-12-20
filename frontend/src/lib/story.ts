/** Client for the story turn. Any failure gives the stock story, so the child is never stranded. */
import fallbackJson from "../../../catalog/fallback-story.json";
import { messages } from "../content/messages";
import type { PenStroke } from "./picture";

export type StoryResult = {
  title: string;
  background: { colours: string[] };
  strokes: PenStroke[];
  story_lines: string[];
  fallback: boolean;
};

export function stockStory(): StoryResult {
  return {
    title: fallbackJson.title,
    background: { colours: fallbackJson.background },
    strokes: fallbackJson.strokes,
    story_lines: fallbackJson.lines,
    fallback: true,
  };
}

export async function requestStory(topic: string, timeoutMs = 90_000): Promise<StoryResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api/story/turn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
      signal: controller.signal,
    });
    if (!response.ok) return stockStory();
    return (await response.json()) as StoryResult;
  } catch {
    return stockStory();
  } finally {
    clearTimeout(timer);
  }
}

/** The topic button's label from the model, with " >>". Falls back to the stock label on any problem. */
export async function requestButtonLabel(timeoutMs = 20_000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api/story/button-label", { signal: controller.signal });
    if (!response.ok) return messages.topic.submit;
    const body = (await response.json()) as { label: string };
    return `${body.label} >>`;
  } catch {
    return messages.topic.submit;
  } finally {
    clearTimeout(timer);
  }
}

/** The quirky line shown while the story is made. Falls back to the stock line on any problem. */
export async function requestThinkingLine(topic: string, timeoutMs = 20_000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api/story/thinking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
      signal: controller.signal,
    });
    if (!response.ok) return messages.think.great;
    const body = (await response.json()) as { line: string };
    return body.line;
  } catch {
    return messages.think.great;
  } finally {
    clearTimeout(timer);
  }
}

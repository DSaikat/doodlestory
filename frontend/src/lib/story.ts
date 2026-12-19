/** Client for one story turn. Any failure gives the stock story, so the child is never stranded. */
import fallbackJson from "../../../catalog/fallback-stories.json";

export type StoryElement = {
  stroke_id: string | null;
  stroke_role: string;
  sprite: string;
  motion: string;
  count: number;
  anchor: string;
};

/** `elements: null` means the browser should plan the scene locally. */
export type StoryResult = {
  title: string | null;
  elements: StoryElement[] | null;
  story_lines: string[];
  fallback: boolean;
};

export type TurnRequest = {
  topic: string;
  round: number;
  strokes: {
    id: string;
    kind: string;
    bbox: { minX: number; minY: number; maxX: number; maxY: number };
    direction: string;
    length: number;
    region: string;
  }[];
  story_so_far: string[];
  elements_so_far: { sprite: string; motion: string }[];
};

export function stockStory(round: number): StoryResult {
  return {
    title: round === 1 ? fallbackJson.title : null,
    elements: null,
    story_lines: fallbackJson.lines[round - 1],
    fallback: true,
  };
}

export async function requestStory(body: TurnRequest, timeoutMs = 25_000): Promise<StoryResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api/story/turn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const result = (await response.json()) as StoryResult;
    return response.ok && !result.fallback ? result : stockStory(body.round);
  } catch {
    return stockStory(body.round);
  } finally {
    clearTimeout(timer);
  }
}

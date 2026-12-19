/** Client for the server-side safety check. Text is sent once per check and never stored. */

export type SafetyResult = {
  ok: boolean;
  category?: string;
  message?: string;
  suggestions?: string[];
};

export async function checkSafety(kind: "name" | "topic", text: string): Promise<SafetyResult> {
  const response = await fetch("/api/safety/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, text }),
  });
  return (await response.json()) as SafetyResult;
}

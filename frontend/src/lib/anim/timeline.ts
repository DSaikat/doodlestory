/** Timings in ms. The strokes draw in over DRAW_MS, then the picture holds until ANIMATE_MS. */
export const THINK_MS = 2000;
export const DRAW_MS = 7000;
export const ANIMATE_MS = 8000;

export function progress(t: number, start: number, end: number): number {
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

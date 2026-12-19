/** Every round is exactly 5000 ms: draw-in, move, then settle. Colouring happens in the final round. */
export const ROUND_MS = 5000;
export const DRAW_IN_END_MS = 1200;
export const MOVE_END_MS = 4600;
export const COLOUR_START_MS = 3000;

export function progress(t: number, start: number, end: number): number {
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

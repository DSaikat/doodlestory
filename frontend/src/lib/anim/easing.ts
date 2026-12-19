/** Easing curves on 0..1. */
export function easeOut(p: number): number {
  return 1 - (1 - p) ** 3;
}

export function easeInOut(p: number): number {
  return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
}

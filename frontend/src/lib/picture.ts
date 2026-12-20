/** The picture: a painted background and brush strokes, in normalised canvas coordinates (0..1). */
export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;

export type Point = { x: number; y: number };

/** A brush stroke in a palette colour name, with a width in canvas pixels. A filled stroke is a closed shape painted solid. */
export type PenStroke = { points: Point[]; colour: string; width: number; filled: boolean };

/** The background colour names, top to bottom, and the strokes painted over them. */
export type Picture = { background: string[]; strokes: PenStroke[] };

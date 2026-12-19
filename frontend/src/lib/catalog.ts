/** Shared catalog (repo root `catalog/`): every sprite and motion the app can draw. */
import motionsJson from "../../../catalog/motions.json";
import spritesJson from "../../../catalog/sprites.json";

export type SpriteDef = {
  id: string;
  label: string;
  tags: string[];
  allowed_motions: string[];
  default_size: number;
  palette: string[];
  fill_style: "solid" | "hachure";
};

export type MotionDef = { id: string; label: string };

export const SPRITES = spritesJson as SpriteDef[];
export const MOTIONS = motionsJson as MotionDef[];

export function spriteById(id: string): SpriteDef | undefined {
  return SPRITES.find((sprite) => sprite.id === id);
}

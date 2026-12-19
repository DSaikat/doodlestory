"""Backend view of the shared catalog (repo root `catalog/`)."""

import json
from pathlib import Path

CATALOG_DIR = Path(__file__).resolve().parents[2] / "catalog"
SPRITES = json.loads((CATALOG_DIR / "sprites.json").read_text())
MOTIONS = json.loads((CATALOG_DIR / "motions.json").read_text())
FALLBACK = json.loads((CATALOG_DIR / "fallback-stories.json").read_text())
PALETTE = json.loads((CATALOG_DIR / "palette.json").read_text())

SPRITE_IDS = tuple(sprite["id"] for sprite in SPRITES)
MOTION_IDS = tuple(motion["id"] for motion in MOTIONS)
COLOUR_NAMES = tuple(PALETTE)


def sprite_by_id(sprite_id: str) -> dict:
    return next(sprite for sprite in SPRITES if sprite["id"] == sprite_id)


def fallback_motion(sprite_id: str) -> str:
    """The first allowed motion that does not need a stroke."""
    return next(m for m in sprite_by_id(sprite_id)["allowed_motions"] if m != "follow_path")

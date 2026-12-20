"""Backend view of the shared catalog (repo root `catalog/`): the palette and the stock story."""

import json
from pathlib import Path

CATALOG_DIR = Path(__file__).resolve().parents[2] / "catalog"
PALETTE = json.loads((CATALOG_DIR / "palette.json").read_text())
FALLBACK = json.loads((CATALOG_DIR / "fallback-story.json").read_text())

COLOUR_NAMES = tuple(PALETTE)

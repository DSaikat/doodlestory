"""FastAPI app: API under /api and the static frontend at /."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, closing
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app import db
from app.safety.routes import router as safety_router
from app.security import install_security
from app.story.routes import router as story_router

STATIC_DIR = Path(__file__).resolve().parents[2] / "frontend" / "out"


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Recreate the database before the app starts serving."""
    db.init_db()
    yield


app = FastAPI(title="Doodle Tales", lifespan=lifespan)
install_security(app, STATIC_DIR)
app.include_router(safety_router)
app.include_router(story_router)


@app.get("/api/health")
def health() -> dict[str, str]:
    """Report that the server and the database respond."""
    with closing(db.connect()) as conn:
        conn.execute("SELECT 1")
    return {"status": "ok", "db": "ok"}


if STATIC_DIR.is_dir():
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="frontend")

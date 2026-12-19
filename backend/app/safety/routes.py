"""POST /api/safety/check: stateless, not logged, rate limited per IP."""

import os
from typing import Literal

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.ratelimit import RateLimiter
from app.safety import messages
from app.safety.checker import check_name, check_topic

router = APIRouter(prefix="/api/safety")
# Per-IP limit. The end-to-end server raises it, since all browser tests share one IP.
limiter = RateLimiter(
    limit=int(os.environ.get("SAFETY_CHECKS_PER_MINUTE", "60")), window_seconds=60
)


class CheckRequest(BaseModel):
    kind: Literal["name", "topic"]
    text: str


class CheckResponse(BaseModel):
    ok: bool
    category: str | None = None
    message: str | None = None
    suggestions: list[str] | None = None


@router.post("/check", response_model=CheckResponse)
def check(body: CheckRequest, request: Request):
    """Checks a name or a topic. Never logs the text."""
    if not limiter.allow(request.client.host if request.client else "unknown"):
        return JSONResponse({"ok": False, "message": messages.TOO_MANY}, status_code=429)
    verdict = check_topic(body.text) if body.kind == "topic" else check_name(body.text)
    return CheckResponse(
        ok=verdict.ok,
        category=verdict.category,
        message=verdict.message,
        suggestions=verdict.suggestions,
    )

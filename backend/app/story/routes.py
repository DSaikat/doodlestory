"""POST /api/story/turn: rate limited per IP. Any failure returns the stock story."""

import os

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.ratelimit import RateLimiter
from app.story.fallback import fallback_response
from app.story.planner import story_turn
from app.story.schema import StoryRequest, StoryResponse

router = APIRouter(prefix="/api/story")
# The end-to-end server raises the limit, since all browser tests share one IP.
limiter = RateLimiter(limit=int(os.environ.get("STORY_TURNS_PER_MINUTE", "20")), window_seconds=60)


@router.post("/turn", response_model=StoryResponse)
def turn(body: StoryRequest, request: Request):
    """One round of story, with elements for the scene and lines for the story panel."""
    if not limiter.allow(request.client.host if request.client else "unknown"):
        return JSONResponse(fallback_response(body.round).model_dump(), status_code=429)
    return story_turn(body)

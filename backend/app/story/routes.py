"""POST /api/story/turn: rate limited per IP. Any failure returns the stock story."""

import os

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.ratelimit import RateLimiter
from app.story.button import FALLBACK_LABEL, button_label
from app.story.fallback import fallback_response
from app.story.planner import story_turn
from app.story.schema import ButtonLabelResponse, StoryRequest, StoryResponse, ThinkingResponse
from app.story.thinking import FALLBACK_LINE, thinking_line

router = APIRouter(prefix="/api/story")
# The end-to-end server raises the limit, since all browser tests share one IP.
limiter = RateLimiter(limit=int(os.environ.get("STORY_TURNS_PER_MINUTE", "20")), window_seconds=60)


@router.post("/turn", response_model=StoryResponse)
def turn(body: StoryRequest, request: Request):
    """One story: a title, pen strokes for the picture, and 4 or 5 lines."""
    if not limiter.allow(request.client.host if request.client else "unknown"):
        return JSONResponse(fallback_response().model_dump(), status_code=429)
    return story_turn(body)


@router.post("/thinking", response_model=ThinkingResponse)
def thinking(body: StoryRequest, request: Request):
    """One quirky line shown while the story is made. Shares the story rate limit."""
    if not limiter.allow(request.client.host if request.client else "unknown"):
        return JSONResponse(ThinkingResponse(line=FALLBACK_LINE, fallback=True).model_dump(), status_code=429)
    return thinking_line(body)


@router.get("/button-label", response_model=ButtonLabelResponse)
def label(request: Request):
    """A clever label for the topic button. Shares the story rate limit."""
    if not limiter.allow(request.client.host if request.client else "unknown"):
        return JSONResponse(ButtonLabelResponse(label=FALLBACK_LABEL, fallback=True).model_dump(), status_code=429)
    return button_label()

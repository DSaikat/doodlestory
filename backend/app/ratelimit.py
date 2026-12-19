"""In-memory sliding-window rate limit, per key (for example, per IP address)."""

import time
from collections import defaultdict, deque


class RateLimiter:
    """Allows `limit` hits per `window_seconds` for each key."""

    def __init__(self, limit: int, window_seconds: float) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str, now: float | None = None) -> bool:
        """Records a hit and returns True, or returns False if the key is over the limit."""
        moment = time.monotonic() if now is None else now
        hits = self._hits[key]
        while hits and moment - hits[0] >= self.window_seconds:
            hits.popleft()
        if len(hits) >= self.limit:
            return False
        hits.append(moment)
        return True

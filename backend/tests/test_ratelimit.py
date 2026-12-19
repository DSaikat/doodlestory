"""Sliding-window rate limit."""

from app.ratelimit import RateLimiter


def test_allows_up_to_the_limit_then_refuses():
    limiter = RateLimiter(limit=3, window_seconds=60)
    assert [limiter.allow("ip", now=0) for _ in range(4)] == [True, True, True, False]


def test_frees_up_after_the_window():
    limiter = RateLimiter(limit=1, window_seconds=60)
    assert limiter.allow("ip", now=0)
    assert not limiter.allow("ip", now=30)
    assert limiter.allow("ip", now=61)


def test_keys_are_separate():
    limiter = RateLimiter(limit=1, window_seconds=60)
    assert limiter.allow("a", now=0)
    assert limiter.allow("b", now=0)

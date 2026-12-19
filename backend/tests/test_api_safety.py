"""The safety endpoint, headers, body limit, same-origin rule and rate limit over HTTP."""

import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import app
from app.ratelimit import RateLimiter
from app.safety import routes


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "app.db")
    with TestClient(app) as test_client:
        yield test_client


def test_check_passes_a_kind_topic(client):
    response = client.post("/api/safety/check", json={"kind": "topic", "text": "a brave turtle"})
    assert response.status_code == 200
    assert response.json()["ok"] is True


def test_check_blocks_with_a_message_and_suggestions(client):
    body = client.post("/api/safety/check", json={"kind": "topic", "text": "a gun fight"}).json()
    assert body["ok"] is False
    assert body["message"] == "Let's pick a different idea!"
    assert len(body["suggestions"]) == 3


def test_check_refuses_a_name_with_digits(client):
    body = client.post("/api/safety/check", json={"kind": "name", "text": "Mia2"}).json()
    assert body["ok"] is False


def test_responses_have_security_headers(client):
    response = client.get("/api/health")
    assert "default-src 'self'" in response.headers["Content-Security-Policy"]
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["Referrer-Policy"] == "no-referrer"


def test_a_cross_site_post_is_refused(client):
    response = client.post(
        "/api/safety/check",
        json={"kind": "topic", "text": "a brave turtle"},
        headers={"Origin": "https://evil.example"},
    )
    assert response.status_code == 403


def test_a_large_body_is_refused(client):
    response = client.post(
        "/api/safety/check",
        content=b"x" * (33 * 1024),
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 413


def test_the_safety_check_is_rate_limited(client, monkeypatch):
    monkeypatch.setattr(routes, "limiter", RateLimiter(limit=2, window_seconds=60))
    statuses = [
        client.post(
            "/api/safety/check", json={"kind": "topic", "text": "a brave turtle"}
        ).status_code
        for _ in range(3)
    ]
    assert statuses == [200, 200, 429]


def test_inline_scripts_are_allowed_by_hash_only(tmp_path):
    from app.security import content_security_policy, script_hashes

    (tmp_path / "index.html").write_text(
        '<script id="x">self.__next_f=[]</script><script src="a.js"></script>'
    )
    hashes = script_hashes(tmp_path)
    assert len(hashes) == 1
    assert hashes[0].startswith("'sha256-")
    policy = content_security_policy(tmp_path)
    assert "'unsafe-inline'" not in policy.split("style-src")[0]
    assert hashes[0] in policy

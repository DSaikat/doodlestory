"""Health endpoint and database recreation on startup."""

from contextlib import closing

from fastapi.testclient import TestClient

from app import db
from app.main import app


def test_health_reports_db_ok(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "app.db")
    with TestClient(app) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "db": "ok"}


def test_init_db_recreates_empty_schema(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "app.db")
    db.init_db()
    with closing(db.connect()) as conn:
        conn.execute(
            "INSERT INTO users (username, display_name, password_hash, created_at) "
            "VALUES ('kim', 'Kim', 'x', '2026-01-01')"
        )
        conn.commit()
    db.init_db()
    with closing(db.connect()) as conn:
        (count,) = conn.execute("SELECT COUNT(*) FROM users").fetchone()
    assert count == 0

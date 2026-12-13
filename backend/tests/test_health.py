import json
import logging

from fastapi.testclient import TestClient

from src.main import app
from src.routes import health

client = TestClient(app)


def test_health_is_liveness_and_request_log_omits_query_data(caplog):
    with caplog.at_level(logging.INFO, logger="uvicorn.error"):
        response = client.get(
            "/health?private=profile-answer",
            headers={"Origin": "http://localhost:5173"},
        )

    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}
    assert response.headers["X-Request-ID"]
    assert "X-Request-ID" in response.headers["Access-Control-Expose-Headers"]

    entry = json.loads(caplog.records[-1].message)
    assert entry["event"] == "http_request"
    assert entry["path"] == "/health"
    assert entry["status_code"] == 200
    assert entry["duration_ms"] >= 0
    assert "private=profile-answer" not in caplog.text


def test_readiness_is_ready_with_local_fallback(monkeypatch):
    monkeypatch.setattr(health, "load_schemes_data", lambda: [{"scheme_id": "scheme-1"}])
    monkeypatch.setattr(
        health,
        "vector_search_status",
        lambda: {"mode": "local_fallback", "reason": "DefaultCredentialsError"},
    )

    response = client.get("/ready")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "degraded": True,
        "checks": {
            "bundled_schemes": "ready",
            "vector_search": {
                "mode": "local_fallback",
                "reason": "DefaultCredentialsError",
            },
        },
        "scheme_count": 1,
    }


def test_readiness_fails_when_bundled_dataset_is_unusable(monkeypatch):
    monkeypatch.setattr(health, "load_schemes_data", lambda: [])

    response = client.get("/ready")

    assert response.status_code == 503
    assert response.json()["detail"] == {
        "status": "not_ready",
        "checks": {"bundled_schemes": "unavailable"},
    }

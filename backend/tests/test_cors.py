import pytest

from src.main import _cors_origins


def test_cors_origins_default_to_local_development_hosts(monkeypatch):
    monkeypatch.delenv("CORS_ORIGINS", raising=False)

    assert _cors_origins() == [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]


def test_cors_origins_parse_explicit_allowlist():
    assert _cors_origins(" https://app.example , https://admin.example ") == [
        "https://app.example",
        "https://admin.example",
    ]


def test_cors_origins_reject_wildcard():
    with pytest.raises(ValueError, match="explicit origins"):
        _cors_origins("*")

import logging

import pytest
from fastapi import HTTPException

from src.routes import chat


@pytest.mark.anyio
async def test_chat_failure_is_logged_and_returns_server_error(monkeypatch, caplog):
    async def fail_agent(**_kwargs):
        raise RuntimeError("private provider response")

    monkeypatch.setattr(chat, "run_agent", fail_agent)
    request = chat.ChatRequest(
        user_id="test-session",
        language="en",
        profile=chat.UserProfile(
            age="25-35",
            monthly_income="5000",
            state="Bihar",
            occupation="student",
        ),
        message="private chat message",
    )

    with caplog.at_level(logging.ERROR, logger="src.routes.chat"):
        with pytest.raises(HTTPException) as error:
            await chat.chat_endpoint(request)

    assert error.value.status_code == 500
    assert error.value.detail == "Unable to process chat request"
    assert "chat_request_failed" in caplog.text
    assert "RuntimeError" in caplog.text
    assert "private provider response" not in caplog.text
    assert "private chat message" not in caplog.text


@pytest.mark.anyio
async def test_chat_response_preserves_almost_eligible_schemes(monkeypatch):
    candidate = {
        "scheme_id": "sample-1",
        "name": "Sample Scheme",
        "reason": {"rule": "land"},
    }

    async def return_agent_response(**_kwargs):
        return {"schemes": [], "almost_eligible": [candidate]}

    monkeypatch.setattr(chat, "run_agent", return_agent_response)
    request = chat.ChatRequest(
        user_id="test-session",
        language="en",
        profile=chat.UserProfile(
            age="25-35",
            monthly_income="5000",
            state="Bihar",
            occupation="student",
        ),
    )

    response = await chat.chat_endpoint(request)

    assert response.data["almost_eligible"] == [candidate]

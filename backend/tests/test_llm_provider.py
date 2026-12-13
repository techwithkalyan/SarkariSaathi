import pytest
import requests

from src.agent import understand
from src.llm import provider


@pytest.fixture(autouse=True)
def _models(monkeypatch):
    """Both providers configured, and no cool-down carried in from another test."""
    monkeypatch.setattr(provider.settings, "GEMINI_API_KEY", "gemini-test")
    monkeypatch.setattr(provider.settings, "GROQ_API_KEY", "groq-test")
    monkeypatch.setattr(provider.settings, "LLM_TIMEOUT_SECONDS", 1.0)
    monkeypatch.setattr(provider, "_gemini_skip_until", 0.0)


def test_gemini_answers_first(monkeypatch):
    calls = []

    def fake_post(url, headers, payload, timeout):
        calls.append(url)
        assert headers["x-goog-api-key"] == "gemini-test"
        return {"candidates": [{"content": {"parts": [{"text": "documents"}]}}]}

    monkeypatch.setattr(provider, "_post_json", fake_post)

    assert provider.generate_text("q", system="s") == "documents"
    assert len(calls) == 1
    assert "generativelanguage" in calls[0]


def test_quota_answer_moves_the_same_call_to_groq(monkeypatch):
    calls = []

    def fake_post(url, headers, payload, timeout):
        calls.append(url)
        if "generativelanguage" in url:
            raise provider.ProviderError(429, "RESOURCE_EXHAUSTED")
        assert headers["Authorization"] == "Bearer groq-test"
        assert payload["model"] == provider.settings.GROQ_MODEL
        return {"choices": [{"message": {"content": "apply"}}]}

    monkeypatch.setattr(provider, "_post_json", fake_post)

    assert provider.generate_text("q") == "apply"
    assert len(calls) == 2


def test_the_fallback_gets_more_time_than_gemini(monkeypatch):
    """Gemini must give up in a few seconds; Groq must still have room to answer."""
    timeouts = {}

    def fake_post(url, headers, payload, timeout):
        if "generativelanguage" in url:
            timeouts["gemini"] = timeout
            raise requests.Timeout("cold connection")
        timeouts["groq"] = timeout
        return {"choices": [{"message": {"content": "documents"}}]}

    monkeypatch.setattr(provider, "_post_json", fake_post)

    assert provider.generate_text("q") == "documents"
    assert timeouts["gemini"] < timeouts["groq"]


def test_gemini_is_skipped_while_cooling_down(monkeypatch):
    calls = []

    def fake_post(url, headers, payload, timeout):
        calls.append(url)
        if "generativelanguage" in url:
            raise provider.ProviderError(429, "quota")
        return {"choices": [{"message": {"content": "benefits"}}]}

    monkeypatch.setattr(provider, "_post_json", fake_post)

    assert provider.generate_text("first") == "benefits"
    assert provider.generate_text("second") == "benefits"

    # Gemini was tried once; the cool-down sent the second question straight to Groq.
    assert sum("generativelanguage" in url for url in calls) == 1


def test_failing_groq_after_failing_gemini_answers_without_a_model(monkeypatch):
    def fake_post(url, headers, payload, timeout):
        raise provider.ProviderError(500, "boom")

    monkeypatch.setattr(provider, "_post_json", fake_post)

    assert provider.generate_text("q") is None


def test_a_missing_key_is_skipped_without_a_request(monkeypatch):
    monkeypatch.setattr(provider.settings, "GEMINI_API_KEY", "")
    monkeypatch.setattr(provider.settings, "GROQ_API_KEY", "")

    called = []
    monkeypatch.setattr(provider, "_post_json", lambda *a, **k: called.append(a))

    assert provider.generate_text("q") is None
    assert called == []


def test_a_model_label_maps_to_a_known_intent():
    assert understand.label_intent("documents") == "documents"
    assert understand.label_intent("  Apply.  ") == "apply"
    assert understand.label_intent("The answer is: benefits") == "benefits"
    assert understand.label_intent("none") is None
    assert understand.label_intent("I am not sure") is None
    assert understand.label_intent("") is None


@pytest.mark.anyio
async def test_keyword_miss_asks_the_models(monkeypatch):
    asked = []

    async def fake_generate(prompt, system=None, temperature=0.2, max_tokens=512):
        asked.append(prompt)
        return "documents"

    monkeypatch.setattr(understand, "generate_text_async", fake_generate)

    assert await understand.understand_intent("what should I bring", "en") == "documents"
    assert "what should I bring" in asked[0]


@pytest.mark.anyio
async def test_empty_question_never_reaches_a_model(monkeypatch):
    async def fail(*args, **kwargs):
        raise AssertionError("a model was called for an empty question")

    monkeypatch.setattr(understand, "generate_text_async", fail)

    assert await understand.understand_intent("   ", "hi") is None

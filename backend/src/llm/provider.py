"""One model call, with a provider chain: Gemini first, Groq second.

Gemini answers every request it can. A quota or rate-limit answer (HTTP 429),
a misconfigured key, a timeout or a server error sends the same prompt to Groq
instead. After such a failure Gemini is skipped for a short cool-down, so the
next question does not wait out another 429 before reaching Groq.

Nothing here raises. A caller gets text, or None and falls back to the answer it
already builds in code, so a model outage can never take the app down.
"""
from __future__ import annotations

import asyncio
import json
import logging
import threading
import time

import requests

from src.config import settings

GEMINI_ENDPOINT = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)
GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"

# Statuses that mean "ask the other provider": the model or the key is the
# problem, never the prompt.
_RATE_LIMITED = {429}
_CONFIG_PROBLEM = {401, 403}

_lock = threading.Lock()
_gemini_skip_until = 0.0


class ProviderError(Exception):
    """A provider refused or failed a request; carries the HTTP status."""

    def __init__(self, status: int, detail: str = "") -> None:
        self.status = status
        super().__init__(f"HTTP {status}: {detail}" if detail else f"HTTP {status}")


def _post_json(url: str, headers: dict, payload: dict, timeout: float) -> dict:
    response = requests.post(url, headers=headers, json=payload, timeout=timeout)
    if response.status_code >= 400:
        raise ProviderError(response.status_code, response.text[:300])
    return response.json()


def _gemini_text(prompt: str, system: str | None, temperature: float, max_tokens: int) -> str:
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not api_key:
        raise ProviderError(0, "GEMINI_API_KEY is not set")

    payload: dict = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": temperature, "maxOutputTokens": max_tokens},
    }
    if system:
        payload["systemInstruction"] = {"parts": [{"text": system}]}

    data = _post_json(
        GEMINI_ENDPOINT.format(model=settings.GEMINI_MODEL),
        {"x-goog-api-key": api_key, "Content-Type": "application/json"},
        payload,
        float(settings.LLM_TIMEOUT_SECONDS),
    )

    candidates = data.get("candidates") or []
    parts = (candidates[0].get("content") or {}).get("parts") if candidates else None
    text = "".join(part.get("text", "") for part in parts or []).strip()
    if not text:
        # An empty answer (safety block, token limit, no candidates) is treated
        # like a failure so Groq gets the same question.
        raise ProviderError(0, "Gemini returned no text")
    return text


def _groq_text(prompt: str, system: str | None, temperature: float, max_tokens: int) -> str:
    api_key = (settings.GROQ_API_KEY or "").strip()
    if not api_key:
        raise ProviderError(0, "GROQ_API_KEY is not set")

    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    data = _post_json(
        GROQ_ENDPOINT,
        {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        {
            "model": settings.GROQ_MODEL,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        },
        float(settings.LLM_GROQ_TIMEOUT_SECONDS),
    )

    choices = data.get("choices") or []
    text = ((choices[0].get("message") or {}).get("content") or "").strip() if choices else ""
    if not text:
        raise ProviderError(0, "Groq returned no text")
    return text


def _gemini_available() -> bool:
    return bool((settings.GEMINI_API_KEY or "").strip()) and time.monotonic() >= _gemini_skip_until


def _note_gemini_failure(error: Exception) -> None:
    """Skip Gemini for a while after a failure that will not fix itself at once."""
    global _gemini_skip_until

    cooldown = float(settings.LLM_GEMINI_COOLDOWN_SECONDS)
    if cooldown <= 0:
        return

    skip = False
    if isinstance(error, ProviderError):
        skip = error.status in _RATE_LIMITED or error.status in _CONFIG_PROBLEM
    elif isinstance(error, requests.RequestException):
        # Timeout or connection failure: the next call should go straight to
        # Groq instead of waiting out another timeout.
        skip = True

    if skip:
        with _lock:
            _gemini_skip_until = time.monotonic() + cooldown


def generate_text(
    prompt: str,
    system: str | None = None,
    temperature: float = 0.2,
    max_tokens: int = 512,
) -> str | None:
    """Answer `prompt` with Gemini, or with Groq when Gemini cannot answer."""
    if _gemini_available():
        try:
            return _gemini_text(prompt, system, temperature, max_tokens)
        except Exception as error:  # noqa: BLE001 - any failure moves to Groq
            _note_gemini_failure(error)
            logging.getLogger(__name__).warning(json.dumps({
                "event": "llm_provider_unavailable",
                "provider": "gemini",
                "reason": type(error).__name__,
                "fallback": "groq",
            }))

    if not (settings.GROQ_API_KEY or "").strip():
        return None

    try:
        return _groq_text(prompt, system, temperature, max_tokens)
    except Exception as error:  # noqa: BLE001 - the caller answers without a model
        logging.getLogger(__name__).warning(json.dumps({
            "event": "llm_provider_unavailable",
            "provider": "groq",
            "reason": type(error).__name__,
            "fallback": "none",
        }))
        return None


async def generate_text_async(
    prompt: str,
    system: str | None = None,
    temperature: float = 0.2,
    max_tokens: int = 512,
) -> str | None:
    """`generate_text` off the event loop, since the HTTP call is blocking."""
    return await asyncio.to_thread(
        generate_text,
        prompt,
        system=system,
        temperature=temperature,
        max_tokens=max_tokens,
    )

"""What a follow-up question is about, for the questions keywords miss.

`replies.detect_intent` answers the common questions with no network call at
all. A question the keyword lists do not recognise is offered to the model chain
in `src.llm` (Gemini, then Groq), which may only choose one of the intents this
app can already answer from the match set.

The sentence the citizen reads is still written in code, so an outage or a wrong
label can only fall back to the existing "here is what you can ask" reply.
"""
from __future__ import annotations

import re

from src.agent.replies import INTENT_ORDER
from src.llm.provider import generate_text_async

SYSTEM = (
    "You label a citizen's question about Indian government schemes. "
    "Reply with exactly one label and nothing else: "
    f"{', '.join(INTENT_ORDER)}. "
    "documents = which papers to carry; apply = how or where to apply; "
    "farming = farm, crop, livestock or irrigation schemes; "
    "business = loan, shop, trade or self-employment schemes; "
    "benefits = how much money or what is given; "
    "eligibility = why a scheme matched, or whether they qualify. "
    "If the question is none of these, reply none."
)

# The answer is one word, but reasoning models (OpenAI's gpt-oss on Groq,
# Gemini's thinking) spend part of this budget before writing it.
_MAX_TOKENS = 512


def label_intent(text: str | None) -> str | None:
    """The intent named in a model answer, or None when it names none of them."""
    for word in re.findall(r"[a-z]+", (text or "").lower()):
        if word in INTENT_ORDER:
            return word
        if word in ("none", "other", "unknown", "neither"):
            return None
    return None


async def understand_intent(message: str, language: str | None = None) -> str | None:
    """One of `INTENT_ORDER`, or None when the question is about none of them."""
    question = (message or "").strip()
    if not question:
        return None

    answer = await generate_text_async(
        f"Language: {language or 'en'}\nQuestion: {question}",
        system=SYSTEM,
        temperature=0.0,
        max_tokens=_MAX_TOKENS,
    )
    return label_intent(answer)

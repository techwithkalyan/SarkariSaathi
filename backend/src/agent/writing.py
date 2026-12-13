"""Prose a model may write, and the checks that decide whether it may be shown.

`summary.py` and `replies.py` still build every sentence this app can promise:
the opening paragraph of a match set, and the structured answers behind the
follow-up kinds. This module lets the model chain in `src.llm` word two of them
instead — the opening paragraph, and an answer to a question none of the coded
intents covers.

Nothing a model returns is used unchecked. The text has to be in the language
the citizen is using, stay within a sensible length, and repeat only numbers
that appear in the facts it was given. A failed check, or both providers being
unavailable, keeps the coded answer, so the language and the figures a citizen
sees are still guaranteed by code.
"""
from __future__ import annotations

import re

from src.llm.provider import generate_text_async

# The languages whose script makes the language check meaningful, and the same
# five the coded templates and keyword lists ship in. Any other language keeps
# the coded text: a model answer in it could not be verified.
LANGUAGES = {
    "en": ("English", None),
    "hi": ("Hindi", (0x0900, 0x097F)),
    "te": ("Telugu", (0x0C00, 0x0C7F)),
    "ta": ("Tamil", (0x0B80, 0x0BFF)),
    "kn": ("Kannada", (0x0C80, 0x0CFF)),
}

_INDIC = (
    (0x0600, 0x06FF),   # Arabic script (Urdu)
    (0x0900, 0x097F),   # Devanagari
    (0x0980, 0x09FF),   # Bengali / Assamese
    (0x0A00, 0x0A7F),   # Gurmukhi
    (0x0A80, 0x0AFF),   # Gujarati
    (0x0B00, 0x0B7F),   # Odia
    (0x0B80, 0x0BFF),   # Tamil
    (0x0C00, 0x0C7F),   # Telugu
    (0x0C80, 0x0CFF),   # Kannada
    (0x0D00, 0x0D7F),   # Malayalam
    (0xABC0, 0xABFF),   # Meitei Mayek
)

MIN_CHARS = 20
MAX_CHARS = 600
# A translated sentence keeps the scheme names and the state in English, so the
# script only has to be the dominant one, not the only one.
MIN_SCRIPT_SHARE = 0.35
MIN_SCRIPT_LETTERS = 8

# The answer is a sentence or two; Gemini's thinking and Groq's reasoning tokens
# are spent from the same budget before any text is written, and a reasoning
# model that runs out returns empty content rather than a short answer.
_MAX_TOKENS = 1024

SUMMARY_SYSTEM = (
    "You write the opening line of a government-scheme finder for Indian citizens. "
    "Use only the facts you are given: never invent a scheme, an amount or a number. "
    "Say how many schemes matched the citizen's answers, name the scheme to start "
    "with, and say that each card shows the rule that matched and the documents to "
    "carry. Reply with one or two short sentences of plain text. No markdown, no lists."
)

ANSWER_SYSTEM = (
    "You answer a citizen's question about Indian government schemes, using only the "
    "matched schemes and figures you are given. Never invent a scheme, an amount or a "
    "number. Reply with one to three short sentences of plain text. No markdown, no "
    "lists. If the matched schemes do not answer the question, say so briefly and name "
    "what this app can answer instead: the documents to carry, how to apply, the "
    "benefits, and why a scheme matched."
)


def language_code(language: str | None) -> str:
    return (language or "en").split("-")[0].lower()


def is_english(language: str | None) -> bool:
    return language_code(language) == "en"


def _letters(text: str) -> list[str]:
    return [character for character in text if character.isalpha()]


def _is_indic(character: str) -> bool:
    point = ord(character)
    return any(low <= point <= high for low, high in _INDIC)


def in_language(text: str, language: str | None) -> bool:
    """Whether `text` is written in the language asked for.

    Languages this cannot check — anything outside `LANGUAGES` — return False, so
    the coded template in that language (or English) answers instead.
    """
    spec = LANGUAGES.get(language_code(language))
    if spec is None:
        return False

    letters = _letters(text)
    if not letters:
        return False

    if spec[1] is None:
        # English: a stray Indic character means the model answered in another
        # language, which is exactly what must not reach the citizen.
        return (
            not any(_is_indic(character) for character in letters)
            and sum(character.isascii() for character in letters) / len(letters) >= 0.95
        )

    low, high = spec[1]
    in_script = sum(low <= ord(character) <= high for character in letters)
    return in_script >= MIN_SCRIPT_LETTERS and in_script / len(letters) >= MIN_SCRIPT_SHARE


def numbers_grounded(text: str, facts: str) -> bool:
    """Every number in `text` also appears in `facts`.

    Rupees are written as ₹6,000 by the models and as 6000 in the data, so the
    separators are dropped before the comparison.
    """
    allowed = set(re.findall(r"\d+", (facts or "").replace(",", "")))
    return all(number in allowed for number in re.findall(r"\d+", (text or "").replace(",", "")))


def _tidy(text: str | None) -> str:
    """One paragraph of plain text, whatever markdown the model wrapped it in."""
    lines = [line.strip(" \t-*•#>") for line in (text or "").strip().splitlines()]
    joined = " ".join(line for line in lines if line)
    return re.sub(r"\s+", " ", re.sub(r"[*_`]", "", joined)).strip()


def usable(text: str, language: str | None, facts: str) -> bool:
    return (
        MIN_CHARS <= len(text) <= MAX_CHARS
        and in_language(text, language)
        and numbers_grounded(text, facts)
    )


def _name(scheme: dict) -> str:
    return str(scheme.get("name_en") or scheme.get("name") or "").strip()


def summary_facts(schemes: list, profile: dict) -> str:
    names = [_name(scheme) for scheme in schemes[:8] if _name(scheme)]
    state = str((profile or {}).get("state") or "").strip() or "India"
    lines = [
        f"State: {state}",
        f"Number of matching schemes: {len(schemes)}",
        f"First scheme to start with: {names[0] if names else ''}",
        f"Scheme names: {'; '.join(names)}",
        "Each card shows the rule that matched and the documents to carry.",
    ]
    return "\n".join(lines)


def answer_facts(schemes: list, profile: dict) -> str:
    profile = profile or {}
    lines = [
        "Citizen: "
        + ", ".join(
            f"{field} {profile.get(field)}"
            for field in ("age", "state", "occupation", "monthly_income")
            if profile.get(field)
        ),
        f"Matching schemes ({len(schemes)}):",
    ]
    for scheme in schemes[:8]:
        name = _name(scheme)
        if not name:
            continue
        row = f"- {name}"
        amount = str(scheme.get("benefit_amount") or "").strip()
        if amount.isdigit():
            row += f" — ₹{amount}"
        description = str(scheme.get("description_en") or scheme.get("description") or "").strip()
        if description:
            row += f" — {description[:160]}"
        documents = [
            str(document).strip()
            for document in (scheme.get("required_documents") or [])[:5]
            if str(document).strip()
        ]
        if documents:
            row += f" (documents: {', '.join(documents)})"
        lines.append(row)
    return "\n".join(lines)


async def write_summary(schemes: list, profile: dict, language: str | None) -> str | None:
    """A model's wording of the opening paragraph, or None to keep the coded one."""
    if not schemes:
        # Nothing matched: the coded sentence already names the one useful next
        # step, and there are no schemes for a model to summarise.
        return None

    spec = LANGUAGES.get(language_code(language))
    if spec is None:
        return None

    facts = summary_facts(schemes, profile)
    answer = await generate_text_async(
        f"Write the opening line in {spec[0]}.\n\nFacts:\n{facts}",
        system=SUMMARY_SYSTEM,
        temperature=0.2,
        max_tokens=_MAX_TOKENS,
    )
    text = _tidy(answer)
    return text if text and usable(text, language, facts) else None


async def write_answer(
    message: str,
    language: str | None,
    schemes: list,
    profile: dict,
) -> str | None:
    """A model's answer to a question no coded intent covers, or None."""
    question = (message or "").strip()
    if not question or not schemes:
        return None

    spec = LANGUAGES.get(language_code(language))
    if spec is None:
        return None

    facts = answer_facts(schemes, profile)
    answer = await generate_text_async(
        f"Answer in {spec[0]}.\n\nFacts:\n{facts}\n\nQuestion: {question}",
        system=ANSWER_SYSTEM,
        temperature=0.3,
        max_tokens=_MAX_TOKENS,
    )
    text = _tidy(answer)
    return text if text and usable(text, language, facts) else None

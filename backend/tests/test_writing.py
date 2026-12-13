import pytest

from src.agent import nodes, understand, writing

SCHEMES = [
    {
        "scheme_id": "kisan",
        "name_en": "PM Kisan Samman Nidhi",
        "description_en": "Income support for landholding farmers.",
        "benefit_amount": "6000",
        "required_documents": ["Aadhaar", "Bank Account"],
    },
    {
        "scheme_id": "mudra",
        "name_en": "Pradhan Mantri Mudra Yojana",
        "description_en": "Loans for small business and self-employment.",
        "benefit_amount": "variable",
        "required_documents": ["Aadhaar"],
    },
]

PROFILE = {
    "age": "18-25",
    "monthly_income": "10000",
    "state": "Bihar",
    "occupation": "farmer",
    "gender": "Female",
    "family_size": 4,
}

HINDI_SUMMARY = (
    "बिहार में आपके जवाबों से 2 योजनाएं मेल खाती हैं। "
    "PM Kisan Samman Nidhi से शुरू करें — कार्ड पर नियम और ज़रूरी दस्तावेज़ दिए हैं।"
)

ENGLISH_SUMMARY = (
    "2 schemes match your answers in Bihar: start with PM Kisan Samman Nidhi. "
    "Each card shows the rule that matched and the documents to carry."
)


def _state(**overrides):
    state = {
        "user_id": "test",
        "language": "hi",
        "profile": dict(PROFILE),
        "message": None,
        "matched_schemes": [dict(scheme) for scheme in SCHEMES],
        "response": {},
    }
    state.update(overrides)
    return state


def test_a_model_answer_in_another_language_is_rejected():
    assert writing.in_language(ENGLISH_SUMMARY, "hi") is False
    assert writing.in_language(HINDI_SUMMARY, "en") is False
    assert writing.in_language(HINDI_SUMMARY, "hi") is True
    assert writing.in_language(ENGLISH_SUMMARY, "en") is True


def test_a_language_this_cannot_verify_keeps_the_coded_text():
    # The API accepts fourteen languages; only five can be checked by script.
    assert writing.in_language("ഒരു പദ്ധതി നിങ്ങളുടെ ഉത്തരങ്ങളുമായി യോജിക്കുന്നു", "ml") is False


def test_numbers_must_come_from_the_facts():
    facts = "Number of matching schemes: 2\n- PM Kisan Samman Nidhi — ₹6000"

    assert writing.numbers_grounded("2 schemes, ₹6,000 for each", facts) is True
    assert writing.numbers_grounded("up to ₹25,000 per year", facts) is False


@pytest.mark.anyio
async def test_a_checked_model_summary_is_used(monkeypatch):
    async def fake_generate(prompt, system=None, temperature=0.2, max_tokens=512):
        assert "Hindi" in prompt
        return f"**{HINDI_SUMMARY}**"

    monkeypatch.setattr(writing, "generate_text_async", fake_generate)

    text = await writing.write_summary(SCHEMES, PROFILE, "hi")

    # Markdown the model added is stripped, the sentence itself is kept.
    assert text == HINDI_SUMMARY


@pytest.mark.anyio
async def test_a_summary_in_the_wrong_language_is_dropped(monkeypatch):
    async def fake_generate(*args, **kwargs):
        return ENGLISH_SUMMARY

    monkeypatch.setattr(writing, "generate_text_async", fake_generate)

    assert await writing.write_summary(SCHEMES, PROFILE, "hi") is None


@pytest.mark.anyio
async def test_an_invented_amount_is_dropped(monkeypatch):
    async def fake_generate(*args, **kwargs):
        return "इन योजनाओं में आपको 25000 रुपये तक मिल सकते हैं और आवेदन ऑफिस में करें।"

    monkeypatch.setattr(writing, "generate_text_async", fake_generate)

    assert await writing.write_summary(SCHEMES, PROFILE, "hi") is None


@pytest.mark.anyio
async def test_no_model_call_without_schemes_or_a_checkable_language(monkeypatch):
    async def fail(*args, **kwargs):
        raise AssertionError("a model was called when it could not help")

    monkeypatch.setattr(writing, "generate_text_async", fail)

    assert await writing.write_summary([], PROFILE, "hi") is None
    assert await writing.write_summary(SCHEMES, PROFILE, "bn") is None
    assert await writing.write_answer("koi madad milegi?", "ml", SCHEMES, PROFILE) is None
    assert await writing.write_answer("   ", "hi", SCHEMES, PROFILE) is None


@pytest.mark.anyio
async def test_a_coded_intent_question_keeps_its_structured_reply(monkeypatch):
    async def fail(*args, **kwargs):
        raise AssertionError("a question with a coded answer was sent to a model")

    monkeypatch.setattr(writing, "generate_text_async", fail)

    state = await nodes.generate_response(_state(message="कौन से दस्तावेज़ चाहिए?"))

    assert state["response"]["reply"]["kind"] == "documents"


@pytest.mark.anyio
async def test_an_uncovered_question_is_answered_by_the_models(monkeypatch):
    asked = []

    async def no_intent(message, language=None):
        return None

    async def spoken(message, language=None, schemes=None, profile=None):
        asked.append((message, language, [scheme["scheme_id"] for scheme in schemes]))
        return HINDI_SUMMARY

    monkeypatch.setattr(understand, "understand_intent", no_intent)
    monkeypatch.setattr(writing, "write_answer", spoken)
    monkeypatch.setattr(
        "src.eligibility.matcher.prioritize_schemes_for_query",
        lambda schemes, *_args: list(reversed(schemes)),
    )

    original_ids = [scheme["scheme_id"] for scheme in _state()["matched_schemes"]]
    state = await nodes.generate_response(
        _state(message="मेरी माँ के इलाज में कोई मदद मिल सकती है क्या?")
    )

    assert asked == [(
        "मेरी माँ के इलाज में कोई मदद मिल सकती है क्या?",
        "hi",
        list(reversed(original_ids)),
    )]
    assert [scheme["scheme_id"] for scheme in state["response"]["schemes"]] == original_ids
    assert state["response"]["reply"] == {"kind": "text", "text": HINDI_SUMMARY}


@pytest.mark.anyio
async def test_an_uncovered_question_keeps_the_coded_help_when_models_are_down(monkeypatch):
    async def no_intent(message, language=None):
        return None

    async def unavailable(*args, **kwargs):
        return None

    monkeypatch.setattr(understand, "understand_intent", no_intent)
    monkeypatch.setattr(writing, "write_answer", unavailable)

    state = await nodes.generate_response(_state(message="मेरी माँ के इलाज में मदद?"))

    assert state["response"]["reply"] == {"kind": "help"}


@pytest.mark.anyio
async def test_the_opening_check_uses_the_model_summary_and_keeps_english(monkeypatch):
    async def fake_summary(schemes, profile, language):
        return HINDI_SUMMARY

    monkeypatch.setattr(writing, "write_summary", fake_summary)

    state = await nodes.generate_response(_state())
    response = state["response"]

    assert response["summary_local"] == HINDI_SUMMARY
    assert response["summary_en"].startswith("2 schemes match your answers in Bihar")


@pytest.mark.anyio
async def test_the_opening_check_falls_back_to_the_coded_summary(monkeypatch):
    async def unavailable(*args, **kwargs):
        return None

    monkeypatch.setattr(writing, "write_summary", unavailable)

    state = await nodes.generate_response(_state())
    response = state["response"]

    assert "2 योजनाएं" in response["summary_local"]
    assert response["summary_local"] != response["summary_en"]


@pytest.mark.anyio
async def test_the_startup_warmup_never_calls_a_model(monkeypatch):
    """A model call at boot would cool Gemini down before the first citizen."""
    from src import main
    from src.eligibility import matcher
    from src.llm import provider

    async def no_firestore():
        return None

    def no_model_request(*args, **kwargs):
        raise AssertionError("the startup warm-up called a model")

    monkeypatch.setattr(main, "init_firestore", no_firestore)
    monkeypatch.setattr(matcher, "match_schemes_for_profile", lambda **_kwargs: [])
    # Every model request goes through this one call, whichever module asks.
    monkeypatch.setattr(provider, "_post_json", no_model_request)

    await main.startup()


@pytest.mark.anyio
async def test_a_follow_up_never_spends_a_call_on_the_summary(monkeypatch):
    async def fail(*args, **kwargs):
        raise AssertionError("a follow-up asked for a summary")

    async def unavailable(*args, **kwargs):
        return None

    monkeypatch.setattr(writing, "write_summary", fail)
    monkeypatch.setattr(writing, "write_answer", unavailable)

    async def no_intent(message, language=None):
        return None

    monkeypatch.setattr(understand, "understand_intent", no_intent)

    state = await nodes.generate_response(_state(message="माँ के इलाज में मदद?"))

    assert state["response"]["reply"] == {"kind": "help"}

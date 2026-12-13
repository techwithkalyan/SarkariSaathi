import pytest
from src.agent.graph import normalize_profile, AgentState
from src.agent.nodes import generate_response

@pytest.mark.anyio
async def test_normalize_profile():
    state = AgentState(
        user_id="123",
        language="en",
        profile={
            "age": "25-35",
            "monthly_income": "10-25k",
            "state": "andhra pradesh",
            "occupation": "farmer",
            "family_size": 4
        },
        message=None,
        matched_schemes=[],
        response={}
    )
    
    new_state = await normalize_profile(state)
    assert new_state["profile"]["state"] == "Andhra Pradesh"
    
@pytest.mark.anyio
async def test_normalize_profile_missing_field():
    state = AgentState(
        user_id="123",
        language="en",
        profile={
            "age": "25-35",
            # missing income
            "state": "andhra pradesh",
            "occupation": "farmer",
            "family_size": 4
        },
        message=None,
        matched_schemes=[],
        response={}
    )
    
    with pytest.raises(ValueError):
        await normalize_profile(state)


@pytest.mark.anyio
async def test_generate_response_includes_almost_eligible_schemes(monkeypatch):
    from src.agent import summary, writing
    from src.eligibility import matcher

    async def no_summary(**_kwargs):
        return None

    candidate = {
        "scheme_id": "sample-1",
        "name": "Sample Scheme",
        "reason": {"rule": "land"},
    }
    monkeypatch.setattr(summary, "build_summary", lambda **_kwargs: {"en": "Summary", "local": "Summary"})
    monkeypatch.setattr(writing, "write_summary", no_summary)
    monkeypatch.setattr(matcher, "near_miss_unlocks", lambda *_args: None)
    monkeypatch.setattr(matcher, "almost_eligible_schemes", lambda *_args: [candidate])

    state = {
        "profile": {},
        "language": "en",
        "message": None,
        "matched_schemes": [],
        "response": {},
    }

    result = await generate_response(state)

    assert result["response"]["almost_eligible"] == [candidate]

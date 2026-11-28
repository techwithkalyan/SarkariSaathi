from typing import TypedDict

class AgentState(TypedDict):
    user_id: str
    language: str
    profile: dict
    message: str | None
    matched_schemes: list
    response: dict

def standardize_state_name(state_name: str) -> str:
    """Basic standardization of state names"""
    return state_name.strip().title()


async def normalize_profile(state: AgentState) -> AgentState:
    """Validate and standardize profile fields"""
    profile = state["profile"]
    
    # Check required fields
    required = ["age", "monthly_income", "state", "occupation", "family_size"]
    for field in required:
        if field not in profile:
            raise ValueError(f"Missing field: {field}")
    
    # Standardize state name (handle typos, case sensitivity)
    state["profile"]["state"] = standardize_state_name(profile["state"])
    
    return state

async def match_schemes(state: AgentState) -> AgentState:
    """Query ChromaDB + apply eligibility rules"""
    from src.eligibility.matcher import match_schemes_for_profile
    
    matched = match_schemes_for_profile(
        profile=state["profile"],
        language=state["language"],
        top_k=20  # Return top 20
    )
    
    state["matched_schemes"] = matched
    return state

async def generate_response(state: AgentState) -> AgentState:
    """Answer in code, from the match set: a fixed summary or a fixed reply.

    Nothing here is model-generated, so an answer cannot come back in a
    language other than the one asked for, and there is no placeholder text to
    fall back to. Follow-up questions become a structured `reply` that the
    frontend writes out with its own dictionaries.
    """
    from src.agent.replies import build_reply, detect_intent
    from src.agent.summary import build_summary
    from src.eligibility.matcher import near_miss_unlocks

    message = (state.get("message") or "").strip()
    summary = build_summary(
        schemes=state["matched_schemes"],
        profile=state["profile"],
        language=state["language"],
    )

    response = {
        "schemes": state["matched_schemes"],
        "total_matched": len(state["matched_schemes"]),
        "summary_en": summary["en"],
        "summary_local": summary.get("local", summary["en"]),
        # The one condition that would add the most schemes, as data: the
        # frontend writes the sentence in the citizen's language.
        "unlock": near_miss_unlocks(state["profile"], state["matched_schemes"]),
    }

    if message:
        response["reply"] = build_reply(detect_intent(message), state["matched_schemes"])

    state["response"] = response
    return state

async def locate_portals(state: AgentState) -> AgentState:
    """Attach the official application portal link for every matched scheme"""
    state_name = state["profile"]["state"]

    from src.eligibility.portals import portal_link

    for scheme in state["response"]["schemes"]:
        scheme["apply_link"] = portal_link(scheme)
        scheme["state_specific"] = state_name

    return state

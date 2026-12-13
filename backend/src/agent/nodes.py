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
    """Apply structured eligibility rules to the complete bundled scheme set."""
    from src.eligibility.matcher import match_schemes_for_profile
    
    matched = match_schemes_for_profile(
        profile=state["profile"],
        language=state["language"],
    )
    
    state["matched_schemes"] = matched
    return state

async def generate_response(state: AgentState) -> AgentState:
    """Answer from the match set, in code, with the models allowed to word two things.

    The opening paragraph and every structured follow-up answer are still built
    in `summary.py` and `replies.py`. Gemini, then Groq, may word the opening
    paragraph and answer a question none of the coded intents covers; the text
    is used only when it passes the checks in `writing.py`, so an outage, a
    wrong language or an invented figure falls back to the coded answer instead
    of breaking the language guarantee.
    """
    from src.agent.replies import build_reply, detect_intent
    from src.agent.summary import build_summary
    from src.agent.understand import understand_intent
    from src.agent.writing import is_english, write_answer, write_summary
    from src.eligibility.matcher import almost_eligible_schemes, near_miss_unlocks

    message = (state.get("message") or "").strip()
    summary = build_summary(
        schemes=state["matched_schemes"],
        profile=state["profile"],
        language=state["language"],
    )

    if not message:
        # Only the opening check shows a summary; a follow-up's answer is the
        # reply below, so no model call is spent on a paragraph nobody reads.
        written = await write_summary(
            schemes=state["matched_schemes"],
            profile=state["profile"],
            language=state["language"],
        )
        if written:
            summary = {
                "en": written if is_english(state["language"]) else summary["en"],
                "local": written,
            }

    response = {
        "schemes": state["matched_schemes"],
        "total_matched": len(state["matched_schemes"]),
        "summary_en": summary["en"],
        "summary_local": summary.get("local", summary["en"]),
        # The one condition that would add the most schemes, as data: the
        # frontend writes the sentence in the citizen's language.
        "unlock": near_miss_unlocks(state["profile"], state["matched_schemes"]),
        "almost_eligible": almost_eligible_schemes(
            state["profile"],
            state["matched_schemes"],
        ),
    }

    if message:
        # Keywords answer the common questions; a question they miss is offered
        # to Gemini, then Groq, which may only name one of the same intents.
        intent = detect_intent(message)
        if intent is None:
            intent = await understand_intent(message, state["language"])
        answer_schemes = state["matched_schemes"]
        if intent is None:
            from src.eligibility.matcher import prioritize_schemes_for_query

            answer_schemes = prioritize_schemes_for_query(
                state["matched_schemes"],
                message,
                state["language"],
            )
        reply = build_reply(intent, state["matched_schemes"])
        if reply.get("kind") == "help":
            # No coded answer covers this question, so the models may answer it
            # themselves; "here is what you can ask" stands when they cannot.
            written = await write_answer(
                message=message,
                language=state["language"],
                schemes=answer_schemes,
                profile=state["profile"],
            )
            if written:
                reply = {"kind": "text", "text": written}
        response["reply"] = reply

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

import re

from src.database.firestore_client import get_scheme_details, is_available, query_schemes
from src.eligibility.rules import (
    age_bounds,
    check_eligibility,
    check_occupation_match,
    check_state_match,
    get_scheme_rules,
    income_cap,
    income_match_score,
    age_match_score,
    load_schemes_data,
    parse_income,
    rejection_reason,
)


def local_scheme_search(query_text: str, top_k: int = 50) -> dict:
    """
    Offline fallback used when Firestore credentials are unavailable (e.g. local dev).
    Ranks the bundled schemes.json by term overlap and returns the Chroma/Firestore shape.
    """
    tokens = {t for t in re.split(r"[^\w]+", query_text.lower()) if len(t) > 2}
    scored = []
    for scheme in load_schemes_data():
        text = " ".join(
            str(scheme.get(field, ""))
            for field in ("name", "description", "benefit_amount", "state_list")
        ).lower()
        score = sum(1 for token in tokens if token in text)
        scored.append((score, scheme.get("scheme_id")))

    scored.sort(key=lambda item: (-item[0], item[1] or ""))
    ids = [scheme_id for _, scheme_id in scored[:top_k] if scheme_id]
    return {"ids": [ids], "documents": [[]], "metadatas": [[]]}

def calculate_match_details(scheme: dict, profile: dict) -> dict:
    """
    Grade how well a scheme fits the profile.

    Returns a weighted score (ordering only) plus a band, which is what the
    card actually shows:
      strong - every condition we can check is fully satisfied
      likely - eligible, but some conditions only partly fit
      check  - eligible on the hard rules, but several conditions don't line up
    """
    income_fit = income_match_score(scheme, profile)
    age_fit = age_match_score(scheme, profile)
    occupation_match = check_occupation_match(scheme, profile)
    state_match = check_state_match(scheme, profile)

    # Income 35 / occupation 25 / state 15 / age 15
    score = (35 * income_fit + 25 * occupation_match + 15 * state_match + 15 * age_fit) / 90

    # A factor scores 0 only when it is out of range, and check_eligibility
    # already removed those schemes, so "fully met" is the only thing to count.
    full_conditions = sum(
        1 for met in (income_fit >= 1.0, age_fit >= 1.0, occupation_match, state_match) if met
    )

    if full_conditions == 4:
        band = "strong"
    elif full_conditions >= 2:
        band = "likely"
    else:
        band = "check"

    return {"score": score, "band": band}

def describe_match_facts(scheme: dict, profile: dict) -> list[dict]:
    """The rule results that put this scheme in the list, as data.

    Only facts the user supplied are recorded, and each one comes from the same
    rules `check_eligibility` already applied — nothing is inferred. The frontend
    turns these into a sentence in the citizen's language; the English strings
    below exist so older clients keep working.
    """
    rules = get_scheme_rules(scheme.get("scheme_id", ""))
    facts: list[dict] = []

    cap = income_cap(rules)
    income = parse_income(profile.get("monthly_income"))
    if cap is None:
        facts.append({"rule": "income_none"})
    elif income is not None:
        facts.append({"rule": "income_under", "income": income, "cap": cap})

    age_min = rules.get("age_min")
    age_max = rules.get("age_max")
    band = profile.get("age")
    if age_min is not None and age_max is not None:
        facts.append({"rule": "age_between", "band": band, "min": age_min, "max": age_max})
    elif age_min is not None:
        facts.append({"rule": "age_min", "band": band, "min": age_min})
    elif age_max is not None:
        facts.append({"rule": "age_max", "band": band, "max": age_max})
    else:
        facts.append({"rule": "age_none"})

    occupations = rules.get("occupations") or ["all"]
    if "all" in occupations:
        facts.append({"rule": "occupation_all"})
    else:
        facts.append({"rule": "occupation_covered", "occupation": profile.get("occupation")})

    states = rules.get("states") or scheme.get("state_list") or ["all"]
    if "all" in states:
        facts.append({"rule": "state_all", "state": profile.get("state")})
    else:
        facts.append({"rule": "state_scheme", "state": states[0]})

    if rules.get("has_land"):
        facts.append({"rule": "land"})

    genders = rules.get("gender") or []
    if genders:
        facts.append({"rule": "gender", "genders": genders})

    return facts


_ENGLISH_REASONS = {
    "income_none": lambda fact: "no income ceiling",
    "income_under": lambda fact: (
        f"income ₹{fact['income']:,.0f}/month is under ₹{fact['cap']:,.0f}"
    ),
    "age_none": lambda fact: "no age limit",
    "age_between": lambda fact: f"age group {fact['band']} fits {fact['min']}-{fact['max']}",
    "age_min": lambda fact: f"age group {fact['band']} is {fact['min']}+",
    "age_max": lambda fact: f"age group {fact['band']} is under {fact['max']}",
    "occupation_all": lambda fact: "open to every occupation",
    "occupation_covered": lambda fact: f"{fact['occupation']} is a covered occupation",
    "state_all": lambda fact: f"central scheme, available in {fact['state']}",
    "state_scheme": lambda fact: f"state scheme for {fact['state']}",
    "land": lambda fact: "land ownership requirement met",
    "gender": lambda fact: "open to " + "/".join(fact["genders"]),
}


def describe_match(scheme: dict, profile: dict) -> list[str]:
    """English rendering of `describe_match_facts`, for older clients."""
    return [
        _ENGLISH_REASONS[fact["rule"]](fact)
        for fact in describe_match_facts(scheme, profile)
        if fact["rule"] in _ENGLISH_REASONS
    ]

# When two groups of near misses are the same size, lead with the condition a
# citizen can actually do something about.
UNLOCK_PRIORITY = ("income", "land", "state", "age", "gender", "disability")


def near_miss_unlocks(profile: dict, matched_schemes: list) -> dict | None:
    """The single condition that would add the most schemes to this match set.

    Every bundled scheme that is not already shown is re-run through the same
    rules that hid it, and the one rejection it hit is grouped. Groups merge only
    when the required condition is identical, so a count can never bundle one
    income ceiling together with a different one.
    """
    matched_ids = {
        scheme.get("scheme_id") or scheme.get("id") for scheme in matched_schemes
    }

    groups: dict[tuple, dict] = {}
    for scheme in load_schemes_data():
        scheme_id = scheme.get("scheme_id")
        if not scheme_id or scheme_id in matched_ids:
            continue

        reason = rejection_reason(scheme, profile)
        if not reason:
            continue

        key = (reason["rule"],) + tuple(
            sorted((name, str(value)) for name, value in reason.items() if name != "rule")
        )
        group = groups.get(key)
        if group is None:
            group = groups[key] = {"rule": reason["rule"], "count": 0}
            group.update({name: value for name, value in reason.items() if name != "rule"})
        group["count"] += 1

    if not groups:
        return None

    return sorted(
        groups.values(),
        key=lambda group: (-group["count"], UNLOCK_PRIORITY.index(group["rule"])),
    )[0]


def match_schemes_for_profile(profile: dict, language: str, top_k: int = 20):
    """
    Two-stage matching:
    1. Semantic search (broad)
    2. Rule-based filtering (strict)
    """
    
    # Stage 1: Semantic search (Firestore), with a local schemes.json fallback
    query = f"{profile.get('occupation')} {profile.get('state')} {profile.get('age')}"
    if not is_available():
        # Credentials were checked and are missing; skip the SDK import and the
        # probe entirely so a check answers from the bundled dataset at once.
        semantic_results = local_scheme_search(query, top_k=50)
    else:
        try:
            semantic_results = query_schemes(query, language, top_k=50)
        except Exception as e:  # noqa: BLE001 - unreachable Firestore must not break chat
            print(f"[matcher] vector search unavailable ({e}); falling back to local schemes.json")
            semantic_results = local_scheme_search(query, top_k=50)
    
    if not semantic_results or not semantic_results['ids'] or len(semantic_results['ids'][0]) == 0:
        return []
        
    # Stage 2: Rule-based filtering
    matched = []
    for scheme_id in semantic_results['ids'][0]:
        if check_eligibility(scheme_id, profile):
            # Fetch full scheme details
            scheme_data = get_scheme_details(scheme_id, language)
            
            if scheme_data:
                # Weighted score for ordering, band for what the user is told
                details = calculate_match_details(scheme_data, profile)
                scheme_data['eligibility_match_score'] = details["score"]
                scheme_data['match_band'] = details["band"]
                scheme_data['match_facts'] = describe_match_facts(scheme_data, profile)
                scheme_data['match_reasons'] = describe_match(scheme_data, profile)
                
                matched.append(scheme_data)
    
    # Sort by match score (descending)
    matched = sorted(matched, key=lambda x: x['eligibility_match_score'], reverse=True)
    
    return matched[:top_k]

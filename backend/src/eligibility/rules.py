import json
import os
import re
from collections.abc import Iterator

# Schemes store income ceilings as the buckets the wizard collects.
# "50k+" is open-ended, so it imposes no ceiling.
INCOME_BUCKET_CAPS = {
    "0-10k": 10000.0,
    "10-25k": 25000.0,
    "25-50k": 50000.0,
    "50k+": None,
}

# Wizard age groups -> (youngest, oldest) someone in that group can be.
# Buckets are ranges, not numbers, so a rule is only enforced as a hard cutoff
# when the whole bucket sits outside it; a partial overlap is a score penalty.
AGE_BUCKETS = {
    "0-5": (0, 5),
    "6-12": (6, 12),
    "13-17": (13, 17),
    "18-25": (18, 25),
    "25-35": (25, 35),
    "35-50": (35, 50),
    "50-60": (50, 60),
    "60+": (60, 120),
}


# One check matches ~20 schemes and reads their rules several times each, so
# the bundled dataset is parsed once per file version instead of per lookup.
_SCHEMES_CACHE = {"mtime": None, "data": [], "by_id": {}}


def load_schemes_data():
    schemes_path = os.path.join(os.path.dirname(__file__), '..', 'database', 'schemes.json')
    try:
        mtime = os.path.getmtime(schemes_path)
    except OSError:
        return []

    if _SCHEMES_CACHE["mtime"] == mtime:
        return _SCHEMES_CACHE["data"]

    with open(schemes_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    _SCHEMES_CACHE["mtime"] = mtime
    _SCHEMES_CACHE["data"] = data
    by_id = {}
    for scheme in data:
        scheme_id = scheme.get("scheme_id")
        if scheme_id:
            by_id.setdefault(scheme_id, scheme)
    _SCHEMES_CACHE["by_id"] = by_id
    return data

def get_raw_scheme(scheme_id: str) -> dict:
    schemes = load_schemes_data()
    if schemes is _SCHEMES_CACHE["data"]:
        return _SCHEMES_CACHE["by_id"].get(scheme_id, {})
    for s in schemes:
        if s.get("scheme_id") == scheme_id:
            return s
    return {}

def get_scheme_rules(scheme_id: str) -> dict:
    return get_raw_scheme(scheme_id).get("eligibility_rules", {})

def parse_income(value) -> float | None:
    """Turn whatever the form/API sends into a monthly rupee amount."""
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        return float(value)

    text = str(value).lower().replace(",", "").replace("₹", "").strip()
    match = re.search(r"(\d+(?:\.\d+)?)\s*(k|lakh|lac|crore|cr)?", text)
    if not match:
        return None

    amount = float(match.group(1))
    unit = match.group(2)
    if unit == "k":
        amount *= 1000
    elif unit in ("lakh", "lac"):
        amount *= 100000
    elif unit in ("crore", "cr"):
        amount *= 10000000
    return amount

def income_cap(rules: dict) -> float | None:
    """Monthly income ceiling for a scheme, or None when it has no ceiling."""
    raw = rules.get("income_max")
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return float(raw)

    key = str(raw).lower().replace(" ", "")
    if key in INCOME_BUCKET_CAPS:
        return INCOME_BUCKET_CAPS[key]
    if key in ("all", "any", "none", ""):
        return None
    return parse_income(raw)

def age_bounds(profile: dict) -> tuple[int, int] | None:
    """(youngest, oldest) the profile's age group can represent."""
    raw = profile.get("age")
    if isinstance(raw, (int, float)):
        return (int(raw), int(raw))

    key = str(raw or "").strip()
    if key in AGE_BUCKETS:
        return AGE_BUCKETS[key]

    numbers = re.findall(r"\d+", key)
    if len(numbers) == 2:
        return (int(numbers[0]), int(numbers[1]))
    if len(numbers) == 1 and key.endswith("+"):
        return (int(numbers[0]), 120)
    return None

def _rejection_reason_candidates(scheme: dict, profile: dict) -> Iterator[dict]:
    """Yield failed recorded rules in the same order used by eligibility checks."""
    rules = scheme.get("eligibility_rules", {}) or {}
    if not rules:
        return  # no written rules, everyone is eligible

    if rules.get("has_land") and not profile.get("has_land"):
        yield {"rule": "land"}

    if rules.get("is_disabled") and not profile.get("is_disabled"):
        yield {"rule": "disability"}

    # State-reserved scheme: only offered to residents of the listed states.
    # Official English state names are kept as published; only the comparison
    # is case-insensitive.
    raw_states = rules.get("states") or scheme.get("state_list") or ["all"]
    scheme_states = [str(s).strip().lower() for s in raw_states]
    user_state = (profile.get("state") or "").strip().lower()
    if "all" not in scheme_states and user_state and user_state not in scheme_states:
        yield {
            "rule": "state",
            "states": [str(s) for s in raw_states if str(s).lower() != "all"],
        }

    # Gender-reserved scheme (maternity, girl-child, women-headed households).
    raw_genders = rules.get("gender") or []
    scheme_genders = [str(g).strip().lower() for g in raw_genders]
    user_gender = (profile.get("gender") or "").strip().lower()
    if scheme_genders and user_gender and user_gender not in scheme_genders:
        yield {
            "rule": "gender",
            "genders": [str(g).capitalize() for g in raw_genders],
        }

    # Income ceiling: a household above the cap for a below-poverty-line scheme
    # must not see that scheme at all.
    cap = income_cap(rules)
    income = parse_income(profile.get("monthly_income"))
    if cap is not None and income is not None and income > cap:
        yield {"rule": "income", "cap": cap}

    # Statutory age window: only drop when the whole age group is outside it.
    # A group that straddles the limit (e.g. 35-50 vs a 40 ceiling) is kept and
    # loses points instead, because the person may still fall inside the window.
    bounds = age_bounds(profile)
    if bounds:
        youngest, oldest = bounds
        age_min = rules.get("age_min")
        age_max = rules.get("age_max")
        if age_min is not None and oldest < age_min:
            yield {"rule": "age", "min": age_min, "max": age_max}
        elif age_max is not None and youngest > age_max:
            yield {"rule": "age", "min": age_min, "max": age_max}


def rejection_reasons(scheme: dict, profile: dict) -> list[dict]:
    """Return every recorded hard rule this profile fails for the scheme."""
    return list(_rejection_reason_candidates(scheme, profile))


def rejection_reason(scheme: dict, profile: dict) -> dict | None:
    """The first rejecting rule, preserving the matcher's established order."""
    return next(_rejection_reason_candidates(scheme, profile), None)


def check_eligibility(scheme_id: str, profile: dict) -> bool:
    """Strict eligibility check. If False, scheme is dropped completely."""
    scheme = get_raw_scheme(scheme_id)
    if not scheme:
        return False
    return rejection_reason(scheme, profile) is None


def income_match_score(scheme: dict, profile: dict) -> float:
    """0..1 fit against the scheme's income ceiling (1.0 when it has none)."""
    rules = get_scheme_rules(scheme.get("scheme_id", ""))
    cap = income_cap(rules)
    income = parse_income(profile.get("monthly_income"))
    if cap is None or income is None:
        return 1.0
    if income <= cap * 0.75:
        return 1.0
    if income <= cap:
        return 0.7  # qualifies, but sits right at the ceiling
    return 0.0

def age_match_score(scheme: dict, profile: dict) -> float:
    """0..1 fit against the scheme's age window (1.0 when it has none)."""
    rules = get_scheme_rules(scheme.get("scheme_id", ""))
    age_min = rules.get("age_min")
    age_max = rules.get("age_max")
    bounds = age_bounds(profile)
    if bounds is None or (age_min is None and age_max is None):
        return 1.0

    youngest, oldest = bounds
    if age_min is not None and oldest < age_min:
        return 0.0
    if age_max is not None and youngest > age_max:
        return 0.0
    if (age_min is not None and youngest < age_min) or (age_max is not None and oldest > age_max):
        return 0.5  # group straddles the limit
    return 1.0

def check_occupation_match(scheme: dict, profile: dict) -> bool:
    """Soft check for occupation points"""
    raw_scheme = get_raw_scheme(scheme.get("scheme_id", ""))
    rules = raw_scheme.get("eligibility_rules", {})
    occupations = rules.get("occupations", ["all"])
    
    if "all" in occupations:
        return True
        
    return profile.get("occupation", "").lower() in [o.lower() for o in occupations]

def check_state_match(scheme: dict, profile: dict) -> bool:
    """Soft check for state points"""
    raw_scheme = get_raw_scheme(scheme.get("scheme_id", ""))
    states = raw_scheme.get("state_list", ["all"])
    
    if "all" in states:
        return True
        
    return profile.get("state", "").lower() in [s.lower() for s in states]
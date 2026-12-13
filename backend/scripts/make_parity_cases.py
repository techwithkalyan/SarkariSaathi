"""Regenerate the shared offline-parity fixture from the Python engine.

Run from `backend/` with the backend virtualenv:

    venv/Scripts/python.exe scripts/make_parity_cases.py

The file it writes is committed and read by both `backend/tests/test_parity.py`
and `frontend/src/lib/matcher.test.js`, so the browser copy of the rules can
never quietly disagree with the server's.
"""
import json
import os
import sys

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.path.dirname(BACKEND)
sys.path.insert(0, BACKEND)

from src.eligibility import matcher  # noqa: E402

# The cases describe the bundled-dataset path, the same one the browser takes.
matcher.is_available = lambda: False

from src.eligibility.matcher import (  # noqa: E402
    almost_eligible_schemes,
    match_schemes_for_profile,
    near_miss_unlocks,
)

PROFILES = [
    {
        "age": "18-25", "monthly_income": "60000", "state": "Telangana",
        "occupation": "farmer", "gender": "Female", "family_size": 4,
        "has_land": True, "land_size_acres": 2,
    },
    {
        "age": "25-35", "monthly_income": "8000", "state": "Bihar",
        "occupation": "laborer", "gender": "Male", "family_size": 5,
        "has_land": False, "land_size_acres": 0,
    },
    {
        "age": "35-50", "monthly_income": "15000", "state": "Tamil Nadu",
        "occupation": "vendor", "gender": "Female", "family_size": 3,
        "has_land": False, "land_size_acres": 0,
    },
    {
        "age": "60+", "monthly_income": "20000", "state": "Karnataka",
        "occupation": "farmer", "gender": "Male", "family_size": 2,
        "has_land": True, "land_size_acres": 1.5,
    },
    {
        "age": "25-35", "monthly_income": "30000", "state": "Maharashtra",
        "occupation": "student", "gender": "Male", "family_size": 4,
        "has_land": False, "land_size_acres": 0,
    },
    {
        "age": "35-50", "monthly_income": "50000", "state": "Uttar Pradesh",
        "occupation": "unorganized sector", "gender": "Female", "family_size": 6,
        "has_land": False, "land_size_acres": 0,
    },
    {
        "age": "18-25", "monthly_income": "12000", "state": "Andhra Pradesh",
        "occupation": "farmer", "gender": "Male", "family_size": 4,
        "has_land": True, "land_size_acres": 3,
    },
    {
        "age": "50-60", "monthly_income": "100000", "state": "West Bengal",
        "occupation": "vendor", "gender": "Other", "family_size": 2,
        "has_land": False, "land_size_acres": 0,
    },
    {
        "age": "25-35", "monthly_income": "5000", "state": "Kerala",
        "occupation": "laborer", "gender": "Male", "family_size": 3,
        "has_land": False, "land_size_acres": 0, "is_disabled": True,
    },
    {
        "age": "25-35", "monthly_income": "5000", "state": "Bihar",
        "occupation": "student", "family_size": 1,
        "has_land": False, "land_size_acres": 0,
    },
]


def build_cases():
    cases = []
    for profile in PROFILES:
        matched = match_schemes_for_profile(profile, "en")
        cases.append({
            "profile": profile,
            "schemes": [
                {"id": scheme["scheme_id"], "band": scheme["match_band"]}
                for scheme in matched
            ],
            "unlock": near_miss_unlocks(profile, matched),
            "almost_eligible": almost_eligible_schemes(profile, matched),
        })
    return cases


def main():
    cases = build_cases()
    target_dir = os.path.join(REPO, "shared", "offline-parity")
    os.makedirs(target_dir, exist_ok=True)
    target = os.path.join(target_dir, "cases.json")
    with open(target, "w", encoding="utf-8") as handle:
        json.dump(cases, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    for case in cases:
        print(
            case["profile"]["state"],
            case["profile"]["occupation"],
            "->",
            len(case["schemes"]),
            "schemes; unlock:",
            (case["unlock"] or {}).get("rule"),
            (case["unlock"] or {}).get("count"),
        )
    print("wrote", target)


if __name__ == "__main__":
    main()

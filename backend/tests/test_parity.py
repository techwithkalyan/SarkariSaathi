"""The shared offline-parity fixture, checked from the Python side.

`shared/offline-parity/cases.json` records the match set the Python rules
engine produces for a fixed set of profiles. The browser's ported matcher is
tested against the same file in `frontend/src/lib/matcher.test.js`. If a rule
changes in one language only, one of the two test runs fails — which is the
whole point of shipping the matcher twice.
"""
import json
from pathlib import Path

import pytest

from src.eligibility import matcher

CASES_PATH = Path(__file__).resolve().parents[2] / "shared" / "offline-parity" / "cases.json"


def _load_cases():
    return json.loads(CASES_PATH.read_text(encoding="utf-8"))


def _case_id(case):
    profile = case["profile"]
    return f"{profile['state']}-{profile['occupation']}".replace(" ", "-")


@pytest.fixture(autouse=True)
def bundled_dataset_only(monkeypatch):
    """The fixture describes the bundled-dataset path the browser also takes."""
    monkeypatch.setattr(matcher, "is_available", lambda: False)


@pytest.mark.parametrize("case", _load_cases(), ids=_case_id)
def test_python_matches_the_shared_offline_fixture(case):
    matched = matcher.match_schemes_for_profile(case["profile"], "en")

    assert [
        {"id": scheme["scheme_id"], "band": scheme["match_band"]} for scheme in matched
    ] == case["schemes"]
    assert matcher.near_miss_unlocks(case["profile"], matched) == case["unlock"]
    assert matcher.almost_eligible_schemes(case["profile"], matched) == case["almost_eligible"]


def test_fixture_exercises_several_unlock_rules():
    """A fixture whose near misses all look alike would not catch drift."""
    rules = {
        (case["unlock"] or {}).get("rule")
        for case in _load_cases()
        if case["unlock"]
    }
    assert len(rules) >= 3, rules

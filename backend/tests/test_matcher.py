from src.eligibility.rules import age_bounds, check_eligibility, rejection_reason, rejection_reasons
from src.eligibility.matcher import (
    almost_eligible_schemes,
    calculate_match_details,
    describe_match,
    describe_match_facts,
    match_schemes_for_profile,
    near_miss_unlocks,
    prioritize_schemes_for_query,
)

def test_check_eligibility(monkeypatch):
    # Mock get_raw_scheme
    def mock_get_raw_scheme(scheme_id):
        return {
            "scheme_id": "test-1",
            "eligibility_rules": {
                "has_land": True,
                "is_disabled": False
            }
        }
    
    monkeypatch.setattr("src.eligibility.rules.get_raw_scheme", mock_get_raw_scheme)
    
    # Should pass
    assert check_eligibility("test-1", {"has_land": True, "is_disabled": False}) == True
    
    # Should fail because they don't have land
    assert check_eligibility("test-1", {"has_land": False, "is_disabled": False}) == False


def test_minor_age_bands_support_child_scheme_matching():
    scheme_id = "kanyashree-008"
    eligible_child = {
        "age": "13-17",
        "monthly_income": "5000",
        "state": "West Bengal",
        "occupation": "student",
        "gender": "Female",
    }

    assert age_bounds(eligible_child) == (13, 17)
    assert check_eligibility(scheme_id, eligible_child)
    assert not check_eligibility(scheme_id, {**eligible_child, "age": "6-12"})


def test_match_facts_are_structured(monkeypatch):
    monkeypatch.setattr(
        "src.eligibility.matcher.get_scheme_rules",
        lambda _scheme_id: {
            "income_max": "10-25k",
            "age_min": 18,
            "occupations": ["farmer"],
            "states": ["all"],
        },
    )
    profile = {
        "age": "18-25",
        "monthly_income": "8000",
        "occupation": "farmer",
        "state": "Bihar",
    }

    facts = describe_match_facts({"scheme_id": "test-1", "state_list": ["all"]}, profile)

    assert {"rule": "income_under", "income": 8000.0, "cap": 25000.0} in facts
    assert {"rule": "occupation_covered", "occupation": "farmer"} in facts
    assert {"rule": "state_all", "state": "Bihar"} in facts
    assert {"rule": "age_min", "band": "18-25", "min": 18} in facts


def test_match_reasons_stay_english(monkeypatch):
    monkeypatch.setattr(
        "src.eligibility.matcher.get_scheme_rules",
        lambda _scheme_id: {"income_max": "10-25k", "occupations": ["all"]},
    )

    reasons = describe_match(
        {"scheme_id": "test-1", "state_list": ["all"]},
        {"age": "18-25", "monthly_income": "8000", "occupation": "farmer", "state": "Bihar"},
    )

    assert "income ₹8,000/month is under ₹25,000" in reasons
    assert "open to every occupation" in reasons
    assert "central scheme, available in Bihar" in reasons


def test_missing_gender_is_unverified_and_does_not_get_a_strong_match(monkeypatch):
    monkeypatch.setattr(
        "src.eligibility.matcher.get_scheme_rules",
        lambda _scheme_id: {"gender": ["female"]},
    )
    monkeypatch.setattr("src.eligibility.matcher.income_match_score", lambda *_: 1.0)
    monkeypatch.setattr("src.eligibility.matcher.age_match_score", lambda *_: 1.0)
    monkeypatch.setattr("src.eligibility.matcher.check_occupation_match", lambda *_: True)
    monkeypatch.setattr("src.eligibility.matcher.check_state_match", lambda *_: True)
    scheme = {"scheme_id": "test-1"}

    facts = describe_match_facts(scheme, {})
    details = calculate_match_details(scheme, {})

    assert {"rule": "gender_unverified"} in facts
    assert not any(fact["rule"] == "gender" for fact in facts)
    assert details == {"score": 0.9, "band": "likely"}
    assert calculate_match_details(scheme, {"gender": "female"}) == {"score": 1.0, "band": "strong"}


def test_rejection_reason_names_the_single_blocking_rule():
    scheme = {"scheme_id": "t", "eligibility_rules": {"income_max": "10-25k"}}

    assert rejection_reason(scheme, {"monthly_income": 30000}) == {"rule": "income", "cap": 25000.0}
    assert rejection_reason(scheme, {"monthly_income": 8000}) is None


def test_rejection_reason_keeps_official_state_names():
    scheme = {"scheme_id": "t", "eligibility_rules": {"states": ["Telangana"]}}

    assert rejection_reason(scheme, {"state": "Bihar"}) == {"rule": "state", "states": ["Telangana"]}


def test_rejection_reasons_reports_every_known_failed_rule():
    scheme = {
        "scheme_id": "t",
        "eligibility_rules": {
            "has_land": True,
            "is_disabled": True,
            "states": ["Karnataka"],
            "gender": ["female"],
            "income_max": "10-25k",
            "age_min": 18,
            "age_max": 50,
        },
    }

    assert rejection_reasons(scheme, {
        "has_land": False,
        "is_disabled": False,
        "state": "Bihar",
        "gender": "Male",
        "monthly_income": 40000,
        "age": "60+",
    }) == [
        {"rule": "land"},
        {"rule": "disability"},
        {"rule": "state", "states": ["Karnataka"]},
        {"rule": "gender", "genders": ["Female"]},
        {"rule": "income", "cap": 25000.0},
        {"rule": "age", "min": 18, "max": 50},
    ]


def test_almost_eligible_lists_only_schemes_with_one_failed_rule():
    schemes = [
        {
            "scheme_id": "income-only",
            "name": "Income scheme",
            "eligibility_rules": {"income_max": "10-25k"},
        },
        {
            "scheme_id": "two-rules",
            "name": "Two rules",
            "eligibility_rules": {"has_land": True, "income_max": "10-25k"},
        },
        {
            "scheme_id": "land-only",
            "name": "Land scheme",
            "eligibility_rules": {"has_land": True},
        },
        {
            "scheme_id": "already-matched",
            "name": "Shown scheme",
            "eligibility_rules": {"income_max": "10-25k"},
        },
    ]

    results = almost_eligible_schemes(
        {"monthly_income": 40000, "has_land": False},
        [{"scheme_id": "already-matched"}],
        schemes,
    )

    assert results == [
        {"scheme_id": "income-only", "name": "Income scheme", "reason": {"rule": "income", "cap": 25000.0}},
        {"scheme_id": "land-only", "name": "Land scheme", "reason": {"rule": "land"}},
    ]


def test_near_miss_leads_with_the_biggest_identical_condition(monkeypatch):
    schemes = [
        {"scheme_id": "a", "eligibility_rules": {"income_max": "10-25k"}},
        {"scheme_id": "b", "eligibility_rules": {"income_max": "10-25k"}},
        {"scheme_id": "c", "eligibility_rules": {"gender": ["female"]}},
        {"scheme_id": "shown", "eligibility_rules": {}},
    ]
    monkeypatch.setattr("src.eligibility.matcher.load_schemes_data", lambda: schemes)

    unlock = near_miss_unlocks(
        {"monthly_income": 40000, "gender": "Male", "state": "Bihar"},
        [{"scheme_id": "shown"}],
    )

    assert unlock == {"rule": "income", "count": 2, "cap": 25000.0}


def test_near_miss_is_none_when_every_scheme_is_already_shown(monkeypatch):
    monkeypatch.setattr(
        "src.eligibility.matcher.load_schemes_data",
        lambda: [{"scheme_id": "a", "eligibility_rules": {}}],
    )

    assert near_miss_unlocks({}, [{"scheme_id": "a"}]) is None


def test_profile_matching_scans_every_scheme_without_vector_search(monkeypatch):
    schemes = [
        {
            "scheme_id": f"central-{index}",
            "name": f"Central scheme {index}",
            "state_list": ["all"],
            "eligibility_rules": {},
        }
        for index in range(25)
    ] + [
        {
            "scheme_id": "state-match",
            "name": "Bihar scheme",
            "state_list": ["Bihar"],
            "eligibility_rules": {"states": ["Bihar"]},
        },
        {
            "scheme_id": "other-state",
            "name": "Tamil Nadu scheme",
            "state_list": ["Tamil Nadu"],
            "eligibility_rules": {"states": ["Tamil Nadu"]},
        },
        {
            "scheme_id": "land-required",
            "name": "Land scheme",
            "state_list": ["all"],
            "eligibility_rules": {"has_land": True},
        },
    ]
    monkeypatch.setattr("src.eligibility.matcher.load_schemes_data", lambda: schemes)
    monkeypatch.setattr("src.eligibility.rules.load_schemes_data", lambda: schemes)

    def details(scheme_id, _language, scheme_data=None):
        return {
            **scheme_data,
            "name_en": scheme_data["name"],
            "description_en": "",
            "scheme_id": scheme_id,
        }

    def fail_vector(*_args, **_kwargs):
        raise AssertionError("profile matching must not use vector search")

    monkeypatch.setattr("src.eligibility.matcher.get_scheme_details", details)
    monkeypatch.setattr("src.eligibility.matcher.query_schemes", fail_vector)

    matched = match_schemes_for_profile(
        {
            "age": "25-35",
            "monthly_income": "10000",
            "state": "Bihar",
            "occupation": "farmer",
            "gender": "Male",
            "has_land": False,
        },
        "en",
    )

    matched_ids = {scheme["scheme_id"] for scheme in matched}
    assert len(matched) == 26
    assert "state-match" in matched_ids
    assert "other-state" not in matched_ids
    assert "land-required" not in matched_ids


def test_free_text_ranking_keeps_every_eligible_scheme(monkeypatch):
    monkeypatch.setattr("src.eligibility.matcher.is_available", lambda: True)
    monkeypatch.setattr(
        "src.eligibility.matcher.query_schemes",
        lambda *_args, **_kwargs: {"ids": [["relevant", "not-eligible"]]},
    )
    schemes = [
        {"scheme_id": "other"},
        {"scheme_id": "relevant"},
    ]

    ranked = prioritize_schemes_for_query(schemes, "daughter education help", "en")

    assert [scheme["scheme_id"] for scheme in ranked] == ["relevant", "other"]
    assert len(ranked) == len(schemes)

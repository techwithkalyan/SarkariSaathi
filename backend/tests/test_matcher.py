from src.eligibility.rules import check_eligibility, rejection_reason
from src.eligibility.matcher import describe_match, describe_match_facts, near_miss_unlocks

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


def test_rejection_reason_names_the_single_blocking_rule():
    scheme = {"scheme_id": "t", "eligibility_rules": {"income_max": "10-25k"}}

    assert rejection_reason(scheme, {"monthly_income": 30000}) == {"rule": "income", "cap": 25000.0}
    assert rejection_reason(scheme, {"monthly_income": 8000}) is None


def test_rejection_reason_keeps_official_state_names():
    scheme = {"scheme_id": "t", "eligibility_rules": {"states": ["Telangana"]}}

    assert rejection_reason(scheme, {"state": "Bihar"}) == {"rule": "state", "states": ["Telangana"]}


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

from src.eligibility.rules import check_eligibility
from src.eligibility.matcher import describe_match, describe_match_facts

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

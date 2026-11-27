from src.agent.summary import build_summary

SCHEME = {"name_en": "PM Kisan Samman Nidhi"}


def test_summary_is_localized_and_counts_real_schemes():
    out = build_summary([SCHEME, SCHEME, SCHEME], {"state": "Bihar"}, "hi")

    assert "3" in out["local"]
    # State names stay in their official English form, as on the cards.
    assert "Bihar" in out["local"]
    assert "PM Kisan Samman Nidhi" in out["local"]
    assert out["en"].startswith("3 schemes match")


def test_summary_keeps_english_copy_for_english():
    out = build_summary([SCHEME], {"state": "Kerala"}, "en")

    assert out["local"] == out["en"]
    assert out["en"].startswith("1 scheme matches")


def test_unknown_language_falls_back_to_english():
    out = build_summary([SCHEME], {"state": "Kerala"}, "ml")

    assert out["local"] == out["en"]


def test_empty_match_set_points_somewhere_useful():
    for language in ("en", "hi", "te", "ta", "kn"):
        out = build_summary([], {"state": "Kerala"}, language)
        assert "myScheme.gov.in" in out["local"]

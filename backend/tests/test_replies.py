from src.agent.replies import build_reply, detect_intent

SCHEMES = [
    {
        "scheme_id": "kisan",
        "name_en": "PM Kisan Samman Nidhi",
        "description_en": "Income support for landholding farmers.",
        "benefit_amount": "6000",
        "required_documents": ["Aadhaar", "Bank Account"],
        "steps_to_apply": [{"step": 1, "action_en": "Register", "link": "https://pmkisan.gov.in"}],
    },
    {
        "scheme_id": "mudra",
        "name_en": "Pradhan Mantri Mudra Yojana",
        "description_en": "Loans for small business and self-employment.",
        "benefit_amount": "variable",
        "required_documents": ["Aadhaar", "Business Proof"],
        "steps_to_apply": [],
    },
]


def test_english_suggestions_map_to_intents():
    assert detect_intent("How do I apply for the matched schemes?") == "apply"
    assert detect_intent("What documents are required?") == "documents"
    assert detect_intent("Show me farming and agricultural subsidies") == "farming"
    assert detect_intent("Are there schemes for business or self-employment?") == "business"


def test_questions_are_understood_in_each_language():
    assert detect_intent("कौन से दस्तावेज़ चाहिए?") == "documents"
    assert detect_intent("आवेदन कैसे करें?") == "apply"
    assert detect_intent("దరఖాస్తు ఎలా చేయాలి?") == "apply"
    assert detect_intent("என்ன ஆவணங்கள் தேவை?") == "documents"
    assert detect_intent("ಯಾವ ದಾಖಲೆಗಳು ಬೇಕು?") == "documents"


def test_telugu_proof_word_means_documents_not_eligibility():
    # ప్రమాణం is "proof"; it used to also score as an eligibility question.
    assert detect_intent("ప్రమాణ పత్రాలు కావాలి") == "documents"


def test_bare_how_does_not_become_an_apply_question():
    assert detect_intent("How do I know if I qualify?") == "eligibility"
    assert detect_intent("ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ") is None


def test_unknown_question_falls_back_to_what_can_be_asked():
    assert detect_intent("is it raining today") is None
    assert build_reply(None, SCHEMES) == {"kind": "help"}


def test_documents_reply_groups_and_orders_by_coverage():
    reply = build_reply("documents", SCHEMES)

    assert reply["kind"] == "documents"
    assert reply["documents"][0] == {
        "name": "Aadhaar",
        "schemes": ["PM Kisan Samman Nidhi", "Pradhan Mantri Mudra Yojana"],
    }
    assert {doc["name"] for doc in reply["documents"]} == {"Aadhaar", "Bank Account", "Business Proof"}


def test_apply_reply_lists_names_with_portals_first():
    reply = build_reply("apply", SCHEMES)

    # Schemes with a real portal are listed first; the count covers the list.
    assert reply == {
        "kind": "apply",
        "names": ["PM Kisan Samman Nidhi", "Pradhan Mantri Mudra Yojana"],
        "with_link": 1,
    }


def test_apply_reply_without_any_portal_counts_zero():
    no_portals = [{**scheme, "steps_to_apply": []} for scheme in SCHEMES]

    assert build_reply("apply", no_portals)["with_link"] == 0


def test_category_reply_filters_the_match_set():
    farming = build_reply("farming", SCHEMES)
    business = build_reply("business", SCHEMES)

    assert farming["schemes"] == ["PM Kisan Samman Nidhi"]
    assert business["schemes"] == ["Pradhan Mantri Mudra Yojana"]


def test_benefits_reply_separates_fixed_amounts_from_wording():
    reply = build_reply("benefits", SCHEMES)

    assert reply["schemes"] == [{"name": "PM Kisan Samman Nidhi", "amount": 6000}]
    assert reply["described_on_card"] == 1


def test_eligibility_and_empty_states():
    assert build_reply("eligibility", SCHEMES) == {"kind": "eligibility", "count": 2}
    assert build_reply("documents", []) == {"kind": "empty"}

"""Follow-up answers, built from the match set instead of a language model.

A citizen's question is classified into a small set of intents with keyword
lists in each shipped language, and the answer is assembled from data the
matcher already produced. Nothing here is generated, so an answer can never
come back in the wrong language, in an invented tone, or as placeholder text.

The reply is returned as structured data (`reply`) and rendered by the frontend
with the same dictionaries and document names the cards use, so translations
have exactly one source. The one exception is the `help` reply for a question
none of these intents covers: `writing.py` may replace it with a checked answer
written by a model, which the frontend renders as `text`.
"""

# Keyword lists per intent, per language. Matching is case-insensitive and
# substring-based, which is what works for Indian language morphology here.
# Only words that really name the intent belong here: a bare "how" or "process"
# would pull questions about eligibility or benefits into the apply answer.
KEYWORDS = {
    "documents": {
        "en": ["document", "paper", "certificate", "proof", "aadhaar"],
        "hi": ["दस्तावे", "कागज", "कागज़", "प्रमाण", "आधार"],
        "te": ["పత్ర", "డాక్యుమెంట", "ఆధార", "రుజువ", "ప్రమాణ"],
        "ta": ["ஆவண", "சான்ற", "ஆதார்"],
        "kn": ["ದಾಖಲ", "ಪ್ರಮಾಣ", "ಆಧಾರ"],
    },
    "apply": {
        "en": ["apply", "application", "portal", "register"],
        "hi": ["आवेदन", "अप्लाई", "पोर्टल", "कैसे करें"],
        "te": ["దరఖాస్తు", "అప్లై", "పోర్టల్", "ఎలా చేయాలి"],
        "ta": ["விண்ணப்ப", "தளம்"],
        "kn": ["ಅರ್ಜಿ", "ಅಪ್ಲೈ", "ಪೋರ್ಟಲ್"],
    },
    "farming": {
        "en": ["farm", "agri", "crop", "kisan", "rythu", "irrigat", "seed"],
        "hi": ["खेती", "किसान", "कृषि", "फसल", "सिंचाई"],
        "te": ["వ్యవసాయ", "రైతు", "పంట", "నీటిపారుదల"],
        "ta": ["விவசாய", "உழவ", "பயிர", "பாசன"],
        "kn": ["ಕೃಷಿ", "ರೈತ", "ಬೆಳೆ", "ನೀರಾವರಿ"],
    },
    "business": {
        "en": ["business", "mudra", "enterprise", "self-employ", "vendor", "shop", "loan", "startup"],
        "hi": ["व्यवसाय", "कारोबार", "दुकान", "ऋण", "लोन", "स्वरोजगार"],
        "te": ["వ్యాపార", "దుకాణ", "రుణ", "లోన్", "స్వయం ఉపాధి"],
        "ta": ["வணிக", "கடை", "கடன", "சுயதொழில"],
        "kn": ["ವ್ಯಾಪಾರ", "ಅಂಗಡಿ", "ಸಾಲ", "ಸ್ವಯಂ ಉದ್ಯೋಗ"],
    },
    "benefits": {
        "en": ["benefit", "amount", "money", "how much", "rupees", "payment"],
        "hi": ["लाभ", "राशि", "पैसा", "कितना", "भुगतान"],
        "te": ["ప్రయోజన", "మొత్తం", "డబ్బు", "ఎంత", "చెల్లింపు"],
        "ta": ["நன்மை", "தொகை", "பணம்", "எவ்வளவு"],
        "kn": ["ಲಾಭ", "ಮೊತ್ತ", "ಹಣ", "ಎಷ್ಟು"],
    },
    "eligibility": {
        "en": ["eligib", "qualif", "why", "rule", "criteria", "selected"],
        "hi": ["पात्र", "योग्य", "क्यों", "नियम", "मानदंड"],
        "te": ["అర్హ", "ఎందుకు", "నియమ"],
        "ta": ["தகுத", "ஏன்", "விதி"],
        "kn": ["ಅರ್ಹ", "ಏಕೆ", "ನಿಯಮ"],
    },
}

# Ties resolve in this order: a question that mentions documents is answering
# about documents even if it also says "apply".
INTENT_ORDER = ["documents", "apply", "farming", "business", "benefits", "eligibility"]

CATEGORY_TERMS = {
    "farming": ["farm", "agri", "crop", "kisan", "rythu", "irrigat", "soil", "livestock", "dairy", "seed"],
    "business": ["business", "mudra", "enterprise", "vendor", "shop", "loan", "self-employ", "startup", "trade", "artisan"],
}

MAX_LISTED = 6


def _normalise(message: str) -> str:
    return (message or "").strip().lower()


def detect_intent(message: str) -> str | None:
    """The intent of a follow-up question, or None when nothing matches."""
    text = _normalise(message)
    if not text:
        return None

    scores = {
        intent: sum(word in text for words in KEYWORDS[intent].values() for word in words)
        for intent in INTENT_ORDER
    }
    best = max(scores.values())
    if not best:
        return None
    return next(intent for intent in INTENT_ORDER if scores[intent] == best)


def _name(scheme: dict) -> str:
    return scheme.get("name_en") or scheme.get("name") or ""


def _documents(schemes: list) -> list[dict]:
    grouped: dict[str, list[str]] = {}
    for scheme in schemes:
        name = _name(scheme)
        for document in scheme.get("required_documents") or []:
            owners = grouped.setdefault(str(document).strip(), [])
            if name and name not in owners:
                owners.append(name)

    ordered = sorted(grouped.items(), key=lambda item: (-len(item[1]), item[0]))
    return [{"name": name, "schemes": owners} for name, owners in ordered[:MAX_LISTED]]


def _category_schemes(schemes: list, category: str) -> list[str]:
    terms = CATEGORY_TERMS.get(category, [])
    matched = []
    for scheme in schemes:
        haystack = " ".join(
            str(scheme.get(field) or "")
            for field in ("name_en", "name", "description_en", "description")
        ).lower()
        name = _name(scheme)
        if name and name not in matched and any(term in haystack for term in terms):
            matched.append(name)
    return matched[:MAX_LISTED]


def build_reply(intent: str | None, schemes: list) -> dict:
    """Structured answer for one follow-up question.

    Each kind carries only the data the frontend writes out, nothing it would
    have to guess or ignore.
    """
    if not schemes:
        return {"kind": "empty"}

    if intent == "documents":
        return {"kind": "documents", "documents": _documents(schemes)}

    if intent == "apply":
        from src.eligibility.portals import portal_link

        # Schemes with a real portal first, and the count covers what is listed.
        rows = sorted(
            ((_name(scheme), bool(portal_link(scheme))) for scheme in schemes),
            key=lambda row: not row[1],
        )[:MAX_LISTED]
        return {
            "kind": "apply",
            "names": [name for name, _ in rows],
            "with_link": sum(1 for _, has_link in rows if has_link),
        }

    if intent in ("farming", "business"):
        return {"kind": "category", "category": intent, "schemes": _category_schemes(schemes, intent)}

    if intent == "benefits":
        rows = []
        described = 0
        for scheme in schemes:
            raw = str(scheme.get("benefit_amount") or "").strip()
            if raw.isdigit():
                rows.append({"name": _name(scheme), "amount": int(raw)})
            else:
                described += 1
        return {"kind": "benefits", "schemes": rows[:MAX_LISTED], "described_on_card": described}

    if intent == "eligibility":
        return {"kind": "eligibility", "count": len(schemes)}

    # A question this app has no data answer for: say what can be asked.
    return {"kind": "help"}

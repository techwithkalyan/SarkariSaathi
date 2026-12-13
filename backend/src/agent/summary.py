"""The opening paragraph of a match set, built in code.

Every fact in these templates comes from the matcher, so the sentence a citizen
reads first can never claim a scheme, a language or a benefit the cards below do
not show. `writing.py` may ask a model to reword the paragraph; this text is
what answers when no model is available and when the model's wording fails its
checks.
"""

TEMPLATES = {
    "en": {
        "one": "1 scheme matches your answers in {state}: start with {first}. The card shows the rule that matched and the documents to carry.",
        "many": "{count} schemes match your answers in {state}: start with {first}. Each card shows the rule that matched and the documents to carry.",
        "none": "No scheme matches every rule for these answers. Change an answer, or search myScheme.gov.in.",
    },
    "hi": {
        "one": "{state} में आपके जवाबों से 1 योजना मेल खाती है। {first} से शुरू करें — कार्ड पर मिलान का नियम और ज़रूरी दस्तावेज़ दिए हैं।",
        "many": "{state} में आपके जवाबों से {count} योजनाएं मेल खाती हैं। {first} से शुरू करें — हर कार्ड पर मिलान का नियम और ज़रूरी दस्तावेज़ दिए हैं।",
        "none": "इन जवाबों पर किसी योजना के सभी नियम नहीं मिलते। कोई जवाब बदलें या myScheme.gov.in पर खोजें।",
    },
    "te": {
        "one": "{state}లో మీ సమాధానాలకు 1 పథకం సరిపోతుంది. {first}తో ప్రారంభించండి — కార్డుపై సరిపోయిన నియమం, తీసుకెళ్లాల్సిన పత్రాలు ఉంటాయి.",
        "many": "{state}లో మీ సమాధానాలకు {count} పథకాలు సరిపోతాయి. {first}తో ప్రారంభించండి — ప్రతి కార్డుపై సరిపోయిన నియమం, తీసుకెళ్లాల్సిన పత్రాలు ఉంటాయి.",
        "none": "ఈ సమాధానాలకు ఏ పథకం పూర్తిగా సరిపోలలేదు. ఏదైనా సమాధానం మార్చండి లేదా myScheme.gov.inలో వెతకండి.",
    },
    "ta": {
        "one": "{state}-ல் உங்கள் பதில்களுக்கு 1 திட்டம் பொருந்துகிறது. {first}-ல் தொடங்குங்கள் — அட்டையில் பொருந்திய விதியும் எடுத்துச் செல்ல வேண்டிய ஆவணங்களும் உள்ளன.",
        "many": "{state}-ல் உங்கள் பதில்களுக்கு {count} திட்டங்கள் பொருந்துகின்றன. {first}-ல் தொடங்குங்கள் — ஒவ்வொரு அட்டையிலும் பொருந்திய விதியும் எடுத்துச் செல்ல வேண்டிய ஆவணங்களும் உள்ளன.",
        "none": "இந்தப் பதில்களுக்கு எந்தத் திட்டமும் முழுமையாகப் பொருந்தவில்லை. ஒரு பதிலை மாற்றுங்கள் அல்லது myScheme.gov.in-ல் தேடுங்கள்.",
    },
    "kn": {
        "one": "{state} ನಲ್ಲಿ ನಿಮ್ಮ ಉತ್ತರಗಳಿಗೆ 1 ಯೋಜನೆ ಹೊಂದುತ್ತದೆ. {first} ನಿಂದ ಪ್ರಾರಂಭಿಸಿ — ಕಾರ್ಡ್‌ನಲ್ಲಿ ಹೊಂದಿದ ನಿಯಮ ಮತ್ತು ಕೊಂಡೊಯ್ಯಬೇಕಾದ ದಾಖಲೆಗಳು ಇರುತ್ತವೆ.",
        "many": "{state} ನಲ್ಲಿ ನಿಮ್ಮ ಉತ್ತರಗಳಿಗೆ {count} ಯೋಜನೆಗಳು ಹೊಂದುತ್ತವೆ. {first} ನಿಂದ ಪ್ರಾರಂಭಿಸಿ — ಪ್ರತಿ ಕಾರ್ಡ್‌ನಲ್ಲಿ ಹೊಂದಿದ ನಿಯಮ ಮತ್ತು ಕೊಂಡೊಯ್ಯಬೇಕಾದ ದಾಖಲೆಗಳು ಇರುತ್ತವೆ.",
        "none": "ಈ ಉತ್ತರಗಳಿಗೆ ಯಾವುದೇ ಯೋಜನೆ ಸಂಪೂರ್ಣ ಹೊಂದುತ್ತಿಲ್ಲ. ಒಂದು ಉತ್ತರ ಬದಲಿಸಿ ಅಥವಾ myScheme.gov.in ನಲ್ಲಿ ಹುಡುಕಿ.",
    },
}

# Shown when a profile arrives without a state, so the sentence still reads.
ANYWHERE = {
    "en": "India",
    "hi": "भारत",
    "te": "భారతదేశం",
    "ta": "இந்தியா",
    "kn": "ಭಾರತ",
}


def _language_key(language: str) -> str:
    code = (language or "en").split("-")[0].lower()
    return code if code in TEMPLATES else "en"


def _render(templates: dict, schemes: list, profile: dict, anywhere: str) -> str:
    count = len(schemes)
    if count == 0:
        return templates["none"]

    state = (profile.get("state") or "").strip() or anywhere
    first_scheme = schemes[0] or {}
    first = first_scheme.get("name_en") or first_scheme.get("name") or ""
    key = "one" if count == 1 else "many"
    return templates[key].format(count=count, state=state, first=first)


def build_summary(schemes: list, profile: dict, language: str = "en") -> dict:
    """Return {"en": ..., "local": ...} for the opening paragraph.

    `en` is always present because the API promises it; `local` is the same text
    when English was requested.
    """
    code = _language_key(language)
    text = _render(TEMPLATES[code], schemes, profile or {}, ANYWHERE[code])
    english = text if code == "en" else _render(TEMPLATES["en"], schemes, profile or {}, ANYWHERE["en"])
    return {"en": english, "local": text}

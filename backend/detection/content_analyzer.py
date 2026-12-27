import re
from ml.predictor import predictor

PHRASE_CATEGORIES = {
    "URGENT_LANGUAGE": {
        "severity": "medium",
        "title": "Email contains urgent payment language",
        "patterns": [
            r"\burgent(?:ly)?\s+(?:payment|transfer|remittance|action|request|attention|wire)\b",
            r"\btransfer\s+immediately\b",
            r"\bprocess\s+(?:the\s+)?payment\s+(?:today|immediately|asap|right\s+away)\b",
            r"\bpay(?:ment)?\s+(?:due\s+)?(?:immediately|today|within\s+\d+\s+hours?)\b",
            r"\basap\b",
            r"\boverdue\s+immediately\b",
            r"\bavoid\s+(?:late\s+fee|penalty|service\s+interruption|suspension)\b",
            r"\bdo\s+not\s+delay\b",
            r"\bbefore\s+(?:end\s+of\s+(?:the\s+)?day|eod|close\s+of\s+business)\b",
        ],
    },
    "SECRECY_BYPASS": {
        "severity": "high",
        "title": "Attempts to bypass verification or request secrecy",
        "patterns": [
            r"\bdo\s+not\s+call\b",
            r"\bdon'?t\s+call\b",
            r"\bconfidential\s+(?:payment|transfer|matter|request|transaction)\b",
            r"\bkeep\s+(?:this|it)\s+(?:confidential|quiet|between\s+us|strictly\s+private)\b",
            r"\b(?:only|strictly)\s+(?:via|by|through)\s+email\b",
            r"\btraveling|in\s+a\s+meeting|cannot\s+(?:take|answer)\s+(?:calls?|phone)\b",
            r"\bno\s+need\s+to\s+(?:call|verify|confirm)\b",
        ],
    },
    "BANK_CHANGE_PHRASES": {
        "severity": "medium",
        "title": "Phrases associated with unauthorized bank detail updates",
        "patterns": [
            r"\bchange(?:d)?\s+(?:our|the|my)?\s*bank\s+(?:details|account|info(?:rmation)?)\b",
            r"\bupdated?\s+(?:account|bank(?:ing)?)\s+(?:information|details|number)\b",
            r"\bnew\s+account\s+(?:details|number|for\s+future)\b",
            r"\bsend\s+(?:all\s+)?future\s+payments?\s+to\b",
            r"\baudit\s+(?:in\s+progress|frozen|under\s+review)\b",
            r"\bold\s+account\s+(?:is\s+)?(?:closed|frozen|inactive|under\s+maintenance|blocked)\b",
        ],
    },
    "SUSPICIOUS_REDIRECT": {
        "severity": "medium",
        "title": "External link or attachment prompt detected",
        "patterns": [
            r"\bclick\s+(?:here|the\s+link)\s+to\s+(?:verify|update|view\s+invoice|confirm)\b",
            r"https?://(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy)/",
            r"\bpassword\s+protected\s+invoice\b",
            r"\bdownload\s+and\s+enable\b",
        ],
    },
}


def analyze_email_content(subject: str, body: str) -> dict:
    full_text = f"{subject}\n{body}"
    matched_categories = {}
    indicators = []

    for code, cfg in PHRASE_CATEGORIES.items():
        hits = []
        for pattern in cfg["patterns"]:
            for m in re.finditer(pattern, full_text, re.IGNORECASE):
                phrase = m.group(0).strip()
                if phrase.lower() not in [h.lower() for h in hits]:
                    hits.append(phrase)
        if hits:
            matched_categories[code] = hits
            # Emit indicator with deduplicated code
            indicators.append(
                {
                    "code": code,
                    "module": "email_content_nlp",
                    "severity": cfg["severity"],
                    "title": cfg["title"],
                    "detail": f"Detected suspicious phrase(s): {', '.join(repr(h) for h in hits[:4])}.",
                    "matched_phrases": hits[:6],
                }
            )

    # Integrate ML classifier prediction (strictly transparent!)
    ml_result = predictor.predict(full_text)

    if ml_result["mode"] == "trained_model" and ml_result["prediction"] == "phishing":
        prob_pct = round((ml_result["probability"] or 0.0) * 100, 1)
        indicators.append(
            {
                "code": "ML_PHISHING_CLASSIFICATION",
                "module": "ml_classifier",
                "severity": "high" if (ml_result["probability"] or 0) >= 0.75 else "medium",
                "title": "ML classifier flagged email text as potential BEC/phishing",
                "detail": (
                    f"{ml_result['model_name']} estimated {prob_pct}% phishing/BEC text probability "
                    f"(trained on {ml_result.get('dataset_label', 'configured dataset')})."
                ),
            }
        )

    return {
        "matched_categories": matched_categories,
        "total_phrase_hits": sum(len(v) for v in matched_categories.values()),
        "ml_result": ml_result,
        "indicators": indicators,
    }

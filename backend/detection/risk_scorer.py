"""
Configurable, explainable risk scoring engine.
- Maximum score: 100
- Strict deduplication by indicator code (no double-counting)
- Separates rule-based heuristic score from ML model score contribution
- Categories: 0-29 LOW, 30-59 MEDIUM, 60-79 HIGH, 80-100 CRITICAL
"""

RISK_WEIGHTS = {
    # Payment detail changes (rule-based)
    "BANK_ACCOUNT_CHANGED": 38,
    "IFSC_MISMATCH": 22,
    "UPI_ID_CHANGED": 26,
    "UNVERIFIED_BANK_CHANGE_REQUEST": 24,
    "PAYMENT_DETAIL_CHANGE_REQUEST": 18,
    # Sender identity (rule-based)
    "LOOKALIKE_DOMAIN": 28,
    "REPLY_TO_DOMAIN_MISMATCH": 20,
    "REPLY_TO_ADDRESS_MISMATCH": 10,
    "FREE_EMAIL_IMPERSONATION": 20,
    "TRUSTED_DOMAIN_MISMATCH": 16,
    "FREE_EMAIL_COMPANY_NAME": 12,
    "SUSPICIOUS_TLD": 8,
    "SUSPICIOUS_SENDER_PATTERN": 5,
    # Content / NLP phrases (rule-based)
    "SECRECY_BYPASS": 18,
    "URGENT_LANGUAGE": 12,
    "BANK_CHANGE_PHRASES": 10,
    "SUSPICIOUS_REDIRECT": 10,
    # Behavior (rule-based)
    "UNUSUAL_PAYMENT_AMOUNT": 16,
    "ELEVATED_PAYMENT_AMOUNT": 7,
    "URGENT_PAYMENT_CHANGE_COMBO": 10,
    # ML model contribution (max 15 points, applied only when a trained model is active)
    "ML_PHISHING_CLASSIFICATION": 15,
}

# Prevent overlapping indicators from double-counting the same underlying signal
MUTUAL_EXCLUSION_GROUPS = [
    # Don't count generic bank change phrase score on top of a confirmed bank account change
    ("BANK_ACCOUNT_CHANGED", "BANK_CHANGE_PHRASES"),
    ("BANK_ACCOUNT_CHANGED", "UNVERIFIED_BANK_CHANGE_REQUEST"),
    ("BANK_ACCOUNT_CHANGED", "PAYMENT_DETAIL_CHANGE_REQUEST"),
    ("UNVERIFIED_BANK_CHANGE_REQUEST", "BANK_CHANGE_PHRASES"),
    ("PAYMENT_DETAIL_CHANGE_REQUEST", "BANK_CHANGE_PHRASES"),
    # Don't double-count generic domain mismatch with lookalike or free-email impersonation
    ("LOOKALIKE_DOMAIN", "TRUSTED_DOMAIN_MISMATCH"),
    ("FREE_EMAIL_IMPERSONATION", "TRUSTED_DOMAIN_MISMATCH"),
    # Reply-to domain mismatch supersedes generic address mismatch
    ("REPLY_TO_DOMAIN_MISMATCH", "REPLY_TO_ADDRESS_MISMATCH"),
    # Higher amount spike supersedes mild elevation
    ("UNUSUAL_PAYMENT_AMOUNT", "ELEVATED_PAYMENT_AMOUNT"),
]


def classify_risk(score: int) -> str:
    if score >= 80:
        return "CRITICAL"
    if score >= 60:
        return "HIGH"
    if score >= 30:
        return "MEDIUM"
    return "LOW"


def calculate_risk_score(raw_indicators: list[dict], ml_result: dict | None = None) -> dict:
    # Deduplicate by indicator code, keeping first occurrence
    seen = {}
    for ind in raw_indicators:
        code = ind.get("code")
        if code and code not in seen:
            seen[code] = dict(ind)

    # Apply mutual exclusions so the same underlying risk factor is not double-counted
    suppressed = set()
    for primary, secondary in MUTUAL_EXCLUSION_GROUPS:
        if primary in seen and secondary in seen:
            suppressed.add(secondary)

    scored_indicators = []
    rule_score = 0
    ml_score_contribution = 0

    for code, ind in seen.items():
        if code in suppressed:
            continue
        base_points = RISK_WEIGHTS.get(code, 5)
        if code == "ML_PHISHING_CLASSIFICATION":
            prob = (ml_result or {}).get("probability")
            if prob is not None:
                # Scale ML contribution between 4 and 15 based on probability above 0.5
                scaled = round(max(0.0, min(1.0, (prob - 0.5) * 2.0)) * base_points)
                points = max(4, scaled)
            else:
                points = 8
            ml_score_contribution += points
            ind["source_type"] = "ml_model"
        else:
            points = base_points
            rule_score += points
            ind["source_type"] = "rule_heuristic"

        ind["points"] = points
        scored_indicators.append(ind)

    # Sort highest contribution first
    scored_indicators.sort(key=lambda x: (-x.get("points", 0), x.get("code", "")))

    total_score = min(100, rule_score + ml_score_contribution)
    risk_level = classify_risk(total_score)

    return {
        "risk_score": total_score,
        "rule_score": min(100, rule_score),
        "ml_score_contribution": ml_score_contribution,
        "risk_level": risk_level,
        "indicators": scored_indicators,
        "suppressed_duplicates": sorted(suppressed),
    }


def build_recommendations(risk_level: str, payment_change_detected: bool, impersonation_detected: bool, indicators: list[dict]) -> list[str]:
    recs = []
    codes = {i["code"] for i in indicators}

    if risk_level in ("CRITICAL", "HIGH"):
        recs.append(
            "Do not process this payment until the supplier's payment details have been "
            "independently verified using a previously established trusted contact method."
        )
    if payment_change_detected:
        recs.append(
            "Place a temporary hold on the supplier's payment profile and confirm any bank account, "
            "IFSC, or UPI update via an audited callback procedure (never reply to this email thread)."
        )
    if impersonation_detected or "LOOKALIKE_DOMAIN" in codes or "FREE_EMAIL_IMPERSONATION" in codes:
        recs.append(
            "Report the sender and reply-to addresses to your IT Security / SOC team to inspect "
            "SPF, DKIM, and DMARC headers and block any lookalike domains."
        )
    if "SECRECY_BYPASS" in codes:
        recs.append(
            "Treat instructions discouraging phone verification or requesting secrecy as a strong "
            "social-engineering red flag and escalate to a finance manager."
        )
    if "UNUSUAL_PAYMENT_AMOUNT" in codes:
        recs.append(
            "Cross-check the requested invoice amount against an approved purchase order (PO) and "
            "goods receipt note (GRN) in your ERP system."
        )
    if not recs:
        if risk_level == "MEDIUM":
            recs.append(
                "Review this email carefully and confirm any unusual request or sender discrepancy "
                "with your finance lead before releasing funds."
            )
        else:
            recs.append(
                "No high-risk BEC indicators were detected. Follow standard dual-approval payment "
                "procedures before releasing funds."
            )
    return recs

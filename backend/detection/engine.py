import hashlib
from detection.utils import sanitize_plain_text
from detection.payment_detector import detect_payment_changes
from detection.sender_analyzer import analyze_sender_identity
from detection.content_analyzer import analyze_email_content
from detection.behavior_analyzer import analyze_payment_behavior
from detection.risk_scorer import calculate_risk_score, build_recommendations


def run_fraud_detection(
    sender_email: str,
    reply_to_email: str,
    subject: str,
    body: str,
    supplier_name: str = "",
    prev_bank_account: str = "",
    new_bank_account: str = "",
    prev_ifsc: str = "",
    new_ifsc: str = "",
    prev_upi_id: str = "",
    new_upi_id: str = "",
    requested_amount: float | None = None,
    supplier=None,
) -> dict:
    clean_subject = sanitize_plain_text(subject, max_len=500)
    clean_body = sanitize_plain_text(body, max_len=25000)
    clean_sender = sanitize_plain_text(sender_email, max_len=255)
    clean_reply_to = sanitize_plain_text(reply_to_email, max_len=255)
    clean_supplier_name = sanitize_plain_text(
        supplier_name or (supplier.name if supplier else ""), max_len=160
    )

    body_hash = hashlib.sha256(clean_body.encode("utf-8")).hexdigest()

    # Module 1: Payment Detail Change Detection
    payment_res = detect_payment_changes(
        subject=clean_subject,
        body=clean_body,
        prev_bank_account=prev_bank_account,
        new_bank_account=new_bank_account,
        prev_ifsc=prev_ifsc,
        new_ifsc=new_ifsc,
        prev_upi_id=prev_upi_id,
        new_upi_id=new_upi_id,
        supplier=supplier,
    )

    # Module 2: Sender Identity Analysis
    sender_res = analyze_sender_identity(
        sender_email=clean_sender,
        reply_to_email=clean_reply_to,
        supplier_name=clean_supplier_name,
        supplier=supplier,
    )

    # Module 3: Email Content Analysis (NLP + ML)
    content_res = analyze_email_content(subject=clean_subject, body=clean_body)

    # Module 4: Payment Behavior Analysis
    has_urgency = "URGENT_LANGUAGE" in content_res["matched_categories"]
    behavior_res = analyze_payment_behavior(
        subject=clean_subject,
        body=clean_body,
        requested_amount=requested_amount,
        supplier=supplier,
        payment_change_detected=payment_res["payment_change_detected"],
        has_urgency=has_urgency,
    )

    # Module 5: Explainable Risk Scoring
    combined_indicators = (
        payment_res["indicators"]
        + sender_res["indicators"]
        + content_res["indicators"]
        + behavior_res["indicators"]
    )
    scoring = calculate_risk_score(combined_indicators, ml_result=content_res["ml_result"])
    recommendations = build_recommendations(
        risk_level=scoring["risk_level"],
        payment_change_detected=payment_res["payment_change_detected"],
        impersonation_detected=sender_res["impersonation_detected"],
        indicators=scoring["indicators"],
    )

    # Human-readable summary
    num_ind = len(scoring["indicators"])
    if num_ind == 0:
        summary = (
            f"TrustShift evaluated this email as {scoring['risk_level']} risk ({scoring['risk_score']}/100). "
            "No suspicious payment-detail changes, sender mismatches, or BEC language patterns were detected."
        )
    else:
        top_titles = "; ".join(i["title"] for i in scoring["indicators"][:3])
        summary = (
            f"TrustShift classified this email as {scoring['risk_level']} risk ({scoring['risk_score']}/100) "
            f"based on {num_ind} distinct indicator(s). Key findings: {top_titles}."
        )

    ml_result = content_res["ml_result"]

    return {
        "body_hash": body_hash,
        "body_excerpt": clean_body[:2000],
        "subject": clean_subject,
        "sender_email": clean_sender,
        "reply_to_email": clean_reply_to,
        "supplier_name": clean_supplier_name,
        "risk_score": scoring["risk_score"],
        "rule_score": scoring["rule_score"],
        "ml_score_contribution": scoring["ml_score_contribution"],
        "risk_level": scoring["risk_level"],
        "summary": summary,
        "indicators": scoring["indicators"],
        "suppressed_duplicates": scoring["suppressed_duplicates"],
        "sender_verification": sender_res["verification"],
        "payment_comparison": {
            "baseline_source": payment_res["baseline_source"],
            "payment_change_detected": payment_res["payment_change_detected"],
            "mentions_bank_change": payment_res["mentions_bank_change"],
            "comparisons": payment_res["comparisons"],
            "extracted_masked": payment_res["extracted_masked"],
        },
        "payment_changes": payment_res["changes"],
        "content_analysis": {
            "matched_categories": content_res["matched_categories"],
            "total_phrase_hits": content_res["total_phrase_hits"],
            "ml_result": ml_result,
        },
        "behavior_analysis": {
            "extracted_amount": behavior_res["extracted_amount"],
            "effective_amount": behavior_res["effective_amount"],
            "typical_payment_amount": behavior_res["typical_payment_amount"],
            "amount_ratio": behavior_res["amount_ratio"],
            "unusual_amount": behavior_res["unusual_amount"],
            "currency": behavior_res["currency"],
        },
        "recommendations": recommendations,
        "payment_change_detected": payment_res["payment_change_detected"],
        "impersonation_detected": sender_res["impersonation_detected"],
        "ml_prediction": ml_result["prediction"],
        "ml_probability": ml_result["probability"],
        "ml_mode": ml_result["mode"],
        "ml_model_name": ml_result.get("model_name"),
    }

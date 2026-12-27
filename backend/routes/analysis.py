from email import policy
from email.parser import BytesParser
from flask import Blueprint, current_app, jsonify, request
from detection.engine import run_fraud_detection
from detection.utils import sanitize_plain_text
from models import EmailAnalysis, PaymentChange, SecurityAlert, Supplier, db
from services.security import log_audit, login_required
from services.validators import is_valid_email, parse_optional_float

analysis_bp = Blueprint("analysis", __name__, url_prefix="/api")

ALLOWED_UPLOAD_EXTENSIONS = {".txt", ".eml"}


def _persist_analysis(user, result: dict, supplier: Supplier | None):
    status = "flagged" if result["risk_level"] in ("HIGH", "CRITICAL", "MEDIUM") else "safe"
    record = EmailAnalysis(
        user_id=user.id,
        supplier_id=supplier.id if supplier else None,
        supplier_name=result["supplier_name"] or (supplier.name if supplier else None),
        sender_email=result["sender_email"],
        reply_to_email=result["reply_to_email"] or None,
        subject=result["subject"],
        body_excerpt=result["body_excerpt"],
        body_hash=result["body_hash"],
        risk_score=result["risk_score"],
        rule_score=result["rule_score"],
        ml_score_contribution=result["ml_score_contribution"],
        risk_level=result["risk_level"],
        ml_prediction=result["ml_prediction"],
        ml_probability=result["ml_probability"],
        ml_mode=result["ml_mode"],
        ml_model_name=result["ml_model_name"],
        requested_amount=result["behavior_analysis"].get("effective_amount"),
        payment_change_detected=result["payment_change_detected"],
        impersonation_detected=result["impersonation_detected"],
        indicators_json=result["indicators"],
        sender_verification_json=result["sender_verification"],
        payment_comparison_json=result["payment_comparison"],
        content_analysis_json=result["content_analysis"],
        behavior_analysis_json=result["behavior_analysis"],
        recommendations_json=result["recommendations"],
        summary=result["summary"],
        status=status,
    )
    db.session.add(record)
    db.session.flush()

    for ch in result["payment_changes"]:
        db.session.add(
            PaymentChange(
                analysis_id=record.id,
                supplier_id=supplier.id if supplier else None,
                field_name=ch["field_name"],
                previous_value_masked=ch["previous_value_masked"],
                new_value_masked=ch["new_value_masked"],
                change_type=ch["change_type"],
                severity=ch["severity"],
            )
        )

    # Create SecurityAlert automatically for MEDIUM, HIGH, or CRITICAL results
    created_alert = None
    if result["risk_level"] in ("CRITICAL", "HIGH", "MEDIUM"):
        sup_label = record.supplier_name or "Unknown supplier"
        title = f"{result['risk_level']} Risk: {result['subject'][:120]}"
        if result["payment_change_detected"]:
            title = f"{result['risk_level']}: Payment detail change detected for {sup_label}"[:240]
        created_alert = SecurityAlert(
            analysis_id=record.id,
            supplier_id=supplier.id if supplier else None,
            title=title,
            description=result["summary"],
            severity=result["risk_level"],
            status="open",
        )
        db.session.add(created_alert)

    db.session.commit()

    log_audit(
        action="EMAIL_ANALYZED",
        user_id=user.id,
        resource_type="email_analysis",
        resource_id=record.id,
        details=(
            f"risk_level={record.risk_level} score={record.risk_score} "
            f"payment_change={record.payment_change_detected}"
        ),
    )
    return record, created_alert


@analysis_bp.post("/analyze-email")
@login_required
def analyze_email(user):
    data = request.get_json(silent=True) or {}

    sender_email = str(data.get("sender_email", "")).strip()
    reply_to_email = str(data.get("reply_to_email", "")).strip()
    subject = str(data.get("subject", "")).strip()
    body = str(data.get("body", "")).strip()
    supplier_name = str(data.get("supplier_name", "")).strip()
    supplier_id = data.get("supplier_id")

    errors = {}
    if not is_valid_email(sender_email):
        errors["sender_email"] = "Please provide a valid sender email address."
    if reply_to_email and not is_valid_email(reply_to_email):
        errors["reply_to_email"] = "Reply-to must be a valid email address."
    if not subject or len(subject) > 500:
        errors["subject"] = "Email subject is required (max 500 characters)."
    if not body or len(body) < 10:
        errors["body"] = "Email body is required (at least 10 characters)."
    max_body = current_app.config.get("MAX_EMAIL_BODY_CHARS", 25000)
    if len(body) > max_body:
        errors["body"] = f"Email body exceeds maximum allowed length of {max_body} characters."

    req_amount, amt_err = parse_optional_float(data.get("requested_amount"))
    if amt_err:
        errors["requested_amount"] = amt_err

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    # Resolve supplier record if provided by ID or exact name match
    supplier = None
    if supplier_id not in (None, "", "null"):
        try:
            supplier = db.session.get(Supplier, int(supplier_id))
        except (TypeError, ValueError):
            supplier = None
    elif supplier_name:
        supplier = Supplier.query.filter(
            db.func.lower(Supplier.name) == supplier_name.lower()
        ).first()

    result = run_fraud_detection(
        sender_email=sender_email,
        reply_to_email=reply_to_email,
        subject=subject,
        body=body,
        supplier_name=supplier_name,
        prev_bank_account=str(data.get("previous_bank_account", "")).strip(),
        new_bank_account=str(data.get("new_bank_account", "")).strip(),
        prev_ifsc=str(data.get("previous_ifsc", "")).strip(),
        new_ifsc=str(data.get("new_ifsc", "")).strip(),
        prev_upi_id=str(data.get("previous_upi_id", "")).strip(),
        new_upi_id=str(data.get("new_upi_id", "")).strip(),
        requested_amount=req_amount,
        supplier=supplier,
    )

    record, alert = _persist_analysis(user, result, supplier)
    payload = record.to_detail_dict()
    payload["suppressed_duplicates"] = result.get("suppressed_duplicates", [])
    payload["generated_alert_id"] = alert.id if alert else None

    return jsonify(payload), 201


@analysis_bp.post("/analyze-email/parse-file")
@login_required
def parse_email_file(user):
    """Safely parse an uploaded .eml or .txt file into untrusted plain text fields (never executes)."""
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded."}), 400
    f = request.files["file"]
    if not f or not f.filename:
        return jsonify({"error": "Please select a .eml or .txt file."}), 400

    filename = f.filename.lower()
    if not any(filename.endswith(ext) for ext in ALLOWED_UPLOAD_EXTENSIONS):
        return jsonify({"error": "Only .eml and .txt email files are permitted."}), 400

    raw = f.read(512 * 1024 + 1)
    if len(raw) > 512 * 1024:
        return jsonify({"error": "Uploaded email file exceeds the 512 KB limit."}), 400

    sender = ""
    reply_to = ""
    subject = ""
    body = ""

    if filename.endswith(".eml"):
        try:
            msg = BytesParser(policy=policy.default).parsebytes(raw)
            sender = sanitize_plain_text(str(msg.get("From", "")), 255)
            reply_to = sanitize_plain_text(str(msg.get("Reply-To", "")), 255)
            subject = sanitize_plain_text(str(msg.get("Subject", "")), 500)
            body_part = msg.get_body(preferencelist=("plain", "html"))
            if body_part:
                body = sanitize_plain_text(body_part.get_content(), 25000)
        except Exception:
            return jsonify({"error": "Failed to safely parse .eml file."}), 400
    else:
        body = sanitize_plain_text(raw.decode("utf-8", errors="replace"), 25000)

    return jsonify(
        {
            "sender_email": sender,
            "reply_to_email": reply_to,
            "subject": subject,
            "body": body,
            "notice": "Parsed as untrusted plain text. Links and attachments were not opened or executed.",
        }
    )


@analysis_bp.get("/analysis-history")
@login_required
def analysis_history(user):
    risk_level = request.args.get("risk_level", "").strip().upper()
    search = request.args.get("q", "").strip().lower()
    limit = min(max(int(request.args.get("limit", 50)), 1), 200)

    query = EmailAnalysis.query
    if risk_level in ("LOW", "MEDIUM", "HIGH", "CRITICAL"):
        query = query.filter_by(risk_level=risk_level)
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            db.or_(
                db.func.lower(EmailAnalysis.subject).like(like_term),
                db.func.lower(EmailAnalysis.sender_email).like(like_term),
                db.func.lower(EmailAnalysis.supplier_name).like(like_term),
            )
        )

    items = query.order_by(EmailAnalysis.created_at.desc()).limit(limit).all()
    return jsonify({"analyses": [a.to_summary_dict() for a in items], "total": len(items)})


@analysis_bp.get("/analysis/<int:analysis_id>")
@login_required
def get_analysis(user, analysis_id: int):
    record = db.session.get(EmailAnalysis, analysis_id)
    if not record:
        return jsonify({"error": "Analysis record not found."}), 404
    return jsonify(record.to_detail_dict())

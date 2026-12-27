from datetime import datetime, timezone
from flask import Blueprint, jsonify, request
from models import InvestigationNote, SecurityAlert, VALID_ALERT_STATUSES, db
from services.security import log_audit, login_required

alerts_bp = Blueprint("alerts", __name__, url_prefix="/api/alerts")


@alerts_bp.get("")
@login_required
def list_alerts(user):
    severity = request.args.get("severity", "").strip().upper()
    status = request.args.get("status", "").strip().lower()

    query = SecurityAlert.query
    if severity in ("CRITICAL", "HIGH", "MEDIUM"):
        query = query.filter_by(severity=severity)
    if status in VALID_ALERT_STATUSES:
        query = query.filter_by(status=status)

    alerts = query.order_by(SecurityAlert.created_at.desc()).all()

    counts = {
        "all": SecurityAlert.query.count(),
        "critical": SecurityAlert.query.filter_by(severity="CRITICAL").count(),
        "high": SecurityAlert.query.filter_by(severity="HIGH").count(),
        "medium": SecurityAlert.query.filter_by(severity="MEDIUM").count(),
        "open": SecurityAlert.query.filter_by(status="open").count(),
        "investigating": SecurityAlert.query.filter_by(status="investigating").count(),
        "resolved": SecurityAlert.query.filter_by(status="resolved").count(),
    }

    return jsonify(
        {
            "alerts": [a.to_dict(include_notes=True) for a in alerts],
            "counts": counts,
        }
    )


@alerts_bp.get("/<int:alert_id>")
@login_required
def get_alert(user, alert_id: int):
    alert = db.session.get(SecurityAlert, alert_id)
    if not alert:
        return jsonify({"error": "Alert not found."}), 404
    data = alert.to_dict(include_notes=True)
    if alert.analysis:
        data["analysis"] = alert.analysis.to_detail_dict()
    return jsonify(data)


@alerts_bp.put("/<int:alert_id>/status")
@login_required
def update_alert_status(user, alert_id: int):
    alert = db.session.get(SecurityAlert, alert_id)
    if not alert:
        return jsonify({"error": "Alert not found."}), 404

    data = request.get_json(silent=True) or {}
    new_status = str(data.get("status", "")).strip().lower()
    note_text = str(data.get("note", "")).strip()

    if new_status and new_status not in VALID_ALERT_STATUSES:
        return (
            jsonify(
                {
                    "error": f"Invalid status. Must be one of: {', '.join(VALID_ALERT_STATUSES)}."
                }
            ),
            400,
        )

    if new_status:
        alert.status = new_status
        alert.assigned_to = user.id
        if new_status == "resolved":
            alert.resolved_at = datetime.now(timezone.utc)
            if alert.analysis:
                alert.analysis.status = "reviewed"
        elif new_status == "investigating" and alert.analysis:
            alert.analysis.status = "investigating"
        elif new_status == "open":
            alert.resolved_at = None

    if note_text:
        if len(note_text) > 2000:
            return jsonify({"error": "Investigation note cannot exceed 2000 characters."}), 400
        db.session.add(
            InvestigationNote(
                alert_id=alert.id,
                user_id=user.id,
                note=note_text,
                status_at_time=alert.status,
            )
        )

    if not new_status and not note_text:
        return jsonify({"error": "Provide a new status or an investigation note."}), 400

    db.session.commit()

    log_audit(
        action="ALERT_UPDATED",
        user_id=user.id,
        resource_type="security_alert",
        resource_id=alert.id,
        details=f"status={alert.status} note_added={bool(note_text)}",
    )

    return jsonify(alert.to_dict(include_notes=True))

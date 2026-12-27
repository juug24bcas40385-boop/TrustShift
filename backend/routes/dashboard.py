from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from flask import Blueprint, jsonify
from ml.predictor import predictor
from models import EmailAnalysis, PaymentChange, SecurityAlert, Supplier
from services.security import login_required

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("/stats")
@login_required
def get_dashboard_stats(user):
    total_emails = EmailAnalysis.query.count()
    high_risk_emails = EmailAnalysis.query.filter(
        EmailAnalysis.risk_level.in_(["HIGH", "CRITICAL"])
    ).count()
    payment_changes_detected = PaymentChange.query.filter_by(change_type="changed").count()
    # Also include analyses where payment change was detected by intent/unverified change
    payment_change_analyses = EmailAnalysis.query.filter_by(
        payment_change_detected=True
    ).count()
    verified_suppliers = Supplier.query.filter_by(status="verified").count()
    total_suppliers = Supplier.query.count()
    open_alerts_count = SecurityAlert.query.filter(
        SecurityAlert.status.in_(["open", "investigating"])
    ).count()

    # Risk distribution strictly from DB records
    all_analyses = EmailAnalysis.query.order_by(EmailAnalysis.created_at.asc()).all()
    risk_counts = Counter(a.risk_level for a in all_analyses)
    risk_distribution = [
        {"name": "Low", "value": risk_counts.get("LOW", 0), "color": "#059669"},
        {"name": "Medium", "value": risk_counts.get("MEDIUM", 0), "color": "#D97706"},
        {"name": "High", "value": risk_counts.get("HIGH", 0), "color": "#EA580C"},
        {"name": "Critical", "value": risk_counts.get("CRITICAL", 0), "color": "#DC2626"},
    ]

    # Fraud detection trends (last 7 days or by available dates)
    trend_map = defaultdict(lambda: {"total": 0, "high_critical": 0, "payment_changes": 0})
    now = datetime.now(timezone.utc).date()
    for i in range(6, -1, -1):
        d = (now - timedelta(days=i)).isoformat()
        trend_map[d]  # ensure all 7 days exist when there's activity

    for a in all_analyses:
        if not a.created_at:
            continue
        day = a.created_at.date().isoformat()
        if day in trend_map or (now - a.created_at.date()).days <= 30:
            trend_map[day]["total"] += 1
            if a.risk_level in ("HIGH", "CRITICAL"):
                trend_map[day]["high_critical"] += 1
            if a.payment_change_detected:
                trend_map[day]["payment_changes"] += 1

    trends = [
        {"date": d[5:], "full_date": d, **vals}
        for d, vals in sorted(trend_map.items())
    ][-14:] if total_emails > 0 else []

    # Email classification stats
    ml_counts = Counter(a.ml_prediction for a in all_analyses)
    classification_stats = [
        {"name": "BEC / Phishing (ML)", "count": ml_counts.get("phishing", 0)},
        {"name": "Legitimate (ML)", "count": ml_counts.get("legitimate", 0)},
        {"name": "Rule-Only / N/A", "count": ml_counts.get("unavailable", 0) + ml_counts.get("insufficient_text", 0)},
    ]

    recent_activity = [
        a.to_summary_dict()
        for a in EmailAnalysis.query.order_by(EmailAnalysis.created_at.desc()).limit(8).all()
    ]
    recent_alerts = [
        al.to_dict()
        for al in SecurityAlert.query.order_by(SecurityAlert.created_at.desc()).limit(5).all()
    ]

    return jsonify(
        {
            "kpis": {
                "total_emails_analyzed": total_emails,
                "high_risk_emails": high_risk_emails,
                "payment_changes_detected": max(payment_changes_detected, payment_change_analyses),
                "verified_suppliers": verified_suppliers,
                "total_suppliers": total_suppliers,
                "open_alerts": open_alerts_count,
            },
            "trends": trends,
            "risk_distribution": risk_distribution,
            "classification_stats": classification_stats,
            "recent_activity": recent_activity,
            "recent_alerts": recent_alerts,
            "ml_status": predictor.get_status(),
        }
    )

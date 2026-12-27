import csv
import io
from collections import Counter, defaultdict
from flask import Blueprint, Response, jsonify, request
from ml.predictor import predictor
from models import EmailAnalysis, PaymentChange, SecurityAlert
from services.security import log_audit, login_required
from services.validators import sanitize_csv_cell

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


@reports_bp.get("")
@login_required
def get_reports(user):
    month_filter = request.args.get("month", "").strip()  # YYYY-MM optional
    analyses = EmailAnalysis.query.order_by(EmailAnalysis.created_at.asc()).all()
    if month_filter:
        analyses = [
            a for a in analyses if a.created_at and a.created_at.strftime("%Y-%m") == month_filter
        ]

    total = len(analyses)
    fraud_payment_changes = sum(1 for a in analyses if a.payment_change_detected)
    impersonation_attempts = sum(1 for a in analyses if a.impersonation_detected)
    high_critical = sum(1 for a in analyses if a.risk_level in ("HIGH", "CRITICAL"))
    avg_risk = round(sum(a.risk_score for a in analyses) / total, 1) if total else 0.0

    risk_counts = Counter(a.risk_level for a in analyses)
    risk_distribution = [
        {"name": "Low", "value": risk_counts.get("LOW", 0), "color": "#059669"},
        {"name": "Medium", "value": risk_counts.get("MEDIUM", 0), "color": "#D97706"},
        {"name": "High", "value": risk_counts.get("HIGH", 0), "color": "#EA580C"},
        {"name": "Critical", "value": risk_counts.get("CRITICAL", 0), "color": "#DC2626"},
    ]

    monthly_map = defaultdict(
        lambda: {"total": 0, "payment_changes": 0, "impersonation": 0, "high_critical": 0}
    )
    for a in analyses:
        if not a.created_at:
            continue
        ym = a.created_at.strftime("%Y-%m")
        monthly_map[ym]["total"] += 1
        if a.payment_change_detected:
            monthly_map[ym]["payment_changes"] += 1
        if a.impersonation_detected:
            monthly_map[ym]["impersonation"] += 1
        if a.risk_level in ("HIGH", "CRITICAL"):
            monthly_map[ym]["high_critical"] += 1

    monthly_trends = [
        {"month": ym, **vals} for ym, vals in sorted(monthly_map.items())
    ]

    available_months = sorted(
        {
            a.created_at.strftime("%Y-%m")
            for a in EmailAnalysis.query.all()
            if a.created_at
        },
        reverse=True,
    )

    change_field_counts = Counter(
        pc.field_name for pc in PaymentChange.query.filter_by(change_type="changed").all()
    )
    alert_status_counts = Counter(al.status for al in SecurityAlert.query.all())

    return jsonify(
        {
            "summary": {
                "total_emails_analyzed": total,
                "fraudulent_payment_changes": fraud_payment_changes,
                "supplier_impersonation_attempts": impersonation_attempts,
                "high_critical_alerts": high_critical,
                "average_risk_score": avg_risk,
                "resolved_alerts": alert_status_counts.get("resolved", 0),
            },
            "risk_distribution": risk_distribution,
            "monthly_trends": monthly_trends,
            "payment_change_breakdown": [
                {"field": "Bank Account", "count": change_field_counts.get("bank_account", 0)},
                {"field": "IFSC Code", "count": change_field_counts.get("ifsc", 0)},
                {"field": "UPI ID", "count": change_field_counts.get("upi_id", 0)},
            ],
            "available_months": available_months,
            "ml_status": predictor.get_status(),
        }
    )


@reports_bp.get("/export")
@login_required
def export_reports_csv(user):
    month_filter = request.args.get("month", "").strip()
    analyses = EmailAnalysis.query.order_by(EmailAnalysis.created_at.desc()).all()
    if month_filter:
        analyses = [
            a for a in analyses if a.created_at and a.created_at.strftime("%Y-%m") == month_filter
        ]

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Analysis ID",
            "Date (UTC)",
            "Supplier",
            "Sender Email",
            "Reply-To Email",
            "Subject",
            "Risk Score (0-100)",
            "Rule Score",
            "ML Score Contribution",
            "Risk Level",
            "ML Mode",
            "ML Prediction",
            "Payment Change Detected",
            "Impersonation Detected",
            "Status",
            "Summary",
        ]
    )

    for a in analyses:
        writer.writerow(
            [
                sanitize_csv_cell(a.id),
                sanitize_csv_cell(a.created_at.strftime("%Y-%m-%d %H:%M:%S") if a.created_at else ""),
                sanitize_csv_cell(a.supplier_name or "Unlisted"),
                sanitize_csv_cell(a.sender_email),
                sanitize_csv_cell(a.reply_to_email or ""),
                sanitize_csv_cell(a.subject),
                sanitize_csv_cell(a.risk_score),
                sanitize_csv_cell(a.rule_score),
                sanitize_csv_cell(a.ml_score_contribution),
                sanitize_csv_cell(a.risk_level),
                sanitize_csv_cell(a.ml_mode),
                sanitize_csv_cell(a.ml_prediction),
                sanitize_csv_cell("Yes" if a.payment_change_detected else "No"),
                sanitize_csv_cell("Yes" if a.impersonation_detected else "No"),
                sanitize_csv_cell(a.status),
                sanitize_csv_cell(a.summary),
            ]
        )

    log_audit(
        action="REPORT_EXPORTED",
        user_id=user.id,
        resource_type="report",
        details=f"Exported {len(analyses)} rows month={month_filter or 'all'}",
    )

    filename = f"trustshift-report-{month_filter or 'all'}.csv"
    return Response(
        output.getvalue(),
        mimetype="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )

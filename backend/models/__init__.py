from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()

VALID_ROLES = ("Finance Analyst", "Security Analyst", "Administrator")
VALID_RISK_LEVELS = ("LOW", "MEDIUM", "HIGH", "CRITICAL")
VALID_ALERT_STATUSES = ("open", "investigating", "resolved", "dismissed")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def mask_bank_account(value: str | None) -> str:
    if not value:
        return ""
    cleaned = str(value).strip().replace(" ", "").replace("-", "")
    if len(cleaned) <= 4:
        return "*" * len(cleaned)
    return "X" * (len(cleaned) - 4) + cleaned[-4:]


def mask_ifsc(value: str | None) -> str:
    if not value:
        return ""
    cleaned = str(value).strip().upper()
    if len(cleaned) <= 5:
        return cleaned
    return f"{cleaned[:4]}***{cleaned[-2:]}"


def mask_upi(value: str | None) -> str:
    if not value:
        return ""
    cleaned = str(value).strip()
    if "@" not in cleaned:
        return cleaned[:2] + "***" if len(cleaned) > 2 else "***"
    local, handle = cleaned.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "*" * max(1, len(local) - 1)
    else:
        masked_local = local[:2] + "*" * min(6, len(local) - 2)
    return f"{masked_local}@{handle}"


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    company_name = db.Column(db.String(160), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(40), nullable=False, default="Finance Analyst")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(
        db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    suppliers = db.relationship("Supplier", back_populates="creator", lazy="dynamic")
    analyses = db.relationship("EmailAnalysis", back_populates="user", lazy="dynamic")
    notes = db.relationship("InvestigationNote", back_populates="author", lazy="dynamic")
    audit_logs = db.relationship("AuditLog", back_populates="user", lazy="dynamic")

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password, method="scrypt")

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "full_name": self.full_name,
            "email": self.email,
            "company_name": self.company_name,
            "role": self.role,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Supplier(db.Model):
    __tablename__ = "suppliers"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(160), nullable=False, index=True)
    contact_email = db.Column(db.String(255), nullable=True)
    domain = db.Column(db.String(255), nullable=True, index=True)
    trusted_bank_account = db.Column(db.String(64), nullable=True)
    trusted_ifsc = db.Column(db.String(20), nullable=True)
    trusted_upi_id = db.Column(db.String(120), nullable=True)
    typical_payment_amount = db.Column(db.Float, nullable=True)
    currency = db.Column(db.String(10), nullable=False, default="INR")
    contact_phone = db.Column(db.String(40), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    status = db.Column(db.String(32), nullable=False, default="verified")
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(
        db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    creator = db.relationship("User", back_populates="suppliers")
    analyses = db.relationship("EmailAnalysis", back_populates="supplier", lazy="dynamic")
    payment_changes = db.relationship(
        "PaymentChange", back_populates="supplier", lazy="dynamic"
    )
    alerts = db.relationship("SecurityAlert", back_populates="supplier", lazy="dynamic")

    def to_dict(self, include_history_counts: bool = False) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "contact_email": self.contact_email or "",
            "domain": self.domain or "",
            "trusted_bank_account_masked": mask_bank_account(self.trusted_bank_account),
            "has_bank_account": bool(self.trusted_bank_account),
            "trusted_ifsc_masked": mask_ifsc(self.trusted_ifsc),
            "has_ifsc": bool(self.trusted_ifsc),
            "trusted_upi_masked": mask_upi(self.trusted_upi_id),
            "has_upi_id": bool(self.trusted_upi_id),
            "typical_payment_amount": self.typical_payment_amount,
            "currency": self.currency,
            "contact_phone": self.contact_phone or "",
            "notes": self.notes or "",
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_history_counts:
            data["analysis_count"] = self.analyses.count()
            data["payment_change_count"] = self.payment_changes.count()
            data["open_alert_count"] = self.alerts.filter(
                SecurityAlert.status.in_(["open", "investigating"])
            ).count()
        return data


class EmailAnalysis(db.Model):
    __tablename__ = "email_analyses"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    supplier_id = db.Column(
        db.Integer, db.ForeignKey("suppliers.id"), nullable=True, index=True
    )
    supplier_name = db.Column(db.String(160), nullable=True)
    sender_email = db.Column(db.String(255), nullable=False)
    reply_to_email = db.Column(db.String(255), nullable=True)
    subject = db.Column(db.String(500), nullable=False)
    body_excerpt = db.Column(db.Text, nullable=False)
    body_hash = db.Column(db.String(64), nullable=False, index=True)

    risk_score = db.Column(db.Integer, nullable=False, default=0)
    rule_score = db.Column(db.Integer, nullable=False, default=0)
    ml_score_contribution = db.Column(db.Integer, nullable=False, default=0)
    risk_level = db.Column(db.String(20), nullable=False, default="LOW", index=True)

    ml_prediction = db.Column(db.String(32), nullable=False, default="unavailable")
    ml_probability = db.Column(db.Float, nullable=True)
    ml_mode = db.Column(db.String(32), nullable=False, default="demo_untrained")
    ml_model_name = db.Column(db.String(80), nullable=True)

    requested_amount = db.Column(db.Float, nullable=True)
    payment_change_detected = db.Column(db.Boolean, default=False, nullable=False)
    impersonation_detected = db.Column(db.Boolean, default=False, nullable=False)

    indicators_json = db.Column(db.JSON, nullable=False, default=list)
    sender_verification_json = db.Column(db.JSON, nullable=False, default=dict)
    payment_comparison_json = db.Column(db.JSON, nullable=False, default=dict)
    content_analysis_json = db.Column(db.JSON, nullable=False, default=dict)
    behavior_analysis_json = db.Column(db.JSON, nullable=False, default=dict)
    recommendations_json = db.Column(db.JSON, nullable=False, default=list)
    summary = db.Column(db.Text, nullable=False, default="")
    status = db.Column(db.String(32), nullable=False, default="safe")

    created_at = db.Column(
        db.DateTime(timezone=True), default=utcnow, nullable=False, index=True
    )

    user = db.relationship("User", back_populates="analyses")
    supplier = db.relationship("Supplier", back_populates="analyses")
    payment_changes = db.relationship(
        "PaymentChange",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )
    alerts = db.relationship(
        "SecurityAlert",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )

    def to_summary_dict(self) -> dict:
        alert = self.alerts.order_by(SecurityAlert.created_at.desc()).first()
        return {
            "id": self.id,
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier_name or (self.supplier.name if self.supplier else "Unlisted"),
            "sender_email": self.sender_email,
            "reply_to_email": self.reply_to_email or "",
            "subject": self.subject,
            "risk_score": self.risk_score,
            "rule_score": self.rule_score,
            "ml_score_contribution": self.ml_score_contribution,
            "risk_level": self.risk_level,
            "ml_prediction": self.ml_prediction,
            "ml_probability": self.ml_probability,
            "ml_mode": self.ml_mode,
            "payment_change_detected": self.payment_change_detected,
            "impersonation_detected": self.impersonation_detected,
            "requested_amount": self.requested_amount,
            "status": self.status,
            "alert_id": alert.id if alert else None,
            "alert_status": alert.status if alert else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def to_detail_dict(self) -> dict:
        data = self.to_summary_dict()
        data.update(
            {
                "body_excerpt": self.body_excerpt,
                "ml_model_name": self.ml_model_name,
                "indicators": self.indicators_json or [],
                "sender_verification": self.sender_verification_json or {},
                "payment_comparison": self.payment_comparison_json or {},
                "content_analysis": self.content_analysis_json or {},
                "behavior_analysis": self.behavior_analysis_json or {},
                "recommendations": self.recommendations_json or [],
                "summary": self.summary,
                "payment_changes": [pc.to_dict() for pc in self.payment_changes.all()],
                "alerts": [a.to_dict(include_notes=True) for a in self.alerts.all()],
            }
        )
        return data


class PaymentChange(db.Model):
    __tablename__ = "payment_changes"

    id = db.Column(db.Integer, primary_key=True)
    analysis_id = db.Column(
        db.Integer, db.ForeignKey("email_analyses.id"), nullable=False, index=True
    )
    supplier_id = db.Column(
        db.Integer, db.ForeignKey("suppliers.id"), nullable=True, index=True
    )
    field_name = db.Column(db.String(40), nullable=False)
    previous_value_masked = db.Column(db.String(120), nullable=True)
    new_value_masked = db.Column(db.String(120), nullable=False)
    change_type = db.Column(db.String(40), nullable=False, default="changed")
    severity = db.Column(db.String(20), nullable=False, default="high")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    analysis = db.relationship("EmailAnalysis", back_populates="payment_changes")
    supplier = db.relationship("Supplier", back_populates="payment_changes")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "analysis_id": self.analysis_id,
            "supplier_id": self.supplier_id,
            "field_name": self.field_name,
            "previous_value_masked": self.previous_value_masked or "",
            "new_value_masked": self.new_value_masked,
            "change_type": self.change_type,
            "severity": self.severity,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class SecurityAlert(db.Model):
    __tablename__ = "security_alerts"

    id = db.Column(db.Integer, primary_key=True)
    analysis_id = db.Column(
        db.Integer, db.ForeignKey("email_analyses.id"), nullable=False, index=True
    )
    supplier_id = db.Column(
        db.Integer, db.ForeignKey("suppliers.id"), nullable=True, index=True
    )
    title = db.Column(db.String(240), nullable=False)
    description = db.Column(db.Text, nullable=False)
    severity = db.Column(db.String(20), nullable=False, index=True)
    status = db.Column(db.String(32), nullable=False, default="open", index=True)
    assigned_to = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(
        db.DateTime(timezone=True), default=utcnow, nullable=False, index=True
    )
    updated_at = db.Column(
        db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
    resolved_at = db.Column(db.DateTime(timezone=True), nullable=True)

    analysis = db.relationship("EmailAnalysis", back_populates="alerts")
    supplier = db.relationship("Supplier", back_populates="alerts")
    notes = db.relationship(
        "InvestigationNote",
        back_populates="alert",
        cascade="all, delete-orphan",
        order_by="InvestigationNote.created_at.asc()",
    )

    def to_dict(self, include_notes: bool = False) -> dict:
        data = {
            "id": self.id,
            "analysis_id": self.analysis_id,
            "supplier_id": self.supplier_id,
            "supplier_name": self.analysis.supplier_name
            if self.analysis and self.analysis.supplier_name
            else (self.supplier.name if self.supplier else "Unlisted"),
            "email_subject": self.analysis.subject if self.analysis else "",
            "sender_email": self.analysis.sender_email if self.analysis else "",
            "risk_score": self.analysis.risk_score if self.analysis else 0,
            "risk_level": self.analysis.risk_level if self.analysis else self.severity,
            "title": self.title,
            "description": self.description,
            "severity": self.severity,
            "status": self.status,
            "assigned_to": self.assigned_to,
            "notes_count": len(self.notes),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "resolved_at": self.resolved_at.isoformat() if self.resolved_at else None,
        }
        if include_notes:
            data["notes"] = [n.to_dict() for n in self.notes]
        return data


class InvestigationNote(db.Model):
    __tablename__ = "investigation_notes"

    id = db.Column(db.Integer, primary_key=True)
    alert_id = db.Column(
        db.Integer, db.ForeignKey("security_alerts.id"), nullable=False, index=True
    )
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    note = db.Column(db.Text, nullable=False)
    status_at_time = db.Column(db.String(32), nullable=False, default="investigating")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    alert = db.relationship("SecurityAlert", back_populates="notes")
    author = db.relationship("User", back_populates="notes")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "alert_id": self.alert_id,
            "user_id": self.user_id,
            "author_name": self.author.full_name if self.author else "Unknown",
            "author_role": self.author.role if self.author else "",
            "note": self.note,
            "status_at_time": self.status_at_time,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    action = db.Column(db.String(80), nullable=False, index=True)
    resource_type = db.Column(db.String(60), nullable=True)
    resource_id = db.Column(db.String(60), nullable=True)
    ip_address = db.Column(db.String(64), nullable=True)
    details = db.Column(db.String(500), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    user = db.relationship("User", back_populates="audit_logs")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "action": self.action,
            "resource_type": self.resource_type,
            "resource_id": self.resource_id,
            "ip_address": self.ip_address,
            "details": self.details,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

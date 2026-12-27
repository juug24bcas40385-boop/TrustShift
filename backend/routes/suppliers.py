from flask import Blueprint, jsonify, request
from detection.utils import extract_domain, normalize_account, normalize_ifsc, normalize_upi
from models import EmailAnalysis, PaymentChange, SecurityAlert, Supplier, db
from services.security import log_audit, login_required, roles_required
from services.validators import (
    BANK_ACC_PATTERN,
    IFSC_PATTERN,
    UPI_PATTERN,
    is_valid_email,
    parse_optional_float,
)

suppliers_bp = Blueprint("suppliers", __name__, url_prefix="/api/suppliers")


@suppliers_bp.get("")
@login_required
def list_suppliers(user):
    search = request.args.get("q", "").strip().lower()
    query = Supplier.query
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            db.or_(
                db.func.lower(Supplier.name).like(like_term),
                db.func.lower(Supplier.domain).like(like_term),
                db.func.lower(Supplier.contact_email).like(like_term),
            )
        )
    suppliers = query.order_by(Supplier.name.asc()).all()
    return jsonify(
        {
            "suppliers": [s.to_dict(include_history_counts=True) for s in suppliers],
            "total": len(suppliers),
        }
    )


@suppliers_bp.get("/<int:supplier_id>")
@login_required
def get_supplier(user, supplier_id: int):
    supplier = db.session.get(Supplier, supplier_id)
    if not supplier:
        return jsonify({"error": "Supplier not found."}), 404

    data = supplier.to_dict(include_history_counts=True)
    analyses = (
        supplier.analyses.order_by(EmailAnalysis.created_at.desc()).limit(25).all()
    )
    changes = (
        supplier.payment_changes.order_by(PaymentChange.created_at.desc()).limit(25).all()
    )
    alerts = supplier.alerts.order_by(SecurityAlert.created_at.desc()).limit(20).all()

    data["history"] = {
        "analyses": [a.to_summary_dict() for a in analyses],
        "payment_changes": [c.to_dict() for c in changes],
        "alerts": [al.to_dict() for al in alerts],
    }
    return jsonify(data)


@suppliers_bp.post("")
@login_required
def create_supplier(user):
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    contact_email = str(data.get("contact_email", "")).strip().lower()
    domain = str(data.get("domain", "")).strip().lower()
    bank_acc = normalize_account(data.get("trusted_bank_account"))
    ifsc = normalize_ifsc(data.get("trusted_ifsc"))
    upi = normalize_upi(data.get("trusted_upi_id"))
    currency = str(data.get("currency", "INR")).strip().upper()[:10] or "INR"
    contact_phone = str(data.get("contact_phone", "")).strip()[:40]
    notes = str(data.get("notes", "")).strip()[:1000]
    status = str(data.get("status", "verified")).strip().lower()

    errors = {}
    if len(name) < 2 or len(name) > 160:
        errors["name"] = "Supplier name must be between 2 and 160 characters."
    if contact_email and not is_valid_email(contact_email):
        errors["contact_email"] = "Enter a valid contact email."
    if bank_acc and not BANK_ACC_PATTERN.match(bank_acc):
        errors["trusted_bank_account"] = "Bank account number must contain 6 to 22 digits."
    if ifsc and not IFSC_PATTERN.match(ifsc):
        errors["trusted_ifsc"] = "Invalid IFSC format (expected e.g., HDFC0001234)."
    if upi and not UPI_PATTERN.match(upi):
        errors["trusted_upi_id"] = "Invalid UPI ID format (expected e.g., name@okaxis)."
    if status not in ("verified", "pending"):
        status = "verified"

    typical_amt, amt_err = parse_optional_float(data.get("typical_payment_amount"))
    if amt_err:
        errors["typical_payment_amount"] = amt_err

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    if not domain and contact_email:
        domain = extract_domain(contact_email)

    supplier = Supplier(
        name=name,
        contact_email=contact_email or None,
        domain=domain or None,
        trusted_bank_account=bank_acc or None,
        trusted_ifsc=ifsc or None,
        trusted_upi_id=upi or None,
        typical_payment_amount=typical_amt,
        currency=currency,
        contact_phone=contact_phone or None,
        notes=notes or None,
        status=status,
        created_by=user.id,
    )
    db.session.add(supplier)
    db.session.commit()

    log_audit(
        action="SUPPLIER_CREATED",
        user_id=user.id,
        resource_type="supplier",
        resource_id=supplier.id,
        details=f"Created supplier={supplier.name} status={supplier.status}",
    )

    return jsonify(supplier.to_dict(include_history_counts=True)), 201


@suppliers_bp.put("/<int:supplier_id>")
@login_required
def update_supplier(user, supplier_id: int):
    supplier = db.session.get(Supplier, supplier_id)
    if not supplier:
        return jsonify({"error": "Supplier not found."}), 404

    data = request.get_json(silent=True) or {}
    errors = {}

    if "name" in data:
        name = str(data.get("name", "")).strip()
        if len(name) < 2 or len(name) > 160:
            errors["name"] = "Supplier name must be between 2 and 160 characters."
        else:
            supplier.name = name

    if "contact_email" in data:
        ce = str(data.get("contact_email", "")).strip().lower()
        if ce and not is_valid_email(ce):
            errors["contact_email"] = "Enter a valid contact email."
        else:
            supplier.contact_email = ce or None

    if "domain" in data:
        dom = str(data.get("domain", "")).strip().lower()
        supplier.domain = extract_domain(dom) if dom else None

    # Only overwrite sensitive financial fields if user explicitly supplies a non-empty value
    if "trusted_bank_account" in data:
        raw = str(data.get("trusted_bank_account", "")).strip()
        if raw:
            bank_acc = normalize_account(raw)
            if not BANK_ACC_PATTERN.match(bank_acc):
                errors["trusted_bank_account"] = "Bank account number must contain 6 to 22 digits."
            else:
                supplier.trusted_bank_account = bank_acc

    if "trusted_ifsc" in data:
        raw = str(data.get("trusted_ifsc", "")).strip()
        if raw:
            ifsc = normalize_ifsc(raw)
            if not IFSC_PATTERN.match(ifsc):
                errors["trusted_ifsc"] = "Invalid IFSC format (expected e.g., HDFC0001234)."
            else:
                supplier.trusted_ifsc = ifsc

    if "trusted_upi_id" in data:
        raw = str(data.get("trusted_upi_id", "")).strip()
        if raw:
            upi = normalize_upi(raw)
            if not UPI_PATTERN.match(upi):
                errors["trusted_upi_id"] = "Invalid UPI ID format (expected e.g., name@okaxis)."
            else:
                supplier.trusted_upi_id = upi

    if "typical_payment_amount" in data:
        amt, amt_err = parse_optional_float(data.get("typical_payment_amount"))
        if amt_err:
            errors["typical_payment_amount"] = amt_err
        else:
            supplier.typical_payment_amount = amt

    if "currency" in data:
        supplier.currency = str(data.get("currency", "INR")).strip().upper()[:10] or "INR"
    if "contact_phone" in data:
        supplier.contact_phone = str(data.get("contact_phone", "")).strip()[:40] or None
    if "notes" in data:
        supplier.notes = str(data.get("notes", "")).strip()[:1000] or None
    if "status" in data and str(data["status"]).lower() in ("verified", "pending"):
        supplier.status = str(data["status"]).lower()

    if errors:
        db.session.rollback()
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    db.session.commit()

    log_audit(
        action="SUPPLIER_UPDATED",
        user_id=user.id,
        resource_type="supplier",
        resource_id=supplier.id,
        details=f"Updated supplier={supplier.name}",
    )

    return jsonify(supplier.to_dict(include_history_counts=True))


@suppliers_bp.delete("/<int:supplier_id>")
@roles_required("Administrator", "Security Analyst", "Finance Analyst")
def delete_supplier(user, supplier_id: int):
    supplier = db.session.get(Supplier, supplier_id)
    if not supplier:
        return jsonify({"error": "Supplier not found."}), 404

    sup_name = supplier.name
    # Preserve historical analyses/alerts while unlinking supplier FK safely
    EmailAnalysis.query.filter_by(supplier_id=supplier.id).update({"supplier_id": None})
    PaymentChange.query.filter_by(supplier_id=supplier.id).update({"supplier_id": None})
    SecurityAlert.query.filter_by(supplier_id=supplier.id).update({"supplier_id": None})
    db.session.delete(supplier)
    db.session.commit()

    log_audit(
        action="SUPPLIER_DELETED",
        user_id=user.id,
        resource_type="supplier",
        resource_id=supplier_id,
        details=f"Deleted supplier={sup_name}",
    )

    return jsonify({"message": "Supplier deleted successfully."})

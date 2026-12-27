import io
import csv
import pytest
from app import create_app
from config import TestConfig
from detection.engine import run_fraud_detection
from detection.risk_scorer import calculate_risk_score, classify_risk
from models import db, Supplier


@pytest.fixture
def client():
    app = create_app(TestConfig)
    with app.app_context():
        db.create_all()
        yield app.test_client()
        db.session.remove()
        db.drop_all()


def _register_and_login(client, email="analyst@acme.com", role="Security Analyst"):
    r = client.post(
        "/api/auth/register",
        json={
            "full_name": "Priya Nair",
            "email": email,
            "company_name": "Acme Finance",
            "password": "Password123",
            "confirm_password": "Password123",
            "role": role,
        },
    )
    assert r.status_code == 201
    r = client.post(
        "/api/auth/login",
        json={"email": email, "password": "Password123"},
    )
    assert r.status_code == 200
    return r.get_json()


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json()["status"] == "ok"


def test_auth_flow_and_protection(client):
    # Unauthenticated dashboard access is blocked
    assert client.get("/api/dashboard/stats").status_code == 401
    assert client.get("/api/suppliers").status_code == 401

    _register_and_login(client)

    # Duplicate email prevented
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Other User",
            "email": "analyst@acme.com",
            "company_name": "Acme Finance",
            "password": "Password123",
            "confirm_password": "Password123",
            "role": "Finance Analyst",
        },
    )
    assert dup.status_code == 409

    # Authenticated dashboard shows zero/empty state honestly
    stats = client.get("/api/dashboard/stats").get_json()
    assert stats["kpis"]["total_emails_analyzed"] == 0
    assert stats["kpis"]["high_risk_emails"] == 0
    assert stats["kpis"]["verified_suppliers"] == 0

    # Logout works
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/dashboard/stats").status_code == 401


def test_detection_engine_bank_change_and_deduplication():
    res = run_fraud_detection(
        sender_email="accounts@suppller.com",
        reply_to_email="payments@gmail.com",
        subject="Urgent: Updated Bank Account for Rs 50,000 Payment",
        body=(
            "Dear Accounts Team, We have updated our bank account. "
            "Please send all future payments to this new account number 987654321012 "
            "IFSC HDFC0009911 immediately today. Do not call our office."
        ),
        supplier_name="Supplier Corp",
        prev_bank_account="123456789012",
        prev_ifsc="SBIN0001234",
        prev_upi_id="supplier@okaxis",
        new_upi_id="fraud@paytm",
    )
    assert res["risk_level"] in ("HIGH", "CRITICAL")
    assert res["risk_score"] >= 80
    assert res["payment_change_detected"] is True
    assert res["impersonation_detected"] is True

    codes = [i["code"] for i in res["indicators"]]
    assert "BANK_ACCOUNT_CHANGED" in codes
    assert "IFSC_MISMATCH" in codes
    assert "UPI_ID_CHANGED" in codes
    assert "REPLY_TO_DOMAIN_MISMATCH" in codes
    # Generic bank change phrase should be suppressed to prevent double counting
    assert "BANK_CHANGE_PHRASES" not in codes
    assert "BANK_CHANGE_PHRASES" in res["suppressed_duplicates"]


def test_detection_engine_legitimate_email():
    res = run_fraud_detection(
        sender_email="billing@trustedvendor.com",
        reply_to_email="billing@trustedvendor.com",
        subject="Monthly Invoice INV-2026-09",
        body=(
            "Hello Accounts Team, Please find attached our monthly maintenance invoice "
            "for Rs 50,000 payable on net-30 terms. Our existing payment records remain unchanged."
        ),
        supplier_name="Trusted Vendor",
        prev_bank_account="123456789012",
        new_bank_account="123456789012",
        prev_ifsc="HDFC0001234",
        new_ifsc="HDFC0001234",
    )
    assert res["risk_level"] == "LOW"
    assert res["risk_score"] < 30
    assert res["payment_change_detected"] is False


def test_risk_thresholds_and_dedup():
    assert classify_risk(0) == "LOW"
    assert classify_risk(29) == "LOW"
    assert classify_risk(30) == "MEDIUM"
    assert classify_risk(59) == "MEDIUM"
    assert classify_risk(60) == "HIGH"
    assert classify_risk(79) == "HIGH"
    assert classify_risk(80) == "CRITICAL"
    assert classify_risk(100) == "CRITICAL"

    scored = calculate_risk_score(
        [
            {"code": "BANK_ACCOUNT_CHANGED", "title": "A"},
            {"code": "BANK_ACCOUNT_CHANGED", "title": "Duplicate"},
            {"code": "BANK_CHANGE_PHRASES", "title": "Overlapping"},
        ]
    )
    assert len(scored["indicators"]) == 1
    assert scored["risk_score"] == 38


def test_end_to_end_supplier_analysis_alert_and_csv(client):
    _register_and_login(client)

    # Create supplier
    sup_res = client.post(
        "/api/suppliers",
        json={
            "name": "Apex Logistics",
            "contact_email": "billing@apexlogistics.in",
            "domain": "apexlogistics.in",
            "trusted_bank_account": "112233445566",
            "trusted_ifsc": "HDFC0001234",
            "trusted_upi_id": "apex@okhdfcbank",
            "typical_payment_amount": 50000,
            "currency": "INR",
        },
    )
    assert sup_res.status_code == 201
    sup = sup_res.get_json()
    # Sensitive details must be masked
    assert "112233445566" not in str(sup)
    assert sup["trusted_bank_account_masked"].endswith("5566")

    # Analyze impersonated bank-change email referencing that supplier
    ana_res = client.post(
        "/api/analyze-email",
        json={
            "supplier_id": sup["id"],
            "sender_email": "billing@apex-logistics.in",
            "reply_to_email": "accounts.apex@gmail.com",
            "subject": "=SUM(1,1) Urgent Bank Update",
            "body": (
                "Dear Accounts Team, We have updated our bank account. "
                "Please transfer INR 150000 today to account 998877665544 IFSC ICIC0009988. "
                "Do not call to verify."
            ),
        },
    )
    assert ana_res.status_code == 201
    analysis = ana_res.get_json()
    assert analysis["risk_level"] == "CRITICAL"
    assert analysis["generated_alert_id"] is not None

    # Update alert status and add investigation note
    alert_id = analysis["generated_alert_id"]
    upd = client.put(
        f"/api/alerts/{alert_id}/status",
        json={"status": "investigating", "note": "Called trusted phone; supplier denied change."},
    )
    assert upd.status_code == 200
    assert upd.get_json()["status"] == "investigating"
    assert len(upd.get_json()["notes"]) == 1

    # Export CSV and check formula injection is neutralized
    csv_res = client.get("/api/reports/export")
    assert csv_res.status_code == 200
    text = csv_res.data.decode("utf-8")
    rows = list(csv.reader(io.StringIO(text)))
    assert len(rows) == 2
    assert rows[1][5].startswith("'=SUM")

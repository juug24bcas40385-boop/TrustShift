from flask import Blueprint, jsonify, request, session
from models import VALID_ROLES, User, db
from services.security import ensure_csrf_token, get_current_user, log_audit
from services.validators import is_valid_email, validate_password

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.get("/csrf")
def get_csrf():
    token = ensure_csrf_token()
    return jsonify({"csrf_token": token})


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    company_name = str(data.get("company_name", "")).strip()
    password = data.get("password", "")
    confirm_password = data.get("confirm_password", "")
    role = str(data.get("role", "Finance Analyst")).strip()

    errors = {}
    if len(full_name) < 2 or len(full_name) > 120:
        errors["full_name"] = "Full name must be between 2 and 120 characters."
    if not is_valid_email(email):
        errors["email"] = "Please enter a valid work email address."
    if len(company_name) < 2 or len(company_name) > 160:
        errors["company_name"] = "Company name must be between 2 and 160 characters."
    pw_ok, pw_msg = validate_password(password)
    if not pw_ok:
        errors["password"] = pw_msg
    if confirm_password != password:
        errors["confirm_password"] = "Passwords do not match."
    if role not in VALID_ROLES:
        errors["role"] = f"Role must be one of: {', '.join(VALID_ROLES)}."

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    if User.query.filter_by(email=email).first():
        return (
            jsonify(
                {
                    "error": "An account with this work email already exists.",
                    "fields": {"email": "This email is already registered."},
                }
            ),
            409,
        )

    user = User(
        full_name=full_name,
        email=email,
        company_name=company_name,
        role=role,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    log_audit(
        action="USER_REGISTERED",
        user_id=user.id,
        resource_type="user",
        resource_id=user.id,
        details=f"Registered role={role}",
    )

    return (
        jsonify(
            {
                "message": "Account created successfully. Please log in.",
                "user": user.to_dict(),
            }
        ),
        201,
    )


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")
    remember = bool(data.get("remember", False))

    if not is_valid_email(email) or not password:
        return jsonify({"error": "Please enter a valid email address and password."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.is_active or not user.check_password(password):
        log_audit(
            action="LOGIN_FAILED",
            resource_type="user",
            details=f"Failed login attempt for email domain={email.split('@', 1)[-1] if '@' in email else 'unknown'}",
        )
        return jsonify({"error": "Invalid email or password."}), 401

    # Regenerate session to mitigate session fixation
    session.clear()
    session["user_id"] = user.id
    session.permanent = remember
    csrf_token = ensure_csrf_token()

    log_audit(
        action="LOGIN_SUCCESS",
        user_id=user.id,
        resource_type="user",
        resource_id=user.id,
        details="User authenticated",
    )

    return jsonify(
        {
            "message": "Login successful.",
            "user": user.to_dict(),
            "csrf_token": csrf_token,
        }
    )


@auth_bp.post("/logout")
def logout():
    user = get_current_user()
    if user:
        log_audit(
            action="LOGOUT",
            user_id=user.id,
            resource_type="user",
            resource_id=user.id,
            details="User logged out",
        )
    session.clear()
    csrf_token = ensure_csrf_token()
    return jsonify({"message": "Logged out successfully.", "csrf_token": csrf_token})


@auth_bp.get("/me")
def me():
    user = get_current_user()
    csrf_token = ensure_csrf_token()
    if not user:
        return jsonify({"authenticated": False, "user": None, "csrf_token": csrf_token}), 401
    return jsonify({"authenticated": True, "user": user.to_dict(), "csrf_token": csrf_token})


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    if not is_valid_email(email):
        return jsonify({"error": "Please provide a valid email address."}), 400
    # Generic non-enumerating response; no SMTP server configured in local deployment
    log_audit(
        action="PASSWORD_RESET_REQUESTED",
        resource_type="user",
        details="Password reset guidance requested (SMTP not configured)",
    )
    return jsonify(
        {
            "message": (
                "If an account exists for that email, contact your TrustShift Administrator "
                "to reset your password. Automated email delivery (SMTP) is not configured "
                "in this self-hosted instance."
            )
        }
    )

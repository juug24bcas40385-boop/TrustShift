import hmac
import secrets
from functools import wraps
from flask import jsonify, request, session
from models import AuditLog, User, db

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def ensure_csrf_token() -> str:
    token = session.get("csrf_token")
    if not token or not isinstance(token, str):
        token = secrets.token_urlsafe(32)
        session["csrf_token"] = token
    return token


def verify_csrf_token() -> bool:
    expected = session.get("csrf_token")
    provided = request.headers.get("X-CSRF-Token", "")
    if not expected or not provided:
        return False
    return hmac.compare_digest(expected, provided)


def get_current_user() -> User | None:
    user_id = session.get("user_id")
    if not user_id:
        return None
    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        session.clear()
        return None
    return user


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if not user:
            return jsonify({"error": "Authentication required. Please log in."}), 401
        return fn(user, *args, **kwargs)

    return wrapper


def roles_required(*allowed_roles: str):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = get_current_user()
            if not user:
                return jsonify({"error": "Authentication required. Please log in."}), 401
            if user.role not in allowed_roles:
                return (
                    jsonify(
                        {
                            "error": "Forbidden. You do not have permission to perform this action.",
                            "required_roles": list(allowed_roles),
                        }
                    ),
                    403,
                )
            return fn(user, *args, **kwargs)

        return wrapper

    return decorator


def log_audit(
    action: str,
    user_id: int | None = None,
    resource_type: str | None = None,
    resource_id: str | int | None = None,
    details: str | None = None,
) -> None:
    """Persist an audit log record without storing sensitive credentials or bank numbers."""
    try:
        ip = request.headers.get("X-Forwarded-For", request.remote_addr or "")
        ip = ip.split(",")[0].strip()[:64] if ip else None
        entry = AuditLog(
            user_id=user_id,
            action=action[:80],
            resource_type=resource_type[:60] if resource_type else None,
            resource_id=str(resource_id)[:60] if resource_id is not None else None,
            ip_address=ip,
            details=(details or "")[:500] or None,
        )
        db.session.add(entry)
        db.session.commit()
    except Exception:
        db.session.rollback()

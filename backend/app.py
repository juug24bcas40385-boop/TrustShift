import os
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix

from config import Config
from models import db
from routes.alerts import alerts_bp
from routes.analysis import analysis_bp
from routes.auth import auth_bp
from routes.dashboard import dashboard_bp
from routes.ml_info import ml_bp
from routes.reports import reports_bp
from routes.suppliers import suppliers_bp
from services.security import SAFE_METHODS, verify_csrf_token

CSRF_EXEMPT_ENDPOINTS = {
    "auth.login",
    "auth.register",
    "auth.forgot_password",
    "health",
}


def create_app(config_class=Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)

    if not app.config.get("TESTING"):
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    db.init_app(app)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["ALLOWED_ORIGINS"]}},
        supports_credentials=True,
        allow_headers=["Content-Type", "X-CSRF-Token"],
        expose_headers=["Content-Disposition"],
    )

    limiter = Limiter(
        key_func=get_remote_address,
        app=app,
        default_limits=["300 per hour", "60 per minute"],
        storage_uri=app.config.get("RATELIMIT_STORAGE_URI", "memory://"),
        enabled=app.config.get("RATELIMIT_ENABLED", True),
    )

    # Register blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(analysis_bp)
    app.register_blueprint(suppliers_bp)
    app.register_blueprint(alerts_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(ml_bp)

    # Tighter rate limits on sensitive auth endpoints
    limiter.limit("15 per minute")(app.view_functions["auth.login"])
    limiter.limit("10 per minute")(app.view_functions["auth.register"])
    limiter.limit("30 per minute")(app.view_functions["analysis.analyze_email"])

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "TrustShift API"})

    @app.before_request
    def enforce_csrf():
        if request.method in SAFE_METHODS:
            return None
        if app.config.get("TESTING") and not app.config.get("WTF_CSRF_ENABLED", True):
            return None
        if request.endpoint in CSRF_EXEMPT_ENDPOINTS:
            return None
        if request.path.startswith("/api/"):
            if not verify_csrf_token():
                return (
                    jsonify(
                        {
                            "error": "Invalid or missing CSRF token. Refresh the page and try again."
                        }
                    ),
                    403,
                )
        return None

    @app.after_request
    def apply_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; frame-ancestors 'none'; base-uri 'self'"
        )
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(413)
    def handle_file_too_large(_err):
        return jsonify({"error": "Request payload is too large."}), 413

    @app.errorhandler(429)
    def handle_rate_limit(_err):
        return jsonify({"error": "Too many requests. Please slow down and try again shortly."}), 429

    @app.errorhandler(HTTPException)
    def handle_http_exception(err):
        return jsonify({"error": err.description or "Request error."}), err.code

    @app.errorhandler(Exception)
    def handle_unexpected_error(_err):
        db.session.rollback()
        return jsonify({"error": "An internal server error occurred."}), 500

    with app.app_context():
        db.create_all()

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="127.0.0.1", port=port, debug=app.config.get("DEBUG", False))

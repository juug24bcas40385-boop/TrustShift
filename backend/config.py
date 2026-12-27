import os
import secrets
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _load_or_create_dev_secret() -> str:
    """Use SECRET_KEY from env, or persist a random local dev secret (never hardcoded)."""
    env_key = os.environ.get("SECRET_KEY", "").strip()
    if env_key and env_key != "replace-with-a-long-random-secret-key-at-least-32-chars":
        return env_key

    secret_file = BASE_DIR / "database" / ".dev_secret_key"
    secret_file.parent.mkdir(parents=True, exist_ok=True)
    if secret_file.exists():
        stored = secret_file.read_text(encoding="utf-8").strip()
        if len(stored) >= 32:
            return stored

    generated = secrets.token_hex(32)
    try:
        secret_file.write_text(generated, encoding="utf-8")
        try:
            os.chmod(secret_file, 0o600)
        except OSError:
            pass
    except OSError:
        pass
    return generated


def _resolve_database_uri() -> str:
    raw = os.environ.get("DATABASE_URL", "").strip()
    db_dir = BASE_DIR / "database"
    db_dir.mkdir(parents=True, exist_ok=True)
    if not raw:
        return f"sqlite:///{(db_dir / 'trustshift.db').as_posix()}"
    # Render / Railway sometimes supply legacy postgres:// URIs
    if raw.startswith("postgres://"):
        return raw.replace("postgres://", "postgresql://", 1)
    if raw.startswith("sqlite:///") and not raw.startswith("sqlite:////"):
        rel_path = raw.replace("sqlite:///", "", 1)
        abs_path = (BASE_DIR / rel_path).resolve()
        abs_path.parent.mkdir(parents=True, exist_ok=True)
        return f"sqlite:///{abs_path.as_posix()}"
    return raw


class Config:
    FLASK_ENV = os.environ.get("FLASK_ENV", "development")
    DEBUG = FLASK_ENV == "development"
    TESTING = False

    SECRET_KEY = _load_or_create_dev_secret()
    SQLALCHEMY_DATABASE_URI = _resolve_database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Session & cookie hardening
    SESSION_COOKIE_NAME = "trustshift_session"
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = os.environ.get("SESSION_COOKIE_SAMESITE", "Lax")
    SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE", "false").lower() == "true"
    PERMANENT_SESSION_LIFETIME = timedelta(hours=12)
    REMEMBER_COOKIE_DURATION = timedelta(days=14)

    # CORS (strip trailing slashes so origin matching is exact)
    ALLOWED_ORIGINS = [
        origin.strip().rstrip("/")
        for origin in os.environ.get(
            "ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    # Request limits
    MAX_CONTENT_LENGTH = int(os.environ.get("MAX_CONTENT_LENGTH_MB", "2")) * 1024 * 1024
    MAX_EMAIL_BODY_CHARS = 25000

    # Rate limiting (memory storage for local dev; swap to Redis in production)
    RATELIMIT_STORAGE_URI = os.environ.get("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True

    # ML artifacts path
    ML_DIR = BASE_DIR / "ml"
    ML_MODEL_PATH = ML_DIR / "model.joblib"
    ML_VECTORIZER_PATH = ML_DIR / "vectorizer.joblib"
    ML_METRICS_PATH = ML_DIR / "metrics.json"
    ML_DATASET_PATH = ML_DIR / "dataset.csv"


class TestConfig(Config):
    TESTING = True
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SESSION_COOKIE_SECURE = False
    RATELIMIT_ENABLED = False
    WTF_CSRF_ENABLED = False
    SECRET_KEY = secrets.token_hex(32)

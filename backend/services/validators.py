import re

EMAIL_PATTERN = re.compile(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$")
IFSC_PATTERN = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")
UPI_PATTERN = re.compile(r"^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z0-9.\-_]{2,40}$")
BANK_ACC_PATTERN = re.compile(r"^[0-9]{6,22}$")


def is_valid_email(value: str | None) -> bool:
    if not value or len(value) > 255:
        return False
    return bool(EMAIL_PATTERN.match(value.strip()))


def validate_password(password: str | None) -> tuple[bool, str]:
    if not password or len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if len(password) > 128:
        return False, "Password is too long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must include at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must include at least one lowercase letter."
    if not re.search(r"[0-9]", password):
        return False, "Password must include at least one number."
    return True, ""


def sanitize_csv_cell(value) -> str:
    """Neutralize CSV formula injection (Excel/Sheets)."""
    if value is None:
        return ""
    s = str(value).replace("\r", " ").replace("\n", " ")
    if s and s[0] in ("=", "+", "-", "@", "\t"):
        return "'" + s
    return s


def parse_optional_float(value) -> tuple[float | None, str | None]:
    if value is None or str(value).strip() == "":
        return None, None
    try:
        cleaned = str(value).replace(",", "").strip()
        num = float(cleaned)
        if num < 0 or num > 1_000_000_000:
            return None, "Amount must be between 0 and 1,000,000,000."
        return num, None
    except ValueError:
        return None, "Invalid numeric amount."

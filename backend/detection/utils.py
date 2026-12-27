import re
from models import mask_bank_account, mask_ifsc, mask_upi

__all__ = [
    "mask_bank_account",
    "mask_ifsc",
    "mask_upi",
    "normalize_account",
    "normalize_ifsc",
    "normalize_upi",
    "extract_email_address",
    "extract_domain",
    "sanitize_plain_text",
]

EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")


def normalize_account(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"[\s\-]", "", str(value).strip())


def normalize_ifsc(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"\s+", "", str(value).strip().upper())


def normalize_upi(value: str | None) -> str:
    if not value:
        return ""
    return str(value).strip().lower()


def extract_email_address(raw: str | None) -> str:
    if not raw:
        return ""
    match = EMAIL_RE.search(str(raw).strip())
    return match.group(0).lower() if match else str(raw).strip().lower()


def extract_domain(email_or_domain: str | None) -> str:
    if not email_or_domain:
        return ""
    addr = extract_email_address(email_or_domain)
    if "@" in addr:
        return addr.split("@", 1)[1].lower().strip(".")
    return addr.lower().strip(".")


def sanitize_plain_text(value: str | None, max_len: int = 25000) -> str:
    if not value:
        return ""
    cleaned = str(value).replace("\x00", "")
    # Strip ASCII control characters except newline and tab
    cleaned = re.sub(r"[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]", "", cleaned)
    return cleaned[:max_len].strip()

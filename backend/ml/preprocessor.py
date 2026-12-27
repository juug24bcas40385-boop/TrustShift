import re

URL_RE = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")
IFSC_RE = re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", re.IGNORECASE)
CURRENCY_RE = re.compile(r"(?:₹|rs\.?|inr|\$|usd)\s*[0-9][0-9,]*(?:\.\d{1,2})?", re.IGNORECASE)
LONG_NUM_RE = re.compile(r"\b\d{8,18}\b")


def preprocess_email_text(text: str) -> str:
    """Clean and normalize email text while preserving semantic BEC signals."""
    if not text or not isinstance(text, str):
        return ""
    cleaned = text.lower()
    cleaned = URL_RE.sub(" url_token ", cleaned)
    cleaned = EMAIL_RE.sub(" email_token ", cleaned)
    cleaned = IFSC_RE.sub(" ifsc_token ", cleaned)
    cleaned = CURRENCY_RE.sub(" amount_token ", cleaned)
    cleaned = LONG_NUM_RE.sub(" account_num_token ", cleaned)
    cleaned = re.sub(r"[^a-z0-9_\s]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned

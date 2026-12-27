import re

# Matches amounts like ₹50,000, Rs. 1,50,000, INR 75000, $12,500.00
AMOUNT_PATTERNS = [
    re.compile(r"(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.\d{1,2})?)", re.IGNORECASE),
    re.compile(r"(?:\$|usd)\s*([0-9][0-9,]*(?:\.\d{1,2})?)", re.IGNORECASE),
]


def extract_payment_amount(text: str) -> float | None:
    if not text:
        return None
    amounts = []
    for pat in AMOUNT_PATTERNS:
        for raw in pat.findall(text):
            cleaned = raw.replace(",", "")
            try:
                val = float(cleaned)
                if 1 <= val <= 1_000_000_000:
                    amounts.append(val)
            except ValueError:
                continue
    return max(amounts) if amounts else None


def analyze_payment_behavior(
    subject: str,
    body: str,
    requested_amount: float | None = None,
    supplier=None,
    payment_change_detected: bool = False,
    has_urgency: bool = False,
) -> dict:
    full_text = f"{subject}\n{body}"
    extracted_amount = extract_payment_amount(full_text)
    effective_amount = requested_amount if requested_amount is not None else extracted_amount

    typical_amount = (
        float(supplier.typical_payment_amount)
        if supplier and supplier.typical_payment_amount is not None and supplier.typical_payment_amount > 0
        else None
    )

    indicators = []
    ratio = None
    unusual_amount = False

    if effective_amount is not None and typical_amount is not None:
        ratio = round(effective_amount / typical_amount, 2)
        if ratio >= 2.0:
            unusual_amount = True
            indicators.append(
                {
                    "code": "UNUSUAL_PAYMENT_AMOUNT",
                    "module": "payment_behavior",
                    "severity": "high" if ratio >= 3.0 else "medium",
                    "title": "Requested payment amount is significantly higher than normal",
                    "detail": (
                        f"Requested amount ({supplier.currency} {effective_amount:,.2f}) is {ratio}x "
                        f"the supplier's typical payment ({supplier.currency} {typical_amount:,.2f})."
                    ),
                }
            )
        elif ratio >= 1.5:
            unusual_amount = True
            indicators.append(
                {
                    "code": "ELEVATED_PAYMENT_AMOUNT",
                    "module": "payment_behavior",
                    "severity": "low",
                    "title": "Requested payment amount is above typical supplier baseline",
                    "detail": (
                        f"Requested amount ({supplier.currency} {effective_amount:,.2f}) is {ratio}x "
                        f"the supplier's typical amount ({supplier.currency} {typical_amount:,.2f})."
                    ),
                }
            )

    if payment_change_detected and has_urgency:
        indicators.append(
            {
                "code": "URGENT_PAYMENT_CHANGE_COMBO",
                "module": "payment_behavior",
                "severity": "high",
                "title": "Sudden payment-detail change combined with urgency",
                "detail": (
                    "High-confidence BEC behavioral pattern: requesting changed banking details "
                    "while pressuring the finance team for immediate execution."
                ),
            }
        )

    return {
        "extracted_amount": extracted_amount,
        "effective_amount": effective_amount,
        "typical_payment_amount": typical_amount,
        "amount_ratio": ratio,
        "unusual_amount": unusual_amount,
        "currency": supplier.currency if supplier else "INR",
        "indicators": indicators,
    }

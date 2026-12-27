import re
from detection.utils import (
    mask_bank_account,
    mask_ifsc,
    mask_upi,
    normalize_account,
    normalize_ifsc,
    normalize_upi,
)

# IFSC format: 4 uppercase letters, '0', 6 alphanumeric chars
IFSC_REGEX = re.compile(r"\b([A-Z]{4}0[A-Z0-9]{6})\b", re.IGNORECASE)

# Bank account numbers: 9 to 18 digits, preferring labeled contexts
LABELED_ACCOUNT_REGEX = re.compile(
    r"(?:account(?:\s*(?:no|number|#))?|a/c(?:\s*(?:no|number))?|acct(?:\s*(?:no|number))?)"
    r"[\s:.\-]*([0-9][0-9\s\-]{7,20}[0-9])",
    re.IGNORECASE,
)
GENERIC_ACCOUNT_REGEX = re.compile(r"\b(\d{9,18})\b")

# UPI IDs: common PSP handles or explicitly labeled UPI strings
KNOWN_UPI_HANDLES = (
    r"okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|sbi|hdfcbank|"
    r"icici|kotak|fbl|jupiteraxis|sliceaxis|postbank|barodampay|axisb|pnb|"
    r"indus|yesbank|hsbc|citi|dbs|airtel|jio|waicici|wahdfcbank|wasbi"
)
LABELED_UPI_REGEX = re.compile(
    r"(?:upi(?:\s*id)?|vpa)[\s:.\-]*([a-zA-Z0-9.\-_]{2,64}@[a-zA-Z0-9.\-_]{2,40})",
    re.IGNORECASE,
)
HANDLE_UPI_REGEX = re.compile(
    rf"\b([a-zA-Z0-9.\-_]{{2,64}}@(?:{KNOWN_UPI_HANDLES}))\b",
    re.IGNORECASE,
)

BANK_CHANGE_INTENT_REGEX = re.compile(
    r"(?:updated?\s+(?:our|the|my)?\s*bank|new\s+bank\s+account|changed?\s+(?:our|the)?\s*(?:bank|account|payment|upi|ifsc)|"
    r"revised\s+bank(?:ing)?\s+details|future\s+payments?\s+to\s+this\s+new\s+account|"
    r"switch(?:ed)?\s+(?:our|to\s+a)?\s*(?:new\s+)?account|remit\s+to\s+the\s+(?:new|updated)\s+account|"
    r"new\s+remittance\s+instructions|bank\s+account\s+(?:has\s+been\s+)?changed)",
    re.IGNORECASE,
)


def extract_payment_identifiers(text: str) -> dict:
    if not text:
        return {"bank_accounts": [], "ifsc_codes": [], "upi_ids": []}

    accounts = []
    seen_acc = set()
    for match in LABELED_ACCOUNT_REGEX.findall(text):
        norm = normalize_account(match)
        if 9 <= len(norm) <= 18 and norm not in seen_acc:
            seen_acc.add(norm)
            accounts.append(norm)
    if not accounts:
        for match in GENERIC_ACCOUNT_REGEX.findall(text):
            norm = normalize_account(match)
            # Avoid common phone numbers like 10-digit numbers preceded by +91? Keep generic if >=11 or no phone label
            if 10 <= len(norm) <= 18 and norm not in seen_acc:
                if not re.search(rf"(?:phone|tel|call|mobile|\+91)[\s\-:]*{re.escape(norm)}", text, re.IGNORECASE):
                    seen_acc.add(norm)
                    accounts.append(norm)

    ifscs = []
    seen_ifsc = set()
    for match in IFSC_REGEX.findall(text):
        norm = normalize_ifsc(match)
        if norm not in seen_ifsc:
            seen_ifsc.add(norm)
            ifscs.append(norm)

    upis = []
    seen_upi = set()
    for regex in (LABELED_UPI_REGEX, HANDLE_UPI_REGEX):
        for match in regex.findall(text):
            norm = normalize_upi(match)
            # Exclude obvious email addresses with standard TLDs
            if not re.search(r"\.(com|org|net|in|co\.in|edu|gov|io|biz|info)$", norm):
                if norm not in seen_upi:
                    seen_upi.add(norm)
                    upis.append(norm)

    return {
        "bank_accounts": accounts,
        "ifsc_codes": ifscs,
        "upi_ids": upis,
    }


def detect_payment_changes(
    subject: str,
    body: str,
    prev_bank_account: str = "",
    new_bank_account: str = "",
    prev_ifsc: str = "",
    new_ifsc: str = "",
    prev_upi_id: str = "",
    new_upi_id: str = "",
    supplier=None,
) -> dict:
    """Compare incoming email / form payment details against trusted supplier records."""
    full_text = f"{subject}\n{body}"
    extracted = extract_payment_identifiers(full_text)

    # Establish trusted baseline: form-provided previous values take priority if given, else supplier DB record
    trusted_acc = normalize_account(prev_bank_account) or (
        normalize_account(supplier.trusted_bank_account) if supplier and supplier.trusted_bank_account else ""
    )
    trusted_ifsc = normalize_ifsc(prev_ifsc) or (
        normalize_ifsc(supplier.trusted_ifsc) if supplier and supplier.trusted_ifsc else ""
    )
    trusted_upi = normalize_upi(prev_upi_id) or (
        normalize_upi(supplier.trusted_upi_id) if supplier and supplier.trusted_upi_id else ""
    )

    baseline_source = "none"
    if prev_bank_account or prev_ifsc or prev_upi_id:
        baseline_source = "manual_previous_and_supplier" if supplier else "manual_previous"
    elif supplier:
        baseline_source = "trusted_supplier_record"

    # Incoming details: explicit field or extracted from email body
    incoming_acc = normalize_account(new_bank_account) or (
        extracted["bank_accounts"][0] if extracted["bank_accounts"] else ""
    )
    incoming_ifsc = normalize_ifsc(new_ifsc) or (
        extracted["ifsc_codes"][0] if extracted["ifsc_codes"] else ""
    )
    incoming_upi = normalize_upi(new_upi_id) or (
        extracted["upi_ids"][0] if extracted["upi_ids"] else ""
    )

    indicators = []
    changes = []
    comparisons = {}

    # Bank Account comparison
    acc_status = "not_present"
    if trusted_acc and incoming_acc:
        if trusted_acc != incoming_acc:
            acc_status = "mismatch"
            changes.append(
                {
                    "field_name": "bank_account",
                    "previous_value_masked": mask_bank_account(trusted_acc),
                    "new_value_masked": mask_bank_account(incoming_acc),
                    "change_type": "changed",
                    "severity": "critical",
                }
            )
            indicators.append(
                {
                    "code": "BANK_ACCOUNT_CHANGED",
                    "module": "payment_detail_change",
                    "severity": "critical",
                    "title": "Bank account number has changed",
                    "detail": (
                        f"Incoming bank account ({mask_bank_account(incoming_acc)}) differs from "
                        f"trusted record ({mask_bank_account(trusted_acc)}). Never auto-approve account changes."
                    ),
                }
            )
        else:
            acc_status = "matched"
    elif incoming_acc and not trusted_acc:
        acc_status = "unverified_new"
        changes.append(
            {
                "field_name": "bank_account",
                "previous_value_masked": "",
                "new_value_masked": mask_bank_account(incoming_acc),
                "change_type": "added_unverified",
                "severity": "medium",
            }
        )
        if BANK_CHANGE_INTENT_REGEX.search(full_text):
            indicators.append(
                {
                    "code": "UNVERIFIED_BANK_CHANGE_REQUEST",
                    "module": "payment_detail_change",
                    "severity": "high",
                    "title": "New bank account provided with change request",
                    "detail": (
                        f"Email requests switching payments to an unverified account "
                        f"({mask_bank_account(incoming_acc)}) with no matching trusted baseline."
                    ),
                }
            )

    comparisons["bank_account"] = {
        "previous_masked": mask_bank_account(trusted_acc),
        "new_masked": mask_bank_account(incoming_acc),
        "status": acc_status,
        "source": "form" if new_bank_account else ("extracted" if incoming_acc else "none"),
    }

    # IFSC comparison
    ifsc_status = "not_present"
    if trusted_ifsc and incoming_ifsc:
        if trusted_ifsc != incoming_ifsc:
            ifsc_status = "mismatch"
            changes.append(
                {
                    "field_name": "ifsc",
                    "previous_value_masked": mask_ifsc(trusted_ifsc),
                    "new_value_masked": mask_ifsc(incoming_ifsc),
                    "change_type": "changed",
                    "severity": "high",
                }
            )
            indicators.append(
                {
                    "code": "IFSC_MISMATCH",
                    "module": "payment_detail_change",
                    "severity": "high",
                    "title": "IFSC code does not match the previous supplier record",
                    "detail": (
                        f"Incoming IFSC ({mask_ifsc(incoming_ifsc)}) differs from trusted IFSC "
                        f"({mask_ifsc(trusted_ifsc)})."
                    ),
                }
            )
        else:
            ifsc_status = "matched"
    elif incoming_ifsc and not trusted_ifsc:
        ifsc_status = "unverified_new"
        changes.append(
            {
                "field_name": "ifsc",
                "previous_value_masked": "",
                "new_value_masked": mask_ifsc(incoming_ifsc),
                "change_type": "added_unverified",
                "severity": "medium",
            }
        )

    comparisons["ifsc"] = {
        "previous_masked": mask_ifsc(trusted_ifsc),
        "new_masked": mask_ifsc(incoming_ifsc),
        "status": ifsc_status,
        "source": "form" if new_ifsc else ("extracted" if incoming_ifsc else "none"),
    }

    # UPI comparison
    upi_status = "not_present"
    if trusted_upi and incoming_upi:
        if trusted_upi != incoming_upi:
            upi_status = "mismatch"
            changes.append(
                {
                    "field_name": "upi_id",
                    "previous_value_masked": mask_upi(trusted_upi),
                    "new_value_masked": mask_upi(incoming_upi),
                    "change_type": "changed",
                    "severity": "high",
                }
            )
            indicators.append(
                {
                    "code": "UPI_ID_CHANGED",
                    "module": "payment_detail_change",
                    "severity": "high",
                    "title": "UPI ID has changed from trusted record",
                    "detail": (
                        f"Incoming UPI ID ({mask_upi(incoming_upi)}) does not match trusted UPI ID "
                        f"({mask_upi(trusted_upi)})."
                    ),
                }
            )
        else:
            upi_status = "matched"
    elif incoming_upi and not trusted_upi:
        upi_status = "unverified_new"
        changes.append(
            {
                "field_name": "upi_id",
                "previous_value_masked": "",
                "new_value_masked": mask_upi(incoming_upi),
                "change_type": "added_unverified",
                "severity": "medium",
            }
        )

    comparisons["upi_id"] = {
        "previous_masked": mask_upi(trusted_upi),
        "new_masked": mask_upi(incoming_upi),
        "status": upi_status,
        "source": "form" if new_upi_id else ("extracted" if incoming_upi else "none"),
    }

    # Intent-only bank change request (when email says "we updated our bank account" even without giving numbers yet)
    mentions_change = bool(BANK_CHANGE_INTENT_REGEX.search(full_text))
    if mentions_change and not any(
        i["code"] in ("BANK_ACCOUNT_CHANGED", "IFSC_MISMATCH", "UPI_ID_CHANGED", "UNVERIFIED_BANK_CHANGE_REQUEST")
        for i in indicators
    ):
        indicators.append(
            {
                "code": "PAYMENT_DETAIL_CHANGE_REQUEST",
                "module": "payment_detail_change",
                "severity": "high",
                "title": "Email requests a change in payment or bank account details",
                "detail": (
                    "The message explicitly mentions updated or new bank/payment instructions. "
                    "Verify through a trusted out-of-band phone number before acting."
                ),
            }
        )

    any_mismatch = any(
        comparisons[k]["status"] == "mismatch" for k in ("bank_account", "ifsc", "upi_id")
    )
    payment_change_detected = any_mismatch or mentions_change

    return {
        "baseline_source": baseline_source,
        "payment_change_detected": payment_change_detected,
        "mentions_bank_change": mentions_change,
        "comparisons": comparisons,
        "extracted_masked": {
            "bank_accounts": [mask_bank_account(a) for a in extracted["bank_accounts"]],
            "ifsc_codes": [mask_ifsc(i) for i in extracted["ifsc_codes"]],
            "upi_ids": [mask_upi(u) for u in extracted["upi_ids"]],
        },
        "changes": changes,
        "indicators": indicators,
    }

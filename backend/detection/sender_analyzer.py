import re
from detection.utils import extract_domain, extract_email_address

FREE_EMAIL_PROVIDERS = {
    "gmail.com",
    "yahoo.com",
    "yahoo.co.in",
    "hotmail.com",
    "outlook.com",
    "live.com",
    "rediffmail.com",
    "protonmail.com",
    "proton.me",
    "aol.com",
    "icloud.com",
    "gmx.com",
    "mail.com",
    "yandex.com",
    "zoho.com",
}

SUSPICIOUS_TLDS = {
    ".xyz",
    ".top",
    ".click",
    ".zip",
    ".mov",
    ".gq",
    ".tk",
    ".ml",
    ".cf",
    ".ga",
    ".icu",
    ".work",
    ".support",
    ".cc",
    ".ru",
    ".su",
}

SUSPICIOUS_LOCAL_KEYWORDS = (
    "billing-update",
    "payment-update",
    "accounts-alert",
    "finance-dept",
    "wire-transfer",
    "noreply-pay",
    "verify-account",
    "secure-pay",
    "invoice-team",
)


def _normalize_homoglyphs(text: str) -> str:
    return (
        text.lower()
        .replace("rn", "m")
        .replace("vv", "w")
        .replace("0", "o")
        .replace("1", "l")
        .replace("3", "e")
        .replace("5", "s")
        .replace("@", "a")
    )


def _levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, start=1):
        curr = [i]
        for j, cb in enumerate(b, start=1):
            cost = 0 if ca == cb else 1
            curr.append(min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost))
        prev = curr
    return prev[-1]


def _is_lookalike_domain(candidate: str, trusted: str) -> tuple[bool, str]:
    if not candidate or not trusted or candidate == trusted:
        return False, ""
    if candidate.endswith("." + trusted):
        # Genuine subdomain (still check suspicious prefix like billing-secure.trusted.com if needed)
        return False, ""

    cand_base = candidate.split(".", 1)[0]
    trust_base = trusted.split(".", 1)[0]

    cand_norm = _normalize_homoglyphs(cand_base)
    trust_norm = _normalize_homoglyphs(trust_base)

    # Exact homoglyph match (e.g., acrne.com vs acme.com, micr0soft.com vs microsoft.com)
    if cand_norm == trust_norm and cand_base != trust_base:
        return True, f"Homoglyph substitution detected comparing '{candidate}' to '{trusted}'"

    # Contains trusted brand name with extra characters/hyphens (e.g., acme-payments.com)
    if len(trust_base) >= 4 and trust_base in cand_base.replace("-", "") and candidate != trusted:
        return True, f"Domain '{candidate}' embeds trusted supplier name '{trust_base}'"

    # Small edit distance (typosquatting)
    dist = _levenshtein(cand_norm, trust_norm)
    if len(trust_norm) >= 4 and 1 <= dist <= 2:
        return True, f"Domain '{candidate}' is within {dist} edit(s) of trusted domain '{trusted}'"

    # Same base, different TLD (e.g., supplier.co vs supplier.com)
    if cand_base == trust_base and candidate != trusted:
        return True, f"Domain '{candidate}' mimics '{trusted}' using a different TLD"

    return False, ""


def analyze_sender_identity(
    sender_email: str,
    reply_to_email: str = "",
    supplier_name: str = "",
    supplier=None,
) -> dict:
    sender = extract_email_address(sender_email)
    reply_to = extract_email_address(reply_to_email) if reply_to_email else ""

    sender_domain = extract_domain(sender)
    reply_domain = extract_domain(reply_to) if reply_to else ""
    trusted_domain = ""
    if supplier:
        trusted_domain = extract_domain(supplier.domain or supplier.contact_email or "")

    indicators = []
    checks = {
        "sender_email": sender,
        "reply_to_email": reply_to or None,
        "sender_domain": sender_domain,
        "reply_to_domain": reply_domain or None,
        "trusted_domain": trusted_domain or None,
        "reply_to_mismatch": False,
        "domain_mismatch": False,
        "lookalike_domain": False,
        "free_provider_spoof": False,
        "suspicious_tld": False,
        "suspicious_local_pattern": False,
        "impersonation_detected": False,
    }

    # 1. Sender vs Reply-To mismatch
    if reply_to and reply_to != sender:
        if reply_domain and sender_domain and reply_domain != sender_domain:
            checks["reply_to_mismatch"] = True
            checks["impersonation_detected"] = True
            indicators.append(
                {
                    "code": "REPLY_TO_DOMAIN_MISMATCH",
                    "module": "sender_identity",
                    "severity": "high",
                    "title": "Reply-to address domain differs from sender domain",
                    "detail": (
                        f"Replies are redirected to '{reply_to}' ({reply_domain}) instead of "
                        f"sender domain '{sender_domain}'. Common tactic in BEC interception."
                    ),
                }
            )
        else:
            checks["reply_to_mismatch"] = True
            indicators.append(
                {
                    "code": "REPLY_TO_ADDRESS_MISMATCH",
                    "module": "sender_identity",
                    "severity": "medium",
                    "title": "Reply-to address differs from the sender address",
                    "detail": (
                        f"Email from '{sender}' routes replies to a different address '{reply_to}'."
                    ),
                }
            )

    # 2. Comparison against trusted supplier domain
    effective_domains = [(sender_domain, "sender")]
    if reply_domain and reply_domain != sender_domain:
        effective_domains.append((reply_domain, "reply-to"))

    if trusted_domain:
        for dom, role in effective_domains:
            if not dom or dom == trusted_domain or dom.endswith("." + trusted_domain):
                continue

            is_lookalike, reason = _is_lookalike_domain(dom, trusted_domain)
            if is_lookalike:
                checks["lookalike_domain"] = True
                checks["domain_mismatch"] = True
                checks["impersonation_detected"] = True
                indicators.append(
                    {
                        "code": "LOOKALIKE_DOMAIN",
                        "module": "sender_identity",
                        "severity": "critical",
                        "title": f"Lookalike domain detected in {role} address",
                        "detail": reason,
                    }
                )
            elif dom in FREE_EMAIL_PROVIDERS and trusted_domain not in FREE_EMAIL_PROVIDERS:
                checks["free_provider_spoof"] = True
                checks["domain_mismatch"] = True
                checks["impersonation_detected"] = True
                indicators.append(
                    {
                        "code": "FREE_EMAIL_IMPERSONATION",
                        "module": "sender_identity",
                        "severity": "high",
                        "title": "Corporate supplier using a free email provider",
                        "detail": (
                            f"Supplier '{supplier.name}' is registered with domain '{trusted_domain}', "
                            f"but this email's {role} uses '{dom}'."
                        ),
                    }
                )
            else:
                checks["domain_mismatch"] = True
                indicators.append(
                    {
                        "code": "TRUSTED_DOMAIN_MISMATCH",
                        "module": "sender_identity",
                        "severity": "high",
                        "title": f"{role.capitalize()} domain does not match trusted supplier record",
                        "detail": (
                            f"Expected supplier domain '{trusted_domain}', received '{dom}'."
                        ),
                    }
                )
    elif supplier_name and sender_domain in FREE_EMAIL_PROVIDERS:
        # No DB supplier baseline, but claims to represent a named business from a free email
        company_tokens = [
            tok.lower()
            for tok in re.split(r"[^a-zA-Z0-9]+", supplier_name)
            if len(tok) >= 4 and tok.lower() not in ("ltd", "pvt", "inc", "corp", "company", "services", "india", "tech", "solutions")
        ]
        local_part = sender.split("@", 1)[0] if "@" in sender else ""
        if any(tok in local_part for tok in company_tokens):
            checks["suspicious_local_pattern"] = True
            indicators.append(
                {
                    "code": "FREE_EMAIL_COMPANY_NAME",
                    "module": "sender_identity",
                    "severity": "medium",
                    "title": "Business identity used inside a free webmail address",
                    "detail": (
                        f"Sender '{sender}' combines supplier name '{supplier_name}' with free email provider '{sender_domain}'."
                    ),
                }
            )

    # 3. Suspicious TLD check
    for dom, role in effective_domains:
        if any(dom.endswith(tld) for tld in SUSPICIOUS_TLDS):
            checks["suspicious_tld"] = True
            indicators.append(
                {
                    "code": "SUSPICIOUS_TLD",
                    "module": "sender_identity",
                    "severity": "medium",
                    "title": f"High-risk top-level domain in {role} address",
                    "detail": f"Domain '{dom}' uses a TLD frequently associated with phishing campaigns.",
                }
            )
            break

    # 4. Suspicious local-part patterns
    local_part = sender.split("@", 1)[0] if "@" in sender else ""
    if any(kw in local_part for kw in SUSPICIOUS_LOCAL_KEYWORDS) or re.search(r"\d{4,}$", local_part):
        checks["suspicious_local_pattern"] = True
        indicators.append(
            {
                "code": "SUSPICIOUS_SENDER_PATTERN",
                "module": "sender_identity",
                "severity": "low",
                "title": "Unusual sender address pattern",
                "detail": f"Sender local-part '{local_part}' resembles automated or spoofed payment aliases.",
            }
        )

    return {
        "verification": checks,
        "impersonation_detected": checks["impersonation_detected"],
        "indicators": indicators,
    }

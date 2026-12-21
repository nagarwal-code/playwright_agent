"""Detects a Cloudflare Turnstile human check. Completing it is left to a PERSON.
It never clicks, solves or manipulates the check.
"""
_TOKEN = 'input[name="cf-turnstile-response"]'


def check_cloudflare(page):
    """Returns 'NO_CHALLENGE' | 'CHALLENGE_PENDING' | 'POTENTIALLY_VERIFIED'
    (token present: the check was completed)."""
    present = (
        any("challenges.cloudflare.com" in fr.url for fr in page.frames)
        or page.locator(f".cf-turnstile, {_TOKEN}").count() > 0
    )
    if not present:
        return "NO_CHALLENGE"
    try:
        token = page.locator(_TOKEN).first.input_value()
    except Exception:
        token = ""
    return "POTENTIALLY_VERIFIED" if token else "CHALLENGE_PENDING"

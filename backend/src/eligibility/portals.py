"""The one place that decides which URL a scheme's apply button points at."""


def portal_link(scheme: dict) -> str:
    """Return the official application portal recorded for a scheme.

    Uses the first portal URL in the scheme's own application steps — never a
    synthesised URL, so users are not sent to a page that does not exist.
    """
    for step in scheme.get("steps_to_apply") or []:
        link = (step.get("link") or "").strip()
        if link.startswith("http"):
            return link
    existing = (scheme.get("apply_link") or "").strip()
    return existing if existing.startswith("http") else ""

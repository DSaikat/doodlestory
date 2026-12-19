"""Runs every safety check in order and turns the result into a verdict for the UI."""

from dataclasses import dataclass

from app.llm import LLMError
from app.safety import messages
from app.safety.blocklist import match_category
from app.safety.injection import looks_like_injection
from app.safety.moderation import moderate
from app.safety.pii import has_personal_details
from app.validation import is_valid_name, is_valid_topic


@dataclass(frozen=True)
class Verdict:
    ok: bool
    category: str | None = None
    message: str | None = None
    suggestions: list[str] | None = None


def _blocked(category: str) -> Verdict:
    return Verdict(False, category, messages.BLOCKED, messages.TOPIC_SUGGESTIONS)


def check_topic(text: str) -> Verdict:
    """Local checks first, then the model. Softenable topics pass."""
    if not is_valid_topic(text):
        return Verdict(False, "length", messages.TOPIC_LENGTH)
    category = match_category(text)
    if category == "self_harm":
        return Verdict(False, "self_harm", messages.DISTRESS)
    if category:
        return _blocked(category)
    if has_personal_details(text):
        return Verdict(False, "pii", messages.PERSONAL)
    if looks_like_injection(text):
        return _blocked("injection")
    try:
        result = moderate(text)
    except LLMError:
        return Verdict(False, "unavailable", messages.UNAVAILABLE)
    if result.safe or result.softenable:
        return Verdict(True)
    return _blocked(result.category)


def check_name(text: str) -> Verdict:
    """Format, blocklist and personal-detail checks for a name or username."""
    if not is_valid_name(text):
        return Verdict(False, "format", messages.NAME_FORMAT)
    if match_category(text) or has_personal_details(text):
        return Verdict(False, "blocked", messages.NAME_BLOCKED)
    return Verdict(True)

"""The topic button's label: a short, clever call to action from the model. The stock label on any problem."""

import random

from app.llm import LLMError, complete_structured
from app.story.planner import text_is_safe
from app.story.schema import ButtonLabel, ButtonLabelResponse

FALLBACK_LABEL = "Show me what you can do"
MAX_WORDS = 3
MAX_CHARS = 22
ATTEMPTS = 2
# A random mood per call, so the labels vary from one page load to the next.
MOODS = ["playful", "bold", "cosy", "adventurous", "mysterious", "silly", "wise", "cheerful", "daring"]

SYSTEM_PROMPT = """You write one short button label for a story app for children aged 10 to 12 and grown-ups. The
label invites the user to type their story idea. It is clever, playful and smart, not childish. Use 1 to 3 plain
words, at most 22 characters in all, title case, no emoji, no quotes, no punctuation except an apostrophe. Vary the
wording each time: for example "Let's Dream Up", "Spin a Tale", "Start the Magic". Never use a real brand or name.
Reply only with the JSON."""


def button_label() -> ButtonLabelResponse:
    """A label for the topic button, or the stock label if the model is unavailable or the label is not fit to show."""
    mood = random.choice(MOODS)
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"Make the label sound {mood}."},
    ]
    for _ in range(ATTEMPTS):
        try:
            reply = complete_structured(ButtonLabel, messages, timeout_seconds=20)
        except LLMError:
            break
        label = reply.label.strip()
        if 1 <= len(label.split()) <= MAX_WORDS and len(label) <= MAX_CHARS and text_is_safe(label):
            return ButtonLabelResponse(label=label, fallback=False)
    return ButtonLabelResponse(label=FALLBACK_LABEL, fallback=True)

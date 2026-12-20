"""LLM calls with structured output. `LLM_MODE=fake` returns fixtures, for tests and the gate."""

import json
import os
from pathlib import Path

import litellm
from dotenv import load_dotenv
from pydantic import BaseModel, ValidationError

REPO_DIR = Path(__file__).resolve().parents[2]
FIXTURE_DIR = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "llm"
DEFAULT_MODEL = "openai/gpt-6-luna"
TIMEOUT_SECONDS = 15

load_dotenv(REPO_DIR / ".env")
litellm.suppress_debug_info = True


class LLMError(Exception):
    """The model could not give a usable reply."""


def llm_mode() -> str:
    return os.environ.get("LLM_MODE", "live")


def _fake_reply[T: BaseModel](schema: type[T]) -> T:
    path = FIXTURE_DIR / f"{schema.__name__.lower()}.json"
    return schema.model_validate_json(path.read_text())


def _live_reply[T: BaseModel](schema: type[T], messages: list[dict], timeout_seconds: float) -> T:
    model = os.environ.get("LLM_MODEL", DEFAULT_MODEL)
    response_format = {
        "type": "json_schema",
        "json_schema": {
            "name": schema.__name__.lower(),
            "schema": schema.model_json_schema(),
            "strict": True,
        },
    }
    last_error: Exception | None = None
    for _ in range(2):
        try:
            response = litellm.completion(
                model=model,
                messages=messages,
                response_format=response_format,
                timeout=timeout_seconds,
            )
            return schema.model_validate_json(response.choices[0].message.content)
        except (ValidationError, ValueError, json.JSONDecodeError) as error:
            last_error = error
        except Exception as error:
            raise LLMError("model call failed") from error
    raise LLMError("model reply was not valid") from last_error


def complete_structured[T: BaseModel](
    schema: type[T], messages: list[dict], timeout_seconds: float = TIMEOUT_SECONDS
) -> T:
    """Returns the model's reply parsed into `schema`. Retries once on a bad reply."""
    if llm_mode() == "fake":
        return _fake_reply(schema)
    return _live_reply(schema, messages, timeout_seconds)

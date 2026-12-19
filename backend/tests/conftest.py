"""Test settings: every test runs with the fake model unless it opts into live mode."""

import os

os.environ["LLM_MODE"] = "fake"

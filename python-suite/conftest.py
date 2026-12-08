"""Pytest configuration for the Python/Playwright port of the SDP suite.

Equivalent of the TypeScript project's playwright.config.ts:
  - loads config/.env (the SAME shared .env used by the TypeScript suite,
    one level up - no separate credentials file, no duplicated secrets)
  - sets the default base_url, viewport, and timeouts for every test
  - all fixtures below use pytest-playwright's built-in `page`/`browser`
    fixtures; only `base_url` and credential helpers are added here.

Run from this folder:
    pytest tests/ --headed            (see the browser)
    pytest tests/ -k smoke             (tag-like filtering: see pytest.ini)
"""
from __future__ import annotations

import os
from pathlib import Path

import pytest
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent  # repo root (one level above python-suite/)
load_dotenv(ROOT / "config" / ".env")


@pytest.fixture(scope="session")
def base_url() -> str:
    """Overrides pytest-playwright's base_url fixture with SDP_BASE_URL from config/.env."""
    return os.environ.get("SDP_BASE_URL", "https://sdp.example.com").rstrip("/")


@pytest.fixture(scope="session")
def sdp_username() -> str:
    return os.environ.get("SDP_USERNAME", "")


@pytest.fixture(scope="session")
def sdp_password() -> str:
    return os.environ.get("SDP_PASSWORD", "")


@pytest.fixture
def browser_context_args(browser_context_args: dict) -> dict:
    """Shared context settings - mirrors the `use` block in playwright.config.ts
    (viewport, action/navigation timeouts are set per-call instead; Playwright
    Python has no single global actionTimeout, so pages/base_page.py applies
    one explicitly where the TS version relied on the config default)."""
    return {
        **browser_context_args,
        "viewport": {"width": 1920, "height": 1080},
    }


def pytest_configure(config: pytest.Config) -> None:
    # Keep pytest's default timeout generous - the live SDP app can be slow,
    # same reasoning as timeout: 60_000 in playwright.config.ts.
    config.addinivalue_line("markers", "smoke: fast check that a page loads and responds")
    config.addinivalue_line("markers", "sanity: a few key end-to-end checks")

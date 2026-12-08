"""Shared login/setup helpers used across the Python test suite.

login_and_ensure_practice() wraps the normal login flow and then makes sure
the account's SELECTED PRACTICE is a known one (4-2, falling back to 4-1)
before the test continues.

Why this exists: the practice selector in the app header is a persistent
account-level setting, not something that resets per login or per test.
Other suites (manual exploration, security probes, other test runs sharing
this same account) can leave the account parked on a different practice
(e.g. "5 - Alexander"), and every test that was written assuming
"4-2 - amazing dental - 3" is selected will then fail for a reason that has
nothing to do with the page under test. Confirmed cause of several Morning
Huddle / AI Cockpit failures earlier in this conversion.

Every module's login helper should call this instead of just LoginPage.login(),
so each module's tests are correct regardless of which practice some other
suite left selected.
"""
from __future__ import annotations

import os

from playwright.sync_api import Page

from .base_page import BasePage
from .dashboard_page import DashboardPage
from .login_page import LoginPage

# Preferred practice, in order. "4-2" is what the converted tests/pages are
# written against (practice name "amazing dental - 3"); "4-1" is the
# documented fallback used elsewhere in this project when 4-2 isn't
# selectable for some reason.
PREFERRED_PRACTICES = ["4-2", "4-1"]


def login_and_ensure_practice(
    page: Page,
    *,
    username: str | None = None,
    password: str | None = None,
    dismiss_welcome: bool = True,
) -> None:
    """Log in, then make sure the selected practice is 4-2 (or 4-1 if 4-2
    can't be selected). Safe to call even if the correct practice is already
    selected - select_practice() is a no-op click-through in that case other
    than the small settle delay.
    """
    login_page = LoginPage(page)
    login_page.goto()
    login_page.login(
        username or os.environ.get("SDP_USERNAME", ""),
        password or os.environ.get("SDP_PASSWORD", ""),
    )

    if dismiss_welcome:
        try:
            DashboardPage(page).dismiss_welcome_modal()
        except Exception:
            pass

    base = BasePage(page)
    current = base.get_current_practice_label()
    if any(p in current for p in PREFERRED_PRACTICES):
        return  # already on an acceptable practice - nothing to do

    for practice in PREFERRED_PRACTICES:
        if base.select_practice(practice):
            return
    # Neither practice could be selected (selector not found/visible on this
    # page) - leave as-is; the caller's own assertions will surface the
    # problem clearly rather than this helper hiding it.

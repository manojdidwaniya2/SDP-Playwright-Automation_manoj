"""SDP Login - Account Lockout Suite (OPT-IN / RUN LAST)

Python port of tests/sdp/login-lockout.spec.ts.

Verifies the failed-login throttle + temporary account-lockout behavior.

WHY THIS IS A SEPARATE, OPT-IN MODULE
Triggering a lockout makes subsequent logins for that identifier fail for
~15 minutes. Every other suite logs in during its run, so if this executed
alongside them it would break them. Therefore:
  - This module is SKIPPED unless the env var RUN_LOCKOUT_TEST=1 is set.
  - Run it LAST, on its own, after all other suites have finished.

NON-DESTRUCTIVE DESIGN
The automated lockout test uses a THROWAWAY username
(invalid_user_qa@example.com), NOT the real account. The live app enforces
the lockout per-identifier with a client-side countdown, so a fake username
is enough to exercise the full flow without touching the real account.

OBSERVED LIVE BEHAVIOR (probed per the TS source, 2026-10-08):
  Attempt 1: "Login failed. Please try again."
  Attempt 2: "Login failed. Please try again."
  Attempt 3: "Please wait 2 seconds before trying again. (3/5 attempts)"
  Attempt 4: "Please wait 6 seconds before trying again. (4/5 attempts)"
  Attempt 5: "Account temporarily locked. Try again in 15:00."
So: 5-attempt threshold (NOT 3), progressive backoff from attempt 3, then a
15-minute temporary lock.

HOW TO RUN (PowerShell), from python-suite/:
  $env:RUN_LOCKOUT_TEST=1
  .venv/Scripts/python.exe -m pytest tests/test_login_lockout.py -v
  Remove-Item Env:RUN_LOCKOUT_TEST
"""
from __future__ import annotations

import os
import re

import pytest
from playwright.sync_api import Page, expect

from pages.login_page import LoginPage

LOCKOUT_ENABLED = os.environ.get("RUN_LOCKOUT_TEST") == "1"

pytestmark = pytest.mark.skipif(
    not LOCKOUT_ENABLED,
    reason="Opt-in only: set RUN_LOCKOUT_TEST=1 and run LAST (locks the identifier ~15 min).",
)

# A disposable identifier so the real account is never locked.
THROWAWAY_USER = os.environ.get("LOCKOUT_TEST_USER") or "invalid_user_qa@example.com"
WRONG_PASSWORD = "WrongPass!123"


def _read_login_message(page: Page) -> str:
    """Read any visible lockout/throttle/failure message on the login screen."""
    js = """() => {
        const texts = Array.from(
            document.querySelectorAll(
                '[role="alert"],[class*="error"],[class*="toast"],[class*="message"],[class*="alert"],p,span,div',
            ),
        )
            .map((e) => (e.textContent || '').trim())
            .filter((t) =>
                /fail|invalid|incorrect|lock|too many|attempt|try again|wrong|wait \\d+ second/i.test(t),
            )
            .filter((t) => t.length < 200);
        // Return the most specific (longest) relevant message.
        return texts.sort((a, b) => b.length - a.length)[0] || '';
    }"""
    return page.evaluate(js)


def _submit_wrong(page: Page, login: LoginPage, user: str, password: str) -> None:
    login.username_input.fill(user)
    login.password_input.fill(password)
    login.login_button.click()
    # Backoff on later attempts can delay the message; give it room.
    page.wait_for_timeout(3_000)


class TestLoginAccountLockout:
    def test_l1_five_failed_attempts_lock_the_account_with_progressive_throttle(
        self, page: Page, base_url: str
    ):
        login = LoginPage(page)
        login.goto()

        messages = []
        for _ in range(5):
            _submit_wrong(page, login, THROWAWAY_USER, WRONG_PASSWORD)
            messages.append(_read_login_message(page))

        # Attempts 1-2: generic failure, still on /login.
        expect(page).to_have_url(re.compile(r"/login"))
        assert re.search(r"fail|invalid|incorrect|try again", messages[0], re.IGNORECASE)

        # Attempts 3-4: progressive throttle with an (N/5 attempts) counter.
        assert re.search(r"wait \d+ second|attempts", messages[2], re.IGNORECASE)
        assert re.search(r"wait \d+ second|attempts", messages[3], re.IGNORECASE)

        # Attempt 5: temporary account lock with a countdown.
        assert re.search(
            r"account.*lock|temporarily locked|try again in \d+:\d+",
            messages[4],
            re.IGNORECASE,
        )

        # Never authenticated at any point.
        expect(page).to_have_url(re.compile(r"/login"))

    def test_l2_correct_credentials_are_refused_while_the_account_is_locked(
        self, page: Page, base_url: str
    ):
        """After the lock, even CORRECT credentials must be rejected until the
        lock expires.

        This runs ONLY when BOTH:
          - RUN_LOCKOUT_TEST=1, and
          - LOCKOUT_TEST_USER + LOCKOUT_TEST_PASS are provided for a
            DISPOSABLE real account you are willing to lock for ~15 minutes.

        It is intentionally NOT wired to the primary SDP_USERNAME/SDP_PASSWORD
        so a stray run can never lock the main account used by all other
        suites.
        """
        lock_user = os.environ.get("LOCKOUT_TEST_USER")
        lock_pass = os.environ.get("LOCKOUT_TEST_PASS")
        if not lock_user or not lock_pass:
            pytest.skip(
                "Provide LOCKOUT_TEST_USER + LOCKOUT_TEST_PASS (a disposable real "
                "account) to verify post-lock rejection. Never use the primary account."
            )

        login = LoginPage(page)
        login.goto()

        # Lock the disposable account with 5 wrong attempts.
        for _ in range(5):
            _submit_wrong(page, login, lock_user, WRONG_PASSWORD)
        locked_msg = _read_login_message(page)
        assert re.search(
            r"account.*lock|temporarily locked|try again in \d+:\d+",
            locked_msg,
            re.IGNORECASE,
        )

        # Now submit the CORRECT password - it must still be refused during the lock.
        login.username_input.fill(lock_user)
        login.password_input.fill(lock_pass)
        login.login_button.click()
        page.wait_for_timeout(3_000)

        # Still on /login, and the lock message persists (no authentication).
        expect(page).to_have_url(re.compile(r"/login"))
        after_correct = _read_login_message(page)
        assert re.search(
            r"account.*lock|temporarily locked|try again in \d+:\d+",
            after_correct,
            re.IGNORECASE,
        )

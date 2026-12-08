"""LoginPage - page object for the SDP (Self Driving Practice) login page.

Python port of pages/LoginPage.ts. Selectors and behavior are kept identical
to the TypeScript original; only syntax changes (camelCase -> snake_case,
Locator callables -> plain methods since Python has no first-class
"callable field" idiom as clean as TS arrow-function properties).
"""
from __future__ import annotations

import re
from typing import Literal

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class LoginPage(BasePage):
    def __init__(self, page: Page):
        super().__init__(page)
        # The SDP login inputs have no id/name, only placeholders.
        self.username_input: Locator = page.locator('input[placeholder="Username"]')
        self.password_input: Locator = page.locator('input[placeholder="Password"]')
        self.login_button: Locator = page.locator("button.login-btn")
        # Error/validation messaging shown after a failed sign-in attempt.
        self.error_message: Locator = page.locator(
            '.error-message, .login-error, [class*="error"], [role="alert"]'
        )
        self.toggle_password_button: Locator = page.locator("button.toggle-password")

        self.welcome_heading: Locator = page.get_by_text("Welcome Back", exact=True)
        self.remember_checkbox: Locator = page.get_by_role("checkbox", name="Remember my username")
        self.forgot_password_link: Locator = page.get_by_role("link", name="Forgot Password?")
        self.forgot_username_link: Locator = page.get_by_role("link", name="Forgot Username?")
        self.register_link: Locator = page.get_by_role("link", name="Register")
        self.warning_text: Locator = page.get_by_text(
            re.compile("system is for the use of authorized users", re.IGNORECASE)
        )

        self.recovery_email_input: Locator = page.get_by_placeholder("Enter your Email")
        self.recovery_submit_button: Locator = page.get_by_role("button", name="Submit")
        self.back_to_login_button: Locator = page.get_by_role("button", name="← Back to Login")

    def recovery_heading(self, kind: Literal["Password", "Username"]) -> Locator:
        return self.page.get_by_role("heading", name=f"Forgot your {kind}?")

    def goto(self) -> None:
        """Navigate to the login page. The app redirects "/" to "/login"."""
        self.navigate("/login")
        # Wait for the SPA login form to render.
        self.username_input.wait_for(state="visible", timeout=30_000)

    def login(self, username: str, password: str) -> None:
        """Perform login with credentials.

        The SDP app is a SPA: after clicking "Sign In" a valid login triggers
        a client-side route change to "/ai-cockpit" (takes a few seconds)
        rather than a full page load, so we wait on the URL leaving "/login".
        """
        if username:
            self.fill_input(self.username_input, username)
        if password:
            self.fill_input(self.password_input, password)
        self.click_element(self.login_button)

        # Only wait for redirect when both fields were provided (a real attempt).
        if username and password:
            try:
                self.page.wait_for_url(lambda url: "/login" not in url, timeout=20_000)
            except Exception:
                pass  # stays on /login for invalid credentials - handled by caller

            # The SDP auth endpoint (/api/v1/auth/login) intermittently returns
            # a transient 500 ("Login failed. Please try again."). When that
            # happens we're still on /login with valid credentials already
            # filled - just click Sign In again a couple of times before
            # giving up.
            attempts = 0
            while "/login" in self.page.url and attempts < 3:
                attempts += 1
                self.click_element(self.login_button)
                try:
                    self.page.wait_for_url(lambda url: "/login" not in url, timeout=20_000)
                except Exception:
                    pass  # retry loop condition re-checks the URL

    def get_error_message(self) -> str | None:
        """Error message text after a failed login (None if none present)."""
        first = self.error_message.first
        try:
            if first.is_visible():
                return first.text_content()
        except Exception:
            pass
        return None

    def is_login_page_displayed(self) -> bool:
        """Check if the login page is displayed (username field visible)."""
        return self.is_visible(self.username_input)

    def attempt_login(self, username: str, password: str) -> None:
        """Fill the username field with a raw value (no auto-clear side effects
        beyond fill_input) and submit. Used for security payload testing where
        we want to submit arbitrary strings without waiting for a successful
        redirect.
        """
        self.fill_input(self.username_input, username)
        if password:
            self.fill_input(self.password_input, password)
        self.click_element(self.login_button)
        # Give the SPA a moment to process/validate without asserting redirect.
        self.page.wait_for_timeout(1_500)

    def submit(self) -> None:
        """Click Sign In directly without pre-filling (used for empty-submit /
        native-validation checks)."""
        self.click_element(self.login_button)
        self.page.wait_for_timeout(1_000)

    def get_password_field_type(self) -> str | None:
        """The current password input `type` attribute ("password" | "text")."""
        return self.password_input.get_attribute("type")

    def toggle_password_visibility(self) -> None:
        """Toggle password visibility via the eye button."""
        self.click_element(self.toggle_password_button)
        self.page.wait_for_timeout(200)

    def get_validation_message(self, field: Literal["username", "password"]) -> str:
        """Native (HTML5) validation message for a required field."""
        locator = self.username_input if field == "username" else self.password_input
        return locator.evaluate("el => el.validationMessage")

    def open_forgot_password(self) -> None:
        """Open the "Forgot your Password?" recovery view."""
        self.forgot_password_link.click()
        self.recovery_heading("Password").wait_for(state="visible", timeout=10_000)

    def open_forgot_username(self) -> None:
        """Open the "Forgot your Username?" recovery view."""
        self.forgot_username_link.click()
        self.recovery_heading("Username").wait_for(state="visible", timeout=10_000)

    def back_to_login(self) -> None:
        """Return from a recovery view to the login form."""
        self.back_to_login_button.click()
        self.username_input.wait_for(state="visible", timeout=10_000)

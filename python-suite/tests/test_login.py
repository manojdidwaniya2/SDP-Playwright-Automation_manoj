"""SDP Login Page - Regression Suite (Python port of tests/sdp/login.spec.ts)

Covers the login page at /login.

SAFETY: All cases are non-destructive. The only real side effect available on
this page is submitting the Forgot Password / Forgot Username forms (they send
a real reset email), so those tests only OPEN the view and verify the Submit
enable/disable state - they never click Submit.

Groups (same as the TypeScript original, for direct comparison):
    A. Page Load & Elements
    B. Field Behavior
    C. Validation (negative)
    D. Successful Login & routing
    E. Forgot Password / Username (open + validate, no submit)
    F. Security (input safety)
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.login_page import LoginPage


def fresh_login(page: Page, base_url: str) -> LoginPage:
    login = LoginPage(page)
    login.goto()
    return login


# --------------------------------------------------------------------------- Group A
class TestLoginPageLoadAndElements:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.login = fresh_login(page, base_url)
        self.page = page

    def test_a1_login_page_loads_at_login(self):
        expect(self.page).to_have_url(re.compile(r"/login"))
        assert self.page.title()

    def test_a2_welcome_heading_is_present(self):
        expect(self.login.welcome_heading).to_be_visible()

    def test_a3_username_field_is_present_and_required(self):
        expect(self.login.username_input).to_be_visible()
        expect(self.login.username_input).to_have_attribute("required", "")

    def test_a4_password_field_is_present_masked_and_required(self):
        expect(self.login.password_input).to_be_visible()
        expect(self.login.password_input).to_have_attribute("type", "password")
        expect(self.login.password_input).to_have_attribute("required", "")

    def test_a5_sign_in_button_is_present_and_enabled(self):
        expect(self.login.login_button).to_be_visible()
        expect(self.login.login_button).to_be_enabled()

    def test_a6_forgot_password_username_links_are_present(self):
        expect(self.login.forgot_password_link).to_be_visible()
        expect(self.login.forgot_username_link).to_be_visible()

    def test_a7_remember_my_username_checkbox_present_and_unchecked(self):
        expect(self.login.remember_checkbox).to_be_visible()
        expect(self.login.remember_checkbox).not_to_be_checked()

    def test_a8_register_link_points_to_the_sign_up_url(self):
        expect(self.login.register_link).to_have_attribute(
            "href", "https://sikka.ai/SelfDrivingPractice"
        )

    def test_a9_footer_links_are_present(self):
        for name in ["Support", "Terms of Service", "Privacy Policy", "HIPAA Policy"]:
            expect(self.page.get_by_role("link", name=name)).to_be_visible()

    def test_a10_authorized_use_warning_text_is_present(self):
        expect(self.login.warning_text).to_be_visible()


# --------------------------------------------------------------------------- Group B
class TestLoginFieldBehavior:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.login = fresh_login(page, base_url)
        self.page = page

    def test_b1_password_is_masked_by_default(self):
        assert self.login.get_password_field_type() == "password"

    def test_b2_toggle_reveals_the_password(self):
        self.login.password_input.fill("SomePass123")
        self.login.toggle_password_visibility()
        assert self.login.get_password_field_type() == "text"

    def test_b3_toggle_hides_the_password_again(self):
        self.login.password_input.fill("SomePass123")
        self.login.toggle_password_visibility()
        self.login.toggle_password_visibility()
        assert self.login.get_password_field_type() == "password"

    def test_b4_username_field_accepts_and_retains_input(self):
        self.login.username_input.fill("qa.tester@example.com")
        expect(self.login.username_input).to_have_value("qa.tester@example.com")

    def test_b5_remember_my_username_can_be_checked_and_unchecked(self):
        self.login.remember_checkbox.check()
        expect(self.login.remember_checkbox).to_be_checked()
        self.login.remember_checkbox.uncheck()
        expect(self.login.remember_checkbox).not_to_be_checked()


# --------------------------------------------------------------------------- Group C
class TestLoginValidation:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.login = fresh_login(page, base_url)
        self.page = page

    def test_c1_submitting_empty_stays_on_login_with_required_field_message(self):
        self.login.submit()
        expect(self.page).to_have_url(re.compile(r"/login"))
        # Native HTML5 validation blocks submission of the required username.
        assert self.login.get_validation_message("username") != ""

    def test_c2_username_only_no_password_stays_on_login(self):
        self.login.username_input.fill("someone@example.com")
        self.login.submit()
        expect(self.page).to_have_url(re.compile(r"/login"))
        assert self.login.get_validation_message("password") != ""

    def test_c3_password_only_no_username_stays_on_login(self):
        self.login.password_input.fill("SomePass123")
        self.login.submit()
        expect(self.page).to_have_url(re.compile(r"/login"))
        assert self.login.get_validation_message("username") != ""

    def test_c4_invalid_credentials_show_an_error_and_stay_on_login(self):
        self.login.attempt_login("invalid_user_qa@example.com", "WrongPass!123")
        expect(self.page).to_have_url(re.compile(r"/login"))
        # The app shows a generic "Login failed..." message; assert an error is
        # shown rather than exact wording (same text is reused for transient 500s).
        expect(self.login.error_message.first).to_be_visible(timeout=15_000)

    def test_c5_whitespace_only_credentials_are_rejected(self):
        self.login.attempt_login("   ", "   ")
        expect(self.page).to_have_url(re.compile(r"/login"))


# --------------------------------------------------------------------------- Group D
class TestLoginSuccessfulLoginAndRouting:
    def test_d1_valid_credentials_sign_in_and_leave_login(
        self, page: Page, base_url: str, sdp_username: str, sdp_password: str
    ):
        """@sanity"""
        login = fresh_login(page, base_url)
        login.login(sdp_username, sdp_password)
        expect(page).not_to_have_url(re.compile(r"/login"), timeout=25_000)

    def test_d2_authenticated_user_visiting_login_is_redirected_away(
        self, page: Page, base_url: str, sdp_username: str, sdp_password: str
    ):
        login = fresh_login(page, base_url)
        login.login(sdp_username, sdp_password)
        expect(page).not_to_have_url(re.compile(r"/login"), timeout=25_000)

        # Visiting /login again should not leave the user on the login form.
        page.goto("/login")
        page.wait_for_load_state("domcontentloaded")
        expect(page).not_to_have_url(re.compile(r"/login$"), timeout=15_000)

    def test_d3_protected_route_while_unauthenticated_redirects_to_login(
        self, page: Page, base_url: str
    ):
        page.goto("/intake-form-controller")
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)


# --------------------------------------------------------------------------- Group E
class TestLoginForgotPasswordUsername:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.login = fresh_login(page, base_url)
        self.page = page

    def test_e1_forgot_password_opens_the_reset_view(self):
        self.login.open_forgot_password()
        expect(self.login.recovery_heading("Password")).to_be_visible()
        expect(self.login.recovery_email_input).to_be_visible()
        expect(self.login.recovery_submit_button).to_be_visible()

    def test_e2_forgot_password_submit_disabled_until_email_entered(self):
        self.login.open_forgot_password()
        expect(self.login.recovery_submit_button).to_be_disabled()
        self.login.recovery_email_input.fill("reset.test@example.com")
        expect(self.login.recovery_submit_button).to_be_enabled()
        # Deliberately NOT clicking Submit (would send a real reset email).

    def test_e3_forgot_password_back_to_login_returns_to_the_form(self):
        self.login.open_forgot_password()
        self.login.back_to_login()
        expect(self.login.username_input).to_be_visible()

    def test_e4_forgot_username_opens_the_recovery_view(self):
        self.login.open_forgot_username()
        expect(self.login.recovery_heading("Username")).to_be_visible()
        expect(self.login.recovery_email_input).to_be_visible()
        expect(self.login.recovery_submit_button).to_be_visible()

    def test_e5_forgot_username_submit_disabled_until_email_entered(self):
        self.login.open_forgot_username()
        expect(self.login.recovery_submit_button).to_be_disabled()
        self.login.recovery_email_input.fill("recover.test@example.com")
        expect(self.login.recovery_submit_button).to_be_enabled()

    def test_e6_forgot_username_back_to_login_returns_to_the_form(self):
        self.login.open_forgot_username()
        self.login.back_to_login()
        expect(self.login.username_input).to_be_visible()


# --------------------------------------------------------------------------- Group F
class TestLoginSecurity:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.login = fresh_login(page, base_url)
        self.page = page

    def test_f1_sql_injection_style_input_is_handled_safely(self):
        self.login.attempt_login("' OR '1'='1", "' OR '1'='1")
        # Must not authenticate; stays on /login without crashing.
        expect(self.page).to_have_url(re.compile(r"/login"))
        expect(self.login.username_input).to_be_visible()

    def test_f2_xss_style_input_does_not_execute_and_is_handled_safely(self):
        dialog_fired = {"value": False}

        def on_dialog(dialog):
            dialog_fired["value"] = True
            try:
                dialog.dismiss()
            except Exception:
                pass

        self.page.on("dialog", on_dialog)
        self.login.attempt_login("<script>alert(1)</script>", "x<script>alert(2)</script>")
        expect(self.page).to_have_url(re.compile(r"/login"))
        expect(self.login.username_input).to_be_visible()
        assert dialog_fired["value"] is False

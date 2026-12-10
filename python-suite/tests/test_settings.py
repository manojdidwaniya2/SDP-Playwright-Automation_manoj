"""SDP Settings - Regression Suite (Python port of tests/sdp/settings.spec.ts)

Deep, READ-ONLY coverage of the Settings page (/settings) - the most
configuration-sensitive page in the app.

SAFETY - STRICTLY READ-ONLY: The suite NEVER clicks Save, NEVER changes any
dropdown / radio / checkbox (which would enable Save and persist practice
configuration), NEVER uploads a logo, and NEVER adds/edits/deletes an email
recipient. It only switches category tabs (a view change) and asserts
structure, labels, and the disabled state of Save.

Groups:
    A. Access & Page Load
    B. Header
    C. Category navigation
    D. Practice Profile read-only info
    E. Config form safety (Save disabled)
    F. Category switching
    G. Navigation
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.settings_page import SettingsPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_settings(page: Page) -> SettingsPage:
    login_and_ensure_practice(page)
    settings = SettingsPage(page)
    settings.goto()
    return settings


# --------------------------------------------------------------------------- Group A
class TestSettingsAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(SettingsPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_settings(self, page: Page, base_url: str):
        settings = login_and_open_settings(page)
        expect(page).to_have_url(re.compile(r"/settings"))
        expect(settings.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_is_present(self, page: Page, base_url: str):
        settings = login_and_open_settings(page)
        expect(settings.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _SettingsBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.settings = login_and_open_settings(page)
        expect(self.settings.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestSettingsHeader(_SettingsBase):
    def test_b1_page_heading_reads_settings(self):
        expect(self.settings.heading).to_be_visible()


# ---- Group C: Category navigation ----
# All 14 category tabs are checked in a single session (each test re-logs in
# via the shared fixture, so consolidating avoids 13 extra logins and keeps
# the run well within time limits).
class TestSettingsCategoryNavigation(_SettingsBase):
    def test_c1_all_14_settings_categories_are_present(self):
        for cat in SettingsPage.CATEGORIES:
            expect(self.settings.category_tab(cat)).to_be_visible()


# ---- Group D: Practice Profile read-only info ----
class TestSettingsPracticeProfileInfo(_SettingsBase):
    def test_d1_practice_information_card_is_visible(self):
        expect(self.settings.practice_info_heading).to_be_visible()

    def test_d2_account_information_card_is_visible(self):
        expect(self.settings.account_info_heading).to_be_visible()

    def test_d3_pms_information_card_is_visible(self):
        expect(self.settings.pms_info_heading).to_be_visible()

    def test_d4_apis_writeback_capabilities_card_is_visible(self):
        expect(self.settings.writeback_caps_heading).to_be_visible()

    def test_d5_practice_configuration_block_is_visible(self):
        expect(self.settings.practice_config_heading).to_be_visible()


# ---- Group E: Config form safety ----
class TestSettingsConfigFormSafety(_SettingsBase):
    def test_e1_save_button_is_disabled_with_no_unsaved_changes(self):
        # Save must stay disabled; the suite never changes a control to enable it.
        expect(self.settings.save_button.first).to_be_disabled()

    def test_e2_cancel_button_is_disabled_with_no_unsaved_changes(self):
        expect(self.settings.cancel_button.first).to_be_disabled()


# ---- Group F: Category switching ----
class TestSettingsCategorySwitching(_SettingsBase):
    def test_f1_switching_to_application_settings_keeps_the_page_stable(self):
        self.settings.open_category("Application Settings")
        expect(
            self.page.get_by_role("heading", name=re.compile("Application settings", re.IGNORECASE))
        ).to_be_visible(timeout=10_000)
        expect(self.settings.heading).to_be_visible()

    def test_f2_switching_to_users_and_roles_keeps_the_page_stable(self):
        self.settings.open_category("Users & roles")
        expect(self.settings.heading).to_be_visible()

    def test_f3_returning_to_practice_profile_keeps_the_page_stable(self):
        self.settings.open_category("Application Settings")
        self.settings.open_category("Practice Profile")
        expect(self.settings.practice_info_heading).to_be_visible()


# ---- Group G: Navigation ----
class TestSettingsNavigation(_SettingsBase):
    def test_g1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.settings.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.settings.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

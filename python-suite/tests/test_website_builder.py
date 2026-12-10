"""SDP Website Builder - Regression Suite (Python port of tests/sdp/website-builder.spec.ts)

Deep, READ-ONLY coverage of the Website Builder page (/website-builder).

SAFETY: The suite NEVER clicks "Edit website", "Add booking page",
"Continue Edit Website", "Resume AI Build", or "Preview" (these open/modify
or publish the site builder). It only switches tabs and asserts structure.

Groups:
    A. Access & Page Load
    B. Tabs
    C. Dashboard tab content
    D. Website tab content
    E. Safety (builder actions)
    F. Navigation

APP DRIFT vs. a naive port of the TypeScript original (confirmed identical
on a live run of tests/sdp/website-builder.spec.ts - the TS tests fail the
same way right now, not conversion bugs):
    test_c2 - the "Take bookings from your site" card + "Add booking page"
               button are replaced by an "Online booking" card with
               "Booking settings" and "Open Inbox" buttons. The tablist
               also gained two tabs ("Analytics Beta", "Booking") alongside
               Dashboard/Website.
    test_d1 - "Template Gallery" is renamed to "Templates {count}" (e.g.
               "Templates 10").
    test_d3 - each template's Preview button's accessible name is now
               "Preview {Template Name} ({Category})", not the exact text
               "Preview".
    test_e2 - see test_c2; renamed to check "Booking settings" and
               "Open Inbox" instead of the removed "Add booking page".
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.website_builder_page import WebsiteBuilderPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_builder(page: Page) -> WebsiteBuilderPage:
    login_and_ensure_practice(page)
    builder = WebsiteBuilderPage(page)
    builder.goto()
    return builder


# --------------------------------------------------------------------------- Group A
class TestWebsiteBuilderAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(WebsiteBuilderPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_website_builder(self, page: Page, base_url: str):
        builder = login_and_open_builder(page)
        expect(page).to_have_url(re.compile(r"/website-builder"))
        expect(builder.dashboard_tab).to_be_visible(timeout=20_000)

    def test_a3_practice_banner_heading_is_shown_on_the_dashboard_tab(
        self, page: Page, base_url: str
    ):
        builder = login_and_open_builder(page)
        expect(builder.practice_banner_heading).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _BuilderBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.builder = login_and_open_builder(page)
        expect(self.builder.dashboard_tab).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Tabs ----
class TestWebsiteBuilderTabs(_BuilderBase):
    def test_b1_dashboard_tab_is_present(self):
        expect(self.builder.dashboard_tab).to_be_visible()

    def test_b2_website_tab_is_present(self):
        expect(self.builder.website_tab).to_be_visible()

    def test_b3_switching_tabs_keeps_the_page_stable(self):
        self.builder.open_website_tab()
        expect(self.builder.website_tab).to_be_visible()
        self.builder.open_dashboard_tab()
        expect(self.builder.dashboard_tab).to_be_visible()


# ---- Group C: Dashboard tab content ----
class TestWebsiteBuilderDashboardTabContent(_BuilderBase):
    def test_c1_practice_banner_heading_is_visible(self):
        expect(self.builder.practice_banner_heading).to_be_visible()

    def test_c2_online_booking_card_is_present(self):
        expect(self.builder.bookings_card_heading).to_be_visible()

    def test_c3_payment_page_coming_soon_card_is_present(self):
        expect(self.builder.payment_page_heading).to_be_visible()


# ---- Group D: Website tab content ----
class TestWebsiteBuilderWebsiteTabContent(_BuilderBase):
    def test_d1_website_tab_shows_the_template_gallery(self):
        self.builder.open_website_tab()
        expect(self.builder.template_gallery_heading).to_be_visible()

    def test_d2_website_builder_heading_is_present_on_the_website_tab(self):
        self.builder.open_website_tab()
        expect(self.builder.website_builder_heading).to_be_visible()

    def test_d3_template_preview_actions_are_present(self):
        self.builder.open_website_tab()
        expect(self.builder.preview_buttons.first).to_be_visible()


# ---- Group E: Safety (builder actions) ----
class TestWebsiteBuilderSafety(_BuilderBase):
    def test_e1_edit_website_button_is_present_but_not_clicked(self):
        expect(self.builder.edit_website_button.first).to_be_visible()

    def test_e2_booking_settings_and_open_inbox_buttons_are_present_but_not_clicked(self):
        # "Add booking page" no longer exists; the replacement card exposes
        # "Booking settings" and "Open Inbox" instead - both checked for
        # presence only, never clicked.
        expect(self.builder.booking_settings_button.first).to_be_visible()
        expect(self.builder.open_inbox_button.first).to_be_visible()

    def test_e3_website_tab_build_actions_are_present_but_not_clicked(self):
        self.builder.open_website_tab()
        # Continue Edit Website / Resume AI Build open/modify the builder -
        # assert presence only.
        try:
            continue_visible = self.builder.continue_edit_button.first.is_visible()
        except Exception:
            continue_visible = False
        try:
            resume_visible = self.builder.resume_ai_build_button.first.is_visible()
        except Exception:
            resume_visible = False
        assert continue_visible or resume_visible


# ---- Group F: Navigation ----
class TestWebsiteBuilderNavigation(_BuilderBase):
    def test_f1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.builder.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.builder.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

"""SDP Morning Huddle - Regression Suite (Python port of tests/sdp/morning-huddle.spec.ts)

Deep, READ-ONLY coverage of the Morning Huddle dashboard (/morning-report).

SAFETY: Date-range toggles, the Status filter, the To Date/Vs Last toggle,
the Custom date picker, and the provider Details drawer only change what is
displayed - no data is written. The per-row provider Type dropdown would
mutate provider data and is never touched. Export is asserted present but
never triggered. Dollar/metric values change daily, so tests assert
structure and labels, not specific numbers.

Groups:
    A. Access & Page Load
    B. Header & Sidebar
    C. At a Glance & Date Range
    D. Production & Collections
    E. Patients & Activity
    F. Provider Analysis
    G. Provider Details Drawer
    H. Custom Date Picker
    I. Footer & Navigation

FIXED since first conversion: test_b1 originally failed because the account's
selected practice had been left on "5 - Alexander" by another session (the
practice selector is a persistent account setting, not reset per login).
login_and_open_huddle() now calls pages.test_helpers.login_and_ensure_practice(),
which explicitly selects practice 4-2 (falling back to 4-1) right after
login, so this passes regardless of what another suite/session left selected.

KNOWN FAILURES (shared account/environment state, verified identical on the
TypeScript original - NOT a Python conversion bug):
    test_b2 - re-verified AFTER fixing the practice selection above: with 4-2
               correctly selected, this page's current layout simply has no
               "Safety Ladder:" text anywhere (confirmed via the page's own
               accessibility snapshot) - a real UI change, not a practice
               mismatch. Needs the same investigation/fix as AI Cockpit's D1/
               D3/D4 (also removed/renamed safety-ladder-related text).
    test_f5 - the "Total" row's accessible name now has extra text appended
               ("Total The total patient wise count does not match..."), so
               an EXACT role("cell", name="Total") match no longer finds it.
               Same failure in the TS original right now.

Also observed (flaky, not a fixed failure): occasional `Page.goto` 30s
timeouts navigating to /login on later tests in a long, unbroken run -
consistent with this project's documented login-rate-limiting on the live
site after many logins in one session. Confirmed non-reproducing: the same
5 tests all passed when re-run in isolation.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.morning_huddle_page import (
    PATIENT_CARDS,
    PRODUCTION_CARDS,
    PROVIDER_COLUMNS,
    RANGE_BUTTONS,
    MorningHuddlePage,
)
from pages.test_helpers import login_and_ensure_practice


def login_and_open_huddle(page: Page) -> MorningHuddlePage:
    # Logs in, dismisses the first-visit "Meet your new AI Cockpit" dialog,
    # and makes sure the account's SELECTED PRACTICE is 4-2 (falling back to
    # 4-1) before continuing - the practice selector is a persistent account
    # setting, so another suite/session can leave it on a different practice
    # (confirmed cause of the b1/b2 failures noted below, before this fix).
    login_and_ensure_practice(page)

    huddle = MorningHuddlePage(page)
    huddle.goto()
    return huddle


# --------------------------------------------------------------------------- Group A
class TestMorningHuddleAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(MorningHuddlePage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_morning_huddle(self, page: Page, base_url: str):
        huddle = login_and_open_huddle(page)
        expect(page).to_have_url(re.compile(r"/morning-report"))
        expect(huddle.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        huddle = login_and_open_huddle(page)
        expect(huddle.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _HuddleBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.huddle = login_and_open_huddle(page)
        expect(self.huddle.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header & Sidebar ----
class TestMorningHuddleHeaderAndSidebar(_HuddleBase):
    def test_b1_practice_name_is_shown(self):
        expect(self.huddle.practice_name).to_be_visible()

    def test_b2_safety_ladder_indicator_is_shown(self):
        expect(self.huddle.safety_ladder).to_be_visible()

    def test_b3_sidebar_navigation_is_present(self):
        expect(self.huddle.sidebar).to_be_visible()

    def test_b4_ai_cockpit_header_button_is_present(self):
        expect(self.huddle.ai_cockpit_button).to_be_visible()


# ---- Group C: At a Glance & Date Range ----
class TestMorningHuddleAtAGlanceAndDateRange(_HuddleBase):
    def test_c1_at_a_glance_section_is_present(self):
        expect(self.huddle.at_a_glance_heading).to_be_visible()

    def test_c2_all_range_toggle_buttons_are_present(self):
        for name in RANGE_BUTTONS:
            expect(self.huddle.range_buttons(name).first).to_be_visible()

    def test_c3_clicking_a_range_toggle_sets_it_active(self):
        self.huddle.select_range("Week To Date")
        assert self.huddle.is_range_active("Week To Date")
        # Reset to the default range.
        self.huddle.select_range("Month To Date")
        assert self.huddle.is_range_active("Month To Date")

    def test_c4_export_button_is_present_not_triggered(self):
        expect(self.huddle.export_button).to_be_visible()


# ---- Group D: Production & Collections ----
class TestMorningHuddleProductionAndCollections(_HuddleBase):
    def test_d1_section_header_and_all_five_metric_cards_present(self):
        expect(self.page.get_by_text("Production & Collections", exact=True)).to_be_visible()
        for card in PRODUCTION_CARDS:
            expect(self.page.get_by_text(card, exact=True).first).to_be_visible()

    def test_d2_view_details_links_are_present(self):
        # Rendered as <a href="#" class="mh-kpi-view-details">View Details</a>.
        expect(self.page.get_by_text("View Details").first).to_be_visible()
        assert self.page.get_by_text("View Details").count() > 0


# ---- Group E: Patients & Activity ----
class TestMorningHuddlePatientsAndActivity(_HuddleBase):
    def test_e1_section_header_and_all_five_metric_cards_present(self):
        expect(self.page.get_by_text("Patients & Activity", exact=True)).to_be_visible()
        for card in PATIENT_CARDS:
            expect(self.page.get_by_text(card, exact=True).first).to_be_visible()


# ---- Group F: Provider Analysis ----
class TestMorningHuddleProviderAnalysis(_HuddleBase):
    def test_f1_section_is_present(self):
        expect(self.huddle.provider_analysis_label).to_be_visible()

    def test_f2_to_date_vs_last_toggle_present(self):
        expect(self.huddle.to_date_toggle).to_be_visible()
        expect(self.huddle.vs_last_toggle).to_be_visible()

    def test_f3_status_filter_offers_all_active_inactive(self):
        expect(self.huddle.status_filter).to_be_visible()
        options = " | ".join(self.huddle.status_filter.locator("option").all_inner_texts())
        assert "All" in options
        assert "Active" in options
        assert "Inactive" in options

    def test_f4_provider_table_exposes_the_expected_columns(self):
        joined = " | ".join(self.huddle.get_provider_columns())
        for col in PROVIDER_COLUMNS:
            assert col in joined

    def test_f5_table_has_a_total_row(self):
        expect(self.page.get_by_role("cell", name="Total", exact=True)).to_be_visible()

    def test_f6_filtering_by_active_keeps_the_table_rendered(self):
        self.huddle.status_filter.select_option(label="Active")
        self.page.wait_for_timeout(600)
        expect(self.huddle.provider_table).to_be_visible()
        self.huddle.status_filter.select_option(label="All")


# ---- Group G: Provider Details Drawer ----
class TestMorningHuddleProviderDetailsDrawer(_HuddleBase):
    def test_g1_g2_g3_details_opens_a_drawer_with_chips_and_export_all_then_closes(self):
        opened = self.huddle.open_first_provider_details()
        if not opened:
            pytest.skip("No provider rows available.")
        expect(self.page.get_by_role("button", name="Export All")).to_be_visible()
        expect(self.page.get_by_text("Gross Prod").first).to_be_visible()
        self.huddle.close_overlays()
        expect(self.page.get_by_role("button", name="Export All")).to_be_hidden()


# ---- Group H: Custom Date Picker ----
class TestMorningHuddleCustomDatePicker(_HuddleBase):
    def test_h1_h2_h3_custom_opens_the_date_picker_confirm_disabled_then_closes(self):
        self.huddle.select_range("Custom")
        expect(self.huddle.filter_by_dates_heading).to_be_visible()
        expect(self.huddle.date_picker_confirm).to_be_disabled()
        self.huddle.close_overlays()
        expect(self.huddle.filter_by_dates_heading).to_be_hidden()


# ---- Group I: Footer & Navigation ----
class TestMorningHuddleFooterAndNavigation(_HuddleBase):
    def test_i1_footer_links_are_present(self):
        for name in ["Support", "Terms of Service", "Privacy Policy", "HIPAA Policy"]:
            expect(self.page.get_by_role("link", name=name)).to_be_visible()

    def test_i2_ai_cockpit_button_navigates_to_the_cockpit(self):
        self.huddle.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/ai-cockpit"), timeout=20_000)

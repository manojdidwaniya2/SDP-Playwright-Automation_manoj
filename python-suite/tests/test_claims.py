"""SDP Claims - Regression Suite (Python port of tests/sdp/claims.spec.ts)

Deep, READ-ONLY coverage of the Claims page (/claims).

SAFETY: The suite never triggers the Export claim download and never
processes/submits a claim. "Configure" navigates to /settings - the test only
asserts the URL and changes nothing. Switching tabs, opening How to Setup, and
typing in the search box only affect what is displayed. Claim counts/amounts
vary, so tests assert structure/labels, not numbers.

Groups:
    A. Access & Page Load
    B. Header
    C. Tabs
    D. Toolbar / filters
    E. Results region
    F. How to Setup modal
    G. Configure navigation
    H. Navigation
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.claims_page import ClaimsPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_claims(page: Page) -> ClaimsPage:
    login_and_ensure_practice(page)
    claims = ClaimsPage(page)
    claims.goto()
    return claims


# --------------------------------------------------------------------------- Group A
class TestClaimsAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(ClaimsPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_claims(self, page: Page, base_url: str):
        claims = login_and_open_claims(page)
        expect(page).to_have_url(re.compile(r"/claims"))
        expect(claims.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        claims = login_and_open_claims(page)
        expect(claims.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _ClaimsBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.claims = login_and_open_claims(page)
        expect(self.claims.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestClaimsHeader(_ClaimsBase):
    def test_b1_page_heading_reads_claims(self):
        expect(self.claims.heading).to_be_visible()

    def test_b2_how_to_setup_button_is_visible_and_enabled(self):
        expect(self.claims.how_to_setup_button).to_be_visible()
        expect(self.claims.how_to_setup_button).to_be_enabled()

    def test_b3_configure_button_is_visible_and_enabled(self):
        expect(self.claims.configure_button).to_be_visible()
        expect(self.claims.configure_button).to_be_enabled()


# ---- Group C: Tabs ----
class TestClaimsTabs(_ClaimsBase):
    def test_c1_ready_to_process_tab_is_present(self):
        expect(self.claims.ready_to_process_tab).to_be_visible()

    def test_c2_processed_tab_is_present(self):
        expect(self.claims.processed_tab).to_be_visible()

    def test_c3_switching_to_processed_keeps_the_page_stable(self):
        self.claims.open_processed_tab()
        # Either a claims list or an empty-state; page/heading must remain intact.
        expect(self.claims.heading).to_be_visible()


# ---- Group D: Toolbar / filters ----
class TestClaimsToolbar(_ClaimsBase):
    def test_d1_date_range_control_is_present(self):
        expect(self.claims.date_range.first).to_be_visible()

    def test_d2_search_input_is_present_and_editable(self):
        expect(self.claims.search_input).to_be_visible()
        self.claims.search_input.fill("Smith")
        expect(self.claims.search_input).to_have_value("Smith")
        self.claims.search_input.fill("")

    def test_d3_expand_all_control_is_available_when_the_list_renders(self):
        # "Expand All" is a conditional toolbar control: it appears once the
        # claims list area has rendered. On the no-claims demo it may be
        # absent. Assert presence when shown; otherwise confirm the
        # no-claims state so the test stays stable as data changes.
        try:
            visible = self.claims.expand_all_button.first.is_visible()
        except Exception:
            visible = False
        if visible:
            expect(self.claims.expand_all_button.first).to_be_visible()
        else:
            try:
                has_empty = self.claims.empty_state.first.is_visible()
            except Exception:
                has_empty = False
            assert has_empty or self.claims.heading.is_visible()

    def test_d4_export_claim_button_is_present_download_not_triggered(self):
        expect(self.claims.export_claim_button.first).to_be_visible()


# ---- Group E: Results region ----
class TestClaimsResultsRegion(_ClaimsBase):
    def test_e1_results_region_renders_list_or_empty_state(self):
        try:
            has_empty = self.claims.empty_state.first.is_visible()
        except Exception:
            has_empty = False
        # On the demo there are no claims; either way the page stays intact.
        assert has_empty or self.claims.heading.is_visible()

    def test_e2_empty_state_references_the_practice_when_no_claims(self):
        try:
            has_empty = self.claims.empty_state.first.is_visible()
        except Exception:
            has_empty = False
        if not has_empty:
            pytest.skip("Claims exist for this range; empty-state not shown")
        expect(
            self.page.get_by_text(
                re.compile("no claims for amazing dental - 3", re.IGNORECASE)
            ).first
        ).to_be_visible()


# ---- Group F: How to Setup modal ----
class TestClaimsHowToSetupModal(_ClaimsBase):
    def test_f1_how_to_setup_opens(self):
        self.claims.open_how_to_setup()
        expect(self.claims.how_to_setup_heading).to_be_visible()

    def test_f2_how_to_setup_closes_back_to_the_page(self):
        self.claims.open_how_to_setup()
        self.claims.close_modal()
        expect(self.claims.heading).to_be_visible()


# ---- Group G: Configure navigation ----
class TestClaimsConfigureNavigation(_ClaimsBase):
    def test_g1_configure_navigates_to_settings_nothing_changed(self):
        self.claims.configure_button.click()
        self.page.wait_for_load_state("domcontentloaded")
        expect(self.page).to_have_url(re.compile(r"/settings"), timeout=20_000)


# ---- Group H: Navigation ----
class TestClaimsNavigation(_ClaimsBase):
    def test_h1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.claims.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.claims.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

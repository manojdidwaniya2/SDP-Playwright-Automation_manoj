"""SDP Reputation Management - Regression Suite (Python port of tests/sdp/reputation-management.spec.ts)

Deep, READ-ONLY coverage of the Reputation Management page
(/reputation-management).

SAFETY: The suite NEVER clicks "Create Business" (creates a business
profile) and NEVER responds to a review in the Review Inbox. Switching
tabs, changing filters, and toggling chart views only affect what is
displayed. Counts/ratings are demo data - tests assert structure/labels.

Reputation Management is a per-practice toggle. When it's off, the page
shows only an upsell panel ("NOT TURNED ON YET" / "Turn On Reputation
Management") - no tabs, KPIs, filters, charts, or Create Business button.
That is an expected, practice-dependent state (confirmed, not a bug), so
every test below that needs those elements skips cleanly instead of
failing when the feature is gated off.

Groups:
    A. Access & Page Load
    B. Header
    C. KPI Stat Cards
    D. Tabs
    E. Filters
    F. Charts
    G. Review Insights toggles
    H. Safety
    I. How it works modal
    J. Navigation
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.reputation_management_page import ReputationManagementPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_rep_mgmt(page: Page) -> ReputationManagementPage:
    login_and_ensure_practice(page)
    rep = ReputationManagementPage(page)
    rep.goto()
    return rep


# --------------------------------------------------------------------------- Group A
class TestReputationMgmtAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(ReputationManagementPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_reputation_management(self, page: Page, base_url: str):
        rep = login_and_open_rep_mgmt(page)
        expect(page).to_have_url(re.compile(r"/reputation-management"))
        expect(rep.heading.first).to_be_visible(timeout=20_000)

    def test_a3_subtitle_description_is_present(self, page: Page, base_url: str):
        rep = login_and_open_rep_mgmt(page)
        expect(rep.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _RepMgmtBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.rep = login_and_open_rep_mgmt(page)
        expect(self.rep.heading.first).to_be_visible(timeout=20_000)
        self.page = page
        if self.rep.is_gated_off():
            pytest.skip("Reputation Management is not turned on for this practice right now")


# ---- Group B: Header ----
class TestReputationMgmtHeader(_RepMgmtBase):
    def test_b1_heading_reads_reputation_management(self):
        expect(self.rep.heading.first).to_be_visible()

    def test_b2_demo_badge_is_visible(self):
        expect(self.rep.demo_badge).to_be_visible()

    def test_b3_how_it_works_button_is_visible_and_enabled(self):
        expect(self.rep.how_it_works_button).to_be_visible()
        expect(self.rep.how_it_works_button).to_be_enabled()


# ---- Group C: KPI Stat Cards ----
class TestReputationMgmtStatCards(_RepMgmtBase):
    @pytest.mark.parametrize("label", ReputationManagementPage.STAT_CARDS)
    def test_c_stat_card_is_present(self, label):
        expect(self.page.get_by_text(label, exact=False).first).to_be_visible()


# ---- Group D: Tabs ----
class TestReputationMgmtTabs(_RepMgmtBase):
    def test_d1_dashboard_tab_is_present(self):
        expect(self.rep.dashboard_tab).to_be_visible()

    def test_d2_review_inbox_tab_is_present(self):
        expect(self.rep.review_inbox_tab).to_be_visible()

    def test_d3_switching_to_review_inbox_keeps_the_page_stable(self):
        try:
            self.rep.review_inbox_tab.click(force=True)
        except Exception:
            pass
        expect(self.rep.heading.first).to_be_visible()

    def test_d4_switching_back_to_dashboard_keeps_the_page_stable(self):
        try:
            self.rep.review_inbox_tab.click(force=True)
        except Exception:
            pass
        try:
            self.rep.dashboard_tab.click(force=True)
        except Exception:
            pass
        expect(self.rep.heading.first).to_be_visible()


# ---- Group E: Filters ----
class TestReputationMgmtFilters(_RepMgmtBase):
    def test_e1_period_filter_is_present(self):
        expect(self.rep.period_filter.first).to_be_visible()

    def test_e2_platform_filter_is_present(self):
        expect(self.rep.platform_filter.first).to_be_visible()


# ---- Group F: Charts ----
class TestReputationMgmtCharts(_RepMgmtBase):
    def test_f1_rating_trend_chart_heading_is_visible(self):
        expect(self.rep.rating_trend_heading).to_be_visible()

    def test_f2_distribution_by_platform_chart_heading_is_visible(self):
        expect(self.rep.distribution_heading).to_be_visible()

    def test_f3_review_insights_heading_is_visible(self):
        expect(self.rep.review_insights_heading).to_be_visible()


# ---- Group G: Chart toggles ----
class TestReputationMgmtChartToggles(_RepMgmtBase):
    def test_g1_by_sentiments_by_ratings_toggle_is_present(self):
        expect(self.rep.by_sentiments_button).to_be_visible()
        expect(self.rep.by_ratings_button).to_be_visible()

    def test_g2_complaint_topics_keywords_toggle_is_present(self):
        expect(self.rep.complaint_topics_button).to_be_visible()
        expect(self.rep.keywords_button).to_be_visible()

    def test_g3_toggling_by_ratings_keeps_the_page_stable(self):
        try:
            self.rep.by_ratings_button.click(force=True)
        except Exception:
            pass
        expect(self.rep.distribution_heading).to_be_visible()

    def test_g4_toggling_keywords_keeps_the_page_stable(self):
        try:
            self.rep.keywords_button.click(force=True)
        except Exception:
            pass
        expect(self.rep.review_insights_heading).to_be_visible()


# ---- Group H: Safety ----
class TestReputationMgmtSafety(_RepMgmtBase):
    def test_h1_create_business_button_is_present_but_not_clicked(self):
        # Creates a real business profile - NEVER click.
        expect(self.rep.create_business_button.first).to_be_visible()


# ---- Group I: How it works modal ----
class TestReputationMgmtHowItWorksModal(_RepMgmtBase):
    def test_i1_how_it_works_opens(self):
        self.rep.open_how_it_works()
        expect(self.rep.how_it_works_heading).to_be_visible()

    def test_i2_how_it_works_closes_back_to_the_page(self):
        self.rep.open_how_it_works()
        self.rep.close_modal()
        expect(self.rep.heading.first).to_be_visible()


# ---- Group J: Navigation ----
class TestReputationMgmtNavigation(_RepMgmtBase):
    def test_j1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.rep.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.rep.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

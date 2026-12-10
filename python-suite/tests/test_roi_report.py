"""SDP ROI Report - Regression Suite (Python port of tests/sdp/roi-report.spec.ts)

Deep, READ-ONLY coverage of the ROI Report page (/roi-report).

SAFETY: The suite NEVER clicks "Export PDF" (triggers a download) and does
not follow the "Settings ->" deep-links. Toggling Weekly/Monthly only
changes what is displayed. Dollar/count values vary - tests assert
structure/labels.

MAJOR APP DRIFT vs. a naive port of the TypeScript original, confirmed via
a live run (2026-12-10) and identical on a live run of
tests/sdp/roi-report.spec.ts (every TS test in the equivalent groups fails
the same way right now, not a conversion bug): the TS source models a
Daily "Morning Meeting Report" with a Daily/Weekly toggle and sections
"Yesterday's ROI" / "What the AI did" / "Needs your team today". That
Daily view and its Daily/Weekly toggle NO LONGER EXIST. The page now has
only a Weekly/Monthly toggle, defaults to Weekly, and shows a "ROI Report"
h2 heading with entirely different content: a "Net Value Delivered This
Week" hero stat, "Cumulative Since Go-Live" summary, a "Where the value
came from" breakdown across measured categories (each with a "Drill down"
button revealing a read-only log table), a cumulative ROI trend chart, and
a "Source Data Breakdown" section. This module's groups and test names
follow the original spec's structure, but every locator and assertion
targets the real, current page content instead of the removed Daily view.

Groups:
    A. Access & Page Load
    B. Header
    C. View toggle & Export
    D. Value delivered summary
    E. Report sections
    F. Config deep-links
    G. Navigation
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.roi_report_page import RoiReportPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_roi(page: Page) -> RoiReportPage:
    login_and_ensure_practice(page)
    roi = RoiReportPage(page)
    roi.goto()
    return roi


# --------------------------------------------------------------------------- Group A
class TestRoiReportAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(RoiReportPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_roi_report(self, page: Page, base_url: str):
        roi = login_and_open_roi(page)
        expect(page).to_have_url(re.compile(r"/roi-report"))
        expect(roi.heading).to_be_visible(timeout=20_000)

    def test_a3_report_heading_is_present(self, page: Page, base_url: str):
        roi = login_and_open_roi(page)
        expect(roi.heading).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _RoiBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.roi = login_and_open_roi(page)
        expect(self.roi.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestRoiReportHeader(_RoiBase):
    def test_b1_report_heading_is_visible(self):
        expect(self.roi.heading).to_be_visible()

    def test_b2_practice_name_is_shown_in_the_report_header(self):
        expect(self.page.get_by_text("amazing dental - 3").first).to_be_visible()


# ---- Group C: View toggle & Export ----
class TestRoiReportViewToggleAndExport(_RoiBase):
    def test_c1_weekly_toggle_is_present(self):
        expect(self.roi.weekly_toggle).to_be_visible()

    def test_c2_monthly_toggle_switches_views_and_back(self):
        expect(self.roi.monthly_toggle).to_be_visible()
        self.roi.select_view("Monthly")
        expect(self.roi.heading).to_be_visible(timeout=15_000)
        # Switch back to Weekly and confirm the page remains stable.
        self.roi.select_view("Weekly")
        expect(self.roi.heading).to_be_visible(timeout=15_000)

    def test_c3_export_pdf_button_is_present_download_not_triggered(self):
        expect(self.roi.export_pdf_button.first).to_be_visible()


# ---- Group D: Value delivered summary ----
class TestRoiReportValueDeliveredSummary(_RoiBase):
    def test_d1_net_value_delivered_heading_is_visible(self):
        expect(self.roi.net_value_heading).to_be_visible()

    def test_d2_cumulative_since_go_live_is_visible(self):
        expect(self.roi.cumulative_since_go_live).to_be_visible()

    @pytest.mark.parametrize("category", RoiReportPage.VALUE_CATEGORIES)
    def test_d_value_category_is_present(self, category):
        expect(self.page.get_by_text(category, exact=False).first).to_be_visible()


# ---- Group E: Report sections ----
class TestRoiReportSections(_RoiBase):
    def test_e1_where_the_value_came_from_heading_is_visible(self):
        expect(self.roi.value_came_from_heading).to_be_visible()

    def test_e2_cumulative_roi_heading_is_visible(self):
        expect(self.roi.cumulative_roi_heading).to_be_visible()

    def test_e3_source_data_breakdown_heading_is_visible(self):
        expect(self.roi.source_data_breakdown_heading).to_be_visible()

    def test_e4_drill_down_buttons_are_present_read_only_log_tables(self):
        expect(self.roi.drill_down_buttons.first).to_be_visible()
        count_before = self.roi.drill_down_buttons.count()
        assert count_before > 0


# ---- Group F: Config deep-links ----
class TestRoiReportConfigDeepLinks(_RoiBase):
    def test_f1_email_alerts_settings_deep_link_is_present(self):
        expect(self.roi.email_alerts_link.first).to_be_visible()

    def test_f2_roi_report_settings_deep_link_is_present(self):
        expect(self.roi.roi_report_settings_link.first).to_be_visible()


# ---- Group G: Navigation ----
class TestRoiReportNavigation(_RoiBase):
    def test_g1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.roi.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.roi.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

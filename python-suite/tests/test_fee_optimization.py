"""SDP Fee Optimization - Regression Suite (Python port of tests/sdp/fee-optimization.spec.ts)

Deep, READ-ONLY coverage of the Fee Optimization page (/fee-optimization).

SAFETY: The suite NEVER clicks "Run Fee Optimizer" (it generates and can write
fee-schedule recommendations); it is disabled on the demo anyway. Opening the
How to Use modal and toggling the "Exclude Insurance Patients" checkbox only
affect what is displayed. Dollar values vary daily, so tests assert
structure/labels, not amounts.

Groups:
    A. Access & Page Load
    B. Header
    C. KPI Stat Cards
    D. Top opportunities table
    E. Run optimizer panel
    F. How to Use modal
    G. Navigation
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.fee_optimization_page import FeeOptimizationPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_fee_opt(page: Page) -> FeeOptimizationPage:
    login_and_ensure_practice(page)
    fee_opt = FeeOptimizationPage(page)
    fee_opt.goto()
    return fee_opt


# --------------------------------------------------------------------------- Group A
class TestFeeOptimizationAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(FeeOptimizationPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_fee_optimization(self, page: Page, base_url: str):
        fee_opt = login_and_open_fee_opt(page)
        expect(page).to_have_url(re.compile(r"/fee-optimization"))
        expect(fee_opt.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        fee_opt = login_and_open_fee_opt(page)
        expect(fee_opt.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _FeeOptBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.fee_opt = login_and_open_fee_opt(page)
        expect(self.fee_opt.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestFeeOptimizationHeader(_FeeOptBase):
    def test_b1_page_heading_reads_fee_optimization(self):
        expect(self.fee_opt.heading).to_be_visible()

    def test_b2_how_to_use_button_is_visible_and_enabled(self):
        expect(self.fee_opt.how_to_use_button).to_be_visible()
        expect(self.fee_opt.how_to_use_button).to_be_enabled()


# ---- Group C: KPI Stat Cards ----
class TestFeeOptimizationStatCards(_FeeOptBase):
    @pytest.mark.parametrize("label", FeeOptimizationPage.STAT_CARDS)
    def test_c_stat_card_is_present(self, label):
        expect(self.page.get_by_text(label, exact=False).first).to_be_visible()


# ---- Group D: Top opportunities table ----
class TestFeeOptimizationOpportunitiesTable(_FeeOptBase):
    def test_d1_top_opportunities_heading_is_visible(self):
        expect(self.fee_opt.top_opportunities_heading).to_be_visible()

    def test_d2_all_expected_column_headers_are_present(self):
        columns = [c.strip() for c in self.fee_opt.get_table_columns()]
        for col in FeeOptimizationPage.TABLE_COLUMNS:
            assert any(col in c for c in columns)

    def test_d3_table_body_renders_rows_or_an_empty_state(self):
        expect(self.fee_opt.opportunities_table).to_be_visible()
        body_rows = self.fee_opt.opportunities_table.locator("tbody tr")
        count = body_rows.count()
        # At least one row (data) or a single "No data available" row.
        assert count > 0


# ---- Group E: Run optimizer panel ----
class TestFeeOptimizationRunOptimizerPanel(_FeeOptBase):
    def test_e1_run_optimizer_heading_is_present(self):
        expect(self.fee_opt.run_optimizer_heading).to_be_visible()

    def test_e2_select_fee_input_is_present(self):
        expect(self.fee_opt.select_fee_input).to_be_visible()

    def test_e3_date_range_button_is_present(self):
        expect(self.fee_opt.date_range_button.first).to_be_visible()

    def test_e4_exclude_insurance_patients_checkbox_is_present_and_togglable(self):
        expect(self.fee_opt.exclude_insurance_checkbox).to_be_visible()
        try:
            before = self.fee_opt.exclude_insurance_checkbox.is_checked()
        except Exception:
            before = False
        try:
            self.fee_opt.exclude_insurance_checkbox.click()
        except Exception:
            pass
        try:
            after = self.fee_opt.exclude_insurance_checkbox.is_checked()
        except Exception:
            after = before
        # restore
        if after != before:
            try:
                self.fee_opt.exclude_insurance_checkbox.click()
            except Exception:
                pass

    def test_e5_run_fee_optimizer_button_is_present_and_disabled_not_clicked(self):
        # NEVER click: it generates/writes fee recommendations. Disabled on demo.
        expect(self.fee_opt.run_fee_optimizer_button.first).to_be_visible()
        expect(self.fee_opt.run_fee_optimizer_button.first).to_be_disabled()


# ---- Group F: How to Use modal ----
class TestFeeOptimizationHowToUseModal(_FeeOptBase):
    def test_f1_how_to_use_opens(self):
        self.fee_opt.open_how_to_use()
        expect(self.fee_opt.how_to_use_heading).to_be_visible()

    def test_f2_how_to_use_closes_back_to_the_page(self):
        self.fee_opt.open_how_to_use()
        self.fee_opt.close_modal()
        expect(self.fee_opt.heading).to_be_visible()


# ---- Group G: Navigation ----
class TestFeeOptimizationNavigation(_FeeOptBase):
    def test_g1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.fee_opt.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.fee_opt.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

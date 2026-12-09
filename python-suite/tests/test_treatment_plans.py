"""SDP Treatment Plans - Regression Suite (Python port of tests/sdp/treatment-plans.spec.ts)

Deep, READ-ONLY coverage of the Treatment Plans page (/treatment). The page
heading is "Treatment Plan Analysis".

SAFETY: Opening the How to Use modal, the Edit Filters panel, and changing
the Category select only affect what is displayed. The suite verifies that
"Send Follow-Up" exists but NEVER clicks it (it sends a real outreach), and
never triggers the Export CSV download. Dollar/percent values and funnel
counts vary daily, so tests assert structure/labels, not numeric values.

Groups:
    A. Access & Page Load
    B. Header
    C. KPI Stat Cards
    D. Treatment Funnel
    E. High-Value Opportunities (filters)
    F. Actions (safety)
    G. How to Use Modal
    H. Navigation

APP DRIFT vs. a naive port of the TypeScript original (confirmed identical
on a live run of tests/sdp/treatment-plans.spec.ts - the TS test fails the
same way right now, not a conversion bug):
    test_f1 - when the "Treatment Plans High-Value Opportunities" agent is
               in "Live" (auto-send) mode, the button previously labeled
               "Send Follow-Up" is relabeled "Run Agent" and disabled, with
               explanatory text ("...is currently Live and sends follow-ups
               automatically, so you are not able to manually send this
               campaign..."). TreatmentPlansPage.send_follow_up_button now
               matches either name.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.treatment_plans_page import TreatmentPlansPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_treatment(page: Page) -> TreatmentPlansPage:
    login_and_ensure_practice(page)
    treatment = TreatmentPlansPage(page)
    treatment.goto()
    return treatment


# --------------------------------------------------------------------------- Group A
class TestTreatmentPlansAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(TreatmentPlansPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_treatment_plans(self, page: Page, base_url: str):
        treatment = login_and_open_treatment(page)
        expect(page).to_have_url(re.compile(r"/treatment"))
        expect(treatment.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        treatment = login_and_open_treatment(page)
        expect(treatment.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _TreatmentBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.treatment = login_and_open_treatment(page)
        expect(self.treatment.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestTreatmentPlansHeader(_TreatmentBase):
    def test_b1_page_heading_reads_treatment_plan_analysis(self):
        expect(self.treatment.heading).to_be_visible()

    def test_b2_how_to_use_button_is_visible_and_enabled(self):
        expect(self.treatment.how_to_use_button).to_be_visible()
        expect(self.treatment.how_to_use_button).to_be_enabled()

    def test_b3_practice_name_is_shown_in_the_context_header(self):
        expect(self.treatment.practice_name).to_be_visible()


# ---- Group C: KPI Stat Cards ----
class TestTreatmentPlansStatCards(_TreatmentBase):
    @pytest.mark.parametrize("label", TreatmentPlansPage.STAT_CARDS)
    def test_c_stat_card_is_present(self, label):
        expect(self.page.get_by_text(label, exact=False).first).to_be_visible()


# ---- Group D: Treatment Funnel ----
class TestTreatmentPlansFunnel(_TreatmentBase):
    def test_d1_funnel_heading_is_visible(self):
        expect(self.treatment.funnel_heading).to_be_visible()

    @pytest.mark.parametrize("stage", TreatmentPlansPage.FUNNEL_STAGES)
    def test_d_funnel_stage_is_present(self, stage):
        expect(self.page.get_by_text(stage, exact=False).first).to_be_visible()


# ---- Group E: High-Value Opportunities (filters) ----
class TestTreatmentPlansOpportunities(_TreatmentBase):
    def test_e1_opportunities_heading_is_visible(self):
        expect(self.treatment.opportunities_heading).to_be_visible()

    def test_e2_search_input_is_present_readonly_picker_trigger(self):
        # The search field is readonly: clicking it opens a patient/plan picker
        # rather than accepting free text. Assert presence + readonly, not typing.
        expect(self.treatment.search_input).to_be_visible()
        expect(self.treatment.search_input).to_have_attribute("readonly", "")

    def test_e3_category_select_exposes_multiple_options(self):
        expect(self.treatment.category_select).to_be_visible()
        options = self.treatment.get_category_options()
        assert len(options) > 1

    def test_e4_changing_category_keeps_the_page_stable(self):
        options = self.treatment.get_category_options()
        # Pick a non-default option by label if available.
        target = next((o for o in options if o and not re.search("all", o, re.IGNORECASE)), None)
        if not target and len(options) > 1:
            target = options[1]
        if target:
            try:
                self.treatment.category_select.select_option(label=target)
            except Exception:
                self.treatment.category_select.select_option(index=1)
        expect(self.treatment.opportunities_heading).to_be_visible()
        expect(self.treatment.heading).to_be_visible()

    def test_e5_edit_filters_opens_a_panel_without_navigating_away(self):
        self.treatment.open_edit_filters()
        expect(self.treatment.heading).to_be_visible()


# ---- Group F: Actions (safety) ----
class TestTreatmentPlansActions(_TreatmentBase):
    def test_f1_send_follow_up_exists_and_is_not_clicked_read_only(self):
        # Button may be disabled until a row is selected; just assert presence.
        expect(self.treatment.send_follow_up_button.first).to_be_visible()

    def test_f2_export_csv_button_is_present_download_not_triggered(self):
        expect(self.treatment.export_csv_button.first).to_be_visible()


# ---- Group G: How to Use Modal ----
class TestTreatmentPlansHowToUseModal(_TreatmentBase):
    def test_g1_how_to_use_opens_and_closes(self):
        self.treatment.open_how_to_use()
        expect(self.treatment.how_to_use_heading).to_be_visible()
        self.treatment.close_modal()
        expect(self.treatment.heading).to_be_visible()


# ---- Group H: Navigation ----
class TestTreatmentPlansNavigation(_TreatmentBase):
    def test_h1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.treatment.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.treatment.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

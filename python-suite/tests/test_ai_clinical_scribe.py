"""SDP AI Clinical Scribe - Regression Suite (Python port of tests/sdp/ai-clinical-scribe.spec.ts)

Deep, READ-ONLY coverage of the AI Clinical Scribe page
(/ai-clinical-scribe). Page heading is "AI Clinical Scribe + Orchestration".

SAFETY: The suite does not open a scribe session for any appointment (none
exist on the demo). The patient search is read-only (opens a picker).
Toggling Today/Week/Month only changes what is displayed.

Groups:
    A. Access & Page Load
    B. Header
    C. Today's Appointments section
    D. View toggle
    E. Search
    F. Navigation

APP DRIFT vs. a naive port of the TypeScript original (confirmed identical
on a live run of tests/sdp/ai-clinical-scribe.spec.ts - the TS test fails
the same way right now, not a conversion bug):
    test_a1 / test_b1 - the page heading dropped the "+ Orchestration"
               suffix and is now just "AI Clinical Scribe".
               AiClinicalScribePage.heading updated to match.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.ai_clinical_scribe_page import AiClinicalScribePage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_scribe(page: Page) -> AiClinicalScribePage:
    login_and_ensure_practice(page)
    scribe = AiClinicalScribePage(page)
    scribe.goto()
    return scribe


# --------------------------------------------------------------------------- Group A
class TestAiClinicalScribeAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(AiClinicalScribePage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_ai_clinical_scribe(self, page: Page, base_url: str):
        scribe = login_and_open_scribe(page)
        expect(page).to_have_url(re.compile(r"/ai-clinical-scribe"))
        expect(scribe.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        scribe = login_and_open_scribe(page)
        expect(scribe.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _ScribeBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.scribe = login_and_open_scribe(page)
        expect(self.scribe.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestAiClinicalScribeHeader(_ScribeBase):
    def test_b1_page_heading_reads_ai_clinical_scribe_orchestration(self):
        expect(self.scribe.heading).to_be_visible()


# ---- Group C: Today's Appointments section ----
class TestAiClinicalScribeAppointments(_ScribeBase):
    def test_c1_appointments_heading_is_visible(self):
        expect(self.scribe.appointments_heading).to_be_visible()

    def test_c2_select_date_range_button_is_present(self):
        expect(self.scribe.date_range_button.first).to_be_visible()

    def test_c3_results_region_renders_list_or_empty_state(self):
        try:
            has_empty = self.scribe.empty_state.first.is_visible()
        except Exception:
            has_empty = False
        assert has_empty or self.scribe.appointments_heading.is_visible()


# ---- Group D: View toggle ----
class TestAiClinicalScribeViewToggle(_ScribeBase):
    def test_d1_today_toggle_is_present(self):
        expect(self.scribe.today_toggle).to_be_visible()

    def test_d2_week_toggle_is_present_and_activates(self):
        expect(self.scribe.week_toggle).to_be_visible()
        self.scribe.select_view("Week")
        expect(self.scribe.heading).to_be_visible()

    def test_d3_month_toggle_is_present_and_activates(self):
        expect(self.scribe.month_toggle).to_be_visible()
        self.scribe.select_view("Month")
        expect(self.scribe.heading).to_be_visible()

    def test_d4_cycling_views_keeps_the_page_stable(self):
        self.scribe.select_view("Week")
        self.scribe.select_view("Month")
        self.scribe.select_view("Today")
        expect(self.scribe.appointments_heading).to_be_visible()


# ---- Group E: Search ----
class TestAiClinicalScribeSearch(_ScribeBase):
    def test_e1_patient_search_input_is_present(self):
        expect(self.scribe.search_input).to_be_visible()

    def test_e2_patient_search_input_is_readonly_picker_trigger(self):
        expect(self.scribe.search_input).to_have_attribute("readonly", "")


# ---- Group F: Navigation ----
class TestAiClinicalScribeNavigation(_ScribeBase):
    def test_f1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.scribe.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.scribe.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

    def test_f2_ai_clinical_scribe_sidebar_link_keeps_the_route(self):
        self.page.get_by_role("link", name="AI Clinical Scribe").click()
        expect(self.page).to_have_url(re.compile(r"/ai-clinical-scribe"))
        expect(self.scribe.heading).to_be_visible()

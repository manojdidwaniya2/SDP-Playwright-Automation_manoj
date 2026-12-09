"""SDP Patients Now - Regression Suite (Python port of tests/sdp/patients-now.spec.ts)

Deep, READ-ONLY coverage of the Patients Now page (/patients).

SAFETY: Selecting a segment, toggling the filter panel, and selecting a
patient row only change what is displayed/enabled. The suite verifies that
selecting a patient ENABLES "Run Agent" but NEVER clicks it (it would send a
real outreach campaign), and never triggers the Export CSV download. Segment
counts vary daily, so tests assert segment names and structure, not numbers.

Groups:
    A. Access & Page Load
    B. Header
    C. Segment Library
    D. Results Panel
    E. Patient Table
    F. Actions
    G. Modals
    H. Footer & Navigation

FIXED vs. a naive port of the TypeScript original (verified live):
    test_f3 - on a fresh page load no segment is selected by default (the
               Results panel shows "Select a Campaign" with an empty table),
               so toggling "the first patient row's checkbox" without first
               selecting a segment can click into a stale/leftover row from a
               previous segment selection earlier in the same browser
               session (segment selection persists across goto() navigations
               within a session - the same category of cross-test state leak
               as the practice-selector one documented in test_helpers.py).
               Fixed by selecting a selectable segment first (same dynamic
               pick + skip-if-none pattern as C3). Separately, the app also
               disables "Run Agent" outright for a segment that is in "Live"
               (auto-send) mode, regardless of patient selection, with
               explanatory text ("...is currently Live and sends this
               campaign automatically..."); added PatientsNowPage.
               is_current_segment_live() and skip in that case too, since a
               Live segment makes this particular assertion untestable, not
               failing.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.patients_now_page import PatientsNowPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_patients(page: Page) -> PatientsNowPage:
    login_and_ensure_practice(page)
    patients = PatientsNowPage(page)
    patients.goto()
    return patients


# --------------------------------------------------------------------------- Group A
class TestPatientsNowAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(PatientsNowPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_patients_now(self, page: Page, base_url: str):
        patients = login_and_open_patients(page)
        expect(page).to_have_url(re.compile(r"/patients"))
        expect(patients.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        patients = login_and_open_patients(page)
        expect(patients.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _PatientsBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.patients = login_and_open_patients(page)
        expect(self.patients.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestPatientsNowHeader(_PatientsBase):
    def test_b1_how_to_use_button_present(self):
        expect(self.patients.how_to_use_button).to_be_visible()

    def test_b2_practice_name_shown(self):
        expect(self.patients.practice_name).to_be_visible()

    def test_b3_ai_cockpit_header_button_present(self):
        expect(self.patients.ai_cockpit_button).to_be_visible()


# ---- Group C: Segment Library ----
class TestPatientsNowSegmentLibrary(_PatientsBase):
    def test_c1_segment_library_section_present(self):
        expect(self.patients.segment_library_heading).to_be_visible()

    def test_c2_all_nine_prebuilt_segments_are_listed(self):
        for seg in PatientsNowPage.SEGMENTS:
            expect(self.page.get_by_text(seg, exact=True).first).to_be_visible()

    def test_c3_selecting_a_segment_keeps_the_results_heading_in_sync(self):
        # Which segments are selectable (patient count > 0) varies day to day,
        # so pick an enabled one dynamically and verify the Results heading
        # matches.
        seg = self.patients.get_first_selectable_segment()
        if not seg:
            pytest.skip("No selectable segment available today.")
        self.patients.select_segment_card(seg)
        assert seg in self.patients.get_results_heading()


# ---- Group D: Results Panel ----
class TestPatientsNowResultsPanel(_PatientsBase):
    def test_d1_results_heading_present(self):
        expect(self.patients.results_heading).to_be_visible()

    def test_d2_search_box_present(self):
        expect(self.patients.search_input).to_be_visible()

    def test_d3_add_patient_filter_toggles_the_filter_panel(self):
        expect(self.patients.add_filter_button).to_be_visible()
        self.patients.add_filter_button.click()
        expect(self.page.get_by_role("button", name="Hide Filters")).to_be_visible()


# ---- Group E: Patient Table ----
class TestPatientsNowPatientTable(_PatientsBase):
    def test_e1_table_exposes_the_expected_columns(self):
        joined = " | ".join(self.patients.get_table_columns())
        for col in PatientsNowPage.TABLE_COLUMNS:
            assert col in joined

    def test_e2_at_least_one_patient_row_renders(self):
        assert self.patients.get_row_count() > 0

    def test_e3_select_all_checkbox_present(self):
        expect(self.patients.select_all_checkbox).to_be_visible()


# ---- Group F: Actions ----
class TestPatientsNowActions(_PatientsBase):
    def test_f1_preview_and_export_csv_buttons_present_not_triggered(self):
        expect(self.patients.preview_button).to_be_visible()
        expect(self.patients.export_csv_button).to_be_visible()

    def test_f2_run_agent_is_disabled_with_no_selection(self):
        expect(self.patients.run_agent_button).to_be_disabled()

    def test_f3_selecting_a_patient_enables_run_agent_never_clicked(self):
        # On a fresh page load no segment is selected by default - the
        # Results panel shows "Select a Campaign" with an empty table - so a
        # segment with at least one patient must be explicitly selected
        # first. Which segments have patients/are selectable varies day to
        # day, so pick one dynamically and skip if none are selectable
        # (same pattern as C3). A segment that's in "Live" (auto-send) mode
        # also disables "Run Agent" outright regardless of selection
        # ("...is currently Live and sends this campaign automatically...");
        # skip in that case too, since that's not what this test checks.
        seg = self.patients.get_first_selectable_segment()
        if not seg:
            pytest.skip("No selectable segment available today.")
        self.patients.select_segment_card(seg)
        if self.patients.is_current_segment_live():
            pytest.skip(f'Segment "{seg}" is Live; Run Agent cannot be manually enabled today.')

        self.patients.toggle_first_patient()
        expect(self.patients.run_agent_button).to_be_enabled()
        # Deselect to leave the page clean; Run Agent is NEVER clicked.
        self.patients.toggle_first_patient()
        expect(self.patients.run_agent_button).to_be_disabled()


# ---- Group G: Modals ----
class TestPatientsNowModals(_PatientsBase):
    def test_g1_how_to_use_opens_and_closes(self):
        self.patients.open_how_to_use()
        expect(self.patients.how_to_use_heading).to_be_visible()
        self.patients.close_modal()
        expect(self.patients.how_to_use_heading).to_be_hidden()


# ---- Group H: Footer & Navigation ----
class TestPatientsNowFooterAndNavigation(_PatientsBase):
    def test_h1_footer_links_are_present(self):
        for name in ["Support", "Terms of Service", "Privacy Policy", "HIPAA Policy"]:
            expect(self.page.get_by_role("link", name=name)).to_be_visible()

    def test_h2_ai_cockpit_button_navigates_to_the_cockpit(self):
        self.patients.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/ai-cockpit"), timeout=20_000)

"""SDP Smart Scheduling - Regression Suite (Python port of tests/sdp/smart-scheduling.spec.ts)

Deep, READ-ONLY coverage of the Smart Scheduling calendar (/scheduling).

SAFETY: View/Color-by selects, the By Operatory/By Provider toggle, the
Today/Prev/Next navigation, and opening filter dropdowns only change what is
displayed. The "Procedure Configuration" modal is opened and closed but never
edited, and no appointments are ever booked.

Groups:
    A. Access & Page Load
    B. Header
    C. Toolbar Controls
    D. View Switching
    E. Calendar
    F. Filters
    G. Modals
    H. Footer & Navigation

FIXED vs. a naive port of the TypeScript original (all three verified with a
live run; the first two are also confirmed as real app drift - identical
failures reproduce on tests/sdp/smart-scheduling.spec.ts right now):
    test_b1 / test_g2 - the header button previously labeled "Procedures" is
               now labeled "Configure". Clicking it now opens a redesigned,
               TABBED "Configuration" modal (Active Providers / Procedures /
               Weekly Availability Rules / Special Date Hours with a real
               "Save Configuration" button - never click it), not a single
               "Procedure Configuration" heading. Both the button name and
               the modal heading were updated to match.
    test_c2 - the date-range button regex needed two fixes, neither obvious
               from the TS source: (1) Playwright PYTHON serializes a role
               locator's regex as button[name=/<pattern>/] and treats an
               UNESCAPED literal "/" inside the pattern as the selector's own
               closing delimiter, truncating it (InvalidSelectorError) - the
               TS/JS regex engine has no such issue, so this is Python-
               specific; every "/" now escaped (\\/). (2) the real separator
               in "12/01/2026 - 12/31/2026" is an EN DASH (\\u2013), not a
               plain hyphen - true in both suites, but only surfaced once the
               selector itself could parse.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.smart_scheduling_page import SmartSchedulingPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_scheduling(page: Page) -> SmartSchedulingPage:
    login_and_ensure_practice(page)
    scheduling = SmartSchedulingPage(page)
    scheduling.goto()
    return scheduling


# --------------------------------------------------------------------------- Group A
class TestSmartSchedulingAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(SmartSchedulingPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_smart_scheduling(self, page: Page, base_url: str):
        scheduling = login_and_open_scheduling(page)
        expect(page).to_have_url(re.compile(r"/scheduling"))
        expect(scheduling.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        scheduling = login_and_open_scheduling(page)
        expect(scheduling.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _SchedulingBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.scheduling = login_and_open_scheduling(page)
        expect(self.scheduling.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestSmartSchedulingHeader(_SchedulingBase):
    def test_b1_procedures_button_present(self):
        expect(self.scheduling.procedures_button).to_be_visible()

    def test_b2_how_to_use_button_present(self):
        expect(self.scheduling.how_to_use_button).to_be_visible()

    def test_b3_practice_name_shown(self):
        expect(self.scheduling.practice_name).to_be_visible()

    def test_b4_ai_cockpit_header_button_present(self):
        expect(self.scheduling.ai_cockpit_button).to_be_visible()


# ---- Group C: Toolbar Controls ----
class TestSmartSchedulingToolbarControls(_SchedulingBase):
    def test_c1_navigate_group_today_previous_next_present(self):
        expect(self.scheduling.today_button).to_be_visible()
        expect(self.scheduling.previous_button).to_be_visible()
        expect(self.scheduling.next_button).to_be_visible()

    def test_c2_date_range_button_present(self):
        expect(self.scheduling.date_range_button.first).to_be_visible()

    def test_c3_view_dropdown_offers_month_week_day(self):
        opts = " | ".join(self.scheduling.get_view_options())
        assert "Month View" in opts
        assert "Week View" in opts
        assert "Day View" in opts

    def test_c4_color_by_dropdown_offers_default_appointment_type(self):
        opts = " | ".join(self.scheduling.get_color_by_options())
        assert "Default" in opts
        assert "Appointment Type" in opts

    def test_c5_operatory_and_provider_filters_present(self):
        expect(self.scheduling.operatory_filter.first).to_be_visible()
        expect(self.scheduling.provider_filter.first).to_be_visible()

    def test_c6_filter_and_customize_controls_present(self):
        expect(self.scheduling.filter_button.first).to_be_visible()
        expect(self.scheduling.customize_button).to_be_visible()


# ---- Group D: View Switching ----
class TestSmartSchedulingViewSwitching(_SchedulingBase):
    def test_d1_switching_view_to_week_updates_the_selection(self):
        self.scheduling.select_view("Week View")
        assert self.scheduling.get_selected_view() == "Week View"
        # Reset to the default Day View.
        self.scheduling.select_view("Day View")
        assert self.scheduling.get_selected_view() == "Day View"

    def test_d2_by_operatory_by_provider_toggle_sets_active(self):
        self.scheduling.select_view_tab("By Provider")
        assert self.scheduling.is_view_tab_active("By Provider")
        self.scheduling.select_view_tab("By Operatory")
        assert self.scheduling.is_view_tab_active("By Operatory")


# ---- Group E: Calendar ----
class TestSmartSchedulingCalendar(_SchedulingBase):
    def test_e1_calendar_grid_renders(self):
        expect(self.scheduling.calendar).to_be_visible()

    def test_e2_time_grid_labels_are_present(self):
        expect(self.page.get_by_text(re.compile(r"\d{1,2}:00\s*(AM|PM)")).first).to_be_visible()


# ---- Group F: Filters ----
class TestSmartSchedulingFilters(_SchedulingBase):
    def test_f1_operatory_filter_opens_a_dropdown_no_selection_changed(self):
        self.scheduling.open_operatory_filter()
        # A dropdown with option checkboxes should appear.
        assert self.page.locator('input[type="checkbox"]').count() > 0
        # Close the dropdown by clicking the toolbar heading area.
        try:
            self.scheduling.heading.click()
        except Exception:
            pass


# ---- Group G: Modals ----
class TestSmartSchedulingModals(_SchedulingBase):
    def test_g1_how_to_use_opens_and_closes(self):
        self.scheduling.open_how_to_use()
        expect(self.scheduling.how_to_use_heading).to_be_visible()
        self.scheduling.close_modal()
        expect(self.scheduling.how_to_use_heading).to_be_hidden()

    def test_g2_procedures_opens_the_procedure_configuration_modal_and_closes(self):
        self.scheduling.open_procedures()
        expect(self.scheduling.procedure_config_heading).to_be_visible()
        self.scheduling.close_modal()
        expect(self.scheduling.procedure_config_heading).to_be_hidden()


# ---- Group H: Footer & Navigation ----
class TestSmartSchedulingFooterAndNavigation(_SchedulingBase):
    def test_h1_footer_links_are_present(self):
        for name in ["Support", "Terms of Service", "Privacy Policy", "HIPAA Policy"]:
            expect(self.page.get_by_role("link", name=name)).to_be_visible()

    def test_h2_ai_cockpit_button_navigates_to_the_cockpit(self):
        self.scheduling.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/ai-cockpit"), timeout=20_000)

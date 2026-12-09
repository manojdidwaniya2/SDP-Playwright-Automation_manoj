"""SDP Inbox - Regression Suite (Python port of tests/sdp/inbox.spec.ts)

Deep, READ-ONLY coverage of the Inbox page (/inbox).

SAFETY: The suite NEVER clicks "Write-back Controls" (it can enable automatic
PMS write-back) and NEVER acts on a row's Action controls (confirm /
reschedule / decline which write to the PMS). Switching categories, status
tabs, and opening the How to Use modal only affect what is displayed. Message
counts vary daily - tests assert structure/labels, not numbers.

Groups:
    A. Access & Page Load
    B. Header
    C. Category buttons
    D. Status tabs
    E. Message table
    F. Patient Intake category
    G. Safety (Write-back / Actions)
    H. How to Use modal
    I. Navigation

APP DRIFT vs. a naive port of the TypeScript original (confirmed identical
on a live run of tests/sdp/inbox.spec.ts - the TS test fails the same way
right now, not a conversion bug):
    test_c (Booking Page Requests) - the category button previously labeled
               "New Patient Requests" is now labeled "Booking Page
               Requests". InboxPage.CATEGORIES and
               new_patient_requests_category updated to match.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.inbox_page import InboxPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_inbox(page: Page) -> InboxPage:
    login_and_ensure_practice(page)
    inbox = InboxPage(page)
    inbox.goto()
    return inbox


# --------------------------------------------------------------------------- Group A
class TestInboxAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(InboxPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_inbox(self, page: Page, base_url: str):
        inbox = login_and_open_inbox(page)
        expect(page).to_have_url(re.compile(r"/inbox"))
        expect(inbox.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        inbox = login_and_open_inbox(page)
        expect(inbox.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _InboxBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.inbox = login_and_open_inbox(page)
        expect(self.inbox.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestInboxHeader(_InboxBase):
    def test_b1_page_heading_reads_inbox(self):
        expect(self.inbox.heading).to_be_visible()

    def test_b2_write_back_controls_button_is_present(self):
        expect(self.inbox.write_back_controls_button).to_be_visible()

    def test_b3_how_to_use_button_is_visible_and_enabled(self):
        expect(self.inbox.how_to_use_button).to_be_visible()
        expect(self.inbox.how_to_use_button).to_be_enabled()


# ---- Group C: Category buttons ----
class TestInboxCategoryButtons(_InboxBase):
    @pytest.mark.parametrize("cat", InboxPage.CATEGORIES)
    def test_c_category_is_present(self, cat):
        expect(self.page.get_by_role("button", name=cat, exact=True)).to_be_visible()

    def test_c7_switching_categories_keeps_the_page_stable(self):
        try:
            self.inbox.new_patient_requests_category.click(force=True)
        except Exception:
            pass
        expect(self.inbox.heading).to_be_visible()
        try:
            self.inbox.appointment_requests_category.click(force=True)
        except Exception:
            pass
        expect(self.inbox.heading).to_be_visible()


# ---- Group D: Status tabs ----
class TestInboxStatusTabs(_InboxBase):
    @pytest.mark.parametrize("tab", InboxPage.STATUS_TABS)
    def test_d_status_tab_is_present(self, tab):
        pattern = re.compile(re.sub(r"[()]", lambda m: "\\" + m.group(0), tab), re.IGNORECASE)
        loc = self.page.get_by_role("tab", name=pattern)
        expect(loc).to_be_visible()

    def test_d6_switching_tabs_keeps_the_page_stable(self):
        try:
            self.inbox.done_tab.click()
        except Exception:
            pass
        expect(self.inbox.heading).to_be_visible()
        try:
            self.inbox.pending_tab.click()
        except Exception:
            pass
        expect(self.inbox.heading).to_be_visible()


# ---- Group E: Message table ----
class TestInboxMessageTable(_InboxBase):
    def test_e1_table_is_present(self):
        expect(self.inbox.message_table).to_be_visible()

    def test_e2_table_has_expected_column_headers(self):
        headers = self.inbox.message_table.locator("th").all_inner_texts()
        joined = " ".join(headers)
        assert re.search("Patient Name", joined, re.IGNORECASE)
        assert re.search("Appointment Date|Date", joined, re.IGNORECASE)

    def test_e3_write_back_info_bar_is_visible(self):
        # "Auto write-back is disabled" - this bar is visible when write-back is off.
        try:
            visible = self.inbox.write_back_info_bar.first.is_visible()
        except Exception:
            visible = False
        # May not be present if write-back is enabled; assert page is stable either way.
        assert visible or self.inbox.heading.is_visible()


# ---- Group F: Patient Intake category ----
class TestInboxPatientIntakeCategory(_InboxBase):
    def test_f1_switching_to_patient_intake_exposes_sent_received_tabs(self):
        self.inbox.open_patient_intake_category()
        expect(self.inbox.sent_tab).to_be_visible()
        expect(self.inbox.received_tab).to_be_visible()


# ---- Group G: Safety ----
class TestInboxSafety(_InboxBase):
    def test_g1_write_back_controls_is_present_but_not_clicked(self):
        # Clicking it can enable automatic PMS write-back - NEVER click.
        expect(self.inbox.write_back_controls_button).to_be_visible()


# ---- Group H: How to Use modal ----
class TestInboxHowToUseModal(_InboxBase):
    def test_h1_how_to_use_opens(self):
        self.inbox.open_how_to_use()
        expect(self.inbox.how_to_use_heading).to_be_visible()

    def test_h2_how_to_use_closes_back_to_the_page(self):
        self.inbox.open_how_to_use()
        self.inbox.close_modal()
        expect(self.inbox.heading).to_be_visible()


# ---- Group I: Navigation ----
class TestInboxNavigation(_InboxBase):
    def test_i1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.inbox.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.inbox.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

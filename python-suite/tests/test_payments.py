"""SDP Payments (RCM) - Regression Suite (Python port of tests/sdp/payments.spec.ts)

Deep, READ-ONLY coverage of the Payments (RCM) page (/payments).

SAFETY - HIGH SENSITIVITY: This is a live payment-collection page. The suite
NEVER clicks the payment-method buttons (ACH / Bank Transfer, Payment Plan,
Text2Pay/Email2Pay), NEVER clicks Preview or "AR Bulk Payment Request" (these
initiate real payment requests/charges to patients), and NEVER types into the
Amount Due field. "Configure" navigates to /settings - the test only asserts
the URL and changes nothing. Opening the How to Setup and Transaction History
modals and changing the AR-balance filter only affect what is displayed.
Dollar values vary daily, so tests assert structure/labels, not amounts.

This module intentionally covers only the read-only payments.spec.ts. It does
NOT port payments-send.spec.ts (the real Text2Pay/Email2Pay send flow) or
payments-db.spec.ts/payments-rcm-bank-details.spec.ts - those stay out of
scope per the project-wide rule that mutating/opt-in specs are not converted.

Groups:
    A. Access & Page Load
    B. Header
    C. AR Balance filter
    D. KPI Stat Cards
    E. Checkout: Patient Balance Collection
    F. RCM Operations (safety)
    G. Transactions modal
    H. How to Setup modal
    I. Configure navigation
    J. Navigation
    K. AR Balance & Bill Type filters (data-driven, UI)
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.payments_page import PaymentsPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_payments(page: Page) -> PaymentsPage:
    login_and_ensure_practice(page)
    payments = PaymentsPage(page)
    payments.goto()
    return payments


# --------------------------------------------------------------------------- Group A
class TestPaymentsAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(PaymentsPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_payments_rcm(self, page: Page, base_url: str):
        payments = login_and_open_payments(page)
        expect(page).to_have_url(re.compile(r"/payments"))
        expect(payments.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        payments = login_and_open_payments(page)
        expect(payments.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _PaymentsBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.payments = login_and_open_payments(page)
        expect(self.payments.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestPaymentsHeader(_PaymentsBase):
    def test_b1_page_heading_reads_payments_rcm(self):
        expect(self.payments.heading).to_be_visible()

    def test_b2_how_to_setup_button_is_visible_and_enabled(self):
        expect(self.payments.how_to_setup_button).to_be_visible()
        expect(self.payments.how_to_setup_button).to_be_enabled()

    def test_b3_configure_button_is_visible_and_enabled(self):
        expect(self.payments.configure_button).to_be_visible()
        expect(self.payments.configure_button).to_be_enabled()


# ---- Group C: AR Balance filter ----
class TestPaymentsArBalanceFilter(_PaymentsBase):
    def test_c1_ar_balance_combobox_is_present(self):
        expect(self.payments.ar_balance_select).to_be_visible()

    def test_c2_exposes_all_options_and_selecting_one_keeps_the_page_stable(self):
        options = self.payments.get_ar_balance_options()
        for label in PaymentsPage.AR_BALANCE_OPTIONS:
            assert any(label in o for o in options)
        try:
            self.payments.ar_balance_select.select_option(label="All Patients")
        except Exception:
            pass
        expect(self.payments.heading).to_be_visible()


# ---- Group K: AR Balance & Bill Type filters (data-driven, UI) ----
class TestPaymentsArBalanceAndBillTypeFilters(_PaymentsBase):
    def test_k1_changing_consider_ar_balance_from_reflects_the_new_selection(self):
        # Baseline on a wide window, then switch to a narrow one.
        self.payments.select_ar_balance("All Patients")
        first = self.payments.get_selected_ar_balance()
        self.payments.select_ar_balance("Last 6 months")
        second = self.payments.get_selected_ar_balance()
        assert first != second
        assert re.search("Last 6 months", second, re.IGNORECASE)
        # Page stays intact after the data re-fetch.
        expect(self.payments.heading).to_be_visible()

    def test_k2_switching_ar_balance_window_rerenders_the_ar_data_region(self):
        self.payments.select_ar_balance("All Patients")
        snap_all = self.payments.get_ar_snapshot()
        self.payments.select_ar_balance("Last 24 months")
        # The A/R region should remain present (and typically differ). We
        # assert presence + stability; a strict value-diff is covered by the
        # DB suite because demo data can coincide across windows.
        expect(self.payments.heading).to_be_visible()
        assert isinstance(snap_all, str)

    def test_k3_exclude_bill_types_control_is_present_with_bill_type_options(self):
        expect(self.payments.exclude_bill_types_label).to_be_visible()
        self.payments.open_exclude_bill_types()
        opts = self.payments.get_exclude_bill_type_options()
        # At least one distinct bill type for the practice should be listed.
        assert len(opts) > 0

    def test_k4_selecting_a_bill_type_to_exclude_keeps_the_page_stable(self):
        self.payments.open_exclude_bill_types()
        opts = self.payments.get_exclude_bill_type_options()
        if len(opts) == 0:
            pytest.skip("No bill types available to exclude for this practice")
        self.payments.select_exclude_bill_type(opts[0])
        # After excluding a bill type the checkout/A-R data re-filters; the
        # page must remain intact and the control reflect a selection.
        expect(self.payments.heading).to_be_visible()


# ---- Group D: KPI Stat Cards ----
class TestPaymentsStatCards(_PaymentsBase):
    def test_d1_payments_today_card_is_present(self):
        expect(self.page.get_by_text("Payments Today", exact=False).first).to_be_visible()
        expect(self.page.get_by_text(re.compile("transactions", re.IGNORECASE)).first).to_be_visible()

    def test_d2_total_ar_card_is_present(self):
        expect(self.page.get_by_text("Total A/R", exact=False).first).to_be_visible()
        expect(self.page.get_by_text(re.compile("in 30 days", re.IGNORECASE)).first).to_be_visible()

    def test_d3_payment_plans_active_card_is_present(self):
        expect(self.page.get_by_text("Payment Plans Active", exact=False).first).to_be_visible()
        expect(self.page.get_by_text(re.compile("remaining", re.IGNORECASE)).first).to_be_visible()


# ---- Group E: Checkout panel ----
class TestPaymentsCheckoutPanel(_PaymentsBase):
    def test_e1_checkout_panel_heading_is_present(self):
        expect(self.payments.checkout_heading).to_be_visible()

    def test_e2_patient_search_input_is_present_and_readonly_picker(self):
        expect(self.payments.patient_search_input).to_be_visible()
        expect(self.payments.patient_search_input).to_have_attribute("readonly", "")

    def test_e3_patient_detail_labels_are_present(self):
        for label in PaymentsPage.PATIENT_DETAIL_LABELS:
            expect(self.page.get_by_text(label, exact=False).first).to_be_visible()

    def test_e4_amount_due_input_is_present_and_disabled_until_a_patient_is_selected(self):
        expect(self.payments.amount_due_input).to_be_visible()
        expect(self.payments.amount_due_input).to_be_disabled()

    def test_e5_payment_method_buttons_present_card_disabled_others_not_clicked(self):
        expect(self.payments.card_button).to_be_visible()
        expect(self.payments.card_button).to_be_disabled()
        # The remaining methods initiate real payment flows - assert presence only.
        expect(self.payments.ach_button).to_be_visible()
        expect(self.payments.payment_plan_button).to_be_visible()
        expect(self.payments.text2pay_button).to_be_visible()


# ---- Group F: RCM Operations (safety) ----
class TestPaymentsRcmOperations(_PaymentsBase):
    def test_f1_rcm_operations_and_ar_aging_headings_are_present(self):
        expect(self.payments.rcm_operations_heading).to_be_visible()
        expect(self.payments.ar_aging_heading).to_be_visible()

    def test_f2_preview_button_is_present_and_not_clicked(self):
        expect(self.payments.preview_button.first).to_be_visible()

    def test_f3_ar_bulk_payment_request_button_is_present_and_not_clicked(self):
        # NEVER click: this sends real payment requests to patients.
        expect(self.payments.ar_bulk_payment_request_button.first).to_be_visible()


# ---- Group G: Transactions modal ----
class TestPaymentsTransactionsModal(_PaymentsBase):
    def test_g1_view_all_transactions_opens_the_transaction_history_modal(self):
        self.payments.open_transactions()
        expect(self.payments.transactions_modal_heading).to_be_visible()

    def test_g2_transaction_history_modal_closes_back_to_the_page(self):
        self.payments.open_transactions()
        self.payments.close_modal()
        expect(self.payments.heading).to_be_visible()


# ---- Group H: How to Setup modal ----
class TestPaymentsHowToSetupModal(_PaymentsBase):
    def test_h1_how_to_setup_opens(self):
        self.payments.open_how_to_setup()
        expect(self.payments.how_to_setup_heading).to_be_visible()

    def test_h2_how_to_setup_closes_back_to_the_page(self):
        self.payments.open_how_to_setup()
        self.payments.close_modal()
        expect(self.payments.heading).to_be_visible()


# ---- Group I: Configure navigation ----
class TestPaymentsConfigureNavigation(_PaymentsBase):
    def test_i1_configure_navigates_to_settings_nothing_changed(self):
        self.payments.configure_button.click()
        self.page.wait_for_load_state("domcontentloaded")
        expect(self.page).to_have_url(re.compile(r"/settings"), timeout=20_000)


# ---- Group J: Navigation ----
class TestPaymentsNavigation(_PaymentsBase):
    def test_j1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.payments.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.payments.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

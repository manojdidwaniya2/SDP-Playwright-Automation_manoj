"""PaymentsPage - page object for the SDP "Payments (RCM)" page.

Python port of pages/PaymentsPage.ts - READ-ONLY SUBSET ONLY.

Route: /payments (sidebar -> Revenue & RCM -> Payments (RCM)). Page heading is
"Payments (RCM)".

Layout: header (How to Setup, Configure), an "AR Balance From" filter combobox,
three KPI cards (Payments Today / Total A/R / Payment Plans Active), a
"Checkout: Patient Balance Collection" panel (readonly patient search, patient
detail labels, disabled Amount Due input, Payment Method buttons, View All
Transactions), and an "RCM Operations" panel (Preview, AR Bulk Payment Request,
A/R Aging).

SAFETY - HIGH SENSITIVITY: This is a live payment-collection page. This page
object is strictly read-only. It intentionally does NOT port
PaymentsPage.ts's sendPaymentRequest() method (TS "CASE 5"), which performs a
REAL payment-link send (Text2Pay/Email2Pay dispatch + a DB write to
patient_portal_msgs) - that is out of scope for this read-only suite by
design, matching the project-wide rule that payments-send.spec.ts stays
opt-in and is not converted. Nothing here ever clicks a payment-method
button (ACH / Bank Transfer, Payment Plan, Text2Pay/Email2Pay), clicks
Preview or "AR Bulk Payment Request" (these initiate real payment
requests/charges to patients), or types into the Amount Due field.
"Configure" navigates to /settings - the suite only asserts the URL and
changes nothing. Dollar values vary daily, so tests assert structure/labels,
not amounts.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class PaymentsPage(BasePage):
    ROUTE = "/payments"

    STAT_CARDS = [
        "Payments Today",
        "Total A/R",
        "Payment Plans Active",
    ]

    PATIENT_DETAIL_LABELS = ["Patient:", "DOB:", "Email:", "Cell:", "Provider:"]

    AR_BALANCE_OPTIONS = [
        "All Patients",
        "Last 6 months",
        "Last 12 months",
        "Last 18 months",
        "Last 24 months",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role("heading", name="Payments (RCM)", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.how_to_setup_button: Locator = page.get_by_role("button", name="How to Setup")
        # The header "Configure" button (opens Payments settings). Disambiguated
        # from the newer "Configure Templates" button via its title attribute.
        self.configure_button: Locator = page.locator(
            'button[title="Open Payments (RCM) settings"]'
        )
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        self.ar_balance_select: Locator = page.locator("select").first

        # "Exclude Bill Types" is a custom multiselect: a label + a clickable
        # box that opens a list of the practice's distinct bill types.
        self.exclude_bill_types_label: Locator = page.get_by_text(
            "Exclude Bill Types", exact=True
        )
        self.exclude_bill_types_box: Locator = page.locator(
            "div", has=page.get_by_text("-- Select bill types to exclude --")
        ).last

        self.checkout_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Checkout: Patient Balance Collection", re.IGNORECASE)
        )
        self.view_all_transactions_button: Locator = page.get_by_role(
            "button", name=re.compile("View All Transactions", re.IGNORECASE)
        )
        self.patient_search_input: Locator = page.get_by_placeholder(
            "Type patient name to search..."
        )
        self.amount_due_input: Locator = page.get_by_placeholder("0.00")
        self.card_button: Locator = page.get_by_role(
            "button", name=re.compile(r"Card \(Swipe", re.IGNORECASE)
        )
        self.ach_button: Locator = page.get_by_role(
            "button", name=re.compile(r"ACH \/ Bank Transfer", re.IGNORECASE)
        )
        self.payment_plan_button: Locator = page.get_by_role(
            "button", name="Payment Plan", exact=True
        )
        self.text2pay_button: Locator = page.get_by_role(
            "button", name=re.compile("Text2Pay", re.IGNORECASE)
        )

        self.rcm_operations_heading: Locator = page.get_by_role(
            "heading", name=re.compile("RCM Operations", re.IGNORECASE)
        )
        self.ar_aging_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"A\/R Aging", re.IGNORECASE)
        )
        self.preview_button: Locator = page.get_by_role("button", name="Preview", exact=True)
        self.ar_bulk_payment_request_button: Locator = page.get_by_role(
            "button", name=re.compile("AR Bulk Payment Request", re.IGNORECASE)
        )

        self.transactions_modal_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Reporting - Transaction History", re.IGNORECASE)
        )
        self.how_to_setup_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Payments \(RCM\) \u2014 How to Setup")
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
        """Navigate directly to the Payments route."""
        self.navigate(self.ROUTE)
        self.page.wait_for_load_state("domcontentloaded")
        try:
            self.heading.wait_for(state="visible", timeout=30_000)
        except Exception:
            pass

    def is_loaded(self) -> bool:
        try:
            return self.heading.is_visible()
        except Exception:
            return False

    def get_ar_balance_options(self) -> list[str]:
        """Options exposed by the AR Balance filter."""
        self.ar_balance_select.wait_for(state="visible", timeout=15_000)
        return self.ar_balance_select.locator("option").all_inner_texts()

    def select_ar_balance(self, label: str) -> None:
        """Select an AR Balance option by its visible label."""
        self.ar_balance_select.select_option(label=label)
        self.page.wait_for_timeout(800)  # allow the data to re-fetch/re-render

    def get_selected_ar_balance(self) -> str:
        """Currently selected AR Balance option label."""
        try:
            return self.ar_balance_select.locator("option:checked").first.inner_text()
        except Exception:
            return ""

    def get_ar_snapshot(self) -> str:
        """A stable snapshot of the Checkout/A-R numbers so a test can assert
        the data "changed" after switching a filter. Captures the Total A/R
        value text and the A/R Aging region text.
        """
        js = """() => {
            const grab = (re) =>
                Array.from(document.querySelectorAll('*'))
                    .filter((e) => e.children.length === 0 && re.test(e.textContent || ''))
                    .map((e) => (e.parentElement?.textContent || '').trim())
                    .join(' | ');
            const totalAr = grab(/Total A\\/R/i);
            const aging = (document.querySelector('[class*="aging"]')?.textContent || '').trim();
            return `${totalAr}###${aging}`;
        }"""
        try:
            return self.page.evaluate(js)
        except Exception:
            return ""

    def open_exclude_bill_types(self) -> None:
        """Open the "Exclude Bill Types" custom multiselect."""
        try:
            self.exclude_bill_types_box.first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def get_exclude_bill_type_options(self) -> list[str]:
        """The bill-type options listed in the Exclude Bill Types control.
        These are expected to be the DISTINCT billtype values for the
        selected practice.
        """
        js = """() => {
            const label = Array.from(document.querySelectorAll('*')).find(
                (e) => e.children.length === 0 && /^Exclude Bill Types$/i.test((e.textContent || '').trim()),
            );
            const container = label?.closest('div');
            if (!container) return [];
            const texts = Array.from(container.querySelectorAll('label, li, [role="option"], div'))
                .map((e) => (e.textContent || '').trim())
                .filter(
                    (t) =>
                        t &&
                        t.length < 40 &&
                        !/Exclude Bill Types|will not receive|Select bill types/i.test(t),
                );
            return [...new Set(texts)];
        }"""
        try:
            return self.page.evaluate(js)
        except Exception:
            return []

    def select_exclude_bill_type(self, bill_type: str) -> None:
        """Select a bill type in the Exclude Bill Types control by its visible text."""
        js = """(bt) => {
            const label = Array.from(document.querySelectorAll('*')).find(
                (e) => e.children.length === 0 && /^Exclude Bill Types$/i.test((e.textContent || '').trim()),
            );
            const container = label?.closest('div');
            const opt = Array.from(container?.querySelectorAll('label, li, [role="option"], div') || []).find(
                (e) => (e.textContent || '').trim() === bt,
            );
            opt?.click();
        }"""
        try:
            self.page.evaluate(js, bill_type)
        except Exception:
            pass
        self.page.wait_for_timeout(800)

    def open_transactions(self) -> None:
        self.view_all_transactions_button.click()
        self.transactions_modal_heading.wait_for(state="visible", timeout=10_000)

    def open_how_to_setup(self) -> None:
        self.how_to_setup_button.click()
        self.how_to_setup_heading.wait_for(state="visible", timeout=10_000)

    def close_modal(self) -> None:
        try:
            self.modal_close_button.first.click()
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        self.ai_cockpit_button.first.click()
        self.page.wait_for_load_state("domcontentloaded")

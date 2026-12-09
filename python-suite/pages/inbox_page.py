"""InboxPage - page object for the SDP "Inbox" screen.

Python port of pages/InboxPage.ts.

Route: /inbox (sidebar -> Communication -> Inbox). Page heading is "Inbox".

Layout: header (Write-back Controls, How to Use), six message-category
buttons (Appointment Requests, New Patient Requests, Reminder Confirmations,
Eligibility Tasks, Payment Requests, Patient Intake), an "Auto write-back is
disabled" info bar, a status tablist (Pending / Done / Confirmed /
Reschedule Requested / Declined (Cancelled)), a message table, and
pagination.

The "Patient Intake" category exposes Sent/Received tabs backed by the
patient_portal_msgs table (every intake email/SMS send is recorded there).

SAFETY: Read-only. The suite NEVER clicks "Write-back Controls" (it can
enable automatic PMS write-back) and NEVER acts on a row's Action controls
(confirm / reschedule / decline write to the PMS). Switching
categories/tabs and opening the How to Use modal only affect what is
displayed.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class InboxPage(BasePage):
    ROUTE = "/inbox"

    # "New Patient Requests" is renamed "Booking Page Requests" in the
    # current app (verified live, identical on tests/sdp/inbox.spec.ts).
    CATEGORIES = [
        "Appointment Requests",
        "Booking Page Requests",
        "Reminder Confirmations",
        "Eligibility Tasks",
        "Payment Requests",
        "Patient Intake",
    ]

    STATUS_TABS = [
        "Pending",
        "Done",
        "Confirmed",
        "Reschedule Requested",
        "Declined (Cancelled)",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role("heading", name="Inbox", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.write_back_controls_button: Locator = page.get_by_role(
            "button", name=re.compile("Write-back Controls", re.IGNORECASE)
        )
        self.how_to_use_button: Locator = page.get_by_role("button", name="How to Use")
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        # Category buttons
        self.appointment_requests_category: Locator = page.get_by_role(
            "button", name="Appointment Requests"
        )
        # Verified via a live accessibility snapshot (2026-12-09) and
        # confirmed identical on tests/sdp/inbox.spec.ts: the category
        # button previously labeled "New Patient Requests" is now labeled
        # "Booking Page Requests".
        self.new_patient_requests_category: Locator = page.get_by_role(
            "button", name="Booking Page Requests"
        )
        self.reminder_confirmations_category: Locator = page.get_by_role(
            "button", name="Reminder Confirmations"
        )
        self.eligibility_tasks_category: Locator = page.get_by_role(
            "button", name="Eligibility Tasks"
        )
        self.payment_requests_category: Locator = page.get_by_role(
            "button", name="Payment Requests"
        )
        self.patient_intake_category: Locator = page.get_by_role(
            "button", name="Patient Intake"
        )

        # Status tabs
        self.pending_tab: Locator = page.get_by_role("tab", name="Pending")
        self.done_tab: Locator = page.get_by_role("tab", name="Done")
        self.confirmed_tab: Locator = page.get_by_role("tab", name="Confirmed")
        self.reschedule_requested_tab: Locator = page.get_by_role(
            "tab", name="Reschedule Requested"
        )
        self.declined_tab: Locator = page.get_by_role("tab", name=re.compile("Declined"))

        # Patient Intake sub-tabs
        self.sent_tab: Locator = page.get_by_role("tab", name="Sent")
        self.received_tab: Locator = page.get_by_role("tab", name="Received")

        # Table + modal
        self.message_table: Locator = page.get_by_role("table").first
        self.write_back_info_bar: Locator = page.get_by_text(
            re.compile("write-back is disabled", re.IGNORECASE)
        )
        self.how_to_use_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Inbox \u2014 How to Use")
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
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

    def _click_force(self, locator: Locator) -> None:
        """Force-click a locator with a dispatch fallback (overlay-safe)."""
        try:
            locator.click(force=True)
        except Exception:
            try:
                locator.dispatch_event("click")
            except Exception:
                pass

    def open_category(self, label: str) -> None:
        """Switch to a message category by its visible label."""
        self._click_force(self.page.get_by_role("button", name=label, exact=True))
        self.page.wait_for_timeout(500)

    def open_patient_intake_category(self) -> None:
        """Switch to the "Patient Intake" category, exposing Sent/Received tabs."""
        self._click_force(self.patient_intake_category)
        try:
            self.sent_tab.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass

    def open_how_to_use(self) -> None:
        self.how_to_use_button.click()
        self.how_to_use_heading.wait_for(state="visible", timeout=10_000)

    def close_modal(self) -> None:
        try:
            self.modal_close_button.first.click()
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        self._click_force(self.ai_cockpit_button.first)
        self.page.wait_for_load_state("domcontentloaded")

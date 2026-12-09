"""InsuranceVerificationPage - page object for the SDP "Insurance Verification" page.

Python port of pages/InsuranceVerificationPage.ts.

Route: /insurance (sidebar -> Revenue & RCM -> Insurance Verification). The
page heading is "Insurance Verification".

Layout: header (How to Setup, Configure), three KPI stat cards (Total /
Verified / Needs Attention), and a "Today's Appointments" panel with a date
range, an "All" toggle, a status-filter combobox, Verify / History buttons, a
read-only search field, Retry Writeback, and an Export PDF button.

SAFETY: Read-only. The suite NEVER clicks "Verify" (runs real eligibility
checks), "Retry Writeback" (writes to the PMS), and never triggers the Export
PDF download. "Configure" navigates to /settings - the suite only asserts the
URL and changes nothing. Counts/dollars vary daily, so tests assert
structure/labels, not numbers.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class InsuranceVerificationPage(BasePage):
    ROUTE = "/insurance"

    STAT_CARDS = [
        "Total Appointments",
        "Verified Appointments",
        "Needs Attention",
    ]

    # Status-filter option labels (emoji prefix stripped for matching).
    STATUS_OPTIONS = [
        "Filter by Status",
        "Verified",
        "Failed",
        "Not Verified",
        "Pre-Auth Needed",
        "Missing Subscriber Info",
        "Missing Insurance",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role(
            "heading", name="Insurance Verification", level=1
        )
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.how_to_setup_button: Locator = page.get_by_role("button", name="How to Setup")
        self.configure_button: Locator = page.get_by_role("button", name="Configure")
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        self.appointments_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Today's Appointments", re.IGNORECASE)
        )
        # Every "/" in the regex is escaped (\/): Playwright Python serializes a
        # role locator's regex as button[name=/<pattern>/] and treats an
        # UNESCAPED literal "/" inside the pattern as the selector's own
        # closing delimiter, truncating it (InvalidSelectorError) - confirmed
        # during the Smart Scheduling conversion. The separator accepts either
        # a plain hyphen or an en dash (\u2013), matching the TS [\u2013-]
        # character class.
        self.date_range_button: Locator = page.get_by_role(
            "button",
            name=re.compile(r"\d{2}\/\d{2}\/\d{4}\s*[\u2013-]\s*\d{2}\/\d{2}\/\d{4}"),
        )
        self.all_toggle: Locator = page.get_by_role("button", name="All", exact=True)
        self.status_filter: Locator = page.locator("select").first
        self.search_input: Locator = page.get_by_placeholder("Search patient, plan...")
        self.verify_button: Locator = page.get_by_role("button", name="Verify", exact=True)
        self.history_button: Locator = page.get_by_role("button", name="History", exact=True)
        self.retry_writeback_button: Locator = page.get_by_role(
            "button", name="Retry Writeback"
        )
        self.export_pdf_button: Locator = page.get_by_role("button", name="Export PDF")
        self.history_panel_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Verification History", re.IGNORECASE)
        )

        self.how_to_setup_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Insurance Verification \u2014 How to Setup")
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
        """Navigate directly to the Insurance Verification route."""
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

    def get_status_options(self) -> list[str]:
        """Options exposed by the status-filter combobox."""
        self.status_filter.wait_for(state="visible", timeout=15_000)
        return self.status_filter.locator("option").all_inner_texts()

    def open_how_to_setup(self) -> None:
        self.how_to_setup_button.click()
        self.how_to_setup_heading.wait_for(state="visible", timeout=10_000)

    def close_modal(self) -> None:
        try:
            self.modal_close_button.first.click()
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def toggle_history(self) -> None:
        """Toggle the inline Verification History panel."""
        self.history_button.click()
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        self.ai_cockpit_button.first.click()
        self.page.wait_for_load_state("domcontentloaded")

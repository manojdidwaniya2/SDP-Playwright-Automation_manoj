"""MorningHuddlePage - page object for the SDP "Morning Huddle" dashboard.

Python port of pages/MorningHuddlePage.ts.

Route: /morning-report (sidebar -> Operations & Care -> Morning Huddle; also
the landing of the classic "Manual Drive" dashboard).

SAFETY: Read-only. Date-range toggles, the Status filter, the To Date/Vs Last
toggle, the Custom date picker, and the Details drawer only change what is
displayed. The per-row provider Type dropdown would mutate provider data, so
it is never changed. Export is only asserted present (never downloaded).
"""
from __future__ import annotations

import re
from typing import Literal

from playwright.sync_api import Locator, Page

from .base_page import BasePage

RANGE_BUTTONS = ["Month To Date", "Week To Date", "Last Working Day", "Custom"]
PRODUCTION_CARDS = [
    "Scheduled Production",
    "Gross Production",
    "Adjusted Production",
    "Total Collection",
    "OTC Collection",
]
PATIENT_CARDS = [
    "Unique Patients Scheduled",
    "Unique Patients Seen",
    "New Patients",
    "Patients Referred",
    "Procedures Done",
]
PROVIDER_COLUMNS = [
    "Provider",
    "Type",
    "Gross Production",
    "Net Production",
    "Scheduled Production",
    "Unique Patients Seen",
    "Unique Patients Scheduled",
    "Procedures Done",
    "Patients Referred",
    "Action",
]

_CLOSE_OVERLAYS_JS = """() => {
    const click = (el) => el && el.click();
    // Text-labelled close controls (x or "Close").
    Array.from(document.querySelectorAll('button')).forEach((b) => {
        const t = (b.textContent || '').trim();
        if ((t === '\\u00d7' || t === 'Close') && b.offsetParent !== null) {
            b.click();
        }
    });
    // Icon close buttons (aria-label / class) used by the date picker.
    document.querySelectorAll('button[aria-label="Close"], button.tf-close-btn').forEach((b) => {
        if (b.offsetParent !== null) click(b);
    });
}"""


class MorningHuddlePage(BasePage):
    ROUTE = "/morning-report"

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role("heading", name="Morning Huddle", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.safety_ladder: Locator = page.get_by_text(re.compile("Safety Ladder:", re.IGNORECASE))
        self.sidebar: Locator = page.locator("nav").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        self.at_a_glance_heading: Locator = page.get_by_role("heading", name="At a Glance")
        self.export_button: Locator = page.get_by_role("button", name="Export", exact=True)

        self.provider_analysis_label: Locator = page.get_by_text("Provider Analysis", exact=True)
        self.to_date_toggle: Locator = page.get_by_role("button", name="To Date", exact=True)
        self.vs_last_toggle: Locator = page.get_by_role("button", name="Vs Last", exact=True)
        self.status_filter: Locator = page.get_by_role(
            "combobox", name="Filter providers by active status"
        )
        self.provider_table: Locator = page.locator("table").first

        self.filter_by_dates_heading: Locator = page.get_by_text("Filter by Dates", exact=True)
        self.date_picker_confirm: Locator = page.get_by_role("button", name="Confirm", exact=True)
        self.date_picker_close: Locator = page.get_by_role("button", name="Close", exact=True)

    def range_buttons(self, name: str) -> Locator:
        return self.page.get_by_role("button", name=name, exact=True)

    def goto(self) -> None:
        """Navigate directly to the Morning Huddle route."""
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

    def select_range(
        self, name: Literal["Month To Date", "Week To Date", "Last Working Day", "Custom"]
    ) -> None:
        """Click a date-range toggle (safe: only changes the displayed range)."""
        self.range_buttons(name).first.click()
        self.page.wait_for_timeout(500)

    def is_range_active(self, name: str) -> bool:
        """Whether a range toggle currently has the active class."""
        try:
            cls = self.range_buttons(name).first.get_attribute("class") or ""
        except Exception:
            cls = ""
        return bool(re.search("active", cls, re.IGNORECASE))

    def get_provider_columns(self) -> list[str]:
        """Column header text of the Provider Analysis table."""
        headers = self.provider_table.locator("thead th")
        try:
            headers.first.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass
        return headers.all_inner_texts()

    def open_first_provider_details(self) -> bool:
        """Open the Details drawer for the first provider row."""
        btn = self.provider_table.get_by_role("button", name="Details").first
        try:
            btn.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass
        try:
            visible = btn.is_visible()
        except Exception:
            visible = False
        if not visible:
            return False
        btn.click()
        self.page.wait_for_timeout(700)
        return True

    def close_overlays(self) -> None:
        """Close any open drawer/modal. Covers the provider drawer (x button) and
        the Custom date-picker (an icon button with aria-label="Close" /
        .tf-close-btn), which has no text content."""
        try:
            self.page.evaluate(_CLOSE_OVERLAYS_JS)
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        """Switch to the AI Cockpit (reversible navigation)."""
        self.ai_cockpit_button.first.click()
        self.page.wait_for_load_state("domcontentloaded")

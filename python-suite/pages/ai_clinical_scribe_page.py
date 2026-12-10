"""AiClinicalScribePage - page object for the SDP "AI Clinical Scribe" page.

Python port of pages/AiClinicalScribePage.ts.

Route: /ai-clinical-scribe (sidebar -> Clinical -> AI Clinical Scribe).
Page heading is "AI Clinical Scribe + Orchestration".

Layout: header heading + subtitle, a "Today's Appointments" section with a
"Select date range" button, a Today/Week/Month view toggle, a read-only
patient search, and a results region (appointment list or empty-state
"No appointments found for today.").

SAFETY: Read-only. The suite does not open a scribe session for any
patient appointment (none exist on the demo). The search is read-only
(opens a picker). Toggling Today/Week/Month only changes what is
displayed.
"""
from __future__ import annotations

import re
from typing import Literal

from playwright.sync_api import Locator, Page

from .base_page import BasePage

ViewName = Literal["Today", "Week", "Month"]


class AiClinicalScribePage(BasePage):
    ROUTE = "/ai-clinical-scribe"

    def __init__(self, page: Page):
        super().__init__(page)

        # Header
        # Verified via a live accessibility snapshot (2026-12-10) and
        # confirmed identical on tests/sdp/ai-clinical-scribe.spec.ts: the
        # heading dropped the "+ Orchestration" suffix and is now just
        # "AI Clinical Scribe".
        self.heading: Locator = page.get_by_role(
            "heading",
            name=re.compile("AI Clinical Scribe", re.IGNORECASE),
            level=1,
        )
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        # Appointments section
        self.appointments_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Today's Appointments", re.IGNORECASE)
        )
        self.date_range_button: Locator = page.get_by_role(
            "button", name=re.compile("Select date range", re.IGNORECASE)
        )
        self.today_toggle: Locator = page.get_by_role("button", name="Today", exact=True)
        self.week_toggle: Locator = page.get_by_role("button", name="Week", exact=True)
        self.month_toggle: Locator = page.get_by_role("button", name="Month", exact=True)
        self.search_input: Locator = page.get_by_placeholder("Search patient...")
        self.empty_state: Locator = page.get_by_text(
            re.compile("No appointments found", re.IGNORECASE)
        )

    def goto(self) -> None:
        """Navigate directly to the AI Clinical Scribe route."""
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

    def select_view(self, view: ViewName) -> None:
        toggle = {
            "Today": self.today_toggle,
            "Week": self.week_toggle,
            "Month": self.month_toggle,
        }[view]
        toggle.click()
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        self.ai_cockpit_button.first.click()
        self.page.wait_for_load_state("domcontentloaded")

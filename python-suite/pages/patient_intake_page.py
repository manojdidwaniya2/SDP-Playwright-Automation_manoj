"""PatientIntakePage - page object for the SDP "Patient Intake" module.

Python port of pages/PatientIntakePage.ts - READ-ONLY SUBSET matching
tests/sdp/patient-intake.spec.ts.

Route: /intake-form-controller (reachable from the sidebar under
"Communication" -> "Patient Intake").

The page is a single controller screen with:
 - a header ("Patient Intake" + "How to Use" button + description)
 - three stat cards (Packets Sent / Packets Filled / Fill Rate)
 - six tab buttons that swap the panel below them
 - per-tab panels (appointment tables, filled-form tables, search,
   template library)

SAFETY: This page object intentionally ports only the READ-ONLY subset of
PatientIntakePage.ts used by the read-only patient-intake.spec.ts suite. It
does NOT port the template create/edit/delete flow, the builder, Configure
Codes mutation helpers, the Search Patient "send new patient" flow, or the
filled-forms "View"/Download modal helpers - those belong to
patient-intake-mutations.spec.ts / patient-intake-flows.spec.ts /
patient-intake-db.spec.ts, which are out of scope for this conversion
(mutating and/or DB-backed, matching the project-wide rule that those stay
unconverted). Every case here only navigates, switches tabs, reads UI
state, and opens/closes a purely informational modal.
"""
from __future__ import annotations

import re
from typing import Literal

from playwright.sync_api import Locator, Page

from .base_page import BasePage

TabName = Literal[
    "Smart Agent",
    "Custom Agent",
    "Search Patient",
    "Existing Patients Filled Forms",
    "New Patients Filled Forms",
    "Template Library",
]


class PatientIntakePage(BasePage):
    ROUTE = "/intake-form-controller"

    def __init__(self, page: Page):
        super().__init__(page)

        # Header
        self.heading: Locator = page.get_by_role("heading", name="Patient Intake", level=1)
        self.how_to_use_button: Locator = page.get_by_role("button", name="How to Use")
        self.description: Locator = page.get_by_text("Streamline patient onboarding")

        # Stat cards
        self.packets_sent_card: Locator = page.get_by_text("Packets Sent to Patient")
        self.packets_filled_card: Locator = page.get_by_text("Packets Filled by Patient")
        self.fill_rate_card: Locator = page.get_by_text("Fill Rate", exact=True)

        # Tab buttons
        self.smart_agent_tab: Locator = page.get_by_role("button", name="Smart Agent")
        self.custom_agent_tab: Locator = page.get_by_role("button", name="Custom Agent")
        self.search_patient_tab: Locator = page.get_by_role(
            "button", name="Search Patient", exact=True
        )
        self.existing_filled_forms_tab: Locator = page.get_by_role(
            "button", name="Existing Patients Filled Forms"
        )
        self.new_filled_forms_tab: Locator = page.get_by_role(
            "button", name="New Patients Filled Forms"
        )
        self.template_library_tab: Locator = page.get_by_role(
            "button", name="Template Library"
        )

        # Shared / panel elements
        self.run_agent_button: Locator = page.get_by_role("button", name="Run Agent")
        self.select_template_button: Locator = page.get_by_role(
            "button", name="Select Template"
        )
        self.date_picker_button: Locator = page.get_by_role("button", name="Open date picker")
        self.new_template_button: Locator = page.get_by_role(
            "button", name="+ New Template"
        )
        self.configure_codes_button: Locator = page.get_by_role(
            "button", name="Configure Codes"
        )
        # The Template Library status filter is the only <select> in the panel.
        self.status_filter: Locator = page.locator("select").first

        self.how_to_use_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Patient Intake \u2014 How to Use")
        )
        self.how_to_use_close_button: Locator = page.get_by_role(
            "button", name="Close", exact=True
        )

    def goto(self) -> None:
        """Navigate directly to the Patient Intake route and wait for the heading."""
        self.navigate(self.ROUTE)
        try:
            self.heading.wait_for(state="visible", timeout=30_000)
        except Exception:
            pass  # caller asserts; may redirect to /login when unauthenticated

    def is_loaded(self) -> bool:
        """True when the Patient Intake page is displayed (heading visible)."""
        try:
            return self.heading.is_visible()
        except Exception:
            return False

    def open_tab(self, tab: TabName) -> None:
        """Click a tab button and give the panel a moment to swap in."""
        exact = tab == "Search Patient"
        self.page.get_by_role("button", name=tab, exact=exact).click()
        # Panels render client-side right after the click.
        self.page.wait_for_timeout(600)

    def is_tab_active(self, tab_name: str) -> bool:
        """Whether a given tab button is currently active. The app marks the
        active tab with an [active] attribute on the button.
        """
        exact = tab_name == "Search Patient"
        btn = self.page.get_by_role("button", name=tab_name, exact=exact)
        try:
            active = btn.get_attribute("active")
        except Exception:
            active = None
        if active is not None:
            return True
        # Fall back to class-based detection if the attribute form changes.
        try:
            cls = btn.get_attribute("class") or ""
        except Exception:
            cls = ""
        return bool(re.search("active", cls, re.IGNORECASE))

    def get_table_headers(self) -> list[str]:
        """Column header text of the currently visible table (first table on page)."""
        headers = self.page.locator("table thead th")
        try:
            headers.first.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass
        return headers.all_inner_texts()

    def open_how_to_use(self) -> None:
        """Open the "How to Use" modal."""
        self.how_to_use_button.click()
        try:
            self.how_to_use_heading.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass

    def close_how_to_use(self) -> None:
        """Close the "How to Use" modal."""
        self.how_to_use_close_button.first.click()
        try:
            self.how_to_use_heading.wait_for(state="hidden", timeout=10_000)
        except Exception:
            pass

    def get_pagination_summary(self) -> str | None:
        """Read the pagination summary text from the Template Library (e.g.
        "Showing 1-20 of 27"). Returns None if not present.
        """
        summary = self.page.get_by_text(re.compile(r"Showing\s+\d+"))
        try:
            visible = summary.first.is_visible()
        except Exception:
            visible = False
        if visible:
            text = summary.first.text_content()
            return text.strip() if text else None
        return None

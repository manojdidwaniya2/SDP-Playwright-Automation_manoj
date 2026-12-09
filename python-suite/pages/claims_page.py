"""ClaimsPage - page object for the SDP "Claims" page.

Python port of pages/ClaimsPage.ts.

Route: /claims (sidebar -> Revenue & RCM -> Claims). Page heading is "Claims".

Layout: header (optional "Show Summary" toggle, How to Setup, Configure),
two tabs ("Ready to Process" / "Processed"), a toolbar (date range, editable
search, Expand All, Export claim), and a results region that shows either a
claims list or an empty-state ("No claims found").

SAFETY: Read-only. The suite never triggers the Export claim download and
never processes/submits a claim. "Configure" navigates to /settings - the
suite only asserts the URL and changes nothing. Claim counts/amounts vary, so
tests assert structure/labels, not numbers.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class ClaimsPage(BasePage):
    ROUTE = "/claims"

    def __init__(self, page: Page):
        super().__init__(page)

        # Header
        self.heading: Locator = page.get_by_role("heading", name="Claims", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.show_summary_button: Locator = page.get_by_role(
            "button", name=re.compile("Show Summary|Hide Summary")
        )
        self.how_to_setup_button: Locator = page.get_by_role("button", name="How to Setup")
        self.configure_button: Locator = page.get_by_role("button", name="Configure")
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        # Tabs
        self.ready_to_process_tab: Locator = page.get_by_role(
            "button", name="Ready to Process"
        )
        self.processed_tab: Locator = page.get_by_role("button", name="Processed", exact=True)

        # Toolbar - "/" escaped for consistency with the role-locator fix used
        # elsewhere, even though get_by_text's regex isn't affected by the
        # role-locator selector-serialization bug (it's a locator text=
        # match, not button[name=/.../] ).
        self.date_range: Locator = page.get_by_text(
            re.compile(r"\d{2}\/\d{2}\/\d{4}\s*[\u2013-]\s*\d{2}\/\d{2}\/\d{4}")
        )
        self.search_input: Locator = page.get_by_placeholder("Search claims...")
        self.expand_all_button: Locator = page.get_by_role(
            "button", name=re.compile("Expand All")
        )
        self.export_claim_button: Locator = page.get_by_role(
            "button", name=re.compile("Export claim", re.IGNORECASE)
        )

        # Results
        self.empty_state: Locator = page.get_by_text(re.compile("No claims found", re.IGNORECASE))

        # How to Setup modal
        self.how_to_setup_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Claims \u2014 How to Setup")
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
        """Navigate directly to the Claims route."""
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

    def open_processed_tab(self) -> None:
        self.processed_tab.click()
        self.page.wait_for_timeout(500)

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

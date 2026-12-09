"""SmartSchedulingPage - page object for the SDP "Smart Scheduling" calendar.

Python port of pages/SmartSchedulingPage.ts.

Route: /scheduling (sidebar -> Operations & Care -> Smart Scheduling).

SAFETY: Read-only. View/Color-by selects, the By Operatory/By Provider toggle,
the Today/Prev/Next navigation, and opening filter dropdowns only change what
is displayed. The "Procedure Configuration" modal is opened and closed but
never edited, and no appointments are ever booked.
"""
from __future__ import annotations

import re
from typing import Literal

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class SmartSchedulingPage(BasePage):
    ROUTE = "/scheduling"

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role("heading", name="Smart Scheduling", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        # Verified via a live accessibility snapshot (2026-12-09): the header
        # button previously labeled "Procedures" is now labeled "Configure".
        # Same rename affects the TypeScript original's SmartSchedulingPage.ts.
        self.procedures_button: Locator = page.get_by_role(
            "button", name="Configure", exact=True
        )
        self.how_to_use_button: Locator = page.get_by_role("button", name="How to Use")
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        self.today_button: Locator = page.get_by_role("button", name="Today", exact=True)
        self.previous_button: Locator = page.get_by_role("button", name="Previous", exact=True)
        self.next_button: Locator = page.get_by_role("button", name="Next", exact=True)
        # Two fixes vs. a naive port of the TS regex, both confirmed with a
        # minimal repro against a real button:
        #  1. Playwright Python serializes a role-locator regex as
        #     button[name=/<pattern>/] and treats an UNESCAPED literal "/"
        #     inside the pattern as the selector's own closing delimiter,
        #     truncating the regex (InvalidSelectorError). Every "/" must be
        #     escaped (\/).
        #  2. The real button text uses an EN DASH (\u2013), not a plain
        #     hyphen, e.g. "12/01/2026 \u2013 12/31/2026" - a plain "-" never matches.
        self.date_range_button: Locator = page.get_by_role(
            "button", name=re.compile(r"\d{2}\/\d{2}\/\d{4}\s*\u2013\s*\d{2}\/\d{2}\/\d{4}")
        )
        # The View select is the first combobox; Color-by is the second.
        self.view_select: Locator = page.locator("select").first
        self.color_by_select: Locator = page.locator("select").nth(1)
        self.operatory_filter: Locator = page.get_by_role(
            "button", name=re.compile("All Operatories")
        )
        self.provider_filter: Locator = page.get_by_role("button", name=re.compile("All Providers"))
        self.filter_button: Locator = page.get_by_role("button", name=re.compile(r"^Filter"))
        self.customize_button: Locator = page.get_by_role(
            "button", name="Customize", exact=True
        )

        self.by_operatory_tab: Locator = page.get_by_role(
            "button", name=re.compile(r"^By Operatory")
        )
        self.by_provider_tab: Locator = page.get_by_role(
            "button", name=re.compile(r"^By Provider")
        )
        self.calendar: Locator = page.locator('[role="application"]').first

        self.how_to_use_heading: Locator = page.get_by_role(
            "heading", name="Smart Scheduling \u2014 How to Use"
        )
        # Verified via a live screenshot (2026-12-09): the "Configure" button
        # (previously "Procedures") now opens a redesigned, tabbed
        # "Configuration" modal (Active Providers / Procedures / Weekly
        # Availability Rules / Special Date Hours), not a "Procedure
        # Configuration" heading. It has a real "Save Configuration" button -
        # never click it, this suite only opens/closes the modal.
        self.procedure_config_heading: Locator = page.get_by_role(
            "heading", name="Configuration", exact=True
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
        """Navigate directly to the Smart Scheduling route."""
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

    def get_view_options(self) -> list[str]:
        """Options available in the View select."""
        return self.view_select.locator("option").all_inner_texts()

    def get_color_by_options(self) -> list[str]:
        """Options available in the Color-by select."""
        return self.color_by_select.locator("option").all_inner_texts()

    def select_view(self, label: Literal["Month View", "Week View", "Day View"]) -> None:
        """Select a calendar view (safe: only changes the display)."""
        self.view_select.select_option(label=label)
        self.page.wait_for_timeout(600)

    def get_selected_view(self) -> str:
        """Currently-selected View label."""
        return self.view_select.evaluate("el => el.selectedOptions[0]?.text ?? ''")

    def select_view_tab(self, which: Literal["By Operatory", "By Provider"]) -> None:
        """Click the By Provider / By Operatory tab."""
        tab = self.by_operatory_tab if which == "By Operatory" else self.by_provider_tab
        tab.click()
        self.page.wait_for_timeout(500)

    def is_view_tab_active(self, which: Literal["By Operatory", "By Provider"]) -> bool:
        """Whether a view tab currently has the active class."""
        tab = self.by_operatory_tab if which == "By Operatory" else self.by_provider_tab
        try:
            cls = tab.get_attribute("class") or ""
        except Exception:
            cls = ""
        return bool(re.search("active", cls, re.IGNORECASE))

    def open_how_to_use(self) -> None:
        self.how_to_use_button.click()
        self.how_to_use_heading.wait_for(state="visible", timeout=10_000)

    def open_procedures(self) -> None:
        self.procedures_button.click()
        self.procedure_config_heading.wait_for(state="visible", timeout=10_000)

    def close_modal(self) -> None:
        """Close any open modal via its x (aria-label="Close") control."""
        try:
            self.modal_close_button.first.click()
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def open_operatory_filter(self) -> None:
        """Open the Operatory filter dropdown (does not change any selection)."""
        self.operatory_filter.first.click()
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        self.ai_cockpit_button.first.click()
        self.page.wait_for_load_state("domcontentloaded")

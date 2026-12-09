"""FeeOptimizationPage - page object for the SDP "Fee Optimization" page.

Python port of pages/FeeOptimizationPage.ts.

Route: /fee-optimization (sidebar -> Revenue & RCM -> Fee Optimization). Page
heading is "Fee Optimization".

Layout: header (How to Use), three KPI cards (Potential uplift monthly /
annual / Fee schedule staleness), a "Top opportunities" table (7 columns), and
a "Run optimizer" panel (Select Fee input, Date range, Current Practice label,
"Exclude Insurance Patients" checkbox, and a Run Fee Optimizer button).

SAFETY: Read-only. The suite NEVER clicks "Run Fee Optimizer" (it generates
and can write fee-schedule recommendations); it is disabled on the demo
anyway. Toggling the checkbox is display-only. Dollar values vary daily, so
tests assert structure/labels, not amounts.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class FeeOptimizationPage(BasePage):
    ROUTE = "/fee-optimization"

    STAT_CARDS = [
        "Potential uplift (monthly)",
        "Potential uplift (annual)",
        "Fee schedule staleness",
    ]

    TABLE_COLUMNS = [
        "Procedure ID",
        "Code",
        "Description",
        "Count",
        "Current",
        "New Fee",
        "\u0394 Prod",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role("heading", name="Fee Optimization", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.how_to_use_button: Locator = page.get_by_role("button", name="How to Use")
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        self.top_opportunities_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Top opportunities", re.IGNORECASE)
        )
        self.opportunities_table: Locator = page.get_by_role("table").first

        self.run_optimizer_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Run optimizer", re.IGNORECASE)
        )
        self.select_fee_input: Locator = page.get_by_placeholder(
            re.compile("fee schedules|Select Fee", re.IGNORECASE)
        ).first
        self.date_range_button: Locator = page.get_by_role(
            "button", name=re.compile("Last 12 months", re.IGNORECASE)
        )
        self.exclude_insurance_checkbox: Locator = page.get_by_role(
            "checkbox", name=re.compile("Exclude Insurance Patients", re.IGNORECASE)
        )
        self.run_fee_optimizer_button: Locator = page.get_by_role(
            "button", name=re.compile("Run Fee Optimizer", re.IGNORECASE)
        )

        self.how_to_use_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Fee Optimization \u2014 How to Use")
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
        """Navigate directly to the Fee Optimization route."""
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

    def get_table_columns(self) -> list[str]:
        """Column header texts of the Top opportunities table."""
        self.opportunities_table.wait_for(state="visible", timeout=15_000)
        return self.opportunities_table.locator("th").all_inner_texts()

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
        self.ai_cockpit_button.first.click()
        self.page.wait_for_load_state("domcontentloaded")

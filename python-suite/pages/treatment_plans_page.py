"""TreatmentPlansPage - page object for the SDP "Treatment Plans" page.

Python port of pages/TreatmentPlansPage.ts.

Route: /treatment (sidebar -> Clinical -> Treatment Plans). The page heading
is "Treatment Plan Analysis" (differs from the sidebar link text).

Layout: header (PPO, How to Use), four KPI stat cards, a Treatment Funnel
(6 stages), and a High-Value Opportunities panel (search, Date Range,
Category select, Edit/Clear Filters, Export CSV, Preview, Send Follow-Up).

SAFETY: Read-only. Opening the How to Use modal, the Edit Filters panel, and
the Category select only change what is displayed. The suite never clicks
"Send Follow-Up" (it sends a real outreach) and never triggers the Export CSV
download. Dollar/percent values vary daily, so tests assert structure/labels.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class TreatmentPlansPage(BasePage):
    ROUTE = "/treatment"

    STAT_CARDS = [
        "Open Treatment Value",
        "Unscheduled > 30 days",
        "Case Acceptance (MTD)",
        "Scheduling in Progress",
    ]

    FUNNEL_STAGES = [
        "Created",
        "Scheduled",
        "Unscheduled",
        "Completed",
        "Rejected",
        "Referred",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        # Header
        self.heading: Locator = page.get_by_role(
            "heading", name="Treatment Plan Analysis", level=1
        )
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.how_to_use_button: Locator = page.get_by_role("button", name="How to Use")
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        # Funnel + opportunities
        self.funnel_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Treatment Funnel", re.IGNORECASE)
        )
        self.opportunities_heading: Locator = page.get_by_role(
            "heading", name=re.compile("High-Value Opportunities", re.IGNORECASE)
        )
        self.search_input: Locator = page.get_by_placeholder("Search by patient, plan")
        # Every "/" in the regex is escaped (\/): Playwright Python serializes a
        # role locator's regex as button[name=/<pattern>/] and treats an
        # UNESCAPED literal "/" inside the pattern as the selector's own
        # closing delimiter, truncating it (InvalidSelectorError) - confirmed
        # with a minimal repro during the Smart Scheduling conversion. The
        # separator also accepts either a plain hyphen or an en dash
        # (\u2013), matching the TS source's [\u2013-] character class.
        self.date_range_button: Locator = page.get_by_role(
            "button",
            name=re.compile(r"\d{2}\/\d{2}\/\d{4}\s*[\u2013-]\s*\d{2}\/\d{2}\/\d{4}"),
        )
        self.category_select: Locator = page.locator("select").first
        self.edit_filters_button: Locator = page.get_by_role(
            "button", name=re.compile("Edit Filters")
        )
        self.clear_filters_button: Locator = page.get_by_role("button", name="Clear Filters")
        self.export_csv_button: Locator = page.get_by_role("button", name="Export CSV")
        self.preview_button: Locator = page.get_by_role("button", name="Preview", exact=True)
        # Verified via a live accessibility snapshot (2026-12-09) and
        # confirmed identical on tests/sdp/treatment-plans.spec.ts: when the
        # "Treatment Plans High-Value Opportunities" agent is in "Live"
        # (auto-send) mode, the button previously labeled "Send Follow-Up"
        # is relabeled "Run Agent" and disabled, with explanatory text
        # ("...is currently Live and sends follow-ups automatically, so you
        # are not able to manually send this campaign..."). Both names are
        # matched so the suite can assert "the send/run action is present"
        # regardless of which mode the agent happens to be in on a given day.
        self.send_follow_up_button: Locator = page.get_by_role(
            "button", name=re.compile(r"^(Send Follow-Up|Run Agent)$")
        )

        self.how_to_use_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Treatment Plan Analysis \u2014 How to Use")
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
        """Navigate directly to the Treatment Plans route."""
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

    def get_category_options(self) -> list[str]:
        """Options available in the Category select (waits for them to populate)."""
        self.category_select.wait_for(state="visible", timeout=15_000)
        # Options populate once the opportunities data has loaded.
        js = """() => {
            const sel = document.querySelector('select');
            return sel ? sel.options.length > 1 : false;
        }"""
        try:
            self.page.wait_for_function(js, timeout=15_000)
        except Exception:
            pass
        return self.category_select.locator("option").all_inner_texts()

    def open_how_to_use(self) -> None:
        self.how_to_use_button.click()
        self.how_to_use_heading.wait_for(state="visible", timeout=10_000)

    def close_modal(self) -> None:
        try:
            self.modal_close_button.first.click()
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def open_edit_filters(self) -> None:
        """Open the Patient Audience "Edit Filters" panel (no selection changed)."""
        self.edit_filters_button.first.click()
        self.page.wait_for_timeout(500)

    def go_to_ai_cockpit(self) -> None:
        self.ai_cockpit_button.first.click()
        self.page.wait_for_load_state("domcontentloaded")

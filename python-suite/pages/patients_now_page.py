"""PatientsNowPage - page object for the SDP "Patients Now" page.

Python port of pages/PatientsNowPage.ts.

Route: /patients (sidebar -> Operations & Care -> Patients Now).

Layout: header (How to Use), a pre-built Segment Library, a Results panel
(search + Add Patient Filter), a patient table with row checkboxes, and the
footer actions Preview / Export CSV / Run Agent.

SAFETY: Read-only. Selecting a segment, toggling the filter panel, and
selecting a patient row only change what is displayed / enabled. The suite
verifies that selecting a patient ENABLES "Run Agent" but NEVER clicks it
(it would send a real outreach campaign), and never triggers the Export CSV
download.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class PatientsNowPage(BasePage):
    ROUTE = "/patients"

    SEGMENTS = [
        "Re-activate Inactive Patients",
        "Remaining Insurance Benefits",
        "Follow-Up Due",
        "Perio Maintenance Due",
        "Adult Invisible Aligners Offer",
        "Refer Friends & Family",
        "Implant Offer",
        "Hygiene Recall Due",
        "Patient Going Inactive",
    ]

    TABLE_COLUMNS = [
        "Patient Name",
        "Email",
        "Cell",
        "Best Fit",
        "Last Reachout",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        # Header
        self.heading: Locator = page.get_by_role("heading", name="Patients Now", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.how_to_use_button: Locator = page.get_by_role("button", name="How to Use")
        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        # Segment Library
        self.segment_library_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Segment Library", re.IGNORECASE)
        )

        # Results panel
        self.results_heading: Locator = page.get_by_role("heading", name=re.compile(r"^Results:"))
        self.search_input: Locator = page.get_by_placeholder("Search patient, email, phone...")
        self.add_filter_button: Locator = page.get_by_role("button", name="Add Patient Filter")

        # Table
        self.patient_table: Locator = page.locator("table").first
        self.select_all_checkbox: Locator = page.get_by_role(
            "checkbox", name="Select all across all pages"
        )

        # Footer actions
        self.preview_button: Locator = page.get_by_role("button", name="Preview", exact=True)
        self.export_csv_button: Locator = page.get_by_role("button", name="Export CSV")
        self.run_agent_button: Locator = page.get_by_role("button", name="Run Agent")

        # How to Use modal
        self.how_to_use_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Patients Now \u2014 How to Use")
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
        """Navigate directly to the Patients Now route."""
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

    def get_results_heading(self) -> str:
        """Current "Results: ..." heading text (reflects the selected segment)."""
        text = self.results_heading.text_content()
        return (text or "").strip()

    def select_segment(self, name: str) -> None:
        """Click a segment card by name (safe: only changes the Results view)."""
        self.page.get_by_text(name, exact=True).first.click()
        self.page.wait_for_timeout(600)

    def get_first_selectable_segment(self) -> str | None:
        """Name of the first currently-selectable segment. Segment cards use the
        class `segment-info`; an enabled one (patient count > 0) renders with a
        pointer cursor, while empty segments are `not-allowed`. Which segments
        are enabled varies day to day, so tests pick one dynamically. Returns
        None if none are selectable.
        """
        js = """() => {
            const names = [
                'Re-activate Inactive Patients',
                'Remaining Insurance Benefits',
                'Follow-Up Due',
                'Perio Maintenance Due',
                'Adult Invisible Aligners Offer',
                'Refer Friends & Family',
                'Implant Offer',
                'Hygiene Recall Due',
                'Patient Going Inactive',
            ];
            const cards = Array.from(document.querySelectorAll('.segment-info'));
            for (const card of cards) {
                if (getComputedStyle(card).cursor !== 'pointer') continue;
                const text = (card.textContent || '').trim();
                const match = names.find((n) => text.startsWith(n));
                if (match) return match;
            }
            return null;
        }"""
        return self.page.evaluate(js)

    def select_segment_card(self, name: str) -> None:
        """Click a selectable `.segment-info` card by name (uses the card element)."""
        card = self.page.locator(".segment-info", has_text=name).first
        card.click()
        self.page.wait_for_timeout(600)

    def get_table_columns(self) -> list[str]:
        """Column header text of the patient table."""
        headers = self.patient_table.locator("thead th")
        try:
            headers.first.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass
        return headers.all_inner_texts()

    def get_row_count(self) -> int:
        """Number of patient rows currently rendered."""
        return self.patient_table.locator("tbody tr").count()

    def toggle_first_patient(self) -> None:
        """Toggle the first patient row's checkbox."""
        cb = self.patient_table.locator('tbody tr input[type="checkbox"]').first
        cb.click()
        self.page.wait_for_timeout(300)

    def is_current_segment_live(self) -> bool:
        """Whether the currently-displayed segment's campaign is in "Live"
        (auto-send) mode. The app disables "Run Agent" outright for a Live
        segment and shows explanatory text ("...is currently Live and sends
        this campaign automatically, so you are not able to manually run this
        campaign. To run it manually, switch the agent off first."), separate
        from and in addition to the "select at least one patient" gating.
        Which segment the app lands on by default (Live vs. Recommend) varies
        - it is not something the test controls - so callers should treat a
        Live segment as "Run Agent cannot be manually enabled right now" and
        skip rather than fail.

        Checked via the full page text rather than a single locator's
        is_visible(), since that text sits below the fold / can briefly not
        be attached while the segment's data is still loading - a direct
        locator.is_visible() call can return a false negative in that window.
        """
        try:
            body_text = self.page.locator("body").inner_text()
        except Exception:
            return False
        return bool(
            re.search(r"currently Live and sends this campaign automatically", body_text, re.IGNORECASE)
        )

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

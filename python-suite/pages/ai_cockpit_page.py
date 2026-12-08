"""AiCockpitPage - page object for the SDP "AI Cockpit" landing page.

Python port of pages/AiCockpitPage.ts.

Route: /ai-cockpit (the default landing after login; also reachable via the
"AI Cockpit" button in the classic Manual Drive header).

SAFETY: Everything modelled here is READ-ONLY. Changing a Safety-Ladder rung,
a Driving Mode, creating/advancing agents, or editing a location's mode would
mutate the practice's live automation, so those controls are only asserted
for presence - never clicked.
"""
from __future__ import annotations

import re
import time

from playwright.sync_api import Locator, Page

from .base_page import BasePage

# Driving-mode option labels (presence only - never clicked)
DRIVING_MODES = [
    "AR Balance",
    "Increase Collections",
    "Increase Production",
    "More New Patients",
    "Reduce Working Hours",
]

# Safety-ladder rung labels (presence only)
SAFETY_RUNGS = ["Off", "Recommendation", "Simulation", "Full Self-Driving"]

# Top-nav anchor labels (current cockpit redesign; "Safety Ladder" and
# "Decisions Feed" were removed from the top nav).
TOP_NAV = ["AI Cockpit", "This Morning", "Agents Board", "Credit Consumption", "Dental LLM"]

_CLEAR_MODAL_JS = """() => {
    const vis = (el) => el.offsetParent !== null;
    const text = (el) => (el.textContent || '').trim();

    // 1) Welcome dialog - click "AI Cockpit" (stay) or its Close (x).
    const dialog = document.querySelector('[role="dialog"]')
        || Array.from(document.querySelectorAll('div')).find((d) => /Meet your new AI Cockpit/i.test(d.textContent || ''));
    const welcomeOpen = !!Array.from(document.querySelectorAll('h1,h2')).find(
        (h) => /Meet your new AI Cockpit/i.test(h.textContent || '') && vis(h)
    );
    if (welcomeOpen && dialog) {
        const btns = Array.from(dialog.querySelectorAll('button')).filter(vis);
        const stay = btns.find((b) => /AI Cockpit/i.test(text(b)));
        const close = btns.find((b) => /^\\u00d7$/.test(text(b)) || /close/i.test(b.getAttribute('aria-label') || ''));
        (stay || close || btns[0])?.click();
        return 'welcome';
    }

    // 2) "Set Your Driving Mode" modal - click its Close (x).
    const drivingOpen = !!Array.from(document.querySelectorAll('h2')).find(
        (h) => /Set Your Driving Mode/i.test(h.textContent || '') && vis(h)
    );
    if (drivingOpen) {
        const close = document.querySelector('button[aria-label="Close"]')
            || Array.from(document.querySelectorAll('button')).find((b) => /^\\u00d7$/.test(text(b)) && vis(b));
        close?.click();
        return 'driving';
    }
    return 'none';
}"""

_HERO_VISIBLE_JS = """() => Array.from(document.querySelectorAll('h1')).some(
    (h) => /Your AI is\\b|Live Atlas/i.test(h.textContent || '') && h.offsetParent !== null
)"""

_MODAL_OPEN_JS = """() => Array.from(document.querySelectorAll('h1,h2')).some(
    (h) => /Meet your new AI Cockpit|Set Your Driving Mode/i.test(h.textContent || '') && h.offsetParent !== null
)"""


class AiCockpitPage(BasePage):
    ROUTE = "/ai-cockpit"

    def __init__(self, page: Page):
        super().__init__(page)

        # The hero h1 text varies with the practice's driving mode / safety
        # ladder, e.g. "Your AI is analyzing and recommending agents"
        # (Recommendation) vs "Your AI is executing live - every action
        # logged and reversible for 24h" (Full Self-Driving). Newer cockpit
        # redesign: the h1 is "Live Atlas". Match either.
        self.hero_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Your AI is\b|Live Atlas", re.IGNORECASE), level=1
        )
        self.policy_label: Locator = page.get_by_text(
            re.compile("REINFORCEMENT LEARNING POLICY", re.IGNORECASE)
        )

        self.practice_name: Locator = page.get_by_text("amazing dental - 3").first
        self.agents_count_badge: Locator = page.get_by_text(re.compile(r"\d+\s+Agents")).first
        self.credit_balance_button: Locator = page.get_by_role(
            "button", name=re.compile("Credit balance", re.IGNORECASE)
        )
        self.manual_drive_button: Locator = page.get_by_role("button", name="Manual Drive")
        # Identity now shows as an avatar button with the user's initials
        # (e.g. "MA") rather than the email/name inline in the header.
        self.user_avatar: Locator = (
            page.locator("header button").filter(has_text=re.compile(r"^[A-Z]{1,2}$")).first
        )

        self.driving_mode_heading: Locator = page.get_by_role("heading", name="Your Driving Mode")
        self.recommending_heading: Locator = page.get_by_role(
            "heading", name="Your AI is recommending"
        )
        self.queued_heading: Locator = page.get_by_role(
            "heading", name="Agents Queued for Simulation"
        )
        self.advance_to_simulation_button: Locator = page.get_by_role(
            "button", name="Advance to Simulation"
        )
        self.available_agents_heading: Locator = page.get_by_role(
            "heading", name="Available Agents"
        )
        self.let_ai_handle_checkbox: Locator = page.get_by_role(
            "checkbox", name="Let AI handle everything for me"
        )
        self.create_agents_button: Locator = page.get_by_role(
            "button", name=re.compile("Create Agents & Add to Queue")
        )
        self.extra_services_heading: Locator = page.get_by_role("heading", name="Extra Services")
        self.practice_performance_heading: Locator = page.get_by_role(
            "heading", name="Practice Performance"
        )
        self.practice_health_heading: Locator = page.get_by_role("heading", name="Practice Health")
        self.forecast_heading: Locator = page.get_by_role(
            "heading", name="Gross Production Forecast"
        )

        self.locations_heading: Locator = page.get_by_role(
            "heading", name="Locations & Automation Status"
        )
        self.location_search: Locator = page.get_by_placeholder("Search location...")
        self.locations_table: Locator = page.locator("table").first

        self.set_driving_mode_heading: Locator = page.get_by_role(
            "heading", name="Set Your Driving Mode"
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

    def goto(self) -> None:
        """Navigate directly to the AI Cockpit route."""
        self.navigate(self.ROUTE)
        self.page.wait_for_load_state("domcontentloaded")

    def dismiss_set_driving_mode_modal(self) -> None:
        """Dismiss any first-visit modal that can appear on the AI Cockpit:
          - the "Meet your new AI Cockpit" welcome dialog (shown once per
            account), which keeps you on the cockpit via its "AI Cockpit"
            button; and
          - the "Set Your Driving Mode" modal.

        Both overlay the hero and must be cleared before asserting content.
        Safe to call when neither is shown. Never saves a driving mode.
        """
        deadline = time.monotonic() + 20.0
        while time.monotonic() < deadline:
            try:
                self.page.evaluate(_CLEAR_MODAL_JS)
            except Exception:
                pass
            self.page.wait_for_timeout(500)

            try:
                hero_visible = self.page.evaluate(_HERO_VISIBLE_JS)
            except Exception:
                hero_visible = False

            try:
                modal_open = self.page.evaluate(_MODAL_OPEN_JS)
            except Exception:
                modal_open = False

            if hero_visible and not modal_open:
                return

    def is_loaded(self) -> bool:
        """True when the hero heading is visible (page rendered)."""
        try:
            return self.hero_heading.is_visible()
        except Exception:
            return False

    def get_locations_columns(self) -> list[str]:
        """Column header text of the Locations table."""
        headers = self.locations_table.locator("thead th")
        try:
            headers.first.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass
        return headers.all_inner_texts()

    def get_location_row_count(self) -> int:
        """Number of location rows currently rendered."""
        return self.locations_table.locator("tbody tr").count()

    def go_to_manual_drive(self) -> None:
        """Switch to the classic Manual Drive dashboard (reversible navigation)."""
        # A cockpit modal overlay can linger and intercept the header click,
        # so clear any modal first, then click (with a forced fallback).
        self.dismiss_set_driving_mode_modal()
        try:
            self.manual_drive_button.click(timeout=8_000)
        except Exception:
            try:
                self.manual_drive_button.click(force=True)
            except Exception:
                pass
        self.page.wait_for_load_state("domcontentloaded")

"""VoiceAgentPage - page object for the SDP "Voice Agent" page.

Python port of pages/VoiceAgentPage.ts.

Route: /voice-agent (sidebar -> Communication -> Voice Agent). Page heading is
"AI Voice Agent (Call Center)".

Layout: header (How to Setup, Configure), a date-range control, four KPI
cards (Calls today / Voice AI Resolution Rate / Avg handle time / Growth
Console Calls), three view tabs (Outbound Confirmations / Inbound
Confirmations / Today's Outbound Calls), a "Filter by Action" combobox, and
a call table with per-row "Dial" buttons. A first-visit "Voice Agent Setup
Required" banner may appear (Dismiss / Go to Settings).

SAFETY - SENSITIVE: The suite NEVER clicks a row "Dial" button (it places a
real outbound call to a patient). "Configure" opens an INLINE settings
panel; the suite only opens and closes it and NEVER changes or saves any
setting. Changing the view tabs / action filter only affects what is
displayed. Counts vary daily, so tests assert structure/labels, not numbers.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class VoiceAgentPage(BasePage):
    ROUTE = "/voice-agent"

    STAT_CARDS = [
        "Calls today",
        "Voice AI Resolution Rate",
        "Avg handle time",
        "Growth Console Calls",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        # Header
        self.heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"AI Voice Agent \(Call Center\)", re.IGNORECASE), level=1
        )
        # Verified via a live accessibility snapshot (2026-12-09) and
        # confirmed identical on tests/sdp/voice-agent.spec.ts (the TS test
        # fails the same way right now): the real subtitle text is "Handles
        # inbound calls and outbound confirmations, with human handoff and
        # complete audit trails." - a different phrase/word order than the
        # original "Outbound confirmations with human handoff" regex.
        self.subtitle: Locator = page.get_by_text(
            re.compile("inbound calls and outbound confirmations", re.IGNORECASE)
        )
        self.how_to_setup_button: Locator = page.get_by_role("button", name="How to Setup")
        self.configure_button: Locator = page.get_by_role("button", name="Configure")
        self.date_range_button: Locator = page.get_by_role(
            "button", name=re.compile("Select date range", re.IGNORECASE)
        )
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        # View tabs
        self.outbound_tab: Locator = page.get_by_role(
            "button", name=re.compile("Outbound: Confirmations", re.IGNORECASE)
        )
        self.inbound_tab: Locator = page.get_by_role(
            "button", name=re.compile("Inbound: Confirmations", re.IGNORECASE)
        )
        self.todays_outbound_tab: Locator = page.get_by_role(
            "button", name=re.compile("Today's Outbound Calls", re.IGNORECASE)
        )

        # Table
        # Verified via a live accessibility snapshot (2026-12-09) and
        # confirmed identical on tests/sdp/voice-agent.spec.ts: the page no
        # longer renders a "Filter by Action" <select> at all today - the
        # call table (with its own Appt Date/Patient Name/.../Listen
        # columns) is the first and only table region. This locator is kept
        # for API parity with the TS source; callers should check
        # presence/visibility before relying on it.
        self.action_filter: Locator = page.locator("select").first
        self.call_table: Locator = page.get_by_role("table").first
        self.dial_buttons: Locator = page.get_by_role("button", name="Dial", exact=True)

        # Setup banner
        self.setup_banner_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Voice Agent Setup Required", re.IGNORECASE)
        )
        self.dismiss_banner_button: Locator = page.get_by_role(
            "button", name="Dismiss", exact=True
        )

        # Modals / panels
        self.setup_guide_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Voice Agent Setup Guide", re.IGNORECASE)
        )
        # The Configure inline panel and the setup guide both close via these.
        self.configure_panel_close_button: Locator = page.locator('button[aria-label="Close"]')
        self.setup_guide_close_button: Locator = page.get_by_role(
            "button", name="Close", exact=True
        )

    def goto(self) -> None:
        """Navigate directly to the Voice Agent route."""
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

    def dismiss_setup_banner(self) -> None:
        """Dismiss the first-visit "Voice Agent Setup Required" banner if present."""
        try:
            visible = self.dismiss_banner_button.is_visible()
        except Exception:
            visible = False
        if visible:
            try:
                self.dismiss_banner_button.click()
            except Exception:
                pass
            self.page.wait_for_timeout(300)

    def get_action_filter_options(self) -> list[str]:
        self.action_filter.wait_for(state="visible", timeout=15_000)
        return self.action_filter.locator("option").all_inner_texts()

    def open_how_to_setup(self) -> None:
        try:
            self.how_to_setup_button.click(force=True)
        except Exception:
            try:
                self.how_to_setup_button.dispatch_event("click")
            except Exception:
                pass
        try:
            self.setup_guide_heading.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass

    def close_setup_guide(self) -> None:
        try:
            self.setup_guide_close_button.first.click(force=True)
        except Exception:
            try:
                self.setup_guide_close_button.first.dispatch_event("click")
            except Exception:
                pass
        self.page.wait_for_timeout(400)

    def open_configure(self) -> None:
        """Open the Configure settings panel (NO settings are changed).

        Verified via a live run (2026-12-09) and confirmed identical on
        tests/sdp/voice-agent.spec.ts (same failure reproduces there): this
        now performs a full navigation to /settings (landing on its "Voice
        Agent" configuration section) rather than opening an INLINE panel on
        this page as the TS source's docstring describes. Still never saves
        or changes anything.
        """
        self.configure_button.click()
        self.page.wait_for_timeout(600)

    def close_configure(self) -> None:
        try:
            self.configure_panel_close_button.first.click()
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        # A transient ".vg-allow" overlay can intercept the click; force past it.
        try:
            self.ai_cockpit_button.first.click(force=True, timeout=10_000)
        except Exception:
            try:
                self.ai_cockpit_button.first.dispatch_event("click")
            except Exception:
                pass
        self.page.wait_for_load_state("domcontentloaded")

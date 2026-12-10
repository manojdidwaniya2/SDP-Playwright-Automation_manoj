"""GrowthConsolePage - page object for the SDP "Growth Console" page.

Python port of pages/GrowthConsolePage.ts.

Route: /growth-console (sidebar -> Growth & Acquisition). Heading is
"Growth Console" (h1).

On the demo practice the Growth Console is NOT subscribed, so the page
shows a marketing / upsell landing: a "not subscribed" status note, a
value-prop section ("Your AI command center for practice growth") with
three feature bullets, "See the demo" and "How it works" buttons, and an
embedded demo video. "How it works" opens a "Growth Console Guide" (closed
via "Close settings").

SAFETY: Read-only. The suite NEVER clicks "Start the Setup Wizard" inside
the guide or otherwise begins the subscription/booking-page setup. It only
opens and closes the guide and asserts the landing content.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class GrowthConsolePage(BasePage):
    ROUTE = "/growth-console"

    FEATURE_BULLETS = [
        "AI-powered campaigns",
        "Branded booking page",
        "Real-time performance",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role("heading", name="Growth Console", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("AI-driven command center for cross-platform marketing", re.IGNORECASE)
        )
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        self.not_subscribed_note: Locator = page.get_by_text(
            re.compile("haven't subscribe the Growth Console", re.IGNORECASE)
        )
        self.value_prop_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Your AI command center for practice growth", re.IGNORECASE)
        )
        self.see_demo_button: Locator = page.get_by_role(
            "button", name=re.compile("See the demo", re.IGNORECASE)
        )
        self.how_it_works_button: Locator = page.get_by_role(
            "button", name=re.compile("How it works", re.IGNORECASE)
        )
        self.demo_video: Locator = page.locator("iframe").first

        self.guide_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Growth Console Guide", re.IGNORECASE)
        )
        self.guide_close_button: Locator = page.locator('button[aria-label="Close settings"]')

        # Shown instead of the not-subscribed landing when the practice IS
        # subscribed: a live leads table with per-row "Respond" buttons.
        # Verified via a live run (2026-12-10) and confirmed identical on
        # tests/sdp/growth-console.spec.ts (the TS test fails the same way
        # right now): this practice is currently subscribed, so the
        # not-subscribed landing content this suite otherwise checks is
        # absent. is_subscribed() lets callers skip rather than fail.
        self.respond_buttons: Locator = page.get_by_role("button", name="Respond", exact=True)

    def goto(self) -> None:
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

    def is_subscribed(self) -> bool:
        """True when the practice IS subscribed to Growth Console, showing a
        live leads table (with per-row "Respond" buttons) instead of the
        not-subscribed upsell landing this suite otherwise checks. Waits
        briefly for either state to render before checking.
        """
        try:
            self.not_subscribed_note.or_(self.respond_buttons.first).wait_for(
                state="visible", timeout=10_000
            )
        except Exception:
            pass
        try:
            return self.respond_buttons.first.is_visible()
        except Exception:
            return False

    def open_how_it_works(self) -> None:
        try:
            self.how_it_works_button.click(force=True)
        except Exception:
            pass
        self.guide_heading.wait_for(state="visible", timeout=10_000)

    def close_guide(self) -> None:
        try:
            self.guide_close_button.first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        try:
            self.ai_cockpit_button.first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_load_state("domcontentloaded")

"""WebsiteBuilderPage - page object for the SDP "Website Builder" page.

Python port of pages/WebsiteBuilderPage.ts.

Route: /website-builder (sidebar -> Admin). The page is organized by a
tablist (Dashboard / Website) rather than an h1.

Dashboard tab: a practice banner ("amazing dental - 3" + published-address
note + "Edit website"), an "Online booking" card with "Booking settings"
and "Open Inbox" buttons, and a "Payment Page" (Coming soon) card.

Website tab: a "Website Builder" heading, a "Templates {count}" gallery,
and actions ("Continue Edit Website", "Resume AI Build", per-template
"Preview {Template Name} ({Category})" buttons).

SAFETY: Read-only. The suite NEVER clicks "Edit website", "Add booking
page", "Continue Edit Website", "Resume AI Build", or "Preview" (these
open/modify or publish the site builder). It only switches tabs and
asserts structure.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class WebsiteBuilderPage(BasePage):
    ROUTE = "/website-builder"

    def __init__(self, page: Page):
        super().__init__(page)

        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        # Tabs
        self.dashboard_tab: Locator = page.get_by_role("tab", name="Dashboard")
        self.website_tab: Locator = page.get_by_role("tab", name="Website")

        # Dashboard tab content
        self.practice_banner_heading: Locator = page.get_by_role(
            "heading", name="amazing dental - 3", level=2
        )
        self.edit_website_button: Locator = page.get_by_role(
            "button", name=re.compile("Edit website", re.IGNORECASE)
        )
        # Verified via a live accessibility snapshot (2026-12-10) and
        # confirmed identical on tests/sdp/website-builder.spec.ts: the
        # "Take bookings from your site" card + "Add booking page" button
        # are replaced by an "Online booking" card with "Booking settings"
        # and "Open Inbox" buttons. The tablist also gained two tabs
        # ("Analytics Beta", "Booking") alongside Dashboard/Website.
        self.bookings_card_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Online booking", re.IGNORECASE)
        )
        self.booking_settings_button: Locator = page.get_by_role(
            "button", name=re.compile("Booking settings", re.IGNORECASE)
        )
        self.open_inbox_button: Locator = page.get_by_role(
            "button", name=re.compile("Open Inbox", re.IGNORECASE)
        )
        self.payment_page_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Payment Page", re.IGNORECASE)
        )

        # Website tab content
        self.website_builder_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Website Builder", re.IGNORECASE)
        )
        # "Template Gallery" is renamed to "Templates {count}" (e.g.
        # "Templates 10") - verified live, identical on the TS source.
        self.template_gallery_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Templates\s+\d+", re.IGNORECASE)
        )
        self.continue_edit_button: Locator = page.get_by_role(
            "button", name=re.compile("Continue Edit Website", re.IGNORECASE)
        )
        self.resume_ai_build_button: Locator = page.get_by_role(
            "button", name=re.compile("Resume AI Build", re.IGNORECASE)
        )
        # Each template's Preview button's accessible name is now
        # "Preview {Template Name} ({Category})", not the exact text
        # "Preview" - verified live, identical on the TS source.
        self.preview_buttons: Locator = page.get_by_role(
            "button", name=re.compile(r"^Preview\b", re.IGNORECASE)
        )

    def goto(self) -> None:
        self.navigate(self.ROUTE)
        self.page.wait_for_load_state("domcontentloaded")
        try:
            self.dashboard_tab.wait_for(state="visible", timeout=30_000)
        except Exception:
            pass

    def is_loaded(self) -> bool:
        try:
            return self.dashboard_tab.is_visible()
        except Exception:
            return False

    def open_website_tab(self) -> None:
        try:
            self.website_tab.click(force=True)
        except Exception:
            pass
        try:
            self.template_gallery_heading.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass

    def open_dashboard_tab(self) -> None:
        try:
            self.dashboard_tab.click(force=True)
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        try:
            self.ai_cockpit_button.first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_load_state("domcontentloaded")

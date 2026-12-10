"""SettingsPage - page object for the SDP "Settings" page.

Python port of pages/SettingsPage.ts.

Route: /settings (sidebar -> Admin -> Settings). Heading is "Settings"
(h1), subtitle "Configure Self-Driving Practice policies".

Layout: a left category nav with 14 sections (Practice Profile, Insurance
Verification, Fee Optimization, Payments (RCM), OTC Payments Mapping,
Users & roles, Voice Agent, Campaign Templates, Application Settings,
Claim Enrollments, Write-back Controls, Reputation, HMO-PPO, ROI Report)
and a content panel. The default "Practice Profile" section shows
read-only Practice Information / Account Information / PMS Information /
APIs Writeback cards, an editable Practice Configuration block (with a
disabled Cancel/Save until a change is made), Practice Branding (logo
upload), and Email Alerts.

SAFETY - MOST SENSITIVE PAGE: Strictly read-only. The suite NEVER clicks
Save, NEVER changes any dropdown/radio/checkbox (which would enable Save
and persist configuration), NEVER uploads a logo, and NEVER
adds/edits/deletes an email recipient. It only switches category tabs (a
view change) and asserts structure, labels, and the disabled state of
Save.

NOTE: category nav buttons render twice (desktop + responsive), so tab
locators use .first on the VISIBLE one.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class SettingsPage(BasePage):
    ROUTE = "/settings"

    CATEGORIES = [
        "Practice Profile",
        "Insurance Verification",
        "Fee Optimization",
        "Payments (RCM)",
        "OTC Payments Mapping",
        "Users & roles",
        "Voice Agent",
        "Campaign Templates",
        "Application Settings",
        "Claim Enrollments",
        "Write-back Controls",
        "Reputation",
        "HMO-PPO",
        "ROI Report",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role("heading", name="Settings", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Configure Self-Driving Practice policies", re.IGNORECASE)
        )
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        # Practice Profile read-only cards
        self.practice_info_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Practice Information", re.IGNORECASE)
        )
        self.account_info_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Account Information", re.IGNORECASE)
        )
        self.pms_info_heading: Locator = page.get_by_role(
            "heading", name=re.compile("PMS Information", re.IGNORECASE)
        )
        self.writeback_caps_heading: Locator = page.get_by_role(
            "heading", name=re.compile("APIs Writeback Capabilities", re.IGNORECASE)
        )
        self.practice_config_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Practice Configuration", re.IGNORECASE)
        )

        # Config form controls (asserted, never changed)
        self.save_button: Locator = page.get_by_role("button", name="Save", exact=True)
        self.cancel_button: Locator = page.get_by_role("button", name="Cancel", exact=True)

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

    def category_tab(self, label: str) -> Locator:
        """Locator for a category nav button. The nav renders twice
        (desktop + responsive), and the first in DOM order is hidden, so
        filter to the VISIBLE button and match the label exactly.
        """
        return (
            self.page.locator("button.settings-nav-button", has_text=label)
            .filter(visible=True)
            .first
        )

    def open_category(self, label: str) -> None:
        """Switch to a settings category (view-only)."""
        try:
            self.category_tab(label).click(force=True)
        except Exception:
            pass
        self.page.wait_for_timeout(500)

    def go_to_ai_cockpit(self) -> None:
        try:
            self.ai_cockpit_button.first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_load_state("domcontentloaded")

"""RoiReportPage - page object for the SDP "ROI Report" page.

Python port of pages/RoiReportPage.ts - REWRITTEN to match a confirmed,
major app redesign (verified live 2026-12-10, identical on a live run of
tests/sdp/roi-report.spec.ts - every TS test below fails the same way
right now, not a conversion bug).

The TS source models a Daily "Morning Meeting Report" with a Daily/Weekly
toggle and sections "Yesterday's ROI" / "What the AI did" / "Needs your
team today". That Daily view and its Daily/Weekly toggle NO LONGER EXIST.
The page now has only a Weekly/Monthly toggle, defaults to Weekly, and
shows a "ROI Report" h2 heading with entirely different content: a "Net
Value Delivered This Week" hero stat, a "Cumulative Since Go-Live"
summary, a "Where the value came from" breakdown across measured
categories (each with a "Drill down" button revealing a log table), a
cumulative ROI trend chart, and a "Source Data Breakdown" section with
per-category log tables.

Route: /roi-report (sidebar -> Growth & Acquisition).

SAFETY: Read-only. The suite NEVER clicks "Export PDF" (triggers a
download), never clicks "Drill down" tables' underlying mutating actions
(there are none - they only reveal a read-only log table), and does not
follow the "Settings ->" deep-links. Toggling Weekly/Monthly only changes
what is displayed. Dollar/count values vary - tests assert
structure/labels.
"""
from __future__ import annotations

import re
from typing import Literal

from playwright.sync_api import Locator, Page

from .base_page import BasePage

ViewName = Literal["Weekly", "Monthly"]


class RoiReportPage(BasePage):
    ROUTE = "/roi-report"

    # The "Where the value came from" categories, each rendered as a stat
    # block with its own "Drill down" button revealing a log table.
    VALUE_CATEGORIES = [
        "Recovered Production",
        "Voice AI Coverage",
        "Vendor Spend Retired",
        "Staff Time Returned",
        "Claims & Collections Lift",
        "Insurance Verification",
        "Growth Console",
        "Monthly Sikka Score",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        # Stable anchor for "the report loaded" - present regardless of
        # which toggle state (Weekly/Monthly) is active.
        self.heading: Locator = page.get_by_role("heading", name="ROI Report", level=2)
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        self.weekly_toggle: Locator = page.get_by_role("button", name="Weekly", exact=True)
        self.monthly_toggle: Locator = page.get_by_role("button", name="Monthly", exact=True)
        self.export_pdf_button: Locator = page.get_by_role(
            "button", name=re.compile("Export PDF", re.IGNORECASE)
        )

        self.net_value_heading: Locator = page.get_by_text(
            re.compile("Net Value Delivered", re.IGNORECASE)
        ).first
        self.cumulative_since_go_live: Locator = page.get_by_text(
            re.compile("Cumulative Since Go-Live", re.IGNORECASE)
        ).first
        self.value_came_from_heading: Locator = page.get_by_text(
            re.compile("Where the value came from", re.IGNORECASE)
        ).first
        self.cumulative_roi_heading: Locator = page.get_by_text(
            re.compile("Cumulative ROI", re.IGNORECASE)
        ).first
        self.source_data_breakdown_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Source Data Breakdown", re.IGNORECASE)
        )

        self.drill_down_buttons: Locator = page.get_by_role("button", name="Drill down")

        self.email_alerts_link: Locator = page.get_by_role(
            "button", name=re.compile(r"Settings \u2192 Practice Profile \u2192 Email Alerts")
        )
        self.roi_report_settings_link: Locator = page.get_by_role(
            "button", name=re.compile(r"Settings \u2192 ROI Report")
        )

        # First-visit "Report Email Not Configured" banner/modal; dismissed
        # without following its "Go to Email Alerts" deep-link.
        self.email_not_configured_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Report Email Not Configured", re.IGNORECASE)
        )
        self.email_not_configured_dismiss_button: Locator = page.get_by_role(
            "button", name="Dismiss", exact=True
        )

    def goto(self) -> None:
        self.navigate(self.ROUTE)
        self.page.wait_for_load_state("domcontentloaded")
        try:
            self.heading.wait_for(state="visible", timeout=30_000)
        except Exception:
            pass
        self.dismiss_email_not_configured_banner()

    def dismiss_email_not_configured_banner(self) -> None:
        """Dismiss the first-visit "Report Email Not Configured" banner if
        present, without following its "Go to Email Alerts" deep-link.
        """
        try:
            visible = self.email_not_configured_dismiss_button.is_visible()
        except Exception:
            visible = False
        if visible:
            try:
                self.email_not_configured_dismiss_button.click()
            except Exception:
                pass
            self.page.wait_for_timeout(300)

    def is_loaded(self) -> bool:
        try:
            return self.heading.is_visible()
        except Exception:
            return False

    def select_view(self, view: ViewName) -> None:
        toggle = self.weekly_toggle if view == "Weekly" else self.monthly_toggle
        try:
            toggle.click(force=True)
        except Exception:
            pass
        self.page.wait_for_timeout(500)

    def go_to_ai_cockpit(self) -> None:
        try:
            self.ai_cockpit_button.first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_load_state("domcontentloaded")

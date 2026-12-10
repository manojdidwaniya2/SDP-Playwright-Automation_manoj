"""ReputationManagementPage - page object for the SDP "Reputation Management" page.

Python port of pages/ReputationManagementPage.ts.

Route: /reputation-management (sidebar -> Growth & Acquisition). Heading is
"Reputation Management" (h2).

Layout: header (heading + "Demo" badge + description), subscription status
block (Master ID / Cust ID / Practice ID + **Create Business** button), two
view tabs (Dashboard / Review Inbox), "How it works" button, period/platform
filters, six KPI cards, and three chart panels (Rating Trend, Distribution by
Platform, Review Insights).

SAFETY: The suite NEVER clicks "Create Business" (it creates a business
profile for the practice) and NEVER responds to a review in the Review
Inbox. Switching tabs and changing filters only affect what is displayed.
Counts/ratings are demo data, so tests assert structure/labels.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class ReputationManagementPage(BasePage):
    ROUTE = "/reputation-management"

    STAT_CARDS = [
        "Average Rating",
        "Reviews",
        "Response Rate",
        "Avg Response Time",
        "4+ Star Reviews",
        "Negative Backlog",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role(
            "heading", name=re.compile("Reputation Management", re.IGNORECASE)
        )
        self.subtitle: Locator = page.get_by_text(
            re.compile("Monitor, respond to, and analyze reviews", re.IGNORECASE)
        )
        self.demo_badge: Locator = page.get_by_text("Demo", exact=True).first
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")
        # Real DOM text is sentence case ("Not turned on yet"); it only
        # displays in caps via CSS text-transform. Match case-insensitively
        # so a CSS-only change doesn't break this again.
        self.not_turned_on_badge: Locator = page.get_by_text(
            re.compile("not turned on yet", re.IGNORECASE)
        )

        self.create_business_button: Locator = page.get_by_role(
            "button", name=re.compile("Create Business", re.IGNORECASE)
        )
        self.how_it_works_button: Locator = page.get_by_role(
            "button", name=re.compile("How it works", re.IGNORECASE)
        )

        self.dashboard_tab: Locator = page.get_by_role("button", name="Dashboard", exact=True)
        self.review_inbox_tab: Locator = page.get_by_role(
            "button", name="Review Inbox", exact=True
        )

        self.period_filter: Locator = page.get_by_role(
            "button", name=re.compile("Last 12 Months", re.IGNORECASE)
        )
        self.platform_filter: Locator = page.get_by_role(
            "button", name=re.compile("All Platforms", re.IGNORECASE)
        )

        self.how_it_works_heading: Locator = page.get_by_role(
            "heading", name=re.compile("How Reputation Management works", re.IGNORECASE)
        )
        self.modal_close_button: Locator = page.locator('button[aria-label="Close"]')

        self.rating_trend_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Rating Trend", re.IGNORECASE)
        )
        self.distribution_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Distribution by Platform", re.IGNORECASE)
        )
        self.review_insights_heading: Locator = page.get_by_role(
            "heading", name=re.compile("Review Insights", re.IGNORECASE)
        )

        self.by_sentiments_button: Locator = page.get_by_role(
            "button", name="By Sentiments"
        )
        self.by_ratings_button: Locator = page.get_by_role("button", name="By Ratings")
        self.complaint_topics_button: Locator = page.get_by_role(
            "button", name="Complaint Topics"
        )
        self.keywords_button: Locator = page.get_by_role("button", name="Keywords")

    def goto(self) -> None:
        self.navigate(self.ROUTE)
        self.page.wait_for_load_state("domcontentloaded")
        try:
            self.heading.first.wait_for(state="visible", timeout=30_000)
        except Exception:
            pass

    def is_loaded(self) -> bool:
        try:
            return self.heading.first.is_visible()
        except Exception:
            return False

    def is_gated_off(self) -> bool:
        """True when the practice has Reputation Management gated off ("NOT
        TURNED ON YET"). In that state there are no tabs/KPIs/charts - only
        the upsell panel. Waits briefly for either the gated badge or a
        tab/KPI to appear (whichever loads first), rather than checking
        is_visible() instantly - the page's content below the heading loads
        via its own request and is not guaranteed up yet right after
        goto()/heading-visible.
        """
        try:
            self.not_turned_on_badge.wait_for(state="visible", timeout=10_000)
        except Exception:
            try:
                self.dashboard_tab.wait_for(state="visible", timeout=10_000)
            except Exception:
                pass
        try:
            return self.not_turned_on_badge.is_visible()
        except Exception:
            return False

    def open_how_it_works(self) -> None:
        try:
            self.how_it_works_button.click(force=True)
        except Exception:
            pass
        self.how_it_works_heading.wait_for(state="visible", timeout=10_000)

    def close_modal(self) -> None:
        try:
            self.modal_close_button.first.click()
        except Exception:
            pass
        self.page.wait_for_timeout(400)

    def go_to_ai_cockpit(self) -> None:
        try:
            self.ai_cockpit_button.first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_load_state("domcontentloaded")

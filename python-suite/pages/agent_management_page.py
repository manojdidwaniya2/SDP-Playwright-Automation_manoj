"""AgentManagementPage - page object for the SDP "Agent Management" page.

Python port of pages/AgentManagementPage.ts.

Route: /agent-management (sidebar -> Growth & Acquisition). Heading is
"Agent Management" (h1).

Layout: header + subtitle, three view tabs (Recurring Agents / One-Time
Agents / Agent Insights), an Active/Inactive status filter, an agents table
(Agent Name, Agent Type, Created Date, Message Type, Status, Last Run Date,
Next Reachout, Details) with pagination. The "Agent Insights" tab shows
metric cards (Agents Created, Active Agents, Emails Sent, Texts Sent, Open
Rate, Book Rate, Adjusted Production).

SAFETY: Read-only. The suite switches tabs/filters and may open a row's
read-only "Details" view, but NEVER edits, activates/deactivates, or
deletes an agent. Counts vary - tests assert structure/labels, not numbers.
"""
from __future__ import annotations

import re
from typing import Literal

from playwright.sync_api import Locator, Page

from .base_page import BasePage

TabName = Literal["Recurring Agents", "One-Time Agents", "Agent Insights"]


class AgentManagementPage(BasePage):
    ROUTE = "/agent-management"

    TABLE_COLUMNS = [
        "Agent Name",
        "Agent",
        "Created Date",
        "Message Type",
        "Status",
        "Last Run Date",
        "Next Reachout",
    ]

    INSIGHTS_CARDS = [
        "Agents Created",
        "Active Agents",
        "Emails Sent",
        "Texts Sent",
        "Open Rate",
        "Book Rate",
        "Adjusted Production",
    ]

    def __init__(self, page: Page):
        super().__init__(page)

        self.heading: Locator = page.get_by_role("heading", name="Agent Management", level=1)
        self.subtitle: Locator = page.get_by_text(
            re.compile("Practice:.*Location:.*Data refreshed", re.IGNORECASE)
        )
        self.ai_cockpit_button: Locator = page.get_by_role("button", name="AI Cockpit")

        self.recurring_agents_tab: Locator = page.get_by_role(
            "button", name="Recurring Agents"
        )
        self.one_time_agents_tab: Locator = page.get_by_role(
            "button", name="One-Time Agents"
        )
        self.agent_insights_tab: Locator = page.get_by_role("button", name="Agent Insights")

        self.active_filter: Locator = page.get_by_role("button", name="Active", exact=True)
        self.inactive_filter: Locator = page.get_by_role("button", name="Inactive", exact=True)

        self.agents_table: Locator = page.get_by_role("table").first
        self.details_buttons: Locator = page.get_by_role(
            "button", name=re.compile("Details|View details", re.IGNORECASE)
        )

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

    def open_tab(self, tab: TabName) -> None:
        try:
            self.page.get_by_role("button", name=tab, exact=True).click(force=True)
        except Exception:
            pass
        self.page.wait_for_timeout(500)

    def go_to_ai_cockpit(self) -> None:
        try:
            self.ai_cockpit_button.first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_load_state("domcontentloaded")

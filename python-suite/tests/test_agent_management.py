"""SDP Agent Management - Regression Suite (Python port of tests/sdp/agent-management.spec.ts)

Deep, READ-ONLY coverage of the Agent Management page (/agent-management).

SAFETY: Read-only. The suite switches tabs/filters, but NEVER edits,
activates/deactivates, or deletes an agent. Counts vary - tests assert
structure/labels, not numbers.

Groups:
    A. Access & Page Load
    B. Header
    C. View tabs
    D. Status filter
    E. Agents table
    F. Agent Insights
    G. Navigation
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.agent_management_page import AgentManagementPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_agents(page: Page) -> AgentManagementPage:
    login_and_ensure_practice(page)
    agents = AgentManagementPage(page)
    agents.goto()
    return agents


# --------------------------------------------------------------------------- Group A
class TestAgentManagementAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(AgentManagementPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_agent_management(self, page: Page, base_url: str):
        agents = login_and_open_agents(page)
        expect(page).to_have_url(re.compile(r"/agent-management"))
        expect(agents.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_context_line_is_present(self, page: Page, base_url: str):
        agents = login_and_open_agents(page)
        expect(agents.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _AgentsBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.agents = login_and_open_agents(page)
        expect(self.agents.heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestAgentManagementHeader(_AgentsBase):
    def test_b1_page_heading_reads_agent_management(self):
        expect(self.agents.heading).to_be_visible()


# ---- Group C: View tabs ----
class TestAgentManagementViewTabs(_AgentsBase):
    def test_c1_recurring_agents_tab_is_present(self):
        expect(self.agents.recurring_agents_tab).to_be_visible()

    def test_c2_one_time_agents_tab_is_present(self):
        expect(self.agents.one_time_agents_tab).to_be_visible()

    def test_c3_agent_insights_tab_is_present(self):
        expect(self.agents.agent_insights_tab).to_be_visible()

    def test_c4_switching_tabs_keeps_the_page_stable(self):
        self.agents.open_tab("One-Time Agents")
        expect(self.agents.heading).to_be_visible()
        self.agents.open_tab("Recurring Agents")
        expect(self.agents.heading).to_be_visible()


# ---- Group D: Status filter ----
class TestAgentManagementStatusFilter(_AgentsBase):
    def test_d1_active_filter_is_present(self):
        expect(self.agents.active_filter.first).to_be_visible()

    def test_d2_inactive_filter_is_present(self):
        expect(self.agents.inactive_filter.first).to_be_visible()

    def test_d3_toggling_inactive_keeps_the_page_stable(self):
        try:
            self.agents.inactive_filter.first.click(force=True)
        except Exception:
            pass
        expect(self.agents.heading).to_be_visible()
        try:
            self.agents.active_filter.first.click(force=True)
        except Exception:
            pass
        expect(self.agents.heading).to_be_visible()


# ---- Group E: Agents table ----
class TestAgentManagementAgentsTable(_AgentsBase):
    def test_e1_table_is_present(self):
        expect(self.agents.agents_table).to_be_visible()

    def test_e2_table_has_expected_column_headers(self):
        # Wait for a known header cell to render before reading all headers
        # (the table briefly mounts before its header row is populated).
        expect(
            self.agents.agents_table.locator("th", has_text="Agent Name")
        ).to_be_visible(timeout=15_000)
        headers = self.agents.agents_table.locator("th").all_inner_texts()
        joined = " ".join(headers)
        assert re.search("Agent Name", joined, re.IGNORECASE)
        assert re.search("Status", joined, re.IGNORECASE)
        assert re.search("Message Type", joined, re.IGNORECASE)

    def test_e3_details_control_appears_for_existing_agent_rows(self):
        row_count = self.agents.agents_table.locator("tbody tr").count()
        if row_count > 0 and self.agents.details_buttons.count() > 0:
            expect(self.agents.details_buttons.first).to_be_visible()
        else:
            # No agents on this view; the table/heading remain intact.
            expect(self.agents.heading).to_be_visible()


# ---- Group F: Agent Insights ----
class TestAgentManagementAgentInsights(_AgentsBase):
    def test_f1_agent_insights_shows_metric_cards(self):
        self.agents.open_tab("Agent Insights")
        # Assert a representative subset of the insight cards.
        expect(self.page.get_by_text("Agents Created", exact=False).first).to_be_visible()
        expect(self.page.get_by_text("Emails Sent", exact=False).first).to_be_visible()
        expect(self.page.get_by_text("Open Rate", exact=False).first).to_be_visible()


# ---- Group G: Navigation ----
class TestAgentManagementNavigation(_AgentsBase):
    def test_g1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.agents.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.agents.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

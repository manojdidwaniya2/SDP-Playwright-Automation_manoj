"""SDP Post-Login Pages - Regression Suite (Python port of tests/sdp/sidebar-pages.spec.ts)

Data-driven smoke/regression coverage for every page reachable after login
(AI Cockpit + the Manual Drive sidebar pages), sourced from pages/sidebar_pages.py.

Per page (authenticated):
    - loads at its route (no bounce to /login)
    - its identifier text is visible
    - the sidebar/nav is present
    - renders a table where expected (spot check)

Plus cross-cutting checks:
    - each protected route redirects to /login when unauthenticated
    - a page reached via the sidebar links (not URL) loads correctly
    - session persists across a reload

SAFETY: read-only. No forms are saved, no agents run, no settings changed.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.dashboard_page import DashboardPage
from pages.login_page import LoginPage
from pages.sidebar_pages import SIDEBAR_PAGES, SidebarPageDef


def login(page: Page) -> None:
    import os

    login_page = LoginPage(page)
    login_page.goto()
    login_page.login(os.environ.get("SDP_USERNAME", ""), os.environ.get("SDP_PASSWORD", ""))
    DashboardPage(page).dismiss_welcome_modal()


def route_regex(route: str) -> re.Pattern:
    """Escape a route for use inside a regex (routes contain no specials, but be safe)."""
    return re.compile(re.escape(route))


# --------------------------------------------------------------------------- authenticated per-page checks
class TestPostLoginPagesAuthenticated:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        login(page)
        self.page = page

    @pytest.mark.parametrize("page_def", SIDEBAR_PAGES, ids=lambda d: d.name)
    def test_page_loads_with_its_content_and_sidebar(self, page_def: SidebarPageDef):
        """@smoke"""
        self.page.goto(page_def.route)
        self.page.wait_for_load_state("domcontentloaded")

        # Did not bounce to /login.
        expect(self.page).not_to_have_url(re.compile(r"/login"), timeout=20_000)
        # Landed on the expected route.
        expect(self.page).to_have_url(route_regex(page_def.route), timeout=20_000)

        # Identifier text is visible (first match - some strings appear more than once).
        expect(self.page.get_by_text(page_def.identifier).first).to_be_visible(timeout=20_000)

        # Sidebar navigation is present.
        expect(self.page.locator("nav").first).to_be_visible()

        # Spot check: pages expected to have a data table render one.
        if page_def.has_table:
            expect(self.page.locator("table").first).to_be_visible(timeout=20_000)


# --------------------------------------------------------------------------- sidebar navigation
class TestPostLoginPagesSidebarNavigation:
    def test_navigating_via_sidebar_links_opens_the_correct_pages(self, page: Page, base_url: str):
        """@smoke"""
        login(page)
        dashboard = DashboardPage(page)

        # A representative spread across the sidebar groups.
        via_nav_names = {"Smart Scheduling", "Claims", "Voice Agent", "Growth Console", "Settings"}
        via_nav = [d for d in SIDEBAR_PAGES if d.name in via_nav_names]

        for page_def in via_nav:
            dashboard.navigate_to_section(page_def.nav_text)
            expect(page).to_have_url(route_regex(page_def.route), timeout=20_000)
            expect(page.get_by_text(page_def.identifier).first).to_be_visible(timeout=20_000)

    def test_session_persists_across_a_page_reload(self, page: Page, base_url: str):
        """@smoke"""
        login(page)
        page.goto("/patients")
        expect(page).to_have_url(re.compile(r"/patients"), timeout=20_000)
        page.reload()
        page.wait_for_load_state("domcontentloaded")
        expect(page).not_to_have_url(re.compile(r"/login"), timeout=20_000)


# --------------------------------------------------------------------------- auth guard
class TestPostLoginPagesAuthGuard:
    # Exclude the SPA landing route; assert on the true protected sidebar pages.
    protected_pages = [d for d in SIDEBAR_PAGES if d.route != "/ai-cockpit"]

    @pytest.mark.parametrize("page_def", protected_pages, ids=lambda d: d.name)
    def test_page_redirects_to_login_when_unauthenticated(self, page: Page, base_url: str, page_def: SidebarPageDef):
        page.goto(page_def.route)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

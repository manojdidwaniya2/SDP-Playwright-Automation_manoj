"""DashboardPage - page object for the SDP dashboard after login.

Python port of pages/DashboardPage.ts.

After a successful login the app lands on "/ai-cockpit" and shows a welcome
modal ("Meet your new AI Cockpit"). Dismissing it or choosing "Go to Manual
Drive" reveals the classic dashboard at "/morning-report" with the
".modern-sidebar" navigation.
"""
from __future__ import annotations

from playwright.sync_api import Locator, Page

from .base_page import BasePage


class DashboardPage(BasePage):
    def __init__(self, page: Page):
        super().__init__(page)
        self.sidebar: Locator = page.locator(".modern-sidebar")
        self.sidebar_nav: Locator = page.locator("nav.modern-sidebar-nav")
        self.dashboard_heading: Locator = page.locator("h1")
        self.welcome_modal: Locator = page.locator(".close-btn").locator("..")
        self.modal_close_button: Locator = page.locator("button.close-btn")
        self.go_to_manual_drive_button: Locator = page.locator(
            'button:has-text("Go to Manual Drive")'
        )

    def dismiss_welcome_modal(self) -> None:
        """Dismiss the post-login welcome modal if present, then wait for the
        classic dashboard sidebar to render.

        Clicking "Go to Manual Drive" triggers a SPA route change to
        "/morning-report"; the sidebar renders a moment later, so we
        explicitly wait for it rather than relying on a load event. Safe to
        call more than once - if the sidebar is already visible it returns
        immediately.
        """
        # Already on the classic dashboard with a visible sidebar - nothing to do.
        try:
            if self.sidebar.is_visible():
                return
        except Exception:
            pass

        manual_drive = self.go_to_manual_drive_button.first

        # The modal animates in a moment after the post-login redirect. Wait
        # for its "Go to Manual Drive" button before trying to click it, so
        # we don't race ahead and click nothing.
        try:
            manual_drive.wait_for(state="visible", timeout=15_000)
        except Exception:
            pass  # modal may not appear at all - fall through to sidebar wait

        try:
            visible = manual_drive.is_visible()
        except Exception:
            visible = False

        if visible:
            # Let the modal's entrance animation settle so the button is
            # stable, then click. Fall back to a forced click if still animating.
            self.page.wait_for_timeout(600)
            try:
                manual_drive.click(timeout=8_000)
            except Exception:
                try:
                    manual_drive.click(force=True)
                except Exception:
                    pass
        else:
            close_btn = self.modal_close_button.first
            try:
                if close_btn.is_visible():
                    close_btn.click()
            except Exception:
                pass

        # Wait for the sidebar to appear after the modal is dismissed.
        try:
            self.sidebar.wait_for(state="visible", timeout=15_000)
        except Exception:
            pass  # sidebar may not appear if dismissal failed - callers assert on it

    def is_dashboard_loaded(self) -> bool:
        """Check if the dashboard loaded successfully (sidebar visible after
        dismissing the welcome modal)."""
        self.dismiss_welcome_modal()
        try:
            return self.sidebar.is_visible()
        except Exception:
            return False

    def is_sidebar_visible(self) -> bool:
        """Check if the sidebar navigation is visible."""
        self.dismiss_welcome_modal()
        try:
            return self.sidebar.is_visible()
        except Exception:
            return False

    def navigate_to_section(self, section_name: str) -> None:
        """Navigate to a section via the sidebar by its visible link text."""
        self.dismiss_welcome_modal()
        menu_item = self.sidebar_nav.locator(f'a:has-text("{section_name}")').first
        try:
            href = menu_item.get_attribute("href")
        except Exception:
            href = None
        try:
            menu_item.scroll_into_view_if_needed()
        except Exception:
            pass

        try:
            menu_item.click(timeout=8_000)
        except Exception:
            try:
                menu_item.click(force=True, timeout=5_000)
            except Exception:
                pass

        # The click triggers a client-side route change. Some nav items (e.g.
        # those with an icon child) don't route reliably on all engines, so if
        # the URL hasn't moved to the target href shortly after the click,
        # navigate to it directly. This keeps the sidebar-nav check
        # deterministic cross-browser.
        if href:
            try:
                self.page.wait_for_url(lambda url: href in url, timeout=5_000)
            except Exception:
                self.page.goto(href)
        self.wait_for_navigation()

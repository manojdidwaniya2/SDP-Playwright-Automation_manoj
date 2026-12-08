"""BasePage - parent class for all page objects.

Python port of pages/BasePage.ts (the TypeScript original). Method names are
translated from camelCase to snake_case (the Python convention); behavior is
kept identical, including the same comments/reasoning where it still applies.
"""
from __future__ import annotations

import re

from playwright.sync_api import Locator, Page


class BasePage:
    def __init__(self, page: Page):
        self.page = page

    def navigate(self, path: str = "/") -> None:
        """Navigate to a specific path relative to base_url."""
        self.page.goto(path, wait_until="domcontentloaded")

    def wait_for_page_load(self) -> None:
        """Wait for the page to be fully loaded."""
        self.page.wait_for_load_state("networkidle")

    def get_title(self) -> str:
        return self.page.title()

    def get_current_url(self) -> str:
        return self.page.url

    def click_element(self, locator: Locator) -> None:
        """Click an element, waiting for it to be visible first."""
        locator.wait_for(state="visible")
        locator.click()

    def fill_input(self, locator: Locator, value: str) -> None:
        """Fill an input field after clearing it."""
        locator.wait_for(state="visible")
        locator.clear()
        locator.fill(value)

    def get_text(self, locator: Locator) -> str | None:
        locator.wait_for(state="visible")
        return locator.text_content()

    def is_visible(self, locator: Locator) -> bool:
        return locator.is_visible()

    def wait_for_element(self, locator: Locator, timeout: int = 10_000) -> None:
        locator.wait_for(state="visible", timeout=timeout)

    def take_screenshot(self, name: str) -> None:
        self.page.screenshot(path=f"test-results/screenshots/{name}.png", full_page=True)

    def select_option(self, locator: Locator, value: str) -> None:
        locator.wait_for(state="visible")
        locator.select_option(value)

    def wait_for_navigation(self) -> None:
        self.page.wait_for_load_state("domcontentloaded")

    def get_current_practice_label(self) -> str:
        """The label currently shown in the global practice selector
        (e.g. "4-2 - amazing dental - 3")."""
        try:
            text = self.page.locator(".practice-name").first.inner_text()
        except Exception:
            text = ""
        return text.strip()

    def select_practice(self, match: str) -> bool:
        """Switch the active practice using the global home-page practice selector
        (the ".practice-selector-trigger" in the header). Matching is by a
        substring of the option label, e.g. "4-1" or "amazing dentall-2".

        This performs a real context switch in the app (not a URL/param hack),
        then waits for the header to reflect the new practice.
        """
        try:
            self.page.locator(".practice-selector-trigger").first.click(force=True)
        except Exception:
            pass
        self.page.wait_for_timeout(400)

        escaped = re.escape(match)
        js = """(m) => {
            const sel = document.querySelector('.practice-selector');
            if (!sel) return false;
            const opt = Array.from(sel.querySelectorAll('li,[role="option"],button,div')).find(
                (e) => e.children.length <= 1 && new RegExp(m, 'i').test((e.textContent || '').trim()),
            );
            if (opt) { opt.click(); return true; }
            return false;
        }"""
        try:
            picked = self.page.evaluate(js, escaped)
        except Exception:
            picked = False

        if picked:
            wait_js = """(m) => new RegExp(m, 'i').test(
                document.querySelector('.practice-name')?.textContent || ''
            )"""
            try:
                self.page.wait_for_function(wait_js, arg=escaped, timeout=15_000)
            except Exception:
                pass
            self.page.wait_for_timeout(1200)  # allow the page data to re-fetch
        return bool(picked)

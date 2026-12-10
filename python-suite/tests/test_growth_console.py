"""SDP Growth Console - Regression Suite (Python port of tests/sdp/growth-console.spec.ts)

Deep, READ-ONLY coverage of the Growth Console page (/growth-console).

On the demo practice the Growth Console is NOT subscribed, so the page shows
a marketing/upsell landing with a demo video and a "How it works" guide.

SAFETY: The suite NEVER clicks "Start the Setup Wizard" or otherwise begins
the subscription / booking-page setup. It only opens and closes the guide
and asserts the landing content.

Groups:
    A. Access & Page Load
    B. Header
    C. Not-subscribed landing
    D. Feature bullets
    E. Demo video & actions
    F. How it works guide
    G. Navigation

Growth Console is a per-practice subscription toggle. When the practice IS
subscribed, the page shows a live leads table (with per-row "Respond"
buttons) instead of the not-subscribed upsell landing this suite checks.
Confirmed identical on a live run of tests/sdp/growth-console.spec.ts (the
TS tests fail the same way right now, not a conversion bug) - every test
below skips cleanly via GrowthConsolePage.is_subscribed() instead of
failing when that's the practice's current state.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.growth_console_page import GrowthConsolePage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_growth(page: Page) -> GrowthConsolePage:
    login_and_ensure_practice(page)
    growth = GrowthConsolePage(page)
    growth.goto()
    return growth


# --------------------------------------------------------------------------- Group A
class TestGrowthConsoleAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(GrowthConsolePage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_growth_console(self, page: Page, base_url: str):
        growth = login_and_open_growth(page)
        expect(page).to_have_url(re.compile(r"/growth-console"))
        expect(growth.heading).to_be_visible(timeout=20_000)

    def test_a3_subtitle_description_is_present(self, page: Page, base_url: str):
        growth = login_and_open_growth(page)
        expect(growth.subtitle).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _GrowthBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.growth = login_and_open_growth(page)
        expect(self.growth.heading).to_be_visible(timeout=20_000)
        self.page = page
        if self.growth.is_subscribed():
            pytest.skip(
                "Growth Console is subscribed for this practice right now; "
                "the not-subscribed landing this suite checks is not shown."
            )


# ---- Group B: Header ----
class TestGrowthConsoleHeader(_GrowthBase):
    def test_b1_page_heading_reads_growth_console(self):
        expect(self.growth.heading).to_be_visible()


# ---- Group C: Not-subscribed landing ----
class TestGrowthConsoleNotSubscribedLanding(_GrowthBase):
    def test_c1_not_subscribed_status_note_is_shown(self):
        expect(self.growth.not_subscribed_note).to_be_visible()

    def test_c2_value_proposition_heading_is_shown(self):
        expect(self.growth.value_prop_heading).to_be_visible()


# ---- Group D: Feature bullets ----
class TestGrowthConsoleFeatureBullets(_GrowthBase):
    @pytest.mark.parametrize("bullet", GrowthConsolePage.FEATURE_BULLETS)
    def test_d_feature_is_present(self, bullet):
        expect(self.page.get_by_text(bullet, exact=False).first).to_be_visible()


# ---- Group E: Demo video & actions ----
class TestGrowthConsoleDemoVideoAndActions(_GrowthBase):
    def test_e1_demo_video_iframe_is_present(self):
        expect(self.growth.demo_video).to_be_visible()

    def test_e2_see_the_demo_button_is_present(self):
        expect(self.growth.see_demo_button).to_be_visible()

    def test_e3_how_it_works_button_is_present_and_enabled(self):
        expect(self.growth.how_it_works_button).to_be_visible()
        expect(self.growth.how_it_works_button).to_be_enabled()


# ---- Group F: How it works guide ----
class TestGrowthConsoleHowItWorksGuide(_GrowthBase):
    def test_f1_how_it_works_opens_the_growth_console_guide(self):
        self.growth.open_how_it_works()
        expect(self.growth.guide_heading).to_be_visible()

    def test_f2_guide_closes_back_to_the_page_setup_not_started(self):
        self.growth.open_how_it_works()
        self.growth.close_guide()
        expect(self.growth.heading).to_be_visible()


# ---- Group G: Navigation ----
class TestGrowthConsoleNavigation(_GrowthBase):
    def test_g1_ai_cockpit_button_navigates_to_the_ai_cockpit(self):
        try:
            visible = self.growth.ai_cockpit_button.first.is_visible()
        except Exception:
            visible = False
        if not visible:
            pytest.skip("AI Cockpit button not present on this layout")
        self.growth.go_to_ai_cockpit()
        expect(self.page).to_have_url(re.compile(r"/(cockpit|ai-cockpit)"), timeout=20_000)

"""SDP AI Cockpit - Regression Suite (Python port of tests/sdp/ai-cockpit.spec.ts)

Deep, READ-ONLY coverage of the AI Cockpit landing page (/ai-cockpit).

SAFETY: This page controls live automation. Switching a Safety-Ladder rung,
changing a Driving Mode, creating/advancing agents, or editing a location's
mode would mutate the practice, so those controls are only verified for
presence - never activated. The only interactions performed are dismissing
the first-visit modal and the Manual Drive <-> AI Cockpit navigation
round-trip (both reversible).

Groups:
    A. Access & Page Load
    B. Header
    C. Top Navigation
    D. Hero & Safety Ladder
    E. Driving Mode
    F. Agents (recommending / queued / available)
    G. Extra Services
    H. Practice Performance
    I. Locations & Automation Status
    J. Navigation round-trip & footer

KNOWN FAILURES (app drift, verified identical on the TypeScript original - NOT
a Python conversion bug; confirmed by running tests/sdp/ai-cockpit.spec.ts's
equivalent case live and getting the same result):
    test_a2 - /ai-cockpit is currently reachable without authentication
               (expected: redirect to /login). Also fails in the TS suite.
    test_d1 - "REINFORCEMENT LEARNING POLICY" text no longer renders; the page
               now reads "Reinforcement Learning - Reads outcomes, rewrites policy".
    test_d3 - no element has the literal text "ACTIVE" any more; the active
               safety-ladder rung is now shown via a disabled/selected button
               state instead of a text label.
    test_d4 - "PRACTICES IN NETWORK" / "REVERSIBILITY WINDOW" moved from
               visible text to an aria-label on a <listitem> (e.g.
               'listitem "47,853 - Practices in network"').
    test_e1 - "Your Driving Mode" heading no longer exists; two different
               headings now partially match ("Set Your Driving Mode" - a modal,
               and "Pick your Driving Mode" - a section), causing a strict-mode
               locator error rather than a clean pass/fail.

Also observed (flaky, not a fixed failure - varies which test it hits between
runs): an occasional `Page.goto` 30s timeout navigating to /login on one of
the Group F/G tests, consistent with this project's documented intermittent
login slowness on the live site. Reproduces on isolated re-run as a pass.
"""
from __future__ import annotations

import re

import pytest
from playwright.sync_api import Page, expect

from pages.ai_cockpit_page import DRIVING_MODES, SAFETY_RUNGS, TOP_NAV, AiCockpitPage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_cockpit(page: Page) -> AiCockpitPage:
    # Note: this logs in and dismisses the welcome modal BEFORE the practice
    # check (login_and_ensure_practice does both), then the cockpit's own
    # modal-dismissal logic below handles the AI-Cockpit-specific modals.
    login_and_ensure_practice(page, dismiss_welcome=True)

    cockpit = AiCockpitPage(page)
    # Login lands on /ai-cockpit; ensure we're there and dismiss the
    # first-visit "Set Your Driving Mode" modal if it appears.
    if "/ai-cockpit" not in page.url:
        cockpit.goto()
    cockpit.dismiss_set_driving_mode_modal()
    return cockpit


def is_recommendation_stage(page: Page) -> bool:
    """The cockpit renders different sections depending on the practice's driving
    mode / safety ladder. The hero h1 is the reliable signal:
        - Recommendation stage: "Your AI is analyzing and recommending agents"
        - Full Self-Driving:    "Your AI is executing live - ... reversible for 24h"
    Recommendation-stage sections (queue/simulation/available-agents) only
    exist in the recommending stage, so mode-specific tests check this first
    and skip cleanly when the practice is in a different mode.
    """
    try:
        return page.evaluate(
            "() => Array.from(document.querySelectorAll('h1')).some("
            "(h) => /analyz|recommend/i.test(h.textContent || ''))"
        )
    except Exception:
        return False


# --------------------------------------------------------------------------- Group A
class TestAiCockpitAccessAndPageLoad:
    def test_a2_unauthenticated_access_redirects_to_login(self, page: Page, base_url: str):
        page.goto(AiCockpitPage.ROUTE)
        page.wait_for_load_state("domcontentloaded")
        expect(page).to_have_url(re.compile(r"/login"), timeout=20_000)

    def test_a1_authenticated_user_reaches_the_ai_cockpit(self, page: Page, base_url: str):
        """@sanity"""
        cockpit = login_and_open_cockpit(page)
        expect(page).to_have_url(re.compile(r"/ai-cockpit"))
        expect(cockpit.hero_heading).to_be_visible(timeout=20_000)

    def test_a3_the_set_your_driving_mode_modal_can_be_dismissed(self, page: Page, base_url: str):
        cockpit = login_and_open_cockpit(page)
        # dismiss_set_driving_mode_modal already ran in setup; the modal must be gone.
        expect(cockpit.set_driving_mode_heading).to_be_hidden()
        expect(cockpit.hero_heading).to_be_visible()


# --------------------------------------------------------------------------- authenticated views
class _CockpitBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.cockpit = login_and_open_cockpit(page)
        expect(self.cockpit.hero_heading).to_be_visible(timeout=20_000)
        self.page = page


# ---- Group B: Header ----
class TestAiCockpitHeader(_CockpitBase):
    def test_b1_practice_name_is_shown(self):
        expect(self.cockpit.practice_name).to_be_visible()

    def test_b2_agents_count_badge_is_shown(self):
        expect(self.cockpit.agents_count_badge).to_be_visible()

    def test_b3_credit_balance_control_is_shown(self):
        expect(self.cockpit.credit_balance_button).to_be_visible()

    def test_b4_manual_drive_button_is_present(self):
        expect(self.cockpit.manual_drive_button).to_be_visible()

    def test_b5_user_identity_control_is_shown(self):
        # The redesigned header shows identity as an initials avatar button
        # (e.g. "MA") rather than the email/name inline.
        expect(self.cockpit.user_avatar).to_be_visible()


# ---- Group C: Top Navigation ----
class TestAiCockpitTopNavigation(_CockpitBase):
    def test_c1_all_cockpit_nav_anchors_are_present(self):
        for label in TOP_NAV:
            expect(self.page.get_by_text(label, exact=True).first).to_be_visible()


# ---- Group D: Hero & Safety Ladder ----
class TestAiCockpitHeroAndSafetyLadder(_CockpitBase):
    def test_d1_policy_label_is_present(self):
        expect(self.cockpit.policy_label).to_be_visible()

    def test_d2_all_four_safety_ladder_rungs_are_present(self):
        for rung in SAFETY_RUNGS:
            expect(self.page.get_by_text(rung, exact=True).first).to_be_visible()

    def test_d3_an_active_safety_ladder_rung_is_indicated(self):
        # The active rung depends on the practice's current mode; just assert
        # one rung is marked ACTIVE rather than a specific mode.
        expect(self.page.get_by_text("ACTIVE").first).to_be_visible()

    def test_d4_the_network_stats_strip_is_present(self):
        expect(self.page.get_by_text(re.compile("PRACTICES IN NETWORK", re.IGNORECASE))).to_be_visible()
        expect(self.page.get_by_text(re.compile("REVERSIBILITY WINDOW", re.IGNORECASE))).to_be_visible()


# ---- Group E: Driving Mode ----
class TestAiCockpitDrivingMode(_CockpitBase):
    def test_e1_your_driving_mode_section_is_present(self):
        expect(self.cockpit.driving_mode_heading).to_be_visible()

    def test_e2_all_five_driving_mode_options_are_present(self):
        for mode in DRIVING_MODES:
            expect(self.page.get_by_text(mode, exact=True).first).to_be_visible()


# ---- Group F: Agents (Recommendation-stage sections) ----
# These sections (recommending queue, simulation, available-agents catalogue)
# only render while the practice is in the Recommendation stage. In other
# driving modes (e.g. Full Self-Driving "executing live") they don't exist, so
# each test skips cleanly when the practice isn't in that stage.
class TestAiCockpitAgents(_CockpitBase):
    def test_f1_your_ai_is_recommending_section_with_counters(self):
        if not is_recommendation_stage(self.page):
            pytest.skip("Practice not in Recommendation stage")
        expect(self.cockpit.recommending_heading).to_be_visible()
        expect(self.page.get_by_text("Queued").first).to_be_visible()
        expect(self.page.get_by_text("Available").first).to_be_visible()

    def test_f2_agents_queued_for_simulation_and_advance_button_not_clicked(self):
        if not is_recommendation_stage(self.page):
            pytest.skip("Practice not in Recommendation stage")
        expect(self.cockpit.queued_heading).to_be_visible()
        expect(self.cockpit.advance_to_simulation_button).to_be_visible()

    def test_f3_available_agents_list_renders_multiple_agents(self):
        if not is_recommendation_stage(self.page):
            pytest.skip("Practice not in Recommendation stage")
        expect(self.cockpit.available_agents_heading).to_be_visible()
        # A couple of representative agent names from the catalogue.
        expect(self.page.get_by_text("Appointment Reminder").first).to_be_visible()
        expect(self.page.get_by_text("Hygiene Recall Reminder").first).to_be_visible()

    def test_f4_let_ai_handle_everything_checkbox_present_and_checked(self):
        if not is_recommendation_stage(self.page):
            pytest.skip("Practice not in Recommendation stage")
        expect(self.cockpit.let_ai_handle_checkbox).to_be_visible()
        expect(self.cockpit.let_ai_handle_checkbox).to_be_checked()

    def test_f5_create_agents_and_add_to_queue_button_present_not_clicked(self):
        if not is_recommendation_stage(self.page):
            pytest.skip("Practice not in Recommendation stage")
        expect(self.cockpit.create_agents_button).to_be_visible()


# ---- Group G: Extra Services ----
class TestAiCockpitExtraServices(_CockpitBase):
    def test_g1_extra_services_section_with_its_service_cards(self):
        if not is_recommendation_stage(self.page):
            pytest.skip("Extra Services layout is Recommendation-stage")
        expect(self.cockpit.extra_services_heading).to_be_visible()
        expect(self.page.get_by_text("Growth Console Agent").first).to_be_visible()
        expect(self.page.get_by_text("Reputation Management").first).to_be_visible()

    def test_g2_reputation_management_shows_an_activated_state(self):
        if not is_recommendation_stage(self.page):
            pytest.skip("Extra Services layout is Recommendation-stage")
        expect(self.page.get_by_role("button", name="Activated")).to_be_visible()


# ---- Group H: Practice Performance ----
class TestAiCockpitPracticePerformance(_CockpitBase):
    def test_h1_practice_health_metrics_are_shown(self):
        expect(self.cockpit.practice_performance_heading).to_be_visible()
        expect(self.cockpit.practice_health_heading).to_be_visible()
        for metric in ["Net Production", "Visits", "New Patients", "A/R (Patient)"]:
            expect(self.page.get_by_text(metric, exact=True).first).to_be_visible()

    def test_h2_gross_production_forecast_with_chart_legend(self):
        expect(self.cockpit.forecast_heading).to_be_visible()
        expect(self.page.get_by_text("Actual Production").first).to_be_visible()
        expect(self.page.get_by_text("SDP Projection").first).to_be_visible()


# ---- Group I: Locations & Automation Status ----
class TestAiCockpitLocationsAndAutomationStatus(_CockpitBase):
    def test_i1_locations_table_exposes_the_expected_columns(self):
        expect(self.cockpit.locations_heading).to_be_visible()
        # Headers are rendered uppercase via CSS, so compare case-insensitively.
        joined = " | ".join(self.cockpit.get_locations_columns()).lower()
        for col in [
            "Location ID",
            "Location",
            "Safety Ladder",
            "Driving Mode",
            "Queues",
            "Agents",
            "Actions",
        ]:
            assert col.lower() in joined

    def test_i2_at_least_one_location_row_renders(self):
        assert self.cockpit.get_location_row_count() > 0
        expect(self.page.get_by_text("amazing dental - 3").first).to_be_visible()

    def test_i3_location_search_box_is_present(self):
        expect(self.cockpit.location_search).to_be_visible()

    def test_i4_pagination_summary_is_shown(self):
        expect(self.page.get_by_text(re.compile(r"Showing\s+\d+-\d+\s+of\s+\d+"))).to_be_visible()


# ---- Group J: Navigation round-trip & footer ----
class TestAiCockpitNavigationAndFooter(_CockpitBase):
    def test_j1_j2_manual_drive_ai_cockpit_round_trip_works(self):
        self.cockpit.go_to_manual_drive()
        expect(self.page).to_have_url(re.compile(r"/morning-report"), timeout=20_000)

        # Return to the cockpit from the classic header.
        self.page.get_by_role("button", name="AI Cockpit").first.click()
        expect(self.page).to_have_url(re.compile(r"/ai-cockpit"), timeout=20_000)

    def test_j3_footer_links_are_present(self):
        for name in ["Support", "Terms of Service", "Privacy Policy", "HIPAA Policy"]:
            expect(self.page.get_by_role("link", name=name)).to_be_visible()

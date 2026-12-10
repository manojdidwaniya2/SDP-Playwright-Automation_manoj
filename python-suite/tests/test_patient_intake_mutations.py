"""SDP Patient Intake - Data-Mutating Regression Suite
(Python port of tests/sdp/patient-intake-mutations.spec.ts)

Covers create / edit / delete / configure flows in the Patient Intake
module at /intake-form-controller.

ENVIRONMENT: These tests create and then delete their own form templates,
so they must run against a DEMO / test practice (they are safe there
because they self-clean). Do NOT point these at a real production
practice.

Exceptions kept read-only even here:
    - "Configure Codes" (procedure-code mapping) is account-wide / shared
      across every practice, so we only open and close it.
    - "Run Agent" / "Select Template" need appointment data that isn't
      present, so we assert their disabled/empty-state only.

Groups:
    J. Create Template - flow & validation
    K. Template lifecycle (create -> verify -> delete)
    L. Row actions menu
    M. Configure Codes (read-only)
    N. Agent actions with no appointment data
"""
from __future__ import annotations

import re
from datetime import datetime, timezone

import pytest
from playwright.sync_api import Page, expect

from pages.patient_intake_page import PatientIntakePage
from pages.test_helpers import login_and_ensure_practice


def unique_name(prefix: str = "QA Auto Form") -> str:
    """Unique template name per run so parallel/retried runs don't collide."""
    stamp = datetime.now(timezone.utc).isoformat().replace(":", "-").replace(".", "-")
    return f"{prefix} {stamp}"


def login_and_open_intake(page: Page) -> PatientIntakePage:
    login_and_ensure_practice(page)
    intake = PatientIntakePage(page)
    intake.goto()
    expect(intake.heading).to_be_visible(timeout=30_000)
    return intake


class _IntakeMutationsBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.intake = login_and_open_intake(page)
        self.page = page


# ---- Group J: Create Template flow ----
class TestPatientIntakeCreateTemplateFlow(_IntakeMutationsBase):
    @pytest.fixture(autouse=True)
    def _open_template_library(self, _setup):
        self.intake.open_tab("Template Library")

    def test_j1_new_template_opens_the_create_panel(self):
        self.intake.open_create_template_panel()
        expect(self.intake.create_template_heading).to_be_visible()
        expect(self.intake.use_default_forms_button).to_be_visible()
        expect(self.intake.build_my_own_button).to_be_visible()

    def test_j2_build_my_own_opens_the_create_new_form_modal(self):
        self.intake.open_create_template_panel()
        self.intake.open_build_my_own_form()
        expect(self.intake.create_form_heading).to_be_visible()
        expect(self.intake.form_name_input).to_be_visible()
        expect(self.intake.start_from_scratch_radio).to_be_visible()
        expect(self.intake.upload_pdf_radio).to_be_visible()

    def test_j3_continue_is_disabled_until_a_form_name_is_entered(self):
        self.intake.open_create_template_panel()
        self.intake.open_build_my_own_form()
        # Empty name -> Continue disabled.
        expect(self.intake.create_form_continue_button).to_be_disabled()
        # After typing a name -> Continue enabled.
        self.intake.set_form_name(unique_name())
        expect(self.intake.create_form_continue_button).to_be_enabled()

    def test_j4_cancelling_the_create_new_form_modal_creates_nothing(self):
        self.intake.open_create_template_panel()
        self.intake.open_build_my_own_form()
        name = unique_name()
        self.intake.set_form_name(name)
        # Cancel out instead of continuing.
        self.page.get_by_role("button", name="Cancel").first.click()
        self.page.wait_for_timeout(600)
        assert not self.intake.has_template(name)

    def test_j5_builder_exposes_the_field_palette_and_footer_actions(self):
        self.intake.open_create_template_panel()
        self.intake.open_build_my_own_form()
        self.intake.set_form_name(unique_name())
        self.intake.continue_to_builder()

        expect(self.intake.add_field_heading).to_be_visible()
        expect(self.intake.builder_save_draft_button).to_be_visible()
        expect(self.intake.builder_publish_button).to_be_visible()

        # A representative set of field types should be offered.
        for field_type in ["Text", "Checkbox", "Radio", "Dropdown", "Signature"]:
            expect(
                self.page.get_by_role(
                    "button", name=re.compile(field_type, re.IGNORECASE)
                ).first
            ).to_be_visible()
        # Leave without saving so nothing is created.
        self.intake.builder_cancel_button.first.click()


# ---- Group K: Template lifecycle ----
class TestPatientIntakeTemplateLifecycle(_IntakeMutationsBase):
    def test_k1_create_a_draft_template_verify_it_appears_then_delete_it(self):
        name = unique_name("QA Lifecycle")

        # Create (leaves the view filtered to Draft with the new row visible).
        self.intake.create_draft_template(name)
        expect(self.intake.template_row(name).first).to_be_visible()

        # Cleanup (delete) and verify it's gone.
        self.intake.delete_template(name)
        self.intake.filter_by_status("Draft")
        expect(self.intake.template_row(name)).to_have_count(0)
        self.intake.filter_by_status("All")


# ---- Group L: Row actions menu ----
class TestPatientIntakeRowActionsMenu(_IntakeMutationsBase):
    def test_l1_row_menu_of_a_created_draft_offers_preview_edit_publish_delete(self):
        name = unique_name("QA Menu")
        # create_draft_template leaves the view filtered to Draft with the row up.
        self.intake.create_draft_template(name)

        self.intake.open_row_menu(name)
        expect(self.page.get_by_role("button", name="Preview")).to_be_visible()
        expect(self.page.get_by_role("button", name="Edit")).to_be_visible()
        expect(self.page.get_by_role("button", name="Publish", exact=True)).to_be_visible()
        expect(self.page.get_by_role("button", name="Delete")).to_be_visible()

        # Cleanup (delete_template re-opens the row menu, closing this one).
        self.intake.delete_template(name)
        self.intake.filter_by_status("All")

    def test_l2_the_default_new_patient_form_is_flagged_as_protected(self):
        self.intake.open_tab("Template Library")
        new_patient_row = self.intake.template_row("New Patient").first
        expect(new_patient_row).to_be_visible()
        # The row carries a protection note (rendered as a title/aria
        # attribute) explaining it can be edited/renamed but not deleted.
        note = "This is the New Patient form. It can be edited or renamed, but not deleted."
        protection_note = self.page.locator(f'[title="{note}"], [aria-label="{note}"]')
        expect(protection_note.first).to_be_attached()


# ---- Group M: Configure Codes (read-only) ----
class TestPatientIntakeConfigureCodes(_IntakeMutationsBase):
    def test_m1_configure_codes_dialog_opens_and_closes(self):
        self.intake.open_tab("Template Library")
        self.intake.open_configure_codes()
        expect(self.intake.procedure_code_heading).to_be_visible()
        self.intake.close_configure_codes()
        expect(self.intake.procedure_code_heading).to_be_hidden()


# ---- Group N: Agent actions with no appointment data ----
class TestPatientIntakeAgentActionsWithNoData(_IntakeMutationsBase):
    def test_n1_smart_agent_run_agent_is_disabled_with_no_appointments(self):
        self.intake.open_tab("Smart Agent")
        expect(self.intake.run_agent_button).to_be_disabled()
        # Empty-state messaging is shown when there are no appointments.
        expect(self.page.get_by_text("No appointments found.")).to_be_visible()

    def test_n2_custom_agent_select_template_is_disabled_with_no_selection(self):
        self.intake.open_tab("Custom Agent")
        expect(self.intake.select_template_button).to_be_disabled()

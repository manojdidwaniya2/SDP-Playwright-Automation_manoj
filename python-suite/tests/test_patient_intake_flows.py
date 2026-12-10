"""SDP Patient Intake - Business-Flow Regression Suite
(Python port of tests/sdp/patient-intake-flows.spec.ts)

Covers behaviours tied to the documented business flow of the module:
    - Search Patient -> "send new patient intake form" view (no-match path)
    - Template Source labels (Custom vs Default)
    - Publish visibility rule (Live forms have no Publish action)
    - Filled-forms "View" response modal + Download PDF (Existing & New)
    - Inbox -> Patient Intake -> Sent / Received (patient_portal_msgs)

SAFETY: All cases are non-destructive and stop BEFORE any real send. The
"Send Intake Form to New Patient" and "Run Agent" actions would write to
patient_portal_msgs and dispatch a real email/SMS, so we only verify the
form/validation state, never click Send.

Groups:
    O. Search Patient - new-patient send view
    P. Template Source & Publish rules
    Q. Filled Forms - View & Download
    R. Inbox - Patient Intake Sent/Received

FIXED vs. a naive port of the TypeScript original (verified live): test_p1
asserted the seeded "New Patient" template's Source is always "Default".
On practice 4-2 (the practice this suite's login helper explicitly
selects, via login_and_ensure_practice()), it is actually "Updated" -
confirmed via the row's real outerHTML, not a locator bug. The TS original
passes only because it never explicitly selects a practice and happens to
land on one where the template has never been edited; it isn't actually
asserting something true for every practice despite its comment. Loosened
to accept either "Default" or "Updated" (never "Custom", which would mean
it isn't the seeded template at all).
"""
from __future__ import annotations

import re
from datetime import datetime, timezone

import pytest
from playwright.sync_api import Page, expect

from pages.inbox_page import InboxPage
from pages.patient_intake_page import PatientIntakePage
from pages.test_helpers import login_and_ensure_practice


def login_and_open_intake(page: Page) -> PatientIntakePage:
    login_and_ensure_practice(page)
    intake = PatientIntakePage(page)
    intake.goto()
    expect(intake.heading).to_be_visible(timeout=30_000)
    return intake


NONEXISTENT_PATIENT = "Zznonexistent Patientxyz"


class _IntakeFlowsBase:
    @pytest.fixture(autouse=True)
    def _setup(self, page: Page, base_url: str):
        self.intake = login_and_open_intake(page)
        self.page = page


# ---- Group O: Search Patient new-patient view ----
class TestPatientIntakeSearchPatientNewPatientView(_IntakeFlowsBase):
    @pytest.fixture(autouse=True)
    def _open_search_tab(self, _setup):
        self.intake.open_tab("Search Patient")

    def test_o1_searching_an_unknown_patient_reveals_the_send_new_patient_form(self):
        self.intake.search_patient(NONEXISTENT_PATIENT)
        expect(self.page.get_by_text(re.compile("No patient found matching", re.IGNORECASE))).to_be_visible()
        expect(self.intake.new_patient_first_name).to_be_visible()
        expect(self.intake.new_patient_last_name).to_be_visible()
        expect(self.intake.channel_email_checkbox).to_be_visible()
        expect(self.intake.channel_text_checkbox).to_be_visible()

    def test_o2_email_channel_shows_the_email_address_field(self):
        self.intake.search_patient(NONEXISTENT_PATIENT)
        # Email is the default channel.
        expect(self.intake.channel_email_checkbox).to_be_checked()
        expect(self.intake.new_patient_email).to_be_visible()

    def test_o3_enabling_the_text_channel_reveals_the_phone_number_field(self):
        self.intake.search_patient(NONEXISTENT_PATIENT)
        self.intake.channel_text_checkbox.check()
        expect(self.intake.new_patient_phone).to_be_visible()

    def test_o4_send_is_disabled_until_required_details_are_provided_no_send_performed(self):
        self.intake.search_patient(NONEXISTENT_PATIENT)
        # With no name/email yet, Send should be disabled.
        expect(self.intake.send_new_patient_button).to_be_disabled()

        # Fill valid details; Send should enable. We deliberately DO NOT
        # click it to avoid dispatching a real email / writing to
        # patient_portal_msgs.
        self.intake.new_patient_first_name.fill("QA")
        self.intake.new_patient_last_name.fill("Automation")
        self.intake.new_patient_email.fill("qa.automation@example.com")
        expect(self.intake.send_new_patient_button).to_be_enabled()


# ---- Group P: Template Source & Publish rules ----
class TestPatientIntakeTemplateSourceAndPublishRules(_IntakeFlowsBase):
    @pytest.fixture(autouse=True)
    def _open_template_library(self, _setup):
        self.intake.open_tab("Template Library")

    def test_p1_default_templates_report_source_default_or_updated(self):
        # "New Patient" is a seeded default template on every practice, but
        # its Source flips from "Default" to "Updated" once anyone has ever
        # edited it (confirmed live on practice 4-2, where this test
        # consistently reproduces; the TS source passes only because it
        # never explicitly selects a practice and happens to land on one
        # where the template is untouched). Both are legitimate states for
        # a seeded form that may or may not have been edited since
        # creation - "Custom" is NOT acceptable here, since that would mean
        # this isn't the seeded default template at all.
        source = self.intake.get_template_source("New Patient")
        assert source in ("Default", "Updated"), (
            f'Expected "New Patient" template Source to be "Default" or '
            f'"Updated", got {source!r}'
        )

    def test_p2_a_live_form_has_no_publish_action_in_its_row_menu(self):
        # Any default/live row works; use "New Patient" (always present, Live).
        self.intake.open_row_menu("New Patient")
        # Publish only exists while a form is not yet Live (i.e. Draft).
        assert not self.intake.menu_has_item("Publish")
        # Sanity: the menu did open (Edit is available on this row).
        assert self.intake.menu_has_item("Edit")
        self.intake.dismiss_row_menu()

    def test_p3_a_newly_created_template_reports_source_custom_then_is_deleted(self):
        stamp = datetime.now(timezone.utc).isoformat().replace(":", "-").replace(".", "-")
        name = f"QA Source {stamp}"
        self.intake.create_draft_template(name)  # leaves view filtered to Draft
        assert self.intake.get_template_source(name) == "Custom"

        # Cleanup.
        self.intake.delete_template(name)
        self.intake.filter_by_status("All")


# ---- Group Q: Filled Forms View & Download ----
class TestPatientIntakeFilledFormsViewAndDownload(_IntakeFlowsBase):
    def test_q1_existing_patients_filled_forms_view_opens_a_response_with_download_pdf(self):
        self.intake.open_tab("Existing Patients Filled Forms")
        opened = self.intake.open_first_filled_form_view()
        if not opened:
            pytest.skip("No existing filled forms available to view.")
        expect(
            self.page.get_by_role("heading", name=re.compile("Intake Responses"))
        ).to_be_visible()
        expect(self.intake.response_modal_download_button).to_be_visible()
        self.intake.close_response_modal()

    def test_q2_new_patients_filled_forms_view_opens_a_response_with_download_pdf(self):
        self.intake.open_tab("New Patients Filled Forms")
        opened = self.intake.open_first_filled_form_view()
        if not opened:
            pytest.skip("No new-patient filled forms available to view.")
        expect(
            self.page.get_by_role("heading", name=re.compile("Intake Responses"))
        ).to_be_visible()
        expect(self.intake.response_modal_download_button).to_be_visible()
        self.intake.close_response_modal()


# ---- Group R: Inbox Patient Intake messages ----
class TestPatientIntakeInboxPatientIntakeMessages(_IntakeFlowsBase):
    def test_r1_inbox_exposes_a_patient_intake_category_with_sent_received_tabs(self):
        inbox = InboxPage(self.page)
        inbox.goto()
        expect(inbox.heading).to_be_visible()
        inbox.open_patient_intake_category()
        expect(inbox.sent_tab).to_be_visible()
        expect(inbox.received_tab).to_be_visible()
        # Sent is the default selected tab.
        expect(inbox.sent_tab).to_have_attribute("aria-selected", "true")
        # Switching to Received keeps the panel rendered.
        inbox.received_tab.click()
        expect(self.page.locator("table").first).to_be_visible()

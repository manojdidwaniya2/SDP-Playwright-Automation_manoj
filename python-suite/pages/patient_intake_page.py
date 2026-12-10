"""PatientIntakePage - page object for the SDP "Patient Intake" module.

Python port of pages/PatientIntakePage.ts.

Route: /intake-form-controller (reachable from the sidebar under
"Communication" -> "Patient Intake").

The page is a single controller screen with:
 - a header ("Patient Intake" + "How to Use" button + description)
 - three stat cards (Packets Sent / Packets Filled / Fill Rate)
 - six tab buttons that swap the panel below them
 - per-tab panels (appointment tables, filled-form tables, search,
   template library)

Two flavours of interaction are modelled:
 - READ-ONLY: navigation, tab switching, element presence, filters, search,
   pagination, and informational modals (used by test_patient_intake.py).
 - MUTATING (safe on a demo practice only): creating a form template via the
   builder and deleting it again as cleanup (used by
   test_patient_intake_mutations.py). These helpers are self-cleaning so
   they never leave test artifacts behind.

The "Configure Codes" (procedure-code mapping) dialog is treated as
read-only even here, because those categories are shared across every
practice in the customer account. The Search Patient "send new patient"
flow and the filled-forms "View"/Download modal belong to
patient-intake-flows.spec.ts / patient-intake-db.spec.ts (ported
separately as needed).
"""
from __future__ import annotations

import re
from typing import Literal

from playwright.sync_api import Locator, Page

from .base_page import BasePage

TabName = Literal[
    "Smart Agent",
    "Custom Agent",
    "Search Patient",
    "Existing Patients Filled Forms",
    "New Patients Filled Forms",
    "Template Library",
]


class PatientIntakePage(BasePage):
    ROUTE = "/intake-form-controller"

    def __init__(self, page: Page):
        super().__init__(page)

        # Header
        self.heading: Locator = page.get_by_role("heading", name="Patient Intake", level=1)
        self.how_to_use_button: Locator = page.get_by_role("button", name="How to Use")
        self.description: Locator = page.get_by_text("Streamline patient onboarding")

        # Stat cards
        self.packets_sent_card: Locator = page.get_by_text("Packets Sent to Patient")
        self.packets_filled_card: Locator = page.get_by_text("Packets Filled by Patient")
        self.fill_rate_card: Locator = page.get_by_text("Fill Rate", exact=True)

        # Tab buttons
        self.smart_agent_tab: Locator = page.get_by_role("button", name="Smart Agent")
        self.custom_agent_tab: Locator = page.get_by_role("button", name="Custom Agent")
        self.search_patient_tab: Locator = page.get_by_role(
            "button", name="Search Patient", exact=True
        )
        self.existing_filled_forms_tab: Locator = page.get_by_role(
            "button", name="Existing Patients Filled Forms"
        )
        self.new_filled_forms_tab: Locator = page.get_by_role(
            "button", name="New Patients Filled Forms"
        )
        self.template_library_tab: Locator = page.get_by_role(
            "button", name="Template Library"
        )

        # Shared / panel elements
        self.run_agent_button: Locator = page.get_by_role("button", name="Run Agent")
        self.select_template_button: Locator = page.get_by_role(
            "button", name="Select Template"
        )
        self.date_picker_button: Locator = page.get_by_role("button", name="Open date picker")
        self.new_template_button: Locator = page.get_by_role(
            "button", name="+ New Template"
        )
        self.configure_codes_button: Locator = page.get_by_role(
            "button", name="Configure Codes"
        )
        # The Template Library status filter is the only <select> in the panel.
        self.status_filter: Locator = page.locator("select").first

        self.how_to_use_heading: Locator = page.get_by_role(
            "heading", name=re.compile(r"Patient Intake \u2014 How to Use")
        )
        self.how_to_use_close_button: Locator = page.get_by_role(
            "button", name="Close", exact=True
        )

        # Create-a-template flow
        self.create_template_heading: Locator = page.get_by_role(
            "heading", name="Create a New Template"
        )
        self.use_default_forms_button: Locator = page.get_by_role(
            "button", name="Use our Default Forms"
        )
        self.build_my_own_button: Locator = page.get_by_role("button", name="Build my own")
        # The Cancel button that belongs to the create panel (there can be
        # others on the page, but the create panel Cancel is the only
        # visible one while that panel is up).
        self.create_panel_cancel_button: Locator = page.get_by_role("button", name="Cancel")

        # "Create New Form" modal
        self.create_form_heading: Locator = page.get_by_role("heading", name="Create New Form")
        self.form_name_input: Locator = page.get_by_role("textbox", name="Form Name")
        self.start_from_scratch_radio: Locator = page.get_by_role(
            "radio", name="Start from scratch"
        )
        self.upload_pdf_radio: Locator = page.get_by_role("radio", name="Upload a PDF form")
        self.create_form_continue_button: Locator = page.get_by_role(
            "button", name="Continue"
        )
        self.create_form_cancel_button: Locator = page.get_by_role("button", name="Cancel")

        # Builder footer + palette
        self.builder_save_draft_button: Locator = page.get_by_role(
            "button", name="Save as Draft"
        )
        self.builder_publish_button: Locator = page.get_by_role(
            "button", name="Publish", exact=True
        )
        self.builder_cancel_button: Locator = page.get_by_role("button", name="Cancel")
        self.add_field_heading: Locator = page.get_by_text(re.compile("Add Field to Page"))

        # Configure Codes dialog
        self.procedure_code_heading: Locator = page.get_by_role(
            "heading", name="Procedure code mapping"
        )
        self.procedure_code_close_button: Locator = page.get_by_role(
            "button", name="Close", exact=True
        )

        # Search Patient - new-patient send view
        self.search_patient_input: Locator = page.get_by_placeholder(
            "Type patient name to search..."
        )
        self.new_patient_first_name: Locator = page.get_by_role(
            "textbox", name="First name"
        )
        self.new_patient_last_name: Locator = page.get_by_role("textbox", name="Last name")
        self.channel_email_checkbox: Locator = page.get_by_role("checkbox", name="Email")
        self.channel_text_checkbox: Locator = page.get_by_role("checkbox", name="Text")
        self.new_patient_email: Locator = page.get_by_placeholder("name@example.com")
        self.new_patient_phone: Locator = page.get_by_placeholder("(555) 123-4567")
        self.send_new_patient_button: Locator = page.get_by_role(
            "button", name="Send Intake Form to New Patient"
        )

        # Filled-forms response ("View") modal
        self.response_modal_download_button: Locator = page.get_by_role(
            "button", name="Download PDF"
        )

    def goto(self) -> None:
        """Navigate directly to the Patient Intake route and wait for the heading."""
        self.navigate(self.ROUTE)
        try:
            self.heading.wait_for(state="visible", timeout=30_000)
        except Exception:
            pass  # caller asserts; may redirect to /login when unauthenticated

    def is_loaded(self) -> bool:
        """True when the Patient Intake page is displayed (heading visible)."""
        try:
            return self.heading.is_visible()
        except Exception:
            return False

    def open_tab(self, tab: TabName) -> None:
        """Click a tab button and give the panel a moment to swap in."""
        exact = tab == "Search Patient"
        self.page.get_by_role("button", name=tab, exact=exact).click()
        # Panels render client-side right after the click.
        self.page.wait_for_timeout(600)

    def is_tab_active(self, tab_name: str) -> bool:
        """Whether a given tab button is currently active. The app marks the
        active tab with an [active] attribute on the button.
        """
        exact = tab_name == "Search Patient"
        btn = self.page.get_by_role("button", name=tab_name, exact=exact)
        try:
            active = btn.get_attribute("active")
        except Exception:
            active = None
        if active is not None:
            return True
        # Fall back to class-based detection if the attribute form changes.
        try:
            cls = btn.get_attribute("class") or ""
        except Exception:
            cls = ""
        return bool(re.search("active", cls, re.IGNORECASE))

    def get_table_headers(self) -> list[str]:
        """Column header text of the currently visible table (first table on page)."""
        headers = self.page.locator("table thead th")
        try:
            headers.first.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass
        return headers.all_inner_texts()

    def open_how_to_use(self) -> None:
        """Open the "How to Use" modal."""
        self.how_to_use_button.click()
        try:
            self.how_to_use_heading.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass

    def close_how_to_use(self) -> None:
        """Close the "How to Use" modal."""
        self.how_to_use_close_button.first.click()
        try:
            self.how_to_use_heading.wait_for(state="hidden", timeout=10_000)
        except Exception:
            pass

    def filter_by_date_range(self, from_date: str, to_date: str | None = None) -> None:
        """Smart Agent: set the "Filter by Dates" range (MM/DD/YYYY) and
        confirm. Opens the picker, types both dates into the From/To boxes,
        presses Confirm.
        """
        to_date = to_date if to_date is not None else from_date
        self.date_picker_button.click()
        dialog_title = self.page.get_by_text("Filter by Dates", exact=True)
        dialog_title.wait_for(state="visible", timeout=10_000)
        boxes = self.page.locator("input").filter(
            has_not=self.page.locator("[type=checkbox]")
        )
        date_boxes = []
        n = boxes.count()
        for i in range(n):
            try:
                v = boxes.nth(i).input_value()
            except Exception:
                v = ""
            if re.match(r"^\d{2}/\d{2}/\d{4}$", v) and boxes.nth(i).is_visible():
                date_boxes.append(boxes.nth(i))
        if len(date_boxes) < 2:
            raise RuntimeError("Date filter From/To boxes not found")
        date_boxes[0].fill(from_date)
        date_boxes[0].press("Tab")
        date_boxes[1].fill(to_date)
        date_boxes[1].press("Tab")
        self.page.get_by_role("button", name="Confirm").click()
        dialog_title.wait_for(state="hidden", timeout=10_000)
        try:
            self.page.wait_for_load_state("networkidle")
        except Exception:
            pass
        self.page.wait_for_timeout(800)

    def filter_by_preset(self, preset: str) -> None:
        """Smart Agent: pick a quick preset in the date filter ("Today",
        "Tomorrow", ...).
        """
        self.date_picker_button.click()
        self.page.get_by_text("Filter by Dates", exact=True).wait_for(
            state="visible", timeout=10_000
        )
        self.page.get_by_text(preset, exact=True).click()
        confirm = self.page.get_by_role("button", name="Confirm")
        try:
            if confirm.is_visible():
                confirm.click()
        except Exception:
            pass
        try:
            self.page.wait_for_load_state("networkidle")
        except Exception:
            pass
        self.page.wait_for_timeout(800)

    def read_appointment_rows(self) -> list[dict[str, str]]:
        """Read the visible appointments table as dicts keyed by column
        header ("Appt Date", "Patient Name", "Email", ...). Rows with fewer
        cells than headers (empty-state messages) are ignored.
        """
        self.page.wait_for_timeout(500)
        js = """() => {
            const table = document.querySelector('table');
            if (!table) return [];
            const heads = Array.from(table.querySelectorAll('thead th')).map((h) => (h.textContent || '').trim());
            return Array.from(table.querySelectorAll('tbody tr'))
                .map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent || '').trim()))
                .filter((cells) => cells.length >= heads.length)
                .map((cells) => Object.fromEntries(heads.map((h, i) => [h, cells[i]]).filter(([h]) => h)));
        }"""
        return self.page.evaluate(js)

    def get_pagination_summary(self) -> str | None:
        """Read the pagination summary text from the Template Library (e.g.
        "Showing 1-20 of 27"). Returns None if not present.
        """
        summary = self.page.get_by_text(re.compile(r"Showing\s+\d+"))
        try:
            visible = summary.first.is_visible()
        except Exception:
            visible = False
        if visible:
            text = summary.first.text_content()
            return text.strip() if text else None
        return None

    # ------------------------------------------------------------------
    # Template create / delete flow (safe on a demo practice)
    # ------------------------------------------------------------------

    def open_create_template_panel(self) -> None:
        """From the Template Library, open the "Create a New Template" panel.
        Assumes the Template Library tab is already active.
        """
        self.new_template_button.click()
        self.create_template_heading.wait_for(state="visible", timeout=10_000)

    def open_build_my_own_form(self) -> None:
        """From the create panel, open the "Create New Form" modal ("Build my own")."""
        self.build_my_own_button.click()
        self.create_form_heading.wait_for(state="visible", timeout=10_000)

    def set_form_name(self, name: str) -> None:
        """Fill the form name in the "Create New Form" modal."""
        self.form_name_input.click()
        self.form_name_input.fill(name)

    def continue_to_builder(self) -> None:
        """Advance from the "Create New Form" modal into the builder."""
        self.create_form_continue_button.click()
        self.builder_save_draft_button.wait_for(state="visible", timeout=10_000)

    def add_builder_field(self, label: str) -> None:
        """Add a field to the current builder page by its palette label
        (e.g. "Text", "Checkbox", "Signature").
        """
        # Palette buttons render an icon GLYPH immediately concatenated to
        # the label with NO separating whitespace (e.g. the "Text" button's
        # real accessible name is literally "TText" - icon glyph "T" + the
        # label "Text"), and the app header separately has an unrelated
        # "Texts" button. The TS source's anchor `(^|\s)${label}\s*$`
        # requires whitespace OR start-of-string immediately before the
        # label, which never matches "TText" because of that glyph
        # concatenation - confirmed live (the click silently lands on some
        # other element instead, corrupting every caller that assumes a
        # fresh field of the requested type was added). Anchoring on
        # "label at the end of the string" alone still correctly excludes
        # "Texts" (which has a trailing "s" after the label).
        pattern = re.compile(rf"{re.escape(label)}\s*$", re.IGNORECASE)
        self.page.get_by_role("button", name=pattern).first.click()
        self.page.wait_for_timeout(300)

    def set_first_field_label(self, label: str) -> None:
        """Set the label of the first field in the builder."""
        field = self.page.get_by_role("textbox", name="Field Label").first
        field.click()
        field.fill(label)

    def save_as_draft(self) -> None:
        """Save the current builder form as a draft. Returns once the builder
        has closed and the Template Library table is back in view.
        """
        self.builder_save_draft_button.click()
        # Builder closes and the Template Library table returns.
        try:
            self.new_template_button.wait_for(state="visible", timeout=15_000)
        except Exception:
            pass
        self.page.wait_for_timeout(1_000)

    def template_row(self, form_name: str) -> Locator:
        """Locator for a Template Library row by its exact form name. Pass
        an empty string to match any row.
        """
        if not form_name:
            return self.page.locator("table tbody tr")
        return self.page.locator(
            "table tbody tr", has=self.page.get_by_role("cell", name=form_name, exact=True)
        )

    def has_template(self, form_name: str) -> bool:
        """Whether a template with the given name is present in the current
        table view.
        """
        return self.template_row(form_name).count() > 0

    def filter_by_status(self, status: Literal["All", "Published", "Draft"]) -> None:
        """Filter the Template Library table by status. Custom drafts created
        by tests sort to the end of a long, paginated list, so filtering to
        "Draft" surfaces them reliably regardless of page.
        """
        self.status_filter.select_option(label=status)
        self.page.wait_for_timeout(800)

    def open_row_menu(self, form_name: str) -> None:
        """Open the (vertical-dots) actions menu for a given template row.

        The row can sit near the bottom of a long table, so we scroll it
        into view before clicking. The menu itself is an absolutely-
        positioned popover that often renders past the bottom of the
        viewport - callers should use click_menu_item() (JS-dispatched) to
        click entries inside it.
        """
        row = self.template_row(form_name).first
        row.scroll_into_view_if_needed()
        kebab = row.get_by_role("button", name="\u22ee")

        # The kebab button toggles the popover. Ensure it ends up OPEN
        # regardless of its current state: click, and if no menu item is
        # showing, click again.
        def any_menu_item_visible() -> bool:
            js = """() => ['Preview', 'Edit', 'Delete'].some((t) =>
                Array.from(document.querySelectorAll('button')).some(
                    (b) => b.textContent?.trim() === t && b.offsetParent !== null
                )
            )"""
            return self.page.evaluate(js)

        kebab.click()
        self.page.wait_for_timeout(400)
        if not any_menu_item_visible():
            kebab.click()
            self.page.wait_for_timeout(400)

    def click_menu_item(self, label: str) -> None:
        """Click a visible menu item by exact text. The kebab dropdown can
        overflow the viewport bottom, which defeats Playwright's
        actionability scroll, so we dispatch a native click on the visible
        button instead.
        """
        wait_js = """(text) => Array.from(document.querySelectorAll('button')).some(
            (b) => b.textContent?.trim() === text && b.offsetParent !== null
        )"""
        self.page.wait_for_function(wait_js, arg=label, timeout=10_000)
        click_js = """(text) => {
            const btn = Array.from(document.querySelectorAll('button')).find(
                (b) => b.textContent?.trim() === text && b.offsetParent !== null
            );
            btn?.click();
        }"""
        self.page.evaluate(click_js, label)
        self.page.wait_for_timeout(300)

    def delete_template(self, form_name: str) -> None:
        """Delete a template by name via the row (vertical-dots) menu,
        confirming the dialog. Self-cleaning helper used to remove templates
        created by tests.
        """
        self.open_row_menu(form_name)
        self.click_menu_item("Delete")
        # Confirmation dialog: "Are you sure you want to delete ...?"
        confirm = self.page.get_by_role("button", name="Yes, Proceed")
        confirm.wait_for(state="visible", timeout=10_000)
        confirm.click()
        self.page.wait_for_timeout(1_200)

    def create_draft_template(self, form_name: str, field_label: str = "Full Name") -> None:
        """Create a minimal draft template end-to-end (name + one text
        field), then return. The caller is responsible for deleting it via
        delete_template().
        """
        self.open_tab("Template Library")
        self.open_create_template_panel()
        self.open_build_my_own_form()
        self.set_form_name(form_name)
        self.continue_to_builder()
        self.add_builder_field("Text")
        self.set_first_field_label(field_label)
        self.save_as_draft()
        # Surface the new draft (drafts sort to the end of the full list)
        # and wait for its row to actually render before returning, so
        # callers don't race the client-side table update. Retry the
        # filter/reload a couple of times if the table is slow to
        # re-render.
        row = self.template_row(form_name).first
        for _ in range(3):
            self.filter_by_status("Draft")
            try:
                row.wait_for(state="visible", timeout=12_000)
                return
            except Exception:
                # Re-open the Template Library tab to force a fresh table
                # render, then try the Draft filter again.
                try:
                    self.open_tab("Template Library")
                except Exception:
                    pass
                self.page.wait_for_timeout(1_000)
        # Final wait so the caller gets a clear error if it truly never appeared.
        row.wait_for(state="visible", timeout=12_000)

    # ------------------------------------------------------------------
    # Configure Codes (read-only even on demo - shared across the account)
    # ------------------------------------------------------------------

    def open_configure_codes(self) -> None:
        self.configure_codes_button.click()
        self.procedure_code_heading.wait_for(state="visible", timeout=10_000)

    def close_configure_codes(self) -> None:
        self.procedure_code_close_button.first.click()
        try:
            self.procedure_code_heading.wait_for(state="hidden", timeout=10_000)
        except Exception:
            pass

    # ------------------------------------------------------------------
    # Search Patient - typeahead + new-patient send view
    # ------------------------------------------------------------------

    def search_patient(self, query: str) -> None:
        """Type a query into the Search Patient field. The field is readonly
        until focused, so we click it first.
        """
        self.search_patient_input.click()
        self.search_patient_input.fill(query)
        self.page.wait_for_timeout(1_200)

    def get_template_source(self, form_name: str) -> str | None:
        """The Source label ("Custom" | "Default" | "Updated") for a
        template row. Returns None if the row is not found.
        """
        row = self.template_row(form_name).first
        if row.count() == 0:
            return None
        # Columns: Form Name | Category Range | Source | Status | ...
        source = row.locator("td").nth(2)
        text = source.text_content()
        return text.strip() if text else None

    def menu_has_item(self, label: str) -> bool:
        """Whether the (vertical-dots) menu (assumed already open) currently
        exposes a given item.
        """
        js = """(text) => Array.from(document.querySelectorAll('button')).some(
            (b) => b.textContent?.trim() === text && b.offsetParent !== null
        )"""
        return self.page.evaluate(js, label)

    def dismiss_row_menu(self) -> None:
        """Close any open row (vertical-dots) menu by pressing Escape."""
        try:
            self.page.keyboard.press("Escape")
        except Exception:
            pass
        self.page.wait_for_timeout(200)

    # ------------------------------------------------------------------
    # Filled-forms "View" response modal
    # ------------------------------------------------------------------

    def open_first_filled_form_view(self) -> bool:
        """Open the "View" response modal for the first row of the
        currently visible filled-forms table. Returns False when there are
        no rows.
        """
        view_button = self.page.get_by_role("button", name="View", exact=True).first
        try:
            visible = view_button.is_visible()
        except Exception:
            visible = False
        if not visible:
            return False
        view_button.click()
        try:
            self.response_modal_download_button.wait_for(state="visible", timeout=10_000)
        except Exception:
            pass
        return True

    def close_response_modal(self) -> None:
        """Close the response modal via its x button."""
        try:
            self.page.get_by_role("button", name="\u00d7").first.click()
        except Exception:
            pass
        self.page.wait_for_timeout(300)

import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * PatientIntakePage - Page object for the SDP "Patient Intake" module.
 *
 * Route: /intake-form-controller (reachable from the sidebar under
 * "Communication" -> "Patient Intake").
 *
 * The page is a single controller screen with:
 *  - a header ("Patient Intake" + "How to Use" button + description)
 *  - three stat cards (Packets Sent / Packets Filled / Fill Rate)
 *  - six tab buttons that swap the panel below them
 *  - per-tab panels (appointment tables, filled-form tables, search,
 *    template library)
 *
 * Two flavours of interaction are modelled:
 *  - READ-ONLY: navigation, tab switching, element presence, filters, search,
 *    pagination, and informational modals.
 *  - MUTATING (safe on a demo practice only): creating a form template via the
 *    builder and deleting it again as cleanup. These helpers are self-cleaning
 *    so they never leave test artifacts behind.
 *
 * The "Configure Codes" (procedure-code mapping) dialog is treated as
 * read-only even here, because those categories are shared across every
 * practice in the customer account.
 */
export class PatientIntakePage extends BasePage {
  static readonly ROUTE = '/intake-form-controller';

  // Header
  readonly heading: Locator;
  readonly howToUseButton: Locator;
  readonly description: Locator;

  // Stat cards (matched by their visible title text)
  readonly packetsSentCard: Locator;
  readonly packetsFilledCard: Locator;
  readonly fillRateCard: Locator;

  // Tab buttons
  readonly smartAgentTab: Locator;
  readonly customAgentTab: Locator;
  readonly searchPatientTab: Locator;
  readonly existingFilledFormsTab: Locator;
  readonly newFilledFormsTab: Locator;
  readonly templateLibraryTab: Locator;

  // Shared / panel elements
  readonly runAgentButton: Locator;
  readonly selectTemplateButton: Locator;
  readonly datePickerButton: Locator;
  readonly newTemplateButton: Locator;
  readonly configureCodesButton: Locator;
  readonly statusFilter: Locator;

  // How to Use modal
  readonly howToUseHeading: Locator;
  readonly howToUseCloseButton: Locator;

  // Create-a-template flow
  readonly createTemplateHeading: Locator; // "Create a New Template" panel
  readonly useDefaultFormsButton: Locator;
  readonly buildMyOwnButton: Locator;
  readonly createPanelCancelButton: Locator;

  // "Create New Form" modal
  readonly createFormHeading: Locator; // "Create New Form"
  readonly formNameInput: Locator;
  readonly startFromScratchRadio: Locator;
  readonly uploadPdfRadio: Locator;
  readonly createFormContinueButton: Locator;
  readonly createFormCancelButton: Locator;

  // Builder
  readonly builderSaveDraftButton: Locator;
  readonly builderPublishButton: Locator;
  readonly builderCancelButton: Locator;
  readonly addFieldHeading: Locator; // "Add Field to Page 1"

  // Configure Codes dialog (read-only)
  readonly procedureCodeHeading: Locator; // "Procedure code mapping"
  readonly procedureCodeCloseButton: Locator;

  // Search Patient - new-patient send view
  readonly searchPatientInput: Locator;
  readonly newPatientFirstName: Locator;
  readonly newPatientLastName: Locator;
  readonly channelEmailCheckbox: Locator;
  readonly channelTextCheckbox: Locator;
  readonly newPatientEmail: Locator;
  readonly newPatientPhone: Locator;
  readonly sendNewPatientButton: Locator;

  // Filled-forms response ("View") modal
  readonly responseModalDownloadButton: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Patient Intake', level: 1 });
    this.howToUseButton = page.getByRole('button', { name: 'How to Use' });
    this.description = page.getByText('Streamline patient onboarding');

    this.packetsSentCard = page.getByText('Packets Sent to Patient');
    this.packetsFilledCard = page.getByText('Packets Filled by Patient');
    this.fillRateCard = page.getByText('Fill Rate', { exact: true });

    this.smartAgentTab = page.getByRole('button', { name: 'Smart Agent' });
    this.customAgentTab = page.getByRole('button', { name: 'Custom Agent' });
    this.searchPatientTab = page.getByRole('button', { name: 'Search Patient', exact: true });
    this.existingFilledFormsTab = page.getByRole('button', {
      name: 'Existing Patients Filled Forms',
    });
    this.newFilledFormsTab = page.getByRole('button', {
      name: 'New Patients Filled Forms',
    });
    this.templateLibraryTab = page.getByRole('button', { name: 'Template Library' });

    this.runAgentButton = page.getByRole('button', { name: 'Run Agent' });
    this.selectTemplateButton = page.getByRole('button', { name: 'Select Template' });
    this.datePickerButton = page.getByRole('button', { name: 'Open date picker' });
    this.newTemplateButton = page.getByRole('button', { name: '+ New Template' });
    this.configureCodesButton = page.getByRole('button', { name: 'Configure Codes' });
    // The Template Library status filter is the only <select> in the panel.
    this.statusFilter = page.locator('select').first();

    this.howToUseHeading = page.getByRole('heading', {
      name: 'Patient Intake — How to Use',
    });
    this.howToUseCloseButton = page.getByRole('button', { name: 'Close', exact: true });

    // Create-a-template flow
    this.createTemplateHeading = page.getByRole('heading', {
      name: 'Create a New Template',
    });
    this.useDefaultFormsButton = page.getByRole('button', {
      name: 'Use our Default Forms',
    });
    this.buildMyOwnButton = page.getByRole('button', { name: 'Build my own' });
    // The Cancel button that belongs to the create panel (there can be others
    // on the page, so scope it under the panel heading's container is overkill;
    // the create panel Cancel is the only visible one while that panel is up).
    this.createPanelCancelButton = page.getByRole('button', { name: 'Cancel' });

    // "Create New Form" modal
    this.createFormHeading = page.getByRole('heading', { name: 'Create New Form' });
    this.formNameInput = page.getByRole('textbox', { name: 'Form Name' });
    this.startFromScratchRadio = page.getByRole('radio', { name: 'Start from scratch' });
    this.uploadPdfRadio = page.getByRole('radio', { name: 'Upload a PDF form' });
    this.createFormContinueButton = page.getByRole('button', { name: 'Continue' });
    this.createFormCancelButton = page.getByRole('button', { name: 'Cancel' });

    // Builder footer + palette
    this.builderSaveDraftButton = page.getByRole('button', { name: 'Save as Draft' });
    this.builderPublishButton = page.getByRole('button', { name: 'Publish', exact: true });
    this.builderCancelButton = page.getByRole('button', { name: 'Cancel' });
    this.addFieldHeading = page.getByText(/Add Field to Page/);

    // Configure Codes dialog
    this.procedureCodeHeading = page.getByRole('heading', {
      name: 'Procedure code mapping',
    });
    this.procedureCodeCloseButton = page.getByRole('button', { name: 'Close', exact: true });

    // Search Patient - new-patient send view
    this.searchPatientInput = page.getByPlaceholder('Type patient name to search...');
    this.newPatientFirstName = page.getByRole('textbox', { name: 'First name' });
    this.newPatientLastName = page.getByRole('textbox', { name: 'Last name' });
    this.channelEmailCheckbox = page.getByRole('checkbox', { name: 'Email' });
    this.channelTextCheckbox = page.getByRole('checkbox', { name: 'Text' });
    this.newPatientEmail = page.getByPlaceholder('name@example.com');
    this.newPatientPhone = page.getByPlaceholder('(555) 123-4567');
    this.sendNewPatientButton = page.getByRole('button', {
      name: 'Send Intake Form to New Patient',
    });

    // Filled-forms response modal
    this.responseModalDownloadButton = page.getByRole('button', { name: 'Download PDF' });
  }

  /**
   * Navigate directly to the Patient Intake route and wait for the heading.
   */
  async goto() {
    await this.navigate(PatientIntakePage.ROUTE);
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {
      /* caller asserts; may redirect to /login when unauthenticated */
    });
  }

  /**
   * True when the Patient Intake page is displayed (heading visible).
   */
  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /**
   * Click a tab button and give the panel a moment to swap in.
   */
  async openTab(
    tab:
      | 'Smart Agent'
      | 'Custom Agent'
      | 'Search Patient'
      | 'Existing Patients Filled Forms'
      | 'New Patients Filled Forms'
      | 'Template Library'
  ) {
    const exact = tab === 'Search Patient';
    await this.page.getByRole('button', { name: tab, exact }).click();
    // Panels render client-side right after the click.
    await this.page.waitForTimeout(600);
  }

  /**
   * Whether a given tab button is currently active. The app marks the active
   * tab with an [active] attribute on the button.
   */
  async isTabActive(tabName: string): Promise<boolean> {
    const exact = tabName === 'Search Patient';
    const btn = this.page.getByRole('button', { name: tabName, exact });
    const active = await btn.getAttribute('active').catch(() => null);
    if (active !== null) return true;
    // Fall back to class-based detection if the attribute form changes.
    const cls = (await btn.getAttribute('class').catch(() => '')) || '';
    return /active/i.test(cls);
  }

  /**
   * Column header text of the currently visible table (first table on page).
   */
  /**
   * Smart Agent: set the "Filter by Dates" range (MM/DD/YYYY) and confirm.
   * Opens the picker, types both dates into the From/To boxes, presses Confirm.
   */
  async filterByDateRange(from: string, to: string = from): Promise<void> {
    await this.datePickerButton.click();
    const dialogTitle = this.page.getByText('Filter by Dates', { exact: true });
    await dialogTitle.waitFor({ state: 'visible', timeout: 10_000 });
    const boxes = this.page.locator('input').filter({ hasNot: this.page.locator('[type=checkbox]') });
    const dateBoxes: Locator[] = [];
    const n = await boxes.count();
    for (let i = 0; i < n; i += 1) {
      const v = await boxes.nth(i).inputValue().catch(() => '');
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(v) && (await boxes.nth(i).isVisible())) dateBoxes.push(boxes.nth(i));
    }
    if (dateBoxes.length < 2) throw new Error('Date filter From/To boxes not found');
    await dateBoxes[0].fill(from);
    await dateBoxes[0].press('Tab');
    await dateBoxes[1].fill(to);
    await dateBoxes[1].press('Tab');
    await this.page.getByRole('button', { name: 'Confirm' }).click();
    await dialogTitle.waitFor({ state: 'hidden', timeout: 10_000 });
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(800);
  }

  /** Smart Agent: pick a quick preset in the date filter ("Today", "Tomorrow", ...). */
  async filterByPreset(preset: string): Promise<void> {
    await this.datePickerButton.click();
    await this.page.getByText('Filter by Dates', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
    await this.page.getByText(preset, { exact: true }).click();
    const confirm = this.page.getByRole('button', { name: 'Confirm' });
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(800);
  }

  /**
   * Read the visible appointments table as objects keyed by column header
   * ("Appt Date", "Patient Name", "Email", ...). Rows with fewer cells than
   * headers (empty-state messages) are ignored.
   */
  async readAppointmentRows(): Promise<Record<string, string>[]> {
    await this.page.waitForTimeout(500);
    return await this.page.evaluate(() => {
      const table = document.querySelector('table');
      if (!table) return [];
      const heads = Array.from(table.querySelectorAll('thead th')).map((h) => (h.textContent || '').trim());
      return Array.from(table.querySelectorAll('tbody tr'))
        .map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent || '').trim()))
        .filter((cells) => cells.length >= heads.length)
        .map((cells) => Object.fromEntries(heads.map((h, i) => [h, cells[i]]).filter(([h]) => h)));
    });
  }

  async getTableHeaders(): Promise<string[]> {
    const headers = this.page.locator('table thead th');
    await headers.first().waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    return await headers.allInnerTexts();
  }

  /**
   * Open the "How to Use" modal.
   */
  async openHowToUse() {
    await this.howToUseButton.click();
    await this.howToUseHeading.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
  }

  /**
   * Close the "How to Use" modal.
   */
  async closeHowToUse() {
    await this.howToUseCloseButton.first().click();
    await this.howToUseHeading.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
  }

  /**
   * Read the pagination summary text from the Template Library (e.g.
   * "Showing 1-20 of 27"). Returns null if not present.
   */
  async getPaginationSummary(): Promise<string | null> {
    const summary = this.page.getByText(/Showing\s+\d+/);
    if (await summary.first().isVisible().catch(() => false)) {
      return (await summary.first().textContent())?.trim() ?? null;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Template create / delete flow (safe on a demo practice)
  // ---------------------------------------------------------------------------

  /**
   * From the Template Library, open the "Create a New Template" panel.
   * Assumes the Template Library tab is already active.
   */
  async openCreateTemplatePanel() {
    await this.newTemplateButton.click();
    await this.createTemplateHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  /**
   * From the create panel, open the "Create New Form" modal ("Build my own").
   */
  async openBuildMyOwnForm() {
    await this.buildMyOwnButton.click();
    await this.createFormHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  /**
   * Fill the form name in the "Create New Form" modal.
   */
  async setFormName(name: string) {
    await this.formNameInput.click();
    await this.formNameInput.fill(name);
  }

  /**
   * Advance from the "Create New Form" modal into the builder.
   */
  async continueToBuilder() {
    await this.createFormContinueButton.click();
    await this.builderSaveDraftButton.waitFor({ state: 'visible', timeout: 10_000 });
  }

  /**
   * Add a field to the current builder page by its palette label
   * (e.g. "Text", "Checkbox", "Signature").
   */
  async addBuilderField(label: string) {
    // Palette buttons render an icon + the label; match by the label text.
    await this.page
      // Anchored: the app header now has a "Texts" button that an unanchored /Text/i matched first.
      .getByRole('button', { name: new RegExp(`(^|\\s)${label}\\s*$`, 'i') })
      .first()
      .click();
    await this.page.waitForTimeout(300);
  }

  /**
   * Set the label of the first field in the builder.
   */
  async setFirstFieldLabel(label: string) {
    const field = this.page.getByRole('textbox', { name: 'Field Label' }).first();
    await field.click();
    await field.fill(label);
  }

  /**
   * Save the current builder form as a draft. Returns once the builder has
   * closed and the Template Library table is back in view.
   */
  async saveAsDraft() {
    await this.builderSaveDraftButton.click();
    // Builder closes and the Template Library table returns.
    await this.newTemplateButton.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {});
    await this.page.waitForTimeout(1_000);
  }

  /**
   * Locator for a Template Library row by its exact form name. Pass an empty
   * string to match any row.
   */
  templateRow(formName: string): Locator {
    if (!formName) return this.page.locator('table tbody tr');
    return this.page.locator('table tbody tr', {
      has: this.page.getByRole('cell', { name: formName, exact: true }),
    });
  }

  /**
   * Whether a template with the given name is present in the current table view.
   */
  async hasTemplate(formName: string): Promise<boolean> {
    return (await this.templateRow(formName).count()) > 0;
  }

  /**
   * Filter the Template Library table by status. Custom drafts created by tests
   * sort to the end of a long, paginated list, so filtering to "Draft" surfaces
   * them reliably regardless of page.
   */
  async filterByStatus(status: 'All' | 'Published' | 'Draft') {
    await this.statusFilter.selectOption({ label: status });
    await this.page.waitForTimeout(800);
  }

  /**
   * Open the ⋮ actions menu for a given template row.
   *
   * The row can sit near the bottom of a long table, so we scroll it into
   * view before clicking. The menu itself is an absolutely-positioned popover
   * that often renders past the bottom of the viewport - callers should use
   * clickMenuItem() (JS-dispatched) to click entries inside it.
   */
  async openRowMenu(formName: string) {
    const row = this.templateRow(formName).first();
    await row.scrollIntoViewIfNeeded();
    const kebab = row.getByRole('button', { name: '⋮' });

    // The ⋮ button toggles the popover. Ensure it ends up OPEN regardless of
    // its current state: click, and if no menu item is showing, click again.
    const anyMenuItemVisible = async () =>
      this.page.evaluate(() =>
        ['Preview', 'Edit', 'Delete'].some((t) =>
          Array.from(document.querySelectorAll('button')).some(
            (b) => b.textContent?.trim() === t && (b as HTMLElement).offsetParent !== null
          )
        )
      );

    await kebab.click();
    await this.page.waitForTimeout(400);
    if (!(await anyMenuItemVisible())) {
      await kebab.click();
      await this.page.waitForTimeout(400);
    }
  }

  /**
   * Click a visible menu item by exact text. The ⋮ dropdown can overflow the
   * viewport bottom, which defeats Playwright's actionability scroll, so we
   * dispatch a native click on the visible button instead.
   */
  async clickMenuItem(label: string) {
    await this.page.waitForFunction(
      (text) =>
        Array.from(document.querySelectorAll('button')).some(
          (b) => b.textContent?.trim() === text && (b as HTMLElement).offsetParent !== null
        ),
      label,
      { timeout: 10_000 }
    );
    await this.page.evaluate((text) => {
      const btn = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === text && (b as HTMLElement).offsetParent !== null
      );
      (btn as HTMLElement | undefined)?.click();
    }, label);
    await this.page.waitForTimeout(300);
  }

  /**
   * Delete a template by name via the row ⋮ menu, confirming the dialog.
   * Self-cleaning helper used to remove templates created by tests.
   */
  async deleteTemplate(formName: string) {
    await this.openRowMenu(formName);
    await this.clickMenuItem('Delete');
    // Confirmation dialog: "Are you sure you want to delete ...?"
    const confirm = this.page.getByRole('button', { name: 'Yes, Proceed' });
    await confirm.waitFor({ state: 'visible', timeout: 10_000 });
    await confirm.click();
    await this.page.waitForTimeout(1_200);
  }

  /**
   * Create a minimal draft template end-to-end (name + one text field), then
   * return. The caller is responsible for deleting it via deleteTemplate().
   */
  async createDraftTemplate(formName: string, fieldLabel = 'Full Name') {
    await this.openTab('Template Library');
    await this.openCreateTemplatePanel();
    await this.openBuildMyOwnForm();
    await this.setFormName(formName);
    await this.continueToBuilder();
    await this.addBuilderField('Text');
    await this.setFirstFieldLabel(fieldLabel);
    await this.saveAsDraft();
    // Surface the new draft (drafts sort to the end of the full list) and wait
    // for its row to actually render before returning, so callers don't race
    // the client-side table update. WebKit can be slow to re-render the
    // filtered table, so retry the filter/reload a couple of times.
    const row = this.templateRow(formName).first();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await this.filterByStatus('Draft');
      try {
        await row.waitFor({ state: 'visible', timeout: 12_000 });
        return;
      } catch {
        // Re-open the Template Library tab to force a fresh table render,
        // then try the Draft filter again.
        await this.openTab('Template Library').catch(() => {});
        await this.page.waitForTimeout(1_000);
      }
    }
    // Final wait so the caller gets a clear error if it truly never appeared.
    await row.waitFor({ state: 'visible', timeout: 12_000 });
  }

  // ---------------------------------------------------------------------------
  // Configure Codes (read-only even on demo - shared across the account)
  // ---------------------------------------------------------------------------

  async openConfigureCodes() {
    await this.configureCodesButton.click();
    await this.procedureCodeHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeConfigureCodes() {
    await this.procedureCodeCloseButton.first().click();
    await this.procedureCodeHeading.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
  }

  // ---------------------------------------------------------------------------
  // Search Patient - typeahead + new-patient send view
  // ---------------------------------------------------------------------------

  /**
   * Type a query into the Search Patient field. The field is readonly until
   * focused, so we click it first.
   */
  async searchPatient(query: string) {
    await this.searchPatientInput.click();
    await this.searchPatientInput.fill(query);
    await this.page.waitForTimeout(1_200);
  }

  /**
   * The Source label ("Custom" | "Default" | "Updated") for a template row.
   * Returns null if the row is not found.
   */
  async getTemplateSource(formName: string): Promise<string | null> {
    const row = this.templateRow(formName).first();
    if ((await row.count()) === 0) return null;
    // Columns: Form Name | Category Range | Source | Status | ...
    const source = row.locator('td').nth(2);
    return (await source.textContent())?.trim() ?? null;
  }

  /**
   * Whether the ⋮ menu (assumed already open) currently exposes a given item.
   */
  async menuHasItem(label: string): Promise<boolean> {
    return this.page.evaluate(
      (text) =>
        Array.from(document.querySelectorAll('button')).some(
          (b) => b.textContent?.trim() === text && (b as HTMLElement).offsetParent !== null
        ),
      label
    );
  }

  /**
   * Close any open row ⋮ menu by pressing Escape.
   */
  async dismissRowMenu() {
    await this.page.keyboard.press('Escape').catch(() => {});
    await this.page.waitForTimeout(200);
  }

  // ---------------------------------------------------------------------------
  // Filled-forms "View" response modal
  // ---------------------------------------------------------------------------

  /**
   * Open the "View" response modal for the first row of the currently visible
   * filled-forms table. Returns false when there are no rows.
   */
  async openFirstFilledFormView(): Promise<boolean> {
    const viewButton = this.page.getByRole('button', { name: 'View', exact: true }).first();
    if (!(await viewButton.isVisible().catch(() => false))) return false;
    await viewButton.click();
    await this.responseModalDownloadButton
      .waitFor({ state: 'visible', timeout: 10_000 })
      .catch(() => {});
    return true;
  }

  /**
   * Close the response modal via its × button.
   */
  async closeResponseModal() {
    await this.page.getByRole('button', { name: '×' }).first().click().catch(() => {});
    await this.page.waitForTimeout(300);
  }
}

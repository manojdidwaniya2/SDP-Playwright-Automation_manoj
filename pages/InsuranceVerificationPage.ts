import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * InsuranceVerificationPage - Page object for the SDP "Insurance Verification"
 * page.
 *
 * Route: /insurance (sidebar -> Revenue & RCM -> Insurance Verification). The
 * page heading is "Insurance Verification".
 *
 * Layout: header (How to Setup, Configure), three KPI stat cards (Total /
 * Verified / Needs Attention), and a "Today's Appointments" panel with a date
 * range, an "All" toggle, a status-filter combobox, Verify / History buttons, a
 * read-only search field, Retry Writeback, and an Export PDF button.
 *
 * SAFETY: Read-only. The suite NEVER clicks "Verify" (runs real eligibility
 * checks), "Retry Writeback" (writes to the PMS), and never triggers the Export
 * PDF download. "Configure" navigates to /settings — the suite only asserts the
 * URL and changes nothing. Counts/dollars vary daily, so tests assert
 * structure/labels, not numbers.
 */
export class InsuranceVerificationPage extends BasePage {
  static readonly ROUTE = '/insurance';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly howToSetupButton: Locator;
  readonly configureButton: Locator;
  readonly practiceName: Locator;
  readonly aiCockpitButton: Locator;

  // Appointments panel
  readonly appointmentsHeading: Locator;
  readonly dateRangeButton: Locator;
  readonly allToggle: Locator;
  readonly statusFilter: Locator;
  readonly searchInput: Locator;
  readonly verifyButton: Locator;
  readonly historyButton: Locator;
  readonly retryWritebackButton: Locator;
  readonly exportPdfButton: Locator;
  readonly historyPanelHeading: Locator;

  // How to Setup modal
  readonly howToSetupHeading: Locator;
  readonly modalCloseButton: Locator;

  static readonly STAT_CARDS = [
    'Total Appointments',
    'Verified Appointments',
    'Needs Attention',
  ];

  /** Status-filter option labels (emoji prefix stripped for matching). */
  static readonly STATUS_OPTIONS = [
    'Filter by Status',
    'Verified',
    'Failed',
    'Not Verified',
    'Pre-Auth Needed',
    'Missing Subscriber Info',
    'Missing Insurance',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Insurance Verification', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.howToSetupButton = page.getByRole('button', { name: 'How to Setup' });
    this.configureButton = page.getByRole('button', { name: 'Configure' });
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.appointmentsHeading = page.getByRole('heading', { name: /Today's Appointments/i });
    this.dateRangeButton = page.getByRole('button', {
      name: /\d{2}\/\d{2}\/\d{4}\s*[–-]\s*\d{2}\/\d{2}\/\d{4}/,
    });
    this.allToggle = page.getByRole('button', { name: 'All', exact: true });
    this.statusFilter = page.locator('select').first();
    this.searchInput = page.getByPlaceholder('Search patient, plan...');
    this.verifyButton = page.getByRole('button', { name: 'Verify', exact: true });
    this.historyButton = page.getByRole('button', { name: 'History', exact: true });
    this.retryWritebackButton = page.getByRole('button', { name: 'Retry Writeback' });
    this.exportPdfButton = page.getByRole('button', { name: 'Export PDF' });
    this.historyPanelHeading = page.getByRole('heading', { name: /Verification History/i });

    this.howToSetupHeading = page.getByRole('heading', {
      name: /Insurance Verification — How to Setup/,
    });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  /** Navigate directly to the Insurance Verification route. */
  async goto() {
    await this.navigate(InsuranceVerificationPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Options exposed by the status-filter combobox. */
  async getStatusOptions(): Promise<string[]> {
    await this.statusFilter.waitFor({ state: 'visible', timeout: 15_000 });
    return await this.statusFilter.locator('option').allInnerTexts();
  }

  async openHowToSetup() {
    await this.howToSetupButton.click();
    await this.howToSetupHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeModal() {
    await this.modalCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  /** Toggle the inline Verification History panel. */
  async toggleHistory() {
    await this.historyButton.click();
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}

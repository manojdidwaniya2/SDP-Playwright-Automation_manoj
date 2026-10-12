import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * TreatmentPlansPage - Page object for the SDP "Treatment Plans" page.
 *
 * Route: /treatment (sidebar -> Clinical -> Treatment Plans). The page heading
 * is "Treatment Plan Analysis" (differs from the sidebar link text).
 *
 * Layout: header (PPO, How to Use), four KPI stat cards, a Treatment Funnel
 * (6 stages), and a High-Value Opportunities panel (search, Date Range,
 * Category select, Edit/Clear Filters, Export CSV, Preview, Send Follow-Up).
 *
 * SAFETY: Read-only. Opening the How to Use modal, the Edit Filters panel, and
 * the Category select only change what is displayed. The suite never clicks
 * "Send Follow-Up" (it sends a real outreach) and never triggers the Export CSV
 * download. Dollar/percent values vary daily, so tests assert structure/labels.
 */
export class TreatmentPlansPage extends BasePage {
  static readonly ROUTE = '/treatment';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly howToUseButton: Locator;
  readonly practiceName: Locator;
  readonly aiCockpitButton: Locator;

  // Funnel + opportunities
  readonly funnelHeading: Locator;
  readonly opportunitiesHeading: Locator;
  readonly searchInput: Locator;
  readonly dateRangeButton: Locator;
  readonly categorySelect: Locator;
  readonly editFiltersButton: Locator;
  readonly clearFiltersButton: Locator;
  readonly exportCsvButton: Locator;
  readonly previewButton: Locator;
  readonly sendFollowUpButton: Locator;

  // How to Use modal
  readonly howToUseHeading: Locator;
  readonly modalCloseButton: Locator;

  static readonly STAT_CARDS = [
    'Open Treatment Value',
    'Unscheduled > 30 days',
    'Case Acceptance (MTD)',
    'Scheduling in Progress',
  ];

  static readonly FUNNEL_STAGES = [
    'Created',
    'Scheduled',
    'Unscheduled',
    'Completed',
    'Rejected',
    'Referred',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Treatment Plan Analysis', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.howToUseButton = page.getByRole('button', { name: 'How to Use' });
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.funnelHeading = page.getByRole('heading', { name: /Treatment Funnel/i });
    this.opportunitiesHeading = page.getByRole('heading', {
      name: /High-Value Opportunities/i,
    });
    this.searchInput = page.getByPlaceholder('Search by patient, plan');
    this.dateRangeButton = page.getByRole('button', { name: /\d{2}\/\d{2}\/\d{4}\s*[–-]\s*\d{2}\/\d{2}\/\d{4}/ });
    this.categorySelect = page.locator('select').first();
    this.editFiltersButton = page.getByRole('button', { name: /Edit Filters/ });
    this.clearFiltersButton = page.getByRole('button', { name: 'Clear Filters' });
    this.exportCsvButton = page.getByRole('button', { name: 'Export CSV' });
    this.previewButton = page.getByRole('button', { name: 'Preview', exact: true });
    this.sendFollowUpButton = page.getByRole('button', { name: 'Send Follow-Up' });

    this.howToUseHeading = page.getByRole('heading', {
      name: /Treatment Plan Analysis — How to Use/,
    });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  /** Navigate directly to the Treatment Plans route. */
  async goto() {
    await this.navigate(TreatmentPlansPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Options available in the Category select (waits for them to populate). */
  async getCategoryOptions(): Promise<string[]> {
    await this.categorySelect.waitFor({ state: 'visible', timeout: 15_000 });
    // Options populate once the opportunities data has loaded.
    await this.page
      .waitForFunction(
        () => {
          const sel = document.querySelector('select');
          return sel ? sel.options.length > 1 : false;
        },
        undefined,
        { timeout: 15_000 },
      )
      .catch(() => {});
    return await this.categorySelect.locator('option').allInnerTexts();
  }

  async openHowToUse() {
    await this.howToUseButton.click();
    await this.howToUseHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeModal() {
    await this.modalCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  /** Open the Patient Audience "Edit Filters" panel (no selection changed). */
  async openEditFilters() {
    await this.editFiltersButton.first().click();
    await this.page.waitForTimeout(500);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}

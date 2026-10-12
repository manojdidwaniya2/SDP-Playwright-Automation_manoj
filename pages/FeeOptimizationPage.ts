import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * FeeOptimizationPage - Page object for the SDP "Fee Optimization" page.
 *
 * Route: /fee-optimization (sidebar -> Revenue & RCM -> Fee Optimization). Page
 * heading is "Fee Optimization".
 *
 * Layout: header (How to Use), three KPI cards (Potential uplift monthly /
 * annual / Fee schedule staleness), a "Top opportunities" table (7 columns), and
 * a "Run optimizer" panel (Select Fee input, Date range, Current Practice label,
 * "Exclude Insurance Patients" checkbox, and a Run Fee Optimizer button).
 *
 * SAFETY: Read-only. The suite NEVER clicks "Run Fee Optimizer" (it generates and
 * can write fee-schedule recommendations); it is disabled on the demo anyway.
 * Toggling the checkbox is display-only. Dollar values vary daily, so tests
 * assert structure/labels, not amounts.
 */
export class FeeOptimizationPage extends BasePage {
  static readonly ROUTE = '/fee-optimization';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly howToUseButton: Locator;
  readonly practiceName: Locator;
  readonly aiCockpitButton: Locator;

  // Top opportunities table
  readonly topOpportunitiesHeading: Locator;
  readonly opportunitiesTable: Locator;

  // Run optimizer panel
  readonly runOptimizerHeading: Locator;
  readonly selectFeeInput: Locator;
  readonly dateRangeButton: Locator;
  readonly excludeInsuranceCheckbox: Locator;
  readonly runFeeOptimizerButton: Locator;

  // How to Use modal
  readonly howToUseHeading: Locator;
  readonly modalCloseButton: Locator;

  static readonly STAT_CARDS = [
    'Potential uplift (monthly)',
    'Potential uplift (annual)',
    'Fee schedule staleness',
  ];

  static readonly TABLE_COLUMNS = [
    'Procedure ID',
    'Code',
    'Description',
    'Count',
    'Current',
    'New Fee',
    'Δ Prod',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Fee Optimization', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.howToUseButton = page.getByRole('button', { name: 'How to Use' });
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.topOpportunitiesHeading = page.getByRole('heading', { name: /Top opportunities/i });
    this.opportunitiesTable = page.getByRole('table').first();

    this.runOptimizerHeading = page.getByRole('heading', { name: /Run optimizer/i });
    this.selectFeeInput = page.getByPlaceholder(/fee schedules|Select Fee/i).first();
    this.dateRangeButton = page.getByRole('button', { name: /Last 12 months/i });
    this.excludeInsuranceCheckbox = page.getByRole('checkbox', {
      name: /Exclude Insurance Patients/i,
    });
    this.runFeeOptimizerButton = page.getByRole('button', { name: /Run Fee Optimizer/i });

    this.howToUseHeading = page.getByRole('heading', {
      name: /Fee Optimization — How to Use/,
    });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  /** Navigate directly to the Fee Optimization route. */
  async goto() {
    await this.navigate(FeeOptimizationPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Column header texts of the Top opportunities table. */
  async getTableColumns(): Promise<string[]> {
    await this.opportunitiesTable.waitFor({ state: 'visible', timeout: 15_000 });
    return await this.opportunitiesTable.locator('th').allInnerTexts();
  }

  async openHowToUse() {
    await this.howToUseButton.click();
    await this.howToUseHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeModal() {
    await this.modalCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}

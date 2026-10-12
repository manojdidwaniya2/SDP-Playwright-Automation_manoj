import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * SmartSchedulingPage - Page object for the SDP "Smart Scheduling" calendar.
 *
 * Route: /scheduling (sidebar -> Operations & Care -> Smart Scheduling).
 *
 * Layout: header (Procedures + How to Use), a toolbar (Navigate Today/Prev/Next,
 * Date Range, View select, Color-by select, Operatory/Provider/Filter dropdowns,
 * Customize), a By Operatory / By Provider view toggle, and a calendar grid.
 *
 * SAFETY: Read-only. View/Color-by selects, the By Operatory/By Provider toggle,
 * the Today/Prev/Next navigation, and opening filter dropdowns only change what
 * is displayed. The "Procedure Configuration" modal is opened and closed but
 * never edited, and no appointments are ever booked.
 */
export class SmartSchedulingPage extends BasePage {
  static readonly ROUTE = '/scheduling';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly proceduresButton: Locator;
  readonly howToUseButton: Locator;
  readonly practiceName: Locator;
  readonly aiCockpitButton: Locator;

  // Toolbar
  readonly todayButton: Locator;
  readonly previousButton: Locator;
  readonly nextButton: Locator;
  readonly dateRangeButton: Locator;
  readonly viewSelect: Locator;
  readonly colorBySelect: Locator;
  readonly operatoryFilter: Locator;
  readonly providerFilter: Locator;
  readonly filterButton: Locator;
  readonly customizeButton: Locator;

  // View toggle + calendar
  readonly byOperatoryTab: Locator;
  readonly byProviderTab: Locator;
  readonly calendar: Locator;

  // Modals
  readonly howToUseHeading: Locator;
  readonly procedureConfigHeading: Locator;
  readonly modalCloseButton: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Smart Scheduling', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.proceduresButton = page.getByRole('button', { name: 'Procedures', exact: true });
    this.howToUseButton = page.getByRole('button', { name: 'How to Use' });
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.todayButton = page.getByRole('button', { name: 'Today', exact: true });
    this.previousButton = page.getByRole('button', { name: 'Previous', exact: true });
    this.nextButton = page.getByRole('button', { name: 'Next', exact: true });
    this.dateRangeButton = page.getByRole('button', {
      name: /\d{2}\/\d{2}\/\d{4}\s*[–-]\s*\d{2}\/\d{2}\/\d{4}/,
    });
    // The View select is the first combobox; Color-by is the second.
    this.viewSelect = page.locator('select').first();
    this.colorBySelect = page.locator('select').nth(1);
    this.operatoryFilter = page.getByRole('button', { name: /All Operatories/ });
    this.providerFilter = page.getByRole('button', { name: /All Providers/ });
    this.filterButton = page.getByRole('button', { name: /^Filter/ });
    this.customizeButton = page.getByRole('button', { name: 'Customize', exact: true });

    this.byOperatoryTab = page.getByRole('button', { name: /^By Operatory/ });
    this.byProviderTab = page.getByRole('button', { name: /^By Provider/ });
    this.calendar = page.locator('[role="application"]').first();

    this.howToUseHeading = page.getByRole('heading', {
      name: 'Smart Scheduling — How to Use',
    });
    this.procedureConfigHeading = page.getByRole('heading', {
      name: 'Procedure Configuration',
    });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  /** Navigate directly to the Smart Scheduling route. */
  async goto() {
    await this.navigate(SmartSchedulingPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Options available in the View select. */
  async getViewOptions(): Promise<string[]> {
    return await this.viewSelect.locator('option').allInnerTexts();
  }

  /** Options available in the Color-by select. */
  async getColorByOptions(): Promise<string[]> {
    return await this.colorBySelect.locator('option').allInnerTexts();
  }

  /** Select a calendar view (safe: only changes the display). */
  async selectView(label: 'Month View' | 'Week View' | 'Day View') {
    await this.viewSelect.selectOption({ label });
    await this.page.waitForTimeout(600);
  }

  /** Currently-selected View label. */
  async getSelectedView(): Promise<string> {
    return await this.viewSelect.evaluate(
      (el) => (el as HTMLSelectElement).selectedOptions[0]?.text ?? ''
    );
  }

  /** Click the By Provider / By Operatory tab. */
  async selectViewTab(which: 'By Operatory' | 'By Provider') {
    const tab = which === 'By Operatory' ? this.byOperatoryTab : this.byProviderTab;
    await tab.click();
    await this.page.waitForTimeout(500);
  }

  /** Whether a view tab currently has the active class. */
  async isViewTabActive(which: 'By Operatory' | 'By Provider'): Promise<boolean> {
    const tab = which === 'By Operatory' ? this.byOperatoryTab : this.byProviderTab;
    const cls = (await tab.getAttribute('class').catch(() => '')) || '';
    return /active/i.test(cls);
  }

  async openHowToUse() {
    await this.howToUseButton.click();
    await this.howToUseHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async openProcedures() {
    await this.proceduresButton.click();
    await this.procedureConfigHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  /** Close any open modal via its × (aria-label="Close") control. */
  async closeModal() {
    await this.modalCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  /** Open the Operatory filter dropdown (does not change any selection). */
  async openOperatoryFilter() {
    await this.operatoryFilter.first().click();
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}

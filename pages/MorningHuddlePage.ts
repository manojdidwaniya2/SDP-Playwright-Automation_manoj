import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * MorningHuddlePage - Page object for the SDP "Morning Huddle" dashboard.
 *
 * Route: /morning-report (sidebar -> Operations & Care -> Morning Huddle; also
 * the landing of the classic "Manual Drive" dashboard).
 *
 * Sections: header + At a Glance (date-range toggles + Export), Production &
 * Collections metric cards, Patients & Activity metric cards, Provider Analysis
 * (To Date/Vs Last toggle, Status filter, sortable table with a Total row and a
 * per-row Details drawer), a Custom date-picker modal, and the footer.
 *
 * SAFETY: Read-only. Date-range toggles, the Status filter, the To Date/Vs Last
 * toggle, the Custom date picker, and the Details drawer only change what is
 * displayed. The per-row provider **Type** dropdown would mutate provider data,
 * so it is never changed. Export is only asserted present (never downloaded).
 */
export class MorningHuddlePage extends BasePage {
  static readonly ROUTE = '/morning-report';

  // Header / context
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly practiceName: Locator;
  readonly safetyLadder: Locator;
  readonly sidebar: Locator;
  readonly aiCockpitButton: Locator;

  // At a Glance
  readonly atAGlanceHeading: Locator;
  readonly exportButton: Locator;
  readonly rangeButtons: (name: string) => Locator;

  // Provider Analysis
  readonly providerAnalysisLabel: Locator;
  readonly toDateToggle: Locator;
  readonly vsLastToggle: Locator;
  readonly statusFilter: Locator;
  readonly providerTable: Locator;

  // Custom date-picker modal
  readonly filterByDatesHeading: Locator;
  readonly datePickerConfirm: Locator;
  readonly datePickerClose: Locator;

  static readonly RANGE_BUTTONS = ['Month To Date', 'Week To Date', 'Last Working Day', 'Custom'];
  static readonly PRODUCTION_CARDS = [
    'Scheduled Production',
    'Gross Production',
    'Adjusted Production',
    'Total Collection',
    'OTC Collection',
  ];
  static readonly PATIENT_CARDS = [
    'Unique Patients Scheduled',
    'Unique Patients Seen',
    'New Patients',
    'Patients Referred',
    'Procedures Done',
  ];
  static readonly PROVIDER_COLUMNS = [
    'Provider',
    'Type',
    'Gross Production',
    'Net Production',
    'Scheduled Production',
    'Unique Patients Seen',
    'Unique Patients Scheduled',
    'Procedures Done',
    'Patients Referred',
    'Action',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Morning Huddle', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.safetyLadder = page.getByText(/Safety Ladder:/i);
    this.sidebar = page.locator('nav').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.atAGlanceHeading = page.getByRole('heading', { name: 'At a Glance' });
    this.exportButton = page.getByRole('button', { name: 'Export', exact: true });
    this.rangeButtons = (name: string) => page.getByRole('button', { name, exact: true });

    this.providerAnalysisLabel = page.getByText('Provider Analysis', { exact: true });
    this.toDateToggle = page.getByRole('button', { name: 'To Date', exact: true });
    this.vsLastToggle = page.getByRole('button', { name: 'Vs Last', exact: true });
    this.statusFilter = page.getByRole('combobox', {
      name: 'Filter providers by active status',
    });
    this.providerTable = page.locator('table').first();

    this.filterByDatesHeading = page.getByText('Filter by Dates', { exact: true });
    this.datePickerConfirm = page.getByRole('button', { name: 'Confirm', exact: true });
    this.datePickerClose = page.getByRole('button', { name: 'Close', exact: true });
  }

  /** Navigate directly to the Morning Huddle route. */
  async goto() {
    await this.navigate(MorningHuddlePage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Click a date-range toggle (safe: only changes the displayed range). */
  async selectRange(name: 'Month To Date' | 'Week To Date' | 'Last Working Day' | 'Custom') {
    await this.rangeButtons(name).first().click();
    await this.page.waitForTimeout(500);
  }

  /** Whether a range toggle currently has the active class. */
  async isRangeActive(name: string): Promise<boolean> {
    const cls = (await this.rangeButtons(name).first().getAttribute('class').catch(() => '')) || '';
    return /active/i.test(cls);
  }

  /** Column header text of the Provider Analysis table. */
  async getProviderColumns(): Promise<string[]> {
    const headers = this.providerTable.locator('thead th');
    await headers.first().waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    return await headers.allInnerTexts();
  }

  /** Open the Details drawer for the first provider row. */
  async openFirstProviderDetails(): Promise<boolean> {
    const btn = this.providerTable.getByRole('button', { name: 'Details' }).first();
    await btn.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    if (!(await btn.isVisible().catch(() => false))) return false;
    await btn.click();
    await this.page.waitForTimeout(700);
    return true;
  }

  /**
   * Close any open drawer/modal. Covers the provider drawer (× button) and the
   * Custom date-picker (an icon button with aria-label="Close" / .tf-close-btn),
   * which has no text content.
   */
  async closeOverlays() {
    await this.page.evaluate(() => {
      const click = (el: Element | null) => (el as HTMLElement | null)?.click();
      // Text-labelled close controls (× or "Close").
      Array.from(document.querySelectorAll('button')).forEach((b) => {
        const t = (b.textContent || '').trim();
        if ((t === '×' || t === 'Close') && (b as HTMLElement).offsetParent !== null) {
          (b as HTMLElement).click();
        }
      });
      // Icon close buttons (aria-label / class) used by the date picker.
      document
        .querySelectorAll('button[aria-label="Close"], button.tf-close-btn')
        .forEach((b) => {
          if ((b as HTMLElement).offsetParent !== null) click(b);
        });
    });
    await this.page.waitForTimeout(400);
  }

  /** Switch to the AI Cockpit (reversible navigation). */
  async goToAiCockpit() {
    await this.aiCockpitButton.first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}

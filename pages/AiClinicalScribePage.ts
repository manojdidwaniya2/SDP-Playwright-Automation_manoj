import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * AiClinicalScribePage - Page object for the SDP "AI Clinical Scribe" page.
 *
 * Route: /ai-clinical-scribe (sidebar -> Clinical -> AI Clinical Scribe). Page
 * heading is "AI Clinical Scribe + Orchestration".
 *
 * Layout: header heading + subtitle, a "Today's Appointments" section with a
 * "Select date range" button, a Today/Week/Month view toggle, a read-only
 * patient search, and a results region (appointment list or empty-state
 * "No appointments found for today.").
 *
 * SAFETY: Read-only. The suite does not open a scribe session for any patient
 * appointment (none exist on the demo). The search is read-only (opens a picker).
 * Toggling Today/Week/Month only changes what is displayed.
 */
export class AiClinicalScribePage extends BasePage {
  static readonly ROUTE = '/ai-clinical-scribe';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly practiceName: Locator;
  readonly aiCockpitButton: Locator;

  // Appointments section
  readonly appointmentsHeading: Locator;
  readonly dateRangeButton: Locator;
  readonly todayToggle: Locator;
  readonly weekToggle: Locator;
  readonly monthToggle: Locator;
  readonly searchInput: Locator;
  readonly emptyState: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', {
      name: /AI Clinical Scribe \+ Orchestration/i,
      level: 1,
    });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.appointmentsHeading = page.getByRole('heading', { name: /Today's Appointments/i });
    this.dateRangeButton = page.getByRole('button', { name: /Select date range/i });
    this.todayToggle = page.getByRole('button', { name: 'Today', exact: true });
    this.weekToggle = page.getByRole('button', { name: 'Week', exact: true });
    this.monthToggle = page.getByRole('button', { name: 'Month', exact: true });
    this.searchInput = page.getByPlaceholder('Search patient...');
    this.emptyState = page.getByText(/No appointments found/i);
  }

  /** Navigate directly to the AI Clinical Scribe route. */
  async goto() {
    await this.navigate(AiClinicalScribePage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  async selectView(view: 'Today' | 'Week' | 'Month') {
    const toggle =
      view === 'Today' ? this.todayToggle : view === 'Week' ? this.weekToggle : this.monthToggle;
    await toggle.click();
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}

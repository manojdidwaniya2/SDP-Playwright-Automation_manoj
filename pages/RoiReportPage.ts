import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * RoiReportPage - Page object for the SDP "ROI Report" page.
 *
 * Route: /roi-report (sidebar -> Growth & Acquisition). The page renders a
 * "Morning Meeting Report" with the hero heading "Yesterday, your practice ran
 * itself." (there is no h1 "ROI Report"; the page is identified by this hero and
 * the Daily/Weekly toggle + Export PDF).
 *
 * Layout: Daily/Weekly toggle, Export PDF button, hero header (date + practice),
 * two config note cards (Delivery Schedule, ROI Configuration) with deep-links
 * into Settings, a "Yesterday's ROI" section with four metric cards (Production
 * booked, Collected, Chairs filled, Needs follow-up), a "What the AI did" list,
 * and a "Needs your team today" list.
 *
 * SAFETY: Read-only. The suite NEVER clicks "Export PDF" (triggers a download) and
 * does not follow the "Settings →" deep-links. Toggling Daily/Weekly only changes
 * what is displayed. Dollar/count values vary — tests assert structure/labels.
 */
export class RoiReportPage extends BasePage {
  static readonly ROUTE = '/roi-report';

  readonly heroHeading: Locator;
  readonly reportLabel: Locator;
  readonly aiCockpitButton: Locator;

  // Toggles + actions
  readonly dailyToggle: Locator;
  readonly weeklyToggle: Locator;
  readonly exportPdfButton: Locator;

  // Sections
  readonly roiSectionHeading: Locator;
  readonly whatAiDidHeading: Locator;
  readonly needsTeamHeading: Locator;

  // Config note deep-links
  readonly emailAlertsLink: Locator;
  readonly roiReportSettingsLink: Locator;

  static readonly ROI_CARDS = [
    'Production booked',
    'Collected',
    'Chairs filled',
    'Needs follow-up',
  ];

  constructor(page: Page) {
    super(page);

    // The hero heading text varies with the practice's driving mode
    // ("Yesterday, your practice ran itself." in Full Self-Driving vs
    // "Here's what was recommended yesterday." in Recommendation mode), so match
    // either variant.
    this.heroHeading = page.getByRole('heading', {
      name: /practice ran itself|what was recommended yesterday/i,
    });
    this.reportLabel = page.getByText('Morning Meeting Report', { exact: false }).first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.dailyToggle = page.getByRole('button', { name: 'Daily', exact: true });
    this.weeklyToggle = page.getByRole('button', { name: 'Weekly', exact: true });
    this.exportPdfButton = page.getByRole('button', { name: /Export PDF/i });

    this.roiSectionHeading = page.getByRole('heading', { name: /Yesterday's ROI/i });
    this.whatAiDidHeading = page.getByRole('heading', { name: /What the AI did/i });
    this.needsTeamHeading = page.getByRole('heading', { name: /Needs your team today/i });

    this.emailAlertsLink = page.getByRole('button', { name: /Email Alerts/i });
    this.roiReportSettingsLink = page.getByRole('button', { name: /Settings → ROI Report/i });
  }

  async goto() {
    await this.navigate(RoiReportPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    // Anchor on the stable "Morning Meeting Report" label; the hero heading text
    // varies by driving mode and the sections render slightly later.
    await this.reportLabel.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.reportLabel.isVisible().catch(() => false);
  }

  async selectView(view: 'Daily' | 'Weekly') {
    const toggle = view === 'Daily' ? this.dailyToggle : this.weeklyToggle;
    await toggle.click({ force: true }).catch(() => {});
    await this.page.waitForTimeout(500);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click({ force: true }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded');
  }
}

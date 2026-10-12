import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * SettingsPage - Page object for the SDP "Settings" page.
 *
 * Route: /settings (sidebar -> Admin -> Settings). Heading is "Settings" (h1),
 * subtitle "Configure Self-Driving Practice policies".
 *
 * Layout: a left category nav with 14 sections (Practice Profile, Insurance
 * Verification, Fee Optimization, Payments (RCM), OTC Payments Mapping, Users &
 * roles, Voice Agent, Campaign Templates, Application Settings, Claim
 * Enrollments, Write-back Controls, Reputation, HMO-PPO, ROI Report) and a
 * content panel. The default "Practice Profile" section shows read-only Practice
 * Information / Account Information / PMS Information / APIs Writeback cards, an
 * editable Practice Configuration block (with a disabled Cancel/Save until a
 * change is made), Practice Branding (logo upload), and Email Alerts.
 *
 * SAFETY — MOST SENSITIVE PAGE: Strictly read-only. The suite NEVER clicks Save,
 * NEVER changes any dropdown/radio/checkbox (which would enable Save and persist
 * configuration), NEVER uploads a logo, and NEVER adds/edits/deletes an email
 * recipient. It only switches category tabs (a view change) and asserts
 * structure, labels, and the disabled state of Save.
 *
 * NOTE: category nav buttons render twice (desktop + responsive), so tab
 * locators use .first().
 */
export class SettingsPage extends BasePage {
  static readonly ROUTE = '/settings';

  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly aiCockpitButton: Locator;

  // Practice Profile read-only cards
  readonly practiceInfoHeading: Locator;
  readonly accountInfoHeading: Locator;
  readonly pmsInfoHeading: Locator;
  readonly writebackCapsHeading: Locator;
  readonly practiceConfigHeading: Locator;

  // Config form controls (asserted, never changed)
  readonly saveButton: Locator;
  readonly cancelButton: Locator;

  static readonly CATEGORIES = [
    'Practice Profile',
    'Insurance Verification',
    'Fee Optimization',
    'Payments (RCM)',
    'OTC Payments Mapping',
    'Users & roles',
    'Voice Agent',
    'Campaign Templates',
    'Application Settings',
    'Claim Enrollments',
    'Write-back Controls',
    'Reputation',
    'HMO-PPO',
    'ROI Report',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Settings', level: 1 });
    this.subtitle = page.getByText(/Configure Self-Driving Practice policies/i);
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.practiceInfoHeading = page.getByRole('heading', { name: /Practice Information/i });
    this.accountInfoHeading = page.getByRole('heading', { name: /Account Information/i });
    this.pmsInfoHeading = page.getByRole('heading', { name: /PMS Information/i });
    this.writebackCapsHeading = page.getByRole('heading', {
      name: /APIs Writeback Capabilities/i,
    });
    this.practiceConfigHeading = page.getByRole('heading', { name: /Practice Configuration/i });

    this.saveButton = page.getByRole('button', { name: 'Save', exact: true });
    this.cancelButton = page.getByRole('button', { name: 'Cancel', exact: true });
  }

  async goto() {
    await this.navigate(SettingsPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /**
   * Locator for a category nav button. The nav renders twice (desktop +
   * responsive), and the first in DOM order is hidden, so filter to the VISIBLE
   * button and match the label exactly.
   */
  categoryTab(label: string): Locator {
    return this.page
      .locator('button.settings-nav-button', { hasText: label })
      .filter({ visible: true })
      .first();
  }

  /** Switch to a settings category (view-only). */
  async openCategory(label: string) {
    await this.categoryTab(label).click({ force: true }).catch(() => {});
    await this.page.waitForTimeout(500);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click({ force: true }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded');
  }
}

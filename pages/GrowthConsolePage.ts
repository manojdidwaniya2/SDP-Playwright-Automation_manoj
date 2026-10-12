import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * GrowthConsolePage - Page object for the SDP "Growth Console" page.
 *
 * Route: /growth-console (sidebar -> Growth & Acquisition). Heading is
 * "Growth Console" (h1).
 *
 * On the demo practice the Growth Console is NOT subscribed, so the page shows a
 * marketing / upsell landing: a "not subscribed" status note, a value-prop
 * section ("Your AI command center for practice growth") with three feature
 * bullets, "See the demo" and "How it works" buttons, and an embedded demo video.
 * "How it works" opens a "Growth Console Guide" (closed via "Close settings").
 *
 * SAFETY: Read-only. The suite NEVER clicks "Start the Setup Wizard" inside the
 * guide or otherwise begins the subscription/booking-page setup. It only opens
 * and closes the guide and asserts the landing content.
 */
export class GrowthConsolePage extends BasePage {
  static readonly ROUTE = '/growth-console';

  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly aiCockpitButton: Locator;

  // Landing content
  readonly notSubscribedNote: Locator;
  readonly valuePropHeading: Locator;
  readonly seeDemoButton: Locator;
  readonly howItWorksButton: Locator;
  readonly demoVideo: Locator;

  // Guide modal
  readonly guideHeading: Locator;
  readonly guideCloseButton: Locator;

  static readonly FEATURE_BULLETS = [
    'AI-powered campaigns',
    'Branded booking page',
    'Real-time performance',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Growth Console', level: 1 });
    this.subtitle = page.getByText(/AI-driven command center for cross-platform marketing/i);
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.notSubscribedNote = page.getByText(/haven't subscribe the Growth Console/i);
    this.valuePropHeading = page.getByRole('heading', {
      name: /Your AI command center for practice growth/i,
    });
    this.seeDemoButton = page.getByRole('button', { name: /See the demo/i });
    this.howItWorksButton = page.getByRole('button', { name: /How it works/i });
    this.demoVideo = page.locator('iframe').first();

    this.guideHeading = page.getByRole('heading', { name: /Growth Console Guide/i });
    this.guideCloseButton = page.locator('button[aria-label="Close settings"]');
  }

  async goto() {
    await this.navigate(GrowthConsolePage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  async openHowItWorks() {
    await this.howItWorksButton.click({ force: true }).catch(() => {});
    await this.guideHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeGuide() {
    await this.guideCloseButton.first().click({ force: true }).catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click({ force: true }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded');
  }
}

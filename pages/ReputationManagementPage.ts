import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * ReputationManagementPage - Page object for the SDP "Reputation Management" page.
 *
 * Route: /reputation-management (sidebar -> Growth & Acquisition). Heading is
 * "Reputation Management" (h2).
 *
 * Layout: header (heading + "Demo" badge + description), subscription status
 * block (Master ID / Cust ID / Practice ID + **Create Business** button),
 * two view tabs (Dashboard / Review Inbox), "How it works" button, period/
 * platform filters, six KPI cards, and three chart panels (Rating Trend,
 * Distribution by Platform, Review Insights).
 *
 * SAFETY: The suite NEVER clicks "Create Business" (it creates a business profile
 * for the practice) and NEVER responds to a review in the Review Inbox. Switching
 * tabs and changing filters only affect what is displayed. Counts/ratings are demo
 * data, so tests assert structure/labels.
 */
export class ReputationManagementPage extends BasePage {
  static readonly ROUTE = '/reputation-management';

  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly demoBadge: Locator;
  readonly aiCockpitButton: Locator;

  /** Shown instead of the tabs/KPIs/charts when the feature is not enabled for this
   * practice ("NOT TURNED ON YET" + "Turn On Reputation Management"). Expected,
   * practice-dependent state, not a bug - tests should skip, not fail, when it's up. */
  readonly notTurnedOnBadge: Locator;

  // Actions
  readonly createBusinessButton: Locator;
  readonly howItWorksButton: Locator;

  // Tabs
  readonly dashboardTab: Locator;
  readonly reviewInboxTab: Locator;

  // Filters
  readonly periodFilter: Locator;
  readonly platformFilter: Locator;

  // Modals
  readonly howItWorksHeading: Locator;
  readonly modalCloseButton: Locator;

  // Charts
  readonly ratingTrendHeading: Locator;
  readonly distributionHeading: Locator;
  readonly reviewInsightsHeading: Locator;

  // Distribution toggle
  readonly bySentimentsButton: Locator;
  readonly byRatingsButton: Locator;

  // Review Insights toggle
  readonly complaintTopicsButton: Locator;
  readonly keywordsButton: Locator;

  static readonly STAT_CARDS = [
    'Average Rating',
    'Reviews',
    'Response Rate',
    'Avg Response Time',
    '4+ Star Reviews',
    'Negative Backlog',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: /Reputation Management/i });
    this.subtitle = page.getByText(/Monitor, respond to, and analyze reviews/i);
    this.demoBadge = page.getByText('Demo', { exact: true }).first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });
    // Real DOM text is sentence case ("Not turned on yet"); it only displays in
    // caps via CSS text-transform. Match case-insensitively so a CSS-only change
    // doesn't break this again.
    this.notTurnedOnBadge = page.getByText(/not turned on yet/i);

    this.createBusinessButton = page.getByRole('button', { name: /Create Business/i });
    this.howItWorksButton = page.getByRole('button', { name: /How it works/i });

    this.dashboardTab = page.getByRole('button', { name: 'Dashboard', exact: true });
    this.reviewInboxTab = page.getByRole('button', { name: 'Review Inbox', exact: true });

    this.periodFilter = page.getByRole('button', { name: /Last 12 Months/i });
    this.platformFilter = page.getByRole('button', { name: /All Platforms/i });

    this.howItWorksHeading = page.getByRole('heading', {
      name: /How Reputation Management works/i,
    });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');

    this.ratingTrendHeading = page.getByRole('heading', { name: /Rating Trend/i });
    this.distributionHeading = page.getByRole('heading', { name: /Distribution by Platform/i });
    this.reviewInsightsHeading = page.getByRole('heading', { name: /Review Insights/i });

    this.bySentimentsButton = page.getByRole('button', { name: 'By Sentiments' });
    this.byRatingsButton = page.getByRole('button', { name: 'By Ratings' });
    this.complaintTopicsButton = page.getByRole('button', { name: 'Complaint Topics' });
    this.keywordsButton = page.getByRole('button', { name: 'Keywords' });
  }

  async goto() {
    await this.navigate(ReputationManagementPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.first().waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.first().isVisible().catch(() => false);
  }

  /** True when the practice has Reputation Management gated off ("NOT TURNED ON YET").
   * In that state there are no tabs/KPIs/charts - only the upsell panel. Waits briefly
   * for either the gated badge or a tab/KPI to appear (whichever loads first), rather
   * than checking isVisible() instantly - the page's content below the heading loads
   * via its own request and is not guaranteed up yet right after goto()/heading-visible. */
  async isGatedOff(): Promise<boolean> {
    await Promise.race([
      this.notTurnedOnBadge.waitFor({ state: 'visible', timeout: 10_000 }),
      this.dashboardTab.waitFor({ state: 'visible', timeout: 10_000 }),
    ]).catch(() => {});
    return await this.notTurnedOnBadge.isVisible().catch(() => false);
  }

  async openHowItWorks() {
    await this.howItWorksButton.click({ force: true }).catch(() => {});
    await this.howItWorksHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeModal() {
    await this.modalCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click({ force: true }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded');
  }
}

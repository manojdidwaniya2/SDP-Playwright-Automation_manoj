import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * WebsiteBuilderPage - Page object for the SDP "Website Builder" page.
 *
 * Route: /website-builder (sidebar -> Admin). The page is organized by a tablist
 * (Dashboard / Website) rather than an h1.
 *
 * Dashboard tab: a practice banner ("amazing dental - 3" + published-address
 * note + "Edit website"), a "Take bookings from your site" card with an
 * "Add booking page" button, and a "Payment Page" (Coming soon) card.
 *
 * Website tab: a "Website Builder" heading, a "Template Gallery", and actions
 * ("Continue Edit Website", "Resume AI Build", per-template "Preview").
 *
 * SAFETY: Read-only. The suite NEVER clicks "Edit website", "Add booking page",
 * "Continue Edit Website", "Resume AI Build", or "Preview" (these open/modify or
 * publish the site builder). It only switches tabs and asserts structure.
 */
export class WebsiteBuilderPage extends BasePage {
  static readonly ROUTE = '/website-builder';

  readonly aiCockpitButton: Locator;

  // Tabs
  readonly dashboardTab: Locator;
  readonly websiteTab: Locator;

  // Dashboard tab content
  readonly practiceBannerHeading: Locator;
  readonly editWebsiteButton: Locator;
  readonly bookingsCardHeading: Locator;
  readonly addBookingPageButton: Locator;
  readonly paymentPageHeading: Locator;

  // Website tab content
  readonly websiteBuilderHeading: Locator;
  readonly templateGalleryHeading: Locator;
  readonly continueEditButton: Locator;
  readonly resumeAiBuildButton: Locator;
  readonly previewButtons: Locator;

  constructor(page: Page) {
    super(page);

    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.dashboardTab = page.getByRole('tab', { name: 'Dashboard' });
    this.websiteTab = page.getByRole('tab', { name: 'Website' });

    this.practiceBannerHeading = page.getByRole('heading', {
      name: 'amazing dental - 3',
      level: 2,
    });
    this.editWebsiteButton = page.getByRole('button', { name: /Edit website/i });
    this.bookingsCardHeading = page.getByRole('heading', { name: /Take bookings from your site/i });
    this.addBookingPageButton = page.getByRole('button', { name: /Add booking page/i });
    this.paymentPageHeading = page.getByRole('heading', { name: /Payment Page/i });

    this.websiteBuilderHeading = page.getByRole('heading', { name: /Website Builder/i });
    this.templateGalleryHeading = page.getByRole('heading', { name: /Template Gallery/i });
    this.continueEditButton = page.getByRole('button', { name: /Continue Edit Website/i });
    this.resumeAiBuildButton = page.getByRole('button', { name: /Resume AI Build/i });
    this.previewButtons = page.getByRole('button', { name: 'Preview', exact: true });
  }

  async goto() {
    await this.navigate(WebsiteBuilderPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.dashboardTab.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.dashboardTab.isVisible().catch(() => false);
  }

  async openWebsiteTab() {
    await this.websiteTab.click({ force: true }).catch(() => {});
    await this.templateGalleryHeading.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
  }

  async openDashboardTab() {
    await this.dashboardTab.click({ force: true }).catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click({ force: true }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded');
  }
}

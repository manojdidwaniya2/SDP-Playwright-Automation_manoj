import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * ClaimsPage - Page object for the SDP "Claims" page.
 *
 * Route: /claims (sidebar -> Revenue & RCM -> Claims). Page heading is "Claims".
 *
 * Layout: header (optional "Show Summary" toggle, How to Setup, Configure),
 * two tabs ("Ready to Process" / "Processed"), a toolbar (date range, editable
 * search, Expand All, Export claim), and a results region that shows either a
 * claims list or an empty-state ("No claims found").
 *
 * SAFETY: Read-only. The suite never triggers the Export claim download and
 * never processes/submits a claim. "Configure" navigates to /settings — the
 * suite only asserts the URL and changes nothing. Claim counts/amounts vary, so
 * tests assert structure/labels, not numbers.
 */
export class ClaimsPage extends BasePage {
  static readonly ROUTE = '/claims';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly showSummaryButton: Locator;
  readonly howToSetupButton: Locator;
  readonly configureButton: Locator;
  readonly practiceName: Locator;
  readonly aiCockpitButton: Locator;

  // Tabs
  readonly readyToProcessTab: Locator;
  readonly processedTab: Locator;

  // Toolbar
  readonly dateRange: Locator;
  readonly searchInput: Locator;
  readonly expandAllButton: Locator;
  readonly exportClaimButton: Locator;

  // Results
  readonly emptyState: Locator;

  // How to Setup modal
  readonly howToSetupHeading: Locator;
  readonly modalCloseButton: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Claims', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.showSummaryButton = page.getByRole('button', { name: /Show Summary|Hide Summary/ });
    this.howToSetupButton = page.getByRole('button', { name: 'How to Setup' });
    this.configureButton = page.getByRole('button', { name: 'Configure' });
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.readyToProcessTab = page.getByRole('button', { name: 'Ready to Process' });
    this.processedTab = page.getByRole('button', { name: 'Processed', exact: true });

    this.dateRange = page.getByText(/\d{2}\/\d{2}\/\d{4}\s*[–-]\s*\d{2}\/\d{2}\/\d{4}/);
    this.searchInput = page.getByPlaceholder('Search claims...');
    this.expandAllButton = page.getByRole('button', { name: /Expand All/ });
    this.exportClaimButton = page.getByRole('button', { name: /Export claim/i });

    this.emptyState = page.getByText(/No claims found/i);

    this.howToSetupHeading = page.getByRole('heading', { name: /Claims — How to Setup/ });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  /** Navigate directly to the Claims route. */
  async goto() {
    await this.navigate(ClaimsPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  async openProcessedTab() {
    await this.processedTab.click();
    await this.page.waitForTimeout(500);
  }

  async openHowToSetup() {
    await this.howToSetupButton.click();
    await this.howToSetupHeading.waitFor({ state: 'visible', timeout: 10_000 });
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

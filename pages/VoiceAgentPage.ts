import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * VoiceAgentPage - Page object for the SDP "Voice Agent" page.
 *
 * Route: /voice-agent (sidebar -> Communication -> Voice Agent). Page heading is
 * "AI Voice Agent (Call Center)".
 *
 * Layout: header (How to Setup, Configure), a date-range control, four KPI cards
 * (Calls today / Voice AI Resolution Rate / Avg handle time / Growth Console
 * Calls), three view tabs (Outbound Confirmations / Inbound Confirmations /
 * Today's Outbound Calls), a "Filter by Action" combobox, and a call table with
 * per-row "Dial" buttons. A first-visit "Voice Agent Setup Required" banner may
 * appear (Dismiss / Go to Settings).
 *
 * SAFETY — SENSITIVE: The suite NEVER clicks a row "Dial" button (it places a
 * real outbound call to a patient). "Configure" opens an INLINE settings panel;
 * the suite only opens and closes it and NEVER changes or saves any setting.
 * Changing the view tabs / action filter only affects what is displayed. Counts
 * vary daily, so tests assert structure/labels, not numbers.
 */
export class VoiceAgentPage extends BasePage {
  static readonly ROUTE = '/voice-agent';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly howToSetupButton: Locator;
  readonly configureButton: Locator;
  readonly dateRangeButton: Locator;
  readonly aiCockpitButton: Locator;

  // View tabs
  readonly outboundTab: Locator;
  readonly inboundTab: Locator;
  readonly todaysOutboundTab: Locator;

  // Table
  readonly actionFilter: Locator;
  readonly callTable: Locator;
  readonly dialButtons: Locator;

  // Setup banner
  readonly setupBannerHeading: Locator;
  readonly dismissBannerButton: Locator;

  // Modals / panels
  readonly setupGuideHeading: Locator;
  readonly configurePanelCloseButton: Locator;
  readonly setupGuideCloseButton: Locator;

  static readonly STAT_CARDS = [
    'Calls today',
    'Voice AI Resolution Rate',
    'Avg handle time',
    'Growth Console Calls',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: /AI Voice Agent \(Call Center\)/i, level: 1 });
    this.subtitle = page.getByText(/Outbound confirmations with human handoff/i);
    this.howToSetupButton = page.getByRole('button', { name: 'How to Setup' });
    this.configureButton = page.getByRole('button', { name: 'Configure' });
    this.dateRangeButton = page.getByRole('button', { name: /Select date range/i });
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.outboundTab = page.getByRole('button', { name: /Outbound: Confirmations/i });
    this.inboundTab = page.getByRole('button', { name: /Inbound: Confirmations/i });
    this.todaysOutboundTab = page.getByRole('button', { name: /Today's Outbound Calls/i });

    this.actionFilter = page.locator('select').first();
    this.callTable = page.getByRole('table').first();
    this.dialButtons = page.getByRole('button', { name: 'Dial', exact: true });

    this.setupBannerHeading = page.getByRole('heading', { name: /Voice Agent Setup Required/i });
    this.dismissBannerButton = page.getByRole('button', { name: 'Dismiss', exact: true });

    this.setupGuideHeading = page.getByRole('heading', { name: /Voice Agent Setup Guide/i });
    // The Configure inline panel and the setup guide both close via these.
    this.configurePanelCloseButton = page.locator('button[aria-label="Close"]');
    this.setupGuideCloseButton = page.getByRole('button', { name: 'Close', exact: true });
  }

  /** Navigate directly to the Voice Agent route. */
  async goto() {
    await this.navigate(VoiceAgentPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Dismiss the first-visit "Voice Agent Setup Required" banner if present. */
  async dismissSetupBanner() {
    if (await this.dismissBannerButton.isVisible().catch(() => false)) {
      await this.dismissBannerButton.click().catch(() => {});
      await this.page.waitForTimeout(300);
    }
  }

  async getActionFilterOptions(): Promise<string[]> {
    await this.actionFilter.waitFor({ state: 'visible', timeout: 15_000 });
    return await this.actionFilter.locator('option').allInnerTexts();
  }

  async openHowToSetup() {
    await this.howToSetupButton.click({ force: true }).catch(async () => {
      await this.howToSetupButton.dispatchEvent('click').catch(() => {});
    });
    await this.setupGuideHeading
      .waitFor({ state: 'visible', timeout: 10_000 })
      .catch(() => {});
  }

  async closeSetupGuide() {
    await this.setupGuideCloseButton
      .first()
      .click({ force: true })
      .catch(async () => {
        await this.setupGuideCloseButton.first().dispatchEvent('click').catch(() => {});
      });
    await this.page.waitForTimeout(400);
  }

  /** Open the inline Configure settings panel (NO settings are changed). */
  async openConfigure() {
    await this.configureButton.click();
    await this.page.waitForTimeout(600);
  }

  async closeConfigure() {
    await this.configurePanelCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    // A transient ".vg-allow" overlay can intercept the click; force past it.
    await this.aiCockpitButton
      .first()
      .click({ force: true, timeout: 10_000 })
      .catch(async () => {
        // Fallback: dispatch a native click directly on the button.
        await this.aiCockpitButton.first().dispatchEvent('click').catch(() => {});
      });
    await this.page.waitForLoadState('domcontentloaded');
  }
}

import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * AiCockpitPage - Page object for the SDP "AI Cockpit" landing page.
 *
 * Route: /ai-cockpit (the default landing after login; also reachable via the
 * "AI Cockpit" button in the classic Manual Drive header).
 *
 * The page presents the AI autonomy control surface: a hero + Safety Ladder,
 * Driving Mode selector, recommended/queued/available Agents, Extra Services,
 * Practice Performance widgets, and a Locations & Automation Status table.
 *
 * SAFETY: Everything modelled here is READ-ONLY. Changing a Safety-Ladder rung,
 * a Driving Mode, creating/advancing agents, or editing a location's mode would
 * mutate the practice's live automation, so those controls are only asserted
 * for presence — never clicked.
 */
export class AiCockpitPage extends BasePage {
  static readonly ROUTE = '/ai-cockpit';

  // Hero
  readonly heroHeading: Locator;
  readonly policyLabel: Locator;

  // Header
  readonly practiceName: Locator;
  readonly agentsCountBadge: Locator;
  readonly creditBalanceButton: Locator;
  readonly manualDriveButton: Locator;
  readonly userAvatar: Locator;

  // Driving mode / agents / sections
  readonly drivingModeHeading: Locator;
  readonly recommendingHeading: Locator;
  readonly queuedHeading: Locator;
  readonly advanceToSimulationButton: Locator;
  readonly availableAgentsHeading: Locator;
  readonly letAiHandleCheckbox: Locator;
  readonly createAgentsButton: Locator;
  readonly extraServicesHeading: Locator;
  readonly practicePerformanceHeading: Locator;
  readonly practiceHealthHeading: Locator;
  readonly forecastHeading: Locator;

  // Locations table
  readonly locationsHeading: Locator;
  readonly locationSearch: Locator;
  readonly locationsTable: Locator;

  // "Set Your Driving Mode" first-visit modal
  readonly setDrivingModeHeading: Locator;
  readonly modalCloseButton: Locator;

  // Driving-mode option labels (presence only - never clicked)
  static readonly DRIVING_MODES = [
    'AR Balance',
    'Increase Collections',
    'Increase Production',
    'More New Patients',
    'Reduce Working Hours',
  ];

  // Safety-ladder rung labels (presence only)
  static readonly SAFETY_RUNGS = ['Off', 'Recommendation', 'Simulation', 'Full Self-Driving'];

  // Top-nav anchor labels (current cockpit redesign; "Safety Ladder" and
  // "Decisions Feed" were removed from the top nav).
  static readonly TOP_NAV = [
    'AI Cockpit',
    'This Morning',
    'Agents Board',
    'Credit Consumption',
    'Dental LLM',
  ];

  constructor(page: Page) {
    super(page);

    // The hero h1 text varies with the practice's driving mode / safety ladder,
    // e.g. "Your AI is analyzing and recommending agents" (Recommendation) vs
    // "Your AI is executing live — every action logged and reversible for 24h"
    // (Full Self-Driving). Match the stable "Your AI is …" prefix so the suite
    // is mode-agnostic.
    // Newer cockpit redesign: the h1 is "Live Atlas". Older layouts used
    // "Your AI is …" (text varies with driving mode). Match either.
    this.heroHeading = page.getByRole('heading', {
      name: /Your AI is\b|Live Atlas/i,
      level: 1,
    });
    this.policyLabel = page.getByText(/REINFORCEMENT LEARNING POLICY/i);

    this.practiceName = page.getByText('amazing dental - 3').first();
    this.agentsCountBadge = page.getByText(/\d+\s+Agents/).first();
    this.creditBalanceButton = page.getByRole('button', { name: /Credit balance/i });
    this.manualDriveButton = page.getByRole('button', { name: 'Manual Drive' });
    // Identity now shows as an avatar button with the user's initials (e.g.
    // "MA") rather than the email/name inline in the header.
    this.userAvatar = page
      .locator('header button')
      .filter({ hasText: /^[A-Z]{1,2}$/ })
      .first();

    this.drivingModeHeading = page.getByRole('heading', { name: 'Your Driving Mode' });
    this.recommendingHeading = page.getByRole('heading', { name: 'Your AI is recommending' });
    this.queuedHeading = page.getByRole('heading', { name: 'Agents Queued for Simulation' });
    this.advanceToSimulationButton = page.getByRole('button', {
      name: 'Advance to Simulation',
    });
    this.availableAgentsHeading = page.getByRole('heading', { name: 'Available Agents' });
    this.letAiHandleCheckbox = page.getByRole('checkbox', {
      name: 'Let AI handle everything for me',
    });
    this.createAgentsButton = page.getByRole('button', { name: /Create Agents & Add to Queue/ });
    this.extraServicesHeading = page.getByRole('heading', { name: 'Extra Services' });
    this.practicePerformanceHeading = page.getByRole('heading', {
      name: 'Practice Performance',
    });
    this.practiceHealthHeading = page.getByRole('heading', { name: 'Practice Health' });
    this.forecastHeading = page.getByRole('heading', { name: 'Gross Production Forecast' });

    this.locationsHeading = page.getByRole('heading', {
      name: 'Locations & Automation Status',
    });
    this.locationSearch = page.getByPlaceholder('Search location...');
    this.locationsTable = page.locator('table').first();

    this.setDrivingModeHeading = page.getByRole('heading', { name: 'Set Your Driving Mode' });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  /** Navigate directly to the AI Cockpit route. */
  async goto() {
    await this.navigate(AiCockpitPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Dismiss any first-visit modal that can appear on the AI Cockpit:
   *  - the "Meet your new AI Cockpit" welcome dialog (shown once per account),
   *    which keeps you on the cockpit via its "✨ AI Cockpit" button; and
   *  - the "Set Your Driving Mode" modal.
   *
   * Both overlay the hero and must be cleared before asserting content. Safe to
   * call when neither is shown. Never saves a driving mode.
   */
  async dismissSetDrivingModeModal() {
    // Both the "Meet your new AI Cockpit" welcome dialog and the "Set Your
    // Driving Mode" modal can overlay the hero after login, sometimes in
    // sequence and after a short animation. They can also render a backdrop
    // that intercepts normal clicks, so we clear them with a native
    // (JS-dispatched) click on the dialog's own close/dismiss control. The
    // "✨ AI Cockpit" button on the welcome dialog keeps us on the cockpit.
    const clearOnce = () =>
      this.page.evaluate(() => {
        const vis = (el: Element) => (el as HTMLElement).offsetParent !== null;
        const text = (el: Element) => (el.textContent || '').trim();

        // 1) Welcome dialog — click "✨ AI Cockpit" (stay) or its Close (×).
        const dialog =
          document.querySelector('[role="dialog"]') ||
          Array.from(document.querySelectorAll('div')).find((d) =>
            /Meet your new AI Cockpit/i.test(d.textContent || '')
          );
        const welcomeOpen = !!Array.from(document.querySelectorAll('h1,h2')).find(
          (h) => /Meet your new AI Cockpit/i.test(h.textContent || '') && vis(h)
        );
        if (welcomeOpen && dialog) {
          const btns = Array.from(dialog.querySelectorAll('button')).filter(vis);
          const stay = btns.find((b) => /AI Cockpit/i.test(text(b)));
          const close = btns.find(
            (b) => /^×$/.test(text(b)) || /close/i.test(b.getAttribute('aria-label') || '')
          );
          (stay || close || btns[0])?.click();
          return 'welcome';
        }

        // 2) "Set Your Driving Mode" modal — click its Close (×).
        const drivingOpen = !!Array.from(document.querySelectorAll('h2')).find(
          (h) => /Set Your Driving Mode/i.test(h.textContent || '') && vis(h)
        );
        if (drivingOpen) {
          const close =
            (document.querySelector('button[aria-label="Close"]') as HTMLElement) ||
            Array.from(document.querySelectorAll('button')).find(
              (b) => /^×$/.test(text(b)) && vis(b)
            );
          (close as HTMLElement | undefined)?.click();
          return 'driving';
        }
        return 'none';
      });

    // Exit only once the hero is actually unobscured (success), not merely
    // because no modal was seen on an early poll (the modals animate in a beat
    // after login). Keep clearing on every tick until the hero is visible.
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      await clearOnce().catch(() => 'none');
      await this.page.waitForTimeout(500);

      const heroVisible = await this.page
        .evaluate(() =>
          Array.from(document.querySelectorAll('h1')).some(
            (h) =>
              /Your AI is\b|Live Atlas/i.test(h.textContent || '') &&
              (h as HTMLElement).offsetParent !== null
          )
        )
        .catch(() => false);

      const modalOpen = await this.page
        .evaluate(() =>
          Array.from(document.querySelectorAll('h1,h2')).some(
            (h) =>
              /Meet your new AI Cockpit|Set Your Driving Mode/i.test(h.textContent || '') &&
              (h as HTMLElement).offsetParent !== null
          )
        )
        .catch(() => false);

      if (heroVisible && !modalOpen) return;
    }
  }

  /** True when the hero heading is visible (page rendered). */
  async isLoaded(): Promise<boolean> {
    return await this.heroHeading.isVisible().catch(() => false);
  }

  /** Column header text of the Locations table. */
  async getLocationsColumns(): Promise<string[]> {
    const headers = this.locationsTable.locator('thead th');
    await headers.first().waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    return await headers.allInnerTexts();
  }

  /** Number of location rows currently rendered. */
  async getLocationRowCount(): Promise<number> {
    return await this.locationsTable.locator('tbody tr').count();
  }

  /** Switch to the classic Manual Drive dashboard (reversible navigation). */
  async goToManualDrive() {
    // A cockpit modal overlay can linger and intercept the header click, so
    // clear any modal first, then click (with a forced fallback).
    await this.dismissSetDrivingModeModal();
    await this.manualDriveButton.click({ timeout: 8_000 }).catch(async () => {
      await this.manualDriveButton.click({ force: true }).catch(() => {});
    });
    await this.page.waitForLoadState('domcontentloaded');
  }
}

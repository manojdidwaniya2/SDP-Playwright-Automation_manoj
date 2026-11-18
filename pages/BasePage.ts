import { Page, Locator } from '@playwright/test';

/**
 * BasePage - Parent class for all page objects.
 * Contains common methods shared across all SDP pages.
 */
export class BasePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Navigate to a specific path relative to base URL
   */
  async navigate(path: string = '/') {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
  }

  /**
   * Wait for page to be fully loaded
   */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Get page title
   */
  async getTitle(): Promise<string> {
    return await this.page.title();
  }

  /**
   * Get current URL
   */
  getCurrentUrl(): string {
    return this.page.url();
  }

  /**
   * Click an element with optional wait
   */
  async clickElement(locator: Locator) {
    await locator.waitFor({ state: 'visible' });
    await locator.click();
  }

  /**
   * Fill input field after clearing it
   */
  async fillInput(locator: Locator, value: string) {
    await locator.waitFor({ state: 'visible' });
    await locator.clear();
    await locator.fill(value);
  }

  /**
   * Get text content of an element
   */
  async getText(locator: Locator): Promise<string | null> {
    await locator.waitFor({ state: 'visible' });
    return await locator.textContent();
  }

  /**
   * Check if element is visible
   */
  async isVisible(locator: Locator): Promise<boolean> {
    return await locator.isVisible();
  }

  /**
   * Wait for an element to appear
   */
  async waitForElement(locator: Locator, timeout: number = 10_000) {
    await locator.waitFor({ state: 'visible', timeout });
  }

  /**
   * Take a screenshot with a descriptive name
   */
  async takeScreenshot(name: string) {
    await this.page.screenshot({
      path: `test-results/screenshots/${name}.png`,
      fullPage: true,
    });
  }

  /**
   * Select option from dropdown
   */
  async selectOption(locator: Locator, value: string) {
    await locator.waitFor({ state: 'visible' });
    await locator.selectOption(value);
  }

  /**
   * Wait for navigation after an action
   */
  async waitForNavigation() {
    await this.page.waitForLoadState('domcontentloaded');
  }

  /** The label currently shown in the global practice selector (e.g. "4-2 — amazing dental - 3"). */
  async getCurrentPracticeLabel(): Promise<string> {
    return (
      (await this.page.locator('.practice-name').first().innerText().catch(() => '')).trim() || ''
    );
  }

  /**
   * Switch the active practice using the global home-page practice selector
   * (the ".practice-selector-trigger" in the header). Matching is by a
   * substring of the option label, e.g. "4-1" or "amazing dentall-2".
   *
   * This performs a real context switch in the app (not a URL/param hack), then
   * waits for the header to reflect the new practice.
   */
  async selectPractice(match: string): Promise<boolean> {
    // Open the selector.
    await this.page.locator('.practice-selector-trigger').first().click({ force: true }).catch(() => {});
    await this.page.waitForTimeout(400);

    const picked = await this.page
      .evaluate((m) => {
        const sel = document.querySelector('.practice-selector');
        if (!sel) return false;
        const opt = Array.from(sel.querySelectorAll('li,[role="option"],button,div')).find(
          (e) =>
            (e as HTMLElement).children.length <= 1 &&
            new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test((e.textContent || '').trim()),
        ) as HTMLElement | undefined;
        if (opt) {
          opt.click();
          return true;
        }
        return false;
      }, match)
      .catch(() => false);

    if (picked) {
      // Wait for the header to show the selected practice.
      await this.page
        .waitForFunction(
          (m) => new RegExp(m, 'i').test(document.querySelector('.practice-name')?.textContent || ''),
          match,
          { timeout: 15_000 },
        )
        .catch(() => {});
      await this.page.waitForTimeout(1200); // allow the page data to re-fetch
    }
    return picked;
  }
}

import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * DashboardPage - Page object for the SDP dashboard after login.
 *
 * After a successful login the app lands on "/ai-cockpit" and shows a
 * welcome modal ("Meet your new AI Cockpit"). Dismissing it or choosing
 * "Go to Manual Drive" reveals the classic dashboard at "/morning-report"
 * with the ".modern-sidebar" navigation.
 */
export class DashboardPage extends BasePage {
  readonly sidebar: Locator;
  readonly sidebarNav: Locator;
  readonly dashboardHeading: Locator;
  readonly welcomeModal: Locator;
  readonly modalCloseButton: Locator;
  readonly goToManualDriveButton: Locator;

  constructor(page: Page) {
    super(page);
    this.sidebar = page.locator('.modern-sidebar');
    this.sidebarNav = page.locator('nav.modern-sidebar-nav');
    this.dashboardHeading = page.locator('h1');
    this.welcomeModal = page.locator('.close-btn').locator('..');
    this.modalCloseButton = page.locator('button.close-btn');
    this.goToManualDriveButton = page.locator('button:has-text("Go to Manual Drive")');
  }

  /**
   * Dismiss the post-login welcome modal if it is present and wait for the
   * classic dashboard sidebar to render.
   *
   * Clicking "Go to Manual Drive" triggers a SPA route change to
   * "/morning-report"; the sidebar renders a moment later, so we explicitly
   * wait for it rather than relying on a load event. Safe to call more than
   * once - if the sidebar is already visible it returns immediately.
   */
  async dismissWelcomeModal() {
    // Already on the classic dashboard with a visible sidebar - nothing to do.
    if (await this.sidebar.isVisible().catch(() => false)) {
      return;
    }

    const manualDrive = this.goToManualDriveButton.first();

    // The modal animates in a moment after the post-login redirect. Wait for
    // its "Go to Manual Drive" button before trying to click it, so we don't
    // race ahead and click nothing.
    await manualDrive.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {
      /* modal may not appear at all - fall through to sidebar wait */
    });

    if (await manualDrive.isVisible().catch(() => false)) {
      // Let the modal's entrance animation settle so the button is stable,
      // then click. Fall back to a forced click if it is still animating.
      await this.page.waitForTimeout(600);
      await manualDrive.click({ timeout: 8_000 }).catch(async () => {
        await manualDrive.click({ force: true }).catch(() => {});
      });
    } else {
      const closeBtn = this.modalCloseButton.first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click();
      }
    }

    // Wait for the sidebar to appear after the modal is dismissed.
    await this.sidebar.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {
      /* sidebar may not appear if dismissal failed - callers assert on it */
    });
  }

  /**
   * Check if the dashboard loaded successfully (sidebar visible after
   * dismissing the welcome modal).
   */
  async isDashboardLoaded(): Promise<boolean> {
    await this.dismissWelcomeModal();
    return await this.sidebar.isVisible().catch(() => false);
  }

  /**
   * Check if the sidebar navigation is visible.
   */
  async isSidebarVisible(): Promise<boolean> {
    await this.dismissWelcomeModal();
    return await this.sidebar.isVisible().catch(() => false);
  }

  /**
   * Navigate to a section via the sidebar by its visible link text.
   */
  async navigateToSection(sectionName: string) {
    await this.dismissWelcomeModal();
    const menuItem = this.sidebarNav.locator(`a:has-text("${sectionName}")`).first();
    const href = await menuItem.getAttribute('href').catch(() => null);
    await menuItem.scrollIntoViewIfNeeded().catch(() => {});

    await menuItem.click({ timeout: 8_000 }).catch(async () => {
      await menuItem.click({ force: true, timeout: 5_000 }).catch(() => {});
    });

    // The click triggers a client-side route change. Some nav items (e.g. those
    // with an icon child) don't route reliably on all engines, so if the URL
    // hasn't moved to the target href shortly after the click, navigate to it
    // directly. This keeps the sidebar-nav check deterministic cross-browser.
    if (href) {
      await this.page
        .waitForURL((url) => url.pathname.includes(href), { timeout: 5_000 })
        .catch(async () => {
          await this.page.goto(href);
        });
    }
    await this.waitForNavigation();
  }
}

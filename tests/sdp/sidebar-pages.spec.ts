import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { SIDEBAR_PAGES } from '../../pages/sidebarPages';

/**
 * SDP Post-Login Pages — Regression Suite
 * ============================================================================
 * Data-driven smoke/regression coverage for every page reachable after login
 * (AI Cockpit + the Manual Drive sidebar pages), sourced from
 * pages/sidebarPages.ts.
 *
 * Per page (authenticated):
 *   - loads at its route (no bounce to /login)
 *   - its identifier text is visible
 *   - the sidebar/nav is present
 *   - renders a table where expected (spot check)
 *
 * Plus cross-cutting checks:
 *   - each protected route redirects to /login when unauthenticated
 *   - a page reached via the sidebar links (not URL) loads correctly
 *   - session persists across a reload
 *
 * SAFETY: read-only. No forms are saved, no agents run, no settings changed.
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function login(page: Page): Promise<void> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);
  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal();
}

/** Escape a string for use inside a RegExp (routes contain no specials, but be safe). */
function routeRegex(route: string): RegExp {
  return new RegExp(route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}

// ---------------------------------------------------------------------------
// Authenticated per-page checks
// ---------------------------------------------------------------------------
test.describe('Post-login pages - authenticated', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  for (const def of SIDEBAR_PAGES) {
    test(`${def.name} (${def.route}) loads with its content and sidebar`, { tag: '@smoke' }, async ({
      page,
    }) => {
      await page.goto(def.route);
      await page.waitForLoadState('domcontentloaded');

      // Did not bounce to /login.
      await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
      // Landed on the expected route.
      await expect(page).toHaveURL(routeRegex(def.route), { timeout: 20_000 });

      // Identifier text is visible (first match — some strings appear more than once).
      await expect(page.getByText(def.identifier).first()).toBeVisible({
        timeout: 20_000,
      });

      // Sidebar navigation is present.
      await expect(page.locator('nav').first()).toBeVisible();

      // Spot check: pages expected to have a data table render one.
      if (def.hasTable) {
        await expect(page.locator('table').first()).toBeVisible({ timeout: 20_000 });
      }
    });
  }
});

// ---------------------------------------------------------------------------
// Sidebar navigation (reach pages by clicking links, not typing URLs)
// ---------------------------------------------------------------------------
test.describe('Post-login pages - sidebar navigation', () => {
  test('navigating via sidebar links opens the correct pages', { tag: '@smoke' }, async ({ page }) => {
    await login(page);
    const dashboard = new DashboardPage(page);

    // A representative spread across the sidebar groups.
    const viaNav = SIDEBAR_PAGES.filter((p) =>
      ['Smart Scheduling', 'Claims', 'Voice Agent', 'Growth Console', 'Settings'].includes(
        p.name
      )
    );

    for (const def of viaNav) {
      await dashboard.navigateToSection(def.navText as string);
      await expect(page).toHaveURL(routeRegex(def.route), { timeout: 20_000 });
      await expect(page.getByText(def.identifier).first()).toBeVisible({
        timeout: 20_000,
      });
    }
  });

  test('session persists across a page reload', { tag: '@smoke' }, async ({ page }) => {
    await login(page);
    await page.goto('/patients');
    await expect(page).toHaveURL(/\/patients/, { timeout: 20_000 });
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  });
});

// ---------------------------------------------------------------------------
// Auth guard: protected routes redirect to /login when unauthenticated
// ---------------------------------------------------------------------------
test.describe('Post-login pages - auth guard (unauthenticated)', () => {
  // Exclude the SPA landing route; assert on the true protected sidebar pages.
  const protectedPages = SIDEBAR_PAGES.filter((p) => p.route !== '/ai-cockpit');

  for (const def of protectedPages) {
    test(`${def.name} (${def.route}) redirects to /login when unauthenticated`, async ({
      page,
    }) => {
      await page.goto(def.route);
      await page.waitForLoadState('domcontentloaded');
      await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
    });
  }
});

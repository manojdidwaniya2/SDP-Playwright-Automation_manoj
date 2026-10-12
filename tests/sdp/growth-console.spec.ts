import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { GrowthConsolePage } from '../../pages/GrowthConsolePage';

/**
 * SDP Growth Console — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Growth Console page (/growth-console).
 *
 * On the demo practice the Growth Console is NOT subscribed, so the page shows a
 * marketing/upsell landing with a demo video and a "How it works" guide.
 *
 * SAFETY: The suite NEVER clicks "Start the Setup Wizard" or otherwise begins the
 * subscription / booking-page setup. It only opens and closes the guide and
 * asserts the landing content.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. Not-subscribed landing
 *   D. Feature bullets
 *   E. Demo video & actions
 *   F. How it works guide
 *   G. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenGrowth(page: Page): Promise<GrowthConsolePage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const growth = new GrowthConsolePage(page);
  await growth.goto();
  return growth;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Growth Console - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(GrowthConsolePage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Growth Console', async ({ page }) => {
    const growth = await loginAndOpenGrowth(page);
    await expect(page).toHaveURL(/\/growth-console/);
    await expect(growth.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle description is present', async ({ page }) => {
    const growth = await loginAndOpenGrowth(page);
    await expect(growth.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Growth Console - authenticated views', () => {
  let growth: GrowthConsolePage;

  test.beforeEach(async ({ page }) => {
    growth = await loginAndOpenGrowth(page);
    await expect(growth.heading).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: page heading reads "Growth Console"', async () => {
      await expect(growth.heading).toBeVisible();
    });
  });

  // --- Group C — Not-subscribed landing ---
  test.describe('Not-subscribed landing (Group C)', () => {
    test('C1: not-subscribed status note is shown', async () => {
      await expect(growth.notSubscribedNote).toBeVisible();
    });

    test('C2: value-proposition heading is shown', async () => {
      await expect(growth.valuePropHeading).toBeVisible();
    });
  });

  // --- Group D — Feature bullets ---
  test.describe('Feature bullets (Group D)', () => {
    for (const bullet of GrowthConsolePage.FEATURE_BULLETS) {
      test(`D: feature "${bullet}" is present`, async ({ page }) => {
        await expect(page.getByText(bullet, { exact: false }).first()).toBeVisible();
      });
    }
  });

  // --- Group E — Demo video & actions ---
  test.describe('Demo video & actions (Group E)', () => {
    test('E1: demo video iframe is present', async () => {
      await expect(growth.demoVideo).toBeVisible();
    });

    test('E2: See the demo button is present', async () => {
      await expect(growth.seeDemoButton).toBeVisible();
    });

    test('E3: How it works button is present and enabled', async () => {
      await expect(growth.howItWorksButton).toBeVisible();
      await expect(growth.howItWorksButton).toBeEnabled();
    });
  });

  // --- Group F — How it works guide ---
  test.describe('How it works guide (Group F)', () => {
    test('F1: How it works opens the Growth Console Guide', async () => {
      await growth.openHowItWorks();
      await expect(growth.guideHeading).toBeVisible();
    });

    test('F2: Guide closes back to the page (setup NOT started)', async () => {
      await growth.openHowItWorks();
      await growth.closeGuide();
      await expect(growth.heading).toBeVisible();
    });
  });

  // --- Group G — Navigation ---
  test.describe('Navigation (Group G)', () => {
    test('G1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await growth.aiCockpitButton.first().isVisible().catch(() => false)) {
        await growth.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

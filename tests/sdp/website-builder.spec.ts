import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { WebsiteBuilderPage } from '../../pages/WebsiteBuilderPage';

/**
 * SDP Website Builder — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Website Builder page (/website-builder).
 *
 * SAFETY: The suite NEVER clicks "Edit website", "Add booking page",
 * "Continue Edit Website", "Resume AI Build", or "Preview" (these open/modify or
 * publish the site builder). It only switches tabs and asserts structure.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Tabs
 *   C. Dashboard tab content
 *   D. Website tab content
 *   E. Safety (builder actions)
 *   F. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenBuilder(page: Page): Promise<WebsiteBuilderPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const builder = new WebsiteBuilderPage(page);
  await builder.goto();
  return builder;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Website Builder - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(WebsiteBuilderPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Website Builder', async ({ page }) => {
    const builder = await loginAndOpenBuilder(page);
    await expect(page).toHaveURL(/\/website-builder/);
    await expect(builder.dashboardTab).toBeVisible({ timeout: 20_000 });
  });

  test('A3: practice banner heading is shown on the Dashboard tab', async ({ page }) => {
    const builder = await loginAndOpenBuilder(page);
    await expect(builder.practiceBannerHeading).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Website Builder - authenticated views', () => {
  let builder: WebsiteBuilderPage;

  test.beforeEach(async ({ page }) => {
    builder = await loginAndOpenBuilder(page);
    await expect(builder.dashboardTab).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Tabs ---
  test.describe('Tabs (Group B)', () => {
    test('B1: Dashboard tab is present', async () => {
      await expect(builder.dashboardTab).toBeVisible();
    });

    test('B2: Website tab is present', async () => {
      await expect(builder.websiteTab).toBeVisible();
    });

    test('B3: switching tabs keeps the page stable', async () => {
      await builder.openWebsiteTab();
      await expect(builder.websiteTab).toBeVisible();
      await builder.openDashboardTab();
      await expect(builder.dashboardTab).toBeVisible();
    });
  });

  // --- Group C — Dashboard tab content ---
  test.describe('Dashboard tab content (Group C)', () => {
    test('C1: practice banner heading is visible', async () => {
      await expect(builder.practiceBannerHeading).toBeVisible();
    });

    test('C2: "Take bookings from your site" card is present', async () => {
      await expect(builder.bookingsCardHeading).toBeVisible();
    });

    test('C3: "Payment Page" (Coming soon) card is present', async () => {
      await expect(builder.paymentPageHeading).toBeVisible();
    });
  });

  // --- Group D — Website tab content ---
  test.describe('Website tab content (Group D)', () => {
    test('D1: Website tab shows the Template Gallery', async () => {
      await builder.openWebsiteTab();
      await expect(builder.templateGalleryHeading).toBeVisible();
    });

    test('D2: Website Builder heading is present on the Website tab', async () => {
      await builder.openWebsiteTab();
      await expect(builder.websiteBuilderHeading).toBeVisible();
    });

    test('D3: template Preview actions are present', async () => {
      await builder.openWebsiteTab();
      await expect(builder.previewButtons.first()).toBeVisible();
    });
  });

  // --- Group E — Safety (builder actions) ---
  test.describe('Safety (Group E)', () => {
    test('E1: Edit website button is present but NOT clicked', async () => {
      await expect(builder.editWebsiteButton.first()).toBeVisible();
    });

    test('E2: Add booking page button is present but NOT clicked', async () => {
      await expect(builder.addBookingPageButton.first()).toBeVisible();
    });

    test('E3: Website-tab build actions are present but NOT clicked', async () => {
      await builder.openWebsiteTab();
      // Continue Edit Website / Resume AI Build open/modify the builder — assert
      // presence only.
      const continueVisible = await builder.continueEditButton
        .first()
        .isVisible()
        .catch(() => false);
      const resumeVisible = await builder.resumeAiBuildButton
        .first()
        .isVisible()
        .catch(() => false);
      expect(continueVisible || resumeVisible).toBeTruthy();
    });
  });

  // --- Group F — Navigation ---
  test.describe('Navigation (Group F)', () => {
    test('F1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await builder.aiCockpitButton.first().isVisible().catch(() => false)) {
        await builder.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

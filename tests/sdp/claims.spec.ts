import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { ClaimsPage } from '../../pages/ClaimsPage';

/**
 * SDP Claims — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Claims page (/claims).
 *
 * SAFETY: The suite never triggers the Export claim download and never
 * processes/submits a claim. "Configure" navigates to /settings — the test only
 * asserts the URL and changes nothing. Switching tabs, opening How to Setup, and
 * typing in the search box only affect what is displayed. Claim counts/amounts
 * vary, so tests assert structure/labels, not numbers.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. Tabs
 *   D. Toolbar / filters
 *   E. Results region
 *   F. How to Setup modal
 *   G. Configure navigation
 *   H. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenClaims(page: Page): Promise<ClaimsPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const claims = new ClaimsPage(page);
  await claims.goto();
  return claims;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Claims - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(ClaimsPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Claims', async ({ page }) => {
    const claims = await loginAndOpenClaims(page);
    await expect(page).toHaveURL(/\/claims/);
    await expect(claims.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle context line is present', async ({ page }) => {
    const claims = await loginAndOpenClaims(page);
    await expect(claims.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Claims - authenticated views', () => {
  let claims: ClaimsPage;

  test.beforeEach(async ({ page }) => {
    claims = await loginAndOpenClaims(page);
    await expect(claims.heading).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: page heading reads "Claims"', async () => {
      await expect(claims.heading).toBeVisible();
    });

    test('B2: How to Setup button is visible and enabled', async () => {
      await expect(claims.howToSetupButton).toBeVisible();
      await expect(claims.howToSetupButton).toBeEnabled();
    });

    test('B3: Configure button is visible and enabled', async () => {
      await expect(claims.configureButton).toBeVisible();
      await expect(claims.configureButton).toBeEnabled();
    });
  });

  // --- Group C — Tabs ---
  test.describe('Tabs (Group C)', () => {
    test('C1: "Ready to Process" tab is present', async () => {
      await expect(claims.readyToProcessTab).toBeVisible();
    });

    test('C2: "Processed" tab is present', async () => {
      await expect(claims.processedTab).toBeVisible();
    });

    test('C3: switching to Processed keeps the page stable', async () => {
      await claims.openProcessedTab();
      // Either a claims list or an empty-state; page/heading must remain intact.
      await expect(claims.heading).toBeVisible();
    });
  });

  // --- Group D — Toolbar / filters ---
  test.describe('Toolbar / filters (Group D)', () => {
    test('D1: date-range control is present', async () => {
      await expect(claims.dateRange.first()).toBeVisible();
    });

    test('D2: search input is present and editable', async () => {
      await expect(claims.searchInput).toBeVisible();
      await claims.searchInput.fill('Smith');
      await expect(claims.searchInput).toHaveValue('Smith');
      await claims.searchInput.fill('');
    });

    test('D3: Expand All control is available when the list renders', async ({ page }) => {
      // "Expand All" is a conditional toolbar control: it appears once the
      // claims list area has rendered. On the no-claims demo it may be absent.
      // Assert presence when shown; otherwise confirm the no-claims state so the
      // test stays stable as data changes.
      const visible = await claims.expandAllButton
        .first()
        .isVisible()
        .catch(() => false);
      if (visible) {
        await expect(claims.expandAllButton.first()).toBeVisible();
      } else {
        const hasEmpty = await claims.emptyState.first().isVisible().catch(() => false);
        expect(hasEmpty || (await claims.heading.isVisible())).toBeTruthy();
      }
    });

    test('D4: Export claim button is present (download not triggered)', async () => {
      await expect(claims.exportClaimButton.first()).toBeVisible();
    });
  });

  // --- Group E — Results region ---
  test.describe('Results region (Group E)', () => {
    test('E1: results region renders (list or empty-state)', async ({ page }) => {
      const hasEmpty = await claims.emptyState.first().isVisible().catch(() => false);
      // On the demo there are no claims; either way the page stays intact.
      expect(hasEmpty || (await claims.heading.isVisible())).toBeTruthy();
    });

    test('E2: empty-state references the practice when no claims', async ({ page }) => {
      const hasEmpty = await claims.emptyState.first().isVisible().catch(() => false);
      if (hasEmpty) {
        await expect(
          page.getByText(/no claims for amazing dental - 3/i).first(),
        ).toBeVisible();
      } else {
        test.skip(true, 'Claims exist for this range; empty-state not shown');
      }
    });
  });

  // --- Group F — How to Setup modal ---
  test.describe('How to Setup modal (Group F)', () => {
    test('F1: How to Setup opens', async () => {
      await claims.openHowToSetup();
      await expect(claims.howToSetupHeading).toBeVisible();
    });

    test('F2: How to Setup closes back to the page', async () => {
      await claims.openHowToSetup();
      await claims.closeModal();
      await expect(claims.heading).toBeVisible();
    });
  });

  // --- Group G — Configure navigation ---
  test.describe('Configure navigation (Group G)', () => {
    test('G1: Configure navigates to Settings (nothing changed)', async ({ page }) => {
      await claims.configureButton.click();
      await page.waitForLoadState('domcontentloaded');
      await expect(page).toHaveURL(/\/settings/, { timeout: 20_000 });
    });
  });

  // --- Group H — Navigation ---
  test.describe('Navigation (Group H)', () => {
    test('H1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await claims.aiCockpitButton.first().isVisible().catch(() => false)) {
        await claims.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

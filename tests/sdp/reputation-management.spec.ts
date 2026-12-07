import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { ReputationManagementPage } from '../../pages/ReputationManagementPage';

/**
 * SDP Reputation Management — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Reputation Management page
 * (/reputation-management).
 *
 * SAFETY: The suite NEVER clicks "Create Business" (creates a business profile)
 * and NEVER responds to a review in the Review Inbox. Switching tabs, changing
 * filters, and toggling chart views only affect what is displayed. Counts/ratings
 * are demo data — tests assert structure/labels.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. KPI Stat Cards
 *   D. Tabs
 *   E. Filters
 *   F. Charts
 *   G. Review Insights toggles
 *   H. Safety
 *   I. How it works modal
 *   J. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenRepMgmt(page: Page): Promise<ReputationManagementPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const rep = new ReputationManagementPage(page);
  await rep.goto();
  return rep;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Reputation Mgmt - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(ReputationManagementPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Reputation Management', async ({ page }) => {
    const rep = await loginAndOpenRepMgmt(page);
    await expect(page).toHaveURL(/\/reputation-management/);
    await expect(rep.heading.first()).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle description is present', async ({ page }) => {
    const rep = await loginAndOpenRepMgmt(page);
    await expect(rep.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Reputation Mgmt - authenticated views', () => {
  let rep: ReputationManagementPage;

  test.beforeEach(async ({ page }) => {
    rep = await loginAndOpenRepMgmt(page);
    await expect(rep.heading.first()).toBeVisible({ timeout: 20_000 });
    // Reputation Management is a per-practice toggle. When it's off, the page shows
    // only an upsell panel ("NOT TURNED ON YET" / "Turn On Reputation Management") -
    // no tabs, KPIs, filters, charts, or Create Business button. That is an expected,
    // practice-dependent state (confirmed, not a bug), so every test below that needs
    // those elements skips cleanly instead of failing when the feature is gated off.
    test.skip(await rep.isGatedOff(), 'Reputation Management is not turned on for this practice right now');
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: heading reads "Reputation Management"', async () => {
      await expect(rep.heading.first()).toBeVisible();
    });

    test('B2: "Demo" badge is visible', async () => {
      await expect(rep.demoBadge).toBeVisible();
    });

    test('B3: How it works button is visible and enabled', async () => {
      await expect(rep.howItWorksButton).toBeVisible();
      await expect(rep.howItWorksButton).toBeEnabled();
    });
  });

  // --- Group C — KPI Stat Cards ---
  test.describe('KPI Stat Cards (Group C)', () => {
    for (const label of ReputationManagementPage.STAT_CARDS) {
      test(`C: stat card "${label}" is present`, async ({ page }) => {
        await expect(page.getByText(label, { exact: false }).first()).toBeVisible();
      });
    }
  });

  // --- Group D — Tabs ---
  test.describe('Tabs (Group D)', () => {
    test('D1: Dashboard tab is present', async () => {
      await expect(rep.dashboardTab).toBeVisible();
    });

    test('D2: Review Inbox tab is present', async () => {
      await expect(rep.reviewInboxTab).toBeVisible();
    });

    test('D3: switching to Review Inbox keeps the page stable', async () => {
      await rep.reviewInboxTab.click({ force: true }).catch(() => {});
      await expect(rep.heading.first()).toBeVisible();
    });

    test('D4: switching back to Dashboard keeps the page stable', async () => {
      await rep.reviewInboxTab.click({ force: true }).catch(() => {});
      await rep.dashboardTab.click({ force: true }).catch(() => {});
      await expect(rep.heading.first()).toBeVisible();
    });
  });

  // --- Group E — Filters ---
  test.describe('Filters (Group E)', () => {
    test('E1: Period filter is present', async () => {
      await expect(rep.periodFilter.first()).toBeVisible();
    });

    test('E2: Platform filter is present', async () => {
      await expect(rep.platformFilter.first()).toBeVisible();
    });
  });

  // --- Group F — Charts ---
  test.describe('Charts (Group F)', () => {
    test('F1: Rating Trend chart heading is visible', async () => {
      await expect(rep.ratingTrendHeading).toBeVisible();
    });

    test('F2: Distribution by Platform chart heading is visible', async () => {
      await expect(rep.distributionHeading).toBeVisible();
    });

    test('F3: Review Insights heading is visible', async () => {
      await expect(rep.reviewInsightsHeading).toBeVisible();
    });
  });

  // --- Group G — Chart toggle buttons ---
  test.describe('Chart toggles (Group G)', () => {
    test('G1: By Sentiments / By Ratings toggle is present', async () => {
      await expect(rep.bySentimentsButton).toBeVisible();
      await expect(rep.byRatingsButton).toBeVisible();
    });

    test('G2: Complaint Topics / Keywords toggle is present', async () => {
      await expect(rep.complaintTopicsButton).toBeVisible();
      await expect(rep.keywordsButton).toBeVisible();
    });

    test('G3: toggling By Ratings keeps the page stable', async () => {
      await rep.byRatingsButton.click({ force: true }).catch(() => {});
      await expect(rep.distributionHeading).toBeVisible();
    });

    test('G4: toggling Keywords keeps the page stable', async () => {
      await rep.keywordsButton.click({ force: true }).catch(() => {});
      await expect(rep.reviewInsightsHeading).toBeVisible();
    });
  });

  // --- Group H — Safety ---
  test.describe('Safety (Group H)', () => {
    test('H1: Create Business button is present but NOT clicked', async () => {
      // Creates a real business profile — NEVER click.
      await expect(rep.createBusinessButton.first()).toBeVisible();
    });
  });

  // --- Group I — How it works modal ---
  test.describe('How it works modal (Group I)', () => {
    test('I1: How it works opens', async () => {
      await rep.openHowItWorks();
      await expect(rep.howItWorksHeading).toBeVisible();
    });

    test('I2: How it works closes back to the page', async () => {
      await rep.openHowItWorks();
      await rep.closeModal();
      await expect(rep.heading.first()).toBeVisible();
    });
  });

  // --- Group J — Navigation ---
  test.describe('Navigation (Group J)', () => {
    test('J1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await rep.aiCockpitButton.first().isVisible().catch(() => false)) {
        await rep.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

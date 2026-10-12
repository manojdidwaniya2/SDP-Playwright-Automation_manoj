import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { TreatmentPlansPage } from '../../pages/TreatmentPlansPage';

/**
 * SDP Treatment Plans — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Treatment Plans page (/treatment). The page
 * heading is "Treatment Plan Analysis".
 *
 * SAFETY: Opening the How to Use modal, the Edit Filters panel, and changing
 * the Category select only affect what is displayed. The suite verifies that
 * "Send Follow-Up" exists but NEVER clicks it (it sends a real outreach), and
 * never triggers the Export CSV download. Dollar/percent values and funnel
 * counts vary daily, so tests assert structure/labels, not numeric values.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. KPI Stat Cards
 *   D. Treatment Funnel
 *   E. High-Value Opportunities (filters)
 *   F. Actions (safety)
 *   G. How to Use Modal
 *   H. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenTreatment(page: Page): Promise<TreatmentPlansPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const treatment = new TreatmentPlansPage(page);
  await treatment.goto();
  return treatment;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Treatment Plans - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(TreatmentPlansPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Treatment Plans', async ({ page }) => {
    const treatment = await loginAndOpenTreatment(page);
    await expect(page).toHaveURL(/\/treatment/);
    await expect(treatment.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle context line is present', async ({ page }) => {
    const treatment = await loginAndOpenTreatment(page);
    await expect(treatment.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Treatment Plans - authenticated views', () => {
  let treatment: TreatmentPlansPage;

  test.beforeEach(async ({ page }) => {
    treatment = await loginAndOpenTreatment(page);
    await expect(treatment.heading).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: page heading reads "Treatment Plan Analysis"', async () => {
      await expect(treatment.heading).toBeVisible();
    });

    test('B2: How to Use button is visible and enabled', async () => {
      await expect(treatment.howToUseButton).toBeVisible();
      await expect(treatment.howToUseButton).toBeEnabled();
    });

    test('B3: practice name is shown in the context header', async () => {
      await expect(treatment.practiceName).toBeVisible();
    });
  });

  // --- Group C — KPI Stat Cards ---
  test.describe('KPI Stat Cards (Group C)', () => {
    for (const label of TreatmentPlansPage.STAT_CARDS) {
      test(`C: stat card "${label}" is present`, async ({ page }) => {
        await expect(page.getByText(label, { exact: false }).first()).toBeVisible();
      });
    }
  });

  // --- Group D — Treatment Funnel ---
  test.describe('Treatment Funnel (Group D)', () => {
    test('D1: funnel heading is visible', async () => {
      await expect(treatment.funnelHeading).toBeVisible();
    });

    for (const stage of TreatmentPlansPage.FUNNEL_STAGES) {
      test(`D: funnel stage "${stage}" is present`, async ({ page }) => {
        await expect(page.getByText(stage, { exact: false }).first()).toBeVisible();
      });
    }
  });

  // --- Group E — High-Value Opportunities (filters) ---
  test.describe('High-Value Opportunities (Group E)', () => {
    test('E1: opportunities heading is visible', async () => {
      await expect(treatment.opportunitiesHeading).toBeVisible();
    });

    test('E2: search input is present (read-only picker trigger)', async () => {
      // The search field is readonly: clicking it opens a patient/plan picker
      // rather than accepting free text. Assert presence + readonly, not typing.
      await expect(treatment.searchInput).toBeVisible();
      await expect(treatment.searchInput).toHaveAttribute('readonly', '');
    });

    test('E3: Category select exposes multiple options', async () => {
      await expect(treatment.categorySelect).toBeVisible();
      const options = await treatment.getCategoryOptions();
      expect(options.length).toBeGreaterThan(1);
    });

    test('E4: changing Category keeps the page stable', async ({ page }) => {
      const options = await treatment.getCategoryOptions();
      // Pick a non-default option by label if available.
      const target = options.find((o) => o && !/all/i.test(o)) || options[1];
      if (target) {
        await treatment.categorySelect.selectOption({ label: target }).catch(async () => {
          await treatment.categorySelect.selectOption({ index: 1 });
        });
      }
      await expect(treatment.opportunitiesHeading).toBeVisible();
      await expect(treatment.heading).toBeVisible();
    });

    test('E5: Edit Filters opens a panel without navigating away', async () => {
      await treatment.openEditFilters();
      await expect(treatment.heading).toBeVisible();
    });
  });

  // --- Group F — Actions (safety) ---
  test.describe('Actions (Group F)', () => {
    test('F1: Send Follow-Up exists and is NOT clicked (read-only)', async () => {
      // Button may be disabled until a row is selected; just assert presence.
      await expect(treatment.sendFollowUpButton.first()).toBeVisible();
    });

    test('F2: Export CSV button is present (download not triggered)', async () => {
      await expect(treatment.exportCsvButton.first()).toBeVisible();
    });
  });

  // --- Group G — How to Use Modal ---
  test.describe('How to Use Modal (Group G)', () => {
    test('G1: How to Use opens and closes', async () => {
      await treatment.openHowToUse();
      await expect(treatment.howToUseHeading).toBeVisible();
      await treatment.closeModal();
      await expect(treatment.heading).toBeVisible();
    });
  });

  // --- Group H — Navigation ---
  test.describe('Navigation (Group H)', () => {
    test('H1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await treatment.aiCockpitButton.first().isVisible().catch(() => false)) {
        await treatment.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

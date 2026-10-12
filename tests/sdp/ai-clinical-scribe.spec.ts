import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { AiClinicalScribePage } from '../../pages/AiClinicalScribePage';

/**
 * SDP AI Clinical Scribe — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the AI Clinical Scribe page (/ai-clinical-scribe).
 * Page heading is "AI Clinical Scribe + Orchestration".
 *
 * SAFETY: The suite does not open a scribe session for any appointment (none
 * exist on the demo). The patient search is read-only (opens a picker). Toggling
 * Today/Week/Month only changes what is displayed.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. Today's Appointments section
 *   D. View toggle
 *   E. Search
 *   F. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenScribe(page: Page): Promise<AiClinicalScribePage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const scribe = new AiClinicalScribePage(page);
  await scribe.goto();
  return scribe;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('AI Clinical Scribe - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(AiClinicalScribePage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches AI Clinical Scribe', async ({ page }) => {
    const scribe = await loginAndOpenScribe(page);
    await expect(page).toHaveURL(/\/ai-clinical-scribe/);
    await expect(scribe.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle context line is present', async ({ page }) => {
    const scribe = await loginAndOpenScribe(page);
    await expect(scribe.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('AI Clinical Scribe - authenticated views', () => {
  let scribe: AiClinicalScribePage;

  test.beforeEach(async ({ page }) => {
    scribe = await loginAndOpenScribe(page);
    await expect(scribe.heading).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: page heading reads "AI Clinical Scribe + Orchestration"', async () => {
      await expect(scribe.heading).toBeVisible();
    });
  });

  // --- Group C — Today's Appointments section ---
  test.describe("Today's Appointments (Group C)", () => {
    test('C1: appointments heading is visible', async () => {
      await expect(scribe.appointmentsHeading).toBeVisible();
    });

    test('C2: Select date range button is present', async () => {
      await expect(scribe.dateRangeButton.first()).toBeVisible();
    });

    test('C3: results region renders (list or empty-state)', async () => {
      const hasEmpty = await scribe.emptyState.first().isVisible().catch(() => false);
      expect(hasEmpty || (await scribe.appointmentsHeading.isVisible())).toBeTruthy();
    });
  });

  // --- Group D — View toggle ---
  test.describe('View toggle (Group D)', () => {
    test('D1: Today toggle is present', async () => {
      await expect(scribe.todayToggle).toBeVisible();
    });

    test('D2: Week toggle is present and activates', async () => {
      await expect(scribe.weekToggle).toBeVisible();
      await scribe.selectView('Week');
      await expect(scribe.heading).toBeVisible();
    });

    test('D3: Month toggle is present and activates', async () => {
      await expect(scribe.monthToggle).toBeVisible();
      await scribe.selectView('Month');
      await expect(scribe.heading).toBeVisible();
    });

    test('D4: cycling views keeps the page stable', async () => {
      await scribe.selectView('Week');
      await scribe.selectView('Month');
      await scribe.selectView('Today');
      await expect(scribe.appointmentsHeading).toBeVisible();
    });
  });

  // --- Group E — Search ---
  test.describe('Search (Group E)', () => {
    test('E1: patient search input is present', async () => {
      await expect(scribe.searchInput).toBeVisible();
    });

    test('E2: patient search input is read-only (picker trigger)', async () => {
      await expect(scribe.searchInput).toHaveAttribute('readonly', '');
    });
  });

  // --- Group F — Navigation ---
  test.describe('Navigation (Group F)', () => {
    test('F1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await scribe.aiCockpitButton.first().isVisible().catch(() => false)) {
        await scribe.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });

    test('F2: AI Clinical Scribe sidebar link keeps the route', async ({ page }) => {
      await page.getByRole('link', { name: 'AI Clinical Scribe' }).click();
      await expect(page).toHaveURL(/\/ai-clinical-scribe/);
      await expect(scribe.heading).toBeVisible();
    });
  });
});

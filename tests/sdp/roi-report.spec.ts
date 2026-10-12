import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { RoiReportPage } from '../../pages/RoiReportPage';

/**
 * SDP ROI Report — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the ROI Report page (/roi-report), which renders a
 * "Morning Meeting Report" (hero: "Yesterday, your practice ran itself.").
 *
 * SAFETY: The suite NEVER clicks "Export PDF" (triggers a download) and does not
 * follow the "Settings →" deep-links. Toggling Daily/Weekly only changes what is
 * displayed. Dollar/count values vary — tests assert structure/labels.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header / hero
 *   C. View toggle & Export
 *   D. Yesterday's ROI cards
 *   E. Report sections
 *   F. Config deep-links
 *   G. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenRoi(page: Page): Promise<RoiReportPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const roi = new RoiReportPage(page);
  await roi.goto();
  return roi;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('ROI Report - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(RoiReportPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches ROI Report', async ({ page }) => {
    const roi = await loginAndOpenRoi(page);
    await expect(page).toHaveURL(/\/roi-report/);
    await expect(roi.reportLabel).toBeVisible({ timeout: 20_000 });
  });

  test('A3: report label is present', async ({ page }) => {
    const roi = await loginAndOpenRoi(page);
    await expect(roi.reportLabel).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('ROI Report - authenticated views', () => {
  let roi: RoiReportPage;

  test.beforeEach(async ({ page }) => {
    roi = await loginAndOpenRoi(page);
    await expect(roi.reportLabel).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header / hero ---
  test.describe('Header / hero (Group B)', () => {
    test('B1: hero heading is visible (driving-mode dependent text)', async () => {
      await expect(roi.heroHeading).toBeVisible();
    });

    test('B2: practice name is shown in the report header', async ({ page }) => {
      await expect(page.getByText('amazing dental - 3').first()).toBeVisible();
    });
  });

  // --- Group C — View toggle & Export ---
  test.describe('View toggle & Export (Group C)', () => {
    test('C1: Daily toggle is present', async () => {
      await expect(roi.dailyToggle).toBeVisible();
    });

    test('C2: Weekly toggle switches to the weekly report and back', async ({ page }) => {
      await expect(roi.weeklyToggle).toBeVisible();
      // Weekly is a different report (hero "ROI Report" + "Source Data Breakdown"),
      // so the Daily "Morning Meeting Report" label is replaced.
      await roi.selectView('Weekly');
      await expect(
        page.getByRole('heading', { name: 'ROI Report', level: 2 }),
      ).toBeVisible({ timeout: 15_000 });
      // Switch back to Daily and confirm the Morning Meeting Report returns.
      await roi.selectView('Daily');
      await expect(roi.reportLabel).toBeVisible({ timeout: 15_000 });
    });

    test('C3: Export PDF button is present (download NOT triggered)', async () => {
      await expect(roi.exportPdfButton.first()).toBeVisible();
    });
  });

  // --- Group D — Yesterday's ROI cards ---
  test.describe("Yesterday's ROI cards (Group D)", () => {
    for (const label of RoiReportPage.ROI_CARDS) {
      test(`D: ROI card "${label}" is present`, async ({ page }) => {
        await expect(page.getByText(label, { exact: false }).first()).toBeVisible();
      });
    }
  });

  // --- Group E — Report sections ---
  test.describe('Report sections (Group E)', () => {
    test('E1: "Yesterday\'s ROI" section heading is visible', async () => {
      await expect(roi.roiSectionHeading).toBeVisible();
    });

    test('E2: "What the AI did" section heading is visible', async () => {
      await expect(roi.whatAiDidHeading).toBeVisible();
    });

    test('E3: "Needs your team today" section heading is visible', async () => {
      await expect(roi.needsTeamHeading).toBeVisible();
    });
  });

  // --- Group F — Config deep-links ---
  test.describe('Config deep-links (Group F)', () => {
    test('F1: Email Alerts settings deep-link is present', async () => {
      await expect(roi.emailAlertsLink.first()).toBeVisible();
    });

    test('F2: ROI Report settings deep-link is present', async () => {
      await expect(roi.roiReportSettingsLink.first()).toBeVisible();
    });
  });

  // --- Group G — Navigation ---
  test.describe('Navigation (Group G)', () => {
    test('G1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await roi.aiCockpitButton.first().isVisible().catch(() => false)) {
        await roi.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

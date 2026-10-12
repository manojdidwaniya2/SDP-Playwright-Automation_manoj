import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { SmartSchedulingPage } from '../../pages/SmartSchedulingPage';

/**
 * SDP Smart Scheduling — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Smart Scheduling calendar (/scheduling).
 *
 * SAFETY: View/Color-by selects, the By Operatory/By Provider toggle, the
 * Today/Prev/Next navigation, and opening filter dropdowns only change what is
 * displayed. The "Procedure Configuration" modal is opened and closed but never
 * edited, and no appointments are ever booked.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. Toolbar Controls
 *   D. View Switching
 *   E. Calendar
 *   F. Filters
 *   G. Modals
 *   H. Footer & Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenScheduling(page: Page): Promise<SmartSchedulingPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const scheduling = new SmartSchedulingPage(page);
  await scheduling.goto();
  return scheduling;
}

test.describe('Smart Scheduling - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(SmartSchedulingPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Smart Scheduling', async ({ page }) => {
    const scheduling = await loginAndOpenScheduling(page);
    await expect(page).toHaveURL(/\/scheduling/);
    await expect(scheduling.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle context line is present', async ({ page }) => {
    const scheduling = await loginAndOpenScheduling(page);
    await expect(scheduling.subtitle).toBeVisible();
  });
});

test.describe('Smart Scheduling - authenticated views', () => {
  let scheduling: SmartSchedulingPage;

  test.beforeEach(async ({ page }) => {
    scheduling = await loginAndOpenScheduling(page);
    await expect(scheduling.heading).toBeVisible({ timeout: 20_000 });
  });

  // ---- Group B: Header ----
  test.describe('Header (Group B)', () => {
    test('B1: "Procedures" button present', async () => {
      await expect(scheduling.proceduresButton).toBeVisible();
    });
    test('B2: "How to Use" button present', async () => {
      await expect(scheduling.howToUseButton).toBeVisible();
    });
    test('B3: practice name shown', async () => {
      await expect(scheduling.practiceName).toBeVisible();
    });
    test('B4: "AI Cockpit" header button present', async () => {
      await expect(scheduling.aiCockpitButton).toBeVisible();
    });
  });

  // ---- Group C: Toolbar Controls ----
  test.describe('Toolbar Controls (Group C)', () => {
    test('C1: Navigate group (Today/Previous/Next) present', async () => {
      await expect(scheduling.todayButton).toBeVisible();
      await expect(scheduling.previousButton).toBeVisible();
      await expect(scheduling.nextButton).toBeVisible();
    });
    test('C2: Date Range button present', async () => {
      await expect(scheduling.dateRangeButton.first()).toBeVisible();
    });
    test('C3: View dropdown offers Month/Week/Day', async () => {
      const opts = (await scheduling.getViewOptions()).join(' | ');
      expect(opts).toContain('Month View');
      expect(opts).toContain('Week View');
      expect(opts).toContain('Day View');
    });
    test('C4: "Color by" dropdown offers Default / Appointment Type', async () => {
      const opts = (await scheduling.getColorByOptions()).join(' | ');
      expect(opts).toContain('Default');
      expect(opts).toContain('Appointment Type');
    });
    test('C5: Operatory and Provider filters present', async () => {
      await expect(scheduling.operatoryFilter.first()).toBeVisible();
      await expect(scheduling.providerFilter.first()).toBeVisible();
    });
    test('C6: Filter and Customize controls present', async () => {
      await expect(scheduling.filterButton.first()).toBeVisible();
      await expect(scheduling.customizeButton).toBeVisible();
    });
  });

  // ---- Group D: View Switching ----
  test.describe('View Switching (Group D)', () => {
    test('D1: switching View to Week updates the selection', async () => {
      await scheduling.selectView('Week View');
      expect(await scheduling.getSelectedView()).toBe('Week View');
      // Reset to the default Day View.
      await scheduling.selectView('Day View');
      expect(await scheduling.getSelectedView()).toBe('Day View');
    });
    test('D2: By Operatory / By Provider toggle sets active', async () => {
      await scheduling.selectViewTab('By Provider');
      expect(await scheduling.isViewTabActive('By Provider')).toBeTruthy();
      await scheduling.selectViewTab('By Operatory');
      expect(await scheduling.isViewTabActive('By Operatory')).toBeTruthy();
    });
  });

  // ---- Group E: Calendar ----
  test.describe('Calendar (Group E)', () => {
    test('E1: calendar grid renders', async () => {
      await expect(scheduling.calendar).toBeVisible();
    });
    test('E2: time grid labels are present', async ({ page }) => {
      await expect(page.getByText(/\d{1,2}:00\s*(AM|PM)/).first()).toBeVisible();
    });
  });

  // ---- Group F: Filters ----
  test.describe('Filters (Group F)', () => {
    test('F1: Operatory filter opens a dropdown (no selection changed)', async ({
      page,
    }) => {
      await scheduling.openOperatoryFilter();
      // A dropdown with option checkboxes should appear.
      expect(await page.locator('input[type="checkbox"]').count()).toBeGreaterThan(0);
      // Close the dropdown by clicking the toolbar heading area.
      await scheduling.heading.click().catch(() => {});
    });
  });

  // ---- Group G: Modals ----
  test.describe('Modals (Group G)', () => {
    test('G1: "How to Use" opens and closes', async () => {
      await scheduling.openHowToUse();
      await expect(scheduling.howToUseHeading).toBeVisible();
      await scheduling.closeModal();
      await expect(scheduling.howToUseHeading).toBeHidden();
    });
    test('G2: "Procedures" opens the Procedure Configuration modal and closes', async () => {
      await scheduling.openProcedures();
      await expect(scheduling.procedureConfigHeading).toBeVisible();
      await scheduling.closeModal();
      await expect(scheduling.procedureConfigHeading).toBeHidden();
    });
  });

  // ---- Group H: Footer & Navigation ----
  test.describe('Footer & Navigation (Group H)', () => {
    test('H1: footer links are present', async ({ page }) => {
      for (const name of ['Support', 'Terms of Service', 'Privacy Policy', 'HIPAA Policy']) {
        await expect(page.getByRole('link', { name })).toBeVisible();
      }
    });
    test('H2: "AI Cockpit" button navigates to the cockpit', async ({ page }) => {
      await scheduling.goToAiCockpit();
      await expect(page).toHaveURL(/\/ai-cockpit/, { timeout: 20_000 });
    });
  });
});

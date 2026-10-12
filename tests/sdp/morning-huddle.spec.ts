import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { MorningHuddlePage } from '../../pages/MorningHuddlePage';

/**
 * SDP Morning Huddle — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Morning Huddle dashboard (/morning-report).
 *
 * SAFETY: Date-range toggles, the Status filter, the To Date/Vs Last toggle,
 * the Custom date picker, and the provider Details drawer only change what is
 * displayed — no data is written. The per-row provider **Type** dropdown would
 * mutate provider data and is never touched. Export is asserted present but
 * never triggered. Dollar/metric values change daily, so tests assert
 * structure and labels, not specific numbers.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header & Sidebar
 *   C. At a Glance & Date Range
 *   D. Production & Collections
 *   E. Patients & Activity
 *   F. Provider Analysis
 *   G. Provider Details Drawer
 *   H. Custom Date Picker
 *   I. Footer & Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenHuddle(page: Page): Promise<MorningHuddlePage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  // A first-visit "Meet your new AI Cockpit" dialog can appear after login;
  // dismiss it so navigation to the classic dashboard isn't blocked.
  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const huddle = new MorningHuddlePage(page);
  await huddle.goto();
  return huddle;
}

test.describe('Morning Huddle - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(MorningHuddlePage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Morning Huddle', async ({ page }) => {
    const huddle = await loginAndOpenHuddle(page);
    await expect(page).toHaveURL(/\/morning-report/);
    await expect(huddle.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle context line is present', async ({ page }) => {
    const huddle = await loginAndOpenHuddle(page);
    await expect(huddle.subtitle).toBeVisible();
  });
});

test.describe('Morning Huddle - authenticated views', () => {
  let huddle: MorningHuddlePage;

  test.beforeEach(async ({ page }) => {
    huddle = await loginAndOpenHuddle(page);
    await expect(huddle.heading).toBeVisible({ timeout: 20_000 });
  });

  // ---- Group B: Header & Sidebar ----
  test.describe('Header & Sidebar (Group B)', () => {
    test('B1: practice name is shown', async () => {
      await expect(huddle.practiceName).toBeVisible();
    });
    test('B2: Safety Ladder indicator is shown', async () => {
      await expect(huddle.safetyLadder).toBeVisible();
    });
    test('B3: sidebar navigation is present', async () => {
      await expect(huddle.sidebar).toBeVisible();
    });
    test('B4: "AI Cockpit" header button is present', async () => {
      await expect(huddle.aiCockpitButton).toBeVisible();
    });
  });

  // ---- Group C: At a Glance & Date Range ----
  test.describe('At a Glance & Date Range (Group C)', () => {
    test('C1: "At a Glance" section is present', async () => {
      await expect(huddle.atAGlanceHeading).toBeVisible();
    });
    test('C2: all range toggle buttons are present', async () => {
      for (const name of MorningHuddlePage.RANGE_BUTTONS) {
        await expect(huddle.rangeButtons(name).first()).toBeVisible();
      }
    });
    test('C3: clicking a range toggle sets it active', async () => {
      await huddle.selectRange('Week To Date');
      expect(await huddle.isRangeActive('Week To Date')).toBeTruthy();
      // Reset to the default range.
      await huddle.selectRange('Month To Date');
      expect(await huddle.isRangeActive('Month To Date')).toBeTruthy();
    });
    test('C4: Export button is present (not triggered)', async () => {
      await expect(huddle.exportButton).toBeVisible();
    });
  });

  // ---- Group D: Production & Collections ----
  test.describe('Production & Collections (Group D)', () => {
    test('D1: section header and all five metric cards present', async ({ page }) => {
      await expect(page.getByText('Production & Collections', { exact: true })).toBeVisible();
      for (const card of MorningHuddlePage.PRODUCTION_CARDS) {
        await expect(page.getByText(card, { exact: true }).first()).toBeVisible();
      }
    });
    test('D2: "View Details" links are present', async ({ page }) => {
      // Rendered as <a href="#" class="mh-kpi-view-details">View Details</a>.
      await expect(page.getByText('View Details').first()).toBeVisible();
      expect(await page.getByText('View Details').count()).toBeGreaterThan(0);
    });
  });

  // ---- Group E: Patients & Activity ----
  test.describe('Patients & Activity (Group E)', () => {
    test('E1: section header and all five metric cards present', async ({ page }) => {
      await expect(page.getByText('Patients & Activity', { exact: true })).toBeVisible();
      for (const card of MorningHuddlePage.PATIENT_CARDS) {
        await expect(page.getByText(card, { exact: true }).first()).toBeVisible();
      }
    });
  });

  // ---- Group F: Provider Analysis ----
  test.describe('Provider Analysis (Group F)', () => {
    test('F1: section is present', async () => {
      await expect(huddle.providerAnalysisLabel).toBeVisible();
    });
    test('F2: To Date / Vs Last toggle present', async () => {
      await expect(huddle.toDateToggle).toBeVisible();
      await expect(huddle.vsLastToggle).toBeVisible();
    });
    test('F3: Status filter offers All / Active / Inactive', async () => {
      await expect(huddle.statusFilter).toBeVisible();
      const options = (await huddle.statusFilter.locator('option').allInnerTexts()).join(' | ');
      expect(options).toContain('All');
      expect(options).toContain('Active');
      expect(options).toContain('Inactive');
    });
    test('F4: provider table exposes the expected columns', async () => {
      const joined = (await huddle.getProviderColumns()).join(' | ');
      for (const col of MorningHuddlePage.PROVIDER_COLUMNS) {
        expect(joined).toContain(col);
      }
    });
    test('F5: table has a Total row', async ({ page }) => {
      await expect(page.getByRole('cell', { name: 'Total', exact: true })).toBeVisible();
    });
    test('F6: filtering by Active keeps the table rendered', async ({ page }) => {
      await huddle.statusFilter.selectOption({ label: 'Active' });
      await page.waitForTimeout(600);
      await expect(huddle.providerTable).toBeVisible();
      await huddle.statusFilter.selectOption({ label: 'All' });
    });
  });

  // ---- Group G: Provider Details Drawer ----
  test.describe('Provider Details Drawer (Group G)', () => {
    test('G1/G2/G3: Details opens a drawer with chips + Export All, then closes', async ({
      page,
    }) => {
      const opened = await huddle.openFirstProviderDetails();
      test.skip(!opened, 'No provider rows available.');
      await expect(page.getByRole('button', { name: 'Export All' })).toBeVisible();
      await expect(page.getByText('Gross Prod').first()).toBeVisible();
      await huddle.closeOverlays();
      await expect(page.getByRole('button', { name: 'Export All' })).toBeHidden();
    });
  });

  // ---- Group H: Custom Date Picker ----
  test.describe('Custom Date Picker (Group H)', () => {
    test('H1/H2/H3: Custom opens the date picker (Confirm disabled), then closes', async () => {
      await huddle.selectRange('Custom');
      await expect(huddle.filterByDatesHeading).toBeVisible();
      await expect(huddle.datePickerConfirm).toBeDisabled();
      await huddle.closeOverlays();
      await expect(huddle.filterByDatesHeading).toBeHidden();
    });
  });

  // ---- Group I: Footer & Navigation ----
  test.describe('Footer & Navigation (Group I)', () => {
    test('I1: footer links are present', async ({ page }) => {
      for (const name of ['Support', 'Terms of Service', 'Privacy Policy', 'HIPAA Policy']) {
        await expect(page.getByRole('link', { name })).toBeVisible();
      }
    });
    test('I2: "AI Cockpit" button navigates to the cockpit', async ({ page }) => {
      await huddle.goToAiCockpit();
      await expect(page).toHaveURL(/\/ai-cockpit/, { timeout: 20_000 });
    });
  });
});

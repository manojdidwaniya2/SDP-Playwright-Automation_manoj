import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { SettingsPage } from '../../pages/SettingsPage';

/**
 * SDP Settings — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Settings page (/settings) — the most
 * configuration-sensitive page in the app.
 *
 * SAFETY — STRICTLY READ-ONLY: The suite NEVER clicks Save, NEVER changes any
 * dropdown / radio / checkbox (which would enable Save and persist practice
 * configuration), NEVER uploads a logo, and NEVER adds/edits/deletes an email
 * recipient. It only switches category tabs (a view change) and asserts
 * structure, labels, and the disabled state of Save.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. Category navigation
 *   D. Practice Profile read-only info
 *   E. Config form safety (Save disabled)
 *   F. Category switching
 *   G. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenSettings(page: Page): Promise<SettingsPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const settings = new SettingsPage(page);
  await settings.goto();
  return settings;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Settings - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(SettingsPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Settings', async ({ page }) => {
    const settings = await loginAndOpenSettings(page);
    await expect(page).toHaveURL(/\/settings/);
    await expect(settings.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle is present', async ({ page }) => {
    const settings = await loginAndOpenSettings(page);
    await expect(settings.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Settings - authenticated views', () => {
  let settings: SettingsPage;

  test.beforeEach(async ({ page }) => {
    settings = await loginAndOpenSettings(page);
    await expect(settings.heading).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: page heading reads "Settings"', async () => {
      await expect(settings.heading).toBeVisible();
    });
  });

  // --- Group C — Category navigation ---
  // All 14 category tabs are checked in a single session (each test re-logs in
  // via beforeEach, so consolidating avoids 13 extra logins and keeps the run
  // well within time limits).
  test.describe('Category navigation (Group C)', () => {
    test('C1: all 14 settings categories are present', async () => {
      for (const cat of SettingsPage.CATEGORIES) {
        await expect(settings.categoryTab(cat)).toBeVisible();
      }
    });
  });

  // --- Group D — Practice Profile read-only info ---
  test.describe('Practice Profile info (Group D)', () => {
    test('D1: Practice Information card is visible', async () => {
      await expect(settings.practiceInfoHeading).toBeVisible();
    });

    test('D2: Account Information card is visible', async () => {
      await expect(settings.accountInfoHeading).toBeVisible();
    });

    test('D3: PMS Information card is visible', async () => {
      await expect(settings.pmsInfoHeading).toBeVisible();
    });

    test('D4: APIs Writeback Capabilities card is visible', async () => {
      await expect(settings.writebackCapsHeading).toBeVisible();
    });

    test('D5: Practice Configuration block is visible', async () => {
      await expect(settings.practiceConfigHeading).toBeVisible();
    });
  });

  // --- Group E — Config form safety ---
  test.describe('Config form safety (Group E)', () => {
    test('E1: Save button is disabled with no unsaved changes', async () => {
      // Save must stay disabled; the suite never changes a control to enable it.
      await expect(settings.saveButton.first()).toBeDisabled();
    });

    test('E2: Cancel button is disabled with no unsaved changes', async () => {
      await expect(settings.cancelButton.first()).toBeDisabled();
    });
  });

  // --- Group F — Category switching ---
  test.describe('Category switching (Group F)', () => {
    test('F1: switching to Application Settings keeps the page stable', async ({ page }) => {
      await settings.openCategory('Application Settings');
      await expect(page.getByRole('heading', { name: /Application settings/i })).toBeVisible({
        timeout: 10_000,
      });
      await expect(settings.heading).toBeVisible();
    });

    test('F2: switching to Users & roles keeps the page stable', async () => {
      await settings.openCategory('Users & roles');
      await expect(settings.heading).toBeVisible();
    });

    test('F3: returning to Practice Profile keeps the page stable', async () => {
      await settings.openCategory('Application Settings');
      await settings.openCategory('Practice Profile');
      await expect(settings.practiceInfoHeading).toBeVisible();
    });
  });

  // --- Group G — Navigation ---
  test.describe('Navigation (Group G)', () => {
    test('G1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await settings.aiCockpitButton.first().isVisible().catch(() => false)) {
        await settings.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

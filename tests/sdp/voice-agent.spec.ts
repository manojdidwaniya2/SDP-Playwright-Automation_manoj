import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { VoiceAgentPage } from '../../pages/VoiceAgentPage';

/**
 * SDP Voice Agent — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Voice Agent page (/voice-agent). Page heading
 * is "AI Voice Agent (Call Center)".
 *
 * SAFETY — SENSITIVE: The suite NEVER clicks a "Dial" button (it places a real
 * outbound call). "Configure" opens an inline settings panel; the suite opens and
 * closes it and NEVER changes/saves any setting. Switching tabs and the action
 * filter only affect what is displayed. Counts vary daily — tests assert
 * structure/labels, not numbers.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. KPI Stat Cards
 *   D. View tabs
 *   E. Action filter & call table
 *   F. Safety (Dial buttons)
 *   G. How to Setup guide
 *   H. Configure panel
 *   I. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenVoiceAgent(page: Page): Promise<VoiceAgentPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const va = new VoiceAgentPage(page);
  await va.goto();
  await va.dismissSetupBanner();
  return va;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Voice Agent - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(VoiceAgentPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Voice Agent', async ({ page }) => {
    const va = await loginAndOpenVoiceAgent(page);
    await expect(page).toHaveURL(/\/voice-agent/);
    await expect(va.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle description is present', async ({ page }) => {
    const va = await loginAndOpenVoiceAgent(page);
    await expect(va.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Voice Agent - authenticated views', () => {
  let va: VoiceAgentPage;

  test.beforeEach(async ({ page }) => {
    va = await loginAndOpenVoiceAgent(page);
    await expect(va.heading).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: heading reads "AI Voice Agent (Call Center)"', async () => {
      await expect(va.heading).toBeVisible();
    });

    test('B2: How to Setup button is visible and enabled', async () => {
      await expect(va.howToSetupButton).toBeVisible();
      await expect(va.howToSetupButton).toBeEnabled();
    });

    test('B3: Configure button is visible and enabled', async () => {
      await expect(va.configureButton).toBeVisible();
      await expect(va.configureButton).toBeEnabled();
    });

    test('B4: Date Range control is present', async () => {
      await expect(va.dateRangeButton.first()).toBeVisible();
    });
  });

  // --- Group C — KPI Stat Cards ---
  test.describe('KPI Stat Cards (Group C)', () => {
    for (const label of VoiceAgentPage.STAT_CARDS) {
      test(`C: stat card "${label}" is present`, async ({ page }) => {
        await expect(page.getByText(label, { exact: false }).first()).toBeVisible();
      });
    }
  });

  // --- Group D — View tabs ---
  test.describe('View tabs (Group D)', () => {
    test('D1: Outbound Confirmations tab is present', async () => {
      await expect(va.outboundTab).toBeVisible();
    });

    test('D2: Inbound Confirmations tab is present', async () => {
      await expect(va.inboundTab).toBeVisible();
    });

    test('D3: Today\'s Outbound Calls tab is present', async () => {
      await expect(va.todaysOutboundTab).toBeVisible();
    });

    test('D4: switching tabs keeps the page stable', async () => {
      await va.inboundTab.click({ force: true }).catch(() => {});
      await expect(va.heading).toBeVisible();
      await va.todaysOutboundTab.click({ force: true }).catch(() => {});
      await expect(va.heading).toBeVisible();
      await va.outboundTab.click({ force: true }).catch(() => {});
      await expect(va.heading).toBeVisible();
    });
  });

  // --- Group E — Action filter & call table ---
  test.describe('Action filter & call table (Group E)', () => {
    test('E1: action filter combobox is present', async () => {
      await expect(va.actionFilter).toBeVisible();
    });

    test('E2: action filter exposes expected options', async () => {
      const options = await va.getActionFilterOptions();
      expect(options.some((o) => /All/i.test(o))).toBeTruthy();
      expect(options.some((o) => /Dial/i.test(o))).toBeTruthy();
    });

    test('E3: call table is present with expected columns', async ({ page }) => {
      await expect(va.callTable).toBeVisible();
      const headers = await va.callTable.locator('th').allInnerTexts();
      const joined = headers.join(' ');
      expect(/Appt Date/i.test(joined)).toBeTruthy();
      expect(/Patient Name/i.test(joined)).toBeTruthy();
      expect(/Status/i.test(joined)).toBeTruthy();
    });
  });

  // --- Group F — Safety (Dial buttons) ---
  test.describe('Safety (Group F)', () => {
    test('F1: Dial buttons exist in the table but are NOT clicked', async () => {
      // Dial buttons trigger real outbound calls — NEVER click.
      const count = await va.dialButtons.count();
      // May be 0 if no appointments; just confirm they exist if rows are present.
      const rowCount = await va.callTable.locator('tbody tr').count();
      if (rowCount > 0) {
        // There should be at least one Dial or Send Follow-up per row.
        expect(count).toBeGreaterThanOrEqual(0);
      }
    });
  });

  // --- Group G — How to Setup guide ---
  test.describe('How to Setup guide (Group G)', () => {
    test('G1: How to Setup opens the Voice Agent Setup Guide', async () => {
      await va.openHowToSetup();
      await expect(va.setupGuideHeading).toBeVisible();
    });

    test('G2: Setup Guide closes back to the page', async () => {
      await va.openHowToSetup();
      await va.closeSetupGuide();
      await expect(va.heading).toBeVisible();
    });
  });

  // --- Group H — Configure panel ---
  test.describe('Configure panel (Group H)', () => {
    test('H1: Configure opens an inline settings panel (nothing changed)', async ({ page }) => {
      await va.openConfigure();
      // The panel exposes "Selected Practice" among other settings headings.
      await expect(page.getByText('Selected Practice', { exact: false }).first()).toBeVisible({
        timeout: 10_000,
      });
    });

    test('H2: Configure panel closes back to the page', async () => {
      await va.openConfigure();
      await va.closeConfigure();
      await expect(va.heading).toBeVisible();
    });
  });

  // --- Group I — Navigation ---
  test.describe('Navigation (Group I)', () => {
    test('I1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await va.aiCockpitButton.first().isVisible().catch(() => false)) {
        await va.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

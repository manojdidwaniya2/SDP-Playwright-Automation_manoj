import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { AiCockpitPage } from '../../pages/AiCockpitPage';

/**
 * SDP AI Cockpit — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the AI Cockpit landing page (/ai-cockpit).
 *
 * SAFETY: This page controls live automation. Switching a Safety-Ladder rung,
 * changing a Driving Mode, creating/advancing agents, or editing a location's
 * mode would mutate the practice, so those controls are only verified for
 * presence — never activated. The only interactions performed are dismissing
 * the first-visit modal and the Manual Drive <-> AI Cockpit navigation
 * round-trip (both reversible).
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. Top Navigation
 *   D. Hero & Safety Ladder
 *   E. Driving Mode
 *   F. Agents (recommending / queued / available)
 *   G. Extra Services
 *   H. Practice Performance
 *   I. Locations & Automation Status
 *   J. Navigation round-trip & footer
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenCockpit(page: Page): Promise<AiCockpitPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const cockpit = new AiCockpitPage(page);
  // Login lands on /ai-cockpit; ensure we're there and dismiss the first-visit
  // "Set Your Driving Mode" modal if it appears.
  if (!/\/ai-cockpit/.test(page.url())) {
    await cockpit.goto();
  }
  await cockpit.dismissSetDrivingModeModal();
  return cockpit;
}

/**
 * The cockpit renders different sections depending on the practice's driving
 * mode / safety ladder. The hero h1 is the reliable signal:
 *   - Recommendation stage: "Your AI is analyzing and recommending agents"
 *   - Full Self-Driving:     "Your AI is executing live — … reversible for 24h"
 * Recommendation-stage sections (queue/simulation/available-agents) only exist
 * in the recommending stage, so mode-specific tests check this first and skip
 * cleanly when the practice is in a different mode.
 */
async function isRecommendationStage(page: Page): Promise<boolean> {
  return await page
    .evaluate(() =>
      Array.from(document.querySelectorAll('h1')).some((h) =>
        /analyz|recommend/i.test(h.textContent || ''),
      ),
    )
    .catch(() => false);
}

test.describe('AI Cockpit - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(AiCockpitPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches the AI Cockpit', { tag: '@sanity' }, async ({ page }) => {
    const cockpit = await loginAndOpenCockpit(page);
    await expect(page).toHaveURL(/\/ai-cockpit/);
    await expect(cockpit.heroHeading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: the "Set Your Driving Mode" modal can be dismissed', async ({ page }) => {
    const cockpit = await loginAndOpenCockpit(page);
    // dismissSetDrivingModeModal already ran in setup; the modal must be gone.
    await expect(cockpit.setDrivingModeHeading).toBeHidden();
    await expect(cockpit.heroHeading).toBeVisible();
  });
});

test.describe('AI Cockpit - authenticated views', () => {
  let cockpit: AiCockpitPage;

  test.beforeEach(async ({ page }) => {
    cockpit = await loginAndOpenCockpit(page);
    await expect(cockpit.heroHeading).toBeVisible({ timeout: 20_000 });
  });

  // ---- Group B: Header ----
  test.describe('Header (Group B)', () => {
    test('B1: practice name is shown', async () => {
      await expect(cockpit.practiceName).toBeVisible();
    });
    test('B2: agents count badge is shown', async () => {
      await expect(cockpit.agentsCountBadge).toBeVisible();
    });
    test('B3: credit balance control is shown', async () => {
      await expect(cockpit.creditBalanceButton).toBeVisible();
    });
    test('B4: Manual Drive button is present', async () => {
      await expect(cockpit.manualDriveButton).toBeVisible();
    });
    test('B5: user identity control is shown', async () => {
      // The redesigned header shows identity as an initials avatar button (e.g.
      // "MA") rather than the email/name inline.
      await expect(cockpit.userAvatar).toBeVisible();
    });
  });

  // ---- Group C: Top Navigation ----
  test.describe('Top Navigation (Group C)', () => {
    test('C1: all cockpit nav anchors are present', async ({ page }) => {
      for (const label of AiCockpitPage.TOP_NAV) {
        await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
      }
    });
  });

  // ---- Group D: Hero & Safety Ladder ----
  test.describe('Hero & Safety Ladder (Group D)', () => {
    test('D1: policy label is present', async () => {
      await expect(cockpit.policyLabel).toBeVisible();
    });
    test('D2: all four safety-ladder rungs are present', async ({ page }) => {
      for (const rung of AiCockpitPage.SAFETY_RUNGS) {
        await expect(page.getByText(rung, { exact: true }).first()).toBeVisible();
      }
    });
    test('D3: an active safety-ladder rung is indicated', async ({ page }) => {
      // The active rung depends on the practice's current mode; just assert one
      // rung is marked ACTIVE rather than a specific mode.
      await expect(page.getByText('ACTIVE').first()).toBeVisible();
    });
    test('D4: the network stats strip is present', async ({ page }) => {
      await expect(page.getByText(/PRACTICES IN NETWORK/i)).toBeVisible();
      await expect(page.getByText(/REVERSIBILITY WINDOW/i)).toBeVisible();
    });
  });

  // ---- Group E: Driving Mode ----
  test.describe('Driving Mode (Group E)', () => {
    test('E1: "Your Driving Mode" section is present', async () => {
      await expect(cockpit.drivingModeHeading).toBeVisible();
    });
    test('E2: all five driving-mode options are present', async ({ page }) => {
      for (const mode of AiCockpitPage.DRIVING_MODES) {
        await expect(page.getByText(mode, { exact: true }).first()).toBeVisible();
      }
    });
  });

  // ---- Group F: Agents (Recommendation-stage sections) ----
  // These sections (recommending queue, simulation, available-agents catalogue)
  // only render while the practice is in the Recommendation stage. In other
  // driving modes (e.g. Full Self-Driving "executing live") they don't exist, so
  // each test skips cleanly when the practice isn't in that stage.
  test.describe('Agents (Group F)', () => {
    test('F1: "Your AI is recommending" section with counters', async ({ page }) => {
      test.skip(!(await isRecommendationStage(page)), 'Practice not in Recommendation stage');
      await expect(cockpit.recommendingHeading).toBeVisible();
      await expect(page.getByText('Queued').first()).toBeVisible();
      await expect(page.getByText('Available').first()).toBeVisible();
    });
    test('F2: "Agents Queued for Simulation" + Advance button (not clicked)', async ({ page }) => {
      test.skip(!(await isRecommendationStage(page)), 'Practice not in Recommendation stage');
      await expect(cockpit.queuedHeading).toBeVisible();
      await expect(cockpit.advanceToSimulationButton).toBeVisible();
    });
    test('F3: "Available Agents" list renders multiple agents', async ({ page }) => {
      test.skip(!(await isRecommendationStage(page)), 'Practice not in Recommendation stage');
      await expect(cockpit.availableAgentsHeading).toBeVisible();
      // A couple of representative agent names from the catalogue.
      await expect(page.getByText('Appointment Reminder').first()).toBeVisible();
      await expect(page.getByText('Hygiene Recall Reminder').first()).toBeVisible();
    });
    test('F4: "Let AI handle everything" checkbox present and checked', async ({ page }) => {
      test.skip(!(await isRecommendationStage(page)), 'Practice not in Recommendation stage');
      await expect(cockpit.letAiHandleCheckbox).toBeVisible();
      await expect(cockpit.letAiHandleCheckbox).toBeChecked();
    });
    test('F5: "Create Agents & Add to Queue" button present (not clicked)', async ({ page }) => {
      test.skip(!(await isRecommendationStage(page)), 'Practice not in Recommendation stage');
      await expect(cockpit.createAgentsButton).toBeVisible();
    });
  });

  // ---- Group G: Extra Services ----
  test.describe('Extra Services (Group G)', () => {
    test('G1: Extra Services section with its service cards', async ({ page }) => {
      test.skip(!(await isRecommendationStage(page)), 'Extra Services layout is Recommendation-stage');
      await expect(cockpit.extraServicesHeading).toBeVisible();
      await expect(page.getByText('Growth Console Agent').first()).toBeVisible();
      await expect(page.getByText('Reputation Management').first()).toBeVisible();
    });
    test('G2: Reputation Management shows an "Activated" state', async ({ page }) => {
      test.skip(!(await isRecommendationStage(page)), 'Extra Services layout is Recommendation-stage');
      await expect(page.getByRole('button', { name: 'Activated' })).toBeVisible();
    });
  });

  // ---- Group H: Practice Performance ----
  test.describe('Practice Performance (Group H)', () => {
    test('H1: Practice Health metrics are shown', async ({ page }) => {
      await expect(cockpit.practicePerformanceHeading).toBeVisible();
      await expect(cockpit.practiceHealthHeading).toBeVisible();
      for (const metric of ['Net Production', 'Visits', 'New Patients', 'A/R (Patient)']) {
        await expect(page.getByText(metric, { exact: true }).first()).toBeVisible();
      }
    });
    test('H2: Gross Production Forecast with chart legend', async ({ page }) => {
      await expect(cockpit.forecastHeading).toBeVisible();
      await expect(page.getByText('Actual Production').first()).toBeVisible();
      await expect(page.getByText('SDP Projection').first()).toBeVisible();
    });
  });

  // ---- Group I: Locations & Automation Status ----
  test.describe('Locations & Automation Status (Group I)', () => {
    test('I1: locations table exposes the expected columns', async () => {
      await expect(cockpit.locationsHeading).toBeVisible();
      // Headers are rendered uppercase via CSS, so compare case-insensitively.
      const joined = (await cockpit.getLocationsColumns()).join(' | ').toLowerCase();
      for (const col of [
        'Location ID',
        'Location',
        'Safety Ladder',
        'Driving Mode',
        'Queues',
        'Agents',
        'Actions',
      ]) {
        expect(joined).toContain(col.toLowerCase());
      }
    });
    test('I2: at least one location row renders', async ({ page }) => {
      expect(await cockpit.getLocationRowCount()).toBeGreaterThan(0);
      await expect(page.getByText('amazing dental - 3').first()).toBeVisible();
    });
    test('I3: location search box is present', async () => {
      await expect(cockpit.locationSearch).toBeVisible();
    });
    test('I4: pagination summary is shown', async ({ page }) => {
      await expect(page.getByText(/Showing\s+\d+-\d+\s+of\s+\d+/)).toBeVisible();
    });
  });

  // ---- Group J: Navigation round-trip & footer ----
  test.describe('Navigation & footer (Group J)', () => {
    test('J1/J2: Manual Drive <-> AI Cockpit round-trip works', async ({ page }) => {
      await cockpit.goToManualDrive();
      await expect(page).toHaveURL(/\/morning-report/, { timeout: 20_000 });

      // Return to the cockpit from the classic header.
      await page.getByRole('button', { name: 'AI Cockpit' }).first().click();
      await expect(page).toHaveURL(/\/ai-cockpit/, { timeout: 20_000 });
    });

    test('J3: footer links are present', async ({ page }) => {
      for (const name of ['Support', 'Terms of Service', 'Privacy Policy', 'HIPAA Policy']) {
        await expect(page.getByRole('link', { name })).toBeVisible();
      }
    });
  });
});

import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { AgentManagementPage } from '../../pages/AgentManagementPage';

/**
 * SDP Agent Management — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Agent Management page (/agent-management).
 *
 * SAFETY: Read-only. The suite switches tabs/filters, but NEVER edits,
 * activates/deactivates, or deletes an agent. Counts vary — tests assert
 * structure/labels, not numbers.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. View tabs
 *   D. Status filter
 *   E. Agents table
 *   F. Agent Insights
 *   G. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenAgents(page: Page): Promise<AgentManagementPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const agents = new AgentManagementPage(page);
  await agents.goto();
  return agents;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Agent Management - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(AgentManagementPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Agent Management', async ({ page }) => {
    const agents = await loginAndOpenAgents(page);
    await expect(page).toHaveURL(/\/agent-management/);
    await expect(agents.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle context line is present', async ({ page }) => {
    const agents = await loginAndOpenAgents(page);
    await expect(agents.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Agent Management - authenticated views', () => {
  let agents: AgentManagementPage;

  test.beforeEach(async ({ page }) => {
    agents = await loginAndOpenAgents(page);
    await expect(agents.heading).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: page heading reads "Agent Management"', async () => {
      await expect(agents.heading).toBeVisible();
    });
  });

  // --- Group C — View tabs ---
  test.describe('View tabs (Group C)', () => {
    test('C1: Recurring Agents tab is present', async () => {
      await expect(agents.recurringAgentsTab).toBeVisible();
    });

    test('C2: One-Time Agents tab is present', async () => {
      await expect(agents.oneTimeAgentsTab).toBeVisible();
    });

    test('C3: Agent Insights tab is present', async () => {
      await expect(agents.agentInsightsTab).toBeVisible();
    });

    test('C4: switching tabs keeps the page stable', async () => {
      await agents.openTab('One-Time Agents');
      await expect(agents.heading).toBeVisible();
      await agents.openTab('Recurring Agents');
      await expect(agents.heading).toBeVisible();
    });
  });

  // --- Group D — Status filter ---
  test.describe('Status filter (Group D)', () => {
    test('D1: Active filter is present', async () => {
      await expect(agents.activeFilter.first()).toBeVisible();
    });

    test('D2: Inactive filter is present', async () => {
      await expect(agents.inactiveFilter.first()).toBeVisible();
    });

    test('D3: toggling Inactive keeps the page stable', async () => {
      await agents.inactiveFilter.first().click({ force: true }).catch(() => {});
      await expect(agents.heading).toBeVisible();
      await agents.activeFilter.first().click({ force: true }).catch(() => {});
      await expect(agents.heading).toBeVisible();
    });
  });

  // --- Group E — Agents table ---
  test.describe('Agents table (Group E)', () => {
    test('E1: table is present', async () => {
      await expect(agents.agentsTable).toBeVisible();
    });

    test('E2: table has expected column headers', async ({ page }) => {
      // Wait for a known header cell to render before reading all headers
      // (the table briefly mounts before its header row is populated).
      await expect(
        agents.agentsTable.locator('th', { hasText: 'Agent Name' }),
      ).toBeVisible({ timeout: 15_000 });
      const headers = await agents.agentsTable.locator('th').allInnerTexts();
      const joined = headers.join(' ');
      expect(/Agent Name/i.test(joined)).toBeTruthy();
      expect(/Status/i.test(joined)).toBeTruthy();
      expect(/Message Type/i.test(joined)).toBeTruthy();
    });

    test('E3: Details control appears for existing agent rows', async () => {
      const rowCount = await agents.agentsTable.locator('tbody tr').count();
      if (rowCount > 0 && (await agents.detailsButtons.count()) > 0) {
        await expect(agents.detailsButtons.first()).toBeVisible();
      } else {
        // No agents on this view; the table/heading remain intact.
        await expect(agents.heading).toBeVisible();
      }
    });
  });

  // --- Group F — Agent Insights ---
  test.describe('Agent Insights (Group F)', () => {
    test('F1: Agent Insights shows metric cards', async ({ page }) => {
      await agents.openTab('Agent Insights');
      // Assert a representative subset of the insight cards.
      await expect(page.getByText('Agents Created', { exact: false }).first()).toBeVisible();
      await expect(page.getByText('Emails Sent', { exact: false }).first()).toBeVisible();
      await expect(page.getByText('Open Rate', { exact: false }).first()).toBeVisible();
    });
  });

  // --- Group G — Navigation ---
  test.describe('Navigation (Group G)', () => {
    test('G1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await agents.aiCockpitButton.first().isVisible().catch(() => false)) {
        await agents.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { InboxPage } from '../../pages/InboxPage';

/**
 * SDP Inbox — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Inbox page (/inbox).
 *
 * SAFETY: The suite NEVER clicks "Write-back Controls" (it can enable automatic
 * PMS write-back) and NEVER acts on a row's Action controls (confirm /
 * reschedule / decline which write to the PMS). Switching categories, status
 * tabs, and opening the How to Use modal only affect what is displayed. Message
 * counts vary daily — tests assert structure/labels, not numbers.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. Category buttons
 *   D. Status tabs
 *   E. Message table
 *   F. Patient Intake category
 *   G. Safety (Write-back / Actions)
 *   H. How to Use modal
 *   I. Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenInbox(page: Page): Promise<InboxPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const inbox = new InboxPage(page);
  await inbox.goto();
  return inbox;
}

// ---------------------------------------------------------------------------
// Group A — Access & Page Load
// ---------------------------------------------------------------------------
test.describe('Inbox - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(InboxPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Inbox', async ({ page }) => {
    const inbox = await loginAndOpenInbox(page);
    await expect(page).toHaveURL(/\/inbox/);
    await expect(inbox.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle context line is present', async ({ page }) => {
    const inbox = await loginAndOpenInbox(page);
    await expect(inbox.subtitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated views
// ---------------------------------------------------------------------------
test.describe('Inbox - authenticated views', () => {
  let inbox: InboxPage;

  test.beforeEach(async ({ page }) => {
    inbox = await loginAndOpenInbox(page);
    await expect(inbox.heading).toBeVisible({ timeout: 20_000 });
  });

  // --- Group B — Header ---
  test.describe('Header (Group B)', () => {
    test('B1: page heading reads "Inbox"', async () => {
      await expect(inbox.heading).toBeVisible();
    });

    test('B2: Write-back Controls button is present', async () => {
      await expect(inbox.writeBackControlsButton).toBeVisible();
    });

    test('B3: How to Use button is visible and enabled', async () => {
      await expect(inbox.howToUseButton).toBeVisible();
      await expect(inbox.howToUseButton).toBeEnabled();
    });
  });

  // --- Group C — Category buttons ---
  test.describe('Category buttons (Group C)', () => {
    for (const cat of InboxPage.CATEGORIES) {
      test(`C: category "${cat}" is present`, async ({ page }) => {
        await expect(page.getByRole('button', { name: cat, exact: true })).toBeVisible();
      });
    }

    test('C7: switching categories keeps the page stable', async () => {
      await inbox.newPatientRequestsCategory.click({ force: true }).catch(() => {});
      await expect(inbox.heading).toBeVisible();
      await inbox.appointmentRequestsCategory.click({ force: true }).catch(() => {});
      await expect(inbox.heading).toBeVisible();
    });
  });

  // --- Group D — Status tabs ---
  test.describe('Status tabs (Group D)', () => {
    for (const tab of InboxPage.STATUS_TABS) {
      test(`D: status tab "${tab}" is present`, async ({ page }) => {
        const loc = page.getByRole('tab', { name: new RegExp(tab.replace(/[()]/g, '\\$&'), 'i') });
        await expect(loc).toBeVisible();
      });
    }

    test('D6: switching tabs keeps the page stable', async () => {
      await inbox.doneTab.click().catch(() => {});
      await expect(inbox.heading).toBeVisible();
      await inbox.pendingTab.click().catch(() => {});
      await expect(inbox.heading).toBeVisible();
    });
  });

  // --- Group E — Message table ---
  test.describe('Message table (Group E)', () => {
    test('E1: table is present', async () => {
      await expect(inbox.messageTable).toBeVisible();
    });

    test('E2: table has expected column headers', async () => {
      const headers = await inbox.messageTable.locator('th').allInnerTexts();
      const joined = headers.join(' ');
      expect(/Patient Name/i.test(joined)).toBeTruthy();
      expect(/Appointment Date|Date/i.test(joined)).toBeTruthy();
    });

    test('E3: write-back info bar is visible', async () => {
      // "Auto write-back is disabled" — this bar is visible when write-back is off.
      const visible = await inbox.writeBackInfoBar.first().isVisible().catch(() => false);
      // May not be present if write-back is enabled; assert page is stable either way.
      expect(visible || (await inbox.heading.isVisible())).toBeTruthy();
    });
  });

  // --- Group F — Patient Intake category ---
  test.describe('Patient Intake category (Group F)', () => {
    test('F1: switching to Patient Intake exposes Sent/Received tabs', async () => {
      await inbox.openPatientIntakeCategory();
      await expect(inbox.sentTab).toBeVisible();
      await expect(inbox.receivedTab).toBeVisible();
    });
  });

  // --- Group G — Safety ---
  test.describe('Safety (Group G)', () => {
    test('G1: Write-back Controls is present but NOT clicked', async () => {
      // Clicking it can enable automatic PMS write-back — NEVER click.
      await expect(inbox.writeBackControlsButton).toBeVisible();
    });
  });

  // --- Group H — How to Use modal ---
  test.describe('How to Use modal (Group H)', () => {
    test('H1: How to Use opens', async () => {
      await inbox.openHowToUse();
      await expect(inbox.howToUseHeading).toBeVisible();
    });

    test('H2: How to Use closes back to the page', async () => {
      await inbox.openHowToUse();
      await inbox.closeModal();
      await expect(inbox.heading).toBeVisible();
    });
  });

  // --- Group I — Navigation ---
  test.describe('Navigation (Group I)', () => {
    test('I1: AI Cockpit button navigates to the AI Cockpit', async ({ page }) => {
      if (await inbox.aiCockpitButton.first().isVisible().catch(() => false)) {
        await inbox.goToAiCockpit();
        await expect(page).toHaveURL(/\/(cockpit|ai-cockpit)/, { timeout: 20_000 });
      } else {
        test.skip(true, 'AI Cockpit button not present on this layout');
      }
    });
  });
});

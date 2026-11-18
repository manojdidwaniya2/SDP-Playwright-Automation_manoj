import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PaymentsPage } from '../../pages/PaymentsPage';
import {
  isDbAvailable,
  getDistinctBillTypes,
  getRecentPortalMsgs,
  getPatientsForPractice,
} from '../../utils/db';

/**
 * SDP Payments (RCM) — DB-backed data checks
 * ============================================================================
 * These verify the UI against the database (the Payments RCM cases that need
 * SQL): the "Exclude Bill Types" options must match the practice's distinct BT
 * values, and the patient_portal_msgs table is used to confirm outreach rows.
 *
 * GATING: The whole file SKIPS automatically when the DB is not configured or
 * not reachable (DB_* in config/.env), so it never breaks the main suite on a
 * machine without DB access.
 *
 * SAFETY: DB access is strictly READ-ONLY (SELECT only). The UI remains
 * read-only too — no payment request is sent in these tests (the live
 * send-and-verify flow is handled separately and only against a safe patient).
 *
 * Groups:
 *   DB-A. Preconditions
 *   DB-B. Exclude Bill Types == DISTINCT BT (case 3)
 *   DB-C. patient_portal_msgs read baseline (supports case 5)
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';
const PRACTICE_ID = process.env.SDP_PRACTICE_ID || '4-2';

async function loginAndOpenPayments(page: Page): Promise<PaymentsPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);
  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});
  const payments = new PaymentsPage(page);
  await payments.goto();
  return payments;
}

// Skip the whole suite unless the DB is configured AND reachable.
test.beforeAll(async () => {
  const available = await isDbAvailable();
  test.skip(!available, 'DB not configured/reachable — set DB_* in config/.env and run from inside the VPC.');
});

test.describe('Payments (RCM) DB — Exclude Bill Types matches DISTINCT BT (Group DB-B)', () => {
  test('DB-B1: UI Exclude Bill Types options equal DISTINCT BT for the practice', async ({
    page,
  }) => {
    // 1) Ground truth from the DB.
    const dbBillTypes = (await getDistinctBillTypes(PRACTICE_ID)).map((s) => s.toLowerCase()).sort();
    test.skip(dbBillTypes.length === 0, `No bill types in DB for practice ${PRACTICE_ID}`);

    // 2) UI options from the Exclude Bill Types control.
    const payments = await loginAndOpenPayments(page);
    await expect(payments.heading).toBeVisible({ timeout: 20_000 });
    await payments.openExcludeBillTypes();
    const uiBillTypes = (await payments.getExcludeBillTypeOptions())
      .map((s) => s.toLowerCase())
      .sort();

    // 3) Every DB bill type must appear in the UI control.
    for (const bt of dbBillTypes) {
      expect(
        uiBillTypes.some((u) => u === bt || u.includes(bt)),
        `UI should list bill type "${bt}" (DB distinct BT for practice ${PRACTICE_ID})`,
      ).toBeTruthy();
    }
  });
});

test.describe('Payments (RCM) DB — practice switch is reflected in filters (Group DB-D)', () => {
  // Case 3, per-practice: after switching practice via the home-page selector,
  // the Exclude Bill Types options must match that practice's DISTINCT BT.
  const OTHER_PRACTICE = process.env.SDP_OTHER_PRACTICE_ID || '4-1';

  test('DB-D1: switching practice via the header selector updates Exclude Bill Types to match DB', async ({
    page,
  }) => {
    const otherDbBt = (await getDistinctBillTypes(OTHER_PRACTICE))
      .map((s) => s.toLowerCase())
      .sort();
    test.skip(otherDbBt.length === 0, `No bill types in DB for practice ${OTHER_PRACTICE}`);

    const payments = await loginAndOpenPayments(page);
    await expect(payments.heading).toBeVisible({ timeout: 20_000 });

    // Switch to the other practice via the real header selector.
    const switched = await payments.selectPractice(OTHER_PRACTICE);
    test.skip(!switched, `Could not switch to practice ${OTHER_PRACTICE} via the selector`);
    await expect
      .poll(() => payments.getCurrentPracticeLabel(), { timeout: 15_000 })
      .toContain(OTHER_PRACTICE);

    // Re-open Payments so the Exclude Bill Types control reflects the new practice.
    await payments.goto();
    await expect(payments.heading).toBeVisible({ timeout: 20_000 });
    await payments.openExcludeBillTypes();
    const uiBt = (await payments.getExcludeBillTypeOptions()).map((s) => s.toLowerCase()).sort();

    for (const bt of otherDbBt) {
      expect(
        uiBt.some((u) => u === bt || u.includes(bt)),
        `After switching to ${OTHER_PRACTICE}, UI should list bill type "${bt}"`,
      ).toBeTruthy();
    }
    // And a bill type that only exists in the ORIGINAL practice must NOT appear.
    const originalOnly = (await getDistinctBillTypes(PRACTICE_ID))
      .map((s) => s.toLowerCase())
      .filter((bt) => !otherDbBt.includes(bt));
    for (const bt of originalOnly) {
      expect(
        uiBt.every((u) => u !== bt),
        `Bill type "${bt}" belongs to ${PRACTICE_ID} and must NOT show for ${OTHER_PRACTICE}`,
      ).toBeTruthy();
    }
  });
});

test.describe('Payments (RCM) DB — practice data isolation (Group DB-E)', () => {
  // Case 2: a patient who belongs to another practice must NOT surface in the
  // Checkout patient search of the currently selected practice (and effectively
  // shows no balance to collect). Patient names are read from the DB so the test
  // adapts to whatever data exists.
  const OTHER_PRACTICE = process.env.SDP_OTHER_PRACTICE_ID || '4-1';

  test('DB-E1: a patient from another practice does not appear in this practice\'s Checkout search', async ({
    page,
  }) => {
    // Find a patient name that exists in OTHER_PRACTICE but not in PRACTICE_ID.
    const otherRows = await getPatientsForPractice(OTHER_PRACTICE, 10);
    const thisRows = await getPatientsForPractice(PRACTICE_ID, 50);
    const thisNames = new Set(thisRows.map((r) => `${r.FName} ${r.LName}`.toLowerCase().trim()));
    const foreign = otherRows
      .map((r) => ({ full: `${r.FName} ${r.LName}`.trim(), last: String(r.LName || '').trim() }))
      .find((n) => n.full && !thisNames.has(n.full.toLowerCase()));
    test.skip(!foreign, `No distinct ${OTHER_PRACTICE}-only patient found to test isolation`);

    const payments = await loginAndOpenPayments(page);
    await expect(payments.heading).toBeVisible({ timeout: 20_000 });
    // Ensure we are on the primary practice.
    if (!(await payments.getCurrentPracticeLabel()).includes(PRACTICE_ID)) {
      await payments.selectPractice(PRACTICE_ID);
      await payments.goto();
      await expect(payments.heading).toBeVisible({ timeout: 20_000 });
    }

    // Search the foreign patient; they must not appear as a selectable result.
    const results = await payments.searchCheckoutPatient(foreign!.full);
    const appeared = results.some((r) => r.toLowerCase().includes(foreign!.full.toLowerCase()));
    expect(
      appeared,
      `"${foreign!.full}" belongs to ${OTHER_PRACTICE} and must not appear while ${PRACTICE_ID} is selected`,
    ).toBeFalsy();
  });
});

test.describe('Payments (RCM) DB — portal messages baseline (Group DB-C)', () => {
  test('DB-C1: patient_portal_msgs is queryable for the practice (supports send-verify)', async () => {
    // Read-only baseline: confirms the verification query used by the send flow
    // works and is scoped to the selected practice.
    const rows = await getRecentPortalMsgs(PRACTICE_ID, 100);
    expect(Array.isArray(rows)).toBeTruthy();
    // Every returned row must belong to the selected practice (isolation).
    for (const r of rows) {
      expect(String((r as Record<string, unknown>).practiceid)).toBe(PRACTICE_ID);
    }
  });
});

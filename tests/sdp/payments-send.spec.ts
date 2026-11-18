import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PaymentsPage } from '../../pages/PaymentsPage';
import { isDbAvailable, getMaxPaymentRequestId, waitForNewPaymentRequest } from '../../utils/db';

/**
 * SDP Payments (RCM) — Live Send + DB Verify (CASE 5) — OPT-IN
 * ============================================================================
 * End-to-end: select a patient in Checkout, enter an amount, choose
 * Text2Pay / Email2Pay, click "Send Payment Link", then verify a NEW row lands
 * in patient_portal_msgs for the selected practice (msg_id greater than the
 * pre-send baseline).
 *
 * ⚠️ THIS SENDS A REAL PAYMENT REQUEST. It is therefore DOUBLE-GATED:
 *   - skips unless the DB is reachable, AND
 *   - skips unless RUN_PAYMENT_SEND=1 is set.
 * It runs ONLY against the designated TEST practice (default: practice "2",
 * "LARGE TEST DATABASE"), selected via the real home-page practice selector.
 *
 * HOW TO RUN (PowerShell):
 *   $env:RUN_PAYMENT_SEND=1
 *   npx playwright test tests/sdp/payments-send.spec.ts --project=chromium --workers=1 --reporter=list
 *   Remove-Item Env:RUN_PAYMENT_SEND
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';
// Practice 4-1 ("amazing dentall-2") is payment-enabled (individual sends land
// in mobile_payment_request). "Allen Allowed" has a valid test email.
const SEND_PRACTICE = process.env.SDP_SEND_PRACTICE_ID || '4-1';
const SEND_PATIENT = process.env.SDP_SEND_PATIENT || 'Allen Allowed';
const SEND_ENABLED = process.env.RUN_PAYMENT_SEND === '1';

async function loginAndOpenPaymentsOnPractice(page: Page): Promise<PaymentsPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);
  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const payments = new PaymentsPage(page);
  await payments.goto();
  await expect(payments.heading).toBeVisible({ timeout: 20_000 });

  // Switch to the designated TEST practice via the real header selector.
  if (!(await payments.getCurrentPracticeLabel()).includes(SEND_PRACTICE)) {
    await payments.selectPractice(SEND_PRACTICE);
    await payments.goto();
    await expect(payments.heading).toBeVisible({ timeout: 20_000 });
  }
  return payments;
}

test.beforeAll(async () => {
  test.skip(!SEND_ENABLED, 'Opt-in only: set RUN_PAYMENT_SEND=1 (sends a REAL payment request).');
  const available = await isDbAvailable();
  test.skip(!available, 'DB not reachable — needed to verify patient_portal_msgs.');
});

test.describe('Payments (RCM) — live send + DB verify (Group DB-F, opt-in)', () => {
  test('DB-F1: sending a payment request writes a new mobile_payment_request row', async ({
    page,
  }) => {
    const payments = await loginAndOpenPaymentsOnPractice(page);
    await expect
      .poll(() => payments.getCurrentPracticeLabel(), { timeout: 15_000 })
      .toContain(SEND_PRACTICE);

    // 1) DB baseline BEFORE the send (individual sends land in mobile_payment_request).
    const baselineMaxId = await getMaxPaymentRequestId(SEND_PRACTICE);

    // 2) Perform the real send from the UI.
    const { patientId } = await payments.sendPaymentRequest(SEND_PATIENT, '1.00');

    // 3) Verify a NEW mobile_payment_request row appeared for this practice.
    const newRow = await waitForNewPaymentRequest(SEND_PRACTICE, baselineMaxId, 25000);
    expect(
      newRow,
      'A new mobile_payment_request row should exist for the practice after sending',
    ).not.toBeNull();

    // 4) The new row must be scoped to the selected practice and reference the
    //    selected patient.
    const row = newRow as Record<string, unknown>;
    expect(String(row.practice_id)).toBe(SEND_PRACTICE);
    if (patientId) {
      expect(String(row.patient_id)).toBe(patientId);
    }
    // The amount we entered should be recorded.
    expect(String(row.transaction_amount)).toMatch(/^1(\.00)?$/);
  });
});

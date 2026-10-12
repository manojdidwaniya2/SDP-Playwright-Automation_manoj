import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';

/**
 * SDP Login — Account Lockout Suite (OPT-IN / RUN LAST)
 * ============================================================================
 * Verifies the failed-login throttle + temporary account-lockout behavior.
 *
 * ⚠️ WHY THIS IS A SEPARATE, OPT-IN SPEC
 * Triggering a lockout makes subsequent logins for that identifier fail for
 * ~15 minutes. Every other suite logs in during its run, so if this executed
 * alongside them it would break them. Therefore:
 *   - This spec is SKIPPED unless the env var RUN_LOCKOUT_TEST=1 is set.
 *   - Run it LAST, on its own, after all other suites have finished.
 *
 * ⚠️ NON-DESTRUCTIVE DESIGN
 * The automated lockout test uses a THROWAWAY username
 * (invalid_user_qa@example.com), NOT the real account. The live app enforces
 * the lockout per-identifier with a client-side countdown, so a fake username
 * is enough to exercise the full flow without touching the real account.
 *
 * OBSERVED LIVE BEHAVIOR (probed 2026-10-08):
 *   Attempt 1: "Login failed. Please try again."
 *   Attempt 2: "Login failed. Please try again."
 *   Attempt 3: "Please wait 2 seconds before trying again. (3/5 attempts)"
 *   Attempt 4: "Please wait 6 seconds before trying again. (4/5 attempts)"
 *   Attempt 5: "Account temporarily locked. Try again in 15:00."
 * So: 5-attempt threshold (NOT 3), progressive backoff from attempt 3, then a
 * 15-minute temporary lock.
 *
 * HOW TO RUN (PowerShell):
 *   $env:RUN_LOCKOUT_TEST=1; npx playwright test tests/sdp/login-lockout.spec.ts --project=chromium --workers=1 --reporter=list; Remove-Item Env:RUN_LOCKOUT_TEST
 */

const LOCKOUT_ENABLED = process.env.RUN_LOCKOUT_TEST === '1';

// Skip the entire file unless explicitly opted in.
test.skip(!LOCKOUT_ENABLED, 'Opt-in only: set RUN_LOCKOUT_TEST=1 and run LAST (locks the identifier ~15 min).');

// A disposable identifier so the real account is never locked.
const THROWAWAY_USER = process.env.LOCKOUT_TEST_USER || 'invalid_user_qa@example.com';
const WRONG_PASSWORD = 'WrongPass!123';

/** Read any visible lockout/throttle/failure message on the login screen. */
async function readLoginMessage(page: Page): Promise<string> {
  return await page.evaluate(() => {
    const texts = Array.from(
      document.querySelectorAll(
        '[role="alert"],[class*="error"],[class*="toast"],[class*="message"],[class*="alert"],p,span,div',
      ),
    )
      .map((e) => (e.textContent || '').trim())
      .filter((t) =>
        /fail|invalid|incorrect|lock|too many|attempt|try again|wrong|wait \d+ second/i.test(t),
      )
      .filter((t) => t.length < 200);
    // Return the most specific (longest) relevant message.
    return texts.sort((a, b) => b.length - a.length)[0] || '';
  });
}

async function submitWrong(page: Page, login: LoginPage, user: string, pass: string) {
  await login.usernameInput.fill(user);
  await login.passwordInput.fill(pass);
  await login.loginButton.click();
  // Backoff on later attempts can delay the message; give it room.
  await page.waitForTimeout(3_000);
}

test.describe('SDP Login - Account Lockout (opt-in, run last)', () => {
  test('L1: five failed attempts lock the account with progressive throttle', async ({
    page,
  }) => {
    const login = new LoginPage(page);
    await login.goto();

    const messages: string[] = [];
    for (let i = 1; i <= 5; i++) {
      await submitWrong(page, login, THROWAWAY_USER, WRONG_PASSWORD);
      messages.push(await readLoginMessage(page));
    }

    // Attempts 1-2: generic failure, still on /login.
    await expect(page).toHaveURL(/\/login/);
    expect(messages[0]).toMatch(/fail|invalid|incorrect|try again/i);

    // Attempts 3-4: progressive throttle with an (N/5 attempts) counter.
    expect(messages[2]).toMatch(/wait \d+ second|attempts/i);
    expect(messages[3]).toMatch(/wait \d+ second|attempts/i);

    // Attempt 5: temporary account lock with a countdown.
    expect(messages[4]).toMatch(/account.*lock|temporarily locked|try again in \d+:\d+/i);

    // Never authenticated at any point.
    await expect(page).toHaveURL(/\/login/);
  });

  /**
   * L2: After the lock, even CORRECT credentials must be rejected until the
   * lock expires.
   *
   * This runs ONLY when BOTH:
   *   - RUN_LOCKOUT_TEST=1, and
   *   - LOCKOUT_TEST_USER + LOCKOUT_TEST_PASS are provided for a DISPOSABLE
   *     real account you are willing to lock for ~15 minutes.
   *
   * It is intentionally NOT wired to the primary SDP_USERNAME/SDP_PASSWORD so a
   * stray run can never lock the main account used by all other suites.
   */
  test('L2: correct credentials are refused while the account is locked', async ({ page }) => {
    const lockUser = process.env.LOCKOUT_TEST_USER;
    const lockPass = process.env.LOCKOUT_TEST_PASS;
    test.skip(
      !lockUser || !lockPass,
      'Provide LOCKOUT_TEST_USER + LOCKOUT_TEST_PASS (a disposable real account) to verify post-lock rejection. Never use the primary account.',
    );

    const login = new LoginPage(page);
    await login.goto();

    // Lock the disposable account with 5 wrong attempts.
    for (let i = 1; i <= 5; i++) {
      await submitWrong(page, login, lockUser as string, WRONG_PASSWORD);
    }
    const lockedMsg = await readLoginMessage(page);
    expect(lockedMsg).toMatch(/account.*lock|temporarily locked|try again in \d+:\d+/i);

    // Now submit the CORRECT password — it must still be refused during the lock.
    await login.usernameInput.fill(lockUser as string);
    await login.passwordInput.fill(lockPass as string);
    await login.loginButton.click();
    await page.waitForTimeout(3_000);

    // Still on /login, and the lock message persists (no authentication).
    await expect(page).toHaveURL(/\/login/);
    const afterCorrect = await readLoginMessage(page);
    expect(afterCorrect).toMatch(/account.*lock|temporarily locked|try again in \d+:\d+/i);
  });
});

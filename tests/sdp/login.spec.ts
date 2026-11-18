import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';

/**
 * SDP Login Page — Regression Suite
 * ============================================================================
 * Covers the login page at /login.
 *
 * SAFETY: All cases are non-destructive. The only real side effect available
 * on this page is submitting the Forgot Password / Forgot Username forms (they
 * send a real reset email), so those tests only OPEN the view and verify the
 * Submit enable/disable state — they never click Submit.
 *
 * Groups:
 *   A. Page Load & Elements
 *   B. Field Behavior
 *   C. Validation (negative)
 *   D. Successful Login & routing
 *   E. Forgot Password / Username (open + validate, no submit)
 *   F. Security (input safety)
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function freshLogin(page: Page): Promise<LoginPage> {
  const login = new LoginPage(page);
  await login.goto();
  return login;
}

test.describe('SDP Login - Page Load & Elements (Group A)', () => {
  let login: LoginPage;

  test.beforeEach(async ({ page }) => {
    login = await freshLogin(page);
  });

  test('A1: login page loads at /login', async ({ page }) => {
    await expect(page).toHaveURL(/\/login/);
    expect(await page.title()).toBeTruthy();
  });

  test('A2: welcome heading is present', async () => {
    await expect(login.welcomeHeading).toBeVisible();
  });

  test('A3: username field is present and required', async () => {
    await expect(login.usernameInput).toBeVisible();
    await expect(login.usernameInput).toHaveAttribute('required', '');
  });

  test('A4: password field is present, masked, and required', async () => {
    await expect(login.passwordInput).toBeVisible();
    await expect(login.passwordInput).toHaveAttribute('type', 'password');
    await expect(login.passwordInput).toHaveAttribute('required', '');
  });

  test('A5: Sign In button is present and enabled', async () => {
    await expect(login.loginButton).toBeVisible();
    await expect(login.loginButton).toBeEnabled();
  });

  test('A6: Forgot Password / Username links are present', async () => {
    await expect(login.forgotPasswordLink).toBeVisible();
    await expect(login.forgotUsernameLink).toBeVisible();
  });

  test('A7: Remember my username checkbox is present and unchecked', async () => {
    await expect(login.rememberCheckbox).toBeVisible();
    await expect(login.rememberCheckbox).not.toBeChecked();
  });

  test('A8: Register link points to the sign-up URL', async () => {
    await expect(login.registerLink).toHaveAttribute(
      'href',
      'https://sikka.ai/SelfDrivingPractice'
    );
  });

  test('A9: footer links are present', async ({ page }) => {
    for (const name of ['Support', 'Terms of Service', 'Privacy Policy', 'HIPAA Policy']) {
      await expect(page.getByRole('link', { name })).toBeVisible();
    }
  });

  test('A10: authorized-use warning text is present', async () => {
    await expect(login.warningText).toBeVisible();
  });
});

test.describe('SDP Login - Field Behavior (Group B)', () => {
  let login: LoginPage;

  test.beforeEach(async ({ page }) => {
    login = await freshLogin(page);
  });

  test('B1: password is masked by default', async () => {
    expect(await login.getPasswordFieldType()).toBe('password');
  });

  test('B2: toggle reveals the password', async () => {
    await login.passwordInput.fill('SomePass123');
    await login.togglePasswordVisibility();
    expect(await login.getPasswordFieldType()).toBe('text');
  });

  test('B3: toggle hides the password again', async () => {
    await login.passwordInput.fill('SomePass123');
    await login.togglePasswordVisibility();
    await login.togglePasswordVisibility();
    expect(await login.getPasswordFieldType()).toBe('password');
  });

  test('B4: username field accepts and retains input', async () => {
    await login.usernameInput.fill('qa.tester@example.com');
    await expect(login.usernameInput).toHaveValue('qa.tester@example.com');
  });

  test('B5: Remember my username can be checked and unchecked', async () => {
    await login.rememberCheckbox.check();
    await expect(login.rememberCheckbox).toBeChecked();
    await login.rememberCheckbox.uncheck();
    await expect(login.rememberCheckbox).not.toBeChecked();
  });
});

test.describe('SDP Login - Validation (Group C)', () => {
  let login: LoginPage;

  test.beforeEach(async ({ page }) => {
    login = await freshLogin(page);
  });

  test('C1: submitting empty stays on /login with a required-field message', async ({
    page,
  }) => {
    await login.submit();
    await expect(page).toHaveURL(/\/login/);
    // Native HTML5 validation blocks submission of the required username.
    expect(await login.getValidationMessage('username')).not.toBe('');
  });

  test('C2: username only (no password) stays on /login', async ({ page }) => {
    await login.usernameInput.fill('someone@example.com');
    await login.submit();
    await expect(page).toHaveURL(/\/login/);
    expect(await login.getValidationMessage('password')).not.toBe('');
  });

  test('C3: password only (no username) stays on /login', async ({ page }) => {
    await login.passwordInput.fill('SomePass123');
    await login.submit();
    await expect(page).toHaveURL(/\/login/);
    expect(await login.getValidationMessage('username')).not.toBe('');
  });

  test('C4: invalid credentials show an error and stay on /login', async ({ page }) => {
    await login.attemptLogin('invalid_user_qa@example.com', 'WrongPass!123');
    await expect(page).toHaveURL(/\/login/);
    // The app shows a generic "Login failed…" message; assert an error is shown
    // rather than exact wording (the same text is reused for transient 500s).
    await expect(login.errorMessage.first()).toBeVisible({ timeout: 15_000 });
  });

  test('C5: whitespace-only credentials are rejected', async ({ page }) => {
    await login.attemptLogin('   ', '   ');
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('SDP Login - Successful Login & routing (Group D)', () => {
  test('D1: valid credentials sign in and leave /login', { tag: '@sanity' }, async ({ page }) => {
    const login = await freshLogin(page);
    await login.login(USERNAME, PASSWORD);
    await expect(page).not.toHaveURL(/\/login/, { timeout: 25_000 });
  });

  test('D2: authenticated user visiting /login is redirected away', async ({ page }) => {
    const login = await freshLogin(page);
    await login.login(USERNAME, PASSWORD);
    await expect(page).not.toHaveURL(/\/login/, { timeout: 25_000 });

    // Visiting /login again should not leave the user on the login form.
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await expect(page).not.toHaveURL(/\/login$/, { timeout: 15_000 });
  });

  test('D3: protected route while unauthenticated redirects to /login', async ({
    page,
  }) => {
    await page.goto('/intake-form-controller');
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });
});

test.describe('SDP Login - Forgot Password / Username (Group E)', () => {
  let login: LoginPage;

  test.beforeEach(async ({ page }) => {
    login = await freshLogin(page);
  });

  test('E1: Forgot Password opens the reset view', async () => {
    await login.openForgotPassword();
    await expect(login.recoveryHeading('Password')).toBeVisible();
    await expect(login.recoveryEmailInput).toBeVisible();
    await expect(login.recoverySubmitButton).toBeVisible();
  });

  test('E2: Forgot Password Submit is disabled until an email is entered', async () => {
    await login.openForgotPassword();
    await expect(login.recoverySubmitButton).toBeDisabled();
    await login.recoveryEmailInput.fill('reset.test@example.com');
    await expect(login.recoverySubmitButton).toBeEnabled();
    // Deliberately NOT clicking Submit (would send a real reset email).
  });

  test('E3: Forgot Password "Back to Login" returns to the form', async () => {
    await login.openForgotPassword();
    await login.backToLogin();
    await expect(login.usernameInput).toBeVisible();
  });

  test('E4: Forgot Username opens the recovery view', async () => {
    await login.openForgotUsername();
    await expect(login.recoveryHeading('Username')).toBeVisible();
    await expect(login.recoveryEmailInput).toBeVisible();
    await expect(login.recoverySubmitButton).toBeVisible();
  });

  test('E5: Forgot Username Submit is disabled until an email is entered', async () => {
    await login.openForgotUsername();
    await expect(login.recoverySubmitButton).toBeDisabled();
    await login.recoveryEmailInput.fill('recover.test@example.com');
    await expect(login.recoverySubmitButton).toBeEnabled();
  });

  test('E6: Forgot Username "Back to Login" returns to the form', async () => {
    await login.openForgotUsername();
    await login.backToLogin();
    await expect(login.usernameInput).toBeVisible();
  });
});

test.describe('SDP Login - Security (Group F)', () => {
  let login: LoginPage;

  test.beforeEach(async ({ page }) => {
    login = await freshLogin(page);
  });

  test('F1: SQL-injection-style input is handled safely', async ({ page }) => {
    await login.attemptLogin("' OR '1'='1", "' OR '1'='1");
    // Must not authenticate; stays on /login without crashing.
    await expect(page).toHaveURL(/\/login/);
    await expect(login.usernameInput).toBeVisible();
  });

  test('F2: XSS-style input does not execute and is handled safely', async ({ page }) => {
    let dialogFired = false;
    page.on('dialog', async (d) => {
      dialogFired = true;
      await d.dismiss().catch(() => {});
    });
    await login.attemptLogin('<script>alert(1)</script>', 'x<script>alert(2)</script>');
    await expect(page).toHaveURL(/\/login/);
    await expect(login.usernameInput).toBeVisible();
    expect(dialogFired).toBeFalsy();
  });
});

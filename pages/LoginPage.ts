import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * LoginPage - Page object for the SDP (Self Driving Practice) login page.
 * Selectors match the live app at https://sdp.sikkasoft.com/login.
 */
export class LoginPage extends BasePage {
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly errorMessage: Locator;
  readonly togglePasswordButton: Locator;

  // Page furniture
  readonly welcomeHeading: Locator;
  readonly rememberCheckbox: Locator;
  readonly forgotPasswordLink: Locator;
  readonly forgotUsernameLink: Locator;
  readonly registerLink: Locator;
  readonly warningText: Locator;

  // Forgot Password / Username views (shared email field + Submit + Back)
  readonly recoveryHeading: (kind: 'Password' | 'Username') => Locator;
  readonly recoveryEmailInput: Locator;
  readonly recoverySubmitButton: Locator;
  readonly backToLoginButton: Locator;

  constructor(page: Page) {
    super(page);
    // The SDP login inputs have no id/name, only placeholders.
    this.usernameInput = page.locator('input[placeholder="Username"]');
    this.passwordInput = page.locator('input[placeholder="Password"]');
    this.loginButton = page.locator('button.login-btn');
    // Error/validation messaging shown after a failed sign-in attempt.
    this.errorMessage = page.locator(
      '.error-message, .login-error, [class*="error"], [role="alert"]'
    );
    this.togglePasswordButton = page.locator('button.toggle-password');

    this.welcomeHeading = page.getByText('Welcome Back', { exact: true });
    this.rememberCheckbox = page.getByRole('checkbox', { name: 'Remember my username' });
    this.forgotPasswordLink = page.getByRole('link', { name: 'Forgot Password?' });
    this.forgotUsernameLink = page.getByRole('link', { name: 'Forgot Username?' });
    this.registerLink = page.getByRole('link', { name: 'Register' });
    this.warningText = page.getByText(/system is for the use of authorized users/i);

    this.recoveryHeading = (kind) =>
      page.getByRole('heading', { name: `Forgot your ${kind}?` });
    this.recoveryEmailInput = page.getByPlaceholder('Enter your Email');
    this.recoverySubmitButton = page.getByRole('button', { name: 'Submit' });
    this.backToLoginButton = page.getByRole('button', { name: '← Back to Login' });
  }

  /**
   * Navigate to the login page. The app redirects "/" to "/login".
   */
  async goto() {
    await this.navigate('/login');
    // Wait for the SPA login form to render.
    await this.usernameInput.waitFor({ state: 'visible', timeout: 30_000 });
  }

  /**
   * Perform login with credentials.
   *
   * The SDP app is a SPA: after clicking "Sign In" a valid login triggers a
   * client-side route change to "/ai-cockpit" (takes a few seconds) rather
   * than a full page load, so we wait on the URL leaving "/login".
   */
  async login(username: string, password: string) {
    if (username) {
      await this.fillInput(this.usernameInput, username);
    }
    if (password) {
      await this.fillInput(this.passwordInput, password);
    }
    await this.clickElement(this.loginButton);

    // Only wait for redirect when both fields were provided (a real attempt).
    if (username && password) {
      await this.page
        .waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 })
        .catch(() => {
          /* stays on /login for invalid credentials - handled by caller */
        });

      // The SDP auth endpoint (/api/v1/auth/login) intermittently returns a
      // transient 500 ("Login failed. Please try again."). When that happens
      // we're still on /login with valid credentials already filled - just
      // click Sign In again a couple of times before giving up.
      let attempts = 0;
      while (this.page.url().includes('/login') && attempts < 3) {
        attempts += 1;
        await this.clickElement(this.loginButton);
        await this.page
          .waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 })
          .catch(() => {
            /* retry loop condition re-checks the URL */
          });
      }
    }
  }

  /**
   * Get error message text after a failed login (null if none present).
   */
  async getErrorMessage(): Promise<string | null> {
    if (await this.errorMessage.first().isVisible().catch(() => false)) {
      return await this.errorMessage.first().textContent();
    }
    return null;
  }

  /**
   * Check if the login page is displayed (username field visible).
   */
  async isLoginPageDisplayed(): Promise<boolean> {
    return await this.isVisible(this.usernameInput);
  }

  /**
   * Fill the username field with a raw value (no auto-clear side effects
   * beyond fillInput) and submit. Used for security payload testing where we
   * want to submit arbitrary strings without waiting for a successful
   * redirect.
   */
  async attemptLogin(username: string, password: string) {
    await this.fillInput(this.usernameInput, username);
    if (password) {
      await this.fillInput(this.passwordInput, password);
    }
    await this.clickElement(this.loginButton);
    // Give the SPA a moment to process/validate without asserting redirect.
    await this.page.waitForTimeout(1_500);
  }

  /**
   * Click Sign In directly without pre-filling (used for empty-submit /
   * native-validation checks).
   */
  async submit() {
    await this.clickElement(this.loginButton);
    await this.page.waitForTimeout(1_000);
  }

  /** The current password input `type` attribute ("password" | "text"). */
  async getPasswordFieldType(): Promise<string | null> {
    return await this.passwordInput.getAttribute('type');
  }

  /** Toggle password visibility via the eye button. */
  async togglePasswordVisibility() {
    await this.clickElement(this.togglePasswordButton);
    await this.page.waitForTimeout(200);
  }

  /** Native (HTML5) validation message for a required field. */
  async getValidationMessage(field: 'username' | 'password'): Promise<string> {
    const locator = field === 'username' ? this.usernameInput : this.passwordInput;
    return await locator.evaluate((el) => (el as HTMLInputElement).validationMessage);
  }

  /** Open the "Forgot your Password?" recovery view. */
  async openForgotPassword() {
    await this.forgotPasswordLink.click();
    await this.recoveryHeading('Password').waitFor({ state: 'visible', timeout: 10_000 });
  }

  /** Open the "Forgot your Username?" recovery view. */
  async openForgotUsername() {
    await this.forgotUsernameLink.click();
    await this.recoveryHeading('Username').waitFor({ state: 'visible', timeout: 10_000 });
  }

  /** Return from a recovery view to the login form. */
  async backToLogin() {
    await this.backToLoginButton.click();
    await this.usernameInput.waitFor({ state: 'visible', timeout: 10_000 });
  }
}

import { test, expect, Page, BrowserContext } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PaymentsRcmSettingsPage } from '../../pages/PaymentsRcmSettingsPage';

/**
 * Settings -> Payments (RCM): bank details configuration
 * ============================================================================
 * Covers the requirement:
 *
 *   1. When Sikka Merchant is the DEFAULT payment provider, the bank details
 *      configuration ("Payouts") renders at the BOTTOM of the Payments (RCM)
 *      settings panel.
 *
 *   2. On the second step of the "Connect bank account" wizard there is a
 *      "Use this bank account for all my practices (N)" checkbox:
 *        - unchecked -> the account is configured for the CURRENT practice only
 *        - checked   -> the account is configured for ALL N practices, and
 *                       overrides bank details already set on a practice
 *
 * ENVIRONMENT: this spec runs against the DEV host (devsdp.sikkasoft.com), not
 * whatever SDP_BASE_URL points at, because groups E/F type bank data into the
 * wizard. Override with SDP_DEV_BASE_URL if dev moves.
 *
 * ----------------------------------------------------------------------------
 * SAFETY
 * ----------------------------------------------------------------------------
 * Groups A-G are NON-PERSISTING. Opening the wizard, filling step 1, moving to
 * the review step and ticking the review checkboxes are all client-side only -
 * the write happens exclusively on "Confirm & connect", which groups A-G never
 * click. afterEach discards any open wizard via the X.
 *
 * Group H DOES submit and overwrites real payout destinations. It is skipped
 * unless RUN_BANK_WRITE_TEST=1 is set, and it needs BANK_* / SDP_PRACTICE_A /
 * SDP_PRACTICE_B to be provided so no placeholder data is ever written.
 *
 * Groups:
 *   A. Access & panel load
 *   B. Provider configuration (Sikka Merchant default)
 *   C. Default Payment Type
 *   D. Bank details section visibility & placement   <-- requirement 1
 *   E. Wizard step 1 - structure & validation
 *   F. Wizard step 2 - review & "all my practices"   <-- requirement 2
 *   G. Wizard navigation & discard safety
 *   H. Persistence of the practice-scope choice (OPT-IN, destructive)
 */

const DEV_BASE_URL = process.env.SDP_DEV_BASE_URL || 'https://devsdp.sikkasoft.com';

// Run this whole file against dev regardless of the suite-wide SDP_BASE_URL.
test.use({ baseURL: DEV_BASE_URL });

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

/**
 * Non-persisting sample data for the review-step assertions. 021000021 is a
 * checksum-valid ABA routing number. These values are never submitted by
 * groups A-G; the wizard is always discarded.
 */
const DRAFT = {
  legalBusinessName: 'QA Automation Test Business',
  email: 'qa.automation@example.com',
  phone: '4155550123',
  routingNumber: '021000021',
  accountNumber: '000123456789',
  beneficiaryName: 'QA Automation Recipient',
};

async function openPaymentsRcm(page: Page): Promise<PaymentsRcmSettingsPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const rcm = new PaymentsRcmSettingsPage(page);
  await rcm.open();
  return rcm;
}

test.describe('Payments (RCM) - bank details configuration', () => {
  // One authenticated session is shared across the whole file.
  //
  // Logging in per test (the pattern the older specs use) means ~45 sign-ins
  // against dev, which made the host slow enough to time out navigations and
  // turned several tests flaky. Serial mode plus a single context cuts that to
  // one sign-in; each test still starts from a freshly navigated panel via the
  // beforeEach below, so they remain order-independent in what they assert.
  test.describe.configure({ mode: 'serial' });

  let context: BrowserContext;
  let page: Page;
  let rcm: PaymentsRcmSettingsPage;
  /** Label of a practice that has a payout destination, or null if none do. */
  let bankPractice: string | null = null;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      baseURL: DEV_BASE_URL,
      viewport: { width: 1920, height: 1080 },
    });
    page = await context.newPage();
    // Dev is noticeably slower than prod.
    page.setDefaultNavigationTimeout(60_000);
    rcm = await openPaymentsRcm(page);
    await expect(rcm.panelHeading).toBeVisible({ timeout: 30_000 });

    // Groups D-G need a practice that actually HAS a payout destination.
    // Which practices do is seeded state that changes over time, so discover
    // one instead of assuming the practice we happened to land on.
    bankPractice = await rcm.selectPracticeWithBankDetails();
  });

  test.afterAll(async () => {
    await context?.close().catch(() => {});
  });

  // Re-navigate to a clean panel before each test (no re-login).
  test.beforeEach(async () => {
    await rcm.closeWizard().catch(() => {});
    await rcm.open();
    await expect(rcm.panelHeading).toBeVisible({ timeout: 30_000 });
  });

  // Never leave a half-filled wizard open for the next test.
  test.afterEach(async () => {
    await rcm?.closeWizard().catch(() => {});
  });

  // -------------------------------------------------------------------------
  // Group A — Access & panel load
  // -------------------------------------------------------------------------
  test.describe('Access & panel load (Group A)', () => {
    test('A1: Payments (RCM) panel loads on the dev host', async () => {
      expect(page.url()).toContain(new URL(DEV_BASE_URL).host);
      await expect(page).toHaveURL(/\/settings/);
      await expect(rcm.panelHeading).toHaveText('Payments (RCM)');
    });

    test('A2: panel subtitle is present', async () => {
      await expect(rcm.panelSubtitle.first()).toContainText(/Manage your payment settings/i);
    });

    test('A3: provider and payment-type sections always render', async () => {
      await expect(rcm.providerSectionTitle).toBeVisible();
      await expect(rcm.paymentTypeSectionTitle).toBeVisible();
      // The Payouts section is conditional - covered by Groups D and I.
    });
  });

  // -------------------------------------------------------------------------
  // Group B — Provider configuration
  // -------------------------------------------------------------------------
  test.describe('Provider configuration (Group B)', () => {
    test('B1: Sikka Merchant is listed as a built-in provider', async () => {
      await expect(rcm.sikkaMerchantName.first()).toBeVisible();
      await expect(rcm.sikkaMerchantMeta.first()).toContainText(/Built-in provider/i);
    });

    test('B2: Sikka Merchant carries the "Default" badge', async () => {
      await expect(rcm.providerBadge(PaymentsRcmSettingsPage.SIKKA_MERCHANT).first()).toHaveText(
        /Default/i,
      );
      expect(await rcm.isProviderDefault(PaymentsRcmSettingsPage.SIKKA_MERCHANT)).toBe(true);
      expect(await rcm.getDefaultProviderName()).toMatch(/Sikka Merchant/i);
      expect(await rcm.isSikkaMerchantDefault()).toBe(true);
    });

    test('B3: provider card expands and collapses', async () => {
      expect(await rcm.isSikkaMerchantCardExpanded()).toBe(false);
      await rcm.toggleSikkaMerchantCard();
      expect(await rcm.isSikkaMerchantCardExpanded()).toBe(true);
      await rcm.toggleSikkaMerchantCard();
      expect(await rcm.isSikkaMerchantCardExpanded()).toBe(false);
    });

    test('B4: expanded Sikka card explains it needs no configuration', async () => {
      await rcm.toggleSikkaMerchantCard();
      await expect(
        rcm.providerCard(PaymentsRcmSettingsPage.SIKKA_MERCHANT).first(),
      ).toContainText(/built-in provider and requires no additional configuration/i);
      // The card owns its OWN set-default button; it must be read scoped to the
      // card, never via a global .ppc-btn-save-default (dev has two cards).
      await expect(rcm.setDefaultButton.first()).toBeVisible();
    });

    test.fail(
      'B5: the default provider must not offer an enabled "Set as default"',
      async () => {
        // DEFECT (dev): the Sikka Merchant card is flagged default - it has the
        // prc-provider-card--default class and the "Default" badge - yet its
        // expanded body renders an ENABLED "Set as default" button. Production
        // renders "Already default" in a disabled state for the same state.
        // Marked test.fail so the suite stays honest: it passes while the bug is
        // present and starts reporting once the button is corrected.
        await rcm.toggleSikkaMerchantCard();
        expect(await rcm.isProviderDefault(PaymentsRcmSettingsPage.SIKKA_MERCHANT)).toBe(true);
        const button = rcm.setDefaultButton.first();
        await expect(button).toBeVisible();
        await expect(button).toBeDisabled();
        await expect(button).toContainText(/Already default/i);
      },
    );

    test('B6: a second, unconfigured provider is listed and is not default', async () => {
      const names = await rcm.getProviderNames();
      if (!names.some((n) => /Payrix/i.test(n))) {
        test.skip(true, 'Global Payments Payrix is not present on this environment');
      }
      const payrix = PaymentsRcmSettingsPage.PAYRIX;
      await expect(rcm.providerCard(payrix).first()).toBeVisible();
      expect(await rcm.isProviderDefault(payrix)).toBe(false);
      // The badge reflects the practice's onboarding state, which is seeded
      // data and changes ("Not set up" -> "Configured" once a merchant record
      // exists). Assert it is a known state rather than pinning one value.
      await expect(rcm.providerBadge(payrix).first()).toHaveText(
        /Not set up|Configured|Available/i,
      );
    });

    test('B7: exactly one provider is marked default', async () => {
      await expect(rcm.defaultProviderCard).toHaveCount(1);
      await expect(rcm.defaultBadge).toHaveCount(1);
    });

    test('B8: non-production environments warn that the QA gateway is in use', async () => {
      if ((await rcm.environmentNotice.count()) === 0) {
        test.skip(true, 'no environment notice on this host');
      }
      await expect(rcm.environmentNotice.first()).toContainText(/Test environment/i);
      await expect(rcm.environmentNotice.first()).toContainText(/No real payments are processed/i);
    });
  });

  // -------------------------------------------------------------------------
  // Group C — Default Payment Type
  // -------------------------------------------------------------------------
  test.describe('Default Payment Type (Group C)', () => {
    test('C1: payment type select and label are present', async () => {
      await expect(rcm.paymentTypeLabel.first()).toBeVisible();
      await expect(rcm.paymentTypeSelect.first()).toBeVisible();
    });

    test('C2: select offers the expected payment types', async () => {
      const options = await rcm.getPaymentTypeOptions();
      expect(options).toEqual(PaymentsRcmSettingsPage.PAYMENT_TYPES);
    });

    test('C3: a payment type is pre-selected', async () => {
      const value = await rcm.getDefaultPaymentTypeValue();
      const label = await rcm.getDefaultPaymentTypeLabel();
      expect(value).not.toBe('');
      expect(label).not.toBe('-- Select Payment Type --');
    });

    test('C4: Save is disabled until the payment type changes', async () => {
      await expect(rcm.paymentTypeSaveButton.first()).toBeDisabled();
    });
  });

  // -------------------------------------------------------------------------
  // Group D — Bank details section visibility & placement  (requirement 1)
  // -------------------------------------------------------------------------
  test.describe('Bank details section (Group D)', () => {
    test.beforeEach(() => {
      test.skip(
        !bankPractice,
        'no practice on this account currently has a payout destination configured',
      );
    });

    test('D1: bank details section is shown when Sikka Merchant is default', async () => {
      expect(await rcm.isSikkaMerchantDefault()).toBe(true);
      expect(await rcm.isBankDetailsSectionVisible()).toBe(true);
      await expect(rcm.payoutsHeading).toHaveText('Payouts');
      await expect(rcm.payoutsSubtitle.first()).toContainText(
        /Choose where patient payments are deposited/i,
      );
    });

    test('D2: bank details section sits at the BOTTOM of the panel', async () => {
      expect(await rcm.isBankDetailsSectionLast()).toBe(true);
    });

    test('D3: visibility of the bank section tracks the default provider', async () => {
      // The invariant from the requirement: the bank-details section is shown
      // if and only if the default provider is Sikka Merchant. The negative half
      // is covered against a real practice in Group I.
      const isSikka = await rcm.isSikkaMerchantDefault();
      const hasBank = await rcm.isBankDetailsSectionVisible();
      expect(hasBank).toBe(isSikka);
    });

    test('D4: the bank section belongs to the default provider, not to a second one', async () => {
      // Only one Payouts block may exist, regardless of how many providers are
      // listed - the bank details follow the DEFAULT provider.
      await expect(rcm.payoutsSection).toHaveCount(1);
      expect(await rcm.getSectionCount()).toBe(3);
    });

    test('D5: payout destination card shows the four masked bank fields', async () => {
      await expect(rcm.payoutDestinationTitle.first()).toBeVisible();
      const fields = await rcm.getPayoutDestination();
      for (const label of PaymentsRcmSettingsPage.PAYOUT_FIELD_LABELS) {
        expect(Object.keys(fields)).toContain(label);
      }
      // Account and routing numbers must never be shown in full.
      expect(fields['Account number']).toMatch(/[*•]/);
      expect(fields['Routing number']).toMatch(/[*•]/);
    });

    test('D6: "Change bank account" button is present and enabled', async () => {
      await expect(rcm.changeBankAccountButton.first()).toBeVisible();
      await expect(rcm.changeBankAccountButton.first()).toBeEnabled();
    });
  });

  // -------------------------------------------------------------------------
  // Group E — Wizard step 1
  // -------------------------------------------------------------------------
  test.describe('Wizard step 1 - account details (Group E)', () => {
    test.beforeEach(async () => {
      test.skip(!bankPractice, 'no practice with a payout destination to open the wizard from');
      await rcm.openBankWizard();
    });

    test('E1: wizard opens with a 2-step stepper on step 1', async () => {
      await expect(rcm.wizard).toBeVisible();
      await expect(rcm.wizardTitle).toHaveText('Connect bank account');
      expect(await rcm.getStepLabels()).toEqual(['Account details', 'Review & confirm']);
      expect(await rcm.getActiveStepIndex()).toBe(1);
      await expect(rcm.stepHeading.first()).toHaveText('Account details');
    });

    test('E2: all seven bank fields are present', async () => {
      for (const id of PaymentsRcmSettingsPage.BANK_FIELD_IDS) {
        await expect(rcm.bankField(id).first()).toBeVisible();
      }
    });

    test('E3: account number fields are masked by default', async () => {
      await expect(rcm.bankField('accountNumber').first()).toHaveAttribute('type', 'password');
      await expect(rcm.bankField('accountNumberConfirm').first()).toHaveAttribute(
        'type',
        'password',
      );
      await expect(rcm.visibilityToggles).toHaveCount(2);
    });

    test('E4: eye toggle reveals the account number', async () => {
      const field = rcm.bankField('accountNumber').first();
      await rcm.visibilityToggles.first().click({ force: true });
      await expect(field).toHaveAttribute('type', 'text');
      await rcm.visibilityToggles.first().click({ force: true });
      await expect(field).toHaveAttribute('type', 'password');
    });

    test('E5: Continue on an empty form reports every required field', async () => {
      await rcm.clickContinue();
      // Still on step 1 - validation blocked the advance.
      expect(await rcm.getActiveStepIndex()).toBe(1);
      const errors = await rcm.getFieldErrors();
      for (const expected of [
        'Legal Business Name is required',
        'Email is required',
        'Phone is required',
        'Routing Number is required',
        'Account Number is required',
        'Please re-enter your Account Number',
        'Recipient Name is required',
      ]) {
        expect(errors.join(' | ')).toContain(expected);
      }
      expect(await rcm.getErroredFieldCount()).toBe(7);
    });

    test('E6: mismatched account numbers block the advance', async () => {
      await rcm.fillBankDetails({ ...DRAFT, accountNumberConfirm: '999999999999' });
      await rcm.clickContinue();
      expect(await rcm.getActiveStepIndex()).toBe(1);
      expect((await rcm.getFieldErrors()).join(' | ')).toMatch(/match|re-enter/i);
    });

    test('E7: routing number is capped at 9 digits', async () => {
      await expect(rcm.bankField('routingNumber').first()).toHaveAttribute('maxlength', '9');
      await rcm.bankField('routingNumber').first().fill('1234567890123');
      expect(await rcm.bankField('routingNumber').first().inputValue()).toHaveLength(9);
    });

    test('E8: phone is auto-formatted from 10 digits', async () => {
      await rcm.bankField('phone').first().fill('4155550123');
      expect(await rcm.bankField('phone').first().inputValue()).toBe('(415) 555-0123');
    });

    test('E9: a complete form advances to step 2', async () => {
      await rcm.fillBankDetails(DRAFT);
      await rcm.clickContinue();
      expect(await rcm.getActiveStepIndex()).toBe(2);
      await expect(rcm.step2).toBeVisible();
    });
  });

  // -------------------------------------------------------------------------
  // Group F — Wizard step 2: review & "all my practices"  (requirement 2)
  // -------------------------------------------------------------------------
  test.describe('Wizard step 2 - review & practice scope (Group F)', () => {
    test.beforeEach(async () => {
      test.skip(!bankPractice, 'no practice with a payout destination to open the wizard from');
      await rcm.openBankWizard();
      await rcm.fillBankDetails(DRAFT);
      await rcm.clickContinue();
      await expect(rcm.step2).toBeVisible({ timeout: 15_000 });
    });

    test('F1: review step shows the entered details read-back', async () => {
      await expect(rcm.stepHeading.first()).toHaveText('Review & confirm');
      await expect(rcm.reviewCardTitle.first()).toHaveText('Bank account details');
      const values = await rcm.getReviewValues();
      expect(Object.keys(values)).toEqual(PaymentsRcmSettingsPage.REVIEW_ROW_LABELS);
      expect(values['Legal Business Name']).toBe(DRAFT.legalBusinessName);
      expect(values['Email']).toBe(DRAFT.email);
      expect(values['Recipient Name']).toBe(DRAFT.beneficiaryName);
    });

    test('F2: review step masks routing and account numbers', async () => {
      const values = await rcm.getReviewValues();
      expect(values['Routing Number']).toMatch(/^[•*]+\d{4}$/);
      expect(values['Account Number']).toMatch(/^[•*]+\d{4}$/);
      // The full secret must never reach the review screen.
      expect(values['Routing Number']).not.toContain(DRAFT.routingNumber);
      expect(values['Account Number']).not.toContain(DRAFT.accountNumber);
    });

    test('F3: exactly two checkboxes, both unchecked by default', async () => {
      await expect(rcm.confirmCheckboxLabels).toHaveCount(2);
      await expect(rcm.ownershipCheckbox.first()).not.toBeChecked();
      await expect(rcm.allPracticesCheckbox.first()).not.toBeChecked();
    });

    test('F4: "Use this bank account for all my practices" is present with a count', async () => {
      await expect(rcm.allPracticesLabel.first()).toBeVisible();
      await expect(rcm.allPracticesLabel.first()).toContainText(
        /Use this bank account for all my practices/i,
      );
      const count = await rcm.getAllPracticesCount();
      expect(count).not.toBeNull();
      expect(count as number).toBeGreaterThan(1);
    });

    test('F5: default scope is the current practice only (checkbox unchecked)', async () => {
      // Requirement: unchecked => configure for THIS practice only. The
      // default state must therefore be unchecked, so an operator never
      // rewrites every practice by accident.
      expect(await rcm.isAllPracticesChecked()).toBe(false);
    });

    test('F6: "all my practices" can be ticked and unticked', async () => {
      await rcm.setAllPractices(true);
      await expect(rcm.allPracticesCheckbox.first()).toBeChecked();
      await rcm.setAllPractices(false);
      await expect(rcm.allPracticesCheckbox.first()).not.toBeChecked();
    });

    test('F7: "Confirm & connect" is gated by the ownership checkbox', async () => {
      await expect(rcm.confirmAndConnectButton.first()).toBeDisabled();
      await rcm.setOwnershipConfirmed(true);
      await expect(rcm.confirmAndConnectButton.first()).toBeEnabled();
      await rcm.setOwnershipConfirmed(false);
      await expect(rcm.confirmAndConnectButton.first()).toBeDisabled();
    });

    test('F8: the practice-scope checkbox alone does not enable Confirm', async () => {
      // Ticking only "all my practices" must not satisfy the ownership gate.
      await rcm.setAllPractices(true);
      await expect(rcm.confirmAndConnectButton.first()).toBeDisabled();
    });

    test('F9: the practice count matches the global practice selector', async () => {
      const shown = await rcm.getAllPracticesCount();
      await rcm.closeWizard();

      // The header practice selector is a DIV (not a button) and renders twice
      // (desktop + mobile); its options are .practice-dropdown-item entries.
      const available = await rcm.countSelectablePractices();
      expect(available).toBeGreaterThan(0);
      expect(shown).toBe(available);
    });

    test('F10: security hint about changing payout destination is shown', async () => {
      await expect(rcm.confirmHint.first()).toContainText(
        /Changing payout destination later may trigger a security review/i,
      );
    });
  });

  // -------------------------------------------------------------------------
  // Group G — Navigation & discard safety
  // -------------------------------------------------------------------------
  test.describe('Wizard navigation & discard safety (Group G)', () => {
    test.beforeEach(() => {
      test.skip(!bankPractice, 'no practice with a payout destination to open the wizard from');
    });

    test('G1: Back returns to step 1 with the entered values retained', async () => {
      await rcm.openBankWizard();
      await rcm.fillBankDetails(DRAFT);
      await rcm.clickContinue();
      await expect(rcm.step2).toBeVisible();

      await rcm.clickBack();
      expect(await rcm.getActiveStepIndex()).toBe(1);
      expect(await rcm.bankField('legalBusinessName').first().inputValue()).toBe(
        DRAFT.legalBusinessName,
      );
      expect(await rcm.bankField('routingNumber').first().inputValue()).toBe(DRAFT.routingNumber);
    });

    test('G2: "Edit" on the review card returns to step 1', async () => {
      await rcm.openBankWizard();
      await rcm.fillBankDetails(DRAFT);
      await rcm.clickContinue();
      await rcm.reviewEditLink.first().click({ force: true });
      expect(await rcm.getActiveStepIndex()).toBe(1);
    });

    test('G3: closing the wizard discards the draft and keeps the saved account', async () => {
      const before = await rcm.getPayoutDestination();

      await rcm.openBankWizard();
      await rcm.fillBankDetails(DRAFT);
      await rcm.clickContinue();
      await rcm.setOwnershipConfirmed(true);
      await rcm.setAllPractices(true);
      // Discard WITHOUT confirming.
      await rcm.closeWizard();
      await expect(rcm.wizard).toBeHidden();

      const after = await rcm.getPayoutDestination();
      expect(after).toEqual(before);
    });

    test('G4: reopening the wizard starts clean on step 1', async () => {
      await rcm.openBankWizard();
      await rcm.fillBankDetails(DRAFT);
      await rcm.closeWizard();

      await rcm.openBankWizard();
      expect(await rcm.getActiveStepIndex()).toBe(1);
      expect(await rcm.bankField('legalBusinessName').first().inputValue()).toBe('');
    });
  });
});

// ---------------------------------------------------------------------------
// Group I — Negative case: bank details hidden when a non-Sikka provider is
// the default  (the other half of requirement 1)
// ---------------------------------------------------------------------------
/**
 * The account has practices configured both ways, so the negative case needs no
 * destructive change - only a practice switch:
 *
 *   4-2 amazing dental - 3 : Sikka Merchant = Default  -> Payouts PRESENT
 *   4-1 amazing dentall-2  : Payrix = Default          -> Payouts ABSENT
 *
 * Runs in its own browser context because switching practice changes session
 * state that the Group A-G tests rely on.
 */
const NON_SIKKA_PRACTICE = process.env.SDP_PRACTICE_NON_SIKKA || '4-1';

test.describe('Bank details hidden for a non-Sikka default provider (Group I)', () => {
  test.describe.configure({ mode: 'serial' });

  let context: BrowserContext;
  let page: Page;
  let rcm: PaymentsRcmSettingsPage;
  let switched = false;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      baseURL: DEV_BASE_URL,
      viewport: { width: 1920, height: 1080 },
    });
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60_000);
    rcm = await openPaymentsRcm(page);
    switched = await rcm.switchPractice(NON_SIKKA_PRACTICE);
    if (switched) {
      await rcm.open();
    }
  });

  test.afterAll(async () => {
    await context?.close().catch(() => {});
  });

  test.beforeEach(async () => {
    test.skip(!switched, `practice "${NON_SIKKA_PRACTICE}" is not selectable on this account`);
    // The default provider for this practice is seeded data, not something the
    // suite controls - if it ever flips to Sikka the negative case is moot.
    test.skip(
      await rcm.isSikkaMerchantDefault(),
      `practice "${NON_SIKKA_PRACTICE}" now has Sikka Merchant as default; ` +
        'set SDP_PRACTICE_NON_SIKKA to a practice whose default provider is not Sikka',
    );
  });

  test('I1: the default provider is not Sikka Merchant', async () => {
    const defaultProvider = await rcm.getDefaultProviderName();
    expect(defaultProvider).not.toBeNull();
    expect(defaultProvider).not.toMatch(/Sikka Merchant/i);
    expect(await rcm.isProviderDefault(PaymentsRcmSettingsPage.PAYRIX)).toBe(true);
  });

  test('I2: Sikka Merchant is listed but only as "Available"', async () => {
    await expect(rcm.providerBadge(PaymentsRcmSettingsPage.SIKKA_MERCHANT).first()).toHaveText(
      /Available/i,
    );
    expect(await rcm.isProviderDefault(PaymentsRcmSettingsPage.SIKKA_MERCHANT)).toBe(false);
  });

  test('I3: the bank details section is NOT rendered', async () => {
    // open() already waited out the window in which the section would arrive.
    expect(await rcm.isBankDetailsSectionVisible()).toBe(false);
    await expect(rcm.payoutsSection).toHaveCount(0);
    await expect(rcm.payoutsHeading).toHaveCount(0);
    await expect(rcm.payoutDestinationCard).toHaveCount(0);
  });

  test('I4: there is no way to change the bank account', async () => {
    await expect(rcm.changeBankAccountButton).toHaveCount(0);
  });

  test('I5: the panel renders only the two non-payout sections', async () => {
    expect(await rcm.getSectionCount()).toBe(2);
    await expect(rcm.providerSectionTitle).toBeVisible();
    await expect(rcm.paymentTypeSectionTitle).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Group H — Persistence of the practice-scope choice (OPT-IN, DESTRUCTIVE)
// ---------------------------------------------------------------------------
/**
 * These tests click "Confirm & connect" and therefore OVERWRITE the real payout
 * destination - for one practice, or for every practice when the "all my
 * practices" box is ticked. They are skipped unless you opt in:
 *
 *   $env:RUN_BANK_WRITE_TEST=1
 *   $env:BANK_LEGAL_NAME="..."; $env:BANK_EMAIL="..."; $env:BANK_PHONE="..."
 *   $env:BANK_ROUTING="..."; $env:BANK_ACCOUNT="..."; $env:BANK_RECIPIENT="..."
 *   $env:SDP_PRACTICE_A="4-2"; $env:SDP_PRACTICE_B="4-1"
 *   npx playwright test tests/sdp/payments-rcm-bank-details.spec.ts -g "Group H" --project=chromium --workers=1
 *
 * There is no UI path to restore the previous account, so only run this on dev
 * with bank values you are happy to leave in place.
 */
const WRITE_ENABLED = process.env.RUN_BANK_WRITE_TEST === '1';

const WRITE_BANK = {
  legalBusinessName: process.env.BANK_LEGAL_NAME || '',
  email: process.env.BANK_EMAIL || '',
  phone: process.env.BANK_PHONE || '',
  routingNumber: process.env.BANK_ROUTING || '',
  accountNumber: process.env.BANK_ACCOUNT || '',
  beneficiaryName: process.env.BANK_RECIPIENT || '',
};
const PRACTICE_A = process.env.SDP_PRACTICE_A || '';
const PRACTICE_B = process.env.SDP_PRACTICE_B || '';

test.describe('Practice-scope persistence (Group H) [destructive, opt-in]', () => {
  test.skip(
    !WRITE_ENABLED,
    'Set RUN_BANK_WRITE_TEST=1 (plus BANK_* and SDP_PRACTICE_A/B) to run the destructive write path.',
  );

  test.beforeAll(() => {
    const missing = Object.entries(WRITE_BANK)
      .filter(([, v]) => !v)
      .map(([k]) => k);
    if (!PRACTICE_A) missing.push('SDP_PRACTICE_A');
    if (!PRACTICE_B) missing.push('SDP_PRACTICE_B');
    if (missing.length) {
      throw new Error(
        `Group H needs real values - missing: ${missing.join(', ')}. ` +
          'Refusing to write placeholder bank details.',
      );
    }
  });

  test('H1: unchecked scope updates ONLY the current practice', async ({ page }) => {
    test.setTimeout(240_000);
    const rcm = await openPaymentsRcm(page);

    await rcm.selectPractice(PRACTICE_B);
    await rcm.open();
    const practiceBBefore = await rcm.getPayoutDestination();

    await rcm.selectPractice(PRACTICE_A);
    await rcm.open();

    await rcm.openBankWizard();
    await rcm.fillBankDetails(WRITE_BANK);
    await rcm.clickContinue();
    await expect(rcm.step2).toBeVisible();
    await rcm.setAllPractices(false);
    await rcm.setOwnershipConfirmed(true);
    await rcm.confirmAndConnect();

    // Practice A now shows the new account.
    await rcm.open();
    const practiceAAfter = await rcm.getPayoutDestination();
    expect(practiceAAfter['Account number']).toContain(WRITE_BANK.accountNumber.slice(-4));

    // Practice B is untouched.
    await rcm.selectPractice(PRACTICE_B);
    await rcm.open();
    expect(await rcm.getPayoutDestination()).toEqual(practiceBBefore);
  });

  test('H2: checked scope updates ALL practices and overrides a practice-specific account', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const rcm = await openPaymentsRcm(page);

    // Practice B must already hold a DIFFERENT account for the override half
    // of the requirement to mean anything.
    await rcm.selectPractice(PRACTICE_B);
    await rcm.open();
    const practiceBBefore = await rcm.getPayoutDestination();
    expect(practiceBBefore['Account number']).not.toContain(WRITE_BANK.accountNumber.slice(-4));

    await rcm.selectPractice(PRACTICE_A);
    await rcm.open();

    await rcm.openBankWizard();
    await rcm.fillBankDetails(WRITE_BANK);
    await rcm.clickContinue();
    await expect(rcm.step2).toBeVisible();
    await rcm.setAllPractices(true);
    await rcm.setOwnershipConfirmed(true);
    await rcm.confirmAndConnect();

    const last4 = WRITE_BANK.accountNumber.slice(-4);

    await rcm.open();
    expect((await rcm.getPayoutDestination())['Account number']).toContain(last4);

    // Practice B was overridden by the account-wide change.
    await rcm.selectPractice(PRACTICE_B);
    await rcm.open();
    expect((await rcm.getPayoutDestination())['Account number']).toContain(last4);
  });
});

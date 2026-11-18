import { Page, Locator } from '@playwright/test';
import { SettingsPage } from './SettingsPage';

/**
 * PaymentsRcmSettingsPage - Page object for Settings -> "Payments (RCM)".
 *
 * Route: /settings, then the "Payments (RCM)" category in the left nav.
 * Selectors below were captured from the live app (sdp.sikkasoft.com).
 *
 * ---------------------------------------------------------------------------
 * PANEL LAYOUT (root: .payments-rcm)
 * ---------------------------------------------------------------------------
 *  1. "Provider configuration"  (.prc-section-block)
 *       A collapsible provider card per gateway. "Sikka Merchant" is the
 *       built-in provider and carries the "Default" badge
 *       (.prc-provider-card--default + .prc-badge--default). Expanding it
 *       reveals an "Already default" button, disabled while it IS the default.
 *
 *  2. "Default Payment Type"    (.prc-section-block)
 *       A <select class="form-input"> of PMS payment types
 *       (Check=69, Cash=70, Credit Card=71, Patient Refund=256) plus a Save
 *       button (.prc-btn-connect-bank), disabled until the value changes.
 *       NOTE: this is the payment *type* pre-selected in the Payments module.
 *       It is NOT what gates the bank-details section - see below.
 *
 *  3. "Payouts"                 (.prc-section-block--payouts > .po-root)
 *       The bank-details configuration. It renders at the BOTTOM of the panel
 *       because the default payment PROVIDER is Sikka Merchant. It shows the
 *       masked payout destination (.po-bank-field) and a "Change bank account"
 *       button (.po-btn-primary) that opens the two-step wizard.
 *
 * ---------------------------------------------------------------------------
 * "Connect bank account" WIZARD (root: .cbw-dialog[role=dialog])
 * ---------------------------------------------------------------------------
 *  Step 1 "Account details" (.cbw-step1) - fields keyed by **id**, not name:
 *      legalBusinessName, email, phone (maxlength 14, auto-formatted to
 *      "(415) 555-0123"), routingNumber (maxlength 9, numeric),
 *      accountNumber + accountNumberConfirm (type=password with an eye
 *      toggle .cbw-visibility-btn), beneficiaryName.
 *      Footer: "Continue" (.cbw-btn-continue).
 *
 *  Step 2 "Review & confirm" (.cbw-step2):
 *      A read-back card (.cbw2-review-card) with masked routing/account
 *      numbers and an "Edit" link, then TWO checkboxes, both unchecked by
 *      default, inside label.cbw-confirm-checkbox:
 *        [0] "I confirm this bank account belongs to the business listed
 *            above."                      -> gates "Confirm & connect"
 *        [1] "Use this bank account for all my practices (N)"
 *            -> unchecked: account applies to the CURRENT practice only
 *            -> checked:   account applies to all N practices on the account
 *      Footer: "Back" (.cbw-btn-back) and "Confirm & connect"
 *      (.cbw-btn-continue), disabled until the ownership box is ticked.
 *
 * ---------------------------------------------------------------------------
 * SAFETY
 * ---------------------------------------------------------------------------
 * Opening the wizard, filling step 1 and moving to the review step persist
 * NOTHING - the write happens only on "Confirm & connect". That button is
 * exposed as `confirmAndConnectButton` but the read-only suite never clicks
 * it, and `closeWizard()` discards the draft. Never click it against a
 * practice whose real payout destination you are not prepared to overwrite,
 * and never with the "all my practices" box ticked unless you intend to
 * rewrite the payout destination for every practice on the account.
 */
export class PaymentsRcmSettingsPage extends SettingsPage {
  static readonly CATEGORY = 'Payments (RCM)';

  /** Provider names rendered in "Provider configuration". */
  static readonly SIKKA_MERCHANT = 'Sikka Merchant';
  static readonly PAYRIX = 'Global Payments Payrix';

  /** Payment types offered by the "Default Payment Type" select (value|label). */
  static readonly PAYMENT_TYPES: ReadonlyArray<{ value: string; label: string }> = [
    { value: '', label: '-- Select Payment Type --' },
    { value: '69', label: 'Check' },
    { value: '70', label: 'Cash' },
    { value: '71', label: 'Credit Card' },
    { value: '256', label: 'Patient Refund' },
  ];

  /** Labels of the read-only payout destination rows. */
  static readonly PAYOUT_FIELD_LABELS = [
    'Account number',
    'Routing number',
    'Account type',
    'Account class',
  ];

  /** Step-1 field ids, in render order. */
  static readonly BANK_FIELD_IDS = [
    'legalBusinessName',
    'email',
    'phone',
    'routingNumber',
    'accountNumber',
    'accountNumberConfirm',
    'beneficiaryName',
  ] as const;

  /** Review-card row labels on step 2. */
  static readonly REVIEW_ROW_LABELS = [
    'Legal Business Name',
    'Email',
    'Phone',
    'Routing Number',
    'Account Number',
    'Recipient Name',
  ];

  // --- panel ---
  readonly panel: Locator;
  readonly panelHeading: Locator;
  readonly panelSubtitle: Locator;

  // --- 1. Provider configuration ---
  readonly providerSectionTitle: Locator;
  readonly providerSectionSubtitle: Locator;
  readonly providerCards: Locator;
  readonly defaultProviderCard: Locator;
  readonly sikkaMerchantCardHeader: Locator;
  readonly sikkaMerchantName: Locator;
  readonly sikkaMerchantMeta: Locator;
  readonly defaultBadge: Locator;
  readonly setDefaultButton: Locator;

  // --- 2. Default Payment Type ---
  readonly paymentTypeSectionTitle: Locator;
  readonly paymentTypeLabel: Locator;
  readonly paymentTypeSelect: Locator;
  readonly paymentTypeSaveButton: Locator;

  // --- 3. Payouts / bank details ---
  readonly payoutsSection: Locator;
  readonly payoutsHeading: Locator;
  readonly payoutsSubtitle: Locator;
  readonly changeBankAccountButton: Locator;
  readonly payoutDestinationCard: Locator;
  readonly payoutDestinationTitle: Locator;
  readonly payoutBankFields: Locator;

  // --- wizard: shell ---
  readonly wizard: Locator;
  readonly wizardTitle: Locator;
  readonly wizardCloseButton: Locator;
  readonly wizardSteps: Locator;
  readonly activeStep: Locator;
  readonly stepHeading: Locator;
  readonly continueButton: Locator;
  readonly backButton: Locator;

  // --- wizard: step 1 ---
  readonly step1: Locator;
  readonly visibilityToggles: Locator;

  // --- wizard: step 2 ---
  readonly step2: Locator;
  readonly reviewCard: Locator;
  readonly reviewCardTitle: Locator;
  readonly reviewEditLink: Locator;
  readonly reviewRows: Locator;
  readonly confirmCheckboxLabels: Locator;
  readonly ownershipCheckbox: Locator;
  readonly allPracticesCheckbox: Locator;
  readonly allPracticesLabel: Locator;
  readonly confirmHint: Locator;
  readonly confirmAndConnectButton: Locator;

  constructor(page: Page) {
    super(page);

    this.panel = page.locator('.payments-rcm');
    this.panelHeading = page.locator('h2.payments-settings-title');
    this.panelSubtitle = page.locator('.ppc-card-subtitle');

    // 1. Provider configuration
    this.providerSectionTitle = page.getByRole('heading', { name: 'Provider configuration' });
    this.providerSectionSubtitle = page.getByText(
      /Configure credentials for each payment gateway/i,
    );
    this.providerCards = page.locator('.prc-provider-card');
    this.defaultProviderCard = page.locator('.prc-provider-card--default');
    this.sikkaMerchantCardHeader = page.locator('.prc-provider-card-header', {
      hasText: PaymentsRcmSettingsPage.SIKKA_MERCHANT,
    });
    this.sikkaMerchantName = page.locator('.prc-provider-name', {
      hasText: PaymentsRcmSettingsPage.SIKKA_MERCHANT,
    });
    // Scoped to the Sikka card - dev renders a second provider card whose own
    // .prc-provider-meta would otherwise be matched by .first().
    this.sikkaMerchantMeta = this.providerCard(
      PaymentsRcmSettingsPage.SIKKA_MERCHANT,
    ).locator('.prc-provider-meta');
    this.defaultBadge = page.locator('.prc-badge--default');
    // Each provider card renders its OWN .ppc-btn-save-default when expanded,
    // so this must be scoped to a card rather than taken globally.
    this.setDefaultButton = this.providerSetDefaultButton(
      PaymentsRcmSettingsPage.SIKKA_MERCHANT,
    );

    // 2. Default Payment Type
    this.paymentTypeSectionTitle = page.getByRole('heading', { name: 'Default Payment Type' });
    this.paymentTypeLabel = page.locator('label.form-label-small', { hasText: 'Payment Type' });
    this.paymentTypeSelect = page.locator('.payments-rcm select.form-input');
    // NOTE: the payment-type Save uses .prc-btn-connect-bank while a provider
    // card's "Set up merchant account" uses .ppc-btn-connect-bank (prc vs ppc).
    // Scoped to the section that owns it so the one-letter difference can never
    // cross-match.
    this.paymentTypeSaveButton = page
      .locator('.prc-section-block', { has: page.getByRole('heading', { name: 'Default Payment Type' }) })
      .locator('.prc-btn-connect-bank');

    // 3. Payouts / bank details
    this.payoutsSection = page.locator('.prc-section-block--payouts');
    this.payoutsHeading = page.locator('h2.po-page-title');
    this.payoutsSubtitle = page.locator('.po-page-subtitle');
    this.changeBankAccountButton = page.locator('.po-btn-primary', {
      hasText: /Change bank account/i,
    });
    this.payoutDestinationCard = page.locator('.po-destination-card');
    this.payoutDestinationTitle = page.locator('.po-section-title', {
      hasText: 'Payout destination',
    });
    this.payoutBankFields = page.locator('.po-bank-field');

    // Wizard shell
    this.wizard = page.locator('.cbw-dialog[role="dialog"]');
    this.wizardTitle = page.locator('.cbw-dialog-title');
    this.wizardCloseButton = page.locator('.cbw-close-btn');
    this.wizardSteps = page.locator('.cbw-stepper li.cbw-step');
    this.activeStep = page.locator('.cbw-stepper li.cbw-step--active');
    this.stepHeading = page.locator('.cbw-step-heading');
    this.continueButton = page.locator('.cbw-btn-continue');
    this.backButton = page.locator('.cbw-btn-back');

    // Step 1
    this.step1 = page.locator('.cbw-step1');
    this.visibilityToggles = page.locator('.cbw-visibility-btn');

    // Step 2
    this.step2 = page.locator('.cbw-step2');
    this.reviewCard = page.locator('.cbw2-review-card');
    this.reviewCardTitle = page.locator('.cbw2-review-card-title');
    this.reviewEditLink = page.locator('.cbw-review-edit-link');
    this.reviewRows = page.locator('.cbw2-review-row');
    this.confirmCheckboxLabels = page.locator('label.cbw-confirm-checkbox');
    this.ownershipCheckbox = page
      .locator('label.cbw-confirm-checkbox', { hasText: /I confirm this bank account belongs/i })
      .locator('input[type="checkbox"]');
    this.allPracticesCheckbox = page
      .locator('label.cbw-confirm-checkbox', { hasText: /Use this bank account for all my practices/i })
      .locator('input[type="checkbox"]');
    this.allPracticesLabel = page.locator('label.cbw-confirm-checkbox', {
      hasText: /Use this bank account for all my practices/i,
    });
    this.confirmHint = page.locator('.cbw-confirm-hint');
    // Same element as continueButton - named for intent on step 2.
    this.confirmAndConnectButton = page.locator('.cbw-btn-continue');
  }

  // =========================================================================
  // Navigation
  // =========================================================================

  /** Open /settings and switch to the "Payments (RCM)" category. */
  async open() {
    await this.goto();
    await this.openCategory(PaymentsRcmSettingsPage.CATEGORY);
    await this.waitForPanelReady();
  }

  /**
   * Wait until the panel has finished rendering.
   *
   * The three sections do NOT appear together: the provider list is painted
   * almost immediately, but the Payouts / bank-details block is fetched and
   * arrives roughly 1.3s later. Any non-retrying read (a page.evaluate on the
   * section order, a classList check) issued before that returns a false
   * negative, so every entry point funnels through here.
   */
  async waitForPanelReady() {
    await this.panelHeading.waitFor({ state: 'visible', timeout: 25_000 }).catch(() => {});
    await this.providerCards.first().waitFor({ state: 'visible', timeout: 25_000 }).catch(() => {});
    await this.waitForPaymentTypeOptions();
    // Not a hard requirement: when the default provider is not Sikka Merchant
    // the section is absent by design, and the assertions need to observe that.
    await this.payoutsSection.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => {});
  }

  async isPanelLoaded(): Promise<boolean> {
    return await this.panelHeading.isVisible().catch(() => false);
  }

  // =========================================================================
  // 1. Provider configuration
  // =========================================================================

  /** The provider card for a given provider name. */
  providerCard(name: string): Locator {
    return this.page.locator('.prc-provider-card', {
      has: this.page.locator('.prc-provider-name', { hasText: name }),
    });
  }

  /** The clickable (expand/collapse) header of a provider card. */
  providerHeader(name: string): Locator {
    return this.providerCard(name).locator('.prc-provider-card-header');
  }

  /** The status badge of a provider card ("Default" / "Not set up"). */
  providerBadge(name: string): Locator {
    return this.providerCard(name).locator('.prc-badge');
  }

  /** A provider card's own "Set as default" / "Already default" button. */
  providerSetDefaultButton(name: string): Locator {
    return this.providerCard(name).locator('.ppc-btn-save-default');
  }

  /** A provider card's own "Set up merchant account" button. */
  providerSetupButton(name: string): Locator {
    return this.providerCard(name).locator('.ppc-btn-connect-bank');
  }

  /** Provider names in render order. */
  async getProviderNames(): Promise<string[]> {
    await this.providerCards.first().waitFor({ state: 'visible', timeout: 20_000 }).catch(() => {});
    return (await this.providerCards.locator('.prc-provider-name').allInnerTexts()).map((t) =>
      t.trim(),
    );
  }

  /** True when this provider's card is flagged as the default one. */
  async isProviderDefault(name: string): Promise<boolean> {
    const card = this.providerCard(name).first();
    if (!(await card.isVisible().catch(() => false))) return false;
    return await card.evaluate((el) => el.classList.contains('prc-provider-card--default'));
  }

  /** Name of the provider currently carrying the "Default" badge, or null. */
  async getDefaultProviderName(): Promise<string | null> {
    // Wait for the provider list before reading - it is the gate for everything
    // else in this section.
    await this.providerCards.first().waitFor({ state: 'visible', timeout: 20_000 }).catch(() => {});
    const card = this.defaultProviderCard.first();
    if (!(await card.isVisible().catch(() => false))) return null;
    const name = await card.locator('.prc-provider-name').first().innerText().catch(() => '');
    return name.trim() || null;
  }

  /** True when Sikka Merchant is the default payment provider. */
  async isSikkaMerchantDefault(): Promise<boolean> {
    const name = await this.getDefaultProviderName();
    return !!name && /sikka\s*merchant/i.test(name);
  }

  /** Expand or collapse a provider card (view change only). */
  async toggleProviderCard(name: string) {
    await this.providerHeader(name).first().click({ force: true }).catch(() => {});
    await this.page.waitForTimeout(800);
  }

  async isProviderCardExpanded(name: string): Promise<boolean> {
    const v = await this.providerHeader(name)
      .first()
      .getAttribute('aria-expanded')
      .catch(() => null);
    return v === 'true';
  }

  /** Expand or collapse the Sikka Merchant provider card (view change only). */
  async toggleSikkaMerchantCard() {
    await this.toggleProviderCard(PaymentsRcmSettingsPage.SIKKA_MERCHANT);
  }

  async isSikkaMerchantCardExpanded(): Promise<boolean> {
    return await this.isProviderCardExpanded(PaymentsRcmSettingsPage.SIKKA_MERCHANT);
  }

  // =========================================================================
  // 2. Default Payment Type
  // =========================================================================

  /**
   * Wait until the payment-type list has been populated.
   *
   * The select is rendered immediately holding only the
   * "-- Select Payment Type --" placeholder; the PMS payment types are fetched
   * and appended a moment later. Reading options without this wait
   * intermittently sees a one-option select.
   */
  async waitForPaymentTypeOptions() {
    await this.page
      .waitForFunction(
        () => {
          const s = document.querySelector(
            '.payments-rcm select.form-input',
          ) as HTMLSelectElement | null;
          return !!s && s.options.length > 1;
        },
        undefined,
        { timeout: 20_000 },
      )
      .catch(() => {});
  }

  /** Currently selected payment-type value (e.g. "71" for Credit Card). */
  async getDefaultPaymentTypeValue(): Promise<string> {
    await this.waitForPaymentTypeOptions();
    return await this.paymentTypeSelect.first().inputValue();
  }

  /** The visible label of the selected payment type. */
  async getDefaultPaymentTypeLabel(): Promise<string> {
    await this.waitForPaymentTypeOptions();
    return await this.paymentTypeSelect
      .first()
      .evaluate((el) => (el as HTMLSelectElement).selectedOptions[0]?.textContent?.trim() || '');
  }

  /** All option values/labels on the payment-type select. */
  async getPaymentTypeOptions(): Promise<Array<{ value: string; label: string }>> {
    await this.waitForPaymentTypeOptions();
    return await this.paymentTypeSelect
      .first()
      .evaluate((el) =>
        Array.from((el as HTMLSelectElement).options).map((o) => ({
          value: o.value,
          label: (o.textContent || '').trim(),
        })),
      );
  }

  // =========================================================================
  // 3. Payouts / bank details section
  // =========================================================================

  /**
   * True when the bank-details ("Payouts") section is rendered in the panel.
   * Waits for the late-arriving section before deciding.
   */
  async isBankDetailsSectionVisible(): Promise<boolean> {
    await this.payoutsSection.first().waitFor({ state: 'visible', timeout: 20_000 }).catch(() => {});
    return await this.payoutsSection.first().isVisible().catch(() => false);
  }

  /**
   * True when the Payouts section is the LAST block in the panel, i.e. the
   * bank-details configuration sits at the bottom.
   */
  async isBankDetailsSectionLast(): Promise<boolean> {
    // The section order can only be read once the async Payouts block landed.
    await this.payoutsSection.first().waitFor({ state: 'visible', timeout: 20_000 }).catch(() => {});
    return await this.page
      .locator('.payments-rcm')
      .first()
      .evaluate((root) => {
        const blocks = Array.from(root.querySelectorAll(':scope > .prc-section-block'));
        const last = blocks[blocks.length - 1];
        return !!last && last.classList.contains('prc-section-block--payouts');
      })
      .catch(() => false);
  }

  /** Number of `.prc-section-block` sections in the panel. */
  async getSectionCount(): Promise<number> {
    await this.payoutsSection.first().waitFor({ state: 'visible', timeout: 20_000 }).catch(() => {});
    return await this.page.locator('.payments-rcm > .prc-section-block').count();
  }

  /** The dev/QA gateway notice shown above the provider list, if present. */
  get environmentNotice(): Locator {
    return this.page.locator('.prc-env-note');
  }

  /**
   * How many practices the signed-in user can switch to, read from the global
   * header selector. Used to cross-check the "all my practices (N)" count.
   *
   * The trigger is a DIV (not a button) and the markup renders twice (desktop +
   * mobile), so the options are counted inside a single .practice-dropdown.
   */
  async countSelectablePractices(): Promise<number> {
    await this.page
      .locator('.practice-selector-trigger')
      .first()
      .click({ force: true })
      .catch(() => {});
    await this.page.waitForTimeout(800);
    const count = await this.page
      .locator('.practice-selector')
      .first()
      .locator('.practice-dropdown .practice-dropdown-item')
      .count()
      .catch(() => 0);
    // Close the dropdown again so it cannot swallow later clicks.
    await this.page.keyboard.press('Escape').catch(() => {});
    return count;
  }

  /**
   * Switch the active practice using the header selector.
   *
   * BasePage.selectPractice uses a generic leaf-node heuristic; the options here
   * are `.practice-dropdown-item` nodes, so target them directly. `match` is a
   * substring of the label, e.g. "4-1".
   */
  async switchPractice(match: string): Promise<boolean> {
    await this.page
      .locator('.practice-selector-trigger')
      .first()
      .click({ force: true })
      .catch(() => {});
    await this.page.waitForTimeout(900);

    // Match the practice-id PREFIX, not a loose substring. Labels look like
    // "4-1 - amazing dentall-2"; a bare "1" would otherwise also match "4-1",
    // and "3" would match "amazing dental - 3", silently selecting the wrong
    // practice and invalidating whatever the test then asserts.
    const escaped = match.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const items = this.page.locator('.practice-dropdown .practice-dropdown-item');
    let option = items
      .filter({
        has: this.page.locator('.practice-name', {
          hasText: new RegExp(`^\\s*${escaped}\\s*[\\u2014\\u2013-]`),
        }),
      })
      .first();

    if ((await option.count()) === 0) {
      // Fall back to a full-label match before giving up.
      option = items
        .filter({
          has: this.page.locator('.practice-name', {
            hasText: new RegExp(`^\\s*${escaped}\\s*$`),
          }),
        })
        .first();
    }

    if (!(await option.isVisible().catch(() => false))) {
      await this.page.keyboard.press('Escape').catch(() => {});
      return false;
    }
    await option.click({ force: true });
    // Wait for the header to reflect the new practice, then let data re-fetch.
    await this.page
      .waitForFunction(
        (m) =>
          new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(
            document.querySelector('.practice-name')?.textContent || '',
          ),
        match,
        { timeout: 20_000 },
      )
      .catch(() => {});
    await this.page.waitForTimeout(2_500);
    return true;
  }

  /**
   * Find and select a practice whose bank-details (Payouts) section renders,
   * returning its label, or null when no practice on the account has one.
   *
   * Which practices show the section is seeded state that shifts over time
   * (it depends on the practice's payment onboarding record, not only on the
   * default provider), so tests that need the section must discover a suitable
   * practice rather than hard-code one.
   */
  async selectPracticeWithBankDetails(): Promise<string | null> {
    if (await this.isBankDetailsSectionVisible()) {
      return await this.getCurrentPracticeLabel();
    }
    for (const name of await this.getSelectablePracticeNames()) {
      const ok = await this.switchPractice(name);
      if (!ok) continue;
      await this.open();
      if (await this.isBankDetailsSectionVisible()) return name;
    }
    return null;
  }

  /** Labels of the practices the user can switch to. */
  async getSelectablePracticeNames(): Promise<string[]> {
    await this.page
      .locator('.practice-selector-trigger')
      .first()
      .click({ force: true })
      .catch(() => {});
    await this.page.waitForTimeout(800);
    const names = await this.page
      .locator('.practice-selector')
      .first()
      .locator('.practice-dropdown .practice-dropdown-item .practice-name')
      .allInnerTexts()
      .catch(() => [] as string[]);
    await this.page.keyboard.press('Escape').catch(() => {});
    return names.map((n) => n.trim());
  }

  /** The masked payout destination as a label -> value map. */
  async getPayoutDestination(): Promise<Record<string, string>> {
    return await this.page
      .locator('.po-destination-card')
      .first()
      .evaluate((card) => {
        const out: Record<string, string> = {};
        card.querySelectorAll('.po-bank-field').forEach((f) => {
          const k = f.querySelector('.po-bank-field-label')?.textContent?.trim();
          const v = f.querySelector('.po-bank-field-value')?.textContent?.trim();
          if (k) out[k] = v || '';
        });
        return out;
      })
      .catch(() => ({}));
  }

  // =========================================================================
  // Wizard
  // =========================================================================

  /** Open the "Connect bank account" wizard. Persists nothing on its own. */
  async openBankWizard() {
    await this.changeBankAccountButton.first().click({ force: true });
    await this.wizard.waitFor({ state: 'visible', timeout: 15_000 });
    await this.page.waitForTimeout(500);
  }

  async isWizardOpen(): Promise<boolean> {
    return await this.wizard.isVisible().catch(() => false);
  }

  /** Discard the wizard via the X. Nothing entered is saved. */
  async closeWizard() {
    if (await this.isWizardOpen()) {
      await this.wizardCloseButton.first().click({ force: true }).catch(() => {});
      await this.wizard.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
    }
  }

  /** Labels of the wizard stepper, e.g. ["Account details", "Review & confirm"]. */
  async getStepLabels(): Promise<string[]> {
    return await this.wizardSteps.evaluateAll((els) =>
      els.map((e) => e.querySelector('.cbw-step-label')?.textContent?.trim() || ''),
    );
  }

  /** 1-based index of the active wizard step. */
  async getActiveStepIndex(): Promise<number> {
    return await this.wizardSteps.evaluateAll(
      (els) => els.findIndex((e) => e.classList.contains('cbw-step--active')) + 1,
    );
  }

  /** A step-1 field locator by its id. */
  bankField(id: (typeof PaymentsRcmSettingsPage.BANK_FIELD_IDS)[number]): Locator {
    return this.page.locator(`input#${id}`);
  }

  /** Fill step 1. Values are only held client-side until "Confirm & connect". */
  async fillBankDetails(details: {
    legalBusinessName: string;
    email: string;
    phone: string;
    routingNumber: string;
    accountNumber: string;
    accountNumberConfirm?: string;
    beneficiaryName: string;
  }) {
    const values: Record<string, string> = {
      legalBusinessName: details.legalBusinessName,
      email: details.email,
      phone: details.phone,
      routingNumber: details.routingNumber,
      accountNumber: details.accountNumber,
      accountNumberConfirm: details.accountNumberConfirm ?? details.accountNumber,
      beneficiaryName: details.beneficiaryName,
    };
    for (const id of PaymentsRcmSettingsPage.BANK_FIELD_IDS) {
      await this.page.locator(`input#${id}`).first().fill(values[id], { force: true });
    }
    await this.page.waitForTimeout(300);
  }

  /** Click Continue / advance a step. */
  async clickContinue() {
    await this.continueButton.first().click({ force: true });
    await this.page.waitForTimeout(1_200);
  }

  async clickBack() {
    await this.backButton.first().click({ force: true });
    await this.page.waitForTimeout(1_000);
  }

  /** Validation messages currently shown inside the wizard. */
  async getFieldErrors(): Promise<string[]> {
    return await this.page.evaluate(() => {
      const d = document.querySelector('.cbw-dialog');
      if (!d) return [];
      return Array.from(d.querySelectorAll('[class*="error"]'))
        .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
        .filter((t) => t.length > 0 && t.length < 200);
    });
  }

  /** Number of inputs flagged with the error class on step 1. */
  async getErroredFieldCount(): Promise<number> {
    return await this.page.locator('.cbw-dialog .ppc-input--error').count();
  }

  /** Step-2 review card as a label -> value map (numbers are masked). */
  async getReviewValues(): Promise<Record<string, string>> {
    return await this.reviewCard
      .first()
      .evaluate((card) => {
        const out: Record<string, string> = {};
        card.querySelectorAll('.cbw2-review-row').forEach((r) => {
          const k = r.querySelector('.cbw2-review-label')?.textContent?.trim();
          const v = r.querySelector('.cbw2-review-value')?.textContent?.trim();
          if (k) out[k] = v || '';
        });
        return out;
      })
      .catch(() => ({}));
  }

  /**
   * The practice count shown in "Use this bank account for all my practices (N)",
   * or null when the label/count is absent.
   */
  async getAllPracticesCount(): Promise<number | null> {
    const txt = await this.allPracticesLabel.first().innerText().catch(() => '');
    const m = txt.match(/\((\d+)\)/);
    return m ? Number(m[1]) : null;
  }

  async isAllPracticesChecked(): Promise<boolean> {
    return await this.allPracticesCheckbox.first().isChecked().catch(() => false);
  }

  /** Tick/untick "Use this bank account for all my practices". */
  async setAllPractices(checked: boolean) {
    const box = this.allPracticesCheckbox.first();
    if ((await box.isChecked().catch(() => false)) !== checked) {
      await box.click({ force: true });
      await this.page.waitForTimeout(300);
    }
  }

  /** Tick/untick the ownership confirmation that gates "Confirm & connect". */
  async setOwnershipConfirmed(checked: boolean) {
    const box = this.ownershipCheckbox.first();
    if ((await box.isChecked().catch(() => false)) !== checked) {
      await box.click({ force: true });
      await this.page.waitForTimeout(300);
    }
  }

  async isConfirmEnabled(): Promise<boolean> {
    return await this.confirmAndConnectButton.first().isEnabled().catch(() => false);
  }

  /**
   * DESTRUCTIVE. Submits the wizard and overwrites the payout destination for
   * the current practice - or for EVERY practice on the account when the
   * "all my practices" box is ticked. Only call from an explicitly opt-in test.
   */
  async confirmAndConnect() {
    await this.confirmAndConnectButton.first().click({ force: true });
    await this.page.waitForTimeout(3_000);
  }
}

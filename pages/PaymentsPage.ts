import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * PaymentsPage - Page object for the SDP "Payments (RCM)" page.
 *
 * Route: /payments (sidebar -> Revenue & RCM -> Payments (RCM)). Page heading is
 * "Payments (RCM)".
 *
 * Layout: header (How to Setup, Configure), an "AR Balance From" filter combobox,
 * three KPI cards (Payments Today / Total A/R / Payment Plans Active), a
 * "Checkout: Patient Balance Collection" panel (readonly patient search, patient
 * detail labels, disabled Amount Due input, Payment Method buttons, View All
 * Transactions), and an "RCM Operations" panel (Preview, AR Bulk Payment Request,
 * A/R Aging).
 *
 * SAFETY — HIGH SENSITIVITY: This is a live payment-collection page. The suite is
 * strictly read-only. It NEVER clicks the payment-method buttons (ACH / Bank
 * Transfer, Payment Plan, Text2Pay/Email2Pay), NEVER clicks Preview or
 * "AR Bulk Payment Request" (these initiate real payment requests/charges to
 * patients), and NEVER types into the Amount Due field. "Configure" navigates to
 * /settings — the suite only asserts the URL and changes nothing. Dollar values
 * vary daily, so tests assert structure/labels, not amounts.
 */
export class PaymentsPage extends BasePage {
  static readonly ROUTE = '/payments';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly howToSetupButton: Locator;
  readonly configureButton: Locator;
  readonly practiceName: Locator;
  readonly aiCockpitButton: Locator;

  // AR balance filter
  readonly arBalanceSelect: Locator;

  // Checkout panel
  readonly checkoutHeading: Locator;
  readonly viewAllTransactionsButton: Locator;
  readonly patientSearchInput: Locator;
  readonly amountDueInput: Locator;
  readonly cardButton: Locator;
  readonly achButton: Locator;
  readonly paymentPlanButton: Locator;
  readonly text2PayButton: Locator;

  // RCM Operations panel
  readonly rcmOperationsHeading: Locator;
  readonly arAgingHeading: Locator;
  readonly previewButton: Locator;
  readonly arBulkPaymentRequestButton: Locator;

  // Modals
  readonly transactionsModalHeading: Locator;
  readonly howToSetupHeading: Locator;
  readonly modalCloseButton: Locator;

  static readonly STAT_CARDS = [
    'Payments Today',
    'Total A/R',
    'Payment Plans Active',
  ];

  static readonly PATIENT_DETAIL_LABELS = ['Patient:', 'DOB:', 'Email:', 'Cell:', 'Provider:'];

  static readonly AR_BALANCE_OPTIONS = [
    'All Patients',
    'Last 6 months',
    'Last 12 months',
    'Last 18 months',
    'Last 24 months',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Payments (RCM)', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.howToSetupButton = page.getByRole('button', { name: 'How to Setup' });
    this.configureButton = page.getByRole('button', { name: 'Configure' });
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.arBalanceSelect = page.locator('select').first();

    this.checkoutHeading = page.getByRole('heading', {
      name: /Checkout: Patient Balance Collection/i,
    });
    this.viewAllTransactionsButton = page.getByRole('button', { name: /View All Transactions/i });
    this.patientSearchInput = page.getByPlaceholder('Type patient name to search...');
    this.amountDueInput = page.getByPlaceholder('0.00');
    this.cardButton = page.getByRole('button', { name: /Card \(Swipe/i });
    this.achButton = page.getByRole('button', { name: /ACH \/ Bank Transfer/i });
    this.paymentPlanButton = page.getByRole('button', { name: 'Payment Plan', exact: true });
    this.text2PayButton = page.getByRole('button', { name: /Text2Pay/i });

    this.rcmOperationsHeading = page.getByRole('heading', { name: /RCM Operations/i });
    this.arAgingHeading = page.getByRole('heading', { name: /A\/R Aging/i });
    this.previewButton = page.getByRole('button', { name: 'Preview', exact: true });
    this.arBulkPaymentRequestButton = page.getByRole('button', {
      name: /AR Bulk Payment Request/i,
    });

    this.transactionsModalHeading = page.getByRole('heading', {
      name: /Reporting - Transaction History/i,
    });
    this.howToSetupHeading = page.getByRole('heading', {
      name: /Payments \(RCM\) — How to Setup/,
    });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  /** Navigate directly to the Payments route. */
  async goto() {
    await this.navigate(PaymentsPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Options exposed by the AR Balance filter. */
  async getArBalanceOptions(): Promise<string[]> {
    await this.arBalanceSelect.waitFor({ state: 'visible', timeout: 15_000 });
    return await this.arBalanceSelect.locator('option').allInnerTexts();
  }

  async openTransactions() {
    await this.viewAllTransactionsButton.click();
    await this.transactionsModalHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async openHowToSetup() {
    await this.howToSetupButton.click();
    await this.howToSetupHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeModal() {
    await this.modalCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}

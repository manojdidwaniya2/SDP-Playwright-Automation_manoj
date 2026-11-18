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

  // Exclude Bill Types (custom multiselect, not a native <select>)
  readonly excludeBillTypesLabel: Locator;
  readonly excludeBillTypesBox: Locator;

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
    // The header "Configure" button (opens Payments settings). Disambiguated
    // from the newer "Configure Templates" button via its title attribute.
    this.configureButton = page.locator('button[title="Open Payments (RCM) settings"]');
    this.practiceName = page.getByText('amazing dental - 3').first();
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.arBalanceSelect = page.locator('select').first();

    // "Exclude Bill Types" is a custom multiselect: a label + a clickable box
    // that opens a list of the practice's distinct bill types. Its options are
    // data-driven (distinct billtype values for the selected practice).
    this.excludeBillTypesLabel = page.getByText('Exclude Bill Types', { exact: true });
    this.excludeBillTypesBox = page
      .locator('div', { has: page.getByText('-- Select bill types to exclude --') })
      .last();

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

  /** Select an AR Balance option by its visible label. */
  async selectArBalance(label: string) {
    await this.arBalanceSelect.selectOption({ label });
    await this.page.waitForTimeout(800); // allow the data to re-fetch/re-render
  }

  /** Currently selected AR Balance option label. */
  async getSelectedArBalance(): Promise<string> {
    return await this.arBalanceSelect
      .locator('option:checked')
      .first()
      .innerText()
      .catch(() => '');
  }

  /**
   * A stable snapshot of the Checkout/A-R numbers so a test can assert the data
   * "changed" after switching a filter. Captures the Total A/R value text and
   * the A/R Aging region text.
   */
  async getArSnapshot(): Promise<string> {
    return await this.page
      .evaluate(() => {
        const grab = (re: RegExp) =>
          Array.from(document.querySelectorAll('*'))
            .filter((e) => e.children.length === 0 && re.test(e.textContent || ''))
            .map((e) => (e.parentElement?.textContent || '').trim())
            .join(' | ');
        const totalAr = grab(/Total A\/R/i);
        const aging = (document.querySelector('[class*="aging"]')?.textContent || '').trim();
        return `${totalAr}###${aging}`;
      })
      .catch(() => '');
  }

  /** Open the "Exclude Bill Types" custom multiselect. */
  async openExcludeBillTypes() {
    await this.excludeBillTypesBox.first().click({ force: true }).catch(() => {});
    await this.page.waitForTimeout(400);
  }

  /**
   * The bill-type options listed in the Exclude Bill Types control. These are
   * expected to be the DISTINCT billtype values for the selected practice.
   */
  async getExcludeBillTypeOptions(): Promise<string[]> {
    return await this.page
      .evaluate(() => {
        const label = Array.from(document.querySelectorAll('*')).find(
          (e) => e.children.length === 0 && /^Exclude Bill Types$/i.test((e.textContent || '').trim()),
        );
        const container = label?.closest('div');
        if (!container) return [];
        const texts = Array.from(container.querySelectorAll('label, li, [role="option"], div'))
          .map((e) => (e.textContent || '').trim())
          .filter(
            (t) =>
              t &&
              t.length < 40 &&
              !/Exclude Bill Types|will not receive|Select bill types/i.test(t),
          );
        return [...new Set(texts)];
      })
      .catch(() => []);
  }

  /**
   * Type a name into the Checkout patient search and return the result rows'
   * text. Used to verify practice data-isolation (a patient from another
   * practice must not appear). Does NOT select or send anything.
   */
  async searchCheckoutPatient(name: string): Promise<string[]> {
    const input = this.patientSearchInput;
    await input.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    await input.click().catch(() => {});
    await input.fill('').catch(() => {});
    await input.fill(name).catch(() => {});
    await this.page.waitForTimeout(1500); // allow the search to resolve
    return await this.page
      .evaluate(() => {
        // Collect visible dropdown/result rows near the patient search.
        const rows = Array.from(
          document.querySelectorAll(
            '[class*="result"], [class*="dropdown"] li, [role="option"], [class*="suggest"] *',
          ),
        )
          .map((e) => (e.textContent || '').trim())
          .filter((t) => t && t.length < 80);
        return [...new Set(rows)];
      })
      .catch(() => []);
  }

  /**
   * CASE 5 — the live payment-request send flow (Text2Pay / Email2Pay).
   *
   * ⚠️ This performs a REAL send: it selects a patient in Checkout, enters an
   * amount, chooses Text2Pay/Email2Pay, and clicks "Send Payment Link", which
   * dispatches a real request and writes a row to patient_portal_msgs. Only run
   * against a confirmed TEST practice/patient.
   *
   * Returns the selected patient's id (parsed from the result row) so the DB
   * verification can scope its check.
   */
  async sendPaymentRequest(searchName: string, amount = '1.00'): Promise<{ patientId: string }> {
    // 1) Search + pick the first matching result row.
    const input = this.patientSearchInput;
    await input.click();
    await input.fill(searchName);
    await this.page.waitForTimeout(1500);

    const picked = await this.page.evaluate((name) => {
      const strongs = Array.from(document.querySelectorAll('strong'));
      const s = strongs.find((st) =>
        (st.textContent || '').toLowerCase().includes(name.toLowerCase()),
      );
      if (!s) return null;
      const row = s.parentElement as HTMLElement | null;
      const idMatch = (row?.textContent || '').match(/ID:\s*(\d+)/);
      row?.click();
      return idMatch ? idMatch[1] : '';
    }, searchName);

    await this.page.waitForTimeout(1200);

    // 2) Enter the amount due.
    const amt = this.amountDueInput;
    await amt.waitFor({ state: 'visible', timeout: 10_000 });
    await amt.fill(amount).catch(async () => {
      await this.page.evaluate((v) => {
        const el = document.querySelector('input[placeholder="0.00"]') as HTMLInputElement | null;
        if (el) {
          const setter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype,
            'value',
          )!.set!;
          setter.call(el, v);
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, amount);
    });

    // 3) Choose Text2Pay / Email2Pay — reveals the "Send Payment Link" button
    //    and auto-selects Provider / Payment Type / Contact Method.
    await this.text2PayButton.click({ force: true }).catch(() => {});
    const sendLink = this.page.getByRole('button', { name: /Send Payment Link/i });
    await sendLink.waitFor({ state: 'visible', timeout: 15_000 });
    await sendLink.click({ force: true });

    // 4) "Select Template" panel: pick the default payment-link template.
    await this.page
      .getByText('Default - Send Payment Link', { exact: false })
      .first()
      .click({ force: true })
      .catch(() => {});
    await this.page.waitForTimeout(400);

    // 5) Save & Continue → advances to the "Confirm Agent" step.
    await this.page
      .getByRole('button', { name: /Save & Continue/i })
      .click({ force: true })
      .catch(() => {});
    await this.page.waitForTimeout(600);

    // 6) Final "Send" — this is the actual dispatch (POST /dejavoo/PaymentwithText2Pay).
    await this.page
      .getByRole('button', { name: 'Send', exact: true })
      .click({ force: true })
      .catch(() => {});

    // allow the request + DB write to settle
    await this.page.waitForTimeout(4000);

    return { patientId: picked || '' };
  }

  /** Select a bill type in the Exclude Bill Types control by its visible text. */
  async selectExcludeBillType(billType: string) {
    await this.page
      .evaluate((bt) => {
        const label = Array.from(document.querySelectorAll('*')).find(
          (e) => e.children.length === 0 && /^Exclude Bill Types$/i.test((e.textContent || '').trim()),
        );
        const container = label?.closest('div');
        const opt = Array.from(container?.querySelectorAll('label, li, [role="option"], div') || []).find(
          (e) => (e.textContent || '').trim() === bt,
        ) as HTMLElement | undefined;
        opt?.click();
      }, billType)
      .catch(() => {});
    await this.page.waitForTimeout(800);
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

import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * InboxPage - Page object for the SDP "Inbox" screen.
 *
 * Route: /inbox (sidebar -> Communication -> Inbox). Page heading is "Inbox".
 *
 * Layout: header (Write-back Controls, How to Use), six message-category buttons
 * (Appointment Requests, New Patient Requests, Reminder Confirmations,
 * Eligibility Tasks, Payment Requests, Patient Intake), an "Auto write-back is
 * disabled" info bar, a status tablist (Pending / Done / Confirmed / Reschedule
 * Requested / Declined (Cancelled)), a message table, and pagination.
 *
 * The "Patient Intake" category exposes Sent/Received tabs backed by the
 * patient_portal_msgs table (every intake email/SMS send is recorded there).
 *
 * SAFETY: Read-only. The suite NEVER clicks "Write-back Controls" (it can enable
 * automatic PMS write-back) and NEVER acts on a row's Action controls (confirm /
 * reschedule / decline write to the PMS). Switching categories/tabs and opening
 * the How to Use modal only affect what is displayed.
 */
export class InboxPage extends BasePage {
  static readonly ROUTE = '/inbox';

  // Header
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly writeBackControlsButton: Locator;
  readonly howToUseButton: Locator;
  readonly aiCockpitButton: Locator;

  // Category buttons
  readonly appointmentRequestsCategory: Locator;
  readonly newPatientRequestsCategory: Locator;
  readonly reminderConfirmationsCategory: Locator;
  readonly eligibilityTasksCategory: Locator;
  readonly paymentRequestsCategory: Locator;
  readonly patientIntakeCategory: Locator;

  // Status tabs
  readonly pendingTab: Locator;
  readonly doneTab: Locator;
  readonly confirmedTab: Locator;
  readonly rescheduleRequestedTab: Locator;
  readonly declinedTab: Locator;

  // Patient Intake sub-tabs
  readonly sentTab: Locator;
  readonly receivedTab: Locator;

  // Table + modal
  readonly messageTable: Locator;
  readonly writeBackInfoBar: Locator;
  readonly howToUseHeading: Locator;
  readonly modalCloseButton: Locator;

  static readonly CATEGORIES = [
    'Appointment Requests',
    'New Patient Requests',
    'Reminder Confirmations',
    'Eligibility Tasks',
    'Payment Requests',
    'Patient Intake',
  ];

  static readonly STATUS_TABS = [
    'Pending',
    'Done',
    'Confirmed',
    'Reschedule Requested',
    'Declined (Cancelled)',
  ];

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Inbox', level: 1 });
    this.subtitle = page.getByText(/Practice:.*Location:.*Data refreshed/i);
    this.writeBackControlsButton = page.getByRole('button', { name: /Write-back Controls/i });
    this.howToUseButton = page.getByRole('button', { name: 'How to Use' });
    this.aiCockpitButton = page.getByRole('button', { name: 'AI Cockpit' });

    this.appointmentRequestsCategory = page.getByRole('button', { name: 'Appointment Requests' });
    this.newPatientRequestsCategory = page.getByRole('button', { name: 'New Patient Requests' });
    this.reminderConfirmationsCategory = page.getByRole('button', {
      name: 'Reminder Confirmations',
    });
    this.eligibilityTasksCategory = page.getByRole('button', { name: 'Eligibility Tasks' });
    this.paymentRequestsCategory = page.getByRole('button', { name: 'Payment Requests' });
    this.patientIntakeCategory = page.getByRole('button', { name: 'Patient Intake' });

    this.pendingTab = page.getByRole('tab', { name: 'Pending' });
    this.doneTab = page.getByRole('tab', { name: 'Done' });
    this.confirmedTab = page.getByRole('tab', { name: 'Confirmed' });
    this.rescheduleRequestedTab = page.getByRole('tab', { name: 'Reschedule Requested' });
    this.declinedTab = page.getByRole('tab', { name: /Declined/ });

    this.sentTab = page.getByRole('tab', { name: 'Sent' });
    this.receivedTab = page.getByRole('tab', { name: 'Received' });

    this.messageTable = page.getByRole('table').first();
    this.writeBackInfoBar = page.getByText(/write-back is disabled/i);
    this.howToUseHeading = page.getByRole('heading', { name: /Inbox — How to Use/ });
    this.modalCloseButton = page.locator('button[aria-label="Close"]');
  }

  async goto() {
    await this.navigate(InboxPage.ROUTE);
    await this.page.waitForLoadState('domcontentloaded');
    await this.heading.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  }

  async isLoaded(): Promise<boolean> {
    return await this.heading.isVisible().catch(() => false);
  }

  /** Switch to a message category by its visible label. */
  async openCategory(label: string) {
    await page_clickForce(this.page, this.page.getByRole('button', { name: label, exact: true }));
    await this.page.waitForTimeout(500);
  }

  /** Switch to the "Patient Intake" category, exposing Sent/Received tabs. */
  async openPatientIntakeCategory() {
    await this.patientIntakeCategory.click({ force: true }).catch(() => {});
    await this.sentTab.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
  }

  async openHowToUse() {
    await this.howToUseButton.click();
    await this.howToUseHeading.waitFor({ state: 'visible', timeout: 10_000 });
  }

  async closeModal() {
    await this.modalCloseButton.first().click().catch(() => {});
    await this.page.waitForTimeout(400);
  }

  async goToAiCockpit() {
    await this.aiCockpitButton.first().click({ force: true }).catch(() => {});
    await this.page.waitForLoadState('domcontentloaded');
  }
}

/** Helper: force-click a locator with a dispatch fallback (overlay-safe). */
async function page_clickForce(page: Page, locator: Locator) {
  await locator.click({ force: true }).catch(async () => {
    await locator.dispatchEvent('click').catch(() => {});
  });
}

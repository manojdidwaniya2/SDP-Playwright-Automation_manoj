import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PatientIntakePage } from '../../pages/PatientIntakePage';
import { InboxPage } from '../../pages/InboxPage';

/**
 * SDP Patient Intake — Business-Flow Regression Suite
 * ============================================================================
 * Covers behaviours tied to the documented business flow of the module:
 *   - Search Patient -> "send new patient intake form" view (no-match path)
 *   - Template Source labels (Custom vs Default)
 *   - Publish visibility rule (Live forms have no Publish action)
 *   - Filled-forms "View" response modal + Download PDF (Existing & New)
 *   - Inbox -> Patient Intake -> Sent / Received (patient_portal_msgs)
 *
 * SAFETY: All cases are non-destructive and stop BEFORE any real send. The
 * "Send Intake Form to New Patient" and "Run Agent" actions would write to
 * patient_portal_msgs and dispatch a real email/SMS, so we only verify the
 * form/validation state, never click Send.
 *
 * Groups:
 *   O. Search Patient — new-patient send view
 *   P. Template Source & Publish rules
 *   Q. Filled Forms — View & Download
 *   R. Inbox — Patient Intake Sent/Received
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function login(page: Page): Promise<void> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);
  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal();
}

async function openIntake(page: Page): Promise<PatientIntakePage> {
  const intake = new PatientIntakePage(page);
  await intake.goto();
  await expect(intake.heading).toBeVisible({ timeout: 30_000 });
  return intake;
}

test.describe('Patient Intake - Business flows', () => {
  let intake: PatientIntakePage;

  test.beforeEach(async ({ page }) => {
    await login(page);
    intake = await openIntake(page);
  });

  // ---- Group O: Search Patient - new-patient send view ----
  test.describe('Search Patient new-patient view (Group O)', () => {
    test.beforeEach(async () => {
      await intake.openTab('Search Patient');
    });

    test('O1: searching an unknown patient reveals the send-new-patient form', async ({
      page,
    }) => {
      await intake.searchPatient('Zznonexistent Patientxyz');
      await expect(
        page.getByText(/No patient found matching/i)
      ).toBeVisible();
      await expect(intake.newPatientFirstName).toBeVisible();
      await expect(intake.newPatientLastName).toBeVisible();
      await expect(intake.channelEmailCheckbox).toBeVisible();
      await expect(intake.channelTextCheckbox).toBeVisible();
    });

    test('O2: Email channel shows the Email Address field', async () => {
      await intake.searchPatient('Zznonexistent Patientxyz');
      // Email is the default channel.
      await expect(intake.channelEmailCheckbox).toBeChecked();
      await expect(intake.newPatientEmail).toBeVisible();
    });

    test('O3: enabling the Text channel reveals the Phone Number field', async () => {
      await intake.searchPatient('Zznonexistent Patientxyz');
      await intake.channelTextCheckbox.check();
      await expect(intake.newPatientPhone).toBeVisible();
    });

    test('O4: Send is disabled until required details are provided (no send performed)', async () => {
      await intake.searchPatient('Zznonexistent Patientxyz');
      // With no name/email yet, Send should be disabled.
      await expect(intake.sendNewPatientButton).toBeDisabled();

      // Fill valid details; Send should enable. We deliberately DO NOT click it
      // to avoid dispatching a real email / writing to patient_portal_msgs.
      await intake.newPatientFirstName.fill('QA');
      await intake.newPatientLastName.fill('Automation');
      await intake.newPatientEmail.fill('qa.automation@example.com');
      await expect(intake.sendNewPatientButton).toBeEnabled();
    });
  });

  // ---- Group P: Template Source & Publish rules ----
  test.describe('Template Source & Publish rules (Group P)', () => {
    test.beforeEach(async () => {
      await intake.openTab('Template Library');
    });

    test('P1: default templates report Source = Default', async () => {
      // "New Patient" is a seeded default template on every practice.
      const source = await intake.getTemplateSource('New Patient');
      expect(source).toBe('Default');
    });

    test('P2: a Live form has no Publish action in its ⋮ menu', async () => {
      // Any default/live row works; use "New Patient" (always present, Live).
      await intake.openRowMenu('New Patient');
      // Publish only exists while a form is not yet Live (i.e. Draft).
      expect(await intake.menuHasItem('Publish')).toBeFalsy();
      // Sanity: the menu did open (Edit is available on this row).
      expect(await intake.menuHasItem('Edit')).toBeTruthy();
      await intake.dismissRowMenu();
    });

    test('P3: a newly created template reports Source = Custom, then is deleted', async () => {
      const name = `QA Source ${new Date().toISOString().replace(/[:.]/g, '-')}`;
      await intake.createDraftTemplate(name); // leaves view filtered to Draft
      expect(await intake.getTemplateSource(name)).toBe('Custom');

      // Cleanup.
      await intake.deleteTemplate(name);
      await intake.filterByStatus('All');
    });
  });

  // ---- Group Q: Filled Forms - View & Download ----
  test.describe('Filled Forms View & Download (Group Q)', () => {
    test('Q1: Existing Patients Filled Forms — View opens a response with Download PDF', async ({
      page,
    }) => {
      await intake.openTab('Existing Patients Filled Forms');
      const opened = await intake.openFirstFilledFormView();
      test.skip(!opened, 'No existing filled forms available to view.');
      await expect(
        page.getByRole('heading', { name: /Intake Responses/ })
      ).toBeVisible();
      await expect(intake.responseModalDownloadButton).toBeVisible();
      await intake.closeResponseModal();
    });

    test('Q2: New Patients Filled Forms — View opens a response with Download PDF', async ({
      page,
    }) => {
      await intake.openTab('New Patients Filled Forms');
      const opened = await intake.openFirstFilledFormView();
      test.skip(!opened, 'No new-patient filled forms available to view.');
      await expect(
        page.getByRole('heading', { name: /Intake Responses/ })
      ).toBeVisible();
      await expect(intake.responseModalDownloadButton).toBeVisible();
      await intake.closeResponseModal();
    });
  });

  // ---- Group R: Inbox - Patient Intake Sent/Received ----
  test.describe('Inbox Patient Intake messages (Group R)', () => {
    test('R1: Inbox exposes a Patient Intake category with Sent/Received tabs', async ({
      page,
    }) => {
      const inbox = new InboxPage(page);
      await inbox.goto();
      await expect(inbox.heading).toBeVisible();
      await inbox.openPatientIntakeCategory();
      await expect(inbox.sentTab).toBeVisible();
      await expect(inbox.receivedTab).toBeVisible();
      // Sent is the default selected tab.
      await expect(inbox.sentTab).toHaveAttribute('aria-selected', 'true');
      // Switching to Received keeps the panel rendered.
      await inbox.receivedTab.click();
      await expect(page.locator('table').first()).toBeVisible();
    });
  });
});

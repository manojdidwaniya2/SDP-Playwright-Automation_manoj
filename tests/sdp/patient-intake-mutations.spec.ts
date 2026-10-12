import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PatientIntakePage } from '../../pages/PatientIntakePage';

/**
 * SDP Patient Intake — Data-Mutating Regression Suite
 * ============================================================================
 * Covers create / edit / delete / configure flows in the Patient Intake
 * module at /intake-form-controller.
 *
 * ENVIRONMENT: These tests create and then delete their own form templates,
 * so they must run against a DEMO / test practice (they are safe there because
 * they self-clean). Do NOT point these at a real production practice.
 *
 * Exceptions kept read-only even here:
 *   - "Configure Codes" (procedure-code mapping) is account-wide / shared
 *     across every practice, so we only open and close it.
 *   - "Run Agent" / "Select Template" need appointment data that isn't present,
 *     so we assert their disabled/empty-state only.
 *
 * Groups:
 *   J. Create Template — flow & validation
 *   K. Template lifecycle (create -> verify -> delete)
 *   L. Row actions menu
 *   M. Configure Codes (read-only)
 *   N. Agent actions with no appointment data
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

/** Unique template name per run so parallel/retried runs don't collide. */
function uniqueName(prefix = 'QA Auto Form'): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `${prefix} ${stamp}`;
}

async function loginAndOpenIntake(page: Page): Promise<PatientIntakePage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal();

  const intake = new PatientIntakePage(page);
  await intake.goto();
  await expect(intake.heading).toBeVisible({ timeout: 30_000 });
  return intake;
}

test.describe('Patient Intake - Data-mutating flows', () => {
  let intake: PatientIntakePage;

  test.beforeEach(async ({ page }) => {
    intake = await loginAndOpenIntake(page);
  });

  // ---- Group J: Create Template — flow & validation ----
  test.describe('Create Template flow (Group J)', () => {
    test.beforeEach(async () => {
      await intake.openTab('Template Library');
    });

    test('J1: "+ New Template" opens the create panel', async () => {
      await intake.openCreateTemplatePanel();
      await expect(intake.createTemplateHeading).toBeVisible();
      await expect(intake.useDefaultFormsButton).toBeVisible();
      await expect(intake.buildMyOwnButton).toBeVisible();
    });

    test('J2: "Build my own" opens the Create New Form modal', async () => {
      await intake.openCreateTemplatePanel();
      await intake.openBuildMyOwnForm();
      await expect(intake.createFormHeading).toBeVisible();
      await expect(intake.formNameInput).toBeVisible();
      await expect(intake.startFromScratchRadio).toBeVisible();
      await expect(intake.uploadPdfRadio).toBeVisible();
    });

    test('J3: Continue is disabled until a form name is entered', async () => {
      await intake.openCreateTemplatePanel();
      await intake.openBuildMyOwnForm();
      // Empty name -> Continue disabled.
      await expect(intake.createFormContinueButton).toBeDisabled();
      // After typing a name -> Continue enabled.
      await intake.setFormName(uniqueName());
      await expect(intake.createFormContinueButton).toBeEnabled();
    });

    test('J4: cancelling the Create New Form modal creates nothing', async ({
      page,
    }) => {
      await intake.openCreateTemplatePanel();
      await intake.openBuildMyOwnForm();
      const name = uniqueName();
      await intake.setFormName(name);
      // Cancel out instead of continuing.
      await page.getByRole('button', { name: 'Cancel' }).first().click();
      await page.waitForTimeout(600);
      expect(await intake.hasTemplate(name)).toBeFalsy();
    });

    test('J5: builder exposes the field palette and footer actions', async () => {
      await intake.openCreateTemplatePanel();
      await intake.openBuildMyOwnForm();
      await intake.setFormName(uniqueName());
      await intake.continueToBuilder();

      await expect(intake.addFieldHeading).toBeVisible();
      await expect(intake.builderSaveDraftButton).toBeVisible();
      await expect(intake.builderPublishButton).toBeVisible();

      // A representative set of field types should be offered.
      for (const type of ['Text', 'Checkbox', 'Radio', 'Dropdown', 'Signature']) {
        await expect(
          intake.page.getByRole('button', { name: new RegExp(type, 'i') }).first()
        ).toBeVisible();
      }
      // Leave without saving so nothing is created.
      await intake.builderCancelButton.first().click();
    });
  });

  // ---- Group K: Template lifecycle ----
  test.describe('Template lifecycle (Group K)', () => {
    test('K1: create a draft template, verify it appears, then delete it', async () => {
      const name = uniqueName('QA Lifecycle');

      // Create (leaves the view filtered to Draft with the new row visible).
      await intake.createDraftTemplate(name);
      await expect(intake.templateRow(name).first()).toBeVisible();

      // Cleanup (delete) and verify it's gone.
      await intake.deleteTemplate(name);
      await intake.filterByStatus('Draft');
      await expect(intake.templateRow(name)).toHaveCount(0);
      await intake.filterByStatus('All');
    });
  });

  // ---- Group L: Row actions menu ----
  test.describe('Row actions menu (Group L)', () => {
    test('L1: ⋮ menu of a created draft offers Preview/Edit/Publish/Delete', async ({
      page,
    }) => {
      const name = uniqueName('QA Menu');
      // createDraftTemplate leaves the view filtered to Draft with the row up.
      await intake.createDraftTemplate(name);

      await intake.openRowMenu(name);
      await expect(page.getByRole('button', { name: 'Preview' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Edit' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Delete' })).toBeVisible();

      // Cleanup (deleteTemplate re-opens the row menu, closing this one).
      await intake.deleteTemplate(name);
      await intake.filterByStatus('All');
    });

    test('L2: the default "New Patient" form is flagged as protected', async ({
      page,
    }) => {
      await intake.openTab('Template Library');
      const newPatientRow = intake.templateRow('New Patient').first();
      await expect(newPatientRow).toBeVisible();
      // The row carries a protection note (rendered as a title/aria attribute)
      // explaining it can be edited/renamed but not deleted.
      const note =
        'This is the New Patient form. It can be edited or renamed, but not deleted.';
      const protectionNote = page.locator(
        `[title="${note}"], [aria-label="${note}"]`
      );
      await expect(protectionNote.first()).toBeAttached();
    });
  });

  // ---- Group M: Configure Codes (read-only) ----
  test.describe('Configure Codes (Group M)', () => {
    test('M1: Configure Codes dialog opens and closes', async () => {
      await intake.openTab('Template Library');
      await intake.openConfigureCodes();
      await expect(intake.procedureCodeHeading).toBeVisible();
      await intake.closeConfigureCodes();
      await expect(intake.procedureCodeHeading).toBeHidden();
    });
  });

  // ---- Group N: Agent actions with no appointment data ----
  test.describe('Agent actions with no data (Group N)', () => {
    test('N1: Smart Agent "Run Agent" is disabled with no appointments', async ({
      page,
    }) => {
      await intake.openTab('Smart Agent');
      await expect(intake.runAgentButton).toBeDisabled();
      // Empty-state messaging is shown when there are no appointments.
      await expect(page.getByText('No appointments found.')).toBeVisible();
    });

    test('N2: Custom Agent "Select Template" is disabled with no selection', async () => {
      await intake.openTab('Custom Agent');
      await expect(intake.selectTemplateButton).toBeDisabled();
    });
  });
});

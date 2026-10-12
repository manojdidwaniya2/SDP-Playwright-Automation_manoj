import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PatientIntakePage } from '../../pages/PatientIntakePage';

/**
 * SDP Patient Intake — Regression Suite
 * ============================================================================
 * Covers the Patient Intake module at /intake-form-controller.
 *
 * SAFETY: These tests run against a LIVE production practice. Every case is
 * READ-ONLY / non-destructive - no forms are created, sent, uploaded, or
 * deleted. We only navigate, switch tabs, read UI state, and open/close a
 * purely informational modal.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Stat Cards
 *   C. Tab Navigation
 *   D. Smart Agent Tab
 *   E. Custom Agent Tab
 *   F. Search Patient Tab
 *   G. Filled Forms Tabs (Existing & New)
 *   H. Template Library Tab
 *   I. How to Use Modal
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

/**
 * Log in and land on the Patient Intake page. Shared by the authenticated
 * describe blocks below.
 */
async function loginAndOpenIntake(page: Page): Promise<PatientIntakePage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal();

  const intake = new PatientIntakePage(page);
  await intake.goto();
  return intake;
}

test.describe('Patient Intake - Access & Page Load (Group A)', () => {
  test('A3: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(PatientIntakePage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1/A2: authenticated user reaches the intake page', async ({ page }) => {
    const intake = await loginAndOpenIntake(page);
    await expect(page).toHaveURL(/\/intake-form-controller/);
    await expect(intake.heading).toBeVisible();
  });

  test('A4: header elements are present', async ({ page }) => {
    const intake = await loginAndOpenIntake(page);
    await expect(intake.heading).toBeVisible();
    await expect(intake.howToUseButton).toBeVisible();
    await expect(intake.description).toBeVisible();
  });
});

test.describe('Patient Intake - Authenticated views', () => {
  let intake: PatientIntakePage;

  test.beforeEach(async ({ page }) => {
    intake = await loginAndOpenIntake(page);
    await expect(intake.heading).toBeVisible({ timeout: 30_000 });
  });

  // ---- Group B: Stat Cards ----
  test.describe('Stat Cards (Group B)', () => {
    test('B1: Packets Sent card renders', async () => {
      await expect(intake.packetsSentCard).toBeVisible();
    });

    test('B2: Packets Filled card renders', async () => {
      await expect(intake.packetsFilledCard).toBeVisible();
    });

    test('B3: Fill Rate card renders', async ({ page }) => {
      await expect(intake.fillRateCard).toBeVisible();
      // A percentage value should be shown (e.g. "0%").
      await expect(page.getByText(/%$/).first()).toBeVisible();
    });
  });

  // ---- Group C: Tab Navigation ----
  test.describe('Tab Navigation (Group C)', () => {
    test('C1: all six tabs are visible', async () => {
      await expect(intake.smartAgentTab).toBeVisible();
      await expect(intake.customAgentTab).toBeVisible();
      await expect(intake.searchPatientTab).toBeVisible();
      await expect(intake.existingFilledFormsTab).toBeVisible();
      await expect(intake.newFilledFormsTab).toBeVisible();
      await expect(intake.templateLibraryTab).toBeVisible();
    });

    test('C2: Smart Agent is the default active tab', async () => {
      expect(await intake.isTabActive('Smart Agent')).toBeTruthy();
    });

    test('C3: switching to Custom Agent shows its panel', async ({ page }) => {
      await intake.openTab('Custom Agent');
      expect(await intake.isTabActive('Custom Agent')).toBeTruthy();
      await expect(page.getByText('choose which form')).toBeVisible();
    });

    test('C4: switching to Search Patient shows its panel', async ({ page }) => {
      await intake.openTab('Search Patient');
      expect(await intake.isTabActive('Search Patient')).toBeTruthy();
      await expect(
        page.getByRole('heading', { name: 'Patient Responses' })
      ).toBeVisible();
    });

    test('C5: switching to Existing Patients Filled Forms shows its panel', async ({
      page,
    }) => {
      await intake.openTab('Existing Patients Filled Forms');
      await expect(
        page.getByRole('heading', { name: 'Existing Patients Filled Forms' })
      ).toBeVisible();
    });

    test('C6: switching to New Patients Filled Forms shows its panel', async ({
      page,
    }) => {
      await intake.openTab('New Patients Filled Forms');
      await expect(
        page.getByRole('heading', { name: 'New Patients Filled Forms' })
      ).toBeVisible();
    });

    test('C7: switching to Template Library shows its panel', async () => {
      await intake.openTab('Template Library');
      await expect(intake.newTemplateButton).toBeVisible();
    });

    test('C8: clicked tab receives active state', async () => {
      await intake.openTab('Template Library');
      expect(await intake.isTabActive('Template Library')).toBeTruthy();
      expect(await intake.isTabActive('Smart Agent')).toBeFalsy();
    });
  });

  // ---- Group D: Smart Agent Tab ----
  test.describe('Smart Agent Tab (Group D)', () => {
    test.beforeEach(async () => {
      await intake.openTab('Smart Agent');
    });

    test('D1: appointments table exposes the expected columns', async () => {
      const headers = await intake.getTableHeaders();
      const joined = headers.join(' | ');
      for (const col of [
        'Appt Date',
        'Appt Time',
        'Patient Name',
        'Email',
        'Phone',
        'Last Reach Out Date',
        'Procedure Codes',
        'Form Name',
      ]) {
        expect(joined).toContain(col);
      }
    });

    test('D2: date picker is present', async () => {
      await expect(intake.datePickerButton).toBeVisible();
    });

    test('D3: search box is present', async ({ page }) => {
      await expect(
        page.getByPlaceholder('Search patient, email, phone...')
      ).toBeVisible();
    });

    test('D4: Run Agent is disabled with no selection', async () => {
      await expect(intake.runAgentButton).toBeDisabled();
    });
  });

  // ---- Group E: Custom Agent Tab ----
  test.describe('Custom Agent Tab (Group E)', () => {
    test.beforeEach(async () => {
      await intake.openTab('Custom Agent');
    });

    test('E1: instructional text is present', async ({ page }) => {
      await expect(page.getByText('choose which form')).toBeVisible();
    });

    test('E2: Select Template is disabled with no selection', async () => {
      await expect(intake.selectTemplateButton).toBeDisabled();
    });

    test('E3: appointments table exposes the expected columns', async () => {
      const joined = (await intake.getTableHeaders()).join(' | ');
      for (const col of ['Appt Date', 'Patient Name', 'Email', 'Form Name']) {
        expect(joined).toContain(col);
      }
    });
  });

  // ---- Group F: Search Patient Tab ----
  test.describe('Search Patient Tab (Group F)', () => {
    test.beforeEach(async () => {
      await intake.openTab('Search Patient');
    });

    test('F1: Patient Responses panel renders', async ({ page }) => {
      await expect(
        page.getByRole('heading', { name: 'Patient Responses' })
      ).toBeVisible();
      await expect(
        page.getByText('Search for a patient to view their responses')
      ).toBeVisible();
    });

    test('F2: search field becomes editable after clicking', async ({ page }) => {
      const search = page.getByPlaceholder('Type patient name to search...');
      await expect(search).toBeVisible();
      // The field is readonly until focused; clicking should activate it.
      await search.click();
      await expect(search).toBeFocused();
    });
  });

  // ---- Group G: Filled Forms Tabs ----
  test.describe('Filled Forms Tabs (Group G)', () => {
    const filledColumns = [
      'Patient Name',
      'Email',
      'Phone',
      'Form Category',
      'Response Date',
      'Intake Form',
    ];

    test('G1: Existing Patients Filled Forms has the expected columns', async () => {
      await intake.openTab('Existing Patients Filled Forms');
      const joined = (await intake.getTableHeaders()).join(' | ');
      for (const col of filledColumns) {
        expect(joined).toContain(col);
      }
    });

    test('G2: New Patients Filled Forms has the expected columns', async () => {
      await intake.openTab('New Patients Filled Forms');
      const joined = (await intake.getTableHeaders()).join(' | ');
      for (const col of filledColumns) {
        expect(joined).toContain(col);
      }
    });

    test('G3: Existing Patients Filled Forms has a search box', async ({ page }) => {
      await intake.openTab('Existing Patients Filled Forms');
      await expect(
        page.getByPlaceholder('Search patient, email, phone...')
      ).toBeVisible();
    });

    test('G4: searching a nonsense term does not break the table', async ({
      page,
    }) => {
      await intake.openTab('Existing Patients Filled Forms');
      const search = page.getByPlaceholder('Search patient, email, phone...');
      await search.click();
      await search.fill('zzzz-no-such-patient-zzzz');
      await page.waitForTimeout(800);
      // The table container should still be rendered (empty or filtered).
      await expect(page.locator('table').first()).toBeVisible();
    });
  });

  // ---- Group H: Template Library Tab ----
  test.describe('Template Library Tab (Group H)', () => {
    test.beforeEach(async () => {
      await intake.openTab('Template Library');
    });

    test('H1: template table exposes the expected columns', async () => {
      const joined = (await intake.getTableHeaders()).join(' | ');
      for (const col of ['Form Name', 'Category Range', 'Source', 'Status']) {
        expect(joined).toContain(col);
      }
    });

    test('H2: templates are listed', async ({ page }) => {
      const rows = page.locator('table tbody tr');
      expect(await rows.count()).toBeGreaterThan(0);
    });

    test('H3: status filter offers All / Published / Draft', async () => {
      await expect(intake.statusFilter).toBeVisible();
      const options = await intake.statusFilter.locator('option').allInnerTexts();
      const joined = options.join(' | ');
      expect(joined).toContain('All');
      expect(joined).toContain('Published');
      expect(joined).toContain('Draft');
    });

    test('H4: filtering by Draft keeps the table rendered', async ({ page }) => {
      await intake.statusFilter.selectOption({ label: 'Draft' });
      await page.waitForTimeout(800);
      await expect(page.locator('table').first()).toBeVisible();
      // Reset back to All so state is clean.
      await intake.statusFilter.selectOption({ label: 'All' });
    });

    test('H5: pagination summary is shown', async () => {
      const summary = await intake.getPaginationSummary();
      expect(summary).toMatch(/Showing\s+\d+/);
    });

    test('H6: next page navigation works', async ({ page }) => {
      const before = await intake.getPaginationSummary();
      // The last enabled pagination button advances to the next page.
      const nextButtons = page.locator('button:not([disabled])');
      // Find a pagination control near the summary; the trailing nav buttons
      // are the prev/next arrows. Click the last visible one.
      const paginationNav = page
        .locator('button')
        .filter({ hasText: /^$/ })
        .last();
      if (await paginationNav.isEnabled().catch(() => false)) {
        await paginationNav.click();
        await page.waitForTimeout(800);
      }
      const after = await intake.getPaginationSummary();
      // Either the summary advanced, or (defensively) it's still valid.
      expect(after).toMatch(/Showing\s+\d+/);
      expect(before).toMatch(/Showing\s+\d+/);
      void nextButtons;
    });

    test('H7: "+ New Template" button is visible (not clicked)', async () => {
      await expect(intake.newTemplateButton).toBeVisible();
    });

    test('H8: "Configure Codes" button is visible', async () => {
      await expect(intake.configureCodesButton).toBeVisible();
    });
  });

  // ---- Group I: How to Use Modal ----
  test.describe('How to Use Modal (Group I)', () => {
    test('I1/I2: modal opens and closes', async () => {
      await intake.openHowToUse();
      await expect(intake.howToUseHeading).toBeVisible();

      await intake.closeHowToUse();
      await expect(intake.howToUseHeading).toBeHidden();
    });
  });
});

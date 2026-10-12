import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PatientsNowPage } from '../../pages/PatientsNowPage';

/**
 * SDP Patients Now — Regression Suite
 * ============================================================================
 * Deep, READ-ONLY coverage of the Patients Now page (/patients).
 *
 * SAFETY: Selecting a segment, toggling the filter panel, and selecting a
 * patient row only change what is displayed/enabled. The suite verifies that
 * selecting a patient ENABLES "Run Agent" but NEVER clicks it (it would send a
 * real outreach campaign), and never triggers the Export CSV download. Segment
 * counts vary daily, so tests assert segment names and structure, not numbers.
 *
 * Groups:
 *   A. Access & Page Load
 *   B. Header
 *   C. Segment Library
 *   D. Results Panel
 *   E. Patient Table
 *   F. Actions
 *   G. Modals
 *   H. Footer & Navigation
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

async function loginAndOpenPatients(page: Page): Promise<PatientsNowPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(USERNAME, PASSWORD);

  const dashboard = new DashboardPage(page);
  await dashboard.dismissWelcomeModal().catch(() => {});

  const patients = new PatientsNowPage(page);
  await patients.goto();
  return patients;
}

test.describe('Patients Now - Access & Page Load (Group A)', () => {
  test('A2: unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(PatientsNowPage.ROUTE);
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test('A1: authenticated user reaches Patients Now', async ({ page }) => {
    const patients = await loginAndOpenPatients(page);
    await expect(page).toHaveURL(/\/patients/);
    await expect(patients.heading).toBeVisible({ timeout: 20_000 });
  });

  test('A3: subtitle context line is present', async ({ page }) => {
    const patients = await loginAndOpenPatients(page);
    await expect(patients.subtitle).toBeVisible();
  });
});

test.describe('Patients Now - authenticated views', () => {
  let patients: PatientsNowPage;

  test.beforeEach(async ({ page }) => {
    patients = await loginAndOpenPatients(page);
    await expect(patients.heading).toBeVisible({ timeout: 20_000 });
  });

  // ---- Group B: Header ----
  test.describe('Header (Group B)', () => {
    test('B1: "How to Use" button present', async () => {
      await expect(patients.howToUseButton).toBeVisible();
    });
    test('B2: practice name shown', async () => {
      await expect(patients.practiceName).toBeVisible();
    });
    test('B3: "AI Cockpit" header button present', async () => {
      await expect(patients.aiCockpitButton).toBeVisible();
    });
  });

  // ---- Group C: Segment Library ----
  test.describe('Segment Library (Group C)', () => {
    test('C1: Segment Library section present', async () => {
      await expect(patients.segmentLibraryHeading).toBeVisible();
    });
    test('C2: all nine pre-built segments are listed', async ({ page }) => {
      for (const seg of PatientsNowPage.SEGMENTS) {
        await expect(page.getByText(seg, { exact: true }).first()).toBeVisible();
      }
    });
    test('C3: selecting a segment keeps the Results heading in sync', async () => {
      // Which segments are selectable (patient count > 0) varies day to day, so
      // pick an enabled one dynamically and verify the Results heading matches.
      const seg = await patients.getFirstSelectableSegment();
      test.skip(!seg, 'No selectable segment available today.');
      await patients.selectSegmentCard(seg as string);
      expect(await patients.getResultsHeading()).toContain(seg as string);
    });
  });

  // ---- Group D: Results Panel ----
  test.describe('Results Panel (Group D)', () => {
    test('D1: Results heading present', async () => {
      await expect(patients.resultsHeading).toBeVisible();
    });
    test('D2: search box present', async () => {
      await expect(patients.searchInput).toBeVisible();
    });
    test('D3: "Add Patient Filter" toggles the filter panel', async ({ page }) => {
      await expect(patients.addFilterButton).toBeVisible();
      await patients.addFilterButton.click();
      await expect(page.getByRole('button', { name: 'Hide Filters' })).toBeVisible();
    });
  });

  // ---- Group E: Patient Table ----
  test.describe('Patient Table (Group E)', () => {
    test('E1: table exposes the expected columns', async () => {
      const joined = (await patients.getTableColumns()).join(' | ');
      for (const col of PatientsNowPage.TABLE_COLUMNS) {
        expect(joined).toContain(col);
      }
    });
    test('E2: at least one patient row renders', async () => {
      expect(await patients.getRowCount()).toBeGreaterThan(0);
    });
    test('E3: select-all checkbox present', async () => {
      await expect(patients.selectAllCheckbox).toBeVisible();
    });
  });

  // ---- Group F: Actions ----
  test.describe('Actions (Group F)', () => {
    test('F1: Preview and Export CSV buttons present (not triggered)', async () => {
      await expect(patients.previewButton).toBeVisible();
      await expect(patients.exportCsvButton).toBeVisible();
    });
    test('F2: Run Agent is disabled with no selection', async () => {
      await expect(patients.runAgentButton).toBeDisabled();
    });
    test('F3: selecting a patient enables Run Agent (never clicked)', async () => {
      await patients.toggleFirstPatient();
      await expect(patients.runAgentButton).toBeEnabled();
      // Deselect to leave the page clean; Run Agent is NEVER clicked.
      await patients.toggleFirstPatient();
      await expect(patients.runAgentButton).toBeDisabled();
    });
  });

  // ---- Group G: Modals ----
  test.describe('Modals (Group G)', () => {
    test('G1: "How to Use" opens and closes', async () => {
      await patients.openHowToUse();
      await expect(patients.howToUseHeading).toBeVisible();
      await patients.closeModal();
      await expect(patients.howToUseHeading).toBeHidden();
    });
  });

  // ---- Group H: Footer & Navigation ----
  test.describe('Footer & Navigation (Group H)', () => {
    test('H1: footer links are present', async ({ page }) => {
      for (const name of ['Support', 'Terms of Service', 'Privacy Policy', 'HIPAA Policy']) {
        await expect(page.getByRole('link', { name })).toBeVisible();
      }
    });
    test('H2: "AI Cockpit" button navigates to the cockpit', async ({ page }) => {
      await patients.goToAiCockpit();
      await expect(page).toHaveURL(/\/ai-cockpit/, { timeout: 20_000 });
    });
  });
});

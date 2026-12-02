import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PatientIntakePage } from '../../pages/PatientIntakePage';
import { isDbAvailable, query } from '../../utils/db';

/**
 * SDP Patient Intake - UI action -> API call -> DATABASE verification
 * ============================================================================
 * Each test performs a real action in the UI, captures the API call the page
 * makes (method, URL, request body, response), then checks the database
 * (read-only SELECT) to confirm the change really happened.
 *
 * Tables: sdp_form_master (one row per form per practice), sdp_form_pages
 * (form content in page_data JSON).
 *
 * Observed behaviour (from traces + DB):
 *   - "Save as Draft"  -> POST /api/v1/patient-intake/forms/create-as-draft
 *                         -> new sdp_form_master row, status='draft', template_source='custom'
 *   - "Delete"         -> POST /api/v1/patient-intake/forms/delete-form {form_id}
 *                         -> SOFT delete: the row stays, status becomes 'inactive'
 *
 * SAFETY: the DB is only read. The UI test creates one draft template and deletes
 * it again (same as the existing mutation suite) - run on the demo practice only.
 * The whole file skips when the DB is not configured/reachable.
 *
 * Groups:
 *   DB-I1. Create draft  -> API 200 + DB row/pages match
 *   DB-I2. Delete draft  -> API 200 + DB status 'inactive' (soft delete)
 *   DB-I3. Template list shown in the UI is consistent with the DB
 */
const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';
const PRACTICE_ID = process.env.SDP_PRACTICE_ID || '4-2';

interface FormRow {
  form_id: number;
  form_name: string;
  practiceid: string;
  status: string;
  template_source: string;
  group_id: string;
}

test.beforeAll(async () => {
  test.skip(!(await isDbAvailable()), 'DB not configured/reachable (DB_* in config/.env)');
});

async function openIntake(page: Page): Promise<PatientIntakePage> {
  const login = new LoginPage(page);
  await login.goto();
  await login.login(USERNAME, PASSWORD);
  await new DashboardPage(page).dismissWelcomeModal().catch(() => {});
  const intake = new PatientIntakePage(page);
  await intake.goto();
  await expect(intake.heading).toBeVisible({ timeout: 30_000 });
  return intake;
}

async function findForm(name: string): Promise<FormRow | undefined> {
  const rows = await query<FormRow>(
    'SELECT form_id, form_name, practiceid, status, template_source, group_id FROM sdp_form_master WHERE form_name = ? AND practiceid = ?',
    [name, PRACTICE_ID],
  );
  return rows[0];
}

test.describe('Patient Intake - UI -> API -> DB verification', () => {
  test('DB-I1/I2: create a draft then delete it; API calls and DB rows match each step', async ({ page }) => {
    const intake = await openIntake(page);
    const name = `QA DB-Verify ${new Date().toISOString().replace(/[:.]/g, '-')}`;
    const fieldLabel = 'Full Name';

    // ---- Create: capture the API call the Save-as-Draft click makes ----
    const createCall = page.waitForResponse(
      (r) => r.url().includes('/api/v1/patient-intake/forms/create-as-draft') && r.request().method() === 'POST',
      { timeout: 60_000 },
    );
    await intake.createDraftTemplate(name, fieldLabel);
    const createRes = await createCall;
    const createReq = createRes.request().postDataJSON();
    const createBody = await createRes.json();

    expect(createRes.status()).toBe(200);
    expect(createBody.success).toBe(true);
    expect(createReq.form_name).toBe(name);
    expect(createReq.target_practice_ids).toContain(PRACTICE_ID);

    // DB: row exists with the values the UI/API reported
    const created = await findForm(name);
    expect(created, 'new form row in sdp_form_master').toBeTruthy();
    expect(created!.status).toBe('draft');
    expect(created!.template_source).toBe('custom');
    expect(created!.practiceid).toBe(PRACTICE_ID);
    expect(String(created!.group_id)).toBe(String(createBody.data.group_id));

    // DB: the page content holds the field typed in the builder
    const pages = await query<{ page_data: string; status: string }>(
      'SELECT page_data, status FROM sdp_form_pages WHERE form_id = ?',
      [created!.form_id],
    );
    expect(pages.length).toBeGreaterThanOrEqual(1);
    expect(pages[0].page_data).toContain(`"FieldName":"${fieldLabel}"`);
    expect(pages[0].page_data).toContain('"FieldType":"text"');

    // ---- Delete: capture the API call and confirm the soft delete ----
    const deleteCall = page.waitForResponse(
      (r) => r.url().includes('/api/v1/patient-intake/forms/delete-form') && r.request().method() === 'POST',
      { timeout: 60_000 },
    );
    await intake.deleteTemplate(name);
    const deleteRes = await deleteCall;
    expect(deleteRes.status()).toBe(200);
    expect(deleteRes.request().postDataJSON().form_id).toBe(created!.form_id);
    expect((await deleteRes.json()).success).toBe(true);

    const deleted = await findForm(name);
    expect(deleted, 'row is kept (soft delete)').toBeTruthy();
    expect(deleted!.status).toBe('inactive');
  });

  test('DB-I3: every template listed in the Template Library exists in the DB for this practice and is not inactive', async ({ page }) => {
    const intake = await openIntake(page);
    await intake.openTab('Template Library');
    await intake.templateRow('').first().waitFor({ state: 'visible', timeout: 30_000 });
    const rows = await page.locator('table tbody tr').allInnerTexts();
    expect(rows.length).toBeGreaterThan(0);

    const dbRows = await query<{ form_name: string }>(
      "SELECT form_name FROM sdp_form_master WHERE practiceid = ? AND status <> 'inactive'",
      [PRACTICE_ID],
    );
    const names = dbRows.map((r) => r.form_name.trim());
    // Every row the UI shows must contain the name of a non-inactive form from the DB.
    const unknown = rows.filter((r) => !names.some((n) => r.includes(n)));
    expect(unknown, `rows shown in the UI with no active DB form: ${unknown.join(' | ')}`).toEqual([]);
  });
});

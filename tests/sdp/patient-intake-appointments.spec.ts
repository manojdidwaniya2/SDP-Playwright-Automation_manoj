import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { PatientIntakePage } from '../../pages/PatientIntakePage';
import { isDbAvailable, query } from '../../utils/db';
import { intakeAppointmentsSql, IntakeApptRow } from '../../utils/intakeQueries';

/**
 * SDP Patient Intake - Smart Agent landing list vs DATABASE
 * ============================================================================
 * Checks that, for a chosen date, the Smart Agent table on the Patient Intake
 * landing page lists exactly the right patients and shows the right details.
 *
 * Expected data comes from the DB using the SAME SQL as the data generator
 * (utils/intakeQueries.ts, generated from get_patient_intake_query): appointments
 * on the date that are not cancelled and have at least one published form
 * matching their procedure-code categories.
 *
 * SETUP (not done by this suite): appointments are prepared with the data
 * generator (patient_intake_form_generator_v2.py, "Patient Intake Form"), which
 * moves existing appointments to today + N days. This suite only READS the DB.
 *
 * Config (env, optional):
 *   INTAKE_PRACTICE_ID    practice the data was prepared for (default 4-1)
 *   INTAKE_DAY_OFFSETS    day offsets from the DB's today, e.g. "0,1,2,3" (past days: see AP-4)
 *
 * Groups:
 *   AP-0. Precondition: the DB has seeded appointments
 *   AP-1. One test per day offset: UI list == DB list, field by field
 *   AP-2. Date range covering all offsets
 *   AP-3. "Today" / "Tomorrow" quick presets
 *   AP-4. Past dates cannot be selected (the calendar disables them)
 */
const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';
const PRACTICE = process.env.INTAKE_PRACTICE_ID || '4-1';
const OFFSETS = (process.env.INTAKE_DAY_OFFSETS || '0,1,2,3')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isInteger(n));

test.beforeAll(async () => {
  test.skip(!(await isDbAvailable()), 'DB not configured/reachable (DB_* in config/.env)');
});

const pad = (n: number) => String(n).padStart(2, '0');
function fmtDate(v: unknown): string {
  if (!v) return '-';
  const d = v instanceof Date ? v : new Date(String(v));
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
}

/** Date string (MM/DD/YYYY) for today + offset, computed by the DB so it matches the SQL's CURDATE(). */
async function dbDate(offset: number): Promise<string> {
  const r = await query<{ d: string }>(
    "SELECT DATE_FORMAT(DATE_ADD(CURDATE(), INTERVAL ? DAY), '%m/%d/%Y') AS d",
    [offset],
  );
  return r[0].d;
}

async function expectedFor(offset: number): Promise<IntakeApptRow[]> {
  return await query<IntakeApptRow>(intakeAppointmentsSql(PRACTICE, offset));
}

async function openSmartAgent(page: Page): Promise<PatientIntakePage> {
  const login = new LoginPage(page);
  await login.goto();
  await login.login(USERNAME, PASSWORD);
  await new DashboardPage(page).dismissWelcomeModal().catch(() => {});
  const intake = new PatientIntakePage(page);
  await intake.goto();
  await expect(intake.heading).toBeVisible({ timeout: 30_000 });
  expect(await intake.selectPractice(PRACTICE), `switch to practice ${PRACTICE}`).toBeTruthy();
  await page.waitForLoadState('networkidle').catch(() => {});
  await expect(intake.datePickerButton).toBeVisible({ timeout: 20_000 });
  return intake;
}

const same = (a: string, b: string) => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();

/** Compare the UI rows with the DB rows; returns a list of human-readable differences. */
function compare(ui: Record<string, string>[], db: IntakeApptRow[], expectedDate?: string): string[] {
  const diffs: string[] = [];
  const key = (name: string, time: string) => `${name.trim().toLowerCase()}|${time.trim()}`;
  const uiByKey = new Map<string, Record<string, string>>();
  for (const r of ui) uiByKey.set(key(r['Patient Name'] || '', r['Appt Time'] || ''), r);

  if (ui.length !== db.length) diffs.push(`row count: UI shows ${ui.length}, DB expects ${db.length}`);

  for (const d of db) {
    const name = `${d.fname} ${d.lname}`.trim();
    const label = `${name} @ ${d.appttime}`;
    const row = uiByKey.get(key(name, String(d.appttime)));
    if (!row) {
      diffs.push(`${label}: in DB but NOT shown in the UI`);
      continue;
    }
    uiByKey.delete(key(name, String(d.appttime)));
    const codes = [d.ProcCode1, d.ProcCode2, d.ProcCode3, d.ProcCode4, d.ProcCode5, d.ProcCode6, d.ProcCode7]
      .filter((c) => c && String(c).trim())
      .join(',');
    // The Phone column shows the patient's CELL number (what texts are sent to), not patient.phone:
    // observed on practice 4-1 where phone is filled, cell is empty, and the UI shows "-".
    const phone = (d.cell || '-') as string;
    const checks: [string, string, string][] = [
      ['Appt Date', row['Appt Date'], fmtDate(d.apptdate)],
      ['Email', row['Email'], d.email || '-'],
      ['Phone', row['Phone'], phone],
      ['Last Reach Out Date', row['Last Reach Out Date'], fmtDate(d.last_contacted_date)],
      ['Procedure Codes', row['Procedure Codes'], codes || '-'],
    ];
    for (const [col, got, want] of checks) {
      if (!same(got ?? '', want)) diffs.push(`${label}: ${col} UI="${got}" DB="${want}"`);
    }
    const uiForms = (row['Form Name'] || '').split(',').map((s) => s.trim()).filter(Boolean).sort();
    const dbForms = String(d.form_name || '').split(',').map((s) => s.trim()).filter(Boolean).sort();
    if (uiForms.join('|') !== dbForms.join('|')) {
      diffs.push(`${label}: Form Name UI="${uiForms.join(', ')}" DB="${dbForms.join(', ')}"`);
    }
    if (expectedDate && row['Appt Date'] !== expectedDate) {
      diffs.push(`${label}: shown for date ${row['Appt Date']}, filter was ${expectedDate}`);
    }
  }
  for (const [k] of uiByKey) diffs.push(`${k}: shown in the UI but NOT expected from the DB`);
  return diffs;
}

test.describe('Patient Intake - Smart Agent list vs database', () => {
  test('AP-0: the DB has seeded intake appointments for at least one of the checked dates', async () => {
    const counts: string[] = [];
    let total = 0;
    for (const o of OFFSETS) {
      const n = (await expectedFor(o)).length;
      total += n;
      counts.push(`${o >= 0 ? '+' : ''}${o}d (${await dbDate(o)}): ${n}`);
    }
    test.info().annotations.push({ type: 'expected rows per date', description: counts.join(' | ') });
    expect(
      total,
      `No eligible appointments for practice ${PRACTICE} on any checked date (${counts.join('; ')}). ` +
        'Prepare data with the data generator (Patient Intake Form) first.',
    ).toBeGreaterThan(0);
  });

  for (const offset of OFFSETS.filter((o) => o >= 0)) {
    test(`AP-1 (${offset >= 0 ? '+' : ''}${offset} day): UI list and details match the database`, async ({ page }) => {
      const date = await dbDate(offset);
      const db = await expectedFor(offset);
      const intake = await openSmartAgent(page);
      await intake.filterByDateRange(date);
      const ui = await intake.readAppointmentRows();
      test.info().annotations.push({ type: 'date', description: `${date}: UI ${ui.length} row(s), DB ${db.length} row(s)` });
      expect(compare(ui, db, date), `differences for ${date}`).toEqual([]);
    });
  }

  test('AP-2: a date range covering every checked day lists all expected patients, no others', async ({ page }) => {
    const lo = Math.min(...OFFSETS);
    const hi = Math.max(...OFFSETS);
    let db: IntakeApptRow[] = [];
    for (let o = lo; o <= hi; o += 1) db = db.concat(await expectedFor(o));
    const intake = await openSmartAgent(page);
    await intake.filterByDateRange(await dbDate(lo), await dbDate(hi));
    const ui = await intake.readAppointmentRows();
    test.info().annotations.push({ type: 'range', description: `${await dbDate(lo)} - ${await dbDate(hi)}: UI ${ui.length}, DB ${db.length}` });
    expect(compare(ui, db), 'differences for the date range').toEqual([]);
  });

  for (const [preset, offset] of [['Today', 0], ['Tomorrow', 1]] as const) {
    test(`AP-3: "${preset}" quick filter lists the same patients as the database for ${preset.toLowerCase()}`, async ({ page }) => {
      const db = await expectedFor(offset);
      const intake = await openSmartAgent(page);
      await intake.filterByPreset(preset);
      const ui = await intake.readAppointmentRows();
      expect(compare(ui, db, await dbDate(offset)), `differences for preset ${preset}`).toEqual([]);
    });
  }

  test('AP-4: past dates cannot be selected - typing yesterday leaves the filter on today', async ({ page }) => {
    const intake = await openSmartAgent(page);
    const before = (await intake.datePickerButton.innerText()).trim();
    await intake.filterByDateRange(await dbDate(-1));
    const after = (await intake.datePickerButton.innerText()).trim();
    expect(after, 'range label after trying to pick yesterday').toBe(before);
  });
});

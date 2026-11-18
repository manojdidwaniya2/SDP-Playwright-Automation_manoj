/**
 * Read-only probe of (a) the API traffic behind Settings -> Payments (RCM) ->
 * Payouts and (b) step-1 field validation using standard ACH test values.
 *
 * Answers two questions:
 *   1. Which API calls load the panel, and does the saved bank account come
 *      back from the server? Is it masked in the payload or sent in full?
 *   2. Which bad bank values does step 1 actually reject?
 *
 * SAFETY: never clicks "Confirm & connect". Typing values and clicking
 * "Continue" is client-side; the dialog is discarded with the X after every
 * case. Nothing is persisted.
 *
 * Run: $env:SDP_BASE_URL="https://devsdp.sikkasoft.com"; node scripts/probe-bank-api-and-validation.mjs
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });

const BASE = (process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
const USER = process.env.SDP_USERNAME || '';
const PASS = process.env.SDP_PASSWORD || '';

const OUT_DIR = path.resolve(process.cwd(), 'reports');
fs.mkdirSync(OUT_DIR, { recursive: true });

const log = [];
const out = (...a) => {
  const l = a.join(' ');
  console.log(l);
  log.push(l);
};

/** Known saved values for practice 4-2, as shown masked in the UI. */
const SAVED_HINTS = ['1113', '0021', 'CHECKING', 'BUSINESS'];

const BASE_GOOD = {
  legalBusinessName: 'QA Automation Test Business',
  email: 'qa.automation@example.com',
  phone: '4155550123',
  routingNumber: '021000021', // checksum-valid ABA (JPMorgan Chase)
  accountNumber: '000123456789',
  accountNumberConfirm: '000123456789',
  beneficiaryName: 'QA Automation Recipient',
};

/**
 * Validation matrix. Each case overrides one field on the valid baseline.
 * `expectBlocked` is what a correct implementation should do.
 */
const CASES = [
  { id: 'V01', label: 'all valid (checksum-valid routing 021000021)', patch: {}, expectBlocked: false },
  { id: 'V02', label: 'routing fails ABA checksum (021000022)', patch: { routingNumber: '021000022' }, expectBlocked: true },
  { id: 'V03', label: 'routing fails checksum (123456789)', patch: { routingNumber: '123456789' }, expectBlocked: true },
  { id: 'V04', label: 'routing too short (8 digits)', patch: { routingNumber: '02100002' }, expectBlocked: true },
  { id: 'V05', label: 'routing all zeros (000000000)', patch: { routingNumber: '000000000' }, expectBlocked: true },
  { id: 'V06', label: 'routing non-numeric (abcdefghi)', patch: { routingNumber: 'abcdefghi' }, expectBlocked: true },
  { id: 'V07', label: 'routing valid alt (110000000 Stripe test)', patch: { routingNumber: '110000000' }, expectBlocked: false },
  { id: 'V08', label: 'account mismatch on confirm', patch: { accountNumberConfirm: '999999999999' }, expectBlocked: true },
  { id: 'V09', label: 'account too short (1 digit)', patch: { accountNumber: '1', accountNumberConfirm: '1' }, expectBlocked: true },
  { id: 'V10', label: 'account non-numeric (ABC123XYZ)', patch: { accountNumber: 'ABC123XYZ', accountNumberConfirm: 'ABC123XYZ' }, expectBlocked: true },
  { id: 'V11', label: 'account very long (25 digits)', patch: { accountNumber: '1'.repeat(25), accountNumberConfirm: '1'.repeat(25) }, expectBlocked: true },
  { id: 'V12', label: 'email missing @ (notanemail)', patch: { email: 'notanemail' }, expectBlocked: true },
  { id: 'V13', label: 'email missing domain (a@)', patch: { email: 'a@' }, expectBlocked: true },
  { id: 'V14', label: 'phone too short (5 digits)', patch: { phone: '41555' }, expectBlocked: true },
  { id: 'V15', label: 'phone non-numeric (abcdefghij)', patch: { phone: 'abcdefghij' }, expectBlocked: true },
  { id: 'V16', label: 'business name whitespace only', patch: { legalBusinessName: '   ' }, expectBlocked: true },
  { id: 'V17', label: 'recipient name whitespace only', patch: { beneficiaryName: '   ' }, expectBlocked: true },
  { id: 'V18', label: 'business name XSS payload', patch: { legalBusinessName: '<script>alert(1)</script>' }, expectBlocked: true },
];

async function openPanel(page) {
  await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor({ timeout: 30_000 });
  await page
    .locator('button.settings-nav-button', { hasText: 'Payments (RCM)' })
    .filter({ visible: true })
    .first()
    .click({ force: true });
  await page.locator('.prc-provider-card').first().waitFor({ state: 'visible', timeout: 30_000 });
  await page
    .locator('.prc-section-block--payouts')
    .waitFor({ state: 'visible', timeout: 20_000 })
    .catch(() => {});
  await page.waitForTimeout(800);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(60_000);

  // ---- network capture ----
  const calls = [];
  let capturing = false;
  let phase = 'init';

  page.on('response', async (res) => {
    if (!capturing) return;
    const url = res.url();
    if (!/\/api\//i.test(url)) return;
    const req = res.request();
    const entry = {
      phase,
      method: req.method(),
      url: url.replace(BASE, ''),
      status: res.status(),
      requestBody: undefined,
      body: undefined,
    };
    try {
      const pd = req.postData();
      if (pd) entry.requestBody = pd.slice(0, 1500);
    } catch {}
    try {
      const ct = (res.headers()['content-type'] || '').toLowerCase();
      if (ct.includes('json')) {
        const txt = await res.text();
        entry.body = txt.slice(0, 6000);
      }
    } catch {}
    calls.push(entry);
  });

  const results = [];

  try {
    // ---- login ----
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.locator('input[placeholder="Username"]').waitFor({ timeout: 30_000 });
    await page.fill('input[placeholder="Username"]', USER);
    await page.fill('input[placeholder="Password"]', PASS);
    await page.locator('button.login-btn').click();
    let t = 0;
    while (page.url().includes('/login') && t < 4) {
      t += 1;
      await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 20_000 }).catch(() => {});
      if (page.url().includes('/login')) await page.locator('button.login-btn').click();
    }
    await page.keyboard.press('Escape').catch(() => {});

    // =====================================================================
    // PART 1 - API traffic
    // =====================================================================
    capturing = true;
    phase = 'panel-load';
    await openPanel(page);

    const activePractice = (await page.locator('.practice-name').first().innerText().catch(() => '')).trim();

    phase = 'wizard-open';
    await page.locator('.po-btn-primary').first().click({ force: true });
    await page.locator('.cbw-dialog').waitFor({ state: 'visible', timeout: 15_000 });
    await page.waitForTimeout(1500);

    phase = 'continue-to-review';
    for (const [id, v] of Object.entries(BASE_GOOD)) {
      await page.locator(`input#${id}`).first().fill(v, { force: true }).catch(() => {});
    }
    await page.locator('.cbw-btn-continue').first().click({ force: true });
    await page.waitForTimeout(2500);
    const reachedReview = await page.locator('.cbw-step2').isVisible().catch(() => false);

    // discard
    await page.locator('.cbw-close-btn').first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(1000);
    capturing = false;

    out('='.repeat(78));
    out('PART 1 - API CALLS');
    out('='.repeat(78));
    out(`active practice: ${activePractice}`);
    out(`reached review step: ${reachedReview}\n`);

    for (const p of ['panel-load', 'wizard-open', 'continue-to-review']) {
      const sub = calls.filter((c) => c.phase === p);
      out(`\n---- phase: ${p}  (${sub.length} API call(s)) ----`);
      if (sub.length === 0) out('   (no API traffic - handled entirely client-side)');
      for (const c of sub) {
        out(`\n   ${c.method} ${c.url}   -> ${c.status}`);
        if (c.requestBody) out(`      request : ${c.requestBody}`);
        if (c.body) out(`      response: ${c.body.slice(0, 1200)}`);
      }
    }

    // Which responses carry the saved bank account?
    out('\n\n---- does the server return the saved bank account? ----');
    const hits = calls.filter((c) => c.body && SAVED_HINTS.some((h) => c.body.includes(h)));
    if (hits.length === 0) {
      out('   NO response contained any of: ' + SAVED_HINTS.join(', '));
    }
    for (const h of hits) {
      const found = SAVED_HINTS.filter((s) => h.body.includes(s));
      out(`\n   ${h.method} ${h.url} -> ${h.status}`);
      out(`      contains: ${found.join(', ')}`);
      out(`      response: ${h.body.slice(0, 2000)}`);
      // Is the account number masked in the payload, or full?
      const masked = /[*•]{3,}\d{4}/.test(h.body);
      const fullAcct = /"[^"]*account[^"]*"\s*:\s*"?\d{8,}/i.test(h.body);
      out(`      masked pattern present : ${masked}`);
      out(`      looks like FULL account: ${fullAcct}`);
    }

    // =====================================================================
    // PART 2 - validation matrix
    // =====================================================================
    out('\n\n' + '='.repeat(78));
    out('PART 2 - STEP 1 VALIDATION MATRIX');
    out('='.repeat(78));

    for (const c of CASES) {
      const values = { ...BASE_GOOD, ...c.patch };

      await openPanel(page);
      await page.locator('.po-btn-primary').first().click({ force: true });
      await page.locator('.cbw-dialog').waitFor({ state: 'visible', timeout: 15_000 });
      await page.waitForTimeout(600);

      for (const [id, v] of Object.entries(values)) {
        await page.locator(`input#${id}`).first().fill(v, { force: true }).catch(() => {});
      }
      await page.waitForTimeout(300);

      // what the field actually holds after any input masking
      const actual = {};
      for (const id of Object.keys(values)) {
        actual[id] = await page.locator(`input#${id}`).first().inputValue().catch(() => '?');
      }

      await page.locator('.cbw-btn-continue').first().click({ force: true });
      await page.waitForTimeout(1500);

      const onReview = await page.locator('.cbw-step2').isVisible().catch(() => false);
      const blocked = !onReview;
      const errors = await page.evaluate(() => {
        const d = document.querySelector('.cbw-dialog');
        if (!d) return [];
        return [
          ...new Set(
            Array.from(d.querySelectorAll('[class*="error"]'))
              .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
              .filter((t) => t && t.length < 200),
          ),
        ];
      });

      const ok = blocked === c.expectBlocked;
      results.push({ ...c, blocked, errors, actual, ok });

      out(`\n${c.id}  ${ok ? 'AS EXPECTED' : '*** UNEXPECTED ***'}  ${c.label}`);
      out(`     expected blocked: ${c.expectBlocked}   actually blocked: ${blocked}`);
      if (c.patch.routingNumber !== undefined) out(`     routing field held: "${actual.routingNumber}"`);
      if (c.patch.accountNumber !== undefined) out(`     account field held: "${actual.accountNumber}"`);
      if (c.patch.phone !== undefined) out(`     phone field held  : "${actual.phone}"`);
      if (c.patch.email !== undefined) out(`     email field held  : "${actual.email}"`);
      if (c.patch.legalBusinessName !== undefined) out(`     name field held   : "${actual.legalBusinessName}"`);
      out(`     errors: ${errors.length ? errors.join(' | ') : '(none)'}`);

      // always discard
      await page.locator('.cbw-close-btn').first().click({ force: true }).catch(() => {});
      await page.waitForTimeout(600);
      await page.keyboard.press('Escape').catch(() => {});
    }

    // ---- summary ----
    out('\n\n' + '='.repeat(78));
    out('VALIDATION SUMMARY');
    out('='.repeat(78));
    const unexpected = results.filter((r) => !r.ok);
    out(`cases run       : ${results.length}`);
    out(`behaved as spec : ${results.length - unexpected.length}`);
    out(`unexpected      : ${unexpected.length}`);
    for (const u of unexpected) {
      out(
        `   ${u.id} ${u.label} -> expected blocked=${u.expectBlocked}, got blocked=${u.blocked}`,
      );
    }

    fs.writeFileSync(
      path.join(OUT_DIR, 'bank-api-and-validation.json'),
      JSON.stringify({ host: BASE, takenAt: new Date().toISOString(), activePractice, calls, results }, null, 2),
    );
    out(`\nraw -> ${path.join(OUT_DIR, 'bank-api-and-validation.json')}`);
    out('NOTE: "Confirm & connect" was never clicked - nothing was saved.');
  } catch (e) {
    out(`\nERROR: ${e && e.message}`);
  } finally {
    fs.writeFileSync(path.join(OUT_DIR, 'bank-api-and-validation.txt'), log.join('\n'), 'utf8');
    await browser.close();
  }
})();

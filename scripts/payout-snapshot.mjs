/**
 * Read-only audit of the Payouts bank account configured for every practice.
 *
 * Settings -> Payments (RCM) -> Payouts shows the payout destination for the
 * ACTIVE practice only, so this walks the global practice selector and records
 * each one. Use it before any change to the payout destination to know which
 * practices currently differ.
 *
 * IMPORTANT: the UI only ever exposes MASKED values (e.g. ************1113).
 * This snapshot is an audit record, NOT a backup - a full account number cannot
 * be recovered from a mask, so an overwrite is not reversible from this output.
 *
 * SAFETY: navigates and switches practices. Opens no wizard, saves nothing.
 *
 * Run (dev):  $env:SDP_BASE_URL="https://devsdp.sikkasoft.com"; node scripts/payout-snapshot.mjs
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

const rows = [];
const log = [];
const out = (...a) => {
  const l = a.join(' ');
  console.log(l);
  log.push(l);
};

async function gotoSettings(page) {
  await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor({ timeout: 30_000 });
}

/**
 * Open the Payments (RCM) category and wait for it to settle.
 *
 * Reading the provider list straight after it first paints returns the PREVIOUS
 * practice's data - the cards render from a cached response and are replaced a
 * moment later. Poll for the Payouts block (up to 25s) and settle before
 * reading, otherwise a practice can be mis-reported as having a different
 * default provider than it really has.
 */
async function openPaymentsRcm(page) {
  await page
    .locator('button.settings-nav-button', { hasText: 'Payments (RCM)' })
    .filter({ visible: true })
    .first()
    .click({ force: true });
  await page.locator('.prc-provider-card').first().waitFor({ state: 'visible', timeout: 30_000 });

  for (let i = 0; i < 50; i += 1) {
    if (await page.locator('.prc-section-block--payouts').isVisible().catch(() => false)) break;
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(1_000);
}

async function readPayout(page) {
  return await page.evaluate(() => {
    const card = document.querySelector('.po-destination-card');
    const defaultProvider = document
      .querySelector('.prc-provider-card--default .prc-provider-name')
      ?.textContent?.trim();
    if (!card) return { defaultProvider, present: false, fields: {} };
    const fields = {};
    card.querySelectorAll('.po-bank-field').forEach((f) => {
      const k = f.querySelector('.po-bank-field-label')?.textContent?.trim();
      const v = f.querySelector('.po-bank-field-value')?.textContent?.trim();
      if (k) fields[k] = v || '';
    });
    return { defaultProvider, present: true, fields };
  });
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(60_000);

  try {
    out(`host: ${BASE}`);
    out(`taken: ${new Date().toISOString()}\n`);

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

    await gotoSettings(page);

    // Enumerate the practices on the account.
    await page.locator('.practice-selector-trigger').first().click({ force: true });
    await page.waitForTimeout(1000);
    const practices = (
      await page
        .locator('.practice-selector')
        .first()
        .locator('.practice-dropdown .practice-dropdown-item .practice-name')
        .allInnerTexts()
    ).map((s) => s.trim());
    await page.keyboard.press('Escape').catch(() => {});
    out(`practices found: ${practices.length}`);
    practices.forEach((p) => out(`  - ${p}`));

    for (const name of practices) {
      // Reload Settings first, then switch, then open the panel - switching
      // while the panel is mounted leaves stale provider data behind.
      await gotoSettings(page);
      await page.locator('.practice-selector-trigger').first().click({ force: true });
      await page.waitForTimeout(900);
      // Match the FULL label exactly. A leading-token match is ambiguous:
      // "1" also matches "4-1", and "3" also matches "amazing dental - 3".
      await page
        .locator('.practice-dropdown .practice-dropdown-item')
        .filter({
          has: page.locator('.practice-name', {
            hasText: new RegExp(`^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`),
          }),
        })
        .first()
        .click({ force: true })
        .catch(() => {});
      await page.waitForTimeout(3000);

      await openPaymentsRcm(page);
      const active = (await page.locator('.practice-name').first().innerText().catch(() => '')).trim();
      const data = await readPayout(page);

      // Guard against a mis-selected practice silently poisoning the audit.
      const onTarget = active === name;
      rows.push({ practice: name, active, onTarget, ...data });
      out(`\n[${name}]`);
      out(`   active header  : ${active}${onTarget ? '' : '   *** MISMATCH - row not trustworthy ***'}`);
      out(`   default provider: ${data.defaultProvider || '(none)'}`);
      out(`   payouts section : ${data.present ? 'present' : 'ABSENT'}`);
      Object.entries(data.fields).forEach(([k, v]) => out(`   ${k.padEnd(16)}: ${v}`));
    }

    // Which practices share an account number?
    out('\n================ summary ================');
    const byAccount = {};
    for (const r of rows) {
      const acct = r.fields['Account number'] || '(none)';
      (byAccount[acct] = byAccount[acct] || []).push(r.practice);
    }
    for (const [acct, list] of Object.entries(byAccount)) {
      out(`${acct}  <- ${list.length} practice(s): ${list.join(' | ')}`);
    }
    out(
      `\ndistinct account numbers: ${Object.keys(byAccount).length} across ${rows.length} practices`,
    );

    const jsonPath = path.join(OUT_DIR, 'payout-snapshot.json');
    fs.writeFileSync(jsonPath, JSON.stringify({ host: BASE, takenAt: new Date().toISOString(), rows }, null, 2));
    out(`\nsnapshot -> ${jsonPath}`);
  } catch (e) {
    out(`\nERROR: ${e && e.message}`);
  } finally {
    fs.writeFileSync(path.join(OUT_DIR, 'payout-snapshot.txt'), log.join('\n'), 'utf8');
    await browser.close();
  }
})();

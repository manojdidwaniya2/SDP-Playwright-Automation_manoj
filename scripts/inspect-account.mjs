/**
 * Read-only: log in with a given account and report what it can see -
 * the practices in the selector, the office id, and the identity the API
 * returns. Used to decide whether an account is useful for tenant-isolation
 * testing (it must own FEWER practices than the primary account).
 *
 * SAFETY: dev only. Navigates and reads. No writes.
 *
 * Env: SEC_USER / SEC_PASS override the creds under test (default to the
 * values in config/.env). SDP_BASE_URL defaults to devsdp.
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });
const BASE = (process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
if (!/devsdp\./i.test(BASE)) { console.error('dev only'); process.exit(2); }

const USER = process.env.SEC_USER || process.env.SDP_USERNAME || '';
const PASS = process.env.SEC_PASS || process.env.SDP_PASSWORD || '';

const log = [];
const out = (...a) => { const l = a.join(' '); console.log(l); log.push(l); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90_000);

  const apiBodies = [];
  page.on('response', async (res) => {
    const u = res.url();
    if (!/\/api\//i.test(u)) return;
    if (/authorized-practices|rbac|me\/|users\//i.test(u)) {
      try { apiBodies.push({ url: u.replace(BASE, ''), body: (await res.text()).slice(0, 2500) }); } catch {}
    }
  });

  try {
    out(`host : ${BASE}`);
    out(`user : ${USER}`);
    await page.goto(`${BASE}/login`, { waitUntil: 'commit', timeout: 60_000 });
    await page.locator('input[placeholder="Username"]').waitFor({ timeout: 90_000 });
    await page.fill('input[placeholder="Username"]', USER);
    await page.fill('input[placeholder="Password"]', PASS);
    await page.locator('button.login-btn').click();

    let t = 0;
    let loggedIn = false;
    while (t < 5) {
      t += 1;
      await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15_000 }).catch(() => {});
      if (!page.url().includes('/login')) { loggedIn = true; break; }
      // surface any error message
      const err = await page.locator('[class*="error"],[role="alert"]').first().innerText().catch(() => '');
      if (err) out(`   login error shown: ${err.replace(/\s+/g, ' ').trim().slice(0, 120)}`);
      await page.locator('button.login-btn').click().catch(() => {});
    }
    out(`login succeeded: ${loggedIn}   url=${page.url().replace(BASE, '')}`);
    if (!loggedIn) throw new Error('could not log in with the supplied credentials');

    await page.keyboard.press('Escape').catch(() => {});
    await page.goto(`${BASE}/settings`, { waitUntil: 'commit', timeout: 60_000 });
    await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor({ timeout: 90_000 }).catch(() => {});
    await page.waitForTimeout(2500);

    // practices in the header selector
    await page.locator('.practice-selector-trigger').first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(1000);
    const practices = (
      await page
        .locator('.practice-selector .practice-dropdown .practice-dropdown-item .practice-name')
        .allInnerTexts()
        .catch(() => [])
    ).map((s) => s.trim());
    await page.keyboard.press('Escape').catch(() => {});

    out(`\npractices visible to this account: ${practices.length}`);
    practices.forEach((p) => out(`   - ${p}`));

    // identity from sessionStorage
    const ident = await page.evaluate(() => {
      const pick = (s) => { try { return JSON.parse(sessionStorage.getItem(s) || '{}'); } catch { return {}; } };
      const a = pick('authData'); const sd = pick('sessionData');
      const flat = {};
      for (const o of [a, sd]) for (const [k, v] of Object.entries(o || {})) {
        if (/user|email|office|master|cust|role|type|name|id/i.test(k) && typeof v !== 'object') flat[k] = v;
      }
      return flat;
    });
    out(`\nidentity fields in sessionStorage:`);
    Object.entries(ident).forEach(([k, v]) => out(`   ${k} = ${String(v).slice(0, 80)}`));

    out(`\nrelevant API responses:`);
    for (const b of apiBodies) {
      out(`   ${b.url}`);
      out(`      ${b.body.replace(/\s+/g, ' ').slice(0, 400)}`);
    }
  } catch (e) {
    out(`\nERROR: ${e && e.message}`);
  } finally {
    fs.writeFileSync(path.resolve(process.cwd(), 'reports', 'inspect-account.txt'), log.join('\n'), 'utf8');
    await browser.close();
  }
})();

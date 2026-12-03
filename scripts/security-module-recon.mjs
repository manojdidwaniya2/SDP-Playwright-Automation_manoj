/**
 * Read-only recon: open a module page as the primary account, record every
 * API call that carries a practice/patient/form id, and print it so the
 * security probe scripts for that module can target real, confirmed
 * endpoints and real parameter names instead of guesses.
 *
 *   node scripts/security-module-recon.mjs <route> [route2] ...
 *   node scripts/security-module-recon.mjs /payments /inbox /intake-form-controller
 *
 * SAFETY: navigation only, no form submission, no writes. Target must be
 * devsdp.sikkasoft.com (same rule as the existing security scripts).
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });
const BASE = (process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
if (!/devsdp\./i.test(BASE)) { console.error('dev only - set SDP_BASE_URL to devsdp.sikkasoft.com'); process.exit(2); }
const USER = process.env.SDP_USERNAME || '';
const PASS = process.env.SDP_PASSWORD || '';
const routes = process.argv.slice(2);
if (!routes.length) { console.error('usage: node scripts/security-module-recon.mjs /route1 [/route2 ...]'); process.exit(2); }

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  page.setDefaultNavigationTimeout(90_000);
  const calls = [];
  page.on('request', (req) => {
    const u = req.url();
    if (/\/api\//i.test(u)) {
      calls.push({ route: '', method: req.method(), url: u.replace(BASE, ''), postData: req.postData()?.slice(0, 300) });
    }
  });

  await page.goto(`${BASE}/login`, { waitUntil: 'commit', timeout: 60_000 });
  await page.locator('input[placeholder="Username"]').waitFor({ timeout: 90_000 });
  await page.fill('input[placeholder="Username"]', USER);
  await page.fill('input[placeholder="Password"]', PASS);
  await page.locator('button.login-btn').click();
  let t = 0;
  while (t < 5 && page.url().includes('/login')) {
    t += 1;
    await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15_000 }).catch(() => {});
    if (page.url().includes('/login')) await page.locator('button.login-btn').click().catch(() => {});
  }
  await page.keyboard.press('Escape').catch(() => {});
  console.log('logged in:', !page.url().includes('/login'));

  for (const route of routes) {
    calls.length = 0;
    await page.goto(`${BASE}${route}`, { waitUntil: 'commit', timeout: 60_000 }).catch((e) => console.log('nav error', route, e.message.split('\n')[0]));
    await page.waitForTimeout(4000);
    console.log(`\n--- ${route} : ${calls.length} api call(s) ---`);
    for (const c of calls) {
      console.log(`  ${c.method}  ${c.url}${c.postData ? '  BODY=' + c.postData.replace(/\s+/g, ' ') : ''}`);
    }
  }
  fs.mkdirSync(path.resolve(process.cwd(), 'reports'), { recursive: true });
  await browser.close();
})();

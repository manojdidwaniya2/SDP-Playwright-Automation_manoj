/**
 * Read-only recon: walk the sidebar pages reachable by the Location Manager
 * account and record every GET API call that returns practice-scoped data
 * (contains practice_id/cust_id in the URL). Used to pick a second,
 * higher-value endpoint for the IDOR cross-check, since this account's UI
 * never calls Brex/GetVendorDetails.
 *
 * SAFETY: dev only, navigation only, no form submission, no writes.
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });
const BASE = (process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
if (!/devsdp\./i.test(BASE)) { console.error('dev only'); process.exit(2); }
const USER = process.env.SEC_USER || '';
const PASS = process.env.SEC_PASS || '';
const log = [];
const out = (...a) => { const l = a.join(' '); console.log(l); log.push(l); };

const ROUTES = [
  '/ai-cockpit', '/settings', '/morning-report', '/scheduling', '/patients',
  '/treatment', '/claims', '/payments', '/inbox', '/insurance-verification',
  '/fee-optimization', '/reputation', '/roi-report', '/voice-agent',
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90_000);

  const calls = [];
  page.on('response', (res) => {
    const u = res.url();
    if (/\/api\//i.test(u) && /practice_id|cust_id|practiceid|practiceId/i.test(u)) {
      calls.push({ route: page.url().replace(BASE, ''), url: u.replace(BASE, ''), status: res.status() });
    }
  });

  try {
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
    out(`logged in: ${!page.url().includes('/login')}  url=${page.url().replace(BASE, '')}`);
    await page.keyboard.press('Escape').catch(() => {});

    for (const route of ROUTES) {
      calls.length = 0;
      const before = calls.length;
      await page.goto(`${BASE}${route}`, { waitUntil: 'commit', timeout: 60_000 }).catch((e) => out(`   nav error ${route}: ${e.message.split('\n')[0]}`));
      await page.waitForTimeout(3500);
      const got = calls.filter((c) => c.route.startsWith(route) || true);
      out(`\n--- ${route} (${page.url().replace(BASE, '')}) : ${got.length} practice-scoped call(s) ---`);
      for (const c of got) out(`   ${c.status}  ${c.url}`);
    }
  } catch (e) {
    out(`ERROR: ${e && e.message}`);
  } finally {
    fs.writeFileSync(path.resolve(process.cwd(), 'reports', 'lm-api-map.txt'), log.join('\n'), 'utf8');
    await browser.close();
  }
})();

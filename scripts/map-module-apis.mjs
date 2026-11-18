/**
 * Read-only recon: log in once, visit every module page reachable from the
 * Manual Drive sidebar, and record the distinct /api/v1 paths each module
 * calls. Output feeds the "Module" column of the API Team Tasks sheet, so an
 * API route in the sheet can be attributed to a real SDP module instead of a
 * guess.
 *
 * SAFETY: navigation only. No form submission, no clicks, no writes.
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });

const BASE = (process.env.SDP_BASE_URL || 'https://sdp.sikkasoft.com').replace(/\/$/, '');
const USER = process.env.SDP_USERNAME || '';
const PASS = process.env.SDP_PASSWORD || '';
if (!USER || !PASS) {
  console.error('SDP_USERNAME / SDP_PASSWORD missing from config/.env');
  process.exit(2);
}

/** Module display name -> SPA route (names as shown in the live sidebar). */
const MODULES = [
  ['AI Cockpit (Live Atlas)', '/ai-cockpit'],
  ['Morning Huddle', '/morning-report'],
  ['Smart Scheduling', '/scheduling'],
  ['Patients Now', '/patients'],
  ['Treatment Plans', '/treatment'],
  ['AI Clinical Scribe', '/ai-clinical-scribe'],
  ['Insurance Verification', '/insurance'],
  ['Claims', '/claims'],
  ['Payments (RCM)', '/payments'],
  ['Fee Optimization', '/fee-optimization'],
  ['Voice Agent', '/voice-agent'],
  ['Inbox', '/inbox'],
  ['Patient Intake', '/intake-form-controller'],
  ['Reputation Management', '/reputation-management'],
  ['Agent Management', '/agent-management'],
  ['Growth Console', '/growth-console'],
  ['ROI Report', '/roi-report'],
  ['Website Builder', '/website-builder'],
  ['Settings', '/settings'],
];

/** Collapse ids/guids/dates in a path so routes group together. */
const normalise = (pathname) =>
  pathname
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/{id}')
    .replace(/\/\d[\w.-]*\d(?=\/|$)/g, '/{id}');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90_000);

  let bucket = new Set();
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (/^\/api\/v1\//.test(u.pathname)) bucket.add(`${req.method()} ${normalise(u.pathname)}`);
  });

  const result = {};
  try {
    await page.goto(`${BASE}/login`, { waitUntil: 'commit' });
    await page.locator('input[placeholder="Username"]').waitFor({ timeout: 90_000 });
    await page.fill('input[placeholder="Username"]', USER);
    await page.fill('input[placeholder="Password"]', PASS);
    await page.locator('button.login-btn').click();
    await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 60_000 });
    console.log(`logged in -> ${page.url().replace(BASE, '')}`);

    for (const [name, route] of MODULES) {
      bucket = new Set();
      await page
        .goto(`${BASE}${route}`, { waitUntil: 'commit' })
        .catch((e) => console.log(`  nav error ${route}: ${e.message.split('\n')[0]}`));
      await page.waitForTimeout(6000);
      result[name] = { route, calls: [...bucket].sort() };
      console.log(`${name} (${route}): ${result[name].calls.length} calls`);
    }
  } catch (e) {
    console.error(`ERROR: ${e && e.message}`);
  } finally {
    const outFile = path.resolve(process.cwd(), 'reports', 'module-api-map.json');
    fs.writeFileSync(outFile, JSON.stringify(result, null, 2), 'utf8');
    console.log(`\nwrote ${outFile}`);
    await browser.close();
  }
})();

// One-off READ-ONLY survey: for every post-login page, list visible tabs/toggles
// and record the API responses the page makes on load. Output is JSON on stdout.
// Used to build the tab map and API expectations for the smoke suite.
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', 'config', '.env') });

const BASE = (process.env.SDP_BASE_URL || 'https://sdp.sikkasoft.com').replace(/\/$/, '');
const ROUTES = [
  '/ai-cockpit', '/morning-report', '/scheduling', '/patients', '/treatment',
  '/ai-clinical-scribe', '/insurance', '/claims', '/payments', '/fee-optimization',
  '/voice-agent', '/inbox', '/intake-form-controller', '/reputation-management',
  '/agent-management', '/growth-console', '/roi-report', '/website-builder', '/settings',
];
const API_RE = /(sdp\.sikkasoft\.com\/api|api\.sikkasoft\.com|ds\.sikkasoft\.com)/;

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();

let cur = '';
const api = {};
page.on('response', (r) => {
  const u = r.url();
  if (!API_RE.test(u)) return;
  const key = `${r.request().method()} ${u.replace(/\?.*$/, '').replace('https://', '')}`;
  (api[cur] ||= {})[key] = r.status();
});

await page.goto(`${BASE}/login`);
await page.getByRole('textbox', { name: 'Username' }).fill(process.env.SDP_USERNAME);
await page.getByRole('textbox', { name: 'Password' }).fill(process.env.SDP_PASSWORD);
await page.getByRole('button', { name: 'Sign In' }).click();
await page.waitForTimeout(4000);
await page.evaluate(() => {
  for (const b of document.querySelectorAll('[role=dialog] button')) {
    if (/AI Cockpit|Close|×|Got it/i.test(b.textContent || '')) b.click();
  }
});

const out = {};
for (const r of ROUTES) {
  cur = r;
  await page.goto(BASE + r);
  await page.waitForTimeout(3500);
  out[r] = await page.evaluate(() => {
    const vis = (e) => e.offsetParent !== null;
    const tabs = [...document.querySelectorAll('[role=tab]')].filter(vis).map((e) => e.textContent.trim());
    const toggles = [...document.querySelectorAll('button')]
      .filter(vis)
      .filter((b) => /tab|toggle|segment|switch|pill/i.test(String(b.className || '')))
      .map((b) => b.textContent.trim())
      .filter(Boolean)
      .slice(0, 14);
    return { tabs, toggles };
  });
}

const apiSummary = {};
for (const [route, calls] of Object.entries(api)) {
  apiSummary[route] = { total: Object.keys(calls).length, bad: Object.entries(calls).filter(([, s]) => s >= 400) };
}
console.log(JSON.stringify({ base: BASE, pages: out, apiSummary }, null, 2));
await browser.close();

/**
 * Read-only: capture the exact headers the app attaches to its own POST
 * calls, to find out whether page.evaluate(fetch(...)) for POST is signed
 * the same way GET is (security-verify.mjs confirmed GET works; POST was
 * untested there and returned 403 HMAC_MISSING_HEADERS when tried for the
 * module probes).
 *
 * SAFETY: dev only, navigation only, no form submission, no writes.
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });
const BASE = (process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
const USER = process.env.SDP_USERNAME || '';
const PASS = process.env.SDP_PASSWORD || '';
const log = [];
const out = (...a) => { const l = a.join(' '); console.log(l); log.push(l); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  page.setDefaultNavigationTimeout(90_000);
  const captured = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && /\/api\/v1\/dejavoo\/PaymentTypesDetails|\/api\/v1\/AccountReceivables/i.test(req.url())) {
      captured.push({ url: req.url().replace(BASE, ''), headers: req.headers(), body: req.postData() });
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
  await page.goto(`${BASE}/payments`, { waitUntil: 'commit', timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(4000);

  out(`captured ${captured.length} POST request(s)\n`);
  for (const c of captured) {
    out(`POST ${c.url}`);
    out(`  body: ${c.body}`);
    for (const [k, v] of Object.entries(c.headers)) {
      const masked = /auth|token|sign|hmac|hash|key/i.test(k) ? `${String(v).slice(0, 12)}…(len ${String(v).length})` : v;
      out(`   ${k}: ${masked}`);
    }
    out('');
  }
  // Check whether window.fetch has been monkey-patched (would explain why
  // our page.evaluate(fetch(...)) for GET worked but POST didn't - maybe
  // only XHR is patched, or the signer needs something fetch() alone omits).
  const fetchSrc = await page.evaluate(() => String(window.fetch).slice(0, 200));
  out(`window.fetch.toString() (first 200 chars): ${fetchSrc}`);

  fs.writeFileSync(path.resolve(process.cwd(), 'reports', 'inspect-signing-post.txt'), log.join('\n'), 'utf8');
  await browser.close();
})();

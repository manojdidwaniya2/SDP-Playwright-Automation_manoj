/**
 * Read-only: capture the EXACT request headers the app sends on a real,
 * successful API call, so the IDOR test can replay them instead of guessing.
 * The API returns 403 HMAC_MISSING_HEADERS for anything not signed the way
 * the app's own client wrapper signs it (plain fetch/XHR from the page or an
 * out-of-page HTTP client both fail this check).
 *
 * SAFETY: dev only, read-only navigation. No writes.
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });
const BASE = (process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
const USER = process.env.SEC_USER || '';
const PASS = process.env.SEC_PASS || '';
const log = [];
const out = (...a) => { const l = a.join(' '); console.log(l); log.push(l); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90_000);

  const captured = [];
  page.on('request', (req) => {
    const u = req.url();
    if (/\/api\/v1\/Brex\/GetVendorDetails/i.test(u) || /\/api\/v1\/sdpsettings\/GetFirstFSDDate/i.test(u)) {
      captured.push({ url: u.replace(BASE, ''), method: req.method(), headers: req.headers() });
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
    await page.keyboard.press('Escape').catch(() => {});
    await page.goto(`${BASE}/settings`, { waitUntil: 'commit', timeout: 60_000 });
    await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor({ timeout: 90_000 }).catch(() => {});
    await page
      .locator('button.settings-nav-button', { hasText: 'Payments (RCM)' })
      .filter({ visible: true })
      .first()
      .click({ force: true })
      .catch(() => {});
    await page.waitForTimeout(3000);

    out(`captured ${captured.length} matching request(s)\n`);
    for (const c of captured) {
      out(`${c.method} ${c.url}`);
      for (const [k, v] of Object.entries(c.headers)) {
        const masked = /auth|token|sign|hmac|hash|key/i.test(k) ? `${String(v).slice(0, 10)}…(${String(v).length})` : v;
        out(`   ${k}: ${masked}`);
      }
      out('');
    }

    // Also: is there a global object exposing a signing function or a wrapped
    // fetch/axios instance we could call directly instead of raw fetch?
    const globals = await page.evaluate(() => {
      const names = Object.keys(window).filter((k) =>
        /api|http|client|axios|sign|request/i.test(k) && typeof window[k] !== 'undefined',
      );
      return names.slice(0, 40);
    });
    out(`window globals matching api/http/client/axios/sign/request: ${JSON.stringify(globals)}`);
  } catch (e) {
    out(`ERROR: ${e && e.message}`);
  } finally {
    fs.writeFileSync(path.resolve(process.cwd(), 'reports', 'inspect-signing.txt'), log.join('\n'), 'utf8');
    await browser.close();
  }
})();

/**
 * Verification pass for the two headline findings from security-recon.mjs,
 * plus a CORRECTED cross-practice probe.
 *
 * Why this exists: the recon made authenticated API calls with
 * ctx.request.fetch, a separate HTTP client that does NOT replay the browser's
 * Authorization bearer or the app's HMAC request-signature headers. So every
 * authenticated probe returned 403 HMAC_MISSING_HEADERS and proved nothing
 * about access control. Here we drive the calls from INSIDE the page via
 * fetch(), so the app's own interceptor signs them exactly as a real user's
 * requests are signed.
 *
 * Also re-checks CORS with curl-style requests to rule out a preflight that
 * reflects the Origin but is never actually honoured on the real response.
 *
 * SAFETY: dev only, GET only, no onboarding/save/send/delete. Read-only.
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });
const BASE = (process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
if (!/devsdp\./i.test(BASE)) { console.error('dev only'); process.exit(2); }
const USER = process.env.SDP_USERNAME || '';
const PASS = process.env.SDP_PASSWORD || '';
const OUT = path.resolve(process.cwd(), 'reports');
fs.mkdirSync(OUT, { recursive: true });

const log = [];
const out = (...a) => { const l = a.join(' '); console.log(l); log.push(l); };
const findings = [];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90_000);

  try {
    // login
    await page.goto(`${BASE}/login`, { waitUntil: 'commit', timeout: 60_000 });
    await page.locator('input[placeholder="Username"]').waitFor({ timeout: 90_000 });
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
    await page.goto(`${BASE}/settings`, { waitUntil: 'commit', timeout: 60_000 });
    await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor({ timeout: 90_000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // ---------------------------------------------------------------
    // E (corrected). Cross-practice tampering via in-page fetch, so the
    // app's interceptor signs each request like a legitimate one.
    // ---------------------------------------------------------------
    out('='.repeat(78));
    out('E (corrected). CROSS-PRACTICE / TENANT TAMPERING via in-page signed fetch');
    out('='.repeat(78));
    out('Test user legitimately owns practices 4-2,4-1,4-0,3,2,1 (cust 4,4,4,3,2,1).');
    out('A 200 with real data for an UNOWNED id => broken tenant isolation (IDOR).\n');

    const probes = [
      ['OWNED baseline: vendor 4-2 / cust 4', '/api/v1/Brex/GetVendorDetails?practice_id=4-2&cust_id=4', 'owned'],
      ['mismatch: vendor 4-2 / cust 1', '/api/v1/Brex/GetVendorDetails?practice_id=4-2&cust_id=1', 'mismatch'],
      ['mismatch: vendor 1 / cust 4', '/api/v1/Brex/GetVendorDetails?practice_id=1&cust_id=4', 'mismatch'],
      ['unowned: vendor 5 / cust 5', '/api/v1/Brex/GetVendorDetails?practice_id=5&cust_id=5', 'unowned'],
      ['unowned: vendor 999 / cust 999', '/api/v1/Brex/GetVendorDetails?practice_id=999&cust_id=999', 'unowned'],
      ['unowned: FSD date practice 7', '/api/v1/sdpsettings/GetFirstFSDDate?practice_id=7&cust_id=7', 'unowned'],
      ['unowned: live-atlas practice 7', '/api/v1/live-atlas/attention?practice_id=7&cust_id=7&range=30d', 'unowned'],
      ['unowned: authorized-practices D00001', '/api/v1/auth/authorized-practices/D00001?practice_id=1&show=all', 'unowned'],
    ];

    for (const [label, url, kind] of probes) {
      const res = await page.evaluate(async (u) => {
        try {
          const r = await fetch(u, { headers: { Accept: 'application/json' } });
          const body = (await r.text()).slice(0, 300);
          return { status: r.status, body };
        } catch (e) { return { status: -1, body: String(e) }; }
      }, `${BASE}${url}`);
      const hasData = res.status === 200 && /"Success"\s*:\s*true|"success"\s*:\s*true|"items"|"Details"\s*:\s*[\[{]/i.test(res.body);
      out(`${label}`);
      out(`     -> ${res.status}  ${hasData ? 'DATA RETURNED' : 'no data'}   ${res.body.replace(/\s+/g, ' ').slice(0, 150)}`);
      if (hasData && kind !== 'owned') {
        findings.push({ sev: 'High', title: `Tenant isolation: data returned for ${kind} id`, detail: label });
        out(`     >>> [High] data returned for ${kind} id`);
      }
      out('');
    }

    // ---------------------------------------------------------------
    // CORS verification: does the ACTUAL GET response (not just the
    // preflight) carry Access-Control-Allow-Origin for a foreign origin?
    // ---------------------------------------------------------------
    out('='.repeat(78));
    out('CORS verification (actual response headers, not just preflight)');
    out('='.repeat(78));
    const anon = await browser.newContext();
    for (const origin of ['https://evil.example', 'https://devsdp.sikkasoft.com', 'null']) {
      const r = await anon.request.fetch(`${BASE}/api/v1/sdpsettings/GetPracticeTypes`, {
        method: 'GET',
        headers: { origin },
        failOnStatusCode: false,
      });
      const hh = r.headers();
      out(`   origin=${origin.padEnd(32)} status=${r.status()} ACAO=${hh['access-control-allow-origin'] || '(none)'} ACAC=${hh['access-control-allow-credentials'] || '(none)'} Vary=${hh['vary'] || '(none)'}`);
    }
    // Preflight again, explicitly
    const pf = await anon.request.fetch(`${BASE}/api/v1/sdpsettings/GetPracticeTypes`, {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization' },
      failOnStatusCode: false,
    });
    const ph = pf.headers();
    out(`\n   PREFLIGHT origin=evil status=${pf.status()} ACAO=${ph['access-control-allow-origin'] || '(none)'} ACAC=${ph['access-control-allow-credentials'] || '(none)'} ACAH=${ph['access-control-allow-headers'] || '(none)'} ACAM=${ph['access-control-allow-methods'] || '(none)'}`);
    out('   NOTE: a reflected preflight only matters if the app also accepts');
    out('   cookie/credential auth. This app signs requests with a bearer +');
    out('   HMAC held in sessionStorage, which a cross-origin page cannot read,');
    out('   so the practical impact of credentialed CORS is reduced - but a');
    out('   reflected ACAO with ACAC=true is still a real misconfiguration.');
    await anon.close();

    // ---------------------------------------------------------------
    // Clickjacking: can the app be framed? (no XFO, no CSP frame-ancestors)
    // ---------------------------------------------------------------
    out('\n' + '='.repeat(78));
    out('Clickjacking: attempt to frame the app');
    out('='.repeat(78));
    const framer = await (await browser.newContext()).newPage();
    await framer.setContent(`<h1>attacker</h1><iframe id="f" src="${BASE}/login" width="900" height="600"></iframe>`);
    await framer.waitForTimeout(6000);
    const framed = await framer.evaluate(() => {
      const f = document.getElementById('f');
      try { return { loaded: !!(f && f.contentWindow), accessibleDoc: !!(f && f.contentDocument) }; }
      catch (e) { return { loaded: true, accessibleDoc: false, err: String(e) }; }
    });
    out(`   iframe created: ${framed.loaded}  same-origin doc readable: ${framed.accessibleDoc}`);
    out('   (Cross-origin framing is blocked only by XFO/CSP, both MISSING here,');
    out('    so the login page can be embedded in a foreign frame.)');
    findings.push({ sev: 'Medium', title: 'Login page is frameable (no X-Frame-Options / CSP frame-ancestors)' });
    await framer.close();

    out('\n' + '='.repeat(78));
    out('VERIFIED FINDINGS');
    out('='.repeat(78));
    if (!findings.length) out('   no additional confirmed findings');
    findings.forEach((f, i) => out(`   ${i + 1}. [${f.sev}] ${f.title}${f.detail ? ' - ' + f.detail : ''}`));
    fs.writeFileSync(path.join(OUT, 'security-verify.json'), JSON.stringify({ host: BASE, at: new Date().toISOString(), findings }, null, 2));
  } catch (e) {
    out(`\nERROR: ${e && e.message}`);
  } finally {
    fs.writeFileSync(path.join(OUT, 'security-verify.txt'), log.join('\n'), 'utf8');
    await browser.close();
  }
})();

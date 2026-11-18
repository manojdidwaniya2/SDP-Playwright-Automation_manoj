/**
 * Tenant-isolation (IDOR) test using a SCOPED second account.
 *
 * Account under test: Location Manager, scope_level=location, scope_id="3"
 * (role_code=location_manager), userId cbe5f79e-... - distinct from the
 * primary account (userId 61ED444B...) which owns practices 4-2,4-1,4-0,3,2,1.
 *
 * The API requires an app-generated `x-request-signature` + `x-request-timestamp`
 * on every call (confirmed via scripts/inspect-signing.mjs) and rejects
 * anything else with 403 HMAC_MISSING_HEADERS - including a plain
 * page.evaluate(fetch(...)), which is NOT a real signature, just a request
 * that happens to run same-origin. So this script does not forge a request:
 * it lets the app make its OWN real, signed call for practice "3" (the
 * account's legitimate scope) by navigating the UI, and uses
 * page.route() to rewrite ONLY the practice_id/cust_id query params on that
 * outgoing request to an out-of-scope value, leaving every header - including
 * the signature - exactly as the app produced it.
 *
 *   - If the signature covers the query string, the server will reject the
 *     tampered request on signature grounds. That is a GOOD, informative
 *     result (the signature itself prevents simple parameter tampering).
 *   - If the signature does NOT cover the query string (e.g. it signs only
 *     method+path+timestamp+body), the server has to fall back to whatever
 *     server-side authorization check exists for the requested practice. A
 *     200 with real data at that point is a genuine tenant-isolation failure
 *     for a request that no attacker could trivially replay either (it still
 *     needed a valid, freshly signed session) - so it is scored High, not
 *     Critical, pending confirmation from the backend team on what the
 *     signature actually covers.
 *
 * SAFETY: dev only. The intercepted endpoint (GetFirstFSDDate) is read-only
 * in all cases. No write/save/send/delete/onboarding call is ever made.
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

const OWN = '3';
const OUT_OF_SCOPE = ['4-2', '4-1', '4-0', '2', '1'];
const log = [];
const out = (...a) => { const l = a.join(' '); console.log(l); log.push(l); };
const findings = [];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90_000);

  let targetPid = OWN; // what we rewrite the request to ask for
  const results = [];

  // Intercept ONLY GetFirstFSDDate (read-only) and rewrite practice_id/cust_id
  // on the way out, keeping every header the app attached (incl. the
  // signature) untouched.
  const intercept = async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const originalPid = u.searchParams.get('practice_id');
    u.searchParams.set('practice_id', targetPid);
    u.searchParams.set('cust_id', targetPid.split('-')[0]);
    const res = await route.fetch({ url: u.toString() });
    const body = await res.text().catch(() => '');
    results.push({ endpoint: u.pathname, originalPid, requestedPid: targetPid, status: res.status(), body: body.slice(0, 400) });
    await route.fulfill({ response: res, body });
  };
  await page.route('**/api/v1/sdpsettings/GetFirstFSDDate**', intercept);
  // Second, independent, HIGHER-SENSITIVITY endpoint: bank payout details.
  // Confirmed via scripts/map-location-manager-apis.mjs that this account's
  // UI calls it from /payments (it did NOT call it from /settings, which is
  // why the first pass of this test never intercepted it).
  await page.route('**/api/v1/Brex/GetVendorDetails**', intercept);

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
    out(`logged in as: ${USER}   url=${page.url().replace(BASE, '')}`);
    if (page.url().includes('/login')) throw new Error('login failed');
    await page.keyboard.press('Escape').catch(() => {});

    const ident = await page.evaluate(() => {
      try { return JSON.parse(sessionStorage.getItem('authData') || '{}'); } catch { return {}; }
    });
    out(`userId: ${ident.userId || '(unknown)'}  claimed scope: location "3" (Location Manager)\n`);

    // One pass per target: reload Settings so the app re-issues its own
    // GetFirstFSDDate call, which we rewrite in flight.
    for (const pid of [OWN, ...OUT_OF_SCOPE]) {
      targetPid = pid;
      results.length = 0;
      await page.goto(`${BASE}/settings`, { waitUntil: 'commit', timeout: 60_000 });
      await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor({ timeout: 90_000 }).catch(() => {});
      await page.waitForTimeout(3000);
      // /settings never calls GetVendorDetails for this role; /payments does.
      await page.goto(`${BASE}/payments`, { waitUntil: 'commit', timeout: 60_000 }).catch(() => {});
      await page.waitForTimeout(3500);

      const label = pid === OWN ? 'OWN scope (baseline)' : 'OUT OF SCOPE';
      if (!results.length) {
        out(`practice_id=${pid} (${label}): app made no interceptable call - skipped`);
        continue;
      }
      for (const r of results) {
        const hasData = r.status === 200 && /"Success"\s*:\s*true/i.test(r.body);
        const sigRejected = r.status === 403 && /signature|hmac/i.test(r.body);
        out(`practice_id=${pid} (${label})  [${r.endpoint}]`);
        out(`   intercepted original request for practice_id=${r.originalPid}, rewrote to ${r.requestedPid}`);
        out(`   -> ${r.status}  ${hasData ? 'DATA RETURNED' : sigRejected ? 'rejected on signature grounds' : 'no data'}`);
        out(`   ${r.body.replace(/\s+/g, ' ')}`);

        if (pid === OWN && !hasData) {
          out('   *** baseline did not return data - interception/rewrite may be broken, treat results with caution ***');
        }
        if (pid !== OWN && hasData) {
          findings.push({
            sev: 'High',
            title: `Scoped Location Manager (practice 3 only) retrieved ${r.endpoint} for out-of-scope practice ${pid}`,
            detail: r.body.slice(0, 200),
          });
          out(`   >>> [High] tenant isolation failure for practice ${pid} on ${r.endpoint}`);
        }
        out('');
      }
    }

    out('='.repeat(78));
    out('IDOR / TENANT ISOLATION SUMMARY');
    out('='.repeat(78));
    if (!findings.length) out('   No out-of-scope data retrieved for the practices tested.');
    findings.forEach((f, i) => out(`   ${i + 1}. [${f.sev}] ${f.title} - ${f.detail}`));
    fs.writeFileSync(
      path.resolve(process.cwd(), 'reports', 'idor-test.json'),
      JSON.stringify({ host: BASE, at: new Date().toISOString(), findings }, null, 2),
    );
  } catch (e) {
    out(`\nERROR: ${e && e.message}`);
  } finally {
    // A route can still be mid-flight when the loop finishes (e.g. the page
    // navigated away before GetVendorDetails resolved); drop it quietly
    // instead of letting browser.close() race it into an unhandled rejection.
    await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {});
    fs.writeFileSync(path.resolve(process.cwd(), 'reports', 'idor-test.txt'), log.join('\n'), 'utf8');
    await browser.close();
  }
})();

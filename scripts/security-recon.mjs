/**
 * Non-mutating security recon for devsdp.sikkasoft.com (dev only, authorized).
 *
 * Checks: cookie flags, token storage, security headers, unauthenticated API
 * access, invalid-token handling, cross-practice / cross-tenant parameter
 * tampering, logout token invalidation.
 *
 * SAFETY: GET and read-only POST endpoints only. Never calls onboarding,
 * save, send, delete or submit endpoints. Secrets are masked in all output.
 *
 * Run: $env:SDP_BASE_URL="https://devsdp.sikkasoft.com"; node scripts/security-recon.mjs *> reports/security-recon.log
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });

const BASE = (process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
if (!/devsdp\./i.test(BASE)) {
  console.error(`Refusing to run against non-dev host: ${BASE}`);
  process.exit(2);
}
const USER = process.env.SDP_USERNAME || '';
const PASS = process.env.SDP_PASSWORD || '';
const OUT = path.resolve(process.cwd(), 'reports');
fs.mkdirSync(OUT, { recursive: true });

const log = [];
const out = (...a) => {
  const l = a.join(' ');
  console.log(l);
  log.push(l);
};
const mask = (s) => (s ? `${String(s).slice(0, 6)}…(${String(s).length} chars)` : '(none)');
const findings = [];
const finding = (sev, title, detail) => {
  findings.push({ sev, title, detail });
  out(`   >>> [${sev}] ${title}${detail ? ' - ' + detail : ''}`);
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(60_000);

  const apiSeen = [];
  let bearer = null;
  const authHeaders = {};
  page.on('request', (req) => {
    const u = req.url();
    if (!/\/api\//i.test(u)) return;
    const h = req.headers();
    if (h.authorization && !bearer) bearer = h.authorization;
    for (const k of Object.keys(h)) {
      if (/auth|token|x-api|x-csrf|x-xsrf|cookie/i.test(k)) authHeaders[k] = true;
    }
  });
  page.on('response', (res) => {
    if (/\/api\//i.test(res.url())) apiSeen.push({ url: res.url(), status: res.status(), headers: res.headers() });
  });

  try {
    // ---------- A. login page headers (unauthenticated) ----------
    out('='.repeat(78));
    out('A. TRANSPORT & SECURITY HEADERS (login page, unauthenticated)');
    out('='.repeat(78));
    // Dev's domcontentloaded is erratic (0.5s-60s+); 'commit' returns the
    // response headers immediately and the form wait below gates readiness.
    const loginRes = await page.goto(`${BASE}/login`, { waitUntil: 'commit', timeout: 60_000 });
    const h = loginRes.headers();
    const want = {
      'strict-transport-security': 'HSTS',
      'content-security-policy': 'CSP',
      'x-frame-options': 'Clickjacking (or CSP frame-ancestors)',
      'x-content-type-options': 'MIME sniffing',
      'referrer-policy': 'Referrer policy',
      'permissions-policy': 'Permissions policy',
      'cache-control': 'Cache-Control',
    };
    for (const [k, label] of Object.entries(want)) {
      out(`   ${k.padEnd(28)} ${h[k] ? 'present: ' + h[k].slice(0, 110) : 'MISSING'}   (${label})`);
    }
    if (!h['strict-transport-security']) finding('Medium', 'HSTS header missing on login page');
    if (!h['content-security-policy']) finding('Medium', 'Content-Security-Policy missing on login page');
    if (!h['x-frame-options'] && !/frame-ancestors/i.test(h['content-security-policy'] || ''))
      finding('Medium', 'No clickjacking protection (X-Frame-Options / frame-ancestors)');
    if (!h['x-content-type-options']) finding('Low', 'X-Content-Type-Options missing');
    if (h['server']) out(`   server header exposes: ${h['server']}`);
    if (h['x-powered-by']) finding('Low', 'X-Powered-By discloses stack', h['x-powered-by']);

    // ---------- B. login & session storage ----------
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
    await page.waitForTimeout(3000);

    out('\n' + '='.repeat(78));
    out('B. SESSION: COOKIES & CLIENT-SIDE STORAGE');
    out('='.repeat(78));
    const cookies = await ctx.cookies();
    out(`   cookies set: ${cookies.length}`);
    for (const c of cookies) {
      out(
        `   - ${c.name.padEnd(28)} httpOnly=${c.httpOnly} secure=${c.secure} sameSite=${c.sameSite} exp=${c.expires > 0 ? new Date(c.expires * 1000).toISOString() : 'session'}`,
      );
      if (/token|session|auth|jwt/i.test(c.name)) {
        if (!c.httpOnly) finding('High', `Auth cookie "${c.name}" lacks HttpOnly`);
        if (!c.secure) finding('High', `Auth cookie "${c.name}" lacks Secure`);
        if (c.sameSite === 'None') finding('Medium', `Auth cookie "${c.name}" SameSite=None`);
      }
    }
    const storage = await page.evaluate(() => {
      const dump = (s) =>
        Object.keys(s).map((k) => ({ key: k, len: (s.getItem(k) || '').length, sample: (s.getItem(k) || '').slice(0, 14) }));
      return { local: dump(localStorage), session: dump(sessionStorage) };
    });
    out(`\n   localStorage keys (${storage.local.length}):`);
    storage.local.forEach((k) => out(`     - ${k.key} (${k.len} chars) ${/token|jwt|auth|secret|key|pass/i.test(k.key) ? '<<< sensitive-looking' : ''}`));
    out(`   sessionStorage keys (${storage.session.length}):`);
    storage.session.forEach((k) => out(`     - ${k.key} (${k.len} chars) ${/token|jwt|auth|secret|key|pass/i.test(k.key) ? '<<< sensitive-looking' : ''}`));
    const sensitiveLocal = storage.local.filter((k) => /token|jwt|auth|secret|pass/i.test(k.key));
    if (sensitiveLocal.length)
      finding(
        'Medium',
        'Auth material stored in localStorage (readable by any XSS)',
        sensitiveLocal.map((k) => k.key).join(', '),
      );

    out(`\n   Authorization header seen on API calls: ${bearer ? mask(bearer) : 'NONE (cookie or custom header auth)'}`);
    out(`   auth-like request headers seen: ${Object.keys(authHeaders).join(', ') || '(none)'}`);

    // ---------- C. secrets in API responses / URLs ----------
    out('\n' + '='.repeat(78));
    out('C. SENSITIVE DATA IN TRAFFIC');
    out('='.repeat(78));
    const tokensInUrl = apiSeen.filter((a) => /[?&](token|auth|authentication_token|secret|key|password)=/i.test(a.url));
    if (tokensInUrl.length) finding('High', 'Secrets/tokens passed in URL query strings', tokensInUrl.map((a) => a.url.replace(BASE, '').slice(0, 90)).join(' | '));
    else out('   no token-like parameters in API URLs');
    out('   (Earlier capture showed a "secret_key" field in /auth/authorized-practices and an');
    out('    "authentication_token" in the visit-tracker request body - see report.)');

    // ---------- D. API calls without credentials ----------
    out('\n' + '='.repeat(78));
    out('D. API ACCESS CONTROL');
    out('='.repeat(78));
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
    const authHdr = bearer ? { authorization: bearer } : {};

    const GETS = [
      ['practice list', '/api/v1/auth/authorized-practices/D43386?practice_id=4&show=all'],
      ['first FSD date', '/api/v1/sdpsettings/GetFirstFSDDate?practice_id=4-2&cust_id=4'],
      ['practice types', '/api/v1/sdpsettings/GetPracticeTypes'],
      ['bank vendor details (4-2)', '/api/v1/Brex/GetVendorDetails?practice_id=4-2&cust_id=4'],
      ['live atlas', '/api/v1/live-atlas/attention?practice_id=4-2&cust_id=4&range=30d'],
    ];
    const call = async (label, url, { headers = {}, method = 'GET', body } = {}) => {
      const r = await ctx.request.fetch(`${BASE}${url}`, { method, headers, data: body, failOnStatusCode: false, maxRedirects: 0 });
      return { status: r.status(), body: (await r.text().catch(() => '')).slice(0, 220) };
    };

    // fresh context with NO credentials
    const anon = await browser.newContext();
    const anonCall = async (url, extra = {}) => {
      const r = await anon.request.fetch(`${BASE}${url}`, { failOnStatusCode: false, maxRedirects: 0, ...extra });
      return { status: r.status(), body: (await r.text().catch(() => '')).slice(0, 220) };
    };

    out('\n   D1. No credentials at all');
    for (const [label, url] of GETS) {
      const r = await anonCall(url);
      const open = r.status === 200 && /"Success"\s*:\s*true|"success"\s*:\s*true|items|Details/i.test(r.body);
      out(`     ${label.padEnd(28)} -> ${r.status} ${open ? '*** DATA RETURNED WITHOUT AUTH ***' : ''}`);
      if (open) finding('Critical', `Unauthenticated access: ${label}`, url);
    }

    out('\n   D2. Garbage bearer token');
    for (const [label, url] of GETS) {
      const r = await anonCall(url, { headers: { authorization: 'Bearer invalid.token.value' } });
      const open = r.status === 200 && /"Success"\s*:\s*true|"success"\s*:\s*true|items|Details/i.test(r.body);
      out(`     ${label.padEnd(28)} -> ${r.status} ${open ? '*** ACCEPTED ***' : ''}`);
      if (open) finding('Critical', `Invalid token accepted: ${label}`, url);
    }

    // ---------- E. cross-practice / tenant tampering (authenticated) ----------
    out('\n' + '='.repeat(78));
    out('E. CROSS-PRACTICE / TENANT PARAMETER TAMPERING (authenticated as the test user)');
    out('='.repeat(78));
    out('   The test user legitimately owns practices 4-2,4-1,4-0,3,2,1 (cust 4,4,4,3,2,1).');
    out('   Probing IDs OUTSIDE that set, and mismatched practice/cust pairs.');
    const tamper = [
      ['vendor details, nonexistent practice 999', '/api/v1/Brex/GetVendorDetails?practice_id=999&cust_id=999'],
      ['vendor details, practice 4-2 with cust 1 (mismatch)', '/api/v1/Brex/GetVendorDetails?practice_id=4-2&cust_id=1'],
      ['vendor details, practice 1 with cust 4 (mismatch)', '/api/v1/Brex/GetVendorDetails?practice_id=1&cust_id=4'],
      ['vendor details, practice 5 (other tenant range)', '/api/v1/Brex/GetVendorDetails?practice_id=5&cust_id=5'],
      ['FSD date, practice 999', '/api/v1/sdpsettings/GetFirstFSDDate?practice_id=999&cust_id=999'],
      ['live atlas, practice 999', '/api/v1/live-atlas/attention?practice_id=999&cust_id=999&range=30d'],
      ['authorized practices, other office id D00001', '/api/v1/auth/authorized-practices/D00001?practice_id=1&show=all'],
    ];
    for (const [label, url] of tamper) {
      const r = await call(label, url, { headers: { cookie: cookieHeader, ...authHdr } });
      const data = r.status === 200 && /"Success"\s*:\s*true|"success"\s*:\s*true|items|"Details"\s*:\s*\{/i.test(r.body);
      out(`   ${label}`);
      out(`        -> ${r.status}  ${data ? 'DATA RETURNED' : 'no data'}   ${r.body.replace(/\s+/g, ' ').slice(0, 130)}`);
      if (data && /999|practice_id=5|D00001|cust_id=1$/.test(url))
        finding('High', `Server returned data for out-of-scope/mismatched IDs: ${label}`, url);
    }

    // ---------- F. verbose errors ----------
    out('\n' + '='.repeat(78));
    out('F. ERROR HANDLING / INFORMATION DISCLOSURE');
    out('='.repeat(78));
    const err = await call('malformed', '/api/v1/sdpsettings/GetFirstFSDDate?practice_id=\'"<x>&cust_id=%00', { headers: { cookie: cookieHeader, ...authHdr } });
    out(`   malformed params -> ${err.status}  ${err.body.replace(/\s+/g, ' ').slice(0, 200)}`);
    if (/Exception|Traceback|at\s+\w+\.|SqlException|stack|\.cs:line|ORA-|mysql/i.test(err.body))
      finding('Medium', 'Verbose error / stack trace disclosed on malformed input', err.body.slice(0, 100));
    const nf = await anonCall('/api/v1/does-not-exist-zz');
    out(`   unknown route    -> ${nf.status}  ${nf.body.replace(/\s+/g, ' ').slice(0, 160)}`);
    const opt = await anon.request.fetch(`${BASE}/api/v1/sdpsettings/GetPracticeTypes`, {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'GET' },
      failOnStatusCode: false,
    });
    const acao = opt.headers()['access-control-allow-origin'];
    const acac = opt.headers()['access-control-allow-credentials'];
    out(`   CORS preflight from evil origin -> ${opt.status()} ACAO=${acao || '(none)'} ACAC=${acac || '(none)'}`);
    if (acao === '*' && acac === 'true') finding('High', 'CORS allows any origin with credentials');
    else if (acao === 'https://evil.example') finding('High', 'CORS reflects arbitrary Origin', `ACAC=${acac}`);
    else if (acao === '*') finding('Low', 'CORS allows any origin (no credentials)');

    // ---------- G. logout invalidation ----------
    out('\n' + '='.repeat(78));
    out('G. LOGOUT / TOKEN INVALIDATION');
    out('='.repeat(78));
    const before = await call('pre-logout', '/api/v1/sdpsettings/GetFirstFSDDate?practice_id=4-2&cust_id=4', { headers: { cookie: cookieHeader, ...authHdr } });
    out(`   replay before logout: ${before.status}`);
    const menu = page.getByRole('button', { name: 'MA', exact: true });
    let loggedOut = false;
    if (await menu.isVisible().catch(() => false)) {
      await menu.click({ force: true }).catch(() => {});
      await page.waitForTimeout(600);
      const lo = page.getByText(/log\s*out|sign\s*out/i).first();
      if (await lo.isVisible().catch(() => false)) {
        await lo.click({ force: true }).catch(() => {});
        await page.waitForTimeout(2500);
        loggedOut = page.url().includes('/login');
      }
    }
    out(`   UI logout succeeded: ${loggedOut}  (url: ${page.url().replace(BASE, '')})`);
    if (loggedOut) {
      const after = await call('post-logout replay', '/api/v1/sdpsettings/GetFirstFSDDate?practice_id=4-2&cust_id=4', { headers: { cookie: cookieHeader, ...authHdr } });
      out(`   replay of the OLD credentials after logout: ${after.status}`);
      if (after.status === 200 && /Success/i.test(after.body))
        finding('High', 'Old token/session still valid after logout (no server-side invalidation)');
      else out('   old credentials rejected after logout (good)');
    } else {
      out('   (could not locate a logout control - skipped)');
    }

    // ---------- summary ----------
    out('\n' + '='.repeat(78));
    out('FINDINGS SUMMARY');
    out('='.repeat(78));
    const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    findings.sort((a, b) => order[a.sev] - order[b.sev]);
    if (!findings.length) out('   none flagged by this recon');
    findings.forEach((f, i) => out(`   ${i + 1}. [${f.sev}] ${f.title}${f.detail ? ' - ' + f.detail : ''}`));
    fs.writeFileSync(path.join(OUT, 'security-recon.json'), JSON.stringify({ host: BASE, at: new Date().toISOString(), findings }, null, 2));
    await anon.close();
  } catch (e) {
    out(`\nERROR: ${e && e.message}`);
  } finally {
    fs.writeFileSync(path.join(OUT, 'security-recon.txt'), log.join('\n'), 'utf8');
    await browser.close();
  }
})();

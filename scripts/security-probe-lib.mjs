/**
 * Shared helpers for the per-module security probe scripts
 * (security-probe-payments.mjs, -inbox.mjs, -patient-intake.mjs).
 *
 * Method (same as scripts/idor-test.mjs and scripts/security-verify.mjs,
 * confirmed working against the app's HMAC-signed API):
 *   - GET endpoints: page.route() intercepts the app's OWN outgoing request
 *     and rewrites only the chosen query param before it leaves the browser.
 *     Every header the app generated, including the request signature,
 *     passes through unchanged.
 *   - POST endpoints: page.evaluate(fetch(...)) run from inside the already
 *     logged-in page. The app's client wrapper patches window.fetch to sign
 *     requests, so a fetch() issued this way is signed exactly like a real
 *     UI action, just with a body we choose.
 *
 * A result counts as a FINDING only when the server returns 200 with real
 * data (checked by a loose "looks like a successful payload" test) for an
 * id the logged-in account does not own. A 401/403, or a 200 with an empty/
 * error payload, is not a finding - it's logged as such either way.
 *
 * SAFETY: GET-only / read-only calls are tampered freely. POST calls are
 * only used on endpoints that are themselves read-only (list/search/detail
 * "Get..." or "...list" style). No save/send/delete/create/update endpoint
 * is ever called by these scripts. Target must be devsdp.sikkasoft.com.
 */
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), 'config', '.env') });

// Target and login are overridable per run via env, same mechanism the
// dashboard's target picker uses - nothing here is read from a hardcoded
// value. SEC_BASE_URL/SEC_USERNAME/SEC_PASSWORD take priority if set
// (lets a security run use different creds than the main suite's default
// account); otherwise falls back to SDP_BASE_URL/SDP_USERNAME/SDP_PASSWORD
// from config/.env.
export const BASE = (process.env.SEC_BASE_URL || process.env.SDP_BASE_URL || 'https://devsdp.sikkasoft.com').replace(/\/$/, '');
export const CREDS = {
  user: process.env.SEC_USERNAME || process.env.SDP_USERNAME || '',
  pass: process.env.SEC_PASSWORD || process.env.SDP_PASSWORD || '',
};

/**
 * Refuse to run unless the target looks like a non-production environment
 * (devsdp / preview / staging) OR the caller explicitly opts in with
 * ALLOW_PROD_SECURITY_PROBE=1. Tampering probes must never run against the
 * live production practice without an explicit, deliberate override.
 */
export function requireDevHost() {
  const looksNonProd = /devsdp\.|preview-|\.preview\.|staging/i.test(BASE);
  if (!looksNonProd && process.env.ALLOW_PROD_SECURITY_PROBE !== '1') {
    console.error(
      `refusing to run against ${BASE} - it doesn't look like a dev/preview host.\n` +
      `Set SEC_BASE_URL (or SDP_BASE_URL) to a dev/preview URL, or set ALLOW_PROD_SECURITY_PROBE=1 ` +
      `if you have explicit authorization to tamper-test this exact host.`,
    );
    process.exit(2);
  }
  if (!CREDS.user || !CREDS.pass) {
    console.error('no login available - set SEC_USERNAME/SEC_PASSWORD (or SDP_USERNAME/SDP_PASSWORD in config/.env)');
    process.exit(2);
  }
}

export function looksLikeData(body) {
  return /"Success"\s*:\s*true|"success"\s*:\s*true|"Details"\s*:\s*[\[{]|"data"\s*:\s*[\[{]|"items"\s*:\s*\[.+\]/is.test(body) &&
    !/"Details"\s*:\s*(\[\]|null)|"data"\s*:\s*(\[\]|null)|"items"\s*:\s*\[\]/i.test(body.replace(/\s+/g, ''));
}

export async function login(page) {
  await page.goto(`${BASE}/login`, { waitUntil: 'commit', timeout: 60_000 });
  await page.locator('input[placeholder="Username"]').waitFor({ timeout: 90_000 });
  await page.fill('input[placeholder="Username"]', CREDS.user);
  await page.fill('input[placeholder="Password"]', CREDS.pass);
  await page.locator('button.login-btn').click();
  let t = 0;
  while (t < 5 && page.url().includes('/login')) {
    t += 1;
    await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15_000 }).catch(() => {});
    if (page.url().includes('/login')) await page.locator('button.login-btn').click().catch(() => {});
  }
  await page.keyboard.press('Escape').catch(() => {});
  if (page.url().includes('/login')) throw new Error('login failed');
}

/** Issue a signed GET from inside the page (uses the app's own fetch wrapper). */
export async function signedGet(page, url) {
  return await page.evaluate(async (u) => {
    try {
      const r = await fetch(u, { headers: { Accept: 'application/json' } });
      return { status: r.status, body: (await r.text()).slice(0, 500) };
    } catch (e) { return { status: -1, body: String(e) }; }
  }, url);
}

/** Issue a signed POST (JSON body) from inside the page. */
export async function signedPost(page, url, bodyObj) {
  return await page.evaluate(async ([u, b]) => {
    try {
      const r = await fetch(u, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: b,
      });
      return { status: r.status, body: (await r.text()).slice(0, 500) };
    } catch (e) { return { status: -1, body: String(e) }; }
  }, [url, JSON.stringify(bodyObj)]);
}

/**
 * Intercept one GET endpoint (by URL substring match) and rewrite named
 * query params on the way out, keeping every header (incl. signature) the
 * app attached. Call triggerFn to make the app issue its own request (e.g.
 * page.goto / page.reload); the rewritten response is captured in `results`.
 */
/** Run an async fn but never hang the whole script forever if it stalls. */
async function withTimeout(fn, ms, label) {
  let timer;
  try {
    return await Promise.race([
      fn(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms: ${label}`)), ms); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function withRewrittenGet(page, matchGlob, paramOverrides, triggerFn, { retries = 2, attemptTimeoutMs = 25_000 } = {}) {
  const results = [];
  let handled = false;
  const handler = async (route) => {
    if (handled) { await route.abort('aborted').catch(() => {}); return; } // a second concurrent match is a duplicate/retry fetch, not a new result
    handled = true;
    const req = route.request();
    const u = new URL(req.url());
    const original = {};
    for (const k of Object.keys(paramOverrides)) {
      original[k] = u.searchParams.get(k);
      u.searchParams.set(k, paramOverrides[k]);
    }
    try {
      const res = await route.fetch({ url: u.toString() });
      const body = await res.text().catch(() => '');
      results.push({ url: u.pathname, original, status: res.status(), body: body.slice(0, 500) });
      await route.fulfill({ response: res, body });
    } catch { /* route already handled/closed elsewhere - ignore, result stays unrecorded for this attempt */ }
  };
  for (let attempt = 0; attempt <= retries && !results.length; attempt += 1) {
    handled = false;
    await page.route(matchGlob, handler);
    try {
      await withTimeout(triggerFn, attemptTimeoutMs, `${matchGlob} attempt ${attempt}`);
    } catch { /* this attempt stalled - unroute and let the retry loop try again (or give up) */ }
    await page.unroute(matchGlob, handler).catch(() => {});
  }
  return results;
}

/**
 * Intercept one POST endpoint (by URL glob) and rewrite named JSON-body
 * fields on the way out, keeping every header (incl. the app's own request
 * signature) unchanged. Unlike GET, this app signs POST requests via an
 * axios/XHR interceptor rather than a patched window.fetch (confirmed via
 * scripts/inspect-signing-post.mjs: window.fetch is still native code), so a
 * page.evaluate(fetch(...)) POST is NEVER signed and always gets 403
 * HMAC_MISSING_HEADERS regardless of access control - it proves nothing.
 * This interception is the only way to send a tampered, validly-signed POST.
 *
 * IMPORTANT: because the signature may cover the body, use this only to
 * confirm whether tampering a POST body is caught by the signature (a
 * rejection here is a GOOD result, same caveat as idor-test.mjs for GET) or
 * falls through to the server's own authorization check (a 200 with real
 * data is a genuine finding).
 */
export async function withRewrittenPost(page, matchGlob, bodyOverrides, triggerFn, { retries = 2, attemptTimeoutMs = 25_000 } = {}) {
  const results = [];
  let handled = false;
  const handler = async (route) => {
    if (handled) { await route.abort('aborted').catch(() => {}); return; }
    handled = true;
    const req = route.request();
    let original = {};
    let body = {};
    try { original = JSON.parse(req.postData() || '{}'); body = { ...original }; } catch { /* non-JSON body */ }
    Object.assign(body, bodyOverrides);
    try {
      const res = await route.fetch({ postData: JSON.stringify(body) });
      const resBody = await res.text().catch(() => '');
      results.push({ url: new URL(req.url()).pathname, original, sentBody: body, status: res.status(), body: resBody.slice(0, 500) });
      await route.fulfill({ response: res, body: resBody });
    } catch { /* route already handled/closed elsewhere - ignore */ }
  };
  for (let attempt = 0; attempt <= retries && !results.length; attempt += 1) {
    handled = false;
    await page.route(matchGlob, handler);
    try {
      await withTimeout(triggerFn, attemptTimeoutMs, `${matchGlob} attempt ${attempt}`);
    } catch { /* stalled - try again or give up per the retry budget */ }
    await page.unroute(matchGlob, handler).catch(() => {});
  }
  return results;
}

export function makeLogger(reportStem) {
  const log = [];
  const findings = [];
  const out = (...a) => { const l = a.join(' '); console.log(l); log.push(l); };
  const record = (sev, title, detail) => { findings.push({ sev, title, detail }); out(`   >>> [${sev}] ${title}${detail ? ' - ' + detail : ''}`); };
  const save = () => {
    fs.mkdirSync(path.resolve(process.cwd(), 'reports'), { recursive: true });
    fs.writeFileSync(path.resolve(process.cwd(), 'reports', `${reportStem}.txt`), log.join('\n'), 'utf8');
    fs.writeFileSync(
      path.resolve(process.cwd(), 'reports', `${reportStem}.json`),
      JSON.stringify({ host: BASE, at: new Date().toISOString(), findings }, null, 2),
    );
  };
  return { out, record, findings, save };
}

export async function launch() {
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  page.setDefaultNavigationTimeout(90_000);
  return { browser, page };
}

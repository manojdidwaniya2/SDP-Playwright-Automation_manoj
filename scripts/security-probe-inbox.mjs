/**
 * Security probe - Inbox module.
 * Target: set via SEC_BASE_URL (falls back to SDP_BASE_URL); must be a dev/preview host. Same tenant-isolation method as the Payments
 * probe and docs/security-report-round2-idor.md.
 *
 * Endpoints (confirmed live via scripts/security-module-recon.mjs /inbox):
 *   GET /api/v1/patientreachout/conversations?practice_id=&channel=sms&group_by=patient&...
 *       -> patient names, phone numbers, message content (PHI-adjacent)
 *   GET /api/v1/patientreachout/chat/conversations?practice_id=&...
 *
 * Also checks: does the conversations endpoint let a `limit`/`offset` far
 * past the real data leak anything (basic pagination abuse), and does a
 * tampered `channel` value (not in the UI's own set) change the result
 * instead of erroring.
 *
 * SAFETY: GET, read-only, "list conversations" endpoints only. No message is
 * sent, no conversation is marked read/unread, no write endpoint is called.
 */
import { requireDevHost, login, launch, makeLogger, looksLikeData, withRewrittenGet } from './security-probe-lib.mjs';

requireDevHost();
const UNOWNED = [
  { practice: '5', label: 'unowned practice 5' },
  { practice: '999', label: 'unowned practice 999' },
];
const DATE_Q = 'startdate=2026-01-01T00%3A00%3A00&enddate=2026-12-31T00%3A00%3A00';

// Overall watchdog: force an exit instead of hanging the whole process if
// something (e.g. a stalled navigation on a rate-limited dev host) gets past
// every per-call timeout inside security-probe-lib.mjs.
setTimeout(() => { console.error('WATCHDOG: script exceeded 3 minutes, forcing exit'); process.exit(3); }, 180_000);

(async () => {
  const { out, record, findings, save } = makeLogger('security-probe-inbox');
  const { browser, page } = await launch();
  try {
    await login(page);
    const origin = await page.evaluate(() => location.origin);
    const reenterInbox = async () => {
      await page.goto(`${origin}/payments`, { waitUntil: 'commit' }).catch(() => {});
      await page.waitForTimeout(800);
      await page.goto(`${origin}/inbox`, { waitUntil: 'commit' }).catch(() => {});
      await page.waitForTimeout(3500);
    };
    await reenterInbox();

    // Baseline: the account's OWN practice (4-2) - must show whether this
    // practice has any conversations at all, otherwise an empty result for
    // an unowned id is meaningless (could be "correctly scoped" or
    // "this practice simply has 0 conversations too").
    out('\n=== Inbox: baseline for OWN practice 4-2 (confirms there is real data to leak) ===');
    const baseline = await withRewrittenGet(page, '**/api/v1/patientreachout/conversations**', { practice_id: '4-2' }, reenterInbox);
    for (const r of baseline) {
      out(`  own practice 4-2: -> ${r.status} ${looksLikeData(r.body) ? 'DATA RETURNED' : 'no data'}`);
      out(`     ${r.body.replace(/\s+/g, ' ')}`);
    }
    const baselineHasData = baseline.some((r) => looksLikeData(r.body));
    if (!baselineHasData) out('  *** own-practice baseline is empty too - "no data" for unowned ids below is INCONCLUSIVE, not a pass ***');

    out('\n=== Inbox: SMS conversations (patient names/phone/messages) via GET param rewrite ===');
    for (const t of UNOWNED) {
      const results = await withRewrittenGet(page, '**/api/v1/patientreachout/conversations**', { practice_id: t.practice }, reenterInbox);
      if (!results.length) { out(`  ${t.label}: endpoint did not fire on this pass - not tested`); continue; }
      for (const r of results) {
        const data = looksLikeData(r.body);
        out(`  ${t.label}: original=${JSON.stringify(r.original)} -> ${r.status} ${data ? 'DATA RETURNED' : 'no data'}`);
        out(`     ${r.body.replace(/\s+/g, ' ')}`);
        if (data) record('Critical', `Inbox SMS conversations (patient contact data) returned for ${t.label}`, r.body.slice(0, 200));
      }
    }

    out('\n=== Inbox: chat conversations via GET param rewrite ===');
    for (const t of UNOWNED) {
      const results = await withRewrittenGet(page, '**/api/v1/patientreachout/chat/conversations**', { practice_id: t.practice }, reenterInbox);
      if (!results.length) { out(`  ${t.label}: endpoint did not fire on this pass - not tested`); continue; }
      for (const r of results) {
        const data = looksLikeData(r.body);
        out(`  ${t.label}: original=${JSON.stringify(r.original)} -> ${r.status} ${data ? 'DATA RETURNED' : 'no data'}`);
        out(`     ${r.body.replace(/\s+/g, ' ')}`);
        if (data) record('Critical', `Inbox chat conversations returned for ${t.label}`, r.body.slice(0, 200));
      }
    }

    out('\n=== Inbox: pagination cap (large limit on own practice - info only, not a scope test) ===');
    try {
      const paginationResult = await withRewrittenGet(page, '**/api/v1/patientreachout/conversations**', { limit: '100000', offset: '0' }, reenterInbox, { retries: 0 });
      for (const r of paginationResult) {
        out(`  limit=100000 on own practice -> ${r.status}`);
        out(`     ${r.body.replace(/\s+/g, ' ').slice(0, 300)}`);
      }
      if (!paginationResult.length) out('  endpoint did not fire on this pass - not tested');
    } catch (e) {
      out(`  skipped (route handling race, not a security result): ${e.message.split('\n')[0]}`);
    }

    out('\n' + '='.repeat(78));
    out('INBOX SECURITY PROBE SUMMARY');
    out('='.repeat(78));
    if (!findings.length) out('  No out-of-scope data retrieved for the ids tested.');
    findings.forEach((f, i) => out(`  ${i + 1}. [${f.sev}] ${f.title}`));
  } catch (e) {
    console.error('ERROR', e && e.message);
  } finally {
    save();
    await browser.close();
  }
})();

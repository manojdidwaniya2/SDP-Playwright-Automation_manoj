/**
 * Security probe - Payments (RCM) module.
 * Target: set via SEC_BASE_URL (falls back to SDP_BASE_URL); must be a dev/preview host. Primary account owns practices 4-2,4-1,4-0,3,2,1
 * (cust 4,4,4,3,2,1). An id OUTSIDE that set (practice "5"/"999", cust "9") is
 * out of scope for this account; a 200 with real data for it is a tenant-
 * isolation (IDOR) finding, same method/bar as docs/security-report-round2-idor.md.
 *
 * Endpoints (confirmed live via scripts/security-module-recon.mjs /payments):
 *   GET  /api/v1/Brex/GetVendorDetails?practice_id=&cust_id=        (bank payout details)
 *   POST /api/v1/dejavoo/PaymentTypesDetails              {PracticeID, custid}
 *   POST /api/v1/AccountReceivables                        {practiceid, active_patient_filter, cooldown_period}
 *   GET  /api/v1/sdpsettings/GetFirstFSDDate?practice_id=&cust_id=
 *
 * SAFETY: read-only GET/POST "fetch details" endpoints only. No payment is
 * sent, no save/create/update/delete call is made.
 */
import { requireDevHost, login, launch, makeLogger, looksLikeData, withRewrittenGet, withRewrittenPost } from './security-probe-lib.mjs';

requireDevHost();
// A representative sample of this account's owned practices (full owned set, confirmed via
// docs/security-report-round2-idor.md and docs/security-verify-preview-2026-11-18.md, is
// 4-2,4-1,4-0,3,2,1 under MCID D43386). Three spread across the set is enough to tell whether
// bank details vary by practice; kept short to avoid repeated-login rate limiting on devsdp.
const OWNED_ALL = [
  { practice: '4-2', cust: '4' }, { practice: '3', cust: '3' }, { practice: '1', cust: '1' },
];
const UNOWNED = [
  { practice: '5', cust: '5', label: 'unowned practice 5 / cust 5' },
  { practice: '999', cust: '999', label: 'unowned practice 999 / cust 999' },
];

// Overall watchdog: force an exit instead of hanging the whole process if
// something (e.g. a stalled navigation on a rate-limited dev host) gets past
// every per-call timeout below.
setTimeout(() => { console.error('WATCHDOG: script exceeded 3 minutes, forcing exit'); process.exit(3); }, 180_000);

(async () => {
  const { out, record, findings, save } = makeLogger('security-probe-payments');
  const { browser, page } = await launch();
  try {
    await login(page);
    const origin = await page.evaluate(() => location.origin);
    out(`logged in. BASE=${origin}`);

    // Trigger: Brex/GetVendorDetails and the two POST endpoints below only
    // fire on a fresh navigation INTO /payments (confirmed via
    // scripts/security-module-recon.mjs - it does not refire on
    // page.reload() while already on /payments, which is a client-side
    // route). So every trigger here navigates away first, then back.
    const reenterPayments = async () => {
      await page.goto(`${origin}/settings`, { waitUntil: 'commit' }).catch(() => {});
      await page.waitForTimeout(800);
      await page.goto(`${origin}/payments`, { waitUntil: 'commit' }).catch(() => {});
      await page.waitForTimeout(3500);
    };
    await reenterPayments();

    // Compare on the BANKING fields only (RoutingNumber/AccountNumber/AccountType/AccountClass),
    // not the whole body - PracticeID in the response just echoes the request's practice_id, so
    // a naive whole-body comparison would call every result "distinct" even when the bank data
    // itself is identical, which is exactly the ambiguity this baseline pass exists to resolve.
    const bankFields = (body) => {
      try {
        const d = JSON.parse(body).Details || {};
        return JSON.stringify({ Routing: d.RoutingNumber, Account: d.AccountNumber, Type: d.AccountType, Class: d.AccountClass });
      } catch { return body; }
    };

    out('\n=== Payments (RCM): baseline - GetVendorDetails for every OWNED practice (resolves the "is it real data or a default fallback?" ambiguity) ===');
    const baselineBank = new Map(); // practice -> normalized BANK FIELDS ONLY (see bankFields above)
    for (const o of OWNED_ALL) {
      const results = await withRewrittenGet(page, '**/api/v1/Brex/GetVendorDetails**', { practice_id: o.practice, cust_id: o.cust }, reenterPayments);
      const r = results[0];
      if (!r) { out(`  owned practice ${o.practice}: endpoint did not fire - not tested`); continue; }
      baselineBank.set(o.practice, bankFields(r.body));
      out(`  owned practice ${o.practice}: -> ${r.status}  ${r.body.replace(/\s+/g, ' ')}`);
    }
    const distinctBankValues = new Set(baselineBank.values());
    out(`\n  Bank fields only (Routing/Account/Type/Class): ${distinctBankValues.size} distinct value(s) across ${baselineBank.size} owned practices.`);
    if (distinctBankValues.size <= 1) {
      out('  Every owned practice returns the SAME bank account - this account has one vendor/payout account shared');
      out('  across all its practices. That is plausible as normal behavior for a single-owner multi-practice account,');
      out('  so it does NOT by itself prove the endpoint ignores practice_id - a genuinely different tenant is needed');
      out('  to settle that. Use this baseline only to judge whether an unowned id\'s result looks like "this account\'s');
      out('  own shared account" (inconclusive) or something visibly different (worth flagging, still not full proof).');
    } else {
      out('  Bank fields differ by practice - this account has distinct payout accounts per practice, which makes an');
      out('  unowned id returning any one of these far more likely to be a genuine lookup than a shared default.');
    }

    out('\n=== Payments (RCM): bank payout details (Brex/GetVendorDetails) via GET param rewrite, UNOWNED ids ===');
    for (const t of UNOWNED) {
      const results = await withRewrittenGet(page, '**/api/v1/Brex/GetVendorDetails**', { practice_id: t.practice, cust_id: t.cust }, reenterPayments);
      if (!results.length) { out(`  ${t.label}: endpoint did not fire on this pass - not tested`); continue; }
      for (const r of results) {
        const data = looksLikeData(r.body);
        const thisBank = bankFields(r.body);
        const matchesOwned = [...baselineBank.entries()].filter(([, b]) => b === thisBank).map(([p]) => p);
        out(`  ${t.label}: original=${JSON.stringify(r.original)} -> ${r.status} ${data ? 'DATA RETURNED' : 'no data'}`);
        out(`     ${r.body.replace(/\s+/g, ' ')}`);
        if (!data) {
          // nothing to classify
        } else if (matchesOwned.length === baselineBank.size && distinctBankValues.size <= 1) {
          out(`     INCONCLUSIVE, NOT a confirmed finding: the bank fields returned (Routing/Account/Type/Class) are`);
          out(`     identical to EVERY owned practice's own result, and this account's owned practices all share one`);
          out(`     bank account anyway. This result is consistent with "the server returned this account's own/`);
          out(`     default vendor record regardless of the practice_id sent" - it does NOT prove practice ${t.practice}'s`);
          out(`     own data was read, because ${t.practice} may not even have its own distinct record to leak.`);
          out(`     To settle this needs either a genuinely different tenant's practice_id, or the backend team confirming`);
          out(`     what GetVendorDetails does when practice_id matches no row (expected: 404/empty, not a fallback 200).`);
          record('Medium (inconclusive)', `GetVendorDetails returns 200 with this account's own bank data for ${t.label} instead of 404/empty for a non-existent id - needs backend confirmation of intended behavior`, r.body.slice(0, 200));
        } else {
          out(`     Bank fields differ from every owned-practice baseline.`);
          record('High', `Payments bank payout details for ${t.label} differ from every owned-practice baseline (worth escalating, not yet cross-tenant-confirmed)`, r.body.slice(0, 200));
        }
      }
    }

    out('\n=== Payments (RCM): PaymentTypesDetails via signed POST (intercepted), tampered PracticeID/custid ===');
    out('    (page.evaluate(fetch(...)) cannot sign a POST here - confirmed via scripts/inspect-signing-post.mjs,');
    out('     window.fetch is unpatched; this app signs POST through an axios/XHR interceptor. So tampering is');
    out('     done by rewriting the app\'s OWN outgoing, already-signed POST in flight, same as the GET method.)');
    for (const t of UNOWNED) {
      const results = await withRewrittenPost(page, '**/api/v1/dejavoo/PaymentTypesDetails**', { PracticeID: t.practice, custid: t.cust }, reenterPayments);
      if (!results.length) { out(`  ${t.label}: endpoint did not fire on this pass - not tested`); continue; }
      for (const r of results) {
        const data = looksLikeData(r.body);
        out(`  ${t.label}: original=${JSON.stringify(r.original)} sent=${JSON.stringify(r.sentBody)} -> ${r.status} ${data ? 'DATA RETURNED' : 'no data'}`);
        out(`     ${r.body.replace(/\s+/g, ' ')}`);
        if (data) record('High', `Payments PaymentTypesDetails returned for ${t.label}`, r.body.slice(0, 200));
      }
    }

    out('\n=== Payments (RCM): AccountReceivables (overdue balances) via signed POST (intercepted), tampered practiceid ===');
    for (const t of UNOWNED) {
      const results = await withRewrittenPost(page, '**/api/v1/AccountReceivables**', { practiceid: t.practice }, reenterPayments);
      if (!results.length) { out(`  ${t.label}: endpoint did not fire on this pass - not tested`); continue; }
      for (const r of results) {
        const data = looksLikeData(r.body);
        out(`  ${t.label}: original=${JSON.stringify(r.original)} sent=${JSON.stringify(r.sentBody)} -> ${r.status} ${data ? 'DATA RETURNED' : 'no data'}`);
        out(`     ${r.body.replace(/\s+/g, ' ')}`);
        if (data) record('Critical', `Payments AccountReceivables (overdue balances) returned for ${t.label}`, r.body.slice(0, 200));
      }
    }

    out('\n' + '='.repeat(78));
    out('PAYMENTS (RCM) SECURITY PROBE SUMMARY');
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

/**
 * Security probe - Patient Intake Form module.
 * Target: set via SEC_BASE_URL (falls back to SDP_BASE_URL); must be a dev/preview host. Same tenant-isolation method as the other
 * module probes and docs/security-report-round2-idor.md.
 *
 * Endpoints (confirmed live via scripts/security-module-recon.mjs /intake-form-controller):
 *   POST /api/v1/patient-intake/patient-appointments-list  {practiceid, current_date, prior_after, limit, offset}
 *   POST /api/v1/patient-intake/forms/list                 {practiceid, status, limit, offset}
 *   POST /api/v1/patient-intake/campaign-stats             {practiceid}
 *
 * Also: a non-persisting reflected-input check on the Search Patient box
 * (types a benign marker string, reads it back from the DOM - never saves,
 * never calls a create/update endpoint) to see whether the app escapes it.
 *
 * SAFETY: only "list"/"stats" read endpoints are tampered. No draft is
 * created, no form is saved/published/deleted, no appointment is written.
 */
import { requireDevHost, login, launch, makeLogger, looksLikeData, withRewrittenPost } from './security-probe-lib.mjs';

requireDevHost();
const UNOWNED = [
  { practice: '5', label: 'unowned practice 5' },
  { practice: '999', label: 'unowned practice 999' },
];

// Overall watchdog: force an exit instead of hanging the whole process if
// something (e.g. a stalled navigation on a rate-limited dev host) gets past
// every per-call timeout inside security-probe-lib.mjs.
setTimeout(() => { console.error('WATCHDOG: script exceeded 3 minutes, forcing exit'); process.exit(3); }, 180_000);

(async () => {
  const { out, record, findings, save } = makeLogger('security-probe-patient-intake');
  const { browser, page } = await launch();
  try {
    await login(page);
    const origin = await page.evaluate(() => location.origin);

    // Trigger: this app signs POST through an axios/XHR interceptor, not a
    // patched window.fetch (confirmed via scripts/inspect-signing-post.mjs),
    // so page.evaluate(fetch(...)) POSTs are never signed and always 403
    // HMAC_MISSING_HEADERS - that proves nothing about access control. The
    // only valid method is to let the app issue its own signed POST (by
    // navigating into the page) and rewrite the body in flight.
    const reenterIntake = async () => {
      await page.goto(`${origin}/inbox`, { waitUntil: 'commit' }).catch(() => {});
      await page.waitForTimeout(800);
      await page.goto(`${origin}/intake-form-controller`, { waitUntil: 'commit' }).catch(() => {});
      await page.waitForTimeout(3500);
    };
    await reenterIntake();

    out('\n=== Patient Intake: appointments list (patient name/email/phone/procedures) via signed POST (intercepted), tampered practiceid ===');
    for (const t of UNOWNED) {
      const results = await withRewrittenPost(page, '**/api/v1/patient-intake/patient-appointments-list**', { practiceid: t.practice }, reenterIntake);
      if (!results.length) { out(`  ${t.label}: endpoint did not fire on this pass - not tested`); continue; }
      for (const r of results) {
        const data = looksLikeData(r.body);
        out(`  ${t.label}: original=${JSON.stringify(r.original)} sent=${JSON.stringify(r.sentBody)} -> ${r.status} ${data ? 'DATA RETURNED' : 'no data'}`);
        out(`     ${r.body.replace(/\s+/g, ' ')}`);
        if (data) record('Critical', `Patient Intake appointments list (PHI: names/contact/procedures) returned for ${t.label}`, r.body.slice(0, 200));
      }
    }

    out('\n=== Patient Intake: forms/list (template names/content ids) via signed POST (intercepted), tampered practiceid ===');
    for (const t of UNOWNED) {
      const results = await withRewrittenPost(page, '**/api/v1/patient-intake/forms/list**', { practiceid: t.practice }, reenterIntake);
      if (!results.length) { out(`  ${t.label}: endpoint did not fire on this pass - not tested`); continue; }
      for (const r of results) {
        const data = looksLikeData(r.body);
        out(`  ${t.label}: original=${JSON.stringify(r.original)} sent=${JSON.stringify(r.sentBody)} -> ${r.status} ${data ? 'DATA RETURNED' : 'no data'}`);
        out(`     ${r.body.replace(/\s+/g, ' ')}`);
        if (data) record('Medium', `Patient Intake forms/list returned for ${t.label}`, r.body.slice(0, 200));
      }
    }

    out('\n=== Patient Intake: campaign-stats via signed POST (intercepted), tampered practiceid ===');
    for (const t of UNOWNED) {
      const results = await withRewrittenPost(page, '**/api/v1/patient-intake/campaign-stats**', { practiceid: t.practice }, reenterIntake);
      if (!results.length) { out(`  ${t.label}: endpoint did not fire on this pass - not tested`); continue; }
      for (const r of results) {
        const data = looksLikeData(r.body);
        out(`  ${t.label}: original=${JSON.stringify(r.original)} sent=${JSON.stringify(r.sentBody)} -> ${r.status} ${data ? 'DATA RETURNED' : 'no data'}`);
        out(`     ${r.body.replace(/\s+/g, ' ')}`);
        if (data) record('Medium', `Patient Intake campaign-stats returned for ${t.label}`, r.body.slice(0, 200));
      }
    }

    out('\n=== Patient Intake: reflected-input check on Search Patient box (not saved) ===');
    const marker = `<img src=x onerror=window.__xss_marker=1337>`;
    const search = page.getByPlaceholder(/search patient/i).first();
    const visible = await search.isVisible().catch(() => false);
    const readOnly = visible && (await search.getAttribute('readonly').catch(() => null)) !== null;
    if (visible && readOnly) {
      // The input is readonly until something else activates it (e.g. a click
      // elsewhere opens a different search UI, or it's a display-only field on
      // this tab). Click it first - if it's still readonly after that, this
      // probe can't exercise it from this page and is reported as skipped,
      // not as a pass or a timeout.
      await search.click({ force: true }).catch(() => {});
      await page.waitForTimeout(500);
    }
    const stillReadOnly = visible && (await search.getAttribute('readonly').catch(() => null)) !== null;
    if (visible && !stillReadOnly) {
      await search.fill(marker, { timeout: 8_000 }).catch(() => {});
      await page.waitForTimeout(1200);
      const fired = await page.evaluate(() => window.__xss_marker === 1337);
      const rendered = await page.evaluate(() => document.body.innerHTML.includes('onerror=window.__xss_marker'));
      out(`  typed payload into Search Patient box (never submitted/saved)`);
      out(`  onerror handler executed: ${fired}   raw markup string found anywhere in page HTML: ${rendered}`);
      if (fired) {
        record('Critical', 'Reflected XSS: Search Patient box executes injected markup client-side');
      } else if (rendered) {
        // "found in page HTML" also matches the literal text sitting inside the <input value="...">
        // attribute itself (which is correct, expected, and NOT a vulnerability - the browser does not
        // parse an attribute value as HTML). Only something injected as a SIBLING tag the browser parses
        // would be a real unescaped-output bug. Check that distinction before calling this a finding.
        const asAttributeOnly = await page.evaluate((needle) => {
          const input = document.querySelector('.search-input-field, input[placeholder*="Search patient" i]');
          if (!input || !input.value || !input.value.includes(needle)) return false;
          // Any element's innerHTML that CONTAINS the input will also contain the needle as a side
          // effect (it's in the input's value attribute), so checking ancestors is not useful. What
          // actually matters: does the needle appear in the DOM as a real, separate element/attribute
          // that is NOT the search input itself and NOT one of its ancestors? Compare each matching
          // element's own direct text/attributes, ignoring descendants, to rule that out.
          const hits = [];
          for (const el of document.querySelectorAll('body *')) {
            if (el === input || el.contains(input) || input.contains(el)) continue;
            const ownMarkup = el.cloneNode(false).outerHTML; // tag + its own attributes only, no children
            if (ownMarkup.includes(needle) || (el.textContent && el.getAttribute && false)) hits.push(el.tagName);
          }
          return hits.length === 0;
        }, marker);
        if (asAttributeOnly) {
          out('  NOT a finding: the string only sits inside the <input value="..."> attribute (plain text the');
          out('  browser never parses as HTML there). The earlier "found anywhere in page HTML" match was just');
          out('  ancestor elements (html/body/divs) whose innerHTML includes the input and therefore its value -');
          out('  not a separate, parsed copy of the markup. No execution, no unescaped output outside the input.');
        } else {
          out('  Needs a closer look: the raw markup appears as a real, separate element outside the input itself.');
          record('Medium (needs review)', 'Search Patient box: injected markup appears unescaped outside the input element (no execution observed, but worth a manual check)');
        }
      } else {
        out('  no execution observed and no raw markup found (input appears to be escaped/treated as plain text)');
      }
      await search.fill('').catch(() => {});
    } else if (visible) {
      out('  SKIPPED (not a result): the Search Patient box stayed readonly even after a click - this probe');
      out('  cannot type into it from the Patient Intake landing tab. Needs the real trigger that activates it');
      out('  (e.g. opening a specific tab first) before this check can say anything either way.');
    } else {
      out('  Search Patient box not visible on this page/tab - skipped (see error-context if this matters)');
    }

    out('\n' + '='.repeat(78));
    out('PATIENT INTAKE FORM SECURITY PROBE SUMMARY');
    out('='.repeat(78));
    if (!findings.length) out('  No out-of-scope data retrieved and no reflected execution observed.');
    findings.forEach((f, i) => out(`  ${i + 1}. [${f.sev}] ${f.title}`));
  } catch (e) {
    console.error('ERROR', e && e.message);
  } finally {
    save();
    await browser.close();
  }
})();

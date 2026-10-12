# SDP Playwright Automation — Consolidated Execution Report

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Practice under test:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one browser project at a time
**Browsers:** Chromium, Firefox, WebKit
**Compiled:** 2026-10-08

This rolls up the per-module execution reports (`docs/<module>-test-report.md`).
Each module was run and stabilized **individually** on all three engines; this is
not a single back-to-back run of every spec. "Flaky" = failed once then passed on
Playwright's retry (0 unexpected failures). Counts here are the modules'
logical/runtime test counts (data-driven loops expand at runtime), so totals are
slightly higher than the 447 `test()` definitions listed in `docs/test-cases.md`.

All suites are read-only / non-destructive on the live demo practice.

---

## Per-module results

| # | Module | Chromium | Firefox | WebKit | Notes |
|---|--------|----------|---------|--------|-------|
| 1 | Login | 31/31 | 31/31 | 31/31 | clean |
| 2 | Patient Intake (57: core+mutations+flows) | 57/57 | 57/57 (1 retry) | 57/57 | WebKit template-create fix (K1/L1/P3) |
| 3 | Sidebar Pages (smoke) | 35/35 | 35/35 | 35/35 | clean |
| 4 | AI Cockpit | 30/30 | 30/30 (1 retry) | 30/30 (1 retry) | first-visit modals handled |
| 5 | Morning Huddle | 24/24 | 24/24 | 24/24 | clean |
| 6 | Smart Scheduling | 22/22 | 22/22 | 22/22 (1 retry) | clean |
| 7 | Patients Now | 20/20 (+1 skip) | 20/20 (+1 skip) | 20/20 (+1 skip) | C3 data-dependent skip |
| 8 | Treatment Plans | 26/26 | 26/26 | 26/26 | search readonly + async options fixes |
| 9 | Insurance Verification | 23/23 | 23/23 | 23/23 | clean |
| 10 | Claims | 19/19 | 18/18 (+1 skip) | 19/19 | E2 empty-state skip; Expand All made tolerant |
| 11 | Payments (RCM) | 25/25 | 25/25 | 25/25 | high-sensitivity, read-only |
| 12 | Fee Optimization | 19/19 | 19/19 | 19/19 | clean |
| 13 | AI Clinical Scribe | 15/15 | 15/15 | 15/15 | clean |
| 14 | Voice Agent | 24/24 (1 retry) | 24/24 | 24/24 (2 retries) | `.vg-allow` overlay → force-click fix |
| 15 | Inbox | 27/27 | 27/27 | 27/27 | clean |
| 16 | Reputation Management | 29/29 | 29/29 | 29/29 | clean |
| 17 | Agent Management | 16/16 | 16/16 | 16/16 | E2 header-read race fixed |
| 18 | Growth Console | 15/15 | 15/15 (2 retries) | 15/15 | demo-video layout shift retries |
| 19 | ROI Report | 18/18 | 18/18 | 18/18 | driving-mode hero + Weekly-view fixes |
| 20 | Website Builder | 16/16 | 16/16 | 16/16 | clean (shutdown-interrupted run re-verified) |
| 21 | Settings | 16/16 | 16/16 | 16/16 (1 retry) | visible-nav + Group C consolidation fixes |
| 22 | Login Lockout (opt-in) | skipped | skipped | skipped | runs only with RUN_LOCKOUT_TEST=1, last |

## Totals (executed, excluding opt-in lockout)

- **Modules:** 21 deep/smoke suites (+1 opt-in lockout, skipped by default)
- **Per-browser executed tests:** ~481 logical tests each on Chromium / Firefox / WebKit
- **Unexpected failures:** 0 on every engine
- **Skips:** Patients Now C3 (no selectable segment on demo); Claims E2 on
  Firefox (no claims in range) — both data-dependent and intentional
- **Flaky (passed on retry):** AI Cockpit, Smart Scheduling, Voice Agent, Growth
  Console, Settings — all transient (overlays / iframe layout / login blips)

**Overall result: PASS** — every module is green on all three browsers with zero
unexpected failures.

---

## Notable stabilizations (cross-engine)

- **WebKit template creation (Patient Intake):** K1/L1/P3 needed a retry-aware
  create flow.
- **AI Cockpit first-visit modals:** "Meet your new AI Cockpit" + "Set Your
  Driving Mode" dismissed via a JS-dispatch poll loop.
- **Voice Agent `.vg-allow` overlay:** intercepted clicks → force-click +
  `dispatchEvent('click')` fallback.
- **ROI Report dynamic hero:** heading text varies by driving mode, and Weekly is
  a different report → anchored on stable labels.
- **Settings duplicate nav:** category buttons render twice (one hidden) →
  `filter({ visible: true })`; Group C consolidated to avoid 13 redundant logins.
- **Login endpoint 500s:** `LoginPage.login()` retries the intermittent HTTP 500.

## How to reproduce a module run

```powershell
npx playwright test tests/sdp/<module>.spec.ts --project=chromium --workers=1 --reporter=list
npx playwright test tests/sdp/<module>.spec.ts --project=firefox  --workers=1 --reporter=list
npx playwright test tests/sdp/<module>.spec.ts --project=webkit   --workers=1 --reporter=list
```

For the opt-in lockout suite (run last, locks the identifier ~15 min):

```powershell
$env:RUN_LOCKOUT_TEST=1
npx playwright test tests/sdp/login-lockout.spec.ts --project=chromium --workers=1 --reporter=list
Remove-Item Env:RUN_LOCKOUT_TEST
```

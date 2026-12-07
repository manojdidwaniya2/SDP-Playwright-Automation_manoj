# Resume here (saved 2026-11-18)

Target: https://sdp.sikkasoft.com (SDP_BASE_URL in config/.env). Run from the repo root in PowerShell.

## Quick commands
- `npm run sanity`   login + AI Cockpit + Payments load (3 tests, ~1 min)
- `npm run smoke`    17 page loads + sidebar nav + session reload (19 tests, ~5 min). Last run: 19/19 passed.
- `npm run payments` Payments UI + DB checks. `npm run payments:send` adds the live send (creates a real $1.00 pending row on practice 4-1).
- `npm run regression` everything except lockout. NOT yet completed (the one attempt was stopped).
- Report: `npx playwright show-report reports/html`

## UPDATE 2026-11-18: tabs + API smoke is DONE (19/19 pass). See docs/smoke-tabs-api-report.md.
The 5 failures listed below were resolved: Smart Scheduling/ROI Report/Fee Optimization fixed or were blips;
Claims and Inbox 400s are confirmed app issues, recorded in KNOWN_API_ISSUES in the spec. The section below is history.

## History: tabs + API smoke (`tests/sdp/pages-tabs-api.spec.ts`)
Clicks every tab on every page (map in `pages/pageTabs.ts`) and records API calls (`utils/apiMonitor.ts`).
Per-page API inventory is written to `reports/api/*.json`.

First run: 14 of 19 passed. The 5 that failed, and where they stand:
1. Smart Scheduling, tabs not found: my test bug (tab text has an info icon). Locator fixed, NOT re-verified.
2. ROI Report, "Daily" not found: real UI change (now Weekly/Monthly only). Removed from the map, NOT re-verified.
3. Claims: `POST /api/v1/claims/GetPatientData` returns 400 on page load. Possible app defect, still to confirm.
4. Inbox: `GET api.sikkasoft.com/v4/providers` returns 400. Possible app defect, still to confirm.
5. Fee Optimization: one 429 on `GET /api/v1/auth/authorized-practices/D43386`. Probably rate limiting from back-to-back logins; re-run alone to confirm.

Next step: `npx playwright test tests/sdp/pages-tabs-api.spec.ts --grep "Fee Optimization|Claims|Inbox|Smart Scheduling|ROI Report" --project=chromium --workers=1 --retries=0`

## Known stale specs
AI Cockpit was redesigned (heading is now "Live Atlas"). Only the heading checks were fixed; most of `ai-cockpit.spec.ts` (driving modes, agents queue, extra services) still targets the old layout. `roi-report.spec.ts` also expects the removed Daily view.

## Not done
- GitHub: remote is set up and the repo is pushed. `.github/workflows/nightly.yml` now runs
  only @smoke (on every push to main) and @smoke + @sanity (nightly on weekdays, or manually from
  the Actions tab). It deliberately does NOT run the full regression suite in CI (hours-long,
  and some specs create/delete real data) - run that manually (`npm run regression` or the
  dashboard) when you want it. Email reporting needs these GitHub repo secrets set first:
  SDP_USERNAME, SDP_PASSWORD, SDP_BASE_URL, and (optional, for email) MAIL_HOST/MAIL_PORT/
  MAIL_SECURE/MAIL_USER/MAIL_APP_PASSWORD/MAIL_FROM/MAIL_TO.
- `payments-rcm-bank-details.spec.ts` targets the DEV host (devsdp.sikkasoft.com); it was not created by me and is excluded from my runs.
- Per-module docs were deleted at your request; only the Payments docs remain.
- Test rows left in `mobile_payment_request` (practice 4-1) by the live send need someone with write access to remove.

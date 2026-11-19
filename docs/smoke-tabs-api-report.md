# Smoke: every page, every tab, every API

**Target:** https://sdp.sikkasoft.com (practice 4-2, amazing dental - 3)
**Spec:** `tests/sdp/pages-tabs-api.spec.ts` (tags `@smoke @api`) · **Browser:** Chromium · retries=1
**Run:** 2026-11-18 · **Duration:** 10.0 min

## Result: 19 of 19 pages pass (18 first time, 1 on retry)

Each test logs in, opens the page, clicks every tab or view toggle on it, and records every SDP API call made
along the way. A page fails if a tab is missing or a call errors, unless that call is one of the two known
issues below.

- **Pages tested:** 19
- **Tabs / toggles clicked:** 68 (none missing)
- **API checks:** 309 (one per endpoint per page; shared endpoints such as `plot_data` count once on each page)
- **New API errors:** 0
- **Known API issues:** 2 (listed below, shown as annotations in the HTML report)

## Per page

| Page | Tabs clicked | Endpoints | Slowest call | API errors |
|---|---|---|---|---|
| AI Cockpit | 0 | 17 | 1.1s practice_branding | none |
| Morning Huddle | 3 | 9 | 1.6s touch-login | none (see flaky note) |
| Smart Scheduling | 2 | 20 | 4.7s sdpgeneralsetting/get | none |
| Patients Now | 0 | 15 | 0.6s plot_data | none |
| Treatment Plans | 0 | 12 | 5.1s procedure-categories | none |
| AI Clinical Scribe | 3 | 9 | 0.8s sdp-subscription | none |
| Insurance Verification | 0 | 11 | 0.7s sdp-subscription | none |
| Claims | 3 | 14 | 1.1s plot_data | **400 claims/GetPatientData** (known) |
| Payments (RCM) | 0 | 19 | 1.4s visit-tracker/log | none |
| Fee Optimization | 0 | 13 | 0.7s plot_data | none |
| Voice Agent | 3 | 19 | 5.1s GetFirstFSDDate | none |
| Inbox | 13 | 18 | 0.7s plot_data | **400 v4/providers** (known) |
| Patient Intake | 6 | 16 | 1.0s forms/list | none |
| Reputation Management | 6 | 10 | 0.9s touch-login | none |
| Agent Management | 5 | 12 | 0.9s plot_data | none |
| Growth Console | 0 | 11 | 1.0s visit-tracker/log | none |
| ROI Report | 2 | 13 | 1.8s GetROIReportDrilldown | none |
| Website Builder | 8 | 26 | 0.9s plot_data | none |
| Settings | 14 | 45 | 1.9s authorized-practices | none |

## Findings

### Known API issues (reported, not hidden)
1. **Claims: `POST /api/v1/claims/GetPatientData` returns HTTP 400** on page load. Response:
   `"No Data found within the specified dates"`. The demo practice has no claims in the 7-day range, and this
   endpoint reports an empty result as an error. Other empty endpoints return 204. Request sent:
   `{practice_id: "4-2", from_date: "2026-11-12", to_date: "2026-11-19"}`.
2. **Inbox: `GET api.sikkasoft.com/v4/providers?practice_id=4-2&limit=NaN` returns HTTP 400.** This is a
   front-end bug: the UI sends the text `NaN` as the `limit`. Response: `"limit parameter is invalid"`.
   The page still renders, but whatever uses the provider list is not getting it.

Both are matched by exact endpoint and status in `KNOWN_API_ISSUES`. If either changes status, or any other call
errors, the test fails. Remove an entry once the app is fixed.

### Intermittent
- **Morning Huddle** failed its first attempt with `HTTP 503` on `POST /api/v1/visit-tracker/log` (the app's own
  usage logging) during all three tabs, then passed on retry. Worth watching; not seen on other runs.
- An earlier run saw one `HTTP 429` on `GET /api/v1/auth/authorized-practices/D43386` and one login-page timeout.
  Both look like rate limiting or a network blip from many back-to-back logins, and neither repeated.

### Slow calls (no threshold is enforced)
Treatment Plans `procedure-categories` 5.1s, Voice Agent `GetFirstFSDDate` 5.1s, Smart Scheduling
`sdpgeneralsetting/get` 4.7s. Everything else is under 2 seconds.

## What this does not cover
- **Pages with 0 tabs clicked** either have no tabs (Treatment Plans, Insurance, Payments, Fee Optimization,
  Growth Console, AI Cockpit) or only controls I chose not to click. Patients Now has automation ON/OFF switches
  and the AI Cockpit has safety-ladder and driving-mode controls; these change practice behaviour, so they are
  never clicked.
- **Status codes only.** It checks that calls return a successful status, not that the response data is correct.
  Response-body checks (and direct API calls without the UI) have not been built.
- **Chromium only** for this spec. Firefox and WebKit have not been run for it.
- **Demo data:** several pages are empty, so an endpoint can return success while a populated practice would
  hit different code paths.

## Re-run
```powershell
npx playwright test tests/sdp/pages-tabs-api.spec.ts --project=chromium --workers=1 --retries=1
npx playwright show-report reports/html
```
Per-page API inventories are written to `reports/api/<page>.json`.

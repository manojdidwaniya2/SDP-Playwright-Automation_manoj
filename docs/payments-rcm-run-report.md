# Payments (RCM) — Test Run Report

**Page:** Payments (RCM) (`/payments`)
**Specs run:** `payments.spec.ts`, `payments-db.spec.ts`, `payments-send.spec.ts`
**Browser:** Chromium · `--workers=1` · retries=1
**DB:** MySQL `d43386` (reachable), read-only verification
**Date:** 2026-10-15

## Summary

| Metric | Result |
|--------|--------|
| Total tests | **34** |
| Passed | **34** |
| Failed | **0** |
| Skipped | 0 |
| Duration | ~8.7 min |

**Result: PASS — 34/34 green**, including the live send + database verification.

## Breakdown by spec / group

### UI suite — `payments.spec.ts` (29)
- **A — Access & Page Load (3):** auth gate, authenticated load, subtitle.
- **B — Header (3):** heading, How to Setup, Configure.
- **C — AR Balance filter (2):** combobox present, options + stability.
- **K — AR Balance & Bill Type filters (4):** *(requested cases 1 & 4)*
  - K1 changing "Consider AR Balance From" reflects the new selection
  - K2 switching the AR window re-renders the A/R region
  - K3 "Exclude Bill Types" control present with options
  - K4 selecting a bill type to exclude keeps the page stable
- **D — KPI Stat Cards (3):** Payments Today, Total A/R, Payment Plans Active.
- **E — Checkout panel (5):** heading, read-only search, detail labels, disabled
  Amount Due, payment-method buttons (not clicked).
- **F — RCM Operations (3):** headings, Preview (not clicked), AR Bulk (not clicked).
- **G — Transactions modal (2):** open, close.
- **H — How to Setup modal (2):** open, close.
- **I — Configure navigation (1):** Configure → `/settings`.
- **J — Navigation (1):** AI Cockpit.

### DB-backed suite — `payments-db.spec.ts` (4)
- **DB-B1 (case 3):** UI Exclude Bill Types == `SELECT DISTINCT BT FROM patient WHERE practiceid=?`.
- **DB-D1 (case 3, per practice):** switch practice via the home-page selector →
  Exclude Bill Types updates to that practice's DB bill types.
- **DB-E1 (case 2):** a patient from another practice does not appear in this
  practice's Checkout search (data isolation).
- **DB-C1:** `patient_portal_msgs` queryable + practice-scoped.

### Live send + DB verify — `payments-send.spec.ts` (1, opt-in)
- **DB-F1 (case 5):** selected practice **4-1** via the dropdown, searched
  "Allen Allowed", entered $1.00, Text2Pay → template → Save & Continue → Send
  (`POST /api/v1/dejavoo/PaymentwithText2Pay`), then verified a NEW
  `mobile_payment_request` row for the practice/patient/amount.

## Database verification evidence

The send test created real rows in `mobile_payment_request` (practice 4-1,
patient 11 "Allen Allowed", $1.00, status pending):

| mpr_id | practice_id | patient | amount | status | inserted |
|--------|-------------|---------|--------|--------|----------|
| 972 | 4-1 | Allen Allowed (11) | 1.00 | pending | 2026-10-15 05:17 |
| 971 | 4-1 | Allen Allowed (11) | 1.00 | pending | 2026-10-14 12:26 |
| 970 | 4-1 | Allen Allowed (11) | 1.00 | pending | 2026-10-14 12:24 |

Distinct bill types verified per practice (case 3 ground truth):
`4-2 → [40-Standard, manoj]`, `4-1 → [40-Standard]`,
`2 → [1-Standard Billing - finance charges]`.

## Fixes applied during this run

- **Configure button locator drift:** the page now has two "Configure" buttons
  (header "Configure" + new "Configure Templates"), causing a strict-mode
  violation on B3/I1. Fixed by targeting the header button via its title
  (`button[title="Open Payments (RCM) settings"]`). Re-verified green.

## Notes

- The send test is opt-in (`RUN_PAYMENT_SEND=1`) + DB-gated, and ran against the
  confirmed test practice/patient. It created real pending payment-request rows
  (mpr_id 970–972) on practice 4-1 — expected for a genuine end-to-end send.
- Individual sends write to `mobile_payment_request` (not `patient_portal_msgs`).
- On practice `2` the send is backend-gated (no row created, no error shown) —
  flagged previously as a possible UX gap.

## How to reproduce

```powershell
# Non-destructive (UI + DB):
npx playwright test tests/sdp/payments.spec.ts tests/sdp/payments-db.spec.ts --project=chromium --workers=1

# Including the live send (opt-in):
$env:RUN_PAYMENT_SEND=1
npx playwright test tests/sdp/payments.spec.ts tests/sdp/payments-db.spec.ts tests/sdp/payments-send.spec.ts --project=chromium --workers=1
Remove-Item Env:RUN_PAYMENT_SEND
```

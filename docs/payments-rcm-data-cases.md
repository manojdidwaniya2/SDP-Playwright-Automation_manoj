# Payments (RCM) — Data-Driven & DB-Backed Cases

**Page:** Payments (RCM) (`/payments`)
**Specs:** `tests/sdp/payments.spec.ts` (Group K), `tests/sdp/payments-db.spec.ts`,
`tests/sdp/payments-send.spec.ts`
**Page object:** `pages/PaymentsPage.ts` (+ `BasePage.selectPractice`)
**DB helper:** `utils/db.ts` (read-only, SELECT-only, fail-soft)
**Browsers:** Chromium, Firefox, WebKit

These cover the five requested Payments RCM scenarios. The practice is always
switched via the **home-page practice selector** (`.practice-selector-trigger`),
not a URL/param hack.

## Data source

- **DB:** MySQL at `DB_HOST` (AWS-internal; reachable from the VPN/VPC), master
  `D43386`. Credentials live in `config/.env` (git-ignored). The suite SKIPS
  automatically if the DB is unset/unreachable.
- Billtype column on `patient` is **`BT`**.
- Individual payment-request sends land in **`mobile_payment_request`**
  (`practice_id`, `patient_id`, `transaction_amount`, …), NOT `patient_portal_msgs`
  (that table is for campaign/bulk outreach).

## Case mapping

| # | Requested case | Test(s) | How it's verified |
|---|----------------|---------|-------------------|
| 1 | AR Balance dropdown changes data | K1, K2 | Select each "Consider AR Balance From" option; selection + A/R region re-render |
| 2 | Other-practice patient shows $0 / not found | DB-E1 | A DB-sourced patient from practice 4-1 does not appear in 4-2's Checkout search (isolation) |
| 3 | Exclude Bill Types = DISTINCT BT for selected practice | DB-B1, DB-D1 | UI options == `SELECT DISTINCT BT FROM patient WHERE practiceid=?`; per-practice after switching via the selector |
| 4 | Selecting a bill type changes data | K4 | Exclude a bill type; page re-filters and stays stable |
| 5 | Send request from UI → row in DB | DB-F1 (opt-in) | Full send flow, then a new `mobile_payment_request` row for the practice/patient/amount |

## Case 5 — the real send flow (discovered live)

The individual send is multi-step (the UI does **not** send on the first click):

1. Search patient → select from results
2. Enter **Amount Due**
3. Click **Text2Pay / Email2Pay** → reveals **Send Payment Link**
4. Click **Send Payment Link** → opens **Select Template**
5. Pick a template (**Default - Send Payment Link**) → **Save & Continue**
6. **Confirm Agent** step → **Send** → fires `POST /api/v1/dejavoo/PaymentwithText2Pay`
7. A new `mobile_payment_request` row is written (verified by DB poll)

### Safety / gating for case 5
- `payments-send.spec.ts` is **double-gated**: skips unless the DB is reachable
  AND `RUN_PAYMENT_SEND=1` is set. It is **not** part of normal runs.
- It runs only against the designated **test practice** (default `4-1`) and a
  test patient (default "Allen Allowed", valid test email), selected via the
  real practice dropdown.

### How to run case 5
```powershell
$env:RUN_PAYMENT_SEND=1
npx playwright test tests/sdp/payments-send.spec.ts --project=chromium --workers=1 --reporter=list
Remove-Item Env:RUN_PAYMENT_SEND
```

## Findings worth noting

- **Case 5 table correction:** the original premise targeted `patient_portal_msgs`;
  individual sends actually write to `mobile_payment_request`. Verified live
  (mpr_id 970/971 created by test runs for Allen Allowed / 4-1 / $1.00).
- **Practice-2 send is gated:** on practice `2`, "Send Payment Link" renders
  enabled but the backend send is blocked (payment processor not onboarded;
  "Payment writeback disabled"), so no row is created and no error is shown to
  the user — a possible UX gap worth raising with the product team.

## How to run the non-destructive data cases
```powershell
# UI data-change cases (1 & 4)
npx playwright test tests/sdp/payments.spec.ts -g "Group K" --project=chromium --workers=1

# DB-backed cases (2 & 3) — skips if DB unreachable
npx playwright test tests/sdp/payments-db.spec.ts --project=chromium --workers=1
```

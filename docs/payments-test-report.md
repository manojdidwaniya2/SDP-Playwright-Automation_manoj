# Payments (RCM) — Test Execution Report

**Page:** Payments (RCM) (`/payments`)
**Spec:** `tests/sdp/payments.spec.ts`
**Page object:** `pages/PaymentsPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-06

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 25    | 25     | 0      | 0       | 0     |
| Firefox  | 25    | 25     | 0      | 0       | 0     |
| WebKit   | 25    | 25     | 0      | 0       | 0     |
| **Total**| **75**| **75** | **0**  | **0**   | **0** |

All 25 cases pass on all three browsers. Full green, no skips, no flakes, clean
first run on every browser.

## Coverage by group

- **A — Access & Page Load (3):** auth gate, authenticated load, subtitle.
- **B — Header (3):** heading, How to Setup, Configure.
- **C — AR Balance filter (2):** combobox present, 5 options + select-stability.
- **D — KPI Stat Cards (3):** Payments Today, Total A/R, Payment Plans Active (+ sub-labels).
- **E — Checkout panel (5):** heading, read-only patient search, detail labels,
  disabled Amount Due, payment-method buttons (Card disabled; others present, not clicked).
- **F — RCM Operations / safety (3):** headings, Preview (not clicked),
  AR Bulk Payment Request (not clicked).
- **G — Transactions modal (2):** open, close.
- **H — How to Setup modal (2):** open, close.
- **I — Configure navigation (1):** Configure → `/settings`.
- **J — Navigation (1):** AI Cockpit button.

## Safety notes

Because this is a live payment-collection page, the suite was designed to touch
nothing that could move money or message a patient:

- Payment-method buttons (ACH / Bank Transfer, Payment Plan, Text2Pay/Email2Pay)
  are verified by presence only.
- **Preview** and **AR Bulk Payment Request** are verified by presence only — the
  latter would send real payment requests to patients.
- The Amount Due field is never typed into (and is disabled with no patient).
- The patient search is read-only; no patient is selected, so no checkout context
  is ever populated.

Read-only interactions used: opening/closing the How to Setup and Transaction
History modals, changing the AR-balance filter (display-only), and navigating via
Configure (to `/settings`, no edits).

## Observations

1. **Configure is a navigation, not a modal** — routes to `/settings`
   (consistent with Insurance Verification and Claims).
2. **Patient search is read-only** (opens a picker), matching the Insurance page
   pattern; the Claims search was the editable exception.
3. **Zero-data demo state:** $0.00 payments today, 0 active plans. Tests assert
   structure/labels so they remain stable as data changes.

## How to re-run

```powershell
# Single browser
npx playwright test tests/sdp/payments.spec.ts --project=chromium --workers=1 --reporter=list

# Cross-browser (one project at a time recommended)
npx playwright test tests/sdp/payments.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/payments.spec.ts --project=webkit  --workers=1
```

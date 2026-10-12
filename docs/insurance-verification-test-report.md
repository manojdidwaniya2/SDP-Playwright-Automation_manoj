# Insurance Verification — Test Execution Report

**Page:** Insurance Verification (`/insurance`)
**Spec:** `tests/sdp/insurance-verification.spec.ts`
**Page object:** `pages/InsuranceVerificationPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-05

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 23    | 23     | 0      | 0       | 0     |
| Firefox  | 23    | 23     | 0      | 0       | 0     |
| WebKit   | 23    | 23     | 0      | 0       | 0     |
| **Total**| **69**| **69** | **0**  | **0**   | **0** |

All 23 cases pass on all three browsers. Full green, no skips, no flakes, first
run clean on every browser.

## Coverage by group

- **A — Access & Page Load (3):** auth gate, authenticated load, subtitle.
- **B — Header (3):** heading, How to Setup, Configure.
- **C — KPI Stat Cards (3):** Total / Verified / Needs Attention (+ helper text).
- **D — Today's Appointments (4):** heading, date range, All toggle, results/empty-state region.
- **E — Status filter & search (4):** combobox present, 7 status options, select-stability, read-only search.
- **F — Actions / safety (4):** Verify (not clicked), Retry Writeback (not clicked),
  Export PDF (not triggered), History toggle.
- **G — Configure navigation (1):** Configure → `/settings`.
- **H — Navigation (1):** AI Cockpit button.

## Notes & observations

1. **"Configure" is a navigation, not a modal.** Clicking it routes to
   `/settings`. The test asserts the URL change only and makes no settings edits.

2. **Search field is read-only.** It opens a patient/plan picker rather than
   accepting free text, so E4 asserts presence + the `readonly` attribute.

3. **History is an inline toggle.** It swaps the appointments list for a
   "Verification History" panel (heading level 5, "No on-the-fly verifications
   yet" on the demo) and toggles back; no data is created.

4. **Zero-data demo state.** The practice currently has 0 appointments, so most
   status-filter options are disabled and the panel shows an empty-state. Tests
   assert structure/labels rather than counts, so they stay stable as data changes.

No destructive actions were taken: Verify, Retry Writeback, and Export PDF are
verified by presence only.

## How to re-run

```powershell
# Single browser
npx playwright test tests/sdp/insurance-verification.spec.ts --project=chromium --workers=1 --reporter=list

# Cross-browser (one project at a time recommended)
npx playwright test tests/sdp/insurance-verification.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/insurance-verification.spec.ts --project=webkit  --workers=1
```

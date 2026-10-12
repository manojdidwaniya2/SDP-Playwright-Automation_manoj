# ROI Report — Test Execution Report

**Page:** ROI Report (`/roi-report`)
**Spec:** `tests/sdp/roi-report.spec.ts`
**Page object:** `pages/RoiReportPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-06

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 18    | 18     | 0      | 0       | 0     |
| Firefox  | 18    | 18     | 0      | 0       | 0     |
| WebKit   | 18    | 18     | 0      | 0       | 0     |
| **Total**| **54**| **54** | **0**  | **0**   | **0** |

All 18 cases pass on all three browsers after stabilization.

## Coverage by group

- **A — Access & Page Load (3)**
- **B — Header / hero (2):** hero heading, practice name.
- **C — View toggle & Export (3):** Daily, Weekly round-trip, Export PDF (not triggered).
- **D — Yesterday's ROI cards (4):** Production booked, Collected, Chairs filled, Needs follow-up.
- **E — Report sections (3):** Yesterday's ROI, What the AI did, Needs your team today.
- **F — Config deep-links (2):** Email Alerts, ROI Report settings.
- **G — Navigation (1):** AI Cockpit.

## Findings & fixes during stabilization

1. **Hero heading is driving-mode dependent.** The Daily hero reads "Yesterday,
   your practice ran itself." in Full Self-Driving but "Here's what was
   recommended yesterday." in Recommendation mode. The initial page-load anchor
   on the fixed hero text hung and failed A1. Fixed by anchoring load on the
   stable "Morning Meeting Report" label and matching the hero with a regex
   covering both variants.

2. **Weekly is a different report.** Clicking "Weekly" replaces the Morning
   Meeting Report (incl. its label) with an "ROI Report" / "Source Data
   Breakdown" view. C2 initially re-asserted the Daily label after switching and
   failed; fixed to assert the "ROI Report" h2 in Weekly, then confirm the Daily
   label returns after switching back.

## Safety notes

- **Export PDF** verified by presence only; the download is never triggered.
- The "Settings →" deep-links are verified by presence only and never followed,
  so no settings screen is entered or changed.

## How to re-run

```powershell
npx playwright test tests/sdp/roi-report.spec.ts --project=chromium --workers=1 --reporter=list
npx playwright test tests/sdp/roi-report.spec.ts --project=firefox  --workers=1 --reporter=list
npx playwright test tests/sdp/roi-report.spec.ts --project=webkit   --workers=1 --reporter=list
```

# Treatment Plans — Test Execution Report

**Page:** Treatment Plans (`/treatment`, heading "Treatment Plan Analysis")
**Spec:** `tests/sdp/treatment-plans.spec.ts`
**Page object:** `pages/TreatmentPlansPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-05

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 26    | 26     | 0      | 0       | 0     |
| Firefox  | 26    | 26     | 0      | 0       | 0     |
| WebKit   | 26    | 26     | 0      | 0       | 0     |
| **Total**| **78**| **78** | **0**  | **0**   | **0** |

All 26 cases pass on all three browsers. Full green, no skips.

## Coverage by group

- **A — Access & Page Load (3):** auth gate, authenticated load, subtitle.
- **B — Header (3):** heading text, How to Use button, practice name.
- **C — KPI Stat Cards (4):** Open Treatment Value, Unscheduled > 30 days,
  Case Acceptance (MTD), Scheduling in Progress.
- **D — Treatment Funnel (7):** funnel heading + 6 stages (Created, Scheduled,
  Unscheduled, Completed, Rejected, Referred).
- **E — High-Value Opportunities (5):** heading, read-only search, Category
  select (17 options), category change stability, Edit Filters panel.
- **F — Actions / safety (2):** Send Follow-Up present (not clicked), Export CSV
  present (download not triggered).
- **G — How to Use Modal (1):** open and close.
- **H — Navigation (1):** AI Cockpit button.

## Findings & fixes during stabilization

1. **Search input is read-only.** The live DOM shows
   `<input readonly class="search-input-field">`; clicking it opens a
   patient/plan picker rather than accepting free text. The original E2 attempted
   `fill()` and timed out ("element is not editable"). Fixed by asserting
   visibility + the `readonly` attribute instead of typing.

2. **Category options populate asynchronously.** The native `<select>` (17 ADA
   procedure-code ranges) only has its `<option>` list after the opportunities
   data loads. The first E3 run read 0 options. Fixed in the page object with a
   `waitForFunction` poll until `select.options.length > 1` before reading
   `allInnerTexts()`.

No destructive actions were taken: Send Follow-Up and Export CSV are verified by
presence only, and value/percent/count assertions were avoided in favor of
structural/label assertions.

## How to re-run

```powershell
# Single browser
npx playwright test tests/sdp/treatment-plans.spec.ts --project=chromium --workers=1 --reporter=list

# Cross-browser (one project at a time recommended)
npx playwright test tests/sdp/treatment-plans.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/treatment-plans.spec.ts --project=webkit  --workers=1
```

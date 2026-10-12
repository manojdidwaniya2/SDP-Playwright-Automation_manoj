# Reputation Management — Test Execution Report

**Page:** Reputation Management (`/reputation-management`)
**Spec:** `tests/sdp/reputation-management.spec.ts`
**Page object:** `pages/ReputationManagementPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-06

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 29    | 29     | 0      | 0       | 0     |
| Firefox  | 29    | 29     | 0      | 0       | 0     |
| WebKit   | 29    | 29     | 0      | 0       | 0     |
| **Total**| **87**| **87** | **0**  | **0**   | **0** |

All 29 cases pass on all three browsers. Full green, no skips, no flakes, clean
first run on every browser.

## Coverage by group

- **A — Access & Page Load (3)**
- **B — Header (3):** heading, Demo badge, How it works.
- **C — KPI Stat Cards (6):** Average Rating, Reviews, Response Rate, Avg Response
  Time, 4+ Star Reviews, Negative Backlog.
- **D — Tabs (4):** Dashboard, Review Inbox, switch stability both directions.
- **E — Filters (2):** Period, Platform.
- **F — Charts (3):** Rating Trend, Distribution by Platform, Review Insights.
- **G — Chart toggles (4):** By Sentiments/By Ratings, Complaint Topics/Keywords
  + toggle stability.
- **H — Safety (1):** Create Business never clicked.
- **I — How it works modal (2):** open, close.
- **J — Navigation (1):** AI Cockpit.

## Safety notes

- **Create Business** creates a business profile for the practice — verified by
  presence only, never clicked.
- The Review Inbox tab is opened to confirm it loads, but **no review is
  responded to**.
- All chart toggles and filters are display-only.

## Observations

1. This is a **data-rich demo dashboard** (seeded ratings/reviews/charts) carrying
   a "Demo" badge. Tests assert labels and chart headings, not the seeded numbers.
2. Ran directly with the list reporter on all three browsers (background JSON runs
   have been unreliable this session).

## How to re-run

```powershell
npx playwright test tests/sdp/reputation-management.spec.ts --project=chromium --workers=1 --reporter=list
npx playwright test tests/sdp/reputation-management.spec.ts --project=firefox  --workers=1 --reporter=list
npx playwright test tests/sdp/reputation-management.spec.ts --project=webkit   --workers=1 --reporter=list
```

# Inbox — Test Execution Report

**Page:** Inbox (`/inbox`)
**Spec:** `tests/sdp/inbox.spec.ts`
**Page object:** `pages/InboxPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-06

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 27    | 27     | 0      | 0       | 0     |
| Firefox  | 27    | 27     | 0      | 0       | 0     |
| WebKit   | 27    | 27     | 0      | 0       | 0     |
| **Total**| **81**| **81** | **0**  | **0**   | **0** |

All 27 cases pass on all three browsers. Full green, no skips, no flakes, clean
first run on every browser.

## Coverage by group

- **A — Access & Page Load (3)**
- **B — Header (3):** heading, Write-back Controls, How to Use.
- **C — Category buttons (7):** 6 categories + switch-stability.
- **D — Status tabs (6):** 5 tabs + switch-stability.
- **E — Message table (3):** table, columns, write-back info bar.
- **F — Patient Intake category (1):** Sent/Received tabs.
- **G — Safety (1):** Write-back Controls never clicked.
- **H — How to Use modal (2):** open, close.
- **I — Navigation (1):** AI Cockpit.

## Safety notes

- **Write-back Controls** can enable automatic PMS write-back — verified by
  presence only, never clicked.
- Per-row confirm/reschedule/decline actions write to the PMS — never exercised.
- The demo practice has auto write-back disabled and empty category tables; tests
  assert structure/labels so they remain stable as messages arrive.

## Observations

1. The existing `InboxPage.ts` (a thin stub from early smoke work) was expanded
   into a full page object with categories, status tabs, table, and modal support.
2. **Background JSON runs produced an empty log for Firefox** (0 bytes) as seen
   earlier with WebKit; re-running with the list reporter gave clean results.
   WebKit was run directly with the list reporter from the start.

## How to re-run

```powershell
npx playwright test tests/sdp/inbox.spec.ts --project=chromium --workers=1 --reporter=list
npx playwright test tests/sdp/inbox.spec.ts --project=firefox  --workers=1 --reporter=list
npx playwright test tests/sdp/inbox.spec.ts --project=webkit   --workers=1 --reporter=list
```

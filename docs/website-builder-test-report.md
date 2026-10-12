# Website Builder — Test Execution Report

**Page:** Website Builder (`/website-builder`)
**Spec:** `tests/sdp/website-builder.spec.ts`
**Page object:** `pages/WebsiteBuilderPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-07

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 16    | 16     | 0      | 0       | 0     |
| Firefox  | 16    | 16     | 0      | 0       | 0     |
| WebKit   | 16    | 16     | 0      | 0       | 0     |
| **Total**| **48**| **48** | **0**  | **0**   | **0** |

All 16 cases pass on all three browsers.

## Coverage by group

- **A — Access & Page Load (3)**
- **B — Tabs (3):** Dashboard, Website, switch stability.
- **C — Dashboard tab content (3):** practice banner, bookings card, payment page card.
- **D — Website tab content (3):** Template Gallery, Website Builder heading, Preview actions.
- **E — Safety (3):** Edit website, Add booking page, build actions — all present, none clicked.
- **F — Navigation (1):** AI Cockpit.

## Safety notes

- Read-only throughout: tabs are switched, but no builder action is triggered.
  "Edit website", "Add booking page", "Continue Edit Website", "Resume AI Build",
  and "Preview" are verified by presence only — none open/modify or publish the site.

## Note on execution

- An earlier run of this spec was interrupted mid-suite by a host machine
  shutdown; the 4 "failures" at that time all occurred inside the login step
  (`LoginPage.goto`) as the network/session dropped, not in page logic. A clean
  re-run produced 16/16 on every browser.

## How to re-run

```powershell
npx playwright test tests/sdp/website-builder.spec.ts --project=chromium --workers=1 --reporter=list
npx playwright test tests/sdp/website-builder.spec.ts --project=firefox  --workers=1 --reporter=list
npx playwright test tests/sdp/website-builder.spec.ts --project=webkit   --workers=1 --reporter=list
```

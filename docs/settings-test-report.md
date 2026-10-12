# Settings — Test Execution Report

**Page:** Settings (`/settings`)
**Spec:** `tests/sdp/settings.spec.ts`
**Page object:** `pages/SettingsPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-08

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 16    | 16     | 0      | 0       | 0     |
| Firefox  | 16    | 16     | 0      | 0       | 0     |
| WebKit   | 16    | 16     | 0      | 0       | 1*    |

\* WebKit G1 (AI Cockpit navigation) failed once on a transient login timeout in
`loginAndOpenSettings` and passed on retry. 0 unexpected failures.

All 16 cases pass on all three browsers.

## Coverage by group

- **A — Access & Page Load (3)**
- **B — Header (1):** heading.
- **C — Category navigation (1):** all 14 categories present.
- **D — Practice Profile info (5):** Practice/Account/PMS Information, APIs
  Writeback, Practice Configuration.
- **E — Config form safety (2):** Save disabled, Cancel disabled.
- **F — Category switching (3):** Application Settings, Users & roles, return to
  Practice Profile.
- **G — Navigation (1):** AI Cockpit.

## Findings & fixes during stabilization

1. **Duplicate (hidden) category nav.** Each of the 14 category buttons renders
   twice (desktop + responsive) and the first in DOM order is hidden. The initial
   `.first()` locator picked the hidden button, failing C1 and F1. Fixed by
   filtering to the visible button (`filter({ visible: true })`).

2. **Per-test login cost.** With a login in `beforeEach`, the original 14
   individual category checks (Group C) blew past the run timeout. Consolidated
   into a single Group C test that checks all 14 categories in one session.

## Safety notes — read-only on the most sensitive page

- **Save** and **Cancel** are asserted disabled and never clicked; no control is
  changed, so no configuration is ever persisted.
- No logo upload and no email-recipient add/edit/delete are performed.
- Only category tabs are switched (view-only).

## How to re-run

```powershell
npx playwright test tests/sdp/settings.spec.ts --project=chromium --workers=1 --reporter=list
npx playwright test tests/sdp/settings.spec.ts --project=firefox  --workers=1 --reporter=list
npx playwright test tests/sdp/settings.spec.ts --project=webkit   --workers=1 --reporter=list
```

# Growth Console — Test Execution Report

**Page:** Growth Console (`/growth-console`)
**Spec:** `tests/sdp/growth-console.spec.ts`
**Page object:** `pages/GrowthConsolePage.ts`
**Practice:** amazing dental - 3 (demo, Growth Console NOT subscribed)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-06

## Summary

| Browser  | Tests | Passed | Failed | Skipped | Flaky |
|----------|-------|--------|--------|---------|-------|
| Chromium | 15    | 15     | 0      | 0       | 0     |
| Firefox  | 15    | 15     | 0      | 0       | 2*    |
| WebKit   | 15    | 15     | 0      | 0       | 0     |

\* Firefox flaky = passed on retry (E2 "See the demo" and G1 AI Cockpit). The
embedded demo video shifts layout slightly as it loads, briefly moving the button
before the assertion. Both passed on the first retry. 0 unexpected failures.

All 15 cases pass on all three browsers.

## Coverage by group

- **A — Access & Page Load (3)**
- **B — Header (1):** heading.
- **C — Not-subscribed landing (2):** status note, value-prop heading.
- **D — Feature bullets (3):** AI-powered campaigns, Branded booking page,
  Real-time performance.
- **E — Demo video & actions (3):** video iframe, See the demo, How it works.
- **F — How it works guide (2):** open, close.
- **G — Navigation (1):** AI Cockpit.

## Safety notes

- The Growth Console Guide contains a "Start the Setup Wizard" CTA and an 11-step
  booking-page setup flow. The suite **never starts it** — it only opens and
  closes the guide.
- "See the demo" is asserted for presence only.

## How to re-run

```powershell
npx playwright test tests/sdp/growth-console.spec.ts --project=chromium --workers=1 --reporter=list
npx playwright test tests/sdp/growth-console.spec.ts --project=firefox  --workers=1 --reporter=list
npx playwright test tests/sdp/growth-console.spec.ts --project=webkit   --workers=1 --reporter=list
```

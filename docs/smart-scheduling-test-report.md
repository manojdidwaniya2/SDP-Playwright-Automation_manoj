# Smart Scheduling — Regression Test Report

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Page:** Smart Scheduling (`/scheduling`)
**Practice:** amazing dental - 3 (demo)
**Run date:** 01 Oct 2026
**Browsers:** Chromium, Firefox, WebKit (Desktop, 1920×1080)
**Runner:** Playwright Test, 1 worker
**Spec:** `tests/sdp/smart-scheduling.spec.ts`

---

## Summary

| Browser | Total | Passed | Failed | Flaky | Duration |
|---------|-------|--------|--------|-------|----------|
| Chromium | 22 | 22 | 0 | 0 | ~4.7 min |
| Firefox | 22 | 22 | 0 | 0 | ~5.6 min |
| WebKit | 22 | 22 | 0 | 1 (passed on retry) | ~7.6 min |

**Result: PASS** — 22/22 green on all three engines (66 executions, 0 unexpected failures).

---

## Results by group

| Group | Area | Tests | Passed |
|-------|------|-------|--------|
| A | Access & Page Load | 3 | 3 |
| B | Header | 4 | 4 |
| C | Toolbar Controls | 6 | 6 |
| D | View Switching | 2 | 2 |
| E | Calendar | 2 | 2 |
| F | Filters | 1 | 1 |
| G | Modals | 2 | 2 |
| H | Footer & Navigation | 2 | 2 |
| **Total** | | **22** | **22** |

---

## Detailed results

| # | Test | Status |
|---|------|--------|
| A1 | Authenticated user reaches Smart Scheduling | ✅ |
| A2 | Unauthenticated access redirects to login | ✅ |
| A3 | Subtitle context line present | ✅ |
| B1 | "Procedures" button present | ✅ |
| B2 | "How to Use" button present | ✅ |
| B3 | Practice name shown | ✅ |
| B4 | "AI Cockpit" header button present | ✅ |
| C1 | Navigate group (Today/Previous/Next) present | ✅ |
| C2 | Date Range button present | ✅ |
| C3 | View dropdown offers Month/Week/Day | ✅ |
| C4 | "Color by" dropdown offers Default / Appointment Type | ✅ |
| C5 | Operatory and Provider filters present | ✅ |
| C6 | Filter and Customize controls present | ✅ |
| D1 | Switching View to Week updates the selection | ✅ |
| D2 | By Operatory / By Provider toggle sets active | ✅ |
| E1 | Calendar grid renders | ✅ |
| E2 | Time grid labels are present | ✅ |
| F1 | Operatory filter opens a dropdown | ✅ |
| G1 | "How to Use" opens and closes | ✅ |
| G2 | "Procedures" opens the Procedure Configuration modal and closes | ✅ |
| H1 | Footer links present | ✅ |
| H2 | "AI Cockpit" button navigates to the cockpit | ✅ |

---

## Observations / notes

- **Flaky (passed on retry, 0 unexpected):** WebKit once on E2 (time-grid label
  render timing). Transient.
- **View switching** (Month/Week/Day select + By Operatory/By Provider toggle)
  only changes the calendar display; the suite verifies the switch and resets.
- Both modals (How to Use, Procedure Configuration) close via an icon button
  `aria-label="Close"`.

## Safety

Read-only throughout — no Procedure Configuration edits, no appointment booking,
filter dropdowns only opened (never changed), and no Date Range confirmed.

## How to run

```bash
# Smart Scheduling regression on Chromium
npx playwright test tests/sdp/smart-scheduling.spec.ts --project=chromium --workers=1

# Cross-browser (one project at a time)
npx playwright test tests/sdp/smart-scheduling.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/smart-scheduling.spec.ts --project=webkit  --workers=1

# View the HTML report
npm run report
```

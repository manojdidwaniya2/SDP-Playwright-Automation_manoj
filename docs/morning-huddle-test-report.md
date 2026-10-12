# Morning Huddle — Regression Test Report

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Page:** Morning Huddle (`/morning-report`)
**Practice:** amazing dental - 3 (demo)
**Run date:** 01 Oct 2026
**Browsers:** Chromium, Firefox, WebKit (Desktop, 1920×1080)
**Runner:** Playwright Test, 1 worker
**Spec:** `tests/sdp/morning-huddle.spec.ts`

---

## Summary

| Browser | Total | Passed | Failed | Flaky | Duration |
|---------|-------|--------|--------|-------|----------|
| Chromium | 24 | 24 | 0 | 0 | ~5.5 min |
| Firefox | 24 | 24 | 0 | 0 | ~7.1 min |
| WebKit | 24 | 24 | 0 | 0 | ~6.8 min |

**Result: PASS** — 24/24 green on all three engines (72 executions, 0 failures, 0 flaky).

---

## Results by group

| Group | Area | Tests | Passed |
|-------|------|-------|--------|
| A | Access & Page Load | 3 | 3 |
| B | Header & Sidebar | 4 | 4 |
| C | At a Glance & Date Range | 4 | 4 |
| D | Production & Collections | 2 | 2 |
| E | Patients & Activity | 1 | 1 |
| F | Provider Analysis | 6 | 6 |
| G | Provider Details Drawer | 1 | 1 |
| H | Custom Date Picker | 1 | 1 |
| I | Footer & Navigation | 2 | 2 |
| **Total** | | **24** | **24** |

---

## Detailed results

| # | Test | Status |
|---|------|--------|
| A1 | Authenticated user reaches Morning Huddle | ✅ |
| A2 | Unauthenticated access redirects to login | ✅ |
| A3 | Subtitle context line present | ✅ |
| B1 | Practice name shown | ✅ |
| B2 | Safety Ladder indicator shown | ✅ |
| B3 | Sidebar navigation present | ✅ |
| B4 | "AI Cockpit" header button present | ✅ |
| C1 | "At a Glance" section present | ✅ |
| C2 | All range toggle buttons present | ✅ |
| C3 | Clicking a range toggle sets it active | ✅ |
| C4 | Export button present (not triggered) | ✅ |
| D1 | Section + five Production/Collections cards | ✅ |
| D2 | "View Details" links present | ✅ |
| E1 | Section + five Patients/Activity cards | ✅ |
| F1 | Provider Analysis section present | ✅ |
| F2 | To Date / Vs Last toggle present | ✅ |
| F3 | Status filter All / Active / Inactive | ✅ |
| F4 | Provider table columns present | ✅ |
| F5 | Table has a Total row | ✅ |
| F6 | Filtering by Active keeps table rendered | ✅ |
| G1/G2/G3 | Provider Details drawer opens + closes | ✅ |
| H1/H2/H3 | Custom date picker opens (Confirm disabled) + closes | ✅ |
| I1 | Footer links present | ✅ |
| I2 | "AI Cockpit" button navigates to cockpit | ✅ |

---

## Observations / notes

- **"View Details"** entries are `<a href="#" class="mh-kpi-view-details">`;
  `getByRole('link')` was unreliable for them, so they're matched by text.
- The **Custom date picker's close** is an icon-only button
  (`aria-label="Close"` / `.tf-close-btn`) — the overlay-dismiss helper targets
  it so the modal reliably closes.
- The provider **Details** helper waits for the Details button so the drawer
  test no longer skips when data is sparse.
- Metric values were **$0 / 0** at run time (fresh day); the suite asserts
  structure/labels, not amounts.

## Safety

Read-only throughout — no provider Type change, no Export/Export All download,
and the Custom date range is never confirmed.

## How to run

```bash
# Morning Huddle regression on Chromium
npx playwright test tests/sdp/morning-huddle.spec.ts --project=chromium --workers=1

# Cross-browser (one project at a time)
npx playwright test tests/sdp/morning-huddle.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/morning-huddle.spec.ts --project=webkit  --workers=1

# View the HTML report
npm run report
```

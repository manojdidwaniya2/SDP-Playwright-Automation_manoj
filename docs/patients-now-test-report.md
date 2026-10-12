# Patients Now — Regression Test Report

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Page:** Patients Now (`/patients`)
**Practice:** amazing dental - 3 (demo)
**Run date:** 05 Oct 2026
**Browsers:** Chromium, Firefox, WebKit (Desktop, 1920×1080)
**Runner:** Playwright Test, 1 worker
**Spec:** `tests/sdp/patients-now.spec.ts`

---

## Summary

| Browser | Total | Passed | Failed | Skipped | Flaky | Duration |
|---------|-------|--------|--------|---------|-------|----------|
| Chromium | 21 | 20 | 0 | 1 | 0 | ~4.7 min |
| Firefox | 21 | 20 | 0 | 1 | 0 | ~6.9 min |
| WebKit | 21 | 20 | 0 | 1 | 0 | ~5.7 min |

**Result: PASS** — 20/20 executed tests green on all three engines (0 unexpected
failures). The 1 skip is **C3**, which depends on at least one patient segment
having a count > 0 on the run day; all segments were empty at run time, so it
skipped cleanly rather than asserting on absent data.

---

## Results by group

| Group | Area | Tests | Passed | Skipped |
|-------|------|-------|--------|---------|
| A | Access & Page Load | 3 | 3 | 0 |
| B | Header | 3 | 3 | 0 |
| C | Segment Library | 3 | 2 | 1 |
| D | Results Panel | 3 | 3 | 0 |
| E | Patient Table | 3 | 3 | 0 |
| F | Actions | 3 | 3 | 0 |
| G | Modals | 1 | 1 | 0 |
| H | Footer & Navigation | 2 | 2 | 0 |
| **Total** | | **21** | **20** | **1** |

---

## Detailed results

| # | Test | Status |
|---|------|--------|
| A1 | Authenticated user reaches Patients Now | ✅ |
| A2 | Unauthenticated access redirects to login | ✅ |
| A3 | Subtitle context line present | ✅ |
| B1 | "How to Use" button present | ✅ |
| B2 | Practice name shown | ✅ |
| B3 | "AI Cockpit" header button present | ✅ |
| C1 | Segment Library section present | ✅ |
| C2 | All nine pre-built segments listed | ✅ |
| C3 | Selecting a segment keeps Results heading in sync | ⏭️ skipped (no selectable segment that day) |
| D1 | Results heading present | ✅ |
| D2 | Search box present | ✅ |
| D3 | "Add Patient Filter" toggles the filter panel | ✅ |
| E1 | Table columns present | ✅ |
| E2 | At least one patient row renders | ✅ |
| E3 | Select-all checkbox present | ✅ |
| F1 | Preview + Export CSV buttons present | ✅ |
| F2 | Run Agent disabled with no selection | ✅ |
| F3 | Selecting a patient enables Run Agent (never clicked) | ✅ |
| G1 | "How to Use" opens and closes | ✅ |
| H1 | Footer links present | ✅ |
| H2 | "AI Cockpit" button navigates to the cockpit | ✅ |

---

## Observations / notes

- **C3 is data-dependent.** Segment selectability (pointer cursor on
  `.segment-info`) requires a patient count > 0. On the run day every segment
  was empty, so C3 skipped by design rather than failing on absent data. When a
  segment is populated it clicks an enabled one dynamically and checks the
  Results heading matches.
- **Run Agent is only verified for its enable/disable transition** — selecting a
  patient enables it, then the row is deselected. It is never clicked (it would
  send a real outreach campaign).
- Both "How to Use" and the filter panel close via standard controls; the modal
  close is an icon button `aria-label="Close"`.

## Safety

Read-only throughout — no Run Agent send, no Export CSV download, no filter
selection changes.

## How to run

```bash
# Patients Now regression on Chromium
npx playwright test tests/sdp/patients-now.spec.ts --project=chromium --workers=1

# Cross-browser (one project at a time)
npx playwright test tests/sdp/patients-now.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/patients-now.spec.ts --project=webkit  --workers=1

# View the HTML report
npm run report
```

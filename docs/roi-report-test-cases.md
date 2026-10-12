# ROI Report — Regression Test Cases

**Page:** ROI Report (`/roi-report`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/roi-report.spec.ts`
**Page object:** `pages/RoiReportPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Context

The Daily view renders a **"Morning Meeting Report"** whose hero heading varies by
the practice's driving mode:
- Full Self-Driving: "Yesterday, your practice ran itself."
- Recommendation: "Here's what was recommended yesterday."

The **Weekly** view is a different report entirely (hero "ROI Report" + "Source
Data Breakdown").

## Safety / scope

All cases are **read-only and non-destructive**:

- **Export PDF** is asserted for presence only — the download is **never triggered**.
- The "Settings →" deep-links are asserted for presence only — **not followed**.
- Toggling Daily/Weekly only changes what is displayed.
- Dollar/count values vary — tests assert structure/labels.

## Case list (18 tests)

### A — Access & Page Load (3)
A1 authenticated load (anchored on "Morning Meeting Report"), A2 auth redirect, A3 report label.

### B — Header / hero (2)
B1 hero heading (driving-mode-dependent text), B2 practice name.

### C — View toggle & Export (3)
C1 Daily toggle, C2 Weekly switches to the weekly report and back, C3 Export PDF
present (download not triggered).

### D — Yesterday's ROI cards (4)
Production booked, Collected, Chairs filled, Needs follow-up.

### E — Report sections (3)
E1 "Yesterday's ROI", E2 "What the AI did", E3 "Needs your team today".

### F — Config deep-links (2)
F1 Email Alerts settings deep-link, F2 "Settings → ROI Report" deep-link.

### G — Navigation (1)
G1 AI Cockpit button navigates.

## Notes

- Because the hero heading is driving-mode dependent, the suite anchors page-load
  on the stable "Morning Meeting Report" label and matches the hero with a regex
  covering both variants.
- The Weekly report replaces the Daily "Morning Meeting Report" label with an
  "ROI Report" heading; C2 asserts that transition and the return to Daily.

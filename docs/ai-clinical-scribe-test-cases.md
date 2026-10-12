# AI Clinical Scribe — Regression Test Cases

**Page:** AI Clinical Scribe (`/ai-clinical-scribe`) — heading "AI Clinical Scribe + Orchestration"
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/ai-clinical-scribe.spec.ts`
**Page object:** `pages/AiClinicalScribePage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope

All cases are **read-only and non-destructive**:

- The suite **does not open a scribe session** for any appointment (none exist on
  the demo), so no clinical recording/transcription flow is ever started.
- The **patient search** field is read-only (it opens a picker), so the test
  asserts presence + `readonly` rather than typing.
- Toggling **Today / Week / Month** only changes what is displayed.

## Case list

### Group A — Access & Page Load
| ID | Title | Expectation |
|----|-------|-------------|
| A1 | Authenticated user reaches the page | URL `/ai-clinical-scribe`, heading visible |
| A2 | Unauthenticated access redirects to login | Logged-out visit redirects to `/login` |
| A3 | Subtitle context line present | Practice / Location / Data refreshed / Refresh Interval line visible |

### Group B — Header
| ID | Title | Expectation |
|----|-------|-------------|
| B1 | Page heading | "AI Clinical Scribe + Orchestration" |

### Group C — Today's Appointments section
| ID | Title | Expectation |
|----|-------|-------------|
| C1 | Appointments heading | "Today's Appointments" visible |
| C2 | Select date range button | Present |
| C3 | Results region | Renders an appointment list or empty-state ("No appointments found for today.") |

### Group D — View toggle
| ID | Title | Expectation |
|----|-------|-------------|
| D1 | Today toggle | Present |
| D2 | Week toggle | Present and activates |
| D3 | Month toggle | Present and activates |
| D4 | Cycle views | Week → Month → Today keeps the page stable |

### Group E — Search
| ID | Title | Expectation |
|----|-------|-------------|
| E1 | Search input | Present |
| E2 | Search input | `readonly` (opens picker; no free text) |

### Group F — Navigation
| ID | Title | Expectation |
|----|-------|-------------|
| F1 | AI Cockpit button | Navigates to the AI Cockpit route |
| F2 | Sidebar link | "AI Clinical Scribe" link keeps/returns to `/ai-clinical-scribe` |

## Notes

- This page has **no How to Use / Configure buttons** and **no modals** — it is a
  focused appointment-selection surface for starting scribe sessions.
- The demo practice has **no appointments**, so the results region shows the
  empty-state and no scribe session is reachable. Tests assert structure/labels
  so they remain stable once appointments exist.

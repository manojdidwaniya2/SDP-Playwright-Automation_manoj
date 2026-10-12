# Fee Optimization — Regression Test Cases

**Page:** Fee Optimization (`/fee-optimization`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/fee-optimization.spec.ts`
**Page object:** `pages/FeeOptimizationPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope

All cases are **read-only and non-destructive**:

- **Run Fee Optimizer** is asserted for presence + disabled state only — **never
  clicked** (it generates and can write fee-schedule recommendations). It is
  disabled on the demo because no fee schedule is selectable.
- Toggling the **Exclude Insurance Patients** checkbox is display-only and is
  restored to its original state.
- Opening the **How to Use** modal only affects what is displayed.
- Dollar values and staleness counts vary daily, so tests assert **structure and
  labels**, not amounts.

## Case list

### Group A — Access & Page Load
| ID | Title | Expectation |
|----|-------|-------------|
| A1 | Authenticated user reaches Fee Optimization | URL `/fee-optimization`, heading "Fee Optimization" |
| A2 | Unauthenticated access redirects to login | Logged-out visit redirects to `/login` |
| A3 | Subtitle context line present | Practice / Location / Data refreshed / Refresh Interval line visible |

### Group B — Header
| ID | Title | Expectation |
|----|-------|-------------|
| B1 | Page heading | "Fee Optimization" |
| B2 | How to Use button | Visible and enabled |

### Group C — KPI Stat Cards
| ID | Card |
|----|------|
| C | Potential uplift (monthly) |
| C | Potential uplift (annual) |
| C | Fee schedule staleness |

### Group D — Top opportunities table
| ID | Title | Expectation |
|----|-------|-------------|
| D1 | Heading | "Top opportunities" visible |
| D2 | Column headers | Procedure ID, Code, Description, Count, Current, New Fee, Δ Prod |
| D3 | Table body | Renders data rows or a "No data available" row |

### Group E — Run optimizer panel
| ID | Title | Expectation |
|----|-------|-------------|
| E1 | Run optimizer heading | Present (+ "Generate recommendations with guardrails" helper) |
| E2 | Select Fee input | Present |
| E3 | Date range button | Present ("Last 12 months (default)") |
| E4 | Exclude Insurance Patients | Checkbox present and togglable (restored) |
| E5 | Run Fee Optimizer | Present and **disabled**; **never clicked** |

### Group F — How to Use modal
| ID | Title | Expectation |
|----|-------|-------------|
| F1 | Open | "Fee Optimization — How to Use" modal opens |
| F2 | Close | Closes back to the page |

### Group G — Navigation
| ID | Title | Expectation |
|----|-------|-------------|
| G1 | AI Cockpit button | Navigates to the AI Cockpit route |

## Notes

- There is **no Configure button** on this page (unlike the other Revenue & RCM
  pages); the header has only "How to Use".
- The demo practice has **no fee schedules** loaded, so the Select Fee field shows
  "No fee schedules found", the opportunities table shows "No data available",
  and Run Fee Optimizer is disabled. Tests assert structure/labels so they stay
  stable once fee data exists.

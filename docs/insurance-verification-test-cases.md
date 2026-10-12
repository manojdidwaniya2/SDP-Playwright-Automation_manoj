# Insurance Verification — Regression Test Cases

**Page:** Insurance Verification (`/insurance`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/insurance-verification.spec.ts`
**Page object:** `pages/InsuranceVerificationPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope

All cases are **read-only and non-destructive**:

- **Verify** is asserted for presence only — **never clicked** (it runs real
  insurance-eligibility checks).
- **Retry Writeback** is asserted for presence only — **never clicked** (it
  writes verification results back to the PMS).
- **Export PDF** is asserted for presence only — the download is **never triggered**.
- **Configure** navigates to `/settings`; the test asserts the URL change and
  **changes no settings**.
- The **search field is read-only** (it opens a patient/plan picker), so the test
  asserts presence + `readonly` rather than typing.
- Appointment counts and dollar values vary daily, so tests assert **structure
  and labels**, not numeric values.

## Case list

### Group A — Access & Page Load
| ID | Title | Expectation |
|----|-------|-------------|
| A1 | Authenticated user reaches Insurance Verification | URL `/insurance`, heading "Insurance Verification" |
| A2 | Unauthenticated access redirects to login | Logged-out visit redirects to `/login` |
| A3 | Subtitle context line present | Practice / Location / Data refreshed / Refresh Interval line visible |

### Group B — Header
| ID | Title | Expectation |
|----|-------|-------------|
| B1 | Page heading | "Insurance Verification" |
| B2 | How to Setup button | Visible and enabled |
| B3 | Configure button | Visible and enabled |

### Group C — KPI Stat Cards
| ID | Card | Expectation |
|----|------|-------------|
| C1 | Total Appointments | Present |
| C2 | Verified Appointments | Present |
| C3 | Needs Attention | Present + "Fix before visit" helper text |

### Group D — Today's Appointments panel
| ID | Title | Expectation |
|----|-------|-------------|
| D1 | Appointments heading | "Today's Appointments" visible |
| D2 | Date-range button | Visible and enabled |
| D3 | "All" toggle | Present |
| D4 | Results region | Renders a list or an empty-state ("No appointments found…") |

### Group E — Status filter & search
| ID | Title | Expectation |
|----|-------|-------------|
| E1 | Status filter combobox | Present |
| E2 | Options exposed | Filter by Status, Verified, Failed, Not Verified, Pre-Auth Needed, Missing Subscriber Info, Missing Insurance |
| E3 | Select enabled option | Selecting an enabled status keeps the page stable |
| E4 | Search input | Visible and `readonly` (opens picker; no free text) |

### Group F — Actions (safety)
| ID | Title | Expectation |
|----|-------|-------------|
| F1 | Verify | Present; **not clicked** |
| F2 | Retry Writeback | Present; **not clicked** |
| F3 | Export PDF | Present; download **not triggered** |
| F4 | History toggle | Opens "Verification History" panel, then toggles back |

### Group G — Configure navigation
| ID | Title | Expectation |
|----|-------|-------------|
| G1 | Configure → Settings | Navigates to `/settings`; no settings changed |

### Group H — Navigation
| ID | Title | Expectation |
|----|-------|-------------|
| H1 | AI Cockpit button | Navigates to the AI Cockpit route |

## Status-filter options (reference)

The combobox lists statuses with live counts (counts vary daily, and most
options are disabled when their count is 0):
🟢 Verified, ❌ Failed, ⏳ Not Verified, 🟣 Pre-Auth Needed,
🟠 Missing Subscriber Info, ⚫ Missing Insurance.

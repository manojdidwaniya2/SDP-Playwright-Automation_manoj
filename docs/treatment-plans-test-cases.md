# Treatment Plans — Regression Test Cases

**Page:** Treatment Plans (`/treatment`) — page heading reads **"Treatment Plan Analysis"**
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/treatment-plans.spec.ts`
**Page object:** `pages/TreatmentPlansPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope

All cases are **read-only and non-destructive**:

- Opening the **How to Use** modal, the **Edit Filters** panel, and changing the
  **Category** select only affect what is displayed.
- **Send Follow-Up** is asserted for presence only — **never clicked** (it would
  send a real outreach to patients).
- **Export CSV** is asserted for presence only — the download is **never triggered**.
- The **search field is read-only** (it opens a patient/plan picker), so the test
  asserts presence + `readonly` rather than typing.
- Dollar amounts, percentages, and funnel counts vary day to day, so tests assert
  **structure and labels**, not numeric values.

## Case list

### Group A — Access & Page Load
| ID | Title | Expectation |
|----|-------|-------------|
| A1 | Authenticated user reaches Treatment Plans | URL `/treatment`, heading "Treatment Plan Analysis" visible |
| A2 | Unauthenticated access redirects to login | Visiting `/treatment` logged-out redirects to `/login` |
| A3 | Subtitle context line present | Practice / Location / "Data refreshed" line visible |

### Group B — Header
| ID | Title | Expectation |
|----|-------|-------------|
| B1 | Page heading | Heading reads "Treatment Plan Analysis" |
| B2 | How to Use button | Visible and enabled |
| B3 | Practice name | "amazing dental - 3" shown in context header |

### Group C — KPI Stat Cards
Each stat card label is asserted present:
| ID | Card |
|----|------|
| C | Open Treatment Value |
| C | Unscheduled > 30 days |
| C | Case Acceptance (MTD) |
| C | Scheduling in Progress |

### Group D — Treatment Funnel
| ID | Title | Expectation |
|----|-------|-------------|
| D1 | Funnel heading | "Treatment Funnel" heading visible |
| D  | Funnel stages present | Created, Scheduled, Unscheduled, Completed, Rejected, Referred |

### Group E — High-Value Opportunities (filters)
| ID | Title | Expectation |
|----|-------|-------------|
| E1 | Opportunities heading | "High-Value Opportunities" heading visible |
| E2 | Search input | Visible and `readonly` (opens picker; no free text) |
| E3 | Category select options | Native `<select>` exposes 17 ADA category ranges (All + 16) |
| E4 | Change Category | Selecting a category keeps the page stable (no navigation/crash) |
| E5 | Edit Filters | Opens the audience filter panel without navigating away |

### Group F — Actions (safety)
| ID | Title | Expectation |
|----|-------|-------------|
| F1 | Send Follow-Up | Button present; **not clicked** (read-only) |
| F2 | Export CSV | Button present; download **not triggered** |

### Group G — How to Use Modal
| ID | Title | Expectation |
|----|-------|-------------|
| G1 | Open & close | How to Use modal opens, then closes back to the page |

### Group H — Navigation
| ID | Title | Expectation |
|----|-------|-------------|
| H1 | AI Cockpit button | Navigates to the AI Cockpit route (skipped if button absent) |

## Category options (reference)

The Category `<select>` exposes ADA procedure-code ranges:
All, Diagnostic (120-999), Preventive (1110-1999), Restorative (2140-2999),
Endodontics (3110-3999), Periodontics (4210-4999), Prosthodontics removable
(5110-5899), Maxillofacial Prosthetics (5911-5999), Implant Services (6010-6199),
Prosthodontics fixed (6205-6999), Oral/Maxillofacial Surgery (7111-7999),
Orthodontics (8010-8999), and several Adjunctive General / Sleep Apnea ranges
(9110-9999).

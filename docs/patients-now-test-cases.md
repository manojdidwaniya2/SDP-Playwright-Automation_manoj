# Patients Now — Regression Test Cases

**Page:** Patients Now (`/patients`) — Operations & Care patient segments
**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Practice under test:** amazing dental - 3 (demo)
**Automation:** Playwright + Page Object Model
**Spec file:** `tests/sdp/patients-now.spec.ts`
**Page object:** `pages/PatientsNowPage.ts`

> **Safety note:** All cases are **read-only**. Selecting a segment, toggling
> the filter panel, and selecting a patient row only change what is
> displayed/enabled. The suite verifies that selecting a patient ENABLES "Run
> Agent" but NEVER clicks it (it would send a real outreach campaign), and never
> triggers the Export CSV download. Segment counts vary daily, so tests assert
> segment names and structure, not numbers.

---

## Group A — Access & Page Load

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| A1 | Authenticated user reaches Patients Now | URL `/patients`; h1 "Patients Now" visible |
| A2 | Unauthenticated access is blocked | Redirects to `/login` |
| A3 | Subtitle context line present | Practice / Location / Data refreshed |

## Group B — Header

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| B1 | "How to Use" button present | Visible |
| B2 | Practice name shown | "amazing dental - 3" visible |
| B3 | "AI Cockpit" header button present | Visible |

## Group C — Segment Library

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| C1 | Segment Library section present | "Segment Library (Pre-built)" heading visible |
| C2 | All nine pre-built segments listed | Re-activate Inactive Patients, Remaining Insurance Benefits, Follow-Up Due, Perio Maintenance Due, Adult Invisible Aligners Offer, Refer Friends & Family, Implant Offer, Hygiene Recall Due, Patient Going Inactive |
| C3 | Selecting a segment keeps Results heading in sync | Clicking an enabled segment updates "Results: …" to match (skips if none selectable that day) |

## Group D — Results Panel

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| D1 | Results heading present | "Results: …" visible |
| D2 | Search box present | "Search patient, email, phone..." visible |
| D3 | "Add Patient Filter" toggles the filter panel | Button toggles to "Hide Filters" |

## Group E — Patient Table

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| E1 | Table columns present | Patient Name, Email, Cell, Best Fit, Last Reachout |
| E2 | At least one patient row renders | ≥1 row |
| E3 | Select-all checkbox present | "Select all across all pages" visible |

## Group F — Actions

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| F1 | Preview + Export CSV buttons present | Both visible (not triggered) |
| F2 | Run Agent disabled by default | Disabled with no selection |
| F3 | Selecting a patient enables Run Agent | Enabled after row checkbox, then deselected — **never clicked** |

## Group G — Modals

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| G1 | "How to Use" opens & closes | "Patients Now — How to Use" modal; Close dismisses |

## Group H — Footer & Navigation

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| H1 | Footer links present | Support, Terms, Privacy, HIPAA |
| H2 | "AI Cockpit" button navigates to cockpit | Clicking → `/ai-cockpit` |

---

**Total: 21 automated test cases across 8 groups, run on Chromium, Firefox, and
WebKit.**

## Behaviour notes discovered during automation

- Segment cards use the class **`segment-info`**; an enabled segment (patient
  count > 0) renders with a `pointer` cursor, empty ones are `not-allowed`.
  Which segments are enabled varies day to day, so **C3 picks an enabled segment
  dynamically** and skips cleanly when none are selectable.
- Selecting a patient row toggles "Run Agent" from disabled → enabled; the suite
  verifies this transition and then deselects, **never clicking Run Agent**.
- "Add Patient Filter" expands an inline filter panel (button becomes "Hide
  Filters") — it is not a modal.
- Modal close is an icon button `aria-label="Close"`.

## Not automated (would mutate data / send / download)

- Clicking **Run Agent** (sends a real outreach campaign).
- Triggering the **Export CSV** download.
- Changing filter selections or Best Fit range (filters only opened/toggled).

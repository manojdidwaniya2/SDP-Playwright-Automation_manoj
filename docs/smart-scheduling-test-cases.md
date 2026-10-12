# Smart Scheduling — Regression Test Cases

**Page:** Smart Scheduling (`/scheduling`) — Operations & Care calendar
**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Practice under test:** amazing dental - 3 (demo)
**Automation:** Playwright + Page Object Model
**Spec file:** `tests/sdp/smart-scheduling.spec.ts`
**Page object:** `pages/SmartSchedulingPage.ts`

> **Safety note:** All cases are **read-only**. View/Color-by selects, the By
> Operatory/By Provider toggle, navigation (Today/Prev/Next), and opening filter
> dropdowns only change what is displayed. The "Procedure Configuration" modal
> is opened and closed but never edited, and no appointments are ever booked.

---

## Group A — Access & Page Load

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| A1 | Authenticated user reaches Smart Scheduling | URL `/scheduling`; h1 "Smart Scheduling" visible |
| A2 | Unauthenticated access is blocked | Redirects to `/login` |
| A3 | Subtitle context line present | Practice / Location / Data refreshed |

## Group B — Header

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| B1 | "Procedures" button present | Visible |
| B2 | "How to Use" button present | Visible |
| B3 | Practice name shown | "amazing dental - 3" visible |
| B4 | "AI Cockpit" header button present | Visible |

## Group C — Toolbar Controls

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| C1 | Navigate group present | Today, Previous, Next buttons visible |
| C2 | Date Range button present | Shows a date range |
| C3 | View dropdown offers Month/Week/Day | All three options present |
| C4 | "Color by" dropdown options | Default / Appointment Type |
| C5 | Operatory + Provider filters present | "All Operatories ▼" and "All Providers ▼" |
| C6 | Filter + Customize present | Both visible |

## Group D — View Switching

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| D1 | Switching View to Week updates selection | View = Week View (then reset to Day) |
| D2 | By Operatory / By Provider toggle | Clicking By Provider sets it active (then reset) |

## Group E — Calendar

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| E1 | Calendar grid renders | `application` calendar visible |
| E2 | Time grid labels present | Hourly labels (e.g. 8:00 AM) visible |

## Group F — Filters

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| F1 | Operatory filter opens a dropdown | Checkboxes/options appear (no selection changed) |

## Group G — Modals

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| G1 | "How to Use" opens & closes | "Smart Scheduling — How to Use" modal; Close dismisses |
| G2 | "Procedures" opens & closes | "Procedure Configuration" modal; Close dismisses (no edits) |

## Group H — Footer & Navigation

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| H1 | Footer links present | Support, Terms, Privacy, HIPAA |
| H2 | "AI Cockpit" button navigates to cockpit | Clicking → `/ai-cockpit` |

---

**Total: 22 automated test cases across 8 groups, run on Chromium, Firefox, and
WebKit.**

## Behaviour notes discovered during automation

- The **View** select (Month/Week/Day) and **By Operatory/By Provider** toggle
  (class `scheduling-view-tab active`) only change the calendar display; the
  suite verifies the switch and resets to the defaults.
- Modal close is an icon button `aria-label="Close"` for both the How to Use and
  Procedure Configuration modals.
- The calendar is an ARIA `application` region with an hourly time grid
  (8:00 AM–4:00 PM by default; a "Show full day" control expands it).

## Not automated (would mutate data or need appointment data)

- Editing anything inside the **Procedure Configuration** modal.
- **Booking / creating** appointments by clicking calendar slots.
- Changing Operatory/Provider/Filter selections (dropdowns are only opened).
- Confirming a **Date Range** via the picker.

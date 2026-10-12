# Morning Huddle — Regression Test Cases

**Page:** Morning Huddle (`/morning-report`) — Operations & Care dashboard
**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Practice under test:** amazing dental - 3 (demo)
**Automation:** Playwright + Page Object Model
**Spec file:** `tests/sdp/morning-huddle.spec.ts`
**Page object:** `pages/MorningHuddlePage.ts`

> **Safety note:** All cases are **read-only**. Date-range toggles, the Status
> filter, the To Date/Vs Last toggle, the Custom date picker, and the provider
> Details drawer only change what is displayed. The per-row provider **Type**
> dropdown would mutate provider data and is never touched. Export is asserted
> present but never triggered. Dollar/metric values change daily, so tests
> assert structure and labels, not specific numbers.

---

## Group A — Access & Page Load

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| A1 | Authenticated user reaches Morning Huddle | URL `/morning-report`; h1 "Morning Huddle" visible |
| A2 | Unauthenticated access is blocked | Redirects to `/login` |
| A3 | Subtitle context line present | Shows Practice / Location / Data refreshed |

## Group B — Header & Sidebar

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| B1 | Practice name shown | "amazing dental - 3" visible |
| B2 | Safety Ladder indicator shown | "Safety Ladder: …" visible |
| B3 | Sidebar navigation present | Manual Drive nav visible |
| B4 | "AI Cockpit" header button present | Visible |

## Group C — At a Glance & Date Range

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| C1 | "At a Glance" section present | Heading visible |
| C2 | All range toggle buttons present | Month To Date, Week To Date, Last Working Day, Custom |
| C3 | Clicking a range toggle sets it active | Clicked button gets the `active` state (then reset) |
| C4 | Export button present | Visible (not triggered) |

## Group D — Production & Collections

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| D1 | Section + all five metric cards present | Scheduled Production, Gross Production, Adjusted Production, Total Collection, OTC Collection |
| D2 | "View Details" links present | At least one visible |

## Group E — Patients & Activity

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| E1 | Section + all five metric cards present | Unique Patients Scheduled, Unique Patients Seen, New Patients, Patients Referred, Procedures Done |

## Group F — Provider Analysis

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| F1 | Section present | "Provider Analysis" visible |
| F2 | "To Date" / "Vs Last" toggle present | Both buttons visible |
| F3 | Status filter options | All / Active / Inactive |
| F4 | Table columns present | Provider, Type, Gross/Net/Scheduled Production, Unique Patients Seen/Scheduled, Procedures Done, Patients Referred, Action |
| F5 | Table has a Total row | "Total" row present |
| F6 | Filtering by Active keeps table rendered | Table still visible after filter change (then reset) |

## Group G — Provider Details Drawer

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| G1/G2/G3 | "Details" opens a drawer, then closes | Drawer shows metric chips + "Export All" + ×; × closes it |

## Group H — Custom Date Picker

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| H1/H2/H3 | "Custom" opens the date picker, then closes | "Filter by Dates" modal; Confirm disabled initially; Close dismisses it |

## Group I — Footer & Navigation

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| I1 | Footer links present | Support, Terms, Privacy, HIPAA |
| I2 | "AI Cockpit" button navigates to the cockpit | Clicking → `/ai-cockpit` |

---

**Total: 24 automated test cases across 9 groups, run on Chromium, Firefox, and
WebKit.**

## Behaviour notes discovered during automation

- **"View Details"** entries render as `<a href="#" class="mh-kpi-view-details">`
  whose accessible-name lookup via `getByRole('link')` was unreliable, so they
  are matched by visible text.
- The **Custom date picker's close** is an icon-only button
  (`aria-label="Close"` / `.tf-close-btn`, no text), so the overlay-dismiss
  helper targets it specifically.
- Metric values are **$0 / 0** on a fresh day; tests assert structure and labels
  rather than specific amounts.

## Not automated (would mutate data)

- Changing a provider's **Type** (Dentist / Hygienist / …) via the per-row
  dropdown.
- Triggering **Export** / **Export All** downloads.
- Confirming a **Custom** date range (only the open/disabled-Confirm/close flow
  is covered).

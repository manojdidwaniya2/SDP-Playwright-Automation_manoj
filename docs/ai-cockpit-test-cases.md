# AI Cockpit — Regression Test Cases

**Page:** AI Cockpit (`/ai-cockpit`) — the default landing after login
**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Practice under test:** amazing dental - 3 (demo)
**Automation:** Playwright + Page Object Model
**Spec file:** `tests/sdp/ai-cockpit.spec.ts`
**Page object:** `pages/AiCockpitPage.ts`

> **Safety note:** This page controls the practice's live AI automation. Every
> case here is **read-only**. Switching a Safety-Ladder rung, changing a Driving
> Mode, creating/advancing agents, or editing a location's mode would mutate the
> practice, so those controls are only verified for presence — **never
> activated**. The only interactions performed are dismissing the first-visit
> modal(s) and the reversible Manual Drive <-> AI Cockpit navigation.

---

## Group A — Access & Page Load

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| A1 | Authenticated user reaches AI Cockpit | URL `/ai-cockpit`; hero h1 "Your AI is analyzing and recommending agents…" visible |
| A2 | Unauthenticated access is blocked | Redirects to `/login` |
| A3 | First-visit modal(s) can be dismissed | "Meet your new AI Cockpit" welcome dialog and/or "Set Your Driving Mode" modal clear; hero visible |

## Group B — Header

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| B1 | Practice name shown | "amazing dental - 3" visible |
| B2 | Agents count badge shown | "N Agents" visible |
| B3 | Credit balance control shown | Credit balance button (shows "100%") visible |
| B4 | Manual Drive button present | Visible |
| B5 | User identity shown | Logged-in email visible |

## Group C — Top Navigation

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| C1 | All cockpit nav anchors present | AI Cockpit, This Morning, Safety Ladder, Agents Board, Decisions Feed, Credit Consumption, Dental LLM |

## Group D — Hero & Safety Ladder

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| D1 | Policy label present | "SIKKA REINFORCEMENT LEARNING POLICY" visible |
| D2 | All four rungs present | Off, Recommendation, Simulation, Full Self-Driving (presence only, not clicked) |
| D3 | Active rung indicated | "ACTIVE" marker visible (Recommendation) |
| D4 | Network stats strip present | "PRACTICES IN NETWORK" + "REVERSIBILITY WINDOW" visible |

## Group E — Driving Mode

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| E1 | "Your Driving Mode" section present | Heading visible |
| E2 | All five mode options present | AR Balance, Increase Collections, Increase Production, More New Patients, Reduce Working Hours (presence only) |

## Group F — Agents

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| F1 | "Your AI is recommending" counters | Queued + Available counts visible |
| F2 | "Agents Queued for Simulation" + Advance button | Section + "Advance to Simulation" present (not clicked) |
| F3 | "Available Agents" list renders | Multiple agent cards (e.g. Appointment Reminder, Hygiene Recall Reminder) |
| F4 | "Let AI handle everything" checkbox | Present and checked by default |
| F5 | "Create Agents & Add to Queue" button | Present (not clicked) |

## Group G — Extra Services

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| G1 | Extra Services section with cards | Growth Console Agent + Reputation Management cards |
| G2 | Reputation Management "Activated" state | "Activated" button visible |

## Group H — Practice Performance

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| H1 | Practice Health metrics | Net Production, Visits, New Patients, A/R (Patient) visible |
| H2 | Gross Production Forecast | Heading + chart legend (Actual Production / SDP Projection) visible |

## Group I — Locations & Automation Status

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| I1 | Table columns present | Location ID, Location, Safety Ladder, Driving Mode, Queues, Agents, Actions (case-insensitive) |
| I2 | Location rows render | ≥1 row (e.g. "amazing dental - 3") |
| I3 | Search box present | "Search location..." visible |
| I4 | Pagination summary shown | "Showing N-M of X" |

## Group J — Navigation round-trip & footer

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| J1/J2 | Manual Drive <-> AI Cockpit round-trip | "Manual Drive" → `/morning-report`; classic header "AI Cockpit" → `/ai-cockpit` |
| J3 | Footer links present | Support, Terms, Privacy, HIPAA |

---

**Total: 30 automated test cases across 10 groups, run on Chromium, Firefox, and
WebKit.**

## Behaviour notes discovered during automation

- **Two first-visit modals** can overlay the hero after login: the "Meet your
  new AI Cockpit" welcome dialog (gated by a localStorage flag, so it shows in a
  fresh browser context) and the "Set Your Driving Mode" modal. The suite clears
  whichever appears (via a native JS-dispatched click) and waits until the hero
  is actually unobscured before asserting.
- **Locations table headers render UPPERCASE** via CSS, so the column check is
  case-insensitive.
- A lingering `cockpit-modal-overlay` can intercept the "Manual Drive" click, so
  the round-trip helper clears modals first and falls back to a forced click.
- The login endpoint (`/api/v1/auth/login`) intermittently returns HTTP 500;
  `LoginPage.login()` retries to absorb it.

## Not automated (would mutate live automation)

- Switching a Safety-Ladder rung (Off / Simulation / Full Self-Driving).
- Changing the Driving Mode (AR Balance, Increase Collections, etc.).
- Creating agents / Advancing to Simulation.
- Editing a location's Safety Ladder / Driving Mode or its row Actions.

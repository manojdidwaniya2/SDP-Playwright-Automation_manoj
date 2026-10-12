# Post-Login Pages — Regression Test Cases

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Scope:** Every page reachable after login (AI Cockpit + the Manual Drive
sidebar pages).
**Automation:** Playwright, data-driven from `pages/sidebarPages.ts`
**Spec file:** `tests/sdp/sidebar-pages.spec.ts`

> **Safety note:** All cases are **read-only / non-destructive**. Pages are only
> loaded and verified — nothing is saved, sent, run, or changed (Settings,
> Website Builder, Agent Management, Voice Agent, etc. are never mutated).

---

## Pages under test

| # | Page | Route | Identifier (visible text) | Table? |
|---|------|-------|---------------------------|--------|
| 1 | AI Cockpit | `/ai-cockpit` | "Your Driving Mode" | — |
| 2 | Morning Huddle | `/morning-report` | "Morning Huddle" | ✓ |
| 3 | Smart Scheduling | `/scheduling` | "Smart Scheduling" | — |
| 4 | Patients Now | `/patients` | "Patients Now" | ✓ |
| 5 | Treatment Plans | `/treatment` | "Treatment Plan Analysis" | — |
| 6 | Insurance Verification | `/insurance` | "Insurance Verification" | — |
| 7 | Claims | `/claims` | "Claims" | — |
| 8 | Payments (RCM) | `/payments` | "Payments (RCM)" | — |
| 9 | Fee Optimization | `/fee-optimization` | "Fee Optimization" | ✓ |
| 10 | Voice Agent | `/voice-agent` | "AI Voice Agent (Call Center)" | ✓ |
| 11 | Inbox | `/inbox` | "Inbox" | — |
| 12 | Reputation Management | `/reputation-management` | "Reputation Management" | — |
| 13 | Agent Management | `/agent-management` | "Agent Management" | ✓ |
| 14 | Growth Console | `/growth-console` | "Growth Console" | — |
| 15 | ROI Report | `/roi-report` | "ROI Report" | — |
| 16 | Website Builder | `/website-builder` | "Website Builder" | — |
| 17 | Settings | `/settings` | "Settings" | — |

---

## Group 1 — Authenticated per-page checks (17 tests)

For **each** page above, one test verifies all of:

| Check | Expected Result |
|-------|-----------------|
| Loads at its route | URL matches the route; not redirected to `/login` |
| Identity | The page's identifier text is visible |
| Sidebar present | Manual Drive `nav` is visible |
| Table (where marked ✓) | A data table renders |

## Group 2 — Sidebar navigation (2 tests)

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| N1 | Navigate via **sidebar links** (not URL) across a spread of pages (Smart Scheduling, Claims, Voice Agent, Growth Console, Settings) | Each opens the correct route + identifier |
| N2 | Session persists across a reload on a deep page (`/patients`) | Stays authenticated (no `/login` bounce) |

## Group 3 — Auth guard (16 tests)

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| G1–G16 | Each protected route (all pages except `/ai-cockpit`) visited **while unauthenticated** | Redirects to `/login` |

---

**Total: 35 automated test cases (17 per-page + 2 navigation + 16 auth-guard),
run on Chromium, Firefox, and WebKit.**

## Notes discovered during automation

- Several pages use **h2/h3 or plain text** for their title rather than an h1
  (Reputation Management, ROI Report, Website Builder), so identifiers are
  matched by **visible text** rather than heading level.
- The **Treatment Plans** sidebar link opens a page titled **"Treatment Plan
  Analysis"** (link text and page heading differ).
- Some sidebar links carry an icon child (e.g. **Growth Console** shows a `$`),
  which could make a plain click miss on some engines; `navigateToSection`
  scrolls in, clicks (with a forced fallback), and confirms the route change,
  falling back to the href for determinism.

## Not covered (by design)

- Deep interaction inside each page (tabs, filters, forms, exports). This suite
  is a per-page regression/smoke layer; individual pages can be deep-tested
  separately (as done for Patient Intake).
- Any action with side effects (saving Settings, sending, running agents,
  publishing, write-backs).

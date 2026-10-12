# AI Cockpit — Regression Test Report

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Page:** AI Cockpit (`/ai-cockpit`)
**Practice:** amazing dental - 3 (demo)
**Run date:** 01 Oct 2026
**Browsers:** Chromium, Firefox, WebKit (Desktop, 1920×1080)
**Runner:** Playwright Test, 1 worker
**Spec:** `tests/sdp/ai-cockpit.spec.ts`

---

## Summary

| Browser | Total | Passed | Failed | Flaky | Duration |
|---------|-------|--------|--------|-------|----------|
| Chromium | 30 | 30 | 0 | 0 | ~6.7 min |
| Firefox | 30 | 30 | 0 | 1 (passed on retry) | ~7.2 min |
| WebKit | 30 | 30 | 0 | 1 (passed on retry) | ~7.1 min |

**Result: PASS** — 30/30 green on all three engines (90 executions, 0 unexpected failures).

---

## Results by group

| Group | Area | Tests | Passed |
|-------|------|-------|--------|
| A | Access & Page Load | 3 | 3 |
| B | Header | 5 | 5 |
| C | Top Navigation | 1 | 1 |
| D | Hero & Safety Ladder | 4 | 4 |
| E | Driving Mode | 2 | 2 |
| F | Agents | 5 | 5 |
| G | Extra Services | 2 | 2 |
| H | Practice Performance | 2 | 2 |
| I | Locations & Automation Status | 4 | 4 |
| J | Navigation round-trip & footer | 2 | 2 |
| **Total** | | **30** | **30** |

---

## Detailed results

| # | Test | Status |
|---|------|--------|
| A1 | Authenticated user reaches the AI Cockpit | ✅ |
| A2 | Unauthenticated access redirects to login | ✅ |
| A3 | "Set Your Driving Mode" / welcome modal dismissed | ✅ |
| B1 | Practice name shown | ✅ |
| B2 | Agents count badge shown | ✅ |
| B3 | Credit balance control shown | ✅ |
| B4 | Manual Drive button present | ✅ |
| B5 | User identity (email) shown | ✅ |
| C1 | All cockpit nav anchors present | ✅ |
| D1 | Policy label present | ✅ |
| D2 | All four safety-ladder rungs present | ✅ |
| D3 | Active rung (Recommendation) indicated | ✅ |
| D4 | Network stats strip present | ✅ |
| E1 | "Your Driving Mode" section present | ✅ |
| E2 | All five driving-mode options present | ✅ |
| F1 | "Your AI is recommending" counters | ✅ |
| F2 | "Agents Queued for Simulation" + Advance button | ✅ |
| F3 | "Available Agents" list renders | ✅ |
| F4 | "Let AI handle everything" checkbox checked | ✅ |
| F5 | "Create Agents & Add to Queue" button present | ✅ |
| G1 | Extra Services section with cards | ✅ |
| G2 | Reputation Management "Activated" state | ✅ |
| H1 | Practice Health metrics shown | ✅ |
| H2 | Gross Production Forecast with legend | ✅ |
| I1 | Locations table columns present | ✅ |
| I2 | At least one location row renders | ✅ |
| I3 | Location search box present | ✅ |
| I4 | Pagination summary shown | ✅ |
| J1/J2 | Manual Drive <-> AI Cockpit round-trip | ✅ |
| J3 | Footer links present | ✅ |

---

## Observations / notes

- **Two first-visit modals** overlay the hero after login (the "Meet your new AI
  Cockpit" welcome dialog, gated by a localStorage flag, and the "Set Your
  Driving Mode" modal). The suite clears whichever appears via a native
  JS-dispatched click and only proceeds once the hero is unobscured — this was
  the main stabilization needed.
- **Flaky (both passed on retry, 0 unexpected):** Firefox once on D3 (active-rung
  text timing), WebKit once on A2 (auth redirect timing). Both transient.
- **Locations headers are UPPERCASE** via CSS, so the column assertion is
  case-insensitive.
- A lingering `cockpit-modal-overlay` can intercept the Manual Drive click; the
  round-trip helper clears modals first and uses a forced-click fallback.

## Safety

Everything is read-only. No Safety-Ladder rung, Driving Mode, agent creation,
simulation advance, or location-level automation setting was ever changed.

## How to run

```bash
# AI Cockpit regression on Chromium
npx playwright test tests/sdp/ai-cockpit.spec.ts --project=chromium --workers=1

# Cross-browser (one project at a time)
npx playwright test tests/sdp/ai-cockpit.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/ai-cockpit.spec.ts --project=webkit  --workers=1

# View the HTML report
npm run report
```

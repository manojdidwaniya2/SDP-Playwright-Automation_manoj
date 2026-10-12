# Growth Console — Regression Test Cases

**Page:** Growth Console (`/growth-console`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/growth-console.spec.ts`
**Page object:** `pages/GrowthConsolePage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Context

On the demo practice the Growth Console is **not subscribed**, so the page renders
a marketing / upsell landing: a "not subscribed" status note, a value-proposition
section, three feature bullets, "See the demo" / "How it works" buttons, and an
embedded demo video. "How it works" opens a "Growth Console Guide".

## Safety / scope

All cases are **read-only and non-destructive**:

- The suite NEVER clicks "Start the Setup Wizard" inside the guide or otherwise
  begins the subscription / booking-page setup.
- It only opens and closes the guide and asserts the landing content.

## Case list (15 tests)

### A — Access & Page Load (3)
A1 authenticated load, A2 auth redirect, A3 subtitle.

### B — Header (1)
B1 heading "Growth Console".

### C — Not-subscribed landing (2)
C1 not-subscribed status note, C2 value-proposition heading.

### D — Feature bullets (3)
AI-powered campaigns, Branded booking page, Real-time performance.

### E — Demo video & actions (3)
E1 demo video iframe, E2 See the demo button, E3 How it works enabled.

### F — How it works guide (2)
F1 opens "Growth Console Guide", F2 closes back (setup not started).

### G — Navigation (1)
G1 AI Cockpit button navigates.

## Notes

- The guide contains a "Start the Setup Wizard" CTA and an 11-step booking-page
  setup — the suite deliberately never starts it.
- The embedded demo video (iframe) can shift layout slightly as it loads; on
  Firefox the "See the demo" / AI Cockpit assertions occasionally needed a retry.

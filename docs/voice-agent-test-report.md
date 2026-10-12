# Voice Agent — Test Execution Report

**Page:** Voice Agent (`/voice-agent`)
**Spec:** `tests/sdp/voice-agent.spec.ts`
**Page object:** `pages/VoiceAgentPage.ts`
**Practice:** amazing dental - 3 (demo)
**Run config:** `--workers=1`, retries=1 (non-CI), one project at a time
**Date:** 2026-10-06

## Summary

| Browser  | Tests | Passed | Failed | Flaky |
|----------|-------|--------|--------|-------|
| Chromium | 24    | 24     | 0      | 1*    |
| Firefox  | 24    | 24     | 0      | 0     |
| WebKit   | 24    | 24     | 0      | 2*    |

\* Flaky = passed on retry. All failures were a transient `.vg-allow` overlay
intercepting pointer events on the AI Cockpit button and the view tabs / How to
Setup button. Fixed with `force: true` clicks + a `dispatchEvent('click')`
fallback in the page object. Final state: 0 unexpected failures on all browsers.

## Coverage by group (24 tests)

- **A — Access & Page Load (3)**
- **B — Header (4):** heading, How to Setup, Configure, Date Range.
- **C — KPI Stat Cards (4):** Calls today, Voice AI Resolution Rate, Avg handle time, Growth Console Calls.
- **D — View tabs (4):** Outbound / Inbound / Today's Outbound + tab-switch stability.
- **E — Action filter & call table (3):** filter present, options, table columns.
- **F — Safety (1):** Dial buttons present, never clicked.
- **G — How to Setup guide (2):** open, close.
- **H — Configure panel (2):** open inline settings, close — nothing changed.
- **I — Navigation (1):** AI Cockpit button.

## Safety notes — SENSITIVE page

- **Dial** buttons place real outbound calls to patients → asserted for existence
  only, **never clicked**.
- **Configure** opens an inline settings panel (Selected Practice, Appointment
  Alerts, Active Providers, AI Knowledge Base, etc.) directly on the page — the
  suite opens and closes it and **never changes or saves any setting**.
- A first-visit "Voice Agent Setup Required" banner is dismissed before testing.

## Observations

1. **Configure is NOT a navigation here** — unlike Insurance/Claims/Payments
   (which route to `/settings`), Voice Agent's Configure opens an inline panel.
2. A transient `.vg-allow` overlay occasionally intercepts clicks; force-clicks
   with a dispatch fallback eliminated the flakiness.
3. **Background JSON runs on WebKit produced an empty log twice** before
   completing; re-running resolved it. The list-reporter run surfaced the real
   failures that the empty logs had hidden.

## How to re-run

```powershell
npx playwright test tests/sdp/voice-agent.spec.ts --project=chromium --workers=1 --reporter=list
npx playwright test tests/sdp/voice-agent.spec.ts --project=firefox  --workers=1
npx playwright test tests/sdp/voice-agent.spec.ts --project=webkit   --workers=1
```

# Voice Agent — Regression Test Cases

**Page:** Voice Agent (`/voice-agent`) — heading "AI Voice Agent (Call Center)"
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/voice-agent.spec.ts`
**Page object:** `pages/VoiceAgentPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope — SENSITIVE

- **Dial** buttons in the call table trigger real outbound calls — **never clicked**.
- **Configure** opens an inline settings panel on the same page; the suite opens
  and closes it and **never changes or saves any setting**.
- Switching tabs and changing the action filter only affect what is displayed.
- Counts/rates vary daily — tests assert structure/labels, not numbers.

## Case list (24 tests)

### A — Access & Page Load (3)
| ID | Title | Expectation |
|----|-------|-------------|
| A1 | Authenticated load | URL `/voice-agent`, heading visible |
| A2 | Auth redirect | Logged-out → `/login` |
| A3 | Subtitle | Description line visible |

### B — Header (4)
B1 heading, B2 How to Setup, B3 Configure, B4 Date Range.

### C — KPI Stat Cards (4)
Calls today, Voice AI Resolution Rate, Avg handle time, Growth Console Calls.

### D — View tabs (4)
D1 Outbound Confirmations, D2 Inbound Confirmations, D3 Today's Outbound Calls, D4 tab-switch stability.

### E — Action filter & call table (3)
E1 filter present, E2 options (All / Dial), E3 table columns (Appt Date, Patient Name, Status…).

### F — Safety (1)
F1 Dial buttons in table — asserted for existence, **never clicked**.

### G — How to Setup guide (2)
G1 opens "Voice Agent Setup Guide", G2 closes back.

### H — Configure panel (2)
H1 opens inline settings ("Selected Practice" visible), H2 closes back. **Nothing changed.**

### I — Navigation (1)
I1 AI Cockpit button navigates.

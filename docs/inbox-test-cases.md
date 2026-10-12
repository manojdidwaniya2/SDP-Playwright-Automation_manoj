# Inbox — Regression Test Cases

**Page:** Inbox (`/inbox`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/inbox.spec.ts`
**Page object:** `pages/InboxPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope

All cases are **read-only and non-destructive**:

- **Write-back Controls** is asserted for presence only — **never clicked** (it
  can enable automatic PMS write-back).
- Per-row **Action** controls (confirm / reschedule / decline) write to the PMS
  and are **never interacted with**.
- Switching categories/status tabs and opening the How to Use modal only affect
  what is displayed.
- Message counts vary daily — tests assert structure/labels, not numbers.

## Case list (27 tests)

### A — Access & Page Load (3)
A1 authenticated load, A2 auth redirect, A3 subtitle.

### B — Header (3)
B1 heading "Inbox", B2 Write-back Controls present, B3 How to Use enabled.

### C — Category buttons (7)
Appointment Requests, New Patient Requests, Reminder Confirmations, Eligibility
Tasks, Payment Requests, Patient Intake (6 presence checks) + C7 category-switch stability.

### D — Status tabs (6)
Pending, Done, Confirmed, Reschedule Requested, Declined (Cancelled) (5 presence
checks) + D6 tab-switch stability.

### E — Message table (3)
E1 table present, E2 column headers (Patient Name, Appointment Date…), E3
write-back info bar ("Auto write-back is disabled").

### F — Patient Intake category (1)
F1 switching to Patient Intake exposes Sent / Received tabs
(patient_portal_msgs-backed).

### G — Safety (1)
G1 Write-back Controls present, **never clicked**.

### H — How to Use modal (2)
H1 opens "Inbox — How to Use", H2 closes back.

### I — Navigation (1)
I1 AI Cockpit button navigates.

## Notes

- The Patient Intake category's Sent/Received tabs are backed by the
  `patient_portal_msgs` table — the same store used by the Patient Intake module
  for every intake email/SMS send.
- On the demo, auto write-back is disabled and most categories show empty tables;
  tests assert structure so they stay stable as messages arrive.

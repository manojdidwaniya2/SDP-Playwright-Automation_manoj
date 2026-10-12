# Agent Management — Regression Test Cases

**Page:** Agent Management (`/agent-management`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/agent-management.spec.ts`
**Page object:** `pages/AgentManagementPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope

All cases are **read-only and non-destructive**:

- The suite switches tabs and status filters only.
- It **never edits, activates/deactivates, or deletes an agent**, and never opens
  a destructive action from a row.
- Agent counts/metrics vary — tests assert structure/labels, not numbers.

## Case list (16 tests)

### A — Access & Page Load (3)
A1 authenticated load, A2 auth redirect, A3 subtitle.

### B — Header (1)
B1 heading "Agent Management".

### C — View tabs (4)
C1 Recurring Agents, C2 One-Time Agents, C3 Agent Insights, C4 tab-switch stability.

### D — Status filter (3)
D1 Active, D2 Inactive, D3 toggle stability.

### E — Agents table (3)
E1 table present, E2 column headers (Agent Name, Status, Message Type…),
E3 Details control appears for existing agent rows.

### F — Agent Insights (1)
F1 Insights tab shows metric cards (Agents Created, Emails Sent, Open Rate…).

### G — Navigation (1)
G1 AI Cockpit button navigates.

## Notes

- The default (Recurring Agents / Active) view shows a seeded "Bulk Payment
  Request" agent on the demo. Tests assert table structure, not the row data.
- The Agent Insights tab exposes metric cards: Agents Created, Active Agents,
  Emails Sent, Texts Sent, Open Rate, Book Rate, Adjusted Production.
- Column headers mount slightly after the table element appears; E2 waits for the
  "Agent Name" header before reading all headers to avoid a race.

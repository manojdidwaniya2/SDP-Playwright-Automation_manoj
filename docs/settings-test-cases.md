# Settings — Regression Test Cases

**Page:** Settings (`/settings`)
**Practice under test:** amazing dental - 3 (demo)
**Spec:** `tests/sdp/settings.spec.ts`
**Page object:** `pages/SettingsPage.ts`
**Browsers:** Chromium, Firefox, WebKit

## Safety / scope — MOST SENSITIVE PAGE

This page holds all practice configuration. The suite is **strictly read-only**:

- NEVER clicks **Save** (persists configuration). Save stays disabled because the
  suite never changes a control.
- NEVER changes any dropdown, radio, or checkbox (which would enable Save).
- NEVER uploads a logo (Practice Branding) and NEVER adds/edits/deletes an email
  recipient (Email Alerts).
- Only switches category tabs (a view change) and asserts structure, labels, and
  the disabled state of Save/Cancel.

## The 14 settings categories

Practice Profile, Insurance Verification, Fee Optimization, Payments (RCM), OTC
Payments Mapping, Users & roles, Voice Agent, Campaign Templates, Application
Settings, Claim Enrollments, Write-back Controls, Reputation, HMO-PPO, ROI Report.

## Case list (16 tests)

### A — Access & Page Load (3)
A1 authenticated load, A2 auth redirect, A3 subtitle.

### B — Header (1)
B1 heading "Settings".

### C — Category navigation (1)
C1 all 14 category tabs are present (checked in one session).

### D — Practice Profile info (5)
D1 Practice Information, D2 Account Information, D3 PMS Information,
D4 APIs Writeback Capabilities, D5 Practice Configuration block.

### E — Config form safety (2)
E1 Save button disabled with no unsaved changes, E2 Cancel button disabled.

### F — Category switching (3)
F1 Application Settings, F2 Users & roles, F3 return to Practice Profile.

### G — Navigation (1)
G1 AI Cockpit button navigates.

## Notes

- The category nav renders **twice** (desktop + responsive); the first copy in
  DOM order is hidden, so the page object targets the **visible** button
  (`filter({ visible: true })`).
- Group C was consolidated into a single test to avoid 13 redundant logins (each
  test logs in via `beforeEach`), keeping the run within time limits.
- Practice Information / Account Information / PMS Information / APIs Writeback
  cards are read-only displays; the editable Practice Configuration block keeps
  Save/Cancel disabled until a change is made — which the suite never does.

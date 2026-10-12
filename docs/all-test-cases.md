# SDP Playwright Automation — Master Test Case Index (Module-wise)

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Practice under test:** amazing dental - 3 (demo)
**Browsers:** Chromium, Firefox, WebKit (each suite run on all three)
**Last updated:** 2026-10-08

This index is organized **module by module**. Each module has its own detailed
case document (`docs/<module>-test-cases.md`) and execution report
(`docs/<module>-test-report.md`). The counts below are the number of `test(...)`
definitions in each spec; a few groups are data-driven loops that expand into
more tests at runtime (noted where relevant).

All suites are **read-only / non-destructive** on the live demo practice: no
campaigns sent, no payments or calls triggered, no claims processed, no settings
saved, no downloads fired, no agents created/edited/deleted.

---

## Summary table

| # | Module | Route | Spec | Cases doc | Report doc | Tests |
|---|--------|-------|------|-----------|------------|-------|
| 1 | Login | `/login` | `login.spec.ts` | login-test-cases.md | login-test-report.md | 31 |
| 2 | Patient Intake (core) | `/intake-form-controller` | `patient-intake.spec.ts` | patient-intake-test-cases.md | patient-intake-test-report.md | 36 |
| 3 | Patient Intake (mutations) | `/intake-form-controller` | `patient-intake-mutations.spec.ts` | patient-intake-test-cases.md | patient-intake-test-report.md | 11 |
| 4 | Patient Intake (flows) | `/intake-form-controller` | `patient-intake-flows.spec.ts` | patient-intake-test-cases.md | patient-intake-test-report.md | 10 |
| 5 | Sidebar pages (smoke) | all | `sidebar-pages.spec.ts` | sidebar-pages-test-cases.md | sidebar-pages-test-report.md | 4* |
| 6 | AI Cockpit | `/ai-cockpit` | `ai-cockpit.spec.ts` | ai-cockpit-test-cases.md | ai-cockpit-test-report.md | 30 |
| 7 | Morning Huddle | `/morning-report` | `morning-huddle.spec.ts` | morning-huddle-test-cases.md | morning-huddle-test-report.md | 24 |
| 8 | Smart Scheduling | `/scheduling` | `smart-scheduling.spec.ts` | smart-scheduling-test-cases.md | smart-scheduling-test-report.md | 22 |
| 9 | Patients Now | `/patients` | `patients-now.spec.ts` | patients-now-test-cases.md | patients-now-test-report.md | 21 |
| 10 | Treatment Plans | `/treatment` | `treatment-plans.spec.ts` | treatment-plans-test-cases.md | treatment-plans-test-report.md | 18* |
| 11 | Insurance Verification | `/insurance` | `insurance-verification.spec.ts` | insurance-verification-test-cases.md | insurance-verification-test-report.md | 23 |
| 12 | Claims | `/claims` | `claims.spec.ts` | claims-test-cases.md | claims-test-report.md | 19 |
| 13 | Payments (RCM) | `/payments` | `payments.spec.ts` | payments-test-cases.md | payments-test-report.md | 25 |
| 14 | Fee Optimization | `/fee-optimization` | `fee-optimization.spec.ts` | fee-optimization-test-cases.md | fee-optimization-test-report.md | 17* |
| 15 | AI Clinical Scribe | `/ai-clinical-scribe` | `ai-clinical-scribe.spec.ts` | ai-clinical-scribe-test-cases.md | ai-clinical-scribe-test-report.md | 15 |
| 16 | Voice Agent | `/voice-agent` | `voice-agent.spec.ts` | voice-agent-test-cases.md | voice-agent-test-report.md | 21* |
| 17 | Inbox | `/inbox` | `inbox.spec.ts` | inbox-test-cases.md | inbox-test-report.md | 18* |
| 18 | Reputation Management | `/reputation-management` | `reputation-management.spec.ts` | reputation-management-test-cases.md | reputation-management-test-report.md | 24* |
| 19 | Agent Management | `/agent-management` | `agent-management.spec.ts` | agent-management-test-cases.md | agent-management-test-report.md | 16 |
| 20 | Growth Console | `/growth-console` | `growth-console.spec.ts` | growth-console-test-cases.md | growth-console-test-report.md | 13* |
| 21 | ROI Report | `/roi-report` | `roi-report.spec.ts` | roi-report-test-cases.md | roi-report-test-report.md | 15 |
| 22 | Website Builder | `/website-builder` | `website-builder.spec.ts` | website-builder-test-cases.md | website-builder-test-report.md | 16 |
| 23 | Settings | `/settings` | `settings.spec.ts` | settings-test-cases.md | settings-test-report.md | 16 |
| 24 | Login Lockout (opt-in) | `/login` | `login-lockout.spec.ts` | login-lockout-test-cases.md | — | 2** |

`*` Count is `test()` definitions; some groups are data-driven loops that expand
into more runtime tests (e.g. Treatment/Fee/Voice/Inbox/Reputation/Growth stat-card
and category loops). The per-module docs list the logical cases.
`**` Login Lockout is **skipped by default** (opt-in via `RUN_LOCKOUT_TEST=1`, run last).

**Total test definitions: 467** (excluding the 2 opt-in lockout tests: 465).

---

## 1. Login — `/login`
Groups: A Page Load & Elements · B Field Behavior · C Validation (negative) ·
D Successful Login & routing · E Forgot Password / Username (open + validate,
no submit) · F Security (SQLi / XSS input safety).
Detail: `docs/login-test-cases.md`.

## 2–4. Patient Intake — `/intake-form-controller`
Split across three specs:
- **Core (36):** access, stat cards, 6-tab navigation, Smart/Custom Agent tables,
  Search Patient, Filled Forms (Existing/New), Template Library, How to Use modal.
- **Mutations (11):** create-template flow, draft lifecycle (create→verify→delete,
  self-cleaning), row-actions menu, Configure Codes, agent no-data guards.
- **Flows (10):** Search-Patient send flow (channels, Send never clicked),
  Source/Publish rules, Filled-Forms view & download, Inbox Patient Intake tabs.
Detail: `docs/patient-intake-test-cases.md`.

## 5. Sidebar pages (smoke) — all routes
Data-driven smoke layer: each of the 17 post-login routes loads with its heading
and sidebar, plus navigation and auth-guard checks. Superseded per-page by the
deep suites below. Detail: `docs/sidebar-pages-test-cases.md`.

## 6. AI Cockpit — `/ai-cockpit`
Groups A–J: access (incl. two first-visit modals), header, top navigation, hero
& Safety Ladder (4 rungs, read-only), driving mode, agent cards, columns,
manual-drive overlay, modals, navigation. Detail: `docs/ai-cockpit-test-cases.md`.

## 7. Morning Huddle — `/morning-report`
Groups A–I: access, header, date picker, KPIs, provider rows & details,
View Details, table structure, navigation. Detail: `docs/morning-huddle-test-cases.md`.

## 8. Smart Scheduling — `/scheduling`
Groups A–H: access, header, calendar, view toggles, modals, filters, navigation.
Detail: `docs/smart-scheduling-test-cases.md`.

## 9. Patients Now — `/patients`
Groups A–H: access, header, segment library, results panel, patient table,
actions (Run Agent enable-only, never clicked), modals, footer/navigation.
C3 is data-dependent (skips if no segment selectable). Detail: `docs/patients-now-test-cases.md`.

## 10. Treatment Plans — `/treatment`
Groups A–H: access, header, 4 KPI stat cards, Treatment Funnel (6 stages),
High-Value Opportunities (read-only search, 17-option Category select, Edit
Filters), actions (Send Follow-Up never clicked, Export CSV not triggered),
How to Use modal, navigation. Detail: `docs/treatment-plans-test-cases.md`.

## 11. Insurance Verification — `/insurance`
Groups A–H: access, header, 3 KPI cards, Today's Appointments, status filter &
read-only search, actions (Verify / Retry Writeback never clicked, Export PDF not
triggered, History toggle), Configure→/settings, navigation.
Detail: `docs/insurance-verification-test-cases.md`.

## 12. Claims — `/claims`
Groups A–H: access, header, Ready/Processed tabs, toolbar (editable search,
conditional Expand All, Export claim not triggered), results/empty-state, How to
Setup modal, Configure→/settings, navigation. Detail: `docs/claims-test-cases.md`.

## 13. Payments (RCM) — `/payments`  ⚠️ high-sensitivity
Groups A–J: access, header, AR-balance filter, 3 KPI cards, Checkout panel
(read-only patient search, disabled Amount Due, payment-method buttons never
clicked), RCM Operations (Preview + AR Bulk Payment Request never clicked),
Transactions modal, How to Setup modal, Configure→/settings, navigation.
Detail: `docs/payments-test-cases.md`.

## 14. Fee Optimization — `/fee-optimization`
Groups A–G: access, header, 3 KPI cards, Top Opportunities table (7 columns),
Run Optimizer panel (Run Fee Optimizer present + disabled, never clicked), How to
Use modal, navigation. Detail: `docs/fee-optimization-test-cases.md`.

## 15. AI Clinical Scribe — `/ai-clinical-scribe`
Groups A–F: access, header, Today's Appointments, Today/Week/Month view toggle,
read-only search, navigation (no scribe session started). Detail: `docs/ai-clinical-scribe-test-cases.md`.

## 16. Voice Agent — `/voice-agent`  ⚠️ sensitive
Groups A–I: access, header, 4 KPI cards, view tabs, action filter & call table,
safety (Dial never clicked), How to Setup guide, Configure inline panel (opened/
closed, nothing changed), navigation. Detail: `docs/voice-agent-test-cases.md`.

## 17. Inbox — `/inbox`
Groups A–I: access, header, 6 category buttons, 5 status tabs, message table,
Patient Intake (Sent/Received), safety (Write-back Controls never clicked), How
to Use modal, navigation. Detail: `docs/inbox-test-cases.md`.

## 18. Reputation Management — `/reputation-management`
Groups A–J: access, header (+ Demo badge), 6 KPI cards, Dashboard/Review Inbox
tabs, filters, charts, chart toggles, safety (Create Business never clicked, no
review responded to), How it works modal, navigation. Detail: `docs/reputation-management-test-cases.md`.

## 19. Agent Management — `/agent-management`
Groups A–G: access, header, 3 view tabs, Active/Inactive filter, agents table,
Agent Insights metric cards, navigation (no agent edited/activated/deleted).
Detail: `docs/agent-management-test-cases.md`.

## 20. Growth Console — `/growth-console`
Groups A–G: access, header, not-subscribed landing, feature bullets, demo video
& actions, How it works guide (Start-the-Wizard never clicked), navigation.
Detail: `docs/growth-console-test-cases.md`.

## 21. ROI Report — `/roi-report`
Groups A–G: access, header/hero (driving-mode-dependent text), Daily/Weekly
toggle & Export PDF (not triggered), Yesterday's ROI cards, report sections,
Settings deep-links (not followed), navigation. Detail: `docs/roi-report-test-cases.md`.

## 22. Website Builder — `/website-builder`
Groups A–F: access, Dashboard/Website tabs, dashboard content, Website tab
(Template Gallery), safety (Edit/Add/Continue/Resume/Preview never clicked),
navigation. Detail: `docs/website-builder-test-cases.md`.

## 23. Settings — `/settings`  ⚠️ most sensitive
Groups A–G: access, header, 14 category tabs, Practice Profile read-only info,
config form safety (Save/Cancel asserted disabled, never clicked), category
switching, navigation (no setting changed, no logo upload, no email edits).
Detail: `docs/settings-test-cases.md`.

## 24. Login Lockout — `/login`  (OPT-IN / RUN LAST)
L1 five failed attempts → progressive throttle (2s/6s, `(N/5 attempts)`) →
15-minute temporary lock (verified live; threshold is **5**, not 3). L2 correct
credentials refused during an active lock (needs a disposable account). Skipped
unless `RUN_LOCKOUT_TEST=1`; run after everything else. Detail: `docs/login-lockout-test-cases.md`.

---

## How to run

```powershell
# One module (example):
npx playwright test tests/sdp/payments.spec.ts --project=chromium --workers=1 --reporter=list

# One module across all browsers:
npx playwright test tests/sdp/payments.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/payments.spec.ts --project=webkit  --workers=1

# Everything EXCEPT the opt-in lockout (lockout is skipped by default):
npx playwright test tests/sdp --project=chromium --workers=1

# Lockout suite, LAST and on its own:
$env:RUN_LOCKOUT_TEST=1
npx playwright test tests/sdp/login-lockout.spec.ts --project=chromium --workers=1 --reporter=list
Remove-Item Env:RUN_LOCKOUT_TEST
```

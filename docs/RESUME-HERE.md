# Resume Here — SDP Regression Automation

_Last updated: 2026-10-05 (end of session)_

## Where we are in the page-by-page plan

Deep, read-only, cross-browser (Chromium/Firefox/WebKit) suites, one page at a time.

### Completed & green (all 3 browsers)
| Page | Route | Spec | Tests |
|------|-------|------|-------|
| Patient Intake | `/intake-form-controller` | patient-intake*.spec.ts (3 files) | 57 |
| Login | `/login` | login.spec.ts | 31 |
| Sidebar smoke (all 17) | — | sidebar-pages.spec.ts | 35 |
| AI Cockpit | `/ai-cockpit` | ai-cockpit.spec.ts | 30 |
| Morning Huddle | `/morning-report` | morning-huddle.spec.ts | 24 |
| Smart Scheduling | `/scheduling` | smart-scheduling.spec.ts | 22 |
| Patients Now | `/patients` | patients-now.spec.ts | 21 (1 data-dep skip) |
| Treatment Plans | `/treatment` | treatment-plans.spec.ts | 26 |
| Insurance Verification | `/insurance` | insurance-verification.spec.ts | 23 |

### Completed since (added to the table above)
| Claims | `/claims` | claims.spec.ts | 19 (1 data-dep skip) |
| Payments (RCM) | `/payments` | payments.spec.ts | 25 |
| Fee Optimization | `/fee-optimization` | fee-optimization.spec.ts | 19 |
| AI Clinical Scribe | `/ai-clinical-scribe` | ai-clinical-scribe.spec.ts | 15 |

- Claims — green on all 3 (Chromium 19, Firefox 18+1 skip, WebKit 19). Docs done.
- Payments (RCM) — green on all 3 (25/25 each). High-sensitivity: never clicks
  payment-method buttons, Preview, or AR Bulk Payment Request; never types Amount
  Due. Configure → /settings. Docs done.
- Fee Optimization — green on all 3 (19/19 each). No Configure button; only
  "How to Use". Run Fee Optimizer verified present+disabled, never clicked. Docs done.

- AI Clinical Scribe — green on all 3 (15/15 each). Simplest Clinical page: no
  How to Use/Configure, no modals; read-only search; Today/Week/Month toggle. Docs done.

## NEXT UP — Voice Agent (`/voice-agent`)

Not yet started. Follow the standard flow: explore live via MCP → present case
list → build `pages/VoiceAgentPage.ts` (+ export) → write
`tests/sdp/voice-agent.spec.ts` → Chromium stabilize → Firefox + WebKit →
write `docs/voice-agent-test-cases.md` + `docs/voice-agent-test-report.md`.

Remaining after that: Inbox `/inbox` →
Reputation Management `/reputation-management` → Agent Management `/agent-management`
→ Growth Console `/growth-console` → ROI Report `/roi-report` →
Website Builder `/website-builder` → Settings `/settings`.

NOTE: session cookie expired overnight; the MCP browser needed a fresh login
(fill username/password + Sign In) at the start of today's session.

## Claims page facts (from live exploration)
- Heading: "Claims" (h1). Subtitle: Practice / Location / Data refreshed / Refresh Interval.
- Header buttons: optional "Show Summary" toggle (conditional), How to Setup, Configure.
- **Configure navigates to `/settings`** (not a modal) — assert URL only, change nothing.
- How to Setup modal heading: "Claims — How to Setup"; close via `button[aria-label="Close"]`.
- Tabs: "Ready to Process" / "Processed" (Processed activates, shows empty-state on demo).
- Toolbar: date range, **editable** search ("Search claims..."), conditional "Expand All",
  "Export claim" (disabled when no data — never trigger the download).
- Demo practice has 0 claims → assert structure/labels + empty-state, not counts.

## Next pages after Claims (one-by-one)
Payments (RCM) `/payments` → Fee Optimization `/fee-optimization` →
AI Clinical Scribe `/ai-clinical-scribe` → Voice Agent `/voice-agent` →
Inbox `/inbox` → Reputation Management `/reputation-management` →
Agent Management `/agent-management` → Growth Console `/growth-console` →
ROI Report `/roi-report` → Website Builder `/website-builder` → Settings `/settings`.

## Standing conventions
- Credentials in `config/.env` (`SDP_USERNAME` / `SDP_PASSWORD`); practice "amazing dental - 3".
- Read-only / non-destructive on the live demo: never send campaigns/follow-ups, never
  Verify/Retry-Writeback, never process claims, never trigger downloads, never edit configs.
- Assert structure/labels, not daily-varying $ / % / counts.
- Login helper: LoginPage.login() → DashboardPage.dismissWelcomeModal() → page.goto(route).
- Run cross-browser one project at a time with `--workers=1` (background + poll `reports/*.log`).
- Page objects live in `pages/` and are re-exported from `pages/index.ts`.
- Specs live in `tests/sdp/`. Docs live in `docs/`.

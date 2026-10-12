# Patient Intake Module — Regression Test Report

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Module:** Patient Intake (`/intake-form-controller`) + Inbox (`/inbox`)
**Practice:** amazing dental - 3 (demo)
**Run date:** 15 Sep 2026
**Browser / project:** Chromium (Desktop Chrome, 1920×1080)
**Runner:** Playwright Test, 1 worker
**Specs:**
- `tests/sdp/patient-intake.spec.ts` (read-only, groups A–I)
- `tests/sdp/patient-intake-mutations.spec.ts` (data-mutating, groups J–N)
- `tests/sdp/patient-intake-flows.spec.ts` (business-flow, groups O–R)

---

## Summary

| Metric | Value |
|--------|-------|
| Total tests | 57 |
| ✅ Passed | 57 |
| ❌ Failed | 0 |
| ⏭️ Skipped | 0 |
| ⚠️ Flaky | 0 |
| Total duration | ~14.1 min |

**Result: PASS** — all 57 regression checks green.

_Source: `reports/results.json` (`expected: 57, unexpected: 0, skipped: 0, flaky: 0`)._

Breakdown: **36 read-only** (A–I) + **11 data-mutating** (J–N) + **10
business-flow** (O–R). The mutating suite creates and then deletes its own
templates, so it self-cleans and leaves the practice unchanged.

---

## Results by group

| Group | Area | Tests | Passed |
|-------|------|-------|--------|
| A | Access & Page Load | 3 | 3 |
| B | Stat Cards | 3 | 3 |
| C | Tab Navigation | 8 | 8 |
| D | Smart Agent Tab | 4 | 4 |
| E | Custom Agent Tab | 3 | 3 |
| F | Search Patient Tab | 2 | 2 |
| G | Filled Forms Tabs | 4 | 4 |
| H | Template Library Tab | 8 | 8 |
| I | How to Use Modal | 1 | 1 |
| J | Create Template — flow & validation | 5 | 5 |
| K | Template lifecycle (create → verify → delete) | 1 | 1 |
| L | Row actions menu | 2 | 2 |
| M | Configure Codes (read-only) | 1 | 1 |
| N | Agent actions with no data | 2 | 2 |
| O | Search Patient — new-patient send view | 4 | 4 |
| P | Template Source & Publish rules | 3 | 3 |
| Q | Filled Forms — View & Download | 2 | 2 |
| R | Inbox — Patient Intake Sent/Received | 1 | 1 |
| **Total** | | **57** | **57** |

---

## Detailed results — business-flow suite (O–R)

| # | Test | Status |
|---|------|--------|
| O1 | Searching an unknown patient reveals the send-new-patient form | ✅ |
| O2 | Email channel shows the Email Address field | ✅ |
| O3 | Enabling the Text channel reveals the Phone Number field | ✅ |
| O4 | Send is disabled until valid, then enabled (never clicked) | ✅ |
| P1 | Default templates report Source = Default | ✅ |
| P2 | A Live form has no Publish action in its ⋮ menu | ✅ |
| P3 | A newly created template reports Source = Custom, then deleted | ✅ |
| Q1 | Existing Filled Forms — View opens a response with Download PDF | ✅ |
| Q2 | New Filled Forms — View opens a response with Download PDF | ✅ |
| R1 | Inbox exposes Patient Intake with Sent/Received tabs | ✅ |

_(Read-only groups A–I and mutating groups J–N pass as in the prior run; see
git history / the HTML report for the full per-test list.)_

---

## Flow coverage mapped to the documented business flow

| Business step | Covered by |
|---------------|-----------|
| Login → Patient Intake, templates auto-provisioned (never empty) | A1–A4, H2 |
| Templates in `sdp_form_master` / pages in `sdp_form_pages` (create) | J1–J5, K1 |
| Smart Agent auto-matches form by appointment proccodes | D1–D4, N1 |
| Custom Agent — user selects any/all templates | E1–E3, N2 |
| Search Patient — existing vs new-patient send view | F1–F2, O1–O4 |
| Existing Patients Filled Forms — View + Download | G1, G3, Q1 |
| New Patients Filled Forms — View + Download | G2, Q2 |
| Template Library, Configure Codes (categories) | H1–H8, M1 |
| Source: Custom (created) / Default (seeded) | P1, P3 |
| Live form → no Publish in ⋮ | P2 |
| Sends recorded in `patient_portal_msgs` → Inbox Sent/Received | R1 |

---

## Observations / notes

- **Self-cleaning mutations:** Group J/K/L/P tests create real draft templates
  on the demo practice, then delete them within the same test.
- **⋮ dropdown off-viewport:** menu items are clicked via a native JS-dispatched
  click in the page object.
- **Draft sorting:** new drafts sort to the end of the paginated list; the suite
  filters by **Draft** to surface them reliably.
- **"New Patient" protection:** its ⋮ menu still lists Delete, but the form is
  flagged protected via a title/aria note.
- **No appointment data:** Run Agent / Select Template correctly stay disabled;
  empty-state ("No appointments found.") is shown (group N).
- **New-patient send:** group O verifies the send form and validation but never
  clicks Send (would dispatch a real email/SMS + write `patient_portal_msgs`).
- **Transient login 500:** `/api/v1/auth/login` intermittently returns HTTP 500;
  `LoginPage.login()` retries to absorb it.

## Cross-browser results

The full suite was run per browser project (`--workers=1`, one project at a time
to protect the shared template data):

| Browser | Result | Notes |
|---------|--------|-------|
| Chromium | 57/57 pass | 0 flaky |
| Firefox | 57/57 pass | 1 test needed a retry (0 unexpected) |
| WebKit | 57/57 pass | see fix below |

**WebKit fix:** the three template-creation tests (K1, L1, P3) initially timed
out on WebKit because the newly-created draft row re-rendered too slowly after
applying the Draft filter. `PatientIntakePage.createDraftTemplate()` now retries
the filter and re-opens the Template Library tab up to three times before
asserting, which makes the flow reliable on all three engines (re-verified green
on Chromium, Firefox, and WebKit).

## Writeback (Open Dental) — deferred

The Writeback button was not present on the demo practice; the Inbox banner
states *"Auto write-back is disabled — Your PMS supports new appointment
write-back, but automatic write-back is turned off."* Writeback automation is
deferred until write-back is enabled on the practice.

## Reports & artifacts

- **HTML report:** `reports/html/index.html` — `npm run report`.
- **JSON results:** `reports/results.json`.
- Screenshots/video/trace captured only on failure (none this run).

## How to run

```bash
# Full Patient Intake regression (all three suites) on Chromium
npx playwright test tests/sdp/patient-intake.spec.ts tests/sdp/patient-intake-mutations.spec.ts tests/sdp/patient-intake-flows.spec.ts --project=chromium --workers=1

# Individual suites
npx playwright test tests/sdp/patient-intake.spec.ts --project=chromium --workers=1            # read-only (A–I)
npx playwright test tests/sdp/patient-intake-mutations.spec.ts --project=chromium --workers=1  # mutating (J–N)
npx playwright test tests/sdp/patient-intake-flows.spec.ts --project=chromium --workers=1      # flow (O–R)

# View the HTML report
npm run report
```

> **Note:** Run the mutating and flow suites with `--workers=1` and only against
> a demo / test practice. They create and delete templates and fill (but never
> submit) the new-patient send form; single-worker execution avoids collisions.

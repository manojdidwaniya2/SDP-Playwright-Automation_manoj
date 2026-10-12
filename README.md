# SDP Patient Intake — Playwright Automation (with MCP)

Regression test automation for the **Patient Intake** module of the SDP
(Self Driving Practice) app — https://sdp.sikkasoft.com/intake-form-controller —
built with Playwright and explored/authored via Playwright MCP in Kiro IDE.

## What's covered

57 automated tests across three suites (Chromium/Firefox/WebKit):

| Suite | File | Groups | Tests |
|-------|------|--------|-------|
| Read-only | `tests/sdp/patient-intake.spec.ts` | A–I | 36 |
| Data-mutating (demo practice) | `tests/sdp/patient-intake-mutations.spec.ts` | J–N | 11 |
| Business-flow | `tests/sdp/patient-intake-flows.spec.ts` | O–R | 10 |

See `docs/patient-intake-test-cases.md` for the full case list and
`docs/patient-intake-test-report.md` for the latest run report.

> The mutating and flow suites create/delete their own templates and fill (but
> never submit) the new-patient send form. Run them with `--workers=1` against a
> **demo / test practice** only.

## Project structure

```
SDP-Playwright-Automation/
├── .kiro/settings/mcp.json    # MCP server config (Playwright browser control)
├── config/
│   ├── .env                   # Environment variables (not committed)
│   ├── .env.example           # Template for env vars
│   └── environments.ts        # Multi-environment config
├── pages/                     # Page Object Model
│   ├── BasePage.ts
│   ├── LoginPage.ts           # Login (+ transient-500 retry)
│   ├── DashboardPage.ts       # Post-login welcome modal / sidebar
│   ├── PatientIntakePage.ts   # Patient Intake module
│   ├── InboxPage.ts           # Inbox → Patient Intake Sent/Received
│   └── index.ts
├── tests/sdp/                 # Patient Intake test specs
│   ├── patient-intake.spec.ts
│   ├── patient-intake-mutations.spec.ts
│   └── patient-intake-flows.spec.ts
├── docs/                      # Test-case list + run report
├── playwright.config.ts       # chromium / firefox / webkit projects
├── tsconfig.json
└── package.json
```

## Getting started

### 1. Install

```bash
npm install
npx playwright install chromium firefox webkit
```

### 2. Configure

```bash
cp config/.env.example config/.env
```

Edit `config/.env`:

```env
SDP_BASE_URL=https://sdp.sikkasoft.com/
SDP_USERNAME=your_test_user
SDP_PASSWORD=your_test_password
```

### 3. Run

```bash
# Full Patient Intake regression on Chromium
npx playwright test tests/sdp/patient-intake.spec.ts tests/sdp/patient-intake-mutations.spec.ts tests/sdp/patient-intake-flows.spec.ts --project=chromium --workers=1

# Cross-browser (one project at a time, sequential to protect shared data)
npx playwright test tests/sdp/ --project=chromium --workers=1
npx playwright test tests/sdp/ --project=firefox  --workers=1
npx playwright test tests/sdp/ --project=webkit   --workers=1

# View the HTML report
npm run report
```

## Using MCP with Kiro

The project includes MCP config for the Playwright browser server
(`.kiro/settings/mcp.json`). In Kiro you can drive the live site interactively —
explore pages, find selectors, validate flows — and turn those explorations into
coded specs.

## Notes / known constraints

- The auth endpoint (`/api/v1/auth/login`) intermittently returns HTTP 500;
  `LoginPage.login()` retries to absorb it.
- **Writeback** (Open Dental) is currently disabled on the demo practice, so the
  Writeback button is hidden and that flow is not yet automated.
- Not automated (needs data / side effects / config): actually sending via Run
  Agent or new-patient Send, Upload PDF, procedure-code mapping edits, Writeback.

# API task → module mapping

Backs the `Module` column added to `SDP_API_Team_Tasks_with_Module.xlsx`.

Evidence collected on 2026-11-17 against the live app at https://sdp.sikkasoft.com,
signed in as `manoj.didwaniya@gmail.com` (Super Admin, practice `4-2 amazing dental - 3`,
Sikka MasterID `D43386`). Read-only: login plus page navigation, no writes.

## Module names come from the app, not from the sheet

`GET /api/v1/user-management/roles` returns, for every role, the permissions whose
category is `Module Access`. That is the authoritative module list the backend gates on:

| Permission code | Display name |
| --- | --- |
| `module.admin_console` | Admin Console |
| `module.ai_clinical_scribe` | AI Clinical Scribe |
| `module.campaign_management` | Campaign Management |
| `module.claims` | Claims |
| `module.fee_optimization` | Fee Optimization |
| `module.growth_console` | Growth Console |
| `module.inbox` | Inbox |
| `module.insurance` | Insurance Verification |
| `module.morning_huddle` | Morning Huddle |
| `module.patients` | Patients Now |
| `module.patient_intake` | Patient Intake |
| `module.patient_statement` | Patient Statement |
| `module.payments` | Payments (RCM) |
| `module.reputation` | Reputation Management |
| `module.roi_report` | ROI Report |
| `module.scheduling` | Smart Scheduling |
| `module.settings` | Settings |
| `module.treatment_plans` | Treatment Plans |
| `module.voice_agent` | Voice Agent |
| `module.website_builder` | Website Builder |

Roles on this tenant: Super Admin, National Admin, Regional Manager, Group Manager,
Location Manager. Super Admin and Regional Manager have 20 of the 21 module permissions
(Super Admin is missing `module.patient_statement`; Regional Manager is missing
`module.admin_console`).

## Which API prefix belongs to which module

`scripts/map-module-apis.mjs` logs in, visits each Manual Drive sidebar page and records
the `/api/v1` calls that page makes. Full capture: `reports/module-api-map.json`.

| Module | Route | API prefixes observed |
| --- | --- | --- |
| AI Cockpit (Live Atlas) | `/ai-cockpit` | `/live-atlas`, `/auth/authorized-practices/{id}`, `/auth/supported-pmses` |
| Morning Huddle | `/morning-report` | (only the shared calls below) |
| Smart Scheduling | `/scheduling` | `/SmartScheduling/*`, `/AccountReceivables`, `/VoiceAgent/Providers`, `/VoiceAgent/Settings` |
| Patients Now | `/patients` | `/patient-now/*`, `/ai-cockpit/agents` |
| Treatment Plans | `/treatment` | `/treatment-plans/*`, `/patient-now/*` |
| AI Clinical Scribe | `/ai-clinical-scribe` | `/AmbientScribe/*` |
| Insurance Verification | `/insurance` | `/SmartScheduling/Appointments`, `/sdpsettings/FetchWritebackSetting` |
| Claims | `/claims` | `/claims/*`, `/sdpsettings/FetchWritebackSetting` |
| Payments (RCM) | `/payments` | `/dejavoo/*`, `/Brex/*`, `/GetProviders`, `/AccountReceivables` |
| Fee Optimization | `/fee-optimization` | `/FeeOptimizer/*` |
| Voice Agent | `/voice-agent` | `/VoiceAgent/*` |
| Inbox | `/inbox` | `/sdpsettings/FetchWritebackSetting` |
| Patient Intake | `/intake-form-controller` | `/patient-intake/*` |
| Reputation Management | `/reputation-management` | (only the shared calls below) |
| Agent Management | `/agent-management` | (only the shared calls below) |
| Growth Console | `/growth-console` | (only the shared calls below) |
| ROI Report | `/roi-report` | `/sdpsettings/GetROIReport*`, `/sdpsettings/ROIReportChartData`, `/sdpsettings/GetReport*` |
| Website Builder | `/website-builder` | `/website-builder/*` |
| Settings | `/settings` | `/sdpsettings/*`, `/sdpgeneralsetting/*`, `/user-management/*`, `/hierarchy/*` |

Every page also calls `GET /api/v1/sdpsettings/GetFirstFSDDate`,
`POST /api/v1/user-management/me/touch-login` and `POST /api/v1/visit-tracker/log`, so
those three are platform-wide rather than module-owned.

## Why many rows say "Platform"

Of the 44 tasks, 25 are not owned by a module: they cover authentication, session and
token handling, HMAC, CORS, security headers, logging, rate limiting, CI and
infrastructure, and they apply to every `/api/v1/*` route. Attributing them to a module
would be wrong. They carry `Platform (<area>)` instead, with the area in brackets so the
column still filters usefully.

## Gaps worth raising with the API team

1. **Perio Chart has no module permission.** Four tasks (API-01, API-02, API-14, API-24)
   turn on a Perio Chart module gate, but the live role payload has no `module.perio_chart`
   and nothing under `/perio-chart` is called by any sidebar page on this tenant. The
   closest owner is AI Clinical Scribe, which the mapping uses. Confirm whether the gate
   is supposed to be `module.ai_clinical_scribe` or a new module code.
2. **`/patient-documents/*` and `/owner-projection/*` have no module either** (API-14,
   API-24, API-30, API-37). They are PHI routes with no visible module owner.
3. **`module.campaign_management`, `module.patient_statement` and `module.admin_console`
   never appear in the sheet**, so no task covers them. Admin Console is the gate that
   API-13's scope resolver work lands on.
4. **Agent Management, Growth Console and Reputation Management call no module API** from
   their landing page, so the sheet's route lists cannot be cross-checked for them here.

## Reproducing

```powershell
node scripts/map-module-apis.mjs      # writes reports/module-api-map.json
python scripts/add-module-column.py   # writes the workbook copy
```

The original `SDP_API_Team_Tasks excel.xlsx` is not modified.

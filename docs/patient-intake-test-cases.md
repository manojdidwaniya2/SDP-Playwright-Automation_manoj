# Patient Intake Module — Regression Test Cases

**Module:** Patient Intake (`/intake-form-controller`)
**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Practice under test:** amazing dental - 3 (live)
**Automation:** Playwright + Page Object Model
**Spec file:** `tests/sdp/patient-intake.spec.ts`
**Page object:** `pages/PatientIntakePage.ts`

> **Safety note:** All cases are **read-only / non-destructive**. Because the
> tests run against a live production practice, they never create, send,
> upload, or delete forms, templates, or patient data. They exercise
> navigation, tab switching, element presence, filters, search activation,
> pagination, and an informational modal only.

---

## Group A — Access & Page Load

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| A1 | Authenticated user reaches the intake page | Log in, open `/intake-form-controller` | URL contains `/intake-form-controller`; "Patient Intake" heading visible |
| A2 | Direct navigation while authenticated | Navigate directly to the route | Page renders with heading and tabs (covered together with A1) |
| A3 | Unauthenticated access is blocked | Visit the route without a session | Redirects to `/login` |
| A4 | Header elements present | Load the page | Heading, "How to Use" button, and description text all visible |

## Group B — Stat Cards

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| B1 | "Packets Sent to Patient" card renders | Card title visible |
| B2 | "Packets Filled by Patient" card renders | Card title visible |
| B3 | "Fill Rate" card renders | Card title and a percentage value visible |

## Group C — Tab Navigation

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| C1 | All six tabs visible | Smart Agent, Custom Agent, Search Patient, Existing Patients Filled Forms, New Patients Filled Forms, Template Library |
| C2 | Smart Agent is the default active tab | Smart Agent tab flagged active on load |
| C3 | Switch to Custom Agent | Custom Agent active; "choose which form" instruction shown |
| C4 | Switch to Search Patient | Search Patient active; "Patient Responses" heading shown |
| C5 | Switch to Existing Patients Filled Forms | "Existing Patients Filled Forms" heading shown |
| C6 | Switch to New Patients Filled Forms | "New Patients Filled Forms" heading shown |
| C7 | Switch to Template Library | "+ New Template" button shown |
| C8 | Active-tab highlighting | Clicked tab is active; previously active tab is not |

## Group D — Smart Agent Tab

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| D1 | Appointments table columns | Appt Date, Appt Time, Patient Name, Email, Phone, Last Reach Out Date, Procedure Codes, Form Name all present |
| D2 | Date picker present | "Open date picker" button visible |
| D3 | Search box present | "Search patient, email, phone..." field visible |
| D4 | Run Agent disabled with no selection | "Run Agent" button disabled |

## Group E — Custom Agent Tab

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| E1 | Instructional text present | "...choose which form(s) to send" visible |
| E2 | Select Template disabled with no selection | "Select Template" button disabled |
| E3 | Appointments table columns | Appt Date, Patient Name, Email, Form Name present |

## Group F — Search Patient Tab

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| F1 | Patient Responses panel renders | "Patient Responses" heading + prompt text visible |
| F2 | Search field activates on click | Read-only field becomes focused/editable after clicking |

## Group G — Filled Forms Tabs (Existing & New)

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| G1 | Existing Filled Forms columns | Patient Name, Email, Phone, Form Category, Response Date, Intake Form |
| G2 | New Filled Forms columns | Same six columns |
| G3 | Existing Filled Forms has a search box | Search field visible |
| G4 | No-match search does not break table | Table container still rendered after a nonsense query |

## Group H — Template Library Tab

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| H1 | Template table columns | Form Name, Category Range, Source, Status present |
| H2 | Templates are listed | At least one template row rendered |
| H3 | Status filter options | All / Published / Draft available |
| H4 | Filter by Draft keeps table rendered | Table still visible after applying/clearing filter |
| H5 | Pagination summary shown | Matches "Showing N ..." |
| H6 | Next page navigation | Pagination remains valid after advancing |
| H7 | "+ New Template" button visible | Button present (not clicked — non-destructive) |
| H8 | "Configure Codes" button visible | Button present |

## Group I — How to Use Modal

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| I1 | Open modal | "Patient Intake — How to Use" dialog appears |
| I2 | Close modal | Modal dismisses |

---

**Read-only suite: 36 automated test cases across 9 functional groups (A–I).**

---

# Data-Mutating Test Cases (Groups J–N)

**Spec file:** `tests/sdp/patient-intake-mutations.spec.ts`

> **Environment:** These cases create and then delete their own form templates,
> so they must run against a **demo / test practice** (they are safe there
> because they self-clean). Each created template is removed at the end of its
> test. Do not point these at a real production practice.
>
> Kept read-only even here: **Configure Codes** (procedure-code mapping is
> shared across every practice in the account) and **Run Agent / Select
> Template** (need appointment data that isn't present).

## Group J — Create Template: flow & validation

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| J1 | "+ New Template" opens the create panel | "Create a New Template" panel with "Use our Default Forms" and "Build my own" |
| J2 | "Build my own" opens the Create New Form modal | Form Name field + "Start from scratch" / "Upload a PDF form" radios shown |
| J3 | Continue is disabled until a form name is entered | Continue disabled when empty, enabled after typing a name |
| J4 | Cancelling the Create New Form modal creates nothing | No template with that name exists afterward |
| J5 | Builder exposes the field palette and footer actions | Palette (Text, Checkbox, Radio, Dropdown, Signature…) + Save as Draft / Publish |

## Group K — Template lifecycle

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| K1 | Create a draft template, verify it appears, then delete it | New draft (Custom/Draft) appears in the table; after delete it is gone (self-cleaning) |

## Group L — Row actions menu

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| L1 | ⋮ menu of a created draft offers Preview/Edit/Publish/Delete | All four actions present; draft deleted as cleanup |
| L2 | Default "New Patient" form is flagged as protected | Row carries the "can be edited or renamed, but not deleted" note |

## Group M — Configure Codes (read-only)

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| M1 | Configure Codes dialog opens and closes | "Procedure code mapping" dialog opens, then closes (no changes made) |

## Group N — Agent actions with no appointment data

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| N1 | Smart Agent "Run Agent" is disabled with no appointments | Run Agent disabled; "No appointments found." shown |
| N2 | Custom Agent "Select Template" is disabled with no selection | Select Template disabled |

**Mutating suite: 11 automated test cases across 5 functional groups (J–N).**

---

# Business-Flow Test Cases (Groups O–R)

**Spec file:** `tests/sdp/patient-intake-flows.spec.ts`

> These cover behaviours tied to the module's documented business flow. All are
> **non-destructive** and stop **before any real send** — the "Send Intake Form
> to New Patient" and "Run Agent" actions write to `patient_portal_msgs` and
> dispatch a real email/SMS, so tests only verify form/validation state.

## Group O — Search Patient: new-patient send view

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| O1 | Searching an unknown patient reveals the send form | "No patient found matching…" + First/Last name fields + Email/Text channels |
| O2 | Email channel shows the Email Address field | Email is checked by default; "name@example.com" field visible |
| O3 | Enabling Text channel reveals the Phone Number field | "(555) 123-4567" phone field appears |
| O4 | Send is disabled until valid, then enabled (never clicked) | Disabled when empty; enabled after First/Last/Email filled — **not** sent |

## Group P — Template Source & Publish rules

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| P1 | Default templates report Source = Default | "New Patient" row shows Source = **Default** |
| P2 | A Live form has no Publish action | ⋮ menu of a Live form omits **Publish** (Edit still present) |
| P3 | A newly created template reports Source = Custom | Created draft shows Source = **Custom**, then deleted (self-cleaning) |

## Group Q — Filled Forms: View & Download

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| Q1 | Existing Filled Forms → View opens a response | "… — Intake Responses" modal + **Download PDF** (skips if no data) |
| Q2 | New Filled Forms → View opens a response | "… — Intake Responses" modal + **Download PDF** (skips if no data) |

## Group R — Inbox: Patient Intake messages

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| R1 | Inbox → Patient Intake exposes Sent/Received | "Patient Intake" category shows **Sent** (default) + **Received** tabs (from `patient_portal_msgs`) |

**Flow suite: 10 automated test cases across 4 functional groups (O–R).**

---

**Grand total: 57 automated test cases (36 read-only + 11 mutating + 10 flow).**

## Business-flow notes discovered during automation

- **Search Patient / new patient:** when the searched name has no match, the
  panel switches to a send form (First/Last name, Email + Text channels,
  conditional Email/Phone fields, "Send Intake Form to New Patient"). Send is
  disabled until valid. Automation never clicks Send (real email/SMS +
  `patient_portal_msgs` write).
- **Source labels:** created templates = **Custom**; seeded templates =
  **Default**; a template whose PDF was uploaded/updated = **Updated**.
- **Publish rule:** the ⋮ menu shows **Publish** only while a form is a Draft;
  **Live** forms have no Publish option.
- **Filled-forms View:** single-form patients show a form-name label; patients
  with multiple submissions get a form-selector dropdown. Every response modal
  has **Download PDF**.
- **Inbox:** Patient Intake messages appear under Inbox → **Patient Intake** with
  **Sent** / **Received** tabs, both sourced from `patient_portal_msgs`.

## Writeback (Open Dental) — blocked at the time of testing

The New Patients Filled Forms **Writeback** button was **not present** on the
demo practice during testing. The Inbox shows: *"Auto write-back is disabled —
Your PMS supports new appointment write-back, but automatic write-back is turned
off."* So the PMS supports Open Dental writeback, but it is **turned off**, which
hides the Writeback control. Writeback automation (search patient → select →
write back → "Written Back" status) is **deferred** until write-back is enabled
on the practice.

## Behaviour notes discovered during automation

- The ⋮ row-actions dropdown renders past the bottom of the viewport, so menu
  items are clicked via a native (JS-dispatched) click in the page object.
- Newly created drafts sort to the end of the paginated template list; the
  suite filters by **Draft** status to surface them reliably.
- The "New Patient" default form's ⋮ menu still lists **Delete**, but the form
  is protected (a title/aria note states it cannot be deleted).
- The login endpoint (`/api/v1/auth/login`) intermittently returns HTTP 500;
  `LoginPage.login()` retries to absorb it.

## Still not automated (needs data, side effects, or a config change)

- **Sending** an agent (Run Agent) or a new-patient intake form (Send) — real
  email/SMS + `patient_portal_msgs` writes; needs a safe test recipient.
- **Smart/Custom Agent selection → Run Agent enablement** — needs at least one
  appointment on the selected date whose proccode1–7 maps to a form category.
- **Publishing** a draft template and confirming it becomes Live/sendable.
- **Upload PDF** → field extraction → Update → "PDF Uploaded" + Source = Updated
  (needs a sample PDF; changes the template).
- **Writeback** to Open Dental (write-back is currently disabled on the practice).
- **Modifying procedure-code mappings** (account-wide, shared across practices).

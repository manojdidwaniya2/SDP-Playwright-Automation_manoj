# Payments (RCM) — Bank Details Configuration: Test Report

**Feature under test** — Settings → Payments (RCM): the bank-details ("Payouts")
configuration, and the practice-scope checkbox on step 2 of the
"Connect bank account" wizard.

| | |
|---|---|
| Environment | `https://devsdp.sikkasoft.com` (QA / non-production payment gateway) |
| Date | 2 November 2026 |
| Browser | Chromium (Playwright) |
| Spec | `tests/sdp/payments-rcm-bank-details.spec.ts` |
| Page object | `pages/PaymentsRcmSettingsPage.ts` |
| Automated result | **49 passed, 2 skipped** (3.6 min) |

---

## 1. Requirement verification

### Requirement 1 — bank details show when Sikka Merchant is the default

**Verified, but the rule is not what the requirement states.**

The requirement says "if `sikka_merchant` is the default payment type". Two
separate controls exist on this page and the wording maps to neither cleanly:

- **"Default Payment Type"** — a dropdown of PMS types (Check / Cash /
  Credit Card / Patient Refund). It has no `sikka_merchant` option and has no
  effect on the bank section.
- **"Provider configuration"** — where Sikka Merchant carries the **Default**
  badge. This is closer to the gate, but is not sufficient on its own.

Evidence from auditing all six practices (`scripts/payout-snapshot.mjs`):

| Practice | Default provider | Bank section |
|---|---|---|
| 4-1 amazing dentall-2 | Global Payments Payrix | absent |
| 2 LARGE TEST DATABASE | Global Payments Payrix | absent |
| 4-0 Unassigned | Sikka Merchant | present |
| 3 EagleSoft | Sikka Merchant | present |
| 1 Demonstration Dentist | Sikka Merchant | present |
| 4-2 amazing dental - 3 | Sikka Merchant | **absent** (changed mid-session — see §5) |

So a non-Sikka default reliably hides the section, but a Sikka default does
**not** guarantee it appears. Practice 4-2 has Sikka Merchant as default and no
bank section. The actual gate also involves the practice's payment onboarding
record (`GET /api/v1/onboarding/boarding-status/{practice_id}`).

**The visibility rule should be documented explicitly**, because "Sikka is
default" is not a sufficient condition.

Covered by Group D (positive, 6 tests) and Group I (negative, 5 tests).

### Requirement 2 — "same for all practices" checkbox

**Verified at UI level only. Persistence is NOT verified.**

Step 2 ("Review & confirm") has two checkboxes, both unchecked by default:

1. "I confirm this bank account belongs to the business listed above." — gates
   the **Confirm & connect** button
2. "Use this bank account for all my practices (6)" — the scope control; the
   count matches the six practices in the header selector

Confirmed: default scope is the current practice only; the checkbox toggles;
ticking scope alone does not enable Confirm; Confirm is disabled until ownership
is ticked. Covered by Group F (10 tests).

**Not confirmed:** whether unchecked actually writes to one practice and checked
writes to all six, including overriding a practice-specific account. That is
Group H, which is skipped — it requires clicking **Confirm & connect**, which
overwrites real payout destinations with no restore path.

---

## 2. API verification — is saved data returned?

**Yes, and it is masked server-side.**

`GET /api/v1/Brex/GetVendorDetails?practice_id=4-2&cust_id=4` → `200`

```json
{"Success":true,"Status":"Success","Message":"Details of Vendor Fetched",
 "Details":{"MasterID":"D43386","PracticeID":"4-2",
            "RoutingNumber":"*****0021","AccountNumber":"************1113",
            "AccountType":"CHECKING","AccountClass":"BUSINESS"}}
```

The saved account round-trips correctly and matches the UI exactly. The full
account and routing numbers **never reach the browser** — masking happens
server-side, which is the correct design. No sensitive-data leak found.

The default payment type also round-trips correctly:

`POST /api/v1/sdpgeneralsetting/get` with
`{"descrips":["SDP|DefaultPaymentType","SDP|DefaultPaymentTypeName"]}` →
`{"SDP|DefaultPaymentType":"71","SDP|DefaultPaymentTypeName":"Credit Card"}`,
matching the "Credit Card" shown in the dropdown.

### The wizard makes no API calls until the final submit

| Phase | API calls |
|---|---|
| Panel load | 21 |
| Opening "Change bank account" | **0** |
| Clicking Continue (step 1 → step 2) | **0** |

Every validation rule in §3 is **client-side only**. Nothing is validated by the
server before the final Confirm. A client calling the save endpoint directly
would bypass all of it, so the same rules must exist server-side.

---

## 3. Validation results — test bank accounts

18 cases prepared; **14 have confirmed results** (V15–V18 were lost to output
truncation, see §6). Each case takes a valid baseline and corrupts one field.

### Working correctly (8)

| ID | Input | Result |
|---|---|---|
| V01 | routing `021000021` (checksum-valid, Chase) | accepted |
| V07 | routing `110000000` (checksum-valid) | accepted |
| V04 | routing 8 digits `02100002` | blocked — "Routing Number must be 9 digits" |
| V06 | routing letters `abcdefghi` | blocked — input stripped, "Routing Number is required" |
| V08 | confirm field mismatched | blocked — "Account numbers do not match" |
| V12 | email `notanemail` | blocked — "Enter a valid email address" |
| V13 | email `a@` | blocked — "Enter a valid email address" |
| V14 | phone `41555` (5 digits) | blocked |

Empty-form submit correctly reports all seven required fields.

### Gaps — accepted when they should be rejected (6)

| ID | Input | Observed | Expected |
|---|---|---|---|
| **V02** | routing `021000022` | accepted | reject — fails ABA checksum |
| **V03** | routing `123456789` | accepted | reject — fails ABA checksum |
| **V05** | routing `000000000` | accepted | reject — not a valid routing number |
| **V09** | account `1` (one digit) | accepted | reject — below minimum length |
| **V10** | account `ABC123XYZ` | accepted | reject — must be numeric |
| **V11** | account 25 digits | accepted | reject — above maximum length |

The routing field checks **length only, never the ABA check digit**. Any
9-digit string passes. The account field has **no format or length validation
at all** — letters, a single digit, and 25 digits are all accepted and carried
through to the review screen.

These values would be submitted to the payment gateway and fail there, or worse,
create an unusable payout destination.

---

## 4. Defects found

| # | Severity | Finding |
|---|---|---|
| 1 | **High** | No ABA checksum validation on routing number (V02, V03, V05). Length-only check. |
| 2 | **High** | No validation on account number: non-numeric, 1-digit and 25-digit values all accepted (V09–V11). |
| 3 | **High** | Suspected state-mutating GET on the onboarding endpoint — see §5. |
| 4 | Medium | All wizard validation is client-side; no server-side enforcement before submit. |
| 5 | Medium | The default provider's own card offers an **enabled "Set as default"** button. The card carries the `--default` class and "Default" badge, so the control contradicts the state. Production shows "Already default", disabled. Captured as test `B5` via `test.fail()`. |
| 6 | Low | `POST /api/v1/dejavoo/PaymentTypesDetails` called with `{"PracticeID":"4-2"}` returns rows whose `PracticeID` field reads `"4-1"`. Data-consistency smell. |
| 7 | Low | Panel load issues 21 API calls. |
| 8 | Low (your code) | `BasePage.selectPractice()` matches labels with an **unanchored** substring regex. `"1"` also matches `4-1`; `"3"` also matches `amazing dental - 3`. It switches to the wrong practice and returns `true`. Any spec using it can assert against unintended data and still pass. **Left unchanged** — fixing it affects every spec that calls it. |

---

## 5. Environment state changed during testing — please read

**Practice 4-2 lost its visible payout destination while I was probing, and I
believe my probing caused it.**

Timeline:

| Time (UTC) | Observation |
|---|---|
| 10:45 | 4-2: Sikka Merchant default, Payouts **present** (`****1113`), Payrix badge "Not set up" |
| 11:38 | API/validation probe starts. First `GET /api/v1/onboarding/boarding-status/4-2` returns `"No onboarding record found for practice 4-2"` |
| 11:39:04 | An onboarding record is created: `merchant_id t1_mer_6ae876582280d672c801c6d`, `entity_id t1_ent_6ae87656108a99862df9fe0`, `current_status "In Progress"`, `live_status "Boarded"`, `payments_enabled true` |
| 11:43 | 4-2: Payouts **absent**, Payrix badge now **"Configured"** |

What I did and did not do: the probe opened the Payments (RCM) panel about 19
times and opened/discarded the wizard once per case. It **never** clicked
"Set up merchant account" and **never** clicked "Confirm & connect".

**Hypothesis, unproven:** `GET /api/v1/onboarding/boarding-status/{practice_id}`
provisions a merchant/entity onboarding record as a side effect. The record's
`created_at` falls inside the probe window and no other actor was involved. A
GET that mutates payment onboarding state would be a significant defect.

I **stopped probing rather than confirm this by repetition**, because the
endpoint appears to provision payment onboarding and I did not want to create
records across more practices.

**Needs your dev team to:** confirm whether that endpoint writes, and decide
whether 4-2's onboarding record should be reverted so the practice gets its
payout destination back.

A side effect worth noting: my suite originally assumed 4-2 had the bank
section. It now discovers a suitable practice at runtime
(`selectPracticeWithBankDetails()`), so this class of seeded-data drift no
longer produces false failures.

---

## 6. Not verified

1. **Group H — practice-scope persistence (2 tests, skipped).** Whether the
   checkbox genuinely writes to one practice vs all six. Needs
   `RUN_BANK_WRITE_TEST=1` plus real `BANK_*` values. Irreversible: the UI only
   ever shows masked numbers, so no snapshot can restore a previous account.
   Run H1 (one practice) before H2 (all six).
2. **Validation cases V15–V18** — phone non-numeric, whitespace-only business
   name, whitespace-only recipient name, and an XSS payload in the business
   name. Prepared but results lost to output truncation; I held off re-running
   because each case reloads the panel and that is the suspected mutation
   trigger.
3. **Server-side validation** — untestable without submitting, or without
   calling the save endpoint directly.
4. **Cross-browser** — Chromium only. Firefox and WebKit projects exist in
   `playwright.config.ts`.

---

## 7. Artefacts

| Path | Contents |
|---|---|
| `tests/sdp/payments-rcm-bank-details.spec.ts` | 51 tests, Groups A–I |
| `pages/PaymentsRcmSettingsPage.ts` | Page object with documented DOM map |
| `scripts/payout-snapshot.mjs` | Read-only per-practice payout audit |
| `scripts/probe-bank-api-and-validation.mjs` | API capture + validation matrix |
| `reports/payout-snapshot.json` | Latest per-practice audit |
| `reports/bank-api-and-validation.json` | Captured API calls and matrix results |

Run the suite:

```powershell
npx playwright test tests/sdp/payments-rcm-bank-details.spec.ts --project=chromium --workers=1
```

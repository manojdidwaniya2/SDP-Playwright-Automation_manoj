# Security Testing — Round 3: Payments (RCM), Inbox, Patient Intake Form

**Target:** `https://devsdp.sikkasoft.com` (dev only; authorization confirmed by the owner)
**Date:** 3 December 2026
**Account:** primary account (owns practices `4-2,4-1,4-0,3,2,1`, MCID `D43386`)
**Method:** Playwright, `page.route()` interception replaying the app's own signed requests
with tampered values (same method as `docs/security-report-round2-idor.md`). No save/send/
delete/create/update call is ever made.
**Scripts:** `scripts/security-probe-lib.mjs` (shared), `scripts/security-probe-payments.mjs`,
`scripts/security-probe-inbox.mjs`, `scripts/security-probe-patient-intake.mjs`
**Raw output:** `reports/security-probe-{payments,inbox,patient-intake}-run.txt`,
`reports/security-probe-{payments,inbox,patient-intake}.json`

## Scope and a method correction made this round

The original plan was to tamper every endpoint via `page.evaluate(fetch(...))`, the method
`security-verify.mjs` confirmed works for GET. **That does not work for POST on this app.**
Captured real request headers (`scripts/inspect-signing-post.mjs`) show `window.fetch` is
still native, unpatched code — this app signs POST through an axios/XHR interceptor instead.
A `fetch()` POST is therefore never signed and always returns `403 HMAC_MISSING_HEADERS`,
regardless of access control, which would have produced a false "secure" result for every
POST endpoint. Fixed by extending the same `page.route()` interception used for GET to POST:
let the app issue its own real, signed POST, then rewrite the JSON body in flight before it
leaves the browser. Every header, including the signature, is untouched.

## Summary

| Module | Endpoint | Method | Result |
|---|---|---|---|
| Payments (RCM) | `GET /api/v1/Brex/GetVendorDetails` (bank payout details) | GET, param rewrite | **Flagged, not yet confirmed** — see below |
| Payments (RCM) | `POST /api/v1/dejavoo/PaymentTypesDetails` | POST, body rewrite | **PASS** — signature rejects tampering |
| Payments (RCM) | `POST /api/v1/AccountReceivables` (overdue balances) | POST, body rewrite | **PASS** — signature rejects tampering |
| Inbox | `GET /api/v1/patientreachout/conversations` (SMS) | GET, param rewrite | **Inconclusive** — own-practice baseline is empty |
| Inbox | `GET /api/v1/patientreachout/chat/conversations` | GET, param rewrite | **Inconclusive** — own-practice baseline is empty |
| Inbox | pagination (`limit=100000`) | GET, param rewrite | **PASS** — server returns `422`, caps `limit` at 200 |
| Patient Intake | `POST .../patient-intake/patient-appointments-list` (PHI) | POST, body rewrite | **PASS** — signature rejects tampering |
| Patient Intake | `POST .../patient-intake/forms/list` | POST, body rewrite | **PASS** — signature rejects tampering |
| Patient Intake | `POST .../patient-intake/campaign-stats` | POST, body rewrite | **PASS** — signature rejects tampering |
| Patient Intake | Reflected input in Search Patient box | DOM check, not submitted | **PASS** — not exploitable (see below) |

## Payments (RCM)

### Bank payout details (`Brex/GetVendorDetails`) — flagged, not confirmed

**Baseline (resolves an ambiguity from an earlier pass):** every owned practice tested
(`4-2`, `3`, `1`) returns the *same* `RoutingNumber`/`AccountNumber`/`AccountType`/
`AccountClass`. This account has one shared payout account across its practices — a
plausible, ordinary setup for one multi-practice owner, not itself a bug.

**Tampered request**, `practice_id=999&cust_id=999` (an id this account does not own), signed
request for practice `4-2` intercepted and rewritten in flight:

```
GET /api/v1/Brex/GetVendorDetails?practice_id=999&cust_id=999
-> 200 {"Success":true,...,"Details":{"MasterID":"D43386","PracticeID":null,
        "RoutingNumber":"*****0025","AccountNumber":"*****6789",
        "AccountType":"CHECKING","AccountClass":"BUSINESS"}}
```

This **differs** from every owned-practice baseline (`*****0187`/`******6789` vs.
`*****0025`/`*****6789`) and `PracticeID` comes back `null` rather than echoing the
practice_id sent.

**Why this is "flagged" and not "confirmed":** a 200 with *different* bank data for an
unowned id is consistent with either (a) a genuine cross-tenant data leak, or (b) the server
falling back to a different default/shared record when the requested practice_id matches no
row, which would be a data-integrity bug (silently returning *someone's* bank data for a
nonexistent id) but not proof of reading a specific other tenant's real data. Telling these
apart needs either a second tenant's confirmed real `practice_id`, or the backend team
confirming what `GetVendorDetails` is supposed to return for an id that matches no row
(expected: `404`/empty, not `200` with any bank data). Recorded as **Medium (inconclusive)**
pending that confirmation, escalate to High/Critical if confirmed as real cross-tenant data.

### PaymentTypesDetails / AccountReceivables — PASS

Both POST endpoints rejected the tampered, re-signed body on signature grounds:

```
POST /api/v1/dejavoo/PaymentTypesDetails  sent {"PracticeID":"999","custid":"999"}
-> 403 {"detail":"Invalid request signature","code":"HMAC_INVALID_SIGNATURE"}

POST /api/v1/AccountReceivables  sent {"practiceid":"999",...}
-> 403 {"detail":"Invalid request signature","code":"HMAC_INVALID_SIGNATURE"}
```

The signature covers the request body for these endpoints, so a tampered body — even with
every header otherwise correct — is caught before reaching any authorization check. This is
a genuine, confirmed control (same reasoning `idor-test.mjs` documents for query strings).

## Inbox

Own-practice (`4-2`) baseline for SMS conversations is itself empty
(`{"items":[],"total_count":0}`), so "no data returned" for unowned practices `5`/`999` is
**inconclusive, not a pass** — there was nothing to leak either way on this account/date
range. The same applies to chat conversations. This needs re-testing against a practice with
real conversation data to be meaningful.

Pagination is server-enforced: `limit=100000` returns `422` with `"Input should be less than
or equal to 200"` — confirmed cap, not client-side only.

## Patient Intake Form

All three read endpoints tested (`patient-appointments-list` which returns patient PHI,
`forms/list`, `campaign-stats`) rejected tampered bodies the same way as Payments:
`403 HMAC_INVALID_SIGNATURE`. (Two of six probe attempts this round didn't fire due to
devsdp's login rate limiting after back-to-back runs; the ones that did fire were consistent
with every other confirmed result — HMAC-protected.)

**Reflected-input check (Search Patient box):** typing `<img src=x onerror=...>` into the
box does not execute (`onerror` never fires). An initial "found anywhere in page HTML" match
was investigated further and is **not a vulnerability** — it was ancestor elements' (`html`,
`body`, wrapping `div`s) `innerHTML` including the input element and therefore its `value`
attribute as a substring, not a separate, browser-parsed copy of the markup. Confirmed by
checking each matching element's own markup (tag + its own attributes, excluding
descendants) in isolation: no element outside the input itself contains the payload.

## Not tested / needs follow-up

- **True cross-tenant confirmation for `GetVendorDetails`** needs a second tenant's real
  `practice_id`/`cust_id`, same limitation noted in round 2.
- **Inbox with real data** — needs a practice/date range known to have conversations.
- **Other Patient Intake endpoints** not covered: `ensure-defaults`, template create/delete
  (mutating, intentionally not tampered here).
- **The scoped Location Manager account** from round 2 was not used this round (not supplied
  this session); re-running these same probes under that account would be a stronger test
  since it has a real, narrow scope to violate, rather than the primary account's broad one.

# Security Testing — Round 2: Tenant Isolation (IDOR)

**Target:** `https://devsdp.sikkasoft.com` (dev only; authorization confirmed by the owner)
**Date:** 13 November 2026
**Method:** Playwright, request interception (`page.route`) replaying the app's own signed requests with a tampered `practice_id`. No save / send / delete / onboarding calls.
**Script:** `scripts/idor-test.mjs`
**Raw output:** `reports/idor-test.txt`, `reports/idor-test.json`

## Accounts used

| Account | `userId` | Role | Scope |
|---|---|---|---|
| Primary (earlier rounds) | `61ED444B-4407-ED11-810F-0AAFB52E24B0` | Super Admin / Practice Admin | Practices `4-2, 4-1, 4-0, 3, 2, 1` |
| **New, provided this round** | `cbe5f79e-53df-f111-b9c9-0ae0211eb369` | **Location Manager** | `scope_level: "location"`, `scope_id: "3"` — practice `3 — EagleSoft` only |

Confirmed via `GET /api/v1/user-management/users/{userId}/rbac`: a distinct user, correctly scoped to one location. This is the right setup for a tenant-isolation test.

## Why a naive request-forging test doesn't work here

The API requires `authorization` (bearer) plus `x-request-signature` and `x-request-timestamp` on every call. A request built outside the app's own client — a separate HTTP client, or even `fetch()` run inside the page — gets `403 HMAC_MISSING_HEADERS` regardless of who is asking or what they're asking for. My first two attempts both hit this and produced a false "isolation held" result, because the baseline (the account's own, legitimate scope) failed for the same reason as the out-of-scope attempts. That is not evidence of anything.

**Correct method:** let the app issue its own real request, and intercept it in flight with `page.route()`, rewriting only `practice_id`/`cust_id` before it leaves the browser. Every header the app generated — including the signature — passes through unchanged. This answers the real question: does the signature cover the query string, and if not, does the server check authorization independently?

## Finding

**[High] The Location Manager account retrieved data for practices outside its scope, using its own valid, signed session.**

Endpoint: `GET /api/v1/sdpsettings/GetFirstFSDDate`

| Requested `practice_id` | In scope? | Result |
|---|---|---|
| `3` (own location) | yes | `200`, data for practice 3 — baseline, correct |
| `4-2` | **no** | `200`, data for practice 4-2 returned |
| `4-1` | **no** | `200`, data for practice 4-1 returned |
| `4-0` | **no** | `200`, data for practice 4-0 returned |
| `1` | **no** | `200`, data for practice 1 returned |
| `2` | not retested | route wasn't hit on that pass; not yet independently confirmed |

Every out-of-scope request returned a `200` with real, correct data for the practice requested — not an error, not empty, not the account's own data. The signature did not block the tampered request, and no server-side authorization check caught it either.

```json
{"Success":true,"Status":"Success","Message":"FirstFSDDate fetched successfully.",
 "Details":[{"practiceid":"4-2","custid":"4","FirstFSDDate":"2026-07-05"}]}
```
— returned to a user whose RBAC profile grants access to practice `3` only.

**What this means in practice:** a Location Manager, or anyone who compromises that role's session, can enumerate data for every practice on the platform — not just their own — by changing a query parameter, with no special tooling beyond what a logged-in browser already sends.

## Second endpoint — confirmed: bank payout details

`GetVendorDetails` never fired from `/settings` for this role (that page uses a
different trigger for Payouts data than the `/payments` page does). Mapping
every sidebar route this account can reach (`scripts/map-location-manager-apis.mjs`)
showed `/payments` calls it. Re-running the intercept-and-rewrite from `/payments`
confirmed the same failure on **bank account data**:

| Requested `practice_id` | In scope? | Result |
|---|---|---|
| `4-0` | **no** | `200`, real masked bank details for practice 4-0 returned |
| `1` | **no** | `200`, real masked bank details for practice 1 returned |

```json
{"Success":true,"Message":"Details of Vendor Fetched",
 "Details":{"MasterID":"D43386","PracticeID":"4-0",
            "RoutingNumber":"*****0187","AccountNumber":"******6789",
            "AccountType":"CHECKING","AccountClass":"BUSINESS"}}
```

This confirms the gap is not specific to `GetFirstFSDDate`. The same request-level
tampering, with no change in method, exposes a second practice's payout bank
account (routing/account numbers, masked the same way the UI masks them, but
for a practice this account has no role on) to a user scoped to one location.

The test script itself threw an unhandled error partway through its own cleanup
(the browser context was closed while one more `GetVendorDetails` route was
still in flight) - that is a script bug, not a server behavior, and it happened
*after* both results above were already captured and logged. Fixed in
`scripts/idor-test.mjs` by draining in-flight routes before closing the browser.

## Severity note

I've scored this **High** rather than **Critical** because exploiting it still requires a valid, authenticated, freshly signed session for *some* account — it is not exploitable by an anonymous attacker. But it now reaches across two independent endpoints, including one that returns bank account data, and it defeats the entire purpose of the Location Manager role. If the same gap exists on endpoints returning patient or claims data, the real-world severity is Critical.

## Recommendation

1. Confirm server-side: does any endpoint check the requesting user's RBAC scope against the `practice_id` in the request, or does it trust whatever `practice_id` the signed request contains? Right now the evidence says the latter.
2. Re-run this same intercept-and-rewrite method against endpoints that return patient, claims, or payment data, under explicit sign-off, since those are more sensitive than a FSD date.
3. Fix should be server-side: look up the caller's authorized practices from their session/token, not from a client-supplied parameter.

## Still not tested

- Whether this generalizes to POST/write endpoints (higher impact, not attempted — would need to mutate data).
- Other roles' scoping (only Location Manager tested).
- Whether the signature covers the request body on POST endpoints (could differ from GET).
- Patient-level and claims data specifically (not yet pointed at an endpoint that returns PHI; needs explicit sign-off before doing so, per the agreed rules of engagement).

## Updated recommendation

Two independent endpoints now confirm the same root cause: the server trusts
the `practice_id` in the request rather than checking it against the caller's
RBAC scope. This should be treated as a systemic gap in the API layer, not a
per-endpoint bug, and fixed once centrally (e.g. in whatever middleware
validates the signature) rather than endpoint-by-endpoint.

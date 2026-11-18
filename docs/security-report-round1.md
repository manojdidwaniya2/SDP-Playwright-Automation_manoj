# Security Testing — Round 1 (non-mutating recon)

**Target:** `https://devsdp.sikkasoft.com` (dev only; authorization confirmed by the owner)
**Date:** 2 November 2026
**Method:** Playwright, read-only. No save / send / delete / onboarding calls.
**Scripts:** `scripts/security-recon.mjs`, `scripts/security-verify.mjs`
**Raw output:** `reports/security-recon.*`, `reports/security-verify.*`

## Confirmed findings

| # | Severity | Finding | Evidence |
|---|---|---|---|
| 1 | **High** | CORS reflects any `Origin` with `Access-Control-Allow-Credentials: true`, on the real responses as well as the preflight. Also reflects `null`. | `evil.example`, `null` and the dev origin all echoed back in `ACAO` with `ACAC=true`; preflight allows `DELETE, PATCH, PUT, POST` and the `authorization` header. |
| 2 | **Medium** | No `Content-Security-Policy` on the login page. | Header absent. |
| 3 | **Medium** | No clickjacking protection: no `X-Frame-Options` and no CSP `frame-ancestors`. | Both headers absent. Framing is **inferred** from the missing headers; I did not capture a rendered cross-origin frame. |
| 4 | **Low** | `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` missing. | Headers absent. |
| 5 | **Medium** | `authData` (12 KB) kept in `sessionStorage`, readable by any script that runs in the page. | Together with no CSP, an XSS bug would expose the session. |
| 6 | Info | `Strict-Transport-Security` is present (`max-age=31536000; includeSubDomains`). | Good. |
| 7 | Info | Anonymous and garbage-bearer calls to 5 API endpoints all return `403`. | Good. |

**Context for #1.** Auth here is a bearer token plus HMAC signature held in `sessionStorage`, not cookies (zero cookies are set). A foreign site cannot read that, so the practical exploit path is narrower than a cookie-based app. It is still a real misconfiguration, and it combines badly with #2 and #5.

**Earlier observations that belong here** (from the Payments round): an `authentication_token` is sent in the body of `POST /api/v1/visit-tracker/log`, and `GET /api/v1/auth/authorized-practices` returns a `secret_key` field to the browser.

## NOT tested — do not read these as passes

My first run reported `403` on every authenticated probe. That looked like a pass and **was not**: those calls were missing the app's HMAC request signature, so they were rejected for that reason regardless of access control. I re-ran them from inside the page and got the same result, because the app signs requests in its own client wrapper rather than through global `fetch`.

| Area | Status |
|---|---|
| Cross-practice / cross-tenant access (IDOR) | **Untested** |
| Role-based access (what each role can reach) | **Untested** |
| Logout invalidating the old token | **Untested** — no logout control found with my locator |
| Server-side validation of bank fields | **Untested** (needs a save, which is irreversible) |
| XSS / injection in form fields | **Untested** |
| Lockout and brute-force limits | **Untested** (a lockout spec already exists, gated by `RUN_LOCKOUT_TEST`) |

## What the HMAC scheme tells us

The API rejects any request without a valid signature, which is a strong control against unauthenticated and replayed abuse. It also means:

- A real IDOR test must send a **validly signed** request for another practice's ID. That needs either a second account that legitimately owns fewer practices, or capturing a real request's signing headers.
- If the signature covers the query string, a tampered ID would fail on the signature and prove nothing about authorization. A second account avoids that problem.

## Needed to continue

1. A **second user** who owns fewer practices (ideally one practice only). This is the only clean way to test tenant isolation.
2. One user per role, plus the intended role-to-permission matrix.
3. Permission to run the **lockout test** on a throwaway account.
4. Decision on form-field injection tests: they submit payloads to dev, which can persist (e.g. a stored XSS string in a name field).

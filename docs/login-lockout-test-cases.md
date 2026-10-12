# Login — Account Lockout Test Cases (OPT-IN / RUN LAST)

**Page:** Login (`/login`)
**Spec:** `tests/sdp/login-lockout.spec.ts`
**Page object:** `pages/LoginPage.ts`
**Browsers:** Chromium (also runnable on Firefox / WebKit)

## Why this is a separate, opt-in suite

Triggering a lockout makes subsequent logins for that identifier fail for
**~15 minutes**. Every other suite logs in during its run, so running this
alongside them would break them. Therefore this spec:

- is **SKIPPED by default** — it only runs when `RUN_LOCKOUT_TEST=1` is set;
- must be run **LAST**, on its own, after all other suites have finished;
- uses a **throwaway username** for the automated case so the real account is
  never locked.

## Observed live behavior (probed 2026-10-08)

| Attempt | Message |
|---------|---------|
| 1 | "Login failed. Please try again." |
| 2 | "Login failed. Please try again." |
| 3 | "Please wait 2 seconds before trying again. (3/5 attempts)" |
| 4 | "Please wait 6 seconds before trying again. (4/5 attempts)" |
| 5 | "Account temporarily locked. Try again in 15:00." |

**Key finding:** the lockout threshold is **5 failed attempts, not 3.** From
attempt 3 the app applies a **progressive backoff** (2s → 6s) with an
`(N/5 attempts)` counter, and the **5th** failure triggers a **15-minute
temporary lock**. The lock is enforced per-identifier with a client-side
countdown (a fake username still triggers it).

## Case list (2 tests)

| ID | Title | Expectation | Account used |
|----|-------|-------------|--------------|
| L1 | Five failed attempts lock the account with progressive throttle | Attempts 1–2 generic failure; 3–4 throttle + `(N/5 attempts)`; 5 → "Account temporarily locked. Try again in 15:00"; never authenticates | **Throwaway** (`invalid_user_qa@example.com`) — safe |
| L2 | Correct credentials are refused while the account is locked | After locking a disposable account, submitting the CORRECT password is still rejected and stays on `/login` with the lock message | **Disposable real account** via env vars — opt-in |

### L2 safety gating

L2 is skipped unless **both** `LOCKOUT_TEST_USER` and `LOCKOUT_TEST_PASS` are
provided for a **disposable** real account you are willing to lock for ~15 min.
It is deliberately **not** wired to `SDP_USERNAME`/`SDP_PASSWORD`, so a stray run
can never lock the primary account used by all other suites.

## How to run (at the very end)

```powershell
# L1 only (safe, throwaway username):
$env:RUN_LOCKOUT_TEST=1
npx playwright test tests/sdp/login-lockout.spec.ts --project=chromium --workers=1 --reporter=list
Remove-Item Env:RUN_LOCKOUT_TEST

# L1 + L2 (L2 needs a DISPOSABLE real account; locks it ~15 min):
$env:RUN_LOCKOUT_TEST=1
$env:LOCKOUT_TEST_USER="disposable_account@example.com"
$env:LOCKOUT_TEST_PASS="itsRealPassword"
npx playwright test tests/sdp/login-lockout.spec.ts --project=chromium --workers=1 --reporter=list
Remove-Item Env:RUN_LOCKOUT_TEST, Env:LOCKOUT_TEST_USER, Env:LOCKOUT_TEST_PASS
```

## Operational guidance

- Run this **after** the full regression pass for other modules is complete.
- If L2 is run against the primary account by mistake, wait **15–20 minutes**
  for the lock to clear before running any other login-dependent suite.
- Default behavior (no env flag) = both tests skipped, zero side effects.

# Login Page — Regression Test Cases

**Application:** Self Driving Practice — https://sdp.sikkasoft.com/login
**Automation:** Playwright + Page Object Model
**Spec file:** `tests/sdp/login.spec.ts`
**Page object:** `pages/LoginPage.ts`

> **Safety note:** All cases are **non-destructive**. The only real side effect
> reachable on this page is submitting the Forgot Password / Forgot Username
> forms (they send a real reset email), so those tests only OPEN the view and
> verify the Submit enable/disable state — they never click Submit.

---

## Group A — Page Load & Elements

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| A1 | Login page loads at `/login` | URL is `/login`, page has a title |
| A2 | Welcome heading present | "Welcome Back" visible |
| A3 | Username field present & required | Textbox visible, `required` |
| A4 | Password field present, masked, required | Visible, `type=password`, `required` |
| A5 | Sign In button present & enabled | Visible and enabled |
| A6 | Forgot Password / Username links present | Both visible |
| A7 | Remember my username checkbox present | Visible, unchecked by default |
| A8 | Register link points to sign-up URL | `href = https://sikka.ai/SelfDrivingPractice` |
| A9 | Footer links present | Support, Terms of Service, Privacy Policy, HIPAA Policy |
| A10 | Authorized-use warning present | Warning paragraph visible |

## Group B — Field Behavior

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| B1 | Password masked by default | `type = password` |
| B2 | Toggle reveals password | After toggle, `type = text` |
| B3 | Toggle hides password again | After two toggles, `type = password` |
| B4 | Username accepts & retains input | Typed value retained |
| B5 | Remember checkbox toggles | Can be checked and unchecked |

## Group C — Validation (negative)

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| C1 | Submit with both fields empty | Stays on `/login`; native required-field message on username |
| C2 | Username only (no password) | Stays on `/login`; password required |
| C3 | Password only (no username) | Stays on `/login`; username required |
| C4 | Invalid credentials | Error message shown; stays on `/login` |
| C5 | Whitespace-only credentials | Rejected; stays on `/login` |

## Group D — Successful Login & Routing

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| D1 | Valid credentials sign in | Leaves `/login` (lands on `/ai-cockpit`) |
| D2 | Authenticated user revisits `/login` | Redirected away from the login form |
| D3 | Protected route while unauthenticated | Redirected to `/login` |

## Group E — Forgot Password / Username (open + validate, no submit)

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| E1 | Forgot Password opens reset view | "Forgot your Password?" heading + email field + Submit |
| E2 | Submit disabled until email entered | Disabled empty, enabled after typing (not clicked) |
| E3 | "Back to Login" returns to form | Login form shown again |
| E4 | Forgot Username opens recovery view | "Forgot your Username?" heading + email field + Submit |
| E5 | Submit disabled until email entered | Disabled empty, enabled after typing (not clicked) |
| E6 | "Back to Login" returns to form | Login form shown again |

## Group F — Security (input safety)

| ID | Test Case | Expected Result |
|----|-----------|-----------------|
| F1 | SQL-injection-style input | Not authenticated; stays on `/login`; no crash |
| F2 | XSS-style input | No script/dialog executes; stays on `/login` |

---

**Total: 31 automated test cases across 6 functional groups, run on Chromium,
Firefox, and WebKit.**

## Behaviour notes discovered during automation

- Empty/partial submits are blocked by **native HTML5 validation** on the
  `required` fields (no custom error banner for those).
- Invalid credentials show a **generic** "Login failed. Please try again."
  message. The app reuses this same text for the intermittent auth `500`, so
  tests assert "stayed on `/login` + an error is visible" rather than exact
  wording.
- The password field has an eye toggle that flips `type` between
  `password` and `text`.
- An already-authenticated user visiting `/login` is redirected to
  `/ai-cockpit`.

## Not automated (intentionally)

- Actually submitting Forgot Password / Forgot Username (sends a real reset
  email). Tests validate the form up to the enabled Submit button only.
- Registration (external URL: `sikka.ai/SelfDrivingPractice`).

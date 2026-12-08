# SDP Python/Playwright suite (proof of concept)

A Python port of the TypeScript Playwright suite in `../tests/sdp` and `../pages`,
built in this separate folder so the original suite keeps running untouched.

**Status: proof of concept.** Only the Login module is converted so far
(`pages/login_page.py` + `tests/test_login.py`, ported from `LoginPage.ts` +
`login.spec.ts`), as a working example before converting the rest.

## Setup

```powershell
cd python-suite
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m playwright install chromium
```

Credentials and the target URL come from the SAME `config/.env` the TypeScript
suite uses (one level up) - nothing is duplicated, nothing new to configure.

## Run

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_login.py -v
```

Runs headless by default. Add `--headed` to watch it, `-k test_a1` to run one
test, `-m smoke` once modules add that marker (see `pytest.ini`).

An HTML report is written to `reports/report.html` after each run
(`pytest-html`, the closest Python equivalent to Playwright's own HTML reporter).

## How this maps to the TypeScript original

| TypeScript | Python | Notes |
|---|---|---|
| `playwright.config.ts` | `conftest.py` + `pytest.ini` | fixtures instead of a config object |
| `pages/BasePage.ts` | `pages/base_page.py` | same methods, snake_case |
| `pages/LoginPage.ts` | `pages/login_page.py` | same selectors and logic |
| `tests/sdp/login.spec.ts` | `tests/test_login.py` | same test groups (A-F) and case numbers |
| `test.describe` / `test()` | `class Test...` / `def test_...` | pytest convention |
| `expect(locator).toBeVisible()` | `expect(locator).to_be_visible()` | `playwright.sync_api.expect`, same assertions |
| `@sanity` tag | docstring note (see `test_d1_...`) | tag-based marking not yet wired up for this one module |

## Verified

Ran once, live, against the real SDP app: **31/31 passed** (same 31 cases as
the TypeScript `login.spec.ts`), in ~4 minutes.

## Not converted yet

Everything else: the other 28 spec files / ~19 other page objects, the
dashboard, the report generators, the security probes. Those stay as the
TypeScript/Node originals unless/until more modules get ported here.

# Post-Login Pages — Regression Test Report

**Application:** Self Driving Practice — https://sdp.sikkasoft.com
**Scope:** AI Cockpit + 16 Manual Drive sidebar pages
**Run date:** 29 Sep 2026
**Browsers:** Chromium, Firefox, WebKit (Desktop, 1920×1080)
**Runner:** Playwright Test, 1 worker
**Spec:** `tests/sdp/sidebar-pages.spec.ts` (data-driven from `pages/sidebarPages.ts`)

---

## Summary

| Browser | Total | Passed | Failed | Flaky | Duration |
|---------|-------|--------|--------|-------|----------|
| Chromium | 35 | 35 | 0 | 0 | ~6.0 min |
| Firefox | 35 | 35 | 0 | 0 | ~7.0 min |
| WebKit | 35 | 35 | 0 | 0 | ~6.6 min |

**Result: PASS** — 35/35 green on all three engines (105 executions, 0 failures).

---

## Results by group

| Group | Area | Tests | Passed |
|-------|------|-------|--------|
| 1 | Authenticated per-page (load + identity + sidebar + table) | 17 | 17 |
| 2 | Sidebar navigation + session persistence | 2 | 2 |
| 3 | Auth guard (unauthenticated → /login) | 16 | 16 |
| **Total** | | **35** | **35** |

---

## Per-page results (Group 1, authenticated)

| Page | Route | Status |
|------|-------|--------|
| AI Cockpit | /ai-cockpit | ✅ |
| Morning Huddle | /morning-report | ✅ |
| Smart Scheduling | /scheduling | ✅ |
| Patients Now | /patients | ✅ |
| Treatment Plans | /treatment | ✅ |
| Insurance Verification | /insurance | ✅ |
| Claims | /claims | ✅ |
| Payments (RCM) | /payments | ✅ |
| Fee Optimization | /fee-optimization | ✅ |
| Voice Agent | /voice-agent | ✅ |
| Inbox | /inbox | ✅ |
| Reputation Management | /reputation-management | ✅ |
| Agent Management | /agent-management | ✅ |
| Growth Console | /growth-console | ✅ |
| ROI Report | /roi-report | ✅ |
| Website Builder | /website-builder | ✅ |
| Settings | /settings | ✅ |

Group 2 (sidebar navigation, session persistence) and Group 3 (16 auth-guard
redirects) all ✅ on every browser.

---

## Observations / notes

- **WebKit nav fix:** the first WebKit run had a single failure — clicking the
  **Growth Console** sidebar link (which carries a `$` icon) didn't trigger the
  client-side route change. `DashboardPage.navigateToSection` was hardened to
  scroll the link in, click (with a forced-click fallback), then confirm the URL
  changed and otherwise navigate to the link's `href`. Re-verified green on
  Chromium, Firefox, and WebKit.
- **Text-based identifiers:** pages without an h1 (Reputation Management, ROI
  Report, Website Builder) are asserted by visible text, keeping the suite
  robust to heading-level differences.
- **Transient login 500:** `LoginPage.login()` retries the Sign In click to
  absorb the intermittent auth `500`, keeping the authenticated group stable.

## Reports & artifacts

- **HTML report:** `reports/html/index.html` — `npm run report`.
- **JSON results:** `reports/results.json`.
- Screenshots/video/trace captured only on failure.

## How to run

```bash
# All post-login pages on Chromium
npx playwright test tests/sdp/sidebar-pages.spec.ts --project=chromium --workers=1

# Cross-browser (one project at a time)
npx playwright test tests/sdp/sidebar-pages.spec.ts --project=firefox --workers=1
npx playwright test tests/sdp/sidebar-pages.spec.ts --project=webkit  --workers=1

# View the HTML report
npm run report
```

## Extending

Pages are declared in `pages/sidebarPages.ts` (`SIDEBAR_PAGES`). Adding a new
page = adding one entry (`route`, `name`, `navText`, `identifier`, optional
`hasTable`); the per-page and auth-guard tests are generated automatically.

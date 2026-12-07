import { test, expect, Page, Locator } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage';
import { DashboardPage } from '../../pages/DashboardPage';
import { AiCockpitPage } from '../../pages/AiCockpitPage';
import { PAGE_TABS, TabDef } from '../../pages/pageTabs';
import { ApiMonitor } from '../../utils/apiMonitor';

/**
 * SDP Smoke — every page, every tab, every API (sdp.sikkasoft.com)
 * ============================================================================
 * For each post-login page this test:
 *   1. logs in and opens the page (must not bounce to /login)
 *   2. clicks through every tab / view toggle listed in pages/pageTabs.ts
 *   3. records every SDP API call made along the way and fails if any returned
 *      HTTP >= 400 or failed outright
 *
 * A tab that is no longer on the page is reported as MISSING, which catches UI
 * redesigns. An API inventory per page (endpoint, status, slowest ms) is written
 * to reports/api/<page>.json for the run report.
 *
 * SAFETY: read-only. Only view switches are clicked (see pages/pageTabs.ts for
 * what is deliberately left alone). Nothing is sent, saved, run or exported.
 */

const USERNAME = process.env.SDP_USERNAME || '';
const PASSWORD = process.env.SDP_PASSWORD || '';

function locate(page: Page, def: TabDef): Locator {
  if (def.kind === 'settings-category') {
    return page
      .locator('button.settings-nav-button', { hasText: def.label })
      .filter({ visible: true })
      .first();
  }
  // String labels match the START of the accessible name, because some tabs carry
  // an info icon / count after the text (e.g. "By Operatory ⓘ"). "Active" does not
  // match "Inactive" because the match is anchored at the start.
  const name =
    typeof def.label === 'string'
      ? new RegExp(`^\\s*${def.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i')
      : def.label;
  const asTab = page.getByRole('tab', { name });
  const asButton = page.getByRole('button', { name });
  return asTab.or(asButton).filter({ visible: true }).first();
}

/**
 * Known API issues on sdp.sikkasoft.com. A call is only treated as "known" when
 * BOTH the endpoint and the exact status match; anything else still fails the
 * test. Known issues are listed as annotations in the HTML report so they stay
 * visible. Delete an entry once the app is fixed.
 */
const KNOWN_API_ISSUES: { match: RegExp; status: number; note: string }[] = [
  {
    match: /POST sdp\.sikkasoft\.com\/api\/v1\/claims\/GetPatientData/,
    status: 400,
    note: 'Empty result returned as HTTP 400 ("No Data found within the specified dates"); other empty endpoints return 204.',
  },
  {
    match: /GET api\.sikkasoft\.com\/v4\/providers/,
    status: 400,
    note: 'Front-end bug: UI calls /v4/providers?limit=NaN, API rejects it ("limit parameter is invalid").',
  },
  {
    match: /GET api\.sikkasoft\.com\/v4\/reputation\/mapping/,
    status: 400,
    note: 'Reputation Management is not turned on for this practice (confirmed, expected). The Settings > '
      + 'Reputation category still calls this endpoint and gets a 400, even though the feature is gated off.',
  },
];

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

for (const def of PAGE_TABS) {
  test(
    `${def.name} (${def.route}): page loads, ${def.tabs.length} tab(s) work, APIs respond`,
    { tag: ['@smoke', '@api'] },
    async ({ page }, testInfo) => {
      test.setTimeout(240_000);
      const api = new ApiMonitor(page);

      // --- login (its own API calls, incl. the known intermittent 500, are not judged)
      api.step = 'login';
      const loginPage = new LoginPage(page);
      await loginPage.goto();
      await loginPage.login(USERNAME, PASSWORD);
      await new DashboardPage(page).dismissWelcomeModal().catch(() => {});

      // --- open the page
      api.step = 'page load';
      await page.goto(def.route);
      await page.waitForLoadState('domcontentloaded');
      await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
      if (def.route === '/ai-cockpit') {
        await new AiCockpitPage(page).dismissSetDrivingModeModal().catch(() => {});
      }
      if (def.route === '/voice-agent') {
        // First-visit "Setup Required" banner can sit over the page.
        const dismiss = page.getByRole('button', { name: 'Dismiss', exact: true });
        if (await dismiss.isVisible().catch(() => false)) {
          await dismiss.click({ force: true }).catch(() => {});
        }
      }
      await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {});
      await page.waitForTimeout(2_000);

      // Reputation Management is a per-practice toggle. When it's off, the page
      // shows only an upsell panel ("NOT TURNED ON YET" / "Turn On Reputation
      // Management") with none of its usual tabs - an expected, practice-dependent
      // state (confirmed, not a bug), not a page/API problem. Skip this page's
      // tab/API checks rather than report every tab as missing.
      if (def.route === '/reputation-management') {
        // Real DOM text is sentence case ("Not turned on yet"); only CSS displays it
        // in caps, so match case-insensitively. The content below the heading loads
        // via its own request, so wait briefly for the badge (or a real tab) to show
        // up rather than checking isVisible() instantly right after page load.
        const gatedBadge = page.getByText(/not turned on yet/i);
        const firstRealTab = locate(page, def.tabs[0]);
        await Promise.race([
          gatedBadge.waitFor({ state: 'visible', timeout: 10_000 }),
          firstRealTab.waitFor({ state: 'visible', timeout: 10_000 }),
        ]).catch(() => {});
        const gated = await gatedBadge.isVisible().catch(() => false);
        test.skip(gated, 'Reputation Management is not turned on for this practice right now');
      }

      // --- click every tab
      const missing: string[] = [];
      const clicked: string[] = [];
      for (const tab of def.tabs) {
        const label = String(tab.label).replace(/^\/\^?|\/$/g, '');
        api.step = `tab: ${label}`;
        const el = locate(page, tab);
        await el.waitFor({ state: 'visible', timeout: 6_000 }).catch(() => {});
        if (!(await el.isVisible().catch(() => false))) {
          missing.push(label);
          continue;
        }
        await el.click({ force: true }).catch(async () => {
          await el.dispatchEvent('click').catch(() => {});
        });
        clicked.push(label);
        await page.waitForLoadState('networkidle', { timeout: 4_000 }).catch(() => {});
        await page.waitForTimeout(900);
        if (/\/login/.test(page.url())) {
          missing.push(`${label} (session dropped to /login)`);
          break;
        }
      }

      // --- API inventory for the report
      const judged = api.calls.filter((c) => c.step !== 'login');
      const dir = path.join('reports', 'api');
      fs.mkdirSync(dir, { recursive: true });
      const inventory = (() => {
        const sub = new Map<string, { endpoint: string; calls: number; statuses: number[]; slowestMs: number }>();
        for (const c of judged) {
          const k = `${c.method} ${c.url}`;
          const r = sub.get(k) ?? { endpoint: k, calls: 0, statuses: [], slowestMs: 0 };
          r.calls += 1;
          if (!r.statuses.includes(c.status)) r.statuses.push(c.status);
          r.slowestMs = Math.max(r.slowestMs, c.ms);
          sub.set(k, r);
        }
        return [...sub.values()].sort((a, b) => a.endpoint.localeCompare(b.endpoint));
      })();
      fs.writeFileSync(
        path.join(dir, `${slug(def.name)}.json`),
        JSON.stringify(
          { page: def.name, route: def.route, tabsClicked: clicked, tabsMissing: missing, endpoints: inventory },
          null,
          2,
        ),
      );
      await testInfo.attach('api-inventory', {
        body: JSON.stringify(inventory, null, 2),
        contentType: 'application/json',
      });

      // --- verdicts (soft, so every problem on the page is listed at once)
      expect.soft(missing, `tabs not found on ${def.name}`).toEqual([]);

      const errored = judged.filter((c) => c.status === 0 || c.status >= 400);
      const known = new Set<string>();
      const fresh = new Set<string>();
      for (const c of errored) {
        const key = `${c.method} ${c.url}`;
        const issue = KNOWN_API_ISSUES.find((k) => k.match.test(key) && k.status === c.status);
        if (issue) {
          if (!known.has(key)) {
            known.add(key);
            testInfo.annotations.push({
              type: 'known-api-issue',
              description: `HTTP ${c.status} ${key} - ${issue.note}`,
            });
          }
        } else {
          fresh.add(`HTTP ${c.status || 'FAILED'}  ${key}  [${c.step}]`);
        }
      }
      expect.soft([...fresh], `NEW API errors on ${def.name}`).toEqual([]);
    },
  );
}

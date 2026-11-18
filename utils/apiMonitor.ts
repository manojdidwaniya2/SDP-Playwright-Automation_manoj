import { Page, Request } from '@playwright/test';

/**
 * ApiMonitor - records every SDP API call a page makes (sdp.sikkasoft.com/api,
 * api.sikkasoft.com, ds.sikkasoft.com) with its status and duration, so a test
 * can assert that nothing returned an error while it loaded a page or clicked
 * through its tabs.
 *
 * Passive: it only listens. It never sends, modifies or blocks a request.
 */
const API_RE = /(sdp\.sikkasoft\.com\/api|api\.sikkasoft\.com|ds\.sikkasoft\.com)/;

export interface ApiCall {
  step: string;
  method: string;
  url: string; // host + path, query string removed
  status: number; // 0 = request failed before a response
  ms: number;
}

export class ApiMonitor {
  readonly calls: ApiCall[] = [];
  /** Label of the UI step currently running, stamped onto each call. */
  step = 'page load';
  private readonly started = new Map<Request, number>();

  constructor(page: Page) {
    page.on('request', (r) => {
      if (API_RE.test(r.url())) this.started.set(r, Date.now());
    });
    page.on('response', (res) => {
      const r = res.request();
      if (!API_RE.test(r.url())) return;
      this.calls.push({
        step: this.step,
        method: r.method(),
        url: ApiMonitor.clean(r.url()),
        status: res.status(),
        ms: Date.now() - (this.started.get(r) ?? Date.now()),
      });
    });
    page.on('requestfailed', (r) => {
      if (!API_RE.test(r.url())) return;
      // Navigations/refetches cancelled by the app are not API failures.
      if (/ERR_ABORTED/i.test(r.failure()?.errorText || '')) return;
      this.calls.push({
        step: this.step,
        method: r.method(),
        url: ApiMonitor.clean(r.url()),
        status: 0,
        ms: Date.now() - (this.started.get(r) ?? Date.now()),
      });
    });
  }

  static clean(url: string): string {
    return url.replace(/^https?:\/\//, '').replace(/\?.*$/, '');
  }

  /** Calls that returned >= 400 or failed outright. */
  failures(): ApiCall[] {
    return this.calls.filter((c) => c.status === 0 || c.status >= 400);
  }

  /** One row per distinct endpoint with its worst status and slowest time. */
  inventory(): { endpoint: string; calls: number; worstStatus: number; slowestMs: number }[] {
    const map = new Map<string, { endpoint: string; calls: number; worstStatus: number; slowestMs: number }>();
    for (const c of this.calls) {
      const key = `${c.method} ${c.url}`;
      const row = map.get(key) ?? { endpoint: key, calls: 0, worstStatus: 0, slowestMs: 0 };
      row.calls += 1;
      row.slowestMs = Math.max(row.slowestMs, c.ms);
      // Treat 0 (failed) and >=400 as worse than any 2xx.
      const bad = (s: number) => s === 0 || s >= 400;
      if (row.worstStatus === 0 && row.calls === 1) row.worstStatus = c.status;
      else if (bad(c.status) && !bad(row.worstStatus)) row.worstStatus = c.status;
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => a.endpoint.localeCompare(b.endpoint));
  }
}

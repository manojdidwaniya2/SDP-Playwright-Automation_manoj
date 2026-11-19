// One-off READ-ONLY helper: load a page and print the request + response body
// for any SDP API call that returns >= 400. Passwords/tokens are never printed.
//   node scripts/inspect-400.mjs /claims /inbox
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', 'config', '.env') });
const BASE = (process.env.SDP_BASE_URL || 'https://sdp.sikkasoft.com').replace(/\/$/, '');
const API_RE = /(sdp\.sikkasoft\.com\/api|api\.sikkasoft\.com|ds\.sikkasoft\.com)/;

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();

let route = 'login';
const hits = [];
page.on('response', async (res) => {
  const r = res.request();
  if (!API_RE.test(r.url()) || res.status() < 400 || route === 'login') return;
  let body = '';
  try { body = (await res.text()).slice(0, 400); } catch { body = '(unreadable)'; }
  hits.push({
    route,
    status: res.status(),
    method: r.method(),
    url: r.url().replace(/(token|key|secret)=[^&]+/gi, '$1=***'),
    requestBody: (r.postData() || '').slice(0, 400),
    responseBody: body,
  });
});

await page.goto(`${BASE}/login`);
await page.getByRole('textbox', { name: 'Username' }).fill(process.env.SDP_USERNAME);
await page.getByRole('textbox', { name: 'Password' }).fill(process.env.SDP_PASSWORD);
await page.getByRole('button', { name: 'Sign In' }).click();
await page.waitForTimeout(4000);
// Same sequence the smoke test uses: dismiss the first-visit welcome modal.
await page.evaluate(() => {
  for (const b of document.querySelectorAll('[role=dialog] button')) {
    if (/AI Cockpit|Close|×|Got it/i.test(b.textContent || '')) b.click();
  }
});
await page.waitForTimeout(1500);

for (const r of process.argv.slice(2)) {
  route = r;
  await page.goto(BASE + r);
  await page.waitForTimeout(6000);
}
console.log(JSON.stringify(hits, null, 2));
await browser.close();

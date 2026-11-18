// One-off READ-ONLY helper: list visible buttons (and their classes) on given routes.
//   node scripts/inspect-buttons.mjs /scheduling /roi-report
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', 'config', '.env') });
const BASE = (process.env.SDP_BASE_URL || 'https://sdp.sikkasoft.com').replace(/\/$/, '');

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
await page.goto(`${BASE}/login`);
await page.getByRole('textbox', { name: 'Username' }).fill(process.env.SDP_USERNAME);
await page.getByRole('textbox', { name: 'Password' }).fill(process.env.SDP_PASSWORD);
await page.getByRole('button', { name: 'Sign In' }).click();
await page.waitForTimeout(4000);
await page.evaluate(() => {
  for (const b of document.querySelectorAll('[role=dialog] button')) {
    if (/AI Cockpit|Close|×|Got it/i.test(b.textContent || '')) b.click();
  }
});
for (const r of process.argv.slice(2)) {
  await page.goto(BASE + r);
  await page.waitForTimeout(6000);
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('button,[role=tab],[role=radio]')]
      .filter((e) => e.offsetParent !== null)
      .map((e) => ({
        tag: e.tagName,
        role: e.getAttribute('role') || '',
        text: (e.textContent || '').trim().slice(0, 40),
        aria: e.getAttribute('aria-label') || '',
        cls: String(e.className || '').slice(0, 40),
      }))
      .filter((x) => x.text || x.aria)
      .slice(0, 40),
  );
  console.log(`\n=== ${r} ===`);
  for (const x of rows) console.log(`${x.tag}${x.role ? '[' + x.role + ']' : ''} | "${x.text}" | aria="${x.aria}" | .${x.cls}`);
}
await browser.close();

// Builds a formatted regression report (HTML + PDF) from Playwright's JSON results.
//
//   node scripts/gen-regression-report.mjs [results.json] [outDir]
//   defaults: reports/results.json  ->  reports/regression-report/
//
// Output:
//   regression-report.html   self-contained web report (summary, filters, every case + status)
//   regression-report.pdf    the same report, print-formatted
//
// Every test case in the results file is listed with its status, duration, retries and,
// for failures, the error message. Nothing is hidden or summarised away.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
dotenv.config({ path: join(root, 'config', '.env') });

const input = resolve(process.argv[2] || join(root, 'reports', 'results.json'));
const outDir = resolve(process.argv[3] || join(root, 'reports', 'regression-report'));
mkdirSync(outDir, { recursive: true });

const data = JSON.parse(readFileSync(input, 'utf8').replace(/^\uFEFF/, ''));

// ---------- helpers ----------
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const stripAnsi = (s) => String(s ?? '').replace(/\u001b\[[0-9;]*m/g, '');
const fmtMs = (ms) => (ms >= 60000 ? `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s` : `${(ms / 1000).toFixed(1)}s`);
const nice = (file) => {
  const base = file.replace(/^.*[\\/]/, '').replace(/\.spec\.ts$/, '');
  const overrides = { 'pages-tabs-api': 'Pages, Tabs & API Smoke', 'sidebar-pages': 'Sidebar Pages (smoke)' };
  if (overrides[base]) return overrides[base];
  return base
    .split('-')
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ')
    .replace(/\bAi\b/g, 'AI')
    .replace(/\bRoi\b/g, 'ROI')
    .replace(/\bRcm\b/g, 'RCM')
    .replace(/\bDb\b/g, 'DB');
};

// ---------- flatten results ----------
const cases = [];
function walk(suite, trail, file) {
  const here = suite.title && suite.title !== file ? [...trail, suite.title] : trail;
  for (const s of suite.suites || []) walk(s, here, file);
  for (const sp of suite.specs || []) {
    for (const t of sp.tests || []) {
      const results = t.results || [];
      const last = results[results.length - 1] || {};
      let status;
      if (t.status === 'skipped' || last.status === 'skipped') status = 'skipped';
      else if (t.status === 'flaky') status = 'flaky';
      else if (t.status === 'unexpected') status = 'failed';
      else status = 'passed';
      const failed = results.find((r) => r.status === 'failed' || r.status === 'timedOut');
      const err = stripAnsi(failed?.error?.message || last.error?.message || '').split('\n').filter(Boolean).slice(0, 16).join('\n');
      const skipNote = (t.annotations || []).find((a) => a.type === 'skip')?.description || '';
      const known = (t.annotations || []).filter((a) => a.type === 'known-api-issue').map((a) => a.description);
      const tags = [...new Set([...(sp.tags || []), ...((sp.title.match(/@\w+/g) || []).map((x) => x.slice(1)))])];
      cases.push({
        file: sp.file || file,
        module: nice(sp.file || file),
        group: here.join(' › '),
        title: sp.title.replace(/\s*@\w+/g, '').trim(),
        status,
        ms: results.reduce((a, r) => a + (r.duration || 0), 0),
        attempts: results.length,
        error: status === 'failed' || status === 'flaky' ? err : '',
        skipNote,
        known,
        tags,
        project: t.projectName || '',
      });
    }
  }
}
for (const s of data.suites || []) walk(s, [], s.title || s.file || '');

const count = (st) => cases.filter((c) => c.status === st).length;
const total = cases.length;
const passed = count('passed'), failed = count('failed'), flaky = count('flaky'), skipped = count('skipped');
const executed = total - skipped;
const passRate = executed ? (((passed + flaky) / executed) * 100).toFixed(1) : '0.0';
const started = data.stats?.startTime ? new Date(data.stats.startTime) : new Date();
const durationMs = data.stats?.duration ?? cases.reduce((a, c) => a + c.ms, 0);
const verdict = failed > 0 ? 'FAIL' : flaky > 0 ? 'PASS (with flaky)' : 'PASS';

// ---------- group by module ----------
const byModule = new Map();
for (const c of cases) {
  if (!byModule.has(c.module)) byModule.set(c.module, []);
  byModule.get(c.module).push(c);
}
const modules = [...byModule.entries()].map(([name, list]) => ({
  name,
  list,
  passed: list.filter((c) => c.status === 'passed').length,
  failed: list.filter((c) => c.status === 'failed').length,
  flaky: list.filter((c) => c.status === 'flaky').length,
  skipped: list.filter((c) => c.status === 'skipped').length,
}));

const TITLE = process.env.REPORT_TITLE || 'SDP Regression Test Report';
const browserLabel =
  [...new Set(cases.map((c) => c.project).filter(Boolean))].map((b) => b[0].toUpperCase() + b.slice(1)).join(', ') || 'Chromium';

const label = { passed: 'PASS', failed: 'FAIL', flaky: 'FLAKY', skipped: 'SKIP' };

// ---------- HTML ----------
const css = `
*{box-sizing:border-box}body{font-family:Segoe UI,Arial,sans-serif;color:#1f2937;margin:0;background:#f3f4f6;font-size:13px}
.wrap{max-width:1200px;margin:0 auto;padding:24px}
header.top{background:#4c1d95;color:#fff;border-radius:10px;padding:22px 26px;margin-bottom:18px}
header.top h1{margin:0 0 6px;font-size:24px}header.top .meta{opacity:.9;font-size:12.5px;line-height:1.6}
.verdict{display:inline-block;margin-top:10px;padding:5px 14px;border-radius:20px;font-weight:700;font-size:14px;background:${failed ? '#dc2626' : '#16a34a'}}
.cards{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-bottom:18px}
.card{background:#fff;border-radius:8px;padding:12px 14px;border-top:4px solid #9ca3af;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.card .n{font-size:26px;font-weight:700}.card .l{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#6b7280}
.card.pass{border-color:#16a34a}.card.fail{border-color:#dc2626}.card.flaky{border-color:#d97706}.card.skip{border-color:#6b7280}.card.rate{border-color:#4c1d95}
.bar{display:flex;height:14px;border-radius:7px;overflow:hidden;margin-bottom:18px;background:#e5e7eb}
.bar span{display:block}.b-pass{background:#16a34a}.b-flaky{background:#d97706}.b-fail{background:#dc2626}.b-skip{background:#9ca3af}
h2{font-size:16px;margin:22px 0 8px;color:#4c1d95}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,.06);margin-bottom:6px}
th{background:#ede9fe;color:#4c1d95;text-align:left;padding:7px 9px;font-size:11.5px;text-transform:uppercase;letter-spacing:.03em}
td{padding:6px 9px;border-top:1px solid #f1f5f9;vertical-align:top}
tr.row-failed td{background:#fef2f2}tr.row-flaky td{background:#fffbeb}
.badge{display:inline-block;min-width:48px;text-align:center;padding:2px 8px;border-radius:10px;font-weight:700;font-size:11px;color:#fff}
.s-passed{background:#16a34a}.s-failed{background:#dc2626}.s-flaky{background:#d97706}.s-skipped{background:#6b7280}
.tag{display:inline-block;background:#e0e7ff;color:#3730a3;border-radius:4px;padding:0 5px;margin-left:5px;font-size:10px}
.grp{color:#6b7280;font-size:11.5px}.err{margin-top:4px;font-family:Consolas,monospace;font-size:11px;white-space:pre-wrap;color:#991b1b;background:#fff1f2;border-radius:4px;padding:5px 7px}
.note{margin-top:3px;font-size:11.5px;color:#6b7280}.known{margin-top:3px;font-size:11.5px;color:#92400e}
.mod-head{display:flex;justify-content:space-between;align-items:baseline}.mod-head .mini{font-size:12px;color:#6b7280}
.filters{margin:6px 0 4px}.filters button{border:1px solid #c4b5fd;background:#fff;color:#4c1d95;border-radius:16px;padding:4px 12px;margin-right:6px;cursor:pointer;font-size:12px}
.filters button.on{background:#4c1d95;color:#fff}
footer{margin:26px 0 8px;color:#6b7280;font-size:11.5px}
.sum td:first-child{font-weight:600}.num{text-align:right;white-space:nowrap}
@media print{body{background:#fff}.wrap{max-width:none;padding:0}.filters{display:none}table{box-shadow:none;page-break-inside:auto}tr{page-break-inside:avoid}thead{display:table-header-group}h2{page-break-after:avoid}.card,header.top{box-shadow:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

const summaryRows = modules
  .map(
    (m) => `<tr class="sum"><td>${esc(m.name)}</td><td class="num">${m.list.length}</td><td class="num">${m.passed}</td><td class="num">${m.failed}</td><td class="num">${m.flaky}</td><td class="num">${m.skipped}</td></tr>`,
  )
  .join('');

const failures = cases.filter((c) => c.status === 'failed');
const flakies = cases.filter((c) => c.status === 'flaky');
const attention = [...failures, ...flakies]
  .map(
    (c) => `<tr class="row-${c.status}"><td><span class="badge s-${c.status}">${label[c.status]}</span></td><td>${esc(c.module)}<div class="grp">${esc(c.group)}</div></td><td>${esc(c.title)}<div class="err">${esc(c.error || '(no error text captured)')}</div></td></tr>`,
  )
  .join('');

const moduleSections = modules
  .map((m) => {
    const rows = m.list
      .map((c, i) => {
        const extra = [
          c.status === 'skipped' && c.skipNote ? `<div class="note">Skipped: ${esc(c.skipNote)}</div>` : '',
          c.status === 'flaky' ? `<div class="note">Passed on retry (attempt ${c.attempts})</div>` : '',
          ...c.known.map((k) => `<div class="known">Known app issue: ${esc(k)}</div>`),
          c.status === 'failed' && c.error ? `<div class="err">${esc(c.error)}</div>` : '',
        ].join('');
        return `<tr class="case row-${c.status}" data-s="${c.status}"><td class="num">${i + 1}</td><td><span class="badge s-${c.status}">${label[c.status]}</span></td><td>${esc(c.title)}${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}<div class="grp">${esc(c.group)}</div>${extra}</td><td class="num">${fmtMs(c.ms)}</td></tr>`;
      })
      .join('');
    return `<section class="mod"><div class="mod-head"><h2>${esc(m.name)}</h2><span class="mini">${m.list.length} cases · ${m.passed} pass · ${m.failed} fail · ${m.flaky} flaky · ${m.skipped} skipped</span></div>
<table><thead><tr><th style="width:36px">#</th><th style="width:64px">Status</th><th>Test case</th><th style="width:70px">Time</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  })
  .join('\n');

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(TITLE)}</title><style>${css}</style></head><body><div class="wrap">
<header class="top"><h1>${esc(TITLE)}</h1>
<div class="meta">Application: ${esc(process.env.SDP_BASE_URL || 'https://sdp.sikkasoft.com')} &nbsp;|&nbsp; Browser: ${esc(browserLabel)} &nbsp;|&nbsp; Playwright ${esc(data.config?.version || '')}<br>
Run started: ${esc(started.toLocaleString())} &nbsp;|&nbsp; Duration: ${fmtMs(durationMs)} &nbsp;|&nbsp; Specs: ${modules.length} &nbsp;|&nbsp; Retries allowed: ${esc(data.config?.projects?.[0]?.retries ?? '')}</div>
<span class="verdict">${verdict}</span></header>
<div class="cards">
<div class="card"><div class="n">${total}</div><div class="l">Total cases</div></div>
<div class="card pass"><div class="n">${passed}</div><div class="l">Passed</div></div>
<div class="card fail"><div class="n">${failed}</div><div class="l">Failed</div></div>
<div class="card flaky"><div class="n">${flaky}</div><div class="l">Flaky (passed on retry)</div></div>
<div class="card skip"><div class="n">${skipped}</div><div class="l">Skipped</div></div>
<div class="card rate"><div class="n">${passRate}%</div><div class="l">Pass rate (executed)</div></div></div>
<div class="bar"><span class="b-pass" style="width:${(passed / (total || 1)) * 100}%"></span><span class="b-flaky" style="width:${(flaky / (total || 1)) * 100}%"></span><span class="b-fail" style="width:${(failed / (total || 1)) * 100}%"></span><span class="b-skip" style="width:${(skipped / (total || 1)) * 100}%"></span></div>
<h2>Summary by module</h2>
<table><thead><tr><th>Module</th><th class="num">Total</th><th class="num">Pass</th><th class="num">Fail</th><th class="num">Flaky</th><th class="num">Skipped</th></tr></thead><tbody>${summaryRows}
<tr class="sum"><td>TOTAL</td><td class="num">${total}</td><td class="num">${passed}</td><td class="num">${failed}</td><td class="num">${flaky}</td><td class="num">${skipped}</td></tr></tbody></table>
${attention ? `<h2>Needs attention (${failures.length} failed, ${flakies.length} flaky)</h2><table><thead><tr><th style="width:64px">Status</th><th style="width:30%">Module</th><th>Test case and error</th></tr></thead><tbody>${attention}</tbody></table>` : '<h2>Needs attention</h2><p>No failed or flaky cases.</p>'}
<h2>All test cases</h2>
<div class="filters"><button class="on" data-f="all">All (${total})</button><button data-f="failed">Failed (${failed})</button><button data-f="flaky">Flaky (${flaky})</button><button data-f="skipped">Skipped (${skipped})</button><button data-f="passed">Passed (${passed})</button></div>
${moduleSections}
<footer>Generated ${esc(new Date().toLocaleString())} from ${esc(input.replace(/^.*[\\/]/, ''))}. Skipped cases are opt-in or data-dependent (live payment send, account lockout) and were not executed.</footer>
</div><script>
document.querySelectorAll('.filters button').forEach(b=>b.addEventListener('click',()=>{
document.querySelectorAll('.filters button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
const f=b.dataset.f;document.querySelectorAll('tr.case').forEach(r=>{r.style.display=(f==='all'||r.dataset.s===f)?'':'none'});
document.querySelectorAll('section.mod').forEach(s=>{const any=[...s.querySelectorAll('tr.case')].some(r=>r.style.display!=='none');s.style.display=any?'':'none'});}));
</script></body></html>`;

const htmlPath = join(outDir, 'regression-report.html');
writeFileSync(htmlPath, html, 'utf8');

// ---------- PDF ----------
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.emulateMedia({ media: 'print' });
const pdfPath = join(outDir, 'regression-report.pdf');
await page.pdf({
  path: pdfPath,
  format: 'A4',
  printBackground: true,
  margin: { top: '14mm', bottom: '16mm', left: '10mm', right: '10mm' },
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate:
    '<div style="width:100%;font-size:8px;color:#6b7280;padding:0 10mm;display:flex;justify-content:space-between"><span>SDP Test Report</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
});
await browser.close();

console.log(`Cases: ${total}  pass ${passed}  fail ${failed}  flaky ${flaky}  skipped ${skipped}  (${verdict})`);
console.log(`HTML: ${htmlPath}`);
console.log(`PDF:  ${pdfPath}`);

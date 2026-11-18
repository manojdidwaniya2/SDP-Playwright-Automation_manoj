// Emails the Playwright run summary + report after a scheduled test run.
//
//   node scripts/send-report.mjs
//
// Reads the JSON results (reports/results.json), builds a pass/fail summary,
// zips the HTML report, and sends it via SMTP. SMTP + recipient settings come
// from environment variables (config/.env locally, or CI secrets in GitHub
// Actions). It never hard-codes credentials.
//
// Required env:
//   MAIL_HOST        SMTP host           (default: smtp.gmail.com)
//   MAIL_PORT        SMTP port           (default: 465)
//   MAIL_SECURE      "true" for 465/SSL  (default: true)
//   MAIL_USER        sender login / address
//   MAIL_APP_PASSWORD  app password (NOT your normal password)
//   MAIL_FROM        from address        (default: MAIL_USER)
//   MAIL_TO          comma-separated recipient(s)
// Optional:
//   MAIL_SUBJECT_PREFIX  (default: "[SDP Regression]")
//   RUN_LABEL            free-text label shown in the email (e.g. "Nightly")
//
// A PDF execution summary (reports/execution-report.pdf) is generated from
// the same parsed results and attached alongside html-report.zip. If MAIL_TO
// is unset, the report is sent to manoj.didwaniya@sikka.ai by default; set
// MAIL_TO to send elsewhere instead (it fully replaces the default, it does
// not add to it).

import { readFileSync, existsSync, createWriteStream, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import archiver from 'archiver';
import dotenv from 'dotenv';
import { buildPdfReport } from './build-pdf-report.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

// Load mail/SMTP settings from config/.env for local runs. In GitHub Actions
// these come from the environment (secrets), and a missing file is a no-op.
dotenv.config({ path: join(root, 'config', '.env') });
const reportsDir = join(root, 'reports');
const jsonPath = join(reportsDir, 'results.json');
const htmlDir = join(reportsDir, 'html');
const zipPath = join(reportsDir, 'html-report.zip');

function env(name, fallback = undefined) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

function requireEnv(name) {
  const v = env(name);
  if (!v) {
    console.error(`✗ Missing required env var ${name}. Set it in config/.env or CI secrets.`);
    process.exit(1);
  }
  return v;
}

// Default recipient for the PDF execution report. MAIL_TO (if set) is used
// as-is and this address is NOT added on top of it, so an explicit MAIL_TO
// always wins rather than silently gaining an extra recipient.
const DEFAULT_REPORT_RECIPIENT = 'manoj.didwaniya@sikka.ai';

function resolveRecipients() {
  return env('MAIL_TO') || DEFAULT_REPORT_RECIPIENT;
}

// ---- 1. Parse the Playwright JSON results into a summary ----
function summarize() {
  if (!existsSync(jsonPath)) {
    return {
      ok: false,
      total: 0, passed: 0, failed: 0, flaky: 0, skipped: 0,
      failures: [],
      note: 'No reports/results.json found — the test run may not have produced output.',
    };
  }
  const data = JSON.parse(readFileSync(jsonPath, 'utf8'));
  let passed = 0, failed = 0, flaky = 0, skipped = 0;
  const failures = [];

  const walk = (suite) => {
    for (const s of suite.suites || []) walk(s);
    for (const spec of suite.specs || []) {
      for (const t of spec.tests || []) {
        const results = t.results || [];
        const statuses = results.map((r) => r.status);
        const final = statuses[statuses.length - 1];
        if (t.status === 'skipped' || final === 'skipped') { skipped++; continue; }
        if (final === 'passed') {
          if (statuses.length > 1 && statuses.includes('failed')) flaky++;
          else passed++;
        } else if (final === 'passed' || t.status === 'expected') {
          passed++;
        } else {
          failed++;
          failures.push(`${spec.title} › ${t.projectName || ''}`.trim());
        }
      }
    }
  };
  for (const suite of data.suites || []) walk(suite);

  const total = passed + failed + flaky + skipped;
  return { ok: failed === 0, total, passed, failed, flaky, skipped, failures };
}

// ---- 2. Zip the HTML report (best effort) ----
function zipHtmlReport() {
  return new Promise((resolve) => {
    if (!existsSync(htmlDir)) return resolve(null);
    const output = createWriteStream(zipPath);
    const archive = archiver('zip', { zlib: { level: 9 } });
    output.on('close', () => resolve(zipPath));
    archive.on('error', () => resolve(null));
    archive.pipe(output);
    archive.directory(htmlDir, 'html-report');
    archive.finalize();
  });
}

// ---- 3. Build + send the email ----
async function main() {
  const s = summarize();
  const label = env('RUN_LABEL', 'Scheduled');
  const prefix = env('MAIL_SUBJECT_PREFIX', '[SDP Regression]');
  const statusWord = s.failed > 0 ? 'FAIL' : (s.total === 0 ? 'NO RESULTS' : 'PASS');
  const dateStr = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const subject = `${prefix} ${label} — ${statusWord} (${s.passed}/${s.total} passed) — ${dateStr}`;

  const failList = s.failures.length
    ? `<ul>${s.failures.slice(0, 50).map((f) => `<li>${f}</li>`).join('')}</ul>`
    : '<p>None 🎉</p>';

  const html = `
    <div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#1a1a1a">
      <h2 style="margin:0 0 4px">SDP Regression — ${label} run</h2>
      <p style="color:#666;margin:0 0 16px">${dateStr}</p>
      <table style="border-collapse:collapse;min-width:360px">
        <tr><td style="padding:6px 12px;border:1px solid #ddd">Result</td>
            <td style="padding:6px 12px;border:1px solid #ddd;font-weight:bold;color:${s.failed ? '#c0392b' : '#1e8e3e'}">${statusWord}</td></tr>
        <tr><td style="padding:6px 12px;border:1px solid #ddd">Passed</td><td style="padding:6px 12px;border:1px solid #ddd">${s.passed}</td></tr>
        <tr><td style="padding:6px 12px;border:1px solid #ddd">Failed</td><td style="padding:6px 12px;border:1px solid #ddd">${s.failed}</td></tr>
        <tr><td style="padding:6px 12px;border:1px solid #ddd">Flaky (passed on retry)</td><td style="padding:6px 12px;border:1px solid #ddd">${s.flaky}</td></tr>
        <tr><td style="padding:6px 12px;border:1px solid #ddd">Skipped</td><td style="padding:6px 12px;border:1px solid #ddd">${s.skipped}</td></tr>
        <tr><td style="padding:6px 12px;border:1px solid #ddd">Total</td><td style="padding:6px 12px;border:1px solid #ddd">${s.total}</td></tr>
      </table>
      <h3 style="margin:18px 0 6px">Failures</h3>
      ${failList}
      ${s.note ? `<p style="color:#c0392b">${s.note}</p>` : ''}
      <p style="color:#888;margin-top:18px">A PDF execution summary is attached (execution-report.pdf).
      The full interactive Playwright HTML report is also attached (html-report.zip) —
      unzip and open <code>html-report/index.html</code>.</p>
    </div>`;

  const transporter = nodemailer.createTransport({
    host: env('MAIL_HOST', 'smtp.gmail.com'),
    port: Number(env('MAIL_PORT', '465')),
    secure: env('MAIL_SECURE', 'true') === 'true',
    auth: {
      user: requireEnv('MAIL_USER'),
      pass: requireEnv('MAIL_APP_PASSWORD'),
    },
  });

  const attachments = [];

  const pdfPath = await buildPdfReport(s, {
    label,
    baseUrl: env('SDP_BASE_URL'),
  });
  if (pdfPath && existsSync(pdfPath) && statSync(pdfPath).size > 0) {
    attachments.push({ filename: 'execution-report.pdf', path: pdfPath });
  } else {
    console.error('✗ PDF execution report could not be built — continuing without it.');
  }

  const zip = await zipHtmlReport();
  if (zip && existsSync(zip) && statSync(zip).size > 0) {
    attachments.push({ filename: 'html-report.zip', path: zip });
  }
  if (existsSync(jsonPath)) {
    attachments.push({ filename: 'results.json', path: jsonPath });
  }

  const recipients = resolveRecipients();
  await transporter.sendMail({
    from: env('MAIL_FROM', env('MAIL_USER')),
    to: recipients,
    subject,
    html,
    attachments,
  });

  console.log(`✓ Report emailed to ${recipients} — ${subject}`);
  // Make the overall job reflect test outcome without failing the email step.
  // (The workflow decides whether to fail the job based on the test step.)
}

main().catch((err) => {
  console.error('✗ Failed to send report email:', err.message);
  process.exit(1);
});

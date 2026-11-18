// Builds a PDF execution summary from the Playwright JSON results, for
// emailing alongside the HTML report.
//
// Exports buildPdfReport(summary, opts) -> Promise<string | null> (path to the
// PDF, or null if it couldn't be built). The summary object is produced by
// summarize() in send-report.mjs, so the email body and the PDF are always
// based on the same parsed data instead of two separate readings of the JSON.
//
// Uses pdfkit directly (no headless browser), so this adds no extra runtime
// dependency beyond what scheduled/CI report emailing already needs.

import { createWriteStream, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const reportsDir = join(root, 'reports');

const COLORS = {
  pass: '#1e8e3e',
  fail: '#c0392b',
  flaky: '#b7791f',
  skip: '#5f6368',
  text: '#1a1a1a',
  muted: '#666666',
  rule: '#dddddd',
};

/**
 * @param {object} summary - produced by summarize() in send-report.mjs:
 *   { ok, total, passed, failed, flaky, skipped, failures, note }
 * @param {object} [opts]
 * @param {string} [opts.label]   - run label, e.g. "Nightly" / "Release 2.4.0"
 * @param {string} [opts.baseUrl] - environment under test, shown in the header
 * @param {string} [opts.outPath] - defaults to reports/execution-report.pdf
 * @returns {Promise<string|null>} path to the written PDF, or null on failure
 */
export function buildPdfReport(summary, opts = {}) {
  const outPath = opts.outPath || join(reportsDir, 'execution-report.pdf');
  mkdirSync(dirname(outPath), { recursive: true });

  return new Promise((resolve) => {
    let doc;
    try {
      doc = new PDFDocument({ size: 'A4', margin: 50 });
    } catch (e) {
      console.error('✗ Failed to initialize PDF document:', e.message);
      return resolve(null);
    }

    const writeStream = createWriteStream(outPath);
    doc.pipe(writeStream);

    writeStream.on('finish', () => resolve(outPath));
    writeStream.on('error', (e) => {
      console.error('✗ PDF write stream error:', e.message);
      resolve(null);
    });

    const label = opts.label || 'Scheduled';
    const baseUrl = opts.baseUrl || '';
    const dateStr = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const statusWord = summary.failed > 0 ? 'FAIL' : summary.total === 0 ? 'NO RESULTS' : 'PASS';
    const statusColor =
      statusWord === 'PASS' ? COLORS.pass : statusWord === 'FAIL' ? COLORS.fail : COLORS.skip;

    // ---- Header ----
    doc.fontSize(20).fillColor(COLORS.text).text('SDP Regression — Execution Report');
    doc.moveDown(0.2);
    doc.fontSize(11).fillColor(COLORS.muted).text(`Run: ${label}`);
    if (baseUrl) doc.text(`Environment: ${baseUrl}`);
    doc.text(`Generated: ${dateStr}`);
    doc.moveDown(0.8);

    // ---- Status banner ----
    doc.fontSize(16).fillColor(statusColor).text(`${statusWord}  —  ${summary.passed}/${summary.total} passed`);
    doc.moveDown(0.6);
    doc.strokeColor(COLORS.rule).moveTo(doc.x, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(0.6);

    // ---- Summary table ----
    const rows = [
      ['Passed', summary.passed, COLORS.pass],
      ['Failed', summary.failed, COLORS.fail],
      ['Flaky (passed on retry)', summary.flaky, COLORS.flaky],
      ['Skipped', summary.skipped, COLORS.skip],
      ['Total', summary.total, COLORS.text],
    ];
    const tableX = doc.x;
    let y = doc.y;
    const rowH = 22;
    const colLabelW = 220;

    doc.fontSize(11);
    for (const [rowLabel, value, color] of rows) {
      doc.fillColor(COLORS.text).text(rowLabel, tableX, y, { width: colLabelW });
      doc.fillColor(color).text(String(value), tableX + colLabelW, y);
      y += rowH;
    }
    doc.y = y + 10;
    doc.x = tableX;

    doc.strokeColor(COLORS.rule).moveTo(doc.x, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(0.8);

    // ---- Failures ----
    doc.fontSize(14).fillColor(COLORS.text).text('Failures');
    doc.moveDown(0.3);
    if (!summary.failures || summary.failures.length === 0) {
      doc.fontSize(11).fillColor(COLORS.pass).text('None — all executed tests passed.');
    } else {
      doc.fontSize(10).fillColor(COLORS.fail);
      const maxList = 100; // keep the PDF a sane length even on a very broken run
      const shown = summary.failures.slice(0, maxList);
      shown.forEach((f, i) => {
        if (doc.y > 760) doc.addPage();
        doc.text(`${i + 1}. ${f}`, { width: 495 });
      });
      if (summary.failures.length > maxList) {
        doc.moveDown(0.3);
        doc.fillColor(COLORS.muted).text(`...and ${summary.failures.length - maxList} more. See the full HTML report.`);
      }
    }

    if (summary.note) {
      doc.moveDown(0.6);
      doc.fontSize(10).fillColor(COLORS.fail).text(summary.note);
    }

    doc.moveDown(1);
    doc.fontSize(9).fillColor(COLORS.muted).text('Full interactive HTML report is attached separately (html-report.zip).');

    doc.end();
  });
}

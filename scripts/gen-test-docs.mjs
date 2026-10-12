// Generates consolidated test documentation from the Playwright specs.
//
//   node scripts/gen-test-docs.mjs
//
// Outputs:
//   docs/test-cases.md            - single consolidated, grouped, detailed doc
//   docs/test-cases-detailed.csv  - one row per individual test case
//
// It parses tests/sdp/*.spec.ts for `test.describe('... (Group X)')` and
// `test('ID: title')` so the docs always match the real tests.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const specDir = join(root, 'tests', 'sdp');
const docsDir = join(root, 'docs');

// Friendly module titles + routes keyed by spec filename.
const MODULES = {
  'login.spec.ts': { title: 'Login', route: '/login' },
  'patient-intake.spec.ts': { title: 'Patient Intake — Core', route: '/intake-form-controller' },
  'patient-intake-mutations.spec.ts': { title: 'Patient Intake — Mutations', route: '/intake-form-controller' },
  'patient-intake-flows.spec.ts': { title: 'Patient Intake — Business Flows', route: '/intake-form-controller' },
  'sidebar-pages.spec.ts': { title: 'Sidebar Pages (Smoke)', route: 'all post-login routes' },
  'ai-cockpit.spec.ts': { title: 'AI Cockpit', route: '/ai-cockpit' },
  'morning-huddle.spec.ts': { title: 'Morning Huddle', route: '/morning-report' },
  'smart-scheduling.spec.ts': { title: 'Smart Scheduling', route: '/scheduling' },
  'patients-now.spec.ts': { title: 'Patients Now', route: '/patients' },
  'treatment-plans.spec.ts': { title: 'Treatment Plans', route: '/treatment' },
  'insurance-verification.spec.ts': { title: 'Insurance Verification', route: '/insurance' },
  'claims.spec.ts': { title: 'Claims', route: '/claims' },
  'payments.spec.ts': { title: 'Payments (RCM)', route: '/payments' },
  'fee-optimization.spec.ts': { title: 'Fee Optimization', route: '/fee-optimization' },
  'ai-clinical-scribe.spec.ts': { title: 'AI Clinical Scribe', route: '/ai-clinical-scribe' },
  'voice-agent.spec.ts': { title: 'Voice Agent', route: '/voice-agent' },
  'inbox.spec.ts': { title: 'Inbox', route: '/inbox' },
  'reputation-management.spec.ts': { title: 'Reputation Management', route: '/reputation-management' },
  'agent-management.spec.ts': { title: 'Agent Management', route: '/agent-management' },
  'growth-console.spec.ts': { title: 'Growth Console', route: '/growth-console' },
  'roi-report.spec.ts': { title: 'ROI Report', route: '/roi-report' },
  'website-builder.spec.ts': { title: 'Website Builder', route: '/website-builder' },
  'settings.spec.ts': { title: 'Settings', route: '/settings' },
  'login-lockout.spec.ts': { title: 'Login Lockout (opt-in, run last)', route: '/login' },
};

// Order modules logically (same as the master index).
const ORDER = [
  'login.spec.ts', 'patient-intake.spec.ts', 'patient-intake-mutations.spec.ts',
  'patient-intake-flows.spec.ts', 'sidebar-pages.spec.ts', 'ai-cockpit.spec.ts',
  'morning-huddle.spec.ts', 'smart-scheduling.spec.ts', 'patients-now.spec.ts',
  'treatment-plans.spec.ts', 'insurance-verification.spec.ts', 'claims.spec.ts',
  'payments.spec.ts', 'fee-optimization.spec.ts', 'ai-clinical-scribe.spec.ts',
  'voice-agent.spec.ts', 'inbox.spec.ts', 'reputation-management.spec.ts',
  'agent-management.spec.ts', 'growth-console.spec.ts', 'roi-report.spec.ts',
  'website-builder.spec.ts', 'settings.spec.ts', 'login-lockout.spec.ts',
];

const describeRe = /test\.describe\(\s*(['"`])([\s\S]*?)\1/;
const testRe = /^\s*test(?:\.skip|\.only)?\(\s*(['"`])([\s\S]*?)\1/;

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Parse a spec into { groups: Map<groupLabel, [{id,title}]> } preserving order. */
function parseSpec(text) {
  const lines = text.split(/\r?\n/);
  const groups = new Map();
  let currentGroup = 'General';
  for (const line of lines) {
    const d = line.match(describeRe);
    if (d) {
      const label = d[2].trim();
      // Prefer a "(Group X)" tag; else use the describe label itself.
      const gm = label.match(/\(Group\s+([^)]+)\)/i);
      if (gm) {
        // Strip the "<Module> - " prefix and keep the human part.
        let name = label.replace(/\s*\(Group[^)]*\)\s*$/i, '');
        name = name.replace(/^.*?-\s*/, '').trim() || label;
        currentGroup = `Group ${gm[1].trim()} — ${name}`;
      } else {
        currentGroup = label;
      }
      if (!groups.has(currentGroup)) groups.set(currentGroup, []);
      continue;
    }
    const t = line.match(testRe);
    if (t) {
      const raw = t[2].trim();
      const idm = raw.match(/^([A-Za-z]+\d+)\s*[:\-]\s*(.*)$/);
      const id = idm ? idm[1] : '';
      const title = idm ? idm[2] : raw;
      if (!groups.has(currentGroup)) groups.set(currentGroup, []);
      groups.get(currentGroup).push({ id, title });
    }
  }
  return groups;
}

const specs = ORDER.filter((f) => readdirSyncSafe(specDir).includes(f));
function readdirSyncSafe(d) { try { return readdirSync(d); } catch { return []; } }

const parsed = specs.map((file) => {
  const text = readFileSync(join(specDir, file), 'utf8');
  return { file, meta: MODULES[file], groups: parseSpec(text) };
});

const totalTests = parsed.reduce(
  (n, p) => n + [...p.groups.values()].reduce((m, arr) => m + arr.length, 0),
  0,
);

// ---- Build consolidated Markdown ----
let md = '';
md += '# SDP Playwright Automation — Consolidated Test Cases\n\n';
md += '**Application:** Self Driving Practice — https://sdp.sikkasoft.com  \n';
md += '**Practice under test:** amazing dental - 3 (demo)  \n';
md += '**Browsers:** Chromium, Firefox, WebKit (every suite run on all three)  \n';
md += `**Generated:** ${new Date().toISOString().slice(0, 10)} from \`tests/sdp/*.spec.ts\`\n\n`;
md += '> This file is auto-generated by `scripts/gen-test-docs.mjs` so it always\n';
md += '> matches the real tests. Per-module docs remain in `docs/<module>-test-cases.md`.\n';
md += '> All suites are read-only / non-destructive on the live demo practice.\n\n';

md += '## Table of Contents\n\n';
parsed.forEach((p, i) => {
  const count = [...p.groups.values()].reduce((m, arr) => m + arr.length, 0);
  const anchor = p.meta.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  md += `${i + 1}. [${p.meta.title}](#${anchor}) — \`${p.meta.route}\` (${count})\n`;
});
md += `\n**Total: ${totalTests} test definitions across ${parsed.length} specs.**\n\n---\n\n`;

for (const p of parsed) {
  const count = [...p.groups.values()].reduce((m, arr) => m + arr.length, 0);
  md += `## ${p.meta.title}\n\n`;
  md += `**Route:** \`${p.meta.route}\` · **Spec:** \`tests/sdp/${p.file}\` · **Tests:** ${count}\n\n`;
  for (const [group, cases] of p.groups) {
    if (!cases.length) continue;
    md += `### ${group}\n\n`;
    md += '| ID | Test Case |\n|----|-----------|\n';
    for (const c of cases) md += `| ${c.id || '—'} | ${c.title} |\n`;
    md += '\n';
  }
  md += '---\n\n';
}

mkdirSync(docsDir, { recursive: true });

/** Write a file, but turn a Windows file-lock (EBUSY/EPERM) into a clear hint. */
function safeWrite(path, data) {
  try {
    writeFileSync(path, data, 'utf8');
  } catch (err) {
    if (err && (err.code === 'EBUSY' || err.code === 'EPERM')) {
      console.error(
        `\n✗ Could not write ${path}\n  The file is open/locked by another program ` +
          `(e.g. Excel or an editor preview).\n  Close it and re-run \`npm run docs\`.\n`,
      );
      process.exit(1);
    }
    throw err;
  }
}

safeWrite(join(docsDir, 'test-cases.md'), md);

// ---- Build detailed CSV (one row per test) ----
let csv = 'Module,Route,Spec,Group,ID,Test Case\n';
for (const p of parsed) {
  for (const [group, cases] of p.groups) {
    for (const c of cases) {
      csv += [p.meta.title, p.meta.route, p.file, group, c.id, c.title].map(csvCell).join(',') + '\n';
    }
  }
}
// Write CSV with a UTF-8 BOM so Excel renders em dashes / accents correctly.
safeWrite(join(docsDir, 'test-cases-detailed.csv'), '\uFEFF' + csv);

console.log(`Wrote docs/test-cases.md and docs/test-cases-detailed.csv (${totalTests} tests, ${parsed.length} specs).`);

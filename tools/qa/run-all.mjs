#!/usr/bin/env node
// QA (e): run every independent QA suite and write handover/qa-report.md (line 1: `verdict: pass|fail`).
// usage: node tools/qa/run-all.mjs [--quick] [--skip-e2e] [--speed 60] [--mock-e2e]
// pass == every HARD check in every suite passes AND the e2e ran (desktop+phone) to the ending. --skip-e2e / --mock-e2e can never produce `pass`.
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, QA_OUT } from './lib.mjs';

const argv = process.argv.slice(2); const has = (f) => argv.includes('--' + f);
const speed = argv.includes('--speed') ? argv[argv.indexOf('--speed') + 1] : '60';
const suites = [
  { name: 'repo-tests', cmd: ['tools/run-tests.mjs'], note: "workers' own suite (must stay green)" },
  { name: 'validate-data', cmd: ['tools/validate-data.mjs', '--strict'], note: "workers' validator (strict)" },
  { name: 'data-audit', cmd: ['tests/qa/data-audit.mjs'], json: 'data-audit.json' },
  { name: 'sim-gates', cmd: ['tests/qa/sim-gates.mjs', ...(has('quick') ? ['--quick'] : [])], json: 'sim-gates.json' },
  { name: 'safety', cmd: ['tests/qa/safety.mjs'], json: 'safety.json' },
];
if (!has('skip-e2e')) suites.push({ name: 'e2e', cmd: ['tools/qa/e2e.mjs', '--speed', speed, ...(has('mock-e2e') ? ['--mock'] : [])], json: has('mock-e2e') ? 'e2e-mock.json' : 'e2e.json', e2e: true });
mkdirSync(QA_OUT, { recursive: true });
const results = []; const t00 = Date.now();
for (const s of suites) {
  const t0 = Date.now(); console.log(`\n=== ${s.name}: node ${s.cmd.join(' ')}`);
  const r = spawnSync(process.execPath, s.cmd, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 40 * 60 * 1000 });
  const text = (r.stdout || '') + (r.stderr || ''); process.stdout.write(text.split('\n').filter((l) => /^(FAIL|WARN|RESULT)/.test(l) || s.name === 'repo-tests' || s.name === 'validate-data').slice(-60).join('\n') + '\n');
  results.push({ ...s, code: r.status, sec: Math.round((Date.now() - t0) / 1000), text });
}
const rows = []; let hardFail = 0; let warn = 0;
for (const s of results) {
  const lines = s.text.split('\n');
  if (s.json && existsSync(join(QA_OUT, s.json)) && !s.e2e) {
    const j = JSON.parse(readFileSync(join(QA_OUT, s.json), 'utf8'));
    for (const r of j.rows) { if (r.level === 'info') continue; rows.push({ suite: s.name, level: r.level, id: r.id, ok: r.ok, detail: r.detail }); if (!r.ok) { if (r.level === 'hard') hardFail++; else warn++; } }
  } else if (s.e2e && existsSync(join(QA_OUT, s.json))) {
    const j = JSON.parse(readFileSync(join(QA_OUT, s.json), 'utf8'));
    for (const c of j.checks) { rows.push({ suite: 'e2e', level: c.hard ? 'hard' : 'soft', id: c.id, ok: c.ok, detail: c.detail }); if (!c.ok) { if (c.hard) hardFail++; else warn++; } }
    s.e2eData = j;
  } else if (s.code !== 0) { rows.push({ suite: s.name, level: 'hard', id: `${s.name}.exit_code_0`, ok: false, detail: lines.filter((l) => /fail|error|✗|FAIL/i.test(l)).slice(0, 4).join(' | ').slice(0, 400) || `exit ${s.code}` }); hardFail++; }
  else rows.push({ suite: s.name, level: 'hard', id: `${s.name}.exit_code_0`, ok: true, detail: '' });
  if (s.code !== 0 && (s.json || s.e2e) && !rows.some((r) => r.suite === s.name && !r.ok && r.level === 'hard')) { rows.push({ suite: s.name, level: 'hard', id: `${s.name}.exit_code_0`, ok: false, detail: `exit ${s.code} without a failing check (crash?) ${lines.slice(-3).join(' | ').slice(0, 300)}` }); hardFail++; }
}
const incomplete = [];
if (has('skip-e2e')) incomplete.push('e2e skipped'); if (has('mock-e2e')) incomplete.push('e2e ran against the FAKE engine (dry run)');
const verdict = hardFail === 0 && !incomplete.length ? 'pass' : 'fail';
const e2e = results.find((r) => r.e2e);
const md = [];
md.push(`verdict: ${verdict}`, '');
md.push(`# 《跑单》QA report`, '', `- generated: ${new Date().toISOString()} (tools/qa/run-all.mjs${has('quick') ? ' --quick' : ''})`, `- git: ${spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim()}`, `- hard failures: ${hardFail}; warnings: ${warn}${incomplete.length ? `; INCOMPLETE: ${incomplete.join(', ')} (verdict forced to fail)` : ''}`, `- suite wall time: ${Math.round((Date.now() - t00) / 1000)} s`, '');
md.push('## Suites', '', '| suite | exit | seconds |', '|---|---|---|', ...results.map((s) => `| ${s.name} | ${s.code} | ${s.sec} |`), '');
md.push('## Hard failures', '', ...(rows.filter((r) => r.level === 'hard' && !r.ok).map((r) => `- **${r.suite}** \`${r.id}\` :: ${r.detail}`)), ...(hardFail ? [] : ['none']), '');
md.push('## Warnings (soft checks, do not decide the verdict)', '', ...(rows.filter((r) => r.level === 'soft' && !r.ok).map((r) => `- **${r.suite}** \`${r.id}\` :: ${r.detail}`)), ...(warn ? [] : ['none']), '');
if (e2e && e2e.e2eData) {
  md.push('## E2E metrics', '');
  for (const r of e2e.e2eData.results) { const m = r.metrics || {}; md.push(`### ${r.label} ${r.viewport || ''}`, '', `- finished: ${r.finished}, ending: ${r.ending}, wall ${r.wallSec}s (engine fast-forward x${e2e.e2eData.args.speed}; durations below are ENGINE time = real time at 1x)`, `- day 1: ${m.day1 ? JSON.stringify(m.day1) : 'n/a'}`, `- first order accepted at ${m.firstOrderAcceptedAtEngineSec}s, first event at ${m.firstEventAtEngineSec}s, avg per order ${m.avgMinPerOrder} min (${m.ordersMeasured} orders)`, `- console errors: ${(r.consoleErrors || []).length}, stuck points: ${(r.stuckPoints || []).length}`, `- screenshots: ${(r.shots || []).map((x) => 'handover/qa-shots/' + x).join(', ')}`, ''); }
}
md.push('## All checks', '', '| suite | level | result | id | detail |', '|---|---|---|---|---|', ...rows.map((r) => `| ${r.suite} | ${r.level} | ${r.ok ? 'PASS' : r.level === 'hard' ? 'FAIL' : 'WARN'} | ${r.id} | ${String(r.detail || '').replace(/\|/g, '/').replace(/\n/g, ' ').slice(0, 220)} |`), '');
writeFileSync(join(ROOT, 'handover', 'qa-report.md'), md.join('\n'));
console.log(`\nverdict: ${verdict}  (hard fail ${hardFail}, warn ${warn}) -> handover/qa-report.md`);
process.exit(verdict === 'pass' ? 0 : 1);

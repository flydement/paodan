#!/usr/bin/env node
// Runs every tests/**/*.test.mjs with node:test, plus the data validator. Owner: tools. Exit 1 on any failure.
import { readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const find = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? find(p) : p.endsWith('.test.mjs') ? [p] : []; });
const files = find(join(root, 'tests')).sort();
let fail = 0;
for (const f of files) { const r = spawnSync(process.execPath, ['--test', f], { stdio: 'inherit' }); if (r.status !== 0) fail++; }
const v = spawnSync(process.execPath, [join(root, 'tools/validate-data.mjs'), '--quiet'], { stdio: 'inherit' }); if (v.status !== 0) fail++;
console.log(fail ? `\n${fail} FAILED` : `\nALL PASSED (${files.length} test files + validator)`);
process.exit(fail ? 1 : 0);

// i18n completeness: zh/en key sets equal, every key referenced by UI code exists, no visible CJK literals in UI/audio/main code. Owner: ui.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const zh = JSON.parse(readFileSync(join(root, 'i18n/zh.json'), 'utf8'));
const en = JSON.parse(readFileSync(join(root, 'i18n/en.json'), 'utf8'));
const files = [...['js/ui', 'js/audio', 'js/i18n'].flatMap((d) => readdirSync(join(root, d)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`)), 'js/main.js', 'index.html'];
const src = Object.fromEntries(files.map((f) => [f, readFileSync(join(root, f), 'utf8')]));
const NO_CODE = (s) => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

test('zh/en key sets are identical and non-empty', () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  for (const [k, v] of Object.entries({ ...zh })) assert.ok(v.trim(), `zh.${k} empty`);
  for (const [k, v] of Object.entries(en)) assert.ok(v.trim(), `en.${k} empty`);
});
test('placeholders match between languages', () => {
  const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const k of Object.keys(zh)) assert.equal(ph(zh[k]), ph(en[k]), `placeholders differ for ${k}`);
});
test('every static t(\'key\') used in code exists', () => {
  const missing = [];
  for (const [f, s] of Object.entries(src)) for (const m of NO_CODE(s).matchAll(/\bt\('([a-zA-Z0-9_.]+)'(?!\s*\+)/g)) if (!(m[1] in zh)) missing.push(`${f}: ${m[1]}`);
  assert.deepEqual(missing, []);
});
test('dynamic key families are complete', () => {
  const fam = {
    'shift.': ['lunch', 'dinner'], 'veh.': ['ebike', 'bike', 'walk'], 'route.': ['main', 'alley', 'walk'], 'deliver.': ['bell', 'call', 'door', 'locker', 'guard'],
    'elev.': ['none', 'normal', 'card', 'queue'], 'gender.': ['f', 'm'], 'lang.': ['zh', 'en'], 'font.': ['1', '2'], 'dayend.tab.': ['sum', 'shop', 'rev', 'reg'],
    'err.': ['UNKNOWN_ACTION', 'BAD_PARAMS', 'BAD_PHASE', 'NOT_FOUND', 'NOT_ALLOWED', 'INSUFFICIENT', 'NOT_IMPLEMENTED'],
  };
  for (const [p, ids] of Object.entries(fam)) for (const id of ids) assert.ok(p + id in zh, `missing ${p}${id}`);
});
test('no unused-by-code keys drift: each key is referenced somewhere or belongs to a dynamic family', () => {
  const all = Object.values(src).join('\n'); const fams = ['shift.', 'veh.', 'route.', 'deliver.', 'elev.', 'gender.', 'lang.', 'font.', 'dayend.tab.', 'err.'];
  const legacy = new Set(['ui.start', 'ui.loading', 'ui.error.load']);
  const unused = Object.keys(zh).filter((k) => !legacy.has(k) && !fams.some((p) => k.startsWith(p)) && !all.includes(`'${k}'`));
  assert.deepEqual(unused, []);
});
test('no CJK string literals in UI/audio code', () => {
  const bad = [];
  for (const [f, s] of Object.entries(src)) if (f.endsWith('.js') && !f.endsWith('mock-engine.js') && /[\u3400-\u9fff]/.test(NO_CODE(s))) bad.push(f);
  assert.deepEqual(bad, []);
});

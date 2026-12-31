// QA shared helpers. Owner: QA. Independent of tools/lib/simrun.mjs and js/engine/bots.js on purpose.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAllNode, ROOT } from '../lib/load-data.mjs';

export { ROOT };
export const QA_OUT = join(ROOT, 'handover', 'qa-out');

export function loadBundle() {
  const { bundle, maps, byFile, palettes, i18n } = loadAllNode();
  return { data: { ...bundle, maps }, bundle, maps, byFile, palettes, i18n };
}

/** Collects PASS/FAIL checks. `hard` checks decide the verdict; `soft` ones are reported as WARN. */
export function makeReporter(name) {
  const rows = [];
  const add = (level, id, ok, detail = '') => {
    rows.push({ level, id, ok: !!ok, detail });
    const tag = ok ? 'PASS' : level === 'hard' ? 'FAIL' : 'WARN';
    console.log(`${tag} [${name}] ${id}${detail ? ' :: ' + detail : ''}`);
  };
  return {
    name, rows,
    hard: (id, ok, detail) => add('hard', id, ok, detail),
    soft: (id, ok, detail) => add('soft', id, ok, detail),
    info: (id, detail) => { rows.push({ level: 'info', id, ok: true, detail }); console.log(`INFO [${name}] ${id} :: ${detail}`); },
    get failed() { return rows.filter((r) => r.level === 'hard' && !r.ok); },
    get warned() { return rows.filter((r) => r.level === 'soft' && !r.ok); },
    write(file) { mkdirSync(QA_OUT, { recursive: true }); writeFileSync(join(QA_OUT, file), JSON.stringify({ name, rows }, null, 1)); },
    finish(file) {
      this.write(file || `${name}.json`);
      const f = this.failed;
      console.log(`RESULT [${name}] ${f.length ? 'FAIL' : 'PASS'} hard-fail=${f.length} warn=${this.warned.length}`);
      process.exitCode = f.length ? 1 : 0;
    },
  };
}

/** Small deterministic RNG for QA (own implementation, not the engine's). */
export function qaRng(seed) {
  let a = 0;
  for (const c of String(seed)) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
  a = a >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick: (arr) => arr[Math.floor(next() * arr.length)] };
}

export const quantile = (arr, q) => { const s = [...arr].sort((x, y) => x - y); if (!s.length) return NaN; const i = (s.length - 1) * q; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };

export function hashObj(o) { const s = JSON.stringify(o); let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); }

/** Find undefined / NaN / Infinity anywhere in a JSON-like value. Returns list of paths. */
export function findBadValues(v, path = '$', out = []) {
  if (out.length > 20) return out;
  if (v === undefined) out.push(path + '=undefined');
  else if (typeof v === 'number' && !Number.isFinite(v)) out.push(path + '=' + v);
  else if (typeof v === 'string' && (v === 'undefined' || v === 'NaN' || v.includes('[object'))) out.push(path + `="${v}"`);
  else if (Array.isArray(v)) v.forEach((x, i) => findBadValues(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) findBadValues(v[k], `${path}.${k}`, out);
  return out;
}
export const HERE = dirname(fileURLToPath(import.meta.url));

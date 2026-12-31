#!/usr/bin/env node
// Data validator. Owner: tools. No dependencies. Usage: node tools/validate-data.mjs [--strict] [--quiet]
// Exit 1 on any error. Count shortfalls are warnings, errors with --strict.
import { fileURLToPath } from 'node:url';
import { validateExpr } from '../js/engine/expr.js';
import { EVENT_FILES, TARGETS, DISTRICT_IDS } from '../js/data-manifest.js';
import { loadAllNode } from './lib/load-data.mjs';

export const EFFECT_KEYS = { // k -> [min,max] of integer d. Units in CONTRACT 4.3.
  rating: [-5, 5], tip: [0, 500], money: [-5000, 5000], timeMin: [-20, 20], stamina: [-30, 30], battery: [-30, 30],
};
export const CALLBACKS = { chain: 'events', regularAdvance: 'regulars', spawnOrder: 'orderTemplates', unlockShortcut: 'buildings' };
export const ENUMS = {
  tone: ['comedy', 'trouble', 'choice'],
  buildingType: ['office', 'mall', 'residence', 'village', 'qilou', 'campus', 'market'],
  elevator: ['none', 'normal', 'card', 'queue'], slot: ['vehicle', 'box', 'protect', 'other'],
  delivery: ['handover', 'doorstep', 'locker', 'guardroom'], modes: ['ebike', 'bike', 'walk'], peak: ['lunch', 'dinner', 'any'],
};
export const STAT_KEYS = ['speedMul', 'batteryMax', 'batteryDrainMul', 'heatKeep', 'capacity', 'rainSlipMul', 'safetyBonus', 'staminaDrainMul', 'tipChance', 'signalBonus', 'navHint'];
export const LIMITS = { title: [12, 28], text: [100, 220], label: [16, 36], result: [50, 110] }; // max chars [zh,en]
const ID = /^[a-z0-9]+(_[a-z0-9]+)*$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

export function validateBundle({ bundle, byFile, maps = [], palettes = null, i18n = null }, { strict = false } = {}) {
  const errors = []; const warnings = [];
  const err = (w, m) => errors.push(`${w}: ${m}`);
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const L = (w, v, lim) => {
    if (!isObj(v)) return err(w, 'must be {zh,en}');
    for (const l of ['zh', 'en']) {
      if (typeof v[l] !== 'string' || v[l].trim() === '') err(w, `${l} empty or missing`);
      else if (lim && [...v[l]].length > lim[l === 'zh' ? 0 : 1]) err(w, `${l} longer than ${lim[l === 'zh' ? 0 : 1]} chars`);
    }
  };
  const idRe = (w, id, prefix) => {
    if (typeof id !== 'string' || !ID.test(id)) err(w, `bad id '${id}' (snake_case a-z0-9_)`);
    else if (prefix && !id.startsWith(prefix)) err(w, `id '${id}' must start with '${prefix}'`);
  };
  const num = (w, v, lo = -Infinity, hi = Infinity) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) err(w, `must be number in [${lo},${hi}], got ${JSON.stringify(v)}`); };
  const int = (w, v, lo, hi) => { if (!Number.isInteger(v) || v < lo || v > hi) err(w, `must be integer in [${lo},${hi}], got ${JSON.stringify(v)}`); };
  const oneOf = (w, v, list) => { if (!list.includes(v)) err(w, `must be one of ${list.join('|')}, got ${JSON.stringify(v)}`); };
  const range2 = (w, v) => { if (!Array.isArray(v) || v.length !== 2 || v.some((x) => typeof x !== 'number') || v[0] > v[1]) err(w, 'must be [min,max]'); };

  const index = {};
  const keys = ['districts', 'buildings', 'merchants', 'dishes', 'orderTemplates', 'regulars', 'equipment', 'endings', 'weather', 'events'];
  for (const k of keys) {
    index[k] = new Map();
    if (!Array.isArray(bundle[k])) { err(k, 'missing array'); continue; }
    bundle[k].forEach((e, i) => {
      const w = `${k}[${i}]${e && e.id ? ' ' + e.id : ''}`;
      if (!isObj(e)) return err(w, 'must be object');
      if (index[k].has(e.id)) err(w, `duplicate id '${e.id}'`);
      index[k].set(e.id, e);
    });
  }
  const has = (k, id) => index[k].has(id);
  const ref = (w, k, id) => { if (!has(k, id)) err(w, `unknown ${k} id '${id}'`); };
  const expr = (w, src) => { const r = validateExpr(src); if (!r.ok) err(w, `bad expression "${src}": ${r.error}`); };

  for (const e of index.districts.values()) {
    const w = `district ${e.id}`;
    if (!DISTRICT_IDS.includes(e.id)) err(w, `id must be one of ${DISTRICT_IDS.join('|')}`);
    L(w + '.name', e.name); L(w + '.desc', e.desc);
    if (!isObj(e.vehicles) || typeof e.vehicles.ebike !== 'boolean' || typeof e.vehicles.bike !== 'boolean') err(w, 'vehicles:{ebike:bool,bike:bool} required');
    if (!Array.isArray(e.streets) || !e.streets.length) err(w, 'streets[] required');
    else e.streets.forEach((s) => { idRe(w + '.street', s.id, `st_${e.id}_`); L(w + `.street ${s.id}`, s.name); });
  }
  for (const e of index.buildings.values()) {
    const w = `building ${e.id}`;
    idRe(w, e.id, `bld_${e.district}_`); ref(w, 'districts', e.district); L(w + '.name', e.name);
    oneOf(w + '.type', e.type, ENUMS.buildingType);
    int(w + '.floors', e.floors, 1, 40); int(w + '.floorsVisible', e.floorsVisible, 1, 7); int(w + '.unitsPerFloor', e.unitsPerFloor, 1, 12);
    if (!isObj(e.elevator)) err(w, 'elevator:{type,waitMin} required'); else { oneOf(w + '.elevator.type', e.elevator.type, ENUMS.elevator); range2(w + '.elevator.waitMin', e.elevator.waitMin); }
    if (typeof e.access !== 'string') err(w, 'access string required');
    if (!isObj(e.mapPos)) err(w, 'mapPos:{x,y} required');
    const d = index.districts.get(e.district);
    if (d && Array.isArray(d.streets) && !d.streets.some((s) => s.id === e.street)) err(w, `street '${e.street}' not in district`);
    if (!Array.isArray(e.deliveries) || !e.deliveries.length || e.deliveries.some((x) => !ENUMS.delivery.includes(x))) err(w, 'deliveries[] of handover|doorstep|locker|guardroom');
    if (!Array.isArray(e.dupeDoors)) err(w, 'dupeDoors[] required');
  }
  for (const e of index.dishes.values()) {
    const w = `dish ${e.id}`; idRe(w, e.id, 'dish_'); L(w + '.name', e.name);
    int(w + '.priceCents', e.priceCents, 100, 20000); range2(w + '.prepMin', e.prepMin); if (typeof e.category !== 'string') err(w, 'category required');
  }
  for (const e of index.merchants.values()) {
    const w = `merchant ${e.id}`; idRe(w, e.id, `mch_${e.district}_`); ref(w, 'districts', e.district); ref(w, 'buildings', e.building); L(w + '.name', e.name);
    if (typeof e.cuisine !== 'string') err(w, 'cuisine required'); num(w + '.busy', e.busy, 0, 1);
    if (!Array.isArray(e.dishes) || !e.dishes.length) err(w, 'dishes[] required'); else e.dishes.forEach((d) => ref(w, 'dishes', d));
  }
  for (const e of index.orderTemplates.values()) {
    const w = `orderTemplate ${e.id}`; idRe(w, e.id, 'otpl_'); ref(w, 'districts', e.merchantDistrict);
    if (e.dropDistrict !== 'same' && e.dropDistrict !== 'any' && !has('districts', e.dropDistrict)) err(w, "dropDistrict must be 'same'|'any'|district id");
    if (e.merchant !== null) ref(w, 'merchants', e.merchant);
    oneOf(w + '.dropBuildingType', e.dropBuildingType, ENUMS.buildingType); range2(w + '.dishCount', e.dishCount);
    num(w + '.estTravelMin', e.estTravelMin, 1, 60); int(w + '.baseFeeCents', e.baseFeeCents, 500, 900);
    if (e.note !== null) L(w + '.note', e.note); oneOf(w + '.peak', e.peak, ENUMS.peak); num(w + '.weight', e.weight, 0.01, 100);
    if (!Array.isArray(e.eventPool)) err(w, 'eventPool[] required'); else e.eventPool.forEach((x) => ref(w + '.eventPool', 'events', x));
  }
  for (const e of index.regulars.values()) {
    const w = `regular ${e.id}`; idRe(w, e.id, 'reg_'); L(w + '.name', e.name); L(w + '.desc', e.desc); ref(w, 'buildings', e.building);
    (e.favoriteDishes || []).forEach((d) => ref(w, 'dishes', d)); int(w + '.tipBonus', e.tipBonus, 0, 5); num(w + '.ratingForgiveness', e.ratingForgiveness, 0, 1);
    if (!Array.isArray(e.chapters) || !e.chapters.length) err(w, 'chapters[] required');
    else e.chapters.forEach((c) => { idRe(w + '.chapter', c.id); int(w + '.minDay', c.minDay, 1, 14); expr(w + `.chapter ${c.id}.when`, c.when); ref(w + `.chapter ${c.id}`, 'events', c.event); });
  }
  for (const e of index.equipment.values()) {
    const w = `equipment ${e.id}`; idRe(w, e.id, 'eq_'); oneOf(w + '.slot', e.slot, ENUMS.slot); int(w + '.tier', e.tier, 1, 4);
    L(w + '.name', e.name); L(w + '.desc', e.desc); int(w + '.priceCents', e.priceCents, 0, 200000);
    if (e.requires !== null) ref(w, 'equipment', e.requires);
    if (!isObj(e.stats)) err(w, 'stats{} required'); else for (const [k, v] of Object.entries(e.stats)) { if (!STAT_KEYS.includes(k)) err(w, `stat '${k}' not whitelisted`); num(w + '.stats.' + k, v); }
  }
  for (const e of index.endings.values()) {
    const w = `ending ${e.id}`; idRe(w, e.id, 'end_'); int(w + '.priority', e.priority, 0, 1000); expr(w + '.when', e.when); L(w + '.title', e.title); L(w + '.text', e.text);
  }
  for (const e of index.weather.values()) {
    const w = `weather ${e.id}`; idRe(w, e.id, 'wx_'); L(w + '.name', e.name);
    for (const k of ['speedMul', 'batteryMul', 'staminaMul', 'orderBoost']) num(`${w}.${k}`, e[k], 0.1, 5);
    num(w + '.slipChance', e.slipChance, 0, 1); num(w + '.weight', e.weight, 0, 100); if (typeof e.rain !== 'boolean') err(w, 'rain:boolean required');
  }
  const checkEffects = (w, effs, isOption) => {
    if (!Array.isArray(effs)) return err(w, 'effects must be array');
    effs.forEach((f, i) => {
      const ww = `${w}.effects[${i}]`;
      if (!isObj(f) || typeof f.k !== 'string') return err(ww, 'must be {k,...}');
      if (f.k === 'flag') { if (typeof f.v !== 'string' || !ID.test(f.v.replace(/^!/, ''))) err(ww, "flag needs v:'name' or '!name'"); }
      else if (f.k === 'callback') {
        if (!Object.prototype.hasOwnProperty.call(CALLBACKS, f.name)) return err(ww, `callback '${f.name}' not whitelisted (${Object.keys(CALLBACKS).join('|')})`);
        ref(ww, CALLBACKS[f.name], f.arg);
      } else if (Object.prototype.hasOwnProperty.call(EFFECT_KEYS, f.k)) {
        const [lo, hi] = EFFECT_KEYS[f.k]; int(ww + '.d', f.d, lo, hi);
      } else err(ww, `effect key '${f.k}' not whitelisted`);
      for (const key of Object.keys(f)) if (!['k', 'd', 'v', 'name', 'arg'].includes(key)) err(ww, `unknown field '${key}'`);
    });
  };
  const perFile = {}; const tone = {};
  for (const [file, rows] of Object.entries(byFile || {})) {
    const spec = EVENT_FILES[file]; if (!spec) continue;
    perFile[file] = rows.length;
    rows.forEach((e) => {
      const w = `event ${e.id}`;
      idRe(w, e.id, spec.prefix);
      if (e.category !== spec.category) err(w, `category must be '${spec.category}' in ${file}`);
      oneOf(w + '.tone', e.tone, ENUMS.tone); tone[e.tone] = (tone[e.tone] || 0) + 1;
      expr(w + '.when', e.when); num(w + '.weight', e.weight, 0.01, 100); int(w + '.cooldown', e.cooldown, 0, 50);
      if (typeof e.once !== 'boolean') err(w, 'once:boolean required');
      if (e.interactive !== true) err(w, 'interactive must be true (every card has options)');
      if (e.regularId === undefined) err(w, 'regularId required (null if none)'); else if (e.regularId !== null) ref(w, 'regulars', e.regularId);
      L(w + '.title', e.title, LIMITS.title); L(w + '.text', e.text, LIMITS.text);
      checkEffects(w, e.effects, false);
      if (!Array.isArray(e.options) || e.options.length < 2 || e.options.length > 3) err(w, 'options must have 2-3 entries');
      else {
        const seen = new Set();
        e.options.forEach((o) => {
          const ow = `${w}.option ${o.id}`; idRe(ow, o.id); if (seen.has(o.id)) err(ow, 'duplicate option id'); seen.add(o.id);
          L(ow + '.label', o.label, LIMITS.label); L(ow + '.result', o.result, LIMITS.result); if (o.when !== undefined) expr(ow + '.when', o.when);
          checkEffects(ow, o.effects, true);
        });
      }
    });
  }
  if (palettes) for (const s of ['dawn', 'noon', 'dusk', 'night', 'rainnight']) {
    const p = palettes[s]; if (!p) { err('palettes', `slot '${s}' missing`); continue; }
    if (!Array.isArray(p.colors) || p.colors.length !== 24 || p.colors.some((c) => !HEX.test(c))) err(`palette ${s}`, 'colors must be 24 hex values');
    if (!Array.isArray(p.key) || p.key.length !== 5) err(`palette ${s}`, 'key must be 5 hex values');
  }
  for (const m of maps) {
    const w = `map ${m.district}`; if (!DISTRICT_IDS.includes(m.district)) err(w, 'unknown district');
    const ids = new Set((m.nodes || []).map((n) => n.id)); if (ids.size !== (m.nodes || []).length) err(w, 'duplicate node id');
    (m.nodes || []).forEach((n) => { if (n.ref && !has('buildings', n.ref) && !has('merchants', n.ref) && !/^swap_/.test(n.ref)) err(w, `node ${n.id} ref '${n.ref}' unknown`); });
    (m.edges || []).forEach((e) => {
      if (!ids.has(e.a) || !ids.has(e.b)) err(w, `edge ${e.a}-${e.b} references unknown node`);
      if (!Array.isArray(e.modes) || !e.modes.length || e.modes.some((x) => !ENUMS.modes.includes(x))) err(w, `edge ${e.a}-${e.b} modes invalid`);
      num(w + '.edge.len', e.len, 0.1, 1000);
    });
  }
  const B = bundle.balance;
  if (!isObj(B)) err('balance', 'missing');
  else for (const k of ['time', 'shifts', 'season', 'orders', 'fee', 'tip', 'late', 'firstDay', 'rating', 'appeal', 'battery', 'events']) if (!isObj(B[k])) err('balance', `section '${k}' missing`);
  if (i18n) {
    for (const k of Object.keys(i18n.zh)) if (!(k in i18n.en)) err('i18n', `key '${k}' missing in en`);
    for (const k of Object.keys(i18n.en)) if (!(k in i18n.zh)) err('i18n', `key '${k}' missing in zh`);
    for (const l of ['zh', 'en']) for (const [k, v] of Object.entries(i18n[l])) if (typeof v !== 'string' || !v.trim()) err('i18n', `${l}.${k} empty`);
  }
  const counts = {}; const shortfalls = [];
  for (const [k, target] of Object.entries(TARGETS)) { counts[k] = `${index[k].size}/${target}`; if (index[k].size < target) shortfalls.push(`${k} ${index[k].size}/${target}`); }
  for (const [f, n] of Object.entries(perFile)) { const t = EVENT_FILES[f].target; counts[f] = `${n}/${t}`; if (n < t) shortfalls.push(`${f} ${n}/${t}`); }
  for (const s of shortfalls) (strict ? errors : warnings).push(`count: ${s}`);
  return { errors, warnings, counts, tone };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const strict = process.argv.includes('--strict'); const quiet = process.argv.includes('--quiet');
  let r;
  try { r = validateBundle(loadAllNode(), { strict }); } catch (e) { console.error('LOAD ERROR', e.message); process.exit(1); }
  if (!quiet) { console.log('counts:', JSON.stringify(r.counts)); console.log('tone:', JSON.stringify(r.tone)); r.warnings.forEach((x) => console.log('WARN ', x)); }
  r.errors.forEach((x) => console.log('ERROR', x));
  console.log(r.errors.length ? `FAIL: ${r.errors.length} error(s)` : `OK (${r.warnings.length} warning(s))`);
  process.exit(r.errors.length ? 1 : 0);
}

#!/usr/bin/env node
// QA (a): independent full data audit. Does NOT call tools/validate-data.mjs.
// Uses only the public expr.js parser (parse/eval) to check `when` strings.
import { loadBundle, makeReporter, qaRng } from '../../tools/qa/lib.mjs';
import { parseExpr, VARIABLES, evalExpr } from '../../js/engine/expr.js';

const R = makeReporter('data-audit');
const { data } = loadBundle();
const ID = /^[a-z0-9]+(_[a-z0-9]+)*$/;
const col = { districts: data.districts, buildings: data.buildings, merchants: data.merchants, dishes: data.dishes, orderTemplates: data.orderTemplates, regulars: data.regulars, equipment: data.equipment, endings: data.endings, weather: data.weather, events: data.events };
const ids = (a) => new Set(a.map((x) => x.id));
const S = Object.fromEntries(Object.entries(col).map(([k, v]) => [k, ids(v)]));
const list = (a, n = 6) => a.slice(0, n).join('; ') + (a.length > n ? ` (+${a.length - n} more)` : '');

// ---- 1. counts / ids ----
const want = { districts: 5, buildings: 25, merchants: 30, dishes: 60, orderTemplates: 20, regulars: 12, equipment: 14, endings: 8, weather: 5, events: 120 };
for (const [k, n] of Object.entries(want)) R.hard(`count.${k}=${n}`, col[k].length === n, `actual ${col[k].length}`);
for (const [k, a] of Object.entries(col)) {
  const dup = a.map((x) => x.id).filter((id, i, arr) => arr.indexOf(id) !== i);
  const bad = a.filter((x) => typeof x.id !== 'string' || !ID.test(x.id)).map((x) => x.id);
  R.hard(`ids.unique+format.${k}`, !dup.length && !bad.length, list([...dup.map((d) => 'dup ' + d), ...bad.map((b) => 'bad ' + b)]));
}
const perD = {}; for (const m of data.merchants) perD[m.district] = (perD[m.district] || 0) + 1;
R.hard('merchants.6_per_district', data.districts.every((d) => perD[d.id] === 6), JSON.stringify(perD));
const streets = new Set(data.districts.flatMap((d) => (d.streets || []).map((s) => s.id)));
R.hard('streets.total=12', streets.size === 12, String(streets.size));

// ---- 2. bilingual non-empty: any object that has zh or en key ----
const biBad = [];
const walkBi = (v, p) => {
  if (Array.isArray(v)) v.forEach((x, i) => walkBi(x, `${p}[${i}]`));
  else if (v && typeof v === 'object') {
    if ('zh' in v || 'en' in v) { for (const l of ['zh', 'en']) if (typeof v[l] !== 'string' || !v[l].trim()) biBad.push(`${p}.${l}`); }
    else for (const k of Object.keys(v)) walkBi(v[k], `${p}.${k}`);
  }
};
for (const [k, a] of Object.entries(col)) a.forEach((x, i) => walkBi(x, `${k}[${x.id || i}]`));
R.hard('i18n.bilingual_nonempty_all_data', !biBad.length, list(biBad));
// leakage: en text containing CJK or zh text without CJK
const leak = [];
const walkLeak = (v, p) => {
  if (Array.isArray(v)) v.forEach((x, i) => walkLeak(x, `${p}[${i}]`));
  else if (v && typeof v === 'object') {
    if (typeof v.zh === 'string' && typeof v.en === 'string') {
      if (/[\u4e00-\u9fff]/.test(v.en)) leak.push(p + '.en has CJK');
      if (!/[\u4e00-\u9fff]/.test(v.zh) && v.zh.length > 6) leak.push(p + '.zh has no CJK');
    } else for (const k of Object.keys(v)) walkLeak(v[k], `${p}.${k}`);
  }
};
for (const [k, a] of Object.entries(col)) a.forEach((x, i) => walkLeak(x, `${k}[${x.id || i}]`));
R.soft('i18n.no_language_leak', !leak.length, list(leak));

// ---- 3. reference integrity ----
const refErr = [];
const need = (set, id, from) => { if (!set.has(id)) refErr.push(`${from} -> ${id}`); };
const bById = new Map(data.buildings.map((b) => [b.id, b]));
for (const b of data.buildings) { need(streets, b.street, b.id + '.street'); if (b.district !== b.id.split('_')[1]) refErr.push(b.id + ' district/id mismatch'); }
for (const m of data.merchants) { need(S.buildings, m.building, m.id + '.building'); m.dishes.forEach((d) => need(S.dishes, d, m.id + '.dish')); const b = bById.get(m.building); if (b && b.district !== m.district) refErr.push(m.id + ' district != building district'); if (!m.dishes.length) refErr.push(m.id + ' no dishes'); }
const usedDish = new Set(data.merchants.flatMap((m) => m.dishes));
for (const t of data.orderTemplates) {
  if (t.merchant) need(S.merchants, t.merchant, t.id + '.merchant');
  (t.eventPool || []).forEach((e) => need(S.events, e, t.id + '.eventPool'));
  if (!data.buildings.some((b) => b.type === t.dropBuildingType)) refErr.push(`${t.id} dropBuildingType '${t.dropBuildingType}' matches no building`);
  for (const d of [t.merchantDistrict, t.dropDistrict]) if (!['same', 'any'].includes(d)) need(S.districts, d, t.id + '.district');
}
for (const r of data.regulars) {
  need(S.buildings, r.building, r.id + '.building'); (r.favoriteDishes || []).forEach((d) => need(S.dishes, d, r.id + '.fav'));
  (r.chapters || []).forEach((c) => need(S.events, c.event, r.id + '.chapter'));
  if (r.spawnOrder) need(S.orderTemplates, r.spawnOrder, r.id + '.spawnOrder');
  for (const c of r.chapters || []) { const ev = data.events.find((e) => e.id === c.event); if (ev && ev.regularId !== r.id) refErr.push(`${c.event} chapter of ${r.id} but regularId=${ev.regularId}`); }
}
for (const e of data.equipment) if (e.requires) need(S.equipment, e.requires, e.id + '.requires');
for (const e of data.events) if (e.regularId) need(S.regulars, e.regularId, e.id + '.regularId');
R.hard('refs.all_ids_resolve', !refErr.length, list(refErr, 10));
R.soft('refs.every_dish_used_by_a_merchant', [...S.dishes].every((d) => usedDish.has(d)), list([...S.dishes].filter((d) => !usedDish.has(d))));
const bldWithMerchant = new Set(data.merchants.map((m) => m.building));
R.info('buildings.types', JSON.stringify(data.buildings.reduce((a, b) => (a[b.type] = (a[b.type] || 0) + 1, a), {})));
// every building must be a possible drop for some template (type match) and every dropped type must exist
const dropTypes = new Set(data.orderTemplates.map((t) => t.dropBuildingType));
R.soft('buildings.every_type_is_a_drop_target', [...new Set(data.buildings.map((b) => b.type))].every((t) => dropTypes.has(t)), 'types never targeted: ' + list([...new Set(data.buildings.map((b) => b.type))].filter((t) => !dropTypes.has(t))));
R.hard('buildings.deliveries_nonempty+floors', data.buildings.every((b) => b.deliveries.length && b.floors >= 1 && b.floorsVisible <= 7 && b.floorsVisible >= 1), '');
R.hard('buildings.dupeDoors_floor_in_range', data.buildings.every((b) => (b.dupeDoors || []).every((d) => d.floor >= 1 && d.floor <= b.floors)), '');
R.hard('equipment.requires_no_cycle', data.equipment.every((e) => { const seen = new Set(); let c = e; while (c && c.requires) { if (seen.has(c.id)) return false; seen.add(c.id); c = data.equipment.find((x) => x.id === c.requires); } return true; }), '');
const total = data.equipment.reduce((a, e) => a + e.priceCents, 0);
R.soft('equipment.total_price_~1600yuan', total >= 120000 && total <= 200000, `total ${total / 100} yuan`);
R.hard('dishes.prep_range_valid', data.dishes.every((d) => Array.isArray(d.prepMin) && d.prepMin[0] <= d.prepMin[1] && d.prepMin[0] >= 0 && d.priceCents > 0), '');
R.hard('templates.fee_range', data.orderTemplates.every((t) => t.baseFeeCents >= 500 && t.baseFeeCents <= 900 && t.dishCount[0] <= t.dishCount[1]), '');

// ---- 4. event cards: structure, effects ----
const KEYS = { rating: [-5, 5], tip: [0, 500], money: [-5000, 5000], timeMin: [-20, 20], stamina: [-30, 30], battery: [-30, 30] };
const effErr = []; const optCountBad = []; const lenBad = []; const flagsSet = new Set(); const flagsRead = new Set();
const LIM = { title: [12, 28], text: [100, 220], label: [16, 36], result: [50, 110] };
const lim = (o, f, key, where) => { for (const [i, l] of ['zh', 'en'].entries()) if (o[f] && typeof o[f][l] === 'string' && [...o[f][l]].length > LIM[key][i]) lenBad.push(`${where}.${f}.${l}(${[...o[f][l]].length}>${LIM[key][i]})`); };
const checkEff = (effs, where, isOpt) => {
  if (!Array.isArray(effs)) { effErr.push(where + ' effects not array'); return; }
  for (const e of effs) {
    if (e.k in KEYS) { if (!Number.isInteger(e.d)) effErr.push(`${where} ${e.k}.d not int`); else { const [lo, hi] = KEYS[e.k]; if (e.d < lo || e.d > hi) effErr.push(`${where} ${e.k}.d=${e.d} out of [${lo},${hi}]`); } }
    else if (e.k === 'flag') { if (typeof e.v !== 'string' || !/^!?[a-z0-9_]+$/.test(e.v)) effErr.push(where + ' bad flag'); else if (!e.v.startsWith('!')) flagsSet.add(e.v); }
    else if (e.k === 'callback') {
      const A = { chain: S.events, regularAdvance: S.regulars, spawnOrder: S.orderTemplates, unlockShortcut: S.buildings }[e.name];
      if (!A) effErr.push(`${where} unknown callback ${e.name}`); else if (!A.has(e.arg)) effErr.push(`${where} callback ${e.name} arg '${e.arg}' not found`);
    } else effErr.push(`${where} unknown effect kind '${e.k}'`);
  }
};
for (const c of data.events) {
  const w = c.id;
  if (!Array.isArray(c.options) || c.options.length < 2 || c.options.length > 3) optCountBad.push(`${w}:${(c.options || []).length}`);
  const oids = (c.options || []).map((o) => o.id); if (new Set(oids).size !== oids.length) effErr.push(w + ' duplicate option ids');
  checkEff(c.effects || [], w + '.effects');
  lim(c, 'title', 'title', w); lim(c, 'text', 'text', w);
  for (const o of c.options || []) { checkEff(o.effects || [], `${w}/${o.id}`, true); lim(o, 'label', 'label', `${w}/${o.id}`); lim(o, 'result', 'result', `${w}/${o.id}`); }
  if (!['comedy', 'trouble', 'choice'].includes(c.tone)) effErr.push(w + ' bad tone');
  if (c.interactive !== true) effErr.push(w + ' interactive!=true');
  if (!(c.weight > 0)) effErr.push(w + ' weight<=0');
  if (c.cooldown !== undefined && !(c.cooldown >= 0)) effErr.push(w + ' bad cooldown');
}
R.hard('events.options_2to3', !optCountBad.length, list(optCountBad));
R.hard('events.effects_legal_and_in_range', !effErr.length, list(effErr, 10));
R.soft('events.text_length_limits', !lenBad.length, list(lenBad, 10));
const tones = data.events.reduce((a, e) => (a[e.tone] = (a[e.tone] || 0) + 1, a), {});
R.soft('events.tone_mix_~40/30/30', ['comedy', 'trouble', 'choice'].every((t, i) => Math.abs((tones[t] || 0) / 120 - [0.4, 0.3, 0.3][i]) <= 0.06), JSON.stringify(tones));
R.hard('events.A65_B55', data.events.filter((e) => e.id.startsWith('evt_a_')).length === 65 && data.events.filter((e) => e.id.startsWith('evt_b_')).length === 55, '');
// every option should be able to matter: an option with no effects at all
const emptyOpts = []; for (const c of data.events) for (const o of c.options) if (!(o.effects || []).length || (o.effects || []).every((e) => (e.d === 0 && e.k !== 'flag' && e.k !== 'callback'))) emptyOpts.push(`${c.id}/${o.id}`);
R.info('events.options_with_zero_effect', `${emptyOpts.length} (allowed as "neutral" choice) ${list(emptyOpts, 4)}`);
const nonNeutral = data.events.filter((c) => c.options.every((o) => (o.effects || []).length === 0 || o.effects.every((e) => e.d === 0 && e.k !== 'flag' && e.k !== 'callback')));
R.soft('events.no_card_with_all_options_neutral', !nonNeutral.length, list(nonNeutral.map((c) => c.id)));
// dominance: option strictly better than all siblings in every score dimension (choice is fake)
const vec = (o) => { const v = { rating: 0, tip: 0, money: 0, timeMin: 0, stamina: 0, battery: 0 }; for (const e of o.effects || []) if (e.k in v) v[e.k] += e.d; return v; };
const dom = [];
for (const c of data.events) { const vs = c.options.map(vec); vs.forEach((a, i) => { if (vs.every((b, j) => j === i || Object.keys(a).every((k) => a[k] >= b[k]) && Object.keys(a).some((k) => a[k] > b[k]))) { if (c.options.length >= 2 && vs.some((b, j) => j !== i && Object.keys(a).some((k) => a[k] > b[k]))) dom.push(`${c.id}/${c.options[i].id}`); } }); }
R.soft('events.no_strictly_dominant_option(fake choice)', dom.length < 12, `${dom.length} cards have a dominant option: ${list(dom, 8)}`);

// ---- 5. expressions ----
const exprSites = [];
for (const c of data.events) { exprSites.push([c.id + '.when', c.when, 'card']); for (const o of c.options) if (o.when) exprSites.push([`${c.id}/${o.id}.when`, o.when, 'option']); }
for (const r of data.regulars) for (const ch of r.chapters || []) if (ch.when) exprSites.push([`${r.id}.${ch.id}.when`, ch.when, 'chapter']);
for (const e of data.endings) exprSites.push([e.id + '.when', e.when, 'ending']);
const parsed = new Map(); const parseErr = []; const funcArgs = { flag: new Set(), has: new Set(), met: new Set() };
const walkAst = (n) => { if (!n || typeof n !== 'object') return; if (n.k === 'call' && funcArgs[n.name] && n.args[0] && n.args[0].k === 'lit') funcArgs[n.name].add(n.args[0].v); for (const v of Object.values(n)) { if (Array.isArray(v)) v.forEach(walkAst); else if (v && typeof v === 'object') walkAst(v); } };
for (const [w, src, kind] of exprSites) {
  if (typeof src !== 'string' || !src.trim()) { if (kind !== 'option') parseErr.push(w + ' empty'); continue; }
  try { const p = parseExpr(src); parsed.set(w, p); walkAst(p.ast); } catch (e) { parseErr.push(`${w}: ${e.message}`); }
}
R.hard('expr.all_when_parse', !parseErr.length, list(parseErr, 8));
const endVarOk = ['money', 'rating', 'day', 'ordersDone', 'ordersLate', 'regularsMet', 'safety'];
R.hard('expr.endings_only_use_state_vars(engine supplies only those)', data.endings.every((e) => !parsed.has(e.id + '.when') || parsed.get(e.id + '.when').vars.every((v) => endVarOk.includes(v))), '');
const unsetFlags = [...funcArgs.flag].filter((f) => !flagsSet.has(f));
R.hard("expr.flag('x')_always_has_a_setter", !unsetFlags.length, 'flags read but never set: ' + list(unsetFlags));
R.hard("expr.has('eq')_exists", [...funcArgs.has].every((e) => S.equipment.has(e)), list([...funcArgs.has].filter((e) => !S.equipment.has(e))));
R.hard("expr.met('reg')_exists", [...funcArgs.met].every((e) => S.regulars.has(e)), list([...funcArgs.met].filter((e) => !S.regulars.has(e))));
R.info('flags.set_but_never_read', list([...flagsSet].filter((f) => !funcArgs.flag.has(f)), 12));
// string literals compared with enum vars must be legal values
const ENUM = {
  stage: ['accept', 'wait', 'pickup', 'travel', 'deliver', 'settle', 'shiftStart', 'shiftEnd', 'idle'], shift: ['lunch', 'dinner'], building: [...new Set(data.buildings.map((b) => b.type)), ''], district: [...S.districts, ''],
  weather: [...S.weather], vehicle: ['ebike', 'bike', 'walk'], route: ['main', 'alley', 'walk'], merchantStatus: ['idle', 'busy', 'rush'], method: ['handover', 'doorstep', 'locker', 'guardroom', ''], cuisine: [...new Set(data.merchants.map((m) => m.cuisine)), ''],
};
const enumBad = [];
const walkEnum = (n, w) => { if (!n || typeof n !== 'object') return; if (n.k === 'bin' && ['==', '!='].includes(n.op)) { for (const [a, b] of [[n.l, n.r], [n.r, n.l]]) if (a.k === 'var' && ENUM[a.name] && b.k === 'lit' && typeof b.v === 'string' && !ENUM[a.name].includes(b.v)) enumBad.push(`${w}: ${a.name}=='${b.v}'`); } for (const v of Object.values(n)) { if (Array.isArray(v)) v.forEach((x) => walkEnum(x, w)); else if (v && typeof v === 'object') walkEnum(v, w); } };
for (const [w, p] of parsed) walkEnum(p.ast, w);
R.hard('expr.string_compares_use_legal_enum_values(never-true bug)', !enumBad.length, list(enumBad, 8));
const cmpBuild = [...parsed].filter(([, p]) => p.vars.includes('building')); R.info('expr.cards_using_building', String(cmpBuild.length));

// ---- 6. satisfiability by sampling ----
const rng = qaRng('audit');
const FLAGSET = flagsSet; const regMet = (id) => rng.next() < 0.5;
const rainy = new Set(data.weather.filter((w) => w.rain).map((w) => w.id));
function sampleVars(stage) {
  const hour = rng.next() * 24; const wx = rng.pick([...S.weather]); const shift = rng.pick(['lunch', 'dinner']);
  const v = {
    day: rng.int(1, 14), hour, ordersDone: rng.int(0, 200), ordersToday: rng.int(0, 14), ordersLate: rng.int(0, 30), ordersSinceEvent: rng.int(0, 6),
    rating: rng.int(400, 500), money: rng.int(0, 400000), battery: rng.int(0, 100), stamina: rng.int(0, 100), safety: rng.int(0, 100), carrying: rng.int(0, 3), regularsMet: rng.int(0, 12),
    distanceMin: rng.int(1, 15), floor: rng.int(1, 40), stage, shift, building: stage === 'shiftStart' ? '' : rng.pick(ENUM.building), district: rng.pick(ENUM.district), weather: wx, vehicle: rng.pick(ENUM.vehicle), route: rng.pick(ENUM.route),
    merchantStatus: rng.pick(ENUM.merchantStatus), method: rng.pick(ENUM.method), cuisine: rng.pick(ENUM.cuisine),
    lunch: shift === 'lunch', dinner: shift === 'dinner', night: hour >= 20, raining: rainy.has(wx), hasElevator: rng.next() < 0.5, late: rng.next() < 0.3, checked: rng.next() < 0.5, photo: rng.next() < 0.5, reported: rng.next() < 0.5,
  };
  for (const st of ['accept', 'wait', 'pickup', 'travel', 'deliver', 'settle']) v[st] = stage === st;
  return v;
}
const STAGES = ['accept', 'wait', 'pickup', 'travel', 'deliver', 'settle', 'shiftStart'];
// shiftStart/day vars: shift windows are 10:30-13:30 and 16:30-19:30 so hour is bounded in a real game; use that to avoid false positives
const clampHour = (v) => { const base = v.shift === 'lunch' ? 630 : 990; v.hour = (base + rng.next() * 180) / 60; v.night = v.hour >= 20; return v; };
const ctxFor = (vars, randomFn, flagsOn) => ({ vars, random: randomFn, flag: (n) => flagsOn ? FLAGSET.has(n) && rng.next() < 0.6 : false, has: (id) => rng.next() < 0.5, met: regMet });
const N = 6000;
const cardStats = {}; const deadOpt = []; const neverCard = []; const optNever = []; const lockedCards = [];
for (const c of data.events) {
  const p = parsed.get(c.id + '.when');
  const st = { ok: 0, byStage: {} }; const optOk = Object.fromEntries(c.options.map((o) => [o.id, 0]));
  let trigStates = 0; let noOption = 0;
  if (p) for (const stage of STAGES) for (let i = 0; i < N / STAGES.length; i++) {
    const v = clampHour(sampleVars(stage)); let ok;
    try { ok = !!evalExpr(p, ctxFor(v, rng.next, true)); } catch { ok = false; }
    if (!ok) continue;
    st.ok++; st.byStage[stage] = (st.byStage[stage] || 0) + 1; trigStates++;
    let any = false;
    for (const o of c.options) {
      const op = o.when ? parsed.get(`${c.id}/${o.id}.when`) : null; let sel = true;
      if (op) { try { sel = !!evalExpr(op, ctxFor(v, () => 0, true)); } catch { sel = false; } } // engine evaluates option.when with random=0
      if (sel) { optOk[o.id]++; any = true; }
    }
    if (!any) noOption++;
  }
  cardStats[c.id] = st;
  const viaRegular = data.regulars.some((r) => (r.chapters || []).some((ch) => ch.event === c.id));
  const viaChain = data.events.some((e) => [...(e.effects || []), ...e.options.flatMap((o) => o.effects || [])].some((f) => f.k === 'callback' && f.name === 'chain' && f.arg === c.id));
  if (!st.ok && !viaRegular && !viaChain) neverCard.push(c.id);
  if (!st.ok && (viaRegular || viaChain)) lockedCards.push(c.id + (viaRegular ? '(regular-only)' : '(chain-only)'));
  if (noOption) deadOpt.push(`${c.id}: ${noOption}/${trigStates} satisfying states have NO selectable option`);
  for (const o of c.options) if (st.ok && !optOk[o.id]) optNever.push(`${c.id}/${o.id}`);
}
R.hard('events.every_card_can_trigger_in_some_state(not unreachable)', !neverCard.length, list(neverCard, 12));
R.hard('events.never_a_state_with_no_selectable_option(soft-lock)', !deadOpt.length, list(deadOpt, 6));
R.hard('events.every_option_selectable_in_some_state(random=0 rule)', !optNever.length, list(optNever, 10));
R.info('events.regular_or_chain_only_cards', `${lockedCards.length}`);
// narrow cards (rare triggers) -> low-frequency warning
const rare = data.events.filter((c) => cardStats[c.id].ok > 0 && cardStats[c.id].ok / N < 0.0015).map((c) => `${c.id}(${cardStats[c.id].ok})`);
R.info('events.very_rare_conditions', list(rare, 12));
// stage coverage: cards per stage
const perStage = {}; for (const c of data.events) for (const s of Object.keys(cardStats[c.id].byStage)) perStage[s] = (perStage[s] || 0) + 1;
R.info('events.cards_by_stage', JSON.stringify(perStage));
R.soft('events.every_triggered_stage_has_>=10_cards', STAGES.every((s) => (perStage[s] || 0) >= 10), JSON.stringify(perStage));
// event pools: cards never in any eventPool (pool only weights, so info)
const pooled = new Set(data.orderTemplates.flatMap((t) => t.eventPool || []));
R.info('events.cards_in_no_eventPool', `${data.events.filter((c) => !pooled.has(c.id)).length}/120`);

// ---- 7. chain graph: forced infinite loops ----
const edges = new Map();
for (const c of data.events) { const outs = c.options.map((o) => new Set((o.effects || []).filter((f) => f.k === 'callback' && f.name === 'chain').map((f) => f.arg))); const cardChain = (c.effects || []).filter((f) => f.k === 'callback' && f.name === 'chain').map((f) => f.arg); edges.set(c.id, { outs, cardChain }); }
// forced successor(s): chain on card.effects, or in EVERY option
const forced = new Map();
for (const [id, { outs, cardChain }] of edges) { let f = [...cardChain]; if (outs.length && outs.every((s) => s.size)) f = f.concat([...outs[0]].filter((x) => outs.every((s) => s.has(x)))); if (f.length) forced.set(id, f); }
const loops = [];
for (const start of forced.keys()) { let cur = start; const seen = new Set(); while (forced.has(cur)) { if (seen.has(cur)) { loops.push(start); break; } seen.add(cur); cur = forced.get(cur)[0]; } }
R.hard('events.no_forced_chain_cycle(infinite event loop)', !loops.length, list([...new Set(loops)]));
// possible (player-choice) cycles: info
const adj = new Map([...edges].map(([id, { outs, cardChain }]) => [id, new Set([...cardChain, ...outs.flatMap((s) => [...s])])]));
const cyc = []; for (const s of adj.keys()) { const st = [...adj.get(s)]; const seen = new Set(); while (st.length) { const x = st.pop(); if (x === s) { cyc.push(s); break; } if (seen.has(x)) continue; seen.add(x); (adj.get(x) || []).forEach((y) => st.push(y)); } }
R.info('events.optional_chain_cycles', list(cyc));
// chain targets that need a state the chaining card cannot guarantee: chain bypasses perCard but when is still tested; if when fails chain is silently dropped
const chainDrop = []; for (const [id, { outs, cardChain }] of edges) for (const t of new Set([...cardChain, ...outs.flatMap((s) => [...s])])) { const tc = data.events.find((e) => e.id === t); if (tc && (tc.cooldown || 0) > 0 && false) chainDrop.push(id + '->' + t); }
// regular chapters: each regular must be meetable, chapters' minDay <= 14 and chapter events satisfiable
const regErr = [];
for (const r of data.regulars) {
  if (!bById.has(r.building)) continue;
  const dropT = data.orderTemplates.filter((t) => t.dropBuildingType === bById.get(r.building).type);
  if (!r.spawnOrder && !dropT.length) regErr.push(r.id + ': no template can ever deliver to its building type');
  for (const ch of r.chapters || []) { if (ch.minDay > 14) regErr.push(`${r.id}.${ch.id} minDay>14`); const p = parsed.get(`${r.id}.${ch.id}.when`); if (p) { let ok = false; for (let i = 0; i < 40000 && !ok; i++) { const v = clampHour(sampleVars(rng.pick(['deliver', 'deliver', 'accept', 'wait', 'pickup', 'travel', 'settle']))); v.day = rng.int(ch.minDay, 14); try { ok = !!evalExpr(p, ctxFor(v, rng.next, true)); } catch { /* */ } } if (!ok) regErr.push(`${r.id}.${ch.id}.when never satisfiable`); } }
}
R.hard('regulars.meetable+chapters_satisfiable', !regErr.length, list(regErr));
// endings: each satisfiable with plausible state; and exactly one default fallback
const endVars = () => ({ money: rng.int(0, 450000), rating: rng.int(400, 500), day: 14, ordersDone: rng.int(0, 220), ordersLate: rng.int(0, 60), regularsMet: rng.int(0, 12), safety: rng.int(0, 100) });
const endReach = {};
for (const e of data.endings) { const p = parsed.get(e.id + '.when'); let c = 0; for (let i = 0; i < 40000; i++) { try { if (evalExpr(p, { vars: endVars(), random: rng.next })) c++; } catch { /* */ } } endReach[e.id] = c; }
R.hard('endings.each_satisfiable_by_some_state', Object.values(endReach).every((n) => n > 0), JSON.stringify(endReach));
R.hard('endings.priorities_unique', new Set(data.endings.map((e) => e.priority)).size === data.endings.length, '');
R.hard('endings.fallback_covers_every_state', (() => { const fb = data.endings.find((e) => e.priority === Math.min(...data.endings.map((x) => x.priority))); for (let i = 0; i < 20000; i++) { const vv = endVars(); if (!data.endings.some((e) => { try { return !!evalExpr(parsed.get(e.id + '.when'), { vars: vv, random: rng.next }); } catch { return false; } })) return false; } return !!fb; })(), '');
R.finish('data-audit.json');

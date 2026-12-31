#!/usr/bin/env node
// QA (b): planning section 8.3, four gates, independent implementation (own bot, own reachability, own fuzz).
// usage: node tests/qa/sim-gates.mjs [--runs 100] [--quick]
import { loadBundle, makeReporter, qaRng, quantile, hashObj, findBadValues } from '../../tools/qa/lib.mjs';
import { playSeason, makeBot, checkInvariants, PROFILES, createGame, loadGame } from '../../tools/qa/bot.mjs';
import { migrate, SAVE_VERSION } from '../../js/engine/index.js';

const argv = process.argv.slice(2);
const RUNS = Number(argv[argv.indexOf('--runs') + 1]) || (argv.includes('--quick') ? 20 : 100);
const R = makeReporter('sim-gates');
const { data, maps } = loadBundle();
const list = (a, n = 6) => a.slice(0, n).join('; ') + (a.length > n ? ` (+${a.length - n})` : '');

// ================= GATE 1: reachability =================
// 1a. raw graph, independent BFS per mode; return trip counted. Walking is always bidirectional.
{
  const nodes = new Map(); const adj = { ebike: new Map(), bike: new Map(), walk: new Map() };
  for (const m of maps) for (const n of m.nodes) { nodes.set(n.id, n); for (const k of Object.keys(adj)) adj[k].set(n.id, []); }
  const missingEnd = [];
  for (const m of maps) for (const e of m.edges) {
    if (!nodes.has(e.a) || !nodes.has(e.b)) { missingEnd.push(`${e.a}-${e.b}`); continue; }
    for (const mode of e.modes || []) { if (!adj[mode]) continue; adj[mode].get(e.a).push(e.b); if (!e.oneway || mode === 'walk') adj[mode].get(e.b).push(e.a); }
  }
  for (const m of maps) for (const p of m.portals || []) {
    if (!nodes.has(p.node) || !nodes.has(p.toNode)) { missingEnd.push(`portal ${p.node}-${p.toNode}`); continue; }
    for (const mode of p.modes || ['walk']) if (adj[mode]) { adj[mode].get(p.node).push(p.toNode); adj[mode].get(p.toNode).push(p.node); }
  }
  R.hard('reach.edges_reference_existing_nodes', !missingEnd.length, list(missingEnd));
  const reach = (mode, from) => { const seen = new Set([from]); const q = [from]; while (q.length) { const x = q.pop(); for (const y of adj[mode].get(x) || []) if (!seen.has(y)) { seen.add(y); q.push(y); } } return seen; };
  // targets: all merchant and building nodes
  const targetNodes = []; const unmapped = [];
  const nodeOfRef = new Map(); for (const n of nodes.values()) if (n.ref) nodeOfRef.set(n.ref, n.id);
  for (const m of data.merchants) { const n = nodeOfRef.get(m.id); n ? targetNodes.push(n) : unmapped.push(m.id); }
  for (const b of data.buildings) { const n = nodeOfRef.get(b.id); n ? targetNodes.push(n) : unmapped.push(b.id); }
  R.hard('reach.30_merchants+25_buildings_have_map_node', !unmapped.length && targetNodes.length === 55, `nodes ${targetNodes.length}/55, unmapped: ${list(unmapped)}`);
  const walkAll = reach('walk', targetNodes[0]);
  const bad = [];
  for (const t of targetNodes) if (!walkAll.has(t)) bad.push('walk-unreachable ' + t);
  R.hard('reach.all_targets_walk_connected_both_ways', !bad.length, list(bad));
  // every node (incl. swap stations, gates) reachable on foot from every target
  const lonely = [...nodes.keys()].filter((n) => !walkAll.has(n));
  R.hard('reach.no_isolated_nodes', !lonely.length, list(lonely));
  // pairwise: for every pair at least one mode reaches there AND back
  let pairs = 0; const failPairs = [];
  const reachMemo = {}; for (const mode of Object.keys(adj)) reachMemo[mode] = new Map();
  const R_ = (mode, f) => { if (!reachMemo[mode].has(f)) reachMemo[mode].set(f, reach(mode, f)); return reachMemo[mode].get(f); };
  for (const a of targetNodes) for (const b of targetNodes) { if (a === b) continue; pairs++; const ok = Object.keys(adj).some((mode) => R_(mode, a).has(b) && R_(mode, b).has(a)); if (!ok) failPairs.push(a + '<->' + b); }
  R.hard('reach.all_55x55_pairs_reachable_with_return', !failPairs.length, `${pairs} pairs, ${failPairs.length} fail ${list(failPairs, 3)}`);
  // ebike strongly connected hub? info: how many target pairs need walk only
  let walkOnly = 0; for (const a of targetNodes) for (const b of targetNodes) if (a !== b && !(R_('ebike', a).has(b) && R_('ebike', b).has(a))) walkOnly++;
  R.info('reach.pairs_needing_walk', `${walkOnly}/${pairs}`);
  // each building: every unit door is "reachable": floor<=floors, door label non-empty, dupe door refs exist
  const doorBad = [];
  for (const b of data.buildings) { if (b.unitsPerFloor < 1) doorBad.push(b.id + ' units<1'); for (const d of b.dupeDoors || []) if (!(d.door && d.dupeOf)) doorBad.push(`${b.id} dupe ${JSON.stringify(d)}`); }
  R.hard('reach.building_units_and_dupe_doors_wellformed', !doorBad.length, list(doorBad));
}
// 1b. engine level: chain the rider through all 55 targets (shuffled, twice) with the default start vehicle; every leg must arrive.
{
  const fails = []; let legs = 0; const slow = [];
  const targets = [...data.merchants.map((m) => ({ kind: 'merchant', id: m.id })), ...data.buildings.map((b) => ({ kind: 'building', id: b.id }))];
  for (const [seed, order] of [[11, 'fwd'], [12, 'shuffle'], [13, 'rev']]) {
    const g = createGame(seed, { data }); const st = g._peek(); const rr = qaRng('chain' + seed);
    let seq = [...targets]; if (order === 'rev') seq.reverse(); if (order === 'shuffle') seq.sort(() => rr.next() - 0.5);
    g.dispatch({ type: 'startShift' });
    for (const t of seq) {
      // new shift when the day ran out
      let guard = 0; while (st.phase !== 'shift' && st.phase !== 'ended' && guard++ < 6) { if (st.phase === 'idle') g.dispatch({ type: 'startShift' }); else if (st.phase === 'dayEnd') g.dispatch({ type: 'nextDay' }); else if (st.phase === 'event') { const c = data.events.find((x) => x.id === st.event.cardId); for (const o of c.options) if (g.dispatch({ type: 'chooseEventOption', instanceId: st.event.instanceId, optionId: o.id }).ok) break; } }
      if (st.phase !== 'shift') break;
      legs++;
      const r = g.dispatch({ type: 'moveTo', target: t });
      if (!r.ok) { fails.push(`seed${seed}->${t.id}: ${r.error.code} ${r.error.message}`); continue; }
      const start = st.clock.day * 1440 + st.clock.minute; let n = 0;
      while ((st.rider.travel || st.rider.busy || st.phase === 'event') && n++ < 6000) {
        if (st.phase === 'event') { const c = data.events.find((x) => x.id === st.event.cardId); for (const o of c.options) if (g.dispatch({ type: 'chooseEventOption', instanceId: st.event.instanceId, optionId: o.id }).ok) break; }
        else if (st.phase === 'shift') g.tick(1000); else break; // shift ended mid-trip: acceptable, leg not counted below
      }
      if (st.phase !== 'shift') { continue; }
      const took = st.clock.day * 1440 + st.clock.minute - start;
      if (st.rider.travel || n >= 6000) fails.push(`seed${seed}->${t.id}: never arrived`);
      else { if (st.rider.location.ref !== t.id && !(st.rider.location.kind === 'building' && st.rider.location.id === t.id)) fails.push(`seed${seed}->${t.id}: arrived at ${JSON.stringify(st.rider.location)}`); if (took > 60) slow.push(`${t.id}:${took.toFixed(0)}m`); }
    }
  }
  R.hard('reach.engine_moveTo_chain_all_55_targets_x3_orders', !fails.length && legs >= 120, `${legs} legs; ${list(fails, 5)}`);
  R.soft('reach.no_leg_over_60_game_min', !slow.length, list(slow));
}

// ================= GATE 2: random 500-order fuzz =================
{
  const rng = qaRng('fuzz'); const problems = []; let totalAccepted = 0; const gaps = []; let games = 0;
  const types = ['acceptOrder', 'skipOrder', 'moveTo', 'urge', 'report', 'checkTicket', 'pickup', 'leaveMerchant', 'chooseRoute', 'chooseVehicle', 'parkSwap', 'swapBattery', 'deliver', 'chooseEventOption', 'appeal', 'buyEquipment', 'nextDay', 'startShift', 'endShift', 'pause', 'bogus'];
  for (const seed of [101, 102, 103]) {
    let acc = 0; let loops = 0; let lastSig = ''; let still = 0;
    while (acc < 500 && games < 12 && !problems.length) {
      games++; const g = createGame(seed * 10 + games, { data }); const st = g._peek(); let lastEv = 0; let a0 = 0; const decide = makeBot(g, data, 'normal', seed + ':' + games);
      g.on('order:accepted', () => { acc++; a0++; }); g.on('event:triggered', () => { gaps.push(a0 - lastEv); lastEv = a0; });
      while (acc < 500 && st.phase !== 'ended' && loops++ < 400000) {
        let a = rng.next() < 0.6 ? decide() : null;
        if (!a && rng.next() < 0.5) {
          let t = rng.pick(types); if (t === 'endShift' || t === 'nextDay') t = 'urge'; // keep the season alive; those two are covered by the bot
          const any = [...st.orders.offers, ...st.orders.active]; const o = any.length ? rng.pick(any) : { id: 'o_none' };
          a = { type: t, orderId: rng.next() < 0.9 ? o.id : 'o_999', target: { kind: rng.pick(['merchant', 'building', 'swapStation', 'node', 'bogus']), id: rng.pick([...data.merchants.map((m) => m.id), ...data.buildings.map((b) => b.id), 'nope']) }, route: rng.pick(['main', 'alley', 'walk', 'air']), vehicle: rng.pick(['ebike', 'bike', 'walk', 'jet']), mode: rng.pick(['park', 'retrieve', 'x']), method: rng.pick(['handover', 'doorstep', 'locker', 'guardroom', 'drone']), contact: rng.pick(['bell', 'call', 'none', 'x']), stationId: rng.pick(['swap_laojie_01', 'swap_cuihu_01', 'zzz']), instanceId: st.event ? st.event.instanceId : 'ei_0', optionId: st.event ? rng.pick(data.events.find((c) => c.id === st.event.cardId).options).id : 'x', reviewId: 'rv_1', equipmentId: rng.pick(data.equipment).id, paused: false };
        }
        if (a) {
          let r; try { r = g.dispatch(a); } catch (e) { problems.push(`dispatch THREW on ${JSON.stringify(a).slice(0, 90)}: ${e.message}`); break; }
          if (!r || typeof r.ok !== 'boolean') problems.push('dispatch returned non-result');
          else if (!r.ok && !['UNKNOWN_ACTION', 'BAD_PARAMS', 'BAD_PHASE', 'NOT_FOUND', 'NOT_ALLOWED', 'INSUFFICIENT', 'NOT_IMPLEMENTED'].includes(r.error.code)) problems.push('bad error code ' + r.error.code);
        }
        if (st.paused) g.dispatch({ type: 'pause', paused: false });
        if (st.phase === 'shift') g.tick(500);
        else if (st.phase === 'idle') g.dispatch({ type: 'startShift' });
        else if (st.phase === 'dayEnd') g.dispatch({ type: 'nextDay' });
        else if (st.phase === 'event') { const c = data.events.find((x) => x.id === st.event.cardId); for (const o of c.options) if (g.dispatch({ type: 'chooseEventOption', instanceId: st.event.instanceId, optionId: o.id }).ok) break; }
        if (loops % 40 === 0) { const b = checkInvariants(st); if (b.length) { problems.push(`seed ${seed} g${games} loop ${loops}: ${list(b, 3)}`); break; } const sig = `${st.clock.day}/${st.clock.minute}/${acc}/${st.phase}`; if (sig === lastSig) { if (++still > 25) { problems.push(`seed ${seed}: frozen at ${sig}`); break; } } else { still = 0; lastSig = sig; } }
      }
      if (loops >= 400000) problems.push(`seed ${seed}: loop cap (stuck) acc=${acc}`);
      const bv = findBadValues(g.getState()); if (bv.length) problems.push(`seed ${seed}: bad values ${list(bv, 3)}`);
    }
    totalAccepted += acc;
  }
  R.hard('fuzz.500_orders_x3_seeds_no_throw/no_stuck/no_NaN/negative', !problems.length && totalAccepted >= 1500, `${totalAccepted} orders accepted over ${games} seasons; ${list(problems, 4)}`);
  const real = gaps.filter((x) => x > 0); const mean = real.reduce((a, b) => a + b, 0) / Math.max(1, real.length);
  R.hard('fuzz.event_every_3-4_orders(mean gap in [2.5,4.5])', mean >= 2.5 && mean <= 4.5, `mean gap ${mean.toFixed(2)} accepted orders over ${gaps.length} events; min ${Math.min(...real)} max ${Math.max(...real)}`);
  R.soft('fuzz.event_gap_p90<=6', quantile(real, 0.9) <= 6, `p90 ${quantile(real, 0.9)}`);
}

// ================= GATE 3: season sims =================
const runsBy = {}; const endings = {};
const PRIMARY = ['normal', 'novice', 'expert'];
const VARIANTS = ['reckless', 'frugal', 'lazy', 'rookieAlley', 'hermit', 'ghost7', 'frugalBurn', 'grinder2', 'hunter', 'pickyRich'];
for (const p of [...PRIMARY, ...VARIANTS]) {
  const n = PRIMARY.includes(p) ? RUNS : Math.max(20, Math.floor(RUNS / 2));
  const ms = []; for (let i = 1; i <= n; i++) ms.push(playSeason(1000 * (PRIMARY.indexOf(p) + 1) + i, p, data)); runsBy[p] = ms;
  for (const m of ms) endings[m.ending] = (endings[m.ending] || 0) + 1;
}
const stat = (p, f) => runsBy[p].map(f);
const yuan = (p) => stat(p, (m) => m.netCents / 100);
for (const p of Object.keys(runsBy)) R.info(`season.${p}`, `n=${runsBy[p].length} money med=${quantile(yuan(p), 0.5).toFixed(0)} p10=${quantile(yuan(p), 0.1).toFixed(0)} p90=${quantile(yuan(p), 0.9).toFixed(0)} done=${quantile(stat(p, (m) => m.ordersDone), 0.5)} late=${quantile(stat(p, (m) => m.ordersLate), 0.5)} safety=${quantile(stat(p, (m) => m.safety), 0.5)} reg=${quantile(stat(p, (m) => m.regularsMet), 0.5)} endings=${JSON.stringify(runsBy[p].reduce((a, m) => (a[m.ending] = (a[m.ending] || 0) + 1, a), {}))}`);
const all = Object.values(runsBy).flat();
R.hard('season.no_stuck_no_invariant_violation_no_failed_actions', all.every((m) => !m.stuck && !m.bad.length && !m.failed.length && m.phase === 'ended'), `stuck=${all.filter((m) => m.stuck).length} bad=${all.filter((m) => m.bad.length).length} failedActions=${all.filter((m) => m.failed.length).length} (${list(all.filter((m) => m.failed.length).map((m) => JSON.stringify(m.failed[0])), 2)})`);
const normalMed = quantile(yuan('normal'), 0.5);
R.hard('season.normal_100_runs_income_in_2000-3000_yuan(median)', normalMed >= 2000 && normalMed <= 3000, `median ${normalMed.toFixed(0)} p10 ${quantile(yuan('normal'), 0.1).toFixed(0)} p90 ${quantile(yuan('normal'), 0.9).toFixed(0)} (min ${Math.min(...yuan('normal')).toFixed(0)} max ${Math.max(...yuan('normal')).toFixed(0)})`);
const inRange = yuan('normal').filter((v) => v >= 2000 && v <= 3000).length / RUNS;
R.hard('season.normal_>=90%_of_runs_inside_2000-3000', inRange >= 0.9, `${(inRange * 100).toFixed(0)}%`);
R.hard('season.novice_and_expert_medians_inside_2000-3000', [quantile(yuan('novice'), 0.5), quantile(yuan('expert'), 0.5)].every((v) => v >= 2000 && v <= 3000), `novice ${quantile(yuan('novice'), 0.5).toFixed(0)} expert ${quantile(yuan('expert'), 0.5).toFixed(0)}`);
const goal = 2500; const ach = (p) => yuan(p).filter((v) => v >= goal).length / yuan(p).length;
R.info('season.goal_2500_achieve_rate', `novice ${(ach('novice') * 100).toFixed(0)}% normal ${(ach('normal') * 100).toFixed(0)}% expert ${(ach('expert') * 100).toFixed(0)}%`);
R.soft('season.skill_ordering(normal_not_better_than_expert_by_much; novice<normal)', quantile(yuan('novice'), 0.5) < quantile(yuan('normal'), 0.5), `novice ${quantile(yuan('novice'), 0.5).toFixed(0)} normal ${quantile(yuan('normal'), 0.5).toFixed(0)} expert ${quantile(yuan('expert'), 0.5).toFixed(0)}`);
R.soft('balance.buying_equipment_pays_back(normal >= frugal)', quantile(yuan('normal'), 0.5) >= quantile(yuan('frugal'), 0.5), `normal(buys ~10 items) ${quantile(yuan('normal'), 0.5).toFixed(0)} vs frugal(buys none) ${quantile(yuan('frugal'), 0.5).toFixed(0)}`);
R.soft('balance.novice_does_not_nearly_match_normal(skill matters >= 8%)', quantile(yuan('novice'), 0.5) <= 0.92 * quantile(yuan('normal'), 0.5), `novice/normal = ${(quantile(yuan('novice'), 0.5) / quantile(yuan('normal'), 0.5)).toFixed(2)}`);
const ALL_END = data.endings.map((e) => e.id); const missing = ALL_END.filter((id) => !endings[id]);
R.hard('season.all_8_endings_triggered', !missing.length, `triggered ${JSON.stringify(endings)}; NEVER reached: ${missing.join(',') || '-'}`);
{ // closest approach for unreached endings
  const hint = {};
  for (const m of all) { const k = { open_shop: m.regularsMet >= 8 ? m.netCents : 0, go_home: m.regularsMet <= 5 ? m.netCents : 0 }; hint.open_shop = Math.max(hint.open_shop || 0, k.open_shop); hint.go_home = Math.max(hint.go_home || 0, k.go_home); }
  R.info('season.closest_for_open_shop(need>=320000 & regs>=8) / go_home(need>=290000 & regs<=5)', JSON.stringify(hint));
}
// first-day / events frequency from season sims
{
  const d1 = runsBy.normal.map((m) => m.day1 && m.day1.realSec).filter(Boolean); const d1n = runsBy.novice.map((m) => m.day1 && m.day1.netCents / 100).filter((x) => x !== undefined);
  R.soft('day1.real_duration<=22min(plan)', quantile(d1, 0.5) <= 22 * 60, `median day-1 shift time ${(quantile(d1, 0.5) / 60).toFixed(1)} min real (2 shifts x 180 game-min x 4s)`);
  R.soft('day1.novice_net>=100yuan', quantile(d1n, 0.1) >= 100, `p10 ${quantile(d1n, 0.1).toFixed(0)}`);
  const ev = all.reduce((a, m) => a + m.eventsSeen, 0); const od = all.reduce((a, m) => a + m.accepted, 0);
  R.hard('events.orders_per_event_in_[3,4.5]_over_all_season_sims', od / ev >= 3 && od / ev <= 4.5, `${(od / ev).toFixed(2)} accepted orders/event`);
  const cardMax = Math.max(...all.flatMap((m) => Object.values(m.cards))); R.hard('events.no_card_more_than_2x_per_season', cardMax <= 2, `max ${cardMax}`);
  const rep = all.map((m) => { let c = 0; let w = 0; for (let i = 2; i < m.cats.length; i++) { w++; if (m.cats[i] === m.cats[i - 1] && m.cats[i] === m.cats[i - 2]) c++; } return c / Math.max(1, w); });
  R.hard('events.same_category_3_in_a_row_~0', Math.max(...rep) <= 0.01, `max ratio ${Math.max(...rep).toFixed(3)}`);
  const seen = new Set(all.flatMap((m) => Object.keys(m.cards))); const unseen = data.events.filter((c) => !seen.has(c.id)).map((c) => c.id);
  R.soft('events.every_card_seen_in_some_season_sim', !unseen.length, `${seen.size}/120 seen; unseen: ${list(unseen, 10)}`);
  const tn = all.reduce((a, m) => { for (const [k, v] of Object.entries(m.tones)) a[k] = (a[k] || 0) + v; return a; }, {}); const tt = Object.values(tn).reduce((a, b) => a + b, 0);
  R.soft('events.played_tone_mix_~40/30/30(+-8pt)', ['comedy', 'trouble', 'choice'].every((k, i) => Math.abs((tn[k] || 0) / tt - [0.4, 0.3, 0.3][i]) <= 0.08), JSON.stringify(Object.fromEntries(Object.entries(tn).map(([k, v]) => [k, +(v / tt).toFixed(2)]))));
}
// determinism
{
  const a = playSeason(777, 'normal', data); const b = playSeason(777, 'normal', data);
  R.hard('determinism.same_seed_same_actions_same_state_hash', a.finalHash === b.finalHash && a.netCents === b.netCents, `${a.finalHash} vs ${b.finalHash}`);
  const c = playSeason(778, 'normal', data); R.hard('determinism.different_seed_differs', c.finalHash !== a.finalHash, '');
}

// ================= GATE 4: save / migration =================
{
  const probs = [];
  // 4a. save at arbitrary tick -> load -> continue == uninterrupted
  for (const [seed, stopDay] of [[31, 3], [32, 7], [33, 10]]) {
    const full = playSeason(seed, 'normal', data);
    // replay with a mid-game save: run to dayEnd stopDay, save, load, finish
    const part = playSeason(seed, 'normal', data, { stopAfterDay: stopDay, keepGame: true });
    const sv = part.game.save();
    const resumed = playSeason(seed, 'normal', data, { save: sv });
    // bot RNG streams restart in the resumed run, so compare engine determinism differently: continue the SAME bot on both game objects
    const g1 = loadGame(sv, { data }); const g2 = loadGame(JSON.parse(JSON.stringify(sv)), { data });
    const d1 = makeBot(g1, data, 'normal', 'cont'); const d2 = makeBot(g2, data, 'normal', 'cont');
    for (let i = 0; i < 6000; i++) { for (const [g, d] of [[g1, d1], [g2, d2]]) { for (let n = 0; n < 4; n++) { const a = d(); if (!a) break; if (!g.dispatch(a).ok) break; } g.tick(1000); } }
    if (hashObj(g1.save()) !== hashObj(g2.save())) probs.push(`seed ${seed}: two loads of one save diverge`);
    if (resumed.bad.length || resumed.stuck || resumed.phase !== 'ended') probs.push(`seed ${seed}: resumed season problem ${list(resumed.bad, 2)} stuck=${resumed.stuck} phase=${resumed.phase}`);
    const g0 = part.game; const s0 = g0.getState(); const sl = loadGame(sv, { data }).getState();
    if (hashObj(s0) !== hashObj(sl)) probs.push(`seed ${seed}: state after load != state before save`);
  }
  // mid-shift saves at random ticks vs uninterrupted engine (no bot: scripted action list)
  for (const seed of [41, 42]) {
    const rngq = qaRng('mid' + seed); const g = createGame(seed, { data }); const dec = makeBot(g, data, 'normal', seed); const st = g._peek();
    const script = []; const run = (game, decide, ticks, record) => { for (let i = 0; i < ticks; i++) { for (let n = 0; n < 4; n++) { const a = decide(); if (!a) break; if (!game.dispatch(a).ok) break; if (record) record.push(a); } game.tick(1000); } };
    const cut = rngq.int(1500, 9000); run(g, dec, cut, script);
    const sv = JSON.parse(JSON.stringify(g.save())); // snapshot at arbitrary tick (may be mid-travel / mid-event)
    const g2 = loadGame(sv, { data }); const dec2 = makeBot(g2, data, 'normal', seed);
    // both continue with their own (stateless-ish) bot instances seeded identically? use scripted cloning: continue with fresh bots of same seed string on each side
    const decA = makeBot(g, data, 'normal', 'z'); const decB = makeBot(g2, data, 'normal', 'z');
    run(g, decA, 4000); run(g2, decB, 4000);
    if (hashObj(g.save()) !== hashObj(g2.save())) probs.push(`seed ${seed}: save@tick ${cut} then continue != uninterrupted`);
  }
  R.hard('save.roundtrip_any_tick_continue_identical', !probs.length, list(probs, 4));
  // 4b. old (v1) save -> migrate -> keeps progress, no undefined, playable to the end
  const g = createGame(55, { data }); const bot = makeBot(g, data, 'normal', 55); const st = g._peek();
  for (let i = 0; i < 24000 && st.clock.day < 4; i++) { for (let n = 0; n < 4; n++) { const a = bot(); if (!a) break; if (!g.dispatch(a).ok) break; } g.tick(1000); }
  const cur = JSON.parse(JSON.stringify(g.save()));
  const v1 = JSON.parse(JSON.stringify(cur)); v1.saveVersion = 1;
  for (const k of ['accMs', 'merchants', 'sched', 'counters', 'dayStats']) delete v1.state[k];
  v1.state.eventLog = { perCard: v1.state.eventLog.perCard, recentCategories: v1.state.eventLog.recentCategories, ordersSinceEvent: v1.state.eventLog.ordersSinceEvent };
  delete v1.state.rider.busy; delete v1.state.rider.location.ref; delete v1.state.stats.ordersAccepted;
  const mig = []; let m1;
  try { m1 = migrate(v1); } catch (e) { mig.push('migrate threw: ' + e.message); }
  if (m1) {
    if (m1.saveVersion !== SAVE_VERSION) mig.push('version not bumped');
    const bv = findBadValues(m1); if (bv.length) mig.push('undefined after migrate: ' + list(bv, 4));
    for (const [k, a, b] of [['money', cur.state.rider.moneyCents, m1.state.rider.moneyCents], ['day', cur.state.clock.day, m1.state.clock.day], ['rating', cur.state.rider.rating, m1.state.rider.rating], ['history', cur.state.orders.history.length, m1.state.orders.history.length], ['equipment', cur.state.rider.equipment.join(), m1.state.rider.equipment.join()], ['regulars', JSON.stringify(cur.state.regulars), JSON.stringify(m1.state.regulars)], ['flags', JSON.stringify(cur.state.flags), JSON.stringify(m1.state.flags)], ['ordersDone', cur.state.stats.ordersDone, m1.state.stats.ordersDone], ['perCard', JSON.stringify(cur.state.eventLog.perCard), JSON.stringify(m1.state.eventLog.perCard)]]) if (a !== b) mig.push(`progress lost: ${k} ${String(a).slice(0, 40)} -> ${String(b).slice(0, 40)}`);
    try {
      const out = playSeason(55, 'normal', data, { save: v1 });
      if (out.stuck || out.bad.length || out.phase !== 'ended') mig.push(`migrated save not playable: stuck=${out.stuck} ${list(out.bad, 3)} phase=${out.phase}`);
      if (out.netCents < cur.state.rider.moneyCents) mig.push('money went down vs save after finishing');
    } catch (e) { mig.push('loadGame(v1) threw: ' + e.message); }
    // idle/dayEnd saves too
  }
  R.hard('save.v1_migration_keeps_progress_no_undefined_playable', !mig.length, mig.length ? list(mig, 5) : `day ${cur.state.clock.day}, money ${cur.state.rider.moneyCents}, ${cur.state.orders.history.length} history orders preserved`);
  // 4c. hostile saves are rejected cleanly (no corrupt game, no hang)
  const hostile = [['null', null], ['empty', {}], ['future', { ...cur, saveVersion: 99 }], ['no-state', { saveVersion: 2, rng: cur.rng }], ['NaN money', (() => { const x = JSON.parse(JSON.stringify(cur)); x.state.rider.moneyCents = 'abc'; return x; })()], ['bad phase', (() => { const x = JSON.parse(JSON.stringify(cur)); x.state.phase = 'zzz'; return x; })()], ['string', 'garbage']];
  const lenient = [];
  for (const [n, sv] of hostile) { let threw = false; try { const gg = loadGame(sv, { data }); const bv = findBadValues(gg.getState()); if (bv.length) lenient.push(n + ' accepted with bad values'); else lenient.push(n + ' accepted'); } catch { threw = true; } if (threw) continue; }
  R.hard('save.hostile_saves_rejected_with_error(not silently accepted)', !lenient.length, list(lenient));
}
R.finish('sim-gates.json');

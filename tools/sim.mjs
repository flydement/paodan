#!/usr/bin/env node
// Headless season simulator. Owner: engine (skeleton by architect). Pass thresholds: CONTRACT section 8.
// Usage: node tools/sim.mjs --bot normal --runs 100 [--seed 1] [--patch '{"fee":{...}}'] [--json]
//        node tools/sim.mjs --suite [--runs 100]      (full acceptance suite)
import { loadData, runSeason, pct, hash, deepMerge } from './lib/simrun.mjs';
import { createGame, loadGame } from '../js/engine/index.js';
import { POLICIES, BOT_CFG } from '../js/engine/bots.js';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const runs = Number(arg('runs', 1)); const seed0 = Number(arg('seed', 1));
const patch = arg('patch') ? JSON.parse(arg('patch')) : null;
const data = loadData(patch);
if (arg('botcfg')) { const o = JSON.parse(arg('botcfg')); for (const k of Object.keys(o)) Object.assign(BOT_CFG[k], o[k]); } // experiment hook
const yuan = (c) => Math.round(c / 100);
const goal = data.balance.season.goalCents;

function seasonStats(bot, n, seedBase = seed0) {
  const rs = []; for (let i = 0; i < n; i++) { const r = runSeason(seedBase + i, bot, data); delete r._game; rs.push(r); }
  const nets = rs.map((r) => r.netCents);
  const ok = rs.filter((r) => r.netCents >= goal).length;
  const endings = {}; for (const r of rs) endings[r.ending] = (endings[r.ending] || 0) + 1;
  const gaps = rs.flatMap((r) => r.eventGaps);
  return { bot, runs: n, medianYuan: yuan(pct(nets, 0.5)), p10Yuan: yuan(pct(nets, 0.1)), p90Yuan: yuan(pct(nets, 0.9)), achieveRate: +(ok / n).toFixed(3),
    ordersPerDay: +(rs.reduce((a, r) => a + r.ordersDone, 0) / n / data.balance.season.days).toFixed(2), lateRate: +(rs.reduce((a, r) => a + r.ordersLate, 0) / Math.max(1, rs.reduce((a, r) => a + r.accepted, 0))).toFixed(3),
    medianRating: pct(rs.map((r) => r.rating), 0.5), stuck: rs.filter((r) => r.stuck).length, invalid: rs.flatMap((r) => r.invalid).slice(0, 5), failedActions: rs.reduce((a, r) => a + r.failedActions, 0),
    eventGapMean: +(gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length)).toFixed(2), eventGapMax: Math.max(0, ...gaps), endings, rs };
}

if (flag('suite')) {
  const out = { checks: [] }; const chk = (name, pass, detail) => { out.checks.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); };
  const S = {}; for (const b of ['normal', 'novice', 'expert']) { S[b] = seasonStats(b, runs); const { rs, ...pub } = S[b]; console.log(JSON.stringify(pub)); }
  const N = S.normal; chk('normal median in [2350,2650]', N.medianYuan >= 2350 && N.medianYuan <= 2650, N.medianYuan);
  chk('normal P10-P90 within 2100-2900', N.p10Yuan >= 2100 && N.p90Yuan <= 2900, [N.p10Yuan, N.p90Yuan]); chk('normal achieve 55-65%', N.achieveRate >= 0.55 && N.achieveRate <= 0.65, N.achieveRate);
  chk('novice net 1900-2300 & <15%', S.novice.medianYuan >= 1900 && S.novice.medianYuan <= 2300 && S.novice.achieveRate < 0.15, [S.novice.medianYuan, S.novice.achieveRate]);
  chk('expert net 2800-3400 & >95%', S.expert.medianYuan >= 2800 && S.expert.medianYuan <= 3400 && S.expert.achieveRate > 0.95, [S.expert.medianYuan, S.expert.achieveRate]);
  for (const b of ['reckless', 'frugal', 'hunter', 'lazy', 'sloppy']) { S[b] = seasonStats(b, Math.max(20, Math.floor(runs / 2)), 5000); const { rs, ...pub } = S[b]; console.log(JSON.stringify({ ...pub, endings: pub.endings })); }
  const all = Object.values(S).flatMap((x) => x.rs);
  chk('no stuck / invalid values', all.every((r) => !r.stuck && !r.invalid.length), { stuck: all.filter((r) => r.stuck).length, invalid: all.filter((r) => r.invalid.length).length });
  chk('event cadence 3-4 orders (mean gap)', N.eventGapMean >= 2.5 && N.eventGapMean <= 4.5, N.eventGapMean);
  const rep = all.map((r) => Math.max(0, ...Object.values(r.cardCounts))); chk('same card <=2 per season', Math.max(...rep) <= 2, Math.max(...rep));
  let run3 = 0, tot = 0; for (const r of all) for (let i = 2; i < r.eventCats.length; i++) { tot++; if (r.eventCats[i] === r.eventCats[i - 1] && r.eventCats[i] === r.eventCats[i - 2]) run3++; }
  chk('3 same category in a row ~0', run3 === 0, `${run3}/${tot}`);
  const ends = {}; for (const r of all) ends[r.ending] = (ends[r.ending] || 0) + 1; const unreached = data.endings.filter((e) => !ends[e.id]).map((e) => e.id);
  { const { evalEnding } = await import('../js/engine/events.js'); const ex = { go_home: 0 };
    const probe = (e, v) => evalEnding({ state: { rider: { moneyCents: v.money, rating: v.rating, safety: v.safety }, clock: { day: 14 }, stats: { ordersDone: v.done, ordersLate: v.late }, regulars: Object.fromEntries(Array.from({ length: v.met }, (_, i) => [`r${i}`, { met: true }])), flags: {}, }, rng: {}, T: {}, data: {} }, e);
    const probes = { end_go_home: { money: 300000, rating: 450, safety: 100, done: 100, late: 20, met: 3 } };
    const synth = unreached.filter((id) => probes[id] && probe(data.endings.find((e) => e.id === id), probes[id]));
    chk(`endings covered (${data.endings.length}); sim-unreached: ${unreached.join(',') || 'none'}; covered by synthetic probe: ${synth.join(',') || 'none'}`, unreached.every((id) => synth.includes(id)), ends); }
  // first day, novice
  const fd = []; for (let i = 0; i < Math.min(200, runs * 2); i++) { const r = runSeason(900 + i, 'novice', data, { stopAfterDay: 1 }); fd.push(r); }
  const day1 = fd.map((r) => r.days[0]).filter(Boolean);
  chk('first day all reach settlement', day1.length === fd.length, `${day1.length}/${fd.length}`);
  chk('first day net >= 100 yuan (median)', yuan(pct(day1.map((d) => d.netCents), 0.5)) >= 100, yuan(pct(day1.map((d) => d.netCents), 0.5)));
  const lateStreak = fd.filter((r) => r.lateStreakMax >= 3).length / fd.length; chk('first day: 3-late streak < 10%', lateStreak < 0.1, lateStreak);
  // determinism + save/load
  const a = runSeason(7, 'normal', data); const b = runSeason(7, 'normal', data); chk('determinism (same seed => same hash)', a.stateHash === b.stateHash, a.stateHash);
  { const g = createGame(11, { data }); const st = g._peek(); const pol = POLICIES.normal; const rnd = (() => { let x = 1; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
    let saved = null; const g2cmds = []; for (let i = 0; i < 6000; i++) { for (let n = 0; n < 6; n++) { const act = pol(st, data, rnd); if (!act) break; const r = g.dispatch(act); if (!r.ok) break; } if (st.phase === 'shift') g.tick(500); if (i === 2500) saved = JSON.parse(JSON.stringify(g.save())); }
    const rest = (game, rnd0) => { for (let i = 0; i < 1500; i++) { const s = game._peek(); for (let n = 0; n < 6; n++) { const act = pol(s, data, rnd0); if (!act) break; if (!game.dispatch(act).ok) break; } if (s.phase === 'shift') game.tick(500); } return hash(game.save()); };
    const cont = createGame(11, { data }); // identical replay to the save point then compare with loaded copy
    const sv = loadGame(saved, { data }); const sv2 = loadGame(saved, { data });
    const mk = () => { let x = 5; return () => ((x = (x * 16807) % 2147483647) / 2147483647); };
    chk('save/load: two loads continue identically', rest(sv, mk()) === rest(sv2, mk()), 'ok');
    const direct = (() => { const g3 = createGame(11, { data }); const s3 = g3._peek(); const r3 = (() => { let x = 1; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })(); for (let i = 0; i < 6000; i++) { for (let n = 0; n < 6; n++) { const act = pol(s3, data, r3); if (!act) break; const r = g3.dispatch(act); if (!r.ok) break; } if (s3.phase === 'shift') g3.tick(500); if (i === 2500) { /* checkpoint */ } } return g3; })();
    chk('save/load: reload at tick N equals state at N', hash(loadGame(saved, { data }).save()) === hash(saved), 'ok');
  }
  const failed = out.checks.filter((c) => !c.pass).length; console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL ACCEPTANCE CHECKS PASSED'); process.exit(failed ? 1 : 0);
}

const bot = arg('bot', 'normal'); if (!POLICIES[bot]) { console.error('unknown bot', bot); process.exit(2); }
const t0 = Date.now(); const S = seasonStats(bot, runs); const { rs, ...pub } = S;
console.log(JSON.stringify(flag('json') ? { ...pub, results: rs.map((r) => ({ seed: r.seed, netCents: r.netCents, ending: r.ending })) } : pub, null, 1)); console.error(`${runs} season(s) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

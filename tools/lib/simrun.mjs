// Simulation core shared by tools/sim.mjs and tests. Owner: engine (tools dir; QA may extend).
import { createGame, loadGame } from '../../js/engine/index.js';
import { POLICIES } from '../../js/engine/bots.js';
import { createRng } from '../../js/engine/rng.js';
import { loadAllNode } from './load-data.mjs';

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
export const deepMerge = (a, b) => { const o = { ...a }; for (const k of Object.keys(b)) o[k] = isObj(b[k]) && isObj(a[k]) ? deepMerge(a[k], b[k]) : b[k]; return o; };
export function loadData(patch) {
  const { bundle, maps } = loadAllNode();
  const balance = patch ? deepMerge(bundle.balance, patch) : bundle.balance;
  return { ...bundle, balance, maps };
}
export const hash = (o) => { const s = JSON.stringify(o); let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); };

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
export function invariants(s) {
  const bad = [];
  const r = s.rider;
  for (const [k, v] of [['money', r.moneyCents], ['rating', r.rating], ['battery', r.battery], ['stamina', r.stamina], ['safety', r.safety], ['minute', s.clock.minute]]) if (!finite(v)) bad.push(`${k} not finite`);
  if (r.battery < 0 || r.battery > 100) bad.push('battery range'); if (r.stamina < 0 || r.stamina > 100) bad.push('stamina range');
  if (r.rating < 400 || r.rating > 500) bad.push('rating range'); if (s.clock.minute < 0) bad.push('minute<0');
  if (s.orders.active.length > 4) bad.push("active>4");
  for (const o of [...s.orders.offers, ...s.orders.active]) for (const k of ['feeCents', 'tipCents', 'estMin']) if (!finite(o[k]) || o[k] < 0) bad.push(`order.${k}`);
  for (const o of s.orders.active) if (!finite(o.deadlineMin) || !(o.readyMin === null || finite(o.readyMin))) bad.push('order time');
  return bad;
}

/** Play one full season (or until `stopAfterDay`). Returns metrics. */
export function runSeason(seed, bot, data, opts = {}) {
  const game = opts.save ? loadGame(opts.save, { data }) : createGame(seed, { data });
  const st = game._peek(); const policy = POLICIES[bot]; const rnd = createRng(`bot:${seed}:${bot}`).next;
  const decideTicks = opts.decideTicks ?? 5; const stopAfterDay = opts.stopAfterDay ?? 99;
  const m = { seed, bot, stuck: false, invalid: [], failedActions: 0, eventGaps: [], eventTones: { comedy: 0, trouble: 0, choice: 0 }, maxIdleSec: 0, lateStreakMax: 0, firstDay: null, eventCats: [], cardCounts: {} };
  let lastEventAcc = 0; let idleTicks = 0; let lateStreak = 0; let firstEventAtSec = null;
  game.on('event:triggered', (p) => { m.eventGaps.push(st.stats.ordersAccepted - lastEventAcc); lastEventAcc = st.stats.ordersAccepted; const c = data.events.find((x) => x.id === p.cardId); m.eventTones[c.tone]++; m.eventCats.push(c.category); m.cardCounts[c.id] = (m.cardCounts[c.id] || 0) + 1; if (firstEventAtSec === null && st.clock.day === 1) firstEventAtSec = st.clock.shiftTicks / 10 + (st.clock.shift === 'dinner' ? 720 : 0); });
  game.on('order:delivered', (p) => { const o = st.orders.history[st.orders.history.length - 1]; lateStreak = o && o.status === 'late' ? lateStreak + 1 : 0; m.lateStreakMax = Math.max(m.lateStreakMax, lateStreak); idleTicks = 0; });
  game.on('order:accepted', () => { idleTicks = 0; });
  let iter = 0; let day1Ticks = 0; let day1Done = false; let sawEndings = null;
  const MAX = 400000;
  while (st.phase !== 'ended' && st.clock.day <= stopAfterDay) {
    if (++iter > MAX) { m.stuck = true; break; }
    if (st.phase === 'dayEnd' && st.clock.day >= stopAfterDay) break;
    for (let n = 0; n < 8; n++) {
      const a = policy(st, data, rnd); if (!a) break;
      const r = game.dispatch(a); if (!r.ok) { m.failedActions++; if (m.failedActions < 5) m.firstFail = m.firstFail || { a, e: r.error }; break; }
    }
    if (st.phase === 'shift') {
      game.tick(100 * decideTicks);
      if (st.clock.day === 1) day1Ticks += decideTicks;
      idleTicks += decideTicks; m.maxIdleSec = Math.max(m.maxIdleSec, 0); // idle (no-order) tracked below
    }
    if (iter % 20 === 0) { const bad = invariants(st); if (bad.length) { m.invalid.push(...bad); if (m.invalid.length > 20) break; } }
    if (!day1Done && st.clock.day === 2) { day1Done = true; m.firstDay = { realMin: day1Ticks / 600, net: st.stats.daily[0] ? st.stats.daily[0].netCents : 0, firstEventAtSec }; }
  }
  const bad = invariants(st); m.invalid.push(...bad);
  m.netCents = st.rider.moneyCents; m.ending = st.ending; m.days = st.stats.daily; m.ordersDone = st.stats.ordersDone; m.ordersLate = st.stats.ordersLate;
  m.accepted = st.stats.ordersAccepted; m.rating = st.rider.rating; m.safety = st.rider.safety; m.tipsCents = st.stats.tipsCents; m.equipment = st.rider.equipment.slice();
  m.stateHash = hash(game.save()); m.ticks = st.clock.tickCount; m.eventsSeen = st.stats.eventsSeen;
  m.regularsMet = Object.values(st.regulars).filter((x) => x.met).length;
  m.phase = st.phase; m._game = game;
  return m;
}
export const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };

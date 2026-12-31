// QA independent strategy bot. Uses ONLY game.dispatch / game.on / game.getState (+ read-only _peek for speed, see PEEK).
// Deliberately not derived from js/engine/bots.js: simpler greedy logic, own parameters.
import { createGame, loadGame } from '../../js/engine/index.js';
import { qaRng, hashObj, findBadValues } from './lib.mjs';

/** Skill profiles. */
export const PROFILES = {
  novice:  { pick: 'random', maxActive: 1, check: false, urge: false, swapAt: 8, buy: false, think: 0.75, alley: 0, routeWalk: false },
  normal:  { pick: 'rate', maxActive: 1, check: true, urge: true, swapAt: 25, buy: true, think: 0.15, alley: 0, budget: 40000 },
  expert:  { pick: 'rate', maxActive: 2, check: true, urge: true, swapAt: 25, buy: true, think: 0, alley: 0, budget: 42000 },
  reckless: { pick: 'rate', maxActive: 1, check: false, urge: false, swapAt: 12, buy: false, think: 0.1, alley: 1 },
  lazy:    { pick: 'random', maxActive: 1, check: false, urge: false, swapAt: 8, buy: false, think: 0.97, alley: 0 },
  frugal:  { pick: 'rate', maxActive: 1, check: true, urge: true, swapAt: 25, buy: false, think: 0.15, alley: 0 },
  hermit:  { pick: 'rate', maxActive: 2, check: true, urge: true, swapAt: 25, buy: true, think: 0, avoidRegulars: true, budget: 42000 },
  ghost:   { pick: 'rate', maxActive: 2, check: true, urge: true, swapAt: 25, buy: false, think: 0, avoidRegulars: true },
  grinder: { pick: 'rate', maxActive: 3, check: true, urge: true, swapAt: 25, buy: false, think: 0 },
  grinder2: { pick: 'rate', maxActive: 2, check: true, urge: true, swapAt: 25, buy: false, think: 0 },
  rookieAlley: { pick: 'random', maxActive: 1, check: false, urge: false, swapAt: 8, buy: false, think: 0.75, alley: 1 },
  ghost7:  { pick: 'rate', maxActive: 1, check: true, urge: true, swapAt: 25, buy: false, think: 0.15, avoidRegulars: true, avoidN: 7 },
  ghost8:  { pick: 'rate', maxActive: 1, check: true, urge: true, swapAt: 25, buy: false, think: 0.15, avoidRegulars: true, avoidN: 9 },
  pickyRich: { pick: 'rate', maxActive: 1, check: true, urge: true, swapAt: 25, buy: false, think: 0.15, minFee: 1500 },
  pickyHome: { pick: 'rate', maxActive: 1, check: true, urge: true, swapAt: 25, buy: false, think: 0.15, avoidRegulars: true, avoidN: 7, minFee: 1500 },
  frugalBurn: { pick: 'rate', maxActive: 1, check: true, urge: true, swapAt: 25, buy: false, think: 0.15, burnLates: 11 },
  ghost7Burn: { pick: 'rate', maxActive: 1, check: true, urge: true, swapAt: 25, buy: false, think: 0.15, avoidRegulars: true, avoidN: 7, burnLates: 11 },
  hunter:  { pick: 'rate', maxActive: 2, check: true, urge: true, swapAt: 25, buy: true, think: 0, seekRegulars: true, budget: 42000 },
};
const PEEK = true; // shortcut: read live state through _peek() for speed (never mutated); use getState() when false.

export function makeBot(game, data, profile, seed) {
  const P = typeof profile === 'string' ? PROFILES[profile] : profile;
  const rnd = qaRng('bot:' + seed + ':' + (typeof profile === 'string' ? profile : 'x'));
  const bById = new Map(data.buildings.map((b) => [b.id, b]));
  const swapStations = [];
  for (const m of data.maps || []) for (const n of m.nodes) if (n.kind === 'swapStation' && n.ref) swapStations.push({ id: n.ref, node: n.id });
  const regBld = new Set(data.regulars.map((r) => r.building));
  const avoid = new Set(data.regulars.slice(0, P.avoidN || data.regulars.length).map((r) => r.building));
  const S = () => (PEEK ? game._peek() : game.getState());
  const nodeOf = (s) => (s.rider.travel ? null : s.rider.location);
  /** one decision; returns action or null */
  return function decide() {
    const s = S(); const r = s.rider;
    if (s.phase === 'ended') return null;
    if (s.phase === 'event') {
      const card = data.events.find((c) => c.id === s.event.cardId);
      const score = (o) => { let v = 0; for (const e of o.effects || []) v += e.k === 'rating' ? e.d * 30 : e.k === 'tip' || e.k === 'money' ? e.d : e.k === 'timeMin' ? e.d * 40 : e.k === 'stamina' || e.k === 'battery' ? e.d * 5 : 0; return v; };
      // try options best-first; engine may refuse (option.when) so rotate through on failure via state-less counter
      const opts = [...card.options].sort((a, b) => (P.think > 0.5 ? rnd.next() - 0.5 : score(b) - score(a)));
      decide.eventTry = ((decide.eventTry || 0) + 1);
      return { type: 'chooseEventOption', instanceId: s.event.instanceId, optionId: opts[(decide.eventTry - 1) % opts.length].id };
    }
    decide.eventTry = 0;
    if (s.phase === 'idle' || s.phase === 'dayEnd') {
      if (P.buy !== undefined && s.reviews && s.reviews.some((v) => v.appealable && !v.appealed) && P !== PROFILES.novice) { const v = s.reviews.find((x) => x.appealable && !x.appealed); return { type: 'appeal', reviewId: v.id }; }
      if (s.phase === 'dayEnd') {
        if (P.buy && s.clock.day >= 2) {
          const spent = r.equipment.reduce((a, id) => a + ((data.equipment.find((e) => e.id === id) || {}).priceCents || 0), 0);
          const opts = data.equipment.filter((e) => !r.equipment.includes(e.id) && (!e.requires || r.equipment.includes(e.requires)) && e.priceCents <= r.moneyCents - 3000 && spent + e.priceCents <= (P.budget || 0) && e.priceCents > 0);
          opts.sort((a, b) => a.priceCents - b.priceCents);
          if (opts.length && !decide.boughtTry) { decide.boughtTry = 1; return { type: 'buyEquipment', equipmentId: opts[0].id }; }
        }
        decide.boughtTry = 0;
        return { type: 'nextDay' };
      }
      return { type: 'startShift' };
    }
    if (s.phase !== 'shift') return null;
    if (r.busy || r.travel) return null;
    const now = s.clock.minute; const loc = r.location; const ref = loc.ref;
    if (rnd.next() < P.think) return null; // slow human: skip this decision
    const act = s.orders.active;
    for (const o of act) if (o.status === 'carrying' && ref === o.dropBuildingId) {
      if (P.burnLates && s.stats.ordersLate < P.burnLates && now <= o.deadlineMin + 0.5) return null; // dawdle on purpose until late
      const b = bById.get(o.dropBuildingId); const m = b.deliveries.includes('handover') ? 'handover' : b.deliveries[0];
      return { type: 'deliver', orderId: o.id, method: m, contact: P.check ? 'call' : 'none' };
    }
    for (const o of act) if (ref === o.merchantId && o.status === 'ready') return P.check && !o.checked ? { type: 'checkTicket', orderId: o.id } : { type: 'pickup', orderId: o.id };
    // accept
    if (act.length < P.maxActive && s.orders.offers.length) {
      let offers = s.orders.offers.filter((o) => o.feeCents >= (P.minFee || 0));
      if (!offers.length) offers = null;
      let pick;
      if (offers) {
      if (P.pickBy === 'x') pick = null;
      const rate = (o) => (o.feeCents + (P.seekRegulars && regBld.has(o.dropBuildingId) ? 500 : 0) - (P.avoidRegulars && avoid.has(o.dropBuildingId) ? 5000 : 0)) / Math.max(1, o.estMin + 3);
      if (P.pick === 'rate') pick = [...offers].sort((a, b) => rate(b) - rate(a))[0]; else pick = offers[Math.floor(rnd.next() * offers.length)];
      if (P.avoidRegulars && avoid.has(pick.dropBuildingId)) pick = offers.find((o) => !avoid.has(o.dropBuildingId)) || null;
      if (pick && (act.length === 0 || pick.estMin < 6)) return { type: 'acceptOrder', orderId: pick.id };
      }
    }
    // waiting at merchant
    for (const o of act) if (ref === o.merchantId && (o.status === 'cooking' || o.status === 'accepted')) {
      if (P.urge && !o.urged && o.readyMin - now > 2 && decide.urged !== o.id) { decide.urged = o.id; return { type: 'urge', orderId: o.id }; }
    }
    // battery
    if ((r.vehicle === 'ebike' || r.parked) && r.battery <= P.swapAt && swapStations.length && r.moneyCents >= 300 && !act.some((o) => o.status === 'carrying')) {
      if (swapStations.some((x) => x.id === ref)) return { type: 'swapBattery', stationId: ref };
      return { type: 'moveTo', target: { kind: 'swapStation', id: swapStations[0].id } };
    }
    // where to go
    const carrying = act.filter((o) => o.status === 'carrying');
    const t = carrying[0] || act.find((o) => o.status !== 'carrying' && ref !== o.merchantId);
    if (!t) return null;
    if (P.alley && carrying[0] && carrying[0].route !== 'alley') return { type: 'chooseRoute', orderId: carrying[0].id, route: 'alley' };
    if (carrying[0]) return ref === t.dropBuildingId ? null : { type: 'moveTo', target: { kind: 'building', id: t.dropBuildingId } };
    return { type: 'moveTo', target: { kind: 'merchant', id: t.merchantId } };
  };
}

const finite = (x) => typeof x === 'number' && Number.isFinite(x);
export function checkInvariants(s) {
  const bad = []; const r = s.rider;
  for (const [k, v] of [['money', r.moneyCents], ['rating', r.rating], ['battery', r.battery], ['stamina', r.stamina], ['safety', r.safety], ['minute', s.clock.minute]]) if (!finite(v)) bad.push(`${k} not finite (${v})`);
  if (r.battery < 0 || r.battery > 100) bad.push('battery ' + r.battery);
  if (r.stamina < 0 || r.stamina > 100) bad.push('stamina ' + r.stamina);
  if (r.rating < 400 || r.rating > 500) bad.push('rating ' + r.rating);
  if (r.safety < 0 || r.safety > 100) bad.push('safety ' + r.safety);
  if (s.clock.minute < 0) bad.push('minute<0');
  if (s.orders.active.length > 3) bad.push('active>3 (' + s.orders.active.length + ')');
  for (const o of [...s.orders.offers, ...s.orders.active]) {
    for (const k of ['feeCents', 'tipCents', 'estMin']) if (!finite(o[k]) || o[k] < 0) bad.push(`order ${o.id}.${k}=${o[k]}`);
    if (o.deadlineMin !== null && !finite(o.deadlineMin)) bad.push(`order ${o.id}.deadline`);
  }
  return bad;
}

/**
 * Play a season (or part). opts: {stopAfterDay, save, maxLoops, chunkMs, onEvent}
 * Returns metrics. Never relies on engine bots.
 */
export function playSeason(seed, profile, data, opts = {}) {
  const game = opts.save ? loadGame(opts.save, { data }) : createGame(seed, { data });
  const decide = makeBot(game, data, profile, seed);
  const m = { seed, profile: typeof profile === 'string' ? profile : 'custom', stuck: false, bad: [], failed: [], events: [], accepted: 0, delivered: 0, eventGapsOrders: [], cards: {}, tones: {}, cats: [], ending: null, day1: null };
  let acc = 0; let lastEv = 0; let day1ms = 0;
  game.on('order:accepted', () => { acc++; });
  game.on('event:triggered', (p) => { const c = data.events.find((x) => x.id === p.cardId); m.eventGapsOrders.push(acc - lastEv); lastEv = acc; m.cards[p.cardId] = (m.cards[p.cardId] || 0) + 1; m.tones[c.tone] = (m.tones[c.tone] || 0) + 1; m.cats.push(c.category); });
  const chunk = opts.chunkMs || 1000; const stopAfterDay = opts.stopAfterDay || 99; const maxLoops = opts.maxLoops || 400000;
  let loops = 0; const st = game._peek();
  while (st.phase !== 'ended' && !(st.phase === 'dayEnd' && st.clock.day >= stopAfterDay)) {
    if (++loops > maxLoops) { m.stuck = true; break; }
    for (let n = 0; n < 6; n++) {
      const a = decide(); if (!a) break;
      const res = game.dispatch(a);
      if (!res.ok) { if (m.failed.length < 8) m.failed.push({ a: a.type, code: res.error.code, msg: res.error.message, day: st.clock.day }); break; }
    }
    if (st.phase === 'shift') { game.tick(chunk); if (st.clock.day === 1) day1ms += chunk; }
    if (loops % 25 === 0) { const b = checkInvariants(st); if (b.length) { m.bad.push(...b); if (m.bad.length > 10) break; } }
    if (!m.day1 && st.clock.day === 2) m.day1 = { realSec: day1ms / 1000, netCents: (st.stats.daily[0] || {}).netCents };
  }
  const fin = game.getState();
  m.bad.push(...checkInvariants(fin)); m.bad.push(...findBadValues(fin).map((x) => 'undefined/NaN at ' + x));
  m.netCents = fin.rider.moneyCents; m.ending = fin.ending; m.ordersDone = fin.stats.ordersDone; m.ordersLate = fin.stats.ordersLate; m.accepted = fin.stats.ordersAccepted;
  m.rating = fin.rider.rating; m.safety = fin.rider.safety; m.regularsMet = Object.values(fin.regulars).filter((x) => x.met).length; m.tips = fin.stats.tipsCents; m.eq = fin.rider.equipment.length;
  m.eventsSeen = fin.stats.eventsSeen; m.loops = loops; m.finalHash = hashObj(game.save()); m.phase = fin.phase; m.day = fin.clock.day;
  m.game = opts.keepGame ? game : undefined;
  return m;
}
export { createGame, loadGame };

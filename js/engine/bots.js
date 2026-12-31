// Bot policies for tools/sim.mjs. Owner: engine.
// A policy is a pure function (state, data, rnd) => action | null; rnd() is a seeded [0,1) float supplied by the caller (never Math.random).
// Policies only read state (live or snapshot) and may call it repeatedly in one decision tick; each call returns the next single action.
import { tuning } from './tuning.js';
import { makeNav } from './nav.js';

export const BOT_CFG = {
  novice: { idleSkip: 0.9, acceptP: 0.35, maxActive: 1, multiP: 0, check: false, urge: false, report: false, swapAt: 5, deliver: 'handover', contact: 'none', smartEvents: false, alleyP: 0.25, appeal: false, equip: false, pickBest: false, slackSort: false, batchMin: 0, margin: 0, reserveCents: 0 },
  normal: { idleSkip: 0.8, acceptP: 1, maxActive: 1, multiP: 0, check: true, urge: true, report: false, swapAt: 22, deliver: 'handover', contact: 'call', smartEvents: true, alleyP: 0, appeal: true, equip: true, pickBest: true, slackSort: false, batchMin: 4, margin: 2, reserveCents: 4000, budgetCents: 40000 },
  expert: { idleSkip: 0, acceptP: 1, maxActive: 3, multiP: 1, check: true, urge: true, report: true, swapAt: 25, deliver: 'handover', contact: 'call', smartEvents: true, alleyP: 0, appeal: true, equip: true, pickBest: true, slackSort: true, batchMin: 6, margin: 6, reserveCents: 3000, budgetCents: 42000 },
};
// Variants used by tools/sim.mjs to cover every ending: reckless (alley shortcuts, no gear), frugal (never buys), hunter (chases regulars), lazy (slow).
BOT_CFG.reckless = { ...BOT_CFG.expert, alleyP: 1, equip: false, maxActive: 1, idleSkip: 0.87 };
BOT_CFG.frugal = { ...BOT_CFG.expert, equip: false, regularBoost: -1 };
BOT_CFG.sloppy = { ...BOT_CFG.expert, check: false, urge: false, report: false, contact: 'none', equip: false, idleSkip: 0.3 };
BOT_CFG.hunter = { ...BOT_CFG.expert, regularBoost: 3 };
BOT_CFG.lazy = { ...BOT_CFG.novice, idleSkip: 0.97 };
const ctxCache = new WeakMap();
function env(data) { let e = ctxCache.get(data); if (!e) { const T = tuning(data.balance); e = { T, nav: makeNav(data, T) }; ctxCache.set(data, e); } return e; }
const EQ_PRIORITY = ['eq_box_insulated', 'eq_helmet', 'eq_ebike_swap', 'eq_raincoat', 'eq_navmount', 'eq_powerbank', 'eq_earbuds', 'eq_box_large', 'eq_rainboots', 'eq_kneepads', 'eq_ebike_gb'];

function gearCarry(s, data, T) { let c = 0; for (const id of s.rider.equipment) { const e = data.equipment.find((x) => x.id === id); if (e && e.stats && e.stats.capacity) c = Math.max(c, e.stats.capacity); } return c || T.orders.maxCarry; }
function minutes(nav, data, from, ref, state) {
  const p = nav.plan(from, nav.toNode(ref), { vehicle: state.rider.vehicle, parked: state.rider.parked }, env(data).T);
  return p ? p.min : 99;
}
const here = (s) => (s.rider.travel ? s.rider.travel.to : s.rider.location.node);
const effScore = (e) => { let v = 0; for (const x of e.effects || []) v += x.k === 'rating' ? x.d * 1.2 : x.k === 'tip' ? x.d / 25 : x.k === 'money' ? x.d / 25 : x.k === 'timeMin' ? x.d * 1.5 : x.k === 'stamina' ? x.d * 0.2 : x.k === 'battery' ? x.d * 0.2 : 0; return v; };

function make(name) {
  return function policy(s, data, rnd) {
    const C = BOT_CFG[name];
    const { T, nav } = env(data); const r = s.rider; const now = s.clock.minute;
    if (s.phase === 'ended') return null;
    if (s.phase === 'event') {
      const card = data.events.find((c) => c.id === s.event.cardId);
      let opt = card.options[Math.floor(rnd() * card.options.length)];
      if (C.smartEvents) opt = [...card.options].sort((a, b) => effScore(b) - effScore(a))[0];
      return { type: 'chooseEventOption', instanceId: s.event.instanceId, optionId: opt.id };
    }
    if (s.phase === 'idle' || s.phase === 'dayEnd') {
      if (C.appeal) { const rv = s.reviews.find((x) => x.appealable && !x.appealed); if (rv) return { type: 'appeal', reviewId: rv.id }; }
      if (s.phase === 'dayEnd') {
        if (C.equip && s.clock.day >= 2) {
          const spent = r.equipment.reduce((a, id) => a + ((data.equipment.find((e) => e.id === id) || {}).priceCents || 0), 0);
          const opts = data.equipment.filter((e) => !r.equipment.includes(e.id) && (!e.requires || r.equipment.includes(e.requires)) && e.priceCents <= r.moneyCents - C.reserveCents && spent + e.priceCents <= C.budgetCents);
          opts.sort((a, b) => (EQ_PRIORITY.indexOf(a.id) + 99 * (EQ_PRIORITY.indexOf(a.id) < 0)) - (EQ_PRIORITY.indexOf(b.id) + 99 * (EQ_PRIORITY.indexOf(b.id) < 0)) || a.priceCents - b.priceCents);
          if (opts.length && rnd() < 0.5) return { type: 'buyEquipment', equipmentId: opts[0].id };
        }
        return { type: 'nextDay' };
      }
      return { type: 'startShift' };
    }
    // ---- phase shift ----
    if (r.busy || r.travel) return null;
    if (rnd() < C.idleSkip) return null;
    const act = s.orders.active; const ref = r.location.ref; const node = here(s);
    // 1. work at the current spot
    for (const o of act) {
      if (o.status === 'carrying' && ref === o.dropBuildingId) {
        const b = nav.bById.get(o.dropBuildingId); const ok = (m) => b.deliveries.includes(m);
        const m = ok(C.deliver) ? C.deliver : ok('handover') ? 'handover' : b.deliveries[0];
        return { type: 'deliver', orderId: o.id, method: m, contact: C.contact };
      }
    }
    for (const o of act) {
      if (ref === o.merchantId && o.status === 'ready') return C.check && !o.checked ? { type: 'checkTicket', orderId: o.id } : { type: 'pickup', orderId: o.id };
    }
    // 2. accept
    const room = act.length < Math.min(C.maxActive, gearCarry(s, data, T));
    if (room && s.orders.offers.length && rnd() < C.acceptP) {
      let pick = null;
      const score = (o) => {
        const toM = minutes(nav, data, node, o.merchantId, s); const total = toM + o.estMin + 3;
        let near = act.length === 0 ? 1 : 0; // batching: close to an active order's merchant/drop
        for (const a of act) near = Math.max(near, (nav.toNode(a.merchantId) === nav.toNode(o.merchantId) || minutes(nav, data, nav.toNode(a.dropBuildingId), o.merchantId, s) <= C.batchMin || a.merchantId === o.merchantId) ? 1 : 0);
        const reg = C.regularBoost && data.regulars.some((g) => g.building === o.dropBuildingId);
        return { o, total, near, v: ((o.feeCents + (act.length ? T.fee.multiBonusCents : 0)) / total) * (reg ? 1 + C.regularBoost : 1) };
      };
      // queue work already promised (minutes): merchant leg (if not picked up) + delivery leg per active order
      let queue = 0;
      for (const a of act) queue += (a.status === 'carrying' ? 0 : minutes(nav, data, node, a.merchantId, s)) + a.estMin + 2;
      const feasible = (c) => act.length === 0 || (queue + c.total) <= (Math.ceil(c.total * T.orders.deadlineTravelMul) + T.orders.deadlineExtraMin - C.margin);
      const cands = s.orders.offers.map(score).filter((c) => (act.length === 0 || (c.near && rnd() < C.multiP)) && c.total < 40 && feasible(c));
      if (C.regularBoost === -1) { const nr = cands.filter((c) => c.v > 0); if (nr.length) cands.splice(0, cands.length, ...nr); }
      if (cands.length) pick = C.pickBest ? cands.sort((a, b) => b.v - a.v)[0].o : cands[Math.floor(rnd() * cands.length)].o;
      if (pick) return { type: 'acceptOrder', orderId: pick.id };
    }
    // 3. wait-room actions
    for (const o of act) {
      if (ref === o.merchantId && (o.status === 'cooking' || o.status === 'accepted')) {
        if (C.urge && !o.urged && o.readyMin - now > 2) return { type: 'urge', orderId: o.id };
        if (C.report && !o.reported && o.readyMin - now > 3) return { type: 'report', orderId: o.id };
      }
    }
    // 4. battery
    if (r.vehicle === 'ebike' || r.parked) {
      const need = r.battery <= C.swapAt && (act.every((o) => o.status !== 'carrying') || r.battery <= 8);
      if (need) {
        const sw = nav.swapRefs.slice().sort((a, b) => minutes(nav, data, node, a, s) - minutes(nav, data, node, b, s))[0];
        if (ref === sw) return r.moneyCents >= T.battery.swapCostCents ? { type: 'swapBattery', stationId: sw } : null;
        return { type: 'moveTo', target: { kind: 'swapStation', id: sw } };
      }
    }
    // 5. go somewhere
    const targets = [];
    for (const o of act) {
      if (o.status === 'carrying') { if (ref !== o.dropBuildingId) targets.push({ o, kind: 'building', id: o.dropBuildingId }); }
      else if (ref !== o.merchantId) targets.push({ o, kind: 'merchant', id: o.merchantId });
    }
    if (!targets.length) return null;
    for (const t of targets) { t.min = minutes(nav, data, node, t.id, s); t.slack = t.o.deadlineMin - now - t.min; }
    const carrying = targets.filter((t) => t.kind === 'building');
    const pool = C.slackSort ? targets : (carrying.length ? carrying : targets);
    pool.sort(C.slackSort ? (a, b) => a.slack - b.slack : (a, b) => a.min - b.min);
    if (C.alleyP && pool[0].kind === 'building' && pool[0].o.route !== 'alley' && rnd() < C.alleyP) return { type: 'chooseRoute', orderId: pool[0].o.id, route: 'alley' };
    // do not leave a merchant whose food is almost ready when nothing else is urgent (cheap lookahead)
    const waiting = act.find((o) => ref === o.merchantId && (o.status === 'cooking' || o.status === 'accepted'));
    if (waiting && waiting.readyMin !== null && waiting.readyMin - now <= 4 && !carrying.length) return null;
    if (waiting && !carrying.length) return null;
    return { type: 'moveTo', target: { kind: pool[0].kind, id: pool[0].id } };
  };
}
export const POLICIES = Object.fromEntries(Object.keys(BOT_CFG).map((k) => [k, make(k)]));

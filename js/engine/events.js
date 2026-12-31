// Event system. Owner: engine. Cards come from data/events/*.json; conditions via expr.js (no eval).
import { parseExpr, evalBool } from './expr.js';
import { clamp, addMoney, addRating, findActive, pickWeighted } from './util.js';
import { weatherOf } from './util.js';

const parsed = new WeakMap(); // card/option object -> parsed expr
function parsedFor(obj, key) {
  let m = parsed.get(obj); if (!m) { m = {}; parsed.set(obj, m); }
  if (m[key] === undefined) { try { m[key] = parseExpr(obj[key]); } catch { m[key] = null; } }
  return m[key];
}
export const regularMet = (ctx, id) => !!(ctx.state.regulars[id] && ctx.state.regulars[id].met);

/** Variables for expr.js. stage: accept|wait|pickup|travel|deliver|settle|shiftStart|shiftEnd|idle */
export function buildVars(ctx, stage, order) {
  const s = ctx.state; const r = s.rider; const wx = weatherOf(ctx);
  const o = order || null; const b = o ? ctx.nav.bById.get(o.dropBuildingId) : null;
  const atMerchant = stage === 'accept' || stage === 'wait' || stage === 'pickup';
  const v = {
    day: s.clock.day, hour: s.clock.minute / 60, ordersDone: s.stats.ordersDone, ordersToday: s.stats.ordersToday, ordersLate: s.stats.ordersLate,
    ordersSinceEvent: s.eventLog.ordersSinceEvent, rating: r.rating, money: r.moneyCents, battery: Math.round(r.battery), stamina: Math.round(r.stamina), safety: r.safety,
    carrying: s.orders.active.filter((x) => x.status === 'carrying').length, regularsMet: Object.values(s.regulars).filter((x) => x.met).length,
    distanceMin: o ? o.estMin : 0, floor: o ? o.unit.floor : 1, stage, shift: s.clock.shift, building: b ? b.type : '',
    district: o ? (atMerchant ? o.merchantDistrict : o.dropDistrict) : '', weather: s.weather, vehicle: r.vehicle, route: o ? o.route : 'main',
    merchantStatus: o ? (s.merchants[o.merchantId] || { status: 'idle' }).status : 'idle', method: o && o.method ? o.method : '',
    cuisine: o && ctx.nav.mById.get(o.merchantId) ? ctx.nav.mById.get(o.merchantId).cuisine : '',
    lunch: s.clock.shift === 'lunch', dinner: s.clock.shift === 'dinner', night: s.clock.minute / 60 >= 20, raining: !!wx.rain,
    hasElevator: b ? b.elevator.type !== 'none' : false, late: o ? s.clock.minute > o.deadlineMin : false,
    checked: o ? !!o.checked : false, photo: o ? !!o.photo : false, reported: o ? !!o.reported : false,
  };
  for (const st of ['accept', 'wait', 'pickup', 'travel', 'deliver', 'settle']) v[st] = stage === st;
  return v;
}
const exprCtx = (ctx, vars, rnd) => ({ vars, random: rnd, flag: (n) => !!ctx.state.flags[n], has: (id) => ctx.state.rider.equipment.includes(id), met: (id) => regularMet(ctx, id) });
const test = (ctx, obj, key, vars, force) => {
  if (!obj[key]) return true; const p = parsedFor(obj, key); if (!p) return false;
  try { return evalBool(p, exprCtx(ctx, vars, force ? () => 0 : () => ctx.rng.events.next())); } catch { return false; }
};
export const evalEnding = (ctx, e) => {
  const p = parsedFor(e, 'when'); if (!p) return false;
  const s = ctx.state;
  const vars = { money: s.rider.moneyCents, rating: s.rider.rating, day: s.clock.day, ordersDone: s.stats.ordersDone, ordersLate: s.stats.ordersLate,
    regularsMet: Object.values(s.regulars).filter((x) => x.met).length, safety: s.rider.safety };
  try { return evalBool(p, { ...exprCtx(ctx, vars, () => 0) }); } catch { return false; }
};

/** Candidate cards for a stage (no `when` check yet except regular gating). Exposed for tests. */
function blockedCategory(ctx) {
  const E = ctx.T.events; const rc = ctx.state.eventLog.recentCategories;
  return rc.length >= E.maxSameCategoryInRow && rc.slice(-E.maxSameCategoryInRow).every((c) => c === rc[rc.length - 1]) ? rc[rc.length - 1] : null;
}
export function eligibleCards(ctx, stage, order, force = false) {
  const s = ctx.state; const E = ctx.T.events; const el = s.eventLog; const vars = buildVars(ctx, stage, order);
  const blockCat = blockedCategory(ctx);
  const out = [];
  for (const c of ctx.data.events) {
    const n = el.perCard[c.id] || 0;
    if (n >= E.maxPerCardPerSeason || (c.once && n > 0)) continue;
    if (c.category === blockCat) continue;
    if (c.cooldown && el.last[c.id] !== undefined && el.orderSeq - el.last[c.id] < c.cooldown) continue;
    if (c.regularId && !regularMet(ctx, c.regularId)) continue;
    if (!test(ctx, c, 'when', vars, force)) continue;
    out.push(c);
  }
  return out;
}

export function applyEffects(ctx, effects, order, isOption) {
  const s = ctx.state; const R = ctx.T.rating; const r = s.rider;
  for (const e of effects || []) {
    const d = typeof e.d === 'number' ? e.d : 0;
    switch (e.k) {
      case 'rating': addRating(ctx, clamp(d, -R.optionMaxAbs, R.optionMaxAbs)); break;
      case 'tip': { const t = clamp(d, 0, 500); if (order && (order.status === 'delivered' || order.status === 'late')) { addMoney(ctx, t, 'tip'); s.stats.tipsCents += t; } else if (order) order.tipCents = (order.tipCents || 0) + t; else if (t) { addMoney(ctx, t, 'tip'); s.stats.tipsCents += t; } break; }
      case 'money': addMoney(ctx, clamp(d, -5000, 5000), 'event'); break;
      case 'timeMin': { const o = order && order.status !== 'delivered' && order.status !== 'late' ? order : s.orders.active[0]; if (o && o.deadlineMin !== null) { o.deadlineMin = Math.round((o.deadlineMin + clamp(d, -20, 20)) * 100) / 100; if (s.clock.minute <= o.deadlineMin) o.late = false; } break; }
      case 'stamina': r.stamina = clamp(r.stamina + clamp(d, -30, 30), 0, 100); break;
      case 'battery': r.battery = clamp(r.battery + clamp(d, -30, 30), 0, 100); break;
      case 'flag': if (typeof e.v === 'string') { if (e.v.startsWith('!')) delete s.flags[e.v.slice(1)]; else s.flags[e.v] = true; } break;
      case 'callback': callback(ctx, e); break;
      default: break;
    }
  }
}
function callback(ctx, e) {
  const s = ctx.state;
  if (e.name === 'chain' && ctx.data.events.some((c) => c.id === e.arg)) s.eventLog.chain = e.arg;
  else if (e.name === 'regularAdvance') { const rs = s.regulars[e.arg] || (s.regulars[e.arg] = { met: true, chapter: 0, affinity: 0 }); rs.met = true; rs.chapter++; ctx.emit('regular:chapter', { regularId: e.arg, chapter: rs.chapter }); }
  else if (e.name === 'spawnOrder') ctx.spawnOffer(e.arg);
  else if (e.name === 'unlockShortcut') s.flags[`shortcut_${e.arg}`] = true;
}

function fire(ctx, card, order, stage) {
  const s = ctx.state; const el = s.eventLog;
  const instanceId = `ei_${++s.counters.instance}`;
  s.event = { instanceId, cardId: card.id, orderId: order ? order.id : null, stage }; s.phase = 'event';
  el.perCard[card.id] = (el.perCard[card.id] || 0) + 1; el.last[card.id] = el.orderSeq; el.ordersSinceEvent = 0;
  el.nextAt = ctx.rng.events.int(ctx.T.events.everyOrdersMin, ctx.T.events.everyOrdersMax);
  el.recentCategories.push(card.category); if (el.recentCategories.length > 6) el.recentCategories.shift();
  s.stats.eventsSeen++;
  applyEffects(ctx, card.effects, order, false);
  ctx.emit('event:triggered', { instanceId, cardId: card.id });
  return true;
}

/** Event hook. Returns true if an event started (phase becomes 'event'; clock frozen). */
export function trigger(ctx, stage, order) {
  const s = ctx.state; if (s.phase !== 'shift' || s.event) return false;
  const el = s.eventLog; const E = ctx.T.events;
  // regular chapters
  for (const reg of ctx.data.regulars) {
    const rs = s.regulars[reg.id]; if (!rs || !rs.met) continue;
    const ch = reg.chapters[rs.chapter]; if (!ch || s.clock.day < ch.minDay) continue;
    const card = ctx.data.events.find((c) => c.id === ch.event); if (!card || (el.perCard[card.id] || 0) >= E.maxPerCardPerSeason || card.category === blockedCategory(ctx)) continue;
    if (!test(ctx, ch, 'when', buildVars(ctx, stage, order), false)) continue;
    rs.chapter++; ctx.emit('regular:chapter', { regularId: reg.id, chapter: rs.chapter });
    return fire(ctx, card, order, stage);
  }
  if (el.chain) { const card = ctx.data.events.find((c) => c.id === el.chain); el.chain = null; if (card && card.category !== blockedCategory(ctx)) return fire(ctx, card, order, stage); }
  if (el.ordersSinceEvent < el.nextAt) return false;
  const force = el.ordersSinceEvent > el.nextAt || stage === 'settle';
  const cands = eligibleCards(ctx, stage, order, false);
  const list = cands.length || !force ? cands : eligibleCards(ctx, stage, order, true);
  if (!list.length) return false;
  const pool = order ? order.eventPool : [];
  const mix = E.toneMix; const tones = [...new Set(list.map((c) => c.tone))].map((t) => ({ t, weight: mix[t] ?? 0.1 }));
  const tone = pickWeighted(ctx.rng.events, tones).t;
  const card = pickWeighted(ctx.rng.events, list.filter((c) => c.tone === tone), (c) => (c.weight ?? 1) * (pool.includes(c.id) ? ctx.T.eventsEngine.poolWeightMul : 1) * (c.regularId ? ctx.T.eventsEngine.regularWeightMul : 1));
  return fire(ctx, card, order, stage);
}

export function chooseOption(ctx, instanceId, optionId) {
  const s = ctx.state; const ev = s.event;
  if (!ev || ev.instanceId !== instanceId) return { code: 'NOT_FOUND', message: 'no such event instance' };
  const card = ctx.data.events.find((c) => c.id === ev.cardId); const opt = card && card.options.find((o) => o.id === optionId);
  if (!opt) return { code: 'NOT_FOUND', message: 'no such option' };
  const order = ev.orderId ? (findActive(s, ev.orderId) || s.orders.history.find((o) => o.id === ev.orderId)) : null;
  if (opt.when && !test(ctx, opt, 'when', buildVars(ctx, ev.stage, order), true)) return { code: 'NOT_ALLOWED', message: 'option unavailable' };
  applyEffects(ctx, opt.effects, order, true);
  s.event = null; s.phase = 'shift';
  ctx.emit('event:resolved', { cardId: card.id, optionId });
  return null;
}

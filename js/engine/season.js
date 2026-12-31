// Shifts, days, weather, endings, equipment, appeals. Owner: engine.
import { clamp, addMoney, addRating, pickWeighted, secToMin } from './util.js';
import { planOfferTimes, refreshMerchants, cancelOrder, availDistricts } from './orders.js';
import { trigger, evalEnding } from './events.js';
import { gear } from './gear.js';

export function rollWeather(ctx, allowSame = true) {
  const s = ctx.state; let pool = ctx.data.weather;
  if (s.clock.day === 1) pool = pool.filter((w) => !w.rain && w.slipChance === 0);
  const w = pickWeighted(ctx.rng.weather, pool.length ? pool : ctx.data.weather);
  if (w && w.id !== s.weather) { s.weather = w.id; ctx.emit('weather:changed', { id: w.id }); } else if (w && s.clock.shift === 'lunch') s.weather = w.id;
}

export function beginShift(ctx) {
  const s = ctx.state; const sh = ctx.T.shifts[s.clock.shift];
  s.clock.shiftTicks = 0; s.clock.minute = sh.startMin; s.phase = 'shift';
  if (s.clock.shift === 'lunch') { rollWeather(ctx); } else if (ctx.rng.weather.next() < 0.3) rollWeather(ctx);
  refreshMerchants(ctx, true); planOfferTimes(ctx);
  ctx.emit('shift:start', { day: s.clock.day, shift: s.clock.shift });
  trigger(ctx, 'shiftStart', null);
}

export function shiftLength(ctx) { const sh = ctx.T.shifts[ctx.state.clock.shift]; return sh.endMin - sh.startMin; }

export function finishShift(ctx) {
  const s = ctx.state; const r = s.rider;
  for (const o of [...s.orders.active]) cancelOrder(ctx, o, 'shiftEnd');
  for (const o of s.orders.offers) ctx.emit('order:offerExpired', { orderId: o.id });
  s.orders.offers = []; r.busy = null; r.travel = null; if (r.location.kind === 'building') r.location = { kind: 'world', node: r.location.node, ref: r.location.ref };
  if (s.event) { s.event = null; }
  ctx.emit('shift:end', { day: s.clock.day, shift: s.clock.shift });
  if (s.clock.shift === 'lunch') { s.clock.shift = 'dinner'; s.clock.minute = ctx.T.shifts.dinner.startMin; s.clock.shiftTicks = 0; s.phase = 'idle'; return; }
  endDay(ctx);
}

function endDay(ctx) {
  const s = ctx.state; const T = ctx.T; const ds = s.dayStats;
  const full = T.dayEnd.fullBonusOrders; const frac = clamp(ds.done / full, 0, 1);
  const bonus = Math.round((T.dayEndBonusCents[0] + ctx.rng.misc.next() * (T.dayEndBonusCents[1] - T.dayEndBonusCents[0])) * frac);
  if (bonus) addMoney(ctx, bonus, 'dayBonus');
  const net = s.rider.moneyCents - ds.startMoney;
  s.stats.daily.push({ day: s.clock.day, orders: ds.done, late: ds.late, grossCents: ds.grossCents, costCents: ds.costCents, netCents: net, bonusCents: bonus, rating: s.rider.rating, weather: s.weather });
  s.phase = 'dayEnd'; ctx.emit('day:end', { day: s.clock.day, netCents: net });
}

export function decideEnding(ctx) {
  const list = [...ctx.data.endings].sort((a, b) => b.priority - a.priority);
  const e = list.find((x) => evalEnding(ctx, x)) || list[list.length - 1];
  return e ? e.id : null;
}

export function nextDay(ctx) {
  const s = ctx.state; const T = ctx.T;
  if (s.clock.day >= T.season.days) {
    s.ending = decideEnding(ctx); s.phase = 'ended';
    ctx.emit('ending:decided', { id: s.ending }); ctx.emit('season:end', { ending: s.ending }); return;
  }
  s.clock.day++; s.clock.shift = 'lunch'; s.clock.shiftTicks = 0; s.clock.minute = T.shifts.lunch.startMin;
  s.stats.ordersToday = 0; s.dayStats = { grossCents: 0, costCents: 0, done: 0, late: 0, startMoney: s.rider.moneyCents };
  s.rider.battery = 100; s.rider.stamina = 100; s.phase = 'idle'; // overnight recharge
}

export function appeal(ctx, reviewId) {
  const s = ctx.state; const rv = s.reviews.find((x) => x.id === reviewId);
  if (!rv) return { code: 'NOT_FOUND', message: 'no such review' };
  if (!rv.appealable || rv.appealed) return { code: 'NOT_ALLOWED', message: 'cannot appeal' };
  const A = ctx.T.appeal; const e = rv.evidence;
  const p = clamp(A.base + (e.checked ? A.checked : 0) + (e.photo ? A.photo : 0) + (e.reported ? A.reported : 0), 0, 1);
  rv.appealed = true; const success = ctx.rng.misc.next() < p; rv.appealSuccess = success;
  if (success) { addRating(ctx, -rv.delta); rv.appealable = false; }
  ctx.emit('appeal:resolved', { reviewId, success });
  return null;
}

export function buyEquipment(ctx, id) {
  const s = ctx.state; const eq = ctx.data.equipment.find((e) => e.id === id);
  if (!eq) return { code: 'NOT_FOUND', message: 'no such equipment' };
  if (s.rider.equipment.includes(id)) return { code: 'NOT_ALLOWED', message: 'already owned' };
  if (eq.requires && !s.rider.equipment.includes(eq.requires)) return { code: 'NOT_ALLOWED', message: `requires ${eq.requires}` };
  if (s.rider.moneyCents < eq.priceCents) return { code: 'INSUFFICIENT', message: 'not enough money' };
  addMoney(ctx, -eq.priceCents, 'equipment'); s.rider.equipment.push(id);
  ctx.emit('equipment:bought', { id }); return null;
}

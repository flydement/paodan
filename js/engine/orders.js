// Order generation, 7-step order flow, travel, settlement. Owner: engine.
import { clamp, stepMin, secToMin, addMoney, addRating, addSafety, findActive, archive, weatherOf, pickWeighted, rnd2 } from './util.js';
import { gear } from './gear.js';
import { trigger, regularMet } from './events.js';

const DISTRICTS = ['laojie', 'jinrong', 'cuihu', 'xincun', 'daxue'];
export const availDistricts = (ctx) => (ctx.state.clock.day === 1 ? ctx.T.firstDay.districts : DISTRICTS);
export const maxCarry = (ctx) => gear(ctx.state, ctx.data).carry || ctx.T.orders.maxCarry;
const merchantOf = (ctx, id) => ctx.nav.mById.get(id);
const buildingOf = (ctx, id) => ctx.nav.bById.get(id);

/* ---------- merchants (idle / busy / rush) ---------- */
export function refreshMerchants(ctx, force) {
  const s = ctx.state; const P = ctx.T.prep; const now = s.clock.minute; const rng = ctx.rng.prep;
  for (const m of ctx.data.merchants) {
    const cur = s.merchants[m.id];
    if (cur && !force && cur.until > now) continue;
    const peak = s.clock.shift ? 1 : 1; const rainy = weatherOf(ctx).rain ? 1.3 : 1;
    const pBusy = clamp((m.busy ?? 0.3) * peak * rainy, 0, 0.9); const r = rng.next();
    const status = r < pBusy * P.rushShare ? 'rush' : r < pBusy || (m.busy >= ctx.T.merchant.busyThreshold && r < 0.85) ? 'busy' : 'idle';
    s.merchants[m.id] = { status, until: now + P.statusPeriodMin * (0.5 + rng.next()) };
  }
}

/* ---------- offers ---------- */
export function planOfferTimes(ctx) {
  const s = ctx.state; const O = ctx.T.orders; const rng = ctx.rng.orders;
  const len = ctx.T.shifts[s.clock.shift].endMin - ctx.T.shifts[s.clock.shift].startMin;
  let n = rng.int(O.poolPerShift[0], O.poolPerShift[1]);
  const rf = 1 - ctx.T.offers.ratingSwing / 2 + ctx.T.offers.ratingSwing * clamp((s.rider.rating - ctx.T.rating.min) / (ctx.T.rating.max - ctx.T.rating.min), 0, 1);
  n = Math.max(1, Math.round(n * weatherOf(ctx).orderBoost * rf));
  const span = len * ctx.T.offers.spawnSpanFrac; const times = []; const sp = O.spawnSpreadMin; let t = ctx.T.offers.firstOfferAtMin;
  for (let i = 0; i < n && t <= span; i++) { times.push(rnd2(t)); t += sp[0] + rng.next() * (sp[1] - sp[0]); }
  s.sched = { spawnAt: times, idx: 0, shiftLen: len };
}

function pickTemplate(ctx, avail) {
  const s = ctx.state; const rng = ctx.rng.orders;
  const ok = ctx.data.orderTemplates.filter((t) => (t.peak === 'any' || t.peak === s.clock.shift) && avail.includes(t.merchantDistrict)
    && (t.merchant ? merchantOf(ctx, t.merchant) : ctx.data.merchants.some((m) => m.district === t.merchantDistrict)));
  return pickWeighted(rng, ok.length ? ok : ctx.data.orderTemplates);
}

/** Build one offer from a template (id or object). Pure w.r.t. state except order counter + orders RNG. */
export function makeOffer(ctx, tpl) {
  const s = ctx.state; const rng = ctx.rng.orders; const T = ctx.T; const avail = availDistricts(ctx);
  const merchant = tpl.merchant ? merchantOf(ctx, tpl.merchant) : rng.pick(ctx.data.merchants.filter((m) => m.district === tpl.merchantDistrict));
  if (!merchant) return null;
  const md = merchant.district;
  let dd = tpl.dropDistrict;
  if (dd === 'same' || dd === 'any') {
    const others = avail.filter((d) => d !== md && ctx.data.buildings.some((b) => b.district === d));
    dd = rng.next() < T.orders.sameDistrictRate || !others.length ? md : rng.pick(others);
  } else if (!avail.includes(dd)) dd = md;
  let bs = ctx.data.buildings.filter((b) => b.district === dd && b.type === tpl.dropBuildingType);
  if (!bs.length) bs = ctx.data.buildings.filter((b) => b.district === dd);
  if (!bs.length) bs = ctx.data.buildings;
  const b = rng.pick(bs);
  const n = rng.int(tpl.dishCount[0], tpl.dishCount[1]); const dishes = [];
  for (let i = 0; i < n; i++) dishes.push(rng.pick(merchant.dishes));
  const floor = rng.int(1, Math.max(1, b.floors)); const door = String(floor * 100 + rng.int(1, Math.max(1, b.unitsPerFloor || 1)));
  const dupe = (b.dupeDoors || []).some((d) => d.floor === floor && d.door === door);
  const mNode = ctx.nav.toNode(merchant.id); const bNode = ctx.nav.toNode(b.id);
  const p = ctx.nav.plan(mNode, bNode, { vehicle: 'ebike', parked: null }, T) || ctx.nav.plan(mNode, bNode, { vehicle: 'walk', parked: null }, T);
  const est = p ? p.min : tpl.estTravelMin;
  const F = T.fee; let fee = tpl.baseFeeCents + Math.round(est * F.distanceCentsPerMin);
  if (dd !== md || est >= F.farTravelMin) fee += F.farBonusCents;
  if (tpl.peak === s.clock.shift) fee = Math.round(fee * F.peakMul);
  if (weatherOf(ctx).rain) fee += F.rainBonusCents;
  fee = clamp(fee, F.grossRangeCents[0], F.grossRangeCents[1]);
  const id = `o_${++s.counters.order}`; const now = s.clock.minute;
  return { id, templateId: tpl.id, merchantId: merchant.id, dropBuildingId: b.id, merchantDistrict: md, dropDistrict: dd, dishes, unit: { floor, door, dupe },
    note: tpl.note || null, status: 'offered', offeredMin: rnd2(now), expiresMin: rnd2(now + T.offers.lifeMin), deadlineMin: null, readyMin: null,
    estMin: rnd2(est), feeCents: fee, tipCents: 0, checked: false, photo: false, reported: false, method: null, route: 'main', eventPool: tpl.eventPool || [],
    merchantStatus: 'idle', forgot: false, wrongItem: false, late: false, acceptedMin: null, pickedMin: null, deliveredMin: null };
}

export function spawnOffer(ctx, tplId) {
  const s = ctx.state;
  const tpl = tplId ? ctx.data.orderTemplates.find((t) => t.id === tplId) : pickTemplate(ctx, availDistricts(ctx));
  if (!tpl) return null; const o = makeOffer(ctx, tpl); if (!o) return null;
  s.orders.offers.push(o); ctx.emit('order:offered', { order: o }); return o;
}

/* ---------- accept ---------- */
export function doAccept(ctx, order) {
  const s = ctx.state; const T = ctx.T; const rng = ctx.rng.prep; const now = s.clock.minute;
  s.orders.offers.splice(s.orders.offers.indexOf(order), 1);
  const fromNode = s.rider.travel ? s.rider.travel.to : s.rider.location.node;
  const mNode = ctx.nav.toNode(order.merchantId); const bNode = ctx.nav.toNode(order.dropBuildingId);
  const toM = ctx.nav.plan(fromNode, mNode, s.rider, T); const mToD = ctx.nav.plan(mNode, bNode, { vehicle: 'ebike', parked: null }, T) || ctx.nav.plan(mNode, bNode, { vehicle: 'walk', parked: null }, T);
  const dishes = order.dishes.map((id) => ctx.data.dishes.find((d) => d.id === id)).filter(Boolean);
  const st = (s.merchants[order.merchantId] || { status: 'idle' }).status; const P = T.prep;
  const M = T.merchant; const xw = M.rushWaitExtraMin;
  const mul = st === 'rush' ? M.rushPrepMul : st === 'busy' ? M.busyPrepMul : 1;
  let prep = 0; for (const d of dishes) prep = Math.max(prep, d.prepMin[0] + rng.next() * (d.prepMin[1] - d.prepMin[0]));
  const pm = (merchantOf(ctx, order.merchantId) || {}).persona; // merchant persona.prepMul (mean ~0.98, so balance-neutral)
  prep = rnd2(prep * mul * (pm && pm.prepMul ? pm.prepMul : 1) + (st === 'rush' ? xw[0] + rng.next() * (xw[1] - xw[0]) : 0));
  order.merchantStatus = st; order.prepMin = prep;
  order.forgot = rng.next() < P.forgetChance * (st === 'rush' ? P.forgetRushMul : 1);
  order.readyMin = order.forgot ? null : rnd2(now + prep);
  const reach = toM ? toM.min : 0; const wait = Math.max(0, prep - reach);
  const est = reach + wait + (mToD ? mToD.min : order.estMin);
  let dl = Math.ceil(est * T.orders.deadlineTravelMul) + T.orders.deadlineExtraMin;
  if (s.clock.day === 1) dl = Math.ceil(dl * T.firstDay.deadlineMul);
  order.totalMin = dl; order.deadlineMin = rnd2(now + dl); order.acceptedMin = rnd2(now); order.status = 'accepted';
  if (s.orders.active.length > 0) order.feeCents += T.fee.multiBonusCents;
  s.orders.active.push(order); s.stats.ordersAccepted++;
  s.eventLog.ordersSinceEvent++; s.eventLog.orderSeq++;
  ctx.emit('order:accepted', { orderId: order.id });
}

/* ---------- travel ---------- */
const refKindOf = (id) => (id.startsWith('mch_') ? 'merchant' : id.startsWith('swap_') ? 'swapStation' : 'building');
/** Start travel to a ref/node. Returns {ok} | {error}. */
export function startTravel(ctx, target) {
  const s = ctx.state; const T = ctx.T; const r = s.rider;
  const toRef = target.kind === 'node' ? null : target.id; const toNode = target.kind === 'node' ? target.id : ctx.nav.toNode(target.id);
  const from = r.location.node;
  if (from === toNode) { arrive(ctx, { toNode, toRef, kind: target.kind }); return { ok: true, instant: true }; }
  const pl = ctx.nav.plan(from, toNode, r, T); if (!pl) return { error: 'unreachable' };
  const g = gear(s, ctx.data); const wx = weatherOf(ctx);
  // route choice of the order being carried to this building
  const carried = toRef && s.orders.active.find((o) => o.dropBuildingId === toRef && o.status === 'carrying');
  const route = carried ? carried.route : 'main';
  let mul = 1; let violation = false;
  if (route === 'alley') { mul = T.routes.alleyTimeMul; violation = true; } // 'alley' = wrong-way / shortcut riding: faster, never rewarded (safety loss, fine chance)
  if (g.navHint) mul *= Math.max(0.5, 1 - 0.05 * g.navHint);
  const emptyMul = r.battery <= 0 ? T.battery.emptySpeedMul : 1;
  const walkStaminaMul = r.stamina <= 0 ? T.stamina.emptySpeedMul : 1;
  const ride = pl.rideMin / (g.speedMul * wx.speedMul * emptyMul); const walk = pl.walkMin / (wx.speedMul * walkStaminaMul);
  const dur = Math.max(0.1, (ride + walk) * mul + pl.transferMin);
  const ebikeMin = pl.legs.filter((l) => l.mode === 'ebike').reduce((a, l) => a + l.min, 0);
  const cap = g.batteryMax / 100;
  const drainPerMin = dur > 0 ? (ebikeMin * (T.battery.perOrderPct / T.battery.ebikeMinPerOrder) * g.batteryDrainMul * wx.batteryMul / cap) / dur : 0;
  const stamPerMin = dur > 0 ? (pl.walkMin * T.stamina.walkPerMin * g.staminaDrainMul * wx.staminaMul) / dur : 0;
  r.travel = { from, to: toNode, toRef, kind: target.kind, mode: pl.legs[pl.legs.length - 1].mode, route: pl.route, progress: 0, etaMin: rnd2(s.clock.minute + dur), durMin: dur,
    drainPerMin, stamPerMin, endVehicle: pl.endVehicle, parked: pl.parked };
  if (violation) {
    addSafety(ctx, T.routes.alleySafety);
    if (ctx.rng.misc.next() < T.routes.alleyFineChance) addMoney(ctx, -T.routes.alleyFineCents, 'fine');
  }
  if (wx.slipChance > 0 && pl.rideMin > 0 && ctx.rng.misc.next() < wx.slipChance * g.rainSlipMul) { r.travel.durMin += 1; r.travel.etaMin = rnd2(r.travel.etaMin + 1); addSafety(ctx, -1); }
  ctx.emit('rider:travelStart', { from, to: toNode, mode: r.travel.mode });
  return { ok: true, etaMin: r.travel.etaMin };
}

export function arrive(ctx, t) {
  const s = ctx.state; const r = s.rider; const now = s.clock.minute;
  r.location = { kind: 'world', node: t.toNode, ref: t.toRef };
  if (t.endVehicle !== undefined) {
    const changed = t.endVehicle !== r.vehicle; r.vehicle = t.endVehicle; r.parked = t.parked || null;
    if (changed) ctx.emit('rider:modeChanged', { vehicle: r.vehicle });
  }
  r.travel = null;
  const target = { kind: t.toRef ? refKindOf(t.toRef) : 'node', id: t.toRef || t.toNode };
  ctx.emit('rider:arrived', { target });
  let cooking = null;
  if (t.toRef && t.toRef.startsWith('mch_')) {
    for (const o of s.orders.active) {
      if (o.merchantId !== t.toRef || o.status !== 'accepted') continue;
      if (o.readyMin === null) o.readyMin = rnd2(now + ctx.T.prep.forgetNoticeMin * 1 + o.prepMin * 0.6); // forgotten ticket: merchant notices late
      o.status = now >= o.readyMin ? 'ready' : 'cooking';
      if (o.status === 'cooking') cooking = o; else readyNow(ctx, o);
    }
    trigger(ctx, 'wait', cooking || s.orders.active.find((o) => o.merchantId === t.toRef) || null);
  } else if (t.toRef && t.toRef.startsWith('bld_')) trigger(ctx, 'deliver', s.orders.active.find((o) => o.dropBuildingId === t.toRef && o.status === 'carrying') || null);
}

function readyNow(ctx, o) {
  o.wrongItem = ctx.rng.prep.next() < ctx.T.prep.wrongItemChance;
  ctx.emit('order:ready', { orderId: o.id });
}

/* ---------- per-tick simulation ---------- */
export function stepWorld(ctx) {
  const s = ctx.state; const T = ctx.T; const sm = stepMin(T); const r = s.rider;
  const now = s.clock.minute;
  // offers
  const sc = s.sched; const shiftMin = (s.clock.shiftTicks * sm);
  while (sc.idx < sc.spawnAt.length && shiftMin >= sc.spawnAt[sc.idx]) {
    sc.idx++; if (s.orders.offers.length < T.offers.cap) spawnOffer(ctx);
  }
  for (let i = s.orders.offers.length - 1; i >= 0; i--) {
    const o = s.orders.offers[i];
    if (now >= o.expiresMin) { s.orders.offers.splice(i, 1); ctx.emit('order:offerExpired', { orderId: o.id }); }
  }
  // merchants status refresh once per game minute
  if (s.clock.shiftTicks % Math.round(1 / sm) === 0) refreshMerchants(ctx);
  // active orders: ready, late, cancel
  for (let i = s.orders.active.length - 1; i >= 0; i--) {
    const o = s.orders.active[i];
    if ((o.status === 'accepted' || o.status === 'cooking') && o.readyMin !== null && now >= o.readyMin) { o.status = 'ready'; readyNow(ctx, o); }
    if (!o.late && now > o.deadlineMin) { o.late = true; s.stats.ordersLate += 0; ctx.emit('order:late', { orderId: o.id }); }
    if (now > o.deadlineMin + T.cancel.graceMin && !(r.busy && r.busy.orderId === o.id)) cancelOrder(ctx, o, 'timeout');
  }
  // rest / battery / stamina
  if (!r.travel && !r.busy) r.stamina = clamp(r.stamina + T.stamina.restPerMin * sm, 0, 100);
  // busy timer
  if (r.busy && now >= r.busy.until) { const b = r.busy; r.busy = null; finishBusy(ctx, b); if (s.phase !== 'shift') return; }
  // travel
  if (r.travel) {
    const tr = r.travel; tr.progress = Math.min(1, tr.progress + sm / tr.durMin);
    r.battery = clamp(r.battery - tr.drainPerMin * sm, 0, 100); r.stamina = clamp(r.stamina - tr.stamPerMin * sm, 0, 100);
    if (tr.progress >= 1) arrive(ctx, { toNode: tr.to, toRef: tr.toRef, kind: tr.kind, endVehicle: tr.endVehicle, parked: tr.parked });
  }
}

export function cancelOrder(ctx, o, reason) {
  const s = ctx.state; const i = s.orders.active.indexOf(o); if (i >= 0) s.orders.active.splice(i, 1);
  o.status = 'cancelled'; o.cancelReason = reason; archive(ctx, o);
  if (reason === 'timeout') { addRating(ctx, ctx.T.cancel.ratingPenalty); s.stats.ordersLate++; s.dayStats.late++; }
  ctx.emit('order:cancelled', { orderId: o.id, reason });
}

/* ---------- pickup / urge / report / check ---------- */
export function atRef(ctx, ref) { const r = ctx.state.rider; return !r.travel && !r.busy && r.location.ref === ref; }
export function doUrge(ctx, o) {
  const s = ctx.state; const U = ctx.T.urge; const now = s.clock.minute; const rng = ctx.rng.prep;
  const p = o.merchantStatus === 'rush' ? U.rushSuccessChance : U.successChance;
  o.urged = (o.urged || 0) + 1;
  if (rng.next() >= p) return { ok: true, effect: 'ignored' };
  if (o.forgot) { o.forgot = false; o.readyMin = rnd2(Math.min(o.readyMin ?? now + 2, now + 2)); return { ok: true, effect: 'remembered' }; }
  const rem = Math.max(0, o.readyMin - now); o.readyMin = rnd2(now + rem * (1 - U.cutFrac));
  return { ok: true, effect: 'faster' };
}

/* ---------- delivery ---------- */
export function startDeliver(ctx, o, method, contact) {
  const s = ctx.state; const T = ctx.T; const D = T.deliver; const rng = ctx.rng.misc; const b = buildingOf(ctx, o.dropBuildingId); const g = gear(s, ctx.data);
  o.method = method; o.contact = contact || 'none';
  if (method === 'doorstep') o.photo = true;
  let dur = D[method].baseMin;
  const shortcut = s.flags[`shortcut_${b.id}`] ? 0.5 : 1;
  const floors = Math.max(0, o.unit.floor - 1);
  if (b.elevator.type === 'none') { dur += floors * D.stairMinPerFloor * shortcut; s.rider.stamina = clamp(s.rider.stamina - floors * T.stamina.stairPerFloor * g.staminaDrainMul, 0, 100); }
  else dur += (b.elevator.waitMin[0] + rng.next() * (b.elevator.waitMin[1] - b.elevator.waitMin[0])) + floors * D.elevatorPerFloorMin;
  if (o.unit.dupe) dur += D.dupeDoorPenaltyMin / (1 + g.signalBonus);
  if (method === 'handover') {
    const w = D.handover.doorWaitMin; let wait = w[0] + rng.next() * (w[1] - w[0]); if (contact === 'call') wait *= D.handover.callWaitMul;
    dur += wait; if (rng.next() < D.handover.noAnswerChance && contact === 'none') dur += 2;
  }
  s.rider.location = { kind: 'building', id: b.id, floor: o.unit.floor, node: s.rider.location.node, ref: b.id };
  s.rider.busy = { until: rnd2(s.clock.minute + dur), kind: 'deliver', orderId: o.id };
}

function finishBusy(ctx, b) {
  const s = ctx.state;
  if (b.kind === 'deliver') {
    const o = findActive(s, b.orderId);
    s.rider.location = { kind: 'world', node: s.rider.location.node, ref: s.rider.location.ref };
    if (o) settle(ctx, o);
  } else if (b.kind === 'swap') { ctx.emit('battery:swapped', {}); }
}

export function settle(ctx, o) {
  const s = ctx.state; const T = ctx.T; const rng = ctx.rng.misc; const now = s.clock.minute; const g = gear(s, ctx.data);
  const bld = buildingOf(ctx, o.dropBuildingId);
  o.deliveredMin = rnd2(now); const late = now > o.deadlineMin; o.late = late;
  const idx = s.orders.active.indexOf(o); if (idx >= 0) s.orders.active.splice(idx, 1);
  // fee
  let fee = o.feeCents;
  if (late) { const cut = s.clock.day === 1 ? T.late.firstDayCutRate : T.late.feeCutRate; fee = Math.round(fee * (1 - cut)); }
  // regular
  const reg = ctx.data.regulars.find((x) => x.building === bld.id);
  let tipBonus = 0; let forgive = 0;
  if (reg) { const rs = s.regulars[reg.id] || (s.regulars[reg.id] = { met: false, chapter: 0, affinity: 0 }); if (!rs.met) rs.affinity += T.regulars.firstMeetAffinity; rs.met = true; tipBonus = reg.tipBonus; forgive = reg.ratingForgiveness; }
  // tip
  const ratingF = 0.7 + 0.6 * clamp((s.rider.rating - T.rating.min) / (T.rating.max - T.rating.min), 0, 1);
  let tp = (T.tip.chance + g.tipChance + tipBonus * T.regular.tipChancePerUnit) * ratingF * (D(T, o.method).tipMul);
  if (late) tp *= 0.3; if (o.wrongItem && !o.checked) tp = 0;
  let tip = 0; if (rng.next() < tp) tip = rng.int(T.tip.rangeCents[0], T.tip.rangeCents[1]) + tipBonus * T.regulars.tipBonusCentsPerPoint;
  tip += o.tipCents || 0;
  // reviews
  let delta = 0; let why = null;
  const carriedMin = o.pickedMin === null ? 0 : now - o.pickedMin; const cold = T.review.coldMin + 3 * g.heatKeep;
  if (o.wrongItem && !o.checked) { delta = T.rating.bad; why = 'wrong'; }
  else if (T.deliver[o.method] && T.deliver[o.method].missingChance && rng.next() < T.deliver[o.method].missingChance) { delta = T.rating.bad; why = 'missing'; tip = 0; }
  else if (late && rng.next() < T.review.lateBadChance * (o.reported ? 0.5 : 1)) { delta = T.rating.bad; why = 'late'; }
  else if (carriedMin > cold && rng.next() < T.review.coldBadChance) { delta = T.rating.bad; why = 'cold'; }
  if (delta === 0) { // food spill (rain / rough route make it likelier; a box (heatKeep/capacity) steadies the bag)
    const sp = T.spill; const dd = o.dishes.map((id) => ctx.data.dishes.find((x) => x.id === id)).filter(Boolean); const dr = dd.length ? dd.reduce((a, x) => a + (x.spillRisk === undefined ? sp.meanDishRisk : x.spillRisk), 0) / dd.length / sp.meanDishRisk : 1; // per-dish spillRisk, normalised so the season average is unchanged
    const pc = dr * sp.baseChance * (weatherOf(ctx).rain ? sp.rainMul : 1) * (o.route === 'alley' ? sp.roughRouteMul : 1) * g.rainSlipMul / (1 + 0.3 * g.heatKeep);
    if (rng.next() < pc) { delta = sp.ratingDelta; why = 'spill'; tip = Math.max(0, tip - sp.tipLossCents); }
  }
  if (delta < 0 && forgive > 0 && rng.next() < forgive) { delta = 0; why = null; }
  if (delta === 0 && !late && rng.next() < T.review.goodChance) { delta = T.rating.good; why = 'good'; }
  if (delta !== 0) postReview(ctx, o, delta, why);
  o.feeCents = fee; o.tipCents = tip; o.status = late ? 'late' : 'delivered';
  addMoney(ctx, fee + tip, 'delivery'); s.stats.tipsCents += tip; s.dayStats.done++;
  s.stats.ordersDone++; s.stats.ordersToday++;
  if (late) { s.stats.ordersLate++; s.dayStats.late++; } else addSafety(ctx, T.safety.goodDelta);
  archive(ctx, o);
  ctx.emit('order:delivered', { orderId: o.id, onTime: !late, tipCents: tip, feeCents: fee });
  trigger(ctx, 'settle', o);
}
const D = (T, m) => T.deliver[m] || { tipMul: 1 };

export function postReview(ctx, o, delta, why) {
  const s = ctx.state; const id = `rv_${++s.counters.review}`;
  const rv = { id, orderId: o.id, delta, why, appealable: delta < 0, appealed: false, evidence: { checked: !!o.checked, photo: !!o.photo, reported: !!o.reported } };
  s.reviews.push(rv); if (s.reviews.length > ctx.T.history.reviewsKeep) s.reviews.splice(0, s.reviews.length - ctx.T.history.reviewsKeep);
  addRating(ctx, delta); ctx.emit('review:posted', { review: rv });
}

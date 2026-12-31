// Action handlers. Owner: engine. Each handler: (ctx, params) => {ok:true,...} | {ok:false, error:{code,message}}
// ctx = { state, data, rng, emit, T, nav, spawnOffer }
import { clamp, addMoney, findActive, findOffer, secToMin, weatherOf } from './util.js';
import { gear } from './gear.js';
import { doAccept, startTravel, atRef, doUrge, startDeliver, maxCarry } from './orders.js';
import { trigger, chooseOption } from './events.js';
import { beginShift, finishShift, nextDay, appeal, buyEquipment } from './season.js';

export const ERR = { UNKNOWN_ACTION: 'UNKNOWN_ACTION', BAD_PARAMS: 'BAD_PARAMS', BAD_PHASE: 'BAD_PHASE', NOT_FOUND: 'NOT_FOUND', NOT_ALLOWED: 'NOT_ALLOWED', NOT_IMPLEMENTED: 'NOT_IMPLEMENTED', INSUFFICIENT: 'INSUFFICIENT' };
export const fail = (code, message) => ({ ok: false, error: { code, message } });
const needStr = (v) => typeof v === 'string' && v.length > 0;
const shiftOnly = (ctx) => (ctx.state.phase === 'shift' ? null : fail(ERR.BAD_PHASE, `requires phase shift (is ${ctx.state.phase})`));
const free = (ctx) => (ctx.state.rider.busy ? fail(ERR.NOT_ALLOWED, 'rider is busy') : null);
const getActive = (ctx, id) => { if (!needStr(id)) return [null, fail(ERR.BAD_PARAMS, 'orderId required')]; const o = findActive(ctx.state, id); return o ? [o, null] : [null, fail(ERR.NOT_FOUND, `no active order ${id}`)]; };
const atMerchantOf = (ctx, o) => atRef(ctx, o.merchantId);

export const ACTIONS = {
  startShift(ctx) {
    if (ctx.state.phase !== 'idle') return fail(ERR.BAD_PHASE, 'startShift requires phase idle');
    beginShift(ctx); return { ok: true };
  },
  endShift(ctx) { const e = shiftOnly(ctx); if (e) return e; finishShift(ctx); return { ok: true }; },
  pause(ctx, p) {
    if (typeof p.paused !== 'boolean') return fail(ERR.BAD_PARAMS, 'paused:boolean required');
    ctx.state.paused = p.paused; return { ok: true };
  },
  acceptOrder(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e;
    if (!needStr(p.orderId)) return fail(ERR.BAD_PARAMS, 'orderId required');
    const o = findOffer(ctx.state, p.orderId); if (!o) return fail(ERR.NOT_FOUND, `no offer ${p.orderId}`);
    if (ctx.state.orders.active.length >= maxCarry(ctx)) return fail(ERR.NOT_ALLOWED, 'carrying max orders');
    doAccept(ctx, o); trigger(ctx, 'accept', o); return { ok: true };
  },
  skipOrder(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e;
    const s = ctx.state; const o = needStr(p.orderId) ? findOffer(s, p.orderId) : null; if (!o) return fail(ERR.NOT_FOUND, 'no such offer');
    s.orders.offers.splice(s.orders.offers.indexOf(o), 1); ctx.emit('order:skipped', { orderId: o.id }); return { ok: true };
  },
  moveTo(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const b = free(ctx); if (b) return b;
    const t = p.target; if (!t || !['merchant', 'building', 'swapStation', 'node'].includes(t.kind) || !needStr(t.id)) return fail(ERR.BAD_PARAMS, 'target:{kind,id} required');
    const s = ctx.state; if (s.rider.travel) return fail(ERR.NOT_ALLOWED, 'already travelling');
    if (t.kind === 'merchant' && !ctx.nav.mById.has(t.id)) return fail(ERR.NOT_FOUND, 'unknown merchant');
    if (t.kind === 'building' && !ctx.nav.bById.has(t.id)) return fail(ERR.NOT_FOUND, 'unknown building');
    if (t.kind === 'swapStation' && !ctx.nav.swapRefs.includes(t.id)) return fail(ERR.NOT_FOUND, 'unknown swap station');
    const r = startTravel(ctx, t); if (r.error) return fail(ERR.NOT_ALLOWED, r.error);
    if (!r.instant) trigger(ctx, 'travel', s.orders.active.find((o) => o.status === 'carrying') || null);
    return { ok: true, etaMin: r.etaMin };
  },
  urge(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const [o, er] = getActive(ctx, p.orderId); if (er) return er;
    if (!atMerchantOf(ctx, o) || (o.status !== 'cooking' && o.status !== 'accepted')) return fail(ERR.NOT_ALLOWED, 'not waiting at merchant');
    return doUrge(ctx, o);
  },
  report(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const [o, er] = getActive(ctx, p.orderId); if (er) return er;
    if (!atMerchantOf(ctx, o) || (o.status !== 'cooking' && o.status !== 'accepted')) return fail(ERR.NOT_ALLOWED, 'not waiting at merchant');
    o.reported = true; return { ok: true };
  },
  checkTicket(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const [o, er] = getActive(ctx, p.orderId); if (er) return er;
    if (!atMerchantOf(ctx, o) || o.status !== 'ready') return fail(ERR.NOT_ALLOWED, 'order not ready at merchant');
    if (o.checked) return { ok: true, wrong: false, already: true };
    o.checked = true;
    if (o.wrongItem) { o.wrongItem = false; o.status = 'cooking'; o.readyMin = Math.round((ctx.state.clock.minute + ctx.T.prep.wrongItemFixMin) * 100) / 100; return { ok: true, wrong: true }; }
    return { ok: true, wrong: false };
  },
  pickup(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const b = free(ctx); if (b) return b; const [o, er] = getActive(ctx, p.orderId); if (er) return er;
    if (!atMerchantOf(ctx, o)) return fail(ERR.NOT_ALLOWED, 'not at merchant');
    if (o.status !== 'ready') return fail(ERR.NOT_ALLOWED, 'food not ready');
    o.status = 'carrying'; o.pickedMin = ctx.state.clock.minute; ctx.emit('order:pickedUp', { orderId: o.id });
    trigger(ctx, 'pickup', o); return { ok: true };
  },
  leaveMerchant(ctx, p) { // leave without food; the order stays active, rider can come back
    const e = shiftOnly(ctx); if (e) return e; const [o, er] = getActive(ctx, p.orderId); if (er) return er;
    if (!atMerchantOf(ctx, o)) return fail(ERR.NOT_ALLOWED, 'not at merchant');
    if (o.status === 'carrying') return fail(ERR.NOT_ALLOWED, 'already carrying');
    ctx.state.rider.location = { ...ctx.state.rider.location, ref: null }; return { ok: true };
  },
  chooseRoute(ctx, p) {
    const e = shiftOnly(ctx); const [o, er] = e ? [null, e] : getActive(ctx, p.orderId); if (er) return er;
    if (!['main', 'alley', 'walk'].includes(p.route)) return fail(ERR.BAD_PARAMS, 'route main|alley|walk'); o.route = p.route; return { ok: true };
  },
  chooseVehicle(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const b = free(ctx); if (b) return b; const s = ctx.state; const r = s.rider;
    if (!['ebike', 'bike', 'walk'].includes(p.vehicle)) return fail(ERR.BAD_PARAMS, 'vehicle ebike|bike|walk');
    if (r.travel) return fail(ERR.NOT_ALLOWED, 'travelling');
    if (p.vehicle === r.vehicle) return { ok: true };
    if (p.vehicle === 'walk') return park(ctx);
    if (r.vehicle === 'walk') return retrieve(ctx, p.vehicle);
    if (r.parked) return fail(ERR.NOT_ALLOWED, 'another vehicle is parked');
    r.vehicle = p.vehicle; ctx.emit('rider:modeChanged', { vehicle: r.vehicle }); return { ok: true };
  },
  parkSwap(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const b = free(ctx); if (b) return b;
    if (ctx.state.rider.travel) return fail(ERR.NOT_ALLOWED, 'travelling');
    if (p.mode === 'park') return park(ctx);
    if (p.mode === 'retrieve') return retrieve(ctx, null);
    return fail(ERR.BAD_PARAMS, "mode 'park'|'retrieve'");
  },
  swapBattery(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const b = free(ctx); if (b) return b; const s = ctx.state; const r = s.rider;
    if (!needStr(p.stationId) || !ctx.nav.swapRefs.includes(p.stationId)) return fail(ERR.NOT_FOUND, 'unknown station');
    if (r.travel || r.location.ref !== p.stationId) return fail(ERR.NOT_ALLOWED, 'not at the station');
    const cost = ctx.T.battery.swapCostCents; if (r.moneyCents < cost) return fail(ERR.INSUFFICIENT, 'not enough money');
    addMoney(ctx, -cost, 'swap'); r.battery = 100;
    r.busy = { until: Math.round((s.clock.minute + secToMin(ctx.T, ctx.T.battery.swapSec * (gear(s, ctx.data).swapMul ?? 1))) * 100) / 100, kind: 'swap' };
    return { ok: true };
  },
  deliver(ctx, p) {
    const e = shiftOnly(ctx); if (e) return e; const b = free(ctx); if (b) return b; const [o, er] = getActive(ctx, p.orderId); if (er) return er;
    if (!['handover', 'doorstep', 'locker', 'guardroom'].includes(p.method)) return fail(ERR.BAD_PARAMS, 'method handover|doorstep|locker|guardroom');
    if (p.contact !== undefined && !['bell', 'call', 'none'].includes(p.contact)) return fail(ERR.BAD_PARAMS, 'contact bell|call|none');
    if (o.status !== 'carrying') return fail(ERR.NOT_ALLOWED, 'not carrying this order');
    if (!atRef(ctx, o.dropBuildingId)) return fail(ERR.NOT_ALLOWED, 'not at the drop building');
    const bld = ctx.nav.bById.get(o.dropBuildingId); if (!bld.deliveries.includes(p.method)) return fail(ERR.NOT_ALLOWED, 'method not available here');
    startDeliver(ctx, o, p.method, p.contact || 'none'); return { ok: true };
  },
  chooseEventOption(ctx, p) {
    if (ctx.state.phase !== 'event') return fail(ERR.BAD_PHASE, 'no event open');
    const er = chooseOption(ctx, p.instanceId, p.optionId); return er ? fail(er.code, er.message) : { ok: true };
  },
  appeal(ctx, p) {
    if (ctx.state.phase !== 'idle' && ctx.state.phase !== 'dayEnd') return fail(ERR.BAD_PHASE, 'appeal in idle/dayEnd');
    const er = appeal(ctx, p.reviewId); if (er) return fail(er.code, er.message);
    return { ok: true, success: ctx.state.reviews.find((r) => r.id === p.reviewId).appealSuccess };
  },
  buyEquipment(ctx, p) {
    if (ctx.state.phase !== 'dayEnd') return fail(ERR.BAD_PHASE, 'shop opens at dayEnd');
    const er = buyEquipment(ctx, p.equipmentId); return er ? fail(er.code, er.message) : { ok: true };
  },
  nextDay(ctx) {
    if (ctx.state.phase !== 'dayEnd') return fail(ERR.BAD_PHASE, 'nextDay requires dayEnd');
    nextDay(ctx); return { ok: true };
  },
};

function park(ctx) {
  const r = ctx.state.rider; if (r.vehicle === 'walk') return fail(ERR.NOT_ALLOWED, 'already on foot');
  if (!ctx.nav.parkSpots.includes(r.location.node) && ctx.nav.world) return fail(ERR.NOT_ALLOWED, 'not a park spot');
  r.parked = { vehicle: r.vehicle, node: r.location.node }; r.vehicle = 'walk';
  r.busy = { until: Math.round((ctx.state.clock.minute + secToMin(ctx.T, ctx.T.modeSwitch.parkSec)) * 100) / 100, kind: 'park' };
  ctx.emit('rider:modeChanged', { vehicle: 'walk' }); return { ok: true };
}
function retrieve(ctx, vehicle, silent) {
  const r = ctx.state.rider;
  if (!r.parked) return fail(ERR.NOT_ALLOWED, 'no parked vehicle');
  if (vehicle && r.parked.vehicle !== vehicle) return fail(ERR.NOT_ALLOWED, 'parked vehicle differs');
  if (r.parked.node !== r.location.node) return fail(ERR.NOT_ALLOWED, 'vehicle is parked elsewhere; moveTo it (auto walks back)');
  r.vehicle = r.parked.vehicle; r.parked = null;
  r.busy = { until: Math.round((ctx.state.clock.minute + secToMin(ctx.T, ctx.T.modeSwitch.retrieveSec)) * 100) / 100, kind: 'park' };
  ctx.emit('rider:modeChanged', { vehicle: r.vehicle }); return { ok: true };
}

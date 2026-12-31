// In-shift screens: HUD, phone (order cards), action sheet (merchant / route / deliver), event dialog. Owner: ui.
// `u` is the UI controller (see ui.js): { k, M, data, st (view state), act(action), goal, balance }.
import { tr, t } from '../i18n/i18n.js';
import { fmtMoney, fmtClock, fmtSigned, fit, clamp, W } from './kit.js';
import { drawIllustration } from './illustration.js';

export const HUD_H = 30;
export const PHONE = { x: 322, y: HUD_H + 2, w: 156, h: 236 };
export const SHEET = { x: 4, y: 164, w: 314, h: 102 };

/** Safe area (logical px) not covered by the permanent UI during a shift; the renderer may center its camera here. */
export function safeArea(phoneOpen, hasSheet) {
  return { x: 0, y: HUD_H, w: phoneOpen ? PHONE.x : W, h: hasSheet ? SHEET.y - HUD_H : 270 - HUD_H };
}

const orderTotalMin = (u, o) => Math.max(10, o.totalMin || 35);
const remainMin = (state, o) => o.deadlineMin - state.clock.minute;

// ---------------------------------------------------------------- HUD
export function drawHud(u, s) {
  const { k, M } = u; const r = s.rider; const c = k.c;
  k.rect(0, 0, W, HUD_H, c.fill); k.rect(0, HUD_H - 1, W, 1, c.line);
  const shiftName = t('shift.' + s.clock.shift);
  k.text(t('hud.daytime', { day: s.clock.day, days: u.balance.season.days, shift: shiftName }), 4, 1, { color: c.accent });
  const wx = M.weatherName(s.weather); const veh = t('veh.' + r.vehicle);
  k.text(`${wx} ${veh}`, 4 + 150, 1, { color: c.text });
  k.text(`${t('hud.money')} ${fmtMoney(r.moneyCents)}`, 340, 1, { color: c.text, align: 'r' });
  k.text(`${t('hud.rating')} ${(r.rating / 100).toFixed(2)}`, 420, 1, { color: c.text, align: 'r' });
  k.btn('hud.menu', t('hud.menu'), 426, 1, 52, 13, () => u.openSettings(), { hot: 'Escape' });
  // row 2: shift time bar, battery, stamina, goal
  const sh = M.shiftLen(s); const span = sh.endMin - sh.startMin;
  const tf = s.phase === 'idle' ? 0 : clamp((s.clock.minute - sh.startMin) / span, 0, 1);
  k.bar(4, 15, 150, 12, tf, 'accent', `${fmtClock(s.clock.minute)}`);
  const bat = r.battery / 100;
  k.bar(160, 15, 74, 12, bat, bat > 0.5 ? 'good' : bat > 0.2 ? 'warn' : 'bad', `${t('hud.battery')} ${Math.round(r.battery)}`);
  const sta = r.stamina / 100;
  k.bar(240, 15, 74, 12, sta, sta > 0.5 ? 'good' : sta > 0.2 ? 'warn' : 'bad', `${t('hud.stamina')} ${Math.round(r.stamina)}`);
  k.bar(320, 15, 100, 12, r.moneyCents / u.balance.season.goalCents, 'accent', t('hud.goal', { pct: Math.min(999, Math.round((100 * r.moneyCents) / u.balance.season.goalCents)) }));
  const snd = u.settings.muted ? 'hud.snd.off' : 'hud.snd.on';
  k.btn('hud.mute', t(snd), 426, 15, 52, 12, () => u.toggleMute());
}

// ---------------------------------------------------------------- order card
function cardLines(u, o) {
  const { M } = u;
  const mer = M.merchantName(o.merchantId);
  const dishes = (o.dishes || []).map((d) => M.dishName(d)).join(' / ');
  const unit = o.unit ? t('card.unit', { floor: o.unit.floor, door: o.unit.door }) : '';
  return { mer, dishes, addr: `${M.buildingName(o.dropBuildingId)} ${unit}`.trim() };
}

/** Order card of height 80 at (x,y,w=148). mode 'offer' | 'active' */
function orderCard(u, s, o, x, y, w, mode, idx) {
  const { k, M } = u; const c = k.c; const h = 86;
  const focus = mode === 'active' && u.st.focus === o.id;
  k.panel(x, y, w, h, { fill: c.fill2, line: focus ? c.accent : c.line });
  const L = cardLines(u, o);
  k.text(fit(L.mer, w - 48), x + 3, y + 1, { color: c.accent });
  k.text(fmtMoney(o.feeCents), x + w - 3, y + 1, { align: 'r' });
  k.text(fit(L.dishes, w - 6), x + 3, y + 14, { color: c.text });
  k.text(fit(L.addr, w - 6), x + 3, y + 27, { color: c.dim });
  const d = M.orderDistance(o);
  const dtxt = d ? (d.cross ? t('card.far', { n: d.tiles }) : t('card.dist', { n: d.tiles })) : '';
  const note = o.note ? tr(o.note) : '';
  k.text(fit(note ? `${dtxt} ${note}` : dtxt, w - 6), x + 3, y + 40, { color: c.dim });
  // deadline bar
  const rem = remainMin(s, o); const tot = orderTotalMin(u, o); const f = rem / tot; const kind = k.urgency(f);
  const lab = rem > 0 ? t('card.left', { n: Math.ceil(rem) }) : t('card.late');
  k.bar(x + 3, y + 55, w - 6, 11, f, kind, lab);
  if (mode === 'offer') {
    const full = s.orders.active.length >= u.balance.orders.maxCarry;
    k.btn(`btn.accept.${idx}`, t('btn.accept'), x + 3, y + 68, 66, 16, () => u.act({ type: 'acceptOrder', orderId: o.id }), { kind: 'primary', enabled: !full, hot: idx === 0 ? 'KeyA' : undefined });
    k.btn(`btn.skip.${idx}`, t('btn.skip'), x + 73, y + 68, 66, 16, () => u.act({ type: 'skipOrder', orderId: o.id }), { hot: idx === 0 ? 'KeyS' : undefined });
  } else {
    k.btn(`btn.focus.${idx}`, t('btn.select'), x + 3, y + 68, 44, 16, () => { u.st.focus = o.id; }, { on: focus });
    k.btn(`btn.nav.${idx}`, t('btn.nav'), x + 51, y + 68, 44, 16, () => u.navTo(o), {});
    k.btn(`btn.call.${idx}`, t('btn.call'), x + 99, y + 68, 44, 16, () => { u.st.contact = 'call'; u.toast(t('toast.call')); }, { on: u.st.contact === 'call' });
  }
}

// ---------------------------------------------------------------- phone
export function drawPhone(u, s) {
  const { k } = u; const c = k.c; const st = u.st;
  if (!st.phoneOpen) {
    const n = s.orders.offers.length;
    const flash = n > 0 && st.flashNew && k.motion() && Math.floor(k.now / 400) % 2 === 0;
    k.btn('phone.open', t('phone.open', { n }), 400, HUD_H + 2, 78, 16, () => { st.phoneOpen = true; st.flashNew = false; }, { hot: 'KeyP', kind: flash ? 'primary' : 'normal' });
    return;
  }
  const { x, y, w, h } = PHONE;
  k.panel(x, y, w, h, { fill: c.fill });
  k.blocker(x, y, w, h);
  const no = s.orders.offers.length; const na = s.orders.active.length;
  k.btn('phone.tab.offers', t('phone.tab.offers', { n: no }), x + 3, y + 3, 62, 16, () => { st.phoneTab = 'offers'; st.phonePage = 0; }, { on: st.phoneTab === 'offers' });
  k.btn('phone.tab.active', t('phone.tab.active', { n: na, max: u.balance.orders.maxCarry }), x + 68, y + 3, 64, 16, () => { st.phoneTab = 'active'; st.phonePage = 0; }, { on: st.phoneTab === 'active' });
  k.btn('phone.close', 'x', x + 135, y + 3, 18, 16, () => { st.phoneOpen = false; });
  const list = st.phoneTab === 'offers' ? s.orders.offers : s.orders.active;
  const per = 2; const pages = Math.max(1, Math.ceil(list.length / per));
  st.phonePage = clamp(st.phonePage, 0, pages - 1);
  if (!list.length) k.para(t(st.phoneTab === 'offers' ? 'phone.empty.offers' : 'phone.empty.active'), x + 6, y + 30, w - 12, { color: c.dim });
  list.slice(st.phonePage * per, st.phonePage * per + per).forEach((o, i) => orderCard(u, s, o, x + 4, y + 22 + i * 90, w - 8, st.phoneTab === 'offers' ? 'offer' : 'active', st.phonePage * per + i));
  if (pages > 1) {
    k.btn('phone.prev', '<', x + 3, y + h - 18, 30, 16, () => { st.phonePage = Math.max(0, st.phonePage - 1); }, { enabled: st.phonePage > 0 });
    k.text(`${st.phonePage + 1}/${pages}`, x + (w >> 1), y + h - 17, { align: 'c', color: c.dim });
    k.btn('phone.next', '>', x + w - 33, y + h - 18, 30, 16, () => { st.phonePage = Math.min(pages - 1, st.phonePage + 1); }, { enabled: st.phonePage < pages - 1 });
  }
}

// ---------------------------------------------------------------- action sheet
export function focusOrder(u, s) {
  const act = s.orders.active; if (!act.length) return null;
  return act.find((o) => o.id === u.st.focus) || act[0];
}

function ticket(u, o, x, y, w, h, shown) {
  const { k } = u; const c = k.c;
  k.rect(x, y, w, h, c.text); k.frame(x, y, w, h, c.line);
  k.text(t('ticket.title'), x + (w >> 1), y + 1, { align: 'c', color: c.bg });
  k.text(`#${o.id}`, x + 3, y + 14, { color: c.bg });
  let cy = y + 26;
  const counts = {}; (o.dishes || []).forEach((d) => { counts[d] = (counts[d] || 0) + 1; });
  for (const [d, n] of Object.entries(counts)) { if (cy > y + h - 14) break; k.text(fit(`${shown ? 'v' : '?'} ${u.M.dishName(d)} x${n}`, w - 6), x + 3, cy, { color: c.bg }); cy += 13; }
  if (o.unit) k.text(`${o.unit.floor}F ${o.unit.door}`, x + 3, y + h - 14, { color: c.bg });
}

export function drawSheet(u, s) {
  const { k, M } = u; const c = k.c; const { x, y, w, h } = SHEET;
  const act = s.orders.active; if (!act.length) return null;
  const o = focusOrder(u, s); if (!o) return null;
  k.panel(x, y, w, h);
  k.blocker(x, y, w, h);
  // tabs: one per carried order
  act.forEach((a, i) => {
    const tw = 100; const rem = remainMin(s, a) / orderTotalMin(u, a);
    k.btn(`sheet.tab.${i}`, M.merchantName(a.merchantId), x + 3 + i * (tw + 3), y + 3, tw, 15, () => { u.st.focus = a.id; }, { on: a.id === o.id, hot: `Digit${i + 1}` });
    k.rect(x + 3 + i * (tw + 3) + 2, y + 17, Math.round((tw - 4) * clamp(rem, 0, 1)), 2, k.sem(k.urgency(rem)));
  });
  const stage = M.stage(o, s, u.st.arrived);
  const by = y + 22; const bh = h - 24;
  const L = cardLines(u, o);
  if (stage === 'toMerchant') {
    k.text(t('sheet.goMerchant', { name: L.mer }), x + 6, by, { color: c.accent });
    k.para(t('sheet.goMerchant.hint'), x + 6, by + 16, 170, { color: c.dim });
    k.btn('btn.go', t('btn.goMerchant'), x + 190, by, 118, 20, () => u.navTo(o), { kind: 'primary', hot: 'KeyG' });
    vehicleRow(u, s, x + 6, by + 48);
    swapRow(u, s, x + 190, by + 26, 118);
  } else if (stage === 'atMerchant') {
    merchantPanel(u, s, o, x + 4, by, w - 8, bh);
  } else if (stage === 'carry') {
    routePanel(u, s, o, x + 4, by, w - 8, bh);
  } else if (stage === 'travel') {
    travelPanel(u, s, o, x + 4, by, w - 8, bh);
  } else if (stage === 'atDrop') {
    deliverPanel(u, s, o, x + 4, by, w - 8, bh);
  }
  return stage;
}

function vehicleRow(u, s, x, y) {
  const { k } = u;
  k.text(t('sheet.vehicle'), x, y, { color: k.c.dim });
  ['ebike', 'bike', 'walk'].forEach((v, i) => k.btn(`btn.veh.${v}`, t('veh.' + v), x + 44 + i * 42, y - 2, 40, 16, () => u.act({ type: 'chooseVehicle', vehicle: v }), { on: s.rider.vehicle === v }));
}
function swapRow(u, s, x, y, w) {
  const { k, M } = u; const at = M.riderAt(s, u.st.arrived);
  const atSwap = at && at.kind === 'swapStation';
  if (atSwap) k.btn('btn.swap', t('btn.swap', { cost: (u.balance.battery.swapCostCents / 100).toFixed(0) }), x, y, w, 18, () => u.act({ type: 'swapBattery', stationId: at.id }), { hot: 'KeyB' });
  else { const n = M.nearestSwap(s); k.btn('btn.toSwap', t('btn.toSwap'), x, y, w, 18, () => n && u.act({ type: 'moveTo', target: { kind: 'swapStation', id: n.ref } }), { enabled: !!n }); }
}

function merchantPanel(u, s, o, x, y, w, h) {
  const { k } = u; const c = k.c;
  ticket(u, o, x, y, 96, h - 2, o.checked);
  const bx = x + 102;
  const ready = o.status === 'ready'; const rem = Math.max(0, o.readyMin - s.clock.minute);
  k.text(ready ? t('merchant.ready') : t('merchant.cooking', { n: Math.ceil(rem) }), bx, y, { color: ready ? k.sem('good') : c.accent });
  const msg = o.checked ? t('merchant.checked') : o.reported ? t('merchant.reported') : t('merchant.hint');
  k.text(fit(msg, w - 104), bx, y + 14, { color: c.dim });
  const bw = 60; const bh = 18; const r1 = y + 32; const r2 = y + 53;
  k.btn('btn.urge', t('btn.urge'), bx, r1, bw, bh, () => u.act({ type: 'urge', orderId: o.id }), { hot: 'KeyU' });
  k.btn('btn.report', t('btn.report'), bx + bw + 4, r1, bw, bh, () => u.act({ type: 'report', orderId: o.id }), { enabled: !o.reported });
  k.btn('btn.check', t('btn.check'), bx + (bw + 4) * 2 - 0, r1, 44, bh, () => u.act({ type: 'checkTicket', orderId: o.id }), { enabled: !o.checked, hot: 'KeyC' });
  k.btn('btn.pickup', t('btn.pickup'), bx, r2, 2 * bw + 4, bh, () => u.act({ type: 'pickup', orderId: o.id }), { kind: 'primary', enabled: ready, hot: 'KeyE' });
  k.btn('btn.leave', t('btn.leave'), bx + 2 * bw + 8, r2, 44, bh, () => u.act({ type: 'leaveMerchant', orderId: o.id }));
}

function routePanel(u, s, o, x, y, w, h) {
  const { k, M } = u; const c = k.c;
  k.text(t('sheet.deliverTo', { name: M.buildingName(o.dropBuildingId) }), x + 2, y, { color: c.accent });
  k.text(t('sheet.route'), x + 2, y + 17, { color: c.dim });
  ['main', 'alley', 'walk'].forEach((rt, i) => k.btn(`btn.route.${rt}`, t('route.' + rt), x + 46 + i * 52, y + 15, 50, 16, () => u.act({ type: 'chooseRoute', orderId: o.id, route: rt }), { on: o.route === rt }));
  vehicleRow(u, s, x + 2, y + 38);
  const parkMode = s.rider.parked ? 'retrieve' : 'park';
  k.btn('btn.park', t(parkMode === 'park' ? 'btn.park' : 'btn.retrieve'), x + 2, y + 54, 90, 16, () => u.act({ type: 'parkSwap', mode: parkMode }));
  k.btn('btn.route.go', t('btn.goDrop'), x + 200, y + 15, 106, 24, () => u.goDrop(o), { kind: 'primary', hot: 'KeyG' });
  swapRow(u, s, x + 200, y + 44, 106);
}

function travelPanel(u, s, o, x, y, w, h) {
  const { k } = u; const tr_ = s.rider.travel; const c = k.c;
  k.text(t('sheet.travelling', { mode: t('veh.' + (tr_.mode || s.rider.vehicle)) }), x + 2, y, { color: c.accent });
  k.bar(x + 2, y + 18, w - 4, 14, tr_.progress, 'accent', t('sheet.eta', { n: Math.max(0, Math.ceil(tr_.etaMin || 0)) }));
  k.para(t('sheet.travel.hint'), x + 2, y + 38, w - 4, { color: c.dim, maxH: 28 });
}

function deliverPanel(u, s, o, x, y, w, h) {
  const { k, M } = u; const c = k.c; const b = M.buildings.get(o.dropBuildingId);
  const allowed = new Set((b && b.deliveries) || ['handover', 'doorstep']);
  const unit = o.unit ? t('card.unit', { floor: o.unit.floor, door: o.unit.door }) : '';
  k.text(fit(`${M.buildingName(o.dropBuildingId)} ${unit}`, w - 4), x + 2, y, { color: c.accent });
  if (b) k.text(fit(t('bld.info', { floors: b.floors, elev: t('elev.' + (b.elevator ? b.elevator.type : 'none')) }), w - 4), x + 2, y + 14, { color: c.dim });
  const opts = [
    ['bell', 'handover', 'bell', 'KeyD'], ['call', 'handover', 'call', undefined], ['door', 'doorstep', 'none', undefined],
    ['locker', 'locker', 'none', undefined], ['guard', 'guardroom', 'none', undefined],
  ];
  const bw = 100; const bh = 17;
  opts.forEach(([id, method, contact, hot], i) => {
    const col = i % 3; const row = Math.floor(i / 3);
    k.btn(`btn.deliver.${id}`, t('deliver.' + id), x + 2 + col * (bw + 4), y + 30 + row * (bh + 4), bw, bh, () => u.act({ type: 'deliver', orderId: o.id, method, contact }), { enabled: allowed.has(method), kind: id === 'bell' ? 'primary' : 'normal', hot });
  });
  k.text(t('deliver.photo'), x + 2 + 2 * (bw + 4), y + 56, { color: c.dim });
}

// ---------------------------------------------------------------- event dialog
export function effectHints(effects) {
  const out = [];
  for (const e of effects || []) {
    if (e.k === 'rating' && e.d) out.push(t('fx.rating', { v: fmtSigned(e.d / 100, 2) }));
    else if (e.k === 'tip' && e.d) out.push(t('fx.tip', { v: fmtSigned(e.d / 100, 2) }));
    else if (e.k === 'money' && e.d) out.push(t('fx.money', { v: fmtSigned(e.d / 100, 2) }));
    else if (e.k === 'timeMin' && e.d) out.push(t('fx.time', { v: fmtSigned(e.d) }));
    else if (e.k === 'stamina' && e.d) out.push(t('fx.stamina', { v: fmtSigned(e.d) }));
    else if (e.k === 'battery' && e.d) out.push(t('fx.battery', { v: fmtSigned(e.d) }));
  }
  return out;
}

export function drawEvent(u, s) {
  const { k } = u; const c = k.c; const ev = s.event; if (!ev) return;
  const card = u.M.eventCard(ev.cardId);
  k.rect(0, 0, W, 270, c.bg); // opaque backdrop: no alpha allowed
  k.panel(16, 8, 448, 254, { title: card ? tr(card.title) : ev.cardId });
  k.blocker(0, 0, W, 270, true);
  drawIllustration(k, card ? card.illustration || card.id : ev.cardId, 24, 28, 128, 96);
  const h = k.para(card ? tr(card.text) : '', 160, 26, 296, { scalable: true, maxH: 100 });
  const opts = (card && card.options) || [{ id: 'x', label: { zh: t('btn.continue'), en: t('btn.continue') }, effects: [] }];
  const top = 130; const oh = opts.length > 2 ? 40 : 46;
  opts.forEach((op, i) => {
    const yy = top + i * (oh + 3);
    const hint = effectHints(op.effects).join('  ');
    k.btn(`event.opt.${op.id}`, `${i + 1}. ${tr(op.label)}`, 24, yy, 432, oh, () => u.chooseOption(ev, card, op), { hot: `Digit${i + 1}`, align: 'l', top: true });
    k.text(fit(hint || t('fx.none'), 420), 30, yy + oh - 14, { color: c.accent });
  });
  void h;
}

export function drawEventResult(u, res) {
  const { k } = u; const c = k.c;
  k.rect(0, 0, W, 270, c.bg);
  k.panel(60, 40, 360, 190, { title: res.card ? tr(res.card.title) : '' });
  k.blocker(0, 0, W, 270, true);
  drawIllustration(k, res.card ? res.card.illustration || res.card.id : 'x', 68, 60, 96, 72);
  k.text(tr(res.opt.label), 172, 60, { color: c.accent });
  k.para(res.opt.result ? tr(res.opt.result) : '', 172, 76, 240, { scalable: true, maxH: 70 });
  const hints = effectHints(res.opt.effects).join('  ');
  k.text(fit(hints || t('fx.none'), 340), 68, 150, { color: c.accent });
  k.btn('event.continue', t('btn.continue'), 170, 198, 140, 22, () => u.dismissResult(), { kind: 'primary', hot: 'Enter' });
}

// UI mock engine: implements the CONTRACT section 2/3 API surface closely enough to click through a whole season.
// Owner: ui. NOT the real engine: no balance fidelity, only state-shape + action/event fidelity so UI work does not wait on engine.
// Usable in the browser (?mock=1) and in Node (tests/ui). Uses its own tiny seeded RNG; never touches Math.random.

const SAVE_VERSION = 1;
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const strSeed = (s) => { let h = 1; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/**
 * @param {number|string} seed
 * @param {{data:object, maps?:object[], rider?:object, lang?:string, save?:object, speed?:number, days?:number}} opts
 *   speed: game-time multiplier (default 1 = 4 real s per game minute). days: season length override for quick tests.
 */
export function createMockGame(seed, opts = {}) {
  const data = opts.data; const bal = data.balance; const speed = opts.speed || 1; const days = opts.days || bal.season.days;
  let rnd = mulberry(strSeed(seed));
  const nodeOf = new Map(); // ref -> node id
  for (const m of opts.maps || []) for (const n of m.nodes || []) if (n.ref) nodeOf.set(n.ref, n.id);
  const listeners = new Map();
  const emit = (e, p = {}) => { for (const cb of [...(listeners.get(e) || []), ...(listeners.get('*') || [])]) cb(p, e); };
  let idN = 1; const nid = (p) => `${p}_${idN++}`;
  let acc = 0; let offerTimer = 0; let ordersSinceEvent = 0; let offeredThisShift = 0;

  let S = {
    stateVersion: 1, seed: String(seed), phase: 'idle', paused: false,
    clock: { day: 1, shift: 'lunch', shiftTicks: 0, minute: bal.shifts.lunch.startMin, tickCount: 0 },
    rider: { name: (opts.rider && opts.rider.name) || 'Rider', gender: (opts.rider && opts.rider.gender) || 'f', moneyCents: 0, rating: bal.rating.start, safety: 100, battery: 100, stamina: 100, vehicle: 'ebike', parked: null, location: { kind: 'world', node: 'n_laojie_gate' }, travel: null, equipment: [] },
    orders: { offers: [], active: [], history: [] }, weather: (data.weather[0] && data.weather[0].id) || 'wx_sunny', event: null,
    eventLog: { perCard: {}, recentCategories: [], ordersSinceEvent: 0 }, flags: {}, regulars: {}, reviews: [],
    stats: { ordersDone: 0, ordersToday: 0, ordersLate: 0, tipsCents: 0, eventsSeen: 0, daily: [] }, ending: null,
  };
  if (opts.save) { S = JSON.parse(JSON.stringify(opts.save.state)); idN = 1000; }
  if (!S.rider.location.node) S.rider.location = { kind: 'world', node: 'n_laojie_gate' };
  const ok = (extra = {}) => ({ ok: true, ...extra });
  const bad = (code, message) => ({ ok: false, error: { code, message } });
  const find = (list, id) => list.find((o) => o.id === id);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  function spawnOffer() {
    const ms = data.merchants; const bs = data.buildings; if (!ms.length || !bs.length) return;
    const m = pick(ms); const b = pick(bs.filter((x) => x.id !== m.building).length ? bs.filter((x) => x.id !== m.building) : bs);
    const d = m.dishes && m.dishes.length ? [pick(m.dishes)] : [];
    const total = 24 + Math.floor(rnd() * 12);
    const o = {
      id: nid('o'), templateId: 'otpl_mock', merchantId: m.id, dropBuildingId: b.id, merchantDistrict: m.district, dropDistrict: b.district, dishes: d,
      unit: { floor: 1 + Math.floor(rnd() * Math.max(1, Math.min(b.floors, 12))), door: String(100 + Math.floor(rnd() * 400)) },
      note: rnd() < 0.5 ? { zh: '不要香菜，谢谢', en: 'No cilantro, thanks' } : null, status: 'offered', totalMin: total, deadlineMin: S.clock.minute + total,
      readyMin: 0, feeCents: 500 + Math.floor(rnd() * 900), tipCents: 0, checked: false, photo: false, reported: false, method: null, route: 'main', eventPool: [],
    };
    S.orders.offers.push(o); offeredThisShift++; emit('order:offered', { order: o });
  }
  const endShift = () => {
    for (const o of S.orders.active) { o.status = 'late'; S.orders.history.push(o); emit('order:late', { orderId: o.id }); S.stats.ordersLate++; }
    S.orders.active = []; S.orders.offers = []; S.rider.travel = null; offeredThisShift = 0;
    emit('shift:end', { day: S.clock.day, shift: S.clock.shift });
    if (S.clock.shift === 'lunch') { S.clock.shift = 'dinner'; S.clock.minute = bal.shifts.dinner.startMin; S.phase = 'idle'; }
    else { S.phase = 'dayEnd'; const net = S.stats.dayStartMoney !== undefined ? S.rider.moneyCents - S.stats.dayStartMoney : S.rider.moneyCents; S.stats.daily.push({ day: S.clock.day, netCents: net }); emit('day:end', { day: S.clock.day, netCents: net }); }
  };
  const arrive = (target) => {
    const tr = S.rider.travel; S.rider.travel = null;
    if (target.kind === 'building') S.rider.location = { kind: 'building', id: target.id, floor: 1 };
    else { const ref = target.id; S.rider.location = { kind: 'world', node: nodeOf.get(ref) || `n_${ref}` }; }
    if (tr) emit('rider:arrived', { target });
    if (target.kind === 'merchant') for (const o of S.orders.active) if (o.merchantId === target.id && o.status === 'accepted') o.status = S.clock.minute >= o.readyMin ? 'ready' : 'cooking';
  };
  const triggerEvent = () => {
    const c = data.events.filter((e) => (S.eventLog.perCard[e.id] || 0) < 2);
    if (!c.length) return false;
    const card = c[Math.floor(rnd() * c.length)];
    S.eventLog.perCard[card.id] = (S.eventLog.perCard[card.id] || 0) + 1; S.stats.eventsSeen++;
    S.phase = 'event'; S.event = { instanceId: nid('ei'), cardId: card.id, orderId: null }; emit('event:triggered', { instanceId: S.event.instanceId, cardId: card.id });
    return true;
  };

  const A = {
    startShift() { if (S.phase !== 'idle') return bad('BAD_PHASE', 'idle only'); S.phase = 'shift'; S.clock.shiftTicks = 0; S.clock.minute = bal.shifts[S.clock.shift].startMin; if (S.clock.shift === 'lunch') S.stats.dayStartMoney = S.rider.moneyCents; offerTimer = 0; emit('shift:start', { day: S.clock.day, shift: S.clock.shift }); spawnOffer(); return ok(); },
    endShift() { if (S.phase !== 'shift') return bad('BAD_PHASE', 'shift only'); endShift(); return ok(); },
    pause(a) { S.paused = !!a.paused; return ok(); },
    acceptOrder(a) {
      if (S.phase !== 'shift') return bad('BAD_PHASE', ''); const o = find(S.orders.offers, a.orderId); if (!o) return bad('NOT_FOUND', a.orderId);
      if (S.orders.active.length >= bal.orders.maxCarry) return bad('NOT_ALLOWED', 'carry full');
      S.orders.offers = S.orders.offers.filter((x) => x !== o); o.status = 'accepted'; o.deadlineMin = S.clock.minute + o.totalMin; o.readyMin = S.clock.minute + 4 + Math.floor(rnd() * 6); S.orders.active.push(o); emit('order:accepted', { orderId: o.id }); return ok();
    },
    skipOrder(a) { const o = find(S.orders.offers, a.orderId); if (!o) return bad('NOT_FOUND', ''); S.orders.offers = S.orders.offers.filter((x) => x !== o); emit('order:skipped', { orderId: o.id }); return ok(); },
    moveTo(a) {
      if (S.phase !== 'shift') return bad('BAD_PHASE', ''); const t = a.target; if (!t || !t.id) return bad('BAD_PARAMS', 'target');
      emit('rider:travelStart', { from: S.rider.location, to: t, mode: S.rider.vehicle });
      S.rider.travel = { from: S.rider.location.node || S.rider.location.id, to: t, mode: S.rider.vehicle, route: [], progress: 0, etaMin: 3, _total: 3 }; S.rider.location = { kind: 'world', node: 'n_travel' }; return ok();
    },
    urge(a) { const o = find(S.orders.active, a.orderId); if (!o) return bad('NOT_FOUND', ''); if (rnd() < 0.6) o.readyMin -= 2; return ok(); },
    report(a) { const o = find(S.orders.active, a.orderId); if (!o) return bad('NOT_FOUND', ''); if (o.reported) return bad('NOT_ALLOWED', 'already'); o.reported = true; o.deadlineMin += 5; return ok(); },
    checkTicket(a) { const o = find(S.orders.active, a.orderId); if (!o) return bad('NOT_FOUND', ''); o.checked = true; return ok(); },
    pickup(a) { const o = find(S.orders.active, a.orderId); if (!o) return bad('NOT_FOUND', ''); if (o.status !== 'ready') return bad('NOT_ALLOWED', 'not ready'); o.status = 'carrying'; emit('order:pickedUp', { orderId: o.id }); return ok(); },
    leaveMerchant() { return ok(); },
    chooseRoute(a) { const o = find(S.orders.active, a.orderId); if (!o) return bad('NOT_FOUND', ''); o.route = a.route; return ok(); },
    chooseVehicle(a) { S.rider.vehicle = a.vehicle; emit('rider:modeChanged', { vehicle: a.vehicle }); return ok(); },
    parkSwap(a) { S.rider.parked = a.mode === 'park' ? { vehicle: S.rider.vehicle, node: S.rider.location.node } : null; if (a.mode === 'park') S.rider.vehicle = 'walk'; else S.rider.vehicle = 'ebike'; return ok(); },
    swapBattery() { if (S.rider.moneyCents < bal.battery.swapCostCents) return bad('INSUFFICIENT', 'money'); S.rider.moneyCents -= bal.battery.swapCostCents; S.rider.battery = 100; emit('battery:swapped', {}); return ok(); },
    deliver(a) {
      const o = find(S.orders.active, a.orderId); if (!o) return bad('NOT_FOUND', ''); if (o.status !== 'carrying') return bad('NOT_ALLOWED', 'not carrying');
      o.method = a.method; o.photo = a.method === 'doorstep'; const late = S.clock.minute > o.deadlineMin; o.status = late ? 'late' : 'delivered';
      const tip = !late && rnd() < 0.3 ? 100 + Math.floor(rnd() * 300) : 0; o.tipCents = tip;
      const fee = late ? Math.round(o.feeCents / 2) : o.feeCents; S.rider.moneyCents += fee + tip; S.rider.battery = Math.max(0, S.rider.battery - 7);
      S.stats.ordersDone++; S.stats.ordersToday++; S.stats.tipsCents += tip; if (late) S.stats.ordersLate++;
      S.orders.active = S.orders.active.filter((x) => x !== o); S.orders.history.push(o);
      emit('order:delivered', { orderId: o.id, onTime: !late, tipCents: tip, feeCents: fee }); emit('money:changed', { deltaCents: fee + tip });
      if (late || rnd() < 0.15) { const rv = { id: nid('rv'), orderId: o.id, delta: late ? -10 : 2, appealable: late, appealed: false, evidence: { checked: o.checked, photo: o.photo, reported: o.reported } }; S.reviews.push(rv); emit('review:posted', { review: rv }); }
      if (++ordersSinceEvent >= 2) { ordersSinceEvent = 0; triggerEvent(); }
      return ok();
    },
    chooseEventOption(a) {
      if (S.phase !== 'event' || !S.event || S.event.instanceId !== a.instanceId) return bad('BAD_PHASE', ''); const card = data.events.find((e) => e.id === S.event.cardId);
      const opt = card && card.options.find((o) => o.id === a.optionId); if (!opt) return bad('NOT_FOUND', 'option');
      for (const e of opt.effects || []) { if (e.k === 'money' || e.k === 'tip') S.rider.moneyCents += e.d; else if (e.k === 'rating') S.rider.rating = Math.max(bal.rating.min, Math.min(bal.rating.max, S.rider.rating + e.d)); else if (e.k === 'stamina') S.rider.stamina = Math.max(0, Math.min(100, S.rider.stamina + e.d)); else if (e.k === 'battery') S.rider.battery = Math.max(0, Math.min(100, S.rider.battery + e.d)); }
      emit('event:resolved', { cardId: card.id, optionId: opt.id }); S.event = null; S.phase = 'shift'; return ok();
    },
    appeal(a) { const r = find(S.reviews, a.reviewId); if (!r) return bad('NOT_FOUND', ''); if (r.appealed) return bad('NOT_ALLOWED', 'done'); r.appealed = true; const success = rnd() < 0.5; if (success) { r.appealable = false; S.rider.rating += 5; } emit('appeal:resolved', { reviewId: r.id, success }); return ok(); },
    buyEquipment(a) {
      if (S.phase !== 'dayEnd') return bad('BAD_PHASE', ''); const e = data.equipment.find((x) => x.id === a.equipmentId); if (!e) return bad('NOT_FOUND', '');
      if (S.rider.equipment.includes(e.id)) return bad('NOT_ALLOWED', 'owned'); if (S.rider.moneyCents < e.priceCents) return bad('INSUFFICIENT', 'money');
      S.rider.moneyCents -= e.priceCents; S.rider.equipment.push(e.id); emit('equipment:bought', { id: e.id }); return ok();
    },
    nextDay() {
      if (S.phase !== 'dayEnd') return bad('BAD_PHASE', ''); S.stats.ordersToday = 0;
      if (S.clock.day >= days) { const end = data.endings[0] || { id: 'end_mock' }; S.ending = end.id; S.phase = 'ended'; emit('ending:decided', { id: end.id }); emit('season:end', { ending: end.id }); return ok(); }
      S.clock.day++; S.clock.shift = 'lunch'; S.clock.minute = bal.shifts.lunch.startMin; S.phase = 'idle'; S.rider.battery = 100; S.rider.stamina = 100; return ok();
    },
  };

  const game = {
    tick(dtMs) {
      if (S.paused || S.phase !== 'shift') return;
      const gmin = (dtMs / 1000 / bal.time.secPerGameMin) * speed; S.clock.minute += gmin; S.clock.tickCount++; S.clock.shiftTicks++;
      if (S.rider.travel) { const t = S.rider.travel; t.progress = Math.min(1, t.progress + gmin / t._total); t.etaMin = Math.max(0, t._total * (1 - t.progress)); if (t.progress >= 1) arrive(t.to); }
      for (const o of S.orders.active) if (o.status === 'cooking' && S.clock.minute >= o.readyMin) { o.status = 'ready'; emit('order:ready', { orderId: o.id }); }
      offerTimer += gmin; if (offerTimer > 3 && offeredThisShift < bal.orders.perShift) { offerTimer = 0; spawnOffer(); }
      for (const o of S.orders.offers.slice()) if (S.clock.minute > o.deadlineMin - 10) { S.orders.offers = S.orders.offers.filter((x) => x !== o); emit('order:offerExpired', { orderId: o.id }); }
      if (S.clock.minute >= bal.shifts[S.clock.shift].endMin) endShift();
    },
    dispatch(action) {
      if (!action || typeof action.type !== 'string') return bad('BAD_PARAMS', 'type');
      const h = A[action.type]; if (!h) return bad('UNKNOWN_ACTION', action.type);
      const r = h(action); if (r.ok) emit('state:changed', { cause: action.type }); return r;
    },
    getState() { const c = JSON.parse(JSON.stringify(S)); const f = (o) => { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(f); } return o; }; return f(c); },
    on(e, cb) { if (!listeners.has(e)) listeners.set(e, new Set()); listeners.get(e).add(cb); return () => listeners.get(e).delete(cb); },
    save() { return { saveVersion: SAVE_VERSION, seed: String(seed), rng: {}, state: JSON.parse(JSON.stringify(S)) }; },
    _mock: true,
  };
  return game;
}

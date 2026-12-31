// Initial state factory. Shape is defined in CONTRACT.md section 3. Owner: engine.
// Units: money = integer cents; rating = integer x100 (450 = 4.50); time = game minutes (1 game min = balance.time.secPerGameMin real sec).
export const STATE_VERSION = 1;

export function initialState(seed, data, opts = {}) {
  const B = data.balance;
  const rider = { name: 'Rider', gender: 'f', ...(opts.rider || {}) };
  return {
    stateVersion: STATE_VERSION,
    seed,
    phase: 'idle', // idle | shift | event | dayEnd | ended
    paused: false,
    accMs: 0,         // sub-step remainder of tick(dtMs); saved so save/load is exact
    clock: { day: 1, shift: 'lunch', shiftTicks: 0, minute: B.shifts.lunch.startMin, tickCount: 0 },
    rider: {
      name: rider.name, gender: rider.gender,
      moneyCents: 0, rating: B.rating.start, safety: 100, battery: 100, stamina: 100,
      vehicle: 'ebike', parked: null, // parked: {vehicle, node} | null
      location: { kind: 'world', node: null, ref: null }, // or {kind:'building', id, floor}; ref = merchant/building/station id when at one
      busy: null, // {until:minute, kind:'deliver'|'swap'|'park', orderId?} rider occupied (clock keeps running)
      travel: null, // {from,to,mode,route:[nodeIds],progress 0..1,etaMin}
      equipment: [],
    },
    orders: { offers: [], active: [], history: [] },
    weather: 'wx_sunny',
    event: null, // {instanceId, cardId, orderId|null} while phase==='event'; clock is frozen then
    eventLog: { perCard: {}, recentCategories: [], ordersSinceEvent: 0, nextAt: 3, last: {}, orderSeq: 0, chain: null, recentTones: [] },
    merchants: {},    // id -> {status:'idle'|'busy'|'rush', until:minute}
    sched: { spawnAt: [], idx: 0, shiftLen: 0 }, // offer spawn times (minutes since shift start)
    counters: { order: 0, instance: 0, review: 0 },
    dayStats: { grossCents: 0, costCents: 0, done: 0, late: 0, startMoney: 0 },
    flags: {}, regulars: {}, reviews: [],
    stats: { ordersDone: 0, ordersToday: 0, ordersLate: 0, tipsCents: 0, eventsSeen: 0, ordersAccepted: 0, daily: [] },
    ending: null,
  };
}

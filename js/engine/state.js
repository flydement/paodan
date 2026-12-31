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
    clock: { day: 1, shift: 'lunch', shiftTicks: 0, minute: B.shifts.lunch.startMin, tickCount: 0 },
    rider: {
      name: rider.name, gender: rider.gender,
      moneyCents: 0, rating: B.rating.start, safety: 100, battery: 100, stamina: 100,
      vehicle: 'ebike', parked: null, // parked: {vehicle, node} | null
      location: { kind: 'world', node: null }, // or {kind:'building', id, floor}
      travel: null, // {from,to,mode,route:[nodeIds],progress 0..1,etaMin}
      equipment: [],
    },
    orders: { offers: [], active: [], history: [] },
    weather: 'wx_sunny',
    event: null, // {instanceId, cardId, orderId|null} while phase==='event'; clock is frozen then
    eventLog: { perCard: {}, recentCategories: [], ordersSinceEvent: 0 },
    flags: {}, regulars: {}, reviews: [],
    stats: { ordersDone: 0, ordersToday: 0, ordersLate: 0, tipsCents: 0, eventsSeen: 0, daily: [] },
    ending: null,
  };
}

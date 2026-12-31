// Save format + migrations. Owner: engine.
export const SAVE_VERSION = 2;
export const SAVE_KEY = 'paodan.save.v1'; // localStorage key; used by ui only (key name frozen by CONTRACT)

/** @returns {object} JSON-serializable save. rng = per-stream states. */
export function serialize(state, rngStates, seed) {
  return { saveVersion: SAVE_VERSION, seed, rng: rngStates, state: JSON.parse(JSON.stringify(state)) };
}
/** MIGRATIONS[n] upgrades a save from version n to n+1. Must fill defaults; never leave undefined. */
export const MIGRATIONS = {
  1: (save) => { // v1 skeleton state -> v2 (engine runtime fields)
    const st = save.state; const d = (o, k, v) => { if (o[k] === undefined) o[k] = v; };
    d(st, 'accMs', 0); d(st, 'merchants', {}); d(st, 'sched', { spawnAt: [], idx: 0, shiftLen: 0 }); d(st, 'counters', { order: 0, instance: 0, review: 0 });
    d(st, 'dayStats', { grossCents: 0, costCents: 0, done: 0, late: 0, startMoney: 0 });
    d(st, 'eventLog', {}); const el = st.eventLog;
    d(el, 'perCard', {}); d(el, 'recentCategories', []); d(el, 'ordersSinceEvent', 0); d(el, 'nextAt', 3); d(el, 'last', {}); d(el, 'orderSeq', 0); d(el, 'chain', null); d(el, 'recentTones', []);
    d(st.rider, 'busy', null); d(st.rider.location, 'ref', null); d(st.stats, 'ordersAccepted', 0);
    save.saveVersion = 2; return save;
  },
};
export function migrate(save) {
  if (!save || typeof save !== 'object' || typeof save.saveVersion !== 'number') throw new Error('invalid save');
  if (save.saveVersion > SAVE_VERSION) throw new Error(`save from newer version ${save.saveVersion}`);
  let s = JSON.parse(JSON.stringify(save));
  while (s.saveVersion < SAVE_VERSION) {
    const fn = MIGRATIONS[s.saveVersion];
    if (!fn) throw new Error(`no migration from ${s.saveVersion}`);
    s = fn(s);
  }
  return s;
}
const PHASES = ['idle', 'shift', 'event', 'dayEnd', 'ended'];
/** Whitelist/shape check for a migrated save (guards against hand-edited or corrupt stored data). Throws on problems. */
export function validateSave(s) {
  const bad = (m) => { throw new Error(`invalid save: ${m}`); };
  const st = s.state; if (!st || typeof st !== 'object') bad('state');
  if (!PHASES.includes(st.phase)) bad('phase');
  if (!s.rng || typeof s.rng !== 'object') bad('rng');
  for (const k of ['orders', 'events', 'weather', 'prep', 'misc']) if (!Number.isFinite(s.rng[k])) bad(`rng.${k}`);
  const nums = [st.clock && st.clock.day, st.clock && st.clock.minute, st.rider && st.rider.moneyCents, st.rider && st.rider.rating, st.rider && st.rider.battery, st.rider && st.rider.stamina, st.rider && st.rider.safety];
  if (!nums.every(Number.isFinite)) bad('numeric fields');
  if (!st.orders || !Array.isArray(st.orders.offers) || !Array.isArray(st.orders.active) || !Array.isArray(st.orders.history)) bad('orders');
  if (!st.rider || !Array.isArray(st.rider.equipment)) bad('equipment');
  if (st.phase === 'event' && !st.event) bad('event');
}

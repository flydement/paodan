// Engine public API. Owner: engine. Pure JS: must run in Node with no DOM (no window/document/localStorage/Math.random/Date.now).
import { createStreams, streamsState, restoreStreams } from './rng.js';
import { initialState } from './state.js';
import { ACTIONS, fail, ERR } from './actions.js';
import { serialize, migrate, SAVE_VERSION, validateSave } from './save.js';
import { tuning } from './tuning.js';
import { makeNav } from './nav.js';
import { stepWorld, spawnOffer } from './orders.js';
import { finishShift } from './season.js';
import { stepMin } from './util.js';

export { migrate, SAVE_VERSION } from './save.js';
export { ERR } from './actions.js';

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); }
  return o;
}

/**
 * @param {number|string} seed
 * @param {{data:object, rider?:{name,gender}, lang?:string, save?:object}} opts  data = bundle (CONTRACT 4.0); data.maps (optional) = parsed data/map/*.json
 */
export function createGame(seed, opts = {}) {
  if (!opts.data) throw new Error('createGame: opts.data (data bundle) is required');
  const data = opts.data; const T = tuning(data.balance);
  const rng = createStreams(seed);
  const nav = makeNav(data, T);
  let state = initialState(seed, data, opts);
  state.rider.equipment = data.equipment.filter((e) => e.starter).map((e) => e.id);
  state.rider.location = { kind: 'world', node: nav.startNode, ref: null };
  if (opts.save) { const s = migrate(opts.save); validateSave(s); state = s.state; restoreStreams(rng, s.rng); }
  const STEP_MS = T.time.stepMs;
  const listeners = new Map();
  const emit = (evt, payload = {}) => {
    for (const cb of [...(listeners.get(evt) || []), ...(listeners.get('*') || [])]) cb(payload, evt);
  };
  const ctx = { get state() { return state; }, data, rng, emit, T, nav, spawnOffer: (id) => spawnOffer(ctx, id) };
  const SHIFT_END = () => T.shifts[state.clock.shift].endMin;
  const sm = stepMin(T);

  return {
    /** Advance simulation by real milliseconds. No-op when paused or phase !== 'shift' (an open event freezes the clock). */
    tick(dtMs) {
      if (state.paused || state.phase !== 'shift') return;
      state.accMs += dtMs;
      let guard = 0;
      while (state.accMs >= STEP_MS && state.phase === 'shift' && guard++ < 100000) {
        state.accMs -= STEP_MS;
        const c = state.clock; c.tickCount++; c.shiftTicks++;
        c.minute = Math.round((T.shifts[c.shift].startMin + c.shiftTicks * sm) * 1000) / 1000;
        stepWorld(ctx);
        if (state.phase === 'shift' && c.minute >= SHIFT_END()) finishShift(ctx);
      }
    },
    /** @returns {{ok:true,...}|{ok:false,error:{code,message}}} Never throws. */
    dispatch(action) {
      if (!action || typeof action.type !== 'string') return fail(ERR.BAD_PARAMS, 'action.type required');
      const h = Object.prototype.hasOwnProperty.call(ACTIONS, action.type) ? ACTIONS[action.type] : null;
      if (!h) return fail(ERR.UNKNOWN_ACTION, action.type);
      let r;
      try { r = h(ctx, action); } catch (e) { return fail(ERR.BAD_PARAMS, `internal: ${e && e.message}`); }
      if (r.ok) emit('state:changed', { cause: action.type });
      return r;
    },
    /** Read-only deep-frozen snapshot (a copy; mutating it is impossible). */
    getState() { return deepFreeze(JSON.parse(JSON.stringify(state))); },
    /** Test/sim hook: live state, NOT a copy. Read only. */
    _peek() { return state; },
    _rng: rng, _ctx: ctx,
    on(evt, cb) {
      if (!listeners.has(evt)) listeners.set(evt, new Set());
      listeners.get(evt).add(cb);
      return () => listeners.get(evt).delete(cb);
    },
    save() { return serialize(state, streamsState(rng), seed); },
  };
}

/** Restore from a save object (any older version is migrated). */
export function loadGame(save, opts = {}) {
  const s = migrate(save);
  return createGame(s.seed, { ...opts, save: s });
}

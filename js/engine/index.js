// Engine public API. Owner: engine. Pure JS: must run in Node with no DOM (no window/document/localStorage/Math.random/Date.now).
import { createStreams, streamsState, restoreStreams } from './rng.js';
import { initialState } from './state.js';
import { ACTIONS, fail, ERR } from './actions.js';
import { serialize, migrate } from './save.js';

export { migrate, SAVE_VERSION } from './save.js';
export { ERR } from './actions.js';

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); }
  return o;
}

/**
 * @param {number|string} seed
 * @param {{data:object, rider?:{name,gender}, lang?:string, save?:object}} opts  data = bundle (CONTRACT 4.0)
 */
export function createGame(seed, opts = {}) {
  if (!opts.data) throw new Error('createGame: opts.data (data bundle) is required');
  const rng = createStreams(seed); // rng.orders/events/weather/prep/misc, each with .next() etc.
  let state = initialState(seed, opts.data, opts);
  if (opts.save) { const s = migrate(opts.save); state = s.state; restoreStreams(rng, s.rng); }
  const STEP_MS = opts.data.balance.time.stepMs;
  let acc = 0;
  const listeners = new Map();
  const emit = (evt, payload = {}) => {
    for (const cb of [...(listeners.get(evt) || []), ...(listeners.get('*') || [])]) cb(payload, evt);
  };
  const ctx = { get state() { return state; }, data: opts.data, rng, emit };

  return {
    /** Advance simulation by real milliseconds. No-op when paused or phase !== 'shift'. */
    tick(dtMs) {
      if (state.paused || state.phase !== 'shift') return;
      acc += dtMs;
      let guard = 0;
      while (acc >= STEP_MS && state.phase === 'shift' && guard++ < 1000) { // fixed step; never variable
        acc -= STEP_MS;
        state.clock.tickCount++; state.clock.shiftTicks++;
        // TODO(engine): advance minute = shiftStart + shiftTicks*stepMs/(secPerGameMin*1000); offers spawn,
        // prep timers, travel progress, deadlines, event triggers (rng.events), shift end.
      }
    },
    /** @returns {{ok:true,...}|{ok:false,error:{code,message}}} */
    dispatch(action) {
      if (!action || typeof action.type !== 'string') return fail(ERR.BAD_PARAMS, 'action.type required');
      const h = ACTIONS[action.type];
      if (!h) return fail(ERR.UNKNOWN_ACTION, action.type);
      const r = h(ctx, action);
      if (r.ok) emit('state:changed', { cause: action.type });
      return r;
    },
    /** Read-only deep-frozen snapshot (a copy; mutating it is impossible). */
    getState() { return deepFreeze(JSON.parse(JSON.stringify(state))); },
    /** Test hook: seeded streams (do not use in UI). */
    _rng: rng,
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

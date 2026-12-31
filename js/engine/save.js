// Save format + migrations. Owner: engine.
export const SAVE_VERSION = 1;
export const SAVE_KEY = 'paodan.save.v1'; // localStorage key; used by ui only

/** @returns {object} JSON-serializable save. rng = per-stream states. */
export function serialize(state, rngStates, seed) {
  return { saveVersion: SAVE_VERSION, seed, rng: rngStates, state: JSON.parse(JSON.stringify(state)) };
}
/** MIGRATIONS[n] upgrades a save from version n to n+1. Must fill defaults; never leave undefined. */
export const MIGRATIONS = {
  // 1: (save) => { ...; save.saveVersion = 2; return save; },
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

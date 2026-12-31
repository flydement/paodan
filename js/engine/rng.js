// Deterministic seeded RNG (mulberry32). Owner: engine. No Math.random anywhere in js/engine.
export const STREAMS = ['orders', 'events', 'weather', 'prep', 'misc'];
export function hashSeed(seed) {
  const s = String(seed); let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
export function createRng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next, // float [0,1)
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), // inclusive
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    getState: () => a,
    setState: (s) => { a = s >>> 0; },
  };
}
/** One independent stream per subsystem, derived from the season seed. State is saved per stream. */
export function createStreams(seed) {
  const out = {};
  for (const n of STREAMS) out[n] = createRng(hashSeed(`${seed}:${n}`));
  return out;
}
export const streamsState = (st) => Object.fromEntries(STREAMS.map((n) => [n, st[n].getState()]));
export const restoreStreams = (st, s) => { for (const n of STREAMS) st[n].setState(s[n]); };

// Bot policies for tools/sim.mjs. Owner: engine (skeleton by architect). QA extends.
// A policy is a pure function (state, data, rngFn) => action | null, called once per decision tick.
export const POLICIES = {
  novice: (_state, _data, _rnd) => null, // TODO(engine): random accept, slow reactions (2x), little multi-order
  normal: (_state, _data, _rnd) => null, // TODO(engine): greedy accept, occasional multi-order
  expert: (_state, _data, _rnd) => null, // TODO(engine): route planning, 3-order batching
};

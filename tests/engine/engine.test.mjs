import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createGame, loadGame, migrate } from '../../js/engine/index.js';
import { loadAllNode, ROOT } from '../../tools/lib/load-data.mjs';

const { bundle } = loadAllNode();
const mk = (seed = 1) => createGame(seed, { data: bundle });

test('engine API surface', () => {
  const g = mk();
  for (const f of ['tick', 'dispatch', 'getState', 'on', 'save']) assert.equal(typeof g[f], 'function', f);
});
test('getState is frozen snapshot', () => {
  const s = mk().getState();
  assert.ok(Object.isFrozen(s) && Object.isFrozen(s.rider));
});
test('startShift moves phase and emits shift:start', () => {
  const g = mk(); let got = null; g.on('shift:start', (p) => { got = p; });
  assert.equal(g.dispatch({ type: 'startShift' }).ok, true);
  assert.equal(g.getState().phase, 'shift'); assert.equal(got.day, 1);
});
test('unknown action / bad phase return errors, not throws', () => {
  const g = mk();
  assert.equal(g.dispatch({ type: 'nope' }).error.code, 'UNKNOWN_ACTION');
  g.dispatch({ type: 'startShift' });
  assert.equal(g.dispatch({ type: 'startShift' }).error.code, 'BAD_PHASE');
});
test('save/load roundtrip and migrate keeps state', () => {
  const g = mk(7); g.dispatch({ type: 'startShift' });
  const s = g.save();
  const g2 = loadGame(JSON.parse(JSON.stringify(s)), { data: bundle });
  assert.deepEqual(g2.getState(), g.getState());
  assert.deepEqual(migrate(s), s);
});
test('determinism: same seed, same streams', () => {
  const a = mk(5)._rng.orders.next(); const b = mk(5)._rng.orders.next(); const c = mk(6)._rng.orders.next();
  assert.equal(a, b); assert.notEqual(a, c);
});
test('engine sources use no DOM / nondeterminism', () => {
  const dir = join(ROOT, 'js/engine');
  for (const f of readdirSync(dir)) {
    const src = readFileSync(join(dir, f), 'utf8').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(src, /\b(window|document|localStorage|Date\.now|Math\.random|eval|new Function)\b/, f);
  }
});

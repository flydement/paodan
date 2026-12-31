import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBundle } from '../../tools/validate-data.mjs';
import { loadAllNode } from '../../tools/lib/load-data.mjs';

const fresh = () => JSON.parse(JSON.stringify(loadAllNode()));
// bundle.events and byFile share objects on load; after JSON clone they do not, so mutate byFile AND rebuild bundle.events.
const run = (mut, opts) => {
  const l = fresh(); mut(l);
  l.bundle.events = Object.entries(l.byFile).filter(([f]) => f.includes('/events/')).flatMap(([, v]) => v);
  return validateBundle(l, opts);
};
const evt = (l) => l.byFile['data/events/delivery.json'][0];

test('sample data is valid', () => assert.deepEqual(validateBundle(loadAllNode()).errors, []));
test('--strict turns count shortfalls into errors', () => {
  const short = (opts) => run((l) => { l.bundle.endings.pop(); }, opts); // 8 endings -> 7
  assert.ok(short({ strict: true }).errors.some((e) => e.startsWith('count:')));
  assert.ok(!short({}).errors.some((e) => e.startsWith('count:')));
  assert.ok(!validateBundle(loadAllNode(), { strict: true }).errors.some((e) => e.startsWith('count:')));
});
test('rejects bad when expression', () => assert.ok(run((l) => { evt(l).when = 'eval(1)'; }).errors.some((e) => /bad expression/.test(e))));
test('rejects non-whitelisted effect', () => assert.ok(run((l) => { evt(l).options[0].effects.push({ k: 'hp', d: 1 }); }).errors.some((e) => /not whitelisted/.test(e))));
test('rejects empty en text', () => assert.ok(run((l) => { evt(l).title.en = ' '; }).errors.length > 0));
test('rejects 1 option', () => assert.ok(run((l) => { evt(l).options.length = 1; }).errors.some((e) => /2-3/.test(e))));
test('rejects duplicate ids and dangling refs', () => {
  const r = run((l) => { l.bundle.dishes.push({ ...l.bundle.dishes[0] }); l.bundle.merchants[0].dishes.push('dish_missing'); });
  assert.ok(r.errors.some((e) => /duplicate/.test(e)) && r.errors.some((e) => /dish_missing/.test(e)));
});
test('rejects wrong event id prefix for file', () => assert.ok(run((l) => { evt(l).id = 'evt_b_x'; }).errors.some((e) => /must start with/.test(e))));

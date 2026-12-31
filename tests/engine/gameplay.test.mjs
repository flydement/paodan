import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, loadGame, migrate, SAVE_VERSION } from '../../js/engine/index.js';
import { POLICIES } from '../../js/engine/bots.js';
import { createRng } from '../../js/engine/rng.js';
import { gear } from '../../js/engine/gear.js';
import { loadData, runSeason, hash } from '../../tools/lib/simrun.mjs';

const data = loadData();
const mk = (seed = 1) => createGame(seed, { data });
const drive = (g, bot, ticks, seed = 'T') => { const st = g._peek(); const rnd = createRng(seed).next; for (let i = 0; i < ticks; i++) { for (let n = 0; n < 8; n++) { const a = POLICIES[bot](st, data, rnd); if (!a) break; if (!g.dispatch(a).ok) break; } if (st.phase === 'shift') g.tick(500); } return st; };

test('starter equipment is applied', () => {
  const s = mk().getState(); assert.deepEqual([...s.rider.equipment].sort(), data.equipment.filter((e) => e.starter).map((e) => e.id).sort());
});
test('carry cap comes from the box capacity', () => {
  const g = mk(); const st = g._peek();
  assert.equal(gear(st, data).carry, 3); st.rider.equipment.push('eq_box_insulated', 'eq_box_large'); assert.equal(gear(st, data).carry, 4);
});
test('offers spawn on shift start; first offer immediate', () => {
  const g = mk(); g.dispatch({ type: 'startShift' }); g.tick(200); assert.ok(g.getState().orders.offers.length >= 1);
});
test('accept / carry limit / skip / bad params never throw', () => {
  const g = mk(); g.dispatch({ type: 'startShift' }); g.tick(5000);
  assert.equal(g.dispatch({ type: 'acceptOrder' }).error.code, 'BAD_PARAMS');
  assert.equal(g.dispatch({ type: 'acceptOrder', orderId: 'nope' }).error.code, 'NOT_FOUND');
  assert.equal(g.dispatch({ type: 'moveTo', target: { kind: 'merchant', id: 'zzz' } }).error.code, 'NOT_FOUND');
  assert.equal(g.dispatch({ type: 'buyEquipment', equipmentId: 'eq_helmet' }).error.code, 'BAD_PHASE');
  const o = g.getState().orders.offers[0]; assert.equal(g.dispatch({ type: 'skipOrder', orderId: o.id }).ok, true);
});
test('full order flow: accept, move, pickup, deliver, settle', () => {
  const g = mk(2); const st = g._peek(); const ev = []; g.on('*', (p, e) => ev.push(e));
  g.dispatch({ type: 'startShift' }); g.tick(300);
  const o = st.orders.offers[0]; assert.equal(g.dispatch({ type: 'acceptOrder', orderId: o.id }).ok, true);
  assert.ok(o.deadlineMin > st.clock.minute);
  // an event card may open first (first order): resolve whatever opens
  const rnd = createRng('f').next;
  for (let i = 0; i < 4000 && st.stats.ordersDone === 0; i++) { for (let n = 0; n < 8; n++) { const a = POLICIES.expert(st, data, rnd); if (!a) break; if (!g.dispatch(a).ok) break; } if (st.phase === 'shift') g.tick(500); }
  assert.equal(st.stats.ordersDone, 1);
  for (const e of ['order:accepted', 'rider:arrived', 'order:ready', 'order:pickedUp', 'order:delivered', 'money:changed']) assert.ok(ev.includes(e), e);
  assert.ok(st.rider.moneyCents > 0);
});
test('event freezes the clock until an option is chosen; effects stay in range', () => {
  const g = mk(3); const st = g._peek(); drive(g, 'expert', 3000);
  let guard = 0; while (st.phase !== 'event' && guard++ < 20000) { const a = POLICIES.expert(st, data, () => 0.5); if (a) g.dispatch(a); if (st.phase === 'shift') g.tick(500); }
  assert.equal(st.phase, 'event'); const m = st.clock.minute; g.tick(5000); assert.equal(st.clock.minute, m);
  const card = data.events.find((c) => c.id === st.event.cardId);
  assert.equal(g.dispatch({ type: 'chooseEventOption', instanceId: 'wrong', optionId: card.options[0].id }).error.code, 'NOT_FOUND');
  assert.equal(g.dispatch({ type: 'chooseEventOption', instanceId: st.event.instanceId, optionId: card.options[0].id }).ok, true);
  assert.equal(st.phase, 'shift'); assert.ok(st.rider.rating >= 400 && st.rider.rating <= 500);
});
test('season completes with finite stats, an ending, and no stuck loop', () => {
  const r = runSeason(4, 'normal', data);
  assert.equal(r.phase, 'ended'); assert.ok(r.ending); assert.equal(r.invalid.length, 0); assert.equal(r.stuck, false); assert.equal(r.days.length, data.balance.season.days);
});
test('event cadence: gap 1..5 orders, same card <=2, no 3 same categories in a row', () => {
  const r = runSeason(5, 'normal', data);
  assert.ok(Math.max(...r.eventGaps) <= 5); assert.ok(Math.max(...Object.values(r.cardCounts)) <= 2);
  for (let i = 2; i < r.eventCats.length; i++) assert.ok(!(r.eventCats[i] === r.eventCats[i - 1] && r.eventCats[i] === r.eventCats[i - 2]));
});
test('determinism: same seed => same save hash; different seed differs', () => {
  assert.equal(runSeason(9, 'normal', data).stateHash, runSeason(9, 'normal', data).stateHash);
  assert.notEqual(runSeason(9, 'normal', data).stateHash, runSeason(10, 'normal', data).stateHash);
});
test('save at arbitrary tick, load, continue == uninterrupted run', () => {
  const run = (g, n) => { const st = g._peek(); const rnd = createRng('s').next; for (let i = 0; i < n; i++) { for (let k = 0; k < 8; k++) { const a = POLICIES.normal(st, data, rnd); if (!a) break; if (!g.dispatch(a).ok) break; } if (st.phase === 'shift') g.tick(500); } };
  const a = mk(21); run(a, 1200); const saved = JSON.parse(JSON.stringify(a.save()));
  const b = loadGame(saved, { data }); assert.equal(hash(b.save()), hash(saved));
  // same policy RNG restarts per run() call, so compare two loads of the same save
  const c = loadGame(saved, { data }); run(b, 800); run(c, 800); assert.equal(hash(b.save()), hash(c.save()));
});
test('migrate: v1 save gets engine defaults, no undefined; bad saves rejected', () => {
  const v2 = mk(1).save(); const v1 = JSON.parse(JSON.stringify(v2)); v1.saveVersion = 1;
  for (const k of ['accMs', 'merchants', 'sched', 'counters', 'dayStats']) delete v1.state[k]; delete v1.state.eventLog.last; delete v1.state.rider.busy;
  const m = migrate(v1); assert.equal(m.saveVersion, SAVE_VERSION);
  assert.ok(!JSON.stringify(m).includes('undefined')); assert.equal(m.state.accMs, 0); assert.deepEqual(m.state.eventLog.last, {});
  assert.doesNotThrow(() => loadGame(v1, { data }));
  assert.throws(() => migrate({ saveVersion: 99 })); assert.throws(() => migrate(null));
  const bad = JSON.parse(JSON.stringify(v2)); bad.state.phase = 'hax'; assert.throws(() => loadGame(bad, { data }));
  const bad2 = JSON.parse(JSON.stringify(v2)); bad2.state.rider.moneyCents = 'x'; assert.throws(() => loadGame(bad2, { data }));
});
test('appeal formula and rating restore; shop only at dayEnd; equipment buy', () => {
  const g = mk(8); const st = g._peek(); st.phase = 'dayEnd';
  st.reviews.push({ id: 'rv_x', orderId: 'o_x', delta: -10, appealable: true, appealed: false, evidence: { checked: true, photo: true, reported: true } });
  st.rider.rating = 440; const r = g.dispatch({ type: 'appeal', reviewId: 'rv_x' }); assert.equal(r.ok, true);
  assert.equal(g.dispatch({ type: 'appeal', reviewId: 'rv_x' }).error.code, 'NOT_ALLOWED');
  assert.equal(g.dispatch({ type: 'buyEquipment', equipmentId: 'eq_helmet' }).error.code, 'INSUFFICIENT');
  st.rider.moneyCents = 10000; assert.equal(g.dispatch({ type: 'buyEquipment', equipmentId: 'eq_helmet' }).ok, true);
  assert.equal(g.dispatch({ type: 'buyEquipment', equipmentId: 'eq_ebike_gb' }).error.code, 'NOT_ALLOWED'); // requires eq_ebike_swap
  assert.equal(st.rider.moneyCents, 10000 - data.equipment.find((e) => e.id === 'eq_helmet').priceCents);
});
test('violations never raise safety above start; safety only moves by rules', () => {
  const r = runSeason(6, 'reckless', data); assert.ok(r.safety < 100);
});

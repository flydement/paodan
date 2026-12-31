// Drives the UI mock engine through a full 2-day season with a dumb autopilot, checking phases and state invariants. Owner: ui.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAllNode } from '../../tools/lib/load-data.mjs';
import { createMockGame } from '../../js/ui/mock-engine.js';

const L = loadAllNode();
test('mock engine plays a 2-day season to an ending', () => {
  const g = createMockGame(3, { data: L.bundle, maps: L.maps, days: 2 });
  const seen = new Set(); g.on('*', (_p, e) => seen.add(e));
  let guard = 0;
  while (g.getState().phase !== 'ended' && guard++ < 200000) {
    const s = g.getState(); seen.add('phase:' + s.phase);
    if (s.phase === 'idle') g.dispatch({ type: 'startShift' });
    else if (s.phase === 'dayEnd') g.dispatch({ type: 'nextDay' });
    else if (s.phase === 'event') g.dispatch({ type: 'chooseEventOption', instanceId: s.event.instanceId, optionId: L.bundle.events.find((e) => e.id === s.event.cardId).options[0].id });
    else {
      const o = s.orders.active[0];
      if (s.orders.offers[0] && s.orders.active.length < 3) g.dispatch({ type: 'acceptOrder', orderId: s.orders.offers[0].id });
      else if (o && !s.rider.travel) {
        if (o.status === 'carrying') { const at = s.rider.location; if (at.kind === 'building' && at.id === o.dropBuildingId) g.dispatch({ type: 'deliver', orderId: o.id, method: 'handover', contact: 'bell' }); else g.dispatch({ type: 'moveTo', target: { kind: 'building', id: o.dropBuildingId } }); }
        else if (o.status === 'ready') g.dispatch({ type: 'pickup', orderId: o.id });
        else if (o.status === 'accepted') g.dispatch({ type: 'moveTo', target: { kind: 'merchant', id: o.merchantId } });
      }
      g.tick(400);
    }
  }
  const s = g.getState();
  assert.equal(s.phase, 'ended'); assert.ok(s.ending);
  for (const e of ['shift:start', 'order:offered', 'order:delivered', 'day:end', 'season:end', 'phase:event']) assert.ok(seen.has(e), e);
  assert.ok(Number.isFinite(s.rider.moneyCents));
});
test('mock save round-trips', () => {
  const g = createMockGame(5, { data: L.bundle, maps: L.maps });
  g.dispatch({ type: 'startShift' }); g.tick(5000);
  const g2 = createMockGame(5, { data: L.bundle, maps: L.maps, save: g.save() });
  assert.deepEqual(g2.getState().clock, g.getState().clock);
});
test('unknown action returns error, never throws', () => {
  const g = createMockGame(1, { data: L.bundle });
  assert.equal(g.dispatch({ type: 'nope' }).error.code, 'UNKNOWN_ACTION');
});

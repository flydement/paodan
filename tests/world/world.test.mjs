// World graph tests: connectivity, 5 districts x 25 buildings x 30 merchants, per-vehicle plans, terrain rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld } from '../../js/world/map.js';
import { MAP_FILES, DISTRICT_IDS } from '../../js/data-manifest.js';
const maps = MAP_FILES.maps.map((f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')));
const world = createWorld(maps);
const anchors = (kind) => maps.flatMap((m) => m.nodes.filter((n) => n.kind === kind));
const B = anchors('building'), M = anchors('merchant'), S = anchors('swapStation'), R = maps.flatMap((m) => m.nodes.filter((n) => n.bikeRack));

test('counts: 25 buildings, 30 merchants, 5 swap, bike racks, 150-250 nodes', () => {
  assert.equal(B.length, 25); assert.equal(M.length, 30); assert.equal(S.length, 5); assert.ok(R.length >= 5);
  const n = world.nodeIds().length; assert.ok(n >= 150 && n <= 250, `nodes ${n}`);
  for (const d of DISTRICT_IDS) { assert.equal(B.filter((b) => b.id.includes(`_${d}_`)).length, 5); assert.equal(M.filter((b) => b.id.includes(`_${d}_`)).length, 6); }
});
test('id rules match CONTRACT', () => {
  for (const m of maps) {
    for (const n of m.nodes) assert.match(n.id, /^n_[a-z0-9]+(_[a-z0-9]+)*$/);
    assert.deepEqual(m.nodes.filter((n) => n.kind === 'building').map((n) => n.ref), [1, 2, 3, 4, 5].map((i) => `bld_${m.district}_0${i}`));
    assert.deepEqual(m.nodes.filter((n) => n.kind === 'merchant').map((n) => n.ref).sort(), [1, 2, 3, 4, 5, 6].map((i) => `mch_${m.district}_0${i}`));
    assert.ok(m.nodes.some((n) => n.ref === `swap_${m.district}_01`));
    assert.ok(world.nodeInfo(`n_${m.district}_gate`));
  }
  assert.equal(world.nodeOf('bld_cuihu_03'), 'n_cuihu_b03');
});
test('every merchant and building reachable from every other, by every vehicle (plan), and back', () => {
  const targets = [...B, ...M]; let pairs = 0;
  for (const veh of ['ebike', 'bike', 'walk']) for (const a of targets) for (const b of targets) {
    const p = world.plan(a.id, b.id, veh); assert.ok(p, `${veh} ${a.id}->${b.id}`); assert.ok(!p.forcedWalk || veh !== 'walk'); pairs++;
  }
  assert.ok(pairs > 6000);
});
test('walking graph is strongly connected across all districts (incl. start gates, swap stations, racks)', () => {
  const start = 'n_laojie_gate'; for (const id of world.nodeIds()) { assert.ok(world.reachable(start, id, 'walk'), id); assert.ok(world.reachable(id, start, 'walk'), id); }
});
test('ebike ring is strongly connected in every vehicle district (park spots reachable)', () => {
  for (const d of ['laojie', 'jinrong', 'cuihu', 'xincun']) {
    const ring = world.getMap(d).nodes.filter((n) => n.parkSpot && !n.bikeRack);
    assert.ok(ring.length >= 4); for (const a of ring) for (const b of ring) assert.ok(world.reachable(a.id, b.id, 'ebike'), `${d} ${a.id}->${b.id}`);
  }
});
test('terrain: laojie one-way ring, jinrong no vehicles to doors, xincun inner alleys walk-only, daxue walk-only', () => {
  const lj = world.getMap('laojie'); assert.ok(lj.edges.some((e) => e.oneway));
  const e1 = world.route('n_laojie_gate', 'n_laojie_j02', 'ebike'), e2 = world.route('n_laojie_j02', 'n_laojie_gate', 'ebike');
  assert.notEqual(e1.len, e2.len, 'one-way ring makes ebike routes asymmetric');
  for (const d of ['jinrong', 'xincun', 'daxue']) for (const b of anchors('building').filter((n) => n.id.includes(`_${d}_`))) {
    assert.equal(world.route('n_laojie_gate', b.id, 'ebike'), null, `${b.id} ebike door`); assert.equal(world.route('n_laojie_gate', b.id, 'bike'), null); }
  for (const e of world.getMap('daxue').edges) assert.deepEqual(e.modes, ['walk']);
  assert.ok(world.getMap('xincun').edges.some((e) => e.modes.length === 1 && e.tags.includes('alley')));
  const p = world.plan('n_cuihu_gate', 'n_daxue_b01', 'ebike'); assert.ok(p.parkAt && p.legs.at(-1).mode === 'walk');
});
test('route output is a valid path', () => {
  const r = world.route('n_laojie_gate', 'n_daxue_b05', 'walk'); assert.equal(r.nodes[0], 'n_laojie_gate'); assert.equal(r.nodes.at(-1), 'n_daxue_b05'); assert.ok(r.len > 20);
});

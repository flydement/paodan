import test from 'node:test';
import assert from 'node:assert/strict';
import { createScene } from '../../js/render/scene.js';
import { fakeState, maps, palettes, data } from './lib/fake-state.mjs';
const deepFreeze = (o) => { Object.values(o).forEach((v) => typeof v === 'object' && v && deepFreeze(v)); return Object.freeze(o); };
const scene = createScene({ maps, palettes, data });
const ok = (pix) => { const u = new Set(pix.d); assert.ok(u.size <= 24); for (const v of u) assert.ok(v < 24, `bad index ${v}`); };
test('every district x slot renders a full opaque frame with valid indices; state is not mutated', () => {
  const nodes = { laojie: 'n_laojie_b01', jinrong: 'n_jinrong_m02', cuihu: 'n_cuihu_swap', xincun: 'n_xincun_b05', daxue: 'n_daxue_gate' };
  const t0 = performance.now();
  for (const [d, n] of Object.entries(nodes)) for (const [min, wx] of [[540, 'wx_sunny'], [700, 'wx_sunny'], [1000, 'wx_sunny'], [1200, 'wx_sunny'], [1200, 'wx_rain_heavy']]) {
    const s = deepFreeze(fakeState({ clock: { minute: min }, weather: wx, rider: { location: { kind: 'world', node: n } } }));
    const { pix } = scene.draw(s, 12345); assert.equal(pix.d.length, 480 * 270); ok(pix);
  }
  assert.ok(performance.now() - t0 < 3000, 'bake+draw under 3s');
});
test('travel interpolation + cross-district + building sections', () => {
  const route = scene.world.route('n_laojie_b01', 'n_daxue_b01', 'walk').nodes;
  for (const p of [0, 0.3, 0.5, 0.9]) ok(scene.draw(deepFreeze(fakeState({ rider: { travel: { route, progress: p } } })), 500).pix);
  for (const id of ['bld_laojie_01', 'bld_jinrong_01', 'bld_cuihu_01', 'bld_xincun_01', 'bld_daxue_01']) for (const fl of [1, 5, 20]) ok(scene.draw(deepFreeze(fakeState({ rider: { location: { kind: 'building', id, floor: fl } } })), 900).pix);
});
test('deterministic', () => {
  const s = fakeState(); assert.deepEqual(scene.draw(s, 777).pix.d, scene.draw(s, 777).pix.d);
});

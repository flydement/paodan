import test from 'node:test';
import assert from 'node:assert/strict';
import { Pix } from '../../js/render/pix.js';
import { ILLUSTRATIONS, ILL_W, ILL_H, drawIllustration } from '../../js/render/illustrations.js';

const render = (it) => { const p = new Pix(it.w, it.h, 255); it.draw(p); return p; };
test('20 unique ids, sane meta', () => {
  assert.equal(ILLUSTRATIONS.length, 20); assert.equal(new Set(ILLUSTRATIONS.map((i) => i.id)).size, 20);
  for (const it of ILLUSTRATIONS) { assert.equal(it.w, ILL_W); assert.equal(it.h, ILL_H); assert.ok(it.title.zh && it.title.en); assert.ok(['noon', 'dawn', 'dusk', 'night', 'rainnight'].includes(it.slot)); }
});
for (const it of ILLUSTRATIONS) {
  test(it.id, () => {
    const p = render(it); const seen = new Set();
    for (const v of p.d) { assert.ok(v < 24, 'invalid/transparent pixel ' + v); seen.add(v); }
    assert.ok(seen.size >= 8, 'distinct indices ' + seen.size);
    assert.deepEqual(render(it).d, p.d, 'deterministic');
    const q = new Pix(ILL_W, ILL_H, 255); assert.equal(drawIllustration(q, it.id), true); assert.deepEqual(q.d, p.d);
  });
}

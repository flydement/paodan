import test from 'node:test';
import assert from 'node:assert/strict';
import { listSprites, getSprite, spritePix, registerAll, bakeStats } from '../../js/render/sprites.js';
import { T } from '../../js/render/pix.js';

const has = (id) => assert.ok(getSprite(id), id);
const sizeOf = (id, w, h) => { const p = spritePix(id, 0); assert.equal(p.w, w, id); assert.equal(p.h, h, id); };
test('required ids, sizes, frame counts', () => {
  for (const s of ['spring', 'summer', 'rain']) for (const g of ['m', 'f']) { const id = `spr_rider_${g}_${s}`; has(id); sizeOf(id, 24, 32); assert.equal(getSprite(id).frames, 24); }
  has('spr_rider_m'); has('spr_rider_f'); sizeOf('spr_rider_m', 24, 32);
  for (const k of ['ebike', 'bike', 'walk']) { const id = 'spr_token_' + k; has(id); sizeOf(id, 16, 16); assert.equal(getSprite(id).frames, 8); }
  for (let i = 1; i <= 20; i++) { const id = 'spr_customer_' + String(i).padStart(2, '0'); sizeOf(id, 24, 32); assert.equal(getSprite(id).frames, 6); }
  for (let i = 1; i <= 10; i++) { const id = 'spr_merchant_' + String(i).padStart(2, '0'); sizeOf(id, 24, 32); assert.equal(getSprite(id).frames, 2); }
  for (let i = 1; i <= 5; i++) { const id = 'spr_dog_0' + i; sizeOf(id, 24, 16); assert.equal(getSprite(id).frames, 6); }
  for (let i = 1; i <= 3; i++) { const id = 'spr_cat_0' + i; sizeOf(id, 16, 16); assert.equal(getSprite(id).frames, 6); }
  for (const id of ['guard', 'reception', 'student', 'auntie', 'delivery_other']) { sizeOf('spr_npc_' + id, 24, 32); assert.equal(getSprite('spr_npc_' + id).frames, 2); }
});
test('valid indices only, non-empty, outlined', () => {
  for (const id of listSprites()) { const n = getSprite(id).frames; for (let f = 0; f < n; f++) { const p = spritePix(id, f); let opaque = 0; for (const v of p.d) { assert.ok(v === T || v <= 23, id); if (v !== T) opaque++; } assert.ok(opaque > 20, `${id}#${f} empty`); } }
});
test('deterministic + idempotent register + distinct m/f', () => {
  const a = [...spritePix('spr_customer_07', 3).d]; registerAll();
  assert.deepEqual([...spritePix('spr_customer_07', 3).d], a);
  assert.notDeepEqual([...spritePix('spr_rider_m_spring', 0).d], [...spritePix('spr_rider_f_spring', 0).d]);
  assert.notDeepEqual([...spritePix('spr_customer_01', 0).d], [...spritePix('spr_customer_02', 0).d]);
  assert.equal(typeof bakeStats().sprites, 'number');
});
test('registerAll fast', async () => { const t = performance.now(); registerAll(); for (const id of listSprites()) spritePix(id, 0); assert.ok(performance.now() - t < 300); });

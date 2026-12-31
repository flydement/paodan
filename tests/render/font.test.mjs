import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CELL, LINE_H, hasGlyph, glyphBits, measureText, wrapText, drawText, stats } from '../../js/render/font.js';
import { ROOT, loadPalettes, writePix } from './lib/png.mjs';
import { Pix, INK, PAPER } from '../../js/render/pix.js';

const collect = (d, set) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) collect(p, set); else if (f.endsWith('.json')) for (const ch of readFileSync(p, 'utf8')) set.add(ch); } return set; };

test('data + i18n chars covered', () => {
  const s = collect(join(ROOT, 'i18n'), collect(join(ROOT, 'data'), new Set()));
  const miss = [...s].filter((c) => c.codePointAt(0) > 0x20 && !hasGlyph(c));
  assert.deepEqual(miss, [], 'missing glyphs: ' + miss.join(''));
});
test('GB2312 level 1 + ASCII covered', () => {
  const dec = new TextDecoder('gb2312'); let n = 0, bad = [];
  for (let r = 0xb0; r <= 0xd7; r++) for (let c = 0xa1; c <= 0xfe; c++) { if (r === 0xd7 && c > 0xf9) break; const ch = dec.decode(new Uint8Array([r, c])); n++; if (!hasGlyph(ch)) bad.push(ch); }
  assert.equal(n, 3755); assert.deepEqual(bad, []);
  for (let c = 0x20; c < 0x7f; c++) assert.ok(hasGlyph(String.fromCharCode(c)));
});
test('metrics', () => {
  assert.equal(CELL, 12); assert.equal(LINE_H, 14);
  assert.equal(measureText('ab'), 12); assert.equal(measureText('跑单'), 24); assert.equal(measureText('a跑'), 18);
  assert.equal(glyphBits('跑').w, 12); assert.equal(glyphBits('A').w, 6); assert.equal(glyphBits('\u{10FFFF}'), null);
  assert.ok(glyphBits('跑').rows.some((r) => r));
});
test('wrapText', () => {
  assert.deepEqual(wrapText('跑单跑单跑', 24), ['跑单', '跑单', '跑']);
  assert.deepEqual(wrapText('ab\ncd', 100), ['ab', 'cd']);
  assert.deepEqual(wrapText('abcd', 12), ['ab', 'cd']);
});
test('drawText uses integer fillRect/drawImage only', () => {
  const calls = []; const strip = { getContext: () => ({ fillRect() {}, set fillStyle(_) {} }) };
  globalThis.OffscreenCanvas = class { constructor() { return strip; } };
  const ctx = { set fillStyle(_) {}, drawImage: (...a) => calls.push(a) };
  drawText(ctx, '跑a', 3.4, 5, { color: '#000', shadow: '#888' });
  assert.equal(calls.length, 4);
  for (const a of calls) for (const v of a.slice(1)) assert.ok(Number.isInteger(v));
  delete globalThis.OffscreenCanvas; assert.deepEqual(stats().missing, []);
});
test('proof png', () => {
  const pal = loadPalettes().noon.colors; const lines = wrapText('跑单：外卖骑手的一天。\nHello 123! ￥88 ×3 ★♥→▲ 配送中…', 150);
  const p = new Pix(160, lines.length * LINE_H + 8, PAPER);
  lines.forEach((l, j) => { let x = 5; for (const ch of l) { const g = glyphBits(ch); if (!g) continue;
    for (let y = 0; y < 12; y++) for (let i = 0; i < g.w; i++) if ((g.rows[y] >> (g.w - 1 - i)) & 1) p.set(x + i, 4 + j * LINE_H + y, INK); x += g.w; } });
  writePix(join(ROOT, 'handover/shots/font_proof.png'), p, pal, 3);
});

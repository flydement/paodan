// Renders every illustration to handover/shots/ill/<id>.png (2x, slot palette) + contact sheet (4 cols, 1x).
import { join } from 'node:path';
import { ROOT, loadPalettes, writePix } from './lib/png.mjs';
import { Pix } from '../../js/render/pix.js';
import { ILLUSTRATIONS, ILL_W, ILL_H } from '../../js/render/illustrations.js';
const pals = loadPalettes(); const only = process.argv[2];
const out = join(ROOT, 'handover/shots');
const SLOTS = ['dawn', 'noon', 'dusk', 'night', 'rainnight'];
const cols = 4, gap = 4, rows = Math.ceil(ILLUSTRATIONS.length / cols);
const sheet = new Pix(cols * (ILL_W + gap) + gap, rows * (ILL_H + gap) + gap, 255);
ILLUSTRATIONS.forEach((it, i) => {
  const p = new Pix(it.w, it.h, 0); it.draw(p);
  if (!only || only === it.id) writePix(join(out, 'ill', it.id + '.png'), p, pals[it.slot].colors, 2);
  const off = SLOTS.indexOf(it.slot) * 24; for (let k = 0; k < p.d.length; k++) p.d[k] += off;
  sheet.blit(p, gap + (i % cols) * (ILL_W + gap), gap + Math.floor(i / cols) * (ILL_H + gap));
});
writePix(join(out, 'illustrations_sheet.png'), sheet, SLOTS.flatMap((k) => pals[k].colors), 1, '#202020');
console.log('wrote', ILLUSTRATIONS.length);

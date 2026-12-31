// Writes handover/shots/sprites_sheet.png (4x, noon palette): every sprite frame 0 + rider walk strips. Also sprites_riders.png (rider 24 frames each).
import { join } from 'node:path';
import { ROOT, loadPalettes, writePix } from './lib/png.mjs';
import { Pix } from '../../js/render/pix.js';
import { listSprites, getSprite, spritePix } from '../../js/render/sprites.js';
const pal = loadPalettes().noon.colors, out = join(ROOT, 'handover/shots');
const ids = listSprites().filter((i) => !getSprite(i).alias);
const cols = 14, cw = 28, ch = 36;
const rowsN = Math.ceil(ids.length / cols);
const riders = ids.filter((i) => i.startsWith('spr_rider_'));
const stripW = 16 * 25 + 4; // 4 dirs x 4 walk frames
const H = rowsN * ch + 4 + riders.length * 36 + 8, W = Math.max(cols * cw + 4, stripW);
const sheet = new Pix(W, H, 255);
ids.forEach((id, i) => { const p = spritePix(id, 0); sheet.blit(p, 2 + (i % cols) * cw + ((cw - p.w) >> 1), 2 + Math.floor(i / cols) * ch + (ch - 4 - p.h)); });
const y0 = rowsN * ch + 6;
riders.forEach((id, r) => { let x = 2; for (let d = 0; d < 4; d++) for (let k = 2; k < 6; k++) { sheet.blit(spritePix(id, d * 6 + k), x, y0 + r * 36); x += 25; } });
writePix(join(out, 'sprites_sheet.png'), sheet, pal, 4, '#8a9a78');
// full rider frames (idle+walk, 4 dirs)
const R = new Pix(24 * 24 + 8, riders.length * 34 + 2, 255);
riders.forEach((id, r) => { for (let f = 0; f < 24; f++) R.blit(spritePix(id, f), 2 + f * 24 + (f % 6 === 0 && f ? 0 : 0), 2 + r * 34); });
writePix(join(out, 'sprites_riders.png'), R, pal, 2, '#8a9a78');
console.log('wrote sheet', ids.length, 'sprites');

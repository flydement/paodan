// Bitmap text. Owner: render. All in-game text (HUD, cards, dialogs) is drawn through this module: no ctx.fillText except fallback.
// Metrics: 12px cell; CJK glyph 12x12, ASCII 6x12; line height 14; screen fits ~40 CJK columns x 19 lines at 480x270.
// Glyph source: Fusion Pixel Font 12px (SIL OFL 1.1) packed by data/font/build-font.mjs into font-data.js. See LICENSES.md.
// Glyphs missing from the atlas fall back to fillText with antialiasing off, and are counted in stats().missing.
import { FONT_B64 } from './font-data.js';
export const CELL = 12;
export const LINE_H = 14;
const BLOCK = 64; // glyphs per cached strip canvas
const missing = new Set();
let index = null; // Map cp -> glyph index
let bytes = null;
function init() {
  if (index) return;
  const bin = atob(FONT_B64); bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  index = new Map();
  for (let o = 0, i = 0; o < bytes.length; o += 28, i++) index.set((bytes[o] << 16) | (bytes[o + 1] << 8) | bytes[o + 2], i);
}
export function stats() { return { missing: [...missing] }; }
export function hasGlyph(ch) { init(); return index.has(ch.codePointAt(0)); }
/** @returns {{w:number, rows:Uint16Array}|null} rows[y] bit (w-1-x) = pixel x */
export function glyphBits(ch) {
  init(); const i = index.get(ch.codePointAt(0)); if (i === undefined) return null;
  const o = i * 28, rows = new Uint16Array(12);
  for (let j = 0; j < 12; j++) rows[j] = (bytes[o + 4 + j * 2] << 8) | bytes[o + 5 + j * 2];
  return { w: bytes[o + 3], rows };
}
function adv(ch) {
  init(); const i = index.get(ch.codePointAt(0));
  return i !== undefined ? bytes[i * 28 + 3] : ch.codePointAt(0) < 256 ? 6 : 12;
}
export function measureText(text) {
  let w = 0, best = 0;
  for (const ch of text) { if (ch === '\n') { best = Math.max(best, w); w = 0; } else w += adv(ch); }
  return Math.max(best, w);
}
/** Greedy wrap to maxWidth logical px. @returns {string[]} lines */
export function wrapText(text, maxWidth) {
  const lines = []; let cur = ''; let w = 0;
  for (const ch of text) {
    if (ch === '\n') { lines.push(cur); cur = ''; w = 0; continue; }
    const cw = adv(ch);
    if (w + cw > maxWidth && cur) { lines.push(cur); cur = ch; w = cw; } else { cur += ch; w += cw; }
  }
  if (cur) lines.push(cur);
  return lines;
}
const strips = new Map(); // color -> Map(block -> canvas)
function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function strip(color, block) {
  let m = strips.get(color); if (!m) strips.set(color, m = new Map());
  let c = m.get(block);
  if (!c) {
    c = makeCanvas(BLOCK * CELL, CELL); const g = c.getContext('2d'); g.fillStyle = color;
    const n = bytes.length / 28;
    for (let k = 0; k < BLOCK && block * BLOCK + k < n; k++) {
      const o = (block * BLOCK + k) * 28, w = bytes[o + 3];
      for (let y = 0; y < 12; y++) { const r = (bytes[o + 4 + y * 2] << 8) | bytes[o + 5 + y * 2];
        for (let x = 0; x < w; x++) if ((r >> (w - 1 - x)) & 1) g.fillRect(k * CELL + x, y, 1, 1); }
    }
    m.set(block, c);
  }
  return c;
}
function pass(ctx, text, x, y, color) {
  let cx = x;
  for (const ch of text) {
    if (ch === '\n') { cx = x; y += LINE_H; continue; }
    const i = index.get(ch.codePointAt(0));
    if (i === undefined) {
      missing.add(ch); ctx.imageSmoothingEnabled = false; ctx.fillStyle = color; ctx.textBaseline = 'top'; ctx.font = '12px monospace';
      ctx.fillText(ch, cx, y); cx += adv(ch); continue;
    }
    const w = bytes[i * 28 + 3];
    if (ch !== ' ') ctx.drawImage(strip(color, (i / BLOCK) | 0), (i % BLOCK) * CELL, 0, w, CELL, cx, y, w, CELL);
    cx += w;
  }
}
/** Draw text at integer logical coords. @param {{color:string, shadow?:string}} style */
export function drawText(ctx, text, x, y, style) {
  init(); x = Math.round(x); y = Math.round(y);
  ctx.imageSmoothingEnabled = false;
  if (style.shadow) pass(ctx, text, x + 1, y + 1, style.shadow);
  pass(ctx, text, x, y, style.color);
}

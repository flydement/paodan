// Pure index-pixel buffer (no DOM). Owner: render. Values 0..23 = palette index, 255 = transparent.
// Everything procedural (sprites, tiles, illustrations) draws into a Pix; only the last blit touches a canvas.
export const T = 255;
export class Pix {
  constructor(w, h, fill = T) { this.w = w; this.h = h; this.d = new Uint8Array(w * h).fill(fill); }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : T; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  frame(x, y, w, h, c) { this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c); this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c); }
  hline(x, y, w, c) { this.rect(x, y, w, 1, c); }
  vline(x, y, h, c) { this.rect(x, y, 1, h, c); }
  line(x0, y0, x1, y1, c) { // Bresenham
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  disc(cx, cy, r, c) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) this.set(cx + i, cy + j, c); }
  ring(cx, cy, r, c) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = i * i + j * j; if (q <= r * r + r * 0.6 && q > (r - 1) * (r - 1) + (r - 1) * 0.6) this.set(cx + i, cy + j, c); } }
  ellipse(cx, cy, rx, ry, c) { for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i * i) / (rx * rx + 0.5) + (j * j) / (ry * ry + 0.5) <= 1) this.set(cx + i, cy + j, c); }
  tri(x0, y0, x1, y1, x2, y2, c) { const mnY = Math.min(y0, y1, y2), mxY = Math.max(y0, y1, y2), mnX = Math.min(x0, x1, x2), mxX = Math.max(x0, x1, x2);
    const s = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    for (let y = mnY; y <= mxY; y++) for (let x = mnX; x <= mxX; x++) { const a = s(x0, y0, x1, y1, x, y), b = s(x1, y1, x2, y2, x, y), d = s(x2, y2, x0, y0, x, y); if ((a >= 0 && b >= 0 && d >= 0) || (a <= 0 && b <= 0 && d <= 0)) this.set(x, y, c); } }
  /** 2-color checker dither fill of a rect: pattern 0..4 (density) */
  dither(x, y, w, h, c1, c2, level = 2) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const on = level === 1 ? (i % 2 === 0 && j % 2 === 0) : level === 2 ? ((i + j) % 2 === 0) : level === 3 ? !(i % 2 === 0 && j % 2 === 0) : false; this.set(x + i, y + j, on ? c2 : c1); } }
  /** vertical gradient bands using list of colors */
  bands(x, y, w, h, colors) { const n = colors.length; for (let k = 0; k < n; k++) { const y0 = y + Math.floor((k * h) / n), y1 = y + Math.floor(((k + 1) * h) / n); this.rect(x, y0, w, y1 - y0, colors[k]); } }
  /** stamp sprite rows (strings: '.'=transparent, '0-9a-n' idx) */
  stamp(rows, x, y, flipX = false) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[flipX ? r.length - 1 - i : i]; if (ch !== '.' && ch !== ' ') this.set(x + i, y + j, parseInt(ch, 24)); } }); }
  blit(src, x, y, flipX = false) { for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) { const v = src.d[j * src.w + (flipX ? src.w - 1 - i : i)]; if (v !== T) this.set(x + i, y + j, v); } }
  clone() { const p = new Pix(this.w, this.h); p.d.set(this.d); return p; }
}
/** seeded rng for procedural art (deterministic; no Math.random). */
export function rng(seed) { let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** palette index helper: k = key colour 0..4, s = shade 0(dark2)..3(light1). 20 ink, 21 paper, 22 mid, 23 accent */
export const C = (k, s = 2) => k * 4 + s;
export const INK = 20, PAPER = 21, MID = 22, ACC = 23;

// Minimal PNG writer + palette helpers for Node previews / contact sheets. Owner: render. Node only.
import { deflateSync } from 'node:zlib';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'ascii'); Buffer.from(d).copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };
/** rgb: Uint8Array w*h*3 */
export function encodePng(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Pix (index buffer) -> PNG file, scaled by integer `scale` (nearest). transparent -> bg colour */
export function writePix(file, pix, pal, scale = 1, bg = '#ff00ff') {
  const W = pix.w * scale, H = pix.h * scale, out = new Uint8Array(W * H * 3); const P = pal.map(hex); const B = hex(bg);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = pix.d[Math.floor(y / scale) * pix.w + Math.floor(x / scale)]; const c = v === 255 ? B : P[v]; const o = (y * W + x) * 3; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; }
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, encodePng(W, H, out));
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const ROOT = root;
export function loadPalettes() { return JSON.parse(readFileSync(join(root, 'data/map/palettes.json'), 'utf8')); }

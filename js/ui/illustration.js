// Placeholder event illustration, generated from the illustration id. Owner: ui.
// shortcut: abstract street scene (sky, skyline, ground, figure) tinted by the current palette; replace when render ships `ill_*` art
// (seam: swap the body of drawIllustration for renderer.drawIllustration(id, x, y)).
import { hashStr } from './kit.js';

/** Real art (renderer.drawIllustration, half size 160x90) when the id exists, else the placeholder below. */
export function drawIllustration(k, id, x, y, w, h, real) {
  if (real && real(id, x, y, undefined, true)) { k.frame(x, y, 160, 90, k.c.line); return; }
  const p = k.pal; let seed = hashStr(String(id));
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const px = 4; // chunky pixels
  k.rect(x, y, w, h, p[8 + ((rnd() * 3) | 0)]);                 // sky
  k.rect(x, y + h - 20, w, 20, p[4]);                            // ground
  const n = 5 + ((rnd() * 3) | 0);
  for (let i = 0; i < n; i++) {                                  // skyline
    const bw = 12 + ((rnd() * 4) | 0) * px; const bh = 16 + ((rnd() * 8) | 0) * px; const bx = x + Math.floor((i * w) / n);
    const col = p[12 + ((rnd() * 3) | 0)];
    k.rect(bx, y + h - 20 - bh, Math.min(bw, x + w - bx), bh, col);
    for (let wy = y + h - 16 - bh; wy < y + h - 24; wy += 8) for (let wx = bx + 3; wx < Math.min(bx + bw, x + w) - 4; wx += 7) if (rnd() > 0.45) k.rect(wx, wy, 3, 4, p[23]);
  }
  const fx = x + 20 + ((rnd() * (w - 56)) | 0); const fy = y + h - 20;  // rider figure
  k.rect(fx, fy - 18, 8, 8, p[21]); k.rect(fx - 1, fy - 10, 10, 10, p[23]); k.rect(fx, fy - 2, 3, 4, p[20]); k.rect(fx + 5, fy - 2, 3, 4, p[20]);
  k.rect(fx + 16, fy - 8, 14, 8, p[22]); k.rect(fx + 18, fy - 3, 4, 4, p[20]); k.rect(fx + 26, fy - 3, 4, 4, p[20]); // scooter
  k.frame(x, y, w, h, k.c.line);
}

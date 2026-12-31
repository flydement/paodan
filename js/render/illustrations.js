// Full-screen event illustrations (320x180), pure index-pixel art. Owner: render. Node-safe, deterministic.
import { Pix, C, INK, PAPER, MID, ACC, rng } from './pix.js';
export const ILL_W = 320, ILL_H = 180;

// ---- shorthand: k = key colour 0..4, shade 0 dark2,1 dark1,2 base,3 light1
const b = (k) => C(k, 2), l = (k) => C(k, 3), d = (k) => C(k, 1), dd = (k) => C(k, 0);

/** vertical sky: colours top->bottom, soft dithered seams */
function sky(p, y0, h, cols) {
  const n = cols.length, bh = h / n;
  p.rect(0, y0, p.w, p.h - y0, cols[n - 1]);
  for (let i = 0; i < n; i++) {
    const a = Math.round(y0 + i * bh), e = Math.round(y0 + (i + 1) * bh);
    p.rect(0, a, p.w, e - a, cols[i]);
    if (i < n - 1) { const s = e - 6; p.dither(0, s, p.w, 2, cols[i], cols[i + 1], 1); p.dither(0, s + 2, p.w, 2, cols[i], cols[i + 1], 2); p.dither(0, s + 4, p.w, 2, cols[i], cols[i + 1], 3); }
  }
}
const rnd = (s) => rng('ill:' + s);
function stars(p, seed, n, y1, c1, c2) { const r = rnd(seed); for (let i = 0; i < n; i++) p.set(r() * p.w, r() * y1, r() < 0.3 ? c2 : c1); }
function cloud(p, x, y, w, c1, c2) { p.ellipse(x, y, w, 4, c1); p.ellipse(x - w / 2 | 0, y - 3, w / 2 | 0, 4, c1); p.ellipse(x + w / 3 | 0, y - 4, w / 3 | 0, 4, c1); p.hline(x - w + 2, y + 3, w * 2 - 4, c2); }
function bricks(p, x, y, w, h, c1, c2, bw = 8, bh = 4) { p.rect(x, y, w, h, c1); for (let j = 0; j < h; j += bh) { p.hline(x, y + j, w, c2); const off = ((j / bh) | 0) % 2 ? bw / 2 : 0; for (let i = off; i < w; i += bw) p.vline(x + i, y + j, Math.min(bh, h - j), c2); } }
function win(p, x, y, w, h, glass, frame = INK, lit = false) { p.rect(x, y, w, h, frame); p.rect(x + 1, y + 1, w - 2, h - 2, glass); if (w > 6) p.vline(x + (w >> 1), y + 1, h - 2, frame); if (h > 8) p.hline(x + 1, y + (h >> 1), w - 2, frame); if (lit) p.rect(x + 2, y + 2, 2, 2, PAPER); }
/** block of building with window grid; rows,cols windows */
function tower(p, x, y, w, h, wall, shade, glass, litGlass, seed, cw = 5, ch = 6, gx = 4, gy = 4) {
  const r = rnd(seed); p.rect(x, y, w, h, wall); p.vline(x + w - 1, y, h, shade); p.vline(x + w - 2, y, h, shade); p.hline(x, y, w, shade);
  for (let j = y + 4; j + ch < y + h - 2; j += ch + gy) for (let i = x + 3; i + cw < x + w - 3; i += cw + gx) { const on = r() < 0.4; p.rect(i, j, cw, ch, on ? litGlass : glass); p.hline(i - 1, j + ch, cw + 2, shade); }
}
function skyline(p, seed, base, wall, shade, glass, lit, minH = 30, maxH = 80) {
  const r = rnd(seed); let x = -6;
  while (x < p.w) { const w = 14 + (r() * 22 | 0), h = minH + (r() * (maxH - minH) | 0); tower(p, x, base - h, w, h, wall, shade, glass, lit, seed + x, 3, 4, 3, 4); if (r() < 0.4) p.rect(x + (w >> 1), base - h - 5, 1, 5, shade); x += w + (r() * 3 | 0); }
}
function palm(p, x, y, h, lean, trunk, leaf, leaf2) {
  let tx = x, ty = y;
  for (let i = 0; i < h; i++) { tx = x + Math.round(lean * (i / h) * (i / h) * h); ty = y - i; p.rect(tx, ty, 3, 1, i % 4 === 0 ? dd(0) : trunk); }
  const fr = [[-12, -3], [-9, 4], [12, -3], [9, 4], [0, -10], [-6, -8], [6, -8]];
  for (const [dx, dy] of fr) { p.line(tx + 1, ty, tx + 1 + dx, ty + dy, leaf); p.line(tx + 1, ty + 1, tx + 1 + dx, ty + dy + 1, leaf2); p.line(tx + 1, ty - 1, tx + 1 + dx, ty + dy - 1, leaf); }
  p.disc(tx + 1, ty, 2, trunk);
}
function tree(p, x, y, r, trunk, leaf, leaf2) { p.rect(x - 1, y - r, 3, r + 2, trunk); p.disc(x, y - r - 2, r, leaf); p.disc(x - (r >> 1), y - r, r >> 1, leaf2); p.disc(x + (r >> 1), y - r - 4, r >> 2 || 1, leaf2); p.dither(x - r, y - r - 2, r, r, leaf, leaf2, 1); }
function wire(p, x0, y0, x1, y1, sag, c) { let px = x0, py = y0; for (let i = 1; i <= 24; i++) { const t = i / 24, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag; p.line(px, py, x, y, c); px = x; py = y; } }

// ---- characters (feet at x,y; u = pixel scale; ~16*u tall)
function fig(p, x, y, o = {}) {
  const u = o.u || 1, dir = o.dir === undefined ? 0 : o.dir, skin = o.skin ?? l(2), hair = o.hair ?? INK, top = o.top ?? b(3), bot = o.bot ?? d(1), shoe = o.shoe ?? INK;
  const px = (dx, dy, w, h, c) => p.rect(x + dx * u, y + dy * u, w * u, h * u, c);
  const st = o.step || 0;
  if (!o.sit) {
    px(-3, -4, 2, 4 - (st > 0 ? 1 : 0), bot); px(1, -4, 2, 4 - (st < 0 ? 1 : 0), bot);
    px(-3, -1 - (st > 0 ? 1 : 0), 2, 1, o.bare ? skin : shoe); px(1, -1 - (st < 0 ? 1 : 0), 2, 1, o.bare ? skin : shoe);
    if (dir) { px(dir > 0 ? 0 : -3, -1, 3, 1, o.bare ? skin : shoe); }
  } else { px(-3, -4, 6, 2, bot); px(dir >= 0 ? 3 : -5, -4, 2, 4, bot); px(dir >= 0 ? 3 : -5, -1, 2, 1, shoe); }
  px(-3, -11, 6, 7, top); px(-3, -5, 6, 1, o.belt ?? top);
  if (o.pack) px(dir > 0 ? -6 : 3, -12, 3, 8, o.pack);
  // arms
  const arm = (side, mode) => {
    const ax = side < 0 ? -4 : 3;
    if (mode === 'up') { px(ax, -15, 1, 5, top); px(ax, -16, 1, 1, skin); }
    else if (mode === 'out') { px(side * 3 + (side < 0 ? -3 : 1) + (dir > 0 ? 1 : 0), -9, 4, 1, top); px(dir >= 0 ? 4 : -7, -9, 1, 1, skin); }
    else if (mode === 'fwd') { const hx = dir >= 0 ? 4 : -4 - 4; px(hx, -9, 4, 2, top); px(dir >= 0 ? 8 : -9, -9, 1, 2, skin); }
    else { px(ax, -11, 1, 5, top); px(ax, -6, 1, 1, skin); }
  };
  arm(-1, o.armL); arm(1, o.armR);
  // head
  px(-3, -16, 6, 5, skin);
  if (o.helm !== undefined) { px(-4, -17, 8, 3, o.helm); px(-4, -14, 1, 1, o.helm); px(3, -14, 1, 1, o.helm); px(dir >= 0 ? 0 : -4, -14, 4, 1, d(0)); }
  else if (o.hat !== undefined) { px(-3, -17, 6, 2, o.hat); px(-5, -15, 10, 1, o.hat); }
  else { px(-3, -16, 6, 2, hair); px(-3, -14, 1, 2, hair); px(2, -14, 1, 2, hair); if (o.long) { px(-4, -14, 1, 5, hair); px(3, -14, 1, 5, hair); } }
  if (o.hair2 !== undefined) px(-3, -17, 6, 1, o.hair2);
  const ex = dir > 0 ? 1 : dir < 0 ? -2 : 0;
  if (o.helm === undefined || true) {
    if (!o.sad) { px(-2 + (dir > 0 ? 1 : 0) + (dir < 0 ? -1 : 0), -14, 1, 1, INK); px(1 + (dir > 0 ? 1 : 0) + (dir < 0 ? -1 : 0), -14, 1, 1, INK); }
    else { px(-2 + ex * 0, -14, 1, 1, INK); px(1, -14, 1, 1, INK); px(-3, -15, 2, 1, INK); }
  }
  if (o.smile) { px(-1 + (dir > 0 ? 1 : dir < 0 ? -1 : 0), -12, 2, 1, INK); if (u > 1) { px(-2 + (dir > 0 ? 1 : dir < 0 ? -1 : 0), -13, 1, 1, INK); px(1 + (dir > 0 ? 1 : dir < 0 ? -1 : 0), -13, 1, 1, INK); } }
  else if (o.sad) px(-1, -12, 2, 1, INK); else px(0 + (dir > 0 ? 1 : dir < 0 ? -1 : 0), -12, 1, 1, d(2));
  if (o.blush) { px(-3, -12, 1, 1, ACC); px(2, -12, 1, 1, ACC); }
}
function cat(p, x, y, u, col, col2, dir = 1) {
  const px = (dx, dy, w, h, c) => p.rect(x + (dir > 0 ? dx : -dx - w + 1) * u, y + dy * u, w * u, h * u, c);
  px(-5, -4, 8, 4, col); px(2, -7, 5, 4, col); px(2, -8, 1, 1, col); px(6, -8, 1, 1, col); px(3, -5, 1, 1, INK); px(5, -5, 1, 1, INK);
  px(-6, -8, 1, 5, col); px(-7, -9, 1, 2, col); px(-5, -1, 2, 1, col2); px(1, -1, 2, 1, col2); px(-3, -3, 3, 1, col2);
}
function dog(p, x, y, u, col, col2, dir = 1, head = 0) {
  const px = (dx, dy, w, h, c) => p.rect(x + (dir > 0 ? dx : -dx - w + 1) * u, y + dy * u, w * u, h * u, c);
  px(-8, -8, 14, 6, col); px(-8, -9, 4, 1, col2); px(-9, -11, 2, 4, col); px(-7, -2, 2, 2, col2); px(-3, -2, 2, 2, col); px(2, -2, 2, 2, col2); px(5, -2, 2, 2, col);
  px(6 + head, -8, 6, 6, col); px(11 + head, -5, 2, 3, INK); px(7 + head, -9, 2, 3, col2); px(9 + head, -7, 1, 1, INK); px(-8, -8, 3, 3, col2);
}
function ebike(p, x, y, o = {}) { // x = centre, y = ground
  const dir = o.dir || 1, body = o.body ?? b(3), px = (dx, dy, w, h, c) => p.rect(x + (dir > 0 ? dx : -dx - w + 1), y + dy, w, h, c);
  for (const wx of [-13, 11]) { const cx = x + (dir > 0 ? wx : -wx), cy = y - 6; p.disc(cx, cy, 6, INK); p.disc(cx, cy, 4, d(2)); p.disc(cx, cy, 1, MID); p.set(cx, cy - 4, PAPER); }
  px(-13, -7, 24, 1, INK); px(-8, -13, 14, 7, body); px(-8, -13, 14, 1, l(3)); px(6, -19, 3, 12, body); px(5, -22, 6, 2, INK); px(-3, -17, 8, 3, INK);
  px(-12, -12, 7, 2, d(0)); if (o.box !== false) { px(-16, -24, 13, 11, o.boxc ?? b(2)); px(-16, -24, 13, 2, l(2)); px(-16, -16, 13, 1, d(2)); px(-12, -19, 5, 2, PAPER); }
  px(10, -20, 2, 1, o.lamp ?? l(3));
}
function phone(p, x, y, w, h, scr = PAPER) { p.rect(x, y, w, h, INK); p.rect(x + 1, y + 1, w - 2, h - 2, d(0)); p.rect(x + 2, y + 3, w - 4, h - 6, scr); p.rect(x + (w >> 1) - 1, y + 1, 3, 1, MID); }
function bag(p, x, y, u, c, c2) { p.rect(x, y, 8 * u, 7 * u, c); p.rect(x, y, 8 * u, 2 * u, c2); p.rect(x + 2 * u, y - 2 * u, u, 2 * u, INK); p.rect(x + 5 * u, y - 2 * u, u, 2 * u, INK); p.rect(x + 2 * u, y - 3 * u, 4 * u, u, INK); p.rect(x + 3 * u, y + 3 * u, 2 * u, 2 * u, PAPER); }
function box(p, x, y, w, h, c, c2) { p.rect(x, y, w, h, c); p.rect(x, y, w, 2, c2); p.vline(x + (w >> 1), y, h, c2); p.hline(x, y + h - 1, w, d(2)); }
function steam(p, x, y, n, c, c2) { const r = rnd('st' + x + y); for (let i = 0; i < n; i++) { const sx = x + Math.round(Math.sin(i * 0.9) * 3), sy = y - i * 3; p.rect(sx, sy, 2, 2, i % 2 ? c : c2); if (i % 2) p.set(sx + 2, sy + 1, c2); } }
function lantern(p, x, y, r, c, c2) { p.vline(x, y - 6, 6, INK); p.ellipse(x, y + r, r - 1, r, c); p.dither(x - r + 1, y + 1, r * 2 - 2, r, c, c2, 1); p.rect(x - 2, y, 5, 1, INK); p.rect(x - 2, y + r * 2, 5, 1, INK); p.vline(x, y + r * 2 + 1, 3, c2); }
function star(p, cx, cy, r, c) { p.hline(cx - r, cy, r * 2 + 1, c); p.vline(cx, cy - r, r * 2 + 1, c); p.disc(cx, cy, r >> 1 || 1, c); }
function rain(p, seed, n, x0, y0, w, h, c, c2, len = 7) { const r = rnd(seed); for (let i = 0; i < n; i++) { const x = x0 + r() * w | 0, y = y0 + r() * h | 0; p.line(x, y, x - 2, y + len, r() < 0.5 ? c : c2); } }
function coin(p, x, y, r, c1, c2) { p.disc(x, y, r, c2); p.disc(x, y, r - 1, c1); p.vline(x, y - r + 2, 2 * r - 3, c2); }
function floorPersp(p, y0, c1, c2, cx = 160) { p.rect(0, y0, p.w, p.h - y0, c1); for (let i = -20; i <= 20; i++) p.line(cx + i * 6, y0, cx + i * 26, p.h, c2); for (let j = 0, y = y0; y < p.h; j++) { y += 3 + j * 2; p.hline(0, y, p.w, c2); } }
function ground(p, y, c1, c2, seed) { p.rect(0, y, p.w, p.h - y, c1); p.hline(0, y, p.w, c2); const r = rnd(seed); for (let i = 0; i < 60; i++) p.rect(r() * p.w | 0, y + 3 + (r() * (p.h - y - 4) | 0), 2 + (r() * 3 | 0), 1, c2); }
function shadow(p, x, y, w, c) { p.ellipse(x, y, w, 2, c); }
function sun(p, x, y, r, c1, c2, rays = 0) { for (let i = 0; i < rays; i++) { const a = (i / rays) * Math.PI * 2; p.line(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3), x + Math.cos(a) * (r + 9 + (i % 2) * 5), y + Math.sin(a) * (r + 9 + (i % 2) * 5), c2); } p.disc(x, y, r + 2, c2); p.disc(x, y, r, c1); }
function sweat(p, x, y, c) { p.rect(x, y, 1, 2, c); p.set(x, y + 2, c); p.set(x - 1, y + 2, c); p.set(x + 1, y + 2, c); }
function spark(p, x, y, c) { p.set(x, y, c); p.set(x - 1, y, c); p.set(x + 1, y, c); p.set(x, y - 1, c); p.set(x, y + 1, c); }

// ---------------------------------------------------------------- scenes
const S = {};
S.ill_barefoot_open = (p) => { // dawn
  p.rect(0, 0, 320, 180, d(2)); p.dither(0, 0, 320, 70, d(2), d(1), 2);
  bricks(p, 0, 0, 60, 130, d(1), dd(1), 10, 5); bricks(p, 260, 0, 60, 130, d(1), dd(1), 10, 5);
  p.rect(60, 18, 200, 112, d(2)); // wall
  p.rect(98, 14, 124, 116, dd(0)); p.rect(102, 18, 116, 112, INK);// door frame / dark inside
  p.rect(104, 20, 112, 110, l(3)); p.dither(104, 20, 112, 50, l(3), l(2), 1); p.dither(104, 70, 112, 60, l(3), b(2), 1); // warm interior
  p.rect(104, 20, 112, 3, b(2)); p.rect(150, 22, 20, 14, b(1)); p.rect(152, 24, 16, 10, l(1)); // wall picture
  p.rect(108, 60, 20, 40, d(2)); p.rect(110, 62, 16, 36, b(2)); p.rect(112, 66, 12, 28, l(2)); // inner shelf
  p.rect(190, 90, 22, 40, d(2)); p.rect(192, 92, 18, 36, b(4)); p.disc(201, 88, 8, b(4)); p.disc(197, 84, 4, l(4)); // plant
  p.rect(190, 118, 22, 12, b(3));
  p.rect(216, 20, 8, 110, d(0)); // door leaf (open) edge
  p.tri(216, 18, 258, 30, 258, 130, d(3)); p.tri(216, 18, 216, 130, 258, 130, d(3)); p.rect(222, 40, 28, 70, b(3)); p.rect(224, 42, 24, 66, d(3)); p.disc(248, 80, 2, ACC);
  p.rect(0, 130, 320, 50, b(2)); p.dither(0, 130, 320, 6, d(2), b(2), 2); for (let i = 0; i < 12; i++) p.vline(i * 28 + 4, 134, 46, d(2));
  p.rect(110, 128, 100, 6, b(3)); p.rect(110, 128, 100, 1, l(3)); // doormat
  p.rect(262, 138, 40, 3, d(0)); p.rect(264, 120, 36, 3, d(0)); p.rect(266, 124, 14, 14, b(3)); p.rect(284, 124, 14, 14, b(1));
  fig(p, 160, 134, { u: 3, bare: true, smile: true, blush: true, dir: 0, top: l(4), bot: d(3) });
  cat(p, 130, 140, 3, l(3), b(2), 1);
  fig(p, 60, 168, { u: 2, dir: 1, helm: b(3), top: b(3), bot: d(1), armR: 'fwd', smile: true });
  bag(p, 80, 142, 2, b(2), l(2)); shadow(p, 60, 168, 12, d(1)); shadow(p, 160, 142, 20, d(2)); spark(p, 120, 50, PAPER); spark(p, 200, 40, PAPER);
};
S.ill_dog_steals = (p) => { // noon
  sky(p, 0, 70, [l(4), l(3), l(2)]); p.rect(130, 0, 60, 60, l(4)); p.dither(130, 0, 60, 60, l(4), l(3), 1);
  skyline(p, 'dogsk', 90, b(1), d(1), d(0), l(3), 30, 70); // far
  tower(p, 0, 10, 100, 130, b(2), d(2), d(0), l(3), 'dogL', 6, 8, 6, 6); tower(p, 220, 0, 110, 140, b(2), d(2), d(0), l(3), 'dogR', 6, 8, 6, 6);
  p.rect(0, 100, 60, 4, d(2)); p.rect(0, 100, 60, 1, l(2)); p.rect(222, 80, 50, 4, d(2));
  wire(p, 0, 20, 220, 6, 14, INK); wire(p, 0, 40, 220, 18, 18, INK); wire(p, 0, 55, 222, 30, 10, d(0));
  for (let i = 0; i < 4; i++) p.rect(10 + i * 14, 84 + (i % 2) * 3, 8, 14, [b(4), b(3), l(4), b(2)][i]); p.hline(6, 83, 60, INK); // laundry line
  ground(p, 125, d(2), b(1), 'dogg'); p.rect(60, 125, 170, 55, l(1)); p.dither(60, 125, 170, 55, l(1), l(2), 1); p.rect(100, 70, 120, 56, b(2)); p.dither(100, 70, 120, 56, b(2), l(3), 1); for (let i = 0; i < 8; i++) p.hline(70 + i * 3, 128 + i * 7, 150 - i * 6, d(2));
  p.rect(236, 110, 16, 22, d(1)); p.rect(234, 108, 20, 4, b(1)); p.rect(238, 114, 2, 12, d(0)); // bin
  dog(p, 140, 160, 3, d(3), dd(3), 1, 0);
  box(p, 190, 150, 28, 16, b(3), l(3)); p.frame(190, 150, 28, 16, INK); p.rect(188, 142, 12, 8, l(3)); p.frame(188, 142, 12, 8, INK); p.rect(206, 142, 14, 7, l(3)); p.frame(206, 142, 14, 7, INK); for (let i = 0; i < 6; i++) p.rect(196 + i * 3, 146 + (i % 2), 2, 2, PAPER); p.dither(190, 150, 28, 4, l(3), PAPER, 2);
  spark(p, 226, 150, l(3)); p.rect(228, 168, 2, 2, PAPER);
  fig(p, 60, 160, { u: 2, dir: 1, helm: b(3), top: b(3), armL: 'up', armR: 'up', step: 1 }); p.line(80, 120, 86, 112, INK); p.line(84, 126, 94, 124, INK); p.line(80, 134, 88, 138, INK);
  p.rect(30, 156, 4, 4, d(1)); shadow(p, 140, 162, 28, d(2)); shadow(p, 60, 162, 10, d(2));
};
S.ill_elevator_queue = (p) => { // noon
  p.rect(0, 0, 320, 180, b(2)); p.dither(0, 0, 320, 30, d(2), b(2), 1); p.rect(0, 0, 320, 14, d(1)); for (let i = 0; i < 6; i++) { p.rect(30 + i * 52, 4, 30, 6, l(3)); p.hline(30 + i * 52, 9, 30, PAPER); }
  p.rect(30, 30, 260, 6, d(0)); p.rect(30, 36, 260, 70, d(1));
  for (let i = 0; i < 3; i++) { const x = 52 + i * 78; p.rect(x - 4, 38, 64, 68, d(0)); p.rect(x, 40, 28, 66, l(1)); p.rect(x + 30, 40, 28, 66, l(1)); p.vline(x + 28, 40, 66, INK); p.rect(x + 2, 42, 24, 62, MID); p.dither(x + 2, 42, 24, 62, MID, l(1), 1); p.rect(x + 32, 42, 24, 62, MID); p.dither(x + 32, 42, 24, 62, MID, l(1), 1); p.rect(x + 4, 46, 2, 30, PAPER); p.rect(x + 34, 46, 2, 30, PAPER);
    p.rect(x + 14, 28, 36, 9, INK); p.rect(x + 17, 30, 3, 5, i === 1 ? ACC : d(3)); p.rect(x + 22, 30, 3, 5, d(3)); p.tri(x + 36, 34, x + 42, 34, x + 39, 30, i === 2 ? l(3) : d(3)); p.rect(x + 62, 66, 5, 10, MID); p.rect(x + 63, 68, 3, 2, ACC); }
  p.rect(280, 36, 40, 70, b(1)); p.rect(284, 44, 30, 44, d(1)); p.rect(288, 48, 22, 14, l(4)); // notice board
  p.rect(0, 106, 320, 74, b(2)); floorPersp(p, 106, l(2), b(2)); p.dither(0, 106, 320, 6, d(1), l(2), 2);
  p.rect(10, 110, 6, 16, d(2)); p.disc(13, 106, 6, b(4)); p.disc(11, 102, 3, l(4)); // plant
  const q = [[100, 126, 1], [130, 130, 1], [160, 134, 0], [192, 140, 0], [226, 148, 0], [262, 158, 0]];
  const cols = [b(3), l(4), b(1), b(2), d(3), b(4)];
  q.forEach(([x, y], i) => { fig(p, x, y, { u: 1 + (i > 2 ? 1 : 0), dir: -1, top: cols[i], bot: [d(1), d(2), d(0), d(1), d(3), d(1)][i], hair: i % 2 ? dd(2) : INK, sad: i > 2, pack: i === 3 ? b(3) : undefined, long: i === 4 }); shadow(p, x, y + 1, 6 + i, d(2)); });
  fig(p, 76, 154, { u: 2, dir: 1, helm: b(3), top: b(3), armL: 'down', sad: true }); bag(p, 50, 138, 2, b(2), l(2)); shadow(p, 76, 155, 12, d(2));
  for (let i = 0; i < 3; i++) { p.rect(112 + i * 30, 90 - i * 2, 6, 3, INK); } sweat(p, 82, 126, l(4)); sweat(p, 70, 130, l(4));
  p.rect(250, 70, 22, 22, l(4)); p.disc(261, 81, 8, PAPER); p.line(261, 81, 261, 75, INK); p.line(261, 81, 266, 83, INK); // clock
};
S.ill_rain_delivery = (p) => { // rainnight
  sky(p, 0, 90, [dd(0), d(0), d(1), b(1)]); cloud(p, 70, 20, 40, d(1), dd(1)); cloud(p, 230, 34, 50, d(1), dd(1));
  skyline(p, 'rainsk', 118, d(1), dd(1), d(0), l(3), 40, 90);
  tower(p, 0, 40, 70, 90, b(1), d(1), d(0), l(3), 'rainL', 6, 8, 6, 6); tower(p, 250, 30, 80, 100, b(1), d(1), d(0), l(3), 'rainR', 6, 8, 6, 6);
  p.rect(0, 128, 320, 52, d(1)); p.rect(0, 128, 320, 3, b(1)); p.dither(0, 131, 320, 6, b(1), d(1), 2); for (let i = 0; i < 8; i++) p.rect(14 + i * 42, 152, 22, 2, MID);
  p.vline(196, 60, 70, INK); p.hline(190, 60, 7, INK); p.rect(184, 58, 8, 4, l(3)); p.dither(170, 62, 36, 66, d(1), b(1), 1); p.dither(176, 62, 24, 66, d(1), b(1), 2);
  for (const [x, w] of [[50, 20], [250, 26], [130, 14]]) { p.ellipse(x, 168, w, 4, b(2)); p.ellipse(x, 168, w - 4, 2, b(3)); }
  p.ellipse(110, 150, 30, 5, d(2)); ebike(p, 110, 162, { dir: 1, body: b(3), boxc: l(3), lamp: PAPER }); // rider
  p.tri(104, 128, 92, 150, 122, 150, b(3)); p.tri(104, 128, 104, 150, 122, 150, d(3)); p.rect(100, 120, 10, 8, b(3)); p.rect(100, 118, 10, 3, d(3)); p.rect(106, 123, 4, 3, l(3)); p.rect(122, 146, 2, 6, INK); p.rect(124, 136, 2, 10, INK);
  p.tri(130, 154, 190, 140, 190, 168, d(3)); p.dither(130, 142, 60, 28, d(1), l(3), 1);
  rain(p, 'rn1', 220, 0, 0, 330, 170, l(4), MID, 8); rain(p, 'rn2', 90, 0, 90, 330, 90, PAPER, l(4), 6);
  for (let i = 0; i < 12; i++) { const x = 20 + i * 26; p.set(x, 170, l(4)); p.set(x + 3, 171, l(4)); p.set(x - 3, 171, l(4)); }
};
S.ill_village_maze = (p) => { // dusk
  sky(p, 0, 60, [b(3), l(3), b(4)]); p.rect(138, 0, 44, 70, l(3)); p.dither(138, 0, 44, 70, l(3), l(4), 1);
  // far towers
  tower(p, 100, 30, 34, 100, d(2), d(1), d(0), l(3), 'vmA', 4, 5, 3, 4); tower(p, 188, 20, 38, 110, d(2), d(1), d(0), l(3), 'vmB', 4, 5, 3, 4);
  // near handshake towers
  tower(p, -10, 0, 96, 150, b(1), d(0), d(0), l(3), 'vmL', 5, 6, 3, 5); tower(p, 235, -5, 100, 160, b(1), d(0), d(0), l(3), 'vmR', 5, 6, 3, 5);
  tower(p, 78, 40, 30, 110, b(2), d(2), d(0), b(3), 'vmM', 4, 5, 3, 4);
  for (const [x, y] of [[8, 60], [20, 100], [60, 80], [250, 70], [270, 120], [296, 50]]) { p.rect(x, y, 10, 6, MID); p.rect(x + 1, y + 1, 8, 4, PAPER); p.vline(x + 4, y + 1, 4, MID); } // AC
  for (const [x, y] of [[44, 90], [262, 100]]) { p.rect(x, y, 16, 2, INK); p.rect(x, y - 8, 1, 8, INK); p.rect(x + 15, y - 8, 1, 8, INK); }
  for (let i = 0; i < 9; i++) wire(p, 10 + i * 6, 6 + i * 12, 250 + (i * 7) % 60, 20 + ((i * 29) % 70), 14 + i * 2, i % 3 ? INK : d(0)); for (let i = 0; i < 5; i++) wire(p, 90, 20 + i * 18, 240, 60 + i * 12, -10, INK);
  p.rect(0, 150, 320, 30, d(2)); p.tri(90, 150, 230, 150, 160, 100, d(2)); p.rect(130, 100, 60, 52, d(2)); p.tri(110, 152, 210, 152, 160, 108, b(2)); p.dither(110, 130, 100, 22, b(2), l(2), 1);
  p.rect(100, 126, 8, 24, d(1)); p.rect(210, 120, 10, 30, d(1)); // forks
  ground(p, 152, d(2), b(1), 'vmg'); p.tri(40, 180, 120, 180, 100, 152, b(2)); p.tri(200, 180, 280, 180, 220, 152, b(2));
  fig(p, 160, 168, { u: 2, dir: 0, helm: b(3), top: b(3), armR: 'fwd', sad: true }); phone(p, 166, 142, 8, 12, l(4)); shadow(p, 160, 169, 12, d(1));
  for (let i = 0; i < 6; i++) { const a = i * 1.05; p.set(160 + Math.cos(a) * (6 + i), 126 + Math.sin(a) * (3 + i * 0.6), INK); } p.disc(160, 122, 1, INK);
  ebike(p, 262, 176, { dir: -1, body: b(3) });
};
S.ill_stairs_climb = (p) => { // dusk
  p.rect(0, 0, 320, 180, d(2)); bricks(p, 0, 0, 320, 180, d(2), d(1), 12, 6); p.dither(0, 0, 320, 40, d(0), d(2), 1);
  p.rect(0, 0, 36, 180, dd(0)); p.rect(284, 0, 36, 180, dd(0)); // arcade pillars
  p.rect(36, 0, 248, 6, l(2)); for (let i = 0; i < 3; i++) { const x = 60 + i * 80; p.rect(x, 16, 36, 44, dd(0)); p.rect(x + 3, 19, 30, 38, b(3)); p.dither(x + 3, 19, 30, 38, b(3), l(3), 1); p.vline(x + 18, 19, 38, INK); p.hline(x + 3, 38, 30, INK); p.rect(x - 2, 60, 40, 3, d(0)); p.ellipse(x + 18, 16, 18, 8, dd(0)); }
  p.rect(238, 70, 40, 90, d(0)); p.rect(242, 74, 32, 80, b(3)); // door glow
  // stairs diagonal up-right
  for (let i = 0; i < 12; i++) { const x = 40 + i * 20, y = 170 - i * 11; p.rect(x, y, 22, 4, b(2)); p.rect(x, y, 22, 1, l(2)); p.rect(x + 2, y + 4, 18, 7, d(1)); p.dither(x + 2, y + 4, 18, 7, d(1), dd(1), 1); p.hline(x + 2, y + 10, 18, INK); }
  p.line(46, 154, 270, 22, INK); p.line(46, 155, 270, 23, d(0)); for (let i = 0; i < 12; i++) { const x = 44 + i * 20, y = 158 - i * 11; p.vline(x, y - 12, 12, d(2)); p.rect(x - 1, y - 13, 3, 2, b(2)); }
  p.vline(150, 0, 20, INK); p.disc(150, 24, 5, l(3)); p.disc(150, 24, 3, PAPER); p.rect(146, 18, 8, 2, INK); p.dither(130, 24, 40, 30, d(2), l(3), 1); // lamp
  fig(p, 130, 126 - 0, { u: 2, dir: 1, helm: b(3), top: b(3), armR: 'down', step: 1, sad: true, pack: b(2) });
  bag(p, 148, 122, 2, b(2), l(2)); p.rect(147, 120, 1, 6, INK);
  p.rect(100, 126, 6, 1, INK); sweat(p, 118, 98, l(4)); sweat(p, 136, 104, l(4));
  for (let i = 0; i < 5; i++) p.rect(60 + i * 5, 168 - i * 3, 2, 1, d(0));
  p.rect(4, 150, 28, 30, b(1)); p.rect(8, 144, 20, 8, b(1)); tree(p, 18, 150, 8, d(1), b(4), d(4));
  ground(p, 172, dd(1), dd(0), 'stg');
};
S.ill_front_desk = (p) => { // noon
  p.rect(0, 0, 320, 180, l(2)); p.rect(0, 0, 320, 8, d(1)); for (let i = 0; i < 5; i++) { p.rect(24 + i * 66, 2, 30, 4, l(4)); } 
  p.rect(0, 8, 320, 100, l(2)); p.dither(0, 8, 320, 100, l(2), l(3), 1);
  p.rect(60, 24, 200, 70, b(1)); p.rect(64, 28, 192, 62, d(1)); p.disc(160, 59, 18, l(3)); p.disc(160, 59, 12, b(3)); p.rect(150, 53, 20, 12, d(0)); // logo wall (no text)
  p.rect(280, 24, 20, 20, PAPER); p.frame(280, 24, 20, 20, INK); p.line(290, 34, 290, 28, INK); p.line(290, 34, 294, 36, INK); // clock
  p.rect(10, 70, 14, 40, d(2)); p.disc(17, 64, 14, b(1)); p.disc(12, 56, 7, b(2)); p.disc(24, 58, 6, d(1));
  p.rect(0, 108, 320, 72, d(2)); floorPersp(p, 108, b(2), d(2)); p.dither(0, 108, 320, 5, d(1), b(2), 2);
  fig(p, 160, 104, { u: 2, dir: 0, top: b(1), bot: d(1), hair: INK, long: true, smile: true, armL: 'down', armR: 'fwd' });
  p.rect(70, 100, 180, 40, b(3)); p.rect(70, 100, 180, 4, l(3)); p.rect(70, 104, 180, 36, d(3)); p.dither(70, 104, 180, 36, d(3), b(3), 1); p.rect(66, 96, 188, 5, d(0)); p.hline(66, 96, 188, l(2));
  p.rect(190, 90, 14, 6, l(4)); p.rect(188, 84, 20, 12, d(0)); p.rect(190, 86, 16, 8, l(3)); // monitor
  p.rect(100, 92, 36, 6, PAPER); for (let i = 0; i < 3; i++) p.hline(103, 93 + i * 2 - 0, 28 - i * 4, MID); p.line(120, 98, 126, 94, ACC); p.rect(140, 94, 2, 6, ACC); // sign-in sheet+pen
  p.rect(214, 92, 8, 8, ACC); p.rect(214, 92, 8, 2, l(3)); // bell
  fig(p, 110, 168, { u: 2, dir: 1, helm: b(3), top: b(3), armR: 'fwd', smile: true }); bag(p, 138, 142, 2, b(2), l(2)); shadow(p, 110, 169, 12, d(2));
  fig(p, 40, 146, { u: 1, dir: 1, top: b(4), bot: d(1), hair: dd(2), pack: b(1) }); fig(p, 280, 150, { u: 1, dir: -1, top: l(4), bot: d(3) });
};
S.ill_gate_guard = (p) => { // dawn
  sky(p, 0, 90, [b(1), b(2), l(2), l(3)]); sun(p, 250, 62, 14, l(3), PAPER, 0);
  tower(p, 10, 6, 70, 130, b(3), d(3), d(1), l(3), 'ggA', 4, 5, 4, 5); tower(p, 100, 26, 56, 110, l(3), b(3), d(1), PAPER, 'ggB', 4, 5, 4, 5); tower(p, 200, 16, 62, 120, b(3), d(3), d(1), l(3), 'ggC', 4, 5, 4, 5);
  p.rect(0, 120, 320, 20, b(4)); p.dither(0, 120, 320, 20, b(4), d(4), 1); tree(p, 280, 130, 12, d(1), b(4), d(4)); tree(p, 20, 130, 14, d(1), b(4), d(4)); tree(p, 150, 128, 9, d(1), l(4), b(4));
  p.rect(0, 138, 320, 42, d(1)); p.hline(0, 138, 320, l(2)); for (let i = 0; i < 6; i++) p.rect(10 + i * 56, 164, 28, 2, l(2)); p.rect(0, 156, 320, 1, MID);
  p.rect(176, 90, 56, 54, b(2)); p.rect(172, 86, 64, 6, d(0)); p.tri(170, 86, 238, 86, 204, 70, d(1)); p.rect(180, 98, 26, 20, l(4)); p.frame(180, 98, 26, 20, INK); p.rect(212, 98, 14, 46, d(2)); p.rect(214, 100, 10, 40, b(3)); p.rect(180, 120, 26, 24, d(2)); // booth
  fig(p, 193, 122, { u: 1, dir: 0, hat: d(0), top: d(1), bot: d(0), smile: true }); p.rect(180, 120, 26, 2, d(0)); fig(p, 193, 118, { u: 1, dir: 0, hat: d(0), top: d(1), bot: d(0) });
  p.rect(236, 118, 6, 26, d(0)); p.disc(239, 116, 4, ACC); // pole post
  for (let i = 0; i < 6; i++) { p.rect(100 + i * 0 + i * 23 - 0, 128, 0, 0, INK); }
  p.rect(86, 128, 150, 5, PAPER); for (let i = 0; i < 6; i++) p.rect(90 + i * 24, 128, 12, 5, ACC); p.rect(86, 133, 150, 1, d(2));
  p.rect(30, 132, 6, 14, d(0)); p.rect(26, 128, 14, 6, d(0));
  ebike(p, 70, 172, { dir: 1, body: b(3) }); fig(p, 74, 142, { u: 1, dir: 1, helm: b(3), top: b(3), bot: d(1), sit: true }); shadow(p, 70, 174, 24, d(0));
  for (let i = 0; i < 4; i++) p.rect(8 + i * 10, 124, 2, 14, d(0));
  for (let i = 0; i < 4; i++) sweat(p, 56 + i * 0, 110, l(4)); spark(p, 100, 40, PAPER);
};
S.ill_doorstep_photo = (p) => { // dusk
  p.rect(0, 0, 320, 180, d(1)); bricks(p, 0, 0, 320, 180, d(1), d(0), 14, 6); p.dither(0, 0, 320, 100, dd(0), d(1), 1); p.rect(0, 0, 320, 8, dd(0));
  p.rect(110, 10, 100, 130, dd(0)); p.rect(114, 14, 92, 126, b(1)); p.rect(120, 22, 80, 118, d(1)); p.rect(124, 26, 72, 52, b(1)); p.rect(124, 88, 72, 48, b(1)); p.frame(124, 26, 72, 52, d(0)); p.frame(124, 88, 72, 48, d(0)); p.disc(186, 84, 3, ACC); p.rect(182, 82, 1, 4, d(0)); p.disc(160, 38, 4, INK); p.disc(160, 38, 2, MID); p.rect(150, 46, 20, 8, l(3)); p.frame(150, 46, 20, 8, INK); // door w/ peephole+blank plate
  p.rect(60, 20, 18, 50, b(2)); p.rect(62, 22, 14, 18, l(3)); p.dither(62, 22, 14, 18, l(3), PAPER, 1); p.rect(240, 40, 24, 36, b(2)); p.rect(244, 46, 16, 20, l(3));  // lamps/notice
  p.rect(0, 140, 320, 40, b(2)); p.dither(0, 140, 320, 5, d(1), b(2), 2); p.hline(0, 146, 320, d(2));
  p.rect(120, 138, 80, 6, b(3)); p.rect(120, 138, 80, 1, l(3)); // mat
  bag(p, 146, 122, 3, b(2), l(2)); p.rect(144, 142, 28, 2, d(1)); p.rect(154, 132, 8, 7, PAPER); // bag on doormat
  fig(p, 262, 176, { u: 3, dir: -1, helm: b(3), top: b(3), armL: 'fwd', smile: true }); phone(p, 214, 118, 14, 22, l(4));
  p.frame(212, 116, 18, 26, PAPER); p.hline(212, 116, 6, ACC); p.vline(212, 116, 6, ACC);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.line(172 + Math.cos(a) * 20, 128 + Math.sin(a) * 20, 172 + Math.cos(a) * 28, 128 + Math.sin(a) * 28, i % 2 ? PAPER : l(3)); }
  p.dither(190, 120, 30, 20, d(1), PAPER, 1); star(p, 224, 124, 3, PAPER); shadow(p, 262, 177, 30, d(0));
  p.rect(20, 150, 50, 20, b(1)); p.rect(26, 146, 14, 4, l(3)); p.disc(30, 140, 5, b(4)); // shoe rack plant
};
S.ill_dead_battery = (p) => { // dusk
  sky(p, 0, 110, [d(1), b(1), b(2), b(3), l(3)]); sun(p, 90, 112, 22, l(3), PAPER, 0);
  p.rect(0, 100, 320, 20, d(1)); skyline(p, 'dbsk', 128, d(0), dd(0), dd(1), l(3), 20, 60);
  for (let i = 0; i < 4; i++) { const x = 40 + i * 90; p.vline(x, 70, 70, INK); p.hline(x - 8, 78, 16, INK); p.hline(x - 6, 86, 12, INK); } wire(p, 40, 78, 130, 78, 5, INK); wire(p, 130, 78, 220, 78, 5, INK); wire(p, 220, 78, 310, 78, 5, INK);
  ground(p, 128, d(1), d(0), 'dbg'); p.rect(0, 128, 320, 3, b(1)); p.rect(0, 160, 320, 3, l(2)); for (let i = 0; i < 8; i++) p.rect(8 + i * 42, 148, 22, 2, b(2));
  const bx = 200, by = 36; p.rect(bx, by, 64, 32, INK); p.rect(bx + 3, by + 3, 58, 26, d(0)); p.rect(bx + 64, by + 10, 5, 12, INK); p.rect(bx + 5, by + 5, 8, 22, ACC); p.dither(bx + 13, by + 5, 6, 22, d(0), ACC, 1); p.frame(bx, by, 64, 32, PAPER); p.rect(bx + 64, by + 10, 5, 12, PAPER);
  ebike(p, 140, 160, { dir: 1, body: b(3), lamp: d(0) }); fig(p, 98, 160, { u: 2, dir: 1, helm: b(3), top: b(3), armR: 'fwd', step: 1, sad: true });
  p.rect(112, 134, 20, 2, b(3)); sweat(p, 86, 124, l(4)); sweat(p, 112, 118, l(4));
  p.ellipse(160, 165, 54, 3, dd(0)); p.ellipse(104, 163, 14, 2, dd(0)); for (let i = 0; i < 4; i++) p.set(150 + i * 4, 120 + (i % 2) * 2, dd(0));
};
S.ill_swap_station = (p) => { // noon
  sky(p, 0, 90, [l(4), l(3)]); cloud(p, 60, 30, 26, PAPER, l(4)); cloud(p, 260, 22, 20, PAPER, l(4)); skyline(p, 'swsk', 120, b(2), d(2), d(0), l(3), 20, 50);
  tree(p, 20, 130, 14, d(1), b(1), d(1)); tree(p, 300, 130, 12, d(1), b(1), d(1));
  ground(p, 126, d(1), d(0), 'swg'); p.rect(0, 126, 320, 4, MID); p.rect(0, 160, 320, 20, b(2)); p.dither(0, 160, 320, 4, d(1), b(2), 2);
  p.rect(100, 14, 140, 6, d(0)); p.rect(104, 20, 6, 108, d(0)); p.rect(236, 20, 6, 108, d(0)); p.rect(100, 10, 144, 5, ACC);
  p.rect(112, 26, 116, 102, b(1)); p.rect(112, 26, 116, 6, d(1)); p.tri(166, 28, 158, 40, 170, 40, ACC); p.tri(172, 36, 164, 52, 172, 50, ACC); p.rect(112, 126, 116, 4, d(0));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = 118 + c * 27, y = 56 + r * 18; p.rect(x, y, 24, 15, d(0)); p.rect(x + 1, y + 1, 22, 13, (r + c) % 3 ? b(4) : (r * 4 + c) % 2 ? ACC : d(3)); p.hline(x + 1, y + 1, 22, l(4)); p.rect(x + 20, y + 5, 2, 4, PAPER); }
  p.rect(118, 44, 104, 8, INK); p.rect(120, 46, 60, 4, b(4));
  fig(p, 76, 170, { u: 2, dir: 1, helm: b(3), top: b(3), armR: 'fwd', smile: true }); p.rect(97, 142, 16, 8, b(4)); p.rect(97, 142, 16, 2, l(4)); p.rect(112, 144, 3, 4, PAPER);
  ebike(p, 270, 168, { dir: -1, body: b(3), box: true }); p.rect(246, 168, 0, 0, INK);
  shadow(p, 76, 171, 14, d(0)); spark(p, 140, 90, PAPER); spark(p, 190, 70, PAPER);
};
S.ill_campus_locker = (p) => { // noon
  sky(p, 0, 80, [l(4), l(3)]); tower(p, 0, 16, 90, 100, b(2), d(2), d(0), l(4), 'cpA', 6, 7, 5, 5); tower(p, 230, 0, 100, 120, b(2), d(2), d(0), l(4), 'cpB', 6, 7, 5, 5);
  tree(p, 120, 118, 20, d(1), b(1), d(1)); tree(p, 190, 120, 16, d(1), b(1), d(1));
  p.rect(0, 116, 320, 64, d(2)); p.dither(0, 116, 320, 4, d(2), b(2), 2);
  p.rect(60, 36, 200, 100, d(0)); const cc = [b(3), b(1), l(3), b(4), b(2)];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) { const x = 64 + c * 24, y = 40 + r * 24; p.rect(x, y, 22, 22, d(0)); p.rect(x + 1, y + 1, 20, 20, cc[(r * 3 + c * 2) % 5]); p.hline(x + 1, y + 1, 20, l(3)); p.rect(x + 14, y + 8, 4, 5, PAPER); p.rect(x + 4, y + 4, 6, 3, d(0)); if (r === 1 && c === 5) { p.rect(x + 1, y + 1, 20, 20, INK); p.rect(x + 3, y + 7, 16, 12, l(3)); } }
  p.rect(62, 136, 196, 4, d(0)); p.rect(122, 88, 22, 22, d(0)); p.rect(124, 90, 18, 18, l(3)); box(p, 126, 96, 14, 11, b(3), l(3));
  fig(p, 100, 176, { u: 2, dir: 1, top: b(1), bot: d(1), hair: INK, pack: b(3), smile: true, blush: true, armR: 'up' }); fig(p, 220, 176, { u: 2, dir: -1, top: l(4), bot: d(3), hair: dd(2), long: true, smile: true, pack: b(2) });
  fig(p, 270, 162, { u: 1, dir: -1, top: b(3), bot: d(1) }); fig(p, 40, 160, { u: 1, dir: 1, top: b(4), bot: d(1), pack: b(1) });
  shadow(p, 100, 177, 12, d(1)); shadow(p, 220, 177, 12, d(1)); spark(p, 134, 80, ACC); spark(p, 114, 86, ACC);
};
S.ill_night_market = (p) => { // night
  sky(p, 0, 80, [dd(0), d(0), d(1)]); stars(p, 'nmst', 60, 50, PAPER, l(3)); sun(p, 280, 24, 9, l(4), l(2), 0);
  skyline(p, 'nmsk', 100, d(1), d(0), d(0), l(3), 30, 70); p.rect(0, 100, 320, 80, d(1)); p.dither(0, 100, 320, 80, d(1), d(0), 1);
  for (let i = 0; i < 4; i++) { const x = 6 + i * 80; p.rect(x, 78, 72, 6, i % 2 ? b(3) : b(1)); for (let j = 0; j < 9; j++) p.rect(x + j * 8, 78, 4, 6, i % 2 ? l(3) : l(2)); p.rect(x + 2, 84, 3, 56, d(0)); p.rect(x + 66, 84, 3, 56, d(0)); p.rect(x + 2, 108, 68, 28, d(2)); p.rect(x + 2, 108, 68, 3, b(2)); p.dither(x + 4, 90, 64, 18, d(0), l(3), 1); }
  for (let i = 0; i < 14; i++) { const x = i * 24 + 10; p.rect(x, 0, 0, 0, INK); lantern(p, x, 14 + ((i * 7) % 12), 5, i % 3 === 0 ? ACC : b(3), l(3)); } p.line(0, 8, 320, 14, INK);
  for (let i = 0; i < 28; i++) p.set(i * 12 + 4, 40 + (i % 3) * 3, l(3));
  p.rect(0, 140, 320, 40, b(1)); p.dither(0, 140, 320, 6, d(2), b(1), 2); p.dither(0, 146, 320, 34, b(1), d(1), 1);
  steam(p, 40, 106, 8, l(4), PAPER); steam(p, 120, 108, 7, l(4), PAPER); steam(p, 200, 106, 9, l(4), PAPER); steam(p, 276, 108, 6, l(4), PAPER);
  for (const x of [28, 108, 188, 264]) { p.disc(x + 6, 120, 7, d(0)); p.disc(x + 6, 120, 5, b(3)); p.rect(x + 14, 118, 8, 6, l(3)); }
  fig(p, 80, 160, { u: 2, dir: 1, top: b(3), bot: d(1), hair: INK, smile: true }); fig(p, 150, 156, { u: 2, dir: -1, top: b(2), bot: d(2), hair: dd(2), long: true, smile: true });
  fig(p, 230, 162, { u: 2, dir: -1, helm: b(3), top: b(1), armR: 'fwd', smile: true }); bag(p, 204, 140, 2, b(3), l(3)); fig(p, 290, 152, { u: 1, dir: -1, top: l(3), bot: d(1) }); fig(p, 20, 152, { u: 1, dir: 1, top: b(1), bot: d(2) });
  box(p, 262, 128, 6, 4, ACC, l(3)); for (let i = 0; i < 6; i++) p.rect(32 + i * 8, 130, 2, 6, ACC);
};
S.ill_late_review = (p) => { // rainnight
  sky(p, 0, 180, [dd(0), d(0), d(1)]); rain(p, 'lr1', 160, 0, 0, 330, 170, b(1), l(3), 6); cloud(p, 70, 40, 42, d(2), d(1)); cloud(p, 260, 30, 34, d(2), d(1)); rain(p, 'lr2', 40, 40, 50, 60, 100, l(3), PAPER, 6);
  p.rect(100, 10, 120, 140, INK); p.rect(103, 13, 114, 134, d(1)); p.rect(106, 20, 108, 124, PAPER); p.rect(144, 14, 32, 3, MID);
  p.rect(106, 20, 108, 14, l(3)); p.disc(120, 27, 5, b(2)); p.rect(130, 24, 40, 3, d(2)); p.rect(130, 29, 26, 2, MID);
  for (let i = 0; i < 5; i++) { const x = 114 + i * 18; star(p, x, 48, 5, i === 0 ? ACC : l(3)); if (i > 0) { p.disc(x, 48, 4, l(3)); p.disc(x, 48, 2, MID); } } for (let i = 1; i < 5; i++) { p.hline(110 + i * 18, 48, 8, MID); }
  for (let i = 0; i < 6; i++) p.rect(112, 62 + i * 8, 96 - (i % 3) * 18, 3, i % 2 ? MID : l(1));
  p.disc(184, 118, 14, b(3)); p.disc(184, 118, 12, l(3)); p.rect(178, 114, 2, 3, INK); p.rect(188, 114, 2, 3, INK); p.hline(179, 124, 10, INK); p.set(178, 125, INK); p.set(189, 125, INK); p.rect(177, 120, 1, 3, l(4));
  p.rect(112, 112, 40, 26, d(2)); p.rect(114, 114, 36, 22, b(1)); p.rect(150, 124, 14, 4, d(1));
  ground(p, 164, d(0), dd(0), 'lrg'); p.ellipse(60, 168, 20, 3, d(2)); fig(p, 252, 166, { u: 1, dir: -1, helm: b(3), top: b(3), sad: true, sit: true, armR: 'down' });
  fig(p, 40, 168, { u: 2, dir: 1, helm: b(3), top: b(3), sad: true }); p.tri(40, 134, 28, 156, 52, 156, b(3)); p.tri(40, 134, 40, 156, 52, 156, d(3)); fig(p, 40, 168, { u: 2, dir: 1, helm: b(3), top: b(3), sad: true });
};
S.ill_tip_bonus = (p) => { // dawn
  p.rect(0, 0, 320, 180, l(3)); p.dither(0, 0, 320, 80, l(2), l(3), 1); p.rect(0, 0, 320, 6, b(2));
  p.rect(0, 0, 70, 180, d(1)); p.rect(250, 0, 70, 180, d(1)); bricks(p, 0, 0, 70, 130, d(1), dd(1), 10, 5); bricks(p, 250, 0, 70, 130, d(1), dd(1), 10, 5);
  p.rect(70, 14, 180, 120, l(2)); p.rect(70, 14, 180, 120, l(3)); p.dither(70, 14, 180, 120, l(3), l(2), 1); p.rect(100, 30, 40, 36, d(1)); p.rect(104, 34, 32, 28, l(4)); p.vline(120, 34, 28, d(1)); // window with outside
  p.rect(190, 26, 40, 50, b(1)); p.rect(194, 30, 32, 42, b(2)); p.disc(210, 50, 9, l(2)); p.disc(210, 50, 6, l(3)); // picture
  p.rect(0, 130, 320, 50, b(2)); p.dither(0, 130, 320, 6, d(2), b(2), 2); p.rect(120, 132, 80, 6, b(3));
  fig(p, 220, 164, { u: 3, dir: -1, top: l(4), bot: d(3), hair: INK, smile: true, blush: true, armL: 'fwd', long: true }); fig(p, 100, 168, { u: 3, dir: 1, helm: b(3), top: b(3), smile: true, blush: true, armR: 'fwd' });
  box(p, 130, 100, 26, 14, b(3), l(3)); p.rect(130, 118, 0, 0, INK);
  for (const [x, y, r] of [[160, 100, 4], [172, 88, 3], [150, 78, 3], [186, 76, 4], [138, 62, 2], [196, 58, 2]]) coin(p, x, y, r, ACC, d(2));
  for (const [x, y] of [[120, 70], [210, 80], [170, 54], [184, 106], [90, 90], [250, 70]]) spark(p, x, y, PAPER);
  p.rect(60, 100, 0, 0, INK); shadow(p, 100, 169, 22, d(1)); shadow(p, 220, 165, 22, d(1));
  p.rect(6, 150, 40, 3, d(0)); p.rect(10, 136, 32, 14, b(3)); // hanging shoes rack
};
S.ill_regular_chat = (p) => { // dusk
  p.rect(0, 0, 320, 180, d(2)); bricks(p, 0, 0, 320, 180, d(2), d(1), 12, 6); p.dither(0, 0, 320, 60, d(0), d(2), 1);
  p.rect(200, 14, 70, 70, dd(0)); p.rect(204, 18, 62, 62, l(3)); p.dither(204, 18, 62, 62, l(3), b(3), 1); p.vline(235, 18, 62, d(0)); p.hline(204, 49, 62, d(0)); p.rect(198, 80, 74, 4, d(0));
  p.rect(30, 20, 30, 40, d(1)); p.rect(33, 23, 24, 34, b(3)); p.disc(45, 40, 6, l(3));
  for (let i = 0; i < 10; i++) { const x = i * 28 - 10, y = 178 - i * 14; p.rect(x, y, 36, 5, b(2)); p.rect(x, y, 36, 1, l(2)); p.rect(x, y + 5, 36, 14, d(1)); p.dither(x, y + 5, 36, 14, d(1), dd(1), 1); }
  p.line(20, 150, 300, 10, d(0)); p.line(20, 151, 300, 11, INK);
  fig(p, 130, 124, { u: 2, dir: 1, helm: b(3), top: b(3), smile: true, blush: true, sit: false, armR: 'down' }); bag(p, 100, 100, 2, b(2), l(2));
  fig(p, 190, 110, { u: 2, dir: -1, top: l(4), bot: d(3), hair: l(1), hair2: PAPER, smile: true, armL: 'fwd', long: false }); p.disc(172, 90, 6, PAPER);
  p.rect(166, 92, 12, 8, d(0)); p.rect(167, 90, 10, 3, l(3)); p.rect(168, 98, 8, 2, PAPER); steam(p, 172, 84, 8, l(4), PAPER);
  p.ellipse(160, 62, 24, 10, PAPER); p.tri(140, 70, 150, 70, 144, 76, PAPER); for (let i = 0; i < 3; i++) p.disc(150 + i * 10, 62, 1, MID);
  p.ellipse(100, 52, 20, 9, l(3)); p.tri(110, 58, 118, 58, 118, 64, l(3)); for (let i = 0; i < 3; i++) p.disc(92 + i * 8, 52, 1, d(0));
  ground(p, 172, dd(1), dd(0), 'rcg'); shadow(p, 130, 126, 12, d(0));
  p.rect(260, 100, 40, 4, d(0)); p.rect(264, 104, 2, 20, d(0)); p.rect(294, 104, 2, 20, d(0)); p.disc(280, 90, 10, b(4)); p.rect(274, 90, 12, 10, d(2));
};
S.ill_wrong_address = (p) => { // noon
  sky(p, 0, 100, [l(4), l(3)]); skyline(p, 'wasky', 130, b(2), d(2), d(0), l(3), 30, 70); ground(p, 130, d(2), d(1), 'wag');
  p.rect(0, 130, 320, 4, MID);
  tower(p, 190, 40, 70, 100, l(3), b(2), d(0), PAPER, 'waA', 4, 5, 4, 5); tower(p, 262, 60, 58, 80, b(2), d(2), d(0), l(3), 'waB', 4, 5, 4, 5); p.rect(210, 108, 24, 32, d(1)); p.rect(214, 112, 16, 28, b(1)); p.rect(216, 98, 14, 8, PAPER); p.frame(216, 98, 14, 8, INK);
  phone(p, 20, 10, 130, 156, l(4)); p.rect(24, 28, 122, 112, l(3));
  for (let i = 0; i < 6; i++) p.rect(24 + i * 22, 28, 3, 112, l(4)); for (let i = 0; i < 5; i++) p.rect(24, 36 + i * 22, 122, 3, l(4)); p.rect(60, 28, 6, 112, PAPER); p.rect(24, 80, 122, 6, PAPER);
  p.rect(30, 90, 24, 20, b(4)); p.rect(100, 34, 26, 20, b(4)); p.rect(104, 100, 38, 30, b(2)); p.rect(70, 48, 18, 24, b(2));
  for (let i = 0; i < 16; i++) p.rect(34 + i * 4 - 0, 85 + ((i * 7) % 2), 3, 2, b(3)); p.line(33, 83, 120, 120, b(3)); p.line(33, 84, 120, 121, b(3));
  p.tri(112, 62, 124, 62, 118, 80, ACC); p.disc(118, 58, 7, ACC); p.disc(118, 58, 3, PAPER); p.ellipse(118, 84, 8, 2, d(2));
  p.disc(38, 100, 4, d(1)); p.tri(32, 98, 44, 98, 38, 110, d(1)); p.disc(38, 98, 2, PAPER);
  fig(p, 200, 168, { u: 2, dir: -1, helm: b(3), top: b(3), armL: 'up', sad: true }); p.rect(172, 166, 6, 0, INK);
  for (let i = 0; i < 5; i++) { const a = i * 0.9 - 1; p.set(196 + Math.cos(a) * (7 + i), 128 + Math.sin(a) * (4 + i * 0.5) , INK); } p.disc(204, 123, 1, INK);
  ebike(p, 270, 176, { dir: -1, body: b(3) }); shadow(p, 200, 169, 12, d(2));
};
S.ill_heat_wave = (p) => { // noon
  sky(p, 0, 110, [b(3), l(3), l(4), PAPER]); sun(p, 250, 40, 22, PAPER, ACC, 14);
  p.dither(0, 70, 320, 40, l(4), PAPER, 2);
  skyline(p, 'hwsky', 118, b(2), d(2), d(0), l(3), 30, 60);
  for (let y = 70; y < 130; y += 6) for (let x = (y / 6 % 2) * 6; x < 320; x += 12) { p.hline(x, y, 6, PAPER); p.hline(x + 3, y + 1, 5, l(4)); }
  ground(p, 118, d(2), b(1), 'hwg'); p.rect(0, 118, 320, 10, b(2)); p.dither(0, 118, 320, 12, l(4), b(2), 2); for (let y = 128; y < 180; y += 9) p.dither(0, y, 320, 4, d(2), b(2), 1);
  tree(p, 40, 130, 16, d(1), b(1), d(1)); p.rect(70, 100, 60, 30, d(1)); p.rect(66, 96, 68, 6, b(3)); for (let i = 0; i < 8; i++) p.rect(66 + i * 9, 96, 5, 6, l(3));
  fig(p, 162, 164, { u: 2, dir: 1, helm: b(3), top: b(3), armR: 'up', smile: false }); p.rect(176, 126, 6, 12, l(4)); p.rect(177, 122, 4, 4, d(0)); p.rect(177, 130, 4, 5, b(1));
  sweat(p, 150, 126, l(4)); sweat(p, 176, 120, l(4)); sweat(p, 140, 134, l(4)); ebike(p, 80, 166, { dir: 1, body: b(3) });
  shadow(p, 162, 165, 14, d(2)); p.dither(0, 150, 320, 6, b(2), l(4), 1); p.rect(260, 140, 10, 26, d(1)); p.disc(265, 136, 8, b(2)); p.disc(265, 136, 5, l(3)); // street sign/ lamp
};
S.ill_typhoon_warning = (p) => { // rainnight
  sky(p, 0, 120, [dd(0), d(0), d(1), b(1)]); for (let i = 0; i < 7; i++) { p.ellipse(40 + i * 44, 24 + (i % 3) * 14, 40, 9, i % 2 ? d(2) : d(1)); p.dither(0 + i * 44, 20 + (i % 3) * 14, 60, 12, d(1), d(2), 1); }
  p.ellipse(160, 50, 90, 12, d(1)); p.dither(60, 40, 200, 20, d(1), d(2), 1); for (let a = 0; a < 20; a++) { p.line(160 + Math.cos(a * .6) * (a * 4), 56 + Math.sin(a * .6) * (a * 1.2), 160 + Math.cos(a * .6 + .2) * (a * 4 + 3), 56 + Math.sin(a * .6 + .2) * (a * 1.2 + 1), b(2)); }
  p.rect(0, 112, 320, 14, b(2)); for (let i = 0; i < 20; i++) p.hline(i * 17, 114 + (i % 3) * 3, 10, l(3)); p.dither(0, 112, 320, 4, d(1), b(2), 2);
  p.rect(0, 126, 320, 54, d(1)); p.dither(0, 126, 320, 8, b(2), d(1), 2); ground(p, 150, d(0), dd(0), 'tpg'); p.rect(0, 150, 320, 3, b(1));
  palm(p, 50, 150, 54, 3, d(2), b(4), d(4)); palm(p, 270, 150, 60, -3, d(2), b(4), d(4)); palm(p, 20, 152, 36, 2, d(2), b(4), d(4));
  for (let i = 0; i < 40; i++) p.line(10 + i * 8, 10 + (i * 37) % 130, 24 + i * 8, 14 + (i * 37) % 130, i % 2 ? l(3) : b(2));
  p.rect(150, 92, 6, 70, d(2)); p.rect(130, 56, 46, 40, d(0)); p.tri(153, 58, 128, 100, 178, 100, ACC); p.tri(153, 66, 138, 96, 168, 96, d(0)); p.rect(150, 74, 6, 12, ACC); p.rect(150, 88, 6, 5, ACC); p.frame(131, 57, 44, 42, ACC);
  p.rect(130, 98, 46, 1, d(0)); ebike(p, 220, 172, { dir: -1, body: b(3), lamp: PAPER }); fig(p, 186, 172, { u: 1, dir: -1, helm: b(3), top: b(3), armL: 'up', sad: true });
  p.rect(100, 70, 6, 3, b(4)); p.rect(250, 60, 7, 3, b(4)); p.rect(80, 90, 5, 2, b(4)); p.rect(200, 80, 6, 2, b(4)); p.rect(12, 108, 5, 2, b(4));
};
S.ill_shift_end = (p) => { // dusk
  sky(p, 0, 120, [dd(0), d(1), b(1), b(2), b(3), l(3)]); sun(p, 160, 112, 30, ACC, l(3), 0); p.dither(110, 70, 100, 50, b(3), ACC, 1);
  for (let i = 0; i < 4; i++) p.hline(60 + i * 10, 62 + i * 8, 200 - i * 20, i % 2 ? d(1) : b(1)); stars(p, 'seS', 20, 30, PAPER, l(3));
  p.line(260, 40, 264, 44, INK); p.line(264, 44, 268, 40, INK); p.line(240, 52, 243, 55, INK); p.line(243, 55, 246, 52, INK);
  skyline(p, 'sesk1', 124, b(1), d(1), d(0), ACC, 40, 80); skyline(p, 'sesk2', 134, d(0), dd(0), dd(1), l(3), 20, 50);
  ground(p, 134, d(1), dd(0), 'seg'); p.rect(0, 134, 320, 4, b(2)); p.rect(0, 138, 320, 3, d(2)); p.dither(0, 138, 320, 18, b(1), d(1), 1);
  ebike(p, 130, 168, { dir: 1, body: b(3), lamp: ACC }); fig(p, 138, 142, { u: 2, dir: 1, helm: b(3), top: b(3), sit: true, smile: true, blush: true, armR: 'fwd', step: 0 });
  for (let i = 0; i < 3; i++) p.rect(148 + i * 5, 134 + i, 10, 6, i % 2 ? l(4) : b(4)); p.frame(146, 130, 22, 12, INK);
  coin(p, 182, 120, 4, ACC, d(2)); coin(p, 194, 108, 3, ACC, d(2)); coin(p, 172, 100, 3, ACC, d(2)); spark(p, 200, 90, PAPER); spark(p, 160, 96, PAPER);
  p.ellipse(180, 175, 70, 3, dd(0)); for (let i = 0; i < 5; i++) p.vline(8 + i * 70, 112, 40, INK);
  wire(p, 8, 118, 78, 118, 5, INK); wire(p, 78, 118, 148, 118, 5, INK); wire(p, 148, 118, 218, 118, 5, INK); wire(p, 218, 118, 288, 118, 5, INK);
};

const meta = [
  ['ill_barefoot_open', '赤脚开门', 'Barefoot at the Door', 'dawn'], ['ill_dog_steals', '狗叼走外卖', 'The Dog Takes It', 'noon'],
  ['ill_elevator_queue', '电梯排长队', 'Elevator Queue', 'noon'], ['ill_rain_delivery', '暴雨送餐', 'Delivery in the Rain', 'rainnight'],
  ['ill_village_maze', '握手楼迷宫', 'Handshake Maze', 'dusk'], ['ill_stairs_climb', '骑楼爬楼梯', 'Climbing the Stairs', 'dusk'],
  ['ill_front_desk', '前台登记', 'Front Desk', 'noon'], ['ill_gate_guard', '小区门岗', 'The Gate Guard', 'dawn'],
  ['ill_doorstep_photo', '门口拍照', 'Doorstep Photo', 'dusk'], ['ill_dead_battery', '电瓶没电了', 'Dead Battery', 'dusk'],
  ['ill_swap_station', '换电柜', 'Battery Swap', 'noon'], ['ill_campus_locker', '校园取餐柜', 'Campus Lockers', 'noon'],
  ['ill_night_market', '夜市', 'Night Market', 'night'], ['ill_late_review', '一星差评', 'One-Star Review', 'rainnight'],
  ['ill_tip_bonus', '收到小费', 'A Little Tip', 'dawn'], ['ill_regular_chat', '老顾客闲聊', 'Chat with a Regular', 'dusk'],
  ['ill_wrong_address', '地址写错了', 'Wrong Address', 'noon'], ['ill_heat_wave', '高温热浪', 'Heat Wave', 'noon'],
  ['ill_typhoon_warning', '台风预警', 'Typhoon Warning', 'rainnight'], ['ill_shift_end', '收工', 'End of Shift', 'dusk'],
];
export const ILLUSTRATIONS = meta.map(([id, zh, en, slot]) => ({ id, w: ILL_W, h: ILL_H, title: { zh, en }, slot, draw: (pix) => S[id](pix) }));
export function drawIllustration(pix, id) {
  const it = ILLUSTRATIONS.find((e) => e.id === id); if (!it) return false;
  it.draw(pix); return true;
}

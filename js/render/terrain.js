// Ground + facade baking for the district map. Owner: render. Pure (no DOM): returns Pix index buffers.
// Palette roles (indices): 0-3 k0 dark..light, 4-7 k1, 8-11 k2, 12-15 k3, 16-19 k4, 20 ink, 21 paper, 22 mid, 23 accent.
import { Pix, T, hash, rng } from './pix.js';

export const TS = 16;
const THEME = {
  laojie: { ground: 9, speck: 8, road: 3, wall: 9, roof: 12, accent: 14 },
  jinrong: { ground: 22, speck: 7, road: 2, wall: 22, roof: 3, accent: 19 },
  cuihu: { ground: 10, speck: 9, road: 3, wall: 11, roof: 5, accent: 18 },
  xincun: { ground: 8, speck: 9, road: 3, wall: 8, roof: 2, accent: 14 },
  daxue: { ground: 10, speck: 9, road: 3, wall: 17, roof: 12, accent: 14 },
};
export const themeOf = (d) => THEME[d] || THEME.laojie;

/** One 16x16 tile of terrain into pix at tile coords. */
function tile(p, ch, tx, ty, th, nb, seed) {
  const x0 = tx * TS, y0 = ty * TS; const r = rng(hash(`${seed}:${tx},${ty}`));
  const fill = (c) => p.rect(x0, y0, TS, TS, c);
  switch (ch) {
    case '=': {
      fill(th.road); const h = nb.l === '=' && nb.r === '=' && !(nb.u === '=' && nb.d === '=');
      for (let i = 0; i < 6; i++) p.set(x0 + ((r() * 16) | 0), y0 + ((r() * 16) | 0), th.road - 1 >= 0 && th.road % 4 ? th.road - 1 : th.road + 1);
      if (nb.u !== '=') p.hline(x0, y0, TS, 1); if (nb.d !== '=') p.hline(x0, y0 + 15, TS, 1);
      if (nb.l !== '=' && nb.l !== 'a' && nb.l !== 'p') p.vline(x0, y0, TS, 1); if (nb.r !== '=' && nb.r !== 'a' && nb.r !== 'p') p.vline(x0 + 15, y0, TS, 1);
      if (h) { if ((tx % 2) === 0) p.hline(x0 + 2, y0 + 7, 6, 11); } else if (nb.u === '=' && nb.d === '=' && nb.l !== '=' && nb.r !== '=') { if ((ty % 2) === 0) p.vline(x0 + 7, y0 + 2, 6, 11); }
      return; }
    case 'a': { // alley: small stone bricks
      fill(th.ground === 8 ? 8 : 9);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const ox = (j % 2) * 4; p.rect(x0 + ox + i * 8, y0 + j * 4, 7, 3, th.ground === 8 ? 9 : 10); }
      return; }
    case 'p': { fill(10); p.rect(x0, y0, 8, 8, 9); p.rect(x0 + 8, y0 + 8, 8, 8, 9); p.hline(x0, y0, TS, 11); return; }
    case 'g': {
      fill(5); for (let i = 0; i < 7; i++) { const x = x0 + ((r() * 15) | 0), y = y0 + ((r() * 14) | 0); p.set(x, y, 6); p.set(x, y + 1, 7); }
      return; }
    case '~': { fill(7); for (let i = 0; i < 4; i++) { const x = x0 + ((r() * 12) | 0), y = y0 + ((r() * 14) | 0); p.hline(x, y, 3, 19); } return; }
    case 's': case 'b': fill(th.ground); return;
    default: { fill(th.ground); for (let i = 0; i < 5; i++) p.set(x0 + ((r() * 16) | 0), y0 + ((r() * 16) | 0), th.speck); if ((tx + ty) % 4 === 0) p.hline(x0, y0 + 15, TS, th.speck); }
  }
}

function tree(p, x, y, r) { // 16x16 tree anchored at tile (x,y) px
  p.rect(x + 7, y + 9, 2, 5, 12); p.disc(x + 8, y + 6, 5, 4); p.disc(x + 7, y + 5, 3, 6); p.disc(x + 10, y + 4, 2, 7); p.set(x + 6, y + 3, 7); if (r() > 0.5) p.set(x + 11, y + 7, 7);
}
function lamp(p, x, y) { p.vline(x + 7, y + 6, 9, 1); p.rect(x + 5, y + 4, 5, 2, 1); p.hline(x + 6, y + 5, 3, 15); }

const win = (p, x, y, w, h, lit, glass = 7) => { p.rect(x, y, w, h, lit ? 15 : glass); p.frame(x - 1, y - 1, w + 2, h + 2, 1); if (!lit) p.set(x, y, 19); };
function door(p, cx, y, w = 10, h = 14) { p.rect(cx - w / 2, y - h, w, h, 1); p.rect(cx - w / 2 + 1, y - h + 1, w - 2, h - 1, 4); p.vline(cx, y - h + 1, h - 1, 1); p.rect(cx + 1, y - 6, 1, 2, 14); }

/** Facade (front wall + roof, 3/4 look) for a lot of `type`; w,h in px. Entrance at bottom centre. */
export function facade(type, w, h, seed, night, dist = 'laojie') {
  const p = new Pix(w, h, T); const r = rng(hash(seed)); const th = themeOf(dist);
  const wallH = Math.min(38, h - 16), roofH = h - wallH; const wy = roofH; const cx = w >> 1;
  const roofC = th.roof, lit = () => (night ? r() < 0.55 : r() < 0.08);
  p.rect(0, wy + wallH - 1, w, 1, 1);
  switch (type) {
    case 'qilou': {
      p.rect(0, 0, w, roofH, 12); for (let x = 0; x < w; x += 4) p.vline(x, 0, roofH, 8); p.hline(0, roofH - 1, w, 1); // tiled roof
      p.rect(0, wy, w, wallH, 9); p.hline(0, wy, w, 10);
      for (let i = 0; i < 4; i++) { const x = 6 + i * 26; win(p, x, wy + 4, 12, 9, lit()); p.rect(x - 3, wy + 3, 3, 11, 5); p.rect(x + 12, wy + 3, 3, 11, 5); }
      p.rect(0, wy + 16, w, 3, 8); // balcony slab
      for (let i = 0; i < 5; i++) { const x = 2 + i * 24; p.rect(x, wy + 19, 5, wallH - 19, 10); p.vline(x, wy + 19, wallH - 19, 8); }
      for (let i = 0; i < 4; i++) { const x = 8 + i * 24; p.rect(x, wy + 22, 18, wallH - 22, 1); p.rect(x + 2, wy + 20, 14, 3, 1); p.hline(x + 2, wy + 22, 14, 4); }
      door(p, cx, wy + wallH, 12, 14); break; }
    case 'office': {
      p.rect(0, 0, w, roofH, 3); p.hline(0, roofH - 1, w, 1); p.rect(8, 4, 14, 8, 2); p.rect(w - 28, 6, 18, 12, 2); p.frame(w - 28, 6, 18, 12, 1); p.rect(w / 2 - 6, 3, 12, 3, 19);
      p.rect(0, wy, w, wallH, 22); for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const l = lit(); p.rect(3 + i * 12, wy + 3 + j * 10, 10, 8, l ? 15 : (j + i) % 3 === 0 ? 19 : 7); p.hline(3 + i * 12, wy + 3 + j * 10, 10, l ? 14 : 18); }
      p.rect(w / 2 - 14, wy + wallH - 15, 28, 15, 1); p.rect(w / 2 - 13, wy + wallH - 14, 13, 14, night ? 15 : 19); p.rect(w / 2 + 1, wy + wallH - 14, 12, 14, night ? 15 : 19); p.vline(w / 2, wy + wallH - 14, 14, 1); break; }
    case 'mall': {
      p.rect(0, 0, w, roofH, 3); p.hline(0, roofH - 1, w, 1); for (let i = 0; i < 6; i++) p.rect(6 + i * 18, 6, 12, 10, 2);
      p.rect(0, wy, w, wallH, 10); p.rect(0, wy, w, 9, th.accent === 19 ? 14 : 14); p.hline(0, wy + 9, w, 1); for (let i = 0; i < 8; i++) p.rect(4 + i * 14, wy + 2, 8, 5, (i + 1) % 2 ? 21 : 12);
      for (let i = 0; i < 4; i++) { p.rect(6 + i * 26, wy + 13, 20, 12, night ? 15 : 19); p.frame(5 + i * 26, wy + 12, 22, 14, 1); }
      p.rect(w / 2 - 10, wy + wallH - 14, 20, 14, 1); p.rect(w / 2 - 9, wy + wallH - 13, 18, 13, night ? 15 : 7); for (let i = 0; i < w; i += 6) p.rect(i, wy + 27, 3, 3, i % 12 ? 14 : 21); break; }
    case 'residence': {
      p.rect(0, 0, w, roofH, 5); p.hline(0, roofH - 1, w, 1); p.rect(10, 4, 10, 14, 17); p.frame(10, 4, 10, 14, 1); p.rect(w - 30, 6, 20, 12, 6); p.frame(w - 30, 6, 20, 12, 1); // tank + solar
      p.rect(0, wy, w, wallH, 11); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = 5 + i * 18; win(p, x, wy + 3 + j * 11, 8, 6, lit()); p.rect(x - 2, wy + 9 + j * 11, 12, 2, 8); if ((i + j * 3) % 4 === 1) p.rect(x, wy + 6 + j * 11, 8, 3, 14); }
      door(p, cx, wy + wallH, 12, 13); p.rect(cx - 8, wy + wallH - 17, 16, 3, 5); break; }
    case 'village': {
      p.rect(0, 0, w, roofH, 2); p.hline(0, roofH - 1, w, 1); for (let i = 0; i < 5; i++) { p.rect(5 + i * 21, 6, 12, 10, 8); p.frame(5 + i * 21, 6, 12, 10, 1); } p.line(0, 4, w, 10, 0);
      p.rect(0, wy, w, wallH, 8); for (let j = 0; j < 4; j++) for (let i = 0; i < 11; i++) { const l = lit(); win(p, 3 + i * 10, wy + 2 + j * 9, 6, 6, l, 6); if ((i * 7 + j * 3) % 9 === 0) p.rect(2 + i * 10, wy + 7 + j * 9, 8, 3, 19); if ((i + j) % 5 === 2) p.vline(5 + i * 10, wy + 8 + j * 9, 5, 14); }
      p.line(0, wy + 6, w, wy + 12, 0); p.line(0, wy + 20, w, wy + 15, 0); door(p, cx, wy + wallH, 9, 12); break; }
    case 'campus': {
      p.rect(0, 0, w, roofH, 12); p.hline(0, roofH - 1, w, 1); p.rect(w / 2 - 8, 2, 16, roofH - 3, 13); p.disc(w / 2, 10, 5, 21); p.frame(w / 2 - 5, 5, 11, 11, 1); p.line(w / 2, 10, w / 2, 7, 1); p.line(w / 2, 10, w / 2 + 2, 11, 1);
      p.rect(0, wy, w, wallH, 17); for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) { if (i > 2 && i < 5 && j === 1) continue; win(p, 4 + i * 13, wy + 4 + j * 14, 8, 8, lit(), 19); }
      for (let i = 0; i < 4; i++) p.rect(w / 2 - 16 + i * 10, wy + 22, 4, wallH - 22, 21); p.rect(w / 2 - 18, wy + 20, 36, 3, 1); door(p, cx, wy + wallH, 12, 14); break; }
    case 'market': {
      p.rect(0, 0, w, roofH, 2); for (let i = 0; i < w; i += 8) p.rect(i, 0, 4, roofH, 14); p.hline(0, roofH - 1, w, 1);
      p.rect(0, wy, w, wallH, 1); for (let i = 0; i < 6; i++) { p.rect(4 + i * 18, wy + 4, 14, 18, 4); for (let k = 0; k < 4; k++) p.rect(5 + i * 18, wy + 5 + k * 4, 12, 3, [14, 18, 10, 6][(i + k) % 4]); }
      for (let i = 0; i < w; i += 10) { p.disc(i + 5, wy + 26, 2, night ? 15 : 14); p.vline(i + 5, wy + 23, 3, 1); } p.rect(0, wy + 28, w, 8, 8); for (let i = 0; i < w; i += 8) p.rect(i, wy + 28, 4, 8, 12); break; }
    case 'swap': {
      p.rect(0, 0, w, h, 3); p.frame(0, 0, w, h, 1); p.rect(3, 3, w - 6, h - 12, 2); for (let i = 0; i < 3; i++) { p.rect(5 + i * 14, 5, 10, 6, 1); p.rect(6 + i * 14, 6, 8, 4, night ? 15 : 19); } p.rect(5, h - 9, w - 10, 3, 14); p.hline(0, h - 2, w, 1); break; }
    default: { p.rect(0, 0, w, roofH, roofC); p.rect(0, wy, w, wallH, th.wall); win(p, 10, wy + 6, 12, 10, lit()); door(p, cx, wy + wallH); }
  }
  p.hline(0, h - 1, w, 1); return p;
}

/** Shopfront (3x2 tiles = 48x32): awning + counter. `sign` rect returned for blink animation. */
export function shopfront(seed, night) {
  const p = new Pix(48, 32, T); const r = rng(hash(seed)); const pal = [14, 18, 10, 6, 23]; const a = pal[(r() * pal.length) | 0], b = r() > 0.5 ? 21 : 1;
  p.rect(0, 6, 48, 26, 9); p.hline(0, 6, 48, 10); p.rect(0, 0, 48, 6, 1);
  for (let i = 0; i < 48; i += 6) { p.rect(i, 6, 3, 8, a); p.rect(i + 3, 6, 3, 8, b); p.rect(i, 14, 3, 1, 1); p.rect(i + 3, 14, 3, 1, 1); }
  p.rect(2, 1, 44, 4, a); p.rect(3, 2, 42, 2, 23);
  p.rect(4, 17, 16, 10, night ? 15 : 19); p.frame(3, 16, 18, 12, 1); p.rect(26, 17, 8, 15, 4); p.frame(25, 16, 10, 16, 1); p.rect(37, 21, 8, 8, 8); p.frame(37, 21, 8, 8, 1); p.rect(38, 19, 6, 3, a);
  p.hline(0, 31, 48, 1); return { pix: p, sign: { x: 3, y: 1, w: 42, h: 4 } };
}

/**
 * Bake a district into a Pix of width*16 x height*16.
 * @returns {{pix:Pix, signs:{x:number,y:number,w:number,h:number}[], lamps:{x:number,y:number}[]}}
 */
export function bakeDistrict(map, { night = false } = {}) {
  const W = map.width, H = map.height, th = themeOf(map.district); const p = new Pix(W * TS, H * TS, 0);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? ' ' : map.tiles[y][x]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tile(p, at(x, y), x, y, th, { l: at(x - 1, y), r: at(x + 1, y), u: at(x, y - 1), d: at(x, y + 1) }, map.district);
  const lamps = [], signs = [];
  // props: trees on grass / ground edges, lamps next to roads
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = at(x, y), r = rng(hash(`${map.district}:p:${x},${y}`)); const v = r();
    const nearRoad = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].includes('=');
    if (c === 'g' && v < 0.1 && !nearRoad) tree(p, x * TS, y * TS, r);
    else if (c === '.' && v < 0.05 && !nearRoad && map.district !== 'xincun') tree(p, x * TS, y * TS, r);
    else if (c !== '=' && c !== 'b' && c !== 's' && c !== '~' && nearRoad && at(x, y - 1) === '=' && x % 5 === 2 && map.district !== 'xincun') { lamp(p, x * TS, y * TS); lamps.push({ x: x * TS + 8, y: y * TS + 5 }); }
  }
  for (const l of map.lots || []) {
    const f = facade(l.type, l.w * TS, l.h * TS, l.ref, night, map.district); p.blit(f, l.x * TS, l.y * TS);
    // door mat on the door tile
    p.rect(l.door[0] * TS + 3, l.door[1] * TS + 10, 10, 4, 14); p.hline(l.door[0] * TS + 3, l.door[1] * TS + 10, 10, 12);
  }
  for (const s of map.shops || []) { const f = shopfront(s.ref, night); p.blit(f.pix, s.x * TS, s.y * TS); signs.push({ x: s.x * TS + f.sign.x, y: s.y * TS + f.sign.y, w: f.sign.w, h: f.sign.h, ref: s.ref }); }
  return { pix: p, signs, lamps };
}

// Procedural character / animal / token sprite generators. Owner: render. PURE index arrays (Pix), Node-safe, no DOM.
// Appearance derives ONLY from hash(id). Parts: head, hair, torso (+arms), legs, accessory; recoloured by palette indices.
// Palette roles: skin = key2 shades (8..11); hair = k0/k1; clothes = k1,k3,k4; outline = 20.
import { Pix, T, rng, hash, C, INK, PAPER, ACC } from './pix.js';

const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const sh = (k, s) => C(k, cl(s, 0, 3));
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];

/** add a 1px outline (idx `col`) around every opaque pixel (4-neighbourhood) */
export function outline(p, col = INK) {
  const o = p.clone();
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (p.d[y * p.w + x] !== T) continue;
    if (p.get(x - 1, y) !== T || p.get(x + 1, y) !== T || p.get(x, y - 1) !== T || p.get(x, y + 1) !== T) o.d[y * p.w + x] = col;
  }
  return o;
}
export function flipH(p) { const o = new Pix(p.w, p.h); o.blit(p, 0, 0, true); return o; }

/* ------------------------------------------------------------------ human look */
const HAIR_STYLES = ['short', 'long', 'bun', 'curly', 'pigtails', 'cap', 'bald'];
/** Build a look (colours + part choices) from the id hash. `over` forces fields (kind presets). */
export function makeLook(id, over = {}) {
  const r = rng(hash(id));
  const kid = over.kid ?? false, old = over.old ?? false;
  const female = over.female ?? r() < 0.5;
  const look = {
    id, kid, old, female,
    tw: kid ? 8 : female ? 8 : 10,
    L: kid ? 5 : 8, Th: kid ? 7 : 9,
    skin: pick(r, [1, 2, 2, 3]),
    hairStyle: over.hairStyle ?? (kid ? pick(r, ['short', 'pigtails', 'curly']) : old ? pick(r, ['bald', 'bun', 'short']) : female ? pick(r, ['long', 'long', 'bun', 'short', 'curly']) : pick(r, ['short', 'short', 'curly', 'cap', 'bald'])),
    hairK: r() < 0.55 ? 0 : 1, hairS: pick(r, [0, 1, 1, 2]),
    topK: pick(r, [1, 3, 4, 1, 4]), topS: pick(r, [1, 2, 2, 3]),
    topStyle: over.topStyle ?? 'tee',
    botK: pick(r, [0, 1, 0, 4]), botS: pick(r, [0, 1, 1, 2]),
    bot: over.bot ?? 'pants',
    sleeves: over.sleeves ?? 'long',
    shoe: pick(r, [sh(0, 1), sh(0, 2), sh(4, 2)]),
    acc: over.acc ?? 'none',
    hatK: pick(r, [1, 3, 4]),
    extra: r(),
  };
  if (old) { look.hairK = 1; look.hairS = 3; look.topK = pick(r, [1, 4]); look.topS = pick(r, [1, 2]); }
  if (look.botK === look.topK) look.botK = 0;
  return Object.assign(look, over);
}

const skinC = (look) => { const b = look.skin; return { base: 8 + b, hi: 8 + cl(b + 1, 0, 3), lo: 8 + cl(b - 1, 0, 3) }; };
const rows = (p, x0, x1, y0, y1, c) => p.rect(x0, y0, x1 - x0 + 1, y1 - y0 + 1, c);

function hairCols(l) { return { b: sh(l.hairK, l.hairS), hi: sh(l.hairK, l.hairS + 1), lo: sh(l.hairK, l.hairS - 1) }; }

/* ----- head + face (x 7..16, 10 rows from hy) */
function drawHead(p, l, dir, hy) {
  const s = skinC(l);
  p.rect(8, hy, 8, 1, s.base); p.rect(7, hy + 1, 10, 8, s.base); p.rect(8, hy + 9, 8, 1, s.lo);
  p.vline(16, hy + 2, 7, s.lo); p.rect(8, hy + 3, 1, 5, s.hi);
  if (dir === 0) {
    p.vline(9, hy + 5, 2, INK); p.vline(14, hy + 5, 2, INK);
    p.hline(11, hy + 8, 2, 8 + cl(l.skin - 2, 0, 3));
    if (l.female) { p.set(8, hy + 5, INK); p.set(15, hy + 5, INK); }
    if (l.kid || l.female) { p.set(8, hy + 7, s.hi); p.set(15, hy + 7, s.hi); }
  } else if (dir === 1) {
    p.vline(9, hy + 5, 2, INK); p.set(6, hy + 6, s.base); p.set(6, hy + 7, s.base); p.set(8, hy + 8, s.lo);
    p.set(13, hy + 6, s.lo); p.set(13, hy + 7, s.lo);
    if (l.female) p.set(8, hy + 4, INK);
  }
}

/* ----- hair / hats (drawn after head) */
function drawHair(p, l, dir, hy, torsoTop) {
  const h = hairCols(l), st = l.hairStyle;
  const hat = { b: sh(l.hatK, 2), hi: sh(l.hatK, 3), lo: sh(l.hatK, 1) };
  const cap = () => { // cap: dome + brim
    p.rect(8, hy - 1, 8, 1, hat.hi); p.rect(7, hy, 10, 2, hat.b); p.rect(14, hy, 3, 2, hat.lo); p.hline(8, hy - 1, 3, hat.hi);
    if (dir === 0) p.rect(7, hy + 2, 10, 1, hat.lo);
    else if (dir === 1) p.rect(4, hy + 2, 9, 1, hat.lo);
    else p.rect(7, hy + 2, 10, 3, hat.b);
  };
  if (dir === 3) { // back of head
    if (st === 'cap') { p.rect(7, hy + 3, 10, 4, h.b); cap(); return; }
    if (st === 'bald') { p.rect(7, hy + 1, 10, 4, h.b); p.rect(8, hy, 8, 1, h.b); p.rect(8, hy + 5, 8, 1, h.lo); return; }
    p.rect(8, hy - 1, 8, 1, h.hi); p.rect(7, hy, 10, 9, h.b); p.rect(8, hy + 9, 8, 1, h.lo); p.rect(14, hy + 1, 3, 8, h.lo); p.rect(8, hy, 3, 2, h.hi);
    if (st === 'long') { p.rect(7, hy + 9, 10, torsoTop - hy - 6, h.b); p.vline(15, hy + 9, 4, h.lo); }
    if (st === 'bun') { p.rect(10, hy - 3, 4, 2, h.b); p.set(10, hy - 3, h.hi); }
    if (st === 'pigtails') { p.rect(5, hy + 3, 2, 6, h.b); p.rect(17, hy + 3, 2, 6, h.b); }
    if (st === 'curly') { for (let x = 8; x < 16; x += 2) p.set(x, hy - 2, h.b); p.vline(6, hy + 1, 5, h.b); p.vline(17, hy + 1, 5, h.b); }
    return;
  }
  if (dir === 0) {
    if (st === 'cap') { cap(); p.vline(7, hy + 3, 2, h.b); p.vline(16, hy + 3, 2, h.lo); return; }
    if (st === 'bald') { p.rect(8, hy, 8, 1, l.old ? h.hi : h.b); p.vline(7, hy + 2, 3, h.b); p.vline(16, hy + 2, 3, h.lo); p.set(9, hy, h.hi); return; }
    p.rect(8, hy - 1, 8, 1, h.hi); p.rect(7, hy, 10, 3, h.b); p.rect(14, hy, 3, 3, h.lo); p.hline(8, hy, 3, h.hi);
    p.hline(8, hy + 2, 3, h.b); p.hline(13, hy + 2, 3, h.lo); p.hline(11, hy + 2, 2, l.female ? h.b : skinC(l).base);
    p.vline(7, hy + 3, 2, h.b); p.vline(16, hy + 3, 2, h.lo);
    if (st === 'long') { p.vline(7, hy + 3, 7, h.b); p.vline(16, hy + 3, 7, h.lo); p.rect(5, hy + 4, 2, torsoTop - hy - 1, h.b); p.rect(17, hy + 4, 2, torsoTop - hy - 1, h.lo); }
    if (st === 'bun') { p.rect(10, hy - 3, 4, 2, h.b); p.set(10, hy - 3, h.hi); p.set(13, hy - 2, h.lo); }
    if (st === 'pigtails') { p.rect(5, hy + 3, 2, 6, h.b); p.rect(17, hy + 3, 2, 6, h.lo); p.set(6, hy + 3, ACC); p.set(17, hy + 3, ACC); }
    if (st === 'curly') { for (let x = 8; x < 16; x += 2) p.set(x, hy - 2, h.b); p.vline(6, hy, 4, h.b); p.vline(17, hy, 4, h.lo); }
    return;
  }
  // side view facing left
  if (st === 'cap') { p.rect(12, hy + 3, 5, 4, h.b); cap(); return; }
  if (st === 'bald') { p.rect(11, hy + 1, 6, 4, h.b); p.rect(10, hy, 6, 1, h.hi); return; }
  p.rect(8, hy - 1, 8, 1, h.hi); p.rect(7, hy, 10, 3, h.b); p.hline(8, hy, 3, h.hi); p.rect(12, hy + 3, 5, 6, h.b); p.rect(14, hy + 3, 3, 6, h.lo);
  p.hline(7, hy + 2, 2, h.b); p.hline(12, hy + 2, 5, h.lo);
  if (st === 'long') p.rect(12, hy + 9, 6, torsoTop - hy - 5, h.b);
  if (st === 'bun') { p.rect(14, hy - 3, 3, 3, h.b); p.set(14, hy - 3, h.hi); }
  if (st === 'pigtails') { p.rect(14, hy + 3, 3, 6, h.b); p.set(14, hy + 3, ACC); }
  if (st === 'curly') { for (let x = 8; x < 16; x += 2) p.set(x, hy - 2, h.b); p.vline(17, hy + 1, 5, h.lo); }
}

/* ----- torso & arms */
function tonesTop(l) { return { b: sh(l.topK, l.topS), hi: sh(l.topK, l.topS + 1), lo: sh(l.topK, l.topS - 1), dk: sh(l.topK, l.topS - 2) }; }

function drawTorsoFront(p, l, ty, pose, back) {
  const t = tonesTop(l), s = skinC(l), tw = l.tw, tx = 12 - tw / 2, Th = l.Th, x1 = tx + tw - 1;
  const stl = l.topStyle;
  // arms
  const armH = Th - 2, longS = l.sleeves === 'long';
  const arm = (x, ay, c, hi) => {
    const y0 = ty + 1 + ay;
    p.rect(x, y0, 2, armH, longS ? c : s.base);
    if (!longS) p.rect(x, y0, 2, 3, c);
    if (!longS) p.vline(x + 1, y0 + 3, armH - 3, s.lo);
    p.rect(x, y0 + armH - 1, 2, 2, s.base); p.set(x + 1, y0 + armH, s.lo);
    p.set(x, y0, hi);
  };
  const aL = pose.arm, aR = -pose.arm;
  if (stl !== 'poncho') { arm(tx - 2, aL, t.lo, t.b); arm(x1 + 1, aR, t.dk, t.lo); }
  // body
  p.rect(tx, ty, tw, Th, t.b); p.vline(tx, ty, Th, t.hi); p.vline(x1, ty, Th, t.lo); p.hline(tx, ty + Th - 1, tw, t.lo);
  if (l.female && !l.kid && stl !== 'poncho') { p.set(tx, ty + 5, T); p.set(x1, ty + 5, T); p.set(tx, ty + 6, T); p.set(x1, ty + 6, T); p.rect(tx, ty + 5, 1, 2, T); }
  if (back) { p.rect(10, ty, 4, 1, t.lo); }
  else if (stl === 'tee' || stl === 'dress') { p.hline(10, ty, 4, s.lo); p.hline(11, ty + 1, 2, s.lo); }
  else if (stl === 'jacket') { p.vline(11, ty + 1, Th - 1, t.dk); p.hline(9, ty, 6, t.dk); p.set(10, ty + 1, t.lo); p.set(13, ty + 1, t.lo); }
  else if (stl === 'suit') { p.hline(10, ty, 4, PAPER); p.rect(11, ty + 1, 2, 1, PAPER); p.vline(11, ty + 2, 4, sh(3, 1)); p.vline(12, ty + 2, 4, sh(3, 1)); p.vline(tx + 1, ty + 1, 4, t.lo); p.vline(x1 - 1, ty + 1, 4, t.lo); }
  else if (stl === 'hoodie') { p.hline(9, ty, 6, t.lo); p.vline(10, ty + 1, 3, PAPER); p.vline(13, ty + 1, 3, PAPER); p.hline(10, ty + 5, 4, t.lo); }
  else if (stl === 'apron') { p.hline(10, ty, 4, s.lo); p.vline(tx + 1, ty, 1, PAPER); p.vline(x1 - 1, ty, 1, PAPER); const ax = tx + 1, aw = tw - 2; p.rect(ax, ty + 2, aw, Th - 2, sh(4, 3)); p.vline(ax, ty + 2, Th - 2, sh(4, 2)); p.vline(ax + aw - 1, ty + 2, Th - 2, sh(4, 2)); p.hline(ax, ty + Th - 1, aw, sh(4, 1)); p.rect(ax + 1, ty + 4, 2, 2, sh(4, 2)); p.hline(ax + 1, ty + 4, 2, sh(4, 1)); }
  if (l.stripe) { p.hline(tx, ty + Th - 4, tw, sh(4, 3)); p.hline(tx, ty + Th - 5, tw, sh(4, 2)); }
  if (l.acc === 'scarf') { p.rect(9, ty - 1, 6, 2, sh(3, 1)); p.vline(14, ty + 1, 4, sh(3, 1)); }
  if (l.acc === 'bag' && !back) { p.line(tx, ty + 1, x1, ty + Th - 2, sh(0, 2)); p.rect(x1 - 2, ty + Th - 4, 4, 3, sh(0, 1)); p.hline(x1 - 2, ty + Th - 4, 4, sh(0, 3)); }
  if (l.acc === 'pack') { if (back) { p.rect(tx - 1, ty - 1, tw + 2, Th - 1, sh(3, 1)); p.rect(tx, ty, tw - 1, 2, sh(3, 2)); p.vline(11, ty, Th - 1, sh(3, 0)); } else { p.vline(tx + 1, ty, Th - 1, sh(0, 1)); p.vline(x1 - 1, ty, Th - 1, sh(0, 1)); } }
  if (l.acc === 'bagback') { if (back) { p.rect(tx, ty + 1, tw, Th - 2, sh(0, 1)); p.rect(tx, ty + 1, tw, 2, sh(0, 2)); p.set(tx + 1, ty + 5, sh(3, 2)); } else { p.vline(tx + 1, ty, Th - 2, sh(0, 1)); p.vline(x1 - 1, ty, Th - 2, sh(0, 1)); } }
  if (l.acc === 'box') { // courier delivery box on back
    if (back) {
      p.rect(tx - 1, ty - 1, tw + 2, Th, sh(3, 2)); p.vline(tx - 1, ty - 1, Th, sh(3, 3)); p.vline(tx + tw, ty - 1, Th, sh(3, 1)); p.hline(tx - 1, ty + Th - 2, tw + 2, sh(3, 1));
      p.hline(tx - 1, ty - 1, tw + 2, sh(3, 3)); p.rect(tx + 1, ty + 2, tw - 2, 2, sh(4, 3)); p.set(tx + 2, ty + 2, sh(1, 1)); p.set(tx + 3, ty + 3, sh(1, 1));
    } else { p.vline(tx + 1, ty, Th - 2, sh(0, 1)); p.vline(x1 - 1, ty, Th - 2, sh(0, 1)); p.set(tx - 1, ty - 1 + 0, sh(3, 3)); p.rect(tx - 1, ty + 3, 1, 5, sh(3, 1)); p.rect(x1 + 1, ty + 3, 1, 5, sh(3, 1)); }
  }
}

function drawLegsFront(p, l, legTop, bottom, pose) {
  const s = skinC(l), bc = { b: sh(l.botK, l.botS), hi: sh(l.botK, l.botS + 1), lo: sh(l.botK, l.botS - 1) };
  const liftL = pose.liftA ? 1 : 0, liftR = pose.liftB ? 1 : 0;
  const leg = (x, lift, hiC, loC) => {
    const yb = bottom - lift; const n = yb - legTop + 1; if (n <= 0) return;
    const skinLeg = l.bot === 'shorts' || l.bot === 'skirt';
    const cut = l.bot === 'shorts' ? 3 : l.bot === 'skirt' ? 2 : n;
    for (let j = 0; j < n; j++) {
      const sk = skinLeg && j >= cut;
      const y = legTop + j; p.hline(x, y, 3, sk ? s.base : bc.b); p.set(x, y, sk ? s.hi : hiC); p.set(x + 2, y, sk ? s.lo : loC);
    }
    // shoes (2 rows, flared)
    p.rect(x - 1 + (x < 12 ? 0 : 1), yb - 1, 4, 2, l.rain ? sh(1, 1) : l.shoe); p.hline(x - 1 + (x < 12 ? 0 : 1), yb, 4, sh(0, 1)); p.set(x + (x < 12 ? -1 : 3), yb - 1, l.rain ? sh(1, 2) : sh(0, 3));
  };
  leg(9, liftL, bc.hi, bc.lo); leg(12, liftR, bc.hi, bc.lo);
  if (l.bot === 'skirt') { const t = bc; p.rect(8, legTop, 8, 3, t.b); p.vline(8, legTop, 3, t.hi); p.vline(15, legTop, 3, t.lo); p.hline(8, legTop + 2, 8, t.lo); }
}

/* ----- side view (facing left) */
function drawSide(p, l, hy, ty, legTop, bottom, pose, headFn) {
  const t = tonesTop(l), s = skinC(l), bc = { b: sh(l.botK, l.botS), hi: sh(l.botK, l.botS + 1), lo: sh(l.botK, l.botS - 1) };
  const tws = l.tw - 2, tx = 12 - tws / 2, x1 = tx + tws - 1, Th = l.Th, st = pose.stride;
  const legSide = (dx, lift, back) => {
    const yb = bottom - lift, n = yb - legTop + 1;
    for (let j = 0; j < n; j++) {
      const x = 10 + Math.round((dx * j) / Math.max(1, n - 1)), y = legTop + j;
      const skinLeg = (l.bot === 'shorts' && j >= 3) || (l.bot === 'skirt' && j >= 2);
      const c = skinLeg ? (back ? s.lo : s.base) : back ? bc.lo : bc.b;
      p.hline(x, y, 3, c); if (!back) p.set(x, y, skinLeg ? s.hi : bc.hi);
    }
    const fx = 10 + dx - 1; p.rect(fx, yb - 1, 4, 2, l.rain ? sh(1, back ? 0 : 1) : back ? sh(0, 0) : l.shoe); p.hline(fx, yb, 4, sh(0, back ? 0 : 1)); if (!back) p.set(fx, yb - 1, l.rain ? sh(1, 2) : sh(0, 3));
  };
  legSide(-st[0], pose.liftB, true); // back leg first
  legSide(st[0], pose.liftA, false);
  // pack behind torso (right side)
  if (l.acc === 'box') { p.rect(x1, ty - 1, 4, Th, sh(3, 2)); p.vline(x1 + 3, ty - 1, Th, sh(3, 1)); p.hline(x1, ty - 1, 4, sh(3, 3)); p.hline(x1, ty + Th - 2, 4, sh(3, 1)); p.rect(x1 + 1, ty + 2, 2, 2, sh(4, 3)); }
  if (l.acc === 'pack' || l.acc === 'bagback') { const c = l.acc === 'pack' ? sh(3, 1) : sh(0, 1); p.rect(x1, ty, 3, Th - 2, c); p.vline(x1 + 2, ty, Th - 2, sh(0, 0)); p.hline(x1, ty, 3, l.acc === 'pack' ? sh(3, 2) : sh(0, 2)); }
  p.rect(tx, ty, tws, Th, t.b); p.vline(tx, ty, Th, t.hi); p.vline(x1, ty, Th, t.lo); p.hline(tx, ty + Th - 1, tws, t.lo);
  if (l.topStyle === 'apron') { p.rect(tx, ty + 2, 3, Th - 2, sh(4, 3)); p.hline(tx, ty + Th - 1, 3, sh(4, 1)); }
  if (l.topStyle === 'suit') { p.vline(tx, ty + 1, 4, sh(3, 1)); p.set(tx, ty, PAPER); }
  if (l.stripe) { p.hline(tx, ty + Th - 4, tws, sh(4, 3)); p.hline(tx, ty + Th - 5, tws, sh(4, 2)); }
  if (l.acc === 'scarf') { p.rect(tx, ty - 1, tws, 2, sh(3, 1)); }
  if (l.acc === 'bag') { p.rect(tx - 1, ty + Th - 4, 3, 3, sh(0, 1)); p.hline(tx - 1, ty + Th - 4, 3, sh(0, 3)); }
  headFn();
  // arm (single, swings opposite of front leg)
  const ax = 10 + pose.arm * 2, longS = l.sleeves === 'long', aH = Th - 2;
  if (l.topStyle !== 'poncho') {
    p.rect(ax, ty + 1, 3, aH, longS ? t.lo : s.lo); if (!longS) p.rect(ax, ty + 1, 3, 3, t.lo);
    p.vline(ax, ty + 1, aH - 2, longS ? t.b : s.base); if (!longS) p.vline(ax, ty + 1, 3, t.b);
    p.rect(ax, ty + aH, 3, 2, s.base); p.set(ax + 2, ty + aH + 1, s.lo);
  }
}

/** pose: b bob(0/1), arm (-1..1), liftA/liftB, stride [dx] (side) */
function poseFor(k) {
  // k 0,1 idle; 2..5 walk
  if (k < 2) return { b: k, arm: 0, liftA: 0, liftB: 0, stride: [0] };
  const ph = k - 2;
  return [
    { b: 1, arm: 1, liftA: 0, liftB: 1, stride: [3] },
    { b: 0, arm: 0, liftA: 1, liftB: 0, stride: [1] },
    { b: 1, arm: -1, liftA: 1, liftB: 0, stride: [-3] },
    { b: 0, arm: 0, liftA: 0, liftB: 1, stride: [-1] },
  ][ph];
}

/** Render one human frame. dir: 0 down, 1 left, 2 right, 3 up. */
export function drawHuman(l, dir, k, W = 24, H = 32) {
  const p = new Pix(W, H);
  const pose = poseFor(k), b = pose.b;
  const bottom = 30, legTop0 = bottom - l.L + 1, ty = legTop0 - l.Th + b, hy = ty - 10, legTop = ty + l.Th;
  const rider = l.rider;
  const rainy = l.topStyle === 'poncho';
  if (dir === 2) return flipH(drawHuman(l, 1, k, W, H));
  if (dir === 1) {
    drawSide(p, l, hy, ty, legTop, bottom, pose, () => {
      drawHead(p, l, 1, hy); drawHair(p, l, 1, hy, ty);
      if (rider) drawRiderHead(p, l, 1, hy);
    });
    if (rainy) drawPoncho(p, l, 1, hy, ty, bottom, pose);
    return outline(p);
  }
  // front/back: legs, torso, head
  const back = dir === 3;
  drawLegsFront(p, l, legTop, bottom, pose);
  drawTorsoFront(p, l, ty, pose, back);
  drawHead(p, l, back ? 3 : 0, hy);
  if (back) { // hide face: back of head is hair
    drawHair(p, l, 3, hy, ty);
  } else drawHair(p, l, 0, hy, ty);
  if (rider) drawRiderHead(p, l, dir, hy);
  if (rainy) drawPoncho(p, l, dir, hy, ty, bottom, pose);
  return outline(p);
}

/* ----- courier extras: helmet / hood / ponytail / poncho */
function drawRiderHead(p, l, dir, hy) {
  if (l.topStyle === 'poncho') return; // hood handled by poncho
  const s = skinC(l), hc = hairCols(l);
  const hb = sh(3, 2), hh = sh(3, 3), hl = sh(3, 1);
  if (dir === 0) {
    p.rect(8, hy - 2, 8, 1, hh); p.rect(7, hy - 1, 10, 3, hb); p.rect(14, hy - 1, 3, 3, hl); p.hline(8, hy - 1, 4, hh);
    p.rect(6, hy + 2, 12, 1, hl); // brim/rim
    p.set(7, hy + 3, hl); p.set(16, hy + 3, hl); p.set(7, hy + 4, sh(0, 1)); p.set(16, hy + 4, sh(0, 1)); p.set(7, hy + 5, sh(0, 1)); p.set(16, hy + 5, sh(0, 1));
    if (l.female) { p.vline(7, hy + 3, 4, hc.b); p.vline(16, hy + 3, 4, hc.lo); p.vline(6, hy + 3, 7, hc.b); p.vline(17, hy + 3, 7, hc.lo); p.set(7, hy + 2, ACC); }
    else { p.vline(7, hy + 3, 2, hc.b); p.vline(16, hy + 3, 2, hc.lo); p.hline(11, hy + 8, 2, s.lo); }
  } else if (dir === 3) {
    p.rect(8, hy - 2, 8, 1, hh); p.rect(7, hy - 1, 10, 6, hb); p.rect(14, hy - 1, 3, 6, hl); p.hline(8, hy - 1, 4, hh); p.hline(6, hy + 5, 12, hl);
    if (l.female) { p.rect(10, hy + 6, 4, 3, hc.b); p.rect(11, hy + 9, 2, 5, hc.b); p.vline(12, hy + 10, 4, hc.lo); p.set(10, hy + 6, ACC); }
    else { p.rect(8, hy + 6, 8, 2, hc.b); }
  } else {
    p.rect(8, hy - 2, 8, 1, hh); p.rect(7, hy - 1, 10, 3, hb); p.rect(13, hy - 1, 4, 5, hl); p.hline(8, hy - 1, 4, hh); p.rect(5, hy + 2, 12, 1, hl);
    p.vline(8, hy + 3, 3, sh(0, 1)); p.set(8, hy + 8, sh(0, 1));
    if (l.female) { p.rect(15, hy + 4, 3, 3, hc.b); p.rect(16, hy + 7, 2, 6, hc.b); p.vline(17, hy + 8, 4, hc.lo); p.set(16, hy + 4, ACC); }
    else { p.rect(13, hy + 5, 4, 2, hc.b); }
  }
}

function drawPoncho(p, l, dir, hy, ty, bottom, pose) {
  const pb = sh(3, 2), ph = sh(3, 3), pl = sh(3, 1), pd = sh(3, 0), male = !l.female;
  const w = male ? 7 : 6; // half width
  const y1 = ty + l.Th + 2 + (pose.b ? 0 : 0);
  if (dir === 1 || dir === 2) {
    // side: cape from hood back to hip
    p.rect(8, ty, 10, y1 - ty + 1, pb); p.rect(8, ty, 2, y1 - ty + 1, ph); p.rect(15, ty, 3, y1 - ty + 1, pl); p.hline(8, y1, 10, pd);
    p.set(8, y1 - 1, pl);
    p.rect(7, hy - 2, 11, 3, pb); p.hline(8, hy - 2, 4, ph); p.rect(14, hy - 2, 4, 10, pl); p.rect(12, hy + 1, 6, 9, pl); p.rect(7, hy + 1, 2, 2, pb);
    p.hline(10, ty - 1, 7, pb);
    p.hline(7, hy + 2, 3, pd);
    p.rect(8, ty + 3, 3, 4, pl); p.hline(8, ty + 3, 3, ph); p.set(9, ty + 7, skinC(l).base); p.hline(7, y1, 11, pd); p.set(7, y1 - 1, pb); p.set(7, y1 - 2, pb);
    const s = skinC(l); p.vline(9, hy + 5, 2, INK); p.rect(8, hy + 3, 4, 6, s.base); p.set(8, hy + 3, pb); p.vline(9, hy + 5, 2, INK); p.set(7, hy + 6, s.base); p.set(7, hy + 7, s.base);
    p.set(10, hy + 8, s.lo);
    return;
  }
  const top = ty - 1;
  p.rect(12 - w, top, w * 2, y1 - top + 1, pb);
  for (let j = 0; j < y1 - top + 1; j++) { const inset = j < 3 ? 2 - j : 0; if (inset > 0) { p.hline(12 - w, top + j, inset, T); p.hline(12 + w - inset, top + j, inset, T); } }
  p.vline(12 - w, top + 2, y1 - top - 1, ph); p.vline(12 + w - 1, top + 2, y1 - top - 1, pl); p.vline(12 + w - 2, top + 2, y1 - top - 1, pl); p.hline(12 - w, y1, w * 2, pd); p.hline(12 - w + 1, y1 - 1, w * 2 - 2, pl);
  if (dir === 0) { p.vline(11, ty + 2, y1 - ty - 2, pd); p.vline(12, ty + 2, y1 - ty - 2, pl); p.vline(12 - w + 2, ty + 3, y1 - ty - 5, pl); p.vline(12 + w - 3, ty + 3, y1 - ty - 5, pl); }
  // arms poking out
  // hood
  const s = skinC(l);
  p.rect(8, hy - 2, 8, 1, ph); p.rect(6, hy - 1, 12, 3, pb); p.rect(6, hy + 2, 12, 8, pb);
  p.rect(15, hy - 1, 3, 11, pl); p.rect(6, hy - 1, 2, 11, ph); p.hline(8, hy - 1, 4, ph);
  if (dir === 0) {
    p.rect(8, hy + 2, 8, 7, s.base); p.hline(8, hy + 2, 8, pd); p.vline(8, hy + 3, 6, s.hi); p.vline(15, hy + 3, 6, s.lo); p.rect(8, hy + 8, 8, 1, s.lo);
    p.vline(9, hy + 5, 2, INK); p.vline(14, hy + 5, 2, INK); p.hline(11, hy + 8, 2, 8 + cl(l.skin - 2, 0, 3));
    if (l.female) { p.hline(8, hy + 3, 3, hairCols(l).b); p.hline(13, hy + 3, 3, hairCols(l).lo); p.set(8, hy + 4, hairCols(l).b); p.set(15, hy + 4, hairCols(l).lo); p.set(8, hy + 2, ACC); }
    p.hline(7, hy + 10, 10, pd);
  } else { p.rect(8, hy + 5, 8, 4, pl); p.hline(8, hy + 4, 8, pd); }
  // hands/boots stay from legs; hands poke below poncho edge
}

/* ------------------------------------------------------------------ rider variants */
/** rider look: gender m|f, season spring|summer|rain */
export function riderLook(g, season) {
  const female = g === 'f';
  const id = `spr_rider_${g}_${season}`;
  const base = makeLook(`spr_rider_${g}`, { female, kid: false, old: false });
  const l = Object.assign(base, {
    id, female, rider: true, tw: female ? 8 : 10, hairStyle: female ? 'long' : 'short', skin: female ? 3 : 2, hairK: 0, hairS: female ? 1 : 0,
    topK: 3, topS: season === 'summer' ? 3 : 2, topStyle: 'jacket', sleeves: season === 'summer' ? 'short' : 'long', stripe: true,
    botK: season === 'rain' ? 0 : female ? 1 : 0, botS: 1, bot: season === 'summer' ? 'shorts' : 'pants', acc: 'box', shoe: sh(0, 1),
  });
  if (season === 'rain') { l.topStyle = 'poncho'; l.rain = true; l.acc = 'none'; l.sleeves = 'long'; }
  return l;
}
export function genRider(g, season, f) { return drawHuman(riderLook(g, season), Math.floor(f / 6), f % 6); }

/* ------------------------------------------------------------------ customers / merchants / npcs */
const CUSTOMER_KINDS = [ // 20 types: students, office workers, mums, elderly, kid
  { s: 'student', f: false }, { s: 'student', f: true }, { s: 'student', f: false }, { s: 'student', f: true },
  { s: 'office', f: false }, { s: 'office', f: true }, { s: 'office', f: false }, { s: 'office', f: true }, { s: 'office', f: false },
  { s: 'mum', f: true }, { s: 'mum', f: true }, { s: 'mum', f: true },
  { s: 'old', f: false }, { s: 'old', f: true }, { s: 'old', f: false }, { s: 'old', f: true },
  { s: 'kid', f: false }, { s: 'kid', f: true }, { s: 'casual', f: false }, { s: 'casual', f: true },
];
export function customerLook(i) {
  const id = `spr_customer_${String(i).padStart(2, '0')}`; const kind = CUSTOMER_KINDS[i - 1];
  const o = { female: kind.f };
  switch (kind.s) {
    case 'student': Object.assign(o, { topStyle: 'hoodie', acc: 'bagback', sleeves: 'long', bot: kind.f ? 'skirt' : 'pants' }); break;
    case 'office': Object.assign(o, { topStyle: 'suit', sleeves: 'long', bot: kind.f ? 'skirt' : 'pants', acc: i % 2 ? 'bag' : 'none' }); break;
    case 'mum': Object.assign(o, { topStyle: 'dress', bot: 'skirt', hairStyle: i % 2 ? 'long' : 'bun', acc: i === 12 ? 'bag' : 'scarf' }); break;
    case 'old': Object.assign(o, { old: true, topStyle: 'jacket', sleeves: 'long', acc: kind.f ? 'none' : 'bag' }); break;
    case 'kid': Object.assign(o, { kid: true, topStyle: 'hoodie', acc: 'pack', sleeves: 'long' }); break;
    default: Object.assign(o, { topStyle: 'tee', sleeves: i % 2 ? 'short' : 'long', bot: kind.f ? 'shorts' : 'pants' });
  }
  const l = makeLook(id, o);
  if (kind.s === 'office') { l.topK = i % 3 ? 1 : 0; l.topS = 2; l.botK = 0; l.botS = 1; if (l.topK === 0) { l.topK = 1; l.topS = 1; } }
  if (kind.s === 'mum') l.hairStyle = i % 2 ? 'long' : 'bun';
  if (kind.s === 'student' && l.botK === l.topK) l.botK = 0;
  if (kind.s === 'kid') l.hairStyle = kind.f ? 'pigtails' : 'short';
  if (kind.s === 'old') l.hairStyle = kind.f ? 'bun' : 'bald';
  return l;
}
/** 6 frames: idle x2 (front), walk x4 (side, faces left; flipX for right) */
export function genCustomer(i, f) { const l = customerLook(i); return f < 2 ? drawHuman(l, 0, f) : drawHuman(l, 1, f); }

export function merchantLook(i) {
  const id = `spr_merchant_${String(i).padStart(2, '0')}`; const r = rng(hash(id));
  const l = makeLook(id, { topStyle: 'apron', sleeves: i % 3 === 0 ? 'short' : 'long', hairStyle: pick(r, ['cap', 'bun', 'short', 'curly', 'long']), bot: 'pants', acc: 'none' });
  l.hatK = pick(r, [4, 4, 3, 1]); l.old = i % 5 === 0; l.merchant = true;
  if (l.hairStyle === 'cap' || i % 2) l.hairStyle = l.hairStyle === 'long' ? 'bun' : l.hairStyle;
  return l;
}
export function genMerchant(i, f) {
  const l = merchantLook(i); const p = drawHuman(l, 0, f % 2);
  return p;
}
const NPCS = {
  spr_npc_guard: { female: false, topStyle: 'suit', hairStyle: 'cap', hatK: 1, topK: 1, topS: 1, botK: 0, botS: 1, acc: 'none', sleeves: 'long', skin: 2 },
  spr_npc_reception: { female: true, topStyle: 'suit', hairStyle: 'bun', topK: 1, topS: 2, botK: 1, botS: 1, bot: 'skirt', acc: 'scarf', sleeves: 'long', skin: 3 },
  spr_npc_student: { female: false, topStyle: 'hoodie', hairStyle: 'curly', topK: 4, topS: 2, botK: 0, botS: 2, acc: 'bagback', sleeves: 'long', skin: 2 },
  spr_npc_auntie: { female: true, old: true, topStyle: 'dress', hairStyle: 'curly', topK: 3, topS: 1, botK: 0, botS: 1, bot: 'skirt', acc: 'bag', sleeves: 'short', skin: 2 },
  spr_npc_delivery_other: { female: false, topStyle: 'jacket', hairStyle: 'cap', hatK: 1, topK: 4, topS: 2, botK: 1, botS: 0, acc: 'box', stripe: true, sleeves: 'long', skin: 1 },
};
export const NPC_IDS = Object.keys(NPCS);
export function genNpc(id, f) {
  const l = makeLook(id, NPCS[id]);
  if (id === 'spr_npc_delivery_other') { l.hairStyle = 'cap'; l.hatK = 1; }
  if (id === 'spr_npc_guard') { l.hatK = 1; }
  return drawHuman(l, 0, f % 2);
}

/* ------------------------------------------------------------------ animals */
function furOf(r) { const k = pick(r, [2, 2, 3, 0, 1]); const s = pick(r, [1, 2, 2]); return { b: sh(k, s), hi: sh(k, s + 1), lo: sh(k, s - 1), k, patch: sh(pick(r, [0, 4, 3, 1].filter((x) => x !== k)), pick(r, [1, 2])) }; }

/** dog 24x16 faces left. frames: 0,1 idle (tail/head bob), 2..5 run */
export function genDog(i, f) {
  const id = `spr_dog_${String(i).padStart(2, '0')}`; const r = rng(hash(id)); const fur = furOf(r);
  const big = r() < 0.5, spot = r() < 0.5, lop = r() < 0.5, curlTail = r() < 0.5;
  const p = new Pix(24, 16); const idle = f < 2; const ph = idle ? 0 : f - 2; const bob = idle ? f : ph % 2;
  const by = 6 + bob, bx = 6, bw = big ? 12 : 11;
  // legs
  const leg = (x, dx, lift, back) => { const y1 = 14 - lift; for (let y = by + 4; y <= y1; y++) { const xx = x + Math.round((dx * (y - by - 3)) / 4); p.rect(xx, y, 2, 1, back ? fur.lo : fur.b); } p.hline(x + dx - 0, y1, 3, fur.lo); };
  const sw = idle ? [0, 0, 0, 0] : [[2, -2, -2, 2], [0, 0, 0, 0], [-2, 2, 2, -2], [0, 0, 0, 0]][ph];
  const lf = idle ? [0, 0, 0, 0] : [[0, 0, 0, 0], [1, 0, 0, 1], [0, 0, 0, 0], [0, 1, 1, 0]][ph];
  leg(bx + 1, sw[0], lf[0], true); leg(bx + bw - 3, sw[1], lf[1], true);
  // body
  p.rect(bx, by, bw, 5, fur.b); p.hline(bx + 1, by - 1, bw - 2, fur.hi); p.hline(bx, by + 4, bw, fur.lo); p.vline(bx + bw - 1, by, 5, fur.lo);
  if (spot) { p.rect(bx + 4, by, 3, 2, fur.patch); }
  leg(bx + 3, sw[2], lf[2], false); leg(bx + bw - 5, sw[3], lf[3], false);
  // head
  const hx = 1, hy = by - 3 - (idle && f ? 0 : 0) + (idle ? 0 : 0);
  p.rect(hx + 2, hy, 6, 6, fur.b); p.rect(hx, hy + 3, 3, 3, fur.hi); p.rect(hx + 2, hy, 6, 1, fur.hi); p.set(hx, hy + 3, INK); p.vline(hx + 4, hy + 2, 1, INK);
  p.rect(hx + 5, hy - 1, 2, 2, lop ? fur.lo : fur.b); if (lop) p.vline(hx + 6, hy + 1, 3, fur.lo); else p.set(hx + 6, hy - 2, fur.b);
  p.hline(hx, hy + 5, 3, fur.lo);
  p.rect(hx + 2, hy + 6, 5, 1, fur.lo); // neck join
  // tail
  const tw = idle ? f : ph % 2; const tx = bx + bw;
  if (curlTail) { p.rect(tx, by - 2 - tw, 2, 3, fur.b); p.set(tx + 1, by - 3 - tw, fur.hi); } else { p.line(tx, by + 1, tx + 3, by - 1 - tw * 2, fur.b); p.line(tx, by, tx + 2, by - 2 - tw * 2, fur.lo); }
  return outline(p);
}

export function genCat(i, f) {
  const id = `spr_cat_${String(i).padStart(2, '0')}`; const r = rng(hash(id)); const fur = furOf(r);
  const p = new Pix(16, 16); const idle = f < 2; const ph = idle ? 0 : f - 2; const bob = idle ? f : ph % 2;
  const by = 8 + bob, bx = 4, bw = 9;
  const sw = idle ? [0, 0, 0, 0] : [[1, -1, -1, 1], [0, 0, 0, 0], [-1, 1, 1, -1], [0, 0, 0, 0]][ph];
  const lf = idle ? [0, 0, 0, 0] : [[0, 0, 0, 0], [1, 0, 0, 1], [0, 0, 0, 0], [0, 1, 1, 0]][ph];
  const leg = (x, dx, lift, back) => { const y1 = 14 - lift; for (let y = by + 3; y <= y1; y++) p.rect(x + (y === y1 ? dx : 0), y, 2, 1, back ? fur.lo : fur.b); };
  leg(bx + 1, sw[0], lf[0], true); leg(bx + bw - 3, sw[1], lf[1], true);
  p.rect(bx, by, bw, 4, fur.b); p.hline(bx + 1, by - 1, bw - 2, fur.hi); p.hline(bx, by + 3, bw, fur.lo);
  if (r() < 0.5) { p.vline(bx + 3, by - 1, 4, fur.patch); p.vline(bx + 6, by - 1, 4, fur.patch); }
  leg(bx + 2, sw[2], lf[2], false); leg(bx + bw - 4, sw[3], lf[3], false);
  const hx = 0, hy = by - 4;
  p.rect(hx + 1, hy + 1, 6, 5, fur.hi); p.rect(hx + 1, hy + 1, 6, 5, fur.b); p.set(hx + 1, hy, fur.b); p.set(hx + 2, hy - 1, fur.b); p.set(hx + 6, hy, fur.b); p.set(hx + 5, hy - 1, fur.b); p.set(hx + 5, hy, fur.hi);
  p.set(hx + 1, hy + 3, INK); p.set(hx + 3, hy + 3, INK); p.set(hx, hy + 4, sh(4, 2)); p.set(hx + 1, hy + 5, fur.lo); p.hline(hx + 1, hy + 5, 5, fur.lo);
  p.line(bx + bw, by, bx + bw + 2, by - 4 + (idle ? f : 0), fur.b); p.line(bx + bw, by + 1, bx + bw + 2, by - 3 + (idle ? f : 0), fur.lo);
  return outline(p);
}

/* ------------------------------------------------------------------ 16x16 map tokens: index dir*2+f (dirs down,left,right,up) */
function tokenBase(kind, dir, f) {
  const p = new Pix(16, 16); const side = dir === 1 || dir === 2; const bob = f;
  const yel = sh(3, 2), yh = sh(3, 3), yl = sh(3, 1), dk = sh(0, 1), sk = 8 + 2;
  if (kind === 'walk') {
    const hy = 1 + bob; // head 4x4
    if (side) {
      p.rect(6, hy, 4, 4, sk); p.rect(5, hy - 1, 5, 2, yel); p.set(5, hy + 1, yl); p.set(6, hy + 1, INK); // helmet + eye
      p.rect(5, hy + 4, 6, 5, yel); p.vline(5, hy + 4, 5, yh); p.rect(9, hy + 3, 4, 5, yl); p.hline(9, hy + 4, 4, sh(4, 3));
      const st = f ? 1 : -1; p.rect(6 + st, hy + 9, 2, 3 - 0, dk); p.rect(8 - st, hy + 9, 2, 3, sh(0, 0)); p.hline(5 + st, hy + 11, 3, sh(0, 2));
    } else {
      p.rect(6, hy, 4, 4, dir === 3 ? sh(0, 2) : sk); p.rect(5, hy - 1, 6, 2, yel); p.hline(6, hy - 1, 2, yh);
      if (dir === 0) { p.set(7, hy + 2, INK); p.set(9, hy + 2, INK); }
      p.rect(4, hy + 4, 8, 5, dir === 3 ? yl : yel); p.vline(4, hy + 4, 5, yh); p.hline(4, hy + 8, 8, yl);
      if (dir === 3) { p.rect(4, hy + 4, 8, 5, yel); p.hline(5, hy + 6, 6, sh(4, 3)); p.vline(11, hy + 4, 5, yl); }
      else p.vline(8, hy + 5, 4, yl);
      p.rect(6, hy + 9, 2, 3 - f, dk); p.rect(8, hy + 9, 2, 2 + f, dk); p.hline(6, hy + 11, 2, sh(0, 2));
    }
    return outline(p);
  }
  const bike = kind === 'bike';
  const wheel = (cx, cy) => { p.ring(cx, cy, 2, sh(0, 0)); p.set(cx, cy, sh(0, 3)); };
  if (side) {
    wheel(4, 12 + 0); wheel(12, 12);
    p.hline(5, 9 + 0, 7, bike ? sh(1, 2) : yel); p.hline(4, 10, 8, bike ? sh(1, 1) : yl); // frame / deck
    if (!bike) { p.rect(3, 8, 3, 2, yel); p.rect(8, 10, 5, 1, yh); p.vline(11, 6 + bob, 4, sh(0, 2)); p.hline(10, 6 + bob, 3, sh(0, 2)); p.rect(1, 7, 5, 4, yel); p.rect(1, 7, 5, 1, yh); p.hline(1, 10, 5, yl); } // box on back/front
    else { p.line(4, 12, 7, 8, sh(1, 2)); p.line(12, 12, 10, 8, sh(1, 2)); p.hline(9, 7 + bob, 3, sh(0, 2)); p.rect(1, 6, 4, 4, yel); p.hline(1, 6, 4, yh); p.hline(1, 9, 4, yl); }
    // rider
    p.rect(7, 3 + bob, 4, 3, sk); p.rect(7, 2 + bob, 5, 2, yel); p.set(7, 4 + bob, INK); p.rect(7, 6 + bob, 4, 4, yel); p.vline(7, 6 + bob, 4, yh); p.rect(8, 9, 4, 2, sh(0, 1));
    return outline(p);
  }
  // front/back: single wheel line, rider, box
  const back = dir === 3;
  p.rect(7, 12, 2, 4, sh(0, 0)); p.vline(8, 12, 4, sh(0, 2));
  p.rect(6, 10, 4, 2, bike ? sh(1, 2) : yel);
  if (!bike) { p.rect(5, 9, 6, 2, yl); }
  p.rect(5, 5 + bob, 6, 5, yel); p.vline(5, 5 + bob, 5, yh); p.vline(10, 5 + bob, 5, yl);
  p.rect(6, 1 + bob, 4, 4, back ? sh(0, 2) : sk); p.rect(5, 0 + bob, 6, 2, yel); p.hline(6, bob, 2, yh);
  if (!back) { p.set(7, 3 + bob, INK); p.set(9, 3 + bob, INK); } else { p.rect(3, 4 + bob, 10, 6, yel); p.hline(3, 4 + bob, 10, yh); p.hline(3, 9 + bob, 10, yl); p.hline(4, 6 + bob, 8, sh(4, 3)); }
  if (!back) { p.rect(3, 7 + bob, 2, 3, yel); p.rect(11, 7 + bob, 2, 3, yl); p.rect(4, 4 + bob, 1, 1, sk); }
  p.hline(4, 15, 8, sh(0, 0)); // bottom contact
  return outline(p);
}
export function genToken(kind, f) { return tokenBase(kind, Math.floor(f / 2), f % 2); }

/* ------------------------------------------------------------------ registry table */
const rid = (n, w, pad = 2) => `${w}${String(n).padStart(pad, '0')}`;
/** All generated sprites: [{id,w,h,frames,gen(f)->Pix}] */
export function allGenerated() {
  const out = [];
  for (const s of ['spring', 'summer', 'rain']) for (const g of ['m', 'f']) out.push({ id: `spr_rider_${g}_${s}`, w: 24, h: 32, frames: 24, gen: (f) => genRider(g, s, f) });
  out.push({ id: 'spr_rider_m', alias: 'spr_rider_m_spring' }, { id: 'spr_rider_f', alias: 'spr_rider_f_spring' });
  for (const k of ['ebike', 'bike', 'walk']) out.push({ id: `spr_token_${k}`, w: 16, h: 16, frames: 8, gen: (f) => genToken(k, f) });
  for (let i = 1; i <= 20; i++) out.push({ id: rid(i, 'spr_customer_'), w: 24, h: 32, frames: 6, gen: (f) => genCustomer(i, f) });
  for (let i = 1; i <= 10; i++) out.push({ id: rid(i, 'spr_merchant_'), w: 24, h: 32, frames: 2, gen: (f) => genMerchant(i, f) });
  for (let i = 1; i <= 5; i++) out.push({ id: rid(i, 'spr_dog_'), w: 24, h: 16, frames: 6, gen: (f) => genDog(i, f) });
  for (let i = 1; i <= 3; i++) out.push({ id: rid(i, 'spr_cat_'), w: 16, h: 16, frames: 6, gen: (f) => genCat(i, f) });
  for (const id of NPC_IDS) out.push({ id, w: 24, h: 32, frames: 2, gen: (f) => genNpc(id, f) });
  return out;
}

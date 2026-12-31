// Sprite registry + draw. Owner: render. Generators (sprite-gen.js) emit PURE index arrays (Pix); only drawSprite touches a canvas.
// SpriteDef = { id, w, h, frames: number|string[][], pix(frame)->Pix }  (legacy: string frames, or {frames:number, draw(g,frame,pal)})
import { Pix, T } from './pix.js';
import { allGenerated } from './sprite-gen.js';

const registry = new Map();
const pixCache = new Map(); // `${id}|${frame}` -> Pix
const baked = new Map();    // `${id}|${frame}|${flip}|${palKey}` -> canvas
const palKeys = new WeakMap();
const stats = { hits: 0, misses: 0, baked: 0 };

export function registerSprite(def) {
  const d = Object.assign({}, def);
  if (Array.isArray(d.frames)) { // legacy pixel-string frames -> Pix
    const fr = d.frames; d.frames = fr.length;
    d.pix = (f) => { const p = new Pix(d.w, d.h); p.stamp(fr[f % fr.length], 0, 0); return p; };
  }
  registry.set(d.id, d);
  for (const k of [...pixCache.keys()]) if (k.startsWith(d.id + '|')) pixCache.delete(k);
}
export function getSprite(id) { return registry.get(id); }
export function listSprites() { return [...registry.keys()]; }

/** Pure index buffer for one frame (wraps). Node-safe. Legacy draw()-only sprites return null. */
export function spritePix(id, frame = 0) {
  let d = registry.get(id); if (!d) return null;
  while (d.alias) d = registry.get(d.alias);
  if (!d.pix) return null;
  const f = ((frame % d.frames) + d.frames) % d.frames, key = d.id + '|' + f;
  let p = pixCache.get(key); if (!p) { p = d.pix(f); pixCache.set(key, p); }
  return p;
}

let done = false;
/** idempotent; definitions only (frames generate lazily on first use). */
export function registerAll() {
  if (done) return; done = true;
  for (const g of allGenerated()) {
    if (g.alias) registry.set(g.id, { id: g.id, alias: g.alias, get w() { return registry.get(g.alias).w; }, get h() { return registry.get(g.alias).h; }, get frames() { return registry.get(g.alias).frames; }, pix: (f) => spritePix(g.alias, f) });
    else registry.set(g.id, { id: g.id, w: g.w, h: g.h, frames: g.frames, pix: g.gen });
  }
}
registerAll();

export function bakeStats() { return { ...stats, cached: baked.size, sprites: registry.size, pix: pixCache.size }; }

const hexRgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mkCanvas(w, h) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function bake(d, id, frame, flip, pal) {
  const cv = mkCanvas(d.w, d.h), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const p = d.pix ? spritePix(id, frame) : null;
  if (p) {
    const im = g.createImageData(d.w, d.h), rgb = pal.map(hexRgb);
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
      const v = p.d[y * d.w + (flip ? d.w - 1 - x : x)]; if (v === T) continue;
      const c = rgb[v], o = (y * d.w + x) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  } else if (d.draw) { // legacy draw function
    d.draw(g, ((frame % d.frames) + d.frames) % d.frames, pal);
    if (flip) { const c2 = mkCanvas(d.w, d.h), g2 = c2.getContext('2d'); g2.translate(d.w, 0); g2.scale(-1, 1); g2.drawImage(cv, 0, 0); return c2; }
  }
  return cv;
}

/**
 * Draw one frame of a registered sprite at integer logical coords on the 480x270 canvas.
 * Baked once per (spriteId, frame, flipX, palette) into an offscreen canvas.
 * @param {CanvasRenderingContext2D} ctx @param {string} spriteId @param {number} x @param {number} y
 * @param {number} frame wraps @param {{flipX?:boolean, palette:string[]}} opts
 */
export function drawSprite(ctx, spriteId, x, y, frame, opts) {
  let d = registry.get(spriteId); if (!d) return;
  while (d.alias) d = registry.get(d.alias);
  const pal = opts.palette; let pk = palKeys.get(pal); if (!pk) { pk = pal.join(''); palKeys.set(pal, pk); }
  const f = ((frame | 0) % d.frames + d.frames) % d.frames, flip = opts.flipX ? 1 : 0, key = `${d.id}|${f}|${flip}|${pk}`;
  let cv = baked.get(key);
  if (cv) stats.hits++; else { stats.misses++; stats.baked++; cv = bake(d, d.id, f, !!flip, pal); baked.set(key, cv); }
  ctx.drawImage(cv, x | 0, y | 0);
}

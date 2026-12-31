// Canvas renderer, 480x270 logical. Owner: render. Reads ONLY engine.getState(); never dispatches or mutates state.
// Pipeline: scene.js composes an index-colour Pix (pure) -> palette lookup -> one putImageData at 1:1. No AA possible.
import { expandPalette } from './palette.js';
import { createScene } from './scene.js';
import { Pix } from './pix.js';
import { ILLUSTRATIONS, ILL_W, ILL_H, drawIllustration } from './illustrations.js';
export const LOGICAL_W = 480;
export const LOGICAL_H = 270;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/**
 * @param {HTMLCanvasElement} canvas  width/height attributes are set to 480x270 here
 * @param {{palettes:object, maps:object[], data:object}} assets
 * @returns {{ctx:CanvasRenderingContext2D, render(state:object, nowMs:number):string[], resize():void, toLogical(clientX:number,clientY:number):{x:number,y:number}, destroy():void}}
 * render() returns the active 24-color palette (hex[]) so the UI can draw with the same colors.
 */
export function createRenderer(canvas, assets) {
  canvas.width = LOGICAL_W; canvas.height = LOGICAL_H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false; canvas.style.imageRendering = 'pixelated';
  const scene = createScene(assets); const img = ctx.createImageData(LOGICAL_W, LOGICAL_H); const rgb = new Map(); const illCache = new Map();
  let cssScale = 1;
  const resize = () => { // integer scale when >= 2; on small screens (integer would be 1x) stretch fractionally, still nearest-neighbour
    const fit = Math.min(innerWidth / LOGICAL_W, innerHeight / LOGICAL_H);
    cssScale = fit >= 2 ? Math.floor(fit) : Math.max(1, Math.floor(fit * 100) / 100);
    canvas.style.width = `${Math.floor(LOGICAL_W * cssScale)}px`; canvas.style.height = `${Math.floor(LOGICAL_H * cssScale)}px`;
  };
  resize();
  const colors = (slot) => assets.palettes[slot].colors || expandPalette(assets.palettes[slot].key);
  return {
    render(state, nowMs) {
      const { pix, slot } = scene.draw(state, nowMs || 0); const pal = colors(slot);
      if (!rgb.has(slot)) rgb.set(slot, pal.map(hex)); const P = rgb.get(slot); const o = img.data, d = pix.d;
      for (let i = 0, j = 0; i < d.length; i++, j += 4) { const c = P[d[i]] || P[20]; o[j] = c[0]; o[j + 1] = c[1]; o[j + 2] = c[2]; o[j + 3] = 255; }
      ctx.putImageData(img, 0, 0); return pal;
    },
    /** Paint an event illustration (320x180, or 160x90 when `half`: every 2nd pixel, nearest) at integer logical (x,y) using its suggested slot palette (or `slot`). Returns the palette used. */
    drawIllustration(id, x = 80, y = 0, slot, half = false) {
      const meta = ILLUSTRATIONS.find((i) => i.id === id); if (!meta) return null; const sl = slot || meta.slot; const pal = colors(sl);
      const key = `${id}|${sl}|${half ? 1 : 0}`; let im = illCache.get(key);
      if (!im) {
        const p = new Pix(ILL_W, ILL_H, 0); drawIllustration(p, id); const P = pal.map(hex); const st = half ? 2 : 1; const w = ILL_W / st, h = ILL_H / st;
        im = ctx.createImageData(w, h);
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const c = P[p.d[yy * st * ILL_W + xx * st]] || P[20]; const j = (yy * w + xx) * 4; im.data[j] = c[0]; im.data[j + 1] = c[1]; im.data[j + 2] = c[2]; im.data[j + 3] = 255; }
        illCache.set(key, im);
      }
      ctx.putImageData(im, Math.round(x), Math.round(y)); return pal;
    },
    illustrationIds: () => ILLUSTRATIONS.map((i) => i.id),
    ctx, scene,
    toLogical(cx, cy) { const r = canvas.getBoundingClientRect(); return { x: Math.floor((cx - r.left) * LOGICAL_W / r.width), y: Math.floor((cy - r.top) * LOGICAL_H / r.height) }; },
    resize, cssScale: () => cssScale,
    destroy() {},
  };
}

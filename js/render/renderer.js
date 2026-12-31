// Canvas renderer, 480x270 logical. Owner: render. Reads ONLY engine.getState(); never dispatches or mutates state.
// Pipeline: scene.js composes an index-colour Pix (pure) -> palette lookup -> one putImageData at 1:1. No AA possible.
import { expandPalette } from './palette.js';
import { createScene } from './scene.js';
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
  const scene = createScene(assets); const img = ctx.createImageData(LOGICAL_W, LOGICAL_H); const rgb = new Map();
  const resize = () => { // integer-multiple scale only
    const s = Math.max(1, Math.floor(Math.min(innerWidth / LOGICAL_W, innerHeight / LOGICAL_H)));
    canvas.style.width = `${LOGICAL_W * s}px`; canvas.style.height = `${LOGICAL_H * s}px`;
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
    ctx, scene,
    toLogical(cx, cy) { const r = canvas.getBoundingClientRect(); return { x: Math.floor((cx - r.left) * LOGICAL_W / r.width), y: Math.floor((cy - r.top) * LOGICAL_H / r.height) }; },
    resize,
    destroy() {},
  };
}

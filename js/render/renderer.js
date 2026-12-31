// Canvas renderer, 480x270 logical. Owner: render. Reads ONLY engine.getState() and engine events. Never dispatches.
import { expandPalette, slotFor } from './palette.js';
export const LOGICAL_W = 480;
export const LOGICAL_H = 270;
/**
 * @param {HTMLCanvasElement} canvas  width/height attributes are set to 480x270 here
 * @param {{palettes:object, maps:object[], data:object}} assets
 * @returns {{ctx:CanvasRenderingContext2D, render(state:object, nowMs:number):string[], resize():void, toLogical(clientX:number,clientY:number):{x:number,y:number}, destroy():void}}
 * render() returns the active 24-color palette (hex[]) so the UI can draw with the same colors.
 */
export function createRenderer(canvas, assets) {
  canvas.width = LOGICAL_W; canvas.height = LOGICAL_H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const resize = () => { // integer-multiple scale only
    const s = Math.max(1, Math.floor(Math.min(innerWidth / LOGICAL_W, innerHeight / LOGICAL_H)));
    canvas.style.width = `${LOGICAL_W * s}px`; canvas.style.height = `${LOGICAL_H * s}px`;
  };
  resize();
  return {
    render(state, _nowMs) {
      // Skeleton placeholder: palette swatches for the current time slot. TODO(render): map, buildings, rider, weather, building cross-section.
      const slot = slotFor(state.clock.minute, false);
      const pal = assets.palettes[slot].colors || expandPalette(assets.palettes[slot].key);
      ctx.fillStyle = pal[20]; ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      pal.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(8 + (i % 12) * 20, 40 + Math.floor(i / 12) * 20, 18, 18); });
      return pal;
    },
    ctx,
    toLogical(cx, cy) { const r = canvas.getBoundingClientRect(); return { x: Math.floor((cx - r.left) * LOGICAL_W / r.width), y: Math.floor((cy - r.top) * LOGICAL_H / r.height) }; },
    resize,
    destroy() {},
  };
}

// Sprite registry + draw functions. Owner: render. All art is procedural: pixel-string arrays or draw functions.
// SpriteDef = { id, w, h, frames: string[][] }  // frames[f] = h strings of length w using palette chars ('.' transparent)
//          or { id, w, h, frames: number, draw(g, frame, pal) }  // g = 2D ctx of w*h canvas, pal = hex[24]
const registry = new Map();
export function registerSprite(def) { registry.set(def.id, def); }
export function getSprite(id) { return registry.get(id); }
/**
 * Draw one frame of a registered sprite at integer logical coords on the 480x270 canvas.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} spriteId
 * @param {number} x @param {number} y  integers (top-left)
 * @param {number} frame frame index (wraps)
 * @param {{flipX?:boolean, palette:string[]}} opts
 */
export function drawSprite(ctx, spriteId, x, y, frame, opts) {
  // TODO(render): bake per (spriteId, paletteKey) to offscreen canvas, drawImage at integer coords.
}

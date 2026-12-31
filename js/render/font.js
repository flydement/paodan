// Bitmap text. Owner: render. All in-game text (HUD, cards, dialogs) is drawn through this module: no ctx.fillText except fallback.
// Metrics: 12px cell; CJK glyph 12x12, ASCII 6x12; line height 14; screen fits ~40 CJK columns x 19 lines at 480x270.
// Glyph source: built-in 12px dot-matrix atlas covering common chars (OFL-licensed pixel font allowed, record in LICENSES.md).
// Glyphs missing from the atlas fall back to fillText with antialiasing off, and are counted in stats().missing.
export const CELL = 12;
export const LINE_H = 14;
const missing = new Set();
export function stats() { return { missing: [...missing] }; }
export function hasGlyph(_ch) { return false; /* TODO(render): lookup atlas */ }
export function measureText(text) {
  let w = 0; for (const ch of text) w += ch.charCodeAt(0) < 256 ? 6 : 12; return w;
}
/** Greedy wrap to maxWidth logical px. @returns {string[]} lines */
export function wrapText(text, maxWidth) {
  const lines = []; let cur = ''; let w = 0;
  for (const ch of text) {
    const cw = ch.charCodeAt(0) < 256 ? 6 : 12;
    if (ch === '\n' || w + cw > maxWidth) { lines.push(cur); cur = ch === '\n' ? '' : ch; w = ch === '\n' ? 0 : cw; } else { cur += ch; w += cw; }
  }
  if (cur) lines.push(cur);
  return lines;
}
/** Draw text at integer logical coords. @param {{color:string, shadow?:string}} style */
export function drawText(ctx, text, x, y, style) {
  // TODO(render): blit atlas glyphs with style.color (palette hex). Fallback below keeps skeleton readable.
  ctx.fillStyle = style.color; ctx.textBaseline = 'top'; ctx.font = '12px monospace';
  for (const ch of text) { if (!hasGlyph(ch)) missing.add(ch); }
  ctx.fillText(text, Math.round(x), Math.round(y));
}

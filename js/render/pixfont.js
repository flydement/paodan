// Tiny 3x5 digit/letter font drawn straight into a Pix (labels: floor numbers, door numbers). Owner: render. Pure.
// Real game text uses font.js (12px); this exists so scenes render in Node and for compact numerals.
const G = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001001010010', '8': '111101111101111', '9': '111101111001111',
  F: '111100110100100', B: '110101110101110', G: '111100101101111', R: '110101110110101', '-': '000000111000000', '!': '010010010000010', '?': '111001010000010', x: '000101010101000', '+': '000010111010000', ' ': '000000000000000',
};
export const glyphW = 4;
export function textWidth(s, scale = 1) { return s.length * glyphW * scale - scale; }
/** Draw `s` at (x,y) with palette idx c; scale = integer pixel multiplier. */
export function drawNum(pix, s, x, y, c, scale = 1) {
  [...String(s)].forEach((ch, k) => {
    const g = G[ch] || G['?'];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') pix.rect(x + (k * 4 + i) * scale, y + j * scale, scale, scale, c);
  });
}

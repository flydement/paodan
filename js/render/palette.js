// Palette expansion + slot selection. Owner: render.
// Palette = 24 colors: idx 0..19 = for key k (0..4), shade s (0..3): [dark2, dark1, base, light1] at k*4+s;
// 20 ink (key0 darkened), 21 paper (key4 lightened), 22 mid (key1/key3 average), 23 accent (key3).
// Sprite pixel char -> index: '0'-'9' = 0..9, 'a'-'n' = 10..23, '.' = transparent.
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function expandPalette(key5) {
  const k = key5.map(hex); const out = [];
  for (const c of k) out.push(mix(c, [0, 0, 0], 0.5), mix(c, [0, 0, 0], 0.25), c, mix(c, [255, 255, 255], 0.25));
  out.push(mix(k[0], [0, 0, 0], 0.5), mix(k[4], [255, 255, 255], 0.5), mix(k[1], k[3], 0.5), k[3]);
  return out.map(toHex);
}
/** minute: minutes of day (0..1440). Rain after 16:30 => 'rainnight'. */
export function slotFor(minute, weatherIsRain) {
  if (minute >= 990 && weatherIsRain) return 'rainnight';
  if (minute < 600) return 'dawn';
  if (minute < 990) return 'noon';
  if (minute < 1110) return 'dusk';
  return 'night';
}
export const PALETTE_SIZE = 24;
export const CHARSET = '0123456789abcdefghijklmn';

// UI toolkit: immediate-mode widgets drawn on the 480x270 canvas through js/render/font.js. Owner: ui.
// Everything is fillRect + drawText only (no alpha, no rotate, integer coords). Hit regions are rebuilt every frame.
import { drawText, measureText, wrapText, LINE_H } from '../render/font.js';
import { t } from '../i18n/i18n.js';

export const W = 480;
export const H = 270;
export { LINE_H, measureText, wrapText };

// Semantic status colors. Palette-independent on purpose (green/yellow/red must stay readable in every time slot).
// shortcut: these 6 hexes sit outside the 24-color palette; upgrade by adding them to palettes.json if QA's pixel check flags UI.
export const SEM = {
  normal: { good: '#3fae5a', warn: '#e8b830', bad: '#d8433b' },
  cvd: { good: '#2f7fd8', warn: '#f29a2e', bad: '#f4f0e8' }, // blue / orange / white: safe for red-green deficiency
};

export const fmtMoney = (cents) => t('fmt.money', { v: (cents / 100).toFixed(2) });
export const fmtSigned = (n, digits = 0) => (n > 0 ? '+' : '') + (digits ? n.toFixed(digits) : String(n));
export const fmtClock = (m) => {
  const x = Math.max(0, Math.floor(m));
  return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Truncate to maxW logical px, ending in '..'. */
export function fit(text, maxW) {
  if (measureText(text) <= maxW) return text;
  let out = '';
  for (const ch of text) { if (measureText(out + ch + '..') > maxW) break; out += ch; }
  return out + '..';
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * The kit is created once and `begin()` is called each frame.
 * @param {{settings:()=>object, onClick:()=>void}} hooks
 */
export function createKit(hooks) {
  const k = {
    ctx: null, pal: null, hits: [], navFrom: 0,
    pointer: { x: -1, y: -1, down: false }, pressed: null, focusId: null, hotkeys: new Map(),
    layer: 0, now: 0,
  };
  const S = () => hooks.settings();

  k.begin = (ctx, pal) => {
    k.ctx = ctx; k.pal = pal; k.hits = []; k.navFrom = 0; k.hotkeys = new Map(); k.now = now();
    const p = pal;
    k.c = { bg: p[20], fill: p[2], fill2: p[6], line: p[22], text: p[21], dim: p[22], accent: p[23], hi: p[3], dark: p[0], btn: p[7], btnHi: p[11] };
  };
  k.sem = (kind) => (S().colorblind ? SEM.cvd : SEM.normal)[kind];
  k.motion = () => !S().reduceMotion;

  k.rect = (x, y, w, h, color) => { k.ctx.fillStyle = color; k.ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
  k.frame = (x, y, w, h, color) => { k.rect(x, y, w, 1, color); k.rect(x, y + h - 1, w, 1, color); k.rect(x, y, 1, h, color); k.rect(x + w - 1, y, 1, h, color); };

  /** Text at (x,y). opts: color, align 'l'|'c'|'r' (x is anchor), scale (integer), shadow */
  k.text = (str, x, y, o = {}) => {
    const s = String(str); const color = o.color || k.c.text; const sc = o.scale || 1;
    let w = measureText(s) * sc; let px = x;
    if (o.align === 'c') px = x - (w >> 1); else if (o.align === 'r') px = x - w;
    if (sc === 1) { if (o.shadow) drawText(k.ctx, s, px + 1, y + 1, { color: o.shadow }); drawText(k.ctx, s, px, y, { color }); return w; }
    k.ctx.save(); k.ctx.scale(sc, sc);
    if (o.shadow) drawText(k.ctx, s, Math.round((px + sc) / sc), Math.round((y + sc) / sc), { color: o.shadow });
    drawText(k.ctx, s, Math.round(px / sc), Math.round(y / sc), { color });
    k.ctx.restore(); return w;
  };
  /** Wrapped paragraph; returns height used. Uses the user's font scale when `fit` is set, shrinking until it fits maxH. */
  k.para = (str, x, y, w, o = {}) => {
    let sc = o.scalable ? (S().fontScale || 1) : 1; const maxH = o.maxH || 1e9;
    let lines;
    for (;;) { lines = wrapText(String(str), Math.floor(w / sc)); if (sc === 1 || lines.length * LINE_H * sc <= maxH) break; sc -= 1; }
    let cy = y;
    for (const ln of lines) {
      if (cy + LINE_H * sc > y + maxH + 0.5) break;
      k.text(ln, x, cy, { color: o.color, scale: sc }); cy += LINE_H * sc;
    }
    return cy - y;
  };

  k.panel = (x, y, w, h, o = {}) => {
    k.rect(x, y, w, h, o.fill || k.c.fill); k.frame(x, y, w, h, o.line || k.c.line);
    if (o.title) { k.rect(x + 1, y + 1, w - 2, 14, k.c.fill2); k.text(o.title, x + 5, y + 1, { color: k.c.accent }); }
  };
  /** Absorbs pointer input in a rectangle (modal backdrops, panels). Also restricts keyboard navigation to widgets drawn after it. */
  k.blocker = (x, y, w, h, nav = false) => { k.hits.push({ id: null, x, y, w, h, enabled: false }); if (nav) k.navFrom = k.hits.length; };

  /** Horizontal meter. frac 0..1; kind good|warn|bad|'accent'. Adds a hatch to 'bad' so it is not color-only. */
  k.bar = (x, y, w, h, frac, kind, label) => {
    const f = clamp(frac, 0, 1); const col = kind === 'accent' ? k.c.accent : k.sem(kind || 'good');
    k.rect(x, y, w, h, k.c.dark); k.frame(x, y, w, h, k.c.line);
    const fw = Math.round((w - 2) * f);
    if (fw > 0) k.rect(x + 1, y + 1, fw, h - 2, col);
    if (kind === 'bad' && fw > 0) for (let i = 0; i < fw; i += 4) k.rect(x + 1 + i, y + 1, 1, h - 2, k.c.dark);
    if (label) k.text(label, x + (w >> 1), y + ((h - 12) >> 1) - 1, { align: 'c', color: k.c.text, shadow: k.c.dark });
  };
  /** Deadline color: >50% good, >25% warn, else bad. */
  k.urgency = (frac) => (frac > 0.5 ? 'good' : frac > 0.25 ? 'warn' : 'bad');

  /**
   * Button. o: enabled(default true), kind 'normal'|'primary'|'danger'|'toggle', on (toggle state), hot (KeyboardEvent.code), small
   * onClick is called from pointer/keyboard handlers (never during draw).
   */
  k.btn = (id, label, x, y, w, h, onClick, o = {}) => {
    const enabled = o.enabled !== false;
    const hit = { id, x, y, w, h, enabled, onClick, nav: true };
    k.hits.push(hit);
    if (o.hot && enabled) k.hotkeys.set(o.hot, hit);
    const hover = enabled && k.pointer.x >= x && k.pointer.x < x + w && k.pointer.y >= y && k.pointer.y < y + h;
    const press = enabled && k.pressed === id;
    let fill = k.c.btn; let tc = k.c.text;
    if (o.kind === 'primary') { fill = k.c.accent; tc = k.c.bg; } else if (o.kind === 'danger') { fill = k.sem('bad'); tc = k.c.bg; }
    if (o.on) { fill = k.c.accent; tc = k.c.bg; }
    if (!enabled) { fill = k.c.fill2; tc = k.c.dim; }
    else if (press) { fill = k.c.dark; }
    
    k.rect(x, y, w, h, fill); k.frame(x, y, w, h, enabled ? k.c.text : k.c.line);
    const ty = y + ((h - 12) >> 1) - 1 + (press ? 1 : 0);
    if (o.align === 'l') k.text(fit(label, w - 8), x + 5, o.top ? y + 2 : ty, { color: tc }); else k.text(fit(label, w - 4), x + (w >> 1), ty, { align: 'c', color: tc });
    if (o.sub) k.text(o.sub, x + w - 3, y + h - 9, { align: 'r', color: tc });
    if (hover && !press) k.frame(x + 1, y + 1, w - 2, h - 2, k.c.accent);
    if (k.focusId === id && enabled) k.frame(x - 1, y - 1, w + 2, h + 2, k.c.accent);
    return hit;
  };

  // --- input ---
  const hitAt = (x, y) => { for (let i = k.hits.length - 1; i >= 0; i--) { const h = k.hits[i]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h; } return null; };
  // Touch: on small screens a 16px button is < 32 CSS px, so a touch that misses every button snaps to the nearest one whose
  // box, grown to `k.touchMin` logical px each way, contains the point (shortcut: nearest-centre, not per-layer aware).
  k.touchMin = 0;
  const touchHit = (x, y) => {
    const m = k.touchMin; let best = null; let bd = Infinity;
    for (const h of k.hits) {
      if (!h.nav || !h.enabled) continue;
      const px = Math.max(0, (m - h.w) / 2); const py = Math.max(0, (m - h.h) / 2);
      if (x < h.x - px || x >= h.x + h.w + px || y < h.y - py || y >= h.y + h.h + py) continue;
      const d = (x - h.x - h.w / 2) ** 2 + (y - h.y - h.h / 2) ** 2; if (d < bd) { bd = d; best = h; }
    }
    return best;
  };
  const hitAt0 = hitAt; const hitAt1 = (x, y) => { const h = hitAt0(x, y); return h && h.enabled && h.nav ? h : (k.touchMin ? touchHit(x, y) || h : h); };
  k.hitAt = hitAt1;
  k.onPointer = (x, y, kind) => {
    k.pointer.x = x; k.pointer.y = y;
    if (kind === 'down') { k.pointer.down = true; const h = hitAt1(x, y); k.pressed = h && h.enabled ? h.id : null; k.focusId = k.pressed || k.focusId; }
    else if (kind === 'up') {
      k.pointer.down = false; const h = hitAt1(x, y); const was = k.pressed; k.pressed = null;
      if (h && h.enabled && h.id === was && h.onClick) { hooks.onClick(); h.onClick(); return true; }
    } else if (kind === 'move' && !k.pointer.down) { /* hover is derived at draw time */ }
    return false;
  };
  const navList = () => k.hits.slice(k.navFrom).filter((h) => h.nav && h.enabled);
  k.onKey = (code) => {
    const hk = k.hotkeys.get(code);
    if (hk) { hooks.onClick(); hk.onClick(); return true; }
    const list = navList(); if (!list.length) return false;
    let i = list.findIndex((h) => h.id === k.focusId);
    const step = (d) => { i = i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length; k.focusId = list[i].id; };
    if (code === 'ArrowDown' || code === 'ArrowRight' || code === 'Tab') { step(1); return true; }
    if (code === 'ArrowUp' || code === 'ArrowLeft') { step(-1); return true; }
    if ((code === 'Enter' || code === 'Space') && i >= 0) { hooks.onClick(); list[i].onClick(); return true; }
    return false;
  };
  k.press = (id) => { const h = k.hits.find((x) => x.id === id && x.enabled); if (h && h.onClick) { h.onClick(); return true; } return false; };
  k.rectOf = (id) => k.hits.find((x) => x.id === id) || null;
  k.t = t;
  return k;
}

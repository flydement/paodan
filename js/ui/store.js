// Persistence for settings + save slots. Owner: ui. localStorage with an in-memory fallback (private mode / Node tests).
import { SAVE_KEY } from '../engine/save.js';

export const SETTINGS_KEY = 'paodan.settings.v1';
export const SLOT_COUNT = 3;
export const DEFAULT_SETTINGS = Object.freeze({
  lang: 'zh', fontScale: 1, colorblind: false, reduceMotion: false, volume: 0.6, muted: false, tutorialDone: false, gender: 'f',
});

const mem = new Map();
const backend = () => { try { if (typeof localStorage !== 'undefined') { localStorage.getItem('x'); return localStorage; } } catch { /* fall through */ } return null; };
const get = (k) => { const b = backend(); try { return b ? b.getItem(k) : (mem.get(k) ?? null); } catch { return mem.get(k) ?? null; } };
const set = (k, v) => { const b = backend(); try { if (b) b.setItem(k, v); else mem.set(k, v); } catch { mem.set(k, v); } };

export function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(get(SETTINGS_KEY) || '{}') }; } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s) { set(SETTINGS_KEY, JSON.stringify(s)); }

/** @returns {Array<null|{ts:number,day:number,moneyCents:number,save:object}>} */
export function loadSlots() {
  try {
    const o = JSON.parse(get(SAVE_KEY) || 'null');
    const slots = Array.isArray(o && o.slots) ? o.slots : [];
    return Array.from({ length: SLOT_COUNT }, (_, i) => (slots[i] && slots[i].save ? slots[i] : null));
  } catch { return Array(SLOT_COUNT).fill(null); }
}
const writeSlots = (slots) => set(SAVE_KEY, JSON.stringify({ v: 1, slots }));
export function writeSlot(i, game, ts) {
  const slots = loadSlots(); const save = game.save(); const st = game.getState();
  slots[i] = { ts, day: st.clock.day, shift: st.clock.shift, moneyCents: st.rider.moneyCents, save };
  writeSlots(slots); return slots[i];
}
export function deleteSlot(i) { const s = loadSlots(); s[i] = null; writeSlots(s); }
export function lastSlotIndex() {
  const s = loadSlots(); let best = -1;
  s.forEach((x, i) => { if (x && (best < 0 || x.ts > s[best].ts)) best = i; });
  return best;
}

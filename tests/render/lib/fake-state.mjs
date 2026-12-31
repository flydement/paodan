// Fake getState() snapshots (CONTRACT section 3 shape) for render development and screenshots.
import { readFileSync } from 'node:fs';
import { ROOT } from './png.mjs';
import { MAP_FILES } from '../../../js/data-manifest.js';
export const maps = MAP_FILES.maps.map((f) => JSON.parse(readFileSync(`${ROOT}/${f}`, 'utf8')));
export const palettes = JSON.parse(readFileSync(`${ROOT}/data/map/palettes.json`, 'utf8'));
const tryRead = (p, d) => { try { return JSON.parse(readFileSync(`${ROOT}/${p}`, 'utf8')); } catch { return d; } };
export const data = { buildings: tryRead('data/world/buildings.json', []), weather: tryRead('data/world/weather.json', []) };
export function fakeState(over = {}) {
  const base = {
    stateVersion: 1, seed: '1', phase: 'shift', paused: false, clock: { day: 1, shift: 'lunch', shiftTicks: 0, minute: 700, tickCount: 0 },
    rider: { name: 'R', gender: 'f', moneyCents: 1200, rating: 450, safety: 100, battery: 80, stamina: 90, vehicle: 'ebike', parked: null, location: { kind: 'world', node: 'n_laojie_gate' }, travel: null, equipment: [] },
    orders: { offers: [], active: [], history: [] }, weather: 'wx_sunny', event: null, flags: {}, regulars: {}, reviews: [], stats: {}, ending: null,
  };
  const s = JSON.parse(JSON.stringify(base)); for (const k of Object.keys(over)) s[k] = typeof over[k] === 'object' && over[k] && !Array.isArray(over[k]) && s[k] ? { ...s[k], ...over[k] } : over[k]; return s;
}

// Node: bake every district and write full-map PNGs (handover/shots/map_<district>_<slot>.png). Usage: node tests/render/map-sheet.mjs [slot]
import { readFileSync } from 'node:fs';
import { bakeDistrict } from '../../js/render/terrain.js';
import { writePix, loadPalettes, ROOT } from './lib/png.mjs';
import { MAP_FILES } from '../../js/data-manifest.js';
const slot = process.argv[2] || 'noon'; const pal = loadPalettes()[slot].colors;
for (const f of MAP_FILES.maps) { const m = JSON.parse(readFileSync(`${ROOT}/${f}`, 'utf8')); const b = bakeDistrict(m, { night: slot === 'night' || slot === 'rainnight' }); writePix(`${ROOT}/handover/shots/map_${m.district}_${slot}.png`, b.pix, pal, 2); }
console.log('ok', slot);

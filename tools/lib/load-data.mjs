// Node data loader. Owner: tools. Returns {bundle, byFile, maps, palettes, i18n}. Throws on unreadable/invalid JSON.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATA_FILES, BALANCE_FILE, MAP_FILES, LANGS } from '../../js/data-manifest.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rd = (root, p) => {
  try { return JSON.parse(readFileSync(join(root, p), 'utf8')); } catch (e) { throw new Error(`${p}: ${e.message}`); }
};
export function loadAllNode(root = ROOT) {
  const bundle = {}; const byFile = {};
  for (const [key, files] of Object.entries(DATA_FILES)) {
    bundle[key] = [];
    for (const f of files) { const arr = rd(root, f); byFile[f] = arr; if (Array.isArray(arr)) bundle[key].push(...arr); }
  }
  bundle.balance = rd(root, BALANCE_FILE);
  const palettes = rd(root, MAP_FILES.palettes);
  const maps = MAP_FILES.maps.map((f) => { try { return rd(root, f); } catch { return null; } }).filter(Boolean);
  const i18n = Object.fromEntries(LANGS.map((l) => [l, rd(root, `i18n/${l}.json`)]));
  return { bundle, byFile, maps, palettes, i18n };
}

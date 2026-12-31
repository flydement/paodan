// Browser data loader. Owner: ui. Builds the data bundle (CONTRACT 4.0) from DATA_FILES.
import { DATA_FILES, BALANCE_FILE, MAP_FILES, LANGS } from '../data-manifest.js';
import { setDict } from '../i18n/i18n.js';

const getJson = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
};
/** @returns {Promise<{data:object, maps:object[], palettes:object}>} */
export async function loadAll() {
  const data = {};
  for (const [key, files] of Object.entries(DATA_FILES)) data[key] = (await Promise.all(files.map(getJson))).flat();
  data.balance = await getJson(BALANCE_FILE);
  const [palettes, maps] = await Promise.all([getJson(MAP_FILES.palettes), Promise.all(MAP_FILES.maps.map(getJson))]);
  await Promise.all(LANGS.map(async (l) => setDict(l, await getJson(`i18n/${l}.json`))));
  return { data, maps, palettes };
}

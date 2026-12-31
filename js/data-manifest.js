// Frozen by architect. Single source of truth for data file locations and bundle keys.
// Used by the browser loader (js/ui/loader.js), the Node loader (tools/lib/load-data.mjs) and the validator.
// Each listed file is a JSON ARRAY of entries, except BALANCE_FILE (one object). Event files are concatenated into bundle.events.
export const DATA_FILES = Object.freeze({
  districts: ['data/world/districts.json'],
  buildings: ['data/world/buildings.json'],
  merchants: ['data/world/merchants.json'],
  dishes: ['data/world/dishes.json'],
  orderTemplates: ['data/world/order_templates.json'],
  regulars: ['data/world/regulars.json'],
  equipment: ['data/world/equipment.json'],
  endings: ['data/world/endings.json'],
  weather: ['data/world/weather.json'],
  events: [
    'data/events/delivery.json', 'data/events/merchant.json', 'data/events/system_a.json',
    'data/events/route.json', 'data/events/notes.json', 'data/events/system_b.json',
  ],
});
export const BALANCE_FILE = 'data/world/balance.json'; // bundle key: balance (object)
// Non-bundle data (owner: world+render). Loaded by renderer/world modules, not by the engine.
export const MAP_FILES = Object.freeze({
  palettes: 'data/map/palettes.json',
  maps: ['laojie', 'jinrong', 'cuihu', 'xincun', 'daxue'].map((d) => `data/map/${d}.json`),
});
export const LANGS = Object.freeze(['zh', 'en']);
export const DISTRICT_IDS = Object.freeze(['laojie', 'jinrong', 'cuihu', 'xincun', 'daxue']);
// Target content counts (validator warns when below; errors with --strict).
export const TARGETS = Object.freeze({
  districts: 5, buildings: 25, merchants: 30, dishes: 60, orderTemplates: 20,
  regulars: 12, equipment: 14, endings: 8, weather: 5, events: 120,
});
// Per event file: category value required inside, id prefix required, target count.
export const EVENT_FILES = Object.freeze({
  'data/events/delivery.json': { category: 'delivery', prefix: 'evt_a_', target: 35, owner: 'events-A' },
  'data/events/merchant.json': { category: 'merchant', prefix: 'evt_a_', target: 20, owner: 'events-A' },
  'data/events/system_a.json': { category: 'system', prefix: 'evt_a_', target: 10, owner: 'events-A' },
  'data/events/route.json': { category: 'route', prefix: 'evt_b_', target: 30, owner: 'events-B' },
  'data/events/notes.json': { category: 'note', prefix: 'evt_b_', target: 15, owner: 'events-B' },
  'data/events/system_b.json': { category: 'system', prefix: 'evt_b_', target: 10, owner: 'events-B' },
});

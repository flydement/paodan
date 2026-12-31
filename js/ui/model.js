// Read-only lookups and derived view-state over engine snapshots + data. Owner: ui. No game decisions here.
import { tr } from '../i18n/i18n.js';

export function createModel(data, maps = []) {
  const by = (arr) => new Map((arr || []).map((x) => [x.id, x]));
  const M = {
    merchants: by(data.merchants), buildings: by(data.buildings), dishes: by(data.dishes), events: by(data.events),
    equipment: by(data.equipment), endings: by(data.endings), weather: by(data.weather), regulars: by(data.regulars),
    districts: by(data.districts), nodes: new Map(), swaps: [],
  };
  for (const m of maps) for (const n of m.nodes || []) { M.nodes.set(n.id, { ...n, district: m.district }); if (n.kind === 'swapStation' && n.ref) M.swaps.push({ ...n, district: m.district }); }

  const nm = (o, id) => (o ? tr(o.name) : id);
  M.merchantName = (id) => nm(M.merchants.get(id), id);
  M.buildingName = (id) => nm(M.buildings.get(id), id);
  M.weatherName = (id) => nm(M.weather.get(id), id);
  M.dishName = (id) => nm(M.dishes.get(id), id);
  M.districtName = (id) => nm(M.districts.get(id), id);
  M.eventCard = (id) => M.events.get(id) || null;

  /** Where the rider stands now, as {kind:'merchant'|'building'|'swapStation', id} or null (travelling / on a plain node). */
  M.riderAt = (state, arrived) => {
    const r = state.rider;
    if (r.travel) return null;
    const loc = r.location;
    if (loc && loc.kind === 'building') return { kind: 'building', id: loc.id };
    const n = loc && M.nodes.get(loc.node);
    if (n && n.ref) return { kind: n.ref.startsWith('mch_') ? 'merchant' : n.ref.startsWith('swap_') ? 'swapStation' : 'building', id: n.ref };
    return arrived || null; // fall back to the last rider:arrived target the UI saw
  };
  /** Order stage for UI: 'toMerchant' | 'atMerchant' | 'carry' | 'atDrop' | 'travel' | 'done'. */
  M.stage = (o, state, arrived) => {
    if (!o || o.status === 'delivered' || o.status === 'late' || o.status === 'cancelled') return 'done';
    const at = M.riderAt(state, arrived);
    const carrying = o.status === 'carrying';
    if (state.rider.travel) return 'travel';
    if (!carrying) return at && at.kind === 'merchant' && at.id === o.merchantId ? 'atMerchant' : 'toMerchant';
    return at && at.kind === 'building' && at.id === o.dropBuildingId ? 'atDrop' : 'carry';
  };
  /** Nearest swap station node ref to the rider's current node (same district preferred). */
  M.nearestSwap = (state) => {
    const loc = state.rider.location; const here = loc && M.nodes.get(loc.node);
    if (!M.swaps.length) return null;
    if (!here) return M.swaps[0];
    return [...M.swaps].sort((a, b) => dist(here, a) - dist(here, b))[0];
  };
  const dist = (a, b) => (a.district === b.district ? 0 : 1000) + Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  /** Tile distance between merchant and drop, for the order card. null if unknown. */
  M.orderDistance = (o) => {
    const a = M.buildings.get(M.merchants.get(o.merchantId)?.building)?.mapPos; const b = M.buildings.get(o.dropBuildingId)?.mapPos;
    if (!a || !b) return null;
    return { tiles: Math.abs(a.x - b.x) + Math.abs(a.y - b.y), cross: o.merchantDistrict !== o.dropDistrict };
  };
  M.shiftLen = (state, name) => { const s = data.balance.shifts[name || state.clock.shift]; return s ? s : { startMin: 630, endMin: 810 }; };
  /** Ending object from state.ending (id string or object). */
  M.ending = (e) => (!e ? null : typeof e === 'string' ? M.endings.get(e) || { id: e } : M.endings.get(e.id) || e);
  return M;
}

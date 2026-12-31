// Navigation adapter. Owner: engine. Uses js/world/map.js (graph + shortest paths) when data.maps / data.world gives a working graph,
// else a fallback built from building.mapPos (manhattan tiles). Everything returns GAME MINUTES.
// shortcut: fallback model ignores one-way/alley edges; upgrade: remove once world map data (data/map/*) is complete.
import { createWorld } from '../world/map.js';

const ALLEY_TYPES = new Set(['qilou', 'village']); // fallback: vehicles cannot reach these drop points
const cache = new WeakMap();

export function makeNav(data, T) {
  if (cache.has(data)) return cache.get(data);
  const nav = build(data, T);
  cache.set(data, nav);
  return nav;
}

function build(data, T) {
  const bById = new Map(data.buildings.map((b) => [b.id, b]));
  const mById = new Map(data.merchants.map((m) => [m.id, m]));
  const speed = T.speed;
  let world = data.world || (data.maps && data.maps.length ? createWorld(data.maps) : null);
  // A world is "working" only if it can route between two ref nodes.
  let working = false;
  const refs = [...data.buildings.map((b) => b.id), ...data.merchants.map((m) => m.id)];
  if (world && world.nodeOf) {
    const ns = refs.map((r) => world.nodeOf(r)).filter(Boolean);
    for (let i = 0; i + 1 < ns.length && !working; i++) for (const m of ['walk', 'bike', 'ebike']) if (world.route(ns[i], ns[i + 1], m)) working = true;
  }
  if (!working) world = null;

  const buildingOfRef = (ref) => (ref.startsWith('mch_') ? (mById.get(ref) || {}).building : ref.startsWith('bld_') ? ref : null);
  const districtOfRef = (ref) => {
    if (ref.startsWith('swap_')) return ref.split('_')[1];
    const b = bById.get(buildingOfRef(ref)); return b ? b.district : null;
  };
  const posOf = (ref) => {
    const b = bById.get(buildingOfRef(ref));
    if (b) return b.mapPos || { x: 0, y: 0 };
    if (ref.startsWith('swap_')) { // fallback station: centre of its district
      const d = ref.split('_')[1]; const bs = data.buildings.filter((x) => x.district === d);
      if (!bs.length) return { x: 0, y: 0 };
      return { x: bs.reduce((s, x) => s + x.mapPos.x, 0) / bs.length, y: bs.reduce((s, x) => s + x.mapPos.y, 0) / bs.length };
    }
    return { x: 0, y: 0 };
  };
  const fbNodeRef = (n) => (n && n.startsWith('ref:') ? n.slice(4) : null);
  const toNode = (ref) => (world ? world.nodeOf(ref) : null) || `ref:${ref}`;
  const nodeRef = (node) => fbNodeRef(node);

  function tiles(a, b, mode) { // -> tiles or null (unreachable)
    if (a === b) return 0;
    if (world && !a.startsWith('ref:') && !b.startsWith('ref:')) { const r = world.route(a, b, mode); return r ? r.len : null; }
    const ra = fbNodeRef(a); const rb = fbNodeRef(b);
    if (!ra || !rb) return null;
    if (mode !== 'walk') { // vehicles cannot enter alley buildings
      const ba = bById.get(buildingOfRef(ra)); const bb = bById.get(buildingOfRef(rb));
      if ((ba && ALLEY_TYPES.has(ba.type) && !ra.startsWith('mch_')) || (bb && ALLEY_TYPES.has(bb.type) && !rb.startsWith('mch_'))) return null;
    }
    const pa = posOf(ra); const pb = posOf(rb);
    let d = Math.abs(pa.x - pb.x) + Math.abs(pa.y - pb.y);
    if (districtOfRef(ra) !== districtOfRef(rb)) d += T.fallbackNav.crossDistrictTiles;
    return d;
  }
  const minutes = (a, b, mode) => { const t = tiles(a, b, mode); return t === null ? null : Math.max(t === 0 ? 0 : T.fallbackNav.minLegMin, t / speed[mode]); };

  // park spots: world nodes flagged parkSpot, else fallback = every non-alley building / merchant ref
  let parkSpots = [];
  if (world) for (const d of ['laojie', 'jinrong', 'cuihu', 'xincun', 'daxue']) { const m = world.getMap(d); if (m) for (const n of m.nodes) if (n.parkSpot) parkSpots.push(n.id); }
  else parkSpots = data.buildings.filter((b) => !ALLEY_TYPES.has(b.type)).map((b) => `ref:${b.id}`);

  const swapRefs = [];
  if (world) for (const d of ['laojie', 'jinrong', 'cuihu', 'xincun', 'daxue']) { const m = world.getMap(d); if (m) for (const n of m.nodes) if (n.kind === 'swapStation') swapRefs.push(n.ref || n.id); }
  if (!swapRefs.length) for (const d of new Set(data.buildings.map((b) => b.district))) swapRefs.push(`swap_${d}_01`);

  /**
   * Plan a trip. Returns null if impossible, else
   * {min, rideMin, walkMin, transferMin, endVehicle, parked:{vehicle,node}|null, route:[nodes], legs}
   * Handles park-and-walk and walk-back-to-vehicle automatically (no mode deadlock: walking always possible if any walk route exists).
   */
  function plan(from, to, rider, T2) {
    const veh = rider.vehicle; const parked = rider.parked;
    const parkMin = T2.modeSwitch.parkSec / T2.time.secPerGameMin; const retMin = T2.modeSwitch.retrieveSec / T2.time.secPerGameMin;
    const opts = [];
    const mk = (legs, endVehicle, endParked, transfer) => {
      const o = { rideMin: 0, walkMin: 0, route: [from], legs, endVehicle, parked: endParked, transferMin: transfer };
      for (const l of legs) { const m = l.mode === 'walk' ? (o.walkMin += l.min) : (o.rideMin += l.min); o.route.push(l.to); }
      o.min = o.rideMin + o.walkMin + transfer; return o;
    };
    const leg = (a, b, mode) => { const m = minutes(a, b, mode); return m === null ? null : { from: a, to: b, mode, min: m }; };
    if (veh !== 'walk') {
      const d = leg(from, to, veh); if (d) opts.push(mk([d], veh, parked, 0));
      for (const p of parkSpots) {                                  // ride to p, park, walk
        const a = leg(from, p, veh); if (!a) continue; const w = leg(p, to, 'walk'); if (!w) continue;
        opts.push(mk([a, w], 'walk', { vehicle: veh, node: p }, parkMin));
      }
      const wd = leg(from, to, 'walk');                              // abandon-free: park right here and walk
      if (wd) opts.push(mk([wd], 'walk', { vehicle: veh, node: from }, parkMin));
    } else {
      const wd = leg(from, to, 'walk'); if (wd) opts.push(mk([wd], 'walk', parked, 0));
      if (parked) {                                                  // walk back to vehicle, retrieve, ride
        const w = leg(from, parked.node, 'walk'); const r = leg(parked.node, to, parked.vehicle);
        if (w && r) opts.push(mk([w, r], parked.vehicle, null, retMin));
        else if (w && !r) { // ride to a park spot near target, walk the rest
          for (const p of parkSpots) { const r2 = leg(parked.node, p, parked.vehicle); const w2 = leg(p, to, 'walk'); if (r2 && w2) opts.push(mk([w, r2, w2], 'walk', { vehicle: parked.vehicle, node: p }, retMin + parkMin)); }
        }
      }
    }
    if (!opts.length) return null;
    let best = opts[0]; for (const o of opts) if (o.min < best.min) best = o;
    return best;
  }
  return { world, working, toNode, nodeRef, tiles, minutes, plan, parkSpots, swapRefs, bById, mById, posOf, districtOfRef, buildingOfRef,
    startNode: toNode(data.merchants.find((m) => m.district === (T.firstDay.districts[0])) ? data.merchants.find((m) => m.district === T.firstDay.districts[0]).id : refs[0]) };
}

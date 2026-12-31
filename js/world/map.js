// World graph: nodes + edges + precomputed all-pairs shortest paths per mode (Floyd-Warshall). Owner: world. Pure (no DOM).
// Map file schema: CONTRACT 4.11 (+ extra top-level fields lots/shops/portals/rules used by render and cross-district links).
// Modes: 'ebike' | 'bike' | 'walk'. `oneway` restricts ebike/bike only: pedestrians may walk both ways.
// Cross-district links come from each map's `portals` ({node,to,toNode,len,modes}) and are added to the single global graph.
export const MODES = ['ebike', 'bike', 'walk'];
export const PLAN_COST = { ebike: 1, bike: 1.6, walk: 3 }; // relative time per tile, used only to choose between plans
const INF = 1e9;

export function createWorld(maps) {
  const byDistrict = new Map(maps.map((m) => [m.district, m]));
  const ids = []; const idx = new Map(); const info = new Map(); const refs = new Map();
  for (const m of maps) for (const n of m.nodes) { idx.set(n.id, ids.length); ids.push(n.id); info.set(n.id, { ...n, district: m.district }); if (n.ref) refs.set(n.ref, n.id); }
  const N = ids.length;
  const links = []; // {a,b,len,modes,oneway}
  for (const m of maps) {
    for (const e of m.edges) links.push(e);
    for (const p of m.portals || []) if (idx.has(p.toNode) && p.node < p.toNode) links.push({ a: p.node, b: p.toNode, len: p.len, modes: p.modes, oneway: false, tags: ['portal'] });
  }
  const dist = {}; const next = {};
  for (const mode of MODES) {
    const d = new Float64Array(N * N).fill(INF); const nx = new Int32Array(N * N).fill(-1);
    for (let i = 0; i < N; i++) { d[i * N + i] = 0; nx[i * N + i] = i; }
    for (const e of links) {
      if (!e.modes.includes(mode)) continue;
      const a = idx.get(e.a), b = idx.get(e.b); if (a === undefined || b === undefined) continue;
      if (e.len < d[a * N + b]) { d[a * N + b] = e.len; nx[a * N + b] = b; }
      if ((!e.oneway || mode === 'walk') && e.len < d[b * N + a]) { d[b * N + a] = e.len; nx[b * N + a] = a; }
    }
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const dik = d[i * N + k]; if (dik >= INF) continue;
      for (let j = 0; j < N; j++) { const v = dik + d[k * N + j]; if (v < d[i * N + j]) { d[i * N + j] = v; nx[i * N + j] = nx[i * N + k]; } }
    }
    dist[mode] = d; next[mode] = nx;
  }
  const parkSpots = ids.filter((id) => info.get(id).parkSpot);
  const route = (from, to, mode) => {
    const a = idx.get(from), b = idx.get(to); if (a === undefined || b === undefined || !dist[mode]) return null;
    if (dist[mode][a * N + b] >= INF) return null;
    const nodes = [from]; let cur = a; while (cur !== b) { cur = next[mode][cur * N + b]; nodes.push(ids[cur]); }
    return { nodes, len: dist[mode][a * N + b] };
  };
  const distOf = (from, to, mode) => { const a = idx.get(from), b = idx.get(to); return a === undefined || b === undefined ? INF : dist[mode][a * N + b]; };
  return {
    getMap: (district) => byDistrict.get(district),
    nodeOf: (refId) => refs.get(refId) || null,
    nodeInfo: (id) => info.get(id) || null,
    nodeIds: () => ids.slice(),
    route,
    reachable(from, to, mode) { return distOf(from, to, mode) < INF; },
    /**
     * Travel plan with park-and-walk. `vehicle` ebike|bike|walk. Returns {legs:[{mode,nodes,len}],parkAt:nodeId|null,cost}|null.
     * Direct vehicle route if the destination is vehicle-reachable, else vehicle to the best parkSpot then walk (CONTRACT 4.11).
     */
    plan(from, to, vehicle) {
      if (vehicle === 'walk') { const r = route(from, to, 'walk'); return r ? { legs: [{ mode: 'walk', ...r }], parkAt: null, cost: r.len * PLAN_COST.walk } : null; }
      const direct = route(from, to, vehicle);
      if (direct) return { legs: [{ mode: vehicle, ...direct }], parkAt: null, cost: direct.len * PLAN_COST[vehicle] };
      let best = null;
      for (const p of parkSpots) {
        const c = distOf(from, p, vehicle) * PLAN_COST[vehicle] + distOf(p, to, 'walk') * PLAN_COST.walk;
        if (c < INF && (!best || c < best.c)) best = { p, c };
      }
      if (!best) { const r = route(from, to, 'walk'); return r ? { legs: [{ mode: 'walk', ...r }], parkAt: null, cost: r.len * PLAN_COST.walk, forcedWalk: true } : null; }
      const l1 = route(from, best.p, vehicle), l2 = route(best.p, to, 'walk');
      return { legs: [{ mode: vehicle, ...l1 }, { mode: 'walk', ...l2 }].filter((l) => l.nodes.length > 1 || l === null), parkAt: best.p, cost: best.c };
    },
    /** Walk back to a parked vehicle (always possible: walk graph is strongly connected). */
    walkBack(from, parkNode) { return route(from, parkNode, 'walk'); },
  };
}

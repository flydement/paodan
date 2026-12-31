// World graph: nodes + edges + precomputed all-pairs shortest paths per mode. Owner: world. Pure (no DOM): runs in Node.
// Map file schema: CONTRACT 4.11. Navigation uses the graph only; tiles are visual and linked via node ids.
// Modes: 'ebike' | 'bike' | 'walk'. Edge {a,b,len(tiles),modes[],oneway,tags[]}. Node {id,x,y,kind,ref?,parkSpot?}.
/**
 * @param {object[]} maps parsed data/map/<district>.json
 * @returns {{
 *   getMap(district:string):object|undefined,
 *   nodeOf(refId:string):string|null,                       // building/merchant/swapStation id -> node id
 *   route(from:string,to:string,mode:string):{nodes:string[],len:number}|null, // precomputed; null if unreachable
 *   reachable(from:string,to:string,mode:string):boolean
 * }}
 */
export function createWorld(maps) {
  const byDistrict = new Map(maps.map((m) => [m.district, m]));
  return {
    getMap: (district) => byDistrict.get(district),
    nodeOf(_refId) { return null; /* TODO(world) */ },
    route(_from, _to, _mode) { return null; /* TODO(world): Floyd-Warshall per mode at load (<=250 nodes) */ },
    reachable(from, to, mode) { return this.route(from, to, mode) !== null; },
  };
}

// Map generator (Node). Owner: world. `node js/world/mapgen.mjs` rewrites data/map/<district>.json deterministically.
// Each district: 4x3 junction lattice (40x25 tiles), 5 building doors, 6 shops, 1 swap station, 2 bike racks, portals to neighbours.
// Terrain rules per district are encoded in `rules` below and mirrored by tests/world/world.test.mjs.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const W = 40, H = 25;
const XS = [3, 14, 25, 36], YS = [3, 12, 21];
const ALL = ['ebike', 'bike', 'walk'], BW = ['bike', 'walk'], WK = ['walk'];
const pad = (n) => String(n).padStart(2, '0');

// kind of road/spur -> allowed modes, per district. oneway applies to non-walk modes only (pedestrians ignore it).
const rules = {
  laojie: { ring: ALL, inner: BW, spur: BW, base: '.', oneRing: true, lotTypes: ['qilou', 'qilou', 'qilou', 'qilou', 'market'] },
  jinrong: { ring: ALL, inner: ALL, spur: WK, base: 'p', oneRing: false, lotTypes: ['office', 'office', 'office', 'mall', 'office'] },
  cuihu: { ring: ALL, inner: BW, spur: BW, base: 'g', oneRing: false, lotTypes: ['residence', 'residence', 'residence', 'residence', 'residence'] },
  xincun: { ring: ALL, inner: WK, spur: WK, base: '.', oneRing: false, lotTypes: ['village', 'village', 'village', 'village', 'village'] },
  daxue: { ring: WK, inner: WK, spur: WK, base: 'g', oneRing: false, lotTypes: ['campus', 'campus', 'campus', 'market', 'market'] },
};
// neighbours: side of the map, link length (tiles)
const links = [
  ['laojie', 'E', 'jinrong', 'W', 14], ['laojie', 'W', 'xincun', 'E', 10], ['laojie', 'S', 'cuihu', 'N', 16],
  ['jinrong', 'S', 'cuihu', 'E', 12], ['cuihu', 'S', 'daxue', 'N', 14], ['xincun', 'S', 'daxue', 'W', 12],
];
const sidePos = { N: [XS[1], 0], E: [W - 1, YS[1]], S: [XS[1], H - 1], W: [0, YS[1]] };
const sideJunction = { N: [1, 0], E: [3, 1], S: [1, 2], W: [0, 1] }; // [col,row] of the ring junction each gate attaches to

function build(d) {
  const R = rules[d]; const nodes = []; const edges = []; const byId = new Map();
  const nid = (s) => `n_${d}_${s}`;
  const addNode = (n) => { nodes.push(n); byId.set(n.id, n); return n; };
  const isRing = (kind) => kind === 'ring';
  const edge = (a, b, kind, extra = {}) => {
    const A = byId.get(a), B = byId.get(b);
    const len = Math.abs(A.x - B.x) + Math.abs(A.y - B.y);
    edges.push({ a, b, len, modes: [...(kind === 'spur' ? R.spur : isRing(kind) || kind === 'gate' ? (kind === 'gate' && d === 'daxue' ? WK : R.ring) : R.inner)], oneway: !!extra.oneway, tags: extra.tags || [] });
  };
  // junctions
  const J = (c, r) => (c === 0 && r === 0 ? nid('gate') : nid(`j${r}${c}`));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const ring = r !== 1 || c === 0 || c === 3; // ring: border junctions
    addNode({ id: J(c, r), x: XS[c], y: YS[r], kind: 'junction', ...(ring && R.ring.includes('ebike') ? { parkSpot: true } : {}) });
  }
  if (!R.ring.includes('ebike')) byId.get(J(0, 0)).parkSpot = true; // daxue: park at the gate
  // inserts on horizontal road segments: key `${r}:${c}` -> [{x,node}]
  const ins = new Map(); const addIns = (r, c, x, node) => { const k = `${r}:${c}`; if (!ins.has(k)) ins.set(k, []); ins.get(k).push({ x, node }); };
  const lots = [], shops = []; const doorLinks = [];
  const cells = []; for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 3; cx++) cells.push([cx, cy]);
  cells.forEach(([cx, cy], i) => {
    // doors/shops face SOUTH onto the cell's bottom road (row cy+1); lot = 7x4 tiles above it, door tile 2 above the road
    const xm = Math.floor((XS[cx] + XS[cx + 1]) / 2), yb = YS[cy + 1];
    const id = i < 5 ? nid(`b${pad(i + 1)}`) : nid('swap');
    const node = addNode({ id, x: xm, y: yb - 2, kind: i < 5 ? 'building' : 'swapStation', ref: i < 5 ? `bld_${d}_${pad(i + 1)}` : `swap_${d}_01` });
    const sid = nid(`s${pad(i + 1)}`); const s = addNode({ id: sid, x: xm, y: yb, kind: 'junction' });
    addIns(cy + 1, cx, xm, s); doorLinks.push([sid, id]);
    if (i < 5) lots.push({ ref: node.ref, type: R.lotTypes[i], x: xm - 3, y: yb - 6, w: 7, h: 4, door: [xm, yb - 2] });
    else lots.push({ ref: node.ref, type: 'swap', x: xm - 1, y: yb - 4, w: 3, h: 2, door: [xm, yb - 2] });
    const sx = XS[cx] + 3; const m = addNode({ id: nid(`m${pad(i + 1)}`), x: sx, y: yb, kind: 'merchant', ref: `mch_${d}_${pad(i + 1)}` });
    addIns(cy + 1, cx, sx, m); shops.push({ ref: m.ref, x: sx - 1, y: yb - 2, w: 3, h: 2 });
  });
  // bike racks (shared bikes) on top & bottom roads, middle segment
  const racks = [[0, 1, XS[1] + 3], [0, 2, XS[2] + 3]];
  racks.forEach(([r, c, x], i) => { if (d === 'daxue' && false) return; const n = addNode({ id: nid(`bike${i + 1}`), x, y: YS[r], kind: 'parkSpot', parkSpot: true, bikeRack: true }); addIns(r, c, x, n); });
  // horizontal roads
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const list = [{ x: XS[c], node: byId.get(J(c, r)) }, ...(ins.get(`${r}:${c}`) || []), { x: XS[c + 1], node: byId.get(J(c + 1, r)) }].sort((p, q) => p.x - q.x);
    const kind = r === 1 ? 'inner' : 'ring';
    const dir = R.oneRing && kind === 'ring' ? (r === 0 ? 1 : -1) : 0;
    for (let k = 0; k < list.length - 1; k++) {
      const a = list[k].node.id, b = list[k + 1].node.id;
      if (dir === -1) edge(b, a, kind, { oneway: true, tags: ['oneway'] }); else edge(a, b, kind, { oneway: dir === 1, tags: dir ? ['oneway'] : (kind === 'inner' ? ['alley'] : []) });
    }
  }
  // vertical roads
  for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++) {
    const kind = c === 0 || c === 3 ? 'ring' : 'inner';
    const a = J(c, r), b = J(c, r + 1); const dir = R.oneRing && kind === 'ring' ? (c === 3 ? 1 : -1) : 0; // right col N->S, left col S->N
    if (dir === -1) edge(b, a, kind, { oneway: true, tags: ['oneway'] }); else edge(a, b, kind, { oneway: dir === 1, tags: dir ? ['oneway'] : (kind === 'inner' ? ['alley'] : []) });
  }
  doorLinks.forEach(([s, door]) => edge(s, door, 'spur', { tags: ['spur'] }));
  // gates + portals
  const portals = [];
  for (const [a, sa, b, sb, len] of links) {
    for (const [dd, side, other, otherSide] of [[a, sa, b, sb], [b, sb, a, sa]]) {
      if (dd !== d) continue;
      const [gx, gy] = sidePos[side]; const gid = nid(`gate_${other}`);
      addNode({ id: gid, x: gx, y: gy, kind: 'junction', parkSpot: true, gate: other });
      const [jc, jr] = sideJunction[side]; edge(gid, J(jc, jr), 'gate', { tags: ['gate'] });
      portals.push({ node: gid, to: other, toNode: `n_${other}_gate_${d}`, len, modes: ALL.slice() });
    }
  }
  // visual tiles
  const t = Array.from({ length: H }, () => Array(W).fill(R.base));
  const set = (x, y, ch, force) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const cur = t[y][x]; if (force || cur === R.base || cur === 'a' || cur === 'g' || cur === 'p' || cur === '.') t[y][x] = ch; };
  for (const e of edges) {
    const A = byId.get(e.a), B = byId.get(e.b); const ch = e.tags.includes('spur') ? 'a' : (e.modes.includes('ebike') ? '=' : (d === 'daxue' ? 'p' : 'a'));
    for (let x = Math.min(A.x, B.x); x <= Math.max(A.x, B.x); x++) for (let y = Math.min(A.y, B.y); y <= Math.max(A.y, B.y); y++) { if (ch === '=' || t[y][x] !== '=') t[y][x] = ch; }
  }
  for (const l of lots) for (let y = l.y; y < l.y + l.h; y++) for (let x = l.x; x < l.x + l.w; x++) set(x, y, l.type === 'swap' ? 's' : 'b', true);
  for (const s of shops) for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) set(x, y, 'b', true);
  if (d === 'cuihu') for (let y = 15; y <= 18; y++) for (let x = 33; x <= 35; x++) if (t[y][x] === 'g') t[y][x] = '~'; // pond beside swap cell
  return {
    district: d, tileSize: 16, width: W, height: H, modes: ALL.slice(),
    legend: { '.': 'ground', '=': 'road', a: 'alley', p: 'plaza', g: 'grass', '~': 'water', b: 'building', s: 'swapStation' },
    tiles: t.map((r) => r.join('')), nodes, edges, lots, shops, portals,
    rules: { ringOneway: R.oneRing, ringModes: R.ring, innerModes: R.inner, spurModes: R.spur },
  };
}

export function buildAll() { return Object.keys(rules).map(build); }
if (process.argv[1] && process.argv[1].endsWith('mapgen.mjs')) {
  for (const m of buildAll()) { writeFileSync(join(ROOT, 'data/map', `${m.district}.json`), JSON.stringify(m, null, 1) + '\n'); console.log(m.district, m.nodes.length, 'nodes', m.edges.length, 'edges'); }
}

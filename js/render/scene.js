// Scene composer: engine snapshot -> 480x270 index-colour Pix. Owner: render. Pure (Node-safe); reads state only, never mutates it.
import { Pix, T, hash, rng } from './pix.js';
import { bakeDistrict, TS } from './terrain.js';
import { renderSection, newSectionAnim } from './section.js';
import { slotFor } from './palette.js';
import * as SP from './sprites.js';
import { createWorld } from '../world/map.js';

export const VW = 480, VH = 270;
const DIRS = { down: 0, left: 1, right: 2, up: 3 };
const spr = (id, f) => { try { return SP.spritePix ? SP.spritePix(id, f) : null; } catch { return null; } };

export function createScene(assets) {
  const maps = assets.maps; const world = createWorld(maps); const baked = new Map(); const anim = newSectionAnim();
  const data = assets.data || {}; const bld = new Map((data.buildings || []).map((b) => [b.id, b]));
  const wx = new Map((data.weather || []).map((w) => [w.id, w]));
  const mapOf = (d) => maps.find((m) => m.district === d);
  const bake = (d, night) => { const k = `${d}:${night ? 1 : 0}`; if (!baked.has(k)) baked.set(k, bakeDistrict(mapOf(d), { night })); return baked.get(k); };
  const px = (id) => { const n = world.nodeInfo(id); return n ? { x: n.x * TS + 8, y: n.y * TS + 8, d: n.district } : null; };

  function riderPose(state) {
    const loc = state.rider.location; const tr = state.rider.travel;
    if (tr && tr.route && tr.route.length > 1) {
      const pts = tr.route.map((id) => ({ id, ...px(id) })); let tot = 0; const segs = [];
      for (let i = 0; i < pts.length - 1; i++) { const same = pts[i].d === pts[i + 1].d; const len = same ? Math.abs(pts[i].x - pts[i + 1].x) + Math.abs(pts[i].y - pts[i + 1].y) : 1; segs.push(len); tot += len; }
      let at = Math.max(0, Math.min(1, tr.progress || 0)) * tot; let i = 0; while (i < segs.length - 1 && at > segs[i]) { at -= segs[i]; i++; }
      const a = pts[i], b = pts[i + 1]; const t = segs[i] ? Math.min(1, at / segs[i]) : 0;
      if (a.d !== b.d) { const q = t < 0.5 ? a : b; return { x: q.x, y: q.y, d: q.d, dir: 0, moving: true, route: pts }; }
      const dx = b.x - a.x, dy = b.y - a.y; const dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? DIRS.left : DIRS.right) : (dy < 0 ? DIRS.up : DIRS.down);
      return { x: Math.round(a.x + dx * t), y: Math.round(a.y + dy * t), d: a.d, dir, moving: true, route: pts, seg: i };
    }
    const p = px(loc.node) || px('n_laojie_gate'); return { ...p, dir: 0, moving: false, route: null };
  }
  const pal = (state) => { const wthr = wx.get(state.weather); const rain = wthr ? !!wthr.rain : /rain|storm|typhoon/.test(state.weather || ''); return { slot: slotFor(state.clock.minute, rain), rain }; };

  function drawWorld(f, state, nowMs, slot, rain) {
    const pose = riderPose(state); const night = slot === 'night' || slot === 'rainnight' || slot === 'dusk';
    const m = mapOf(pose.d), B = bake(pose.d, night); const mw = m.width * TS, mh = m.height * TS;
    const cx = Math.max(0, Math.min(mw - VW, pose.x - (VW >> 1))), cy = Math.max(0, Math.min(mh - VH, pose.y - (VH >> 1) - 10));
    for (let y = 0; y < VH; y++) { const sy = y + cy; f.d.set(B.pix.d.subarray(sy * B.pix.w + cx, sy * B.pix.w + cx + VW), y * VW); }
    const t8 = Math.floor(nowMs / 125); const S = (x, y) => [x - cx, y - cy];
    // blinking shop signs
    for (const s of B.signs) { if ((hash(s.ref) + (t8 >> 2)) % 5 === 0) { const [x, y] = S(s.x + 2, s.y + 1); f.rect(x, y, s.w - 4, 2, night ? 21 : 14); } }
    // lamps glow at night
    if (night) for (const l of B.lamps) { const [x, y] = S(l.x, l.y); f.rect(x - 1, y, 3, 1, 15); if (rain) f.set(x, y + 1, 19); }
    // steam from shops (3-frame puffs)
    for (const s of B.signs) { const [x, y] = S(s.x + 36, s.y - 2); const k = (t8 + hash(s.ref)) % 6; f.set(x + (k % 2), y - k, 21); f.set(x + 1 - (k % 2), y - k - 3, 19); f.set(x, y - k - 6, 21); }
    // node markers: swap stations (battery blink), bike racks, park spots
    for (const n of m.nodes) {
      const [x, y] = S(n.x * TS + 8, n.y * TS + 8); if (x < -16 || y < -16 || x > VW + 16 || y > VH + 16) continue;
      if (n.kind === 'swapStation') { f.rect(x - 5, y - 2, 10, 6, 1); f.rect(x - 4, y - 1, 8, 4, (t8 % 4 < 2) ? 15 : 14); f.set(x + 5, y, 1); }
      if (n.bikeRack) { f.rect(x - 6, y - 1, 12, 5, 1); f.disc(x - 3, y + 2, 2, 14); f.disc(x + 3, y + 2, 2, 14); f.hline(x - 3, y - 1, 7, 14); }
      else if (n.parkSpot && n.kind === 'junction' && !n.gate) { f.rect(x - 2, y - 2, 5, 5, 20); f.set(x, y, 21); }
    }
    // traffic along ring roads (ebike districts), 8fps stepping
    if (pose.d !== 'daxue' && pose.d !== 'xincun') {
      const ring = [[3, 3], [36, 3], [36, 21], [3, 21]]; const per = 33 + 18 + 33 + 18; const nCars = rain ? 3 : 5;
      for (let c = 0; c < nCars; c++) {
        let s = ((t8 * (1 + (c % 2) * 0.5) * 1.2 + c * per / nCars) % per + per) % per; // tile-ish steps
        let tx, ty; if (s < 33) { tx = 3 + s; ty = 3; } else if (s < 51) { tx = 36; ty = 3 + (s - 33); } else if (s < 84) { tx = 36 - (s - 51); ty = 21; } else { tx = 3; ty = 21 - (s - 84); }
        const [x, y] = S(tx * TS + 8, ty * TS + 8); const hor = (s < 33) || (s >= 51 && s < 84); const col = [14, 6, 18, 10, 23][c % 5];
        if (hor) { f.rect(x - 6, y - 3, 12, 6, 1); f.rect(x - 5, y - 2, 10, 4, col); f.rect(x - 2, y - 2, 4, 2, 19); } else { f.rect(x - 3, y - 6, 6, 12, 1); f.rect(x - 2, y - 5, 4, 10, col); f.rect(x - 2, y - 2, 4, 3, 19); }
      }
    }
    // active order markers
    const mark = (nodeId, c, bob) => { const p = px(nodeId); if (!p || p.d !== pose.d) return; const [x, y] = S(p.x, p.y); const o = bob ? ((t8 % 4 < 2) ? 0 : 1) : 0; f.tri(x - 4, y - 28 + o, x + 4, y - 28 + o, x, y - 21 + o, c); f.frame(x - 5, y - 35 + o, 10, 8, 1); f.rect(x - 4, y - 34 + o, 8, 6, c); };
    for (const o of state.orders.active || []) { if (o.status === 'carrying') mark(world.nodeOf(o.dropBuildingId), 23, true); else mark(world.nodeOf(o.merchantId), 14, true); }
    for (const o of state.orders.offers || []) mark(world.nodeOf(o.merchantId), 21, false);
    // route line (dashed)
    if (pose.route) { let k = 0; for (let i = 0; i < pose.route.length - 1; i++) { const a = pose.route[i], b = pose.route[i + 1]; if (a.d !== pose.d || b.d !== pose.d) continue; const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)); for (let s = 0; s <= n; s++, k++) if (((k + t8) & 7) < 4) { const [x, y] = S(Math.round(a.x + (b.x - a.x) * s / n), Math.round(a.y + (b.y - a.y) * s / n)); f.set(x, y, 23); f.set(x + 1, y, 23); } } }
    // parked vehicle
    const pk = state.rider.parked; if (pk && pk.node) { const p = px(pk.node); if (p && p.d === pose.d) { const s = spr(`spr_token_${pk.vehicle}`, 0); const [x, y] = S(p.x, p.y); if (s) f.blit(s, x - 8, y - 12); else f.rect(x - 4, y - 6, 8, 5, 14); } }
    // rider
    const veh = state.rider.vehicle || 'walk'; const [rx, ry] = S(pose.x, pose.y); const sp = spr(`spr_token_${veh}`, pose.dir * 2 + (pose.moving ? t8 % 2 : 0));
    if (sp) f.blit(sp, rx - (sp.w >> 1), ry - sp.h + 4); else { f.rect(rx - 4, ry - 12, 8, 12, 14); f.rect(rx - 3, ry - 16, 6, 4, 9); }
    return pose;
  }

  function overlays(f, state, nowMs, slot, rain) {
    const t8 = Math.floor(nowMs / 125);
    if (rain) { const r = rng(7); const heavy = /heavy|storm|typhoon/.test(state.weather || '') ? 2 : 1; for (let i = 0; i < 70 * heavy; i++) { const x0 = (r() * (VW + 40)) | 0, y0 = (r() * VH) | 0, sp = 5 + ((r() * 4) | 0); const y = (y0 + t8 * sp * 2) % (VH + 8) - 8, x = (x0 - ((y + 8) >> 2) + VW + 40) % (VW + 40) - 20; f.line(x, y, x - 1, y + 3, slot === 'rainnight' ? 19 : 17); if (i % 9 === 0) f.hline(x - 2, y + 4, 4, 19); } }
  }

  return {
    world,
    /** @returns {{pix:Pix, slot:string}} */
    draw(state, nowMs = 0) {
      const f = new Pix(VW, VH, 0); const { slot, rain } = pal(state); const loc = state.rider.location;
      if (loc.kind === 'building') {
        const b = bld.get(loc.id) || { id: loc.id, type: 'office', floors: 10, floorsVisible: 7, unitsPerFloor: 4, elevator: { type: 'normal' }, dupeDoors: [] };
        const ord = (state.orders.active || []).find((o) => o.dropBuildingId === loc.id); const tgt = ord && ord.unit ? { floor: ord.unit.floor, door: ord.unit.door } : null;
        renderSection(f, b, { floor: loc.floor || 1 }, tgt, nowMs, anim, (id, fr) => { const rid = `spr_rider_${state.rider.gender || 'm'}_${rain ? 'rain' : 'spring'}`; return spr(rid, fr); }, slot === 'night' || slot === 'rainnight');
      } else drawWorld(f, state, nowMs, slot, rain);
      overlays(f, state, nowMs, slot, rain); return { pix: f, slot };
    },
  };
}

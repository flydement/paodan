// Building cross-section (剖面) renderer into a 480x270 Pix. Owner: render. Pure (Node-safe).
// Shows a window of <=7 floors that scrolls; elevator shaft + animated car, stair icons, floor numbers, unit doors.
import { Pix, T, hash, rng } from './pix.js';
import { drawNum, textWidth } from './pixfont.js';

export const SEC = { x: 120, y: 24, w: 240, floorH: 33, maxVisible: 7 };
const STYLE = {
  qilou: { wall: 9, wall2: 10, slab: 8, door: 5, stairs: 12, glass: 7 },
  office: { wall: 22, wall2: 19, slab: 2, door: 3, stairs: 3, glass: 19 },
  mall: { wall: 10, wall2: 11, slab: 2, door: 3, stairs: 3, glass: 19 },
  residence: { wall: 11, wall2: 10, slab: 8, door: 6, stairs: 3, glass: 7 },
  village: { wall: 8, wall2: 9, slab: 1, door: 4, stairs: 3, glass: 6 },
  campus: { wall: 17, wall2: 18, slab: 12, door: 5, stairs: 3, glass: 19 },
  market: { wall: 9, wall2: 10, slab: 1, door: 12, stairs: 12, glass: 7 },
};
/** Local animation state kept by the renderer (not game state). */
export function newSectionAnim() { return { building: null, disp: 1, scroll: 1, lastMs: 0 }; }

const tri = (t) => { const f = t - Math.floor(t); return f < 0.5 ? f * 2 : 2 - f * 2; };

/**
 * @param {Pix} frame 480x270 target (already filled with backdrop by caller or here)
 * @param {{id,type,floors,floorsVisible,unitsPerFloor,elevator:{type},dupeDoors:[]}} b building data record
 * @param {{floor:number}} loc rider location in the building
 * @param {{floor:number,door:string}|null} target active order unit for this building
 * @param {number} nowMs @param {object} anim from newSectionAnim() (mutated)
 * @param {(id:string,frame:number)=>Pix|null} sprite sprite lookup (optional)
 */
export function renderSection(frame, b, loc, target, nowMs, anim, sprite, dark = false) {
  const st = STYLE[b.type] || STYLE.office; const floors = Math.max(1, b.floors | 0);
  const vis = Math.min(SEC.maxVisible, Math.max(1, b.floorsVisible | 0 || 7), floors);
  if (anim.building !== b.id) { anim.building = b.id; anim.disp = loc.floor; anim.scroll = loc.floor; anim.lastMs = nowMs; }
  const dt = Math.min(250, Math.max(0, nowMs - anim.lastMs)); anim.lastMs = nowMs; const k = 1 - Math.pow(0.5, dt / 120);
  anim.disp += (loc.floor - anim.disp) * k; anim.scroll += (anim.disp - anim.scroll) * k;
  // window: bottom floor index (float) so that the displayed floor sits about in the middle
  let bottom = anim.scroll - (vis - 1) / 2; bottom = Math.max(1, Math.min(floors - vis + 1, bottom));
  const H = SEC.floorH, ch = vis * H, cut = new Pix(SEC.w, ch + H, T);
  const t = nowMs / 1000, f8 = Math.floor(nowMs / 125);
  // backdrop: neighbouring skyline + sky bands
  frame.rect(0, 0, 480, 270, dark ? 0 : 19); frame.dither(0, 0, 480, 120, dark ? 0 : 19, dark ? 4 : 18, 1);
  const r0 = rng(hash(`sk:${b.id}`)); for (let i = 0; i < 9; i++) { const w = 30 + ((r0() * 30) | 0), h = 60 + ((r0() * 120) | 0), x = -10 + i * 56; frame.rect(x, 270 - h, w, h, 6); for (let y = 270 - h + 6; y < 262; y += 9) for (let x2 = x + 4; x2 < x + w - 4; x2 += 8) if (r0() < 0.3) frame.rect(x2, y, 3, 4, dark ? 15 : 7); }
  frame.rect(0, 258, 480, 12, 3); frame.hline(0, 258, 480, 1);
  // draw floors into `cut`; floor f at y = (bottom + vis - 1 - f) * H  (higher floors up)
  const first = Math.floor(bottom), last = Math.min(floors, Math.ceil(bottom + vis - 1) + 1);
  for (let f = Math.max(1, first - 1); f <= last; f++) {
    const y = Math.round((bottom + vis - 1 - f) * H); if (y < -H || y > ch) continue;
    cut.rect(0, y, SEC.w, H, st.wall); cut.rect(0, y, SEC.w, 1, st.slab); cut.rect(0, y + H - 3, SEC.w, 3, st.slab); cut.hline(0, y + H - 4, SEC.w, 1);
    const r = rng(hash(`${b.id}:f${f}`)); const n = Math.max(1, b.unitsPerFloor | 0 || 4);
    // windows on far left/right walls
    cut.rect(2, y + 6, 4, 14, r() < (dark ? 0.6 : 0.1) ? 15 : st.glass); cut.rect(SEC.w - 6, y + 6, 4, 14, r() < (dark ? 0.6 : 0.1) ? 15 : st.glass);
    // doors (units): evenly spread between elevator shaft (x 14..46) and stairs (x 190..228)
    const x0 = 58, x1 = 184; const gap = (x1 - x0) / n;
    for (let u = 0; u < n; u++) {
      const dx = Math.round(x0 + u * gap + gap / 2 - 6); const label = String(f * 100 + u + 1);
      const isT = target && target.floor === f && String(target.door) === label; const dupe = (b.dupeDoors || []).some((d) => d.floor === f && String(d.door) === label);
      cut.rect(dx, y + 8, 12, H - 12, isT ? 14 : st.door); cut.frame(dx, y + 8, 12, H - 12, 1); cut.set(dx + 9, y + 20, 14);
      const tw = 2 * 4 + 1, tx = dx + 6 - (tw >> 1); cut.rect(tx, y + 3, tw, 6, 21); drawNum(cut, label.slice(-2), tx + 1, y + 4, 1, 1);
      if (dupe) cut.rect(dx + 4, y + 11, 4, 4, 23);
      if (isT && (f8 % 4 < 2)) { cut.tri(dx + 3, y - 1, dx + 9, y - 1, dx + 6, y + 3, 23); }
    }
    // stairs icon (zig-zag with handrail)
    const sx = 192; cut.rect(sx - 2, y + 6, 40, H - 10, st.wall2);
    for (let s = 0; s < 6; s++) cut.rect(sx + s * 6, y + H - 6 - s * 4, 8, 3 + s * 4 - 1 >= 0 ? 3 : 3, 1);
    for (let s = 0; s < 6; s++) { cut.rect(sx + s * 6, y + H - 5 - s * 4, 6, 1, st.stairs); }
    cut.line(sx, y + H - 8, sx + 36, y + 6, 1);
    // floor number tab (left outside is drawn later on frame); mark on slab
  }
  // elevator shaft + animated car (discrete model: only visual)
  if (b.elevator && b.elevator.type !== 'none') {
    const shaftX = 14; cut.rect(shaftX, 0, 36, ch, 1); cut.rect(shaftX + 2, 0, 32, ch, 4);
    const lo = Math.max(1, bottom - 1), hi = Math.min(floors, bottom + vis); const pos = lo + (hi - lo) * tri(t / 14 + (hash(b.id) % 100) / 100);
    const cy = Math.round((bottom + vis - 1 - pos) * H) + 4; const open = Math.floor(t * 2) % 6 === 0;
    cut.rect(shaftX + 5, cy, 26, H - 8, 22); cut.frame(shaftX + 5, cy, 26, H - 8, 1); cut.vline(shaftX + 18, cy + 1, H - 10, open ? 5 : 1); cut.rect(shaftX + 7, cy + 2, 11 - (open ? 4 : 0), H - 12, 19); cut.rect(shaftX + 19 + (open ? 4 : 0), cy + 2, 11 - (open ? 4 : 0), H - 12, 19);
    for (let i = 0; i < 3; i++) cut.vline(shaftX + 8 + i * 8, 0, ch, 2);
    const floorShown = Math.round(pos); cut.rect(shaftX + 8, cy - 8 < 0 ? 0 : cy - 8, 20, 7, 1); drawNum(cut, floorShown, shaftX + 10, (cy - 8 < 0 ? 0 : cy - 8) + 1, 15, 1);
    // queue at the elevator door on the rider's floor (queue/card elevators): little people waiting
    if (b.elevator.type === 'queue' || b.elevator.type === 'card') {
      const fy = Math.round((bottom + vis - 1 - loc.floor) * H) + H - 5; const nq = 3 + (hash(`${b.id}${loc.floor}`) % 3);
      for (let q = 0; q < nq; q++) { const x = shaftX + 6 + q * 7, c = [14, 6, 18, 23, 10][q % 5]; cut.rect(x, fy - 12, 5, 7, c); cut.rect(x + 1, fy - 16, 3, 4, 9); cut.rect(x, fy - 5, 2, 5, 1); cut.rect(x + 3, fy - 5, 2, 5, 1); }
    }
  }
  frame.blit(cut.clone(), SEC.x, SEC.y);
  // masks above/below the window so the cutaway reads as a frame
  frame.rect(SEC.x - 4, SEC.y - 4, SEC.w + 8, 4, 1); frame.rect(SEC.x - 4, SEC.y + ch, SEC.w + 8, 4, 1);
  // clip: redraw backdrop edges outside window (cut is bigger than ch by one floor)
  frame.rect(SEC.x, SEC.y + ch + 4, SEC.w, H, dark ? 0 : 19); frame.rect(SEC.x - 6, 0, 2, 270, 1); frame.rect(SEC.x + SEC.w + 4, 0, 2, 270, 1);
  frame.rect(SEC.x - 4, SEC.y - 4, SEC.w + 8, 4, 1);
  // roof / ground caps
  if (bottom + vis - 1 >= floors - 0.01) { frame.rect(SEC.x - 8, SEC.y - 14, SEC.w + 16, 10, 12); frame.hline(SEC.x - 8, SEC.y - 14, SEC.w + 16, 1); }
  // floor-number column left of the building (big, shows the visible window)
  for (let f = first; f <= last; f++) {
    const y = SEC.y + Math.round((bottom + vis - 1 - f) * H); if (y < SEC.y || y > SEC.y + ch - H) continue;
    const cur = f === loc.floor; frame.rect(SEC.x - 44, y + 6, 36, 18, cur ? 14 : 22); frame.frame(SEC.x - 44, y + 6, 36, 18, 1);
    const s = String(f); drawNum(frame, s, SEC.x - 26 - ((textWidth(s, 2)) >> 1), y + 10, 1, 2);
  }
  // scroll hint arrows
  if (bottom + vis - 1 < floors - 0.01 && (f8 % 4 < 2)) frame.tri(SEC.x + SEC.w / 2 - 5, SEC.y - 6, SEC.x + SEC.w / 2 + 5, SEC.y - 6, SEC.x + SEC.w / 2, SEC.y - 12, 14);
  if (bottom > 1.01 && (f8 % 4 < 2)) frame.tri(SEC.x + SEC.w / 2 - 5, SEC.y + ch + 4, SEC.x + SEC.w / 2 + 5, SEC.y + ch + 4, SEC.x + SEC.w / 2, SEC.y + ch + 10, 14);
  // rider on the displayed floor
  const fy = SEC.y + Math.round((bottom + vis - 1 - anim.disp) * H); const onTarget = target && target.floor === loc.floor;
  let rx; if (onTarget) { const n = Math.max(1, b.unitsPerFloor | 0 || 4); const u = Math.max(0, (parseInt(String(target.door).slice(-2), 10) || 1) - 1); const gap = (184 - 58) / n; rx = SEC.x + Math.round(58 + u * gap + gap / 2 - 12); } else rx = SEC.x + 200;
  rx += (f8 % 2) * 0; const sp = sprite ? sprite('rider', (f8 >> 0) % 2) : null;
  if (fy >= SEC.y - 8 && fy <= SEC.y + ch) { if (sp) frame.blit(sp, rx, fy + H - 4 - sp.h); else { frame.rect(rx + 8, fy + H - 28, 8, 8, 8); frame.rect(rx + 6, fy + H - 20, 12, 14, 14); } }
  return { bottom, vis };
}

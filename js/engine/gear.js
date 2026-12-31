// Equipment aggregation. Owner: engine. Stats whitelist: CONTRACT 4.8.
// batteryMax: additive percentage points on the 100 base capacity (bigger pack => lower drain per minute).
// capacity: the box's carry limit (max over owned boxes); balance.orders.maxCarry applies when no box is owned.
const memo = new WeakMap();
export function gear(state, data) {
  const key = state.rider.equipment.join(',');
  let m = memo.get(data); if (!m) { m = new Map(); memo.set(data, m); }
  if (m.has(key)) return m.get(key);
  const g = { speedMul: 1, batteryMax: 100, batteryDrainMul: 1, heatKeep: 0, capacity: 0, carry: 0, rainSlipMul: 1, safetyBonus: 0, staminaDrainMul: 1, tipChance: 0, signalBonus: 0, navHint: 0, swapMul: 1 };
  const owned = state.rider.equipment.map((id) => data.equipment.find((e) => e.id === id)).filter(Boolean);
  const bestVeh = owned.filter((e) => e.slot === 'vehicle').reduce((a, e) => (!a || e.tier > a.tier ? e : a), null);
  for (const e of owned) {
    if (e.slot === 'vehicle' && e !== bestVeh) continue;
    const st = e.stats || {};
    for (const k of Object.keys(st)) {
      const v = st[k]; if (typeof v !== 'number') continue;
      if (k === 'swapMul') g.swapMul *= v;
      else if (k === 'speedMul' || k === 'batteryDrainMul' || k === 'rainSlipMul' || k === 'staminaDrainMul') g[k] *= v;
      else if (k === 'batteryMax') g.batteryMax += v;
      else if (k === 'capacity') g.carry = Math.max(g.carry, v);
      else if (k in g) g[k] += v;
    }
  }
  m.set(key, g); return g;
}

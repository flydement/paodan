// Small shared helpers. Owner: engine.
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const stepMin = (T) => T.time.stepMs / (T.time.secPerGameMin * 1000);
export const secToMin = (T, sec) => sec / T.time.secPerGameMin;
export const rnd2 = (x) => Math.round(x * 100) / 100;

export function addMoney(ctx, delta, why) {
  const s = ctx.state;
  delta = Math.round(delta); if (!delta) return;
  s.rider.moneyCents += delta;
  if (delta > 0) s.dayStats.grossCents += delta; else s.dayStats.costCents -= delta;
  ctx.emit('money:changed', { deltaCents: delta, why: why || null });
}
export function addRating(ctx, d) {
  const R = ctx.T.rating; const s = ctx.state;
  s.rider.rating = clamp(Math.round(s.rider.rating + d), R.min, R.max);
}
export function addSafety(ctx, d) { const S = ctx.T.safety; ctx.state.rider.safety = clamp(ctx.state.rider.safety + d, S.min, S.max); }
export const findActive = (s, id) => s.orders.active.find((o) => o.id === id);
export const findOffer = (s, id) => s.orders.offers.find((o) => o.id === id);
export function archive(ctx, order) { // move a finished order into history (bounded)
  const s = ctx.state; s.orders.history.push(order);
  const keep = ctx.T.history.keep; if (s.orders.history.length > keep) s.orders.history.splice(0, s.orders.history.length - keep);
}
export const weatherOf = (ctx) => ctx.data.weather.find((w) => w.id === ctx.state.weather) || { speedMul: 1, batteryMul: 1, staminaMul: 1, slipChance: 0, orderBoost: 1, rain: false };
export function pickWeighted(rng, items, wf = (x) => x.weight ?? 1) {
  let total = 0; for (const it of items) total += Math.max(0, wf(it));
  if (total <= 0) return items.length ? items[Math.floor(rng.next() * items.length)] : null;
  let r = rng.next() * total;
  for (const it of items) { r -= Math.max(0, wf(it)); if (r < 0) return it; }
  return items[items.length - 1];
}

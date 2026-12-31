// Engine-side tuning defaults. Owner: engine.
// CONTRACT 4.10: numbers live in data/world/balance.json. balance.json (world-data) is authoritative: any key it defines wins.
// Keys that balance.json does not (yet) define fall back here, under `balance.engine` overrides. Requested additions: see CONTRACT CHANGELOG.
export const DEFAULTS = {
  orders: { spawnSpreadMin: [8, 20] },
  fee: { distanceCentsPerMin: 60, farTravelMin: 7 },
  offers: { cap: 6, lifeMin: 22, spawnSpanFrac: 0.8, ratingSwing: 0.2, firstOfferAtMin: 0 },
  speed: { ebike: 18, bike: 10, walk: 6 },            // tiles per game minute
  fallbackNav: { crossDistrictTiles: 14, minLegMin: 0.5 },
  routes: { alleyTimeMul: 0.85, alleySafety: -6, alleyFineChance: 0.1, alleyFineCents: 1000, walkTimeMul: 1 },
  battery: { emptySpeedMul: 0.35, ebikeMinPerOrder: 8, lowPct: 20 },
  stamina: { walkPerMin: 0.8, stairPerFloor: 0.8, restPerMin: 0.6, lowPct: 20 },
  prep: { idleMul: 1, busyMul: 1.5, rushMul: 2.5, statusPeriodMin: 20, rushShare: 0.25, forgetChance: 0.04, forgetNoticeMin: 6, forgetRushMul: 2, wrongItemChance: 0.08, wrongItemFixMin: 3 },
  urge: { cutFrac: 0.35, successChance: 0.7, rushSuccessChance: 0.4 },
  report: { cutFrac: 0 },
  deliver: {
    handover: { baseMin: 1, doorWaitMin: [0.5, 2], callWaitMul: 0.5, tipMul: 1.5, noAnswerChance: 0.1 },
    doorstep: { baseMin: 0.5, tipMul: 0.8, missingChance: 0.05 },
    locker: { baseMin: 0.8, tipMul: 0.6, missingChance: 0 },
    guardroom: { baseMin: 0.8, tipMul: 0.3, missingChance: 0 },
    stairMinPerFloor: 0.5, elevatorPerFloorMin: 0.1, dupeDoorPenaltyMin: 3, parkSecWhenNoBike: 0,
  },
  review: { goodChance: 0.35, lateBadChance: 0.5, coldMin: 14, coldBadChance: 0.3, missingBad: 1, wrongBad: 1, noteIgnoredChance: 0 },
  cancel: { graceMin: 20, ratingPenalty: -5 },
  safety: { start: 100, goodDelta: 0.5, lateDelta: 0, min: 0, max: 100, lowThreshold: 60 },
  merchant: { rushPrepMul: 1.5, rushWaitExtraMin: [2, 5], busyPrepMul: 1.2, busyThreshold: 0.7 },
  regulars: { tipBonusCentsPerPoint: 40, firstMeetAffinity: 1, chapterAffinity: 1, finaleMinAffinity: 2 },
  spill: { meanDishRisk: 0.37, baseChance: 0.08, rainMul: 1.5, roughRouteMul: 1.4, tipLossCents: 100, ratingDelta: -3 },
  regular: { tipChancePerUnit: 0.04 },
  eventsEngine: { toneFallback: true, regularWeightMul: 3, poolWeightMul: 3, firstOrderCountdown: true },
  dayEnd: { fullBonusOrders: 10 },
  history: { keep: 60, reviewsKeep: 60 },
  idleLimitSec: 30,
};
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
function merge(base, over) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!isObj(over)) return out;
  for (const k of Object.keys(over)) out[k] = isObj(over[k]) && isObj(base[k]) ? merge(base[k], over[k]) : over[k];
  return out;
}
/** Full tuning object: DEFAULTS < balance (any matching key) < balance.engine. Result also carries all of balance's own sections. */
export function tuning(balance) {
  const t = merge(DEFAULTS, {});
  for (const k of Object.keys(balance)) if (!k.startsWith('_') && k !== 'engine') t[k] = isObj(balance[k]) && isObj(DEFAULTS[k]) ? merge(DEFAULTS[k], balance[k]) : balance[k];
  return balance.engine ? merge(t, balance.engine) : t;
}

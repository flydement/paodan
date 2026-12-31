# Handover: engine (js/engine/*, tools/sim.mjs, tools/lib/simrun.mjs, tests/engine/*)

## What was built
Pure-logic game engine (no DOM, seeded RNG, fixed 100 ms step). Modules: `index.js` (API), `state.js`, `actions.js` (all 20 actions), `orders.js` (offers, accept, travel, merchant prep state machine, delivery, settlement, reviews), `events.js` (expr.js cards, cadence, cooldowns, callbacks, regular chapters), `season.js` (shifts, weather, day end, endings, appeals, shop), `nav.js` (routing adapter over js/world/map.js, with fallback), `gear.js`, `tuning.js`, `save.js` (v2 + migration + validation), `bots.js`.

## Public interface
As CONTRACT section 2. Extras: `createGame(seed,{data})` where `data.maps` is optional (parsed map files; `{...bundle, maps}`); `game._peek()` live state (sim/tests only); `game._ctx`. Errors never throw. Actions rejected while the rider is `busy` (deliver/swap/park) or travelling. `moveTo` plans park-and-walk / walk-back-to-vehicle automatically (no mode deadlock). Event hooks fire at accept, wait (arrive at merchant), pickup, travel, deliver (arrive at building), settle, shiftStart.
Flow notes: order statuses `offered > accepted > cooking > ready > carrying > delivered|late|cancelled`; `order.late` flag is set once overdue; overdue by > `cancel.graceMin` is auto-cancelled; shift end cancels leftovers. Deadline is set at accept: `ceil((toMerchant + wait + merchantToDrop) * mul) + extra` (day 1 x1.3). Review/appeal formula per contract; safety changes only by rules (`alley` route = shortcut, -6 safety and a fine chance, never rewarded).
Bots: `POLICIES.{novice,normal,expert}` plus test variants `reckless frugal hunter lazy sloppy` (cover endings); `BOT_CFG` exported for tuning.

## Tests and simulation (`node tools/sim.mjs --suite --runs 100`, ~25 s)
`node tools/run-tests.mjs`: all engine tests pass (tests/engine: 7 original + 13 gameplay). One failure outside my files: `tests/data` "--strict turns count shortfalls into errors" (expects data shortfall; data is now complete). validate-data: OK.
Suite results (all PASS):
| check | result |
|---|---|
| normal bot 100 seasons | median ¥2514, P10-P90 ¥2391-2627, achieve 55% |
| novice | median ¥2017, 0% achieve |
| expert | median ¥2809, 100% achieve (low end of 2800-3400) |
| stuck / NaN / negative | 0 |
| event gap (orders per event) | mean 3.07, max <=5; same card <=2; 3-in-a-row category 0/31053 |
| first day (novice x200) | 200/200 settle, median net ¥171, 3-late streak 0% |
| determinism, save/load equivalence | pass |
| endings | 7/8 reached by sim (stay_on 202, order_king 76, change_career 145, safe_sound 45, moonlight 41, on_time 33, open_shop 8); go_home covered only by an expression probe |
Balance: `data/world/balance.json` left unchanged. Targets are met by engine tunables in `js/engine/tuning.js` (speeds 18/10/6 tiles/min, stair 0.5 min/floor, offer life 22 min, alley safety -6). They can be overridden from balance.json.

## Known gaps
- Day 1 lasts ~24 real min (two 180-game-min shifts at 4 s/min), above the 22 min rule. Needs shorter `shifts` plus a re-sim.
- `end_go_home` unreachable (see CHANGELOG 7). Expert median ¥2809 is close to the ¥2800 floor.
- Sim "idle > 30 s" and "event gap > 5 min" risk signals are not measured. First-day event timing (<=180 s) not asserted.
- Not read by engine: order `fragile/spillRisk`, `persona`, `address`; building `trouble`, `sec_*`; `bike` is only a selectable vehicle (no bike acquisition rules); regular `finaleMinAffinity`.
- Elevator is a discrete wait, no breakdown model. Cross-district routes use world portals as provided.
- Fallback nav (no maps) ignores one-way edges.

## For the integrator
- Load maps and pass `{...bundle, maps}` (browser loader: add parsed `data/map/*.json`), otherwise travel uses coarse mapPos distances.
- Clock freezes when `phase==='event'`; UI must call `chooseEventOption`. Options whose `when` fails return NOT_ALLOWED.
- `getState()` deep-copies each call; poll via events (`state:changed`) not every frame.
- Rider moves between ticks; `rider.travel.progress` (0..1) and `route` drive animation. Save key `paodan.save.v1` is stored by UI; always go through `loadGame` (migrates and validates).
- Mid-shift save is supported (accumulator is in state).

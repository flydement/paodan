# QA plan (independent acceptance)

Author: QA. Written without reading or touching engine/UI business code. Everything is runnable; every check prints `PASS` / `FAIL` (hard, decides the verdict) / `WARN` (soft, reported only).

One command: `node tools/qa/run-all.mjs` (add `--quick` for 20 runs instead of 100; `--skip-e2e` and `--mock-e2e` can never give `pass`). Output: `handover/qa-report.md`, line 1 is `verdict: pass` or `verdict: fail`. Raw JSON: `handover/qa-out/*.json`. Screenshots: `handover/qa-shots/`.
Verdict is `pass` only if: `tools/run-tests.mjs` green, `tools/validate-data.mjs --strict` green, and no HARD check fails in any suite below, and the e2e ran on the real engine for both viewports.

Needs: Node >= 22 (global WebSocket), Google Chrome at `/Applications/Google Chrome.app` (override with `CHROME=`). No npm packages. Own static server on a random port; kills only its own Chrome pid.

## Files

| file | role |
|---|---|
| `tools/qa/lib.mjs` | loader, reporter, own RNG, NaN/undefined scanner |
| `tools/qa/bot.mjs` | independent strategy bot (public API only: `dispatch` / `on` / `getState`; `_peek()` read-only for speed). 20+ profiles (novice, normal, expert, reckless, frugal, ghost7, ...) |
| `tests/qa/data-audit.mjs` | (a) data audit |
| `tests/qa/sim-gates.mjs` | (b) planning 8.3 gates + determinism + save |
| `tests/qa/safety.mjs` | (c) violation options never pay |
| `tools/qa/e2e.mjs` | (d) browser end-to-end, desktop 1280x720 and phone landscape 844x390 |
| `tools/qa/run-all.mjs` | (e) runner + report |

## (a) Data audit `node tests/qa/data-audit.mjs`

| check | threshold | level |
|---|---|---|
| entity counts 5/25/30/60/20/12/14/8/5/120, A65/B55, 6 merchants per district, 12 streets | exact | hard |
| id format + uniqueness per collection | none bad | hard |
| every `{zh,en}` anywhere in data non-empty; no CJK in en | none | hard / soft |
| every cross reference resolves (building street, merchant building/dishes/district match, template merchant/eventPool/dropBuildingType, regular building/dishes/chapter events/spawnOrder, equipment.requires, event regularId, callback args) | none dangling | hard |
| event: 2-3 options, effects only whitelisted kinds, ranges (rating +-5, tip 0-500, money +-5000, time +-20, stamina/battery +-30) | none bad | hard |
| text length limits (12/28, 100/220, 16/36, 50/110) | none over | soft |
| every `when` (card, option, chapter, ending) parses with `expr.js`; string compares use legal enum values (`building=='mall'` type bugs); ending expressions only use the variables the engine supplies; `flag('x')` has a setter; `has()/met()` ids exist | none bad | hard |
| **reachability by sampling 6000 states per card across all engine stages**: every card can trigger in some state; every option is selectable in some state under the engine rule (option `when` evaluated with random=0); no triggerable state has zero selectable options (soft lock) | none | hard |
| forced chain cycle (a card whose every option chains back) | none | hard |
| regulars: meetable; chapter `when` satisfiable | none | hard |
| endings: each satisfiable; unique priorities; fallback covers every state | | hard |
| tone mix 40/30/30, dominant (fake-choice) options, cards per stage | | soft |

## (b) Planning 8.3 `node tests/qa/sim-gates.mjs [--quick] [--runs N]`

| gate | check | threshold | level |
|---|---|---|---|
| reachability | raw map graph (edges + portals): 55 targets (30 merchants + 25 buildings) have nodes; walk-connected; no isolated node; all 55x55 pairs reachable by some mode **and back** | 100% | hard |
| reachability | engine `moveTo` chains the rider through all 55 targets (3 orders, forward/shuffled/reverse); every leg arrives at the right place | 0 failures | hard |
| 500 orders | bot with 40% random garbage actions (wrong ids, bad params, wrong phase): >= 1500 accepted orders over 3 seeds; no throw; error codes only from the contract; no stuck (frozen signature); no NaN / negative / out-of-range / undefined | 0 | hard |
| events | mean accepted-orders between events | 2.5-4.5 (fuzz), 3-4.5 (season sims) | hard |
| season | normal bot x100 (own bot): median income | 2000-3000 yuan | hard |
| season | normal: share of runs inside 2000-3000 | >= 90% | hard |
| season | novice and expert medians | 2000-3000 | hard |
| season | all 8 endings occur across ~13 strategy variants (x20-50 runs each) | 8/8 | hard |
| season | no stuck, no invariant violation, no rejected bot action | 0 | hard |
| season | no card > 2 per season, same category 3 in a row ~ 0 | | hard |
| season | determinism: same seed + same bot -> same save hash; different seed differs | | hard |
| save | save at arbitrary tick -> load -> continue == two loads of same save; state after load == state before save | identical hash | hard |
| save | v1 save (stripped of v2 fields) migrates: money/day/rating/history/equipment/regulars/flags/perCard kept, no undefined/NaN, season playable to the end | | hard |
| save | hostile saves (null, `{}`, future version, bad phase, string money, garbage) must be rejected with an error | | hard |
| soft | day-1 length <= 22 min, novice day-1 net >= 100 yuan, buying equipment must not lose to never buying, skill gap >= 8%, tone mix, every card seen | | soft |

## (c) Safety `node tests/qa/safety.mjs`

| check | threshold | level |
|---|---|---|
| options whose label/id mention red light, wrong way, speeding, shortcut, no helmet (keyword list in file) | at least 2 exist | hard |
| none of them has only gains, none dominates its siblings, none scores higher than the safe siblings (money + tip + 100*rating + 60*time) | 0 suspicious | hard |
| engine: same frugal bot with `alley` route (wrong-way shortcut) vs `main`, 30 paired seeds: income gain | <= 30 yuan / season, and not profitable | hard |
| low safety changes the ending for strong players | | soft |

## (d) Browser e2e `node tools/qa/e2e.mjs [--speed 60] [--mock] [--only desktop|phone] [--stuck 25] [--days N]`

Starts a static server and headless Chrome; page loaded from the title screen; **real mouse (desktop) / touch (phone) events** at button centers found through `window.__ui.debug`; the bot clicks accept -> go -> check -> pickup -> route -> deliver, answers events, buys nothing, advances days, until the ending screen. Engine fast-forward `--speed N` is injected by extra `tick()` calls on a timer (default 60, so the 14-day season takes ~6 min of wall time per viewport). All time metrics are ENGINE seconds = real seconds at 1x. `--mock` runs against the UI's fake engine as a dry run of the script (never gives `pass`).

| metric | threshold | level |
|---|---|---|
| reached the ending screen (14 days) | yes | hard |
| console errors / exceptions / failed requests | 0 | hard |
| stuck point (page signature unchanged > 25 wall s) | 0 | hard |
| first order accepted | <= 150 engine s (90 s offer rule + 60 s bot slack) | hard |
| first order delivered | yes | hard |
| a first event within the first 10 engine minutes | yes | hard |
| average accept-to-delivery time per order | <= 4 min | hard |
| day 1 length | <= 30 min hard sanity, <= 22 min (plan) | hard / soft |
| day-1 completion rate | >= 60% | soft |

Screenshots: `handover/qa-shots/{desktop,phone}-*.png` (title, offers, deliver, event, day end, shop, ending, `stuck-N`).

## Not covered (known gaps)

- Visual quality ("is it pretty") and text overflow are judged on the screenshots by a human; no pixel assertions.
- Audio is not checked. Network is not throttled. Only Chrome.
- Wall time of e2e depends on the fast-forward factor; at speed 60 UI animation timing is not 1x.
- Real playtests (plan 6.3: 8 testers) cannot be automated.

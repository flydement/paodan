#!/usr/bin/env node
// Headless season simulator. Owner: tools (skeleton by architect; QA completes). Usage: node tools/sim.mjs --bot normal --runs 100 [--seed 1]
// Pass thresholds: CONTRACT section 8.
import { createGame } from '../js/engine/index.js';
import { POLICIES } from '../js/engine/bots.js';
import { loadAllNode } from './lib/load-data.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const bot = arg('bot', 'normal'); const runs = Number(arg('runs', 1)); const seed0 = Number(arg('seed', 1));
const { bundle } = loadAllNode();
const policy = POLICIES[bot]; if (!policy) { console.error('unknown bot', bot); process.exit(2); }
const results = [];
for (let i = 0; i < runs; i++) {
  const game = createGame(seed0 + i, { data: bundle });
  // TODO(QA): loop: policy(state) -> dispatch; tick(100) until phase==='ended'; guard max ticks; check invariants
  // (no NaN/negative battery/time/money, event cadence 3-4 orders, every order resolved); record netCents, ending, firstDay stats.
  results.push({ seed: seed0 + i, netCents: 0, ending: game.getState().ending });
}
console.log(JSON.stringify({ bot, runs, note: 'sim loop not implemented yet', results: results.slice(0, 3) }));

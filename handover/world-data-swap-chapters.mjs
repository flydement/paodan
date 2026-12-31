#!/usr/bin/env node
// Run after events-A adds the dedicated regular cards. For every regular chapter whose planned card id
// (regulars[].plannedCards[i]) now exists in data/events/*.json, point the chapter at it. Idempotent.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const ids = new Set(readdirSync('data/events').flatMap((f) => JSON.parse(readFileSync('data/events/' + f)).map((e) => e.id)));
const p = 'data/world/regulars.json'; const r = JSON.parse(readFileSync(p));
let n = 0;
for (const g of r) g.chapters.forEach((c, i) => { const want = g.plannedCards[i]; if (ids.has(want) && c.event !== want) { c.event = want; n++; } });
writeFileSync(p, JSON.stringify(r, null, 2) + '\n'); console.log('swapped', n);

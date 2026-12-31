#!/usr/bin/env node
// QA (d): browser end-to-end. Title page -> real clicks -> season ending, desktop 1280x720 and phone landscape 844x390.
// Own static server (random port), own headless Chrome (random debug port, kills ONLY its own pid), raw CDP over global WebSocket (Node >= 22).
// usage: node tools/qa/e2e.mjs [--mock] [--speed 40] [--days N] [--only desktop|phone] [--stuck 25] [--out file.json] [--seed 7]
//   --mock   use the UI's fake engine (?mock=1) -> dry run of this script
//   --speed  engine fast-forward factor injected by this script (extra ticks on a timer). Time metrics are reported in ENGINE seconds (= real seconds at 1x).
import http from 'node:http';
import net from 'node:net';
import { readFileSync, existsSync, mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { ROOT, QA_OUT } from './lib.mjs';

const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const MOCK = !!flag('mock', false); const SPEED = Number(flag('speed', 40)); const STUCK_SEC = Number(flag('stuck', 25)); const ONLY = flag('only', null); const SEED = String(flag('seed', 7));
const DAYS = flag('days', null); const OUT = flag('out', join(QA_OUT, MOCK ? 'e2e-mock.json' : 'e2e.json'));
const WALL_CAP_MS = Number(flag('cap', 15 * 60 * 1000));
const SHOTS = join(ROOT, 'handover', 'qa-shots');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

async function serve() {
  const port = await freePort();
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname); const p = join(ROOT, u === '/' ? 'index.html' : u);
    if (!p.startsWith(ROOT) || !existsSync(p) || p.endsWith('/')) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(readFileSync(p));
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { srv, port };
}
async function launch() {
  const port = await freePort(); const dir = mkdtempSync(join(process.env.KIROCREW_SCRATCH || tmpdir(), 'qa-chrome-'));
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, '--remote-allow-origins=*', '--no-sandbox', '--disable-gpu', '--no-first-run', '--mute-audio', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 120; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) return { proc, port, dir }; } catch { /* wait */ } await sleep(250); }
  proc.kill(); throw new Error('chrome did not start');
}
async function connect(port) {
  let page = null;
  for (let i = 0; i < 40 && !page; i++) { const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); page = tabs.find((t) => t.type === 'page'); if (!page) { await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).catch(() => {}); await sleep(250); } }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map(); const hs = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const { r, j } = pend.get(d.id); pend.delete(d.id); d.error ? j(new Error(d.error.message)) : r(d.result); } else hs.forEach((h) => h(d)); };
  return { send: (method, params = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params })); }), on: (h) => hs.push(h), close: () => ws.close() };
}

async function play(vp, label, base, cdp) {
  const t0 = Date.now(); const issues = []; const errors = []; const stuckPoints = []; const out = { label, viewport: `${vp.w}x${vp.h}`, mock: MOCK, speed: SPEED, wallSec: 0, finished: false, ending: null, errors, stuckPoints, shots: [] };
  cdp.on((d) => {
    if (d.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description).join(' '));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
  });
  await cdp.send('Runtime.enable'); await cdp.send('Log.enable'); await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: !!vp.mobile });
  if (vp.mobile) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const ev = async (expr) => { const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '')); return r.result.value; };
  mkdirSync(SHOTS, { recursive: true });
  const shot = async (name) => { try { const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); const f = `${label}-${name}.png`; writeFileSync(join(SHOTS, f), Buffer.from(r.data, 'base64')); out.shots.push(f); } catch (e) { issues.push('screenshot failed ' + name); } };
  const ids = () => ev('window.__ui.debug.ids()');
  const snap = () => ev(`(()=>{const g=window.__game();const s=g.getState();return {phase:s.phase,day:s.clock.day,minute:s.clock.minute,ticks:s.clock.tickCount,shift:s.clock.shift,money:s.rider.moneyCents,rating:s.rider.rating,safety:s.rider.safety,battery:s.rider.battery,offers:s.orders.offers.length,active:s.orders.active.map(o=>o.id+':'+o.status).join(','),done:s.stats.ordersDone,late:s.stats.ordersLate,acc:s.stats.ordersAccepted??null,events:s.stats.eventsSeen,ending:s.ending,travel:!!s.rider.travel,hist:s.orders.history.map(o=>({id:o.id,st:o.status,a:o.acceptedMin,d:o.deliveredMin,fee:o.feeCents})),loc:s.rider.location.ref||s.rider.location.node,ev:s.event&&s.event.cardId}})()`);
  const click = async (id) => {
    const pt = await ev(`(()=>{const r=window.__ui.debug.rect(${JSON.stringify(id)});if(!r)return null;const c=document.getElementById('game').getBoundingClientRect();return {x:c.left+(r.x+r.w/2)*c.width/480,y:c.top+(r.y+r.h/2)*c.height/270}})()`);
    if (!pt) return false;
    if (vp.mobile) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt.x, y: pt.y }] }); await sleep(30); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y }); await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 }); await sleep(25); await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 }); }
    await sleep(50); return true;
  };
  const q = new URLSearchParams({ seed: SEED }); if (MOCK) { q.set('mock', '1'); q.set('speed', String(SPEED)); } if (DAYS) q.set('days', String(DAYS));
  await cdp.send('Page.navigate', { url: `${base}/?${q}` });
  const tb = Date.now(); for (;;) { try { if (await ev("!!(window.__ui && window.__ui.debug.ids().length)")) break; } catch { /* loading */ } if (Date.now() - tb > 30000) { issues.push('boot timeout: title never rendered'); out.issues = issues; return out; } await sleep(200); }
  out.bootSec = (Date.now() - tb) / 1000;
  if (!MOCK) await ev(`(()=>{const X=${SPEED};if(window.__qaTurbo)return;window.__qaTurbo=setInterval(()=>{try{window.__game().tick(50*(X-1))}catch(e){}},50)})()`);
  await shot('01-title');
  if (!(await ids()).includes('title.new')) issues.push('title has no "new game" button');
  await click('title.new');
  let sigPrev = ''; let sigAt = Date.now(); let lastSnap = null; let clicks = 0; let shotsTaken = new Set();
  const firstEv = { engineSec: null }; let firstAccept = null; let firstDeliver = null; const seenOrders = new Map(); let day1 = null; const dayLog = []; let lastDay = 1;
  const idsOf = async () => { try { return await ids(); } catch { return []; } };
  while (Date.now() - t0 < WALL_CAP_MS) {
    const have = await idsOf(); const s = await snap(); lastSnap = s;
    // metrics
    for (const o of s.hist) if (!seenOrders.has(o.id)) seenOrders.set(o.id, o);
    if (firstEv.engineSec === null && s.events > 0) firstEv.engineSec = s.ticks / 10;
    if (firstAccept === null && (s.active || s.done)) firstAccept = s.ticks / 10;
    if (s.day !== lastDay) { dayLog.push({ day: lastDay, engineMinAtEnd: s.ticks / 600, money: s.money }); if (lastDay === 1) day1 = { engineSec: s.ticks / 10, money: s.money, done: s.done, late: s.late, accepted: s.acc, events: s.events }; lastDay = s.day; }
    if (s.phase === 'ended' && have.some((x) => x.startsWith('ending.'))) { out.finished = true; out.ending = s.ending; await shot('99-ending'); break; }
    if (s.phase === 'ended') { await sleep(300); const h2 = await idsOf(); if (h2.some((x) => x.startsWith('ending.'))) { out.finished = true; out.ending = s.ending; await shot('99-ending'); break; } }
    // stuck detection: signature of everything the player can see / that should move
    const sig = JSON.stringify([s.phase, s.minute, s.active, s.offers, s.day, s.ev, have.join(',')]);
    if (sig !== sigPrev) { sigPrev = sig; sigAt = Date.now(); } else if (Date.now() - sigAt > STUCK_SEC * 1000) {
      stuckPoints.push({ wallSec: Math.round((Date.now() - t0) / 1000), day: s.day, minute: s.minute, phase: s.phase, active: s.active, ev: s.ev, buttons: have.slice(0, 14) }); await shot(`stuck-${stuckPoints.length}`);
      sigAt = Date.now(); // recovery attempt: press anything clickable that is not a settings/menu button
      const any = have.find((x) => /^(btn\.|event\.|dayend\.|ending\.)/.test(x)); if (any) await click(any);
      if (stuckPoints.length >= 4) { issues.push('aborted after 4 stuck points'); break; }
      continue;
    }
    const has = (x) => have.includes(x); const first = (...xs) => xs.find(has);
    const evOpt = have.find((x) => x.startsWith('event.opt.'));
    if (evOpt || s.phase === 'event') { if (!shotsTaken.has('event')) { await shot('10-event'); shotsTaken.add('event'); } if (evOpt) { await click(evOpt); clicks++; } else await sleep(100); continue; }
    if (has('event.continue')) { await click('event.continue'); clicks++; continue; }
    if (s.phase === 'dayEnd' || has('btn.nextDay')) { if (!shotsTaken.has('dayend')) { await shot('20-dayend'); shotsTaken.add('dayend'); } if (s.day >= 2 && has('dayend.tab.shop') && !shotsTaken.has('shop')) { await click('dayend.tab.shop'); await shot('21-shop'); shotsTaken.add('shop'); await click('dayend.tab.sum'); } await click('btn.nextDay'); clicks++; continue; }
    if (s.phase === 'idle' && has('btn.startShift')) { await click('btn.startShift'); clicks++; continue; }
    if (s.phase === 'shift') {
      const pick = first('btn.deliver.bell', 'btn.pickup', 'btn.check', 'btn.route.go', 'btn.go', 'btn.accept.0');
      if (pick) { if (pick === 'btn.accept.0' && !shotsTaken.has('offers')) { await shot('05-offers'); shotsTaken.add('offers'); } if (pick === 'btn.deliver.bell' && !shotsTaken.has('deliver')) { await shot('06-deliver'); shotsTaken.add('deliver'); } await click(pick); clicks++; continue; }
    }
    if (clicks && s.day >= 2 && s.phase === 'shift' && !shotsTaken.has('d2')) { await shot('07-day2'); shotsTaken.add('d2'); }
    await sleep(120);
  }
  out.wallSec = Math.round((Date.now() - t0) / 1000);
  // ---- metrics ----
  const s = lastSnap || (await snap()); const hist = [...seenOrders.values()];
  const done = hist.filter((o) => o.st === 'delivered' || o.st === 'late' || o.d != null);
  const secPerOrder = done.filter((o) => o.a != null && o.d != null).map((o) => (o.d - o.a) * 4); // game min * 4 s
  const avg = secPerOrder.length ? secPerOrder.reduce((a, b) => a + b, 0) / secPerOrder.length : null;
  out.metrics = {
    clicks, finalDay: s.day, finalPhase: s.phase, finalMoneyYuan: s.money / 100, ordersDone: s.done, ordersLate: s.late, eventsSeen: s.events, ordersAccepted: s.acc,
    day1: day1 && { engineMinutes: +(day1.engineSec / 60).toFixed(1), moneyYuan: day1.money / 100, done: day1.done, late: day1.late, accepted: day1.accepted, eventsSeen: day1.events },
    firstOrderAcceptedAtEngineSec: firstAccept, firstEventAtEngineSec: firstEv.engineSec, eventWithinFirst10Min: firstEv.engineSec !== null && firstEv.engineSec <= 600,
    firstOrderDelivered: hist.length ? ['delivered', 'late'].includes(hist.sort((a, b) => (a.a ?? 0) - (b.a ?? 0))[0].st) : false,
    day1CompletionRate: day1 && day1.accepted ? +(day1.done / day1.accepted).toFixed(2) : null,
    avgSecPerOrder: avg === null ? null : Math.round(avg), avgMinPerOrder: avg === null ? null : +(avg / 60).toFixed(2), ordersMeasured: secPerOrder.length,
    perDay: dayLog,
  };
  out.issues = issues; out.consoleErrors = [...new Set(errors)].slice(0, 12);
  return out;
}

const { srv, port } = await serve(); const { proc, port: cport, dir } = await launch(); const results = []; let code = 0;
try {
  for (const [label, vp] of [['desktop', { w: 1280, h: 720 }], ['phone', { w: 844, h: 390, mobile: true }]]) {
    if (ONLY && ONLY !== label) continue;
    const cdp = await connect(cport);
    try { results.push(await play(vp, label, `http://127.0.0.1:${port}`, cdp)); } catch (e) { results.push({ label, finished: false, issues: ['script error: ' + e.message], errors: [], stuckPoints: [] }); }
    cdp.close();
    await fetch(`http://127.0.0.1:${cport}/json/new?about:blank`, { method: 'PUT' }).catch(() => {});
    const tabs = await (await fetch(`http://127.0.0.1:${cport}/json`)).json(); for (const t of tabs.slice(0, -1)) await fetch(`http://127.0.0.1:${cport}/json/close/${t.id}`).catch(() => {});
  }
} finally { proc.kill(); srv.close(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }

// ---- verdict ----
const checks = [];
for (const r of results) {
  const m = r.metrics || {}; const L = r.label;
  const C = (hard, id, ok, detail) => checks.push({ hard, id: `e2e.${L}.${id}`, ok: !!ok, detail });
  C(true, 'played_to_season_ending', r.finished, `finished=${r.finished} wall=${r.wallSec}s day=${m.finalDay} phase=${m.finalPhase} ending=${r.ending}`);
  C(true, 'no_console_errors', !(r.consoleErrors || []).length, (r.consoleErrors || []).join(' | '));
  C(true, 'no_stuck_point', !(r.stuckPoints || []).length, JSON.stringify((r.stuckPoints || []).slice(0, 2)));
  C(true, 'no_script_issues', !(r.issues || []).length, (r.issues || []).join('; '));
  if (m.day1) {
    C(false, 'day1_real_duration<=22min(engine time)', m.day1.engineMinutes <= 22, `${m.day1.engineMinutes} min`);
    C(true, 'day1_real_duration<=30min(sanity)', m.day1.engineMinutes <= 30, `${m.day1.engineMinutes} min`);
    C(true, 'first_order_accepted_within_90s', m.firstOrderAcceptedAtEngineSec !== null && m.firstOrderAcceptedAtEngineSec <= 90 + 60, `${m.firstOrderAcceptedAtEngineSec}s (90s offer rule + 60s bot slack)`);
    C(true, 'first_order_delivered', m.firstOrderDelivered, '');
    C(false, 'day1_completion_rate>=0.6', m.day1CompletionRate >= 0.6, `${m.day1CompletionRate}`);
  } else C(true, 'day1_measured', false, 'day 1 never completed');
  C(true, 'event_within_first_10_min', m.eventWithinFirst10Min, `first event at ${m.firstEventAtEngineSec}s`);
  C(false, 'first_event_within_180s(contract first-day rule)', m.firstEventAtEngineSec !== null && m.firstEventAtEngineSec <= 180, `${m.firstEventAtEngineSec}s`);
  C(true, 'avg_real_time_per_order<=4min', m.avgMinPerOrder !== null && m.avgMinPerOrder <= 4, `${m.avgMinPerOrder} min over ${m.ordersMeasured} orders`);
}
mkdirSync(QA_OUT, { recursive: true }); writeFileSync(OUT, JSON.stringify({ args: { mock: MOCK, speed: SPEED, seed: SEED, days: DAYS }, results, checks }, null, 1));
for (const c of checks) console.log(`${c.ok ? 'PASS' : c.hard ? 'FAIL' : 'WARN'} [e2e] ${c.id} :: ${c.detail}`);
const failed = checks.filter((c) => c.hard && !c.ok); console.log(`RESULT [e2e] ${failed.length || !results.length ? 'FAIL' : 'PASS'} hard-fail=${failed.length} results=${OUT}`);
process.exit(failed.length || !results.length ? 1 : 0);

#!/usr/bin/env node
// Headless-Chrome click-through of every UI panel (desktop 1280x720 + phone landscape 844x390). Owner: ui.
// Not named *.test.mjs on purpose: needs Chrome, so tools/run-tests.mjs skips it. Run: node tests/ui/browser-smoke.mjs [--mock] [--shots]
// Uses only Node built-ins: static server, raw CDP over the global WebSocket. Random ports; only kills its own Chrome PID.
import http from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = new Set(process.argv.slice(2));
const SHOTS = join(ROOT, 'handover', args.has('--real') ? 'integration-shots' : 'ui-shots');
const MOCK = !args.has('--real');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function serve() {
  const port = await freePort();
  const srv = http.createServer((req, res) => {
    const p = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+$/, '/index.html'));
    const f = existsSync(p) && !p.endsWith('/') ? p : join(ROOT, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(readFileSync(f));
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { srv, port };
}

async function launch() {
  const port = await freePort(); const dir = mkdtempSync(join(process.env.KIROCREW_SCRATCH || tmpdir(), 'chrome-'));
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, '--remote-allow-origins=*', '--no-sandbox', '--disable-gpu', '--no-first-run', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 120; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) return { proc, port }; } catch { /* wait */ } await sleep(250); }
  proc.kill(); throw new Error('chrome did not start');
}

async function connect(port) {
  let page = null;
  for (let i = 0; i < 40 && !page; i++) {
    const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); page = tabs.find((t) => t.type === 'page');
    if (!page) { await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).catch(() => {}); await sleep(250); }
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map(); const handlers = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const { r, j } = pend.get(d.id); pend.delete(d.id); d.error ? j(new Error(d.error.message)) : r(d.result); } else handlers.forEach((h) => h(d)); };
  const send = (method, params = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params })); });
  return { send, on: (h) => handlers.push(h), close: () => ws.close() };
}

async function run(viewport, label, base, cdp, report) {
  const errors = []; const { w, h, mobile } = viewport;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile });
  if (mobile) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const ev = async (expr) => { const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '')); return r.result.value; };
  const shot = async (name) => { if (!args.has('--shots')) return; mkdirSync(SHOTS, { recursive: true }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, `${label}-${name}.png`), Buffer.from(r.data, 'base64')); };
  const ids = () => ev('window.__ui.debug.ids()');
  const view = () => ev('window.__ui.debug.view()');
  const wait = async (cond, what, ms = 20000) => { const t0 = Date.now(); for (;;) { if (await ev(cond)) return; if (Date.now() - t0 > ms) throw new Error('timeout waiting for ' + what); await sleep(120); } };
  const hasId = (id) => `window.__ui.debug.ids().includes(${JSON.stringify(id)})`;
  // real pointer click at the center of a widget (mouse on desktop, touch on phone)
  const click = async (id, ms) => {
    await wait(hasId(id), `button ${id}`, ms);
    const pt = await ev(`(()=>{const r=window.__ui.debug.rect(${JSON.stringify(id)});const c=document.getElementById('game').getBoundingClientRect();return {x:c.left+(r.x+r.w/2)*c.width/480,y:c.top+(r.y+r.h/2)*c.height/270}})()`);
    if (mobile) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt.x, y: pt.y }] }); await sleep(30); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y }); await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 }); await sleep(30); await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 }); }
    await sleep(60);
  };
  const step = async (name, fn) => { try { await fn(); report.push({ label, name, ok: true }); } catch (e) { report.push({ label, name, ok: false, err: e.message }); await shot('FAIL-' + name.replace(/\W+/g, '_')); throw e; } };

  cdp.on((d) => {
    if (d.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description).join(' '));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
  });
  await cdp.send('Runtime.enable'); await cdp.send('Log.enable'); await cdp.send('Page.enable');
  await cdp.send('Page.navigate', { url: `${base}/?${MOCK ? 'mock=1&' : ''}speed=${MOCK ? 40 : 150}&days=2&seed=7` });
  await wait("window.__ui && window.__ui.debug.ids().length>0", 'boot');
  try {
    await step('title', async () => { await shot('01-title'); if (!(await ids()).includes('title.new')) throw new Error('no new-game button'); });
    await step('settings(title)', async () => { await click('title.settings'); await shot('02-settings'); await click('set.font.2'); await click('set.cvd.true'); await click('set.motion.true'); await click('set.vol.up'); await click('set.mute.false'); await click('set.lang.en'); await shot('02b-settings-en'); await click('set.lang.zh'); await click('set.font.1'); await click('set.cvd.false'); await click('set.motion.false'); await click('set.close'); });
    await step('language toggle', async () => { await click('title.lang'); if ((await ev('document.documentElement.lang')) !== 'en') throw new Error('lang not en'); await shot('03-title-en'); await click('title.lang'); });
    await step('slots(title)', async () => { await click('title.slots'); await shot('04-slots'); await click('slots.close'); });
    await step('new game', async () => { await click('title.new'); await wait("window.__ui.debug.view().phase==='idle'", 'idle'); await shot('05-idle'); });
    await step('save slot', async () => { await click('idle.save'); await click('slot.save.0'); await shot('06-slots-saved'); await click('slots.close'); });
    await step('start shift + phone', async () => { await click('btn.startShift'); await wait(hasId('btn.accept.0'), 'first offer'); await shot('07-phone-offers'); });
    // play orders until an event appears and the day ends
    let eventSeen = false; let tutSeen = new Set(); let day2 = false; let shopped = false; let shots = 0;
    await step('play season', async () => {
      const t0 = Date.now();
      for (;;) {
        if (Date.now() - t0 > 420000) throw new Error('season did not finish: ' + JSON.stringify(await view()));
        const v = await view(); const have = await ids();
        if (v.tut) tutSeen.add(v.tut);
        if (v.phase === 'ended') break;
        const has = (x) => have.includes(x); const first = (...xs) => xs.find(has);
        if (v.phase === 'event' || have.some((x) => x.startsWith('event.opt.'))) { if (!eventSeen) { await shot('08-event'); eventSeen = true; } await click(have.find((x) => x.startsWith('event.opt.'))); continue; }
        if (has('event.continue')) { if (shots < 1) { await shot('09-event-result'); shots++; } await click('event.continue'); continue; }
        if (v.phase === 'dayEnd') {
          if (!shopped) { await shot('12-dayend'); await click('dayend.tab.shop'); await shot('13-shop'); await click('dayend.tab.rev'); await shot('14-reviews'); await click('dayend.tab.reg'); await shot('15-regulars'); await click('dayend.tab.sum'); shopped = true; }
          await click('btn.nextDay'); continue;
        }
        if (v.phase === 'idle') { await click('btn.startShift'); continue; }
        // shift: act on whatever the tutorial/stage offers
        const pick = first('btn.deliver.bell', 'btn.pickup', 'btn.check', 'btn.route.go', 'btn.go', 'btn.accept.0');
        if (pick) { if (pick === 'btn.route.go' && !day2) await shot('10-route'); if (pick === 'btn.deliver.bell' && !day2) { await shot('11-deliver'); day2 = true; } try { await click(pick, 1500); } catch { /* stage moved on at speed */ } continue; }
        await sleep(150);
      }
    });
    await step('ending', async () => { await sleep(200); await shot('16-ending'); await click('ending.again'); await wait("window.__ui.debug.view().phase==='idle'", 'new run'); });
    await step('settings(in game)', async () => { await click('hud.menu'); await shot('17-settings-ingame'); await click('set.slots'); await shot('18-slots-ingame'); await click('slots.close'); await click('set.close'); });
    await step('tutorial covered', async () => { const need = ['tut.accept', 'tut.go', 'tut.check', 'tut.pickup', 'tut.route', 'tut.deliver']; const miss = need.filter((k) => !tutSeen.has(k)); if (miss.length) throw new Error('tutorial steps never shown: ' + miss); });
    await step('audio', async () => {
      const r = await ev(`(async()=>{const m=await import('/js/audio/audio.js');const out={};for(const n of m.SFX){const d=await m.renderOffline({sfx:n,seconds:2.5});let p=0;for(const v of d)p=Math.max(p,Math.abs(v));out['sfx.'+n]=p;}
        for(const b of m.BGM){const d=await m.renderOffline({bgm:b,seconds:6});let p=0;for(const v of d)p=Math.max(p,Math.abs(v));out['bgm.'+b]=p;}return out;})()`);
      const silent = Object.entries(r).filter(([, p]) => !(p > 0.01 && p <= 1.5)); if (silent.length) throw new Error('silent/clipping: ' + JSON.stringify(silent));
      report.push({ label, name: 'audio peaks', ok: true, info: r });
    });
  } finally { if (errors.length) report.push({ label, name: 'console', ok: false, err: [...new Set(errors)].slice(0, 8).join(' | ') }); else report.push({ label, name: 'console clean', ok: true }); }
}

const { srv, port } = await serve(); const { proc, port: cport } = await launch(); const report = [];
let code = 0;
try {
  for (const [label, vp] of [['desktop', { w: 1280, h: 720 }], ['phone', { w: 844, h: 390, mobile: true }]]) {
    const cdp = await connect(cport);
    try { await run(vp, label, `http://127.0.0.1:${port}`, cdp, report); } catch (e) { code = 1; console.error(`[${label}] aborted: ${e.message}`); }
    cdp.close();
    await fetch(`http://127.0.0.1:${cport}/json/new?about:blank`, { method: 'PUT' }).catch(() => {});
    const tabs = await (await fetch(`http://127.0.0.1:${cport}/json`)).json(); for (const t of tabs.slice(0, -1)) await fetch(`http://127.0.0.1:${cport}/json/close/${t.id}`).catch(() => {});
  }
} finally { proc.kill(); srv.close(); }
for (const r of report) { console.log(`${r.ok ? 'ok  ' : 'FAIL'} [${r.label}] ${r.name}${r.err ? ' :: ' + r.err : ''}${r.info ? ' ' + JSON.stringify(r.info) : ''}`); if (!r.ok) code = 1; }
process.exit(code);

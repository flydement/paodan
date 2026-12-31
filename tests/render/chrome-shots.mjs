// Real-browser screenshots via headless Chrome (random port, own PIDs only). Usage: node tests/render/chrome-shots.mjs
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { ROOT } from './lib/png.mjs';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = createServer((req, res) => { const p = join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!existsSync(p) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(join(ROOT, 'handover/shots'), { recursive: true });
const shots = [
  ['laojie_noon', 'node=n_laojie_b02&min=700'], ['jinrong_noon', 'node=n_jinrong_b01&min=720'], ['cuihu_dusk', 'node=n_cuihu_b02&min=1000'],
  ['xincun_dawn', 'node=n_xincun_b02&min=520'], ['daxue_night', 'node=n_daxue_b02&min=1200'], ['laojie_rainnight', 'node=n_laojie_m02&min=1200&wx=wx_rain_heavy'],
  ['section_office', 'b=bld_jinrong_01&floor=12&min=700'], ['section_qilou', 'b=bld_laojie_01&floor=4&min=700'], ['section_village', 'b=bld_xincun_01&floor=5&min=1200'], ['section_residence', 'b=bld_cuihu_01&floor=18&min=1000'],
];
let bad = 0;
for (const [name, qs] of shots) {
  const out = join(ROOT, `handover/shots/chrome_${name}.png`);
  const r = spawnSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1920,1080', `--screenshot=${out}`, '--virtual-time-budget=3000', `http://127.0.0.1:${port}/tests/render/harness.html?s=4&${qs}`], { encoding: 'utf8', timeout: 60000 });
  console.log(name, r.status, existsSync(out) ? 'ok' : 'MISSING');
}
// audit via dump-dom (title carries colour audit)
for (const [name, qs] of shots) {
  const r = spawnSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=3000', '--dump-dom', `http://127.0.0.1:${port}/tests/render/harness.html?${qs}`], { encoding: 'utf8', timeout: 60000 });
  const m = /<title>([^<]*)<\/title>/.exec(r.stdout || ''); console.log('AUDIT', name, m ? m[1] : 'no title'); if (!m || !/colors=(\d+) badAlpha=0/.test(m[1]) || +/colors=(\d+)/.exec(m[1])[1] > 24) bad++;
}
srv.close(); process.exit(bad ? 1 : 0);

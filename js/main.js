// Entry. Owner: ui. Wires loader -> engine -> renderer/ui/audio. Modules talk only via the engine API (CONTRACT section 2).
import { createGame } from './engine/index.js';
import { loadAll } from './ui/loader.js';
import { createRenderer } from './render/renderer.js';
import { createUI } from './ui/ui.js';
import { createAudio } from './audio/audio.js';

async function boot() {
  const { data, maps, palettes } = await loadAll();
  const seed = new URLSearchParams(location.search).get('seed') || String(Date.now());
  const game = createGame(seed, { data });
  const canvas = document.getElementById('game');
  const renderer = createRenderer(canvas, { data, maps, palettes });
  const ui = createUI(game, { data, palettes });
  const audio = createAudio(game);
  addEventListener('resize', renderer.resize);
  for (const kind of ['down', 'up', 'move']) {
    canvas.addEventListener(`pointer${kind}`, (e) => { audio.unlock(); const p = renderer.toLogical(e.clientX, e.clientY); ui.pointer(p.x, p.y, kind); });
  }
  addEventListener('keydown', (e) => ui.key(e.code));
  let last = performance.now();
  const frame = (now) => {
    game.tick(Math.min(now - last, 100)); last = now; // clock only; no gameplay logic here
    const s = game.getState();
    const pal = renderer.render(s, now);
    ui.draw(renderer.ctx, s, pal);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__game = game; // debug handle
}
boot().catch((e) => { console.error(e); document.body.textContent = 'Load failed: ' + e.message; });

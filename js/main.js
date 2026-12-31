// Entry. Owner: ui. Wires loader -> engine -> renderer/ui/audio. Modules talk only via the engine API (CONTRACT section 2).
// URL flags: ?seed=<n> fixed seed, ?mock=1 use the UI mock engine (js/ui/mock-engine.js), ?speed=<n> mock speed multiplier.
import { createGame, loadGame } from './engine/index.js';
import { loadAll } from './ui/loader.js';
import { createRenderer } from './render/renderer.js';
import { createUI } from './ui/ui.js';
import { createAudio } from './audio/audio.js';
import { expandPalette } from './render/palette.js';
import { loadSettings } from './ui/store.js';
import { t, setLang } from './i18n/i18n.js';

async function boot() {
  const { data: bundle, maps, palettes } = await loadAll();
  const data = { ...bundle, maps }; // engine routes on the parsed map graph (handover/engine.md)
  const q = new URLSearchParams(location.search);
  const settings = loadSettings(); setLang(settings.lang); document.documentElement.lang = settings.lang;
  document.title = `${t('app.title')} · ${t('app.titleEn')}`;
  const mock = q.get('mock') === '1';
  let engine = { createGame, loadGame };
  if (mock) { const m = await import('./ui/mock-engine.js'); engine = { createGame: (s, o) => m.createMockGame(s, { ...o, maps, speed: Number(q.get('speed')) || 1, days: Number(q.get('days')) || undefined }), loadGame: (sv, o) => m.createMockGame(sv.seed, { ...o, maps, save: sv, speed: Number(q.get('speed')) || 1, days: Number(q.get('days')) || undefined }) }; }
  const newSeed = () => q.get('seed') || String(Date.now());
  const factory = {
    create: ({ gender, lang }) => engine.createGame(newSeed(), { data, rider: { name: t('rider.default'), gender }, lang }),
    load: (save) => engine.loadGame(save, { data }),
  };
  const game = factory.create({ gender: settings.gender, lang: settings.lang }); // idle backdrop for the title screen
  const canvas = document.getElementById('game');
  const renderer = createRenderer(canvas, { data, maps, palettes });
  const audio = createAudio(game, { volume: settings.volume, muted: settings.muted });
  const ui = createUI(game, { data, palettes, maps, audio, factory, drawIllustration: renderer.drawIllustration, startAtTitle: q.get('nomenu') !== '1' });
  addEventListener('resize', renderer.resize);
  canvas.style.touchAction = 'none';
  for (const kind of ['down', 'up', 'move']) {
    canvas.addEventListener(`pointer${kind}`, (e) => {
      if (kind === 'down') audio.unlock();
      const p = renderer.toLogical(e.clientX, e.clientY);
      ui.setTouchMin(e.pointerType === 'touch' ? Math.ceil(32 / renderer.cssScale()) : 0); // >= 32 CSS px touch targets
      ui.pointer(p.x, p.y, kind); e.preventDefault();
    });
  }
  canvas.addEventListener('pointercancel', () => ui.pointer(-1, -1, 'up'));
  canvas.addEventListener('pointerleave', () => ui.pointer(-1, -1, 'move'));
  canvas.addEventListener('wheel', (e) => { ui.wheel(e.deltaY); e.preventDefault(); }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { audio.unlock(); if (e.repeat && e.code !== 'ArrowDown' && e.code !== 'ArrowUp') return; if (ui.key(e.code)) e.preventDefault(); });
  let last = performance.now(); let warned = false;
  const speed = Math.min(Math.max(Number(q.get('speed')) || 1, 1), 200); // ?speed=N fast-forwards the real engine (testing)
  const frame = (now) => {
    const live = ui.game(); // ui replaces the game on new/load
    live.tick(Math.min(now - last, 100) * speed); last = now; // clock only; no gameplay logic here
    const s = live.getState();
    let pal;
    try { pal = renderer.render(s, now); } catch (e) { if (!warned) { console.error('renderer failed', e); warned = true; } pal = null; }
    if (!pal) pal = palettes.noon.colors || expandPalette(palettes.noon.key);
    ui.draw(renderer.ctx, s, pal);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__ui = ui; window.__audio = audio; window.__game = () => ui.game(); // debug handles
}
boot().catch((e) => { console.error(e); document.body.textContent = e.message; });

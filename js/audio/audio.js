// WebAudio synth: SFX + chiptune BGM. Owner: ui+audio+i18n. Must not throw if AudioContext is unavailable.
// Reacts to engine events via game.on(); never calls dispatch. The AudioContext is created only inside unlock(),
// which main.js calls from the first pointer/key gesture (browser autoplay policy).
import { SFX, BGM, playSfx, scheduleBgm, stepSeconds, trackSteps } from './synth.js';
export { SFX, BGM };

const RAIN = /rain|storm|typhoon|shower/; const DOG = /dog|puppy/; const HORN = /honk|horn|jam|traffic/; const MARKET = /market|crowd/;

/** @returns {{unlock():void, play(name:string):void, setBgm(track:'peak'|'night'|'rest'|null):void, setVolume(v:number):void, setMuted(m:boolean):void, bind(game:object):void, state():object, destroy():void}} */
export function createAudio(game, opts = {}) {
  let ac = null; let master = null; let sfxBus = null; let musicBus = null;
  let volume = opts.volume ?? 0.6; let muted = !!opts.muted;
  let want = null; let cur = null; let timer = null; let step = 0; let nextT = 0; let trackGain = null; let rainOn = false; let rainTimer = null;
  let unsubs = [];
  const out = () => (muted ? 0 : volume * 0.5);

  function ensure() {
    if (ac) return true;
    try {
      const AC = typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null); // eslint-disable-line no-undef
      if (!AC) return false;
      ac = new AC(); master = ac.createGain(); master.gain.value = out(); master.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
      musicBus = ac.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
      return true;
    } catch { ac = null; return false; }
  }

  function stopBgm() {
    if (timer) { clearInterval(timer); timer = null; }
    if (trackGain && ac) { const g = trackGain; try { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(g.gain.value, ac.currentTime); g.gain.linearRampToValueAtTime(0, ac.currentTime + 0.4); setTimeout(() => { try { g.disconnect(); } catch { /* gone */ } }, 700); } catch { /* ignore */ } }
    trackGain = null; cur = null;
  }
  function startBgm(track) {
    stopBgm(); if (!ac || !track || !BGM.includes(track)) return;
    cur = track; step = 0; nextT = ac.currentTime + 0.08;
    trackGain = ac.createGain(); trackGain.gain.setValueAtTime(0, ac.currentTime); trackGain.gain.linearRampToValueAtTime(1, ac.currentTime + 0.5); trackGain.connect(musicBus);
    const pump = () => {
      if (!ac || cur !== track) return;
      const dt = stepSeconds(track); const total = trackSteps(track);
      while (nextT < ac.currentTime + 0.4) { scheduleBgm(ac, trackGain, track, step, 1, nextT); step = (step + 1) % total; nextT += dt; }
    };
    pump(); timer = setInterval(pump, 100);
  }
  function setRain(on) {
    if (on === rainOn) return; rainOn = on;
    if (!on) return;
    if (rainTimer) return;
    const loop = () => { if (!rainOn) { rainTimer = null; return; } if (ac && !muted && ac.state === 'running') playSfx(ac, sfxBus, 'rain'); rainTimer = setTimeout(loop, 1500); };
    loop();
  }

  const api = {
    unlock() { if (!ensure()) return; if (ac.state === 'suspended') ac.resume().catch(() => {}); if (want && cur !== want) startBgm(want); },
    play(name) {
      if (!ac || muted || ac.state !== 'running' || !SFX.includes(name)) return;
      try { playSfx(ac, sfxBus, name, ac.currentTime + 0.005); } catch { /* never break the game for sound */ }
    },
    setBgm(track) { want = track; if (ac && ac.state === 'running' && cur !== track) startBgm(track); },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.setTargetAtTime(out(), ac.currentTime, 0.02); },
    setMuted(m) { muted = !!m; if (master) master.gain.setTargetAtTime(out(), ac.currentTime, 0.02); },
    bind(g) {
      for (const f of unsubs) f(); unsubs = [];
      if (!g || !g.on) return;
      const on = (e, cb) => unsubs.push(g.on(e, cb));
      on('order:offered', () => api.play('ding'));
      on('order:accepted', () => api.play('click'));
      on('order:pickedUp', () => api.play('click'));
      on('order:delivered', () => { api.play('bell'); setTimeout(() => api.play('cash'), 450); });
      on('order:late', () => api.play('horn'));
      on('rider:travelStart', (p) => { if (!p || p.mode === 'ebike') api.play('ebike'); });
      on('battery:swapped', () => api.play('ding'));
      on('equipment:bought', () => api.play('cash'));
      on('event:triggered', (p) => {
        const id = String((p && p.cardId) || '');
        if (DOG.test(id)) api.play('dog'); else if (HORN.test(id)) api.play('horn'); else if (MARKET.test(id)) api.play('market'); else if (RAIN.test(id)) api.play('rain');
      });
      on('weather:changed', (p) => setRain(RAIN.test(String((p && p.id) || ''))));
      on('shift:end', () => setRain(false));
    },
    state() { return { ctx: !!ac, running: !!ac && ac.state === 'running', track: cur, volume, muted }; },
    destroy() { stopBgm(); rainOn = false; for (const f of unsubs) f(); unsubs = []; try { if (ac) ac.close(); } catch { /* ignore */ } ac = null; },
  };
  api.bind(game);
  return api;
}

/** Offline render for tests: returns the Float32Array of mono samples. Browser only. */
export async function renderOffline({ sfx, bgm, seconds = 2, sampleRate = 22050 }) {
  const ac = new OfflineAudioContext(1, Math.ceil(seconds * sampleRate), sampleRate); // eslint-disable-line no-undef
  const dest = ac.createGain(); dest.connect(ac.destination);
  if (sfx) playSfx(ac, dest, sfx, 0.01);
  if (bgm) scheduleBgm(ac, dest, bgm, 0, Math.min(trackSteps(bgm), Math.floor(seconds / stepSeconds(bgm))), 0.01);
  const buf = await ac.startRendering();
  return buf.getChannelData(0);
}

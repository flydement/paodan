// UI layer, drawn on the SAME 480x270 canvas through js/render/font.js (no DOM text: DOM text would be antialiased). Owner: ui.
// Talks to the engine ONLY via game.getState() / game.dispatch() / game.on(). Never decides a game result.
// Pointer input: main.js maps CSS pixels to logical coords (integer) and calls ui.pointer().
import { t, tr, setLang, getLang } from '../i18n/i18n.js';
import { createKit, measureText } from './kit.js';
import { createModel } from './model.js';
import { loadSettings, saveSettings, loadSlots, writeSlot, deleteSlot, lastSlotIndex, SLOT_COUNT } from './store.js';
import { drawHud, drawPhone, drawSheet, drawEvent, drawEventResult, safeArea, focusOrder } from './screens-shift.js';
import { drawTitle, drawSlots, drawSettings, drawIdle, drawDayEnd, drawEnding, drawReviewsOverlay } from './screens-menu.js';
import { drawTutorial } from './tutorial.js';

/**
 * @param {object} game engine instance (may be replaced later with setGame)
 * @param {{palettes:object, data:object, maps?:object[], audio?:object, factory?:{create:(o:{gender:string,lang:string})=>object, load:(save:object)=>object}, startAtTitle?:boolean}} assets
 */
export function createUI(game, assets) {
  const data = assets.data; const balance = data.balance; const M = createModel(data, assets.maps || []);
  const settings = loadSettings();
  if (settings.lang) setLang(settings.lang);
  const audio = assets.audio || null;
  const toasts = [];
  const st = {
    screen: assets.startAtTitle === false ? 'game' : 'title', overlay: null, settingsOpen: false, focus: null, phoneOpen: true, phoneTab: 'offers', phonePage: 0,
    flashNew: false, arrived: null, contact: 'bell', result: null, dayTab: 'sum', shopPage: 0, revPage: 0, lastDay: null, slot: -1,
    pausedByUi: false, needAutosave: false, loadError: false, tutStep: null,
  };
  let unsub = [];

  const u = { k: null, M, data, balance, settings, st, illust: assets.drawIllustration };
  const hooks = { settings: () => settings, onClick: () => { if (audio) audio.play('click'); } };
  const k = createKit(hooks); u.k = k;

  // ---- helpers exposed to screens
  u.toast = (text) => { toasts.push({ text, until: k.now + 2600 }); if (toasts.length > 3) toasts.shift(); };
  u.act = (action) => {
    const r = game.dispatch(action);
    if (!r.ok) u.toast(t('err.' + r.error.code) !== 'err.' + r.error.code ? t('err.' + r.error.code) : r.error.message);
    return r;
  };
  u.navTo = (o) => {
    const target = o.status === 'carrying' ? { kind: 'building', id: o.dropBuildingId } : { kind: 'merchant', id: o.merchantId };
    st.focus = o.id; u.act({ type: 'moveTo', target });
  };
  u.goDrop = (o) => { u.act({ type: 'chooseRoute', orderId: o.id, route: o.route || 'main' }); u.act({ type: 'moveTo', target: { kind: 'building', id: o.dropBuildingId } }); };
  u.chooseOption = (ev, card, opt) => {
    const r = u.act({ type: 'chooseEventOption', instanceId: ev.instanceId, optionId: opt.id });
    if (r.ok) { st.result = { card, opt }; if (!game.getState().paused) { game.dispatch({ type: 'pause', paused: true }); st.pausedByUi = true; } }
  };
  u.dismissResult = () => { st.result = null; if (st.pausedByUi && !st.settingsOpen) { game.dispatch({ type: 'pause', paused: false }); st.pausedByUi = false; } };
  u.setSetting = (key, v) => { settings[key] = v; saveSettings(settings); emitSettings(); };
  const emitSettings = () => { if (typeof dispatchEvent === 'function' && typeof CustomEvent === 'function') dispatchEvent(new CustomEvent('paodan:settings', { detail: { ...settings } })); };
  u.setLang = (l) => { setLang(l); settings.lang = l; saveSettings(settings); if (typeof document !== 'undefined') document.documentElement.lang = l; emitSettings(); };
  u.toggleLang = () => u.setLang(getLang() === 'zh' ? 'en' : 'zh');
  u.setVolume = (v) => { settings.volume = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10; saveSettings(settings); if (audio) audio.setVolume(settings.volume); };
  u.setMuted = (m) => { settings.muted = m; saveSettings(settings); if (audio) audio.setMuted(m); };
  u.toggleMute = () => u.setMuted(!settings.muted);
  u.replayTutorial = () => { u.setSetting('tutorialDone', false); u.toast(t('toast.tutorial')); };
  u.openSettings = () => {
    st.settingsOpen = true;
    if (st.screen === 'game' && game.getState().phase === 'shift' && !game.getState().paused) { game.dispatch({ type: 'pause', paused: true }); st.pausedByUi = true; }
  };
  u.closeSettings = () => {
    st.settingsOpen = false; st.overlay = null;
    if (st.pausedByUi && !st.result) { game.dispatch({ type: 'pause', paused: false }); st.pausedByUi = false; }
  };

  // ---- game lifecycle
  function bind(g) {
    for (const f of unsub) f(); unsub = [];
    game = g; st.arrived = null; st.focus = null; st.result = null; st.pausedByUi = false; st.lastDay = null; st.dayTab = 'sum';
    if (audio) audio.bind(g);
    const on = (e, cb) => unsub.push(g.on(e, cb));
    on('order:offered', () => { st.flashNew = true; u.toast(t('toast.newOrder')); });
    on('rider:arrived', (p) => { st.arrived = p && p.target ? p.target : null; });
    on('rider:travelStart', () => { st.arrived = null; });
    on('day:end', (p) => { st.lastDay = p; st.needAutosave = true; st.dayTab = 'sum'; });
    on('shift:end', () => { st.needAutosave = true; });
    on('order:delivered', (p) => u.toast(p.tipCents ? t('toast.deliveredTip', { v: (p.tipCents / 100).toFixed(2) }) : t(p.onTime ? 'toast.delivered' : 'toast.deliveredLate')));
    on('order:late', () => u.toast(t('toast.late')));
    on('order:cancelled', () => u.toast(t('toast.cancelled')));
    on('review:posted', (p) => u.toast(t('toast.review', { v: ((p.review && p.review.delta) / 100).toFixed(2) })));
    on('appeal:resolved', (p) => u.toast(t(p.success ? 'toast.appealOk' : 'toast.appealFail')));
    on('regular:chapter', () => u.toast(t('toast.regular')));
    on('equipment:bought', () => u.toast(t('toast.bought')));
    on('battery:swapped', () => u.toast(t('toast.swapped')));
  }
  u.newGame = () => {
    const slots = loadSlots(); let i = slots.findIndex((x) => !x);
    if (i < 0) { i = 0; slots.forEach((x, j) => { if (x && x.ts < slots[i].ts) i = j; }); }
    bind(assets.factory.create({ gender: settings.gender, lang: getLang() })); st.slot = i; st.screen = 'game'; st.overlay = null; st.settingsOpen = false;
    if (settings.tutorialDone === undefined) settings.tutorialDone = false;
    u.toast(t('toast.autosave', { n: i + 1 }));
  };
  u.loadSlot = (i) => {
    const sl = loadSlots()[i]; if (!sl) return;
    try { bind(assets.factory.load(sl.save)); st.slot = i; st.screen = 'game'; st.overlay = null; st.settingsOpen = false; st.loadError = false; u.toast(t('toast.loaded', { n: i + 1 })); }
    catch (e) { st.loadError = true; u.toast(t('err.load')); }
  };
  u.continueGame = () => { const i = lastSlotIndex(); if (i >= 0) u.loadSlot(i); };
  u.saveSlot = (i) => {
    const ph = game.getState().phase;
    if (ph === 'event') { u.toast(t('toast.saveBusy')); return; }
    writeSlot(i, game, Date.now()); st.slot = i; u.toast(t('toast.saved', { n: i + 1 }));
  };
  u.deleteSlot = (i) => { deleteSlot(i); u.toast(t('toast.deleted', { n: i + 1 })); };
  u.toTitle = () => { st.screen = 'title'; st.settingsOpen = false; st.overlay = null; if (st.pausedByUi) { game.dispatch({ type: 'pause', paused: false }); st.pausedByUi = false; } };

  bind(game);

  function bgm(s) {
    if (!audio) return;
    let track = 'rest';
    if (st.screen === 'game' && s.phase === 'shift') track = s.clock.minute >= 1110 ? 'night' : 'peak';
    audio.setBgm(track);
  }

  function autosave(s) {
    if (!st.needAutosave || st.slot < 0 || (s.phase !== 'dayEnd' && s.phase !== 'idle' && s.phase !== 'ended')) return;
    st.needAutosave = false;
    try { writeSlot(st.slot, game, Date.now()); } catch { /* storage full: manual save still works */ }
  }

  function drawToasts() {
    for (let i = toasts.length - 1; i >= 0; i--) if (toasts[i].until < k.now) toasts.splice(i, 1);
    toasts.forEach((to, i) => {
      const w = Math.min(320, measureText(to.text) + 12); const x = 160 - (w >> 1); const y = 84 + i * 20;
      k.rect(x, y, w, 18, k.c.fill); k.frame(x, y, w, 18, k.c.accent); k.text(to.text, 160, y + 2, { align: 'c' });
    });
  }

  const api = {
    draw(ctx, state, pal) {
      k.begin(ctx, pal);
      if (st.screen === 'title') {
        drawTitle(u);
        if (st.overlay === 'slots') drawSlots(u, false);
        if (st.settingsOpen) drawSettings(u, false);
        bgm(state); drawToasts(); return;
      }
      const s = state; const ph = s.phase;
      if (ph === 'shift' || ph === 'event' || ph === 'idle') {
        drawHud(u, s);
        if (ph === 'shift') { drawPhone(u, s); drawSheet(u, s); drawTutorial(u, s); }
        if (ph === 'idle') drawIdle(u, s);
      }
      if (ph === 'event' && s.event && !st.result) drawEvent(u, s);
      if (st.result) drawEventResult(u, st.result);
      if (ph === 'dayEnd') drawDayEnd(u, s);
      if (ph === 'ended') drawEnding(u, s);
      if (st.overlay === 'reviews' && !st.settingsOpen) drawReviewsOverlay(u, s);
      if (st.settingsOpen || st.overlay === 'slots') { if (st.settingsOpen) drawSettings(u, true); if (st.overlay === 'slots') drawSlots(u, true); }
      autosave(s); bgm(s); drawToasts();
    },
    pointer(x, y, kind) { return k.onPointer(x, y, kind); },
    setTouchMin(n) { k.touchMin = n; }, // logical px; main sets it from the CSS scale on touch input
    key(code) { if (code === 'KeyM') { u.toggleMute(); return true; } return k.onKey(code); },
    wheel(dy) {
      const d = dy > 0 ? 1 : -1; const s = game.getState();
      if (s.phase === 'dayEnd') { if (st.dayTab === 'shop') st.shopPage += d; else if (st.dayTab === 'rev') st.revPage += d; }
      else if (st.overlay === 'reviews') st.revPage += d;
      else if (s.phase === 'shift' && st.phoneOpen) st.phonePage += d;
    },
    setGame(g) { bind(g); st.screen = 'game'; },
    safeArea() { const s = game.getState(); return st.screen === 'game' && s.phase === 'shift' ? safeArea(st.phoneOpen, s.orders.active.length > 0) : { x: 0, y: 0, w: 480, h: 270 }; },
    settings,
    game: () => game,
    /** Test/debug hooks (used by the headless-Chrome smoke test). */
    debug: {
      ids: () => k.hits.filter((h) => h.id && h.enabled).map((h) => h.id),
      press: (id) => k.press(id),
      view: () => ({ screen: st.screen, overlay: st.overlay, settings: st.settingsOpen, tut: st.tutStep, phase: game.getState().phase, phoneOpen: st.phoneOpen }),
      rect: (id) => k.rectOf(id),
      state: st,
    },
  };
  void tr; void focusOrder; void SLOT_COUNT;
  return api;
}

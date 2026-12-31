// Menu-type screens: title, save slots, settings, idle (between shifts), day end (summary/shop/reviews/regulars), ending. Owner: ui.
import { tr, t, getLang } from '../i18n/i18n.js';
import { fmtMoney, fmtClock, fit, clamp, W, H } from './kit.js';
import { loadSlots } from './store.js';

const modalBase = (u, x, y, w, h, title) => { const { k } = u; k.panel(x, y, w, h, { title }); k.blocker(0, 0, W, H, true); k.blocker(x, y, w, h, true); };

// ---------------------------------------------------------------- title
export function drawTitle(u) {
  const { k } = u; const c = k.c; const st = u.settings;
  k.rect(0, 0, W, H, c.bg);
  for (let i = 0; i < 12; i++) k.rect(0, 150 + i * 10, W, 1, c.fill2); // road lines
  k.rect(0, 190, W, 80, c.fill);
  const bob = k.motion() ? Math.round(Math.sin(k.now / 400) * 2) : 0;
  k.text(t('app.title'), W >> 1, 22 + bob, { align: 'c', scale: 4, color: c.accent, shadow: c.fill2 });
  k.text(t('app.subtitle'), W >> 1, 80, { align: 'c', color: c.text });
  const slots = loadSlots(); const has = slots.some(Boolean);
  const bx = (W >> 1) - 70;
  k.btn('title.continue', t('title.continue'), bx, 104, 140, 22, () => u.continueGame(), { kind: 'primary', enabled: has, hot: 'Enter' });
  k.btn('title.new', t('title.new'), bx, 130, 140, 22, () => u.newGame());
  k.btn('title.slots', t('title.slots'), bx, 156, 140, 22, () => { u.st.overlay = 'slots'; });
  k.btn('title.settings', t('title.settings'), bx, 182, 140, 22, () => u.openSettings());
  k.text(t('title.rider'), bx - 4, 212, { color: c.dim, align: 'r' });
  ['f', 'm'].forEach((g, i) => k.btn(`title.gender.${g}`, t('gender.' + g), bx + i * 44, 208, 42, 18, () => u.setSetting('gender', g), { on: st.gender === g }));
  k.btn('title.lang', t('lang.switch'), W - 64, 6, 58, 18, () => u.toggleLang(), { hot: 'KeyL' });
  k.text(t('title.keys'), W >> 1, 248, { align: 'c', color: c.dim });
  if (u.st.loadError) k.text(t('err.load'), W >> 1, 232, { align: 'c', color: k.sem('bad') });
}

// ---------------------------------------------------------------- slots
export function drawSlots(u, inGame) {
  const { k } = u; const c = k.c;
  modalBase(u, 40, 30, 400, 210, t('slots.title'));
  const slots = loadSlots();
  slots.forEach((sl, i) => {
    const y = 52 + i * 52;
    k.rect(48, y, 384, 46, c.fill2); k.frame(48, y, 384, 46, c.line);
    k.text(t('slots.n', { n: i + 1 }), 54, y + 3, { color: c.accent });
    const desc = sl ? t('slots.desc', { day: sl.day, money: fmtMoney(sl.moneyCents), time: new Date(sl.ts).toLocaleString(getLang() === 'zh' ? 'zh-CN' : 'en-US', { hour12: false }) }) : t('slots.empty');
    k.text(fit(desc, 372), 54, y + 17, { color: sl ? c.text : c.dim });
    k.btn(`slot.load.${i}`, t('slots.load'), 54, y + 28, 64, 16, () => u.loadSlot(i), { enabled: !!sl });
    k.btn(`slot.save.${i}`, t('slots.save'), 122, y + 28, 64, 16, () => u.saveSlot(i), { enabled: inGame });
    k.btn(`slot.del.${i}`, t('slots.delete'), 190, y + 28, 64, 16, () => u.deleteSlot(i), { enabled: !!sl, kind: 'danger' });
  });
  k.btn('slots.close', t('btn.back'), 190, 218, 100, 18, () => { u.st.overlay = null; }, { hot: 'Escape' });
}

// ---------------------------------------------------------------- settings
export function drawSettings(u, inGame) {
  const { k } = u; const c = k.c; const s = u.settings;
  modalBase(u, 60, 14, 360, 242, t('settings.title'));
  const row = (i) => 38 + i * 24;
  const lab = (i, key) => k.text(t(key), 72, row(i) + 2, { color: c.text });
  lab(0, 'settings.lang');
  ['zh', 'en'].forEach((l, i) => k.btn(`set.lang.${l}`, t('lang.' + l), 250 + i * 76, row(0), 72, 18, () => u.setLang(l), { on: getLang() === l }));
  lab(1, 'settings.font');
  [1, 2].forEach((f, i) => k.btn(`set.font.${f}`, t('font.' + f), 250 + i * 76, row(1), 72, 18, () => u.setSetting('fontScale', f), { on: s.fontScale === f }));
  lab(2, 'settings.cvd');
  [false, true].forEach((v, i) => k.btn(`set.cvd.${v}`, t(v ? 'opt.on' : 'opt.off'), 250 + i * 76, row(2), 72, 18, () => u.setSetting('colorblind', v), { on: s.colorblind === v }));
  lab(3, 'settings.motion');
  [false, true].forEach((v, i) => k.btn(`set.motion.${v}`, t(v ? 'opt.on' : 'opt.off'), 250 + i * 76, row(3), 72, 18, () => u.setSetting('reduceMotion', v), { on: s.reduceMotion === v }));
  lab(4, 'settings.volume');
  k.btn('set.vol.down', '-', 250, row(4), 24, 18, () => u.setVolume(s.volume - 0.1));
  k.bar(278, row(4) + 2, 80, 14, s.volume, 'accent', `${Math.round(s.volume * 100)}`);
  k.btn('set.vol.up', '+', 362, row(4), 24, 18, () => u.setVolume(s.volume + 0.1));
  lab(5, 'settings.mute');
  [false, true].forEach((v, i) => k.btn(`set.mute.${v}`, t(v ? 'opt.on' : 'opt.off'), 250 + i * 76, row(5), 72, 18, () => u.setMuted(v), { on: s.muted === v }));
  lab(6, 'settings.tutorial');
  k.btn('set.tut', t('settings.tutorial.replay'), 250, row(6), 148, 18, () => u.replayTutorial());
  if (inGame) {
    k.btn('set.slots', t('title.slots'), 72, 200, 100, 18, () => { u.st.overlay = 'slots'; });
    k.btn('set.title', t('settings.toTitle'), 178, 200, 110, 18, () => u.toTitle(), { kind: 'danger' });
  }
  k.btn('set.close', t('btn.close'), 190, 228, 100, 18, () => u.closeSettings(), { kind: 'primary', hot: 'Escape' });
}

// ---------------------------------------------------------------- idle (between shifts)
export function drawIdle(u, s) {
  const { k } = u; const c = k.c;
  const nrev = s.reviews.filter((r) => r.appealable && !r.appealed).length;
  k.panel(120, 90, 240, 100, { title: t('idle.title', { day: s.clock.day }) });
  k.blocker(120, 90, 240, 100);
  const sh = u.balance.shifts[s.clock.shift]; const nm = t('shift.' + s.clock.shift);
  k.text(t('idle.next', { shift: nm, from: fmtClock(sh.startMin), to: fmtClock(sh.endMin) }), 240, 110, { align: 'c', color: c.text });
  k.btn('btn.startShift', t('btn.startShift'), 140, 130, 200, 26, () => u.act({ type: 'startShift' }), { kind: 'primary', hot: 'Enter' });
  k.btn('idle.reviews', t('idle.reviews', { n: nrev }), 140, 160, 96, 18, () => { u.st.overlay = 'reviews'; }, { enabled: s.reviews.length > 0 });
  k.btn('idle.save', t('slots.save'), 244, 160, 96, 18, () => { u.st.overlay = 'slots'; });
}

// ---------------------------------------------------------------- reviews (appeals)
export function drawReviews(u, s, closable) {
  const { k, M } = u; const c = k.c; const b = u.balance.appeal;
  const revs = [...s.reviews].reverse();
  const per = 4; const pages = Math.max(1, Math.ceil(revs.length / per)); u.st.revPage = clamp(u.st.revPage, 0, pages - 1);
  if (!revs.length) k.text(t('rev.none'), 240, 120, { align: 'c', color: c.dim });
  revs.slice(u.st.revPage * per, u.st.revPage * per + per).forEach((r, i) => {
    const y = 50 + i * 40;
    k.rect(16, y, 448, 36, c.fill2); k.frame(16, y, 448, 36, c.line);
    const od = [...s.orders.history, ...s.orders.active].find((o) => o.id === r.orderId);
    k.text(fit(`${od ? M.merchantName(od.merchantId) : r.orderId}  ${r.delta > 0 ? '+' : ''}${(r.delta / 100).toFixed(2)}`, 300), 22, y + 2, { color: r.delta < 0 ? k.sem('bad') : k.sem('good') });
    const e = r.evidence || {};
    const ev = [e.checked && t('rev.checked'), e.photo && t('rev.photo'), e.reported && t('rev.reported')].filter(Boolean).join(' ') || t('rev.noEvidence');
    k.text(fit(ev, 300), 22, y + 18, { color: c.dim });
    const p = Math.round(100 * Math.min(1, b.base + (e.checked ? b.checked : 0) + (e.photo ? b.photo : 0) + (e.reported ? b.reported : 0)));
    k.btn(`rev.appeal.${i}`, r.appealed ? t('rev.done') : t('rev.appeal', { p }), 360, y + 8, 98, 20, () => u.act({ type: 'appeal', reviewId: r.id }), { enabled: r.appealable && !r.appealed });
  });
  if (pages > 1) {
    k.btn('rev.prev', '<', 16, 212, 30, 18, () => { u.st.revPage--; }, { enabled: u.st.revPage > 0 });
    k.text(`${u.st.revPage + 1}/${pages}`, 240, 214, { align: 'c', color: c.dim });
    k.btn('rev.next', '>', 434, 212, 30, 18, () => { u.st.revPage++; }, { enabled: u.st.revPage < pages - 1 });
  }
  if (closable) k.btn('rev.close', t('btn.back'), 190, 236, 100, 20, () => { u.st.overlay = null; }, { hot: 'Escape' });
}
export function drawReviewsOverlay(u, s) { modalBase(u, 8, 8, 464, 254, t('rev.title')); drawReviews(u, s, true); }

// ---------------------------------------------------------------- day end
export function drawDayEnd(u, s) {
  const { k, M } = u; const c = k.c; const tab = u.st.dayTab;
  k.rect(0, 0, W, H, c.bg);
  modalBase(u, 8, 8, 464, 254, t('dayend.title', { day: s.clock.day }));
  ['sum', 'shop', 'rev', 'reg'].forEach((id, i) => k.btn(`dayend.tab.${id}`, t('dayend.tab.' + id), 14 + i * 74, 26, 72, 18, () => { u.st.dayTab = id; u.st.shopPage = 0; }, { on: tab === id }));
  k.text(fmtMoney(s.rider.moneyCents), 464, 28, { align: 'r', color: c.accent });
  if (tab === 'sum') {
    const d = u.st.lastDay || {}; const goal = u.balance.season.goalCents;
    const lines = [
      ['dayend.net', fmtMoney(d.netCents ?? 0)], ['dayend.done', String(s.stats.ordersToday)], ['dayend.late', String(s.stats.ordersLate)],
      ['dayend.tips', fmtMoney(s.stats.tipsCents)], ['hud.rating', (s.rider.rating / 100).toFixed(2)], ['dayend.events', String(s.stats.eventsSeen)],
    ];
    lines.forEach(([key, v], i) => { const yy = 54 + Math.floor(i / 2) * 22; const xx = 20 + (i % 2) * 226; k.text(t(key), xx, yy, { color: c.dim }); k.text(v, xx + 210, yy, { align: 'r' }); });
    k.text(t('dayend.goal', { cur: fmtMoney(s.rider.moneyCents), goal: fmtMoney(goal) }), 20, 126, { color: c.text });
    k.bar(20, 142, 440, 16, s.rider.moneyCents / goal, 'accent', `${Math.round((100 * s.rider.moneyCents) / goal)}%`);
    const left = u.balance.season.days - s.clock.day;
    k.text(t('dayend.daysLeft', { n: left }), 20, 166, { color: c.dim });
    k.btn('btn.nextDay', t(left > 0 ? 'btn.nextDay' : 'btn.finish'), 160, 224, 160, 26, () => u.act({ type: 'nextDay' }), { kind: 'primary', hot: 'Enter' });
  } else if (tab === 'shop') {
    drawShop(u, s);
  } else if (tab === 'rev') {
    drawReviews(u, s, false);
  } else {
    drawRegulars(u, s);
  }
  if (tab !== 'sum') k.btn('btn.nextDay2', t('btn.nextDay'), 330, 236, 134, 20, () => u.act({ type: 'nextDay' }), { kind: 'primary' });
  void M;
}

function drawShop(u, s) {
  const { k, M } = u; const c = k.c; const list = [...M.equipment.values()];
  const per = 4; const pages = Math.max(1, Math.ceil(list.length / per)); u.st.shopPage = clamp(u.st.shopPage, 0, pages - 1);
  const owned = new Set(s.rider.equipment);
  list.slice(u.st.shopPage * per, u.st.shopPage * per + per).forEach((e, i) => {
    const y = 50 + i * 40; const has = owned.has(e.id); const locked = e.requires && !owned.has(e.requires);
    k.rect(16, y, 448, 36, c.fill2); k.frame(16, y, 448, 36, c.line);
    k.text(fit(`${tr(e.name)}  ${t('shop.tier', { n: e.tier })}`, 330), 22, y + 2, { color: c.accent });
    k.text(fit(locked ? t('shop.requires', { name: tr(M.equipment.get(e.requires)?.name) }) : tr(e.desc), 330), 22, y + 18, { color: c.dim });
    k.btn(`shop.buy.${i}`, has ? t('shop.owned') : fmtMoney(e.priceCents), 366, y + 8, 92, 20, () => u.act({ type: 'buyEquipment', equipmentId: e.id }), { enabled: !has && !locked && s.rider.moneyCents >= e.priceCents, kind: has ? 'normal' : 'primary' });
  });
  if (pages > 1) {
    k.btn('shop.prev', '<', 16, 212, 30, 18, () => { u.st.shopPage--; }, { enabled: u.st.shopPage > 0 });
    k.text(`${u.st.shopPage + 1}/${pages}`, 240, 214, { align: 'c', color: c.dim });
    k.btn('shop.next', '>', 434, 212, 30, 18, () => { u.st.shopPage++; }, { enabled: u.st.shopPage < pages - 1 });
  }
}

function drawRegulars(u, s) {
  const { k, M } = u; const c = k.c;
  const met = Object.entries(s.regulars).filter(([, v]) => v.met);
  if (!met.length) { k.text(t('reg.none'), 240, 120, { align: 'c', color: c.dim }); return; }
  met.slice(0, 5).forEach(([id, v], i) => {
    const r = M.regulars.get(id); const y = 50 + i * 36;
    k.rect(16, y, 448, 32, c.fill2); k.frame(16, y, 448, 32, c.line);
    k.text(fit(`${r ? tr(r.name) : id}  ${t('reg.chapter', { n: v.chapter })}`, 430), 22, y + 2, { color: c.accent });
    k.text(fit(r ? tr(r.desc) : '', 430), 22, y + 16, { color: c.dim });
  });
}

// ---------------------------------------------------------------- ending
export function drawEnding(u, s) {
  const { k, M } = u; const c = k.c; const e = M.ending(s.ending);
  k.rect(0, 0, W, H, c.bg);
  k.panel(40, 16, 400, 238, { title: t('ending.title') });
  k.blocker(0, 0, W, H, true);
  k.text(e && e.title ? tr(e.title) : t('ending.unknown'), 240, 38, { align: 'c', scale: 2, color: c.accent });
  k.para(e && e.text ? tr(e.text) : '', 60, 74, 360, { scalable: true, maxH: 60 });
  const lines = [
    [t('ending.money'), fmtMoney(s.rider.moneyCents)], [t('hud.rating'), (s.rider.rating / 100).toFixed(2)],
    [t('ending.orders'), String(s.stats.ordersDone)], [t('ending.late'), String(s.stats.ordersLate)],
  ];
  lines.forEach(([a, b], i) => { const yy = 146 + Math.floor(i / 2) * 18; const xx = 60 + (i % 2) * 190; k.text(a, xx, yy, { color: c.dim }); k.text(b, xx + 170, yy, { align: 'r' }); });
  k.btn('ending.again', t('ending.again'), 100, 210, 130, 24, () => u.newGame(), { kind: 'primary', hot: 'Enter' });
  k.btn('ending.title', t('ending.toTitle'), 250, 210, 130, 24, () => u.toTitle());
}

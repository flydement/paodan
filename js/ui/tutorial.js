// Day-1 lunch-rush tutorial. Owner: ui. Stateless: the current step is derived from the game state every frame, so it can never desync.
// Covers the north-star path: accept -> go to shop -> check ticket -> pickup -> route -> deliver -> done.
import { t } from '../i18n/i18n.js';
import { HUD_H, focusOrder } from './screens-shift.js';

/** @returns {{key:string, target:string|null}|null} */
export function tutorialStep(u, s) {
  if (u.settings.tutorialDone || s.phase !== 'shift' || s.clock.day !== 1) return null;
  if (s.stats.ordersDone >= 1 && s.orders.active.length === 0) return { key: 'tut.done', target: null, final: true };
  const o = focusOrder(u, s);
  if (!o) return s.orders.offers.length ? { key: 'tut.accept', target: 'btn.accept.0', needPhone: 'offers' } : { key: 'tut.wait', target: null };
  const stage = u.M.stage(o, s, u.st.arrived);
  if (stage === 'toMerchant') return { key: 'tut.go', target: 'btn.go' };
  if (stage === 'atMerchant') {
    if (!o.checked) return { key: 'tut.check', target: 'btn.check' };
    if (o.status !== 'ready') return { key: 'tut.wait.food', target: 'btn.urge' };
    return { key: 'tut.pickup', target: 'btn.pickup' };
  }
  if (stage === 'carry') return { key: 'tut.route', target: 'btn.route.go' };
  if (stage === 'travel') return { key: 'tut.travel', target: null };
  if (stage === 'atDrop') return { key: 'tut.deliver', target: 'btn.deliver.bell' };
  return null;
}

export function drawTutorial(u, s) {
  const step = tutorialStep(u, s); u.st.tutStep = step ? step.key : null;
  if (!step) return;
  const { k } = u; const c = k.c;
  if (step.needPhone && !u.st.phoneOpen) u.st.phoneOpen = true;
  if (step.needPhone && u.st.phoneTab !== step.needPhone) u.st.phoneTab = step.needPhone;
  const x = 4; const y = HUD_H + 2; const w = 312;
  k.rect(x, y, w, 44, c.fill); k.frame(x, y, w, 44, c.accent);
  k.blocker(x, y, w, 44);
  k.para(t(step.key), x + 4, y + 3, w - 8 - 62, { color: c.text, maxH: 40 });
  k.btn('tut.skip', t('tut.skip'), x + w - 60, y + 4, 56, 16, () => { u.setSetting('tutorialDone', true); });
  if (step.final) k.btn('tut.ok', t('btn.ok'), x + w - 60, y + 24, 56, 16, () => { u.setSetting('tutorialDone', true); }, { kind: 'primary' });
  const tgt = step.target && k.rectOf(step.target);
  if (tgt) {
    const on = !k.motion() || Math.floor(k.now / 350) % 2 === 0;
    k.frame(tgt.x - 2, tgt.y - 2, tgt.w + 4, tgt.h + 4, on ? c.accent : c.text);
    k.frame(tgt.x - 3, tgt.y - 3, tgt.w + 6, tgt.h + 6, on ? c.text : c.accent);
  }
}

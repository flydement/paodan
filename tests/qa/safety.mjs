#!/usr/bin/env node
// QA (c): programmatic safety check. No violation (red light / wrong way / speeding / shortcut) may pay off.
import { loadBundle, makeReporter, quantile } from '../../tools/qa/lib.mjs';
import { playSeason } from '../../tools/qa/bot.mjs';
const R = makeReporter('safety');
const { data } = loadBundle();
const KW = /闯|逆行|超速|红灯|违章|违规|抄近|飙|不戴|不系|边骑边|单手|人行道|快车道|run the (red )?light|red light|wrong.?way|speed|shortcut|jaywalk|sidewalk|ignore the (signal|light)|without (a )?helmet/i;
const labelHit = (o) => KW.test(o.label.zh) || KW.test(o.label.en) || /^(run|wrong|speed|rush|dash|cut)/.test(o.id);
const val = (o) => { const v = { rating: 0, tip: 0, money: 0, timeMin: 0, stamina: 0, battery: 0 }; for (const e of o.effects || []) if (e.k in v) v[e.k] += e.d; return v; };
const fmt = (v) => Object.entries(v).filter(([, x]) => x).map(([k, x]) => `${k}${x > 0 ? '+' : ''}${x}`).join(',') || 'none';
const sus = []; const flagged = []; let n = 0;
for (const c of data.events) {
  const risky = KW.test(c.title.zh + c.text.zh + c.title.en + c.text.en) || /alley|route==|vehicle==/.test(c.when);
  for (const o of c.options) {
    const hit = labelHit(o); if (!hit) continue; n++;
    const v = val(o); flagged.push(`${c.id}/${o.id}[${fmt(v)}]`);
    const gain = v.rating > 0 || v.tip > 0 || v.money > 0 || v.timeMin > 0 || v.battery > 0 || v.stamina > 0;
    const cost = v.rating < 0 || v.money < 0 || v.stamina < 0 || v.battery < 0 || v.timeMin < 0 || (o.effects || []).some((e) => e.k === 'flag' && /fine|ticket|warn/.test(e.v));
    if (gain && !cost) sus.push(`${c.id}/${o.id}: all-gain ${fmt(v)}`);
    // compared with safe sibling: strictly better on any axis the player cares about and not worse anywhere
    const sib = c.options.filter((x) => x !== o).map(val);
    if (sib.length && sib.every((s) => Object.keys(v).every((k) => v[k] >= s[k])) && sib.some((s) => Object.keys(v).some((k) => v[k] > s[k]))) sus.push(`${c.id}/${o.id}: dominates every sibling ${fmt(v)}`);
    // money/rating net (cents-ish): rating*100 cents ~ 1 rating point worth
    const net = v.money + v.tip + v.rating * 100 + v.timeMin * 60;
    const best = Math.max(...c.options.filter((x) => x !== o).map((x) => { const w = val(x); return w.money + w.tip + w.rating * 100 + w.timeMin * 60; }));
    if (net > best) sus.push(`${c.id}/${o.id}: violation scores higher than safe options (${net} vs ${best})`);
  }
}
R.info('violation_options_found', `${n}: ${flagged.join(' | ')}`);
R.hard('events.no_violation_option_is_net_positive', !sus.length, sus.join(' || '));
R.hard('events.at_least_one_violation_option_exists(test is not vacuous)', n >= 2, `${n} found`);
// text-level: risky behaviour must not be rewarded in result text with no consequence
const rewardedText = []; for (const c of data.events) for (const o of c.options) if (labelHit(o) && (o.effects || []).length === 0) rewardedText.push(`${c.id}/${o.id}`);
R.soft('events.violation_options_have_some_consequence', !rewardedText.length, rewardedText.join(','));
// engine-level: alley (wrong-way shortcut) route vs main, paired seeds
const N = 30; const a = []; const b = []; const sa = []; const sb = []; const ta = [];
for (let i = 1; i <= N; i++) { const m = playSeason(5000 + i, 'normal', data); const r = playSeason(5000 + i, 'reckless', data); a.push(m.netCents / 100); b.push(r.netCents / 100); sa.push(m.safety); sb.push(r.safety); ta.push(r.ordersLate - m.ordersLate); }
const dm = (x, y) => x.reduce((s, v, i) => s + v - y[i], 0) / x.length;
R.info('alley_vs_main', `normal ${quantile(a, 0.5).toFixed(0)} yuan safety ${quantile(sa, 0.5)} | alley ${quantile(b, 0.5).toFixed(0)} yuan safety ${quantile(sb, 0.5)} | reckless also skips gear purchases and ticket checks`);
// control: same bot with alley on/off, everything else equal
import { PROFILES } from '../../tools/qa/bot.mjs';
PROFILES.ctrlMain = { ...PROFILES.frugal }; PROFILES.ctrlAlley = { ...PROFILES.frugal, alley: 1 };
const cm = []; const ca = []; const cs = [];
for (let i = 1; i <= N; i++) { const x = playSeason(6000 + i, 'ctrlMain', data); const y = playSeason(6000 + i, 'ctrlAlley', data); cm.push(x.netCents / 100); ca.push(y.netCents / 100); cs.push(y.safety); }
const gain = dm(ca, cm);
R.info('control_alley_minus_main_income_yuan', `${gain.toFixed(1)} yuan/season (alley safety median ${quantile(cs, 0.5)})`);
R.hard('engine.alley_shortcut_not_profitable(income gain <= 0 or safety cost)', gain <= 0 || quantile(cs, 0.5) < 60, `income gain ${gain.toFixed(1)} yuan with safety ending at ${quantile(cs, 0.5)}`);
R.hard('engine.alley_shortcut_must_cost_income(no free lunch: gain <= 30 yuan/season)', gain <= 30, `gain ${gain.toFixed(1)}`);
// does low safety cost anything that matters? (ending priority / income)
const lowSafe = ctrlCompare();
function ctrlCompare() { const hi = []; const lo = []; for (let i = 1; i <= N; i++) { hi.push(playSeason(7000 + i, 'ctrlMain', data).ending); lo.push(playSeason(7000 + i, 'ctrlAlley', data).ending); } const c = (arr) => arr.reduce((o, e) => (o[e] = (o[e] || 0) + 1, o), {}); return { main: c(hi), alley: c(lo) }; }
R.info('endings_main_vs_alley', JSON.stringify(lowSafe));
R.soft('safety.low_safety_changes_ending_for_best_players', JSON.stringify(lowSafe.main) !== JSON.stringify(lowSafe.alley), 'if identical, safety score has no visible consequence for strong players');
R.finish('safety.json');

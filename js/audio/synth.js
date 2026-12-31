// Pure WebAudio synthesis: SFX recipes + chiptune BGM patterns. Owner: ui+audio+i18n.
// Everything takes an (Offline)AudioContext + destination node + start time, so it can be rendered offline for tests.
// No randomness at runtime: noise comes from a seeded LCG buffer.

export const SFX = Object.freeze(['bell', 'ding', 'horn', 'dog', 'rain', 'cash', 'click', 'ebike', 'market']);
export const BGM = Object.freeze(['peak', 'night', 'rest']);

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const noiseCache = new WeakMap();
export function noiseBuffer(ac) {
  let b = noiseCache.get(ac); if (b) return b;
  const len = ac.sampleRate * 2; b = ac.createBuffer(1, len, ac.sampleRate);
  const d = b.getChannelData(0); let s = 12345;
  for (let i = 0; i < len; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
  noiseCache.set(ac, b); return b;
}

/** Oscillator note with attack/decay envelope. o: type, f, f2 (end freq), t, dur, g, a (attack s), detune */
export function tone(ac, dest, o) {
  const osc = ac.createOscillator(); const g = ac.createGain();
  osc.type = o.type || 'square'; osc.frequency.setValueAtTime(o.f, o.t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, o.t + o.dur);
  const a = o.a ?? 0.005; const peak = o.g ?? 0.2;
  g.gain.setValueAtTime(0.0001, o.t); g.gain.linearRampToValueAtTime(peak, o.t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur);
  osc.connect(g); g.connect(dest); osc.start(o.t); osc.stop(o.t + o.dur + 0.02);
}
/** Filtered noise burst. o: t, dur, g, type (filter), f, f2, q, a */
export function noise(ac, dest, o) {
  const src = ac.createBufferSource(); src.buffer = noiseBuffer(ac); src.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = o.type || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1000, o.t); fl.Q.value = o.q ?? 1;
  if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, o.t + o.dur);
  const g = ac.createGain(); const peak = o.g ?? 0.2; const a = o.a ?? 0.003;
  g.gain.setValueAtTime(0.0001, o.t); g.gain.linearRampToValueAtTime(peak, o.t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur);
  src.connect(fl); fl.connect(g); g.connect(dest); src.start(o.t, 0); src.stop(o.t + o.dur + 0.02);
}

/** Schedule one SFX at time t. Returns its length in seconds. */
export function playSfx(ac, dest, name, t = ac.currentTime) {
  switch (name) {
    case 'bell': // doorbell ding-dong
      tone(ac, dest, { type: 'sine', f: 988, t, dur: 0.45, g: 0.3 }); tone(ac, dest, { type: 'triangle', f: 1976, t, dur: 0.3, g: 0.08 });
      tone(ac, dest, { type: 'sine', f: 740, t: t + 0.22, dur: 0.7, g: 0.3 }); tone(ac, dest, { type: 'triangle', f: 1480, t: t + 0.22, dur: 0.4, g: 0.08 });
      return 1;
    case 'ding': // elevator ding
      tone(ac, dest, { type: 'sine', f: 1319, t, dur: 0.9, g: 0.28, a: 0.002 }); tone(ac, dest, { type: 'sine', f: 2637, t, dur: 0.4, g: 0.07, a: 0.002 });
      return 0.9;
    case 'horn':
      tone(ac, dest, { type: 'sawtooth', f: 330, t, dur: 0.38, g: 0.12, a: 0.02 }); tone(ac, dest, { type: 'sawtooth', f: 415, t, dur: 0.38, g: 0.12, a: 0.02 });
      tone(ac, dest, { type: 'square', f: 331, t, dur: 0.38, g: 0.05, a: 0.02 });
      return 0.4;
    case 'dog':
      for (let i = 0; i < 2; i++) { const s = t + i * 0.22; tone(ac, dest, { type: 'sawtooth', f: 620, f2: 260, t: s, dur: 0.13, g: 0.2, a: 0.004 }); noise(ac, dest, { t: s, dur: 0.1, g: 0.14, f: 900, q: 2 }); }
      return 0.5;
    case 'rain':
      noise(ac, dest, { t, dur: 1.6, g: 0.16, type: 'highpass', f: 2500, q: 0.5, a: 0.4 }); noise(ac, dest, { t, dur: 1.6, g: 0.1, type: 'bandpass', f: 6000, q: 0.7, a: 0.4 });
      return 1.7;
    case 'cash': // ka-ching ding-dong
      noise(ac, dest, { t, dur: 0.04, g: 0.12, f: 4000, q: 1 });
      tone(ac, dest, { type: 'square', f: 1319, t: t + 0.02, dur: 0.14, g: 0.1 }); tone(ac, dest, { type: 'square', f: 1760, t: t + 0.12, dur: 0.5, g: 0.1 });
      tone(ac, dest, { type: 'sine', f: 3520, t: t + 0.12, dur: 0.3, g: 0.05 });
      return 0.7;
    case 'click': // keyboard key
      noise(ac, dest, { t, dur: 0.025, g: 0.2, f: 3200, q: 1.5, a: 0.001 }); tone(ac, dest, { type: 'square', f: 900, f2: 500, t, dur: 0.03, g: 0.08, a: 0.001 });
      return 0.05;
    case 'ebike': // power-up whine + motor
      tone(ac, dest, { type: 'sawtooth', f: 70, f2: 240, t, dur: 0.6, g: 0.12, a: 0.05 }); tone(ac, dest, { type: 'sine', f: 380, f2: 1100, t, dur: 0.6, g: 0.07, a: 0.05 });
      noise(ac, dest, { t, dur: 0.6, g: 0.05, type: 'lowpass', f: 600, f2: 2000, q: 0.7, a: 0.1 });
      return 0.65;
    case 'market': { // crowd murmur: three drifting band-passed noise voices + a few blips
      for (let i = 0; i < 3; i++) noise(ac, dest, { t: t + i * 0.3, dur: 1.4, g: 0.07, type: 'bandpass', f: 500 + i * 330, f2: 700 + i * 250, q: 1.2, a: 0.3 });
      [0.1, 0.55, 1.0].forEach((d, i) => tone(ac, dest, { type: 'triangle', f: 520 + i * 90, f2: 600 + i * 70, t: t + d, dur: 0.12, g: 0.05 }));
      return 2;
    }
    default: return 0;
  }
}

// ------------------------------------------------------------------ BGM
// Patterns: 16 steps per bar, tokens are semitone offsets from `root` ('.' rest). Bass/chord are per bar.
const P = (s) => s.trim().split(/\s+/).map((x) => (x === '.' ? null : Number(x)));
export const TRACKS = {
  peak: { bpm: 148, root: 72, bars: 4, lead: { type: 'square', g: 0.07, len: 0.8 }, arp: { type: 'square', g: 0.035 }, bass: { type: 'triangle', g: 0.2 }, drums: 'drive',
    bassNotes: [36, 33, 29, 31], chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]],
    melody: [P('4 . 7 . 9 7 4 . 7 . 12 . 9 7 4 .'), P('4 . 9 . 12 9 4 . 9 . 11 9 7 . 4 .'), P('5 . 9 . 12 . 9 5 9 . 14 12 9 . 5 .'), P('7 . 11 . 14 . 11 7 11 . 12 . 11 9 7 .')] },
  night: { bpm: 96, root: 69, bars: 4, lead: { type: 'triangle', g: 0.13, len: 1.6 }, arp: { type: 'square', g: 0.02 }, bass: { type: 'triangle', g: 0.2 }, drums: 'soft', swing: 0.12,
    bassNotes: [33, 29, 36, 31], chords: [[0, 3, 7], [-4, 0, 3], [-9, -5, -2], [-2, 2, 5]],
    melody: [P('7 . . 10 . . 12 . 10 . . . 7 . . .'), P('5 . . 8 . . 12 . 8 . . . 5 . . .'), P('4 . . 7 . . 12 . 11 . 7 . 4 . . .'), P('2 . . 5 . . 9 . 7 . . . 5 . 2 .')] },
  rest: { bpm: 72, root: 72, bars: 4, lead: { type: 'sine', g: 0.14, len: 2 }, arp: { type: 'triangle', g: 0.06 }, bass: { type: 'sine', g: 0.2 }, drums: null,
    bassNotes: [36, 41, 33, 31], chords: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [-5, -1, 2]],
    melody: [P('4 . . . 7 . . . 9 . . . 7 . . .'), P('9 . . . 12 . . . 9 . . . 5 . . .'), P('4 . . . 9 . . . 7 . . . 4 . . .'), P('2 . . . 7 . . . 11 . . . 7 . . .')] },
};

/** Schedule BGM steps [from, from+count) of `track`; step 0 plays at t0. Returns end time. */
export function scheduleBgm(ac, dest, track, from, count, t0) {
  const T = TRACKS[track]; const sixteenth = 60 / T.bpm / 4; const total = T.bars * 16;
  for (let n = 0; n < count; n++) {
    const step = (from + n) % total; const bar = Math.floor(step / 16); const i = step % 16;
    const swing = T.swing && i % 2 === 1 ? T.swing * sixteenth : 0;
    const t = t0 + n * sixteenth + swing;
    const m = T.melody[bar][i];
    if (m != null) tone(ac, dest, { type: T.lead.type, f: mtof(T.root + m), t, dur: sixteenth * 2 * (T.lead.len || 1), g: T.lead.g, a: 0.008 });
    if (i % 2 === 0 || T.drums === 'drive') { // arpeggio
      const ch = T.chords[bar]; const nt = ch[(i >> (T.drums === 'drive' ? 0 : 1)) % ch.length];
      if (i % (T.drums === 'drive' ? 1 : 4) === 0 || T.drums === 'drive') tone(ac, dest, { type: T.arp.type, f: mtof(T.root - 12 + nt), t, dur: sixteenth * 1.4, g: T.arp.g, a: 0.004 });
    }
    if (i === 0 || i === 8 || (T.drums === 'drive' && (i === 6 || i === 14))) tone(ac, dest, { type: T.bass.type, f: mtof(T.bassNotes[bar]), t, dur: sixteenth * (i === 6 || i === 14 ? 1.5 : 7), g: T.bass.g, a: 0.006 });
    if (T.drums) {
      const drive = T.drums === 'drive';
      if (i % 4 === 0 && (drive || i % 8 === 0)) tone(ac, dest, { type: 'sine', f: 140, f2: 45, t, dur: 0.14, g: drive ? 0.3 : 0.2, a: 0.002 });
      if (i === 4 || i === 12) noise(ac, dest, { t, dur: drive ? 0.12 : 0.09, g: drive ? 0.12 : 0.06, type: 'highpass', f: 1500, q: 0.5 });
      if (i % 2 === 0) noise(ac, dest, { t, dur: 0.04, g: drive ? 0.05 : 0.03, type: 'highpass', f: 7000, q: 0.5, a: 0.001 });
    }
  }
  return t0 + count * sixteenth;
}
export const stepSeconds = (track) => 60 / TRACKS[track].bpm / 4;
export const trackSteps = (track) => TRACKS[track].bars * 16;

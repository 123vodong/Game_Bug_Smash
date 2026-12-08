// Procedural WebAudio Adaptive BGM engine for Bug Smash.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// Zero external audio files, zero per-note AudioBuffer allocations.
// Composed in D minor Dorian cyber-office synthwave with vertical stem layering:
//   [padGain, bassGain, drumGain, leadGain] -> moodFilter (lowpass) -> outGain -> AudioSynth.getBus('music')
// Tempo-locked at 108 BPM across laning / skirmish / teamfight (96 BPM lobby, 116 BPM crunch, 124 BPM boss, D-major victory).

import { AudioSynth } from './AudioSynth.js';

const SCHED_INTERVAL_MS = 40;
const LOOKAHEAD_SEC = 0.12;
const STEM_FADE_TC = 0.75;
const DEAD_ATTENUATION = 0.631; // -4 dB
const DEAD_CUTOFF_HZ = 420;
const END_FADE_SEC = 0.35;
const HARD_MAX_OSC = 5;

const STATES = {
  idle:      { bpm: 96,  cutoff: 560,  pad: 0.42, bass: 0.00, drum: 0.00, lead: 0.00, maxOsc: 2, bassCut: 420 },
  lobby:     { bpm: 96,  cutoff: 620,  pad: 0.56, bass: 0.00, drum: 0.00, lead: 0.00, maxOsc: 2, bassCut: 420 },
  laning:    { bpm: 108, cutoff: 1020, pad: 0.50, bass: 0.48, drum: 0.26, lead: 0.00, maxOsc: 3, bassCut: 520 },
  skirmish:  { bpm: 108, cutoff: 1480, pad: 0.44, bass: 0.68, drum: 0.58, lead: 0.00, maxOsc: 4, bassCut: 760 },
  teamfight: { bpm: 108, cutoff: 2800, pad: 0.42, bass: 0.78, drum: 0.78, lead: 0.52, maxOsc: 5, bassCut: 980 },
  crunch:    { bpm: 116, cutoff: 3200, pad: 0.44, bass: 0.85, drum: 0.86, lead: 0.60, maxOsc: 5, bassCut: 1120 },
  boss:      { bpm: 124, cutoff: 3600, pad: 0.40, bass: 0.88, drum: 0.90, lead: 0.68, maxOsc: 5, bassCut: 1280 },
  victory:   { bpm: 108, cutoff: 2600, pad: 0.54, bass: 0.42, drum: 0.18, lead: 0.56, maxOsc: 5, bassCut: 740 },
  ended:     { bpm: 108, cutoff: 760,  pad: 0.00, bass: 0.00, drum: 0.00, lead: 0.00, maxOsc: 0, bassCut: 420 },
};

// 4-bar D minor Dorian progression: Dm9 -> G9 (raised 6th B) -> Fmaj7 -> Am7/C
const BARS = [
  {
    pad: [146.83, 220.00], // D3 + A3
    bassRoot: 73.42,       // D2
    bassTurn: 87.31,       // F2
    arp: [293.66, 349.23, 440.00, 523.25, 587.33, 523.25, 440.00, 0, 349.23, 440.00, 523.25, 659.25, 587.33, 440.00, 349.23, 0],
  },
  {
    pad: [196.00, 246.94], // G3 + B3 (Dorian signature)
    bassRoot: 98.00,       // G2
    bassTurn: 110.00,      // A2
    arp: [392.00, 493.88, 587.33, 698.46, 587.33, 493.88, 392.00, 0, 440.00, 493.88, 587.33, 783.99, 698.46, 587.33, 493.88, 0],
  },
  {
    pad: [174.61, 261.63], // F3 + C4
    bassRoot: 87.31,       // F2
    bassTurn: 98.00,       // G2
    arp: [349.23, 440.00, 523.25, 659.25, 523.25, 440.00, 349.23, 0, 392.00, 440.00, 523.25, 659.25, 587.33, 523.25, 440.00, 0],
  },
  {
    pad: [220.00, 261.63], // A3 + C4
    bassRoot: 110.00,      // A2
    bassTurn: 130.81,      // C3
    arp: [440.00, 523.25, 659.25, 783.99, 659.25, 523.25, 440.00, 0, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 440.00, 392.00],
  },
];

// 4-bar D major victory resolution progression: Dmaj9 -> Gmaj7 -> A6 -> Dmaj7
const VICTORY_BARS = [
  {
    pad: [146.83, 220.00], // D3 + A3
    bassRoot: 73.42,       // D2
    bassTurn: 92.50,       // F#2
    arp: [293.66, 369.99, 440.00, 587.33, 0, 440.00, 587.33, 739.99, 0, 587.33, 440.00, 369.99, 587.33, 0, 0, 0],
  },
  {
    pad: [196.00, 246.94], // G3 + B3
    bassRoot: 98.00,       // G2
    bassTurn: 110.00,      // A2
    arp: [392.00, 493.88, 587.33, 739.99, 0, 587.33, 739.99, 783.99, 0, 587.33, 493.88, 392.00, 587.33, 0, 0, 0],
  },
  {
    pad: [220.00, 277.18], // A3 + C#4
    bassRoot: 110.00,      // A2
    bassTurn: 123.47,      // B2
    arp: [440.00, 554.37, 659.25, 880.00, 0, 659.25, 739.99, 880.00, 0, 659.25, 554.37, 440.00, 659.25, 0, 0, 0],
  },
  {
    pad: [293.66, 369.99], // D4 + F#4 (bright tonic resolution)
    bassRoot: 73.42,       // D2
    bassTurn: 146.83,      // D3
    arp: [587.33, 739.99, 880.00, 1174.66, 0, 880.00, 739.99, 587.33, 0, 0, 587.33, 739.99, 880.00, 0, 0, 0],
  },
];

// Syncopated 16th-note bass rhythm multipliers (0 = rest, 1 = root, 1.5 = fifth, 2 = octave)
const BASS_CALM =   [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0];
const BASS_ACTIVE = [1, 0, 1, 2, 0, 0, 1, 0, 1, 0, 1.5, 0, 1, 0, 2, 0];
const BASS_BOSS =   [1, 1, 0, 2, 1, 0, 1.5, 1, 1, 1, 0, 2, 1, 1.5, 2, 0];

let started = false;
let state = 'idle';
let deadMuffled = false;

let graphCtx = null;
let padGain = null;
let bassGain = null;
let drumGain = null;
let leadGain = null;
let bassFilter = null;
let leadFilter = null;
let moodFilter = null;
let outGain = null;

let schedTimer = null;
let nextNoteTime = 0;
let stepIndex = 0;
let activeOscs = 0;

let unsubVis = null;
let unsubMix = null;

function specOf(st) {
  return STATES[st] || STATES.idle;
}

function isAudibleNow() {
  if (!started || state === 'ended') return false;
  if (AudioSynth.isMuted() || AudioSynth.isHidden()) return false;
  if (AudioSynth.getBusVolume('music') <= 0.005) return false;
  if (AudioSynth.getBusVolume('master') <= 0.005) return false;
  return true;
}

function ensureGraph() {
  const c = AudioSynth.getContext();
  const bus = AudioSynth.getBus('music');
  if (!c || !bus) return null;
  if (graphCtx === c && outGain) return c;

  disconnectGraph();
  graphCtx = c;
  const now = c.currentTime;
  const sp = specOf(state);

  outGain = c.createGain();
  outGain.gain.setValueAtTime(0.0001, now);

  moodFilter = c.createBiquadFilter();
  moodFilter.type = 'lowpass';
  moodFilter.Q.setValueAtTime(0.85, now);
  moodFilter.frequency.setValueAtTime(deadMuffled ? DEAD_CUTOFF_HZ : sp.cutoff, now);

  padGain = c.createGain();
  padGain.gain.setValueAtTime(Math.max(0.0001, sp.pad), now);

  bassGain = c.createGain();
  bassGain.gain.setValueAtTime(Math.max(0.0001, sp.bass), now);

  drumGain = c.createGain();
  drumGain.gain.setValueAtTime(Math.max(0.0001, sp.drum), now);

  leadGain = c.createGain();
  leadGain.gain.setValueAtTime(Math.max(0.0001, sp.lead), now);

  bassFilter = c.createBiquadFilter();
  bassFilter.type = 'lowpass';
  bassFilter.Q.setValueAtTime(1.5, now);
  bassFilter.frequency.setValueAtTime(sp.bassCut, now);

  leadFilter = c.createBiquadFilter();
  leadFilter.type = 'lowpass';
  leadFilter.Q.setValueAtTime(1.8, now);
  leadFilter.frequency.setValueAtTime(2200, now);

  padGain.connect(moodFilter);
  bassFilter.connect(bassGain);
  bassGain.connect(moodFilter);
  drumGain.connect(moodFilter);
  leadFilter.connect(leadGain);
  leadGain.connect(moodFilter);

  moodFilter.connect(outGain);
  outGain.connect(bus);

  return c;
}

function disconnectGraph() {
  const nodes = [padGain, bassGain, drumGain, leadGain, bassFilter, leadFilter, moodFilter, outGain];
  for (let i = 0; i < nodes.length; i++) {
    try { nodes[i]?.disconnect(); } catch {}
  }
  padGain = null;
  bassGain = null;
  drumGain = null;
  leadGain = null;
  bassFilter = null;
  leadFilter = null;
  moodFilter = null;
  outGain = null;
  graphCtx = null;
}

function rampParam(param, target, tcSec, c) {
  if (!param || !c) return;
  const now = c.currentTime;
  const val = Math.max(0.0001, target);
  try {
    const cur = Number.isFinite(param.value) ? param.value : val;
    param.cancelScheduledValues(now);
    param.setValueAtTime(cur, now);
    param.setTargetAtTime(val, now, Math.max(0.01, tcSec));
  } catch {}
}

function applyMixTargets(immediate = false) {
  const c = graphCtx;
  if (!c || !outGain) return;
  const sp = specOf(state);
  const stemTc = immediate ? 0.04 : STEM_FADE_TC;

  rampParam(padGain.gain, sp.pad, stemTc, c);
  rampParam(bassGain.gain, sp.bass, stemTc, c);
  rampParam(drumGain.gain, sp.drum, stemTc, c);
  rampParam(leadGain.gain, sp.lead, stemTc, c);
  rampParam(bassFilter.frequency, sp.bassCut, immediate ? 0.04 : 0.45, c);

  const filterTarget = deadMuffled ? DEAD_CUTOFF_HZ : sp.cutoff;
  const filterTc = immediate ? 0.04 : (deadMuffled ? 0.22 : 0.45);
  rampParam(moodFilter.frequency, filterTarget, filterTc, c);

  if (state === 'ended') {
    const now = c.currentTime;
    try {
      const cur = Math.max(0.0001, outGain.gain.value);
      outGain.gain.cancelScheduledValues(now);
      outGain.gain.setValueAtTime(cur, now);
      outGain.gain.exponentialRampToValueAtTime(0.0001, now + END_FADE_SEC);
      outGain.gain.setValueAtTime(0, now + END_FADE_SEC + 0.02);
    } catch {}
  } else {
    const outTarget = deadMuffled ? DEAD_ATTENUATION : 1.0;
    rampParam(outGain.gain, outTarget, immediate ? 0.08 : (deadMuffled ? 0.25 : 0.45), c);
  }
}

function trackOsc(osc, cleanupNodes) {
  activeOscs++;
  osc.onended = () => {
    activeOscs = Math.max(0, activeOscs - 1);
    try { osc.disconnect(); } catch {}
    for (let i = 0; i < cleanupNodes.length; i++) {
      try { cleanupNodes[i].disconnect(); } catch {}
    }
  };
}

function canSpawnOsc(maxOsc) {
  return activeOscs < Math.min(HARD_MAX_OSC, maxOsc);
}

// ----------------------------------------------------------------- stem voices

function triggerPadBar(c, t, bar, barDur, maxOsc) {
  const dur = Math.max(0.4, barDur - 0.06);
  const att = Math.min(0.28, dur * 0.25);
  const detunes = [-5, 5];

  for (let i = 0; i < 2; i++) {
    if (!canSpawnOsc(maxOsc)) break;
    const freq = bar.pad[i];
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.setValueAtTime(detunes[i], t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.085, t + att);
    g.gain.setTargetAtTime(0.062, t + att, 0.35);
    g.gain.setValueAtTime(0.062, t + dur - 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    g.connect(padGain);
    trackOsc(osc, [g]);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

function triggerBassStep(c, t, bar, barStep, stepDur, mode, maxOsc) {
  const pattern = mode === 'boss' ? BASS_BOSS : (mode === 'active' ? BASS_ACTIVE : BASS_CALM);
  const mul = pattern[barStep];
  if (!mul || !canSpawnOsc(maxOsc)) return;

  const baseFreq = (barStep >= 12) ? bar.bassTurn : bar.bassRoot;
  const freq = baseFreq * mul;
  const activeMode = mode === 'active' || mode === 'boss';
  const dur = mode === 'boss' ? stepDur * 0.74 : (activeMode ? stepDur * 0.82 : stepDur * 1.65);

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = activeMode ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(freq, t);

  const peak = mode === 'boss' ? 0.12 : (activeMode ? 0.115 : 0.105);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(g);
  g.connect(bassFilter);
  trackOsc(osc, [g]);
  osc.start(t);
  osc.stop(t + dur + 0.015);
}

function triggerKick(c, t, gainMul, maxOsc) {
  if (!canSpawnOsc(maxOsc)) return;
  const dur = 0.13;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(126, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.095);

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.16 * gainMul, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(g);
  g.connect(drumGain);
  trackOsc(osc, [g]);
  osc.start(t);
  osc.stop(t + dur + 0.015);
}

function triggerNoisePerc(c, t, pink, filterType, freq, q, dur, peak) {
  const buf = AudioSynth.getNoiseBuffer(pink);
  if (!buf) return;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const flt = c.createBiquadFilter();
  flt.type = filterType;
  flt.frequency.setValueAtTime(freq, t);
  flt.Q.setValueAtTime(q, t);

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(flt);
  flt.connect(g);
  g.connect(drumGain);

  src.onended = () => {
    try { src.disconnect(); } catch {}
    try { flt.disconnect(); } catch {}
    try { g.disconnect(); } catch {}
  };

  src.start(t, Math.random() * 1.2);
  src.stop(t + dur + 0.02);
}

function triggerDrumsStep(c, t, barIdx, barStep, st, maxOsc) {
  const isBoss = st === 'boss';
  const intense = st === 'teamfight' || st === 'crunch' || isBoss;
  const skirmish = st === 'skirmish';

  // Kick (1 osc, skirmish + teamfight + crunch + boss)
  if (skirmish) {
    if (barStep === 0 || barStep === 8 || (barIdx === 3 && barStep === 10)) {
      triggerKick(c, t, 0.9, maxOsc);
    }
  } else if (intense) {
    const bossDouble = isBoss && (barStep === 14 || (barIdx % 2 === 1 && barStep === 6));
    if (barStep === 0 || barStep === 4 || barStep === 8 || barStep === 12 || bossDouble || (barIdx === 3 && barStep === 14)) {
      triggerKick(c, t, isBoss ? 1.05 : 1.0, maxOsc);
    }
  }

  // Snare (0 osc — pink noise snap on beats 2 & 4)
  if ((skirmish || intense) && (barStep === 4 || barStep === 12)) {
    triggerNoisePerc(c, t, true, 'bandpass', isBoss ? 1900 : 1700, 1.15, 0.092, intense ? 0.095 : 0.075);
  }

  // Mechanical keyboard / cyber hi-hat tick (0 osc — white noise)
  if (st === 'laning' || st === 'victory') {
    if (barStep % 4 === 2) {
      triggerNoisePerc(c, t, false, 'highpass', st === 'victory' ? 6800 : 5800, 1.0, 0.024, st === 'victory' ? 0.032 : 0.042);
    }
  } else if (skirmish) {
    if (barStep % 2 === 0) {
      const accent = barStep % 4 === 2 ? 0.056 : 0.032;
      triggerNoisePerc(c, t, false, 'highpass', 6200, 1.1, 0.028, accent);
    }
  } else if (intense) {
    const accent = barStep % 4 === 2 ? 0.064 : (barStep % 2 === 0 ? 0.04 : 0.022);
    triggerNoisePerc(c, t, false, 'highpass', isBoss ? 7200 : 6600, 1.2, 0.026, accent);
  }
}

function triggerLeadStep(c, t, bar, barStep, stepDur, mode, maxOsc) {
  const freq = bar.arp[barStep];
  if (!freq || !canSpawnOsc(maxOsc)) return;

  const dur = mode === 'victory' ? stepDur * 1.15 : stepDur * 0.68;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = (mode === 'crunch' || mode === 'boss') ? 'sawtooth' : (mode === 'victory' ? 'sine' : 'triangle');
  osc.frequency.setValueAtTime(freq, t);

  const peak = mode === 'boss' ? 0.076 : (mode === 'crunch' ? 0.072 : (mode === 'victory' ? 0.068 : 0.064));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(g);
  g.connect(leadFilter);
  trackOsc(osc, [g]);
  osc.start(t);
  osc.stop(t + dur + 0.015);
}

/** One-shot bright D-major resolution stinger played when transitioning into 'victory'. */
function triggerVictoryStinger(c) {
  if (!c || !leadFilter || !isAudibleNow() || c.state !== 'running') return;
  const notes = [293.66, 369.99, 440.00, 587.33]; // D4 - F#4 - A4 - D5
  const baseT = c.currentTime + 0.02;
  for (let i = 0; i < notes.length; i++) {
    if (!canSpawnOsc(HARD_MAX_OSC)) break;
    const t0 = baseT + i * 0.075;
    const dur = 0.55 + (i === notes.length - 1 ? 0.35 : 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(notes[i], t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.058, t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(leadFilter);
    trackOsc(osc, [g]);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
}

// ----------------------------------------------------------------- scheduler

function scheduleStep(c, step, t) {
  const sp = specOf(state);
  if (sp.maxOsc <= 0) return;

  const stepDur = 60 / sp.bpm / 4;
  const bars = state === 'victory' ? VICTORY_BARS : BARS;
  const barIdx = Math.floor(step / 16) % bars.length;
  const barStep = step % 16;
  const bar = bars[barIdx];

  if (barStep === 0 && sp.pad > 0.001) {
    triggerPadBar(c, t, bar, stepDur * 16, sp.maxOsc);
  }
  if (sp.bass > 0.001) {
    const bassMode = state === 'boss'
      ? 'boss'
      : ((state === 'skirmish' || state === 'teamfight' || state === 'crunch') ? 'active' : 'calm');
    triggerBassStep(c, t, bar, barStep, stepDur, bassMode, sp.maxOsc);
  }
  if (sp.drum > 0.001) {
    triggerDrumsStep(c, t, barIdx, barStep, state, sp.maxOsc);
  }
  if (sp.lead > 0.001 && (state === 'teamfight' || state === 'crunch' || state === 'boss' || state === 'victory')) {
    triggerLeadStep(c, t, bar, barStep, stepDur, state, sp.maxOsc);
  }
}

function tick() {
  if (!isAudibleNow()) {
    haltScheduler();
    return;
  }
  const c = ensureGraph();
  if (!c || c.state !== 'running') {
    if (c) nextNoteTime = c.currentTime + 0.05;
    return;
  }

  const now = c.currentTime;
  if (nextNoteTime < now - 0.18) {
    nextNoteTime = now + 0.04;
  }

  const sp = specOf(state);
  const stepDur = 60 / sp.bpm / 4;
  let guard = 0;
  while (nextNoteTime < now + LOOKAHEAD_SEC && guard < 8) {
    scheduleStep(c, stepIndex, nextNoteTime);
    nextNoteTime += stepDur;
    stepIndex = (stepIndex + 1) % (BARS.length * 16);
    guard++;
  }
}

function startScheduler() {
  if (schedTimer || !isAudibleNow()) return;
  const c = ensureGraph();
  if (!c) return;
  nextNoteTime = c.currentTime + 0.05;
  applyMixTargets(false);
  schedTimer = setInterval(tick, SCHED_INTERVAL_MS);
  tick();
}

function haltScheduler() {
  if (schedTimer) {
    clearInterval(schedTimer);
    schedTimer = null;
  }
}

function syncLifecycle() {
  if (isAudibleNow()) {
    startScheduler();
  } else {
    haltScheduler();
  }
}

function ensureSubscriptions() {
  if (!unsubVis) {
    unsubVis = AudioSynth.onVisibilityChange((isHiddenNow) => {
      if (isHiddenNow) {
        haltScheduler();
      } else {
        syncLifecycle();
      }
    });
  }
  if (!unsubMix) {
    unsubMix = AudioSynth.onMixChange(() => {
      syncLifecycle();
    });
  }
}

// ----------------------------------------------------------------- public API

export const AudioMusic = {
  start(initialState = null) {
    if (initialState && STATES[initialState]) {
      state = initialState;
    } else if (state === 'ended') {
      state = 'lobby';
    }
    started = true;
    ensureSubscriptions();
    const c = ensureGraph();
    if (c) {
      applyMixTargets(true);
    }
    syncLifecycle();
  },

  stop() {
    started = false;
    haltScheduler();
    if (graphCtx && outGain) {
      const now = graphCtx.currentTime;
      try {
        const cur = Math.max(0.0001, outGain.gain.value);
        outGain.gain.cancelScheduledValues(now);
        outGain.gain.setValueAtTime(cur, now);
        outGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        outGain.gain.setValueAtTime(0, now + 0.20);
      } catch {}
    }
  },

  setState(nextState) {
    const key = STATES[nextState] ? nextState : 'idle';
    const prev = state;
    state = key;

    if (key === 'ended') {
      haltScheduler();
      applyMixTargets(false);
      return;
    }

    if (started) {
      ensureSubscriptions();
      const c = ensureGraph();
      applyMixTargets(prev === 'ended');
      syncLifecycle();
      if (key === 'victory' && prev !== 'victory' && c) {
        triggerVictoryStinger(c);
      }
    }
  },

  getState() {
    return state;
  },

  getValidStates() {
    return Object.keys(STATES);
  },

  setDeadMuffle(isDead) {
    const next = !!isDead;
    if (deadMuffled === next) return;
    deadMuffled = next;
    applyMixTargets(false);
  },

  dispose() {
    started = false;
    deadMuffled = false;
    state = 'idle';
    stepIndex = 0;
    activeOscs = 0;
    haltScheduler();
    if (unsubVis) { unsubVis(); unsubVis = null; }
    if (unsubMix) { unsubMix(); unsubMix = null; }
    disconnectGraph();
  },
};

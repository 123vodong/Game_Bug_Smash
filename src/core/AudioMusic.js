// Procedural WebAudio Adaptive BGM engine for Bug Smash.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// Zero external audio files, zero per-note AudioBuffer allocations.
// Composed in D minor Dorian cyber-office synthwave with a 16-bar A/B/C/B phrase
// architecture (~35.6s full cycle at 108 BPM) and vertical stem layering:
//   [padGain, bassGain, drumGain, leadGain] -> moodFilter (lowpass) -> outGain -> AudioSynth.getBus('music')
// Combat state & BPM transitions (laning / skirmish / teamfight / crunch / boss) are
// bar-quantized with transition fills/risers and 3.5s hold hysteresis to prevent boundary thrash.

import { AudioSynth } from './AudioSynth.js';

const SCHED_INTERVAL_MS = 40;
const LOOKAHEAD_SEC = 0.12;
const STEM_FADE_TC = 0.75;
const DEAD_ATTENUATION = 0.631; // -4 dB
const DEAD_CUTOFF_HZ = 420;
const END_FADE_SEC = 0.35;
const HARD_MAX_OSC = 10;
const HOLD_HYSTERESIS_MS = 3500;

const STATES = {
  idle:      { bpm: 96,  cutoff: 560,  pad: 0.42, bass: 0.00, drum: 0.00, lead: 0.00, maxOsc: 3,  bassCut: 420 },
  lobby:     { bpm: 96,  cutoff: 620,  pad: 0.56, bass: 0.00, drum: 0.00, lead: 0.00, maxOsc: 4,  bassCut: 420 },
  laning:    { bpm: 108, cutoff: 1020, pad: 0.50, bass: 0.48, drum: 0.26, lead: 0.00, maxOsc: 6,  bassCut: 520 },
  skirmish:  { bpm: 108, cutoff: 1480, pad: 0.44, bass: 0.68, drum: 0.58, lead: 0.00, maxOsc: 7,  bassCut: 760 },
  teamfight: { bpm: 108, cutoff: 2800, pad: 0.42, bass: 0.78, drum: 0.78, lead: 0.52, maxOsc: 9,  bassCut: 980 },
  crunch:    { bpm: 116, cutoff: 3200, pad: 0.44, bass: 0.85, drum: 0.86, lead: 0.60, maxOsc: 10, bassCut: 1120 },
  boss:      { bpm: 124, cutoff: 3600, pad: 0.40, bass: 0.88, drum: 0.90, lead: 0.68, maxOsc: 10, bassCut: 1280 },
  victory:   { bpm: 108, cutoff: 2600, pad: 0.54, bass: 0.42, drum: 0.18, lead: 0.56, maxOsc: 10, bassCut: 740 },
  ended:     { bpm: 108, cutoff: 760,  pad: 0.00, bass: 0.00, drum: 0.00, lead: 0.00, maxOsc: 0,  bassCut: 420 },
};

const COMBAT_RANK = {
  laning: 1,
  skirmish: 2,
  teamfight: 3,
  crunch: 4,
  boss: 5,
};

function isCombatState(st) {
  return Object.prototype.hasOwnProperty.call(COMBAT_RANK, st);
}

// 16-bar D minor Dorian A / B / C / B' phrase progression:
//   A  (0-3):   Dm9  -> G9 (Dorian B) -> Fmaj7 -> Am7/C
//   B  (4-7):   Dm7  -> Cadd9         -> G/B   -> Asus4
//   C  (8-11):  Bbmaj7 -> C6          -> Dm9   -> G9/Em7 (dramatic bridge)
//   B' (12-15): Dm9 (high) -> Cadd9   -> Fmaj7 -> A7sus4 (climactic resolution)
const BARS = [
  // ---- Section A (Bars 0-3): Core Cyber-Office Dorian Groove ----
  {
    section: 'A', vel: 0.94, fill: '',
    pad: [146.83, 220.00, 329.63], // D3 + A3 (+ E4 color)
    bassRoot: 73.42,               // D2
    bassTurn: 87.31,               // F2
    arp: [293.66, 349.23, 440.00, 523.25, 587.33, 523.25, 440.00, 0, 349.23, 440.00, 523.25, 659.25, 587.33, 440.00, 349.23, 0],
  },
  {
    section: 'A', vel: 0.98, fill: '',
    pad: [196.00, 246.94, 329.63], // G3 + B3 (+ E4 Dorian shimmer)
    bassRoot: 98.00,               // G2
    bassTurn: 110.00,              // A2
    arp: [392.00, 493.88, 587.33, 698.46, 587.33, 493.88, 392.00, 0, 440.00, 493.88, 587.33, 783.99, 698.46, 587.33, 493.88, 0],
  },
  {
    section: 'A', vel: 0.96, fill: '',
    pad: [174.61, 261.63, 329.63], // F3 + C4 (+ E4)
    bassRoot: 87.31,               // F2
    bassTurn: 98.00,               // G2
    arp: [349.23, 440.00, 523.25, 659.25, 523.25, 440.00, 349.23, 0, 392.00, 440.00, 523.25, 659.25, 587.33, 523.25, 440.00, 0],
  },
  {
    section: 'A', vel: 1.02, fill: 'turn',
    pad: [220.00, 261.63, 329.63], // A3 + C4 (+ E4)
    bassRoot: 110.00,              // A2
    bassTurn: 130.81,              // C3
    arp: [440.00, 523.25, 659.25, 783.99, 659.25, 523.25, 440.00, 0, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 440.00, 392.00],
  },

  // ---- Section B (Bars 4-7): Driving Forward Momentum ----
  {
    section: 'B', vel: 1.03, fill: '',
    pad: [146.83, 261.63, 349.23], // D3 + C4 (+ F4)
    bassRoot: 73.42,               // D2
    bassTurn: 110.00,              // A2
    arp: [440.00, 523.25, 587.33, 0, 659.25, 587.33, 523.25, 440.00, 587.33, 0, 659.25, 783.99, 659.25, 587.33, 523.25, 0],
  },
  {
    section: 'B', vel: 1.05, fill: '',
    pad: [130.81, 196.00, 293.66], // C3 + G3 (+ D4 add9)
    bassRoot: 65.41,               // C2
    bassTurn: 98.00,               // G2
    arp: [392.00, 523.25, 587.33, 659.25, 587.33, 523.25, 392.00, 0, 523.25, 587.33, 659.25, 783.99, 659.25, 523.25, 440.00, 0],
  },
  {
    section: 'B', vel: 1.04, fill: '',
    pad: [196.00, 293.66, 392.00], // G3 + D4 (+ G4)
    bassRoot: 123.47,              // B2
    bassTurn: 110.00,              // A2
    arp: [493.88, 587.33, 783.99, 659.25, 587.33, 493.88, 440.00, 0, 493.88, 587.33, 698.46, 783.99, 698.46, 587.33, 493.88, 0],
  },
  {
    section: 'B', vel: 1.08, fill: 'turn',
    pad: [220.00, 293.66, 329.63], // A3 + D4 (+ E4 sus4 tension)
    bassRoot: 110.00,              // A2
    bassTurn: 98.00,               // G2
    arp: [440.00, 587.33, 659.25, 880.00, 783.99, 659.25, 587.33, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 783.99, 659.25, 587.33],
  },

  // ---- Section C (Bars 8-11): Deep Focus / Dramatic Bridge ----
  {
    section: 'C', vel: 0.90, fill: '',
    pad: [116.54, 174.61, 293.66], // Bb2 + F3 (+ D4 maj7 color)
    bassRoot: 116.54,              // Bb2
    bassTurn: 110.00,              // A2
    arp: [349.23, 0, 440.00, 587.33, 523.25, 0, 440.00, 349.23, 466.16, 0, 587.33, 698.46, 587.33, 523.25, 440.00, 0],
  },
  {
    section: 'C', vel: 0.95, fill: '',
    pad: [130.81, 220.00, 329.63], // C3 + A3 (+ E4 C6 lift)
    bassRoot: 65.41,               // C2
    bassTurn: 98.00,               // G2
    arp: [392.00, 0, 523.25, 659.25, 587.33, 0, 523.25, 440.00, 523.25, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 0],
  },
  {
    section: 'C', vel: 1.00, fill: '',
    pad: [146.83, 220.00, 329.63], // D3 + A3 (+ E4 open sky)
    bassRoot: 73.42,               // D2
    bassTurn: 130.81,              // C3
    arp: [587.33, 523.25, 440.00, 0, 523.25, 587.33, 659.25, 0, 783.99, 659.25, 587.33, 523.25, 440.00, 523.25, 587.33, 0],
  },
  {
    section: 'C', vel: 1.04, fill: 'bridge',
    pad: [196.00, 246.94, 349.23], // G3 + B3 (+ F4 Dorian return)
    bassRoot: 98.00,               // G2
    bassTurn: 82.41,               // E2
    arp: [493.88, 587.33, 659.25, 783.99, 698.46, 587.33, 493.88, 0, 587.33, 659.25, 783.99, 880.00, 783.99, 698.46, 659.25, 587.33],
  },

  // ---- Section B' (Bars 12-15): Climactic Variation & Turnaround ----
  {
    section: 'B2', vel: 1.06, fill: '',
    pad: [220.00, 293.66, 349.23], // A3 + D4 (+ F4 bright lift)
    bassRoot: 73.42,               // D2
    bassTurn: 87.31,               // F2
    arp: [587.33, 659.25, 783.99, 880.00, 783.99, 659.25, 587.33, 0, 659.25, 783.99, 880.00, 1046.50, 880.00, 783.99, 659.25, 0],
  },
  {
    section: 'B2', vel: 1.08, fill: '',
    pad: [196.00, 261.63, 293.66], // G3 + C4 (+ D4)
    bassRoot: 65.41,               // C2
    bassTurn: 73.42,               // D2
    arp: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.00, 587.33, 659.25, 783.99, 880.00, 783.99, 659.25, 587.33, 0],
  },
  {
    section: 'B2', vel: 1.06, fill: '',
    pad: [174.61, 220.00, 261.63], // F3 + A3 (+ C4)
    bassRoot: 87.31,               // F2
    bassTurn: 98.00,               // G2
    arp: [440.00, 523.25, 659.25, 783.99, 698.46, 659.25, 523.25, 0, 493.88, 587.33, 698.46, 783.99, 698.46, 587.33, 523.25, 440.00],
  },
  {
    section: 'B2', vel: 1.12, fill: 'climax',
    pad: [220.00, 329.63, 392.00], // A3 + E4 (+ G4 grand cadence)
    bassRoot: 110.00,              // A2
    bassTurn: 130.81,              // C3
    arp: [440.00, 523.25, 659.25, 783.99, 880.00, 783.99, 659.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 880.00, 783.99, 659.25, 587.33],
  },
];

// 8-bar D major victory resolution progression (2 celebratory phrases)
const VICTORY_BARS = [
  {
    section: 'V1', vel: 0.98, fill: '',
    pad: [146.83, 220.00, 293.66], // D3 + A3 + D4
    bassRoot: 73.42, bassTurn: 92.50,
    arp: [293.66, 369.99, 440.00, 587.33, 0, 440.00, 587.33, 739.99, 0, 587.33, 440.00, 369.99, 587.33, 0, 0, 0],
  },
  {
    section: 'V1', vel: 1.00, fill: '',
    pad: [196.00, 246.94, 293.66], // G3 + B3 + D4
    bassRoot: 98.00, bassTurn: 110.00,
    arp: [392.00, 493.88, 587.33, 739.99, 0, 587.33, 739.99, 783.99, 0, 587.33, 493.88, 392.00, 587.33, 0, 0, 0],
  },
  {
    section: 'V1', vel: 1.04, fill: '',
    pad: [220.00, 277.18, 329.63], // A3 + C#4 + E4
    bassRoot: 110.00, bassTurn: 123.47,
    arp: [440.00, 554.37, 659.25, 880.00, 0, 659.25, 739.99, 880.00, 0, 659.25, 554.37, 440.00, 659.25, 0, 0, 0],
  },
  {
    section: 'V1', vel: 1.06, fill: 'turn',
    pad: [293.66, 369.99, 440.00], // D4 + F#4 + A4
    bassRoot: 73.42, bassTurn: 146.83,
    arp: [587.33, 739.99, 880.00, 1174.66, 0, 880.00, 739.99, 587.33, 0, 0, 587.33, 739.99, 880.00, 0, 0, 0],
  },
  {
    section: 'V2', vel: 1.02, fill: '',
    pad: [246.94, 293.66, 369.99], // Bm7: B3 + D4 + F#4
    bassRoot: 123.47, bassTurn: 110.00,
    arp: [493.88, 587.33, 739.99, 880.00, 0, 739.99, 587.33, 493.88, 0, 587.33, 739.99, 880.00, 739.99, 0, 0, 0],
  },
  {
    section: 'V2', vel: 1.05, fill: '',
    pad: [196.00, 246.94, 369.99], // Gmaj7: G3 + B3 + F#4
    bassRoot: 98.00, bassTurn: 110.00,
    arp: [392.00, 587.33, 739.99, 987.77, 0, 783.99, 739.99, 587.33, 0, 587.33, 739.99, 987.77, 783.99, 0, 0, 0],
  },
  {
    section: 'V2', vel: 1.08, fill: '',
    pad: [220.00, 277.18, 369.99], // A6: A3 + C#4 + F#4
    bassRoot: 110.00, bassTurn: 138.59,
    arp: [440.00, 659.25, 739.99, 880.00, 0, 880.00, 987.77, 1108.73, 0, 880.00, 739.99, 659.25, 880.00, 0, 0, 0],
  },
  {
    section: 'V2', vel: 1.10, fill: 'climax',
    pad: [293.66, 369.99, 440.00], // Dmaj9 resolution
    bassRoot: 73.42, bassTurn: 146.83,
    arp: [587.33, 739.99, 880.00, 1174.66, 0, 987.77, 880.00, 739.99, 587.33, 0, 739.99, 880.00, 1174.66, 0, 0, 0],
  },
];

// Syncopated 16th-note bass rhythm multipliers (0 = rest, 1 = root, 1.5 = fifth, 2 = octave)
const BASS_CALM     = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0];
const BASS_CALM_C   = [1, 0, 0, 0, 0, 0, 1.5, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const BASS_ACTIVE   = [1, 0, 1, 2, 0, 0, 1, 0, 1, 0, 1.5, 0, 1, 0, 2, 0];
const BASS_ACTIVE_B = [1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1.5, 2, 1, 0, 1.5, 0];
const BASS_BOSS     = [1, 1, 0, 2, 1, 0, 1.5, 1, 1, 1, 0, 2, 1, 1.5, 2, 0];

// Per-16th groove velocity contour (subtle musical breathing instead of robotic flat hits)
const STEP_VEL = [1.08, 0.84, 0.94, 0.88, 1.04, 0.84, 0.96, 0.86, 1.06, 0.85, 0.95, 0.88, 1.03, 0.86, 0.98, 0.90];

let started = false;
let activeState = 'idle';
let pendingState = null;
let pendingEligibleAtMs = 0;
let holdUntilMs = 0;
let pendingFillPlayed = false;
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
let phraseCycle = 0;
let activeOscs = 0;

let unsubVis = null;
let unsubMix = null;

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function specOf(st) {
  return STATES[st] || STATES.idle;
}

function isAudibleNow() {
  if (!started || activeState === 'ended') return false;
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
  const sp = specOf(activeState);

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
  leadFilter.frequency.setValueAtTime(2400, now);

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
  const sp = specOf(activeState);
  const stemTc = immediate ? 0.04 : STEM_FADE_TC;

  rampParam(padGain.gain, sp.pad, stemTc, c);
  rampParam(bassGain.gain, sp.bass, stemTc, c);
  rampParam(drumGain.gain, sp.drum, stemTc, c);
  rampParam(leadGain.gain, sp.lead, stemTc, c);
  rampParam(bassFilter.frequency, sp.bassCut, immediate ? 0.04 : 0.45, c);

  const filterTarget = deadMuffled ? DEAD_CUTOFF_HZ : sp.cutoff;
  const filterTc = immediate ? 0.04 : (deadMuffled ? 0.22 : 0.45);
  rampParam(moodFilter.frequency, filterTarget, filterTc, c);

  if (activeState === 'ended') {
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
  const detunes = [-5, 5, 2];
  const barVel = bar.vel || 1.0;
  // Add warm 3rd harmonic color tone when oscillator budget permits (section C/B2/victory or intense states).
  const voices = (bar.pad.length >= 3 && maxOsc >= 7 && (bar.section === 'C' || bar.section === 'B2' || bar.section === 'V2' || maxOsc >= 9))
    ? 3
    : Math.min(2, bar.pad.length);

  for (let i = 0; i < voices; i++) {
    if (!canSpawnOsc(maxOsc)) break;
    const freq = bar.pad[i];
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = i === 2 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    if (osc.detune && typeof osc.detune.setValueAtTime === 'function') {
      osc.detune.setValueAtTime(detunes[i] || 0, t);
    }

    const peak = (i === 2 ? 0.044 : 0.082) * barVel;
    const sus = peak * 0.73;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.setTargetAtTime(sus, t + att, 0.35);
    g.gain.setValueAtTime(sus, t + dur - 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    g.connect(padGain);
    trackOsc(osc, [g]);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

function triggerBassStep(c, t, bar, barStep, stepDur, mode, maxOsc) {
  let pattern;
  if (mode === 'boss') {
    pattern = BASS_BOSS;
  } else if (mode === 'active') {
    pattern = (bar.section === 'B' || bar.section === 'B2') ? BASS_ACTIVE_B : BASS_ACTIVE;
  } else {
    pattern = bar.section === 'C' ? BASS_CALM_C : BASS_CALM;
  }

  let mul = pattern[barStep];
  // Subtle phrase-turnaround octave ornament on alternate cycles during climax bars.
  if (!mul && barStep === 15 && (bar.fill === 'climax' || bar.fill === 'bridge') && (phraseCycle % 2 === 1) && mode !== 'calm') {
    mul = 1.5;
  }
  if (!mul || !canSpawnOsc(maxOsc)) return;

  const baseFreq = (barStep >= 12) ? bar.bassTurn : bar.bassRoot;
  const freq = baseFreq * mul;
  const activeMode = mode === 'active' || mode === 'boss';
  const dur = mode === 'boss' ? stepDur * 0.74 : (activeMode ? stepDur * 0.82 : stepDur * 1.65);

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = activeMode ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(freq, t);

  const vel = (bar.vel || 1.0) * STEP_VEL[barStep];
  const peak = (mode === 'boss' ? 0.12 : (activeMode ? 0.112 : 0.102)) * vel;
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
  g.gain.linearRampToValueAtTime(0.158 * gainMul, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(g);
  g.connect(drumGain);
  trackOsc(osc, [g]);
  osc.start(t);
  osc.stop(t + dur + 0.015);
}

function triggerNoisePerc(c, t, pink, filterType, freq, q, dur, peak, dest = drumGain, freqEnd = null) {
  const buf = AudioSynth.getNoiseBuffer(pink);
  if (!buf || !dest) return;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const flt = c.createBiquadFilter();
  flt.type = filterType;
  flt.frequency.setValueAtTime(Math.max(40, Math.min(18000, freq)), t);
  if (freqEnd != null && Math.abs(freqEnd - freq) > 5) {
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, Math.min(18000, freqEnd)), t + dur);
  }
  flt.Q.setValueAtTime(q, t);

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + Math.min(0.02, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(flt);
  flt.connect(g);
  g.connect(dest);

  src.onended = () => {
    try { src.disconnect(); } catch {}
    try { flt.disconnect(); } catch {}
    try { g.disconnect(); } catch {}
  };

  src.start(t, Math.random() * 1.2);
  src.stop(t + dur + 0.02);
}

/**
 * Subtle musical transition riser / fill triggered on beat 4 (step 12) before a bar-quantized
 * combat state switch, plus optional downbeat air-crash on step 0 when escalating.
 */
function triggerTransitionFill(c, t, stepDur, escalating, toState, maxOsc) {
  const fillDur = Math.max(0.22, stepDur * 4);
  if (escalating) {
    // Rising filtered air-swell across beat 4 leading into the next bar downbeat.
    triggerNoisePerc(c, t, true, 'bandpass', 380, 2.2, fillDur, 0.075, moodFilter, 2800);
    // Crisp 16th-note cyber snare/hat pickup roll on steps 14 & 15.
    triggerNoisePerc(c, t + stepDur * 2, true, 'bandpass', 1850, 1.4, 0.068, 0.068, drumGain);
    triggerNoisePerc(c, t + stepDur * 3, true, 'bandpass', 2200, 1.6, 0.075, 0.088, drumGain);
    // Gentle rising harmonic synth lift when stepping into teamfight / crunch / boss.
    if ((toState === 'teamfight' || toState === 'crunch' || toState === 'boss') && canSpawnOsc(maxOsc)) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(293.66, t);
      osc.frequency.exponentialRampToValueAtTime(587.33, t + fillDur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.048, t + fillDur * 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, t + fillDur);
      osc.connect(g);
      g.connect(leadFilter);
      trackOsc(osc, [g]);
      osc.start(t);
      osc.stop(t + fillDur + 0.02);
    }
  } else {
    // Gentle downward breath / filter release tail when stepping down in intensity.
    triggerNoisePerc(c, t, true, 'bandpass', 2100, 1.8, fillDur * 0.9, 0.048, moodFilter, 460);
  }
}

function triggerDrumsStep(c, t, bar, barIdx, barStep, st, maxOsc) {
  const isBoss = st === 'boss';
  const intense = st === 'teamfight' || st === 'crunch' || isBoss;
  const skirmish = st === 'skirmish';
  const barVel = bar.vel || 1.0;
  const stepVel = STEP_VEL[barStep];
  const isFillBar = bar.fill === 'turn' || bar.fill === 'bridge' || bar.fill === 'climax';

  // Kick (1 osc, skirmish + teamfight + crunch + boss)
  if (skirmish) {
    const syncKick = isFillBar && barStep === 10;
    if (barStep === 0 || barStep === 8 || syncKick) {
      triggerKick(c, t, 0.88 * barVel, maxOsc);
    }
  } else if (intense) {
    const bossDouble = isBoss && (barStep === 14 || (barIdx % 2 === 1 && barStep === 6));
    const fillKick = isFillBar && (barStep === 14 || (bar.fill === 'climax' && barStep === 10));
    if (barStep === 0 || barStep === 4 || barStep === 8 || barStep === 12 || bossDouble || fillKick) {
      triggerKick(c, t, (isBoss ? 1.04 : 0.98) * barVel, maxOsc);
    }
  }

  // Snare (0 osc — pink noise snap on beats 2 & 4 + turnaround ghost hits)
  if ((skirmish || intense) && (barStep === 4 || barStep === 12)) {
    triggerNoisePerc(c, t, true, 'bandpass', isBoss ? 1900 : 1700, 1.15, 0.092, (intense ? 0.094 : 0.074) * barVel);
  } else if (isFillBar && (skirmish || intense) && (barStep === 14 || (bar.fill === 'climax' && barStep === 15))) {
    const ghostGain = (barStep === 15 ? 0.068 : 0.048) * barVel;
    triggerNoisePerc(c, t, true, 'bandpass', 2050, 1.4, 0.058, ghostGain);
  }

  // Mechanical keyboard / cyber hi-hat tick (0 osc — white noise)
  if (st === 'laning' || st === 'victory') {
    if (barStep % 4 === 2 || (isFillBar && barStep === 15 && st === 'laning')) {
      triggerNoisePerc(c, t, false, 'highpass', st === 'victory' ? 6800 : 5800, 1.0, 0.024, (st === 'victory' ? 0.032 : 0.040) * stepVel);
    }
  } else if (skirmish) {
    if (barStep % 2 === 0 || (isFillBar && barStep === 15)) {
      const accent = (barStep % 4 === 2 ? 0.054 : 0.030) * barVel * stepVel;
      triggerNoisePerc(c, t, false, 'highpass', 6200, 1.1, 0.028, accent);
    }
  } else if (intense) {
    const openHat = bar.section === 'B2' && barStep === 14;
    const accent = (barStep % 4 === 2 ? 0.062 : (barStep % 2 === 0 ? 0.038 : 0.021)) * barVel * stepVel;
    triggerNoisePerc(c, t, false, 'highpass', isBoss ? 7200 : 6600, 1.2, openHat ? 0.052 : 0.026, accent);
  }
}

function triggerLeadStep(c, t, bar, barStep, stepDur, mode, maxOsc) {
  let freq = bar.arp[barStep];
  if (!freq || !canSpawnOsc(maxOsc)) return;

  // Subtle multi-cycle ornament: octave shimmer on peak notes during odd phrase cycles.
  if ((phraseCycle % 2 === 1) && (bar.section === 'B' || bar.section === 'B2') && (barStep === 11 || barStep === 12) && freq < 800) {
    freq *= 2;
  }

  const dur = mode === 'victory' ? stepDur * 1.15 : (bar.section === 'C' ? stepDur * 0.88 : stepDur * 0.68);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = (mode === 'crunch' || mode === 'boss') ? 'sawtooth' : (mode === 'victory' ? 'sine' : 'triangle');
  osc.frequency.setValueAtTime(freq, t);

  const vel = (bar.vel || 1.0) * STEP_VEL[barStep];
  const basePeak = mode === 'boss' ? 0.074 : (mode === 'crunch' ? 0.070 : (mode === 'victory' ? 0.066 : 0.062));
  const peak = basePeak * vel;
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

function maybeCommitBarTransition(c, t) {
  if (!pendingState || pendingState === activeState) {
    pendingState = null;
    pendingFillPlayed = false;
    return false;
  }
  const now = nowMs();
  if (now < pendingEligibleAtMs) return false;

  const prev = activeState;
  const next = pendingState;
  activeState = next;
  pendingState = null;
  pendingFillPlayed = false;
  holdUntilMs = isCombatState(next) ? (now + HOLD_HYSTERESIS_MS) : 0;

  applyMixTargets(false);

  // Subtle bar-downbeat crash shimmer when escalating into high-intensity combat states.
  if (isCombatState(prev) && isCombatState(next) && COMBAT_RANK[next] > COMBAT_RANK[prev] && COMBAT_RANK[next] >= COMBAT_RANK.teamfight) {
    triggerNoisePerc(c, t, false, 'highpass', 4800, 0.9, 0.22, 0.052, drumGain);
  }
  return true;
}

function scheduleStep(c, step, t, sp, stepDur) {
  if (sp.maxOsc <= 0) return;

  const bars = activeState === 'victory' ? VICTORY_BARS : BARS;
  const barIdx = Math.floor(step / 16) % bars.length;
  const barStep = step % 16;
  const bar = bars[barIdx];

  // Trigger a musical transition fill/riser on beat 4 (step 12) before an upcoming bar switch.
  if (barStep === 12 && pendingState && pendingState !== activeState && !pendingFillPlayed) {
    const barEndWaitMs = stepDur * 4 * 1000;
    if (nowMs() + barEndWaitMs >= pendingEligibleAtMs - 60) {
      pendingFillPlayed = true;
      const escalating = isCombatState(pendingState) && isCombatState(activeState)
        && COMBAT_RANK[pendingState] > COMBAT_RANK[activeState];
      triggerTransitionFill(c, t, stepDur, escalating, pendingState, sp.maxOsc);
    }
  }

  if (barStep === 0 && sp.pad > 0.001) {
    triggerPadBar(c, t, bar, stepDur * 16, sp.maxOsc);
  }
  if (sp.bass > 0.001) {
    const bassMode = activeState === 'boss'
      ? 'boss'
      : ((activeState === 'skirmish' || activeState === 'teamfight' || activeState === 'crunch') ? 'active' : 'calm');
    triggerBassStep(c, t, bar, barStep, stepDur, bassMode, sp.maxOsc);
  }
  if (sp.drum > 0.001) {
    triggerDrumsStep(c, t, bar, barIdx, barStep, activeState, sp.maxOsc);
  }
  if (sp.lead > 0.001 && (activeState === 'teamfight' || activeState === 'crunch' || activeState === 'boss' || activeState === 'victory')) {
    triggerLeadStep(c, t, bar, barStep, stepDur, activeState, sp.maxOsc);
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

  const totalSteps = BARS.length * 16;
  let guard = 0;
  while (nextNoteTime < now + LOOKAHEAD_SEC && guard < 8) {
    // Commit queued combat state & BPM changes cleanly on exact musical bar boundaries.
    if (stepIndex % 16 === 0) {
      maybeCommitBarTransition(c, nextNoteTime);
    }

    const sp = specOf(activeState);
    const stepDur = 60 / sp.bpm / 4;
    scheduleStep(c, stepIndex, nextNoteTime, sp, stepDur);

    nextNoteTime += stepDur;
    stepIndex++;
    if (stepIndex >= totalSteps) {
      stepIndex = 0;
      phraseCycle = (phraseCycle + 1) % 4;
    }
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
      activeState = initialState;
    } else if (activeState === 'ended') {
      activeState = 'lobby';
    }
    pendingState = null;
    pendingFillPlayed = false;
    holdUntilMs = isCombatState(activeState) ? (nowMs() + HOLD_HYSTERESIS_MS) : 0;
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
    pendingState = null;
    pendingFillPlayed = false;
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
    const prev = activeState;

    // Immediate commit for structural/non-combat states, or when scheduler is inactive/headless.
    const liveQuantize = started && !!schedTimer && !!graphCtx && graphCtx.state === 'running'
      && isCombatState(prev) && isCombatState(key);

    if (liveQuantize) {
      if (key === prev) {
        // Re-entered current combat state before bar boundary/hysteresis elapsed: cancel pending switch.
        pendingState = null;
        pendingFillPlayed = false;
        return;
      }
      const escalating = COMBAT_RANK[key] > COMBAT_RANK[prev];
      pendingState = key;
      pendingFillPlayed = false;
      // Escalations quantize to the very next bar boundary; downgrades respect 3.5s hold hysteresis.
      pendingEligibleAtMs = escalating ? nowMs() : Math.max(nowMs(), holdUntilMs);
      return;
    }

    activeState = key;
    pendingState = null;
    pendingFillPlayed = false;
    holdUntilMs = isCombatState(key) ? (nowMs() + HOLD_HYSTERESIS_MS) : 0;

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
    return activeState;
  },

  getPendingState() {
    return pendingState;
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
    activeState = 'idle';
    pendingState = null;
    pendingEligibleAtMs = 0;
    holdUntilMs = 0;
    pendingFillPlayed = false;
    stepIndex = 0;
    phraseCycle = 0;
    activeOscs = 0;
    haltScheduler();
    if (unsubVis) { unsubVis(); unsubVis = null; }
    if (unsubMix) { unsubMix(); unsubMix = null; }
    disconnectGraph();
  },
};

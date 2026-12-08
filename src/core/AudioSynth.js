// Procedural WebAudio synthesis engine for Bug Smash.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// Zero external audio files, zero per-call AudioBuffer allocations.
// Uses a lazy AudioContext, master GainNode, DynamicsCompressorNode limiter,
// and two pre-allocated 2.0-second noise buffers (white + Paul Kellet pink).

let ctx = null;
let masterGain = null;
let compressor = null;
let whiteBuf = null;
let pinkBuf = null;
let muted = false;
let volume = 0.8;

function safeFreq(f) {
  return Number.isFinite(f) ? Math.max(20, Math.min(20000, f)) : 440;
}

function safeDur(durMs) {
  return Math.max(0.008, (Number.isFinite(durMs) ? durMs : 80) / 1000);
}

function safeGain(g) {
  return Number.isFinite(g) ? Math.max(0.0002, Math.min(1.5, g)) : 0.06;
}

function applyGain() {
  if (!masterGain) return;
  try {
    masterGain.gain.value = muted ? 0 : volume;
  } catch {}
}

function buildNoiseBuffers(c) {
  const len = Math.max(1, Math.floor((c.sampleRate || 44100) * 2.0));

  whiteBuf = c.createBuffer(1, len, c.sampleRate);
  const wd = whiteBuf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    wd[i] = Math.random() * 2 - 1;
  }

  pinkBuf = c.createBuffer(1, len, c.sampleRate);
  const pd = pinkBuf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    const p = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
    b6 = w * 0.115926;
    pd[i] = p;
    const ap = Math.abs(p);
    if (ap > peak) peak = ap;
  }
  const norm = peak > 0 ? 1 / peak : 1;
  for (let i = 0; i < len; i++) {
    pd[i] *= norm;
  }
}

function getCtx() {
  if (!ctx) {
    try {
      const AudioCtx = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext))
        || (typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext));
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;

      try {
        if (typeof ctx.createDynamicsCompressor === 'function') {
          compressor = ctx.createDynamicsCompressor();
          compressor.threshold.value = -14;
          compressor.knee.value = 18;
          compressor.ratio.value = 6;
          compressor.attack.value = 0.004;
          compressor.release.value = 0.14;
          masterGain.connect(compressor);
          compressor.connect(ctx.destination);
        } else {
          masterGain.connect(ctx.destination);
        }
      } catch {
        masterGain.connect(ctx.destination);
      }

      try {
        buildNoiseBuffers(ctx);
      } catch {
        whiteBuf = null;
        pinkBuf = null;
      }
    } catch {
      ctx = null;
      masterGain = null;
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    try { ctx.resume(); } catch {}
  }
  return ctx;
}

function ready(spatial) {
  if (muted || volume <= 0) return null;
  if (spatial && typeof spatial.gain === 'number' && spatial.gain <= 0.01) return null;
  const c = getCtx();
  if (!c || !masterGain) return null;
  return c;
}

/**
 * Connect an audio node to masterGain with optional spatial attenuation and stereo panning.
 * Returns false and skips routing when spatial.gain <= 0.01.
 */
export function connectOut(c, node, spatial, dest = masterGain) {
  if (!c || !node || !dest) return false;
  const sGain = spatial && typeof spatial.gain === 'number' ? spatial.gain : 1;
  if (sGain <= 0.01) return false;

  let tail = node;
  if (Math.abs(sGain - 1) > 0.002) {
    const sg = c.createGain();
    sg.gain.value = Math.max(0, Math.min(2, sGain));
    tail.connect(sg);
    tail = sg;
  }

  const pan = spatial && typeof spatial.pan === 'number' ? spatial.pan : 0;
  if (Math.abs(pan) > 0.03 && typeof c.createStereoPanner === 'function') {
    try {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      tail.connect(p);
      p.connect(dest);
      return true;
    } catch {
      // Fallback to mono route if StereoPanner fails in headless environments.
    }
  }

  tail.connect(dest);
  return true;
}

function startNoiseSource(c, pink, t0, dur) {
  const buf = pink ? pinkBuf : whiteBuf;
  if (!buf) return null;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const offset = Math.random() * 1.2;
  src.start(t0, offset);
  src.stop(t0 + dur + 0.03);
  return src;
}

// ----------------------------------------------------------------- primitives

function tone(freq, durMs, type = 'sine', gain = 0.06, attackMs = 4, spatial = null, delayMs = 0) {
  const c = ready(spatial);
  if (!c) return;
  const t0 = c.currentTime + Math.max(0, (delayMs || 0) / 1000);
  const dur = safeDur(durMs);
  const att = Math.min(dur * 0.65, Math.max(0.001, (attackMs || 4) / 1000));
  const peak = safeGain(gain);

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(safeFreq(freq), t0);

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(g);
  if (!connectOut(c, g, spatial, masterGain)) return;
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function sweep(f0, f1, durMs, type = 'square', gain = 0.06, spatial = null, delayMs = 0, attackMs = 5) {
  const c = ready(spatial);
  if (!c) return;
  const t0 = c.currentTime + Math.max(0, (delayMs || 0) / 1000);
  const dur = safeDur(durMs);
  const att = Math.min(dur * 0.55, Math.max(0.001, (attackMs || 5) / 1000));
  const peak = safeGain(gain);

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(safeFreq(f0), t0);
  osc.frequency.exponentialRampToValueAtTime(safeFreq(f1), t0 + dur);

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(g);
  if (!connectOut(c, g, spatial, masterGain)) return;
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst({
  durMs = 80,
  gain = 0.05,
  filterType = 'lowpass',
  f0 = 1200,
  f1 = null,
  q = 1,
  pink = false,
  attackMs = 3,
  spatial = null,
  delayMs = 0,
} = {}) {
  const c = ready(spatial);
  if (!c) return;
  const t0 = c.currentTime + Math.max(0, (delayMs || 0) / 1000);
  const dur = safeDur(durMs);
  const att = Math.min(dur * 0.55, Math.max(0.001, (attackMs || 3) / 1000));
  const peak = safeGain(gain);

  const src = startNoiseSource(c, pink, t0, dur);
  if (!src) return;

  const filter = c.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(Math.max(0.1, q || 1), t0);
  filter.frequency.setValueAtTime(safeFreq(f0), t0);
  if (f1 != null && Math.abs(f1 - f0) > 1) {
    filter.frequency.exponentialRampToValueAtTime(safeFreq(f1), t0 + dur);
  }

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(filter);
  filter.connect(g);
  connectOut(c, g, spatial, masterGain);
}

/**
 * Wind-slicing bandpass-swept noise with smooth fast attack, crisp exponential tail,
 * and subtle high-shelf air shimmer.
 */
function whoosh({
  f0 = 320,
  f1 = 2200,
  q = 2.6,
  durMs = 150,
  gain = 0.08,
  pink = true,
  spatial = null,
  delayMs = 0,
} = {}) {
  const c = ready(spatial);
  if (!c) return;
  const t0 = c.currentTime + Math.max(0, (delayMs || 0) / 1000);
  const dur = safeDur(durMs);
  const att = Math.min(dur * 0.3, 0.03);
  const peak = safeGain(gain);

  // Layer 1: Core air-shear bandpass sweep
  const src = startNoiseSource(c, pink, t0, dur);
  if (!src) return;

  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(Math.max(0.4, q || 2.6), t0);
  bp.frequency.setValueAtTime(safeFreq(f0), t0);
  bp.frequency.exponentialRampToValueAtTime(safeFreq(f1), t0 + dur);

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(bp);
  bp.connect(g);
  connectOut(c, g, spatial, masterGain);

  // Layer 2: High-shelf / air-cut shimmer
  const shimmerDur = Math.max(0.025, dur * 0.82);
  const srcAir = startNoiseSource(c, false, t0, shimmerDur);
  if (!srcAir) return;

  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(safeFreq(Math.max(2000, Math.min(f0, f1) * 2.4)), t0);

  const shelf = c.createBiquadFilter();
  shelf.type = 'highshelf';
  shelf.frequency.setValueAtTime(4200, t0);
  shelf.gain.setValueAtTime(4.5, t0);

  const gAir = c.createGain();
  gAir.gain.setValueAtTime(0.0001, t0);
  gAir.gain.linearRampToValueAtTime(peak * 0.28, t0 + Math.min(shimmerDur * 0.22, 0.02));
  gAir.gain.exponentialRampToValueAtTime(0.0001, t0 + shimmerDur);

  srcAir.connect(hp);
  hp.connect(shelf);
  shelf.connect(gAir);
  connectOut(c, gAir, spatial, masterGain);
}

/**
 * Layered weapon/blade slash: wind-slice whoosh + resonant high-Q metallic ring sweep
 * + sharp edge transient click.
 */
function slash({
  pitch = 1.0,
  bright = 1.0,
  durMs = 155,
  gain = 0.085,
  spatial = null,
  delayMs = 0,
} = {}) {
  const c = ready(spatial);
  if (!c) return;
  const p = Math.max(0.4, Math.min(2.5, pitch || 1));
  const b = Math.max(0.4, Math.min(2.5, bright || 1));
  const baseDelay = Math.max(0, delayMs || 0);

  whoosh({
    f0: 420 * p,
    f1: 3100 * b,
    q: 2.4,
    durMs,
    gain: gain * 0.9,
    pink: true,
    spatial,
    delayMs: baseDelay,
  });

  noiseBurst({
    durMs: durMs * 0.78,
    gain: gain * 0.44,
    filterType: 'bandpass',
    f0: 3600 * p * b,
    f1: 1450 * p,
    q: 9.5,
    pink: false,
    attackMs: 2,
    spatial,
    delayMs: baseDelay + 7,
  });

  sweep(2350 * p * b, 920 * p, durMs * 0.48, 'triangle', gain * 0.22, spatial, baseDelay + 4, 2);

  noiseBurst({
    durMs: 18,
    gain: gain * 0.5,
    filterType: 'highpass',
    f0: 2700 * b,
    q: 1.3,
    pink: false,
    attackMs: 1,
    spatial,
    delayMs: baseDelay,
  });
}

/**
 * Heavy ground or body slam: sub-bass pitch drop + lowpass debris crunch + crisp snap.
 */
function heavySlam({
  subF0 = 135,
  subF1 = 36,
  durMs = 240,
  gain = 0.11,
  spatial = null,
  delayMs = 0,
} = {}) {
  const c = ready(spatial);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);

  sweep(subF0, subF1, durMs, 'sine', gain * 1.05, spatial, baseDelay, 3);
  sweep(subF0 * 1.85, Math.max(30, subF1 * 1.35), durMs * 0.62, 'triangle', gain * 0.45, spatial, baseDelay, 2);

  noiseBurst({
    durMs: durMs * 0.85,
    gain: gain * 0.72,
    filterType: 'lowpass',
    f0: 1150,
    f1: 210,
    q: 1.5,
    pink: true,
    attackMs: 2,
    spatial,
    delayMs: baseDelay,
  });

  noiseBurst({
    durMs: 28,
    gain: gain * 0.54,
    filterType: 'bandpass',
    f0: 2100,
    f1: 880,
    q: 1.5,
    pink: false,
    attackMs: 1,
    spatial,
    delayMs: baseDelay,
  });
}

/**
 * Electric arc discharge: highpass crackle + rapid sawtooth/square voltage sweeps.
 */
function zap({
  f0 = 2400,
  f1 = 420,
  durMs = 115,
  gain = 0.07,
  spatial = null,
  delayMs = 0,
} = {}) {
  const c = ready(spatial);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);

  noiseBurst({
    durMs: durMs * 0.78,
    gain: gain * 0.56,
    filterType: 'highpass',
    f0: 3200,
    f1: 1700,
    q: 1.8,
    pink: false,
    attackMs: 1,
    spatial,
    delayMs: baseDelay,
  });

  sweep(f0, f1, durMs, 'sawtooth', gain * 0.52, spatial, baseDelay, 2);
  sweep(
    Math.max(120, f0 * 0.68),
    Math.max(80, f1 * 1.55),
    durMs * 0.54,
    'square',
    gain * 0.28,
    spatial,
    baseDelay + Math.round(durMs * 0.22),
    2,
  );
}

/**
 * Laser / code beam: dual detuned oscillators through a sweeping bandpass filter
 * plus air-burn hiss.
 */
function beam({
  f0 = 320,
  f1 = 980,
  durMs = 260,
  gain = 0.075,
  spatial = null,
  delayMs = 0,
} = {}) {
  const c = ready(spatial);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);
  const t0 = c.currentTime + baseDelay / 1000;
  const dur = safeDur(durMs);
  const att = Math.min(dur * 0.3, 0.014);
  const peak = safeGain(gain);

  const osc1 = c.createOscillator();
  const osc2 = c.createOscillator();
  osc1.type = 'sawtooth';
  osc2.type = 'triangle';

  osc1.frequency.setValueAtTime(safeFreq(f0), t0);
  osc1.frequency.exponentialRampToValueAtTime(safeFreq(f1), t0 + dur);
  osc2.frequency.setValueAtTime(safeFreq(f0 * 1.013), t0);
  osc2.frequency.exponentialRampToValueAtTime(safeFreq(f1 * 0.991), t0 + dur);

  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(3.0, t0);
  bp.frequency.setValueAtTime(safeFreq(Math.max(380, f0 * 1.9)), t0);
  bp.frequency.exponentialRampToValueAtTime(safeFreq(Math.max(760, f1 * 2.3)), t0 + dur);

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak * 0.85, t0 + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc1.connect(bp);
  osc2.connect(bp);
  bp.connect(g);
  if (!connectOut(c, g, spatial, masterGain)) return;

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + 0.02);
  osc2.stop(t0 + dur + 0.02);

  noiseBurst({
    durMs: durMs * 0.9,
    gain: gain * 0.42,
    filterType: 'bandpass',
    f0: 2100,
    f1: 4200,
    q: 2.0,
    pink: false,
    attackMs: 10,
    spatial,
    delayMs: baseDelay,
  });
}

/**
 * Water / coffee splash: resonant bandpass burst + twin rising sine bubble pops.
 */
function liquid({
  f0 = 380,
  f1 = 1450,
  durMs = 150,
  gain = 0.075,
  spatial = null,
  delayMs = 0,
} = {}) {
  const c = ready(spatial);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);

  noiseBurst({
    durMs,
    gain: gain * 0.72,
    filterType: 'bandpass',
    f0: f0 * 1.4,
    f1: f1 * 1.25,
    q: 4.2,
    pink: true,
    attackMs: 6,
    spatial,
    delayMs: baseDelay,
  });

  sweep(f0, f0 * 2.35, Math.min(72, durMs * 0.45), 'sine', gain * 0.52, spatial, baseDelay + 10, 2);
  sweep(
    f0 * 1.35,
    Math.max(f0 * 2.0, f1 * 1.15),
    Math.min(82, durMs * 0.5),
    'sine',
    gain * 0.42,
    spatial,
    baseDelay + Math.round(durMs * 0.3),
    2,
  );
}

/**
 * Crisp micro-arpeggio / cyber pulse using WebAudio sample-accurate scheduling.
 */
function digital({
  notes = [660, 880, 1175],
  stepMs = 36,
  durMs = 75,
  type = 'triangle',
  gain = 0.055,
  spatial = null,
  delayMs = 0,
} = {}) {
  const c = ready(spatial);
  if (!c || !Array.isArray(notes) || notes.length === 0) return;
  const baseDelay = Math.max(0, delayMs || 0);
  for (let i = 0; i < notes.length; i++) {
    const f = notes[i];
    if (!Number.isFinite(f)) continue;
    const decay = Math.max(0.55, 1 - i * 0.06);
    tone(f, durMs, type, gain * decay, 3, spatial, baseDelay + i * stepMs);
  }
}

/**
 * Mechanical trap snap: spring click + high-Q metallic jaw snap + tight low thump.
 */
function trapSnap({ gain = 0.09, spatial = null, delayMs = 0 } = {}) {
  const c = ready(spatial);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);

  noiseBurst({
    durMs: 18,
    gain: gain * 0.7,
    filterType: 'highpass',
    f0: 3400,
    q: 2.2,
    pink: false,
    attackMs: 1,
    spatial,
    delayMs: baseDelay,
  });

  noiseBurst({
    durMs: 65,
    gain: gain * 0.66,
    filterType: 'bandpass',
    f0: 2650,
    f1: 1080,
    q: 9.0,
    pink: false,
    attackMs: 1,
    spatial,
    delayMs: baseDelay + 6,
  });

  sweep(1950, 720, 55, 'square', gain * 0.34, spatial, baseDelay + 4, 1);
  sweep(220, 62, 85, 'triangle', gain * 0.72, spatial, baseDelay + 8, 2);
}

const ULT_CHORDS = {
  blade:    { notes: [440, 659.3, 880, 1318.5], type: 'sawtooth', stepMs: 26 },
  heavy:    { notes: [130.8, 196, 261.6, 392],  type: 'sawtooth', stepMs: 32 },
  shield:   { notes: [196, 293.7, 392, 587.3],  type: 'triangle', stepMs: 34 },
  laptop:   { notes: [261.6, 392, 523.3, 784],  type: 'square',   stepMs: 28 },
  jab:      { notes: [329.6, 493.9, 659.3, 987.8], type: 'triangle', stepMs: 22 },
  sonar:    { notes: [220, 329.6, 659.3, 880],  type: 'sine',     stepMs: 38 },
  water:    { notes: [293.7, 440, 554.4, 659.3], type: 'sine',    stepMs: 32 },
  sniper:   { notes: [440, 880, 1318.5],        type: 'sawtooth', stepMs: 24 },
  electric: { notes: [246.9, 370, 493.9, 740],  type: 'sawtooth', stepMs: 24 },
  cyber:    { notes: [261.6, 392, 523.3, 784],  type: 'triangle', stepMs: 26 },
  support:  { notes: [349.2, 440, 523.3, 698.5, 1046.5], type: 'sine', stepMs: 32 },
};

/**
 * Dramatic 3-layer ultimate stinger:
 * rising air-shear wind whoosh + deep sub swell + family-matched power harmonic chord.
 */
function ultHorn({ family = 'cyber', gain = 0.095, spatial = null, delayMs = 0 } = {}) {
  const c = ready(spatial);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);
  const fam = ULT_CHORDS[family] ? family : 'cyber';
  const spec = ULT_CHORDS[fam];

  // Layer 1: Rising air-shear wind whoosh
  whoosh({
    f0: 210,
    f1: 2900,
    q: 2.2,
    durMs: 310,
    gain: gain * 0.82,
    pink: true,
    spatial,
    delayMs: baseDelay,
  });

  // Layer 2: Deep sub-bass swell and drop
  sweep(70, 118, 195, 'sine', gain * 0.85, spatial, baseDelay, 32);
  sweep(118, 46, 260, 'sine', gain * 0.76, spatial, baseDelay + 165, 10);

  // Layer 3: Family-matched power harmonic chord + signature accent
  digital({
    notes: spec.notes,
    stepMs: spec.stepMs,
    durMs: 290,
    type: spec.type,
    gain: gain * 0.56,
    spatial,
    delayMs: baseDelay + 55,
  });

  if (fam === 'blade' || fam === 'jab') {
    slash({ pitch: fam === 'blade' ? 1.05 : 1.2, bright: 1.25, durMs: 190, gain: gain * 0.78, spatial, delayMs: baseDelay + 70 });
  } else if (fam === 'heavy' || fam === 'shield') {
    heavySlam({ subF0: 140, subF1: 34, durMs: 280, gain: gain * 0.92, spatial, delayMs: baseDelay + 95 });
  } else if (fam === 'electric') {
    zap({ f0: 2800, f1: 320, durMs: 185, gain: gain * 0.76, spatial, delayMs: baseDelay + 75 });
  } else if (fam === 'water') {
    liquid({ f0: 320, f1: 1680, durMs: 230, gain: gain * 0.78, spatial, delayMs: baseDelay + 75 });
  } else if (fam === 'sniper') {
    beam({ f0: 620, f1: 1850, durMs: 240, gain: gain * 0.72, spatial, delayMs: baseDelay + 70 });
  } else if (fam === 'laptop') {
    noiseBurst({ durMs: 28, gain: gain * 0.55, filterType: 'bandpass', f0: 2900, q: 4.5, pink: false, attackMs: 1, spatial, delayMs: baseDelay + 85 });
    noiseBurst({ durMs: 32, gain: gain * 0.62, filterType: 'bandpass', f0: 3600, q: 4.0, pink: false, attackMs: 1, spatial, delayMs: baseDelay + 125 });
  }
}

export const AudioSynth = {
  getCtx,
  prime() { getCtx(); },
  isMuted() { return muted; },
  setMuted(m) {
    muted = !!m;
    applyGain();
  },
  getVolume() { return volume; },
  setVolume(v) {
    const n = Number(v);
    volume = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : volume;
    applyGain();
  },
  connectOut,
  tone,
  sweep,
  noiseBurst,
  whoosh,
  slash,
  heavySlam,
  zap,
  beam,
  liquid,
  digital,
  trapSnap,
  ultHorn,
};

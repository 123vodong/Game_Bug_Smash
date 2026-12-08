// Procedural WebAudio synthesis engine and multi-bus mixer for Bug Smash.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// Zero external audio files, zero per-call AudioBuffer allocations.
// Routing topology:
//   [sfxGain, musicGain -> musicDuckGain, announcerGain]
//     -> masterGain -> DynamicsCompressorNode -> destination
// Uses a lazy singleton AudioContext, click-free AudioParam ramping,
// tab-visibility auto-suspend, and two pre-allocated 2.0-second noise buffers
// (white + Paul Kellet pink).

let ctx = null;
let masterGain = null;
let sfxGain = null;
let musicGain = null;
let musicDuckGain = null;
let announcerGain = null;
let compressor = null;
let whiteBuf = null;
let pinkBuf = null;

let muted = false;
let hidden = typeof document !== 'undefined' ? !!document.hidden : false;
let suspendTimer = null;
let visListenersAttached = false;

const busVols = {
  master: 0.8,
  sfx: 1.0,
  music: 0.55,
  announcer: 0.9,
};

let duckTimer = null;
let duckUntil = 0;
let duckDepth = 1.0;

const visListeners = new Set();
const mixListeners = new Set();

function clamp01(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
}

// Quadratic perceptual slider curve: spreads audible resolution across 0..1
// and reaches digital silence at 0.
function sliderToGain(v) {
  const c = clamp01(v, 0);
  return c <= 0.0005 ? 0 : c * c;
}

function safeFreq(f) {
  return Number.isFinite(f) ? Math.max(20, Math.min(20000, f)) : 440;
}

function safeDur(durMs) {
  return Math.max(0.008, (Number.isFinite(durMs) ? durMs : 80) / 1000);
}

function safeGain(g) {
  return Number.isFinite(g) ? Math.max(0.0002, Math.min(1.5, g)) : 0.06;
}

function notifyMix() {
  for (const fn of mixListeners) {
    try { fn(); } catch {}
  }
}

function notifyVisibility(isNowHidden) {
  for (const fn of visListeners) {
    try { fn(isNowHidden); } catch {}
  }
}

/**
 * Click-free gain ramp helper using cancelScheduledValues + setTargetAtTime.
 * Reaches true 0 after 80ms (or 4.5*tcSec if longer) when target <= 0.0001.
 */
export function rampGain(param, target, tcSec = 0.018, audioCtx = ctx) {
  if (!param) return;
  const raw = Math.max(0, Number.isFinite(target) ? target : 0);
  const safeTarget = Math.max(0.0001, raw);
  const tc = Math.max(0.002, Number.isFinite(tcSec) ? tcSec : 0.018);

  if (!audioCtx) {
    try { param.value = raw; } catch {}
    return;
  }

  const now = audioCtx.currentTime;
  try {
    const cur = Number.isFinite(param.value) ? param.value : safeTarget;
    param.cancelScheduledValues(now);
    param.setValueAtTime(cur, now);
    param.setTargetAtTime(safeTarget, now, tc);
    if (raw <= 0.0001) {
      param.setValueAtTime(0, now + Math.max(0.08, tc * 4.5));
    }
  } catch {
    try { param.value = raw; } catch {}
  }
}

function applyMasterGain(tcSec = 0.018) {
  if (!masterGain) return;
  const target = (muted || hidden) ? 0 : sliderToGain(busVols.master);
  rampGain(masterGain.gain, target, (muted || hidden) ? Math.min(tcSec, 0.015) : tcSec, ctx);
}

function applyBusNode(bus, tcSec = 0.018) {
  if (bus === 'master') {
    applyMasterGain(tcSec);
    return;
  }
  const node = bus === 'sfx' ? sfxGain : bus === 'music' ? musicGain : bus === 'announcer' ? announcerGain : null;
  if (!node) return;
  rampGain(node.gain, sliderToGain(busVols[bus]), tcSec, ctx);
}

function handleHide() {
  if (hidden) return;
  hidden = true;
  if (suspendTimer) {
    clearTimeout(suspendTimer);
    suspendTimer = null;
  }
  if (masterGain && ctx) {
    rampGain(masterGain.gain, 0, 0.015, ctx);
  }
  notifyVisibility(true);
  if (ctx && ctx.state === 'running' && typeof ctx.suspend === 'function') {
    suspendTimer = setTimeout(() => {
      suspendTimer = null;
      if (hidden && ctx && ctx.state === 'running') {
        try { ctx.suspend(); } catch {}
      }
    }, 45);
  }
}

function handleShow() {
  if (!hidden) return;
  hidden = false;
  if (suspendTimer) {
    clearTimeout(suspendTimer);
    suspendTimer = null;
  }
  if (ctx && !muted && busVols.master > 0) {
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try { ctx.resume(); } catch {}
    }
    applyMasterGain(0.025);
  }
  notifyVisibility(false);
}

function attachVisibilityListeners() {
  if (visListenersAttached) return;
  visListenersAttached = true;
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    hidden = !!document.hidden;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) handleHide();
      else handleShow();
    });
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', () => handleHide());
    window.addEventListener('pageshow', () => {
      if (typeof document === 'undefined' || !document.hidden) handleShow();
    });
  }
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
      attachVisibilityListeners();

      const now = ctx.currentTime;
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime((muted || hidden) ? 0 : sliderToGain(busVols.master), now);

      sfxGain = ctx.createGain();
      sfxGain.gain.setValueAtTime(sliderToGain(busVols.sfx), now);

      musicGain = ctx.createGain();
      musicGain.gain.setValueAtTime(sliderToGain(busVols.music), now);

      musicDuckGain = ctx.createGain();
      musicDuckGain.gain.setValueAtTime(duckDepth, now);

      announcerGain = ctx.createGain();
      announcerGain.gain.setValueAtTime(sliderToGain(busVols.announcer), now);

      sfxGain.connect(masterGain);
      musicGain.connect(musicDuckGain);
      musicDuckGain.connect(masterGain);
      announcerGain.connect(masterGain);

      try {
        if (typeof ctx.createDynamicsCompressor === 'function') {
          compressor = ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-14, now);
          compressor.knee.setValueAtTime(18, now);
          compressor.ratio.setValueAtTime(6, now);
          compressor.attack.setValueAtTime(0.004, now);
          compressor.release.setValueAtTime(0.14, now);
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
      sfxGain = null;
      musicGain = null;
      musicDuckGain = null;
      announcerGain = null;
      return null;
    }
  }
  if (!hidden && ctx.state === 'suspended') {
    try { ctx.resume(); } catch {}
  }
  return ctx;
}

function resolveDest(destOrBus) {
  if (!destOrBus || destOrBus === 'sfx') return sfxGain || masterGain;
  if (typeof destOrBus === 'string') {
    if (destOrBus === 'music') return musicGain || masterGain;
    if (destOrBus === 'announcer') return announcerGain || masterGain;
    if (destOrBus === 'master') return masterGain;
    return sfxGain || masterGain;
  }
  return destOrBus;
}

function ready(spatial, bus = 'sfx') {
  if (muted || hidden || busVols.master <= 0.0005) return null;
  if (typeof bus === 'string' && Object.prototype.hasOwnProperty.call(busVols, bus) && busVols[bus] <= 0.0005) {
    return null;
  }
  if (spatial && typeof spatial.gain === 'number' && spatial.gain <= 0.01) return null;
  const c = getCtx();
  if (!c || !masterGain) return null;
  return c;
}

// ----------------------------------------------------------------- mixer API

export function getContext() {
  return getCtx();
}

export function getBus(bus = 'sfx') {
  if (!ctx) getCtx();
  return resolveDest(bus);
}

export function setBusVolume(bus, v) {
  const key = Object.prototype.hasOwnProperty.call(busVols, bus) ? bus : 'master';
  const next = clamp01(v, busVols[key]);
  busVols[key] = next;
  applyBusNode(key, 0.018);
  notifyMix();
  return next;
}

export function getBusVolume(bus = 'master') {
  return Object.prototype.hasOwnProperty.call(busVols, bus) ? busVols[bus] : busVols.master;
}

/**
 * Sidechain-style smooth ducking on dedicated musicDuckGain so user's musicVolume
 * slider is never overwritten. Overlapping ducks hold the deepest dip and longest window.
 */
export function duckMusic(depth = 0.48, holdMs = 900) {
  const targetDepth = Math.max(0.05, Math.min(1, Number.isFinite(depth) ? depth : 0.48));
  const hold = Math.max(80, Number.isFinite(holdMs) ? holdMs : 900);
  const nowMs = Date.now();

  duckDepth = Math.min(duckDepth, targetDepth);
  duckUntil = Math.max(duckUntil, nowMs + hold);

  if (musicDuckGain && ctx) {
    rampGain(musicDuckGain.gain, duckDepth, 0.04, ctx);
  }

  if (duckTimer) clearTimeout(duckTimer);
  const delay = Math.max(40, duckUntil - nowMs);
  duckTimer = setTimeout(() => {
    duckTimer = null;
    duckDepth = 1.0;
    duckUntil = 0;
    if (musicDuckGain && ctx) {
      rampGain(musicDuckGain.gain, 1.0, 0.28, ctx);
    }
  }, delay);
}

export function getNoiseBuffer(pink = false) {
  if (!ctx) getCtx();
  return pink ? pinkBuf : whiteBuf;
}

export function isHidden() {
  return hidden;
}

export function onVisibilityChange(fn) {
  if (typeof fn !== 'function') return () => {};
  visListeners.add(fn);
  return () => { visListeners.delete(fn); };
}

export function onMixChange(fn) {
  if (typeof fn !== 'function') return () => {};
  mixListeners.add(fn);
  return () => { mixListeners.delete(fn); };
}

/**
 * Connect an audio node to a named bus ('sfx' | 'music' | 'announcer' | 'master')
 * or an explicit AudioNode, with optional spatial attenuation and stereo panning.
 * Returns false and skips routing when spatial.gain <= 0.01.
 */
export function connectOut(c, node, spatial, destOrBus = 'sfx') {
  const dest = resolveDest(destOrBus);
  if (!c || !node || !dest) return false;
  const sGain = spatial && typeof spatial.gain === 'number' ? spatial.gain : 1;
  if (sGain <= 0.01) return false;

  const now = c.currentTime;
  let tail = node;
  if (Math.abs(sGain - 1) > 0.002) {
    const sg = c.createGain();
    sg.gain.setValueAtTime(Math.max(0, Math.min(2, sGain)), now);
    tail.connect(sg);
    tail = sg;
  }

  const pan = spatial && typeof spatial.pan === 'number' ? spatial.pan : 0;
  if (Math.abs(pan) > 0.03 && typeof c.createStereoPanner === 'function') {
    try {
      const p = c.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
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

function attachCleanup(src, nodes) {
  if (!src) return;
  src.onended = () => {
    try { src.disconnect(); } catch {}
    for (let i = 0; i < nodes.length; i++) {
      try { nodes[i].disconnect(); } catch {}
    }
  };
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

function tone(freq, durMs, type = 'sine', gain = 0.06, attackMs = 4, spatial = null, delayMs = 0, bus = 'sfx') {
  const c = ready(spatial, bus);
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
  if (!connectOut(c, g, spatial, bus)) return;
  attachCleanup(osc, [g]);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function sweep(f0, f1, durMs, type = 'square', gain = 0.06, spatial = null, delayMs = 0, attackMs = 5, bus = 'sfx') {
  const c = ready(spatial, bus);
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
  if (!connectOut(c, g, spatial, bus)) return;
  attachCleanup(osc, [g]);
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
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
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
  if (!connectOut(c, g, spatial, bus)) {
    try { src.stop(t0); } catch {}
    return;
  }
  attachCleanup(src, [filter, g]);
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
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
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
  if (!connectOut(c, g, spatial, bus)) {
    try { src.stop(t0); } catch {}
    return;
  }
  attachCleanup(src, [bp, g]);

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
  if (!connectOut(c, gAir, spatial, bus)) {
    try { srcAir.stop(t0); } catch {}
    return;
  }
  attachCleanup(srcAir, [hp, shelf, gAir]);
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
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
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
    bus,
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
    bus,
  });

  sweep(2350 * p * b, 920 * p, durMs * 0.48, 'triangle', gain * 0.22, spatial, baseDelay + 4, 2, bus);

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
    bus,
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
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);

  sweep(subF0, subF1, durMs, 'sine', gain * 1.05, spatial, baseDelay, 3, bus);
  sweep(subF0 * 1.85, Math.max(30, subF1 * 1.35), durMs * 0.62, 'triangle', gain * 0.45, spatial, baseDelay, 2, bus);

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
    bus,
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
    bus,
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
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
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
    bus,
  });

  sweep(f0, f1, durMs, 'sawtooth', gain * 0.52, spatial, baseDelay, 2, bus);
  sweep(
    Math.max(120, f0 * 0.68),
    Math.max(80, f1 * 1.55),
    durMs * 0.54,
    'square',
    gain * 0.28,
    spatial,
    baseDelay + Math.round(durMs * 0.22),
    2,
    bus,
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
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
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
  if (!connectOut(c, g, spatial, bus)) return;
  attachCleanup(osc1, [osc2, bp, g]);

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
    bus,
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
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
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
    bus,
  });

  sweep(f0, f0 * 2.35, Math.min(72, durMs * 0.45), 'sine', gain * 0.52, spatial, baseDelay + 10, 2, bus);
  sweep(
    f0 * 1.35,
    Math.max(f0 * 2.0, f1 * 1.15),
    Math.min(82, durMs * 0.5),
    'sine',
    gain * 0.42,
    spatial,
    baseDelay + Math.round(durMs * 0.3),
    2,
    bus,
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
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
  if (!c || !Array.isArray(notes) || notes.length === 0) return;
  const baseDelay = Math.max(0, delayMs || 0);
  for (let i = 0; i < notes.length; i++) {
    const f = notes[i];
    if (!Number.isFinite(f)) continue;
    const decay = Math.max(0.55, 1 - i * 0.06);
    tone(f, durMs, type, gain * decay, 3, spatial, baseDelay + i * stepMs, bus);
  }
}

/**
 * Mechanical trap snap: spring click + high-Q metallic jaw snap + tight low thump.
 */
function trapSnap({ gain = 0.09, spatial = null, delayMs = 0, bus = 'sfx' } = {}) {
  const c = ready(spatial, bus);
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
    bus,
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
    bus,
  });

  sweep(1950, 720, 55, 'square', gain * 0.34, spatial, baseDelay + 4, 1, bus);
  sweep(220, 62, 85, 'triangle', gain * 0.72, spatial, baseDelay + 8, 2, bus);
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
function ultHorn({ family = 'cyber', gain = 0.095, spatial = null, delayMs = 0, bus = 'sfx' } = {}) {
  const c = ready(spatial, bus);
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
    bus,
  });

  // Layer 2: Deep sub-bass swell and drop
  sweep(70, 118, 195, 'sine', gain * 0.85, spatial, baseDelay, 32, bus);
  sweep(118, 46, 260, 'sine', gain * 0.76, spatial, baseDelay + 165, 10, bus);

  // Layer 3: Family-matched power harmonic chord + signature accent
  digital({
    notes: spec.notes,
    stepMs: spec.stepMs,
    durMs: 290,
    type: spec.type,
    gain: gain * 0.56,
    spatial,
    delayMs: baseDelay + 55,
    bus,
  });

  if (fam === 'blade' || fam === 'jab') {
    slash({ pitch: fam === 'blade' ? 1.05 : 1.2, bright: 1.25, durMs: 190, gain: gain * 0.78, spatial, delayMs: baseDelay + 70, bus });
  } else if (fam === 'heavy' || fam === 'shield') {
    heavySlam({ subF0: 140, subF1: 34, durMs: 280, gain: gain * 0.92, spatial, delayMs: baseDelay + 95, bus });
  } else if (fam === 'electric') {
    zap({ f0: 2800, f1: 320, durMs: 185, gain: gain * 0.76, spatial, delayMs: baseDelay + 75, bus });
  } else if (fam === 'water') {
    liquid({ f0: 320, f1: 1680, durMs: 230, gain: gain * 0.78, spatial, delayMs: baseDelay + 75, bus });
  } else if (fam === 'sniper') {
    beam({ f0: 620, f1: 1850, durMs: 240, gain: gain * 0.72, spatial, delayMs: baseDelay + 70, bus });
  } else if (fam === 'laptop') {
    noiseBurst({ durMs: 28, gain: gain * 0.55, filterType: 'bandpass', f0: 2900, q: 4.5, pink: false, attackMs: 1, spatial, delayMs: baseDelay + 85, bus });
    noiseBurst({ durMs: 32, gain: gain * 0.62, filterType: 'bandpass', f0: 3600, q: 4.0, pink: false, attackMs: 1, spatial, delayMs: baseDelay + 125, bus });
  }
}

/**
 * Crisp metallic armor-plate shatter transient: resonant bandpass crack + sharp highpass
 * snap + bright steel ring sweep.
 */
function metallicCrack({
  f0 = 2400,
  f1 = 940,
  durMs = 75,
  gain = 0.085,
  spatial = null,
  delayMs = 0,
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);

  noiseBurst({
    durMs: Math.min(24, durMs * 0.35),
    gain: gain * 0.72,
    filterType: 'highpass',
    f0: 3400,
    q: 1.8,
    pink: false,
    attackMs: 1,
    spatial,
    delayMs: baseDelay,
    bus,
  });

  noiseBurst({
    durMs,
    gain: gain * 0.9,
    filterType: 'bandpass',
    f0,
    f1,
    q: 5.5,
    pink: false,
    attackMs: 1,
    spatial,
    delayMs: baseDelay + 2,
    bus,
  });

  sweep(f0 * 0.78, Math.max(240, f1 * 1.15), durMs * 0.9, 'triangle', gain * 0.42, spatial, baseDelay + 4, 2, bus);
}

/**
 * Prismatic harmonic shimmer chord: detuned sine/triangle voices + gentle high-air glint.
 */
function shimmerChord({
  notes = [523.3, 784, 1046.5, 1568],
  durMs = 360,
  gain = 0.052,
  detuneCents = 7,
  spatial = null,
  delayMs = 0,
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
  if (!c || !Array.isArray(notes) || notes.length === 0) return;
  const baseDelay = Math.max(0, delayMs || 0);
  const t0 = c.currentTime + baseDelay / 1000;
  const dur = safeDur(durMs);
  const att = Math.min(dur * 0.35, 0.022);
  const perVoice = safeGain(gain / Math.sqrt(notes.length));

  for (let i = 0; i < notes.length; i++) {
    const f = notes[i];
    if (!Number.isFinite(f)) continue;
    const oscA = c.createOscillator();
    const oscB = c.createOscillator();
    const g = c.createGain();

    oscA.type = 'sine';
    oscB.type = 'triangle';
    const start = t0 + i * 0.012;
    const fSafe = safeFreq(f);
    oscA.frequency.setValueAtTime(fSafe, start);
    oscB.frequency.setValueAtTime(fSafe, start);
    if (oscB.detune && typeof oscB.detune.setValueAtTime === 'function') {
      oscB.detune.setValueAtTime(detuneCents, start);
    }

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(perVoice, start + att);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    oscA.connect(g);
    oscB.connect(g);
    if (!connectOut(c, g, spatial, bus)) continue;
    attachCleanup(oscA, [oscB, g]);

    oscA.start(start);
    oscB.start(start);
    oscA.stop(start + dur + 0.02);
    oscB.stop(start + dur + 0.02);
  }

  noiseBurst({
    durMs: durMs * 0.78,
    gain: gain * 0.36,
    filterType: 'bandpass',
    f0: 3400,
    f1: 5400,
    q: 4.2,
    pink: false,
    attackMs: 18,
    spatial,
    delayMs: baseDelay + 12,
    bus,
  });
}

/**
 * Energetic cyber-synth powerup swell: dual detuned filtered oscillators sweeping upward
 * + rising sub anchor + airy pink-noise lift.
 */
function powerSwell({
  f0 = 196,
  f1 = 784,
  durMs = 340,
  gain = 0.075,
  spatial = null,
  delayMs = 0,
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);
  const t0 = c.currentTime + baseDelay / 1000;
  const dur = safeDur(durMs);
  const peak = safeGain(gain);

  const osc1 = c.createOscillator();
  const osc2 = c.createOscillator();
  const lp = c.createBiquadFilter();
  const g = c.createGain();

  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(safeFreq(f0), t0);
  osc1.frequency.exponentialRampToValueAtTime(safeFreq(f1), t0 + dur);
  osc2.frequency.setValueAtTime(safeFreq(f0 * 1.5), t0);
  osc2.frequency.exponentialRampToValueAtTime(safeFreq(f1 * 1.5), t0 + dur);

  lp.type = 'lowpass';
  lp.Q.setValueAtTime(2.6, t0);
  lp.frequency.setValueAtTime(safeFreq(Math.max(360, f0 * 2.4)), t0);
  lp.frequency.exponentialRampToValueAtTime(safeFreq(Math.min(7200, f1 * 5.2)), t0 + dur);

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak * 0.85, t0 + dur * 0.72);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc1.connect(lp);
  osc2.connect(lp);
  lp.connect(g);
  if (!connectOut(c, g, spatial, bus)) return;
  attachCleanup(osc1, [osc2, lp, g]);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + 0.02);
  osc2.stop(t0 + dur + 0.02);

  sweep(76, 152, durMs * 0.88, 'sine', gain * 0.72, spatial, baseDelay, Math.round(durMs * 0.4), bus);
  whoosh({
    f0: 340,
    f1: 3200,
    q: 2.5,
    durMs: durMs * 0.92,
    gain: gain * 0.62,
    pink: true,
    spatial,
    delayMs: baseDelay,
    bus,
  });
}

/**
 * Heavy low-end metallic tower-ram impact: deep sub-bass thump + structural debris crunch
 * + resonant steel-anvil clang.
 */
function metalRam({
  subF0 = 95,
  subF1 = 34,
  durMs = 360,
  gain = 0.125,
  spatial = null,
  delayMs = 0,
  bus = 'sfx',
} = {}) {
  const c = ready(spatial, bus);
  if (!c) return;
  const baseDelay = Math.max(0, delayMs || 0);

  // Layer 1: Deep sub-bass impact thump + mid-low punch body
  sweep(subF0, subF1, durMs, 'sine', gain * 1.15, spatial, baseDelay, 2, bus);
  sweep(subF0 * 2.1, Math.max(32, subF1 * 1.4), durMs * 0.55, 'triangle', gain * 0.55, spatial, baseDelay, 2, bus);

  // Layer 2: Heavy structural debris crunch
  noiseBurst({
    durMs: durMs * 0.92,
    gain: gain * 0.76,
    filterType: 'lowpass',
    f0: 1250,
    f1: 185,
    q: 1.5,
    pink: true,
    attackMs: 2,
    spatial,
    delayMs: baseDelay,
    bus,
  });

  // Layer 3: Metallic steel-ram clang & high-Q armor resonance
  noiseBurst({
    durMs: durMs * 0.45,
    gain: gain * 0.64,
    filterType: 'bandpass',
    f0: 2150,
    f1: 820,
    q: 6.5,
    pink: false,
    attackMs: 1,
    spatial,
    delayMs: baseDelay + 4,
    bus,
  });
  sweep(640, 280, durMs * 0.42, 'triangle', gain * 0.44, spatial, baseDelay + 2, 1, bus);
  sweep(1280, 510, durMs * 0.28, 'sawtooth', gain * 0.22, spatial, baseDelay + 4, 1, bus);
}

export const AudioSynth = {
  getCtx,
  getContext,
  prime() {
    getCtx();
    notifyMix();
  },
  isMuted() { return muted; },
  setMuted(m) {
    muted = !!m;
    applyMasterGain(muted ? 0.015 : 0.02);
    notifyMix();
  },
  getVolume() { return busVols.master; },
  setVolume(v) { return setBusVolume('master', v); },
  setBusVolume,
  getBusVolume,
  getBus,
  rampGain,
  duckMusic,
  getNoiseBuffer,
  isHidden,
  onVisibilityChange,
  onMixChange,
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
  metallicCrack,
  shimmerChord,
  powerSwell,
  metalRam,
};

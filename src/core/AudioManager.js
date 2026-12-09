// Procedural WebAudio SFX, adaptive BGM facade, and announcer cue manager for Bug Smash.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// All sounds are generated procedurally via AudioSynth and AudioMusic — no external audio assets.
// Bus volumes + mute come from SaveManager (volume, sfxVolume, musicVolume, announcerVolume, muted)
// at load and stay live-synced via SaveManager.onSettingsChange.

import { SaveManager } from './SaveManager.js';
import { AudioSynth as S } from './AudioSynth.js';
import { AudioMusic } from './AudioMusic.js';

const DEFAULT_BUS_VOLS = {
  master: 0.8,
  sfx: 1.0,
  music: 0.55,
  announcer: 0.9,
};

function readBusValue(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
}

function applySettings(s) {
  if (!s || typeof s !== 'object') return;
  if ('volume' in s) S.setBusVolume('master', readBusValue(s.volume, DEFAULT_BUS_VOLS.master));
  if ('sfxVolume' in s) S.setBusVolume('sfx', readBusValue(s.sfxVolume, DEFAULT_BUS_VOLS.sfx));
  if ('musicVolume' in s) S.setBusVolume('music', readBusValue(s.musicVolume, DEFAULT_BUS_VOLS.music));
  if ('announcerVolume' in s) S.setBusVolume('announcer', readBusValue(s.announcerVolume, DEFAULT_BUS_VOLS.announcer));
}

function syncFromSave() {
  try {
    S.setMuted(SaveManager.isMuted());
    const s = SaveManager.getSettings() || {};
    S.setBusVolume('master', readBusValue(s.volume, DEFAULT_BUS_VOLS.master));
    S.setBusVolume('sfx', readBusValue(s.sfxVolume, DEFAULT_BUS_VOLS.sfx));
    S.setBusVolume('music', readBusValue(s.musicVolume, DEFAULT_BUS_VOLS.music));
    S.setBusVolume('announcer', readBusValue(s.announcerVolume, DEFAULT_BUS_VOLS.announcer));
  } catch {}
}

syncFromSave();
try {
  SaveManager.onSettingsChange?.((s) => applySettings(s));
} catch {}

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

// Local vs non-local detection so nearby bots never starve local player throttles or voice priority.
function isLocalSpatial(spatial, explicitLocal = undefined) {
  if (explicitLocal === true) return true;
  if (explicitLocal === false) return false;
  if (!spatial) return true;
  if (spatial.isLocal === true || spatial.local === true) return true;
  if (spatial.isLocal === false || spatial.local === false) return false;
  if (spatial.priority === 'local' || spatial.priority === 'critical') return true;
  if (typeof spatial.gain === 'number' && Number.isFinite(spatial.gain) && spatial.gain >= 0.95) return true;
  return false;
}

function voicePrio(isLocal, criticalIfLocal = false) {
  if (isLocal) return criticalIfLocal ? 'critical' : 'local';
  return 'combat';
}

// Per-sound cooldowns scoped by local vs remote so 5v5 teamfights stay crisp
// and bot actions can never starve local player feedback.
const lastAt = Object.create(null);
function throttled(key, ms, isLocal = false) {
  const scopedKey = isLocal ? (key + ':L') : key;
  const now = nowMs();
  if (now - (lastAt[scopedKey] || -1e9) < ms) return true;
  lastAt[scopedKey] = now;
  return false;
}

function isAudible(spatial) {
  return !(spatial && typeof spatial.gain === 'number' && spatial.gain <= 0.01);
}

function jitter(spread = 0.08) {
  return 1 + (Math.random() * 2 - 1) * spread;
}

/**
 * Lowpass-filtered tonal voice for rich synth-brass announcer stabs, UI thuds, and
 * filtered office pager pulses without raw sawtooth/square harshness.
 * Properly cleans up all spatial/filter/reverb nodes returned by AudioSynth.connectOut.
 */
function filteredTone({
  freq = 440,
  freqEnd = null,
  durMs = 160,
  type = 'sawtooth',
  gain = 0.06,
  cutoff = 2000,
  cutoffEnd = null,
  q = 1.2,
  attackMs = 6,
  delayMs = 0,
  spatial = null,
  bus = 'announcer',
  priority = null,
  reverb = null,
  saturate = null,
} = {}) {
  if (S.isMuted() || S.isHidden()) return;
  if (S.getBusVolume('master') <= 0.0005 || S.getBusVolume(bus) <= 0.0005) return;
  if (!isAudible(spatial)) return;

  const c = S.getContext();
  if (!c) return;
  const now = c.currentTime;
  const t0 = now + Math.max(0, (delayMs || 0) / 1000);
  const dur = Math.max(0.015, (Number.isFinite(durMs) ? durMs : 160) / 1000);
  const att = Math.min(dur * 0.5, Math.max(0.002, (attackMs || 6) / 1000));
  const peak = Math.max(0.0005, Math.min(0.6, gain));

  const osc = c.createOscillator();
  const flt = c.createBiquadFilter();
  const g = c.createGain();

  osc.type = type;
  const fStart = Math.max(30, Math.min(18000, freq));
  osc.frequency.setValueAtTime(fStart, t0);
  if (freqEnd != null && Number.isFinite(freqEnd) && Math.abs(freqEnd - fStart) > 0.5) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, Math.min(18000, freqEnd)), t0 + dur);
  }

  flt.type = 'lowpass';
  const cStart = Math.max(80, Math.min(18000, cutoff));
  flt.frequency.setValueAtTime(cStart, t0);
  flt.Q.setValueAtTime(Math.max(0.4, Math.min(8, q)), t0);
  if (cutoffEnd != null && Number.isFinite(cutoffEnd) && Math.abs(cutoffEnd - cStart) > 1) {
    flt.frequency.exponentialRampToValueAtTime(Math.max(80, Math.min(18000, cutoffEnd)), t0 + dur);
  }

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(flt);
  flt.connect(g);
  const outOpts = (priority || reverb != null || saturate) ? { priority, reverb, saturate } : null;
  const outNodes = S.connectOut(c, g, spatial, bus, outOpts);
  if (!outNodes) {
    try { osc.disconnect(); flt.disconnect(); g.disconnect(); } catch {}
    return;
  }

  osc.onended = () => {
    try { osc.disconnect(); } catch {}
    try { flt.disconnect(); } catch {}
    try { g.disconnect(); } catch {}
    if (Array.isArray(outNodes)) {
      for (let i = 0; i < outNodes.length; i++) {
        try { outNodes[i]?.disconnect(); } catch {}
      }
    }
  };
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// ----------------------------------------------------------------- recall channel voice

let recallVoice = null;
let recallWatchdog = null;

function stopRecallChannel() {
  if (recallWatchdog) {
    clearTimeout(recallWatchdog);
    recallWatchdog = null;
  }
  const v = recallVoice;
  recallVoice = null;
  if (!v) return;

  const { ctx, osc1, osc2, filter, gain } = v;
  try {
    const now = ctx.currentTime;
    const cur = Math.max(0.0001, Number.isFinite(gain.gain.value) ? gain.gain.value : 0.0001);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(cur, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc1.onended = () => {
      try { osc1.disconnect(); } catch {}
      try { osc2.disconnect(); } catch {}
      try { filter.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
    };
    osc1.stop(now + 0.07);
    osc2.stop(now + 0.07);
  } catch {
    try { osc1.disconnect(); } catch {}
    try { osc2.disconnect(); } catch {}
    try { filter.disconnect(); } catch {}
    try { gain.disconnect(); } catch {}
  }
}

function updateRecallChannel(progress) {
  if (S.isMuted() || S.isHidden() || S.getBusVolume('master') <= 0.005 || S.getBusVolume('sfx') <= 0.005) {
    stopRecallChannel();
    return;
  }

  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const c = S.getContext();
  const dest = S.getBus('sfx');
  if (!c || !dest) return;

  if (!recallVoice || recallVoice.ctx !== c) {
    stopRecallChannel();
    const now = c.currentTime;
    const osc1 = c.createOscillator();
    const osc2 = c.createOscillator();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(220, now);
    osc2.frequency.setValueAtTime(330, now);

    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.2, now);
    filter.frequency.setValueAtTime(640, now);

    gain.gain.setValueAtTime(0.0001, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc1.start(now);
    osc2.start(now);
    recallVoice = { ctx: c, osc1, osc2, filter, gain };
  }

  const now = c.currentTime;
  const baseHz = 220 * Math.pow(3.0, p); // smooth 220 Hz -> 660 Hz escalation
  const fifthHz = baseHz * 1.5;          // cyber fifth harmonic 330 Hz -> 990 Hz
  const cutHz = 640 + p * 2160;
  const vol = 0.022 + p * 0.036;

  try {
    recallVoice.osc1.frequency.setTargetAtTime(baseHz, now, 0.055);
    recallVoice.osc2.frequency.setTargetAtTime(fifthHz, now, 0.055);
    recallVoice.filter.frequency.setTargetAtTime(cutHz, now, 0.06);
    recallVoice.gain.gain.setTargetAtTime(vol, now, 0.045);
  } catch {}

  if (recallWatchdog) clearTimeout(recallWatchdog);
  recallWatchdog = setTimeout(() => {
    recallWatchdog = null;
    stopRecallChannel();
  }, 420);
}

// ----------------------------------------------------------------- announcer cue queue

const ANN_MAX_LEN = 3;
const ANN_DEFAULT_DURATION_MS = 680;
const ANN_DURATION_MS = {
  penta: 1650,
  crunch: 1100,
  ace: 900,
  release_soul: 880,
  quadra: 820,
  inhib_down: 800,
  deadline: 760,
  first_blood: 720,
  triple: 720,
  shutdown: 720,
  streak: 680,
  double: 680,
  herald: 680,
  golden: 680,
  inhib_respawn: 680,
  plates_fall: 680,
  tower_down: 680,
  inhib_soon: 580,
};

const ANN_PRIORITY = {
  penta: 14,
  ace: 13,
  quadra: 12,
  triple: 11,
  first_blood: 10,
  deadline: 9,
  release_soul: 8,
  crunch: 7,
  inhib_down: 7,
  shutdown: 6,
  streak: 5,
  herald: 5,
  double: 4,
  golden: 3,
  inhib_respawn: 3,
  plates_fall: 2,
  inhib_soon: 2,
  tower_down: 1,
};

const annQueue = [];
let annTimer = null;
let annBusyUntil = -1e9;
let annSeq = 0;

function annDurationOf(cue) {
  return ANN_DURATION_MS[cue] || ANN_DEFAULT_DURATION_MS;
}

function clearAnnouncerQueue() {
  annQueue.length = 0;
  annBusyUntil = -1e9;
  if (annTimer) {
    clearTimeout(annTimer);
    annTimer = null;
  }
}

function playAnnouncerCue(cue, opts = {}) {
  const B = 'announcer';
  switch (cue) {
    case 'first_blood':
      S.duckMusic(0.45, 900);
      // Office PA chime lead-in -> minor-to-fifth brassy sawtooth stab + sub-drop
      S.tone(784, 130, 'sine', 0.065, 4, null, 0, B);
      S.tone(622.3, 120, 'sine', 0.055, 4, null, 95, B);
      filteredTone({ freq: 293.7, durMs: 170, type: 'sawtooth', gain: 0.072, cutoff: 1850, cutoffEnd: 900, delayMs: 185, bus: B });
      filteredTone({ freq: 440, durMs: 360, type: 'sawtooth', gain: 0.082, cutoff: 2600, cutoffEnd: 1100, delayMs: 300, bus: B });
      S.sweep(130, 45, 340, 'sine', 0.09, null, 290, 5, B);
      return true;

    case 'double':
      S.duckMusic(0.65, 550);
      // Ascending bright 2-note triangle/sine fifth + tight air whoosh
      S.whoosh({ f0: 620, f1: 2800, q: 2.8, durMs: 150, gain: 0.042, pink: true, bus: B });
      S.tone(587.3, 150, 'triangle', 0.068, 3, null, 0, B);
      S.tone(587.3, 130, 'sine', 0.04, 3, null, 0, B);
      S.tone(880, 240, 'triangle', 0.076, 3, null, 110, B);
      S.tone(880, 210, 'sine', 0.048, 3, null, 110, B);
      return true;

    case 'triple':
      S.duckMusic(0.55, 750);
      // 3-step heroic triad + shimmer harmonic overtone (1568 Hz)
      S.digital({ notes: [523.3, 659.3, 784], stepMs: 85, durMs: 210, type: 'triangle', gain: 0.074, bus: B });
      S.tone(1568, 340, 'sine', 0.052, 8, null, 185, B);
      S.whoosh({ f0: 540, f1: 3100, q: 2.6, durMs: 210, gain: 0.044, pink: true, delayMs: 120, bus: B });
      return true;

    case 'quadra':
      S.duckMusic(0.48, 950);
      // 4-step escalating synth-brass fanfare + sub-swell (80 -> 130 Hz)
      S.sweep(80, 130, 340, 'sine', 0.078, null, 0, 35, B);
      filteredTone({ freq: 523.3, durMs: 135, type: 'sawtooth', gain: 0.064, cutoff: 2100, delayMs: 0, bus: B });
      filteredTone({ freq: 659.3, durMs: 145, type: 'sawtooth', gain: 0.068, cutoff: 2300, delayMs: 85, bus: B });
      filteredTone({ freq: 784.0, durMs: 165, type: 'sawtooth', gain: 0.074, cutoff: 2600, delayMs: 170, bus: B });
      filteredTone({ freq: 1046.5, durMs: 420, type: 'sawtooth', gain: 0.084, cutoff: 3200, cutoffEnd: 1300, delayMs: 260, bus: B });
      S.tone(1046.5, 390, 'triangle', 0.054, 6, null, 260, B);
      return true;

    case 'penta': {
      S.duckMusic(0.38, 1450);
      // 5-step triumphant power arpeggio + wide octave brass chord + radiant high overtone shimmer
      S.digital({ notes: [523.3, 659.3, 784, 1046.5, 1568], stepMs: 64, durMs: 220, type: 'triangle', gain: 0.068, bus: B });
      const chord = [261.6, 523.3, 784.0, 1046.5, 1568.0];
      for (let i = 0; i < chord.length; i++) {
        filteredTone({
          freq: chord[i],
          durMs: 840,
          type: i < 3 ? 'sawtooth' : 'triangle',
          gain: i === 0 ? 0.062 : 0.044,
          cutoff: 3100,
          cutoffEnd: 1150,
          attackMs: 18,
          delayMs: 310,
          bus: B,
        });
      }
      S.shimmerChord({ notes: [1046.5, 1318.5, 1568.0, 2093.0], durMs: 680, gain: 0.036, delayMs: 360, bus: B });
      S.sweep(92, 44, 480, 'sine', 0.084, null, 310, 12, B);
      S.noiseBurst({
        durMs: 1350,
        gain: 0.04,
        filterType: 'bandpass',
        f0: 3600,
        f1: 1800,
        q: 3.0,
        pink: false,
        attackMs: 45,
        delayMs: 280,
        bus: B,
      });
      return true;
    }

    case 'streak': {
      S.duckMusic(0.62, 680);
      // Escalating kill-streak cyber fanfare pitched smoothly by opts.streak (3..10+)
      const st = Math.max(3, Math.min(12, Number(opts.streak) || 3));
      const lift = 1 + (st - 3) * 0.042;
      S.whoosh({ f0: 520 * lift, f1: 2600 * lift, q: 2.5, durMs: 165, gain: 0.038, pink: true, bus: B });
      S.digital({
        notes: [440 * lift, 554.4 * lift, 659.3 * lift, 880 * lift],
        stepMs: 62,
        durMs: 185,
        type: 'triangle',
        gain: 0.062,
        bus: B,
      });
      filteredTone({
        freq: 880 * lift,
        durMs: 310,
        type: 'sawtooth',
        gain: 0.052,
        cutoff: 2400 * Math.min(1.25, lift),
        cutoffEnd: 1050,
        attackMs: 10,
        delayMs: 195,
        bus: B,
      });
      return true;
    }

    case 'shutdown': {
      S.duckMusic(0.58, 700);
      // Metallic power-down pitch drop + bounty-scaled gold chime (extra sparkle for >=450g shutdowns)
      const bounty = Math.max(0, Math.min(1000, Number(opts.bounty) || 0));
      const lift = 1 + (bounty / 1000) * 0.14;
      S.sweep(980, 210, 220, 'sawtooth', 0.054, null, 0, 4, B);
      S.noiseBurst({ durMs: 95, gain: 0.038, filterType: 'bandpass', f0: 2600, f1: 760, q: 6.0, pink: false, attackMs: 2, bus: B });
      S.tone(1318.5 * lift, 165, 'sine', 0.064, 3, null, 195, B);
      S.tone(1760.0 * lift, 260, 'triangle', 0.068, 3, null, 280, B);
      if (bounty >= 450) {
        S.tone(2093.0 * lift, 280, 'sine', 0.048, 4, null, 355, B);
      }
      return true;
    }

    case 'ace': {
      S.duckMusic(0.42, 1120);
      // Dual-tone office PA resonance -> allied triumphant fanfare OR enemy low warning horn
      S.tone(784.0, 210, 'sine', 0.058, 5, null, 0, B);
      S.tone(1174.7, 210, 'sine', 0.048, 5, null, 0, B);
      const isEnemy = opts.enemy === true || opts.ours === false || opts.ally === false;
      if (isEnemy) {
        filteredTone({ freq: 164.8, freqEnd: 123.5, durMs: 640, type: 'sawtooth', gain: 0.076, cutoff: 1200, cutoffEnd: 500, attackMs: 16, delayMs: 195, bus: B });
        S.sweep(123.5, 82.4, 520, 'triangle', 0.064, null, 260, 14, B);
      } else {
        const winChord = [523.3, 659.3, 784.0, 1046.5];
        for (let i = 0; i < winChord.length; i++) {
          filteredTone({ freq: winChord[i], durMs: 560, type: 'triangle', gain: 0.052, cutoff: 3200, attackMs: 12, delayMs: 190 + i * 24, bus: B });
        }
        S.shimmerChord({ notes: [1046.5, 1318.5, 1568.0], durMs: 520, gain: 0.036, delayMs: 280, bus: B });
      }
      return true;
    }

    case 'deadline':
      S.duckMusic(0.45, 1050);
      // Urgent office clock-tower double chime (659.3 -> 523.3 Hz) + deep deadline bass impact
      S.tone(659.3, 290, 'sine', 0.072, 4, null, 0, B);
      S.tone(1318.5, 180, 'triangle', 0.028, 4, null, 0, B);
      S.tone(523.3, 380, 'sine', 0.075, 4, null, 220, B);
      S.tone(1046.5, 220, 'triangle', 0.028, 4, null, 220, B);
      S.heavySlam({ subF0: 120, subF1: 34, durMs: 420, gain: 0.105, delayMs: 240, bus: B });
      return true;

    case 'golden':
      S.duckMusic(0.55, 800);
      // Sparkling gilded 4-note arpeggio + crisp register ping
      S.digital({ notes: [880, 1108.7, 1318.5, 1760], stepMs: 62, durMs: 210, type: 'sine', gain: 0.066, bus: B });
      S.noiseBurst({ durMs: 26, gain: 0.036, filterType: 'bandpass', f0: 4400, q: 7.5, pink: false, attackMs: 1, delayMs: 250, bus: B });
      S.tone(2637, 220, 'sine', 0.054, 2, null, 255, B);
      return true;

    case 'tower_down':
      S.duckMusic(0.62, 700);
      if (opts.ours === true) {
        // Urgent two-tone server-down drop (330 -> 220 Hz)
        S.tone(330, 210, 'triangle', 0.068, 4, null, 0, B);
        filteredTone({ freq: 330, durMs: 190, type: 'sawtooth', gain: 0.038, cutoff: 1400, delayMs: 0, bus: B });
        S.tone(220, 340, 'triangle', 0.072, 5, null, 180, B);
        filteredTone({ freq: 220, durMs: 320, type: 'sawtooth', gain: 0.042, cutoff: 1100, delayMs: 180, bus: B });
      } else {
        // Triumphant 3-note triad (523.3 -> 659.3 -> 784 Hz)
        S.digital({ notes: [523.3, 659.3, 784], stepMs: 80, durMs: 220, type: 'triangle', gain: 0.072, bus: B });
        S.tone(1046.5, 240, 'sine', 0.044, 6, null, 220, B);
      }
      return true;

    case 'crunch':
      S.duckMusic(0.42, 1100);
      // Prod-incident dual siren pulse (520 -> 920 Hz) locking into tense low octave drone hit
      S.sweep(520, 920, 200, 'square', 0.042, null, 0, 4, B);
      S.sweep(520, 920, 200, 'square', 0.045, null, 230, 4, B);
      filteredTone({ freq: 110, durMs: 620, type: 'sawtooth', gain: 0.076, cutoff: 950, cutoffEnd: 460, attackMs: 12, delayMs: 440, bus: B });
      filteredTone({ freq: 220, durMs: 620, type: 'sawtooth', gain: 0.058, cutoff: 1350, cutoffEnd: 620, attackMs: 12, delayMs: 440, bus: B });
      S.heavySlam({ subF0: 110, subF1: 38, durMs: 320, gain: 0.09, delayMs: 440, bus: B });
      return true;

    case 'plates_fall':
      S.duckMusic(0.65, 650);
      // Firewall Plating expiry cadence: descending metallic brass/triangle triad + plate release click
      S.metallicCrack({ f0: 2100, f1: 760, durMs: 70, gain: 0.058, bus: B });
      filteredTone({ freq: 659.3, durMs: 165, type: 'triangle', gain: 0.068, cutoff: 2600, delayMs: 35, bus: B });
      filteredTone({ freq: 523.3, durMs: 175, type: 'triangle', gain: 0.066, cutoff: 2200, delayMs: 145, bus: B });
      filteredTone({ freq: 392.0, durMs: 320, type: 'sawtooth', gain: 0.058, cutoff: 1500, cutoffEnd: 680, delayMs: 265, bus: B });
      return true;

    case 'herald':
      S.duckMusic(0.52, 850);
      // CI Runner deployment horn: mechanical bulldozer brass lift + servo air-whoosh + pipeline ping
      S.whoosh({ f0: 280, f1: 2100, q: 2.3, durMs: 240, gain: 0.052, pink: true, bus: B });
      filteredTone({ freq: 146.8, freqEnd: 196.0, durMs: 420, type: 'sawtooth', gain: 0.082, cutoff: 1600, cutoffEnd: 920, attackMs: 14, delayMs: 20, bus: B });
      filteredTone({ freq: 293.7, freqEnd: 392.0, durMs: 380, type: 'triangle', gain: 0.055, cutoff: 2400, attackMs: 14, delayMs: 40, bus: B });
      S.tone(880, 120, 'triangle', 0.056, 3, null, 250, B);
      S.tone(1318.5, 220, 'sine', 0.062, 3, null, 330, B);
      return true;

    case 'release_soul':
      S.duckMusic(0.42, 1150);
      // Release Soul unlock fanfare: cyber-synth powerup swell + radiant golden arpeggio + shimmer chord
      S.powerSwell({ f0: 196, f1: 784, durMs: 380, gain: 0.082, bus: B });
      S.digital({ notes: [523.3, 659.3, 784, 1046.5, 1318.5], stepMs: 46, durMs: 210, type: 'triangle', gain: 0.064, delayMs: 120, bus: B });
      S.shimmerChord({ notes: [523.3, 784.0, 1046.5, 1568.0], durMs: 520, gain: 0.062, delayMs: 300, bus: B });
      return true;

    case 'inhib_down':
      S.duckMusic(0.45, 980);
      // Deploy Gate destroyed: heavy server power-down sweep + metallic crack + urgent triad
      S.heavySlam({ subF0: 118, subF1: 38, durMs: 300, gain: 0.088, bus: B });
      S.sweep(640, 140, 280, 'sawtooth', 0.068, null, 20, 6, B);
      S.metallicCrack({ f0: 2200, f1: 720, durMs: 85, gain: 0.062, delayMs: 40, bus: B });
      filteredTone({ freq: 293.7, durMs: 185, type: 'sawtooth', gain: 0.068, cutoff: 1800, cutoffEnd: 880, delayMs: 140, bus: B });
      filteredTone({ freq: 349.2, durMs: 185, type: 'sawtooth', gain: 0.066, cutoff: 1900, cutoffEnd: 920, delayMs: 265, bus: B });
      filteredTone({ freq: 440.0, durMs: 340, type: 'triangle', gain: 0.072, cutoff: 2600, delayMs: 390, bus: B });
      return true;

    case 'inhib_soon':
      S.duckMusic(0.72, 480);
      // Deploy Gate 15s reboot warning: crisp 2-note system-boot ping
      S.tone(784.0, 110, 'triangle', 0.056, 3, null, 0, B);
      S.tone(1046.5, 165, 'sine', 0.062, 3, null, 120, B);
      return true;

    case 'inhib_respawn':
      S.duckMusic(0.56, 760);
      // Deploy Gate restored: ascending harmonic server-boot chime
      S.powerSwell({ f0: 220, f1: 660, durMs: 240, gain: 0.064, bus: B });
      S.digital({ notes: [523.3, 659.3, 784.0, 1046.5], stepMs: 48, durMs: 185, type: 'triangle', gain: 0.060, delayMs: 70, bus: B });
      S.shimmerChord({ notes: [523.3, 784.0, 1046.5], durMs: 360, gain: 0.052, delayMs: 240, bus: B });
      return true;

    default:
      return false;
  }
}

function flushAnnouncerQueue() {
  annTimer = null;
  if (annQueue.length === 0) return;
  if (S.isMuted() || S.isHidden() || S.getBusVolume('master') <= 0.005 || S.getBusVolume('announcer') <= 0.005) {
    annQueue.length = 0;
    annBusyUntil = -1e9;
    return;
  }

  const t = nowMs();
  const wait = annBusyUntil - t;
  if (wait > 8) {
    annTimer = setTimeout(flushAnnouncerQueue, wait);
    return;
  }

  const next = annQueue.shift();
  if (next) {
    const durMs = annDurationOf(next.cue);
    annBusyUntil = t + durMs;
    playAnnouncerCue(next.cue, next.opts);
    if (annQueue.length > 0) {
      annTimer = setTimeout(flushAnnouncerQueue, durMs);
    }
  }
}

function enqueueAnnouncer(rawCue, opts = {}) {
  let cue = String(rawCue || '').toLowerCase().trim();
  if (cue === 'tower') cue = 'tower_down';
  const prio = ANN_PRIORITY[cue];
  if (!prio) return false;

  if (S.isMuted() || S.isHidden() || S.getBusVolume('master') <= 0.005 || S.getBusVolume('announcer') <= 0.005) {
    return false;
  }

  const t = nowMs();
  if (annQueue.length === 0 && t >= annBusyUntil) {
    annBusyUntil = t + annDurationOf(cue);
    return playAnnouncerCue(cue, opts);
  }

  annQueue.push({ cue, opts, prio, seq: ++annSeq });
  annQueue.sort((a, b) => (b.prio - a.prio) || (a.seq - b.seq));
  if (annQueue.length > ANN_MAX_LEN) {
    annQueue.length = ANN_MAX_LEN;
  }

  if (!annTimer) {
    const delay = Math.max(10, annBusyUntil - t);
    annTimer = setTimeout(flushAnnouncerQueue, delay);
  }
  return true;
}

// Keep continuous recall hum and queued cues clean when switching browser tabs.
S.onVisibilityChange((isHiddenNow) => {
  if (isHiddenNow) {
    stopRecallChannel();
    clearAnnouncerQueue();
  }
});

// ----------------------------------------------------------------- champion audio families & timbre profiles

const CHAMP_FAMILY = {
  // blade (melee assassins)
  zero: 'blade',
  recruiter: 'blade',
  // heavy (melee tanks/wardens/vanguards)
  stack: 'heavy',
  roadmap: 'heavy',
  em: 'heavy',
  // shield (melee tanks/juggernauts)
  guard: 'shield',
  lex: 'shield',
  ledger: 'shield',
  // laptop (signature melee dev)
  dev: 'laptop',
  // jab (melee skirmishers/junglers)
  sprint: 'jab',
  closer: 'jab',
  courier: 'jab',
  growth: 'jab',
  // sonar (melee pager + ranged moderation warden)
  oncall: 'sonar',
  mod: 'sonar',
  // water (ranged liquid casters/supports)
  barista: 'water',
  cleaner: 'water',
  // sniper (ranged precision marksmen)
  tester: 'sniper',
  clip: 'sniper',
  // electric (ranged arcs + cabler melee cable-whip)
  embedded: 'electric',
  lint: 'electric',
  cabler: 'electric',
  router: 'electric',
  cloudy: 'electric',
  // cyber (ranged mages/marksmen/controllers)
  pixel: 'cyber',
  model: 'cyber',
  appdev: 'cyber',
  cache: 'cyber',
  wire: 'cyber',
  indie: 'cyber',
  arch: 'cyber',
  viral: 'cyber',
  // support (ranged enchanters/medics/catchers)
  ops: 'support',
  hr: 'support',
  ticket: 'support',
  aide: 'support',
};

// Authored per-champion pitch/brightness/body signature profiles across all 36 champions
// so champions sharing a weapon family remain audibly distinct in 5v5 fights.
const CHAMP_PROFILE = {
  pixel:     { pitch: 1.14, bright: 1.20, body: 0.90 },
  stack:     { pitch: 0.84, bright: 0.80, body: 1.20 },
  ops:       { pitch: 0.96, bright: 1.05, body: 1.02 },
  tester:    { pitch: 1.06, bright: 1.15, body: 0.98 },
  zero:      { pitch: 1.12, bright: 1.24, body: 0.88 },
  model:     { pitch: 0.86, bright: 0.92, body: 1.12 },
  guard:     { pitch: 0.88, bright: 0.86, body: 1.18 },
  cleaner:   { pitch: 1.12, bright: 1.16, body: 0.92 },
  courier:   { pitch: 1.16, bright: 1.14, body: 0.90 },
  embedded:  { pitch: 0.92, bright: 0.96, body: 1.08 },
  dev:       { pitch: 1.00, bright: 1.05, body: 1.04 },
  appdev:    { pitch: 1.18, bright: 1.16, body: 0.88 },
  sprint:    { pitch: 1.04, bright: 1.08, body: 0.96 },
  cache:     { pitch: 1.02, bright: 1.10, body: 0.98 },
  hr:        { pitch: 1.08, bright: 1.04, body: 0.94 },
  lint:      { pitch: 1.18, bright: 1.22, body: 0.88 },
  barista:   { pitch: 0.92, bright: 0.94, body: 1.08 },
  oncall:    { pitch: 1.06, bright: 1.12, body: 0.96 },
  lex:       { pitch: 0.98, bright: 1.06, body: 1.08 },
  closer:    { pitch: 0.94, bright: 1.02, body: 1.04 },
  growth:    { pitch: 1.22, bright: 1.18, body: 0.86 },
  wire:      { pitch: 1.08, bright: 1.02, body: 0.94 },
  indie:     { pitch: 1.24, bright: 1.26, body: 0.86 },
  mod:       { pitch: 0.88, bright: 1.04, body: 1.10 },
  ledger:    { pitch: 1.08, bright: 1.12, body: 1.02 },
  roadmap:   { pitch: 0.96, bright: 0.98, body: 1.10 },
  recruiter: { pitch: 0.94, bright: 1.02, body: 1.04 },
  arch:      { pitch: 0.82, bright: 0.94, body: 1.18 },
  cloudy:    { pitch: 1.04, bright: 1.14, body: 0.96 },
  router:    { pitch: 1.12, bright: 1.18, body: 0.92 },
  em:        { pitch: 1.06, bright: 1.04, body: 1.08 },
  cabler:    { pitch: 0.86, bright: 1.02, body: 1.14 },
  viral:     { pitch: 1.20, bright: 1.22, body: 0.88 },
  clip:      { pitch: 1.18, bright: 1.24, body: 0.90 },
  ticket:    { pitch: 0.88, bright: 0.96, body: 1.06 },
  aide:      { pitch: 1.16, bright: 1.14, body: 0.90 },
};

const VALID_FAMILIES = new Set([
  'blade', 'heavy', 'shield', 'laptop', 'jab', 'sonar',
  'water', 'sniper', 'electric', 'cyber', 'support',
]);

function getFamily(champId) {
  const id = String(champId || '').toLowerCase();
  if (CHAMP_FAMILY[id]) return CHAMP_FAMILY[id];
  if (VALID_FAMILIES.has(id)) return id;
  return 'cyber';
}

function getChampProfile(champId) {
  const id = String(champId || '').toLowerCase();
  if (CHAMP_PROFILE[id]) return CHAMP_PROFILE[id];
  if (!id) return { pitch: 1.0, bright: 1.0, body: 1.0 };
  // Deterministic hash fallback for any future/custom champion ID.
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const u1 = (h & 0xff) / 255;
  const u2 = ((h >>> 8) & 0xff) / 255;
  return {
    pitch: 0.90 + u1 * 0.24,
    bright: 0.90 + u2 * 0.24,
    body: 1.08 - u1 * 0.16,
  };
}

function normalizeSlot(slot) {
  if (typeof slot === 'number') return 'qwer'[slot] || 'q';
  const s = String(slot || '').toLowerCase();
  return s === 'q' || s === 'w' || s === 'e' || s === 'r' ? s : '';
}

function playSpell(spell, spatial, isLocal = true) {
  const k = String(spell || '').toLowerCase();
  if (throttled('spell:' + k, isLocal ? 95 : 130, isLocal)) return true;
  const priority = voicePrio(isLocal, true);
  const subOpts = { priority };

  switch (k) {
    case 'flash':
      S.whoosh({ f0: 540, f1: 3800, q: 2.6, durMs: 120, gain: 0.09, pink: true, spatial, priority });
      S.sweep(320, 1780, 95, 'sine', 0.06, spatial, 0, 2, 'sfx', subOpts);
      S.tone(1480, 95, 'triangle', 0.055, 2, spatial, 52, 'sfx', subOpts);
      return true;
    case 'ghost':
      S.whoosh({ f0: 250, f1: 2150, q: 2.2, durMs: 300, gain: 0.085, pink: true, spatial, priority });
      S.whoosh({ f0: 1500, f1: 440, q: 3.4, durMs: 250, gain: 0.055, pink: false, spatial, delayMs: 85, priority });
      S.sweep(340, 720, 230, 'sine', 0.032, spatial, 20, 18, 'sfx', subOpts);
      return true;
    case 'barrier':
      S.digital({ notes: [659.3, 987.8, 1318.5], stepMs: 24, durMs: 140, type: 'triangle', gain: 0.055, spatial, priority });
      S.noiseBurst({ durMs: 115, gain: 0.055, filterType: 'bandpass', f0: 2200, f1: 1180, q: 6.5, pink: false, attackMs: 2, spatial, delayMs: 18, priority });
      S.tone(220, 170, 'sine', 0.05, 8, spatial, 0, 'sfx', subOpts);
      return true;
    case 'heal':
      S.digital({ notes: [523.3, 659.3, 784, 1046.5], stepMs: 36, durMs: 195, type: 'sine', gain: 0.06, spatial, priority });
      S.whoosh({ f0: 580, f1: 2250, q: 3.2, durMs: 190, gain: 0.038, pink: true, spatial, priority });
      return true;
    case 'ignite':
      S.noiseBurst({ durMs: 245, gain: 0.075, filterType: 'bandpass', f0: 2650, f1: 880, q: 2.0, pink: false, attackMs: 4, spatial, priority });
      S.zap({ f0: 1650, f1: 380, durMs: 155, gain: 0.055, spatial, priority });
      S.sweep(320, 115, 185, 'sawtooth', 0.044, spatial, 18, 4, 'sfx', subOpts);
      return true;
    case 'smite':
      S.zap({ f0: 3200, f1: 280, durMs: 135, gain: 0.085, spatial, priority });
      S.heavySlam({ subF0: 155, subF1: 34, durMs: 255, gain: 0.11, spatial, delayMs: 20, priority, saturate: 'medium' });
      S.noiseBurst({ durMs: 36, gain: 0.082, filterType: 'highpass', f0: 2500, q: 1.5, pink: false, attackMs: 1, spatial, priority });
      return true;
    default:
      return false;
  }
}

function playSkillKind(kind, fam, ccType, wall, spatial, profile = null, priority = 'combat') {
  const j = jitter(0.05);
  const p = profile ? (0.5 + 0.5 * profile.pitch) : 1.0;
  const b = profile ? (0.5 + 0.5 * profile.bright) : 1.0;
  const subOpts = { priority };

  switch (kind) {
    case 'dash':
      S.whoosh({ f0: 360 * j * p, f1: 2900 * j * b, q: 2.3, durMs: 145, gain: 0.088, pink: true, spatial, priority });
      S.sweep(260 * j * p, 105, 78, 'triangle', 0.042, spatial, 0, 2, 'sfx', subOpts);
      return true;

    case 'blink':
    case 'rewind': {
      const rev = kind === 'rewind';
      S.whoosh({ f0: (rev ? 2800 : 440) * b, f1: (rev ? 460 : 3400) * b, q: 2.6, durMs: 140, gain: 0.08, pink: true, spatial, priority });
      S.sweep((rev ? 1480 : 380) * p, (rev ? 420 : 1620) * p, 125, 'sine', 0.055, spatial, 0, 3, 'sfx', subOpts);
      S.tone((rev ? 587.3 : 1318.5) * p, 90, 'triangle', 0.042, 3, spatial, 52, 'sfx', subOpts);
      return true;
    }

    case 'cone':
    case 'arc':
      if (fam === 'heavy' || fam === 'shield' || fam === 'laptop') {
        S.slash({ pitch: 0.68 * j * p, bright: 0.85 * b, durMs: 205, gain: 0.09, spatial, priority });
        S.heavySlam({ subF0: 115 * p, subF1: 42, durMs: 140, gain: 0.068, spatial, delayMs: 26, priority });
      } else if (fam === 'water') {
        S.whoosh({ f0: 340 * p, f1: 1850 * b, q: 2.3, durMs: 175, gain: 0.072, pink: true, spatial, priority });
        S.liquid({ f0: 360 * j * p, f1: 1520 * b, durMs: 185, gain: 0.082, spatial, delayMs: 12, priority });
      } else if (fam === 'electric') {
        S.whoosh({ f0: 460 * p, f1: 2800 * b, q: 2.5, durMs: 155, gain: 0.068, pink: true, spatial, priority });
        S.zap({ f0: 2500 * j * p, f1: 420 * p, durMs: 140, gain: 0.075, spatial, delayMs: 10, priority });
      } else if (fam === 'sonar') {
        S.whoosh({ f0: 280 * p, f1: 1700 * b, q: 3.0, durMs: 185, gain: 0.065, pink: true, spatial, priority });
        S.sweep(340 * j * p, 760 * j * p, 165, 'sine', 0.06, spatial, 8, 6, 'sfx', subOpts);
      } else {
        S.slash({ pitch: (fam === 'blade' ? 1.0 : 0.92) * j * p, bright: 1.15 * b, durMs: 185, gain: 0.09, spatial, priority });
      }
      return true;

    case 'line':
      if (fam === 'electric' || fam === 'sniper') {
        S.zap({ f0: 2600 * j * p, f1: 460 * p, durMs: 130, gain: 0.065, spatial, priority });
        S.beam({ f0: 480 * j * p, f1: 1480 * j * b, durMs: 225, gain: 0.076, spatial, delayMs: 12, priority });
      } else if (fam === 'water') {
        S.whoosh({ f0: 380 * p, f1: 2100 * b, q: 2.2, durMs: 190, gain: 0.072, pink: true, spatial, priority });
        S.liquid({ f0: 440 * j * p, f1: 1650 * b, durMs: 205, gain: 0.08, spatial, delayMs: 10, priority });
      } else {
        S.whoosh({ f0: 420 * p, f1: 2600 * b, q: 2.4, durMs: 160, gain: 0.062, pink: true, spatial, priority });
        S.beam({ f0: 320 * j * p, f1: 1060 * j * b, durMs: 240, gain: 0.078, spatial, delayMs: 8, priority });
      }
      return true;

    case 'proj':
    case 'serve':
    case 'deliver':
      if (fam === 'water') {
        S.whoosh({ f0: 400 * p, f1: 1600 * b, q: 2.5, durMs: 120, gain: 0.062, pink: true, spatial, priority });
        S.liquid({ f0: 420 * j * p, f1: 1420 * j * b, durMs: 135, gain: 0.072, spatial, delayMs: 10, priority });
      } else if (fam === 'electric') {
        S.whoosh({ f0: 520 * p, f1: 2500 * b, q: 2.6, durMs: 110, gain: 0.055, pink: true, spatial, priority });
        S.zap({ f0: 2350 * j * p, f1: 460 * j * p, durMs: 115, gain: 0.068, spatial, delayMs: 6, priority });
      } else if (fam === 'sniper') {
        S.noiseBurst({ durMs: 28, gain: 0.078, filterType: 'highpass', f0: 2700 * b, q: 1.5, pink: false, attackMs: 1, spatial, priority });
        S.whoosh({ f0: 3300 * b, f1: 680 * p, q: 3.0, durMs: 125, gain: 0.064, pink: false, spatial, delayMs: 10, priority });
        S.sweep(2100 * j * p, 300, 95, 'sawtooth', 0.055, spatial, 0, 2, 'sfx', subOpts);
      } else if (fam === 'blade') {
        S.slash({ pitch: 1.18 * j * p, bright: 1.22 * b, durMs: 130, gain: 0.076, spatial, priority });
      } else if (fam === 'heavy' || fam === 'shield') {
        S.whoosh({ f0: 230 * j * p, f1: 1200 * b, q: 2.0, durMs: 145, gain: 0.078, pink: true, spatial, priority });
        S.sweep(230 * j * p, 92, 95, 'triangle', 0.052, spatial, 8, 3, 'sfx', subOpts);
      } else if (fam === 'support') {
        S.whoosh({ f0: 580 * p, f1: 2200 * b, q: 3.0, durMs: 120, gain: 0.048, pink: true, spatial, priority });
        S.digital({ notes: [784 * j * p, 1046.5 * j * p], stepMs: 28, durMs: 95, type: 'sine', gain: 0.048, spatial, priority });
      } else if (fam === 'sonar') {
        S.whoosh({ f0: 360 * p, f1: 1750 * b, q: 2.8, durMs: 125, gain: 0.055, pink: true, spatial, priority });
        S.sweep(420 * j * p, 920 * j * p, 115, 'sine', 0.055, spatial, 6, 4, 'sfx', subOpts);
      } else {
        S.whoosh({ f0: 480 * j * p, f1: 2550 * j * b, q: 2.5, durMs: 125, gain: 0.07, pink: true, spatial, priority });
        S.sweep(1180 * j * p, 520 * j * p, 92, 'triangle', 0.05, spatial, 10, 3, 'sfx', subOpts);
      }
      return true;

    case 'circle':
    case 'zone':
      if (fam === 'water') {
        S.liquid({ f0: 320 * j * p, f1: 1420 * b, durMs: 210, gain: 0.086, spatial, priority });
        S.heavySlam({ subF0: 105 * p, subF1: 42, durMs: 145, gain: 0.06, spatial, delayMs: 12, priority });
      } else if (fam === 'electric') {
        S.zap({ f0: 2650 * j * p, f1: 330 * p, durMs: 170, gain: 0.076, spatial, priority });
        S.heavySlam({ subF0: 118 * p, subF1: 42, durMs: 170, gain: 0.072, spatial, delayMs: 14, priority });
      } else if (fam === 'heavy' || fam === 'shield' || fam === 'laptop') {
        S.heavySlam({ subF0: 138 * j * p, subF1: 35, durMs: 250, gain: 0.105, spatial, priority });
        S.whoosh({ f0: 260 * p, f1: 1550 * b, q: 2.0, durMs: 175, gain: 0.065, pink: true, spatial, priority });
      } else if (fam === 'support') {
        S.digital({ notes: [523.3 * p, 659.3 * p, 784 * p], stepMs: 32, durMs: 165, type: 'sine', gain: 0.052, spatial, priority });
        S.whoosh({ f0: 480 * p, f1: 2100 * b, q: 3.0, durMs: 170, gain: 0.042, pink: true, spatial, priority });
      } else if (fam === 'sonar') {
        S.sweep(270 * j * p, 88, 220, 'sine', 0.072, spatial, 0, 5, 'sfx', { priority, reverb: 0.16 });
        S.tone(660 * j * p, 175, 'sine', 0.042, 8, spatial, 18, 'sfx', subOpts);
      } else {
        S.heavySlam({ subF0: 122 * j * p, subF1: 44, durMs: 190, gain: 0.085, spatial, priority });
        S.whoosh({ f0: 330 * p, f1: 2150 * b, q: 2.3, durMs: 160, gain: 0.065, pink: true, spatial, priority });
      }
      return true;

    case 'obj':
      S.noiseBurst({ durMs: 26, gain: 0.065, filterType: 'highpass', f0: 2500 * b, q: 2.0, pink: false, attackMs: 1, spatial, priority });
      S.sweep(260 * j * p, 540 * j * p, 115, 'triangle', 0.052, spatial, 14, 3, 'sfx', subOpts);
      S.tone(784 * j * p, 115, 'sine', 0.042, 4, spatial, 45, 'sfx', subOpts);
      return true;

    case 'summon':
      S.whoosh({ f0: 620, f1: 2800, q: 3.0, durMs: 140, gain: 0.044, pink: true, spatial, priority });
      S.digital({ notes: [659.3 * j * p, 987.8 * j * p, 1318.5 * j * p], stepMs: 28, durMs: 130, type: 'sine', gain: 0.052, spatial, priority });
      return true;

    case 'pinBoom':
      S.zap({ f0: 2800 * j * p, f1: 520 * p, durMs: 92, gain: 0.076, spatial, priority });
      S.sweep(440 * j * p, 96, 72, 'triangle', 0.065, spatial, 8, 2, 'sfx', subOpts);
      return true;

    case 'revive':
      S.whoosh({ f0: 360, f1: 2800, q: 2.6, durMs: 250, gain: 0.055, pink: true, spatial, priority });
      S.digital({ notes: [392, 523.3, 659.3, 784, 1046.5], stepMs: 42, durMs: 240, type: 'sine', gain: 0.064, spatial, priority, reverb: 0.20 });
      return true;

    case 'heal':
      S.digital({ notes: [523.3, 659.3, 784], stepMs: 36, durMs: 170, type: 'sine', gain: 0.055, spatial, priority });
      return true;

    case 'tether':
    case 'link':
    case 'attach':
      S.sweep(420 * j * p, 890 * j * p, 95, 'triangle', 0.05, spatial, 0, 3, 'sfx', subOpts);
      S.tone(1175 * j * p, 115, 'sine', 0.045, 4, spatial, 46, 'sfx', subOpts);
      return true;

    case 'buff':
      S.whoosh({ f0: 500, f1: 2450, q: 2.8, durMs: 135, gain: 0.048, pink: true, spatial, priority });
      S.digital({ notes: [587.3, 880, 1174.7], stepMs: 28, durMs: 120, type: 'triangle', gain: 0.05, spatial, priority });
      return true;

    case 'cc':
    case 'knock': {
      if (wall === true) {
        S.heavySlam({ subF0: 158, subF1: 36, durMs: 235, gain: 0.11, spatial, priority, saturate: 'medium', reverb: 0.22 });
        S.metallicCrack({ f0: 2250, f1: 740, durMs: 65, gain: 0.078, spatial, priority });
        return true;
      }
      const cc = String(ccType || '').toLowerCase();
      if (kind === 'knock' || cc === 'airborne' || cc === 'knockback' || cc === 'knockup' || cc === 'pull') {
        // Distinct audible knockup/knockback/pull displacement whoosh + body thud + lift
        S.whoosh({ f0: 240, f1: 1950, q: 2.3, durMs: 155, gain: 0.082, pink: true, spatial, priority, reverb: 0.14 });
        S.sweep(185 * j, 58, 95, 'sine', 0.072, spatial, 0, 2, 'sfx', { priority, saturate: 'soft' });
        S.sweep(230 * j, 510 * j, 105, 'triangle', 0.05, spatial, 18, 3, 'sfx', subOpts);
      } else if (cc === 'root' || cc === 'snare') {
        S.trapSnap({ gain: 0.076, spatial, priority });
      } else if (cc === 'charm') {
        S.digital({ notes: [880, 1108.7, 1318.5], stepMs: 28, durMs: 115, type: 'sine', gain: 0.048, spatial, priority });
      } else if (cc === 'fear' || cc === 'taunt') {
        S.sweep(680, 210, 155, 'sawtooth', 0.05, spatial, 0, 4, 'sfx', subOpts);
        S.noiseBurst({ durMs: 125, gain: 0.046, filterType: 'bandpass', f0: 1250, f1: 460, q: 3.5, pink: true, spatial, priority });
      } else if (cc === 'stun' || cc === 'silence') {
        S.noiseBurst({ durMs: 62, gain: 0.062, filterType: 'bandpass', f0: 2450, f1: 1080, q: 9.0, pink: false, attackMs: 1, spatial, priority });
        S.sweep(340 * j, 110, 90, 'square', 0.046, spatial, 0, 2, 'sfx', subOpts);
      } else {
        S.heavySlam({ subF0: 140, subF1: 52, durMs: 130, gain: 0.076, spatial, priority });
      }
      return true;
    }

    case 'charge':
      S.sweep(240 * j * p, 620 * j * p, 200, 'triangle', 0.042, spatial, 0, 24, 'sfx', subOpts);
      S.whoosh({ f0: 320, f1: 1450, q: 3.0, durMs: 190, gain: 0.036, pink: true, spatial, priority });
      return true;

    case 'reloadEnd':
      S.noiseBurst({ durMs: 18, gain: 0.055, filterType: 'highpass', f0: 3200, q: 2.0, pink: false, attackMs: 1, spatial, priority });
      S.tone(1100, 32, 'square', 0.032, 1, spatial, 4, 'sfx', subOpts);
      S.noiseBurst({ durMs: 22, gain: 0.065, filterType: 'bandpass', f0: 2600, f1: 1550, q: 4.5, pink: false, attackMs: 1, spatial, delayMs: 54, priority });
      S.tone(1520, 42, 'triangle', 0.042, 2, spatial, 58, 'sfx', subOpts);
      return true;

    case 'verdict':
      S.heavySlam({ subF0: 148 * j, subF1: 36, durMs: 230, gain: 0.092, spatial, priority });
      S.metallicCrack({ f0: 2350 * j, f1: 920, durMs: 85, gain: 0.072, spatial, delayMs: 10, priority });
      S.digital({ notes: [440 * j, 659.3 * j, 880 * j], stepMs: 26, durMs: 160, type: 'triangle', gain: 0.048, delayMs: 36, spatial, priority });
      return true;

    case 'grapple':
      S.whoosh({ f0: 520 * j, f1: 3100 * j, q: 2.8, durMs: 135, gain: 0.066, pink: false, spatial, priority });
      S.metallicCrack({ f0: 2700 * j, f1: 1200, durMs: 52, gain: 0.068, spatial, delayMs: 24, priority });
      S.sweep(720 * j, 340 * j, 85, 'triangle', 0.044, spatial, 28, 2, 'sfx', subOpts);
      return true;

    case 'grappleMiss':
      S.whoosh({ f0: 1950 * j, f1: 420 * j, q: 2.2, durMs: 115, gain: 0.046, pink: true, spatial, priority });
      S.sweep(460 * j, 190 * j, 95, 'triangle', 0.036, spatial, 14, 3, 'sfx', subOpts);
      return true;

    case 'ricochet':
      S.whoosh({ f0: 760 * j, f1: 3200 * j, q: 3.2, durMs: 110, gain: 0.056, pink: false, spatial, priority });
      S.sweep(880 * j, 1680 * j, 90, 'sine', 0.048, spatial, 6, 2, 'sfx', subOpts);
      return true;

    case 'ricochetHop':
      S.metallicCrack({ f0: 3100 * j, f1: 1850, durMs: 38, gain: 0.052, spatial, priority });
      S.tone(1480 * j, 68, 'sine', 0.046, 2, spatial, 8, 'sfx', subOpts);
      return true;

    case 'flight':
      S.whoosh({ f0: 320 * j, f1: 2700 * j, q: 2.0, durMs: 240, gain: 0.068, pink: true, spatial, priority });
      S.powerSwell({ f0: 220 * j, f1: 680 * j, durMs: 220, gain: 0.052, spatial, priority });
      return true;

    case 'rush':
      S.whoosh({ f0: 380 * j, f1: 2600 * j, q: 2.4, durMs: 170, gain: 0.068, pink: true, spatial, priority });
      S.sweep(290 * j, 740 * j, 150, 'triangle', 0.048, spatial, 6, 4, 'sfx', subOpts);
      return true;

    case 'budget':
      S.digital({ notes: [987.8 * j, 1318.5 * j, 1568 * j], stepMs: 32, durMs: 120, type: 'triangle', gain: 0.056, spatial, priority });
      S.tone(523.3 * j, 85, 'sine', 0.036, 3, spatial, 12, 'sfx', subOpts);
      return true;

    case 'dashChain':
      S.slash({ pitch: 1.15 * j, bright: 1.2, durMs: 120, gain: 0.072, spatial, priority });
      S.whoosh({ f0: 540 * j, f1: 3000 * j, q: 2.6, durMs: 110, gain: 0.056, pink: true, spatial, priority });
      return true;

    case 'hop':
      S.sweep(340 * j, 820 * j, 95, 'sine', 0.048, spatial, 0, 2, 'sfx', subOpts);
      S.whoosh({ f0: 520 * j, f1: 1950 * j, q: 2.5, durMs: 90, gain: 0.042, pink: true, spatial, priority });
      return true;

    case 'step':
      S.whoosh({ f0: 780 * j, f1: 2200 * j, q: 2.8, durMs: 68, gain: 0.038, pink: true, spatial, priority });
      S.tone(920 * j, 42, 'triangle', 0.03, 1, spatial, 4, 'sfx', subOpts);
      return true;

    case 'crunchHit':
      S.heavySlam({ subF0: 132 * j, subF1: 42, durMs: 145, gain: 0.082, spatial, priority });
      S.metallicCrack({ f0: 1950 * j, f1: 720, durMs: 55, gain: 0.062, spatial, delayMs: 6, priority });
      return true;

    case 'track':
      S.digital({ notes: [1174.7 * j, 1568 * j], stepMs: 42, durMs: 95, type: 'sine', gain: 0.046, spatial, priority });
      return true;

    case 'deny':
      S.digital({ notes: [311.1 * j, 233.1 * j], stepMs: 48, durMs: 90, type: 'triangle', gain: 0.048, spatial, priority });
      return true;

    case 'ccBlock':
      S.metallicCrack({ f0: 2900 * j, f1: 1600, durMs: 60, gain: 0.068, spatial, priority });
      S.tone(1760 * j, 115, 'sine', 0.048, 2, spatial, 14, 'sfx', subOpts);
      return true;

    case 'objHit':
      S.metallicCrack({ f0: 1750 * j, f1: 680, durMs: 48, gain: 0.056, spatial, priority });
      S.sweep(360 * j, 150, 62, 'triangle', 0.042, spatial, 4, 2, 'sfx', subOpts);
      return true;

    case 'ticketUse':
      S.noiseBurst({ durMs: 28, gain: 0.058, filterType: 'bandpass', f0: 1800, f1: 840, q: 3.0, pink: false, attackMs: 1, spatial, priority });
      S.digital({ notes: [784 * j, 1046.5 * j], stepMs: 36, durMs: 110, type: 'triangle', gain: 0.048, delayMs: 22, spatial, priority });
      return true;

    case 'arenaPulse':
      S.sweep(240 * j, 96, 130, 'triangle', 0.048, spatial, 0, 4, 'sfx', subOpts);
      S.zap({ f0: 1650 * j, f1: 480, durMs: 90, gain: 0.038, spatial, delayMs: 8, priority });
      return true;

    case 'arenaEnd':
      S.sweep(620 * j, 140, 210, 'sine', 0.05, spatial, 0, 6, 'sfx', subOpts);
      S.whoosh({ f0: 1600, f1: 320, q: 2.4, durMs: 190, gain: 0.044, pink: true, spatial, priority });
      return true;

    case 'growth':
      S.digital({ notes: [523.3 * j, 659.3 * j, 987.8 * j], stepMs: 34, durMs: 135, type: 'sine', gain: 0.048, spatial, priority });
      return true;

    case 'heraldCharge':
      S.powerSwell({ f0: 110 * j, f1: 340 * j, durMs: 280, gain: 0.072, spatial, priority });
      S.whoosh({ f0: 220, f1: 1450, q: 2.2, durMs: 250, gain: 0.055, pink: true, spatial, priority });
      return true;

    case 'heraldSpawn':
      S.powerSwell({ f0: 150 * j, f1: 520 * j, durMs: 260, gain: 0.07, spatial, priority });
      S.digital({ notes: [392, 523.3, 784], stepMs: 42, durMs: 180, type: 'triangle', gain: 0.054, delayMs: 65, spatial, priority });
      S.metallicCrack({ f0: 2100, f1: 860, durMs: 65, gain: 0.06, spatial, delayMs: 110, priority });
      return true;

    default:
      return false;
  }
}

// ----------------------------------------------------------------- public API
export const AudioManager = {
  music: AudioMusic,

  // ----- volume / mute / buses -----
  // (These do not write the save — callers persist via SaveManager.setMuted / setSettings.)
  isMuted() { return S.isMuted(); },
  setMuted(m) {
    S.setMuted(m);
    if (m) stopRecallChannel();
  },
  toggleMute() {
    const next = !S.isMuted();
    S.setMuted(next);
    if (next) stopRecallChannel();
    return S.isMuted();
  },
  getVolume() { return S.getVolume(); },
  /** Master volume 0..1 (settings.volume). Independent of mute. */
  setVolume(v) { return S.setBusVolume('master', v); },
  /** Bus volume 0..1 for 'master' | 'sfx' | 'music' | 'announcer'. */
  setBusVolume(bus, v) { return S.setBusVolume(bus, v); },
  getBusVolume(bus = 'master') { return S.getBusVolume(bus); },
  /** Re-read mute + all bus volumes from the save (e.g. after another tab/scene changed them). */
  applySaved() { syncFromSave(); },
  /** Smooth -5 dB (0.56) ducking on musicDuckGain for dialogue, boss intros, and major fanfares. */
  duckForDialogue(ms = 900) {
    const dur = Math.max(120, Number.isFinite(Number(ms)) ? Number(ms) : 900);
    S.duckMusic(0.56, dur);
    return dur;
  },

  // Call from a click/keydown handler once to wake up the AudioContext.
  prime() { S.prime(); },

  // ----- gameplay SFX -----
  smashHit() {
    const j = jitter(0.06);
    S.noiseBurst({ durMs: 68, gain: 0.06, filterType: 'lowpass', f0: 1200, f1: 380, q: 1.4, pink: true, attackMs: 1, priority: 'local' });
    S.sweep(210 * j, 82, 58, 'square', 0.04, null, 0, 1, 'sfx', { priority: 'local' });
  },
  bugKill() {
    S.sweep(840, 190, 165, 'square', 0.058, null, 0, 2, 'sfx', { priority: 'local' });
    S.noiseBurst({ durMs: 58, gain: 0.036, filterType: 'bandpass', f0: 2400, f1: 900, q: 2.2, pink: false, attackMs: 1, priority: 'local' });
    S.tone(1175, 70, 'triangle', 0.03, 2, null, 45, 'sfx', { priority: 'local' });
  },
  combo(tier) {
    const base = 523.3 * Math.pow(1.18, Math.max(0, tier || 0));
    S.tone(base, 115, 'sine', 0.07, 3, null, 0, 'announcer');
    S.tone(base * 1.5, 135, 'triangle', 0.055, 3, null, 48, 'announcer');
  },

  // ----- skill SFX (one per category) -----
  skillPickup(category) {
    const seqs = {
      buff:    [523.3, 659.3, 784],
      utility: [659.3, 880, 1174.7],
      debuff:  [440, 415.3, 392, 370],
      chaos:   [523.3, 698.5, 880, 1046.5, 1318.5],
    };
    const seq = seqs[category] ?? seqs.buff;
    S.digital({ notes: seq, stepMs: 48, durMs: 100, type: 'sine', gain: 0.06, priority: 'local' });
  },
  skillExpire() {
    S.sweep(440, 210, 210, 'sine', 0.042, null, 0, 4, 'sfx', { priority: 'local' });
  },

  // ----- pickup-flavored chord for big events (announcer bus) -----
  victory() {
    stopRecallChannel();
    S.duckMusic(0.56, 1100);
    S.whoosh({ f0: 450, f1: 2600, q: 2.8, durMs: 240, gain: 0.045, pink: true, bus: 'announcer' });
    S.digital({ notes: [523.3, 659.3, 784, 1046.5], stepMs: 88, durMs: 220, type: 'triangle', gain: 0.075, bus: 'announcer' });
    S.tone(1568, 300, 'sine', 0.08, 6, null, 460, 'announcer');
  },
  failure() {
    stopRecallChannel();
    S.duckMusic(0.56, 950);
    // Office notification two-tone ding then descending fizz
    S.tone(830.6, 180, 'sine', 0.06, 4, null, 0, 'announcer');
    S.tone(622.3, 185, 'sine', 0.06, 4, null, 200, 'announcer');
    S.sweep(440, 105, 420, 'sawtooth', 0.05, null, 430, 8, 'announcer');
  },

  // ----- time pressure -----
  timerTick() {
    S.noiseBurst({ durMs: 18, gain: 0.028, filterType: 'highpass', f0: 4200, q: 1.5, pink: false, attackMs: 1, priority: 'local' });
  },
  timerWarning() {
    S.tone(880, 62, 'square', 0.052, 2, null, 0, 'sfx', { priority: 'critical' });
  },

  // ----- Office Chaos (MP world events + boss) -----
  paChime() {
    // Office PA "ding-dong" before the PM speaks
    S.tone(784, 265, 'sine', 0.07, 6, null, 0, 'announcer');
    S.tone(622.3, 430, 'sine', 0.065, 6, null, 240, 'announcer');
  },
  alarm() {
    // Prod-down siren: rising/falling sweeps
    S.sweep(520, 980, 260, 'square', 0.036, null, 0, 4, 'announcer');
    S.sweep(980, 520, 260, 'square', 0.036, null, 270, 4, 'announcer');
    S.sweep(520, 980, 260, 'square', 0.036, null, 560, 4, 'announcer');
  },
  bossRoar() {
    S.duckMusic(0.56, 950);
    S.sweep(185, 56, 720, 'sawtooth', 0.065, null, 0, 20, 'sfx', { priority: 'critical', saturate: 'soft', reverb: 0.28 });
    S.sweep(92, 38, 680, 'sine', 0.08, null, 15, 25, 'sfx', { priority: 'critical', saturate: 'soft', reverb: 0.24 });
    S.noiseBurst({ durMs: 560, gain: 0.065, filterType: 'lowpass', f0: 620, f1: 220, q: 1.8, pink: true, attackMs: 18, priority: 'critical', reverb: 0.24 });
  },
  slamImpact() {
    S.heavySlam({ subF0: 130, subF1: 36, durMs: 240, gain: 0.105, priority: 'local' });
  },
  reward() {
    S.duckMusic(0.56, 700);
    S.digital({ notes: [659.3, 784, 987.8, 1318.5], stepMs: 68, durMs: 170, type: 'triangle', gain: 0.07, priority: 'critical', reverb: 0.16 });
  },

  // ----- UI / system -----
  pause() {
    S.tone(440, 80, 'sine', 0.045, 3, null, 0, 'sfx', { priority: 'critical' });
    S.tone(330, 85, 'sine', 0.04, 3, null, 60, 'sfx', { priority: 'critical' });
  },
  resume() {
    S.tone(330, 80, 'sine', 0.04, 3, null, 0, 'sfx', { priority: 'critical' });
    S.tone(440, 85, 'sine', 0.045, 3, null, 60, 'sfx', { priority: 'critical' });
  },
  /** Tactile mechanical-keycap Cyber-IDE click (bandpass switch transient + soft bottom-out thock). */
  uiClick() {
    if (throttled('uiClick', 32, true)) return;
    const j = jitter(0.04);
    S.noiseBurst({
      durMs: 22,
      gain: 0.046,
      filterType: 'bandpass',
      f0: 3200 * j,
      f1: 1750 * j,
      q: 4.5,
      pink: false,
      attackMs: 1,
      bus: 'sfx',
      priority: 'critical',
    });
    S.sweep(360 * j, 145 * j, 24, 'triangle', 0.032, null, 0, 1, 'sfx', { priority: 'critical' });
  },
  /** Subliminal filtered-glass Cyber-IDE hover micro-tick. */
  uiHover() {
    if (throttled('uiHover', 38, true)) return;
    const j = jitter(0.03);
    S.tone(2420 * j, 36, 'sine', 0.016, 6, null, 0, 'sfx', { priority: 'local' });
    S.noiseBurst({
      durMs: 16,
      gain: 0.011,
      filterType: 'bandpass',
      f0: 4600 * j,
      q: 3.4,
      pink: false,
      attackMs: 3,
      bus: 'sfx',
      priority: 'local',
    });
  },
  /**
   * Crisp ~80ms muted dual low-triangle UI rejection/error thud on 'sfx'.
   * Zero BGM ducking, and NEVER stops an active recall channel.
   */
  uiError() {
    if (throttled('uiError', 80, true)) return;
    filteredTone({
      freq: 215,
      freqEnd: 155,
      durMs: 48,
      type: 'triangle',
      gain: 0.056,
      cutoff: 720,
      cutoffEnd: 420,
      q: 1.0,
      attackMs: 2,
      delayMs: 0,
      bus: 'sfx',
      priority: 'critical',
      reverb: 0,
    });
    filteredTone({
      freq: 168,
      freqEnd: 112,
      durMs: 52,
      type: 'triangle',
      gain: 0.052,
      cutoff: 560,
      cutoffEnd: 320,
      q: 1.0,
      attackMs: 2,
      delayMs: 36,
      bus: 'sfx',
      priority: 'critical',
      reverb: 0,
    });
  },
  /** Champ Select ban lock-in: heavy firewall gavel slam + latch crack. */
  banLock() {
    if (throttled('banLock', 150, true)) return;
    const B = 'announcer';
    S.heavySlam({ subF0: 132, subF1: 40, durMs: 195, gain: 0.095, bus: B, saturate: 'soft', reverb: 0.20 });
    S.metallicCrack({ f0: 2150, f1: 860, durMs: 58, gain: 0.068, bus: B, reverb: 0.16 });
    filteredTone({ freq: 329.6, freqEnd: 246.9, durMs: 190, type: 'sawtooth', gain: 0.056, cutoff: 1600, cutoffEnd: 680, attackMs: 4, delayMs: 22, bus: B });
  },
  /** Champ Select champion lock-in: energizing Cyber-IDE synth power-up chime. */
  pickLock() {
    if (throttled('pickLock', 150, true)) return;
    const B = 'announcer';
    S.powerSwell({ f0: 220, f1: 660, durMs: 215, gain: 0.064, bus: B, reverb: 0.18 });
    S.digital({ notes: [523.3, 659.3, 784.0, 1046.5], stepMs: 36, durMs: 185, type: 'triangle', gain: 0.064, delayMs: 38, bus: B, reverb: 0.18 });
    S.shimmerChord({ notes: [784.0, 1046.5, 1568.0], durMs: 300, gain: 0.044, delayMs: 160, bus: B, reverb: 0.24 });
  },
  /** Settings slider preview — plays a short reference chime on the target bus. */
  volumePreview(bus = 'sfx') {
    if (throttled('volprev:' + bus, 120, true)) return;
    if (bus === 'announcer') {
      S.tone(784, 105, 'sine', 0.06, 3, null, 0, 'announcer');
      S.tone(1046.5, 130, 'triangle', 0.05, 3, null, 60, 'announcer');
    } else if (bus === 'music') {
      S.tone(293.66, 220, 'triangle', 0.065, 10, null, 0, 'music');
      S.tone(440.0, 220, 'sine', 0.052, 12, null, 28, 'music');
    } else {
      S.tone(660, 95, 'sine', 0.062, 3, null, 0, 'sfx', { priority: 'critical' });
    }
  },

  // ----- generic impact (wall stun, smite, anything that "connects") -----
  hit(spatial = null, isLocal = undefined) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial, isLocal);
    if (throttled('hit', local ? 42 : 70, local)) return;
    const j = jitter(0.06);
    const priority = voicePrio(local);
    S.noiseBurst({ durMs: 42, gain: 0.062, filterType: 'bandpass', f0: 1900, f1: 680, q: 1.6, pink: false, attackMs: 1, spatial, priority });
    S.sweep(175 * j, 58, 72, 'triangle', 0.065, spatial, 0, 2, 'sfx', { priority });
  },

  // ----- dedicated spatializable combat, structure & warning cues -----
  /** Heavy firewall turret laser/pulse thump (sharper and louder when targeting local player). */
  towerShot(spatial = null, isLocalTarget = false) {
    const local = !!isLocalTarget || isLocalSpatial(spatial, false);
    if (!isLocalTarget && !isAudible(spatial)) return;
    if (throttled('twrShot', isLocalTarget ? 105 : 155, isLocalTarget)) return;
    const j = jitter(0.04);
    const sp = isLocalTarget ? (spatial || { gain: 1, pan: 0, isLocal: true }) : spatial;
    const priority = isLocalTarget ? 'local' : (local ? 'local' : 'combat');
    const boost = isLocalTarget ? 1.24 : 1.0;

    filteredTone({
      freq: (isLocalTarget ? 780 : 650) * j,
      freqEnd: (isLocalTarget ? 190 : 165) * j,
      durMs: 145,
      type: 'sawtooth',
      gain: 0.064 * boost,
      cutoff: isLocalTarget ? 3400 : 2200,
      cutoffEnd: 680,
      q: 2.0,
      attackMs: 2,
      spatial: sp,
      bus: 'sfx',
      priority,
      reverb: 0.14,
      saturate: isLocalTarget ? 'soft' : null,
    });
    S.sweep(142 * j, 48, 130, 'sine', 0.072 * boost, sp, 0, 2, 'sfx', { priority, saturate: isLocalTarget ? 'soft' : null });
    S.noiseBurst({
      durMs: 28,
      gain: 0.056 * boost,
      filterType: 'highpass',
      f0: isLocalTarget ? 3300 : 2500,
      q: 1.6,
      pink: false,
      attackMs: 1,
      spatial: sp,
      bus: 'sfx',
      priority,
    });
    if (isLocalTarget) {
      S.sweep(1420 * j, 460 * j, 82, 'triangle', 0.044, sp, 0, 1, 'sfx', { priority });
    }
  },
  /** Deep production-server core surge blast. */
  coreShot(spatial = null, isLocalTarget = false) {
    if (!isLocalTarget && !isAudible(spatial)) return;
    if (throttled('coreShot', isLocalTarget ? 115 : 165, isLocalTarget)) return;
    const j = jitter(0.04);
    const sp = isLocalTarget ? (spatial || { gain: 1, pan: 0, isLocal: true }) : spatial;
    const priority = isLocalTarget ? 'critical' : 'combat';
    const boost = isLocalTarget ? 1.2 : 1.0;

    S.sweep(118 * j, 34, 215, 'sine', 0.095 * boost, sp, 0, 3, 'sfx', { priority, saturate: 'medium', reverb: 0.22 });
    S.beam({ f0: 290 * j, f1: isLocalTarget ? 1120 * j : 860 * j, durMs: 175, gain: 0.068 * boost, spatial: sp, priority, reverb: 0.20, saturate: 'soft' });
    S.noiseBurst({
      durMs: 52,
      gain: 0.062 * boost,
      filterType: 'bandpass',
      f0: 2650,
      f1: 880,
      q: 3.4,
      pink: false,
      attackMs: 1,
      spatial: sp,
      bus: 'sfx',
      priority,
    });
  },
  /** Massive THE DEADLINE / epic boss slam attack. */
  bossAttack(spatial = null, isLocalTarget = false) {
    if (!isLocalTarget && !isAudible(spatial)) return;
    if (throttled('bossAtk', isLocalTarget ? 135 : 185, isLocalTarget)) return;
    const j = jitter(0.05);
    const sp = isLocalTarget ? (spatial || { gain: 1, pan: 0, isLocal: true }) : spatial;
    const priority = isLocalTarget ? 'critical' : 'local';
    const boost = isLocalTarget ? 1.18 : 1.0;

    S.heavySlam({ subF0: 112 * j, subF1: 28, durMs: 300, gain: 0.11 * boost, spatial: sp, priority, saturate: 'medium', reverb: 0.26 });
    S.metallicCrack({ f0: 1680 * j, f1: 520, durMs: 88, gain: 0.068 * boost, spatial: sp, delayMs: 8, priority, reverb: 0.20 });
    filteredTone({
      freq: 230 * j,
      freqEnd: 64,
      durMs: 210,
      type: 'sawtooth',
      gain: 0.056 * boost,
      cutoff: 1100,
      cutoffEnd: 320,
      q: 1.8,
      attackMs: 4,
      spatial: sp,
      bus: 'sfx',
      priority,
    });
  },
  /** Organic bug/creep jungle camp chitter/mandible snap. */
  jungleAttack(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial, false);
    if (throttled('jngAtk', 130, local)) return;
    const j = jitter(0.08);
    const priority = local ? 'local' : 'ambient';

    S.noiseBurst({ durMs: 20, gain: 0.048, filterType: 'bandpass', f0: 3400 * j, f1: 1650 * j, q: 6.2, pink: false, attackMs: 1, spatial, priority });
    S.noiseBurst({ durMs: 22, gain: 0.044, filterType: 'bandpass', f0: 2750 * j, f1: 1200 * j, q: 5.8, pink: false, attackMs: 1, spatial, delayMs: 24, priority });
    S.sweep(520 * j, 185 * j, 58, 'triangle', 0.04, spatial, 4, 2, 'sfx', { priority });
    S.sweep(145 * j, 62, 54, 'sine', 0.038, spatial, 0, 2, 'sfx', { priority });
  },
  /** Urgent 2-pulse rising high-Q turret aggro lock warning chirp (500ms cooldown, zero ducking). */
  towerAggro() {
    if (throttled('towerAggro', 500, true)) return;
    const B = 'announcer';
    // Pulse 1: lock-on ping
    S.sweep(880, 1318.5, 68, 'triangle', 0.064, null, 0, 2, B, { priority: 'critical', reverb: 0.12 });
    S.noiseBurst({ durMs: 18, gain: 0.044, filterType: 'bandpass', f0: 3600, q: 8.0, pink: false, attackMs: 1, bus: 'sfx', priority: 'critical' });
    // Pulse 2: urgent rising warning chirp
    S.sweep(1174.7, 1760, 88, 'triangle', 0.072, null, 92, 2, B, { priority: 'critical', reverb: 0.14 });
    filteredTone({ freq: 1174.7, freqEnd: 1760, durMs: 84, type: 'square', gain: 0.032, cutoff: 2800, q: 3.5, attackMs: 2, delayMs: 92, bus: B, priority: 'critical' });
  },
  /**
   * Crisp low-fatigue outgoing hit confirmation:
   *   'champ'  — snappy transient tick
   *   'minion' — soft muted thud
   *   'struct' — metallic server-rack clank
   *   isCrit   — layers harmonic sparkle + subtle saturation
   */
  hitConfirm(targetKind = 'champ', isCrit = false, spatial = null) {
    if (!isAudible(spatial)) return;
    const raw = String(targetKind || 'champ').toLowerCase();
    const kind = (raw === 'struct' || raw === 'structure' || raw === 'tower' || raw === 'core' || raw === 'inhib')
      ? 'struct'
      : ((raw === 'minion' || raw === 'creep' || raw === 'bug' || raw === 'jungle') ? 'minion' : 'champ');
    const local = isLocalSpatial(spatial);
    if (throttled('hitCfm:' + kind, local ? 42 : 90, local)) return;

    const j = jitter(0.05);
    const priority = isCrit ? 'critical' : voicePrio(local);
    const subOpts = { priority, saturate: isCrit ? 'soft' : null };

    if (kind === 'struct') {
      S.metallicCrack({ f0: 2150 * j, f1: 1120 * j, durMs: 48, gain: 0.054, spatial, priority, reverb: 0.10 });
      S.sweep(480 * j, 205 * j, 55, 'triangle', 0.044, spatial, 0, 1, 'sfx', subOpts);
    } else if (kind === 'minion') {
      S.noiseBurst({ durMs: 24, gain: 0.034, filterType: 'lowpass', f0: 1150 * j, f1: 420, q: 1.2, pink: true, attackMs: 1, spatial, priority });
      S.sweep(195 * j, 82, 38, 'sine', 0.042, spatial, 0, 1, 'sfx', subOpts);
    } else {
      // 'champ': crisp, low-fatigue transient tick + tight body confirmation
      S.noiseBurst({ durMs: 18, gain: 0.052, filterType: 'bandpass', f0: 2650 * j, f1: 1420 * j, q: 3.2, pink: false, attackMs: 1, spatial, priority });
      S.sweep(330 * j, 118, 40, 'triangle', 0.046, spatial, 0, 1, 'sfx', subOpts);
    }

    if (isCrit) {
      S.noiseBurst({ durMs: 30, gain: 0.068, filterType: 'bandpass', f0: 3800 * j, f1: 2100, q: 4.8, pink: false, attackMs: 1, spatial, priority, saturate: 'soft' });
      S.tone(1568 * j, 75, 'sine', 0.042, 1, spatial, 4, 'sfx', { priority, reverb: 0.14 });
      S.tone(2093 * j, 95, 'triangle', 0.036, 2, spatial, 22, 'sfx', { priority, reverb: 0.16 });
    }
  },
  /** Projectile arrival impact sound for ranged AAs (accepts family name OR champId). */
  rangedImpact(family = 'cyber', spatial = null) {
    if (!isAudible(spatial)) return;
    const fam = getFamily(family);
    const local = isLocalSpatial(spatial);
    if (throttled('rngImp:' + fam, local ? 52 : 95, local)) return;

    const j = jitter(0.06);
    const priority = voicePrio(local);
    const subOpts = { priority };

    switch (fam) {
      case 'sniper':
        S.noiseBurst({ durMs: 22, gain: 0.068, filterType: 'highpass', f0: 3300 * j, q: 1.8, pink: false, attackMs: 1, spatial, priority, saturate: 'soft' });
        S.sweep(720 * j, 140, 48, 'sawtooth', 0.048, spatial, 0, 1, 'sfx', subOpts);
        break;
      case 'electric':
        S.zap({ f0: 2550 * j, f1: 660 * j, durMs: 62, gain: 0.052, spatial, priority });
        break;
      case 'water':
        S.liquid({ f0: 500 * j, f1: 1620 * j, durMs: 76, gain: 0.054, spatial, priority });
        break;
      case 'support':
        S.tone(1174.7 * j, 54, 'sine', 0.042, 2, spatial, 0, 'sfx', subOpts);
        S.noiseBurst({ durMs: 20, gain: 0.026, filterType: 'bandpass', f0: 3200, q: 3.5, pink: false, attackMs: 1, spatial, priority });
        break;
      case 'blade':
        S.metallicCrack({ f0: 2850 * j, f1: 1220 * j, durMs: 44, gain: 0.056, spatial, priority });
        S.sweep(310 * j, 110, 42, 'triangle', 0.038, spatial, 2, 1, 'sfx', subOpts);
        break;
      case 'sonar':
        S.sweep(520 * j, 195 * j, 62, 'sine', 0.048, spatial, 0, 2, 'sfx', subOpts);
        S.tone(1046.5 * j, 58, 'sine', 0.032, 2, spatial, 8, 'sfx', subOpts);
        break;
      case 'heavy':
      case 'shield':
      case 'laptop':
        S.noiseBurst({ durMs: 36, gain: 0.058, filterType: 'bandpass', f0: 1450 * j, f1: 520, q: 2.2, pink: true, attackMs: 1, spatial, priority });
        S.sweep(220 * j, 76, 56, 'triangle', 0.052, spatial, 0, 1, 'sfx', subOpts);
        break;
      case 'cyber':
      case 'jab':
      default:
        S.noiseBurst({ durMs: 30, gain: 0.046, filterType: 'bandpass', f0: 2450 * j, f1: 980, q: 2.8, pink: false, attackMs: 1, spatial, priority });
        S.sweep(680 * j, 210 * j, 50, 'triangle', 0.044, spatial, 0, 1, 'sfx', subOpts);
        S.tone(1480 * j, 34, 'sine', 0.024, 1, spatial, 6, 'sfx', subOpts);
        break;
    }
  },
  /**
   * Crisp, punchy metallic last-hit CS coin clink with ZERO music ducking.
   * Reserve reward() + ducking for big bounties and objectives.
   */
  csGold(amount = 20, src = 'minion') {
    const amt = Number.isFinite(Number(amount)) ? Number(amount) : 20;
    const k = String(src || 'minion').toLowerCase();
    const big = amt >= 50 || k === 'cannon' || k === 'siege' || k === 'plate' || k === 'champ' || k === 'bounty';
    if (throttled(big ? 'csGold:big' : 'csGold', 60, true)) return;
    const j = jitter(0.03);
    const opts = { priority: 'local', reverb: 0.08 };

    S.noiseBurst({ durMs: 15, gain: 0.032, filterType: 'bandpass', f0: 5200 * j, q: 7.5, pink: false, attackMs: 1, bus: 'sfx', priority: 'local' });
    S.tone(1568.0 * j, 54, 'sine', 0.056, 1, null, 0, 'sfx', opts);
    S.tone(2093.0 * j, 92, 'triangle', 0.058, 1, null, 34, 'sfx', opts);
    if (big) {
      S.tone(2637.0 * j, 125, 'sine', 0.046, 2, null, 68, 'sfx', { priority: 'local', reverb: 0.14 });
    }
  },
  /**
   * Knockup / knockback / pull / wall-slam cue.
   * Non-wall displacements produce an unmistakable air-whoosh + launch thud;
   * wall slams trigger a heavy saturated impact + metallic crunch.
   */
  knock(isWall = false, spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled(isWall ? 'knockWall' : 'knock', local ? 90 : 125, local)) return;
    const j = jitter(0.05);
    const priority = voicePrio(local, !!isWall);

    if (isWall) {
      S.heavySlam({ subF0: 158, subF1: 36, durMs: 235, gain: 0.11, spatial, priority, saturate: 'medium', reverb: 0.22 });
      S.metallicCrack({ f0: 2250, f1: 740, durMs: 65, gain: 0.078, spatial, priority });
    } else {
      S.whoosh({ f0: 240 * j, f1: 1950 * j, q: 2.3, durMs: 155, gain: 0.082, pink: true, spatial, priority, reverb: 0.14 });
      S.sweep(185 * j, 58, 95, 'sine', 0.072, spatial, 0, 2, 'sfx', { priority, saturate: 'soft' });
      S.sweep(235 * j, 520 * j, 105, 'triangle', 0.048, spatial, 18, 3, 'sfx', { priority });
    }
  },
  /** Crisp crystalline shatter/release cue when CC breaks or is cleansed. */
  ccBreak(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('ccBreak', local ? 105 : 145, local)) return;
    const j = jitter(0.04);
    const priority = voicePrio(local);

    S.noiseBurst({ durMs: 65, gain: 0.068, filterType: 'bandpass', f0: 4600 * j, f1: 2100 * j, q: 6.5, pink: false, attackMs: 1, spatial, priority, reverb: 0.18 });
    S.digital({ notes: [1318.5 * j, 1760.0 * j, 2349.3 * j], stepMs: 22, durMs: 108, type: 'sine', gain: 0.052, spatial, priority, reverb: 0.20 });
    S.whoosh({ f0: 1100, f1: 3600, q: 3.0, durMs: 110, gain: 0.036, pink: false, spatial, priority });
  },
  /**
   * Distinct item passive/proc micro-cues:
   *   'lifeline' | 'overclock' | 'execute' | 'anti_shield' | 'grievous' (plus 'crit' / 'crit3').
   */
  itemProc(kind = '', spatial = null) {
    if (!isAudible(spatial)) return;
    const k = String(kind || '').toLowerCase();
    if (k === 'crit' || k === 'crit3') {
      this.critHit(spatial);
      return;
    }
    const local = isLocalSpatial(spatial);
    if (throttled('itemProc:' + (k || 'gen'), local ? 105 : 155, local)) return;
    const j = jitter(0.04);
    const isHigh = k === 'lifeline' || k === 'execute';
    const priority = voicePrio(local, isHigh);

    switch (k) {
      case 'lifeline':
        S.powerSwell({ f0: 320 * j, f1: 960 * j, durMs: 165, gain: 0.062, spatial, priority, reverb: 0.16 });
        S.digital({ notes: [659.3, 987.8, 1318.5], stepMs: 20, durMs: 130, type: 'triangle', gain: 0.058, spatial, priority, reverb: 0.16 });
        S.sweep(165, 85, 80, 'sine', 0.052, spatial, 0, 2, 'sfx', { priority });
        break;
      case 'overclock':
        S.digital({ notes: [587.3 * j, 880 * j, 1174.7 * j, 1760 * j], stepMs: 24, durMs: 88, type: 'triangle', gain: 0.052, spatial, priority });
        filteredTone({ freq: 480 * j, freqEnd: 1620 * j, durMs: 135, type: 'sawtooth', gain: 0.042, cutoff: 2800, q: 2.2, attackMs: 3, spatial, bus: 'sfx', priority });
        break;
      case 'execute':
        S.sweep(155, 36, 185, 'sine', 0.10, spatial, 0, 2, 'sfx', { priority, saturate: 'medium', reverb: 0.22 });
        S.metallicCrack({ f0: 3200 * j, f1: 980, durMs: 62, gain: 0.082, spatial, priority, saturate: 'soft', reverb: 0.18 });
        S.sweep(880 * j, 622.3 * j, 110, 'triangle', 0.048, spatial, 18, 2, 'sfx', { priority, reverb: 0.18 });
        break;
      case 'anti_shield':
        S.noiseBurst({ durMs: 88, gain: 0.086, filterType: 'bandpass', f0: 2900 * j, f1: 1150, q: 5.5, pink: false, attackMs: 1, spatial, priority, saturate: 'soft' });
        S.sweep(840 * j, 290, 125, 'triangle', 0.072, spatial, 10, 3, 'sfx', { priority });
        S.sweep(2489 * j, 1244 * j, 65, 'sine', 0.036, spatial, 4, 1, 'sfx', { priority, reverb: 0.14 });
        break;
      case 'grievous':
        S.noiseBurst({ durMs: 92, gain: 0.048, filterType: 'bandpass', f0: 1950 * j, f1: 720, q: 3.4, pink: false, attackMs: 2, spatial, priority });
        filteredTone({ freq: 349.2 * j, freqEnd: 311.1 * j, durMs: 110, type: 'sawtooth', gain: 0.04, cutoff: 1350, cutoffEnd: 580, q: 2.0, attackMs: 3, spatial, bus: 'sfx', priority });
        break;
      default:
        S.tone(1046.5 * j, 62, 'sine', 0.044, 2, spatial, 0, 'sfx', { priority });
        S.noiseBurst({ durMs: 16, gain: 0.026, filterType: 'bandpass', f0: 3400, q: 4.5, pink: false, attackMs: 1, spatial, priority });
        break;
    }
  },
  /** Subtle cyber-compile chime for Code Augment procs. */
  augProc(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('augProc', local ? 150 : 230, local)) return;
    const j = jitter(0.03);
    const priority = local ? 'local' : 'ambient';

    S.noiseBurst({ durMs: 14, gain: 0.022, filterType: 'bandpass', f0: 3800 * j, q: 5.0, pink: false, attackMs: 1, spatial, priority });
    S.tone(1046.5 * j, 64, 'sine', 0.04, 2, spatial, 0, 'sfx', { priority, reverb: 0.12 });
    S.tone(1568.0 * j, 112, 'triangle', 0.042, 2, spatial, 34, 'sfx', { priority, reverb: 0.14 });
  },

  // ----- Team Mode (Office Siege) combat & match hooks -----
  teamAttack(ranged = false, spatial = null, isLocal = undefined) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial, isLocal);
    if (throttled('tatk', local ? 75 : 95, local)) return;
    const j = jitter(0.06);
    const priority = voicePrio(local);
    if (ranged) {
      S.whoosh({ f0: 620 * j, f1: 2400 * j, q: 2.6, durMs: 85, gain: 0.048, pink: true, spatial, priority });
      S.sweep(1320 * j, 640 * j, 70, 'triangle', 0.034, spatial, 4, 2, 'sfx', { priority });
    } else {
      S.whoosh({ f0: 360 * j, f1: 1850 * j, q: 2.3, durMs: 95, gain: 0.062, pink: true, spatial, priority });
      S.sweep(195 * j, 74, 58, 'triangle', 0.042, spatial, 10, 2, 'sfx', { priority });
    }
  },
  /** Skill cast: slot 'q'|'w'|'e'|'r' (or 0..3). R gets an ultimate stinger. */
  teamCast(slot, spatial = null, isLocal = undefined) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial, isLocal);
    const k = normalizeSlot(slot) || 'q';
    if (throttled('tcast:' + k, k === 'r' ? 170 : (local ? 95 : 120), local)) return;
    const priority = voicePrio(local, k === 'r');
    if (k === 'r') {
      S.ultHorn({ family: 'cyber', gain: 0.09, spatial, priority });
      return;
    }
    const base = { q: 660, w: 523.3, e: 784 }[k] || 660;
    S.whoosh({ f0: base * 0.6, f1: base * 3.2, q: 2.5, durMs: 130, gain: 0.068, pink: true, spatial, priority });
    S.sweep(base * 0.72, base * 1.38, 110, 'triangle', 0.048, spatial, 8, 3, 'sfx', { priority });
  },
  /**
   * Champion death cue.
   * Local death routes combat crash on 'sfx' and sad burnout sting on 'announcer'.
   * Non-local death routes spatialized impact on 'sfx'.
   */
  teamDeath(isLocal = false, spatial = null) {
    if (isLocal) {
      stopRecallChannel();
      if (throttled('tdeathme', 600, true)) return;
      if (isAudible(spatial)) {
        S.heavySlam({ subF0: 115, subF1: 34, durMs: 210, gain: 0.075, spatial, bus: 'sfx', priority: 'critical' });
        S.noiseBurst({ durMs: 95, gain: 0.042, filterType: 'bandpass', f0: 1450, f1: 340, q: 2.0, pink: false, attackMs: 2, spatial, bus: 'sfx', priority: 'critical' });
      }
      S.digital({ notes: [392, 370, 349.2], stepMs: 165, durMs: 195, type: 'sawtooth', gain: 0.046, delayMs: 40, bus: 'announcer' });
      S.sweep(330, 105, 520, 'sawtooth', 0.05, null, 540, 8, 'announcer');
    } else {
      if (!isAudible(spatial) || throttled('tdeath', 140, false)) return;
      S.whoosh({ f0: 1800, f1: 380, q: 2.2, durMs: 150, gain: 0.055, pink: true, spatial, bus: 'sfx', priority: 'combat' });
      S.sweep(720, 250, 155, 'square', 0.042, spatial, 0, 2, 'sfx', { priority: 'combat' });
      S.tone(987.8, 130, 'sine', 0.05, 3, spatial, 85, 'sfx', { priority: 'combat' });
    }
  },
  /**
   * Structure collapse combat impact (datacenter rack overload + collapse boom on 'sfx').
   * Production Core (isCore === true) stages a 5-beat meltdown aligned with the 2.2s 3D cascade.
   */
  structureCollapse(isCore = false, spatial = null) {
    if (!isCore && !isAudible(spatial)) return;
    if (throttled(isCore ? 'scol_core' : 'scol_twr', isCore ? 800 : 320, isCore)) return;

    if (isCore) {
      stopRecallChannel();
      S.duckMusic(0.35, 1600);
      const P = 'critical';
      // Beat 1 (0.00-0.40s): 3 staggered critical reactor overload arcs + whine
      S.zap({ f0: 2600, f1: 420, durMs: 120, gain: 0.068, delayMs: 0, bus: 'sfx', priority: P });
      S.zap({ f0: 2950, f1: 360, durMs: 130, gain: 0.076, delayMs: 140, bus: 'sfx', priority: P });
      S.zap({ f0: 3300, f1: 300, durMs: 140, gain: 0.084, delayMs: 280, bus: 'sfx', priority: P });
      S.sweep(145, 520, 400, 'sawtooth', 0.052, null, 0, 24, 'sfx', { priority: P });
      // Beat 2 (0.40-0.56s): Inward implosion vacuum hold
      S.whoosh({ f0: 2500, f1: 180, q: 2.8, durMs: 165, gain: 0.095, pink: true, delayMs: 400, bus: 'sfx', priority: P });
      // Beat 3 (0.56-0.85s): Main detonation climax
      S.heavySlam({ subF0: 152, subF1: 24, durMs: 720, gain: 0.16, delayMs: 560, bus: 'sfx', priority: P, saturate: 'heavy', reverb: 0.32 });
      S.noiseBurst({ durMs: 880, gain: 0.108, filterType: 'lowpass', f0: 1450, f1: 140, q: 1.3, pink: true, attackMs: 6, delayMs: 565, bus: 'sfx', priority: P, reverb: 0.28 });
      S.zap({ f0: 3400, f1: 220, durMs: 240, gain: 0.078, delayMs: 575, bus: 'sfx', priority: P });
      // Beat 4 (0.90, 1.15, 1.40s): Chain server ruptures
      S.heavySlam({ subF0: 130, subF1: 32, durMs: 260, gain: 0.082, delayMs: 900, bus: 'sfx', priority: P, saturate: 'medium' });
      S.noiseBurst({ durMs: 240, gain: 0.064, filterType: 'lowpass', f0: 1100, f1: 220, q: 1.5, pink: true, attackMs: 4, delayMs: 1150, bus: 'sfx', priority: P });
      S.heavySlam({ subF0: 118, subF1: 36, durMs: 240, gain: 0.064, delayMs: 1150, bus: 'sfx', priority: P });
      S.noiseBurst({ durMs: 210, gain: 0.052, filterType: 'bandpass', f0: 1800, f1: 380, q: 2.2, pink: true, attackMs: 4, delayMs: 1400, bus: 'sfx', priority: P });
      return;
    }

    // Server-rack tower collapse: Beat 1 electrical overload -> Beat 2 heavy collapse boom
    const P = 'local';
    S.zap({ f0: 3000, f1: 380, durMs: 160, gain: 0.074, spatial, bus: 'sfx', priority: P });
    S.sweep(900, 145, 175, 'sawtooth', 0.044, spatial, 10, 4, 'sfx', { priority: P });
    S.heavySlam({ subF0: 132, subF1: 28, durMs: 440, gain: 0.13, spatial, delayMs: 115, bus: 'sfx', priority: P, saturate: 'medium', reverb: 0.26 });
    S.noiseBurst({ durMs: 560, gain: 0.086, filterType: 'lowpass', f0: 1120, f1: 165, q: 1.5, pink: true, attackMs: 8, spatial, delayMs: 130, bus: 'sfx', priority: P, reverb: 0.22 });
    S.zap({ f0: 2400, f1: 520, durMs: 95, gain: 0.044, spatial, delayMs: 280, bus: 'sfx', priority: P });
  },
  /**
   * Legacy + combined towerDown hook: spatialized combat collapse on 'sfx' + global cue on 'announcer'.
   */
  towerDown(ours = false, spatial = null) {
    if (throttled('tower', 400, false)) return;
    if (isAudible(spatial)) {
      S.heavySlam({ subF0: 120, subF1: 28, durMs: 420, gain: 0.125, spatial, bus: 'sfx', priority: 'local', saturate: 'medium', reverb: 0.24 });
      S.noiseBurst({ durMs: 520, gain: 0.08, filterType: 'lowpass', f0: 820, f1: 180, q: 1.4, pink: true, attackMs: 10, spatial, delayMs: 45, bus: 'sfx', priority: 'local', reverb: 0.20 });
    }
    enqueueAnnouncer('tower_down', { ours: !!ours });
  },

  /** Priority-queued match announcer stingers on 'announcer' bus with automatic BGM ducking. */
  announcer(cue, opts = {}) {
    return enqueueAnnouncer(cue, opts);
  },

  // ----- Champion-specific combat SFX -----
  /**
   * Champion auto-attack sound honoring `ranged` across ALL 11 weapon families and applying
   * authored per-champion pitch/brightness/body timbre profiles across all 36 champions.
   */
  champAttack(champId, ranged = false, spatial = null, isLocal = undefined) {
    if (!isAudible(spatial)) return;
    const fam = getFamily(champId);
    const local = isLocalSpatial(spatial, isLocal);
    const key = 'catk:' + (champId ? String(champId).toLowerCase() : fam);
    if (throttled(key, local ? 62 : 85, local)) return;

    const prof = getChampProfile(champId);
    const j = jitter(0.055);
    const p = prof.pitch * j;
    const b = prof.bright;
    const bd = prof.body;
    const priority = voicePrio(local);
    const subOpts = { priority };

    switch (fam) {
      case 'blade':
        if (ranged) {
          // Thrown kunai / code-dart zip
          S.slash({ pitch: 1.26 * p, bright: 1.28 * b, durMs: 96, gain: 0.072, spatial, priority });
          S.sweep(1950 * p, 780 * p, 64, 'sine', 0.032, spatial, 4, 1, 'sfx', subOpts);
        } else {
          S.slash({ pitch: 1.04 * p, bright: 1.15 * b, durMs: 122, gain: 0.078, spatial, priority });
        }
        break;

      case 'heavy':
        if (ranged) {
          // Heavy hurled boulder/packet launch
          S.whoosh({ f0: 250 * p, f1: 1480 * b, q: 2.2, durMs: 112, gain: 0.072, pink: true, spatial, priority });
          S.sweep(175 * p, 64, 92, 'triangle', 0.062 * bd, spatial, 4, 2, 'sfx', subOpts);
        } else {
          S.whoosh({ f0: 210 * p, f1: 1050 * b, q: 1.9, durMs: 145, gain: 0.08, pink: true, spatial, priority });
          S.heavySlam({ subF0: 118 * p, subF1: 42, durMs: 132, gain: 0.07 * bd, spatial, delayMs: 24, priority, reverb: 0.12 });
        }
        break;

      case 'shield':
        if (ranged) {
          // Ricochet shield / firewall disc toss
          S.whoosh({ f0: 420 * p, f1: 2050 * b, q: 2.8, durMs: 88, gain: 0.058, pink: true, spatial, priority });
          S.metallicCrack({ f0: 2100 * p, f1: 980 * p, durMs: 42, gain: 0.056, spatial, delayMs: 6, priority, reverb: 0.08 });
        } else {
          S.whoosh({ f0: 270 * p, f1: 1150 * b, q: 2.2, durMs: 96, gain: 0.06, pink: true, spatial, priority });
          S.noiseBurst({ durMs: 56, gain: 0.066, filterType: 'bandpass', f0: 1680 * p, f1: 720, q: 7.5, pink: false, attackMs: 1, spatial, delayMs: 16, priority });
          S.sweep(215 * p, 68, 92, 'triangle', 0.06 * bd, spatial, 14, 2, 'sfx', subOpts);
        }
        break;

      case 'laptop':
        if (ranged) {
          // Keycap burst / code-bolt fling
          S.noiseBurst({ durMs: 20, gain: 0.06, filterType: 'bandpass', f0: 3100 * p, q: 5.0, pink: false, attackMs: 1, spatial, priority });
          S.whoosh({ f0: 640 * p, f1: 2450 * b, q: 2.6, durMs: 78, gain: 0.05, pink: true, spatial, delayMs: 8, priority });
          S.sweep(960 * p, 420 * p, 62, 'triangle', 0.038, spatial, 6, 1, 'sfx', subOpts);
        } else {
          S.whoosh({ f0: 360 * p, f1: 1750 * b, q: 2.3, durMs: 95, gain: 0.06, pink: true, spatial, priority });
          S.noiseBurst({ durMs: 22, gain: 0.064, filterType: 'bandpass', f0: 2600 * p, q: 4.5, pink: false, attackMs: 1, spatial, delayMs: 12, priority });
          S.noiseBurst({ durMs: 24, gain: 0.052, filterType: 'highpass', f0: 3400 * b, q: 2.0, pink: false, attackMs: 1, spatial, delayMs: 28, priority });
          S.sweep(235 * p, 86, 72, 'square', 0.042 * bd, spatial, 14, 1, 'sfx', subOpts);
        }
        break;

      case 'jab':
        if (ranged) {
          // Quick flick projectile dart
          S.whoosh({ f0: 820 * p, f1: 3500 * b, q: 3.0, durMs: 68, gain: 0.058, pink: false, spatial, priority });
          S.sweep(980 * p, 360 * p, 52, 'triangle', 0.04, spatial, 4, 1, 'sfx', subOpts);
        } else {
          S.whoosh({ f0: 620 * p, f1: 3150 * b, q: 2.8, durMs: 85, gain: 0.074, pink: true, spatial, priority });
          S.sweep(430 * p, 130, 52, 'triangle', 0.046 * bd, spatial, 14, 1, 'sfx', subOpts);
        }
        break;

      case 'sonar':
        if (ranged) {
          // Ranged moderation / sonar pulse bolt (e.g. Mod)
          S.whoosh({ f0: 520 * p, f1: 2200 * b, q: 3.1, durMs: 82, gain: 0.044, pink: true, spatial, priority });
          S.sweep(840 * p, 420 * p, 88, 'sine', 0.056, spatial, 0, 2, 'sfx', subOpts);
          S.tone(1240 * p, 72, 'triangle', 0.032, 2, spatial, 14, 'sfx', subOpts);
        } else {
          // Melee pager-baton sonic strike (e.g. On-Call)
          S.whoosh({ f0: 320 * p, f1: 1450 * b, q: 2.6, durMs: 95, gain: 0.052, pink: true, spatial, priority });
          S.sweep(360 * p, 115, 112, 'sine', 0.068 * bd, spatial, 0, 3, 'sfx', subOpts);
          S.tone(920 * p, 102, 'sine', 0.042, 3, spatial, 12, 'sfx', subOpts);
        }
        break;

      case 'water':
        if (ranged) {
          // Pressurized coffee / soap jet launch
          S.whoosh({ f0: 560 * p, f1: 2150 * b, q: 2.6, durMs: 82, gain: 0.05, pink: true, spatial, priority });
          S.liquid({ f0: 490 * p, f1: 1580 * b, durMs: 105, gain: 0.062, spatial, delayMs: 6, priority });
        } else {
          // Heavy melee mop / pitcher splash-slap
          S.whoosh({ f0: 310 * p, f1: 1320 * b, q: 2.1, durMs: 105, gain: 0.062, pink: true, spatial, priority });
          S.liquid({ f0: 340 * p, f1: 1180 * b, durMs: 122, gain: 0.068 * bd, spatial, delayMs: 12, priority });
          S.sweep(180 * p, 72, 65, 'sine', 0.045 * bd, spatial, 10, 2, 'sfx', subOpts);
        }
        break;

      case 'sniper':
        if (ranged) {
          // Precision high-velocity QA / lens shot
          S.noiseBurst({ durMs: 26, gain: 0.08, filterType: 'highpass', f0: 2700 * b, q: 1.6, pink: false, attackMs: 1, spatial, priority });
          S.sweep(1980 * p, 230, 82, 'sawtooth', 0.054, spatial, 0, 2, 'sfx', subOpts);
          S.whoosh({ f0: 3400 * b, f1: 680 * p, q: 3.2, durMs: 105, gain: 0.056, pink: false, spatial, delayMs: 10, priority });
        } else {
          // Close-quarters stock/tripod strike
          S.whoosh({ f0: 340 * p, f1: 1650 * b, q: 2.3, durMs: 92, gain: 0.064, pink: true, spatial, priority });
          S.metallicCrack({ f0: 1900 * p, f1: 760, durMs: 46, gain: 0.058, spatial, delayMs: 12, priority });
          S.sweep(230 * p, 78, 68, 'triangle', 0.052 * bd, spatial, 10, 2, 'sfx', subOpts);
        }
        break;

      case 'electric':
        if (ranged) {
          // Ranged voltage dart / cloud-router spark (Embedded, Lint, Router, Cloudy)
          S.whoosh({ f0: 660 * p, f1: 2750 * b, q: 2.8, durMs: 74, gain: 0.042, pink: false, spatial, priority });
          S.zap({ f0: 2450 * p, f1: 540 * p, durMs: 88, gain: 0.06, spatial, priority });
        } else {
          // Melee heavy live-cable whip snap (Cabler)
          S.whoosh({ f0: 380 * p, f1: 2150 * b, q: 2.2, durMs: 102, gain: 0.066, pink: true, spatial, priority });
          S.zap({ f0: 1950 * p, f1: 320 * p, durMs: 108, gain: 0.068 * bd, spatial, delayMs: 14, priority });
          S.sweep(190 * p, 64, 72, 'triangle', 0.048 * bd, spatial, 14, 2, 'sfx', subOpts);
        }
        break;

      case 'support':
        if (ranged) {
          // Ranged harmonic telemetry bolt
          S.whoosh({ f0: 640 * p, f1: 2350 * b, q: 3.0, durMs: 86, gain: 0.04, pink: true, spatial, priority });
          S.tone(920 * p, 88, 'sine', 0.044, 3, spatial, 0, 'sfx', subOpts);
          S.tone(1380 * p, 96, 'triangle', 0.032, 5, spatial, 16, 'sfx', subOpts);
        } else {
          // Melee staff / clipboard bonk with soft chime
          S.whoosh({ f0: 350 * p, f1: 1550 * b, q: 2.4, durMs: 92, gain: 0.056, pink: true, spatial, priority });
          S.sweep(240 * p, 88, 66, 'triangle', 0.052 * bd, spatial, 10, 2, 'sfx', subOpts);
          S.tone(784 * p, 78, 'sine', 0.032, 3, spatial, 16, 'sfx', subOpts);
        }
        break;

      case 'cyber':
      default:
        if (ranged) {
          // Ranged cyber-packet bolt launch
          S.whoosh({ f0: 620 * p, f1: 2680 * b, q: 2.7, durMs: 84, gain: 0.052, pink: true, spatial, priority });
          S.sweep(1340 * p, 580 * p, 72, 'triangle', 0.046, spatial, 4, 2, 'sfx', subOpts);
          S.tone(1720 * p, 36, 'sine', 0.026, 2, spatial, 16, 'sfx', subOpts);
        } else {
          // Melee cyber-baton strike
          S.whoosh({ f0: 360 * p, f1: 1850 * b, q: 2.3, durMs: 98, gain: 0.064, pink: true, spatial, priority });
          S.sweep(280 * p, 92, 68, 'triangle', 0.052 * bd, spatial, 12, 2, 'sfx', subOpts);
          S.tone(1120 * p, 42, 'sine', 0.026, 2, spatial, 16, 'sfx', subOpts);
        }
        break;
    }
  },

  champSkill({ champId, slot, kind, spell, ccType, wall, color, spatial, isLocal } = {}) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial, isLocal);

    if (spell) {
      if (playSpell(spell, spatial, local)) return;
    }

    const fam = getFamily(champId);
    const prof = getChampProfile(champId);
    const normSlot = normalizeSlot(slot);

    if (normSlot === 'r') {
      const ultKey = 'ult:' + (champId ? String(champId).toLowerCase() : fam);
      if (throttled(ultKey, local ? 150 : 195, local)) return;
      const ultPrio = local ? 'critical' : 'local';
      S.ultHorn({ family: fam, gain: 0.095, spatial, priority: ultPrio });
      if (kind === 'circle' || kind === 'zone') {
        S.heavySlam({ subF0: 135 * (0.5 + 0.5 * prof.pitch), subF1: 34, durMs: 240, gain: 0.085, spatial, delayMs: 110, priority: ultPrio });
      } else if (kind === 'line') {
        S.beam({ f0: 420 * (0.5 + 0.5 * prof.pitch), f1: 1320 * (0.5 + 0.5 * prof.bright), durMs: 240, gain: 0.065, spatial, delayMs: 95, priority: ultPrio });
      }
      return;
    }

    const normKind = String(kind || '');
    const key = 'cskill:' + (champId ? String(champId).toLowerCase() : fam) + ':' + (normKind || normSlot || 'x');
    if (throttled(key, local ? 68 : 95, local)) return;
    const priority = voicePrio(local);

    if (normKind && playSkillKind(normKind, fam, ccType, wall, spatial, prof, priority)) return;

    // Fallback: family-flavored cast whoosh + slot-pitched pulse
    const base = ({ q: 660, w: 523.3, e: 784 }[normSlot] || 660) * (0.65 + 0.35 * prof.pitch);
    S.whoosh({ f0: base * 0.65, f1: base * 3.1, q: 2.5, durMs: 130, gain: 0.066, pink: true, spatial, priority });
    S.sweep(base * 0.75, base * 1.35, 105, 'triangle', 0.046, spatial, 8, 3, 'sfx', { priority });
  },

  // ----- progression, economy & tactical cues -----
  levelUp() {
    if (throttled('lvlup', 250, true)) return;
    S.whoosh({ f0: 540, f1: 2850, q: 2.8, durMs: 215, gain: 0.046, pink: true, bus: 'announcer' });
    S.digital({ notes: [523.3, 659.3, 784, 1046.5, 1318.5], stepMs: 44, durMs: 215, type: 'triangle', gain: 0.065, bus: 'announcer' });
  },
  recallStart() {
    if (throttled('recstart', 200, true)) return;
    S.digital({ notes: [440, 587.3, 659.3], stepMs: 62, durMs: 145, type: 'sine', gain: 0.048, bus: 'sfx', priority: 'local' });
    S.whoosh({ f0: 360, f1: 1320, q: 3.4, durMs: 225, gain: 0.032, pink: true, bus: 'sfx', priority: 'local' });
  },
  /** Escalating cyber-terminal channel hum for local recall (progress 0..1). */
  recallChannelUpdate(progress) {
    updateRecallChannel(progress);
  },
  stopRecallChannel() {
    stopRecallChannel();
  },
  /** Interrupted / cancelled recall: stops channel hum and plays descending shatter chirp. */
  recallCancel() {
    stopRecallChannel();
    if (throttled('reccancel', 180, true)) return;
    S.sweep(680, 145, 190, 'sawtooth', 0.056, null, 0, 3, 'sfx', { priority: 'local' });
    S.noiseBurst({ durMs: 115, gain: 0.052, filterType: 'bandpass', f0: 2900, f1: 720, q: 3.8, pink: false, attackMs: 2, bus: 'sfx', priority: 'local' });
    S.sweep(240, 115, 120, 'square', 0.032, null, 35, 2, 'sfx', { priority: 'local' });
  },
  recallDone() {
    stopRecallChannel();
    if (throttled('recdone', 250, true)) return;
    S.whoosh({ f0: 420, f1: 3250, q: 2.4, durMs: 195, gain: 0.068, pink: true, bus: 'sfx', priority: 'local' });
    S.digital({ notes: [659.3, 880, 1318.5], stepMs: 36, durMs: 225, type: 'sine', gain: 0.062, delayMs: 28, bus: 'sfx', priority: 'local', reverb: 0.16 });
  },
  shopBuy() {
    if (throttled('shopbuy', 70, true)) return;
    S.noiseBurst({ durMs: 20, gain: 0.034, filterType: 'bandpass', f0: 4200, q: 8.0, pink: false, attackMs: 1, priority: 'critical' });
    S.tone(1760, 58, 'sine', 0.052, 2, null, 0, 'sfx', { priority: 'critical' });
    S.tone(2637, 98, 'sine', 0.05, 2, null, 38, 'sfx', { priority: 'critical', reverb: 0.10 });
  },
  shopSell() {
    if (throttled('shopsell', 70, true)) return;
    S.tone(1568, 56, 'sine', 0.044, 2, null, 0, 'sfx', { priority: 'critical' });
    S.tone(1174.7, 88, 'triangle', 0.04, 2, null, 42, 'sfx', { priority: 'critical' });
  },
  /**
   * 7 distinct office-themed tactical pings routed on 'announcer' bus:
   * 'default' | 'danger' | 'missing' | 'omw' | 'assist' | 'vision' | 'push'
   * Backward-compatible with legacy boolean argument (true -> 'danger', false -> 'default').
   */
  ping(kind = 'default', spatial = null) {
    let k = kind;
    if (k === true) k = 'danger';
    else if (k === false || !k) k = 'default';
    else k = String(k).toLowerCase();

    if (!isAudible(spatial) || throttled('ping:' + k, 110, false)) return;
    const B = 'announcer';

    switch (k) {
      case 'danger':
        // Urgent dual-tone pager buzz (988 Hz / 740 Hz x2, square-filtered, 220 ms)
        filteredTone({ freq: 988, durMs: 52, type: 'square', gain: 0.052, cutoff: 2200, attackMs: 2, delayMs: 0, spatial, bus: B });
        filteredTone({ freq: 740, durMs: 52, type: 'square', gain: 0.048, cutoff: 2100, attackMs: 2, delayMs: 52, spatial, bus: B });
        filteredTone({ freq: 988, durMs: 52, type: 'square', gain: 0.054, cutoff: 2200, attackMs: 2, delayMs: 112, spatial, bus: B });
        filteredTone({ freq: 740, durMs: 58, type: 'square', gain: 0.05, cutoff: 2100, attackMs: 2, delayMs: 164, spatial, bus: B });
        break;

      case 'missing':
        // Rising inquisitive 2-note chime (587 Hz -> 784 Hz, triangle, 180 ms)
        S.tone(587.3, 95, 'triangle', 0.058, 3, spatial, 0, B);
        S.sweep(587.3, 784.0, 105, 'triangle', 0.054, spatial, 75, 3, B);
        break;

      case 'omw':
        // Crisp 3-note ascending deploy arpeggio (523 -> 659 -> 1047 Hz, 210 ms)
        S.digital({ notes: [523.3, 659.3, 1046.5], stepMs: 55, durMs: 100, type: 'triangle', gain: 0.062, spatial, bus: B });
        break;

      case 'assist':
        // Warm double bell chime (659 Hz -> 880 Hz, sine + harmonic, 190 ms)
        S.tone(659.3, 110, 'sine', 0.06, 3, spatial, 0, B);
        S.tone(1318.5, 85, 'triangle', 0.024, 3, spatial, 0, B);
        S.tone(880.0, 125, 'sine', 0.064, 3, spatial, 80, B);
        S.tone(1760.0, 95, 'triangle', 0.026, 3, spatial, 80, B);
        break;

      case 'vision':
        // Crystalline radar/ward scanner ping (1480 Hz -> 1975.5 Hz + high sonar echo, 175 ms)
        S.sweep(1480.0, 1975.5, 78, 'sine', 0.054, spatial, 0, 2, B);
        S.tone(1975.5, 110, 'sine', 0.044, 2, spatial, 68, B, { reverb: 0.18 });
        S.noiseBurst({ durMs: 18, gain: 0.024, filterType: 'bandpass', f0: 4200, q: 7.0, pink: false, attackMs: 1, spatial, bus: B });
        break;

      case 'push':
        // Assertive driving all-in / push horn triad (440 -> 659.3 -> 880 Hz + brass edge, 210 ms)
        S.digital({ notes: [440.0, 659.3, 880.0], stepMs: 44, durMs: 115, type: 'triangle', gain: 0.064, spatial, bus: B });
        filteredTone({ freq: 880.0, durMs: 130, type: 'sawtooth', gain: 0.044, cutoff: 2600, cutoffEnd: 1200, attackMs: 4, delayMs: 88, spatial, bus: B });
        break;

      case 'default':
      default:
        // Single clean sine/triangle chirp (880 Hz -> 1175 Hz, 90 ms)
        S.sweep(880, 1175, 90, 'sine', 0.062, spatial, 0, 3, B);
        S.tone(1175, 72, 'triangle', 0.036, 2, spatial, 55, B);
        break;
    }
  },
  /**
   * Celebratory Champion Mastery flash chime scaling in richness by tier (Lv 1..7):
   *   Lv 1-3: clean rising harmonic triad
   *   Lv 4-5: bright cyber-cyan arpeggio + airy shimmer whoosh
   *   Lv 6-7: triumphant prismatic fanfare + detuned shimmer chord
   */
  masteryEmote(level = 1, spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('emote', 150, local)) return;
    const lv = Math.max(1, Math.min(7, Math.floor(Number(level) || 1)));
    const B = 'sfx';
    const priority = local ? 'local' : 'ambient';

    if (lv <= 3) {
      // Clean rising harmonic triad (E5 -> G#5 -> B5) + subtle octave sine glint
      S.digital({ notes: [659.3, 830.6, 987.8], stepMs: 45, durMs: 155, type: 'triangle', gain: 0.052, spatial, bus: B, priority });
      S.tone(1318.5, 160, 'sine', 0.026, 4, spatial, 88, B, { priority });
      return;
    }

    if (lv <= 5) {
      // Bright cyber-cyan arpeggio (D5 -> A5 -> D6) + high bandpass shimmer whoosh
      S.whoosh({ f0: 1150, f1: 3600, q: 3.4, durMs: 220, gain: 0.036, pink: false, spatial, bus: B, priority });
      S.digital({ notes: [587.3, 880.0, 1174.7], stepMs: 52, durMs: 210, type: 'triangle', gain: 0.058, spatial, bus: B, priority });
      S.tone(1760.0, 220, 'sine', 0.036, 5, spatial, 112, B, { priority });
      return;
    }

    // Lv 6-7: Prismatic fanfare arpeggio blooming into shimmering octave chord
    S.whoosh({ f0: 980, f1: 4200, q: 3.0, durMs: 280, gain: 0.042, pink: false, spatial, bus: B, priority });
    S.digital({ notes: [523.3, 784.0, 1046.5, 1568.0], stepMs: 44, durMs: 230, type: 'triangle', gain: 0.064, spatial, bus: B, priority });
    S.shimmerChord({ notes: [523.3, 784.0, 1046.5, 1568.0], durMs: 360, gain: 0.052, detuneCents: 8, spatial, delayMs: 130, bus: B, priority });
    S.tone(2093.0, 260, 'sine', 0.036, 6, spatial, 175, B, { priority });
  },
  /**
   * 5-sticker Office Emote SFX dispatcher ('mastery', 'lgtm', 'shipit', 'coffee', 'hotfix').
   * Delegates 'mastery' to masteryEmote(level) and synthesizes distinct programmer-office cues for stickers.
   */
  officeEmote(kind = 'mastery', level = 1, spatial = null) {
    if (kind === 'mastery') {
      this.masteryEmote(level, spatial);
      return;
    }
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('emote', 150, local)) return;
    const B = 'sfx';
    const priority = local ? 'local' : 'ambient';
    switch (kind) {
      case 'lgtm':
        // Crisp pneumatic rubber-stamp thump + bright emerald PR-approved triad
        S.sweep(190, 72, 65, 'triangle', 0.085, spatial, 0, 2, B, { priority });
        S.digital({ notes: [523.3, 784.0, 1046.5], stepMs: 42, durMs: 145, type: 'triangle', gain: 0.055, delayMs: 36, spatial, bus: B, priority });
        break;
      case 'shipit':
        // Ascending filtered rocket whoosh + celebratory deploy triad
        S.whoosh({ f0: 420, f1: 3100, q: 2.6, durMs: 250, gain: 0.048, pink: true, spatial, bus: B, priority });
        S.digital({ notes: [587.3, 880.0, 1174.7, 1568.0], stepMs: 38, durMs: 180, type: 'triangle', gain: 0.056, delayMs: 28, spatial, bus: B, priority });
        break;
      case 'coffee':
        // Ceramic mug clink + soft rising steam hiss + cozy fifth
        S.tone(1520, 95, 'sine', 0.052, 2, spatial, 0, B, { priority });
        S.whoosh({ f0: 1800, f1: 3400, q: 1.8, durMs: 220, gain: 0.026, pink: true, spatial, bus: B, priority });
        S.digital({ notes: [440.0, 659.3], stepMs: 65, durMs: 170, type: 'sine', gain: 0.048, delayMs: 52, spatial, bus: B, priority });
        break;
      case 'hotfix':
        // Metallic wrench clank + urgent pager double-chirp
        S.metallicCrack({ f0: 2150, f1: 820, durMs: 70, gain: 0.085, spatial, bus: B, priority });
        S.digital({ notes: [880.0, 1318.5, 880.0], stepMs: 48, durMs: 130, type: 'square', gain: 0.036, delayMs: 32, spatial, bus: B, priority });
        break;
      default:
        this.masteryEmote(level, spatial);
        break;
    }
  },
  /** Outer tower Firewall Plate shatter: metallic armor-plate crack + bright gold coin clink. */
  plateBreak(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('plateBreak', 120, local)) return;
    const B = 'sfx';
    const priority = voicePrio(local, true);
    S.metallicCrack({ f0: 2400, f1: 940, durMs: 75, gain: 0.09, spatial, bus: B, priority, saturate: 'soft' });
    S.tone(1046.5, 140, 'triangle', 0.088, 2, spatial, 34, B, { priority, reverb: 0.14 });
    S.tone(1568.0, 195, 'triangle', 0.082, 2, spatial, 82, B, { priority, reverb: 0.16 });
    S.tone(2093.0, 165, 'sine', 0.044, 2, spatial, 86, B, { priority, reverb: 0.16 });
  },
  /** Release Soul combat/unlock cue: energetic cyber-synth powerup swell + golden shimmer. */
  releaseSoul(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('releaseSoul', 240, local)) return;
    const B = 'sfx';
    const priority = voicePrio(local, true);
    S.powerSwell({ f0: 196, f1: 784, durMs: 330, gain: 0.078, spatial, bus: B, priority });
    S.digital({ notes: [523.3, 659.3, 784.0, 1046.5, 1318.5], stepMs: 40, durMs: 185, type: 'triangle', gain: 0.056, delayMs: 85, spatial, bus: B, priority });
    S.shimmerChord({ notes: [523.3, 784.0, 1046.5, 1568.0], durMs: 340, gain: 0.046, delayMs: 210, spatial, bus: B, priority });
  },
  /** CI Runner Siege Bot tower-ram slam: heavy low-end metallic impact + deep sub-thump. */
  siegeRam(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('siegeRam', 180, local)) return;
    S.metalRam({ subF0: 95, subF1: 34, durMs: 360, gain: 0.13, spatial, bus: 'sfx', priority: local ? 'critical' : 'local' });
  },
  /** Spec alias for siegeRam(spatial). */
  heraldSlam(spatial = null) {
    this.siegeRam(spatial);
  },
  /** CI Runner turret-charge rev-up cue. */
  heraldCharge(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('heraldCharge', 220, local)) return;
    playSkillKind('heraldCharge', 'heavy', '', false, spatial, null, voicePrio(local));
  },
  /** CI Runner deployment / spawn mechanical fanfare. */
  heraldSpawn(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('heraldSpawn', 250, local)) return;
    playSkillKind('heraldSpawn', 'heavy', '', false, spatial, null, voicePrio(local));
  },
  trapTrigger(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('trap', 60, local)) return;
    S.trapSnap({ gain: 0.09, spatial, priority: voicePrio(local) });
  },
  portalWarp(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('portal', 90, local)) return;
    const priority = voicePrio(local);
    S.whoosh({ f0: 260, f1: 3150, q: 2.8, durMs: 240, gain: 0.075, pink: true, spatial, priority });
    S.sweep(280, 940, 215, 'sine', 0.055, spatial, 14, 8, 'sfx', { priority });
    S.tone(1174.7, 165, 'triangle', 0.042, 12, spatial, 92, 'sfx', { priority });
  },
  /** Freeze Frame (stasis) active: crystalline high-Q shimmer chord. */
  itemStasis(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('itemStasis', 200, local)) return;
    const B = 'sfx';
    const priority = voicePrio(local, true);
    S.noiseBurst({ durMs: 140, gain: 0.045, filterType: 'bandpass', f0: 2600, f1: 3800, q: 7.5, pink: false, attackMs: 4, spatial, bus: B, priority, reverb: 0.18 });
    S.sweep(1760, 2637, 260, 'triangle', 0.082, spatial, 0, 5, B, { priority, reverb: 0.20 });
    S.tone(2637, 240, 'sine', 0.058, 6, spatial, 22, B, { priority, reverb: 0.20 });
  },
  /** Git Revert (cleanse) active: upward reverse-sweep rollback chime. */
  itemCleanse(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('itemCleanse', 200, local)) return;
    const B = 'sfx';
    const priority = voicePrio(local, true);
    S.whoosh({ f0: 520, f1: 2800, q: 3.2, durMs: 165, gain: 0.042, pink: false, spatial, bus: B, priority });
    S.digital({ notes: [440, 880, 1320], stepMs: 52, durMs: 120, type: 'triangle', gain: 0.078, spatial, bus: B, priority, reverb: 0.16 });
  },
  /** Shadow Proxy (veil) active: filtered digital stealth cloak whoosh. */
  itemVeil(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('itemVeil', 200, local)) return;
    const B = 'sfx';
    const priority = voicePrio(local);
    S.noiseBurst({ durMs: 180, gain: 0.072, filterType: 'bandpass', f0: 900, f1: 320, q: 2.8, pink: true, attackMs: 6, spatial, bus: B, priority });
    S.sweep(640, 260, 155, 'sine', 0.042, spatial, 10, 6, B, { priority });
  },
  /** Precision / JIT Compiler critical hit: saturated transient crack + metallic punch + harmonic glint. */
  critHit(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('critHit', local ? 85 : 120, local)) return;
    const B = 'sfx';
    const j = jitter(0.05);
    const priority = voicePrio(local, true);
    S.noiseBurst({ durMs: 35, gain: 0.088, filterType: 'bandpass', f0: 3200 * j, f1: 1800, q: 4.0, pink: false, attackMs: 1, spatial, bus: B, priority, saturate: 'soft' });
    S.sweep(520 * j, 180, 75, 'sawtooth', 0.078, spatial, 0, 2, B, { priority, saturate: 'soft', reverb: 0.12 });
    S.tone(1760 * j, 70, 'sine', 0.036, 1, spatial, 6, B, { priority, reverb: 0.14 });
  },
  /** Anti-shield shatter break: high glass-crack burst + descending tone. */
  shieldBreak(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('shieldBreak', 150, local)) return;
    const B = 'sfx';
    const priority = voicePrio(local);
    S.noiseBurst({ durMs: 95, gain: 0.092, filterType: 'bandpass', f0: 2800, f1: 1200, q: 5.0, pink: false, attackMs: 1, spatial, bus: B, priority, saturate: 'soft', reverb: 0.14 });
    S.sweep(780, 310, 130, 'triangle', 0.076, spatial, 12, 3, B, { priority });
  },
  /** 3D gold coin collection arrival ping: bright dual-note metallic coin chime. */
  coinCollect(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('coinCollect', local ? 120 : 180, local)) return;
    const B = 'sfx';
    const priority = local ? 'local' : 'ambient';
    S.tone(1318.5, 45, 'sine', 0.068, 2, spatial, 0, B, { priority });
    S.tone(1760.0, 95, 'triangle', 0.074, 2, spatial, 38, B, { priority });
  },
  /** Throttled, non-fatiguing low-HP (<25%) soft double-pulse heartbeat cue for the HUD warning vignette. */
  lowHpPulse(intensity = 0.6) {
    if (throttled('lowHpPulse', 1150, true)) return;
    const lvl = Number.isFinite(intensity) ? Math.max(0.25, Math.min(1, intensity)) : 0.6;
    const g1 = 0.044 * lvl;
    const g2 = 0.032 * lvl;
    filteredTone({ freq: 66, freqEnd: 46, durMs: 130, type: 'triangle', gain: g1, cutoff: 230, cutoffEnd: 130, q: 1.0, attackMs: 14, delayMs: 0, bus: 'sfx', priority: 'local', reverb: 0 });
    filteredTone({ freq: 56, freqEnd: 40, durMs: 145, type: 'sine', gain: g2, cutoff: 190, cutoffEnd: 110, q: 0.9, attackMs: 16, delayMs: 175, bus: 'sfx', priority: 'local', reverb: 0 });
  },
  /** Bug Hunt 2.0 Rubber Duck desk turret zap: crisp chirped electric arc spark. */
  huntTurretZap(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('huntTurretZap', 90, local)) return;
    const B = 'sfx';
    const j = jitter(0.06);
    const priority = voicePrio(local);
    S.sweep(1520 * j, 580 * j, 78, 'triangle', 0.068, spatial, 0, 2, B, { priority });
    S.noiseBurst({ durMs: 42, gain: 0.048, filterType: 'bandpass', f0: 2900 * j, f1: 1600, q: 4.5, pink: false, attackMs: 1, spatial, bus: B, priority });
  },
  /** Bug Hunt 2.0 Git Revert time-slow cue: tape reverse-rewind downward sweep + cyan sub shimmer. */
  huntTimeSlow(spatial = null) {
    if (!isAudible(spatial)) return;
    const local = isLocalSpatial(spatial);
    if (throttled('huntTimeSlow', 350, local)) return;
    const B = 'sfx';
    const priority = voicePrio(local, true);
    S.whoosh({ f0: 2400, f1: 360, q: 3.4, durMs: 260, gain: 0.064, pink: true, spatial, bus: B, priority });
    S.sweep(880, 220, 240, 'sine', 0.072, spatial, 8, 6, B, { priority });
    S.tone(330, 190, 'triangle', 0.046, 12, spatial, 95, B, { priority });
  },
};

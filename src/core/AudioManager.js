// Procedural WebAudio SFX manager for BUG SMASH: Deadline Hunter.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// All sounds are generated procedurally via AudioSynth — no external audio assets.
// Volume + mute come from SaveManager (settings.volume, muted) at load, so every scene
// starts with the player's choice; SettingsPanel and the M key update them live.

import { SaveManager } from './SaveManager.js';
import { AudioSynth as S } from './AudioSynth.js';

try {
  S.setMuted(SaveManager.isMuted());
  S.setVolume(SaveManager.getSettings().volume);
} catch {}

// Per-sound cooldowns so 5v5 teamfights stay crisp and never turn into muddy noise.
const lastAt = Object.create(null);
function throttled(key, ms) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - (lastAt[key] || -1e9) < ms) return true;
  lastAt[key] = now;
  return false;
}

function isAudible(spatial) {
  return !(spatial && typeof spatial.gain === 'number' && spatial.gain <= 0.01);
}

function jitter(spread = 0.08) {
  return 1 + (Math.random() * 2 - 1) * spread;
}

// ----------------------------------------------------------------- champion audio families
const CHAMP_FAMILY = {
  // blade
  zero: 'blade',
  recruiter: 'blade',
  // heavy
  stack: 'heavy',
  roadmap: 'heavy',
  em: 'heavy',
  // shield
  guard: 'shield',
  lex: 'shield',
  ledger: 'shield',
  mod: 'shield',
  // laptop
  dev: 'laptop',
  // jab
  sprint: 'jab',
  closer: 'jab',
  courier: 'jab',
  growth: 'jab',
  // sonar
  oncall: 'sonar',
  // water
  barista: 'water',
  cleaner: 'water',
  // sniper
  tester: 'sniper',
  clip: 'sniper',
  // electric
  embedded: 'electric',
  lint: 'electric',
  cabler: 'electric',
  router: 'electric',
  cloudy: 'electric',
  // cyber
  pixel: 'cyber',
  model: 'cyber',
  appdev: 'cyber',
  cache: 'cyber',
  wire: 'cyber',
  indie: 'cyber',
  arch: 'cyber',
  viral: 'cyber',
  // support
  ops: 'support',
  hr: 'support',
  ticket: 'support',
  aide: 'support',
};

function getFamily(champId) {
  const id = String(champId || '').toLowerCase();
  return CHAMP_FAMILY[id] || 'cyber';
}

function normalizeSlot(slot) {
  if (typeof slot === 'number') return 'qwer'[slot] || 'q';
  const s = String(slot || '').toLowerCase();
  return s === 'q' || s === 'w' || s === 'e' || s === 'r' ? s : '';
}

function playSpell(spell, spatial) {
  const k = String(spell || '').toLowerCase();
  if (throttled('spell:' + k, 110)) return true;

  switch (k) {
    case 'flash':
      S.whoosh({ f0: 540, f1: 3800, q: 2.6, durMs: 120, gain: 0.09, pink: true, spatial });
      S.sweep(320, 1780, 95, 'sine', 0.06, spatial, 0, 2);
      S.tone(1480, 95, 'triangle', 0.055, 2, spatial, 52);
      return true;
    case 'ghost':
      S.whoosh({ f0: 250, f1: 2150, q: 2.2, durMs: 300, gain: 0.085, pink: true, spatial });
      S.whoosh({ f0: 1500, f1: 440, q: 3.4, durMs: 250, gain: 0.055, pink: false, spatial, delayMs: 85 });
      S.sweep(340, 720, 230, 'sine', 0.032, spatial, 20, 18);
      return true;
    case 'barrier':
      S.digital({ notes: [659.3, 987.8, 1318.5], stepMs: 24, durMs: 140, type: 'triangle', gain: 0.055, spatial });
      S.noiseBurst({ durMs: 115, gain: 0.055, filterType: 'bandpass', f0: 2200, f1: 1180, q: 6.5, pink: false, attackMs: 2, spatial, delayMs: 18 });
      S.tone(220, 170, 'sine', 0.05, 8, spatial);
      return true;
    case 'heal':
      S.digital({ notes: [523.3, 659.3, 784, 1046.5], stepMs: 36, durMs: 195, type: 'sine', gain: 0.06, spatial });
      S.whoosh({ f0: 580, f1: 2250, q: 3.2, durMs: 190, gain: 0.038, pink: true, spatial });
      return true;
    case 'ignite':
      S.noiseBurst({ durMs: 245, gain: 0.075, filterType: 'bandpass', f0: 2650, f1: 880, q: 2.0, pink: false, attackMs: 4, spatial });
      S.zap({ f0: 1650, f1: 380, durMs: 155, gain: 0.055, spatial });
      S.sweep(320, 115, 185, 'sawtooth', 0.044, spatial, 18, 4);
      return true;
    case 'smite':
      S.zap({ f0: 3200, f1: 280, durMs: 135, gain: 0.085, spatial });
      S.heavySlam({ subF0: 155, subF1: 34, durMs: 255, gain: 0.11, spatial, delayMs: 20 });
      S.noiseBurst({ durMs: 36, gain: 0.082, filterType: 'highpass', f0: 2500, q: 1.5, pink: false, attackMs: 1, spatial });
      return true;
    default:
      return false;
  }
}

function playSkillKind(kind, fam, ccType, wall, spatial) {
  const j = jitter(0.05);

  switch (kind) {
    case 'dash':
      S.whoosh({ f0: 360 * j, f1: 2900 * j, q: 2.3, durMs: 145, gain: 0.088, pink: true, spatial });
      S.sweep(260 * j, 105, 78, 'triangle', 0.042, spatial, 0, 2);
      return true;

    case 'blink':
    case 'rewind': {
      const rev = kind === 'rewind';
      S.whoosh({ f0: rev ? 2800 : 440, f1: rev ? 460 : 3400, q: 2.6, durMs: 140, gain: 0.08, pink: true, spatial });
      S.sweep(rev ? 1480 : 380, rev ? 420 : 1620, 125, 'sine', 0.055, spatial, 0, 3);
      S.tone(rev ? 587.3 : 1318.5, 90, 'triangle', 0.042, 3, spatial, 52);
      return true;
    }

    case 'cone':
    case 'arc':
      if (fam === 'heavy' || fam === 'shield' || fam === 'laptop') {
        S.slash({ pitch: 0.68 * j, bright: 0.85, durMs: 205, gain: 0.09, spatial });
        S.heavySlam({ subF0: 115, subF1: 42, durMs: 140, gain: 0.068, spatial, delayMs: 26 });
      } else if (fam === 'water') {
        S.whoosh({ f0: 340, f1: 1850, q: 2.3, durMs: 175, gain: 0.072, pink: true, spatial });
        S.liquid({ f0: 360 * j, f1: 1520, durMs: 185, gain: 0.082, spatial, delayMs: 12 });
      } else if (fam === 'electric') {
        S.whoosh({ f0: 460, f1: 2800, q: 2.5, durMs: 155, gain: 0.068, pink: true, spatial });
        S.zap({ f0: 2500 * j, f1: 420, durMs: 140, gain: 0.075, spatial, delayMs: 10 });
      } else if (fam === 'sonar') {
        S.whoosh({ f0: 280, f1: 1700, q: 3.0, durMs: 185, gain: 0.065, pink: true, spatial });
        S.sweep(340 * j, 760 * j, 165, 'sine', 0.06, spatial, 8, 6);
      } else {
        S.slash({ pitch: (fam === 'blade' ? 1.0 : 0.92) * j, bright: 1.15, durMs: 185, gain: 0.09, spatial });
      }
      return true;

    case 'line':
      if (fam === 'electric' || fam === 'sniper') {
        S.zap({ f0: 2600 * j, f1: 460, durMs: 130, gain: 0.065, spatial });
        S.beam({ f0: 480 * j, f1: 1480 * j, durMs: 225, gain: 0.076, spatial, delayMs: 12 });
      } else if (fam === 'water') {
        S.whoosh({ f0: 380, f1: 2100, q: 2.2, durMs: 190, gain: 0.072, pink: true, spatial });
        S.liquid({ f0: 440 * j, f1: 1650, durMs: 205, gain: 0.08, spatial, delayMs: 10 });
      } else {
        S.whoosh({ f0: 420, f1: 2600, q: 2.4, durMs: 160, gain: 0.062, pink: true, spatial });
        S.beam({ f0: 320 * j, f1: 1060 * j, durMs: 240, gain: 0.078, spatial, delayMs: 8 });
      }
      return true;

    case 'proj':
    case 'serve':
    case 'deliver':
      if (fam === 'water') {
        S.whoosh({ f0: 400, f1: 1600, q: 2.5, durMs: 120, gain: 0.062, pink: true, spatial });
        S.liquid({ f0: 420 * j, f1: 1420 * j, durMs: 135, gain: 0.072, spatial, delayMs: 10 });
      } else if (fam === 'electric') {
        S.whoosh({ f0: 520, f1: 2500, q: 2.6, durMs: 110, gain: 0.055, pink: true, spatial });
        S.zap({ f0: 2350 * j, f1: 460 * j, durMs: 115, gain: 0.068, spatial, delayMs: 6 });
      } else if (fam === 'sniper') {
        S.noiseBurst({ durMs: 28, gain: 0.078, filterType: 'highpass', f0: 2700, q: 1.5, pink: false, attackMs: 1, spatial });
        S.whoosh({ f0: 3300, f1: 680, q: 3.0, durMs: 125, gain: 0.064, pink: false, spatial, delayMs: 10 });
        S.sweep(2100 * j, 300, 95, 'sawtooth', 0.055, spatial, 0, 2);
      } else if (fam === 'blade') {
        S.slash({ pitch: 1.18 * j, bright: 1.22, durMs: 130, gain: 0.076, spatial });
      } else if (fam === 'heavy' || fam === 'shield') {
        S.whoosh({ f0: 230 * j, f1: 1200, q: 2.0, durMs: 145, gain: 0.078, pink: true, spatial });
        S.sweep(230 * j, 92, 95, 'triangle', 0.052, spatial, 8, 3);
      } else if (fam === 'support') {
        S.whoosh({ f0: 580, f1: 2200, q: 3.0, durMs: 120, gain: 0.048, pink: true, spatial });
        S.digital({ notes: [784 * j, 1046.5 * j], stepMs: 28, durMs: 95, type: 'sine', gain: 0.048, spatial });
      } else if (fam === 'sonar') {
        S.whoosh({ f0: 360, f1: 1750, q: 2.8, durMs: 125, gain: 0.055, pink: true, spatial });
        S.sweep(420 * j, 920 * j, 115, 'sine', 0.055, spatial, 6, 4);
      } else {
        S.whoosh({ f0: 480 * j, f1: 2550 * j, q: 2.5, durMs: 125, gain: 0.07, pink: true, spatial });
        S.sweep(1180 * j, 520 * j, 92, 'triangle', 0.05, spatial, 10, 3);
      }
      return true;

    case 'circle':
    case 'zone':
      if (fam === 'water') {
        S.liquid({ f0: 320 * j, f1: 1420, durMs: 210, gain: 0.086, spatial });
        S.heavySlam({ subF0: 105, subF1: 42, durMs: 145, gain: 0.06, spatial, delayMs: 12 });
      } else if (fam === 'electric') {
        S.zap({ f0: 2650 * j, f1: 330, durMs: 170, gain: 0.076, spatial });
        S.heavySlam({ subF0: 118, subF1: 42, durMs: 170, gain: 0.072, spatial, delayMs: 14 });
      } else if (fam === 'heavy' || fam === 'shield' || fam === 'laptop') {
        S.heavySlam({ subF0: 138 * j, subF1: 35, durMs: 250, gain: 0.105, spatial });
        S.whoosh({ f0: 260, f1: 1550, q: 2.0, durMs: 175, gain: 0.065, pink: true, spatial });
      } else if (fam === 'support') {
        S.digital({ notes: [523.3, 659.3, 784], stepMs: 32, durMs: 165, type: 'sine', gain: 0.052, spatial });
        S.whoosh({ f0: 480, f1: 2100, q: 3.0, durMs: 170, gain: 0.042, pink: true, spatial });
      } else if (fam === 'sonar') {
        S.sweep(270 * j, 88, 220, 'sine', 0.072, spatial, 0, 5);
        S.tone(660 * j, 175, 'sine', 0.042, 8, spatial, 18);
      } else {
        S.heavySlam({ subF0: 122 * j, subF1: 44, durMs: 190, gain: 0.085, spatial });
        S.whoosh({ f0: 330, f1: 2150, q: 2.3, durMs: 160, gain: 0.065, pink: true, spatial });
      }
      return true;

    case 'obj':
    case 'summon':
      S.noiseBurst({ durMs: 26, gain: 0.065, filterType: 'highpass', f0: 2500, q: 2.0, pink: false, attackMs: 1, spatial });
      S.sweep(260 * j, 540 * j, 115, 'triangle', 0.052, spatial, 14, 3);
      S.tone(784 * j, 115, 'sine', 0.042, 4, spatial, 45);
      return true;

    case 'pinBoom':
      S.zap({ f0: 2800 * j, f1: 520, durMs: 92, gain: 0.076, spatial });
      S.sweep(440 * j, 96, 72, 'triangle', 0.065, spatial, 8, 2);
      return true;

    case 'revive':
      S.whoosh({ f0: 360, f1: 2800, q: 2.6, durMs: 250, gain: 0.055, pink: true, spatial });
      S.digital({ notes: [392, 523.3, 659.3, 784, 1046.5], stepMs: 42, durMs: 240, type: 'sine', gain: 0.064, spatial });
      return true;

    case 'heal':
      S.digital({ notes: [523.3, 659.3, 784], stepMs: 36, durMs: 170, type: 'sine', gain: 0.055, spatial });
      return true;

    case 'tether':
    case 'link':
    case 'attach':
      S.sweep(420 * j, 890 * j, 95, 'triangle', 0.05, spatial, 0, 3);
      S.tone(1175 * j, 115, 'sine', 0.045, 4, spatial, 46);
      return true;

    case 'buff':
      S.whoosh({ f0: 500, f1: 2450, q: 2.8, durMs: 135, gain: 0.048, pink: true, spatial });
      S.digital({ notes: [587.3, 880, 1174.7], stepMs: 28, durMs: 120, type: 'triangle', gain: 0.05, spatial });
      return true;

    case 'cc':
    case 'knock': {
      if (wall === true) {
        S.heavySlam({ subF0: 158, subF1: 36, durMs: 225, gain: 0.105, spatial });
        S.noiseBurst({ durMs: 42, gain: 0.076, filterType: 'bandpass', f0: 2250, f1: 740, q: 3.5, pink: false, attackMs: 1, spatial });
        return true;
      }
      const cc = String(ccType || '').toLowerCase();
      if (kind === 'knock' || cc === 'airborne' || cc === 'knockback' || cc === 'knockup' || cc === 'pull') {
        S.whoosh({ f0: 240, f1: 1900, q: 2.2, durMs: 145, gain: 0.08, pink: true, spatial });
        S.sweep(180 * j, 430 * j, 115, 'triangle', 0.055, spatial, 0, 3);
      } else if (cc === 'root' || cc === 'snare') {
        S.trapSnap({ gain: 0.076, spatial });
      } else if (cc === 'charm') {
        S.digital({ notes: [880, 1108.7, 1318.5], stepMs: 28, durMs: 115, type: 'sine', gain: 0.048, spatial });
      } else if (cc === 'fear' || cc === 'taunt') {
        S.sweep(680, 210, 155, 'sawtooth', 0.05, spatial, 0, 4);
        S.noiseBurst({ durMs: 125, gain: 0.046, filterType: 'bandpass', f0: 1250, f1: 460, q: 3.5, pink: true, spatial });
      } else if (cc === 'stun' || cc === 'silence') {
        S.noiseBurst({ durMs: 62, gain: 0.062, filterType: 'bandpass', f0: 2450, f1: 1080, q: 9.0, pink: false, attackMs: 1, spatial });
        S.sweep(340 * j, 110, 90, 'square', 0.046, spatial, 0, 2);
      } else {
        S.heavySlam({ subF0: 140, subF1: 52, durMs: 130, gain: 0.076, spatial });
      }
      return true;
    }

    case 'charge':
      S.sweep(240 * j, 620 * j, 200, 'triangle', 0.042, spatial, 0, 24);
      S.whoosh({ f0: 320, f1: 1450, q: 3.0, durMs: 190, gain: 0.036, pink: true, spatial });
      return true;

    case 'reloadEnd':
      S.noiseBurst({ durMs: 18, gain: 0.055, filterType: 'highpass', f0: 3200, q: 2.0, pink: false, attackMs: 1, spatial });
      S.tone(1100, 32, 'square', 0.032, 1, spatial, 4);
      S.noiseBurst({ durMs: 22, gain: 0.065, filterType: 'bandpass', f0: 2600, f1: 1550, q: 4.5, pink: false, attackMs: 1, spatial, delayMs: 54 });
      S.tone(1520, 42, 'triangle', 0.042, 2, spatial, 58);
      return true;

    default:
      return false;
  }
}

// ----------------------------------------------------------------- public API
export const AudioManager = {
  // ----- volume / mute -----
  // (These do not write the save — callers persist via SaveManager.setMuted / setSettings.)
  isMuted() { return S.isMuted(); },
  setMuted(m) { S.setMuted(m); },
  toggleMute() { S.setMuted(!S.isMuted()); return S.isMuted(); },
  getVolume() { return S.getVolume(); },
  /** Master volume 0..1 (settings.volume). Independent of mute. */
  setVolume(v) { S.setVolume(v); },
  /** Re-read mute + volume from the save (e.g. after another tab/scene changed them). */
  applySaved() {
    try {
      S.setMuted(SaveManager.isMuted());
      S.setVolume(SaveManager.getSettings().volume);
    } catch {}
  },

  // Call from a click/keydown handler once to wake up the AudioContext.
  prime() { S.prime(); },

  // ----- gameplay SFX -----
  smashHit() {
    const j = jitter(0.06);
    S.noiseBurst({ durMs: 68, gain: 0.06, filterType: 'lowpass', f0: 1200, f1: 380, q: 1.4, pink: true, attackMs: 1 });
    S.sweep(210 * j, 82, 58, 'square', 0.04, null, 0, 1);
  },
  bugKill() {
    S.sweep(840, 190, 165, 'square', 0.058, null, 0, 2);
    S.noiseBurst({ durMs: 58, gain: 0.036, filterType: 'bandpass', f0: 2400, f1: 900, q: 2.2, pink: false, attackMs: 1 });
    S.tone(1175, 70, 'triangle', 0.03, 2, null, 45);
  },
  combo(tier) {
    const base = 523.3 * Math.pow(1.18, Math.max(0, tier || 0));
    S.tone(base, 115, 'sine', 0.07, 3);
    S.tone(base * 1.5, 135, 'triangle', 0.055, 3, null, 48);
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
    S.digital({ notes: seq, stepMs: 48, durMs: 100, type: 'sine', gain: 0.06 });
  },
  skillExpire() {
    S.sweep(440, 210, 210, 'sine', 0.042, null, 0, 4);
  },

  // ----- pickup-flavored chord for big events -----
  victory() {
    S.whoosh({ f0: 450, f1: 2600, q: 2.8, durMs: 240, gain: 0.045, pink: true });
    S.digital({ notes: [523.3, 659.3, 784, 1046.5], stepMs: 88, durMs: 220, type: 'triangle', gain: 0.075 });
    S.tone(1568, 300, 'sine', 0.08, 6, null, 460);
  },
  failure() {
    // Office notification two-tone ding then descending fizz
    S.tone(830.6, 180, 'sine', 0.06, 4);
    S.tone(622.3, 185, 'sine', 0.06, 4, null, 200);
    S.sweep(440, 105, 420, 'sawtooth', 0.05, null, 430, 8);
  },

  // ----- time pressure -----
  timerTick() {
    S.noiseBurst({ durMs: 18, gain: 0.028, filterType: 'highpass', f0: 4200, q: 1.5, pink: false, attackMs: 1 });
  },
  timerWarning() {
    S.tone(880, 62, 'square', 0.052, 2);
  },

  // ----- Office Chaos (MP world events + boss) -----
  paChime() {
    // Office PA "ding-dong" before the PM speaks
    S.tone(784, 265, 'sine', 0.07, 6);
    S.tone(622.3, 430, 'sine', 0.065, 6, null, 240);
  },
  alarm() {
    // Prod-down siren: rising/falling sweeps
    S.sweep(520, 980, 260, 'square', 0.036, null, 0, 4);
    S.sweep(980, 520, 260, 'square', 0.036, null, 270, 4);
    S.sweep(520, 980, 260, 'square', 0.036, null, 560, 4);
  },
  bossRoar() {
    S.sweep(185, 56, 720, 'sawtooth', 0.065, null, 0, 20);
    S.sweep(92, 38, 680, 'sine', 0.08, null, 15, 25);
    S.noiseBurst({ durMs: 560, gain: 0.065, filterType: 'lowpass', f0: 620, f1: 220, q: 1.8, pink: true, attackMs: 18 });
  },
  slamImpact() {
    S.heavySlam({ subF0: 130, subF1: 36, durMs: 240, gain: 0.105 });
  },
  reward() {
    S.digital({ notes: [659.3, 784, 987.8, 1318.5], stepMs: 68, durMs: 170, type: 'triangle', gain: 0.07 });
  },

  // ----- UI / system -----
  pause() {
    S.tone(440, 80, 'sine', 0.045, 3);
    S.tone(330, 85, 'sine', 0.04, 3, null, 60);
  },
  resume() {
    S.tone(330, 80, 'sine', 0.04, 3);
    S.tone(440, 85, 'sine', 0.045, 3, null, 60);
  },
  uiClick() { S.tone(880, 28, 'square', 0.03, 1); },
  uiHover() { S.tone(1100, 18, 'sine', 0.018, 1); },
  /** Settings slider preview — a short chime at the new volume. */
  volumePreview() {
    if (!throttled('volprev', 120)) S.tone(660, 95, 'sine', 0.062, 3);
  },

  // ----- generic impact (wall stun, smite, anything that "connects") -----
  hit(spatial = null) {
    if (!isAudible(spatial) || throttled('hit', 45)) return;
    const j = jitter(0.06);
    S.noiseBurst({ durMs: 42, gain: 0.062, filterType: 'bandpass', f0: 1900, f1: 680, q: 1.6, pink: false, attackMs: 1, spatial });
    S.sweep(175 * j, 58, 72, 'triangle', 0.065, spatial, 0, 2);
  },

  // ----- Team Mode (Office Siege) legacy hooks (upgraded) -----
  teamAttack(ranged = false, spatial = null) {
    if (!isAudible(spatial) || throttled('tatk', 85)) return;
    const j = jitter(0.06);
    if (ranged) {
      S.whoosh({ f0: 620 * j, f1: 2400 * j, q: 2.6, durMs: 85, gain: 0.048, pink: true, spatial });
      S.sweep(1320 * j, 640 * j, 70, 'triangle', 0.034, spatial, 4, 2);
    } else {
      S.whoosh({ f0: 360 * j, f1: 1850 * j, q: 2.3, durMs: 95, gain: 0.062, pink: true, spatial });
      S.sweep(195 * j, 74, 58, 'triangle', 0.042, spatial, 10, 2);
    }
  },
  /** Skill cast: slot 'q'|'w'|'e'|'r' (or 0..3). R gets an ultimate stinger. */
  teamCast(slot, spatial = null) {
    if (!isAudible(spatial)) return;
    const k = normalizeSlot(slot) || 'q';
    if (throttled('tcast:' + k, k === 'r' ? 180 : 110)) return;
    if (k === 'r') {
      S.ultHorn({ family: 'cyber', gain: 0.09, spatial });
      return;
    }
    const base = { q: 660, w: 523.3, e: 784 }[k] || 660;
    S.whoosh({ f0: base * 0.6, f1: base * 3.2, q: 2.5, durMs: 130, gain: 0.068, pink: true, spatial });
    S.sweep(base * 0.72, base * 1.38, 110, 'triangle', 0.048, spatial, 8, 3);
  },
  /** A champion died. mine = YOUR champion (sad trombone); else a crisp kill sting. */
  teamDeath(mine = false, spatial = null) {
    if (mine) {
      if (throttled('tdeathme', 600)) return;
      S.digital({ notes: [392, 370, 349.2], stepMs: 165, durMs: 195, type: 'sawtooth', gain: 0.048 });
      S.sweep(330, 105, 520, 'sawtooth', 0.052, null, 510, 8);
    } else {
      if (!isAudible(spatial) || throttled('tdeath', 140)) return;
      S.whoosh({ f0: 1800, f1: 380, q: 2.2, durMs: 150, gain: 0.055, pink: true, spatial });
      S.sweep(720, 250, 155, 'square', 0.042, spatial, 0, 2);
      S.tone(987.8, 130, 'sine', 0.05, 3, spatial, 85);
    }
  },
  /** A tower fell. ours = we LOST one (seismic rumble); else we took one (collapse + fanfare). */
  towerDown(ours = false, spatial = null) {
    if (throttled('tower', 400)) return;
    S.heavySlam({ subF0: 120, subF1: 28, durMs: 420, gain: 0.125, spatial });
    S.noiseBurst({ durMs: 520, gain: 0.08, filterType: 'lowpass', f0: 820, f1: 180, q: 1.4, pink: true, attackMs: 10, spatial, delayMs: 45 });
    if (ours) {
      S.tone(98, 420, 'sawtooth', 0.048, 8, spatial, 20);
      S.tone(82.4, 540, 'sawtooth', 0.046, 10, spatial, 230);
    } else {
      S.digital({ notes: [523.3, 659.3, 784, 1046.5], stepMs: 78, durMs: 190, type: 'triangle', gain: 0.065, spatial, delayMs: 125 });
    }
  },

  // ----- Champion-specific combat SFX -----
  champAttack(champId, ranged = false, spatial = null) {
    if (!isAudible(spatial)) return;
    const fam = getFamily(champId);
    const key = 'catk:' + (champId ? String(champId).toLowerCase() : fam);
    if (throttled(key, 72)) return;

    const j = jitter(0.06);
    switch (fam) {
      case 'blade':
        S.slash({ pitch: (ranged ? 1.25 : 1.04) * j, bright: ranged ? 1.25 : 1.15, durMs: ranged ? 105 : 122, gain: 0.078, spatial });
        break;
      case 'heavy':
        S.whoosh({ f0: 210 * j, f1: 1050 * j, q: 1.9, durMs: 145, gain: 0.08, pink: true, spatial });
        S.heavySlam({ subF0: 118 * j, subF1: 42, durMs: 132, gain: 0.072, spatial, delayMs: 26 });
        break;
      case 'shield':
        S.whoosh({ f0: 270 * j, f1: 1150, q: 2.2, durMs: 96, gain: 0.06, pink: true, spatial });
        S.noiseBurst({ durMs: 56, gain: 0.066, filterType: 'bandpass', f0: 1680 * j, f1: 720, q: 7.5, pink: false, attackMs: 1, spatial, delayMs: 16 });
        S.sweep(215 * j, 68, 92, 'triangle', 0.06, spatial, 14, 2);
        break;
      case 'laptop':
        S.whoosh({ f0: 360 * j, f1: 1750, q: 2.3, durMs: 95, gain: 0.06, pink: true, spatial });
        S.noiseBurst({ durMs: 22, gain: 0.064, filterType: 'bandpass', f0: 2600 * j, q: 4.5, pink: false, attackMs: 1, spatial, delayMs: 12 });
        S.noiseBurst({ durMs: 24, gain: 0.052, filterType: 'highpass', f0: 3400, q: 2.0, pink: false, attackMs: 1, spatial, delayMs: 28 });
        S.sweep(235 * j, 86, 72, 'square', 0.042, spatial, 14, 1);
        break;
      case 'jab':
        S.whoosh({ f0: 620 * j, f1: 3150 * j, q: 2.8, durMs: 85, gain: 0.074, pink: true, spatial });
        S.sweep(430 * j, 130, 52, 'triangle', 0.046, spatial, 14, 1);
        break;
      case 'sonar':
        S.whoosh({ f0: 320, f1: 1450, q: 2.8, durMs: 95, gain: 0.045, pink: true, spatial });
        S.sweep(360 * j, 125, 115, 'sine', 0.065, spatial, 0, 3);
        S.tone(920 * j, 105, 'sine', 0.04, 3, spatial, 12);
        break;
      case 'water':
        S.whoosh({ f0: 410, f1: 1480, q: 2.4, durMs: 92, gain: 0.055, pink: true, spatial });
        S.liquid({ f0: 420 * j, f1: 1380 * j, durMs: 118, gain: 0.066, spatial, delayMs: 10 });
        break;
      case 'sniper':
        S.noiseBurst({ durMs: 28, gain: 0.082, filterType: 'highpass', f0: 2650, q: 1.6, pink: false, attackMs: 1, spatial });
        S.sweep(1950 * j, 220, 84, 'sawtooth', 0.056, spatial, 0, 2);
        S.whoosh({ f0: 3400, f1: 680, q: 3.2, durMs: 110, gain: 0.058, pink: false, spatial, delayMs: 12 });
        break;
      case 'electric':
        S.whoosh({ f0: 540, f1: 2300, q: 2.6, durMs: 80, gain: 0.042, pink: true, spatial });
        S.zap({ f0: 2300 * j, f1: 480 * j, durMs: 95, gain: 0.064, spatial });
        break;
      case 'support':
        S.whoosh({ f0: 600, f1: 2150, q: 3.0, durMs: 92, gain: 0.042, pink: true, spatial });
        S.tone(880 * j, 95, 'sine', 0.046, 4, spatial);
        S.tone(1318.5 * j, 105, 'triangle', 0.032, 6, spatial, 18);
        break;
      case 'cyber':
      default:
        S.whoosh({ f0: 540 * j, f1: 2450 * j, q: 2.6, durMs: 92, gain: 0.058, pink: true, spatial });
        S.sweep(1280 * j, 560 * j, 76, 'triangle', 0.048, spatial, 6, 2);
        S.tone(1680 * j, 36, 'sine', 0.026, 2, spatial, 18);
        break;
    }
  },

  champSkill({ champId, slot, kind, spell, ccType, wall, color, spatial } = {}) {
    if (!isAudible(spatial)) return;

    if (spell) {
      if (playSpell(spell, spatial)) return;
    }

    const fam = getFamily(champId);
    const normSlot = normalizeSlot(slot);

    if (normSlot === 'r') {
      const ultKey = 'ult:' + (champId ? String(champId).toLowerCase() : fam);
      if (throttled(ultKey, 180)) return;
      S.ultHorn({ family: fam, gain: 0.095, spatial });
      if (kind === 'circle' || kind === 'zone') {
        S.heavySlam({ subF0: 135, subF1: 34, durMs: 240, gain: 0.085, spatial, delayMs: 110 });
      } else if (kind === 'line') {
        S.beam({ f0: 420, f1: 1320, durMs: 240, gain: 0.065, spatial, delayMs: 95 });
      }
      return;
    }

    const normKind = String(kind || '');
    const key = 'cskill:' + (champId ? String(champId).toLowerCase() : fam) + ':' + (normKind || normSlot || 'x');
    if (throttled(key, 80)) return;

    if (normKind && playSkillKind(normKind, fam, ccType, wall, spatial)) return;

    // Fallback: family-flavored cast whoosh + slot-pitched pulse
    const base = { q: 660, w: 523.3, e: 784 }[normSlot] || 660;
    S.whoosh({ f0: base * 0.65, f1: base * 3.1, q: 2.5, durMs: 130, gain: 0.066, pink: true, spatial });
    S.sweep(base * 0.75, base * 1.35, 105, 'triangle', 0.046, spatial, 8, 3);
  },

  // ----- progression, economy & tactical cues -----
  levelUp() {
    if (throttled('lvlup', 250)) return;
    S.whoosh({ f0: 540, f1: 2850, q: 2.8, durMs: 215, gain: 0.046, pink: true });
    S.digital({ notes: [523.3, 659.3, 784, 1046.5, 1318.5], stepMs: 44, durMs: 215, type: 'triangle', gain: 0.065 });
  },
  recallStart() {
    if (throttled('recstart', 200)) return;
    S.digital({ notes: [440, 587.3, 659.3], stepMs: 62, durMs: 145, type: 'sine', gain: 0.048 });
    S.whoosh({ f0: 360, f1: 1320, q: 3.4, durMs: 225, gain: 0.032, pink: true });
  },
  recallDone() {
    if (throttled('recdone', 250)) return;
    S.whoosh({ f0: 420, f1: 3250, q: 2.4, durMs: 195, gain: 0.068, pink: true });
    S.digital({ notes: [659.3, 880, 1318.5], stepMs: 36, durMs: 225, type: 'sine', gain: 0.062, delayMs: 28 });
  },
  shopBuy() {
    if (throttled('shopbuy', 70)) return;
    S.noiseBurst({ durMs: 20, gain: 0.034, filterType: 'bandpass', f0: 4200, q: 8.0, pink: false, attackMs: 1 });
    S.tone(1760, 58, 'sine', 0.052, 2);
    S.tone(2637, 98, 'sine', 0.05, 2, null, 38);
  },
  shopSell() {
    if (throttled('shopsell', 70)) return;
    S.tone(1568, 56, 'sine', 0.044, 2);
    S.tone(1174.7, 88, 'triangle', 0.04, 2, null, 42);
  },
  ping(enemy = false) {
    if (throttled(enemy ? 'pinge' : 'pinga', 140)) return;
    if (enemy) {
      S.tone(1318.5, 76, 'square', 0.056, 2);
      S.tone(1568, 96, 'square', 0.06, 2, null, 92);
    } else {
      S.tone(880, 138, 'sine', 0.056, 4);
      S.tone(1318.5, 175, 'sine', 0.048, 4, null, 65);
    }
  },
  trapTrigger(spatial = null) {
    if (!isAudible(spatial) || throttled('trap', 60)) return;
    S.trapSnap({ gain: 0.09, spatial });
  },
  portalWarp(spatial = null) {
    if (!isAudible(spatial) || throttled('portal', 90)) return;
    S.whoosh({ f0: 260, f1: 3150, q: 2.8, durMs: 240, gain: 0.075, pink: true, spatial });
    S.sweep(280, 940, 215, 'sine', 0.055, spatial, 14, 8);
    S.tone(1174.7, 165, 'triangle', 0.042, 12, spatial, 92);
  },
};

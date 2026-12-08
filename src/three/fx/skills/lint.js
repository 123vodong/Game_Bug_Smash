/**
 * Three.js AAA 3D VFX Module — Lint (`lint`, "the Code Reviewer").
 *
 * Implements locked 3D silhouettes, programmer-office code-review satire motifs,
 * 3-value HDR selective-bloom palettes (hot cores > 1.05), 5-beat choreography
 * (45-95ms pre-impact hold + climax), depth-softened shaders, and socket anchors:
 *  - AA: Linear Rail                — Flicked crimson red-pen nib dart + wavy syntax-error squiggle
 *  - Q : Spline Tendrils            — Crimson pushpin marker + 6 tangled red squiggly-underline tendrils + Nit stack badge
 *  - W : Orthogonal Cage            — Octagonal stop-sign prism + rigid "REQUEST CHANGES" weapon-lock cage + disarm padlock
 *  - E : Curved Refractive Dome/Wall — Hovering lightbulb-glass cupola + verdant diff-suggestion heal dome + ally MS slipstream
 *  - R : Stepped Fractal Arcs       — Sequential 24fps electric chain strictly in placement order (1->2->3->4->5, 72px shock corridor) + 1.5x pin blasts
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  lerp,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const PI = Math.PI;
const TAU = PI * 2;
const HALF_PI = PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL_AA = {
  dark: '#361510',
  mid: '#e17055',
  core: '#ffe8d6',
  hexDark: 0x361510,
  hexMid: 0xe17055,
  hexCore: 0xffe8d6,
  peak: 2.0,
};

const PAL_Q = {
  dark: '#3b160e',
  mid: '#ff7755',
  core: '#fff0cc',
  hexDark: 0x3b160e,
  hexMid: 0xff7755,
  hexCore: 0xfff0cc,
  peak: 2.5,
};

const PAL_W = {
  dark: '#380d14',
  mid: '#d63031',
  core: '#ffd6d6',
  hexDark: 0x380d14,
  hexMid: 0xd63031,
  hexCore: 0xffd6d6,
  peak: 2.6,
};

const PAL_E = {
  dark: '#113022',
  mid: '#55efc4',
  core: '#ffffe0',
  hexDark: 0x113022,
  hexMid: 0x55efc4,
  hexCore: 0xffffe0,
  peak: 2.4,
};

const PAL_R = {
  dark: '#3d0f16',
  mid: '#e17055',
  core: '#ffffff',
  checkA: '#55efc4',
  checkB: '#ffe8a0',
  hexDark: 0x3d0f16,
  hexMid: 0xe17055,
  hexCore: 0xffffff,
  hexCheck: 0x55efc4,
  peak: 3.1,
};

// ---------------------------------------------------------------------------
// Pre-Allocated Module-Level Scratch Objects (Strict Zero Per-Frame Alloc)
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _yUp = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

const _lOpts = {
  seed: 1,
  jitter: 0.24,
  widthStart: 0.14,
  widthEnd: 0.05,
  archY: 0.12,
};

const _impOpts = {
  worldPos: _vPost,
  dur: 0.28,
  washA: '#e17055',
  washB: '#ffffff',
  shockwave: 0,
  shockDur: 0.26,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.055,
  impactMode: 4,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

function clearImpactOpts() {
  _impOpts.dur = 0.28;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.26;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.055;
  _impOpts.impactMode = 4;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

// ---------------------------------------------------------------------------
// Bounded Pin, Nit-Mark, & Resolve-Chain Trackers (Zero Heap Growth)
// ---------------------------------------------------------------------------
const MAX_PINS = 12;
const MAX_ACTIVE_PER_CASTER = 5;
const CHAIN_STEP_SEC = 0.055; // 55ms per-pin sequential electric propagation (1 -> 2 -> 3 -> 4 -> 5)
const _pins = new Array(MAX_PINS);
for (let i = 0; i < MAX_PINS; i += 1) {
  _pins[i] = {
    active: false,
    sid: '',
    oid: '',
    pin: 'nit',
    slot: 'q',
    x: 0,
    y: 0,
    r: 90,
    bornAt: 0,
    seq: 0,
    life: 30,
    hideAfterMs: 1500,
    handle: null,
  };
}
let _pinSeq = 0;

const MAX_NITS = 12;
const _nits = new Array(MAX_NITS);
for (let i = 0; i < MAX_NITS; i += 1) {
  _nits[i] = {
    active: false,
    vid: '',
    sid: '',
    stacks: 0,
    untilAt: 0,
    wx: 0,
    wz: 0,
    handle: null,
  };
}

// Scratch buffers for deterministic FIFO placement-order R chain resolution (up to 5 pins)
const MAX_CHAIN = 5;
const _candIdx = new Int32Array(MAX_PINS);
const _candUsed = new Uint8Array(MAX_PINS);
const _chainX = new Float32Array(MAX_CHAIN);
const _chainY = new Float32Array(MAX_CHAIN);
const _chainR = new Float32Array(MAX_CHAIN);
const _chainKind = new Array(MAX_CHAIN); // 'nit' | 'block' | 'suggest'
const _chainSlot = new Array(MAX_CHAIN); // 'q' | 'w' | 'e'

// Fixed-size dedupe ring for R pinBoom positions (prevents OfflineSim same-tick _pinTrigger double bursts)
const MAX_RESOLVE_DEDUPE = 8;
const _resDedX = new Float32Array(MAX_RESOLVE_DEDUPE);
const _resDedY = new Float32Array(MAX_RESOLVE_DEDUPE);
const _resDedAt = new Float64Array(MAX_RESOLVE_DEDUPE);
let _resDedCursor = 0;

// Batch cue throttles so sequential R pin explosions never triple-fire post/camera
let _lastRCueAt = -99;
let _lastQBurstAt = -99;
let _lastQBurstX = 0;
let _lastQBurstY = 0;
let _lastWBurstAt = -99;
let _lastWBurstX = 0;
let _lastWBurstY = 0;
let _lastEBurstAt = -99;
let _lastEBurstX = 0;
let _lastEBurstY = 0;

function markResolvePin(xSim, ySim) {
  _resDedX[_resDedCursor] = xSim;
  _resDedY[_resDedCursor] = ySim;
  _resDedAt[_resDedCursor] = nowSec();
  _resDedCursor = (_resDedCursor + 1) % MAX_RESOLVE_DEDUPE;
}

function wasRecentlyResolvedAt(xSim, ySim) {
  const now = nowSec();
  for (let i = 0; i < MAX_RESOLVE_DEDUPE; i += 1) {
    if (now - _resDedAt[i] <= 0.22 && Math.hypot(_resDedX[i] - xSim, _resDedY[i] - ySim) <= 48) {
      return true;
    }
  }
  return false;
}

function nowSec() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now() * 0.001;
  }
  return Date.now() * 0.001;
}

function hashSeed(a, b, salt) {
  const ai = Math.round((fin(a) ? a : 0) * 13);
  const bi = Math.round((fin(b) ? b : 0) * 17);
  return ((ai * 73856093) ^ (bi * 19349663) ^ ((salt | 0) * 83492791)) | 0;
}

function isReducedMotion() {
  if (typeof window === 'undefined') return false;
  const dbg = window.__three && window.__three.fxDebug;
  return !!(dbg && dbg.reducedMotion);
}

function pinPalette(pinKind) {
  if (pinKind === 'block') return PAL_W;
  if (pinKind === 'suggest') return PAL_E;
  return PAL_Q;
}

function slotForPin(pinKind) {
  if (pinKind === 'block') return 'w';
  if (pinKind === 'suggest') return 'e';
  return 'q';
}

function defaultRadiusForPin(pinKind) {
  return pinKind === 'nit' ? 90 : 100;
}

function alignYMeshToDir(mesh, dx, dy, dz) {
  const len = Math.hypot(dx, dy, dz);
  if (len > 1e-5) {
    _vDir.set(dx / len, dy / len, dz / len);
    _quat.setFromUnitVectors(_yUp, _vDir);
    mesh.quaternion.copy(_quat);
  }
}

// ---------------------------------------------------------------------------
// Soft Non-Explosive FIFO Eviction Dissolve (6th Pin Replaces Oldest)
// ---------------------------------------------------------------------------
function spawnFifoEvictDissolve(k, xSim, ySim, pinKind) {
  if (!k || !k.spawnEffect || !fin(xSim, ySim)) return;
  const pal = pinPalette(pinKind);
  const wx = xSim * S;
  const wz = ySim * S;
  const seed = hashSeed(xSim, ySim, 311);

  k.spawnEffect({
    dur: 0.42,
    seed,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.04,
    holdEnd: 0.08,
    climaxEnd: 0.14,
    sustainEnd: 0.20,
    hdrPeak: 1.0,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.motes = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.25, z: wz },
        count: k.lite ? 3 : 5,
        delay: 0.0,
        life: 0.38,
        speedMin: 0.25,
        speedMax: 0.85,
        upMin: 0.65,
        upMax: 1.45,
        gravity: -0.6,
        drag: 2.4,
        scaleMin: 0.07,
        scaleMax: 0.14,
        colorA: pal.mid,
        colorB: pal.dark,
        hdr: 0.9,
      });
    },
    onUpdate() {
      // Purely analytic dissolve burst; no explosive flash or shake
    },
  });
}

function trackPin(k, sid, oid, pinKind, slot, x, y, r, life, hideAfterMs, handle) {
  if (!fin(x, y)) return null;
  const now = nowSec();
  const keySid = sid || '';
  const keyOid = oid || '';
  let freeIdx = -1;
  let oldestIdx = 0;
  let oldestTime = Infinity;
  let sameCount = 0;
  let oldestSameIdx = -1;
  let oldestSameTime = Infinity;

  for (let i = 0; i < MAX_PINS; i += 1) {
    const p = _pins[i];
    if (p.active && now - p.bornAt > p.life + 0.5) {
      if (p.handle && p.handle.isAlive()) p.handle.stop();
      p.handle = null;
      p.active = false;
    }
    if (p.active && keyOid && p.oid === keyOid) {
      if (p.handle && p.handle !== handle && p.handle.isAlive()) p.handle.stop();
      p.x = x;
      p.y = y;
      p.r = r;
      p.bornAt = now;
      p.life = life;
      p.hideAfterMs = hideAfterMs;
      p.handle = handle;
      return p;
    }
    if (!p.active) {
      if (freeIdx < 0) freeIdx = i;
    } else {
      if (p.bornAt < oldestTime) {
        oldestTime = p.bornAt;
        oldestIdx = i;
      }
      if (p.sid === keySid) {
        sameCount += 1;
        if (p.bornAt < oldestSameTime) {
          oldestSameTime = p.bornAt;
          oldestSameIdx = i;
        }
      }
    }
  }

  let targetIdx = freeIdx;
  if (sameCount >= MAX_ACTIVE_PER_CASTER && oldestSameIdx >= 0) {
    targetIdx = oldestSameIdx;
    const evicted = _pins[targetIdx];
    if (evicted.handle && evicted.handle.isAlive()) evicted.handle.stop();
    evicted.handle = null;
    spawnFifoEvictDissolve(k, evicted.x, evicted.y, evicted.pin);
  } else if (targetIdx < 0) {
    targetIdx = oldestIdx;
    const evicted = _pins[targetIdx];
    if (evicted.handle && evicted.handle.isAlive()) evicted.handle.stop();
    evicted.handle = null;
  }

  _pinSeq += 1;
  const rec = _pins[targetIdx];
  rec.active = true;
  rec.sid = keySid;
  rec.oid = keyOid || ('pin_' + _pinSeq);
  rec.pin = pinKind;
  rec.slot = slot;
  rec.x = x;
  rec.y = y;
  rec.r = r;
  rec.bornAt = now;
  rec.seq = _pinSeq;
  rec.life = life;
  rec.hideAfterMs = hideAfterMs;
  rec.handle = handle;
  return rec;
}

function untrackPin(oid, sid, x, y, stopHandle = true) {
  let removed = null;
  for (let i = 0; i < MAX_PINS; i += 1) {
    const p = _pins[i];
    if (!p.active) continue;
    if (oid && p.oid === oid) {
      removed = p;
      break;
    }
  }
  if (!removed && fin(x, y)) {
    let bestD = 72;
    for (let i = 0; i < MAX_PINS; i += 1) {
      const p = _pins[i];
      if (!p.active) continue;
      if (sid && p.sid && p.sid !== sid) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        removed = p;
      }
    }
  }
  if (removed) {
    if (stopHandle && removed.handle && removed.handle.isAlive()) {
      removed.handle.stop();
    }
    removed.handle = null;
    removed.active = false;
  }
  return removed;
}

// ---------------------------------------------------------------------------
// Nit Stack Floating Counter Badge (1..4 Stacked Wavy Underline Bars, 6000 ms)
// ---------------------------------------------------------------------------
function spawnNitBadgeEffect(k, rec) {
  if (!k || !k.spawnEffect || !rec) return;
  if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
  const stacks = rec.stacks;
  const vid = rec.vid;
  const initWx = rec.wx;
  const initWz = rec.wz;
  const seed = hashSeed(initWx * 100, initWz * 100, 409 + stacks);

  const handle = k.spawnEffect({
    dur: 6.0,
    seed,
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.05,
    holdEnd: 0.09,
    climaxEnd: 0.22,
    sustainEnd: 5.55,
    hdrPeak: 2.5,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = vid;
      d.wx = initWx;
      d.wy = 1.48;
      d.wz = initWz;
      d.stacks = stacks;
      // 4 bar instances (active bars visible = stacks; inactive scaled 0)
      d.bars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 4,
        life: 6.0,
        colorA: PAL_Q.mid,
        colorB: PAL_Q.core,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid) {
        const e = k.ent(d.vid);
        if (e && e.dead) {
          if (d.bars) {
            for (let i = 0; i < 4; i += 1) d.bars.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
          }
          return;
        }
        if (e) {
          k.socketPos(d.vid, 'head', _v0);
          d.wx = _v0.x;
          d.wy = _v0.y + 0.22;
          d.wz = _v0.z;
        }
      }
      const fade = (1.0 - beats.aftermath) * smoothstep(0.0, 0.06, t);
      const pop = 1.0 + beats.climax * 0.35;
      if (d.bars) {
        for (let i = 0; i < 4; i += 1) {
          if (i >= d.stacks || fade <= 0.01) {
            d.bars.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const offsetY = i * 0.11;
          const waveX = Math.sin(t * 7.5 + i * 1.45) * 0.032;
          const isTop = i === d.stacks - 1;
          const hdr = isTop ? (1.8 + beats.climax * 0.7) : 1.35;
          const col = isTop ? PAL_Q.hexCore : PAL_Q.hexMid;
          const sx = (0.34 + i * 0.035) * pop * fade;
          const sy = 0.032 * fade;
          const sz = 0.048 * fade;
          d.bars.setInstance(
            i,
            d.wx + 0.42 + waveX,
            d.wy + offsetY,
            d.wz,
            0,
            t * 0.8,
            Math.sin(t * 9.0 + i * 1.9) * 0.14,
            sx,
            sy,
            sz,
            col,
            hdr,
          );
        }
      }
    },
    onDispose() {
      if (rec.handle === handle) rec.handle = null;
    },
  });

  rec.handle = handle;
}

function applyNitStack(k, sid, victimId, wx, wz) {
  if (!victimId) return 0;
  const now = nowSec();
  let slot = null;
  let freeSlot = null;
  let oldestSlot = _nits[0];
  let oldestUntil = Infinity;

  for (let i = 0; i < MAX_NITS; i += 1) {
    const r = _nits[i];
    if (r.active && now >= r.untilAt) {
      if (r.handle && r.handle.isAlive()) r.handle.stop();
      r.handle = null;
      r.active = false;
    }
    if (r.active && r.vid === victimId) {
      slot = r;
      break;
    }
    if (!r.active && !freeSlot) freeSlot = r;
    if (r.untilAt < oldestUntil) {
      oldestUntil = r.untilAt;
      oldestSlot = r;
    }
  }

  if (!slot) {
    slot = freeSlot || oldestSlot;
    if (slot.handle && slot.handle.isAlive()) slot.handle.stop();
    slot.handle = null;
    slot.stacks = 0;
  }

  slot.active = true;
  slot.vid = victimId;
  slot.sid = sid || '';
  slot.stacks = Math.min(4, slot.stacks + 1);
  slot.untilAt = now + 6.0;
  slot.wx = wx;
  slot.wz = wz;
  spawnNitBadgeEffect(k, slot);
  return slot.stacks;
}

// ---------------------------------------------------------------------------
// W Disarm Weapon-Lock Padlock Badge (1800 ms at Victim hand_r / weapon_tip)
// ---------------------------------------------------------------------------
function spawnDisarmPadlock(k, victimId, wxFallback, wzFallback) {
  if (!k || !k.spawnEffect) return;
  const seed = hashSeed(wxFallback * 100, wzFallback * 100, 521);

  k.spawnEffect({
    dur: 1.80,
    seed,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.04,
    holdEnd: 0.095,
    climaxEnd: 0.22,
    sustainEnd: 1.50,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId || '';
      d.wx = wxFallback;
      d.wy = 0.95;
      d.wz = wzFallback;
      // 6 box instances: padlock body (0), shackle top/sides (1..3), crossed X weapon-lock bars (4..5)
      d.lock = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 6,
        life: 1.80,
        colorA: PAL_W.mid,
        colorB: PAL_W.core,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid) {
        const e = k.ent(d.vid);
        if (e && e.dead) {
          if (d.lock) {
            for (let i = 0; i < 6; i += 1) d.lock.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
          }
          return;
        }
        if (e) {
          k.socketPos(d.vid, 'hand_r', _v0);
          d.wx = _v0.x;
          d.wy = _v0.y + 0.16;
          d.wz = _v0.z;
        }
      }
      const fade = (1.0 - beats.aftermath) * smoothstep(0.0, 0.05, t);
      const snap = easeOutBack(remap(t, 0.04, 0.18));
      const scl = fade * (0.85 + 0.28 * beats.climax) * Math.max(0.1, snap);
      const bob = Math.sin(t * 6.5) * 0.04;
      const yaw = t * 1.4;
      const cY = Math.cos(yaw);
      const sY = Math.sin(yaw);
      const yBase = d.wy + bob;

      if (d.lock) {
        // 0: Padlock body
        d.lock.setInstance(0, d.wx, yBase, d.wz, 0, yaw, 0, 0.24 * scl, 0.20 * scl, 0.10 * scl, PAL_W.hexDark, 0.85);
        // 1: Shackle top bar
        d.lock.setInstance(1, d.wx, yBase + 0.17 * scl, d.wz, 0, yaw, 0, 0.16 * scl, 0.045 * scl, 0.05 * scl, PAL_W.hexCore, 2.2);
        // 2-3: Shackle side legs
        d.lock.setInstance(2, d.wx - cY * 0.07 * scl, yBase + 0.12 * scl, d.wz + sY * 0.07 * scl, 0, yaw, 0, 0.042 * scl, 0.10 * scl, 0.045 * scl, PAL_W.hexCore, 2.0);
        d.lock.setInstance(3, d.wx + cY * 0.07 * scl, yBase + 0.12 * scl, d.wz - sY * 0.07 * scl, 0, yaw, 0, 0.042 * scl, 0.10 * scl, 0.045 * scl, PAL_W.hexCore, 2.0);
        // 4-5: Crossed crimson X weapon-lock bars
        const xHdr = 1.6 + beats.climax * 1.0;
        d.lock.setInstance(4, d.wx, yBase + 0.02 * scl, d.wz, 0, yaw, 0.785, 0.42 * scl, 0.045 * scl, 0.045 * scl, PAL_W.hexMid, xHdr);
        d.lock.setInstance(5, d.wx, yBase + 0.02 * scl, d.wz, 0, yaw, -0.785, 0.42 * scl, 0.045 * scl, 0.045 * scl, PAL_W.hexMid, xHdr);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// E Suggestion Pin Ally +25% MS Slipstream Ribbon (1800 ms at Ally Feet)
// ---------------------------------------------------------------------------
function spawnAllyMsWake(k, allyId, wxFallback, wzFallback) {
  if (!k || !k.spawnEffect) return;
  const seed = hashSeed(wxFallback * 100, wzFallback * 100, 617);

  k.spawnEffect({
    dur: 1.80,
    seed,
    buildupEnd: 0.06,
    telegraphEnd: 0.06,
    holdStart: 0.06,
    holdEnd: 0.10,
    climaxEnd: 0.24,
    sustainEnd: 1.50,
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.aid = allyId || '';
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.lastT = -1;
      d.trail = ctx.trail({
        dark: PAL_E.dark,
        mid: PAL_E.mid,
        core: PAL_E.core,
        scrollSpeed: 4.0,
        hdrBoost: 1.75,
        additive: true,
      });
      if (d.trail) {
        _v0.set(wxFallback, 0.10, wzFallback);
        d.trail.reset(_v0);
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.aid) {
        const e = k.ent(d.aid);
        if (e && !e.dead) {
          k.socketPos(d.aid, 'feet', _v0);
          d.wx = _v0.x;
          d.wz = _v0.z;
        }
      }
      if (d.trail) {
        const weave = Math.sin(t * 11.0) * 0.12;
        _v0.set(d.wx + weave, 0.12, d.wz + Math.cos(t * 11.0) * 0.08);
        if (d.lastT < 0 || t < d.lastT - 0.001 || t - d.lastT > 0.18) {
          d.trail.reset(_v0);
        } else {
          d.trail.push(_v0, ctx.cameraPos, 0.24 * (1.0 - beats.aftermath * 0.6));
        }
        d.lastT = t;
        d.trail
          .setOpacity(clamp01((1.0 - beats.aftermath) * 0.88))
          .setDissolve(beats.aftermath)
          .setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// R Secondary "RESOLVED" Nit Stack True-Damage Stamp Burst (1.0x -> 1.75x)
// ---------------------------------------------------------------------------
function spawnNitResolvedBurst(k, wx, wy, wz, stacks) {
  if (!k || !k.spawnEffect) return;
  const clampedStacks = Math.max(1, Math.min(4, stacks | 0));
  const scaleMul = 1.0 + (clampedStacks - 1) * 0.25; // 1.0x -> 1.75x
  const seed = hashSeed(wx * 100, wz * 100, 773 + clampedStacks);

  k.spawnEffect({
    dur: 0.62,
    seed,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd: 0.055,
    climaxEnd: 0.16,
    sustainEnd: 0.34,
    hdrPeak: 3.1,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wy = wy;
      d.wz = wz;
      d.scaleMul = scaleMul;
      d.climaxFired = false;

      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 2,
        spinDir: 2.6,
        primary: PAL_R.mid,
        secondary: PAL_Q.mid,
        core: PAL_R.core,
      });

      d.slashA = ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL_R.dark,
        mid: PAL_Q.mid,
        core: PAL_R.core,
        scrollSpeed: 5.2,
        hdrBoost: 2.8,
        additive: true,
      });

      d.shards = ctx.burstInstanced('shard', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? 4 + clampedStacks : 6 + clampedStacks * 2,
        delay: 0.05,
        life: 0.50,
        speedMin: 2.4 * scaleMul,
        speedMax: 5.8 * scaleMul,
        upMin: 1.6,
        upMax: 4.0,
        gravity: 8.5,
        scaleMin: 0.11 * scaleMul,
        scaleMax: 0.22 * scaleMul,
        colorA: PAL_R.core,
        colorB: PAL_Q.mid,
        hdr: 2.8,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < 0.055) d.climaxFired = false;
      if (!d.climaxFired && t >= 0.055) {
        d.climaxFired = true;
        if (!k.lite) k.lightWorld(d.wx, d.wy + 0.4, d.wz, PAL_R.hexMid, 12 * d.scaleMul, 0.22);
      }

      const fade = 1.0 - beats.aftermath;
      const expand = easeOutExpo(remap(t, 0.055, 0.28));

      if (d.sigil) {
        const sR = (0.75 + expand * 1.15) * d.scaleMul;
        d.sigil
          .setVisible(t >= 0.04 && fade > 0.01)
          .setPos(d.wx, d.wy, d.wz)
          .setRot(-HALF_PI, 0, t * 4.5)
          .setScale(sR, sR, 1)
          .setOpacity(clamp01((beats.climax * 1.2 + beats.sustain * 0.7) * fade))
          .setTime(t);
      }

      if (d.slashA) {
        const rS = (0.45 + expand * 0.65) * d.scaleMul;
        d.slashA
          .setVisible(t >= 0.05 && fade > 0.01)
          .setPos(d.wx, d.wy, d.wz)
          .setRot(0.65, t * 6.5, -0.45)
          .setScale(rS, rS * 0.75, rS)
          .setProgress(clamp01(remap(t, 0.05, 0.18)))
          .setOpacity(clamp01((beats.climax + beats.sustain * 0.8) * fade))
          .setDissolve(beats.aftermath)
          .setHdr(1.6 + beats.climax * 1.5)
          .setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// AA — Basic Attack: Linear Rail (Flicked Crimson Red-Pen Nib Dart + Squiggle)
// Palette: #361510 / #E17055 / #FFE8D6 (2.0x)
// ---------------------------------------------------------------------------
const atk = {
  upgraded: true,
  speed: 1750,
  topology: 'Linear Rail',

  fire(k, a, fromPos, toPos) {
    if (!k || !k.spawnEffect || !fromPos || !toPos) return;
    const fx = fromPos.x;
    const fy = fromPos.y;
    const fz = fromPos.z;
    const tx = toPos.x;
    const ty = toPos.y;
    const tz = toPos.z;
    const distW = Math.max(0.25, Math.hypot(tx - fx, ty - fy, tz - fz));

    if (a && a.f != null) {
      k.recoil(a.f, 'atk', 0.40);
      k.pulseRim(a.f, PAL_AA.hexMid, 0.85, 0.14);
    }

    const clickDur = 0.03; // 30ms retractable-pen click wind-up
    const travelDur = Math.min(0.45, Math.max(0.05, distW / 17.5)); // 1750 px/s
    const fadeTailDur = 0.16;
    const totalDur = clickDur + travelDur + fadeTailDur;
    const seed = hashSeed(fx * 100 + tx * 40, fz * 100 + tz * 40, 107);
    const tid = a && a.t != null ? a.t : null;

    k.spawnEffect({
      dur: totalDur,
      seed,
      buildupEnd: clickDur,
      telegraphEnd: clickDur,
      holdStart: clickDur * 0.4,
      holdEnd: clickDur,
      climaxEnd: clickDur + 0.05,
      sustainEnd: clickDur + travelDur,
      hdrPeak: PAL_AA.peak,
      onInit(ctx) {
        const d = ctx.data;
        d.fx = fx;
        d.fy = fy;
        d.fz = fz;
        d.tx = tx;
        d.ty = ty;
        d.tz = tz;
        d.tid = tid;
        d.clickDur = clickDur;
        d.travelDur = travelDur;
        d.lastT = -1;

        // Beat 1: 30ms retractable-pen click ring at weapon_tip
        d.clickRing = ctx.mesh('ribbon', 'muzzleRing', {
          dark: PAL_AA.dark,
          mid: PAL_AA.mid,
          core: PAL_AA.core,
          scrollSpeed: 6.0,
          hdrBoost: PAL_AA.peak,
          additive: true,
        });

        // Tapered 3D fountain-pen nib dart (dark ink spine + crimson bevel + split hot nib point)
        d.nib = ctx.mesh('solid', 'shard', {
          dark: PAL_AA.dark,
          mid: PAL_AA.mid,
          core: PAL_AA.core,
          fresnelPower: 1.9,
          hdrBoost: PAL_AA.peak,
          additive: false,
        });

        // Trailing narrow sinusoidal wavy syntax-error squiggle
        d.squiggle = ctx.trail({
          dark: PAL_AA.dark,
          mid: PAL_AA.mid,
          core: PAL_AA.core,
          scrollSpeed: 5.5,
          hdrBoost: 1.65,
          additive: true,
        });
        if (d.squiggle) {
          _v0.set(fx, fy, fz);
          d.squiggle.reset(_v0);
        }
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.tid != null) {
          const te = k.ent(d.tid);
          if (te && !te.dead) {
            k.socketPos(d.tid, 'chest', _v1);
            d.tx = _v1.x;
            d.ty = _v1.y;
            d.tz = _v1.z;
          }
        }

        const dx = d.tx - d.fx;
        const dy = d.ty - d.fy;
        const dz = d.tz - d.fz;
        const len = Math.max(0.001, Math.hypot(dx, dy, dz));
        const ux = dx / len;
        const uy = dy / len;
        const uz = dz / len;
        // Lateral axis perpendicular to flight for sinusoidal syntax-error squiggle
        const sx = -uz;
        const sz = ux;
        const sLen = Math.max(0.001, Math.hypot(sx, sz));
        const latX = sx / sLen;
        const latZ = sz / sLen;

        // Beat 1: Pen-click glint ring at weapon_tip (0..80ms)
        if (d.clickRing) {
          const uClick = remap(t, 0, 0.085);
          const vis = t < 0.095;
          const rS = 0.08 + easeOutExpo(uClick) * 0.24;
          d.clickRing
            .setVisible(vis)
            .setPos(d.fx, d.fy, d.fz)
            .setScale(rS, rS, rS)
            .setOpacity(vis ? (1.0 - uClick) * 0.95 : 0)
            .setHdr(PAL_AA.peak)
            .setTime(t);
          if (vis) alignYMeshToDir(d.clickRing.mesh, ux, uy, uz);
        }

        // Beat 2-3: Nib dart flight + wavy squiggle trail
        const flightProg = clamp01((t - d.clickDur) / Math.max(0.02, d.travelDur));
        const arrived = t >= d.clickDur + d.travelDur;
        const tailFade = 1.0 - remap(t, d.clickDur + d.travelDur, d.clickDur + d.travelDur + 0.16);
        const px = lerp(d.fx, d.tx, flightProg);
        const py = lerp(d.fy, d.ty, flightProg) + Math.sin(flightProg * PI) * 0.10;
        const pz = lerp(d.fz, d.tz, flightProg);

        if (d.nib) {
          const nibVis = t >= d.clickDur * 0.4 && !arrived;
          d.nib
            .setVisible(nibVis)
            .setPos(px, py, pz)
            .setScale(0.22, 0.56, 0.14)
            .setOpacity(nibVis ? 1.0 : 0)
            .setHdr(t < d.clickDur + 0.05 ? PAL_AA.peak : 1.55)
            .setTime(t);
          if (nibVis) alignYMeshToDir(d.nib.mesh, ux, uy, uz);
        }

        if (d.squiggle) {
          // Sinusoidal wavy red syntax-error squiggle trailing the flying nib
          const wave = Math.sin(flightProg * 26.0) * 0.075 * (1.0 - flightProg * 0.25);
          _v0.set(px + latX * wave, py, pz + latZ * wave);
          if (d.lastT < 0 || t < d.lastT - 0.001 || t - d.lastT > 0.14) {
            d.squiggle.reset(_v0);
          } else if (!arrived) {
            d.squiggle.push(_v0, ctx.cameraPos, 0.11);
          }
          d.lastT = t;
          d.squiggle
            .setOpacity(clamp01(tailFade * 0.92))
            .setDissolve(clamp01(1.0 - tailFade))
            .setHdr(1.5 + beats.climax * 0.5)
            .setTime(t);
        }
      },
    });

    return clickDur + travelDur;
  },

  hit(k, a, hitPos) {
    if (!k || !k.spawnEffect || !hitPos) return;
    const hx = hitPos.x;
    const hy = hitPos.y;
    const hz = hitPos.z;
    const tid = a && a.t != null ? a.t : null;

    if (tid != null) {
      k.pulseRim(tid, PAL_AA.hexMid, 0.85, 0.14);
    }
    if (!k.lite) {
      k.lightWorld(hx, hy + 0.2, hz, PAL_AA.hexMid, 5, 0.12);
    }

    const seed = hashSeed(hx * 100, hz * 100, 149);
    k.spawnEffect({
      dur: 0.34,
      seed,
      buildupEnd: 0.01,
      telegraphEnd: 0.01,
      holdStart: 0.01,
      holdEnd: 0.02,
      climaxEnd: 0.10,
      sustainEnd: 0.18,
      hdrPeak: PAL_AA.peak,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx;
        d.hy = hy;
        d.hz = hz;
        d.yaw = ctx.rng() * TAU;

        // Crisp red-ink check/strike slash arc across target chest
        d.slash = ctx.mesh('ribbon', 'arcRibbon', {
          dark: PAL_AA.dark,
          mid: PAL_AA.mid,
          core: PAL_AA.core,
          scrollSpeed: 5.0,
          hdrBoost: PAL_AA.peak,
          additive: true,
        });

        // Star glint red-ink dot at impact
        d.glint = ctx.burstInstanced('glint', {
          origin: { x: hx, y: hy, z: hz },
          count: 1,
          delay: 0,
          life: 0.16,
          speedMin: 0,
          speedMax: 0.05,
          upMin: 0,
          upMax: 0.05,
          gravity: 0,
          scaleMin: 0.52,
          scaleMax: 0.52,
          colorA: PAL_AA.core,
          colorB: PAL_AA.mid,
          hdr: PAL_AA.peak,
        });

        // 4 seeded crimson ink droplets
        d.drops = ctx.burstInstanced('shard', {
          origin: { x: hx, y: hy, z: hz },
          count: 4,
          delay: 0.01,
          life: 0.30,
          speedMin: 1.8,
          speedMax: 4.1,
          upMin: 0.9,
          upMax: 2.5,
          gravity: 11.0,
          scaleMin: 0.07,
          scaleMax: 0.13,
          colorA: PAL_AA.mid,
          colorB: PAL_AA.dark,
          hdr: 1.25,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.slash) {
          const prog = easeOutExpo(remap(t, 0.0, 0.14));
          const fade = 1.0 - smoothstep(0.12, 0.32, t);
          d.slash
            .setVisible(fade > 0.01)
            .setPos(d.hx, d.hy, d.hz)
            .setRot(0.62, d.yaw, -0.48)
            .setScale(0.32 + prog * 0.26, 0.30, 0.32 + prog * 0.26)
            .setProgress(prog)
            .setOpacity(clamp01(fade * 0.95))
            .setDissolve(beats.aftermath)
            .setHdr(1.25 + beats.climax * 0.75)
            .setTime(t);
        }
      },
    });
  },
};

// ---------------------------------------------------------------------------
// Shared Pin Placement Arc + Persistent Idle Marker (Q / W / E)
// ---------------------------------------------------------------------------
function spawnPinPlacement(k, m, pinKind, slot, rSim, armSec, hideAfterMs) {
  if (!k || !k.spawnEffect) return;
  const p = k.at(m);
  const txSim = fin(p.x) ? p.x : 0;
  const tySim = fin(p.y) ? p.y : 0;
  const tx = txSim * S;
  const tz = tySim * S;
  const rW = (fin(rSim) && rSim > 0 ? rSim : defaultRadiusForPin(pinKind)) * S;
  const lifeSec = Math.max(2.0, Math.min(35.0, (fin(m.ms) ? m.ms : 30000) * 0.001));
  const pal = pinPalette(pinKind);
  const sid = m.sid || '';
  const oid = m.oid || '';
  const enemyView = m.enemyView === true;

  // Beat 1: Cast recoil + Fresnel rim pulse from Lint's redpen / monocle
  if (sid) {
    const recoilAmt = pinKind === 'block' ? 0.65 : pinKind === 'suggest' ? 0.50 : 0.55;
    const rimDur = pinKind === 'block' ? 0.28 : 0.24;
    const rimPeak = pinKind === 'block' ? 1.30 : 1.15;
    k.recoil(sid, slot, recoilAmt);
    k.pulseRim(sid, pal.hexMid, rimPeak, rimDur);
    k.socketPos(sid, 'weapon_tip', _v0);
  } else {
    _v0.set(tx, 1.0, tz);
  }
  const ox = _v0.x;
  const oy = _v0.y;
  const oz = _v0.z;

  // Head monocle glint on W Blocker placement
  let headX = ox;
  let headY = oy + 0.45;
  let headZ = oz;
  if (pinKind === 'block' && sid) {
    k.socketPos(sid, 'head', _v1);
    headX = _v1.x;
    headY = _v1.y;
    headZ = _v1.z;
  }

  const seed = hashSeed(txSim, tySim, pinKind === 'block' ? 223 : pinKind === 'suggest' ? 239 : 211);

  // 1) Short-lived parabolic launch & arming-click effect (releases all throw meshes cleanly < 0.85s)
  const throwDur = armSec + 0.36;
  k.spawnEffect({
    dur: throwDur,
    seed,
    buildupEnd: 0.05,
    telegraphEnd: armSec,
    holdStart: Math.max(0.05, armSec - 0.05),
    holdEnd: armSec,
    climaxEnd: armSec + 0.09,
    sustainEnd: armSec + 0.16,
    hdrPeak: pal.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox;
      d.oy = oy;
      d.oz = oz;
      d.tx = tx;
      d.tz = tz;
      d.rW = rW;
      d.armSec = armSec;
      d.pinKind = pinKind;
      d.lastT = -1;
      d.armFired = false;

      // Flying projectile silhouette: pushpin spire (Q), octagonal stop prism (W), glowing bulb spark (E)
      if (!k.lite) {
        const geoKey = pinKind === 'block' ? 'dropMonolith' : pinKind === 'suggest' ? 'icosahedron' : 'shard';
        d.flyer = ctx.mesh('solid', geoKey, {
          dark: pal.dark,
          mid: pal.mid,
          core: pal.core,
          fresnelPower: 2.0,
          hdrBoost: pal.peak,
          additive: pinKind === 'suggest',
        });
      }

      d.arcTrail = ctx.trail({
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        scrollSpeed: 4.2,
        hdrBoost: 1.75,
        additive: true,
      });
      if (d.arcTrail) {
        _v2.set(ox, oy, oz);
        d.arcTrail.reset(_v2);
      }

      // Authoritative arm-click perimeter seal flash at armSec
      d.armSigil = ctx.mesh('sigil', 'plane', {
        style: pinKind === 'block' ? 5 : pinKind === 'suggest' ? 0 : 3,
        spinDir: pinKind === 'block' ? -1.2 : 1.5,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
      });

      // Arm-click star glint (+ monocle glint on W)
      d.armGlint = ctx.burstInstanced('glint', {
        origin: { x: tx, y: 0.28, z: tz },
        count: k.lite ? 3 : 6,
        delay: armSec,
        life: 0.26,
        speedMin: 0.8,
        speedMax: 2.2,
        upMin: 0.6,
        upMax: 1.8,
        gravity: 2.5,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: pal.core,
        colorB: pal.mid,
        hdr: pal.peak,
      });

      if (pinKind === 'block' && sid) {
        d.monocle = ctx.burstInstanced('glint', {
          origin: { x: headX, y: headY, z: headZ },
          count: 1,
          delay: 0.0,
          life: 0.16,
          speedMin: 0,
          speedMax: 0.02,
          upMin: 0,
          upMax: 0.02,
          gravity: 0,
          scaleMin: 0.42,
          scaleMax: 0.42,
          colorA: pal.core,
          colorB: pal.mid,
          hdr: 2.4,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < d.armSec) d.armFired = false;
      if (!d.armFired && t >= d.armSec) {
        d.armFired = true;
        if (!k.lite) k.lightWorld(d.tx, 0.45, d.tz, pal.hexMid, 7, 0.18);
      }

      const flyU = clamp01(t / Math.max(0.04, d.armSec));
      const landed = t >= d.armSec;
      const archH = d.pinKind === 'suggest' ? 0.85 : 1.25;
      const fx = lerp(d.ox, d.tx, flyU);
      const fy = lerp(d.oy, 0.18, flyU) + Math.sin(flyU * PI) * archH;
      const fz = lerp(d.oz, d.tz, flyU);

      if (d.flyer) {
        d.flyer.setVisible(!landed);
        if (!landed) {
          d.flyer.setPos(fx, fy, fz).setTime(t).setHdr(pal.peak);
          if (d.pinKind === 'block') {
            d.flyer.setRot(flyU * PI, flyU * 2.2, 0).setScale(0.32, 0.14, 0.32);
          } else if (d.pinKind === 'suggest') {
            d.flyer.setRot(0, flyU * 4.0, 0).setScale(0.24, 0.24, 0.24);
          } else {
            // Crimson pushpin flipping downward into the floor
            d.flyer.setRot(lerp(0.5, PI, flyU), flyU * 3.0, 0).setScale(0.22, 0.46, 0.22);
          }
        }
      }

      if (d.arcTrail) {
        const trailFade = landed ? (1.0 - remap(t, d.armSec, d.armSec + 0.24)) : 1.0;
        _v2.set(fx, fy, fz);
        if (d.lastT < 0 || t < d.lastT - 0.001 || t - d.lastT > 0.16) {
          d.arcTrail.reset(_v2);
        } else if (!landed) {
          d.arcTrail.push(_v2, ctx.cameraPos, d.pinKind === 'block' ? 0.16 : 0.11);
        }
        d.lastT = t;
        d.arcTrail
          .setOpacity(clamp01(trailFade * 0.85))
          .setDissolve(clamp01(1.0 - trailFade))
          .setTime(t);
      }

      if (d.armSigil) {
        const armU = remap(t, d.armSec, d.armSec + 0.34);
        const vis = t >= d.armSec && armU < 1.0;
        const scl = d.rW * (0.72 + easeOutExpo(armU) * 0.38) * 2.0;
        d.armSigil
          .setVisible(vis)
          .setPos(d.tx, 0.055, d.tz)
          .setRot(-HALF_PI, 0, armU * 0.8)
          .setScale(scl, scl, 1)
          .setOpacity(vis ? (1.0 - armU) * 0.92 : 0)
          .setTime(t);
      }
    },
  });

  // 2) Persistent Pin Idle Silhouette (budgeted: 1 mesh desktop / 0 meshes mobile, stopped on trigger/eviction/R)
  const hideSec = hideAfterMs > 0 ? hideAfterMs * 0.001 : 0;
  const idleHandle = k.spawnEffect({
    dur: lifeSec,
    seed: seed ^ 0x51a7,
    buildupEnd: armSec,
    telegraphEnd: armSec,
    holdStart: armSec,
    holdEnd: armSec + 0.05,
    climaxEnd: armSec + 0.14,
    sustainEnd: Math.max(armSec + 0.3, lifeSec - 0.45),
    hdrPeak: pal.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = tx;
      d.wz = tz;
      d.rW = rW;
      d.armSec = armSec;
      d.hideSec = hideSec;
      d.enemyView = enemyView;
      d.pinKind = pinKind;

      if (!k.lite) {
        if (pinKind === 'suggest') {
          // E: Faceted translucent lightbulb-glass cupola hovering at y = 0.35
          d.body = ctx.mesh('dome', 'energyDome', {
            dark: PAL_E.dark,
            mid: PAL_E.mid,
            core: PAL_E.core,
            fresnelPower: 2.1,
            contactWidth: 0.45,
            hdrBoost: 1.55,
            additive: false,
          });
        } else if (pinKind === 'block') {
          // W: Armed dark-crimson octagonal stop-sign prism flush on ground
          d.body = ctx.mesh('solid', 'dropMonolith', {
            dark: PAL_W.dark,
            mid: PAL_W.mid,
            core: PAL_W.core,
            fresnelPower: 2.0,
            contactWidth: 0.5,
            hdrBoost: 1.35,
            additive: false,
          });
        } else {
          // Q: Armed crimson pushpin marker spire
          d.body = ctx.mesh('solid', 'shard', {
            dark: PAL_Q.dark,
            mid: PAL_Q.mid,
            core: PAL_Q.core,
            fresnelPower: 2.0,
            contactWidth: 0.45,
            hdrBoost: 1.45,
            additive: false,
          });
        }
      }

      // Shared instanced accent motif (0 extra draw calls):
      // Q: pushpin cap + 4 dotted floor ticks | W: stop bar + 4 corner lock ticks | E: '+' diff pad + filament core
      d.accents = ctx.swarmInstanced(pinKind === 'nit' && k.lite ? 'shard' : 'box', {
        mode: 'custom',
        count: 6,
        life: lifeSec,
        colorA: pal.mid,
        colorB: pal.core,
        hdr: 1.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < d.armSec) {
        if (d.body) d.body.setVisible(false);
        if (d.accents) {
          for (let i = 0; i < 6; i += 1) d.accents.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
        }
        return;
      }

      // Stealth visibility rule: Q/W cloak at 1500ms (0.42 friendly alpha, 0.0 enemy POV); E stays 100% visible
      let stealthAlpha = 1.0;
      if (d.hideSec > 0 && t >= d.hideSec) {
        const cloakU = smoothstep(d.hideSec, d.hideSec + 0.35, t);
        stealthAlpha = d.enemyView ? (1.0 - cloakU) : lerp(1.0, 0.42, cloakU);
      }
      const lifeFade = 1.0 - beats.aftermath;
      const alpha = clamp01(stealthAlpha * lifeFade);
      const snap = easeOutBack(remap(t, d.armSec, d.armSec + 0.14));
      const pulse = 0.88 + 0.12 * Math.sin(t * 3.4);

      if (d.body) {
        d.body.setVisible(alpha > 0.01);
        if (alpha > 0.01) {
          if (d.pinKind === 'suggest') {
            const hoverY = 0.35 + Math.sin(t * 2.8) * 0.05;
            const s = 0.42 * snap;
            d.body
              .setPos(d.wx, hoverY, d.wz)
              .setRot(0, t * 0.65, 0)
              .setScale(s, s * 1.12, s)
              .setOpacity(alpha * 0.86)
              .setDissolve(beats.aftermath)
              .setHdr(1.35 + beats.climax * 0.8)
              .setTime(t);
          } else if (d.pinKind === 'block') {
            const s = 0.54 * snap;
            d.body
              .setPos(d.wx, 0.02, d.wz)
              .setRot(0, PI * 0.125, 0)
              .setScale(s, 0.13 * snap, s)
              .setOpacity(alpha * 0.94)
              .setDissolve(beats.aftermath)
              .setHdr(1.15 + beats.climax * 1.1)
              .setTime(t);
          } else {
            // Q: Inverted crimson pushpin needle standing upright in the floor
            const bob = Math.sin(t * 3.2) * 0.03;
            d.body
              .setPos(d.wx, 0.28 + bob, d.wz)
              .setRot(PI, t * 1.1, 0)
              .setScale(0.24 * snap, 0.52 * snap, 0.24 * snap)
              .setOpacity(alpha * 0.92)
              .setDissolve(beats.aftermath)
              .setHdr(1.25 + beats.climax * 1.1)
              .setTime(t);
          }
        }
      }

      if (d.accents) {
        if (alpha <= 0.01) {
          for (let i = 0; i < 6; i += 1) d.accents.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
          return;
        }
        const aHdr = (0.95 + beats.climax * 0.85) * alpha;
        if (d.pinKind === 'suggest') {
          // E: Green '+' diff pad on floor (0,1) + warm tungsten filament inside hovering cupola (2) + 3 floating perimeter pips
          d.accents.setInstance(0, d.wx, 0.045, d.wz, 0, 0, 0, 0.56 * snap, 0.03, 0.12 * snap, PAL_E.hexMid, 1.1 * alpha);
          d.accents.setInstance(1, d.wx, 0.045, d.wz, 0, 0, 0, 0.12 * snap, 0.03, 0.56 * snap, PAL_E.hexMid, 1.1 * alpha);
          const filY = 0.50 + Math.sin(t * 2.8) * 0.05;
          d.accents.setInstance(2, d.wx, filY, d.wz, 0, t * 2.2, 0, 0.10 * pulse, 0.16 * pulse, 0.10 * pulse, PAL_E.hexCore, 2.0 * alpha);
          for (let i = 0; i < 3; i += 1) {
            const ang = (i / 3) * TAU + t * 0.55;
            d.accents.setInstance(
              3 + i,
              d.wx + Math.cos(ang) * d.rW * 0.94,
              0.05,
              d.wz + Math.sin(ang) * d.rW * 0.94,
              0,
              -ang,
              0,
              0.06,
              0.03,
              0.24,
              PAL_E.hexMid,
              0.95 * alpha,
            );
          }
        } else if (d.pinKind === 'block') {
          // W: White-pink horizontal STOP stripe (0) + 4 orthogonal corner stanchion stubs on exact r = 100px (1..4) + center cap (5)
          d.accents.setInstance(0, d.wx, 0.24 * snap, d.wz, 0, 0, 0, 0.34 * snap, 0.04, 0.09 * snap, PAL_W.hexCore, 1.65 * alpha);
          d.accents.setInstance(5, d.wx, 0.08, d.wz, 0, PI * 0.25, 0, 0.44 * snap, 0.08, 0.44 * snap, PAL_W.hexDark, 0.7 * alpha);
          for (let i = 0; i < 4; i += 1) {
            const ang = i * HALF_PI + PI * 0.25;
            d.accents.setInstance(
              1 + i,
              d.wx + Math.cos(ang) * d.rW * 0.92,
              0.08,
              d.wz + Math.sin(ang) * d.rW * 0.92,
              0,
              -ang,
              0,
              0.07,
              0.14 * snap,
              0.07,
              PAL_W.hexMid,
              aHdr,
            );
          }
        } else {
          // Q: Flat pushpin head cap (0) + pin ring (1) + 4 dotted floor seam dashes on exact r = 90px (2..5)
          const bob = Math.sin(t * 3.2) * 0.03;
          d.accents.setInstance(0, d.wx, 0.52 + bob, d.wz, 0, t * 1.1, 0, 0.26 * snap, 0.06, 0.26 * snap, PAL_Q.hexCore, 1.45 * alpha);
          d.accents.setInstance(1, d.wx, 0.22 + bob, d.wz, 0, t * 1.1, 0, 0.08, 0.38 * snap, 0.08, PAL_Q.hexMid, 1.1 * alpha);
          for (let i = 0; i < 4; i += 1) {
            const ang = (i / 4) * TAU + t * 0.4;
            d.accents.setInstance(
              2 + i,
              d.wx + Math.cos(ang) * d.rW * 0.96,
              0.045,
              d.wz + Math.sin(ang) * d.rW * 0.96,
              0,
              -ang,
              0,
              0.055,
              0.025,
              0.24,
              PAL_Q.hexMid,
              aHdr,
            );
          }
        }
      }
    },
  });

  trackPin(k, sid, oid, pinKind, slot, txSim, tySim, rSim || defaultRadiusForPin(pinKind), lifeSec, hideAfterMs, idleHandle);
}

// ---------------------------------------------------------------------------
// Q — Nit Pin Detonation: Spline Tendrils (6 Jagged Red Squiggly Underlines)
// Palette: #3B160E / #FF7755 / #FFF0CC (2.5x)
// ---------------------------------------------------------------------------
function detonateQ(k, m, xSim, ySim, rSim, fromResolve, delay = 0) {
  if (!k || !k.spawnEffect || !fin(xSim, ySim)) return;
  const wx = xSim * S;
  const wz = ySim * S;
  const rW = Math.max(0.5, (fin(rSim) && rSim > 0 ? rSim : 90) * S);
  const lite = !!k.lite;
  const compact = fromResolve || lite;
  const dly = delay > 0 ? delay : 0;
  const seed = hashSeed(xSim, ySim, fromResolve ? 307 : 301);

  if (!fromResolve) {
    // Apply Nit stack badge if target entity id is attached
    if (m && m.id) applyNitStack(k, m.sid || '', m.id, wx, wz);
    if (wasRecentlyResolvedAt(xSim, ySim)) return;
    untrackPin(m && m.oid, m && m.sid, xSim, ySim, true);
    _lastQBurstAt = nowSec();
    _lastQBurstX = xSim;
    _lastQBurstY = ySim;
  }

  k.spawnEffect({
    dur: 1.05 + dly,
    seed,
    buildupEnd: dly + 0.02,
    telegraphEnd: dly + 0.05,
    holdStart: dly,
    holdEnd: dly + 0.05, // 50ms pin compression snap
    climaxEnd: dly + 0.14,
    sustainEnd: dly + 0.48,
    hdrPeak: PAL_Q.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.rW = rW;
      d.delay = dly;
      d.fromResolve = fromResolve;
      d.climaxFired = false;
      d.seedBase = seed;

      // Ground dried-markup ink vortex seam (exact rW radius, DEPTH_FADE_GLSL + curl-flowmap erosion)
      if (!lite || !fromResolve) {
        d.floor = ctx.mesh('vortex', 'polarRing', {
          outer: PAL_Q.dark,
          mid: PAL_Q.mid,
          inner: PAL_Q.mid,
          hot: PAL_Q.core,
          swirlTwist: 2.2,
          spinSpeed: 2.4,
          radialSpeed: 0.85,
          flowStrength: 0.20,
          serration: 0.34,
          hdrBoost: 1.45,
          additive: false,
        });
      }

      // Waveform syntax-error burst sigil on climax
      if (!compact) {
        d.sigil = ctx.mesh('sigil', 'plane', {
          style: 3,
          spinDir: 2.0,
          primary: PAL_Q.mid,
          secondary: PAL_Q.dark,
          core: PAL_Q.core,
        });
      }

      // Tangled coil of jagged 3D red squiggly-underline spline ribbons (3 desktop / 2 resolve / 1 lite)
      const ribCount = lite ? 1 : (fromResolve ? 2 : 3);
      d.ribCount = ribCount;
      d.r0 = ribCount >= 1 ? ctx.mesh('ribbon', 'arcRibbonWide', {
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        scrollSpeed: 4.8,
        hdrBoost: PAL_Q.peak,
        additive: true,
      }) : null;
      d.r1 = ribCount >= 2 ? ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        scrollSpeed: -5.2,
        hdrBoost: PAL_Q.peak,
        additive: true,
      }) : null;
      d.r2 = ribCount >= 3 ? ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        scrollSpeed: 5.6,
        hdrBoost: 2.2,
        additive: true,
      }) : null;

      // Jagged sinusoidal squiggly-underline spline tendrils via dynamic lightning strips (3 single; 0 on resolve so R chain owns all lightning slots)
      const tendrilCount = fromResolve ? 0 : (lite ? 1 : 3);
      d.tendrilCount = tendrilCount;
      d.t0 = tendrilCount >= 1 ? ctx.lightning({
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        scrollSpeed: 5.0,
        hdrBoost: PAL_Q.peak,
        additive: true,
      }) : null;
      d.t1 = tendrilCount >= 2 ? ctx.lightning({
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        scrollSpeed: 5.4,
        hdrBoost: 2.3,
        additive: true,
      }) : null;
      d.t2 = tendrilCount >= 3 ? ctx.lightning({
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        scrollSpeed: 4.6,
        hdrBoost: 2.2,
        additive: true,
      }) : null;

      // 10 seeded rising syntax-warning sparks (Beat 5 aftermath)
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.22, z: wz },
        spreadRadius: rW * 0.55,
        count: lite ? 5 : 10,
        delay: dly + 0.055,
        life: 0.85,
        speedMin: 0.9,
        speedMax: 2.8,
        upMin: 1.5,
        upMax: 3.6,
        gravity: 2.6,
        drag: 2.0,
        scaleMin: 0.09,
        scaleMax: 0.19,
        colorA: PAL_Q.core,
        colorB: PAL_Q.mid,
        hdr: 2.3,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const lt = t - d.delay;
      if (lt < 0) {
        if (d.floor) d.floor.setVisible(false);
        if (d.sigil) d.sigil.setVisible(false);
        if (d.r0) d.r0.setVisible(false);
        if (d.r1) d.r1.setVisible(false);
        if (d.r2) d.r2.setVisible(false);
        if (d.t0) d.t0.setVisible(false);
        if (d.t1) d.t1.setVisible(false);
        if (d.t2) d.t2.setVisible(false);
        d.climaxFired = false;
        return;
      }
      if (lt < 0.05) d.climaxFired = false;
      if (!d.climaxFired && lt >= 0.05) {
        d.climaxFired = true;
        if (!d.fromResolve) {
          k.lightWorld(d.wx, 0.75, d.wz, PAL_Q.hexMid, 10, 0.30);
          k.shake(0.06);
        }
      }

      const postHold = lt >= 0.05;
      const erupt = easeOutExpo(remap(lt, 0.05, 0.22));
      const fade = 1.0 - beats.aftermath;
      const flattenY = lerp(1.0, 0.14, beats.aftermath);

      // Floor ink seam: pinches slightly during 50ms hold, snaps to exact rW radius on climax, dissolves into dark stain
      if (d.floor) {
        const fR = postHold ? d.rW * (0.45 + 0.55 * erupt) : d.rW * (0.55 - 0.18 * beats.holdDip);
        d.floor
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.04, d.wz)
          .setRot(0, lt * 1.4, 0)
          .setScale(fR, 1.0, fR)
          .setOpacity(clamp01((postHold ? 0.92 : 0.65) * fade))
          .setDissolve(beats.aftermath)
          .setHdr(1.1 + beats.climax * 1.4)
          .setTime(lt);
      }

      if (d.sigil) {
        const sR = d.rW * 2.0 * (0.7 + 0.35 * erupt);
        d.sigil
          .setVisible(postHold && fade > 0.01)
          .setPos(d.wx, 0.06, d.wz)
          .setRot(-HALF_PI, 0, -lt * 2.4)
          .setScale(sR, sR, 1)
          .setOpacity(clamp01((beats.climax * 1.15 + beats.sustain * 0.5) * fade))
          .setTime(lt);
      }

      // Tangled red squiggly-underline spline coils erupting across exact rW
      const prog = clamp01(remap(lt, 0.05, 0.26));
      const ribOp = clamp01((beats.climax * 1.1 + beats.sustain * 0.9) * fade);
      const ribHdr = 1.25 + beats.climax * 1.25;
      if (d.r0) {
        const sc = d.rW * (0.55 + 0.45 * erupt);
        d.r0
          .setVisible(postHold && ribOp > 0.01)
          .setPos(d.wx, (0.24 + Math.sin(lt * 14.0) * 0.06) * flattenY, d.wz)
          .setRot(0.32 * flattenY, lt * 3.6, -0.26 * flattenY)
          .setScale(sc, sc * 0.72 * flattenY, sc)
          .setProgress(prog)
          .setOpacity(ribOp)
          .setDissolve(beats.aftermath)
          .setHdr(ribHdr)
          .setTime(lt);
      }
      if (d.r1) {
        const sc = d.rW * (0.48 + 0.46 * erupt);
        d.r1
          .setVisible(postHold && ribOp > 0.01)
          .setPos(d.wx, (0.44 + Math.cos(lt * 16.0) * 0.07) * flattenY, d.wz)
          .setRot(-0.42 * flattenY, -lt * 4.2 + 1.4, 0.36 * flattenY)
          .setScale(sc, sc * 0.65 * flattenY, sc)
          .setProgress(prog)
          .setOpacity(ribOp * 0.92)
          .setDissolve(beats.aftermath)
          .setHdr(ribHdr)
          .setTime(lt);
      }
      if (d.r2) {
        const sc = d.rW * (0.38 + 0.52 * erupt);
        d.r2
          .setVisible(postHold && ribOp > 0.01)
          .setPos(d.wx, (0.16 + Math.sin(lt * 18.0 + 1.2) * 0.05) * flattenY, d.wz)
          .setRot(0.55 * flattenY, lt * 5.0 + 2.8, 0.44 * flattenY)
          .setScale(sc, sc * 0.55 * flattenY, sc)
          .setProgress(prog)
          .setOpacity(ribOp * 0.85)
          .setDissolve(beats.aftermath)
          .setHdr(ribHdr * 0.92)
          .setTime(lt);
      }

      // 3 jagged squiggly-underline tendrils arcing across rW (completing the 6-tendril coil)
      const qStep = isReducedMotion() ? 1 : Math.floor(lt * 20);
      const tOp = clamp01((beats.climax * 1.15 + beats.sustain * 0.85) * fade);
      for (let i = 0; i < d.tendrilCount; i += 1) {
        const ln = i === 0 ? d.t0 : i === 1 ? d.t1 : d.t2;
        if (!ln) continue;
        if (!postHold || tOp <= 0.01) {
          ln.setVisible(false);
          continue;
        }
        const a0 = i * (TAU / 3) + lt * 1.6;
        const a1 = a0 + PI * 0.88;
        const rad = d.rW * (0.35 + 0.65 * erupt);
        _v0.set(d.wx + Math.cos(a0) * rad * 0.25, 0.14 * flattenY, d.wz + Math.sin(a0) * rad * 0.25);
        _v1.set(d.wx + Math.cos(a1) * rad, (0.35 + (i % 2) * 0.28) * flattenY, d.wz + Math.sin(a1) * rad);
        _lOpts.seed = d.seedBase + i * 71 + qStep * 13;
        _lOpts.jitter = 0.24 * d.rW * flattenY;
        _lOpts.widthStart = 0.11;
        _lOpts.widthEnd = 0.035;
        _lOpts.archY = 0.36 * flattenY;
        ln.update(_v0, _v1, _lOpts);
        ln.setOpacity(tOp).setDissolve(beats.aftermath).setHdr(ribHdr).setTime(lt);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// W — Blocker Pin Detonation: Orthogonal Cage ("REQUEST CHANGES" Weapon-Lock)
// Palette: #380D14 / #D63031 / #FFD6D6 (2.6x)
// ---------------------------------------------------------------------------
function detonateW(k, m, xSim, ySim, rSim, fromResolve, delay = 0) {
  if (!k || !k.spawnEffect || !fin(xSim, ySim)) return;
  const wx = xSim * S;
  const wz = ySim * S;
  const rW = Math.max(0.55, (fin(rSim) && rSim > 0 ? rSim : 100) * S);
  const lite = !!k.lite;
  const dly = delay > 0 ? delay : 0;
  const seed = hashSeed(xSim, ySim, fromResolve ? 419 : 401);

  if (!fromResolve) {
    if (m && m.id) {
      spawnDisarmPadlock(k, m.id, wx, wz);
      applyNitStack(k, m.sid || '', m.id, wx, wz);
    }
    if (wasRecentlyResolvedAt(xSim, ySim)) return;
    untrackPin(m && m.oid, m && m.sid, xSim, ySim, true);
    _lastWBurstAt = nowSec();
    _lastWBurstX = xSim;
    _lastWBurstY = ySim;
  }

  k.spawnEffect({
    dur: 1.20 + dly,
    seed,
    buildupEnd: dly + 0.02,
    telegraphEnd: dly + 0.055,
    holdStart: dly,
    holdEnd: dly + 0.055, // 55ms blocker stamp pinch
    climaxEnd: dly + 0.145,
    sustainEnd: dly + 0.55,
    hdrPeak: PAL_W.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.rW = rW;
      d.delay = dly;
      d.fromResolve = fromResolve;
      d.climaxFired = false;

      // Primary Orthogonal Cage: 4 dark-crimson steel corner stanchions + red-border warning rails
      d.cageOuter = ctx.mesh('solid', 'cageFrame', {
        dark: PAL_W.dark,
        mid: PAL_W.mid,
        core: PAL_W.core,
        fresnelPower: 2.0,
        contactWidth: 0.6,
        hdrBoost: PAL_W.peak,
        additive: false,
      });

      // Secondary inner orthogonal cross-frame (desktop single trigger)
      if (!lite && !fromResolve) {
        d.cageInner = ctx.mesh('solid', 'cageFrame', {
          dark: PAL_W.dark,
          mid: PAL_W.mid,
          core: PAL_W.core,
          fresnelPower: 1.7,
          contactWidth: 0.5,
          hdrBoost: 2.2,
          additive: true,
        });
      }

      // Ground orthogonal cyber-90deg "REQUEST CHANGES" stamp plate
      if (!lite || !fromResolve) {
        d.sigil = ctx.mesh('sigil', 'plane', {
          style: 5,
          spinDir: 0.0,
          primary: PAL_W.mid,
          secondary: PAL_W.dark,
          core: PAL_W.core,
        });
      }

      // Rigid red-border horizontal warning bars + center STOP plaque (8 box instances, 0 extra draw calls)
      if (!fromResolve || !lite) {
        d.bars = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 8,
          life: 0.85,
          colorA: PAL_W.mid,
          colorB: PAL_W.core,
          hdr: 2.1,
        });
      }

      // Beat 5: 14 seeded beveled stop-sign debris shards tumbling into #380D14 soot
      d.shards = ctx.burstInstanced('debris', {
        origin: { x: wx, y: 0.58, z: wz },
        spreadRadius: rW * 0.65,
        count: lite ? 8 : 14,
        delay: dly + 0.50,
        life: 0.68,
        speedMin: 1.4,
        speedMax: 4.2,
        upMin: 1.2,
        upMax: 3.4,
        gravity: 11.5,
        drag: 1.5,
        scaleMin: 0.09,
        scaleMax: 0.19,
        colorA: PAL_W.mid,
        colorB: PAL_W.dark,
        hdr: 1.35,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const lt = t - d.delay;
      if (lt < 0) {
        if (d.cageOuter) d.cageOuter.setVisible(false);
        if (d.cageInner) d.cageInner.setVisible(false);
        if (d.sigil) d.sigil.setVisible(false);
        if (d.bars) {
          for (let i = 0; i < 8; i += 1) d.bars.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
        }
        d.climaxFired = false;
        return;
      }
      if (lt < 0.055) d.climaxFired = false;
      if (!d.climaxFired && lt >= 0.055) {
        d.climaxFired = true;
        if (!d.fromResolve) {
          clearImpactOpts();
          _vPost.set(d.wx, 0.55, d.wz);
          _impOpts.worldPos = _vPost;
          _impOpts.dur = 0.24;
          _impOpts.washA = PAL_W.mid;
          _impOpts.washB = PAL_W.core;
          _impOpts.shockwave = 0.15;
          _impOpts.shockDur = 0.22;
          _impOpts.flash = 0.18;
          _impOpts.colorWash = 0.14;
          k.impactPost(_impOpts);
          k.lightWorld(d.wx, 0.9, d.wz, PAL_W.hexMid, 12, 0.32);
          k.shake(0.10);
        }
      }

      const postHold = lt >= 0.055;
      const slamU = easeOutExpo(remap(lt, 0.055, 0.15));
      const fade = 1.0 - beats.aftermath;
      const span = d.rW * 1.62;
      const cageH = 1.42 * (d.rW > 1.2 ? 1.22 : 1.0);

      // Pinch inward during 55ms hold, then slam rigidly upright
      if (d.cageOuter) {
        const pinch = postHold ? 1.0 : lerp(1.0, 0.74, beats.holdDip);
        const hNow = postHold ? cageH * (0.12 + 0.88 * slamU) : 0.16;
        d.cageOuter
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.02, d.wz)
          .setRot(0, 0, 0)
          .setScale(span * pinch, hNow, span * pinch)
          .setOpacity(clamp01(fade * 0.96))
          .setDissolve(beats.aftermath)
          .setHdr(1.2 + beats.climax * 1.4)
          .setTime(lt);
      }

      if (d.cageInner) {
        const hNow = cageH * 0.72 * slamU;
        d.cageInner
          .setVisible(postHold && fade > 0.01)
          .setPos(d.wx, 0.12, d.wz)
          .setRot(0, PI * 0.25, 0)
          .setScale(span * 0.78, hNow, span * 0.78)
          .setOpacity(clamp01((beats.climax * 0.95 + beats.sustain * 0.55) * fade))
          .setDissolve(beats.aftermath)
          .setHdr(1.5 + beats.climax * 1.1)
          .setTime(lt);
      }

      if (d.sigil) {
        const sR = d.rW * 2.05 * (postHold ? 1.0 : lerp(1.0, 0.78, beats.holdDip));
        d.sigil
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.055, d.wz)
          .setRot(-HALF_PI, 0, PI * 0.125)
          .setScale(sR, sR, 1)
          .setOpacity(clamp01((postHold ? (beats.climax * 1.2 + beats.sustain * 0.7) : 0.85) * fade))
          .setTime(lt);
      }

      if (d.bars) {
        const bFade = clamp01(1.0 - remap(lt, 0.52, 0.82));
        if (!postHold || bFade <= 0.01) {
          for (let i = 0; i < 8; i += 1) d.bars.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
        } else {
          const half = span * 0.5;
          const barHdr = (1.35 + beats.climax * 1.25) * bFade;
          const midY = cageH * 0.52 * slamU;
          // 4 horizontal "REQUEST CHANGES" red-border mid-rails
          d.bars.setInstance(0, d.wx, midY, d.wz - half, 0, 0, 0, span * 0.96, 0.075, 0.075, PAL_W.hexMid, barHdr);
          d.bars.setInstance(1, d.wx, midY, d.wz + half, 0, 0, 0, span * 0.96, 0.075, 0.075, PAL_W.hexMid, barHdr);
          d.bars.setInstance(2, d.wx - half, midY, d.wz, 0, 0, 0, 0.075, 0.075, span * 0.96, PAL_W.hexMid, barHdr);
          d.bars.setInstance(3, d.wx + half, midY, d.wz, 0, 0, 0, 0.075, 0.075, span * 0.96, PAL_W.hexMid, barHdr);
          // 4 glowing hot-core corner lock clamps on the upper frame
          const topY = cageH * 0.92 * slamU;
          d.bars.setInstance(4, d.wx - half, topY, d.wz - half, 0, 0, 0, 0.16, 0.16, 0.16, PAL_W.hexCore, 2.3 * bFade);
          d.bars.setInstance(5, d.wx + half, topY, d.wz - half, 0, 0, 0, 0.16, 0.16, 0.16, PAL_W.hexCore, 2.3 * bFade);
          d.bars.setInstance(6, d.wx - half, topY, d.wz + half, 0, 0, 0, 0.16, 0.16, 0.16, PAL_W.hexCore, 2.3 * bFade);
          d.bars.setInstance(7, d.wx + half, topY, d.wz + half, 0, 0, 0, 0.16, 0.16, 0.16, PAL_W.hexCore, 2.3 * bFade);
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// E — Suggestion Pin Detonation: Curved Refractive Dome/Wall (Lightbulb Heal Dome)
// Palette: #113022 / #55EFC4 / #FFFFE0 (2.4x)
// ---------------------------------------------------------------------------
function detonateE(k, m, xSim, ySim, rSim, fromResolve, delay = 0) {
  if (!k || !k.spawnEffect || !fin(xSim, ySim)) return;
  const wx = xSim * S;
  const wz = ySim * S;
  const rW = Math.max(0.55, (fin(rSim) && rSim > 0 ? rSim : 100) * S);
  const lite = !!k.lite;
  const dly = delay > 0 ? delay : 0;
  const seed = hashSeed(xSim, ySim, fromResolve ? 541 : 523);

  // Attach crisp 1800ms mint-gold +25% MS slipstream ribbon to healed ally
  const allyId = (m && (m.id || m.tid)) || '';
  if (allyId) {
    spawnAllyMsWake(k, allyId, wx, wz);
    k.pulseRim(allyId, PAL_E.hexMid, 1.1, 0.35);
  }

  if (!fromResolve) {
    if (wasRecentlyResolvedAt(xSim, ySim)) return;
    untrackPin(m && m.oid, m && m.sid, xSim, ySim, true);
    _lastEBurstAt = nowSec();
    _lastEBurstX = xSim;
    _lastEBurstY = ySim;
  }

  k.spawnEffect({
    dur: 1.10 + dly,
    seed,
    buildupEnd: dly + 0.02,
    telegraphEnd: dly + 0.045,
    holdStart: dly,
    holdEnd: dly + 0.045, // 45ms filament warm-up pinch
    climaxEnd: dly + 0.14,
    sustainEnd: dly + 0.52,
    hdrPeak: PAL_E.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.rW = rW;
      d.delay = dly;
      d.fromResolve = fromResolve;
      d.climaxFired = false;

      // Primary uplifting translucent emerald-gold Fresnel heal dome (DEPTH_FADE_GLSL floor seam)
      d.dome = ctx.mesh('dome', 'energyDome', {
        dark: PAL_E.dark,
        mid: PAL_E.mid,
        core: PAL_E.core,
        fresnelPower: 2.2,
        contactWidth: 0.65,
        hdrBoost: PAL_E.peak,
        additive: false,
      });

      // Secondary inner warm filament cupola shell (desktop single trigger)
      if (!lite && !fromResolve) {
        d.innerDome = ctx.mesh('dome', 'domeHalf', {
          dark: PAL_E.dark,
          mid: PAL_E.mid,
          core: PAL_E.core,
          fresnelPower: 1.7,
          contactWidth: 0.50,
          hdrBoost: 2.1,
          additive: true,
        });
      }

      // Ground green diff-suggestion pad dissolving via curl-flowmap erosion
      if (!lite || !fromResolve) {
        d.pad = ctx.mesh('vortex', 'polarRing', {
          outer: PAL_E.dark,
          mid: PAL_E.mid,
          inner: PAL_E.mid,
          hot: PAL_E.core,
          swirlTwist: 1.2,
          spinSpeed: 1.1,
          radialSpeed: 0.65,
          flowStrength: 0.16,
          serration: 0.12,
          hdrBoost: 1.45,
          additive: false,
        });
      }

      // 4 rising 3D '+' diff glyphs (8 box instances, 2 perpendicular bars per '+')
      if (!fromResolve || !lite) {
        d.pluses = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 8,
          life: 1.05,
          colorA: PAL_E.mid,
          colorB: PAL_E.core,
          hdr: 2.0,
        });
      }

      // Beat 5: 12 seeded rising warm filament motes
      d.motes = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.35, z: wz },
        spreadRadius: rW * 0.65,
        count: lite ? 7 : 12,
        delay: dly + 0.05,
        life: 0.96,
        speedMin: 0.35,
        speedMax: 1.4,
        upMin: 1.3,
        upMax: 3.1,
        gravity: -1.4,
        drag: 1.6,
        scaleMin: 0.09,
        scaleMax: 0.20,
        colorA: PAL_E.core,
        colorB: PAL_E.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const lt = t - d.delay;
      if (lt < 0) {
        if (d.dome) d.dome.setVisible(false);
        if (d.innerDome) d.innerDome.setVisible(false);
        if (d.pad) d.pad.setVisible(false);
        if (d.pluses) {
          for (let i = 0; i < 8; i += 1) d.pluses.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
        }
        d.climaxFired = false;
        return;
      }
      if (lt < 0.045) d.climaxFired = false;
      if (!d.climaxFired && lt >= 0.045) {
        d.climaxFired = true;
        if (!d.fromResolve) {
          k.lightWorld(d.wx, 0.85, d.wz, PAL_E.hexMid, 10, 0.32);
        }
      }

      const postHold = lt >= 0.045;
      const expand = easeOutExpo(remap(lt, 0.045, 0.24));
      const fade = 1.0 - beats.aftermath;

      // Dome pinches warm during 45ms filament warm-up, then blooms to exact rW radius
      if (d.dome) {
        const dR = postHold ? d.rW * (0.28 + 0.72 * expand) : 0.34 * lerp(1.0, 0.65, beats.holdDip);
        const dH = postHold ? dR * 0.92 : 0.38;
        d.dome
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.02, d.wz)
          .setRot(0, lt * 0.85, 0)
          .setScale(dR, dH, dR)
          .setOpacity(clamp01((postHold ? 0.88 : 0.72) * fade))
          .setDissolve(beats.aftermath)
          .setHdr(1.25 + beats.climax * 1.15)
          .setTime(lt);
      }

      if (d.innerDome) {
        const iR = d.rW * (0.20 + 0.56 * expand);
        d.innerDome
          .setVisible(postHold && fade > 0.01)
          .setPos(d.wx, 0.04, d.wz)
          .setRot(0, -lt * 1.4, 0)
          .setScale(iR, iR * 1.25, iR)
          .setOpacity(clamp01((beats.climax * 0.95 + beats.sustain * 0.45) * fade))
          .setDissolve(beats.aftermath)
          .setHdr(1.5 + beats.climax * 0.9)
          .setTime(lt);
      }

      if (d.pad) {
        const pR = d.rW * (0.60 + 0.40 * expand);
        d.pad
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.04, d.wz)
          .setRot(0, lt * 0.7, 0)
          .setScale(pR, 1.0, pR)
          .setOpacity(clamp01(fade * 0.86))
          .setDissolve(beats.aftermath)
          .setHdr(1.15 + beats.climax * 0.95)
          .setTime(lt);
      }

      // 4 rising green '+' diff glyphs spiraling gently inside the dome
      if (d.pluses) {
        const pFade = clamp01(1.0 - remap(lt, 0.55, 1.02));
        if (!postHold || pFade <= 0.01) {
          for (let i = 0; i < 8; i += 1) d.pluses.setInstance(i, d.wx, -10, d.wz, 0, 0, 0, 0, 0, 0);
        } else {
          const riseU = clamp01((lt - 0.045) / 0.95);
          for (let i = 0; i < 4; i += 1) {
            const ang = i * HALF_PI + riseU * 1.3 + 0.4;
            const rad = d.rW * (0.38 + (i % 2) * 0.24);
            const gx = d.wx + Math.cos(ang) * rad;
            const gy = 0.24 + riseU * (1.25 + (i % 2) * 0.35);
            const gz = d.wz + Math.sin(ang) * rad;
            const s = (0.16 + 0.05 * beats.climax) * pFade;
            const col = i % 2 === 0 ? PAL_E.hexCore : PAL_E.hexMid;
            const hdr = (i % 2 === 0 ? 2.1 : 1.55) * pFade;
            d.pluses.setInstance(i * 2, gx, gy, gz, 0, -ang, 0, s, s * 0.28, s * 0.28, col, hdr);
            d.pluses.setInstance(i * 2 + 1, gx, gy, gz, 0, -ang, 0, s * 0.28, s, s * 0.28, col, hdr);
          }
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// R — Merge When Resolved: Shared Cast Flourish, Sequential Electric Chain
// (`1 -> 2 -> 3 -> 4 -> 5`, 72 px Shock Corridor), & Staggered 1.5x Pin Booms
// Palette: #3D0F16 / #E17055 / #FFFFFF (3.1x) + #55EFC4 / #FFE8A0 Checkmarks
// ---------------------------------------------------------------------------
function triggerResolveBatchHeader(k, sid, focusWx, focusWz, pinCount) {
  const now = nowSec();
  if (now - _lastRCueAt <= 0.25) return;
  _lastRCueAt = now;

  // Beat 1: Sweeping "Approve & Merge" cast recoil + intense Fresnel rim pulse
  let tipX = focusWx;
  let tipZ = focusWz;
  let headX = focusWx;
  let headY = 1.45;
  let headZ = focusWz;
  let handLX = focusWx;
  let handLY = 0.80;
  let handLZ = focusWz;

  if (sid) {
    k.recoil(sid, 'r', 0.95);
    k.pulseRim(sid, PAL_R.hexMid, 1.8, 0.48);
    k.socketPos(sid, 'weapon_tip', _v0);
    tipX = _v0.x; tipZ = _v0.z;
    k.socketPos(sid, 'head', _v1);
    headX = _v1.x; headY = _v1.y; headZ = _v1.z;
    k.socketPos(sid, 'hand_l', _v2);
    handLX = _v2.x; handLY = _v2.y; handLZ = _v2.z;
  }

  k.bloomPulse(0.55, 0.26);
  k.shake(0.16);

  clearImpactOpts();
  _vPost.set(focusWx, 0.55, focusWz);
  _impOpts.worldPos = _vPost;
  _impOpts.dur = 0.34;
  _impOpts.washA = PAL_R.mid;
  _impOpts.washB = PAL_R.core;
  _impOpts.shockwave = 0.28;
  _impOpts.shockDur = 0.30;
  _impOpts.flash = 0.32;
  _impOpts.colorWash = 0.24;
  _impOpts.chroma = 0.018;
  _impOpts.impactFrame = 0.78;
  _impOpts.impactDur = 0.055;
  _impOpts.impactMode = 4;
  k.impactPost(_impOpts);

  const lite = !!k.lite;
  const spreadR = Math.max(1.2, Math.min(4.0, (pinCount || 2) * 0.8));
  const seed = hashSeed(focusWx * 100, focusWz * 100, 919);

  k.spawnEffect({
    dur: 1.48,
    seed,
    buildupEnd: 0.05,
    telegraphEnd: 0.095,
    holdStart: 0.04,
    holdEnd: 0.095,
    climaxEnd: 0.19,
    sustainEnd: 0.72,
    hdrPeak: PAL_R.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.tipX = tipX; d.tipZ = tipZ;
      d.headX = headX; d.headY = headY; d.headZ = headZ;
      d.handLX = handLX; d.handLY = handLY; d.handLZ = handLZ;

      d.castSigil = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 2.2,
        primary: PAL_R.mid,
        secondary: PAL_R.checkA,
        core: PAL_R.core,
      });

      // Monocle glint + pull-request checklist flourish at hand_l
      d.casterGlints = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: 2,
        life: 0.28,
        colorA: PAL_R.core,
        colorB: PAL_R.checkA,
        hdr: PAL_R.peak,
      });

      // Beat 5: 24 seeded emerald-gold checkmark embers drifting upward
      d.checkEmbers = ctx.burstInstanced('shard', {
        origin: { x: focusWx, y: 0.35, z: focusWz },
        spreadRadius: spreadR,
        count: lite ? 10 : 24,
        delay: 0.20,
        life: 1.24,
        speedMin: 0.55,
        speedMax: 2.1,
        upMin: 1.3,
        upMax: 3.1,
        gravity: -0.95,
        drag: 1.4,
        scaleMin: 0.08,
        scaleMax: 0.17,
        colorA: PAL_R.checkA,
        colorB: PAL_R.checkB,
        hdr: 1.95,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.castSigil) {
        const cFade = 1.0 - smoothstep(0.28, 0.65, t);
        const cS = 0.85 + easeOutExpo(remap(t, 0.0, 0.14)) * 0.95;
        d.castSigil
          .setVisible(cFade > 0.01)
          .setPos(d.tipX, 0.06, d.tipZ)
          .setRot(-HALF_PI, 0, t * 3.8)
          .setScale(cS, cS, 1)
          .setOpacity(clamp01(cFade * (0.75 + beats.climax * 0.45)))
          .setTime(t);
      }
      if (d.casterGlints) {
        const env = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.09, 0.24, t));
        if (env <= 0.01) {
          d.casterGlints.setInstance(0, d.tipX, -10, d.tipZ, 0, 0, 0, 0, 0, 0);
          d.casterGlints.setInstance(1, d.tipX, -10, d.tipZ, 0, 0, 0, 0, 0, 0);
        } else {
          d.casterGlints.setInstance(0, d.headX, d.headY, d.headZ, 0, 0, 0, 0.55 * env, 0.55 * env, 0.55 * env, PAL_R.hexCore, 2.8);
          d.casterGlints.setInstance(1, d.handLX, d.handLY, d.handLZ, 0, 0, 0, 0.48 * env, 0.48 * env, 0.48 * env, PAL_R.hexCheck, 2.2);
        }
      }
    },
  });
}

function spawnResolveChainArc(k, m) {
  if (!k || !k.spawnEffect || !m || !fin(m.x0, m.y0, m.x1, m.y1)) return;
  const x0W = m.x0 * S;
  const z0W = m.y0 * S;
  const x1W = m.x1 * S;
  const z1W = m.y1 * S;
  const dxW = x1W - x0W;
  const dzW = z1W - z0W;
  const segLen = Math.hypot(dxW, dzW);
  if (segLen < 0.04) return;

  const mx = (x0W + x1W) * 0.5;
  const mz = (z0W + z1W) * 0.5;
  const corridorW = Math.max(0.28, (fin(m.w) && m.w > 0 ? m.w : 72) * S); // authoritative 72 px = 0.72 u
  const idx = fin(m.idx) ? Math.max(0, m.idx | 0) : 0;
  const total = fin(m.total) ? Math.max(1, m.total | 0) : 1;
  const delay = idx * CHAIN_STEP_SEC;
  const lite = !!k.lite;
  const planeRotZ = -Math.atan2(dzW, dxW);
  const beamYaw = Math.atan2(dxW, dzW);
  const seed = hashSeed(m.x0 + m.x1 * 3, m.y0 + m.y1 * 5, 853 + idx * 41);

  triggerResolveBatchHeader(k, m.sid || '', mx, mz, total + 1);

  // Per-segment life: staggered arrival -> crisp 35ms snap -> sustained 24fps crackle -> sizzling erosion aftermath
  const activeDur = 0.92;
  const totalDur = delay + activeDur;

  k.spawnEffect({
    dur: totalDur,
    seed,
    buildupEnd: delay + 0.02,
    telegraphEnd: delay + 0.035,
    holdStart: delay,
    holdEnd: delay + 0.035,
    climaxEnd: delay + 0.14,
    sustainEnd: delay + 0.52,
    hdrPeak: PAL_R.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.x0W = x0W; d.z0W = z0W;
      d.x1W = x1W; d.z1W = z1W;
      d.mx = mx; d.mz = mz;
      d.segLen = segLen;
      d.corridorW = corridorW;
      d.planeRotZ = planeRotZ;
      d.beamYaw = beamYaw;
      d.idx = idx;
      d.delay = delay;
      d.seedBase = seed;
      d.snapFired = false;

      // 1) Primary high-voltage 24fps fractal lightning bolt (strictly P[i] -> P[i+1])
      d.arcMain = ctx.lightning({
        dark: PAL_R.dark,
        mid: PAL_R.mid,
        core: PAL_R.core,
        scrollSpeed: 7.5,
        hdrBoost: PAL_R.peak,
        additive: true,
      });

      // 2) Secondary twin offset review-spark crackle strand (#FFE8A0 / #55EFC4, desktop)
      if (!lite) {
        d.arcTwin = ctx.lightning({
          dark: PAL_E.dark,
          mid: PAL_R.checkA,
          core: PAL_R.checkB,
          scrollSpeed: -6.8,
          hdrBoost: 2.35,
          additive: true,
        });
      }

      // 3) Ground electric shock corridor matching authoritative 72px (0.72u) wire damage zone
      d.corridor = ctx.mesh('ribbon', 'plane', {
        dark: PAL_R.dark,
        mid: PAL_R.mid,
        core: PAL_R.core,
        scrollSpeed: 7.5,
        hdrBoost: 2.25,
        additive: true,
      });

      // 4) Thin volumetric depth-softened core rail along the wire (DEPTH_FADE_GLSL contact rim, desktop)
      if (!lite) {
        d.coreBeam = ctx.mesh('beam', 'beam', {
          dark: PAL_R.dark,
          mid: PAL_R.mid,
          core: PAL_R.core,
          scrollSpeed: 8.0,
          contactWidth: 0.45,
          hdrBoost: 2.6,
          additive: true,
        });
      }

      // 5) Mid-segment electric spark burst when the bolt snaps across
      d.midSparks = ctx.burstInstanced('glint', {
        origin: { x: mx, y: 0.36, z: mz },
        spreadRadius: Math.min(0.65, segLen * 0.22),
        count: lite ? 5 : 10,
        delay: delay + 0.025,
        life: 0.56,
        speedMin: 1.4,
        speedMax: 4.2,
        upMin: 1.2,
        upMax: 3.4,
        gravity: 4.5,
        drag: 2.0,
        scaleMin: 0.09,
        scaleMax: 0.21,
        colorA: PAL_R.core,
        colorB: PAL_R.checkB,
        hdr: 2.7,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const lt = t - d.delay;
      if (lt < 0) {
        if (d.arcMain) d.arcMain.setVisible(false);
        if (d.arcTwin) d.arcTwin.setVisible(false);
        if (d.corridor) d.corridor.setVisible(false);
        if (d.coreBeam) d.coreBeam.setVisible(false);
        d.snapFired = false;
        return;
      }

      // One-shot midpoint PointLight flash when the electric arc snaps (respects 3-light desktop / 1-light mobile budget)
      if (lt < 0.025) d.snapFired = false;
      if (!d.snapFired && lt >= 0.025) {
        d.snapFired = true;
        if ((!lite && d.idx < 3) || (lite && d.idx === 0)) {
          k.lightWorld(d.mx, 0.85, d.mz, PAL_R.hexMid, 14, 0.24);
        }
      }

      const redMot = isReducedMotion();
      const q24 = redMot ? 1 : Math.floor(lt * 24);
      const snapProg = easeOutCubic(remap(lt, 0.0, 0.035));
      const fade = 1.0 - beats.aftermath;
      const arcHdr = 1.65 + beats.climax * 1.45; // peaks 3.1x HDR on climax

      _v0.set(d.x0W, 0.42, d.z0W);
      _v1.set(d.x1W, 0.42, d.z1W);
      _v2.lerpVectors(_v0, _v1, snapProg);

      // 1) Primary jagged 24fps fractal lightning bolt
      if (d.arcMain) {
        if (fade <= 0.01) {
          d.arcMain.setVisible(false);
        } else {
          _lOpts.seed = d.seedBase + q24 * 47;
          _lOpts.jitter = redMot ? 0.09 : (0.34 + beats.climax * 0.14);
          _lOpts.widthStart = 0.19;
          _lOpts.widthEnd = 0.12;
          _lOpts.archY = 0.22;
          d.arcMain.update(_v0, _v2, _lOpts);
          d.arcMain
            .setOpacity(clamp01(fade * (0.94 + beats.climax * 0.06)))
            .setDissolve(beats.aftermath)
            .setHdr(arcHdr)
            .setTime(lt);
        }
      }

      // 2) Secondary twin offset review-spark crackle strand
      if (d.arcTwin) {
        const twinFade = 1.0 - smoothstep(0.40, 0.78, lt);
        if (twinFade <= 0.01) {
          d.arcTwin.setVisible(false);
        } else {
          _v3.set(d.x0W, 0.48, d.z0W);
          _v2.set(lerp(d.x0W, d.x1W, snapProg), 0.48, lerp(d.z0W, d.z1W, snapProg));
          _lOpts.seed = d.seedBase + 193 + q24 * 61;
          _lOpts.jitter = redMot ? 0.12 : 0.44;
          _lOpts.widthStart = 0.09;
          _lOpts.widthEnd = 0.045;
          _lOpts.archY = 0.38;
          d.arcTwin.update(_v3, _v2, _lOpts);
          d.arcTwin
            .setOpacity(clamp01(twinFade * 0.85))
            .setDissolve(clamp01(1.0 - twinFade))
            .setHdr(1.55 + beats.climax * 0.80)
            .setTime(lt);
        }
      }

      // 3) Ground electric shock corridor (true 72px = 0.72u width, sizzling alpha-erosion cooling aftermath)
      if (d.corridor) {
        const cOp = clamp01((beats.climax * 1.05 + beats.sustain * 0.78) * fade);
        const wPulse = d.corridorW * (0.92 + 0.14 * beats.climax);
        d.corridor
          .setVisible(cOp > 0.01)
          .setPos(d.mx, 0.055, d.mz)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(d.segLen * snapProg, wPulse, 1)
          .setProgress(snapProg)
          .setOpacity(cOp)
          .setDissolve(beats.aftermath)
          .setHdr(1.25 + beats.climax * 1.15)
          .setTime(lt);
      }

      // 4) Depth-softened volumetric electric core rail
      if (d.coreBeam) {
        const bFade = 1.0 - smoothstep(0.28, 0.68, lt);
        const bOp = clamp01((beats.climax * 1.15 + beats.sustain * 0.55) * bFade);
        const bRad = (0.36 + beats.climax * 0.28) * (0.4 + 0.6 * bFade);
        d.coreBeam
          .setVisible(bOp > 0.01)
          .setPos(d.x0W, 0.24, d.z0W)
          .setRot(0, d.beamYaw, 0)
          .setScale(bRad, bRad, d.segLen * snapProg)
          .setProgress(snapProg)
          .setOpacity(bOp)
          .setDissolve(clamp01(1.0 - bFade))
          .setHdr(1.75 + beats.climax * 1.35)
          .setTime(lt);
      }
    },
  });
}

function handleResolvePinBoom(k, m) {
  if (!k || !k.spawnEffect || !m) return true;
  const sid = m.sid || '';
  const removed = untrackPin(m.oid, sid, m.x, m.y, true);
  const p = k.at(m);
  const px = fin(m.x) ? m.x : (removed ? removed.x : p.x);
  const py = fin(m.y) ? m.y : (removed ? removed.y : p.y);
  if (!fin(px, py)) return true;

  const pinKind = (m.pin === 'block' || m.pin === 'suggest' || m.pin === 'nit')
    ? m.pin
    : (removed ? removed.pin : ((m.r || 135) <= 142 ? 'nit' : 'block'));
  const rSim = fin(m.r) && m.r > 0 ? m.r : Math.round(defaultRadiusForPin(pinKind) * 1.5);
  const idx = fin(m.idx) ? Math.max(0, m.idx | 0) : 0;
  const total = fin(m.total) ? Math.max(1, m.total | 0) : 1;
  const delay = idx * CHAIN_STEP_SEC;

  // Dedupe OfflineSim same-tick _pinTrigger circle/heal at this exact pin
  markResolvePin(px, py);

  // Fire shared R cast flourish & optical climax once for the resolve batch
  triggerResolveBatchHeader(k, sid, px * S, py * S, total);

  // Expand authoritative 1.5x perimeter ring matching arriving electric surge
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: px,
      y: py,
      mode: 0,
      a: rSim * S,
      ext: rSim * S * 1.08,
      color: pinPalette(pinKind).hexMid,
      delay: Math.max(0.05, delay + 0.05),
    });
  }

  // Detonate pin with exact 1.5x radius and sequential stagger delay
  if (pinKind === 'block') detonateW(k, m, px, py, rSim, true, delay);
  else if (pinKind === 'suggest') detonateE(k, m, px, py, rSim, true, delay);
  else detonateQ(k, m, px, py, rSim, true, delay);

  // Detonate tracked Nit stacks on enemies inside this pin's 1.5x blast radius
  const now = nowSec();
  const wx = px * S;
  const wz = py * S;
  const rW = rSim * S;
  for (let n = 0; n < MAX_NITS; n += 1) {
    const rec = _nits[n];
    if (!rec.active || now >= rec.untilAt) continue;
    if (sid && rec.sid && rec.sid !== sid) continue;
    let vx = rec.wx;
    let vy = 0.95;
    let vz = rec.wz;
    const ve = rec.vid ? k.ent(rec.vid) : null;
    if (ve && !ve.dead) {
      k.socketPos(rec.vid, 'chest', _v3);
      vx = _v3.x; vy = _v3.y; vz = _v3.z;
    }
    if (Math.hypot(vx - wx, vz - wz) <= rW + 0.55) {
      spawnNitResolvedBurst(k, vx, vy, vz, rec.stacks);
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      rec.handle = null;
      rec.active = false;
      rec.stacks = 0;
    }
  }

  return true;
}

function collectChainPins(k, m, oxSim, oySim) {
  let count = 0;

  // 1) Explicit pins array supplied by caller / test harness (strict array placement order!)
  if (m && Array.isArray(m.pins)) {
    if (m.pins.length === 0) return 0; // explicit 0-pin denial test
    for (let i = 0; i < m.pins.length && count < MAX_CHAIN; i += 1) {
      const picked = m.pins[i];
      if (!picked || !fin(picked.x, picked.y)) continue;
      const pk = picked.pin === 'block' ? 'block' : picked.pin === 'suggest' ? 'suggest' : 'nit';
      _chainX[count] = picked.x;
      _chainY[count] = picked.y;
      _chainR[count] = Math.round((fin(picked.r) && picked.r > 0 ? picked.r : defaultRadiusForPin(pk)) * 1.5);
      _chainKind[count] = pk;
      _chainSlot[count] = slotForPin(pk);
      count += 1;
    }
    return count;
  }

  // 2) Live tracked pins owned by Lint strictly in FIFO placement order (p.seq ascending: 1 -> 2 -> 3 -> 4 -> 5)
  const now = nowSec();
  const sid = (m && m.sid) || '';
  let candCount = 0;
  for (let i = 0; i < MAX_PINS; i += 1) {
    const p = _pins[i];
    if (!p.active) continue;
    if (now - p.bornAt > p.life + 0.5) {
      if (p.handle && p.handle.isAlive()) p.handle.stop();
      p.handle = null;
      p.active = false;
      continue;
    }
    if (sid && p.sid && p.sid !== sid) continue;
    _candIdx[candCount] = i;
    _candUsed[candCount] = 0;
    candCount += 1;
  }

  if (candCount > 0) {
    while (count < MAX_CHAIN && count < candCount) {
      let bestC = -1;
      let bestSeq = Infinity;
      for (let c = 0; c < candCount; c += 1) {
        if (_candUsed[c]) continue;
        const p = _pins[_candIdx[c]];
        if (p.seq < bestSeq) { bestSeq = p.seq; bestC = c; }
      }
      if (bestC < 0) break;
      _candUsed[bestC] = 1;
      const p = _pins[_candIdx[bestC]];
      _chainX[count] = p.x;
      _chainY[count] = p.y;
      _chainR[count] = Math.round((p.r || defaultRadiusForPin(p.pin)) * 1.5);
      _chainKind[count] = p.pin;
      _chainSlot[count] = p.slot;
      count += 1;
      if (p.handle && p.handle.isAlive()) p.handle.stop();
      p.handle = null;
      p.active = false;
    }
    return count;
  }

  // 3) Explicit 0-pin denial contract (sim kit:pins === 0 or pinCount === 0)
  if (m && m.pinCount === 0) return 0;
  if (sid && typeof k.kitTags === 'function') {
    const tags = k.kitTags(sid);
    if (tags && tags.pins !== undefined && Number(tags.pins) === 0) {
      return 0;
    }
  }
  if (m && m.k === 'resolve' && !m.force && !fin(m.x, m.y)) return 0;

  // 4) Isolated single-skill sandbox fallback (deterministic 3-pin Q -> W -> E placement chain)
  const at = k.at(m);
  const cx = fin(at.x) ? at.x : oxSim + 240;
  const cy = fin(at.y) ? at.y : oySim;
  const spread = Math.max(120, Math.min(260, (fin(m && m.r) ? m.r : 180)));
  _chainX[0] = cx - spread * 0.65; _chainY[0] = cy - spread * 0.45; _chainR[0] = 135; _chainKind[0] = 'nit'; _chainSlot[0] = 'q';
  _chainX[1] = cx + spread * 0.15; _chainY[1] = cy + spread * 0.55; _chainR[1] = 150; _chainKind[1] = 'block'; _chainSlot[1] = 'w';
  _chainX[2] = cx + spread * 0.72; _chainY[2] = cy - spread * 0.25; _chainR[2] = 150; _chainKind[2] = 'suggest'; _chainSlot[2] = 'e';
  return 3;
}

const _segMsg = {
  k: 'zap',
  sid: '',
  slot: 'r',
  style: 'resolveChain',
  x0: 0,
  y0: 0,
  x1: 0,
  y1: 0,
  w: 72,
  idx: 0,
  total: 1,
  color: PAL_R.hexMid,
};

function castResolveChain(k, m, fallbackX, fallbackY) {
  if (!k || !k.spawnEffect) return true;
  const sid = (m && m.sid) || '';
  const me = k.me(m);
  const oxSim = fin(me.x) ? me.x : (fin(fallbackX) ? fallbackX : 0);
  const oySim = fin(me.y) ? me.y : (fin(fallbackY) ? fallbackY : 0);

  const pinCount = collectChainPins(k, m, oxSim, oySim);
  // Cast denied when 0 live pins exist -> zero VFX
  if (pinCount <= 0) return true;

  let cenX = 0;
  let cenZ = 0;
  for (let i = 0; i < pinCount; i += 1) {
    cenX += _chainX[i] * S;
    cenZ += _chainY[i] * S;
  }
  cenX /= pinCount;
  cenZ /= pinCount;

  triggerResolveBatchHeader(k, sid, cenX, cenZ, pinCount);

  // 1) Staggered 1.5x pin detonations strictly in FIFO placement order (P1 -> P2 -> ... -> Pn)
  for (let i = 0; i < pinCount; i += 1) {
    const px = _chainX[i];
    const py = _chainY[i];
    const pr = _chainR[i];
    const pk = _chainKind[i];
    const delay = i * CHAIN_STEP_SEC;
    markResolvePin(px, py);
    if (k.telegraph && typeof k.telegraph.tele === 'function') {
      k.telegraph.tele({
        x: px,
        y: py,
        mode: 0,
        a: pr * S,
        ext: pr * S * 1.08,
        color: pinPalette(pk).hexMid,
        delay: Math.max(0.05, delay + 0.05),
      });
    }
    if (pk === 'block') detonateW(k, m, px, py, pr, true, delay);
    else if (pk === 'suggest') detonateE(k, m, px, py, pr, true, delay);
    else detonateQ(k, m, px, py, pr, true, delay);
  }

  // 2) Sequential electric chain strictly linking consecutive pairs P[i] -> P[i+1] (never skipping!)
  const chainW = (m && fin(m.w) && m.w > 0) ? m.w : 72;
  if (pinCount >= 2) {
    _segMsg.sid = sid;
    _segMsg.w = chainW;
    _segMsg.total = pinCount - 1;
    for (let i = 0; i < pinCount - 1; i += 1) {
      _segMsg.x0 = _chainX[i];
      _segMsg.y0 = _chainY[i];
      _segMsg.x1 = _chainX[i + 1];
      _segMsg.y1 = _chainY[i + 1];
      _segMsg.idx = i;
      spawnResolveChainArc(k, _segMsg);
    }
  }

  // 3) Detonate tracked Nit stacks & explicit m.nitTargets
  const now = nowSec();
  for (let n = 0; n < MAX_NITS; n += 1) {
    const rec = _nits[n];
    if (!rec.active || now >= rec.untilAt) continue;
    if (sid && rec.sid && rec.sid !== sid) continue;
    let vx = rec.wx;
    let vy = 0.95;
    let vz = rec.wz;
    const ve = rec.vid ? k.ent(rec.vid) : null;
    if (ve && !ve.dead) {
      k.socketPos(rec.vid, 'chest', _v3);
      vx = _v3.x; vy = _v3.y; vz = _v3.z;
    }
    let inAny = false;
    for (let i = 0; i < pinCount; i += 1) {
      if (Math.hypot(vx - _chainX[i] * S, vz - _chainY[i] * S) <= _chainR[i] * S + 0.55) { inAny = true; break; }
    }
    if (inAny) {
      spawnNitResolvedBurst(k, vx, vy, vz, rec.stacks);
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      rec.handle = null;
      rec.active = false;
      rec.stacks = 0;
    }
  }
  if (m && Array.isArray(m.nitTargets)) {
    for (let nt = 0; nt < m.nitTargets.length; nt += 1) {
      const targ = m.nitTargets[nt];
      if (!targ || !fin(targ.x, targ.y)) continue;
      spawnNitResolvedBurst(k, targ.x * S, 0.95, targ.y * S, targ.stacks || 1);
    }
  }

  return true;
}

// ---------------------------------------------------------------------------
// Export Contract (`atk`, `q`, `w`, `e`, `r`)
// ---------------------------------------------------------------------------
export default {
  atk,

  q: {
    upgraded: true,
    topology: 'Spline Tendrils',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'obj') {
        spawnPinPlacement(k, m, 'nit', 'q', m.r || 90, 0.40, m.hiddenAfterMs !== undefined ? m.hiddenAfterMs : 1500);
        return true;
      }
      if (m.k === 'objEnd') {
        const removed = untrackPin(m.oid, m.sid, m.x, m.y, true);
        if (!m.boom && removed) spawnFifoEvictDissolve(k, removed.x, removed.y, 'nit');
        return true;
      }
      if (m.k === 'pinBoom') {
        const p = k.at(m);
        detonateQ(k, m, p.x, p.y, m.r || 90, false);
        return true;
      }
      if (m.k === 'hit') {
        const p = m.id ? k.pos(m.id) : k.at(m);
        if (p && fin(p.x, p.y)) {
          if (m.id) applyNitStack(k, m.sid || '', m.id, p.x * S, p.y * S);
          const now = nowSec();
          if (now - _lastQBurstAt > 0.12 || Math.hypot(p.x - _lastQBurstX, p.y - _lastQBurstY) > 90) {
            detonateQ(k, m, p.x, p.y, m.r || 90, false);
          }
        }
        return true;
      }
      // Preserve authoritative telegraph.js + q.land() for 'circle' messages
      return false;
    },
    land(k, m, x, y) {
      detonateQ(k, m, x, y, (m && m.r) || 90, false);
    },
  },

  w: {
    upgraded: true,
    topology: 'Orthogonal Cage',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'obj') {
        spawnPinPlacement(k, m, 'block', 'w', m.r || 100, 0.40, m.hiddenAfterMs !== undefined ? m.hiddenAfterMs : 1500);
        return true;
      }
      if (m.k === 'objEnd') {
        const removed = untrackPin(m.oid, m.sid, m.x, m.y, true);
        if (!m.boom && removed) spawnFifoEvictDissolve(k, removed.x, removed.y, 'block');
        return true;
      }
      if (m.k === 'pinBoom') {
        const p = k.at(m);
        detonateW(k, m, p.x, p.y, m.r || 100, false);
        return true;
      }
      if (m.k === 'hit') {
        const p = m.id ? k.pos(m.id) : k.at(m);
        if (p && fin(p.x, p.y)) {
          if (m.id) {
            spawnDisarmPadlock(k, m.id, p.x * S, p.y * S);
            applyNitStack(k, m.sid || '', m.id, p.x * S, p.y * S);
          }
          const now = nowSec();
          if (now - _lastWBurstAt > 0.12 || Math.hypot(p.x - _lastWBurstX, p.y - _lastWBurstY) > 100) {
            detonateW(k, m, p.x, p.y, m.r || 100, false);
          }
        }
        return true;
      }
      // Preserve authoritative telegraph.js + w.land() for 'circle' messages
      return false;
    },
    land(k, m, x, y) {
      detonateW(k, m, x, y, (m && m.r) || 100, false);
    },
  },

  e: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'obj') {
        spawnPinPlacement(k, m, 'suggest', 'e', m.r || 100, 0.20, 0);
        return true;
      }
      if (m.k === 'objEnd') {
        const removed = untrackPin(m.oid, m.sid, m.x, m.y, true);
        if (!m.boom && removed) spawnFifoEvictDissolve(k, removed.x, removed.y, 'suggest');
        return true;
      }
      if (m.k === 'pinBoom' || m.k === 'heal' || m.k === 'buff') {
        const p = k.at(m);
        const now = nowSec();
        if (m.k !== 'buff' || now - _lastEBurstAt > 0.12 || Math.hypot(p.x - _lastEBurstX, p.y - _lastEBurstY) > 100) {
          detonateE(k, m, p.x, p.y, m.r || 100, false);
        }
        return true;
      }
      // Preserve authoritative telegraph.js + e.land() for 'circle' messages
      return false;
    },
    land(k, m, x, y) {
      detonateE(k, m, x, y, (m && m.r) || 100, false);
    },
  },

  r: {
    upgraded: true,
    topology: 'Stepped Fractal Arcs',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'zap' && m.style === 'resolveChain') {
        spawnResolveChainArc(k, m);
        return true;
      }
      if (m.k === 'pinBoom') {
        return handleResolvePinBoom(k, m);
      }
      if (m.k === 'hit') {
        const p = m.id ? k.pos(m.id) : k.at(m);
        if (p && fin(p.x, p.y)) {
          if (m.id) {
            applyNitStack(k, m.sid || '', m.id, p.x * S, p.y * S);
            k.pulseRim(m.id, PAL_R.hexMid, 1.15, 0.20);
          }
        }
        return true;
      }
      if (m.k === 'circle' && fin(m.delay) && m.delay > 40) return false;
      const p = k.at(m);
      return castResolveChain(k, m, p.x, p.y);
    },
    land(k, m, x, y) {
      castResolveChain(k, m, x, y);
    },
  },
};

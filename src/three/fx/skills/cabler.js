/**
 * Three.js AAA 3D VFX Module — Cabler (`cabler`, "the Cable Technician").
 *
 * Implements locked 3D silhouettes, IT infrastructure cabling & programmer-office
 * motifs, 3-value HDR selective-bloom palettes (only hot cores > 1.05 trigger bloom
 * above threshold 1.06), 5-beat choreography (50-110ms pre-impact hold + climax),
 * depth-softened shaders (DEPTH_FADE_GLSL), and unified bone/socket anchors:
 *  - AA : Angular Cone       — Yellow wire-crimper jab + hot copper spark + 5 clipped wire shards
 *  - Q  : Catenary Chains    — Braided Cat6 yellow cable + RJ45 wall-clamp + 3-chain swing & miss recoil
 *  - W  : Spline Tendrils    — Serrated white nylon zip-tie lance + 3-coil 900ms ankle cinch root
 *  - E  : Stepped Fractal Arcs — 24fps radial carpet-static harness discharge + 2500ms spark-shield dome
 *  - R  : Stepped Fractal Arcs — Exposed cyan-copper busbar harpoon + cross-wall 24fps Tesla rail + 900ms stun
 *
 * Plain JavaScript ES module (Three.js r160), zero Math.random(), zero per-frame
 * heap allocations, and 100% parametric evaluateAt(t) scrubbability.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  easeOutQuad,
  lerp,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const PI = Math.PI;
const HALF_PI = PI * 0.5;
const TAU = PI * 2;
const ARC_MID_THETA = PI * 1.35 * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Selective-Bloom Palettes (Dark < 0.35 / Mid / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#362605',
    mid: '#F2A900',
    core: '#FFF7CC',
    darkHex: 0x362605,
    midHex: 0xf2a900,
    coreHex: 0xfff7cc,
    hdr: 2.0,
  },
  q: {
    dark: '#382804',
    mid: '#F2A900',
    core: '#FFFFFF',
    hotYellow: '#FFF7CC',
    darkHex: 0x382804,
    midHex: 0xf2a900,
    coreHex: 0xffffff,
    hotYellowHex: 0xfff7cc,
    hdr: 2.7,
  },
  w: {
    dark: '#282C38',
    mid: '#FFFFFF',
    core: '#FFF2B8',
    darkHex: 0x282c38,
    midHex: 0xffffff,
    coreHex: 0xfff2b8,
    hdr: 2.5,
  },
  e: {
    dark: '#382C08',
    mid: '#FFE875',
    core: '#FFFFFF',
    darkHex: 0x382c08,
    midHex: 0xffe875,
    coreHex: 0xffffff,
    hdr: 2.7,
  },
  r: {
    dark: '#0C283B',
    mid: '#4FC3F7',
    core: '#FFFFFF',
    copper: '#F2A900',
    smokeLit: '#244A64',
    darkHex: 0x0c283b,
    midHex: 0x4fc3f7,
    coreHex: 0xffffff,
    copperHex: 0xf2a900,
    hdr: 3.1,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Pre-Allocated Scratch Math & Parameter Containers
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _dir = new THREE.Vector3();

const _lOpts = {
  seed: 1,
  jitter: 0.32,
  widthStart: 0.14,
  widthEnd: 0.04,
  archY: 0,
};

const _postOpts = {
  worldPos: _vPost,
  dur: 0.28,
  washA: '#F2A900',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.24,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.05,
  impactMode: 4,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

// Fixed property keys for pooled multi-channel handles (zero per-frame array allocs)
const E_ARC_KEYS = ['arc0', 'arc1', 'arc2', 'arc3', 'arc4', 'arc5', 'arc6', 'arc7'];
const R_RAIL_KEYS = ['rail0', 'rail1', 'rail2'];
const W_COIL_KEYS = ['coil0', 'coil1', 'coil2'];

// Bounded active effect trackers (prevent stacked duplicates on recast/early hit)
const _activeQChain = new Map();       // sid -> { count, until, pipHandle }
const _activeWFlight = new Map();      // sid -> effect handle (stopped on early hit)
const _activeEShield = new Map();      // sid -> effect handle (replaced cleanly on recast)
const _activeRReel = new Map();        // sid -> { handle, arriveFired }
const _passiveCableUntil = new Map();  // sid -> timestamp (s) for Cable Management empowered AA

// ---------------------------------------------------------------------------
// Deterministic Helpers (Zero Math.random(), Zero Allocations)
// ---------------------------------------------------------------------------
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

function hash01(seed, idx) {
  let h = (seed ^ Math.imul(idx + 1, 374761393)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return (((h ^ (h >>> 16)) >>> 0) % 1000000) / 1000000;
}

function step24Seed(baseSeed, t, channelIdx) {
  const frame24 = Math.floor(Math.max(0, t) * 24);
  return (baseSeed ^ Math.imul(frame24 + 1, 2654435761) ^ Math.imul(channelIdx + 1, 374761393)) | 0;
}

function safeSocketPos(k, id, socketName, outVec, fallbackX, fallbackY, fallbackZ) {
  if (id != null && typeof k.socketPos === 'function') {
    if (typeof k.ent !== 'function' || k.ent(id)) {
      k.socketPos(id, socketName, outVec);
      if (fin(outVec.x, outVec.y, outVec.z)) return outVec;
    }
  }
  outVec.set(
    fin(fallbackX) ? fallbackX : 0,
    fin(fallbackY) ? fallbackY : 0.85,
    fin(fallbackZ) ? fallbackZ : 0,
  );
  return outVec;
}

function resolveAimDir(k, m, outVec) {
  if (m && fin(m.dx, m.dy)) {
    const l = Math.hypot(m.dx, m.dy);
    if (l > 1e-4) {
      outVec.set(m.dx / l, 0, m.dy / l);
      return outVec;
    }
  }
  if (m && fin(m.x0, m.y0, m.ax, m.ay)) {
    const dx = m.ax - m.x0;
    const dy = m.ay - m.y0;
    const l = Math.hypot(dx, dy);
    if (l > 1e-4) {
      outVec.set(dx / l, 0, dy / l);
      return outVec;
    }
  }
  if (m && fin(m.x0, m.y0, m.x1, m.y1)) {
    const dx = m.x1 - m.x0;
    const dy = m.y1 - m.y0;
    const l = Math.hypot(dx, dy);
    if (l > 1e-4) {
      outVec.set(dx / l, 0, dy / l);
      return outVec;
    }
  }
  if (m && fin(m.a)) {
    outVec.set(Math.cos(m.a), 0, Math.sin(m.a));
    return outVec;
  }
  if (m && m.sid != null && typeof k.socketBasis === 'function') {
    const basis = k.socketBasis(m.sid, 'weapon_tip', _v5, _dir);
    const l = Math.hypot(basis.dir.x, basis.dir.z);
    if (l > 1e-4) {
      outVec.set(basis.dir.x / l, 0, basis.dir.z / l);
      return outVec;
    }
  }
  outVec.set(1, 0, 0);
  return outVec;
}

function triggerPost(k, wx, wy, wz, dur, washA, washB, shockwave, shockDur, flash, chroma, impactFrame, impactDur) {
  if (typeof k.impactPost !== 'function') return;
  _vPost.set(wx, wy, wz);
  _postOpts.worldPos = _vPost;
  _postOpts.dur = dur;
  _postOpts.washA = washA;
  _postOpts.washB = washB;
  _postOpts.shockwave = shockwave;
  _postOpts.shockDur = shockDur;
  _postOpts.flash = flash;
  _postOpts.colorWash = flash * 0.55;
  _postOpts.chroma = chroma;
  _postOpts.impactFrame = impactFrame;
  _postOpts.impactDur = impactDur;
  _postOpts.impactMode = 4;
  _postOpts.impactAngle = 0;
  _postOpts.heatHaze = 0;
  _postOpts.bubbleDistort = 0;
  _postOpts.bubbleRadius = 0;
  _postOpts.blackHoleMass = 0;
  _postOpts.blackHoleRadius = 0;
  k.impactPost(_postOpts);
}

/**
 * Analytically fills a dynamic ribbon trail along a straight segment [uStart..uEnd]
 * so trails are 100% deterministic and scrubbable under evaluateAt(t).
 */
function populateSegmentTrail(trail, x0, y0, z0, x1, y1, z1, uStart, uEnd, steps, width, camPos) {
  if (!trail) return;
  const a = clamp01(uStart);
  const b = clamp01(uEnd);
  if (b - a < 0.004) {
    trail.setVisible(false);
    return;
  }
  _v4.set(lerp(x0, x1, a), lerp(y0, y1, a), lerp(z0, z1, a));
  trail.reset(_v4);
  for (let i = 1; i <= steps; i += 1) {
    const f = i / steps;
    const u = lerp(a, b, f);
    _v4.set(lerp(x0, x1, u), lerp(y0, y1, u), lerp(z0, z1, u));
    trail.push(_v4, camPos, width);
  }
  trail.setVisible(true);
}

/**
 * Analytically fills a dynamic ribbon trail along a catenary curve between
 * (x0, y0, z0) and (x1, y1, z1) with sag and lateral whip wave.
 */
function populateCatenaryTrail(trail, x0, y0, z0, x1, y1, z1, sag, whipAmp, whipPhase, steps, width, camPos) {
  if (!trail) return;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.03) {
    trail.setVisible(false);
    return;
  }
  const sx = -dz / len;
  const sz = dx / len;
  _v4.set(x0, y0, z0);
  trail.reset(_v4);
  for (let i = 1; i <= steps; i += 1) {
    const u = i / steps;
    const env = Math.sin(u * PI);
    const wave = Math.sin(u * 10.0 - whipPhase) * whipAmp * env;
    const px = lerp(x0, x1, u) + sx * wave;
    const py = Math.max(0.06, lerp(y0, y1, u) - sag * env);
    const pz = lerp(z0, z1, u) + sz * wave;
    _v4.set(px, py, pz);
    trail.push(_v4, camPos, width);
  }
  trail.setVisible(true);
}

/**
 * Evaluates a point along a 2-segment grapple swing path (x0,z0)->(ax,az)->(x1,z1)
 * directly into `out` (zero allocation).
 */
function evalSwingPoint(x0, z0, ax, az, x1, z1, yLevel, splitU, u, out) {
  if (u <= splitU && splitU > 1e-4) {
    const f = clamp01(u / splitU);
    out.set(lerp(x0, ax, f), yLevel + Math.sin(f * PI) * 0.22, lerp(z0, az, f));
  } else {
    const f = (1 - splitU) > 1e-4 ? clamp01((u - splitU) / (1 - splitU)) : 1;
    out.set(lerp(ax, x1, f), yLevel + Math.sin(f * PI) * 0.34, lerp(az, z1, f));
  }
}

/**
 * Analytically populates a 2-segment swing wake trail along (x0,z0)->(ax,az)->(x1,z1)
 * for Q Grapple Shot damage swath visualization.
 */
function populateSwingTrail(trail, x0, z0, ax, az, x1, z1, yLevel, headU, spanU, steps, width, camPos) {
  if (!trail) return;
  const endU = clamp01(headU);
  const startU = clamp01(endU - spanU);
  if (endU - startU < 0.005) {
    trail.setVisible(false);
    return;
  }
  const d1 = Math.hypot(ax - x0, az - z0);
  const d2 = Math.hypot(x1 - ax, z1 - az);
  const splitU = (d1 + d2) > 1e-4 ? d1 / (d1 + d2) : 0.5;

  evalSwingPoint(x0, z0, ax, az, x1, z1, yLevel, splitU, startU, _v4);
  trail.reset(_v4);
  for (let i = 1; i <= steps; i += 1) {
    const u = lerp(startU, endU, i / steps);
    evalSwingPoint(x0, z0, ax, az, x1, z1, yLevel, splitU, u, _v4);
    trail.push(_v4, camPos, width);
  }
  trail.setVisible(true);
}

// =============================================================================
// 1. BASIC ATTACK (AA) — Wire-Crimper Copper Jab (Angular Cone)
// =============================================================================

function fireAA(k, a, fromPos, toPos) {
  if (!k || typeof k.spawnEffect !== 'function') return;
  const lite = !!k.lite;
  const fx = fromPos ? fromPos.x : 0;
  const fy = fromPos ? Math.max(0.55, fromPos.y) : 0.88;
  const fz = fromPos ? fromPos.z : 0;
  const tx = toPos ? toPos.x : fx + 1.25;
  const ty = toPos ? Math.max(0.55, toPos.y) : 0.85;
  const tz = toPos ? toPos.z : fz;

  const dx = tx - fx;
  const dz = tz - fz;
  const dist = Math.hypot(dx, dz);
  const ux = dist > 1e-4 ? dx / dist : 1;
  const uz = dist > 1e-4 ? dz / dist : 0;
  const yaw = Math.atan2(ux, uz);
  const reach = Math.max(0.85, Math.min(1.55, dist > 0.1 ? dist * 1.06 : 1.25));

  const attackerId = a ? a.f : null;
  const empowered = attackerId != null && (_passiveCableUntil.get(attackerId) || 0) > nowSec();
  if (empowered) _passiveCableUntil.delete(attackerId);

  if (attackerId != null) {
    if (typeof k.recoil === 'function') k.recoil(attackerId, 'atk', 0.40);
    if (typeof k.pulseRim === 'function') k.pulseRim(attackerId, PAL.aa.midHex, empowered ? 1.15 : 0.72, 0.14);
  }

  const seed = hashSeed(fx * 100, fz * 100, 101);

  k.spawnEffect({
    dur: 0.22,
    buildupEnd: 0.022,
    telegraphEnd: 0.022,
    holdStart: 0.014,
    holdEnd: 0.035, // 35ms crimper cock-back
    climaxEnd: 0.085,
    sustainEnd: 0.130, // 35 -> 130ms forward jab release
    hdrPeak: PAL.aa.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      // Narrow 55-deg forward thrust wedge pitched 18 deg
      d.wedge = ctx.mesh('ribbon', 'coneWedge', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        scrollSpeed: 5.2,
        hdrBoost: PAL.aa.hdr,
        additive: true,
      });
      // Outer insulated dark-bronze jaw-cut ribbon edge for non-bloom silhouette contrast
      d.edge = ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        scrollSpeed: 4.4,
        hdrBoost: 1.55,
        additive: false,
      });
      // Micro amber glint at weapon_tip during 0 -> 35ms cock-back
      d.glint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
        spinDir: 3.5,
      });
      d.trail = !lite
        ? ctx.trail({
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          scrollSpeed: 4.5,
          hdrBoost: 1.85,
        })
        : null;
      d.empArc = empowered
        ? ctx.lightning({
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          scrollSpeed: 6.0,
          hdrBoost: 2.2,
        })
        : null;
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      // Live weapon_tip origin during early anticipation, anchored on thrust
      if (t <= 0.04 && attackerId != null) {
        safeSocketPos(k, attackerId, 'weapon_tip', _v0, fx, fy, fz);
      } else {
        _v0.set(fx, fy, fz);
      }
      const ox = _v0.x;
      const oy = Math.max(0.52, _v0.y);
      const oz = _v0.z;

      // Beat 1: 0 -> 35ms micro amber glint at weapon_tip
      if (d.glint) {
        if (t <= 0.065) {
          const gu = remap(t, 0, 0.035);
          const fade = 1 - smoothstep(0.035, 0.065, t);
          const gs = lerp(0.14, 0.42, easeOutQuad(gu)) * (1 - 0.35 * beats.holdDip);
          d.glint.setPos(ox, oy, oz);
          d.glint.mesh.lookAt(ctx.cameraPos);
          d.glint.setScale(gs);
          d.glint.setOpacity(clamp01((0.35 + 0.65 * gu) * fade));
          d.glint.setTime(t);
          d.glint.setVisible(true);
        } else {
          d.glint.setVisible(false);
        }
      }

      // Beat 3b & 4: 35 -> 130ms narrow 55 deg forward thrust wedge pitched 18 deg (0.314 rad)
      const thrustU = remap(t, 0.035, 0.130);
      const fadeU = remap(t, 0.130, 0.22);
      const active = t >= 0.032;

      if (d.wedge) {
        if (!active) {
          d.wedge.setVisible(false);
        } else {
          const ext = easeOutExpo(thrustU);
          const lenNow = reach * lerp(0.28, 1.06, ext);
          // 55 deg cone width from coneWedge's 68.4 deg base -> 0.78 lateral factor
          const wNow = reach * 0.78 * lerp(0.45, 1.0, ext);
          const hNow = reach * 0.42 * (1 - 0.35 * fadeU);
          d.wedge.setPos(ox, oy, oz);
          d.wedge.setRot(-0.314, yaw, 0);
          d.wedge.setScale(wNow, hNow, lenNow);
          d.wedge.setOpacity(clamp01((1 - fadeU) * (0.65 + 0.35 * beats.climax)));
          d.wedge.setDissolve(fadeU * 0.92);
          d.wedge.setHdr(lerp(PAL.aa.hdr, 0.75, fadeU));
          d.wedge.setTime(t);
          d.wedge.setVisible(true);
        }
      }

      if (d.edge) {
        if (!active) {
          d.edge.setVisible(false);
        } else {
          const ext = easeOutCubic(thrustU);
          const rNow = reach * lerp(0.45, 0.92, ext);
          d.edge.setPos(ox + ux * 0.15, oy, oz + uz * 0.15);
          d.edge.setRot(-0.314, yaw + ARC_MID_THETA - HALF_PI, 0);
          d.edge.setScale(rNow * 0.62, rNow * 0.45, rNow * 0.62);
          d.edge.setOpacity(clamp01((1 - fadeU) * 0.85));
          d.edge.setDissolve(fadeU);
          d.edge.setHdr(lerp(1.45, 0.6, fadeU));
          d.edge.setTime(t);
          d.edge.setVisible(true);
        }
      }

      if (d.trail) {
        if (!active || fadeU >= 0.85) {
          d.trail.setVisible(false);
        } else {
          const headU = easeOutExpo(thrustU);
          populateSegmentTrail(
            d.trail,
            ox, oy, oz,
            ox + ux * reach, ty, oz + uz * reach,
            Math.max(0, headU - 0.62),
            headU,
            8,
            0.16 * (1 - fadeU * 0.7),
            ctx.cameraPos,
          );
          d.trail.setOpacity(clamp01((1 - fadeU) * 0.9));
          d.trail.setTime(t);
        }
      }

      // Passive "Cable Management" bonus copper-arc snap on empowered AA
      if (d.empArc) {
        if (!active || fadeU >= 0.9) {
          d.empArc.setVisible(false);
        } else {
          _v1.set(ox, oy, oz);
          _v2.set(tx, ty, tz);
          _lOpts.seed = step24Seed(seed, t, 9);
          _lOpts.jitter = 0.22;
          _lOpts.widthStart = 0.11 * (1 - fadeU * 0.6);
          _lOpts.widthEnd = 0.04;
          _lOpts.archY = 0.12;
          d.empArc.update(_v1, _v2, _lOpts);
          d.empArc.setOpacity(clamp01((1 - fadeU) * 0.95));
          d.empArc.setHdr(2.2 * (1 - fadeU * 0.4));
          d.empArc.setTime(t);
        }
      }
    },
  });
}

function hitAA(k, a, hitPos) {
  if (!k || typeof k.spawnEffect !== 'function' || !hitPos) return;
  const lite = !!k.lite;
  const hx = hitPos.x;
  const hy = Math.max(0.45, hitPos.y);
  const hz = hitPos.z;
  const targetId = a ? a.t : null;

  if (targetId != null && typeof k.pulseRim === 'function') {
    k.pulseRim(targetId, PAL.aa.coreHex, 1.35, 0.14);
  }
  if (!lite && typeof k.lightWorld === 'function') {
    k.lightWorld(hx, hy + 0.15, hz, PAL.aa.midHex, 5.5, 0.12);
  }

  const seed = hashSeed(hx * 100, hz * 100, 107);

  k.spawnEffect({
    dur: 0.34,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0,
    holdEnd: 0.012,
    climaxEnd: 0.085,
    sustainEnd: 0.16,
    hdrPeak: PAL.aa.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      // Tight #FFF7CC (2.0x) copper-spark flash
      d.flash = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
        spinDir: 4.0,
      });
      // 5 seeded clipped copper-wire shards tumbling cleanly under gravity
      d.clippings = ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        count: 5,
        speedMin: 1.8,
        speedMax: 4.4,
        upMin: 1.4,
        upMax: 3.4,
        scaleMin: 0.16,
        scaleMax: 0.28,
        aspectX: 0.34,
        aspectY: 2.35,
        aspectZ: 0.34,
        gravity: 11.8,
        drag: 1.6,
        floorClamp: true,
        delay: 0,
        life: 0.32,
        jitterDelay: 0.015,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: PAL.aa.hdr,
      });
      d.sparks = !lite
        ? ctx.burstInstanced('glint', {
          origin: { x: hx, y: hy, z: hz },
          count: 5,
          speedMin: 2.2,
          speedMax: 5.0,
          upMin: 0.6,
          upMax: 2.2,
          scaleMin: 0.14,
          scaleMax: 0.26,
          gravity: 3.5,
          drag: 3.8,
          delay: 0,
          life: 0.18,
          jitterDelay: 0.01,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: PAL.aa.hdr,
        })
        : null;
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      if (d.flash) {
        if (t <= 0.14) {
          const u = remap(t, 0, 0.14);
          d.flash.setPos(hx, hy, hz);
          d.flash.mesh.lookAt(ctx.cameraPos);
          d.flash.setScale(lerp(0.28, 0.82, easeOutExpo(u)));
          d.flash.setOpacity(1 - easeInQuad(u));
          d.flash.setTime(t);
          d.flash.setVisible(true);
        } else {
          d.flash.setVisible(false);
        }
      }
    },
  });
}

// =============================================================================
// 2. Q — Grapple Shot (Catenary Chains, 3-Chain Recast + Miss Recoil)
// =============================================================================

function spawnQChainPips(k, sid, chainIdx) {
  if (!k || typeof k.spawnEffect !== 'function' || sid == null) return;
  const prev = _activeQChain.get(sid);
  if (prev && prev.pipHandle && prev.pipHandle.isAlive()) {
    prev.pipHandle.stop();
  }
  const now = nowSec();
  const count = Math.max(1, Math.min(3, chainIdx | 0));
  const me = typeof k.pos === 'function' ? k.pos(sid) : null;
  const fx0 = me ? me.x * S : 0;
  const fz0 = me ? me.y * S : 0;

  const handle = k.spawnEffect({
    dur: 3.0, // 3000ms recast window
    buildupEnd: 0.06,
    telegraphEnd: 0.06,
    holdStart: 0.05,
    holdEnd: 0.06,
    climaxEnd: 0.18,
    sustainEnd: 2.72,
    hdrPeak: PAL.q.hdr,
    seed: hashSeed(fx0 * 100, fz0 * 100, 211 + count),
    onInit(ctx) {
      const d = ctx.data;
      // 3 harness pip indicators orbiting Cabler's chest/harness
      d.pips = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 3,
        life: 3.0,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.85,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (!d.pips) return;
      safeSocketPos(k, sid, 'chest', _v0, fx0, 0.96, fz0);
      const fade = 1 - beats.aftermath;
      const spin = t * (1.8 + count * 0.55);
      for (let i = 0; i < 3; i += 1) {
        const ang = spin + (i / 3) * TAU;
        const lit = i < count;
        const rad = 0.56;
        const px = _v0.x + Math.cos(ang) * rad;
        const py = _v0.y + 0.12 + Math.sin(t * 5.0 + i * 2.0) * 0.04;
        const pz = _v0.z + Math.sin(ang) * rad;
        const sz = (lit ? 0.13 : 0.065) * fade * (1 + 0.25 * beats.climax);
        const col = lit ? (count >= 2 ? PAL.q.hotYellowHex : PAL.q.midHex) : PAL.q.darkHex;
        const hdrMul = lit ? (count === 3 ? 2.4 : 1.75) : 0.45;
        d.pips.setInstance(i, px, py, pz, 0, -ang, 0.35, sz * 1.4, sz * 0.75, sz * 0.75, col, hdrMul);
      }
    },
  });

  _activeQChain.set(sid, { count, until: now + 3.0, pipHandle: handle });
}

function spawnQSwingHit(k, m) {
  if (!k || typeof k.spawnEffect !== 'function' || m.id == null) return;
  safeSocketPos(k, m.id, 'chest', _v0, 0, 0.85, 0);
  const hx = _v0.x;
  const hy = _v0.y;
  const hz = _v0.z;
  if (typeof k.pulseRim === 'function') k.pulseRim(m.id, PAL.q.midHex, 1.5, 0.22);

  k.spawnEffect({
    dur: 0.36,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0,
    holdEnd: 0.015,
    climaxEnd: 0.09,
    sustainEnd: 0.18,
    hdrPeak: PAL.q.hdr,
    seed: hashSeed(hx * 100, hz * 100, 223),
    onInit(ctx) {
      const d = ctx.data;
      d.pop = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 3.0,
      });
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        count: k.lite ? 5 : 9,
        speedMin: 2.4,
        speedMax: 5.8,
        upMin: 0.8,
        upMax: 2.8,
        scaleMin: 0.15,
        scaleMax: 0.30,
        gravity: 5.0,
        drag: 3.2,
        life: 0.30,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: PAL.q.hdr,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      if (d.pop) {
        if (t <= 0.18) {
          const u = remap(t, 0, 0.18);
          d.pop.setPos(hx, hy, hz);
          d.pop.mesh.lookAt(ctx.cameraPos);
          d.pop.setScale(lerp(0.35, 1.15, easeOutExpo(u)));
          d.pop.setOpacity(1 - easeInQuad(u));
          d.pop.setTime(t);
          d.pop.setVisible(true);
        } else {
          d.pop.setVisible(false);
        }
      }
    },
  });
}

function castQGrappleMiss(k, m) {
  if (!k || typeof k.spawnEffect !== 'function') return true;
  const lite = !!k.lite;
  const me = typeof k.me === 'function' ? k.me(m) : { x: 0, y: 0 };
  const x0Sim = fin(m.x0) ? m.x0 : me.x;
  const y0Sim = fin(m.y0) ? m.y0 : me.y;
  const txSim = fin(m.x) ? m.x : x0Sim + 560;
  const tySim = fin(m.y) ? m.y : y0Sim;
  const sid = m.sid;

  const oxW = x0Sim * S;
  const ozW = y0Sim * S;
  const txW = txSim * S;
  const tzW = tySim * S;
  const distW = Math.max(0.6, Math.hypot(txW - oxW, tzW - ozW));
  const yaw = Math.atan2(txW - oxW, tzW - ozW);

  if (sid != null) {
    if (typeof k.recoil === 'function') k.recoil(sid, 'q', 0.35);
    if (typeof k.pulseRim === 'function') k.pulseRim(sid, PAL.q.midHex, 0.85, 0.18);
  }

  const segCount = lite ? 6 : 12;
  const tExtend = Math.max(0.14, Math.min(0.27, distW / 24.0));
  const tSlackEnd = tExtend + 0.08;
  const dur = tSlackEnd + 0.28;
  const seed = hashSeed(txSim, tySim, 239);

  k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: tExtend,
    holdStart: tExtend,
    holdEnd: tSlackEnd,
    climaxEnd: tSlackEnd + 0.06,
    sustainEnd: dur - 0.10,
    hdrPeak: 1.65,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      d.cableSegs = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: segCount,
        life: dur,
        colorA: PAL.q.dark,
        colorB: PAL.q.mid,
        hdr: 1.25,
      });
      d.clamp = ctx.mesh('solid', 'box', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        hdrBoost: 1.35,
      });
      d.whip = ctx.trail({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.hotYellow,
        scrollSpeed: 3.4,
        hdrBoost: 1.45,
      });
      // 6 amber sparks at whiff apex (zero shockwave / zero impactPost)
      d.missSparks = ctx.burstInstanced('glint', {
        origin: { x: txW, y: 0.82, z: tzW },
        count: 6,
        speedMin: 1.6,
        speedMax: 3.8,
        upMin: 0.8,
        upMax: 2.2,
        scaleMin: 0.14,
        scaleMax: 0.24,
        gravity: 7.5,
        drag: 2.6,
        delay: tExtend,
        life: 0.28,
        colorA: PAL.q.hotYellow,
        colorB: PAL.q.mid,
        hdr: 1.75,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      safeSocketPos(k, sid, 'weapon_tip', _v0, oxW, 0.90, ozW);
      const sx = _v0.x;
      const sy = Math.max(0.60, _v0.y);
      const sz = _v0.z;

      let tipFrac;
      let sag;
      let whipAmp;
      let alpha = 1;
      if (t <= tExtend) {
        tipFrac = easeOutQuad(remap(t, 0, tExtend));
        sag = 0.14 * tipFrac;
        whipAmp = 0.05;
      } else if (t <= tSlackEnd) {
        const uSlack = remap(t, tExtend, tSlackEnd);
        tipFrac = 1.0 - 0.04 * uSlack;
        sag = lerp(0.14, 0.68, easeOutQuad(uSlack));
        whipAmp = 0.14 * uSlack;
      } else {
        const uRet = remap(t, tSlackEnd, dur);
        tipFrac = 0.96 * (1 - easeInQuad(uRet));
        sag = lerp(0.68, 0.12, uRet);
        whipAmp = 0.28 * Math.sin(uRet * PI);
        alpha = 1 - smoothstep(0.65, 1.0, uRet);
      }

      const ex = lerp(sx, txW, tipFrac);
      const ey = lerp(sy, 0.82, tipFrac);
      const ez = lerp(sz, tzW, tipFrac);

      const segDx = ex - sx;
      const segDz = ez - sz;
      const curLen = Math.hypot(segDx, segDz);
      const sideX = curLen > 1e-4 ? -segDz / curLen : 0;
      const sideZ = curLen > 1e-4 ? segDx / curLen : 1;
      const segLen = Math.max(0.06, (curLen / segCount) * 1.18);

      if (d.cableSegs) {
        for (let i = 0; i < segCount; i += 1) {
          const u = (i + 0.5) / segCount;
          const env = Math.sin(u * PI);
          const wave = Math.sin(u * 9.0 - t * 18.0) * whipAmp * env;
          const px = lerp(sx, ex, u) + sideX * wave;
          const py = Math.max(0.07, lerp(sy, ey, u) - sag * env);
          const pz = lerp(sz, ez, u) + sideZ * wave;
          const isStripe = (i & 1) === 0;
          const thick = (isStripe ? 0.062 : 0.072) * alpha;
          const col = isStripe ? PAL.q.darkHex : PAL.q.midHex;
          d.cableSegs.setInstance(i, px, py, pz, 0, yaw, 0, thick, thick, segLen * alpha, col, isStripe ? 0.8 : 1.15);
        }
      }

      if (d.clamp) {
        if (alpha <= 0.02) {
          d.clamp.setVisible(false);
        } else {
          d.clamp.setPos(ex, ey, ez);
          d.clamp.setRot(t * 8.0, yaw, 0);
          d.clamp.setScale(0.18 * alpha, 0.14 * alpha, 0.28 * alpha);
          d.clamp.setOpacity(alpha);
          d.clamp.setTime(t);
          d.clamp.setVisible(true);
        }
      }

      if (d.whip) {
        if (alpha <= 0.02 || curLen < 0.08) {
          d.whip.setVisible(false);
        } else {
          populateCatenaryTrail(d.whip, sx, sy, sz, ex, ey, ez, sag, whipAmp, t * 18.0, lite ? 8 : 12, 0.075 * alpha, ctx.cameraPos);
          d.whip.setOpacity(alpha * 0.72);
          d.whip.setTime(t);
        }
      }
    },
  });

  return true;
}

function castQGrapple(k, m) {
  if (!k || typeof k.spawnEffect !== 'function') return true;
  const lite = !!k.lite;
  const me = typeof k.me === 'function' ? k.me(m) : { x: 0, y: 0 };
  const x0Sim = fin(m.x0) ? m.x0 : me.x;
  const y0Sim = fin(m.y0) ? m.y0 : me.y;
  const hasAnchor = fin(m.ax, m.ay);
  if (!hasAnchor) {
    return castQGrappleMiss(k, m);
  }
  const axSim = m.ax;
  const aySim = m.ay;
  const x1Sim = fin(m.x1) ? m.x1 : axSim;
  const y1Sim = fin(m.y1) ? m.y1 : aySim;
  const sid = m.sid;

  const oxW = x0Sim * S;
  const ozW = y0Sim * S;
  const axW = axSim * S;
  const azW = aySim * S;
  const x1W = x1Sim * S;
  const z1W = y1Sim * S;

  const hookDistPx = Math.max(30, Math.hypot(axSim - x0Sim, aySim - y0Sim));
  const ux = (axSim - x0Sim) / hookDistPx;
  const uy = (aySim - y0Sim) / hookDistPx;
  const yawAnchor = Math.atan2(ux, uy);

  // Track 3-chain escalation (uses authoritative m.n if provided, else 3000ms recast window)
  const now = nowSec();
  const prevChain = sid != null ? _activeQChain.get(sid) : null;
  let chainIdx = fin(m.n) ? Math.max(1, Math.min(3, m.n | 0)) : 1;
  if (!fin(m.n) && prevChain && prevChain.until > now) {
    chainIdx = Math.min(3, prevChain.count + 1);
  }
  const swingMul = Math.pow(1.1, chainIdx - 1);
  const swingDistPx = hookDistPx + Math.hypot(x1Sim - axSim, y1Sim - aySim);
  const tAnchor = Math.max(0.055, Math.min(0.32, hookDistPx / 2400));
  const holdDur = 0.045; // 45ms winch-bolt latch compression
  const tLatch = tAnchor + holdDur;
  const swingDur = fin(m.swingMs) && m.swingMs > 40
    ? m.swingMs * 0.001
    : Math.max(0.18, Math.min(0.85, swingDistPx / (1500 * swingMul)));
  const tLand = tLatch + swingDur;
  const aftermathDur = 0.48;
  const totalDur = tLand + aftermathDur;
  const crossedWall = !!m.phase || Math.hypot(x1Sim - axSim, y1Sim - aySim) > 45;

  // Beat 1: recoil + rim pulse + 3-chain harness pip indicator + passive window
  if (sid != null) {
    if (typeof k.recoil === 'function') k.recoil(sid, 'q', 0.55);
    if (typeof k.pulseRim === 'function') k.pulseRim(sid, PAL.q.midHex, 1.2 + (chainIdx - 1) * 0.15, 0.22);
    spawnQChainPips(k, sid, chainIdx);
    _passiveCableUntil.set(sid, now + tLand + 3.0);
  }

  // Beat 2: crisp aim-vector telegraph sightline to exact wall anchor (ax, ay)
  if (typeof k.line === 'function') {
    k.line(x0Sim, y0Sim, ux, uy, hookDistPx, 34, PAL.q.midHex, tLatch + 0.05, 0.20);
  }

  const segCount = lite ? 6 : 16;
  const sightCount = lite ? 5 : 9;
  const chevCount = chainIdx >= 2 ? (lite ? 3 : 6) : 0;
  const seed = hashSeed(axSim, aySim, 200 + chainIdx);

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: Math.min(0.045, tAnchor * 0.65),
    telegraphEnd: tAnchor,
    holdStart: tAnchor,
    holdEnd: tLatch,
    climaxEnd: tLatch + 0.09,
    sustainEnd: tLand,
    hdrPeak: PAL.q.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      d.firedLatch = false;
      d.firedWallCross = false;
      d.firedLand = false;

      // Dashed amber cable sightline snapping to wall anchor (Beat 2)
      d.sightDashes = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: sightCount,
        life: tLatch + 0.06,
        colorA: PAL.q.mid,
        colorB: PAL.q.hotYellow,
        hdr: 1.15,
      });

      // Instanced braided yellow Cat6 cable segments (#382804 stripe / #F2A900 sheath)
      d.cableSegs = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: segCount,
        life: totalDur,
        colorA: PAL.q.dark,
        colorB: PAL.q.mid,
        hdr: 1.35,
      });

      // Hot #FFFFFF (2.7x) tension-core conductor ribbon inside the braided cable
      d.cableCore = ctx.trail({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.q.hdr,
      });

      // 3D spring-loaded RJ45 wall-clamp housing + metallic locking clip
      d.clampBody = ctx.mesh('solid', 'box', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        hdrBoost: 1.75,
      });
      d.clampLatch = ctx.mesh('solid', 'shard', {
        dark: PAL.q.dark,
        mid: PAL.q.hotYellow,
        core: PAL.q.core,
        hdrBoost: 2.2,
      });

      // Wall-anchor contact reticle & scorch
      d.wallReticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.4,
      });
      d.wallScorch = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.q.hotYellow,
        core: PAL.q.core,
        swirlTwist: 1.4,
        spinSpeed: 2.2,
        hdrBoost: 1.5,
      });

      // Swing trail behind feet + hand_r showing the 60px damage swath
      d.feetTrail = ctx.trail({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: chainIdx >= 2 ? PAL.q.hotYellow : PAL.q.core,
        scrollSpeed: 4.0,
        hdrBoost: chainIdx >= 2 ? 2.3 : 1.7,
      });
      d.handTrail = !lite
        ? ctx.trail({
          dark: PAL.q.dark,
          mid: PAL.q.mid,
          core: PAL.q.core,
          scrollSpeed: 4.8,
          hdrBoost: 2.0,
        })
        : null;

      // Chain 2 & 3 speed chevrons flanking the swing wake
      d.chevrons = chevCount > 0
        ? ctx.swarmInstanced('shard', {
          mode: 'custom',
          manual: true,
          count: chevCount,
          life: totalDur,
          colorA: PAL.q.hotYellow,
          colorB: PAL.q.core,
          hdr: 2.15,
        })
        : null;

      // Wall-anchor latch spark burst (2-frame #FFFFFF 2.7x contact pop)
      d.latchSparks = ctx.burstInstanced('glint', {
        origin: { x: axW, y: 0.96, z: azW },
        count: lite ? 6 : 12,
        speedMin: 2.2,
        speedMax: 6.2,
        upMin: 0.8,
        upMax: 3.4,
        scaleMin: 0.16,
        scaleMax: 0.34,
        gravity: 6.5,
        drag: 2.8,
        delay: tLatch,
        life: 0.34,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: PAL.q.hdr,
      });

      // Beat 5: 10 seeded yellow insulation sparks settling on the floor at landing
      d.landSparks = ctx.burstInstanced('shard', {
        origin: { x: x1W, y: 0.35, z: z1W },
        count: lite ? 5 : 10,
        speedMin: 1.5,
        speedMax: 4.4,
        upMin: 1.2,
        upMax: 3.2,
        scaleMin: 0.14,
        scaleMax: 0.26,
        aspectX: 0.45,
        aspectY: 1.9,
        aspectZ: 0.45,
        gravity: 10.5,
        drag: 2.0,
        floorClamp: true,
        delay: tLand,
        life: 0.46,
        colorA: PAL.q.hotYellow,
        colorB: PAL.q.mid,
        hdr: 1.85,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Reset one-shot cues if scrubbed backwards
      if (t < tLatch - 0.02) d.firedLatch = false;
      if (t < tLand - 0.02) d.firedLand = false;

      // Beat 3 climax one-shot: wall-anchor latch detonation
      if (!d.firedLatch && t >= tLatch && t <= tLatch + 0.12) {
        d.firedLatch = true;
        if (typeof k.bloomPulse === 'function') k.bloomPulse(0.45, 0.16);
        triggerPost(k, axW, 0.95, azW, 0.24, PAL.q.mid, PAL.q.core, 0.22, 0.18, 0.16, 0.08, 0, 0);
        if (typeof k.lightWorld === 'function') k.lightWorld(axW, 1.05, azW, PAL.q.midHex, 10, 0.22);
      }

      // Compute analytic Cabler world position along swing (fallback if entity isn't stepped in VFX Lab)
      const swingU = clamp01(remap(t, tLatch, tLand));
      const d1W = Math.hypot(axW - oxW, azW - ozW);
      const d2W = Math.hypot(x1W - axW, z1W - azW);
      const splitU = (d1W + d2W) > 1e-4 ? d1W / (d1W + d2W) : 0.5;

      let anaX = oxW;
      let anaZ = ozW;
      let anaY = 0.92;
      if (t >= tLatch) {
        if (swingU <= splitU && splitU > 1e-4) {
          const f = clamp01(swingU / splitU);
          anaX = lerp(oxW, axW, f);
          anaZ = lerp(ozW, azW, f);
          anaY = 0.92 + Math.sin(f * PI) * 0.22;
        } else {
          const f = (1 - splitU) > 1e-4 ? clamp01((swingU - splitU) / (1 - splitU)) : 1;
          anaX = lerp(axW, x1W, f);
          anaZ = lerp(azW, z1W, f);
          anaY = 0.92 + Math.sin(f * PI) * 0.36;
        }
      }

      // Prefer live socket position when entity actually moves in sim; blend cleanly with analytic fallback
      safeSocketPos(k, sid, 'weapon_tip', _v0, anaX, anaY, anaZ);
      const liveDistFromStart = Math.hypot(_v0.x - oxW, _v0.z - ozW);
      const useLive = t < tLatch || liveDistFromStart > 0.25;
      const handX = useLive ? _v0.x : anaX;
      const handY = useLive ? Math.max(0.62, _v0.y) : anaY;
      const handZ = useLive ? _v0.z : anaZ;

      // Beat 2: dashed amber cable sightline snapping to (ax, ay)
      if (d.sightDashes) {
        const sightAlpha = t < tLatch ? clamp01(1 - smoothstep(tAnchor, tLatch, t)) : 0;
        for (let i = 0; i < sightCount; i += 1) {
          if (sightAlpha <= 0.02) {
            d.sightDashes.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const f = (i + 0.5) / sightCount;
          const px = lerp(oxW, axW, f);
          const pz = lerp(ozW, azW, f);
          const dashLen = (d1W / sightCount) * 0.52 * sightAlpha;
          d.sightDashes.setInstance(i, px, 0.08, pz, 0, yawAnchor, 0, 0.08 * sightAlpha, 0.025, dashLen, PAL.q.midHex, 1.15);
        }
      }

      // Determine cable tip position, catenary sag, whip wave, and clamp state across all 5 beats
      let tipX = axW;
      let tipY = 0.96;
      let tipZ = azW;
      let sag = 0.05;
      let whipAmp = 0.0;
      let cableAlpha = 1.0;
      let clampScale = 1.0;
      let clampSpin = 0;

      if (t < tAnchor) {
        // Beat 1 & 2: RJ45 clamp spins at weapon_tip then launches to wall anchor
        const launchU = easeOutQuad(remap(t, 0, tAnchor));
        tipX = lerp(handX, axW, launchU);
        tipY = lerp(handY, 0.96, launchU) + Math.sin(launchU * PI) * 0.14;
        tipZ = lerp(handZ, azW, launchU);
        sag = lerp(0.06, 0.34, Math.sin(launchU * PI));
        whipAmp = 0.06;
        clampSpin = t * 18.0;
      } else if (t < tLatch) {
        // Beat 3a: 45ms winch-bolt compression locking RJ45 clamp into wall face
        const uHold = remap(t, tAnchor, tLatch);
        const dip = Math.sin(uHold * PI);
        sag = lerp(0.24, 0.04, uHold);
        clampScale = 1.0 - 0.24 * dip;
        whipAmp = 0.02;
      } else if (t < tLand) {
        // Beat 4: taut catenary cable pulling Cabler across wall
        const tautOsc = Math.sin((t - tLatch) * 28.0) * 0.025;
        sag = Math.max(0.02, 0.05 + tautOsc);
        clampScale = 1.0 + 0.18 * beats.climax;
        whipAmp = 0.015;
      } else {
        // Beat 5: RJ45 clamp unclips from wall and recoils as a whipping ribbon back to hand_r
        const afterU = remap(t, tLand, totalDur);
        const retU = easeInQuad(afterU);
        tipX = lerp(axW, handX, retU);
        tipY = lerp(0.96, handY, retU) + Math.sin(afterU * PI) * 0.28;
        tipZ = lerp(azW, handZ, retU);
        sag = lerp(0.06, 0.42, Math.sin(afterU * PI));
        whipAmp = 0.34 * Math.sin(afterU * PI);
        cableAlpha = 1 - smoothstep(0.62, 1.0, afterU);
        clampScale = (1 - afterU * 0.85);
        clampSpin = afterU * 14.0;
      }

      // Update instanced braided yellow Cat6 cable segments (#382804 / #F2A900)
      const cDx = tipX - handX;
      const cDz = tipZ - handZ;
      const cLen = Math.hypot(cDx, cDz);
      const cYaw = cLen > 1e-4 ? Math.atan2(cDx, cDz) : yawAnchor;
      const sideX = cLen > 1e-4 ? -cDz / cLen : 0;
      const sideZ = cLen > 1e-4 ? cDx / cLen : 1;

      if (d.cableSegs) {
        const segLen = Math.max(0.05, (cLen / segCount) * 1.22);
        for (let i = 0; i < segCount; i += 1) {
          if (cableAlpha <= 0.02 || cLen < 0.08) {
            d.cableSegs.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const u = (i + 0.5) / segCount;
          const env = Math.sin(u * PI);
          const wave = Math.sin(u * 10.0 - t * 22.0) * whipAmp * env;
          const px = lerp(handX, tipX, u) + sideX * wave;
          const py = Math.max(0.07, lerp(handY, tipY, u) - sag * env);
          const pz = lerp(handZ, tipZ, u) + sideZ * wave;
          const darkBand = (i % 3) === 0;
          const thick = (darkBand ? 0.078 : 0.088) * cableAlpha;
          const col = darkBand ? PAL.q.darkHex : PAL.q.midHex;
          const hdrMul = darkBand ? 0.85 : (1.15 + 0.45 * beats.climax);
          d.cableSegs.setInstance(i, px, py, pz, 0, cYaw, 0, thick, thick, segLen * cableAlpha, col, hdrMul);
        }
      }

      // Hot #FFFFFF (2.7x) tension-core conductor ribbon along the exact catenary curve
      if (d.cableCore) {
        if (cableAlpha <= 0.02 || cLen < 0.1) {
          d.cableCore.setVisible(false);
        } else {
          const coreW = (t >= tLatch && t < tLand ? 0.12 : 0.075) * cableAlpha;
          populateCatenaryTrail(
            d.cableCore,
            handX, handY, handZ,
            tipX, tipY, tipZ,
            sag, whipAmp, t * 22.0,
            lite ? 8 : 14,
            coreW,
            ctx.cameraPos,
          );
          d.cableCore.setOpacity(cableAlpha * (t >= tLatch && t < tLand ? 0.96 : 0.65));
          d.cableCore.setHdr(t >= tLatch && t < tLand ? PAL.q.hdr * (0.85 + 0.25 * beats.climax) : 1.55);
          d.cableCore.setTime(t);
        }
      }

      // 3D spring-loaded RJ45 wall-clamp housing + clip
      if (d.clampBody) {
        if (clampScale <= 0.03) {
          d.clampBody.setVisible(false);
        } else {
          d.clampBody.setPos(tipX, tipY, tipZ);
          d.clampBody.setRot(0, cYaw, clampSpin);
          d.clampBody.setScale(0.26 * clampScale, 0.20 * clampScale, 0.36 * clampScale);
          d.clampBody.setOpacity(cableAlpha);
          d.clampBody.setHdr(t >= tLatch && t < tLatch + 0.12 ? PAL.q.hdr : 1.55);
          d.clampBody.setTime(t);
          d.clampBody.setVisible(true);
        }
      }
      if (d.clampLatch) {
        if (clampScale <= 0.03) {
          d.clampLatch.setVisible(false);
        } else {
          d.clampLatch.setPos(tipX, tipY + 0.14 * clampScale, tipZ);
          d.clampLatch.setRot(0.45, cYaw, clampSpin);
          d.clampLatch.setScale(0.18 * clampScale, 0.22 * clampScale, 0.22 * clampScale);
          d.clampLatch.setOpacity(cableAlpha);
          d.clampLatch.setHdr(2.2);
          d.clampLatch.setTime(t);
          d.clampLatch.setVisible(true);
        }
      }

      // Wall-anchor contact reticle + scorch (peaks at latch, cools to 0 in Beat 5)
      if (d.wallReticle) {
        if (t < tAnchor) {
          d.wallReticle.setVisible(false);
        } else {
          const retFade = t < tLand ? 1.0 : 1 - smoothstep(tLand, totalDur, t);
          const pop = t < tLatch ? lerp(0.45, 0.32, remap(t, tAnchor, tLatch)) : lerp(1.25, 0.78, smoothstep(tLatch, tLatch + 0.16, t));
          d.wallReticle.setPos(axW, 0.96, azW);
          d.wallReticle.mesh.lookAt(ctx.cameraPos);
          d.wallReticle.setScale(pop * (0.45 + 0.55 * retFade));
          d.wallReticle.setOpacity(clamp01(retFade * (0.65 + 0.35 * beats.climax)));
          d.wallReticle.setTime(t);
          d.wallReticle.setVisible(retFade > 0.02);
        }
      }

      if (d.wallScorch) {
        if (t < tLatch) {
          d.wallScorch.setVisible(false);
        } else {
          const afterU = t < tLand ? 0 : remap(t, tLand, totalDur);
          const scFade = 1 - afterU;
          d.wallScorch.setPos(axW, 0.055, azW);
          d.wallScorch.setScale(0.72 + 0.24 * beats.climax, 0.72, 0.72 + 0.24 * beats.climax);
          d.wallScorch.setOpacity(scFade * 0.85);
          d.wallScorch.setDissolve(afterU);
          d.wallScorch.setHdr(lerp(1.6, 0.4, afterU));
          d.wallScorch.setTime(t);
          d.wallScorch.setVisible(scFade > 0.02);
        }
      }

      // Swing trail behind feet + hand_r showing the 60px (0.60u) damage swath
      const trailFade = t < tLand ? 1.0 : 1 - smoothstep(tLand, tLand + 0.28, t);
      if (d.feetTrail) {
        if (t < tLatch || trailFade <= 0.02) {
          d.feetTrail.setVisible(false);
        } else {
          const swathW = (0.58 + (chainIdx - 1) * 0.08) * trailFade;
          populateSwingTrail(d.feetTrail, oxW, ozW, axW, azW, x1W, z1W, 0.16, swingU, 0.52, lite ? 10 : 16, swathW, ctx.cameraPos);
          d.feetTrail.setOpacity(trailFade * 0.86);
          d.feetTrail.setDissolve(1 - trailFade);
          d.feetTrail.setTime(t);
        }
      }
      if (d.handTrail) {
        if (t < tLatch || trailFade <= 0.02) {
          d.handTrail.setVisible(false);
        } else {
          populateSwingTrail(d.handTrail, oxW, ozW, axW, azW, x1W, z1W, 0.92, swingU, 0.45, 14, 0.28 * trailFade, ctx.cameraPos);
          d.handTrail.setOpacity(trailFade * 0.90);
          d.handTrail.setDissolve(1 - trailFade);
          d.handTrail.setTime(t);
        }
      }

      // Chain 2 & 3 speed chevrons flanking Cabler's swing swath
      if (d.chevrons && chevCount > 0) {
        const showChev = t >= tLatch && trailFade > 0.04;
        const swDx = x1W - oxW;
        const swDz = z1W - ozW;
        const swLen = Math.hypot(swDx, swDz) || 1;
        const swYaw = Math.atan2(swDx, swDz);
        const perpX = -swDz / swLen;
        const perpZ = swDx / swLen;
        for (let i = 0; i < chevCount; i += 1) {
          if (!showChev) {
            d.chevrons.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const side = (i & 1) === 0 ? 1 : -1;
          const rank = Math.floor(i / 2);
          const u = clamp01(swingU - rank * 0.14);
          const px = lerp(oxW, x1W, u) + perpX * side * 0.46;
          const py = 0.58 + (rank % 2) * 0.22;
          const pz = lerp(ozW, z1W, u) + perpZ * side * 0.46;
          const cs = 0.24 * trailFade * (chainIdx === 3 ? 1.2 : 1.0);
          d.chevrons.setInstance(i, px, py, pz, HALF_PI, swYaw + side * 0.28, 0, cs * 0.65, cs * 1.85, cs * 0.4, PAL.q.hotYellowHex, 2.25);
        }
      }

      // Wall-cross subtle spark pulse when vaulting past anchor
      if (crossedWall && !d.firedWallCross && t >= tLatch + swingDur * splitU && t <= tLand) {
        d.firedWallCross = true;
        if (typeof k.lightWorld === 'function') k.lightWorld(axW, 0.9, azW, PAL.q.hotYellowHex, 7, 0.16);
      }
    },
  });

  return true;
}

function landQGrapple(k, m, x, y) {
  if (!k || typeof k.spawnEffect !== 'function' || !fin(x, y)) return;
  const wx = x * S;
  const wz = y * S;
  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0,
    holdEnd: 0.015,
    climaxEnd: 0.10,
    sustainEnd: 0.22,
    hdrPeak: PAL.q.hdr,
    seed: hashSeed(x, y, 241),
    onInit(ctx) {
      ctx.burstInstanced('shard', {
        origin: { x: wx, y: 0.25, z: wz },
        count: k.lite ? 5 : 10,
        speedMin: 1.6,
        speedMax: 4.5,
        upMin: 1.2,
        upMax: 3.0,
        scaleMin: 0.14,
        scaleMax: 0.25,
        gravity: 10.5,
        drag: 2.0,
        floorClamp: true,
        life: 0.40,
        colorA: PAL.q.hotYellow,
        colorB: PAL.q.mid,
        hdr: 1.9,
      });
    },
  });
}

// =============================================================================
// 3. W — Zip Tie (Spline Tendrils, Projectile + 900ms Root Cinch)
// =============================================================================

function stopActiveWFlight(sid) {
  if (sid == null) return;
  const prev = _activeWFlight.get(sid);
  if (prev && prev.isAlive()) prev.stop();
  _activeWFlight.delete(sid);
}

function castWZipTie(k, m) {
  if (!k || typeof k.spawnEffect !== 'function') return false;
  const lite = !!k.lite;
  const sid = m.sid;
  const me = typeof k.me === 'function' ? k.me(m) : { x: 0, y: 0 };
  const oxSim = fin(m.x) ? m.x : me.x;
  const oySim = fin(m.y) ? m.y : me.y;
  const dir = resolveAimDir(k, m, _dir);
  const dx = dir.x;
  const dz = dir.z;
  const yaw = Math.atan2(dx, dz);

  const rangeSim = fin(m.range) && m.range > 0 ? m.range : 700;
  const speedSim = fin(m.speed) && m.speed > 0 ? m.speed : 1900;
  const widthSim = fin(m.width) && m.width > 0 ? m.width : 70;

  const rangeW = rangeSim * S;
  const widthW = widthSim * S;
  const halfW = widthW * 0.5;
  const holdDur = 0.045; // 45ms ratchet toss anticipation
  const flightDur = Math.max(0.14, Math.min(0.65, rangeSim / speedSim));
  const missFadeDur = 0.16;
  const totalDur = holdDur + flightDur + missFadeDur;

  safeSocketPos(k, sid, 'weapon_tip', _v0, oxSim * S, 0.85, oySim * S);
  const oxW = fin(m.x) ? oxSim * S : _v0.x;
  const oyW = Math.max(0.64, _v0.y);
  const ozW = fin(m.y) ? oySim * S : _v0.z;
  const exW = oxW + dx * rangeW;
  const ezW = ozW + dz * rangeW;

  // Beat 1: ratchet toss recoil + rim pulse
  if (sid != null) {
    if (typeof k.recoil === 'function') k.recoil(sid, 'w', 0.45);
    if (typeof k.pulseRim === 'function') k.pulseRim(sid, PAL.w.midHex, 1.0, 0.18);
  }

  // Beat 2: authoritative corridor telegraph flash (700 x 70 px)
  if (typeof k.line === 'function') {
    k.line(oxSim, oySim, dx, dz, rangeSim, widthSim, PAL.w.midHex, 0.24, 0.15);
  }

  stopActiveWFlight(sid);

  const tickCount = lite ? 6 : 14;
  const seed = hashSeed(oxSim, oySim, 307);

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.032,
    telegraphEnd: 0.080,
    holdStart: 0.015,
    holdEnd: holdDur,
    climaxEnd: holdDur + 0.075,
    sustainEnd: holdDur + flightDur,
    hdrPeak: PAL.w.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      // Beat 1: crisp #FFF2B8 lock-head glint at weapon_tip
      d.muzzleGlint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 3.4,
      });

      // Beat 2: fine serrated nylon-tooth perimeter ticks along the 700 x 70 px corridor
      d.corridorTicks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: tickCount,
        life: 0.26,
        colorA: PAL.w.dark,
        colorB: PAL.w.mid,
        hdr: 1.2,
      });

      // Beat 4a: sleek notched 3D white nylon lance + dark serrated track spine + glowing pawl head
      d.lanceBody = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.0,
        hdrBoost: 1.55,
      });
      d.lanceSpine = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: '#5A6275',
        core: PAL.w.mid,
        fresnelPower: 2.4,
        hdrBoost: 1.15,
      });
      d.pawlHead = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: PAL.w.core,
        core: PAL.w.core,
        fresnelPower: 1.8,
        hdrBoost: PAL.w.hdr,
      });

      // Tight spiral ribbon trailing the zip-tie lance
      d.spiral = ctx.mesh('beam', 'beamHelix', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 6.2,
        hdrBoost: 2.1,
        additive: true,
      });
      d.trail = ctx.trail({
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 5.0,
        hdrBoost: 1.95,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inHold = t < holdDur;
      const flightU = clamp01(remap(t, holdDur, holdDur + flightDur));
      const missU = clamp01(remap(t, holdDur + flightDur, totalDur));
      const aliveAlpha = 1 - missU;

      // Beat 1: lock-head glint at weapon_tip
      if (d.muzzleGlint) {
        if (t <= 0.11) {
          const u = remap(t, 0, 0.11);
          const s = lerp(0.18, 0.56, easeOutExpo(u)) * (1 - 0.3 * beats.holdDip);
          d.muzzleGlint.setPos(oxW, oyW, ozW);
          d.muzzleGlint.mesh.lookAt(ctx.cameraPos);
          d.muzzleGlint.setScale(s);
          d.muzzleGlint.setOpacity(1 - easeInQuad(u));
          d.muzzleGlint.setTime(t);
          d.muzzleGlint.setVisible(true);
        } else {
          d.muzzleGlint.setVisible(false);
        }
      }

      // Beat 2: serrated nylon-tooth perimeter ticks along left/right edges of 70px lane
      if (d.corridorTicks) {
        const tickFade = t <= 0.24 ? (smoothstep(0, 0.03, t) * (1 - smoothstep(0.10, 0.24, t))) : 0;
        const perpX = -dz;
        const perpZ = dx;
        for (let i = 0; i < tickCount; i += 1) {
          if (tickFade <= 0.02) {
            d.corridorTicks.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const side = (i & 1) === 0 ? 1 : -1;
          const pairIdx = Math.floor(i / 2);
          const pairTotal = Math.max(1, Math.floor(tickCount / 2));
          const f = (pairIdx + 0.5) / pairTotal;
          const px = oxW + dx * (rangeW * f) + perpX * side * halfW;
          const pz = ozW + dz * (rangeW * f) + perpZ * side * halfW;
          const isTooth = (pairIdx & 1) === 0;
          const col = isTooth ? PAL.w.midHex : PAL.w.darkHex;
          d.corridorTicks.setInstance(i, px, 0.06, pz, 0, yaw + side * 0.35, 0, 0.07 * tickFade, 0.03, 0.16 * tickFade, col, isTooth ? 1.25 : 0.8);
        }
      }

      // Head world position along flight
      const headDist = inHold ? 0.18 * (1 - 0.4 * beats.holdDip) : rangeW * flightU;
      const hx = oxW + dx * headDist;
      const hy = oyW;
      const hz = ozW + dz * headDist;
      const lanceLen = inHold ? 0.65 : 1.05;

      // Sleek notched 3D white nylon lance
      if (d.lanceBody) {
        if (aliveAlpha <= 0.02) {
          d.lanceBody.setVisible(false);
        } else {
          d.lanceBody.setPos(hx - dx * lanceLen * 0.45, hy, hz - dz * lanceLen * 0.45);
          d.lanceBody.setRot(0, yaw, 0);
          d.lanceBody.setScale(0.16 * aliveAlpha, 0.065 * aliveAlpha, lanceLen * aliveAlpha);
          d.lanceBody.setOpacity(aliveAlpha);
          d.lanceBody.setDissolve(missU);
          d.lanceBody.setHdr(lerp(1.55, 0.5, missU));
          d.lanceBody.setTime(t);
          d.lanceBody.setVisible(true);
        }
      }

      // Serrated dark track spine (#282C38) along top of nylon strap
      if (d.lanceSpine) {
        if (aliveAlpha <= 0.02) {
          d.lanceSpine.setVisible(false);
        } else {
          d.lanceSpine.setPos(hx - dx * lanceLen * 0.48, hy + 0.045, hz - dz * lanceLen * 0.48);
          d.lanceSpine.setRot(0, yaw, 0);
          d.lanceSpine.setScale(0.08 * aliveAlpha, 0.045 * aliveAlpha, lanceLen * 0.86 * aliveAlpha);
          d.lanceSpine.setOpacity(aliveAlpha * 0.95);
          d.lanceSpine.setDissolve(missU);
          d.lanceSpine.setTime(t);
          d.lanceSpine.setVisible(true);
        }
      }

      // Locking pawl head (#FFF2B8 2.5x)
      if (d.pawlHead) {
        if (aliveAlpha <= 0.02) {
          d.pawlHead.setVisible(false);
        } else {
          d.pawlHead.setPos(hx, hy, hz);
          d.pawlHead.setRot(0, yaw, t * 3.0);
          d.pawlHead.setScale(0.24 * aliveAlpha, 0.16 * aliveAlpha, 0.24 * aliveAlpha);
          d.pawlHead.setOpacity(aliveAlpha);
          d.pawlHead.setDissolve(missU);
          d.pawlHead.setHdr(PAL.w.hdr * aliveAlpha);
          d.pawlHead.setTime(t);
          d.pawlHead.setVisible(true);
        }
      }

      // Tight spiral ribbon trailing the zip-tie lance
      if (d.spiral) {
        if (inHold || aliveAlpha <= 0.02) {
          d.spiral.setVisible(false);
        } else {
          const spiralLen = Math.min(1.65, headDist + 0.25);
          d.spiral.setPos(hx - dx * spiralLen, hy, hz - dz * spiralLen);
          d.spiral.setRot(0, yaw, t * 12.0);
          d.spiral.setScale(0.42 * aliveAlpha, 0.42 * aliveAlpha, spiralLen);
          d.spiral.setProgress(1.0);
          d.spiral.setOpacity(aliveAlpha * 0.85);
          d.spiral.setDissolve(missU);
          d.spiral.setHdr(2.0 * aliveAlpha);
          d.spiral.setTime(t);
          d.spiral.setVisible(true);
        }
      }

      // Analytical ribbon trail behind lance
      if (d.trail) {
        if (inHold || aliveAlpha <= 0.02) {
          d.trail.setVisible(false);
        } else {
          populateSegmentTrail(
            d.trail,
            oxW, oyW, ozW,
            exW, oyW, ezW,
            Math.max(0, flightU - 0.28),
            flightU,
            lite ? 8 : 12,
            0.22 * aliveAlpha,
            ctx.cameraPos,
          );
          d.trail.setOpacity(aliveAlpha * 0.82);
          d.trail.setDissolve(missU);
          d.trail.setTime(t);
        }
      }
    },
    onDispose() {
      if (sid != null && _activeWFlight.get(sid) === handle) {
        _activeWFlight.delete(sid);
      }
    },
  });

  if (sid != null && handle) {
    _activeWFlight.set(sid, handle);
  }
  return true;
}

function spawnWZipCinch(k, m, xSim, ySim, targetId) {
  if (!k || typeof k.spawnEffect !== 'function') return;
  const lite = !!k.lite;

  // Cancel active zip-tie flight for this caster so lance stops at impact
  if (m && m.sid != null) stopActiveWFlight(m.sid);

  let hx = fin(xSim) ? xSim * S : 0;
  let hz = fin(ySim) ? ySim * S : 0;
  if (targetId != null) {
    safeSocketPos(k, targetId, 'feet', _v0, hx, 0.04, hz);
    hx = _v0.x;
    hz = _v0.z;
    if (typeof k.pulseRim === 'function') k.pulseRim(targetId, PAL.w.coreHex, 1.4, 0.24);
  }

  const holdDur = 0.050; // 50ms ratchet-cinch snap
  const rootDur = 0.90;  // 900ms authoritative root duration
  const afterDur = 0.38; // 900ms -> +380ms plastic tail snap & shard burst
  const totalDur = rootDur + afterDur;
  const seed = hashSeed(hx * 100, hz * 100, 317);

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: holdDur,
    climaxEnd: holdDur + 0.08,
    sustainEnd: rootDur,
    hdrPeak: PAL.w.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      d.firedLock = false;
      d.firedSnap = false;

      // Beat 3 climax: 2-frame #FFF2B8 (2.5x) buckle-lock flash
      d.lockFlash = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 2.8,
      });

      // Beat 4: 3 progressive helical nylon spline cinch coils around lower legs (y = 0.15..0.65u)
      const coilCount = lite ? 2 : 3;
      for (let i = 0; i < coilCount; i += 1) {
        d[W_COIL_KEYS[i]] = ctx.mesh('beam', 'beamHelix', {
          dark: PAL.w.dark,
          mid: PAL.w.mid,
          core: PAL.w.core,
          scrollSpeed: 1.6 + i * 0.4,
          hdrBoost: i === 1 ? PAL.w.hdr : 1.75,
          additive: false,
        });
      }

      // Ground contact shadow (DEPTH_FADE_GLSL base seam)
      d.groundShadow = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.w.dark,
        mid: '#3D4456',
        inner: PAL.w.mid,
        core: PAL.w.core,
        swirlTwist: 1.2,
        spinSpeed: 0.8,
        hdrBoost: 1.05,
        additive: false,
      });

      // Protruding angled plastic zip-tie buckle + vibrating ratchet tail
      d.buckle = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.0,
        hdrBoost: 2.1,
      });
      d.tailStrap = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.2,
        hdrBoost: 1.35,
      });

      // Beat 5: 6 seeded curved #FFFFFF / #282C38 plastic shards snapping off at 900ms
      d.snapShards = ctx.burstInstanced('shard', {
        origin: { x: hx, y: 0.40, z: hz },
        count: 6,
        speedMin: 2.2,
        speedMax: 4.8,
        upMin: 1.4,
        upMax: 3.4,
        scaleMin: 0.18,
        scaleMax: 0.30,
        aspectX: 0.42,
        aspectY: 2.1,
        aspectZ: 0.25,
        gravity: 9.8,
        drag: 2.0,
        floorClamp: true,
        delay: rootDur,
        life: afterDur,
        colorA: PAL.w.mid,
        colorB: PAL.w.dark,
        hdr: 1.65,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < holdDur - 0.015) d.firedLock = false;

      // Track live rooted target position if available
      let cx = hx;
      let cz = hz;
      if (targetId != null) {
        safeSocketPos(k, targetId, 'feet', _v0, hx, 0.04, hz);
        cx = _v0.x;
        cz = _v0.z;
      }

      // Beat 3 climax one-shot at t = 50ms ratchet-cinch lock
      if (!d.firedLock && t >= holdDur && t <= holdDur + 0.12) {
        d.firedLock = true;
        if (typeof k.bloomPulse === 'function') k.bloomPulse(0.42, 0.15);
        if (typeof k.lightWorld === 'function') k.lightWorld(cx, 0.55, cz, PAL.w.coreHex, 8, 0.20);
      }

      const afterU = clamp01(remap(t, rootDur, totalDur));
      const rootAlpha = 1 - afterU;

      // Ratchet-cinch radius contraction during 50ms holdDip -> tight ankle cinch
      const cinchU = easeOutExpo(remap(t, 0, holdDur));
      const rad = lerp(0.88, 0.44, cinchU) * (1 - 0.14 * beats.holdDip);

      // 2-frame #FFF2B8 (2.5x) buckle-lock flash
      if (d.lockFlash) {
        if (t >= holdDur && t <= holdDur + 0.18) {
          const u = remap(t, holdDur, holdDur + 0.18);
          d.lockFlash.setPos(cx, 0.42, cz);
          d.lockFlash.mesh.lookAt(ctx.cameraPos);
          d.lockFlash.setScale(lerp(0.38, 1.35, easeOutExpo(u)));
          d.lockFlash.setOpacity(1 - easeInQuad(u));
          d.lockFlash.setTime(t);
          d.lockFlash.setVisible(true);
        } else {
          d.lockFlash.setVisible(false);
        }
      }

      // 3 progressive helical spline cinch bands around lower legs (y = 0.15..0.65u)
      const coilCount = lite ? 2 : 3;
      const ratchetTick = Math.floor(Math.max(0, t - holdDur) * 18);
      const tickBuzz = (ratchetTick & 1) === 0 ? 0.015 : -0.015;
      for (let i = 0; i < coilCount; i += 1) {
        const coil = d[W_COIL_KEYS[i]];
        if (!coil) continue;
        if (rootAlpha <= 0.02) {
          coil.setVisible(false);
          continue;
        }
        const coilProg = clamp01(remap(t, i * 0.018, holdDur + 0.06 + i * 0.03));
        const yBase = 0.15 + i * 0.14;
        const coilHeight = 0.22;
        const rScale = (rad * (1.02 - i * 0.06) + tickBuzz) / 0.30;
        const spinZ = i * 2.094 + cinchU * 1.4;
        // Rx(-HALF_PI) tilts +Z helix upright to +Y; Rz spins cleanly around vertical axis
        coil.setPos(cx, yBase, cz);
        coil.setRot(-HALF_PI, 0, spinZ);
        coil.setScale(rScale, rScale, coilHeight);
        coil.setProgress(coilProg);
        coil.setOpacity(rootAlpha * 0.94);
        coil.setDissolve(afterU);
        coil.setHdr(lerp(i === 1 ? PAL.w.hdr : 1.7, 0.55, afterU));
        coil.setTime(t);
        coil.setVisible(true);
      }

      // Ground contact shadow ring (DEPTH_FADE_GLSL base seam)
      if (d.groundShadow) {
        if (rootAlpha <= 0.02) {
          d.groundShadow.setVisible(false);
        } else {
          const gs = rad * 1.65;
          d.groundShadow.setPos(cx, 0.045, cz);
          d.groundShadow.setScale(gs, 1.0, gs);
          d.groundShadow.setOpacity(rootAlpha * 0.72);
          d.groundShadow.setDissolve(afterU);
          d.groundShadow.setTime(t);
          d.groundShadow.setVisible(true);
        }
      }

      // Buckle block + protruding angled plastic zip-tie tail vibrating on ratchet ticks
      const tailAng = 0.56; // ~32 deg protrusion angle
      const bx = cx + Math.cos(tailAng) * (rad + 0.04);
      const bz = cz + Math.sin(tailAng) * (rad + 0.04);
      if (d.buckle) {
        if (rootAlpha <= 0.02) {
          d.buckle.setVisible(false);
        } else {
          d.buckle.setPos(bx, 0.42, bz);
          d.buckle.setRot(0, -tailAng, 0);
          d.buckle.setScale(0.18 * rootAlpha, 0.15 * rootAlpha, 0.18 * rootAlpha);
          d.buckle.setOpacity(rootAlpha);
          d.buckle.setDissolve(afterU);
          d.buckle.setHdr(t < holdDur + 0.12 ? PAL.w.hdr : 1.5);
          d.buckle.setTime(t);
          d.buckle.setVisible(true);
        }
      }

      if (d.tailStrap) {
        if (afterU > 0.35) {
          d.tailStrap.setVisible(false);
        } else {
          // Tail vibrates on ratchet notches during root, then snaps cleanly outward at t = 900ms
          const snapFly = afterU > 0 ? easeOutQuad(afterU / 0.35) : 0;
          const vib = afterU > 0 ? 0 : Math.sin(ratchetTick * 2.1) * 0.09;
          const tx = bx + Math.cos(tailAng) * (0.28 + snapFly * 0.75);
          const ty = 0.46 + 0.14 + snapFly * 0.45 - snapFly * snapFly * 0.3;
          const tz = bz + Math.sin(tailAng) * (0.28 + snapFly * 0.75);
          d.tailStrap.setPos(tx, ty, tz);
          d.tailStrap.setRot(0.35 + snapFly * 3.2, -tailAng + vib, 0.42 + vib);
          d.tailStrap.setScale(0.56 * (1 - snapFly * 0.4), 0.045, 0.10);
          d.tailStrap.setOpacity(1 - snapFly);
          d.tailStrap.setDissolve(snapFly);
          d.tailStrap.setTime(t);
          d.tailStrap.setVisible(true);
        }
      }
    },
  });
}

// =============================================================================
// 4. E — Static Shock (Stepped Fractal Arcs, Self Circle + 2500ms Shield)
// =============================================================================

function spawnEShield(k, sid, fallbackX, fallbackZ) {
  if (!k || typeof k.spawnEffect !== 'function' || sid == null) return;
  const prev = _activeEShield.get(sid);
  if (prev && prev.isAlive()) prev.stop();

  const lite = !!k.lite;
  const shieldDur = 2.50; // 2500ms shield
  const fadeDur = 0.35;   // shield end + 350ms aftermath
  const totalDur = shieldDur + fadeDur;
  const shieldArcCount = lite ? 1 : 2;
  const seed = hashSeed(fallbackX * 100, fallbackZ * 100, 419);

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: shieldDur,
    hdrPeak: PAL.e.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      // Faceted ionized copper-gold cage dome with DEPTH_FADE_GLSL floor seam
      d.dome = ctx.mesh('dome', 'energyDome', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.35,
        contactWidth: 0.60,
        hdrBoost: 1.55,
      });
      // Copper harness belt sigil around chest
      d.belt = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 1.6,
      });
      // Crawling 24fps static arcs hugging the dome surface
      d.crawl0 = ctx.lightning({
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 5.5,
        hdrBoost: 2.35,
      });
      d.crawl1 = shieldArcCount >= 2
        ? ctx.lightning({
          dark: PAL.e.dark,
          mid: PAL.e.mid,
          core: PAL.e.core,
          scrollSpeed: 6.2,
          hdrBoost: 2.35,
        })
        : null;
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      safeSocketPos(k, sid, 'feet', _v0, fallbackX, 0.04, fallbackZ);
      const px = _v0.x;
      const pz = _v0.z;
      const afterU = clamp01(remap(t, shieldDur, totalDur));
      const popIn = easeOutBack(clamp01(remap(t, 0, 0.14)));
      const alpha = (1 - afterU) * clamp01(popIn);
      const domeR = 0.98 * (0.85 + 0.15 * popIn);

      if (d.dome) {
        if (alpha <= 0.01) {
          d.dome.setVisible(false);
        } else {
          d.dome.setPos(px, 0.04, pz);
          d.dome.setRot(0, t * 0.45, 0);
          d.dome.setScale(domeR, 1.58 * (0.88 + 0.12 * popIn), domeR);
          d.dome.setOpacity(alpha * 0.78);
          d.dome.setDissolve(afterU);
          d.dome.setHdr(lerp(1.55 + 0.65 * beats.climax, 0.4, afterU));
          d.dome.setTime(t);
          d.dome.setVisible(true);
        }
      }

      if (d.belt) {
        if (alpha <= 0.02) {
          d.belt.setVisible(false);
        } else {
          d.belt.setPos(px, 0.07, pz);
          d.belt.setRot(-HALF_PI, 0, t * 1.4);
          d.belt.setScale(domeR * 2.15);
          d.belt.setOpacity(alpha * 0.58);
          d.belt.setTime(t);
          d.belt.setVisible(true);
        }
      }

      // Crawling 24fps static arcs on the shield shell
      const step24 = Math.floor(t * 24);
      for (let i = 0; i < shieldArcCount; i += 1) {
        const arc = i === 0 ? d.crawl0 : d.crawl1;
        if (!arc) continue;
        if (alpha <= 0.04) {
          arc.setVisible(false);
          continue;
        }
        const a0 = (step24 * 0.85 + i * PI) % TAU;
        const a1 = a0 + 1.95;
        _v1.set(px + Math.cos(a0) * (domeR * 0.96), 0.25 + hash01(seed, step24 + i * 7) * 0.55, pz + Math.sin(a0) * (domeR * 0.96));
        _v2.set(px + Math.cos(a1) * (domeR * 0.92), 0.85 + hash01(seed, step24 + i * 13 + 3) * 0.62, pz + Math.sin(a1) * (domeR * 0.92));
        _lOpts.seed = step24Seed(seed, t, 20 + i);
        _lOpts.jitter = 0.22;
        _lOpts.widthStart = 0.095 * alpha;
        _lOpts.widthEnd = 0.04 * alpha;
        _lOpts.archY = 0.26;
        arc.update(_v1, _v2, _lOpts);
        arc.setOpacity(alpha * 0.85);
        arc.setHdr(2.35 * alpha);
        arc.setTime(t);
      }
    },
    onDispose() {
      if (_activeEShield.get(sid) === handle) {
        _activeEShield.delete(sid);
      }
    },
  });

  if (handle) _activeEShield.set(sid, handle);
}

function castEStaticShock(k, m) {
  if (!k || typeof k.spawnEffect !== 'function') return false;
  const lite = !!k.lite;
  const sid = m.sid;
  const me = typeof k.me === 'function' ? k.me(m) : { x: 0, y: 0 };
  const cxSim = fin(m.x) ? m.x : me.x;
  const cySim = fin(m.y) ? m.y : me.y;
  const radSim = fin(m.r) && m.r > 0 ? m.r : 260;
  const delaySec = fin(m.delay) && m.delay > 0 ? Math.max(0.08, m.delay * 0.001) : 0.25;
  const radW = radSim * S;
  const cxW = cxSim * S;
  const czW = cySim * S;

  // Beat 1: copper harness charge recoil + Fresnel rim pulse
  if (sid != null) {
    if (typeof k.recoil === 'function') k.recoil(sid, 'e', 0.42);
    if (typeof k.pulseRim === 'function') k.pulseRim(sid, PAL.e.midHex, 1.3, 0.30);
  }

  const holdStart = Math.max(0.06, delaySec - 0.060); // 60ms static hair-raise hiss hold
  const zigCount = lite ? 8 : 16;
  const seed = hashSeed(cxSim, cySim, 401);

  k.spawnEffect({
    dur: delaySec + 0.04,
    buildupEnd: Math.min(0.11, holdStart),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delaySec,
    climaxEnd: delaySec + 0.04,
    sustainEnd: delaySec + 0.04,
    hdrPeak: PAL.e.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      // Beat 1: copper harness oscilloscope corona around chest
      d.harness = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 3.2,
      });
      // Beat 2: jagged zigzag high-voltage perimeter markers on exact 260px (2.6u) circle
      d.zigMarks = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: zigCount,
        life: delaySec + 0.02,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: 1.55,
      });
      // Beat 3a: 60ms static hair-raise hiss pulls tiny harness sparks sharply inward
      d.suction = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: cxW, y: 0.92, z: czW },
        count: lite ? 8 : 14,
        radius: radW * 0.92,
        height: 0.75,
        speed: 4.5,
        scaleMin: 0.14,
        scaleMax: 0.26,
        delay: Math.max(0, holdStart - 0.07),
        life: delaySec - Math.max(0, holdStart - 0.07) + 0.02,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      safeSocketPos(k, sid, 'chest', _v0, cxW, 0.96, czW);
      const px = _v0.x;
      const py = _v0.y;
      const pz = _v0.z;
      if (d.suction) d.suction.setOrigin(px, py, pz);

      const clearAlpha = 1 - smoothstep(delaySec - 0.02, delaySec + 0.03, t);

      if (d.harness) {
        const hs = lerp(0.55, 1.35, beats.anticipation) * (1 - 0.35 * beats.holdDip);
        d.harness.setPos(px, py, pz);
        d.harness.mesh.lookAt(ctx.cameraPos);
        d.harness.setScale(hs);
        d.harness.setOpacity(clamp01((0.35 + 0.65 * beats.anticipation) * clearAlpha));
        d.harness.setTime(t);
        d.harness.setVisible(clearAlpha > 0.02);
      }

      if (d.zigMarks) {
        const step24 = Math.floor(t * 24);
        for (let i = 0; i < zigCount; i += 1) {
          if (clearAlpha <= 0.02) {
            d.zigMarks.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const ang = (i / zigCount) * TAU + (step24 & 1) * 0.04;
          const zigR = radW * (1 - 0.08 * beats.holdDip);
          const mx = cxW + Math.cos(ang) * zigR;
          const mz = czW + Math.sin(ang) * zigR;
          const slant = (i & 1) === 0 ? 0.42 : -0.42;
          const sz = 0.24 * clearAlpha;
          d.zigMarks.setInstance(i, mx, 0.14, mz, HALF_PI, -ang + slant, 0, sz * 0.45, sz * 1.65, sz * 0.35, PAL.e.midHex, 1.55);
        }
      }
    },
  });

  // Return false so router.js preserves authoritative telegraph.js circle and calls e.land() at exact t = 250ms
  return false;
}

function landEStaticShock(k, m, xSim, ySim) {
  if (!k || typeof k.spawnEffect !== 'function') return;
  const lite = !!k.lite;
  const sid = m ? m.sid : null;
  const cxW = fin(xSim) ? xSim * S : 0;
  const czW = fin(ySim) ? ySim * S : 0;
  const radW = (m && fin(m.r) && m.r > 0 ? m.r : 260) * S;

  // Spawn persistent 2500ms spark-shield dome tracking Cabler
  if (sid != null) {
    spawnEShield(k, sid, cxW, czW);
  }

  const arcCount = lite ? 4 : 8;
  const dischargeDur = 0.45; // 0.25 -> 0.70s radial arc sustain
  const aftermathDur = 0.45; // discharge + 450ms cooling aftermath
  const totalDur = dischargeDur + aftermathDur;
  const seed = hashSeed(cxW * 100, czW * 100, 409);

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.012,
    climaxEnd: 0.095,
    sustainEnd: dischargeDur,
    hdrPeak: PAL.e.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      d.firedClimax = false;

      // Beat 3b climax: 2-frame #FFFFFF (2.7x) ionized flash + burst crown
      d.flashSigil = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 4.5,
      });
      d.flashDome = ctx.mesh('dome', 'domeHalf', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 1.7,
        contactWidth: 0.55,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Beat 4: 8 pooled 24fps radial lightning strips from chest to exact 2.6u perimeter
      for (let i = 0; i < arcCount; i += 1) {
        d[E_ARC_KEYS[i]] = ctx.lightning({
          dark: PAL.e.dark,
          mid: PAL.e.mid,
          core: PAL.e.core,
          scrollSpeed: 6.4,
          hdrBoost: PAL.e.hdr,
        });
      }

      // Dark #382C08 floor static scorch under-trace eroding cleanly in Beat 5
      d.scorch = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.mid,
        core: PAL.e.core,
        swirlTwist: 1.1,
        spinSpeed: 1.4,
        serration: 0.32,
        hdrBoost: 1.45,
        additive: false,
      });

      // Beat 5: 14 seeded drifting ozone sparks cooling #FFE875 -> #382C08
      d.ozoneSparks = ctx.burstInstanced('glint', {
        origin: { x: cxW, y: 0.45, z: czW },
        count: lite ? 7 : 14,
        spreadRadius: radW * 0.55,
        speedMin: 1.2,
        speedMax: 3.6,
        upMin: 0.8,
        upMax: 2.4,
        scaleMin: 0.14,
        scaleMax: 0.28,
        gravity: -0.45, // light ionized ozone drift
        drag: 2.4,
        floorClamp: false,
        delay: 0.04,
        life: totalDur - 0.06,
        colorA: PAL.e.mid,
        colorB: PAL.e.dark,
        hdr: 2.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < 0.005) d.firedClimax = false;

      // One-shot Beat 3b climax cues at exact t = 0 (250ms post-cast)
      if (!d.firedClimax && t <= 0.10) {
        d.firedClimax = true;
        if (typeof k.bloomPulse === 'function') k.bloomPulse(0.50, 0.20);
        triggerPost(k, cxW, 0.95, czW, 0.28, PAL.e.mid, PAL.e.core, 0.34, 0.24, 0.26, 0.12, 0, 0);
        if (typeof k.shake === 'function') k.shake(0.10);
        if (typeof k.lightWorld === 'function') k.lightWorld(cxW, 1.10, czW, PAL.e.midHex, 13, 0.28);
      }

      // Live chest origin during initial burst, then anchored to blast center
      safeSocketPos(k, sid, 'chest', _v0, cxW, 0.96, czW);
      const ox = t < 0.18 ? _v0.x : cxW;
      const oy = t < 0.18 ? Math.max(0.75, _v0.y) : 0.96;
      const oz = t < 0.18 ? _v0.z : czW;

      // 2-frame #FFFFFF (2.7x) ionized flash
      if (d.flashSigil) {
        if (t <= 0.20) {
          const u = remap(t, 0, 0.20);
          d.flashSigil.setPos(cxW, 0.12, czW);
          d.flashSigil.setRot(-HALF_PI, 0, t * 4.0);
          d.flashSigil.setScale(lerp(radW * 0.45, radW * 2.05, easeOutExpo(u)));
          d.flashSigil.setOpacity(1 - easeInQuad(u));
          d.flashSigil.setTime(t);
          d.flashSigil.setVisible(true);
        } else {
          d.flashSigil.setVisible(false);
        }
      }

      if (d.flashDome) {
        if (t <= 0.22) {
          const u = remap(t, 0, 0.22);
          const sc = lerp(0.55, radW * 1.02, easeOutExpo(u));
          d.flashDome.setPos(cxW, 0.04, czW);
          d.flashDome.setScale(sc, sc * 0.65, sc);
          d.flashDome.setOpacity((1 - easeInQuad(u)) * 0.85);
          d.flashDome.setDissolve(u * 0.8);
          d.flashDome.setHdr(PAL.e.hdr * (1 - u * 0.5));
          d.flashDome.setTime(t);
          d.flashDome.setVisible(true);
        } else {
          d.flashDome.setVisible(false);
        }
      }

      // Beat 4: 8 pooled 24fps radial lightning strips branching chest -> 2.6u perimeter
      const arcFade = 1 - smoothstep(0.28, dischargeDur + 0.08, t);
      const extendU = easeOutExpo(clamp01(t / 0.065));
      for (let i = 0; i < arcCount; i += 1) {
        const arc = d[E_ARC_KEYS[i]];
        if (!arc) continue;
        if (arcFade <= 0.02) {
          arc.setVisible(false);
          continue;
        }
        const baseAng = (i / arcCount) * TAU + (hash01(seed, i) - 0.5) * 0.28;
        const rReach = radW * lerp(0.84, 1.0, hash01(seed, i + 31)) * extendU;
        _v1.set(ox, oy, oz);
        _v2.set(cxW + Math.cos(baseAng) * rReach, 0.10, czW + Math.sin(baseAng) * rReach);
        _lOpts.seed = step24Seed(seed, t, i);
        _lOpts.jitter = 0.34 * (0.65 + 0.35 * beats.climax);
        _lOpts.widthStart = (0.16 + 0.06 * beats.climax) * arcFade;
        _lOpts.widthEnd = 0.045 * arcFade;
        _lOpts.archY = 0.28 * (1 - 0.4 * extendU);
        arc.update(_v1, _v2, _lOpts);
        arc.setOpacity(arcFade);
        arc.setDissolve(1 - arcFade);
        arc.setHdr(lerp(1.4, PAL.e.hdr, arcFade));
        arc.setTime(t);
      }

      // Floor static scorch under-trace fading smoothly to 0.0
      if (d.scorch) {
        const afterU = clamp01(remap(t, 0.20, totalDur));
        const scAlpha = (1 - afterU) * 0.78;
        if (scAlpha <= 0.01) {
          d.scorch.setVisible(false);
        } else {
          d.scorch.setPos(cxW, 0.048, czW);
          d.scorch.setScale(radW * 1.02, 1.0, radW * 1.02);
          d.scorch.setOpacity(scAlpha);
          d.scorch.setDissolve(afterU);
          d.scorch.setHdr(lerp(1.55, 0.35, afterU));
          d.scorch.setTime(t);
          d.scorch.setVisible(true);
        }
      }
    },
  });
}

function spawnEHitSlow(k, m) {
  if (!k || typeof k.spawnEffect !== 'function' || m.id == null) return;
  safeSocketPos(k, m.id, 'chest', _v0, 0, 0.85, 0);
  const hx = _v0.x;
  const hy = _v0.y;
  const hz = _v0.z;
  if (typeof k.pulseRim === 'function') k.pulseRim(m.id, PAL.e.midHex, 1.4, 0.25);

  k.spawnEffect({
    dur: 0.32,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0,
    holdEnd: 0.012,
    climaxEnd: 0.09,
    sustainEnd: 0.18,
    hdrPeak: PAL.e.hdr,
    seed: hashSeed(hx * 100, hz * 100, 431),
    onInit(ctx) {
      ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        count: k.lite ? 4 : 8,
        speedMin: 1.8,
        speedMax: 4.5,
        upMin: 0.6,
        upMax: 2.2,
        scaleMin: 0.14,
        scaleMax: 0.26,
        gravity: 3.5,
        drag: 3.2,
        life: 0.28,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.2,
      });
    },
  });
}

// =============================================================================
// 5. R — Live Wire (Stepped Fractal Arcs, Champion Grapple + Tesla Rail + Stun)
// =============================================================================

function spawnRLiveWireArrival(k, targetId, axW, azW, seed) {
  if (!k || typeof k.spawnEffect !== 'function') return;
  const lite = !!k.lite;
  const stunDur = 0.90;    // 900ms stun cage
  const smokeDur = 0.85;   // +850ms melted insulation smoke aftermath
  const totalDur = Math.max(stunDur, smokeDur) + 0.18;

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.012,
    climaxEnd: 0.11,
    sustainEnd: stunDur,
    hdrPeak: PAL.r.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      d.firedSlam = false;

      // Arrival radial cyan-white electric slam wave + upright burst collar
      d.slamWave = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.copper,
        core: PAL.r.core,
        swirlTwist: 1.8,
        spinSpeed: 2.8,
        serration: 0.30,
        hdrBoost: PAL.r.hdr,
      });
      d.slamCrown = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Beat 4b: 900ms crackling cyan busbar stun cage around target head & chest
      d.stunRingHead = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.r.mid,
        secondary: PAL.r.copper,
        core: PAL.r.core,
        spinDir: 3.4,
      });
      d.stunCage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 2.0,
        contactWidth: 0.50,
        hdrBoost: 2.1,
      });
      // 3 orbiting high-voltage sparks locked around stunned target's head & chest
      d.stunOrbs = ctx.swarmInstanced('glint', {
        mode: 'orbit',
        origin: { x: axW, y: 1.05, z: azW },
        count: 3,
        radius: 0.62,
        height: 0.58,
        speed: 6.8,
        scaleMin: 0.22,
        scaleMax: 0.30,
        delay: 0,
        life: stunDur,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.8,
      });

      // Beat 5: melted dark insulation smoke (#0C283B, DEPTH_FADE_GLSL floor fade)
      d.smoke0 = ctx.mesh('smoke', 'plane', {
        shadow: PAL.r.dark,
        lit: PAL.r.smokeLit,
        softRange: 0.85,
      });
      d.smoke1 = !lite
        ? ctx.mesh('smoke', 'plane', {
          shadow: PAL.r.dark,
          lit: '#1A3B52',
          softRange: 0.90,
        })
        : null;

      // 18 seeded cyan-copper sparks erupting from arrival slam
      d.sparks = ctx.burstInstanced('shard', {
        origin: { x: axW, y: 0.65, z: azW },
        count: lite ? 8 : 18,
        speedMin: 2.4,
        speedMax: 7.2,
        upMin: 1.6,
        upMax: 4.8,
        scaleMin: 0.16,
        scaleMax: 0.32,
        aspectX: 0.40,
        aspectY: 2.2,
        aspectZ: 0.40,
        gravity: 8.8,
        drag: 2.1,
        floorClamp: true,
        delay: 0,
        life: 0.80,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: PAL.r.hdr,
      });
      // Copper busbar fleck accents
      d.copperGlints = !lite
        ? ctx.burstInstanced('glint', {
          origin: { x: axW, y: 0.72, z: azW },
          count: 8,
          speedMin: 2.0,
          speedMax: 5.5,
          upMin: 1.2,
          upMax: 3.6,
          scaleMin: 0.16,
          scaleMax: 0.28,
          gravity: 5.0,
          drag: 2.8,
          delay: 0.02,
          life: 0.55,
          colorA: PAL.r.copper,
          colorB: PAL.r.core,
          hdr: 2.4,
        })
        : null;
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < 0.005) d.firedSlam = false;

      // Live target coordinates for stun cage tracking
      let tx = axW;
      let tz = azW;
      let headY = 1.68;
      if (targetId != null) {
        safeSocketPos(k, targetId, 'feet', _v0, axW, 0.04, azW);
        tx = _v0.x;
        tz = _v0.z;
        safeSocketPos(k, targetId, 'head', _v1, tx, 1.68, tz);
        headY = Math.max(1.35, _v1.y + 0.18);
      }
      if (d.stunOrbs) d.stunOrbs.setOrigin(tx, headY - 0.55, tz);

      // Beat 3b climax: 3-frame electric cyan-gold arrival slam (clamped off under reducedMotion)
      if (!d.firedSlam && t <= 0.10) {
        d.firedSlam = true;
        if (typeof k.bloomPulse === 'function') k.bloomPulse(0.55, 0.25);
        triggerPost(k, tx, 1.0, tz, 0.36, PAL.r.mid, PAL.r.core, 0.48, 0.28, 0.40, 0.44, 1.0, 0.052);
        if (typeof k.shake === 'function') k.shake(0.16);
        if (typeof k.lightWorld === 'function') k.lightWorld(tx, 1.15, tz, PAL.r.midHex, 16, 0.36);
        if (targetId != null && typeof k.pulseRim === 'function') {
          k.pulseRim(targetId, PAL.r.coreHex, 2.0, 0.30);
        }
      }

      // Radial shockwave + crater scorch
      if (d.slamWave) {
        const uWave = clamp01(t / 0.68);
        if (uWave >= 0.99) {
          d.slamWave.setVisible(false);
        } else {
          const rNow = lerp(0.55, 2.25, easeOutExpo(uWave));
          d.slamWave.setPos(axW, 0.055, azW);
          d.slamWave.setScale(rNow, 1.0, rNow);
          d.slamWave.setOpacity((1 - uWave) * 0.92);
          d.slamWave.setDissolve(smoothstep(0.25, 1.0, uWave));
          d.slamWave.setHdr(lerp(PAL.r.hdr, 0.4, uWave));
          d.slamWave.setTime(t);
          d.slamWave.setVisible(true);
        }
      }

      if (d.slamCrown) {
        if (t <= 0.24) {
          const u = remap(t, 0, 0.24);
          const sc = lerp(0.42, 1.85, easeOutExpo(u));
          d.slamCrown.setPos(axW, 0.42 + u * 0.48, azW);
          d.slamCrown.setRot(HALF_PI, t * 4.5, 0);
          d.slamCrown.setScale(sc);
          d.slamCrown.setOpacity(1 - easeInQuad(u));
          d.slamCrown.setDissolve(u * 0.85);
          d.slamCrown.setHdr(PAL.r.hdr * (1 - u * 0.5));
          d.slamCrown.setTime(t);
          d.slamCrown.setVisible(true);
        } else {
          d.slamCrown.setVisible(false);
        }
      }

      // 900ms stun cage + crackling cyan busbar ring around head & chest
      const stunFade = t < stunDur ? (1 - smoothstep(stunDur - 0.14, stunDur, t)) : 0;
      if (d.stunRingHead) {
        if (stunFade <= 0.02) {
          d.stunRingHead.setVisible(false);
        } else {
          d.stunRingHead.setPos(tx, headY, tz);
          d.stunRingHead.setRot(-HALF_PI, 0, t * 5.2);
          d.stunRingHead.setScale(1.12 * (0.88 + 0.12 * Math.sin(t * 24.0)));
          d.stunRingHead.setOpacity(stunFade * 0.92);
          d.stunRingHead.setTime(t);
          d.stunRingHead.setVisible(true);
        }
      }

      if (d.stunCage) {
        if (stunFade <= 0.02) {
          d.stunCage.setVisible(false);
        } else {
          const step24 = Math.floor(t * 24);
          const jitterRot = (hash01(seed, step24) - 0.5) * 0.08;
          d.stunCage.setPos(tx, 0.06, tz);
          d.stunCage.setRot(0, t * 1.1 + jitterRot, 0);
          d.stunCage.setScale(0.95, 1.52, 0.95);
          d.stunCage.setOpacity(stunFade * 0.72);
          d.stunCage.setDissolve(1 - stunFade);
          d.stunCage.setHdr(lerp(1.2, 2.2, stunFade));
          d.stunCage.setTime(t);
          d.stunCage.setVisible(true);
        }
      }

      // Beat 5: melted dark insulation smoke curling upward from arrival crater
      const smokeU = clamp01(t / smokeDur);
      const smokeEnv = smoothstep(0.0, 0.16, smokeU) * (1 - smoothstep(0.48, 1.0, smokeU));
      if (d.smoke0) {
        if (smokeEnv <= 0.01) {
          d.smoke0.setVisible(false);
        } else {
          const sc0 = lerp(0.85, 2.45, easeOutQuad(smokeU));
          d.smoke0.setPos(axW - 0.15, 0.35 + smokeU * 1.45, azW + 0.12);
          d.smoke0.mesh.lookAt(ctx.cameraPos);
          d.smoke0.setScale(sc0);
          d.smoke0.setOpacity(smokeEnv * 0.72);
          d.smoke0.setDissolve(smoothstep(0.45, 1.0, smokeU));
          d.smoke0.setVisible(true);
        }
      }
      if (d.smoke1) {
        const smokeU1 = clamp01((t - 0.08) / (smokeDur - 0.08));
        const smokeEnv1 = smoothstep(0.0, 0.18, smokeU1) * (1 - smoothstep(0.45, 1.0, smokeU1));
        if (smokeEnv1 <= 0.01 || t < 0.08) {
          d.smoke1.setVisible(false);
        } else {
          const sc1 = lerp(0.65, 2.05, easeOutQuad(smokeU1));
          d.smoke1.setPos(axW + 0.28, 0.42 + smokeU1 * 1.65, azW - 0.18);
          d.smoke1.mesh.lookAt(ctx.cameraPos);
          d.smoke1.setScale(sc1);
          d.smoke1.setOpacity(smokeEnv1 * 0.62);
          d.smoke1.setDissolve(smoothstep(0.42, 1.0, smokeU1));
          d.smoke1.setVisible(true);
        }
      }
    },
  });
}

function castRLiveWire(k, m) {
  if (!k || typeof k.spawnEffect !== 'function') return true;
  const lite = !!k.lite;
  const sid = m.sid;
  const tid = m.tid != null ? m.tid : (m.id != null ? m.id : null);
  const me = typeof k.me === 'function' ? k.me(m) : { x: 0, y: 0 };
  const x0Sim = fin(m.x0) ? m.x0 : me.x;
  const y0Sim = fin(m.y0) ? m.y0 : me.y;
  const txSim = fin(m.ax) ? m.ax : (fin(m.x1) ? m.x1 : (fin(m.x) ? m.x : x0Sim + 560));
  const tySim = fin(m.ay) ? m.ay : (fin(m.y1) ? m.y1 : (fin(m.y) ? m.y : y0Sim));
  const destXSim = fin(m.x1) ? m.x1 : txSim;
  const destYSim = fin(m.y1) ? m.y1 : tySim;

  const oxW = x0Sim * S;
  const ozW = y0Sim * S;
  const txW0 = txSim * S;
  const tzW0 = tySim * S;
  const destXW = destXSim * S;
  const destZW = destYSim * S;

  const hookDistPx = Math.max(40, Math.hypot(txSim - x0Sim, tySim - y0Sim));
  const ux = (txSim - x0Sim) / hookDistPx;
  const uy = (tySim - y0Sim) / hookDistPx;
  const yaw = Math.atan2(ux, uy);

  const tLatchStart = Math.max(0.085, Math.min(0.32, hookDistPx / 2600));
  const latchHold = 0.085; // 85ms high-voltage latch compression
  const tReelStart = tLatchStart + latchHold;
  const reelDistPx = Math.max(30, Math.hypot(destXSim - x0Sim, destYSim - y0Sim));
  const reelDur = fin(m.swingMs) && m.swingMs > 40
    ? m.swingMs * 0.001
    : Math.max(0.14, Math.min(0.40, reelDistPx / 2200));
  const tArrive = tReelStart + reelDur;
  const railFadeDur = 0.24;
  const totalDur = tArrive + railFadeDur;
  const crossedWall = !!m.phase || hookDistPx > 260;

  // Beat 1: 85ms high-voltage busbar slam anticipation
  if (sid != null) {
    if (typeof k.recoil === 'function') k.recoil(sid, 'r', 0.65);
    if (typeof k.pulseRim === 'function') k.pulseRim(sid, PAL.r.midHex, 1.6, 0.35);
    _passiveCableUntil.set(sid, nowSec() + tArrive + 3.0);
  }

  // Beat 2: authoritative corridor telegraph flash (<= 750px, width 70px)
  if (typeof k.line === 'function') {
    k.line(x0Sim, y0Sim, ux, uy, Math.min(750, hookDistPx), 70, PAL.r.midHex, tReelStart, 0.22);
  }

  const prevR = sid != null ? _activeRReel.get(sid) : null;
  if (prevR && prevR.handle && prevR.handle.isAlive()) prevR.handle.stop();

  const railCount = lite ? 2 : 3;
  const chevCount = lite ? 5 : 10;
  const seed = hashSeed(txSim, tySim, 503);
  const rec = { handle: null, arriveFired: false };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.085,
    telegraphEnd: tLatchStart,
    holdStart: tLatchStart,
    holdEnd: tReelStart,
    climaxEnd: tArrive + 0.09,
    sustainEnd: tArrive,
    hdrPeak: PAL.r.hdr,
    seed,
    onInit(ctx) {
      const d = ctx.data;
      d.firedLatch = false;
      d.firedWallTear = false;
      d.firedArrive = false;

      // Beat 1: exposed copper-cyan busbar harpoon + spiral corona at weapon_tip
      d.harpoonBar = ctx.mesh('solid', 'box', {
        dark: PAL.r.dark,
        mid: PAL.r.copper,
        core: PAL.r.core,
        fresnelPower: 1.9,
        hdrBoost: 2.3,
      });
      d.harpoonTip = ctx.mesh('solid', 'shard', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.8,
        hdrBoost: PAL.r.hdr,
      });
      d.muzzleCorona = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.r.mid,
        secondary: PAL.r.copper,
        core: PAL.r.core,
        spinDir: 4.0,
      });

      // Beat 2: flashing cyan high-voltage warning chevrons along 70px corridor
      d.warnChevs = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: chevCount,
        life: tReelStart + 0.05,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 1.85,
      });

      // Beat 3a & 4a: primary cyan-white high-voltage conduit beam + 3 braided 24fps Tesla-arc rails
      d.conduit = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 7.5,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });
      for (let i = 0; i < railCount; i += 1) {
        d[R_RAIL_KEYS[i]] = ctx.lightning({
          dark: PAL.r.dark,
          mid: i === 2 ? PAL.r.copper : PAL.r.mid,
          core: PAL.r.core,
          scrollSpeed: 7.0 + i * 0.8,
          hdrBoost: PAL.r.hdr,
        });
      }

      // Sleek electric slipstream ribbon around Cabler during 2200 px/s reel
      d.slipstream = ctx.mesh('ribbon', 'coneWedge', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 6.5,
        hdrBoost: 2.4,
        additive: true,
      });
      d.reelTrail = ctx.trail({
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 6.0,
        hdrBoost: 2.5,
      });

      // Wall-cross vertical cyan-gold insulation-tear spark sheet
      d.wallTear = crossedWall
        ? ctx.mesh('ribbon', 'arcRibbon', {
          dark: PAL.r.dark,
          mid: PAL.r.mid,
          core: PAL.r.core,
          scrollSpeed: 5.5,
          hdrBoost: 2.6,
          additive: true,
        })
        : null;
      d.wallTearSparks = crossedWall
        ? ctx.burstInstanced('glint', {
          origin: { x: (oxW + destXW) * 0.5, y: 0.95, z: (ozW + destZW) * 0.5 },
          count: lite ? 5 : 10,
          speedMin: 2.0,
          speedMax: 5.6,
          upMin: 1.4,
          upMax: 4.2,
          scaleMin: 0.16,
          scaleMax: 0.30,
          gravity: 5.5,
          drag: 2.5,
          delay: tReelStart + reelDur * 0.45,
          life: 0.32,
          colorA: PAL.r.copper,
          colorB: PAL.r.mid,
          hdr: 2.5,
        })
        : null;
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < tLatchStart - 0.02) d.firedLatch = false;
      if (t < tArrive - 0.02) {
        d.firedArrive = false;
        rec.arriveFired = false;
      }

      // Track live target chest if available, else initial target position
      safeSocketPos(k, tid, 'chest', _v2, txW0, 0.96, tzW0);
      const tgtX = _v2.x;
      const tgtY = Math.max(0.75, _v2.y);
      const tgtZ = _v2.z;

      // Analytic Cabler position along reel + live socket preference
      const reelU = clamp01(remap(t, tReelStart, tArrive));
      const anaX = lerp(oxW, destXW, reelU);
      const anaZ = lerp(ozW, destZW, reelU);
      safeSocketPos(k, sid, 'weapon_tip', _v0, anaX, 0.92, anaZ);
      const useLive = t < tReelStart || Math.hypot(_v0.x - oxW, _v0.z - ozW) > 0.25;
      const srcX = useLive ? _v0.x : anaX;
      const srcY = useLive ? Math.max(0.68, _v0.y) : 0.92;
      const srcZ = useLive ? _v0.z : anaZ;

      const curDx = tgtX - srcX;
      const curDz = tgtZ - srcZ;
      const curDist = Math.hypot(curDx, curDz);
      const curYaw = curDist > 1e-4 ? Math.atan2(curDx, curDz) : yaw;

      // Latch hold one-shot flash on target chest
      if (!d.firedLatch && t >= tLatchStart && t <= tLatchStart + 0.12) {
        d.firedLatch = true;
        if (typeof k.lightWorld === 'function') k.lightWorld(tgtX, tgtY, tgtZ, PAL.r.midHex, 10, 0.18);
        if (tid != null && typeof k.pulseRim === 'function') k.pulseRim(tid, PAL.r.midHex, 1.5, 0.25);
      }

      // Arrival Climax one-shot: trigger 3-frame slam + 900ms stun cage + melted insulation smoke
      if (!d.firedArrive && t >= tArrive && t <= tArrive + 0.14) {
        d.firedArrive = true;
        rec.arriveFired = true;
        spawnRLiveWireArrival(k, tid, tgtX, tgtZ, seed + 17);
      }

      // Beat 1: muzzle corona around weapon_tip
      if (d.muzzleCorona) {
        if (t <= tReelStart) {
          const u = remap(t, 0, tReelStart);
          const s = lerp(0.32, 1.05, easeOutExpo(Math.min(1, u * 2.2))) * (1 - 0.3 * beats.holdDip);
          d.muzzleCorona.setPos(srcX, srcY, srcZ);
          d.muzzleCorona.mesh.lookAt(ctx.cameraPos);
          d.muzzleCorona.setScale(s);
          d.muzzleCorona.setOpacity(1 - smoothstep(0.65, 1.0, u));
          d.muzzleCorona.setTime(t);
          d.muzzleCorona.setVisible(true);
        } else {
          d.muzzleCorona.setVisible(false);
        }
      }

      // Beat 2: flashing cyan high-voltage warning chevrons along corridor
      if (d.warnChevs) {
        const warnFade = t < tReelStart ? (1 - smoothstep(tLatchStart, tReelStart, t)) : 0;
        const flashWave = (Math.floor(t * 18) & 1) === 0 ? 1.0 : 0.45;
        const perpX = -uy;
        const perpZ = ux;
        for (let i = 0; i < chevCount; i += 1) {
          if (warnFade <= 0.02) {
            d.warnChevs.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const side = (i & 1) === 0 ? 1 : -1;
          const rank = Math.floor(i / 2);
          const ranks = Math.max(1, Math.floor(chevCount / 2));
          const f = (rank + 0.5) / ranks;
          const px = oxW + ux * (hookDistPx * S * f) + perpX * side * 0.34;
          const pz = ozW + uy * (hookDistPx * S * f) + perpZ * side * 0.34;
          const cs = 0.22 * warnFade * flashWave;
          d.warnChevs.setInstance(i, px, 0.08, pz, HALF_PI, yaw + side * 0.35, 0, cs * 0.55, cs * 1.8, cs * 0.35, PAL.r.midHex, 2.0);
        }
      }

      // Harpoon busbar flight (0 -> tLatchStart) then clamped on target chest (tLatchStart -> tArrive)
      const railAfterU = clamp01(remap(t, tArrive, totalDur));
      const railAlpha = 1 - railAfterU;
      const hookFlightU = easeOutQuad(clamp01(remap(t, 0, tLatchStart)));
      const tipX = t < tLatchStart ? lerp(srcX, tgtX, hookFlightU) : tgtX;
      const tipY = t < tLatchStart ? lerp(srcY, tgtY, hookFlightU) : tgtY;
      const tipZ = t < tLatchStart ? lerp(srcZ, tgtZ, hookFlightU) : tgtZ;

      if (d.harpoonBar) {
        if (railAlpha <= 0.02) {
          d.harpoonBar.setVisible(false);
        } else {
          const hs = (t >= tLatchStart && t < tReelStart ? 1.0 - 0.22 * beats.holdDip : 1.0) * railAlpha;
          d.harpoonBar.setPos(tipX, tipY, tipZ);
          d.harpoonBar.setRot(0, curYaw, 0);
          d.harpoonBar.setScale(0.14 * hs, 0.14 * hs, 0.58 * hs);
          d.harpoonBar.setOpacity(railAlpha);
          d.harpoonBar.setDissolve(railAfterU);
          d.harpoonBar.setHdr(2.3 * railAlpha);
          d.harpoonBar.setTime(t);
          d.harpoonBar.setVisible(true);
        }
      }

      if (d.harpoonTip) {
        if (railAlpha <= 0.02) {
          d.harpoonTip.setVisible(false);
        } else {
          const hs = railAlpha * (1 + 0.25 * beats.climax);
          d.harpoonTip.setPos(tipX + Math.sin(curYaw) * 0.26, tipY, tipZ + Math.cos(curYaw) * 0.26);
          d.harpoonTip.setRot(HALF_PI, curYaw, 0);
          d.harpoonTip.setScale(0.26 * hs, 0.42 * hs, 0.26 * hs);
          d.harpoonTip.setOpacity(railAlpha);
          d.harpoonTip.setDissolve(railAfterU);
          d.harpoonTip.setHdr(PAL.r.hdr * railAlpha);
          d.harpoonTip.setTime(t);
          d.harpoonTip.setVisible(true);
        }
      }

      // Primary taut cyan-white conduit beam bridging weapon_tip -> harpoon/target
      const segLen = Math.hypot(tipX - srcX, tipZ - srcZ);
      if (d.conduit) {
        if (railAlpha <= 0.02 || segLen < 0.12) {
          d.conduit.setVisible(false);
        } else {
          const rad = (t >= tReelStart ? 0.45 : 0.26) * (1 - 0.28 * beats.holdDip) * railAlpha;
          d.conduit.setPos(srcX, srcY, srcZ);
          d.conduit.setRot(0, curYaw, 0);
          d.conduit.setScale(rad, rad, segLen);
          d.conduit.setProgress(1.0);
          d.conduit.setOpacity(railAlpha * (t >= tLatchStart ? 0.92 : 0.65));
          d.conduit.setDissolve(railAfterU);
          d.conduit.setHdr(PAL.r.hdr * railAlpha);
          d.conduit.setTime(t);
          d.conduit.setVisible(true);
        }
      }

      // 3 braided 24fps stepped fractal Tesla-arc rail channels
      for (let i = 0; i < railCount; i += 1) {
        const rail = d[R_RAIL_KEYS[i]];
        if (!rail) continue;
        if (railAlpha <= 0.02 || segLen < 0.12) {
          rail.setVisible(false);
          continue;
        }
        const activeBoost = t >= tLatchStart ? 1.0 : 0.58;
        const holdClamp = t >= tLatchStart && t < tReelStart ? (1 - 0.45 * beats.holdDip) : 1.0;
        const sideOff = (i - 1) * 0.14;
        const px = -Math.cos(curYaw) * sideOff;
        const pz = Math.sin(curYaw) * sideOff;
        _v1.set(srcX + px, srcY + (i === 1 ? 0.08 : -0.04), srcZ + pz);
        _v3.set(tipX + px * 0.5, tipY, tipZ + pz * 0.5);
        _lOpts.seed = step24Seed(seed, t, 40 + i);
        _lOpts.jitter = (0.28 + i * 0.09) * activeBoost * holdClamp;
        _lOpts.widthStart = (i === 0 ? 0.18 : 0.12) * railAlpha * activeBoost;
        _lOpts.widthEnd = (i === 0 ? 0.14 : 0.07) * railAlpha * activeBoost;
        _lOpts.archY = (i - 1) * 0.18 * holdClamp;
        rail.update(_v1, _v3, _lOpts);
        rail.setOpacity(railAlpha * activeBoost);
        rail.setDissolve(railAfterU);
        rail.setHdr(PAL.r.hdr * railAlpha);
        rail.setTime(t);
      }

      // Electric slipstream ribbon around Cabler during high-speed reel
      const inReel = t >= tReelStart && t <= tArrive + 0.08;
      if (d.slipstream) {
        if (!inReel) {
          d.slipstream.setVisible(false);
        } else {
          const slipFade = t <= tArrive ? 1.0 : 1 - remap(t, tArrive, tArrive + 0.08);
          d.slipstream.setPos(srcX, srcY, srcZ);
          d.slipstream.setRot(0, curYaw + PI, 0);
          d.slipstream.setScale(1.15 * slipFade, 0.72 * slipFade, 1.85 * slipFade);
          d.slipstream.setOpacity(slipFade * 0.85);
          d.slipstream.setHdr(2.5 * slipFade);
          d.slipstream.setTime(t);
          d.slipstream.setVisible(true);
        }
      }

      if (d.reelTrail) {
        if (t < tReelStart || railAlpha <= 0.02) {
          d.reelTrail.setVisible(false);
        } else {
          populateSegmentTrail(
            d.reelTrail,
            oxW, 0.92, ozW,
            destXW, 0.92, destZW,
            Math.max(0, reelU - 0.55),
            reelU,
            lite ? 8 : 14,
            0.42 * railAlpha,
            ctx.cameraPos,
          );
          d.reelTrail.setOpacity(railAlpha * 0.88);
          d.reelTrail.setDissolve(railAfterU);
          d.reelTrail.setTime(t);
        }
      }

      // Wall-cross vertical cyan-gold insulation-tear spark sheet at midpoint
      if (d.wallTear) {
        const tearStart = tReelStart + reelDur * 0.36;
        const tearEnd = tearStart + 0.24;
        if (t >= tearStart && t <= tearEnd) {
          const uTear = remap(t, tearStart, tearEnd);
          const mx = (oxW + destXW) * 0.5;
          const mz = (ozW + destZW) * 0.5;
          d.wallTear.setPos(mx, 0.85, mz);
          d.wallTear.setRot(HALF_PI, yaw, 0);
          d.wallTear.setScale(lerp(0.65, 1.55, easeOutExpo(uTear)), 0.95, 1.25);
          d.wallTear.setOpacity(1 - easeInQuad(uTear));
          d.wallTear.setDissolve(uTear * 0.8);
          d.wallTear.setHdr(2.6 * (1 - uTear * 0.4));
          d.wallTear.setTime(t);
          d.wallTear.setVisible(true);
        } else {
          d.wallTear.setVisible(false);
        }
      }
    },
    onDispose() {
      if (sid != null && _activeRReel.get(sid) === rec) {
        _activeRReel.delete(sid);
      }
    },
  });

  rec.handle = handle;
  if (sid != null && handle) {
    _activeRReel.set(sid, rec);
  }
  return true;
}

function landRLiveWire(k, m, xSim, ySim) {
  if (!k || typeof k.spawnEffect !== 'function') return;
  const tid = m && m.tid != null ? m.tid : (m && m.id != null ? m.id : null);
  const axW = fin(xSim) ? xSim * S : 0;
  const azW = fin(ySim) ? ySim * S : 0;
  spawnRLiveWireArrival(k, tid, axW, azW, hashSeed(axW * 100, azW * 100, 521));
}

// =============================================================================
// Exported Champion Skill Contract (`cabler`)
// =============================================================================

export default {
  atk: {
    upgraded: true,
    topology: 'Angular Cone',
    fire(k, a, fromPos, toPos) {
      return fireAA(k, a, fromPos, toPos);
    },
    hit(k, a, hitPos) {
      hitAA(k, a, hitPos);
    },
  },

  q: {
    upgraded: true,
    topology: 'Catenary Chains',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'grappleMiss') return castQGrappleMiss(k, m);
      if (m.k === 'hit') {
        spawnQSwingHit(k, m);
        return true;
      }
      if (m.k === 'grappleEnd') return true;
      return castQGrapple(k, m);
    },
    land(k, m, x, y) {
      landQGrapple(k, m, x, y);
    },
  },

  w: {
    upgraded: true,
    topology: 'Spline Tendrils',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'hit') {
        const targetId = m.id != null ? m.id : null;
        if (targetId != null) {
          safeSocketPos(k, targetId, 'feet', _v0, 0, 0.04, 0);
          spawnWZipCinch(k, m, _v0.x / S, _v0.z / S, targetId);
        } else if (fin(m.x, m.y)) {
          spawnWZipCinch(k, m, m.x, m.y, null);
        }
        return true;
      }
      if (m.k === 'proj' || !m.k) return castWZipTie(k, m);
      return false;
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      const targetId = m && m.id != null ? m.id : null;
      spawnWZipCinch(k, m, x, y, targetId);
    },
  },

  e: {
    upgraded: true,
    topology: 'Stepped Fractal Arcs',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'hit') {
        spawnEHitSlow(k, m);
        return true;
      }
      if (m.k === 'buff') {
        const me = typeof k.me === 'function' ? k.me(m) : { x: 0, y: 0 };
        spawnEShield(k, m.sid, me.x * S, me.y * S);
        return true;
      }
      // Run Beat 1-3a anticipation & 60ms static hair-raise hold, returning false so
      // router.js preserves authoritative telegraph.js circle and calls e.land() at 250ms
      return castEStaticShock(k, m);
    },
    land(k, m, x, y) {
      landEStaticShock(k, m, x, y);
    },
  },

  r: {
    upgraded: true,
    topology: 'Stepped Fractal Arcs',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'grappleEnd') {
        const rec = m.sid != null ? _activeRReel.get(m.sid) : null;
        if (rec && m.why && m.why !== 'done' && rec.handle && rec.handle.isAlive()) {
          rec.handle.stop();
        }
        return true;
      }
      if (m.k === 'hit') {
        const rec = m.sid != null ? _activeRReel.get(m.sid) : null;
        if (rec && rec.arriveFired) return true;
        if (rec) rec.arriveFired = true;
        const targetId = m.id != null ? m.id : (m.tid != null ? m.tid : null);
        safeSocketPos(k, targetId, 'feet', _v0, fin(m.x) ? m.x * S : 0, 0.04, fin(m.y) ? m.y * S : 0);
        spawnRLiveWireArrival(k, targetId, _v0.x, _v0.z, hashSeed(_v0.x * 100, _v0.z * 100, 541));
        return true;
      }
      return castRLiveWire(k, m);
    },
    land(k, m, x, y) {
      landRLiveWire(k, m, x, y);
    },
  },
};

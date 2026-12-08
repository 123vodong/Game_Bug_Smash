/**
 * Three.js AAA 3D VFX module for Arch (`arch` — the Software Architect).
 *
 * Implements all 9 locked programmer-office architecture topologies across base (Ground)
 * and Cloud Migration (`flight`) stances plus `flight` / `ccBreak` state transitions:
 *  - AA           (`Linear Rail`)                : Faceted UML class-box prism + architecture connector line
 *  - Q (Ground)   (`Architectural Drop`)         : Monolith Drop — brutalist legacy-monolith server tower
 *  - Q (Flight)   (`Architectural Drop`)         : Bombard — 3-shell microservice-pod mortar cluster
 *  - W (Ground)   (`Linear Rail`)                : Event Bus — articulated 3-car pub/sub message-queue transit pod
 *  - W (Flight)   (`Fault-Line Rupture`)         : Carpet Run — 6-crater domino microservice carpet-bomb trench
 *  - E (Ground)   (`Stepped Fractal Arcs`)       : Circuit Breaker — 24fps dielectric coil shield + +30% MS ribbons
 *  - E (Flight)   (`Architectural Drop`)         : Server Crash — plummeting 42U BSOD cloud-rack + 700ms stun
 *  - R (Ground)   (`Curved Refractive Dome/Wall`): Cloud Migration — stratospheric server-cloud platform + altitude stencil
 *  - R (Flight)   (`Fault-Line Rupture`)         : Land — 300px tectonic violet-orange touchdown rupture + 50% slow
 *
 * Zero per-frame heap allocations, deterministic seeded RNG only (zero Math.random()),
 * selective HDR bloom strictly on hot cores (> 1.05), depth-softened shaders, and
 * scrubbable analytical 5-beat timelines compatible with evaluateAt(t) and reducedMotion.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInCubic,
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
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const FLIGHT_Y = 2.4;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#1E143B', mid: '#8A6CFF', core: '#F2F0FF',
    hexDark: 0x1e143b, hexMid: 0x8a6cff, hexCore: 0xf2f0ff, peak: 2.1,
  },
  qGround: {
    dark: '#1A1038', mid: '#8A6CFF', core: '#FFFFFF',
    hexDark: 0x1a1038, hexMid: 0x8a6cff, hexCore: 0xffffff, peak: 2.9,
  },
  qFlight: {
    dark: '#221847', mid: '#C6B3FF', core: '#FFFFFF',
    hexDark: 0x221847, hexMid: 0xc6b3ff, hexCore: 0xffffff, peak: 2.7,
  },
  wGround: {
    dark: '#1D1540', mid: '#B7A2FF', core: '#FFFFFF',
    hexDark: 0x1d1540, hexMid: 0xb7a2ff, hexCore: 0xffffff, peak: 2.6,
  },
  wFlight: {
    dark: '#21174A', mid: '#C6B3FF', core: '#FFFFFF',
    hexDark: 0x21174a, hexMid: 0xc6b3ff, hexCore: 0xffffff, peak: 2.9,
  },
  eGround: {
    dark: '#241C47', mid: '#E8E8FF', core: '#FFFFFF',
    hexDark: 0x241c47, hexMid: 0xe8e8ff, hexCore: 0xffffff, peak: 2.5,
  },
  eFlight: {
    dark: '#23144A', mid: '#C6B3FF', core: '#FF6E9E', white: '#FFFFFF',
    hexDark: 0x23144a, hexMid: 0xc6b3ff, hexCore: 0xff6e9e, hexWhite: 0xffffff, peak: 2.9,
  },
  rGround: {
    dark: '#19123B', mid: '#8A6CFF', core: '#FFFFFF',
    hexDark: 0x19123b, hexMid: 0x8a6cff, hexCore: 0xffffff, peak: 2.9,
  },
  rFlight: {
    dark: '#361C12', mid: '#FF9E7C', core: '#FFFFFF', accent: '#8A6CFF',
    hexDark: 0x361c12, hexMid: 0xff9e7c, hexCore: 0xffffff, hexAccent: 0x8a6cff, peak: 3.0,
  },
};

// Frozen optical post-processing configs (zero per-frame object allocations)
const IMP_Q_GROUND = Object.freeze({
  dur: 0.34,
  shockwave: 0.26,
  shockDur: 0.30,
  washA: PAL.qGround.mid,
  washB: PAL.qGround.core,
  colorWash: 0.14,
  flash: 0.26,
  chroma: 0.010,
});

const IMP_Q_FLIGHT = Object.freeze({
  dur: 0.22,
  shockwave: 0.16,
  shockDur: 0.20,
  washA: PAL.qFlight.mid,
  washB: PAL.qFlight.core,
  colorWash: 0.10,
  flash: 0.18,
});

const IMP_W_GROUND = Object.freeze({
  dur: 0.20,
  shockwave: 0.12,
  shockDur: 0.18,
  washA: PAL.wGround.mid,
  washB: PAL.wGround.core,
  colorWash: 0.08,
  flash: 0.14,
});

const IMP_W_FLIGHT = Object.freeze({
  dur: 0.32,
  shockwave: 0.18,
  shockDur: 0.24,
  heatHaze: 0.28,
  washA: PAL.wFlight.mid,
  washB: PAL.wFlight.core,
  colorWash: 0.12,
  flash: 0.22,
});

const IMP_E_GROUND = Object.freeze({
  dur: 0.18,
  shockwave: 0.10,
  shockDur: 0.16,
  washA: PAL.eGround.mid,
  washB: PAL.eGround.core,
  colorWash: 0.08,
  flash: 0.16,
});

const IMP_E_FLIGHT = Object.freeze({
  dur: 0.36,
  shockwave: 0.28,
  shockDur: 0.30,
  washA: PAL.eFlight.core,
  washB: PAL.eFlight.white,
  colorWash: 0.18,
  flash: 0.30,
  chroma: 0.016,
  impactFrame: 0.24,
  impactDur: 0.05,
});

const IMP_R_GROUND = Object.freeze({
  dur: 0.36,
  shockwave: 0.22,
  shockDur: 0.32,
  bubbleDistort: 0.16,
  bubbleRadius: 0.28,
  washA: PAL.rGround.mid,
  washB: PAL.rGround.core,
  colorWash: 0.14,
  flash: 0.24,
});

const IMP_R_FLIGHT = Object.freeze({
  dur: 0.42,
  shockwave: 0.34,
  shockDur: 0.36,
  heatHaze: 0.28,
  washA: PAL.rFlight.mid,
  washB: PAL.rFlight.core,
  colorWash: 0.20,
  flash: 0.34,
  chroma: 0.014,
  impactFrame: 0.22,
  impactDur: 0.055,
});

const IMP_FLIGHT_DOWNED = Object.freeze({
  dur: 0.30,
  shockwave: 0.22,
  shockDur: 0.24,
  washA: PAL.eFlight.core,
  washB: PAL.eFlight.white,
  colorWash: 0.16,
  flash: 0.24,
  chroma: 0.015,
  impactFrame: 0.18,
  impactDur: 0.045,
});

// ---------------------------------------------------------------------------
// Pre-Allocated Module-Level Scratch Objects (Zero Per-Frame Heap Allocations)
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _basisPos = new THREE.Vector3();
const _basisDir = new THREE.Vector3();
const _impWorld = new THREE.Vector3();

const _oPos = { x: 0, y: 0, z: 0 };
const _tPos = { x: 0, y: 0, z: 0 };
const _dVec = { x: 0, y: 0, z: 1 };

const _lOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.22,
  widthStart: 0.10,
  widthEnd: 0.05,
  archY: 0,
};

const _impOpts = {
  worldPos: _impWorld,
  dur: 0.28,
  washA: '#8A6CFF',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.26,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.05,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

// Bounded per-caster state maps (zero unbounded growth over long matches)
const _flightActive = new Map(); // sid -> { handle, data, ts, dur }
const _castDedup = new Map();    // `${sid}:${slot}` -> { ts, x, y, data }
const _wRailMem = new Map();     // sid -> { dx, dz, ts }

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

function trimMap(map, limit = 24) {
  if (map.size > limit) map.clear();
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function isFlightStance(k, sid) {
  if (sid != null && k && typeof k.kitTags === 'function') {
    const tags = k.kitTags(sid);
    if (tags && tags.stance === 'flight') return true;
    if (tags && tags.stance === 'base') return false;
  }
  if (sid != null && _flightActive.has(sid)) {
    const rec = _flightActive.get(sid);
    if (rec && rec.handle && rec.handle.isAlive() && !rec.data.ended) return true;
  }
  return false;
}

function triggerImpactPost(k, wx, wy, wz, cfg, scale = 1.0) {
  if (!k || typeof k.impactPost !== 'function' || !cfg) return;
  _impWorld.set(wx, wy, wz);
  _impOpts.worldPos = _impWorld;
  _impOpts.dur = cfg.dur !== undefined ? cfg.dur : 0.28;
  _impOpts.washA = cfg.washA || '#8A6CFF';
  _impOpts.washB = cfg.washB || '#FFFFFF';
  _impOpts.shockwave = (cfg.shockwave || 0) * scale;
  _impOpts.shockDur = cfg.shockDur !== undefined ? cfg.shockDur : _impOpts.dur;
  _impOpts.flash = (cfg.flash || 0) * scale;
  _impOpts.colorWash = (cfg.colorWash || 0) * scale;
  _impOpts.chroma = (cfg.chroma || 0) * scale;
  _impOpts.impactFrame = (cfg.impactFrame || 0) * scale;
  _impOpts.impactDur = cfg.impactDur !== undefined ? cfg.impactDur : 0.05;
  _impOpts.impactMode = cfg.impactMode !== undefined ? cfg.impactMode : 0;
  _impOpts.impactAngle = cfg.impactAngle !== undefined ? cfg.impactAngle : 0;
  _impOpts.heatHaze = (cfg.heatHaze || 0) * scale;
  _impOpts.bubbleDistort = (cfg.bubbleDistort || 0) * scale;
  _impOpts.bubbleRadius = cfg.bubbleRadius || 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
  k.impactPost(_impOpts);
}

function resolveAimDir(k, m, outVec) {
  if (m && fin(m.dx, m.dy)) {
    const len = Math.hypot(m.dx, m.dy);
    if (len > 1e-5) {
      outVec.set(m.dx / len, 0, m.dy / len);
      return outVec;
    }
  }
  if (m && fin(m.a)) {
    outVec.set(Math.cos(m.a), 0, Math.sin(m.a));
    return outVec;
  }
  const basis = k.socketBasis(m && m.sid, 'weapon_tip', _basisPos, _basisDir);
  outVec.set(basis.dir.x, 0, basis.dir.z);
  const len = Math.hypot(outVec.x, outVec.z);
  if (len > 1e-5) {
    outVec.x /= len;
    outVec.z /= len;
  } else {
    outVec.set(1, 0, 0);
  }
  return outVec;
}

/**
 * Scrub-safe deterministic linear trail updater (prevents ring-buffer stretching
 * during pause, reverse scrub, or evaluateAt(t) jumps).
 */
function syncLinearTrail(trail, t, tStart, tEnd, ox, oy, oz, ex, ey, ez, camPos, width, stateObj, key, tailFrac = 0.42) {
  if (!trail) return;
  if (t < tStart) {
    trail.setVisible(false);
    return;
  }
  const dur = Math.max(0.01, tEnd - tStart);
  const clampedT = t > tEnd ? tEnd : t;
  const lastT = stateObj[key];
  const needsRebuild = lastT === undefined || clampedT < lastT - 0.001 || (clampedT - lastT) > 0.07;

  if (needsRebuild) {
    const tailWin = Math.min(0.18, dur * tailFrac);
    const tTail = Math.max(tStart, clampedT - tailWin);
    const steps = 8;
    for (let i = 0; i <= steps; i += 1) {
      const f = i / steps;
      const st = lerp(tTail, clampedT, f);
      const u = clamp01((st - tStart) / dur);
      _v5.set(lerp(ox, ex, u), lerp(oy, ey, u), lerp(oz, ez, u));
      if (i === 0) trail.reset(_v5);
      trail.push(_v5, camPos, width * (0.35 + 0.65 * f));
    }
  } else if (t <= tEnd + 0.025) {
    const u = clamp01((clampedT - tStart) / dur);
    _v5.set(lerp(ox, ex, u), lerp(oy, ey, u), lerp(oz, ez, u));
    trail.push(_v5, camPos, width);
  }
  stateObj[key] = clampedT;
}

function recordCastDedup(sid, slot, x, y, data) {
  const key = `${sid == null ? 'self' : sid}:${slot}`;
  trimMap(_castDedup);
  _castDedup.set(key, { ts: nowMs(), x, y, data });
}

function consumeCastDedup(sid, slot, x, y, maxAgeMs = 1400) {
  const key = `${sid == null ? 'self' : sid}:${slot}`;
  const rec = _castDedup.get(key);
  if (!rec) return null;
  if (nowMs() - rec.ts > maxAgeMs) {
    _castDedup.delete(key);
    return null;
  }
  if (fin(x, y, rec.x, rec.y) && Math.hypot(x - rec.x, y - rec.y) > 220) {
    return null;
  }
  _castDedup.delete(key);
  return rec.data;
}

// ---------------------------------------------------------------------------
// 1. Basic Attack (AA) — UML Class-Box Prism (`Linear Rail`, Ground Only)
// ---------------------------------------------------------------------------
function fireAtk(k, a, fromPos, toPos) {
  // Basic attacks are strictly disabled during Cloud Migration flight
  if (isFlightStance(k, a && a.f)) return false;

  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx = toPos.x;
  const ty = toPos.y;
  const tz = toPos.z;

  const dist = Math.hypot(tx - fx, tz - fz);
  const travelDur = clamp(dist / 15.5, 0.06, 0.38); // 1550 px/s -> 15.5 scene units/s
  const holdEnd = 0.035; // 35ms staff point anticipation
  const flightEnd = holdEnd + travelDur;
  const dur = flightEnd + 0.16;

  k.recoil(a.f, 'atk', 0.32);
  k.pulseRim(a.f, PAL.aa.hexMid, 0.85, 0.12);

  if (!k.vfxPool) return flightEnd;

  const attackerId = a.f;
  const targetId = a.t;

  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.025,
    holdStart: 0.015,
    holdEnd,
    climaxEnd: holdEnd + 0.06,
    sustainEnd: flightEnd,
    hdrPeak: PAL.aa.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.fx = fx; d.fy = fy; d.fz = fz;
      d.tx = tx; d.ty = ty; d.tz = tz;
      d.yaw = Math.atan2(tx - fx, tz - fz);

      // Faceted lavender-white UML class-box prism (0.28 x 0.18 x 0.18 m)
      d.prism = ctx.mesh('solid', 'box', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        fresnelPower: 1.9,
        hdrBoost: 1.65,
      });

      // Dark obsidian wireframe edge cage around the UML class box
      d.frame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.aa.dark,
        mid: PAL.aa.dark,
        core: PAL.aa.mid,
        fresnelPower: 2.6,
        hdrBoost: 0.85,
      });

      // Miniature 3-box UML bracket glint at weapon_tip during 35ms staff point
      d.muzzle = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL.aa.core,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        spinDir: 1.0,
      });

      // Architecture-diagram connector dashed line along travel vector
      d.connector = ctx.mesh('beam', 'beam', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        scrollSpeed: 5.5,
        hdrBoost: 1.35,
      });

      // Crisp ribbon connector trail behind the gliding class-box prism
      d.trail = ctx.trail({
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.75,
      });

      // 3 tiny UML bracket boxes orbiting weapon_tip during wind-up
      _oPos.x = fx; _oPos.y = fy; _oPos.z = fz;
      d.brackets = ctx.swarmInstanced('box', {
        mode: 'custom',
        origin: _oPos,
        count: 3,
        life: holdEnd + 0.08,
        colorA: PAL.aa.mid,
        colorB: PAL.aa.core,
        hdr: 1.45,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (targetId != null && k.ent(targetId)) {
        k.socketPos(targetId, 'chest', _v1);
        d.tx = _v1.x; d.ty = _v1.y; d.tz = _v1.z;
      }
      if (t <= holdEnd && attackerId != null && k.ent(attackerId)) {
        k.socketPos(attackerId, 'weapon_tip', _v0);
        d.fx = _v0.x; d.fy = _v0.y; d.fz = _v0.z;
      }

      const dx = d.tx - d.fx;
      const dy = d.ty - d.fy;
      const dz = d.tz - d.fz;
      const curDist = Math.max(0.05, Math.hypot(dx, dy, dz));
      d.yaw = Math.atan2(dx, dz);

      const uFlight = t <= holdEnd ? 0 : clamp01((t - holdEnd) / travelDur);
      const px = lerp(d.fx, d.tx, uFlight);
      const py = lerp(d.fy, d.ty, uFlight);
      const pz = lerp(d.fz, d.tz, uFlight);

      // Beat 1: miniature 3-box UML bracket glint at weapon_tip
      if (d.muzzle) {
        const mzOp = (1.0 - smoothstep(0.015, holdEnd + 0.06, t)) * 0.95;
        d.muzzle.setVisible(mzOp > 0.01);
        if (mzOp > 0.01) {
          d.muzzle.setPos(d.fx, d.fy, d.fz);
          d.muzzle.mesh.lookAt(ctx.cameraPos);
          const s = 0.22 + 0.24 * easeOutQuad(clamp01(t / (holdEnd + 0.05)));
          d.muzzle.setScale(s, s, 1);
          d.muzzle.setOpacity(mzOp);
          d.muzzle.setTime(t * 2.0);
        }
      }

      if (d.brackets) {
        const bOp = 1.0 - smoothstep(holdEnd * 0.5, holdEnd + 0.05, t);
        for (let i = 0; i < d.brackets.count; i += 1) {
          const off = (i - 1) * 0.14 * (1.0 - 0.5 * clamp01(t / holdEnd));
          const sc = bOp > 0.02 ? 0.055 * bOp : 0;
          d.brackets.setInstance(
            i,
            d.fx + Math.cos(d.yaw) * off,
            d.fy + (i === 1 ? 0.07 : -0.05),
            d.fz - Math.sin(d.yaw) * off,
            0, d.yaw, 0,
            sc * 1.4, sc * 0.85, sc * 0.4,
            i === 1 ? PAL.aa.hexCore : PAL.aa.hexMid,
            i === 1 ? 1.9 : 1.15,
          );
        }
      }

      // Faceted UML class-box prism gliding along connector line
      const inFlight = t >= holdEnd * 0.5 && t <= flightEnd + 0.03;
      const tailFade = 1.0 - smoothstep(flightEnd, dur, t);
      if (d.prism) {
        d.prism.setVisible(inFlight);
        if (inFlight) {
          const pop = easeOutBack(clamp01((t - holdEnd * 0.5) / 0.05));
          d.prism.setPos(px, py, pz);
          d.prism.setRot(0.18 * Math.sin(t * 9.0), d.yaw, t * 2.2);
          d.prism.setScale(0.28 * pop, 0.18 * pop, 0.18 * pop);
          d.prism.setHdr(lerp(1.35, PAL.aa.peak, beats.climax));
          d.prism.setOpacity(tailFade);
          d.prism.setDissolve(beats.aftermath);
          d.prism.setTime(t);
        }
      }
      if (d.frame) {
        d.frame.setVisible(inFlight);
        if (inFlight) {
          d.frame.setPos(px, py - 0.095, pz);
          d.frame.setRot(0.18 * Math.sin(t * 9.0), d.yaw, t * 2.2);
          d.frame.setScale(0.31, 0.21, 0.21);
          d.frame.setOpacity(tailFade * 0.92);
          d.frame.setDissolve(beats.aftermath);
          d.frame.setTime(t);
        }
      }

      // Clean architecture-diagram dashed connector line
      if (d.connector) {
        const dashPulse = 0.55 + 0.45 * Math.sin(t * 42.0);
        const cOp = (t >= holdEnd ? 0.52 * tailFade : 0.30 * beats.anticipation) * dashPulse;
        d.connector.setVisible(cOp > 0.02);
        if (cOp > 0.02) {
          d.connector.setPos(d.fx, d.fy, d.fz);
          _v2.set(px, py, pz);
          d.connector.mesh.lookAt(_v2);
          const segLen = Math.max(0.05, Math.hypot(px - d.fx, py - d.fy, pz - d.fz));
          d.connector.setScale(0.16, 0.16, segLen);
          d.connector.setProgress(1.0);
          d.connector.setDissolve(beats.aftermath);
          d.connector.setOpacity(cOp);
          d.connector.setTime(t);
        }
      }

      // Dynamic connector ribbon trail
      if (d.trail) {
        syncLinearTrail(
          d.trail, t, holdEnd, flightEnd,
          d.fx, d.fy, d.fz, d.tx, d.ty, d.tz,
          ctx.cameraPos, 0.15, d, '_trT', 0.48,
        );
        d.trail.setOpacity(0.75 * tailFade);
        d.trail.setDissolve(beats.aftermath);
        d.trail.setTime(t);
      }
    },
  });

  return flightEnd;
}

function hitAtk(k, a, hitPos) {
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;

  k.lightWorld(hx, hy, hz, PAL.aa.hexMid, 5, 0.14);
  if (!k.vfxPool) return;

  k.spawnEffect({
    dur: 0.30,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.01,
    holdEnd: 0.01,
    climaxEnd: 0.08,
    sustainEnd: 0.18,
    hdrPeak: PAL.aa.peak,
    onInit(ctx) {
      const d = ctx.data;
      // Crisp violet UML node square-pop
      d.nodePop = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL.aa.core,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        spinDir: 0.4,
      });

      // 4 orthogonal connector-arrow flecks dissolving outward along cardinal axes
      _oPos.x = hx; _oPos.y = hy; _oPos.z = hz;
      d.arrows = ctx.swarmInstanced('shard', {
        mode: 'custom',
        origin: _oPos,
        count: 4,
        life: 0.28,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: 1.9,
      });
      d.baseAngle = ctx.rng() * HALF_PI;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / 0.28);
      if (d.nodePop) {
        const s = lerp(0.18, 0.72, easeOutExpo(u));
        const op = (1.0 - smoothstep(0.25, 1.0, u)) * 0.95;
        d.nodePop.setVisible(op > 0.01);
        d.nodePop.setPos(hx, hy, hz);
        d.nodePop.mesh.lookAt(ctx.cameraPos);
        d.nodePop.setScale(s, s, 1);
        d.nodePop.setOpacity(op);
        d.nodePop.setTime(t * 1.4);
      }

      if (d.arrows) {
        const dist = lerp(0.06, 0.62, easeOutCubic(u));
        const sc = 0.14 * (1.0 - smoothstep(0.4, 1.0, u));
        for (let i = 0; i < d.arrows.count; i += 1) {
          const ang = d.baseAngle + i * HALF_PI;
          const ax = hx + Math.cos(ang) * dist;
          const az = hz + Math.sin(ang) * dist;
          d.arrows.setInstance(
            i, ax, hy, az,
            HALF_PI, -ang + HALF_PI, 0,
            sc * 0.55, sc * 1.35, sc * 0.55,
            i % 2 === 0 ? PAL.aa.hexCore : PAL.aa.hexMid,
            lerp(PAL.aa.peak, 0.8, u),
          );
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 2. Q (Ground) — Monolith Drop (`Architectural Drop`, r=170, delay=650ms)
// ---------------------------------------------------------------------------
function fireMonolithClimax(k, wx, wz, xSim, ySim, R, d) {
  if (d && d.climaxFired) return;
  if (d) d.climaxFired = true;
  triggerImpactPost(k, wx, 0.25, wz, IMP_Q_GROUND, 1.0);
  k.bloomPulse(0.52, 0.22);
  k.light(xSim, ySim, 1.1, PAL.qGround.hexMid, 16, 0.35);
  k.shake(0.16);
}

function spawnMonolithDrop(k, m, xSim, ySim, standalone = false) {
  const sid = m && m.sid;
  const R = ((m && m.r) || 170) * S; // 1.70 m authoritative radius
  const delay = standalone ? 0.05 : Math.max(0.25, ((m && m.delay) || 650) / 1000);
  const holdLen = standalone ? 0.05 : 0.085; // 85ms shadow convergence hold
  const holdStart = Math.max(0.02, delay - holdLen);
  const climaxEnd = delay + 0.12;
  const sustainEnd = delay + 0.60; // 650..1250ms
  const dur = delay + 1.25;        // 1900ms total
  const wx = xSim * S;
  const wz = ySim * S;
  const lite = !!k.lite;

  if (!standalone) {
    k.recoil(sid, 'q', 0.55);
    k.pulseRim(sid, PAL.qGround.hexMid, 1.2, 0.35);
  }

  if (!k.vfxPool) {
    fireMonolithClimax(k, wx, wz, xSim, ySim, R, null);
    return null;
  }

  let sharedData = null;

  k.spawnEffect({
    dur,
    buildupEnd: standalone ? 0.01 : 0.18,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.qGround.peak,
    onInit(ctx) {
      const d = ctx.data;
      sharedData = d;
      d.climaxFired = false;

      // Faint violet plumb-line beam from y=7.5m onto target center
      d.plumb = ctx.mesh('beam', 'beam', {
        dark: PAL.qGround.dark,
        mid: PAL.qGround.mid,
        core: PAL.qGround.core,
        scrollSpeed: 3.2,
        hdrBoost: 1.25,
      });

      // Tightening octagonal blueprint drop shadow reticle
      d.shadowSigil = ctx.mesh('sigil', 'plane', {
        style: 0,
        core: PAL.qGround.core,
        primary: PAL.qGround.mid,
        secondary: PAL.qGround.dark,
        spinDir: 0.8,
      });

      // Brutalist obsidian-violet legacy-monolith server tower (dark silhouette, bloom OFF on body)
      d.monolith = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.qGround.dark,
        mid: PAL.qGround.mid,
        core: PAL.qGround.core,
        fresnelPower: 2.6,
        contactWidth: 0.65,
        hdrBoost: 0.92,
      });

      // Illuminated brutalist LED rack-fin architectural cage nested around monolith
      d.rackCage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.qGround.dark,
        mid: PAL.qGround.mid,
        core: PAL.qGround.core,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: 1.15,
      });

      // Horizontal seismic impact ring & radial floor crack disc (exact 1.7m radius)
      d.impactRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.qGround.dark,
        mid: PAL.qGround.mid,
        inner: PAL.qGround.mid,
        hot: PAL.qGround.core,
        swirlTwist: 0.45,
        spinSpeed: 0.45,
        radialSpeed: -1.35,
        serration: 0.34,
        hdrBoost: PAL.qGround.peak,
        additive: true,
      });

      // DEPTH_FADE_GLSL seismic dust collar around embedded monolith
      d.dustCollar = ctx.mesh('smoke', 'plane', {
        shadow: PAL.qGround.dark,
        lit: PAL.qGround.mid,
        softRange: 0.75,
      });

      // 2 radial jagged floor crack fault slabs embedded in the 1.7m circle
      d.crackA = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.qGround.dark,
        mid: PAL.qGround.mid,
        core: PAL.qGround.core,
        fresnelPower: 2.1,
        contactWidth: 0.5,
        hdrBoost: 1.25,
      });
      d.crackB = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.qGround.dark,
        mid: PAL.qGround.mid,
        core: PAL.qGround.core,
        fresnelPower: 2.1,
        contactWidth: 0.5,
        hdrBoost: 1.25,
      });
      d.crackYaw = ctx.rng() * Math.PI;

      // 10 radial concrete-server fin chunks erupting on slam
      _oPos.x = wx; _oPos.y = 0.25; _oPos.z = wz;
      d.chunks = ctx.burstInstanced('debris', {
        origin: _oPos,
        count: lite ? 6 : 10,
        delay,
        life: 0.88,
        spreadRadius: R * 0.45,
        speedMin: 2.4,
        speedMax: 5.4,
        upMin: 2.2,
        upMax: 5.0,
        drag: 1.6,
        gravity: 11.5,
        scaleMin: 0.14,
        scaleMax: 0.28,
        aspectX: 0.8,
        aspectY: 1.45,
        aspectZ: 0.65,
        colorA: PAL.qGround.mid,
        colorB: PAL.qGround.dark,
        hdr: 1.05,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Fire one-shot optical/camera/light impact cues right at slam (t >= delay)
      if (t >= delay && !d.climaxFired && dt > 0) {
        fireMonolithClimax(k, wx, wz, xSim, ySim, R, d);
      }

      // Beat 1: plumb-line beam from y=7.5m onto target center
      if (d.plumb) {
        const pOp = t < delay
          ? smoothstep(0, 0.10, t) * (1.0 - 0.65 * beats.holdDip) * 0.55
          : 0;
        d.plumb.setVisible(pOp > 0.01);
        if (pOp > 0.01) {
          d.plumb.setPos(wx, 7.5, wz);
          d.plumb.setRot(HALF_PI, 0, 0);
          d.plumb.setScale(0.22, 0.22, 7.45);
          d.plumb.setOpacity(pOp);
          d.plumb.setTime(t);
        }
      }

      // Beat 2-3a: tightening octagonal blueprint shadow
      if (d.shadowSigil) {
        const sOp = t < delay
          ? smoothstep(0, 0.12, t) * (1.0 - 0.55 * beats.holdDip) * 0.88
          : (1.0 - smoothstep(delay, delay + 0.18, t)) * 0.6;
        d.shadowSigil.setVisible(sOp > 0.01);
        if (sOp > 0.01) {
          const shrink = t < delay ? lerp(R * 2.15, R * 1.72, clamp01(t / delay)) : R * 2.0;
          d.shadowSigil.setPos(wx, 0.055, wz);
          d.shadowSigil.setRot(-HALF_PI, 0, 0);
          d.shadowSigil.setScale(shrink, shrink, 1);
          d.shadowSigil.setOpacity(sOp);
          d.shadowSigil.setTime(t);
        }
      }

      // Towering brutalist server monolith descent -> 85ms hover stall -> slam -> embed -> erode
      let monoY = 0.02;
      let monoSx = R * 0.88;
      let monoSy = 2.05;
      let monoOp = 1.0;
      let monoHdr = 0.88;

      if (t < holdStart) {
        const uFall = clamp01(t / Math.max(0.01, holdStart));
        monoY = lerp(7.5, 1.35, easeInQuad(uFall));
        monoOp = smoothstep(0.0, 0.12, uFall);
        monoHdr = 0.78;
      } else if (t < delay) {
        // 85ms shadow convergence hover stall at 0.85m above floor
        const uHold = remap(t, holdStart, delay);
        monoY = lerp(1.35, 0.82, smoothstep(0, 0.75, uHold));
        monoSx = R * 0.88 * (1.0 - 0.06 * beats.holdDip);
        monoSy = 2.05 * (1.0 + 0.08 * beats.holdDip);
        monoHdr = lerp(0.85, 0.35, beats.holdDip);
      } else {
        // Slam compression + rebound + embedded sustain + rubble erosion
        const postT = t - delay;
        const slamU = clamp01(postT / 0.05);
        monoY = lerp(0.82, 0.02, easeInCubic(slamU));
        const squash = Math.exp(-postT * 16.0) * Math.sin(postT * 28.0);
        monoSx = R * 0.90 * (1.0 + 0.14 * Math.max(0, 1.0 - postT * 10.0) + 0.05 * squash);
        monoSy = 2.05 * (1.0 - 0.16 * Math.max(0, 1.0 - postT * 10.0) - 0.05 * squash);
        monoY -= beats.aftermath * 0.55;
        monoOp = 1.0 - smoothstep(0.75, 1.0, beats.aftermath);
        monoHdr = lerp(0.95, PAL.qGround.peak, beats.climax * 0.78);
      }

      if (d.monolith) {
        d.monolith.setVisible(monoOp > 0.01);
        if (monoOp > 0.01) {
          d.monolith.setPos(wx, monoY, wz);
          d.monolith.setScale(monoSx, monoSy, monoSx);
          d.monolith.setOpacity(monoOp);
          d.monolith.setDissolve(beats.aftermath);
          d.monolith.setHdr(monoHdr);
          d.monolith.setTime(t);
        }
      }

      if (d.rackCage) {
        d.rackCage.setVisible(monoOp > 0.01);
        if (monoOp > 0.01) {
          d.rackCage.setPos(wx, monoY + 0.05, wz);
          d.rackCage.setScale(monoSx * 1.12, monoSy * 1.48, monoSx * 1.12);
          d.rackCage.setOpacity(monoOp * 0.92);
          d.rackCage.setDissolve(beats.aftermath);
          d.rackCage.setHdr(lerp(1.05, PAL.qGround.peak, beats.climax));
          d.rackCage.setTime(t);
        }
      }

      // Beat 3b-4: horizontal seismic impact ring (exact 1.7m radius)
      if (d.impactRing) {
        const active = t >= delay;
        const postU = active ? clamp01((t - delay) / 0.55) : 0;
        const rOp = active ? (1.0 - smoothstep(0.35, 1.0, postU)) * 0.95 : 0;
        d.impactRing.setVisible(rOp > 0.01);
        if (rOp > 0.01) {
          const rad = R * lerp(0.32, 1.04, easeOutExpo(postU));
          d.impactRing.setPos(wx, 0.08, wz);
          d.impactRing.setScale(rad, 1.0, rad);
          d.impactRing.setOpacity(rOp);
          d.impactRing.setDissolve(smoothstep(0.42, 1.0, postU));
          d.impactRing.setHdr(lerp(PAL.qGround.peak, 1.1, postU));
          d.impactRing.setTime(t);
        }
      }

      // DEPTH_FADE_GLSL seismic dust collar
      if (d.dustCollar) {
        const active = t >= delay;
        const du = active ? clamp01((t - delay) / 1.1) : 0;
        const dOp = active ? smoothstep(0, 0.12, du) * (1.0 - smoothstep(0.55, 1.0, du)) * 0.72 : 0;
        d.dustCollar.setVisible(dOp > 0.01);
        if (dOp > 0.01) {
          const sc = R * lerp(1.25, 2.35, easeOutQuad(du));
          d.dustCollar.setPos(wx, 0.14 + du * 0.25, wz);
          d.dustCollar.setRot(-HALF_PI, du * 0.4, 0);
          d.dustCollar.setScale(sc, sc, 1);
          d.dustCollar.setOpacity(dOp);
          d.dustCollar.setDissolve(smoothstep(0.45, 1.0, du));
        }
      }

      // Radial floor cracks spanning 1.7m circle
      const crackShow = t >= delay && beats.aftermath < 0.98;
      const crackPop = crackShow ? easeOutExpo(clamp01((t - delay) / 0.09)) : 0;
      const crackOp = crackShow ? (1.0 - smoothstep(0.65, 1.0, beats.aftermath)) : 0;
      if (d.crackA) {
        d.crackA.setVisible(crackOp > 0.01);
        if (crackOp > 0.01) {
          d.crackA.setPos(wx, 0.02, wz);
          d.crackA.setRot(0, d.crackYaw, 0);
          d.crackA.setScale(1.15, 0.45 * crackPop, R * 0.96 * crackPop);
          d.crackA.setOpacity(crackOp);
          d.crackA.setDissolve(beats.aftermath);
          d.crackA.setHdr(lerp(1.1, PAL.qGround.peak, beats.climax * 0.7));
          d.crackA.setTime(t);
        }
      }
      if (d.crackB) {
        d.crackB.setVisible(crackOp > 0.01);
        if (crackOp > 0.01) {
          d.crackB.setPos(wx, 0.02, wz);
          d.crackB.setRot(0, d.crackYaw + Math.PI, 0);
          d.crackB.setScale(1.15, 0.45 * crackPop, R * 0.96 * crackPop);
          d.crackB.setOpacity(crackOp);
          d.crackB.setDissolve(beats.aftermath);
          d.crackB.setHdr(lerp(1.1, PAL.qGround.peak, beats.climax * 0.7));
          d.crackB.setTime(t);
        }
      }
    },
  });

  return sharedData;
}

// ---------------------------------------------------------------------------
// 3. Q (Flight) — Bombard (`Architectural Drop`, 3-shell cluster, r=160, 400ms)
// ---------------------------------------------------------------------------
function fireBombardClimax(k, wx, wz, xSim, ySim, d) {
  if (d && d.climaxFired) return;
  if (d) d.climaxFired = true;
  triggerImpactPost(k, wx, 0.25, wz, IMP_Q_FLIGHT, 1.0);
  k.bloomPulse(0.46, 0.14);
  k.light(xSim, ySim, 0.85, PAL.qFlight.hexMid, 12, 0.22);
  k.shake(0.09);
}

function spawnBombard(k, m, xSim, ySim, standalone = false) {
  const sid = m && m.sid;
  const R = ((m && m.r) || 160) * S; // 1.60 m authoritative radius
  const delay = standalone ? 0.05 : Math.max(0.18, ((m && m.delay) || 400) / 1000);
  const holdLen = standalone ? 0.05 : 0.055; // 55ms whistling descent hold
  const holdStart = Math.max(0.02, delay - holdLen);
  const climaxEnd = delay + 0.08;
  const sustainEnd = delay + 0.36; // 400..760ms
  const dur = delay + 0.78;        // 1180ms total
  const wx = xSim * S;
  const wz = ySim * S;
  const lite = !!k.lite;

  if (!standalone) {
    k.recoil(sid, 'q', 0.35);
    k.pulseRim(sid, PAL.qFlight.hexMid, 1.0, 0.22);
  }

  if (!k.vfxPool) {
    fireBombardClimax(k, wx, wz, xSim, ySim, null);
    return null;
  }

  let sharedData = null;

  k.spawnEffect({
    dur,
    buildupEnd: standalone ? 0.01 : 0.11,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.qFlight.peak,
    onInit(ctx) {
      const d = ctx.data;
      sharedData = d;
      d.climaxFired = false;

      // 3 triangular mortar impact coordinates inside exact 1.6m radius
      d.baseAng = ctx.rng() * TWO_PI;
      d.px0 = wx + Math.cos(d.baseAng) * R * 0.44;
      d.pz0 = wz + Math.sin(d.baseAng) * R * 0.44;
      d.px1 = wx + Math.cos(d.baseAng + TWO_PI / 3) * R * 0.44;
      d.pz1 = wz + Math.sin(d.baseAng + TWO_PI / 3) * R * 0.44;
      d.px2 = wx + Math.cos(d.baseAng + (TWO_PI * 2) / 3) * R * 0.44;
      d.pz2 = wz + Math.sin(d.baseAng + (TWO_PI * 2) / 3) * R * 0.44;

      // Triangular 3-dot SDF mortar cluster reticle
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 2,
        core: PAL.qFlight.core,
        primary: PAL.qFlight.mid,
        secondary: PAL.qFlight.dark,
        spinDir: 1.2,
      });

      // 3 streamlined microservice-pod mortar shells + 3 HDR white nose cones (6 box instances)
      _oPos.x = wx; _oPos.y = 4.0; _oPos.z = wz;
      d.pods = ctx.swarmInstanced('box', {
        mode: 'custom',
        origin: _oPos,
        count: 6,
        life: delay + 0.12,
        colorA: PAL.qFlight.mid,
        colorB: PAL.qFlight.core,
        hdr: 1.6,
      });

      // 3 vertical ionized contrail columns anchored in the tri-lobe blast crater
      d.col0 = ctx.mesh('beam', 'beam', {
        dark: PAL.qFlight.dark,
        mid: PAL.qFlight.mid,
        core: PAL.qFlight.core,
        scrollSpeed: 5.0,
        contactWidth: 0.6,
        hdrBoost: 1.9,
      });
      d.col1 = ctx.mesh('beam', 'beam', {
        dark: PAL.qFlight.dark,
        mid: PAL.qFlight.mid,
        core: PAL.qFlight.core,
        scrollSpeed: 5.4,
        contactWidth: 0.6,
        hdrBoost: 1.9,
      });
      d.col2 = ctx.mesh('beam', 'beam', {
        dark: PAL.qFlight.dark,
        mid: PAL.qFlight.mid,
        core: PAL.qFlight.core,
        scrollSpeed: 4.8,
        contactWidth: 0.6,
        hdrBoost: 1.9,
      });

      // Crisp 1.6m tri-lobe blast crater & scorch disc
      d.crater = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.qFlight.dark,
        mid: PAL.qFlight.mid,
        inner: PAL.qFlight.mid,
        hot: PAL.qFlight.core,
        swirlTwist: 0.7,
        spinSpeed: 0.9,
        radialSpeed: -1.1,
        serration: 0.28,
        hdrBoost: PAL.qFlight.peak,
        additive: true,
      });

      // 9 micro-pod shrapnel chips bursting on triple pop
      _oPos.x = wx; _oPos.y = 0.22; _oPos.z = wz;
      d.shrapnel = ctx.burstInstanced('shard', {
        origin: _oPos,
        count: lite ? 6 : 9,
        delay,
        life: 0.62,
        spreadRadius: R * 0.45,
        speedMin: 2.6,
        speedMax: 5.8,
        upMin: 1.8,
        upMax: 4.2,
        drag: 1.9,
        gravity: 10.5,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: PAL.qFlight.core,
        colorB: PAL.qFlight.mid,
        hdr: 1.75,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      if (t >= delay && !d.climaxFired && dt > 0) {
        fireBombardClimax(k, wx, wz, xSim, ySim, d);
      }

      // Beat 2: triangular SDF mortar cluster reticle
      if (d.reticle) {
        const rOp = t < delay
          ? smoothstep(0, 0.08, t) * (1.0 - 0.5 * beats.holdDip) * 0.9
          : (1.0 - smoothstep(delay, delay + 0.12, t)) * 0.65;
        d.reticle.setVisible(rOp > 0.01);
        if (rOp > 0.01) {
          const s = R * lerp(2.05, 1.75, clamp01(t / delay));
          d.reticle.setPos(wx, 0.06, wz);
          d.reticle.setRot(-HALF_PI, 0, 0);
          d.reticle.setScale(s, s, 1);
          d.reticle.setOpacity(rOp);
          d.reticle.setTime(t * 1.6);
        }
      }

      // 3 whistling microservice-pod mortar shells (staggered 15ms triple pop at delay)
      if (d.pods) {
        for (let i = 0; i < 3; i += 1) {
          const impactT = delay + i * 0.015;
          const px = i === 0 ? d.px0 : (i === 1 ? d.px1 : d.px2);
          const pz = i === 0 ? d.pz0 : (i === 1 ? d.pz1 : d.pz2);
          if (t < impactT) {
            const uFall = clamp01(t / Math.max(0.01, impactT));
            const py = lerp(5.4, 0.14, easeInCubic(uFall));
            const appear = smoothstep(0, 0.15, uFall);
            // Pod fuselage (lavender-dark streamlined cylinder/box)
            d.pods.setInstance(
              i * 2, px, py + 0.18, pz,
              0, d.baseAng + i * 2.1, 0,
              0.16 * appear, 0.44 * appear, 0.16 * appear,
              PAL.qFlight.hexMid, 1.15,
            );
            // Bright white HDR nose cone at bottom tip
            d.pods.setInstance(
              i * 2 + 1, px, py - 0.04, pz,
              0, d.baseAng + i * 2.1, 0,
              0.12 * appear, 0.18 * appear, 0.12 * appear,
              PAL.qFlight.hexCore, 2.35,
            );
          } else {
            d.pods.setInstance(i * 2, px, 0, pz, 0, 0, 0, 0, 0, 0, PAL.qFlight.hexDark, 0.1);
            d.pods.setInstance(i * 2 + 1, px, 0, pz, 0, 0, 0, 0, 0, 0, PAL.qFlight.hexDark, 0.1);
          }
        }
      }

      // 3 vertical ionized contrail columns (streak down -> sustain -> erode top-down)
      for (let i = 0; i < 3; i += 1) {
        const col = i === 0 ? d.col0 : (i === 1 ? d.col1 : d.col2);
        if (!col) continue;
        const impactT = delay + i * 0.015;
        const px = i === 0 ? d.px0 : (i === 1 ? d.px1 : d.px2);
        const pz = i === 0 ? d.pz0 : (i === 1 ? d.pz1 : d.pz2);
        const startStreak = Math.max(0, holdStart - 0.04);

        if (t < startStreak) {
          col.setVisible(false);
          continue;
        }
        const postT = t - impactT;
        const op = postT < 0
          ? smoothstep(startStreak, impactT, t) * 0.72
          : (1.0 - smoothstep(0.32, 0.74, postT)) * 0.95;
        col.setVisible(op > 0.01);
        if (op > 0.01) {
          const topY = postT < 0 ? 5.2 : lerp(4.8, 1.4, beats.aftermath);
          const rad = postT < 0 ? 0.24 : lerp(0.56, 0.18, clamp01(postT / 0.55));
          const flashHdr = postT >= 0 && postT < 0.09
            ? lerp(PAL.qFlight.peak, 1.35, postT / 0.09)
            : 1.25;
          col.setPos(px, topY, pz);
          col.setRot(HALF_PI, 0, 0);
          col.setScale(rad, rad, Math.max(0.2, topY - 0.02));
          col.setOpacity(op);
          col.setDissolve(beats.aftermath);
          col.setHdr(flashHdr);
          col.setTime(t + i * 0.25);
        }
      }

      // Tri-lobe scorch & blast crater (exact 1.6m radius)
      if (d.crater) {
        const active = t >= delay;
        const cu = active ? clamp01((t - delay) / 0.74) : 0;
        const cOp = active ? (1.0 - smoothstep(0.45, 1.0, cu)) * 0.92 : 0;
        d.crater.setVisible(cOp > 0.01);
        if (cOp > 0.01) {
          const rad = R * lerp(0.38, 1.02, easeOutExpo(clamp01(cu * 3.5)));
          d.crater.setPos(wx, 0.07, wz);
          d.crater.setScale(rad, 1.0, rad);
          d.crater.setOpacity(cOp);
          d.crater.setDissolve(smoothstep(0.48, 1.0, cu));
          d.crater.setHdr(lerp(PAL.qFlight.peak, 1.0, cu));
          d.crater.setTime(t);
        }
      }
    },
  });

  return sharedData;
}

// ---------------------------------------------------------------------------
// 4. W (Ground) — Event Bus (`Linear Rail`, 3-car pierce pod, 760x90px)
// ---------------------------------------------------------------------------
function spawnEventBusHitWake(k, m) {
  const target = m && m.id != null ? k.ent(m.id) : null;
  if (!target || !fin(target.x, target.y)) return;
  const wx = target.x * S;
  const wz = target.y * S;
  const rail = m.sid != null ? _wRailMem.get(m.sid) : null;
  const dx = rail ? rail.dx : 1;
  const dz = rail ? rail.dz : 0;
  const yaw = Math.atan2(dx, dz);

  k.lightWorld(wx, 0.7, wz, PAL.wGround.hexMid, 7, 0.16);
  if (!k.vfxPool) return;

  k.spawnEffect({
    dur: 0.34,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.22,
    hdrPeak: PAL.wGround.peak,
    onInit(ctx) {
      const d = ctx.data;
      // Directional shove shock-chevron along 140px knockback vector
      d.chevron = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.wGround.dark,
        mid: PAL.wGround.mid,
        hot: PAL.wGround.core,
        scrollSpeed: 4.0,
        hdrBoost: 2.3,
      });

      _oPos.x = wx; _oPos.y = 0.55; _oPos.z = wz;
      _dVec.x = dx; _dVec.y = 0; _dVec.z = dz;
      d.sparks = ctx.burstInstanced('shard', {
        origin: _oPos,
        dir: _dVec,
        coneSpread: 0.75,
        count: k.lite ? 4 : 6,
        life: 0.30,
        speedMin: 3.5,
        speedMax: 7.0,
        upMin: 0.5,
        upMax: 1.8,
        drag: 2.4,
        gravity: 6.0,
        scaleMin: 0.10,
        scaleMax: 0.18,
        colorA: PAL.wGround.core,
        colorB: PAL.wGround.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / 0.30);
      if (d.chevron) {
        const push = lerp(0.0, 1.35, easeOutCubic(u)); // 140px knockback wake
        const op = (1.0 - smoothstep(0.35, 1.0, u)) * 0.95;
        d.chevron.setVisible(op > 0.01);
        d.chevron.setPos(wx + dx * push, 0.52, wz + dz * push);
        d.chevron.setRot(0, yaw - HALF_PI * 0.65, 0);
        d.chevron.setScale(0.55 + u * 0.45, 0.75, 0.55 + u * 0.45);
        d.chevron.setOpacity(op);
        d.chevron.setDissolve(smoothstep(0.4, 1.0, u));
        d.chevron.setTime(t);
      }
    },
  });
}

function castEventBus(k, m) {
  if (m && m.k === 'hit') {
    spawnEventBusHitWake(k, m);
    return true;
  }

  const sid = m && m.sid;
  const me = k.me(m);
  const oxSim = fin(m && m.x) ? m.x : me.x;
  const oySim = fin(m && m.y) ? m.y : me.y;
  resolveAimDir(k, m, _v0);
  const dx = _v0.x;
  const dz = _v0.z;
  const yaw = Math.atan2(dx, dz);
  const perpX = -dz;
  const perpZ = dx;

  const rangeSim = (m && m.range) || 760;
  const speedSim = (m && m.speed) || 1500;
  const widthSim = (m && m.width) || 90;

  const range = rangeSim * S; // 7.60 m
  const speed = speedSim * S; // 15.0 m/s
  const width = widthSim * S; // 0.90 m
  const travelDur = clamp(range / Math.max(1, speed), 0.18, 1.2); // 0.507 s
  const holdEnd = 0.055; // 55ms bus-horn compression pulse
  const flightEnd = holdEnd + travelDur;
  const dur = flightEnd + 0.52; // ~1.08 s

  const ox = oxSim * S;
  const oz = oySim * S;
  const ex = ox + dx * range;
  const ez = oz + dz * range;

  if (sid != null) {
    trimMap(_wRailMem);
    _wRailMem.set(sid, { dx, dz, ts: nowMs() });
  }

  k.recoil(sid, 'w', 0.45);
  k.pulseRim(sid, PAL.wGround.hexMid, 1.1, 0.22);
  // Crisp authoritative range/width floor guide matching 760 x 90 px
  k.line(oxSim, oySim, dx, dz, rangeSim, widthSim, PAL.wGround.hexMid, 0.14, 0.18);

  if (!k.vfxPool) return false;

  const lite = !!k.lite;

  k.spawnEffect({
    dur,
    buildupEnd: 0.03,
    telegraphEnd: holdEnd,
    holdStart: 0.01,
    holdEnd,
    climaxEnd: holdEnd + 0.09,
    sustainEnd: flightEnd,
    hdrPeak: PAL.wGround.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Glowing pub/sub transit gate at caster feet
      d.gate = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL.wGround.core,
        primary: PAL.wGround.mid,
        secondary: PAL.wGround.dark,
        spinDir: 1.4,
      });

      // Dual illuminated floor bus-track rails spanning exact 760 x 90 px lane
      d.railL = ctx.mesh('beam', 'beam', {
        dark: PAL.wGround.dark,
        mid: PAL.wGround.mid,
        core: PAL.wGround.core,
        scrollSpeed: 4.8,
        contactWidth: 0.5,
        hdrBoost: 1.55,
      });
      d.railR = ctx.mesh('beam', 'beam', {
        dark: PAL.wGround.dark,
        mid: PAL.wGround.mid,
        core: PAL.wGround.core,
        scrollSpeed: 4.8,
        contactWidth: 0.5,
        hdrBoost: 1.55,
      });

      // Lead Event Bus locomotive armored chassis (dark #1D1540 body, lavender bezel)
      d.leadCar = ctx.mesh('solid', 'box', {
        dark: PAL.wGround.dark,
        mid: PAL.wGround.mid,
        core: PAL.wGround.core,
        fresnelPower: 2.1,
        contactWidth: 0.55,
        hdrBoost: 1.15,
      });

      // Glowing front pub/sub chevron cowcatcher bumper (#FFFFFF 2.6x HDR core)
      d.bumper = ctx.mesh('solid', 'coneWedge', {
        dark: PAL.wGround.mid,
        mid: PAL.wGround.core,
        core: PAL.wGround.core,
        fresnelPower: 1.4,
        hdrBoost: PAL.wGround.peak,
        additive: true,
      });

      // Articulated trailing Cars 2 & 3 + glowing window ribs + couplers (11 box instances)
      _oPos.x = ox; _oPos.y = 0.45; _oPos.z = oz;
      d.cars = ctx.swarmInstanced('box', {
        mode: 'custom',
        origin: _oPos,
        count: lite ? 7 : 11,
        life: dur,
        colorA: PAL.wGround.dark,
        colorB: PAL.wGround.core,
        hdr: 1.6,
      });

      // Transit wake ribbon behind the tail car
      d.wake = ctx.trail({
        outer: PAL.wGround.dark,
        mid: PAL.wGround.mid,
        hot: PAL.wGround.core,
        scrollSpeed: 5.0,
        hdrBoost: 1.8,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      if (t >= holdEnd && !d.climaxFired && dt > 0) {
        d.climaxFired = true;
        triggerImpactPost(k, ox, 0.5, oz, IMP_W_GROUND, 1.0);
        k.bloomPulse(0.44, 0.14);
        k.light(oxSim, oySim, 0.9, PAL.wGround.hexMid, 11, 0.25);
        k.shake(0.08);
      }

      // Pub/sub transit gate at feet
      if (d.gate) {
        const gOp = (1.0 - smoothstep(holdEnd + 0.08, holdEnd + 0.28, t)) * (0.65 + 0.35 * beats.climax);
        d.gate.setVisible(gOp > 0.01);
        if (gOp > 0.01) {
          const s = width * (1.2 + 0.35 * beats.climax) * (1.0 - 0.12 * beats.holdDip);
          d.gate.setPos(ox + dx * 0.25, 0.56, oz + dz * 0.25);
          d.gate.setRot(0, yaw, 0);
          d.gate.setScale(s, s, 1);
          d.gate.setOpacity(gOp);
          d.gate.setTime(t * 2.5);
        }
      }

      // Travel progress along exact 760px lane (lead car reaches max range at flightEnd)
      const uBus = t <= holdEnd ? 0 : clamp01((t - holdEnd) / travelDur);
      const busDist = uBus * range;
      const bx = ox + dx * busDist;
      const bz = oz + dz * busDist;
      const busOp = t < holdEnd * 0.3 ? 0 : (1.0 - smoothstep(0.15, 0.85, beats.aftermath));

      // Dual glowing floor bus-track lines (eroding back-to-front in Beat 5)
      const railOffset = width * 0.44;
      const railProg = t < holdEnd ? smoothstep(0, holdEnd, t) * 0.35 : clamp01(0.35 + uBus * 0.85);
      const railOp = (1.0 - beats.aftermath) * 0.82;
      if (d.railL) {
        d.railL.setVisible(railOp > 0.01);
        if (railOp > 0.01) {
          const backTrim = beats.aftermath * range * 0.65;
          d.railL.setPos(ox + perpX * railOffset + dx * backTrim, 0.07, oz + perpZ * railOffset + dz * backTrim);
          d.railL.setRot(0, yaw, 0);
          d.railL.setScale(0.18, 0.10, Math.max(0.1, range - backTrim));
          d.railL.setProgress(railProg);
          d.railL.setDissolve(beats.aftermath);
          d.railL.setOpacity(railOp);
          d.railL.setTime(t);
        }
      }
      if (d.railR) {
        d.railR.setVisible(railOp > 0.01);
        if (railOp > 0.01) {
          const backTrim = beats.aftermath * range * 0.65;
          d.railR.setPos(ox - perpX * railOffset + dx * backTrim, 0.07, oz - perpZ * railOffset + dz * backTrim);
          d.railR.setRot(0, yaw, 0);
          d.railR.setScale(0.18, 0.10, Math.max(0.1, range - backTrim));
          d.railR.setProgress(railProg);
          d.railR.setDissolve(beats.aftermath);
          d.railR.setOpacity(railOp);
          d.railR.setTime(t);
        }
      }

      // Lead locomotive chassis
      if (d.leadCar) {
        d.leadCar.setVisible(busOp > 0.01);
        if (busOp > 0.01) {
          const squashZ = t < holdEnd ? (1.0 - 0.18 * beats.holdDip) : 1.0;
          d.leadCar.setPos(bx, 0.42, bz);
          d.leadCar.setRot(0, yaw, Math.sin(t * 24.0) * 0.03);
          d.leadCar.setScale(width * 0.80, 0.46, 0.96 * squashZ);
          d.leadCar.setOpacity(busOp);
          d.leadCar.setDissolve(beats.aftermath);
          d.leadCar.setHdr(lerp(1.05, 1.85, beats.climax));
          d.leadCar.setTime(t);
        }
      }

      // Front glowing pub/sub chevron cowcatcher bumper
      if (d.bumper) {
        d.bumper.setVisible(busOp > 0.01);
        if (busOp > 0.01) {
          d.bumper.setPos(bx + dx * 0.56, 0.36, bz + dz * 0.56);
          d.bumper.setRot(0, yaw + Math.PI, 0);
          d.bumper.setScale(width * 0.95, 0.42, 0.44);
          d.bumper.setOpacity(busOp * 0.96);
          d.bumper.setDissolve(beats.aftermath);
          d.bumper.setHdr(lerp(1.8, PAL.wGround.peak, beats.climax));
          d.bumper.setTime(t);
        }
      }

      // Articulated trailing Cars 2 & 3 + glowing window ribs + couplers
      if (d.cars) {
        const cnt = d.cars.count;
        for (let i = 0; i < cnt; i += 1) {
          if (busOp <= 0.01) {
            d.cars.setInstance(i, bx, 0, bz, 0, 0, 0, 0, 0, 0, PAL.wGround.hexDark, 0.1);
            continue;
          }
          if (i < 2) {
            // Trailing articulated transit cars 2 and 3
            const lag = (i + 1) * 0.98;
            const dCar = Math.max(0, busDist - lag);
            const showCar = busDist > lag * 0.35 ? 1.0 : clamp01(busDist / Math.max(0.1, lag * 0.35));
            const sway = Math.sin(t * 18.0 - i * 1.4) * 0.04;
            const sc = showCar * busOp;
            d.cars.setInstance(
              i,
              ox + dx * dCar + perpX * sway,
              0.38,
              oz + dz * dCar + perpZ * sway,
              0, yaw, sway * 0.5,
              width * 0.74 * sc, 0.40 * sc, 0.78 * sc,
              PAL.wGround.hexDark, 0.85,
            );
          } else if (i < 5) {
            // Glowing HDR window-rib strips along Cars 1, 2, 3
            const carIdx = i - 2;
            const lag = carIdx * 0.98;
            const dCar = Math.max(0, busDist - lag);
            const showCar = carIdx === 0 ? 1.0 : clamp01((busDist - lag * 0.25) / 0.45);
            const sc = showCar * busOp;
            d.cars.setInstance(
              i,
              ox + dx * dCar,
              0.48,
              oz + dz * dCar,
              0, yaw, 0,
              width * 0.84 * sc, 0.11 * sc, 0.64 * sc,
              PAL.wGround.hexMid, lerp(1.55, 2.2, beats.climax),
            );
          } else {
            // Overhead pub/sub packet chevrons & glowing rail couplers
            const idx = i - 5;
            const lag = idx * 0.48 + 0.42;
            const dCar = Math.max(0, busDist - lag);
            const showC = clamp01((busDist - lag * 0.3) / 0.35) * busOp;
            d.cars.setInstance(
              i,
              ox + dx * dCar,
              0.68 + Math.sin(t * 14.0 + idx) * 0.04,
              oz + dz * dCar,
              0, yaw + Math.PI * 0.25, 0,
              0.16 * showC, 0.06 * showC, 0.16 * showC,
              PAL.wGround.hexCore, 2.1,
            );
          }
        }
      }

      // Glowing transit wake ribbon trailing the pod
      if (d.wake) {
        const tailOffset = Math.min(busDist, 1.6);
        syncLinearTrail(
          d.wake, t, holdEnd, flightEnd,
          ox, 0.36, oz, ex - dx * tailOffset * 0.5, 0.36, ez - dz * tailOffset * 0.5,
          ctx.cameraPos, width * 0.62, d, '_wakeT', 0.38,
        );
        d.wake.setOpacity(0.70 * busOp);
        d.wake.setDissolve(beats.aftermath);
        d.wake.setTime(t);
      }
    },
  });

  // Suppress legacy 2D router.js bolt() (proj has no telegraph.js circle)
  return true;
}

// ---------------------------------------------------------------------------
// 5. W (Flight) — Carpet Run (`Fault-Line Rupture`, 6 craters, 700x140px, 350ms)
// ---------------------------------------------------------------------------
function fireCarpetClimax(k, wx, wz, xSim, ySim, d, craterIdx) {
  const bit = 1 << craterIdx;
  if (d && (d.craterMask & bit)) return;
  if (d) d.craterMask |= bit;

  if (craterIdx === 0 || craterIdx === 2 || craterIdx === 4) {
    triggerImpactPost(k, wx, 0.25, wz, IMP_W_FLIGHT, craterIdx === 0 ? 1.0 : 0.72);
    k.bloomPulse(0.52, 0.20);
    k.light(xSim, ySim, 0.95, PAL.wFlight.hexMid, 15, 0.32);
    k.shake(craterIdx === 0 ? 0.14 : 0.07);
  }
}

function spawnCarpetRun(k, m, standalone = false) {
  const sid = m && m.sid;
  const me = k.me(m);
  const oxSim = fin(m && m.x) ? m.x : me.x;
  const oySim = fin(m && m.y) ? m.y : me.y;
  const ang = fin(m && m.a) ? m.a : k.ang(m);
  const dx = Math.cos(ang);
  const dz = Math.sin(ang);
  const yaw = Math.atan2(dx, dz);
  const perpX = -dz;
  const perpZ = dx;

  const lenSim = (m && m.len) || 700;
  const widthSim = (m && (m.w || m.width || m.thick)) || 140;
  const len = lenSim * S;     // 7.00 m
  const width = widthSim * S; // 1.40 m
  const delay = standalone ? 0.05 : Math.max(0.18, ((m && m.delay) || 350) / 1000);
  const holdLen = standalone ? 0.05 : 0.070; // 70ms target-lane lock silence
  const holdStart = Math.max(0.02, delay - holdLen);
  const stagger = 0.030; // 30ms domino stagger across 6 craters (150ms sweep)
  const climaxEnd = delay + stagger * 5 + 0.08;
  const sustainEnd = delay + 0.60; // 950ms
  const dur = delay + 1.25;        // 1600ms

  const ox = oxSim * S;
  const oz = oySim * S;
  const lite = !!k.lite;

  if (!standalone) {
    k.recoil(sid, 'w', 0.5);
    k.pulseRim(sid, PAL.wFlight.hexMid, 1.2, 0.30);
  }

  if (!k.vfxPool) {
    fireCarpetClimax(k, ox + dx * len * 0.5, oz + dz * len * 0.5, oxSim + dx * lenSim * 0.5, oySim + dz * lenSim * 0.5, null, 0);
    return null;
  }

  let sharedData = null;

  k.spawnEffect({
    dur,
    buildupEnd: standalone ? 0.01 : 0.10,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.wFlight.peak,
    onInit(ctx) {
      const d = ctx.data;
      sharedData = d;
      d.craterMask = 0;

      // Overhead lavender laser target-painter beam scanning across the 7.0m corridor
      d.laser = ctx.mesh('beam', 'beam', {
        dark: PAL.wFlight.dark,
        mid: PAL.wFlight.mid,
        core: PAL.wFlight.core,
        scrollSpeed: 6.5,
        contactWidth: 0.45,
        hdrBoost: 1.9,
      });

      // 6 sequential bomb-zone target boxes + 6 descending micro-bombs (12 box instances)
      _oPos.x = ox + dx * len * 0.5; _oPos.y = 0.08; _oPos.z = oz + dz * len * 0.5;
      d.zones = ctx.swarmInstanced('box', {
        mode: 'custom',
        origin: _oPos,
        count: 12,
        life: delay + stagger * 6 + 0.15,
        colorA: PAL.wFlight.mid,
        colorB: PAL.wFlight.core,
        hdr: 1.75,
      });

      // 3 interlocking jagged basalt-lavender fault-line trench slabs covering craters 0-5
      d.slab0 = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.wFlight.dark,
        mid: PAL.wFlight.mid,
        core: PAL.wFlight.core,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: 1.25,
      });
      d.slab1 = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.wFlight.dark,
        mid: PAL.wFlight.mid,
        core: PAL.wFlight.core,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: 1.25,
      });
      d.slab2 = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.wFlight.dark,
        mid: PAL.wFlight.mid,
        core: PAL.wFlight.core,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: 1.25,
      });

      // 2 hot walking detonation flash rings hopping sequentially down the 6 craters
      d.flashA = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.wFlight.dark,
        mid: PAL.wFlight.mid,
        inner: PAL.wFlight.mid,
        hot: PAL.wFlight.core,
        swirlTwist: 0.6,
        spinSpeed: 1.1,
        radialSpeed: -1.4,
        serration: 0.35,
        hdrBoost: PAL.wFlight.peak,
        additive: true,
      });
      d.flashB = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.wFlight.dark,
        mid: PAL.wFlight.mid,
        inner: PAL.wFlight.mid,
        hot: PAL.wFlight.core,
        swirlTwist: -0.6,
        spinSpeed: 1.2,
        radialSpeed: -1.4,
        serration: 0.35,
        hdrBoost: PAL.wFlight.peak,
        additive: true,
      });

      // 2 DEPTH_FADE_GLSL rising lavender smoke plumes along the 6-crater trench
      d.smoke0 = ctx.mesh('smoke', 'plane', {
        shadow: PAL.wFlight.dark,
        lit: PAL.wFlight.mid,
        softRange: 0.85,
      });
      d.smoke1 = ctx.mesh('smoke', 'plane', {
        shadow: PAL.wFlight.dark,
        lit: PAL.wFlight.mid,
        softRange: 0.85,
      });

      // 6 distinct jagged crater-rim basalt rings (4 teeth per crater = 24, or 12 lite)
      const rimCount = lite ? 12 : 24;
      d.craterRims = ctx.swarmInstanced('debris', {
        mode: 'custom',
        origin: _oPos,
        count: rimCount,
        life: dur,
        colorA: PAL.wFlight.dark,
        colorB: PAL.wFlight.mid,
        hdr: 1.15,
      });

      // 18 (desktop) / 10 (mobile) lofted microservice chassis shards
      d.shards = ctx.burstInstanced('box', {
        origin: _oPos,
        count: lite ? 10 : 18,
        delay,
        life: 0.92,
        spreadRadius: len * 0.44,
        speedMin: 1.8,
        speedMax: 4.8,
        upMin: 2.6,
        upMax: 5.8,
        drag: 1.5,
        gravity: 11.0,
        jitterDelay: stagger * 5,
        scaleMin: 0.12,
        scaleMax: 0.22,
        aspectX: 1.35,
        aspectY: 0.28,
        aspectZ: 0.95,
        colorA: PAL.wFlight.mid,
        colorB: PAL.wFlight.dark,
        hdr: 1.35,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Walk domino crater triggers at exact t = delay + i * 30ms
      if (dt > 0 && t >= delay) {
        for (let i = 0; i < 6; i += 1) {
          const ct = delay + i * stagger;
          if (t >= ct && !(d.craterMask & (1 << i))) {
            const frac = (i + 0.5) / 6;
            fireCarpetClimax(
              k,
              ox + dx * len * frac,
              oz + dz * len * frac,
              oxSim + dx * lenSim * frac,
              oySim + dz * lenSim * frac,
              d,
              i,
            );
          }
        }
      }

      // Beat 1-2: laser target-painter beam scanning from airborne Arch across 7.0m lane
      if (d.laser) {
        const lOp = t < holdStart ? smoothstep(0, 0.04, t) * 0.85 : (1.0 - smoothstep(holdStart, delay, t)) * 0.35;
        d.laser.setVisible(lOp > 0.01);
        if (lOp > 0.01) {
          k.socketPos(sid, 'weapon_tip', _v0);
          const srcY = Math.max(_v0.y, FLIGHT_Y + 0.45);
          const scanU = clamp01(t / Math.max(0.01, holdStart));
          const tx = ox + dx * len * scanU;
          const tz = oz + dz * len * scanU;
          d.laser.setPos(_v0.x, srcY, _v0.z);
          _v1.set(tx, 0.06, tz);
          d.laser.mesh.lookAt(_v1);
          const dist = Math.max(0.2, Math.hypot(tx - _v0.x, 0.06 - srcY, tz - _v0.z));
          d.laser.setScale(0.18, 0.18, dist);
          d.laser.setOpacity(lOp);
          d.laser.setTime(t);
        }
      }

      // 6 sequential bomb-zone target boxes + 6 plummeting micro-bombs
      if (d.zones) {
        const scanU = clamp01(t / Math.max(0.01, holdStart));
        for (let i = 0; i < 6; i += 1) {
          const frac = (i + 0.5) / 6;
          const cx = ox + dx * len * frac;
          const cz = oz + dz * len * frac;
          const detT = delay + i * stagger;

          // Floor target box frame (dims during 70ms holdDip)
          if (t < detT && scanU >= i / 6) {
            const boxOp = (1.0 - 0.62 * beats.holdDip);
            const boxScl = width * 0.72 * (1.0 - 0.1 * beats.holdDip);
            d.zones.setInstance(
              i, cx, 0.065, cz,
              0, yaw, 0,
              boxScl, 0.025, (len / 6) * 0.78,
              PAL.wFlight.hexMid, 1.35 * boxOp,
            );
          } else {
            d.zones.setInstance(i, cx, 0, cz, 0, 0, 0, 0, 0, 0, PAL.wFlight.hexDark, 0.1);
          }

          // Plummeting aerial micro-bomb shell dropping into crater i
          const dropStart = Math.max(0, detT - 0.11);
          if (t >= dropStart && t < detT) {
            const fu = clamp01((t - dropStart) / Math.max(0.01, detT - dropStart));
            const by = lerp(4.2, 0.16, easeInQuad(fu));
            d.zones.setInstance(
              6 + i, cx, by, cz,
              0, yaw, 0,
              0.16, 0.42, 0.16,
              PAL.wFlight.hexCore, 2.4,
            );
          } else {
            d.zones.setInstance(6 + i, cx, 0, cz, 0, 0, 0, 0, 0, 0, PAL.wFlight.hexDark, 0.1);
          }
        }
      }

      // 3 interlocking jagged basalt-lavender trench slabs erupting sequentially & eroding 1->6
      const segLen = len / 3;
      for (let s = 0; s < 3; s += 1) {
        const slab = s === 0 ? d.slab0 : (s === 1 ? d.slab1 : d.slab2);
        if (!slab) continue;
        const startT = delay + s * stagger * 2;
        const segErode = clamp01((beats.aftermath - s * 0.18) / 0.64);
        const active = t >= startT && segErode < 0.99;
        slab.setVisible(active);
        if (active) {
          const pop = easeOutExpo(clamp01((t - startT) / 0.07));
          const flash = 1.0 - clamp01((t - startT) / 0.12);
          slab.setPos(ox + dx * segLen * s, 0.02, oz + dz * segLen * s);
          slab.setRot(0, yaw, 0);
          slab.setScale(width * 2.15, 0.95 * pop, segLen * 1.04);
          slab.setOpacity(1.0 - smoothstep(0.65, 1.0, segErode));
          slab.setDissolve(segErode);
          slab.setHdr(lerp(1.05, PAL.wFlight.peak, flash));
          slab.setTime(t + s * 0.2);
        }
      }

      // 2 walking detonation flash discs leaping across craters 0..5
      for (let f = 0; f < 2; f += 1) {
        const ring = f === 0 ? d.flashA : d.flashB;
        if (!ring) continue;
        // Pick the most recently detonated even/odd crater
        let bestIdx = -1;
        let bestAge = 99;
        for (let i = f; i < 6; i += 2) {
          const age = t - (delay + i * stagger);
          if (age >= 0 && age < 0.24 && age < bestAge) {
            bestAge = age;
            bestIdx = i;
          }
        }
        if (bestIdx < 0) {
          ring.setVisible(false);
        } else {
          const u = clamp01(bestAge / 0.24);
          const frac = (bestIdx + 0.5) / 6;
          const rad = width * 0.68 * lerp(0.32, 1.08, easeOutExpo(u));
          ring.setVisible(true);
          ring.setPos(ox + dx * len * frac, 0.09, oz + dz * len * frac);
          ring.setScale(rad, 1.0, rad);
          ring.setOpacity(1.0 - smoothstep(0.28, 1.0, u));
          ring.setDissolve(smoothstep(0.38, 1.0, u));
          ring.setHdr(lerp(PAL.wFlight.peak, 1.15, u));
          ring.setTime(t);
        }
      }

      // 6 distinct jagged crater-rim basalt rings (eroding sequentially crater 1 -> 6)
      if (d.craterRims) {
        const perCrater = d.craterRims.count / 6;
        for (let c = 0; c < 6; c += 1) {
          const ct = delay + c * stagger;
          const frac = (c + 0.5) / 6;
          const cx = ox + dx * len * frac;
          const cz = oz + dz * len * frac;
          const cErode = clamp01((beats.aftermath - c * 0.11) / 0.48);
          const pop = t >= ct ? easeOutBack(clamp01((t - ct) / 0.08)) : 0;
          const vis = t >= ct ? (1.0 - smoothstep(0.55, 1.0, cErode)) : 0;
          const flash = t >= ct ? (1.0 - clamp01((t - ct) / 0.10)) : 0;
          for (let j = 0; j < perCrater; j += 1) {
            const idx = c * perCrater + j;
            const a = (j / perCrater) * TWO_PI + c * 0.55;
            const r = width * 0.42;
            const sc = 0.22 * pop * vis;
            d.craterRims.setInstance(
              idx,
              cx + Math.cos(a) * r,
              0.08 + sc * 0.4,
              cz + Math.sin(a) * r,
              0.35, -a, 0.2,
              sc * 1.1, sc * 0.95, sc * 0.7,
              flash > 0.35 ? PAL.wFlight.hexCore : (j % 2 === 0 ? PAL.wFlight.hexMid : PAL.wFlight.hexDark),
              flash > 0.35 ? PAL.wFlight.peak : 1.05,
            );
          }
        }
      }

      // 2 rising DEPTH_FADE_GLSL smoke plumes over the 6-crater trench
      for (let sm = 0; sm < 2; sm += 1) {
        const smoke = sm === 0 ? d.smoke0 : d.smoke1;
        if (!smoke) continue;
        const startT = delay + sm * 0.08;
        const su = t >= startT ? clamp01((t - startT) / 1.15) : 0;
        const op = t >= startT ? smoothstep(0, 0.15, su) * (1.0 - smoothstep(0.55, 1.0, su)) * 0.65 : 0;
        smoke.setVisible(op > 0.01);
        if (op > 0.01) {
          const frac = sm === 0 ? 0.30 : 0.72;
          const sc = width * lerp(1.35, 2.45, easeOutQuad(su));
          smoke.setPos(
            ox + dx * len * frac + perpX * (sm === 0 ? 0.15 : -0.15),
            0.20 + su * 0.65,
            oz + dz * len * frac + perpZ * (sm === 0 ? 0.15 : -0.15),
          );
          smoke.setRot(-HALF_PI, su * (sm === 0 ? 0.5 : -0.5), 0);
          smoke.setScale(sc, sc * 1.4, 1);
          smoke.setOpacity(op);
          smoke.setDissolve(smoothstep(0.42, 1.0, su));
        }
      }
    },
  });

  return sharedData;
}

// ---------------------------------------------------------------------------
// 6. E (Ground) — Circuit Breaker (`Stepped Fractal Arcs`, 1500ms shield + MS)
// ---------------------------------------------------------------------------
function castCircuitBreaker(k, m) {
  const sid = m && m.sid;
  const me = k.me(m);
  const duration = Math.max(0.4, ((m && m.duration) || 1500) / 1000); // 1.50 s
  const holdEnd = 0.045; // 45ms breaker-trip clack
  const climaxEnd = holdEnd + 0.095;
  const sustainEnd = duration;
  const dur = duration + 0.42; // 1.92 s

  k.recoil(sid, 'e', 0.35);
  k.pulseRim(sid, PAL.eGround.hexMid, 1.3, 0.25);

  if (!k.vfxPool) return false;

  const lite = !!k.lite;

  k.spawnEffect({
    dur,
    buildupEnd: 0.025,
    telegraphEnd: holdEnd,
    holdStart: 0.01,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.eGround.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.hadShield = false;
      d.breakAt = -1;
      d.lastCx = me.x * S;
      d.lastCz = me.y * S;

      // 1.05m dielectric coil perimeter bezel at feet
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 3,
        core: PAL.eGround.core,
        primary: PAL.eGround.mid,
        secondary: PAL.eGround.dark,
        spinDir: 1.5,
      });

      // Translucent insulating dielectric coil cage/dome around chest
      d.shieldShell = ctx.mesh('dome', 'energyDome', {
        base: PAL.eGround.dark,
        rim: PAL.eGround.mid,
        hot: PAL.eGround.core,
        fresnelPower: 2.5,
        contactWidth: 0.55,
        hdrBoost: 1.35,
      });

      // 2 counter-tilted quantized 24fps stepped fractal arc bands orbiting chest
      d.arcA = ctx.lightning({
        outer: PAL.eGround.dark,
        mid: PAL.eGround.mid,
        hot: PAL.eGround.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.eGround.peak,
      });
      d.arcB = ctx.lightning({
        outer: PAL.eGround.dark,
        mid: PAL.eGround.mid,
        hot: PAL.eGround.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.eGround.peak,
      });

      // Twin sleek lavender speed-trail ribbons streaming off feet (+30% MS)
      d.ribbonL = ctx.trail({
        outer: PAL.eGround.dark,
        mid: PAL.eGround.mid,
        hot: PAL.eGround.core,
        scrollSpeed: 4.0,
        hdrBoost: 1.55,
      });
      d.ribbonR = ctx.trail({
        outer: PAL.eGround.dark,
        mid: PAL.eGround.mid,
        hot: PAL.eGround.core,
        scrollSpeed: 4.0,
        hdrBoost: 1.55,
      });

      // 8 ionized wisps snapping outward on natural expiry or early shield break
      _oPos.x = me.x * S; _oPos.y = 0.95; _oPos.z = me.y * S;
      d.wisps = ctx.swarmInstanced('shard', {
        mode: 'custom',
        origin: _oPos,
        count: lite ? 6 : 8,
        life: dur,
        colorA: PAL.eGround.core,
        colorB: PAL.eGround.mid,
        hdr: 1.9,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      k.socketPos(sid, 'chest', _v0);
      k.socketPos(sid, 'feet', _v1);

      const cx = _v0.x;
      const cy = _v0.y;
      const cz = _v0.z;
      const fx = _v1.x;
      const fz = _v1.z;

      // Detect early shield break during live gameplay (shield transitions >0 -> <=0)
      const ent = sid != null ? k.ent(sid) : null;
      if (ent && fin(ent.shield)) {
        if (ent.shield > 0) d.hadShield = true;
        else if (d.hadShield && d.breakAt < 0 && t > 0.16 && t < sustainEnd) {
          d.breakAt = t;
          k.lightWorld(cx, cy, cz, PAL.eGround.hexCore, 9, 0.18);
        }
      }

      if (t >= holdEnd && !d.climaxFired && dt > 0) {
        d.climaxFired = true;
        triggerImpactPost(k, cx, cy, cz, IMP_E_GROUND, 1.0);
        k.bloomPulse(0.42, 0.12);
        k.lightWorld(cx, cy, cz, PAL.eGround.hexMid, 10, 0.22);
        k.shake(0.06);
      }

      // Compute effective aftermath (either natural expiry or early shield break)
      const effAftermath = d.breakAt >= 0
        ? clamp01((t - d.breakAt) / 0.34)
        : beats.aftermath;
      const aliveMul = 1.0 - smoothstep(0.0, 0.72, effAftermath);

      // 1.05m dielectric coil bezel around feet
      if (d.bezel) {
        const bOp = (t < holdEnd ? smoothstep(0, holdEnd, t) : aliveMul) * (0.62 + 0.38 * beats.climax);
        d.bezel.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          const s = 2.10 * (1.0 - 0.10 * beats.holdDip + 0.14 * beats.climax);
          d.bezel.setPos(fx, 0.055, fz);
          d.bezel.setRot(-HALF_PI, 0, 0);
          d.bezel.setScale(s, s, 1);
          d.bezel.setOpacity(bOp);
          d.bezel.setTime(t * 1.8);
        }
      }

      // Translucent insulating dielectric shield cupola around chest/feet
      if (d.shieldShell) {
        const sOp = t >= holdEnd ? aliveMul * (0.42 + 0.36 * beats.climax) : 0;
        d.shieldShell.setVisible(sOp > 0.01);
        if (sOp > 0.01) {
          const rad = 0.88 * (1.0 + 0.12 * beats.climax);
          d.shieldShell.setPos(fx, 0.04, fz);
          d.shieldShell.setScale(rad, 1.48, rad);
          d.shieldShell.setOpacity(sOp);
          d.shieldShell.setDissolve(effAftermath);
          d.shieldShell.setHdr(lerp(1.15, PAL.eGround.peak, beats.climax));
          d.shieldShell.setTime(t);
        }
      }

      // 2 counter-tilted quantized 24fps stepped fractal arc bands around chest
      const stepFrame = Math.floor(t * 24.0);
      const orbitR = 0.82 + 0.16 * beats.climax;
      for (let b = 0; b < 2; b += 1) {
        const arc = b === 0 ? d.arcA : d.arcB;
        if (!arc) continue;
        const aOp = t >= holdEnd ? aliveMul * (0.85 + 0.15 * beats.climax) : 0;
        if (aOp <= 0.01) {
          arc.setVisible(false);
          continue;
        }
        const dirSign = b === 0 ? 1 : -1;
        const baseA = t * 4.2 * dirSign + b * Math.PI;
        const tilt = b === 0 ? 0.34 : -0.34;
        const a0 = baseA;
        const a1 = baseA + Math.PI * 1.15;
        _v2.set(
          cx + Math.cos(a0) * orbitR,
          cy + Math.sin(a0) * tilt,
          cz + Math.sin(a0) * orbitR,
        );
        _v3.set(
          cx + Math.cos(a1) * orbitR,
          cy + Math.sin(a1) * tilt,
          cz + Math.sin(a1) * orbitR,
        );
        _lOpts.cameraPos = ctx.cameraPos;
        _lOpts.seed = stepFrame * 37 + b * 113 + 7;
        _lOpts.jitter = 0.20 + 0.14 * beats.climax;
        _lOpts.widthStart = 0.10 + 0.06 * beats.climax;
        _lOpts.widthEnd = 0.05;
        _lOpts.archY = 0.18 * dirSign;
        arc.update(_v2, _v3, _lOpts);
        arc.setOpacity(aOp);
        arc.setDissolve(effAftermath);
        arc.setHdr(lerp(1.75, PAL.eGround.peak, beats.climax));
        arc.setTime(t);
      }

      // Twin sleek lavender speed-trail ribbons streaming off left & right offsets of feet
      const moveDx = fx - d.lastCx;
      const moveDz = fz - d.lastCz;
      const moveLen = Math.hypot(moveDx, moveDz);
      let sideX = 1;
      let sideZ = 0;
      if (moveLen > 0.004) {
        sideX = -moveDz / moveLen;
        sideZ = moveDx / moveLen;
      } else {
        k.socketBasis(sid, 'feet', _basisPos, _basisDir);
        sideX = -_basisDir.z;
        sideZ = _basisDir.x;
      }
      const needsReset = d._ribT === undefined || t < d._ribT - 0.001 || (t - d._ribT) > 0.09;
      if (t >= holdEnd && aliveMul > 0.02) {
        _v4.set(fx + sideX * 0.28, 0.18, fz + sideZ * 0.28);
        _v5.set(fx - sideX * 0.28, 0.18, fz - sideZ * 0.28);
        if (d.ribbonL) {
          if (needsReset) d.ribbonL.reset(_v4);
          d.ribbonL.push(_v4, ctx.cameraPos, 0.14);
          d.ribbonL.setOpacity(0.68 * aliveMul);
          d.ribbonL.setDissolve(effAftermath);
          d.ribbonL.setTime(t);
        }
        if (d.ribbonR) {
          if (needsReset) d.ribbonR.reset(_v5);
          d.ribbonR.push(_v5, ctx.cameraPos, 0.14);
          d.ribbonR.setOpacity(0.68 * aliveMul);
          d.ribbonR.setDissolve(effAftermath);
          d.ribbonR.setTime(t);
        }
      } else {
        if (d.ribbonL) d.ribbonL.setVisible(false);
        if (d.ribbonR) d.ribbonR.setVisible(false);
      }
      d._ribT = t;
      d.lastCx = fx;
      d.lastCz = fz;

      // 8 dielectric sparks: gather inward during Beat 1, snap outward as ionized wisps in Beat 5 / break
      if (d.wisps) {
        const cnt = d.wisps.count;
        for (let i = 0; i < cnt; i += 1) {
          const ang = (i / cnt) * TWO_PI + stepFrame * 0.08;
          if (t < holdEnd) {
            const uIn = clamp01(t / holdEnd);
            const r = lerp(1.15, 0.24, easeOutQuad(uIn));
            const sc = 0.09 * smoothstep(0, 0.4, uIn);
            d.wisps.setInstance(
              i,
              cx + Math.cos(ang) * r,
              cy + (i % 2 === 0 ? 0.14 : -0.14),
              cz + Math.sin(ang) * r,
              0, -ang, 0,
              sc, sc * 1.6, sc,
              PAL.eGround.hexCore, 1.9,
            );
          } else if (effAftermath > 0.005 && effAftermath < 0.99) {
            const r = lerp(0.75, 1.85, easeOutCubic(effAftermath));
            const sc = 0.11 * (1.0 - smoothstep(0.45, 1.0, effAftermath));
            d.wisps.setInstance(
              i,
              cx + Math.cos(ang) * r,
              cy + Math.sin(effAftermath * Math.PI) * 0.35 + (i % 2 === 0 ? 0.12 : -0.12),
              cz + Math.sin(ang) * r,
              effAftermath * 5.0, -ang, effAftermath * 3.5,
              sc * 0.65, sc * 1.9, sc * 0.65,
              i % 2 === 0 ? PAL.eGround.hexCore : PAL.eGround.hexMid,
              lerp(PAL.eGround.peak, 0.6, effAftermath),
            );
          } else {
            d.wisps.setInstance(i, cx, cy, cz, 0, 0, 0, 0, 0, 0, PAL.eGround.hexDark, 0.1);
          }
        }
      }
    },
  });

  // Suppress generic router.js buff shapes/puffs (self buff has no telegraph.js)
  return true;
}

// ---------------------------------------------------------------------------
// 7. E (Flight) — Server Crash (`Architectural Drop`, 42U BSOD rack, r=150, 650ms)
// ---------------------------------------------------------------------------
function fireServerCrashClimax(k, wx, wz, xSim, ySim, d) {
  if (d && d.climaxFired) return;
  if (d) d.climaxFired = true;
  triggerImpactPost(k, wx, 0.3, wz, IMP_E_FLIGHT, 1.0);
  k.bloomPulse(0.54, 0.22);
  k.light(xSim, ySim, 0.95, PAL.eFlight.hexCore, 16, 0.35);
  k.shake(0.18);
}

function spawnServerCrash(k, m, xSim, ySim, standalone = false) {
  const sid = m && m.sid;
  const R = ((m && m.r) || 150) * S; // 1.50 m authoritative radius
  const delay = standalone ? 0.05 : Math.max(0.25, ((m && m.delay) || 650) / 1000);
  const holdLen = standalone ? 0.05 : 0.085; // 85ms plummet-whine stillness
  const holdStart = Math.max(0.02, delay - holdLen);
  const climaxEnd = delay + 0.10;
  const sustainEnd = delay + 0.70; // exact 700ms stun duration
  const dur = delay + 1.30;        // 1950ms total
  const wx = xSim * S;
  const wz = ySim * S;
  const lite = !!k.lite;

  if (!standalone) {
    k.recoil(sid, 'e', 0.6);
    k.pulseRim(sid, PAL.eFlight.hexCore, 1.3, 0.35);
  }

  if (!k.vfxPool) {
    fireServerCrashClimax(k, wx, wz, xSim, ySim, null);
    return null;
  }

  let sharedData = null;

  k.spawnEffect({
    dur,
    buildupEnd: standalone ? 0.01 : 0.18,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.eFlight.peak,
    onInit(ctx) {
      const d = ctx.data;
      sharedData = d;
      d.climaxFired = false;
      d.rackYaw = ctx.rng() * TWO_PI;

      // SDF "ERR_500 / BSOD" rectangular crash-window crosshair tightening toward impact
      d.bsodCross = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL.eFlight.white,
        primary: PAL.eFlight.mid,
        secondary: PAL.eFlight.core,
        spinDir: 0.6,
      });

      // Toppled 42U cloud-rack cabinet body (#23144A dark steel + rose critical LEDs)
      d.rackBody = ctx.mesh('solid', 'box', {
        dark: PAL.eFlight.dark,
        mid: PAL.eFlight.mid,
        core: PAL.eFlight.core,
        fresnelPower: 2.3,
        contactWidth: 0.6,
        hdrBoost: 0.95,
      });

      // Bent 42U steel cabinet rails (cageFrame around the plummeting & crashed rack)
      d.rackRails = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.eFlight.dark,
        mid: PAL.eFlight.mid,
        core: PAL.eFlight.core,
        fresnelPower: 1.9,
        contactWidth: 0.6,
        hdrBoost: 1.3,
      });

      // Trailing #FF6E9E error-spark comet ribbon behind plummeting rack
      d.fallTrail = ctx.trail({
        outer: PAL.eFlight.dark,
        mid: PAL.eFlight.core,
        hot: PAL.eFlight.white,
        scrollSpeed: 5.2,
        hdrBoost: 2.1,
      });

      // BSOD violet-rose radial shatter shock skirt (exact 1.5m radius)
      d.shockRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.eFlight.dark,
        mid: PAL.eFlight.mid,
        inner: PAL.eFlight.core,
        hot: PAL.eFlight.white,
        swirlTwist: 0.5,
        spinSpeed: 1.2,
        radialSpeed: -1.45,
        serration: 0.36,
        hdrBoost: PAL.eFlight.peak,
        additive: true,
      });

      // Arcing short-circuit blade lightning crackling across shattered 42U rack during 700ms stun
      d.arc = ctx.lightning({
        outer: PAL.eFlight.dark,
        mid: PAL.eFlight.mid,
        hot: PAL.eFlight.core,
        scrollSpeed: 6.0,
        hdrBoost: 2.4,
      });

      // 14 (desktop) / 8 (mobile) flickering broken 1U/2U rack plates blasting outward
      _oPos.x = wx; _oPos.y = 0.28; _oPos.z = wz;
      d.plates = ctx.burstInstanced('box', {
        origin: _oPos,
        count: lite ? 8 : 14,
        delay,
        life: 1.15,
        spreadRadius: R * 0.38,
        speedMin: 2.2,
        speedMax: 5.2,
        upMin: 2.0,
        upMax: 4.8,
        drag: 1.8,
        gravity: 11.2,
        scaleMin: 0.16,
        scaleMax: 0.26,
        aspectX: 1.45,
        aspectY: 0.22,
        aspectZ: 0.85,
        colorA: PAL.eFlight.core,
        colorB: PAL.eFlight.mid,
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      if (t >= delay && !d.climaxFired && dt > 0) {
        fireServerCrashClimax(k, wx, wz, xSim, ySim, d);
      }

      // SDF BSOD crash-window crosshair -> transitions into crisp 700ms stun error halo
      if (d.bsodCross) {
        const strobe = 0.72 + 0.28 * Math.sin(t * 36.0);
        const op = t < delay
          ? smoothstep(0, 0.12, t) * (1.0 - 0.58 * beats.holdDip) * 0.92
          : (1.0 - smoothstep(0.0, 0.85, beats.aftermath)) * 0.78 * strobe;
        d.bsodCross.setVisible(op > 0.01);
        if (op > 0.01) {
          const s = t < delay
            ? R * lerp(2.15, 1.72, clamp01(t / delay))
            : R * (1.88 + 0.14 * beats.climax);
          d.bsodCross.setPos(wx, t < delay ? 0.06 : 0.12, wz);
          d.bsodCross.setRot(-HALF_PI, 0, 0);
          d.bsodCross.setScale(s, s, 1);
          d.bsodCross.setOpacity(op);
          d.bsodCross.setTime(t * (t < delay ? 1.4 : 2.8));
        }
      }

      // Toppled 42U cloud-rack plummet -> 85ms hold -> crashed bent cabinet -> double-flicker dissolve
      let ry = 0.36;
      let rotX = 0.55;
      let rotZ = 0.32;
      let rackOp = 1.0;
      let rackHdr = 0.95;

      if (t < holdStart) {
        const u = clamp01(t / Math.max(0.01, holdStart));
        ry = lerp(6.6, 1.35, easeInQuad(u));
        rotX = lerp(0.35, 1.15, u);
        rotZ = lerp(0.15, 0.65, u);
        rackOp = smoothstep(0, 0.12, u);
      } else if (t < delay) {
        // 85ms plummet-whine stillness right above floor
        const uH = remap(t, holdStart, delay);
        ry = lerp(1.35, 0.92, smoothstep(0, 0.75, uH));
        rotX = 1.18;
        rotZ = 0.68;
        rackHdr = lerp(0.95, 0.38, beats.holdDip);
      } else {
        // Crashed toppled 42U cabinet embedded in crater, double-flicker in Beat 5
        const postT = t - delay;
        const slamU = clamp01(postT / 0.045);
        ry = lerp(0.92, 0.34, easeInCubic(slamU));
        rotX = lerp(1.18, 1.46, slamU); // toppled sideways onto floor
        rotZ = 0.24;
        const flicker = beats.aftermath > 0.05 && beats.aftermath < 0.55
          ? (Math.sin(beats.aftermath * Math.PI * 6.0) > -0.35 ? 1.0 : 0.25)
          : 1.0;
        rackOp = (1.0 - smoothstep(0.65, 1.0, beats.aftermath)) * flicker;
        rackHdr = lerp(1.15, PAL.eFlight.peak, beats.climax);
      }

      if (d.rackBody) {
        d.rackBody.setVisible(rackOp > 0.01);
        if (rackOp > 0.01) {
          d.rackBody.setPos(wx, ry, wz);
          d.rackBody.setRot(rotX, d.rackYaw, rotZ);
          d.rackBody.setScale(0.76, 1.72, 0.64);
          d.rackBody.setOpacity(rackOp);
          d.rackBody.setDissolve(beats.aftermath);
          d.rackBody.setHdr(rackHdr);
          d.rackBody.setTime(t);
        }
      }

      if (d.rackRails) {
        d.rackRails.setVisible(rackOp > 0.01);
        if (rackOp > 0.01) {
          d.rackRails.setPos(wx, ry, wz);
          d.rackRails.setRot(rotX, d.rackYaw, rotZ);
          d.rackRails.setScale(0.84, 1.80, 0.72);
          d.rackRails.setOpacity(rackOp * 0.95);
          d.rackRails.setDissolve(beats.aftermath);
          d.rackRails.setHdr(lerp(1.25, PAL.eFlight.peak, beats.climax));
          d.rackRails.setTime(t);
        }
      }

      // Trailing #FF6E9E error-spark comet ribbon during plummet
      if (d.fallTrail) {
        syncLinearTrail(
          d.fallTrail, t, 0.02, delay,
          wx, 6.6, wz, wx, 0.4, wz,
          ctx.cameraPos, 0.34, d, '_ftT', 0.45,
        );
        const fOp = t <= delay + 0.14 ? (1.0 - smoothstep(delay, delay + 0.14, t)) * 0.88 : 0;
        d.fallTrail.setVisible(fOp > 0.01);
        d.fallTrail.setOpacity(fOp);
        d.fallTrail.setTime(t);
      }

      // BSOD violet-rose shatter shock skirt (exact 1.5m radius)
      if (d.shockRing) {
        const active = t >= delay;
        const su = active ? clamp01((t - delay) / 0.52) : 0;
        const sOp = active ? (1.0 - smoothstep(0.32, 1.0, su)) * 0.96 : 0;
        d.shockRing.setVisible(sOp > 0.01);
        if (sOp > 0.01) {
          const rad = R * lerp(0.30, 1.04, easeOutExpo(su));
          d.shockRing.setPos(wx, 0.08, wz);
          d.shockRing.setScale(rad, 1.0, rad);
          d.shockRing.setOpacity(sOp);
          d.shockRing.setDissolve(smoothstep(0.42, 1.0, su));
          d.shockRing.setHdr(lerp(PAL.eFlight.peak, 1.2, su));
          d.shockRing.setTime(t);
        }
      }

      // Crackling short-circuit BSOD lightning across broken rack during 700ms stun
      if (d.arc) {
        const aOp = t >= delay ? (1.0 - smoothstep(0.0, 0.65, beats.aftermath)) * 0.9 : 0;
        if (aOp <= 0.01) {
          d.arc.setVisible(false);
        } else {
          const stepF = Math.floor(t * 24.0);
          const a0 = d.rackYaw + Math.sin(stepF * 1.7) * 0.4;
          _v2.set(wx - Math.cos(a0) * 0.82, 0.45, wz - Math.sin(a0) * 0.82);
          _v3.set(wx + Math.cos(a0) * 0.82, 0.68, wz + Math.sin(a0) * 0.82);
          _lOpts.cameraPos = ctx.cameraPos;
          _lOpts.seed = stepF * 41 + 19;
          _lOpts.jitter = 0.28;
          _lOpts.widthStart = 0.11;
          _lOpts.widthEnd = 0.05;
          _lOpts.archY = 0.24;
          d.arc.update(_v2, _v3, _lOpts);
          d.arc.setOpacity(aOp);
          d.arc.setDissolve(beats.aftermath);
          d.arc.setTime(t);
        }
      }
    },
  });

  return sharedData;
}

// ---------------------------------------------------------------------------
// 8. R (Ground) — Cloud Migration (`Curved Refractive Dome/Wall`, 5000ms flight)
//    + Hard-CC `downed` (`ccBreak`) shatter & smooth `expire` decompression
// ---------------------------------------------------------------------------
function spawnFlightDownedShatter(k, sid, wx, wz) {
  k.pulseRim(sid, PAL.eFlight.hexCore, 1.8, 0.35);
  triggerImpactPost(k, wx, FLIGHT_Y * 0.6, wz, IMP_FLIGHT_DOWNED, 1.0);
  k.bloomPulse(0.50, 0.18);
  k.lightWorld(wx, FLIGHT_Y, wz, PAL.eFlight.hexCore, 14, 0.28);
  k.shake(0.16);

  if (!k.vfxPool) return;
  const lite = !!k.lite;

  k.spawnEffect({
    dur: 0.62,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.28,
    hdrPeak: PAL.eFlight.peak,
    onInit(ctx) {
      const d = ctx.data;
      // Violently fracturing cumulus cupola flashing BSOD rose-white error cracks
      d.shatterDome = ctx.mesh('dome', 'energyDome', {
        base: PAL.eFlight.dark,
        rim: PAL.eFlight.core,
        hot: PAL.eFlight.white,
        fresnelPower: 2.0,
        contactWidth: 0.5,
        hdrBoost: PAL.eFlight.peak,
      });

      // Jagged BSOD error-glass shards exploding out of the shattered cloud platform
      _oPos.x = wx; _oPos.y = FLIGHT_Y; _oPos.z = wz;
      d.shards = ctx.burstInstanced('shard', {
        origin: _oPos,
        count: lite ? 9 : 16,
        life: 0.58,
        spreadRadius: 0.75,
        speedMin: 2.8,
        speedMax: 6.4,
        upMin: 0.6,
        upMax: 3.4,
        drag: 1.8,
        gravity: 11.0,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.eFlight.white,
        colorB: PAL.eFlight.core,
        hdr: 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / 0.42);
      if (d.shatterDome) {
        const op = (1.0 - smoothstep(0.15, 1.0, u)) * 0.95;
        d.shatterDome.setVisible(op > 0.01);
        if (op > 0.01) {
          const rad = lerp(1.55, 2.35, easeOutExpo(u));
          d.shatterDome.setPos(wx, lerp(FLIGHT_Y, 0.8, easeInQuad(u)), wz);
          d.shatterDome.setScale(rad, -0.75 * (1.0 - u * 0.4), rad);
          d.shatterDome.setOpacity(op);
          d.shatterDome.setDissolve(clamp01(u * 1.25));
          d.shatterDome.setHdr(lerp(PAL.eFlight.peak, 1.0, u));
          d.shatterDome.setTime(t * 2.5);
        }
      }
    },
  });
}

function endCloudMigration(k, sid, why = 'expire', fallbackX = 0, fallbackZ = 0) {
  const rec = sid != null ? _flightActive.get(sid) : null;
  let wx = fallbackX;
  let wz = fallbackZ;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'feet', _v0);
    wx = _v0.x;
    wz = _v0.z;
  }

  if (rec) {
    rec.data.ended = true;
    rec.data.endWhy = why;
    if (why === 'downed') {
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      _flightActive.delete(sid);
      spawnFlightDownedShatter(k, sid, wx, wz);
      return;
    }
    if (why === 'land' || why === 'death') {
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      _flightActive.delete(sid);
      return;
    }
    // Natural expire: allow smooth 450ms cumulus decompression tail
    rec.data.expireAt = rec.data.lastT;
    _flightActive.delete(sid);
    return;
  }

  if (why === 'downed') {
    spawnFlightDownedShatter(k, sid, wx, wz);
  }
}

function castCloudMigration(k, m) {
  const sid = m && m.sid;
  const me = k.me(m);

  // Stop any previous stale flight effect cleanly
  if (sid != null && _flightActive.has(sid)) {
    const prev = _flightActive.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    _flightActive.delete(sid);
  }

  const flightMs = (m && m.ms > 0) ? m.ms : 5000;
  const flightDur = clamp(flightMs / 1000, 0.5, 10.0); // 5.0 s authoritative
  const holdEnd = 0.080; // 80ms lift-off compression
  const climaxEnd = 0.24;
  const sustainEnd = flightDur;
  const dur = flightDur + 0.45; // 5.45 s including smooth decompression tail
  const lite = !!k.lite;

  k.recoil(sid, 'r', 0.75);
  k.pulseRim(sid, PAL.rGround.hexMid, 1.5, 0.40);

  if (!k.vfxPool) return false;

  let sharedData = null;
  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: holdEnd,
    holdStart: 0.01,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.rGround.peak,
    onInit(ctx) {
      const d = ctx.data;
      sharedData = d;
      d.climaxFired = false;
      d.ended = false;
      d.endWhy = '';
      d.expireAt = -1;
      d.lastT = 0;
      d.sawFlightTag = false;

      // Crisp 1.6m upward-chevron cloud-migration launch pad -> persistent ground altitude compass
      d.groundCompass = ctx.mesh('sigil', 'plane', {
        style: 1,
        core: PAL.rGround.core,
        primary: PAL.rGround.mid,
        secondary: PAL.rGround.dark,
        spinDir: 0.7,
      });

      // Authoritative ground-pinned altitude shadow stencil + lift-off compression ring
      d.groundStencil = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.rGround.dark,
        mid: PAL.rGround.mid,
        inner: PAL.rGround.dark,
        hot: PAL.rGround.core,
        swirlTwist: 1.2,
        spinSpeed: 0.65,
        radialSpeed: 0.35,
        serration: 0.16,
        hdrBoost: 1.2,
        additive: false,
      });

      // Vertical lift-off uplift ring + subtle ground-to-cloud dotted altitude tether
      d.tether = ctx.mesh('beam', 'beam', {
        dark: PAL.rGround.dark,
        mid: PAL.rGround.mid,
        core: PAL.rGround.core,
        scrollSpeed: -3.2,
        contactWidth: 0.55,
        hdrBoost: 1.2,
      });

      // Inverted sculpted stratospheric server-cloud cupola cradling Arch at +2.4m
      d.cloudBowl = ctx.mesh('dome', 'energyDome', {
        base: PAL.rGround.dark,
        rim: PAL.rGround.mid,
        hot: PAL.rGround.core,
        fresnelPower: 2.2,
        contactWidth: 0.75,
        hdrBoost: 1.65,
      });

      // Upper sunlit cumulus crest ring giving volumetric depth
      d.cloudCrest = ctx.mesh('dome', 'domeHalf', {
        base: PAL.rGround.mid,
        rim: PAL.rGround.core,
        hot: PAL.rGround.core,
        fresnelPower: 2.6,
        contactWidth: 0.65,
        hdrBoost: 1.35,
      });

      // DEPTH_FADE_GLSL cumulus mist underside cushion
      d.mist = ctx.mesh('smoke', 'plane', {
        shadow: PAL.rGround.dark,
        lit: PAL.rGround.mid,
        softRange: 0.9,
      });

      // Floating miniature lavender data-center racks tucked in cloud mist (6-10 box instances)
      _oPos.x = me.x * S; _oPos.y = FLIGHT_Y; _oPos.z = me.y * S;
      d.miniRacks = ctx.swarmInstanced('box', {
        mode: 'custom',
        origin: _oPos,
        count: lite ? 6 : 10,
        life: dur,
        colorA: PAL.rGround.dark,
        colorB: PAL.rGround.core,
        hdr: 1.4,
      });

      // Drifting cumulus wisps during Beat 5 natural decompression
      d.wisps = ctx.swarmInstanced('glint', {
        mode: 'custom',
        origin: _oPos,
        count: lite ? 6 : 10,
        life: dur,
        colorA: PAL.rGround.core,
        colorB: PAL.rGround.mid,
        hdr: 1.5,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      d.lastT = t;

      k.socketPos(sid, 'feet', _v0);
      const wx = _v0.x;
      const wz = _v0.z;

      // Live gameplay fallback sync: detect stance exit or hard-CC takedown automatically
      if (dt > 0 && sid != null && !d.ended && t > 0.25) {
        const ent = k.ent(sid);
        const tags = typeof k.kitTags === 'function' ? k.kitTags(sid) : null;
        if (tags && tags.stance === 'flight') d.sawFlightTag = true;
        if (ent && ent.dead) {
          d.ended = true;
          d.expireAt = t;
        } else if (d.sawFlightTag && tags && tags.stance !== 'flight' && t < sustainEnd - 0.15) {
          const stunned = !!(ent && (ent.stunUntil > 0 || (ent.buffs && ent.buffs.indexOf('cc:') >= 0)));
          d.ended = true;
          d.expireAt = t;
          if (stunned) {
            spawnFlightDownedShatter(k, sid, wx, wz);
            d.endWhy = 'downed';
          }
        }
      }

      if (t >= holdEnd && !d.climaxFired && dt > 0) {
        d.climaxFired = true;
        triggerImpactPost(k, wx, 0.9, wz, IMP_R_GROUND, 1.0);
        k.bloomPulse(0.50, 0.22);
        k.lightWorld(wx, 1.2, wz, PAL.rGround.hexMid, 15, 0.35);
        k.shake(0.11);
      }

      // Compute decompression erosion envelope
      const effAfter = d.expireAt >= 0
        ? clamp01((t - d.expireAt) / 0.45)
        : beats.aftermath;
      if (d.endWhy === 'downed') {
        if (d.cloudBowl) d.cloudBowl.setVisible(false);
        if (d.cloudCrest) d.cloudCrest.setVisible(false);
        if (d.mist) d.mist.setVisible(false);
        if (d.tether) d.tether.setVisible(false);
        if (d.groundStencil) d.groundStencil.setVisible(false);
        if (d.groundCompass) d.groundCompass.setVisible(false);
        return;
      }

      // Smooth ascent (0.08..0.38s), 1.50s hover bob, smooth descent during Beat 5
      const riseU = t < holdEnd ? 0 : easeOutCubic(clamp01((t - holdEnd) / 0.30));
      const hoverBob = Math.sin((t / 1.50) * TWO_PI) * 0.095 * (1.0 - effAfter);
      const cloudY = lerp(0.18, FLIGHT_Y, riseU) * (1.0 - 0.88 * easeInQuad(effAfter)) + hoverBob;
      const aliveMul = 1.0 - smoothstep(0.15, 1.0, effAfter);

      // Ground-pinned altitude shadow stencil locked at exact (wx, 0.04, wz) — zero drift!
      if (d.groundStencil) {
        const gOp = (t < holdEnd ? smoothstep(0, holdEnd, t) * 0.85 : aliveMul * 0.88);
        d.groundStencil.setVisible(gOp > 0.01);
        if (gOp > 0.01) {
          const rad = t < holdEnd
            ? lerp(1.75, 0.95, clamp01(t / holdEnd))
            : 0.96 + 0.25 * beats.climax;
          d.groundStencil.setPos(wx, 0.04, wz);
          d.groundStencil.setScale(rad, 1.0, rad);
          d.groundStencil.setOpacity(gOp);
          d.groundStencil.setDissolve(effAfter);
          d.groundStencil.setHdr(lerp(1.1, PAL.rGround.peak, beats.climax * 0.75));
          d.groundStencil.setTime(t);
        }
      }

      // Crisp ground altitude compass & launch pad at (wx, 0.055, wz)
      if (d.groundCompass) {
        const cOp = (t < holdEnd ? smoothstep(0, holdEnd, t) * 0.92 : aliveMul * 0.72);
        d.groundCompass.setVisible(cOp > 0.01);
        if (cOp > 0.01) {
          const sc = t < holdEnd
            ? lerp(3.2, 2.0, beats.holdDip)
            : 2.05 + 0.55 * beats.climax;
          d.groundCompass.setPos(wx, 0.055, wz);
          d.groundCompass.setRot(-HALF_PI, 0, 0);
          d.groundCompass.setScale(sc, sc, 1);
          d.groundCompass.setOpacity(cOp);
          d.groundCompass.setTime(t);
        }
      }

      // Dotted vertical altitude tether anchoring cloud platform to ground shadow
      if (d.tether) {
        const tOp = t >= holdEnd ? aliveMul * (0.34 + 0.42 * beats.climax) : 0;
        d.tether.setVisible(tOp > 0.01 && cloudY > 0.25);
        if (tOp > 0.01 && cloudY > 0.25) {
          d.tether.setPos(wx, cloudY - 0.15, wz);
          d.tether.setRot(HALF_PI, 0, 0);
          const w = 0.26 + 0.45 * beats.climax;
          d.tether.setScale(w, w, Math.max(0.1, cloudY - 0.2));
          d.tether.setOpacity(tOp);
          d.tether.setDissolve(effAfter);
          d.tether.setHdr(lerp(1.15, PAL.rGround.peak, beats.climax));
          d.tether.setTime(t);
        }
      }

      // Inverted stratospheric server-cloud cupola (curved refractive dome)
      if (d.cloudBowl) {
        const bOp = t >= holdEnd * 0.5 ? aliveMul * 0.90 : 0;
        d.cloudBowl.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          const rad = lerp(0.55, 1.52, riseU) * (1.0 + 0.16 * beats.climax);
          d.cloudBowl.setPos(wx, cloudY + 0.16, wz);
          d.cloudBowl.setScale(rad, -0.72 * lerp(0.4, 1.0, riseU), rad);
          d.cloudBowl.setOpacity(bOp);
          d.cloudBowl.setDissolve(effAfter);
          d.cloudBowl.setHdr(lerp(1.35, PAL.rGround.peak, beats.climax));
          d.cloudBowl.setTime(t);
        }
      }

      // Sunlit upper cumulus crest
      if (d.cloudCrest) {
        const uOp = t >= holdEnd ? aliveMul * 0.62 : 0;
        d.cloudCrest.setVisible(uOp > 0.01);
        if (uOp > 0.01) {
          const rad = lerp(0.5, 1.58, riseU) * (1.0 + 0.12 * beats.climax);
          d.cloudCrest.setPos(wx, cloudY + 0.12, wz);
          d.cloudCrest.setScale(rad, 0.42 * riseU, rad);
          d.cloudCrest.setOpacity(uOp);
          d.cloudCrest.setDissolve(effAfter);
          d.cloudCrest.setHdr(lerp(1.25, PAL.rGround.peak, beats.climax));
          d.cloudCrest.setTime(t * 0.8);
        }
      }

      // DEPTH_FADE_GLSL cumulus underside mist
      if (d.mist) {
        const mOp = t >= holdEnd ? aliveMul * 0.58 : 0;
        d.mist.setVisible(mOp > 0.01);
        if (mOp > 0.01) {
          const sc = 3.2 * riseU * (1.0 + 0.25 * effAfter);
          d.mist.setPos(wx, cloudY - 0.18, wz);
          d.mist.setRot(-HALF_PI, t * 0.35, 0);
          d.mist.setScale(sc, sc, 1);
          d.mist.setOpacity(mOp);
          d.mist.setDissolve(effAfter);
        }
      }

      // Floating miniature lavender data-center racks tucked in cloud mist
      if (d.miniRacks) {
        const cnt = d.miniRacks.count;
        for (let i = 0; i < cnt; i += 1) {
          const ang = (i / cnt) * TWO_PI + t * 0.72;
          const r = (i % 2 === 0 ? 1.15 : 0.82) * riseU;
          const sc = aliveMul * riseU * (i % 2 === 0 ? 0.16 : 0.11);
          if (sc <= 0.005 || t < holdEnd) {
            d.miniRacks.setInstance(i, wx, cloudY, wz, 0, 0, 0, 0, 0, 0, PAL.rGround.hexDark, 0.1);
            continue;
          }
          d.miniRacks.setInstance(
            i,
            wx + Math.cos(ang) * r,
            cloudY - 0.24 + Math.sin(t * 2.4 + i * 1.3) * 0.09,
            wz + Math.sin(ang) * r,
            0, -ang, 0,
            sc * 0.85, sc * 1.75, sc * 0.7,
            i % 3 === 0 ? PAL.rGround.hexCore : (i % 2 === 0 ? PAL.rGround.hexMid : PAL.rGround.hexDark),
            i % 3 === 0 ? 1.85 : 1.05,
          );
        }
      }

      // Drifting cumulus wisps during lift-off climax & natural Beat 5 decompression
      if (d.wisps) {
        const cnt = d.wisps.count;
        const showWisp = (beats.climax > 0.05 || effAfter > 0.02) && effAfter < 0.99;
        for (let i = 0; i < cnt; i += 1) {
          if (!showWisp) {
            d.wisps.setInstance(i, wx, cloudY, wz, 0, 0, 0, 0, 0, 0, PAL.rGround.hexDark, 0.1);
            continue;
          }
          const ang = (i / cnt) * TWO_PI + t * 1.1;
          const drift = effAfter > 0.02 ? effAfter : (1.0 - beats.climax);
          const r = lerp(0.95, 2.35, easeOutQuad(drift));
          const sc = 0.28 * (1.0 - smoothstep(0.45, 1.0, drift));
          d.wisps.setInstance(
            i,
            wx + Math.cos(ang) * r,
            cloudY + 0.12 + drift * 0.55,
            wz + Math.sin(ang) * r,
            0, 0, 0,
            sc, sc, sc,
            i % 2 === 0 ? PAL.rGround.hexCore : PAL.rGround.hexMid,
            lerp(2.0, 0.7, drift),
          );
        }
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = _flightActive.get(sid);
        if (cur && cur.data === sharedData) _flightActive.delete(sid);
      }
    },
  });

  if (sid != null && handle && sharedData) {
    trimMap(_flightActive);
    _flightActive.set(sid, { handle, data: sharedData, ts: nowMs(), dur: flightDur });
  }

  return true;
}

// ---------------------------------------------------------------------------
// 9. R (Flight) — Land (`Fault-Line Rupture`, 300px tectonic cloud-burst)
// ---------------------------------------------------------------------------
function fireLandClimax(k, wx, wz, xSim, ySim, d) {
  if (d && d.climaxFired) return;
  if (d) d.climaxFired = true;
  triggerImpactPost(k, wx, 0.35, wz, IMP_R_FLIGHT, 1.0);
  k.bloomPulse(0.55, 0.25);
  k.light(xSim, ySim, 1.15, PAL.rFlight.hexMid, 18, 0.40);
  k.shake(0.22);
}

function spawnLandSlam(k, m, xSim, ySim) {
  const sid = m && m.sid;
  const R = ((m && m.r) || 300) * S; // 3.00 m authoritative radius
  const holdEnd = 0.065; // 65ms steep vertical drop plunge
  const climaxEnd = 0.17;
  const sustainEnd = 0.68;
  const dur = 1.38;
  const wx = xSim * S;
  const wz = ySim * S;
  const lite = !!k.lite;

  // Cleanly hand off from active Cloud Migration flight platform
  endCloudMigration(k, sid, 'land', wx, wz);

  k.recoil(sid, 'r', 0.9);
  k.pulseRim(sid, PAL.rFlight.hexMid, 1.6, 0.35);

  if (!k.vfxPool) {
    fireLandClimax(k, wx, wz, xSim, ySim, null);
    return null;
  }

  let sharedData = null;

  k.spawnEffect({
    dur,
    buildupEnd: 0.03,
    telegraphEnd: holdEnd,
    holdStart: 0.01,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.rFlight.peak,
    onInit(ctx) {
      const d = ctx.data;
      sharedData = d;
      d.climaxFired = false;
      d.baseYaw = ctx.rng() * TWO_PI;

      // Exact 300px (3.0m) landing perimeter flash ring around ground shadow stencil
      d.landPad = ctx.mesh('sigil', 'plane', {
        style: 0,
        core: PAL.rFlight.core,
        primary: PAL.rFlight.mid,
        secondary: PAL.rFlight.accent,
        spinDir: 1.4,
      });

      // Vertical warm orange-violet atmospheric reentry plunge cone (+2.4m -> 0.04m)
      d.plungeBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.rFlight.dark,
        mid: PAL.rFlight.mid,
        core: PAL.rFlight.core,
        scrollSpeed: 7.5,
        contactWidth: 0.65,
        hdrBoost: 2.4,
      });

      // Reentry dive trail streaming behind Arch's vertical plunge
      d.plungeTrail = ctx.trail({
        outer: PAL.rFlight.accent,
        mid: PAL.rFlight.mid,
        hot: PAL.rFlight.core,
        scrollSpeed: 6.0,
        hdrBoost: 2.3,
      });

      // Explosive 3.0m violet-orange tectonic cloud-burst shockwave disc
      d.shockDisc = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.rFlight.dark,
        mid: PAL.rFlight.mid,
        inner: PAL.rFlight.accent,
        hot: PAL.rFlight.core,
        swirlTwist: 0.8,
        spinSpeed: 0.85,
        radialSpeed: -1.65,
        serration: 0.38,
        hdrBoost: PAL.rFlight.peak,
        additive: true,
      });

      // 3 radial jagged basalt-cloud Fault-Line Rupture slabs spanning exact 3.0m radius
      d.slab0 = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.rFlight.dark,
        mid: PAL.rFlight.mid,
        core: PAL.rFlight.core,
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 1.45,
      });
      d.slab1 = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.rFlight.dark,
        mid: PAL.rFlight.mid,
        core: PAL.rFlight.core,
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 1.45,
      });
      d.slab2 = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.rFlight.dark,
        mid: PAL.rFlight.mid,
        core: PAL.rFlight.core,
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 1.45,
      });

      // Billowing violet-orange cloud-ring wake & swirling landing dust (DEPTH_FADE_GLSL)
      d.dust = ctx.mesh('smoke', 'plane', {
        shadow: PAL.rFlight.dark,
        lit: PAL.rFlight.mid,
        softRange: 0.9,
      });

      // 16 (desktop) / 9 (mobile) tumbling basalt-cloud chunks
      _oPos.x = wx; _oPos.y = 0.25; _oPos.z = wz;
      d.chunks = ctx.burstInstanced('debris', {
        origin: _oPos,
        count: lite ? 9 : 16,
        delay: holdEnd,
        life: 1.05,
        spreadRadius: R * 0.42,
        speedMin: 3.2,
        speedMax: 7.2,
        upMin: 2.8,
        upMax: 6.2,
        drag: 1.6,
        gravity: 11.8,
        scaleMin: 0.16,
        scaleMax: 0.32,
        colorA: PAL.rFlight.mid,
        colorB: PAL.rFlight.dark,
        hdr: 1.25,
      });

      // Swirling orange-violet reentry dust embers lingering across the 3.0m slow crater
      d.reentrySwirl = ctx.swarmInstanced('glint', {
        mode: 'vortex',
        origin: _oPos,
        count: lite ? 8 : 14,
        delay: holdEnd,
        life: 1.25,
        radius: R * 0.88,
        height: 1.1,
        speed: 2.4,
        scaleMin: 0.18,
        scaleMax: 0.34,
        colorA: PAL.rFlight.mid,
        colorB: PAL.rFlight.accent,
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      if (t >= holdEnd && !d.climaxFired && dt > 0) {
        fireLandClimax(k, wx, wz, xSim, ySim, d);
      }

      // 300px (3.0m) landing circle perimeter flash
      if (d.landPad) {
        const pOp = t < holdEnd
          ? smoothstep(0, holdEnd * 0.6, t) * 0.92
          : (1.0 - smoothstep(holdEnd, holdEnd + 0.35, t)) * 0.85;
        d.landPad.setVisible(pOp > 0.01);
        if (pOp > 0.01) {
          const s = R * 2.0 * (t < holdEnd ? lerp(1.08, 0.96, beats.holdDip) : 1.02);
          d.landPad.setPos(wx, 0.06, wz);
          d.landPad.setRot(-HALF_PI, 0, 0);
          d.landPad.setScale(s, s, 1);
          d.landPad.setOpacity(pOp);
          d.landPad.setTime(t * 2.2);
        }
      }

      // 65ms vertical reentry plunge cone from +2.4m to floor
      if (d.plungeBeam) {
        const bOp = t < holdEnd + 0.12
          ? (t < holdEnd ? smoothstep(0, 0.025, t) : (1.0 - smoothstep(holdEnd, holdEnd + 0.12, t))) * 0.95
          : 0;
        d.plungeBeam.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          const topY = t < holdEnd ? lerp(FLIGHT_Y + 0.6, 2.0, clamp01(t / holdEnd)) : 2.2;
          const rad = t < holdEnd ? 0.55 : lerp(0.95, 0.25, clamp01((t - holdEnd) / 0.12));
          d.plungeBeam.setPos(wx, topY, wz);
          d.plungeBeam.setRot(HALF_PI, 0, 0);
          d.plungeBeam.setScale(rad, rad, topY - 0.02);
          d.plungeBeam.setOpacity(bOp);
          d.plungeBeam.setHdr(lerp(1.9, PAL.rFlight.peak, beats.climax));
          d.plungeBeam.setTime(t);
        }
      }

      if (d.plungeTrail) {
        syncLinearTrail(
          d.plungeTrail, t, 0, holdEnd,
          wx, FLIGHT_Y + 0.5, wz, wx, 0.10, wz,
          ctx.cameraPos, 0.42, d, '_plT', 0.65,
        );
        const trOp = t <= holdEnd + 0.16 ? (1.0 - smoothstep(holdEnd, holdEnd + 0.16, t)) * 0.9 : 0;
        d.plungeTrail.setVisible(trOp > 0.01);
        d.plungeTrail.setOpacity(trOp);
        d.plungeTrail.setTime(t);
      }

      // Explosive 3.0m violet-orange tectonic cloud-burst shockwave disc
      if (d.shockDisc) {
        const active = t >= holdEnd;
        const su = active ? clamp01((t - holdEnd) / 0.62) : 0;
        const sOp = active ? (1.0 - smoothstep(0.32, 1.0, su)) * 0.98 : 0;
        d.shockDisc.setVisible(sOp > 0.01);
        if (sOp > 0.01) {
          const rad = R * lerp(0.24, 1.04, easeOutExpo(su));
          d.shockDisc.setPos(wx, 0.09, wz);
          d.shockDisc.setScale(rad, 1.0, rad);
          d.shockDisc.setOpacity(sOp);
          d.shockDisc.setDissolve(smoothstep(0.40, 1.0, su));
          d.shockDisc.setHdr(lerp(PAL.rFlight.peak, 1.05, su));
          d.shockDisc.setTime(t);
        }
      }

      // 3 radial jagged Fault-Line Rupture floor slabs spanning exact 3.0m radius
      const slabActive = t >= holdEnd && beats.aftermath < 0.99;
      const slabPop = slabActive ? easeOutExpo(clamp01((t - holdEnd) / 0.08)) : 0;
      const slabOp = slabActive ? (1.0 - smoothstep(0.60, 1.0, beats.aftermath)) : 0;
      const slabHdr = lerp(1.05, PAL.rFlight.peak, beats.climax);
      for (let i = 0; i < 3; i += 1) {
        const slab = i === 0 ? d.slab0 : (i === 1 ? d.slab1 : d.slab2);
        if (!slab) continue;
        slab.setVisible(slabOp > 0.01);
        if (slabOp > 0.01) {
          slab.setPos(wx, 0.02, wz);
          slab.setRot(0, d.baseYaw + (i * TWO_PI) / 3, 0);
          slab.setScale(1.45, 1.12 * slabPop, R * 0.98 * slabPop);
          slab.setOpacity(slabOp);
          slab.setDissolve(beats.aftermath);
          slab.setHdr(slabHdr);
          slab.setTime(t + i * 0.15);
        }
      }

      // Swirling DEPTH_FADE_GLSL landing dust ring
      if (d.dust) {
        const active = t >= holdEnd;
        const du = active ? clamp01((t - holdEnd) / 1.25) : 0;
        const dOp = active ? smoothstep(0, 0.10, du) * (1.0 - smoothstep(0.50, 1.0, du)) * 0.72 : 0;
        d.dust.setVisible(dOp > 0.01);
        if (dOp > 0.01) {
          const sc = R * lerp(1.15, 2.35, easeOutQuad(du));
          d.dust.setPos(wx, 0.18 + du * 0.48, wz);
          d.dust.setRot(-HALF_PI, du * 0.7, 0);
          d.dust.setScale(sc, sc, 1);
          d.dust.setOpacity(dOp);
          d.dust.setDissolve(smoothstep(0.42, 1.0, du));
        }
      }
    },
  });

  return sharedData;
}

// ---------------------------------------------------------------------------
// Stance & Message Dispatch Helpers
// ---------------------------------------------------------------------------
function isQFlightMsg(k, m) {
  if (!m) return false;
  if (m.fx === 'monolith') return false;
  if (m.fx === 'bombard') return true;
  if (fin(m.delay) && m.delay > 0 && m.delay <= 450) return true;
  if (fin(m.r) && m.r > 0 && m.r <= 162) return true;
  return isFlightStance(k, m.sid);
}

function isWFlightMsg(k, m) {
  if (!m) return false;
  if (m.fx === 'eventBus') return false;
  if (m.fx === 'carpetRun' || m.k === 'area') return true;
  if (m.k === 'proj' || m.k === 'hit') return false;
  return isFlightStance(k, m.sid);
}

function isEFlightMsg(k, m) {
  if (!m) return false;
  if (m.fx === 'breaker') return false;
  if (m.fx === 'serverCrash' || m.k === 'circle') return true;
  if (m.k === 'buff') return false;
  return isFlightStance(k, m.sid);
}

function isRLandMsg(k, m) {
  if (!m) return false;
  if (m.fx === 'cloudMigrate') return false;
  if (m.fx === 'landSlam' || m.k === 'circle') return true;
  if (m.k === 'flight' || m.k === 'ccBreak' || m.k === 'stance') return false;
  return isFlightStance(k, m.sid);
}

// ---------------------------------------------------------------------------
// Export Contract (`src/three/fx/skills/arch.js`)
// ---------------------------------------------------------------------------
export default {
  atk: {
    upgraded: true,
    speed: 1550,
    topology: 'Linear Rail',
    fire: fireAtk,
    hit: hitAtk,
  },

  q: {
    upgraded: true,
    topology: 'Architectural Drop',
    topologyByStance: {
      base: 'Architectural Drop',
      flight: 'Architectural Drop',
    },
    cast(k, m) {
      const p = k.at(m);
      const flight = isQFlightMsg(k, m);
      const data = flight
        ? spawnBombard(k, m, p.x, p.y, false)
        : spawnMonolithDrop(k, m, p.x, p.y, false);
      if (data) recordCastDedup(m && m.sid, 'q', p.x, p.y, data);
      // Preserve router.js authoritative telegraph.js circle + land()
      return false;
    },
    land(k, m, x, y) {
      const lx = fin(x) ? x : k.at(m).x;
      const ly = fin(y) ? y : k.at(m).y;
      const flight = isQFlightMsg(k, m);
      const prevData = consumeCastDedup(m && m.sid, 'q', lx, ly, 1400);
      if (prevData) {
        if (flight) fireBombardClimax(k, lx * S, ly * S, lx, ly, prevData);
        else fireMonolithClimax(k, lx * S, ly * S, lx, ly, ((m && m.r) || 170) * S, prevData);
        return;
      }
      if (flight) spawnBombard(k, m, lx, ly, true);
      else spawnMonolithDrop(k, m, lx, ly, true);
    },
  },

  w: {
    upgraded: true,
    topology: 'Linear Rail',
    topologyByStance: {
      base: 'Linear Rail',
      flight: 'Fault-Line Rupture',
    },
    cast(k, m) {
      if (isWFlightMsg(k, m)) {
        const me = k.me(m);
        const ox = fin(m && m.x) ? m.x : me.x;
        const oy = fin(m && m.y) ? m.y : me.y;
        const data = spawnCarpetRun(k, m, false);
        if (data) recordCastDedup(m && m.sid, 'w', ox, oy, data);
        // Preserve router.js authoritative telegraph.js 700x140 lane + land()
        return false;
      }
      return castEventBus(k, m);
    },
    land(k, m, x, y) {
      if (!isWFlightMsg(k, m)) return;
      const lx = fin(x) ? x : k.at(m).x;
      const ly = fin(y) ? y : k.at(m).y;
      const prevData = consumeCastDedup(m && m.sid, 'w', m && m.x, m && m.y, 1200);
      if (prevData) {
        fireCarpetClimax(k, lx * S, ly * S, lx, ly, prevData, 0);
        return;
      }
      spawnCarpetRun(k, m, true);
    },
  },

  e: {
    upgraded: true,
    topology: 'Stepped Fractal Arcs',
    topologyByStance: {
      base: 'Stepped Fractal Arcs',
      flight: 'Architectural Drop',
    },
    cast(k, m) {
      if (isEFlightMsg(k, m)) {
        const p = k.at(m);
        const data = spawnServerCrash(k, m, p.x, p.y, false);
        if (data) recordCastDedup(m && m.sid, 'e', p.x, p.y, data);
        // Preserve router.js authoritative telegraph.js 150px circle + land()
        return false;
      }
      return castCircuitBreaker(k, m);
    },
    land(k, m, x, y) {
      if (!isEFlightMsg(k, m)) return;
      const lx = fin(x) ? x : k.at(m).x;
      const ly = fin(y) ? y : k.at(m).y;
      const prevData = consumeCastDedup(m && m.sid, 'e', lx, ly, 1400);
      if (prevData) {
        fireServerCrashClimax(k, lx * S, ly * S, lx, ly, prevData);
        return;
      }
      spawnServerCrash(k, m, lx, ly, true);
    },
  },

  r: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    topologyByStance: {
      base: 'Curved Refractive Dome/Wall',
      flight: 'Fault-Line Rupture',
    },
    cast(k, m) {
      const sid = (m && (m.sid != null ? m.sid : m.id));
      // Explicit hard-CC takedown transition (`ccBreak` / `flight` with `on: 0`)
      if (m && m.k === 'ccBreak') {
        const p = k.at(m);
        endCloudMigration(k, sid, 'downed', p.x * S, p.y * S);
        return true;
      }
      if (m && m.k === 'flight') {
        if (m.on) return castCloudMigration(k, m);
        const p = k.at(m);
        endCloudMigration(k, sid, m.why || 'expire', p.x * S, p.y * S);
        return true;
      }
      if (m && m.k === 'stance') {
        if (m.name === 'flight') return castCloudMigration(k, m);
        const p = k.at(m);
        endCloudMigration(k, sid, 'expire', p.x * S, p.y * S);
        return true;
      }
      if (isRLandMsg(k, m)) {
        const p = k.at(m);
        const data = spawnLandSlam(k, m, p.x, p.y);
        if (data) recordCastDedup(sid, 'r', p.x, p.y, data);
        // Preserve router.js authoritative circle dispatch + land()
        return false;
      }
      return castCloudMigration(k, m);
    },
    land(k, m, x, y) {
      if (!isRLandMsg(k, m)) return;
      const lx = fin(x) ? x : k.at(m).x;
      const ly = fin(y) ? y : k.at(m).y;
      const sid = m && m.sid;
      const prevData = consumeCastDedup(sid, 'r', lx, ly, 800);
      if (prevData) {
        fireLandClimax(k, lx * S, ly * S, lx, ly, prevData);
        return;
      }
      spawnLandSlam(k, m, lx, ly);
    },
  },
};

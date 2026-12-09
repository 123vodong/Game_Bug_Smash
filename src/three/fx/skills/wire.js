/**
 * Champion AAA 3D VFX Module: Wire (`wire`) — the UX Designer.
 *
 * Implements locked 3D silhouettes, programmer-office UI/UX design motifs
 * (Bezier-pen tangent handle darts, hand-drawn turquoise vector-ink splines,
 * Figma Auto Layout smart-guide ruler planes with pixel-spacing ticks, Lo-Fi
 * wireframe placeholder bounding boxes, and a colossal 700x300 px beveled
 * Final Mockup artboard monolith with registration crop-marks), 3-value HDR
 * palettes (selective bloom strictly on hot cores > 1.05), 5-beat choreography
 * with 50-110ms pre-impact holds, depth-softened shaders, and deterministic
 * scrubbable `evaluateAt(t)` timelines with zero per-frame allocations and
 * deterministic seeded RNG.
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

const PI = Math.PI;
const TAU = PI * 2;
const HALF_PI = PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#0D302A', mid: '#35E0C0', core: '#FFFFFF',
    hexDark: 0x0d302a, hexMid: 0x35e0c0, hexCore: 0xffffff, hdr: 2.1,
  },
  q: {
    dark: '#0A2E28', mid: '#35E0C0', core: '#E0FFF9',
    hexDark: 0x0a2e28, hexMid: 0x35e0c0, hexCore: 0xe0fff9, hdr: 2.5,
  },
  w: {
    dark: '#10302B', mid: '#7EF0DC', core: '#FFFFFF', accent: '#FF5E7E',
    hexDark: 0x10302b, hexMid: 0x7ef0dc, hexCore: 0xffffff, hexAccent: 0xff5e7e, hdr: 2.4,
  },
  e: {
    dark: '#0B2624', mid: '#35E0C0', core: '#FFFFFF',
    hexDark: 0x0b2624, hexMid: 0x35e0c0, hexCore: 0xffffff, hdr: 2.7,
  },
  r: {
    dark: '#092420', mid: '#2AD0B0', core: '#FFFFFF',
    hexDark: 0x092420, hexMid: 0x2ad0b0, hexCore: 0xffffff, hdr: 3.1,
  },
};

// Pre-allocated module-level scratch vectors, quaternions & option objects (zero per-frame alloc)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _eTmp = new THREE.Euler(0, 0, 0, 'XYZ');

/**
 * Composes world-yaw -> local-pitch -> local-roll into default 'XYZ' Euler angles
 * with zero per-frame allocations so pooled meshes never mutate rotation.order.
 */
function composeYawPitchRoll(yaw, pitch, roll, out) {
  _qA.setFromAxisAngle(_axisY, yaw);
  if (pitch !== 0) {
    _qB.setFromAxisAngle(_axisX, pitch);
    _qA.multiply(_qB);
  }
  if (roll !== 0) {
    _qC.setFromAxisAngle(_axisZ, roll);
    _qA.multiply(_qC);
  }
  out.setFromQuaternion(_qA, 'XYZ');
  return out;
}

const _impOpts = {
  worldPos: _vPost,
  dur: 0.30,
  washA: '#0b2624',
  washB: '#35e0c0',
  shockwave: 0,
  shockDur: 0.28,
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

function clearImpactOpts() {
  _impOpts.dur = 0.30;
  _impOpts.washA = '#0b2624';
  _impOpts.washB = '#35e0c0';
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.28;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.05;
  _impOpts.impactMode = 4;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

// Bounded active-effect registries (auto-cleaned in onDispose)
const activeQShots = new Map();
const activeSketches = new Map();
const activeGuides = new Map();
const activePolyCages = new Map();
const recentWCasts = new Map();
const recentECasts = new Map();
const recentRCasts = new Map();

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function yawFromDir(dx, dz) {
  return Math.atan2(dx, dz);
}

function hasSketchMark(k, targetId) {
  if (targetId == null) return false;
  if (activeSketches.has(targetId)) return true;
  const e = k.ent(targetId);
  if (!e || !e.buffs) return false;
  return String(e.buffs).includes('sketch');
}

function distToSegmentSq(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  let t = ((px - ax) * vx + (pz - az) * vz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

// ---------------------------------------------------------------------------
// Shared Wireframe Status Helpers: Sketch Outline, Slow Ticks, Placeholder Cage
// ---------------------------------------------------------------------------

/**
 * Stamps a loose, subtly hand-jittered 4000ms turquoise wireframe bounding-outline
 * (8 corner vertex ticks + thin edge struts) floating lightly around a champion torso.
 */
function spawnSketchMark(k, victimId, wxFallback, wzFallback) {
  if (victimId != null) {
    const prev = activeSketches.get(victimId);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeSketches.delete(victimId);
  }
  if (activeSketches.size > 16) activeSketches.clear();

  const dur = 4.0;
  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.04,
    holdEnd: 0.085,
    climaxEnd: 0.16,
    sustainEnd: 3.65,
    hdrPeak: 2.3,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.wy = 0.22;
      d.seedPhase = ctx.rng() * TAU;

      // Loose hand-drawn wireframe torso cage (non-occluding thin rim)
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.1,
        contactWidth: 0.45,
        hdrBoost: 1.35,
        additive: true,
      });

      // 8 corner vertex ticks floating around the bounding box
      d.ticks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 8,
        life: dur,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.65,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null) {
        const ent = k.ent(d.vid);
        if (ent && ent.dead) {
          if (d.cage) d.cage.setVisible(false);
          if (d.ticks) {
            for (let i = 0; i < d.ticks.count; i += 1) {
              d.ticks.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            }
          }
          return;
        }
        if (ent) {
          k.socketPos(d.vid, 'feet', _vA);
          d.wx = _vA.x;
          d.wy = _vA.y + 0.16;
          d.wz = _vA.z;
        }
      }

      // Stepped 18fps hand-sketch micro-jitter (deterministic)
      const qT = Math.floor(t * 18) / 18;
      const jx = Math.sin(qT * 31.0 + d.seedPhase) * 0.032;
      const jz = Math.cos(qT * 23.0 + d.seedPhase) * 0.032;
      const rotY = Math.sin(qT * 9.0 + d.seedPhase) * 0.065;
      const fade = (1.0 - beats.aftermath) * smoothstep(0, 0.05, t);
      const pop = 1.0 + 0.16 * beats.climax - 0.08 * beats.holdDip;
      const boxW = 0.86 * pop;
      const boxH = 1.12 * pop;
      const halfW = boxW * 0.52;

      if (d.cage) {
        d.cage
          .setVisible(fade > 0.01)
          .setPos(d.wx + jx, d.wy, d.wz + jz)
          .setRot(0.03 * Math.sin(qT * 11.0), rotY, 0.03 * Math.cos(qT * 13.0))
          .setScale(boxW, boxH, boxW)
          .setOpacity(clamp01(fade * (0.48 + 0.40 * beats.climax)))
          .setDissolve(beats.aftermath)
          .setHdr(1.15 + 1.15 * beats.climax)
          .setTime(t);
      }

      if (d.ticks) {
        const tickScl = 0.072 * fade * (1.0 + 0.35 * beats.climax);
        const col = beats.climax > 0.25 ? PAL.q.hexCore : PAL.q.hexMid;
        const hdrTick = 1.35 + 1.05 * beats.climax;
        const cR = Math.cos(rotY);
        const sR = Math.sin(rotY);
        for (let i = 0; i < 8 && i < d.ticks.count; i += 1) {
          const sx = (i & 1) ? halfW : -halfW;
          const sy = (i & 2) ? boxH : 0.02;
          const sz = (i & 4) ? halfW : -halfW;
          const rx = sx * cR - sz * sR;
          const rz = sx * sR + sz * cR;
          d.ticks.setInstance(
            i,
            d.wx + jx + rx,
            d.wy + sy,
            d.wz + jz + rz,
            0, rotY, 0,
            tickScl, tickScl, tickScl,
            col, hdrTick,
          );
        }
      }
    },
    onDispose() {
      if (victimId != null) {
        const cur = activeSketches.get(victimId);
        if (cur && cur.handle === handle) activeSketches.delete(victimId);
      }
    },
  });

  if (victimId != null && handle) {
    activeSketches.set(victimId, { handle });
  }
}

/**
 * Cool cyan ankle-tick slow lines (1000ms) around target feet on Q Sketch hit.
 */
function spawnAnkleSlowTicks(k, victimId, wxFallback, wzFallback) {
  const dur = 1.0;
  k.spawnEffect({
    dur,
    instant: true,
    kind: 'hit',
    buildupEnd: 0,
    telegraphEnd: 0,
    holdStart: 0,
    holdEnd: 0,
    climaxEnd: 0.11,
    sustainEnd: 0.80,
    hdrPeak: 1.9,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.ticks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: k.lite ? 4 : 6,
        life: dur,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.45,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null) {
        const ent = k.ent(d.vid);
        if (ent && ent.dead) {
          if (d.ticks) {
            for (let i = 0; i < d.ticks.count; i += 1) {
              d.ticks.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            }
          }
          return;
        }
        if (ent) {
          k.socketPos(d.vid, 'feet', _vA);
          d.wx = _vA.x;
          d.wz = _vA.z;
        }
      }
      if (!d.ticks) return;
      const fade = (1.0 - beats.aftermath) * smoothstep(0, 0.06, t);
      const n = d.ticks.count;
      const rad = 0.56 - 0.06 * beats.climax;
      for (let i = 0; i < n; i += 1) {
        const ang = (i / n) * TAU - t * 2.1;
        const px = d.wx + Math.cos(ang) * rad;
        const pz = d.wz + Math.sin(ang) * rad;
        const py = 0.14 + (i % 2) * 0.12;
        d.ticks.setInstance(
          i,
          px, py, pz,
          0, -ang + HALF_PI, 0,
          0.18 * fade, 0.032 * fade, 0.035 * fade,
          (i % 2 === 0) ? PAL.q.hexMid : PAL.q.hexCore,
          1.25 + 0.55 * beats.climax,
        );
      }
    },
  });
}

/**
 * Faceted cyan low-poly wireframe placeholder bounding box encasing polymorphed victims
 * (E: 900ms, R: 1300ms; +150ms when Sketched via Wire's passive).
 */
function spawnPlaceholderCage(k, victimId, wxFallback, wzFallback, polySec, pal) {
  if (victimId != null) {
    const prev = activePolyCages.get(victimId);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activePolyCages.delete(victimId);
  }
  if (activePolyCages.size > 16) activePolyCages.clear();

  const p = pal || PAL.e;
  const dur = Math.max(0.45, polySec + 0.24);
  const sustainEnd = Math.max(0.30, polySec);

  const handle = k.spawnEffect({
    dur,
    instant: true,
    kind: 'hit',
    buildupEnd: 0,
    telegraphEnd: 0,
    holdStart: 0,
    holdEnd: 0,
    climaxEnd: 0.08,
    sustainEnd,
    hdrPeak: p.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.wy = 0.04;

      // Orthogonal beveled wireframe bounding-box struts (with DEPTH_FADE_GLSL floor seam)
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: p.dark,
        mid: p.mid,
        core: p.core,
        fresnelPower: 1.85,
        contactWidth: 0.55,
        hdrBoost: 1.75,
        additive: false,
      });

      // Faceted low-poly cyan interior placeholder hull
      d.facet = ctx.mesh('dome', 'icosahedron', {
        base: p.dark,
        rim: p.mid,
        hot: p.core,
        fresnelPower: 2.2,
        contactWidth: 0.50,
        hdrBoost: 1.35,
        additive: false,
      });

      // Floor placeholder footprint sigil (90-deg orthogonal cyber reticle)
      d.floorSigil = k.lite ? null : ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: p.mid,
        secondary: p.dark,
        core: p.core,
      });

      // 8 "PLACEHOLDER" corner crop ticks framing head and feet
      d.cornerTicks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 8,
        life: dur,
        colorA: p.core,
        colorB: p.mid,
        hdr: 1.85,
      });

      // Shattering polygon vertex dots as polymorph ends
      d.shatterDots = ctx.burstInstanced('box', {
        origin: { x: wxFallback, y: 0.95, z: wzFallback },
        count: k.lite ? 5 : 9,
        delay: sustainEnd,
        life: Math.max(0.22, dur - sustainEnd + 0.12),
        speedMin: 1.4,
        speedMax: 3.4,
        upMin: 0.4,
        upMax: 1.8,
        gravity: 2.2,
        drag: 2.4,
        scaleMin: 0.055,
        scaleMax: 0.105,
        colorA: p.core,
        colorB: p.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null) {
        const ent = k.ent(d.vid);
        if (ent && ent.dead) {
          if (d.cage) d.cage.setVisible(false);
          if (d.facet) d.facet.setVisible(false);
          if (d.floorSigil) d.floorSigil.setVisible(false);
          if (d.cornerTicks) {
            for (let i = 0; i < d.cornerTicks.count; i += 1) {
              d.cornerTicks.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            }
          }
          return;
        }
        if (ent) {
          k.socketPos(d.vid, 'feet', _vA);
          d.wx = _vA.x;
          d.wy = _vA.y;
          d.wz = _vA.z;
          if (d.shatterDots && t < sustainEnd) {
            d.shatterDots.setOrigin(d.wx, d.wy + 0.9, d.wz);
          }
        }
      }

      const fade = 1.0 - beats.aftermath;
      const snap = easeOutBack(clamp01(t / 0.07));
      const invFlash = (t >= 0.0 && t <= 0.045) ? 1.0 : 0.0;
      const boxW = lerp(1.38, 0.96, snap) * (1.0 + 0.06 * beats.climax);
      const boxH = lerp(1.92, 1.56, snap);

      if (d.cage) {
        d.cage
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy, d.wz)
          .setRot(0, invFlash * 0.25, 0)
          .setScale(boxW, boxH, boxW)
          .setOpacity(clamp01(fade * 0.94))
          .setDissolve(beats.aftermath)
          .setHdr(invFlash > 0.5 ? p.hdr : (1.35 + 0.95 * beats.climax))
          .setTime(t);
      }

      if (d.facet) {
        const fScl = 0.72 * fade * (0.88 + 0.12 * Math.sin(t * 7.0));
        d.facet
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy + boxH * 0.52, d.wz)
          .setRot(t * 0.45, t * 0.85, 0)
          .setScale(fScl, fScl * 1.25, fScl)
          .setOpacity(clamp01(fade * (0.42 + 0.35 * invFlash)))
          .setDissolve(beats.aftermath)
          .setHdr(invFlash > 0.5 ? p.hdr : 1.2)
          .setTime(t);
      }

      if (d.floorSigil) {
        const fs = boxW * 1.38;
        d.floorSigil
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy + 0.02, d.wz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(fs, fs, 1)
          .setOpacity(clamp01(fade * (0.65 + 0.35 * invFlash)))
          .setTime(t);
      }

      if (d.cornerTicks) {
        const half = boxW * 0.56;
        const tk = 0.085 * fade * (1.0 + 0.35 * invFlash);
        const col = invFlash > 0.5 ? p.hexCore : p.hexMid;
        const hdrTk = invFlash > 0.5 ? p.hdr : 1.55;
        for (let i = 0; i < 8 && i < d.cornerTicks.count; i += 1) {
          const cx = (i & 1) ? half : -half;
          const cy = (i & 2) ? (boxH + 0.04) : 0.06;
          const cz = (i & 4) ? half : -half;
          d.cornerTicks.setInstance(
            i,
            d.wx + cx, d.wy + cy, d.wz + cz,
            0, 0, 0,
            tk * 1.6, tk * 0.55, tk * 0.55,
            col, hdrTk,
          );
        }
      }
    },
    onDispose() {
      if (victimId != null) {
        const cur = activePolyCages.get(victimId);
        if (cur && cur.handle === handle) activePolyCages.delete(victimId);
      }
    },
  });

  if (victimId != null && handle) {
    activePolyCages.set(victimId, { handle });
  }
}

// ---------------------------------------------------------------------------
// AA — Basic Attack (`Linear Rail`) — Vector Bezier-Pen Handle Dart
// Palette: #0D302A / #35E0C0 / #FFFFFF (2.1x)
// ---------------------------------------------------------------------------

const atk = {
  upgraded: true,
  speed: 1700,

  fire(k, a, fromPos, toPos) {
    const sx = fromPos.x;
    const sy = fromPos.y;
    const sz = fromPos.z;
    const tx = toPos.x;
    const ty = toPos.y;
    const tz = toPos.z;

    const dx0 = tx - sx;
    const dz0 = tz - sz;
    const distWorld = Math.max(0.35, Math.hypot(dx0, dz0));
    const dirX0 = dx0 / distWorld;
    const dirZ0 = dz0 / distWorld;
    const maxRangeWorld = 4.70; // 470 px authoritative AA range

    const windup = 0.080; // 0-80ms wind-up with 30ms nib-flick hold [50ms, 80ms]
    const flightDur = Math.min(0.45, Math.max(0.055, distWorld / (1700 * k.S)));
    const totalDur = windup + flightDur + 0.065;

    // Beat 1 anticipation stylus pull-back + rim pulse
    k.recoil(a.f, 'atk', 0.35);
    k.pulseRim(a.f, PAL.aa.hexMid, 0.85, 0.16);

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: 0.050,
      telegraphEnd: 0.050,
      holdStart: 0.050,
      holdEnd: windup, // 30ms nib flick hold [50ms, 80ms]
      climaxEnd: windup + 0.045,
      sustainEnd: windup + flightDur,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sx = sx; d.sy = sy; d.sz = sz;
        d.tx = tx; d.ty = ty; d.tz = tz;
        d.dirX = dirX0; d.dirZ = dirZ0;
        d.casterId = a.f;
        d.targetId = a.t;
        d.windup = windup;
        d.flightDur = flightDur;
        d.missLocked = false;
        d.maxRange = maxRangeWorld;

        // Sharp #FFFFFF anchor vertex flash at weapon_tip
        d.muzzleVertex = ctx.mesh('sigil', 'plane', {
          style: 5,
          spinDir: 0.0,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.core,
        });

        // #0D302A shadowed diamond anchor dart
        d.dart = ctx.mesh('solid', 'shard', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          fresnelPower: 1.85,
          hdrBoost: 1.85,
          additive: false,
        });

        // 2.1x #FFFFFF Bezier handlebar spine bisecting the anchor laterally
        d.handlebar = ctx.mesh('beam', 'beam', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          scrollSpeed: 2.2,
          hdrBoost: PAL.aa.hdr,
          additive: true,
        });

        // Twin flanking #35E0C0 tangent control-point squares
        d.ctrlSquares = ctx.swarmInstanced('box', {
          mode: 'custom',
          manual: true,
          count: 2,
          life: totalDur,
          colorA: PAL.aa.mid,
          colorB: PAL.aa.core,
          hdr: 1.7,
        });

        // Crisp vector ribbon trail
        d.trail = ctx.trail({
          outer: PAL.aa.dark,
          mid: PAL.aa.mid,
          hot: PAL.aa.core,
          scrollSpeed: 3.4,
          hdrBoost: 1.55,
          additive: true,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;

        if (t <= d.windup && d.casterId != null && k.ent(d.casterId)) {
          k.socketPos(d.casterId, 'weapon_tip', _vA);
          d.sx = _vA.x; d.sy = _vA.y; d.sz = _vA.z;
        }

        // Track live target chest; on miss/death, complete full 470px vector path and snap out
        if (d.targetId != null && !d.missLocked) {
          const tEnt = k.ent(d.targetId);
          if (tEnt && !tEnt.dead) {
            k.socketPos(d.targetId, 'chest', _vA);
            d.tx = _vA.x; d.ty = _vA.y; d.tz = _vA.z;
          } else if (t > d.windup) {
            d.missLocked = true;
            d.tx = d.sx + d.dirX * d.maxRange;
            d.tz = d.sz + d.dirZ * d.maxRange;
          }
        }

        const dx = d.tx - d.sx;
        const dz = d.tz - d.sz;
        const lenH = Math.max(0.001, Math.hypot(dx, dz));
        const ux = dx / lenH;
        const uz = dz / lenH;
        const perpX = -uz;
        const perpZ = ux;
        const yaw = yawFromDir(ux, uz);
        const perpYaw = yawFromDir(perpX, perpZ);

        // Beat 1: Sharp #FFFFFF anchor vertex flash + 30ms nib-flick hold at weapon_tip
        if (d.muzzleVertex) {
          const vis = t <= d.windup + 0.055;
          const mu = remap(t, 0, d.windup + 0.055);
          const holdTight = 1.0 - 0.35 * beats.holdDip;
          const rs = lerp(0.42, 0.16, easeOutCubic(clamp01(t / d.windup))) * holdTight;
          d.muzzleVertex
            .setVisible(vis)
            .setPos(d.sx, d.sy, d.sz)
            .setRot(0, yaw, 0)
            .setScale(rs, rs, 1)
            .setOpacity(vis ? clamp01((1.0 - smoothstep(0.6, 1.0, mu)) * (0.75 + 0.45 * beats.climax)) : 0)
            .setTime(t);
        }

        const flyU = remap(t, d.windup, d.windup + d.flightDur);
        const tailFade = 1.0 - remap(t, d.windup + d.flightDur, ctx.dur);
        const px = lerp(d.sx, d.tx, flyU);
        const py = lerp(d.sy, d.ty, flyU);
        const pz = lerp(d.sz, d.tz, flyU);
        const handleSpan = 0.24 * (0.65 + 0.35 * tailFade);

        // Diamond vector anchor dart
        if (d.dart) {
          if (t < d.windup) {
            const wu = clamp01(t / d.windup);
            const ws = lerp(0.09, 0.24, wu) * (1.0 - 0.22 * beats.holdDip);
            composeYawPitchRoll(yaw, HALF_PI, 0, _eTmp);
            d.dart
              .setVisible(true)
              .setPos(d.sx, d.sy, d.sz)
              .setRot(_eTmp.x, _eTmp.y, _eTmp.z)
              .setScale(ws, ws * 1.45, ws)
              .setOpacity(0.92)
              .setHdr(1.25)
              .setTime(t);
          } else {
            const ds = 0.24 * (0.35 + 0.65 * tailFade);
            composeYawPitchRoll(yaw, HALF_PI, t * 4.0, _eTmp);
            d.dart
              .setVisible(tailFade > 0.01)
              .setPos(px, py, pz)
              .setRot(_eTmp.x, _eTmp.y, _eTmp.z)
              .setScale(ds, ds * 1.65, ds)
              .setOpacity(clamp01(tailFade))
              .setHdr(PAL.aa.hdr)
              .setTime(t);
          }
        }

        // 2.1x #FFFFFF Bezier handlebar spine bisecting the anchor diamond
        if (d.handlebar) {
          const showBar = t >= d.windup && tailFade > 0.01;
          d.handlebar
            .setVisible(showBar)
            .setPos(px - perpX * handleSpan, py, pz - perpZ * handleSpan)
            .setRot(0, perpYaw, 0)
            .setScale(0.18, 0.18, handleSpan * 2.0)
            .setOpacity(showBar ? clamp01(tailFade * 0.95) : 0)
            .setProgress(1.0)
            .setHdr(PAL.aa.hdr)
            .setTime(t);
        }

        // Twin flanking #35E0C0 tangent control-point squares orbiting the handlebar tips
        if (d.ctrlSquares) {
          const showSq = t >= d.windup && tailFade > 0.01;
          const sq = showSq ? 0.072 * tailFade : 0;
          const orbitRoll = t * 4.0; // matches ATK_STYLE.wire.spin = 4
          const offX = perpX * handleSpan * Math.cos(orbitRoll * 0.25);
          const offZ = perpZ * handleSpan * Math.cos(orbitRoll * 0.25);
          const offY = handleSpan * 0.36 * Math.sin(orbitRoll);
          d.ctrlSquares.setInstance(
            0,
            px + offX, py + offY, pz + offZ,
            orbitRoll, yaw, 0,
            sq, sq, sq,
            PAL.aa.hexMid, 1.55,
          );
          d.ctrlSquares.setInstance(
            1,
            px - offX, py - offY, pz - offZ,
            -orbitRoll, yaw, 0,
            sq, sq, sq,
            PAL.aa.hexMid, 1.55,
          );
        }

        // Analytically populated deterministic ribbon trail (100% scrubbable)
        if (d.trail) {
          if (t < d.windup || tailFade <= 0.01) {
            d.trail.setVisible(false);
          } else {
            const steps = 6;
            const spanU = Math.min(flyU, 0.36);
            const startU = Math.max(0, flyU - spanU);
            for (let i = 0; i <= steps; i += 1) {
              const u = lerp(startU, flyU, i / steps);
              _vB.set(
                lerp(d.sx, d.tx, u),
                lerp(d.sy, d.ty, u),
                lerp(d.sz, d.tz, u),
              );
              if (i === 0) d.trail.reset(_vB);
              else d.trail.push(_vB, ctx.cameraPos, 0.072 * tailFade);
            }
            d.trail.setOpacity(clamp01(tailFade * 0.88)).setTime(t);
          }
        }
      },
    });

    return windup + flightDur;
  },

  hit(k, a, hitPos) {
    const hx = hitPos.x;
    const hy = hitPos.y;
    const hz = hitPos.z;
    const targetId = a ? a.t : null;

    // On miss (target gone or dead), snap out with zero target flash
    if (targetId != null) {
      const tEnt = k.ent(targetId);
      if (tEnt && tEnt.dead) return;
    }

    k.spawnEffect({
      dur: 0.22,
      priority: 0,
      instant: true,
      kind: 'hit',
      buildupEnd: 0,
      telegraphEnd: 0,
      holdStart: 0,
      holdEnd: 0,
      climaxEnd: 0.07,
      sustainEnd: 0.12,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx; d.hy = hy; d.hz = hz;
        d.targetId = targetId;

        // Crisp square anchor-snap pop on target chest
        d.snapBox = ctx.mesh('solid', 'cageFrame', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          fresnelPower: 1.6,
          hdrBoost: PAL.aa.hdr,
          additive: true,
        });

        d.snapReticle = ctx.mesh('sigil', 'plane', {
          style: 5,
          spinDir: 0.0,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.core,
        });

        // StarGlint micro-pop at anchor point
        d.glint = ctx.burstInstanced('glint', {
          origin: { x: hx, y: hy, z: hz },
          count: k.lite ? 1 : 2,
          delay: 0,
          life: 0.12,
          speedMin: 0.05,
          speedMax: 0.25,
          upMin: 0,
          upMax: 0.15,
          gravity: 0,
          floorClamp: false,
          scaleMin: 0.24,
          scaleMax: 0.36,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: PAL.aa.hdr,
        });

        // 4 instanced tangent control-handle dots detaching and fading (g = 0)
        d.handleDots = ctx.burstInstanced('box', {
          origin: { x: hx, y: hy, z: hz },
          count: 4,
          delay: 0.005,
          life: 0.21,
          speedMin: 1.6,
          speedMax: 3.4,
          upMin: -0.4,
          upMax: 1.2,
          gravity: 0,
          drag: 3.2,
          floorClamp: false,
          scaleMin: 0.055,
          scaleMax: 0.095,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: 1.95,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.targetId != null && k.ent(d.targetId)) {
          k.socketPos(d.targetId, 'chest', _vA);
          d.hx = _vA.x; d.hy = _vA.y; d.hz = _vA.z;
        }
        const fade = 1.0 - beats.aftermath;
        const pop = easeOutExpo(clamp01(t / 0.055));

        if (d.snapBox) {
          const bs = lerp(0.14, 0.56, pop);
          d.snapBox
            .setVisible(fade > 0.01)
            .setPos(d.hx, d.hy - bs * 0.5, d.hz)
            .setRot(0, pop * 0.45, 0)
            .setScale(bs, bs, bs)
            .setOpacity(clamp01(fade * 0.92))
            .setDissolve(beats.aftermath)
            .setHdr(PAL.aa.hdr)
            .setTime(t);
        }

        if (d.snapReticle) {
          const rs = lerp(0.28, 0.78, pop);
          d.snapReticle
            .setVisible(fade > 0.01)
            .setPos(d.hx, d.hy, d.hz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(rs, rs, 1)
            .setOpacity(clamp01(fade * 0.95))
            .setTime(t);
        }
      },
    });
  },
};

// ---------------------------------------------------------------------------
// Q — Sketch (`projectile`, `fx: 'sketchLine'`) | Topology: Spline Tendrils
// Palette: #0A2E28 / #35E0C0 / #E0FFF9 (2.5x)
// ---------------------------------------------------------------------------

function spawnSketchImpact(k, wx, wy, wz, victimId) {
  k.lightWorld(wx, Math.max(0.85, wy), wz, PAL.q.hexMid, 8.5, 0.22);
  k.bloomPulse(0.42, 0.14);

  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.01,
    holdEnd: 0.025,
    climaxEnd: 0.10,
    sustainEnd: 0.22,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx; d.wy = wy; d.wz = wz;
      d.vid = victimId;

      // 2.5x #E0FFF9 crisp anchor-node selection frame snapping around hit target
      d.nodeCage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 1.6,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      d.nodeSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
      });

      // Crisp square selection handles + graphite ink droplets bursting outward
      d.handles = ctx.burstInstanced('box', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? 4 : 8,
        delay: 0,
        life: 0.38,
        speedMin: 2.0,
        speedMax: 4.8,
        upMin: 0.6,
        upMax: 2.2,
        gravity: 3.0,
        drag: 2.8,
        scaleMin: 0.065,
        scaleMax: 0.125,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: PAL.q.hdr,
      });

      d.glints = ctx.burstInstanced('glint', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? 2 : 4,
        delay: 0,
        life: 0.20,
        speedMin: 0.4,
        speedMax: 1.8,
        upMin: 0.2,
        upMax: 1.0,
        gravity: 0,
        scaleMin: 0.26,
        scaleMax: 0.48,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: PAL.q.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null && k.ent(d.vid)) {
        k.socketPos(d.vid, 'chest', _vA);
        d.wx = _vA.x; d.wy = _vA.y; d.wz = _vA.z;
      }
      const fade = 1.0 - beats.aftermath;
      const pop = easeOutExpo(clamp01(t / 0.075));

      if (d.nodeCage) {
        const cs = lerp(0.26, 1.05, pop);
        d.nodeCage
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy - cs * 0.5, d.wz)
          .setRot(0, pop * 0.35, 0)
          .setScale(cs, cs, cs)
          .setOpacity(clamp01(fade * 0.95))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(PAL.q.hdr, 1.35, beats.aftermath))
          .setTime(t);
      }

      if (d.nodeSigil) {
        const ss = lerp(0.45, 1.45, pop);
        d.nodeSigil
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.08, d.wz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(ss, ss, 1)
          .setOpacity(clamp01(fade * 0.9))
          .setTime(t);
      }
    },
  });
}

function spawnSketchSpline(k, m) {
  const S = k.S;
  const me = k.me(m);
  const oxSim = fin(m.x) ? m.x : me.x;
  const oySim = fin(m.y) ? m.y : me.y;
  const ang = k.ang(m);
  const dirLen = Math.hypot(m.dx || 0, m.dy || 0);
  const dx = dirLen > 1e-4 ? m.dx / dirLen : Math.cos(ang);
  const dz = dirLen > 1e-4 ? m.dy / dirLen : Math.sin(ang);
  const rangeSim = m.range || 850;
  const widthSim = m.width || 70;
  const speedSim = m.speed || 1800;

  const rangeWorld = Math.max(0.8, rangeSim * S);
  const widthWorld = Math.max(0.35, widthSim * S);
  const holdDur = 0.045; // 45ms stylus-press hold
  const flightDur = Math.min(0.55, Math.max(0.10, rangeSim / speedSim));
  const eraseDur = 0.44; // progressive digital eraser sweep [320-760ms aftermath]
  const totalDur = holdDur + flightDur + eraseDur;

  // Resolve stylus tip origin (weapon_tip) with sim fallback
  k.socketPos(m.sid, 'weapon_tip', _vA);
  const useSock = m.sid != null && k.ent(m.sid);
  const sx = useSock ? _vA.x : oxSim * S;
  const sy = useSock ? _vA.y : 0.88;
  const sz = useSock ? _vA.z : oySim * S;

  // Beat 1 anticipation stylus press + rim pulse
  k.recoil(m.sid, 'q', 0.55);
  k.pulseRim(m.sid, PAL.q.hexMid, 1.0, 0.20);

  // Beat 2 exact 850x70 px faint drafting-guideline corridor
  k.line(oxSim, oySim, dx, dz, rangeSim, widthSim, PAL.q.hexMid, 0.30, 0.18);

  const shotState = {
    ox: sx, oy: sy, oz: sz,
    dx, dz,
    rangeWorld,
    hitDist: rangeWorld,
    hitTime: holdDur + flightDur,
    hitLocked: false,
  };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: holdDur,
    telegraphEnd: holdDur,
    holdStart: 0.0,
    holdEnd: holdDur,
    climaxEnd: holdDur + 0.08,
    sustainEnd: holdDur + flightDur,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.shot = shotState;
      d.sid = m.sid;
      d.widthWorld = widthWorld;
      d.holdDur = holdDur;
      d.flightDur = flightDur;
      d.eraseDur = eraseDur;
      d.yaw = yawFromDir(dx, dz);
      d.planeRotZ = -Math.atan2(dz, dx);
      d.perpX = -dz;
      d.perpZ = dx;
      d.wavePhase = ctx.rng() * TAU;

      // Beat 1 glowing turquoise ink bead at weapon_tip
      d.inkBead = ctx.mesh('dome', 'icosahedron', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.q.core,
        fresnelPower: 1.8,
        hdrBoost: 2.0,
        additive: true,
      });

      // Beat 2 ground drafting-guideline corridor strip (exact 850x70 px)
      d.guideStrip = ctx.mesh('ribbon', 'plane', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 1.4,
        hdrBoost: 1.15,
        additive: true,
      });

      // Beat 3-4 progressive volumetric vector-ink core tube
      d.inkTube = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 4.2,
        contactWidth: 0.45,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Calligraphic helical spline tendril wrapping the vector ink tube
      d.inkHelix = k.lite ? null : ctx.mesh('ribbon', 'beamHelix', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.9,
        additive: true,
      });

      // Dynamic hand-drawn glowing turquoise Bezier ink spline (erases origin->tip)
      d.inkSpline = ctx.trail({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 3.0,
        hdrBoost: 2.2,
        additive: true,
      });

      // Live nib-head vertex node riding the advancing spline tip
      d.nibNode = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 1.6,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Stamped Bezier anchor-node squares along the sketched path (erased progressively)
      d.nodeCount = k.lite ? 5 : 9;
      d.anchorNodes = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: d.nodeCount,
        life: totalDur,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.75,
      });

      // Beat 5 graphite dust particles along the erasing tail
      d.graphiteDust = ctx.burstInstanced('shard', {
        origin: { x: sx + dx * rangeWorld * 0.5, y: sy * 0.65, z: sz + dz * rangeWorld * 0.5 },
        count: k.lite ? 6 : 12,
        delay: holdDur + flightDur * 0.55,
        life: eraseDur + 0.12,
        spreadRadius: rangeWorld * 0.25,
        speedMin: 0.4,
        speedMax: 1.6,
        upMin: 0.3,
        upMax: 1.2,
        gravity: 0.6,
        drag: 2.5,
        scaleMin: 0.06,
        scaleMax: 0.13,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.15,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const sh = d.shot;

      // Keep origin locked to stylus nib during 45ms press hold
      if (t <= d.holdDur && d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'weapon_tip', _vA);
        sh.ox = _vA.x; sh.oy = _vA.y; sh.oz = _vA.z;
      }

      const activeLen = sh.hitDist;
      const headFracRaw = remap(t, d.holdDur, d.holdDur + d.flightDur);
      const maxHitFrac = clamp01(activeLen / Math.max(0.01, sh.rangeWorld));
      const headFrac = Math.min(headFracRaw, maxHitFrac);
      const headDist = headFrac * sh.rangeWorld;

      // Digital eraser sweep begins as the stroke completes (or immediately on hit)
      const eraseStart = Math.min(d.holdDur + d.flightDur * 0.72, sh.hitTime);
      const eraseU = remap(t, eraseStart, eraseStart + d.eraseDur);
      const tailDist = lerp(0, activeLen, easeInQuad(eraseU));
      const aliveSpan = Math.max(0, headDist - tailDist);
      const strokeVis = t >= d.holdDur && aliveSpan > 0.04 && eraseU < 0.99;

      // Beat 1: Stylus-press ink bead at weapon_tip
      if (d.inkBead) {
        const beadFade = 1.0 - remap(t, d.holdDur, d.holdDur + 0.09);
        const bs = lerp(0.08, 0.26, clamp01(t / d.holdDur)) * (1.0 - 0.25 * beats.holdDip) * beadFade;
        d.inkBead
          .setVisible(beadFade > 0.01)
          .setPos(sh.ox, sh.oy, sh.oz)
          .setScale(bs, bs, bs)
          .setOpacity(clamp01(beadFade * 0.95))
          .setHdr(lerp(1.4, PAL.q.hdr, clamp01(t / d.holdDur)))
          .setTime(t);
      }

      // Beat 2: Faint ground drafting-guideline corridor (exact width & range)
      if (d.guideStrip) {
        const gFade = (1.0 - smoothstep(d.holdDur + d.flightDur * 0.55, d.holdDur + d.flightDur, t));
        d.guideStrip
          .setVisible(gFade > 0.01)
          .setPos(sh.ox + sh.dx * sh.rangeWorld * 0.5, 0.055, sh.oz + sh.dz * sh.rangeWorld * 0.5)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(sh.rangeWorld, d.widthWorld, 1)
          .setOpacity(clamp01(gFade * 0.26))
          .setHdr(1.1)
          .setTime(t);
      }

      // Beat 3-4: Volumetric vector-ink core tube extending and erasing from origin->tip
      if (d.inkTube) {
        const tubeAlpha = clamp01(1.0 - eraseU);
        d.inkTube
          .setVisible(strokeVis)
          .setPos(sh.ox + sh.dx * tailDist, sh.oy, sh.oz + sh.dz * tailDist)
          .setRot(0, d.yaw, 0)
          .setScale(d.widthWorld * 0.72, d.widthWorld * 0.72, Math.max(0.05, aliveSpan))
          .setOpacity(tubeAlpha * 0.88)
          .setProgress(1.0)
          .setDissolve(easeInQuad(eraseU))
          .setHdr(lerp(PAL.q.hdr, 1.15, eraseU))
          .setTime(t);
      }

      // Calligraphic helical vector spline wrap
      if (d.inkHelix) {
        const hAlpha = clamp01(1.0 - eraseU * 1.15);
        d.inkHelix
          .setVisible(strokeVis && hAlpha > 0.01)
          .setPos(sh.ox + sh.dx * tailDist, sh.oy, sh.oz + sh.dz * tailDist)
          .setRot(0, d.yaw, t * 2.4)
          .setScale(d.widthWorld * 0.75, d.widthWorld * 0.75, Math.max(0.05, aliveSpan))
          .setOpacity(hAlpha * 0.72)
          .setDissolve(eraseU)
          .setHdr(1.85)
          .setTime(t);
      }

      // Hand-drawn curved Bezier ink spline ribbon (100% deterministic analytical rebuild)
      if (d.inkSpline) {
        if (!strokeVis) {
          d.inkSpline.setVisible(false);
        } else {
          const steps = k.lite ? 8 : 14;
          const ribW = d.widthWorld * 0.34 * (1.0 - 0.55 * eraseU);
          for (let i = 0; i <= steps; i += 1) {
            const u = i / steps;
            const dist = lerp(tailDist, headDist, u);
            const curveEnv = Math.sin(clamp01(dist / Math.max(0.1, sh.rangeWorld)) * PI);
            const sway = Math.sin(dist * 1.55 + d.wavePhase) * 0.22 * curveEnv;
            const lift = Math.cos(dist * 1.15 + d.wavePhase) * 0.09 * curveEnv;
            _vB.set(
              sh.ox + sh.dx * dist + d.perpX * sway,
              sh.oy + lift,
              sh.oz + sh.dz * dist + d.perpZ * sway,
            );
            if (i === 0) d.inkSpline.reset(_vB);
            else d.inkSpline.push(_vB, ctx.cameraPos, ribW);
          }
          d.inkSpline.setOpacity(clamp01((1.0 - eraseU) * 0.96)).setTime(t);
        }
      }

      // Live nib-head vertex node riding the advancing tip
      if (d.nibNode) {
        const nibAlive = t >= d.holdDur && headFracRaw < maxHitFrac && eraseU < 0.85;
        const nScl = 0.26 * (1.0 - 0.4 * eraseU);
        const curveEnv = Math.sin(headFrac * PI);
        const sway = Math.sin(headDist * 1.55 + d.wavePhase) * 0.22 * curveEnv;
        d.nibNode
          .setVisible(nibAlive)
          .setPos(
            sh.ox + sh.dx * headDist + d.perpX * sway,
            sh.oy - nScl * 0.5,
            sh.oz + sh.dz * headDist + d.perpZ * sway,
          )
          .setRot(t * 5.0, d.yaw, t * 3.5)
          .setScale(nScl, nScl, nScl)
          .setOpacity(nibAlive ? 0.95 : 0)
          .setHdr(PAL.q.hdr)
          .setTime(t);
      }

      // Stamped Bezier anchor-node pips along the drawn path (erased progressively origin->tip)
      if (d.anchorNodes) {
        const n = d.anchorNodes.count;
        for (let i = 0; i < n; i += 1) {
          const dist = ((i + 0.5) / n) * activeLen;
          if (t < d.holdDur || dist > headDist || dist < tailDist || eraseU >= 0.98) {
            d.anchorNodes.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const curveEnv = Math.sin(clamp01(dist / Math.max(0.1, sh.rangeWorld)) * PI);
          const sway = Math.sin(dist * 1.55 + d.wavePhase) * 0.22 * curveEnv;
          const lift = Math.cos(dist * 1.15 + d.wavePhase) * 0.09 * curveEnv;
          const pipScl = 0.088 * smoothstep(tailDist, tailDist + 0.55, dist) * (1.0 - 0.35 * eraseU);
          d.anchorNodes.setInstance(
            i,
            sh.ox + sh.dx * dist + d.perpX * sway,
            sh.oy + lift,
            sh.oz + sh.dz * dist + d.perpZ * sway,
            0, d.yaw, 0,
            pipScl, pipScl, pipScl,
            (i % 2 === 0) ? PAL.q.hexCore : PAL.q.hexMid,
            1.75,
          );
        }
      }
    },
    onDispose() {
      if (m.sid != null) {
        const cur = activeQShots.get(m.sid);
        if (cur && cur.handle === handle) activeQShots.delete(m.sid);
      }
    },
  });

  if (m.sid != null && handle) {
    if (activeQShots.size > 16) activeQShots.clear();
    activeQShots.set(m.sid, { handle, shot: shotState, bornAt: nowMs() });
  }
}

const q = {
  upgraded: true,
  topology: 'Spline Tendrils',

  cast(k, m) {
    const S = k.S;

    // Enemy hit by Q Sketch: terminate active ink spline at hit, pop anchor burst, slow ticks, and 4s Sketch outline
    if (m.k === 'hit') {
      const vid = m.id;
      const vp = vid != null ? k.ent(vid) : null;
      const wx = vp && fin(vp.x) ? vp.x * S : (fin(m.x) ? m.x * S : 0);
      const wz = vp && fin(vp.y) ? vp.y * S : (fin(m.y) ? m.y * S : 0);
      const wy = vp ? (k.socketPos(vid, 'chest', _vA), _vA.y) : 0.85;

      // Clamp active spline for this caster to exact hit distance
      if (m.sid != null && activeQShots.has(m.sid)) {
        const rec = activeQShots.get(m.sid);
        const sh = rec.shot;
        if (sh && !sh.hitLocked) {
          const projDist = (wx - sh.ox) * sh.dx + (wz - sh.oz) * sh.dz;
          if (projDist > 0.2 && projDist < sh.rangeWorld) {
            sh.hitDist = projDist;
            sh.hitTime = Math.max(0.06, (nowMs() - rec.bornAt) / 1000);
            sh.hitLocked = true;
          }
        }
      }

      spawnSketchImpact(k, wx, wy, wz, vid);
      spawnAnkleSlowTicks(k, vid, wx, wz);
      if (!vp || vp.champ) {
        spawnSketchMark(k, vid, wx, wz);
      }
      return true;
    }

    // Authoritative `proj` cast: draw AAA 3D vector-ink spline + exact 850x70 corridor
    spawnSketchSpline(k, m);
    return true;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const wx = x * k.S;
    const wz = y * k.S;
    spawnSketchImpact(k, wx, 0.85, wz, m && m.id);
  },
};

// ---------------------------------------------------------------------------
// W — Auto Layout (`place`, drag, `fx: 'guideLine'`) | Topology: Orthogonal Cage
// Palette: #10302B / #7EF0DC / #FFFFFF (2.4x) + #FF5E7E Figma spacing accent
// ---------------------------------------------------------------------------

/**
 * Bright mint-white forward haste chevrons surging off an ally's heels (+30% MS 1000ms).
 */
function spawnGuideHasteChevrons(k, aid, wxFallback, wzFallback, dirX, dirZ) {
  if (aid != null) k.pulseRim(aid, PAL.w.hexMid, 0.95, 0.28);
  const dur = 1.0;
  k.spawnEffect({
    dur,
    buildupEnd: 0.03,
    telegraphEnd: 0.03,
    holdStart: 0.03,
    holdEnd: 0.06,
    climaxEnd: 0.16,
    sustainEnd: 0.78,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.aid = aid;
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.dx = dirX;
      d.dz = dirZ;
      d.chevrons = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: k.lite ? 4 : 6,
        life: dur,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.aid != null) {
        const ent = k.ent(d.aid);
        if (ent && !ent.dead) {
          k.socketPos(d.aid, 'feet', _vA);
          d.wx = _vA.x;
          d.wz = _vA.z;
          if (fin(ent.facing)) {
            d.dx = Math.cos(ent.facing);
            d.dz = Math.sin(ent.facing);
          }
        }
      }
      if (!d.chevrons) return;
      const fade = (1.0 - beats.aftermath) * smoothstep(0, 0.06, t);
      const yaw = yawFromDir(d.dx, d.dz);
      const perpX = -d.dz;
      const perpZ = d.dx;
      const pairs = Math.floor(d.chevrons.count * 0.5);

      for (let i = 0; i < pairs; i += 1) {
        const cycle = (t * 2.8 + i / pairs) % 1.0;
        const backDist = 0.18 + cycle * 0.78;
        const env = Math.sin(cycle * PI) * fade;
        const cx = d.wx - d.dx * backDist;
        const cz = d.wz - d.dz * backDist;
        const cy = 0.18 + cycle * 0.22;
        const armL = 0.24 * env;
        const armT = 0.042 * env;
        const col = (i === 0) ? PAL.w.hexCore : PAL.w.hexMid;
        const hdrV = 1.65 + 0.75 * beats.climax;
        // Left & right chevron arms angled 38 deg back from heading
        d.chevrons.setInstance(
          i * 2,
          cx + perpX * 0.12, cy, cz + perpZ * 0.12,
          0, yaw + 0.66, 0,
          armT, armT, armL,
          col, hdrV,
        );
        d.chevrons.setInstance(
          i * 2 + 1,
          cx - perpX * 0.12, cy, cz - perpZ * 0.12,
          0, yaw - 0.66, 0,
          armT, armT, armL,
          col, hdrV,
        );
      }
    },
  });
}

/**
 * Crisp braking grid-bars clamping across an enemy's shins (35% slow 800ms).
 */
function spawnGuideBrakeBars(k, vid, wxFallback, wzFallback) {
  const dur = 0.80;
  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd: 0.05,
    climaxEnd: 0.13,
    sustainEnd: 0.62,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = vid;
      d.wx = wxFallback;
      d.wz = wzFallback;

      d.clampCage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.accent,
        core: PAL.w.core,
        fresnelPower: 1.9,
        contactWidth: 0.45,
        hdrBoost: 1.9,
        additive: false,
      });

      d.bars = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: dur,
        colorA: PAL.w.accent,
        colorB: PAL.w.mid,
        hdr: 1.75,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null) {
        const ent = k.ent(d.vid);
        if (ent && ent.dead) {
          if (d.clampCage) d.clampCage.setVisible(false);
          if (d.bars) {
            for (let i = 0; i < d.bars.count; i += 1) {
              d.bars.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            }
          }
          return;
        }
        if (ent) {
          k.socketPos(d.vid, 'feet', _vA);
          d.wx = _vA.x;
          d.wz = _vA.z;
        }
      }
      const fade = 1.0 - beats.aftermath;
      const clampU = easeOutCubic(clamp01(t / 0.08));
      const wSpan = lerp(1.15, 0.72, clampU);

      if (d.clampCage) {
        d.clampCage
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.06, d.wz)
          .setScale(wSpan, 0.46, wSpan)
          .setOpacity(clamp01(fade * 0.88))
          .setDissolve(beats.aftermath)
          .setHdr(1.4 + 0.9 * beats.climax)
          .setTime(t);
      }

      if (d.bars) {
        const bw = wSpan * 1.15 * fade;
        const col = beats.climax > 0.25 ? PAL.w.hexCore : PAL.w.hexAccent;
        for (let i = 0; i < 4 && i < d.bars.count; i += 1) {
          const side = (i & 1) ? 1 : -1;
          const yOff = (i & 2) ? 0.36 : 0.16;
          d.bars.setInstance(
            i,
            d.wx, yOff, d.wz + side * wSpan * 0.52,
            0, 0, 0,
            bw, 0.045 * fade, 0.045 * fade,
            col, 1.55 + 0.75 * beats.climax,
          );
        }
      }
    },
  });
}

function spawnAutoLayoutGuide(k, m, fallbackX, fallbackY) {
  const S = k.S;
  let ax, az, bx, bz;
  if (fin(m.x, m.y, m.x2, m.y2)) {
    ax = m.x * S; az = m.y * S;
    bx = m.x2 * S; bz = m.y2 * S;
  } else if (fin(fallbackX, fallbackY)) {
    const me = k.me(m || {});
    const ang = Math.atan2(fallbackY - me.y, fallbackX - me.x) + HALF_PI;
    const halfL = 2.50; // 500 px max guide span
    ax = fallbackX * S - Math.cos(ang) * halfL;
    az = fallbackY * S - Math.sin(ang) * halfL;
    bx = fallbackX * S + Math.cos(ang) * halfL;
    bz = fallbackY * S + Math.sin(ang) * halfL;
  } else {
    const p = k.at(m || {});
    const ang = k.ang(m || {});
    const halfL = 2.50;
    ax = p.x * S - Math.cos(ang) * halfL;
    az = p.y * S - Math.sin(ang) * halfL;
    bx = p.x * S + Math.cos(ang) * halfL;
    bz = p.y * S + Math.sin(ang) * halfL;
  }

  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.max(0.6, Math.hypot(dx, dz));
  const ux = dx / len;
  const uz = dz / len;
  const perpX = -uz;
  const perpZ = ux;
  const midX = (ax + bx) * 0.5;
  const midZ = (az + bz) * 0.5;
  const thickW = Math.max(0.32, (m.thick || 40) * S);
  const beamYaw = yawFromDir(ux, uz);
  const planeRotZ = -Math.atan2(dz, dx);
  const dur = Math.max(1.2, (m.ms || 5000) / 1000);
  const holdEnd = 0.055; // 55ms snap-to-grid click hold
  const sustainEnd = Math.max(0.55, dur - 0.35);
  const oid = m.oid || null;
  const sid = m.sid || null;

  // Beat 1 anticipation stylus drag + rim pulse
  k.recoil(sid, 'w', 0.45);
  k.pulseRim(sid, PAL.w.hexMid, 0.9, 0.22);

  if (oid && activeGuides.has(oid)) {
    const prev = activeGuides.get(oid);
    if (prev && prev.isAlive()) prev.stop();
    activeGuides.delete(oid);
  }
  if (activeGuides.size > 16) activeGuides.clear();

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.025,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: holdEnd + 0.085,
    sustainEnd,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.ax = ax; d.az = az;
      d.bx = bx; d.bz = bz;
      d.ux = ux; d.uz = uz;
      d.perpX = perpX; d.perpZ = perpZ;
      d.midX = midX; d.midZ = midZ;
      d.len = len;
      d.thickW = thickW;
      d.beamYaw = beamYaw;
      d.planeRotZ = planeRotZ;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.sid = sid;
      d.climaxFired = false;
      d.lastSelfHasteT = -1.0;

      // Twin end-anchor caliper brackets clamping onto A and B
      const calPal = {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 1.95,
        contactWidth: 0.55,
        hdrBoost: 1.75,
        additive: false,
      };
      d.caliperA = ctx.mesh('solid', 'cageFrame', calPal);
      d.caliperB = ctx.mesh('solid', 'cageFrame', calPal);

      // Vertical translucent Figma smart-guide ruler frame (1.15m tall, DEPTH_FADE_GLSL base seam)
      d.rulerFrame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.1,
        contactWidth: 0.60,
        hdrBoost: 1.65,
        additive: false,
      });

      // Translucent interior glass smart-guide plane
      d.rulerGlass = ctx.mesh('ribbon', 'plane', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 1.8,
        hdrBoost: 1.35,
        additive: true,
      });

      // Crisp top alignment laser rail & floor 40px hitbox contact seam
      d.topRail = ctx.mesh('beam', 'beam', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 2.6,
        contactWidth: 0.55,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      d.floorSeam = ctx.mesh('vortex', 'plane', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        inner: PAL.w.accent,
        hot: PAL.w.core,
        swirlTwist: 0.04,
        spinSpeed: 0.08,
        radialSpeed: 0.04,
        flowStrength: 0.14,
        noiseScaleU: 5.5,
        noiseScaleV: 1.4,
        innerFade: 0.04,
        outerFade: 0.96,
        hdrBoost: 1.45,
        additive: true,
      });

      // End-anchor drafting caliper crosshairs
      d.sigilA = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.w.mid,
        secondary: PAL.w.accent,
        core: PAL.w.core,
      });
      d.sigilB = k.lite ? null : ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.w.mid,
        secondary: PAL.w.accent,
        core: PAL.w.core,
      });

      // Live pixel-spacing ticks, red-mint spacing bars & dual directional chevron flow
      d.markCount = k.lite ? 14 : 24;
      d.spacingMarks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: d.markCount,
        life: dur,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 1.75,
      });

      // Beat 5: 10 drifting drafting ticks dissolving outward during final 350ms retraction
      d.afterTicks = ctx.burstInstanced('box', {
        origin: { x: midX, y: 0.55, z: midZ },
        count: k.lite ? 6 : 10,
        delay: sustainEnd,
        life: 0.55,
        spreadRadius: len * 0.25,
        speedMin: 0.6,
        speedMax: 2.0,
        upMin: 0.4,
        upMax: 1.5,
        gravity: 0,
        drag: 2.4,
        floorClamp: false,
        scaleMin: 0.055,
        scaleMax: 0.105,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 1.65,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Beat 3 Climax one-shot cue at t = 55ms (scrub-safe reset)
      if (t < d.holdEnd) d.climaxFired = false;
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        clearImpactOpts();
        _vPost.set(d.midX, 0.60, d.midZ);
        _impOpts.worldPos = _vPost;
        _impOpts.dur = 0.22;
        _impOpts.washA = PAL.w.dark;
        _impOpts.washB = PAL.w.mid;
        _impOpts.shockwave = 0.16;
        _impOpts.shockDur = 0.22;
        _impOpts.flash = 0.16;
        _impOpts.colorWash = 0.10;
        k.impactPost(_impOpts);
        k.lightWorld(d.midX, 0.90, d.midZ, PAL.w.hexMid, 7.5, 0.20);
        k.shake(0.04);
      }

      // Live ally-crossing haste chevrons for caster walking across own Auto Layout guide (500ms cadence)
      if (t < d.lastSelfHasteT) d.lastSelfHasteT = -1.0;
      if (d.sid != null && t >= d.holdEnd && t < d.sustainEnd && (t - d.lastSelfHasteT) >= 0.50) {
        const cEnt = k.ent(d.sid);
        if (cEnt && !cEnt.dead && fin(cEnt.x, cEnt.y)) {
          const cxW = cEnt.x * S;
          const czW = cEnt.y * S;
          const hitRad = d.thickW * 0.5 + 0.35;
          if (distToSegmentSq(cxW, czW, d.ax, d.az, d.bx, d.bz) <= hitRad * hitRad) {
            d.lastSelfHasteT = t;
            const fx = fin(cEnt.facing) ? Math.cos(cEnt.facing) : d.perpX;
            const fz = fin(cEnt.facing) ? Math.sin(cEnt.facing) : d.perpZ;
            spawnGuideHasteChevrons(k, d.sid, cxW, czW, fx, fz);
          }
        }
      }

      // Beat 1-2 snap-in & Beat 5 symmetrical retraction toward center alignment crosshair
      const snapIn = easeOutCubic(clamp01(t / d.holdEnd));
      const retract = 1.0 - easeInQuad(beats.aftermath);
      const curLen = d.len * lerp(0.88, 1.0, snapIn) * retract;
      const halfL = curLen * 0.5;
      const curAx = d.midX - d.ux * halfL;
      const curAz = d.midZ - d.uz * halfL;
      const curBx = d.midX + d.ux * halfL;
      const curBz = d.midZ + d.uz * halfL;
      const rulerH = 1.15 * (0.25 + 0.75 * snapIn) * (1.0 - 0.10 * beats.holdDip) * retract;
      const fade = retract;
      const snapFlash = beats.climax;

      // Twin end-anchor caliper brackets
      const calW = d.thickW * 0.92 * (1.0 + 0.18 * snapFlash);
      const calH = Math.max(0.05, rulerH * 1.06);
      if (d.caliperA) {
        d.caliperA
          .setVisible(fade > 0.01)
          .setPos(curAx, 0.03, curAz)
          .setRot(0, d.beamYaw, 0)
          .setScale(calW, calH, 0.24)
          .setOpacity(clamp01(fade * 0.94))
          .setDissolve(beats.aftermath)
          .setHdr(1.25 + 1.15 * snapFlash)
          .setTime(t);
      }
      if (d.caliperB) {
        d.caliperB
          .setVisible(fade > 0.01)
          .setPos(curBx, 0.03, curBz)
          .setRot(0, d.beamYaw, 0)
          .setScale(calW, calH, 0.24)
          .setOpacity(clamp01(fade * 0.94))
          .setDissolve(beats.aftermath)
          .setHdr(1.25 + 1.15 * snapFlash)
          .setTime(t);
      }

      // Translucent Figma smart-guide ruler frame (1.15m tall, DEPTH_FADE_GLSL floor seam)
      if (d.rulerFrame) {
        d.rulerFrame
          .setVisible(fade > 0.01 && curLen > 0.05)
          .setPos(d.midX, 0.03, d.midZ)
          .setRot(0, d.beamYaw, 0)
          .setScale(d.thickW * 0.34, Math.max(0.05, rulerH), curLen)
          .setOpacity(clamp01(fade * (0.72 + 0.25 * snapFlash)))
          .setDissolve(beats.aftermath)
          .setHdr(1.20 + 1.20 * snapFlash)
          .setTime(t);
      }

      // Upright vertical smart-guide glass sheet
      if (d.rulerGlass) {
        d.rulerGlass
          .setVisible(fade > 0.01 && curLen > 0.05)
          .setPos(d.midX, rulerH * 0.52, d.midZ)
          .setRot(0, d.planeRotZ, 0)
          .setScale(curLen, Math.max(0.05, rulerH * 0.92), 1)
          .setOpacity(clamp01(fade * (0.28 + 0.38 * snapFlash) * (1.0 - 0.55 * beats.holdDip)))
          .setDissolve(beats.aftermath)
          .setHdr(1.15 + 1.25 * snapFlash)
          .setTime(t);
      }

      // Glowing top alignment rail
      if (d.topRail) {
        d.topRail
          .setVisible(fade > 0.01 && curLen > 0.05)
          .setPos(curAx, Math.max(0.08, rulerH - 0.04), curAz)
          .setRot(0, d.beamYaw, 0)
          .setScale(0.24 + 0.16 * snapFlash, 0.24 + 0.16 * snapFlash, curLen)
          .setOpacity(clamp01(fade * (0.72 + 0.28 * snapFlash)))
          .setProgress(1.0)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.45, PAL.w.hdr, snapFlash))
          .setTime(t);
      }

      // Floor 40px contact strip seam
      if (d.floorSeam) {
        d.floorSeam
          .setVisible(fade > 0.01 && curLen > 0.05)
          .setPos(d.midX, 0.055, d.midZ)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(curLen, d.thickW * 1.15, 1)
          .setOpacity(clamp01(fade * (0.52 + 0.40 * snapFlash)))
          .setDissolve(beats.aftermath)
          .setHdr(1.25 + 1.15 * snapFlash)
          .setTime(t);
      }

      // End-anchor caliper sigils
      if (d.sigilA) {
        const ss = 0.62 * fade * (1.0 + 0.25 * snapFlash);
        d.sigilA
          .setVisible(fade > 0.01)
          .setPos(curAx, 0.07, curAz)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(ss, ss, 1)
          .setOpacity(clamp01(fade * (0.75 + 0.25 * snapFlash)))
          .setTime(t);
      }
      if (d.sigilB) {
        const ss = 0.62 * fade * (1.0 + 0.25 * snapFlash);
        d.sigilB
          .setVisible(fade > 0.01)
          .setPos(curBx, 0.07, curBz)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(ss, ss, 1)
          .setOpacity(clamp01(fade * (0.75 + 0.25 * snapFlash)))
          .setTime(t);
      }

      // Live pixel-spacing ticks, red-mint Figma spacing bars & dual directional chevron flow
      if (d.spacingMarks) {
        const total = d.spacingMarks.count;
        const tickBudget = Math.floor(total * 0.58);
        const chevBudget = total - tickBudget;
        const hdrTick = 1.35 + 1.05 * snapFlash;

        // 1. Pixel-spacing ticks + red-mint gap bars along the ruler span
        for (let i = 0; i < tickBudget; i += 1) {
          if (fade <= 0.01 || curLen <= 0.1) {
            d.spacingMarks.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const frac = (i + 1) / (tickBudget + 1);
          const along = (frac - 0.5) * curLen;
          const isMajor = (i % 3) === 0;
          const isRedGap = (i % 3) === 1;
          const px = d.midX + d.ux * along;
          const pz = d.midZ + d.uz * along;

          if (isRedGap) {
            // Iconic Figma red-mint pixel-spacing bar spanning vertically inside the guide
            d.spacingMarks.setInstance(
              i,
              px, rulerH * 0.50, pz,
              0, d.beamYaw, 0,
              0.036 * fade, rulerH * 0.58, 0.036 * fade,
              snapFlash > 0.25 ? PAL.w.hexCore : PAL.w.hexAccent,
              hdrTick * 0.95,
            );
          } else {
            // Crisp ruler spacing graduation tick along top/floor edge
            const ty = isMajor ? (rulerH * 0.88) : 0.10;
            const hBar = isMajor ? 0.24 : 0.14;
            d.spacingMarks.setInstance(
              i,
              px, ty, pz,
              0, d.beamYaw, 0,
              d.thickW * 0.55 * fade, hBar * fade, 0.038 * fade,
              isMajor ? PAL.w.hexCore : PAL.w.hexMid,
              hdrTick,
            );
          }
        }

        // 2. Dual directional chevron flow markers gliding across the smart-guide plane
        const flowPairs = Math.floor(chevBudget * 0.5);
        for (let j = 0; j < flowPairs; j += 1) {
          const idxL = tickBudget + j * 2;
          const idxR = idxL + 1;
          if (fade <= 0.01 || curLen <= 0.2 || t < d.holdEnd) {
            d.spacingMarks.setInstance(idxL, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            if (idxR < total) d.spacingMarks.setInstance(idxR, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const isAllyLane = (j % 2) === 0;
          const dirSign = isAllyLane ? 1 : -1;
          const flowU = ((t * 0.65 * dirSign + j / Math.max(1, flowPairs)) % 1.0 + 1.0) % 1.0;
          const along = (flowU - 0.5) * curLen * 0.88;
          const sideOff = dirSign * d.thickW * 0.34;
          const py = isAllyLane ? (rulerH * 0.64) : (rulerH * 0.30);
          const env = Math.sin(flowU * PI) * fade;
          const px = d.midX + d.ux * along + d.perpX * sideOff;
          const pz = d.midZ + d.uz * along + d.perpZ * sideOff;
          const col = isAllyLane ? PAL.w.hexCore : PAL.w.hexAccent;
          const cYaw = d.beamYaw + (isAllyLane ? 0 : PI);

          composeYawPitchRoll(cYaw, 0.52 * dirSign, 0, _eTmp);
          d.spacingMarks.setInstance(
            idxL,
            px, py + 0.045, pz,
            _eTmp.x, _eTmp.y, _eTmp.z,
            0.035 * env, 0.035 * env, 0.22 * env,
            col, 1.65 + 0.65 * snapFlash,
          );
          if (idxR < total) {
            composeYawPitchRoll(cYaw, -0.52 * dirSign, 0, _eTmp);
            d.spacingMarks.setInstance(
              idxR,
              px, py - 0.045, pz,
              _eTmp.x, _eTmp.y, _eTmp.z,
              0.035 * env, 0.035 * env, 0.22 * env,
              col, 1.65 + 0.65 * snapFlash,
            );
          }
        }
      }
    },
    onDispose() {
      if (oid && activeGuides.get(oid) === handle) activeGuides.delete(oid);
    },
  });

  if (oid && handle) activeGuides.set(oid, handle);
  if (sid != null) {
    if (recentWCasts.size > 16) recentWCasts.clear();
    recentWCasts.set(sid, { at: nowMs(), oid });
  }
}

const w = {
  upgraded: true,
  topology: 'Orthogonal Cage',

  cast(k, m) {
    const S = k.S;

    // Early teardown via objEnd
    if (m.k === 'objEnd' && m.oid) {
      const old = activeGuides.get(m.oid);
      if (old && old.isAlive()) old.stop();
      activeGuides.delete(m.oid);
      return false;
    }

    // Enemy crossing guide (rehit 500ms): braking grid-bars clamping shins (35% slow 800ms)
    if (m.k === 'hit') {
      const vid = m.id;
      const vp = vid != null ? k.ent(vid) : null;
      const wx = vp && fin(vp.x) ? vp.x * S : (fin(m.x) ? m.x * S : 0);
      const wz = vp && fin(vp.y) ? vp.y * S : (fin(m.y) ? m.y * S : 0);
      spawnGuideBrakeBars(k, vid, wx, wz);
      k.lightWorld(wx, 0.55, wz, PAL.w.hexAccent, 4.2, 0.16);
      return true;
    }

    // Ally crossing guide: mint-white haste chevrons surging off heels (+30% MS 1000ms)
    if (m.k === 'buff') {
      const aid = m.id || m.sid;
      const ap = aid != null ? k.ent(aid) : null;
      const wx = ap && fin(ap.x) ? ap.x * S : (fin(m.x) ? m.x * S : 0);
      const wz = ap && fin(ap.y) ? ap.y * S : (fin(m.y) ? m.y * S : 0);
      const fx = ap && fin(ap.facing) ? Math.cos(ap.facing) : 1;
      const fz = ap && fin(ap.facing) ? Math.sin(ap.facing) : 0;
      spawnGuideHasteChevrons(k, aid, wx, wz, fx, fz);
      return true;
    }

    // Authoritative `obj` (kind: 'guide'): spawn AAA smart-guide ruler plane
    spawnAutoLayoutGuide(k, m);
    return false;
  },

  land(k, m, x, y) {
    // Prevent double-spawn if w.cast already launched this guide
    if (m && m.sid != null && recentWCasts.has(m.sid)) {
      const rec = recentWCasts.get(m.sid);
      if (nowMs() - rec.at < 600) {
        recentWCasts.delete(m.sid);
        return;
      }
      recentWCasts.delete(m.sid);
    }
    spawnAutoLayoutGuide(k, m || {}, x, y);
  },
};

// ---------------------------------------------------------------------------
// E — Lo-Fi Filter (`circle`, poly, `fx: 'loFiFilter'`) | Topology: Orthogonal Cage
// Palette: #0B2624 / #35E0C0 / #FFFFFF (2.7x)
// ---------------------------------------------------------------------------

function spawnLoFiFilterCage(k, wx, wz, radiusWorld, delaySec, sid) {
  const holdLen = Math.min(0.075, delaySec * 0.45); // 75ms shader-strip blink hold [375ms, 450ms]
  const holdStart = Math.max(0.02, delaySec - holdLen);
  const holdEnd = delaySec;
  const climaxEnd = holdEnd + 0.085;
  const sustainEnd = holdEnd + 0.78;
  const dur = holdEnd + 1.30; // [1200-1750ms] aftermath matching 450ms delay

  // Beat 1 anticipation overhead selection marquee gesture + rim pulse
  k.recoil(sid, 'e', 0.70);
  k.pulseRim(sid, PAL.e.hexMid, 1.2, 0.35);

  k.spawnEffect({
    dur,
    buildupEnd: holdStart * 0.85,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx; d.wz = wz;
      d.R = radiusWorld;
      d.holdStart = holdStart;
      d.holdEnd = holdEnd;
      d.climaxFired = false;

      // Overhead descending square selection marquee
      d.marqueeSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });

      // Floor low-poly wireframe perimeter countdown ring
      d.perimeterRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.mid,
        hot: PAL.e.core,
        swirlTwist: 0.18,
        spinSpeed: 0.35,
        radialSpeed: -0.42,
        flowStrength: 0.16,
        noiseScaleU: 4.0,
        noiseScaleV: 2.0,
        innerFade: 0.62,
        outerFade: 0.98,
        hdrBoost: 1.45,
        additive: true,
      });

      // Outer orthogonal bounding-box cage snapping shut at t = 450ms
      d.cageOuter = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 1.85,
        contactWidth: 0.60,
        hdrBoost: 1.9,
        additive: false,
      });

      // Inner faceted wireframe flash core
      d.cageInner = k.lite ? null : ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 1.45,
        contactWidth: 0.45,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // 8 dark-teal #0B2624 orthogonal bounding-box corner struts (2 arms x 8 corners = 16 bars, 8 on lite)
      d.cornerStruts = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: k.lite ? 8 : 16,
        life: dur,
        colorA: PAL.e.dark,
        colorB: PAL.e.mid,
        hdr: 1.45,
      });

      // Beat 5: 14 crisp polygon vertex dots shattering outward
      d.vertexDots = ctx.burstInstanced('box', {
        origin: { x: wx, y: 0.72, z: wz },
        count: k.lite ? 8 : 14,
        delay: holdEnd + 0.50,
        life: Math.max(0.45, dur - (holdEnd + 0.50)),
        spreadRadius: radiusWorld * 0.75,
        speedMin: 1.2,
        speedMax: 3.4,
        upMin: 0.5,
        upMax: 2.1,
        gravity: 1.6,
        drag: 2.4,
        scaleMin: 0.06,
        scaleMax: 0.115,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Beat 3 Climax one-shot cue at exact t = 450ms (scrub-safe reset)
      if (t < d.holdEnd) d.climaxFired = false;
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        clearImpactOpts();
        _vPost.set(d.wx, 0.55, d.wz);
        _impOpts.worldPos = _vPost;
        _impOpts.dur = 0.28;
        _impOpts.washA = PAL.e.dark;
        _impOpts.washB = PAL.e.mid;
        _impOpts.shockwave = 0.30;
        _impOpts.shockDur = 0.28;
        _impOpts.flash = 0.24;
        _impOpts.colorWash = 0.14;
        _impOpts.impactFrame = 0.35;
        _impOpts.impactDur = 0.036; // 2-frame wireframe-inversion flash
        _impOpts.impactMode = 4;
        k.impactPost(_impOpts);
        k.bloomPulse(0.48, 0.16);
        k.lightWorld(d.wx, 1.15, d.wz, PAL.e.hexMid, 11.0, 0.30);
        k.shake(0.09);
      }

      const preU = clamp01(t / Math.max(0.01, d.holdStart));
      const inHold = t >= d.holdStart && t < d.holdEnd;
      const post = t >= d.holdEnd;
      // 2-frame wireframe-inversion flash [holdEnd, holdEnd + 0.034]
      const invFlash = (t >= d.holdEnd && t <= d.holdEnd + 0.034) ? 1.0 : 0.0;
      // 75ms shader-strip blink hold dips interior light to 0.10x
      const holdDim = inHold ? lerp(1.0, 0.10, beats.holdDip) : 1.0;
      const fade = 1.0 - beats.aftermath;

      // Overhead selection marquee descending onto the 160px circle
      if (d.marqueeSigil) {
        const mY = post ? 0.08 : lerp(2.55, 0.20, easeOutCubic(preU));
        const mScl = d.R * (post ? lerp(2.05, 2.25, beats.climax) : lerp(2.55, 2.02, preU));
        const mOp = post ? clamp01(fade * (0.45 + 0.55 * invFlash)) : clamp01((0.35 + 0.55 * preU) * holdDim);
        d.marqueeSigil
          .setVisible(mOp > 0.01)
          .setPos(d.wx, mY, d.wz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(mScl, mScl, 1)
          .setOpacity(mOp)
          .setTime(t);
      }

      // Perimeter ring counting inward over 450ms, then bursting flat
      if (d.perimeterRing) {
        const rScl = post ? (d.R * (1.02 + 0.12 * beats.climax)) : (d.R * lerp(1.12, 0.98, preU));
        const rOp = post ? clamp01(fade * (0.55 + 0.45 * beats.climax)) : clamp01(0.55 * holdDim);
        d.perimeterRing
          .setVisible(rOp > 0.01)
          .setPos(d.wx, 0.06, d.wz)
          .setScale(rScl, 1, rScl)
          .setOpacity(rOp)
          .setDissolve(beats.aftermath)
          .setHdr(invFlash > 0.5 ? PAL.e.hdr : (1.15 + 0.85 * beats.climax))
          .setTime(t);
      }

      // 8 orthogonal bounding-box corner struts descending, hovering 0.15m above impact during 75ms hold, then snapping shut
      if (d.cornerStruts) {
        const hoverY = post ? 0.04 : (inHold ? 0.15 : lerp(2.25, 0.15, easeOutQuad(preU)));
        const span = d.R * (post ? 0.96 : lerp(1.22, 1.00, preU));
        const boxH = d.R * (post ? 1.12 : lerp(1.28, 1.15, preU));
        const strutVis = fade > 0.01;
        const col = invFlash > 0.5 ? PAL.e.hexCore : (post ? PAL.e.hexMid : PAL.e.hexDark);
        const hdrS = invFlash > 0.5 ? PAL.e.hdr : (post ? 1.55 : (0.95 * holdDim));
        const armL = 0.42 * fade;
        const armT = 0.065 * fade;

        for (let i = 0; i < 8; i += 1) {
          const sx = (i & 1) ? span : -span;
          const sy = (i & 2) ? boxH : 0.04;
          const sz = (i & 4) ? span : -span;
          if (!strutVis) {
            d.cornerStruts.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            if (i + 8 < d.cornerStruts.count) {
              d.cornerStruts.setInstance(i + 8, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            }
            continue;
          }
          // Vertical corner strut leg
          d.cornerStruts.setInstance(
            i,
            d.wx + sx, hoverY + sy, d.wz + sz,
            0, 0, 0,
            armT, armL, armT,
            col, hdrS,
          );
          // Horizontal corner strut cap (desktop)
          if (i + 8 < d.cornerStruts.count) {
            d.cornerStruts.setInstance(
              i + 8,
              d.wx + sx - Math.sign(sx) * armL * 0.45,
              hoverY + sy,
              d.wz + sz,
              0, 0, 0,
              armL, armT, armT,
              col, hdrS,
            );
          }
        }
      }

      // Snapping 3D orthogonal bounding-box cage (visible from Climax through Beat 5)
      if (d.cageOuter) {
        const snap = post ? easeOutExpo(clamp01((t - d.holdEnd) / 0.06)) : 0;
        const cw = d.R * 1.94 * lerp(1.16, 1.0, snap);
        const ch = d.R * 1.15 * lerp(1.32, 1.0, snap);
        d.cageOuter
          .setVisible(post && fade > 0.01)
          .setPos(d.wx, 0.04, d.wz)
          .setScale(cw, ch, cw)
          .setOpacity(post ? clamp01(fade * (0.86 + 0.14 * invFlash)) : 0)
          .setDissolve(beats.aftermath)
          .setHdr(invFlash > 0.5 ? PAL.e.hdr : lerp(1.95, 1.15, beats.aftermath))
          .setTime(t);
      }

      if (d.cageInner) {
        const innerFade = post ? (1.0 - remap(t, d.holdEnd, d.holdEnd + 0.24)) : 0;
        const iw = d.R * 1.32 * (0.85 + 0.35 * beats.climax);
        d.cageInner
          .setVisible(innerFade > 0.01)
          .setPos(d.wx, 0.06, d.wz)
          .setRot(0, (t - d.holdEnd) * 1.4, 0)
          .setScale(iw, d.R * 0.92, iw)
          .setOpacity(clamp01(innerFade * 0.92))
          .setDissolve(1.0 - innerFade)
          .setHdr(PAL.e.hdr)
          .setTime(t);
      }
    },
  });
}

const e = {
  upgraded: true,
  topology: 'Orthogonal Cage',

  cast(k, m) {
    const S = k.S;

    // Enemy hit by E Lo-Fi Filter: wrap in 900ms faceted cyan wireframe placeholder cage (+150ms if Sketched)
    if (m.k === 'hit') {
      const vid = m.id;
      const vp = vid != null ? k.ent(vid) : null;
      const wx = vp && fin(vp.x) ? vp.x * S : (fin(m.x) ? m.x * S : 0);
      const wz = vp && fin(vp.y) ? vp.y * S : (fin(m.y) ? m.y * S : 0);
      const polySec = hasSketchMark(k, vid) ? 1.05 : 0.90;
      spawnPlaceholderCage(k, vid, wx, wz, polySec, PAL.e);
      return true;
    }

    // Authoritative `circle` cast: return false so router.js preserves telegraph.js + land()
    const p = k.at(m);
    const wx = p.x * S;
    const wz = p.y * S;
    const radiusWorld = Math.max(0.6, (m.r || 160) * S);
    const delaySec = Math.max(0.08, (m.delay !== undefined ? m.delay : 450) / 1000);

    if (m.sid != null) {
      if (recentECasts.size > 16) recentECasts.clear();
      recentECasts.set(m.sid, { at: nowMs(), delayMs: delaySec * 1000 });
    }

    spawnLoFiFilterCage(k, wx, wz, radiusWorld, delaySec, m.sid);
    return false;
  },

  land(k, m, x, y) {
    if (m && m.sid != null && recentECasts.has(m.sid)) {
      const rec = recentECasts.get(m.sid);
      if (nowMs() - rec.at < rec.delayMs + 400) {
        recentECasts.delete(m.sid);
        return;
      }
      recentECasts.delete(m.sid);
    }

    // Standalone land() fallback (direct unit/lab call without cast)
    if (!fin(x, y)) return;
    const S = k.S;
    const radiusWorld = Math.max(0.6, ((m && m.r) || 160) * S);
    spawnLoFiFilterCage(k, x * S, y * S, radiusWorld, 0.12, m && m.sid);
  },
};

// ---------------------------------------------------------------------------
// R — Final Mockup (`line`, drag, `fx: 'artboardDrop'`) | Topology: Architectural Drop
// Palette: #092420 / #2AD0B0 / #FFFFFF (3.1x)
// ---------------------------------------------------------------------------

function spawnFinalMockupDrop(k, ox, oz, ang, lenWorld, widthWorld, delaySec, sid) {
  const ux = Math.cos(ang);
  const uz = Math.sin(ang);
  const perpX = -uz;
  const perpZ = ux;
  const beamYaw = yawFromDir(ux, uz);
  const planeRotZ = -Math.atan2(uz, ux);
  const midX = ox + ux * lenWorld * 0.5;
  const midZ = oz + uz * lenWorld * 0.5;
  const ex = ox + ux * lenWorld;
  const ez = oz + uz * lenWorld;

  const holdLen = Math.min(0.100, delaySec * 0.45); // 100ms artboard shadow-lock hold [600ms, 700ms]
  const holdStart = Math.max(0.04, delaySec - holdLen);
  const holdEnd = delaySec;
  const climaxEnd = holdEnd + 0.11;
  const sustainEnd = holdEnd + 0.80; // illuminated wireframe floor print through [700-1500ms]
  const dur = holdEnd + 1.70; // [1400-2400ms] cooling aftermath with 900ms crop-mark fade

  // Beat 1 anticipation two-hand artboard framing brace + Fresnel rim pulse
  k.recoil(sid, 'r', 1.0);
  k.pulseRim(sid, PAL.r.hexMid, 1.6, 0.55);

  k.spawnEffect({
    dur,
    buildupEnd: holdStart * 0.85,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oz = oz;
      d.ex = ex; d.ez = ez;
      d.midX = midX; d.midZ = midZ;
      d.ux = ux; d.uz = uz;
      d.perpX = perpX; d.perpZ = perpZ;
      d.beamYaw = beamYaw;
      d.planeRotZ = planeRotZ;
      d.len = lenWorld;
      d.width = widthWorld;
      d.holdStart = holdStart;
      d.holdEnd = holdEnd;
      d.climaxFired = false;

      // Colossal beveled dark-obsidian-and-mint Figma artboard monolith slab
      d.artboardSlab = ctx.mesh('solid', 'box', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 2.1,
        contactWidth: 0.65,
        hdrBoost: 1.85,
        additive: false,
      });

      // Beveled structural artboard perimeter frame (DEPTH_FADE_GLSL contact bevels along all 4 edges)
      d.artboardFrame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.75,
        contactWidth: 0.65,
        hdrBoost: 2.1,
        additive: false,
      });

      // Sweeping orthographic shadow darkening across the dragged corridor during tilt-down
      d.shadowSheet = ctx.mesh('smoke', 'plane', {
        shadow: PAL.r.dark,
        lit: PAL.r.dark,
        softRange: 0.45,
        additive: false,
      });

      // Illuminated wireframe floor blueprint grid (erodes inward via 2-phase curl flowmap in Beat 5)
      d.floorGrid = ctx.mesh('vortex', 'plane', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.mid,
        hot: PAL.r.core,
        swirlTwist: 0.04,
        spinSpeed: 0.06,
        radialSpeed: -0.08,
        flowStrength: 0.20,
        noiseScaleU: 6.0,
        noiseScaleV: 3.0,
        innerFade: 0.02,
        outerFade: 0.98,
        hdrBoost: 1.75,
        additive: true,
      });

      // Progressive print-head sweep bar racing start->end during [0, 600ms]
      d.printBar = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 4.5,
        contactWidth: 0.50,
        hdrBoost: 2.4,
        additive: true,
      });

      // Registration crosshairs at start & end of corridor
      d.regSigilA = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });
      d.regSigilB = k.lite ? null : ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });

      // Fixed-size corner crop-marks (8 L-arms, invariant to m.len!) + printed wireframe grid lines
      d.markCount = k.lite ? 14 : 26;
      d.cropAndGrid = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: d.markCount,
        life: dur,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 2.0,
      });

      // Beat 5: 20 drifting wireframe vertex shards rising cleanly after impact
      d.vertexShards = ctx.burstInstanced('shard', {
        origin: { x: midX, y: 0.25, z: midZ },
        count: k.lite ? 10 : 20,
        delay: holdEnd + 0.03,
        life: Math.max(0.85, dur - holdEnd - 0.05),
        spreadRadius: Math.min(lenWorld, widthWorld) * 0.65,
        speedMin: 1.2,
        speedMax: 4.0,
        upMin: 0.8,
        upMax: 2.6,
        gravity: 0.5,
        drag: 1.9,
        scaleMin: 0.075,
        scaleMax: 0.16,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Beat 3 Climax one-shot cue at exact t = 700ms (scrub-safe reset)
      if (t < d.holdEnd) d.climaxFired = false;
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        clearImpactOpts();
        _vPost.set(d.midX, 0.55, d.midZ);
        _impOpts.worldPos = _vPost;
        _impOpts.dur = 0.36;
        _impOpts.washA = PAL.r.dark;
        _impOpts.washB = PAL.r.mid;
        _impOpts.shockwave = 0.42;
        _impOpts.shockDur = 0.34;
        _impOpts.flash = 0.34;
        _impOpts.colorWash = 0.20;
        _impOpts.chroma = 0.20;
        _impOpts.impactFrame = 0.55; // high-contrast blueprint accent (auto-disabled under reducedMotion)
        _impOpts.impactDur = 0.054;  // 3-frame blueprint-inversion flash
        _impOpts.impactMode = 4;
        k.impactPost(_impOpts);
        k.bloomPulse(0.55, 0.22);
        k.shake(0.18);
        k.lightWorld(d.midX, 1.45, d.midZ, PAL.r.hexMid, 16.0, 0.45);
      }

      const preU = clamp01(t / Math.max(0.01, d.holdStart));
      const inHold = t >= d.holdStart && t < d.holdEnd;
      const post = t >= d.holdEnd;
      // 3-frame blueprint-inversion flash [holdEnd, holdEnd + 0.052]
      const invFlash = (t >= d.holdEnd && t <= d.holdEnd + 0.052) ? 1.0 : 0.0;
      const holdDim = inHold ? lerp(1.0, 0.08, beats.holdDip) : 1.0;
      const erodeU = beats.aftermath;
      const slabFade = 1.0 - smoothstep(0.0, 0.72, erodeU);
      // Crop-marks linger and dim monotonically over final 900ms
      const cropFade = 1.0 - erodeU;

      // Artboard tilt angle: 65 deg (1.134 rad) -> 12 deg (0.209 rad) during [0, 600ms],
      // locked motionless at 12 deg during 100ms hold [600ms, 700ms], slams flat (0 rad) at t = 700ms!
      let tilt;
      if (t < d.holdStart) {
        tilt = lerp(1.134, 0.209, easeInQuad(preU));
      } else if (inHold) {
        tilt = 0.209;
      } else {
        tilt = lerp(0.209, 0.0, easeInCubic(clamp01((t - d.holdEnd) / 0.025)));
      }

      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const halfL = d.len * 0.5;
      // Pivot at start edge (ox, 0.08, oz) so local +Z spans 0 -> lenWorld
      const cx = d.ox + d.ux * halfL * cosT;
      const cy = 0.08 + halfL * sinT;
      const cz = d.oz + d.uz * halfL * cosT;

      // Colossal beveled Figma artboard monolith slab
      composeYawPitchRoll(d.beamYaw, -tilt, 0, _eTmp);
      if (d.artboardSlab) {
        const sOp = post ? clamp01(slabFade * (0.78 + 0.22 * invFlash)) : clamp01(0.86 * (0.35 + 0.65 * preU));
        d.artboardSlab
          .setVisible(sOp > 0.01)
          .setPos(cx, cy, cz)
          .setRot(_eTmp.x, _eTmp.y, _eTmp.z)
          .setScale(d.width * (1.0 - 0.08 * erodeU), 0.14, d.len * (1.0 - 0.08 * erodeU))
          .setOpacity(sOp)
          .setDissolve(erodeU)
          .setHdr(invFlash > 0.5 ? PAL.r.hdr : (inHold ? (0.85 * holdDim + 0.25) : (1.25 + 1.25 * beats.climax)))
          .setTime(t);
      }

      // Beveled artboard frame (with DEPTH_FADE_GLSL floor contact bevels along all 4 edges)
      if (d.artboardFrame) {
        const fOp = post ? clamp01(slabFade * (0.94 + 0.06 * invFlash)) : clamp01(0.90);
        const fThick = post ? 0.22 : 0.28;
        d.artboardFrame
          .setVisible(fOp > 0.01)
          .setPos(cx, Math.max(0.02, cy - fThick * 0.45 * cosT), cz)
          .setRot(_eTmp.x, _eTmp.y, _eTmp.z)
          .setScale(d.width * 1.01, fThick, d.len * 1.01)
          .setOpacity(fOp)
          .setDissolve(erodeU)
          .setHdr(invFlash > 0.5 ? PAL.r.hdr : (inHold ? 0.95 : (1.45 + 1.45 * beats.climax)))
          .setTime(t);
      }

      // Sweeping orthographic shadow across the entire dragged corridor
      if (d.shadowSheet) {
        const shOp = post
          ? clamp01((1.0 - smoothstep(0.0, 0.35, erodeU)) * 0.42)
          : clamp01(lerp(0.18, 0.64, preU));
        d.shadowSheet
          .setVisible(shOp > 0.01)
          .setPos(d.midX, 0.035, d.midZ)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(d.len * 1.04, d.width * 1.04, 1)
          .setOpacity(shOp)
          .setDissolve(erodeU);
      }

      // Illuminated wireframe floor grid printed on Climax (erodes inward via 2-phase curl flowmap)
      if (d.floorGrid) {
        const gOp = post ? clamp01(slabFade * (0.72 + 0.28 * invFlash)) : 0;
        d.floorGrid
          .setVisible(gOp > 0.01)
          .setPos(d.midX, 0.065, d.midZ)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(d.len, d.width, 1)
          .setOpacity(gOp)
          .setDissolve(erodeU)
          .setHdr(invFlash > 0.5 ? PAL.r.hdr : (1.45 + 1.25 * beats.climax))
          .setTime(t);
      }

      // Progressive print-head sweep bar racing start -> end during [0, 600ms]
      if (d.printBar) {
        const barVis = !post;
        const barDist = lerp(0, d.len, preU);
        const bx = d.ox + d.ux * barDist - d.perpX * (d.width * 0.5);
        const bz = d.oz + d.uz * barDist - d.perpZ * (d.width * 0.5);
        const barYaw = yawFromDir(d.perpX, d.perpZ);
        d.printBar
          .setVisible(barVis)
          .setPos(bx, 0.14, bz)
          .setRot(0, barYaw, 0)
          .setScale(0.24, 0.24, d.width)
          .setOpacity(barVis ? clamp01((0.88 - 0.15 * preU) * holdDim) : 0)
          .setProgress(1.0)
          .setHdr(inHold ? 0.65 : 2.35)
          .setTime(t);
      }

      // Rising corner registration crosshairs at start/end
      if (d.regSigilA) {
        const rOp = clamp01(cropFade * (post ? (0.78 + 0.22 * invFlash) : 0.45 * holdDim));
        const rScl = 1.15 * (1.0 + 0.22 * beats.climax);
        d.regSigilA
          .setVisible(rOp > 0.01)
          .setPos(d.ox, post ? (0.09 + 0.12 * beats.climax) : 0.07, d.oz)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(rScl, rScl, 1)
          .setOpacity(rOp)
          .setTime(t);
      }
      if (d.regSigilB) {
        const rOp = clamp01(cropFade * (post ? (0.78 + 0.22 * invFlash) : 0.45 * holdDim));
        const rScl = 1.15 * (1.0 + 0.22 * beats.climax);
        d.regSigilB
          .setVisible(rOp > 0.01)
          .setPos(d.ex, post ? (0.09 + 0.12 * beats.climax) : 0.07, d.ez)
          .setRot(-HALF_PI, 0, d.planeRotZ)
          .setScale(rScl, rScl, 1)
          .setOpacity(rOp)
          .setTime(t);
      }

      // Fixed-size corner crop-marks (never stretched with m.len!) + printed floor wireframe grid bars
      if (d.cropAndGrid) {
        const total = d.cropAndGrid.count;
        const halfW = d.width * 0.5;
        const pad = 0.24; // bleed margin outside artboard corners
        const armLen = 0.44; // fixed physical crop-mark length regardless of drag len
        const armT = 0.062 * cropFade;
        const cropY = post ? (0.10 + 0.24 * beats.climax) : 0.08;
        const cropCol = invFlash > 0.5 ? PAL.r.hexCore : (post ? PAL.r.hexCore : PAL.r.hexMid);
        const cropHdr = invFlash > 0.5 ? PAL.r.hdr : (post ? lerp(2.2, 0.75, erodeU) : (1.35 * holdDim));

        // 8 L-bracket arms at the 4 corners (indices 0..7)
        for (let c = 0; c < 4; c += 1) {
          const endSign = (c & 1) ? 1 : -1;
          const sideSign = (c & 2) ? 1 : -1;
          const alongCorner = (endSign > 0 ? d.len : 0) + endSign * pad;
          const sideCorner = sideSign * (halfW + pad);
          const cx0 = d.ox + d.ux * alongCorner + d.perpX * sideCorner;
          const cz0 = d.oz + d.uz * alongCorner + d.perpZ * sideCorner;

          if (cropFade <= 0.01) {
            d.cropAndGrid.setInstance(c * 2, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            d.cropAndGrid.setInstance(c * 2 + 1, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }

          // Longitudinal crop-mark leg (pointing inward along corridor)
          d.cropAndGrid.setInstance(
            c * 2,
            cx0 - d.ux * (endSign * armLen * 0.5),
            cropY,
            cz0 - d.uz * (endSign * armLen * 0.5),
            0, d.beamYaw, 0,
            armT, armT, armLen * cropFade,
            cropCol, cropHdr,
          );
          // Transverse crop-mark leg (pointing inward across corridor width)
          d.cropAndGrid.setInstance(
            c * 2 + 1,
            cx0 - d.perpX * (sideSign * armLen * 0.5),
            cropY,
            cz0 - d.perpZ * (sideSign * armLen * 0.5),
            0, d.beamYaw, 0,
            armLen * cropFade, armT, armT,
            cropCol, cropHdr,
          );
        }

        // Remaining instances: printed wireframe blueprint crossbars + longitudinal center spine (post-slam)
        const gridStart = 8;
        const gridSlots = total - gridStart;
        const gridVis = post && slabFade > 0.01;
        const gridCol = invFlash > 0.5 ? PAL.r.hexCore : PAL.r.hexMid;
        const gridHdr = invFlash > 0.5 ? PAL.r.hdr : (1.55 * slabFade);

        for (let g = 0; g < gridSlots; g += 1) {
          const idx = gridStart + g;
          if (!gridVis) {
            d.cropAndGrid.setInstance(idx, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          if (g === 0) {
            // Center longitudinal spine rule
            d.cropAndGrid.setInstance(
              idx,
              d.midX, 0.095, d.midZ,
              0, d.beamYaw, 0,
              0.045 * slabFade, 0.032, d.len * 0.96 * slabFade,
              gridCol, gridHdr,
            );
          } else {
            // Evenly spaced transverse blueprint column lines across exact lenWorld
            const ribCount = Math.max(1, gridSlots - 1);
            const frac = g / (ribCount + 1);
            const along = frac * d.len;
            d.cropAndGrid.setInstance(
              idx,
              d.ox + d.ux * along,
              0.095,
              d.oz + d.uz * along,
              0, d.beamYaw, 0,
              d.width * 0.96 * slabFade, 0.032, 0.045 * slabFade,
              gridCol, gridHdr,
            );
          }
        }
      }
    },
  });
}

const r = {
  upgraded: true,
  topology: 'Architectural Drop',

  cast(k, m) {
    const S = k.S;

    // Enemy hit by R Final Mockup: wrap in 1300ms faceted cyan wireframe placeholder cube (+150ms if Sketched)
    if (m.k === 'hit') {
      const vid = m.id;
      const vp = vid != null ? k.ent(vid) : null;
      const wx = vp && fin(vp.x) ? vp.x * S : (fin(m.x) ? m.x * S : 0);
      const wz = vp && fin(vp.y) ? vp.y * S : (fin(m.y) ? m.y * S : 0);
      const polySec = hasSketchMark(k, vid) ? 1.45 : 1.30;
      spawnPlaceholderCage(k, vid, wx, wz, polySec, PAL.r);
      return true;
    }

    // Authoritative `area` drag-line cast: return false so router.js preserves telegraph.js + land()
    const me = k.me(m);
    const oxSim = fin(m.x) ? m.x : me.x;
    const oySim = fin(m.y) ? m.y : me.y;
    const hasEnd = fin(m.x2, m.y2);
    const ang = fin(m.a)
      ? m.a
      : (hasEnd ? Math.atan2(m.y2 - oySim, m.x2 - oxSim) : k.ang(m));
    const measuredLen = hasEnd ? Math.hypot(m.x2 - oxSim, m.y2 - oySim) : 0;
    const lenSim = fin(m.len) && m.len > 10 ? m.len : (measuredLen > 10 ? measuredLen : 700);
    const widthSim = m.w || m.width || 300;
    const delaySec = Math.max(0.15, (m.delay !== undefined ? m.delay : 700) / 1000);

    if (m.sid != null) {
      if (recentRCasts.size > 16) recentRCasts.clear();
      recentRCasts.set(m.sid, { at: nowMs(), delayMs: delaySec * 1000 });
    }

    spawnFinalMockupDrop(k, oxSim * S, oySim * S, ang, lenSim * S, widthSim * S, delaySec, m.sid);
    return false;
  },

  land(k, m, x, y) {
    if (m && m.sid != null && recentRCasts.has(m.sid)) {
      const rec = recentRCasts.get(m.sid);
      if (nowMs() - rec.at < rec.delayMs + 400) {
        recentRCasts.delete(m.sid);
        return;
      }
      recentRCasts.delete(m.sid);
    }

    // Standalone land() fallback (direct lab/unit call without cast)
    if (!fin(x, y)) return;
    const S = k.S;
    const ang = k.ang(m || {});
    const lenWorld = ((m && m.len) || 700) * S;
    const widthWorld = ((m && (m.w || m.width)) || 300) * S;
    const ox = x * S - Math.cos(ang) * lenWorld * 0.5;
    const oz = y * S - Math.sin(ang) * lenWorld * 0.5;
    spawnFinalMockupDrop(k, ox, oz, ang, lenWorld, widthWorld, 0.15, m && m.sid);
  },
};

export default { atk, q, w, e, r };

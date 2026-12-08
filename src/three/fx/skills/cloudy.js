/**
 * Champion AAA 3D VFX Module: Cloudy (`cloudy`) — the Cloud Engineer.
 *
 * Implements all 7 locked dual-region silhouettes (`AA Edge/Core`, `Q Edge/Core`,
 * `W Switch Region`, `E Spot Instance`, `R Edge/Core`) with programmer-office
 * cloud-engineering motifs, 3-value selective-bloom HDR palettes (bloom strictly
 * on hot cores > 1.05), 5-beat choreography (40-100 ms pre-impact hold + climax),
 * depth-softened shaders (`DEPTH_FADE_GLSL`), rig socket anchors, and 100%
 * deterministic scrubbable `evaluateAt(t)` timelines.
 *
 * Plain JavaScript ES module (Three.js r160), deterministic seeded RNG only,
 * zero per-frame heap allocations.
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
const TWO_PI = PI * 2;
const HALF_PI = PI * 0.5;
const DEG2RAD = PI / 180;
const CONE_WEDGE_TAN = Math.tan(PI * 0.19); // VfxGeometry coneWedge default half-angle (0.38 * PI / 2)

// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
const PAL = {
  aaEdge: { dark: '#0A2638', mid: '#3FC6FF', core: '#FFFFFF', hexMid: 0x3fc6ff, hexDark: 0x0a2638, hdr: 2.1 },
  aaCore: { dark: '#071E38', mid: '#2A5BD7', core: '#FFFFFF', hexMid: 0x2a5bd7, hexDark: 0x071e38, hdr: 2.1 },
  qEdge:  { dark: '#0B283D', mid: '#3FC6FF', core: '#E0FAFF', hexMid: 0x3fc6ff, hexCore: 0xe0faff, hdr: 2.6 },
  qCore:  { dark: '#071E38', mid: '#2A5BD7', core: '#D6F6FF', hexMid: 0x2a5bd7, hexCore: 0xd6f6ff, hdr: 2.8 },
  w:      { dark: '#0E2A3D', mid: '#BFE6FF', core: '#FFFFFF', hexMid: 0xbfe6ff, hexEdge: 0x3fc6ff, hexCore: 0x2a5bd7, hdr: 2.4 },
  e:      { dark: '#0E2B3D', mid: '#BFE6FF', core: '#FFFFFF', hexMid: 0xbfe6ff, hexDark: 0x0e2b3d, hdr: 2.5 },
  rEdge:  { dark: '#0A243B', mid: '#3FC6FF', core: '#FFFFFF', hexMid: 0x3fc6ff, hexCore: 0xffffff, hdr: 2.9 },
  rCore:  { dark: '#051633', mid: '#2A5BD7', core: '#FFFFFF', hexMid: 0x2a5bd7, hexDark: 0x051633, hdr: 3.2 },
};

// Module-level pre-allocated scratch vectors & options (strict zero per-frame alloc)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vTrail = new THREE.Vector3();
const _vImp = new THREE.Vector3();

const _lOpts = {
  seed: 1,
  jitter: 0.24,
  widthStart: 0.14,
  widthEnd: 0.05,
  archY: 0,
};

const _impOpts = {
  worldPos: _vImp,
  dur: 0.3,
  washA: '#3fc6ff',
  washB: '#ffffff',
  shockwave: 0,
  shockDur: 0.28,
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

const IMP_Q_CORE = Object.freeze({
  dur: 0.24,
  shockwave: 0.44,
  shockDur: 0.22,
  washA: PAL.qCore.mid,
  washB: PAL.qCore.core,
  colorWash: 0.14,
  flash: 0.24,
  chroma: 0.010,
});

const IMP_R_EDGE = Object.freeze({
  dur: 0.28,
  shockwave: 0.48,
  shockDur: 0.25,
  washA: PAL.rEdge.mid,
  washB: PAL.rEdge.core,
  colorWash: 0.15,
  flash: 0.24,
});

const IMP_R_CORE = {
  dur: 0.42,
  shockwave: 0.92,
  shockDur: 0.36,
  flash: 0.42,
  colorWash: 0.24,
  chroma: 0.022,
  impactFrame: 0.72,
  impactDur: 0.055,
  impactMode: 4,
  impactAngle: 0,
  washA: PAL.rCore.mid,
  washB: PAL.rCore.core,
};

// Bounded per-caster state registries (cleaned on dispose / overwrite)
const lastStanceByCaster = new Map();
const activeRegionGlobe = new Map();
const activeEmpoweredRing = new Map();
const pendingEmpoweredHit = new Map();
const activeLoadSpike = new Map();
const activeColdLance = new Map();
const activeDisarmCuffs = new Map();

function fin(v) {
  return Number.isFinite(v);
}

function yawFromDir(dx, dz) {
  return Math.atan2(dx, dz);
}

function triggerImpactPost(k, wx, wy, wz, cfg) {
  if (!k || typeof k.impactPost !== 'function') return;
  _vImp.set(wx, wy, wz);
  _impOpts.worldPos = _vImp;
  _impOpts.dur = cfg.dur !== undefined ? cfg.dur : 0.28;
  _impOpts.washA = cfg.washA || '#3fc6ff';
  _impOpts.washB = cfg.washB || '#ffffff';
  _impOpts.shockwave = cfg.shockwave || 0;
  _impOpts.shockDur = cfg.shockDur !== undefined ? cfg.shockDur : _impOpts.dur;
  _impOpts.flash = cfg.flash || 0;
  _impOpts.colorWash = cfg.colorWash || 0;
  _impOpts.chroma = cfg.chroma || 0;
  _impOpts.impactFrame = cfg.impactFrame || 0;
  _impOpts.impactDur = cfg.impactDur !== undefined ? cfg.impactDur : 0.055;
  _impOpts.impactMode = cfg.impactMode !== undefined ? cfg.impactMode : 4;
  _impOpts.impactAngle = cfg.impactAngle !== undefined ? cfg.impactAngle : 0;
  _impOpts.heatHaze = cfg.heatHaze || 0;
  _impOpts.bubbleDistort = cfg.bubbleDistort || 0;
  _impOpts.bubbleRadius = cfg.bubbleRadius || 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
  k.impactPost(_impOpts);
}

/**
 * Resolves Cloudy's active stance ('edge' | 'core') from authoritative kit:* buff tags,
 * falling back cleanly to the last observed stance switch.
 */
function isCoreStance(k, sid) {
  if (sid != null && k && typeof k.kitTags === 'function') {
    const tags = k.kitTags(sid);
    if (tags && tags.stance) {
      lastStanceByCaster.set(sid, tags.stance);
      return tags.stance === 'core';
    }
  }
  return sid != null && lastStanceByCaster.get(sid) === 'core';
}

function isCoreQ(k, m) {
  if (!m) return false;
  if (m.k === 'proj' || m.k === 'hit' || m.fx === 'coldStorage' || m.stance === 'core' || m.color === PAL.qCore.hexMid) {
    return true;
  }
  if (m.k === 'area' || m.shape === 'cone' || m.fx === 'autoscale' || m.stance === 'edge') {
    return false;
  }
  return isCoreStance(k, m.sid);
}

function isCoreR(k, m) {
  if (!m) return false;
  if (m.k === 'area' || m.fx === 'orbital' || m.stance === 'core' || m.color === PAL.rCore.hexMid) {
    return true;
  }
  if (fin(m.len) && m.len >= 500) return true;
  if (m.k === 'buff' || m.fx === 'loadSpike' || m.stance === 'edge') {
    return false;
  }
  return isCoreStance(k, m.sid);
}

function resolveNextStanceW(k, m) {
  const explicit = m && (m.stance || m.name);
  if (explicit === 'core' || explicit === 'edge') return explicit;
  if (m && (m.color === PAL.w.hexCore || m.color === 0x2a5cff)) return 'core';
  if (m && m.color === PAL.w.hexEdge) return 'edge';
  if (m && m.sid != null && k && typeof k.kitTags === 'function') {
    const tags = k.kitTags(m.sid);
    if (tags && (tags.stance === 'core' || tags.stance === 'edge')) return tags.stance;
  }
  const prev = m && m.sid != null ? lastStanceByCaster.get(m.sid) : null;
  return prev === 'core' ? 'edge' : 'core';
}

/**
 * Analytically populates a pooled ribbon trail along [headU - spanU, headU]
 * so trails stay 100% deterministic under evaluateAt(t) scrub and pause.
 */
function populateSegmentTrail(trail, ox, oy, oz, ex, ey, ez, headU, spanU, steps, width, camPos) {
  if (!trail) return;
  const u1 = clamp01(headU);
  const u0 = clamp01(headU - spanU);
  if (u1 <= u0 + 1e-4 || width <= 1e-4) {
    trail.setVisible(false);
    return;
  }
  _vTrail.set(lerp(ox, ex, u0), lerp(oy, ey, u0), lerp(oz, ez, u0));
  trail.reset(_vTrail);
  const count = steps > 1 ? steps : 4;
  for (let i = 1; i <= count; i += 1) {
    const f = i / count;
    const u = lerp(u0, u1, f);
    _vTrail.set(lerp(ox, ex, u), lerp(oy, ey, u), lerp(oz, ez, u));
    trail.push(_vTrail, camPos, width);
  }
  trail.setVisible(true);
}

/**
 * Updates a live-following ribbon trail with deterministic analytic rebuild on scrub (dt <= 0).
 */
function syncFollowTrail(trail, px, py, pz, dirX, dirZ, backLen, width, camPos, dt, forceRebuild) {
  if (!trail) return;
  if (dt <= 0 || forceRebuild) {
    const segs = 5;
    _vTrail.set(px - dirX * backLen, py, pz - dirZ * backLen);
    trail.reset(_vTrail);
    for (let i = 1; i <= segs; i += 1) {
      const f = i / segs;
      _vTrail.set(
        lerp(px - dirX * backLen, px, f),
        py,
        lerp(pz - dirZ * backLen, pz, f),
      );
      trail.push(_vTrail, camPos, width);
    }
  } else {
    _vTrail.set(px, py, pz);
    trail.push(_vTrail, camPos, width);
  }
  trail.setVisible(true);
}

/**
 * Consumes W's Hot Migration empowered weapon halo on next AA fire.
 */
function consumeEmpoweredRing(sid) {
  if (sid == null) return false;
  const rec = activeEmpoweredRing.get(sid);
  if (!rec) return false;
  activeEmpoweredRing.delete(sid);
  if (rec.handle && rec.handle.isAlive()) {
    rec.handle.stop();
    return true;
  }
  return false;
}

/**
 * Notifies an active Load Spike buff that Cloudy fired a rapid AA so Grafana arcs surge higher.
 */
function pulseLoadSpikeArc(sid) {
  if (sid == null) return;
  const rec = activeLoadSpike.get(sid);
  if (rec && rec.handle && rec.handle.isAlive()) {
    rec.pulse = 1.0;
  }
}

/**
 * Spawns the unmistakable spinning #FFFFFF empowered telemetry ring around weapon_tip / hand_r
 * after casting W Switch Region; persists up to 3.0 s until consumed by the next AA.
 */
function spawnEmpoweredWeaponRing(k, sid, toCore) {
  if (!k || !k.spawnEffect || sid == null) return;
  const prev = activeEmpoweredRing.get(sid);
  if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
  activeEmpoweredRing.delete(sid);

  const accentHex = toCore ? '#2A5BD7' : '#3FC6FF';
  const handle = k.spawnEffect({
    dur: 3.05,
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.14,
    sustainEnd: 2.80,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      d.ring = ctx.mesh('ribbon', 'arcRibbon', {
        outer: '#0E2A3D',
        mid: accentHex,
        hot: '#FFFFFF',
        scrollSpeed: 5.2,
        hdrBoost: 2.3,
        additive: true,
      });
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.6,
        primary: '#FFFFFF',
        secondary: accentHex,
        core: '#FFFFFF',
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const ent = k.ent(sid);
      if (ent && ent.dead) {
        if (d.ring) d.ring.setVisible(false);
        if (d.sigil) d.sigil.setVisible(false);
        return;
      }
      k.socketPos(sid, 'weapon_tip', _v0);
      const fade = smoothstep(0.0, 0.06, t) * (1.0 - beats.aftermath);
      const pulse = 1.0 + 0.12 * Math.sin(t * 14.0) + 0.25 * beats.climax;
      if (d.ring) {
        d.ring
          .setVisible(fade > 0.01)
          .setPos(_v0.x, _v0.y, _v0.z)
          .setRot(HALF_PI * 0.45, t * 7.5, t * 3.2)
          .setScale(0.24 * pulse, 0.34, 0.24 * pulse)
          .setOpacity(fade * 0.95)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.65, 2.4, beats.climax))
          .setTime(t);
      }
      if (d.sigil) {
        d.sigil
          .setVisible(fade > 0.01)
          .setPos(_v0.x, _v0.y, _v0.z)
          .setRot(t * 2.2, t * 4.5, 0)
          .setScale(0.36 * pulse, 0.36 * pulse, 1)
          .setOpacity(fade * 0.85)
          .setTime(t);
      }
    },
    onDispose() {
      const cur = activeEmpoweredRing.get(sid);
      if (cur && cur.handle === handle) activeEmpoweredRing.delete(sid);
    },
  });

  if (handle) activeEmpoweredRing.set(sid, { handle });
}

// =============================================================================
// 1. BASIC ATTACK (AA) — Dual-Stance Packet Tracer (Edge) / Cryo Frost Bolt (Core)
//    Topology: Linear Rail | Palette: #0A2638 / #3FC6FF (Edge) or #2A5BD7 (Core) / #FFFFFF (2.1x)
// =============================================================================

function fireBasicAttack(k, a, fromPos, toPos) {
  if (!k || !k.spawnEffect) return false;

  const casterId = a ? a.f : null;
  const targetId = a ? a.t : null;
  const core = isCoreStance(k, casterId);
  const empowered = consumeEmpoweredRing(casterId);
  if (casterId != null) {
    pendingEmpoweredHit.set(casterId, { core, empowered });
    pulseLoadSpikeArc(casterId);
  }

  const pal = core ? PAL.aaCore : PAL.aaEdge;
  const sx0 = fromPos ? fromPos.x : 0;
  const sy0 = fromPos ? fromPos.y : 0.88;
  const sz0 = fromPos ? fromPos.z : 0;
  const tx0 = toPos ? toPos.x : sx0;
  const ty0 = toPos ? toPos.y : 0.85;
  const tz0 = toPos ? toPos.z : sz0 + (core ? 6.0 : 4.0);

  const distWorld = Math.hypot(tx0 - sx0, tz0 - sz0);
  const windup = core ? 0.04 : 0.025; // 25ms quick Edge pulse / 40ms Core cryo-rail lock
  const speedWorld = core ? 21.0 : 19.0; // 2100 px/s Core / 1900 px/s Edge
  const flightDur = Math.min(0.62, Math.max(0.045, distWorld / speedWorld));
  const fadeDur = 0.11;
  const totalDur = windup + flightDur + fadeDur;

  if (casterId != null) {
    k.recoil(casterId, 'atk', core ? 0.42 : 0.25);
    k.pulseRim(casterId, pal.hexMid, empowered ? 1.25 : (core ? 1.0 : 0.85), core ? 0.18 : 0.13);
  }

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: windup,
    telegraphEnd: windup,
    holdStart: windup * 0.45,
    holdEnd: windup,
    climaxEnd: windup + 0.045,
    sustainEnd: windup + flightDur,
    hdrPeak: empowered ? 2.45 : pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sx = sx0; d.sy = sy0; d.sz = sz0;
      d.tx = tx0; d.ty = ty0; d.tz = tz0;
      d.vanished = false;
      d.vanishT = -1;
      d.boltLen = core ? Math.min(1.15, Math.max(0.55, distWorld * 0.24)) : Math.min(0.78, Math.max(0.38, distWorld * 0.20));

      // Beat 1 muzzle chevron / cryo clamp reticle at weapon_tip
      d.muzzle = ctx.mesh('sigil', 'plane', {
        style: core ? 2 : 5,
        spinDir: core ? -1.8 : 2.2,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
      });

      // Core collimated packet tracer / frost rail needle
      d.needle = ctx.mesh('beam', 'beam', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        scrollSpeed: core ? 4.4 : 6.2,
        hdrBoost: empowered ? 2.4 : pal.hdr,
        additive: true,
      });

      // Sculpted 3D chevron hull (Edge) or faceted crystalline ice fins (Core)
      d.body = ctx.mesh('solid', 'shard', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        fresnelPower: core ? 1.8 : 2.2,
        hdrBoost: core ? 1.95 : 1.75,
        additive: false,
      });

      // W-Empowered outer #FFFFFF DNS-packet chevron halo on launch
      d.empHalo = empowered ? ctx.mesh('ribbon', 'muzzleRing', {
        outer: pal.dark,
        mid: pal.mid,
        hot: '#FFFFFF',
        scrollSpeed: 5.5,
        hdrBoost: 2.5,
        additive: true,
      }) : null;

      // Twin clamping frost crystals for Core 40ms windup
      d.cryoClamp = (core && !k.lite) ? ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 2,
        life: windup + 0.08,
        colorA: '#D6F6FF',
        colorB: '#2A5BD7',
        hdr: 2.1,
      }) : null;

      // Tight Edge packet ribbon (0.14m) or wider Core frosted refraction ribbon (0.24m)
      d.trail = ctx.trail({
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        scrollSpeed: core ? 3.2 : 4.8,
        hdrBoost: empowered ? 2.15 : 1.75,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      if (t <= windup && casterId != null && k.ent(casterId)) {
        k.socketPos(casterId, 'weapon_tip', _v0);
        d.sx = _v0.x; d.sy = _v0.y; d.sz = _v0.z;
      }

      if (targetId != null && !d.vanished) {
        const tEnt = k.ent(targetId);
        if (tEnt && !tEnt.dead) {
          k.socketPos(targetId, 'chest', _v0);
          d.tx = _v0.x; d.ty = _v0.y; d.tz = _v0.z;
        } else if (t > windup) {
          d.vanished = true;
          d.vanishT = t;
        }
      }

      const dx = d.tx - d.sx;
      const dz = d.tz - d.sz;
      const dist = Math.max(0.15, Math.hypot(dx, dz));
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const yaw = yawFromDir(dirX, dirZ);
      const sideX = -dirZ;
      const sideZ = dirX;

      // Beat 1 muzzle chevron flash (Edge) / cryo-chamber latch (Core)
      if (d.muzzle) {
        const mu = remap(t, 0, windup + 0.055);
        const vis = t <= windup + 0.06;
        d.muzzle.setVisible(vis);
        if (vis) {
          const sz = lerp(core ? 0.54 : 0.42, 0.16, easeOutCubic(clamp01(t / windup)));
          d.muzzle.mesh.position.set(d.sx, d.sy, d.sz);
          d.muzzle.mesh.lookAt(d.tx, d.ty, d.tz);
          d.muzzle.setScale(sz, sz, 1);
          d.muzzle.setOpacity((1.0 - smoothstep(0.55, 1.0, mu)) * 0.95);
          d.muzzle.setTime(t * 2.5);
        }
      }

      // Twin frost crystals clamping onto weapon_tip during Core 40ms lock
      if (d.cryoClamp) {
        const cVis = t <= windup + 0.06;
        const cU = clamp01(t / windup);
        const cFade = 1.0 - remap(t, windup, windup + 0.06);
        const gap = lerp(0.32, 0.08, easeOutExpo(cU));
        for (let i = 0; i < 2; i += 1) {
          const sgn = i === 0 ? 1 : -1;
          if (!cVis || cFade <= 0.01) {
            d.cryoClamp.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, pal.hexMid, 0);
          } else {
            const sc = 0.18 * cFade;
            d.cryoClamp.setInstance(
              i,
              d.sx + sideX * gap * sgn,
              d.sy,
              d.sz + sideZ * gap * sgn,
              HALF_PI,
              yaw,
              sgn * 0.35,
              sc * 0.65,
              sc * 1.45,
              sc * 0.65,
              0xd6f6ff,
              2.1,
            );
          }
        }
      }

      // W-Empowered outer #FFFFFF DNS-packet launch halo
      if (d.empHalo) {
        const eU = remap(t, windup * 0.7, windup + 0.14);
        const vis = t >= windup * 0.7 && eU < 1.0;
        d.empHalo.setVisible(vis);
        if (vis) {
          const rad = lerp(0.20, 0.68, easeOutExpo(eU));
          d.empHalo.mesh.position.set(d.sx + dirX * (0.12 + eU * 0.42), d.sy, d.sz + dirZ * (0.12 + eU * 0.42));
          d.empHalo.mesh.lookAt(d.tx, d.ty, d.tz);
          d.empHalo.setScale(rad, rad, 0.55);
          d.empHalo.setOpacity((1.0 - eU) * 0.96);
          d.empHalo.setDissolve(smoothstep(0.45, 1.0, eU));
          d.empHalo.setHdr(2.5);
          d.empHalo.setTime(t);
        }
      }

      // Clean curl-erosion dissolve on vanished/missed target (zero hit light)
      if (d.vanished) {
        const vu = remap(t, d.vanishT, d.vanishT + 0.09);
        const prog = clamp01((d.vanishT - windup) / flightDur);
        const px = lerp(d.sx, d.tx, prog);
        const py = lerp(d.sy, d.ty, prog);
        const pz = lerp(d.sz, d.tz, prog);
        if (d.needle) {
          d.needle.setVisible(vu < 1.0);
          if (vu < 1.0) {
            d.needle.setOpacity(1.0 - vu);
            d.needle.setDissolve(vu);
            d.needle.setTime(t);
          }
        }
        if (d.body) {
          d.body.setVisible(vu < 1.0);
          if (vu < 1.0) {
            d.body.setPos(px, py, pz);
            d.body.setOpacity(1.0 - vu);
            d.body.setDissolve(vu);
            d.body.setTime(t);
          }
        }
        if (d.trail) {
          d.trail.setOpacity(Math.max(0, 1.0 - vu * 1.4));
          d.trail.setDissolve(vu);
          d.trail.setTime(t);
        }
        return;
      }

      const inHold = t < windup;
      const flyU = clamp01((t - windup) / flightDur);
      const afterU = clamp01((t - (windup + flightDur)) / fadeDur);
      const headX = lerp(d.sx, d.tx, flyU);
      const headY = lerp(d.sy, d.ty, flyU);
      const headZ = lerp(d.sz, d.tz, flyU);

      // Collimated laser/frost rail spine
      if (d.needle) {
        if (inHold || afterU >= 0.98) {
          d.needle.setVisible(false);
        } else {
          const tailU = Math.max(0, flyU - d.boltLen / dist);
          const bx = lerp(d.sx, d.tx, tailU);
          const by = lerp(d.sy, d.ty, tailU);
          const bz = lerp(d.sz, d.tz, tailU);
          const segLen = Math.max(0.18, (flyU - tailU) * dist);
          const thick = (core ? 0.44 : 0.28) * (empowered ? 1.24 : 1.0);
          d.needle.mesh.position.set(bx, by, bz);
          d.needle.mesh.lookAt(d.tx, d.ty, d.tz);
          d.needle.setScale(thick, thick, segLen);
          d.needle.setOpacity((1.0 - afterU) * 0.96);
          d.needle.setDissolve(afterU);
          d.needle.setHdr((empowered ? 2.45 : pal.hdr) * (0.9 + 0.18 * beats.climax));
          d.needle.setTime(t);
          d.needle.setVisible(true);
        }
      }

      // 3D packet chevron dart (Edge) or elongated crystalline frost bolt (Core)
      if (d.body) {
        if (inHold || afterU >= 0.95) {
          d.body.setVisible(false);
        } else {
          const bs = (core ? 0.34 : 0.23) * (empowered ? 1.22 : 1.0);
          d.body.setPos(headX, headY, headZ);
          d.body.setRot(HALF_PI, yaw, core ? t * 6.5 : 0);
          d.body.setScale(bs * (core ? 0.95 : 1.1), bs * (core ? 2.3 : 1.5), bs * 0.72);
          d.body.setOpacity(1.0 - afterU);
          d.body.setDissolve(afterU * 0.9);
          d.body.setHdr(empowered ? 2.35 : pal.hdr);
          d.body.setTime(t);
          d.body.setVisible(true);
        }
      }

      // Dynamic ribbon trail (tight 0.14m Edge / frosted 0.24m Core)
      if (d.trail) {
        if (inHold || afterU >= 0.98) {
          d.trail.setVisible(false);
        } else {
          const spanU = Math.min(0.55, (core ? 1.9 : 1.35) / dist);
          const w = (core ? 0.24 : 0.14) * (empowered ? 1.25 : 1.0) * (1.0 - afterU);
          populateSegmentTrail(d.trail, d.sx, d.sy, d.sz, d.tx, d.ty, d.tz, flyU, spanU, 5, w, ctx.cameraPos);
          d.trail.setOpacity((1.0 - afterU) * 0.9);
          d.trail.setDissolve(afterU * 0.9);
          d.trail.setTime(t);
        }
      }
    },
  });

  return windup + flightDur;
}

function hitBasicAttack(k, a, hitPos) {
  if (!k || !k.spawnEffect || !hitPos) return;
  const casterId = a ? a.f : null;
  const cached = casterId != null ? pendingEmpoweredHit.get(casterId) : null;
  if (casterId != null) pendingEmpoweredHit.delete(casterId);

  const core = cached ? cached.core : isCoreStance(k, casterId);
  const empowered = cached ? cached.empowered : false;
  const pal = core ? PAL.aaCore : PAL.aaEdge;
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;
  const power = empowered ? 1.35 : 1.0;

  if (a && a.t != null) {
    k.pulseRim(a.t, pal.hexMid, (core ? 1.15 : 0.85) * power, core ? 0.18 : 0.13);
  }
  if (core || empowered) {
    k.lightWorld(hx, hy + 0.25, hz, pal.hexMid, (core ? 6 : 5) * power, 0.15);
  }

  k.spawnEffect({
    dur: core ? 0.34 : 0.25,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.075,
    sustainEnd: core ? 0.17 : 0.12,
    hdrPeak: pal.hdr * (empowered ? 1.15 : 1.0),
    onInit(ctx) {
      const d = ctx.data;
      d.yaw0 = ctx.rngRange(0, TWO_PI);

      // Sharp directional sky-white spark (Edge) or glacial shatter cross (Core)
      d.crossA = ctx.mesh('beam', 'beam', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        scrollSpeed: 6.0,
        hdrBoost: pal.hdr * power,
        additive: true,
      });
      d.crossB = core ? ctx.mesh('beam', 'beam', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        scrollSpeed: 6.0,
        hdrBoost: pal.hdr * power,
        additive: true,
      }) : null;

      d.sigil = ctx.mesh('sigil', 'plane', {
        style: core ? 2 : 5,
        spinDir: core ? 1.6 : 0.0,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
      });

      // 3 cooling mist flecks (Edge) or 6 sub-zero ice chips (Core)
      if (core) {
        ctx.burstInstanced('shard', {
          origin: { x: hx, y: hy, z: hz },
          count: empowered ? 8 : 6,
          life: 0.32,
          speedMin: 1.8 * power,
          speedMax: 4.4 * power,
          upMin: 0.9,
          upMax: 2.6,
          gravity: 8.8,
          drag: 1.8,
          scaleMin: 0.09 * power,
          scaleMax: 0.18 * power,
          colorA: '#FFFFFF',
          colorB: '#2A5BD7',
          hdr: 2.1 * power,
        });
      } else {
        ctx.burstInstanced('glint', {
          origin: { x: hx, y: hy, z: hz },
          count: empowered ? 5 : 3,
          life: 0.24,
          speedMin: 1.3 * power,
          speedMax: 3.1 * power,
          upMin: 0.4,
          upMax: 1.4,
          gravity: 2.2,
          scaleMin: 0.11 * power,
          scaleMax: 0.21 * power,
          colorA: '#FFFFFF',
          colorB: '#3FC6FF',
          hdr: 2.1 * power,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const expand = easeOutExpo(remap(t, 0, 0.12));
      const fade = 1.0 - beats.aftermath;

      if (d.crossA) {
        const len = lerp(0.28, (core ? 0.96 : 0.68) * power, expand);
        d.crossA
          .setVisible(fade > 0.01)
          .setPos(hx - Math.sin(d.yaw0) * len * 0.5, hy, hz - Math.cos(d.yaw0) * len * 0.5)
          .setRot(0, d.yaw0, 0)
          .setScale(0.26 * power, 0.26 * power, len)
          .setOpacity(fade * 0.95)
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }
      if (d.crossB) {
        const len = lerp(0.28, 0.96 * power, expand);
        const y2 = d.yaw0 + HALF_PI;
        d.crossB
          .setVisible(fade > 0.01)
          .setPos(hx - Math.sin(y2) * len * 0.5, hy, hz - Math.cos(y2) * len * 0.5)
          .setRot(0, y2, 0)
          .setScale(0.24 * power, 0.24 * power, len)
          .setOpacity(fade * 0.92)
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }
      if (d.sigil) {
        const rs = lerp(0.32, (core ? 0.92 : 0.64) * power, expand);
        d.sigil
          .setVisible(fade > 0.01)
          .setPos(hx, hy, hz)
          .setRot(-HALF_PI, 0, d.yaw0)
          .setScale(rs, rs, 1)
          .setOpacity(fade * 0.88)
          .setTime(t);
      }
    },
  });
}

// =============================================================================
// 2. Q (EDGE STANCE) — Autoscale Burst (`cone`, Angular Cone, 330 px / 70 deg / 100 ms)
//    Palette: #0B283D (Dark) / #3FC6FF (Mid) / #E0FAFF (Hot Core 2.6x)
// =============================================================================

function castQEdgeAutoscale(k, m) {
  if (!k || !k.spawnEffect) return false;

  const me = k.me(m);
  const ox = (fin(m.x) ? m.x : me.x) * S;
  const oz = (fin(m.y) ? m.y : me.y) * S;
  const ang = k.ang(m);
  const len = (m.len || 330) * S;
  const half = fin(m.ang) ? m.ang * 0.5 : (fin(m.half) ? m.half : 35 * DEG2RAD);
  // Match router.js tg.tele clamped delay so Beat 3a hold lands seamlessly on landQEdge
  const delay = Math.max(0.15, (m.delay || 100) / 1000);
  const holdStart = Math.max(0.04, delay - 0.04); // 40 ms auto-scale hum dip
  const sid = m.sid;

  if (sid != null) {
    k.recoil(sid, 'q', 0.4);
    k.pulseRim(sid, PAL.qEdge.hexMid, 1.15, 0.2);
  }

  k.spawnEffect({
    dur: delay + 0.03,
    buildupEnd: holdStart,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.03,
    sustainEnd: delay + 0.03,
    hdrPeak: PAL.qEdge.hdr,
    onInit(ctx) {
      const d = ctx.data;
      const aL = ang - half;
      const aR = ang + half;

      // Crisp SDF container-pod fan perimeter guide rails (#0B283D backing / #3FC6FF ticks)
      d.railL = ctx.mesh('ribbon', 'beam', {
        outer: PAL.qEdge.dark,
        mid: PAL.qEdge.mid,
        hot: PAL.qEdge.core,
        scrollSpeed: 5.5,
        hdrBoost: 1.5,
        additive: true,
      });
      d.railR = ctx.mesh('ribbon', 'beam', {
        outer: PAL.qEdge.dark,
        mid: PAL.qEdge.mid,
        hot: PAL.qEdge.core,
        scrollSpeed: 5.5,
        hdrBoost: 1.5,
        additive: true,
      });
      if (d.railL) {
        d.railL.setPos(ox, 0.07, oz);
        d.railL.setRot(0, yawFromDir(Math.cos(aL), Math.sin(aL)), 0);
      }
      if (d.railR) {
        d.railR.setPos(ox, 0.07, oz);
        d.railR.setRot(0, yawFromDir(Math.cos(aR), Math.sin(aR)), 0);
      }

      // 3 splitting micro-nozzle fins humming around weapon_tip during Beat 1-3a
      d.fins = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 3,
        life: delay + 0.03,
        colorA: PAL.qEdge.mid,
        colorB: PAL.qEdge.core,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = remap(t, 0, delay);
      const pinch = 1.0 - 0.34 * beats.holdDip;
      const railOp = (0.38 + 0.52 * easeOutQuad(u)) * (1.0 - 0.55 * beats.holdDip);
      const reach = len * easeOutCubic(Math.min(1, u * 1.5));

      if (d.railL) {
        d.railL.setScale(0.24 * pinch, 0.12, Math.max(0.05, reach));
        d.railL.setOpacity(railOp);
        d.railL.setTime(t);
      }
      if (d.railR) {
        d.railR.setScale(0.24 * pinch, 0.12, Math.max(0.05, reach));
        d.railR.setOpacity(railOp);
        d.railR.setTime(t);
      }

      if (d.fins) {
        if (sid != null && k.ent(sid)) k.socketPos(sid, 'weapon_tip', _v0);
        else _v0.set(ox + Math.cos(ang) * 0.42, 0.85, oz + Math.sin(ang) * 0.42);
        const yaw = yawFromDir(Math.cos(ang), Math.sin(ang));
        const splitR = lerp(0.08, 0.26, easeOutQuad(u)) * pinch;
        const finOp = 1.0 - smoothstep(delay, delay + 0.03, t);
        for (let i = 0; i < 3; i += 1) {
          const theta = (i / 3) * TWO_PI + t * 11.0;
          const fx = _v0.x + Math.cos(theta) * splitR * 0.65;
          const fy = _v0.y + Math.sin(theta) * splitR;
          const fz = _v0.z + Math.sin(theta + 1.2) * splitR * 0.65;
          const sc = 0.16 * finOp;
          d.fins.setInstance(
            i,
            fx, fy, fz,
            HALF_PI, yaw, theta,
            sc * 0.65, sc * 1.5, sc * 0.55,
            i === 0 ? PAL.qEdge.hexCore : PAL.qEdge.hexMid,
            lerp(1.4, 2.3, 1.0 - beats.holdDip),
          );
        }
      }
    },
  });

  // Preserve authoritative telegraph.js 330px/70deg cone + landQEdge callback
  return false;
}

function landQEdgeAutoscale(k, m, x, y) {
  if (!k || !k.spawnEffect) return;

  const ox = (fin(m.x) ? m.x : x) * S;
  const oz = (fin(m.y) ? m.y : y) * S;
  const ang = k.ang(m);
  const dx = Math.cos(ang);
  const dz = Math.sin(ang);
  const yaw = yawFromDir(dx, dz);
  const len = (m.len || 330) * S;
  const half = fin(m.ang) ? m.ang * 0.5 : (fin(m.half) ? m.half : 35 * DEG2RAD);
  const wedgeScaleX = len * (Math.tan(Math.min(1.25, half)) / CONE_WEDGE_TAN);
  const midX = ox + dx * len * 0.5;
  const midZ = oz + dz * len * 0.5;
  const dartCount = k.lite ? 8 : 12;

  // Beat 3b Impact Climax: HDR muzzle flash + bloom pulse + pooled PointLight
  k.bloomPulse(0.44, 0.12);
  k.lightWorld(midX, 0.72, midZ, PAL.qEdge.hexMid, 11, 0.22);
  k.shake(0.05);

  k.spawnEffect({
    dur: 0.62, // maps cleanly to 100-720ms (climax + 280ms volley + 340ms aftermath)
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.005,
    climaxEnd: 0.095,
    sustainEnd: 0.28,
    hdrPeak: PAL.qEdge.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.dartAngles = new Float32Array(dartCount);
      d.dartStagger = new Float32Array(dartCount);
      d.dartHeight = new Float32Array(dartCount);

      // Distribute 12 container-instance darts evenly across exact 70 deg cone in 3 staggered RPS waves
      for (let i = 0; i < dartCount; i += 1) {
        const frac = dartCount > 1 ? i / (dartCount - 1) : 0.5;
        const jitter = (ctx.rng() - 0.5) * 0.05;
        d.dartAngles[i] = ang + clamp01(frac + jitter) * (half * 2) - half;
        d.dartStagger[i] = (i % 3) * 0.032 + ctx.rng() * 0.012;
        d.dartHeight[i] = 0.42 + (i % 3) * 0.16 + ctx.rng() * 0.08;
      }

      // Depth-softened 70-degree floor spray & muzzle cone wedge (DEPTH_FADE_GLSL)
      d.coneWedge = ctx.mesh('solid', 'coneWedge', {
        dark: PAL.qEdge.dark,
        mid: PAL.qEdge.mid,
        core: PAL.qEdge.core,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: PAL.qEdge.hdr,
        additive: true,
      });
      if (d.coneWedge) {
        d.coneWedge.setPos(ox, 0.08, oz);
        d.coneWedge.setRot(0, yaw, 0);
      }

      // Crisp #E0FAFF (2.6x) 70-degree muzzle flash fan
      d.muzzleFan = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.qEdge.dark,
        mid: PAL.qEdge.mid,
        hot: PAL.qEdge.core,
        scrollSpeed: 6.5,
        hdrBoost: PAL.qEdge.hdr,
        additive: true,
      });
      if (d.muzzleFan) {
        d.muzzleFan.setPos(ox + dx * 0.25, 0.62, oz + dz * 0.25);
        d.muzzleFan.setRot(0, -ang + PI * 0.68, 0);
      }

      // Single InstancedMesh volley of 12 staggered sky-blue container-instance darts
      d.darts = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: dartCount,
        life: 0.62,
        colorA: PAL.qEdge.mid,
        colorB: PAL.qEdge.core,
        hdr: PAL.qEdge.hdr,
      });

      // Beat 5 vanishing packet wakes dissolving cleanly at cone rim
      d.packetWakes = ctx.burstInstanced('glint', {
        origin: { x: ox + dx * 0.55, y: 0.55, z: oz + dz * 0.55 },
        dir: { x: dx, y: 0.08, z: dz },
        coneSpread: half * 1.9,
        count: k.lite ? 8 : 14,
        delay: 0.04,
        life: 0.54,
        speedMin: 4.5,
        speedMax: 9.2,
        upMin: 0.1,
        upMax: 0.7,
        gravity: 1.5,
        drag: 3.2,
        scaleMin: 0.10,
        scaleMax: 0.22,
        colorA: PAL.qEdge.core,
        colorB: PAL.qEdge.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const surge = easeOutExpo(remap(t, 0, 0.16));
      const fade = 1.0 - beats.aftermath;

      if (d.coneWedge) {
        const reach = 0.22 + 0.78 * surge;
        d.coneWedge.setScale(wedgeScaleX * reach, lerp(0.5, 1.15, surge), len * reach);
        d.coneWedge.setOpacity(clamp01((0.68 * beats.sustain + 0.45 * beats.climax) * fade));
        d.coneWedge.setDissolve(beats.aftermath * 0.95);
        d.coneWedge.setHdr(beats.hdrMul);
        d.coneWedge.setTime(t);
      }

      if (d.muzzleFan) {
        const fU = remap(t, 0, 0.14);
        d.muzzleFan.setVisible(fU < 1.0);
        if (fU < 1.0) {
          const r = lerp(0.32, 1.35, easeOutExpo(fU));
          d.muzzleFan.setScale(r, 0.48, r);
          d.muzzleFan.setOpacity((1.0 - fU) * 0.96);
          d.muzzleFan.setDissolve(smoothstep(0.4, 1.0, fU));
          d.muzzleFan.setHdr(PAL.qEdge.hdr);
          d.muzzleFan.setTime(t);
        }
      }

      // Update 12 staggered container-instance darts strictly capped at exact cone radius `len` (330 px)
      if (d.darts) {
        const dartTravel = 0.24;
        for (let i = 0; i < dartCount; i += 1) {
          const lt = t - d.dartStagger[i];
          if (lt <= 0 || lt >= dartTravel + 0.12) {
            d.darts.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, PAL.qEdge.hexMid, 0);
            continue;
          }
          const uFly = clamp01(lt / dartTravel);
          const uFade = clamp01((lt - dartTravel) / 0.12);
          // Clamp strictly to exact 3.3 m rim (zero overshoot past 330 px)
          const dist = Math.min(len * 0.96, lerp(0.28, len * 0.96, easeOutCubic(uFly)));
          const aDart = d.dartAngles[i];
          const ddx = Math.cos(aDart);
          const ddz = Math.sin(aDart);
          const dyaw = yawFromDir(ddx, ddz);
          const px = ox + ddx * dist;
          const pz = oz + ddz * dist;
          const py = d.dartHeight[i] * (1.0 - 0.35 * uFade);
          const scl = (0.24 + 0.10 * Math.sin(uFly * PI)) * (1.0 - uFade);
          const isLead = (i % 3) === 0;
          d.darts.setInstance(
            i,
            px, py, pz,
            HALF_PI, dyaw, 0,
            scl * 0.88, scl * 2.15, scl * 0.58,
            isLead ? PAL.qEdge.hexCore : PAL.qEdge.hexMid,
            isLead ? PAL.qEdge.hdr : 1.75,
          );
        }
      }
    },
  });
}

// =============================================================================
// 3. Q (CORE STANCE) — Cold Storage (`projectile`, Linear Rail, 900 px / 2000 speed / 60 px width)
//    Palette: #071E38 (Dark) / #2A5BD7 (Mid) / #D6F6FF (Hot Core 2.8x)
// =============================================================================

function spawnColdStorageShatter(k, wx, wy, wz, dirX, dirZ, isDirectHit) {
  if (!k || !k.spawnEffect) return;
  const yaw = yawFromDir(dirX, dirZ);

  if (isDirectHit) {
    k.bloomPulse(0.46, 0.14);
    k.lightWorld(wx, wy + 0.35, wz, PAL.qCore.hexMid, 12, 0.24);
    k.shake(0.06);
    triggerImpactPost(k, wx, wy, wz, IMP_Q_CORE);
  }

  k.spawnEffect({
    dur: isDirectHit ? 0.52 : 0.46,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.09,
    sustainEnd: 0.22,
    hdrPeak: PAL.qCore.hdr,
    onInit(ctx) {
      const d = ctx.data;
      if (isDirectHit) {
        d.ring = ctx.mesh('ribbon', 'muzzleRing', {
          outer: PAL.qCore.dark,
          mid: PAL.qCore.mid,
          hot: PAL.qCore.core,
          scrollSpeed: 4.5,
          hdrBoost: PAL.qCore.hdr,
          additive: true,
        });
        if (d.ring) {
          d.ring.setPos(wx, wy, wz);
          d.ring.setRot(0, yaw, 0);
        }
        d.star = ctx.mesh('sigil', 'plane', {
          style: 2,
          spinDir: 2.2,
          primary: PAL.qCore.mid,
          secondary: PAL.qCore.dark,
          core: PAL.qCore.core,
        });
        if (d.star) {
          d.star.setPos(wx, wy, wz);
          d.star.setRot(-HALF_PI, 0, yaw);
        }
        ctx.burstInstanced('shard', {
          origin: { x: wx, y: wy, z: wz },
          dir: { x: dirX, y: 0.25, z: dirZ },
          coneSpread: 1.85,
          count: k.lite ? 6 : 10,
          life: 0.46,
          speedMin: 2.4,
          speedMax: 6.2,
          upMin: 1.0,
          upMax: 3.1,
          gravity: 9.2,
          drag: 1.8,
          scaleMin: 0.12,
          scaleMax: 0.25,
          colorA: PAL.qCore.core,
          colorB: PAL.qCore.mid,
          hdr: PAL.qCore.hdr,
        });
      }

      // 10 drifting sub-zero ice dust flakes melting to zero alpha
      ctx.burstInstanced('glint', {
        origin: { x: wx, y: wy, z: wz },
        spreadRadius: 0.35,
        count: k.lite ? 6 : 10,
        life: 0.45,
        speedMin: 0.3,
        speedMax: 1.5,
        upMin: 0.2,
        upMax: 0.9,
        gravity: 2.6,
        drag: 2.4,
        scaleMin: 0.09,
        scaleMax: 0.18,
        colorA: PAL.qCore.core,
        colorB: PAL.qCore.mid,
        hdr: 1.8,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const expand = easeOutExpo(remap(t, 0, 0.16));
      const fade = 1.0 - beats.aftermath;
      if (d.ring) {
        const rad = lerp(0.24, 1.15, expand);
        d.ring.setScale(rad, rad, 0.65);
        d.ring.setOpacity(fade * 0.95);
        d.ring.setDissolve(beats.aftermath);
        d.ring.setHdr(beats.hdrMul);
        d.ring.setTime(t);
      }
      if (d.star) {
        const s = lerp(0.35, 1.45, expand);
        d.star.setScale(s, s, 1);
        d.star.setOpacity(fade * 0.9);
        d.star.setTime(t);
      }
    },
  });
}

function castQCoreColdStorage(k, m) {
  if (!k || !k.spawnEffect) return false;

  const sid = m.sid;

  // Handle mid-flight direct hit event for Cold Storage
  if (m.k === 'hit') {
    const vid = m.id;
    const vPos = vid != null && k.ent(vid) ? k.socketPos(vid, 'chest', _v0) : null;
    const hx = vPos ? vPos.x : (fin(m.x) ? m.x * S : 0);
    const hy = vPos ? vPos.y : 0.85;
    const hz = vPos ? vPos.z : (fin(m.y) ? m.y * S : 0);

    let dirX = 1;
    let dirZ = 0;
    if (sid != null) {
      const active = activeColdLance.get(sid);
      if (active) {
        dirX = active.dirX;
        dirZ = active.dirZ;
        if (active.handle && active.handle.isAlive()) active.handle.stop();
        activeColdLance.delete(sid);
      }
    }
    spawnColdStorageShatter(k, hx, hy, hz, dirX, dirZ, true);
    return true;
  }

  const me = k.me(m);
  const oxSim = fin(m.x) ? m.x : me.x;
  const oySim = fin(m.y) ? m.y : me.y;
  let dx = fin(m.dx) ? m.dx : Math.cos(k.ang(m));
  let dz = fin(m.dy) ? m.dy : Math.sin(k.ang(m));
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;

  const rangePx = m.range || 900;
  const speedPx = m.speed || 2000;
  const widthPx = m.width || 60;
  const rangeW = rangePx * S;
  const widthW = widthPx * S;
  const yaw = yawFromDir(dx, dz);
  const sideX = -dz;
  const sideZ = dx;

  const holdSec = 0.06; // 60ms cryo-chamber latch
  const flightSec = Math.max(0.12, rangePx / speedPx); // 900 / 2000 = 0.45 s
  const aftermathSec = 0.47; // 510 -> 980ms frost trail erosion + ice dust
  const totalDur = holdSec + flightSec + aftermathSec;

  // Authoritative razor 900 x 60 px glacial sightline flash
  if (typeof k.line === 'function') {
    k.line(oxSim, oySim, dx, dz, rangePx, widthPx, PAL.qCore.hexMid, 0.16, 0.24);
  }
  if (sid != null) {
    k.recoil(sid, 'q', 0.55);
    k.pulseRim(sid, PAL.qCore.hexMid, 1.3, 0.25);
  }

  // Resolve launch height from weapon_tip socket
  if (sid != null && k.ent(sid)) k.socketPos(sid, 'weapon_tip', _v0);
  else _v0.set(oxSim * S, 0.88, oySim * S);
  const sx = oxSim * S;
  const sy = _v0.y;
  const sz = oySim * S;
  const ex = sx + dx * rangeW;
  const ez = sz + dz * rangeW;

  const ribCount = k.lite ? 6 : 10;

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.03,
    telegraphEnd: holdSec,
    holdStart: 0.015,
    holdEnd: holdSec,
    climaxEnd: holdSec + 0.08,
    sustainEnd: holdSec + flightSec,
    hdrPeak: PAL.qCore.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.launchFired = false;
      d.endFired = false;

      // Beat 2: Crystalline center sightline rail (exact 900 x 60 px)
      d.sightRail = ctx.mesh('beam', 'beam', {
        dark: PAL.qCore.dark,
        mid: PAL.qCore.mid,
        core: PAL.qCore.core,
        scrollSpeed: 3.0,
        hdrBoost: 1.5,
        additive: true,
      });
      if (d.sightRail) {
        d.sightRail.setPos(sx, 0.08, sz);
        d.sightRail.setRot(0, yaw, 0);
      }

      // Beat 1: 6 frost crystals snapping radially inward around weapon_tip
      d.latchCrystals = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 6,
        life: holdSec + 0.06,
        colorA: PAL.qCore.core,
        colorB: PAL.qCore.mid,
        hdr: 2.3,
      });

      // Beat 3: Razor #D6F6FF (2.8x) glacial muzzle recoil ring
      d.muzzleRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.qCore.dark,
        mid: PAL.qCore.mid,
        hot: PAL.qCore.core,
        scrollSpeed: 5.0,
        hdrBoost: PAL.qCore.hdr,
        additive: true,
      });
      if (d.muzzleRing) {
        d.muzzleRing.setPos(sx + dx * 0.25, sy, sz + dz * 0.25);
        d.muzzleRing.setRot(0, yaw, 0);
      }

      // Beat 4: Deep-cerulean cryogenic glacier-archive lance core (#D6F6FF 2.8x)
      d.lanceCore = ctx.mesh('beam', 'beam', {
        dark: PAL.qCore.dark,
        mid: PAL.qCore.mid,
        core: PAL.qCore.core,
        scrollSpeed: 6.4,
        contactWidth: 0.45,
        hdrBoost: PAL.qCore.hdr,
        additive: true,
      });

      // Beat 4: Faceted beveled frost-fin glacier chassis matching exact 60 px corridor width
      d.lanceChassis = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.qCore.dark,
        mid: PAL.qCore.mid,
        core: PAL.qCore.core,
        fresnelPower: 1.9,
        contactWidth: 0.45,
        hdrBoost: 2.2,
        additive: false,
      });

      // Beat 4-5: Refracting frost ribbon wake trailing the glacier lance
      d.frostTrail = ctx.trail({
        outer: PAL.qCore.dark,
        mid: PAL.qCore.mid,
        hot: PAL.qCore.core,
        scrollSpeed: 3.4,
        hdrBoost: 2.0,
        additive: true,
      });

      // Beat 4-5: Crystalline frost ribs fanning out like frozen cold-storage archive racks
      d.frostRibs = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: ribCount,
        life: totalDur,
        colorA: PAL.qCore.core,
        colorB: PAL.qCore.mid,
        hdr: 2.2,
      });

      // Beat 5: 10 drifting sub-zero ice-dust flakes melting along wake
      d.iceDust = ctx.burstInstanced('glint', {
        origin: { x: ex, y: sy, z: ez },
        spreadRadius: 0.45,
        delay: holdSec + flightSec * 0.85,
        count: k.lite ? 6 : 10,
        life: aftermathSec,
        speedMin: 0.25,
        speedMax: 1.2,
        upMin: 0.1,
        upMax: 0.65,
        gravity: 2.0,
        drag: 2.5,
        scaleMin: 0.08,
        scaleMax: 0.16,
        colorA: PAL.qCore.core,
        colorB: PAL.qCore.mid,
        hdr: 1.75,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < holdSec) {
        d.launchFired = false;
        d.endFired = false;
      } else if (!d.launchFired) {
        d.launchFired = true;
        k.bloomPulse(0.46, 0.14);
        k.lightWorld(sx + dx * 0.5, sy + 0.2, sz + dz * 0.5, PAL.qCore.hexMid, 12, 0.24);
        k.shake(0.045);
      }

      const flyU = clamp01((t - holdSec) / flightSec);
      const afterU = clamp01((t - (holdSec + flightSec)) / aftermathSec);
      const headX = lerp(sx, ex, flyU);
      const headZ = lerp(sz, ez, flyU);

      // Beat 1: Radial cryo-chamber crystal latch
      if (d.latchCrystals) {
        const cVis = t <= holdSec + 0.05;
        const cU = clamp01(t / holdSec);
        const cFade = 1.0 - remap(t, holdSec, holdSec + 0.05);
        const rad = lerp(0.52, 0.10, easeOutExpo(cU)) * (1.0 - 0.22 * beats.holdDip);
        for (let i = 0; i < 6; i += 1) {
          if (!cVis || cFade <= 0.01) {
            d.latchCrystals.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, PAL.qCore.hexMid, 0);
            continue;
          }
          const a = (i / 6) * TWO_PI + t * 5.0;
          const sc = 0.17 * cFade;
          d.latchCrystals.setInstance(
            i,
            sx + sideX * Math.cos(a) * rad,
            sy + Math.sin(a) * rad,
            sz + sideZ * Math.cos(a) * rad,
            HALF_PI, yaw, a,
            sc * 0.65, sc * 1.4, sc * 0.55,
            (i & 1) ? PAL.qCore.hexCore : PAL.qCore.hexMid,
            2.3,
          );
        }
      }

      // Beat 2: Razor 900 x 60 px crystalline center rail
      if (d.sightRail) {
        const sOp = t < holdSec + 0.08
          ? (0.45 * (1.0 - 0.55 * beats.holdDip)) * (1.0 - remap(t, holdSec, holdSec + 0.08))
          : 0;
        d.sightRail.setVisible(sOp > 0.01);
        if (sOp > 0.01) {
          d.sightRail.setScale(widthW * 0.85, 0.12, rangeW);
          d.sightRail.setOpacity(sOp);
          d.sightRail.setTime(t);
        }
      }

      // Beat 3: Razor glacial muzzle recoil ring
      if (d.muzzleRing) {
        const mU = remap(t, holdSec, holdSec + 0.18);
        const mVis = t >= holdSec && mU < 1.0;
        d.muzzleRing.setVisible(mVis);
        if (mVis) {
          const rad = lerp(0.24, 0.92, easeOutExpo(mU));
          d.muzzleRing.setScale(rad, rad, 0.72);
          d.muzzleRing.setOpacity((1.0 - mU) * 0.95);
          d.muzzleRing.setDissolve(smoothstep(0.45, 1.0, mU));
          d.muzzleRing.setHdr(PAL.qCore.hdr);
          d.muzzleRing.setTime(t);
        }
      }

      // Beat 4: Elongated cryogenic glacier-archive lance
      const lanceAlive = t >= holdSec && afterU < 0.45;
      const lanceFade = 1.0 - smoothstep(0.0, 0.45, afterU);
      const lanceLen = Math.min(2.4, Math.max(0.65, flyU * rangeW));
      const tailDist = Math.max(0, flyU * rangeW - lanceLen);
      const tailX = sx + dx * tailDist;
      const tailZ = sz + dz * tailDist;

      if (d.lanceCore) {
        d.lanceCore.setVisible(lanceAlive);
        if (lanceAlive) {
          d.lanceCore.setPos(tailX, sy, tailZ);
          d.lanceCore.setRot(0, yaw, 0);
          d.lanceCore.setScale(widthW * 1.15, widthW * 1.15, lanceLen);
          d.lanceCore.setOpacity(lanceFade * 0.98);
          d.lanceCore.setDissolve(smoothstep(0.0, 0.45, afterU));
          d.lanceCore.setHdr(PAL.qCore.hdr * (0.92 + 0.18 * beats.climax));
          d.lanceCore.setTime(t);
        }
      }

      if (d.lanceChassis) {
        d.lanceChassis.setVisible(lanceAlive);
        if (lanceAlive) {
          d.lanceChassis.setPos(tailX, sy - 0.14, tailZ);
          d.lanceChassis.setRot(0, yaw, 0);
          d.lanceChassis.setScale(widthW / 0.32, 0.48, lanceLen * 0.95);
          d.lanceChassis.setOpacity(lanceFade * 0.92);
          d.lanceChassis.setDissolve(smoothstep(0.0, 0.45, afterU));
          d.lanceChassis.setHdr(2.2);
          d.lanceChassis.setTime(t);
        }
      }

      // Beat 4-5: Refracting frost ribbon wake eroding tail-to-head
      if (d.frostTrail) {
        const trVis = t >= holdSec && afterU < 0.96;
        if (!trVis) {
          d.frostTrail.setVisible(false);
        } else {
          const spanU = lerp(0.42, 0.08, afterU);
          populateSegmentTrail(
            d.frostTrail,
            sx, sy, sz,
            ex, sy, ez,
            flyU,
            spanU,
            7,
            widthW * 0.92 * (1.0 - afterU * 0.75),
            ctx.cameraPos,
          );
          d.frostTrail.setOpacity((1.0 - afterU) * 0.92);
          d.frostTrail.setDissolve(afterU * 0.95);
          d.frostTrail.setTime(t);
        }
      }

      // Trailing crystalline frost ribs flanking the lance trajectory
      if (d.frostRibs) {
        for (let i = 0; i < ribCount; i += 1) {
          const ribU = (i + 0.5) / ribCount;
          const appearT = holdSec + ribU * flightSec;
          const lt = t - appearT;
          const ribLife = 0.42;
          if (lt <= 0 || lt >= ribLife) {
            d.frostRibs.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, PAL.qCore.hexMid, 0);
            continue;
          }
          const ru = lt / ribLife;
          const sgn = (i & 1) ? 1 : -1;
          const pop = easeOutExpo(Math.min(1, ru * 4.5)) * (1.0 - smoothstep(0.45, 1.0, ru));
          const lat = sgn * (0.24 + 0.22 * ru);
          const rx = lerp(sx, ex, ribU) + sideX * lat;
          const rz = lerp(sz, ez, ribU) + sideZ * lat;
          const ry = sy - 0.16 * ru;
          const sc = 0.24 * pop;
          d.frostRibs.setInstance(
            i,
            rx, ry, rz,
            0.35 * sgn, yaw + sgn * 0.55, sgn * 0.45,
            sc * 0.6, sc * 1.65, sc * 0.45,
            (i % 3 === 0) ? PAL.qCore.hexCore : PAL.qCore.hexMid,
            (i % 3 === 0) ? 2.4 : 1.7,
          );
        }
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeColdLance.get(sid);
        if (cur && cur.handle === handle) activeColdLance.delete(sid);
      }
    },
  });

  if (sid != null && handle) {
    const prev = activeColdLance.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeColdLance.set(sid, { handle, dirX: dx, dirZ: dz });
  }

  return true;
}

// =============================================================================
// 4. W — Switch Region (`stance`, Curved Refractive Dome/Wall, +10% MS 1000 ms + empowers next AA)
//    Palette: #0E2A3D (Dark) / #BFE6FF (Mid) / #FFFFFF (Hot Core 2.4x)
// =============================================================================

function castWSwitchRegion(k, m) {
  if (!k || !k.spawnEffect) return false;

  const sid = m.sid;
  const nextStance = resolveNextStanceW(k, m);
  const toCore = nextStance === 'core';
  if (sid != null) lastStanceByCaster.set(sid, nextStance);

  const nextHex = toCore ? PAL.w.hexCore : PAL.w.hexEdge;
  const nextCss = toCore ? '#2A5BD7' : '#3FC6FF';
  const prevCss = toCore ? '#3FC6FF' : '#2A5BD7';
  const buffDur = Math.max(0.85, (m.duration || 1000) / 1000);
  const totalDur = buffDur + 0.08;
  const holdEnd = 0.045; // 45 ms DNS route-switch hold

  const me = k.me(m);
  const ox0 = me.x * S;
  const oz0 = me.y * S;

  if (sid != null) {
    k.recoil(sid, 'w', 0.3);
    // Replace any overlapping region globe cleanly (e.g. if both stance + buff arrive on same cast)
    const prev = activeRegionGlobe.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeRegionGlobe.delete(sid);
  }

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.025,
    telegraphEnd: holdEnd,
    holdStart: 0.01,
    holdEnd,
    climaxEnd: holdEnd + 0.095,
    sustainEnd: buffDur * 0.86,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.px = ox0;
      d.pz = oz0;
      d.dirX = 0;
      d.dirZ = 1;
      d.climaxFired = false;
      d.prevT = -1;

      // Beat 2: Clean 1.2 m equator astrolabe/coordinate ring beneath feet (#BFE6FF)
      d.equator = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: toCore ? -1.8 : 1.8,
        primary: PAL.w.mid,
        secondary: nextCss,
        core: PAL.w.core,
      });

      // Beat 3-4: Translucent curved meridian-globe cupola with DEPTH_FADE_GLSL floor contact seam
      d.cupola = ctx.mesh('dome', 'energyDome', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.2,
        contactWidth: 0.65,
        hdrBoost: PAL.w.hdr,
        additive: false,
      });

      // Beat 3-4: Rotating longitude & latitude meridian wireframe rings snapping 90 deg on DNS swap
      d.meridianLon = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.w.dark,
        mid: nextCss,
        hot: PAL.w.core,
        scrollSpeed: 4.0,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });
      d.meridianLat = k.lite ? null : ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.w.dark,
        mid: prevCss,
        hot: PAL.w.core,
        scrollSpeed: 3.4,
        hdrBoost: 1.9,
        additive: true,
      });

      // Beat 4-5: Twin sleek +10% MS heel ribbons streaming across 1000ms
      d.heelL = ctx.trail({
        outer: PAL.w.dark,
        mid: nextCss,
        hot: PAL.w.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.6,
        additive: true,
      });
      d.heelR = k.lite ? null : ctx.trail({
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.6,
        additive: true,
      });

      // Beat 5: Pale-cyan coordinate ticks eroding longitudinally off meridian globe
      d.coordTicks = ctx.burstInstanced('glint', {
        origin: { x: ox0, y: 0.95, z: oz0 },
        spreadRadius: 0.95,
        delay: 0.34,
        count: k.lite ? 6 : 12,
        life: 0.56,
        speedMin: 0.35,
        speedMax: 1.2,
        upMin: 0.4,
        upMax: 1.4,
        gravity: -0.4,
        scaleMin: 0.08,
        scaleMax: 0.16,
        colorA: PAL.w.core,
        colorB: nextCss,
        hdr: 2.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (sid != null && k.ent(sid)) {
        const b = k.socketBasis(sid, 'feet', _v0, _v1);
        d.px = b.pos.x;
        d.pz = b.pos.z;
        const fl = Math.hypot(b.dir.x, b.dir.z);
        if (fl > 1e-4) {
          d.dirX = b.dir.x / fl;
          d.dirZ = b.dir.z / fl;
        }
        k.socketPos(sid, 'chest', _v2);
      } else {
        _v2.set(d.px, 0.95, d.pz);
      }

      if (t < holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.40, 0.12);
        k.pulseRim(sid, nextHex, 1.35, 0.35);
        k.lightWorld(d.px, 1.0, d.pz, nextHex, 9, 0.22);
        spawnEmpoweredWeaponRing(k, sid, toCore);
      }

      const cx = _v2.x;
      const cy = _v2.y;
      const cz = _v2.z;
      const cupolaU = remap(t, holdEnd, 0.52);
      const cupolaFade = t < holdEnd
        ? smoothstep(0.0, holdEnd, t) * 0.45
        : (1.0 - smoothstep(0.48, 1.0, cupolaU));
      const snap90 = easeOutBack(clamp01(remap(t, holdEnd, holdEnd + 0.14))) * HALF_PI;

      // Beat 2: Clean 1.2 m equator ring beneath feet
      if (d.equator) {
        const eqFade = 1.0 - smoothstep(0.28, 0.62, t);
        d.equator.setVisible(eqFade > 0.01);
        if (eqFade > 0.01) {
          const r = 1.2 * (0.85 + 0.22 * beats.climax - 0.18 * beats.holdDip);
          d.equator.setPos(d.px, 0.06, d.pz);
          d.equator.setRot(-HALF_PI, 0, snap90 + t * 1.4);
          d.equator.setScale(r * 2.0, r * 2.0, 1);
          d.equator.setOpacity(eqFade * (0.65 + 0.35 * beats.climax));
          d.equator.setTime(t);
        }
      }

      // Beat 3-4: Translucent meridian-globe hologram dome (DEPTH_FADE_GLSL contact seam)
      if (d.cupola) {
        const vis = cupolaFade > 0.01;
        d.cupola.setVisible(vis);
        if (vis) {
          const rad = lerp(0.88, 1.28, easeOutExpo(clamp01(cupolaU))) * (1.0 - 0.14 * beats.holdDip);
          d.cupola.setPos(d.px, 0.03, d.pz);
          d.cupola.setRot(0, snap90 + t * (toCore ? -2.4 : 2.4), 0);
          d.cupola.setScale(rad, rad * 1.05, rad);
          d.cupola.setOpacity(cupolaFade * 0.92);
          d.cupola.setDissolve(smoothstep(0.45, 1.0, cupolaU));
          d.cupola.setHdr(lerp(1.4, PAL.w.hdr, beats.climax));
          d.cupola.setTime(t);
        }
      }

      // Meridian longitude / latitude rings rotating 90 deg between Edge & Core coordinates
      if (d.meridianLon) {
        const vis = cupolaFade > 0.01;
        d.meridianLon.setVisible(vis);
        if (vis) {
          const r = 1.06 + 0.18 * beats.climax;
          d.meridianLon.setPos(cx, cy, cz);
          d.meridianLon.setRot(HALF_PI + snap90 * 0.5, t * 3.8 + snap90, 0.35);
          d.meridianLon.setScale(r, 0.42, r);
          d.meridianLon.setOpacity(cupolaFade * (0.75 + 0.25 * beats.climax));
          d.meridianLon.setDissolve(smoothstep(0.42, 1.0, cupolaU));
          d.meridianLon.setHdr(beats.hdrMul);
          d.meridianLon.setTime(t);
        }
      }
      if (d.meridianLat) {
        const vis = cupolaFade > 0.01;
        d.meridianLat.setVisible(vis);
        if (vis) {
          const r = 1.12;
          d.meridianLat.setPos(cx, cy, cz);
          d.meridianLat.setRot(0.28, -t * 4.2 - snap90, -0.35);
          d.meridianLat.setScale(r, 0.36, r);
          d.meridianLat.setOpacity(cupolaFade * 0.8);
          d.meridianLat.setDissolve(smoothstep(0.38, 1.0, cupolaU));
          d.meridianLat.setHdr(lerp(1.4, 2.2, beats.climax));
          d.meridianLat.setTime(t);
        }
      }

      // Twin sleek +10% MS heel ribbons for full 1000ms buff
      const msFade = smoothstep(holdEnd, holdEnd + 0.08, t) * (1.0 - smoothstep(buffDur * 0.78, buffDur, t));
      const sideX = -d.dirZ;
      const sideZ = d.dirX;
      const rebuild = dt <= 0 || t < d.prevT;
      if (d.heelL) {
        if (msFade <= 0.01) {
          d.heelL.setVisible(false);
        } else {
          syncFollowTrail(
            d.heelL,
            d.px + sideX * 0.20 - d.dirX * 0.12,
            0.14 + Math.sin(t * 9.0) * 0.03,
            d.pz + sideZ * 0.20 - d.dirZ * 0.12,
            d.dirX, d.dirZ, 0.62, 0.12, ctx.cameraPos, dt, rebuild,
          );
          d.heelL.setOpacity(msFade * 0.78);
          d.heelL.setDissolve(smoothstep(buffDur * 0.78, buffDur, t));
          d.heelL.setTime(t);
        }
      }
      if (d.heelR) {
        if (msFade <= 0.01) {
          d.heelR.setVisible(false);
        } else {
          syncFollowTrail(
            d.heelR,
            d.px - sideX * 0.20 - d.dirX * 0.12,
            0.14 - Math.sin(t * 9.0) * 0.03,
            d.pz - sideZ * 0.20 - d.dirZ * 0.12,
            d.dirX, d.dirZ, 0.62, 0.12, ctx.cameraPos, dt, rebuild,
          );
          d.heelR.setOpacity(msFade * 0.78);
          d.heelR.setDissolve(smoothstep(buffDur * 0.78, buffDur, t));
          d.heelR.setTime(t);
        }
      }
      d.prevT = t;
    },
    onDispose() {
      if (sid != null) {
        const cur = activeRegionGlobe.get(sid);
        if (cur && cur.handle === handle) activeRegionGlobe.delete(sid);
      }
    },
  });

  if (sid != null && handle) activeRegionGlobe.set(sid, { handle });
  return true;
}

// =============================================================================
// 5. E — Spot Instance (`dash`, Flocking Swarm, 320 px + 20 cloud-node cubes + 1500 ms MS)
//    Palette: #0E2B3D (Dark) / #BFE6FF (Mid) / #FFFFFF (Hot Core 2.5x)
// =============================================================================

function castESpotInstance(k, m) {
  if (!k || !k.spawnEffect) return false;

  const me = k.me(m);
  const x0 = (fin(m.x0) ? m.x0 : me.x) * S;
  const z0 = (fin(m.y0) ? m.y0 : me.y) * S;
  const fallbackAng = k.ang(m);
  const x1 = (fin(m.x1) ? m.x1 : (me.x + Math.cos(fallbackAng) * 320)) * S;
  const z1 = (fin(m.y1) ? m.y1 : (me.y + Math.sin(fallbackAng) * 320)) * S;

  const dx0 = x1 - x0;
  const dz0 = z1 - z0;
  const dist = Math.max(0.25, Math.hypot(dx0, dz0));
  const dirX = dx0 / dist;
  const dirZ = dz0 / dist;
  const sideX = -dirZ;
  const sideZ = dirX;
  const yaw = yawFromDir(dirX, dirZ);

  const sid = m.sid;
  const holdEnd = 0.04; // 40 ms thruster-pop compression
  const hopDur = 0.20;
  const msDur = Math.max(1.2, (m.duration || 1500) / 1000);
  const totalDur = msDur + 0.06; // 1560 ms clean taper
  const cubeCount = k.lite ? 12 : 20;

  if (sid != null) {
    k.recoil(sid, 'e', 0.45);
    k.pulseRim(sid, PAL.e.hexMid, 1.2, 0.24);
  }

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.02,
    telegraphEnd: holdEnd,
    holdStart: 0.008,
    holdEnd,
    climaxEnd: holdEnd + 0.09,
    sustainEnd: msDur * 0.88,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.px = x1;
      d.pz = z1;
      d.fDirX = dirX;
      d.fDirZ = dirZ;
      d.launchFired = false;
      d.landFired = false;
      d.prevT = -1;

      // Deterministic per-voxel scatter & evaporation parameters for 20 Spot Instance cubes
      d.cFrac = new Float32Array(cubeCount);
      d.cLat = new Float32Array(cubeCount);
      d.cAlt = new Float32Array(cubeCount);
      d.cSpin = new Float32Array(cubeCount);
      d.cSize = new Float32Array(cubeCount);
      d.cLift = new Float32Array(cubeCount);
      for (let i = 0; i < cubeCount; i += 1) {
        d.cFrac[i] = clamp01((i + 0.4) / cubeCount + (ctx.rng() - 0.5) * 0.06);
        d.cLat[i] = (ctx.rng() - 0.5) * 0.92;
        d.cAlt[i] = 0.16 + ctx.rng() * 0.62;
        d.cSpin[i] = (ctx.rng() - 0.5) * 10.0;
        d.cSize[i] = 0.10 + ctx.rng() * 0.13;
        d.cLift[i] = 0.75 + ctx.rng() * 1.15;
      }

      // Beat 1-3: Sky-white air-intake & thruster pop ring at origin (x0, z0)
      d.intakeRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 5.4,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });
      if (d.intakeRing) {
        d.intakeRing.setPos(x0, 0.24, z0);
        d.intakeRing.setRot(0, yaw, 0);
      }

      // Beat 2-3: Crisp 320 px hop trajectory jet rail
      d.jetRail = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 7.2,
        contactWidth: 0.45,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });
      if (d.jetRail) {
        d.jetRail.setPos(x0, 0.36, z0);
        d.jetRail.setRot(0, yaw, 0);
      }

      // Beat 3: Crisp landing vent pulse at (x1, z1)
      d.landVent = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.0,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });
      if (d.landVent) {
        d.landVent.setPos(x1, 0.06, z1);
        d.landVent.setRot(-HALF_PI, 0, yaw);
      }

      // Beat 4-5: Single InstancedMesh flocking swarm of 20 transient cloud-node cubes
      d.cubes = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: cubeCount,
        life: totalDur,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: PAL.e.hdr,
      });

      // Beat 4-5: Twin sleek cyan +20% MS speed ribbons trailing feet for exact 1500 ms
      d.ribbonL = ctx.trail({
        outer: PAL.e.dark,
        mid: '#3FC6FF',
        hot: PAL.e.core,
        scrollSpeed: 4.4,
        hdrBoost: 1.85,
        additive: true,
      });
      d.ribbonR = k.lite ? null : ctx.trail({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 4.4,
        hdrBoost: 1.85,
        additive: true,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      if (t < holdEnd) {
        d.launchFired = false;
        d.landFired = false;
      } else if (!d.launchFired) {
        d.launchFired = true;
        k.bloomPulse(0.42, 0.12);
        k.lightWorld(x0, 0.58, z0, PAL.e.hexMid, 10, 0.22);
        k.shake(0.04);
      }
      if (t >= holdEnd + hopDur && !d.landFired) {
        d.landFired = true;
        k.lightWorld(x1, 0.50, z1, PAL.e.hexMid, 7, 0.16);
      }

      // Beat 1-3: Thruster intake pinch -> pop burst at origin
      if (d.intakeRing) {
        const iU = remap(t, holdEnd, holdEnd + 0.20);
        const vis = t <= holdEnd + 0.22;
        d.intakeRing.setVisible(vis);
        if (vis) {
          const rad = t < holdEnd
            ? lerp(0.55, 0.20, easeOutQuad(t / holdEnd))
            : lerp(0.24, 1.05, easeOutExpo(iU));
          d.intakeRing.setScale(rad, rad, 0.65);
          d.intakeRing.setOpacity(t < holdEnd ? 0.85 : (1.0 - iU) * 0.96);
          d.intakeRing.setDissolve(t < holdEnd ? 0 : smoothstep(0.45, 1.0, iU));
          d.intakeRing.setHdr(t < holdEnd ? 1.4 : PAL.e.hdr);
          d.intakeRing.setTime(t);
        }
      }

      // Beat 2-3: 320 px hop trajectory jet rail
      if (d.jetRail) {
        const jFade = 1.0 - smoothstep(holdEnd + 0.14, holdEnd + 0.42, t);
        d.jetRail.setVisible(jFade > 0.01);
        if (jFade > 0.01) {
          const prog = t < holdEnd ? 0.85 : easeOutExpo(remap(t, holdEnd, holdEnd + hopDur));
          const thick = t < holdEnd ? 0.24 * (1.0 - 0.35 * beats.holdDip) : 0.62 * jFade;
          d.jetRail.setScale(thick, thick, dist);
          d.jetRail.setProgress(prog);
          d.jetRail.setOpacity(t < holdEnd ? 0.34 : jFade * 0.86);
          d.jetRail.setDissolve(smoothstep(holdEnd + 0.18, holdEnd + 0.42, t));
          d.jetRail.setHdr(t < holdEnd ? 1.2 : PAL.e.hdr);
          d.jetRail.setTime(t);
        }
      }

      // Beat 3: Crisp landing vent pulse at (x1, z1)
      if (d.landVent) {
        const lU = remap(t, holdEnd + hopDur * 0.8, holdEnd + hopDur + 0.28);
        const lVis = lU > 0 && lU < 1.0;
        d.landVent.setVisible(lVis);
        if (lVis) {
          const rs = lerp(0.32, 1.38, easeOutExpo(lU));
          d.landVent.setScale(rs, rs, 1);
          d.landVent.setOpacity((1.0 - lU) * 0.92);
          d.landVent.setTime(t);
        }
      }

      // Beat 4-5: 20 transient cloud-node cubes shedding along hop arc & evaporating upward cleanly
      if (d.cubes) {
        for (let i = 0; i < cubeCount; i += 1) {
          const frac = d.cFrac[i];
          const spawnT = holdEnd + frac * hopDur;
          const cubeLife = 0.68;
          const lt = t - spawnT;
          if (lt <= 0 || lt >= cubeLife) {
            d.cubes.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexMid, 0);
            continue;
          }
          const cu = lt / cubeLife;
          const pop = easeOutBack(Math.min(1, cu * 5.0));
          const evap = smoothstep(0.42, 1.0, cu);
          const scl = d.cSize[i] * pop * (1.0 - evap);
          if (scl <= 0.004) {
            d.cubes.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexMid, 0);
            continue;
          }
          const swirl = Math.sin(cu * 7.5 + i * 1.3) * 0.16 * cu;
          const lat = d.cLat[i] * (0.45 + 0.55 * cu) + swirl;
          const bx = lerp(x0, x1, frac) + sideX * lat;
          const bz = lerp(z0, z1, frac) + sideZ * lat;
          const by = d.cAlt[i] + Math.sin(frac * PI) * 0.32 + easeInQuad(cu) * d.cLift[i];
          const colHex = (i % 4 === 0) ? 0xffffff : ((i % 4 === 1) ? PAL.e.hexDark : PAL.e.hexMid);
          const hdr = (i % 4 === 0) ? PAL.e.hdr : ((i % 4 === 1) ? 0.95 : 1.75);
          d.cubes.setInstance(
            i,
            bx, by, bz,
            d.cSpin[i] * lt, yaw + d.cSpin[i] * lt * 0.7, d.cSpin[i] * lt * 0.5,
            scl, scl, scl,
            colHex,
            hdr * (1.0 - 0.35 * evap),
          );
        }
      }

      // Beat 4-5: Twin sleek cyan +20% MS speed ribbons trailing Cloudy's feet for exact 1500 ms
      const msFade = smoothstep(holdEnd, holdEnd + 0.08, t) * (1.0 - smoothstep(msDur - 0.22, msDur, t));
      const hopU = clamp01((t - holdEnd) / hopDur);
      if (t >= holdEnd + hopDur && sid != null && k.ent(sid)) {
        const b = k.socketBasis(sid, 'feet', _v0, _v1);
        d.px = b.pos.x;
        d.pz = b.pos.z;
        const fl = Math.hypot(b.dir.x, b.dir.z);
        if (fl > 1e-4) {
          d.fDirX = b.dir.x / fl;
          d.fDirZ = b.dir.z / fl;
        }
      } else {
        d.px = lerp(x0, x1, hopU);
        d.pz = lerp(z0, z1, hopU);
        d.fDirX = dirX;
        d.fDirZ = dirZ;
      }

      const fSideX = -d.fDirZ;
      const fSideZ = d.fDirX;
      const rebuild = dt <= 0 || t < d.prevT;
      if (d.ribbonL) {
        if (msFade <= 0.01) {
          d.ribbonL.setVisible(false);
        } else {
          syncFollowTrail(
            d.ribbonL,
            d.px + fSideX * 0.22 - d.fDirX * 0.10,
            0.16 + Math.sin(t * 11.0) * 0.04,
            d.pz + fSideZ * 0.22 - d.fDirZ * 0.10,
            d.fDirX, d.fDirZ, 0.78, 0.15, ctx.cameraPos, dt, rebuild,
          );
          d.ribbonL.setOpacity(msFade * 0.85);
          d.ribbonL.setDissolve(smoothstep(msDur - 0.22, msDur, t));
          d.ribbonL.setTime(t);
        }
      }
      if (d.ribbonR) {
        if (msFade <= 0.01) {
          d.ribbonR.setVisible(false);
        } else {
          syncFollowTrail(
            d.ribbonR,
            d.px - fSideX * 0.22 - d.fDirX * 0.10,
            0.16 - Math.sin(t * 11.0) * 0.04,
            d.pz - fSideZ * 0.22 - d.fDirZ * 0.10,
            d.fDirX, d.fDirZ, 0.78, 0.15, ctx.cameraPos, dt, rebuild,
          );
          d.ribbonR.setOpacity(msFade * 0.85);
          d.ribbonR.setDissolve(smoothstep(msDur - 0.22, msDur, t));
          d.ribbonR.setTime(t);
        }
      }

      d.prevT = t;
    },
  });

  return true;
}

// =============================================================================
// 6. R (EDGE STANCE) — Load Spike (`self`, Stepped Fractal Arcs, 5000 ms, +35% AS / +15% MS)
//    Palette: #0A243B (Dark) / #3FC6FF (Mid) / #FFFFFF (Hot Core 2.9x)
// =============================================================================

function castREdgeLoadSpike(k, m) {
  if (!k || !k.spawnEffect) return false;

  const sid = m.sid;
  const me = k.me(m);
  const ox0 = me.x * S;
  const oz0 = me.y * S;
  const buffDur = Math.max(1.5, (m.duration || 5000) / 1000);
  const holdEnd = 0.075; // 75 ms spike-threshold alarm hush
  const afterDur = 0.52;
  const totalDur = buffDur + afterDur; // 5520 ms total
  const arcCount = k.lite ? 2 : 4;

  if (sid != null) {
    k.recoil(sid, 'r', 0.65);
    k.pulseRim(sid, PAL.rEdge.hexMid, 1.5, 0.45);
    const prev = activeLoadSpike.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeLoadSpike.delete(sid);
  }

  const stateRec = { handle: null, pulse: 0 };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.04,
    telegraphEnd: holdEnd,
    holdStart: 0.02,
    holdEnd,
    climaxEnd: holdEnd + 0.14,
    sustainEnd: buffDur,
    hdrPeak: PAL.rEdge.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.px = ox0;
      d.pz = oz0;
      d.dirX = 0;
      d.dirZ = 1;
      d.climaxFired = false;
      d.prevT = -1;

      // Beat 2-4: Crisp 1.5 m Grafana dashboard grid waveform footprint around feet
      d.gridFloor = ctx.mesh('sigil', 'plane', {
        style: 3,
        spinDir: 1.4,
        primary: PAL.rEdge.mid,
        secondary: PAL.rEdge.dark,
        core: PAL.rEdge.core,
      });

      // Beat 3-4: Orbiting CPU metric baseline ring wrapping chest
      d.metricRing = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.rEdge.dark,
        mid: PAL.rEdge.mid,
        hot: PAL.rEdge.core,
        scrollSpeed: 5.2,
        hdrBoost: PAL.rEdge.hdr,
        additive: true,
      });

      // Beat 1-4: 4 towering 24fps jagged CPU-utilization Grafana waveform arcs
      d.arcs = [];
      for (let i = 0; i < arcCount; i += 1) {
        const strip = ctx.lightning({
          outer: PAL.rEdge.dark,
          mid: PAL.rEdge.mid,
          hot: PAL.rEdge.core,
          scrollSpeed: 6.2,
          hdrBoost: PAL.rEdge.hdr,
          additive: true,
        });
        if (strip) d.arcs.push(strip);
      }

      // Beat 1-3: 4 vertical threshold guide bars snapping up around feet
      d.guideBars = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: totalDur,
        colorA: PAL.rEdge.mid,
        colorB: PAL.rEdge.core,
        hdr: 2.2,
      });

      // Beat 4: Dual overclock ribbons streaming from weapon_tip and feet
      d.tipTrail = ctx.trail({
        outer: PAL.rEdge.dark,
        mid: PAL.rEdge.mid,
        hot: PAL.rEdge.core,
        scrollSpeed: 4.8,
        hdrBoost: 1.9,
        additive: true,
      });
      d.footTrail = k.lite ? null : ctx.trail({
        outer: PAL.rEdge.dark,
        mid: PAL.rEdge.mid,
        hot: PAL.rEdge.core,
        scrollSpeed: 4.8,
        hdrBoost: 1.65,
        additive: true,
      });

      // Beat 5: 12 cooling blue spark motes rising at 5000ms termination
      d.coolSparks = ctx.burstInstanced('glint', {
        origin: { x: ox0, y: 1.1, z: oz0 },
        spreadRadius: 0.78,
        delay: buffDur,
        count: k.lite ? 8 : 12,
        life: afterDur,
        speedMin: 0.5,
        speedMax: 1.8,
        upMin: 1.2,
        upMax: 2.8,
        gravity: -0.6,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.rEdge.core,
        colorB: PAL.rEdge.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      let dead = false;
      if (sid != null) {
        const ent = k.ent(sid);
        if (ent && ent.dead) {
          dead = true;
        } else if (ent) {
          const b = k.socketBasis(sid, 'feet', _v0, _v1);
          d.px = b.pos.x;
          d.pz = b.pos.z;
          const fl = Math.hypot(b.dir.x, b.dir.z);
          if (fl > 1e-4) {
            d.dirX = b.dir.x / fl;
            d.dirZ = b.dir.z / fl;
          }
          k.socketPos(sid, 'weapon_tip', _v2);
        } else {
          _v2.set(d.px + d.dirX * 0.45, 0.92, d.pz + d.dirZ * 0.45);
        }
      } else {
        _v2.set(d.px + d.dirX * 0.45, 0.92, d.pz + d.dirZ * 0.45);
      }

      if (dead) {
        if (d.gridFloor) d.gridFloor.setVisible(false);
        if (d.metricRing) d.metricRing.setVisible(false);
        for (let i = 0; i < d.arcs.length; i += 1) d.arcs[i].setVisible(false);
        if (d.tipTrail) d.tipTrail.setVisible(false);
        if (d.footTrail) d.footTrail.setVisible(false);
        return;
      }

      // Decay AA-triggered Grafana pulse cleanly (zero alloc)
      if (dt > 0 && stateRec.pulse > 0) {
        stateRec.pulse = Math.max(0, stateRec.pulse - dt * 4.5);
      }
      const aaBoost = stateRec.pulse;

      if (t < holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.52, 0.22);
        k.lightWorld(d.px, 1.35, d.pz, PAL.rEdge.hexMid, 15, 0.35);
        k.shake(0.10);
        triggerImpactPost(k, d.px, 0.9, d.pz, IMP_R_EDGE);
      }

      // Sync cooling sparks origin to Cloudy's live position when nearing 5000 ms end
      if (d.coolSparks && t >= buffDur - 0.15) {
        d.coolSparks.setOrigin(d.px, 1.05, d.pz);
      }

      const fade = 1.0 - beats.aftermath;
      const inBuff = t >= holdEnd;
      const step24 = Math.floor(t * 24);
      const qTime = step24 / 24;

      // Beat 2-4: Crisp 1.5 m dashboard grid footprint around feet
      if (d.gridFloor) {
        const gOp = (inBuff ? 0.78 : (0.55 * (1.0 - 0.5 * beats.holdDip))) * fade;
        d.gridFloor.setVisible(gOp > 0.01);
        if (gOp > 0.01) {
          const rad = 1.5 * (0.92 + 0.18 * beats.climax + 0.08 * aaBoost);
          d.gridFloor.setPos(d.px, 0.05, d.pz);
          d.gridFloor.setRot(-HALF_PI, 0, qTime * 1.1);
          d.gridFloor.setScale(rad * 2.0, rad * 2.0, 1);
          d.gridFloor.setOpacity(gOp);
          d.gridFloor.setTime(t);
        }
      }

      // Beat 3-4: Orbiting CPU baseline ribbon wrapping chest
      if (d.metricRing) {
        const rOp = inBuff ? fade * (0.72 + 0.28 * beats.climax + 0.18 * aaBoost) : 0;
        d.metricRing.setVisible(rOp > 0.01);
        if (rOp > 0.01) {
          const r = 0.88 + 0.22 * beats.climax + 0.10 * aaBoost;
          d.metricRing.setPos(d.px, 0.92 + Math.sin(qTime * 9.0) * 0.12, d.pz);
          d.metricRing.setRot(0.24, t * 4.4, -0.18);
          d.metricRing.setScale(r, 0.45 + 0.15 * aaBoost, r);
          d.metricRing.setOpacity(clamp01(rOp));
          d.metricRing.setDissolve(beats.aftermath);
          d.metricRing.setHdr(lerp(1.75, PAL.rEdge.hdr, clamp01(beats.climax + aaBoost * 0.6)));
          d.metricRing.setTime(t);
        }
      }

      // Beat 1-5: 4 vertical threshold guide bars snapping up & oscillating like Grafana metric columns
      if (d.guideBars) {
        const barEnv = inBuff ? fade : smoothstep(0.0, holdEnd, t);
        for (let i = 0; i < 4; i += 1) {
          const ang = (i / 4) * TWO_PI + qTime * 1.6;
          const r = inBuff ? 0.96 : lerp(1.15, 0.78, beats.holdDip);
          const wave = 0.55 + 0.45 * Math.abs(Math.sin(qTime * 11.0 + i * 1.7));
          const h = (inBuff ? (0.45 + 0.95 * wave + 0.45 * aaBoost) : 0.65) * barEnv;
          if (h <= 0.02) {
            d.guideBars.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, PAL.rEdge.hexMid, 0);
          } else {
            d.guideBars.setInstance(
              i,
              d.px + Math.cos(ang) * r,
              0.05 + h * 0.5,
              d.pz + Math.sin(ang) * r,
              0, -ang, 0,
              0.075, h, 0.075,
              wave > 0.85 ? PAL.rEdge.hexCore : PAL.rEdge.hexMid,
              wave > 0.85 ? PAL.rEdge.hdr : 1.65,
            );
          }
        }
      }

      // Beat 3-5: Towering 24fps jagged CPU-utilization Grafana waveform arcs shooting 2.6 m upward
      for (let i = 0; i < d.arcs.length; i += 1) {
        const arc = d.arcs[i];
        if (!inBuff || fade <= 0.01) {
          arc.setVisible(false);
          continue;
        }
        const orbitAng = (i / d.arcs.length) * TWO_PI + t * 2.8;
        const rBase = 0.72 + 0.14 * Math.sin(qTime * 8.0 + i * 2.1);
        const spikeH = (1.65 + 0.95 * Math.abs(Math.sin(qTime * 13.0 + i * 1.9)) + 0.55 * beats.climax + 0.50 * aaBoost) * fade;
        const ax = d.px + Math.cos(orbitAng) * rBase;
        const az = d.pz + Math.sin(orbitAng) * rBase;
        const topAng = orbitAng + 0.42;
        _v0.set(ax, 0.16, az);
        _v3.set(
          d.px + Math.cos(topAng) * (rBase * 0.72),
          0.16 + Math.min(2.85, spikeH),
          d.pz + Math.sin(topAng) * (rBase * 0.72),
        );
        _lOpts.seed = step24 * 17 + i * 97 + 13;
        _lOpts.jitter = 0.28 + 0.14 * aaBoost + 0.12 * beats.climax;
        _lOpts.widthStart = 0.15 + 0.05 * beats.climax;
        _lOpts.widthEnd = 0.04;
        _lOpts.archY = 0.14;
        arc.update(_v0, _v3, _lOpts);
        arc.setOpacity(fade * (0.88 + 0.12 * beats.climax));
        arc.setDissolve(beats.aftermath * 0.9);
        arc.setHdr(lerp(1.9, PAL.rEdge.hdr, clamp01(beats.climax + aaBoost * 0.5)));
        arc.setTime(t);
      }

      // Beat 4: Dual overclock ribbons streaming from weapon_tip & feet
      const rebuild = dt <= 0 || t < d.prevT;
      if (d.tipTrail) {
        if (!inBuff || fade <= 0.01) {
          d.tipTrail.setVisible(false);
        } else {
          syncFollowTrail(
            d.tipTrail,
            _v2.x, _v2.y, _v2.z,
            d.dirX, d.dirZ, 0.65, 0.13 + 0.05 * aaBoost, ctx.cameraPos, dt, rebuild,
          );
          d.tipTrail.setOpacity(fade * 0.85);
          d.tipTrail.setDissolve(beats.aftermath);
          d.tipTrail.setTime(t);
        }
      }
      if (d.footTrail) {
        if (!inBuff || fade <= 0.01) {
          d.footTrail.setVisible(false);
        } else {
          syncFollowTrail(
            d.footTrail,
            d.px - d.dirX * 0.15, 0.14, d.pz - d.dirZ * 0.15,
            d.dirX, d.dirZ, 0.85, 0.18, ctx.cameraPos, dt, rebuild,
          );
          d.footTrail.setOpacity(fade * 0.72);
          d.footTrail.setDissolve(beats.aftermath);
          d.footTrail.setTime(t);
        }
      }

      d.prevT = t;
    },
    onDispose() {
      if (sid != null) {
        const cur = activeLoadSpike.get(sid);
        if (cur && cur.handle === handle) activeLoadSpike.delete(sid);
      }
    },
  });

  stateRec.handle = handle;
  if (sid != null && handle) activeLoadSpike.set(sid, stateRec);
  return true;
}

// =============================================================================
// 7. R (CORE STANCE) — Orbital Strike (`line`, Linear Rail, 1000 x 140 px / 650 ms / 1200 ms disarm)
//    Palette: #051633 (Dark) / #2A5BD7 (Mid) / #FFFFFF (Hot Core 3.2x)
// =============================================================================

/**
 * Renders crackling frozen weapon-lock disarm shackles around a disarmed enemy's hand_r / weapon_tip.
 */
function spawnDisarmShackles(k, victimId, ms) {
  if (!k || !k.spawnEffect || victimId == null) return;
  const prev = activeDisarmCuffs.get(victimId);
  if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
  activeDisarmCuffs.delete(victimId);

  const dur = Math.max(0.5, (ms || 1200) / 1000);
  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: dur * 0.84,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.cuff = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        core: PAL.rCore.core,
        fresnelPower: 1.8,
        hdrBoost: 2.4,
        additive: false,
      });
      d.arc = ctx.lightning({
        outer: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        hot: PAL.rCore.core,
        scrollSpeed: 5.5,
        hdrBoost: 2.4,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const ent = k.ent(victimId);
      if (!ent || ent.dead) {
        if (d.cuff) d.cuff.setVisible(false);
        if (d.arc) d.arc.setVisible(false);
        return;
      }
      k.socketPos(victimId, 'weapon_tip', _v0);
      k.socketPos(victimId, 'hand_r', _v1);
      const fade = 1.0 - beats.aftermath;
      if (d.cuff) {
        const s = 0.36 * (0.9 + 0.2 * beats.climax);
        d.cuff
          .setVisible(fade > 0.01)
          .setPos(_v0.x, _v0.y - s * 0.5, _v0.z)
          .setRot(t * 2.2, t * 4.5, 0.35)
          .setScale(s, s, s)
          .setOpacity(fade * 0.94)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.7, 2.6, beats.climax))
          .setTime(t);
      }
      if (d.arc) {
        if (fade <= 0.01) {
          d.arc.setVisible(false);
        } else {
          _lOpts.seed = Math.floor(t * 24) * 31 + 7;
          _lOpts.jitter = 0.12;
          _lOpts.widthStart = 0.075;
          _lOpts.widthEnd = 0.035;
          _lOpts.archY = 0.08;
          d.arc.update(_v1, _v0, _lOpts);
          d.arc.setOpacity(fade * 0.9);
          d.arc.setTime(t);
        }
      }
    },
    onDispose() {
      const cur = activeDisarmCuffs.get(victimId);
      if (cur && cur.handle === handle) activeDisarmCuffs.delete(victimId);
    },
  });

  if (handle) activeDisarmCuffs.set(victimId, { handle });
}

function castRCoreOrbital(k, m) {
  if (!k || !k.spawnEffect) return false;

  const me = k.me(m);
  const ox = (fin(m.x) ? m.x : me.x) * S;
  const oz = (fin(m.y) ? m.y : me.y) * S;
  const ang = k.ang(m);
  const dx = Math.cos(ang);
  const dz = Math.sin(ang);
  const sideX = -dz;
  const sideZ = dx;
  const yaw = yawFromDir(dx, dz);

  const len = (m.len || 1000) * S; // 10.0 m
  const fullW = (m.w || m.width || 140) * S; // 1.4 m
  const halfW = fullW * 0.5;
  const delay = Math.max(0.15, (m.delay || 650) / 1000); // 650 ms
  const holdStart = Math.max(0.08, delay - 0.10); // Full 100 ms orbital-lock silence
  const sid = m.sid;

  if (sid != null) {
    k.recoil(sid, 'r', 0.85);
    k.pulseRim(sid, PAL.rCore.hexMid, 1.6, 0.5);
  }

  k.spawnEffect({
    dur: delay + 0.04,
    buildupEnd: Math.min(0.18, holdStart * 0.45),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.04,
    sustainEnd: delay + 0.04,
    hdrPeak: PAL.rCore.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // Beat 1: Orbital telemetry uplink beam shooting straight up from weapon_tip to y = 12 m
      d.uplink = ctx.mesh('beam', 'beam', {
        dark: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        core: PAL.rCore.core,
        scrollSpeed: 7.5,
        hdrBoost: 2.3,
        additive: true,
      });

      // Beat 1: Satellite downlink lock reticle hovering at hand_l tablet
      d.tabletLock = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 2.8,
        primary: PAL.rCore.mid,
        secondary: '#BFE6FF',
        core: PAL.rCore.core,
      });

      // Beat 2: Sweeping satellite-downlink reticle SDF gliding along 1000 px corridor
      d.sweepReticle = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: -2.4,
        primary: PAL.rCore.mid,
        secondary: PAL.rCore.dark,
        core: PAL.rCore.core,
      });

      // Beat 2: Twin cerulean focusing rails converging from outer width 1.4 m toward centerline
      d.focusL = ctx.mesh('ribbon', 'beam', {
        outer: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        hot: PAL.rCore.core,
        scrollSpeed: 5.0,
        hdrBoost: 1.85,
        additive: true,
      });
      d.focusR = ctx.mesh('ribbon', 'beam', {
        outer: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        hot: PAL.rCore.core,
        scrollSpeed: 5.0,
        hdrBoost: 1.85,
        additive: true,
      });
      if (d.focusL) d.focusL.setRot(0, yaw, 0);
      if (d.focusR) d.focusR.setRot(0, yaw, 0);

      // Beat 3a: Hairline #FFFFFF targeting laser freezing down 1000 px centerline during 100 ms lock
      d.hairline = ctx.mesh('beam', 'beam', {
        dark: PAL.rCore.mid,
        mid: PAL.rCore.core,
        core: PAL.rCore.core,
        scrollSpeed: 2.0,
        hdrBoost: 2.8,
        additive: true,
      });
      if (d.hairline) {
        d.hairline.setPos(ox, 0.14, oz);
        d.hairline.setRot(0, yaw, 0);
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const teleU = clamp01(t / Math.max(0.05, holdStart));
      const inLock = t >= holdStart;
      const exitFade = 1.0 - smoothstep(delay, delay + 0.04, t);

      // Beat 1: Uplink beam shooting straight up from weapon_tip to y = 12 m
      if (d.uplink) {
        const upFade = (1.0 - smoothstep(0.18, holdStart, t)) * exitFade;
        d.uplink.setVisible(upFade > 0.01);
        if (upFade > 0.01) {
          if (sid != null && k.ent(sid)) k.socketPos(sid, 'weapon_tip', _v0);
          else _v0.set(ox, 0.9, oz);
          const upProg = easeOutExpo(remap(t, 0, 0.16));
          d.uplink.setPos(_v0.x, _v0.y, _v0.z);
          d.uplink.setRot(-HALF_PI, 0, 0); // local +Z points straight UP (+Y)
          d.uplink.setScale(0.32 * upFade, 0.32 * upFade, 12.0 * upProg);
          d.uplink.setOpacity(upFade * 0.92);
          d.uplink.setHdr(2.3);
          d.uplink.setTime(t);
        }
      }

      // Beat 1: Hand_l tablet lock sigil
      if (d.tabletLock) {
        const lOp = (1.0 - smoothstep(holdStart, delay, t)) * exitFade;
        d.tabletLock.setVisible(lOp > 0.01);
        if (lOp > 0.01) {
          if (sid != null && k.ent(sid)) k.socketPos(sid, 'hand_l', _v0);
          else _v0.set(ox, 0.95, oz);
          d.tabletLock.setPos(_v0.x, _v0.y + 0.15, _v0.z);
          d.tabletLock.setRot(-HALF_PI, 0, t * 3.0);
          d.tabletLock.setScale(0.55, 0.55, 1);
          d.tabletLock.setOpacity(lOp * 0.85);
          d.tabletLock.setTime(t);
        }
      }

      // Beat 2: Sweeping satellite-downlink reticle SDF down the 1000 px lane
      if (d.sweepReticle) {
        const rOp = (inLock ? (0.45 * (1.0 - 0.65 * beats.holdDip)) : 0.88) * exitFade;
        d.sweepReticle.setVisible(rOp > 0.01);
        if (rOp > 0.01) {
          const distAlong = lerp(0.8, len * 0.92, easeOutQuad(teleU));
          const sz = fullW * (inLock ? lerp(1.0, 0.58, beats.holdDip) : 1.05);
          d.sweepReticle.setPos(ox + dx * distAlong, 0.07, oz + dz * distAlong);
          d.sweepReticle.setRot(-HALF_PI, 0, t * 2.2);
          d.sweepReticle.setScale(sz, sz, 1);
          d.sweepReticle.setOpacity(rOp);
          d.sweepReticle.setTime(t);
        }
      }

      // Beat 2-3a: Twin focusing rails converging smoothly from outer 1.4 m width toward centerline
      const railLat = lerp(halfW, halfW * 0.16, easeInQuad(teleU)) * (1.0 - 0.55 * beats.holdDip);
      const railOp = (inLock ? (0.38 * (1.0 - 0.65 * beats.holdDip)) : (0.35 + 0.55 * teleU)) * exitFade;
      if (d.focusL) {
        d.focusL.setVisible(railOp > 0.01);
        if (railOp > 0.01) {
          d.focusL.setPos(ox + sideX * railLat, 0.09, oz + sideZ * railLat);
          d.focusL.setScale(0.32, 0.14, len);
          d.focusL.setOpacity(railOp);
          d.focusL.setTime(t);
        }
      }
      if (d.focusR) {
        d.focusR.setVisible(railOp > 0.01);
        if (railOp > 0.01) {
          d.focusR.setPos(ox - sideX * railLat, 0.09, oz - sideZ * railLat);
          d.focusR.setScale(0.32, 0.14, len);
          d.focusR.setOpacity(railOp);
          d.focusR.setTime(t);
        }
      }

      // Beat 3a: Hairline #FFFFFF targeting laser freezing down 1000 px centerline during 100ms silence
      if (d.hairline) {
        const hVis = inLock && exitFade > 0.01;
        d.hairline.setVisible(hVis);
        if (hVis) {
          d.hairline.setScale(0.11, 0.11, len);
          d.hairline.setOpacity(clamp01(0.55 + 0.45 * beats.holdDip) * exitFade);
          d.hairline.setHdr(lerp(2.0, 3.0, beats.holdDip));
          d.hairline.setTime(t);
        }
      }
    },
  });

  // Preserve authoritative telegraph.js 1000x140px corridor + landRCore detonation
  return false;
}

function landRCoreOrbital(k, m, x, y) {
  if (!k || !k.spawnEffect) return;

  const ox = (fin(m.x) ? m.x : x) * S;
  const oz = (fin(m.y) ? m.y : y) * S;
  const ang = k.ang(m);
  const dx = Math.cos(ang);
  const dz = Math.sin(ang);
  const sideX = -dz;
  const sideZ = dx;
  const yaw = yawFromDir(dx, dz);

  const len = (m.len || 1000) * S; // 10.0 m
  const fullW = (m.w || m.width || 140) * S; // 1.4 m
  const midX = ox + dx * len * 0.5;
  const midZ = oz + dz * len * 0.5;

  // Spawn crackling weapon-lock disarm shackles on any target IDs carried on payload
  if (Array.isArray(m.targets)) {
    for (let i = 0; i < m.targets.length; i += 1) spawnDisarmShackles(k, m.targets[i], 1200);
  } else if (m.tid != null) {
    spawnDisarmShackles(k, m.tid, 1200);
  }

  // Beat 3b Impact Climax: Blinding optical shockwave + 2-frame impact accent + bloom + light + shake
  k.bloomPulse(0.55, 0.28);
  k.lightWorld(midX, 1.45, midZ, PAL.rCore.hexMid, 20, 0.45);
  k.shake(0.22);
  IMP_R_CORE.impactAngle = ang;
  triggerImpactPost(k, midX, 0.65, midZ, IMP_R_CORE);

  const lockCount = k.lite ? 4 : 6;
  const emberCount = k.lite ? 8 : 16;

  k.spawnEffect({
    dur: 1.40, // maps cleanly to 650 -> 2050 ms (600 ms sustained payload + 800 ms cooling aftermath)
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.005,
    climaxEnd: 0.11,
    sustainEnd: 0.60,
    hdrPeak: PAL.rCore.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // Beat 4: Multi-layer volumetric orbital rail — outer dark-to-cerulean sheath (DEPTH_FADE_GLSL)
      d.outerBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        core: PAL.rCore.core,
        scrollSpeed: 5.0,
        contactWidth: 0.75,
        hdrBoost: 2.3,
        additive: true,
      });
      if (d.outerBeam) {
        d.outerBeam.setPos(ox, 0.56, oz);
        d.outerBeam.setRot(0, yaw, 0);
      }

      // Beat 3b-4: Blinding collimated #FFFFFF (3.2x) inner laser core
      d.coreBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.rCore.mid,
        mid: PAL.rCore.core,
        core: PAL.rCore.core,
        scrollSpeed: 7.4,
        contactWidth: 0.55,
        hdrBoost: PAL.rCore.hdr,
        additive: true,
      });
      if (d.coreBeam) {
        d.coreBeam.setPos(ox, 0.56, oz);
        d.coreBeam.setRot(0, yaw, 0);
      }

      // Beat 4: Helical cryo-downlink ribbon wrapping along 1000 px rail
      d.helix = k.lite ? null : ctx.mesh('beam', 'beamHelix', {
        dark: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        core: PAL.rCore.core,
        scrollSpeed: 6.0,
        contactWidth: 0.55,
        hdrBoost: 2.5,
        additive: true,
      });
      if (d.helix) {
        d.helix.setPos(ox, 0.56, oz);
        d.helix.setRot(0, yaw, 0);
      }

      // Beat 3b-4: Descending overhead satellite downlink column sweeping near-to-far along lane
      d.satColumn = ctx.mesh('beam', 'beam', {
        dark: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        core: PAL.rCore.core,
        scrollSpeed: 8.5,
        contactWidth: 0.85,
        hdrBoost: PAL.rCore.hdr,
        additive: true,
      });

      // Satellite column floor intersection ring flare
      d.satRing = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        hot: PAL.rCore.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.rCore.hdr,
        additive: true,
      });

      // Beat 4-5: Frosted scorched lane (exact 10.0 m x 1.4 m) cooling from #2A5BD7 glare to #051633 rime
      d.frostLane = ctx.mesh('vortex', 'plane', {
        outer: PAL.rCore.dark,
        mid: PAL.rCore.mid,
        inner: '#BFE6FF',
        hot: PAL.rCore.core,
        swirlTwist: 0.12,
        spinSpeed: 0.16,
        radialSpeed: 0.08,
        flowStrength: 0.24,
        noiseScaleU: 7.0,
        noiseScaleV: 2.2,
        innerFade: 0.03,
        outerFade: 0.96,
        serration: 0.16,
        hdrBoost: 1.85,
        additive: true,
      });
      if (d.frostLane) {
        d.frostLane.setPos(midX, 0.045, midZ);
        d.frostLane.setRot(-HALF_PI, 0, -ang);
      }

      // Beat 4: Crackling frozen weapon-lock disarmament brackets pulsing down the 1000 px rail
      d.disarmBrackets = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: lockCount * 2,
        life: 1.25,
        colorA: PAL.rCore.mid,
        colorB: PAL.rCore.core,
        hdr: 2.4,
      });

      // Beat 5: 16 drifting glacial embers rising from frosted lane
      ctx.burstInstanced('shard', {
        origin: { x: midX, y: 0.25, z: midZ },
        spreadRadius: len * 0.42,
        delay: 0.08,
        count: emberCount,
        life: 1.25,
        speedMin: 0.6,
        speedMax: 2.2,
        upMin: 0.9,
        upMax: 2.8,
        gravity: 1.4,
        drag: 1.8,
        scaleMin: 0.10,
        scaleMax: 0.22,
        colorA: PAL.rCore.core,
        colorB: PAL.rCore.mid,
        hdr: 2.3,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const sweepProg = easeOutExpo(remap(t, 0, 0.22));
      const pinch = 1.0 - 0.88 * smoothstep(0.0, 0.72, beats.aftermath);
      const beamFade = 1.0 - smoothstep(0.0, 0.75, beats.aftermath);
      const laneFade = 1.0 - beats.aftermath;

      // Exact width parity: beam geometry radiusEnd is 0.20 (diameter 0.40), scale by fullW / 0.40 = 3.5 -> exact 1.4 m
      const outerScl = (fullW / 0.40) * (0.95 + 0.22 * beats.climax) * pinch;
      const coreScl = (fullW / 0.40) * (0.42 + 0.34 * beats.climax) * pinch;

      if (d.outerBeam) {
        d.outerBeam.setVisible(beamFade > 0.01);
        if (beamFade > 0.01) {
          d.outerBeam.setScale(outerScl, outerScl * 0.65, len);
          d.outerBeam.setProgress(sweepProg);
          d.outerBeam.setOpacity(beamFade * 0.94);
          d.outerBeam.setDissolve(beats.aftermath * 1.15);
          d.outerBeam.setHdr(lerp(1.9, PAL.rCore.hdr, beats.climax));
          d.outerBeam.setTime(t);
        }
      }

      if (d.coreBeam) {
        d.coreBeam.setVisible(beamFade > 0.01);
        if (beamFade > 0.01) {
          d.coreBeam.setScale(coreScl, coreScl * 0.65, len);
          d.coreBeam.setProgress(sweepProg);
          d.coreBeam.setOpacity(beamFade * (0.95 + 0.05 * beats.climax));
          d.coreBeam.setDissolve(beats.aftermath * 1.1);
          d.coreBeam.setHdr(PAL.rCore.hdr * (0.85 + 0.35 * beats.climax));
          d.coreBeam.setTime(t);
        }
      }

      if (d.helix) {
        d.helix.setVisible(beamFade > 0.01);
        if (beamFade > 0.01) {
          const hScl = (fullW / 0.60) * pinch;
          d.helix.setRot(0, yaw, t * 7.5);
          d.helix.setScale(hScl, hScl * 0.72, len);
          d.helix.setProgress(sweepProg);
          d.helix.setOpacity(beamFade * 0.88);
          d.helix.setDissolve(beats.aftermath * 1.1);
          d.helix.setHdr(lerp(2.0, PAL.rCore.hdr, beats.climax));
          d.helix.setTime(t);
        }
      }

      // Descending overhead satellite downlink beam sweeping near -> far along the 1000 px rail
      const colU = easeOutCubic(remap(t, 0, 0.56));
      const colFade = 1.0 - smoothstep(0.45, 0.85, t);
      const colDist = lerp(0.4, len * 0.96, colU);
      const colX = ox + dx * colDist;
      const colZ = oz + dz * colDist;
      if (d.satColumn) {
        d.satColumn.setVisible(colFade > 0.01);
        if (colFade > 0.01) {
          const radS = (fullW / 0.40) * (0.52 + 0.40 * beats.climax) * colFade;
          d.satColumn.setPos(colX, 14.0, colZ);
          d.satColumn.setRot(HALF_PI, 0, 0); // local +Z points straight DOWN (-Y)
          d.satColumn.setScale(radS, radS, 14.0);
          d.satColumn.setOpacity(colFade * 0.96);
          d.satColumn.setDissolve(smoothstep(0.48, 0.85, t));
          d.satColumn.setHdr(PAL.rCore.hdr);
          d.satColumn.setTime(t);
        }
      }

      if (d.satRing) {
        d.satRing.setVisible(colFade > 0.01);
        if (colFade > 0.01) {
          const r = fullW * (0.65 + 0.45 * beats.climax);
          d.satRing.setPos(colX, 0.09, colZ);
          d.satRing.setRot(0, t * 5.0, 0);
          d.satRing.setScale(r, 1.0, r);
          d.satRing.setOpacity(colFade * 0.92);
          d.satRing.setDissolve(smoothstep(0.45, 0.85, t));
          d.satRing.setHdr(PAL.rCore.hdr);
          d.satRing.setTime(t);
        }
      }

      // Beat 4-5: Frosted scorched lane (exact 10.0 m x 1.4 m) cooling to rime
      if (d.frostLane) {
        d.frostLane.setVisible(laneFade > 0.01);
        if (laneFade > 0.01) {
          d.frostLane.setScale(len, fullW, 1);
          d.frostLane.setOpacity(laneFade * (0.78 + 0.22 * beats.climax));
          d.frostLane.setDissolve(beats.aftermath * 0.96);
          d.frostLane.setHdr(lerp(0.85, 2.2, clamp01(beats.climax + 0.35 * beats.sustain)));
          d.frostLane.setTime(t);
        }
      }

      // Beat 4: Crackling frozen weapon-lock disarmament brackets along the 1000 px rail
      if (d.disarmBrackets) {
        const bVis = t <= 1.2;
        const bFade = 1.0 - smoothstep(0.55, 1.2, t);
        const halfLat = fullW * 0.46;
        for (let i = 0; i < lockCount; i += 1) {
          const frac = (i + 0.5) / lockCount;
          const arrived = sweepProg >= frac * 0.7;
          const bx = ox + dx * (len * frac);
          const bz = oz + dz * (len * frac);
          const idxL = i * 2;
          const idxR = idxL + 1;
          if (!bVis || !arrived || bFade <= 0.01) {
            d.disarmBrackets.setInstance(idxL, 0, 0, 0, 0, 0, 0, 0, 0, 0, PAL.rCore.hexMid, 0);
            d.disarmBrackets.setInstance(idxR, 0, 0, 0, 0, 0, 0, 0, 0, 0, PAL.rCore.hexMid, 0);
          } else {
            const clampIn = lerp(halfLat, halfLat * 0.62, smoothstep(0.0, 0.3, t));
            const h = (0.65 + 0.35 * beats.climax) * bFade;
            const colHex = (i & 1) ? PAL.rCore.hexMid : 0xffffff;
            const hdr = (i & 1) ? 1.85 : 2.55;
            d.disarmBrackets.setInstance(
              idxL,
              bx + sideX * clampIn, 0.06 + h * 0.5, bz + sideZ * clampIn,
              0, yaw, 0.22,
              0.085, h, 0.24,
              colHex, hdr,
            );
            d.disarmBrackets.setInstance(
              idxR,
              bx - sideX * clampIn, 0.06 + h * 0.5, bz - sideZ * clampIn,
              0, yaw, -0.22,
              0.085, h, 0.24,
              colHex, hdr,
            );
          }
        }
      }
    },
  });
}

// =============================================================================
// Module Export Contract
// =============================================================================

export default {
  atk: {
    upgraded: true,
    topology: 'Linear Rail',
    speed: 1900,
    fire: fireBasicAttack,
    hit: hitBasicAttack,
  },
  q: {
    upgraded: true,
    topology: 'Angular Cone',
    stanceTopologies: { edge: 'Angular Cone', core: 'Linear Rail' },
    cast(k, m) {
      if (!m) return false;
      return isCoreQ(k, m) ? castQCoreColdStorage(k, m) : castQEdgeAutoscale(k, m);
    },
    land(k, m, x, y) {
      if (!m) return;
      if (isCoreQ(k, m)) {
        const dx = fin(m.dx) ? m.dx : Math.cos(k.ang(m));
        const dz = fin(m.dy) ? m.dy : Math.sin(k.ang(m));
        spawnColdStorageShatter(k, x * S, 0.85, y * S, dx, dz, false);
      } else {
        landQEdgeAutoscale(k, m, x, y);
      }
    },
  },
  w: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast(k, m) {
      if (!m) return false;
      return castWSwitchRegion(k, m);
    },
  },
  e: {
    upgraded: true,
    topology: 'Flocking Swarm',
    cast(k, m) {
      if (!m) return false;
      return castESpotInstance(k, m);
    },
  },
  r: {
    upgraded: true,
    topology: 'Stepped Fractal Arcs',
    stanceTopologies: { edge: 'Stepped Fractal Arcs', core: 'Linear Rail' },
    cast(k, m) {
      if (!m) return false;
      return isCoreR(k, m) ? castRCoreOrbital(k, m) : castREdgeLoadSpike(k, m);
    },
    land(k, m, x, y) {
      if (!m) return;
      if (isCoreR(k, m)) landRCoreOrbital(k, m, x, y);
    },
  },
};

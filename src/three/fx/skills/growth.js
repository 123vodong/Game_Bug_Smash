/**
 * Growth (`growth`, "the Growth Hacker") — AAA 3D VFX Module.
 *
 * Theme: Startup growth-hacking software comedy — upward KPI chart-arrow laptop slashes,
 * closed emerald feedback-cycle loops whipping back permanent-AD stack orbs on kill,
 * high-speed neon-orange UTM tracking-pixel barcode darts planting tall rotating 3D
 * beacon-tag spires, hold-swelling concentric lime-emerald K-factor viral waves with
 * 80%+ orange-lime fullMark arming and heal-siphon tendrils, and blazing orange-green
 * exponential Hockey-Stick J-curve rocket rails with afterburner rings, wall-phase
 * glitch bursts, 3-frame rocket impact climax, 3000 ms aerodynamic shield, and smoking
 * chart trench aftermath.
 *
 * Locked Topologies & 3-Value HDR Palettes (selective bloom > 1.05 on hot cores only):
 *  - AA : Angular Cone    | #153615 / #5FD35F / #E6FFE0 (2.0x)
 *  - Q  : Spline Tendrils | #123818 / #5FD35F / #D4FFCC (2.6x)
 *  - W  : Linear Rail     | #3B1E05 / #FF8A1F / #FFF5D6 (2.5x)
 *  - E  : Cresting Wave   | #103318 / #7EE07E / #FFFFFF (2.7x)
 *  - R  : Linear Rail     | #3B2206 / #FFAD33 / #FFFFFF (3.2x)
 *
 * Zero Math.random(), zero per-frame heap allocations, deterministic scrub-safe timelines.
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
  pulseEnvelope,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const UPWARD_KPI_PITCH = 0.4538; // +26 deg ascending KPI chart angle
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Containers (NEVER allocate in onUpdate)
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _impWorld = new THREE.Vector3();

const _posObj = { x: 0, y: 0, z: 0 };
const _posObj2 = { x: 0, y: 0, z: 0 };
const _dirObj = { x: 0, y: 0, z: 1 };

const _impOpts = {
  worldPos: _impWorld,
  dur: 0.34,
  washA: '#5FD35F',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.28,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.052,
  impactMode: 4,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

function resetImpOpts(wx, wy, wz) {
  _impWorld.set(wx, wy, wz);
  _impOpts.worldPos = _impWorld;
  _impOpts.dur = 0.34;
  _impOpts.washA = '#5FD35F';
  _impOpts.washB = '#FFFFFF';
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.28;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.052;
  _impOpts.impactMode = 4;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

// Bounded active state registries (self-cleaning on stop/dispose)
const activeTagDarts = new Map();       // sid -> { handle, headX, headY, headZ, hitLock }
const activeTrackedSpires = new Map();  // victimKey -> { handle, sid, victimId, wx, wz }
const activeViralCharges = new Map();   // sid -> { handle, startMs, minMs, maxMs, armed }
const activeRocketShields = new Map();  // sid -> { handle }
const lastGrowthStacks = new Map();     // sid -> last integer stack count seen on kitTags

function capMap(map, limit = 16) {
  if (map.size > limit) map.clear();
}

function nowMs() {
  return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
}

// Deterministic [0..1) hash (zero Math.random())
function hash01(seed, idx) {
  let h = (seed ^ Math.imul(idx + 1, 374761393)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return (((h ^ (h >>> 16)) >>> 0) % 1000000) / 1000000;
}

function readGrowthStackCount(k, sid) {
  if (sid == null || typeof k.kitTags !== 'function') return 0;
  const tags = k.kitTags(sid);
  if (!tags) return 0;
  const raw = tags.growth !== undefined ? tags.growth : tags.stacks;
  const parsed = Number(raw);
  return fin(parsed) ? parsed : 0;
}

function orientBeam(meshHandle, x0, y0, z0, x1, y1, z1, radScale) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.005) {
    meshHandle.setVisible(false);
    return 0;
  }
  const horiz = Math.max(0.0001, Math.hypot(dx, dz));
  const yaw = Math.atan2(dx, dz);
  const pitch = -Math.atan2(dy, horiz);
  meshHandle.mesh.rotation.order = 'YXZ';
  meshHandle
    .setVisible(true)
    .setPos(x0, y0, z0)
    .setRot(pitch, yaw, 0)
    .setScale(radScale, radScale, len);
  return len;
}

// Evaluates a quadratic Bezier point into outVec (zero allocations)
function evalQuadBezier(ax, ay, az, cx, cy, cz, bx, by, bz, u, outVec) {
  const inv = 1.0 - u;
  const w0 = inv * inv;
  const w1 = 2.0 * inv * u;
  const w2 = u * u;
  outVec.set(
    w0 * ax + w1 * cx + w2 * bx,
    w0 * ay + w1 * cy + w2 * bz,
    w0 * az + w1 * cz + w2 * bz,
  );
  return outVec;
}

// Evaluates Hockey-Stick exponential J-curve position into outVec (zero allocations)
function evalHockeyCurve(ox, oy, oz, tx, ty, tz, sideX, sideZ, distW, u, outVec) {
  const cu = clamp01(u);
  // Subtle lateral J-bend that straightens sharply into target (exponential hockey-stick shape)
  const jLat = (Math.pow(cu, 2.8) - cu) * Math.min(0.85, distW * 0.14);
  const jRise = Math.sin(cu * Math.PI) * (0.28 + 0.52 * Math.pow(cu, 2.2));
  outVec.set(
    lerp(ox, tx, cu) + sideX * jLat,
    lerp(oy, ty, cu) + jRise,
    lerp(oz, tz, cu) + sideZ * jLat,
  );
  return outVec;
}

// ---------------------------------------------------------------------------
// AA — Basic Attack (Melee 125 px) | Topology: Angular Cone
// Upward-angled lime chart-arrow slash ripping crisp green-orange metric ticks
// ---------------------------------------------------------------------------
function aaFire(k, a, fromPos, toPos) {
  if (!k || !k.spawnEffect) return;
  const attackerId = a && a.f != null ? a.f : null;
  const fx = fromPos ? fromPos.x : 0;
  const fy = fromPos ? fromPos.y : 0.92;
  const fz = fromPos ? fromPos.z : 0;
  const tx = toPos ? toPos.x : fx;
  const ty = toPos ? toPos.y : 0.85;
  const tz = toPos ? toPos.z : fz + 1.25;

  const dx = tx - fx;
  const dz = tz - fz;
  const yaw = (dx * dx + dz * dz) > 1e-6 ? Math.atan2(dx, dz) : 0;
  const reachW = Math.max(1.05, Math.min(1.45, Math.hypot(dx, dz) || 1.25));

  // Beat 1: laptop dip + rim cue
  if (attackerId != null) {
    k.recoil(attackerId, 'atk', 0.4);
    k.pulseRim(attackerId, 0x5fd35f, 0.9, 0.16);
  }

  k.spawnEffect({
    dur: 0.41,
    buildupEnd: 0.055,
    telegraphEnd: 0.055,
    holdStart: 0.055,
    holdEnd: 0.090, // 35 ms upward flick hold
    climaxEnd: 0.175,
    sustainEnd: 0.215,
    hdrPeak: 2.0,
    onInit(ctx) {
      // Beat 1: sharp lime-orange chart tick illuminating weapon_tip during 35 ms flick
      ctx.data.tickGlint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#5FD35F',
        secondary: '#FF8A1F',
        core: '#E6FFE0',
        spinDir: 2.6,
      });

      // Beat 2-4: Dark #153615 backing blade (keeps slash legible when bloom is off)
      ctx.data.backing = ctx.mesh('ribbon', 'coneWedge', {
        outer: '#153615',
        mid: '#153615',
        hot: '#5FD35F',
        scrollSpeed: 3.6,
        hdrBoost: 0.92,
        additive: false,
      });
      if (ctx.data.backing) ctx.data.backing.mesh.rotation.order = 'YXZ';

      // Beat 2-4: Ascending KPI chart-arrow ribbon pitched +26 deg upward with 2.0x #E6FFE0 edge
      ctx.data.arc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: '#153615',
        mid: '#5FD35F',
        hot: '#E6FFE0',
        scrollSpeed: 4.8,
        hdrBoost: 2.0,
        additive: true,
      });
      if (ctx.data.arc) ctx.data.arc.mesh.rotation.order = 'YXZ';

      // Beat 2-5: Crisp green-orange rising metric ticks ripped from RightHand (g = +2.0 buoyancy)
      _posObj.x = fx + Math.sin(yaw) * 0.55;
      _posObj.y = fy + 0.10;
      _posObj.z = fz + Math.cos(yaw) * 0.55;
      _dirObj.x = Math.sin(yaw);
      _dirObj.y = 0.45;
      _dirObj.z = Math.cos(yaw);
      ctx.data.ticks = ctx.burstInstanced('shard', {
        origin: _posObj,
        dir: _dirObj,
        coneSpread: 0.95,
        count: k.lite ? 4 : 6,
        delay: 0.090,
        life: 0.30,
        speedMin: 1.1,
        speedMax: 2.7,
        upMin: 1.2,
        upMax: 2.4,
        gravity: -2.0, // Upward buoyancy g = +2.0
        drag: 2.4,
        floorClamp: false,
        scaleMin: 0.09,
        scaleMax: 0.16,
        aspectX: 0.75,
        aspectY: 1.45,
        aspectZ: 0.45,
        colorA: '#5FD35F',
        colorB: '#FF8A1F',
        hdr: 1.75,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      let ax = fx;
      let ay = fy;
      let az = fz;
      if (attackerId != null && k.ent(attackerId)) {
        k.socketPos(attackerId, 'weapon_tip', _v0);
        ax = _v0.x;
        ay = _v0.y;
        az = _v0.z;
      }

      const { tickGlint, backing, arc } = ctx.data;

      // Beat 1: 0-90 ms laptop dip + 35 ms [55..90 ms] chart-tick hold
      if (tickGlint) {
        const gEnv = pulseEnvelope(t, 0.0, 0.055, 0.090, 0.135);
        tickGlint.setVisible(gEnv > 0.01);
        if (gEnv > 0.01) {
          const dipS = 0.44 * (0.65 + 0.45 * gEnv - 0.18 * beats.holdDip);
          tickGlint
            .setPos(ax, ay, az)
            .setRot(-HALF_PI, yaw, t * 5.0)
            .setScale(dipS)
            .setOpacity(gEnv * 0.95)
            .setTime(t);
        }
      }

      // Beat 2-5: 90-175 ms upward chart-arrow slash + 175-410 ms base-to-tip dissolve
      const slashU = easeOutCubic(remap(t, 0.090, 0.175));
      const vis = t >= 0.085 && t < 0.405;
      const alpha = vis
        ? smoothstep(0.085, 0.105, t) * (1.0 - smoothstep(0.22, 0.41, t))
        : 0;
      const dissolve = smoothstep(0.175, 0.405, t);
      const liftY = lerp(-0.18, 0.42, slashU);

      if (backing) {
        backing.setVisible(alpha > 0.01);
        if (alpha > 0.01) {
          const swingYaw = yaw + lerp(0.54, -0.52, slashU);
          backing
            .setPos(ax, Math.max(0.32, ay + liftY * 0.55), az)
            .setRot(-UPWARD_KPI_PITCH, swingYaw, -0.26)
            .setScale(reachW * 0.98, 0.92, reachW * 0.98)
            .setOpacity(alpha * 0.78)
            .setDissolve(dissolve)
            .setTime(t);
        }
      }

      if (arc) {
        arc.setVisible(alpha > 0.01);
        if (alpha > 0.01) {
          // Sweep from low-left to high-right along ascending +26 deg KPI diagonal
          const arcYaw = yaw + lerp(-0.85, 0.35, slashU) - HALF_PI;
          const hdrVal = lerp(1.2, 2.0, beats.climax + (1.0 - slashU) * 0.25);
          arc
            .setPos(ax, Math.max(0.36, ay + liftY * 0.65), az)
            .setRot(-UPWARD_KPI_PITCH, arcYaw, 0.32)
            .setScale(reachW * 0.86, 0.95, reachW * 0.86)
            .setOpacity(alpha * 0.96)
            .setDissolve(dissolve)
            .setHdr(hdrVal)
            .setTime(t);
        }
      }
    },
  });
}

function aaHit(k, _a, hitPos) {
  if (!k || !k.spawnEffect || !hitPos) return;
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;

  k.spawnEffect({
    dur: 0.36,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.085,
    sustainEnd: 0.14,
    hdrPeak: 2.0,
    onInit(ctx) {
      // 1-frame bright lime arrowhead impact glint
      ctx.data.glint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#5FD35F',
        secondary: '#FF8A1F',
        core: '#E6FFE0',
        spinDir: -3.2,
      });

      // Upward chart-arrow flash ring on impact
      ctx.data.arrowRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#153615',
        mid: '#5FD35F',
        hot: '#E6FFE0',
        scrollSpeed: 5.5,
        hdrBoost: 2.0,
        additive: true,
      });

      // 5 tiny rising +1 green-orange metric sparks (g = +2.0 upward buoyancy)
      _posObj.x = hx;
      _posObj.y = hy;
      _posObj.z = hz;
      ctx.data.plusSparks = ctx.burstInstanced('glint', {
        origin: _posObj,
        count: 5,
        delay: 0.0,
        life: 0.34,
        spreadRadius: 0.24,
        speedMin: 0.8,
        speedMax: 2.1,
        upMin: 1.5,
        upMax: 2.9,
        gravity: -2.0, // Upward buoyancy g = +2.0
        drag: 2.0,
        floorClamp: false,
        scaleMin: 0.13,
        scaleMax: 0.24,
        colorA: '#E6FFE0',
        colorB: '#FF8A1F',
        hdr: 2.0,
      });

      // Rising green metric ticks
      ctx.data.metricTicks = ctx.burstInstanced('shard', {
        origin: _posObj,
        count: k.lite ? 2 : 4,
        delay: 0.01,
        life: 0.28,
        spreadRadius: 0.18,
        speedMin: 1.0,
        speedMax: 2.5,
        upMin: 1.4,
        upMax: 2.5,
        gravity: -2.0,
        drag: 2.2,
        floorClamp: false,
        scaleMin: 0.08,
        scaleMax: 0.15,
        aspectX: 0.65,
        aspectY: 1.5,
        aspectZ: 0.45,
        colorA: '#5FD35F',
        colorB: '#E6FFE0',
        hdr: 1.85,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const { glint, arrowRing } = ctx.data;
      const gEnv = pulseEnvelope(t, 0.0, 0.016, 0.045, 0.14);
      if (glint) {
        glint.setVisible(gEnv > 0.01);
        if (gEnv > 0.01) {
          const s = 0.62 * (0.65 + 0.55 * easeOutExpo(remap(t, 0.0, 0.07)));
          glint
            .setPos(hx, hy + t * 0.45, hz)
            .setRot(0.35, t * 4.5, 0.785)
            .setScale(s)
            .setOpacity(gEnv)
            .setTime(t);
        }
      }

      const rEnv = pulseEnvelope(t, 0.0, 0.02, 0.055, 0.18);
      if (arrowRing) {
        arrowRing.setVisible(rEnv > 0.01);
        if (rEnv > 0.01) {
          const s = lerp(0.24, 0.72, easeOutCubic(remap(t, 0.0, 0.18)));
          arrowRing
            .setPos(hx, hy + t * 0.5, hz)
            .setRot(-UPWARD_KPI_PITCH, t * 3.8, 0)
            .setScale(s, s, s * 0.45)
            .setOpacity(rEnv * 0.92)
            .setDissolve(beats.aftermath)
            .setHdr(2.0)
            .setTime(t);
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Q — Growth Loop (target, 575 px) | Topology: Spline Tendrils
// Looping emerald feedback-cycle ribbon + bright permanent-AD stack orb return on kill
// ---------------------------------------------------------------------------
function qCast(_k, _m) {
  // Return false so router.js preserves authoritative tgt dispatch and calls q.land()
  return false;
}

function qLand(k, m, x, y) {
  if (!k || !k.spawnEffect) return;
  const sid = m && m.sid != null ? m.sid : null;
  const tid = m && (m.tid != null ? m.tid : (m.id != null ? m.id : null));
  const isLite = !!k.lite;

  const mePos = k.me(m || {});
  const x0Sim = fin(m && m.x0) ? m.x0 : mePos.x;
  const y0Sim = fin(m && m.y0) ? m.y0 : mePos.y;
  const x1Sim = fin(x) ? x : (fin(m && m.x1) ? m.x1 : x0Sim + 350);
  const y1Sim = fin(y) ? y : (fin(m && m.y1) ? m.y1 : y0Sim);

  let ox0 = x0Sim * S;
  let oy0 = 0.94;
  let oz0 = y0Sim * S;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
    ox0 = _v0.x;
    oy0 = _v0.y;
    oz0 = _v0.z;
  }

  let tx0 = x1Sim * S;
  let ty0 = 0.88;
  let tz0 = y1Sim * S;
  const targetEnt = tid != null ? k.ent(tid) : null;
  if (targetEnt) {
    k.socketPos(tid, 'chest', _v1);
    tx0 = _v1.x;
    ty0 = _v1.y;
    tz0 = _v1.z;
  }

  // Determine kill / permanent-AD stack return state (deterministic for lab + live-reactive)
  const prevStacks = sid != null ? (lastGrowthStacks.get(sid) || 0) : 0;
  const curStacks = readGrowthStackCount(k, sid);
  const stackDeltaInit = Math.max(0, curStacks - prevStacks);
  if (sid != null) {
    capMap(lastGrowthStacks);
    lastGrowthStacks.set(sid, curStacks);
  }

  const explicitKill = !!(
    (m && (m.kill === true || m.d > 0 || m.stackOnKill > 0 || m.refund === true))
    || stackDeltaInit > 0
    || (targetEnt && !targetEnt.champ && (targetEnt.dead || targetEnt.hp <= 0))
  );
  const initFacets = Math.max(
    1,
    Math.min(
      3,
      (m && fin(m.d) && m.d > 0) ? Math.round(m.d)
        : (m && fin(m.stackOnKill) && m.stackOnKill > 0) ? Math.round(m.stackOnKill)
          : stackDeltaInit > 0 ? Math.round(stackDeltaInit)
            : (targetEnt && targetEnt.kind === 'big') ? 3
              : (targetEnt && targetEnt.kind === 'medium') ? 2 : 1,
    ),
  );

  // Beat 1: weapon_tip forward thrust + emerald rim pulse
  if (sid != null) {
    k.recoil(sid, 'q', 0.55);
    k.pulseRim(sid, 0x5fd35f, 1.0, 0.22);
  }

  const loopNodes = isLite ? 12 : 20;

  k.spawnEffect({
    dur: 0.90,
    buildupEnd: 0.035,
    telegraphEnd: 0.050,
    holdStart: 0.0,
    holdEnd: 0.050,   // Exact 50 ms loop snap compression
    climaxEnd: 0.145,
    sustainEnd: 0.480,
    hdrPeak: 2.6,
    onInit(ctx) {
      ctx.data.climaxFired = false;
      ctx.data.refundFired = false;
      ctx.data.isKill = explicitKill;
      ctx.data.facets = initFacets;
      ctx.data.baseStacks = curStacks;

      // Beat 1 & Beat 4 (+AD refund): Coiling Mobius spark at weapon_tip / chest halo
      ctx.data.mobiusSigil = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: '#5FD35F',
        secondary: '#123818',
        core: '#D4FFCC',
        spinDir: 2.8,
      });

      // Beat 3-5: Dark #123818 backing loop ribbon around target chest (bloom-off legibility)
      ctx.data.loopBack = ctx.mesh('ribbon', 'arcRibbon', {
        outer: '#123818',
        mid: '#123818',
        hot: '#5FD35F',
        scrollSpeed: 3.4,
        hdrBoost: 0.95,
        additive: false,
      });

      // Beat 3-5: Closed circular emerald metric-ribbon whipping around target chest (2.6x peak)
      ctx.data.loopRibbon = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: '#123818',
        mid: '#5FD35F',
        hot: '#D4FFCC',
        scrollSpeed: 5.2,
        hdrBoost: 2.6,
        additive: true,
      });

      // Beat 3-5: Depth-faded ground reflection disc with curl-flowmap advection
      ctx.data.groundDisc = ctx.mesh('vortex', 'polarRing', {
        outer: '#123818',
        mid: '#5FD35F',
        inner: '#7EE07E',
        hot: '#D4FFCC',
        swirlTwist: 2.2,
        spinSpeed: 2.4,
        radialSpeed: 0.35,
        flowStrength: 0.16,
        serration: 0.18,
        hdrBoost: 1.5,
        additive: false,
      });

      // Beat 2-4: Dynamic spline trail connecting weapon_tip -> target orbit -> chest return
      ctx.data.splineTrail = ctx.trail({
        outer: '#123818',
        mid: '#5FD35F',
        hot: '#D4FFCC',
        scrollSpeed: 4.5,
        hdrBoost: 2.5,
        additive: true,
      });

      // Beat 4 (Kill Hit): Bright 2.8x #D4FFCC permanent-AD stack orb racing back to chest
      ctx.data.adOrb = ctx.mesh('solid', 'icosahedron', {
        dark: '#123818',
        mid: '#5FD35F',
        core: '#D4FFCC',
        fresnelPower: 1.8,
        contactWidth: 0.45,
        hdrBoost: 2.8,
        additive: true,
      });
      if (ctx.data.adOrb) ctx.data.adOrb.setVisible(false);

      // Instanced emerald feedback-loop chevrons (outgoing upper spline + kill orbiting facets)
      ctx.data.loopChevs = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: loopNodes,
        life: 0.90,
        colorA: '#5FD35F',
        colorB: '#D4FFCC',
        hdr: 2.2,
      });

      // Beat 5: 8 rising lime-emerald sparks (g = +2.0 upward buoyancy)
      _posObj.x = tx0;
      _posObj.y = ty0 * 0.65;
      _posObj.z = tz0;
      ctx.data.sparks = ctx.burstInstanced('glint', {
        origin: _posObj,
        count: isLite ? 5 : 8,
        delay: 0.46,
        life: 0.42,
        spreadRadius: 0.48,
        speedMin: 0.7,
        speedMax: 1.9,
        upMin: 1.3,
        upMax: 2.7,
        gravity: -2.0, // Upward buoyancy g = +2.0
        drag: 1.9,
        floorClamp: false,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: '#D4FFCC',
        colorB: '#5FD35F',
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      // Live-resolve caster weapon_tip & chest sockets + target chest
      let ox = ox0;
      let oy = oy0;
      let oz = oz0;
      let cx = ox0;
      let cy = 0.98;
      let cz = oz0;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'weapon_tip', _v0);
        ox = _v0.x;
        oy = _v0.y;
        oz = _v0.z;
        k.socketPos(sid, 'chest', _v1);
        cx = _v1.x;
        cy = _v1.y;
        cz = _v1.z;
      }

      let tx = tx0;
      let ty = ty0;
      let tz = tz0;
      if (tid != null && k.ent(tid)) {
        k.socketPos(tid, 'chest', _v2);
        tx = _v2.x;
        ty = _v2.y;
        tz = _v2.z;
      }

      // Live kill-stack detection (within first 160 ms of Q impact)
      if (!ctx.data.isKill && sid != null && t <= 0.16 && dt > 0) {
        const liveStacks = readGrowthStackCount(k, sid);
        if (liveStacks > ctx.data.baseStacks) {
          ctx.data.isKill = true;
          ctx.data.facets = Math.max(1, Math.min(3, liveStacks - ctx.data.baseStacks));
          lastGrowthStacks.set(sid, liveStacks);
        }
      }

      const isKill = ctx.data.isKill;
      const facets = ctx.data.facets;

      // Re-arm climax cues on reverse scrub
      if (t < 0.050) {
        ctx.data.climaxFired = false;
      } else if (!ctx.data.climaxFired && dt > 0) {
        ctx.data.climaxFired = true;
        k.lightWorld(tx, ty + 0.35, tz, 0x5fd35f, 8.5, 0.22);
        k.bloomPulse(0.42, 0.14);
        resetImpOpts(tx, ty, tz);
        _impOpts.dur = 0.22;
        _impOpts.washA = '#5FD35F';
        _impOpts.washB = '#D4FFCC';
        _impOpts.shockwave = 0.16;
        _impOpts.shockDur = 0.20;
        _impOpts.flash = 0.14;
        k.impactPost(_impOpts);
      }

      // Re-arm kill +AD / 50% CD refund flash on chest arrival
      if (t < 0.42) {
        ctx.data.refundFired = false;
      } else if (isKill && !ctx.data.refundFired && dt > 0) {
        ctx.data.refundFired = true;
        if (sid != null) k.pulseRim(sid, 0xd4ffcc, 1.45, 0.28);
        k.lightWorld(cx, cy + 0.35, cz, 0x5fd35f, 7.2, 0.22);
        k.bloomPulse(0.38, 0.12);
      }

      // Compute loop Bezier control points (upper outgoing arc + lower return arc)
      const dx = tx - ox;
      const dz = tz - oz;
      const horiz = Math.max(0.1, Math.hypot(dx, dz));
      const perpX = -dz / horiz;
      const perpZ = dx / horiz;
      const bow = Math.min(1.35, Math.max(0.42, horiz * 0.24));

      const outCtrlX = (ox + tx) * 0.5 + perpX * bow;
      const outCtrlY = Math.max(oy, ty) + 0.55;
      const outCtrlZ = (oz + tz) * 0.5 + perpZ * bow;

      const retCtrlX = (tx + cx) * 0.5 - perpX * bow * 0.85;
      const retCtrlY = Math.max(0.32, Math.min(cy, ty) - 0.12);
      const retCtrlZ = (tz + cz) * 0.5 - perpZ * bow * 0.85;

      const {
        mobiusSigil,
        loopBack,
        loopRibbon,
        groundDisc,
        splineTrail,
        adOrb,
        loopChevs,
      } = ctx.data;

      // Beat 1 Mobius coil at weapon_tip OR Beat 4-5 +AD rising chevron halo at Growth chest
      if (mobiusSigil) {
        const preEnv = pulseEnvelope(t, 0.0, 0.025, 0.050, 0.11);
        const postEnv = isKill ? pulseEnvelope(t, 0.40, 0.46, 0.58, 0.84) : 0;
        if (postEnv > preEnv && postEnv > 0.01) {
          const lift = remap(t, 0.40, 0.84) * 0.85;
          mobiusSigil
            .setVisible(true)
            .setPos(cx, cy + lift, cz)
            .setRot(-HALF_PI, 0, t * 4.5)
            .setScale(lerp(0.65, 1.35, easeOutExpo(remap(t, 0.40, 0.55))))
            .setOpacity(postEnv * 0.95)
            .setTime(t);
        } else if (preEnv > 0.01) {
          const s = 0.58 * (0.7 + 0.4 * preEnv - 0.22 * beats.holdDip);
          mobiusSigil
            .setVisible(true)
            .setPos(ox, oy, oz)
            .setRot(-HALF_PI, 0, t * 6.0)
            .setScale(s)
            .setOpacity(preEnv * 0.95)
            .setTime(t);
        } else {
          mobiusSigil.setVisible(false);
        }
      }

      // Beat 3-5: Closed circular emerald metric-ribbon orbiting target chest
      const orbitVis = t >= 0.045 && t < 0.88;
      const orbitAlpha = orbitVis
        ? smoothstep(0.045, 0.075, t) * (1.0 - smoothstep(0.50, 0.88, t))
        : 0;
      const orbitSpin = easeOutCubic(remap(t, 0.05, 0.48)) * TWO_PI + t * 1.4;
      const orbitR = lerp(0.55, 1.18, easeOutExpo(remap(t, 0.05, 0.16))) * (1.0 + 0.12 * beats.climax);

      if (loopBack) {
        loopBack.setVisible(orbitAlpha > 0.01);
        if (orbitAlpha > 0.01) {
          loopBack
            .setPos(tx, ty - 0.04, tz)
            .setRot(0.28, orbitSpin, -0.18)
            .setScale(orbitR * 1.04, 1.0, orbitR * 1.04)
            .setOpacity(orbitAlpha * 0.74)
            .setDissolve(beats.aftermath)
            .setTime(t);
        }
      }

      if (loopRibbon) {
        loopRibbon.setVisible(orbitAlpha > 0.01);
        if (orbitAlpha > 0.01) {
          loopRibbon
            .setPos(tx, ty, tz)
            .setRot(0.26, orbitSpin + 0.35, 0.22)
            .setScale(orbitR, 1.08, orbitR)
            .setOpacity(orbitAlpha * 0.96)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.4, 2.6, beats.climax + beats.sustain * 0.2))
            .setTime(t);
        }
      }

      // Beat 3-5: Ground reflection disc under target
      if (groundDisc) {
        const gAlpha = smoothstep(0.05, 0.09, t) * (1.0 - smoothstep(0.52, 0.90, t));
        groundDisc.setVisible(gAlpha > 0.01);
        if (gAlpha > 0.01) {
          const gs = lerp(0.5, 1.38, easeOutExpo(remap(t, 0.05, 0.22)));
          groundDisc
            .setPos(tx, 0.06, tz)
            .setRot(0, orbitSpin * 0.3, 0)
            .setScale(gs, 1.0, gs)
            .setOpacity(gAlpha * 0.82)
            .setDissolve(beats.aftermath * 0.92)
            .setHdr(lerp(1.0, 2.1, beats.climax))
            .setTime(t);
        }
      }

      // Beat 2-5: Parametric scrub-safe dynamic spline trail
      if (splineTrail) {
        const trailAlpha = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.52, 0.88, t));
        if (trailAlpha <= 0.01) {
          splineTrail.setVisible(false);
        } else {
          const steps = isLite ? 7 : 10;
          if (isKill && t >= 0.10) {
            // Return spline whipping permanent-AD stack orb back into Growth's chest
            const retHead = easeOutCubic(remap(t, 0.10, 0.44));
            const retTail = Math.max(0, retHead - 0.52);
            evalQuadBezier(tx, ty, tz, retCtrlX, retCtrlY, retCtrlZ, cx, cy, cz, retTail, _v3);
            splineTrail.reset(_v3);
            for (let i = 1; i <= steps; i += 1) {
              const u = lerp(retTail, retHead, i / steps);
              evalQuadBezier(tx, ty, tz, retCtrlX, retCtrlY, retCtrlZ, cx, cy, cz, u, _v3);
              splineTrail.push(_v3, ctx.cameraPos, 0.26);
            }
            splineTrail.setHdr(lerp(1.8, 2.8, pulseEnvelope(t, 0.10, 0.22, 0.36, 0.56)));
          } else {
            // Outgoing emerald feedback loop spline from weapon_tip -> target chest
            const headU = easeOutExpo(remap(t, 0.0, 0.11));
            const tailU = smoothstep(0.18, 0.65, t) * 0.85;
            evalQuadBezier(ox, oy, oz, outCtrlX, outCtrlY, outCtrlZ, tx, ty, tz, tailU, _v3);
            splineTrail.reset(_v3);
            for (let i = 1; i <= steps; i += 1) {
              const u = lerp(tailU, headU, i / steps);
              evalQuadBezier(ox, oy, oz, outCtrlX, outCtrlY, outCtrlZ, tx, ty, tz, u, _v3);
              splineTrail.push(_v3, ctx.cameraPos, 0.22);
            }
            splineTrail.setHdr(lerp(1.3, 2.6, beats.climax));
          }
          splineTrail
            .setVisible(true)
            .setOpacity(trailAlpha * 0.94)
            .setDissolve(beats.aftermath)
            .setTime(t);
        }
      }

      // Beat 4 (Kill Hit): 2.8x #D4FFCC permanent-AD stack orb racing back along lower spline
      let orbX = tx;
      let orbY = ty;
      let orbZ = tz;
      const orbActive = isKill && t >= 0.095 && t <= 0.48;
      if (adOrb) {
        adOrb.setVisible(orbActive);
        if (orbActive) {
          const orbU = easeOutCubic(remap(t, 0.10, 0.44));
          evalQuadBezier(tx, ty, tz, retCtrlX, retCtrlY, retCtrlZ, cx, cy, cz, orbU, _v3);
          orbX = _v3.x;
          orbY = _v3.y;
          orbZ = _v3.z;
          const orbPop = pulseEnvelope(t, 0.095, 0.14, 0.40, 0.48);
          const orbS = (0.34 + 0.05 * facets) * (0.45 + 0.65 * orbPop);
          adOrb
            .setPos(orbX, orbY, orbZ)
            .setRot(t * 7.5, t * 9.0, 0)
            .setScale(orbS)
            .setOpacity(orbPop)
            .setHdr(2.8)
            .setTime(t);
        }
      }

      // Instanced spline chevrons + kill orbiting AD facets (1..3)
      if (loopChevs) {
        const splineN = loopNodes - 3;
        const chevAlpha = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.45, 0.85, t));
        for (let i = 0; i < splineN; i += 1) {
          const frac = (i + 0.5) / splineN;
          const flowU = (frac + t * 2.2) % 1.0;
          const isReturn = (i & 1) === 1 && t >= 0.08;
          if (isReturn) {
            evalQuadBezier(tx, ty, tz, retCtrlX, retCtrlY, retCtrlZ, cx, cy, cz, flowU, _v3);
          } else {
            evalQuadBezier(ox, oy, oz, outCtrlX, outCtrlY, outCtrlZ, tx, ty, tz, flowU, _v3);
          }
          const env = Math.sin(flowU * Math.PI) * chevAlpha;
          const s = env > 0.02 ? (0.14 * env) : 0;
          const colHex = (i & 1) ? 0xd4ffcc : 0x5fd35f;
          loopChevs.setInstance(
            i,
            _v3.x, _v3.y, _v3.z,
            0.3, Math.atan2(dx, dz) + t * 2.0, 0,
            s * 0.8, s * 1.4, s * 0.6,
            colHex,
            lerp(1.4, 2.5, beats.climax),
          );
        }

        // Last 3 slots reserved for 1-3 orbiting permanent-AD facets around the returning orb
        for (let f = 0; f < 3; f += 1) {
          const idx = splineN + f;
          if (!orbActive || f >= facets) {
            loopChevs.setInstance(idx, orbX, orbY, orbZ, 0, 0, 0, 0, 0, 0, 0x5fd35f, 1.0);
          } else {
            const ang = (f / facets) * TWO_PI + t * 11.0;
            const r = 0.34;
            const px = orbX + Math.cos(ang) * r;
            const py = orbY + Math.sin(ang * 1.5) * 0.14;
            const pz = orbZ + Math.sin(ang) * r;
            loopChevs.setInstance(
              idx,
              px, py, pz,
              t * 6.0, ang, t * 4.0,
              0.14, 0.24, 0.12,
              0xd4ffcc,
              2.8,
            );
          }
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// W — Track & Tag (projectile, 800 px, 1800 px/s, 70 px) | Topology: Linear Rail
// Neon-orange UTM tracking-pixel dart + tall rotating 3D beacon-tag spire (6000 ms)
// ---------------------------------------------------------------------------
function spawnWMissSparkles(k, wx, wy, wz) {
  if (!k || !k.spawnEffect) return;
  k.spawnEffect({
    dur: 0.38,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.18,
    hdrPeak: 2.0,
    onInit(ctx) {
      _posObj.x = wx;
      _posObj.y = wy;
      _posObj.z = wz;
      ctx.data.sparkles = ctx.burstInstanced('glint', {
        origin: _posObj,
        count: k.lite ? 5 : 8,
        delay: 0.0,
        life: 0.35,
        spreadRadius: 0.26,
        speedMin: 0.6,
        speedMax: 1.8,
        upMin: 0.7,
        upMax: 1.7,
        gravity: -1.0, // Drifting upward UTM sparkles g = +1.0
        drag: 2.2,
        floorClamp: false,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: '#FFF5D6',
        colorB: '#FF8A1F',
        hdr: 2.0,
      });
    },
  });
}

/**
 * Spawns the persistent 6000 ms rotating 3D Tracked beacon-tag spire (0.85 m above head)
 * + 3000 ms downward Spotted radar-pulse ring + vertical barcode-scan hit climax.
 */
function spawnTrackedSpire(k, sid, victimId, hitX, hitY, hitZ, withBarcodeFlash = true) {
  if (!k || !k.spawnEffect) return null;
  const isLite = !!k.lite;
  const key = victimId != null ? String(victimId) : `${Math.round(hitX * 10)}_${Math.round(hitZ * 10)}`;

  // Replace existing Tracked spire on same victim cleanly
  const prev = activeTrackedSpires.get(key);
  if (prev && prev.handle && prev.handle.isAlive()) {
    prev.handle.stop();
  }

  const spireRec = {
    handle: null,
    sid,
    victimId,
    wx: hitX,
    wz: hitZ,
  };

  const finCount = isLite ? 3 : 4;

  spireRec.handle = k.spawnEffect({
    dur: 6.35,         // 6000 ms Tracked + 350 ms fold-inward dissolve
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.018,
    climaxEnd: 0.14,
    sustainEnd: 6.00,  // Full 6000 ms Tracked persistence
    hdrPeak: 2.5,
    onInit(ctx) {
      ctx.data.flashFired = false;

      // Vertical 2.5x #FFF5D6 barcode-scan flash snapping across target on hit
      if (withBarcodeFlash) {
        ctx.data.scanBeam = ctx.mesh('beam', 'beam', {
          dark: '#3B1E05',
          mid: '#FF8A1F',
          core: '#FFF5D6',
          scrollSpeed: 6.0,
          contactWidth: 0.55,
          hdrBoost: 2.5,
          additive: true,
        });

        ctx.data.scanCollar = ctx.mesh('ribbon', 'muzzleRing', {
          outer: '#3B1E05',
          mid: '#FF8A1F',
          hot: '#FFF5D6',
          scrollSpeed: 4.8,
          hdrBoost: 2.4,
          additive: true,
        });

        _posObj.x = hitX;
        _posObj.y = hitY;
        _posObj.z = hitZ;
        ctx.data.hitSparks = ctx.burstInstanced('glint', {
          origin: _posObj,
          count: isLite ? 5 : 10,
          delay: 0.0,
          life: 0.36,
          spreadRadius: 0.32,
          speedMin: 1.4,
          speedMax: 3.4,
          upMin: 0.9,
          upMax: 2.4,
          gravity: -1.0,
          drag: 2.4,
          floorClamp: false,
          scaleMin: 0.12,
          scaleMax: 0.24,
          colorA: '#FFF5D6',
          colorB: '#FF8A1F',
          hdr: 2.4,
        });
      }

      // Tall rotating 3D beacon-tag spire (mounted 0.85 m above victim head socket)
      ctx.data.spireCore = ctx.mesh('solid', 'dropMonolith', {
        dark: '#3B1E05',
        mid: '#FF8A1F',
        core: '#FFF5D6',
        fresnelPower: 2.0,
        contactWidth: 0.45,
        hdrBoost: 1.95,
      });

      // Overhead spinning #FF8A1F UTM reticle sigil
      ctx.data.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FF8A1F',
        secondary: '#3B1E05',
        core: '#FFF5D6',
        spinDir: 1.8,
      });

      // Downward Spotted radar-pulse ring (active for first 3000 ms)
      ctx.data.spottedRing = ctx.mesh('vortex', 'polarRing', {
        outer: '#3B1E05',
        mid: '#FF8A1F',
        inner: '#FFB347',
        hot: '#FFF5D6',
        swirlTwist: 1.2,
        spinSpeed: 2.0,
        radialSpeed: -0.65,
        flowStrength: 0.12,
        serration: 0.14,
        hdrBoost: 1.65,
        additive: false,
      });

      // 4 rotating 3D UTM barcode reticle fins around the overhead spire
      ctx.data.utmFins = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: finCount,
        life: 6.35,
        colorA: '#FF8A1F',
        colorB: '#FFF5D6',
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      let vx = hitX;
      let vy = hitY;
      let vz = hitZ;
      let headY = 1.65;

      if (victimId != null && k.ent(victimId)) {
        const ve = k.ent(victimId);
        if (ve.dead) {
          if (spireRec.handle && spireRec.handle.isAlive()) spireRec.handle.stop();
          return;
        }
        k.socketPos(victimId, 'chest', _v0);
        vx = _v0.x;
        vy = _v0.y;
        vz = _v0.z;
        k.socketPos(victimId, 'head', _v1);
        headY = _v1.y;
        spireRec.wx = vx;
        spireRec.wz = vz;
      }

      // Climax barcode-scan impulse (re-armable on reverse scrub)
      if (withBarcodeFlash) {
        if (t < 0.015) {
          ctx.data.flashFired = false;
        } else if (!ctx.data.flashFired && dt > 0) {
          ctx.data.flashFired = true;
          k.lightWorld(vx, vy + 0.6, vz, 0xff8a1f, 9.0, 0.28);
          k.bloomPulse(0.44, 0.16);
          resetImpOpts(vx, vy, vz);
          _impOpts.dur = 0.24;
          _impOpts.washA = '#FF8A1F';
          _impOpts.washB = '#FFF5D6';
          _impOpts.shockwave = 0.22;
          _impOpts.shockDur = 0.22;
          _impOpts.flash = 0.18;
          k.impactPost(_impOpts);
        }
      }

      const {
        scanBeam,
        scanCollar,
        spireCore,
        reticle,
        spottedRing,
        utmFins,
      } = ctx.data;

      // Vertical barcode-scan flash snapping across target [0..260 ms]
      if (scanBeam) {
        const bEnv = pulseEnvelope(t, 0.0, 0.025, 0.075, 0.26);
        scanBeam.setVisible(bEnv > 0.01);
        if (bEnv > 0.01) {
          const w = lerp(0.55, 0.18, remap(t, 0.0, 0.26));
          orientBeam(scanBeam, vx, 0.05, vz, vx, headY + 1.65, vz, w);
          scanBeam
            .setOpacity(bEnv * 0.96)
            .setProgress(easeOutExpo(remap(t, 0.0, 0.07)))
            .setDissolve(smoothstep(0.10, 0.26, t))
            .setHdr(2.5)
            .setTime(t);
        }
      }

      if (scanCollar) {
        const cEnv = pulseEnvelope(t, 0.0, 0.03, 0.08, 0.28);
        scanCollar.setVisible(cEnv > 0.01);
        if (cEnv > 0.01) {
          const scanY = lerp(0.22, headY + 0.9, easeOutCubic(remap(t, 0.0, 0.22)));
          const r = lerp(0.42, 1.05, easeOutExpo(remap(t, 0.0, 0.20)));
          scanCollar
            .setPos(vx, scanY, vz)
            .setRot(HALF_PI, 0, t * 6.0)
            .setScale(r, r, 0.35)
            .setOpacity(cEnv * 0.94)
            .setDissolve(smoothstep(0.12, 0.28, t))
            .setHdr(2.5)
            .setTime(t);
        }
      }

      // Spire mount position: 0.85 m above target head socket
      const foldIn = 1.0 - smoothstep(6.00, 6.35, t);
      const popIn = easeOutBack(remap(t, 0.0, 0.16));
      const spireScale = Math.max(0.001, popIn * foldIn);
      const bob = Math.sin(t * 3.8) * 0.06;
      const spireY = headY + 0.85 + bob;
      const dissolve = smoothstep(6.00, 6.35, t);
      const urgentPulse = 1.0 + 0.14 * Math.sin(t * 7.0);

      if (spireCore) {
        spireCore.setVisible(foldIn > 0.01);
        if (foldIn > 0.01) {
          // Inverted slim obelisk beacon pointing cleanly down at target head
          spireCore
            .setPos(vx, spireY + 0.52 * spireScale, vz)
            .setRot(Math.PI, t * 2.2, 0)
            .setScale(0.24 * spireScale, 0.48 * spireScale, 0.24 * spireScale)
            .setOpacity(foldIn * 0.95)
            .setDissolve(dissolve)
            .setHdr(lerp(1.55, 2.5, beats.climax) * urgentPulse)
            .setTime(t);
        }
      }

      if (reticle) {
        reticle.setVisible(foldIn > 0.01);
        if (foldIn > 0.01) {
          const rs = 0.82 * spireScale * urgentPulse;
          reticle
            .setPos(vx, spireY, vz)
            .setRot(-HALF_PI, 0, t * 2.6)
            .setScale(rs)
            .setOpacity(foldIn * 0.94)
            .setTime(t);
        }
      }

      // 3000 ms downward Spotted radar-pulse ring at feet
      if (spottedRing) {
        const spotAlpha = smoothstep(0.02, 0.12, t) * (1.0 - smoothstep(2.75, 3.02, t));
        spottedRing.setVisible(spotAlpha > 0.01);
        if (spotAlpha > 0.01) {
          const pulseCycle = (t * 1.25) % 1.0;
          const sr = lerp(0.55, 1.35, easeOutCubic(pulseCycle));
          const ringFade = Math.sin(pulseCycle * Math.PI);
          spottedRing
            .setPos(vx, 0.07, vz)
            .setRot(0, -t * 1.8, 0)
            .setScale(sr, 1.0, sr)
            .setOpacity(spotAlpha * (0.45 + 0.45 * ringFade))
            .setDissolve(smoothstep(2.75, 3.02, t))
            .setHdr(1.7)
            .setTime(t);
        }
      }

      // 4 rotating 3D UTM reticle fins around overhead beacon spire
      if (utmFins) {
        for (let i = 0; i < finCount; i += 1) {
          if (foldIn <= 0.01) {
            utmFins.setInstance(i, vx, spireY, vz, 0, 0, 0, 0, 0, 0, 0xff8a1f, 1.0);
            continue;
          }
          const ang = (i / finCount) * TWO_PI + t * 2.8;
          const r = 0.34 * spireScale * urgentPulse;
          const fx = vx + Math.cos(ang) * r;
          const fz = vz + Math.sin(ang) * r;
          const colHex = (i & 1) ? 0xfff5d6 : 0xff8a1f;
          utmFins.setInstance(
            i,
            fx, spireY + 0.12, fz,
            0, -ang + HALF_PI, 0.22,
            0.05 * spireScale, 0.28 * spireScale, 0.14 * spireScale,
            colHex,
            (i & 1) ? 2.3 : 1.75,
          );
        }
      }
    },
    onDispose() {
      if (activeTrackedSpires.get(key) === spireRec) {
        activeTrackedSpires.delete(key);
      }
    },
  });

  capMap(activeTrackedSpires);
  activeTrackedSpires.set(key, spireRec);
  return spireRec;
}

function wCast(k, m) {
  if (!k || !k.spawnEffect || !m) return false;
  const sid = m.sid != null ? m.sid : null;
  const isLite = !!k.lite;

  // Hit event: stop flying UTM dart and snap vertical barcode flash + 6000 ms Tracked spire
  if (m.k === 'hit') {
    const dart = sid != null ? activeTagDarts.get(sid) : null;
    if (dart) {
      dart.hitLock = true;
      if (dart.handle && dart.handle.isAlive()) dart.handle.stop();
      activeTagDarts.delete(sid);
    }

    const victimId = m.id != null ? m.id : (m.tid != null ? m.tid : null);
    let hx = dart ? dart.headX : 0;
    let hy = dart ? dart.headY : 0.92;
    let hz = dart ? dart.headZ : 0;
    if (victimId != null && k.ent(victimId)) {
      k.socketPos(victimId, 'chest', _v0);
      hx = _v0.x;
      hy = _v0.y;
      hz = _v0.z;
    } else if (fin(m.x, m.y)) {
      hx = m.x * S;
      hz = m.y * S;
    }

    spawnTrackedSpire(k, sid, victimId, hx, hy, hz, true);
    return true;
  }

  // Primary W projectile launch
  if (m.k !== 'proj' || !fin(m.x, m.y, m.dx, m.dy)) return false;

  const rangeSim = m.range || 800;
  const speedSim = m.speed || 1800;
  const widthSim = m.width || 70;
  const rangeW = rangeSim * S;
  const widthW = widthSim * S;
  const dx = m.dx;
  const dz = m.dy;
  const lenD = Math.hypot(dx, dz) || 1;
  const ndx = dx / lenD;
  const ndz = dz / lenD;
  const yaw = Math.atan2(ndx, ndz);

  const holdDur = 0.045; // Exact 45 ms barcode-scanner trigger hold
  const flightDur = Math.max(0.18, Math.min(0.50, rangeSim / speedSim));
  const totalDur = holdDur + flightDur + 0.35;

  let ox0 = m.x * S;
  let oy0 = 0.92;
  let oz0 = m.y * S;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
    ox0 = _v0.x;
    oy0 = _v0.y;
    oz0 = _v0.z;
  }

  // Beat 2: Authoritative 800 x 70 px laser-scanner corridor telegraph
  k.line(m.x, m.y, ndx, ndz, rangeSim, widthSim, 0xff8a1f, Math.min(0.45, holdDur + flightDur), 0.22);

  // Beat 1: handheld barcode-scanner snap + orange rim pulse
  if (sid != null) {
    k.recoil(sid, 'w', 0.5);
    k.pulseRim(sid, 0xff8a1f, 1.1, 0.20);
    const prevDart = activeTagDarts.get(sid);
    if (prevDart && prevDart.handle && prevDart.handle.isAlive()) {
      prevDart.handle.stop();
    }
  }

  const dartRec = {
    handle: null,
    headX: ox0,
    headY: oy0,
    headZ: oz0,
    hitLock: false,
  };

  // 3 barcode collar fins + margin UTM ticks along corridor
  const tickCount = isLite ? 6 : 10;
  const instTotal = 3 + tickCount;

  dartRec.handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.030,
    telegraphEnd: holdDur,
    holdStart: 0.0,
    holdEnd: holdDur,     // Exact 45 ms scanner trigger hold
    climaxEnd: holdDur + 0.09,
    sustainEnd: holdDur + flightDur,
    hdrPeak: 2.5,
    onInit(ctx) {
      ctx.data.launchFired = false;

      // Beat 1: Orange crosshair barcode-scanner pinch at weapon_tip
      ctx.data.scannerReticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FF8A1F',
        secondary: '#3B1E05',
        core: '#FFF5D6',
        spinDir: 3.0,
      });

      // Beat 2: Floor laser-scanner rail along 800 x 70 px corridor
      if (!isLite) {
        ctx.data.corridorRail = ctx.mesh('beam', 'beam', {
          dark: '#3B1E05',
          mid: '#FF8A1F',
          core: '#FFF5D6',
          scrollSpeed: 5.0,
          contactWidth: 0.45,
          hdrBoost: 1.5,
          additive: true,
        });
      }

      // Beat 3-4: Collimated neon-orange UTM tracking-pixel dart core
      ctx.data.dartBeam = ctx.mesh('beam', 'beam', {
        dark: '#3B1E05',
        mid: '#FF8A1F',
        core: '#FFF5D6',
        scrollSpeed: 6.5,
        contactWidth: 0.4,
        hdrBoost: 2.4,
        additive: true,
      });

      // Dart nose bracket frame (3D barcode scanner head)
      ctx.data.dartHead = ctx.mesh('solid', 'cageFrame', {
        dark: '#3B1E05',
        mid: '#FF8A1F',
        core: '#FFF5D6',
        fresnelPower: 1.9,
        contactWidth: 0.35,
        hdrBoost: 2.2,
      });

      // Dynamic ribbon trail behind flying UTM dart
      ctx.data.dartTrail = ctx.trail({
        outer: '#3B1E05',
        mid: '#FF8A1F',
        hot: '#FFF5D6',
        scrollSpeed: 5.5,
        hdrBoost: 2.2,
        additive: true,
      });

      // 3 rotating barcode collar fins + corridor UTM margin ticks
      ctx.data.barcodes = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: instTotal,
        life: totalDur,
        colorA: '#FF8A1F',
        colorB: '#FFF5D6',
        hdr: 2.0,
      });

      // Beat 5 (max-range miss): 8 drifting orange UTM sparkles (g = +1.0)
      _posObj.x = ox0 + ndx * rangeW;
      _posObj.y = oy0;
      _posObj.z = oz0 + ndz * rangeW;
      ctx.data.missSparkles = ctx.burstInstanced('glint', {
        origin: _posObj,
        count: isLite ? 5 : 8,
        delay: holdDur + flightDur,
        life: 0.34,
        spreadRadius: 0.28,
        speedMin: 0.6,
        speedMax: 1.9,
        upMin: 0.7,
        upMax: 1.8,
        gravity: -1.0, // Upward drifting UTM sparkles g = +1.0
        drag: 2.1,
        floorClamp: false,
        scaleMin: 0.12,
        scaleMax: 0.23,
        colorA: '#FFF5D6',
        colorB: '#FF8A1F',
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      let ax = ox0;
      let ay = oy0;
      let az = oz0;
      if (t < holdDur && sid != null && k.ent(sid)) {
        k.socketPos(sid, 'weapon_tip', _v0);
        ax = _v0.x;
        ay = _v0.y;
        az = _v0.z;
      }

      if (t < holdDur) {
        ctx.data.launchFired = false;
      } else if (!ctx.data.launchFired && dt > 0) {
        ctx.data.launchFired = true;
        k.lightWorld(ax, ay + 0.2, az, 0xff8a1f, 6.0, 0.14);
      }

      const flightU = clamp01((t - holdDur) / flightDur);
      const travel = flightU * rangeW;
      const hx = ox0 + ndx * travel;
      const hy = oy0;
      const hz = oz0 + ndz * travel;
      dartRec.headX = hx;
      dartRec.headY = hy;
      dartRec.headZ = hz;

      const inFlight = t >= holdDur && t < (holdDur + flightDur + 0.04);
      const endFade = 1.0 - smoothstep(holdDur + flightDur - 0.04, holdDur + flightDur + 0.04, t);

      const {
        scannerReticle,
        corridorRail,
        dartBeam,
        dartHead,
        dartTrail,
        barcodes,
      } = ctx.data;

      // Beat 1: 0-45 ms scanner trigger crosshair pinch at weapon_tip
      if (scannerReticle) {
        const sEnv = pulseEnvelope(t, 0.0, 0.025, holdDur, holdDur + 0.09);
        scannerReticle.setVisible(sEnv > 0.01);
        if (sEnv > 0.01) {
          const s = 0.62 * (0.75 + 0.35 * sEnv - 0.24 * beats.holdDip);
          scannerReticle
            .setPos(ax, ay, az)
            .setRot(0, yaw, t * 5.0)
            .setScale(s)
            .setOpacity(sEnv * 0.95)
            .setTime(t);
        }
      }

      // Beat 2: Faint laser-scanner floor corridor
      if (corridorRail) {
        const railAlpha = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(holdDur + flightDur * 0.5, holdDur + flightDur, t));
        corridorRail.setVisible(railAlpha > 0.01);
        if (railAlpha > 0.01) {
          orientBeam(
            corridorRail,
            ox0, 0.08, oz0,
            ox0 + ndx * rangeW, 0.08, oz0 + ndz * rangeW,
            widthW * 0.72,
          );
          corridorRail
            .setOpacity(railAlpha * 0.34)
            .setProgress(1.0)
            .setDissolve(smoothstep(holdDur + flightDur * 0.6, holdDur + flightDur, t))
            .setHdr(1.45)
            .setTime(t);
        }
      }

      // Beat 3-4: Collimated UTM tracking-pixel dart core + 3D scanner head
      const dartLen = Math.min(1.65, 0.55 + travel * 0.45);
      const tailX = hx - ndx * dartLen;
      const tailZ = hz - ndz * dartLen;

      if (dartBeam) {
        dartBeam.setVisible(inFlight && endFade > 0.01);
        if (inFlight && endFade > 0.01) {
          orientBeam(dartBeam, tailX, hy, tailZ, hx, hy, hz, 0.52);
          dartBeam
            .setOpacity(endFade * 0.96)
            .setProgress(1.0)
            .setDissolve(1.0 - endFade)
            .setHdr(lerp(1.9, 2.5, beats.climax))
            .setTime(t);
        }
      }

      if (dartHead) {
        dartHead.setVisible(inFlight && endFade > 0.01);
        if (inFlight && endFade > 0.01) {
          dartHead
            .setPos(hx, hy - 0.14, hz)
            .setRot(0, yaw, t * 7.5)
            .setScale(0.28 * endFade, 0.28 * endFade, 0.42 * endFade)
            .setOpacity(endFade * 0.94)
            .setHdr(2.2)
            .setTime(t);
        }
      }

      // Scrub-safe ribbon trail behind UTM dart
      if (dartTrail) {
        const trailFade = smoothstep(holdDur, holdDur + 0.02, t) * (1.0 - smoothstep(holdDur + flightDur, holdDur + flightDur + 0.18, t));
        if (trailFade <= 0.01) {
          dartTrail.setVisible(false);
        } else {
          const tSteps = isLite ? 6 : 8;
          const tailDist = Math.max(0, travel - Math.min(2.6, rangeW * 0.35));
          _v2.set(ox0 + ndx * tailDist, hy, oz0 + ndz * tailDist);
          dartTrail.reset(_v2);
          for (let i = 1; i <= tSteps; i += 1) {
            const d = lerp(tailDist, travel, i / tSteps);
            _v2.set(ox0 + ndx * d, hy, oz0 + ndz * d);
            dartTrail.push(_v2, ctx.cameraPos, 0.24);
          }
          dartTrail
            .setVisible(true)
            .setOpacity(trailFade * 0.92)
            .setDissolve(smoothstep(holdDur + flightDur, holdDur + flightDur + 0.18, t))
            .setHdr(2.2)
            .setTime(t);
        }
      }

      // 3 rotating barcode collar fins on dart shaft + UTM margin ticks along corridor
      if (barcodes) {
        const perpX = -ndz;
        const perpZ = ndx;

        // Slots 0..2: 3 barcode collar fins spaced along dart shaft
        for (let c = 0; c < 3; c += 1) {
          if (!inFlight || endFade <= 0.01) {
            barcodes.setInstance(c, hx, hy, hz, 0, 0, 0, 0, 0, 0, 0xff8a1f, 1.0);
            continue;
          }
          const back = 0.22 + c * 0.34;
          const cx = hx - ndx * back;
          const cz = hz - ndz * back;
          const roll = t * 9.0 + c * 1.047;
          barcodes.setInstance(
            c,
            cx, hy, cz,
            0, yaw, roll,
            0.34 * endFade, 0.055 * endFade, 0.09 * endFade,
            c === 0 ? 0xfff5d6 : 0xff8a1f,
            c === 0 ? 2.4 : 1.9,
          );
        }

        // Slots 3..instTotal-1: faint UTM margin ticks along 800 x 70 px corridor
        const tickAlpha = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(holdDur + flightDur * 0.6, holdDur + flightDur + 0.08, t));
        for (let i = 0; i < tickCount; i += 1) {
          const idx = 3 + i;
          if (tickAlpha <= 0.02) {
            barcodes.setInstance(idx, ox0, 0.08, oz0, 0, 0, 0, 0, 0, 0, 0xff8a1f, 1.0);
            continue;
          }
          const frac = (i + 0.5) / tickCount;
          const sideSign = (i & 1) ? 1 : -1;
          const d = frac * rangeW;
          const px = ox0 + ndx * d + perpX * sideSign * (widthW * 0.48);
          const pz = oz0 + ndz * d + perpZ * sideSign * (widthW * 0.48);
          const s = tickAlpha * 0.9;
          barcodes.setInstance(
            idx,
            px, 0.09, pz,
            0, yaw, 0,
            0.14 * s, 0.03 * s, 0.045 * s,
            0xff8a1f,
            1.4,
          );
        }
      }
    },
    onDispose() {
      if (sid != null && activeTagDarts.get(sid) === dartRec) {
        activeTagDarts.delete(sid);
      }
    },
  });

  if (sid != null) {
    capMap(activeTagDarts);
    activeTagDarts.set(sid, dartRec);
  }
  return true;
}

function wLand(k, m, x, y) {
  if (!k || !k.spawnEffect) return;
  const sid = m && m.sid != null ? m.sid : null;
  const wx = (fin(x) ? x : (fin(m && m.x) ? m.x : 0)) * S;
  const wz = (fin(y) ? y : (fin(m && m.y) ? m.y : 0)) * S;
  const victimId = m && (m.id != null ? m.id : (m.tid != null ? m.tid : null));

  // If explicit miss path, dissolve cleanly with zero beacon planted
  if (m && m.miss === true) {
    spawnWMissSparkles(k, wx, 0.92, wz);
    return;
  }

  // Otherwise (direct lab/test land call with champion target), plant barcode flash + 6000 ms spire
  if (victimId != null || (m && m.hit === true)) {
    let hy = 0.92;
    let hx = wx;
    let hz = wz;
    if (victimId != null && k.ent(victimId)) {
      k.socketPos(victimId, 'chest', _v0);
      hx = _v0.x;
      hy = _v0.y;
      hz = _v0.z;
    }
    spawnTrackedSpire(k, sid, victimId, hx, hy, hz, true);
  } else {
    spawnWMissSparkles(k, wx, 0.92, wz);
  }
}

// ---------------------------------------------------------------------------
// E — Viral Burst (circle, hold 200-1200 ms, 182-338 px) | Topology: Cresting Wave
// Expanding concentric lime-emerald K-factor viral wave + heal siphons + 80% fullMark
// ---------------------------------------------------------------------------
function stopViralCharge(sid) {
  if (sid == null) return null;
  const rec = activeViralCharges.get(sid);
  if (!rec) return null;
  if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
  activeViralCharges.delete(sid);
  return rec;
}

function spawnViralHoldAura(k, m) {
  const sid = m && m.sid != null ? m.sid : null;
  const isLite = !!k.lite;
  const minMs = fin(m && m.minMs) ? m.minMs : 200;
  const maxMs = fin(m && m.maxMs) ? m.maxMs : 1200;
  const maxSec = Math.max(0.25, maxMs / 1000);
  const fullMarkT = maxSec * 0.80; // 80% threshold = 960..1000 ms

  stopViralCharge(sid);

  const mePos = k.me(m || {});
  const ox0 = mePos.x * S;
  const oz0 = mePos.y * S;

  if (sid != null) {
    k.pulseRim(sid, 0x7ee07e, 0.85, 0.35);
  }

  const chargeRec = {
    handle: null,
    startMs: nowMs(),
    minMs,
    maxMs,
    armed: false,
    frac: 0,
  };

  const tickCount = isLite ? 6 : 12;

  chargeRec.handle = k.spawnEffect({
    dur: maxSec + 0.45,
    buildupEnd: maxSec,
    telegraphEnd: maxSec,
    holdStart: maxSec,
    holdEnd: maxSec + 0.05,
    climaxEnd: maxSec + 0.15,
    sustainEnd: maxSec + 0.30,
    hdrPeak: 2.2,
    onInit(ctx) {
      ctx.data.armCueFired = false;

      // Concentric lime-emerald K-factor swelling floor wave (1.82 m -> 3.38 m)
      ctx.data.swellDisc = ctx.mesh('vortex', 'polarRing', {
        outer: '#103318',
        mid: '#7EE07E',
        inner: '#5FD35F',
        hot: '#FFFFFF',
        swirlTwist: 1.8,
        spinSpeed: 1.9,
        radialSpeed: -0.55,
        flowStrength: 0.16,
        serration: 0.16,
        hdrBoost: 1.45,
        additive: false,
      });

      // Crisp SDF K-factor perimeter ring expanding in lockstep with hold fraction
      ctx.data.perimSigil = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: '#7EE07E',
        secondary: '#103318',
        core: '#FFFFFF',
        spinDir: 1.5,
      });

      // Inner fullMark 80% orange-lime arming notch ring (#FF8A1F snap at >= 80%)
      ctx.data.armNotch = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#3B1E05',
        mid: '#FF8A1F',
        hot: '#FFF5D6',
        scrollSpeed: 4.5,
        hdrBoost: 2.3,
        additive: true,
      });
      if (ctx.data.armNotch) ctx.data.armNotch.setVisible(false);

      // Rising K-factor pressure ticks orbiting feet / hand_l compression
      ctx.data.kTicks = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: tickCount,
        life: maxSec + 0.45,
        colorA: '#7EE07E',
        colorB: '#FFFFFF',
        hdr: 1.8,
      });
    },
    onUpdate(t, dt, _beats, ctx) {
      let wx = ox0;
      let wz = oz0;
      let lhX = ox0;
      let lhY = 0.92;
      let lhZ = oz0;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'feet', _v0);
        wx = _v0.x;
        wz = _v0.z;
        k.socketPos(sid, 'hand_l', _v1);
        lhX = _v1.x;
        lhY = _v1.y;
        lhZ = _v1.z;
      }

      const holdU = clamp01(t / maxSec);
      const rNow = lerp(1.82, 3.38, holdU);
      const armed = t >= fullMarkT;
      chargeRec.frac = holdU;
      chargeRec.armed = armed;

      // 80% fullMark orange-lime rim snap cue (re-armable on reverse scrub)
      if (t < fullMarkT) {
        ctx.data.armCueFired = false;
      } else if (!ctx.data.armCueFired && dt > 0) {
        ctx.data.armCueFired = true;
        if (sid != null) k.pulseRim(sid, 0xff8a1f, 1.55, 0.28);
        k.lightWorld(wx, 0.9, wz, 0xff8a1f, 7.0, 0.22);
        k.bloomPulse(0.40, 0.12);
      }

      const fade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(maxSec + 0.25, maxSec + 0.45, t));
      const { swellDisc, perimSigil, armNotch, kTicks } = ctx.data;

      if (swellDisc) {
        swellDisc.setVisible(fade > 0.01);
        if (fade > 0.01) {
          swellDisc
            .setPos(wx, 0.06, wz)
            .setRot(0, t * 1.4, 0)
            .setScale(rNow, 1.0, rNow)
            .setOpacity(fade * (0.48 + 0.34 * holdU))
            .setHdr(lerp(1.05, 1.85, holdU))
            .setTime(t);
        }
      }

      if (perimSigil) {
        perimSigil.setVisible(fade > 0.01);
        if (fade > 0.01) {
          perimSigil
            .setPos(wx, 0.09, wz)
            .setRot(-HALF_PI, 0, -t * 1.6)
            .setScale(rNow * 2.02)
            .setOpacity(fade * (0.55 + 0.38 * holdU))
            .setTime(t);
        }
      }

      // Unmistakable orange-lime inner notch snap once >= 80% fullMark is armed
      if (armNotch) {
        const aEnv = armed ? smoothstep(fullMarkT, fullMarkT + 0.045, t) * fade : 0;
        armNotch.setVisible(aEnv > 0.01);
        if (aEnv > 0.01) {
          const snapPulse = 1.0 + 0.10 * Math.sin((t - fullMarkT) * 18.0);
          armNotch
            .setPos(wx, 0.14, wz)
            .setRot(HALF_PI, 0, t * 4.5)
            .setScale(rNow * 0.72 * snapPulse, rNow * 0.72 * snapPulse, 0.32)
            .setOpacity(aEnv * 0.94)
            .setHdr(2.35)
            .setTime(t);
        }
      }

      // Swirling K-factor viral ticks pulling toward hand_l compression
      if (kTicks) {
        for (let i = 0; i < tickCount; i += 1) {
          const ang = (i / tickCount) * TWO_PI + t * (2.6 + holdU * 3.0);
          const ringR = lerp(rNow * 0.85, 0.45, ((t * 1.3 + i / tickCount) % 1.0));
          const px = lerp(wx + Math.cos(ang) * ringR, lhX, 0.15);
          const pz = lerp(wz + Math.sin(ang) * ringR, lhZ, 0.15);
          const py = lerp(0.18, lhY, 0.35 + 0.4 * Math.sin(ang * 2.0 + t * 5.0));
          const colHex = (armed && (i & 1)) ? 0xff8a1f : 0x7ee07e;
          const s = 0.11 * fade * (0.7 + 0.5 * holdU);
          kTicks.setInstance(
            i,
            px, py, pz,
            0.2, ang, 0,
            s * 0.7, s * 1.4, s * 0.5,
            colHex,
            armed ? 2.1 : 1.55,
          );
        }
      }
    },
    onDispose() {
      if (sid != null && activeViralCharges.get(sid) === chargeRec) {
        activeViralCharges.delete(sid);
      }
    },
  });

  if (sid != null) {
    capMap(activeViralCharges);
    activeViralCharges.set(sid, chargeRec);
  }
}

function eCast(k, m) {
  if (!k || !m) return false;
  if (m.k === 'charge') {
    spawnViralHoldAura(k, m);
    return true;
  }
  if (m.k === 'chargeEnd') {
    stopViralCharge(m.sid);
    return true;
  }
  // For m.k === 'circle', return false so router.js preserves telegraph.js + calls e.land()
  return false;
}

function eLand(k, m, x, y) {
  if (!k || !k.spawnEffect) return;
  const sid = m && m.sid != null ? m.sid : null;
  const isLite = !!k.lite;

  const prevCharge = stopViralCharge(sid);

  const mePos = k.me(m || {});
  const wx0 = (fin(x) ? x : (fin(m && m.x) ? m.x : mePos.x)) * S;
  const wz0 = (fin(y) ? y : (fin(m && m.y) ? m.y : mePos.y)) * S;
  const rSim = fin(m && m.r) ? m.r : 260;
  const R = Math.max(1.5, Math.min(4.2, rSim * S));

  // Derive charge fraction [0..1] from explicit field, active charge, or authoritative 182..338 px radius
  let holdFrac = clamp01((rSim - 182) / (338 - 182));
  if (m && fin(m.holdFrac)) holdFrac = clamp01(m.holdFrac);
  else if (m && fin(m.charge)) holdFrac = clamp01(m.charge);
  else if (prevCharge && prevCharge.frac > holdFrac) holdFrac = prevCharge.frac;

  const isFullMark = !!(
    (m && m.fullMark === true)
    || (prevCharge && prevCharge.armed)
    || holdFrac >= 0.79
  );

  // Beat 3-4: Collect up to 3 heal-siphon targets (from message hints if present, else deterministic radial nodes)
  const siphonCount = Math.min(3, Math.max(1, (m && Array.isArray(m.hits)) ? m.hits.length : (isFullMark ? 3 : 2)));
  let s0x = wx0, s0y = 0.78, s0z = wz0;
  let s1x = wx0, s1y = 0.78, s1z = wz0;
  let s2x = wx0, s2y = 0.78, s2z = wz0;

  for (let i = 0; i < siphonCount; i += 1) {
    const h = (m && Array.isArray(m.hits)) ? m.hits[i] : null;
    let px = wx0;
    let py = 0.78;
    let pz = wz0;
    if (h && typeof h === 'object' && fin(h.x, h.y)) {
      px = h.x * S;
      py = 0.85;
      pz = h.y * S;
      if (isFullMark && h.id != null && h.isChamp !== false) {
        spawnTrackedSpire(k, sid, h.id, px, py, pz, true);
      }
    } else if (h != null && k.ent(h)) {
      const he = k.ent(h);
      k.socketPos(h, 'chest', _v0);
      px = _v0.x;
      py = _v0.y;
      pz = _v0.z;
      if (isFullMark && he && he.champ) {
        spawnTrackedSpire(k, sid, h, px, py, pz, true);
      }
    } else {
      const ang = (i / siphonCount) * TWO_PI + 0.55;
      const dist = R * (0.58 + 0.18 * hash01(Math.round(rSim), i));
      px = wx0 + Math.cos(ang) * dist;
      py = 0.78;
      pz = wz0 + Math.sin(ang) * dist;
    }
    if (i === 0) { s0x = px; s0y = py; s0z = pz; }
    else if (i === 1) { s1x = px; s1y = py; s1z = pz; }
    else { s2x = px; s2y = py; s2z = pz; }
  }

  // Beat 3: Release compression recoil + rim pulse
  if (sid != null) {
    k.recoil(sid, 'e', 0.72);
    k.pulseRim(sid, isFullMark ? 0xff8a1f : 0x7ee07e, 1.5, 0.30);
  }

  const crestCount = isLite ? 2 : 4;
  const segsPerSiphon = isLite ? 5 : 8;
  const totalSiphonDots = siphonCount * segsPerSiphon;

  k.spawnEffect({
    dur: 1.05,
    buildupEnd: 0.02,
    telegraphEnd: 0.070,
    holdStart: 0.0,
    holdEnd: 0.070,    // Exact 70 ms charge-peak compression dip
    climaxEnd: 0.165,
    sustainEnd: 0.520,
    hdrPeak: 2.7,
    onInit(ctx) {
      ctx.data.climaxFired = false;
      ctx.data.healFlashFired = false;

      // Beat 3: Inward compression reticle + crisp SDF K-factor ring
      ctx.data.compSigil = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: '#7EE07E',
        secondary: isFullMark ? '#FF8A1F' : '#103318',
        core: '#FFFFFF',
        spinDir: 2.4,
      });

      // Beat 3-5: Multi-tier 3D Cresting Wave meshes (bent curled wave crests with DEPTH_FADE_GLSL)
      ctx.data.crest0 = ctx.mesh('solid', 'waveCrest', {
        dark: '#103318',
        mid: '#7EE07E',
        core: '#FFFFFF',
        fresnelPower: 2.1,
        contactWidth: 0.55,
        hdrBoost: 2.7,
      });
      ctx.data.crest1 = ctx.mesh('solid', 'waveCrest', {
        dark: '#103318',
        mid: '#7EE07E',
        core: '#FFFFFF',
        fresnelPower: 2.1,
        contactWidth: 0.55,
        hdrBoost: 2.7,
      });
      ctx.data.crest2 = crestCount > 2 ? ctx.mesh('solid', 'waveCrest', {
        dark: '#103318',
        mid: '#7EE07E',
        core: '#FFFFFF',
        fresnelPower: 2.1,
        contactWidth: 0.55,
        hdrBoost: 2.7,
      }) : null;
      ctx.data.crest3 = crestCount > 3 ? ctx.mesh('solid', 'waveCrest', {
        dark: '#103318',
        mid: '#7EE07E',
        core: '#FFFFFF',
        fresnelPower: 2.1,
        contactWidth: 0.55,
        hdrBoost: 2.7,
      }) : null;

      // Beat 3-5: Concentric curl-flowmap foam wave disc expanding to exact release radius R
      ctx.data.waveDisc = ctx.mesh('vortex', 'polarRing', {
        outer: '#103318',
        mid: '#7EE07E',
        inner: '#5FD35F',
        hot: '#FFFFFF',
        swirlTwist: 1.9,
        spinSpeed: 2.2,
        radialSpeed: 0.95,
        flowStrength: 0.20,
        serration: 0.22,
        hdrBoost: 2.1,
        additive: false,
      });

      // Beat 3-5: Cascading outer crest rim ribbon
      ctx.data.crestRim = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: '#103318',
        mid: '#7EE07E',
        hot: '#FFFFFF',
        scrollSpeed: 5.0,
        hdrBoost: 2.7,
        additive: true,
      });

      // Full-charge >= 80% orange-lime Tracked tag ring flare
      ctx.data.fullMarkRing = isFullMark ? ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#3B1E05',
        mid: '#FF8A1F',
        hot: '#FFF5D6',
        scrollSpeed: 5.6,
        hdrBoost: 2.5,
        additive: true,
      }) : null;

      // Beat 4: Up to 3 bright #5FD35F curved heal-siphon tendrils whipping back to Growth chest
      ctx.data.siphons = ctx.swarmInstanced('glint', {
        mode: 'custom',
        manual: true,
        count: totalSiphonDots,
        life: 0.65,
        colorA: '#5FD35F',
        colorB: '#FFFFFF',
        hdr: 2.35,
      });

      // Beat 5: 14 rising green metric sparks (g = +2.0 upward buoyancy)
      _posObj.x = wx0;
      _posObj.y = 0.28;
      _posObj.z = wz0;
      ctx.data.risingSparks = ctx.burstInstanced('glint', {
        origin: _posObj,
        count: isLite ? 8 : 14,
        delay: 0.45,
        life: 0.58,
        spreadRadius: R * 0.72,
        speedMin: 0.5,
        speedMax: 1.8,
        upMin: 1.3,
        upMax: 2.8,
        gravity: -2.0, // Upward buoyancy g = +2.0
        drag: 1.8,
        floorClamp: false,
        scaleMin: 0.13,
        scaleMax: 0.25,
        colorA: '#FFFFFF',
        colorB: '#7EE07E',
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      // Live chest anchor for heal-siphon return
      let cx = wx0;
      let cy = 0.96;
      let cz = wz0;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'chest', _v0);
        cx = _v0.x;
        cy = _v0.y;
        cz = _v0.z;
      }

      // Re-arm climax cues on reverse scrub
      if (t < 0.070) {
        ctx.data.climaxFired = false;
      } else if (!ctx.data.climaxFired && dt > 0) {
        ctx.data.climaxFired = true;
        k.lightWorld(wx0, 0.95, wz0, 0x7ee07e, 11.5, 0.34);
        k.bloomPulse(0.46, 0.16);
        k.shake(0.08 + 0.06 * holdFrac);
        resetImpOpts(wx0, 0.45, wz0);
        _impOpts.dur = 0.30;
        _impOpts.washA = isFullMark ? '#FF8A1F' : '#7EE07E';
        _impOpts.washB = '#FFFFFF';
        _impOpts.shockwave = 0.30;
        _impOpts.shockDur = 0.28;
        _impOpts.flash = 0.20;
        _impOpts.colorWash = 0.14;
        k.impactPost(_impOpts);
      }

      // Heal arrival rim flash on Growth chest
      if (t < 0.36) {
        ctx.data.healFlashFired = false;
      } else if (!ctx.data.healFlashFired && dt > 0) {
        ctx.data.healFlashFired = true;
        if (sid != null) k.pulseRim(sid, 0x5fd35f, 1.3, 0.24);
        k.lightWorld(cx, cy + 0.25, cz, 0x5fd35f, 6.0, 0.18);
      }

      const {
        compSigil,
        crest0,
        crest1,
        crest2,
        crest3,
        waveDisc,
        crestRim,
        fullMarkRing,
        siphons,
      } = ctx.data;

      // Beat 3a: 70 ms inward compression dip -> Beat 3b: explosive easeOutExpo wave crest snap
      const burstU = easeOutExpo(remap(t, 0.070, 0.42));
      const curR = t < 0.070
        ? lerp(R * 0.52, R * 0.26, beats.holdDip)
        : lerp(R * 0.28, R, burstU);

      if (compSigil) {
        const sEnv = pulseEnvelope(t, 0.0, 0.035, 0.095, 0.36);
        compSigil.setVisible(sEnv > 0.01);
        if (sEnv > 0.01) {
          compSigil
            .setPos(wx0, 0.10, wz0)
            .setRot(-HALF_PI, 0, t * 3.2)
            .setScale(curR * 2.02)
            .setOpacity(sEnv * 0.94)
            .setTime(t);
        }
      }

      // Multi-tier 3D Cresting Wave meshes surging outward to exact release radius R
      const crestVis = t >= 0.065 && t < 0.96;
      const crestAlpha = crestVis
        ? smoothstep(0.065, 0.095, t) * (1.0 - smoothstep(0.46, 0.96, t))
        : 0;
      const crestH = (0.68 + 0.48 * holdFrac) * (1.0 + 0.28 * beats.climax) * (1.0 - 0.55 * beats.aftermath);
      const crestW = R * (crestCount === 2 ? 1.12 : 0.86);
      const crestHdr = lerp(1.35, 2.7, beats.climax + beats.sustain * 0.18);
      const spinOff = t * 0.65;

      for (let i = 0; i < crestCount; i += 1) {
        const mCrest = i === 0 ? crest0 : i === 1 ? crest1 : i === 2 ? crest2 : crest3;
        if (!mCrest) continue;
        mCrest.setVisible(crestAlpha > 0.01);
        if (crestAlpha > 0.01) {
          const ang = (i / crestCount) * TWO_PI + spinOff;
          const rPos = curR * 0.68;
          mCrest
            .setPos(wx0 + Math.sin(ang) * rPos, 0.03, wz0 + Math.cos(ang) * rPos)
            .setRot(0, ang, 0)
            .setScale(crestW * 0.58, crestH, curR * 0.34)
            .setOpacity(crestAlpha * 0.92)
            .setDissolve(beats.aftermath * 0.95)
            .setHdr(crestHdr)
            .setTime(t);
        }
      }

      // Concentric curl-flowmap foam wave disc expanding to exact R
      if (waveDisc) {
        const dAlpha = smoothstep(0.065, 0.10, t) * (1.0 - smoothstep(0.55, 1.04, t));
        waveDisc.setVisible(dAlpha > 0.01);
        if (dAlpha > 0.01) {
          waveDisc
            .setPos(wx0, 0.07, wz0)
            .setRot(0, -t * 1.1, 0)
            .setScale(curR * 1.02, 1.0, curR * 1.02)
            .setOpacity(dAlpha * 0.88)
            .setDissolve(beats.aftermath * 0.96)
            .setHdr(lerp(0.85, 2.5, beats.climax + beats.sustain * 0.25))
            .setTime(t);
        }
      }

      // Cascading upper crest rim ribbon
      if (crestRim) {
        const rAlpha = smoothstep(0.070, 0.10, t) * (1.0 - smoothstep(0.42, 0.85, t));
        crestRim.setVisible(rAlpha > 0.01);
        if (rAlpha > 0.01) {
          crestRim
            .setPos(wx0, 0.32 + 0.25 * beats.climax, wz0)
            .setRot(0, t * 2.8, 0)
            .setScale(curR * 0.94, 1.15, curR * 0.94)
            .setOpacity(rAlpha * 0.94)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.5, 2.7, beats.climax))
            .setTime(t);
        }
      }

      // Full-charge >= 80% orange-lime Tracked tag ring flare
      if (fullMarkRing) {
        const fEnv = pulseEnvelope(t, 0.068, 0.10, 0.22, 0.56);
        fullMarkRing.setVisible(fEnv > 0.01);
        if (fEnv > 0.01) {
          fullMarkRing
            .setPos(wx0, 0.18, wz0)
            .setRot(HALF_PI, 0, -t * 3.4)
            .setScale(curR * 0.98, curR * 0.98, 0.45)
            .setOpacity(fEnv * 0.92)
            .setDissolve(smoothstep(0.28, 0.56, t))
            .setHdr(2.5)
            .setTime(t);
        }
      }

      // Beat 4: Up to 3 curved #5FD35F heal-siphon tendrils whipping back into Growth's chest
      if (siphons) {
        const sProg = remap(t, 0.10, 0.48);
        const sAlive = t >= 0.10 && t <= 0.58;
        const sFade = smoothstep(0.10, 0.15, t) * (1.0 - smoothstep(0.44, 0.58, t));

        for (let sIdx = 0; sIdx < siphonCount; sIdx += 1) {
          const ax = sIdx === 0 ? s0x : sIdx === 1 ? s1x : s2x;
          const ay = sIdx === 0 ? s0y : sIdx === 1 ? s1y : s2y;
          const az = sIdx === 0 ? s0z : sIdx === 1 ? s1z : s2z;
          const midX = (ax + cx) * 0.5 + ((sIdx & 1) ? 0.55 : -0.55);
          const midY = Math.max(ay, cy) + 0.85;
          const midZ = (az + cz) * 0.5 + ((sIdx === 1) ? 0.45 : -0.45);

          for (let j = 0; j < segsPerSiphon; j += 1) {
            const inst = sIdx * segsPerSiphon + j;
            if (!sAlive || sFade <= 0.01) {
              siphons.setInstance(inst, cx, cy, cz, 0, 0, 0, 0, 0, 0, 0x5fd35f, 1.0);
              continue;
            }
            const segLag = (j / segsPerSiphon) * 0.42;
            const u = clamp01(easeOutCubic(clamp01(sProg * 1.35 - segLag)));
            evalQuadBezier(ax, ay, az, midX, midY, midZ, cx, cy, cz, u, _v2);
            const headWeight = 1.0 - (j / segsPerSiphon) * 0.58;
            const sc = (0.14 + 0.14 * headWeight) * sFade * Math.sin(clamp01(u) * Math.PI * 0.85 + 0.15);
            const colHex = j === 0 ? 0xffffff : 0x5fd35f;
            siphons.setInstance(
              inst,
              _v2.x, _v2.y, _v2.z,
              0, 0, 0,
              sc, sc, sc,
              colHex,
              j === 0 ? 2.5 : 1.95,
            );
          }
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// R — Hockey Stick (dash toTarget, 1400 px, 2200 px/s, 3000 ms shield) | Topology: Linear Rail
// Blazing orange-green exponential J-curve rocket rail + afterburner rings + 3-frame climax
// ---------------------------------------------------------------------------
function spawnRocketShield(k, sid, fallbackX, fallbackZ) {
  if (!k || !k.spawnEffect) return;
  if (sid != null) {
    const prev = activeRocketShields.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
  }

  const shieldRec = { handle: null };

  shieldRec.handle = k.spawnEffect({
    dur: 3.32,          // Full 3000 ms shield + 320 ms clean dissolve
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.18,
    sustainEnd: 3.00,
    hdrPeak: 2.2,
    onInit(ctx) {
      // Faceted orange-lime aerodynamic shield dome around Growth's chest (DEPTH_FADE_GLSL seam)
      ctx.data.shell = ctx.mesh('dome', 'energyDome', {
        base: '#3B2206',
        rim: '#FFAD33',
        hot: '#E6FFE0',
        fresnelPower: 2.25,
        contactWidth: 0.65,
        hdrBoost: 1.65,
        additive: false,
      });

      // Orbiting lime-gold exponential chart-chevron shield belt
      ctx.data.belt = ctx.mesh('ribbon', 'arcRibbon', {
        outer: '#153615',
        mid: '#5FD35F',
        hot: '#FFAD33',
        scrollSpeed: 3.4,
        hdrBoost: 1.75,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      let cx = fallbackX;
      let cy = 0.96;
      let cz = fallbackZ;
      if (sid != null && k.ent(sid)) {
        const ce = k.ent(sid);
        if (ce.dead) {
          if (shieldRec.handle && shieldRec.handle.isAlive()) shieldRec.handle.stop();
          return;
        }
        k.socketPos(sid, 'chest', _v0);
        cx = _v0.x;
        cy = _v0.y;
        cz = _v0.z;
      }

      const fadeIn = easeOutBack(remap(t, 0.0, 0.14));
      const fadeOut = 1.0 - smoothstep(3.00, 3.32, t);
      const dissolve = smoothstep(3.00, 3.32, t);
      const pulse = 1.0 + 0.04 * Math.sin(t * 5.5);

      const { shell, belt } = ctx.data;
      if (shell) {
        shell.setVisible(fadeOut > 0.01);
        if (fadeOut > 0.01) {
          shell
            .setPos(cx, 0.04, cz)
            .setRot(0, t * 0.9, 0)
            .setScale(0.92 * fadeIn * pulse, 1.42 * fadeIn, 0.92 * fadeIn * pulse)
            .setOpacity(fadeOut * 0.88)
            .setDissolve(dissolve)
            .setHdr(lerp(1.35, 2.2, beats.climax))
            .setTime(t);
        }
      }

      if (belt) {
        belt.setVisible(fadeOut > 0.01);
        if (fadeOut > 0.01) {
          belt
            .setPos(cx, cy, cz)
            .setRot(0.32, t * 3.1, -0.22)
            .setScale(0.98 * fadeIn, 0.85, 0.98 * fadeIn)
            .setOpacity(fadeOut * 0.84)
            .setDissolve(dissolve)
            .setHdr(lerp(1.4, 2.1, beats.climax))
            .setTime(t);
        }
      }
    },
    onDispose() {
      if (sid != null && activeRocketShields.get(sid) === shieldRec) {
        activeRocketShields.delete(sid);
      }
    },
  });

  if (sid != null) {
    capMap(activeRocketShields);
    activeRocketShields.set(sid, shieldRec);
  }
}

function shatterTrackedSpireNear(k, tid, tx, ty, tz) {
  let matchedKey = null;
  if (tid != null && activeTrackedSpires.has(String(tid))) {
    matchedKey = String(tid);
  } else {
    let bestD = 1.65;
    for (const [key, rec] of activeTrackedSpires.entries()) {
      const d = Math.hypot(rec.wx - tx, rec.wz - tz);
      if (d < bestD) {
        bestD = d;
        matchedKey = key;
      }
    }
  }

  if (matchedKey !== null) {
    const rec = activeTrackedSpires.get(matchedKey);
    if (rec && rec.handle && rec.handle.isAlive()) rec.handle.stop();
    activeTrackedSpires.delete(matchedKey);
  }

  // Shatter shards from consumed overhead Tracked beacon spire
  if (k && k.spawnEffect) {
    k.spawnEffect({
      dur: 0.52,
      holdStart: 0.0,
      holdEnd: 0.02,
      climaxEnd: 0.12,
      sustainEnd: 0.24,
      hdrPeak: 3.0,
      onInit(ctx) {
        _posObj.x = tx;
        _posObj.y = ty + 0.95;
        _posObj.z = tz;
        ctx.data.shatter = ctx.burstInstanced('shard', {
          origin: _posObj,
          count: k.lite ? 6 : 12,
          delay: 0.0,
          life: 0.48,
          spreadRadius: 0.32,
          speedMin: 2.2,
          speedMax: 5.2,
          upMin: 1.5,
          upMax: 3.8,
          gravity: 6.5,
          drag: 1.8,
          floorClamp: true,
          scaleMin: 0.12,
          scaleMax: 0.24,
          aspectX: 0.65,
          aspectY: 1.55,
          aspectZ: 0.45,
          colorA: '#FFFFFF',
          colorB: '#FF8A1F',
          hdr: 2.8,
        });
      },
    });
  }
}

function rCast(k, m) {
  if (!k || !k.spawnEffect || !m || m.k !== 'dash') return false;
  if (!fin(m.x0, m.y0, m.x1, m.y1)) return false;

  const sid = m.sid != null ? m.sid : null;
  const tid = m.tid != null ? m.tid : (m.id != null ? m.id : null);
  const isLite = !!k.lite;

  const x0Sim = m.x0;
  const y0Sim = m.y0;
  const x1Sim = m.x1;
  const y1Sim = m.y1;
  const dxSim = x1Sim - x0Sim;
  const dySim = y1Sim - y0Sim;
  const distSim = Math.max(10, Math.hypot(dxSim, dySim));
  const ndx = dxSim / distSim;
  const ndz = dySim / distSim;
  const yaw = Math.atan2(ndx, ndz);
  const sideX = -ndz;
  const sideZ = ndx;

  const ox0 = x0Sim * S;
  const oz0 = y0Sim * S;
  const tx0 = x1Sim * S;
  const tz0 = y1Sim * S;
  const distW = distSim * S;

  const speedSim = m.speed || 2200;
  const holdDur = 0.095; // Exact 95 ms ignition lock-on hold
  const flightDur = Math.max(0.14, Math.min(0.636, distSim / speedSim));
  const impactT = holdDur + flightDur;
  const aftermathEnd = impactT + 1.15;

  // Wall-phase crossing fraction (<= 200 px wall)
  const hasWallPhase = distSim > 340 || fin(m.phaseX, m.phaseY);
  const phaseU = fin(m.phaseX, m.phaseY)
    ? clamp01(((m.phaseX - x0Sim) * ndx + (m.phaseY - y0Sim) * ndz) / distSim)
    : 0.46;
  const phaseT = holdDur + flightDur * phaseU;

  // Beat 1: Rocket launch crouch recoil + blazing lock-on rim pulse
  if (sid != null) {
    k.recoil(sid, 'r', 1.0);
    k.pulseRim(sid, 0xffad33, 1.6, 0.45);
  }

  // Beat 2: Authoritative 70 px width exponential rocket corridor telegraph
  k.line(x0Sim, y0Sim, ndx, ndz, distSim, 70, 0xffad33, Math.min(0.75, impactT), 0.24);

  const ringCount = isLite ? 3 : 6;
  const railBarCount = isLite ? 12 : 22;

  k.spawnEffect({
    dur: aftermathEnd,
    buildupEnd: 0.045,
    telegraphEnd: holdDur,
    holdStart: 0.0,
    holdEnd: holdDur,        // Exact 95 ms ignition lock-on hold
    climaxEnd: impactT + 0.12,
    sustainEnd: impactT + 0.35,
    hdrPeak: 3.2,
    onInit(ctx) {
      ctx.data.ignitionFired = false;
      ctx.data.phaseFired = false;
      ctx.data.impactFired = false;

      // Beat 1-2: Ignition reticle under feet -> wall-phase glitch chevron
      ctx.data.lockSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FFAD33',
        secondary: '#5FD35F',
        core: '#FFFFFF',
        spinDir: 3.2,
      });

      // Beat 1-2 lock-on vector laser -> Beat 5 smoking orange-lime chart trench scorch
      ctx.data.lockOrTrench = ctx.mesh('beam', 'beam', {
        dark: '#3B2206',
        mid: '#FFAD33',
        core: '#FFFFFF',
        scrollSpeed: 5.5,
        contactWidth: 0.55,
        hdrBoost: 2.2,
        additive: true,
      });

      // Beat 3-4: Collimated orange-green afterburner fuselage around Growth in flight
      ctx.data.fuselage = ctx.mesh('beam', 'beam', {
        dark: '#3B2206',
        mid: '#FFAD33',
        core: '#FFFFFF',
        scrollSpeed: 7.5,
        contactWidth: 0.5,
        hdrBoost: 2.8,
        additive: true,
      });

      // Beat 3-4: Up to 6 expanding afterburner thrust rings along rocket wake
      ctx.data.ring0 = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#3B2206', mid: '#FFAD33', hot: '#FFFFFF', scrollSpeed: 6.0, hdrBoost: 2.7, additive: true,
      });
      ctx.data.ring1 = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#153615', mid: '#5FD35F', hot: '#FFFFFF', scrollSpeed: 6.0, hdrBoost: 2.5, additive: true,
      });
      ctx.data.ring2 = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#3B2206', mid: '#FFAD33', hot: '#FFFFFF', scrollSpeed: 6.0, hdrBoost: 2.6, additive: true,
      });
      ctx.data.ring3 = ringCount > 3 ? ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#153615', mid: '#5FD35F', hot: '#FFFFFF', scrollSpeed: 6.0, hdrBoost: 2.4, additive: true,
      }) : null;
      ctx.data.ring4 = ringCount > 4 ? ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#3B2206', mid: '#FFAD33', hot: '#FFFFFF', scrollSpeed: 6.0, hdrBoost: 2.6, additive: true,
      }) : null;
      ctx.data.ring5 = ringCount > 5 ? ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#153615', mid: '#5FD35F', hot: '#FFFFFF', scrollSpeed: 6.0, hdrBoost: 2.4, additive: true,
      }) : null;

      // Beat 3-5: Wide dynamic exponential-curve rocket contrail
      ctx.data.contrail = ctx.trail({
        outer: '#3B2206',
        mid: '#FFAD33',
        hot: '#FFFFFF',
        scrollSpeed: 6.5,
        hdrBoost: 2.9,
        additive: true,
      });

      // Beat 3 Climax: 3.2x rocket impact blast dome (hitRadius: 70 px -> 0.70..1.45 m visual burst)
      ctx.data.blastDome = ctx.mesh('dome', 'domeHalf', {
        base: '#3B2206',
        rim: '#FFAD33',
        hot: '#FFFFFF',
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 3.2,
        additive: false,
      });
      if (ctx.data.blastDome) ctx.data.blastDome.setVisible(false);

      // Beat 3-5: Impact shockwave & trench crater ring (70 px core read)
      ctx.data.impactDisc = ctx.mesh('vortex', 'polarRing', {
        outer: '#3B2206',
        mid: '#FFAD33',
        inner: '#5FD35F',
        hot: '#FFFFFF',
        swirlTwist: 2.4,
        spinSpeed: 2.6,
        radialSpeed: 1.1,
        flowStrength: 0.22,
        serration: 0.24,
        hdrBoost: 2.8,
        additive: false,
      });
      if (ctx.data.impactDisc) ctx.data.impactDisc.setVisible(false);

      // Beat 5: Depth-softened smoking trench puff at impact crater
      ctx.data.trenchSmoke = ctx.mesh('smoke', 'plane', {
        shadow: '#3B2206',
        lit: '#FFAD33',
        softRange: 0.9,
        additive: false,
      });
      if (ctx.data.trenchSmoke) ctx.data.trenchSmoke.setVisible(false);

      // Exponential J-curve chart rail bars along the 1400 px trajectory
      ctx.data.jBars = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: railBarCount,
        life: aftermathEnd,
        colorA: '#FFAD33',
        colorB: '#5FD35F',
        hdr: 2.0,
      });

      // Wall-phase orange-lime glitch burst
      if (hasWallPhase) {
        evalHockeyCurve(ox0, 0.75, oz0, tx0, 0.75, tz0, sideX, sideZ, distW, phaseU, _v3);
        _posObj.x = _v3.x;
        _posObj.y = _v3.y;
        _posObj.z = _v3.z;
        ctx.data.phaseBurst = ctx.burstInstanced('shard', {
          origin: _posObj,
          count: isLite ? 5 : 10,
          delay: phaseT,
          life: 0.36,
          spreadRadius: 0.35,
          speedMin: 2.0,
          speedMax: 4.8,
          upMin: 0.8,
          upMax: 2.4,
          gravity: 3.0,
          drag: 2.2,
          floorClamp: false,
          scaleMin: 0.10,
          scaleMax: 0.20,
          aspectX: 0.7,
          aspectY: 1.5,
          aspectZ: 0.4,
          colorA: '#FFFFFF',
          colorB: '#5FD35F',
          hdr: 2.6,
        });
      }

      // Beat 5: Smoking orange-lime chart trench embers rising along impact & path (g = +2.0)
      _posObj2.x = tx0;
      _posObj2.y = 0.25;
      _posObj2.z = tz0;
      ctx.data.embers = ctx.burstInstanced('glint', {
        origin: _posObj2,
        count: isLite ? 8 : 16,
        delay: impactT,
        life: 0.95,
        spreadRadius: 0.85,
        speedMin: 0.8,
        speedMax: 3.4,
        upMin: 1.4,
        upMax: 3.6,
        gravity: -2.0, // Rising orange-lime chart embers
        drag: 1.8,
        floorClamp: false,
        scaleMin: 0.12,
        scaleMax: 0.26,
        colorA: '#FFAD33',
        colorB: '#5FD35F',
        hdr: 2.4,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      let tx = tx0;
      let ty = 0.92;
      let tz = tz0;
      if (tid != null && k.ent(tid)) {
        k.socketPos(tid, 'chest', _v0);
        tx = _v0.x;
        ty = _v0.y;
        tz = _v0.z;
      }

      // One-shot cues (all re-armable for backward timeline scrubbing)
      if (t < holdDur) {
        ctx.data.ignitionFired = false;
      } else if (!ctx.data.ignitionFired && dt > 0) {
        ctx.data.ignitionFired = true;
        k.lightWorld(ox0, 0.85, oz0, 0xffad33, 10.5, 0.22);
        k.bloomPulse(0.45, 0.14);
        k.shake(0.08);
      }

      if (hasWallPhase) {
        if (t < phaseT) {
          ctx.data.phaseFired = false;
        } else if (!ctx.data.phaseFired && dt > 0) {
          ctx.data.phaseFired = true;
          evalHockeyCurve(ox0, 0.85, oz0, tx, ty, tz, sideX, sideZ, distW, phaseU, _v1);
          k.lightWorld(_v1.x, _v1.y, _v1.z, 0x5fd35f, 8.5, 0.16);
        }
      }

      if (t < impactT) {
        ctx.data.impactFired = false;
      } else if (!ctx.data.impactFired && dt > 0) {
        ctx.data.impactFired = true;
        // 3-frame 3.2x #FFFFFF rocket impact climax
        k.lightWorld(tx, 1.15, tz, 0xffad33, 16.0, 0.38);
        k.bloomPulse(0.55, 0.22);
        k.shake(0.20);

        resetImpOpts(tx, ty, tz);
        _impOpts.dur = 0.38;
        _impOpts.washA = '#FFAD33';
        _impOpts.washB = '#FFFFFF';
        _impOpts.shockwave = 0.44;
        _impOpts.shockDur = 0.32;
        _impOpts.flash = 0.34;
        _impOpts.colorWash = 0.22;
        _impOpts.chroma = 0.26;
        _impOpts.impactFrame = 0.88;     // 3-frame high-contrast rocket impact frame (clamped under reducedMotion)
        _impOpts.impactDur = 0.052;
        _impOpts.impactMode = 4;
        _impOpts.impactAngle = yaw;
        _impOpts.heatHaze = isLite ? 0 : 0.36; // Mobile/med disables heat-haze per quality budget
        k.impactPost(_impOpts);

        // Consume Tracked spire & snap 3000 ms aerodynamic shield shell around Growth
        shatterTrackedSpireNear(k, tid, tx, ty, tz);
        spawnRocketShield(k, sid, tx, tz);
      }

      const flightU = clamp01((t - holdDur) / flightDur);
      const inFlight = t >= holdDur && t <= impactT + 0.05;
      const postImpactU = remap(t, impactT, aftermathEnd);
      const impactClimax = pulseEnvelope(t, impactT, impactT + 0.02, impactT + 0.06, impactT + 0.22);

      // Compute current rocket head along exponential J-curve
      evalHockeyCurve(ox0, 0.80, oz0, tx, ty, tz, sideX, sideZ, distW, flightU, _v1);
      const headX = _v1.x;
      const headY = _v1.y;
      const headZ = _v1.z;

      const prevU = Math.max(0, flightU - 0.08);
      evalHockeyCurve(ox0, 0.80, oz0, tx, ty, tz, sideX, sideZ, distW, prevU, _v2);

      const {
        lockSigil,
        lockOrTrench,
        fuselage,
        ring0,
        ring1,
        ring2,
        ring3,
        ring4,
        ring5,
        contrail,
        blastDome,
        impactDisc,
        trenchSmoke,
        jBars,
      } = ctx.data;

      // Beat 1 ignition lock-on reticle at feet -> Beat 2-3 wall-phase chevron at crossing
      if (lockSigil) {
        const ignEnv = pulseEnvelope(t, 0.0, 0.045, holdDur, holdDur + 0.10);
        const phEnv = hasWallPhase ? pulseEnvelope(t, phaseT - 0.08, phaseT, phaseT + 0.05, phaseT + 0.24) : 0;
        if (phEnv > ignEnv && phEnv > 0.01) {
          evalHockeyCurve(ox0, 0.78, oz0, tx, ty, tz, sideX, sideZ, distW, phaseU, _v3);
          lockSigil
            .setVisible(true)
            .setPos(_v3.x, _v3.y, _v3.z)
            .setRot(0, yaw, t * 8.0)
            .setScale(1.25 * (0.7 + 0.55 * phEnv))
            .setOpacity(phEnv * 0.96)
            .setTime(t);
        } else if (ignEnv > 0.01) {
          const s = 1.35 * (0.85 + 0.25 * ignEnv - 0.30 * beats.holdDip);
          lockSigil
            .setVisible(true)
            .setPos(ox0, 0.08, oz0)
            .setRot(-HALF_PI, 0, t * 4.5)
            .setScale(s)
            .setOpacity(ignEnv * 0.94)
            .setTime(t);
        } else {
          lockSigil.setVisible(false);
        }
      }

      // Beat 1-2 lock-on vector laser -> Beat 5 smoking dark orange-lime chart trench
      if (lockOrTrench) {
        if (t < impactT) {
          const lAlpha = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(impactT - 0.06, impactT, t));
          lockOrTrench.setVisible(lAlpha > 0.01);
          if (lAlpha > 0.01) {
            orientBeam(lockOrTrench, ox0, 0.85, oz0, tx, ty + 0.65, tz, 0.26 * (1.0 - 0.35 * beats.holdDip));
            lockOrTrench
              .setOpacity(lAlpha * 0.72)
              .setProgress(1.0)
              .setDissolve(0)
              .setHdr(lerp(1.5, 2.4, smoothstep(0.0, holdDur, t)))
              .setTime(t);
          }
        } else {
          // Smoking chart trench along floor after impact
          const trFade = 1.0 - smoothstep(0.32, 1.0, postImpactU);
          lockOrTrench.setVisible(trFade > 0.01);
          if (trFade > 0.01) {
            orientBeam(lockOrTrench, ox0, 0.08, oz0, tx, 0.08, tz, 0.85);
            lockOrTrench
              .setOpacity(trFade * 0.62)
              .setProgress(1.0)
              .setDissolve(smoothstep(0.18, 0.98, postImpactU))
              .setHdr(lerp(1.85, 0.55, postImpactU))
              .setTime(t);
          }
        }
      }

      // Beat 3-4: Collimated orange-green afterburner fuselage riding with Growth
      if (fuselage) {
        const fFade = inFlight ? (1.0 - smoothstep(impactT - 0.02, impactT + 0.05, t)) : 0;
        fuselage.setVisible(fFade > 0.01);
        if (fFade > 0.01) {
          const backU = Math.max(0, flightU - Math.min(0.28, 2.2 / Math.max(1, distW)));
          evalHockeyCurve(ox0, 0.80, oz0, tx, ty, tz, sideX, sideZ, distW, backU, _v3);
          orientBeam(fuselage, _v3.x, _v3.y, _v3.z, headX, headY, headZ, 0.78);
          fuselage
            .setOpacity(fFade * 0.96)
            .setProgress(1.0)
            .setDissolve(0)
            .setHdr(lerp(2.3, 3.0, flightU))
            .setTime(t);
        }
      }

      // Beat 3-4: 6 expanding afterburner thrust rings along rocket wake
      for (let i = 0; i < ringCount; i += 1) {
        const rMesh = i === 0 ? ring0 : i === 1 ? ring1 : i === 2 ? ring2 : i === 3 ? ring3 : i === 4 ? ring4 : ring5;
        if (!rMesh) continue;
        const spawnU = i / ringCount;
        const spawnT = holdDur + flightDur * spawnU * 0.88;
        const rAge = t - spawnT;
        const rLife = 0.34;
        const rVis = rAge >= 0 && rAge <= rLife;
        rMesh.setVisible(rVis);
        if (rVis) {
          const ru = clamp01(rAge / rLife);
          evalHockeyCurve(ox0, 0.80, oz0, tx, ty, tz, sideX, sideZ, distW, spawnU, _v3);
          evalHockeyCurve(ox0, 0.80, oz0, tx, ty, tz, sideX, sideZ, distW, Math.min(1, spawnU + 0.04), _v2);
          const tdx = _v2.x - _v3.x;
          const tdy = _v2.y - _v3.y;
          const tdz = _v2.z - _v3.z;
          const tHoriz = Math.max(0.0001, Math.hypot(tdx, tdz));
          const rYaw = Math.atan2(tdx, tdz);
          const rPitch = -Math.atan2(tdy, tHoriz);
          const sc = lerp(0.32, 1.38, easeOutExpo(ru));
          rMesh.mesh.rotation.order = 'YXZ';
          rMesh
            .setPos(_v3.x, _v3.y, _v3.z)
            .setRot(rPitch, rYaw, t * 7.0 + i)
            .setScale(sc, sc, 0.42)
            .setOpacity((1.0 - smoothstep(0.45, 1.0, ru)) * 0.92)
            .setDissolve(smoothstep(0.50, 1.0, ru))
            .setHdr(lerp(2.7, 1.2, ru))
            .setTime(t);
        }
      }

      // Beat 3-5: Scrub-safe exponential J-curve rocket contrail
      if (contrail) {
        const cFade = smoothstep(holdDur, holdDur + 0.025, t) * (1.0 - smoothstep(impactT + 0.12, impactT + 0.65, t));
        if (cFade <= 0.01) {
          contrail.setVisible(false);
        } else {
          const steps = isLite ? 8 : 12;
          const tailU = Math.max(0, flightU - 0.58) + smoothstep(impactT, impactT + 0.55, t) * 0.42;
          const clampedTail = Math.min(flightU, tailU);
          evalHockeyCurve(ox0, 0.80, oz0, tx, ty, tz, sideX, sideZ, distW, clampedTail, _v3);
          contrail.reset(_v3);
          for (let i = 1; i <= steps; i += 1) {
            const u = lerp(clampedTail, flightU, i / steps);
            evalHockeyCurve(ox0, 0.80, oz0, tx, ty, tz, sideX, sideZ, distW, u, _v3);
            contrail.push(_v3, ctx.cameraPos, 0.46);
          }
          contrail
            .setVisible(true)
            .setOpacity(cFade * 0.94)
            .setDissolve(smoothstep(impactT + 0.08, impactT + 0.65, t))
            .setHdr(lerp(2.2, 3.1, impactClimax))
            .setTime(t);
        }
      }

      // Beat 3 Climax: 3.2x rocket impact dome at target contact
      if (blastDome) {
        const dEnv = pulseEnvelope(t, impactT, impactT + 0.025, impactT + 0.085, impactT + 0.44);
        blastDome.setVisible(dEnv > 0.01);
        if (dEnv > 0.01) {
          const ds = lerp(0.55, 1.95, easeOutExpo(remap(t, impactT, impactT + 0.24)));
          blastDome
            .setPos(tx, 0.04, tz)
            .setRot(0, t * 2.5, 0)
            .setScale(ds, ds * 0.85, ds)
            .setOpacity(dEnv * 0.92)
            .setDissolve(smoothstep(impactT + 0.12, impactT + 0.44, t))
            .setHdr(lerp(1.6, 3.2, impactClimax))
            .setTime(t);
        }
      }

      // Beat 3-5: Impact shockwave disc & cooling chart crater (70 px hitRadius anchor)
      if (impactDisc) {
        const iAlpha = smoothstep(impactT, impactT + 0.025, t) * (1.0 - smoothstep(impactT + 0.38, aftermathEnd, t));
        impactDisc.setVisible(iAlpha > 0.01);
        if (iAlpha > 0.01) {
          const is = lerp(0.70, 2.25, easeOutExpo(remap(t, impactT, impactT + 0.28)));
          impactDisc
            .setPos(tx, 0.07, tz)
            .setRot(0, -t * 1.8, 0)
            .setScale(is, 1.0, is)
            .setOpacity(iAlpha * 0.88)
            .setDissolve(smoothstep(impactT + 0.25, aftermathEnd, t))
            .setHdr(lerp(0.75, 3.0, impactClimax))
            .setTime(t);
        }
      }

      // Beat 5: Soft smoking trench plume at impact crater
      if (trenchSmoke) {
        const smAlpha = smoothstep(impactT + 0.04, impactT + 0.16, t) * (1.0 - smoothstep(impactT + 0.42, aftermathEnd, t));
        trenchSmoke.setVisible(smAlpha > 0.01);
        if (smAlpha > 0.01) {
          const smS = lerp(1.1, 2.4, postImpactU);
          trenchSmoke
            .setPos(tx, 0.35 + postImpactU * 0.65, tz)
            .setRot(-HALF_PI, 0, t * 0.6)
            .setScale(smS)
            .setOpacity(smAlpha * 0.56)
            .setDissolve(smoothstep(0.28, 1.0, postImpactU))
            .setTime(t);
        }
      }

      // Exponential J-curve hockey-stick bar chart markers along trajectory
      if (jBars) {
        const barFade = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(impactT + 0.25, aftermathEnd - 0.10, t));
        for (let i = 0; i < railBarCount; i += 1) {
          const frac = (i + 0.5) / railBarCount;
          if (barFade <= 0.01) {
            jBars.setInstance(i, ox0, 0.06, oz0, 0, 0, 0, 0, 0, 0, 0xffad33, 1.0);
            continue;
          }
          evalHockeyCurve(ox0, 0.06, oz0, tx, 0.06, tz, sideX, sideZ, distW, frac, _v3);
          const passed = flightU >= frac;
          // Exponentially taller KPI chart bars near target ("Hockey Stick"!)
          const expH = (0.06 + 0.58 * Math.pow(frac, 3.0)) * (passed ? 1.0 : 0.42) * barFade;
          const colHex = (frac > 0.72) ? 0xffad33 : ((i & 1) ? 0x5fd35f : 0xffad33);
          jBars.setInstance(
            i,
            _v3.x, 0.04 + expH * 0.5, _v3.z,
            0, yaw, 0,
            0.16, expH, 0.09,
            colHex,
            passed ? lerp(2.3, 0.85, postImpactU) : 1.35,
          );
        }
      }
    },
  });

  return true;
}

function rLand(k, m, x, y) {
  if (!k || !k.spawnEffect) return;
  const sid = m && m.sid != null ? m.sid : null;
  const tid = m && (m.tid != null ? m.tid : (m.id != null ? m.id : null));
  const wx = (fin(x) ? x : (fin(m && m.x1) ? m.x1 : 0)) * S;
  const wz = (fin(y) ? y : (fin(m && m.y1) ? m.y1 : 0)) * S;
  const isLite = !!k.lite;

  k.lightWorld(wx, 1.15, wz, 0xffad33, 16.0, 0.36);
  k.bloomPulse(0.55, 0.22);
  k.shake(0.20);

  resetImpOpts(wx, 0.85, wz);
  _impOpts.dur = 0.36;
  _impOpts.washA = '#FFAD33';
  _impOpts.washB = '#FFFFFF';
  _impOpts.shockwave = 0.44;
  _impOpts.shockDur = 0.30;
  _impOpts.flash = 0.32;
  _impOpts.impactFrame = 0.85;
  _impOpts.impactDur = 0.052;
  _impOpts.heatHaze = isLite ? 0 : 0.36;
  k.impactPost(_impOpts);

  shatterTrackedSpireNear(k, tid, wx, 0.9, wz);
  spawnRocketShield(k, sid, wx, wz);

  k.spawnEffect({
    dur: 0.95,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.35,
    hdrPeak: 3.2,
    onInit(ctx) {
      ctx.data.dome = ctx.mesh('dome', 'domeHalf', {
        base: '#3B2206',
        rim: '#FFAD33',
        hot: '#FFFFFF',
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 3.2,
      });
      ctx.data.disc = ctx.mesh('vortex', 'polarRing', {
        outer: '#3B2206',
        mid: '#FFAD33',
        inner: '#5FD35F',
        hot: '#FFFFFF',
        swirlTwist: 2.4,
        spinSpeed: 2.4,
        radialSpeed: 1.0,
        hdrBoost: 2.6,
      });
      _posObj.x = wx;
      _posObj.y = 0.3;
      _posObj.z = wz;
      ctx.data.embers = ctx.burstInstanced('glint', {
        origin: _posObj,
        count: isLite ? 8 : 14,
        delay: 0.0,
        life: 0.88,
        spreadRadius: 0.75,
        speedMin: 1.0,
        speedMax: 3.2,
        upMin: 1.4,
        upMax: 3.4,
        gravity: -2.0,
        drag: 1.8,
        floorClamp: false,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: '#FFAD33',
        colorB: '#5FD35F',
        hdr: 2.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const { dome, disc } = ctx.data;
      const dEnv = pulseEnvelope(t, 0.0, 0.025, 0.09, 0.42);
      if (dome) {
        dome.setVisible(dEnv > 0.01);
        if (dEnv > 0.01) {
          const s = lerp(0.55, 1.9, easeOutExpo(remap(t, 0.0, 0.24)));
          dome
            .setPos(wx, 0.04, wz)
            .setRot(0, t * 2.2, 0)
            .setScale(s, s * 0.85, s)
            .setOpacity(dEnv * 0.92)
            .setDissolve(smoothstep(0.12, 0.42, t))
            .setHdr(lerp(1.6, 3.2, beats.climax))
            .setTime(t);
        }
      }
      if (disc) {
        const a = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.35, 0.95, t));
        disc.setVisible(a > 0.01);
        if (a > 0.01) {
          const s = lerp(0.7, 2.2, easeOutExpo(remap(t, 0.0, 0.26)));
          disc
            .setPos(wx, 0.07, wz)
            .setRot(0, -t * 1.8, 0)
            .setScale(s, 1.0, s)
            .setOpacity(a * 0.88)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(0.8, 3.0, beats.climax))
            .setTime(t);
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Export Contract
// ---------------------------------------------------------------------------
export default {
  atk: {
    upgraded: true,
    topology: 'Angular Cone',
    fire: aaFire,
    hit: aaHit,
  },
  q: {
    upgraded: true,
    topology: 'Spline Tendrils',
    cast: qCast,
    land: qLand,
  },
  w: {
    upgraded: true,
    topology: 'Linear Rail',
    cast: wCast,
    land: wLand,
  },
  e: {
    upgraded: true,
    topology: 'Cresting Wave',
    cast: eCast,
    land: eLand,
  },
  r: {
    upgraded: true,
    topology: 'Linear Rail',
    cast: rCast,
    land: rLand,
  },
};

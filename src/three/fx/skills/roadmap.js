/**
 * Three.js AAA 3D VFX Module — Roadmap (`roadmap`, the Product Manager).
 *
 * Implements locked 3D silhouettes, programmer-office Product Manager motifs
 * (Gantt-bar greatsword cleave with pale-yellow timeline hashmarks, tumbling
 * oversized Post-it square that slaps flush onto enemy torso with fluttering
 * curled corner, tall cobalt diamond Milestone obelisk with rotating Q1-Q4
 * holographic date pennant & live Pivot priority sightline, curved cobalt-white
 * flowchart arrow Pivot rail with persistent origin anchor & Milestone-priority
 * recast, and unstoppable crimson-cobalt calendar-bulldozer Hard Deadline plow
 * gouging a 760 px fault-line trench with carry clamps, 230 px basalt-and-calendar
 * slam upheaval, 900 ms airborne plumes, unstoppable CC deflection ring, and
 * muted 50% empty-rush cooldown refund chime), 3-value HDR selective-bloom
 * palettes (only hot cores > 1.05 cross bloom threshold 1.06), deterministic
 * 5-beat choreography, depth-softened contact seams, zero Math.random(), and
 * strict zero per-frame heap allocations.
 *
 * Locked Topologies & 3-Value HDR Palettes:
 *  - AA : Angular Cone       | #102442 / #3F8CFF / #FFF9CC (2.0x)
 *  - Q  : Architectural Drop | #383214 / #FFF1A8 / #FFFFFF (2.4x)
 *  - W  : Architectural Drop | #0F2647 / #3F8CFF / #FFFFFF (2.5x)
 *  - E  : Linear Rail        | #132B4D / #6FA8FF / #FFFFFF (2.6x)
 *  - R  : Fault-Line Rupture | #3B0E14 / #FF5252 / #FFF5B8 (3.2x)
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
const PI = Math.PI;
const HALF_PI = PI * 0.5;
const QUARTER_PI = PI * 0.25;
const TAU = PI * 2;
const ARC_MID_THETA = PI * 1.35 * 0.5;
const fin = Number.isFinite;

// Authoritative Roadmap kit tuning constants (shared/moba/champions.js & Charge.js)
const Q_RANGE = 620;
const Q_SPEED = 1600;
const Q_WIDTH = 70;
const Q_SLOW_SEC = 1.5;

const W_BEACON_R = 60;
const W_BEACON_SEC = 8.0;

const E_RANGE = 420;
const E_HIT_R = 90;
const E_RECAST_SEC = 3.0;

const R_WINDUP_SEC = 0.30;
const R_RANGE = 760;
const R_SPEED = 1500;
const R_GRAB_R = 75;
const R_LAND_R = 230;
const R_AIRBORNE_SEC = 0.90;
const R_FAN_AHEAD = 60 * S;
const R_FAN_WIDTH = 160 * S;

// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
const PAL = {
  aa: { dark: '#102442', mid: '#3F8CFF', core: '#FFF9CC', darkHex: 0x102442, midHex: 0x3f8cff, coreHex: 0xfff9cc, hdr: 2.0 },
  q:  { dark: '#383214', mid: '#FFF1A8', core: '#FFFFFF', darkHex: 0x383214, midHex: 0xfff1a8, coreHex: 0xffffff, hdr: 2.4 },
  w:  { dark: '#0F2647', mid: '#3F8CFF', core: '#FFFFFF', darkHex: 0x0f2647, midHex: 0x3f8cff, coreHex: 0xffffff, hdr: 2.5 },
  e:  { dark: '#132B4D', mid: '#6FA8FF', core: '#FFFFFF', darkHex: 0x132b4d, midHex: 0x6fa8ff, coreHex: 0xffffff, hdr: 2.6 },
  r:  { dark: '#3B0E14', mid: '#FF5252', core: '#FFF5B8', darkHex: 0x3b0e14, midHex: 0xff5252, coreHex: 0xfff5b8, hdr: 3.2 },
};

// Module-level zero-allocation scratch vectors & parameter bags
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _postOpts = {
  worldPos: _vPost,
  dur: 0.42,
  washA: PAL.r.mid,
  washB: PAL.r.core,
  shockwave: 0,
  shockDur: 0.34,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.052,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

// Pre-computed fixed offsets for Post-it ruled task lines & curled corner (zero alloc)
// [localX, localY, localZ, sx, sy, sz, rotX, rotZ, isCorner]
const NOTE_PARTS = [
  // Dark adhesive strip along top back edge
  [0.0, 0.21, -0.022, 0.52, 0.08, 0.012, 0.0, 0.0, 0],
  // Three ruled task lines across front face
  [-0.03, 0.10, 0.024, 0.38, 0.022, 0.008, 0.0, 0.0, 0],
  [-0.06, -0.01, 0.024, 0.32, 0.022, 0.008, 0.0, 0.0, 0],
  [-0.09, -0.12, 0.024, 0.24, 0.022, 0.008, 0.0, 0.0, 0],
  // Curled bottom-right adhesive corner flap
  [0.19, -0.19, 0.055, 0.16, 0.16, 0.016, -0.45, -0.42, 1],
];

// Active per-entity state trackers for cross-event coordination (Q hit snap, W maxActive=1, E recast, R charge)
const _activeQProj = new Map();       // sid -> { handle, hitDone, x, y }
const _activeStickyDebuff = new Map(); // tid -> { handle }
const _activeMilestone = new Map();    // sid -> { oid, handle, x, y, wx, wz, consumed }
const _milestoneByOid = new Map();     // oid -> rec
const _activePivotOrigin = new Map();  // sid -> { handle, x0, y0, wx0, wz0, recastDone }
const _activeCharge = new Map();       // sid -> { windHandle, goHandle, teleId, teleEndId, x0, y0, x1, y1, dx, dy, w, phase }

// Deterministic integer hash in [0, 1) — zero Math.random(), zero heap allocations
function hash01(seed, idx) {
  let h = (seed ^ Math.imul(idx + 1, 374761393)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return (((h ^ (h >>> 16)) >>> 0) % 1000000) / 1000000;
}

function triggerPost(
  k,
  wx,
  wy,
  wz,
  dur,
  washA,
  washB,
  shockwave = 0,
  shockDur = 0.34,
  flash = 0,
  colorWash = 0,
  chroma = 0,
  impactFrame = 0,
  impactDur = 0.052,
  impactMode = 0,
  impactAngle = 0,
) {
  if (!k || typeof k.impactPost !== 'function') return;
  _vPost.set(wx, wy, wz);
  _postOpts.worldPos = _vPost;
  _postOpts.dur = dur;
  _postOpts.washA = washA;
  _postOpts.washB = washB;
  _postOpts.shockwave = shockwave;
  _postOpts.shockDur = shockDur;
  _postOpts.flash = flash;
  _postOpts.colorWash = colorWash;
  _postOpts.chroma = chroma;
  _postOpts.impactFrame = impactFrame;
  _postOpts.impactDur = impactDur;
  _postOpts.impactMode = impactMode;
  _postOpts.impactAngle = impactAngle;
  k.impactPost(_postOpts);
}

function getCasterSocket(k, sid, m, socketName, outVec) {
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, socketName, outVec);
    return outVec;
  }
  const p = k.me(m || {});
  const yDef = socketName === 'feet' ? 0.04 : socketName === 'head' ? 1.45 : 0.85;
  outVec.set(p.x * S, yDef, p.y * S);
  return outVec;
}

function stopHandle(handle) {
  if (handle && typeof handle.isAlive === 'function' && handle.isAlive()) {
    handle.stop();
  }
}

function clearPivotOrigin(sid) {
  if (sid == null) return;
  const rec = _activePivotOrigin.get(sid);
  if (!rec) return;
  rec.recastDone = true;
  _activePivotOrigin.delete(sid);
  stopHandle(rec.handle);
}

function endChargeTelegraphs(k, rec) {
  if (!k || !k.telegraph || !rec) return;
  if (rec.teleId) {
    k.telegraph.end(rec.teleId);
    rec.teleId = '';
  }
  if (rec.teleEndId) {
    k.telegraph.end(rec.teleEndId);
    rec.teleEndId = '';
  }
}

// =============================================================================
// Basic Attack (`AA`) — Gantt-Bar Greatsword Cleave (`Angular Cone`)
// Palette: #102442 / #3F8CFF / #FFF9CC (2.0x)
// =============================================================================

function fireAA(k, a, fromPos, toPos) {
  if (!k || !k.spawnEffect) return true;
  const isLite = !!k.lite;
  const sid = a && a.f;

  getCasterSocket(k, sid, null, 'hand_r', _v0);
  const hx = _v0.x;
  const hy = _v0.y;
  const hz = _v0.z;

  const wx = fromPos ? fromPos.x : hx;
  const wy = fromPos ? fromPos.y : hy;
  const wz = fromPos ? fromPos.z : hz;

  const tx = toPos ? toPos.x : hx;
  const tz = toPos ? toPos.z : hz + 1.25;

  const dx = tx - hx;
  const dz = tz - hz;
  const dist = Math.hypot(dx, dz);
  const aimYaw = dist > 1e-4 ? Math.atan2(dx, dz) : 0;
  const reach = Math.min(1.42, Math.max(1.05, dist > 0.15 ? dist : 1.25));
  const hashCount = isLite ? 5 : 8;

  // Beat 1 (0-45ms): greatsword heft behind right hip + cobalt Fresnel rim pulse
  if (sid != null) {
    k.recoil(sid, 'atk', 0.55);
    k.pulseRim(sid, PAL.aa.midHex, 0.85, 0.14);
  }

  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.045,
    telegraphEnd: 0.045,
    holdStart: 0.025,
    holdEnd: 0.045,
    climaxEnd: 0.135,
    sustainEnd: 0.25,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.wx = wx;
      d.wy = wy;
      d.wz = wz;
      d.aimYaw = aimYaw;
      d.reach = reach;
      d.hashCount = hashCount;

      // Beat 1: clean #FFF9CC milestone diamond glint at weapon_tip
      d.glint = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.4,
        primary: PAL.aa.core,
        secondary: PAL.aa.mid,
        core: PAL.aa.core,
      });

      // Structural dark #102442 underside backing (remains sharp with bloom OFF)
      d.underWedge = ctx.mesh('solid', 'coneWedge', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        fresnelPower: 2.3,
        contactWidth: 0.35,
        hdrBoost: 1.35,
        additive: false,
      });

      // Broad 115-deg cobalt Gantt-bar greatsword cleave ribbon
      d.arc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 4.8,
        hdrBoost: PAL.aa.hdr,
        additive: true,
      });

      // Evenly spaced pale-yellow (#FFF9CC, 2.0x) timeline hashmarks along leading edge
      d.hashes = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: hashCount,
        life: 0.44,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: PAL.aa.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'hand_r', _v0);
        d.hx = _v0.x;
        d.hy = _v0.y;
        d.hz = _v0.z;
        k.socketPos(d.sid, 'weapon_tip', _v1);
        d.wx = _v1.x;
        d.wy = _v1.y;
        d.wz = _v1.z;
      }

      // Beat 1 (0..45ms): diamond glint at weapon_tip
      if (d.glint) {
        const showG = t < 0.11;
        d.glint.setVisible(showG);
        if (showG) {
          const gu = clamp01(t / 0.045);
          const gFade = t < 0.045 ? smoothstep(0.0, 0.02, t) : (1.0 - smoothstep(0.045, 0.11, t));
          d.glint
            .setPos(d.wx, d.wy + 0.04, d.wz)
            .setRot(-HALF_PI * 0.55, d.aimYaw, QUARTER_PI)
            .setScale(lerp(0.18, 0.52, easeOutExpo(gu)))
            .setOpacity(gFade * 0.95)
            .setTime(t);
        }
      }

      // Beat 2-4 (45..165ms cleave + 150ms weight-recovery follow-through)
      const sweepU = remap(t, 0.045, 0.165);
      const sweepEase = easeOutExpo(sweepU);
      const active = t >= 0.040 && t < 0.43;
      const erode = smoothstep(0.175, 0.42, t);
      const fadeOut = 1.0 - smoothstep(0.22, 0.43, t);

      // 115-degree (~2.0 rad) horizontal-canted swing from right hip to left shoulder
      const halfSpan = 1.00;
      const swingYaw = d.aimYaw + lerp(-halfSpan * 0.55, halfSpan * 0.55, sweepEase);

      if (d.underWedge) {
        const showW = active && fadeOut > 0.01;
        d.underWedge.setVisible(showW);
        if (showW) {
          const wR = d.reach * lerp(0.55, 1.04, sweepEase);
          d.underWedge
            .setPos(d.hx, d.hy - 0.04, d.hz)
            .setRot(0.14, swingYaw, -0.22)
            .setScale(wR * 1.15, 0.36, wR)
            .setOpacity(0.82 * fadeOut)
            .setDissolve(erode)
            .setHdr(lerp(1.05, 1.45, beats.climax))
            .setTime(t);
        }
      }

      if (d.arc) {
        const showA = active && fadeOut > 0.01;
        d.arc.setVisible(showA);
        if (showA) {
          const rotY = HALF_PI - d.aimYaw - ARC_MID_THETA + lerp(-0.85, 0.35, sweepEase);
          const arcR = d.reach * lerp(0.74, 1.06, sweepEase);
          d.arc
            .setPos(d.hx, d.hy + 0.04, d.hz)
            .setRot(0.16, rotY, -0.22)
            .setScale(arcR, 0.62, arcR)
            .setOpacity(0.95 * fadeOut)
            .setDissolve(erode)
            .setHdr(lerp(1.25, PAL.aa.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Gantt-bar leading-edge timeline hashmarks drifting outward in aftermath
      if (d.hashes) {
        const count = d.hashCount;
        const driftU = remap(t, 0.165, 0.43);
        for (let i = 0; i < count; i += 1) {
          const frac = count > 1 ? i / (count - 1) : 0.5;
          const revealed = sweepEase >= frac * 0.85;
          if (!active || !revealed || fadeOut <= 0.02) {
            d.hashes.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const ang = d.aimYaw + lerp(-halfSpan, halfSpan, frac);
          const rad = d.reach * (0.94 + driftU * 0.28);
          const px = d.hx + Math.sin(ang) * rad;
          const pz = d.hz + Math.cos(ang) * rad;
          const py = d.hy + 0.06 + (frac - 0.5) * 0.16 + driftU * 0.14;
          const isMajor = (i & 1) === 0;
          const tickLen = (isMajor ? 0.22 : 0.13) * fadeOut;
          const tickThick = 0.036 * fadeOut;
          d.hashes.setInstance(
            i,
            px, py, pz,
            0.16, ang, -0.22,
            tickThick, tickThick * 0.9, tickLen,
            isMajor ? PAL.aa.core : PAL.aa.mid,
            isMajor ? lerp(1.5, PAL.aa.hdr, beats.climax) : 1.15,
          );
        }
      }
    },
  });

  // Miss / blind path: completes arc cleanly with zero sparks or light pulse
  if (a && a.miss) return false;
  return true;
}

function hitAA(k, a, hitPos) {
  if (!k || !k.spawnEffect || (a && a.miss)) return;
  const isLite = !!k.lite;
  const tid = a && a.t;
  const hx = hitPos ? hitPos.x : 0;
  const hy = hitPos ? hitPos.y : 0.85;
  const hz = hitPos ? hitPos.z : 0;

  // Target hit flash + pooled PointLight (peak 6, 0.15s)
  if (tid != null) {
    k.pulseRim(tid, PAL.aa.coreHex, 1.05, 0.14);
  }
  k.lightWorld(hx, hy + 0.12, hz, PAL.aa.coreHex, 6, 0.15);

  k.spawnEffect({
    dur: 0.36,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.18,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;

      // Sharp blue-yellow timeline cleave cross at target chest
      d.cross = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.8,
        primary: PAL.aa.mid,
        secondary: PAL.aa.core,
        core: PAL.aa.core,
      });

      // 6 drifting date-tick hash shards ejected via deterministic RNG
      d.ticks = ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        spreadRadius: 0.14,
        count: isLite ? 4 : 6,
        delay: 0.0,
        life: 0.34,
        speedMin: 1.6,
        speedMax: 3.8,
        upMin: 0.6,
        upMax: 2.0,
        drag: 3.4,
        gravity: 3.2,
        scaleMin: 0.09,
        scaleMax: 0.17,
        aspectX: 0.55,
        aspectY: 1.65,
        aspectZ: 0.55,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: PAL.aa.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.cross) {
        const u = clamp01(t / 0.24);
        const fade = 1.0 - smoothstep(0.08, 0.24, t);
        d.cross.setVisible(fade > 0.01);
        if (fade > 0.01) {
          d.cross
            .setPos(d.hx, d.hy, d.hz)
            .setRot(0, ctx.cameraPos ? Math.atan2(ctx.cameraPos.x - d.hx, ctx.cameraPos.z - d.hz) : 0, QUARTER_PI)
            .setScale(lerp(0.32, 0.92, easeOutExpo(u)))
            .setOpacity(fade)
            .setTime(t);
        }
      }
    },
  });
}

// =============================================================================
// Q — Sticky Note (`projectile`, `Architectural Drop`)
// Palette: #383214 / #FFF1A8 / #FFFFFF (2.4x)
// =============================================================================

function spawnStickySlapAndDebuff(k, sid, tid, wx, wy, wz) {
  if (!k || !k.spawnEffect) return;
  const isLite = !!k.lite;

  // Replace existing Sticky Note debuff on same target cleanly
  if (tid != null) {
    const prev = _activeStickyDebuff.get(tid);
    if (prev) {
      _activeStickyDebuff.delete(tid);
      stopHandle(prev.handle);
    }
  }

  // Beat 3 Climax: #FFFFFF (2.4x) paper-slap flash + bloom + light
  k.bloomPulse(0.40, 0.12);
  k.lightWorld(wx, wy + 0.15, wz, PAL.q.midHex, 9, 0.22);
  if (tid != null) {
    k.pulseRim(tid, PAL.q.midHex, 1.35, 0.22);
  }

  const totalDur = Q_SLOW_SEC + 0.45; // 1500ms slow + 450ms peeling aftermath
  const partCount = isLite ? 3 : 5;

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.050,   // 50ms flat-spin lock snap
    climaxEnd: 0.145,
    sustainEnd: Q_SLOW_SEC,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.tid = tid;
      d.wx = wx;
      d.wy = wy;
      d.wz = wz;
      d.fx = wx;
      d.fz = wz;
      d.faceYaw = 0;

      // Impact slap flash reticle (square orthogonal paper-slap cue)
      d.slapFlash = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.6,
        primary: PAL.q.core,
        secondary: PAL.q.mid,
        core: PAL.q.core,
      });

      // Curved/beveled 3D Sticky Note plaque stuck flush onto victim chest (DEPTH_FADE_GLSL)
      d.plaque = ctx.mesh('solid', 'box', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.1,
        contactWidth: 0.45,
        hdrBoost: 1.55,
        additive: false,
      });

      // Ruled task lines, dark adhesive backing, and fluttering curled bottom-right corner
      d.details = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: partCount,
        life: totalDur,
        colorA: PAL.q.dark,
        colorB: PAL.q.core,
        hdr: 1.6,
      });

      // Subtle slow-debuff ground decal at victim feet
      d.slowRing = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -0.7,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
      });

      // Beat 5 (1500-1950ms): 5 tiny yellow paper flecks drifting downward on peel-off
      d.flecks = ctx.burstInstanced('shard', {
        origin: { x: wx, y: wy, z: wz },
        spreadRadius: 0.22,
        count: isLite ? 3 : 5,
        delay: Q_SLOW_SEC,
        life: 0.44,
        speedMin: 0.4,
        speedMax: 1.3,
        upMin: 0.2,
        upMax: 0.9,
        drag: 2.8,
        gravity: 3.6,
        scaleMin: 0.08,
        scaleMax: 0.14,
        aspectX: 1.2,
        aspectY: 0.2,
        aspectZ: 1.1,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.5,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.tid != null && k.ent(d.tid)) {
        k.socketPos(d.tid, 'chest', _v0);
        d.wx = _v0.x;
        d.wy = _v0.y;
        d.wz = _v0.z;
        k.socketPos(d.tid, 'feet', _v1);
        d.fx = _v1.x;
        d.fz = _v1.z;
      }

      // Face plaque outward toward camera so Sticky Note reads unmistakably on enemy torso
      if (ctx.cameraPos) {
        d.faceYaw = Math.atan2(ctx.cameraPos.x - d.wx, ctx.cameraPos.z - d.wz);
      }
      const fwdX = Math.sin(d.faceYaw);
      const fwdZ = Math.cos(d.faceYaw);
      const rightX = Math.cos(d.faceYaw);
      const rightZ = -Math.sin(d.faceYaw);

      // Slap flash during Beat 3 climax (0..220ms)
      if (d.slapFlash) {
        const showF = t < 0.22;
        d.slapFlash.setVisible(showF);
        if (showF) {
          const fu = clamp01(t / 0.22);
          const fFade = t < 0.05 ? smoothstep(0.0, 0.05, t) : (1.0 - smoothstep(0.05, 0.22, t));
          d.slapFlash
            .setPos(d.wx + fwdX * 0.34, d.wy, d.wz + fwdZ * 0.34)
            .setRot(0, d.faceYaw, 0)
            .setScale(lerp(0.35, 1.12, easeOutExpo(fu)))
            .setOpacity(fFade)
            .setTime(t);
        }
      }

      // Stuck 3D Sticky Note plaque on torso + Beat 5 peel-back dissolution
      const peelU = beats.aftermath; // 0 during 1500ms slow, 0->1 over 1500..1950ms
      const lockU = clamp01(t / 0.055);
      const slapScale = lerp(1.32, 1.0, easeOutBack(lockU));
      const peelTiltX = -peelU * 0.61; // ~35 deg adhesive peel-back
      const px = d.wx + fwdX * (0.31 + peelU * 0.14);
      const py = d.wy + 0.02 - peelU * 0.10;
      const pz = d.wz + fwdZ * (0.31 + peelU * 0.14);

      if (d.plaque) {
        const op = (1.0 - smoothstep(0.75, 1.0, peelU)) * 0.96;
        d.plaque.setVisible(op > 0.01);
        if (op > 0.01) {
          d.plaque
            .setPos(px, py, pz)
            .setRot(peelTiltX, d.faceYaw, Math.sin(t * 2.6) * 0.04)
            .setScale(0.54 * slapScale, 0.54 * slapScale, 0.036)
            .setOpacity(op)
            .setDissolve(peelU)
            .setHdr(lerp(1.25, PAL.q.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Ruled task lines, dark adhesive strip, and fluttering bottom-right curled corner
      if (d.details) {
        const env = (1.0 - smoothstep(0.65, 1.0, peelU)) * slapScale;
        const flutter = Math.sin(t * 9.5) * 0.14 + peelU * 0.62;
        for (let i = 0; i < partCount; i += 1) {
          const p = NOTE_PARTS[i === partCount - 1 && isLite ? 4 : i];
          if (env <= 0.02) {
            d.details.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const isCorner = p[8] === 1;
          const lx = p[0] * slapScale;
          const ly = p[1] * slapScale;
          const lz = (p[2] + (isCorner ? flutter * 0.08 : 0)) * slapScale;
          const ix = px + rightX * lx + fwdX * lz;
          const iy = py + ly;
          const iz = pz + rightZ * lx + fwdZ * lz;
          d.details.setInstance(
            i,
            ix, iy, iz,
            peelTiltX + p[6] - (isCorner ? flutter : 0),
            d.faceYaw,
            p[7],
            p[3] * env, p[4] * env, p[5] * env,
            isCorner ? PAL.q.core : PAL.q.dark,
            isCorner ? lerp(1.5, PAL.q.hdr, beats.climax) : 0.85,
          );
        }
      }

      // Ground slow-debuff square decal while 40% slow is active
      if (d.slowRing) {
        const ringOp = 0.58 * (1.0 - peelU) * smoothstep(0.0, 0.08, t);
        d.slowRing.setVisible(ringOp > 0.01);
        if (ringOp > 0.01) {
          d.slowRing
            .setPos(d.fx, 0.06, d.fz)
            .setRot(-HALF_PI, 0, t * 0.65)
            .setScale(1.05, 1.05, 1.0)
            .setOpacity(ringOp)
            .setTime(t);
        }
      }
    },
    onDispose() {
      if (tid != null) {
        const cur = _activeStickyDebuff.get(tid);
        if (cur && cur.handle === handle) _activeStickyDebuff.delete(tid);
      }
    },
  });

  if (tid != null && handle) {
    _activeStickyDebuff.set(tid, { handle });
  }
}

function fireQStickyNote(k, m) {
  if (!k || !k.spawnEffect) return false;
  const isLite = !!k.lite;
  const sid = m && m.sid;
  const me = k.me(m || {});
  const sx = fin(m && m.x) ? m.x : me.x;
  const sy = fin(m && m.y) ? m.y : me.y;
  const ang = k.ang(m || {});
  const dx0 = fin(m && m.dx) ? m.dx : Math.cos(ang);
  const dy0 = fin(m && m.dy) ? m.dy : Math.sin(ang);
  const dLen = Math.hypot(dx0, dy0) || 1;
  const dx = dx0 / dLen;
  const dy = dy0 / dLen;

  const rangePx = fin(m && m.range) && m.range > 0 ? m.range : Q_RANGE;
  const speedPx = fin(m && m.speed) && m.speed > 0 ? m.speed : Q_SPEED;
  const widthPx = fin(m && m.width) && m.width > 0 ? m.width : Q_WIDTH;
  const flightSec = Math.max(0.14, Math.min(0.85, rangePx / speedPx));
  const missDropSec = 0.36;
  const totalDur = flightSec + missDropSec;
  const aimYaw = Math.atan2(dx, dy);
  const partCount = isLite ? 3 : 5;

  // Beat 1 (0-40ms): hand_r flick recoil + pale-yellow rim cue
  if (sid != null) {
    k.recoil(sid, 'q', 0.35);
    k.pulseRim(sid, PAL.q.midHex, 0.95, 0.16);
  }

  getCasterSocket(k, sid, m, 'hand_r', _v0);
  const startWx = _v0.x;
  const startWy = Math.max(0.65, _v0.y);
  const startWz = _v0.z;
  const endWx = (sx + dx * rangePx) * S;
  const endWz = (sy + dy * rangePx) * S;

  // Beat 2 (0-80ms): authoritative 620 x 70 px paper-flight guide via telegraph.js
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: sx,
      y: sy,
      mode: 2,
      a: rangePx * S,
      b: (widthPx * 0.5) * S,
      ext: rangePx * S * 1.06,
      rot: -Math.atan2(dy, dx),
      color: PAL.q.midHex,
      delay: 0.10,
    });
  }

  // Terminate any prior in-flight Q projectile from same caster
  if (sid != null) {
    const old = _activeQProj.get(sid);
    if (old) {
      _activeQProj.delete(sid);
      stopHandle(old.handle);
    }
  }

  const projRec = { handle: null, hitDone: false, x: sx, y: sy };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.04,
    telegraphEnd: 0.08,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.12,
    sustainEnd: flightSec,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.startWx = startWx;
      d.startWy = startWy;
      d.startWz = startWz;
      d.endWx = endWx;
      d.endWz = endWz;
      d.dx = dx;
      d.dy = dy;
      d.aimYaw = aimYaw;
      d.flightSec = flightSec;
      d.missDropSec = missDropSec;
      d.trailInit = false;

      // Beat 1: quick #FFFFFF paper-peel edge glint at hand_r
      d.peelGlint = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.6,
        primary: PAL.q.core,
        secondary: PAL.q.mid,
        core: PAL.q.core,
      });

      // Oversized beveled 3D pale-yellow Post-it square (0.55m x 0.55m)
      d.note = ctx.mesh('solid', 'box', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.35,
        hdrBoost: 1.75,
        additive: false,
      });

      // Dark adhesive back, ruled lines, and curled adhesive corner locked to tumbling Post-it
      d.parts = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: partCount,
        life: totalDur,
        colorA: PAL.q.dark,
        colorB: PAL.q.core,
        hdr: 1.7,
      });

      // Slender paper-dust ribbon trail behind tumbling Post-it
      d.trail = ctx.trail({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 4.5,
        hdrBoost: 1.65,
        additive: true,
      });

      // Miss-path max-range paper flecks drifting down if Q hits empty lane
      d.missFlecks = ctx.burstInstanced('shard', {
        origin: { x: endWx, y: 0.45, z: endWz },
        spreadRadius: 0.28,
        count: isLite ? 3 : 5,
        delay: flightSec,
        life: missDropSec,
        speedMin: 0.3,
        speedMax: 1.1,
        upMin: 0.1,
        upMax: 0.7,
        drag: 2.8,
        gravity: 3.4,
        scaleMin: 0.08,
        scaleMax: 0.14,
        aspectX: 1.2,
        aspectY: 0.18,
        aspectZ: 1.1,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Beat 1 hand_r peel glint
      if (d.peelGlint) {
        const showG = t < 0.095;
        d.peelGlint.setVisible(showG);
        if (showG) {
          const gf = t < 0.04 ? smoothstep(0.0, 0.04, t) : (1.0 - smoothstep(0.04, 0.095, t));
          d.peelGlint
            .setPos(d.startWx, d.startWy + 0.06, d.startWz)
            .setRot(0, d.aimYaw, 0)
            .setScale(lerp(0.22, 0.62, clamp01(t / 0.06)))
            .setOpacity(gf * 0.95)
            .setTime(t);
        }
      }

      const inFlight = t <= d.flightSec;
      const u = clamp01(t / d.flightSec);
      const missU = inFlight ? 0 : clamp01((t - d.flightSec) / d.missDropSec);

      // Position along firing line with subtle vertical arc; flutters down on max-range miss
      const px = lerp(d.startWx, d.endWx, u) + (inFlight ? 0 : Math.sin(missU * PI * 2.2) * 0.16);
      const pz = lerp(d.startWz, d.endWz, u) + (inFlight ? 0 : Math.cos(missU * PI * 1.8) * 0.12);
      const py = inFlight
        ? lerp(d.startWy, 0.82, u) + Math.sin(u * PI) * 0.18
        : lerp(0.82, 0.07, easeOutQuad(missU));

      projRec.x = px / S;
      projRec.y = pz / S;

      // End-over-end tumble in flight -> flattens gently on miss flutter-down
      const tumbleX = inFlight ? t * 14.5 : lerp(d.flightSec * 14.5, HALF_PI, easeOutCubic(missU));
      const tiltZ = inFlight ? Math.sin(t * 9.0) * 0.25 : Math.sin(missU * PI * 3.0) * 0.28;
      const op = 1.0 - smoothstep(0.55, 1.0, missU);

      if (d.note) {
        d.note.setVisible(op > 0.01);
        if (op > 0.01) {
          d.note
            .setPos(px, py, pz)
            .setRot(tumbleX, d.aimYaw, tiltZ)
            .setScale(0.55, 0.55, 0.042)
            .setOpacity(op)
            .setDissolve(missU)
            .setHdr(lerp(1.35, PAL.q.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Sync dark backing + ruled lines + curled corner along tumbled local axes
      if (d.parts) {
        const cosX = Math.cos(tumbleX);
        const sinX = Math.sin(tumbleX);
        const sinY = Math.sin(d.aimYaw);
        const cosY = Math.cos(d.aimYaw);
        for (let i = 0; i < partCount; i += 1) {
          const p = NOTE_PARTS[i === partCount - 1 && isLite ? 4 : i];
          if (op <= 0.02) {
            d.parts.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          // Rotate local (lx, ly, lz) by Rx(tumbleX) then Ry(aimYaw)
          const lx = p[0];
          const ry = p[1] * cosX - p[2] * sinX;
          const rz = p[1] * sinX + p[2] * cosX;
          const wxOff = lx * cosY + rz * sinY;
          const wzOff = -lx * sinY + rz * cosY;
          const isCorner = p[8] === 1;
          d.parts.setInstance(
            i,
            px + wxOff, py + ry, pz + wzOff,
            tumbleX + p[6], d.aimYaw, tiltZ + p[7],
            p[3] * op, p[4] * op, p[5] * op,
            isCorner ? PAL.q.core : PAL.q.dark,
            isCorner ? PAL.q.hdr : 0.85,
          );
        }
      }

      if (d.trail) {
        _v2.set(px, py, pz);
        if (!d.trailInit) {
          d.trail.reset(_v2);
          d.trailInit = true;
        } else if (inFlight) {
          d.trail.push(_v2, ctx.cameraPos, 0.24);
        }
        d.trail.setOpacity(inFlight ? 0.78 : (1.0 - missU) * 0.45);
        d.trail.setTime(t);
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = _activeQProj.get(sid);
        if (cur && cur.handle === handle) _activeQProj.delete(sid);
      }
    },
  });

  projRec.handle = handle;
  if (sid != null && handle) {
    _activeQProj.set(sid, projRec);
  }
  return true;
}

function handleQHit(k, m) {
  const sid = m && m.sid;
  const tid = m && m.id;

  // Stop the in-flight Post-it immediately on first enemy hit (no piercing)
  if (sid != null) {
    const proj = _activeQProj.get(sid);
    if (proj) {
      proj.hitDone = true;
      _activeQProj.delete(sid);
      stopHandle(proj.handle);
    }
  }

  let wx = 0;
  let wy = 0.85;
  let wz = 0;
  if (tid != null && k.ent(tid)) {
    k.socketPos(tid, 'chest', _v0);
    wx = _v0.x;
    wy = _v0.y;
    wz = _v0.z;
  } else if (fin(m && m.x, m && m.y)) {
    wx = m.x * S;
    wz = m.y * S;
  } else {
    const p = k.at(m || {});
    wx = p.x * S;
    wz = p.y * S;
  }

  spawnStickySlapAndDebuff(k, sid, tid, wx, wy, wz);
  return true;
}

// =============================================================================
// W — Milestone (`place` beacon, `Architectural Drop`)
// Palette: #0F2647 / #3F8CFF / #FFFFFF (2.5x)
// =============================================================================

function spawnMilestoneOutro(k, wx, wz, shattered) {
  if (!k || !k.spawnEffect) return;
  const isLite = !!k.lite;

  if (shattered) {
    k.bloomPulse(0.46, 0.14);
    k.lightWorld(wx, 1.0, wz, PAL.w.coreHex, 12, 0.24);
  }

  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.11,
    sustainEnd: 0.22,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.shattered = shattered;

      // Crisp crystal shatter or gentle downward dissolve flash
      d.ring = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: shattered ? 3.2 : -1.2,
        primary: shattered ? PAL.w.core : PAL.w.mid,
        secondary: PAL.w.mid,
        core: PAL.w.core,
      });

      d.shards = ctx.burstInstanced('shard', {
        origin: { x: wx, y: shattered ? 0.85 : 0.45, z: wz },
        spreadRadius: 0.32,
        count: shattered ? (isLite ? 8 : 16) : (isLite ? 6 : 12),
        delay: 0.0,
        life: 0.42,
        speedMin: shattered ? 2.6 : 0.35,
        speedMax: shattered ? 6.2 : 1.15,
        upMin: shattered ? 1.0 : 1.6,
        upMax: shattered ? 3.6 : 3.4,
        drag: shattered ? 2.6 : 1.8,
        gravity: shattered ? 7.5 : -0.6,
        scaleMin: shattered ? 0.14 : 0.08,
        scaleMax: shattered ? 0.26 : 0.16,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: shattered ? PAL.w.hdr : 1.75,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.ring) {
        const u = clamp01(t / 0.36);
        const fade = 1.0 - smoothstep(0.15, 1.0, u);
        d.ring.setVisible(fade > 0.01);
        if (fade > 0.01) {
          const scl = d.shattered
            ? lerp(0.55, 1.85, easeOutExpo(u))
            : lerp(1.15, 0.35, easeOutQuad(u));
          d.ring
            .setPos(d.wx, d.shattered ? 0.22 : 0.08, d.wz)
            .setRot(-HALF_PI, 0, QUARTER_PI + t * (d.shattered ? 2.8 : -0.8))
            .setScale(scl, scl, 1.0)
            .setOpacity(fade * (d.shattered ? 1.0 : 0.65))
            .setTime(t);
        }
      }
    },
  });
}

function consumeMilestone(k, sid, shattered = true) {
  if (sid == null) return false;
  const rec = _activeMilestone.get(sid);
  if (!rec) return false;
  rec.consumed = true;
  _activeMilestone.delete(sid);
  if (rec.oid) _milestoneByOid.delete(rec.oid);
  stopHandle(rec.handle);
  spawnMilestoneOutro(k, rec.wx, rec.wz, shattered);
  return true;
}

function handleMilestoneEnd(k, m) {
  if (!m) return false;
  let rec = m.oid ? _milestoneByOid.get(m.oid) : null;
  if (!rec && m.sid != null) rec = _activeMilestone.get(m.sid);
  if (!rec) return false;
  if (rec.oid) _milestoneByOid.delete(rec.oid);
  if (rec.sid != null && _activeMilestone.get(rec.sid) === rec) {
    _activeMilestone.delete(rec.sid);
  }
  const alreadyConsumed = rec.consumed;
  rec.consumed = true;
  stopHandle(rec.handle);
  if (!alreadyConsumed) {
    spawnMilestoneOutro(k, rec.wx, rec.wz, !!m.boom);
  }
  return true;
}

function plantWMilestone(k, m, xSim, ySim) {
  if (!k || !k.spawnEffect) return false;
  const isLite = !!k.lite;
  const sid = m && m.sid;
  const oid = (m && m.oid) || '';
  const radiusPx = fin(m && m.r) && m.r > 0 ? m.r : W_BEACON_R;
  const radiusW = radiusPx * S;
  const lifeSec = fin(m && m.ms) && m.ms > 0 ? Math.min(10.0, Math.max(1.0, m.ms / 1000)) : W_BEACON_SEC;
  const wx = xSim * S;
  const wz = ySim * S;

  // Enforce maxActive: 1 cleanly (old Milestone dissolves downward into rising cobalt diamond dust)
  if (sid != null && _activeMilestone.has(sid)) {
    consumeMilestone(k, sid, false);
  }

  // Beat 1 (0-50ms): pointer recoil + cobalt Fresnel rim pulse + hand_r diamond wireframe cue
  if (sid != null) {
    k.recoil(sid, 'w', 0.40);
    k.pulseRim(sid, PAL.w.midHex, 1.0, 0.20);
  }
  getCasterSocket(k, sid, m, 'hand_r', _v0);
  const handWx = _v0.x;
  const handWy = _v0.y;
  const handWz = _v0.z;

  // Beat 3 climax cues (50ms spike): bloom + pooled PointLight (peak 11, 0.28s)
  k.bloomPulse(0.44, 0.14);
  k.lightWorld(wx, 1.25, wz, PAL.w.midHex, 11, 0.28);

  const totalDur = lifeSec + 0.42;
  const linkDots = isLite ? 6 : 10;
  const rec = { oid, sid, handle: null, x: xSim, y: ySim, wx, wz, consumed: false };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.050,
    telegraphEnd: 0.050,
    holdStart: 0.0,
    holdEnd: 0.050,    // 50ms vertical drop-shadow convergence hold
    climaxEnd: 0.190,  // 140ms skyward beacon lance
    sustainEnd: lifeSec,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = wx;
      d.wz = wz;
      d.radiusW = radiusW;
      d.handWx = handWx;
      d.handWy = handWy;
      d.handWz = handWz;
      d.lifeSec = lifeSec;
      d.linkDots = linkDots;
      d.outroSpawned = false;

      // Beat 1 (0-85ms): miniature cobalt diamond wireframe spinning briefly above hand_r
      d.handCue = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 3.4,
        primary: PAL.w.core,
        secondary: PAL.w.mid,
        core: PAL.w.core,
      });

      // Beat 2 + 4: authoritative r = 60 px (0.60m) cobalt diamond ground socket bezel
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.45,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
      });

      // Beat 3 (50-190ms): #FFFFFF (2.5x) vertical beacon lance shooting 3.2m skyward
      d.lance = ctx.mesh('beam', 'beam', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 5.5,
        contactWidth: 0.65,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      // Beat 4: beveled dark steel pedestal (#0F2647) with DEPTH_FADE_GLSL floor seam
      d.pedestal = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.5,
        contactWidth: 0.55,
        hdrBoost: 1.35,
        additive: false,
      });

      // Beat 4: tall cobalt-blue diamond milestone obelisk (1.8m tall, crystal facets)
      d.obelisk = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 1.85,
        contactWidth: 0.60,
        hdrBoost: 1.85,
        additive: false,
      });

      // Rotating Q1-Q4 holographic date pennant (4 crisp quarter-flag vanes at apex)
      d.pennants = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: totalDur,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 2.0,
      });

      // Pulsing dotted cobalt sightline linking Roadmap chest -> Milestone while E recast is live
      d.sightline = ctx.swarmInstanced('glint', {
        mode: 'custom',
        manual: true,
        count: linkDots,
        life: totalDur,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const spikeU = remap(t, 0.050, 0.160);
      const spikeEase = easeOutBack(spikeU);
      const dissolveU = beats.aftermath; // 0 during 8s, 0->1 over last 420ms
      const pivotActive = d.sid != null && _activePivotOrigin.has(d.sid);
      const priorityBoost = pivotActive ? (1.28 + 0.22 * Math.sin(t * 10.0)) : 1.0;

      // Beat 1 (0..90ms): miniature cobalt diamond wireframe cue above hand_r
      if (d.handCue) {
        const showH = t < 0.095;
        d.handCue.setVisible(showH);
        if (showH) {
          if (d.sid != null && k.ent(d.sid)) {
            k.socketPos(d.sid, 'hand_r', _v1);
            d.handWx = _v1.x;
            d.handWy = _v1.y;
            d.handWz = _v1.z;
          }
          const hFade = t < 0.050 ? smoothstep(0.0, 0.025, t) : (1.0 - smoothstep(0.050, 0.095, t));
          d.handCue
            .setPos(d.handWx, d.handWy + 0.16, d.handWz)
            .setRot(-HALF_PI * 0.4, ctx.cameraPos ? Math.atan2(ctx.cameraPos.x - d.handWx, ctx.cameraPos.z - d.handWz) : 0, QUARTER_PI + t * 8.0)
            .setScale(lerp(0.20, 0.46, clamp01(t / 0.050)))
            .setOpacity(hFade * 0.95)
            .setTime(t);
        }
      }

      // Ground diamond socket bezel (exact r = 0.60m => diameter 1.20m)
      if (d.bezel) {
        const bScale = t < 0.050
          ? lerp(d.radiusW * 2.55, d.radiusW * 2.0, easeInQuad(t / 0.050))
          : d.radiusW * 2.0 * (pivotActive ? 1.08 : 1.0);
        const bOp = (1.0 - dissolveU) * (pivotActive ? 0.96 : 0.76);
        d.bezel.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          d.bezel
            .setPos(d.wx, 0.06, d.wz)
            .setRot(-HALF_PI, 0, QUARTER_PI + (pivotActive ? t * 1.1 : t * 0.25))
            .setScale(bScale, bScale, 1.0)
            .setOpacity(bOp)
            .setTime(t);
        }
      }

      // Vertical skyward beacon lance (Beat 3 climax 50..210ms, plus subtle core spine when pivot active)
      if (d.lance) {
        const climaxActive = t >= 0.048 && t < 0.24;
        const showL = climaxActive || (pivotActive && dissolveU < 0.85);
        d.lance.setVisible(showL);
        if (showL) {
          if (climaxActive) {
            const lu = remap(t, 0.048, 0.24);
            const lFade = 1.0 - smoothstep(0.35, 1.0, lu);
            const rad = lerp(0.55, 0.18, easeOutExpo(lu));
            d.lance
              .setPos(d.wx, 0.05, d.wz)
              .setRot(-HALF_PI, 0, 0)
              .setScale(rad, rad, lerp(0.8, 3.2, easeOutExpo(lu)))
              .setProgress(1.0)
              .setOpacity(lFade)
              .setDissolve(smoothstep(0.45, 1.0, lu))
              .setHdr(PAL.w.hdr)
              .setTime(t);
          } else {
            const pulse = 0.34 + 0.16 * Math.sin(t * 9.0);
            d.lance
              .setPos(d.wx, 0.06, d.wz)
              .setRot(-HALF_PI, 0, 0)
              .setScale(0.22, 0.22, 2.35)
              .setProgress(1.0)
              .setOpacity(pulse * (1.0 - dissolveU))
              .setDissolve(dissolveU)
              .setHdr(1.85)
              .setTime(t);
          }
        }
      }

      // Beveled steel pedestal (#0F2647)
      if (d.pedestal) {
        const showP = t >= 0.045 && dissolveU < 0.98;
        d.pedestal.setVisible(showP);
        if (showP) {
          const pScale = clamp01(spikeEase);
          d.pedestal
            .setPos(d.wx, 0.0, d.wz)
            .setRot(0, QUARTER_PI, 0)
            .setScale(0.76 * pScale, 0.22 * pScale * (1.0 - dissolveU * 0.6), 0.76 * pScale)
            .setOpacity(0.95 * (1.0 - dissolveU))
            .setDissolve(dissolveU)
            .setHdr(1.15 * priorityBoost)
            .setTime(t);
        }
      }

      // Sculpted tall cobalt diamond obelisk (1.8m tall)
      if (d.obelisk) {
        const showO = t >= 0.045 && dissolveU < 0.98;
        d.obelisk.setVisible(showO);
        if (showO) {
          const dropY = t < 0.11 ? lerp(1.65, 0.18, easeOutExpo(remap(t, 0.045, 0.11))) : 0.18;
          const hScale = 1.02 * (1.0 - dissolveU * 0.55); // dropMonolith base height 1.6 -> ~1.63 + 0.18 = 1.81m
          d.obelisk
            .setPos(d.wx, dropY - dissolveU * 0.28, d.wz)
            .setRot(0, QUARTER_PI + Math.sin(t * 1.4) * 0.06, 0)
            .setScale(0.50, Math.max(0.05, hScale), 0.50)
            .setOpacity(0.92 * (1.0 - dissolveU))
            .setDissolve(dissolveU)
            .setHdr(lerp(1.45, PAL.w.hdr, Math.max(beats.climax, pivotActive ? 0.55 : 0.0)))
            .setTime(t);
        }
      }

      // Rotating Q1-Q4 holographic date pennant vanes at apex (y = 1.84m)
      if (d.pennants) {
        const showV = t >= 0.08 && dissolveU < 0.95;
        const env = showV ? smoothstep(0.08, 0.16, t) * (1.0 - dissolveU) : 0;
        const activeQ = Math.floor(t * 2.0) & 3;
        const spin = t * 1.55;
        for (let i = 0; i < 4; i += 1) {
          if (env <= 0.02) {
            d.pennants.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const ang = spin + i * HALF_PI;
          const distR = 0.28;
          const vx = d.wx + Math.cos(ang) * distR;
          const vz = d.wz + Math.sin(ang) * distR;
          const vy = 1.72 + Math.sin(t * 3.2 + i * HALF_PI) * 0.04;
          const isQuarterLit = i === activeQ || pivotActive;
          // Stepped Q1..Q4 Gantt bar pennant silhouette
          const w = (0.34 - i * 0.035) * env;
          const h = (0.14 + (i === activeQ ? 0.04 : 0)) * env;
          d.pennants.setInstance(
            i,
            vx, vy, vz,
            0, -ang + HALF_PI, 0,
            w, h, 0.024 * env,
            isQuarterLit ? PAL.w.core : PAL.w.mid,
            isQuarterLit ? PAL.w.hdr * 0.92 : 1.35,
          );
        }
      }

      // Dotted cobalt priority sightline from Roadmap chest -> Milestone when E recast is live
      if (d.sightline) {
        if (!pivotActive || dissolveU > 0.2 || d.sid == null || !k.ent(d.sid)) {
          for (let i = 0; i < d.linkDots; i += 1) {
            d.sightline.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
          }
        } else {
          k.socketPos(d.sid, 'chest', _v0);
          const cx = _v0.x;
          const cy = _v0.y + 0.08;
          const cz = _v0.z;
          const scroll = (t * 2.2) % 1.0;
          for (let i = 0; i < d.linkDots; i += 1) {
            const frac = (i / d.linkDots + scroll) % 1.0;
            const arch = Math.sin(frac * PI) * 0.42;
            const sx = lerp(cx, d.wx, frac);
            const sy = lerp(cy, 1.45, frac) + arch;
            const sz = lerp(cz, d.wz, frac);
            const szDot = (0.14 + 0.08 * Math.sin(frac * PI)) * (1.0 - dissolveU);
            d.sightline.setInstance(
              i,
              sx, sy, sz,
              0, 0, 0,
              szDot, szDot, szDot,
              (i & 1) === 0 ? PAL.w.core : PAL.w.mid,
              2.1,
            );
          }
        }
      }

      // Natural 8s expiry diamond-dust dissolve burst at Beat 5 boundary
      if (!d.outroSpawned && t >= d.lifeSec) {
        d.outroSpawned = true;
        spawnMilestoneOutro(k, d.wx, d.wz, false);
      }
    },
    onDispose() {
      if (oid && _milestoneByOid.get(oid) === rec) _milestoneByOid.delete(oid);
      if (sid != null && _activeMilestone.get(sid) === rec) _activeMilestone.delete(sid);
    },
  });

  rec.handle = handle;
  if (sid != null && handle) _activeMilestone.set(sid, rec);
  if (oid && handle) _milestoneByOid.set(oid, rec);
  return true;
}

// =============================================================================
// E — Pivot (`dash` + `3000 ms` recast, `Linear Rail`)
// Palette: #132B4D / #6FA8FF / #FFFFFF (2.6x)
// =============================================================================

function spawnEOriginAnchor(k, sid, x0, y0) {
  if (!k || !k.spawnEffect) return;
  clearPivotOrigin(sid);

  const wx0 = x0 * S;
  const wz0 = y0 * S;
  const rec = { handle: null, x0, y0, wx0, wz0, recastDone: false };

  const handle = k.spawnEffect({
    dur: E_RECAST_SEC + 0.35,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: E_RECAST_SEC,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx0 = wx0;
      d.wz0 = wz0;

      // Ground-pinned cobalt U-turn origin anchor diamond
      d.ring = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -0.9,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });

      // Sculpted low-profile U-turn decision pylon
      d.pin = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.2,
        contactWidth: 0.45,
        hdrBoost: 1.55,
        additive: false,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      // Dim origin marker to secondary priority whenever a live W Milestone takes recast priority
      const hasMilestone = d.sid != null && _activeMilestone.has(d.sid);
      const prioMul = hasMilestone ? 0.42 : 1.0;
      const pulse = 0.85 + 0.15 * Math.sin(t * 7.5);
      const fade = (1.0 - beats.aftermath) * smoothstep(0.0, 0.06, t);

      if (d.ring) {
        const op = fade * prioMul * pulse;
        d.ring.setVisible(op > 0.01);
        if (op > 0.01) {
          d.ring
            .setPos(d.wx0, 0.06, d.wz0)
            .setRot(-HALF_PI, 0, QUARTER_PI - t * 0.7)
            .setScale(hasMilestone ? 0.92 : 1.18, hasMilestone ? 0.92 : 1.18, 1.0)
            .setOpacity(op)
            .setTime(t);
        }
      }

      if (d.pin) {
        const op = fade * prioMul * 0.9;
        d.pin.setVisible(op > 0.01);
        if (op > 0.01) {
          d.pin
            .setPos(d.wx0, 0.02 + Math.sin(t * 4.5) * 0.04, d.wz0)
            .setRot(0, QUARTER_PI + t * 1.1, 0)
            .setScale(0.26, 0.42 * (1.0 - beats.aftermath * 0.5), 0.26)
            .setOpacity(op)
            .setDissolve(beats.aftermath)
            .setHdr(hasMilestone ? 0.95 : 1.55)
            .setTime(t);
        }
      }
    },
    onDispose() {
      if (sid != null && _activePivotOrigin.get(sid) === rec) {
        _activePivotOrigin.delete(sid);
      }
    },
  });

  rec.handle = handle;
  if (sid != null && handle) {
    _activePivotOrigin.set(sid, rec);
  }
}

function spawnEFlowchartRail(k, m, isRecast, toMilestone) {
  if (!k || !k.spawnEffect) return false;
  const isLite = !!k.lite;
  const sid = m && m.sid;
  const me = k.me(m || {});
  const x0 = fin(m && m.x0) ? m.x0 : me.x;
  const y0 = fin(m && m.y0) ? m.y0 : me.y;
  const a0 = k.ang(m || {});
  const x1 = fin(m && m.x1) ? m.x1 : (x0 + Math.cos(a0) * E_RANGE);
  const y1 = fin(m && m.y1) ? m.y1 : (y0 + Math.sin(a0) * E_RANGE);

  const wx0 = x0 * S;
  const wz0 = y0 * S;
  const wx1 = x1 * S;
  const wz1 = y1 * S;
  const dx = wx1 - wx0;
  const dz = wz1 - wz0;
  const distW = Math.max(0.45, Math.hypot(dx, dz));
  const dirX = dx / distW;
  const dirZ = dz / distW;
  const sideX = -dirZ;
  const sideZ = dirX;
  const yaw = Math.atan2(dirX, dirZ);
  const arrowCount = isLite ? 5 : 9;

  // Beat 1: plant boot + shoulder-first recoil + cobalt rim pulse
  if (sid != null) {
    k.recoil(sid, 'e', isRecast ? 0.62 : 0.55);
    k.pulseRim(sid, isRecast ? PAL.e.coreHex : PAL.e.midHex, isRecast ? 1.5 : 1.2, 0.25);
  }

  // Beat 2: authoritative 420 x 180 px (2 * hitRadius 90 px) cobalt flowchart corridor on initial dash
  if (!isRecast && k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: x0,
      y: y0,
      mode: 2,
      a: distW,
      b: E_HIT_R * S,
      ext: distW * 1.06,
      rot: -Math.atan2(dirZ, dirX),
      color: PAL.e.midHex,
      delay: 0.08,
    });
  }

  // Beat 3 Climax cues: bloom + PointLight
  k.bloomPulse(isRecast ? 0.48 : 0.44, 0.14);
  k.lightWorld(lerp(wx0, wx1, 0.65), 0.95, lerp(wz0, wz1, 0.65), PAL.e.midHex, isRecast ? 12 : 10, 0.22);

  const holdSec = isRecast ? 0.050 : 0.045;
  const dur = isRecast ? 0.68 : 0.72;

  k.spawnEffect({
    dur,
    buildupEnd: holdSec,
    telegraphEnd: holdSec,
    holdStart: 0.0,
    holdEnd: holdSec,
    climaxEnd: holdSec + 0.11,
    sustainEnd: dur - 0.42,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx0 = wx0;
      d.wz0 = wz0;
      d.wx1 = wx1;
      d.wz1 = wz1;
      d.distW = distW;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.sideX = sideX;
      d.sideZ = sideZ;
      d.yaw = yaw;
      d.holdSec = holdSec;
      d.isRecast = isRecast;
      d.toMilestone = toMilestone;
      d.arrowCount = arrowCount;

      // Beat 1 / 3: crisp white-blue flowchart decision diamond at launch feet (or U-turn brake spark)
      d.decision = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: isRecast ? -3.4 : 2.2,
        primary: isRecast ? PAL.e.core : PAL.e.mid,
        secondary: PAL.e.mid,
        core: PAL.e.core,
      });

      // Core cobalt-white Linear Rail beam linking (x0,y0) -> (x1,y1)
      d.rail = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: isRecast ? 7.5 : 5.2,
        contactWidth: 0.55,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Curved flowchart corridor sweep ribbon
      d.curve = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 5.8,
        hdrBoost: 2.1,
        additive: true,
      });

      // Scrolling directional flowchart arrowheads (dotted segments eroding tail->head in Beat 5)
      d.arrows = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: arrowCount,
        life: dur,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: PAL.e.hdr,
      });

      // Sharp pivot-turn spark burst on launch / recast
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: isRecast ? wx0 : wx1, y: 0.55, z: isRecast ? wz0 : wz1 },
        spreadRadius: 0.25,
        count: isLite ? 6 : 12,
        delay: holdSec,
        life: 0.36,
        speedMin: 2.2,
        speedMax: 5.5,
        upMin: 0.6,
        upMax: 2.2,
        drag: 3.2,
        gravity: 3.0,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: PAL.e.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const launchU = remap(t, d.holdSec, d.holdSec + 0.13);
      const launchEase = easeOutExpo(launchU);
      const erodeU = beats.aftermath; // 0->1 over last ~420ms

      // Beat 1 decision diamond at launch origin (or U-turn brake spark on recast)
      if (d.decision) {
        const showD = t < 0.28;
        d.decision.setVisible(showD);
        if (showD) {
          const du = clamp01(t / 0.28);
          const fade = t < d.holdSec ? smoothstep(0.0, d.holdSec, t) : (1.0 - smoothstep(d.holdSec, 0.28, t));
          d.decision
            .setPos(d.wx0, 0.08, d.wz0)
            .setRot(-HALF_PI, 0, QUARTER_PI + (d.isRecast ? -t * 3.0 : t * 1.4))
            .setScale(lerp(0.45, d.isRecast ? 1.75 : 1.35, easeOutExpo(du)))
            .setOpacity(fade)
            .setTime(t);
        }
      }

      // Linear Rail core beam
      if (d.rail) {
        const showR = t >= d.holdSec * 0.7 && erodeU < 0.98;
        d.rail.setVisible(showR);
        if (showR) {
          const width = d.isRecast ? lerp(0.52, 0.26, erodeU) : lerp(0.68, 0.32, erodeU);
          d.rail
            .setPos(d.wx0, 0.18, d.wz0)
            .setRot(0, d.yaw, 0)
            .setScale(width, width * 0.35, d.distW * launchEase)
            .setProgress(launchEase)
            .setOpacity((1.0 - erodeU) * 0.94)
            .setDissolve(erodeU)
            .setHdr(lerp(1.5, PAL.e.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Sweeping U-turn flowchart curve accent along the path
      if (d.curve) {
        const showC = t >= d.holdSec && erodeU < 0.96;
        d.curve.setVisible(showC);
        if (showC) {
          const mx = lerp(d.wx0, d.wx1, 0.5);
          const mz = lerp(d.wz0, d.wz1, 0.5);
          const rCurve = Math.min(2.6, d.distW * 0.45);
          d.curve
            .setPos(mx, 0.12, mz)
            .setRot(0.04, HALF_PI - d.yaw - ARC_MID_THETA + (d.isRecast ? PI : 0), 0)
            .setScale(rCurve, 0.34, rCurve * 0.42)
            .setOpacity((1.0 - erodeU) * 0.78)
            .setDissolve(erodeU)
            .setHdr(lerp(1.4, PAL.e.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Dotted flowchart chevron segments eroding sequentially tail -> head
      if (d.arrows) {
        const count = d.arrowCount;
        const bowAmt = d.isRecast ? (d.toMilestone ? 0.35 : -0.45) : 0.42;
        for (let i = 0; i < count; i += 1) {
          const frac = (i + 0.5) / count;
          // Sequential tail-to-head dissolve: tail segments (low frac) vanish first
          const segAlpha = smoothstep(erodeU - 0.12, erodeU + 0.08, frac) *
                           (launchEase >= frac ? 1.0 : 0.0) *
                           (1.0 - smoothstep(0.82, 1.0, erodeU));
          if (segAlpha <= 0.02) {
            d.arrows.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const lateral = Math.sin(frac * PI) * bowAmt;
          const ax = lerp(d.wx0, d.wx1, frac) + d.sideX * lateral;
          const az = lerp(d.wz0, d.wz1, frac) + d.sideZ * lateral;
          const isHead = i === count - 1;
          const sx = (isHead ? 0.44 : 0.28) * segAlpha;
          const sz = (isHead ? 0.44 : 0.24) * segAlpha;
          d.arrows.setInstance(
            i,
            ax, 0.16, az,
            0, d.yaw + QUARTER_PI, 0,
            sx, 0.06 * segAlpha, sz,
            isHead || d.isRecast ? PAL.e.core : PAL.e.mid,
            isHead ? PAL.e.hdr : lerp(1.4, PAL.e.hdr, beats.climax),
          );
        }
      }
    },
  });

  // Initial dash opens the 3000ms recast window with persistent origin anchor
  if (!isRecast && sid != null) {
    spawnEOriginAnchor(k, sid, x0, y0);
  }
  return true;
}

function handleEHitTick(k, m) {
  if (!k || !k.spawnEffect) return true;
  const tid = m && m.id;
  let wx = 0;
  let wy = 0.85;
  let wz = 0;
  if (tid != null && k.ent(tid)) {
    k.socketPos(tid, 'chest', _v0);
    wx = _v0.x;
    wy = _v0.y;
    wz = _v0.z;
    k.pulseRim(tid, PAL.e.midHex, 1.0, 0.16);
  } else if (fin(m && m.x, m && m.y)) {
    wx = m.x * S;
    wz = m.y * S;
  }

  k.spawnEffect({
    dur: 0.30,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.09,
    sustainEnd: 0.16,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      ctx.data.wx = wx;
      ctx.data.wy = wy;
      ctx.data.wz = wz;
      ctx.data.node = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.5,
        primary: PAL.e.mid,
        secondary: PAL.e.core,
        core: PAL.e.core,
      });
      ctx.data.sparks = ctx.burstInstanced('glint', {
        origin: { x: wx, y: wy, z: wz },
        spreadRadius: 0.12,
        count: k.lite ? 3 : 5,
        delay: 0.0,
        life: 0.26,
        speedMin: 1.5,
        speedMax: 3.4,
        upMin: 0.4,
        upMax: 1.6,
        drag: 3.5,
        gravity: 2.2,
        scaleMin: 0.09,
        scaleMax: 0.15,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: PAL.e.hdr,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      if (d.node) {
        const u = clamp01(t / 0.24);
        const fade = 1.0 - smoothstep(0.10, 1.0, u);
        d.node.setVisible(fade > 0.01);
        if (fade > 0.01) {
          d.node
            .setPos(d.wx, d.wy, d.wz)
            .setRot(0, ctx.cameraPos ? Math.atan2(ctx.cameraPos.x - d.wx, ctx.cameraPos.z - d.wz) : 0, QUARTER_PI)
            .setScale(lerp(0.28, 0.85, easeOutExpo(u)))
            .setOpacity(fade)
            .setTime(t);
        }
      }
    },
  });
  return true;
}

function handleEPivotCast(k, m) {
  if (!m) return false;
  if (m.k === 'hit') return handleEHitTick(k, m);
  if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;

  const sid = m.sid;
  const isRecast = m.k === 'blink' || m.k === 'tp' || !!m.recast;

  if (isRecast) {
    // Check if recast jumped to a live W Milestone (consuming & shattering it)
    let toMilestone = false;
    if (sid != null && _activeMilestone.has(sid)) {
      const ms = _activeMilestone.get(sid);
      const x1 = fin(m.x1) ? m.x1 : ms.x;
      const y1 = fin(m.y1) ? m.y1 : ms.y;
      if (Math.hypot(x1 - ms.x, y1 - ms.y) < 180 || !fin(m.x1, m.y1)) {
        toMilestone = true;
        consumeMilestone(k, sid, true);
      }
    }
    clearPivotOrigin(sid);
    return spawnEFlowchartRail(k, m, true, toMilestone);
  }

  return spawnEFlowchartRail(k, m, false, false);
}

// =============================================================================
// R — Hard Deadline (`charge`, carry, `Fault-Line Rupture`)
// Palette: #3B0E14 / #FF5252 / #FFF5B8 (3.2x)
// =============================================================================

function spawnUnstoppableDeflect(k, m) {
  if (!k || !k.spawnEffect) return true;
  const id = m && (m.id ?? m.sid);
  let wx = 0;
  let wy = 0.85;
  let wz = 0;
  if (id != null && k.ent(id)) {
    k.socketPos(id, 'chest', _v0);
    wx = _v0.x;
    wy = _v0.y;
    wz = _v0.z;
    k.pulseRim(id, PAL.w.coreHex, 1.6, 0.24);
  } else if (fin(m && m.x, m && m.y)) {
    wx = m.x * S;
    wz = m.y * S;
  }

  k.lightWorld(wx, wy + 0.15, wz, PAL.w.coreHex, 10, 0.20);

  k.spawnEffect({
    dur: 0.34,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.18,
    hdrPeak: 2.6,
    onInit(ctx) {
      ctx.data.id = id;
      ctx.data.wx = wx;
      ctx.data.wy = wy;
      ctx.data.wz = wz;

      // Crisp cobalt-white unstoppable deflection dome + impact ring
      ctx.data.dome = ctx.mesh('dome', 'energyDome', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.0,
        contactWidth: 0.45,
        hdrBoost: 2.2,
        additive: true,
      });
      ctx.data.ring = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 5.0,
        hdrBoost: 2.5,
        additive: true,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      if (d.id != null && k.ent(d.id)) {
        k.socketPos(d.id, 'chest', _v0);
        d.wx = _v0.x;
        d.wy = _v0.y;
        d.wz = _v0.z;
      }
      const u = clamp01(t / 0.34);
      const fade = 1.0 - smoothstep(0.25, 1.0, u);
      if (d.dome) {
        d.dome.setVisible(fade > 0.01);
        if (fade > 0.01) {
          const scl = lerp(0.55, 1.15, easeOutExpo(u));
          d.dome
            .setPos(d.wx, d.wy - 0.55, d.wz)
            .setScale(scl, scl * 0.95, scl)
            .setOpacity(fade * 0.85)
            .setDissolve(smoothstep(0.45, 1.0, u))
            .setTime(t);
        }
      }
      if (d.ring) {
        d.ring.setVisible(fade > 0.01);
        if (fade > 0.01) {
          const scl = lerp(0.45, 1.35, easeOutExpo(u));
          d.ring
            .setPos(d.wx, d.wy, d.wz)
            .setRot(HALF_PI, t * 4.0, 0)
            .setScale(scl, scl, scl)
            .setOpacity(fade)
            .setDissolve(smoothstep(0.4, 1.0, u))
            .setTime(t);
        }
      }
    },
  });
  return true;
}

function spawnRWindup(k, m) {
  if (!k || !k.spawnEffect) return false;
  const isLite = !!k.lite;
  const sid = m && m.sid;
  const me = k.me(m || {});
  const x0 = fin(m && m.x0) ? m.x0 : me.x;
  const y0 = fin(m && m.y0) ? m.y0 : me.y;
  const a0 = k.ang(m || {});
  const x1 = fin(m && m.x1) ? m.x1 : (x0 + Math.cos(a0) * R_RANGE);
  const y1 = fin(m && m.y1) ? m.y1 : (y0 + Math.sin(a0) * R_RANGE);
  const windSec = fin(m && m.ms) && m.ms > 0 ? Math.max(0.18, m.ms / 1000) : R_WINDUP_SEC;
  const grabW = fin(m && m.w) && m.w > 0 ? m.w : (R_GRAB_R * 2);

  // Stop any stale charge record for this caster
  if (sid != null) {
    const old = _activeCharge.get(sid);
    if (old) {
      endChargeTelegraphs(k, old);
      stopHandle(old.windHandle);
      stopHandle(old.goHandle);
      _activeCharge.delete(sid);
    }
  }

  const wx0 = x0 * S;
  const wz0 = y0 * S;
  const wx1 = x1 * S;
  const wz1 = y1 * S;
  const dx = wx1 - wx0;
  const dz = wz1 - wz0;
  const lenW = Math.max(1.2, Math.hypot(dx, dz));
  const dirX = dx / lenW;
  const dirZ = dz / lenW;
  const yaw = Math.atan2(dirX, dirZ);

  // Beat 1: heavy bulldozer crouch recoil + crimson rim alarm
  if (sid != null) {
    k.recoil(sid, 'r', 0.95);
    k.pulseRim(sid, PAL.r.midHex, 1.6, 0.50);
  }

  // Beat 2: authoritative 760 x 150 px crimson corridor + 230 px end-zone impact preview ring
  const teleId = sid != null ? `rm_r_lane_${sid}` : 'rm_r_lane';
  const teleEndId = sid != null ? `rm_r_end_${sid}` : 'rm_r_end';
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: x0,
      y: y0,
      mode: 2,
      a: lenW,
      b: (grabW * 0.5) * S,
      ext: lenW * 1.05,
      rot: -Math.atan2(dirZ, dirX),
      color: PAL.r.midHex,
      delay: windSec,
      tid: teleId,
    });
    k.telegraph.tele({
      x: x1,
      y: y1,
      mode: 0,
      a: R_LAND_R * S,
      ext: R_LAND_R * S * 1.08,
      color: PAL.r.midHex,
      delay: windSec + 0.15,
      tid: teleEndId,
    });
  }

  const tickCount = isLite ? 6 : 10;
  const rec = {
    windHandle: null,
    goHandle: null,
    teleId,
    teleEndId,
    x0,
    y0,
    x1,
    y1,
    dx: dirX,
    dy: dirZ,
    w: grabW,
    phase: 'wind',
  };

  // Beat 1-3a: 0-200ms anticipation & calendar-grid telegraph -> 200-300ms full 100ms holdDip lock
  const holdStart = Math.max(0.05, windSec - 0.10);
  const windHandle = k.spawnEffect({
    dur: windSec + 0.04,
    buildupEnd: holdStart,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: windSec,
    climaxEnd: windSec + 0.03,
    sustainEnd: windSec + 0.03,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx0 = wx0;
      d.wz0 = wz0;
      d.wx1 = wx1;
      d.wz1 = wz1;
      d.lenW = lenW;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.yaw = yaw;
      d.windSec = windSec;
      d.holdStart = holdStart;
      d.tickCount = tickCount;
      d.seenTag = false;

      // Crosswise greatsword bulldozer-blade brace ahead of chest
      d.blade = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 2.0,
        contactWidth: 0.45,
        hdrBoost: 1.7,
        additive: false,
      });

      // Crimson centerline calendar-grid guide beam
      d.guide = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 4.5,
        contactWidth: 0.45,
        hdrBoost: 1.8,
        additive: true,
      });

      // End-zone 230 px countdown deadline ring
      d.endRing = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 2.0,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });

      // Bold red calendar-grid deadline tick-lines + compressing countdown chevrons
      d.ticks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: tickCount,
        life: windSec + 0.04,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Clean abort check if windup is cancelled by hard CC before go fires
      if (d.sid != null && t > 0.08 && k.ent(d.sid)) {
        const tags = k.kitTags(d.sid);
        const charging = tags && (tags.charge === '1' || tags.charge === 'true');
        if (charging) d.seenTag = true;
        else if (d.seenTag) {
          endChargeTelegraphs(k, rec);
          if (_activeCharge.get(d.sid) === rec) _activeCharge.delete(d.sid);
          stopHandle(rec.windHandle);
          return;
        }
      }

      // 200-300ms full 100ms red-calendar countdown lock: brightness dips to 0.15 (holdDip)
      const inHold = t >= d.holdStart;
      const holdBright = inHold ? 0.15 : 1.0;
      const buildU = clamp01(t / d.holdStart);

      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _v0);
        d.wx0 = _v0.x;
        d.wz0 = _v0.z;
      }

      if (d.blade) {
        const bScl = inHold ? 0.88 : lerp(0.55, 1.05, easeOutQuad(buildU));
        d.blade
          .setPos(d.wx0 + d.dirX * 0.46, 0.22, d.wz0 + d.dirZ * 0.46)
          .setRot(0, d.yaw, 0)
          .setScale(0.95 * bScl, 0.78 * bScl, 0.65 * bScl)
          .setOpacity(0.88 * (inHold ? 0.45 : 0.92))
          .setHdr(inHold ? 0.85 : lerp(1.3, 2.2, buildU))
          .setTime(t);
      }

      if (d.guide) {
        d.guide
          .setPos(d.wx0, 0.10, d.wz0)
          .setRot(0, d.yaw, 0)
          .setScale(0.45, 0.15, d.lenW)
          .setProgress(easeOutQuad(buildU))
          .setOpacity(0.72 * holdBright)
          .setHdr(inHold ? 0.6 : 1.85)
          .setTime(t);
      }

      if (d.endRing) {
        const endR = R_LAND_R * S * 2.0;
        d.endRing
          .setPos(d.wx1, 0.06, d.wz1)
          .setRot(-HALF_PI, 0, inHold ? 0 : t * 2.4)
          .setScale(endR * (inHold ? 0.94 : 1.0), endR * (inHold ? 0.94 : 1.0), 1.0)
          .setOpacity(0.68 * holdBright)
          .setTime(inHold ? d.holdStart : t);
      }

      // Red deadline calendar-grid crossbars + compressing countdown ticks toward weapon_tip
      if (d.ticks) {
        const freezeT = inHold ? d.holdStart : t;
        const comp = clamp01(freezeT / d.holdStart);
        for (let i = 0; i < d.tickCount; i += 1) {
          const frac = (i + 0.5) / d.tickCount;
          const distAlong = i < 3
            ? lerp(1.65 - i * 0.35, 0.48, easeInQuad(comp))
            : frac * d.lenW;
          const tx = d.wx0 + d.dirX * distAlong;
          const tz = d.wz0 + d.dirZ * distAlong;
          const isCount = i < 3;
          const barW = isCount ? (1.15 - comp * 0.35) : (R_GRAB_R * S * 1.85);
          d.ticks.setInstance(
            i,
            tx, isCount ? 0.55 : 0.08, tz,
            0, d.yaw, 0,
            barW, isCount ? 0.08 : 0.04, 0.07,
            isCount ? PAL.r.core : PAL.r.mid,
            (isCount ? 2.2 : 1.35) * holdBright,
          );
        }
      }
    },
    onDispose() {
      if (rec.phase === 'wind') {
        endChargeTelegraphs(k, rec);
      }
    },
  });

  rec.windHandle = windHandle;
  if (sid != null) _activeCharge.set(sid, rec);
  return true;
}

function spawnRGoCharge(k, m) {
  if (!k || !k.spawnEffect) return false;
  const isLite = !!k.lite;
  const sid = m && m.sid;
  const me = k.me(m || {});
  const x0 = fin(m && m.x0) ? m.x0 : me.x;
  const y0 = fin(m && m.y0) ? m.y0 : me.y;
  const a0 = k.ang(m || {});
  const x1 = fin(m && m.x1) ? m.x1 : (x0 + Math.cos(a0) * R_RANGE);
  const y1 = fin(m && m.y1) ? m.y1 : (y0 + Math.sin(a0) * R_RANGE);
  const travelSec = fin(m && m.ms) && m.ms > 0 ? Math.max(0.20, m.ms / 1000) : (R_RANGE / R_SPEED);

  // Cleanly stop windup handle & lane telegraphs as plow ignites
  let rec = sid != null ? _activeCharge.get(sid) : null;
  if (rec) {
    endChargeTelegraphs(k, rec);
    stopHandle(rec.windHandle);
    stopHandle(rec.goHandle);
    rec.windHandle = null;
  } else {
    rec = { windHandle: null, goHandle: null, teleId: '', teleEndId: '', x0, y0, x1, y1, dx: 0, dy: 1, w: R_GRAB_R * 2, phase: 'go' };
  }

  const wx0 = x0 * S;
  const wz0 = y0 * S;
  const wx1 = x1 * S;
  const wz1 = y1 * S;
  const dx = wx1 - wx0;
  const dz = wz1 - wz0;
  const maxDistW = Math.max(1.0, Math.hypot(dx, dz));
  const dirX = dx / maxDistW;
  const dirZ = dz / maxDistW;
  const sideX = -dirZ;
  const sideZ = dirX;
  const yaw = Math.atan2(dirX, dirZ);

  rec.x0 = x0;
  rec.y0 = y0;
  rec.x1 = x1;
  rec.y1 = y1;
  rec.dx = dirX;
  rec.dy = dirZ;
  rec.phase = 'go';

  // Launch climax ignition burst (#FFF5B8 3.2x)
  k.bloomPulse(0.48, 0.16);
  k.lightWorld(wx0 + dirX * 0.6, 0.95, wz0 + dirZ * 0.6, PAL.r.coreHex, 15, 0.28);
  k.shake(0.11);
  if (sid != null) {
    k.pulseRim(sid, PAL.r.coreHex, 1.8, travelSec);
  }

  const pageCount = isLite ? 10 : 18;
  const clampCount = 4;
  const totalDur = travelSec + 0.95; // keeps gouged trench cooling cleanly after arrival/wall-stop
  const goState = { landed: false };
  rec.goState = goState;

  const goHandle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.020,
    climaxEnd: 0.110,
    sustainEnd: travelSec,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx0 = wx0;
      d.wz0 = wz0;
      d.wx1 = wx1;
      d.wz1 = wz1;
      d.maxDistW = maxDistW;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.sideX = sideX;
      d.sideZ = sideZ;
      d.yaw = yaw;
      d.travelSec = travelSec;
      d.curWx = wx0;
      d.curWz = wz0;
      d.traveledW = 0.2;
      d.goState = goState;

      // Unstoppable crimson-cobalt calendar-bulldozer plow shield riding ahead of chest
      d.plow = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.8,
        contactWidth: 0.55,
        hdrBoost: PAL.r.hdr,
        additive: false,
      });

      // Unstoppable cobalt-amber hull brace dome around Roadmap chest
      d.hull = ctx.mesh('dome', 'energyDome', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.r.core,
        fresnelPower: 2.1,
        contactWidth: 0.50,
        hdrBoost: 1.9,
        additive: true,
      });

      // Segmented zigzag Fault-Line Rupture trench gouged behind the bulldozer
      d.trench = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.7,
        contactWidth: 0.65,
        hdrBoost: 2.4,
        additive: false,
      });

      // Glowing magma-red centerline fissure inside the gouged trench
      d.fissure = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 6.5,
        contactWidth: 0.60,
        hdrBoost: 2.6,
        additive: true,
      });

      // Taut red-gold deadline carry clamps fanning 60 px ahead, 160 px wide (max 4 foes)
      d.clamps = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: clampCount,
        life: totalDur,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 2.6,
      });

      // Tumbling torn red-white calendar pages kicked up along the charge trench
      d.pages = ctx.burstInstanced('box', {
        origin: { x: wx0 + dirX * 1.4, y: 0.45, z: wz0 + dirZ * 1.4 },
        dir: { x: dirX, y: 0, z: dirZ },
        coneSpread: 1.15,
        spreadRadius: 1.25,
        count: pageCount,
        delay: 0.03,
        life: Math.min(0.95, travelSec + 0.45),
        speedMin: 1.8,
        speedMax: 4.8,
        upMin: 1.6,
        upMax: 3.8,
        drag: 2.4,
        gravity: 4.4,
        scaleMin: 0.14,
        scaleMax: 0.24,
        aspectX: 1.1,
        aspectY: 0.12,
        aspectZ: 1.35,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const rushActive = !d.goState.landed && t <= d.travelSec;
      const coolU = beats.aftermath;

      if (rushActive) {
        if (d.sid != null && k.ent(d.sid)) {
          k.socketPos(d.sid, 'feet', _v0);
          d.curWx = _v0.x;
          d.curWz = _v0.z;
          // Project live entity progress onto charge axis (stops cleanly at wall-clip!)
          const proj = (d.curWx - d.wx0) * d.dirX + (d.curWz - d.wz0) * d.dirZ;
          d.traveledW = Math.max(d.traveledW, Math.min(d.maxDistW, proj));
        } else {
          const u = clamp01(t / d.travelSec);
          d.traveledW = d.maxDistW * u;
          d.curWx = d.wx0 + d.dirX * d.traveledW;
          d.curWz = d.wz0 + d.dirZ * d.traveledW;
        }
      }

      // Bulldozer plow crest & unstoppable hull brace active while rushing
      if (d.plow) {
        d.plow.setVisible(rushActive);
        if (rushActive) {
          const pulse = 1.0 + 0.06 * Math.sin(t * 28.0);
          d.plow
            .setPos(d.curWx + d.dirX * 0.56, 0.06, d.curWz + d.dirZ * 0.56)
            .setRot(0, d.yaw, 0)
            .setScale(1.18 * pulse, 1.08, 0.92)
            .setOpacity(0.95)
            .setHdr(lerp(2.2, PAL.r.hdr, beats.climax))
            .setTime(t);
        }
      }

      if (d.hull) {
        d.hull.setVisible(rushActive);
        if (rushActive) {
          d.hull
            .setPos(d.curWx, 0.05, d.curWz)
            .setScale(0.96, 1.05, 0.96)
            .setOpacity(0.62)
            .setHdr(1.9)
            .setTime(t);
        }
      }

      // Red-gold deadline carry clamps fanned 60 px ahead, 160 px wide
      if (d.clamps) {
        for (let i = 0; i < clampCount; i += 1) {
          if (!rushActive) {
            d.clamps.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const lat = (i / (clampCount - 1) - 0.5) * R_FAN_WIDTH;
          const cx = d.curWx + d.dirX * R_FAN_AHEAD + d.sideX * lat;
          const cz = d.curWz + d.dirZ * R_FAN_AHEAD + d.sideZ * lat;
          const bob = 0.62 + Math.sin(t * 18.0 + i * 1.4) * 0.08;
          d.clamps.setInstance(
            i,
            cx, bob, cz,
            0.22, d.yaw, 0,
            0.26, 0.14, 0.08,
            (i & 1) === 0 ? PAL.r.core : PAL.r.mid,
            2.6,
          );
        }
      }

      // Gouged zigzag Fault-Line Rupture trench cooling from #FFF5B8 -> #3B0E14 soot
      const trenchLen = Math.max(0.35, d.traveledW);
      if (d.trench) {
        const showT = coolU < 0.98;
        d.trench.setVisible(showT);
        if (showT) {
          d.trench
            .setPos(d.wx0, 0.03, d.wz0)
            .setRot(0, d.yaw, 0)
            .setScale(R_GRAB_R * S * 4.2, 0.42 * (1.0 - coolU * 0.45), trenchLen)
            .setOpacity(0.92 * (1.0 - coolU))
            .setDissolve(coolU)
            .setHdr(lerp(2.4, 0.75, coolU))
            .setTime(t);
        }
      }

      if (d.fissure) {
        const showF = coolU < 0.95;
        d.fissure.setVisible(showF);
        if (showF) {
          d.fissure
            .setPos(d.wx0, 0.09, d.wz0)
            .setRot(0, d.yaw, 0)
            .setScale(0.65 * (1.0 - coolU * 0.5), 0.18, trenchLen)
            .setProgress(1.0)
            .setOpacity(0.88 * (1.0 - coolU))
            .setDissolve(coolU)
            .setHdr(lerp(2.7, 0.8, coolU))
            .setTime(t);
        }
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = _activeCharge.get(sid);
        if (cur && cur.goHandle === goHandle) _activeCharge.delete(sid);
      }
    },
  });

  rec.goHandle = goHandle;
  if (sid != null) _activeCharge.set(sid, rec);
  return true;
}

function spawnREmptyRefund(k, sid, wx, wz) {
  if (!k || !k.spawnEffect) return;
  const isLite = !!k.lite;

  // Muted skidding brake stop (NO full-screen impact accent, subtle light + shake)
  k.lightWorld(wx, 1.0, wz, PAL.w.midHex, 8, 0.22);
  k.shake(0.06);
  if (sid != null) {
    k.pulseRim(sid, PAL.w.midHex, 1.15, 0.28);
  }

  k.spawnEffect({
    dur: 0.72,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: 0.42,
    hdrPeak: 2.1,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = wx;
      d.wz = wz;
      d.cx = wx;
      d.cy = 0.92;
      d.cz = wz;

      // Muted skidding cobalt-red brake arc at feet
      d.skid = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.w.mid,
        scrollSpeed: 3.2,
        hdrBoost: 1.45,
        additive: true,
      });

      // Crisp circular 50% CD refund-clock chime dial around chest
      d.clock = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: -2.4,
        primary: PAL.w.mid,
        secondary: PAL.r.core,
        core: PAL.w.core,
      });

      // Rising refund chime sparks
      d.chime = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.95, z: wz },
        spreadRadius: 0.38,
        count: isLite ? 5 : 10,
        delay: 0.04,
        life: 0.55,
        speedMin: 0.8,
        speedMax: 2.2,
        upMin: 1.2,
        upMax: 2.8,
        drag: 2.5,
        gravity: 0.8,
        scaleMin: 0.09,
        scaleMax: 0.16,
        colorA: PAL.r.core,
        colorB: PAL.w.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _v0);
        d.cx = _v0.x;
        d.cy = _v0.y;
        d.cz = _v0.z;
      }

      const fade = 1.0 - beats.aftermath;
      if (d.skid) {
        const su = clamp01(t / 0.36);
        const sFade = 1.0 - smoothstep(0.35, 1.0, su);
        d.skid.setVisible(sFade > 0.01);
        if (sFade > 0.01) {
          const rS = lerp(0.55, 1.45, easeOutExpo(su));
          d.skid
            .setPos(d.wx, 0.09, d.wz)
            .setRot(0.05, t * 2.2, 0)
            .setScale(rS, 0.36, rS)
            .setOpacity(sFade * 0.72)
            .setDissolve(smoothstep(0.35, 1.0, su))
            .setTime(t);
        }
      }

      if (d.clock) {
        const cu = clamp01(t / 0.72);
        const cFade = smoothstep(0.0, 0.08, t) * fade;
        d.clock.setVisible(cFade > 0.01);
        if (cFade > 0.01) {
          d.clock
            .setPos(d.cx, d.cy + 0.18 + cu * 0.24, d.cz)
            .setRot(-HALF_PI * 0.5, ctx.cameraPos ? Math.atan2(ctx.cameraPos.x - d.cx, ctx.cameraPos.z - d.cz) : 0, -t * 3.8)
            .setScale(lerp(0.42, 1.18, easeOutExpo(cu)))
            .setOpacity(cFade * 0.92)
            .setTime(t);
        }
      }
    },
  });
}

function spawnRLandSlam(k, m, xSim, ySim) {
  if (!k || !k.spawnEffect) return false;
  const isLite = !!k.lite;
  const sid = m && m.sid;
  const wx = xSim * S;
  const wz = ySim * S;
  const landR = (fin(m && m.w) && m.w > 0 ? m.w * 0.5 : R_LAND_R) * S;

  // Cleanly close windup/go plow while letting existing gouged trench cool naturally
  if (sid != null) {
    const rec = _activeCharge.get(sid);
    if (rec) {
      endChargeTelegraphs(k, rec);
      stopHandle(rec.windHandle);
      rec.windHandle = null;
      rec.phase = 'land';
      if (rec.goState) rec.goState.landed = true;
      _activeCharge.delete(sid);
    }
  }

  // Empty rush branch (ids.length === 0 => 50% CD refund, muted brake stop)
  const ids = m && Array.isArray(m.ids) ? m.ids : null;
  const isEmpty = ids ? ids.length === 0 : !!(m && m.empty);
  if (isEmpty) {
    spawnREmptyRefund(k, sid, wx, wz);
    return true;
  }

  // Full Carry Slam Climax (55ms downward compression -> 3-frame #FFF5B8 3.2x red-white slam)
  if (sid != null) {
    k.recoil(sid, 'r', 0.95);
    k.pulseRim(sid, PAL.r.coreHex, 2.0, 0.36);
  }
  k.bloomPulse(0.55, 0.28);
  k.lightWorld(wx, 1.45, wz, PAL.r.midHex, 20, 0.45);
  k.shake(0.24);
  triggerPost(
    k,
    wx, 0.75, wz,
    0.42,
    PAL.r.mid,
    PAL.r.core,
    0.92,
    0.34,
    0.58,
    0.26,
    0.018,
    0.92,   // 2-frame high-contrast impact accent (automatically off under reducedMotion)
    0.052,
    0,
    0,
  );

  const slabCount = isLite ? 8 : 14;
  const pageCount = isLite ? 10 : 18;
  const totalDur = 1.40; // Beat 4 (900ms airborne) + Beat 5 cooling aftermath to 1400ms
  const seedBase = ((Math.round(xSim) * 73856093) ^ (Math.round(ySim) * 19349663) ^ 42) | 0;

  // Snapshot up to 2 carried victim IDs for vertical 900ms airborne draft plumes
  const liftId0 = ids && ids.length > 0 ? ids[0] : null;
  const liftId1 = !isLite && ids && ids.length > 1 ? ids[1] : null;

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.025,
    telegraphEnd: 0.025,
    holdStart: 0.0,
    holdEnd: 0.055,    // 55ms downward sword-slam compression hold
    climaxEnd: 0.145,  // 3-frame #FFF5B8 (3.2x) red-white slam climax
    sustainEnd: 0.55,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.landR = landR;
      d.slabCount = slabCount;
      d.seedBase = seedBase;
      d.liftId0 = liftId0;
      d.liftId1 = liftId1;

      // Colossal 230 px (2.3m) fractured magma-ink crater vortex disc
      d.crater = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.mid,
        hot: PAL.r.core,
        swirlTwist: 1.4,
        spinSpeed: 0.55,
        radialSpeed: 0.85,
        serration: 0.34,
        hdrBoost: 2.3,
        additive: false,
      });

      // Crossed fractured basalt fault-line fissure ridges (DEPTH_FADE_GLSL floor cracks)
      d.crackA = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.7,
        contactWidth: 0.65,
        hdrBoost: PAL.r.hdr,
        additive: false,
      });
      d.crackB = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.7,
        contactWidth: 0.65,
        hdrBoost: PAL.r.hdr,
        additive: false,
      });

      // Expanding red-white slam shockwave crown ring
      d.shock = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Vertical 900ms airborne updraft plumes for slammed victims
      d.liftA = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 6.2,
        contactWidth: 0.55,
        hdrBoost: 2.4,
        additive: true,
      });
      d.liftB = !isLite
        ? ctx.mesh('beam', 'beam', {
          dark: PAL.r.dark,
          mid: PAL.r.mid,
          core: PAL.r.core,
          scrollSpeed: 6.2,
          contactWidth: 0.55,
          hdrBoost: 2.4,
          additive: true,
        })
        : null;

      // 14 desktop / 8 mobile beveled basalt-and-calendar fracture slabs erupting radially
      d.slabs = ctx.swarmInstanced('debris', {
        mode: 'custom',
        manual: true,
        count: slabCount,
        life: totalDur,
        colorA: PAL.r.dark,
        colorB: PAL.r.mid,
        hdr: 1.85,
      });

      // 18 desktop / 10 mobile smoking red-white calendar-page scraps drifting downward
      d.pages = ctx.burstInstanced('box', {
        origin: { x: wx, y: 0.35, z: wz },
        spreadRadius: landR * 0.55,
        count: pageCount,
        delay: 0.055,
        life: 1.25,
        speedMin: 1.6,
        speedMax: 5.2,
        upMin: 2.4,
        upMax: 5.4,
        drag: 2.6,
        gravity: 4.8,
        scaleMin: 0.14,
        scaleMax: 0.26,
        aspectX: 1.1,
        aspectY: 0.10,
        aspectZ: 1.38,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.35,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const slamU = remap(t, 0.055, 0.22);
      const slamEase = easeOutExpo(slamU);
      const coolU = beats.aftermath; // 0->1 from 0.55s to 1.40s
      const erupted = t >= 0.050;

      // Central 230 px fractured basalt-and-calendar crater
      if (d.crater) {
        const showC = erupted && coolU < 0.98;
        d.crater.setVisible(showC);
        if (showC) {
          const rC = lerp(d.landR * 0.35, d.landR * 1.02, slamEase);
          d.crater
            .setPos(d.wx, 0.06, d.wz)
            .setScale(rC, 1.0, rC)
            .setOpacity(0.92 * (1.0 - coolU))
            .setDissolve(coolU)
            .setHdr(lerp(PAL.r.hdr, 0.72, coolU))
            .setTime(t);
        }
      }

      // Crossed magma-ink fault-line fissure slabs across the 230 px crater
      const fissureScale = d.landR * 1.85 * slamEase;
      const fissureH = 0.52 * (1.0 - coolU * 0.55);
      if (d.crackA) {
        const showF = erupted && coolU < 0.98;
        d.crackA.setVisible(showF);
        if (showF) {
          d.crackA
            .setPos(d.wx - Math.sin(0.45) * fissureScale * 0.5, 0.04, d.wz - Math.cos(0.45) * fissureScale * 0.5)
            .setRot(0, 0.45, 0)
            .setScale(1.15, Math.max(0.05, fissureH), Math.max(0.1, fissureScale))
            .setOpacity(0.95 * (1.0 - coolU))
            .setDissolve(coolU)
            .setHdr(lerp(PAL.r.hdr, 0.65, coolU))
            .setTime(t);
        }
      }

      if (d.crackB) {
        const showF = erupted && coolU < 0.98;
        d.crackB.setVisible(showF);
        if (showF) {
          d.crackB
            .setPos(d.wx - Math.sin(2.02) * fissureScale * 0.5, 0.04, d.wz - Math.cos(2.02) * fissureScale * 0.5)
            .setRot(0, 2.02, 0)
            .setScale(1.05, Math.max(0.05, fissureH * 0.9), Math.max(0.1, fissureScale * 0.92))
            .setOpacity(0.92 * (1.0 - coolU))
            .setDissolve(coolU)
            .setHdr(lerp(PAL.r.hdr, 0.65, coolU))
            .setTime(t);
        }
      }

      // Expanding red-white slam shockwave ring
      if (d.shock) {
        const ringU = remap(t, 0.055, 0.46);
        const showR = erupted && ringU < 0.99;
        d.shock.setVisible(showR);
        if (showR) {
          const rW = lerp(d.landR * 0.25, d.landR * 1.12, easeOutExpo(ringU));
          const rFade = 1.0 - smoothstep(0.32, 1.0, ringU);
          d.shock
            .setPos(d.wx, 0.18 + ringU * 0.16, d.wz)
            .setRot(0.08, t * 2.4, 0)
            .setScale(rW, 0.85 * rFade, rW)
            .setOpacity(rFade * 0.95)
            .setDissolve(smoothstep(0.35, 1.0, ringU))
            .setHdr(lerp(PAL.r.hdr, 1.6, ringU))
            .setTime(t);
        }
      }

      // Vertical 900ms airborne draft plumes lifting slammed enemies skyward
      const airU = remap(t, 0.06, 0.06 + R_AIRBORNE_SEC);
      const airActive = erupted && airU < 0.99;
      const airFade = airActive ? smoothstep(0.0, 0.10, airU) * (1.0 - smoothstep(0.65, 1.0, airU)) : 0;

      if (d.liftA) {
        d.liftA.setVisible(airFade > 0.01);
        if (airFade > 0.01) {
          let lx = d.wx + 0.55;
          let lz = d.wz;
          if (d.liftId0 != null && k.ent(d.liftId0)) {
            k.socketPos(d.liftId0, 'feet', _v0);
            lx = _v0.x;
            lz = _v0.z;
          }
          d.liftA
            .setPos(lx, 0.05, lz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(0.46 * airFade, 0.46 * airFade, lerp(1.1, 2.85, easeOutCubic(airU)))
            .setProgress(1.0)
            .setOpacity(airFade * 0.82)
            .setDissolve(smoothstep(0.62, 1.0, airU))
            .setHdr(lerp(2.5, 1.2, airU))
            .setTime(t);
        }
      }

      if (d.liftB) {
        d.liftB.setVisible(airFade > 0.01);
        if (airFade > 0.01) {
          let lx = d.wx - 0.55;
          let lz = d.wz + 0.35;
          if (d.liftId1 != null && k.ent(d.liftId1)) {
            k.socketPos(d.liftId1, 'feet', _v0);
            lx = _v0.x;
            lz = _v0.z;
          }
          d.liftB
            .setPos(lx, 0.05, lz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(0.42 * airFade, 0.42 * airFade, lerp(0.95, 2.55, easeOutCubic(airU)))
            .setProgress(1.0)
            .setOpacity(airFade * 0.78)
            .setDissolve(smoothstep(0.62, 1.0, airU))
            .setHdr(lerp(2.4, 1.15, airU))
            .setTime(t);
        }
      }

      // 14 desktop / 8 mobile beveled basalt-and-calendar fracture slabs ringing 230 px crater
      if (d.slabs) {
        const settle = 1.0 - easeInCubic(coolU);
        for (let i = 0; i < d.slabCount; i += 1) {
          if (!erupted || settle <= 0.02) {
            d.slabs.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const jitterA = (hash01(d.seedBase, i * 3) - 0.5) * 0.24;
          const jitterR = 0.72 + hash01(d.seedBase, i * 3 + 1) * 0.32;
          const sizeM = 0.75 + hash01(d.seedBase, i * 3 + 2) * 0.55;
          const ang = (i / d.slabCount) * TAU + jitterA;
          const rad = d.landR * jitterR * lerp(0.45, 1.0, slamEase);
          const sx = d.wx + Math.cos(ang) * rad;
          const sz = d.wz + Math.sin(ang) * rad;
          const liftY = lerp(-0.18, 0.22 * sizeM, slamEase) * settle;
          const isHotEdge = (i % 3) === 0;
          d.slabs.setInstance(
            i,
            sx, Math.max(0.02, liftY), sz,
            0.38 * slamEase, -ang + HALF_PI, 0.14 * (i & 1 ? 1 : -1),
            0.46 * sizeM * settle, 0.34 * sizeM * settle, 0.56 * sizeM * settle,
            isHotEdge ? PAL.r.mid : PAL.r.dark,
            isHotEdge ? lerp(PAL.r.hdr * 0.8, 0.75, coolU) : lerp(1.15, 0.6, coolU),
          );
        }
      }
    },
  });

  return true;
}

function handleRDeadlineCast(k, m) {
  if (!m) return false;
  if (m.k === 'ccBlock') return spawnUnstoppableDeflect(k, m);
  if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;

  if (m.phase === 'wind') return spawnRWindup(k, m);
  if (m.phase === 'go') return spawnRGoCharge(k, m);
  if (m.phase === 'land') {
    const p = k.at(m);
    return spawnRLandSlam(k, m, fin(m.x1) ? m.x1 : p.x, fin(m.y1) ? m.y1 : p.y);
  }

  // Fallback direct cast preview without explicit phase: fire windup + go trench
  spawnRWindup(k, m);
  return true;
}

// =============================================================================
// Exported Champion Skill Contract (`roadmap`)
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
    topology: 'Architectural Drop',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'hit') return handleQHit(k, m);
      if (m.k === 'proj' || !m.k) return fireQStickyNote(k, m);
      return false;
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      spawnStickySlapAndDebuff(k, m ? m.sid : null, m ? m.id : null, x * S, 0.85, y * S);
    },
  },
  w: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'objEnd') return handleMilestoneEnd(k, m);
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      const p = k.at(m);
      return plantWMilestone(k, m, p.x, p.y);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      plantWMilestone(k, m || {}, x, y);
    },
  },
  e: {
    upgraded: true,
    topology: 'Linear Rail',
    cast(k, m) {
      return handleEPivotCast(k, m);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      const me = k.me(m || {});
      spawnEFlowchartRail(k, { ...(m || {}), x0: me.x, y0: me.y, x1: x, y1: y }, false, false);
    },
  },
  r: {
    upgraded: true,
    topology: 'Fault-Line Rupture',
    cast(k, m) {
      return handleRDeadlineCast(k, m);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      spawnRLandSlam(k, m || {}, x, y);
    },
  },
};

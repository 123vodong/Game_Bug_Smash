/**
 * Champion AAA 3D VFX Module: Sprint (`sprint`) — the Scrum Master.
 *
 * Implements locked 3D silhouettes, Agile/Scrum programmer-office motifs
 * (brass stopwatch-hand jab + Kanban sticky-note sparks, jagged conference-table
 * stand-up fault-line floor slam, floating 4-second burndown-chart wireframe cage
 * with logged-ticket glints & refund chime burst, high-arcing wall-phase leap
 * slamming a sculpted Fibonacci `13` planning-poker card monolith + kill-reset
 * ring, and sweeping golden All-Hands stadium start-lanes with megaphone boost
 * chevrons & 5s twin-line runner wakes), 3-value HDR selective-bloom palettes
 * (hot cores > 1.05 cross bloom threshold 1.06), 5-beat choreography with crisp
 * 50-110 ms pre-impact holds, depth-softened shaders, zero Math.random(), and
 * strict zero per-frame heap allocations.
 *
 * Locked Topologies & 3-Value HDR Palettes:
 *  - AA : Angular Cone       | #332205 / #FFB300 / #FFF7CC (2.0x)
 *  - Q  : Fault-Line Rupture | #382304 / #FFC94D / #FFFFFF (2.6x)
 *  - W  : Orthogonal Cage    | #1B2840 / #FFE166 / #FFFFFF (2.5x)
 *  - E  : Architectural Drop | #332008 / #FFD23F / #FFFFFF (2.8x)
 *  - R  : Linear Rail        | #3D2104 / #FF9800 / #FFFCE0 (2.9x)
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInExpo,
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

// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
const PAL = {
  aa: { dark: '#332205', mid: '#FFB300', core: '#FFF7CC', midHex: 0xffb300, coreHex: 0xfff7cc, hdr: 2.0 },
  q:  { dark: '#382304', mid: '#FFC94D', core: '#FFFFFF', midHex: 0xffc94d, coreHex: 0xffffff, hdr: 2.6 },
  w:  { dark: '#1B2840', mid: '#FFE166', core: '#FFFFFF', midHex: 0xffe166, coreHex: 0xffffff, hdr: 2.5 },
  e:  { dark: '#332008', mid: '#FFD23F', core: '#FFFFFF', midHex: 0xffd23f, coreHex: 0xffffff, hdr: 2.8 },
  r:  { dark: '#3D2104', mid: '#FF9800', core: '#FFFCE0', midHex: 0xff9800, coreHex: 0xfffce0, hdr: 2.9 },
};

// Module-level zero-allocation scratch vectors & parameter containers
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _dir0 = new THREE.Vector3();

const _postOpts = {
  worldPos: _vPost,
  dur: 0.32,
  washA: '#FFC94D',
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

// Fixed key arrays for pooled child meshes (avoids per-frame array allocations)
const SLAB_KEYS = ['slab0', 'slab1', 'slab2', 'slab3'];
const LANE_KEYS = ['lane0', 'lane1', 'lane2', 'lane3', 'lane4', 'lane5', 'lane6', 'lane7'];
const CHEV_KEYS = ['chev0', 'chev1', 'chev2', 'chev3'];

// Pre-computed stroke segments for embossed Fibonacci "13" monolith numeral (local card XY, unit card [-0.5..0.5])
// [lx, ly, sx, sy, rotZ]
const CARD_13_STROKES = [
  // Digit "1" (left column + top serif + base foot)
  [-0.20, 0.00, 0.065, 0.44, 0.0],
  [-0.25, 0.17, 0.085, 0.055, 0.45],
  [-0.20, -0.20, 0.16, 0.055, 0.0],
  // Digit "3" (top bar, mid bar, bottom bar, right vertical spine)
  [0.14, 0.20, 0.24, 0.058, 0.0],
  [0.15, 0.00, 0.20, 0.055, 0.0],
  [0.14, -0.20, 0.24, 0.058, 0.0],
  [0.24, 0.10, 0.062, 0.22, 0.0],
  [0.24, -0.10, 0.062, 0.22, 0.0],
];

// Active W Timebox trackers keyed by Sprint entity id (for Q/E logged-ticket glints & timeboxEnd coordination)
const _activeTimeboxes = new Map();
// Active R runner wake handles keyed by buffed ally entity id (prevents duplicate stacked wakes on re-cast)
const _activeRunnerWakes = new Map();

// Deterministic [0..1) integer hash (zero Math.random(), zero allocations)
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
  shockDur = 0.24,
  flash = 0,
  colorWash = 0,
  chroma = 0,
  impactFrame = 0,
  impactDur = 0.05,
  impactMode = 4,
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

function getCasterWorld(k, sid, m, socketName, outVec) {
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, socketName, outVec);
    return outVec;
  }
  const p = k.me(m);
  const yDef = socketName === 'feet' ? 0.04 : socketName === 'head' ? 1.45 : 0.85;
  outVec.set(p.x * S, yDef, p.y * S);
  return outVec;
}

/**
 * Notifies an active W Sprint Planning timebox that Q or E was cast inside the 4s window.
 * Snaps a bright golden "logged story ticket" glint onto the active burndown cage frame.
 */
function notifyTimeboxLogged(k, sid, slotName) {
  if (!sid) return;
  const rec = _activeTimeboxes.get(sid);
  const tags = k.kitTags(sid);
  const tagActive = !!(tags && (tags.tbox === '1' || tags.tbox === 'true'));
  if (!rec && !tagActive) return;

  if (rec && rec.handle && rec.handle.isAlive() && !rec.ended) {
    rec.loggedCount += 1;
    rec.glintPulse = 1.0;
    rec.lastSlot = slotName;
  }

  // Snappy golden ticket-stamp glint on the cage corner / stopwatch
  k.socketPos(sid, 'chest', _v0);
  const cx = _v0.x;
  const cy = _v0.y;
  const cz = _v0.z;
  const isLite = !!k.lite;
  k.pulseRim(sid, PAL.w.midHex, 1.5, 0.20);

  k.spawnEffect({
    dur: 0.36,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.11,
    sustainEnd: 0.20,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.cx = cx;
      d.cy = cy;
      d.cz = cz;
      d.slotOff = slotName === 'e' ? 0.78 : -0.78;
      d.badge = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.2,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
      });
      d.ticks = ctx.burstInstanced('glint', {
        origin: { x: cx, y: cy + 0.15, z: cz },
        spreadRadius: 0.42,
        count: isLite ? 4 : 8,
        delay: 0.01,
        life: 0.32,
        speedMin: 1.2,
        speedMax: 2.8,
        upMin: 0.8,
        upMax: 2.2,
        drag: 3.0,
        gravity: 2.0,
        scaleMin: 0.10,
        scaleMax: 0.18,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _v1);
        d.cx = _v1.x;
        d.cy = _v1.y;
        d.cz = _v1.z;
      }
      if (d.badge) {
        const u = clamp01(t / 0.36);
        const fade = (1.0 - smoothstep(0.45, 1.0, u)) * smoothstep(0.0, 0.08, u);
        d.badge
          .setVisible(fade > 0.01)
          .setPos(d.cx + Math.cos(d.slotOff) * 0.46, d.cy + 0.25 + u * 0.35, d.cz + Math.sin(d.slotOff) * 0.46)
          .setRot(0, d.slotOff + t * 2.4, 0)
          .setScale(0.55 + 0.35 * easeOutExpo(u))
          .setOpacity(fade * 0.95)
          .setTime(t);
      }
    },
  });
}

// =============================================================================
// Basic Attack (`AA`) — Stopwatch-Hand Jab (`Angular Cone`)
// Palette: #332205 / #FFB300 / #FFF7CC (2.0x)
// =============================================================================

function fireAA(k, a, fromPos, toPos) {
  if (!k || !k.spawnEffect) return true;
  const isLite = !!k.lite;
  const sid = a && a.f;

  // Snapshot attacker hand_r, weapon_tip, and target chest immediately (scratch vectors!)
  k.socketPos(sid, 'hand_r', _v0);
  const hx = _v0.x;
  const hy = _v0.y;
  const hz = _v0.z;

  const wx = fromPos ? fromPos.x : hx;
  const wy = fromPos ? fromPos.y : hy;
  const wz = fromPos ? fromPos.z : hz;

  const tx = toPos ? toPos.x : hx;
  const ty = toPos ? toPos.y : hy;
  const tz = toPos ? toPos.z : hz + 1.25;

  const dx = tx - hx;
  const dz = tz - hz;
  const dist = Math.hypot(dx, dz);
  const aimYaw = dist > 1e-4 ? Math.atan2(dx, dz) : 0;
  const reach = Math.min(1.32, Math.max(0.95, dist > 0.1 ? dist : 1.25));

  // Beat 1: 35 ms wrist snap wind-up recoil
  if (sid != null) {
    k.recoil(sid, 'atk', 0.45);
    k.pulseRim(sid, PAL.aa.midHex, 0.72, 0.14);
  }

  k.spawnEffect({
    dur: 0.24,
    buildupEnd: 0.035,
    telegraphEnd: 0.035,
    holdStart: 0.020,
    holdEnd: 0.035,
    climaxEnd: 0.095,
    sustainEnd: 0.145,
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

      // Beat 1: tight brass stopwatch bezel glint at weapon_tip
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 3.5,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
      });

      // Beat 2-3: 55-deg angular jab wedge (carved brass clock-hand taper)
      d.wedge = ctx.mesh('solid', 'coneWedge', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        fresnelPower: 2.2,
        contactWidth: 0.35,
        hdrBoost: 1.55,
        additive: false,
      });

      // Leading 55-deg stopwatch-hand jab arc ribbon with 2.0x hot tick edge
      d.arc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.aa.hdr,
        additive: true,
      });

      // Desktop-only carved brass stopwatch minute-hand needle thrusting forward
      d.needle = !isLite
        ? ctx.mesh('beam', 'beam', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          scrollSpeed: 6.0,
          contactWidth: 0.3,
          hdrBoost: 1.85,
          additive: true,
        })
        : null;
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

      // Beat 1 (0..35ms): tight brass stopwatch crown glint at weapon_tip
      if (d.bezel) {
        const showB = t < 0.085;
        d.bezel.setVisible(showB);
        if (showB) {
          const bu = clamp01(t / 0.035);
          const bFade = t < 0.035 ? smoothstep(0, 0.02, t) : (1.0 - smoothstep(0.035, 0.085, t));
          d.bezel
            .setPos(d.wx, d.wy + 0.02, d.wz)
            .setRot(-HALF_PI * 0.65, d.aimYaw, 0)
            .setScale(lerp(0.18, 0.44, easeOutCubic(bu)))
            .setOpacity(bFade * 0.92)
            .setTime(t);
        }
      }

      // Beat 2-3 (35..140ms): snappy 55-deg stopwatch-hand jab-arc sweep
      const sweepU = remap(t, 0.035, 0.140);
      const activeSweep = t >= 0.030 && t < 0.235;
      const sweepEase = easeOutExpo(sweepU);
      const fadeOut = 1.0 - smoothstep(0.135, 0.235, t);
      const thrustFwd = lerp(-0.18, d.reach * 0.22, sweepEase);
      const dirX = Math.sin(d.aimYaw);
      const dirZ = Math.cos(d.aimYaw);

      if (d.wedge) {
        d.wedge.setVisible(activeSweep && fadeOut > 0.01);
        if (activeSweep && fadeOut > 0.01) {
          const wReach = d.reach * lerp(0.45, 1.02, sweepEase);
          // 55-deg jab width modulation & subtle clock-hand flick angle
          const flickYaw = d.aimYaw + lerp(-0.34, 0.14, sweepEase);
          d.wedge
            .setPos(d.hx + dirX * thrustFwd, d.hy + 0.02, d.hz + dirZ * thrustFwd)
            .setRot(0.08, flickYaw, -0.14)
            .setScale(0.76 * wReach, 0.55, wReach)
            .setOpacity(0.90 * fadeOut)
            .setDissolve(smoothstep(0.13, 0.23, t))
            .setHdr(lerp(1.15, PAL.aa.hdr, beats.climax))
            .setTime(t);
        }
      }

      if (d.arc) {
        d.arc.setVisible(activeSweep && fadeOut > 0.01);
        if (activeSweep && fadeOut > 0.01) {
          // Align arcRibbon midpoint along aimYaw, snapping across 55 deg (~0.96 rad)
          const rotY = HALF_PI - d.aimYaw - ARC_MID_THETA + lerp(-0.48, 0.48, sweepEase);
          const arcR = d.reach * lerp(0.72, 1.05, sweepEase);
          d.arc
            .setPos(d.hx, d.hy + 0.05, d.hz)
            .setRot(0.08, rotY, -0.12)
            .setScale(arcR, 0.55, arcR * 0.62)
            .setOpacity(0.94 * fadeOut)
            .setDissolve(smoothstep(0.12, 0.22, t))
            .setHdr(lerp(1.3, PAL.aa.hdr, beats.climax))
            .setTime(t);
        }
      }

      if (d.needle) {
        const showNeedle = t >= 0.035 && t < 0.185;
        d.needle.setVisible(showNeedle);
        if (showNeedle) {
          const nFade = 1.0 - smoothstep(0.095, 0.185, t);
          d.needle
            .setPos(d.hx, d.hy + 0.04, d.hz)
            .setRot(0, d.aimYaw, 0)
            .setScale(0.28, 0.16, d.reach * lerp(0.5, 1.04, sweepEase))
            .setProgress(clamp01(sweepEase * 1.15))
            .setOpacity(0.95 * nFade)
            .setDissolve(smoothstep(0.10, 0.18, t))
            .setHdr(lerp(1.4, PAL.aa.hdr, beats.climax))
            .setTime(t);
        }
      }
    },
  });

  // Miss / blind path suppresses impact glint, rim pulse, and sticky-note chips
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

  if (tid != null) {
    k.pulseRim(tid, PAL.aa.midHex, 0.9, 0.14);
  }
  k.lightWorld(hx, hy + 0.1, hz, PAL.aa.midHex, 7, 0.14);

  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.09,
    sustainEnd: 0.18,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;

      // Crisp amber-white stopwatch tick-cross glint at target chest
      d.cross = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: -2.4,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
      });

      // Star glint core burst (starGlint atlas)
      d.glint = ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        spreadRadius: 0.12,
        count: isLite ? 3 : 6,
        delay: 0.0,
        life: 0.22,
        speedMin: 1.4,
        speedMax: 3.4,
        upMin: 0.4,
        upMax: 1.6,
        drag: 4.5,
        gravity: 1.0,
        scaleMin: 0.14,
        scaleMax: 0.26,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: PAL.aa.hdr,
      });

      // 6 seeded miniature gold Kanban sticky-note chips fluttering outward with low gravity (g = -2.2)
      d.stickies = ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        spreadRadius: 0.18,
        count: isLite ? 4 : 6,
        delay: 0.01,
        life: 0.42,
        speedMin: 1.5,
        speedMax: 3.2,
        upMin: 0.9,
        upMax: 2.1,
        drag: 3.6,
        gravity: 2.2,
        floorClamp: true,
        scaleMin: 0.12,
        scaleMax: 0.20,
        aspectX: 1.45,
        aspectY: 0.22,
        aspectZ: 1.45,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: 1.45,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.cross) {
        const show = t < 0.17;
        d.cross.setVisible(show);
        if (show) {
          const u = clamp01(t / 0.17);
          const s = lerp(0.32, 0.85, easeOutExpo(u));
          d.cross
            .setPos(d.hx, d.hy, d.hz)
            .setRot(-HALF_PI * 0.45, u * 1.4, 0)
            .setScale(s)
            .setOpacity((1.0 - smoothstep(0.30, 1.0, u)) * (0.75 + 0.25 * beats.climax))
            .setTime(t);
        }
      }
    },
  });
}

// =============================================================================
// Q — Daily Stand-up (`Fault-Line Rupture`)
// Palette: #382304 / #FFC94D / #FFFFFF (2.6x) | r = 260 px, delay = 0, slow 35% 1.5s
// =============================================================================

function spawnQHitSlow(k, m) {
  if (!k || !k.spawnEffect || m.id == null) return;
  const isLite = !!k.lite;
  const vid = m.id;
  k.socketPos(vid, 'feet', _v0);
  const vx = _v0.x;
  const vz = _v0.z;
  k.pulseRim(vid, PAL.q.midHex, 1.05, 0.24);

  k.spawnEffect({
    dur: 1.50,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.14,
    sustainEnd: 1.20,
    hdrPeak: 2.1,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = vid;
      d.vx = vx;
      d.vz = vz;

      // 35% slow indicator clockwork foot ring
      d.slowRing = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: -0.65,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: vx, y: 0.65, z: vz },
        spreadRadius: 0.24,
        count: isLite ? 3 : 6,
        delay: 0.0,
        life: 0.32,
        speedMin: 1.6,
        speedMax: 3.6,
        upMin: 0.6,
        upMax: 2.0,
        drag: 3.2,
        gravity: 4.5,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const ent = k.ent(d.vid);
      if (ent && ent.dead) {
        if (d.slowRing) d.slowRing.setVisible(false);
        return;
      }
      if (ent) {
        k.socketPos(d.vid, 'feet', _v0);
        d.vx = _v0.x;
        d.vz = _v0.z;
      }
      if (d.slowRing) {
        const fade = smoothstep(0.0, 0.06, t) * (1.0 - beats.aftermath);
        d.slowRing
          .setVisible(fade > 0.01)
          .setPos(d.vx, 0.07, d.vz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(1.18 + 0.12 * beats.climax)
          .setOpacity(0.58 * fade)
          .setTime(t);
      }
    },
  });
}

function landQStandup(k, m, xSim, ySim) {
  if (!k || !k.spawnEffect) return;
  const isLite = !!k.lite;
  const sid = m && m.sid;
  const R = ((m && fin(m.r) ? m.r : 260)) * S;
  const cx = (fin(xSim) ? xSim : k.me(m).x) * S;
  const cz = (fin(ySim) ? ySim : k.me(m).y) * S;

  // Notify active W timebox that Q was cast inside the 4s window
  notifyTimeboxLogged(k, sid, 'q');

  // Beat 1: Crisp right-boot raise + stopwatch chest-check recoil & rim pulse
  if (sid != null) {
    k.recoil(sid, 'q', 0.70);
    k.pulseRim(sid, PAL.q.midHex, 1.2, 0.25);
  }

  // Authoritative telegraph perimeter flash for instant-cast (delay === 0)
  if (k.telegraph && (!m || !fin(m.delay) || m.delay <= 40)) {
    k.telegraph.tele({
      x: cx / S,
      y: cz / S,
      mode: 0,
      a: R,
      ext: R * 1.06,
      color: PAL.q.midHex,
      delay: 0.055,
    });
  }

  k.spawnEffect({
    dur: 1.15,
    buildupEnd: 0.035,
    telegraphEnd: 0.055,
    holdStart: 0.035,
    holdEnd: 0.055,
    climaxEnd: 0.105,
    sustainEnd: 0.480,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.cx = cx;
      d.cz = cz;
      d.R = R;
      d.climaxFired = false;
      d.baseSeed = ((cx * 97 + cz * 131) | 0) ^ 0x51a9;
      d.slabMeshCount = isLite ? 2 : 4;

      // Beat 1: downward golden dust suction toward feet + left-hand Kanban spark flick
      d.suction = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: cx, y: 0.08, z: cz },
        count: isLite ? 6 : 12,
        delay: 0.0,
        life: 0.065,
        radius: R * 0.62,
        height: 1.15,
        speed: 4.5,
        scaleMin: 0.08,
        scaleMax: 0.16,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 1.65,
      });

      if (sid != null) {
        k.socketPos(sid, 'hand_l', _v1);
        d.handFlick = ctx.burstInstanced('shard', {
          origin: { x: _v1.x, y: _v1.y, z: _v1.z },
          spreadRadius: 0.12,
          count: isLite ? 2 : 4,
          delay: 0.0,
          life: 0.24,
          speedMin: 1.2,
          speedMax: 2.5,
          upMin: 0.8,
          upMax: 1.8,
          drag: 3.5,
          gravity: 3.0,
          scaleMin: 0.09,
          scaleMax: 0.15,
          aspectX: 1.4,
          aspectY: 0.2,
          aspectZ: 1.2,
          colorA: PAL.q.core,
          colorB: PAL.q.mid,
          hdr: 1.5,
        });
      }

      // Beat 2: 12-tick conference-clock perimeter bezel flush to exact R = 260 px
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 0.85,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
      });

      // Beat 3-5: Recessed dark #382304 conference-table fissure scorch bed (NormalBlending, floor seam)
      d.fissureBed = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.dark,
        inner: PAL.q.mid,
        hot: PAL.q.core,
        swirlTwist: 0.35,
        spinSpeed: 0.15,
        radialSpeed: 0.85,
        flowStrength: 0.22,
        noiseScaleU: 8.0,
        noiseScaleV: 2.2,
        innerFade: 0.04,
        outerFade: 0.98,
        serration: 0.38,
        hdrBoost: 1.25,
        additive: false,
      });

      // Beat 3-4: Carved amber time-slice shockwave ring with curl-flowmap erosion
      d.shockRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.q.mid,
        hot: PAL.q.core,
        swirlTwist: 1.1,
        spinSpeed: 0.9,
        radialSpeed: 1.55,
        flowStrength: 0.24,
        noiseScaleU: 6.0,
        noiseScaleV: 2.0,
        innerFade: 0.42,
        outerFade: 0.98,
        serration: 0.26,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Beat 4: Radial jagged fault-line fracture slabs (4 desktop / 2 mobile pooled faultSlab meshes)
      for (let i = 0; i < d.slabMeshCount; i += 1) {
        d[SLAB_KEYS[i]] = ctx.mesh('solid', 'faultSlab', {
          dark: PAL.q.dark,
          mid: PAL.q.mid,
          core: PAL.q.core,
          fresnelPower: 2.1,
          contactWidth: 0.55,
          hdrBoost: 1.75,
          additive: false,
        });
      }

      // 8 seeded zigzag radial beveled conference-table slab chunks (16 desktop / 8 mobile)
      d.spokeDebris = ctx.swarmInstanced('debris', {
        mode: 'custom',
        manual: true,
        count: isLite ? 8 : 16,
        delay: 0.0,
        life: 1.15,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.15,
      });

      // Beat 5: Soft golden plaster dust plume (smokePuff atlas + DEPTH_FADE_GLSL)
      d.plasterCloud = ctx.mesh('smoke', 'plane', {
        shadow: PAL.q.dark,
        lit: PAL.q.mid,
        softRange: 0.85,
        additive: false,
      });

      // 16 seeded (8 mobile) drifting golden plaster dust motes rising during cooling aftermath
      d.dustMotes = ctx.burstInstanced('glint', {
        origin: { x: cx, y: 0.14, z: cz },
        spreadRadius: R * 0.78,
        count: isLite ? 8 : 16,
        delay: 0.12,
        life: 0.98,
        speedMin: 0.25,
        speedMax: 1.1,
        upMin: 0.65,
        upMax: 1.85,
        drag: 1.8,
        gravity: -0.35,
        floorClamp: false,
        scaleMin: 0.08,
        scaleMax: 0.17,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 1.45,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const rad = d.R;

      // Beat 3 climax one-shot impulse at t = 0.055s (post-55ms stomp hold)
      if (!d.climaxFired && t >= 0.055) {
        d.climaxFired = true;
        k.lightWorld(d.cx, 0.90, d.cz, PAL.q.midHex, 12, 0.36);
        k.shake(0.08);
        k.bloomPulse(0.46, 0.16);
        triggerPost(
          k,
          d.cx,
          0.35,
          d.cz,
          0.26,
          PAL.q.mid,
          PAL.q.core,
          0.14,
          0.18,
          0.18,
          0.06,
          0.004,
          0,
          0,
          4,
          0,
        );
      }

      // Beat 2: 12-tick conference-clock perimeter bezel (low interior contrast, exits after climax)
      if (d.bezel) {
        const bezelFade = t < 0.055
          ? smoothstep(0.0, 0.02, t) * (1.0 - 0.18 * beats.holdDip)
          : (1.0 - smoothstep(0.055, 0.30, t));
        const pinch = 1.0 - 0.06 * beats.holdDip;
        d.bezel
          .setVisible(bezelFade > 0.01)
          .setPos(d.cx, 0.06, d.cz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(rad * 2.0 * pinch, rad * 2.0 * pinch, 1.0)
          .setOpacity(bezelFade * (t < 0.055 ? 0.52 : 0.88))
          .setTime(t);
      }

      // Beat 3-5: Recessed dark #382304 fissure crack bed flush to R = 260 px
      const postImpact = t >= 0.050;
      const slamU = easeOutExpo(remap(t, 0.055, 0.135));
      const coolErode = beats.aftermath;

      if (d.fissureBed) {
        const bedFade = postImpact ? (1.0 - smoothstep(0.75, 1.0, coolErode)) : 0;
        d.fissureBed.setVisible(bedFade > 0.01);
        if (bedFade > 0.01) {
          const rCur = rad * lerp(0.32, 1.0, slamU);
          d.fissureBed
            .setPos(d.cx, 0.045, d.cz)
            .setRot(0, 0.25, 0)
            .setScale(rCur, 1.0, rCur)
            .setOpacity(0.84 * bedFade)
            .setDissolve(coolErode * 0.96)
            .setHdr(lerp(0.85, PAL.q.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Beat 3-4: Crisp amber time-slice shockwave ring racing to exact R = 260 px
      if (d.shockRing) {
        const ringU = remap(t, 0.055, 0.480);
        const showRing = t >= 0.055 && ringU < 1.0;
        d.shockRing.setVisible(showRing);
        if (showRing) {
          const rExp = rad * lerp(0.22, 1.0, easeOutExpo(ringU));
          const rFade = (1.0 - smoothstep(0.42, 1.0, ringU));
          d.shockRing
            .setPos(d.cx, 0.09, d.cz)
            .setRot(0, t * 0.45, 0)
            .setScale(rExp, 1.0, rExp)
            .setOpacity(0.92 * rFade)
            .setDissolve(smoothstep(0.35, 1.0, ringU))
            .setHdr(lerp(1.35, PAL.q.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Beat 4-5: Erupting radial fault-line fracture slabs along seeded spokes (sink cleanly in Beat 5)
      const eruptUp = easeOutBack(remap(t, 0.055, 0.145));
      const sinkDown = smoothstep(0.480, 1.08, t);
      const slabHeightEnv = postImpact ? Math.max(0, eruptUp * (1.0 - sinkDown)) : 0;
      const slabLenEnv = postImpact ? lerp(0.28, 0.98, slamU) : 0;

      for (let i = 0; i < d.slabMeshCount; i += 1) {
        const slab = d[SLAB_KEYS[i]];
        if (!slab) continue;
        slab.setVisible(slabHeightEnv > 0.01);
        if (slabHeightEnv > 0.01) {
          const spokeAng = (i / d.slabMeshCount) * TAU + (hash01(d.baseSeed, i) - 0.5) * 0.24;
          const jitterR = 0.90 + 0.10 * hash01(d.baseSeed, i + 11);
          const lenCur = rad * jitterR * slabLenEnv;
          const hScale = (0.85 + 0.35 * hash01(d.baseSeed, i + 23)) * slabHeightEnv;
          slab
            .setPos(d.cx, 0.02 - sinkDown * 0.28, d.cz)
            .setRot(0, spokeAng, 0)
            .setScale(0.92, hScale, lenCur)
            .setOpacity(1.0 - sinkDown * 0.85)
            .setDissolve(coolErode * 0.95)
            .setHdr(lerp(1.05, PAL.q.hdr, beats.climax))
            .setTime(t);
        }
      }

      // 8 seeded zigzag spokes of beveled amber/dark-wood conference-table fracture slabs
      if (d.spokeDebris) {
        const cnt = d.spokeDebris.count;
        for (let i = 0; i < cnt; i += 1) {
          if (slabHeightEnv <= 0.01) {
            d.spokeDebris.setInstance(i, d.cx, -5, d.cz, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const spokeIdx = i % 8;
          const tier = (i >= 8) ? 1 : 0;
          const baseAng = (spokeIdx / 8) * TAU + (hash01(d.baseSeed, spokeIdx + 40) - 0.5) * 0.22;
          const zigOff = (tier === 0 ? 1 : -1) * 0.12;
          const distFrac = tier === 0 ? 0.44 : 0.84;
          const distCur = rad * distFrac * lerp(0.35, 1.0, slamU);
          const px = d.cx + Math.sin(baseAng + zigOff) * distCur;
          const pz = d.cz + Math.cos(baseAng + zigOff) * distCur;
          const tiltOut = (0.28 + 0.24 * hash01(d.baseSeed, i + 61)) * slabHeightEnv;
          const sBase = (tier === 0 ? 0.56 : 0.44) * slabHeightEnv;
          const py = 0.04 + sBase * 0.36 - sinkDown * 0.24;
          const colHex = (i & 1) === 0 ? PAL.q.midHex : 0x6b4510;
          const hdrVal = (i & 1) === 0 ? lerp(0.95, 1.85, beats.climax) : 0.72;
          d.spokeDebris.setInstance(
            i,
            px,
            py,
            pz,
            tiltOut,
            baseAng,
            (hash01(d.baseSeed, i + 83) - 0.5) * 0.4,
            sBase * 1.1,
            sBase * 1.35,
            sBase * 0.55,
            colHex,
            hdrVal,
          );
        }
      }

      // Beat 5: Soft settling golden plaster dust cloud
      if (d.plasterCloud) {
        const dustU = remap(t, 0.14, 1.12);
        const showDust = t >= 0.14 && dustU < 1.0;
        d.plasterCloud.setVisible(showDust);
        if (showDust) {
          const dFade = smoothstep(0.0, 0.18, dustU) * (1.0 - smoothstep(0.55, 1.0, dustU));
          const dScale = rad * lerp(1.25, 1.95, easeOutQuad(dustU));
          d.plasterCloud
            .setPos(d.cx, 0.18 + dustU * 0.45, d.cz)
            .setRot(-HALF_PI, dustU * 0.35, 0)
            .setScale(dScale, dScale, 1.0)
            .setOpacity(0.34 * dFade)
            .setDissolve(smoothstep(0.48, 1.0, dustU))
            .setTime(t);
        }
      }
    },
  });
}

// =============================================================================
// W — Sprint Planning (`Orthogonal Cage`)
// Palette: #1B2840 / #FFE166 / #FFFFFF (2.5x) | 4000 ms + timeboxEnd 60% CD refund
// =============================================================================

function spawnTimeboxClose(k, sid, hasRefund, fallbackX, fallbackY, fallbackZ) {
  if (!k || !k.spawnEffect) return;
  const isLite = !!k.lite;

  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'chest', _v0);
  } else {
    _v0.set(fallbackX || 0, fallbackY || 0.85, fallbackZ || 0);
  }
  const cx0 = _v0.x;
  const cy0 = _v0.y;
  const cz0 = _v0.z;

  k.spawnEffect({
    dur: 0.85,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.050,
    climaxEnd: 0.165,
    sustainEnd: 0.420,
    hdrPeak: hasRefund ? PAL.w.hdr : 0.75,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.hasRefund = hasRefund;
      d.cx = cx0;
      d.cy = cy0;
      d.cz = cz0;
      d.climaxFired = false;

      // Imploding / collapsing 4-sided burndown wireframe cage
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: hasRefund ? PAL.w.mid : PAL.w.dark,
        core: hasRefund ? PAL.w.core : PAL.w.mid,
        fresnelPower: 2.0,
        contactWidth: 0.4,
        hdrBoost: hasRefund ? 1.85 : 0.55,
        additive: false,
      });

      if (hasRefund) {
        // Closing-chime HDR ring burst
        d.chimeRing = ctx.mesh('vortex', 'polarRing', {
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          inner: PAL.w.mid,
          hot: PAL.w.core,
          swirlTwist: 0.8,
          spinSpeed: 2.2,
          radialSpeed: 1.8,
          flowStrength: 0.14,
          innerFade: 0.35,
          outerFade: 0.98,
          serration: 0.16,
          hdrBoost: PAL.w.hdr,
          additive: true,
        });

        d.clockChime = ctx.mesh('sigil', 'plane', {
          style: 1,
          spinDir: 2.6,
          primary: PAL.w.mid,
          secondary: PAL.w.dark,
          core: PAL.w.core,
        });

        // 12 (6 mobile) ascending golden velocity-bar slivers
        d.bars = ctx.burstInstanced('box', {
          origin: { x: cx0, y: cy0, z: cz0 },
          spreadRadius: 0.45,
          count: isLite ? 6 : 12,
          delay: 0.05,
          life: 0.78,
          speedMin: 1.2,
          speedMax: 2.8,
          upMin: 2.4,
          upMax: 4.8,
          drag: 2.0,
          gravity: 1.6,
          floorClamp: false,
          scaleMin: 0.11,
          scaleMax: 0.19,
          aspectX: 0.32,
          aspectY: 2.1,
          aspectZ: 0.32,
          colorA: PAL.w.core,
          colorB: PAL.w.mid,
          hdr: 2.3,
        });
      } else {
        // Clean quiet shutter-collapse into #1B2840 dark soot ticks (zero bloom spike)
        d.sootTicks = ctx.burstInstanced('box', {
          origin: { x: cx0, y: cy0, z: cz0 },
          spreadRadius: 0.42,
          count: isLite ? 5 : 8,
          delay: 0.04,
          life: 0.56,
          speedMin: 0.5,
          speedMax: 1.4,
          upMin: -0.2,
          upMax: 0.7,
          drag: 3.2,
          gravity: 5.2,
          floorClamp: true,
          scaleMin: 0.09,
          scaleMax: 0.15,
          aspectX: 0.35,
          aspectY: 1.2,
          aspectZ: 0.35,
          colorA: '#3A4A66',
          colorB: PAL.w.dark,
          hdr: 0.65,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _v0);
        d.cx = _v0.x;
        d.cy = _v0.y;
        d.cz = _v0.z;
      }

      // Refund climax at t = 50ms (post-implosion)
      if (d.hasRefund && !d.climaxFired && t >= 0.050) {
        d.climaxFired = true;
        k.bloomPulse(0.48, 0.22);
        k.lightWorld(d.cx, d.cy + 0.25, d.cz, PAL.w.midHex, 11, 0.28);
        if (d.sid != null) k.pulseRim(d.sid, PAL.w.midHex, 1.75, 0.32);
      }

      if (d.cage) {
        if (d.hasRefund) {
          // 0..50ms implodes into chest, then bursts outward & erodes cleanly
          const implU = remap(t, 0.0, 0.050);
          const burstU = remap(t, 0.050, 0.45);
          const show = t < 0.45;
          d.cage.setVisible(show);
          if (show) {
            const s = t < 0.050
              ? lerp(1.22, 0.26, easeInQuad(implU))
              : lerp(0.26, 2.05, easeOutExpo(burstU));
            const fade = t < 0.050 ? 1.0 : (1.0 - smoothstep(0.25, 1.0, burstU));
            d.cage
              .setPos(d.cx, d.cy - s * 0.5, d.cz)
              .setRot(0, t * 4.2, 0)
              .setScale(s, s * 0.95, s)
              .setOpacity(fade * 0.94)
              .setDissolve(t < 0.050 ? 0 : smoothstep(0.20, 1.0, burstU))
              .setHdr(t < 0.050 ? 1.0 : lerp(1.2, PAL.w.hdr, beats.climax))
              .setTime(t);
          }
        } else {
          // Quiet shutter-collapse flattening vertically into dark #1B2840
          const shutU = remap(t, 0.0, 0.38);
          const show = shutU < 1.0;
          d.cage.setVisible(show);
          if (show) {
            const sx = lerp(1.18, 0.48, easeInQuad(shutU));
            const sy = lerp(1.12, 0.05, easeOutCubic(shutU));
            d.cage
              .setPos(d.cx, d.cy - sy * 0.5, d.cz)
              .setRot(0, shutU * 0.6, 0)
              .setScale(sx, sy, sx)
              .setOpacity(0.82 * (1.0 - smoothstep(0.45, 1.0, shutU)))
              .setDissolve(smoothstep(0.35, 1.0, shutU))
              .setHdr(0.55)
              .setTime(t);
          }
        }
      }

      if (d.chimeRing) {
        const cu = remap(t, 0.050, 0.52);
        const showC = t >= 0.050 && cu < 1.0;
        d.chimeRing.setVisible(showC);
        if (showC) {
          const r = lerp(0.32, 2.15, easeOutExpo(cu));
          d.chimeRing
            .setPos(d.cx, d.cy, d.cz)
            .setRot(0, t * 1.8, 0)
            .setScale(r, 1.0, r)
            .setOpacity(0.95 * (1.0 - smoothstep(0.38, 1.0, cu)))
            .setDissolve(smoothstep(0.35, 1.0, cu))
            .setHdr(lerp(1.25, PAL.w.hdr, beats.climax))
            .setTime(t);
        }
      }

      if (d.clockChime) {
        const du = remap(t, 0.050, 0.42);
        const showD = t >= 0.050 && du < 1.0;
        d.clockChime.setVisible(showD);
        if (showD) {
          const r = lerp(0.8, 2.8, easeOutExpo(du));
          d.clockChime
            .setPos(d.cx, 0.09, d.cz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(r, r, 1.0)
            .setOpacity(0.90 * (1.0 - smoothstep(0.35, 1.0, du)))
            .setTime(t);
        }
      }
    },
  });
}

function castWTimebox(k, m) {
  if (!k || !k.spawnEffect) return false;
  const sid = m && m.sid;

  // Handle explicit timeboxEnd wire event (from sim or VFX Lab)
  if (m && m.k === 'timeboxEnd') {
    const prev = sid ? _activeTimeboxes.get(sid) : null;
    const hasRefund = Array.isArray(m.refund)
      ? m.refund.length > 0
      : !!(prev && prev.loggedCount > 0);
    let fx = 0;
    let fy = 0.85;
    let fz = 0;
    if (prev) {
      prev.ended = true;
      fx = prev.lastX;
      fy = prev.lastY;
      fz = prev.lastZ;
      if (prev.handle && prev.handle.isAlive()) prev.handle.stop();
      _activeTimeboxes.delete(sid);
    }
    spawnTimeboxClose(k, sid, hasRefund, fx, fy, fz);
    return true;
  }

  // Terminate any prior W cage on the same caster cleanly
  if (sid && _activeTimeboxes.has(sid)) {
    const old = _activeTimeboxes.get(sid);
    old.ended = true;
    if (old.handle && old.handle.isAlive()) old.handle.stop();
    _activeTimeboxes.delete(sid);
  }

  const isLite = !!k.lite;
  const boxDur = Math.max(0.5, ((m && fin(m.ms) ? m.ms : 4000)) / 1000);

  // Beat 1: Stopwatch click at weapon_tip + rim pulse
  if (sid != null) {
    k.recoil(sid, 'w', 0.45);
    k.pulseRim(sid, PAL.w.midHex, 1.3, 0.30);
  }

  getCasterWorld(k, sid, m, 'chest', _v0);
  const initX = _v0.x;
  const initY = _v0.y;
  const initZ = _v0.z;

  const state = {
    sid,
    handle: null,
    boxDur,
    ended: false,
    hadTboxTag: false,
    loggedCount: 0,
    glintPulse: 0,
    lastSlot: '',
    lastQuadrant: 0,
    quadFlash: 0,
    openFired: false,
    lastX: initX,
    lastY: initY,
    lastZ: initZ,
  };

  const handle = k.spawnEffect({
    dur: boxDur + 0.05,
    buildupEnd: 0.050,
    telegraphEnd: 0.120,
    holdStart: 0.050,
    holdEnd: 0.100,
    climaxEnd: 0.160,
    sustainEnd: boxDur,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.state = state;

      // Beat 1: Stopwatch click flash at weapon_tip
      d.clickGlint = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 4.0,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
      });

      // Beat 2: Self-centered 120 px (1.20 unit) orthogonal square floor guide
      d.floorGuide = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
      });

      // Beat 3-4: Floating 3D 4-second burndown-chart wireframe cage (4 navy corner rails + frame)
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.1,
        contactWidth: 0.45,
        hdrBoost: 1.55,
        additive: false,
      });

      // Glowing top-frame ignition accent overlay (desktop only)
      d.cageGlow = !isLite
        ? ctx.mesh('ribbon', 'cageFrame', {
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          hot: PAL.w.core,
          scrollSpeed: 2.4,
          hdrBoost: 1.65,
          additive: true,
        })
        : null;

      // Custom-instanced burndown chart interior:
      // 4 corner snap brackets + 4 horizontal velocity bars + 6 diagonal ideal-burndown staircase segments
      d.chartBars = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: isLite ? 8 : 14,
        delay: 0.0,
        life: boxDur + 0.05,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 1.35,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const st = d.state;
      const ent = st.sid != null ? k.ent(st.sid) : null;
      const tags = st.sid != null ? k.kitTags(st.sid) : null;
      const hasTag = !!(tags && (tags.tbox === '1' || tags.tbox === 'true'));
      if (hasTag) st.hadTboxTag = true;

      // Update tracked world position around chest
      if (ent) {
        k.socketPos(st.sid, 'chest', _v0);
        st.lastX = _v0.x;
        st.lastY = _v0.y;
        st.lastZ = _v0.z;
      }

      // Death or early live-sim expiry detection (triggers Beat 5 without double-firing)
      const isDead = !!(ent && (ent.dead || ent.alive === false));
      if ((isDead || (st.hadTboxTag && !hasTag && t > 0.25)) && !st.ended) {
        st.ended = true;
        if (st.sid && _activeTimeboxes.get(st.sid) === st) _activeTimeboxes.delete(st.sid);
        const allowRefund = !isDead && st.loggedCount > 0;
        spawnTimeboxClose(k, st.sid, allowRefund, st.lastX, st.lastY, st.lastZ);
        if (st.handle && st.handle.isAlive()) st.handle.stop();
        return;
      }

      // Natural expiry at boxDur when timeboxEnd wasn't routed via slot:'w'
      if (t >= st.boxDur && !st.ended) {
        st.ended = true;
        if (st.sid && _activeTimeboxes.get(st.sid) === st) _activeTimeboxes.delete(st.sid);
        spawnTimeboxClose(k, st.sid, st.loggedCount > 0, st.lastX, st.lastY, st.lastZ);
        if (st.handle && st.handle.isAlive()) st.handle.stop();
        return;
      }

      // Beat 3 opening climax (t = 100ms, after 50ms stopwatch-click stillness)
      if (!st.openFired && t >= 0.100) {
        st.openFired = true;
        k.lightWorld(st.lastX, st.lastY + 0.55, st.lastZ, PAL.w.midHex, 7, 0.24);
        k.bloomPulse(0.40, 0.14);
      }

      // Stepped quadrant tick every 1000ms (t = 1s, 2s, 3s)
      const quadIdx = Math.floor(t);
      if (quadIdx > st.lastQuadrant && quadIdx >= 1 && quadIdx <= 3) {
        st.lastQuadrant = quadIdx;
        st.quadFlash = 1.0;
        if (st.sid != null) k.pulseRim(st.sid, PAL.w.midHex, 1.05, 0.16);
      }
      if (dt > 0) {
        st.quadFlash = Math.max(0, st.quadFlash - dt * 4.5);
        st.glintPulse = Math.max(0, st.glintPulse - dt * 3.8);
      } else {
        // Deterministic scrub evaluation for quadrant tick flash
        const fracSec = t - Math.floor(t);
        st.quadFlash = t >= 1.0 && t < st.boxDur ? (1.0 - smoothstep(0.0, 0.22, fracSec)) : 0;
      }

      const cx = st.lastX;
      const cy = st.lastY;
      const cz = st.lastZ;
      const fracLeft = clamp01(1.0 - t / st.boxDur);
      const orbitYaw = t * 0.65;

      // Beat 1: Stopwatch click glint at weapon_tip
      if (d.clickGlint) {
        const showClick = t < 0.15;
        d.clickGlint.setVisible(showClick);
        if (showClick) {
          if (ent) k.socketPos(st.sid, 'weapon_tip', _v1);
          else _v1.set(cx + 0.35, cy, cz + 0.2);
          const cu = clamp01(t / 0.15);
          d.clickGlint
            .setPos(_v1.x, _v1.y, _v1.z)
            .setRot(-HALF_PI * 0.5, orbitYaw, 0)
            .setScale(lerp(0.20, 0.65, easeOutExpo(cu)))
            .setOpacity((1.0 - smoothstep(0.35, 1.0, cu)) * (1.0 - 0.5 * beats.holdDip))
            .setTime(t);
        }
      }

      // Beat 2-4: 120 px (1.20 unit radius -> 2.40 diameter) orthogonal square floor guide
      if (d.floorGuide) {
        const guideAlpha = t < 0.16
          ? smoothstep(0.0, 0.05, t) * 0.78
          : 0.34 + 0.22 * st.quadFlash + 0.24 * st.glintPulse;
        const gScale = 2.40 * (1.0 - 0.05 * beats.holdDip + 0.04 * st.quadFlash);
        d.floorGuide
          .setVisible(true)
          .setPos(cx, 0.075, cz)
          .setRot(-HALF_PI, 0, Math.floor(t) * HALF_PI)
          .setScale(gScale, gScale, 1.0)
          .setOpacity(guideAlpha)
          .setTime(t);
      }

      // Beat 3-4: 3D Rectilinear Burndown-Chart Wireframe Cage orbiting chest
      const openU = easeOutBack(remap(t, 0.100, 0.200));
      const cageVisible = t >= 0.095;
      const cageW = 1.24 * openU * (1.0 + 0.06 * beats.climax + 0.04 * st.quadFlash);
      const cageH = 1.18 * openU * (1.0 + 0.05 * beats.climax);
      const bobY = Math.sin(t * 3.2) * 0.045;

      if (d.cage) {
        d.cage.setVisible(cageVisible);
        if (cageVisible) {
          d.cage
            .setPos(cx, cy - cageH * 0.5 + 0.08 + bobY, cz)
            .setRot(0, orbitYaw, 0)
            .setScale(cageW, cageH, cageW)
            .setOpacity(0.92)
            .setDissolve(0)
            .setHdr(lerp(1.18, PAL.w.hdr, Math.max(beats.climax, st.quadFlash * 0.65, st.glintPulse * 0.85)))
            .setTime(t);
        }
      }

      if (d.cageGlow) {
        const glowAlpha = cageVisible
          ? (0.28 + 0.58 * beats.climax + 0.40 * st.quadFlash + 0.45 * st.glintPulse)
          : 0;
        d.cageGlow.setVisible(glowAlpha > 0.02);
        if (glowAlpha > 0.02) {
          d.cageGlow
            .setPos(cx, cy - cageH * 0.5 + 0.08 + bobY, cz)
            .setRot(0, orbitYaw, 0)
            .setScale(cageW * 1.03, cageH * 1.03, cageW * 1.03)
            .setOpacity(clamp01(glowAlpha))
            .setHdr(lerp(1.35, PAL.w.hdr, Math.max(beats.climax, st.glintPulse)))
            .setTime(t);
        }
      }

      // Burndown Chart Bars & Corner Brackets (instanced box group)
      if (d.chartBars) {
        const cnt = d.chartBars.count;
        const cosY = Math.cos(orbitYaw);
        const sinY = Math.sin(orbitYaw);
        const halfW = cageW * 0.48;
        const baseY = cy - cageH * 0.5 + 0.08 + bobY;

        for (let i = 0; i < cnt; i += 1) {
          if (i < 4) {
            // Indices 0..3: 4 corner snap brackets (Beat 1 snap inward -> Beat 4 quadrant/ticket corner ticks)
            const cAng = orbitYaw + i * HALF_PI + PI * 0.25;
            const snapR = t < 0.100
              ? lerp(1.55, 0.82, easeOutExpo(remap(t, 0.0, 0.055))) * (1.0 - 0.12 * beats.holdDip)
              : halfW * 1.42;
            const px = cx + Math.sin(cAng) * snapR;
            const pz = cz + Math.cos(cAng) * snapR;
            const py = cy + 0.08 + bobY + (t < 0.100 ? 0.0 : cageH * 0.46);
            const activeQuad = (i === (Math.floor(t) % 4));
            const loggedBright = st.loggedCount > 0 && i < Math.min(4, st.loggedCount);
            const isHot = activeQuad && st.quadFlash > 0.15 || loggedBright || st.glintPulse > 0.2;
            const bCol = isHot ? PAL.w.coreHex : (t < 0.100 ? 0x1b2840 : PAL.w.midHex);
            const bHdr = isHot ? (loggedBright ? 2.15 : 1.95) : (t < 0.100 ? 0.85 : 1.15);
            d.chartBars.setInstance(
              i,
              px,
              py,
              pz,
              0,
              cAng,
              0,
              0.14,
              loggedBright ? 0.24 : 0.16,
              0.14,
              bCol,
              bHdr,
            );
          } else if (i < 8) {
            // Indices 4..7: 4 horizontal sprint-velocity grid bars burning down across the 4s window
            if (!cageVisible) {
              d.chartBars.setInstance(i, cx, -5, cz, 0, 0, 0, 0, 0, 0);
              continue;
            }
            const faceIdx = i - 4;
            const fAng = orbitYaw + faceIdx * HALF_PI;
            const nx = Math.sin(fAng);
            const nz = Math.cos(fAng);
            // Each bar steps down as its 1s quadrant elapses
            const barFrac = clamp01((st.boxDur - t - (3 - faceIdx) * 0.55) / (st.boxDur * 0.65));
            const barW = Math.max(0.12, cageW * 0.82 * (0.25 + 0.75 * fracLeft));
            const barY = baseY + cageH * (0.20 + faceIdx * 0.20);
            const isTick = (faceIdx === (Math.floor(t) % 4)) && st.quadFlash > 0.15;
            d.chartBars.setInstance(
              i,
              cx + nx * halfW,
              barY,
              cz + nz * halfW,
              0,
              fAng,
              0,
              barW,
              0.045,
              0.045,
              isTick ? PAL.w.coreHex : PAL.w.midHex,
              isTick ? 2.35 : (0.95 + 0.35 * barFrac),
            );
          } else {
            // Indices 8..13 (desktop): 6 diagonal ideal-burndown staircase ticks on front & back faces
            if (!cageVisible) {
              d.chartBars.setInstance(i, cx, -5, cz, 0, 0, 0, 0, 0, 0);
              continue;
            }
            const seg = i - 8;
            const sideSign = seg < 3 ? 1 : -1;
            const stepIdx = seg % 3;
            const uStep = (stepIdx + 0.5) / 3.0;
            const lx = (uStep - 0.5) * cageW * 0.72;
            const ly = baseY + cageH * lerp(0.82, 0.18, uStep);
            const lz = sideSign * halfW;
            const wx = cx + lx * cosY + lz * sinY;
            const wz = cz - lx * sinY + lz * cosY;
            const elapsedHere = (1.0 - fracLeft) >= uStep;
            d.chartBars.setInstance(
              i,
              wx,
              ly,
              wz,
              0,
              orbitYaw,
              -0.68 * sideSign,
              0.24,
              0.042,
              0.042,
              elapsedHere ? PAL.w.coreHex : PAL.w.midHex,
              elapsedHere ? 1.85 : 1.10,
            );
          }
        }
      }
    },
    onDispose() {
      if (sid && _activeTimeboxes.get(sid) === state) {
        _activeTimeboxes.delete(sid);
      }
    },
  });

  state.handle = handle;
  if (sid) _activeTimeboxes.set(sid, state);
  return true;
}

// =============================================================================
// E — Story Points (`Architectural Drop`)
// Palette: #332008 / #FFD23F / #FFFFFF (2.8x) | 520 px leap, 65 px hit, 350 ms untarget, killReset
// =============================================================================

function spawnKillResetRing(k, sid) {
  if (!k || !k.spawnEffect) return;
  const isLite = !!k.lite;
  if (sid != null) {
    k.pulseRim(sid, PAL.e.midHex, 1.75, 0.34);
  }
  k.socketPos(sid, 'chest', _v0);
  const cx0 = _v0.x;
  const cy0 = _v0.y;
  const cz0 = _v0.z;
  k.bloomPulse(0.45, 0.16);
  k.lightWorld(cx0, cy0 + 0.3, cz0, PAL.e.midHex, 11, 0.26);

  k.spawnEffect({
    dur: 0.62,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.14,
    sustainEnd: 0.34,
    hdrPeak: 2.5,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.cx = cx0;
      d.cy = cy0;
      d.cz = cz0;

      // Secondary crisp golden stopwatch-reset ring snapping upward around Sprint's chest
      d.ring = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 3.4,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });

      d.band = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 4.5,
        hdrBoost: 2.4,
        additive: true,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: cx0, y: cy0, z: cz0 },
        spreadRadius: 0.35,
        count: isLite ? 5 : 10,
        delay: 0.01,
        life: 0.52,
        speedMin: 1.0,
        speedMax: 2.4,
        upMin: 1.8,
        upMax: 3.8,
        drag: 2.2,
        gravity: 2.5,
        scaleMin: 0.10,
        scaleMax: 0.18,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.4,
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
      const u = clamp01(t / 0.62);
      const rise = easeOutExpo(u);
      const fade = 1.0 - smoothstep(0.45, 1.0, u);

      if (d.ring) {
        d.ring
          .setVisible(fade > 0.01)
          .setPos(d.cx, d.cy - 0.35 + rise * 1.15, d.cz)
          .setRot(-HALF_PI, 0, t * 2.5)
          .setScale(lerp(0.85, 2.25, rise))
          .setOpacity(fade * 0.96)
          .setTime(t);
      }
      if (d.band) {
        d.band
          .setVisible(fade > 0.01)
          .setPos(d.cx, d.cy - 0.18 + rise * 0.95, d.cz)
          .setRot(0, t * 3.8, 0)
          .setScale(lerp(0.65, 1.38, rise), 0.72, lerp(0.65, 1.38, rise))
          .setOpacity(fade * 0.90)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.3, 2.5, beats.climax))
          .setTime(t);
      }
    },
  });
}

function spawnEHitStun(k, m) {
  if (!k || !k.spawnEffect || m.id == null) return;
  const isLite = !!k.lite;
  const vid = m.id;
  k.socketPos(vid, 'chest', _v0);
  const vx = _v0.x;
  const vy = _v0.y;
  const vz = _v0.z;
  k.pulseRim(vid, PAL.e.midHex, 1.45, 0.28);

  k.spawnEffect({
    dur: 0.72,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.58,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = vid;
      d.vx = vx;
      d.vy = vy;
      d.vz = vz;

      // 700ms stun crown ring over victim head
      d.stunCrown = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 2.8,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });

      d.chips = ctx.burstInstanced('shard', {
        origin: { x: vx, y: vy, z: vz },
        spreadRadius: 0.22,
        count: isLite ? 4 : 8,
        delay: 0.0,
        life: 0.45,
        speedMin: 1.8,
        speedMax: 3.8,
        upMin: 1.0,
        upMax: 2.6,
        drag: 2.6,
        gravity: 7.5,
        floorClamp: true,
        scaleMin: 0.10,
        scaleMax: 0.18,
        aspectX: 1.35,
        aspectY: 0.20,
        aspectZ: 0.95,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 1.9,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const ent = k.ent(d.vid);
      if (ent && ent.dead) {
        if (d.stunCrown) d.stunCrown.setVisible(false);
        return;
      }
      if (ent) {
        k.socketPos(d.vid, 'head', _v0);
        d.vx = _v0.x;
        d.vy = _v0.y + 0.34;
        d.vz = _v0.z;
      }
      if (d.stunCrown) {
        const fade = smoothstep(0.0, 0.05, t) * (1.0 - beats.aftermath);
        d.stunCrown
          .setVisible(fade > 0.01)
          .setPos(d.vx, d.vy, d.vz)
          .setRot(-HALF_PI, 0, t * 3.0)
          .setScale(0.95 + 0.15 * beats.climax)
          .setOpacity(0.92 * fade)
          .setTime(t);
      }
    },
  });
}

function runEStoryPoints(k, m, overrideX1, overrideY1) {
  if (!k || !k.spawnEffect) return false;
  const isLite = !!k.lite;
  const sid = m && m.sid;

  const pMe = k.me(m);
  const x0Sim = fin(m && m.x0) ? m.x0 : pMe.x;
  const y0Sim = fin(m && m.y0) ? m.y0 : pMe.y;
  const x1Sim = fin(overrideX1) ? overrideX1 : (fin(m && m.x1) ? m.x1 : (fin(m && m.x) ? m.x : x0Sim));
  const y1Sim = fin(overrideY1) ? overrideY1 : (fin(m && m.y1) ? m.y1 : (fin(m && m.y) ? m.y : y0Sim));

  const x0 = x0Sim * S;
  const z0 = y0Sim * S;
  const x1 = x1Sim * S;
  const z1 = y1Sim * S;
  const hitR = ((m && fin(m.r) ? m.r : 65)) * S;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.hypot(dx, dz);
  const leapYaw = dist > 1e-4 ? Math.atan2(dx, dz) : 0;

  // Notify active W timebox that E was cast inside the 4s window
  notifyTimeboxLogged(k, sid, 'e');

  // Beat 1: Crouch coil recoil + golden untargetable Fresnel ghost shimmer (350 ms)
  if (sid != null) {
    k.recoil(sid, 'e', 0.85);
    k.pulseRim(sid, PAL.e.midHex, 1.5, 0.35);
  }

  // Beat 2: Exact 65 px (0.65 unit) impact footprint via authoritative telegraph.js
  if (k.telegraph) {
    k.telegraph.tele({
      x: x1Sim,
      y: y1Sim,
      mode: 0,
      a: hitR,
      ext: hitR * 1.15,
      color: PAL.e.midHex,
      delay: 0.285,
    });
  }

  k.spawnEffect({
    dur: 1.35,
    buildupEnd: 0.055,
    telegraphEnd: 0.220,
    holdStart: 0.220,
    holdEnd: 0.285,
    climaxEnd: 0.350,
    sustainEnd: 0.700,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.hitR = hitR;
      d.leapYaw = leapYaw;
      d.arcPeakY = Math.min(2.85, Math.max(1.85, 1.55 + dist * 0.26));
      d.climaxFired = false;
      d.lastTrailT = -1;

      // Beat 1: Vertical takeoff launch bracket around feet at (x0, y0)
      d.takeoff = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });

      // Beat 2: Crisp 65 px impact footprint reticle at (x1, y1)
      d.landReticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -0.9,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });

      // Beat 2: Thin dashed parabolic wall-phase trajectory arc from (x0,y0) to (x1,y1)
      d.arcDashes = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: isLite ? 8 : 14,
        delay: 0.0,
        life: 0.36,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: 1.55,
      });

      // Beat 2-4: Golden untargetable ghost ribbon trail tracing the high leap arc (350ms window)
      d.ghostTrail = ctx.trail({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 4.2,
        hdrBoost: 1.9,
        additive: true,
      });
      if (d.ghostTrail) {
        _v0.set(x0, 0.55, z0);
        d.ghostTrail.reset(_v0);
      }

      // Beat 3-5: Sculpted oversized 3D Fibonacci Planning-Poker Card Monolith ("13")
      d.monolith = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.0,
        contactWidth: 0.62,
        hdrBoost: 1.9,
        additive: false,
      });

      // Crisp geometric embossed "13" numeral bars locked onto the monolith face (zero texture alloc)
      d.cardNumeral = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 8,
        delay: 0.0,
        life: 1.35,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.0,
      });

      // Beat 3: 2-frame 2.8x HDR slam dome flash
      d.slamDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Beat 3-5: Radial crack decal + DEPTH_FADE_GLSL glowing amber floor contact seam
      d.crater = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.mid,
        hot: PAL.e.core,
        swirlTwist: 0.65,
        spinSpeed: 0.35,
        radialSpeed: 1.1,
        flowStrength: 0.22,
        noiseScaleU: 6.0,
        noiseScaleV: 2.0,
        innerFade: 0.08,
        outerFade: 0.98,
        serration: 0.34,
        hdrBoost: 1.85,
        additive: false,
      });

      // Beat 5: 18 seeded (9 mobile) Fibonacci poker chips skittering and settling on the floor
      d.pokerChips = ctx.burstInstanced('shard', {
        origin: { x: x1, y: 0.24, z: z1 },
        spreadRadius: hitR * 0.55,
        count: isLite ? 9 : 18,
        delay: 0.295,
        life: 1.02,
        speedMin: 1.6,
        speedMax: 4.4,
        upMin: 1.4,
        upMax: 3.6,
        drag: 2.4,
        gravity: 9.2,
        floorClamp: true,
        scaleMin: 0.11,
        scaleMax: 0.21,
        aspectX: 1.35,
        aspectY: 0.22,
        aspectZ: 0.95,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 1.55,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Beat 1: Takeoff launch bracket at (x0, z0)
      if (d.takeoff) {
        const showT = t < 0.26;
        d.takeoff.setVisible(showT);
        if (showT) {
          const tu = clamp01(t / 0.26);
          d.takeoff
            .setPos(d.x0, 0.07, d.z0)
            .setRot(-HALF_PI, d.leapYaw, 0)
            .setScale(lerp(1.55, 0.72, easeOutExpo(tu)))
            .setOpacity((1.0 - smoothstep(0.35, 1.0, tu)) * 0.92)
            .setTime(t);
        }
      }

      // Beat 2: Exact 65 px impact footprint reticle at (x1, z1)
      if (d.landReticle) {
        const showR = t < 0.34;
        d.landReticle.setVisible(showR);
        if (showR) {
          const pinch = 1.0 - 0.14 * beats.holdDip;
          const rFade = t < 0.285
            ? smoothstep(0.0, 0.05, t)
            : (1.0 - smoothstep(0.285, 0.34, t));
          d.landReticle
            .setPos(d.x1, 0.075, d.z1)
            .setRot(-HALF_PI, 0, 0)
            .setScale(d.hitR * 2.0 * pinch, d.hitR * 2.0 * pinch, 1.0)
            .setOpacity(0.88 * rFade)
            .setTime(t);
        }
      }

      // Beat 2: Dashed parabolic wall-phase trajectory arc
      if (d.arcDashes) {
        const cnt = d.arcDashes.count;
        const arcVis = t < 0.34;
        const arcFade = arcVis ? (1.0 - smoothstep(0.22, 0.34, t)) : 0;
        const revealProg = easeOutCubic(remap(t, 0.0, 0.14));
        for (let i = 0; i < cnt; i += 1) {
          const frac = (i + 0.5) / cnt;
          if (!arcVis || frac > revealProg || arcFade <= 0.01) {
            d.arcDashes.setInstance(i, d.x0, -5, d.z0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const px = lerp(d.x0, d.x1, frac);
          const pz = lerp(d.z0, d.z1, frac);
          const py = 0.20 + Math.sin(frac * PI) * d.arcPeakY;
          const slopeY = Math.cos(frac * PI) * d.arcPeakY * PI;
          const pitch = -Math.atan2(slopeY, Math.max(0.5, Math.hypot(d.x1 - d.x0, d.z1 - d.z0)));
          const s = (0.14 + 0.05 * Math.sin(frac * PI)) * arcFade;
          d.arcDashes.setInstance(
            i,
            px,
            py,
            pz,
            pitch,
            d.leapYaw,
            0,
            s * 0.55,
            s * 0.45,
            s * 2.1,
            frac > 0.7 ? PAL.e.coreHex : PAL.e.midHex,
            1.45 * arcFade,
          );
        }
      }

      // Beat 2-4: Golden untargetable ghost ribbon trail tracing high leap arc (350ms window)
      if (d.ghostTrail) {
        const trailVis = t < 0.52;
        d.ghostTrail.setVisible(trailVis);
        if (trailVis) {
          const leapU = easeOutCubic(remap(t, 0.02, 0.285));
          const px = lerp(d.x0, d.x1, leapU);
          const pz = lerp(d.z0, d.z1, leapU);
          const py = 0.55 + Math.sin(leapU * PI) * d.arcPeakY;
          _v0.set(px, py, pz);
          if (d.lastTrailT < 0 || t < d.lastTrailT || t - d.lastTrailT > 0.12) {
            d.ghostTrail.reset(_v0);
          }
          d.ghostTrail.push(_v0, ctx.cameraPos, 0.42 * (1.0 - 0.35 * leapU));
          d.lastTrailT = t;
          const trFade = 1.0 - smoothstep(0.32, 0.52, t);
          d.ghostTrail
            .setOpacity(0.88 * trFade)
            .setDissolve(smoothstep(0.30, 0.52, t))
            .setHdr(lerp(1.4, 2.3, beats.climax))
            .setTime(t);
        }
      }

      // Beat 3 Climax one-shot impulse at impact t = 0.285s (end of 65ms airborne apex hang)
      if (!d.climaxFired && t >= 0.285) {
        d.climaxFired = true;
        k.bloomPulse(0.52, 0.18);
        k.lightWorld(d.x1, 1.05, d.z1, PAL.e.midHex, 16, 0.36);
        k.shake(0.14);
        triggerPost(
          k,
          d.x1,
          0.65,
          d.z1,
          0.32,
          PAL.e.mid,
          PAL.e.core,
          0.22,
          0.22,
          0.32,
          0.10,
          0.008,
          0.55,
          0.045,
          4,
          d.leapYaw,
        );
      }

      // Beat 3-5: Sculpted oversized 3D Fibonacci Planning-Poker Card Monolith ("13")
      // 0.18..0.220 rises into vertical lock; 0.220..0.285 hangs crisp 65ms at apex; 0.285..0.335 slams via easeInExpo->easeOutExpo
      const cardVisible = t >= 0.175 && t < 1.34;
      let cardY = 2.65;
      let cardScaleY = 1.18;
      let cardScaleX = 0.96;
      const cardScaleZ = 0.24;
      const cardYaw = d.leapYaw;

      if (t < 0.220) {
        const lockU = easeOutCubic(remap(t, 0.175, 0.220));
        cardY = lerp(2.10, 2.68, lockU);
        cardScaleY = lerp(0.42, 1.18, lockU);
        cardScaleX = lerp(0.55, 0.96, lockU);
      } else if (t < 0.285) {
        // 65ms airborne apex hang with subtle micro-compression tension
        cardY = 2.68 + 0.08 * beats.holdDip;
        cardScaleY = 1.18 * (1.0 + 0.08 * beats.holdDip);
        cardScaleX = 0.96 * (1.0 - 0.06 * beats.holdDip);
      } else if (t < 0.335) {
        // Slam straight down via easeInExpo -> easeOutExpo
        const dropU = easeInExpo(remap(t, 0.285, 0.325));
        cardY = lerp(2.68, -0.06, dropU);
        const squash = easeOutExpo(remap(t, 0.315, 0.335));
        cardScaleY = lerp(1.36, 1.06, squash);
        cardScaleX = lerp(0.88, 1.08, squash);
      } else {
        // Embedded standing upright at (x1, z1), then top-down dissolve in Beat 5
        const settleU = easeOutBack(remap(t, 0.335, 0.42));
        cardY = -0.06;
        cardScaleY = lerp(1.06, 1.15, settleU);
        cardScaleX = lerp(1.08, 0.98, settleU);
      }

      const dissolveE = beats.aftermath;

      if (d.monolith) {
        d.monolith.setVisible(cardVisible && dissolveE < 0.99);
        if (cardVisible && dissolveE < 0.99) {
          const cardOp = t < 0.220
            ? smoothstep(0.175, 0.215, t)
            : (1.0 - smoothstep(0.82, 1.0, dissolveE));
          d.monolith
            .setPos(d.x1, cardY, d.z1)
            .setRot(0, cardYaw, 0)
            .setScale(cardScaleX, cardScaleY, cardScaleZ)
            .setOpacity(cardOp)
            .setDissolve(dissolveE)
            .setHdr(lerp(1.35, PAL.e.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Embossed "13" Fibonacci strokes locked strictly onto the front face of the monolith
      if (d.cardNumeral) {
        const showNum = cardVisible && dissolveE < 0.88;
        const cosY = Math.cos(cardYaw);
        const sinY = Math.sin(cardYaw);
        const numCenterY = cardY + cardScaleY * 0.88;
        const faceOffZ = cardScaleZ * 0.56;
        const numFade = t < 0.220
          ? smoothstep(0.175, 0.220, t)
          : (1.0 - smoothstep(0.15, 0.85, dissolveE));

        for (let i = 0; i < CARD_13_STROKES.length; i += 1) {
          if (!showNum || numFade <= 0.02) {
            d.cardNumeral.setInstance(i, d.x1, -5, d.z1, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const st = CARD_13_STROKES[i];
          const lx = st[0] * cardScaleX * 0.85;
          const ly = st[1] * cardScaleY * 0.85;
          // Top-down erosion dissolves upper strokes first in Beat 5
          const topFrac = clamp01(0.5 - st[1] * 2.0);
          if (dissolveE > 0.05 && dissolveE > (1.0 - topFrac) * 0.9 + 0.15) {
            d.cardNumeral.setInstance(i, d.x1, -5, d.z1, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const wx = d.x1 + lx * cosY + faceOffZ * sinY;
          const wz = d.z1 - lx * sinY + faceOffZ * cosY;
          d.cardNumeral.setInstance(
            i,
            wx,
            numCenterY + ly,
            wz,
            0,
            cardYaw,
            st[4],
            st[2] * cardScaleX * numFade,
            st[3] * cardScaleY * numFade,
            0.055,
            beats.climax > 0.25 ? PAL.e.coreHex : PAL.e.midHex,
            lerp(1.55, PAL.e.hdr, beats.climax),
          );
        }
      }

      // Beat 3: 2-frame 2.8x HDR slam impact dome flash
      if (d.slamDome) {
        const du = remap(t, 0.285, 0.44);
        const showDome = t >= 0.285 && du < 1.0;
        d.slamDome.setVisible(showDome);
        if (showDome) {
          const r = d.hitR * lerp(0.55, 1.95, easeOutExpo(du));
          d.slamDome
            .setPos(d.x1, 0.04, d.z1)
            .setScale(r, r * 0.85, r)
            .setOpacity(0.92 * (1.0 - smoothstep(0.20, 1.0, du)))
            .setDissolve(smoothstep(0.25, 1.0, du))
            .setHdr(lerp(1.6, PAL.e.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Beat 3-5: Radial crack decal + glowing amber floor contact seam
      if (d.crater) {
        const showC = t >= 0.285 && dissolveE < 0.99;
        d.crater.setVisible(showC);
        if (showC) {
          const cu = easeOutExpo(remap(t, 0.285, 0.38));
          const r = Math.max(d.hitR, 0.85) * lerp(0.45, 1.38, cu);
          d.crater
            .setPos(d.x1, 0.055, d.z1)
            .setRot(0, d.leapYaw, 0)
            .setScale(r, 1.0, r)
            .setOpacity(0.90 * (1.0 - smoothstep(0.60, 1.0, dissolveE)))
            .setDissolve(dissolveE * 0.95)
            .setHdr(lerp(1.2, PAL.e.hdr, beats.climax))
            .setTime(t);
        }
      }
    },
  });

  return true;
}

// =============================================================================
// R — All Hands Sprint (`Linear Rail`)
// Palette: #3D2104 / #FF9800 / #FFFCE0 (2.9x) | r = 750 px, 5000 ms (+40% MS, +15% AD, +20% AS)
// =============================================================================

function spawnAllyRunnerWake(k, allyId, buffSec, delaySec, allowTwinTrail) {
  if (!k || !k.spawnEffect || allyId == null) return;

  // Replace existing runner wake on the same ally to avoid stacking
  const prev = _activeRunnerWakes.get(allyId);
  if (prev && prev.isAlive()) prev.stop();
  _activeRunnerWakes.delete(allyId);

  const isLite = !!k.lite;
  const totalDur = buffSec + 0.95;
  k.pulseRim(allyId, PAL.r.midHex, 1.35, 0.35);

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: Math.max(0.02, delaySec),
    telegraphEnd: Math.max(0.02, delaySec),
    holdStart: Math.max(0.0, delaySec - 0.02),
    holdEnd: Math.max(0.04, delaySec),
    climaxEnd: Math.max(0.16, delaySec + 0.14),
    sustainEnd: buffSec,
    hdrPeak: 2.35,
    onInit(ctx) {
      const d = ctx.data;
      d.allyId = allyId;
      d.delaySec = delaySec;
      d.buffSec = buffSec;
      d.lastT = -1;
      d.lastYaw = 0;
      d.hasPos = false;
      d.px = 0;
      d.pz = 0;
      d.sparksFired = false;

      if (k.ent(allyId)) {
        const basis = k.socketBasis(allyId, 'feet', _v0, _dir0);
        d.px = basis.pos.x;
        d.pz = basis.pos.z;
        d.lastYaw = Math.atan2(basis.dir.x, basis.dir.z);
        d.hasPos = true;
      }

      // Twin-line amber runner wake anchored to feet (2 rails desktop when budgeted, 1 wide rail mobile)
      d.trailL = ctx.trail({
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 5.2,
        hdrBoost: 1.75,
        additive: true,
      });
      d.trailR = (!isLite && allowTwinTrail)
        ? ctx.trail({
          outer: PAL.r.dark,
          mid: PAL.r.mid,
          hot: PAL.r.core,
          scrollSpeed: 5.2,
          hdrBoost: 1.75,
          additive: true,
        })
        : null;

      // Synchronized pulsing amber megaphone speed-chevron rail beneath ally
      d.chev = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 4.5,
        hdrBoost: 1.9,
        additive: true,
      });

      if (d.hasPos) {
        _v1.set(d.px, 0.08, d.pz);
        if (d.trailL) d.trailL.reset(_v1);
        if (d.trailR) d.trailR.reset(_v1);
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const ent = k.ent(d.allyId);
      if (!ent || ent.dead || ent.alive === false) {
        if (d.trailL) d.trailL.setVisible(false);
        if (d.trailR) d.trailR.setVisible(false);
        if (d.chev) d.chev.setVisible(false);
        return;
      }

      const basis = k.socketBasis(d.allyId, 'feet', _v0, _dir0);
      const nx = basis.pos.x;
      const nz = basis.pos.z;
      const moveDx = nx - d.px;
      const moveDz = nz - d.pz;
      const moved = Math.hypot(moveDx, moveDz);
      const jumped = moved > 3.5 || d.lastT < 0 || t < d.lastT || (t - d.lastT) > 0.15;

      if (moved > 0.01 && moved < 3.5) {
        d.lastYaw = Math.atan2(moveDx, moveDz);
      } else if (Math.hypot(basis.dir.x, basis.dir.z) > 1e-4) {
        d.lastYaw = Math.atan2(basis.dir.x, basis.dir.z);
      }
      d.px = nx;
      d.pz = nz;
      d.lastT = t;

      const active = t >= d.delaySec;
      const wakeFade = active ? (1.0 - beats.aftermath) : 0;
      const rightX = Math.cos(d.lastYaw);
      const rightZ = -Math.sin(d.lastYaw);
      const fwdX = Math.sin(d.lastYaw);
      const fwdZ = Math.cos(d.lastYaw);

      // Update twin-line amber runner wakes at feet
      if (d.trailL) {
        d.trailL.setVisible(wakeFade > 0.01);
        if (wakeFade > 0.01) {
          const lat = d.trailR ? -0.24 : 0.0;
          _v1.set(nx + rightX * lat - fwdX * 0.14, 0.08, nz + rightZ * lat - fwdZ * 0.14);
          if (jumped) d.trailL.reset(_v1);
          d.trailL.push(_v1, ctx.cameraPos, (d.trailR ? 0.14 : 0.28) * wakeFade);
          d.trailL
            .setOpacity(0.86 * wakeFade)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.35, 2.2, beats.climax))
            .setTime(t);
        }
      }

      if (d.trailR) {
        d.trailR.setVisible(wakeFade > 0.01);
        if (wakeFade > 0.01) {
          _v2.set(nx + rightX * 0.24 - fwdX * 0.14, 0.08, nz + rightZ * 0.24 - fwdZ * 0.14);
          if (jumped) d.trailR.reset(_v2);
          d.trailR.push(_v2, ctx.cameraPos, 0.14 * wakeFade);
          d.trailR
            .setOpacity(0.86 * wakeFade)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.35, 2.2, beats.climax))
            .setTime(t);
        }
      }

      // Pulsing amber megaphone speed-chevron rail beneath ally
      if (d.chev) {
        d.chev.setVisible(wakeFade > 0.01);
        if (wakeFade > 0.01) {
          const pulse = (t * 2.4) % 1.0;
          const rotY = HALF_PI - d.lastYaw - ARC_MID_THETA;
          const cScl = lerp(0.55, 0.92, pulse);
          d.chev
            .setPos(nx + fwdX * lerp(-0.15, 0.42, pulse), 0.12, nz + fwdZ * lerp(-0.15, 0.42, pulse))
            .setRot(0.06, rotY, 0)
            .setScale(cScl, 0.32, cScl * 0.55)
            .setOpacity(0.82 * wakeFade * Math.sin(pulse * PI))
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.3, 2.2, beats.climax))
            .setTime(t);
        }
      }

      // Beat 5: Cooling amber stopwatch spark taper at t = 5.0s
      if (!d.sparksFired && dt > 0 && t >= d.buffSec) {
        d.sparksFired = true;
        const sx = nx;
        const sz = nz;
        k.spawnEffect({
          dur: 0.72,
          holdStart: 0.0,
          holdEnd: 0.02,
          climaxEnd: 0.10,
          sustainEnd: 0.30,
          hdrPeak: 1.8,
          onInit(sCtx) {
            sCtx.data.sparks = sCtx.burstInstanced('glint', {
              origin: { x: sx, y: 0.22, z: sz },
              spreadRadius: 0.36,
              count: isLite ? 4 : 8,
              delay: 0.0,
              life: 0.68,
              speedMin: 0.4,
              speedMax: 1.4,
              upMin: 0.9,
              upMax: 2.2,
              drag: 2.2,
              gravity: -0.2,
              scaleMin: 0.08,
              scaleMax: 0.15,
              colorA: PAL.r.core,
              colorB: PAL.r.mid,
              hdr: 1.75,
            });
          },
        });
      }
    },
    onDispose() {
      if (_activeRunnerWakes.get(allyId) === handle) {
        _activeRunnerWakes.delete(allyId);
      }
    },
  });

  _activeRunnerWakes.set(allyId, handle);
}

function castRAllHands(k, m) {
  if (!k || !k.spawnEffect) return false;
  const isLite = !!k.lite;
  const sid = m && m.sid;
  const R = ((m && fin(m.r) ? m.r : 750)) * S;
  const buffSec = Math.max(1.0, ((m && fin(m.ms) ? m.ms : (m && fin(m.duration) ? m.duration : 5000))) / 1000);

  const pMe = k.me(m);
  const cx = (fin(m && m.x) ? m.x : pMe.x) * S;
  const cz = (fin(m && m.y) ? m.y : pMe.y) * S;

  // Beat 1: Golden scrum whistle/megaphone pose recoil + rim pulse
  if (sid != null) {
    k.recoil(sid, 'r', 0.90);
    k.pulseRim(sid, PAL.r.midHex, 1.7, 0.45);
  }

  // Beat 2: Authoritative r = 750 px ally-inclusion perimeter flash via telegraph.js
  if (k.telegraph) {
    k.telegraph.tele({
      x: cx / S,
      y: cz / S,
      mode: 0,
      a: R,
      ext: R * 1.04,
      color: PAL.r.midHex,
      delay: 0.170,
    });
  }

  const totalDur = buffSec + 0.95;
  const laneCount = isLite ? 4 : 8;
  const chevCount = isLite ? 2 : 4;

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.085,
    telegraphEnd: 0.170,
    holdStart: 0.085,
    holdEnd: 0.170,
    climaxEnd: 0.260,
    sustainEnd: buffSec,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.cx = cx;
      d.cz = cz;
      d.R = R;
      d.buffSec = buffSec;
      d.laneCount = laneCount;
      d.chevCount = chevCount;
      d.climaxFired = false;

      if (sid != null && k.ent(sid)) {
        const basis = k.socketBasis(sid, 'head', _v0, _dir0);
        d.hx = basis.pos.x;
        d.hy = basis.pos.y;
        d.hz = basis.pos.z;
        d.faceYaw = Math.atan2(basis.dir.x, basis.dir.z);
      } else {
        d.hx = cx;
        d.hy = 1.45;
        d.hz = cz;
        d.faceYaw = 0;
      }

      // Beat 1: Inward golden air-intake streamlines converging on head
      d.inhale = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: d.hx, y: d.hy, z: d.hz },
        count: isLite ? 8 : 16,
        delay: 0.0,
        life: 0.175,
        radius: 2.25,
        height: 1.05,
        speed: 4.8,
        scaleMin: 0.09,
        scaleMax: 0.17,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 1.85,
      });

      // Beat 1-4: Dark #3D2104 start-block chocks behind feet + dark lane gutter rails
      d.gutters = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: isLite ? 6 : 12,
        delay: 0.0,
        life: totalDur,
        colorA: PAL.r.dark,
        colorB: PAL.r.mid,
        hdr: 0.85,
      });

      // Beat 2: Crisp stadium-track chalk boundary at exact r = 750 px (7.50 units)
      d.chalkBoundary = ctx.mesh('sigil', 'plane', {
        style: 1,
        spinDir: 0.25,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });

      // Beat 3: 2-frame 2.9x HDR #FFFCE0 start-gun flash at head
      d.startGun = ctx.mesh('dome', 'energyDome', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 1.9,
        contactWidth: 0.45,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Beat 3-4: 8 collimated golden stadium-track start-lanes (4 on mobile) spanning exact 7.50 units
      for (let i = 0; i < laneCount; i += 1) {
        d[LANE_KEYS[i]] = ctx.mesh('beam', 'beam', {
          dark: PAL.r.dark,
          mid: PAL.r.mid,
          core: PAL.r.core,
          scrollSpeed: 4.2,
          contactWidth: 0.55,
          hdrBoost: 1.85,
          additive: true,
        });
      }

      // Beat 3-4: Synchronized pulsing amber megaphone speed-chevron shockwave rails
      for (let i = 0; i < chevCount; i += 1) {
        d[CHEV_KEYS[i]] = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.r.dark,
          mid: PAL.r.mid,
          hot: PAL.r.core,
          scrollSpeed: 5.0,
          hdrBoost: 2.1,
          additive: true,
        });
      }

      // Beat 5: 20 seeded (10 mobile) drifting amber stopwatch sparks during cooling aftermath
      d.coolSparks = ctx.burstInstanced('glint', {
        origin: { x: cx, y: 0.16, z: cz },
        spreadRadius: R * 0.72,
        count: isLite ? 10 : 20,
        delay: buffSec,
        life: 0.92,
        speedMin: 0.4,
        speedMax: 1.6,
        upMin: 0.85,
        upMax: 2.4,
        drag: 1.9,
        gravity: -0.25,
        floorClamp: false,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 1.75,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const rad = d.R;

      if (d.sid != null && k.ent(d.sid)) {
        const basis = k.socketBasis(d.sid, 'head', _v0, _dir0);
        d.hx = basis.pos.x;
        d.hy = basis.pos.y;
        d.hz = basis.pos.z;
        d.faceYaw = Math.atan2(basis.dir.x, basis.dir.z);
        if (d.inhale && t < 0.18) {
          d.inhale.setOrigin(d.hx, d.hy, d.hz);
        }
      }

      // Beat 3 climax one-shot impulse at t = 0.170s (post-85ms whistle-inhale stillness pinch)
      if (!d.climaxFired && t >= 0.170) {
        d.climaxFired = true;
        k.bloomPulse(0.55, 0.24);
        k.lightWorld(d.hx, d.hy + 0.35, d.hz, PAL.r.midHex, 18, 0.46);
        k.shake(0.12);
        triggerPost(
          k,
          d.hx,
          d.hy,
          d.hz,
          0.45,
          PAL.r.mid,
          PAL.r.core,
          0.24,
          0.45,
          0.28,
          0.12,
          0.006,
          0,
          0,
          4,
          0,
        );
      }

      // Beat 2-5: Stadium-track chalk boundary at exact r = 750 px (pinches 15% inward during 85ms hold)
      if (d.chalkBoundary) {
        const pinch = t < 0.170 ? (1.0 - 0.15 * beats.holdDip) : 1.0;
        const cFade = t < 0.170
          ? smoothstep(0.0, 0.045, t) * 0.72
          : (0.42 + 0.50 * beats.climax) * (1.0 - beats.aftermath);
        d.chalkBoundary
          .setVisible(cFade > 0.01)
          .setPos(d.cx, 0.055, d.cz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(rad * 2.0 * pinch, rad * 2.0 * pinch, 1.0)
          .setOpacity(cFade)
          .setTime(t);
      }

      // Beat 3: 2-frame 2.9x HDR #FFFCE0 start-gun flash at head
      if (d.startGun) {
        const gu = remap(t, 0.170, 0.310);
        const showGun = t >= 0.170 && gu < 1.0;
        d.startGun.setVisible(showGun);
        if (showGun) {
          const rGun = lerp(0.28, 1.65, easeOutExpo(gu));
          d.startGun
            .setPos(d.hx, d.hy, d.hz)
            .setScale(rGun, rGun * 0.85, rGun)
            .setOpacity(0.95 * (1.0 - smoothstep(0.22, 1.0, gu)))
            .setDissolve(smoothstep(0.30, 1.0, gu))
            .setHdr(lerp(1.6, PAL.r.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Beat 3-5: 8 collimated golden stadium-track start-lanes spanning exact 7.50 units
      const launched = t >= 0.170;
      const launchU = easeOutExpo(remap(t, 0.170, 0.380));
      const retractProg = launched ? (1.0 - beats.aftermath) : 0;
      const laneFade = launched ? (1.0 - smoothstep(0.70, 1.0, beats.aftermath)) : 0;
      const lanePulse = 0.88 + 0.12 * Math.sin(t * 7.5);

      for (let i = 0; i < d.laneCount; i += 1) {
        const lane = d[LANE_KEYS[i]];
        if (!lane) continue;
        lane.setVisible(launched && laneFade > 0.01);
        if (launched && laneFade > 0.01) {
          const ang = (i / d.laneCount) * TAU + d.faceYaw * 0.25;
          const lenCur = rad * launchU;
          const wCur = (1.65 + 0.65 * beats.climax) * lanePulse;
          lane
            .setPos(d.cx, 0.08, d.cz)
            .setRot(0, ang, 0)
            .setScale(wCur, 0.22, lenCur)
            .setProgress(clamp01(launchU * retractProg))
            .setOpacity(0.84 * laneFade)
            .setDissolve(beats.aftermath * 0.96)
            .setHdr(lerp(1.25, PAL.r.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Beat 1 start-block chocks (indices 0..3) + Beat 4 dark #3D2104 stadium lane gutters (indices 4..11)
      if (d.gutters) {
        const cnt = d.gutters.count;
        const backX = -Math.sin(d.faceYaw);
        const backZ = -Math.cos(d.faceYaw);
        const sideX = Math.cos(d.faceYaw);
        const sideZ = -Math.sin(d.faceYaw);
        for (let i = 0; i < cnt; i += 1) {
          if (i < 4) {
            // Start-block chocks behind Sprint's feet during Beat 1-3
            const chockFade = t < 0.170
              ? smoothstep(0.0, 0.04, t)
              : (1.0 - smoothstep(0.170, 0.55, t));
            if (chockFade <= 0.02) {
              d.gutters.setInstance(i, d.cx, -5, d.cz, 0, 0, 0, 0, 0, 0);
              continue;
            }
            const side = (i & 1) === 0 ? -1 : 1;
            const row = i < 2 ? 0.55 : 0.92;
            const px = d.cx + backX * row + sideX * side * 0.34;
            const pz = d.cz + backZ * row + sideZ * side * 0.34;
            d.gutters.setInstance(
              i,
              px,
              0.10 * chockFade,
              pz,
              0.38,
              d.faceYaw,
              0,
              0.24 * chockFade,
              0.18 * chockFade,
              0.34 * chockFade,
              PAL.r.dark,
              0.75,
            );
          } else {
            // Dark #3D2104 lane gutter borders flanking the stadium rails
            if (!launched || laneFade <= 0.02) {
              d.gutters.setInstance(i, d.cx, -5, d.cz, 0, 0, 0, 0, 0, 0);
              continue;
            }
            const gIdx = i - 4;
            const gAng = (gIdx / Math.max(1, cnt - 4)) * TAU + d.faceYaw * 0.25 + PI / d.laneCount;
            const gLen = rad * launchU * retractProg;
            const gx = d.cx + Math.sin(gAng) * gLen * 0.5;
            const gz = d.cz + Math.cos(gAng) * gLen * 0.5;
            d.gutters.setInstance(
              i,
              gx,
              0.04,
              gz,
              0,
              gAng,
              0,
              0.14,
              0.03,
              gLen,
              0x3d2104,
              0.72 * laneFade,
            );
          }
        }
      }

      // Beat 3-4: Sweeping megaphone speed-chevron shockwaves pulsing outward down the lanes
      for (let i = 0; i < d.chevCount; i += 1) {
        const chev = d[CHEV_KEYS[i]];
        if (!chev) continue;
        chev.setVisible(launched && laneFade > 0.01);
        if (launched && laneFade > 0.01) {
          const cycle = ((t - 0.170) * 1.15 + i / d.chevCount) % 1.0;
          const rCur = rad * lerp(0.14, 0.96, easeOutQuad(cycle));
          const cEnv = Math.sin(cycle * PI) * laneFade;
          chev
            .setPos(d.cx, 0.14 + 0.10 * Math.sin(cycle * PI), d.cz)
            .setRot(0.05, t * 0.4 + i * HALF_PI, 0)
            .setScale(rCur, 0.42, rCur)
            .setOpacity(0.76 * cEnv)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.3, PAL.r.hdr, beats.climax))
            .setTime(t);
        }
      }
    },
  });

  // Spawn 5000ms twin-line amber runner wakes & chevron boosts on Sprint and every ally inside 750 px
  const rawAllies = Array.isArray(m && m.allies)
    ? m.allies
    : (Array.isArray(m && m.ids) ? m.ids : null);
  const allowTwin = !isLite && (!rawAllies || rawAllies.length <= 4);

  if (sid != null) {
    spawnAllyRunnerWake(k, sid, buffSec, 0.170, allowTwin);
  }

  if (rawAllies) {
    const rSim = R / S;
    const oxSim = cx / S;
    const oySim = cz / S;
    for (let i = 0; i < rawAllies.length; i += 1) {
      const aid = rawAllies[i];
      if (aid == null || aid === sid) continue;
      const ap = typeof k.pos === 'function' ? k.pos(aid) : null;
      const distSim = ap && fin(ap.x, ap.y) ? Math.hypot(ap.x - oxSim, ap.y - oySim) : 0;
      if (ap && fin(ap.x, ap.y) && distSim > rSim + 1.0) continue; // Strictly exclude allies outside 750 px
      const travelDelay = 0.170 + clamp01(distSim / Math.max(1, rSim)) * 0.18;
      spawnAllyRunnerWake(k, aid, buffSec, travelDelay, allowTwin);
    }
  }

  return true;
}

// =============================================================================
// Exported Champion Skill Contract (`sprint`)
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
    topology: 'Fault-Line Rupture',
    cast(k, m) {
      if (m && m.k === 'hit') {
        spawnQHitSlow(k, m);
        return true;
      }
      // For delayed casts, kick off Beat 1 recoil/rim now and let router.js run telegraph.js + land()
      if (m && fin(m.delay) && m.delay > 40 && m.sid != null) {
        k.recoil(m.sid, 'q', 0.70);
        k.pulseRim(m.sid, PAL.q.midHex, 1.2, 0.25);
      }
      return false;
    },
    land(k, m, x, y) {
      landQStandup(k, m, x, y);
    },
  },
  w: {
    upgraded: true,
    topology: 'Orthogonal Cage',
    cast(k, m) {
      return castWTimebox(k, m);
    },
  },
  e: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast(k, m) {
      if (m && m.k === 'buff') {
        spawnKillResetRing(k, m.sid);
        return true;
      }
      if (m && m.k === 'hit') {
        spawnEHitStun(k, m);
        return true;
      }
      return runEStoryPoints(k, m);
    },
    land(k, m, x, y) {
      runEStoryPoints(k, m, x, y);
    },
  },
  r: {
    upgraded: true,
    topology: 'Linear Rail',
    cast(k, m) {
      return castRAllHands(k, m);
    },
  },
};

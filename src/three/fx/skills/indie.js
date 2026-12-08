/**
 * Champion AAA 3D VFX Module: Indie (`indie`) — the Game Developer.
 *
 * Implements all locked 3D silhouettes, programmer-office indie game-dev motifs
 * (low-poly sprite bullets with 3 pixel-frame ghosts, Crunch Counter build-pips
 * and -1s Q cooldown refund sparks, curved violet Tumble smear shell with mint
 * primed-barrel shader gleam, flying beveled 3D "FATAL ERROR" Crash Report
 * dialog window with OK-button glitch shatter, hovering 3D floppy-disk Save
 * Point pedestal with 60ms load-bar rewind flash, and spinning golden CD-ROM
 * Gold Master halo with 64 orbiting framerate sparks), 3-value HDR selective
 * bloom palettes (hot cores > 1.05), 5-beat choreography with crisp pre-impact
 * holds, depth-softened shaders, and bone/socket anchors.
 *
 * Plain JavaScript ES module (Three.js r160), strictly deterministic seeded PRNG,
 * zero per-frame heap allocations, and 100% scrubbable evaluateAt(t) timelines.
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
const TAU = PI * 2;
const HALF_PI = PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#22143B',
    mid: '#9B6BFF',
    core: '#D6FFF0',
    mint: '#7CF7C8',
    hexDark: 0x22143b,
    hexMid: 0x9b6bff,
    hexMint: 0x7cf7c8,
    hexCore: 0xd6fff0,
    hdr: 2.1,
  },
  q: {
    dark: '#241440',
    mid: '#9B6BFF',
    core: '#FFFFFF',
    mint: '#7CF7C8',
    hexDark: 0x241440,
    hexMid: 0x9b6bff,
    hexMint: 0x7cf7c8,
    hexCore: 0xffffff,
    hdr: 2.5,
  },
  w: {
    dark: '#3B0E14',
    mid: '#FF535A',
    core: '#FFFFFF',
    hexDark: 0x3b0e14,
    hexMid: 0xff535a,
    hexCore: 0xffffff,
    hdr: 2.6,
  },
  e: {
    dark: '#0E3328',
    mid: '#7CF7C8',
    core: '#FFFFFF',
    hexDark: 0x0e3328,
    hexMid: 0x7cf7c8,
    hexCore: 0xffffff,
    hdr: 2.7,
  },
  r: {
    dark: '#382606',
    mid: '#FFD23F',
    core: '#FFFCE0',
    violet: '#9B6BFF',
    hexDark: 0x382606,
    hexMid: 0xffd23f,
    hexCore: 0xfffce0,
    hexViolet: 0x9b6bff,
    hdr: 3.0,
  },
};

// Module-level pre-allocated scratch vectors & option objects (zero per-frame alloc)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _trailPt = new THREE.Vector3();

const _impOpts = {
  worldPos: _vPost,
  dur: 0.28,
  washA: '#9b6bff',
  washB: '#ffffff',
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

function clearImpactOpts() {
  _impOpts.dur = 0.28;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.24;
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

// Active per-entity state registries (timeline-synced via VfxPool handle.isAlive())
const activeQEmpower = new Map();   // sid -> { handle }
const activeGoldMaster = new Map(); // sid -> { handle }
const activeBeacons = new Map();    // sid -> { handle, oid, wx, wz, rW }
const crunchStacks = new Map();     // targetId -> { count, casterId, handle }
const empoweredShots = new WeakMap(); // attack msg `a` -> boolean

// ---------------------------------------------------------------------------
// Shared Pure Helpers (Zero Allocation, Deterministic)
// ---------------------------------------------------------------------------
function hasGoldMaster(k, sid) {
  if (sid == null) return false;
  const rec = activeGoldMaster.get(sid);
  if (rec && rec.handle && rec.handle.isAlive()) return true;
  if (rec) activeGoldMaster.delete(sid);
  const tags = k.kitTags ? k.kitTags(sid) : null;
  if (tags && (tags.goldMaster || tags.crunchEvery === '2')) return true;
  const e = k.ent ? k.ent(sid) : null;
  if (e && e.buffs && String(e.buffs).includes('goldMaster')) return true;
  return false;
}

function consumeQEmpower(k, sid) {
  if (sid == null) return false;
  let empowered = false;
  const rec = activeQEmpower.get(sid);
  if (rec) {
    if (rec.handle && rec.handle.isAlive()) {
      empowered = true;
      rec.handle.stop();
    }
    activeQEmpower.delete(sid);
  }
  if (!empowered && k.kitTags) {
    const tags = k.kitTags(sid);
    if (tags && (tags.tumble || tags.empower || tags.qEmpower)) empowered = true;
  }
  return empowered;
}

function resolveAimDir(k, m, outDir) {
  if (m && fin(m.dx, m.dy)) {
    const l = Math.hypot(m.dx, m.dy);
    if (l > 1e-4) {
      outDir.set(m.dx / l, 0, m.dy / l);
      return outDir;
    }
  }
  if (m && fin(m.x0, m.y0, m.x1, m.y1)) {
    const dx = m.x1 - m.x0;
    const dy = m.y1 - m.y0;
    const l = Math.hypot(dx, dy);
    if (l > 1e-4) {
      outDir.set(dx / l, 0, dy / l);
      return outDir;
    }
  }
  if (m && fin(m.a)) {
    outDir.set(Math.cos(m.a), 0, Math.sin(m.a));
    return outDir;
  }
  if (m && m.sid != null) {
    const b = k.socketBasis(m.sid, 'weapon_tip', _v1, outDir);
    const l = Math.hypot(b.dir.x, b.dir.z);
    if (l > 1e-4) {
      outDir.set(b.dir.x / l, 0, b.dir.z / l);
      return outDir;
    }
  }
  outDir.set(1, 0, 0);
  return outDir;
}

/**
 * Analytically populates a dynamic ribbon trail along [headU - spanU, headU]
 * so trails are 100% deterministic and scrubbable under evaluateAt(t).
 */
function populateSegmentTrail(trail, ox, oy, oz, ex, ey, ez, headU, spanU, steps, width, camPos) {
  if (!trail) return;
  const u1 = clamp01(headU);
  const u0 = clamp01(headU - spanU);
  if (u1 <= u0 + 1e-4 || width <= 1e-4) {
    trail.setVisible(false);
    return;
  }
  _trailPt.set(lerp(ox, ex, u0), lerp(oy, ey, u0), lerp(oz, ez, u0));
  trail.reset(_trailPt);
  const count = steps > 1 ? steps : 5;
  for (let i = 1; i <= count; i += 1) {
    const f = i / count;
    const u = lerp(u0, u1, f);
    _trailPt.set(lerp(ox, ex, u), lerp(oy, ey, u), lerp(oz, ez, u));
    trail.push(_trailPt, camPos, width);
  }
  trail.setVisible(true);
}

// ---------------------------------------------------------------------------
// Passive Kit: Crunch Counter Pips (1/3, 2/3, or 1/2 under R) & Detonation
// ---------------------------------------------------------------------------
function spawnCrunchPipRing(k, targetId, wx, wy, wz, stacks, needed, goldMode) {
  const prev = crunchStacks.get(targetId);
  if (prev && prev.handle && prev.handle.isAlive()) {
    prev.handle.stop();
  }

  const handle = k.spawnEffect({
    dur: 3.0,
    buildupEnd: 0.03,
    telegraphEnd: 0.03,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.12,
    sustainEnd: 2.7,
    hdrPeak: goldMode ? 2.6 : 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.tid = targetId;
      d.wx = wx;
      d.wy = wy;
      d.wz = wz;
      d.stacks = stacks;
      d.needed = needed;
      d.gold = goldMode;

      // Compact build-pip ring floating cleanly at target chest
      d.ring = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: goldMode ? 2.4 : 1.5,
        primary: goldMode ? PAL.r.mid : PAL.aa.mid,
        secondary: PAL.aa.mint,
        core: goldMode ? PAL.r.core : PAL.aa.core,
      });

      // Individual pip cubes (1..2 pips) orbiting cleanly around target chest
      d.pips = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: Math.max(1, Math.min(2, stacks)),
        life: 3.0,
        colorA: goldMode ? PAL.r.core : PAL.aa.core,
        colorB: goldMode ? PAL.r.mid : PAL.aa.mint,
        hdr: goldMode ? 2.4 : 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.tid != null) {
        const ent = k.ent(d.tid);
        if (ent && ent.dead) {
          if (d.ring) d.ring.setVisible(false);
          if (d.pips) {
            for (let i = 0; i < d.pips.count; i += 1) d.pips.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          }
          return;
        }
        if (ent) {
          k.socketPos(d.tid, 'chest', _v0);
          d.wx = _v0.x;
          d.wy = _v0.y;
          d.wz = _v0.z;
        }
      }

      const fade = 1.0 - beats.aftermath;
      const pop = 1.0 + 0.25 * beats.climax;
      const baseR = (d.stacks >= 2 ? 0.56 : 0.46) * pop;

      if (d.ring) {
        d.ring
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy, d.wz)
          .setRot(-HALF_PI, 0, t * (d.gold ? 2.6 : 1.6))
          .setScale(baseR, baseR, 1)
          .setOpacity(fade * (0.62 + 0.32 * beats.climax))
          .setTime(t * 1.8);
      }

      if (d.pips) {
        const count = d.pips.count;
        const orbR = 0.48;
        const colHex = d.gold ? PAL.r.hexMid : PAL.aa.hexMint;
        const hdrVal = (d.gold ? 2.4 : 2.1) * fade;
        const scl = (0.095 + 0.025 * beats.climax) * fade;
        for (let i = 0; i < count; i += 1) {
          const ang = t * (d.gold ? 3.8 : 2.5) + (i * TAU) / Math.max(1, d.needed);
          const px = d.wx + Math.cos(ang) * orbR;
          const py = d.wy + 0.14 + Math.sin(t * 4.5 + i * 2.1) * 0.04;
          const pz = d.wz + Math.sin(ang) * orbR;
          d.pips.setInstance(i, px, py, pz, t * 2.2, ang, t * 1.8, scl, scl, scl, colHex, hdrVal);
        }
      }
    },
    onDispose() {
      const cur = crunchStacks.get(targetId);
      if (cur && cur.handle === handle) crunchStacks.delete(targetId);
    },
  });

  crunchStacks.set(targetId, { count: stacks, casterId: null, handle });
}

function spawnCrunchDetonation(k, casterId, hx, hy, hz, goldMode) {
  const hdrPeak = goldMode ? 2.9 : 2.6;
  const colMid = goldMode ? PAL.r.mid : PAL.aa.mid;
  const colCore = goldMode ? PAL.r.core : '#FFFFFF';
  const hexMid = goldMode ? PAL.r.hexMid : PAL.aa.hexMid;

  // Resolve Indie weapon_tip for the -1s Q cooldown refund arc spark
  let rx = hx;
  let ry = hy;
  let rz = hz;
  let hasReturn = false;
  if (casterId != null && k.ent(casterId)) {
    k.socketPos(casterId, 'weapon_tip', _v1);
    rx = _v1.x;
    ry = _v1.y;
    rz = _v1.z;
    hasReturn = Math.hypot(rx - hx, rz - hz) > 0.2;
  }

  k.spawnEffect({
    dur: 0.48,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.025,
    climaxEnd: 0.12,
    sustainEnd: 0.24,
    hdrPeak,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.cid = casterId;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.rx = rx;
      d.ry = ry;
      d.rz = rz;
      d.hasReturn = hasReturn;

      // Sharp violet-white (or gold-violet under R) BUILD CRUNCH burst shell
      d.burstDome = ctx.mesh('dome', 'domeHalf', {
        base: goldMode ? PAL.r.dark : PAL.aa.dark,
        rim: colMid,
        hot: colCore,
        fresnelPower: 1.9,
        contactWidth: 0.45,
        hdrBoost: hdrPeak,
        additive: true,
      });

      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -2.8,
        primary: colMid,
        secondary: PAL.aa.mint,
        core: colCore,
      });

      // Crisp pixel-crit shards
      d.shards = ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        count: k.lite ? 4 : 7,
        delay: 0.02,
        life: 0.34,
        speedMin: 2.4,
        speedMax: 5.4,
        upMin: 0.8,
        upMax: 2.6,
        gravity: 5.5,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: colCore,
        colorB: colMid,
        hdr: hdrPeak,
      });

      // -1s Q cooldown refund mint spark arcing cleanly back to Indie weapon_tip
      d.qRefund = hasReturn
        ? ctx.swarmInstanced('glint', {
          mode: 'arc',
          origin: { x: hx, y: hy, z: hz },
          target: { x: rx, y: ry, z: rz },
          count: k.lite ? 3 : 5,
          delay: 0.03,
          life: 0.32,
          height: 0.85,
          spread: 0.28,
          scaleMin: 0.16,
          scaleMax: 0.26,
          colorA: '#FFFFFF',
          colorB: PAL.aa.mint,
          hdr: 2.4,
        })
        : null;
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (!d.climaxFired && t >= 0.025) {
        d.climaxFired = true;
        k.lightWorld(d.hx, d.hy + 0.2, d.hz, hexMid, goldMode ? 10.5 : 8.5, 0.20);
        k.bloomPulse(goldMode ? 0.46 : 0.40, 0.12);
      }

      if (d.qRefund && d.cid != null && k.ent(d.cid)) {
        k.socketPos(d.cid, 'weapon_tip', _v1);
        d.qRefund.setTarget(_v1.x, _v1.y, _v1.z);
      }

      const u = remap(t, 0.025, 0.30);
      const fade = 1.0 - beats.aftermath;

      if (d.burstDome) {
        const s = lerp(0.28, goldMode ? 1.25 : 1.02, easeOutExpo(u));
        d.burstDome
          .setVisible(t >= 0.02 && fade > 0.01)
          .setPos(d.hx, Math.max(0.05, d.hy - 0.35), d.hz)
          .setRot(0, t * 4.0, 0)
          .setScale(s, s * 0.85, s)
          .setOpacity(fade * (1.0 - u * 0.72))
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t * 2.2);
      }

      if (d.sigil) {
        const rs = lerp(0.45, goldMode ? 1.65 : 1.35, easeOutCubic(u));
        d.sigil
          .setVisible(t >= 0.02 && fade > 0.01)
          .setPos(d.hx, d.hy, d.hz)
          .setRot(-HALF_PI, 0, -t * 3.8)
          .setScale(rs, rs, 1)
          .setOpacity(fade * (1.0 - u * 0.8))
          .setTime(t * 2.8);
      }
    },
  });
}

function advanceCrunchCounter(k, casterId, targetId, hx, hy, hz) {
  if (targetId == null) return;
  const targetEnt = k.ent ? k.ent(targetId) : null;
  if (targetEnt && targetEnt.dead) return;

  const goldMode = hasGoldMaster(k, casterId);
  const needed = goldMode ? 2 : 3;
  const prev = crunchStacks.get(targetId);
  const prevAlive = !!(prev && prev.handle && prev.handle.isAlive());
  const nextCount = (prevAlive ? prev.count : 0) + 1;

  if (nextCount >= needed) {
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    crunchStacks.delete(targetId);
    spawnCrunchDetonation(k, casterId, hx, hy, hz, goldMode);
  } else {
    spawnCrunchPipRing(k, targetId, hx, hy, hz, nextCount, needed, goldMode);
  }
}

// ---------------------------------------------------------------------------
// 1. Basic Attack (AA) — Low-Poly Sprite Bullet + 3 Pixel-Frame Ghosts
//    Topology: Flocking Swarm
// ---------------------------------------------------------------------------
function fireAutoAttack(k, a, fromPos, toPos) {
  const sx = fromPos.x;
  const sy = fromPos.y;
  const sz = fromPos.z;
  const tx = toPos.x;
  const ty = toPos.y;
  const tz = toPos.z;

  const casterId = a ? a.f : null;
  const targetId = a ? a.t : null;
  const empowered = consumeQEmpower(k, casterId);
  if (a && empowered) empoweredShots.set(a, true);

  const dist = Math.hypot(tx - sx, tz - sz);
  const holdSec = 0.025; // 25ms trigger snap hold
  const flightSec = Math.min(0.45, Math.max(0.055, dist / 17.5)); // 1750 px/s = 17.5 u/s
  const tailSec = 0.12;
  const dur = holdSec + flightSec + tailSec;

  if (casterId != null) {
    k.recoil(casterId, 'atk', empowered ? 0.45 : 0.30);
    k.pulseRim(casterId, empowered ? PAL.q.hexMint : PAL.aa.hexMid, empowered ? 1.15 : 0.8, 0.15);
  }

  const hdrPeak = empowered ? PAL.q.hdr : PAL.aa.hdr;
  const baseScale = empowered ? 1.25 : 1.0;

  k.spawnEffect({
    dur,
    buildupEnd: holdSec,
    telegraphEnd: holdSec,
    holdStart: 0.0,
    holdEnd: holdSec,
    climaxEnd: holdSec + 0.04,
    sustainEnd: holdSec + flightSec,
    hdrPeak,
    onInit(ctx) {
      const d = ctx.data;
      d.sx = sx;
      d.sy = sy;
      d.sz = sz;
      d.tx = tx;
      d.ty = ty;
      d.tz = tz;
      d.tid = targetId;
      d.cid = casterId;
      d.holdSec = holdSec;
      d.flightSec = flightSec;
      d.empowered = empowered;
      d.baseScale = baseScale;

      // Beat 1: crisp #D6FFF0 pixel glint at weapon_tip during 25ms trigger snap
      d.muzzleGlint = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.2,
        primary: empowered ? PAL.q.mint : PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: empowered ? PAL.q.core : PAL.aa.core,
      });

      // Main tumbling low-poly game-engine diamond sprite bullet
      d.sprite = ctx.mesh('solid', 'shard', {
        dark: empowered ? PAL.e.dark : PAL.aa.dark,
        mid: empowered ? PAL.q.mint : PAL.aa.mid,
        core: empowered ? PAL.q.core : PAL.aa.core,
        fresnelPower: 1.8,
        hdrBoost: hdrPeak,
        additive: false,
      });

      // 3 stepped-opacity pixel-frame ghosts (100% -> 65% -> 30%) trailing the sprite
      d.ghosts = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 3,
        life: dur,
        colorA: empowered ? PAL.q.core : PAL.aa.core,
        colorB: empowered ? PAL.q.mint : PAL.aa.mid,
        hdr: hdrPeak,
      });

      // Deterministic violet-mint ribbon filament behind the sprite
      d.trail = ctx.trail({
        outer: PAL.aa.dark,
        mid: empowered ? PAL.q.mint : PAL.aa.mid,
        hot: empowered ? PAL.q.core : PAL.aa.core,
        scrollSpeed: 5.5,
        hdrBoost: empowered ? 1.85 : 1.55,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Track live target chest if still alive; on miss/death complete full flight cleanly
      if (d.tid != null) {
        const te = k.ent(d.tid);
        if (te && !te.dead) {
          k.socketPos(d.tid, 'chest', _v0);
          d.tx = _v0.x;
          d.ty = _v0.y;
          d.tz = _v0.z;
        }
      }

      // Beat 1: 25ms trigger snap pixel glint at weapon_tip
      if (d.muzzleGlint) {
        const mU = remap(t, 0, d.holdSec + 0.05);
        const mVis = mU < 0.99;
        if (mVis) {
          if (d.cid != null && k.ent(d.cid)) {
            k.socketPos(d.cid, 'weapon_tip', _v1);
          } else {
            _v1.set(d.sx, d.sy, d.sz);
          }
          const mScl = lerp(0.14, 0.52 * d.baseScale, easeOutExpo(clamp01(mU * 2.2))) * (1.0 - smoothstep(0.45, 1.0, mU));
          d.muzzleGlint
            .setVisible(true)
            .setPos(_v1.x, _v1.y, _v1.z)
            .setRot(0, t * 5.0, t * 4.0)
            .setScale(mScl, mScl, 1)
            .setOpacity(1.0 - smoothstep(0.4, 1.0, mU))
            .setTime(t * 3.0);
        } else {
          d.muzzleGlint.setVisible(false);
        }
      }

      const inFlight = t >= d.holdSec;
      const u = clamp01((t - d.holdSec) / Math.max(0.01, d.flightSec));
      const postFade = 1.0 - smoothstep(d.holdSec + d.flightSec, dur, t);
      const px = lerp(d.sx, d.tx, u);
      const py = lerp(d.sy, d.ty, u) + Math.sin(u * PI) * 0.14;
      const pz = lerp(d.sz, d.tz, u);
      const yaw = Math.atan2(d.tx - d.sx, d.tz - d.sz);
      const step24 = Math.floor(t * 24) / 24;

      if (d.sprite) {
        const showSprite = inFlight && u < 0.995;
        if (showSprite) {
          const s = 0.34 * d.baseScale * (0.7 + 0.3 * easeOutExpo(clamp01(u * 5.0)));
          d.sprite
            .setVisible(true)
            .setPos(px, py, pz)
            .setRot(step24 * 12.0, yaw + step24 * 9.0, step24 * 8.0)
            .setScale(s * 1.1, s * 1.35, s * 1.1)
            .setOpacity(1.0)
            .setDissolve(0)
            .setHdr(hdrPeak)
            .setTime(t * 2.5);
        } else {
          d.sprite.setVisible(false);
        }
      }

      // 3 pixel-frame ghosts with stepped progression (100% -> 65% -> 30%)
      if (d.ghosts) {
        const gColA = d.empowered ? PAL.q.hexCore : PAL.aa.hexCore;
        const gColB = d.empowered ? PAL.q.hexMint : PAL.aa.hexMid;
        for (let i = 0; i < 3; i += 1) {
          const lag = (i + 1) * 0.085;
          const gu = u - lag;
          if (!inFlight || gu <= 0.0 || postFade <= 0.01) {
            d.ghosts.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const clampedGu = clamp01(gu);
          const gx = lerp(d.sx, d.tx, clampedGu);
          const gy = lerp(d.sy, d.ty, clampedGu) + Math.sin(clampedGu * PI) * 0.14;
          const gz = lerp(d.sz, d.tz, clampedGu);
          // Stepped pixel-frame weights: 1.00, 0.65, 0.30
          const stepWeight = i === 0 ? 1.0 : (i === 1 ? 0.65 : 0.30);
          const gs = 0.145 * d.baseScale * stepWeight * postFade;
          const gCol = i === 0 ? gColA : gColB;
          const gHdr = (d.empowered ? 2.2 : 1.85) * stepWeight * postFade;
          d.ghosts.setInstance(
            i,
            gx,
            gy,
            gz,
            step24 * 10.0 - i * 0.6,
            yaw + i * 0.45,
            step24 * 7.0 - i * 0.5,
            gs,
            gs,
            gs,
            gCol,
            gHdr,
          );
        }
      }

      if (d.trail) {
        if (inFlight && postFade > 0.02) {
          populateSegmentTrail(
            d.trail,
            d.sx,
            d.sy,
            d.sz,
            d.tx,
            d.ty,
            d.tz,
            u,
            0.34,
            5,
            (d.empowered ? 0.14 : 0.095) * postFade,
            ctx.cameraPos,
          );
          d.trail.setOpacity(postFade * (d.empowered ? 0.92 : 0.78));
          d.trail.setDissolve(1.0 - postFade);
          d.trail.setTime(t * 2.4);
        } else {
          d.trail.setVisible(false);
        }
      }
    },
  });

  return holdSec + flightSec;
}

function hitAutoAttack(k, a, hitPos) {
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;
  const empowered = !!(a && empoweredShots.get(a));
  if (a) empoweredShots.delete(a);

  const dur = empowered ? 0.30 : 0.22;
  const hdrPeak = empowered ? PAL.q.hdr : PAL.aa.hdr;

  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.075,
    sustainEnd: 0.12,
    hdrPeak,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.empowered = empowered;

      // Crisp violet-mint sprite pop (enlarged mint-white when Q-empowered)
      d.pop = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.2,
        primary: empowered ? PAL.q.mint : PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: empowered ? PAL.q.core : PAL.aa.core,
      });

      // Empowered Q AA adds a crisp mint Fresnel shock ring
      d.shock = empowered
        ? ctx.mesh('dome', 'domeHalf', {
          base: PAL.e.dark,
          rim: PAL.q.mint,
          hot: PAL.q.core,
          fresnelPower: 2.0,
          contactWidth: 0.45,
          hdrBoost: PAL.q.hdr,
          additive: true,
        })
        : null;

      // 4 instanced pixel dust dots scattering with zero gravity (g = 0)
      d.dust = ctx.burstInstanced('box', {
        origin: { x: hx, y: hy, z: hz },
        count: 4,
        delay: 0.0,
        life: 0.20,
        speedMin: 1.4,
        speedMax: 3.4,
        upMin: -0.6,
        upMax: 1.1,
        gravity: 0,
        drag: 2.8,
        floorClamp: true,
        scaleMin: empowered ? 0.08 : 0.06,
        scaleMax: empowered ? 0.13 : 0.10,
        colorA: empowered ? PAL.q.core : PAL.aa.core,
        colorB: empowered ? PAL.q.mint : PAL.aa.mid,
        hdr: hdrPeak,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      const fade = 1.0 - smoothstep(0.35, 1.0, u);

      if (d.pop) {
        const s = lerp(0.24, d.empowered ? 1.18 : 0.78, easeOutExpo(u));
        d.pop
          .setVisible(fade > 0.01)
          .setPos(d.hx, d.hy, d.hz)
          .setRot(-HALF_PI, 0, t * 4.2)
          .setScale(s, s, 1)
          .setOpacity(fade)
          .setTime(t * 2.5);
      }

      if (d.shock) {
        const ss = lerp(0.22, 1.05, easeOutExpo(u));
        d.shock
          .setVisible(fade > 0.01)
          .setPos(d.hx, Math.max(0.05, d.hy - 0.35), d.hz)
          .setScale(ss, ss * 0.72, ss)
          .setOpacity(fade * 0.88)
          .setDissolve(beats.aftermath)
          .setHdr(PAL.q.hdr)
          .setTime(t * 2.2);
      }
    },
  });

  if (empowered) {
    k.lightWorld(hx, hy + 0.25, hz, PAL.q.hexMint, 6.5, 0.18);
    k.bloomPulse(0.36, 0.10);
  }

  // Advance Crunch Counter passive pips / detonation on target hit
  if (a && a.t != null) {
    advanceCrunchCounter(k, a.f, a.t, hx, hy, hz);
  }
}

// ---------------------------------------------------------------------------
// 2. Q — Tumble (`dash`, `empower`) | Topology: Curved Refractive Dome/Wall
// ---------------------------------------------------------------------------
function startQEmpowerGleam(k, sid) {
  if (sid == null) return;
  const prev = activeQEmpower.get(sid);
  if (prev && prev.handle && prev.handle.isAlive()) {
    prev.handle.stop();
  }

  const handle = k.spawnEffect({
    dur: 3.0,
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.18,
    sustainEnd: 2.75,
    hdrPeak: 1.55,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;

      // Luminous #7CF7C8 mint shader-gleam ring orbiting weapon_tip (1.15x mild bloom rim)
      d.gleamRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.e.dark,
        mid: PAL.q.mint,
        hot: PAL.q.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.18,
        additive: true,
      });

      d.coreSpark = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.6,
        primary: PAL.q.mint,
        secondary: PAL.q.mid,
        core: PAL.q.core,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const ent = k.ent(d.sid);
      if (!ent || ent.dead) {
        if (d.gleamRing) d.gleamRing.setVisible(false);
        if (d.coreSpark) d.coreSpark.setVisible(false);
        return;
      }

      k.socketPos(d.sid, 'weapon_tip', _v0);
      const fade = 1.0 - beats.aftermath;
      const pulse = 1.0 + 0.12 * Math.sin(t * 9.0) + 0.35 * beats.climax;
      const op = fade * (0.72 + 0.24 * beats.climax);

      if (d.gleamRing) {
        const s = 0.24 * pulse;
        d.gleamRing
          .setVisible(op > 0.01)
          .setPos(_v0.x, _v0.y, _v0.z)
          .setRot(t * 3.8, t * 4.4, t * 2.1)
          .setScale(s, s, s)
          .setOpacity(op)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.15, 1.85, beats.climax))
          .setTime(t * 2.2);
      }

      if (d.coreSpark) {
        const cs = 0.30 * pulse;
        d.coreSpark
          .setVisible(op > 0.01)
          .setPos(_v0.x, _v0.y, _v0.z)
          .setRot(0, t * 3.0, t * 2.5)
          .setScale(cs, cs, 1)
          .setOpacity(op * 0.78)
          .setTime(t * 2.4);
      }
    },
    onDispose() {
      const cur = activeQEmpower.get(sid);
      if (cur && cur.handle === handle) activeQEmpower.delete(sid);
    },
  });

  activeQEmpower.set(sid, { handle });
}

function castQTumble(k, m) {
  const sid = m ? m.sid : null;
  const me = k.me(m || {});
  const x0Sim = m && fin(m.x0) ? m.x0 : me.x;
  const y0Sim = m && fin(m.y0) ? m.y0 : me.y;

  let x1Sim;
  let y1Sim;
  if (m && fin(m.x1, m.y1)) {
    x1Sim = m.x1;
    y1Sim = m.y1;
  } else {
    const dir = resolveAimDir(k, m, _dir);
    x1Sim = x0Sim + dir.x * 300;
    y1Sim = y0Sim + dir.z * 300;
  }

  const ox = x0Sim * S;
  const oz = y0Sim * S;
  const ex = x1Sim * S;
  const ez = y1Sim * S;
  const dx = ex - ox;
  const dz = ez - oz;
  const lenW = Math.max(0.6, Math.hypot(dx, dz));
  const yaw = Math.atan2(dx, dz);
  const mx = (ox + ex) * 0.5;
  const mz = (oz + ez) * 0.5;

  if (sid != null) {
    k.recoil(sid, 'q', 0.55);
    k.pulseRim(sid, PAL.q.hexMid, 1.2, 0.24);
    startQEmpowerGleam(k, sid);
  }

  // 5-beat timing: 40ms tuck-in -> 160ms roll -> 260ms sustain -> 680ms cooling aftermath
  const holdEnd = 0.04;
  const exitAt = 0.20;
  const sustainEnd = 0.26;
  const dur = 0.68;

  k.spawnEffect({
    dur,
    buildupEnd: holdEnd,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: exitAt,
    sustainEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.exitFired = false;
      d.sid = sid;
      d.ox = ox;
      d.oz = oz;
      d.ex = ex;
      d.ez = ez;
      d.mx = mx;
      d.mz = mz;
      d.lenW = lenW;
      d.yaw = yaw;

      // Beat 1: violet Fresnel crouch shell during 40ms tuck-in hold
      d.crouchShell = ctx.mesh('dome', 'domeHalf', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.q.core,
        fresnelPower: 2.3,
        contactWidth: 0.5,
        hdrBoost: 1.65,
        additive: false,
      });

      // Beat 2: crisp 300px curved roll-trajectory floor guideline (minimal clutter)
      d.guideArc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 5.0,
        hdrBoost: 1.35,
        additive: true,
      });

      // Beat 4: Curved Refractive Dome/Wall dodge-roll motion-smear shell along roll arc
      d.smearDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.q.core,
        fresnelPower: 2.1,
        contactWidth: 0.65,
        hdrBoost: PAL.q.hdr,
        additive: false,
      });

      // Companion inner swept refractive ribbon curving over the roll silhouette
      d.smearRibbon = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 4.8,
        hdrBoost: 2.1,
        additive: true,
      });

      // Beat 3: sharp 2.5x #FFFFFF / #7CF7C8 primed-barrel spark at exit (attack reset cue)
      d.exitSpark = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 3.0,
        primary: PAL.q.mint,
        secondary: PAL.q.mid,
        core: PAL.q.core,
      });

      // Exit primed barrel micro-glints
      d.exitGlints = ctx.burstInstanced('glint', {
        origin: { x: ex, y: 0.85, z: ez },
        count: k.lite ? 4 : 8,
        delay: exitAt - 0.02,
        life: 0.28,
        speedMin: 1.8,
        speedMax: 4.5,
        upMin: 0.4,
        upMax: 2.0,
        gravity: 2.5,
        scaleMin: 0.14,
        scaleMax: 0.26,
        colorA: PAL.q.core,
        colorB: PAL.q.mint,
        hdr: PAL.q.hdr,
      });

      // Beat 5: dark #241440 / #9B6BFF pixel mist trailing along the eroding roll wake
      d.mist = ctx.burstInstanced('box', {
        origin: { x: mx, y: 0.35, z: mz },
        spreadRadius: lenW * 0.42,
        count: k.lite ? 4 : 8,
        delay: sustainEnd * 0.85,
        life: 0.42,
        speedMin: 0.4,
        speedMax: 1.5,
        upMin: 0.25,
        upMax: 1.0,
        gravity: 0,
        drag: 2.4,
        scaleMin: 0.08,
        scaleMax: 0.15,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.35,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Fire exit climax light & selective bloom pulse once at roll exit
      if (!d.exitFired && t >= exitAt - 0.015) {
        d.exitFired = true;
        k.lightWorld(d.ex, 0.95, d.ez, PAL.q.hexMid, 7.0, 0.20);
        k.bloomPulse(0.40, 0.12);
      }

      const rollU = remap(t, holdEnd, exitAt);
      const afterU = beats.aftermath;

      // Beat 1: 40ms tuck-in violet Fresnel crouch shell at origin
      if (d.crouchShell) {
        const cU = remap(t, 0, holdEnd + 0.06);
        const vis = cU < 0.99;
        if (vis) {
          const tuck = 1.0 - 0.24 * Math.sin(clamp01(t / holdEnd) * PI);
          const fade = 1.0 - smoothstep(holdEnd, holdEnd + 0.06, t);
          d.crouchShell
            .setVisible(true)
            .setPos(d.ox, 0.05, d.oz)
            .setRot(0, d.yaw, 0)
            .setScale(0.75 * tuck, 0.95 * tuck, 0.75 * tuck)
            .setOpacity(fade * 0.85)
            .setDissolve(1.0 - fade)
            .setHdr(1.75)
            .setTime(t * 2.5);
        } else {
          d.crouchShell.setVisible(false);
        }
      }

      // Beat 2: crisp 300px curved roll guideline on floor
      if (d.guideArc) {
        const gOp = (1.0 - smoothstep(holdEnd, exitAt, t)) * 0.75;
        if (gOp > 0.01) {
          d.guideArc
            .setVisible(true)
            .setPos(d.mx, 0.07, d.mz)
            .setRot(0, d.yaw - HALF_PI, 0)
            .setScale(d.lenW * 0.5, 0.18, d.lenW * 0.22)
            .setOpacity(gOp)
            .setDissolve(rollU * 0.6)
            .setHdr(1.4)
            .setTime(t * 3.0);
        } else {
          d.guideArc.setVisible(false);
        }
      }

      // Beat 4 & 5: Arched Curved Refractive Dome/Wall dodge-roll smear shell
      if (d.smearDome) {
        const show = t >= holdEnd * 0.6 && afterU < 0.99;
        if (show) {
          const grow = easeOutExpo(rollU);
          // Erode cleanly from origin (x0,y0) toward exit (x1,y1) during aftermath
          const shiftU = lerp(0.5 * grow, 0.5 + 0.42 * afterU, afterU > 0 ? 1 : 0);
          const cx = lerp(d.ox, d.ex, shiftU);
          const cz = lerp(d.oz, d.ez, shiftU);
          const chordScale = Math.max(0.25, d.lenW * 0.52 * grow * (1.0 - 0.55 * afterU));
          const archH = lerp(0.65, 1.08, grow) * (1.0 - 0.35 * afterU);
          const op = (1.0 - afterU) * (0.86 + 0.14 * beats.climax);
          d.smearDome
            .setVisible(true)
            .setPos(cx, 0.04, cz)
            .setRot(0, d.yaw, 0)
            .setScale(0.62 * (1.0 - 0.25 * afterU), archH, chordScale)
            .setOpacity(op)
            .setDissolve(afterU)
            .setHdr(lerp(PAL.q.hdr, 0.7, afterU))
            .setTime(t * 2.6);
        } else {
          d.smearDome.setVisible(false);
        }
      }

      // Companion curved energy smear ribbon
      if (d.smearRibbon) {
        const show = t >= holdEnd * 0.8 && afterU < 0.96;
        if (show) {
          const grow = easeOutCubic(rollU);
          const cx = lerp(d.mx, d.ex, afterU * 0.55);
          const cz = lerp(d.mz, d.ez, afterU * 0.55);
          const op = (1.0 - afterU) * 0.82;
          d.smearRibbon
            .setVisible(true)
            .setPos(cx, 0.52, cz)
            .setRot(HALF_PI * 0.85, d.yaw - HALF_PI, 0.25)
            .setScale(d.lenW * 0.46 * grow, 0.65, 0.65)
            .setOpacity(op)
            .setDissolve(afterU)
            .setHdr(lerp(2.2, 0.8, afterU))
            .setTime(t * 3.2);
        } else {
          d.smearRibbon.setVisible(false);
        }
      }

      // Beat 3: sharp 2.5x #FFFFFF / #7CF7C8 primed-barrel spark on weapon_tip at roll exit
      if (d.exitSpark) {
        const eU = remap(t, exitAt - 0.02, exitAt + 0.20);
        if (eU > 0.0 && eU < 0.99) {
          if (d.sid != null && k.ent(d.sid)) {
            k.socketPos(d.sid, 'weapon_tip', _v1);
          } else {
            _v1.set(d.ex, 0.85, d.ez);
          }
          const s = lerp(0.32, 1.15, easeOutExpo(eU));
          const op = 1.0 - smoothstep(0.25, 1.0, eU);
          d.exitSpark
            .setVisible(true)
            .setPos(_v1.x, _v1.y, _v1.z)
            .setRot(-HALF_PI, 0, t * 4.5)
            .setScale(s, s, 1)
            .setOpacity(op)
            .setTime(t * 3.0);
        } else {
          d.exitSpark.setVisible(false);
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 3. W — Crash Report (`projectile`, `pierce`) | Topology: Orthogonal Cage
// ---------------------------------------------------------------------------
function spawnCrashDialogImpact(k, casterId, targetId, hx, hy, hz) {
  k.spawnEffect({
    dur: 0.38,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.16,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;

      // Glitching OK-button orthogonal cage shatter flash
      d.okCage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 1.7,
        hdrBoost: PAL.w.hdr,
        additive: false,
      });

      // Crisp 2.6x white-crimson modal X-flash
      d.xFlash = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -3.0,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
      });

      // Shattering OK-button window chrome shards
      d.shards = ctx.burstInstanced('box', {
        origin: { x: hx, y: hy, z: hz },
        count: k.lite ? 5 : 8,
        delay: 0.01,
        life: 0.34,
        speedMin: 2.2,
        speedMax: 5.5,
        upMin: 0.9,
        upMax: 2.8,
        gravity: 8.5,
        aspectX: 1.4,
        aspectY: 0.35,
        aspectZ: 0.85,
        scaleMin: 0.09,
        scaleMax: 0.17,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (!d.climaxFired && t >= 0.015) {
        d.climaxFired = true;
        k.lightWorld(d.hx, d.hy + 0.25, d.hz, PAL.w.hexMid, 9.0, 0.20);
        clearImpactOpts();
        _vPost.set(d.hx, d.hy, d.hz);
        _impOpts.dur = 0.20;
        _impOpts.washA = PAL.w.mid;
        _impOpts.washB = PAL.w.core;
        _impOpts.shockwave = 0.20;
        _impOpts.shockDur = 0.18;
        _impOpts.chroma = 0.14;
        k.impactPost(_impOpts);
      }

      const u = clamp01(t / 0.32);
      const fade = 1.0 - smoothstep(0.35, 1.0, u);
      const step24 = Math.floor(t * 24) / 24;
      const gx = Math.sin(step24 * 67.0) * 0.06 * fade;

      if (d.okCage) {
        const s = lerp(0.35, 0.95, easeOutExpo(u));
        d.okCage
          .setVisible(fade > 0.01)
          .setPos(d.hx + gx, Math.max(0.05, d.hy - s * 0.35), d.hz)
          .setRot(step24 * 3.0, step24 * 5.0, 0)
          .setScale(s * 1.15, s * 0.65, s * 0.4)
          .setOpacity(fade)
          .setDissolve(beats.aftermath)
          .setHdr(PAL.w.hdr)
          .setTime(t * 3.0);
      }

      if (d.xFlash) {
        const rs = lerp(0.35, 1.25, easeOutExpo(u));
        d.xFlash
          .setVisible(fade > 0.01)
          .setPos(d.hx, d.hy, d.hz)
          .setRot(-HALF_PI, 0, t * 4.0)
          .setScale(rs, rs, 1)
          .setOpacity(fade)
          .setTime(t * 2.8);
      }
    },
  });

  // W carries crunchCount: true -> piercing dialog hits advance Crunch Counter
  if (targetId != null) {
    advanceCrunchCounter(k, casterId, targetId, hx, hy, hz);
  }
}

function castWCrashReport(k, m) {
  const sid = m ? m.sid : null;
  const me = k.me(m || {});
  const oxSim = m && fin(m.x) ? m.x : me.x;
  const oySim = m && fin(m.y) ? m.y : me.y;
  const dir = resolveAimDir(k, m, _dir);
  const dirX = dir.x;
  const dirZ = dir.z;
  const rightX = -dirZ;
  const rightZ = dirX;
  const yaw = Math.atan2(dirX, dirZ);

  const rangeSim = m && fin(m.range) && m.range > 10 ? m.range : 900;
  const widthSim = m && fin(m.width) && m.width > 10 ? m.width : 80;
  const speedSim = m && fin(m.speed) && m.speed > 10 ? m.speed : 1900;
  const rangeW = rangeSim * S; // 9.00 m
  const widthW = widthSim * S; // 0.80 m
  const speedW = speedSim * S; // 19.0 u/s

  // Launch origin anchored cleanly at weapon_tip socket XZ fallback to sim origin
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
  } else {
    _v0.set(oxSim * S, 0.72, oySim * S);
  }
  const ox = oxSim * S;
  const oz = oySim * S;
  const ex = ox + dirX * rangeW;
  const ez = oz + dirZ * rangeW;
  const flyY = 0.72;

  if (sid != null) {
    k.recoil(sid, 'w', 0.60);
    k.pulseRim(sid, PAL.w.hexMid, 1.1, 0.22);
  }

  // Beat 2: exact 900px x 80px piercing corridor telegraph flash
  k.line(oxSim, oySim, dirX, dirZ, rangeSim, widthSim, PAL.w.hexMid, 0.28, 0.22);

  // 5-beat timing: 50ms modal chime -> 474ms flight -> 40ms "Not Responding" freeze -> shatter
  const holdEnd = 0.05;
  const flightDur = Math.max(0.18, rangeW / speedW);
  const freezeDur = 0.04;
  const shatterAt = holdEnd + flightDur + freezeDur;
  const dur = shatterAt + 0.34;
  const halfEdge = widthW * 0.48; // 0.384 m -> exact 0.80 m outer framing

  k.spawnEffect({
    dur,
    buildupEnd: holdEnd,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: holdEnd + 0.08,
    sustainEnd: shatterAt,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.launchFired = false;
      d.shatterFired = false;
      d.ox = ox;
      d.oz = oz;
      d.ex = ex;
      d.ez = ez;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.rightX = rightX;
      d.rightZ = rightZ;
      d.yaw = yaw;
      d.widthW = widthW;
      d.halfEdge = halfEdge;
      d.flyY = flyY;
      d.holdEnd = holdEnd;
      d.flightDur = flightDur;
      d.shatterAt = shatterAt;

      // Beat 1: modal-chime snap-open flare at weapon_tip
      d.chimeFlash = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.4,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
      });

      // Outer 3D beveled orthogonal wireframe cage (exact 0.80 m dialog width)
      d.frame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 1.9,
        hdrBoost: PAL.w.hdr,
        additive: false,
      });

      // Opaque dark crimson #3B0E14 dialog window body slab (readable even without bloom)
      d.body = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: '#5E1822',
        core: PAL.w.mid,
        fresnelPower: 2.6,
        hdrBoost: 1.0,
        additive: false,
      });

      // Top red "FATAL ERROR" titlebar strip (#FF535A / #FFFFFF)
      d.titlebar = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 1.8,
        hdrBoost: 1.95,
        additive: false,
      });

      // Crisp 2.6x #FFFFFF [X] close icon + [OK] button + [!] alert glyph (5 box instances, 0 extra draws)
      d.chrome = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 5,
        life: dur,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });

      // Two parallel crimson-white stack-trace ribbon strips framing exact 0.80 m outer edges
      d.traceL = ctx.trail({
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 6.2,
        hdrBoost: 1.85,
        additive: true,
      });
      d.traceR = k.lite
        ? null
        : ctx.trail({
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          hot: PAL.w.core,
          scrollSpeed: 6.2,
          hdrBoost: 1.85,
          additive: true,
        });

      // Beat 5: 12 instanced red-white window-chrome shards shattering at 900px max range
      d.endShards = ctx.burstInstanced('box', {
        origin: { x: ex, y: flyY, z: ez },
        dir: { x: dirX, z: dirZ },
        coneSpread: PI * 1.15,
        count: k.lite ? 6 : 12,
        delay: shatterAt,
        life: 0.34,
        speedMin: 2.0,
        speedMax: 5.8,
        upMin: 0.7,
        upMax: 2.8,
        gravity: 8.8,
        aspectX: 1.6,
        aspectY: 0.32,
        aspectZ: 0.9,
        scaleMin: 0.09,
        scaleMax: 0.18,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      if (!d.launchFired && t >= d.holdEnd) {
        d.launchFired = true;
        k.lightWorld(d.ox, 0.95, d.oz, PAL.w.hexMid, 7.0, 0.18);
      }
      if (!d.shatterFired && t >= d.shatterAt) {
        d.shatterFired = true;
        k.lightWorld(d.ex, 0.95, d.ez, PAL.w.hexMid, 8.5, 0.20);
      }

      // Beat 1: modal-chime snap-open flare
      if (d.chimeFlash) {
        const cU = remap(t, 0, d.holdEnd + 0.06);
        if (cU < 0.99) {
          const s = lerp(0.18, 0.92, easeOutExpo(cU));
          const op = 1.0 - smoothstep(0.45, 1.0, cU);
          d.chimeFlash
            .setVisible(true)
            .setPos(d.ox + d.dirX * 0.25, d.flyY, d.oz + d.dirZ * 0.25)
            .setRot(0, d.yaw, t * 4.0)
            .setScale(s, s, 1)
            .setOpacity(op)
            .setTime(t * 3.0);
        } else {
          d.chimeFlash.setVisible(false);
        }
      }

      const inHold = t < d.holdEnd;
      const flightU = inHold ? 0 : clamp01((t - d.holdEnd) / Math.max(0.01, d.flightDur));
      const inFreeze = t >= d.holdEnd + d.flightDur && t < d.shatterAt;
      const shattered = t >= d.shatterAt;

      // 40ms "Not Responding" stepped 24fps glitch jitter at max range before shatter
      const step24 = Math.floor(t * 24) / 24;
      const freezeJit = inFreeze ? Math.sin(step24 * 91.0) * 0.055 : 0;
      const popScl = inHold ? lerp(0.22, 1.0, easeOutBack(clamp01(t / d.holdEnd))) : 1.0;

      const cx = lerp(d.ox, d.ex, flightU) + d.rightX * freezeJit;
      const cy = d.flyY + (inFreeze ? Math.cos(step24 * 73.0) * 0.035 : 0);
      const cz = lerp(d.oz, d.ez, flightU) + d.rightZ * freezeJit;

      const dlgW = d.widthW * popScl;   // exact 0.80 m width
      const dlgH = 0.56 * popScl;       // crisp 4:3 desktop modal aspect
      const dlgD = 0.14 * popScl;

      // Render 3D beveled "FATAL ERROR" dialog window until shatter
      const showWin = !shattered;
      if (d.frame) {
        d.frame
          .setVisible(showWin)
          .setPos(cx, cy - dlgH * 0.5, cz)
          .setRot(0, d.yaw, 0)
          .setScale(dlgW, dlgH, dlgD)
          .setOpacity(1.0)
          .setDissolve(0)
          .setHdr(inFreeze ? 2.9 : PAL.w.hdr)
          .setTime(t * 2.5);
      }

      if (d.body) {
        d.body
          .setVisible(showWin)
          .setPos(cx, cy - dlgH * 0.09, cz)
          .setRot(0, d.yaw, 0)
          .setScale(dlgW * 0.94, dlgH * 0.72, dlgD * 0.55)
          .setOpacity(0.94)
          .setDissolve(0)
          .setHdr(1.0)
          .setTime(t);
      }

      if (d.titlebar) {
        d.titlebar
          .setVisible(showWin)
          .setPos(cx, cy + dlgH * 0.36, cz)
          .setRot(0, d.yaw, 0)
          .setScale(dlgW * 0.96, dlgH * 0.24, dlgD * 0.78)
          .setOpacity(1.0)
          .setDissolve(0)
          .setHdr(inFreeze ? 2.6 : 1.95)
          .setTime(t * 2.2);
      }

      // Chrome details: [X] close cross (0,1), [OK] button (2), [!] alert stem & dot (3,4)
      if (d.chrome) {
        if (!showWin) {
          for (let i = 0; i < 5; i += 1) d.chrome.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        } else {
          const fwdOff = dlgD * 0.45;
          const fx = cx + d.dirX * fwdOff;
          const fz = cz + d.dirZ * fwdOff;
          const barY = cy + dlgH * 0.36;
          const xBtnLat = dlgW * 0.36;
          const xbx = fx + d.rightX * xBtnLat;
          const xbz = fz + d.rightZ * xBtnLat;
          // [X] close icon bars (2.6x white-hot)
          d.chrome.setInstance(0, xbx, barY, xbz, 0, d.yaw, 0.785, 0.11 * popScl, 0.022 * popScl, 0.024 * popScl, PAL.w.hexCore, PAL.w.hdr);
          d.chrome.setInstance(1, xbx, barY, xbz, 0, d.yaw, -0.785, 0.11 * popScl, 0.022 * popScl, 0.024 * popScl, PAL.w.hexCore, PAL.w.hdr);
          // Centered bottom [OK] button
          d.chrome.setInstance(2, fx, cy - dlgH * 0.28, fz, 0, d.yaw, 0, 0.24 * popScl, 0.095 * popScl, 0.03 * popScl, PAL.w.hexCore, PAL.w.hdr);
          // Left-side fatal error [!] exclamation glyph
          const exLat = -dlgW * 0.24;
          const exx = fx + d.rightX * exLat;
          const exz = fz + d.rightZ * exLat;
          d.chrome.setInstance(3, exx, cy + dlgH * 0.03, exz, 0, d.yaw, 0, 0.045 * popScl, 0.15 * popScl, 0.028 * popScl, PAL.w.hexMid, 2.2);
          d.chrome.setInstance(4, exx, cy - dlgH * 0.12, exz, 0, d.yaw, 0, 0.048 * popScl, 0.048 * popScl, 0.028 * popScl, PAL.w.hexCore, PAL.w.hdr);
        }
      }

      // Dual parallel stack-trace ribbon strips along exact 0.80 m outer edges
      const stripFade = 1.0 - smoothstep(d.shatterAt, dur, t);
      const showStrips = !inHold && stripFade > 0.02;
      const stripSpan = 0.44;
      const stripW = 0.11 * stripFade;

      if (d.traceL) {
        if (showStrips) {
          populateSegmentTrail(
            d.traceL,
            d.ox - d.rightX * d.halfEdge,
            d.flyY,
            d.oz - d.rightZ * d.halfEdge,
            d.ex - d.rightX * d.halfEdge,
            d.flyY,
            d.ez - d.rightZ * d.halfEdge,
            flightU,
            stripSpan,
            6,
            stripW,
            ctx.cameraPos,
          );
          d.traceL.setOpacity(stripFade * 0.88);
          d.traceL.setDissolve(1.0 - stripFade);
          d.traceL.setTime(t * 3.4);
        } else {
          d.traceL.setVisible(false);
        }
      }

      if (d.traceR) {
        if (showStrips) {
          populateSegmentTrail(
            d.traceR,
            d.ox + d.rightX * d.halfEdge,
            d.flyY,
            d.oz + d.rightZ * d.halfEdge,
            d.ex + d.rightX * d.halfEdge,
            d.flyY,
            d.ez + d.rightZ * d.halfEdge,
            flightU,
            stripSpan,
            6,
            stripW,
            ctx.cameraPos,
          );
          d.traceR.setOpacity(stripFade * 0.88);
          d.traceR.setDissolve(1.0 - stripFade);
          d.traceR.setTime(t * 3.4);
        } else {
          d.traceR.setVisible(false);
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 4. E — Save Point (`place`, `beacon`, `recast`) | Topology: Architectural Drop
// ---------------------------------------------------------------------------
function castESavePlant(k, m, xSim, ySim) {
  const sid = m ? m.sid : null;
  if (sid != null) {
    const prev = activeBeacons.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) {
      prev.handle.stop();
    }
    activeBeacons.delete(sid);
  }

  const wx = xSim * S;
  const wz = ySim * S;
  const rW = Math.max(0.45, ((m && fin(m.r) ? m.r : 60) * S)); // exact 0.60 m (60 px)
  const lifeSec = Math.max(0.8, ((m && fin(m.ms) ? m.ms : 6000) * 0.001)); // 6.0 s
  const holdEnd = 0.055; // 55ms save-chime hold
  const afterDur = 0.45;
  const dur = lifeSec + afterDur;

  if (sid != null) {
    k.recoil(sid, 'e', 0.45);
    k.pulseRim(sid, PAL.e.hexMid, 1.1, 0.25);
  }

  const handle = k.spawnEffect({
    dur,
    buildupEnd: holdEnd,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: holdEnd + 0.14,
    sustainEnd: lifeSec,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.wx = wx;
      d.wz = wz;
      d.rW = rW;
      d.holdEnd = holdEnd;
      d.lifeSec = lifeSec;

      // Ground architectural chamfered drop plinth anchoring the floppy pedestal
      d.plinth = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.4,
        contactWidth: 0.55,
        hdrBoost: 1.45,
        additive: false,
      });

      // Rotating hovering 3D beveled 3.5" floppy-disk casing (#0E3328 slate / #7CF7C8 rim)
      d.floppyBody = ctx.mesh('solid', 'box', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.1,
        hdrBoost: 1.75,
        additive: false,
      });

      // Floppy shutter glow, white save-label sticker, and write-protect notch (3 box instances)
      d.floppyTrim = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 3,
        life: dur,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.4,
      });

      // Soft translucent vertical mint checkpoint pillar (1.9 m tall, low alpha, DEPTH_FADE_GLSL)
      d.pillar = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 1.4,
        contactWidth: 0.65,
        hdrBoost: 1.35,
        additive: true,
      });

      // Authoritative 60px (0.60 m) checkpoint ground ring
      d.baseRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.mid,
        hot: PAL.e.core,
        swirlTwist: 1.4,
        spinSpeed: 1.2,
        radialSpeed: 0.25,
        hdrBoost: 1.4,
        additive: true,
      });

      // Subtle mint HP-bookmark arc orbiting the 0.60 m perimeter
      d.hpArc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 2.0,
        hdrBoost: 1.65,
        additive: true,
      });

      // Beat 5: 14 rising mint-white pixel sparkles on unused expiry (g = +1.4 upward -> gravity -1.4)
      d.dissolveSparks = ctx.burstInstanced('box', {
        origin: { x: wx, y: 0.55, z: wz },
        spreadRadius: rW * 0.65,
        count: k.lite ? 7 : 14,
        delay: lifeSec,
        life: afterDur,
        speedMin: 0.35,
        speedMax: 1.4,
        upMin: 0.9,
        upMax: 2.3,
        gravity: -1.4,
        drag: 1.2,
        floorClamp: false,
        scaleMin: 0.06,
        scaleMax: 0.12,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.3,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        k.lightWorld(d.wx, 0.95, d.wz, PAL.e.hexMid, 7.5, 0.24);
      }

      const inHold = t < d.holdEnd;
      const dropU = clamp01((t - d.holdEnd) / 0.12);
      const afterU = beats.aftermath;
      const fade = 1.0 - afterU;

      // Tick faster during final 1200ms of the 6000ms recast window
      const urgentU = remap(t, Math.max(d.holdEnd, d.lifeSec - 1.2), d.lifeSec);
      const urgentPulse = urgentU > 0 ? 0.5 + 0.5 * Math.sin(t * lerp(10.0, 26.0, urgentU)) : 1.0;

      // Continuous monotonic angle that accelerates smoothly during final 1.2s
      const spinAng = t * 1.6 + urgentU * urgentU * 3.8;
      const cosA = Math.cos(spinAng);
      const sinA = Math.sin(spinAng);

      // Hovering floppy Y: drops smoothly onto y = 0.55 m after 55ms save chime
      const dropY = inHold ? 0.95 : lerp(1.05, 0.55, easeOutBack(dropU));
      const hoverY = dropY + Math.sin(t * 3.2) * 0.045;
      const discScale = (inHold ? lerp(0.25, 0.72, clamp01(t / d.holdEnd)) : 1.0) * (1.0 - 0.35 * afterU);

      // Architectural drop plinth
      if (d.plinth) {
        d.plinth
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.02, d.wz)
          .setRot(0, 0.39, 0)
          .setScale(d.rW * 0.72 * fade, 0.11 * fade, d.rW * 0.72 * fade)
          .setOpacity(fade * 0.9)
          .setDissolve(afterU)
          .setHdr(1.4)
          .setTime(t);
      }

      // 3D beveled floppy-disk casing
      if (d.floppyBody) {
        d.floppyBody
          .setVisible(fade > 0.01)
          .setPos(d.wx, hoverY, d.wz)
          .setRot(0, spinAng, 0)
          .setScale(0.54 * discScale, 0.54 * discScale, 0.075 * discScale)
          .setOpacity(fade * (0.85 + 0.15 * urgentPulse))
          .setDissolve(afterU)
          .setHdr(lerp(1.65, 2.35, beats.climax))
          .setTime(t * 1.8);
      }

      // Shutter (#7CF7C8), white label (#FFFFFF 2.4x), and write-protect notch locked to disk
      if (d.floppyTrim) {
        if (fade <= 0.01) {
          for (let i = 0; i < 3; i += 1) d.floppyTrim.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        } else {
          const trimHdr = (2.1 + 0.35 * urgentPulse) * fade;
          // 0: metallic mint sliding shutter at top of floppy
          const shOffX = 0.04 * discScale;
          d.floppyTrim.setInstance(
            0,
            d.wx + cosA * shOffX,
            hoverY + 0.17 * discScale,
            d.wz - sinA * shOffX,
            0,
            spinAng,
            0,
            0.25 * discScale,
            0.18 * discScale,
            0.092 * discScale,
            PAL.e.hexMid,
            trimHdr,
          );
          // 1: bright white save-label highlight across lower half
          d.floppyTrim.setInstance(
            1,
            d.wx,
            hoverY - 0.11 * discScale,
            d.wz,
            0,
            spinAng,
            0,
            0.39 * discScale,
            0.23 * discScale,
            0.088 * discScale,
            PAL.e.hexCore,
            2.4 * fade,
          );
          // 2: corner write-protect tab indicator
          const tabX = -0.20 * discScale;
          d.floppyTrim.setInstance(
            2,
            d.wx + cosA * tabX,
            hoverY + 0.20 * discScale,
            d.wz - sinA * tabX,
            0,
            spinAng,
            0,
            0.07 * discScale,
            0.07 * discScale,
            0.095 * discScale,
            PAL.e.hexMid,
            trimHdr,
          );
        }
      }

      // Translucent vertical mint checkpoint pillar (1.9 m tall, low alpha, DEPTH_FADE_GLSL floor seam)
      if (d.pillar) {
        const pH = inHold ? 0.35 : lerp(0.4, 1.9, easeOutExpo(dropU));
        const pOp = fade * (0.24 + 0.18 * beats.climax + 0.08 * urgentPulse);
        d.pillar
          .setVisible(pOp > 0.008)
          .setPos(d.wx, 0.04, d.wz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(d.rW * 0.92, d.rW * 0.92, pH)
          .setOpacity(pOp)
          .setProgress(1.0)
          .setDissolve(afterU)
          .setHdr(lerp(1.25, 1.95, beats.climax))
          .setTime(t * 1.6);
      }

      // 0.60 m checkpoint ground ring
      if (d.baseRing) {
        const rS = d.rW * (inHold ? lerp(0.5, 1.0, clamp01(t / d.holdEnd)) : 1.0);
        d.baseRing
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.06, d.wz)
          .setRot(0, -t * 0.9, 0)
          .setScale(rS, 1.0, rS)
          .setOpacity(fade * (0.62 + 0.25 * beats.climax) * (0.7 + 0.3 * urgentPulse))
          .setDissolve(afterU)
          .setHdr(1.45)
          .setTime(t);
      }

      // HP-bookmark arc orbiting the 60px ring
      if (d.hpArc) {
        d.hpArc
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.10, d.wz)
          .setRot(0, spinAng * 0.85, 0)
          .setScale(d.rW * 0.96, 0.35, d.rW * 0.96)
          .setOpacity(fade * (0.72 + 0.2 * urgentPulse))
          .setDissolve(afterU)
          .setHdr(1.65)
          .setTime(t * 1.4);
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeBeacons.get(sid);
        if (cur && cur.handle === handle) activeBeacons.delete(sid);
      }
    },
  });

  if (sid != null) {
    activeBeacons.set(sid, { handle, oid: m ? m.oid : null, wx, wz, rW });
  }
}

function castESaveRecast(k, m) {
  const sid = m ? m.sid : null;
  let bwx = 0;
  let bwz = 0;
  let hasBeacon = false;

  if (sid != null) {
    const prev = activeBeacons.get(sid);
    if (prev) {
      bwx = prev.wx;
      bwz = prev.wz;
      hasBeacon = true;
      if (prev.handle && prev.handle.isAlive()) prev.handle.stop();
      activeBeacons.delete(sid);
    }
    k.recoil(sid, 'e', 0.55);
    k.pulseRim(sid, PAL.e.hexMid, 1.5, 0.30);
  }

  const me = k.me(m || {});
  const x0 = (m && fin(m.x0) ? m.x0 : me.x) * S;
  const z0 = (m && fin(m.y0) ? m.y0 : me.y) * S;
  const x1 = m && fin(m.x1) ? m.x1 * S : (hasBeacon ? bwx : x0);
  const z1 = m && fin(m.y1) ? m.y1 * S : (hasBeacon ? bwz : z0);
  const tetherYaw = Math.atan2(x1 - x0, z1 - z0);

  // 5-beat timing: 60ms load-bar snap hold -> instantaneous load flash -> 450ms dissolve aftermath
  const holdEnd = 0.06;
  const climaxEnd = 0.18;
  const sustainEnd = 0.26;
  const dur = 0.65;

  k.spawnEffect({
    dur,
    buildupEnd: holdEnd,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.tetherYaw = tetherYaw;
      d.holdEnd = holdEnd;

      // Beat 1: 60ms horizontal mint load-bar frame & progress fill across chest at (x0, y0)
      d.barFrame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 1.8,
        hdrBoost: 2.0,
        additive: false,
      });
      d.barFill = ctx.mesh('solid', 'box', {
        dark: PAL.e.mid,
        mid: PAL.e.core,
        core: PAL.e.core,
        fresnelPower: 1.4,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Beat 2: 2-frame dashed tether-blink vector connecting (x0, y0) -> (x1, y1)
      d.tetherDashes = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 8,
        life: dur,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.5,
      });

      // Beat 3 (origin): instantaneous 2.7x pixel-dissolve vanish flash at (x0, y0)
      d.vanishFlash = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -2.6,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });

      // Beat 3 (destination): 2.7x load-screen reassemble flash dome at (x1, y1)
      d.arriveDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        fresnelPower: 1.85,
        contactWidth: 0.6,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Beat 3-4 (destination): upward mint HP-restore ribbon surge spiraling around Indie
      d.hpHelix = ctx.mesh('beam', 'beamHelix', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 4.5,
        contactWidth: 0.5,
        hdrBoost: 2.3,
        additive: true,
      });

      // Origin pixel-dissolve scatter
      d.vanishPixels = ctx.burstInstanced('box', {
        origin: { x: x0, y: 0.85, z: z0 },
        spreadRadius: 0.35,
        count: k.lite ? 5 : 9,
        delay: holdEnd,
        life: 0.36,
        speedMin: 1.0,
        speedMax: 3.2,
        upMin: 0.6,
        upMax: 2.2,
        gravity: -1.0,
        drag: 2.0,
        floorClamp: false,
        scaleMin: 0.06,
        scaleMax: 0.12,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.4,
      });

      // Beat 5 (destination): 14 rising mint-white pixel sparkles (g = +1.4 upward -> gravity -1.4)
      d.restoreSparks = ctx.burstInstanced('box', {
        origin: { x: x1, y: 0.35, z: z1 },
        spreadRadius: 0.55,
        count: k.lite ? 7 : 14,
        delay: holdEnd,
        life: 0.45,
        speedMin: 0.5,
        speedMax: 1.8,
        upMin: 1.2,
        upMax: 2.9,
        gravity: -1.4,
        drag: 1.2,
        floorClamp: false,
        scaleMin: 0.06,
        scaleMax: 0.13,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: PAL.e.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        k.lightWorld(d.x1, 1.0, d.z1, PAL.e.hexMid, 12.0, 0.26);
        k.bloomPulse(0.46, 0.16);
        clearImpactOpts();
        _vPost.set(d.x1, 0.85, d.z1);
        _impOpts.dur = 0.26;
        _impOpts.washA = PAL.e.mid;
        _impOpts.washB = PAL.e.core;
        _impOpts.shockwave = 0.28;
        _impOpts.shockDur = 0.22;
        _impOpts.flash = 0.12;
        k.impactPost(_impOpts);
      }

      // Beat 1: 60ms load-bar snap hold (0% -> 100% across chest at x0,z0)
      const inLoadBar = t < d.holdEnd;
      const barProg = clamp01(t / d.holdEnd);
      const barW = 0.96;

      if (d.barFrame) {
        d.barFrame
          .setVisible(inLoadBar)
          .setPos(d.x0, 0.92, d.z0)
          .setRot(0, d.tetherYaw + HALF_PI, 0)
          .setScale(barW, 0.16, 0.09)
          .setOpacity(1.0)
          .setHdr(2.0)
          .setTime(t * 4.0);
      }

      if (d.barFill) {
        const innerW = barW * 0.92;
        const fillW = Math.max(0.03, innerW * barProg);
        const leftShift = -0.5 * (innerW - fillW);
        const barYaw = d.tetherYaw + HALF_PI;
        const bx = d.x0 + Math.cos(barYaw) * leftShift;
        const bz = d.z0 - Math.sin(barYaw) * leftShift;
        d.barFill
          .setVisible(inLoadBar)
          .setPos(bx, 1.0, bz)
          .setRot(0, barYaw, 0)
          .setScale(fillW, 0.11, 0.06)
          .setOpacity(1.0)
          .setHdr(lerp(1.8, PAL.e.hdr, barProg))
          .setTime(t * 4.0);
      }

      // Beat 2: 2-frame dashed tether-blink vector [0.06, 0.10 s] connecting (x0,z0) -> (x1,z1)
      if (d.tetherDashes) {
        const showDash = t >= d.holdEnd && t <= d.holdEnd + 0.05;
        if (!showDash) {
          for (let i = 0; i < 8; i += 1) d.tetherDashes.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        } else {
          const dist = Math.hypot(d.x1 - d.x0, d.z1 - d.z0);
          const dashLen = Math.min(0.45, Math.max(0.08, dist / 14.0));
          const fadeD = 1.0 - remap(t, d.holdEnd, d.holdEnd + 0.05);
          for (let i = 0; i < 8; i += 1) {
            const f = (i + 0.5) / 8;
            const px = lerp(d.x0, d.x1, f);
            const pz = lerp(d.z0, d.z1, f);
            d.tetherDashes.setInstance(
              i,
              px,
              0.85,
              pz,
              0,
              d.tetherYaw,
              0,
              0.055,
              0.055,
              dashLen,
              i & 1 ? PAL.e.hexMid : PAL.e.hexCore,
              2.5 * fadeD,
            );
          }
        }
      }

      // Beat 3+: origin pixel-dissolve vanish flash
      const postU = remap(t, d.holdEnd, dur);
      const afterU = beats.aftermath;

      if (d.vanishFlash) {
        const vU = remap(t, d.holdEnd, d.holdEnd + 0.24);
        if (vU > 0 && vU < 0.99) {
          const s = lerp(1.15, 0.22, easeOutQuad(vU));
          const op = 1.0 - smoothstep(0.15, 1.0, vU);
          d.vanishFlash
            .setVisible(true)
            .setPos(d.x0, 0.85, d.z0)
            .setRot(-HALF_PI, 0, -t * 5.0)
            .setScale(s, s, 1)
            .setOpacity(op)
            .setTime(t * 3.0);
        } else {
          d.vanishFlash.setVisible(false);
        }
      }

      // Beat 3+: destination load-screen arrival flash dome
      if (d.arriveDome) {
        const aU = remap(t, d.holdEnd, d.holdEnd + 0.34);
        if (aU > 0 && aU < 0.99) {
          const s = lerp(0.32, 1.38, easeOutExpo(aU));
          const op = (1.0 - smoothstep(0.22, 1.0, aU)) * 0.95;
          d.arriveDome
            .setVisible(true)
            .setPos(d.x1, 0.04, d.z1)
            .setRot(0, t * 2.8, 0)
            .setScale(s, s * 1.15, s)
            .setOpacity(op)
            .setDissolve(aU * 0.9)
            .setHdr(lerp(PAL.e.hdr, 1.0, aU))
            .setTime(t * 2.4);
        } else {
          d.arriveDome.setVisible(false);
        }
      }

      // Beat 3-4: upward mint HP-restore ribbon surge spiraling around Indie
      if (d.hpHelix) {
        const showH = t >= d.holdEnd && postU < 0.98;
        if (showH) {
          const rise = easeOutCubic(clamp01(postU * 1.4));
          const op = (1.0 - afterU) * 0.92;
          d.hpHelix
            .setVisible(true)
            .setPos(d.x1, 0.08 + rise * 0.35, d.z1)
            .setRot(-HALF_PI, t * 5.2, 0)
            .setScale(1.15, 1.15, lerp(0.45, 2.05, rise))
            .setOpacity(op)
            .setProgress(1.0)
            .setDissolve(afterU)
            .setHdr(lerp(2.4, 1.1, afterU))
            .setTime(t * 3.0);
        } else {
          d.hpHelix.setVisible(false);
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 5. R — Gold Master (`self`, `buff`) | Topology: Flocking Swarm
// ---------------------------------------------------------------------------
function updateGoldMasterFlockGroup(grp, offset, d, swarmVis, spawnGrow, localT, afterU, fade, climax) {
  if (!grp) return;
  const cnt = grp.count;
  if (!swarmVis) {
    for (let i = 0; i < cnt; i += 1) grp.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    return;
  }
  for (let i = 0; i < cnt; i += 1) {
    const gi = offset + i;
    const phase = d.spPhase[gi];
    const baseR = d.spRad[gi];
    const spd = d.spSpd[gi];
    const tilt = d.spTilt[gi];
    const baseH = d.spH[gi];

    // Tight curled spline orbits expanding into golden build-number glints during aftermath
    const ang = phase + localT * spd * (1.0 - 0.45 * afterU);
    const curl = Math.sin(ang * 2.0 + phase * 3.0) * 0.14;
    const r = (baseR * spawnGrow + curl) * (1.0 + 0.85 * afterU);
    const lx = Math.cos(ang) * r;
    const lz = Math.sin(ang) * r;
    const ly = baseH + Math.sin(ang + tilt * 3.0) * 0.28 + afterU * 1.15;

    const shimmer = 0.72 + 0.28 * Math.sin(localT * 11.0 + phase * 5.0);
    const s = d.spScl[gi] * spawnGrow * fade * shimmer * (1.0 + 0.4 * climax);
    const hdrVal = (d.spCol[gi] === PAL.r.hexCore ? 2.8 : 2.2) * fade * (1.0 + 0.35 * climax);
    grp.setInstance(i, d.cx + lx, d.cy + ly, d.cz + lz, 0, 0, 0, s, s, s, d.spCol[gi], hdrVal);
  }
}

function castRGoldMaster(k, m) {
  const sid = m ? m.sid : null;
  if (sid != null) {
    const prev = activeGoldMaster.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) {
      prev.handle.stop();
    }
    activeGoldMaster.delete(sid);
    k.recoil(sid, 'r', 0.85);
    k.pulseRim(sid, PAL.r.hexMid, 1.5, 0.40);
  }

  const me = k.me(m || {});
  const initX = me.x * S;
  const initZ = me.y * S;

  // 5-beat timing: 85ms spin-up hold -> 2-frame 3.0x golden shine -> 7000ms payload -> 6600-7400ms aftermath
  const holdEnd = 0.085;
  const climaxEnd = 0.165;
  const buffSec = Math.max(1.5, ((m && fin(m.ms) ? m.ms : 7000) * 0.001));
  const sustainEnd = Math.max(climaxEnd + 0.2, buffSec - 0.4);
  const dur = buffSec + 0.4;

  // Desktop: 64 framerate sparks (2 x 32 in single 'glint' InstancedMesh draw call); Mobile: 32
  const groupCount = k.lite ? 1 : 2;
  const perGroup = 32;
  const totalSparks = groupCount * perGroup;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: holdEnd,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.sid = sid;
      d.cx = initX;
      d.cy = 1.05;
      d.cz = initZ;
      d.fx = 0;
      d.fz = 1;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.dur = dur;

      // Beat 2: compact golden 1.4 m concentric disc-track SDF telegraph ring at feet
      d.trackRing = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.2,
        primary: PAL.r.mid,
        secondary: PAL.r.violet,
        core: PAL.r.core,
      });

      // Beat 3: 2-frame 3.0x #FFFCE0 golden master shine burst dome
      d.masterShine = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 1.75,
        contactWidth: 0.55,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Beat 3: sharp #9B6BFF / #FFD23F Q-reset ring flashing on weapon_tip
      d.qResetRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.q.dark,
        mid: PAL.r.violet,
        hot: PAL.r.mid,
        scrollSpeed: 5.2,
        hdrBoost: 2.4,
        additive: true,
      });

      // Beat 4: radiant tilted spinning golden CD-ROM master disc halo behind shoulders
      d.cdDisc = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.violet,
        hot: PAL.r.core,
        swirlTwist: 2.8,
        spinSpeed: 3.6,
        radialSpeed: 0.35,
        innerFade: 0.22,
        outerFade: 0.96,
        serration: 0.08,
        hdrBoost: 1.85,
        additive: true,
      });

      // Specular gold-white CD-ROM outer bevel rim ring
      d.cdRim = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 4.0,
        hdrBoost: 2.2,
        additive: true,
      });

      // Beat 4: 64 orbiting gold-violet framerate sparks (32 on lite) in 1 single 'glint' draw call
      d.flockA = ctx.swarmInstanced('glint', {
        mode: 'custom',
        manual: true,
        count: perGroup,
        life: dur,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.5,
      });
      d.flockB = groupCount > 1
        ? ctx.swarmInstanced('glint', {
          mode: 'custom',
          manual: true,
          count: perGroup,
          life: dur,
          colorA: PAL.r.mid,
          colorB: PAL.r.violet,
          hdr: 2.35,
        })
        : null;

      // Deterministic per-spark orbital parameters (allocated once in onInit, zero alloc in onUpdate)
      d.spPhase = new Float32Array(totalSparks);
      d.spRad = new Float32Array(totalSparks);
      d.spSpd = new Float32Array(totalSparks);
      d.spTilt = new Float32Array(totalSparks);
      d.spH = new Float32Array(totalSparks);
      d.spScl = new Float32Array(totalSparks);
      d.spCol = new Int32Array(totalSparks);

      for (let i = 0; i < totalSparks; i += 1) {
        d.spPhase[i] = (i / totalSparks) * TAU + ctx.rngRange(-0.18, 0.18);
        d.spRad[i] = ctx.rngRange(0.68, 1.38);
        d.spSpd[i] = ctx.rngRange(2.1, 4.4) * (i % 3 === 0 ? -1 : 1);
        d.spTilt[i] = ctx.rngRange(-0.55, 0.55);
        d.spH[i] = ctx.rngRange(-0.32, 0.62);
        d.spScl[i] = ctx.rngRange(0.085, 0.165);
        const mod = i % 5;
        d.spCol[i] = mod === 0 ? PAL.r.hexCore : (mod === 2 ? PAL.r.hexViolet : PAL.r.hexMid);
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Live-track Indie chest socket + facing direction
      let alive = true;
      if (d.sid != null) {
        const ent = k.ent(d.sid);
        if (ent && ent.dead) {
          alive = false;
        } else if (ent) {
          const basis = k.socketBasis(d.sid, 'chest', _v0, _dir);
          d.cx = basis.pos.x;
          d.cy = basis.pos.y;
          d.cz = basis.pos.z;
          const dl = Math.hypot(basis.dir.x, basis.dir.z);
          if (dl > 1e-4) {
            d.fx = basis.dir.x / dl;
            d.fz = basis.dir.z / dl;
          }
        }
      }

      // Trigger Beat 3 climax once at 85ms spin-up completion
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        k.lightWorld(d.cx, 1.2, d.cz, PAL.r.hexMid, 14.5, 0.32);
        k.bloomPulse(0.54, 0.20);
        k.shake(0.14);
        clearImpactOpts();
        _vPost.set(d.cx, d.cy, d.cz);
        _impOpts.dur = 0.30;
        _impOpts.washA = PAL.r.mid;
        _impOpts.washB = PAL.r.core;
        _impOpts.shockwave = 0.36;
        _impOpts.shockDur = 0.26;
        _impOpts.colorWash = 0.16;
        _impOpts.flash = 0.14;
        k.impactPost(_impOpts);
      }

      if (!alive) {
        if (d.trackRing) d.trackRing.setVisible(false);
        if (d.masterShine) d.masterShine.setVisible(false);
        if (d.qResetRing) d.qResetRing.setVisible(false);
        if (d.cdDisc) d.cdDisc.setVisible(false);
        if (d.cdRim) d.cdRim.setVisible(false);
        if (d.flockA) {
          for (let i = 0; i < d.flockA.count; i += 1) d.flockA.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        if (d.flockB) {
          for (let i = 0; i < d.flockB.count; i += 1) d.flockB.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        return;
      }

      const inHold = t < d.holdEnd;
      const holdU = clamp01(t / d.holdEnd);
      const afterU = beats.aftermath;
      const fade = 1.0 - afterU;
      const facingYaw = Math.atan2(d.fx, d.fz);

      // Halo anchor behind Indie's shoulders (chest offset -0.38 m along facing)
      const hx = d.cx - d.fx * 0.38;
      const hy = d.cy + 0.16;
      const hz = d.cz - d.fz * 0.38;

      // Beat 2: 1.4 m concentric disc-track SDF ring at feet pulling inward during 85ms hold
      if (d.trackRing) {
        const tOp = inHold
          ? lerp(0.92, 0.55, holdU)
          : (1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.28, t)) * 0.95;
        if (tOp > 0.01) {
          const rS = inHold
            ? lerp(1.55, 0.92, easeInQuad(holdU))
            : lerp(1.05, 1.65, easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.28)));
          d.trackRing
            .setVisible(true)
            .setPos(d.cx, 0.06, d.cz)
            .setRot(-HALF_PI, 0, t * (inHold ? 9.5 : 3.0))
            .setScale(rS, rS, 1)
            .setOpacity(tOp)
            .setTime(t * 3.0);
        } else {
          d.trackRing.setVisible(false);
        }
      }

      // Beat 3: 2-frame 3.0x #FFFCE0 golden master shine dome
      if (d.masterShine) {
        const sU = remap(t, d.holdEnd, d.holdEnd + 0.22);
        if (sU > 0 && sU < 0.99) {
          const s = lerp(0.38, 1.72, easeOutExpo(sU));
          const op = (1.0 - smoothstep(0.18, 1.0, sU)) * 0.95;
          d.masterShine
            .setVisible(true)
            .setPos(d.cx, 0.05, d.cz)
            .setRot(0, t * 4.0, 0)
            .setScale(s, s * 1.05, s)
            .setOpacity(op)
            .setDissolve(sU)
            .setHdr(lerp(PAL.r.hdr, 1.2, sU))
            .setTime(t * 3.2);
        } else {
          d.masterShine.setVisible(false);
        }
      }

      // Beat 3: sharp #9B6BFF / #FFD23F Q-reset ring flashing on weapon_tip
      if (d.qResetRing) {
        const qU = remap(t, d.holdEnd, d.holdEnd + 0.32);
        if (qU > 0 && qU < 0.99) {
          if (d.sid != null && k.ent(d.sid)) {
            k.socketPos(d.sid, 'weapon_tip', _v1);
          } else {
            _v1.set(d.cx, d.cy, d.cz);
          }
          const qs = lerp(0.18, 0.72, easeOutExpo(qU));
          const qOp = 1.0 - smoothstep(0.28, 1.0, qU);
          d.qResetRing
            .setVisible(true)
            .setPos(_v1.x, _v1.y, _v1.z)
            .setRot(HALF_PI * 0.5, t * 6.0, t * 3.0)
            .setScale(qs, qs, qs)
            .setOpacity(qOp)
            .setDissolve(qU * 0.85)
            .setHdr(2.5)
            .setTime(t * 4.0);
        } else {
          d.qResetRing.setVisible(false);
        }
      }

      // Beat 1 + 4 + 5: Tilted spinning golden CD-ROM master disc halo behind shoulders
      const discScale = inHold
        ? lerp(0.45, 0.78, holdU) * (1.0 - 0.25 * beats.holdDip)
        : lerp(0.95, 1.12, easeOutBack(clamp01((t - d.holdEnd) / 0.14))) * (1.0 + 0.22 * afterU);
      const discSpin = inHold ? t * 14.0 : t * lerp(5.4, 1.4, afterU);

      if (d.cdDisc) {
        d.cdDisc
          .setVisible(fade > 0.01)
          .setPos(hx, hy, hz)
          .setRot(1.18, facingYaw, discSpin)
          .setScale(0.76 * discScale, 0.76 * discScale, 0.76 * discScale)
          .setOpacity(fade * (inHold ? 0.55 : 0.88))
          .setDissolve(afterU)
          .setHdr(inHold ? 0.65 : lerp(2.6, 1.45, clamp01((t - d.holdEnd) / 0.25)) * fade)
          .setTime(t * (inHold ? 4.5 : 2.2));
      }

      if (d.cdRim) {
        d.cdRim
          .setVisible(!inHold && fade > 0.01)
          .setPos(hx, hy, hz)
          .setRot(1.18, facingYaw, -discSpin * 0.75)
          .setScale(0.78 * discScale, 0.42, 0.78 * discScale)
          .setOpacity(fade * (0.72 + 0.25 * beats.climax))
          .setDissolve(afterU)
          .setHdr(lerp(PAL.r.hdr, 1.75, clamp01((t - d.holdEnd) / 0.2)) * fade)
          .setTime(t * 2.8);
      }

      // Beat 4 + 5: 64 orbiting gold-violet framerate sparks (single 'glint' InstancedMesh draw)
      const swarmVis = !inHold && fade > 0.01;
      const spawnGrow = easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.22));
      const localT = Math.max(0, t - d.holdEnd);
      updateGoldMasterFlockGroup(d.flockA, 0, d, swarmVis, spawnGrow, localT, afterU, fade, beats.climax);
      updateGoldMasterFlockGroup(d.flockB, perGroup, d, swarmVis, spawnGrow, localT, afterU, fade, beats.climax);
    },
    onDispose() {
      if (sid != null) {
        const cur = activeGoldMaster.get(sid);
        if (cur && cur.handle === handle) activeGoldMaster.delete(sid);
      }
    },
  });

  if (sid != null) {
    activeGoldMaster.set(sid, { handle });
  }

  return true;
}

// ---------------------------------------------------------------------------
// Module Export Contract
// ---------------------------------------------------------------------------
export default {
  atk: {
    upgraded: true,
    topology: 'Flocking Swarm',
    speed: 1750,
    fire(k, a, fromPos, toPos) {
      return fireAutoAttack(k, a, fromPos, toPos);
    },
    hit(k, a, hitPos) {
      hitAutoAttack(k, a, hitPos);
    },
  },

  q: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      return castQTumble(k, m);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      k.lightWorld(x * S, 0.9, y * S, PAL.q.hexMint, 6.0, 0.18);
    },
  },

  w: {
    upgraded: true,
    topology: 'Orthogonal Cage',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'hit') {
        if (m.id != null && k.ent(m.id)) {
          k.socketPos(m.id, 'chest', _v0);
          spawnCrashDialogImpact(k, m.sid, m.id, _v0.x, _v0.y, _v0.z);
        } else if (fin(m.x, m.y)) {
          spawnCrashDialogImpact(k, m.sid, m.id, m.x * S, 0.72, m.y * S);
        }
        return false;
      }
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      return castWCrashReport(k, m);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      spawnCrashDialogImpact(k, m ? m.sid : null, null, x * S, 0.72, y * S);
    },
  },

  e: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'tp' || m.k === 'blink') {
        return castESaveRecast(k, m);
      }
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      const me = k.me(m);
      const px = fin(m.x) ? m.x : me.x;
      const py = fin(m.y) ? m.y : me.y;
      castESavePlant(k, m, px, py);
      return true;
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      castESavePlant(k, m || {}, x, y);
    },
  },

  r: {
    upgraded: true,
    topology: 'Flocking Swarm',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      return castRGoldMaster(k, m);
    },
    land(k, m) {
      castRGoldMaster(k, m || {});
    },
  },
};

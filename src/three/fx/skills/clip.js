/**
 * Champion AAA 3D VFX Module: Clip (`clip`) — the Content Creator.
 *
 * Implements all 5 locked 3D silhouettes, programmer-office content-creator studio
 * hardware motifs, 3-value HDR selective-bloom palettes (hot cores > 1.05 only),
 * 5-beat choreography (pre-impact hold + climax), depth-softened shaders, and
 * bone/socket anchors:
 *  - AA : Linear Rail                — 35mm tangerine film-frame sprocket bolt + shutter-click flash
 *  - Q  : Angular Cone               — Cold Open black-and-amber studio clapperboard jaws + tungsten wedge & flash-bolt
 *  - W  : Curved Refractive Dome/Wall — Ring Light levitating LED halo + 400px soft-box studio light dome (maxActive: 1)
 *  - E  : Fault-Line Rupture         — Jump Cut spliced orange celluloid tear + timecode scissors + 3s origin recast anchor
 *  - R  : Orthogonal Cage            — Go Live rotating 3D crimson REC viewfinder brackets + 1.5Hz tally orb + broadcast hop trail
 *
 * Plain JavaScript ES module (Three.js r160), deterministic PRNG only, zero per-frame
 * heap allocations, and 100% scrubbable evaluateAt(t) timelines.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInQuad,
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
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#361908', mid: '#FF6B35', core: '#FFF5D6',
    hexDark: 0x361908, hexMid: 0xff6b35, hexCore: 0xfff5d6, hdr: 2.0,
  },
  q: {
    dark: '#382406', mid: '#FFD23F', core: '#FFFFFF',
    hexDark: 0x382406, hexMid: 0xffd23f, hexCore: 0xffffff, hdr: 2.6,
  },
  w: {
    dark: '#2E2A20', mid: '#FFFFFF', core: '#FFF6C2', warm: '#FFD23F',
    hexDark: 0x2e2a20, hexMid: 0xffffff, hexCore: 0xfff6c2, hexWarm: 0xffd23f, hdr: 2.5,
  },
  e: {
    dark: '#3B1608', mid: '#FF6B35', core: '#FFFFFF',
    hexDark: 0x3b1608, hexMid: 0xff6b35, hexCore: 0xffffff, hexSteel: 0xcfd6df, hdr: 2.7,
  },
  r: {
    dark: '#3D0A0E', mid: '#FF2938', core: '#FFFFFF',
    hexDark: 0x3d0a0e, hexMid: 0xff2938, hexCore: 0xffffff, hdr: 3.0,
  },
};

// Module-level pre-allocated scratch vectors & option objects (strict zero per-frame alloc)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _postPos = new THREE.Vector3();
const _trailPt = new THREE.Vector3();

const _impOpts = {
  worldPos: _postPos,
  dur: 0.28,
  washA: '#FF6B35',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.24,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.04,
  impactMode: 1,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

function resetImpactOpts() {
  _impOpts.worldPos = _postPos;
  _impOpts.dur = 0.28;
  _impOpts.washA = '#FF6B35';
  _impOpts.washB = '#FFFFFF';
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.24;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.04;
  _impOpts.impactMode = 1;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

// Per-caster active registries (bounded, replaced cleanly with zero leaks)
const activeRingLights = new Map();
const fadingRingLights = new Map();
const activeSpliceAnchors = new Map();
const activeLiveRigs = new Map();

// ---------------------------------------------------------------------------
// Shared Pure Helpers (Zero Allocation, Deterministic)
// ---------------------------------------------------------------------------
function casterKey(sid) {
  return sid != null ? sid : '__clip_default__';
}

function isLiveActive(k, sid) {
  if (sid != null) {
    const rig = activeLiveRigs.get(casterKey(sid));
    if (rig && rig.isAlive()) return true;
    if (typeof k.kitTags === 'function') {
      const tags = k.kitTags(sid);
      if (tags && tags.live && tags.live !== '0' && tags.live !== 'false') return true;
    }
  }
  return false;
}

function resolveAimDir(k, m, outVec) {
  if (m && fin(m.dx, m.dy)) {
    const l = Math.hypot(m.dx, m.dy);
    if (l > 1e-4) {
      outVec.set(m.dx / l, 0, m.dy / l);
      return outVec;
    }
  }
  if (m && fin(m.x0, m.y0, m.x1, m.y1)) {
    const dx = m.x1 - m.x0;
    const dz = m.y1 - m.y0;
    const l = Math.hypot(dx, dz);
    if (l > 1e-4) {
      outVec.set(dx / l, 0, dz / l);
      return outVec;
    }
  }
  if (m && fin(m.a)) {
    outVec.set(Math.cos(m.a), 0, Math.sin(m.a));
    return outVec;
  }
  const basis = k.socketBasis(m && m.sid, 'weapon_tip', _v3, _dir);
  const l = Math.hypot(basis.dir.x, basis.dir.z);
  if (l > 1e-4) {
    outVec.set(basis.dir.x / l, 0, basis.dir.z / l);
    return outVec;
  }
  outVec.set(1, 0, 0);
  return outVec;
}

function hideInstance(group, idx) {
  if (group) group.setInstance(idx, 0, 0, 0, 0, 0, 0, 0, 0, 0);
}

/**
 * Places a 3D box strut connecting (ax, ay, az) -> (bx, by, bz) inside a custom InstancedMesh group.
 */
function placeSegment(group, idx, ax, ay, az, bx, by, bz, widthX, heightY, colorHex, hdr) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len <= 1e-4 || widthX <= 1e-4 || heightY <= 1e-4) {
    hideInstance(group, idx);
    return;
  }
  const invLen = 1 / len;
  const ux = dx * invLen;
  const uy = dy * invLen;
  const uz = dz * invLen;
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const mz = (az + bz) * 0.5;
  const ry = Math.asin(ux < -1 ? -1 : ux > 1 ? 1 : ux);
  const rx = Math.atan2(-uy, uz);
  group.setInstance(idx, mx, my, mz, rx, ry, 0, widthX, heightY, len, colorHex, hdr);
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
// 1. Basic Attack (AA) — Linear Rail (35mm Film-Frame Sprocket Bolt)
// ---------------------------------------------------------------------------
function fireAutoAttack(k, a, fromPos, toPos) {
  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx = toPos.x;
  const ty = toPos.y;
  const tz = toPos.z;

  const dist = Math.hypot(tx - fx, tz - fz);
  const invDist = dist > 1e-4 ? 1 / dist : 0;
  const dx = dist > 1e-4 ? (tx - fx) * invDist : 1;
  const dz = dist > 1e-4 ? (tz - fz) * invDist : 0;
  const rx = -dz;
  const rz = dx;
  const yaw = Math.atan2(dx, dz);

  const live = isLiveActive(k, a && a.f);
  const colDark = live ? PAL.r.dark : PAL.aa.dark;
  const colMid = live ? PAL.r.mid : PAL.aa.mid;
  const colCore = live ? PAL.r.core : PAL.aa.core;
  const hexDark = live ? PAL.r.hexDark : PAL.aa.hexDark;
  const hexMid = live ? PAL.r.hexMid : PAL.aa.hexMid;
  const hexCore = live ? PAL.r.hexCore : PAL.aa.hexCore;
  const hdrPeak = live ? 2.4 : PAL.aa.hdr;

  const holdSec = 0.025; // 25ms shutter click
  const flightSec = Math.min(0.60, Math.max(0.045, dist / 21.0)); // 2100 px/s = 21.0 u/s
  const fadeSec = 0.16;
  const dur = holdSec + flightSec + fadeSec;

  if (a && a.f != null) {
    k.recoil(a.f, 'atk', 0.30);
    k.pulseRim(a.f, hexMid, live ? 1.15 : 0.85, 0.14);
  }

  const tickCount = k.lite ? 4 : 6;
  // 2 dark celluloid border rails + 1 hot exposure window + tickCount fading sprocket ticks
  const boxTotal = 3 + tickCount;

  k.spawnEffect({
    dur,
    buildupEnd: holdSec,
    telegraphEnd: holdSec,
    holdStart: 0.005,
    holdEnd: holdSec,
    climaxEnd: holdSec + 0.045,
    sustainEnd: holdSec + flightSec,
    hdrPeak,
    onInit(ctx) {
      const d = ctx.data;
      // Crisp shutter-click rectangular camera-flash glint at weapon_tip
      d.shutter = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: colMid,
        secondary: colDark,
        core: colCore,
        spinDir: 0.4,
      });
      // Linear rail sprocket filament bolt
      d.lance = ctx.mesh('beam', 'beam', {
        dark: colDark,
        mid: colMid,
        core: colCore,
        scrollSpeed: 6.2,
        hdrBoost: hdrPeak,
        additive: true,
      });
      // Taut 35mm film-strip trail
      d.trail = ctx.trail({
        dark: colDark,
        mid: colMid,
        core: colCore,
        scrollSpeed: 4.5,
        hdrBoost: live ? 2.1 : 1.75,
      });
      // 35mm film-frame sprocket borders + fading sprocket-hole ticks
      d.sprockets = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: boxTotal,
        life: dur + 0.05,
        colorA: colMid,
        colorB: colCore,
        hdr: hdrPeak,
      });
      d.boltLen = Math.min(0.85, Math.max(0.38, dist * 0.20));
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inHold = t < holdSec;
      const flightU = clamp01((t - holdSec) / flightSec);
      const afterU = clamp01((t - (holdSec + flightSec)) / fadeSec);

      // Shutter-click rectangular flash glint at weapon_tip (0 -> 75ms)
      if (d.shutter) {
        const sU = remap(t, 0, 0.075);
        if (sU >= 1) {
          d.shutter.setVisible(false);
        } else {
          const snap = t < holdSec ? lerp(0.52, 0.24, t / holdSec) : lerp(0.58, 0.16, easeOutCubic((t - holdSec) / 0.05));
          d.shutter.setVisible(true);
          d.shutter.setPos(fx + dx * 0.14, fy, fz + dz * 0.14);
          d.shutter.mesh.lookAt(ctx.cameraPos);
          d.shutter.setScale(snap * 1.25, snap * 0.85, 1);
          d.shutter.setOpacity((1 - sU) * (t < holdSec ? 0.85 : 1.0));
          d.shutter.setTime(t * 2.5);
        }
      }

      // Linear rail bolt core
      if (d.lance) {
        if (inHold || afterU >= 0.98) {
          d.lance.setVisible(false);
        } else {
          const tailU = Math.max(0, flightU - d.boltLen * invDist);
          const px = lerp(fx, tx, tailU);
          const py = lerp(fy, ty, tailU);
          const pz = lerp(fz, tz, tailU);
          const segLen = Math.max(0.18, (flightU - tailU) * dist);
          d.lance.mesh.position.set(px, py, pz);
          d.lance.mesh.lookAt(tx, ty, tz);
          d.lance.setScale(0.28, 0.16, segLen);
          d.lance.setOpacity((1 - afterU) * (0.85 + 0.15 * beats.climax));
          d.lance.setDissolve(afterU);
          d.lance.setHdr(hdrPeak * (0.9 + 0.18 * beats.climax));
          d.lance.setTime(t);
          d.lance.setVisible(true);
        }
      }

      // Deterministic scrubbable film ribbon trail
      if (d.trail) {
        if (inHold || afterU >= 0.98) {
          d.trail.setVisible(false);
        } else {
          const headU = flightU;
          const spanU = Math.min(0.42, 1.35 * invDist);
          populateSegmentTrail(
            d.trail,
            fx, fy, fz,
            tx, ty, tz,
            headU, spanU,
            k.lite ? 4 : 6,
            0.14 * (1 - afterU * 0.8),
            ctx.cameraPos,
          );
          d.trail.setOpacity((1 - afterU) * 0.82);
          d.trail.setTime(t);
        }
      }

      // 35mm film-frame sprocket housing + fading rectangular sprocket ticks
      if (d.sprockets) {
        const hx = lerp(fx, tx, flightU);
        const hy = lerp(fy, ty, flightU);
        const hz = lerp(fz, tz, flightU);

        if (inHold || afterU >= 0.85) {
          hideInstance(d.sprockets, 0);
          hideInstance(d.sprockets, 1);
          hideInstance(d.sprockets, 2);
        } else {
          const frameFade = 1 - afterU;
          const railW = 0.045 * frameFade;
          const railH = 0.035 * frameFade;
          const railLen = 0.42 * frameFade;
          const sideOff = 0.11;
          // Dark celluloid top/bottom film rails (hdr 0.72 -> crisp matte silhouette, no bloom)
          d.sprockets.setInstance(0, hx + rx * sideOff, hy, hz + rz * sideOff, 0, yaw, 0, railW, railH, railLen, hexDark, 0.72);
          d.sprockets.setInstance(1, hx - rx * sideOff, hy, hz - rz * sideOff, 0, yaw, 0, railW, railH, railLen, hexDark, 0.72);
          // Hot exposure window core (hdr > 1.05 -> selective bloom)
          d.sprockets.setInstance(2, hx, hy, hz, 0, yaw, 0, 0.14 * frameFade, 0.028 * frameFade, 0.24 * frameFade, hexCore, hdrPeak);
        }

        // Perforated sprocket-hole ticks left behind along the traversed rail
        for (let i = 0; i < tickCount; i += 1) {
          const idx = 3 + i;
          const uTick = (i + 0.5) / tickCount;
          if (inHold || flightU < uTick) {
            hideInstance(d.sprockets, idx);
            continue;
          }
          const passT = holdSec + uTick * flightSec;
          const tickAge = clamp01((t - passT) / 0.18);
          if (tickAge >= 1) {
            hideInstance(d.sprockets, idx);
            continue;
          }
          const sideSign = (i & 1) === 0 ? 1 : -1;
          const sideDist = 0.13 + tickAge * 0.04;
          const px = lerp(fx, tx, uTick) + rx * sideDist * sideSign;
          const py = lerp(fy, ty, uTick) + 0.02 * (1 - tickAge);
          const pz = lerp(fz, tz, uTick) + rz * sideDist * sideSign;
          const sc = (1 - tickAge) * (afterU > 0 ? 0.55 : 1.0);
          // Mid tangerine or live crimson sprocket ticks (hdr 0.92 -> clean crisp ticks without bloom bloat)
          d.sprockets.setInstance(
            idx,
            px, py, pz,
            0, yaw, 0,
            0.055 * sc, 0.025 * sc, 0.095 * sc,
            tickAge < 0.25 ? hexCore : hexMid,
            tickAge < 0.25 ? 1.55 : 0.92,
          );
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
  const live = isLiveActive(k, a && a.f);
  const colDark = live ? PAL.r.dark : PAL.aa.dark;
  const colMid = live ? PAL.r.mid : PAL.aa.mid;
  const colCore = live ? PAL.r.core : PAL.aa.core;
  const hexMid = live ? PAL.r.hexMid : PAL.aa.hexMid;
  const hdrPeak = live ? 2.4 : PAL.aa.hdr;

  k.lightWorld(hx, hy + 0.15, hz, hexMid, live ? 6.0 : 4.5, 0.12);

  k.spawnEffect({
    dur: 0.26,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0,
    holdEnd: 0.012,
    climaxEnd: 0.08,
    sustainEnd: 0.14,
    hdrPeak,
    onInit(ctx) {
      const d = ctx.data;
      // Crisp warm frame-crop snap flash
      d.crop = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: colMid,
        secondary: colDark,
        core: colCore,
        spinDir: 1.2,
      });
      // 4 seeded tangerine (or crimson) film-grain flecks
      d.flecks = ctx.burstInstanced('box', {
        origin: { x: hx, y: hy, z: hz },
        count: 4,
        delay: 0.01,
        life: 0.24,
        speedMin: 1.6,
        speedMax: 3.6,
        upMin: 0.6,
        upMax: 2.0,
        gravity: 6.5,
        scaleMin: 0.055,
        scaleMax: 0.095,
        aspectX: 1.45,
        aspectY: 0.45,
        aspectZ: 0.45,
        colorA: colCore,
        colorB: colMid,
        hdr: hdrPeak,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.crop) {
        const s = lerp(0.28, 0.82, easeOutExpo(beats.progress));
        d.crop.setVisible(beats.aftermath < 0.98);
        d.crop.setPos(hx, hy, hz);
        d.crop.mesh.lookAt(ctx.cameraPos);
        d.crop.setScale(s * 1.18, s * 0.85, 1);
        d.crop.setOpacity((1 - beats.aftermath) * (0.9 + 0.1 * beats.climax));
        d.crop.setTime(t * 3.0);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 2. Q — Cold Open (projectile) | Topology: Angular Cone
// ---------------------------------------------------------------------------
function spawnQImpactFlash(k, hx, hy, hz) {
  k.lightWorld(hx, hy + 0.25, hz, PAL.q.hexMid, 7.5, 0.18);

  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0,
    holdEnd: 0.015,
    climaxEnd: 0.10,
    sustainEnd: 0.20,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Golden exposure crop-frame flash
      d.crop = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 1.8,
      });
      // Crisp tungsten exposure ring
      d.ring = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 4.5,
        hdrBoost: PAL.q.hdr,
      });
      // 10 seeded warm film-grain sparks drifting downward
      d.grain = ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        count: k.lite ? 6 : 10,
        delay: 0.01,
        life: 0.40,
        speedMin: 1.2,
        speedMax: 3.4,
        upMin: 0.4,
        upMax: 1.8,
        gravity: 5.2,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const fade = 1 - beats.aftermath;
      if (d.crop) {
        const s = lerp(0.45, 1.35, easeOutExpo(beats.progress));
        d.crop.setVisible(fade > 0.02);
        d.crop.setPos(hx, hy, hz);
        d.crop.mesh.lookAt(ctx.cameraPos);
        d.crop.setScale(s * 1.2, s * 0.88, 1);
        d.crop.setOpacity(fade);
        d.crop.setTime(t * 2.4);
      }
      if (d.ring) {
        const r = lerp(0.28, 1.05, easeOutCubic(beats.progress));
        d.ring.setVisible(fade > 0.02);
        d.ring.setPos(hx, hy, hz);
        d.ring.mesh.lookAt(ctx.cameraPos);
        d.ring.setScale(r, r, 0.35 * fade);
        d.ring.setOpacity(fade * 0.9);
        d.ring.setDissolve(beats.aftermath);
        d.ring.setHdr(lerp(PAL.q.hdr, 1.1, beats.aftermath));
        d.ring.setTime(t);
      }
    },
  });
}

function castQColdOpen(k, m) {
  const sid = m.sid;
  const me = k.me(m);
  const x0Sim = fin(m.x) ? m.x : me.x;
  const y0Sim = fin(m.y) ? m.y : me.y;

  const aim = resolveAimDir(k, m, _dir);
  const dx = aim.x;
  const dz = aim.z;
  const rx = -dz;
  const rz = dx;
  const yaw = Math.atan2(dx, dz);
  const angSim = Math.atan2(dz, dx);

  const rangeSim = fin(m.range) && m.range > 40 ? m.range : 700;
  const speedSim = fin(m.speed) && m.speed > 100 ? m.speed : 1900;
  const widthSim = fin(m.width) && m.width > 10 ? m.width : 60;
  const rangeW = rangeSim * S;
  const widthW = widthSim * S;

  // Resolve weapon_tip socket for clapperboard snap origin
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
  } else {
    _v0.set(x0Sim * S, 0.92, y0Sim * S);
  }
  const wx0 = _v0.x;
  const wy0 = _v0.y;
  const wz0 = _v0.z;
  const wx1 = wx0 + dx * rangeW;
  const wz1 = wz0 + dz * rangeW;

  // Beat 1 anticipation recoil + golden rim pulse
  if (sid != null) {
    k.recoil(sid, 'q', 0.48);
    k.pulseRim(sid, PAL.q.hexMid, 1.2, 0.18);
  }

  // Beat 2 authoritative 700x60 corridor telegraph (0 -> 70ms)
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: x0Sim,
      y: y0Sim,
      mode: 2,
      a: rangeW,
      b: widthW * 0.5,
      ext: rangeW * 1.05,
      rot: -angSim,
      color: PAL.q.hexMid,
      delay: 0.07,
    });
  }

  const holdEnd = 0.045; // 45ms studio clapperboard slate clap
  const flightDur = Math.min(0.45, Math.max(0.14, rangeSim / speedSim)); // <= 0.368s
  const sustainEnd = holdEnd + flightDur;
  const afterDur = 0.42;
  const dur = sustainEnd + afterDur;

  // Clapperboard hardware + 6 diagonal black-and-yellow slate-bar ticks in 1 shared InstancedMesh group
  // Indices:
  //   0     = lower slate board body (dark matte)
  //   1..2  = lower slate amber data lines
  //   3     = upper hinged clapper arm base (dark matte)
  //   4..7  = 4 alternating amber/dark diagonal chevron stripes along top jaw
  //   8..13 = 6 diagonal black-and-yellow slate-bar ticks fanning across the 45-deg muzzle wedge
  const totalBoxes = 14;

  k.spawnEffect({
    dur,
    buildupEnd: 0.032,
    telegraphEnd: holdEnd,
    holdStart: 0.025,
    holdEnd,
    climaxEnd: holdEnd + 0.085,
    sustainEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // 45-degree Angular Cone tungsten muzzle blast wedge
      d.cone = ctx.mesh('ribbon', 'coneWedge', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 4.8,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Crisp muzzle flash collar perpendicular to shot axis
      d.collar = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.q.hdr,
      });

      // Razor tungsten flash-bolt volumetric lance
      d.bolt = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 7.2,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Crisp dynamic ribbon trail behind the tungsten bolt
      d.trail = ctx.trail({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 5.0,
        hdrBoost: 2.1,
      });

      // Stylized studio clapperboard jaws + 6 diagonal muzzle slate-bar ticks
      d.slate = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: totalBoxes,
        life: dur + 0.05,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: PAL.q.hdr,
      });

      // 10 seeded warm film-grain sparks drifting downward in Beat 5 aftermath
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: wx0 + dx * 0.55, y: wy0, z: wz0 + dz * 0.55 },
        dir: { x: dx, z: dz },
        coneSpread: 0.78, // ~45 deg muzzle cone
        count: k.lite ? 6 : 10,
        delay: holdEnd,
        life: 0.44,
        speedMin: 2.2,
        speedMax: 5.2,
        upMin: 0.4,
        upMax: 1.9,
        gravity: 5.6,
        scaleMin: 0.09,
        scaleMax: 0.19,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.25,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inHold = t < holdEnd;
      const postT = Math.max(0, t - holdEnd);
      const flightU = clamp01(postT / flightDur);
      const coneFade = clamp01(postT / 0.36);
      const afterU = beats.aftermath;

      if (inHold) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.45, 0.16);
        k.lightWorld(wx0 + dx * 0.75, wy0 + 0.15, wz0 + dz * 0.75, PAL.q.hexMid, 10, 0.20);
        k.shake(0.045);
        resetImpactOpts();
        _postPos.set(wx0 + dx * 0.75, wy0, wz0 + dz * 0.75);
        _impOpts.dur = 0.22;
        _impOpts.shockwave = 0.22;
        _impOpts.shockDur = 0.20;
        _impOpts.flash = 0.16;
        _impOpts.colorWash = 0.07;
        _impOpts.washA = PAL.q.mid;
        _impOpts.washB = PAL.q.core;
        k.impactPost(_impOpts);
      }

      // 1. Oversized Studio Clapperboard Jaws (open 48 deg -> slam shut at t=45ms) + 6 Muzzle Slate Ticks
      if (d.slate) {
        const slateVis = t < holdEnd + 0.24;
        const slateFade = t < holdEnd ? 1 : 1 - smoothstep(holdEnd + 0.08, holdEnd + 0.24, t);
        if (!slateVis || slateFade <= 0.01) {
          for (let i = 0; i < 8; i += 1) hideInstance(d.slate, i);
        } else {
          // Hinge anchored just ahead of weapon_tip, angled horizontally across shot axis
          const cx = wx0 + dx * 0.28;
          const cy = wy0 + 0.06;
          const cz = wz0 + dz * 0.28;
          const jawScale = slateFade * (t < holdEnd ? lerp(0.85, 1.05, t / holdEnd) : 1.0 + 0.12 * beats.climax);

          // Upper jaw angle: opens to 48 deg (0.838 rad), slams shut to 0 deg at holdEnd
          let openAng = 0;
          if (t < 0.025) {
            openAng = lerp(0.28, 0.838, easeOutQuad(t / 0.025));
          } else if (t < holdEnd) {
            openAng = lerp(0.838, 0.0, easeInQuad((t - 0.025) / (holdEnd - 0.025)));
          }

          // Lower matte black-amber slate board (below hinge, hdr 0.70 -> zero bloom)
          d.slate.setInstance(
            0,
            cx, cy - 0.22 * jawScale, cz,
            0, yaw, 0,
            0.66 * jawScale, 0.38 * jawScale, 0.06 * jawScale,
            PAL.q.hexDark, 0.70,
          );
          // Lower slate horizontal tungsten info strips (hdr 0.90)
          d.slate.setInstance(
            1,
            cx + dx * 0.036, cy - 0.16 * jawScale, cz + dz * 0.036,
            0, yaw, 0,
            0.52 * jawScale, 0.038 * jawScale, 0.02 * jawScale,
            PAL.q.hexMid, 0.92,
          );
          d.slate.setInstance(
            2,
            cx + dx * 0.036, cy - 0.27 * jawScale, cz + dz * 0.036,
            0, yaw, 0,
            0.40 * jawScale, 0.032 * jawScale, 0.02 * jawScale,
            PAL.q.hexCore, 1.35,
          );

          // Hinged upper striped clapper bar (pivots from left hinge corner)
          const hingeX = cx - rx * 0.32 * jawScale;
          const hingeY = cy + 0.02 * jawScale;
          const hingeZ = cz - rz * 0.32 * jawScale;
          const cosA = Math.cos(openAng);
          const sinA = Math.sin(openAng);
          const armHalf = 0.33 * jawScale;
          const tipX = hingeX + rx * (armHalf * 2.0 * cosA);
          const tipY = hingeY + (armHalf * 2.0 * sinA);
          const tipZ = hingeZ + rz * (armHalf * 2.0 * cosA);

          // Main dark clapper jaw bar
          placeSegment(
            d.slate, 3,
            hingeX, hingeY, hingeZ,
            tipX, tipY, tipZ,
            0.065 * jawScale, 0.095 * jawScale,
            PAL.q.hexDark, 0.72,
          );

          // 4 alternating amber/hot-white stripes along upper clapper bar
          const clapHot = !inHold && beats.climax > 0.25;
          for (let s = 0; s < 4; s += 1) {
            const u0 = (s + 0.15) / 4.2;
            const u1 = u0 + 0.13;
            const ax = lerp(hingeX, tipX, u0) + dx * 0.038;
            const ay = lerp(hingeY, tipY, u0);
            const az = lerp(hingeZ, tipZ, u0) + dz * 0.038;
            const bx = lerp(hingeX, tipX, u1) + dx * 0.038;
            const by = lerp(hingeY, tipY, u1);
            const bz = lerp(hingeZ, tipZ, u1) + dz * 0.038;
            placeSegment(
              d.slate, 4 + s,
              ax, ay, az,
              bx, by, bz,
              0.032 * jawScale, 0.085 * jawScale,
              clapHot ? PAL.q.hexCore : PAL.q.hexMid,
              clapHot ? PAL.q.hdr : 0.94,
            );
          }
        }

        // 6 diagonal black-and-yellow slate-bar ticks along the 45-degree muzzle wedge
        for (let i = 0; i < 6; i += 1) {
          const idx = 8 + i;
          if (inHold || coneFade >= 0.98) {
            hideInstance(d.slate, idx);
            continue;
          }
          const sideFrac = (i / 5) - 0.5; // -0.5 .. +0.5 across 45-deg fan
          const fanAng = sideFrac * 0.76; // ~44 deg total spread
          const cF = Math.cos(fanAng);
          const sF = Math.sin(fanAng);
          const fdx = dx * cF - dz * sF;
          const fdz = dx * sF + dz * cF;
          const radOut = lerp(0.55, 2.45 + (i % 2) * 0.45, easeOutExpo(coneFade));
          const px = wx0 + fdx * radOut;
          const py = wy0 - 0.08 + Math.sin(coneFade * PI) * 0.12;
          const pz = wz0 + fdz * radOut;
          const tFade = 1 - coneFade;
          const isAmber = (i & 1) === 0;
          d.slate.setInstance(
            idx,
            px, py, pz,
            0.35, yaw + fanAng + 0.42, 0.52,
            0.09 * tFade, 0.03 * tFade, 0.34 * tFade,
            isAmber ? (beats.climax > 0.3 ? PAL.q.hexCore : PAL.q.hexMid) : PAL.q.hexDark,
            isAmber ? (beats.climax > 0.3 ? PAL.q.hdr : 0.94) : 0.72,
          );
        }
      }

      // 2. Angular Cone 45-deg Tungsten Muzzle Wedge
      if (d.cone) {
        if (coneFade >= 0.99) {
          d.cone.setVisible(false);
        } else if (inHold) {
          // Subtle crisp tungsten bracket preview during anticipation
          const preU = t / holdEnd;
          d.cone.setVisible(true);
          d.cone.setPos(wx0 + dx * 0.15, wy0 - 0.06, wz0 + dz * 0.15);
          d.cone.setRot(0, yaw, 0);
          d.cone.setScale(0.72, 0.55, lerp(0.7, 1.15, preU));
          d.cone.setOpacity(0.28 * (1 - 0.45 * beats.holdDip));
          d.cone.setDissolve(0);
          d.cone.setHdr(1.0);
          d.cone.setTime(t);
        } else {
          // 2-frame tungsten wedge blast expanding cleanly across 45 deg
          const burstU = easeOutExpo(coneFade);
          const reach = lerp(0.95, 2.95, burstU);
          const spreadW = lerp(0.85, 2.35, burstU);
          d.cone.setVisible(true);
          d.cone.setPos(wx0 + dx * 0.18, wy0 - 0.08, wz0 + dz * 0.18);
          d.cone.setRot(0, yaw, 0);
          d.cone.setScale(spreadW, 0.95 * (1 - coneFade * 0.45), reach);
          d.cone.setOpacity((1 - coneFade) * (0.78 + 0.22 * beats.climax));
          d.cone.setDissolve(smoothstep(0.25, 1.0, coneFade));
          d.cone.setHdr(lerp(PAL.q.hdr, 1.15, coneFade));
          d.cone.setTime(t * 2.2);
        }
      }

      // 3. Muzzle Shock Collar
      if (d.collar) {
        const cU = clamp01(postT / 0.22);
        if (inHold || cU >= 0.99) {
          d.collar.setVisible(false);
        } else {
          const r = lerp(0.24, 0.92, easeOutExpo(cU));
          d.collar.setVisible(true);
          d.collar.setPos(wx0 + dx * (0.35 + cU * 0.45), wy0, wz0 + dz * (0.35 + cU * 0.45));
          d.collar.setRot(0, yaw, cU * 1.4);
          d.collar.setScale(r, r, 0.36 * (1 - cU * 0.6));
          d.collar.setOpacity((1 - cU) * 0.92);
          d.collar.setDissolve(cU);
          d.collar.setHdr(lerp(PAL.q.hdr, 1.2, cU));
          d.collar.setTime(t);
        }
      }

      // 4. Razor Tungsten Flash-Bolt streaking 700 px at 1900 px/s
      if (d.bolt) {
        if (inHold || afterU >= 0.85) {
          d.bolt.setVisible(false);
        } else {
          const boltLen = Math.min(2.15, rangeW * 0.32);
          const headDist = rangeW * flightU;
          const tailDist = Math.max(0, headDist - boltLen);
          const segLen = Math.max(0.32, headDist - tailDist);
          const rad = widthW * (0.62 + 0.25 * beats.climax) * (1 - afterU * 0.7);
          d.bolt.setVisible(true);
          d.bolt.setPos(wx0 + dx * tailDist, wy0, wz0 + dz * tailDist);
          d.bolt.setRot(0, yaw, 0);
          d.bolt.setScale(rad, rad * 0.65, segLen);
          d.bolt.setOpacity((1 - afterU) * 0.96);
          d.bolt.setDissolve(afterU);
          d.bolt.setHdr(lerp(PAL.q.hdr, 1.35, afterU));
          d.bolt.setTime(t * 2.0);
        }
      }

      // 5. Crisp Dynamic Ribbon Trail behind the tungsten flash-bolt
      if (d.trail) {
        if (inHold || afterU >= 0.92) {
          d.trail.setVisible(false);
        } else {
          populateSegmentTrail(
            d.trail,
            wx0, wy0, wz0,
            wx1, wy0, wz1,
            flightU,
            0.34,
            k.lite ? 5 : 8,
            widthW * 0.42 * (1 - afterU * 0.85),
            ctx.cameraPos,
          );
          d.trail.setOpacity((1 - afterU) * 0.88);
          d.trail.setTime(t);
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 3. W — Ring Light (summon, aura 400 px, 6000 ms, maxActive: 1)
//    Topology: Curved Refractive Dome/Wall
// ---------------------------------------------------------------------------
function castWRingLight(k, m) {
  const sid = m.sid;
  const key = casterKey(sid);
  const me = k.me(m);
  const at = k.at(m);
  const txSim = fin(m.x) ? m.x : at.x;
  const tySim = fin(m.y) ? m.y : at.y;
  const auraRadiusSim = fin(m.r) && m.r > 50 ? m.r : 400;
  const auraRadiusW = auraRadiusSim * S; // 4.0 u
  const lifeSec = Math.max(1.5, Math.min(8.0, (m.ms || 6000) / 1000));
  const speedSim = fin(m.speed) && m.speed > 100 ? m.speed : 1400;
  const summonId = m.id !== undefined ? m.id : null;

  // Enforce maxActive: 1 — cleanly dim out any active Ring Light for this caster (zero leaked meshes)
  const prevFading = fadingRingLights.get(key);
  if (prevFading && prevFading.handle && prevFading.handle.isAlive()) {
    prevFading.handle.stop();
  }
  fadingRingLights.delete(key);

  const prevActive = activeRingLights.get(key);
  if (prevActive && prevActive.handle && prevActive.handle.isAlive()) {
    prevActive.triggerDimOut();
    fadingRingLights.set(key, prevActive);
  }
  activeRingLights.delete(key);

  // Resolve launch origin at weapon_tip socket
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
  } else {
    _v0.set(me.x * S, 0.95, me.y * S);
  }
  const ox = _v0.x;
  const oy = _v0.y;
  const oz = _v0.z;
  const tx = txSim * S;
  const tz = tySim * S;
  const hoverY = 2.3;

  const distW = Math.hypot(tx - ox, tz - oz);
  const spinUpEnd = 0.05; // 50ms studio-bulb hum off weapon_tip
  const travelSec = Math.min(0.45, Math.max(0.06, distW / (speedSim * S)));
  const arrivalT = spinUpEnd + travelSec;
  const holdEnd = arrivalT + 0.05; // 50ms dimmer ballast pause on arrival -> ignition
  const sustainEnd = holdEnd + lifeSec;
  const dimmerSec = 0.50; // 6.0 -> 6.5s smooth studio dimmer fade
  const dur = sustainEnd + dimmerSec;

  // Beat 1 anticipation recoil + warm studio lens rim
  if (sid != null) {
    k.recoil(sid, 'w', 0.35);
    k.pulseRim(sid, PAL.w.hexCore, 1.1, 0.22);
  }

  // Beat 2 authoritative 400px ground telegraph circle during flight + ballast pause
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: txSim,
      y: tySim,
      mode: 0,
      a: auraRadiusW,
      ext: auraRadiusW * 1.06,
      color: PAL.w.hexMid,
      delay: Math.max(0.12, holdEnd),
    });
  }

  // Hardware & rule-of-thirds ticks in 1 shared InstancedMesh group:
  //   0..3  = 4 matte black studio ring-light mounting clamps (#2E2A20, hdr 0.65 -> zero bloom)
  //   4..11 = 8 photographic rule-of-thirds perimeter ticks on exact 4.0u floor circle
  //   12..15 = 4 corner studio viewfinder L-accent posts (desktop)
  const tickCount = k.lite ? 8 : 12;
  const totalBoxes = 4 + tickCount;

  const rec = {
    handle: null,
    lastT: 0,
    forcedFadeStart: -1,
    forcedFadeDur: 0.38,
    triggerDimOut() {
      if (this.forcedFadeStart < 0) {
        this.forcedFadeStart = this.lastT;
      }
    },
  };

  const handle = k.spawnEffect({
    dur,
    buildupEnd: spinUpEnd,
    telegraphEnd: arrivalT,
    holdStart: arrivalT,
    holdEnd,
    climaxEnd: holdEnd + 0.14,
    sustainEnd,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.lastRimBucket = -1;

      // 1. Matte dark studio ring-light housing back (no bloom, crisp studio silhouette)
      d.housing = ctx.mesh('solid', 'polarRing', {
        dark: PAL.w.dark,
        mid: '#4C4639',
        core: PAL.w.mid,
        hdrBoost: 0.72,
        fresnelPower: 2.2,
        additive: false,
      });

      // 2. Luminous white-gold LED diffuser ring halo (selective bloom on inner LED rim)
      d.ledHalo = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 1.2,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      // 3. Translucent downward soft-box studio light cupola (400px / 4.0u) with DEPTH_FADE_GLSL seam
      d.dome = ctx.mesh('dome', 'energyDome', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.35,
        contactWidth: 0.78,
        hdrBoost: 1.45,
        additive: false,
      });

      // 4. Clean 400px ground perimeter soft-box rim seam
      d.floorRim = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        inner: PAL.w.warm,
        core: PAL.w.core,
        swirlTwist: 0.35,
        spinSpeed: 0.35,
        radialSpeed: 0.08,
        innerFade: 0.86,
        outerFade: 0.99,
        serration: 0.03,
        hdrBoost: 1.25,
        additive: true,
      });

      // 5. Warm center lens-flare glint inside the LED ring aperture
      d.apertureGlint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 0.45,
      });

      // 6. Mounting bezel clamps + photographic rule-of-thirds perimeter ticks
      d.hardware = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: totalBoxes,
        life: dur + 0.1,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 1.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      rec.lastT = t;

      // Handle forced dimmer fade when replaced by a second W cast (maxActive: 1)
      let dimU = beats.aftermath;
      if (rec.forcedFadeStart >= 0) {
        const fU = clamp01((t - rec.forcedFadeStart) / rec.forcedFadeDur);
        if (fU >= 1) {
          if (handle) handle.stop();
          return;
        }
        dimU = Math.max(dimU, fU);
      }

      // Resolve authoritative ring light XZ position (follows live summon unit if present)
      let px = tx;
      let pz = tz;
      const petEnt = summonId != null && typeof k.ent === 'function' ? k.ent(summonId) : null;
      if (petEnt && petEnt.alive !== false && fin(petEnt.x, petEnt.y)) {
        px = petEnt.x * S;
        pz = petEnt.y * S;
      }

      // Compute flight arc from weapon_tip -> (px, hoverY, pz)
      let curX;
      let curY;
      let curZ;
      if (t < spinUpEnd) {
        curX = ox;
        curY = oy + 0.15;
        curZ = oz;
      } else if (t < arrivalT) {
        const fU = easeOutCubic(clamp01((t - spinUpEnd) / travelSec));
        curX = lerp(ox, px, fU);
        curZ = lerp(oz, pz, fU);
        curY = lerp(oy + 0.15, hoverY, fU) + Math.sin(fU * PI) * 0.55;
      } else {
        curX = px;
        curZ = pz;
        curY = hoverY + Math.sin((t - arrivalT) * 2.2) * 0.055;
      }

      const ignited = t >= holdEnd;
      if (!ignited) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.42, 0.20);
        k.lightWorld(px, hoverY, pz, PAL.w.hexMid, 10, 0.30);
        resetImpactOpts();
        _postPos.set(px, 0.85, pz);
        _impOpts.dur = 0.24;
        _impOpts.shockwave = 0.16;
        _impOpts.shockDur = 0.22;
        _impOpts.flash = 0.15;
        _impOpts.colorWash = 0.06;
        _impOpts.washA = PAL.w.mid;
        _impOpts.washB = PAL.w.core;
        k.impactPost(_impOpts);
      }

      // Ballast hum flicker during 50ms pre-ignition hold
      const inBallast = t >= arrivalT && t < holdEnd;
      const ballastFlicker = inBallast ? (0.28 + 0.52 * Math.abs(Math.sin((t - arrivalT) * 95.0))) : 1.0;

      // Smooth studio dimmer ramp: 1.0 (lit) -> warm tungsten -> 0.0 (off)
      const litEnv = 1 - dimU;
      const keyPop = beats.climax;
      const panYaw = (t - arrivalT) * 0.40; // slow 0.4 rad/s studio pan
      const tiltPitch = ignited ? 0.34 : 0.65; // tilted downward to cast soft-box key light

      // Ally key-light shoulder rim pulse while Clip stands inside the 400px dome (2.5 Hz throttled)
      if (ignited && dimU < 0.1 && sid != null) {
        const rimBucket = Math.floor(t * 2.5);
        if (rimBucket !== d.lastRimBucket) {
          d.lastRimBucket = rimBucket;
          const ce = k.ent(sid);
          if (ce && !ce.dead && fin(ce.x, ce.y)) {
            const dCaster = Math.hypot(ce.x * S - px, ce.y * S - pz);
            if (dCaster <= auraRadiusW) {
              k.pulseRim(sid, PAL.w.hexCore, 0.85, 0.28);
            }
          }
        }
      }

      const ringScale = t < arrivalT
        ? lerp(0.32, 0.68, clamp01(t / Math.max(0.05, arrivalT)))
        : (0.72 + 0.14 * keyPop) * (0.65 + 0.35 * litEnv);

      // 1. Matte dark studio housing ring back
      if (d.housing) {
        d.housing.setVisible(litEnv > 0.01);
        d.housing.setPos(curX, curY + 0.04, curZ);
        d.housing.setRot(tiltPitch, panYaw, 0);
        d.housing.setScale(ringScale * 1.12, 0.38, ringScale * 1.12);
        d.housing.setOpacity(litEnv * 0.94);
        d.housing.setDissolve(dimU);
        d.housing.setHdr(0.72 * litEnv);
        d.housing.setTime(t);
      }

      // 2. Luminous LED diffuser ring halo (shifts warm tungsten during dimmer fade)
      if (d.ledHalo) {
        const ledHdr = !ignited
          ? 1.15 * ballastFlicker
          : lerp(PAL.w.hdr * (0.92 + 0.25 * keyPop), 0.45, easeInQuad(dimU));
        d.ledHalo.setVisible(litEnv > 0.01);
        d.ledHalo.setPos(curX, curY, curZ);
        d.ledHalo.setRot(-HALF_PI + tiltPitch, panYaw, 0);
        d.ledHalo.setScale(ringScale, ringScale, 0.34);
        d.ledHalo.setOpacity(litEnv * ballastFlicker * (ignited ? 0.96 : 0.72));
        d.ledHalo.setDissolve(dimU);
        d.ledHalo.setHdr(ledHdr);
        d.ledHalo.setTime(t);
      }

      // 3. Soft-box curved refractive studio light dome (exact 400px = 4.0u aura radius)
      if (d.dome) {
        if (!ignited || litEnv <= 0.01) {
          d.dome.setVisible(false);
        } else {
          const openU = easeOutExpo(clamp01((t - holdEnd) / 0.22));
          const rad = auraRadiusW * lerp(0.65, 1.0, openU);
          d.dome.setVisible(true);
          d.dome.setPos(px, 0.02, pz);
          d.dome.setRot(0, panYaw * 0.5, 0);
          d.dome.setScale(rad, 2.38 * openU, rad);
          d.dome.setOpacity(litEnv * (0.38 + 0.28 * keyPop));
          d.dome.setDissolve(dimU);
          d.dome.setHdr(lerp(1.45 + 0.75 * keyPop, 0.42, dimU));
          d.dome.setTime(t);
        }
      }

      // 4. Floor perimeter soft-box seam ring at exact 4.0u
      if (d.floorRim) {
        if (!ignited || litEnv <= 0.01) {
          d.floorRim.setVisible(false);
        } else {
          const openU = easeOutCubic(clamp01((t - holdEnd) / 0.18));
          d.floorRim.setVisible(true);
          d.floorRim.setPos(px, 0.045, pz);
          d.floorRim.setRot(0, panYaw * 0.3, 0);
          d.floorRim.setScale(auraRadiusW * openU, 1, auraRadiusW * openU);
          d.floorRim.setOpacity(litEnv * (0.42 + 0.32 * keyPop));
          d.floorRim.setDissolve(dimU);
          d.floorRim.setHdr(lerp(1.25 + 0.85 * keyPop, 0.40, dimU));
          d.floorRim.setTime(t);
        }
      }

      // 5. Center warm lens-flare aperture glint
      if (d.apertureGlint) {
        if (litEnv <= 0.02) {
          d.apertureGlint.setVisible(false);
        } else {
          const gScl = ringScale * (ignited ? (1.15 + 0.55 * keyPop) : 0.75);
          d.apertureGlint.setVisible(true);
          d.apertureGlint.setPos(curX, curY - 0.02, curZ);
          d.apertureGlint.mesh.lookAt(ctx.cameraPos);
          d.apertureGlint.setScale(gScl, gScl, 1);
          d.apertureGlint.setOpacity(litEnv * ballastFlicker * (ignited ? (0.48 + 0.42 * keyPop) : 0.65));
          d.apertureGlint.setTime(t * 1.4);
        }
      }

      // 6. 4 Matte Bezel Mounting Clamps + Photographic Rule-of-Thirds Perimeter Ticks
      if (d.hardware) {
        // 4 matte clamps around the levitating LED ring bezel (dark #2E2A20, hdr 0.68 -> zero bloom)
        for (let c = 0; c < 4; c += 1) {
          if (litEnv <= 0.02) {
            hideInstance(d.hardware, c);
            continue;
          }
          const cAng = panYaw + c * HALF_PI;
          const rad = ringScale * 0.96;
          const bx = curX + Math.cos(cAng) * rad;
          const bz = curZ + Math.sin(cAng) * rad;
          const by = curY - Math.sin(cAng) * rad * Math.sin(tiltPitch) * 0.45;
          d.hardware.setInstance(
            c,
            bx, by, bz,
            tiltPitch * 0.5, -cAng, 0,
            0.14 * litEnv, 0.11 * litEnv, 0.18 * litEnv,
            PAL.w.hexDark, 0.68,
          );
        }

        // Photographic rule-of-thirds ground perimeter ticks at exact 4.0u aura radius
        const showTicks = t >= spinUpEnd && litEnv > 0.02;
        const tickCol = dimU > 0.25 ? PAL.w.hexWarm : (keyPop > 0.25 ? PAL.w.hexCore : PAL.w.hexMid);
        const tickHdr = dimU > 0.25 ? lerp(0.95, 0.4, dimU) : (keyPop > 0.25 ? 2.1 : 0.94);

        for (let i = 0; i < tickCount; i += 1) {
          const idx = 4 + i;
          if (!showTicks) {
            hideInstance(d.hardware, idx);
            continue;
          }
          const a = (i / tickCount) * TWO_PI;
          const tickR = auraRadiusW * (ignited ? 1.0 : lerp(0.88, 1.0, clamp01((t - spinUpEnd) / travelSec)));
          const txP = px + Math.cos(a) * tickR;
          const tzP = pz + Math.sin(a) * tickR;
          const isMajor = (i % 3) === 0;
          const lenT = (isMajor ? 0.44 : 0.24) * litEnv;
          const hT = (isMajor ? 0.09 : 0.045) * litEnv;
          d.hardware.setInstance(
            idx,
            txP, 0.05 + hT * 0.5, tzP,
            0, -a, 0,
            lenT, hT, 0.065 * litEnv,
            tickCol, tickHdr,
          );
        }
      }
    },
    onDispose() {
      if (activeRingLights.get(key) === rec) activeRingLights.delete(key);
      if (fadingRingLights.get(key) === rec) fadingRingLights.delete(key);
    },
  });

  rec.handle = handle;
  if (handle) activeRingLights.set(key, rec);
  return true;
}

function landWRingLight(k, x, y) {
  const wx = x * S;
  const wz = y * S;
  k.lightWorld(wx, 1.8, wz, PAL.w.hexMid, 8, 0.22);
  k.spawnEffect({
    dur: 0.42,
    holdEnd: 0.04,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      ctx.data.ring = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 1.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const r = ctx.data.ring;
      if (!r) return;
      const s = lerp(0.9, 3.8, easeOutExpo(beats.progress));
      r.setVisible(beats.aftermath < 0.98);
      r.setPos(wx, 0.07, wz);
      r.setRot(-HALF_PI, 0, t * 1.4);
      r.setScale(s, s, 1);
      r.setOpacity((1 - beats.aftermath) * 0.85);
      r.setTime(t * 2.0);
    },
  });
}

// ---------------------------------------------------------------------------
// 4. E — Jump Cut (blink + 3000 ms free back recast)
//    Topology: Fault-Line Rupture
// ---------------------------------------------------------------------------
function spawnEOriginSpliceAnchor(k, key, x0Sim, y0Sim) {
  const wx = x0Sim * S;
  const wz = y0Sim * S;
  const windowSec = 3.0;
  const fadeSec = 0.35;
  const dur = windowSec + fadeSec;

  const anchor = {
    handle: null,
    x0: x0Sim,
    y0: y0Sim,
  };

  // 4 corner orange splice-tape tabs + 1 matte dark countdown track + 1 live orange/white countdown bar
  const boxCount = 6;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: windowSec,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Floor-pinned splice-tape reticle pad
      d.pad = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: -0.65,
      });
      // Hovering orange splice-tape frame (orthogonal crop box)
      d.frame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        hdrBoost: 1.55,
        fresnelPower: 2.0,
        additive: false,
      });
      // Corner tape tabs + 3D recast countdown progress bar
      d.hud = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: boxCount,
        life: dur + 0.05,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: 1.8,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const rem = clamp01(1 - t / windowSec);
      const fade = 1 - beats.aftermath;
      const bob = Math.sin(t * 4.2) * 0.055;
      const pulse = 0.85 + 0.15 * Math.sin(t * 7.5);

      if (d.pad) {
        d.pad.setVisible(fade > 0.02);
        d.pad.setPos(wx, 0.05, wz);
        d.pad.setRot(-HALF_PI, 0, t * 0.7);
        d.pad.setScale(1.15 * fade, 1.15 * fade, 1);
        d.pad.setOpacity(fade * 0.78);
        d.pad.setTime(t);
      }

      if (d.frame) {
        const scl = (0.72 + 0.14 * beats.climax) * fade;
        d.frame.setVisible(fade > 0.02);
        d.frame.setPos(wx, 0.42 + bob, wz);
        d.frame.setRot(0, t * 0.9, 0);
        d.frame.setScale(scl * 1.15, scl * 0.62, scl * 0.85);
        d.frame.setOpacity(fade * 0.88);
        d.frame.setDissolve(beats.aftermath);
        d.frame.setHdr(lerp(1.35, 1.95, pulse) * fade);
        d.frame.setTime(t);
      }

      if (d.hud) {
        if (fade <= 0.02) {
          for (let i = 0; i < boxCount; i += 1) hideInstance(d.hud, i);
          return;
        }
        // 4 diagonal orange splice-tape floor tabs around the origin pad
        for (let i = 0; i < 4; i += 1) {
          const a = i * HALF_PI + PI * 0.25;
          d.hud.setInstance(
            i,
            wx + Math.cos(a) * 0.56, 0.06, wz + Math.sin(a) * 0.56,
            0, -a, 0,
            0.22 * fade, 0.028 * fade, 0.075 * fade,
            PAL.e.hexMid, 0.94,
          );
        }
        // 3D countdown bar hovering above splice frame (track + shrinking fill bar)
        const barY = 1.24 + bob;
        const barW = 0.86;
        d.hud.setInstance(
          4,
          wx, barY, wz,
          0, 0, 0,
          barW * fade, 0.055 * fade, 0.045 * fade,
          PAL.e.hexDark, 0.68,
        );
        const fillW = barW * rem * fade;
        if (fillW > 0.02) {
          const urgent = rem < 0.28;
          d.hud.setInstance(
            5,
            wx - (barW - fillW) * 0.5, barY, wz + 0.032,
            0, 0, 0,
            fillW, 0.042 * fade, 0.03 * fade,
            urgent ? PAL.e.hexCore : PAL.e.hexMid,
            urgent ? 2.2 : 1.45,
          );
        } else {
          hideInstance(d.hud, 5);
        }
      }
    },
    onDispose() {
      if (activeSpliceAnchors.get(key) === anchor) {
        activeSpliceAnchors.delete(key);
      }
    },
  });

  anchor.handle = handle;
  if (handle) activeSpliceAnchors.set(key, anchor);
}

function castEJumpCut(k, m) {
  const sid = m.sid;
  const key = casterKey(sid);
  const me = k.me(m);
  const x0Sim = fin(m.x0) ? m.x0 : me.x;
  const y0Sim = fin(m.y0) ? m.y0 : me.y;

  let x1Sim = fin(m.x1) ? m.x1 : x0Sim;
  let y1Sim = fin(m.y1) ? m.y1 : y0Sim;
  let distSim = Math.hypot(x1Sim - x0Sim, y1Sim - y0Sim);
  if (distSim < 15) {
    const aim = resolveAimDir(k, m, _dir);
    x1Sim = x0Sim + aim.x * 340;
    y1Sim = y0Sim + aim.z * 340;
    distSim = 340;
  }

  // Detect free recast back to saved origin anchor
  const existingAnchor = activeSpliceAnchors.get(key);
  let isRecast = !!(m.recast || m.back || m.mode === 'back');
  if (!isRecast && existingAnchor && existingAnchor.handle && existingAnchor.handle.isAlive()) {
    const dToOrigin = Math.hypot(x1Sim - existingAnchor.x0, y1Sim - existingAnchor.y0);
    if (dToOrigin <= 95) {
      isRecast = true;
    }
  }

  // Clear previous origin splice marker (recast consumes it; fresh cast replaces stale one)
  if (existingAnchor && existingAnchor.handle && existingAnchor.handle.isAlive()) {
    existingAnchor.handle.stop();
  }
  activeSpliceAnchors.delete(key);

  const ox = x0Sim * S;
  const oz = y0Sim * S;
  const ex = x1Sim * S;
  const ez = y1Sim * S;
  const lenW = Math.max(0.4, Math.hypot(ex - ox, ez - oz));
  const dx = (ex - ox) / lenW;
  const dz = (ez - oz) / lenW;
  const rx = -dz;
  const rz = dx;
  const yaw = Math.atan2(dx, dz);
  const mx = (ox + ex) * 0.5;
  const mz = (oz + ez) * 0.5;

  // Beat 1 anticipation: scissor-cut recoil + vibrant orange rim pulse
  if (sid != null) {
    k.recoil(sid, 'e', 0.45);
    k.pulseRim(sid, PAL.e.hexMid, 1.3, 0.18);
  }

  // Spawn 3000ms persistent origin splice marker on primary E cast (not on recast back)
  if (!isRecast) {
    spawnEOriginSpliceAnchor(k, key, x0Sim, y0Sim);
  }

  const holdEnd = 0.045; // 45ms tape-splice cut
  const tearDur = 0.32;  // 320ms jagged orange celluloid tear bridge
  const sustainEnd = holdEnd + tearDur;
  const afterDur = 0.45;
  const dur = sustainEnd + afterDur;

  // Custom hardware group (1 draw call):
  //   0..3 = miniature floating metallic timecode scissors at midpoint (2 chrome blades + 2 orange grips)
  //   4..5 = 2 diagonal anticipation scissor-blade guides across caster chest (0 -> 45ms)
  //   6..N = perforated celluloid film-strip sprocket frames along the jagged splice tear
  const stripFrames = k.lite ? 8 : 14;
  const totalBoxes = 6 + stripFrames;

  k.spawnEffect({
    dur,
    buildupEnd: 0.025,
    telegraphEnd: holdEnd,
    holdStart: 0.02,
    holdEnd,
    climaxEnd: holdEnd + 0.075,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Jagged segmented orange celluloid tear (Fault-Line Rupture)
      d.tear = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.1,
        contactWidth: 0.55,
        hdrBoost: PAL.e.hdr,
        additive: false,
      });

      // Crisp origin-to-destination celluloid splice guide / hot white seam
      d.seam = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 7.0,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // 1-frame film-burn flash sigils at origin (x0, y0) and destination (x1, y1)
      d.burnOrigin = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 1.5,
      });
      d.burnDest = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: -1.8,
      });

      // Floating metallic timecode scissors + perforated celluloid sprocket tape frames
      d.spliceKit = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: totalBoxes,
        life: dur + 0.05,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: PAL.e.hdr,
      });

      // 10 seeded orange celluloid shards dispersing in Beat 5 aftermath
      d.shards = ctx.burstInstanced('shard', {
        origin: { x: mx, y: 0.65, z: mz },
        count: k.lite ? 6 : 10,
        delay: holdEnd + 0.04,
        life: 0.56,
        speedMin: 2.0,
        speedMax: 5.2,
        upMin: 1.2,
        upMax: 3.4,
        gravity: 7.5,
        scaleMin: 0.14,
        scaleMax: 0.28,
        aspectX: 1.35,
        aspectY: 0.55,
        aspectZ: 0.35,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.15,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inHold = t < holdEnd;
      const postT = Math.max(0, t - holdEnd);
      const afterU = beats.aftermath;
      const fade = 1 - afterU;

      if (inHold) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.48, 0.16);
        k.lightWorld(ex, 1.0, ez, PAL.e.hexMid, 11, 0.22);
        k.shake(isRecast ? 0.055 : 0.07);
        resetImpactOpts();
        _postPos.set(mx, 0.85, mz);
        _impOpts.dur = 0.24;
        _impOpts.shockwave = 0.30;
        _impOpts.shockDur = 0.22;
        _impOpts.flash = 0.22;
        _impOpts.colorWash = 0.09;
        _impOpts.washA = PAL.e.mid;
        _impOpts.washB = PAL.e.core;
        _impOpts.impactFrame = 0.45; // clamped to 0 automatically under reducedMotion
        _impOpts.impactDur = 0.036;
        _impOpts.impactMode = 1; // crisp horizontal film-gate tear cut
        _impOpts.impactAngle = 0;
        k.impactPost(_impOpts);
      }

      // 1. Origin-to-destination celluloid splice line (telegraph 0->45ms -> hot splice seam during sustain)
      if (d.seam) {
        if (fade <= 0.02) {
          d.seam.setVisible(false);
        } else if (inHold) {
          d.seam.setVisible(true);
          d.seam.setPos(ox, 0.12, oz);
          d.seam.setRot(0, yaw, 0);
          d.seam.setScale(0.24, 0.06, lenW);
          d.seam.setOpacity(0.55 * (1 - 0.35 * beats.holdDip));
          d.seam.setDissolve(0);
          d.seam.setHdr(1.1);
          d.seam.setTime(t);
        } else {
          const seamW = lerp(0.58, 0.18, clamp01(postT / tearDur)) * fade;
          d.seam.setVisible(true);
          d.seam.setPos(ox, 0.52, oz);
          d.seam.setRot(0, yaw, 0);
          d.seam.setScale(seamW, seamW * 0.45, lenW);
          d.seam.setOpacity(fade * (0.75 + 0.25 * beats.climax));
          d.seam.setDissolve(afterU);
          d.seam.setHdr(lerp(PAL.e.hdr, 1.05, afterU));
          d.seam.setTime(t * 2.5);
        }
      }

      // 2. Jagged Fault-Line Rupture Celluloid Tear bridging (x0, y0) -> (x1, y1)
      if (d.tear) {
        if (inHold || fade <= 0.02) {
          d.tear.setVisible(false);
        } else {
          const popU = easeOutExpo(clamp01(postT / 0.08));
          const curlScaleY = (1.15 * popU) * (1 - afterU * 0.55);
          d.tear.setVisible(true);
          d.tear.setPos(ox, 0.08, oz);
          d.tear.setRot(0, yaw, afterU * 0.38);
          d.tear.setScale(1.15 * (1 - afterU * 0.35), curlScaleY, lenW);
          d.tear.setOpacity(fade * 0.94);
          d.tear.setDissolve(afterU);
          d.tear.setHdr(lerp(PAL.e.hdr, 1.1, afterU));
          d.tear.setTime(t);
        }
      }

      // 3. 1-Frame Film-Burn Jump Flashes at Origin and Destination
      const burnU = clamp01(postT / 0.18);
      if (d.burnOrigin) {
        if (inHold || burnU >= 0.99) {
          d.burnOrigin.setVisible(false);
        } else {
          const s = lerp(0.55, 1.65, easeOutExpo(burnU));
          d.burnOrigin.setVisible(true);
          d.burnOrigin.setPos(ox, 0.85, oz);
          d.burnOrigin.mesh.lookAt(ctx.cameraPos);
          d.burnOrigin.setScale(s * 1.2, s * 0.88, 1);
          d.burnOrigin.setOpacity((1 - burnU) * 0.95);
          d.burnOrigin.setTime(t * 3.0);
        }
      }
      if (d.burnDest) {
        if (inHold || burnU >= 0.99) {
          d.burnDest.setVisible(false);
        } else {
          const s = lerp(0.65, 1.85, easeOutExpo(burnU));
          d.burnDest.setVisible(true);
          d.burnDest.setPos(ex, 0.88, ez);
          d.burnDest.mesh.lookAt(ctx.cameraPos);
          d.burnDest.setScale(s * 1.25, s * 0.92, 1);
          d.burnDest.setOpacity((1 - burnU) * 1.0);
          d.burnDest.setTime(t * 3.0);
        }
      }

      // 4. Floating Metallic Timecode Scissors + Anticipation Blade Guides + Celluloid Film-Strip Frames
      if (d.spliceKit) {
        // Anticipation diagonal scissor-blade guides across chest (0 -> 45ms)
        if (inHold) {
          const uPre = t / holdEnd;
          const scAng = lerp(0.62, 0.04, easeInQuad(uPre));
          const chY = 0.95;
          d.spliceKit.setInstance(4, ox, chY, oz, 0, yaw, scAng, 0.95, 0.045, 0.035, PAL.e.hexCore, 2.2);
          d.spliceKit.setInstance(5, ox, chY, oz, 0, yaw, -scAng, 0.95, 0.045, 0.035, PAL.e.hexMid, 1.45);
        } else {
          hideInstance(d.spliceKit, 4);
          hideInstance(d.spliceKit, 5);
        }

        // Miniature floating metallic timecode scissors snapping once at midpoint
        const scFade = clamp01(postT / 0.36);
        if (inHold || scFade >= 0.98) {
          for (let i = 0; i < 4; i += 1) hideInstance(d.spliceKit, i);
        } else {
          const sFade = 1 - scFade;
          // Opens quickly right after cut trigger, snaps shut crisply at postT=0.06s, lifts slightly
          const bladeOpen = postT < 0.06
            ? lerp(0.62, 0.02, easeOutExpo(postT / 0.06))
            : lerp(0.02, 0.22, clamp01((postT - 0.06) / 0.24));
          const pivY = 1.08 + scFade * 0.24;
          const bLen = 0.56 * sFade;
          const spin = yaw + HALF_PI;
          const bladeHot = postT < 0.075;

          // 2 angled metallic scissor blades
          d.spliceKit.setInstance(
            0,
            mx + rx * 0.04, pivY, mz + rz * 0.04,
            bladeOpen, spin, 0,
            0.032 * sFade, 0.075 * sFade, bLen,
            bladeHot ? PAL.e.hexCore : PAL.e.hexSteel,
            bladeHot ? PAL.e.hdr : 1.15,
          );
          d.spliceKit.setInstance(
            1,
            mx - rx * 0.04, pivY, mz - rz * 0.04,
            -bladeOpen, spin, 0,
            0.032 * sFade, 0.075 * sFade, bLen,
            bladeHot ? PAL.e.hexCore : PAL.e.hexSteel,
            bladeHot ? PAL.e.hdr : 1.15,
          );
          // 2 orange handle grip rings behind pivot
          const hOff = -0.26 * sFade;
          d.spliceKit.setInstance(
            2,
            mx + rx * hOff, pivY + 0.11 * sFade, mz + rz * hOff,
            0, spin, 0,
            0.04 * sFade, 0.14 * sFade, 0.16 * sFade,
            PAL.e.hexMid, 0.94,
          );
          d.spliceKit.setInstance(
            3,
            mx + rx * hOff, pivY - 0.11 * sFade, mz + rz * hOff,
            0, spin, 0,
            0.04 * sFade, 0.14 * sFade, 0.16 * sFade,
            PAL.e.hexMid, 0.94,
          );
        }

        // Perforated orange celluloid film-strip frames along the jagged tear bridge
        for (let i = 0; i < stripFrames; i += 1) {
          const idx = 6 + i;
          if (inHold || fade <= 0.02) {
            hideInstance(d.spliceKit, idx);
            continue;
          }
          const frac = (i + 0.5) / stripFrames;
          const zig = ((i & 1) === 0 ? 1 : -1) * 0.14 * Math.sin(frac * PI);
          const curlLift = afterU * (0.28 + (i % 3) * 0.14);
          const px = lerp(ox, ex, frac) + rx * zig;
          const py = 0.36 + Math.sin(frac * PI) * 0.24 + curlLift;
          const pz = lerp(oz, ez, frac) + rz * zig;
          const isCharred = (i % 3) === 0;
          const isHotSeam = (i % 3) === 2 && beats.climax > 0.2;
          d.spliceKit.setInstance(
            idx,
            px, py, pz,
            afterU * (i & 1 ? 1.4 : -1.2),
            yaw + zig * 1.6,
            afterU * 0.85,
            (isCharred ? 0.28 : 0.18) * fade,
            0.032 * fade,
            (lenW / stripFrames) * 0.72 * fade,
            isHotSeam ? PAL.e.hexCore : (isCharred ? PAL.e.hexDark : PAL.e.hexMid),
            isHotSeam ? PAL.e.hdr : (isCharred ? 0.68 : 0.94),
          );
        }
      }
    },
  });

  return true;
}

function landEJumpCut(k, x, y) {
  const wx = x * S;
  const wz = y * S;
  k.lightWorld(wx, 0.9, wz, PAL.e.hexMid, 8, 0.18);
  k.spawnEffect({
    dur: 0.34,
    holdEnd: 0.02,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      ctx.data.flash = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: -1.6,
      });
      ctx.data.shards = ctx.burstInstanced('shard', {
        origin: { x: wx, y: 0.65, z: wz },
        count: k.lite ? 4 : 6,
        delay: 0.01,
        life: 0.30,
        speedMin: 1.8,
        speedMax: 4.0,
        upMin: 0.9,
        upMax: 2.2,
        gravity: 7.0,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const f = ctx.data.flash;
      if (!f) return;
      const s = lerp(0.55, 1.45, easeOutExpo(beats.progress));
      f.setVisible(beats.aftermath < 0.98);
      f.setPos(wx, 0.82, wz);
      f.mesh.lookAt(ctx.cameraPos);
      f.setScale(s * 1.2, s * 0.9, 1);
      f.setOpacity(1 - beats.aftermath);
      f.setTime(t * 2.5);
    },
  });
}

// ---------------------------------------------------------------------------
// 5. R — Go Live (self, 5000 ms, kitTag: 'live', 2x hopMul)
//    Topology: Orthogonal Cage
// ---------------------------------------------------------------------------
function castRGoLive(k, m) {
  const sid = m.sid;
  const key = casterKey(sid);
  const me = k.me(m);

  // Clean replacement if R is re-triggered while active (zero leaked meshes)
  const prev = activeLiveRigs.get(key);
  if (prev && prev.isAlive()) {
    prev.stop();
  }
  activeLiveRigs.delete(key);

  const liveSec = Math.max(2.0, Math.min(8.0, (m.ms || 5000) / 1000));
  const holdEnd = 0.085; // 85ms 3-2-1 LIVE countdown cue
  const sustainEnd = liveSec;
  const afterDur = 0.55; // 5.00 -> 5.55s STREAM ENDED horizontal shutter collapse
  const dur = sustainEnd + afterDur;

  // Beat 1 anticipation recoil + intense crimson broadcast rim pulse
  if (sid != null) {
    k.recoil(sid, 'r', 0.55);
    k.pulseRim(sid, PAL.r.hexMid, 1.6, 0.35);
  }

  // Orthogonal viewfinder hardware assembly in 1 shared InstancedMesh group:
  //   0..11 = 4 beveled 90-deg crimson L-brackets (each: horizontal arm + vertical arm + dark corner bezel)
  //   12..15 = 4 razor white-hot inner viewfinder tick hairlines (hdr 3.0 -> selective bloom!)
  //   16..20 = 5 ascending miniature live-viewer counter equalizer bars
  const bracketBoxes = 16;
  const viewerBars = k.lite ? 3 : 5;
  const totalBoxes = bracketBoxes + viewerBars;
  const emberCount = k.lite ? 8 : 14;

  // Deterministic corner signs for the 4 orthogonal 3D viewfinder brackets around chest
  const cornerSX = [-1, 1, 1, -1];
  const cornerSY = [1, 1, -1, -1];
  const cornerSZ = [1, 1, -1, -1];

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.055,
    telegraphEnd: holdEnd,
    holdStart: 0.055,
    holdEnd,
    climaxEnd: holdEnd + 0.12,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.lastRimBucket = -1;
      d.trailInit = false;
      d.lastFootX = me.x * S;
      d.lastFootZ = me.y * S;
      d.lastT = 0;

      // 1. Primary 3D Orthogonal Camera-Frame Cage around chest
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 2.0,
        contactWidth: 0.5,
        hdrBoost: 1.55,
        additive: false,
      });

      // 2. Beat 2 orthogonal viewfinder crop-frame telegraph around feet (1.6u square)
      d.footCrop = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 0.5,
      });

      // 3. Beat 3 radial broadcast shockwave ring at feet
      d.shockRing = ctx.mesh('ribbon', 'polarRing', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 3.8,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // 4. Pulsing 1.5Hz red REC tally orb hovering above head socket
      d.tallyOrb = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.6,
        hdrBoost: PAL.r.hdr,
        additive: false,
      });

      // 5. Blazing crimson-white broadcast-stream ribbon trail attached to feet (doubled attack-hop trails!)
      d.hopTrail = ctx.trail({
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 5.5,
        hdrBoost: 2.6,
      });

      // 6. 4 beveled 90-deg crimson L-brackets + white-hot hairlines + ascending live-viewer counter bars
      d.brackets = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: totalBoxes,
        life: dur + 0.1,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: PAL.r.hdr,
      });

      // 7. 14 seeded red tally embers spawning at Clip's live t=5.0s collapse position (100% scrubbable)
      d.embers = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: emberCount,
        life: dur + 0.1,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.35,
      });

      // Seed scalar for deterministic zero-allocation ember trajectories
      d.emberSeed = ctx.rng() * 97.31;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Resolve live chest, head, and feet sockets every frame so cage tracks double-length hops cleanly
      if (sid != null && k.ent(sid)) {
        const ce = k.ent(sid);
        if (ce.dead) {
          if (d.cage) d.cage.setVisible(false);
          if (d.footCrop) d.footCrop.setVisible(false);
          if (d.shockRing) d.shockRing.setVisible(false);
          if (d.tallyOrb) d.tallyOrb.setVisible(false);
          if (d.hopTrail) d.hopTrail.setVisible(false);
          if (d.brackets) for (let i = 0; i < totalBoxes; i += 1) hideInstance(d.brackets, i);
          if (d.embers) for (let i = 0; i < emberCount; i += 1) hideInstance(d.embers, i);
          return;
        }
        k.socketPos(sid, 'chest', _v0);
        k.socketPos(sid, 'head', _v1);
        k.socketPos(sid, 'feet', _v2);
      } else {
        const bx = me.x * S;
        const bz = me.y * S;
        _v0.set(bx, 0.95, bz);
        _v1.set(bx, 1.55, bz);
        _v2.set(bx, 0.05, bz);
      }

      const cx = _v0.x;
      const cy = _v0.y;
      const cz = _v0.z;
      const hx = _v1.x;
      const hy = _v1.y + 0.42;
      const hz = _v1.z;
      const fx = _v2.x;
      const fy = Math.max(0.05, _v2.y);
      const fz = _v2.z;

      const inCountdown = t < holdEnd;
      const postT = Math.max(0, t - holdEnd);
      const afterU = beats.aftermath;
      const liveEnv = 1 - afterU;

      // Beat 3 Climax one-shot cue (85ms countdown hold -> 2-frame crimson REC broadcast strobe)
      if (inCountdown) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.55, 0.24);
        k.lightWorld(cx, cy + 0.55, cz, PAL.r.hexMid, 15, 0.35);
        k.shake(0.12); // zeroed automatically when reducedMotion is enabled
        resetImpactOpts();
        _postPos.set(cx, cy, cz);
        _impOpts.dur = 0.32;
        _impOpts.shockwave = 0.40;
        _impOpts.shockDur = 0.28;
        _impOpts.flash = 0.24;
        _impOpts.colorWash = 0.22;
        _impOpts.washA = PAL.r.mid;
        _impOpts.washB = PAL.r.core;
        _impOpts.impactFrame = 0.52; // clamped to 0 automatically under reducedMotion
        _impOpts.impactDur = 0.045;
        _impOpts.impactMode = 4; // RGB broadcast REC strobe
        k.impactPost(_impOpts);
      }

      // Subtle periodic crimson rim refresh during Go Live (2 Hz throttled)
      if (!inCountdown && afterU < 0.05 && sid != null) {
        const rBucket = Math.floor(t * 2.0);
        if (rBucket !== d.lastRimBucket) {
          d.lastRimBucket = rBucket;
          k.pulseRim(sid, PAL.r.hexMid, 1.15, 0.32);
        }
      }

      // 3-2-1 stepped countdown pull-in radius during 0 -> 85ms
      let frameRad = 1.08;
      let shutterY = 1.0;
      if (inCountdown) {
        const step3 = Math.floor((t / holdEnd) * 3.0); // 0, 1, 2 ("3-2-1")
        frameRad = lerp(1.95, 1.02, step3 / 2.5) * (1 - 0.14 * beats.holdDip);
      } else if (afterU > 0) {
        // Beat 5: "STREAM ENDED" horizontal shutter collapse inward!
        const collapseU = easeInQuad(afterU);
        frameRad = lerp(1.08, 0.18, collapseU);
        shutterY = lerp(1.0, 0.04, easeOutCubic(clamp01(afterU * 1.45)));
      } else {
        frameRad = 1.08 + 0.18 * beats.climax + 0.035 * Math.sin(postT * 3.5);
      }

      const cageYaw = inCountdown ? 0 : postT * 0.68;
      const cosY = Math.cos(cageYaw);
      const sinY = Math.sin(cageYaw);

      // 1. Primary 3D Orthogonal Camera-Frame Cage around chest
      if (d.cage) {
        if (liveEnv <= 0.02) {
          d.cage.setVisible(false);
        } else {
          const sx = frameRad * 1.05;
          const sy = frameRad * 1.18 * shutterY;
          d.cage.setVisible(true);
          d.cage.setPos(cx, cy - sy * 0.5, cz);
          d.cage.setRot(0, cageYaw, 0);
          d.cage.setScale(sx, sy, sx);
          d.cage.setOpacity(liveEnv * (inCountdown ? 0.65 : 0.72 + 0.25 * beats.climax));
          d.cage.setDissolve(afterU);
          d.cage.setHdr(inCountdown ? 1.15 : lerp(1.45, PAL.r.hdr, beats.climax));
          d.cage.setTime(t);
        }
      }

      // 2. Beat 2 Orthogonal Viewfinder Crop-Frame at Feet (1.6u square) + subtle ground anchor while live
      if (d.footCrop) {
        if (liveEnv <= 0.02) {
          d.footCrop.setVisible(false);
        } else {
          const fScl = inCountdown
            ? lerp(2.15, 1.6, t / holdEnd)
            : (1.62 + 0.35 * beats.climax) * (1 - afterU * 0.65);
          d.footCrop.setVisible(true);
          d.footCrop.setPos(fx, 0.055, fz);
          d.footCrop.setRot(-HALF_PI, 0, cageYaw * 0.45);
          d.footCrop.setScale(fScl, fScl, 1);
          d.footCrop.setOpacity(liveEnv * (inCountdown ? 0.92 : (0.42 + 0.48 * beats.climax)));
          d.footCrop.setTime(t);
        }
      }

      // 3. Beat 3 Expanding Broadcast Shockwave Ring at Feet
      if (d.shockRing) {
        const sU = clamp01(postT / 0.36);
        if (inCountdown || sU >= 0.99) {
          d.shockRing.setVisible(false);
        } else {
          const r = lerp(0.85, 3.35, easeOutExpo(sU));
          d.shockRing.setVisible(true);
          d.shockRing.setPos(fx, 0.09, fz);
          d.shockRing.setRot(0, -sU * 1.4, 0);
          d.shockRing.setScale(r, 1, r);
          d.shockRing.setOpacity((1 - sU) * 0.95);
          d.shockRing.setDissolve(sU);
          d.shockRing.setHdr(lerp(PAL.r.hdr, 1.15, sU));
          d.shockRing.setTime(t * 2.0);
        }
      }

      // 4. Pulsing 1.5Hz Red REC Tally Orb above head socket
      if (d.tallyOrb) {
        if (liveEnv <= 0.02) {
          d.tallyOrb.setVisible(false);
        } else {
          // Crisp 1.5 Hz broadcast REC blink
          const blinkWave = Math.sin(t * 1.5 * TWO_PI);
          const recOn = smoothstep(-0.18, 0.18, blinkWave);
          const orbScl = (0.16 + 0.055 * recOn + 0.08 * beats.climax) * liveEnv;
          d.tallyOrb.setVisible(true);
          d.tallyOrb.setPos(hx, hy + Math.sin(t * 3.0) * 0.03, hz);
          d.tallyOrb.setRot(0, t * 1.8, 0);
          d.tallyOrb.setScale(orbScl, orbScl, orbScl);
          d.tallyOrb.setOpacity(liveEnv * (0.65 + 0.35 * recOn));
          d.tallyOrb.setDissolve(afterU);
          d.tallyOrb.setHdr(lerp(0.52, PAL.r.hdr, Math.max(recOn, beats.climax)));
          d.tallyOrb.setTime(t);
        }
      }

      // 5. 4 Rigid Beveled 90-Degree Crimson L-Brackets + Inner Hot Hairlines + Ascending Viewer-Count Bars
      if (d.brackets) {
        if (liveEnv <= 0.02) {
          for (let i = 0; i < totalBoxes; i += 1) hideInstance(d.brackets, i);
        } else {
          const halfR = frameRad * 0.62;
          const halfH = frameRad * 0.54 * shutterY;
          const armLen = 0.34 * liveEnv;
          const armThick = 0.055 * liveEnv;
          const collapseFlash = afterU > 0 && afterU < 0.42;

          for (let c = 0; c < 4; c += 1) {
            const sx = cornerSX[c];
            const sy = cornerSY[c];
            const sz = cornerSZ[c];
            // Rotate local corner offset by cageYaw around Y
            const lx = sx * halfR;
            const lz = sz * halfR;
            const wxC = cx + lx * cosY - lz * sinY;
            const wyC = cy + sy * halfH;
            const wzC = cz + lx * sinY + lz * cosY;

            // Horizontal crimson L-bracket bar (mid red #FF2938, hdr 0.94 -> clean silhouette)
            d.brackets.setInstance(
              c * 3 + 0,
              wxC, wyC, wzC,
              0, cageYaw, 0,
              armLen, armThick, armThick,
              collapseFlash ? PAL.r.hexCore : PAL.r.hexMid,
              collapseFlash ? PAL.r.hdr : 0.94,
            );
            // Vertical crimson L-bracket bar (compresses cleanly during STREAM ENDED collapse)
            d.brackets.setInstance(
              c * 3 + 1,
              wxC, wyC - sy * armLen * 0.42 * shutterY, wzC,
              0, cageYaw, 0,
              armThick, armLen * shutterY, armThick,
              PAL.r.hexMid, 0.94,
            );
            // Dark camera bezel corner clamp (#3D0A0E, hdr 0.62 -> zero bloom)
            d.brackets.setInstance(
              c * 3 + 2,
              wxC, wyC, wzC,
              0, cageYaw, 0,
              armThick * 1.45, armThick * 1.45, armThick * 1.45,
              PAL.r.hexDark, 0.62,
            );
            // Razor white-hot inner viewfinder tick hairline (hdr 3.0 -> selective bloom!)
            d.brackets.setInstance(
              12 + c,
              wxC - (sx * 0.08 * cosY - sz * 0.08 * sinY),
              wyC,
              wzC - (sx * 0.08 * sinY + sz * 0.08 * cosY),
              0, cageYaw, 0,
              armLen * 0.62, 0.018 * liveEnv, 0.018 * liveEnv,
              PAL.r.hexCore,
              inCountdown ? 1.5 : PAL.r.hdr * (0.72 + 0.28 * beats.climax),
            );
          }

          // Miniature ascending live-viewer counter bars floating at upper-right of the viewfinder
          const anchorX = cx + (halfR + 0.26) * cosY;
          const anchorZ = cz + (halfR + 0.26) * sinY;
          const anchorY = cy + halfH * 0.55;
          const step6 = Math.floor(t * 6.0);
          for (let b = 0; b < viewerBars; b += 1) {
            const idx = bracketBoxes + b;
            if (inCountdown || shutterY < 0.25) {
              hideInstance(d.brackets, idx);
              continue;
            }
            const level = 0.28 + 0.72 * ((0.35 + b * 0.16 + 0.22 * Math.sin(step6 * 0.9 + b * 1.3)) % 1.0);
            const barH = (0.14 + 0.34 * level) * liveEnv * shutterY;
            const offsetRight = (b - (viewerBars - 1) * 0.5) * 0.085;
            const bx = anchorX - sinY * offsetRight;
            const bz = anchorZ + cosY * offsetRight;
            const isPeak = b === viewerBars - 1 && level > 0.72;
            d.brackets.setInstance(
              idx,
              bx, anchorY + barH * 0.5, bz,
              0, cageYaw, 0,
              0.048 * liveEnv, barH, 0.032 * liveEnv,
              isPeak ? PAL.r.hexCore : PAL.r.hexMid,
              isPeak ? 2.5 : 0.94,
            );
          }
        }
      }

      // 6. Blazing Crimson-White Broadcast Hop Trail attached to feet
      if (d.hopTrail) {
        if (inCountdown || liveEnv <= 0.04) {
          d.hopTrail.setVisible(false);
        } else if (dt > 0 && t >= d.lastT) {
          // Real-time playback: tracks actual Clip movement & doubled passive attack-hops
          const jumpDist = Math.hypot(fx - d.lastFootX, fz - d.lastFootZ);
          _trailPt.set(fx, fy + 0.06, fz);
          if (!d.trailInit || jumpDist > 3.6) {
            d.hopTrail.reset(_trailPt);
            d.trailInit = true;
          } else if (jumpDist > 0.025) {
            d.hopTrail.push(_trailPt, ctx.cameraPos, 0.26 * liveEnv);
          }
          d.hopTrail.setVisible(true);
          d.hopTrail.setOpacity(liveEnv * 0.92);
          d.hopTrail.setTime(t * 2.0);
        } else {
          // Deterministic scrub evaluation (evaluateAt(t) with dt===0): analytical broadcast ribbon tail
          const tailLen = 1.55 * liveEnv;
          populateSegmentTrail(
            d.hopTrail,
            fx - cosY * tailLen, fy + 0.06, fz - sinY * tailLen,
            fx, fy + 0.06, fz,
            1.0, 1.0,
            k.lite ? 5 : 8,
            0.24 * liveEnv,
            ctx.cameraPos,
          );
          d.hopTrail.setOpacity(liveEnv * 0.85);
          d.hopTrail.setTime(t * 2.0);
        }
        d.lastFootX = fx;
        d.lastFootZ = fz;
        d.lastT = t;
      }

      // 7. Beat 5: 14 Seeded Red Tally Embers dispersing from Clip's live position at t=5.0s
      if (d.embers) {
        if (afterU <= 0.001) {
          for (let i = 0; i < emberCount; i += 1) hideInstance(d.embers, i);
        } else {
          const eT = Math.max(0, t - sustainEnd);
          const drag = 1 - Math.exp(-2.2 * eT);
          for (let i = 0; i < emberCount; i += 1) {
            const h1 = Math.abs(Math.sin((i + 1) * 12.9898 + d.emberSeed * 78.233) * 43758.5453) % 1;
            const h2 = Math.abs(Math.sin((i + 1) * 39.3468 + d.emberSeed * 11.135) * 24634.6345) % 1;
            const h3 = Math.abs(Math.sin((i + 1) * 73.1560 + d.emberSeed * 52.491) * 19283.7465) % 1;
            const eLife = lerp(0.32, 0.52, h3);
            const uE = eT / eLife;
            if (uE >= 1) {
              hideInstance(d.embers, i);
              continue;
            }
            const ang = (i / emberCount) * TWO_PI + (h1 - 0.5) * 0.44;
            const spd = lerp(1.4, 3.8, h2);
            const vy = lerp(1.4, 3.4, h1);
            const exP = cx + Math.cos(ang) * spd * drag * 0.55;
            const eyP = Math.max(0.06, cy + vy * eT - 1.8 * eT * eT);
            const ezP = cz + Math.sin(ang) * spd * drag * 0.55;
            const sc = lerp(0.14, 0.28, h2) * (1 - easeInQuad(uE));
            d.embers.setInstance(
              i,
              exP, eyP, ezP,
              0, 0, 0,
              sc, sc, sc,
              uE < 0.25 ? PAL.r.hexCore : PAL.r.hexMid,
              lerp(2.4, 0.9, uE),
            );
          }
        }
      }
    },
    onDispose() {
      if (activeLiveRigs.get(key) === handle) {
        activeLiveRigs.delete(key);
      }
    },
  });

  if (handle) activeLiveRigs.set(key, handle);
  return true;
}

function landRGoLive(k, x, y) {
  const wx = x * S;
  const wz = y * S;
  k.lightWorld(wx, 1.0, wz, PAL.r.hexMid, 10, 0.22);
  k.spawnEffect({
    dur: 0.36,
    holdEnd: 0.03,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      ctx.data.ring = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 1.5,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const r = ctx.data.ring;
      if (!r) return;
      const s = lerp(0.85, 2.2, easeOutExpo(beats.progress));
      r.setVisible(beats.aftermath < 0.98);
      r.setPos(wx, 0.07, wz);
      r.setRot(-HALF_PI, 0, t * 1.6);
      r.setScale(s, s, 1);
      r.setOpacity(1 - beats.aftermath);
      r.setTime(t * 2.0);
    },
  });
}

// ---------------------------------------------------------------------------
// Export Contract (`src/three/fx/skills/clip.js`)
// ---------------------------------------------------------------------------
export default {
  atk: {
    upgraded: true,
    speed: 2100,
    topology: 'Linear Rail',
    fire(k, a, fromPos, toPos) {
      return fireAutoAttack(k, a, fromPos, toPos);
    },
    hit(k, a, hitPos) {
      hitAutoAttack(k, a, hitPos);
    },
  },

  q: {
    upgraded: true,
    topology: 'Angular Cone',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      if (m.k === 'hit') {
        if (m.id != null) {
          k.socketPos(m.id, 'chest', _v0);
          spawnQImpactFlash(k, _v0.x, _v0.y, _v0.z);
        }
        return false;
      }
      if (m.k === 'proj' || !m.k) return castQColdOpen(k, m);
      return false;
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      spawnQImpactFlash(k, x * S, 0.85, y * S);
    },
  },

  w: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      return castWRingLight(k, m);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      landWRingLight(k, x, y);
    },
  },

  e: {
    upgraded: true,
    topology: 'Fault-Line Rupture',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      return castEJumpCut(k, m);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      landEJumpCut(k, x, y);
    },
  },

  r: {
    upgraded: true,
    topology: 'Orthogonal Cage',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'circle' || m.k === 'area' || m.k === 'zone') return false;
      return castRGoLive(k, m);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      landRGoLive(k, x, y);
    },
  },
};

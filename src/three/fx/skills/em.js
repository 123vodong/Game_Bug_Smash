/**
 * Three.js AAA 3D VFX Module — EM (`em`, the Engineering Manager).
 *
 * Implements locked 3D silhouettes, corporate programmer-office motifs,
 * 3-value HDR selective-bloom palettes (only hot cores > 1.05 cross bloom
 * threshold 1.06), deterministic 5-beat choreography with crisp 50-110 ms
 * pre-impact holds, WebGL2 depth-softened shaders with mobile height fallback,
 * and zero per-frame heap allocations.
 *
 * Slots:
 *  - AA : Angular Cone                — Whiteboard-marker baton sweep + ticked checklist arc
 *  - Q  : Architectural Drop          — Action Item spinning Jira task-card + 6s checkbox mark
 *  - W  : Cresting Wave               — Pep Talk cobalt acoustic bell-wave + ally shoulder-chevrons
 *  - E  : Linear Rail                 — Performance Review hold-charged rubric corridor + disarm + mark burst
 *  - R  : Curved Refractive Dome/Wall — Mandatory 1-on-1 frosted-glass conference cylinder + DND blinds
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
const HALF_PI = Math.PI * 0.5;
const TAU = Math.PI * 2;
const ARC_GEO_SPAN = PI * 1.35; // VfxGeometry.js geoLib.arcRibbon span
const ARC_MID_THETA = ARC_GEO_SPAN * 0.5;
const SWEEP_115_RAD = (115 * PI) / 180;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark <= 0.35 / Mid <= 0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#16243D',
    mid: '#4A7BD0',
    core: '#F0F6FF',
    darkHex: 0x16243d,
    midHex: 0x4a7bd0,
    coreHex: 0xf0f6ff,
    hdr: 2.0,
  },
  q: {
    dark: '#2B2A20',
    mid: '#F5D662',
    core: '#FFFFFF',
    darkHex: 0x2b2a20,
    midHex: 0xf5d442,
    coreHex: 0xffffff,
    hdr: 2.5,
  },
  w: {
    dark: '#142642',
    mid: '#6FA8FF',
    core: '#FFFFFF',
    darkHex: 0x142642,
    midHex: 0x6fa8ff,
    coreHex: 0xffffff,
    hdr: 2.4,
  },
  e: {
    dark: '#242B38',
    mid: '#E8E8E8',
    core: '#FFF5A8',
    darkHex: 0x242b38,
    midHex: 0xe8e8e8,
    coreHex: 0xfff5a8,
    hdr: 2.8,
    detonateHdr: 3.0,
  },
  r: {
    dark: '#12203B',
    mid: '#4A7BD0',
    core: '#FFFFFF',
    darkHex: 0x12203b,
    midHex: 0x4a7bd0,
    coreHex: 0xffffff,
    dndHex: 0xff6b7a,
    hdr: 3.1,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Buffers & Bounded State Registries
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();

const _orig = { x: 0, y: 0, z: 0 };
const _dirObj = { x: 0, y: 0, z: 1 };

const _lOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.05,
  widthStart: 0.09,
  widthEnd: 0.05,
  archY: 0.16,
};

const _postOpts = {
  worldPos: _v5,
  dur: 0.28,
  washA: PAL.r.mid,
  washB: PAL.r.core,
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

const MAX_TRACKED = 16;
const _activeQProj = new Map();  // sid -> { handle, hit }
const _activeMarks = new Map();  // tid -> { handle, sid }
const _activeECharge = new Map();// sid -> { handle, frac }
const _pendingE = new Map();     // sid -> { handle, x, y, a, len, w, consumed }
const _activeArenas = new Map(); // oid/sid -> { handle, oid, sid, tid, wx, wz, R, pulseAt, pulseSeq }

function trimMap(map) {
  if (map.size <= MAX_TRACKED) return;
  const oldest = map.keys().next().value;
  if (oldest !== undefined) map.delete(oldest);
}

function setOrig(x, y, z) {
  _orig.x = x;
  _orig.y = y;
  _orig.z = z;
  return _orig;
}

function setDirObj(x, y, z) {
  _dirObj.x = x;
  _dirObj.y = y;
  _dirObj.z = z;
  return _dirObj;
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
  impactMode = 0,
  impactAngle = 0,
  bubbleDistort = 0,
  bubbleRadius = 0,
) {
  _v5.set(wx, wy, wz);
  _postOpts.worldPos = _v5;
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
  _postOpts.heatHaze = 0;
  _postOpts.bubbleDistort = bubbleDistort;
  _postOpts.bubbleRadius = bubbleRadius;
  _postOpts.blackHoleMass = 0;
  _postOpts.blackHoleRadius = 0;
  k.impactPost(_postOpts);
}

function hasActionItemMark(k, tid, m) {
  if (m && (m.detonate || m.mark === 'actionitem')) return true;
  if (tid == null) return false;
  if (_activeMarks.has(tid)) {
    const rec = _activeMarks.get(tid);
    if (rec && rec.handle && rec.handle.isAlive()) return true;
  }
  const tags = k.kitTags(tid);
  if (tags && (tags.actionitem > 0 || tags.actionitem === true || tags.actionitem === '1')) {
    return true;
  }
  const e = k.ent(tid);
  if (e && e.buffs && String(e.buffs).indexOf('actionitem') >= 0) return true;
  return false;
}

function consumeActionItemMark(tid) {
  if (tid == null) return false;
  const rec = _activeMarks.get(tid);
  if (!rec) return false;
  _activeMarks.delete(tid);
  if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
  return true;
}

function stopRecord(map, key) {
  if (key == null) return null;
  const rec = map.get(key);
  if (!rec) return null;
  map.delete(key);
  if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
  return rec;
}

/**
 * Analytically populates a ribbon trail along a circular arc segment for
 * deterministic timeline scrubbing (`evaluateAt(t)`).
 */
function populateArcTrail(trail, cx, cy, cz, radius, thetaStart, thetaEnd, steps, width, camPos) {
  const n = steps > 1 ? steps : 2;
  const x0 = cx + Math.cos(thetaStart) * radius;
  const z0 = cz + Math.sin(thetaStart) * radius;
  _v4.set(x0, cy, z0);
  trail.reset(_v4);
  for (let i = 1; i <= n; i += 1) {
    const u = i / n;
    const th = lerp(thetaStart, thetaEnd, u);
    _v4.set(cx + Math.cos(th) * radius, cy + Math.sin(u * PI) * 0.06, cz + Math.sin(th) * radius);
    trail.push(_v4, camPos, width);
  }
}

/**
 * Analytically populates a straight ribbon trail behind a flying projectile head
 * so `evaluateAt(t)` renders clean motion-aligned trails without history drift.
 */
function populateLineTrail(trail, ox, oy, oz, dirX, dirZ, headDist, tailLen, steps, width, camPos) {
  const startDist = Math.max(0, headDist - tailLen);
  const n = steps > 1 ? steps : 2;
  _v4.set(ox + dirX * startDist, oy, oz + dirZ * startDist);
  trail.reset(_v4);
  for (let i = 1; i <= n; i += 1) {
    const u = i / n;
    const dist = lerp(startDist, headDist, u);
    _v4.set(ox + dirX * dist, oy, oz + dirZ * dist);
    trail.push(_v4, camPos, width);
  }
}

// ===========================================================================
// 1. BASIC ATTACK (AA) — Whiteboard-Marker Baton Sweep (`Angular Cone`)
//    Palette: #16243D / #4A7BD0 / #F0F6FF (2.0x)
// ===========================================================================
function fireAutoAttack(k, a, fromPos, toPos) {
  const sid = a && a.f;
  const tid = a && a.t;
  const fx = fromPos ? fromPos.x : 0;
  const fy = fromPos ? fromPos.y : 0.72;
  const fz = fromPos ? fromPos.z : 0;
  const tx = toPos ? toPos.x : fx;
  const tz = toPos ? toPos.z : fz + 1.25;

  const casterPos = sid != null ? k.socketPos(sid, 'chest', _v0) : null;
  const pivX = casterPos ? casterPos.x : fx;
  const pivZ = casterPos ? casterPos.z : fz;
  const swingY = 0.72;

  let dx = tx - pivX;
  let dz = tz - pivZ;
  const dist = Math.hypot(dx, dz);
  if (dist > 1e-4) {
    dx /= dist;
    dz /= dist;
  } else {
    dx = 0;
    dz = 1;
  }

  const worldTheta = Math.atan2(dz, dx);
  const reach = 1.25; // Exact 125 px melee reach

  // Beat 1: 40ms measured windup with RightHand pull-back & blazer rim pulse
  if (sid != null) {
    k.recoil(sid, 'atk', 0.45);
    k.pulseRim(sid, PAL.aa.midHex, 0.9, 0.14);
  }

  k.spawnEffect({
    dur: 0.34,
    buildupEnd: 0.032,
    telegraphEnd: 0.040,
    holdStart: 0.025,
    holdEnd: 0.040,
    climaxEnd: 0.115,
    sustainEnd: 0.185,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.pivX = pivX;
      d.pivZ = pivZ;
      d.worldTheta = worldTheta;

      // Dark #16243D dry-erase shadow rail backing the 115-deg arc
      d.shadowArc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 3.2,
        hdrBoost: 0.95,
        additive: false,
      });

      // Hot #F0F6FF (2.0x) leading whiteboard-marker edge
      d.markerArc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 5.0,
        hdrBoost: PAL.aa.hdr,
        additive: true,
      });

      // Dynamic baton tip trail (zero-alloc scrubbable ribbon)
      d.trail = ctx.trail({
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 4.4,
        hdrBoost: 1.75,
        additive: true,
      });

      // 3 crisp ticked checklist dashes stamped along the 115-deg baton arc
      d.ticks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 3,
        life: 0.34,
        hdr: PAL.aa.hdr,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      // Track live caster pivot if available
      let cx = d.pivX;
      let cz = d.pivZ;
      if (sid != null) {
        const cur = k.socketPos(sid, 'chest', _v0);
        cx = cur.x;
        cz = cur.z;
      }

      const swingU = easeOutCubic(remap(t, 0.040, 0.160));
      const fadeOut = 1.0 - smoothstep(0.165, 0.34, t);
      const vis = t >= 0.036 && fadeOut > 0.01;
      const sweepOffset = lerp(-SWEEP_115_RAD * 0.45, SWEEP_115_RAD * 0.45, swingU);
      const baseRotY = ARC_MID_THETA - (d.worldTheta + sweepOffset * 0.35);

      if (d.shadowArc) {
        const sOp = vis ? clamp01(easeOutExpo(remap(t, 0.04, 0.085)) * fadeOut * 0.85) : 0;
        d.shadowArc
          .setVisible(sOp > 0.01)
          .setPos(cx, swingY - 0.03, cz)
          .setRot(0.08, baseRotY, 0)
          .setScale(reach * 0.96, 0.85, reach * 0.96)
          .setOpacity(sOp)
          .setDissolve(beats.aftermath * 0.95)
          .setTime(t);
      }

      if (d.markerArc) {
        const mOp = vis ? clamp01((beats.climax * 1.15 + beats.sustain * 0.85) * fadeOut) : 0;
        const mRad = reach * lerp(0.92, 1.04, swingU);
        d.markerArc
          .setVisible(mOp > 0.01)
          .setPos(cx, swingY + 0.01, cz)
          .setRot(-0.06, baseRotY - 0.06, 0)
          .setScale(mRad, 0.65, mRad)
          .setOpacity(mOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.25, PAL.aa.hdr, beats.climax))
          .setTime(t * 1.4);
      }

      if (d.trail) {
        if (t >= 0.04 && t <= 0.24) {
          const headTh = d.worldTheta + lerp(-SWEEP_115_RAD * 0.5, SWEEP_115_RAD * 0.5, swingU);
          const tailTh = headTh - SWEEP_115_RAD * (0.48 * (1.0 - beats.aftermath * 0.6));
          populateArcTrail(
            d.trail,
            cx,
            swingY,
            cz,
            reach,
            tailTh,
            headTh,
            6,
            0.16 * fadeOut,
            ctx.cameraPos,
          );
          d.trail.setVisible(true).setOpacity(fadeOut * 0.92).setDissolve(beats.aftermath).setTime(t);
        } else {
          d.trail.setVisible(false);
        }
      }

      // 3 ticked checklist dashes stamped progressively across the 115-deg arc
      if (d.ticks) {
        for (let i = 0; i < d.ticks.count; i += 1) {
          const slotFrac = (i - 1) * 0.34; // -0.34, 0, +0.34 of sweep
          const tickT = 0.055 + i * 0.028;
          const localU = remap(t, tickT, tickT + 0.19);
          if (localU <= 0 || localU >= 1) {
            d.ticks.setInstance(i, cx, swingY, cz, 0, 0, 0, 0, 0, 0, PAL.aa.coreHex, 1.0);
            continue;
          }
          const th = d.worldTheta + slotFrac * SWEEP_115_RAD;
          const rTick = reach * 1.03;
          const pop = easeOutBack(Math.min(1, localU * 4.0)) * (1.0 - smoothstep(0.45, 1.0, localU));
          const hot = localU < 0.3 ? PAL.aa.hdr : 1.1;
          d.ticks.setInstance(
            i,
            cx + Math.cos(th) * rTick,
            swingY + 0.04 + localU * 0.08,
            cz + Math.sin(th) * rTick,
            0,
            -th + 0.45,
            0.35,
            0.18 * pop,
            0.032 * pop,
            0.045 * pop,
            localU < 0.35 ? PAL.aa.coreHex : PAL.aa.midHex,
            hot,
          );
        }
      }
    },
  });

  // Cancel hit spark if target already died before impact
  if (tid != null) {
    const te = k.ent(tid);
    if (te && te.dead) return false;
  }
  return undefined;
}

function hitAutoAttack(k, a, hitPos) {
  const tid = a && a.t;
  if (tid != null) {
    const te = k.ent(tid);
    if (te && te.dead) return;
    k.pulseRim(tid, PAL.aa.coreHex, 0.95, 0.14);
    if (k.units && typeof k.units.flash === 'function') {
      k.units.flash(tid, PAL.aa.coreHex, 0.12);
    }
  }

  const hx = hitPos ? hitPos.x : 0;
  const hy = hitPos ? hitPos.y : 0.72;
  const hz = hitPos ? hitPos.z : 0;

  if (!k.lite) {
    k.lightWorld(hx, hy + 0.2, hz, PAL.aa.midHex, 4.5, 0.14);
  }

  k.spawnEffect({
    dur: 0.26,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.075,
    sustainEnd: 0.14,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.yaw = ctx.rngRange(0, TAU);

      // Crisp directional checklist cross-spark sigil
      d.cross = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
        spinDir: 1.8,
        additive: true,
      });

      // 2-stroke crisp checkmark tick burst at hitPos
      d.check = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 2,
        life: 0.22,
        hdr: PAL.aa.hdr,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
      });

      // 6 seeded dry-erase dust shards (zero alloc)
      ctx.burstInstanced('shard', {
        origin: setOrig(hx, hy, hz),
        spreadRadius: 0.12,
        count: 6,
        delay: 0,
        life: 0.25,
        speedMin: 1.6,
        speedMax: 3.8,
        upMin: 0.6,
        upMax: 2.1,
        drag: 3.2,
        gravity: 6.0,
        scaleMin: 0.09,
        scaleMax: 0.16,
        aspectX: 0.6,
        aspectY: 1.4,
        aspectZ: 0.6,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: PAL.aa.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const env = 1.0 - smoothstep(0.07, 0.20, t);
      if (d.cross) {
        const s = lerp(0.32, 0.78, easeOutExpo(remap(t, 0, 0.09)));
        d.cross
          .setVisible(env > 0.01)
          .setPos(hx, hy, hz)
          .setRot(-HALF_PI, 0, d.yaw + t * 2.2)
          .setScale(s, s, 1)
          .setOpacity(env * 0.95)
          .setTime(t * 2.4);
      }

      if (d.check) {
        const pop = easeOutBack(Math.min(1, t / 0.045)) * (1.0 - smoothstep(0.09, 0.22, t));
        const cHex = t < 0.07 ? PAL.aa.coreHex : PAL.aa.midHex;
        const hVal = t < 0.07 ? PAL.aa.hdr : 1.15;
        // Short downward stroke + long upward checkmark stroke
        d.check.setInstance(0, hx - 0.10, hy + 0.04, hz, 0, d.yaw, -0.78, 0.20 * pop, 0.04 * pop, 0.04 * pop, cHex, hVal);
        d.check.setInstance(1, hx + 0.12, hy + 0.12, hz, 0, d.yaw, 0.65, 0.36 * pop, 0.042 * pop, 0.042 * pop, cHex, hVal);
      }
    },
  });
}

// ===========================================================================
// 2. Q — Action Item (`projectile`, mark) | `Architectural Drop`
//    Palette: #2B2A20 / #F5D662 / #FFFFFF (2.5x)
//    Range 760 px (7.6 u), speed 1700 px/s, width 80 px, mark 6000 ms
// ===========================================================================
function spawnActionItemMark(k, tid, fallbackX, fallbackZ, sid) {
  if (tid == null) return;
  consumeActionItemMark(tid);

  const dur = 6.0; // Exact 6000 ms actionitem mark duration
  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: 0.05,
    holdStart: 0.02,
    holdEnd: 0.05,
    climaxEnd: 0.14,
    sustainEnd: 5.58,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.lastX = fallbackX;
      d.lastY = 2.05;
      d.lastZ = fallbackZ;

      // 3D high-priority checkbox outer frame orbiting 0.45 u above target head
      d.frame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.35,
        hdrBoost: 1.55,
        additive: false,
      });

      // Subtle golden drafting halo beneath the floating checkbox badge
      d.halo = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 1.2,
        additive: true,
      });

      // 4 crisp task-card bars: slate backing + priority yellow header + glowing check/exclamation strokes
      d.badge = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: dur,
        hdr: PAL.q.hdr,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const te = k.ent(tid);
      if (te && te.dead) {
        if (d.frame) d.frame.setVisible(false);
        if (d.halo) d.halo.setVisible(false);
        if (d.badge) {
          for (let i = 0; i < d.badge.count; i += 1) {
            d.badge.setInstance(i, d.lastX, d.lastY, d.lastZ, 0, 0, 0, 0, 0, 0, PAL.q.darkHex, 1.0);
          }
        }
        return;
      }

      if (te) {
        k.socketPos(tid, 'head', _v0);
        d.lastX = _v0.x;
        d.lastY = _v0.y + 0.45;
        d.lastZ = _v0.z;
      }

      // 1.5 Hz gentle executive priority pulse
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.5 * TAU);
      const bob = Math.sin(t * 1.5 * TAU) * 0.055;
      const bx = d.lastX;
      const by = d.lastY + bob;
      const bz = d.lastZ;
      const spinY = t * 1.45;
      const cosS = Math.cos(spinY);
      const sinS = Math.sin(spinY);
      const pop = easeOutBack(Math.min(1, t / 0.14)) * (1.0 - beats.aftermath);

      if (d.frame) {
        const s = (0.38 + pulse * 0.04) * pop;
        d.frame
          .setVisible(pop > 0.01)
          .setPos(bx, by - s * 0.5, bz)
          .setRot(0, spinY, 0)
          .setScale(s, s, s * 0.28)
          .setOpacity(clamp01(0.95 * (1.0 - beats.aftermath)))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.35, PAL.q.hdr, pulse * 0.55 + beats.climax * 0.45))
          .setTime(t);
      }

      if (d.halo) {
        const hs = (0.58 + pulse * 0.08) * pop;
        d.halo
          .setVisible(pop > 0.01)
          .setPos(bx, by - 0.16, bz)
          .setRot(-HALF_PI, 0, -spinY * 0.7)
          .setScale(hs, hs, 1)
          .setOpacity(clamp01((0.55 + pulse * 0.25) * (1.0 - beats.aftermath)))
          .setTime(t);
      }

      if (d.badge) {
        const fade = pop;
        const coreH = lerp(1.45, PAL.q.hdr, pulse * 0.65 + beats.climax * 0.35);
        // 0: dark #2B2A20 slate backing card
        d.badge.setInstance(0, bx, by, bz, 0, spinY, 0, 0.32 * fade, 0.34 * fade, 0.035 * fade, PAL.q.darkHex, 0.85);
        // 1: #F5D662 priority top header bar
        d.badge.setInstance(1, bx, by + 0.12 * fade, bz, 0, spinY, 0, 0.33 * fade, 0.075 * fade, 0.055 * fade, PAL.q.midHex, 1.15);
        // 2 & 3: crisp glowing #FFFFFF high-priority checkmark strokes on front face
        const offZ = 0.036 * fade;
        d.badge.setInstance(
          2,
          bx + sinS * offZ - cosS * 0.05 * fade,
          by - 0.04 * fade,
          bz + cosS * offZ + sinS * 0.05 * fade,
          0,
          spinY,
          -0.78,
          0.11 * fade,
          0.036 * fade,
          0.03 * fade,
          PAL.q.coreHex,
          coreH,
        );
        d.badge.setInstance(
          3,
          bx + sinS * offZ + cosS * 0.04 * fade,
          by - 0.01 * fade,
          bz + cosS * offZ - sinS * 0.04 * fade,
          0,
          spinY,
          0.72,
          0.19 * fade,
          0.036 * fade,
          0.03 * fade,
          PAL.q.coreHex,
          coreH,
        );
      }
    },
    onDispose() {
      const cur = _activeMarks.get(tid);
      if (cur && cur.handle === handle) _activeMarks.delete(tid);
    },
  });

  if (handle) {
    _activeMarks.set(tid, { handle, sid });
    trimMap(_activeMarks);
  }
}

function spawnQImpactStamp(k, m, wx, wy, wz, tid) {
  // Beat 3: 50ms micro-compression -> 2-frame #FFFFFF (2.5x) stamp flash + shockwave + light
  k.spawnEffect({
    dur: 0.49, // 50ms compression + 440ms cooling aftermath
    buildupEnd: 0.035,
    telegraphEnd: 0.050,
    holdStart: 0.005,
    holdEnd: 0.050,
    climaxEnd: 0.115,
    sustainEnd: 0.17,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Pinning Jira task-card prism compressing flush onto target before dissolving
      d.card = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.45,
        hdrBoost: PAL.q.hdr,
        additive: false,
      });

      // Crisp 2-frame stamp shock reticle
      d.stampSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.2,
        additive: true,
      });

      // Floor drafting stamp ring
      d.floorRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.q.core,
        hot: PAL.q.core,
        swirlTwist: 0.8,
        spinSpeed: 2.0,
        radialSpeed: 0.55,
        innerFade: 0.55,
        outerFade: 0.98,
        hdrBoost: 1.75,
        additive: true,
      });

      // 8 seeded checkbox spark shards drifting downward during Beat 5 aftermath
      ctx.burstInstanced('shard', {
        origin: setOrig(wx, wy + 0.1, wz),
        spreadRadius: 0.22,
        count: 8,
        delay: 0.05,
        life: 0.42,
        speedMin: 1.5,
        speedMax: 4.2,
        upMin: 0.5,
        upMax: 2.2,
        drag: 2.6,
        gravity: 7.5,
        scaleMin: 0.10,
        scaleMax: 0.19,
        aspectX: 0.75,
        aspectY: 1.25,
        aspectZ: 0.4,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: PAL.q.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t >= 0.05 && !d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.42, 0.16);
        k.lightWorld(wx, wy + 0.35, wz, PAL.q.midHex, 9.0, 0.22);
        triggerPost(k, wx, wy, wz, 0.24, PAL.q.mid, PAL.q.core, 0.18, 0.22, 0.22, 0.10, 0.006, 0, 0.04, 0, 0);
        if (tid != null) {
          k.pulseRim(tid, PAL.q.midHex, 1.35, 0.25);
          spawnActionItemMark(k, tid, wx, wz, m && m.sid);
        }
      }

      // 50ms micro-compression squash then snap-expand & erode
      const comp = t < 0.05 ? lerp(1.0, 0.58, beats.holdDip) : lerp(1.28, 0.92, easeOutExpo(remap(t, 0.05, 0.18)));
      const cardOp = 1.0 - smoothstep(0.18, 0.48, t);
      if (d.card) {
        d.card
          .setVisible(cardOp > 0.01)
          .setPos(wx, wy, wz)
          .setRot(HALF_PI * 0.25, t * 2.4, 0)
          .setScale(0.46 * comp, 0.09 * comp, 0.60 * comp)
          .setOpacity(cardOp)
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }

      if (d.stampSigil) {
        const sOp = t >= 0.045 ? (1.0 - smoothstep(0.12, 0.34, t)) : beats.anticipation * 0.6;
        const sScale = t < 0.05 ? lerp(0.9, 0.45, beats.holdDip) : lerp(0.55, 1.25, easeOutExpo(remap(t, 0.05, 0.16)));
        d.stampSigil
          .setVisible(sOp > 0.01)
          .setPos(wx, wy + 0.05, wz)
          .setRot(-HALF_PI, 0, t * 2.5)
          .setScale(sScale, sScale, 1)
          .setOpacity(sOp)
          .setTime(t * 2.0);
      }

      if (d.floorRing) {
        const fOp = t >= 0.05 ? (1.0 - smoothstep(0.14, 0.42, t)) * 0.85 : 0;
        const fR = lerp(0.35, 1.05, easeOutExpo(remap(t, 0.05, 0.24)));
        d.floorRing
          .setVisible(fOp > 0.01)
          .setPos(wx, 0.05, wz)
          .setScale(fR, 1.0, fR)
          .setOpacity(fOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.2, PAL.q.hdr, beats.climax))
          .setTime(t);
      }
    },
  });
}

function castQ(k, m) {
  if (!m) return false;
  const sid = m.sid;

  // Hit event: snap active spinning card onto target & pin 6000 ms Action Item mark
  if (m.k === 'hit') {
    stopRecord(_activeQProj, sid);
    const tid = m.id ?? m.tid ?? null;
    if (tid != null) {
      k.socketPos(tid, 'chest', _v0);
      spawnQImpactStamp(k, m, _v0.x, _v0.y, _v0.z, tid);
    } else if (fin(m.x, m.y)) {
      spawnQImpactStamp(k, m, m.x * S, 0.85, m.y * S, null);
    }
    return true;
  }

  // Projectile cast
  stopRecord(_activeQProj, sid);
  const pMe = k.me(m);
  const oxSim = fin(m.x) ? m.x : pMe.x;
  const oySim = fin(m.y) ? m.y : pMe.y;
  const ang = k.ang(m);
  const dx = fin(m.dx) ? m.dx : Math.cos(ang);
  const dy = fin(m.dy) ? m.dy : Math.sin(ang);
  const dLen = Math.hypot(dx, dy) || 1;
  const dirX = dx / dLen;
  const dirZ = dy / dLen;
  const yaw = Math.atan2(dirX, dirZ);

  const rangePx = fin(m.range) ? m.range : 760;
  const speedPx = fin(m.speed) ? m.speed : 1700;
  const widthPx = fin(m.width) ? m.width : 80;
  const rangeW = rangePx * S;
  const widthW = widthPx * S;
  const halfW = widthW * 0.5;
  const flightSec = Math.max(0.12, rangePx / Math.max(200, speedPx));
  const launchHold = 0.045; // 45ms crisp card toss anticipation
  const aftermathSec = 0.42;
  const totalDur = launchHold + flightSec + aftermathSec;

  // Resolve weapon_tip launch socket (fallback to sim origin at y = 0.88)
  let launchX = oxSim * S;
  let launchY = 0.88;
  let launchZ = oySim * S;
  if (sid != null) {
    k.socketPos(sid, 'weapon_tip', _v0);
    if (Math.hypot(_v0.x - launchX, _v0.z - launchZ) < 1.6) {
      launchX = _v0.x;
      launchY = Math.max(0.70, _v0.y);
      launchZ = _v0.z;
    }
    k.recoil(sid, 'q', 0.50);
    k.pulseRim(sid, PAL.q.midHex, 1.1, 0.18);
  }

  // Authoritative telegraph corridor (exact 760 x 80 px)
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: oxSim,
      y: oySim,
      mode: 2,
      a: rangeW,
      b: halfW,
      ext: rangeW * 1.03,
      rot: -Math.atan2(dirZ, dirX),
      color: PAL.q.midHex,
      delay: Math.min(0.14, flightSec * 0.45),
    });
  }

  const endX = launchX + dirX * rangeW;
  const endZ = launchZ + dirZ * rangeW;
  const perpX = -dirZ;
  const perpZ = dirX;

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.032,
    telegraphEnd: 0.090,
    holdStart: 0.015,
    holdEnd: launchHold,
    climaxEnd: launchHold + 0.065,
    sustainEnd: launchHold + flightSec,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // Beveled 3D Jira task-card slate prism
      d.card = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.1,
        contactWidth: 0.35,
        hdrBoost: PAL.q.hdr,
        additive: false,
      });

      // Beat 1 wrist-snap reticle at weapon_tip
      d.muzzle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.6,
        additive: true,
      });

      // Pooled dynamic ribbon trail (width 0.45 u)
      d.trail = ctx.trail({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 4.0,
        hdrBoost: 2.0,
        additive: true,
      });

      // Jira card detail bars (0: priority gold bar, 1: hot ticket header glow, 2-3: checklist lines)
      // + Beat 2 drafting corridor perimeter rails (4-5)
      d.cardDetails = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 6,
        life: totalDur,
        hdr: PAL.q.hdr,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
      });

      // 8 seeded checkbox spark shards drifting downward on max-range miss dissolution
      ctx.burstInstanced('shard', {
        origin: setOrig(endX, launchY, endZ),
        dir: setDirObj(dirX, 0.15, dirZ),
        coneSpread: 2.2,
        count: 8,
        delay: launchHold + flightSec,
        life: aftermathSec,
        speedMin: 1.0,
        speedMax: 2.8,
        upMin: 0.3,
        upMax: 1.4,
        drag: 2.8,
        gravity: 6.8,
        scaleMin: 0.09,
        scaleMax: 0.16,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const flyU = clamp01((t - launchHold) / flightSec);
      const dist = flyU * rangeW;
      const hx = launchX + dirX * dist;
      const hz = launchZ + dirZ * dist;
      const hy = launchY + Math.sin(flyU * PI) * 0.12;
      const afterU = remap(t, launchHold + flightSec, totalDur);
      const aliveAlpha = 1.0 - smoothstep(0.0, 1.0, afterU);

      // Beat 1: miniature Jira card materializes & compresses at weapon_tip
      const matScale = t < launchHold
        ? lerp(0.35, 1.05, easeOutQuad(t / launchHold)) * lerp(1.0, 0.84, beats.holdDip)
        : lerp(1.12, 1.0, easeOutExpo(remap(t, launchHold, launchHold + 0.08))) * (1.0 - afterU * 0.25);

      const spinY = yaw + t * 14.5;
      const cosS = Math.cos(spinY);
      const sinS = Math.sin(spinY);

      if (d.card) {
        d.card
          .setVisible(aliveAlpha > 0.01)
          .setPos(hx, hy, hz)
          .setRot(0.18, spinY, 0.12 * Math.sin(t * 16.0))
          .setScale(0.50 * matScale, 0.09 * matScale, 0.64 * matScale)
          .setOpacity(aliveAlpha)
          .setDissolve(afterU)
          .setHdr(lerp(1.45, PAL.q.hdr, beats.climax + (1.0 - afterU) * 0.35))
          .setTime(t);
      }

      if (d.muzzle) {
        const mOp = t < 0.13 ? (1.0 - smoothstep(0.05, 0.13, t)) : 0;
        const ms = lerp(0.28, 0.76, easeOutExpo(remap(t, 0, 0.09)));
        d.muzzle
          .setVisible(mOp > 0.01)
          .setPos(launchX, launchY, launchZ)
          .setRot(0, yaw, t * 4.0)
          .setScale(ms, ms, 1)
          .setOpacity(mOp * 0.9)
          .setTime(t * 2.0);
      }

      if (d.trail) {
        if (t >= launchHold && aliveAlpha > 0.02) {
          populateLineTrail(
            d.trail,
            launchX,
            hy,
            launchZ,
            dirX,
            dirZ,
            dist,
            Math.min(dist, 2.2),
            6,
            0.45 * aliveAlpha,
            ctx.cameraPos,
          );
          d.trail
            .setVisible(true)
            .setOpacity(aliveAlpha * 0.9)
            .setDissolve(afterU)
            .setHdr(lerp(1.4, PAL.q.hdr, beats.climax))
            .setTime(t);
        } else {
          d.trail.setVisible(false);
        }
      }

      if (d.cardDetails) {
        const cS = matScale * aliveAlpha;
        // 0: #F5D662 priority header strip on top of spinning Jira card
        d.cardDetails.setInstance(
          0,
          hx + sinS * 0.16 * cS,
          hy + 0.06 * cS,
          hz + cosS * 0.16 * cS,
          0.18,
          spinY,
          0,
          0.44 * cS,
          0.04 * cS,
          0.14 * cS,
          PAL.q.midHex,
          1.35,
        );
        // 1: #FFFFFF (2.5x) glowing ticket header core strip
        d.cardDetails.setInstance(
          1,
          hx + sinS * 0.19 * cS,
          hy + 0.075 * cS,
          hz + cosS * 0.19 * cS,
          0.18,
          spinY,
          0,
          0.36 * cS,
          0.03 * cS,
          0.07 * cS,
          PAL.q.coreHex,
          PAL.q.hdr,
        );
        // 2 & 3: dark #2B2A20 checklist rows on card face
        d.cardDetails.setInstance(
          2,
          hx - sinS * 0.04 * cS,
          hy + 0.06 * cS,
          hz - cosS * 0.04 * cS,
          0.18,
          spinY,
          0,
          0.34 * cS,
          0.028 * cS,
          0.05 * cS,
          PAL.q.darkHex,
          0.9,
        );
        d.cardDetails.setInstance(
          3,
          hx - sinS * 0.16 * cS,
          hy + 0.06 * cS,
          hz - cosS * 0.16 * cS,
          0.18,
          spinY,
          0,
          0.26 * cS,
          0.028 * cS,
          0.05 * cS,
          PAL.q.darkHex,
          0.9,
        );

        // 4 & 5: Beat 2 thin #2B2A20 / #F5D662 drafting perimeter rails (0 -> 90 ms)
        const railEnv = t < 0.12 ? (1.0 - smoothstep(0.065, 0.12, t)) : 0;
        const railLen = rangeW * easeOutExpo(Math.min(1, t / 0.055));
        const midX = launchX + dirX * (railLen * 0.5);
        const midZ = launchZ + dirZ * (railLen * 0.5);
        d.cardDetails.setInstance(
          4,
          midX + perpX * halfW,
          0.05,
          midZ + perpZ * halfW,
          0,
          yaw,
          0,
          0.045 * railEnv,
          0.025 * railEnv,
          railLen * railEnv,
          PAL.q.midHex,
          1.35,
        );
        d.cardDetails.setInstance(
          5,
          midX - perpX * halfW,
          0.05,
          midZ - perpZ * halfW,
          0,
          yaw,
          0,
          0.045 * railEnv,
          0.025 * railEnv,
          railLen * railEnv,
          PAL.q.midHex,
          1.35,
        );
      }
    },
    onDispose() {
      const cur = _activeQProj.get(sid);
      if (cur && cur.handle === handle) _activeQProj.delete(sid);
    },
  });

  if (handle && sid != null) {
    _activeQProj.set(sid, { handle });
    trimMap(_activeQProj);
  }
  return true;
}

function landQ(k, m, x, y) {
  if (!fin(x, y)) return;
  const tid = m && (m.id ?? m.tid ?? null);
  spawnQImpactStamp(k, m || {}, x * S, 0.85, y * S, tid);
}

// ===========================================================================
// 3. W — Pep Talk (`allies`) | `Cresting Wave`
//    Palette: #142642 / #6FA8FF / #FFFFFF (2.4x)
//    Self radius 400 px (4.0 u), duration 2500 ms; ally shoulder-chevrons
// ===========================================================================
function spawnAllyShoulderChevrons(k, targetId, fallbackX, fallbackZ, durSec) {
  const dur = durSec + 0.45;
  k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: 0.06,
    holdStart: 0.01,
    holdEnd: 0.055,
    climaxEnd: 0.14,
    sustainEnd: durSec,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.lastX = fallbackX;
      d.lastY = 1.05;
      d.lastZ = fallbackZ;

      // Twin motivational shoulder-chevron stacks (left + right, 2 stacked V-chevrons per side = 8 bars)
      // plus 4 cobalt shield-rim backing bars (12 total, 1 draw call)
      d.chevrons = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 12,
        life: dur,
        hdr: PAL.w.hdr,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (targetId != null) {
        const e = k.ent(targetId);
        if (e && e.dead) {
          if (d.chevrons) {
            for (let i = 0; i < d.chevrons.count; i += 1) {
              d.chevrons.setInstance(i, d.lastX, d.lastY, d.lastZ, 0, 0, 0, 0, 0, 0, PAL.w.darkHex, 1.0);
            }
          }
          return;
        }
        if (e) {
          k.socketPos(targetId, 'chest', _v0);
          d.lastX = _v0.x;
          d.lastY = _v0.y;
          d.lastZ = _v0.z;
        }
      }

      const cx = d.lastX;
      const cy = d.lastY;
      const cz = d.lastZ;
      const enter = easeOutBack(remap(t, 0.055, 0.22));
      const exit = 1.0 - smoothstep(durSec, dur, t);
      const env = clamp01(enter * exit);
      const orbitYaw = t * 1.15;
      const breath = Math.sin(t * 4.5) * 0.045;
      const rad = 0.56;

      if (!d.chevrons) return;
      for (let side = 0; side < 2; side += 1) {
        const ang = orbitYaw + side * PI;
        const sx = cx + Math.cos(ang) * rad;
        const sz = cz + Math.sin(ang) * rad;
        const faceYaw = -ang + HALF_PI;
        const baseIdx = side * 6;

        // 2 stacked upward motivational chevrons (each V = 2 slanted bars)
        for (let tier = 0; tier < 2; tier += 1) {
          const ty = cy + 0.08 + tier * 0.14 + breath;
          const isTop = tier === 1;
          const col = isTop ? PAL.w.coreHex : PAL.w.midHex;
          const hdr = isTop ? lerp(1.55, PAL.w.hdr, beats.climax + 0.25) : 1.15;
          const sc = env * (isTop ? 1.0 : 0.92);
          const off = 0.062 * sc;
          const dxSide = Math.cos(faceYaw) * off;
          const dzSide = -Math.sin(faceYaw) * off;

          d.chevrons.setInstance(
            baseIdx + tier * 2 + 0,
            sx - dxSide,
            ty,
            sz - dzSide,
            0,
            faceYaw,
            0.55,
            0.16 * sc,
            0.038 * sc,
            0.036 * sc,
            col,
            hdr,
          );
          d.chevrons.setInstance(
            baseIdx + tier * 2 + 1,
            sx + dxSide,
            ty,
            sz + dzSide,
            0,
            faceYaw,
            -0.55,
            0.16 * sc,
            0.038 * sc,
            0.036 * sc,
            col,
            hdr,
          );
        }

        // 2 dark #142642 contrast shoulder backing slats
        d.chevrons.setInstance(
          baseIdx + 4,
          sx,
          cy + 0.05 + breath,
          sz,
          0,
          faceYaw,
          0,
          0.26 * env,
          0.032 * env,
          0.05 * env,
          PAL.w.darkHex,
          0.85,
        );
        d.chevrons.setInstance(
          baseIdx + 5,
          sx,
          cy + 0.19 + breath,
          sz,
          0,
          faceYaw,
          0,
          0.22 * env,
          0.028 * env,
          0.05 * env,
          PAL.w.darkHex,
          0.85,
        );
      }
    },
  });
}

function castW(k, m) {
  if (!m) return false;
  const sid = m.sid;
  const pMe = k.me(m);
  const cxSim = fin(m.x) ? m.x : pMe.x;
  const cySim = fin(m.y) ? m.y : pMe.y;
  const radiusPx = fin(m.r) ? m.r : 400;
  const R = radiusPx * S; // Exact 4.0 u
  const buffSec = (fin(m.ms) ? m.ms : 2500) * 0.001;
  const totalDur = buffSec + 0.45; // 2.95 s (2.50s sustain + 0.45s aftermath)
  const holdEnd = 0.055; // 55 ms mic-check inhale

  let cx = cxSim * S;
  let cz = cySim * S;
  let chestY = 1.05;
  if (sid != null) {
    k.socketPos(sid, 'chest', _v0);
    cx = _v0.x;
    chestY = _v0.y;
    cz = _v0.z;
    k.recoil(sid, 'w', 0.35);
    k.pulseRim(sid, PAL.w.midHex, 1.2, 0.28);
  }

  // Beat 2: crisp 400 px perimeter telegraph ring (low interior fill)
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: cxSim,
      y: cySim,
      mode: 0,
      a: R,
      ext: R * 1.04,
      color: PAL.w.midHex,
      delay: 0.075,
    });
  }

  // Motivational shoulder-chevrons on EM + any ally ids listed in payload
  spawnAllyShoulderChevrons(k, sid, cx, cz, buffSec);
  const allyIds = Array.isArray(m.allies) ? m.allies : (Array.isArray(m.ids) ? m.ids : null);
  if (allyIds) {
    for (let i = 0; i < allyIds.length; i += 1) {
      const aid = allyIds[i];
      if (aid == null || aid === sid) continue;
      const ae = k.ent(aid);
      if (ae) {
        k.pulseRim(aid, PAL.w.midHex, 1.05, 0.25);
        spawnAllyShoulderChevrons(k, aid, ae.x * S, ae.y * S, buffSec);
      }
    }
  } else if (m.tid != null && m.tid !== sid) {
    const ae = k.ent(m.tid);
    if (ae) {
      k.pulseRim(m.tid, PAL.w.midHex, 1.05, 0.25);
      spawnAllyShoulderChevrons(k, m.tid, ae.x * S, ae.y * S, buffSec);
    }
  }

  const tickCount = k.lite ? 10 : 16;

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.042,
    telegraphEnd: 0.070,
    holdStart: 0.015,
    holdEnd,
    climaxEnd: 0.115,
    sustainEnd: buffSec,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Beat 1: 10 inward #6FA8FF acoustic motes drawn into chest during 55ms mic-check inhale
      ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: setOrig(cx, chestY, cz),
        count: k.lite ? 6 : 10,
        delay: 0,
        life: 0.095,
        radius: 1.55,
        height: 0.65,
        speed: 3.4,
        scaleMin: 0.14,
        scaleMax: 0.24,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 2.1,
      });

      // Beat 3-5: 3D curved acoustic bell-wave crest (polarRing scaled vertically into rising bell!)
      d.bellWave = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        inner: PAL.w.core,
        hot: PAL.w.core,
        swirlTwist: 1.15,
        spinSpeed: 1.4,
        radialSpeed: -0.65,
        flowStrength: 0.16,
        innerFade: 0.34,
        outerFade: 0.99,
        serration: 0.12,
        hdrBoost: 1.85,
        additive: false,
      });

      // Beat 3-5: Depth-softened translucent acoustic crest dome (DEPTH_FADE_GLSL floor seam)
      d.crestDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.3,
        contactWidth: 0.68,
        hdrBoost: PAL.w.hdr,
        additive: false,
      });

      // Beat 3-4: Sculpted rising harmonic crest rim ring
      d.harmonicRim = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 3.4,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      // Beat 2-4: Calm cobalt acoustic bezel tick-marks around exact 4.0 u perimeter
      d.bezelTicks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: tickCount,
        life: totalDur,
        hdr: 1.65,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
      });

      // Beat 5: 12 seeded sky-blue sparkles drifting upward
      ctx.burstInstanced('glint', {
        origin: setOrig(cx, 0.45, cz),
        spreadRadius: R * 0.78,
        count: k.lite ? 7 : 12,
        delay: Math.max(0.2, buffSec - 0.12),
        life: 0.56,
        speedMin: 0.3,
        speedMax: 1.1,
        upMin: 1.2,
        upMax: 2.6,
        drag: 1.4,
        gravity: -1.4,
        floorClamp: false,
        scaleMin: 0.15,
        scaleMax: 0.28,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      let ox = cx;
      let oz = cz;
      if (sid != null) {
        const e = k.ent(sid);
        if (e && !e.dead) {
          k.socketPos(sid, 'chest', _v0);
          ox = _v0.x;
          oz = _v0.z;
        }
      }

      // Beat 3 Climax snap at 55 ms
      if (t >= holdEnd && !d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.40, 0.18);
        k.lightWorld(ox, 1.35, oz, PAL.w.midHex, 8.0, 0.25);
        triggerPost(k, ox, 0.9, oz, 0.26, PAL.w.mid, PAL.w.core, 0.14, 0.24, 0.16, 0.08, 0.004, 0, 0.04, 0, 0);
      }

      const launched = t >= holdEnd;
      const expandU = easeOutExpo(remap(t, holdEnd, holdEnd + 0.52));
      const curR = lerp(0.55, R, expandU);
      const crestH = lerp(1.35, 0.65, expandU) * (1.0 - beats.aftermath * 0.45);
      const wavePulse = 0.85 + 0.15 * Math.sin((t - holdEnd) * 4.2);

      // 3D curved acoustic bell-wave crest (cupHeight 0.05 * scale.y 14 -> 0.70 u curved 3D lip!)
      if (d.bellWave) {
        const bOp = launched ? clamp01((beats.climax * 1.15 + beats.sustain * 0.78) * wavePulse) : 0;
        d.bellWave
          .setVisible(bOp > 0.01)
          .setPos(ox, 0.06, oz)
          .setScale(curR, 12.0 * (0.65 + 0.35 * (1.0 - expandU)), curR)
          .setOpacity(bOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.25, PAL.w.hdr, beats.climax))
          .setTime(t);
      }

      // Depth-softened translucent acoustic crest shell (DEPTH_FADE_GLSL floor contact seam)
      if (d.crestDome) {
        const dOp = launched ? clamp01((beats.climax * 0.95 + beats.sustain * 0.55) * (1.0 - beats.aftermath)) : 0;
        d.crestDome
          .setVisible(dOp > 0.01)
          .setPos(ox, 0.02, oz)
          .setScale(curR, crestH, curR)
          .setOpacity(dOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.15, PAL.w.hdr, beats.climax))
          .setTime(t);
      }

      // Rising cobalt-white harmonic crest lip sweeping outward & upward
      if (d.harmonicRim) {
        const hU = remap(t, holdEnd, holdEnd + 0.48);
        const hOp = launched && hU < 1 ? (1.0 - smoothstep(0.45, 1.0, hU)) * 0.92 : 0;
        const hR = lerp(0.45, R * 0.98, easeOutExpo(hU));
        d.harmonicRim
          .setVisible(hOp > 0.01)
          .setPos(ox, 0.38 + Math.sin(hU * PI) * 0.72, oz)
          .setRot(HALF_PI, 0, t * 2.4)
          .setScale(hR, hR, 0.55)
          .setOpacity(hOp)
          .setDissolve(smoothstep(0.55, 1.0, hU))
          .setHdr(lerp(1.4, PAL.w.hdr, beats.climax))
          .setTime(t * 1.6);
      }

      // Acoustic bezel tick-marks around exact 4.0 u perimeter
      if (d.bezelTicks) {
        const bezelOp = clamp01((beats.telegraph * 0.95 + beats.sustain * 0.65) * (1.0 - beats.aftermath));
        for (let i = 0; i < d.bezelTicks.count; i += 1) {
          const a = (i / d.bezelTicks.count) * TAU + t * 0.22;
          const waveH = 0.08 + 0.14 * Math.max(0, Math.sin(t * 5.2 - i * 0.7));
          const scl = bezelOp;
          d.bezelTicks.setInstance(
            i,
            ox + Math.cos(a) * R,
            0.05 + waveH * 0.5 * scl,
            oz + Math.sin(a) * R,
            0,
            -a,
            0,
            0.09 * scl,
            waveH * scl,
            0.045 * scl,
            (i & 1) === 0 ? PAL.w.midHex : PAL.w.coreHex,
            (i & 1) === 0 ? 1.15 : lerp(1.35, PAL.w.hdr, beats.climax),
          );
        }
      }
    },
  });

  return true;
}

// ===========================================================================
// 4. E — Performance Review (`line`, hold-charged, disarm + detonate) | `Linear Rail`
//    Palette: #242B38 / #E8E8E8 / #FFF5A8 (2.8x; 3.0x on Action Item burst)
//    Hold 200-1200 ms -> len 364..676 px, w 88..154 px, delay 250 ms, disarm 0.8..2.24 s
// ===========================================================================
function startECharge(k, m) {
  const sid = m.sid;
  stopRecord(_activeECharge, sid);

  const minSec = (fin(m.minMs) ? m.minMs : 200) * 0.001;
  const maxSec = (fin(m.maxMs) ? m.maxMs : 1200) * 0.001;
  const dur = maxSec + 0.8;

  if (sid != null) {
    k.recoil(sid, 'e', 0.35);
    k.pulseRim(sid, PAL.e.coreHex, 0.85, 0.25);
  }

  const rec = { handle: null, frac: 0 };
  const handle = k.spawnEffect({
    dur,
    buildupEnd: minSec,
    telegraphEnd: maxSec,
    holdStart: maxSec,
    holdEnd: maxSec + 0.05,
    climaxEnd: maxSec + 0.12,
    sustainEnd: dur - 0.15,
    hdrPeak: 1.85,
    onInit(ctx) {
      const d = ctx.data;
      d.lastRimTick = 0;

      // Holographic evaluation clipboard rubric framed between hand_l and hand_r
      d.clipboard = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.1,
        contactWidth: 0.4,
        hdrBoost: 1.55,
        additive: false,
      });

      // 2 twin sliding scorecard rails + 6 grade-band dividers + 2 hand brackets
      d.rubric = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 10,
        life: dur,
        hdr: 1.9,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const chargeU = clamp01((t - minSec) / Math.max(0.05, maxSec - minSec));
      rec.frac = chargeU;

      // Escalating pulseRim (0.8 -> 1.5) during hold
      if (sid != null && t - d.lastRimTick >= 0.22) {
        d.lastRimTick = t;
        k.pulseRim(sid, PAL.e.coreHex, lerp(0.8, 1.5, chargeU), 0.22);
      }

      // Resolve live caster sockets (hand_l, hand_r, feet, facing)
      let ox = 0;
      let oz = 0;
      let dirX = 0;
      let dirZ = 1;
      let handX = 0;
      let handY = 1.05;
      let handZ = 0.35;
      _v2.set(-0.35, 1.0, 0.25);
      _v3.set(0.35, 1.0, 0.25);
      if (sid != null) {
        const basis = k.socketBasis(sid, 'chest', _v0, _v1);
        ox = basis.pos.x;
        oz = basis.pos.z;
        dirX = basis.dir.x;
        dirZ = basis.dir.z;
        k.socketPos(sid, 'hand_l', _v2);
        k.socketPos(sid, 'hand_r', _v3);
        handX = (_v2.x + _v3.x) * 0.5 + dirX * 0.35;
        handY = (_v2.y + _v3.y) * 0.5 + 0.12;
        handZ = (_v2.z + _v3.z) * 0.5 + dirZ * 0.35;
      }
      const yaw = Math.atan2(dirX, dirZ);
      const perpX = -dirZ;
      const perpZ = dirX;

      // Progressive scaling: range 364 -> 676 px (3.64 -> 6.76 u), width 88 -> 154 px (0.88 -> 1.54 u)
      const lenW = lerp(3.64, 6.76, chargeU);
      const halfW = lerp(0.44, 0.77, chargeU);

      if (d.clipboard) {
        const cS = lerp(0.38, 0.62, chargeU);
        d.clipboard
          .setVisible(true)
          .setPos(handX, handY - cS * 0.5, handZ)
          .setRot(0.15, yaw, 0)
          .setScale(cS * 1.25, cS, 0.14)
          .setOpacity(0.88)
          .setHdr(lerp(1.15, 2.0, chargeU))
          .setTime(t);
      }

      if (d.rubric) {
        const midX = ox + dirX * (lenW * 0.5);
        const midZ = oz + dirZ * (lenW * 0.5);
        const railHdr = lerp(1.05, 2.1, chargeU);
        const railCol = chargeU > 0.75 ? PAL.e.coreHex : PAL.e.midHex;
        // 0 & 1: Twin expanding #E8E8E8 scorecard side rails
        d.rubric.setInstance(0, midX + perpX * halfW, 0.08, midZ + perpZ * halfW, 0, yaw, 0, 0.065, 0.055, lenW, railCol, railHdr);
        d.rubric.setInstance(1, midX - perpX * halfW, 0.08, midZ - perpZ * halfW, 0, yaw, 0, 0.065, 0.055, lenW, railCol, railHdr);
        // 2..7: 6 sliding grade-band rubric cross-dividers
        for (let i = 0; i < 6; i += 1) {
          const frac = (i + 1) / 6;
          const gx = ox + dirX * (lenW * frac);
          const gz = oz + dirZ * (lenW * frac);
          const isEnd = i === 5;
          d.rubric.setInstance(
            2 + i,
            gx,
            0.07,
            gz,
            0,
            yaw,
            0,
            halfW * 2.0,
            0.032,
            isEnd ? 0.08 : 0.04,
            isEnd ? PAL.e.coreHex : PAL.e.midHex,
            isEnd ? railHdr * 1.15 : 1.05,
          );
        }
        // 8 & 9: Hand-mounted holographic ledger brackets
        d.rubric.setInstance(8, _v2.x, _v2.y, _v2.z, 0, yaw, 0.3, 0.14, 0.22, 0.04, PAL.e.midHex, 1.25);
        d.rubric.setInstance(9, _v3.x, _v3.y, _v3.z, 0, yaw, -0.3, 0.14, 0.22, 0.04, PAL.e.midHex, 1.25);
      }
    },
    onDispose() {
      const cur = _activeECharge.get(sid);
      if (cur && cur.handle === handle) _activeECharge.delete(sid);
    },
  });

  if (handle && sid != null) {
    rec.handle = handle;
    _activeECharge.set(sid, rec);
    trimMap(_activeECharge);
  }
}

function spawnActionItemDetonation(k, wx, wy, wz, tid) {
  k.bloomPulse(0.54, 0.18);
  k.lightWorld(wx, wy + 0.4, wz, PAL.e.coreHex, 13.0, 0.28);
  if (tid != null) k.pulseRim(tid, PAL.e.coreHex, 1.85, 0.35);

  k.spawnEffect({
    dur: 0.56,
    buildupEnd: 0.015,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.11,
    sustainEnd: 0.24,
    hdrPeak: PAL.e.detonateHdr,
    onInit(ctx) {
      const d = ctx.data;
      // Golden-white checkbox shatter stamp sigil
      d.stamp = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: PAL.e.core,
        secondary: PAL.q.mid,
        core: PAL.q.core,
        spinDir: -2.8,
        additive: true,
      });

      // Exploding 3D checkbox prism core
      d.burstBox = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.e.core,
        fresnelPower: 1.6,
        hdrBoost: PAL.e.detonateHdr,
        additive: true,
      });

      // 12 golden-white checkbox shatter shards (#FFF5A8 3.0x)
      ctx.burstInstanced('shard', {
        origin: setOrig(wx, wy + 0.25, wz),
        spreadRadius: 0.28,
        count: k.lite ? 7 : 12,
        delay: 0.01,
        life: 0.50,
        speedMin: 2.4,
        speedMax: 6.2,
        upMin: 1.2,
        upMax: 4.0,
        drag: 2.3,
        gravity: 8.5,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.q.core,
        colorB: PAL.e.core,
        hdr: PAL.e.detonateHdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.stamp) {
        const sOp = (1.0 - smoothstep(0.14, 0.42, t)) * 0.98;
        const sS = lerp(0.55, 1.85, easeOutExpo(remap(t, 0, 0.18)));
        d.stamp
          .setVisible(sOp > 0.01)
          .setPos(wx, wy + 0.2, wz)
          .setRot(-HALF_PI, 0, t * 3.5)
          .setScale(sS, sS, 1)
          .setOpacity(sOp)
          .setTime(t * 2.5);
      }
      if (d.burstBox) {
        const bOp = (1.0 - smoothstep(0.08, 0.34, t)) * 0.92;
        const bS = lerp(0.45, 1.35, easeOutExpo(remap(t, 0, 0.22)));
        d.burstBox
          .setVisible(bOp > 0.01)
          .setPos(wx, wy + 0.2 - bS * 0.5, wz)
          .setRot(t * 4.0, t * 5.2, 0)
          .setScale(bS, bS, bS)
          .setOpacity(bOp)
          .setDissolve(beats.aftermath)
          .setHdr(PAL.e.detonateHdr)
          .setTime(t);
      }
    },
  });
}

function spawnDisarmLockBracket(k, tid, disarmSec) {
  if (tid == null) return;
  const dur = Math.max(0.8, Math.min(2.4, disarmSec));
  k.spawnEffect({
    dur,
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.14,
    sustainEnd: dur - 0.22,
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.lastX = 0;
      d.lastY = 0.85;
      d.lastZ = 0;
      // 6 bars: crossed-weapon X review-lock + 4 perimeter bracket corners orbiting hand_r
      d.lock = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 6,
        life: dur,
        hdr: 2.0,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const te = k.ent(tid);
      if (te && te.dead) {
        if (d.lock) {
          for (let i = 0; i < d.lock.count; i += 1) {
            d.lock.setInstance(i, d.lastX, d.lastY, d.lastZ, 0, 0, 0, 0, 0, 0, PAL.e.darkHex, 1.0);
          }
        }
        return;
      }
      if (te) {
        k.socketPos(tid, 'hand_r', _v0);
        d.lastX = _v0.x;
        d.lastY = _v0.y + 0.08;
        d.lastZ = _v0.z;
      }

      const env = clamp01(easeOutBack(Math.min(1, t / 0.12)) * (1.0 - beats.aftermath));
      const spin = t * 2.4;
      const hx = d.lastX;
      const hy = d.lastY;
      const hz = d.lastZ;

      if (!d.lock) return;
      // 0 & 1: Crossed-weapon X bars locking hand_r
      d.lock.setInstance(0, hx, hy, hz, 0, spin, 0.785, 0.42 * env, 0.042 * env, 0.042 * env, PAL.e.coreHex, 2.0);
      d.lock.setInstance(1, hx, hy, hz, 0, spin, -0.785, 0.42 * env, 0.042 * env, 0.042 * env, PAL.e.coreHex, 2.0);
      // 2..5: 4 orbiting dark-steel evaluation clamp brackets
      for (let i = 0; i < 4; i += 1) {
        const a = spin + i * HALF_PI;
        d.lock.setInstance(
          2 + i,
          hx + Math.cos(a) * 0.28,
          hy,
          hz + Math.sin(a) * 0.28,
          0,
          -a,
          0,
          0.04 * env,
          0.14 * env,
          0.11 * env,
          (i & 1) === 0 ? PAL.e.darkHex : PAL.e.midHex,
          (i & 1) === 0 ? 0.9 : 1.35,
        );
      }
    },
  });
}

function spawnPerformanceReviewRail(k, m, oxSim, oySim, ang, lenPx, wPx, delaySec) {
  const ox = oxSim * S;
  const oz = oySim * S;
  const dirX = Math.cos(ang);
  const dirZ = Math.sin(ang);
  const yaw = Math.atan2(dirX, dirZ);
  const perpX = -dirZ;
  const perpZ = dirX;
  const lenW = lenPx * S;
  const halfW = (wPx * S) * 0.5;
  const midX = ox + dirX * (lenW * 0.5);
  const midZ = oz + dirZ * (lenW * 0.5);

  const dSec = Math.max(0.08, delaySec);
  const holdStart = Math.max(0.02, dSec - 0.08); // 80ms silent rubric-tally freeze
  const holdEnd = dSec;
  const climaxEnd = dSec + 0.11;
  const sustainEnd = dSec + 0.40;
  const totalDur = dSec + 1.00; // 0.25 -> 0.65s sustain, 0.65 -> 1.25s cooling aftermath

  const tickCount = k.lite ? 10 : 16;

  return k.spawnEffect({
    dur: totalDur,
    buildupEnd: Math.max(0.02, holdStart * 0.5),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Beat 3-5: Multi-layered volumetric laser evaluation rail (DEPTH_FADE_GLSL floor seam)
      d.beam = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 4.8,
        contactWidth: 0.60,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Scrolling #E8E8E8 evaluation stripe ribbon riding the corridor floor
      d.stripe = ctx.mesh('ribbon', 'plane', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 6.2,
        hdrBoost: 1.75,
        additive: true,
      });

      // Beveled #242B38 dark contrast scorecard flank bars (left & right)
      d.railL = ctx.mesh('solid', 'box', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.2,
        contactWidth: 0.45,
        hdrBoost: 1.45,
        additive: false,
      });
      if (!k.lite) {
        d.railR = ctx.mesh('solid', 'box', {
          dark: PAL.e.dark,
          mid: PAL.e.mid,
          core: PAL.e.core,
          fresnelPower: 2.2,
          contactWidth: 0.45,
          hdrBoost: 1.45,
          additive: false,
        });
      }

      // Beat 2-5: Rubric grade-band tick dividers & clipboard scorecard bars (1 draw call)
      d.grid = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: tickCount,
        life: totalDur,
        hdr: PAL.e.hdr,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
      });

      // Beat 5: 14 seeded white-gold embers cooling from scorched scorecard bars
      ctx.burstInstanced('shard', {
        origin: setOrig(midX, 0.35, midZ),
        dir: setDirObj(dirX, 0.35, dirZ),
        coneSpread: 2.4,
        spreadRadius: lenW * 0.38,
        count: k.lite ? 8 : 14,
        delay: sustainEnd - 0.05,
        life: 0.62,
        speedMin: 0.8,
        speedMax: 2.8,
        upMin: 0.8,
        upMax: 2.4,
        drag: 2.4,
        gravity: 3.6,
        scaleMin: 0.09,
        scaleMax: 0.18,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.3,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const fired = t >= holdEnd;

      // Beat 3b: Razor white-gold evaluation rail climax at exact delay (250 ms)
      if (fired && !d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.50, 0.22);
        k.shake(0.09);
        k.lightWorld(midX, 1.15, midZ, PAL.e.coreHex, 12.0, 0.30);
        triggerPost(
          k,
          midX,
          0.75,
          midZ,
          0.30,
          PAL.e.mid,
          PAL.e.core,
          0.32,
          0.26,
          0.30,
          0.14,
          0.010,
          0.65,
          0.048,
          1,
          yaw,
        );
      }

      // Beat 3a: 80 ms silent rubric-tally freeze pulls grade lines sharply to center axis
      const tallyPinch = !fired ? lerp(1.0, 0.16, beats.holdDip) : 1.0;
      const erodeU = beats.aftermath;

      // Multi-layered volumetric laser beam corridor
      if (d.beam) {
        const bOp = fired ? clamp01(beats.climax * 1.25 + beats.sustain * 0.92) : 0;
        const bWidth = halfW * lerp(3.4, 2.1, easeOutExpo(remap(t, holdEnd, sustainEnd))) * (1.0 - erodeU * 0.45);
        d.beam
          .setVisible(bOp > 0.01)
          .setPos(ox, 0.58, oz)
          .setRot(0, yaw, 0)
          .setScale(bWidth, bWidth * 0.62, lenW)
          .setProgress(easeOutExpo(remap(t, holdEnd, holdEnd + 0.06)))
          .setOpacity(bOp)
          .setDissolve(erodeU)
          .setHdr(lerp(1.45, PAL.e.hdr, beats.climax))
          .setTime(t);
      }

      // Scrolling #E8E8E8 evaluation floor stripe
      if (d.stripe) {
        const sOp = fired ? clamp01((beats.climax * 1.1 + beats.sustain * 0.85) * (1.0 - erodeU)) : 0;
        const sW = halfW * 1.85 * (1.0 - erodeU * 0.5);
        d.stripe
          .setVisible(sOp > 0.01)
          .setPos(midX, 0.09, midZ)
          .setRot(-HALF_PI, yaw, 0)
          .setScale(sW, lenW, 1)
          .setOpacity(sOp)
          .setDissolve(erodeU)
          .setHdr(lerp(1.3, PAL.e.hdr, beats.climax))
          .setTime(t);
      }

      // Beveled #242B38 dark contrast rubric flank rails (erode inward from edges in Beat 5)
      const railOp = fired
        ? clamp01((beats.climax + beats.sustain * 0.92) * (1.0 - erodeU))
        : clamp01(beats.telegraph * 0.75);
      const railOffset = halfW * tallyPinch * (1.0 - erodeU * 0.35);
      const railH = fired ? lerp(0.42, 0.24, easeOutQuad(remap(t, holdEnd, sustainEnd))) : 0.08;
      const railLen = lenW * (1.0 - erodeU * 0.25);

      if (d.railL) {
        d.railL
          .setVisible(railOp > 0.01)
          .setPos(midX + perpX * railOffset, railH * 0.5 + 0.02, midZ + perpZ * railOffset)
          .setRot(0, yaw, 0)
          .setScale(0.11, railH, railLen)
          .setOpacity(railOp)
          .setDissolve(erodeU)
          .setHdr(lerp(1.0, 2.2, beats.climax))
          .setTime(t);
      }
      if (d.railR) {
        d.railR
          .setVisible(railOp > 0.01)
          .setPos(midX - perpX * railOffset, railH * 0.5 + 0.02, midZ - perpZ * railOffset)
          .setRot(0, yaw, 0)
          .setScale(0.11, railH, railLen)
          .setOpacity(railOp)
          .setDissolve(erodeU)
          .setHdr(lerp(1.0, 2.2, beats.climax))
          .setTime(t);
      }

      // Rubric grade-band tick dividers (pinch sharply to center axis during 80ms hold!)
      if (d.grid) {
        const gOp = fired ? (1.0 - smoothstep(0.15, 0.85, erodeU)) : clamp01(beats.telegraph + beats.holdDip);
        const tickW = halfW * 2.0 * tallyPinch * (1.0 - erodeU * 0.7);
        for (let i = 0; i < d.grid.count; i += 1) {
          const frac = (i + 0.5) / d.grid.count;
          const tx = ox + dirX * (lenW * frac);
          const tz = oz + dirZ * (lenW * frac);
          const isMajor = (i % 4) === 3;
          const col = (fired && beats.climax > 0.2) || isMajor ? PAL.e.coreHex : PAL.e.midHex;
          const hdr = fired ? lerp(1.2, PAL.e.hdr, beats.climax) : lerp(0.95, 1.85, beats.holdDip);
          d.grid.setInstance(
            i,
            tx,
            0.06 + (fired ? 0.05 * beats.climax : 0),
            tz,
            0,
            yaw,
            0,
            tickW * gOp,
            (isMajor ? 0.06 : 0.032) * gOp,
            (isMajor ? 0.08 : 0.042) * gOp,
            col,
            hdr,
          );
        }
      }
    },
  });
}

function castE(k, m) {
  if (!m) return false;
  const sid = m.sid;

  if (m.k === 'charge') {
    startECharge(k, m);
    return true;
  }

  if (m.k === 'chargeEnd') {
    stopRecord(_activeECharge, sid);
    return true;
  }

  if (m.k === 'hit') {
    const tid = m.id ?? m.tid ?? null;
    if (tid != null) {
      k.socketPos(tid, 'chest', _v0);
      if (hasActionItemMark(k, tid, m)) {
        consumeActionItemMark(tid);
        spawnActionItemDetonation(k, _v0.x, _v0.y, _v0.z, tid);
      }
      const disarmSec = fin(m.ms) ? m.ms * 0.001 : 1.6;
      spawnDisarmLockBracket(k, tid, disarmSec);
    }
    return true;
  }

  // Release line (`area` or direct lab invocation)
  const chargeRec = stopRecord(_activeECharge, sid);
  const chargeFrac = chargeRec ? chargeRec.frac : 0.5;
  const pMe = k.me(m);
  const oxSim = fin(m.x) ? m.x : pMe.x;
  const oySim = fin(m.y) ? m.y : pMe.y;
  const ang = k.ang(m);
  const lenPx = fin(m.len) ? m.len : lerp(364, 676, chargeFrac);
  const wPx = fin(m.w) ? m.w : (fin(m.width) ? m.width : lerp(88, 154, chargeFrac));
  const delaySec = (fin(m.delay) ? m.delay : 250) * 0.001;

  if (sid != null) {
    k.recoil(sid, 'e', 0.72);
    k.pulseRim(sid, PAL.e.coreHex, 1.45, 0.30);
  }

  const handle = spawnPerformanceReviewRail(k, m, oxSim, oySim, ang, lenPx, wPx, delaySec);
  if (sid != null && handle) {
    _pendingE.set(sid, { handle, x: oxSim, y: oySim, a: ang, len: lenPx, w: wPx });
    trimMap(_pendingE);
  }

  // For authoritative `area` events, return false so router.js preserves telegraph.js + e.land()
  if (m.k === 'area') return false;

  // Direct lab invocation without m.k === 'area': also emit authoritative telegraph
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: oxSim,
      y: oySim,
      mode: 2,
      a: lenPx * S,
      b: (wPx * S) * 0.5,
      ext: lenPx * S * 1.04,
      rot: -ang,
      color: PAL.e.midHex,
      delay: delaySec,
    });
  }
  return true;
}

function landE(k, m, x, y) {
  const sid = m && m.sid;
  const pending = sid != null ? _pendingE.get(sid) : null;
  if (pending) {
    _pendingE.delete(sid);
    // Synced rail is already firing its exact t=delay climax; add crisp terminal stamp burst at endcap
    if (fin(x, y)) {
      const endX = (pending.x + Math.cos(pending.a) * pending.len) * S;
      const endZ = (pending.y + Math.sin(pending.a) * pending.len) * S;
      k.spawnEffect({
        dur: 0.32,
        holdEnd: 0.01,
        hdrPeak: PAL.e.hdr,
        onInit(ctx) {
          ctx.data.stamp = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: PAL.e.mid,
            secondary: PAL.e.dark,
            core: PAL.e.core,
            spinDir: 1.5,
            additive: true,
          });
        },
        onUpdate(t, _dt, _beats, ctx) {
          const st = ctx.data.stamp;
          if (!st) return;
          const u = remap(t, 0, 0.32);
          const s = lerp(0.5, 1.35, easeOutExpo(u));
          st.setPos(endX, 0.08, endZ)
            .setRot(-HALF_PI, 0, pending.a)
            .setScale(s, s, 1)
            .setOpacity((1.0 - u) * 0.9)
            .setTime(t * 2.0);
        },
      });
    }
    return;
  }

  // Direct land fallback (when cast was skipped)
  if (!fin(x, y)) return;
  const pMe = k.me(m || {});
  const ang = m ? k.ang(m) : Math.atan2(y - pMe.y, x - pMe.x);
  const lenPx = (m && fin(m.len)) ? m.len : 520;
  const wPx = (m && fin(m.w)) ? m.w : 110;
  spawnPerformanceReviewRail(k, m || {}, pMe.x, pMe.y, ang, lenPx, wPx, 0.08);
}

// ===========================================================================
// 5. R — Mandatory 1-on-1 (`arena`, duel cage) | `Curved Refractive Dome/Wall`
//    Palette: #12203B / #4A7BD0 / #FFFFFF (3.1x)
//    r: 340 px (3.4 u), thick: 40 px (0.4 u), delay: 400 ms, ms: 4500 ms, 1s pulse
// ===========================================================================
function spawnArenaPulseWave(k, cx, cz, R, tid) {
  let tx = cx;
  let tz = cz;
  let ty = 0.85;
  if (tid != null) {
    const te = k.ent(tid);
    if (te && !te.dead) {
      k.socketPos(tid, 'chest', _v0);
      tx = _v0.x;
      ty = _v0.y;
      tz = _v0.z;
      k.pulseRim(tid, PAL.r.midHex, 1.35, 0.25);
    }
  }

  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.14,
    sustainEnd: 0.24,
    hdrPeak: 2.5,
    onInit(ctx) {
      const d = ctx.data;
      // Inward cobalt-white acoustic pulse sweeping from wall mullions to target
      d.wave = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.core,
        hot: PAL.r.core,
        swirlTwist: 1.4,
        spinSpeed: -2.4,
        radialSpeed: 0.85,
        innerFade: 0.62,
        outerFade: 0.99,
        hdrBoost: 2.3,
        additive: true,
      });

      d.targetPing = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 2.0,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = remap(t, 0, 0.36);
      const curR = lerp(R, 0.38, easeInQuad(u));
      const px = lerp(cx, tx, easeInQuad(u));
      const pz = lerp(cz, tz, easeInQuad(u));

      if (d.wave) {
        const wOp = u < 1 ? (1.0 - smoothstep(0.65, 1.0, u)) * 0.92 : 0;
        d.wave
          .setVisible(wOp > 0.01)
          .setPos(px, 0.14 + (1.0 - u) * 0.25, pz)
          .setScale(curR, 2.2, curR)
          .setOpacity(wOp)
          .setDissolve(smoothstep(0.6, 1.0, u))
          .setHdr(lerp(1.4, 2.6, 1.0 - u))
          .setTime(t);
      }

      if (d.targetPing) {
        const pU = remap(t, 0.16, 0.42);
        const pOp = pU > 0 && pU < 1 ? Math.sin(pU * PI) * 0.95 : 0;
        const pS = lerp(0.55, 1.35, easeOutExpo(pU));
        d.targetPing
          .setVisible(pOp > 0.01)
          .setPos(tx, ty, tz)
          .setRot(-HALF_PI, 0, t * 3.0)
          .setScale(pS, pS, 1)
          .setOpacity(pOp)
          .setTime(t * 2.5);
      }
    },
  });
}

function spawnArenaShatter(k, cx, cz, R) {
  k.shake(0.11);
  k.bloomPulse(0.46, 0.20);
  k.lightWorld(cx, 1.4, cz, PAL.r.midHex, 11.0, 0.28);
  triggerPost(k, cx, 1.0, cz, 0.28, PAL.r.mid, PAL.r.core, 0.28, 0.24, 0.25, 0.12, 0.010, 0, 0.04, 0, 0);

  k.spawnEffect({
    dur: 0.75,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.09,
    sustainEnd: 0.22,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.shock = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.core,
        hot: PAL.r.core,
        swirlTwist: 0.9,
        spinSpeed: 2.8,
        radialSpeed: -0.7,
        innerFade: 0.72,
        outerFade: 0.99,
        hdrBoost: 2.5,
        additive: true,
      });

      // 24 seeded faceted #4A7BD0 / #FFFFFF privacy-slat shards bursting outward
      ctx.burstInstanced('debris', {
        origin: setOrig(cx, 1.15, cz),
        spreadRadius: R * 0.92,
        count: k.lite ? 14 : 24,
        delay: 0,
        life: 0.72,
        speedMin: 2.8,
        speedMax: 7.4,
        upMin: 1.4,
        upMax: 4.6,
        drag: 1.9,
        gravity: 9.8,
        scaleMin: 0.16,
        scaleMax: 0.34,
        aspectX: 1.55,
        aspectY: 0.35,
        aspectZ: 0.65,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.shock) {
        const u = remap(t, 0, 0.45);
        const sR = lerp(R * 0.95, R * 1.28, easeOutExpo(u));
        const op = u < 1 ? (1.0 - smoothstep(0.25, 1.0, u)) * 0.9 : 0;
        d.shock
          .setVisible(op > 0.01)
          .setPos(cx, 0.12, cz)
          .setScale(sR, 1.5, sR)
          .setOpacity(op)
          .setDissolve(smoothstep(0.3, 1.0, u))
          .setHdr(lerp(1.4, PAL.r.hdr, beats.climax))
          .setTime(t);
      }
    },
  });
}

function spawnArenaWhiffFizzle(k, cx, cz, R) {
  // Brief 220ms desaturated slate-blue shutter fizzle with ZERO camera shake
  k.spawnEffect({
    dur: 0.22,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.07,
    sustainEnd: 0.12,
    hdrPeak: 1.15,
    onInit(ctx) {
      ctx.data.fizzle = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: '#38527A',
        inner: '#89A4CC',
        hot: '#B8CCE8',
        swirlTwist: 0.6,
        spinSpeed: 1.4,
        radialSpeed: 0.6,
        innerFade: 0.65,
        outerFade: 0.98,
        hdrBoost: 0.95,
        additive: false,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const f = ctx.data.fizzle;
      if (!f) return;
      const u = remap(t, 0, 0.22);
      const r = lerp(R * 0.72, R * 0.35, easeInQuad(u));
      f.setPos(cx, 0.06, cz)
        .setScale(r, 1.0, r)
        .setOpacity((1.0 - u) * 0.75)
        .setDissolve(u)
        .setTime(t);
    },
  });
}

function spawnMandatoryArena(k, m, overrideX, overrideY, overrideDelaySec) {
  const sid = m.sid;
  const tid = m.tid ?? m.id ?? null;
  const oid = m.oid ?? sid ?? 'em_arena';

  // Stop any previous arena for this owner/id
  stopRecord(_activeArenas, oid);

  const pAt = k.at(m);
  const cxSim = fin(overrideX) ? overrideX : (fin(m.x) ? m.x : pAt.x);
  const cySim = fin(overrideY) ? overrideY : (fin(m.y) ? m.y : pAt.y);
  const cx = cxSim * S;
  const cz = cySim * S;

  const rPx = fin(m.r) ? m.r : 340;
  const thickPx = fin(m.thick) ? m.thick : 40;
  const R = rPx * S;          // Exact 3.4 u radius
  const thickW = thickPx * S; // Exact 0.4 u wall thickness
  const wallH = 2.4;          // Frosted-glass conference room height

  const delaySec = fin(overrideDelaySec)
    ? overrideDelaySec
    : (fin(m.delay) ? m.delay : 400) * 0.001;
  const activeSec = (fin(m.ms) ? m.ms : 4500) * 0.001;
  const aftermathSec = 0.75;
  const totalDur = delaySec + activeSec + aftermathSec;

  const holdLen = Math.min(0.095, delaySec * 0.5); // 95 ms frosted-door lock clunk
  const holdStart = Math.max(0.02, delaySec - holdLen);
  const holdEnd = delaySec;
  const climaxEnd = delaySec + 0.11;
  const sustainEnd = delaySec + activeSec;

  if (sid != null) {
    k.recoil(sid, 'r', 0.85);
    k.pulseRim(sid, PAL.r.midHex, 1.5, 0.40);
  }

  // Beat 2: Authoritative telegraph ring at exact 340 px radius
  if (delaySec > 0.04 && k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: cxSim,
      y: cySim,
      mode: 0,
      a: R,
      ext: R * 1.06,
      color: PAL.r.midHex,
      delay: delaySec,
    });
  }

  // 12 mullions + 12 Venetian blind slats + 12 outer "DO NOT DISTURB" privacy bars (24 on lite)
  const bayCount = k.lite ? 8 : 12;
  const slatTotal = bayCount * 3;
  const bayChord = (TAU * R) / bayCount;

  const rec = {
    handle: null,
    oid,
    sid,
    tid,
    cx,
    cz,
    R,
    pulseCount: 0,
  };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: Math.min(0.14, holdStart),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.nextPulseT = delaySec + 1.0;
      d.nextAuraRimT = delaySec + 0.6;

      // Beat 1: Crisp #4A7BD0 meeting-invite lock tether from weapon_tip -> target chest
      d.tether = ctx.lightning({
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 5.0,
        hdrBoost: 2.2,
        additive: true,
      });

      // Beat 2-5: Conference-room floor mullion annulus (exact 3.4 u radius, 0.4 u thick)
      d.floorAnnulus = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.core,
        hot: PAL.r.core,
        swirlTwist: 0.45,
        spinSpeed: 0.65,
        radialSpeed: -0.18,
        innerFade: 0.80,
        outerFade: 0.995,
        serration: 0.04,
        hdrBoost: 1.85,
        additive: false,
      });

      // Beat 3-5: Outer frosted-glass conference-room cylinder wall (DEPTH_FADE_GLSL floor seam!)
      d.glassOuter = ctx.mesh('dome', 'cylinder', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.1,
        contactWidth: 0.72,
        hdrBoost: PAL.r.hdr,
        additive: false,
      });

      // Inner wall shell giving visible 40 px (0.4 u) glass thickness on desktop
      if (!k.lite) {
        d.glassInner = ctx.mesh('dome', 'cylinder', {
          base: PAL.r.dark,
          rim: PAL.r.mid,
          hot: PAL.r.core,
          fresnelPower: 2.8,
          contactWidth: 0.60,
          hdrBoost: 1.85,
          additive: false,
        });
      }

      // Glowing top architectural cornice trim ring at y = 2.4 u
      d.topTrim = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 2.2,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // EM executive self-buff floor aura (+30% AD / +40 Arm / +40 MR / +10% MS)
      d.selfAura = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 1.0,
        additive: true,
      });

      // Architectural mullions + horizontal Venetian blinds + outer "DO NOT DISTURB" privacy slats
      d.architecture = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: slatTotal,
        life: totalDur,
        hdr: PAL.r.hdr,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
      });

      // Beat 5: Normal-expiry framing wisps dissolving upward from opening blinds
      ctx.burstInstanced('glint', {
        origin: setOrig(cx, 1.1, cz),
        spreadRadius: R * 0.94,
        count: k.lite ? 7 : 12,
        delay: sustainEnd,
        life: aftermathSec,
        speedMin: 0.4,
        speedMax: 1.4,
        upMin: 0.9,
        upMax: 2.2,
        drag: 1.8,
        gravity: -1.1,
        floorClamp: false,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const sealed = t >= holdEnd;
      const afterU = beats.aftermath;

      // Beat 1: Meeting-invite lock tether (0 -> 140 ms, fading smoothly into louver rise)
      if (d.tether) {
        const tetherOp = t < holdEnd ? (1.0 - smoothstep(0.14, holdEnd, t)) * 0.95 : 0;
        if (tetherOp > 0.01 && sid != null) {
          k.socketPos(sid, 'weapon_tip', _v0);
          if (tid != null && k.ent(tid)) k.socketPos(tid, 'chest', _v1);
          else _v1.set(cx, 0.95, cz);
          _lOpts.cameraPos = ctx.cameraPos;
          _lOpts.seed = Math.floor(t * 24) + 17;
          _lOpts.jitter = 0.05;
          _lOpts.widthStart = 0.11;
          _lOpts.widthEnd = 0.06;
          _lOpts.archY = 0.18;
          d.tether.update(_v0, _v1, _lOpts).setOpacity(tetherOp).setTime(t);
        } else {
          d.tether.setVisible(false);
        }
      }

      // Beat 3b: Climax seal at t = 400 ms (2-frame #FFFFFF 3.1x flash + lens warp + shockwave)
      if (sealed && !d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.55, 0.25);
        k.shake(0.14);
        k.lightWorld(cx, 1.8, cz, PAL.r.midHex, 15.0, 0.35);
        triggerPost(
          k,
          cx,
          1.1,
          cz,
          0.34,
          PAL.r.mid,
          PAL.r.core,
          0.42,
          0.30,
          0.38,
          0.18,
          0.014,
          0.72,
          0.052,
          4,
          0,
          0.16,
          0.34,
        );
      }

      // Periodic 1000 ms inward acoustic pulses while arena is live (if not already triggered externally)
      if (sealed && t < sustainEnd - 0.1 && t >= d.nextPulseT) {
        d.nextPulseT += 1.0;
        spawnArenaPulseWave(k, cx, cz, R, tid);
      }

      // EM executive rim refresh during active duel
      if (sealed && sid != null && t < sustainEnd && t >= d.nextAuraRimT) {
        d.nextAuraRimT += 0.9;
        k.pulseRim(sid, PAL.r.midHex, 0.85, 0.35);
      }

      // Beat 3a (95 ms louver lock-in rise) -> Beat 4 full 2.4 u wall -> Beat 5 top-to-bottom dissolve
      const louverRise = t < holdStart
        ? 0.08 * smoothstep(0, holdStart, t)
        : !sealed
          ? lerp(0.08, 0.72, easeInQuad(remap(t, holdStart, holdEnd)))
          : lerp(0.72, 1.0, easeOutBack(remap(t, holdEnd, holdEnd + 0.09)));
      const curH = wallH * clamp01(louverRise) * (1.0 - afterU * 0.25);
      const glassOp = sealed
        ? clamp01((beats.climax * 1.15 + beats.sustain * 0.86) * (1.0 - afterU))
        : clamp01(smoothstep(holdStart, holdEnd, t) * 0.65);

      // Floor mullion annulus (exact 3.4 u radius, 0.4 u wall band)
      if (d.floorAnnulus) {
        const fOp = clamp01((beats.telegraph * 0.75 + beats.holdDip * 0.9 + beats.sustain * 0.92) * (1.0 - afterU));
        d.floorAnnulus
          .setVisible(fOp > 0.01)
          .setPos(cx, 0.045, cz)
          .setScale(R + thickW * 0.5, 1.0, R + thickW * 0.5)
          .setOpacity(fOp)
          .setDissolve(afterU)
          .setHdr(lerp(1.15, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      // Outer frosted-glass conference-room cylinder (DEPTH_FADE_GLSL floor seam)
      if (d.glassOuter) {
        d.glassOuter
          .setVisible(glassOp > 0.01 && curH > 0.05)
          .setPos(cx, curH * 0.5 + 0.02, cz)
          .setRot(0, t * 0.08, 0)
          .setScale(R * 2.0, curH, R * 2.0)
          .setOpacity(glassOp)
          .setDissolve(afterU)
          .setHdr(lerp(1.35, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      // Inner glass face (40 px / 0.4 u inset for tangible wall thickness)
      if (d.glassInner) {
        const innerR = Math.max(0.5, R - thickW);
        d.glassInner
          .setVisible(glassOp > 0.01 && curH > 0.05)
          .setPos(cx, curH * 0.5 + 0.02, cz)
          .setRot(0, -t * 0.06, 0)
          .setScale(innerR * 2.0, curH * 0.96, innerR * 2.0)
          .setOpacity(glassOp * 0.52)
          .setDissolve(afterU)
          .setHdr(lerp(1.1, 2.2, beats.climax))
          .setTime(t);
      }

      // Glowing top frosted cornice trim
      if (d.topTrim) {
        const trimOp = sealed ? clamp01((beats.climax * 1.2 + beats.sustain * 0.85) * (1.0 - afterU)) : 0;
        d.topTrim
          .setVisible(trimOp > 0.01)
          .setPos(cx, curH + 0.03, cz)
          .setRot(HALF_PI, 0, t * 0.65)
          .setScale(R, R, 0.28)
          .setOpacity(trimOp)
          .setDissolve(afterU)
          .setHdr(lerp(1.4, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      // EM self-buff executive floor lock aura
      if (d.selfAura && sid != null) {
        const se = k.ent(sid);
        if (se && !se.dead && sealed) {
          k.socketPos(sid, 'feet', _v0);
          const aOp = clamp01(beats.sustain * 0.72 * (1.0 - afterU));
          d.selfAura
            .setVisible(aOp > 0.01)
            .setPos(_v0.x, 0.06, _v0.z)
            .setRot(-HALF_PI, 0, t * 1.2)
            .setScale(1.35, 1.35, 1)
            .setOpacity(aOp)
            .setTime(t);
        } else {
          d.selfAura.setVisible(false);
        }
      }

      // Architectural mullions + Venetian privacy blinds + outer "DO NOT DISTURB" segments
      if (d.architecture) {
        const archFade = 1.0 - afterU;
        // Blinds pitch closed on Beat 3b seal, then rotate open horizontally on Beat 5 expiry
        const blindPitch = !sealed
          ? lerp(HALF_PI, 0.25, smoothstep(holdStart, holdEnd, t))
          : lerp(0.18, HALF_PI, afterU);
        const dndPulse = 0.5 + 0.5 * Math.sin(t * 5.0);

        for (let i = 0; i < bayCount; i += 1) {
          const a = (i / bayCount) * TAU;
          const cosA = Math.cos(a);
          const sinA = Math.sin(a);
          const midA = ((i + 0.5) / bayCount) * TAU;
          const cosM = Math.cos(midA);
          const sinM = Math.sin(midA);
          const faceYaw = -midA + HALF_PI;
          const idx = i * 3;

          // 0: Vertical #12203B architectural conference-room mullion post
          const postH = curH * 1.02 * archFade;
          const postScale = (beats.telegraph > 0.05 || sealed) ? archFade : 0;
          d.architecture.setInstance(
            idx + 0,
            cx + cosA * R,
            postH * 0.5 + 0.02,
            cz + sinA * R,
            0,
            -a,
            0,
            0.09 * postScale,
            Math.max(0.001, postH),
            0.12 * postScale,
            beats.climax > 0.35 ? PAL.r.coreHex : PAL.r.darkHex,
            beats.climax > 0.35 ? PAL.r.hdr : 0.95,
          );

          // 1: Horizontal #FFFFFF (3.1x) Venetian privacy-blind slat spanning each bay
          const blindVis = sealed || t >= holdStart;
          const bFade = blindVis ? archFade : 0;
          const slatY = curH * 0.56;
          d.architecture.setInstance(
            idx + 1,
            cx + cosM * (R + 0.02),
            slatY,
            cz + sinM * (R + 0.02),
            blindPitch,
            faceYaw,
            0,
            bayChord * 0.86 * bFade,
            0.14 * bFade,
            0.032 * bFade,
            PAL.r.coreHex,
            lerp(1.45, PAL.r.hdr, beats.climax * 0.75 + 0.25),
          );

          // 2: Outer glowing "DO NOT DISTURB" privacy-blind indicator bar facing outside observers
          const dndVis = sealed ? archFade : 0;
          const isDndBay = (i % 2) === 0;
          const dndCol = isDndBay
            ? (dndPulse > 0.55 ? PAL.r.coreHex : PAL.r.dndHex)
            : PAL.r.midHex;
          const dndHdr = isDndBay
            ? lerp(1.6, 2.7, dndPulse * 0.6 + beats.climax * 0.4)
            : lerp(1.15, 2.0, beats.climax);
          d.architecture.setInstance(
            idx + 2,
            cx + cosM * (R + 0.09),
            curH * 0.82,
            cz + sinM * (R + 0.09),
            blindPitch * 0.5,
            faceYaw,
            0,
            bayChord * (isDndBay ? 0.62 : 0.78) * dndVis,
            (isDndBay ? 0.16 : 0.08) * dndVis,
            0.04 * dndVis,
            dndCol,
            dndHdr,
          );
        }
      }
    },
    onDispose() {
      const cur = _activeArenas.get(oid);
      if (cur && cur.handle === handle) _activeArenas.delete(oid);
    },
  });

  if (handle) {
    rec.handle = handle;
    _activeArenas.set(oid, rec);
    trimMap(_activeArenas);
  }
  return handle;
}

function spawnArenaNormalDissolve(k, cx, cz, R) {
  // Normal expiry (why === 'end' | 'time'): blinds rotate open & glass erodes top-to-bottom into #12203B wisps
  const bayCount = k.lite ? 8 : 12;
  const bayChord = (TAU * R) / bayCount;
  const wallH = 2.4;

  k.spawnEffect({
    dur: 0.75,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.08,
    sustainEnd: 0.12,
    hdrPeak: 1.5,
    onInit(ctx) {
      const d = ctx.data;
      d.glass = ctx.mesh('dome', 'cylinder', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.2,
        contactWidth: 0.65,
        hdrBoost: 1.4,
        additive: false,
      });

      d.blinds = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: bayCount,
        life: 0.75,
        hdr: 1.5,
        colorA: PAL.r.core,
        colorB: PAL.r.dark,
      });

      ctx.burstInstanced('glint', {
        origin: setOrig(cx, 1.0, cz),
        spreadRadius: R * 0.94,
        count: k.lite ? 6 : 12,
        delay: 0.02,
        life: 0.72,
        speedMin: 0.3,
        speedMax: 1.2,
        upMin: 0.8,
        upMax: 2.1,
        drag: 2.0,
        gravity: -1.0,
        floorClamp: false,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.r.mid,
        colorB: PAL.r.dark,
        hdr: 1.6,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = remap(t, 0, 0.75);
      const fade = 1.0 - u;
      const curH = wallH * (1.0 - u * 0.45);
      if (d.glass) {
        d.glass
          .setVisible(fade > 0.01)
          .setPos(cx, curH * 0.5 + 0.02, cz)
          .setScale(R * 2.0, curH, R * 2.0)
          .setOpacity(fade * 0.75)
          .setDissolve(u)
          .setTime(t);
      }
      if (d.blinds) {
        const pitch = lerp(0.18, HALF_PI, easeOutQuad(u));
        for (let i = 0; i < d.blinds.count; i += 1) {
          const midA = ((i + 0.5) / bayCount) * TAU;
          const faceYaw = -midA + HALF_PI;
          d.blinds.setInstance(
            i,
            cx + Math.cos(midA) * (R + 0.02),
            curH * 0.56,
            cz + Math.sin(midA) * (R + 0.02),
            pitch,
            faceYaw,
            0,
            bayChord * 0.84 * fade,
            0.13 * fade,
            0.03 * fade,
            u < 0.45 ? PAL.r.midHex : PAL.r.darkHex,
            lerp(1.4, 0.75, u),
          );
        }
      }
    },
  });
}

function castR(k, m) {
  if (!m) return false;

  // Periodic 1000 ms arenaPulse event
  if (m.k === 'arenaPulse') {
    const rec = (m.oid != null && _activeArenas.get(m.oid))
      || (m.sid != null && _activeArenas.get(m.sid))
      || null;
    if (rec) {
      spawnArenaPulseWave(k, rec.cx, rec.cz, rec.R, m.tid ?? rec.tid);
    } else if (m.tid != null && k.ent(m.tid)) {
      k.socketPos(m.tid, 'chest', _v0);
      spawnArenaPulseWave(k, _v0.x, _v0.z, 3.4, m.tid);
    }
    return true;
  }

  // Arena end event (whiff / early break / normal time expiry)
  if (m.k === 'arenaEnd') {
    const key = m.oid != null ? m.oid : m.sid;
    const rec = stopRecord(_activeArenas, key);
    const cx = rec ? rec.cx : (fin(m.x) ? m.x * S : 0);
    const cz = rec ? rec.cz : (fin(m.y) ? m.y * S : 0);
    const R = rec ? rec.R : ((fin(m.r) ? m.r : 340) * S);
    const why = m.why || 'end';

    if (why === 'whiff') {
      spawnArenaWhiffFizzle(k, cx, cz, R);
    } else if (why === 'end' || why === 'time') {
      // Normal expiry: blinds rotate open & frosted glass erodes top-to-bottom
      spawnArenaNormalDissolve(k, cx, cz, R);
    } else {
      // Early break ('break', 'low_hp', 'em_dead', 'target_dead', 'teleport', 'untarget')
      spawnArenaShatter(k, cx, cz, R);
    }
    return true;
  }

  // If routed as a delayed circle telegraph, preserve router.js telegraph.js -> r.land()
  if (m.k === 'circle') {
    if (m.sid != null) {
      k.recoil(m.sid, 'r', 0.85);
      k.pulseRim(m.sid, PAL.r.midHex, 1.5, 0.40);
    }
    return false;
  }

  // Authoritative `arena` event or direct lab invocation
  spawnMandatoryArena(k, m);
  return true;
}

function landR(k, m, x, y) {
  if (!fin(x, y)) return;
  spawnMandatoryArena(k, m || {}, x, y, 0.08);
}

// ---------------------------------------------------------------------------
// Exported Champion Skill Contract (`em`)
// ---------------------------------------------------------------------------
export default {
  atk: {
    upgraded: true,
    topology: 'Angular Cone',
    fire(k, a, fromPos, toPos) {
      return fireAutoAttack(k, a, fromPos, toPos);
    },
    hit(k, a, hitPos) {
      hitAutoAttack(k, a, hitPos);
    },
  },

  q: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast(k, m) {
      return castQ(k, m);
    },
    land(k, m, x, y) {
      landQ(k, m, x, y);
    },
  },

  w: {
    upgraded: true,
    topology: 'Cresting Wave',
    cast(k, m) {
      return castW(k, m);
    },
  },

  e: {
    upgraded: true,
    topology: 'Linear Rail',
    cast(k, m) {
      return castE(k, m);
    },
    land(k, m, x, y) {
      landE(k, m, x, y);
    },
  },

  r: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast(k, m) {
      return castR(k, m);
    },
    land(k, m, x, y) {
      landR(k, m, x, y);
    },
  },
};

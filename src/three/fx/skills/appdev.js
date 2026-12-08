/**
 * Three.js AAA 3D VFX module for Swipe (`appdev` — the App Developer).
 *
 * Programmer-office mobile-app UI & flagship-phone hardware motifs:
 *  - AA (`Linear Rail`): spinning beveled smartphone-card bolt + touch-ripple tail
 *  - Q  (`Linear Rail`): Push Notification banner dart + red unread badge + ping-bell ring
 *  - W  (`Angular Cone`): Burst Update 3-phone splayed fan + 24 deg progress-bar wedge (2-3 ammo)
 *  - E  (`Curved Refractive Dome/Wall`): Swipe Left curved holographic touchscreen arc + active reload
 *       gold timing bar (40-60%), Perfect Gold Overdrive (3000 ms), Jammed Crimson Sputter (500 ms),
 *       and Passive clean refill
 *  - R  (`Flocking Swarm`): App Store Launch 7-phone rocket volley across 50 deg trailing 25-70
 *       orbiting 5-star review shards (ammo-dump scaled 1-6) + execute shatter
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import { clamp01, easeOutExpo, lerp, smoothstep } from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const DEG2RAD = Math.PI / 180;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL_AA = { dark: '#330d22', mid: '#ff4fa3', core: '#ffe6f4', hexMid: 0xff4fa3, hexCore: 0xffe6f4, peak: 2.0 };
const PAL_Q = { dark: '#380e20', mid: '#ff4b83', core: '#ffffff', hexMid: 0xff4b83, hexCore: 0xffffff, peak: 2.5 };
const PAL_W = { dark: '#360b24', mid: '#ff2965', core: '#ffd6ec', hexMid: 0xff2965, hexCore: 0xffd6ec, peak: 2.6 };
const PAL_E = { dark: '#2b142e', mid: '#ff4fa3', core: '#fff3a8', hexMid: 0xff4fa3, hexCore: 0xfff3a8, peak: 2.7 };
const PAL_JAM = { dark: '#2e0b10', mid: '#ff3b3b', accent: '#ff8c42', core: '#ffe2b8', hexMid: 0xff3b3b, hexAccent: 0xff8c42, peak: 2.4 };
const PAL_R = { dark: '#3d0820', mid: '#ff2965', core: '#ffffff', gold: '#ffd23f', hexMid: 0xff2965, hexGold: 0xffd23f, hexCore: 0xffffff, peak: 3.1 };

const AMMO_COLOR_LOADED = 0xff4fa3;
const AMMO_COLOR_LOW = 0xff9b4a;
const AMMO_COLOR_EMPTY = 0x330d22;
const AMMO_COLOR_GOLD = 0xfff3a8;
const AMMO_COLOR_JAM = 0xff3b3b;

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
const _impPos = new THREE.Vector3();

const _oPos = { x: 0, y: 0, z: 0 };
const _tPos = { x: 0, y: 0, z: 0 };
const _dVec = { x: 0, y: 0, z: 1 };

const _lOpts = { seed: 1, jitter: 0.24, widthStart: 0.08, widthEnd: 0.025, archY: 0.06 };
const _impSpec = {
  worldPos: _impPos,
  dur: 0.24,
  washA: '#ff4fa3',
  washB: '#ffffff',
  shockwave: 0,
  shockDur: 0.22,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.05,
};

// Bounded per-caster state maps (zero growth over long matches)
const _ammoMem = new Map(); // sid -> last observed ammo (0..6)
const _volleyMem = new Map(); // `${sid}:${slot}` -> { ts, minA, maxA, count, fxData }
const _reloadMem = new Map(); // sid -> { handle, overdriveTs }
const _landDedup = new Map(); // `${sid}:${slot}` -> last land timestamp (ms)

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

function trimMap(map, limit = 24) {
  if (map.size > limit) map.clear();
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function unwrapAngle(ang, ref) {
  return ref + Math.atan2(Math.sin(ang - ref), Math.cos(ang - ref));
}

function readAmmoState(k, sid, m) {
  if (m && fin(m.ammo)) {
    const a = clamp(Math.round(m.ammo), 0, 6);
    if (sid) {
      trimMap(_ammoMem);
      _ammoMem.set(sid, a);
    }
    return a;
  }
  const tags = sid && typeof k.kitTags === 'function' ? k.kitTags(sid) : null;
  if (tags && tags.ammo !== undefined) {
    const parsed = Number(tags.ammo);
    if (fin(parsed)) {
      const a = clamp(Math.round(parsed), 0, 6);
      if (sid) {
        trimMap(_ammoMem);
        _ammoMem.set(sid, a);
      }
      return a;
    }
  }
  if (sid && _ammoMem.has(sid)) return _ammoMem.get(sid);
  return 6;
}

function inferSpentAmmo(k, sid, m, minSpend, maxSpend) {
  if (m && fin(m.ammoSpent)) return clamp(Math.round(m.ammoSpent), minSpend, maxSpend);
  if (m && fin(m.spent)) return clamp(Math.round(m.spent), minSpend, maxSpend);
  const prev = sid && _ammoMem.has(sid) ? _ammoMem.get(sid) : 6;
  const cur = readAmmoState(k, sid, m);
  if (cur >= minSpend) return clamp(cur, minSpend, maxSpend);
  if (prev >= minSpend) return clamp(prev, minSpend, maxSpend);
  return maxSpend;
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

function emitImpactPost(k, wx, wy, wz, opts) {
  _impPos.set(wx, wy, wz);
  _impSpec.worldPos = _impPos;
  _impSpec.dur = opts.dur !== undefined ? opts.dur : 0.26;
  _impSpec.washA = opts.washA || '#ff4fa3';
  _impSpec.washB = opts.washB || '#ffffff';
  _impSpec.shockwave = opts.shockwave || 0;
  _impSpec.shockDur = opts.shockDur !== undefined ? opts.shockDur : 0.22;
  _impSpec.flash = opts.flash || 0;
  _impSpec.colorWash = opts.colorWash || 0;
  _impSpec.chroma = opts.chroma || 0;
  _impSpec.impactFrame = opts.impactFrame || 0;
  _impSpec.impactDur = opts.impactDur !== undefined ? opts.impactDur : 0.05;
  k.impactPost(_impSpec);
}

/**
 * Scrub-safe deterministic analytic trail updater along a linear flight path.
 * Prevents ring-buffer stretching under pause, reverse scrub, or evaluateAt(t).
 */
function updateLinearTrail(trail, t, tStart, tEnd, ox, oy, oz, ex, ey, ez, camPos, width, stateObj, key) {
  if (!trail) return;
  if (t < tStart) {
    trail.setVisible(false);
    return;
  }
  const dur = Math.max(0.01, tEnd - tStart);
  const clampedT = t > tEnd ? tEnd : t;
  const lastKey = stateObj[key];
  const needsReset = lastKey === undefined || clampedT < lastKey - 0.001 || (clampedT - lastKey) > 0.075;

  if (needsReset) {
    const tailWindow = Math.min(0.14, dur * 0.45);
    const tTail = Math.max(tStart, clampedT - tailWindow);
    const steps = 8;
    for (let i = 0; i <= steps; i += 1) {
      const f = i / steps;
      const sampleT = lerp(tTail, clampedT, f);
      const u = clamp01((sampleT - tStart) / dur);
      _v5.set(lerp(ox, ex, u), lerp(oy, ey, u), lerp(oz, ez, u));
      if (i === 0) trail.reset(_v5);
      trail.push(_v5, camPos, width);
    }
  } else if (t <= tEnd + 0.02) {
    const u = clamp01((clampedT - tStart) / dur);
    _v5.set(lerp(ox, ex, u), lerp(oy, ey, u), lerp(oz, ez, u));
    trail.push(_v5, camPos, width);
  }
  stateObj[key] = clampedT;
}

/**
 * Renders live 0-6 holographic magazine app-dock pips beside `hand_l`,
 * animating `drainCount` pips arcing into `weapon_tip` during Beat 1 anticipation.
 */
function updateAmmoDock(dockGroup, k, sid, t, drainDur, ammoBefore, drainCount, goldLock) {
  if (!dockGroup || dockGroup.count <= 0) return;
  k.socketPos(sid, 'hand_l', _v3);
  k.socketPos(sid, 'weapon_tip', _v4);

  const ammoAfter = clamp(ammoBefore - drainCount, 0, 6);
  const drainU = drainDur > 0.001 ? clamp01(t / drainDur) : 1.0;
  const lowBlink = ammoAfter === 1 ? (0.55 + 0.45 * Math.sin(t * TWO_PI * 3.0)) : 1.0;

  for (let i = 0; i < dockGroup.count && i < 6; i += 1) {
    const angle = (i / 6) * TWO_PI + t * 1.4;
    const rad = 0.24;
    const bx = _v3.x + Math.cos(angle) * rad;
    const by = _v3.y + 0.04 + Math.sin(angle * 2.0 + t * 2.4) * 0.035;
    const bz = _v3.z + Math.sin(angle) * rad;

    const isDraining = drainCount > 0 && i >= ammoAfter && i < ammoBefore;
    if (isDraining) {
      if (drainU >= 0.99) {
        dockGroup.setInstance(i, bx, by, bz, 0, 0, 0, 0, 0, 0, AMMO_COLOR_EMPTY, 0.4);
      } else {
        const pull = easeOutExpo(drainU);
        const px = lerp(bx, _v4.x, pull);
        const py = lerp(by, _v4.y, pull) + Math.sin(pull * Math.PI) * 0.16;
        const pz = lerp(bz, _v4.z, pull);
        const sc = 0.085 * (1.0 - 0.55 * pull);
        dockGroup.setInstance(i, px, py, pz, t * 8.0, angle, 0, sc, sc * 0.35, sc * 1.4, PAL_AA.hexCore, 1.85);
      }
    } else if (i < ammoAfter) {
      const col = goldLock ? AMMO_COLOR_GOLD : (ammoAfter === 1 ? AMMO_COLOR_LOW : AMMO_COLOR_LOADED);
      const hdr = goldLock ? 1.85 : (ammoAfter === 1 ? (0.65 + 0.40 * lowBlink) : 0.82);
      const sc = ammoAfter === 1 ? (0.075 + 0.018 * lowBlink) : 0.068;
      dockGroup.setInstance(i, bx, by, bz, 0.25, -angle, 0, sc, sc * 0.32, sc * 1.35, col, hdr);
    } else {
      // Empty magazine slot outline (< 0.5 luminance dark chassis blip)
      dockGroup.setInstance(i, bx, by, bz, 0.2, -angle, 0, 0.046, 0.015, 0.065, AMMO_COLOR_EMPTY, 0.45);
    }
  }
}

// ---------------------------------------------------------------------------
// Basic Attack (AA) — Smartphone-Card Bolt (`Linear Rail`)
// ---------------------------------------------------------------------------
function fireAtk(k, a, fromPos, toPos) {
  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx = toPos.x;
  const ty = toPos.y;
  const tz = toPos.z;

  const dist = Math.hypot(tx - fx, tz - fz);
  const travelDur = clamp(dist / 17.0, 0.06, 0.36); // 1700 px/s -> 17.0 scene units/s
  const holdEnd = 0.025; // 25ms thumb flick
  const flightEnd = holdEnd + travelDur;
  const dur = flightEnd + 0.18;

  k.recoil(a.f, 'atk', -0.16);
  k.pulseRim(a.f, PAL_AA.hexMid, 0.85, 0.12);

  if (!k.vfxPool) return flightEnd;

  const targetId = a.t;
  const attackerId = a.f;

  k.spawnEffect({
    dur,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.012,
    holdEnd,
    climaxEnd: holdEnd + 0.055,
    sustainEnd: flightEnd,
    hdrPeak: PAL_AA.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.fx = fx; d.fy = fy; d.fz = fz;
      d.tx = tx; d.ty = ty; d.tz = tz;
      d.yaw = Math.atan2(tx - fx, tz - fz);

      // Spinning beveled smartphone-card slab (obsidian chassis + hot-pink bezel + HDR core)
      d.phone = ctx.mesh('solid', 'box', {
        dark: PAL_AA.dark,
        mid: PAL_AA.mid,
        core: PAL_AA.core,
        fresnelPower: 1.85,
        hdrBoost: 1.95,
      });

      // Screen muzzle flash at weapon_tip during 25ms thumb flick
      d.muzzle = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL_AA.core,
        primary: PAL_AA.mid,
        secondary: PAL_AA.dark,
        spinDir: 1.6,
      });

      // Hot-pink touch-ripple tail
      d.trail = ctx.trail({
        outer: PAL_AA.dark,
        mid: PAL_AA.mid,
        hot: PAL_AA.core,
        scrollSpeed: 4.2,
        hdrBoost: 1.85,
      });

      // Miss / max-range dissolve: 3 tiny UI pixel blips at endpoint
      _oPos.x = tx; _oPos.y = ty; _oPos.z = tz;
      d.missBlips = ctx.burstInstanced('box', {
        origin: _oPos,
        count: 3,
        delay: flightEnd,
        life: 0.16,
        speedMin: 0.8,
        speedMax: 1.9,
        upMin: 0.3,
        upMax: 1.1,
        gravity: 4.5,
        scaleMin: 0.045,
        scaleMax: 0.075,
        aspectX: 1.1,
        aspectY: 0.3,
        aspectZ: 1.1,
        colorA: PAL_AA.core,
        colorB: PAL_AA.mid,
        hdr: 1.55,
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

      const uFlight = t <= holdEnd ? 0 : clamp01((t - holdEnd) / travelDur);
      const px = lerp(d.fx, d.tx, uFlight);
      const py = lerp(d.fy, d.ty, uFlight) + Math.sin(uFlight * Math.PI) * 0.08;
      const pz = lerp(d.fz, d.tz, uFlight);
      const yaw = Math.atan2(d.tx - d.fx, d.tz - d.fz);

      if (d.muzzle) {
        const mOp = t < 0.09 ? (1.0 - smoothstep(0.025, 0.09, t)) : 0;
        d.muzzle.setPos(d.fx, d.fy, d.fz);
        d.muzzle.setRot(0, yaw, t * 9.0);
        d.muzzle.setScale(0.22 + 0.34 * smoothstep(0, 0.06, t));
        d.muzzle.setOpacity(mOp * 0.95);
        d.muzzle.setTime(t);
      }

      if (d.phone) {
        const aliveFlight = t <= flightEnd + 0.04;
        const scl = aliveFlight ? (t < holdEnd ? 0.72 + 0.28 * (t / holdEnd) : 1.0) : 0;
        d.phone.setVisible(aliveFlight);
        d.phone.setPos(px, py, pz);
        d.phone.setRot(0.32 * Math.sin(t * 16.0), yaw + t * 18.0, 0.22);
        d.phone.setScale(0.15 * scl, 0.034 * scl, 0.26 * scl);
        d.phone.setOpacity(1.0 - beats.aftermath);
        d.phone.setDissolve(beats.aftermath);
        d.phone.setHdr(clamp(beats.hdrMul, 1.35, PAL_AA.peak));
        d.phone.setTime(t);
      }

      if (d.trail) {
        updateLinearTrail(
          d.trail, t, holdEnd, flightEnd,
          d.fx, d.fy, d.fz, d.tx, d.ty, d.tz,
          ctx.cameraPos, 0.16, d, 'lastT',
        );
        d.trail.setOpacity(clamp01((1.0 - beats.aftermath) * 0.92));
        d.trail.setDissolve(beats.aftermath * 0.9);
        d.trail.setHdr(1.75);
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

  k.lightWorld(hx, hy + 0.18, hz, PAL_AA.hexMid, 5, 0.10);
  if (!k.vfxPool) return;

  k.spawnEffect({
    dur: 0.32,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.012,
    climaxEnd: 0.075,
    sustainEnd: 0.15,
    hdrPeak: PAL_AA.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx; d.hy = hy; d.hz = hz;

      // Glossy pink glass tap-flash ring
      d.tapRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL_AA.dark,
        mid: PAL_AA.mid,
        hot: PAL_AA.core,
        scrollSpeed: 3.4,
        hdrBoost: 2.0,
      });

      // Crisp screen tap flash sigil
      d.flash = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL_AA.core,
        primary: PAL_AA.mid,
        secondary: PAL_AA.dark,
        spinDir: -2.0,
      });

      // 4 seeded glowing UI pixel tiles (createDebrisChunkGeometry)
      _oPos.x = hx; _oPos.y = hy; _oPos.z = hz;
      d.tiles = ctx.burstInstanced('debris', {
        origin: _oPos,
        count: 4,
        delay: 0.01,
        life: 0.28,
        speedMin: 1.5,
        speedMax: 3.6,
        upMin: 0.9,
        upMax: 2.4,
        gravity: 6.8,
        drag: 2.4,
        scaleMin: 0.09,
        scaleMax: 0.145,
        aspectX: 1.15,
        aspectY: 0.32,
        aspectZ: 1.15,
        colorA: PAL_AA.core,
        colorB: PAL_AA.mid,
        hdr: 1.85,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const expand = easeOutExpo(clamp01(t / 0.16));
      if (d.tapRing) {
        d.tapRing.setPos(d.hx, d.hy, d.hz);
        d.tapRing.setRot(Math.PI * 0.5, t * 4.5, 0);
        d.tapRing.setScale(0.18 + expand * 0.44);
        d.tapRing.setOpacity((1.0 - beats.aftermath) * 0.95);
        d.tapRing.setDissolve(beats.aftermath);
        d.tapRing.setHdr(beats.hdrMul);
        d.tapRing.setTime(t);
      }
      if (d.flash) {
        const fOp = 1.0 - smoothstep(0.03, 0.13, t);
        d.flash.setPos(d.hx, d.hy + 0.02, d.hz);
        d.flash.setRot(-Math.PI * 0.5, 0, t * 6.0);
        d.flash.setScale(0.25 + expand * 0.42);
        d.flash.setOpacity(fOp);
        d.flash.setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Q — Push Notification (`Linear Rail`, 1 Ammo)
// ---------------------------------------------------------------------------
function spawnQHit(k, m, wx, wy, wz, targetId) {
  k.bloomPulse(0.42, 0.12);
  k.lightWorld(wx, wy + 0.28, wz, PAL_Q.hexMid, 9, 0.16);
  emitImpactPost(k, wx, wy, wz, {
    dur: 0.24,
    washA: PAL_Q.mid,
    washB: PAL_Q.core,
    shockwave: 0.30,
    shockDur: 0.20,
    flash: 0.14,
    colorWash: 0.12,
  });

  if (!k.vfxPool) return;

  const hasSlowTarget = targetId != null && !!k.ent(targetId);
  const dur = hasSlowTarget ? 0.62 : 0.42;

  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.085,
    sustainEnd: 0.16,
    hdrPeak: PAL_Q.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx; d.wy = wy; d.wz = wz;

      // Glossy pink-red badge impact pop ring
      d.popRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL_Q.dark,
        mid: PAL_Q.mid,
        hot: PAL_Q.core,
        scrollSpeed: 3.6,
        hdrBoost: 2.35,
      });

      // Unread-count badge blip (cyber SDF reticle eroding cleanly)
      d.badgePop = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL_Q.core,
        primary: PAL_Q.mid,
        secondary: PAL_Q.dark,
        spinDir: 1.5,
      });

      // 600ms pink slow-ping ring around hit target feet
      if (hasSlowTarget) {
        d.slowRing = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL_Q.dark,
          mid: PAL_Q.mid,
          hot: PAL_Q.core,
          scrollSpeed: 2.2,
          hdrBoost: 1.35,
        });
      }

      // 5 seeded notification-banner shards
      _oPos.x = wx; _oPos.y = wy; _oPos.z = wz;
      d.shards = ctx.burstInstanced('shard', {
        origin: _oPos,
        count: 5,
        delay: 0.01,
        life: 0.38,
        speedMin: 2.0,
        speedMax: 4.8,
        upMin: 1.0,
        upMax: 2.8,
        gravity: 7.5,
        drag: 2.2,
        scaleMin: 0.12,
        scaleMax: 0.22,
        aspectX: 1.3,
        aspectY: 0.55,
        aspectZ: 0.45,
        colorA: PAL_Q.core,
        colorB: PAL_Q.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const popU = easeOutExpo(clamp01(t / 0.22));
      const popFade = 1.0 - smoothstep(0.14, 0.38, t);

      if (d.popRing) {
        d.popRing.setVisible(t < 0.40);
        d.popRing.setPos(d.wx, d.wy, d.wz);
        d.popRing.setRot(Math.PI * 0.5, t * 5.0, 0);
        d.popRing.setScale(0.24 + popU * 0.68);
        d.popRing.setOpacity(popFade);
        d.popRing.setDissolve(smoothstep(0.14, 0.38, t));
        d.popRing.setHdr(clamp(beats.hdrMul, 1.4, PAL_Q.peak));
        d.popRing.setTime(t);
      }

      if (d.badgePop) {
        d.badgePop.setVisible(t < 0.38);
        d.badgePop.setPos(d.wx, d.wy + 0.12 + t * 0.45, d.wz);
        d.badgePop.setRot(-Math.PI * 0.5, 0, t * 3.0);
        d.badgePop.setScale(0.32 + popU * 0.50);
        d.badgePop.setOpacity(popFade * 0.95);
        d.badgePop.setTime(t);
      }

      if (d.slowRing) {
        if (k.ent(targetId)) {
          k.socketPos(targetId, 'feet', _v0);
          d.slowRing.setPos(_v0.x, _v0.y + 0.08, _v0.z);
        } else {
          d.slowRing.setPos(d.wx, 0.12, d.wz);
        }
        const slowFade = 1.0 - smoothstep(0.45, 0.60, t);
        d.slowRing.setRot(0, t * 4.2, 0);
        d.slowRing.setScale(0.68 + 0.08 * Math.sin(t * 14.0), 1.0, 0.68 + 0.08 * Math.sin(t * 14.0));
        d.slowRing.setOpacity(slowFade * 0.85);
        d.slowRing.setDissolve(smoothstep(0.42, 0.60, t));
        d.slowRing.setTime(t);
      }
    },
  });
}

function castQ(k, m) {
  if (m.k === 'hit') {
    if (m.id != null && k.ent(m.id)) {
      k.socketPos(m.id, 'chest', _v0);
      spawnQHit(k, m, _v0.x, _v0.y, _v0.z, m.id);
    } else if (fin(m.x, m.y)) {
      spawnQHit(k, m, m.x * S, 0.85, m.y * S, null);
    }
    return false;
  }

  const ammoBefore = readAmmoState(k, m.sid, m);
  if (m.sid) _ammoMem.set(m.sid, Math.max(0, ammoBefore - 1));

  k.recoil(m.sid, 'q', -0.22);
  k.pulseRim(m.sid, PAL_Q.hexMid, 1.1, 0.16);
  if (!k.vfxPool) return false;

  k.socketPos(m.sid, 'weapon_tip', _v0);
  const ox = fin(m.x) ? m.x * S : _v0.x;
  const oy = _v0.y > 0.15 ? _v0.y : 0.88;
  const oz = fin(m.y) ? m.y * S : _v0.z;

  resolveAimDir(k, m, _v1);
  const dx = _v1.x;
  const dz = _v1.z;
  const yaw = Math.atan2(dx, dz);

  const rangeW = (m.range || 840) * S;
  const speedW = (m.speed || 1900) * S;
  const widthW = (m.width || 62) * S;
  const travelDur = clamp(rangeW / speedW, 0.14, 0.72);

  // Beat 1 (0..35ms), Beat 2 (0..40ms), Beat 3 Pre-Impact Hold (40ms quick draw -> release at 55ms)
  const holdStart = 0.015;
  const holdEnd = 0.055;
  const flightEnd = holdEnd + travelDur;
  const dur = flightEnd + 0.38;

  const ex = ox + dx * rangeW;
  const ez = oz + dz * rangeW;
  const sid = m.sid;

  k.spawnEffect({
    dur,
    buildupEnd: 0.035,
    telegraphEnd: 0.040,
    holdStart,
    holdEnd,
    climaxEnd: holdEnd + 0.065,
    sustainEnd: flightEnd,
    hdrPeak: PAL_Q.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oy = oy; d.oz = oz;
      d.ex = ex; d.ez = ez;
      d.dx = dx; d.dz = dz;
      d.yaw = yaw;

      // Notification-banner dart body (beveled horizontal banner card)
      d.banner = ctx.mesh('solid', 'box', {
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        fresnelPower: 1.9,
        hdrBoost: 2.35,
      });

      // Glowing red unread-badge dot perched on banner corner
      d.badgeDot = ctx.mesh('solid', 'icosahedron', {
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        fresnelPower: 1.5,
        hdrBoost: 2.5,
      });

      // Tilted ping-bell shock-ring slicing around dart nose
      d.pingRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL_Q.dark,
        mid: PAL_Q.mid,
        hot: PAL_Q.core,
        scrollSpeed: 4.8,
        hdrBoost: 2.25,
      });

      // Floor-seam notification rail (depth-softened volumetric beam along exact 840x62 lane)
      d.rail = ctx.mesh('beam', 'beam', {
        dark: PAL_Q.dark,
        mid: PAL_Q.mid,
        core: PAL_Q.core,
        scrollSpeed: 4.5,
        contactWidth: 0.55,
        hdrBoost: 1.85,
      });

      // Taut ribbon trail
      d.trail = ctx.trail({
        outer: PAL_Q.dark,
        mid: PAL_Q.mid,
        hot: PAL_Q.core,
        scrollSpeed: 4.6,
        hdrBoost: 2.15,
      });

      // Live hand_l ammo dock draining 1 pip into launcher
      _oPos.x = ox; _oPos.y = oy; _oPos.z = oz;
      d.dock = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        origin: _oPos,
        count: 6,
        life: dur,
        colorA: PAL_AA.mid,
        colorB: PAL_AA.core,
        hdr: 1.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uFlight = t <= holdEnd ? 0 : clamp01((t - holdEnd) / travelDur);
      const px = lerp(d.ox, d.ex, uFlight);
      const pz = lerp(d.oz, d.ez, uFlight);
      const inFlight = t <= flightEnd + 0.03;
      const pullCompress = t < holdEnd ? (1.0 - 0.22 * beats.holdDip) : 1.0;

      // Right-hand side offset for the red unread notification badge on banner corner
      const perpX = d.dz;
      const perpZ = -d.dx;

      if (d.banner) {
        d.banner.setVisible(inFlight);
        d.banner.setPos(px, d.oy, pz);
        d.banner.setRot(0, d.yaw, 0.14 * Math.sin(t * 14.0));
        d.banner.setScale(widthW * 0.62 * pullCompress, 0.11 * pullCompress, 0.56 * pullCompress);
        d.banner.setOpacity(inFlight ? (1.0 - beats.aftermath * 0.5) : 0);
        d.banner.setDissolve(beats.aftermath);
        d.banner.setHdr(clamp(beats.hdrMul, 1.5, PAL_Q.peak));
        d.banner.setTime(t);
      }

      if (d.badgeDot) {
        d.badgeDot.setVisible(inFlight);
        const pulse = 1.0 + 0.18 * Math.sin(t * 28.0);
        d.badgeDot.setPos(px + perpX * (widthW * 0.28), d.oy + 0.12, pz + perpZ * (widthW * 0.28));
        d.badgeDot.setScale(0.14 * pulse * pullCompress);
        d.badgeDot.setOpacity(inFlight ? 1.0 : 0);
        d.badgeDot.setHdr(2.45);
        d.badgeDot.setTime(t);
      }

      if (d.pingRing) {
        const ringAlive = t >= holdEnd && t <= flightEnd + 0.12;
        d.pingRing.setVisible(ringAlive);
        const noseX = px + d.dx * 0.22;
        const noseZ = pz + d.dz * 0.22;
        const ringPulse = 0.34 + 0.16 * Math.sin(uFlight * Math.PI * 4.0);
        d.pingRing.setPos(noseX, d.oy, noseZ);
        d.pingRing.setRot(0.26, d.yaw, t * 7.5);
        d.pingRing.setScale(ringPulse, ringPulse, 0.55);
        d.pingRing.setOpacity((1.0 - beats.aftermath) * 0.92);
        d.pingRing.setDissolve(beats.aftermath);
        d.pingRing.setHdr(clamp(beats.hdrMul, 1.4, PAL_Q.peak));
        d.pingRing.setTime(t);
      }

      if (d.rail) {
        const railOp = t < holdEnd
          ? (0.28 + 0.22 * beats.telegraph)
          : (0.48 * (1.0 - beats.aftermath));
        d.rail.setPos(d.ox, 0.10, d.oz);
        d.rail.setRot(0, d.yaw, 0);
        d.rail.setScale(widthW * 1.15, 0.24, rangeW);
        d.rail.setProgress(t < holdEnd ? 1.0 : clamp01(uFlight + 0.08));
        d.rail.setOpacity(railOp);
        d.rail.setDissolve(beats.aftermath);
        d.rail.setHdr(t < holdEnd ? 1.05 : 1.75);
        d.rail.setTime(t);
      }

      if (d.trail) {
        updateLinearTrail(
          d.trail, t, holdEnd, flightEnd,
          d.ox, d.oy, d.oz, d.ex, d.oy, d.ez,
          ctx.cameraPos, widthW * 0.38, d, 'lastT',
        );
        d.trail.setOpacity(clamp01((1.0 - beats.aftermath) * 0.95));
        d.trail.setDissolve(beats.aftermath);
        d.trail.setHdr(2.15);
        d.trail.setTime(t);
      }

      if (d.dock && sid) {
        updateAmmoDock(d.dock, k, sid, t, holdEnd, ammoBefore, 1, false);
      }
    },
  });

  // Preserve router.js authoritative kit.line + land()
  return false;
}

function landQ(k, m, x, y) {
  if (!fin(x, y)) return;
  spawnQHit(k, m, x * S, 0.82, y * S, null);
}

// ---------------------------------------------------------------------------
// W — Burst Update (`Angular Cone`, 3-Phone Fan, 24 deg, 2-3 Ammo)
// ---------------------------------------------------------------------------
function spawnWHit(k, m, wx, wy, wz, targetId) {
  k.lightWorld(wx, wy + 0.25, wz, PAL_W.hexMid, 9, 0.16);
  if (!k.vfxPool) return;

  const hasTarget = targetId != null && !!k.ent(targetId);
  const dur = hasTarget ? 1.02 : 0.48;

  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.085,
    sustainEnd: 0.22,
    hdrPeak: PAL_W.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx; d.wy = wy; d.wz = wz;

      // 10 scattered glowing app-icon squares
      _oPos.x = wx; _oPos.y = wy; _oPos.z = wz;
      d.icons = ctx.burstInstanced('box', {
        origin: _oPos,
        count: k.lite ? 6 : 10,
        delay: 0.01,
        life: 0.46,
        speedMin: 1.8,
        speedMax: 4.6,
        upMin: 1.2,
        upMax: 3.1,
        gravity: 7.2,
        drag: 2.0,
        scaleMin: 0.09,
        scaleMax: 0.15,
        aspectX: 1.15,
        aspectY: 0.28,
        aspectZ: 1.15,
        colorA: PAL_W.core,
        colorB: PAL_W.mid,
        hdr: 2.05,
      });

      // 1000ms update-spinner slow halo around hit target
      if (hasTarget) {
        d.spinner = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL_W.dark,
          mid: PAL_W.mid,
          hot: PAL_W.core,
          scrollSpeed: 3.0,
          hdrBoost: 1.45,
        });
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.spinner) {
        if (k.ent(targetId)) {
          k.socketPos(targetId, 'feet', _v0);
          d.spinner.setPos(_v0.x, _v0.y + 0.10, _v0.z);
        } else {
          d.spinner.setPos(d.wx, 0.14, d.wz);
        }
        const fade = 1.0 - smoothstep(0.80, 1.0, t);
        d.spinner.setRot(0, -t * 6.4, 0);
        d.spinner.setScale(0.76, 1.0, 0.76);
        d.spinner.setOpacity(fade * 0.9);
        d.spinner.setDissolve(smoothstep(0.76, 1.0, t));
        d.spinner.setTime(t);
      }
    },
  });
}

function castW(k, m) {
  if (m.k === 'hit') {
    if (m.id != null && k.ent(m.id)) {
      k.socketPos(m.id, 'chest', _v0);
      spawnWHit(k, m, _v0.x, _v0.y, _v0.z, m.id);
    } else if (fin(m.x, m.y)) {
      spawnWHit(k, m, m.x * S, 0.82, m.y * S, null);
    }
    return false;
  }

  // Deduplicate 3-ray fan burst emitted in the same server tick
  const vKey = `${m.sid || 'self'}:w`;
  const now = nowMs();
  resolveAimDir(k, m, _v1);
  const rayAng = Math.atan2(_v1.z, _v1.x); // sim angle: cos(a)=dx, sin(a)=dz

  const existing = _volleyMem.get(vKey);
  if (existing && (now - existing.ts) < 55 && existing.count < 3) {
    const uAng = unwrapAngle(rayAng, existing.refA);
    existing.minA = Math.min(existing.minA, uAng);
    existing.maxA = Math.max(existing.maxA, uAng);
    const idx = existing.count;
    existing.count += 1;
    if (existing.fxData) {
      existing.fxData.rayAngles[idx] = uAng;
      existing.fxData.centerAng = 0.5 * (existing.minA + existing.maxA);
    }
    return false;
  }

  const ammoBefore = readAmmoState(k, m.sid, m);
  const ammoSpent = inferSpentAmmo(k, m.sid, m, 2, 3);
  if (m.sid) _ammoMem.set(m.sid, Math.max(0, ammoBefore - ammoSpent));

  // Full 3-ammo cast boosts center progress-bar luminance +20% vs 2-ammo cast
  const lumMul = ammoSpent >= 3 ? 1.20 : 1.0;

  k.recoil(m.sid, 'w', -0.28);
  k.pulseRim(m.sid, PAL_W.hexMid, 1.3 * lumMul, 0.22);

  k.socketPos(m.sid, 'weapon_tip', _v0);
  const ox = fin(m.x) ? m.x * S : _v0.x;
  const oy = _v0.y > 0.15 ? _v0.y : 0.88;
  const oz = fin(m.y) ? m.y * S : _v0.z;

  const rangeW = (m.range || 760) * S;
  const speedW = (m.speed || 1800) * S;
  const spreadRad = 24 * DEG2RAD;
  const travelDur = clamp(rangeW / speedW, 0.16, 0.65);

  // Beat 1 (0..45ms), Beat 2 (0..55ms), Beat 3 Pre-Impact Hold (55ms carousel cock: 0.025..0.080)
  const holdStart = 0.025;
  const holdEnd = 0.080;
  const flightEnd = holdEnd + travelDur;
  const dur = flightEnd + 0.48;

  if (!k.vfxPool) {
    k.bloomPulse(0.46, 0.15);
    k.lightWorld(ox, oy + 0.35, oz, PAL_W.hexMid, 12 * lumMul, 0.20);
    return false;
  }

  const sid = m.sid;
  const volleyRec = { ts: now, refA: rayAng, minA: rayAng, maxA: rayAng, count: 1, fxData: null };
  trimMap(_volleyMem);
  _volleyMem.set(vKey, volleyRec);

  k.spawnEffect({
    dur,
    buildupEnd: 0.045,
    telegraphEnd: 0.055,
    holdStart,
    holdEnd,
    climaxEnd: holdEnd + 0.085,
    sustainEnd: flightEnd,
    hdrPeak: PAL_W.peak * lumMul,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oy = oy; d.oz = oz;
      d.centerAng = rayAng;
      d.climaxFired = false;
      // Default symmetric 3-phone fan (-12 deg, 0 deg, +12 deg); updated live if 3 separate proj msgs arrive
      d.rayAngles = [rayAng - spreadRad * 0.5, rayAng, rayAng + spreadRad * 0.5];
      d.trailState = {};
      volleyRec.fxData = d;

      // App-update progress-bar wedge (coneWedge has native 68.4 deg -> scale X by 24/68.4 = 0.351)
      d.wedge = ctx.mesh('vortex', 'coneWedge', {
        outer: PAL_W.dark,
        mid: PAL_W.mid,
        inner: PAL_W.core,
        hot: PAL_W.core,
        swirlTwist: 0.65,
        spinSpeed: 0.45,
        radialSpeed: -2.4,
        flowStrength: 0.16,
        noiseScaleU: 4.0,
        noiseScaleV: 2.2,
        serration: 0.14,
        hdrBoost: 1.55 * lumMul,
        additive: true,
      });

      // Shimmering progress-bar crest arc connecting the 3 phones
      d.crest = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL_W.dark,
        mid: PAL_W.mid,
        hot: PAL_W.core,
        scrollSpeed: 4.0,
        hdrBoost: 2.2 * lumMul,
      });

      // Muzzle fan burst sigil
      d.muzzle = ctx.mesh('sigil', 'plane', {
        style: 3, // waveform / progress scan
        core: PAL_W.core,
        primary: PAL_W.mid,
        secondary: PAL_W.dark,
        spinDir: 1.2,
      });

      // 3 beveled flagship smartphone projectiles (solid meshes on desktop, instanced on lite)
      d.phones = [];
      if (!k.lite) {
        for (let i = 0; i < 3; i += 1) {
          d.phones[i] = ctx.mesh('solid', 'box', {
            dark: PAL_W.dark,
            mid: PAL_W.mid,
            core: PAL_W.core,
            fresnelPower: 1.85,
            hdrBoost: 2.3 * lumMul,
          });
        }
      } else {
        _oPos.x = ox; _oPos.y = oy; _oPos.z = oz;
        d.phonesInst = ctx.swarmInstanced('box', {
          mode: 'custom',
          manual: true,
          origin: _oPos,
          count: 3,
          life: dur,
          colorA: PAL_W.mid,
          colorB: PAL_W.core,
          hdr: 2.0 * lumMul,
        });
      }

      // 3 synchronized pink contrails (1 center streak on lite)
      d.trails = [];
      const trailCount = k.lite ? 1 : 3;
      for (let i = 0; i < trailCount; i += 1) {
        d.trails[i] = ctx.trail({
          outer: PAL_W.dark,
          mid: PAL_W.mid,
          hot: PAL_W.core,
          scrollSpeed: 4.2,
          hdrBoost: 2.1 * lumMul,
        });
      }

      // Live hand_l ammo dock draining 2 or 3 pips
      _oPos.x = ox; _oPos.y = oy; _oPos.z = oz;
      d.dock = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        origin: _oPos,
        count: 6,
        life: dur,
        colorA: PAL_AA.mid,
        colorB: PAL_AA.core,
        hdr: 1.0,
      });

      // Aftermath square pixel app-icon tiles erupting along the wedge
      const midX = ox + Math.cos(rayAng) * (rangeW * 0.55);
      const midZ = oz + Math.sin(rayAng) * (rangeW * 0.55);
      _oPos.x = midX; _oPos.y = 0.45; _oPos.z = midZ;
      _dVec.x = Math.cos(rayAng); _dVec.y = 0; _dVec.z = Math.sin(rayAng);
      d.afterTiles = ctx.burstInstanced('box', {
        origin: _oPos,
        dir: _dVec,
        coneSpread: spreadRad,
        count: k.lite ? 6 : 10,
        delay: flightEnd * 0.72,
        life: 0.48,
        speedMin: 1.6,
        speedMax: 4.0,
        upMin: 0.9,
        upMax: 2.4,
        gravity: 6.0,
        drag: 2.2,
        scaleMin: 0.08,
        scaleMax: 0.14,
        aspectX: 1.15,
        aspectY: 0.25,
        aspectZ: 1.15,
        colorA: PAL_W.core,
        colorB: PAL_W.mid,
        hdr: 1.85 * lumMul,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const cAng = d.centerAng;
      const centerYaw = Math.atan2(Math.cos(cAng), Math.sin(cAng));
      const uFlight = t <= holdEnd ? 0 : clamp01((t - holdEnd) / travelDur);
      const easeFlight = uFlight; // linear authoritative hitbox sync
      const inFlight = t <= flightEnd + 0.04;

      if (t < holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.46, 0.15);
        k.lightWorld(d.ox, d.oy + 0.35, d.oz, PAL_W.hexMid, 12 * lumMul, 0.20);
        emitImpactPost(k, d.ox, d.oy, d.oz, {
          dur: 0.28,
          washA: PAL_W.mid,
          washB: PAL_W.core,
          shockwave: 0.36 * lumMul,
          shockDur: 0.22,
          flash: 0.16 * lumMul,
          colorWash: 0.14 * lumMul,
          chroma: 0.15,
        });
      }

      // Update translucent 24-degree app-update progress-bar wedge
      if (d.wedge) {
        const lenScale = t < holdEnd
          ? (rangeW * (0.28 + 0.72 * beats.telegraph))
          : (rangeW * (0.20 + 0.80 * easeOutExpo(uFlight)));
        const widthRatio = 24.0 / 68.4; // exact match to coneWedge 0.38*PI native angle
        d.wedge.setPos(d.ox, 0.10, d.oz);
        d.wedge.setRot(0, centerYaw, 0);
        d.wedge.setScale(lenScale * widthRatio, 0.85, lenScale);
        const wOp = t < holdEnd
          ? (0.28 + 0.24 * beats.telegraph)
          : (0.76 * lumMul * (1.0 - beats.aftermath));
        d.wedge.setOpacity(clamp01(wOp));
        d.wedge.setDissolve(beats.aftermath);
        d.wedge.setHdr(clamp(beats.hdrMul * lumMul, 1.3, PAL_W.peak * lumMul));
        d.wedge.setTime(t);
      }

      // Shimmering curved progress-bar crest sweeping with the 3 phones
      if (d.crest) {
        const crestR = Math.max(0.45, uFlight * rangeW);
        d.crest.setVisible(t >= holdEnd && t < dur);
        d.crest.setPos(d.ox, d.oy - 0.12, d.oz);
        // Align arcRibbon center (0.675*PI) with center direction
        d.crest.setRot(0, -cAng + Math.PI * 0.675, 0);
        d.crest.setScale(crestR * 0.42, 0.55, crestR * 0.42);
        d.crest.setOpacity((1.0 - beats.aftermath) * 0.85);
        d.crest.setDissolve(beats.aftermath);
        d.crest.setHdr(clamp(beats.hdrMul * lumMul, 1.4, PAL_W.peak * lumMul));
        d.crest.setTime(t);
      }

      if (d.muzzle) {
        const mOp = t < holdEnd + 0.16 ? (t < holdEnd ? beats.anticipation * 0.8 : (1.0 - smoothstep(holdEnd, holdEnd + 0.16, t))) : 0;
        d.muzzle.setPos(d.ox, 0.14, d.oz);
        d.muzzle.setRot(-Math.PI * 0.5, 0, -cAng);
        d.muzzle.setScale(0.65 + 0.95 * easeOutExpo(clamp01((t - holdEnd) / 0.14)));
        d.muzzle.setOpacity(mOp * 0.92);
        d.muzzle.setTime(t);
      }

      // Update 3 synchronized smartphone projectiles + contrails
      for (let i = 0; i < 3; i += 1) {
        const aRay = d.rayAngles[i];
        const rdx = Math.cos(aRay);
        const rdz = Math.sin(aRay);
        const rYaw = Math.atan2(rdx, rdz);
        const ex = d.ox + rdx * rangeW;
        const ez = d.oz + rdz * rangeW;

        let px;
        let py;
        let pz;
        if (t < holdEnd) {
          // Beat 1/3 Carousel fan cock around weapon_tip before discharge
          const fanR = 0.36 * (1.0 - 0.28 * beats.holdDip);
          px = d.ox + rdx * fanR;
          py = d.oy + (i === 1 ? 0.08 : 0.0);
          pz = d.oz + rdz * fanR;
        } else {
          px = lerp(d.ox, ex, easeFlight);
          py = d.oy;
          pz = lerp(d.oz, ez, easeFlight);
        }

        if (d.phones[i]) {
          d.phones[i].setVisible(inFlight);
          d.phones[i].setPos(px, py, pz);
          d.phones[i].setRot(0.2 * Math.sin(t * 14.0 + i), rYaw, (i - 1) * 0.25);
          d.phones[i].setScale(0.22, 0.052, 0.36);
          d.phones[i].setOpacity(1.0 - beats.aftermath);
          d.phones[i].setDissolve(beats.aftermath);
          d.phones[i].setHdr(clamp(beats.hdrMul * lumMul, 1.5, PAL_W.peak * lumMul));
          d.phones[i].setTime(t);
        } else if (d.phonesInst) {
          const sc = inFlight ? 1.0 : 0.0;
          d.phonesInst.setInstance(
            i, px, py, pz,
            0.18, rYaw, (i - 1) * 0.24,
            0.22 * sc, 0.052 * sc, 0.36 * sc,
            i === 1 ? PAL_W.hexCore : PAL_W.hexMid, 2.0 * lumMul,
          );
        }

        const tr = d.trails.length === 3 ? d.trails[i] : (i === 1 ? d.trails[0] : null);
        if (tr) {
          updateLinearTrail(
            tr, t, holdEnd, flightEnd,
            d.ox, d.oy, d.oz, ex, d.oy, ez,
            ctx.cameraPos, i === 1 ? 0.28 : 0.22, d.trailState, i,
          );
          tr.setOpacity(clamp01((1.0 - beats.aftermath) * 0.92));
          tr.setDissolve(beats.aftermath);
          tr.setHdr(2.05 * lumMul);
          tr.setTime(t);
        }
      }

      if (d.dock && sid) {
        updateAmmoDock(d.dock, k, sid, t, holdEnd, ammoBefore, ammoSpent, false);
      }
    },
  });

  // Preserve router.js authoritative kit.line + land()
  return false;
}

function landW(k, m, x, y) {
  if (!fin(x, y)) return;
  const key = `${m.sid || 'self'}:w`;
  const now = nowMs();
  const prev = _landDedup.get(key) || 0;
  if (now - prev < 50) return;
  trimMap(_landDedup);
  _landDedup.set(key, now);
  spawnWHit(k, m, x * S, 0.78, y * S, null);
}

// ---------------------------------------------------------------------------
// E — Swipe Left (`Curved Refractive Dome/Wall`, Backstep 220 px + Active Reload)
// ---------------------------------------------------------------------------
function spawnEOverdrive(k, sid, ms = 3000) {
  if (!k.vfxPool || !sid) return;
  const now = nowMs();
  const rec = _reloadMem.get(sid);
  if (rec && (now - rec.overdriveTs) < 120) return;
  if (rec) rec.overdriveTs = now;
  else {
    trimMap(_reloadMem);
    _reloadMem.set(sid, { handle: null, overdriveTs: now });
  }

  const dur = clamp(ms / 1000, 1.0, 4.0);
  k.spawnEffect({
    dur,
    buildupEnd: 0.12,
    telegraphEnd: 0.12,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.20,
    sustainEnd: dur - 0.35,
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.lastT = -1;

      // Golden speed/AS ribbons trailing feet and weapon_tip for 3000 ms
      d.footTrail = ctx.trail({
        outer: PAL_E.dark,
        mid: PAL_E.mid,
        hot: PAL_E.core,
        scrollSpeed: 3.8,
        hdrBoost: 1.9,
      });
      d.weaponTrail = !k.lite ? ctx.trail({
        outer: PAL_E.dark,
        mid: PAL_E.core,
        hot: '#ffffff',
        scrollSpeed: 4.4,
        hdrBoost: 2.15,
      }) : null;

      // Warm gold overdrive floor rim tracking feet
      d.auraRing = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL_E.dark,
        mid: PAL_E.core,
        hot: '#ffffff',
        scrollSpeed: 3.2,
        hdrBoost: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!k.ent(sid)) return;
      k.socketPos(sid, 'feet', _v0);
      k.socketPos(sid, 'weapon_tip', _v1);

      const fade = 1.0 - beats.aftermath;
      const jumped = d.lastT < 0 || t < d.lastT - 0.001 || (t - d.lastT) > 0.14;

      if (d.footTrail) {
        _v2.set(_v0.x, _v0.y + 0.10, _v0.z);
        if (jumped) d.footTrail.reset(_v2);
        d.footTrail.push(_v2, ctx.cameraPos, 0.24);
        d.footTrail.setOpacity(fade * 0.85);
        d.footTrail.setDissolve(beats.aftermath);
        d.footTrail.setTime(t);
      }

      if (d.weaponTrail) {
        if (jumped) d.weaponTrail.reset(_v1);
        d.weaponTrail.push(_v1, ctx.cameraPos, 0.16);
        d.weaponTrail.setOpacity(fade * 0.90);
        d.weaponTrail.setDissolve(beats.aftermath);
        d.weaponTrail.setTime(t);
      }

      if (d.auraRing) {
        d.auraRing.setPos(_v0.x, _v0.y + 0.08, _v0.z);
        d.auraRing.setRot(0, t * 5.2, 0);
        const pulse = 0.72 + 0.08 * Math.sin(t * 10.0);
        d.auraRing.setScale(pulse, 0.9, pulse);
        d.auraRing.setOpacity(fade * 0.78);
        d.auraRing.setDissolve(beats.aftermath);
        d.auraRing.setTime(t);
      }

      d.lastT = t;
    },
  });
}

function spawnEOutcome(k, m, outcome) {
  const sid = m.sid;
  const rec = sid ? _reloadMem.get(sid) : null;
  if (rec && rec.handle && rec.handle.isAlive()) {
    rec.handle.stop();
    rec.handle = null;
  }

  k.socketPos(sid, 'chest', _v0);
  const cx = fin(m.x) ? m.x * S : _v0.x;
  const cy = _v0.y > 0.2 ? _v0.y : 0.95;
  const cz = fin(m.y) ? m.y * S : _v0.z;

  if (outcome === 'perfect') {
    if (sid) _ammoMem.set(sid, 6);
    k.pulseRim(sid, PAL_E.hexCore, 2.0, 0.35);
    k.bloomPulse(0.50, 0.16);
    k.lightWorld(cx, cy + 0.35, cz, PAL_E.hexCore, 14, 0.24);
    k.shake(0.06);
    emitImpactPost(k, cx, cy, cz, {
      dur: 0.30,
      washA: PAL_E.core,
      washB: PAL_E.mid,
      shockwave: 0.44,
      shockDur: 0.26,
      flash: 0.20,
      colorWash: 0.18,
      chroma: 0.14,
    });

    if (k.vfxPool) {
      k.spawnEffect({
        dur: 0.72,
        buildupEnd: 0.015,
        telegraphEnd: 0.015,
        holdStart: 0.0,
        holdEnd: 0.02,
        climaxEnd: 0.11,
        sustainEnd: 0.28,
        hdrPeak: PAL_E.peak,
        onInit(ctx) {
          const d = ctx.data;
          d.cx = cx; d.cy = cy; d.cz = cz;

          // Curved touchscreen gold lock flash dome
          d.lockDome = ctx.mesh('dome', 'domeHalf', {
            base: PAL_E.dark,
            rim: PAL_E.core,
            hot: '#ffffff',
            fresnelPower: 1.9,
            contactWidth: 0.70,
            hdrBoost: PAL_E.peak,
            additive: true,
          });

          // Gold timing-bar lock glint above head socket
          d.headGlint = ctx.mesh('sigil', 'plane', {
            style: 2, // interlocking star lock glint
            core: '#ffffff',
            primary: PAL_E.core,
            secondary: PAL_E.mid,
            spinDir: 2.2,
          });

          // All 6 ammo pips snapping simultaneously into hand_l dock
          _oPos.x = cx; _oPos.y = cy; _oPos.z = cz;
          d.dockSnap = ctx.swarmInstanced('box', {
            mode: 'custom',
            manual: true,
            origin: _oPos,
            count: 6,
            life: 0.72,
            colorA: PAL_E.core,
            colorB: PAL_E.mid,
            hdr: 2.1,
          });

          // Golden-pink lock burst glints
          d.glints = ctx.burstInstanced('glint', {
            origin: _oPos,
            count: k.lite ? 8 : 14,
            delay: 0.01,
            life: 0.45,
            speedMin: 2.2,
            speedMax: 5.2,
            upMin: 1.2,
            upMax: 3.4,
            gravity: 2.4,
            drag: 2.2,
            scaleMin: 0.16,
            scaleMax: 0.30,
            colorA: '#ffffff',
            colorB: PAL_E.core,
            hdr: 2.5,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;
          if (sid && k.ent(sid)) {
            k.socketPos(sid, 'chest', _v0);
            d.cx = _v0.x; d.cy = _v0.y; d.cz = _v0.z;
          }
          const snapU = easeOutExpo(clamp01(t / 0.14));

          if (d.lockDome) {
            d.lockDome.setPos(d.cx, 0.04, d.cz);
            d.lockDome.setRot(0, t * 2.4, 0);
            const r = 0.85 + snapU * 0.75;
            d.lockDome.setScale(r, 1.55 + snapU * 0.45, r);
            d.lockDome.setOpacity((1.0 - beats.aftermath) * 0.95);
            d.lockDome.setDissolve(beats.aftermath);
            d.lockDome.setHdr(clamp(beats.hdrMul, 1.4, PAL_E.peak));
            d.lockDome.setTime(t);
          }

          if (d.headGlint) {
            if (sid && k.ent(sid)) k.socketPos(sid, 'head', _v1);
            else _v1.set(d.cx, d.cy + 0.65, d.cz);
            const gOp = 1.0 - smoothstep(0.18, 0.55, t);
            d.headGlint.setPos(_v1.x, _v1.y + 0.32, _v1.z);
            d.headGlint.setRot(-Math.PI * 0.5, 0, t * 5.0);
            d.headGlint.setScale(0.35 + snapU * 0.68);
            d.headGlint.setOpacity(gOp);
            d.headGlint.setTime(t);
          }

          if (d.dockSnap && sid) {
            updateAmmoDock(d.dockSnap, k, sid, t, 0.01, 6, 0, t < 0.35);
          }
        },
      });
    }

    // 3000ms +35% AS / +20% MS gold overdrive ribbons
    spawnEOverdrive(k, sid, 3000);
    return;
  }

  if (outcome === 'jam') {
    const jamDur = clamp((m.jamMs || 500) / 1000, 0.45, 0.85);
    k.recoil(sid, 'e', 0.24);
    k.pulseRim(sid, PAL_JAM.hexMid, 1.6, 0.30);
    k.lightWorld(cx, cy + 0.25, cz, PAL_JAM.hexMid, 9, 0.24);
    k.shake(0.04);

    if (!k.vfxPool) return;

    k.spawnEffect({
      dur: jamDur + 0.32,
      buildupEnd: 0.02,
      telegraphEnd: 0.02,
      holdStart: 0.0,
      holdEnd: 0.02,
      climaxEnd: 0.12,
      sustainEnd: jamDur,
      hdrPeak: PAL_JAM.peak,
      onInit(ctx) {
        const d = ctx.data;
        d.cx = cx; d.cy = cy; d.cz = cz;
        d.jamDur = jamDur;

        // Fractured frozen-screen crimson glass dome
        d.jamDome = ctx.mesh('dome', 'domeHalf', {
          base: PAL_JAM.dark,
          rim: PAL_JAM.mid,
          hot: PAL_JAM.accent,
          fresnelPower: 2.2,
          contactWidth: 0.60,
          hdrBoost: 1.95,
        });

        // Crimson-orange glitch fracture sputter arcs (createLightningStrip)
        d.arc1 = ctx.lightning({
          outer: PAL_JAM.dark,
          mid: PAL_JAM.mid,
          hot: PAL_JAM.core,
          scrollSpeed: 6.5,
          hdrBoost: 2.25,
        });
        d.arc2 = !k.lite ? ctx.lightning({
          outer: PAL_JAM.dark,
          mid: PAL_JAM.accent,
          hot: PAL_JAM.core,
          scrollSpeed: 5.8,
          hdrBoost: 2.0,
        }) : null;

        // Sputtering dark smoke puffs at hand_r for 500ms (depth-softened)
        d.smoke1 = ctx.mesh('smoke', 'plane', {
          shadow: '#16080a',
          lit: '#6e2c26',
          softRange: 0.75,
        });
        d.smoke2 = !k.lite ? ctx.mesh('smoke', 'plane', {
          shadow: '#1a0a0d',
          lit: '#823b2a',
          softRange: 0.75,
        }) : null;

        // Red jam error icon glint at head socket
        d.errIcon = ctx.mesh('sigil', 'plane', {
          style: 5,
          core: PAL_JAM.core,
          primary: PAL_JAM.mid,
          secondary: PAL_JAM.accent,
          spinDir: -3.2,
        });

        // 6 red error glass glitch shards popping off hand_r
        if (sid && k.ent(sid)) k.socketPos(sid, 'hand_r', _v1);
        else _v1.set(cx + 0.3, cy, cz);
        _oPos.x = _v1.x; _oPos.y = _v1.y; _oPos.z = _v1.z;
        d.errShards = ctx.burstInstanced('shard', {
          origin: _oPos,
          count: 6,
          delay: 0.01,
          life: 0.48,
          speedMin: 1.8,
          speedMax: 4.4,
          upMin: 1.0,
          upMax: 2.8,
          gravity: 8.2,
          drag: 1.9,
          scaleMin: 0.11,
          scaleMax: 0.20,
          colorA: PAL_JAM.mid,
          colorB: PAL_JAM.accent,
          hdr: 2.05,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        if (sid && k.ent(sid)) {
          k.socketPos(sid, 'chest', _v0);
          k.socketPos(sid, 'hand_r', _v1);
          k.socketPos(sid, 'head', _v2);
          d.cx = _v0.x; d.cy = _v0.y; d.cz = _v0.z;
        } else {
          _v1.set(d.cx + 0.28, d.cy, d.cz);
          _v2.set(d.cx, d.cy + 0.65, d.cz);
        }

        const flicker = Math.sin(t * 58.0) > -0.25 ? 1.0 : 0.32;
        const fade = 1.0 - beats.aftermath;

        if (d.jamDome) {
          d.jamDome.setPos(d.cx, 0.04, d.cz);
          d.jamDome.setRot(0, Math.floor(t * 16.0) * 0.42, 0);
          d.jamDome.setScale(1.06, 1.65, 1.06);
          d.jamDome.setOpacity(fade * 0.85 * flicker);
          d.jamDome.setDissolve(clamp01(0.18 + beats.aftermath * 0.82));
          d.jamDome.setTime(t);
        }

        const qSeed = (Math.floor(t * 24) * 97 + 13) | 0;
        if (d.arc1) {
          const arcOp = t < d.jamDur ? flicker * 0.95 : fade * 0.5;
          _v3.set(d.cx + Math.cos(t * 11.0) * 0.72, d.cy + 0.24, d.cz + Math.sin(t * 11.0) * 0.72);
          _lOpts.seed = qSeed;
          _lOpts.jitter = 0.22;
          _lOpts.widthStart = 0.085;
          _lOpts.widthEnd = 0.025;
          _lOpts.archY = 0.08;
          d.arc1.update(_v1, _v3, _lOpts);
          d.arc1.setOpacity(arcOp);
          d.arc1.setTime(t);
        }
        if (d.arc2) {
          const arcOp = t < d.jamDur ? flicker * 0.85 : fade * 0.4;
          _v4.set(d.cx - Math.cos(t * 13.0) * 0.65, d.cy - 0.14, d.cz + Math.sin(t * 9.0) * 0.65);
          _lOpts.seed = (qSeed + 313) | 0;
          _lOpts.jitter = 0.18;
          _lOpts.widthStart = 0.065;
          _lOpts.widthEnd = 0.02;
          _lOpts.archY = -0.05;
          d.arc2.update(_v1, _v4, _lOpts);
          d.arc2.setOpacity(arcOp);
          d.arc2.setTime(t);
        }

        // Sputtering dark smoke rising from hand_r
        const smkU = clamp01(t / (d.jamDur + 0.28));
        if (d.smoke1) {
          d.smoke1.setPos(_v1.x, _v1.y + 0.12 + smkU * 0.72, _v1.z);
          d.smoke1.mesh.lookAt(ctx.cameraPos);
          d.smoke1.setScale(0.35 + smkU * 0.62);
          d.smoke1.setOpacity((1.0 - smoothstep(0.55, 1.0, smkU)) * 0.78);
          d.smoke1.setDissolve(smoothstep(0.45, 1.0, smkU));
        }
        if (d.smoke2) {
          const s2 = clamp01((t - 0.12) / (d.jamDur + 0.20));
          d.smoke2.setVisible(t >= 0.12);
          d.smoke2.setPos(_v1.x - 0.10, _v1.y + 0.08 + s2 * 0.68, _v1.z + 0.08);
          d.smoke2.mesh.lookAt(ctx.cameraPos);
          d.smoke2.setScale(0.28 + s2 * 0.56);
          d.smoke2.setOpacity((1.0 - smoothstep(0.50, 1.0, s2)) * 0.68);
          d.smoke2.setDissolve(smoothstep(0.40, 1.0, s2));
        }

        if (d.errIcon) {
          d.errIcon.setPos(_v2.x, _v2.y + 0.34, _v2.z);
          d.errIcon.setRot(-Math.PI * 0.5, 0, Math.PI * 0.25);
          d.errIcon.setScale(0.42 + 0.08 * flicker);
          d.errIcon.setOpacity(fade * flicker);
          d.errIcon.setTime(t);
        }
      },
    });
    return;
  }

  // Outcome C — Passive Normal Completion: clean pink-white slide-to-unlock dock refill chime
  if (sid) _ammoMem.set(sid, 6);
  k.pulseRim(sid, PAL_AA.hexMid, 0.95, 0.20);
  k.lightWorld(cx, cy + 0.2, cz, PAL_AA.hexMid, 5, 0.14);
  if (!k.vfxPool) return;

  k.spawnEffect({
    dur: 0.48,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.26,
    hdrPeak: 1.75,
    onInit(ctx) {
      const d = ctx.data;
      d.cx = cx; d.cy = cy; d.cz = cz;
      d.chimeArc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL_AA.dark,
        mid: PAL_AA.mid,
        hot: PAL_AA.core,
        scrollSpeed: 3.4,
        hdrBoost: 1.65,
      });
      _oPos.x = cx; _oPos.y = cy; _oPos.z = cz;
      d.dockRefill = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        origin: _oPos,
        count: 6,
        life: 0.48,
        colorA: PAL_AA.mid,
        colorB: PAL_AA.core,
        hdr: 1.15,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (sid && k.ent(sid)) {
        k.socketPos(sid, 'chest', _v0);
        d.cx = _v0.x; d.cy = _v0.y; d.cz = _v0.z;
      }
      if (d.chimeArc) {
        const u = easeOutExpo(clamp01(t / 0.24));
        d.chimeArc.setPos(d.cx, d.cy + 0.05, d.cz);
        d.chimeArc.setRot(0, t * 4.5, 0);
        d.chimeArc.setScale(0.62 + u * 0.45, 0.85, 0.62 + u * 0.45);
        d.chimeArc.setOpacity((1.0 - beats.aftermath) * 0.88);
        d.chimeArc.setDissolve(beats.aftermath);
        d.chimeArc.setTime(t);
      }
      if (d.dockRefill && sid) {
        updateAmmoDock(d.dockRefill, k, sid, t, 0.01, 6, 0, false);
      }
    },
  });
}

function spawnEDashWake(k, m, sx, sz, ex, ez) {
  if (!k.vfxPool) return;
  const yaw = Math.atan2(ex - sx, ez - sz);

  k.spawnEffect({
    dur: 0.48,
    buildupEnd: 0.03,
    telegraphEnd: 0.04,
    holdStart: 0.01,
    holdEnd: 0.05,
    climaxEnd: 0.14,
    sustainEnd: 0.24,
    hdrPeak: 2.1,
    onInit(ctx) {
      const d = ctx.data;
      d.sx = sx; d.sz = sz; d.ex = ex; d.ez = ez; d.yaw = yaw;
      d.trailState = {};

      // Heel-skid touch ripple at feet origin & landing
      d.skidRipple = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL_E.dark,
        mid: PAL_E.mid,
        hot: PAL_E.core,
        scrollSpeed: 3.0,
        hdrBoost: 1.75,
      });

      // Touch-gesture wake ribbon across the 220 px backstep path
      d.wake = ctx.trail({
        outer: PAL_E.dark,
        mid: PAL_E.mid,
        hot: PAL_E.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.9,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.skidRipple) {
        const u = easeOutExpo(clamp01(t / 0.22));
        d.skidRipple.setPos(d.ex, 0.06, d.ez);
        d.skidRipple.setRot(0, d.yaw + t * 2.5, 0);
        d.skidRipple.setScale(0.35 + u * 0.72, 1.0, 0.35 + u * 0.72);
        d.skidRipple.setOpacity((1.0 - beats.aftermath) * 0.85);
        d.skidRipple.setDissolve(beats.aftermath);
        d.skidRipple.setTime(t);
      }
      if (d.wake) {
        updateLinearTrail(
          d.wake, t, 0.05, 0.22,
          d.sx, 0.16, d.sz, d.ex, 0.16, d.ez,
          ctx.cameraPos, 0.36, d.trailState, 'w',
        );
        d.wake.setOpacity((1.0 - beats.aftermath) * 0.88);
        d.wake.setDissolve(beats.aftermath);
        d.wake.setTime(t);
      }
    },
  });
}

function castE(k, m) {
  const sid = m.sid;

  if (m.k === 'reloadEnd') {
    const outcome = (m.perfect || m.ok) ? 'perfect' : ((m.jam || m.jammed) ? 'jam' : 'passive');
    spawnEOutcome(k, m, outcome);
    return true;
  }

  if (m.k === 'buff') {
    spawnEOverdrive(k, sid, m.ms || 3000);
    return true;
  }

  if (m.k === 'dash') {
    if (fin(m.x0, m.y0, m.x1, m.y1)) {
      spawnEDashWake(k, m, m.x0 * S, m.y0 * S, m.x1 * S, m.y1 * S);
    }
    return true;
  }

  // `m.k === 'reload'` (or generic lab invocation of E)
  const reloadMs = fin(m.ms) && m.ms > 60 ? m.ms : 1700;
  const reloadDur = reloadMs / 1000;
  const isJammedRestart = (m.from === 0 && m.to === 0) || m.jammed === true;
  const perfectStart = fin(m.from) && m.from > 0 ? clamp01(m.from / reloadMs) : (isJammedRestart ? 2.0 : 0.40);
  const perfectEnd = fin(m.to) && m.to > 0 ? clamp01(m.to / reloadMs) : (isJammedRestart ? 2.0 : 0.60);

  // Optional lab preset support (single-message preview for Perfect 50% / Jam 20% / Passive 100%)
  const labOutcome = m.outcome || m.reloadMode || (m.perfect ? 'perfect' : (m.jam ? 'jam' : null));

  // Cancel any prior active reload arc for this caster
  const prevRec = sid ? _reloadMem.get(sid) : null;
  if (prevRec && prevRec.handle && prevRec.handle.isAlive()) {
    prevRec.handle.stop();
    prevRec.handle = null;
  }

  if (!isJammedRestart) {
    k.recoil(sid, 'e', -0.30);
    k.pulseRim(sid, PAL_E.hexMid, 1.2, 0.22);
  }

  k.socketBasis(sid, 'chest', _basisPos, _basisDir);
  const curX = fin(m.x) ? m.x * S : _basisPos.x;
  const curY = _basisPos.y > 0.2 ? _basisPos.y : 0.95;
  const curZ = fin(m.y) ? m.y * S : _basisPos.z;
  const fwdX = _basisDir.x;
  const fwdZ = _basisDir.z;
  const facingYaw = Math.atan2(fwdX, fwdZ);

  // Spawn 220 px backstep wake if fresh cast
  if (!isJammedRestart) {
    const stepLen = 2.20;
    const origX = fin(m.x0) ? m.x0 * S : (curX + fwdX * stepLen);
    const origZ = fin(m.y0) ? m.y0 * S : (curZ + fwdZ * stepLen);
    spawnEDashWake(k, m, origX, origZ, curX, curZ);
  }

  if (!k.vfxPool) return true;

  const ammoNow = readAmmoState(k, sid, m);
  const totalDur = reloadDur + 0.45; // 450ms vertical bottom-to-top glass dissolve aftermath

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.04,
    telegraphEnd: 0.05,
    holdStart: 0.015,
    holdEnd: 0.065, // 50ms crisp glass swipe-back hold
    climaxEnd: 0.16,
    sustainEnd: reloadDur,
    hdrPeak: isJammedRestart ? PAL_JAM.peak : PAL_E.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.cx = curX; d.cy = curY; d.cz = curZ;
      d.yaw = facingYaw;
      d.labFired = false;

      // Curved holographic refractive glass touchscreen arc wrapping Swipe's torso
      d.glassDome = ctx.mesh('dome', 'domeHalf', {
        base: isJammedRestart ? PAL_JAM.dark : PAL_E.dark,
        rim: isJammedRestart ? PAL_JAM.mid : PAL_E.mid,
        hot: isJammedRestart ? PAL_JAM.accent : PAL_E.core,
        fresnelPower: 2.15,
        contactWidth: 0.68,
        hdrBoost: isJammedRestart ? 1.75 : 1.55,
      });

      // Curved touchscreen swipe-arc rim framing torso
      d.swipeArc = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: isJammedRestart ? PAL_JAM.dark : PAL_E.dark,
        mid: isJammedRestart ? PAL_JAM.mid : PAL_E.mid,
        hot: isJammedRestart ? PAL_JAM.accent : PAL_E.core,
        scrollSpeed: isJammedRestart ? -4.5 : -2.6,
        hdrBoost: 1.55,
      });

      // Head gold timing-bar lock glint (illuminates sharply during 40-60% window)
      d.headGlint = ctx.mesh('sigil', 'plane', {
        style: 2,
        core: '#ffffff',
        primary: PAL_E.core,
        secondary: PAL_E.mid,
        spinDir: 2.0,
      });

      // 22 instanced UI tiles in ONE 'box' bank:
      //  [0..11]  = 12 curved holographic timing-bar track tiles (indices 5-6 highlight 40-60% gold zone)
      //  [12]     = live sweeping progress cursor (0.0 -> 1.0 over 1700ms)
      //  [13..18] = 6 live hand_l magazine dock pips
      //  [19..21] = 3 touchscreen swipe-left gesture chevrons
      _oPos.x = curX; _oPos.y = curY; _oPos.z = curZ;
      d.uiTiles = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        origin: _oPos,
        count: 22,
        life: totalDur,
        colorA: PAL_E.mid,
        colorB: PAL_E.core,
        hdr: 1.3,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (sid && k.ent(sid)) {
        k.socketBasis(sid, 'chest', _basisPos, _basisDir);
        d.cx = _basisPos.x; d.cy = _basisPos.y; d.cz = _basisPos.z;
        d.yaw = Math.atan2(_basisDir.x, _basisDir.z);
        k.socketPos(sid, 'hand_l', _v1);
        k.socketPos(sid, 'head', _v2);
      } else {
        _v1.set(d.cx - 0.35, d.cy, d.cz);
        _v2.set(d.cx, d.cy + 0.65, d.cz);
      }

      const prog = clamp01(t / reloadDur);
      const inGold = !isJammedRestart && prog >= perfectStart && prog <= perfectEnd;
      const unfold = t < 0.065 ? (0.45 + 0.55 * easeOutExpo(t / 0.065) * (1.0 - 0.16 * beats.holdDip)) : 1.0;
      const fade = 1.0 - beats.aftermath;

      // Support single-message Lab preset triggers without double-firing
      if (prog < 0.15) d.labFired = false;
      if (labOutcome && !d.labFired) {
        if (labOutcome === 'perfect' && prog >= 0.50) {
          d.labFired = true;
          spawnEOutcome(k, m, 'perfect');
          return;
        }
        if (labOutcome === 'jam' && prog >= 0.22) {
          d.labFired = true;
          spawnEOutcome(k, m, 'jam');
          return;
        }
      }

      if (d.glassDome) {
        d.glassDome.setPos(d.cx, 0.04, d.cz);
        d.glassDome.setRot(0, d.yaw + Math.PI, 0);
        const r = (1.14 + (inGold ? 0.07 : 0.0)) * unfold;
        d.glassDome.setScale(r, 1.78 * unfold, r);
        d.glassDome.setOpacity(fade * (inGold ? 0.92 : 0.72));
        d.glassDome.setDissolve(beats.aftermath);
        d.glassDome.setHdr(inGold ? 2.35 : 1.35);
        d.glassDome.setTime(t);
      }

      if (d.swipeArc) {
        d.swipeArc.setPos(d.cx, d.cy - 0.08, d.cz);
        d.swipeArc.setRot(0.10, d.yaw - t * 1.1, 0);
        d.swipeArc.setScale(1.08 * unfold, 0.85, 1.08 * unfold);
        d.swipeArc.setOpacity(fade * (inGold ? 0.95 : 0.72));
        d.swipeArc.setDissolve(beats.aftermath);
        d.swipeArc.setHdr(inGold ? 2.45 : 1.45);
        d.swipeArc.setTime(t);
      }

      if (d.headGlint) {
        const showGold = inGold && t < reloadDur;
        d.headGlint.setVisible(showGold);
        if (showGold) {
          const pulse = 0.50 + 0.14 * Math.sin(t * 28.0);
          d.headGlint.setPos(_v2.x, _v2.y + 0.34, _v2.z);
          d.headGlint.setRot(-Math.PI * 0.5, 0, t * 6.0);
          d.headGlint.setScale(pulse);
          d.headGlint.setOpacity(0.95);
          d.headGlint.setTime(t);
        }
      }

      // Render curved touchscreen timing rail, sweeping cursor, dock pips, & swipe chevrons
      if (d.uiTiles) {
        const arcSpan = Math.PI * 0.92; // 165 deg curved holographic touchscreen around torso
        const arcR = 1.08 * unfold;
        const barY = d.cy + 0.12;
        const visScale = fade * unfold;

        // [0..11] Curved timing track tiles
        for (let i = 0; i < 12; i += 1) {
          const u = (i + 0.5) / 12;
          const ang = d.yaw - arcSpan * 0.5 + u * arcSpan;
          const tx = d.cx + Math.sin(ang) * arcR;
          const tz = d.cz + Math.cos(ang) * arcR;
          const tileGold = !isJammedRestart && u >= perfectStart && u <= perfectEnd;
          const tilePassed = u <= prog;

          let col = isJammedRestart ? AMMO_COLOR_JAM : PAL_E.hexMid;
          let hdr = 0.72;
          let sy = 0.085;
          if (tileGold) {
            col = AMMO_COLOR_GOLD;
            hdr = inGold ? 2.35 : 1.55;
            sy = inGold ? 0.145 : 0.115;
          } else if (tilePassed) {
            col = isJammedRestart ? PAL_JAM.hexAccent : PAL_AA.hexCore;
            hdr = 1.12;
            sy = 0.095;
          } else {
            col = isJammedRestart ? 0x3a0c12 : 0x3b1838;
            hdr = 0.55;
          }

          d.uiTiles.setInstance(
            i, tx, barY, tz,
            0, ang, 0,
            0.14 * visScale, sy * visScale, 0.032 * visScale,
            col, hdr,
          );
        }

        // [12] Live sweeping progress cursor (0.0 -> 1.0)
        const curAng = d.yaw - arcSpan * 0.5 + prog * arcSpan;
        const curScale = (t <= reloadDur ? 1.0 : 0.0) * visScale;
        d.uiTiles.setInstance(
          12,
          d.cx + Math.sin(curAng) * (arcR + 0.06),
          barY,
          d.cz + Math.cos(curAng) * (arcR + 0.06),
          0, curAng, 0,
          0.055 * curScale, 0.24 * curScale, 0.055 * curScale,
          inGold ? 0xffffff : (isJammedRestart ? PAL_JAM.hexAccent : PAL_AA.hexCore),
          inGold ? 2.65 : 1.85,
        );

        // [13..18] 6 hand_l magazine dock pips (dark outlines filling softly)
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * TWO_PI + t * 1.6;
          const px = _v1.x + Math.cos(a) * 0.24;
          const py = _v1.y + 0.04 + Math.sin(a * 2.0 + t * 2.5) * 0.03;
          const pz = _v1.z + Math.sin(a) * 0.24;
          const lit = i < ammoNow;
          d.uiTiles.setInstance(
            13 + i, px, py, pz,
            0.2, -a, 0,
            (lit ? 0.065 : 0.048) * visScale,
            0.022 * visScale,
            (lit ? 0.09 : 0.065) * visScale,
            lit ? PAL_E.hexMid : AMMO_COLOR_EMPTY,
            lit ? 0.85 : 0.45,
          );
        }

        // [19..21] 3 touchscreen swipe-left gesture ticks drifting across glass
        for (let i = 0; i < 3; i += 1) {
          const sU = (t * 1.5 + i * 0.333) % 1.0;
          const sAng = d.yaw + arcSpan * 0.45 - sU * arcSpan * 0.9;
          const sOp = Math.sin(sU * Math.PI) * visScale;
          d.uiTiles.setInstance(
            19 + i,
            d.cx + Math.sin(sAng) * (arcR + 0.09),
            barY - 0.22,
            d.cz + Math.cos(sAng) * (arcR + 0.09),
            0, sAng, 0.35,
            0.12 * sOp, 0.03 * sOp, 0.03 * sOp,
            inGold ? AMMO_COLOR_GOLD : PAL_E.hexMid,
            inGold ? 1.9 : 1.2,
          );
        }
      }
    },
  });

  if (sid) {
    trimMap(_reloadMem);
    const existing = _reloadMem.get(sid);
    if (existing) existing.handle = handle;
    else _reloadMem.set(sid, { handle, overdriveTs: 0 });
  }

  return true;
}

function landE(k, m, x, y) {
  if (m && m.k === 'reloadEnd') {
    const outcome = (m.perfect || m.ok) ? 'perfect' : ((m.jam || m.jammed) ? 'jam' : 'passive');
    spawnEOutcome(k, m, outcome);
  }
}

// ---------------------------------------------------------------------------
// R — App Store Launch (`Flocking Swarm`, 7-Phone Rocket Volley + 70-Star Review Flock)
// ---------------------------------------------------------------------------
function spawnRHit(k, m, wx, wy, wz, targetId) {
  const tgt = targetId != null ? k.ent(targetId) : null;
  const lowHp = !!(m && m.execute) || !!(tgt && fin(tgt.hp, tgt.maxHp) && tgt.maxHp > 0 && (tgt.hp / tgt.maxHp) < 0.30);

  k.lightWorld(wx, wy + 0.35, wz, lowHp ? PAL_R.hexCore : PAL_R.hexMid, lowHp ? 18 : 11, lowHp ? 0.28 : 0.18);
  if (lowHp) {
    k.bloomPulse(0.55, 0.18);
    k.shake(0.10);
    emitImpactPost(k, wx, wy, wz, {
      dur: 0.32,
      washA: '#ffffff',
      washB: PAL_R.gold,
      shockwave: 0.52,
      shockDur: 0.26,
      flash: 0.28,
      colorWash: 0.16,
      chroma: 0.22,
      impactFrame: 0.40,
      impactDur: 0.055,
    });
  }

  if (!k.vfxPool) return;

  k.spawnEffect({
    dur: lowHp ? 0.62 : 0.44,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.095,
    sustainEnd: 0.20,
    hdrPeak: lowHp ? PAL_R.peak : 2.5,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx; d.wy = wy; d.wz = wz;
      d.lowHp = lowHp;

      // 5-star review impact flash sigil
      d.starSigil = ctx.mesh('sigil', 'plane', {
        style: 2, // interlocking star
        core: PAL_R.core,
        primary: lowHp ? PAL_R.core : PAL_R.gold,
        secondary: PAL_R.mid,
        spinDir: 2.8,
      });

      // Execute star-shatter ring
      if (lowHp) {
        d.execRing = ctx.mesh('ribbon', 'muzzleRing', {
          outer: PAL_R.dark,
          mid: PAL_R.mid,
          hot: PAL_R.core,
          scrollSpeed: 5.0,
          hdrBoost: PAL_R.peak,
        });
      }

      // Golden + white 5-star review shatter shards
      _oPos.x = wx; _oPos.y = wy; _oPos.z = wz;
      d.stars = ctx.burstInstanced('shard', {
        origin: _oPos,
        count: lowHp ? (k.lite ? 10 : 18) : (k.lite ? 5 : 8),
        delay: 0.01,
        life: lowHp ? 0.58 : 0.40,
        speedMin: 2.2,
        speedMax: lowHp ? 6.4 : 4.4,
        upMin: 1.4,
        upMax: lowHp ? 4.2 : 2.8,
        gravity: 5.5,
        drag: 1.8,
        scaleMin: 0.14,
        scaleMax: lowHp ? 0.28 : 0.20,
        colorA: lowHp ? PAL_R.core : PAL_R.gold,
        colorB: lowHp ? PAL_R.gold : PAL_R.mid,
        hdr: lowHp ? 2.8 : 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const u = easeOutExpo(clamp01(t / 0.22));
      if (d.starSigil) {
        d.starSigil.setPos(d.wx, d.wy + 0.05, d.wz);
        d.starSigil.setRot(-Math.PI * 0.5, 0, t * 5.0);
        d.starSigil.setScale((d.lowHp ? 0.65 : 0.38) + u * (d.lowHp ? 1.15 : 0.55));
        d.starSigil.setOpacity(1.0 - beats.aftermath);
        d.starSigil.setTime(t);
      }
      if (d.execRing) {
        d.execRing.setPos(d.wx, d.wy, d.wz);
        d.execRing.setRot(Math.PI * 0.5, t * 7.0, 0);
        d.execRing.setScale(0.32 + u * 1.25);
        d.execRing.setOpacity(1.0 - beats.aftermath);
        d.execRing.setDissolve(beats.aftermath);
        d.execRing.setHdr(clamp(beats.hdrMul, 1.8, PAL_R.peak));
        d.execRing.setTime(t);
      }
    },
  });
}

function castR(k, m) {
  if (m.k === 'hit') {
    if (m.id != null && k.ent(m.id)) {
      k.socketPos(m.id, 'chest', _v0);
      spawnRHit(k, m, _v0.x, _v0.y, _v0.z, m.id);
    } else if (fin(m.x, m.y)) {
      spawnRHit(k, m, m.x * S, 0.85, m.y * S, null);
    }
    return false;
  }

  // Deduplicate 7-ray fan burst emitted in the same server tick
  const vKey = `${m.sid || 'self'}:r`;
  const now = nowMs();
  resolveAimDir(k, m, _v1);
  const rayAng = Math.atan2(_v1.z, _v1.x);

  const existing = _volleyMem.get(vKey);
  if (existing && (now - existing.ts) < 60 && existing.count < 7) {
    const uAng = unwrapAngle(rayAng, existing.refA);
    existing.minA = Math.min(existing.minA, uAng);
    existing.maxA = Math.max(existing.maxA, uAng);
    const idx = existing.count;
    existing.count += 1;
    if (existing.fxData) {
      existing.fxData.rayAngles[idx] = uAng;
      existing.fxData.centerAng = 0.5 * (existing.minA + existing.maxA);
    }
    return false;
  }

  // Ammo dump scaling (1..6 ammo):
  //  - Star swarm: 25 -> 70 (desktop) / 14 -> 35 (mobile/lite)
  //  - Shockwave / intensity: 0.7x -> 1.3x
  const ammoDumped = inferSpentAmmo(k, m.sid, m, 1, 6);
  const ammoFrac = (ammoDumped - 1) / 5.0;
  const starCount = k.lite
    ? Math.round(14 + 21 * ammoFrac)
    : Math.round(25 + 45 * ammoFrac);
  const shockMul = 0.70 + 0.60 * ammoFrac;
  if (m.sid) _ammoMem.set(m.sid, 0); // Magazine visibly empties to 0/6

  k.recoil(m.sid, 'r', -0.42);
  k.pulseRim(m.sid, PAL_R.hexMid, 2.0, 0.35);

  k.socketPos(m.sid, 'weapon_tip', _v0);
  const ox = fin(m.x) ? m.x * S : _v0.x;
  const oy = _v0.y > 0.15 ? _v0.y : 0.92;
  const oz = fin(m.y) ? m.y * S : _v0.z;

  const rangeW = (m.range || 1200) * S;
  const speedW = (m.speed || 1950) * S;
  const spreadRad = 50 * DEG2RAD;
  const travelDur = clamp(rangeW / speedW, 0.25, 0.85);

  // Beat 1 (0..70ms), Beat 2 (0..90ms), Beat 3 Pre-Impact Hold (90ms launch-button silence: 0.045..0.135)
  const holdStart = 0.045;
  const holdEnd = 0.135;
  const flightEnd = holdEnd + travelDur;
  const aftermathDur = 0.85;
  const dur = flightEnd + aftermathDur;

  if (!k.vfxPool) return false;

  const sid = m.sid;
  const volleyRec = { ts: now, refA: rayAng, minA: rayAng, maxA: rayAng, count: 1, fxData: null };
  trimMap(_volleyMem);
  _volleyMem.set(vKey, volleyRec);

  k.spawnEffect({
    dur,
    buildupEnd: 0.070,
    telegraphEnd: 0.090,
    holdStart,
    holdEnd,
    climaxEnd: holdEnd + 0.11,
    sustainEnd: flightEnd,
    hdrPeak: PAL_R.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oy = oy; d.oz = oz;
      d.centerAng = rayAng;
      d.climaxFired = false;
      d.trailState = {};
      d.rayAngles = new Float32Array(7);
      for (let i = 0; i < 7; i += 1) {
        d.rayAngles[i] = rayAng + (i / 6 - 0.5) * spreadRad;
      }
      volleyRec.fxData = d;

      // App Store launch countdown cone across 50 deg (coneWedge native 68.4 deg -> scale X by 50/68.4 = 0.731)
      d.cone = ctx.mesh('vortex', 'coneWedge', {
        outer: PAL_R.dark,
        mid: PAL_R.mid,
        inner: PAL_R.gold,
        hot: PAL_R.core,
        swirlTwist: 0.35,
        spinSpeed: 0.6,
        radialSpeed: -3.2,
        flowStrength: 0.15,
        noiseScaleU: 6.0,
        noiseScaleV: 2.5,
        serration: 0.12,
        hdrBoost: 1.65 * shockMul,
        additive: true,
      });

      // Launch recoil floor wave at feet
      d.recoilRing = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL_R.dark,
        mid: PAL_R.mid,
        hot: PAL_R.core,
        scrollSpeed: 4.5,
        hdrBoost: 2.2 * shockMul,
      });

      // 2-frame magenta-white star-burst launch flash sigil at weapon_tip
      d.launchStar = ctx.mesh('sigil', 'plane', {
        style: 2, // interlocking star
        core: PAL_R.core,
        primary: PAL_R.mid,
        secondary: PAL_R.gold,
        spinDir: 2.6,
      });

      // 7 oversized rocket-finned flagship phones + 7 rocket core nozzles + 6 hand_l dock pips + 1 launch button (21 in ONE 'box' bank)
      _oPos.x = ox; _oPos.y = oy; _oPos.z = oz;
      d.rocketBank = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        origin: _oPos,
        count: 21,
        life: dur,
        colorA: PAL_R.mid,
        colorB: PAL_R.core,
        hdr: 2.2,
      });

      // 7 blistering magenta contrails (desktop) / 3 key rails (mobile/lite)
      const trailIndices = k.lite ? [0, 3, 6] : [0, 1, 2, 3, 4, 5, 6];
      d.trailIndices = trailIndices;
      d.trails = new Array(trailIndices.length);
      for (let i = 0; i < trailIndices.length; i += 1) {
        d.trails[i] = ctx.trail({
          outer: PAL_R.dark,
          mid: PAL_R.mid,
          hot: PAL_R.core,
          scrollSpeed: 5.4,
          hdrBoost: 2.35 * shockMul,
        });
      }

      // Single pooled 'shard' InstancedMesh bank driving 25..70 (desktop) / 14..35 (mobile) 5-star review shards!
      // Split cleanly across 2 groups (<= 35 each) so both share the exact same single InstancedMesh draw call.
      const countA = Math.min(35, starCount);
      const countB = Math.max(0, starCount - countA);
      d.starCountA = countA;
      d.starCountB = countB;
      d.starsA = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        origin: _oPos,
        count: countA,
        life: dur,
        colorA: PAL_R.gold,
        colorB: PAL_R.core,
        hdr: 2.4,
      });
      d.starsB = countB > 0 ? ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        origin: _oPos,
        count: countB,
        life: dur,
        colorA: PAL_R.gold,
        colorB: PAL_R.mid,
        hdr: 2.3,
      }) : null;

      // Deterministic per-star parameters baked once at init (zero allocs in onUpdate)
      const totalStars = countA + countB;
      d.totalStars = totalStars;
      d.sRail = new Uint8Array(totalStars);
      d.sLag = new Float32Array(totalStars);
      d.sPhase = new Float32Array(totalStars);
      d.sOrbitR = new Float32Array(totalStars);
      d.sSpin = new Float32Array(totalStars);
      d.sScale = new Float32Array(totalStars);
      d.sFallVx = new Float32Array(totalStars);
      d.sFallVz = new Float32Array(totalStars);
      d.sFallVy = new Float32Array(totalStars);
      d.sGold = new Uint8Array(totalStars);

      for (let i = 0; i < totalStars; i += 1) {
        d.sRail[i] = i % 7;
        d.sLag[i] = ctx.rngRange(0.02, 0.34);
        d.sPhase[i] = ctx.rngRange(0, TWO_PI);
        d.sOrbitR[i] = ctx.rngRange(0.16, 0.46);
        d.sSpin[i] = ctx.rngRange(5.0, 12.0) * (i & 1 ? 1 : -1);
        d.sScale[i] = ctx.rngRange(0.11, 0.22);
        d.sFallVx[i] = ctx.rngRange(-1.4, 1.4);
        d.sFallVz[i] = ctx.rngRange(-1.4, 1.4);
        d.sFallVy[i] = ctx.rngRange(0.4, 1.8);
        d.sGold[i] = ctx.rng() < 0.68 ? 1 : 0;
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const cAng = d.centerAng;
      const centerYaw = Math.atan2(Math.cos(cAng), Math.sin(cAng));
      const uFlight = t <= holdEnd ? 0 : clamp01((t - holdEnd) / travelDur);
      const inFlight = t <= flightEnd + 0.04;

      // Fire Beat 3 Ignition Climax once at launch release (t >= holdEnd)
      if (t < holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.55, 0.24);
        k.lightWorld(d.ox, 1.15, d.oz, PAL_R.hexMid, 22 * shockMul, 0.36);
        k.shake(0.14 * shockMul);
        emitImpactPost(k, d.ox, d.oy, d.oz, {
          dur: 0.38,
          washA: PAL_R.mid,
          washB: PAL_R.gold,
          shockwave: 0.52 * shockMul,
          shockDur: 0.32,
          flash: 0.26 * shockMul,
          colorWash: 0.22 * shockMul,
          chroma: 0.24 * shockMul,
          impactFrame: 0.36,
          impactDur: 0.055,
        });
      }

      // 50-degree App Store launch countdown cone
      if (d.cone) {
        const coneLen = t < holdEnd
          ? (rangeW * (0.25 + 0.75 * beats.telegraph))
          : (rangeW * (0.22 + 0.78 * easeOutExpo(uFlight)));
        const widthRatio = 50.0 / 68.4; // exact 50 deg width match
        d.cone.setPos(d.ox, 0.09, d.oz);
        d.cone.setRot(0, centerYaw, 0);
        d.cone.setScale(coneLen * widthRatio, 0.95, coneLen);
        const cOp = t < holdEnd
          ? (0.24 + 0.28 * beats.telegraph)
          : (0.70 * (1.0 - beats.aftermath));
        d.cone.setOpacity(clamp01(cOp));
        d.cone.setDissolve(beats.aftermath);
        d.cone.setHdr(clamp(beats.hdrMul * shockMul, 1.4, PAL_R.peak));
        d.cone.setTime(t);
      }

      // Launch recoil floor wave at feet
      if (d.recoilRing) {
        const rAlive = t >= holdEnd && t < holdEnd + 0.48;
        d.recoilRing.setVisible(rAlive);
        if (rAlive) {
          const ru = clamp01((t - holdEnd) / 0.45);
          const re = easeOutExpo(ru);
          if (sid && k.ent(sid)) k.socketPos(sid, 'feet', _v0);
          else _v0.set(d.ox, 0.04, d.oz);
          d.recoilRing.setPos(_v0.x, _v0.y + 0.05, _v0.z);
          d.recoilRing.setRot(0, centerYaw + ru * 2.2, 0);
          d.recoilRing.setScale(0.55 + re * 2.1 * shockMul, 1.0, 0.55 + re * 2.1 * shockMul);
          d.recoilRing.setOpacity((1.0 - smoothstep(0.35, 1.0, ru)) * 0.92);
          d.recoilRing.setDissolve(smoothstep(0.35, 1.0, ru));
          d.recoilRing.setHdr(clamp(beats.hdrMul, 1.5, PAL_R.peak));
          d.recoilRing.setTime(t);
        }
      }

      // 2-frame magenta-white star-burst flash at weapon_tip
      if (d.launchStar) {
        const sOp = t < holdEnd
          ? (0.55 * beats.anticipation * (1.0 - 0.5 * beats.holdDip))
          : (1.0 - smoothstep(holdEnd, holdEnd + 0.22, t));
        d.launchStar.setVisible(sOp > 0.01);
        const burstScale = t < holdEnd
          ? (0.45 * (1.0 - 0.35 * beats.holdDip))
          : (0.65 + 1.45 * shockMul * easeOutExpo(clamp01((t - holdEnd) / 0.16)));
        d.launchStar.setPos(d.ox, d.oy, d.oz);
        d.launchStar.setRot(-Math.PI * 0.5, 0, -cAng + t * 4.5);
        d.launchStar.setScale(burstScale);
        d.launchStar.setOpacity(sOp);
        d.launchStar.setTime(t);
      }

      // 7 oversized rocket-finned flagship phones + cores + hand_l ammo dump + launch button
      if (d.rocketBank) {
        for (let i = 0; i < 7; i += 1) {
          const aRay = d.rayAngles[i];
          const rdx = Math.cos(aRay);
          const rdz = Math.sin(aRay);
          const rYaw = Math.atan2(rdx, rdz);
          const ex = d.ox + rdx * rangeW;
          const ez = d.oz + rdz * rangeW;

          let px;
          let py;
          let pz;
          let scl = 1.0;
          if (t < holdEnd) {
            // Beat 1/3: all 7 phones lock fins and compress inward during 90ms launch-button press silence
            const lockR = 0.52 * (1.0 - 0.42 * beats.holdDip);
            px = d.ox + rdx * lockR;
            py = d.oy + (3 - Math.abs(i - 3)) * 0.05;
            pz = d.oz + rdz * lockR;
            scl = 0.85 + 0.15 * beats.anticipation;
          } else if (inFlight) {
            px = lerp(d.ox, ex, uFlight);
            py = d.oy + Math.sin(uFlight * Math.PI) * 0.14;
            pz = lerp(d.oz, ez, uFlight);
          } else {
            px = ex; py = d.oy; pz = ez; scl = 0;
          }

          // Instances [0..6]: obsidian-magenta rocket flagship phone chassis
          d.rocketBank.setInstance(
            i, px, py, pz,
            0.08 * Math.sin(t * 16.0 + i), rYaw, (i - 3) * 0.08,
            0.27 * scl, 0.072 * scl, 0.50 * scl,
            0x3d0820, 0.85,
          );

          // Instances [7..13]: blazing HDR rocket-fin / screen core
          d.rocketBank.setInstance(
            7 + i,
            px - rdx * 0.10, py + 0.02, pz - rdz * 0.10,
            0.08 * Math.sin(t * 16.0 + i), rYaw, (i - 3) * 0.08,
            0.20 * scl, 0.085 * scl, 0.36 * scl,
            (i === 3 || beats.climax > 0.3) ? PAL_R.hexCore : PAL_R.hexMid,
            clamp(beats.hdrMul, 1.85, PAL_R.peak),
          );
        }

        // Instances [14..19]: 6 hand_l ammo pips swept into launcher rack, then Empty 0/6 outline
        if (sid && k.ent(sid)) {
          k.socketPos(sid, 'hand_l', _v2);
          k.socketPos(sid, 'weapon_tip', _v3);
        } else {
          _v2.set(d.ox - 0.35, d.oy, d.oz);
          _v3.set(d.ox, d.oy, d.oz);
        }
        const dumpU = clamp01(t / holdEnd);
        const dumpEase = easeOutExpo(dumpU);
        for (let i = 0; i < 6; i += 1) {
          const ang = (i / 6) * TWO_PI + t * 1.5;
          const bx = _v2.x + Math.cos(ang) * 0.24;
          const by = _v2.y + 0.04;
          const bz = _v2.z + Math.sin(ang) * 0.24;
          if (i < ammoDumped && t < holdEnd) {
            const px = lerp(bx, _v3.x, dumpEase);
            const py = lerp(by, _v3.y, dumpEase) + Math.sin(dumpEase * Math.PI) * 0.22;
            const pz = lerp(bz, _v3.z, dumpEase);
            const sc = 0.09 * (1.0 - 0.45 * dumpEase);
            d.rocketBank.setInstance(14 + i, px, py, pz, t * 9.0, ang, 0, sc, sc * 0.35, sc * 1.4, PAL_R.hexGold, 2.1);
          } else {
            // Visibly empty dark 0/6 dock outline prompting E (Swipe Left)
            const eFade = 1.0 - beats.aftermath;
            d.rocketBank.setInstance(14 + i, bx, by, bz, 0.2, -ang, 0, 0.046 * eFade, 0.015 * eFade, 0.065 * eFade, AMMO_COLOR_EMPTY, 0.45);
          }
        }

        // Instance [20]: glowing App Store launch button compressing during 90ms hold silence
        const btnVis = t < holdEnd + 0.06 ? (1.0 - smoothstep(holdEnd, holdEnd + 0.06, t)) : 0;
        const btnScl = btnVis * (0.24 - 0.10 * beats.holdDip);
        d.rocketBank.setInstance(
          20, d.ox, d.oy + 0.26, d.oz,
          0, centerYaw, 0,
          btnScl, btnScl * 0.28, btnScl,
          PAL_R.hexCore, 2.5,
        );
      }

      // 7 blistering magenta rocket contrails
      for (let ti = 0; ti < d.trails.length; ti += 1) {
        const tr = d.trails[ti];
        if (!tr) continue;
        const rIdx = d.trailIndices[ti];
        const aRay = d.rayAngles[rIdx];
        const ex = d.ox + Math.cos(aRay) * rangeW;
        const ez = d.oz + Math.sin(aRay) * rangeW;
        updateLinearTrail(
          tr, t, holdEnd, flightEnd,
          d.ox, d.oy, d.oz, ex, d.oy, ez,
          ctx.cameraPos, rIdx === 3 ? 0.34 : 0.25, d.trailState, ti,
        );
        tr.setOpacity(clamp01((1.0 - beats.aftermath) * 0.94));
        tr.setDissolve(beats.aftermath);
        tr.setHdr(2.3 * shockMul);
        tr.setTime(t);
      }

      // 25..70 orbiting 5-star review shards (corkscrewing in Beat 4, raining g = -2.2 in Beat 5)
      for (let i = 0; i < d.totalStars; i += 1) {
        const grp = i < d.starCountA ? d.starsA : d.starsB;
        if (!grp) continue;
        const localIdx = i < d.starCountA ? i : (i - d.starCountA);

        if (t < holdEnd) {
          grp.setInstance(localIdx, d.ox, d.oy, d.oz, 0, 0, 0, 0, 0, 0, PAL_R.hexGold, 1.0);
          continue;
        }

        const rIdx = d.sRail[i];
        const aRay = d.rayAngles[rIdx];
        const rdx = Math.cos(aRay);
        const rdz = Math.sin(aRay);
        const perpX = -rdz;
        const perpZ = rdx;

        const flightT = t - holdEnd;
        const rawProg = flightT / travelDur - d.sLag[i];

        if (rawProg <= 0) {
          grp.setInstance(localIdx, d.ox, d.oy, d.oz, 0, 0, 0, 0, 0, 0, PAL_R.hexGold, 1.0);
          continue;
        }

        const baseScl = d.sScale[i];
        const colHex = d.sGold[i] ? PAL_R.hexGold : (i % 3 === 0 ? PAL_R.hexCore : PAL_R.hexMid);

        if (t <= flightEnd) {
          // Beat 4: dense corkscrewing flocking swarm along all 7 contrails
          const prog = clamp01(rawProg);
          const distAlong = prog * rangeW;
          const corkAng = d.sPhase[i] + prog * 11.5 + flightT * 8.5;
          const rOrb = d.sOrbitR[i] * (0.35 + 0.65 * Math.sin(prog * Math.PI));

          const sx = d.ox + rdx * distAlong + perpX * Math.cos(corkAng) * rOrb;
          const sy = Math.max(0.10, d.oy + Math.sin(corkAng) * rOrb * 0.85);
          const sz = d.oz + rdz * distAlong + perpZ * Math.cos(corkAng) * rOrb;

          const env = smoothstep(0.0, 0.08, prog) * (1.0 - 0.25 * smoothstep(0.85, 1.0, prog));
          const sc = baseScl * env;
          grp.setInstance(
            localIdx, sx, sy, sz,
            flightT * d.sSpin[i], Math.atan2(rdx, rdz) + corkAng, flightT * 5.0,
            sc * 1.15, sc * 1.15, sc * 0.45,
            colHex, d.sGold[i] ? 2.25 : 2.55,
          );
        } else {
          // Beat 5: raining golden-pink 5-star review fragments tumbling down (g = -2.2)
          const rainT = t - flightEnd;
          const rainU = clamp01(rainT / aftermathDur);
          const endProg = clamp01(1.0 - d.sLag[i]);
          const distAlong = endProg * rangeW;
          const corkAng = d.sPhase[i] + endProg * 11.5 + travelDur * 8.5;
          const rOrb = d.sOrbitR[i] * 0.75;

          const sx0 = d.ox + rdx * distAlong + perpX * Math.cos(corkAng) * rOrb;
          const sy0 = Math.max(0.18, d.oy + Math.sin(corkAng) * rOrb * 0.85);
          const sz0 = d.oz + rdz * distAlong + perpZ * Math.cos(corkAng) * rOrb;

          // Analytic ballistic tumble with exact g = -2.2 from brief
          const sx = sx0 + d.sFallVx[i] * rainT;
          const sy = Math.max(0.05, sy0 + d.sFallVy[i] * rainT - 0.5 * 2.2 * rainT * rainT);
          const sz = sz0 + d.sFallVz[i] * rainT;

          const erode = 1.0 - smoothstep(0.45, 1.0, rainU);
          const sc = baseScl * erode;
          grp.setInstance(
            localIdx, sx, sy, sz,
            (travelDur + rainT) * d.sSpin[i], corkAng + rainT * 3.5, rainT * 4.2,
            sc * 1.15, sc * 1.15, sc * 0.45,
            colHex, lerp(2.1, 0.75, rainU),
          );
        }
      }
    },
  });

  // Preserve router.js authoritative kit.line + land()
  return false;
}

function landR(k, m, x, y) {
  if (!fin(x, y)) return;
  const key = `${m.sid || 'self'}:r`;
  const now = nowMs();
  const prev = _landDedup.get(key) || 0;
  if (now - prev < 55) return;
  trimMap(_landDedup);
  _landDedup.set(key, now);
  spawnRHit(k, m, x * S, 0.82, y * S, null);
}

// ---------------------------------------------------------------------------
// Export Contract
// ---------------------------------------------------------------------------
export default {
  atk: {
    upgraded: true,
    speed: 1700,
    topology: 'Linear Rail',
    fire: fireAtk,
    hit: hitAtk,
  },
  q: {
    upgraded: true,
    topology: 'Linear Rail',
    cast: castQ,
    land: landQ,
  },
  w: {
    upgraded: true,
    topology: 'Angular Cone',
    cast: castW,
    land: landW,
  },
  e: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast: castE,
    land: landE,
  },
  r: {
    upgraded: true,
    topology: 'Flocking Swarm',
    cast: castR,
    land: landR,
  },
};

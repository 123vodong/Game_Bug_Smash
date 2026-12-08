/**
 * AAA 3D VFX module for Mop (`cleaner`) — "the Night-Shift Cleaner".
 * Covers all 8 locked dual-stance entries: AA, W (Switch Gear), and both Mop & Bucket
 * stance variants of Q, E, and R using zero-allocation pooled 3D geometry, 3-value HDR
 * palettes, 5-beat choreography, depth-softened shaders, and stance-aware rig sockets.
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
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const CONE_WEDGE_TAN = Math.tan(Math.PI * 0.19); // matches VfxGeometry coneWedge half-angle (0.38 * PI / 2)

// Locked 3-value HDR palettes (only hot cores > 1.05 trigger selective bloom)
const PAL = {
  aa: { dark: '#14382A', mid: '#7EC8FF', core: '#FFFCE0', hdr: 2.0, light: 0x7ec8ff },
  qMop: { dark: '#2E2A0B', mid: '#FFE066', core: '#FFFCE6', hdr: 2.5, light: 0xffe066 },
  qBucket: { dark: '#0F2C3D', mid: '#7EC8FF', core: '#FFFFFF', hdr: 2.6, light: 0x7ec8ff },
  w: { dark: '#16362B', mid: '#FFE066', core: '#E0F9FF', hdr: 2.3, mopHex: 0x39c2ff, bucketHex: 0xffd23f },
  eMop: { dark: '#0F3338', mid: '#BFE6FF', core: '#FFF5A8', hdr: 2.5, light: 0xfff5a8 },
  eBucket: { dark: '#132B3D', mid: '#7EC8FF', core: '#FFF0FC', hdr: 2.7, light: 0xfff0fc },
  rMop: { dark: '#12363B', mid: '#39C2FF', core: '#FFFFFF', hdr: 2.9, light: 0x39c2ff },
  rBucket: { dark: '#082236', mid: '#00E5FF', core: '#FFFFFF', hdr: 3.0, light: 0x00e5ff },
};

// Module-level zero-allocation scratch objects (never allocate inside onUpdate)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _vImp = new THREE.Vector3();
const IMP_R_MOP = Object.freeze({
  dur: 0.34,
  shockwave: 0.78,
  shockDur: 0.32,
  chroma: 0.012,
  washA: PAL.rMop.mid,
  washB: PAL.rMop.core,
  colorWash: 0.20,
  flash: 0.32,
});
const IMP_R_BUCKET = Object.freeze({
  dur: 0.45,
  shockwave: 0.88,
  shockDur: 0.40,
  heatHaze: 0.55,
  chroma: 0.015,
  washA: PAL.rBucket.mid,
  washB: PAL.rBucket.core,
  colorWash: 0.22,
  flash: 0.38,
});
const _impOpts = {
  worldPos: _vImp,
  dur: 0.25,
  washA: '#7ec8ff',
  washB: '#ffffff',
  shockwave: 0,
  shockDur: 0.25,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.08,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

// Active zone handles indexed by sim tid for clean early trapEnd termination
const activeZones = new Map();

function fin(v) {
  return Number.isFinite(v);
}

function triggerImpactPost(k, wx, wy, wz, cfg) {
  _vImp.set(wx, wy, wz);
  _impOpts.worldPos = _vImp;
  _impOpts.dur = cfg.dur !== undefined ? cfg.dur : 0.28;
  _impOpts.washA = cfg.washA || '#7ec8ff';
  _impOpts.washB = cfg.washB || '#ffffff';
  _impOpts.shockwave = cfg.shockwave || 0;
  _impOpts.shockDur = cfg.shockDur !== undefined ? cfg.shockDur : _impOpts.dur;
  _impOpts.flash = cfg.flash || 0;
  _impOpts.colorWash = cfg.colorWash || 0;
  _impOpts.chroma = cfg.chroma || 0;
  _impOpts.impactFrame = cfg.impactFrame || 0;
  _impOpts.impactDur = cfg.impactDur !== undefined ? cfg.impactDur : 0.07;
  _impOpts.impactMode = cfg.impactMode !== undefined ? cfg.impactMode : 0;
  _impOpts.impactAngle = cfg.impactAngle !== undefined ? cfg.impactAngle : 0;
  _impOpts.heatHaze = cfg.heatHaze || 0;
  _impOpts.bubbleDistort = cfg.bubbleDistort || 0;
  _impOpts.bubbleRadius = cfg.bubbleRadius || 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
  k.impactPost(_impOpts);
}

function isBucketStanceTag(k, sid) {
  if (sid == null || !k || typeof k.kitTags !== 'function') return false;
  return k.kitTags(sid).stance === 'bucket';
}

function isBucketQ(k, m) {
  if (m.k === 'circle' || m.fx === 'bucketToss' || m.stance === 'bucket') return true;
  if (m.k === 'area' || m.shape === 'cone' || m.k === 'knock' || m.fx === 'broomCone' || m.stance === 'mop') return false;
  return isBucketStanceTag(k, m.sid);
}

function isToBucketW(k, m) {
  if (m.stance === 'bucket') return true;
  if (m.stance === 'mop') return false;
  if (m.color === PAL.w.bucketHex) return true;
  if (m.color === PAL.w.mopHex) return false;
  return isBucketStanceTag(k, m.sid);
}

function isBucketE(k, m) {
  if (m.k === 'circle' || m.fx === 'bubble' || m.stance === 'bucket') return true;
  if (m.k === 'dash' || m.k === 'zone' || m.k === 'trapEnd' || m.stance === 'mop') return false;
  return isBucketStanceTag(k, m.sid);
}

function isBucketR(k, m) {
  if (m.fx === 'flood' || m.stance === 'bucket') return true;
  if (m.fx === 'mopSpin' || m.stance === 'mop') return false;
  if (m.color === PAL.rBucket.light) return true;
  if (fin(m.r) && m.r >= 400) return true;
  if (fin(m.ms) && m.ms >= 4000) return true;
  return isBucketStanceTag(k, m.sid);
}

function registerZone(tid, handle) {
  if (tid === undefined || tid === null || !handle) return;
  const prev = activeZones.get(tid);
  if (prev && prev !== handle && prev.isAlive()) prev.stop();
  activeZones.set(tid, handle);
}

function endZoneByTid(tid) {
  if (tid === undefined || tid === null) return;
  const h = activeZones.get(tid);
  if (h) {
    activeZones.delete(tid);
    if (h.isAlive()) h.stop();
  }
}

/**
 * Samples a deterministic 7-segment parabolic foam wake onto a ribbon trail when scrubbing (dt === 0)
 * or pushes live head position during forward playback.
 */
function syncParabolicTrail(trail, fx, fy, fz, tx, ty, tz, arcH, uHead, camPos, width, dt) {
  if (!trail) return;
  const segs = 7;
  if (dt <= 0) {
    const uStart = Math.max(0, uHead - 0.36);
    _v1.set(
      lerp(fx, tx, uStart),
      lerp(fy, ty, uStart) + Math.sin(uStart * Math.PI) * arcH,
      lerp(fz, tz, uStart),
    );
    trail.reset(_v1);
    for (let i = 1; i <= segs; i += 1) {
      const ui = lerp(uStart, uHead, i / segs);
      _v1.set(
        lerp(fx, tx, ui),
        lerp(fy, ty, ui) + Math.sin(ui * Math.PI) * arcH,
        lerp(fz, tz, ui),
      );
      trail.push(_v1, camPos, width);
    }
  } else {
    _v1.set(
      lerp(fx, tx, uHead),
      lerp(fy, ty, uHead) + Math.sin(uHead * Math.PI) * arcH,
      lerp(fz, tz, uHead),
    );
    trail.push(_v1, camPos, width);
  }
}

// =============================================================================
// 1. BASIC ATTACK (AA) — Soapy Water Glob (Cresting Wave)
// =============================================================================
function fireBasicAttack(k, a, fromPos, toPos) {
  if (!k || !k.spawnEffect) return false;

  const fx = fromPos ? fromPos.x : 0;
  const fy = fromPos ? fromPos.y : 0.85;
  const fz = fromPos ? fromPos.z : 0;
  const tx0 = toPos ? toPos.x : fx;
  const ty0 = toPos ? toPos.y : 0.85;
  const tz0 = toPos ? toPos.z : fz + 3.0;

  const dist = Math.hypot(tx0 - fx, tz0 - fz);
  const windup = 0.035;
  const travel = Math.min(0.42, Math.max(0.06, dist / 15.5));
  const flightDur = windup + travel;
  const bucketStance = isBucketStanceTag(k, a && a.f);
  const attackerId = a ? a.f : null;
  const targetId = a ? a.t : null;
  const hasTarget = targetId != null && !!k.ent(targetId);
  const arcH = Math.min(0.48, 0.14 + dist * 0.06);

  if (attackerId != null) {
    k.recoil(attackerId, 'atk', bucketStance ? 0.22 : -0.2);
  }

  k.spawnEffect({
    dur: flightDur + 0.16,
    buildupEnd: windup,
    telegraphEnd: windup,
    holdStart: windup * 0.5,
    holdEnd: windup,
    climaxEnd: windup + 0.04,
    sustainEnd: flightDur,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.fx = fx;
      d.fy = fy;
      d.fz = fz;
      d.tx = tx0;
      d.ty = ty0;
      d.tz = tz0;
      d.missFired = false;

      d.glob = ctx.mesh('solid', 'shard', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        fresnelPower: 2.0,
        contactWidth: 0.35,
        hdrBoost: 1.55,
      });
      if (d.glob) d.glob.setPos(fx, fy, fz);

      d.muzzleBead = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.aa.mid,
        mid: PAL.aa.core,
        core: PAL.aa.core,
        additive: true,
        hdrBoost: PAL.aa.hdr,
      });
      if (d.muzzleBead) d.muzzleBead.setPos(fx, fy, fz);

      d.wake = ctx.trail({
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 3.2,
        hdrBoost: 1.4,
      });
      if (d.wake) {
        _v0.set(fx, fy, fz);
        d.wake.reset(_v0);
      }

      if (!hasTarget) {
        d.missMist = ctx.burstInstanced('glint', {
          origin: { x: tx0, y: ty0, z: tz0 },
          count: 5,
          delay: flightDur,
          life: 0.18,
          speedMin: 0.8,
          speedMax: 1.9,
          upMin: 0.3,
          upMax: 1.1,
          gravity: 2.2,
          scaleMin: 0.10,
          scaleMax: 0.18,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: 1.4,
        });
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      // Track live weapon_tip during 35ms wrist flick wind-up
      if (t <= windup && attackerId != null && k.ent(attackerId)) {
        k.socketPos(attackerId, 'weapon_tip', _v0);
        d.fx = _v0.x;
        d.fy = _v0.y;
        d.fz = _v0.z;
      }
      // Track live target chest while in flight
      if (hasTarget && k.ent(targetId)) {
        k.socketPos(targetId, 'chest', _v0);
        d.tx = _v0.x;
        d.ty = _v0.y;
        d.tz = _v0.z;
      }

      const uWind = remap(t, 0, windup);
      const uFly = remap(t, windup, flightDur);
      const tailFade = 1.0 - smoothstep(flightDur, flightDur + 0.16, t);

      // Crisp #FFFCE0 foam bead swell at active weapon_tip during 35ms flick
      if (d.muzzleBead) {
        const beadVis = t < windup + 0.045;
        d.muzzleBead.setVisible(beadVis);
        if (beadVis) {
          const pop = t < windup ? easeOutQuad(uWind) : 1.0 - remap(t, windup, windup + 0.045);
          d.muzzleBead.setPos(d.fx, d.fy, d.fz);
          d.muzzleBead.setScale(0.14 + 0.20 * pop);
          d.muzzleBead.setOpacity(pop * 0.95);
          d.muzzleBead.setHdr(lerp(1.2, PAL.aa.hdr, pop));
          d.muzzleBead.setTime(t);
        }
      }

      // Spinning sculpted teardrop glob along parabolic trajectory
      if (d.glob) {
        const alive = t >= windup * 0.5 && t <= flightDur + 0.02;
        d.glob.setVisible(alive);
        if (alive) {
          const px = lerp(d.fx, d.tx, uFly);
          const py = lerp(d.fy, d.ty, uFly) + Math.sin(uFly * Math.PI) * arcH;
          const pz = lerp(d.fz, d.tz, uFly);
          const vx = d.tx - d.fx;
          const vz = d.tz - d.fz;
          const vy = (d.ty - d.fy) + Math.cos(uFly * Math.PI) * Math.PI * arcH;
          const yaw = Math.atan2(vx, vz);
          const pitch = -Math.atan2(vy, Math.max(0.01, Math.hypot(vx, vz))) + HALF_PI;

          d.glob.setPos(px, py, pz);
          d.glob.setRot(pitch, yaw, t * 14.0);
          const scl = 0.34 + 0.14 * Math.sin(uFly * Math.PI);
          d.glob.setScale(scl * 0.85, scl * 1.45, scl * 0.85);
          d.glob.setOpacity(smoothstep(0.0, 0.12, uFly + 0.08));
          d.glob.setHdr(lerp(1.35, PAL.aa.hdr, 0.5 + 0.5 * Math.sin(t * 24.0)));
          d.glob.setTime(t);
        }
      }

      // 7-segment parabolic foam wake
      if (d.wake) {
        const showWake = t >= windup && tailFade > 0.01;
        d.wake.setVisible(showWake);
        if (showWake) {
          syncParabolicTrail(d.wake, d.fx, d.fy, d.fz, d.tx, d.ty, d.tz, arcH, uFly, ctx.cameraPos, 0.22, dt);
          d.wake.setOpacity(tailFade * 0.9);
          d.wake.setDissolve(1.0 - tailFade);
          d.wake.setTime(t);
        }
      }
    },
  });

  return flightDur;
}

function hitBasicAttack(k, a, hitPos) {
  if (!k || !k.spawnEffect || !hitPos) return;
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;

  k.lightWorld(hx, hy + 0.3, hz, PAL.aa.light, 5, 0.12);

  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.07,
    sustainEnd: 0.22,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.crown = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 3.4,
        hdrBoost: PAL.aa.hdr,
      });
      if (d.crown) d.crown.setPos(hx, hy, hz);

      d.crest = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        additive: false,
        hdrBoost: 1.6,
      });
      if (d.crest) {
        d.crest.setPos(hx, hy - 0.15, hz);
        d.crest.setRot(0, ctx.rngRange(0, TWO_PI), 0);
      }

      // 8 deterministic gravity-arcing water beads (g = -9.5)
      d.beads = ctx.burstInstanced('debris', {
        origin: { x: hx, y: hy, z: hz },
        count: 8,
        life: 0.38,
        speedMin: 1.6,
        speedMax: 3.8,
        upMin: 1.6,
        upMax: 3.4,
        gravity: 9.5,
        drag: 1.6,
        scaleMin: 0.10,
        scaleMax: 0.19,
        aspectX: 0.75,
        aspectY: 1.2,
        aspectZ: 0.75,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: 1.55,
      });

      d.foamPop = ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        count: 6,
        life: 0.22,
        speedMin: 1.0,
        speedMax: 2.6,
        upMin: 0.5,
        upMax: 1.6,
        gravity: 2.4,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: PAL.aa.hdr,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const expand = easeOutExpo(remap(t, 0, 0.22));
      if (d.crown) {
        const rad = 0.22 + 0.62 * expand;
        d.crown.setScale(rad, 5.0 * (1.0 - 0.5 * beats.aftermath), rad);
        d.crown.setRot(0.28, t * 4.5, 0);
        d.crown.setOpacity((1.0 - beats.aftermath) * 0.95);
        d.crown.setDissolve(beats.aftermath * 0.95);
        d.crown.setHdr(beats.hdrMul);
        d.crown.setTime(t);
      }
      if (d.crest) {
        const u = remap(t, 0, 0.24);
        d.crest.setVisible(u < 1);
        if (u < 1) {
          const s = 0.26 + 0.34 * easeOutCubic(u);
          d.crest.setScale(s, s * (1.0 - 0.5 * u), s);
          d.crest.setOpacity((1.0 - u) * 0.85);
          d.crest.setDissolve(u * 0.9);
          d.crest.setTime(t);
        }
      }
    },
  });
}

// =============================================================================
// 2. Q (MOP STANCE) — Sweep (Angular Cone, 380 px, 90 deg, delay 120 ms)
// =============================================================================
function castQMopSweep(k, m) {
  if (!k || !k.spawnEffect) return false;

  // Knockback soapy skid sparks along (x0,y0) -> (x1,y1)
  if (m.k === 'knock' && fin(m.x0, m.y0)) {
    const x0 = m.x0 * S;
    const z0 = m.y0 * S;
    const x1 = (fin(m.x1) ? m.x1 : m.x0) * S;
    const z1 = (fin(m.y1) ? m.y1 : m.y0) * S;
    k.spawnEffect({
      dur: 0.34,
      holdEnd: 0.02,
      climaxEnd: 0.08,
      sustainEnd: 0.20,
      hdrPeak: PAL.qMop.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.skid = ctx.trail({
          outer: PAL.qMop.dark,
          mid: PAL.qMop.mid,
          hot: PAL.qMop.core,
          scrollSpeed: 4.0,
          hdrBoost: 1.9,
        });
        if (d.skid) {
          _v0.set(x0, 0.14, z0);
          d.skid.reset(_v0);
        }
        d.sparks = ctx.burstInstanced('glint', {
          origin: { x: x0, y: 0.24, z: z0 },
          dir: { x: x1 - x0, y: 0.2, z: z1 - z0 },
          coneSpread: 0.7,
          count: 8,
          life: 0.32,
          speedMin: 2.0,
          speedMax: 5.0,
          upMin: 0.8,
          upMax: 2.2,
          gravity: 6.5,
          scaleMin: 0.12,
          scaleMax: 0.24,
          colorA: PAL.qMop.core,
          colorB: PAL.qMop.mid,
          hdr: 2.1,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const u = easeOutExpo(remap(t, 0, 0.20));
        if (d.skid) {
          syncParabolicTrail(d.skid, x0, 0.14, z0, x1, 0.14, z1, 0.04, u, ctx.cameraPos, 0.32, dt);
          d.skid.setOpacity(1.0 - beats.aftermath);
          d.skid.setDissolve(beats.aftermath);
          d.skid.setTime(t);
        }
      },
    });
    return true;
  }

  const ox = (fin(m.x) ? m.x : k.me(m).x) * S;
  const oz = (fin(m.y) ? m.y : k.me(m).y) * S;
  const ang = k.ang(m);
  const len = (m.len || 380) * S;
  const half = fin(m.ang) ? m.ang * 0.5 : (fin(m.half) ? m.half : Math.PI * 0.25);
  const delay = Math.max(0.12, (m.delay || 120) / 1000);
  const holdStart = Math.max(0.04, delay - 0.055);
  const sid = m.sid;

  if (sid != null) {
    k.recoil(sid, 'q', -0.38);
    k.pulseRim(sid, PAL.qMop.light, 1.2, 0.2);
  }

  k.spawnEffect({
    dur: delay + 0.04,
    buildupEnd: holdStart,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.04,
    sustainEnd: delay + 0.04,
    hdrPeak: PAL.qMop.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.foamTip = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.qMop.dark,
        mid: PAL.qMop.mid,
        core: PAL.qMop.core,
        additive: true,
        hdrBoost: 1.7,
      });

      // Twin floor squeegee edge rails marking exact left/right 45 deg sweep boundaries
      d.railL = ctx.mesh('ribbon', 'beam', {
        outer: PAL.qMop.dark,
        mid: PAL.qMop.mid,
        hot: PAL.qMop.core,
        scrollSpeed: 3.5,
        hdrBoost: 1.5,
      });
      d.railR = ctx.mesh('ribbon', 'beam', {
        outer: PAL.qMop.dark,
        mid: PAL.qMop.mid,
        hot: PAL.qMop.core,
        scrollSpeed: 3.5,
        hdrBoost: 1.5,
      });

      const aL = ang - half;
      const aR = ang + half;
      if (d.railL) {
        d.railL.setPos(ox, 0.07, oz);
        d.railL.setRot(0, Math.atan2(Math.cos(aL), Math.sin(aL)), 0);
      }
      if (d.railR) {
        d.railR.setPos(ox, 0.07, oz);
        d.railR.setRot(0, Math.atan2(Math.cos(aR), Math.sin(aR)), 0);
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const u = remap(t, 0, delay);
      const compress = 1.0 - 0.28 * beats.holdDip;
      const railOp = (0.35 + 0.55 * easeOutQuad(u)) * (1.0 - 0.55 * beats.holdDip);

      if (d.foamTip) {
        if (sid != null && k.ent(sid)) k.socketPos(sid, 'weapon_tip', _v0);
        else _v0.set(ox + Math.cos(ang - half) * 0.45, 0.42, oz + Math.sin(ang - half) * 0.45);
        d.foamTip.setPos(_v0.x, _v0.y * (1.0 - 0.35 * beats.holdDip), _v0.z);
        d.foamTip.setScale((0.16 + 0.26 * easeOutQuad(u)) * compress);
        d.foamTip.setOpacity(0.85 * (1.0 - smoothstep(delay, delay + 0.04, t)));
        d.foamTip.setHdr(beats.hdrMul);
        d.foamTip.setTime(t);
      }
      if (d.railL) {
        d.railL.setScale(0.32 * compress, 0.14, len * easeOutQuad(Math.min(1, u * 1.45)));
        d.railL.setOpacity(railOp);
        d.railL.setTime(t);
      }
      if (d.railR) {
        d.railR.setScale(0.32 * compress, 0.14, len * easeOutQuad(Math.min(1, u * 1.45)));
        d.railR.setOpacity(railOp);
        d.railR.setTime(t);
      }
    },
  });

  return false;
}

function landQMopSweep(k, m, x, y) {
  if (!k || !k.spawnEffect) return;

  const ox = (fin(m.x) ? m.x : x) * S;
  const oz = (fin(m.y) ? m.y : y) * S;
  const ang = k.ang(m);
  const dx = Math.cos(ang);
  const dz = Math.sin(ang);
  const yaw = Math.atan2(dx, dz);
  const len = (m.len || 380) * S;
  const half = fin(m.ang) ? m.ang * 0.5 : (fin(m.half) ? m.half : Math.PI * 0.25);
  const wedgeScaleX = len * (Math.tan(Math.min(1.25, half)) / CONE_WEDGE_TAN);
  const midX = ox + dx * len * 0.52;
  const midZ = oz + dz * len * 0.52;

  // Beat 3b — Impact Climax (2-frame #FFFCE6 2.5x flash + directional optical wave + PointLight)
  k.bloomPulse(0.42, 0.14);
  k.lightWorld(midX, 0.72, midZ, PAL.qMop.light, 10, 0.20);
  k.shake(0.07);
  triggerImpactPost(k, midX, 0.35, midZ, {
    dur: 0.24,
    shockwave: 0.52,
    shockDur: 0.22,
    washA: PAL.qMop.mid,
    washB: PAL.qMop.core,
    colorWash: 0.13,
    flash: 0.22,
    impactAngle: ang,
  });

  k.spawnEffect({
    dur: 0.72,
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.005,
    climaxEnd: 0.085,
    sustainEnd: 0.28,
    hdrPeak: PAL.qMop.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // Sculpted foamy floor-squeegee angular cone wedge (DEPTH_FADE_GLSL contact seam)
      d.wedge = ctx.mesh('solid', 'coneWedge', {
        dark: PAL.qMop.dark,
        mid: PAL.qMop.mid,
        core: PAL.qMop.core,
        fresnelPower: 2.1,
        contactWidth: 0.55,
        hdrBoost: PAL.qMop.hdr,
      });
      if (d.wedge) {
        d.wedge.setPos(ox, 0.06, oz);
        d.wedge.setRot(0, yaw, 0);
      }

      // Low ground-hugging dual-tone yellow bristle-sweep crest snapping left-to-right across 90 deg
      d.bristleArc = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.qMop.dark,
        mid: PAL.qMop.mid,
        hot: PAL.qMop.core,
        scrollSpeed: 4.8,
        hdrBoost: PAL.qMop.hdr,
      });
      if (d.bristleArc) d.bristleArc.setPos(ox, 0.22, oz);

      // Leading foamy squeegee crest lip pushing targets back
      d.squeegeeLip = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.qMop.dark,
        mid: PAL.qMop.mid,
        core: PAL.qMop.core,
        fresnelPower: 1.9,
        contactWidth: 0.60,
        hdrBoost: 2.1,
      });
      if (d.squeegeeLip) d.squeegeeLip.setRot(0, yaw, 0);

      // Twin parallel outer cone edge floor-groove streaks
      d.grooveL = ctx.mesh('ribbon', 'beam', {
        outer: PAL.qMop.dark,
        mid: '#7EC8FF',
        hot: PAL.qMop.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.65,
      });
      d.grooveR = ctx.mesh('ribbon', 'beam', {
        outer: PAL.qMop.dark,
        mid: '#7EC8FF',
        hot: PAL.qMop.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.65,
      });
      const aL = ang - half;
      const aR = ang + half;
      if (d.grooveL) {
        d.grooveL.setPos(ox, 0.05, oz);
        d.grooveL.setRot(0, Math.atan2(Math.cos(aL), Math.sin(aL)), 0);
      }
      if (d.grooveR) {
        d.grooveR.setPos(ox, 0.05, oz);
        d.grooveR.setRot(0, Math.atan2(Math.cos(aR), Math.sin(aR)), 0);
      }

      // Evaporating wet floor sheen decal inside sweep footprint
      d.sheen = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.qMop.dark,
        mid: '#7EC8FF',
        inner: PAL.qMop.mid,
        hot: PAL.qMop.core,
        swirlTwist: 0.9,
        spinSpeed: 0.7,
        radialSpeed: -0.35,
        flowStrength: 0.16,
        hdrBoost: 1.25,
      });
      if (d.sheen) d.sheen.setPos(midX, 0.04, midZ);

      // Forward soapy skid sparks & 10 quiet aftermath foam suds
      d.skidSparks = ctx.burstInstanced('shard', {
        origin: { x: ox + dx * 0.7, y: 0.22, z: oz + dz * 0.7 },
        dir: { x: dx, y: 0.18, z: dz },
        coneSpread: half * 1.85,
        count: 10,
        life: 0.36,
        speedMin: 3.5,
        speedMax: 8.2,
        upMin: 0.4,
        upMax: 1.7,
        gravity: 7.0,
        drag: 2.2,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.qMop.core,
        colorB: PAL.qMop.mid,
        hdr: 2.2,
      });

      d.suds = ctx.burstInstanced('glint', {
        origin: { x: midX, y: 0.16, z: midZ },
        spreadRadius: len * 0.45,
        count: 10,
        delay: 0.14,
        life: 0.56,
        speedMin: 0.3,
        speedMax: 1.1,
        upMin: 0.4,
        upMax: 1.2,
        gravity: -0.6,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.qMop.core,
        colorB: '#7EC8FF',
        hdr: 1.6,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const surge = easeOutExpo(remap(t, 0, 0.22));
      const sustainAlpha = 1.0 - beats.aftermath;

      if (d.wedge) {
        const reach = 0.28 + 0.72 * surge;
        const h = lerp(0.55, 1.45, surge) * (1.0 - 0.35 * beats.aftermath);
        d.wedge.setScale(wedgeScaleX * reach, h, len * reach);
        d.wedge.setOpacity(clamp01((0.92 * beats.sustain) + beats.climax * 0.4));
        d.wedge.setDissolve(beats.aftermath * 0.95);
        d.wedge.setHdr(beats.hdrMul);
        d.wedge.setTime(t);
      }

      if (d.bristleArc) {
        const sweepU = easeOutCubic(remap(t, 0, 0.24));
        const arcMid = Math.PI * 0.875; // half of arcRibbonWide's 1.75 * PI
        const sweepAng = lerp(ang - half, ang + half, sweepU);
        const rad = len * (0.35 + 0.58 * sweepU);
        d.bristleArc.setPos(ox, lerp(0.08, 0.40, sweepU), oz);
        d.bristleArc.setRot(0, arcMid - sweepAng, 0);
        d.bristleArc.setScale(rad, 0.65, rad);
        d.bristleArc.setOpacity((1.0 - smoothstep(0.18, 0.42, t)) * 0.95);
        d.bristleArc.setDissolve(smoothstep(0.16, 0.42, t));
        d.bristleArc.setHdr(beats.hdrMul);
        d.bristleArc.setTime(t);
      }

      if (d.squeegeeLip) {
        const lipDist = len * (0.24 + 0.72 * surge);
        const lipW = Math.max(0.8, 2.0 * lipDist * Math.tan(Math.min(1.1, half)) * 0.68);
        const lipFade = 1.0 - smoothstep(0.18, 0.46, t);
        d.squeegeeLip.setVisible(lipFade > 0.01);
        if (lipFade > 0.01) {
          d.squeegeeLip.setPos(ox + dx * lipDist, 0.04, oz + dz * lipDist);
          d.squeegeeLip.setScale(lipW / 1.5, 0.48 / 0.85 * (0.5 + 0.5 * lipFade), 0.72 / 1.15);
          d.squeegeeLip.setOpacity(lipFade * 0.92);
          d.squeegeeLip.setDissolve(1.0 - lipFade);
          d.squeegeeLip.setHdr(beats.hdrMul);
          d.squeegeeLip.setTime(t);
        }
      }

      const gOp = (0.85 - 0.85 * beats.aftermath);
      if (d.grooveL) {
        d.grooveL.setScale(0.35, 0.14, len * surge);
        d.grooveL.setOpacity(gOp);
        d.grooveL.setDissolve(beats.aftermath);
        d.grooveL.setTime(t);
      }
      if (d.grooveR) {
        d.grooveR.setScale(0.35, 0.14, len * surge);
        d.grooveR.setOpacity(gOp);
        d.grooveR.setDissolve(beats.aftermath);
        d.grooveR.setTime(t);
      }

      if (d.sheen) {
        const sRad = len * 0.58 * (0.6 + 0.4 * surge);
        d.sheen.setScale(sRad, 1.0, sRad);
        d.sheen.setOpacity(sustainAlpha * 0.58);
        d.sheen.setDissolve(beats.aftermath * 0.98);
        d.sheen.setTime(t);
      }
    },
  });
}

// =============================================================================
// 3. Q (BUCKET STANCE) — Bucket Toss (Cresting Wave, 760 px, r 190 px, 450 ms)
// =============================================================================
function castQBucketToss(k, m) {
  if (!k || !k.spawnEffect || !fin(m.x, m.y)) return false;

  const tx = m.x * S;
  const tz = m.y * S;
  const R = (m.r || 190) * S;
  const delay = Math.max(0.16, (m.delay || 450) / 1000);
  const holdLen = Math.min(0.065, delay * 0.25);
  const holdStart = Math.max(0.04, delay - holdLen);
  const sid = m.sid;

  if (sid != null) {
    k.socketPos(sid, 'weapon_tip', _v0);
    k.recoil(sid, 'q', 0.45);
    k.pulseRim(sid, PAL.qBucket.light, 1.2, 0.25);
  } else {
    const me = k.me(m);
    _v0.set(me.x * S, 0.85, me.y * S);
  }
  const sx = _v0.x;
  const sy = _v0.y;
  const sz = _v0.z;
  const dist = Math.hypot(tx - sx, tz - sz);
  const apexY = Math.max(1.8, Math.min(3.1, 1.55 + dist * 0.22));
  const yaw = Math.atan2(tx - sx, tz - sz);

  k.spawnEffect({
    dur: delay + 0.04,
    buildupEnd: Math.min(0.09, holdStart * 0.35),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.04,
    sustainEnd: delay + 0.04,
    hdrPeak: PAL.qBucket.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // Rising water-ripple landing reticle reinforcing authoritative telegraph.js ring
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.qBucket.mid,
        secondary: PAL.qBucket.dark,
        core: PAL.qBucket.core,
        spinDir: 1.0,
      });
      if (d.reticle) {
        d.reticle.setPos(tx, 0.06, tz);
        d.reticle.setRot(-HALF_PI, 0, 0);
      }

      // Pooled 3D galvanized bucket silhouette tumbling along parabolic arc
      d.bucket = ctx.mesh('solid', 'cylinder', {
        dark: '#253442',
        mid: '#8DA3B5',
        core: PAL.qBucket.core,
        fresnelPower: 2.3,
        contactWidth: 0.4,
        hdrBoost: 1.5,
      });
      if (d.bucket) d.bucket.setPos(sx, sy, sz);

      // Spilling dirty-water ribbon trail from tumbling bucket rim
      d.spillTrail = ctx.trail({
        outer: PAL.qBucket.dark,
        mid: PAL.qBucket.mid,
        hot: PAL.qBucket.core,
        scrollSpeed: 3.4,
        hdrBoost: 1.6,
      });
      if (d.spillTrail) {
        _v1.set(sx, sy, sz);
        d.spillTrail.reset(_v1);
      }

      // Wind-up slosh droplets from weapon_tip
      d.slosh = ctx.burstInstanced('debris', {
        origin: { x: sx, y: sy, z: sz },
        count: 6,
        life: 0.32,
        speedMin: 1.1,
        speedMax: 2.6,
        upMin: 1.2,
        upMax: 2.6,
        gravity: 9.5,
        scaleMin: 0.09,
        scaleMax: 0.16,
        colorA: PAL.qBucket.core,
        colorB: PAL.qBucket.mid,
        hdr: 1.4,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      // Flight completes into pre-impact apex right at holdStart, then hangs inverted during 65ms hold
      const uArc = remap(t, 0, holdStart);
      const uHold = remap(t, holdStart, delay);
      const inHold = t >= holdStart;

      let bx;
      let by;
      let bz;
      let rotX;
      if (!inHold) {
        bx = lerp(sx, tx, uArc);
        bz = lerp(sz, tz, uArc);
        // Parabolic flight peaking mid-air and arriving at hover height 1.15 above landing center
        const baseLine = lerp(sy, 1.15, uArc);
        by = baseLine + Math.sin(uArc * Math.PI) * (apexY - 0.85);
        rotX = uArc * Math.PI * 3.0;
      } else {
        // 65ms inverted-bucket apex hang stillness before final downward smash
        const drop = easeInQuad(remap(uHold, 0.72, 1.0));
        bx = tx;
        bz = tz;
        by = lerp(1.15, 0.38, drop) + Math.sin(uHold * Math.PI) * 0.05;
        rotX = Math.PI; // inverted upside down pouring into target
      }

      if (d.bucket) {
        const vis = t <= delay + 0.015;
        d.bucket.setVisible(vis);
        if (vis) {
          d.bucket.setPos(bx, by, bz);
          d.bucket.setRot(rotX, yaw, inHold ? 0 : Math.sin(uArc * Math.PI * 2) * 0.25);
          const squash = inHold ? 1.0 + 0.08 * beats.holdDip : 1.0;
          d.bucket.setScale(0.46 * squash, 0.54 / squash, 0.46 * squash);
          d.bucket.setOpacity(1.0);
          d.bucket.setHdr(inHold ? lerp(1.4, PAL.qBucket.hdr, uHold) : 1.45);
          d.bucket.setTime(t);
        }
      }

      if (d.spillTrail) {
        const op = (1.0 - smoothstep(delay - 0.02, delay + 0.04, t)) * 0.85;
        d.spillTrail.setVisible(op > 0.01);
        if (op > 0.01) {
          syncParabolicTrail(d.spillTrail, sx, sy, sz, tx, 1.15, tz, apexY - 0.85, uArc, ctx.cameraPos, 0.28, dt);
          d.spillTrail.setOpacity(op);
          d.spillTrail.setTime(t);
        }
      }

      if (d.reticle) {
        const rPulse = 1.0 - 0.06 * beats.holdDip;
        d.reticle.setScale(R * 2.0 * rPulse, R * 2.0 * rPulse, 1.0);
        d.reticle.setOpacity((0.25 + 0.55 * easeOutQuad(uArc)) * (1.0 - 0.5 * beats.holdDip));
        d.reticle.setTime(t);
      }
    },
  });

  return false;
}

function landQBucketToss(k, m, x, y) {
  if (!k || !k.spawnEffect) return;

  const wx = x * S;
  const wz = y * S;
  const R = (m.r || 190) * S;

  // Beat 3b — 1-frame white foam core pop + radial optical splash ripple + PointLight
  k.bloomPulse(0.46, 0.16);
  k.lightWorld(wx, 1.0, wz, PAL.qBucket.light, 12, 0.24);
  k.shake(0.09);
  triggerImpactPost(k, wx, 0.45, wz, {
    dur: 0.28,
    shockwave: 0.62,
    shockDur: 0.26,
    washA: PAL.qBucket.mid,
    washB: PAL.qBucket.core,
    colorWash: 0.16,
    flash: 0.28,
  });

  k.spawnEffect({
    dur: 1.12,
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.005,
    climaxEnd: 0.085,
    sustainEnd: 0.42,
    hdrPeak: PAL.qBucket.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // 1-frame white foam core pop
      d.corePop = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.qBucket.mid,
        mid: PAL.qBucket.core,
        core: PAL.qBucket.core,
        additive: true,
        hdrBoost: PAL.qBucket.hdr,
      });
      if (d.corePop) d.corePop.setPos(wx, 0.35, wz);

      // Ragged upward dirty-water splash crown erupting 1.3 units high (DEPTH_FADE_GLSL floor seam)
      d.splashCrown = ctx.mesh('solid', 'polarRing', {
        dark: PAL.qBucket.dark,
        mid: PAL.qBucket.mid,
        core: PAL.qBucket.core,
        fresnelPower: 2.0,
        contactWidth: 0.60,
        hdrBoost: 2.1,
      });
      if (d.splashCrown) d.splashCrown.setPos(wx, 0.04, wz);

      // Pair of opposed sculpted cresting fluid walls curling outward
      d.crestA = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.qBucket.dark,
        mid: PAL.qBucket.mid,
        core: PAL.qBucket.core,
        fresnelPower: 1.9,
        contactWidth: 0.55,
        hdrBoost: 1.9,
      });
      d.crestB = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.qBucket.dark,
        mid: PAL.qBucket.mid,
        core: PAL.qBucket.core,
        fresnelPower: 1.9,
        contactWidth: 0.55,
        hdrBoost: 1.9,
      });
      d.baseYaw = ctx.rngRange(0, TWO_PI);
      if (d.crestA) d.crestA.setRot(0, d.baseYaw, 0);
      if (d.crestB) d.crestB.setRot(0, d.baseYaw + Math.PI, 0);

      // Radial suds crest band expanding to exact radius R
      d.sudsBand = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.qBucket.dark,
        mid: PAL.qBucket.mid,
        hot: PAL.qBucket.core,
        scrollSpeed: 3.6,
        hdrBoost: PAL.qBucket.hdr,
      });
      if (d.sudsBand) d.sudsBand.setPos(wx, 0.22, wz);

      // Beat 5 — Glossy wet puddle decal with 2-phase curl flowmap erosion
      d.puddle = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.qBucket.dark,
        mid: PAL.qBucket.mid,
        inner: '#BFE6FF',
        hot: PAL.qBucket.core,
        swirlTwist: 1.4,
        spinSpeed: 0.55,
        radialSpeed: -0.25,
        flowStrength: 0.18,
        hdrBoost: 1.25,
      });
      if (d.puddle) d.puddle.setPos(wx, 0.04, wz);

      // 16 seeded high-arc & low-skid water beads
      d.waterBeads = ctx.burstInstanced('debris', {
        origin: { x: wx, y: 0.28, z: wz },
        spreadRadius: R * 0.25,
        count: 16,
        life: 0.62,
        speedMin: 1.8,
        speedMax: 5.4,
        upMin: 1.8,
        upMax: 5.2,
        gravity: 11.0,
        drag: 1.4,
        scaleMin: 0.10,
        scaleMax: 0.22,
        aspectX: 0.78,
        aspectY: 1.3,
        aspectZ: 0.78,
        colorA: PAL.qBucket.core,
        colorB: PAL.qBucket.mid,
        hdr: 1.6,
      });

      d.foamGlints = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.25, z: wz },
        spreadRadius: R * 0.35,
        count: 10,
        life: 0.44,
        speedMin: 1.4,
        speedMax: 4.2,
        upMin: 1.0,
        upMax: 3.0,
        gravity: 3.5,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.qBucket.core,
        colorB: PAL.qBucket.mid,
        hdr: PAL.qBucket.hdr,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uBurst = easeOutExpo(remap(t, 0, 0.32));

      if (d.corePop) {
        const popU = remap(t, 0, 0.11);
        d.corePop.setVisible(popU < 1);
        if (popU < 1) {
          d.corePop.setScale(0.35 + R * 0.75 * easeOutExpo(popU));
          d.corePop.setOpacity((1.0 - popU) * 0.95);
          d.corePop.setHdr(PAL.qBucket.hdr);
          d.corePop.setTime(t);
        }
      }

      if (d.splashCrown) {
        const crownU = remap(t, 0, 0.48);
        d.splashCrown.setVisible(crownU < 1);
        if (crownU < 1) {
          const rad = R * (0.32 + 0.68 * easeOutExpo(crownU));
          // polarRing cupHeight is 0.05 -> scaleY = 26 lifts outer crown rim to 1.30 world units
          const cupH = Math.sin(clamp01(crownU * 1.15) * Math.PI) * 1.32;
          d.splashCrown.setScale(rad, Math.max(0.8, cupH / 0.05), rad);
          d.splashCrown.setRot(0, d.baseYaw + crownU * 0.85, 0);
          d.splashCrown.setOpacity((1.0 - smoothstep(0.55, 1.0, crownU)) * 0.92);
          d.splashCrown.setDissolve(smoothstep(0.45, 1.0, crownU));
          d.splashCrown.setHdr(beats.hdrMul);
          d.splashCrown.setTime(t);
        }
      }

      const crestFade = 1.0 - smoothstep(0.24, 0.56, t);
      const crestOff = R * 0.46 * uBurst;
      const crestH = (0.95 / 0.85) * Math.sin(clamp01(remap(t, 0, 0.52)) * Math.PI);
      if (d.crestA) {
        d.crestA.setVisible(crestFade > 0.01);
        if (crestFade > 0.01) {
          d.crestA.setPos(wx + Math.sin(d.baseYaw) * crestOff, 0.04, wz + Math.cos(d.baseYaw) * crestOff);
          d.crestA.setScale((R * 0.95) / 1.5, Math.max(0.15, crestH), (R * 0.65) / 1.15);
          d.crestA.setOpacity(crestFade * 0.9);
          d.crestA.setDissolve(1.0 - crestFade);
          d.crestA.setTime(t);
        }
      }
      if (d.crestB) {
        d.crestB.setVisible(crestFade > 0.01);
        if (crestFade > 0.01) {
          d.crestB.setPos(wx - Math.sin(d.baseYaw) * crestOff, 0.04, wz - Math.cos(d.baseYaw) * crestOff);
          d.crestB.setScale((R * 0.95) / 1.5, Math.max(0.15, crestH), (R * 0.65) / 1.15);
          d.crestB.setOpacity(crestFade * 0.9);
          d.crestB.setDissolve(1.0 - crestFade);
          d.crestB.setTime(t);
        }
      }

      if (d.sudsBand) {
        const bandFade = 1.0 - smoothstep(0.22, 0.52, t);
        d.sudsBand.setVisible(bandFade > 0.01);
        if (bandFade > 0.01) {
          const rad = R * (0.35 + 0.65 * uBurst);
          d.sudsBand.setScale(rad, 0.65, rad);
          d.sudsBand.setRot(0, d.baseYaw + t * 2.6, 0);
          d.sudsBand.setOpacity(bandFade * 0.95);
          d.sudsBand.setDissolve(1.0 - bandFade);
          d.sudsBand.setHdr(beats.hdrMul);
          d.sudsBand.setTime(t);
        }
      }

      if (d.puddle) {
        const pRad = R * (0.55 + 0.45 * easeOutQuad(remap(t, 0, 0.25)));
        d.puddle.setScale(pRad, 1.0, pRad);
        d.puddle.setOpacity((1.0 - beats.aftermath) * 0.78);
        d.puddle.setDissolve(beats.aftermath * 0.98);
        d.puddle.setTime(t);
      }
    },
  });
}

// =============================================================================
// 4. W — Switch Gear (Stance Cycle mop <-> bucket + 1500 ms +15% MS Trail)
// =============================================================================
function castWSwitchGear(k, m) {
  if (!k || !k.spawnEffect) return false;

  const toBucket = isToBucketW(k, m);
  const stanceHex = toBucket ? PAL.w.bucketHex : PAL.w.mopHex;
  const stanceColor = toBucket ? '#FFD23F' : '#39C2FF';
  const sid = m.sid;
  const fallbackPos = k.me(m);
  const bx = fallbackPos.x * S;
  const bz = fallbackPos.y * S;

  if (sid != null) {
    k.recoil(sid, 'w', -0.35);
  }

  k.spawnEffect({
    dur: 1.50,
    buildupEnd: 0.035,
    telegraphEnd: 0.045,
    holdStart: 0.005,
    holdEnd: 0.055, // 50ms coiled torso pause
    climaxEnd: 0.14,
    sustainEnd: 0.48,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.px = bx;
      d.pz = bz;
      d.prevX = bx;
      d.prevZ = bz;
      d.dirX = 0;
      d.dirZ = 1;

      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'feet', _v0);
        d.px = _v0.x;
        d.pz = _v0.z;
        d.prevX = _v0.x;
        d.prevZ = _v0.z;
      }

      // Crisp subtle stance-color foot halo at feet (0x39c2ff Mop / 0xffd23f Bucket)
      d.footHalo = ctx.mesh('sigil', 'plane', {
        style: toBucket ? 3 : 1,
        primary: stanceColor,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: toBucket ? 1.0 : -1.0,
      });
      if (d.footHalo) {
        d.footHalo.setPos(d.px, 0.06, d.pz);
        d.footHalo.setRot(-HALF_PI, 0, 0);
      }

      // 1-frame #E0F9FF (2.3x) silhouette swap flash synced to Tool_Mop / Tool_Bucket toggle
      d.swapFlash = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.w.dark,
        mid: stanceColor,
        core: PAL.w.core,
        additive: true,
        hdrBoost: PAL.w.hdr,
      });

      // Stance-specific torso spin silhouette: tilted wave cuff (-> Bucket) vs golden bristle spiral (-> Mop)
      if (toBucket) {
        d.spinRibbon = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.w.dark,
          mid: '#7EC8FF',
          hot: PAL.w.core,
          scrollSpeed: 4.2,
          hdrBoost: 2.0,
        });
      } else {
        d.spinRibbon = ctx.mesh('ribbon', 'beamHelix', {
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          hot: PAL.w.core,
          scrollSpeed: 4.5,
          hdrBoost: 2.0,
        });
      }

      // Twin lightweight heel speed wisps anchored to feet for 1500ms +15% MS buff
      d.heelL = ctx.trail({
        outer: PAL.w.dark,
        mid: stanceColor,
        hot: PAL.w.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.5,
      });
      d.heelR = ctx.trail({
        outer: PAL.w.dark,
        mid: stanceColor,
        hot: PAL.w.core,
        scrollSpeed: 3.6,
        hdrBoost: 1.5,
      });
      if (d.heelL) {
        _v1.set(d.px - 0.16, 0.12, d.pz);
        d.heelL.reset(_v1);
      }
      if (d.heelR) {
        _v1.set(d.px + 0.16, 0.12, d.pz);
        d.heelR.reset(_v1);
      }

      // Centrifugal heavy water drops (-> Bucket) or golden bristle glints (-> Mop)
      d.burst = ctx.burstInstanced(toBucket ? 'debris' : 'glint', {
        origin: { x: d.px, y: 0.85, z: d.pz },
        delay: 0.055,
        count: 12,
        life: 0.42,
        speedMin: 1.8,
        speedMax: 4.2,
        upMin: toBucket ? 0.8 : 1.4,
        upMax: toBucket ? 2.4 : 3.2,
        gravity: toBucket ? 9.5 : 2.0,
        drag: 2.0,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.w.core,
        colorB: toBucket ? '#7EC8FF' : PAL.w.mid,
        hdr: toBucket ? 1.65 : 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      let cx = d.px;
      let cy = 0.85;
      let cz = d.pz;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'feet', _v0);
        const mvx = _v0.x - d.px;
        const mvz = _v0.z - d.pz;
        const mvLen = Math.hypot(mvx, mvz);
        if (mvLen > 0.004) {
          d.dirX = mvx / mvLen;
          d.dirZ = mvz / mvLen;
        }
        d.px = _v0.x;
        d.pz = _v0.z;
        k.socketPos(sid, 'chest', _v1);
        cx = _v1.x;
        cy = _v1.y;
        cz = _v1.z;
      }

      // One-shot climax flash synced to Tool_Mop <-> Tool_Bucket visibility flip at t = 55ms
      if (t < 0.055) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        if (sid != null) k.pulseRim(sid, stanceHex, 1.8, 0.25);
        k.bloomPulse(0.38, 0.12);
        k.lightWorld(cx, cy + 0.15, cz, stanceHex, 7, 0.15);
      }

      // Subtle stance foot halo (Beat 2 + cooling settle)
      if (d.footHalo) {
        const haloFade = 1.0 - smoothstep(0.35, 0.72, t);
        d.footHalo.setVisible(haloFade > 0.01);
        if (haloFade > 0.01) {
          const rad = (1.35 + 0.45 * easeOutExpo(remap(t, 0.055, 0.35))) * (1.0 - 0.18 * beats.holdDip);
          d.footHalo.setPos(d.px, 0.06, d.pz);
          d.footHalo.setScale(rad, rad, 1.0);
          d.footHalo.setOpacity(haloFade * (0.45 + 0.45 * beats.climax));
          d.footHalo.setTime(t);
        }
      }

      // 1-frame #E0F9FF swap silhouette flash
      if (d.swapFlash) {
        const fU = remap(t, 0.055, 0.15);
        const vis = t >= 0.055 && fU < 1.0;
        d.swapFlash.setVisible(vis);
        if (vis) {
          d.swapFlash.setPos(cx, cy, cz);
          d.swapFlash.setScale(0.45 + 0.75 * easeOutExpo(fU));
          d.swapFlash.setOpacity((1.0 - fU) * 0.9);
          d.swapFlash.setHdr(PAL.w.hdr);
          d.swapFlash.setTime(t);
        }
      }

      // Torso spin ribbon
      if (d.spinRibbon) {
        const sU = remap(t, 0.055, 0.50);
        const vis = t >= 0.055 && sU < 1.0;
        d.spinRibbon.setVisible(vis);
        if (vis) {
          const env = Math.sin(sU * Math.PI);
          if (toBucket) {
            const rad = 0.55 + 0.65 * easeOutCubic(sU);
            d.spinRibbon.setPos(cx, cy - 0.05, cz);
            d.spinRibbon.setRot(0.32, sU * TWO_PI * 1.4, -0.22);
            d.spinRibbon.setScale(rad, 0.72, rad);
          } else {
            // Vertical golden bristle ribbon spiral wrapping upward around chest
            d.spinRibbon.setPos(d.px, 0.18, d.pz);
            d.spinRibbon.setRot(-HALF_PI, 0, sU * TWO_PI * 2.2);
            const rScl = (0.68 + 0.25 * env) / 0.30;
            d.spinRibbon.setScale(rScl, rScl, 1.35 * easeOutExpo(Math.min(1, sU * 1.4)));
          }
          d.spinRibbon.setOpacity(env * 0.95);
          d.spinRibbon.setDissolve(smoothstep(0.55, 1.0, sU));
          d.spinRibbon.setHdr(lerp(1.4, PAL.w.hdr, beats.climax));
          d.spinRibbon.setTime(t);
        }
      }

      // Twin heel MS wisps anchored to feet across 1500ms buff
      const msFade = smoothstep(0.055, 0.14, t) * (1.0 - smoothstep(1.22, 1.50, t));
      const sideX = -d.dirZ;
      const sideZ = d.dirX;
      const swirl = Math.sin(t * 10.0) * 0.05;
      if (d.heelL) {
        d.heelL.setVisible(msFade > 0.01);
        if (msFade > 0.01) {
          const lx = d.px + sideX * 0.19 - d.dirX * 0.10;
          const lz = d.pz + sideZ * 0.19 - d.dirZ * 0.10;
          if (dt <= 0) {
            _v2.set(lx - d.dirX * 0.55, 0.12, lz - d.dirZ * 0.55);
            d.heelL.reset(_v2);
            for (let i = 1; i <= 5; i += 1) {
              const f = i / 5;
              _v2.set(lerp(lx - d.dirX * 0.55, lx, f), 0.12 + swirl * f, lerp(lz - d.dirZ * 0.55, lz, f));
              d.heelL.push(_v2, ctx.cameraPos, 0.13);
            }
          } else {
            _v2.set(lx, 0.12 + swirl, lz);
            d.heelL.push(_v2, ctx.cameraPos, 0.13);
          }
          d.heelL.setOpacity(msFade * 0.72);
          d.heelL.setTime(t);
        }
      }
      if (d.heelR) {
        d.heelR.setVisible(msFade > 0.01);
        if (msFade > 0.01) {
          const rx = d.px - sideX * 0.19 - d.dirX * 0.10;
          const rz = d.pz - sideZ * 0.19 - d.dirZ * 0.10;
          if (dt <= 0) {
            _v2.set(rx - d.dirX * 0.55, 0.12, rz - d.dirZ * 0.55);
            d.heelR.reset(_v2);
            for (let i = 1; i <= 5; i += 1) {
              const f = i / 5;
              _v2.set(lerp(rx - d.dirX * 0.55, rx, f), 0.12 - swirl * f, lerp(rz - d.dirZ * 0.55, rz, f));
              d.heelR.push(_v2, ctx.cameraPos, 0.13);
            }
          } else {
            _v2.set(rx, 0.12 - swirl, rz);
            d.heelR.push(_v2, ctx.cameraPos, 0.13);
          }
          d.heelR.setOpacity(msFade * 0.72);
          d.heelR.setTime(t);
        }
      }
    },
  });

  return true;
}

// =============================================================================
// 5. E (MOP STANCE) — Mop Slide (Dash 460 px + Wet Floor Zone 230 px, 3000 ms)
// =============================================================================
function castEMopDash(k, m) {
  if (!k || !k.spawnEffect || !fin(m.x0, m.y0, m.x1, m.y1)) return false;

  const x0 = m.x0 * S;
  const z0 = m.y0 * S;
  const x1 = m.x1 * S;
  const z1 = m.y1 * S;
  const dx0 = x1 - x0;
  const dz0 = z1 - z0;
  const dist = Math.max(0.2, Math.hypot(dx0, dz0));
  const dirX = dx0 / dist;
  const dirZ = dz0 / dist;
  const sideX = -dirZ;
  const sideZ = dirX;
  const yaw = Math.atan2(dirX, dirZ);
  const halfW = 0.70; // 140 px corridor width -> 0.70 world half-width
  const sid = m.sid;

  if (sid != null) {
    k.recoil(sid, 'e', -0.4);
    k.pulseRim(sid, 0xbfe6ff, 1.1, 0.2);
  }

  k.spawnEffect({
    dur: 0.78,
    buildupEnd: 0.045,
    telegraphEnd: 0.05,
    holdStart: 0.0,
    holdEnd: 0.05, // 50ms forward lunge crouch compression
    climaxEnd: 0.14,
    sustainEnd: 0.42,
    hdrPeak: PAL.eMop.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.exitFired = false;

      // Sculpted hydroplane bow-wave surfing ahead of Mop's feet
      d.bowWave = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.eMop.dark,
        mid: PAL.eMop.mid,
        core: PAL.eMop.core,
        fresnelPower: 1.9,
        contactWidth: 0.55,
        hdrBoost: PAL.eMop.hdr,
      });
      if (d.bowWave) {
        d.bowWave.setPos(x0, 0.05, z0);
        d.bowWave.setRot(0, yaw, 0);
      }

      // Glowing yellow wet-floor caution corridor borders (140 px wide)
      d.railL = ctx.mesh('ribbon', 'beam', {
        outer: PAL.eMop.dark,
        mid: PAL.eMop.core,
        hot: '#FFFFFF',
        scrollSpeed: 4.0,
        hdrBoost: 1.75,
      });
      d.railR = ctx.mesh('ribbon', 'beam', {
        outer: PAL.eMop.dark,
        mid: PAL.eMop.core,
        hot: '#FFFFFF',
        scrollSpeed: 4.0,
        hdrBoost: 1.75,
      });
      if (d.railL) {
        d.railL.setPos(x0 + sideX * halfW, 0.06, z0 + sideZ * halfW);
        d.railL.setRot(0, yaw, 0);
      }
      if (d.railR) {
        d.railR.setPos(x0 - sideX * halfW, 0.06, z0 - sideZ * halfW);
        d.railR.setRot(0, yaw, 0);
      }

      // Twin side-curling bow-wave water rooster-tails parting off Mop's flanks
      d.wakeL = ctx.trail({
        outer: PAL.eMop.dark,
        mid: PAL.eMop.mid,
        hot: PAL.eMop.core,
        scrollSpeed: 3.8,
        hdrBoost: 1.7,
      });
      d.wakeR = ctx.trail({
        outer: PAL.eMop.dark,
        mid: PAL.eMop.mid,
        hot: PAL.eMop.core,
        scrollSpeed: 3.8,
        hdrBoost: 1.7,
      });
      if (d.wakeL) {
        _v0.set(x0 + sideX * 0.35, 0.16, z0 + sideZ * 0.35);
        d.wakeL.reset(_v0);
      }
      if (d.wakeR) {
        _v0.set(x0 - sideX * 0.35, 0.16, z0 - sideZ * 0.35);
        d.wakeR.reset(_v0);
      }

      // Origin & arrival caution-yellow foam spray beads
      d.sprayStart = ctx.burstInstanced('glint', {
        origin: { x: x0, y: 0.24, z: z0 },
        dir: { x: dirX, y: 0.35, z: dirZ },
        coneSpread: 1.4,
        delay: 0.05,
        count: 10,
        life: 0.36,
        speedMin: 2.0,
        speedMax: 4.8,
        upMin: 0.8,
        upMax: 2.2,
        gravity: 5.5,
        scaleMin: 0.14,
        scaleMax: 0.26,
        colorA: PAL.eMop.core,
        colorB: PAL.eMop.mid,
        hdr: PAL.eMop.hdr,
      });

      d.sprayEnd = ctx.burstInstanced('debris', {
        origin: { x: x1, y: 0.24, z: z1 },
        spreadRadius: 0.35,
        delay: 0.22,
        count: 12,
        life: 0.44,
        speedMin: 1.8,
        speedMax: 4.5,
        upMin: 1.4,
        upMax: 3.6,
        gravity: 9.5,
        scaleMin: 0.10,
        scaleMax: 0.19,
        colorA: PAL.eMop.core,
        colorB: PAL.eMop.mid,
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (t < 0.05) {
        d.climaxFired = false;
        d.exitFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.42, 0.14);
        k.lightWorld(x0, 0.65, z0, PAL.eMop.light, 9, 0.18);
        k.shake(0.05);
      }
      if (t >= 0.22 && !d.exitFired) {
        d.exitFired = true;
        k.lightWorld(x1, 0.65, z1, 0xbfe6ff, 8, 0.18);
      }

      const uDash = easeOutExpo(remap(t, 0.05, 0.28));
      const curX = lerp(x0, x1, uDash);
      const curZ = lerp(z0, z1, uDash);
      const dashFade = 1.0 - beats.aftermath;

      if (d.bowWave) {
        const bVis = t >= 0.04 && dashFade > 0.01;
        d.bowWave.setVisible(bVis);
        if (bVis) {
          d.bowWave.setPos(curX + dirX * 0.25, 0.04, curZ + dirZ * 0.25);
          const s = 0.72 + 0.42 * Math.sin(uDash * Math.PI);
          d.bowWave.setScale((1.35 * s) / 1.5, (0.68 * s) / 0.85, (1.10 * s) / 1.15);
          d.bowWave.setOpacity(dashFade * 0.94);
          d.bowWave.setDissolve(beats.aftermath * 0.95);
          d.bowWave.setHdr(beats.hdrMul);
          d.bowWave.setTime(t);
        }
      }

      const railLen = dist * easeOutQuad(remap(t, 0, 0.24));
      const railOp = (0.35 + 0.55 * beats.sustain + 0.3 * beats.telegraph) * dashFade;
      if (d.railL) {
        d.railL.setScale(0.28, 0.14, Math.max(0.05, railLen));
        d.railL.setOpacity(railOp);
        d.railL.setDissolve(beats.aftermath);
        d.railL.setTime(t);
      }
      if (d.railR) {
        d.railR.setScale(0.28, 0.14, Math.max(0.05, railLen));
        d.railR.setOpacity(railOp);
        d.railR.setDissolve(beats.aftermath);
        d.railR.setTime(t);
      }

      // Twin side-curling rooster-tail wakes
      const wakeOp = smoothstep(0.04, 0.08, t) * dashFade;
      const flairOut = 0.34 + 0.48 * Math.sin(uDash * Math.PI);
      const flairY = 0.18 + 0.32 * Math.sin(uDash * Math.PI);
      if (d.wakeL) {
        d.wakeL.setVisible(wakeOp > 0.01);
        if (wakeOp > 0.01) {
          if (dt <= 0) {
            _v0.set(x0 + sideX * 0.34, 0.16, z0 + sideZ * 0.34);
            d.wakeL.reset(_v0);
            for (let i = 1; i <= 7; i += 1) {
              const ui = uDash * (i / 7);
              const fo = 0.34 + 0.48 * Math.sin(ui * Math.PI);
              const fy = 0.18 + 0.32 * Math.sin(ui * Math.PI);
              _v0.set(lerp(x0, x1, ui) + sideX * fo, fy, lerp(z0, z1, ui) + sideZ * fo);
              d.wakeL.push(_v0, ctx.cameraPos, 0.34);
            }
          } else {
            _v0.set(curX + sideX * flairOut, flairY, curZ + sideZ * flairOut);
            d.wakeL.push(_v0, ctx.cameraPos, 0.34);
          }
          d.wakeL.setOpacity(wakeOp * 0.9);
          d.wakeL.setDissolve(beats.aftermath);
          d.wakeL.setTime(t);
        }
      }
      if (d.wakeR) {
        d.wakeR.setVisible(wakeOp > 0.01);
        if (wakeOp > 0.01) {
          if (dt <= 0) {
            _v0.set(x0 - sideX * 0.34, 0.16, z0 - sideZ * 0.34);
            d.wakeR.reset(_v0);
            for (let i = 1; i <= 7; i += 1) {
              const ui = uDash * (i / 7);
              const fo = 0.34 + 0.48 * Math.sin(ui * Math.PI);
              const fy = 0.18 + 0.32 * Math.sin(ui * Math.PI);
              _v0.set(lerp(x0, x1, ui) - sideX * fo, fy, lerp(z0, z1, ui) - sideZ * fo);
              d.wakeR.push(_v0, ctx.cameraPos, 0.34);
            }
          } else {
            _v0.set(curX - sideX * flairOut, flairY, curZ - sideZ * flairOut);
            d.wakeR.push(_v0, ctx.cameraPos, 0.34);
          }
          d.wakeR.setOpacity(wakeOp * 0.9);
          d.wakeR.setDissolve(beats.aftermath);
          d.wakeR.setTime(t);
        }
      }
    },
  });

  return true;
}

function castEMopWetFloorZone(k, m) {
  if (!k || !k.spawnEffect || !fin(m.x, m.y)) return false;

  const wx = m.x * S;
  const wz = m.y * S;
  const R = (m.r || 230) * S;
  const life = Math.max(0.6, (m.ms || 3000) / 1000);
  const tick = Math.max(0.2, (m.tickMs || 500) / 1000);
  const aftermathLen = 0.55;
  const tid = m.tid;

  const handle = k.spawnEffect({
    dur: life + aftermathLen,
    buildupEnd: 0.06,
    telegraphEnd: 0.08,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.16,
    sustainEnd: life,
    hdrPeak: PAL.eMop.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // Shimmering curl-flowmap Wet Floor sheet
      d.sheet = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.eMop.dark,
        mid: PAL.eMop.mid,
        inner: '#DDF4FF',
        hot: PAL.eMop.core,
        swirlTwist: 1.2,
        spinSpeed: 0.65,
        radialSpeed: -0.22,
        flowStrength: 0.22,
        hdrBoost: 1.35,
      });
      if (d.sheet) d.sheet.setPos(wx, 0.04, wz);

      // Crisp #FFF5A8 caution-sign orthogonal perimeter frame
      d.cautionFrame = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.eMop.core,
        secondary: PAL.eMop.mid,
        core: '#FFFFFF',
        spinDir: 0.0,
      });
      if (d.cautionFrame) {
        d.cautionFrame.setPos(wx, 0.06, wz);
        d.cautionFrame.setRot(-HALF_PI, 0, 0);
      }

      // Ultra-low depth-softened foam border hugging props and character ankles
      d.contactFoam = ctx.mesh('dome', 'domeHalf', {
        base: PAL.eMop.dark,
        rim: PAL.eMop.mid,
        hot: PAL.eMop.core,
        fresnelPower: 2.6,
        contactWidth: 0.65,
        hdrBoost: 1.45,
      });
      if (d.contactFoam) d.contactFoam.setPos(wx, 0.02, wz);

      // Rhythmic 500ms sim tick ripple band
      d.tickWave = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.eMop.dark,
        mid: PAL.eMop.mid,
        hot: PAL.eMop.core,
        scrollSpeed: 2.8,
        hdrBoost: 1.9,
      });
      if (d.tickWave) d.tickWave.setPos(wx, 0.08, wz);

      // Orbiting soapy floor bubbles across the 3s Wet Floor duration
      d.sudsOrbit = ctx.swarmInstanced('glint', {
        mode: 'orbit',
        origin: { x: wx, y: 0.14, z: wz },
        count: k.lite ? 6 : 10,
        life: life + 0.2,
        radius: R * 0.78,
        height: 0.22,
        speed: 1.5,
        scaleMin: 0.10,
        scaleMax: 0.19,
        colorA: PAL.eMop.core,
        colorB: PAL.eMop.mid,
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const inZone = t < life;
      const open = easeOutExpo(remap(t, 0, 0.18));
      const recede = beats.aftermath;
      const tickPhase = (t % tick) / tick;
      const tickPulse = inZone ? Math.pow(1.0 - tickPhase, 2.2) : 0.0;

      if (d.sheet) {
        const rad = R * open * (1.0 - 0.12 * recede);
        d.sheet.setScale(rad, 1.0, rad);
        d.sheet.setOpacity((0.76 + 0.16 * tickPulse) * (1.0 - recede));
        d.sheet.setDissolve(recede * 0.98);
        d.sheet.setHdr(1.25 + 0.45 * tickPulse);
        d.sheet.setTime(t);
      }

      if (d.cautionFrame) {
        const cScl = R * 2.04 * (0.85 + 0.15 * open);
        d.cautionFrame.setScale(cScl, cScl, 1.0);
        d.cautionFrame.setOpacity((0.46 + 0.34 * tickPulse) * (1.0 - recede));
        d.cautionFrame.setTime(t * 0.25);
      }

      if (d.contactFoam) {
        const rad = R * open * (1.0 - 0.08 * recede);
        d.contactFoam.setScale(rad, 0.24, rad);
        d.contactFoam.setOpacity((0.42 + 0.22 * tickPulse) * (1.0 - recede));
        d.contactFoam.setDissolve(recede);
        d.contactFoam.setTime(t);
      }

      if (d.tickWave) {
        const showWave = inZone && tickPhase < 0.72;
        d.tickWave.setVisible(showWave);
        if (showWave) {
          const wU = tickPhase / 0.72;
          const rad = R * (0.20 + 0.80 * easeOutCubic(wU));
          d.tickWave.setScale(rad, 1.8, rad);
          d.tickWave.setOpacity((1.0 - wU) * 0.85);
          d.tickWave.setDissolve(wU * 0.7);
          d.tickWave.setHdr(1.6 + 0.6 * (1.0 - wU));
          d.tickWave.setTime(t);
        }
      }
    },
    onDispose() {
      if (tid !== undefined && tid !== null && activeZones.get(tid) === handle) {
        activeZones.delete(tid);
      }
    },
  });

  registerZone(tid, handle);
  return false;
}

// =============================================================================
// 6. E (BUCKET STANCE) — Soap Bubble (Curved Refractive Dome/Wall, r 200, 700 ms)
// =============================================================================
function castEBucketBubble(k, m) {
  if (!k || !k.spawnEffect || !fin(m.x, m.y)) return false;

  const tx = m.x * S;
  const tz = m.y * S;
  const R = (m.r || 200) * S;
  const delay = Math.max(0.25, (m.delay || 700) / 1000);
  const holdLen = Math.min(0.080, delay * 0.22); // 80ms 3% apex wobble silence
  const holdStart = Math.max(0.12, delay - holdLen);
  const loftEnd = Math.min(0.14, holdStart * 0.30);
  const sid = m.sid;

  if (sid != null) {
    k.socketPos(sid, 'weapon_tip', _v0);
    k.recoil(sid, 'e', 0.35);
    k.pulseRim(sid, PAL.eBucket.light, 1.1, 0.25);
  } else {
    const me = k.me(m);
    _v0.set(me.x * S, 0.85, me.y * S);
  }
  const sx = _v0.x;
  const sy = _v0.y;
  const sz = _v0.z;

  k.spawnEffect({
    dur: delay + 0.04,
    buildupEnd: loftEnd,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.04,
    sustainEnd: delay + 0.04,
    hdrPeak: PAL.eBucket.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // Pressurized soap-film orb lofted from Tool_Bucket weapon_tip to target
      d.loftOrb = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.eBucket.dark,
        mid: PAL.eBucket.mid,
        core: PAL.eBucket.core,
        fresnelPower: 1.8,
        hdrBoost: 1.85,
      });
      if (d.loftOrb) d.loftOrb.setPos(sx, sy, sz);

      d.loftTrail = ctx.trail({
        outer: PAL.eBucket.dark,
        mid: PAL.eBucket.mid,
        hot: PAL.eBucket.core,
        scrollSpeed: 3.0,
        hdrBoost: 1.5,
      });
      if (d.loftTrail) {
        _v1.set(sx, sy, sz);
        d.loftTrail.reset(_v1);
      }

      // Outer thin-film iridescent soap hemisphere (DEPTH_FADE_GLSL glowing floor contact rim)
      d.outerDome = ctx.mesh('dome', 'energyDome', {
        base: PAL.eBucket.dark,
        rim: PAL.eBucket.mid,
        hot: PAL.eBucket.core,
        fresnelPower: 2.2,
        contactWidth: 0.70,
        hdrBoost: 1.65,
      });
      if (d.outerDome) d.outerDome.setPos(tx, 0.02, tz);

      // Inner Fresnel rainbow interference shell tightening from #7EC8FF toward hot #FFF0FC
      d.innerShell = ctx.mesh('dome', 'domeHalf', {
        base: '#203652',
        rim: PAL.eBucket.core,
        hot: '#FFFFFF',
        fresnelPower: 3.4,
        contactWidth: 0.55,
        hdrBoost: 1.8,
        additive: true,
      });
      if (d.innerShell) d.innerShell.setPos(tx, 0.04, tz);
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uLoft = remap(t, 0, loftEnd);
      const uInflate = remap(t, loftEnd * 0.55, holdStart);
      const uHold = remap(t, holdStart, delay);
      const inHold = t >= holdStart;

      // Lofted orb from weapon_tip -> bubble center
      if (d.loftOrb) {
        const showOrb = t < loftEnd + 0.03;
        d.loftOrb.setVisible(showOrb);
        if (showOrb) {
          const ox = lerp(sx, tx, uLoft);
          const oz = lerp(sz, tz, uLoft);
          const oy = lerp(sy, 0.45, uLoft) + Math.sin(uLoft * Math.PI) * 1.15;
          d.loftOrb.setPos(ox, oy, oz);
          d.loftOrb.setScale(0.24 + 0.14 * Math.sin(uLoft * Math.PI));
          d.loftOrb.setOpacity(1.0 - smoothstep(loftEnd - 0.02, loftEnd + 0.03, t));
          d.loftOrb.setTime(t);
        }
      }
      if (d.loftTrail) {
        const trailOp = 1.0 - smoothstep(loftEnd, loftEnd + 0.12, t);
        d.loftTrail.setVisible(trailOp > 0.01);
        if (trailOp > 0.01) {
          syncParabolicTrail(d.loftTrail, sx, sy, sz, tx, 0.45, tz, 1.15, uLoft, ctx.cameraPos, 0.20, dt);
          d.loftTrail.setOpacity(trailOp * 0.8);
          d.loftTrail.setTime(t);
        }
      }

      // Inflating soap hemisphere + 80ms 3% high-frequency apex wobble silence
      const inflateCurve = easeOutBack(uInflate);
      const baseRad = R * (0.14 + 0.86 * Math.min(1.02, inflateCurve));
      const wobble = inHold ? Math.sin(uHold * Math.PI * 14.0) * 0.03 : 0.0;
      const radXZ = baseRad * (1.0 - wobble * 0.5);
      const radY = baseRad * 0.88 * (1.0 + wobble);
      const popHide = 1.0 - smoothstep(delay - 0.005, delay + 0.02, t);

      if (d.outerDome) {
        const showDome = uInflate > 0.01 && popHide > 0.01;
        d.outerDome.setVisible(showDome);
        if (showDome) {
          d.outerDome.setScale(radXZ, radY, radXZ);
          d.outerDome.setRot(0, t * 0.45, 0);
          d.outerDome.setOpacity((0.35 + 0.58 * uInflate) * popHide);
          if (d.outerDome.uniforms.uFresnelPower) {
            d.outerDome.uniforms.uFresnelPower.value = lerp(2.1, 3.6, uInflate * 0.7 + uHold * 0.3);
          }
          d.outerDome.setHdr(inHold ? lerp(1.65, PAL.eBucket.hdr, uHold) : lerp(1.15, 1.75, uInflate));
          d.outerDome.setTime(t);
        }
      }

      if (d.innerShell) {
        const showInner = uInflate > 0.05 && popHide > 0.01;
        d.innerShell.setVisible(showInner);
        if (showInner) {
          d.innerShell.setScale(radXZ * 0.94, radY * 1.42, radXZ * 0.94);
          d.innerShell.setRot(0, -t * 0.85, 0);
          d.innerShell.setOpacity((0.18 + 0.52 * uInflate + 0.25 * uHold) * popHide);
          d.innerShell.setHdr(inHold ? lerp(1.9, PAL.eBucket.hdr, uHold) : 1.55);
          d.innerShell.setTime(t * 1.4);
        }
      }
    },
  });

  return false;
}

function landEBucketBubble(k, m, x, y) {
  if (!k || !k.spawnEffect) return;

  const wx = x * S;
  const wz = y * S;
  const R = (m.r || 200) * S;

  // Beat 3b — Violent bubble pop: 2-frame #FFF0FC (2.7x) iridescent flash + refractive lens ripple
  k.bloomPulse(0.48, 0.16);
  k.lightWorld(wx, 1.1, wz, PAL.eBucket.light, 13, 0.22);
  k.shake(0.10);
  triggerImpactPost(k, wx, 0.7, wz, {
    dur: 0.32,
    shockwave: 0.72,
    shockDur: 0.28,
    bubbleDistort: 0.78,
    bubbleRadius: 0.24,
    washA: PAL.eBucket.mid,
    washB: PAL.eBucket.core,
    colorWash: 0.16,
    flash: 0.30,
  });

  k.spawnEffect({
    dur: 1.10,
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.005,
    climaxEnd: 0.09,
    sustainEnd: 0.45,
    hdrPeak: PAL.eBucket.hdr,
    onInit(ctx) {
      const d = ctx.data;

      // Ripping membrane shatter dome tearing open from apex downward
      d.shatterDome = ctx.mesh('dome', 'energyDome', {
        base: PAL.eBucket.dark,
        rim: PAL.eBucket.mid,
        hot: PAL.eBucket.core,
        fresnelPower: 2.6,
        contactWidth: 0.70,
        hdrBoost: PAL.eBucket.hdr,
        additive: true,
      });
      if (d.shatterDome) d.shatterDome.setPos(wx, 0.02, wz);

      // Floor soap-film sheen hugging 200 px seam
      d.floorSheen = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.eBucket.dark,
        mid: PAL.eBucket.mid,
        inner: PAL.eBucket.core,
        hot: '#FFFFFF',
        swirlTwist: 1.6,
        spinSpeed: 0.8,
        radialSpeed: -0.45,
        flowStrength: 0.16,
        hdrBoost: 1.45,
      });
      if (d.floorSheen) d.floorSheen.setPos(wx, 0.04, wz);

      // Expanding misty suds ring puffs (depth-softened smoke billboards)
      const puffCount = k.lite ? 2 : 3;
      d.puffCount = puffCount;
      d.p0 = null;
      d.p1 = null;
      d.p2 = null;
      for (let i = 0; i < puffCount; i += 1) {
        const p = ctx.mesh('smoke', 'plane', {
          shadow: PAL.eBucket.dark,
          lit: '#DDF2FF',
          softRange: 0.85,
        });
        if (i === 0) d.p0 = p;
        else if (i === 1) d.p1 = p;
        else d.p2 = p;
      }

      // Crisp triangular membrane shatter-slices ripping outward from apex
      d.shards = ctx.burstInstanced('shard', {
        origin: { x: wx, y: R * 0.58, z: wz },
        spreadRadius: R * 0.42,
        count: 14,
        life: 0.42,
        speedMin: 2.6,
        speedMax: 6.2,
        upMin: 0.8,
        upMax: 3.2,
        gravity: 7.5,
        drag: 2.0,
        scaleMin: 0.18,
        scaleMax: 0.34,
        aspectX: 1.4,
        aspectY: 0.65,
        aspectZ: 1.1,
        colorA: PAL.eBucket.core,
        colorB: PAL.eBucket.mid,
        hdr: PAL.eBucket.hdr,
      });

      // Beat 5 — 14 seeded floating mini-suds bobbing gently upward (gravity = -1.5 => g = +1.5 upward)
      d.miniSuds = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.35, z: wz },
        spreadRadius: R * 0.72,
        delay: 0.08,
        count: 14,
        life: 0.96,
        speedMin: 0.35,
        speedMax: 1.35,
        upMin: 0.45,
        upMax: 1.35,
        gravity: -1.5,
        drag: 1.6,
        floorClamp: false,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.eBucket.core,
        colorB: PAL.eBucket.mid,
        hdr: 1.85,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      if (d.shatterDome) {
        const sU = remap(t, 0, 0.19);
        d.shatterDome.setVisible(sU < 1.0);
        if (sU < 1.0) {
          const exp = 1.0 + 0.24 * easeOutExpo(sU);
          d.shatterDome.setScale(R * exp, R * 0.88 * (1.0 - 0.18 * sU), R * exp);
          d.shatterDome.setOpacity((1.0 - sU) * 0.95);
          d.shatterDome.setDissolve(0.12 + 0.88 * sU);
          d.shatterDome.setHdr(PAL.eBucket.hdr);
          d.shatterDome.setTime(t * 2.5);
        }
      }

      if (d.floorSheen) {
        const rad = R * (0.45 + 0.58 * easeOutExpo(remap(t, 0, 0.22)));
        d.floorSheen.setScale(rad, 1.0, rad);
        d.floorSheen.setOpacity((1.0 - beats.aftermath) * 0.78);
        d.floorSheen.setDissolve(beats.aftermath * 0.98);
        d.floorSheen.setTime(t);
      }

      const puffU = remap(t, 0.02, 0.78);
      const puffOp = Math.sin(clamp01(puffU) * Math.PI) * 0.62;
      const puffR = R * (0.48 + 0.48 * easeOutCubic(puffU));
      const puffScl = 1.15 + 1.10 * puffU;
      for (let i = 0; i < d.puffCount; i += 1) {
        const p = i === 0 ? d.p0 : i === 1 ? d.p1 : d.p2;
        if (!p) continue;
        p.setVisible(puffOp > 0.01);
        if (puffOp > 0.01) {
          const ang = (i * TWO_PI) / d.puffCount + 0.5 + t * 0.35;
          p.setPos(wx + Math.cos(ang) * puffR, 0.34 + puffU * 0.45, wz + Math.sin(ang) * puffR);
          p.mesh.lookAt(ctx.cameraPos);
          p.setScale(puffScl, puffScl, 1.0);
          p.setOpacity(puffOp);
          p.setDissolve(smoothstep(0.35, 1.0, puffU));
        }
      }
    },
  });
}

// =============================================================================
// 7. R (MOP STANCE) — Mop Up (Self-Centered Zone Cyclone, r 380 px, 3500 ms)
// =============================================================================
function castRMopUp(k, m) {
  if (!k || !k.spawnEffect) return false;

  const sid = m.sid;
  const fallback = k.at(m);
  const startX = (fin(m.x) ? m.x : fallback.x) * S;
  const startZ = (fin(m.y) ? m.y : fallback.y) * S;
  const R = (m.r || 380) * S;
  const life = Math.max(1.0, (m.ms || 3500) / 1000);
  const tick = Math.max(0.25, (m.tickMs || 500) / 1000);
  const holdStart = 0.09;
  const holdEnd = 0.175; // 85ms coiled anchor-foot tension pause
  const aftermathLen = 0.80;
  const tid = m.tid;

  if (sid != null) {
    k.recoil(sid, 'r', -0.55);
    k.pulseRim(sid, PAL.rMop.light, 1.6, 0.35);
  }

  const handle = k.spawnEffect({
    dur: life + aftermathLen,
    buildupEnd: holdStart,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd: holdEnd + 0.11,
    sustainEnd: life,
    hdrPeak: PAL.rMop.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.cx = startX;
      d.cz = startZ;
      d.climaxFired = false;
      d.lastTick = -1;

      // Beat 2 — Directional counter-clockwise spin chevron dial
      d.spinDial = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.rMop.mid,
        secondary: PAL.rMop.dark,
        core: PAL.rMop.core,
        spinDir: -1.0,
      });
      if (d.spinDial) {
        d.spinDial.setPos(startX, 0.06, startZ);
        d.spinDial.setRot(-HALF_PI, 0, 0);
      }

      // Nested spiral squeegee floor grooves (2-phase curl flowmap)
      d.floorGrooves = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.rMop.dark,
        mid: PAL.rMop.mid,
        inner: '#BFEFFF',
        hot: PAL.rMop.core,
        swirlTwist: 4.2,
        spinSpeed: -2.6, // counter-clockwise cyclone
        radialSpeed: -0.30,
        flowStrength: 0.18,
        hdrBoost: 1.5,
      });
      if (d.floorGrooves) d.floorGrooves.setPos(startX, 0.04, startZ);

      // 3 stacked counter-pitched helical mop-yarn cyclone ribbons
      d.yarnHelix = ctx.mesh('ribbon', 'beamHelix', {
        outer: PAL.rMop.dark,
        mid: PAL.rMop.mid,
        hot: PAL.rMop.core,
        scrollSpeed: 5.2,
        hdrBoost: 2.35,
      });
      d.midSkirt = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.rMop.dark,
        mid: PAL.rMop.mid,
        hot: PAL.rMop.core,
        scrollSpeed: 4.4,
        hdrBoost: 2.05,
      });
      d.outerCrest = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.rMop.dark,
        mid: PAL.rMop.mid,
        hot: PAL.rMop.core,
        scrollSpeed: 3.8,
        hdrBoost: 2.15,
      });

      // Rhythmic 500ms rising white rim-foam burst crown
      d.rimBurst = ctx.mesh('solid', 'polarRing', {
        dark: PAL.rMop.dark,
        mid: PAL.rMop.mid,
        core: PAL.rMop.core,
        fresnelPower: 2.1,
        contactWidth: 0.65,
        hdrBoost: PAL.rMop.hdr,
      });
      if (d.rimBurst) d.rimBurst.setPos(startX, 0.04, startZ);

      // 18 rising cyclone mist droplets orbiting & settling cleanly
      d.mistVortex = ctx.swarmInstanced('glint', {
        mode: 'vortex',
        origin: { x: startX, y: 0.16, z: startZ },
        delay: holdEnd,
        count: k.lite ? 10 : 18,
        life: life + 0.55,
        radius: R * 0.82,
        height: 1.85,
        speed: 2.5,
        scaleMin: 0.12,
        scaleMax: 0.25,
        colorA: PAL.rMop.core,
        colorB: PAL.rMop.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Self-centered tracking of Mop's live feet socket
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'feet', _v0);
        d.cx = _v0.x;
        d.cz = _v0.z;
      }
      if (d.mistVortex) d.mistVortex.setOrigin(d.cx, 0.16, d.cz);

      // One-shot vortex ignition climax at t = 175ms (after 85ms anchor-foot hold)
      if (t < holdEnd) {
        d.climaxFired = false;
        d.lastTick = -1;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.52, 0.22);
        k.lightWorld(d.cx, 1.2, d.cz, PAL.rMop.light, 16, 0.30);
        k.shake(0.14);
        triggerImpactPost(k, d.cx, 0.6, d.cz, IMP_R_MOP);
      }

      const active = t >= holdEnd && t < life;
      const tickElapsed = Math.max(0, t - holdEnd);
      const tickIdx = active ? Math.floor(tickElapsed / tick) : -1;
      const tickPhase = active ? (tickElapsed % tick) / tick : 1.0;
      const tickPulse = active ? Math.pow(1.0 - tickPhase, 2.4) : 0.0;

      // Refresh PointLight micro-pulses (peak: 7) every 500ms tick
      if (active && tickIdx > d.lastTick) {
        d.lastTick = tickIdx;
        if (tickIdx > 0 && dt > 0) {
          k.lightWorld(d.cx, 0.9, d.cz, 0xffffff, 7, 0.16);
        }
      }

      const spinUp = easeOutExpo(remap(t, holdEnd, holdEnd + 0.22));
      const spinDown = 1.0 - beats.aftermath;
      // Analytic spin angle that accelerates cleanly then decelerates during Beat 5 unwind
      const spinT = t < life ? t : life + (t - life) * (1.0 - 0.5 * beats.aftermath);

      if (d.spinDial) {
        const dialOp = (beats.telegraph * 0.75 + beats.anticipation * 0.35) * (1.0 - 0.5 * beats.holdDip);
        d.spinDial.setVisible(dialOp > 0.01);
        if (dialOp > 0.01) {
          const s = R * 2.0 * (1.0 - 0.08 * beats.holdDip);
          d.spinDial.setPos(d.cx, 0.06, d.cz);
          d.spinDial.setScale(s, s, 1.0);
          d.spinDial.setOpacity(dialOp);
          d.spinDial.setTime(t);
        }
      }

      if (d.floorGrooves) {
        const gVis = t >= holdStart * 0.5 && spinDown > 0.01;
        d.floorGrooves.setVisible(gVis);
        if (gVis) {
          // Spiral squeegee streaks drain inward toward center during aftermath
          const rad = R * (t < holdEnd ? (0.45 - 0.12 * beats.holdDip) : (0.35 + 0.65 * spinUp) * (1.0 - 0.22 * beats.aftermath));
          d.floorGrooves.setPos(d.cx, 0.04, d.cz);
          d.floorGrooves.setScale(rad, 1.0, rad);
          d.floorGrooves.setOpacity((t < holdEnd ? 0.35 : 0.84 + 0.14 * tickPulse) * spinDown);
          d.floorGrooves.setDissolve(beats.aftermath * 0.98);
          d.floorGrooves.setHdr(t < holdEnd ? 1.0 : lerp(1.35, PAL.rMop.hdr, beats.climax + tickPulse * 0.35));
          d.floorGrooves.setTime(spinT);
        }
      }

      // 1. Inner vertical helical yarn vortex
      if (d.yarnHelix) {
        const vis = t >= holdEnd && spinDown > 0.01;
        d.yarnHelix.setVisible(vis);
        if (vis) {
          const radScale = (R * (0.42 + 0.14 * beats.aftermath) * spinUp) / 0.30;
          const h = (2.15 + 0.35 * tickPulse) * spinUp * (0.35 + 0.65 * spinDown);
          d.yarnHelix.setPos(d.cx, 0.08, d.cz);
          d.yarnHelix.setRot(-HALF_PI, 0, spinT * 7.5);
          d.yarnHelix.setScale(radScale, radScale, h);
          d.yarnHelix.setOpacity(spinDown * 0.92);
          d.yarnHelix.setDissolve(beats.aftermath * 0.95);
          d.yarnHelix.setHdr(lerp(1.75, PAL.rMop.hdr, beats.climax + tickPulse * 0.3));
          d.yarnHelix.setTime(spinT);
        }
      }

      // 2. Mid counter-pitched sweeping yarn-water skirt
      if (d.midSkirt) {
        const vis = t >= holdEnd && spinDown > 0.01;
        d.midSkirt.setVisible(vis);
        if (vis) {
          const rad = R * (0.68 + 0.16 * beats.aftermath) * spinUp;
          d.midSkirt.setPos(d.cx, 0.56 + 0.18 * tickPulse, d.cz);
          d.midSkirt.setRot(0.18, -spinT * 6.2, -0.14);
          d.midSkirt.setScale(rad, 0.92, rad);
          d.midSkirt.setOpacity(spinDown * 0.88);
          d.midSkirt.setDissolve(beats.aftermath * 0.95);
          d.midSkirt.setHdr(lerp(1.55, PAL.rMop.hdr, beats.climax + tickPulse * 0.3));
          d.midSkirt.setTime(spinT);
        }
      }

      // 3. Outer foaming rim-crest band
      if (d.outerCrest) {
        const vis = t >= holdEnd && spinDown > 0.01;
        d.outerCrest.setVisible(vis);
        if (vis) {
          const rad = R * (0.94 + 0.12 * beats.aftermath) * spinUp;
          d.outerCrest.setPos(d.cx, 0.24 + 0.12 * tickPulse, d.cz);
          d.outerCrest.setRot(-0.10, spinT * 5.4 + 2.1, 0.08);
          d.outerCrest.setScale(rad, 0.72, rad);
          d.outerCrest.setOpacity(spinDown * (0.72 + 0.26 * tickPulse));
          d.outerCrest.setDissolve(beats.aftermath * 0.95);
          d.outerCrest.setHdr(lerp(1.65, PAL.rMop.hdr, beats.climax + tickPulse * 0.45));
          d.outerCrest.setTime(spinT);
        }
      }

      // Rhythmic 500ms rising white rim-foam burst around r = 380 px
      if (d.rimBurst) {
        const showBurst = active && tickPhase < 0.55;
        d.rimBurst.setVisible(showBurst);
        if (showBurst) {
          const bU = tickPhase / 0.55;
          const rad = R * (0.58 + 0.44 * easeOutExpo(bU));
          const h = Math.sin(bU * Math.PI) * 0.95;
          d.rimBurst.setPos(d.cx, 0.04, d.cz);
          d.rimBurst.setRot(0, -spinT * 3.0, 0);
          d.rimBurst.setScale(rad, Math.max(0.8, h / 0.05), rad);
          d.rimBurst.setOpacity((1.0 - bU) * 0.88);
          d.rimBurst.setDissolve(bU * 0.85);
          d.rimBurst.setHdr(lerp(1.8, PAL.rMop.hdr, 1.0 - bU));
          d.rimBurst.setTime(spinT);
        }
      }
    },
    onDispose() {
      if (tid !== undefined && tid !== null && activeZones.get(tid) === handle) {
        activeZones.delete(tid);
      }
    },
  });

  registerZone(tid, handle);
  return false;
}

// =============================================================================
// 8. R (BUCKET STANCE) — Flood (Targeted Tidal Deluge, 900 px, r 420 px, 4500 ms)
// =============================================================================
function castRBucketFlood(k, m) {
  if (!k || !k.spawnEffect || !fin(m.x, m.y)) return false;

  const wx = m.x * S;
  const wz = m.y * S;
  const R = (m.r || 420) * S;
  const life = Math.max(1.2, (m.ms || 4500) / 1000);
  const tick = Math.max(0.25, (m.tickMs || 500) / 1000);
  const holdStart = 0.13;
  const holdEnd = 0.225; // 95ms overhead dump pause
  const aftermathLen = 1.00;
  const sid = m.sid;
  const tid = m.tid;

  if (sid != null) {
    k.recoil(sid, 'r', 0.6);
    k.pulseRim(sid, PAL.rBucket.light, 1.8, 0.35);
  }

  const handle = k.spawnEffect({
    dur: life + aftermathLen,
    buildupEnd: holdStart,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd: holdEnd + 0.12,
    sustainEnd: life,
    hdrPeak: PAL.rBucket.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.lastTick = -1;

      // 3 industrial floor-drain grate sigils stamping near zone center (1 on lite)
      const grateCount = k.lite ? 1 : 3;
      d.grateCount = grateCount;
      d.g0 = null;
      d.g1 = null;
      d.g2 = null;
      const gRad = R * 0.36;
      for (let i = 0; i < grateCount; i += 1) {
        const g = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.rBucket.mid,
          secondary: PAL.rBucket.dark,
          core: PAL.rBucket.core,
          spinDir: 0.0,
        });
        if (g) {
          const ang = (i * TWO_PI) / 3.0 + 0.52;
          const ox = grateCount === 1 ? wx : wx + Math.cos(ang) * gRad;
          const oz = grateCount === 1 ? wz : wz + Math.sin(ang) * gRad;
          g.setPos(ox, 0.06, oz);
          g.setRot(-HALF_PI, 0, ang);
          g.setScale(R * 0.52, R * 0.52, 1.0);
        }
        if (i === 0) d.g0 = g;
        else if (i === 1) d.g1 = g;
        else d.g2 = g;
      }

      // Sweeping ground flood sheet advancing outward in layered dark -> cyan -> white foam bands
      d.floodSheet = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.rBucket.dark,
        mid: PAL.rBucket.mid,
        inner: '#9CF5FF',
        hot: PAL.rBucket.core,
        swirlTwist: 1.8,
        spinSpeed: 0.85,
        radialSpeed: -0.78, // outward rolling tidal bands
        flowStrength: 0.24,
        hdrBoost: 1.65,
      });
      if (d.floodSheet) d.floodSheet.setPos(wx, 0.04, wz);

      // Multi-tier sculpted cresting floodwall ledges rolling outward (3 desktop, 2 lite)
      const waveCount = k.lite ? 2 : 3;
      d.waveCount = waveCount;
      d.w0 = null;
      d.w1 = null;
      d.w2 = null;
      for (let i = 0; i < waveCount; i += 1) {
        const w = ctx.mesh('solid', 'waveCrest', {
          dark: PAL.rBucket.dark,
          mid: PAL.rBucket.mid,
          core: PAL.rBucket.core,
          fresnelPower: 2.0,
          contactWidth: 0.72,
          hdrBoost: 2.25,
        });
        if (i === 0) d.w0 = w;
        else if (i === 1) d.w1 = w;
        else d.w2 = w;
      }

      // Low depth-softened contact-foam dome wrapping cleanly around enemies and office props
      d.contactRim = ctx.mesh('dome', 'domeHalf', {
        base: PAL.rBucket.dark,
        rim: PAL.rBucket.mid,
        hot: PAL.rBucket.core,
        fresnelPower: 2.4,
        contactWidth: 0.80,
        hdrBoost: 1.9,
      });
      if (d.contactRim) d.contactRim.setPos(wx, 0.02, wz);

      // Rising vertical scalding steam plumes triggered on each 500ms tick (3 desktop, 2 lite)
      const steamCount = k.lite ? 2 : 3;
      d.steamCount = steamCount;
      d.s0 = null;
      d.s1 = null;
      d.s2 = null;
      for (let i = 0; i < steamCount; i += 1) {
        const sm = ctx.mesh('smoke', 'plane', {
          shadow: '#15394D',
          lit: '#E6FCFF',
          softRange: 0.90,
        });
        if (i === 0) d.s0 = sm;
        else if (i === 1) d.s1 = sm;
        else d.s2 = sm;
      }

      // Rising scalding mist sparkles across the flood
      d.steamMist = ctx.swarmInstanced('glint', {
        mode: 'vortex',
        origin: { x: wx, y: 0.18, z: wz },
        delay: holdEnd,
        count: k.lite ? 10 : 16,
        life: life + 0.75,
        radius: R * 0.86,
        height: 2.1,
        speed: 1.6,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.rBucket.core,
        colorB: PAL.rBucket.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // One-shot deluge climax at t = 225ms (after 95ms overhead dump pause)
      if (t < holdEnd) {
        d.climaxFired = false;
        d.lastTick = -1;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.55, 0.24);
        k.lightWorld(wx, 1.4, wz, PAL.rBucket.light, 20, 0.36);
        k.shake(0.18);
        triggerImpactPost(k, wx, 0.55, wz, IMP_R_BUCKET);
      }

      const active = t >= holdEnd && t < life;
      const tickElapsed = Math.max(0, t - holdEnd);
      const tickIdx = active ? Math.floor(tickElapsed / tick) : -1;
      const tickPhase = active ? (tickElapsed % tick) / tick : 1.0;
      const tickPulse = active ? Math.pow(1.0 - tickPhase, 2.2) : 0.0;

      if (active && tickIdx > d.lastTick) {
        d.lastTick = tickIdx;
        if (tickIdx > 0 && dt > 0) {
          k.lightWorld(wx, 1.0, wz, PAL.rBucket.light, 8, 0.18);
        }
      }

      const delugeOpen = easeOutExpo(remap(t, holdEnd, holdEnd + 0.32));
      const drain = beats.aftermath; // 0 -> 1 over 1000ms Beat 5 aftermath

      // 3 floor-drain grates: stamp in during Beat 2, glow brighter as water drains back in Beat 5
      for (let i = 0; i < d.grateCount; i += 1) {
        const g = i === 0 ? d.g0 : i === 1 ? d.g1 : d.g2;
        if (!g) continue;
        const gIn = smoothstep(0.0, 0.14, t);
        const gOut = 1.0 - smoothstep(0.72, 1.0, drain);
        const drainGlow = drain > 0.01 ? 0.55 + 0.45 * Math.sin(drain * Math.PI) : 0.45;
        const op = gIn * gOut * (t < holdEnd ? (0.85 - 0.35 * beats.holdDip) : drainGlow);
        g.setVisible(op > 0.01);
        if (op > 0.01) {
          g.setOpacity(op);
          g.setTime(t * (drain > 0.01 ? 1.8 : 0.4));
        }
      }

      // Sweeping flood sheet: advances outward during sustain, reverses inward into floor grates in Beat 5
      if (d.floodSheet) {
        const vis = t >= holdEnd && drain < 0.99;
        d.floodSheet.setVisible(vis);
        if (vis) {
          const rad = R * delugeOpen * (1.0 - 0.32 * drain);
          d.floodSheet.setScale(rad, 1.0, rad);
          d.floodSheet.setOpacity((0.88 + 0.12 * tickPulse) * (1.0 - drain));
          d.floodSheet.setDissolve(drain * 0.98);
          if (d.floodSheet.uniforms.uRadialSpeed) {
            d.floodSheet.uniforms.uRadialSpeed.value = drain > 0.01 ? 0.95 : -0.78;
          }
          if (d.floodSheet.uniforms.uSwirlTwist) {
            d.floodSheet.uniforms.uSwirlTwist.value = lerp(1.8, 3.8, drain);
          }
          d.floodSheet.setHdr(lerp(1.5, PAL.rBucket.hdr, beats.climax + tickPulse * 0.25));
          d.floodSheet.setTime(t);
        }
      }

      // Multi-tier cresting floodwall ledges rolling outward across 4500ms, receding in Beat 5
      for (let i = 0; i < d.waveCount; i += 1) {
        const w = i === 0 ? d.w0 : i === 1 ? d.w1 : d.w2;
        if (!w) continue;
        const vis = t >= holdEnd && drain < 0.92;
        w.setVisible(vis);
        if (vis) {
          const phase = ((tickElapsed * 0.72) + i / d.waveCount) % 1.0;
          const ang = (i * TWO_PI) / d.waveCount + t * 0.42;
          const roll = drain > 0.01 ? lerp(0.72, 0.15, drain) : lerp(0.24, 0.88, easeOutCubic(phase));
          const distR = R * roll * delugeOpen;
          const crestEnv = drain > 0.01 ? (1.0 - drain) : Math.sin(phase * Math.PI);
          const wYaw = Math.atan2(Math.cos(ang), Math.sin(ang));
          w.setPos(wx + Math.cos(ang) * distR, 0.04, wz + Math.sin(ang) * distR);
          w.setRot(0, wYaw, 0);
          const wWidth = R * (0.72 + 0.35 * roll);
          const wHeight = (0.85 + 0.38 * beats.climax + 0.22 * tickPulse) * (0.35 + 0.65 * crestEnv);
          w.setScale(wWidth / 1.5, wHeight / 0.85, (R * 0.42) / 1.15);
          w.setOpacity(crestEnv * (1.0 - drain) * 0.92);
          w.setDissolve(drain * 0.9 + (1.0 - crestEnv) * 0.35);
          w.setHdr(lerp(1.75, PAL.rBucket.hdr, beats.climax + tickPulse * 0.35));
          w.setTime(t);
        }
      }

      // Outer contact-foam rim (DEPTH_FADE_GLSL seam around enemies & props)
      if (d.contactRim) {
        const vis = t >= holdEnd && drain < 0.96;
        d.contactRim.setVisible(vis);
        if (vis) {
          const rad = R * delugeOpen * (1.0 - 0.28 * drain);
          d.contactRim.setScale(rad, (0.48 + 0.24 * beats.climax + 0.12 * tickPulse) * (1.0 - drain), rad);
          d.contactRim.setOpacity((0.68 + 0.24 * tickPulse) * (1.0 - drain));
          d.contactRim.setDissolve(drain * 0.95);
          d.contactRim.setHdr(lerp(1.5, PAL.rBucket.hdr, beats.climax));
          d.contactRim.setTime(t);
        }
      }

      // Rising vertical scalding steam plumes cycling on every 500ms tick
      for (let i = 0; i < d.steamCount; i += 1) {
        const sm = i === 0 ? d.s0 : i === 1 ? d.s1 : d.s2;
        if (!sm) continue;
        const vis = t >= holdEnd && drain < 0.98;
        sm.setVisible(vis);
        if (vis) {
          const cycle = ((tickElapsed / (tick * 1.6)) + i / d.steamCount) % 1.0;
          const ang = (i * TWO_PI) / d.steamCount + Math.floor((tickElapsed / (tick * 1.6)) + i / d.steamCount) * 1.1;
          const rad = R * (0.28 + 0.42 * ((i + 1) / (d.steamCount + 1)));
          const riseY = 0.42 + cycle * 2.15 + drain * 0.9;
          const env = Math.sin(cycle * Math.PI) * (1.0 - drain * 0.85);
          const sSize = 1.35 + cycle * 1.25;
          sm.setPos(wx + Math.cos(ang) * rad, riseY, wz + Math.sin(ang) * rad);
          sm.mesh.lookAt(ctx.cameraPos);
          sm.setScale(sSize, sSize * 1.25, 1.0);
          sm.setOpacity(env * 0.52);
          sm.setDissolve(smoothstep(0.45, 1.0, cycle) * 0.85 + drain * 0.5);
        }
      }
    },
    onDispose() {
      if (tid !== undefined && tid !== null && activeZones.get(tid) === handle) {
        activeZones.delete(tid);
      }
    },
  });

  registerZone(tid, handle);
  return false;
}

// =============================================================================
// EXPORT CONTRACT
// =============================================================================
export default {
  atk: {
    upgraded: true,
    topology: 'Cresting Wave',
    speed: 1550,
    fire: fireBasicAttack,
    hit: hitBasicAttack,
  },
  q: {
    upgraded: true,
    topology: 'Angular Cone',
    stanceTopologies: { mop: 'Angular Cone', bucket: 'Cresting Wave' },
    cast(k, m) {
      if (!m) return false;
      return isBucketQ(k, m) ? castQBucketToss(k, m) : castQMopSweep(k, m);
    },
    land(k, m, x, y) {
      if (!m) return;
      if (isBucketQ(k, m)) landQBucketToss(k, m, x, y);
      else landQMopSweep(k, m, x, y);
    },
  },
  w: {
    upgraded: true,
    topology: 'Cresting Wave',
    cast(k, m) {
      if (!m) return false;
      return castWSwitchGear(k, m);
    },
  },
  e: {
    upgraded: true,
    topology: 'Cresting Wave',
    stanceTopologies: { mop: 'Cresting Wave', bucket: 'Curved Refractive Dome/Wall' },
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'trapEnd') {
        endZoneByTid(m.tid);
        return false;
      }
      if (isBucketE(k, m)) return castEBucketBubble(k, m);
      if (m.k === 'zone') return castEMopWetFloorZone(k, m);
      return castEMopDash(k, m);
    },
    land(k, m, x, y) {
      if (!m) return;
      if (isBucketE(k, m)) landEBucketBubble(k, m, x, y);
    },
  },
  r: {
    upgraded: true,
    topology: 'Cresting Wave',
    stanceTopologies: { mop: 'Cresting Wave', bucket: 'Cresting Wave' },
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'trapEnd') {
        endZoneByTid(m.tid);
        return false;
      }
      return isBucketR(k, m) ? castRBucketFlood(k, m) : castRMopUp(k, m);
    },
  },
};

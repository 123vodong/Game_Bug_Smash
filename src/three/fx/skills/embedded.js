/**
 * Three.js AAA 3D VFX Module — Volt (`embedded`, "the Embedded Engineer").
 *
 * Implements locked 3D silhouettes, programmer-office hardware-bench motifs,
 * 3-value HDR selective-bloom palettes (hot cores > 1.05), 5-beat choreography
 * (50-110ms pre-impact hold + climax), depth-softened shaders, and socket anchors:
 *  - AA: Stepped Fractal Arcs — Jagged cyan solder-arc bolt + 4 cooling tin beads
 *  - Q : Architectural Drop   — PCB-chassis hex-turret drop + 100-heat overheat blast
 *  - W : Stepped Fractal Arcs — Synchronized 24fps amber overclock links + white-hot fins
 *  - E : Cresting Wave        — Pressurized nitrogen louver mist annulus (strict 110-260px)
 *  - R : Fault-Line Rupture   — Heat-scaled PCB fault-line detonations + inter-turret arcs
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInQuad,
  easeOutBack,
  easeOutExpo,
  lerp,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Buffers
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _impPos = new THREE.Vector3();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _lOpts = {
  seed: 1,
  jitter: 0.25,
  widthStart: 0.12,
  widthEnd: 0.04,
  archY: 0,
};

// Fixed-size turret & simultaneous-detonation trackers (zero dynamic heap churn)
const MAX_TRACKED_TURRETS = 6;
const _turrets = [];
for (let i = 0; i < MAX_TRACKED_TURRETS; i += 1) {
  _turrets.push({ active: false, sid: '', oid: '', x: 0, y: 0, bornAt: 0, heat: 0 });
}
let _turretSeq = 0;

const MAX_RECENT_R = 4;
const _recentR = [];
for (let i = 0; i < MAX_RECENT_R; i += 1) {
  _recentR.push({ sid: '', oid: '', x: 0, y: 0, at: -99 });
}
let _recentRIdx = 0;

const _candX = new Float32Array(4);
const _candY = new Float32Array(4);

// Batch cue throttles so 3 simultaneous turrets never triple-trigger camera/post FX
let _lastECueAt = -99;
let _lastRCueAt = -99;

function nowSec() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now() * 0.001;
  }
  return Date.now() * 0.001;
}

function hashSeed(x, y, salt) {
  const xi = Math.round((fin(x) ? x : 0) * 13);
  const yi = Math.round((fin(y) ? y : 0) * 17);
  return ((xi * 73856093) ^ (yi * 19349663) ^ ((salt | 0) * 83492791)) | 0;
}

function trackTurret(sid, oid, x, y) {
  if (!fin(x, y)) return;
  const now = nowSec();
  const keySid = sid || '';
  const keyOid = oid || '';
  let freeIdx = -1;
  let oldestIdx = 0;
  let oldestTime = Infinity;
  let sameSidCount = 0;
  let oldestSameIdx = -1;
  let oldestSameTime = Infinity;

  for (let i = 0; i < MAX_TRACKED_TURRETS; i += 1) {
    const rec = _turrets[i];
    if (rec.active && now - rec.bornAt > 22.0) rec.active = false;
    if (rec.active && keyOid && rec.oid === keyOid) {
      rec.x = x;
      rec.y = y;
      rec.bornAt = now;
      return;
    }
    if (!rec.active) {
      if (freeIdx < 0) freeIdx = i;
    } else {
      if (rec.bornAt < oldestTime) {
        oldestTime = rec.bornAt;
        oldestIdx = i;
      }
      if (rec.sid === keySid) {
        sameSidCount += 1;
        if (rec.bornAt < oldestSameTime) {
          oldestSameTime = rec.bornAt;
          oldestSameIdx = i;
        }
      }
    }
  }

  // Enforce Volt maxActive: 3 turrets per caster by replacing the oldest entry
  let targetIdx = freeIdx;
  if (sameSidCount >= 3 && oldestSameIdx >= 0) {
    targetIdx = oldestSameIdx;
  } else if (targetIdx < 0) {
    targetIdx = oldestIdx;
  }

  _turretSeq += 1;
  const slot = _turrets[targetIdx];
  slot.active = true;
  slot.sid = keySid;
  slot.oid = keyOid || ('tur_' + _turretSeq);
  slot.x = x;
  slot.y = y;
  slot.bornAt = now;
  slot.heat = 0;
}

function untrackTurret(oid, x, y) {
  for (let i = 0; i < MAX_TRACKED_TURRETS; i += 1) {
    const rec = _turrets[i];
    if (!rec.active) continue;
    if (oid && rec.oid === oid) {
      rec.active = false;
      return;
    }
    if (fin(x, y) && Math.hypot(rec.x - x, rec.y - y) < 42) {
      rec.active = false;
    }
  }
}

function collectLiveTurrets(k, m, outX, outY, maxCount) {
  let count = 0;
  if (m && Array.isArray(m.turrets)) {
    for (let i = 0; i < m.turrets.length && count < maxCount; i += 1) {
      const t = m.turrets[i];
      if (t && fin(t.x, t.y)) {
        outX[count] = t.x;
        outY[count] = t.y;
        count += 1;
      }
    }
    return count;
  }
  const now = nowSec();
  const sid = (m && m.sid) || '';
  for (let i = 0; i < MAX_TRACKED_TURRETS && count < maxCount; i += 1) {
    const rec = _turrets[i];
    if (!rec.active) continue;
    if (now - rec.bornAt > 20.5) {
      rec.active = false;
      continue;
    }
    if (sid && rec.sid && rec.sid !== sid) continue;
    const liveEnt = rec.oid && typeof k.ent === 'function' ? k.ent(rec.oid) : null;
    if (liveEnt) {
      if (liveEnt.alive === false) {
        rec.active = false;
        continue;
      }
      if (fin(liveEnt.x, liveEnt.y)) {
        rec.x = liveEnt.x;
        rec.y = liveEnt.y;
      }
    }
    outX[count] = rec.x;
    outY[count] = rec.y;
    count += 1;
  }
  return count;
}

function collectNearbyBurstTargets(k, m, x, y, outX, outY, maxCount) {
  let count = 0;
  const now = nowSec();
  const sid = (m && m.sid) || '';
  const maxRange = 700;

  // 1. Recent simultaneous R detonations within 0.25s and 700px
  for (let i = 0; i < MAX_RECENT_R && count < maxCount; i += 1) {
    const r = _recentR[i];
    if (now - r.at > 0.28) continue;
    if (sid && r.sid && r.sid !== sid) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d > 25 && d <= maxRange) {
      outX[count] = r.x;
      outY[count] = r.y;
      count += 1;
    }
  }

  // 2. Remaining tracked turrets within 700px (before their R packets arrive)
  for (let i = 0; i < MAX_TRACKED_TURRETS && count < maxCount; i += 1) {
    const rec = _turrets[i];
    if (!rec.active || now - rec.bornAt > 20.5) continue;
    if (sid && rec.sid && rec.sid !== sid) continue;
    const d = Math.hypot(rec.x - x, rec.y - y);
    if (d <= 25 || d > maxRange) continue;
    let dup = false;
    for (let j = 0; j < count; j += 1) {
      if (Math.hypot(outX[j] - rec.x, outY[j] - rec.y) < 35) {
        dup = true;
        break;
      }
    }
    if (!dup) {
      outX[count] = rec.x;
      outY[count] = rec.y;
      count += 1;
    }
  }
  return count;
}

function recordRDetonation(sid, oid, x, y) {
  const slot = _recentR[_recentRIdx];
  _recentRIdx = (_recentRIdx + 1) % MAX_RECENT_R;
  slot.sid = sid || '';
  slot.oid = oid || '';
  slot.x = x;
  slot.y = y;
  slot.at = nowSec();
}

function readTurretHeatPct(m) {
  if (m && fin(m.turretHeat)) {
    return Math.max(0, Math.min(100, m.turretHeat));
  }
  if (m && m.oid && typeof window !== 'undefined' && window.__threeObjHeat) {
    const h = window.__threeObjHeat.get(m.oid);
    if (fin(h)) return Math.max(0, Math.min(100, h * 10));
  }
  return 50;
}

function mixHex(hexA, hexB, t) {
  _colA.set(hexA);
  _colB.set(hexB);
  _colA.lerp(_colB, clamp01(t));
  return '#' + _colA.getHexString();
}

// ---------------------------------------------------------------------------
// AA — Basic Attack: Stepped Fractal Arcs (Jagged Cyan Solder-Arc Bolt)
// Palette: #062830 (Dark) / #00BCD4 (Mid) / #E0FFFF (Hot Core 2.1x)
// ---------------------------------------------------------------------------
const atk = {
  upgraded: true,
  speed: 1900,
  topology: 'Stepped Fractal Arcs',

  fire(k, a, fromPos, toPos) {
    if (!k || !k.spawnEffect || !fromPos || !toPos) return;
    const fx = fromPos.x;
    const fy = fromPos.y;
    const fz = fromPos.z;
    const tx = toPos.x;
    const ty = toPos.y;
    const tz = toPos.z;
    const distW = Math.hypot(tx - fx, ty - fy, tz - fz);

    if (a && a.f != null) {
      k.recoil(a.f, 'atk', -0.18);
      k.pulseRim(a.f, 0x00bcd4, 0.9, 0.14);
    }

    const chargeDur = 0.03; // 30ms capacitor charge wind-up
    const travelDur = Math.min(0.30, Math.max(0.055, distW / 19.0));
    const totalDur = chargeDur + travelDur + 0.085;
    const seed = hashSeed(fx * 100 + tx * 50, fz * 100 + tz * 50, 101);
    const lite = !!k.lite;

    k.spawnEffect({
      dur: totalDur,
      seed,
      buildupEnd: chargeDur,
      telegraphEnd: chargeDur,
      holdStart: 0,
      holdEnd: chargeDur,
      climaxEnd: chargeDur + 0.045,
      sustainEnd: chargeDur + travelDur,
      hdrPeak: 2.1,
      onInit(ctx) {
        const d = ctx.data;
        d.fx = fx;
        d.fy = fy;
        d.fz = fz;
        d.tx = tx;
        d.ty = ty;
        d.tz = tz;
        d.distW = Math.max(0.25, distW);
        d.chargeDur = chargeDur;
        d.travelDur = travelDur;
        d.seed = seed;

        // Solder-tip capacitor bead that brightens during 30ms charge, then leads the arc
        d.tipBead = ctx.mesh('solid', 'icosahedron', {
          dark: '#062830',
          mid: '#00BCD4',
          core: '#E0FFFF',
          fresnelPower: 1.6,
          hdrBoost: 2.1,
          additive: true,
        });

        // Quantized 24fps jagged cyan solder-arc core
        d.arcCore = ctx.lightning({
          outer: '#062830',
          mid: '#00BCD4',
          hot: '#E0FFFF',
          scrollSpeed: 6.5,
          hdrBoost: 2.1,
          additive: true,
        });

        // Dark contrast silhouette backing so cyan arc reads clearly over bright floor tiles
        d.arcBack = lite ? null : ctx.lightning({
          outer: '#062830',
          mid: '#062830',
          hot: '#00BCD4',
          scrollSpeed: 3.5,
          hdrBoost: 0.85,
          additive: false,
        });

        // Tiny tin-spark flecks peeling off the soldering probe
        d.flecks = ctx.burstInstanced('glint', {
          origin: { x: fx, y: fy, z: fz },
          count: lite ? 3 : 5,
          delay: chargeDur,
          life: 0.18,
          speedMin: 0.9,
          speedMax: 2.4,
          upMin: 0.4,
          upMax: 1.5,
          gravity: 6.0,
          drag: 2.4,
          scaleMin: 0.05,
          scaleMax: 0.11,
          colorA: '#E0FFFF',
          colorB: '#00BCD4',
          hdr: 2.0,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const { tipBead, arcCore, arcBack } = d;

        if (t < d.chargeDur) {
          const uC = remap(t, 0, d.chargeDur);
          if (tipBead) {
            tipBead.setVisible(true).setPos(d.fx, d.fy, d.fz);
            tipBead.setScale(lerp(0.04, 0.125, easeOutExpo(uC)));
            tipBead.setOpacity(0.55 + 0.45 * uC).setHdr(lerp(1.2, 2.1, uC)).setTime(t);
          }
          if (arcCore) arcCore.setVisible(false);
          if (arcBack) arcBack.setVisible(false);
          return;
        }

        const flightT = t - d.chargeDur;
        const uHead = clamp01(flightT / d.travelDur);
        const tailFrac = Math.min(0.46, 1.35 / d.distW);
        const uTail = clamp01(uHead - tailFrac);
        const fadeOut = 1.0 - smoothstep(d.travelDur, d.travelDur + 0.085, flightT);

        // Compute jagged bolt segment endpoints without heap allocations
        const liftHead = Math.sin(uHead * Math.PI) * 0.09;
        const liftTail = Math.sin(uTail * Math.PI) * 0.09;
        _v0.set(
          lerp(d.fx, d.tx, uTail),
          lerp(d.fy, d.ty, uTail) + liftTail,
          lerp(d.fz, d.tz, uTail),
        );
        _v1.set(
          lerp(d.fx, d.tx, uHead),
          lerp(d.fy, d.ty, uHead) + liftHead,
          lerp(d.fz, d.tz, uHead),
        );

        if (tipBead) {
          tipBead.setVisible(fadeOut > 0.02);
          tipBead.setPos(_v1.x, _v1.y, _v1.z);
          tipBead.setScale(0.11 * fadeOut);
          tipBead.setOpacity(fadeOut).setHdr(2.1 * fadeOut).setTime(t);
        }

        // Quantized 24fps stepped fractal jitter
        const stepSeed = d.seed + Math.floor(t * 24) * 97;
        if (arcBack) {
          _lOpts.seed = stepSeed;
          _lOpts.jitter = 0.14;
          _lOpts.widthStart = 0.16;
          _lOpts.widthEnd = 0.08;
          _lOpts.archY = 0.04;
          arcBack.update(_v0, _v1, _lOpts);
          arcBack.setOpacity(0.85 * fadeOut).setTime(t);
        }
        if (arcCore) {
          _lOpts.seed = stepSeed;
          _lOpts.jitter = 0.14;
          _lOpts.widthStart = 0.095;
          _lOpts.widthEnd = 0.045;
          _lOpts.archY = 0.04;
          arcCore.update(_v0, _v1, _lOpts);
          arcCore.setOpacity(fadeOut).setHdr(2.1).setTime(t);
        }
      },
    });

    return chargeDur + travelDur;
  },

  hit(k, a, hitPos) {
    if (!k || !k.spawnEffect || !hitPos) return;
    const hx = hitPos.x;
    const hy = hitPos.y;
    const hz = hitPos.z;
    const lite = !!k.lite;
    const seed = hashSeed(hx * 100, hz * 100, 109);

    k.lightWorld(hx, hy + 0.25, hz, 0x00bcd4, 5, 0.11);

    k.spawnEffect({
      dur: 0.34,
      seed,
      buildupEnd: 0.01,
      telegraphEnd: 0.01,
      holdStart: 0,
      holdEnd: 0.015,
      climaxEnd: 0.085,
      sustainEnd: 0.16,
      hdrPeak: 2.1,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx;
        d.hy = hy;
        d.hz = hz;

        // Sharp cyan solder-spark pop oscilloscope flash
        d.pop = ctx.mesh('sigil', 'plane', {
          style: 3,
          primary: '#00BCD4',
          secondary: '#062830',
          core: '#E0FFFF',
          spinDir: 2.2,
        });

        // 4 seeded cooling tin-solder beads falling under gravity (-6)
        d.beads = ctx.burstInstanced('debris', {
          origin: { x: hx, y: hy, z: hz },
          count: 4,
          delay: 0,
          life: 0.32,
          speedMin: 1.3,
          speedMax: 3.1,
          upMin: 1.1,
          upMax: 2.5,
          gravity: 6.0,
          drag: 1.4,
          floorClamp: true,
          scaleMin: 0.08,
          scaleMax: 0.14,
          colorA: '#E0FFFF',
          colorB: '#00BCD4',
          hdr: 1.85,
        });

        d.sparks = ctx.burstInstanced('glint', {
          origin: { x: hx, y: hy, z: hz },
          count: lite ? 4 : 7,
          delay: 0,
          life: 0.22,
          speedMin: 2.2,
          speedMax: 4.8,
          upMin: 0.8,
          upMax: 2.4,
          gravity: 4.2,
          drag: 2.2,
          scaleMin: 0.08,
          scaleMax: 0.16,
          colorA: '#E0FFFF',
          colorB: '#00BCD4',
          hdr: 2.1,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        if (d.pop) {
          const popEnv = 1.0 - smoothstep(0.03, 0.16, t);
          d.pop.setVisible(popEnv > 0.01);
          d.pop.setPos(d.hx, d.hy, d.hz);
          d.pop.mesh.lookAt(ctx.cameraPos);
          d.pop.setScale(lerp(0.28, 0.78, easeOutExpo(remap(t, 0, 0.11))));
          d.pop.setOpacity(popEnv * 1.15).setTime(t);
        }
      },
    });
  },
};

// ---------------------------------------------------------------------------
// Q — Deploy Turret (`Architectural Drop`) & 100-Heat Overheat Blast
// Palette: #082933 (Dark) / #00E5FF (Mid) / #FF944D (Hot Core 2.6x)
// ---------------------------------------------------------------------------
function spawnTurretDeploy(k, m) {
  if (!k || !k.spawnEffect) return;
  const p = k.at(m);
  const tx = p.x;
  const ty = p.y;
  const wx = tx * S;
  const wz = ty * S;
  const padR = Math.max(0.34, (m.r || 34) * S);
  const fireRange = 5.2; // 520 px authoritative turret firing range
  const lite = !!k.lite;

  trackTurret(m.sid, m.oid, tx, ty);

  k.socketPos(m.sid, 'weapon_tip', _v0);
  const sx = _v0.x;
  const sy = _v0.y;
  const sz = _v0.z;

  if (m.sid != null) {
    k.recoil(m.sid, 'q', 0.35);
    k.pulseRim(m.sid, 0x00e5ff, 1.3, 0.24);
  }

  const seed = hashSeed(tx, ty, 201);
  const holdEnd = 0.115; // 55ms anticipation + 60ms PCB anchor drop-shadow lock

  k.spawnEffect({
    dur: 0.92,
    seed,
    buildupEnd: 0.055,
    telegraphEnd: 0.06,
    holdStart: 0.055,
    holdEnd,
    climaxEnd: 0.20,
    sustainEnd: 0.62,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.sx = sx;
      d.sy = sy;
      d.sz = sz;
      d.padR = padR;
      d.fireRange = fireRange;
      d.holdEnd = holdEnd;
      d.climaxFired = false;

      // Beat 1: Cyan PCB silkscreen placement trace from weapon_tip to floor pad
      d.traceBeam = ctx.mesh('beam', 'beam', {
        dark: '#082933',
        mid: '#00E5FF',
        core: '#E0FFFF',
        scrollSpeed: 5.0,
        contactWidth: 0.4,
        hdrBoost: 1.55,
        additive: true,
      });

      // Beat 2: Hexagonal soldered floor-pad footprint (r = 34 px centered seal)
      d.padSigil = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: '#00E5FF',
        secondary: '#082933',
        core: '#FF944D',
        spinDir: 1.0,
      });

      // Beat 2: Subtle non-blooming 520 px dashed firing-range preview arc
      d.rangeArc = lite ? null : ctx.mesh('ribbon', 'arcRibbon', {
        outer: '#082933',
        mid: '#00E5FF',
        hot: '#00E5FF',
        scrollSpeed: 1.2,
        hdrBoost: 0.85,
        additive: true,
      });

      // Beat 3-4: Architectural drop PCB hex-turret chassis with copper heat-sink rim
      d.dropPod = ctx.mesh('solid', 'dropMonolith', {
        dark: '#082933',
        mid: '#00E5FF',
        core: '#FF944D',
        fresnelPower: 2.2,
        contactWidth: 0.52,
        hdrBoost: 2.6,
        additive: false,
      });

      // Beat 3: Tripod lock-ring flash at floor seam
      d.lockRing = ctx.mesh('vortex', 'polarRing', {
        outer: '#082933',
        mid: '#00E5FF',
        inner: '#FF944D',
        hot: '#FF944D',
        swirlTwist: 0.8,
        spinSpeed: 1.8,
        radialSpeed: 1.4,
        flowStrength: 0.12,
        innerFade: 0.42,
        outerFade: 0.98,
        serration: 0.18,
        hdrBoost: 2.6,
        additive: true,
      });

      // Beat 3-5: Depth-softened solder smoke puff on tripod anchor impact
      d.solderSmoke = ctx.mesh('smoke', 'plane', {
        shadow: '#082933',
        lit: '#5bb8cc',
        softRange: 0.78,
      });

      // Tripod lock-sparks (#FF944D 2.6x + #00E5FF)
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.22, z: wz },
        count: lite ? 8 : 14,
        delay: holdEnd,
        life: 0.38,
        speedMin: 1.8,
        speedMax: 4.5,
        upMin: 1.2,
        upMax: 3.2,
        gravity: 7.8,
        drag: 2.0,
        scaleMin: 0.08,
        scaleMax: 0.18,
        colorA: '#FF944D',
        colorB: '#00E5FF',
        hdr: 2.55,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const { traceBeam, padSigil, rangeArc, dropPod, lockRing, solderSmoke } = d;

      // One-shot climax lighting & selective bloom pulse on tripod anchor lock
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        if (dt > 0) {
          k.lightWorld(d.wx, 0.75, d.wz, 0xff944d, 9, 0.18);
          k.bloomPulse(0.38, 0.14);
          k.shake(0.05);
        }
      }

      // Beat 1: Placement silkscreen beam from weapon_tip to target pad
      if (traceBeam) {
        const beamEnv = t < d.holdEnd + 0.09
          ? smoothstep(0, 0.03, t) * (1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.09, t))
          : 0;
        if (beamEnv > 0.01) {
          const dist = Math.hypot(d.wx - d.sx, 0.08 - d.sy, d.wz - d.sz);
          traceBeam.setVisible(true).setPos(d.sx, d.sy, d.sz);
          _v0.set(d.wx, 0.08, d.wz);
          traceBeam.mesh.lookAt(_v0);
          traceBeam.setScale(0.32 * beamEnv, 0.32 * beamEnv, Math.max(0.05, dist));
          traceBeam.setProgress(clamp01(remap(t, 0, 0.055)));
          traceBeam.setOpacity(beamEnv * 0.85).setTime(t);
        } else {
          traceBeam.setVisible(false);
        }
      }

      // Beat 2-5: Hexagonal soldered floor pad
      if (padSigil) {
        const padEnv = smoothstep(0, 0.04, t) * (1.0 - beats.aftermath);
        const padScale = d.padR * 3.1 * (0.85 + 0.22 * beats.climax - 0.12 * beats.holdDip);
        padSigil.setVisible(padEnv > 0.01);
        padSigil.setPos(d.wx, 0.045, d.wz);
        padSigil.setRot(-HALF_PI, 0, t * 0.65);
        padSigil.setScale(padScale, padScale, 1);
        padSigil.setOpacity(padEnv * (0.75 + 0.45 * beats.climax)).setTime(t);
      }

      // Subtle dashed 520px firing-range tick arc
      if (rangeArc) {
        const rngEnv = smoothstep(0.02, 0.08, t) * (1.0 - smoothstep(0.28, 0.58, t));
        rangeArc.setVisible(rngEnv > 0.01);
        rangeArc.setPos(d.wx, 0.05, d.wz);
        rangeArc.setRot(0, t * 0.45, 0);
        rangeArc.setScale(d.fireRange, 1, d.fireRange);
        rangeArc.setOpacity(rngEnv * 0.24).setDissolve(smoothstep(0.32, 0.58, t)).setTime(t);
      }

      // Beat 3-4: Architectural drop PCB hex-turret slamming onto floor pad
      if (dropPod) {
        const dropU = clamp01(remap(t, d.holdEnd - 0.02, d.holdEnd + 0.075));
        const preVis = t >= 0.045;
        const dropY = t < d.holdEnd - 0.02
          ? lerp(2.5, 2.25, beats.holdDip)
          : lerp(2.25, 0.0, easeOutExpo(dropU));
        const squash = t >= d.holdEnd ? 1.0 - 0.22 * beats.climax : 1.0;
        const flare = t >= d.holdEnd ? 1.0 + 0.18 * beats.climax : 0.92;
        const podFade = preVis ? smoothstep(0.045, 0.075, t) * (1.0 - smoothstep(0.45, 0.82, t)) : 0;

        dropPod.setVisible(podFade > 0.01);
        dropPod.setPos(d.wx, dropY, d.wz);
        dropPod.setRot(0, lerp(0.6, 0.0, dropU), 0);
        dropPod.setScale(0.74 * flare, 0.50 * squash, 0.74 * flare);
        dropPod.setOpacity(podFade).setDissolve(smoothstep(0.42, 0.82, t));
        dropPod.setHdr(lerp(1.2, 2.6, beats.climax)).setTime(t);
      }

      // Beat 3: Tripod lock-spark shockwave ring
      if (lockRing) {
        const ringU = remap(t, d.holdEnd, d.holdEnd + 0.34);
        const ringEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.25, 1.0, ringU)) : 0;
        const rRad = lerp(d.padR * 1.1, d.padR * 3.8, easeOutExpo(ringU));
        lockRing.setVisible(ringEnv > 0.01);
        lockRing.setPos(d.wx, 0.06, d.wz);
        lockRing.setScale(rRad, 1, rRad);
        lockRing.setOpacity(ringEnv * 0.95).setDissolve(smoothstep(0.35, 1.0, ringU));
        lockRing.setHdr(lerp(2.6, 1.1, ringU)).setTime(t);
      }

      // Beat 3-5: Depth-softened solder smoke puff
      if (solderSmoke) {
        const smU = remap(t, d.holdEnd, 0.88);
        const smEnv = t >= d.holdEnd ? smoothstep(0, 0.15, smU) * (1.0 - smoothstep(0.45, 1.0, smU)) : 0;
        solderSmoke.setVisible(smEnv > 0.01);
        solderSmoke.setPos(d.wx, 0.24 + smU * 0.55, d.wz);
        solderSmoke.mesh.lookAt(ctx.cameraPos);
        const smS = lerp(0.45, 1.35, easeOutExpo(smU));
        solderSmoke.setScale(smS, smS, 1);
        solderSmoke.setOpacity(smEnv * 0.65).setDissolve(smoothstep(0.3, 1.0, smU));
      }
    },
  });
}

function spawnOverheatExplosion(k, m, x, y) {
  if (!k || !k.spawnEffect) return;
  untrackTurret(m && m.oid, x, y);

  const wx = x * S;
  const wz = y * S;
  const R = Math.max(1.4, ((m && m.r) || 230) * S);
  const lite = !!k.lite;
  const seed = hashSeed(x, y, 211);
  const holdEnd = 0.065; // 65ms critical whine compression

  k.spawnEffect({
    dur: 0.85,
    seed,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0,
    holdEnd,
    climaxEnd: 0.16,
    sustainEnd: 0.30,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.holdEnd = holdEnd;
      d.climaxFired = false;

      // Critical whine compression shell -> 2.6x #FF944D thermal dome blast
      d.coreDome = ctx.mesh('dome', 'domeHalf', {
        base: '#082933',
        rim: '#FF944D',
        hot: '#FFF9C4',
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: 2.6,
        additive: false,
      });

      // Scorched PCB overheat ring eroding over 650ms at exact 230px radius
      d.scorchRing = ctx.mesh('vortex', 'polarRing', {
        outer: '#082933',
        mid: '#FF944D',
        inner: '#FFF9C4',
        hot: '#FFF9C4',
        swirlTwist: 1.4,
        spinSpeed: 1.2,
        radialSpeed: 0.95,
        flowStrength: 0.16,
        innerFade: 0.16,
        outerFade: 0.99,
        serration: 0.24,
        hdrBoost: 2.6,
        additive: false,
      });

      // 400ms stun perimeter hex ring
      d.stunSigil = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: '#FF944D',
        secondary: '#00E5FF',
        core: '#FFF9C4',
        spinDir: -1.8,
      });

      // 10 seeded copper heat-sink fin shards
      d.copperShards = ctx.burstInstanced('shard', {
        origin: { x: wx, y: 0.35, z: wz },
        count: 10,
        delay: holdEnd,
        life: 0.62,
        speedMin: 2.8,
        speedMax: 6.4,
        upMin: 2.2,
        upMax: 5.0,
        gravity: 10.8,
        drag: 1.5,
        floorClamp: true,
        scaleMin: 0.14,
        scaleMax: 0.28,
        aspectX: 0.65,
        aspectY: 1.55,
        aspectZ: 0.35,
        colorA: '#FFF9C4',
        colorB: '#FF944D',
        hdr: 2.35,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.42, z: wz },
        count: lite ? 10 : 18,
        delay: holdEnd,
        life: 0.45,
        speedMin: 3.2,
        speedMax: 7.5,
        upMin: 1.6,
        upMax: 4.5,
        gravity: 6.2,
        drag: 2.0,
        scaleMin: 0.10,
        scaleMax: 0.22,
        colorA: '#FFF9C4',
        colorB: '#FF944D',
        hdr: 2.6,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const { coreDome, scorchRing, stunSigil } = d;

      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        if (dt > 0) {
          k.lightWorld(d.wx, 1.15, d.wz, 0xff944d, 16, 0.28);
          k.bloomPulse(0.50, 0.18);
          k.shake(0.14);
          _impPos.set(d.wx, 0.35, d.wz);
          k.impactPost({
            worldPos: _impPos,
            shockwave: 0.72,
            shockDur: 0.32,
            flash: 0.26,
            heatHaze: 0.45,
            washA: 0xff944d,
            washB: 0x082933,
            dur: 0.34,
          });
        }
      }

      if (coreDome) {
        if (t < d.holdEnd) {
          const uH = remap(t, 0, d.holdEnd);
          const s = lerp(0.85, 0.28, easeInQuad(uH));
          coreDome.setVisible(true).setPos(d.wx, 0.04, d.wz);
          coreDome.setScale(s, s * 1.15, s);
          coreDome.setOpacity(0.85).setDissolve(0).setHdr(lerp(1.4, 2.5, uH)).setTime(t);
        } else {
          const uB = remap(t, d.holdEnd, 0.34);
          const domeEnv = 1.0 - smoothstep(0.35, 1.0, uB);
          const s = lerp(0.35, d.R * 0.96, easeOutExpo(uB));
          coreDome.setVisible(domeEnv > 0.01).setPos(d.wx, 0.02, d.wz);
          coreDome.setScale(s, s * 0.72, s);
          coreDome.setOpacity(domeEnv).setDissolve(smoothstep(0.25, 1.0, uB));
          coreDome.setHdr(lerp(2.6, 1.0, uB)).setTime(t);
        }
      }

      if (scorchRing) {
        const uR = remap(t, d.holdEnd, 0.85);
        const rEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.68, 1.0, uR)) : 0;
        const rad = lerp(d.R * 0.32, d.R, easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.14)));
        scorchRing.setVisible(rEnv > 0.01).setPos(d.wx, 0.05, d.wz);
        scorchRing.setScale(rad, 1, rad);
        scorchRing.setOpacity(rEnv * 0.95).setDissolve(smoothstep(0.20, 1.0, uR));
        scorchRing.setHdr(lerp(2.6, 0.7, uR)).setTime(t);
      }

      if (stunSigil) {
        const uS = remap(t, d.holdEnd, d.holdEnd + 0.42);
        const sEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.55, 1.0, uS)) : 0;
        const sc = d.R * 2.15 * (0.92 + 0.08 * easeOutExpo(uS));
        stunSigil.setVisible(sEnv > 0.01).setPos(d.wx, 0.06, d.wz);
        stunSigil.setRot(-HALF_PI, 0, -t * 1.4);
        stunSigil.setScale(sc, sc, 1);
        stunSigil.setOpacity(sEnv * 0.9).setTime(t);
      }
    },
  });
}

const q = {
  upgraded: true,
  topology: 'Architectural Drop',
  cast(k, m) {
    if (m && m.k === 'circle' && m.r >= 140) return false; // preserve telegraph + land()
    spawnTurretDeploy(k, m);
    return true;
  },
  land(k, m, x, y) {
    if (m && m.k && m.k !== 'circle' && !(m.r >= 140)) return;
    spawnOverheatExplosion(k, m, x, y);
  },
};

// ---------------------------------------------------------------------------
// W — Overclock (`Stepped Fractal Arcs`, Global Turret + Servo Surge)
// Palette: #361C05 (Dark) / #FF9800 (Mid) / #FFF9C4 (Hot Core 2.8x)
// ---------------------------------------------------------------------------
const w = {
  upgraded: true,
  topology: 'Stepped Fractal Arcs',
  cast(k, m) {
    if (!k || !k.spawnEffect) return false;
    const lite = !!k.lite;
    const sid = m ? m.sid : null;

    k.socketPos(sid, 'chest', _v0);
    const cx = _v0.x;
    const cy = _v0.y;
    const cz = _v0.z;

    k.socketPos(sid, 'hand_r', _v1);
    const hrx = _v1.x;
    const hry = _v1.y;
    const hrz = _v1.z;

    k.socketPos(sid, 'hand_l', _v2);
    const hlx = _v2.x;
    const hly = _v2.y;
    const hlz = _v2.z;

    if (sid != null) {
      k.recoil(sid, 'w', 0.42);
      k.pulseRim(sid, 0xff9800, 1.5, 0.28);
    }

    const maxLinks = lite ? 2 : 3;
    const turretCount = collectLiveTurrets(k, m, _candX, _candY, maxLinks);
    const t0x = turretCount > 0 ? _candX[0] * S : 0;
    const t0z = turretCount > 0 ? _candY[0] * S : 0;
    const t1x = turretCount > 1 ? _candX[1] * S : 0;
    const t1z = turretCount > 1 ? _candY[1] * S : 0;
    const t2x = turretCount > 2 ? _candX[2] * S : 0;
    const t2z = turretCount > 2 ? _candY[2] * S : 0;

    const holdEnd = 0.065; // 65ms quartz-oscillator buzz stillness
    const seed = hashSeed(cx * 100, cz * 100, 307);

    k.spawnEffect({
      dur: 1.55,
      seed,
      buildupEnd: 0.04,
      telegraphEnd: holdEnd,
      holdStart: 0.0,
      holdEnd,
      climaxEnd: 0.17,
      sustainEnd: 1.05, // 500ms copper cool-down aftermath
      hdrPeak: 2.8,
      onInit(ctx) {
        const d = ctx.data;
        d.sid = sid;
        d.cx = cx;
        d.cy = cy;
        d.cz = cz;
        d.hrx = hrx;
        d.hry = hry;
        d.hrz = hrz;
        d.hlx = hlx;
        d.hly = hly;
        d.hlz = hlz;
        d.turretCount = turretCount;
        d.t0x = t0x;
        d.t0z = t0z;
        d.t1x = t1x;
        d.t1z = t1z;
        d.t2x = t2x;
        d.t2z = t2z;
        d.holdEnd = holdEnd;
        d.seed = seed;
        d.climaxFired = false;

        // Beat 1: Quartz-oscillator crystal waveform snapping around Volt's chest
        d.crystalWave = ctx.mesh('sigil', 'plane', {
          style: 3,
          primary: '#FF9800',
          secondary: '#361C05',
          core: '#FFF9C4',
          spinDir: 2.4,
        });

        // Beat 1-3: High-voltage clock-crystal arc jumping between Volt's hands
        d.handArc = ctx.lightning({
          outer: '#361C05',
          mid: '#FF9800',
          hot: '#FFF9C4',
          scrollSpeed: 7.0,
          hdrBoost: 2.8,
          additive: true,
        });

        // Beat 2: Expanding amber clock-pulse broadcast wave from Volt's chest
        d.pulseWave = ctx.mesh('vortex', 'polarRing', {
          outer: '#361C05',
          mid: '#FF9800',
          inner: '#FFF9C4',
          hot: '#FFF9C4',
          swirlTwist: 0.9,
          spinSpeed: 2.8,
          radialSpeed: 1.5,
          flowStrength: 0.14,
          innerFade: 0.52,
          outerFade: 0.98,
          serration: 0.16,
          hdrBoost: 2.3,
          additive: true,
        });

        // Beat 4: Synchronized 24fps voltage tether arcs + white-hot spinning heat fins per turret
        d.link0 = turretCount > 0 ? ctx.lightning({
          outer: '#361C05', mid: '#FF9800', hot: '#FFF9C4', scrollSpeed: 7.5, hdrBoost: 2.8, additive: true,
        }) : null;
        d.link1 = turretCount > 1 ? ctx.lightning({
          outer: '#361C05', mid: '#FF9800', hot: '#FFF9C4', scrollSpeed: 7.5, hdrBoost: 2.8, additive: true,
        }) : null;
        d.link2 = turretCount > 2 ? ctx.lightning({
          outer: '#361C05', mid: '#FF9800', hot: '#FFF9C4', scrollSpeed: 7.5, hdrBoost: 2.8, additive: true,
        }) : null;

        d.fin0 = turretCount > 0 ? ctx.mesh('ribbon', 'arcRibbon', {
          outer: '#361C05', mid: '#FF9800', hot: '#FFF9C4', scrollSpeed: 5.5, hdrBoost: 2.6, additive: true,
        }) : null;
        d.fin1 = turretCount > 1 ? ctx.mesh('ribbon', 'arcRibbon', {
          outer: '#361C05', mid: '#FF9800', hot: '#FFF9C4', scrollSpeed: 5.5, hdrBoost: 2.6, additive: true,
        }) : null;
        d.fin2 = turretCount > 2 ? ctx.mesh('ribbon', 'arcRibbon', {
          outer: '#361C05', mid: '#FF9800', hot: '#FFF9C4', scrollSpeed: 5.5, hdrBoost: 2.6, additive: true,
        }) : null;

        // Rising thermal shimmer above first two turrets on desktop
        d.shimmer0 = (!lite && turretCount > 0) ? ctx.mesh('smoke', 'plane', {
          shadow: '#361C05', lit: '#FF9800', softRange: 0.65, additive: true,
        }) : null;
        d.shimmer1 = (!lite && turretCount > 1) ? ctx.mesh('smoke', 'plane', {
          shadow: '#361C05', lit: '#FF9800', softRange: 0.65, additive: true,
        }) : null;

        // Servo + Volt amber clock-crystal aura sparks (works cleanly in 0-turret mode too!)
        d.servoOrbit = ctx.swarmInstanced('glint', {
          mode: 'orbit',
          origin: { x: cx, y: 0.62, z: cz },
          count: lite ? 8 : 14,
          radius: 1.12, // Servo follow offset = 110 px
          height: 0.55,
          speed: 5.2,
          delay: holdEnd,
          life: 1.44,
          scaleMin: 0.08,
          scaleMax: 0.17,
          colorA: '#FFF9C4',
          colorB: '#FF9800',
          hdr: 2.6,
        });

        d.burstShards = ctx.burstInstanced('shard', {
          origin: { x: cx, y: cy, z: cz },
          count: lite ? 6 : 10,
          delay: holdEnd,
          life: 0.52,
          speedMin: 1.8,
          speedMax: 4.4,
          upMin: 1.4,
          upMax: 3.4,
          gravity: 5.5,
          drag: 2.0,
          scaleMin: 0.08,
          scaleMax: 0.16,
          colorA: '#FFF9C4',
          colorB: '#FF9800',
          hdr: 2.5,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;

        // Track Volt's live chest socket if still in scene (zero-alloc)
        if (d.sid != null && typeof k.ent === 'function' && k.ent(d.sid)) {
          k.socketPos(d.sid, 'chest', _v0);
          d.cx = _v0.x;
          d.cy = _v0.y;
          d.cz = _v0.z;
          k.socketPos(d.sid, 'hand_r', _v1);
          d.hrx = _v1.x;
          d.hry = _v1.y;
          d.hrz = _v1.z;
          k.socketPos(d.sid, 'hand_l', _v2);
          d.hlx = _v2.x;
          d.hly = _v2.y;
          d.hlz = _v2.z;
        }
        if (d.servoOrbit) d.servoOrbit.setOrigin(d.cx, 0.62, d.cz);

        if (!d.climaxFired && t >= d.holdEnd) {
          d.climaxFired = true;
          if (dt > 0) {
            k.lightWorld(d.cx, d.cy + 0.6, d.cz, 0xff9800, 13, 0.22);
            k.bloomPulse(0.48, 0.16);
            k.shake(0.08);
            _impPos.set(d.cx, d.cy, d.cz);
            k.impactPost({
              worldPos: _impPos,
              shockwave: 0.45,
              shockDur: 0.24,
              colorWash: 0.20,
              heatHaze: 0.35,
              washA: 0xff9800,
              washB: 0x361c05,
              dur: 0.26,
            });
          }
        }

        const stepFrame = Math.floor(t * 24);

        // Beat 1-3: Quartz-oscillator crystal waveform around chest
        if (d.crystalWave) {
          const wEnv = smoothstep(0, 0.03, t) * (1.0 - smoothstep(0.42, 0.72, t));
          const sc = lerp(0.55, 1.55, easeOutExpo(remap(t, 0, 0.18))) * (1.0 - 0.22 * beats.holdDip);
          d.crystalWave.setVisible(wEnv > 0.01);
          d.crystalWave.setPos(d.cx, d.cy, d.cz);
          d.crystalWave.setRot(-HALF_PI, 0, t * 3.2);
          d.crystalWave.setScale(sc, sc, 1);
          d.crystalWave.setOpacity(wEnv * (0.85 + 0.45 * beats.climax)).setTime(t);
        }

        // Beat 1-3: Hand-to-hand stepped amber voltage arc
        if (d.handArc) {
          const hEnv = smoothstep(0, 0.02, t) * (1.0 - smoothstep(0.28, 0.48, t));
          if (hEnv > 0.01) {
            _v0.set(d.hlx, d.hly, d.hlz);
            _v1.set(d.hrx, d.hry, d.hrz);
            if (_v0.distanceToSquared(_v1) < 0.04) {
              _v0.set(d.cx - 0.42, d.cy + 0.1, d.cz);
              _v1.set(d.cx + 0.42, d.cy + 0.1, d.cz);
            }
            _lOpts.seed = d.seed + stepFrame * 71;
            _lOpts.jitter = 0.18 + 0.14 * beats.climax;
            _lOpts.widthStart = 0.09;
            _lOpts.widthEnd = 0.09;
            _lOpts.archY = 0.22;
            d.handArc.update(_v0, _v1, _lOpts);
            d.handArc.setOpacity(hEnv).setHdr(lerp(1.6, 2.8, beats.climax)).setTime(t);
          } else {
            d.handArc.setVisible(false);
          }
        }

        // Beat 2-3: Amber clock-pulse wave sweeping outward from Volt
        if (d.pulseWave) {
          const pU = remap(t, 0.015, 0.36);
          const pEnv = smoothstep(0, 0.12, pU) * (1.0 - smoothstep(0.45, 1.0, pU));
          const pRad = lerp(0.55, 3.6, easeOutExpo(pU));
          d.pulseWave.setVisible(pEnv > 0.01);
          d.pulseWave.setPos(d.cx, 0.07, d.cz);
          d.pulseWave.setScale(pRad, 1, pRad);
          d.pulseWave.setOpacity(pEnv * 0.85).setDissolve(smoothstep(0.4, 1.0, pU));
          d.pulseWave.setHdr(lerp(1.4, 2.8, beats.climax)).setTime(t);
        }

        // Beat 4: Synchronized 24fps amber voltage tethers (0.55s) + white-hot fin spin
        const tetherU = remap(t, d.holdEnd, d.holdEnd + 0.58);
        const tetherEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.68, 1.0, tetherU)) : 0;
        const finEnv = t >= d.holdEnd ? smoothstep(0, 0.06, t - d.holdEnd) * (1.0 - beats.aftermath) : 0;
        const finHdr = lerp(2.6, 0.9, beats.aftermath);

        _v0.set(d.cx, d.cy + 0.08, d.cz);

        for (let i = 0; i < d.turretCount; i += 1) {
          const txW = i === 0 ? d.t0x : i === 1 ? d.t1x : d.t2x;
          const tzW = i === 0 ? d.t0z : i === 1 ? d.t1z : d.t2z;
          const link = i === 0 ? d.link0 : i === 1 ? d.link1 : d.link2;
          const finMesh = i === 0 ? d.fin0 : i === 1 ? d.fin1 : d.fin2;
          const shimmer = i === 0 ? d.shimmer0 : i === 1 ? d.shimmer1 : null;

          if (link) {
            if (tetherEnv > 0.01) {
              _v1.set(txW, 0.56, tzW);
              _lOpts.seed = d.seed + stepFrame * 131 + i * 37;
              _lOpts.jitter = 0.28 + 0.16 * beats.climax;
              _lOpts.widthStart = 0.14;
              _lOpts.widthEnd = 0.08;
              _lOpts.archY = 0.65;
              link.update(_v0, _v1, _lOpts);
              link.setOpacity(tetherEnv).setHdr(lerp(2.8, 1.8, tetherU)).setTime(t);
            } else {
              link.setVisible(false);
            }
          }

          if (finMesh) {
            finMesh.setVisible(finEnv > 0.01);
            finMesh.setPos(txW, 0.44, tzW);
            // High-speed white-hot fin spin slowing down during copper cool-down
            finMesh.setRot(0, t * (13.0 - 7.5 * beats.aftermath) + i * 2.094, 0);
            const fScale = 0.54 + 0.14 * beats.climax;
            finMesh.setScale(fScale, 1.0, fScale);
            finMesh.setOpacity(finEnv * 0.95).setDissolve(beats.aftermath);
            finMesh.setHdr(finHdr).setTime(t);
          }

          if (shimmer) {
            const shU = remap(t, d.holdEnd, 1.45);
            const shEnv = t >= d.holdEnd ? smoothstep(0, 0.12, shU) * (1.0 - smoothstep(0.55, 1.0, shU)) : 0;
            shimmer.setVisible(shEnv > 0.01);
            shimmer.setPos(txW, 0.65 + shU * 0.65, tzW);
            shimmer.mesh.lookAt(ctx.cameraPos);
            const shS = lerp(0.55, 1.15, shU);
            shimmer.setScale(shS, shS * 1.25, 1);
            shimmer.setOpacity(shEnv * 0.42).setDissolve(smoothstep(0.4, 1.0, shU));
          }
        }
      },
    });

    return true;
  },
};

// ---------------------------------------------------------------------------
// E — Coolant Vent (`Cresting Wave`, Strict Clear 0-110px Inner Eye, 110-260px Annulus)
// Palette: #0B2838 (Dark) / #9BE7FF (Mid) / #FFFFFF (Hot Core 2.6x)
// ---------------------------------------------------------------------------
function spawnCoolantVent(k, m, x, y) {
  if (!k || !k.spawnEffect) return;
  const wx = x * S;
  const wz = y * S;
  const outerR = Math.max(1.5, ((m && m.r) || 260) * S);
  const innerRaw = m && fin(m.inner) ? m.inner : 110;
  const innerR = Math.min(outerR * 0.65, Math.max(0.5, innerRaw * S));
  const bandW = Math.max(0.45, outerR - innerR);
  const lite = !!k.lite;
  const sid = m ? m.sid : null;

  // Compute mathematically safe innerFade on polarRing (0.18..1.0) so r <= innerR is 100% discarded
  const innerRatio = innerR / outerR;
  const vInner = (innerRatio - 0.18) / 0.82;
  const vInnerSafe = clamp01(vInner + 0.068);

  const now = nowSec();
  const isBatchLead = now - _lastECueAt > 0.08;
  if (isBatchLead) {
    _lastECueAt = now;
    if (sid != null) {
      k.recoil(sid, 'e', 0.28);
      k.pulseRim(sid, 0x9be7ff, 1.2, 0.22);
    }
  }

  const holdEnd = 0.055; // 55ms pressure-valve hiss stillness
  const seed = hashSeed(x, y, 409);
  const waveCount = lite ? 2 : 3;

  k.spawnEffect({
    dur: 1.18,
    seed,
    buildupEnd: 0.045,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: 0.145,
    sustainEnd: 0.53, // 650ms cooling cold-vapor aftermath
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.innerR = innerR;
      d.outerR = outerR;
      d.bandW = bandW;
      d.holdEnd = holdEnd;
      d.isBatchLead = isBatchLead;
      d.climaxFired = false;
      d.waveCount = waveCount;
      d.baseAng = (seed & 255) * 0.0245;

      // Beat 2-5: Annular liquid-nitrogen mist torus strictly spanning [innerR, outerR]
      // Zero pixels inside [0, innerR] enforced by vInnerSafe + tight serration (0.055)
      d.mistTorus = ctx.mesh('vortex', 'polarRing', {
        outer: '#0B2838',
        mid: '#9BE7FF',
        inner: '#DDF6FF',
        hot: '#FFFFFF',
        swirlTwist: 1.5,
        spinSpeed: 1.85,
        radialSpeed: -0.95,
        flowStrength: 0.18,
        noiseScaleU: 4.2,
        noiseScaleV: 2.2,
        innerFade: vInnerSafe,
        outerFade: 0.99,
        serration: 0.055,
        hdrBoost: 2.45,
        additive: false,
      });

      // Beat 3: Crisp 1-frame #FFFFFF (2.6x) nozzle exit lip flash strictly outside r = innerR
      // arcRibbon inner edge = 0.79; scaled by innerR / 0.78 keeps all vertices at r >= innerR * 1.013
      d.nozzleLip = ctx.mesh('ribbon', 'arcRibbon', {
        outer: '#0B2838',
        mid: '#9BE7FF',
        hot: '#FFFFFF',
        scrollSpeed: 5.0,
        hdrBoost: 2.6,
        additive: true,
      });

      // Beat 4: Sculpted 3D Cresting Wave louver jets positioned strictly inside [innerR + 0.06, outerR]
      d.wave0 = ctx.mesh('solid', 'waveCrest', {
        dark: '#0B2838', mid: '#9BE7FF', core: '#FFFFFF', fresnelPower: 2.0, contactWidth: 0.5, hdrBoost: 2.6, additive: false,
      });
      d.wave1 = ctx.mesh('solid', 'waveCrest', {
        dark: '#0B2838', mid: '#9BE7FF', core: '#FFFFFF', fresnelPower: 2.0, contactWidth: 0.5, hdrBoost: 2.6, additive: false,
      });
      d.wave2 = waveCount > 2 ? ctx.mesh('solid', 'waveCrest', {
        dark: '#0B2838', mid: '#9BE7FF', core: '#FFFFFF', fresnelPower: 2.0, contactWidth: 0.5, hdrBoost: 2.6, additive: false,
      }) : null;

      // Beat 4-5: Depth-softened cold-vapor wisps drifting on the outer annulus (r > 1.55)
      d.vapor0 = ctx.mesh('smoke', 'plane', {
        shadow: '#0B2838', lit: '#9BE7FF', softRange: 0.78,
      });
      d.vapor1 = lite ? null : ctx.mesh('smoke', 'plane', {
        shadow: '#0B2838', lit: '#C8F2FF', softRange: 0.78,
      });

      // Frosted nitrogen glints orbiting strictly inside [0.75 * radius, radius] => [1.72, 2.30] (dry eye 100% clear)
      d.frostOrbit = ctx.swarmInstanced('glint', {
        mode: 'orbit',
        origin: { x: wx, y: 0.24, z: wz },
        count: lite ? 10 : 18,
        radius: Math.max(innerR * 1.48, outerR * 0.89),
        height: 0.42,
        speed: 3.4,
        delay: holdEnd,
        life: 0.96,
        scaleMin: 0.08,
        scaleMax: 0.16,
        colorA: '#FFFFFF',
        colorB: '#9BE7FF',
        hdr: 2.35,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        if (dt > 0) {
          k.lightWorld(d.wx, 0.75, d.wz, 0x9be7ff, 11, 0.20);
          if (d.isBatchLead) {
            k.bloomPulse(0.45, 0.15);
            k.shake(0.06);
            _impPos.set(d.wx, 0.25, d.wz);
            k.impactPost({
              worldPos: _impPos,
              shockwave: 0.52,
              shockDur: 0.24,
              flash: 0.16,
              washA: 0x9be7ff,
              washB: 0x0b2838,
              dur: 0.26,
            });
          }
        }
      }

      // Annular mist torus (strict clear inner eye)
      if (d.mistTorus) {
        const preGlow = t < d.holdEnd ? smoothstep(0, d.holdEnd, t) * 0.35 : 0;
        const postEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.55, 1.0, beats.aftermath)) : 0;
        const env = t < d.holdEnd ? preGlow : postEnv;
        d.mistTorus.setVisible(env > 0.01);
        d.mistTorus.setPos(d.wx, 0.055, d.wz);
        d.mistTorus.setScale(d.outerR, 1, d.outerR);
        d.mistTorus.setOpacity(env * 0.92).setDissolve(beats.aftermath);
        d.mistTorus.setHdr(lerp(2.6, 0.95, beats.aftermath)).setTime(t);
      }

      // 1-frame #FFFFFF (2.6x) nozzle exit lip flash strictly outside r = innerR
      if (d.nozzleLip) {
        const lipU = remap(t, d.holdEnd, d.holdEnd + 0.22);
        const lipEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.18, 1.0, lipU)) : smoothstep(0, d.holdEnd, t) * 0.45;
        const minScale = d.innerR / 0.78; // inner geometry edge sits at >= innerR * 1.013
        const maxScale = Math.min(d.outerR / 1.21, minScale * 1.48);
        const lipSc = t < d.holdEnd ? minScale : lerp(minScale, maxScale, easeOutExpo(lipU));
        d.nozzleLip.setVisible(lipEnv > 0.01);
        d.nozzleLip.setPos(d.wx, 0.14, d.wz);
        d.nozzleLip.setRot(0, d.baseAng + t * 2.2, 0);
        d.nozzleLip.setScale(lipSc, 1, lipSc);
        d.nozzleLip.setOpacity(lipEnv * (t < d.holdEnd ? 0.55 : 1.0)).setDissolve(smoothstep(0.3, 1.0, lipU));
        d.nozzleLip.setHdr(t < d.holdEnd ? 1.2 : 2.6).setTime(t);
      }

      // Sculpted 3D Cresting Wave nitrogen louver jets sweeping strictly across [innerR + 0.06, outerR]
      const waveU = remap(t, d.holdEnd, 0.56);
      const waveEnv = t >= d.holdEnd ? smoothstep(0, 0.08, waveU) * (1.0 - beats.aftermath) : 0;
      const depthScale = d.bandW * 0.52; // local Z back edge = -0.55 * depthScale, front lip = +0.75 * depthScale
      const minRadial = d.innerR + 0.55 * depthScale + 0.06;
      const maxRadial = Math.max(minRadial, d.outerR - 0.75 * depthScale - 0.03);
      const rPos = lerp(minRadial, maxRadial, easeOutExpo(waveU));
      const wHeight = lerp(0.32, 0.88, easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.12))) * (1.0 - 0.45 * beats.aftermath);
      const wWidth = d.bandW * (0.72 + 0.32 * easeOutExpo(waveU));

      for (let i = 0; i < d.waveCount; i += 1) {
        const wMesh = i === 0 ? d.wave0 : i === 1 ? d.wave1 : d.wave2;
        if (!wMesh) continue;
        if (waveEnv > 0.01) {
          const ang = d.baseAng + (i / d.waveCount) * TWO_PI + waveU * 0.25;
          wMesh.setVisible(true);
          wMesh.setPos(d.wx + Math.sin(ang) * rPos, 0.03, d.wz + Math.cos(ang) * rPos);
          wMesh.setRot(0, ang, 0);
          wMesh.setScale(wWidth, wHeight, depthScale);
          wMesh.setOpacity(waveEnv * 0.92).setDissolve(beats.aftermath);
          wMesh.setHdr(lerp(2.6, 1.05, beats.aftermath)).setTime(t);
        } else {
          wMesh.setVisible(false);
        }
      }

      // Cold-vapor wisps drifting gently outward on the outer annulus (strictly clear of innerR)
      const vapU = remap(t, d.holdEnd + 0.04, 1.15);
      const vapEnv = t >= d.holdEnd + 0.04 ? smoothstep(0, 0.16, vapU) * (1.0 - smoothstep(0.45, 1.0, vapU)) : 0;
      const vapRad = lerp(d.innerR + d.bandW * 0.45, d.outerR * 0.94, easeOutExpo(vapU));
      const vapS = lerp(0.55, 1.35, vapU);
      if (d.vapor0) {
        const a0 = d.baseAng + 0.55 + vapU * 0.4;
        d.vapor0.setVisible(vapEnv > 0.01);
        d.vapor0.setPos(d.wx + Math.sin(a0) * vapRad, 0.26 + vapU * 0.42, d.wz + Math.cos(a0) * vapRad);
        d.vapor0.mesh.lookAt(ctx.cameraPos);
        d.vapor0.setScale(vapS, vapS * 0.78, 1);
        d.vapor0.setOpacity(vapEnv * 0.62).setDissolve(smoothstep(0.32, 1.0, vapU));
      }
      if (d.vapor1) {
        const a1 = d.baseAng + 3.69 + vapU * 0.4;
        d.vapor1.setVisible(vapEnv > 0.01);
        d.vapor1.setPos(d.wx + Math.sin(a1) * vapRad, 0.28 + vapU * 0.46, d.wz + Math.cos(a1) * vapRad);
        d.vapor1.mesh.lookAt(ctx.cameraPos);
        d.vapor1.setScale(vapS * 0.95, vapS * 0.75, 1);
        d.vapor1.setOpacity(vapEnv * 0.58).setDissolve(smoothstep(0.35, 1.0, vapU));
      }
    },
  });
}

const e = {
  upgraded: true,
  topology: 'Cresting Wave',
  cast(k, m) {
    if (m && m.delay > 40) {
      if (m.sid != null) {
        k.recoil(m.sid, 'e', 0.28);
        k.pulseRim(m.sid, 0x9be7ff, 1.2, 0.22);
      }
      return false; // preserve authoritative telegraph.js + land()
    }
    const p = k.at(m);
    spawnCoolantVent(k, m, p.x, p.y);
    return true;
  },
  land(k, m, x, y) {
    spawnCoolantVent(k, m, x, y);
  },
};

// ---------------------------------------------------------------------------
// R — Controlled Burst (`Fault-Line Rupture`, Heat-Scaled PCB Detonation)
// Palette: #0B2438 (Dark) / #00FFFF (Mid) / #FFFFFF (Hot Core 3.2x)
//          At heat >= 70: Mid shifts hotter (#00FFFF -> #FF944D), spire +60%
// ---------------------------------------------------------------------------
function spawnControlledBurst(k, m, x, y) {
  if (!k || !k.spawnEffect) return;
  const wx = x * S;
  const wz = y * S;
  const R = Math.max(1.2, ((m && m.r) || 230) * S);
  const lite = !!k.lite;
  const sid = m ? m.sid : null;
  const oid = m ? m.oid : '';

  const heatPct = readTurretHeatPct(m);
  const heatNorm = clamp01(heatPct / 100);
  const isHot = heatPct >= 70;
  const hotMix = smoothstep(0.65, 1.0, heatNorm);
  const midHex = hotMix > 0.02 ? mixHex('#00FFFF', '#FF944D', hotMix) : '#00FFFF';
  const accentHex = isHot ? '#FF944D' : '#00FFFF';
  const lightCol = isHot ? 0xff944d : 0x00ffff;

  // Gather interconnecting neighbors within 700px BEFORE untracking/recording
  const maxArcs = lite ? 1 : 2;
  const nbCount = collectNearbyBurstTargets(k, m, x, y, _candX, _candY, maxArcs);
  const nb0x = nbCount > 0 ? _candX[0] * S : wx + Math.cos(x * 0.03) * R * 0.92;
  const nb0z = nbCount > 0 ? _candY[0] * S : wz + Math.sin(x * 0.03) * R * 0.92;
  const nb0HasNeighbor = nbCount > 0;
  const nb1x = nbCount > 1 ? _candX[1] * S : wx + Math.cos(x * 0.03 + 2.15) * R * 0.92;
  const nb1z = nbCount > 1 ? _candY[1] * S : wz + Math.sin(x * 0.03 + 2.15) * R * 0.92;
  const nb1HasNeighbor = nbCount > 1;

  untrackTurret(oid, x, y);
  recordRDetonation(sid, oid, x, y);

  const now = nowSec();
  const isBatchLead = now - _lastRCueAt > 0.08;
  if (isBatchLead) {
    _lastRCueAt = now;
    if (sid != null) {
      k.recoil(sid, 'r', 0.55);
      k.pulseRim(sid, 0x00ffff, 2.0, 0.35);
    }
  }

  const holdEnd = 0.095; // 95ms capacitor whine silence
  const ridgeCount = lite ? 2 : 4;
  const spireH = 2.4 * (1.0 + 0.60 * heatNorm); // +60% height at max heat
  const seed = hashSeed(x, y, 521 + Math.round(heatPct));

  k.spawnEffect({
    dur: 1.50,
    seed,
    buildupEnd: 0.045,
    telegraphEnd: 0.085,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: 0.165, // 3-frame electric cyan-white overexposure window
    sustainEnd: 0.65, // 850ms cooling PCB fracture aftermath
    hdrPeak: 3.2,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.heatNorm = heatNorm;
      d.isHot = isHot;
      d.lightCol = lightCol;
      d.midHex = midHex;
      d.spireH = spireH;
      d.holdEnd = holdEnd;
      d.isBatchLead = isBatchLead;
      d.climaxFired = false;
      d.seed = seed;
      d.ridgeCount = ridgeCount;
      d.baseAng = (seed & 255) * 0.0245;
      d.nb0x = nb0x;
      d.nb0z = nb0z;
      d.nb0HasNeighbor = nb0HasNeighbor;
      d.nb1x = nb1x;
      d.nb1z = nb1z;
      d.nb1HasNeighbor = nb1HasNeighbor;

      // Beat 2: Authoritative 230px gold-cyan PCB copper-trace detonation reticle
      d.pcbReticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: midHex,
        secondary: '#FFD23F',
        core: '#FFFFFF',
        spinDir: 1.4,
      });

      // Beat 1-3: Dense #0B2438 imploding capacitor shell with razor #FFFFFF halo during 95ms hold
      d.implodeDome = lite ? null : ctx.mesh('dome', 'domeHalf', {
        base: '#0B2438',
        rim: midHex,
        hot: '#FFFFFF',
        fresnelPower: 2.6,
        contactWidth: 0.55,
        hdrBoost: 3.2,
        additive: false,
      });

      // Beat 4-5: Branching PCB floor fracture shockwave radiating to exact 230px
      d.circuitFloor = ctx.mesh('vortex', 'polarRing', {
        outer: '#0B2438',
        mid: midHex,
        inner: accentHex,
        hot: '#FFFFFF',
        swirlTwist: 0.65,
        spinSpeed: 0.35,
        radialSpeed: 1.15,
        flowStrength: 0.12,
        noiseScaleU: 6.0,
        noiseScaleV: 2.4,
        innerFade: 0.08,
        outerFade: 0.99,
        serration: 0.28,
        hdrBoost: 3.1,
        additive: false,
      });

      // Beat 3-4: Vertical high-voltage capacitor discharge spire (+60% height at high heat)
      d.capSpire = ctx.mesh('beam', 'beam', {
        dark: '#0B2438',
        mid: midHex,
        core: '#FFFFFF',
        scrollSpeed: 6.8,
        contactWidth: 0.65,
        hdrBoost: 3.2,
        additive: true,
      });

      // Beat 4-5: Authored 3D zigzag erupted PCB-trace fault-line ridges
      d.ridge0 = ctx.mesh('solid', 'faultSlab', {
        dark: '#0B2438', mid: midHex, core: '#FFFFFF', fresnelPower: 2.0, contactWidth: 0.55, hdrBoost: 3.2, additive: false,
      });
      d.ridge1 = ctx.mesh('solid', 'faultSlab', {
        dark: '#0B2438', mid: midHex, core: '#FFFFFF', fresnelPower: 2.0, contactWidth: 0.55, hdrBoost: 3.2, additive: false,
      });
      d.ridge2 = ridgeCount > 2 ? ctx.mesh('solid', 'faultSlab', {
        dark: '#0B2438', mid: midHex, core: '#FFFFFF', fresnelPower: 2.0, contactWidth: 0.55, hdrBoost: 3.2, additive: false,
      }) : null;
      d.ridge3 = ridgeCount > 3 ? ctx.mesh('solid', 'faultSlab', {
        dark: '#0B2438', mid: midHex, core: '#FFFFFF', fresnelPower: 2.0, contactWidth: 0.55, hdrBoost: 3.2, additive: false,
      }) : null;

      // Beat 4-5: 6 beveled erupted PCB-trace floor fracture slabs (shared shard bank = 0 extra draws)
      d.slabCrown = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 6,
        colorA: '#0B2438',
        colorB: midHex,
        hdr: 2.4,
      });

      // Beat 4: Interconnecting 24fps discharge arcs bridging turrets within 700px (or fault tips)
      d.arc0 = ctx.lightning({
        outer: '#0B2438', mid: midHex, hot: '#FFFFFF', scrollSpeed: 8.5, hdrBoost: 3.2, additive: true,
      });
      d.arc1 = maxArcs > 1 ? ctx.lightning({
        outer: '#0B2438', mid: midHex, hot: '#FFFFFF', scrollSpeed: 8.5, hdrBoost: 3.2, additive: true,
      }) : null;

      // Beat 5: Smoking silicon debris plume (desktop)
      d.smokePlume = lite ? null : ctx.mesh('smoke', 'plane', {
        shadow: '#0B2438',
        lit: isHot ? '#754632' : '#1f4e66',
        softRange: 0.9,
      });

      // 14 seeded silicon / turret housing debris chunks
      d.debris = ctx.burstInstanced('debris', {
        origin: { x: wx, y: 0.38, z: wz },
        count: lite ? 8 : 14,
        delay: holdEnd,
        life: 0.96,
        speedMin: 2.4,
        speedMax: 5.6 + 2.2 * heatNorm,
        upMin: 2.5,
        upMax: 5.4 + 1.8 * heatNorm,
        gravity: 11.4,
        drag: 1.35,
        floorClamp: true,
        scaleMin: 0.14,
        scaleMax: 0.28,
        aspectX: 1.15,
        aspectY: 0.55,
        aspectZ: 1.35,
        colorA: isHot ? '#8a4c2d' : '#1a4257',
        colorB: '#0B2438',
        hdr: 1.3,
      });

      // Rising smoking silicon embers & electric capacitor sparks
      d.embers = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.30, z: wz },
        count: lite ? 10 : 18,
        delay: holdEnd,
        life: 1.18,
        speedMin: 1.4,
        speedMax: 4.8 + 1.6 * heatNorm,
        upMin: 1.2,
        upMax: 3.8 + 1.4 * heatNorm,
        gravity: -0.6,
        drag: 2.2,
        scaleMin: 0.08,
        scaleMax: 0.19,
        colorA: '#FFFFFF',
        colorB: midHex,
        hdr: 3.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // One-shot climax lighting, 3-frame optical impact pass & selective bloom spike
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        if (dt > 0) {
          k.lightWorld(d.wx, 1.35, d.wz, d.lightCol, 16 + 6 * d.heatNorm, 0.38);
          if (d.isBatchLead) {
            k.bloomPulse(0.55, 0.25);
            k.shake(0.14 + 0.10 * d.heatNorm);
            _impPos.set(d.wx, 0.4, d.wz);
            k.impactPost({
              worldPos: _impPos,
              shockwave: 0.85 + 0.25 * d.heatNorm,
              shockDur: 0.38,
              flash: 0.32 + 0.16 * d.heatNorm,
              chroma: 0.42 + 0.26 * d.heatNorm,
              impactFrame: 0.65,
              impactDur: 0.055,
              washA: d.lightCol,
              washB: 0x0b2438,
              dur: 0.40,
            });
          }
        }
      }

      // Beat 2: Gold-cyan PCB copper-trace perimeter reticle
      if (d.pcbReticle) {
        const retEnv = t < d.holdEnd
          ? smoothstep(0, 0.035, t)
          : (1.0 - smoothstep(d.holdEnd, 0.46, t));
        const sc = d.R * 2.15 * (t < d.holdEnd ? lerp(0.85, 1.02, remap(t, 0, d.holdEnd)) : 1.02);
        d.pcbReticle.setVisible(retEnv > 0.01);
        d.pcbReticle.setPos(d.wx, 0.05, d.wz);
        d.pcbReticle.setRot(-HALF_PI, 0, d.baseAng + t * 0.85);
        d.pcbReticle.setScale(sc, sc, 1);
        d.pcbReticle.setOpacity(retEnv * (0.85 + 0.55 * beats.climax)).setTime(t);
      }

      // Beat 1-3: Imploding #0B2438 capacitor core -> rapid burst shell
      if (d.implodeDome) {
        if (t < d.holdEnd) {
          const uH = remap(t, 0, d.holdEnd);
          const sc = lerp(1.05, 0.26, easeInQuad(uH));
          d.implodeDome.setVisible(true).setPos(d.wx, 0.05, d.wz);
          d.implodeDome.setScale(sc, sc * (1.1 + 0.4 * d.heatNorm), sc);
          d.implodeDome.setOpacity(0.95).setDissolve(0).setHdr(lerp(1.5, 3.2, uH)).setTime(t);
        } else {
          const uB = remap(t, d.holdEnd, 0.32);
          const env = 1.0 - smoothstep(0.28, 1.0, uB);
          const sc = lerp(0.32, d.R * 0.98, easeOutExpo(uB));
          d.implodeDome.setVisible(env > 0.01).setPos(d.wx, 0.03, d.wz);
          d.implodeDome.setScale(sc, sc * 0.68, sc);
          d.implodeDome.setOpacity(env).setDissolve(smoothstep(0.2, 1.0, uB));
          d.implodeDome.setHdr(lerp(3.2, 1.0, uB)).setTime(t);
        }
      }

      // Beat 3-5: Branching PCB floor fracture shockwave at exact 230px
      if (d.circuitFloor) {
        const uF = remap(t, d.holdEnd, 1.48);
        const fEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.70, 1.0, uF)) : 0;
        const rad = lerp(d.R * 0.28, d.R, easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.12)));
        d.circuitFloor.setVisible(fEnv > 0.01);
        d.circuitFloor.setPos(d.wx, 0.045, d.wz);
        d.circuitFloor.setScale(rad, 1, rad);
        d.circuitFloor.setOpacity(fEnv * 0.96).setDissolve(beats.aftermath);
        d.circuitFloor.setHdr(lerp(3.2, 0.65, beats.aftermath)).setTime(t);
      }

      // Beat 3-4: Vertical capacitor discharge spire (+60% height with heat)
      if (d.capSpire) {
        const uS = remap(t, d.holdEnd, 0.48);
        const sEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.22, 1.0, uS)) : 0;
        const widthMul = (0.65 + 0.45 * d.heatNorm) * (1.25 - 0.55 * uS);
        const hCur = d.spireH * easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.07));
        d.capSpire.setVisible(sEnv > 0.01);
        d.capSpire.setPos(d.wx, 0.05, d.wz);
        d.capSpire.setRot(-HALF_PI, 0, 0); // maps +Z beam straight up to +Y
        d.capSpire.setScale(widthMul, widthMul, Math.max(0.1, hCur));
        d.capSpire.setProgress(1.0).setOpacity(sEnv).setDissolve(smoothstep(0.35, 1.0, uS));
        d.capSpire.setHdr(lerp(3.2, 1.1, uS)).setTime(t);
      }

      // Beat 4-5: Zigzag erupted PCB fault-line ridges radiating to exact 230px
      const rPop = easeOutBack(remap(t, d.holdEnd, d.holdEnd + 0.13));
      const rEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.75, 1.0, beats.aftermath)) : 0;
      const rHeight = (0.85 + 0.65 * d.heatNorm) * Math.max(0.05, rPop) * (1.0 - 0.45 * beats.aftermath);
      const rLen = d.R * easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.14));

      for (let i = 0; i < d.ridgeCount; i += 1) {
        const ridge = i === 0 ? d.ridge0 : i === 1 ? d.ridge1 : i === 2 ? d.ridge2 : d.ridge3;
        if (!ridge) continue;
        if (rEnv > 0.01) {
          const ang = d.baseAng + (i / d.ridgeCount) * TWO_PI;
          ridge.setVisible(true);
          ridge.setPos(d.wx, 0.02, d.wz);
          ridge.setRot(0, ang, 0);
          ridge.setScale(0.95 + 0.25 * d.heatNorm, rHeight, Math.max(0.1, rLen));
          ridge.setOpacity(rEnv * 0.95).setDissolve(beats.aftermath);
          ridge.setHdr(lerp(3.2, 0.75, beats.aftermath)).setTime(t);
        } else {
          ridge.setVisible(false);
        }
      }

      // Beat 4-5: 6 beveled erupted PCB-trace floor fracture slabs (manual instanced crown)
      if (d.slabCrown) {
        const slabVis = t >= d.holdEnd ? (1.0 - beats.aftermath) : 0;
        const popU = easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.11));
        const slabHdr = lerp(2.8, 0.65, beats.aftermath);
        const slabCol = beats.climax > 0.25 ? '#FFFFFF' : d.midHex;
        for (let i = 0; i < 6; i += 1) {
          if (slabVis <= 0.01) {
            d.slabCrown.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const ang = d.baseAng + (i / 6) * TWO_PI + 0.26;
          const distR = d.R * (0.42 + 0.36 * popU) * (i % 2 === 0 ? 1.0 : 0.82);
          const sx = (0.42 + 0.18 * d.heatNorm) * slabVis;
          const sy = (0.68 + 0.42 * d.heatNorm) * popU * slabVis;
          const sz = (0.55 + 0.20 * d.heatNorm) * slabVis;
          d.slabCrown.setInstance(
            i,
            d.wx + Math.cos(ang) * distR,
            0.04 + sy * 0.28,
            d.wz + Math.sin(ang) * distR,
            0.35 + 0.22 * popU,
            -ang + HALF_PI,
            (i % 2 === 0 ? 0.18 : -0.18),
            sx,
            sy,
            sz,
            slabCol,
            slabHdr,
          );
        }
      }

      // Beat 4: Interconnecting 24fps circuit-trace discharge arcs bridging turrets within 700px
      const arcU = remap(t, d.holdEnd, 0.62);
      const arcEnv = t >= d.holdEnd ? (1.0 - smoothstep(0.60, 1.0, arcU)) : 0;
      const stepFrame = Math.floor(t * 24);

      if (d.arc0) {
        if (arcEnv > 0.01) {
          _v0.set(d.wx, 0.55, d.wz);
          _v1.set(d.nb0x, d.nb0HasNeighbor ? 0.55 : 0.12, d.nb0z);
          _lOpts.seed = d.seed + stepFrame * 149;
          _lOpts.jitter = 0.34 + 0.22 * d.heatNorm;
          _lOpts.widthStart = 0.18 + 0.08 * d.heatNorm;
          _lOpts.widthEnd = d.nb0HasNeighbor ? 0.14 : 0.04;
          _lOpts.archY = d.nb0HasNeighbor ? 0.85 : 0.45;
          d.arc0.update(_v0, _v1, _lOpts);
          d.arc0.setOpacity(arcEnv).setHdr(lerp(3.2, 1.4, arcU)).setTime(t);
        } else {
          d.arc0.setVisible(false);
        }
      }

      if (d.arc1) {
        if (arcEnv > 0.01) {
          _v0.set(d.wx, 0.55, d.wz);
          _v1.set(d.nb1x, d.nb1HasNeighbor ? 0.55 : 0.12, d.nb1z);
          _lOpts.seed = d.seed + stepFrame * 173 + 59;
          _lOpts.jitter = 0.32 + 0.20 * d.heatNorm;
          _lOpts.widthStart = 0.16 + 0.06 * d.heatNorm;
          _lOpts.widthEnd = d.nb1HasNeighbor ? 0.12 : 0.04;
          _lOpts.archY = d.nb1HasNeighbor ? 0.85 : 0.55;
          d.arc1.update(_v0, _v1, _lOpts);
          d.arc1.setOpacity(arcEnv).setHdr(lerp(3.2, 1.4, arcU)).setTime(t);
        } else {
          d.arc1.setVisible(false);
        }
      }

      // Beat 5: Smoking silicon aftermath plume
      if (d.smokePlume) {
        const smU = remap(t, d.holdEnd + 0.05, 1.48);
        const smEnv = t >= d.holdEnd + 0.05 ? smoothstep(0, 0.14, smU) * (1.0 - smoothstep(0.45, 1.0, smU)) : 0;
        const smS = lerp(0.95, 2.35 + 0.55 * d.heatNorm, easeOutExpo(smU));
        d.smokePlume.setVisible(smEnv > 0.01);
        d.smokePlume.setPos(d.wx, 0.45 + smU * 1.15, d.wz);
        d.smokePlume.mesh.lookAt(ctx.cameraPos);
        d.smokePlume.setScale(smS, smS, 1);
        d.smokePlume.setOpacity(smEnv * 0.65).setDissolve(smoothstep(0.32, 1.0, smU));
      }
    },
  });
}

const r = {
  upgraded: true,
  topology: 'Fault-Line Rupture',
  cast(k, m) {
    if (m && m.delay > 40) {
      if (m.sid != null) {
        k.recoil(m.sid, 'r', 0.55);
        k.pulseRim(m.sid, 0x00ffff, 2.0, 0.35);
      }
      return false; // preserve authoritative telegraph.js + land()
    }
    const p = k.at(m);
    spawnControlledBurst(k, m, p.x, p.y);
    return true;
  },
  land(k, m, x, y) {
    spawnControlledBurst(k, m, x, y);
  },
};

export default { atk, q, w, e, r };

/**
 * Model (`model`, the Data Sorcerer) — Three.js AAA 3D VFX Module.
 *
 * Implements locked 3D silhouettes, programmer-office ML/data-science motifs,
 * 3-value HDR palettes (selective bloom strictly on hot cores > 1.05),
 * canonical 5-beat choreography (50-110ms pre-impact hold + climax),
 * depth-softened shaders, socket anchors, and `kit:orbs` (0-3) scaling:
 *   AA — Geodesic tensor-node icosahedron + 3 flocking gradient-weight dots
 *   Q  — Gradient Descent: collapsing 3D topographic loss-landscape funnel
 *   W  — Overfit: 1-3 nested faceted polygon-mesh regression hulls
 *   E  — Random Forest: procedural binary decision-tree canopy barrier
 *   R  — Big Data: void-teal neural black hole + tilted 40-shard accretion disc + Einstein lensing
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
  lerp,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TAU = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const fin = Number.isFinite;

// Locked 3-value HDR palettes (Dark / Mid / Hot Core > 1.05)
const PAL_AA = { dark: '#052620', mid: '#00d4aa', core: '#c8fff4', hexMid: 0x00d4aa, hexCore: 0xc8fff4 };
const PAL_Q  = { dark: '#042420', mid: '#00d4aa', core: '#d4fff5', hexMid: 0x00d4aa, hexCore: 0xd4fff5 };
const PAL_W  = { dark: '#082924', mid: '#6cffda', core: '#ffffff', hexMid: 0x6cffda, hexCore: 0xffffff };
const PAL_E  = { dark: '#092b1b', mid: '#2ecc71', core: '#b8ffe0', hexDark: 0x092b1b, hexMid: 0x2ecc71, hexCore: 0xb8ffe0 };
const PAL_R  = { dark: '#031a1d', mid: '#00ffcc', core: '#ffffff', hexDark: 0x031a1d, hexMid: 0x00ffcc, hexCore: 0xffffff };

// Module-level zero-allocation scratch vectors & option bags (never allocate per frame)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _impPos = new THREE.Vector3();
const _meTmp = { x: 0, y: 0 };
const _arcOpts = { seed: 1, jitter: 0.22, widthStart: 0.18, widthEnd: 0.05, archY: 0.15 };
const _wPostOpts = {
  worldPos: _impPos,
  colorWash: 0.12,
  bubbleDistort: 0.20,
  bubbleRadius: 0.22,
  flash: 0.14,
  washA: PAL_W.mid,
  washB: PAL_W.core,
  dur: 0.28,
};
const _ePostOpts = {
  worldPos: _impPos,
  shockwave: 0.18,
  shockDur: 0.28,
  colorWash: 0.09,
  flash: 0.14,
  washA: PAL_E.mid,
  washB: PAL_E.core,
  dur: 0.30,
};

/** Pure deterministic stateless hash in [0, 1) — zero non-deterministic RNG, zero allocations. */
function hash01(seed, idx) {
  let h = (seed ^ Math.imul((idx | 0) + 1, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h = (h ^ (h >>> 16)) >>> 0;
  return (h % 1000000) / 1000000;
}

/** Reads `kit:orbs` (0..3) from entity buffs and reconciles with optional message/radius scaling. */
function resolveOrbs(k, m, minOrbs, inferredOrbs) {
  let explicit = -1;
  if (m) {
    if (fin(m.spent)) explicit = Math.round(m.spent);
    else if (fin(m.orbs)) explicit = Math.round(m.orbs);
    else if (fin(m.layers)) explicit = Math.round(m.layers);
  }
  const tags = m && m.sid != null ? k.kitTags(m.sid) : null;
  const tagVal = tags && tags.orbs !== undefined ? parseInt(tags.orbs, 10) : 0;
  const tagOrbs = fin(tagVal) ? tagVal : 0;
  const inf = fin(inferredOrbs) ? inferredOrbs : 0;
  const raw = explicit >= 0 ? explicit : Math.max(tagOrbs, inf);
  return Math.max(minOrbs, Math.min(3, raw));
}

/** Places a single custom instance as a hidden zero-scale slot. */
function hideInst(group, idx) {
  if (group) group.setInstance(idx, 0, -100, 0, 0, 0, 0, 0, 0, 0);
}

/**
 * Evaluates a curved spline path for a spent geodesic orb detaching from Model's chest orbit
 * and converging on target point (tx, ty, tz) over normalized progress u in [0, 1].
 */
function evalOrbSpline(cx, cy, cz, tx, ty, tz, orbIdx, orbCount, archH, u, outVec) {
  const ang = orbIdx * (TAU / Math.max(1, orbCount)) + 0.45;
  const sx = cx + Math.cos(ang) * 0.68;
  const sy = cy + 0.05 + Math.sin(orbIdx * 1.7) * 0.08;
  const sz = cz + Math.sin(ang) * 0.68;
  const mx = (sx + tx) * 0.5 + Math.cos(ang + 1.1) * 0.48;
  const my = Math.max(sy, ty) + archH;
  const mz = (sz + tz) * 0.5 + Math.sin(ang + 1.1) * 0.48;
  const inv = 1.0 - u;
  outVec.set(
    inv * inv * sx + 2.0 * inv * u * mx + u * u * tx,
    inv * inv * sy + 2.0 * inv * u * my + u * u * ty,
    inv * inv * sz + 2.0 * inv * u * mz + u * u * tz,
  );
  return outVec;
}

// -----------------------------------------------------------------------------
// AA — Basic Attack (Ranged 480 px, speed 1450 px/s) | Topology: Flocking Swarm
// -----------------------------------------------------------------------------
const atk = {
  upgraded: true,
  topology: 'Flocking Swarm',
  speed: 1450,

  fire(k, a, fromPos, toPos) {
    const fx = fromPos.x;
    const fy = fromPos.y;
    const fz = fromPos.z;
    const tx0 = toPos.x;
    const ty0 = toPos.y;
    const tz0 = toPos.z;
    const distWorld = Math.hypot(tx0 - fx, tz0 - fz);
    const windup = 0.035;
    const flightDur = Math.min(1.2, Math.max(0.055, (distWorld / S) / 1450));
    const foldTail = 0.095;
    const totalDur = windup + flightDur + foldTail;
    const attackerId = a ? a.f : null;
    const targetId = a ? a.t : null;

    if (attackerId != null) {
      k.recoil(attackerId, 'atk', 0.32);
      k.pulseRim(attackerId, PAL_AA.hexMid, 0.85, 0.16);
    }

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: windup,
      telegraphEnd: windup,
      holdStart: windup * 0.55,
      holdEnd: windup,
      climaxEnd: windup + 0.045,
      sustainEnd: windup + flightDur,
      hdrPeak: 2.1,
      onInit(ctx) {
        const d = ctx.data;
        d.fx = fx;
        d.fy = fy;
        d.fz = fz;
        d.tx = tx0;
        d.ty = ty0;
        d.tz = tz0;
        d.windup = windup;
        d.flightDur = flightDur;
        d.foldTail = foldTail;
        d.seed = (ctx.rng() * 0x7fffffff) | 0;

        d.core = ctx.mesh('solid', 'icosahedron', {
          dark: PAL_AA.dark,
          mid: PAL_AA.mid,
          core: PAL_AA.core,
          fresnelPower: 2.1,
          contactWidth: 0.28,
          hdrBoost: 1.0,
        });
        d.wire = ctx.mesh('dome', 'icosahedron', {
          base: PAL_AA.dark,
          rim: PAL_AA.mid,
          hot: PAL_AA.core,
          fresnelPower: 1.55,
          contactWidth: 0.25,
          hdrBoost: 1.75,
          additive: true,
        });
        d.spool = ctx.mesh('sigil', 'plane', {
          style: 0,
          primary: PAL_AA.mid,
          secondary: PAL_AA.dark,
          core: PAL_AA.core,
          spinDir: 1.4,
        });
        d.trail = ctx.trail({
          outer: PAL_AA.dark,
          mid: PAL_AA.mid,
          hot: PAL_AA.core,
          scrollSpeed: 3.2,
          hdrBoost: 1.15,
        });
        if (d.trail) {
          _v0.set(fx, fy, fz);
          d.trail.reset(_v0);
        }
        d.weights = ctx.swarmInstanced('glint', {
          mode: 'custom',
          manual: true,
          count: 3,
          life: totalDur,
          colorA: PAL_AA.mid,
          colorB: PAL_AA.core,
          hdr: 1.75,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        if (targetId != null && k.ent(targetId)) {
          k.socketPos(targetId, 'chest', _v1);
          d.tx = _v1.x;
          d.ty = _v1.y;
          d.tz = _v1.z;
        }
        if (t < d.windup && attackerId != null && k.ent(attackerId)) {
          k.socketPos(attackerId, 'weapon_tip', _v2);
          d.fx = _v2.x;
          d.fy = _v2.y;
          d.fz = _v2.z;
        }

        const flightU = t <= d.windup ? 0 : clamp01((t - d.windup) / d.flightDur);
        const inFold = t > d.windup + d.flightDur;
        const foldU = inFold ? clamp01((t - d.windup - d.flightDur) / d.foldTail) : 0;
        const loft = Math.sin(flightU * Math.PI) * 0.14;

        const px = lerp(d.fx, d.tx, flightU);
        const py = lerp(d.fy, d.ty, flightU) + loft;
        const pz = lerp(d.fz, d.tz, flightU);
        _v0.set(px, py, pz);

        const dirX = d.tx - d.fx;
        const dirY = d.ty - d.fy;
        const dirZ = d.tz - d.fz;
        const dist = Math.max(0.001, Math.hypot(dirX, dirY, dirZ));
        const nx = dirX / dist;
        const ny = dirY / dist;
        const nz = dirZ / dist;
        // Horizontal perpendicular right vector for gentle sinusoidal flocking convergence
        let rx = -nz;
        let rz = nx;
        const rLen = Math.hypot(rx, rz);
        if (rLen > 1e-4) { rx /= rLen; rz /= rLen; } else { rx = 1; rz = 0; }

        const windScale = t < d.windup ? lerp(0.10, 0.28, easeOutExpo(t / d.windup)) : 0.28;
        const sx = inFold ? lerp(0.28, 0.02, foldU) : windScale;
        const sy = inFold ? lerp(0.28, 0.006, easeInQuad(foldU)) : windScale;
        const sz = sx;
        const alpha = inFold ? 1.0 - foldU : 1.0;

        if (d.core) {
          d.core
            .setPos(px, py, pz)
            .setRot(t * 7.5, t * 11.0, t * 5.2)
            .setScale(sx, sy, sz)
            .setOpacity(alpha)
            .setHdr(inFold ? 0.85 : lerp(1.05, 2.1, beats.climax))
            .setTime(t);
        }
        if (d.wire) {
          d.wire
            .setPos(px, py, pz)
            .setRot(-t * 5.8, -t * 9.4, t * 4.1)
            .setScale(sx * 1.22, sy * 1.22, sz * 1.22)
            .setOpacity(alpha * 0.82)
            .setHdr(inFold ? 0.9 : lerp(1.55, 2.1, beats.climax))
            .setTime(t);
        }
        if (d.spool) {
          const spEnv = t < d.windup + 0.06 ? (1.0 - smoothstep(d.windup * 0.5, d.windup + 0.06, t)) : 0;
          d.spool
            .setVisible(spEnv > 0.01)
            .setPos(d.fx, d.fy, d.fz)
            .setRot(0, Math.atan2(nx, nz), t * 9.0)
            .setScale(0.32 + (1.0 - spEnv) * 0.16, 0.32 + (1.0 - spEnv) * 0.16, 1)
            .setOpacity(spEnv * 0.95)
            .setTime(t);
        }
        if (d.trail) {
          if (t > d.windup && !inFold) {
            d.trail.push(_v0, ctx.cameraPos, 0.11);
            d.trail.setOpacity(0.72).setTime(t);
          } else {
            d.trail.setOpacity(inFold ? (1.0 - foldU) * 0.5 : 0).setTime(t);
          }
        }
        if (d.weights) {
          for (let i = 0; i < 3; i += 1) {
            const lag = (i + 1) * 0.075;
            const wu = clamp01(flightU - lag);
            if (t <= d.windup || inFold || wu <= 0.001) {
              hideInst(d.weights, i);
              continue;
            }
            const conv = 1.0 - wu * 0.65;
            const phase = i * 2.094 + t * 14.0;
            const sway = Math.sin(phase) * 0.14 * conv;
            const bob = Math.cos(phase * 1.25) * 0.09 * conv;
            const wx = lerp(d.fx, d.tx, wu) + rx * sway;
            const wy = lerp(d.fy, d.ty, wu) + Math.sin(wu * Math.PI) * 0.14 + bob;
            const wz = lerp(d.fz, d.tz, wu) + rz * sway;
            const dotScl = (0.11 - i * 0.018) * (1.0 - foldU);
            d.weights.setInstance(
              i, wx, wy, wz, 0, 0, 0, dotScl, dotScl, dotScl,
              i === 0 ? PAL_AA.hexCore : PAL_AA.hexMid,
              i === 0 ? 1.95 : 1.35,
            );
          }
        }
      },
    });

    return windup + flightDur;
  },

  hit(k, a, hitPos) {
    const hx = hitPos.x;
    const hy = hitPos.y;
    const hz = hitPos.z;
    const dur = 0.26;

    k.spawnEffect({
      dur,
      buildupEnd: 0.01,
      telegraphEnd: 0.01,
      holdStart: 0.0,
      holdEnd: 0.01,
      climaxEnd: 0.07,
      sustainEnd: 0.14,
      hdrPeak: 2.1,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx;
        d.hy = hy;
        d.hz = hz;

        d.popRing = ctx.mesh('ribbon', 'muzzleRing', {
          outer: PAL_AA.dark,
          mid: PAL_AA.mid,
          hot: PAL_AA.core,
          scrollSpeed: 3.6,
          hdrBoost: 2.1,
        });
        d.popCore = ctx.mesh('solid', 'icosahedron', {
          dark: PAL_AA.dark,
          mid: PAL_AA.mid,
          core: PAL_AA.core,
          fresnelPower: 1.8,
          hdrBoost: 2.1,
          additive: true,
        });
        // 5 seeded loss-curve motes drifting gently upward (g = +3.0 -> gravity: -3.0)
        d.motes = ctx.burstInstanced('glint', {
          origin: { x: hx, y: hy, z: hz },
          count: 5,
          spreadRadius: 0.12,
          speedMin: 0.85,
          speedMax: 1.95,
          upMin: 0.65,
          upMax: 1.55,
          gravity: -3.0,
          drag: 2.0,
          life: dur,
          scaleMin: 0.11,
          scaleMax: 0.19,
          jitterDelay: 0.02,
          floorClamp: false,
          colorA: PAL_AA.core,
          colorB: PAL_AA.mid,
          hdr: 1.9,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const u = clamp01(t / dur);
        if (d.popRing) {
          const rScl = lerp(0.16, 0.62, easeOutExpo(u));
          d.popRing
            .setPos(d.hx, d.hy, d.hz)
            .setRot(HALF_PI, t * 5.0, 0)
            .setScale(rScl, rScl, rScl)
            .setOpacity((1.0 - smoothstep(0.15, 0.88, u)) * 0.92)
            .setDissolve(smoothstep(0.35, 1.0, u))
            .setHdr(lerp(2.1, 0.8, u))
            .setTime(t);
        }
        if (d.popCore) {
          const cEnv = 1.0 - smoothstep(0.0, 0.36, u);
          const cScl = lerp(0.36, 0.04, clamp01(u / 0.36));
          d.popCore
            .setVisible(cEnv > 0.01)
            .setPos(d.hx, d.hy, d.hz)
            .setRot(t * 9.0, -t * 12.0, 0)
            .setScale(cScl)
            .setOpacity(cEnv)
            .setHdr(lerp(2.1, 1.0, u))
            .setTime(t);
        }
      },
    });
  },
};

// -----------------------------------------------------------------------------
// Q — Gradient Descent (`circle`, spend 0-3 orbs) | Gravitational Singularity
// -----------------------------------------------------------------------------
const q = {
  upgraded: true,
  topology: 'Gravitational Singularity',

  cast(k, m) {
    // Secondary wire event: target hit by Gradient Descent (40% slow for 1500 ms)
    if (m && m.k === 'hit') {
      const targetId = m.id;
      if (targetId == null || !k.ent(targetId)) return true;
      const slowDur = 1.5;
      const arrowCount = k.lite ? 3 : 5;
      k.spawnEffect({
        dur: slowDur,
        buildupEnd: 0.05,
        telegraphEnd: 0.05,
        holdStart: 0.0,
        holdEnd: 0.05,
        climaxEnd: 0.14,
        sustainEnd: 1.22,
        hdrPeak: 1.5,
        onInit(ctx) {
          ctx.data.seed = (ctx.rng() * 0x7fffffff) | 0;
          ctx.data.arrows = ctx.swarmInstanced('shard', {
            mode: 'custom',
            manual: true,
            count: arrowCount,
            life: slowDur,
            colorA: PAL_Q.mid,
            colorB: PAL_Q.core,
            hdr: 1.1,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const arrows = ctx.data.arrows;
          if (!arrows) return;
          if (!k.ent(targetId)) {
            for (let i = 0; i < arrowCount; i += 1) hideInst(arrows, i);
            return;
          }
          k.socketPos(targetId, 'feet', _v0);
          const fade = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(1.2, slowDur, t));
          for (let i = 0; i < arrowCount; i += 1) {
            const ang = (i / arrowCount) * TAU + t * 1.4;
            const cyc = (t * 1.35 + hash01(ctx.data.seed, i)) % 1.0;
            const py = _v0.y + lerp(1.55, 0.18, cyc);
            const r = 0.44 + 0.08 * Math.sin(cyc * Math.PI);
            const scl = 0.16 * Math.sin(cyc * Math.PI) * fade;
            arrows.setInstance(
              i,
              _v0.x + Math.cos(ang) * r,
              py,
              _v0.z + Math.sin(ang) * r,
              Math.PI,
              ang,
              0,
              scl * 0.75,
              scl * 1.6,
              scl * 0.75,
              i === 0 ? PAL_Q.hexCore : PAL_Q.hexMid,
              0.95,
            );
          }
        },
      });
      return true;
    }

    if (m && m.k && m.k !== 'circle') return false;

    const pt = k.at(m);
    const inferredOrbs = fin(m && m.r) && m.r > 205 ? Math.round((m.r / 200 - 1) / 0.08) : 0;
    const orbs = resolveOrbs(k, m, 0, inferredOrbs);
    const rSim = fin(m && m.r) ? m.r : Math.round(200 * (1 + 0.08 * orbs));
    const R = rSim * S;
    const wx = pt.x * S;
    const wz = pt.y * S;
    const delay = Math.max(0.12, ((m && m.delay) || 350) / 1000);
    const holdLen = Math.min(0.07, delay * 0.35);
    const holdStart = Math.max(0.04, delay - holdLen);
    const sustainEnd = delay + 0.43;
    const totalDur = delay + 0.95;

    if (m && m.sid != null) {
      k.recoil(m.sid, 'q', 0.5);
      k.pulseRim(m.sid, PAL_Q.hexMid, 1.2, 0.35);
      k.socketPos(m.sid, 'chest', _v0);
    } else {
      _v0.set(wx, 1.05, wz);
    }
    const cx0 = _v0.x;
    const cy0 = _v0.y;
    const cz0 = _v0.z;

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: Math.min(0.11, holdStart * 0.45),
      telegraphEnd: holdStart,
      holdStart,
      holdEnd: delay,
      climaxEnd: delay + 0.09,
      sustainEnd,
      hdrPeak: 2.7,
      onInit(ctx) {
        const d = ctx.data;
        d.wx = wx;
        d.wz = wz;
        d.R = R;
        d.orbs = orbs;
        d.delay = delay;
        d.holdStart = holdStart;
        d.cx = cx0;
        d.cy = cy0;
        d.cz = cz0;

        // 1. 3D topographic loss-landscape wireframe funnel
        d.funnel = ctx.mesh('vortex', 'singularityDisc', {
          outer: PAL_Q.dark,
          mid: PAL_Q.mid,
          inner: PAL_Q.mid,
          hot: PAL_Q.core,
          swirlTwist: 1.5,
          spinSpeed: 1.9,
          radialSpeed: -0.75,
          flowStrength: 0.14,
          noiseScaleU: 3.5,
          noiseScaleV: 2.4,
          innerFade: 0.10,
          outerFade: 0.96,
          serration: 0.10,
          hdrBoost: 0.82,
          additive: false,
        });

        // 2. Ground stepped contour sigil (low interior alpha during telegraph for clarity)
        d.contourFloor = ctx.mesh('sigil', 'plane', {
          style: 0,
          primary: PAL_Q.mid,
          secondary: PAL_Q.dark,
          core: PAL_Q.core,
          spinDir: -1.1,
        });

        // 3. Elevated topographic contour ring (desktop)
        d.contourMid = !k.lite ? ctx.mesh('ribbon', 'polarRing', {
          outer: PAL_Q.dark,
          mid: PAL_Q.mid,
          hot: PAL_Q.core,
          scrollSpeed: 2.2,
          hdrBoost: 0.9,
        }) : null;

        // 4. Local minimum-point implosion core
        d.minCore = ctx.mesh('solid', 'icosahedron', {
          dark: PAL_Q.dark,
          mid: PAL_Q.mid,
          core: PAL_Q.core,
          fresnelPower: 1.75,
          contactWidth: 0.45,
          hdrBoost: 2.7,
          additive: true,
        });

        // 5. Crisp radial teal implosion pulse ring at t = delay
        d.pulseRing = ctx.mesh('ribbon', 'polarRing', {
          outer: PAL_Q.dark,
          mid: PAL_Q.mid,
          hot: PAL_Q.core,
          scrollSpeed: 3.2,
          hdrBoost: 2.7,
        });

        // 6. Spent geodesic data orbs breaking orbit and plunging into the local minimum
        d.spentOrbs = orbs > 0 ? ctx.swarmInstanced('debris', {
          mode: 'custom',
          manual: true,
          count: orbs,
          life: delay + 0.08,
          colorA: PAL_Q.mid,
          colorB: PAL_Q.core,
          hdr: 1.65,
        }) : null;

        // 7. Eroding upward teal regression dots in aftermath
        d.regDots = ctx.burstInstanced('glint', {
          origin: { x: wx, y: 0.14, z: wz },
          delay,
          life: 0.88,
          count: k.lite ? 8 : 12 + orbs * 4,
          spreadRadius: R * 0.72,
          speedMin: 0.25,
          speedMax: 1.15,
          upMin: 0.65,
          upMax: 1.75,
          gravity: -0.95,
          drag: 1.7,
          scaleMin: 0.11,
          scaleMax: 0.21,
          jitterDelay: 0.12,
          floorClamp: false,
          colorA: PAL_Q.core,
          colorB: PAL_Q.mid,
          hdr: 1.6,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const preImpact = t < d.delay;
        const teleU = clamp01(t / Math.max(0.01, d.holdStart));
        const holdU = t >= d.holdStart && t < d.delay
          ? clamp01((t - d.holdStart) / Math.max(0.01, d.delay - d.holdStart))
          : 0;
        const postU = preImpact ? 0 : clamp01((t - d.delay) / Math.max(0.05, totalDur - d.delay));
        const orbScale = 1.0 + d.orbs * 0.22;

        // 1. 3D topographic loss-landscape funnel
        if (d.funnel) {
          const funY = preImpact
            ? lerp(0.56 + d.orbs * 0.08, 0.22, easeInQuad(holdU))
            : lerp(0.08, 0.05, postU);
          const funH = preImpact
            ? lerp(1.25 * orbScale, 0.55 * orbScale, holdU)
            : lerp(0.18 + beats.climax * 0.35, 0.06, postU);
          const funR = preImpact
            ? d.R * (0.94 + 0.06 * teleU - 0.08 * beats.holdDip)
            : d.R * lerp(1.03, 0.88, beats.aftermath);
          const funOp = preImpact
            ? lerp(0.28, 0.52, teleU) * (1.0 - 0.28 * beats.holdDip)
            : lerp(0.92, 0.0, beats.aftermath);
          d.funnel
            .setPos(d.wx, funY, d.wz)
            .setRot(0, -t * (preImpact ? 1.8 : 2.6), 0)
            .setScale(funR, funH, funR)
            .setOpacity(funOp)
            .setDissolve(preImpact ? 0 : beats.aftermath)
            .setHdr(preImpact ? lerp(0.75, 0.45, beats.holdDip) : lerp(1.2, 2.7, beats.climax) * (1.0 - 0.55 * beats.aftermath))
            .setTime(t);
        }

        // 2. Stepped contour floor reticle (low interior alpha during telegraph)
        if (d.contourFloor) {
          const cfR = preImpact
            ? d.R * 2.0 * (1.0 - 0.08 * beats.holdDip)
            : d.R * 2.0 * lerp(1.02, 0.28, easeInQuad(postU));
          const cfOp = preImpact
            ? 0.36 * (0.6 + 0.4 * teleU) * (1.0 - 0.35 * beats.holdDip)
            : (0.85 * beats.climax + 0.55 * beats.sustain) * (1.0 - beats.aftermath);
          d.contourFloor
            .setVisible(cfOp > 0.01)
            .setPos(d.wx, 0.07, d.wz)
            .setRot(-HALF_PI, 0, t * 1.1)
            .setScale(cfR, cfR, 1)
            .setOpacity(cfOp)
            .setTime(t);
        }

        // 3. Elevated topographic elevation ring plunging downward on hold
        if (d.contourMid) {
          const midY = preImpact
            ? lerp(0.78 + d.orbs * 0.12, 0.16, easeInQuad(holdU))
            : 0.09;
          const midR = preImpact
            ? d.R * lerp(0.68, 0.34, holdU)
            : d.R * lerp(0.32, 0.96, easeOutCubic(postU));
          const midOp = preImpact
            ? 0.52 * smoothstep(0.0, 0.18, teleU)
            : 0.72 * (1.0 - smoothstep(0.18, 0.78, postU));
          d.contourMid
            .setVisible(midOp > 0.01)
            .setPos(d.wx, midY, d.wz)
            .setRot(0, t * 2.4, 0)
            .setScale(midR, 1.0, midR)
            .setOpacity(midOp)
            .setDissolve(preImpact ? 0 : smoothstep(0.35, 0.85, postU))
            .setHdr(preImpact ? 0.88 : lerp(2.4, 0.7, postU))
            .setTime(t);
        }

        // 4. Minimum-point implosion core
        if (d.minCore) {
          const coreScl = preImpact
            ? lerp(0.22, 0.08, beats.holdDip) * (0.4 + 0.6 * teleU)
            : lerp(0.95 + d.orbs * 0.15, 0.04, easeOutCubic(clamp01(postU / 0.32)));
          const coreOp = preImpact
            ? smoothstep(0.15, 0.65, teleU) * 0.85
            : 1.0 - smoothstep(0.06, 0.34, postU);
          d.minCore
            .setVisible(coreOp > 0.01)
            .setPos(d.wx, preImpact ? lerp(0.55, 0.18, holdU) : 0.22, d.wz)
            .setRot(t * 5.0, t * 7.2, t * 3.1)
            .setScale(coreScl)
            .setOpacity(coreOp)
            .setHdr(preImpact ? lerp(1.0, 0.45, beats.holdDip) : lerp(2.7, 0.9, postU))
            .setTime(t);
        }

        // 5. Radial teal pulse wave on climax
        if (d.pulseRing) {
          const pU = preImpact ? 0 : clamp01((t - d.delay) / 0.36);
          const pOp = !preImpact && pU < 1.0 ? (1.0 - smoothstep(0.15, 1.0, pU)) * 0.95 : 0;
          const pR = d.R * lerp(0.16, 1.06, easeOutExpo(pU));
          d.pulseRing
            .setVisible(pOp > 0.01)
            .setPos(d.wx, 0.11, d.wz)
            .setRot(0, -t * 3.0, 0)
            .setScale(pR, 1.0, pR)
            .setOpacity(pOp)
            .setDissolve(smoothstep(0.45, 1.0, pU))
            .setHdr(lerp(2.7, 0.95, pU))
            .setTime(t);
        }

        // 6. Spent geodesic orbs arcing into the funnel minimum & pausing during 70ms hold
        if (d.spentOrbs) {
          for (let i = 0; i < d.orbs; i += 1) {
            if (!preImpact) {
              hideInst(d.spentOrbs, i);
              continue;
            }
            if (t < d.holdStart) {
              evalOrbSpline(
                d.cx, d.cy, d.cz,
                d.wx, 1.35 + d.orbs * 0.08, d.wz,
                i, d.orbs, 1.35, easeOutCubic(teleU), _v1,
              );
              const s = 0.24;
              d.spentOrbs.setInstance(
                i, _v1.x, _v1.y, _v1.z, t * 6.0 + i, t * 8.0, i, s, s, s,
                PAL_Q.hexMid, 1.25,
              );
            } else {
              // Plunge into the local minimum point and pause/compress in tension
              const ang = (i / Math.max(1, d.orbs)) * TAU + d.holdStart * 6.0;
              const rad = lerp(0.32, 0.06, easeInQuad(holdU));
              const py = lerp(1.35, 0.20, easeInQuad(holdU));
              const s = lerp(0.24, 0.14, beats.holdDip);
              d.spentOrbs.setInstance(
                i,
                d.wx + Math.cos(ang) * rad,
                py,
                d.wz + Math.sin(ang) * rad,
                t * 10.0, t * 12.0, 0,
                s, s, s,
                PAL_Q.hexCore,
                lerp(1.35, 0.55, beats.holdDip),
              );
            }
          }
        }
      },
    });

    // Return false so router.js preserves authoritative telegraph.js + calls q.land() at delay
    return false;
  },

  land(k, m, x, y) {
    const inferredOrbs = fin(m && m.r) && m.r > 205 ? Math.round((m.r / 200 - 1) / 0.08) : 0;
    const orbs = resolveOrbs(k, m, 0, inferredOrbs);
    _impPos.set(x * S, 0.35, y * S);
    k.impactPost({
      worldPos: _impPos,
      shockwave: 0.20 + 0.04 * orbs,
      shockDur: 0.32,
      flash: 0.16 + 0.04 * orbs,
      colorWash: 0.11 + 0.02 * orbs,
      washA: PAL_Q.mid,
      washB: PAL_Q.core,
      dur: 0.34,
    });
    k.bloomPulse(0.45, 0.18);
    k.light(x, y, 1.05, PAL_Q.hexMid, 6.0 + orbs, 0.34);
    k.shake(0.06 + 0.02 * orbs);
  },
};

// -----------------------------------------------------------------------------
// W — Overfit (`self`, spend 1-3 orbs) | Curved Refractive Dome/Wall
// -----------------------------------------------------------------------------
const w = {
  upgraded: true,
  topology: 'Curved Refractive Dome/Wall',

  cast(k, m) {
    if (m && m.k && m.k !== 'buff') return false;

    const sid = m ? m.sid : null;
    const orbs = resolveOrbs(k, m, 1, 1);
    const sustainDur = Math.max(0.6, ((m && (m.ms || m.duration)) || 3500) / 1000);
    const aftermathDur = 0.40;
    const totalDur = sustainDur + aftermathDur;
    const holdStart = 0.035;
    const holdEnd = 0.085; // exact 50 ms mesh-snapping click

    if (sid != null) {
      k.recoil(sid, 'w', 0.35);
      k.pulseRim(sid, PAL_W.hexMid, 1.25, 0.28);
      k.socketPos(sid, 'chest', _v0);
    } else {
      const p = k.me(m, _meTmp);
      _v0.set(p.x * S, 1.05, p.y * S);
    }
    const initEnt = sid != null ? k.ent(sid) : null;
    const initShield = initEnt && fin(initEnt.shield) && initEnt.shield > 0 ? initEnt.shield : 0;
    const fx0 = _v0.x;
    const fy0 = _v0.y;
    const fz0 = _v0.z;
    const vertCount = k.lite ? 8 : 6 + orbs * 4;

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: 0.035,
      telegraphEnd: 0.050,
      holdStart,
      holdEnd,
      climaxEnd: 0.16,
      sustainEnd: sustainDur,
      hdrPeak: 2.4,
      onInit(ctx) {
        const d = ctx.data;
        d.orbs = orbs;
        d.cx = fx0;
        d.cy = fy0;
        d.cz = fz0;
        d.fx = fx0;
        d.fz = fz0;
        d.maxShield = initShield;
        d.sawShield = initShield > 0;
        d.climaxFired = false;
        d.seed = (ctx.rng() * 0x7fffffff) | 0;

        // 1..3 concentric nested faceted polygon-mesh regression hulls
        d.hull0 = ctx.mesh('dome', 'icosahedron', {
          base: PAL_W.dark,
          rim: PAL_W.mid,
          hot: PAL_W.core,
          fresnelPower: 2.15,
          contactWidth: 0.55,
          hdrBoost: 1.0,
          additive: false,
        });
        d.hull1 = orbs >= 2 ? ctx.mesh('dome', 'icosahedron', {
          base: PAL_W.dark,
          rim: PAL_W.mid,
          hot: PAL_W.core,
          fresnelPower: 2.55,
          contactWidth: 0.55,
          hdrBoost: 1.0,
          additive: false,
        }) : null;
        d.hull2 = orbs >= 3 ? ctx.mesh('dome', 'icosahedron', {
          base: PAL_W.dark,
          rim: PAL_W.mid,
          hot: PAL_W.core,
          fresnelPower: 2.95,
          contactWidth: 0.55,
          hdrBoost: 1.0,
          additive: false,
        }) : null;

        // Depth-faded base contact ring pinned to feet
        d.baseRing = ctx.mesh('vortex', 'polarRing', {
          outer: PAL_W.dark,
          mid: PAL_W.mid,
          inner: PAL_W.mid,
          hot: PAL_W.core,
          swirlTwist: 0.9,
          spinSpeed: 1.5,
          radialSpeed: 0.18,
          innerFade: 0.56,
          outerFade: 0.98,
          serration: 0.08,
          hdrBoost: 1.25,
          additive: true,
        });

        // Glowing polygon vertex seams, collapsed orbs, +15% MS vector ticks & peeling facets
        d.verts = ctx.swarmInstanced('shard', {
          mode: 'custom',
          manual: true,
          count: vertCount,
          life: totalDur,
          colorA: PAL_W.mid,
          colorB: PAL_W.core,
          hdr: 1.7,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        let yaw = 0;
        let activeLayers = d.orbs;
        if (sid != null) {
          const e = k.ent(sid);
          if (e) {
            k.socketPos(sid, 'chest', _v0);
            k.socketPos(sid, 'feet', _v1);
            d.cx = _v0.x;
            d.cy = _v0.y;
            d.cz = _v0.z;
            d.fx = _v1.x;
            d.fz = _v1.z;
            yaw = fin(e.yaw) ? e.yaw : (fin(e.facing) ? e.facing : 0);
            if (fin(e.shield) && e.shield > d.maxShield) {
              d.maxShield = e.shield;
              d.sawShield = true;
            }
            // Progressive layer peeling as incoming damage strips shield HP
            if (d.sawShield && d.maxShield > 1 && t > 0.18 && t < sustainDur) {
              const frac = clamp01((fin(e.shield) ? e.shield : 0) / d.maxShield);
              activeLayers = frac <= 0.005 ? 0 : Math.ceil(frac * d.orbs);
            }
          }
        }

        // Fire climax optical wash + light once on forward playback crossing 85 ms
        if (!d.climaxFired && t >= holdEnd && dt > 0) {
          d.climaxFired = true;
          _impPos.set(d.cx, d.cy, d.cz);
          k.impactPost(_wPostOpts);
          k.bloomPulse(0.36, 0.14);
          k.lightWorld(d.cx, d.cy, d.cz, PAL_W.hexMid, 5.5, 0.26);
        }

        const preSnap = t < holdEnd;
        const snapTight = preSnap
          ? lerp(1.30, 0.92, easeInQuad(clamp01(t / holdEnd)))
          : 1.0 + 0.04 * beats.climax - 0.03 * Math.sin(t * 2.4) + 0.34 * beats.aftermath;

        // Update 1..3 nested regression hulls counter-phase
        for (let i = 0; i < 3; i += 1) {
          const hull = i === 0 ? d.hull0 : i === 1 ? d.hull1 : d.hull2;
          if (!hull) continue;
          const layerAlive = i < activeLayers;
          const baseR = (1.62 + i * 0.34) * snapTight;
          const baseH = (2.02 + i * 0.28) * snapTight;
          const spinDir = i % 2 === 0 ? 1.0 : -1.0;
          const spinSpd = 0.52 + i * 0.18;
          const layerOp = layerAlive
            ? (preSnap ? lerp(0.38, 0.88, clamp01(t / holdEnd)) : lerp(0.76 - i * 0.12, 0.0, beats.aftermath))
            : 0.0;
          hull
            .setVisible(layerOp > 0.01)
            .setPos(d.cx, d.cy - 0.06, d.cz)
            .setRot(0.14 * spinDir, t * spinSpd * spinDir + i * 0.9, 0.10 * -spinDir)
            .setScale(baseR, baseH, baseR)
            .setOpacity(layerOp)
            .setDissolve(beats.aftermath)
            .setHdr(preSnap ? lerp(0.95, 0.45, beats.holdDip) : lerp(0.95, 2.4, beats.climax))
            .setTime(t);
        }

        // Depth-faded ground contact ring at feet
        if (d.baseRing) {
          const ringR = (0.95 + d.orbs * 0.14) * (1.0 + 0.12 * beats.climax + 0.22 * beats.aftermath);
          const ringOp = activeLayers > 0
            ? (preSnap ? 0.55 : lerp(0.82, 0.0, beats.aftermath))
            : 0.0;
          d.baseRing
            .setVisible(ringOp > 0.01)
            .setPos(d.fx, 0.06, d.fz)
            .setRot(0, -t * 1.6, 0)
            .setScale(ringR, 1.0, ringR)
            .setOpacity(ringOp)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.15, 2.4, beats.climax) * (1.0 - 0.5 * beats.aftermath))
            .setTime(t);
        }

        // Vertex seam nodes, orb-collapse, +15% MS vector ticks & peeling triangle facets
        if (d.verts) {
          const backX = -Math.sin(yaw);
          const backZ = -Math.cos(yaw);
          for (let i = 0; i < vertCount; i += 1) {
            if (activeLayers <= 0 && beats.aftermath <= 0.01) {
              hideInst(d.verts, i);
              continue;
            }
            if (preSnap && i < d.orbs) {
              // Spent orbs collapse rapidly from orbit into chest
              const colU = easeInQuad(clamp01(t / holdEnd));
              const ang = (i / d.orbs) * TAU + t * 5.0;
              const rad = lerp(0.72, 0.08, colU);
              const s = lerp(0.24, 0.14, colU);
              d.verts.setInstance(
                i,
                d.cx + Math.cos(ang) * rad,
                d.cy + Math.sin(i * 2.0) * 0.12 * (1.0 - colU),
                d.cz + Math.sin(ang) * rad,
                t * 8.0, t * 10.0, i,
                s, s, s,
                PAL_W.hexCore,
                lerp(1.4, 2.4, colU),
              );
              continue;
            }

            if (i < 3) {
              // +15% MS trailing teal vector ticks behind Model
              const tickU = (t * 2.2 + i * 0.33) % 1.0;
              const tx = d.fx + backX * (0.45 + tickU * 0.85) + (i - 1) * 0.18 * backZ;
              const ty = 0.22 + (i % 2) * 0.22;
              const tz = d.fz + backZ * (0.45 + tickU * 0.85) - (i - 1) * 0.18 * backX;
              const ts = 0.16 * Math.sin(tickU * Math.PI) * (1.0 - beats.aftermath);
              d.verts.setInstance(
                i, tx, ty, tz, HALF_PI, yaw, 0,
                ts * 0.65, ts * 1.75, ts * 0.65,
                PAL_W.hexMid, 1.35,
              );
            } else {
              // Glowing regression hull vertex facets (peeling outward on expiry)
              const layerIdx = (i - 3) % d.orbs;
              if (layerIdx >= activeLayers && beats.aftermath < 0.01) {
                hideInst(d.verts, i);
                continue;
              }
              const sDir = layerIdx % 2 === 0 ? 1.0 : -1.0;
              const ang = hash01(d.seed, i) * TAU + t * (0.85 + layerIdx * 0.25) * sDir;
              const elev = (hash01(d.seed, i + 40) - 0.5) * 1.15;
              const peel = easeOutCubic(beats.aftermath);
              const rad = (0.82 + layerIdx * 0.18) * snapTight + peel * 0.85;
              const vx = d.cx + Math.cos(ang) * rad;
              const vy = d.cy + elev + peel * (0.25 + hash01(d.seed, i + 80) * 0.55);
              const vz = d.cz + Math.sin(ang) * rad;
              const vs = 0.15 * (1.0 - peel) * (preSnap ? clamp01(t / holdEnd) : 1.0);
              d.verts.setInstance(
                i, vx, vy, vz,
                t * 2.4 + i + peel * 5.0,
                ang,
                peel * 4.0,
                vs, vs * 1.25, vs * 0.6,
                beats.climax > 0.2 ? PAL_W.hexCore : PAL_W.hexMid,
                lerp(1.15, 2.4, beats.climax) * (1.0 - peel * 0.6),
              );
            }
          }
        }
      },
    });

    // Return true: self-buff has no telegraph.js / land(); replaces legacy buff shapes
    return true;
  },
};

// -----------------------------------------------------------------------------
// E — Random Forest (`place`, barrier, spend 0-3 orbs) | Spline Tendrils
// -----------------------------------------------------------------------------
const e = {
  upgraded: true,
  topology: 'Spline Tendrils',

  cast(k, m) {
    // Secondary wire event: overlapping enemy rooted by decision-branch roots (700 + 250*orbs ms)
    if (m && m.k === 'hit') {
      const targetId = m.id;
      if (targetId == null || !k.ent(targetId)) return true;
      const orbs = resolveOrbs(k, m, 0, 0);
      const rootDur = (700 + 250 * orbs) / 1000;
      const clampCount = k.lite ? 4 : 6;
      k.spawnEffect({
        dur: rootDur,
        buildupEnd: 0.04,
        telegraphEnd: 0.04,
        holdStart: 0.0,
        holdEnd: 0.04,
        climaxEnd: 0.12,
        sustainEnd: Math.max(0.18, rootDur - 0.18),
        hdrPeak: 2.2,
        onInit(ctx) {
          ctx.data.ring = ctx.mesh('sigil', 'plane', {
            style: 0,
            primary: PAL_E.mid,
            secondary: PAL_E.dark,
            core: PAL_E.core,
            spinDir: 0.6,
          });
          ctx.data.roots = ctx.swarmInstanced('box', {
            mode: 'custom',
            manual: true,
            count: clampCount,
            life: rootDur,
            colorA: PAL_E.dark,
            colorB: PAL_E.mid,
            hdr: 1.45,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;
          if (!k.ent(targetId)) {
            if (d.ring) d.ring.setVisible(false);
            for (let i = 0; i < clampCount; i += 1) hideInst(d.roots, i);
            return;
          }
          k.socketPos(targetId, 'feet', _v0);
          const grow = easeOutBack(clamp01(t / 0.11));
          const fade = 1.0 - beats.aftermath;
          if (d.ring) {
            const rs = 1.15 * grow;
            d.ring
              .setVisible(fade > 0.01)
              .setPos(_v0.x, 0.07, _v0.z)
              .setRot(-HALF_PI, 0, t * 0.9)
              .setScale(rs, rs, 1)
              .setOpacity(0.75 * fade)
              .setTime(t);
          }
          if (d.roots) {
            for (let i = 0; i < clampCount; i += 1) {
              const ang = (i / clampCount) * TAU;
              const rad = 0.42;
              const h = 0.72 * grow * fade;
              const bx = _v0.x + Math.cos(ang) * rad;
              const bz = _v0.z + Math.sin(ang) * rad;
              // Lean inward toward victim ankles
              const ry = Math.atan2(-Math.sin(ang), Math.cos(ang));
              const rz = 0.36;
              d.roots.setInstance(
                i,
                bx - Math.cos(ang) * 0.12,
                h * 0.45,
                bz - Math.sin(ang) * 0.12,
                0, ry, rz,
                0.08 * fade, h, 0.08 * fade,
                i % 2 === 0 ? PAL_E.hexMid : PAL_E.hexCore,
                lerp(1.2, 2.2, beats.climax),
              );
            }
          }
        },
      });
      return true;
    }

    if (m && m.k && m.k !== 'obj') return false;

    const me = k.me(m, _meTmp);
    const hasLine = m && fin(m.x, m.y, m.x2, m.y2);
    const rawLenSim = hasLine ? Math.hypot(m.x2 - m.x, m.y2 - m.y) : 360;
    const inferredOrbs = hasLine && rawLenSim > 375 ? Math.round((rawLenSim / 360 - 1) / 0.12) : 0;
    const orbs = resolveOrbs(k, m, 0, inferredOrbs);

    let x1;
    let y1;
    let x2;
    let y2;
    if (hasLine) {
      x1 = m.x;
      y1 = m.y;
      x2 = m.x2;
      y2 = m.y2;
    } else {
      const pt = k.at(m);
      const aimAng = Math.atan2(pt.y - me.y, pt.x - me.x);
      const perp = aimAng + HALF_PI;
      const halfL = 180 * (1 + 0.12 * orbs);
      x1 = pt.x - Math.cos(perp) * halfL;
      y1 = pt.y - Math.sin(perp) * halfL;
      x2 = pt.x + Math.cos(perp) * halfL;
      y2 = pt.y + Math.sin(perp) * halfL;
    }

    const ax = x1 * S;
    const az = y1 * S;
    const bx = x2 * S;
    const bz = y2 * S;
    const dx = bx - ax;
    const dz = bz - az;
    const wallLen = Math.max(1.2, Math.hypot(dx, dz));
    const ux = dx / wallLen;
    const uz = dz / wallLen;
    const midX = (ax + bx) * 0.5;
    const midZ = (az + bz) * 0.5;
    const thickW = Math.max(0.44, ((m && m.thick) || 44) * S);
    const wallYawX = Math.atan2(-uz, ux); // aligns local +X to wall axis (ux, uz)
    const wallYawZ = Math.atan2(dx, dz);  // aligns local +Z to wall axis (ux, uz)

    const treeCount = 5 + orbs; // 5 trunks at 0 orbs up to 8 trunks at 3 orbs
    const segsPerTree = k.lite ? 3 : 7; // mobile: trunk + 2 L1 branches; desktop: trunk + 2 L1 + 4 L2
    const leavesPerTree = k.lite ? 2 : 4;
    const lifeSec = Math.max(0.8, ((m && m.ms) || 3500) / 1000);
    const aftermathDur = 0.42;
    const totalDur = lifeSec + aftermathDur;
    const holdStart = 0.045;
    const holdEnd = 0.105; // exact 60 ms underground root-node fracture hold

    if (m && m.sid != null) {
      k.recoil(m.sid, 'e', 0.45);
      k.pulseRim(m.sid, PAL_E.hexMid, 1.2, 0.28);
      k.socketPos(m.sid, 'chest', _v0);
    } else {
      _v0.set(me.x * S, 1.05, me.y * S);
    }
    const cx0 = _v0.x;
    const cy0 = _v0.y;
    const cz0 = _v0.z;

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: holdStart,
      telegraphEnd: holdEnd,
      holdStart,
      holdEnd,
      climaxEnd: 0.24,
      sustainEnd: lifeSec,
      hdrPeak: 2.6,
      onInit(ctx) {
        const d = ctx.data;
        d.ax = ax;
        d.az = az;
        d.ux = ux;
        d.uz = uz;
        d.midX = midX;
        d.midZ = midZ;
        d.wallLen = wallLen;
        d.thickW = thickW;
        d.wallYawX = wallYawX;
        d.wallYawZ = wallYawZ;
        d.treeCount = treeCount;
        d.segsPerTree = segsPerTree;
        d.leavesPerTree = leavesPerTree;
        d.orbs = orbs;
        d.cx = cx0;
        d.cy = cy0;
        d.cz = cz0;
        d.climaxFired = false;
        d.seed = (ctx.rng() * 0x7fffffff) | 0;

        // 1. Depth-faded root-floor fracture contact seam (faultSlab runs along local +Z)
        d.rootSeam = ctx.mesh('solid', 'faultSlab', {
          dark: PAL_E.dark,
          mid: PAL_E.mid,
          core: PAL_E.core,
          fresnelPower: 2.0,
          contactWidth: 0.65,
          hdrBoost: 1.0,
        });

        // 2. Interlocking geometric canopy barrier frame (cageFrame runs along local +X)
        d.canopyFrame = ctx.mesh('dome', 'cageFrame', {
          base: PAL_E.dark,
          rim: PAL_E.mid,
          hot: PAL_E.core,
          fresnelPower: 1.85,
          contactWidth: 0.55,
          hdrBoost: 1.0,
          additive: false,
        });

        // 3. Procedural branching binary-decision tree trunks & binary split branches
        d.branches = ctx.swarmInstanced('box', {
          mode: 'custom',
          manual: true,
          count: treeCount * segsPerTree,
          life: totalDur,
          colorA: PAL_E.dark,
          colorB: PAL_E.mid,
          hdr: 1.15,
        });

        // 4. Terminal leaf-node prisms + spent orbs arcing onto the target line
        d.leaves = ctx.swarmInstanced('shard', {
          mode: 'custom',
          manual: true,
          count: treeCount * leavesPerTree + orbs,
          life: totalDur,
          colorA: PAL_E.mid,
          colorB: PAL_E.core,
          hdr: 2.1,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const preErupt = t < holdEnd;
        const crackU = t >= holdStart ? clamp01((t - holdStart) / (holdEnd - holdStart)) : 0;
        const eruptT = preErupt ? 0 : t - holdEnd;

        // Progressive growth curves: trunk -> L1 binary split -> L2 binary split -> leaf-node prisms
        const trunkGrow = preErupt ? 0.16 * crackU : easeOutBack(clamp01(eruptT / 0.11));
        const l1Grow = preErupt ? 0 : easeOutCubic(clamp01((eruptT - 0.04) / 0.11));
        const l2Grow = preErupt ? 0 : easeOutCubic(clamp01((eruptT - 0.09) / 0.12));
        const leafGrow = preErupt ? 0 : easeOutBack(clamp01((eruptT - 0.11) / 0.12));

        // Beat 5: leaf nodes wink out first (aftermath 0..0.45), then withered bark dissolves downward (0.32..1.0)
        const leafAlive = 1.0 - smoothstep(0.0, 0.45, beats.aftermath);
        const barkAlive = 1.0 - smoothstep(0.32, 1.0, beats.aftermath);
        const sinkY = smoothstep(0.32, 1.0, beats.aftermath) * 0.55;

        // One-shot climax ground thump + light on forward crossing of 105 ms
        if (!d.climaxFired && !preErupt && dt > 0) {
          d.climaxFired = true;
          _impPos.set(d.midX, 0.55, d.midZ);
          k.impactPost(_ePostOpts);
          k.bloomPulse(0.42, 0.16);
          k.lightWorld(d.midX, 1.1, d.midZ, PAL_E.hexMid, 6.0, 0.36);
          k.shake(0.07);
        }

        // 1. Root-floor fracture seam along wall axis (+Z)
        if (d.rootSeam) {
          const seamH = preErupt ? lerp(0.04, 0.26, crackU) : lerp(0.42, 0.06, beats.aftermath);
          const seamOp = t < holdStart ? smoothstep(0, holdStart, t) * 0.65 : barkAlive * 0.92;
          d.rootSeam
            .setVisible(seamOp > 0.01)
            .setPos(d.ax, 0.01, d.az)
            .setRot(0, d.wallYawZ, 0)
            .setScale(d.thickW / 0.32, seamH, d.wallLen)
            .setOpacity(seamOp)
            .setDissolve(smoothstep(0.35, 1.0, beats.aftermath))
            .setHdr(preErupt ? lerp(0.8, 0.45, beats.holdDip) : lerp(0.95, 2.6, beats.climax))
            .setTime(t);
        }

        // 2. Interlocking canopy barrier volume (unmistakable impassable wall readability)
        if (d.canopyFrame) {
          const cfH = 1.42 * l1Grow * barkAlive;
          const cfOp = l1Grow * barkAlive * 0.52;
          d.canopyFrame
            .setVisible(cfOp > 0.01)
            .setPos(d.midX, 0.04, d.midZ)
            .setRot(0, d.wallYawX, 0)
            .setScale(d.wallLen, Math.max(0.01, cfH), d.thickW * 0.96)
            .setOpacity(cfOp)
            .setDissolve(smoothstep(0.30, 1.0, beats.aftermath))
            .setHdr(lerp(0.92, 2.4, beats.climax))
            .setTime(t);
        }

        // 3 & 4. Procedural binary decision-tree trunks, L1/L2 branches & leaf-node prisms
        let bSlot = 0;
        let lSlot = 0;
        const leafHdr = lerp(1.12, 2.6, beats.climax);
        const branchHdr = lerp(0.95, 1.75, beats.climax);
        const sway = Math.sin(t * 2.1) * 0.035;

        for (let ti = 0; ti < d.treeCount; ti += 1) {
          const frac = (ti + 0.5) / d.treeCount;
          const jitterAlong = (hash01(d.seed, ti * 13) - 0.5) * 0.14;
          const jitterPerp = (hash01(d.seed, ti * 13 + 1) - 0.5) * (d.thickW * 0.28);
          const px = d.ax + d.ux * (frac * d.wallLen + jitterAlong) - d.uz * jitterPerp;
          const pz = d.az + d.uz * (frac * d.wallLen + jitterAlong) + d.ux * jitterPerp;
          const trunkH = (0.76 + hash01(d.seed, ti * 13 + 2) * 0.24) * trunkGrow * barkAlive;
          const trunkW = 0.145 * barkAlive;

          // Segment 0: Vertical dark bark trunk
          if (d.branches) {
            if (trunkH > 0.02) {
              d.branches.setInstance(
                bSlot,
                px, Math.max(0.02, trunkH * 0.5 - sinkY), pz,
                0, d.wallYawX, sway * (ti % 2 === 0 ? 1 : -1),
                trunkW, trunkH, trunkW,
                PAL_E.hexDark,
                0.85,
              );
            } else {
              hideInst(d.branches, bSlot);
            }
          }
          bSlot += 1;

          const topY = Math.max(0.04, trunkH - sinkY);

          // Level-1 Binary Split (Left: side = -1, Right: side = +1)
          for (let s1 = 0; s1 < 2; s1 += 1) {
            const sign1 = s1 === 0 ? -1 : 1;
            const lean1 = sign1 * (0.56 + hash01(d.seed, ti * 13 + 3 + s1) * 0.16) + sway;
            const yaw1 = d.wallYawX + (hash01(d.seed, ti * 13 + 5 + s1) - 0.5) * 0.42;
            const rz1 = -lean1;
            const dir1X = -Math.sin(rz1) * Math.cos(yaw1);
            const dir1Y = Math.cos(rz1);
            const dir1Z = Math.sin(rz1) * Math.sin(yaw1);
            const len1 = (0.56 + hash01(d.seed, ti * 13 + 7 + s1) * 0.14) * l1Grow * barkAlive;

            if (d.branches) {
              if (len1 > 0.02) {
                d.branches.setInstance(
                  bSlot,
                  px + dir1X * len1 * 0.5,
                  topY + dir1Y * len1 * 0.5,
                  pz + dir1Z * len1 * 0.5,
                  0, yaw1, rz1,
                  0.095 * barkAlive, len1, 0.095 * barkAlive,
                  PAL_E.hexMid,
                  branchHdr,
                );
              } else {
                hideInst(d.branches, bSlot);
              }
            }
            bSlot += 1;

            const tip1X = px + dir1X * len1;
            const tip1Y = topY + dir1Y * len1;
            const tip1Z = pz + dir1Z * len1;

            if (k.lite) {
              // Mobile: terminal leaf-node prism directly on L1 tip
              if (d.leaves) {
                const lScl = 0.26 * leafGrow * leafAlive;
                if (lScl > 0.01) {
                  d.leaves.setInstance(
                    lSlot,
                    tip1X, tip1Y, tip1Z,
                    0.3, yaw1 + t * 0.9, sign1 * 0.4,
                    lScl * 1.15, lScl * 1.35, lScl * 1.15,
                    beats.climax > 0.15 ? PAL_E.hexCore : PAL_E.hexMid,
                    leafHdr,
                  );
                } else {
                  hideInst(d.leaves, lSlot);
                }
              }
              lSlot += 1;
            } else {
              // Desktop: Level-2 Binary Split (2 sub-branches per L1 branch -> 4 interlocking leaf nodes)
              for (let s2 = 0; s2 < 2; s2 += 1) {
                const sign2 = s2 === 0 ? -1 : 1;
                const lean2 = lean1 * 0.68 + sign2 * 0.46;
                const yaw2 = yaw1 + sign2 * 0.32;
                const rz2 = -lean2;
                const dir2X = -Math.sin(rz2) * Math.cos(yaw2);
                const dir2Y = Math.cos(rz2);
                const dir2Z = Math.sin(rz2) * Math.sin(yaw2);
                const len2 = 0.44 * l2Grow * barkAlive;

                if (d.branches) {
                  if (len2 > 0.02) {
                    d.branches.setInstance(
                      bSlot,
                      tip1X + dir2X * len2 * 0.5,
                      tip1Y + dir2Y * len2 * 0.5,
                      tip1Z + dir2Z * len2 * 0.5,
                      0, yaw2, rz2,
                      0.068 * barkAlive, len2, 0.068 * barkAlive,
                      PAL_E.hexMid,
                      branchHdr,
                    );
                  } else {
                    hideInst(d.branches, bSlot);
                  }
                }
                bSlot += 1;

                // Terminal leaf-node prism at L2 binary tip
                if (d.leaves) {
                  const lScl = 0.24 * leafGrow * leafAlive;
                  if (lScl > 0.01) {
                    d.leaves.setInstance(
                      lSlot,
                      tip1X + dir2X * len2,
                      tip1Y + dir2Y * len2,
                      tip1Z + dir2Z * len2,
                      0.25, yaw2 + t * 1.1, sign2 * 0.35,
                      lScl * 1.1, lScl * 1.35, lScl * 1.1,
                      beats.climax > 0.15 || (s1 + s2) === 1 ? PAL_E.hexCore : PAL_E.hexMid,
                      leafHdr,
                    );
                  } else {
                    hideInst(d.leaves, lSlot);
                  }
                }
                lSlot += 1;
              }
            }
          }
        }

        // Spent geodesic orbs arcing onto the barrier line during 0..105 ms
        if (d.leaves && d.orbs > 0) {
          for (let oi = 0; oi < d.orbs; oi += 1) {
            const slot = d.treeCount * d.leavesPerTree + oi;
            if (!preErupt) {
              hideInst(d.leaves, slot);
              continue;
            }
            const orbU = clamp01(t / holdEnd);
            const targetFrac = (oi + 1) / (d.orbs + 1);
            const tx = d.ax + d.ux * (targetFrac * d.wallLen);
            const tz = d.az + d.uz * (targetFrac * d.wallLen);
            evalOrbSpline(d.cx, d.cy, d.cz, tx, 0.18, tz, oi, d.orbs, 1.15, easeOutCubic(orbU), _v1);
            const os = lerp(0.24, 0.14, beats.holdDip);
            d.leaves.setInstance(
              slot, _v1.x, _v1.y, _v1.z,
              t * 7.0, t * 9.0, oi,
              os, os, os,
              PAL_E.hexCore,
              lerp(1.5, 0.65, beats.holdDip),
            );
          }
        }
      },
    });

    // Return true so generic router fallback never doubles wall shapes (objects.js already handled via STYLE_PASSTHROUGH)
    return true;
  },
};

// -----------------------------------------------------------------------------
// R — Big Data (`circle`, pullIn, spend 1-3 orbs) | Gravitational Singularity
// -----------------------------------------------------------------------------
const r = {
  upgraded: true,
  topology: 'Gravitational Singularity',

  cast(k, m) {
    // Secondary wire event: stunned enemy matrix-lock orbits around head (250 * orbs ms)
    if (m && m.k === 'hit') {
      const targetId = m.id;
      if (targetId == null || !k.ent(targetId)) return true;
      const orbs = resolveOrbs(k, m, 1, 1);
      const stunDur = Math.max(0.25, 0.25 * orbs);
      const lockCount = k.lite ? 4 : 6;
      k.spawnEffect({
        dur: stunDur,
        buildupEnd: 0.03,
        telegraphEnd: 0.03,
        holdStart: 0.0,
        holdEnd: 0.03,
        climaxEnd: 0.09,
        sustainEnd: Math.max(0.12, stunDur - 0.08),
        hdrPeak: 2.2,
        onInit(ctx) {
          ctx.data.locks = ctx.swarmInstanced('box', {
            mode: 'custom',
            manual: true,
            count: lockCount,
            life: stunDur,
            colorA: PAL_R.mid,
            colorB: PAL_R.core,
            hdr: 1.7,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const locks = ctx.data.locks;
          if (!locks) return;
          if (!k.ent(targetId)) {
            for (let i = 0; i < lockCount; i += 1) hideInst(locks, i);
            return;
          }
          k.socketPos(targetId, 'head', _v0);
          const fade = 1.0 - beats.aftermath;
          for (let i = 0; i < lockCount; i += 1) {
            const ang = (i / lockCount) * TAU + t * 5.2;
            const rad = 0.46;
            const scl = 0.11 * fade;
            locks.setInstance(
              i,
              _v0.x + Math.cos(ang) * rad,
              _v0.y + 0.26 + Math.sin(ang * 2.0) * 0.05,
              _v0.z + Math.sin(ang) * rad,
              t * 4.0, ang, t * 3.0,
              scl, scl, scl,
              i % 2 === 0 ? PAL_R.hexMid : PAL_R.hexCore,
              lerp(1.4, 2.2, beats.climax),
            );
          }
        },
      });
      return true;
    }

    // Secondary wire event: gravitational pull-in displacement (210 px inward)
    if (m && m.k === 'knock') {
      if (!fin(m.x0, m.y0, m.x1, m.y1)) return true;
      const sx = m.x0 * S;
      const sz = m.y0 * S;
      const ex = m.x1 * S;
      const ez = m.y1 * S;
      const pullDur = 0.28;
      k.spawnEffect({
        dur: pullDur,
        buildupEnd: 0.02,
        telegraphEnd: 0.02,
        holdStart: 0.0,
        holdEnd: 0.02,
        climaxEnd: 0.08,
        sustainEnd: 0.18,
        hdrPeak: 2.4,
        onInit(ctx) {
          ctx.data.arc = ctx.lightning({
            outer: PAL_R.dark,
            mid: PAL_R.mid,
            hot: PAL_R.core,
            hdrBoost: 2.2,
          });
          ctx.data.pullShards = ctx.swarmInstanced('shard', {
            mode: 'arc',
            origin: { x: sx, y: 0.65, z: sz },
            target: { x: ex, y: 0.65, z: ez },
            count: k.lite ? 4 : 7,
            life: pullDur,
            height: 0.22,
            spread: 0.35,
            scaleMin: 0.12,
            scaleMax: 0.22,
            colorA: PAL_R.mid,
            colorB: PAL_R.core,
            hdr: 2.0,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          if (ctx.data.arc) {
            _v0.set(sx, 0.72, sz);
            _v1.set(ex, 0.72, ez);
            const fade = 1.0 - smoothstep(0.08, pullDur, t);
            _arcOpts.seed = 17 + Math.floor(t * 24);
            _arcOpts.widthStart = 0.18 * fade;
            _arcOpts.widthEnd = 0.05 * fade;
            ctx.data.arc
              .update(_v0, _v1, _arcOpts)
              .setOpacity(fade)
              .setTime(t);
          }
        },
      });
      return true;
    }

    if (m && m.k && m.k !== 'circle') return false;

    const pt = k.at(m);
    const inferredOrbs = fin(m && m.r) && m.r > 350 ? Math.round((m.r / 340 - 1) / 0.07) : 1;
    const orbs = resolveOrbs(k, m, 1, inferredOrbs);
    const rSim = fin(m && m.r) ? m.r : Math.round(340 * (1 + 0.07 * orbs));
    const R = rSim * S;
    const wx = pt.x * S;
    const wz = pt.y * S;
    const delay = Math.max(0.25, ((m && m.delay) || 850) / 1000);
    const holdLen = Math.min(0.105, delay * 0.25); // exact 105 ms deep gravitational hush
    const holdStart = Math.max(0.12, delay - holdLen);
    const sustainEnd = delay + 0.70; // 1550 ms
    const totalDur = delay + 1.60;   // 2450 ms
    const shardCount = k.lite ? 20 : 40; // 40 desktop / 20 mobile
    const sid = m ? m.sid : null;

    if (sid != null) {
      k.recoil(sid, 'r', 0.9);
      k.pulseRim(sid, PAL_R.hexMid, 1.75, delay);
      k.socketPos(sid, 'chest', _v0);
      k.socketPos(sid, 'head', _v2);
    } else {
      _v0.set(wx, 1.05, wz);
      _v2.set(wx, 1.65, wz);
    }
    const cx0 = _v0.x;
    const cy0 = _v0.y;
    const cz0 = _v0.z;
    const hx0 = _v2.x;
    const hy0 = _v2.y;
    const hz0 = _v2.z;

    // Pre-computed tilted accretion disc rotation basis (tiltX = 0.46, tiltZ = -0.28)
    const cosTX = Math.cos(0.46);
    const sinTX = Math.sin(0.46);
    const cosTZ = Math.cos(-0.28);
    const sinTZ = Math.sin(-0.28);

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: Math.min(0.24, holdStart * 0.34),
      telegraphEnd: holdStart,
      holdStart,
      holdEnd: delay,
      climaxEnd: delay + 0.10,
      sustainEnd,
      hdrPeak: 3.2,
      onInit(ctx) {
        const d = ctx.data;
        d.wx = wx;
        d.wz = wz;
        d.R = R;
        d.orbs = orbs;
        d.delay = delay;
        d.holdStart = holdStart;
        d.sustainEnd = sustainEnd;
        d.totalDur = totalDur;
        d.cx = cx0;
        d.cy = cy0;
        d.cz = cz0;
        d.hx = hx0;
        d.hy = hy0;
        d.hz = hz0;
        d.seed = (ctx.rng() * 0x7fffffff) | 0;

        // 1. Massive void-teal neural black-hole event horizon sphere
        d.horizon = ctx.mesh('solid', 'icosahedron', {
          dark: PAL_R.dark,
          mid: PAL_R.dark,
          core: PAL_R.mid,
          fresnelPower: 3.3,
          contactWidth: 0.45,
          hdrBoost: 0.85,
          additive: false,
        });

        // 2. Tilted accretion disc wrapping diagonally around the black hole
        d.accretion = ctx.mesh('vortex', 'singularityDisc', {
          outer: PAL_R.dark,
          mid: PAL_R.mid,
          inner: PAL_R.mid,
          hot: PAL_R.core,
          swirlTwist: 4.2,
          spinSpeed: 2.9,
          radialSpeed: -0.95,
          flowStrength: 0.18,
          noiseScaleU: 3.4,
          noiseScaleV: 2.0,
          innerFade: 0.24,
          outerFade: 0.96,
          serration: 0.22,
          hdrBoost: 0.92,
          additive: true,
        });

        // 3. Super-bright cyan-white photon ring burst at climax
        d.photonRing = ctx.mesh('ribbon', 'polarRing', {
          outer: PAL_R.dark,
          mid: PAL_R.mid,
          hot: PAL_R.core,
          scrollSpeed: 4.2,
          hdrBoost: 3.2,
        });

        // 4. Swirling photon vortex floor (low interior alpha during telegraph so targets stay clear)
        d.floorVortex = ctx.mesh('vortex', 'polarRing', {
          outer: PAL_R.dark,
          mid: PAL_R.mid,
          inner: PAL_R.mid,
          hot: PAL_R.core,
          swirlTwist: 3.2,
          spinSpeed: 2.3,
          radialSpeed: -0.68,
          flowStrength: 0.16,
          noiseScaleU: 3.2,
          noiseScaleV: 2.2,
          innerFade: 0.10,
          outerFade: 0.96,
          serration: 0.18,
          hdrBoost: 0.82,
          additive: false,
        });

        // 5. 40 (desktop) / 20 (mobile) orbiting vectorized data shards -> weight-matrix ash
        d.shards = ctx.swarmInstanced('shard', {
          mode: 'custom',
          manual: true,
          count: shardCount,
          life: totalDur,
          colorA: PAL_R.mid,
          colorB: PAL_R.core,
          hdr: 1.65,
        });

        // 6. 1..3 spent geodesic orbs streaking into event horizon + glasses prediction gleam at head
        d.orbsAndGleam = ctx.swarmInstanced('glint', {
          mode: 'custom',
          manual: true,
          count: orbs + 1,
          life: delay + 0.12,
          colorA: PAL_R.mid,
          colorB: PAL_R.core,
          hdr: 2.2,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const preImpact = t < d.delay;
        const teleU = clamp01(t / Math.max(0.01, d.holdStart));
        const holdU = t >= d.holdStart && t < d.delay
          ? clamp01((t - d.holdStart) / Math.max(0.01, d.delay - d.holdStart))
          : 0;
        const postT = preImpact ? 0 : t - d.delay;
        const coreY = 1.44;
        const orbScale = 1.0 + (d.orbs - 1) * 0.14;

        // 1. Pitch-dark void-teal event horizon sphere
        if (d.horizon) {
          let hScl;
          if (preImpact) {
            const grow = lerp(0.18, 1.38 * orbScale, easeOutCubic(teleU));
            hScl = grow * lerp(1.0, 0.70, beats.holdDip); // compresses tight during 105ms hush
          } else if (t < d.sustainEnd) {
            const throb = 1.0 + 0.08 * Math.sin(postT * 18.0);
            hScl = (1.18 * orbScale * throb) + 0.52 * beats.climax;
          } else {
            // Pinches shut cleanly to zero radius
            hScl = 1.18 * orbScale * (1.0 - easeInQuad(beats.aftermath));
          }
          d.horizon
            .setVisible(hScl > 0.015)
            .setPos(d.wx, coreY, d.wz)
            .setRot(t * 0.85, -t * 1.45, t * 0.5)
            .setScale(hScl)
            .setOpacity(preImpact ? smoothstep(0.0, 0.14, teleU) : 1.0 - smoothstep(0.72, 1.0, beats.aftermath))
            .setHdr(preImpact ? lerp(0.88, 0.28, beats.holdDip) : lerp(1.15, 3.2, beats.climax) * (1.0 - 0.65 * beats.aftermath))
            .setTime(t);
        }

        // 2. Tilted accretion disc (aligned strictly to Rx(0.46)*Rz(-0.28) shard orbital plane)
        if (d.accretion) {
          let aRad;
          if (preImpact) {
            aRad = d.R * lerp(0.42, 0.98, easeOutCubic(teleU)) * lerp(1.0, 0.76, beats.holdDip);
          } else {
            aRad = d.R * (lerp(0.92, 1.06, beats.climax) + 0.10 * beats.aftermath);
          }
          const aOp = preImpact
            ? smoothstep(0.0, 0.16, teleU) * 0.68 * (1.0 - 0.35 * beats.holdDip)
            : lerp(0.95, 0.0, beats.aftermath);
          // Freeze shader advection during 105 ms gravitational hush
          const discTime = preImpact && t >= d.holdStart ? d.holdStart : t;
          d.accretion
            .setVisible(aOp > 0.01)
            .setPos(d.wx, coreY, d.wz)
            .setRot(0.46, 0, -0.28)
            .setScale(aRad, 1.25, aRad)
            .setOpacity(aOp)
            .setDissolve(preImpact ? 0 : beats.aftermath)
            .setHdr(preImpact ? lerp(0.92, 0.32, beats.holdDip) : lerp(1.25, 3.2, beats.climax) * (1.0 - 0.6 * beats.aftermath))
            .setTime(discTime);
        }

        // 3. Super-bright cyan-white photon ring burst at exact t = 850 ms
        if (d.photonRing) {
          const pU = preImpact ? 0 : clamp01(postT / 0.48);
          const pOp = !preImpact && pU < 1.0 ? (1.0 - smoothstep(0.18, 1.0, pU)) : 0;
          const pR = d.R * lerp(0.32, 1.12, easeOutExpo(pU));
          d.photonRing
            .setVisible(pOp > 0.01)
            .setPos(d.wx, coreY, d.wz)
            .setRot(0.46, 0, -0.28)
            .setScale(pR, 1.2, pR)
            .setOpacity(pOp)
            .setDissolve(smoothstep(0.35, 1.0, pU))
            .setHdr(lerp(3.2, 0.95, pU))
            .setTime(t);
        }

        // 4. Swirling photon vortex floor (low interior alpha during telegraph for target readability)
        if (d.floorVortex) {
          const fOp = preImpact
            ? 0.22 * smoothstep(0.0, 0.20, teleU) * (1.0 - 0.4 * beats.holdDip)
            : lerp(0.86, 0.0, beats.aftermath);
          const fR = d.R * (preImpact ? lerp(1.0, 0.88, beats.holdDip) : lerp(1.04, 0.82, beats.aftermath));
          d.floorVortex
            .setVisible(fOp > 0.01)
            .setPos(d.wx, 0.06, d.wz)
            .setRot(0, -t * 2.0, 0)
            .setScale(fR, 1.0, fR)
            .setOpacity(fOp)
            .setDissolve(preImpact ? 0 : beats.aftermath)
            .setHdr(preImpact ? 0.72 : lerp(1.18, 2.8, beats.climax) * (1.0 - 0.65 * beats.aftermath))
            .setTime(t);
        }

        // 5. 40 (or 20 mobile) orbiting vectorized data shards -> 105ms hush freeze -> ash drift
        if (d.shards) {
          for (let i = 0; i < shardCount; i += 1) {
            const basePhase = hash01(d.seed, i * 5) * TAU;
            const radialSlot = 0.36 + 0.64 * hash01(d.seed, i * 5 + 1);
            const orbitSpd = 2.4 + hash01(d.seed, i * 5 + 2) * 2.6;
            const bandY = (hash01(d.seed, i * 5 + 3) - 0.5) * 0.42;
            const ashDrift = hash01(d.seed, i * 5 + 4);

            let rad;
            let ang;
            let localY;
            let scl;
            let hdr;
            let colHex;

            if (t < d.holdStart) {
              // Spiral progressively inward across exact R
              rad = d.R * radialSlot * lerp(1.05, 0.68, teleU);
              ang = basePhase + t * orbitSpd;
              localY = bandY * lerp(1.2, 0.65, teleU);
              scl = (0.18 + 0.14 * ashDrift) * smoothstep(0.0, 0.18, teleU);
              hdr = i % 4 === 0 ? 1.45 : 0.92;
              colHex = i % 4 === 0 ? PAL_R.hexCore : PAL_R.hexMid;
            } else if (preImpact) {
              // 105 ms deep gravitational hush: freeze angular motion & compress inward 32%
              rad = d.R * radialSlot * 0.68 * lerp(1.0, 0.68, easeInQuad(holdU));
              ang = basePhase + d.holdStart * orbitSpd;
              localY = bandY * 0.65 * (1.0 - 0.45 * holdU);
              scl = (0.18 + 0.14 * ashDrift) * lerp(1.0, 0.72, beats.holdDip);
              hdr = lerp(0.85, 0.32, beats.holdDip);
              colHex = PAL_R.hexDark;
            } else if (t < d.sustainEnd) {
              // Super-bright cyan-white photon ring burst & orbiting vortex sustain
              const burstU = clamp01(postT / 0.25);
              rad = d.R * radialSlot * lerp(0.46, 0.96, easeOutExpo(burstU));
              ang = basePhase + d.holdStart * orbitSpd + postT * orbitSpd * 1.65;
              localY = bandY * lerp(0.3, 0.9, burstU);
              scl = (0.20 + 0.14 * ashDrift) * (1.0 + 0.45 * beats.climax);
              hdr = lerp(1.25, 3.1, beats.climax);
              colHex = beats.climax > 0.25 || i % 3 === 0 ? PAL_R.hexCore : PAL_R.hexMid;
            } else {
              // Cooling weight-matrix ash drifting outward and gently upward
              const ashU = beats.aftermath;
              rad = d.R * radialSlot * (0.96 + ashU * (0.25 + ashDrift * 0.35));
              ang = basePhase + d.holdStart * orbitSpd + (d.sustainEnd - d.delay) * orbitSpd * 1.65 + ashU * 0.9;
              localY = bandY * 0.9 + ashU * (0.45 + ashDrift * 0.85);
              scl = (0.18 + 0.12 * ashDrift) * (1.0 - ashU);
              hdr = lerp(0.85, 0.22, ashU);
              colHex = ashU > 0.55 ? PAL_R.hexDark : PAL_R.hexMid;
            }

            if (scl <= 0.004) {
              hideInst(d.shards, i);
              continue;
            }

            // Local disc point -> apply tilted accretion plane (Rz(-0.28) then Rx(0.46))
            const lx = Math.cos(ang) * rad;
            const ly = localY;
            const lz = Math.sin(ang) * rad;
            const tx1 = lx * cosTZ - ly * sinTZ;
            const ty1 = lx * sinTZ + ly * cosTZ;
            const tz1 = lz;
            const wxS = d.wx + tx1;
            const wyS = Math.max(0.08, coreY + ty1 * cosTX - tz1 * sinTX);
            const wzS = d.wz + ty1 * sinTX + tz1 * cosTX;

            d.shards.setInstance(
              i, wxS, wyS, wzS,
              0.46, -ang, -0.28,
              scl * 0.65, scl * 1.85, scl * 0.65,
              colHex, hdr,
            );
          }
        }

        // 6. 1..3 spent geodesic orbs spiraling into event horizon + glasses prediction gleam
        if (d.orbsAndGleam) {
          const orbFlightDur = Math.min(0.32, d.holdStart * 0.55);
          for (let oi = 0; oi < d.orbs; oi += 1) {
            if (t >= orbFlightDur) {
              hideInst(d.orbsAndGleam, oi);
              continue;
            }
            const u = easeOutCubic(clamp01(t / orbFlightDur));
            evalOrbSpline(d.cx, d.cy, d.cz, d.wx, coreY, d.wz, oi, d.orbs, 1.55, u, _v1);
            // Add converging spiral twist as orbs approach event horizon
            const spAng = u * TAU * 1.4 + oi * 2.094;
            const spRad = (1.0 - u) * 0.55;
            const os = lerp(0.28, 0.14, u);
            d.orbsAndGleam.setInstance(
              oi,
              _v1.x + Math.cos(spAng) * spRad,
              _v1.y,
              _v1.z + Math.sin(spAng) * spRad,
              0, 0, 0,
              os, os, os,
              PAL_R.hexCore,
              2.2,
            );
          }

          // Caster head glasses prediction gleam during the 850 ms windup
          const gleamSlot = d.orbs;
          if (preImpact) {
            if (sid != null && k.ent(sid)) {
              k.socketPos(sid, 'head', _v2);
              d.hx = _v2.x;
              d.hy = _v2.y;
              d.hz = _v2.z;
            }
            const pulse = 0.5 + 0.5 * Math.sin(t * 16.0);
            const gs = (0.22 + 0.14 * pulse) * (1.0 - 0.55 * beats.holdDip);
            d.orbsAndGleam.setInstance(
              gleamSlot, d.hx, d.hy + 0.04, d.hz,
              0, 0, 0, gs, gs * 0.55, gs,
              PAL_R.hexCore,
              lerp(1.75, 2.5, pulse) * (1.0 - 0.6 * beats.holdDip),
            );
          } else {
            hideInst(d.orbsAndGleam, gleamSlot);
          }
        }
      },
    });

    // Return false so router.js preserves authoritative telegraph.js + calls r.land() at 850 ms
    return false;
  },

  land(k, m, x, y) {
    const inferredOrbs = fin(m && m.r) && m.r > 350 ? Math.round((m.r / 340 - 1) / 0.07) : 1;
    const orbs = resolveOrbs(k, m, 1, inferredOrbs);
    _impPos.set(x * S, 1.44, y * S);

    // 3-frame Einstein-ring gravitational lensing crunch (auto-clamped under reducedMotion / lite)
    k.impactPost({
      worldPos: _impPos,
      blackHoleMass: 0.48,
      blackHoleRadius: 0.14 + (orbs - 1) * 0.015,
      shockwave: 0.40,
      shockDur: 0.42,
      impactFrame: 0.62,
      impactMode: 2,
      impactDur: 0.055,
      chroma: 0.016,
      flash: 0.34,
      colorWash: 0.22,
      washA: PAL_R.mid,
      washB: PAL_R.core,
      dur: 0.55,
    });
    k.bloomPulse(0.55, 0.30);
    k.shake(0.24);
    k.light(x, y, 1.45, PAL_R.hexMid, 12.0, 0.52);
  },
};

export default { atk, q, w, e, r };

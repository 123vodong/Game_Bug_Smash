/**
 * Tester (`tester` — the QA Sniper) AAA 3D VFX Module.
 *
 * Implements all 5 locked 3D silhouettes, programmer-office QA tooling motifs,
 * 3-value HDR selective-bloom palettes (hot cores > 1.05), 5-beat choreography
 * (50-110ms pre-impact hold + climax), depth-softened shaders, and bone/socket anchors:
 *  - AA : Linear Rail     — brass unit-assertion needle + white crosshair fletching tail
 *  - Q  : Linear Rail     — telescoping vernier-caliper railgun lance (hold-charge + pierce)
 *  - W  : Flocking Swarm  — quad-rotor QA camera rig + 12 orbiting micro-lens drones + 650px scan frustum
 *  - E  : Catenary Chains — recoil-launched rectangular boundary-test grapple net + corner stakes
 *  - R  : Linear Rail     — global crimson-amber laser sightline + orbital rail-slug + 5 acoustic shock cones
 *
 * Plain ES module (Three.js r160), zero Math.random(), zero per-frame allocations,
 * and 100% pure parametric evaluateAt(t) scrubbability.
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
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: { dark: '#331D05', mid: '#FF9800', core: '#FFF6E0', hexMid: 0xff9800, hexCore: 0xfff6e0, hdr: 2.1 },
  q:  { dark: '#381E04', mid: '#FFAD33', core: '#FFFFFF', hexMid: 0xffad33, hexCore: 0xffffff, hexSpot: 0xff4048, hdr: 2.9 },
  w:  { dark: '#362006', mid: '#FF9800', core: '#FFF3B0', hexMid: 0xff9800, hexCore: 0xfff3b0, hexLock: 0xff3b3b, hdr: 2.4 },
  e:  { dark: '#2E1F0C', mid: '#FF9800', core: '#FFFFFF', hexMid: 0xff9800, hexCore: 0xffffff, hexDark: 0x2e1f0c, hdr: 2.4 },
  r:  { dark: '#3D0B12', mid: '#FF575E', core: '#FFFFFF', hexMid: 0xff575e, hexCore: 0xffffff, hexDark: 0x3d0b12, hdr: 3.2 },
};

// Module-level pre-allocated scratch vectors (zero per-frame heap allocation)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _trailPt = new THREE.Vector3();

// Pre-allocated topology index tables for E catenary grapple net (4 outer edges + 2 diagonals)
const NET_EDGE_A = [0, 1, 2, 3, 0, 1];
const NET_EDGE_B = [1, 2, 3, 0, 2, 3];

// Active per-caster handle registries (bounded, replaced cleanly on recast/end)
const activeCharges = new Map();
const activeDrones = new Map();
const activeGlobalPings = new Map();

// ---------------------------------------------------------------------------
// Shared Pure Helpers (Zero Allocation, Deterministic)
// ---------------------------------------------------------------------------
function hasBuffToken(buffs, token) {
  if (!buffs) return false;
  const s = String(buffs);
  return s === token || s.startsWith(token + ',') || s.endsWith(',' + token) || s.includes(',' + token + ',');
}

function isSpotted(k, entityId) {
  if (entityId == null || typeof k.ent !== 'function') return false;
  const e = k.ent(entityId);
  return !!(e && hasBuffToken(e.buffs, 'spotted'));
}

function resolveAimDir(k, m, outDxDy) {
  if (fin(m.dx) && fin(m.dy)) {
    const l = Math.hypot(m.dx, m.dy);
    if (l > 1e-4) {
      outDxDy.x = m.dx / l;
      outDxDy.z = m.dy / l;
      return outDxDy;
    }
  }
  if (fin(m.x0, m.y0, m.x1, m.y1)) {
    const dx = m.x1 - m.x0;
    const dy = m.y1 - m.y0;
    const l = Math.hypot(dx, dy);
    if (l > 1e-4) {
      outDxDy.x = dx / l;
      outDxDy.z = dy / l;
      return outDxDy;
    }
  }
  if (fin(m.a)) {
    outDxDy.x = Math.cos(m.a);
    outDxDy.z = Math.sin(m.a);
    return outDxDy;
  }
  const b = k.socketBasis(m.sid, 'weapon_tip', _v1, _dir);
  const l = Math.hypot(b.dir.x, b.dir.z);
  if (l > 1e-4) {
    outDxDy.x = b.dir.x / l;
    outDxDy.z = b.dir.z / l;
    return outDxDy;
  }
  outDxDy.x = 1;
  outDxDy.z = 0;
  return outDxDy;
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
  const count = steps > 1 ? steps : 4;
  for (let i = 1; i <= count; i += 1) {
    const f = i / count;
    const u = lerp(u0, u1, f);
    _trailPt.set(lerp(ox, ex, u), lerp(oy, ey, u), lerp(oz, ez, u));
    trail.push(_trailPt, camPos, width);
  }
  trail.setVisible(true);
}

/**
 * Places a 3D beam/bar instance connecting (ax, ay, az) -> (bx, by, bz) inside a custom InstancedMesh group.
 * Solves exact XYZ Euler angles so local +Z aligns cleanly with (dx, dy, dz) in all directions.
 */
function placeSegmentInstance(group, idx, ax, ay, az, bx, by, bz, thickness, colorHex, hdr) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len <= 1e-4 || thickness <= 1e-4) {
    group.setInstance(idx, 0, 0, 0, 0, 0, 0, 0, 0, 0);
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
  group.setInstance(idx, mx, my, mz, rx, ry, 0, thickness, thickness, len, colorHex, hdr);
}

// ---------------------------------------------------------------------------
// 1. Basic Attack (AA) — Brass Unit-Assertion Needle + Crosshair Fletching
// ---------------------------------------------------------------------------
function fireAutoAttack(k, a, fromPos, toPos) {
  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx = toPos.x;
  const ty = toPos.y;
  const tz = toPos.z;

  const dist = Math.hypot(tx - fx, tz - fz);
  const holdSec = 0.03; // 30ms bolt cock
  const flightSec = Math.min(0.65, Math.max(0.045, dist / 21.5)); // 2150 px/s = 21.5 u/s
  const fadeSec = 0.14;
  const dur = holdSec + flightSec + fadeSec;

  if (a && a.f != null) {
    k.recoil(a.f, 'atk', 0.35);
    k.pulseRim(a.f, PAL.aa.hexMid, 0.85, 0.14);
  }

  k.spawnEffect({
    dur,
    buildupEnd: holdSec,
    telegraphEnd: holdSec,
    holdStart: 0.008,
    holdEnd: holdSec,
    climaxEnd: holdSec + 0.05,
    sustainEnd: holdSec + flightSec,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Beveled brass-to-white assertion needle body oriented along +Z
      d.needle = ctx.mesh('beam', 'beam', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.aa.hdr,
        additive: true,
      });
      // White crosshair fletching / muzzle tick / max-range horizontal blink
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
        spinDir: 1.4,
      });
      // Taut 4-point assertion ribbon trail
      d.trail = ctx.trail({
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        scrollSpeed: 4.0,
        hdrBoost: 1.85,
      });
      d.len = Math.min(0.95, Math.max(0.45, dist * 0.22));
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inHold = t < holdSec;
      const flightU = clamp01((t - holdSec) / flightSec);
      const afterU = clamp01((t - (holdSec + flightSec)) / fadeSec);

      if (d.needle) {
        if (inHold || afterU >= 1) {
          d.needle.setVisible(false);
        } else {
          const headU = flightU;
          const tailU = Math.max(0, headU - d.len / Math.max(0.2, dist));
          const px = lerp(fx, tx, tailU);
          const py = lerp(fy, ty, tailU);
          const pz = lerp(fz, tz, tailU);
          const segLen = Math.max(0.18, (headU - tailU) * dist);
          d.needle.mesh.position.set(px, py, pz);
          d.needle.mesh.lookAt(tx, ty, tz);
          d.needle.setScale(0.32, 0.32, segLen);
          d.needle.setOpacity((1 - afterU) * (0.85 + 0.15 * beats.climax));
          d.needle.setDissolve(afterU);
          d.needle.setHdr(PAL.aa.hdr * (0.88 + 0.18 * beats.climax));
          d.needle.setTime(t);
          d.needle.setVisible(true);
        }
      }

      if (d.reticle) {
        if (inHold) {
          // 30ms bolt-cock white-gold crosshair tick on weapon_tip
          const u = remap(t, 0, holdSec);
          const sz = lerp(0.58, 0.28, easeOutQuad(u));
          d.reticle.mesh.position.set(fx, fy, fz);
          d.reticle.mesh.lookAt(tx, ty, tz);
          d.reticle.setScale(sz, sz, 1);
          d.reticle.setOpacity(0.95 * (1 - 0.35 * u));
          d.reticle.setTime(t * 2.2);
          d.reticle.setVisible(true);
        } else if (afterU <= 0.001) {
          // Crisp white crosshair fletching riding needle tail during flight
          const tailU = Math.max(0, flightU - (d.len * 0.85) / Math.max(0.2, dist));
          const px = lerp(fx, tx, tailU);
          const py = lerp(fy, ty, tailU);
          const pz = lerp(fz, tz, tailU);
          d.reticle.mesh.position.set(px, py, pz);
          d.reticle.mesh.lookAt(tx, ty, tz);
          d.reticle.setScale(0.30, 0.30, 1);
          d.reticle.setOpacity(0.9);
          d.reticle.setTime(t * 3.0);
          d.reticle.setVisible(true);
        } else {
          // Fading horizontal crosshair dash on miss / max-range fade
          d.reticle.setPos(tx, ty, tz);
          d.reticle.setRot(-HALF_PI, 0, 0);
          d.reticle.setScale(lerp(0.45, 0.72, afterU), lerp(0.18, 0.05, afterU), 1);
          d.reticle.setOpacity(Math.max(0, (1 - afterU) * 0.75));
          d.reticle.setTime(t);
          d.reticle.setVisible(afterU < 0.98);
        }
      }

      if (d.trail) {
        if (inHold) {
          d.trail.setVisible(false);
        } else {
          const spanU = Math.min(0.45, 1.35 / Math.max(0.3, dist));
          populateSegmentTrail(
            d.trail,
            fx, fy, fz,
            tx, ty, tz,
            flightU,
            spanU,
            4,
            0.095 * (1 - afterU),
            ctx.cameraPos,
          );
          d.trail.setOpacity(1 - afterU);
          d.trail.setDissolve(afterU * 0.85);
          d.trail.setTime(t);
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
  const spotted = a && a.t != null ? isSpotted(k, a.t) : false;

  if (a && a.t != null) {
    k.pulseRim(a.t, spotted ? PAL.q.hexSpot : PAL.aa.hexMid, spotted ? 1.15 : 0.8, 0.14);
  }

  k.spawnEffect({
    dur: 0.24,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.08,
    sustainEnd: 0.14,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Razor orange spark needle pop
      d.needle = ctx.mesh('beam', 'beam', {
        dark: PAL.aa.dark,
        mid: spotted ? '#FF575E' : PAL.aa.mid,
        core: PAL.aa.core,
        scrollSpeed: 6.0,
        hdrBoost: PAL.aa.hdr,
      });
      // 100ms miniature pass/fail tick crosshair
      d.tick = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: spotted ? '#FF575E' : PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
        spinDir: 2.0,
      });
      // 4 seeded brass sparks
      ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        count: 4,
        life: 0.22,
        speedMin: 2.2,
        speedMax: 4.8,
        upMin: 0.8,
        upMax: 2.4,
        gravity: 8.5,
        scaleMin: 0.10,
        scaleMax: 0.18,
        aspectX: 0.5,
        aspectY: 1.6,
        aspectZ: 0.5,
        colorA: PAL.aa.core,
        colorB: spotted ? '#FF575E' : PAL.aa.mid,
        hdr: PAL.aa.hdr,
      });
      d.yaw = ctx.rngRange(0, TWO_PI);
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const tickEnv = 1 - smoothstep(0.05, 0.12, t);
      if (d.tick) {
        const s = lerp(0.32, 0.68, easeOutExpo(remap(t, 0, 0.10)));
        d.tick.setPos(hx, hy, hz);
        d.tick.setRot(-HALF_PI, 0, d.yaw + t * 2.5);
        d.tick.setScale(s, s, 1);
        d.tick.setOpacity(tickEnv * 0.95);
        d.tick.setTime(t * 2.5);
        d.tick.setVisible(tickEnv > 0.01);
      }
      if (d.needle) {
        const u = remap(t, 0, 0.16);
        const len = lerp(0.85, 0.15, u);
        d.needle.setPos(hx - Math.sin(d.yaw) * len * 0.5, hy, hz - Math.cos(d.yaw) * len * 0.5);
        d.needle.setRot(0, d.yaw, 0);
        d.needle.setScale(0.34 * (1 - u * 0.6), 0.34 * (1 - u * 0.6), len);
        d.needle.setOpacity((1 - u) * 0.95);
        d.needle.setDissolve(beats.aftermath);
        d.needle.setHdr(PAL.aa.hdr);
        d.needle.setTime(t);
        d.needle.setVisible(u < 0.98);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 2. Q — Unit Test (projectile, hold) | Topology: Linear Rail
// ---------------------------------------------------------------------------
function stopActiveCharge(sid) {
  if (sid == null) return 0;
  const rec = activeCharges.get(sid);
  if (!rec) return 0;
  activeCharges.delete(sid);
  if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
  return rec.lastFrac || 0;
}

function startQCharge(k, m) {
  const sid = m.sid;
  stopActiveCharge(sid);

  const minMs = fin(m.minMs) ? m.minMs : 250;
  const maxMs = fin(m.maxMs) ? m.maxMs : 1400;
  const minSec = minMs * 0.001;
  const maxSec = Math.max(minSec + 0.05, maxMs * 0.001);
  const dur = maxSec + 0.7; // covers hold + grace window

  k.recoil(sid, 'q', 0.38);
  k.pulseRim(sid, PAL.q.hexMid, 0.95, 0.25);

  const rec = { handle: null, lastFrac: 0 };
  const tickCount = k.lite ? 8 : 14;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: minSec,
    telegraphEnd: maxSec,
    holdStart: maxSec,
    holdEnd: dur,
    climaxEnd: dur,
    sustainEnd: dur,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // 3 concentric 3D vernier-caliper muzzle rings telescoping along weapon_tip
      d.rings = [
        ctx.mesh('ribbon', 'muzzleRing', { dark: PAL.q.dark, mid: PAL.q.mid, core: PAL.q.core, scrollSpeed: 3.4, hdrBoost: 1.4 }),
        ctx.mesh('ribbon', 'muzzleRing', { dark: PAL.q.dark, mid: PAL.q.mid, core: PAL.q.core, scrollSpeed: 4.2, hdrBoost: 1.6 }),
        ctx.mesh('ribbon', 'muzzleRing', { dark: PAL.q.dark, mid: PAL.q.mid, core: PAL.q.core, scrollSpeed: 5.0, hdrBoost: 1.8 }),
      ];
      // Laser-etched rangefinder floor corridor (scales 600->1500px, narrows 75->60px)
      d.floorLine = ctx.mesh('ribbon', 'plane', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 3.2,
        hdrBoost: 1.2,
        additive: true,
      });
      // Visor scope-lock glint on head socket
      d.visorGlint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 1.8,
      });
      // Vernier tick marks lining both edges of the live rangefinder floor corridor
      d.ticks = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: tickCount,
        life: dur + 0.1,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.45,
      });
      d.lastRimBucket = -1;
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const frac = clamp01((t - minSec) / (maxSec - minSec));
      rec.lastFrac = frac;

      // Resolve live weapon_tip and head sockets (falls back deterministically when offline)
      const basis = k.socketBasis(sid, 'weapon_tip', _v0, _dir);
      const ox = basis.pos.x;
      const oy = basis.pos.y;
      const oz = basis.pos.z;
      const dx = basis.dir.x;
      const dz = basis.dir.z;
      const yaw = Math.atan2(dx, dz);
      const planeRotZ = -Math.atan2(dz, dx);

      // Periodic character rim escalation without per-frame spam
      const bucket = Math.floor(t * 6);
      if (bucket !== d.lastRimBucket) {
        d.lastRimBucket = bucket;
        k.pulseRim(sid, PAL.q.hexMid, 0.9 + 0.7 * frac, 0.20);
      }

      // 3 telescoping vernier-caliper muzzle rings tightening inward as charge climbs
      for (let i = 0; i < 3; i += 1) {
        const ring = d.rings[i];
        if (!ring) continue;
        const distOut = 0.22 + i * (0.20 + 0.34 * frac);
        const radius = (0.52 - i * 0.09) * (1.0 - 0.44 * frac);
        const dirSign = (i & 1) === 0 ? 1 : -1;
        const spin = dirSign * t * (2.6 + 5.8 * frac) + i * 1.05;
        ring.setPos(ox + dx * distOut, oy, oz + dz * distOut);
        ring.setRot(0, yaw, spin);
        ring.setScale(radius, radius, 0.34 + 0.16 * frac);
        ring.setOpacity(0.55 + 0.42 * frac);
        ring.setHdr(lerp(1.25, 2.25, frac));
        ring.setTime(t);
        ring.setVisible(true);
      }

      // Live rangefinder floor corridor: range 6.0->15.0 u, width 0.75->0.60 u
      const rangeW = lerp(6.0, 15.0, frac);
      const widthW = lerp(0.75, 0.60, frac);
      const rx = -dz;
      const rz = dx;

      if (d.floorLine) {
        d.floorLine.setPos(ox + dx * rangeW * 0.5, 0.055, oz + dz * rangeW * 0.5);
        d.floorLine.setRot(-HALF_PI, 0, planeRotZ);
        d.floorLine.setScale(rangeW, widthW, 1);
        d.floorLine.setOpacity(0.28 + 0.24 * frac);
        d.floorLine.setHdr(lerp(1.05, 1.55, frac));
        d.floorLine.setTime(t);
        d.floorLine.setVisible(true);
      }

      // Vernier tick-marks along both sides of the corridor
      if (d.ticks) {
        const pairs = Math.floor(d.ticks.count * 0.5);
        const halfW = widthW * 0.52;
        const hdrTick = lerp(1.1, 1.85, frac);
        for (let i = 0; i < pairs; i += 1) {
          const u = (i + 1) / (pairs + 1);
          const distAlong = u * rangeW;
          const isMajor = (i % 3) === 0;
          const tickLen = isMajor ? 0.24 : 0.13;
          const col = isMajor && frac > 0.75 ? PAL.q.hexCore : PAL.q.hexMid;
          const bx = ox + dx * distAlong;
          const bz = oz + dz * distAlong;
          d.ticks.setInstance(i * 2, bx + rx * halfW, 0.07, bz + rz * halfW, 0, yaw, 0, tickLen, 0.035, 0.05, col, hdrTick);
          d.ticks.setInstance(i * 2 + 1, bx - rx * halfW, 0.07, bz - rz * halfW, 0, yaw, 0, tickLen, 0.035, 0.05, col, hdrTick);
        }
        for (let i = pairs * 2; i < d.ticks.count; i += 1) {
          d.ticks.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }

      if (d.visorGlint) {
        k.socketPos(sid, 'head', _v2);
        const pulse = 0.24 + 0.14 * frac + 0.05 * Math.sin(t * 16);
        d.visorGlint.setPos(_v2.x + dx * 0.24, _v2.y + 0.04, _v2.z + dz * 0.24);
        d.visorGlint.setRot(0, yaw, t * 2.2);
        d.visorGlint.setScale(pulse, pulse, 1);
        d.visorGlint.setOpacity(0.55 + 0.45 * frac);
        d.visorGlint.setTime(t * 2.0);
        d.visorGlint.setVisible(true);
      }
    },
  });

  rec.handle = handle;
  if (sid != null) activeCharges.set(sid, rec);
  return true;
}

function fireQProjectile(k, m) {
  const prevFrac = stopActiveCharge(m.sid);
  const me = k.me(m);
  const oxSim = fin(m.x) ? m.x : me.x;
  const oySim = fin(m.y) ? m.y : me.y;
  const dir = resolveAimDir(k, m, _dir);
  const dx = dir.x;
  const dz = dir.z;
  const yaw = Math.atan2(dx, dz);

  const rangeSim = fin(m.range) ? m.range : lerp(600, 1500, prevFrac);
  const widthSim = fin(m.width) ? m.width : lerp(75, 60, clamp01((rangeSim - 600) / 900));
  const speedSim = fin(m.speed) && m.speed > 0 ? m.speed : 1950;
  const chargeFrac = clamp01((rangeSim - 600) / 900);

  const rangeW = rangeSim * S;
  const widthW = widthSim * S;
  const speedW = speedSim * S;

  // Authoritative corridor range/width parity flash
  k.line(oxSim, oySim, dx, dz, rangeSim, widthSim, PAL.q.hexMid, 0.30, 0.18);

  // Socket muzzle world origin (keeps height aligned with weapon_tip)
  k.socketPos(m.sid, 'weapon_tip', _v0);
  const wx0 = fin(m.x) ? oxSim * S : _v0.x;
  const wy0 = Math.max(0.65, _v0.y);
  const wz0 = fin(m.y) ? oySim * S : _v0.z;

  // Beat 3a caliper lock click: 75ms standard, compressed to 40ms on quick tap (< 350ms / < 720px)
  const isQuick = rangeSim < 720;
  const holdDur = isQuick ? 0.040 : 0.075;
  const flightDur = Math.max(0.18, rangeW / speedW); // 307-769ms
  const wakeDur = 0.45;
  const aftermathDur = 0.52;
  const dur = holdDur + flightDur + aftermathDur;

  const sparkCount = k.n(14);

  k.spawnEffect({
    dur,
    buildupEnd: holdDur * 0.4,
    telegraphEnd: holdDur,
    holdStart: 0.0,
    holdEnd: holdDur,
    climaxEnd: holdDur + 0.10,
    sustainEnd: holdDur + Math.max(flightDur, wakeDur),
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // 3 telescoping vernier-caliper muzzle rings -> snap white-hot -> ride lance as acoustic rings
      d.rings = [
        ctx.mesh('ribbon', 'muzzleRing', { dark: PAL.q.dark, mid: PAL.q.mid, core: PAL.q.core, scrollSpeed: 4.0, hdrBoost: PAL.q.hdr }),
        ctx.mesh('ribbon', 'muzzleRing', { dark: PAL.q.dark, mid: PAL.q.mid, core: PAL.q.core, scrollSpeed: 4.5, hdrBoost: PAL.q.hdr }),
        ctx.mesh('ribbon', 'muzzleRing', { dark: PAL.q.dark, mid: PAL.q.mid, core: PAL.q.core, scrollSpeed: 5.0, hdrBoost: PAL.q.hdr }),
      ];
      // Volumetric piercing railgun lance shell (DEPTH_FADE_GLSL + uErode)
      d.lance = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 6.4,
        contactWidth: 0.55,
        hdrBoost: PAL.q.hdr,
      });
      // Razor white-hot 2.9x inner core spine
      d.spine = ctx.mesh('beam', 'beam', {
        dark: PAL.q.mid,
        mid: PAL.q.core,
        core: PAL.q.core,
        scrollSpeed: 8.0,
        contactWidth: 0.35,
        hdrBoost: PAL.q.hdr,
      });
      // DEPTH_FADE_GLSL glowing orange floor scorch lane (erodes to #381E04 soot in Beat 5)
      d.scorch = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 1.8,
        contactWidth: 0.75,
        hdrBoost: 1.35,
        additive: false,
      });
      // Spent brass caliper sparks falling along discharge
      ctx.burstInstanced('shard', {
        origin: { x: wx0 + dx * 0.5, y: wy0, z: wz0 + dz * 0.5 },
        dir: { x: dx, z: dz },
        coneSpread: 0.75,
        count: sparkCount,
        delay: holdDur,
        life: 0.68,
        speedMin: 2.2,
        speedMax: 6.5,
        upMin: 0.6,
        upMax: 2.6,
        gravity: 9.8,
        scaleMin: 0.11,
        scaleMax: 0.22,
        aspectX: 0.45,
        aspectY: 1.5,
        aspectZ: 0.45,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inHold = t < holdDur;

      if (inHold) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.recoil(m.sid, 'q', 0.85);
        k.pulseRim(m.sid, PAL.q.hexMid, 1.55, 0.24);
        _v1.set(wx0 + dx * 1.2, wy0, wz0 + dz * 1.2);
        k.impactPost({
          worldPos: _v1,
          dur: 0.28,
          shockwave: 0.18,
          shockDur: 0.24,
          heatHaze: 0.22,
          washA: PAL.q.mid,
          washB: PAL.q.core,
          colorWash: 0.10,
        });
        k.bloomPulse(0.48, 0.18);
        k.lightWorld(wx0 + dx * 0.8, 1.1, wz0 + dz * 0.8, PAL.q.hexMid, 8.5, 0.34);
      }

      const postT = Math.max(0, t - holdDur);
      const flightU = clamp01(postT / flightDur);
      const headDist = rangeW * flightU;
      const afterU = beats.aftermath;

      // 3 Vernier caliper rings: lock dead-still during holdDip, then trail advancing lance
      for (let i = 0; i < 3; i += 1) {
        const ring = d.rings[i];
        if (!ring) continue;
        if (inHold) {
          const lockU = remap(t, 0, holdDur);
          const tighten = 1.0 - 0.35 * beats.holdDip;
          const distOut = 0.24 + i * (0.28 + 0.22 * chargeFrac);
          const r = (0.44 - i * 0.08) * tighten;
          ring.setPos(wx0 + dx * distOut, wy0, wz0 + dz * distOut);
          ring.setRot(0, yaw, i * 1.05); // dead-still lock click
          ring.setScale(r, r, 0.36);
          ring.setOpacity(0.95);
          ring.setDissolve(0);
          ring.setHdr(lerp(1.4, PAL.q.hdr, easeInQuad(lockU)));
          ring.setTime(0); // frozen during lock-in
          ring.setVisible(true);
        } else {
          const ringDist = Math.max(0.25, headDist - (0.55 + i * 0.95));
          const ringAge = clamp01((postT - i * 0.03) / Math.max(0.25, flightDur * 0.9));
          const r = lerp(0.32, 0.82 + i * 0.12, easeOutCubic(ringAge));
          ring.setPos(wx0 + dx * ringDist, wy0, wz0 + dz * ringDist);
          ring.setRot(0, yaw, (i & 1 ? -1 : 1) * postT * 5.0);
          ring.setScale(r, r, 0.32 * (1 - afterU * 0.6));
          ring.setOpacity(Math.max(0, (1 - ringAge * 0.85) * (1 - afterU)));
          ring.setDissolve(afterU);
          ring.setHdr(lerp(PAL.q.hdr, 1.3, ringAge));
          ring.setTime(t);
          ring.setVisible(ringAge < 0.98 && afterU < 0.98);
        }
      }

      // Piercing volumetric railgun lance + white-hot core spine
      if (d.lance) {
        if (inHold || afterU >= 0.99) {
          d.lance.setVisible(false);
        } else {
          const beamRad = widthW * (1.25 + 0.45 * beats.climax) * (1 - 0.55 * afterU);
          const tailDist = Math.max(0, headDist - Math.min(rangeW, 5.5 + 3.5 * chargeFrac));
          const segLen = Math.max(0.25, headDist - tailDist);
          d.lance.setPos(wx0 + dx * tailDist, wy0, wz0 + dz * tailDist);
          d.lance.setRot(0, yaw, 0);
          d.lance.setScale(beamRad, beamRad * 0.85, segLen);
          d.lance.setOpacity((1 - afterU * 0.85) * 0.95);
          d.lance.setDissolve(afterU);
          d.lance.setHdr(lerp(1.75, PAL.q.hdr, beats.climax));
          d.lance.setTime(t);
          d.lance.setVisible(true);
        }
      }

      if (d.spine) {
        if (inHold || afterU >= 0.85) {
          d.spine.setVisible(false);
        } else {
          const spineRad = widthW * (0.45 + 0.25 * beats.climax) * (1 - afterU);
          d.spine.setPos(wx0, wy0, wz0);
          d.spine.setRot(0, yaw, 0);
          d.spine.setScale(spineRad, spineRad, Math.max(0.25, headDist));
          d.spine.setOpacity(Math.max(0, (1 - afterU * 1.15) * 0.95));
          d.spine.setDissolve(afterU);
          d.spine.setHdr(PAL.q.hdr);
          d.spine.setTime(t);
          d.spine.setVisible(true);
        }
      }

      // DEPTH_FADE_GLSL floor scorch lane eroding into #381E04 soot in Beat 5
      if (d.scorch) {
        if (inHold || afterU >= 0.99) {
          d.scorch.setVisible(false);
        } else {
          const scorchLen = Math.max(0.2, headDist);
          d.scorch.setPos(wx0, 0.05, wz0);
          d.scorch.setRot(0, yaw, 0);
          d.scorch.setScale(widthW * 1.65, 0.09, scorchLen);
          d.scorch.setOpacity((1 - afterU * 0.9) * 0.82);
          d.scorch.setDissolve(afterU);
          d.scorch.setHdr(lerp(1.55, 0.45, afterU));
          d.scorch.setTime(t);
          d.scorch.setVisible(true);
        }
      }
    },
  });

  return true;
}

function spawnQHit(k, m, hx, hy, hz, spotted) {
  k.spawnEffect({
    dur: spotted ? 0.48 : 0.34,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0,
    holdEnd: 0.015,
    climaxEnd: 0.10,
    sustainEnd: spotted ? 0.28 : 0.18,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: spotted ? '#FF4048' : PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.2,
      });
      d.slash = spotted
        ? ctx.mesh('beam', 'beam', {
          dark: '#3D0B12',
          mid: '#FF4048',
          core: '#FFFFFF',
          scrollSpeed: 7.0,
          hdrBoost: PAL.q.hdr,
        })
        : null;
      ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        count: k.n(spotted ? 14 : 7),
        life: spotted ? 0.44 : 0.30,
        speedMin: 2.6,
        speedMax: spotted ? 7.2 : 5.2,
        upMin: 1.0,
        upMax: 3.4,
        gravity: 9.0,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.q.core,
        colorB: spotted ? '#FF4048' : PAL.q.mid,
        hdr: spotted ? 2.8 : 2.2,
      });
      d.yaw = ctx.rngRange(0, TWO_PI);
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.reticle) {
        const s = lerp(0.45, spotted ? 1.65 : 1.15, easeOutExpo(remap(t, 0, 0.16)));
        d.reticle.setPos(hx, hy, hz);
        d.reticle.setRot(-HALF_PI, 0, d.yaw + t * 2.4);
        d.reticle.setScale(s, s, 1);
        d.reticle.setOpacity(1 - beats.aftermath);
        d.reticle.setTime(t * 2.4);
      }
      if (d.slash) {
        const u = remap(t, 0, 0.24);
        const len = lerp(2.1, 0.4, u);
        d.slash.setPos(hx - Math.sin(d.yaw) * len * 0.5, hy, hz - Math.cos(d.yaw) * len * 0.5);
        d.slash.setRot(0, d.yaw, 0);
        d.slash.setScale(0.45 * (1 - u * 0.65), 0.45 * (1 - u * 0.65), len);
        d.slash.setOpacity(1 - u);
        d.slash.setDissolve(u);
        d.slash.setHdr(PAL.q.hdr);
        d.slash.setTime(t);
        d.slash.setVisible(u < 0.98);
      }
    },
  });

  if (spotted) {
    k.lightWorld(hx, 1.0, hz, PAL.q.hexSpot, 7.5, 0.24);
    k.bloomPulse(0.46, 0.15);
  }
}

// ---------------------------------------------------------------------------
// 3. W — Scout Drone (summon) | Topology: Flocking Swarm
// ---------------------------------------------------------------------------
function castWScoutDrone(k, m) {
  const sid = m.sid;
  if (sid != null) {
    const prev = activeDrones.get(sid);
    if (prev && prev.isAlive()) prev.stop();
    activeDrones.delete(sid);
  }

  k.recoil(sid, 'w', 0.35);
  k.pulseRim(sid, PAL.w.hexMid, 1.05, 0.22);

  // Launch origin from hand_l socket
  k.socketPos(sid, 'hand_l', _v0);
  const ox = _v0.x;
  const oy = _v0.y;
  const oz = _v0.z;

  const at = k.at(m);
  let tx = at.x * S;
  let tz = at.y * S;
  let dx = tx - ox;
  let dz = tz - oz;
  let totalDist = Math.hypot(dx, dz);
  if (totalDist < 0.25) {
    const d = resolveAimDir(k, m, _dir);
    dx = d.x * 9.0;
    dz = d.z * 9.0;
    tx = ox + dx;
    tz = oz + dz;
    totalDist = 9.0;
  } else if (totalDist > 9.0) {
    const inv = 9.0 / totalDist;
    dx *= inv;
    dz *= inv;
    tx = ox + dx;
    tz = oz + dz;
    totalDist = 9.0;
  }
  const dirX = dx / Math.max(1e-4, totalDist);
  const dirZ = dz / Math.max(1e-4, totalDist);
  const yaw = Math.atan2(dirX, dirZ);
  const planeRotZ = -Math.atan2(dirZ, dirX);

  const dur = Math.max(1.2, (fin(m.ms) ? m.ms : 7000) * 0.001);
  const speedW = 5.2; // 520 px/s
  const visionR = 6.5; // 650 px exact vision radius
  const hoverY = 2.05;
  const spinUpStart = 0.04;
  const spinUpEnd = 0.09; // 50ms rotor spin-up hold
  const vanishStart = Math.max(0.6, dur - 0.35);

  const microCount = k.lite ? 6 : 12;
  const lockCount = 4; // blinking red lock-on chevrons packed in same InstancedMesh draw call
  const petId = m.id != null ? m.id : null;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: spinUpStart,
    telegraphEnd: spinUpEnd,
    holdStart: spinUpStart,
    holdEnd: spinUpEnd,
    climaxEnd: spinUpEnd + 0.14,
    sustainEnd: vanishStart,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Launch trajectory tick-line (Beat 2 telegraph)
      d.launchLine = ctx.mesh('ribbon', 'plane', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 5.5,
        hdrBoost: 1.35,
      });
      // Central quad-rotor QA camera rig chassis (chamfered dark-amber frame)
      d.chassis = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.0,
        hdrBoost: 1.65,
      });
      // Camera optical gimbal lens core
      d.lens = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 1.8,
        hdrBoost: 2.1,
      });
      // Camera-shutter ring flash + hovering telemetry reticle
      d.shutter = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 2.4,
      });
      // Downward translucent volumetric amber scan frustum (DEPTH_FADE_GLSL floor sweep seam)
      d.frustum = ctx.mesh('dome', 'energyDome', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.15,
        contactWidth: 0.72,
        hdrBoost: 1.45,
        additive: false,
      });
      // 650px ground vision perimeter ring (exact vision parity)
      d.visionRing = ctx.mesh('vortex', 'polarRing', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        inner: PAL.w.mid,
        core: PAL.w.core,
        swirlTwist: 0.45,
        spinSpeed: 0.55,
        radialSpeed: 0.12,
        innerFade: 0.84,
        outerFade: 0.99,
        serration: 0.04,
        hdrBoost: 1.25,
        additive: true,
      });
      // Rotating downward spotlight sweep wedge inside the scan frustum
      d.sweep = ctx.mesh('ribbon', 'coneWedge', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 1.8,
        hdrBoost: 1.35,
      });
      // 12 orbiting micro-lens ping drones + 4 blinking red lock-on chevrons (1 InstancedMesh draw call)
      d.flock = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: microCount + lockCount,
        life: dur + 0.1,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: PAL.w.hdr,
      });

      // Deterministic orbital parameters per micro-lens drone (seeded via ctx.rng)
      d.phases = [];
      d.speeds = [];
      d.radii = [];
      d.heights = [];
      for (let i = 0; i < microCount; i += 1) {
        d.phases.push((i / microCount) * TWO_PI + ctx.rngRange(-0.18, 0.18));
        d.speeds.push(ctx.rngRange(2.1, 3.4) * ((i & 1) === 0 ? 1 : -1));
        d.radii.push(ctx.rngRange(0.95, 2.35));
        d.heights.push(ctx.rngRange(-0.38, 0.42));
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inSpinUp = t < spinUpEnd;
      const afterU = beats.aftermath;

      if (inSpinUp) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.lightWorld(ox + dirX * 0.4, hoverY, oz + dirZ * 0.4, PAL.w.hexMid, 6.2, 0.28);
        k.bloomPulse(0.42, 0.15);
      }

      // Compute authoritative drone world coordinates (tracks live pet if present, else pure parametric flight)
      let px;
      let pz;
      const petEnt = petId != null && typeof k.ent === 'function' ? k.ent(petId) : null;
      if (petEnt && petEnt.alive !== false && fin(petEnt.x, petEnt.y)) {
        px = petEnt.x * S;
        pz = petEnt.y * S;
      } else {
        const travelT = Math.max(0, t - spinUpEnd);
        const travelU = totalDist > 1e-4 ? clamp01((travelT * speedW) / totalDist) : 1;
        px = lerp(ox, tx, travelU);
        pz = lerp(oz, tz, travelU);
      }

      const riseU = easeOutCubic(remap(t, 0, spinUpEnd + 0.12));
      const foldU = smoothstep(vanishStart, dur, t);
      const activeEnv = smoothstep(0.0, spinUpEnd, t) * (1 - foldU);
      const bob = Math.sin(t * 4.6) * 0.08 * activeEnv;
      const py = lerp(oy, hoverY, riseU) + bob - foldU * 0.45;

      // Beat 2 launch trajectory tick-line
      if (d.launchLine) {
        const lineAlpha = (1 - smoothstep(0.09, 0.35, t)) * smoothstep(0.02, 0.06, t);
        d.launchLine.setPos(ox + dx * 0.5, 0.08, oz + dz * 0.5);
        d.launchLine.setRot(-HALF_PI, 0, planeRotZ);
        d.launchLine.setScale(totalDist, 0.26, 1);
        d.launchLine.setOpacity(lineAlpha * 0.65);
        d.launchLine.setTime(t);
        d.launchLine.setVisible(lineAlpha > 0.01);
      }

      // Quad-rotor chassis unfolding and folding cleanly on expiry
      const unfold = easeOutBack(remap(t, 0, spinUpStart)) * (1 - 0.15 * beats.holdDip) * (1 - foldU);
      if (d.chassis) {
        d.chassis.setPos(px, py - 0.08, pz);
        d.chassis.setRot(0.10 * (1 - foldU), yaw + (inSpinUp ? 0 : t * 0.6), 0);
        d.chassis.setScale(0.66 * unfold, 0.16 * unfold, 0.66 * unfold);
        d.chassis.setOpacity(1 - foldU);
        d.chassis.setDissolve(foldU);
        d.chassis.setHdr(lerp(1.4, PAL.w.hdr, beats.climax));
        d.chassis.setTime(t);
        d.chassis.setVisible(unfold > 0.02);
      }

      if (d.lens) {
        const lensS = 0.28 * Math.max(0, 1 - foldU);
        d.lens.setPos(px, py - 0.14, pz);
        d.lens.setRot(0, yaw + t * 2.2, 0);
        d.lens.setScale(lensS, lensS * 0.72, lensS);
        d.lens.setOpacity(1 - foldU);
        d.lens.setDissolve(foldU);
        d.lens.setHdr(lerp(1.7, PAL.w.hdr, beats.climax));
        d.lens.setTime(t);
        d.lens.setVisible(lensS > 0.01);
      }

      // Camera-shutter ring flash at spin-up climax + subtle hover reticle
      if (d.shutter) {
        const snapBurst = beats.climax;
        const shutterS = lerp(0.55, 1.85, snapBurst) * (1 - foldU * 0.7);
        d.shutter.setPos(px, py + 0.06, pz);
        d.shutter.setRot(-HALF_PI, 0, t * 2.6);
        d.shutter.setScale(shutterS, shutterS, 1);
        d.shutter.setOpacity((0.35 + 0.65 * snapBurst) * (1 - foldU));
        d.shutter.setTime(t * 2.5);
        d.shutter.setVisible(foldU < 0.98);
      }

      // Downward translucent volumetric amber scan frustum (650px base radius, DEPTH_FADE_GLSL seam)
      if (d.frustum) {
        const fEnv = smoothstep(spinUpEnd, spinUpEnd + 0.22, t) * (1 - foldU);
        const fRad = visionR * lerp(0.25, 1.0, easeOutCubic(fEnv));
        d.frustum.setPos(px, 0.02, pz);
        d.frustum.setRot(0, t * 0.35, 0);
        d.frustum.setScale(fRad, Math.max(0.2, py - 0.12), fRad);
        d.frustum.setOpacity(fEnv * 0.32);
        d.frustum.setDissolve(foldU);
        d.frustum.setHdr(1.35 + 0.65 * beats.climax);
        d.frustum.setTime(t);
        d.frustum.setVisible(fEnv > 0.01);
      }

      // 650px ground vision perimeter ring
      if (d.visionRing) {
        const rEnv = smoothstep(spinUpStart, spinUpEnd + 0.18, t) * (1 - foldU);
        d.visionRing.setPos(px, 0.04, pz);
        d.visionRing.setScale(visionR, 1, visionR);
        d.visionRing.setOpacity(rEnv * 0.48);
        d.visionRing.setDissolve(foldU);
        d.visionRing.setTime(t);
        d.visionRing.setVisible(rEnv > 0.01);
      }

      // Rotating volumetric amber sweep wedge inside scan radius
      if (d.sweep) {
        const sEnv = smoothstep(spinUpEnd, spinUpEnd + 0.2, t) * (1 - foldU);
        d.sweep.setPos(px, 0.12, pz);
        d.sweep.setRot(0, yaw + t * 1.85, 0);
        d.sweep.setScale(visionR * 0.96, 0.85, visionR * 0.96);
        d.sweep.setOpacity(sEnv * 0.34);
        d.sweep.setDissolve(foldU);
        d.sweep.setTime(t);
        d.sweep.setVisible(sEnv > 0.01);
      }

      // 12 Orbiting micro-lens ping drones + 4 blinking red lock-on chevrons (single draw call)
      if (d.flock) {
        const deploy = smoothstep(spinUpEnd, spinUpEnd + 0.30, t) * (1 - foldU);
        const usableMicro = Math.min(microCount, d.flock.count);
        for (let i = 0; i < usableMicro; i += 1) {
          const ang = d.phases[i] + t * d.speeds[i];
          const weave = Math.sin(t * 3.2 + d.phases[i] * 2.0) * 0.28;
          const r = lerp(0.18, d.radii[i] + weave, deploy);
          const dxI = px + Math.cos(ang) * r;
          const dzI = pz + Math.sin(ang) * r;
          const dyI = py + d.heights[i] * deploy + Math.sin(ang * 2.0) * 0.16 * deploy;
          const blink = Math.sin(t * 14.0 + i * 1.7) > 0.72;
          const col = blink ? PAL.w.hexCore : PAL.w.hexMid;
          const hdr = blink ? PAL.w.hdr : 1.4;
          const scl = (0.14 + 0.04 * (i % 3)) * Math.max(0.01, deploy);
          const dirSign = d.speeds[i] >= 0 ? 1 : -1;
          const tanYaw = Math.atan2(-Math.sin(ang) * dirSign, Math.cos(ang) * dirSign);
          d.flock.setInstance(i, dxI, dyI, dzI, HALF_PI, 0, -tanYaw, scl * 1.1, scl * 1.5, scl * 0.6, col, hdr);
        }

        // 4 Blinking crimson lock-on chevrons sweeping the scan zone perimeter
        const blinkOn = Math.sin(t * 12.0) > -0.15;
        for (let j = 0; j < lockCount; j += 1) {
          const idx = usableMicro + j;
          if (idx >= d.flock.count) break;
          if (!blinkOn || deploy <= 0.05) {
            d.flock.setInstance(idx, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const cAng = yaw + t * 1.85 + (j - 1.5) * 0.42;
          const cr = visionR * (0.45 + 0.14 * j) * deploy;
          const cx = px + Math.sin(cAng) * cr;
          const cz = pz + Math.cos(cAng) * cr;
          const cy = 0.45 + 0.12 * Math.sin(t * 8.0 + j);
          d.flock.setInstance(idx, cx, cy, cz, 0, cAng, 0, 0.24 * deploy, 0.32 * deploy, 0.24 * deploy, PAL.w.hexLock, 2.2);
        }
      }
    },
  });

  if (sid != null) activeDrones.set(sid, handle);
  return true;
}

// ---------------------------------------------------------------------------
// 4. E — Edge Case (dash) | Topology: Catenary Chains
// ---------------------------------------------------------------------------
function castEEdgeCase(k, m) {
  const sid = m.sid;
  const me = k.me(m);
  const x0Sim = fin(m.x0) ? m.x0 : me.x;
  const y0Sim = fin(m.y0) ? m.y0 : me.y;
  let x1Sim = fin(m.x1) ? m.x1 : x0Sim;
  let y1Sim = fin(m.y1) ? m.y1 : y0Sim;

  let dxSim = x1Sim - x0Sim;
  let dySim = y1Sim - y0Sim;
  let distSim = Math.hypot(dxSim, dySim);
  if (distSim < 20) {
    const d = resolveAimDir(k, m, _dir);
    dxSim = d.x * 400;
    dySim = d.z * 400;
    x1Sim = x0Sim + dxSim;
    y1Sim = y0Sim + dySim;
    distSim = 400;
  }

  const ox = x0Sim * S;
  const oz = y0Sim * S;
  const ex = x1Sim * S;
  const ez = y1Sim * S;
  const lenW = distSim * S;
  const dirX = (ex - ox) / Math.max(1e-4, lenW);
  const dirZ = (ez - oz) / Math.max(1e-4, lenW);
  // Perpendicular right vector for 120px half-width rectangular boundary corridor
  const rightX = -dirZ;
  const rightZ = dirX;
  const halfW = 1.2; // 120 px hitRadius
  const yaw = Math.atan2(dirX, dirZ);

  // Beat 1 anticipation: 45ms heel-kick recoil crouch
  k.recoil(sid, 'e', 0.65);
  k.pulseRim(sid, PAL.e.hexMid, 1.2, 0.24);

  const holdDur = 0.045; // 45ms heel-kick recoil
  const dur = 0.98;
  const segsPerEdge = k.lite ? 2 : 3;
  // 4 corner stakes + 4 glowing corner-bracket crowns + 4 perimeter catenary cables + 2 diagonal X-cords
  const edgeCords = 6; // 4 outer rectangle edges + 2 interior diagonals
  const totalInst = 8 + edgeCords * segsPerEdge;

  k.spawnEffect({
    dur,
    buildupEnd: holdDur,
    telegraphEnd: 0.06,
    holdStart: 0.01,
    holdEnd: holdDur,
    climaxEnd: 0.14,
    sustainEnd: 0.55,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Rectangular boundary corridor frame (DEPTH_FADE_GLSL floor contact seam)
      d.corridor = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.2,
        contactWidth: 0.55,
        hdrBoost: 1.65,
      });
      // Recoil thrust vault ribbon bridging (x0,y0) -> (x1,y1)
      d.vaultJet = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 6.5,
        hdrBoost: PAL.e.hdr,
      });
      // Heel-kick recoil dust puff at feet
      d.dust = ctx.mesh('smoke', 'plane', {
        dark: PAL.e.dark,
        lit: PAL.e.mid,
        softRange: 0.65,
      });
      // Instanced corner stakes + glowing white-orange corner brackets + catenary grapple net cords (1 draw call)
      d.net = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: totalInst,
        life: dur + 0.1,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: PAL.e.hdr,
      });
      // Wall-phase & heel-kick glint sparks
      ctx.burstInstanced('glint', {
        origin: { x: ox, y: 0.22, z: oz },
        dir: { x: -dirX, z: -dirZ },
        coneSpread: 1.1,
        count: k.n(10),
        delay: holdDur,
        life: 0.45,
        speedMin: 1.8,
        speedMax: 4.4,
        upMin: 0.5,
        upMax: 1.9,
        gravity: 3.5,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: PAL.e.hdr,
      });

      // Pre-compute the 4 rectangle corners (p0L, p0R, p1R, p1L)
      d.cx = [
        ox - rightX * halfW,
        ox + rightX * halfW,
        ex + rightX * halfW,
        ex - rightX * halfW,
      ];
      d.cz = [
        oz - rightZ * halfW,
        oz + rightZ * halfW,
        ez + rightZ * halfW,
        ez - rightZ * halfW,
      ];
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inHold = t < holdDur;
      const afterU = beats.aftermath;

      if (inHold) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        const midX = (ox + ex) * 0.5;
        const midZ = (oz + ez) * 0.5;
        _v1.set(midX, 0.55, midZ);
        k.impactPost({
          worldPos: _v1,
          dur: 0.20,
          shockwave: 0.16,
          shockDur: 0.18,
          washA: PAL.e.mid,
          washB: PAL.e.core,
          colorWash: 0.08,
        });
        k.lightWorld(midX, 0.9, midZ, PAL.e.hexMid, 5.0, 0.28);
        k.bloomPulse(0.42, 0.14);
        k.shake(0.06);
      }

      const deployU = easeOutCubic(remap(t, holdDur, 0.14));
      const snapTime = Math.max(0, t - 0.14);
      // Elastic catenary twang after net snaps taut at t = 0.14s
      const twang = t >= 0.14 ? Math.exp(-11.0 * snapTime) * Math.sin(42.0 * snapTime) * 0.09 : 0;
      const sagBase = lerp(0.38, 0.11, deployU) + twang;
      const liftY = afterU * 1.15;

      // Rectangular corridor footprint frame
      if (d.corridor) {
        const cAlpha = (0.35 + 0.55 * deployU) * (1 - afterU);
        d.corridor.setPos((ox + ex) * 0.5, 0.04 + liftY * 0.25, (oz + ez) * 0.5);
        d.corridor.setRot(0, yaw, 0);
        d.corridor.setScale(halfW * 2.0 * (0.25 + 0.75 * deployU), 0.14 * (1 - afterU * 0.5), lenW * (0.2 + 0.8 * deployU));
        d.corridor.setOpacity(cAlpha);
        d.corridor.setDissolve(afterU);
        d.corridor.setHdr(lerp(1.4, PAL.e.hdr, beats.climax));
        d.corridor.setTime(t);
        d.corridor.setVisible(cAlpha > 0.01);
      }

      // Vault recoil thrust ribbon along path
      if (d.vaultJet) {
        const jU = remap(t, holdDur, 0.34);
        if (inHold || jU >= 1) {
          d.vaultJet.setVisible(false);
        } else {
          d.vaultJet.setPos(ox, 0.65, oz);
          d.vaultJet.setRot(0, yaw, 0);
          d.vaultJet.setScale(0.55 * (1 - jU * 0.6), 0.35 * (1 - jU * 0.6), lenW * easeOutExpo(Math.min(1, jU * 2.2)));
          d.vaultJet.setOpacity((1 - jU) * 0.9);
          d.vaultJet.setDissolve(jU);
          d.vaultJet.setHdr(PAL.e.hdr);
          d.vaultJet.setTime(t);
          d.vaultJet.setVisible(true);
        }
      }

      // Heel-kick recoil dust puff at origin feet
      if (d.dust) {
        const dU = remap(t, 0, 0.36);
        const s = lerp(0.45, 1.55, easeOutQuad(dU));
        d.dust.setPos(ox, 0.14 + dU * 0.25, oz);
        d.dust.setRot(-HALF_PI, 0, yaw);
        d.dust.setScale(s, s, 1);
        d.dust.setOpacity((1 - dU) * 0.65);
        d.dust.setDissolve(dU);
        d.dust.setVisible(dU < 0.98);
      }

      // Unfolding rectangular boundary-test grapple net (4 corner stakes + 4 corner brackets + catenary cords)
      if (d.net) {
        const maxInst = d.net.count;
        const fadeScale = 1 - afterU;
        const netH = 0.72 + liftY;
        const stakeH = 0.85 * fadeScale;

        // 4 Corner anchor stakes (#2E1F0C dark chassis) + 4 glowing #FFFFFF (2.4x) corner-bracket caps
        for (let c = 0; c < 4; c += 1) {
          const px = lerp(ox, d.cx[c], deployU);
          const pz = lerp(oz, d.cz[c], deployU);
          const tilt = afterU * 0.45 * ((c & 1) === 0 ? 1 : -1);
          if (c < maxInst) {
            d.net.setInstance(c, px, stakeH * 0.5 + liftY, pz, tilt, yaw, 0, 0.11 * fadeScale, stakeH, 0.11 * fadeScale, PAL.e.hexDark, 0.9);
          }
          if (4 + c < maxInst) {
            const capS = (0.22 + 0.08 * beats.climax) * fadeScale;
            d.net.setInstance(4 + c, px, netH, pz, 0, yaw + 0.785, 0, capS, 0.09 * fadeScale, capS, PAL.e.hexCore, PAL.e.hdr);
          }
        }

        // 6 Catenary boundary cords: 4 outer edges (0-1, 1-2, 2-3, 3-0) + 2 interior diagonals (0-2, 1-3)
        const cordThickness = (0.048 + 0.02 * beats.climax) * fadeScale;
        const cordHdr = lerp(1.65, PAL.e.hdr, beats.climax);
        let idx = 8;

        for (let e = 0; e < edgeCords; e += 1) {
          const ia = NET_EDGE_A[e];
          const ib = NET_EDGE_B[e];
          const ax = lerp(ox, d.cx[ia], deployU);
          const az = lerp(oz, d.cz[ia], deployU);
          const bx = lerp(ox, d.cx[ib], deployU);
          const bz = lerp(oz, d.cz[ib], deployU);
          const col = e < 4 ? PAL.e.hexMid : PAL.e.hexCore;
          const sagAmt = sagBase * (e < 4 ? 1.0 : 1.35) * (1 - afterU * 0.5);

          for (let s = 0; s < segsPerEdge; s += 1) {
            if (idx >= maxInst) break;
            const u0 = s / segsPerEdge;
            const u1 = (s + 1) / segsPerEdge;
            const p0x = lerp(ax, bx, u0);
            const p0z = lerp(az, bz, u0);
            const p0y = netH - Math.sin(u0 * Math.PI) * sagAmt;
            const p1x = lerp(ax, bx, u1);
            const p1z = lerp(az, bz, u1);
            const p1y = netH - Math.sin(u1 * Math.PI) * sagAmt;
            placeSegmentInstance(d.net, idx, p0x, p0y, p0z, p1x, p1y, p1z, cordThickness, col, cordHdr);
            idx += 1;
          }
        }
        for (let i = idx; i < maxInst; i += 1) {
          d.net.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }
    },
  });

  return true;
}

function spawnESlowClamp(k, m) {
  const targetId = m.id;
  if (targetId == null) return;
  k.socketPos(targetId, 'feet', _v0);
  const ix = _v0.x;
  const iz = _v0.z;
  k.pulseRim(targetId, PAL.e.hexMid, 1.15, 0.35);

  // Glowing orange EDGE_CASE corner-bracket clamp for 1600ms slow duration
  k.spawnEffect({
    dur: 1.60,
    buildupEnd: 0.04,
    telegraphEnd: 0.06,
    holdStart: 0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: 1.28,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.clamp = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.0,
        contactWidth: 0.50,
        hdrBoost: 1.75,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (!d.clamp) return;
      const e = typeof k.ent === 'function' ? k.ent(targetId) : null;
      const px = e && fin(e.x) ? e.x * S : ix;
      const pz = e && fin(e.y) ? e.y * S : iz;
      const snap = easeOutBack(remap(t, 0, 0.12));
      const s = lerp(1.35, 0.92, snap) * (1 - beats.aftermath * 0.25);
      d.clamp.setPos(px, 0.06, pz);
      d.clamp.setRot(0, 0.785 + beats.aftermath * 0.5, 0);
      d.clamp.setScale(s, 0.65 * (1 - beats.aftermath * 0.5), s);
      d.clamp.setOpacity((1 - beats.aftermath) * 0.85);
      d.clamp.setDissolve(beats.aftermath);
      d.clamp.setHdr(lerp(1.5, PAL.e.hdr, beats.climax));
      d.clamp.setTime(t);
    },
  });
}

// ---------------------------------------------------------------------------
// 5. R — Regression Barrage (projectile, global) | Topology: Linear Rail
// ---------------------------------------------------------------------------
function castRGlobalSightline(k, m) {
  const sid = m.sid;
  if (sid != null) {
    const prev = activeGlobalPings.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeGlobalPings.delete(sid);
  }

  const me = k.me(m);
  const x0Sim = fin(m.x0) ? m.x0 : (fin(m.x) ? m.x : me.x);
  const y0Sim = fin(m.y0) ? m.y0 : (fin(m.y) ? m.y : me.y);
  let x1Sim = fin(m.x1) ? m.x1 : x0Sim;
  let y1Sim = fin(m.y1) ? m.y1 : y0Sim;
  let dx = x1Sim - x0Sim;
  let dy = y1Sim - y0Sim;
  let distSim = Math.hypot(dx, dy);
  if (distSim < 40) {
    const dir = resolveAimDir(k, m, _dir);
    dx = dir.x * 5600;
    dy = dir.z * 5600;
    x1Sim = x0Sim + dx;
    y1Sim = y0Sim + dy;
    distSim = 5600;
  }
  const ux = dx / distSim;
  const uz = dy / distSim;
  const lenW = Math.min(56.0, distSim * S);
  const ox = x0Sim * S;
  const oz = y0Sim * S;
  const yaw = Math.atan2(ux, uz);
  const planeRotZ = -Math.atan2(uz, ux);
  const rightX = -uz;
  const rightZ = ux;

  // Beat 1: kneeling railgun stance + visor crimson acquisition
  k.recoil(sid, 'r', 0.95);
  k.pulseRim(sid, PAL.r.hexMid, 1.75, 0.65);

  const windupSec = 0.45; // exact authoritative 450ms windup
  const holdStart = 0.35; // 100ms snap-narrow hold (350..450ms)
  const chevCount = k.lite ? 8 : 16;

  const handle = k.spawnEffect({
    dur: windupSec + 0.08,
    buildupEnd: 0.18,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: windupSec,
    climaxEnd: windupSec + 0.08,
    sustainEnd: windupSec + 0.08,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Central containment crimson-amber corridor (width 1.2 = 120px, snaps razor-thin during 100ms hold)
      d.corridor = ctx.mesh('ribbon', 'plane', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 5.5,
        hdrBoost: 1.65,
      });
      // Twin outer rangefinder rails
      d.railL = ctx.mesh('beam', 'beam', { dark: PAL.r.dark, mid: PAL.r.mid, core: PAL.r.core, scrollSpeed: 6.0, hdrBoost: 1.8 });
      d.railR = ctx.mesh('beam', 'beam', { dark: PAL.r.dark, mid: PAL.r.mid, core: PAL.r.core, scrollSpeed: 6.0, hdrBoost: 1.8 });
      // Visor crimson acquisition reticle on head socket
      d.visor = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 2.6,
      });
      // Pulsing QA ticket-severity warning chevrons along map-spanning corridor
      d.chevrons = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: chevCount,
        life: windupSec + 0.1,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 2.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inSnapHold = t >= holdStart;
      const snapU = inSnapHold ? easeOutExpo(remap(t, holdStart, windupSec)) : 0;
      const widthW = inSnapHold ? lerp(1.20, 0.09, snapU) : 1.20;
      const halfW = widthW * 0.5;
      const fadeOut = 1 - smoothstep(windupSec, windupSec + 0.08, t);
      const pulse = inSnapHold ? 1.0 : (0.72 + 0.28 * Math.sin(t * 28.0));

      if (d.corridor) {
        d.corridor.setPos(ox + ux * lenW * 0.5, 0.07, oz + uz * lenW * 0.5);
        d.corridor.setRot(-HALF_PI, 0, planeRotZ);
        d.corridor.setScale(lenW, widthW, 1);
        d.corridor.setOpacity((inSnapHold ? 0.95 : 0.42 * pulse) * fadeOut);
        d.corridor.setHdr(inSnapHold ? lerp(1.8, PAL.r.hdr, snapU) : 1.45);
        d.corridor.setTime(t);
      }

      if (d.railL && d.railR) {
        const railRad = inSnapHold ? lerp(0.24, 0.14, snapU) : 0.22;
        const railHdr = inSnapHold ? lerp(1.9, PAL.r.hdr, snapU) : 1.55;
        d.railL.setPos(ox + rightX * halfW, 0.16, oz + rightZ * halfW);
        d.railL.setRot(0, yaw, 0);
        d.railL.setScale(railRad, railRad, lenW);
        d.railL.setOpacity(0.88 * fadeOut);
        d.railL.setHdr(railHdr);
        d.railL.setTime(t);

        d.railR.setPos(ox - rightX * halfW, 0.16, oz - rightZ * halfW);
        d.railR.setRot(0, yaw, 0);
        d.railR.setScale(railRad, railRad, lenW);
        d.railR.setOpacity(0.88 * fadeOut);
        d.railR.setHdr(railHdr);
        d.railR.setTime(t);
      }

      if (d.visor) {
        k.socketPos(sid, 'head', _v2);
        const vs = lerp(0.55, 0.22, snapU);
        d.visor.setPos(_v2.x + ux * 0.26, _v2.y + 0.05, _v2.z + uz * 0.26);
        d.visor.setRot(0, yaw, t * 3.0);
        d.visor.setScale(vs, vs, 1);
        d.visor.setOpacity(0.95 * fadeOut);
        d.visor.setTime(t * 2.5);
      }

      if (d.chevrons) {
        const stepDist = Math.min(2.8, lenW / Math.max(1, d.chevrons.count));
        const scroll = (t * 9.5) % stepDist;
        for (let i = 0; i < d.chevrons.count; i += 1) {
          const distAlong = i * stepDist + scroll;
          if (distAlong > lenW || fadeOut <= 0.02) {
            d.chevrons.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const cx = ox + ux * distAlong;
          const cz = oz + uz * distAlong;
          const scl = (inSnapHold ? lerp(0.32, 0.14, snapU) : 0.34) * fadeOut;
          const col = inSnapHold && snapU > 0.65 ? PAL.r.hexCore : PAL.r.hexMid;
          d.chevrons.setInstance(i, cx, 0.20, cz, HALF_PI, 0, -yaw, scl * 1.4, scl * 1.2, scl * 0.35, col, inSnapHold ? PAL.r.hdr : 1.75);
        }
      }
    },
  });

  if (sid != null) activeGlobalPings.set(sid, { handle, at: Date.now() });
  return true;
}

function fireRProjectile(k, m) {
  const sid = m.sid;
  let hadPing = false;
  if (sid != null) {
    const prev = activeGlobalPings.get(sid);
    if (prev) {
      hadPing = (Date.now() - prev.at) < 900;
      if (prev.handle && prev.handle.isAlive()) prev.handle.stop();
      activeGlobalPings.delete(sid);
    }
  }

  const me = k.me(m);
  const oxSim = fin(m.x) ? m.x : me.x;
  const oySim = fin(m.y) ? m.y : me.y;
  const dir = resolveAimDir(k, m, _dir);
  const dx = dir.x;
  const dz = dir.z;
  const yaw = Math.atan2(dx, dz);

  const rangeSim = Math.min(5600, fin(m.range) ? m.range : 5600);
  const widthSim = fin(m.width) ? m.width : 120;
  const speedSim = fin(m.speed) && m.speed > 0 ? m.speed : 2600;
  const rangeW = rangeSim * S;
  const widthW = widthSim * S;
  const speedW = speedSim * S;

  // Authoritative 120px corridor parity flash
  k.line(oxSim, oySim, dx, dz, rangeSim, widthSim, PAL.r.hexMid, 0.38, 0.18);

  k.socketPos(sid, 'weapon_tip', _v0);
  const wx0 = fin(m.x) ? oxSim * S : _v0.x;
  const wy0 = Math.max(0.75, _v0.y);
  const wz0 = fin(m.y) ? oySim * S : _v0.z;

  // If standalone lab passes windupMs > 0 without prior gping, run the full 450ms sightline + 100ms hold inline!
  const inlineWindup = !hadPing && fin(m.windupMs) && m.windupMs > 0 ? m.windupMs * 0.001 : 0;
  const holdStart = inlineWindup > 0.12 ? inlineWindup - 0.10 : 0;
  const launchT = inlineWindup;

  // Flight across visible corridor + 700..1650ms blistering plasma trench cooling aftermath
  const flightDur = Math.min(2.15, Math.max(0.45, rangeW / speedW));
  const trenchDur = 1.65;
  const dur = launchT + Math.max(flightDur, trenchDur);
  const coneCount = k.lite ? 3 : 5; // 5 stacked supersonic acoustic shock cones (3 on mobile)
  const emberCount = k.lite ? 12 : 24;
  const planeRotZ = -Math.atan2(dz, dx);

  k.spawnEffect({
    dur,
    buildupEnd: inlineWindup > 0 ? inlineWindup * 0.4 : 0.01,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: launchT,
    climaxEnd: launchT + 0.12,
    sustainEnd: launchT + 0.70,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.launchFired = false;

      // Optional inline warning sightline (for standalone lab full-5-beat scrub)
      d.sightline = inlineWindup > 0
        ? ctx.mesh('ribbon', 'plane', { dark: PAL.r.dark, mid: PAL.r.mid, core: PAL.r.core, scrollSpeed: 6.0, hdrBoost: 1.8 })
        : null;

      // Oversized orbital assertion rail-slug volumetric beam sheath
      d.slugBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 8.5,
        contactWidth: 0.75,
        hdrBoost: PAL.r.hdr,
      });
      // Finned chamfered dark-crimson orbital warhead riding at exact projectile head
      d.warhead = ctx.mesh('solid', 'shard', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.9,
        hdrBoost: PAL.r.hdr,
      });
      // High-energy dynamic ribbon trail
      d.trail = ctx.trail({
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 7.0,
        hdrBoost: 2.8,
      });
      // 5 Stacked supersonic acoustic shock cones along the muzzle axis
      d.cones = [];
      for (let i = 0; i < coneCount; i += 1) {
        d.cones.push(ctx.mesh('ribbon', 'muzzleRing', {
          dark: PAL.r.dark,
          mid: PAL.r.mid,
          core: PAL.r.core,
          scrollSpeed: 5.5,
          hdrBoost: 2.6,
        }));
      }
      // Blistering plasma trench carved along the floor (DEPTH_FADE_GLSL + curl/noise erosion)
      d.trench = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 1.4,
        contactWidth: 0.90,
        hdrBoost: 1.9,
        additive: false,
      });
      // 24 seeded sparks drifting upward from the cooling plasma trench
      ctx.burstInstanced('glint', {
        origin: { x: wx0 + dx * 3.5, y: 0.12, z: wz0 + dz * 3.5 },
        spreadRadius: 2.8,
        count: emberCount,
        delay: launchT + 0.05,
        life: 1.45,
        speedMin: 0.4,
        speedMax: 1.8,
        upMin: 0.85,
        upMax: 2.5,
        gravity: -0.9,
        drag: 1.1,
        scaleMin: 0.10,
        scaleMax: 0.24,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.5,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inWindup = t < launchT;

      // Optional inline Beat 2 + 100ms snap-narrow hold sightline
      if (d.sightline) {
        if (!inWindup) {
          d.sightline.setVisible(false);
        } else {
          const inHold = t >= holdStart;
          const snapU = inHold ? easeOutExpo(remap(t, holdStart, launchT)) : 0;
          const w = inHold ? lerp(widthW, 0.09, snapU) : widthW;
          const visLen = Math.min(rangeW, 30.0);
          d.sightline.setPos(wx0 + dx * visLen * 0.5, 0.08, wz0 + dz * visLen * 0.5);
          d.sightline.setRot(-HALF_PI, 0, planeRotZ);
          d.sightline.setScale(visLen, w, 1);
          d.sightline.setOpacity(inHold ? 0.95 : 0.45);
          d.sightline.setHdr(inHold ? lerp(1.8, PAL.r.hdr, snapU) : 1.45);
          d.sightline.setTime(t);
          d.sightline.setVisible(true);
        }
      }

      if (inWindup) {
        d.launchFired = false;
        if (d.slugBeam) d.slugBeam.setVisible(false);
        if (d.warhead) d.warhead.setVisible(false);
        if (d.trail) d.trail.setVisible(false);
        if (d.trench) d.trench.setVisible(false);
        for (let i = 0; i < d.cones.length; i += 1) {
          if (d.cones[i]) d.cones[i].setVisible(false);
        }
        return;
      }

      // Climax detonation at launch
      if (!d.launchFired) {
        d.launchFired = true;
        k.recoil(sid, 'r', 0.95);
        k.pulseRim(sid, PAL.r.hexMid, 1.85, 0.55);
        _v1.set(wx0 + dx * 1.4, wy0, wz0 + dz * 1.4);
        k.impactPost({
          worldPos: _v1,
          dur: 0.28,
          shockwave: 0.28,
          shockDur: 0.26,
          chroma: 0.012,
          washA: PAL.r.mid,
          washB: PAL.r.core,
          colorWash: 0.14,
        });
        k.bloomPulse(0.55, 0.26);
        k.shake(0.18);
        k.lightWorld(wx0 + dx * 1.2, 1.25, wz0 + dz * 1.2, PAL.r.hexMid, 11.5, 0.42);
      }

      const postT = t - launchT;
      const headDist = Math.min(rangeW, postT * speedW);
      const flightU = clamp01(headDist / Math.max(0.5, rangeW));
      const slugAlive = postT < flightDur;
      const trenchAfter = smoothstep(0.70, trenchDur, postT);

      // Oversized orbital assertion rail-slug
      if (d.slugBeam) {
        if (!slugAlive) {
          d.slugBeam.setVisible(false);
        } else {
          const slugLen = Math.min(headDist, 4.6);
          const tailDist = Math.max(0, headDist - slugLen);
          const rad = widthW * (1.55 + 0.5 * beats.climax);
          d.slugBeam.setPos(wx0 + dx * tailDist, wy0, wz0 + dz * tailDist);
          d.slugBeam.setRot(0, yaw, 0);
          d.slugBeam.setScale(rad, rad * 0.92, Math.max(0.3, slugLen));
          d.slugBeam.setOpacity(0.98 * (1 - smoothstep(0.92, 1.0, flightU)));
          d.slugBeam.setDissolve(0);
          d.slugBeam.setHdr(PAL.r.hdr);
          d.slugBeam.setTime(t);
          d.slugBeam.setVisible(true);
        }
      }

      // Finned chamfered warhead riding at the exact rail-slug nose
      if (d.warhead) {
        if (!slugAlive) {
          d.warhead.setVisible(false);
        } else {
          d.warhead.setPos(wx0 + dx * headDist, wy0, wz0 + dz * headDist);
          d.warhead.setRot(HALF_PI, 0, -yaw);
          d.warhead.setScale(0.95, 1.85, 0.95);
          d.warhead.setOpacity(1 - smoothstep(0.92, 1.0, flightU));
          d.warhead.setHdr(PAL.r.hdr);
          d.warhead.setTime(t);
          d.warhead.setVisible(true);
        }
      }

      // Dynamic ribbon trail following the orbital rail-slug
      if (d.trail) {
        if (!slugAlive) {
          d.trail.setVisible(false);
        } else {
          const spanU = Math.min(0.28, 7.5 / Math.max(1.0, rangeW));
          populateSegmentTrail(
            d.trail,
            wx0, wy0, wz0,
            wx0 + dx * rangeW, wy0, wz0 + dz * rangeW,
            flightU,
            spanU,
            10,
            0.55 * (1 - smoothstep(0.88, 1.0, flightU)),
            ctx.cameraPos,
          );
          d.trail.setOpacity(0.95);
          d.trail.setTime(t);
        }
      }

      // 5 Stacked supersonic acoustic shock cones shredded along the muzzle axis
      for (let i = 0; i < d.cones.length; i += 1) {
        const cone = d.cones[i];
        if (!cone) continue;
        const cDelay = i * 0.036;
        const cAge = postT - cDelay;
        if (cAge <= 0 || cAge >= 0.48) {
          cone.setVisible(false);
          continue;
        }
        const cU = clamp01(cAge / 0.48);
        const coneDist = 0.75 + i * 1.45;
        const rad = lerp(0.32, 1.58 + i * 0.16, easeOutCubic(cU));
        cone.setPos(wx0 + dx * coneDist, wy0, wz0 + dz * coneDist);
        cone.setRot(0, yaw, (i & 1 ? -1 : 1) * cAge * 4.5 + i * 0.7);
        cone.setScale(rad, rad, lerp(0.68, 0.24, cU));
        cone.setOpacity((1 - cU) * 0.95);
        cone.setDissolve(cU * 0.85);
        cone.setHdr(lerp(PAL.r.hdr, 1.35, cU));
        cone.setTime(t);
        cone.setVisible(true);
      }

      // Blistering plasma trench carved along the ground (DEPTH_FADE_GLSL + cooling erosion)
      if (d.trench) {
        if (trenchAfter >= 0.99) {
          d.trench.setVisible(false);
        } else {
          const trenchLen = Math.min(headDist, 28.0);
          d.trench.setPos(wx0, 0.055, wz0);
          d.trench.setRot(0, yaw, 0);
          d.trench.setScale(widthW * 1.9 * (1 - trenchAfter * 0.35), 0.11, Math.max(0.25, trenchLen));
          d.trench.setOpacity((1 - trenchAfter * 0.9) * 0.86);
          d.trench.setDissolve(trenchAfter);
          d.trench.setHdr(lerp(2.3, 0.40, trenchAfter));
          d.trench.setTime(t);
          d.trench.setVisible(trenchLen > 0.2);
        }
      }
    },
  });

  return true;
}

function spawnRChampionImpact(k, m, hx, hy, hz, spotted) {
  if (m && m.id != null) {
    k.pulseRim(m.id, PAL.r.hexMid, 2.0, 0.48);
  }

  // 3-frame chromatic impact flash + radial shockwave (clamped off under reducedMotion)
  _v1.set(hx, hy, hz);
  k.impactPost({
    worldPos: _v1,
    dur: 0.38,
    shockwave: 0.42,
    shockDur: 0.34,
    chroma: 0.022,
    flash: 0.42,
    colorWash: 0.22,
    washA: PAL.r.mid,
    washB: PAL.r.core,
    impactFrame: 0.88,
    impactDur: 0.055, // 3 frames at 60fps
    impactMode: 4,    // High-Voltage Inverted RGB Scan-Glitch
  });
  k.bloomPulse(0.55, 0.28);
  k.shake(0.24);
  k.lightWorld(hx, 1.35, hz, PAL.r.hexMid, 12.0, 0.46);

  k.spawnEffect({
    dur: 1.15,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0,
    holdEnd: 0.02,
    climaxEnd: 0.14,
    sustainEnd: 0.56,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Orbital crimson-white QA impact crosshair
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 2.2,
      });
      // Expanding depth-softened supersonic shock dome
      d.shockDome = ctx.mesh('dome', 'domeHalf', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 2.3,
        contactWidth: 0.65,
        hdrBoost: PAL.r.hdr,
      });
      // Vertical orbital assertion flash spire
      d.pillar = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 7.5,
        contactWidth: 0.60,
        hdrBoost: PAL.r.hdr,
      });
      // CRITICAL REGRESSION true-damage shatter burst when victim was Spotted
      d.critSeal = spotted
        ? ctx.mesh('sigil', 'plane', {
          style: 2,
          primary: PAL.r.core,
          secondary: PAL.r.mid,
          core: PAL.r.core,
          spinDir: -3.0,
        })
        : null;

      ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        count: k.n(spotted ? 26 : 18),
        life: 0.78,
        speedMin: 3.2,
        speedMax: 9.2,
        upMin: 1.4,
        upMax: 5.2,
        gravity: 9.8,
        scaleMin: 0.14,
        scaleMax: 0.30,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: PAL.r.hdr,
      });
      ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        count: k.n(spotted ? 18 : 12),
        life: 1.05,
        speedMin: 1.0,
        speedMax: 4.5,
        upMin: 1.5,
        upMax: 4.2,
        gravity: -0.6,
        scaleMin: 0.12,
        scaleMax: 0.26,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.8,
      });
      d.yaw = ctx.rngRange(0, TWO_PI);
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const afterU = beats.aftermath;

      if (d.reticle) {
        const s = lerp(0.8, 3.1, easeOutExpo(remap(t, 0, 0.24)));
        d.reticle.setPos(hx, 0.08, hz);
        d.reticle.setRot(-HALF_PI, 0, d.yaw + t * 1.8);
        d.reticle.setScale(s, s, 1);
        d.reticle.setOpacity((1 - afterU) * 0.95);
        d.reticle.setTime(t * 2.2);
      }

      if (d.shockDome) {
        const expU = easeOutCubic(remap(t, 0, 0.42));
        const r = lerp(0.45, 2.75, expU);
        d.shockDome.setPos(hx, 0.02, hz);
        d.shockDome.setScale(r, lerp(1.5, 0.85, expU), r);
        d.shockDome.setOpacity((1 - expU) * 0.92);
        d.shockDome.setDissolve(expU * 0.9);
        d.shockDome.setHdr(lerp(PAL.r.hdr, 1.2, expU));
        d.shockDome.setTime(t);
        d.shockDome.setVisible(expU < 0.98);
      }

      if (d.pillar) {
        const pU = remap(t, 0, 0.36);
        const rad = lerp(2.2, 0.25, easeOutQuad(pU));
        d.pillar.setPos(hx, 0.05, hz);
        d.pillar.setRot(-HALF_PI, 0, 0); // local +Z -> world +Y
        d.pillar.setScale(rad, rad, lerp(5.2, 1.8, pU));
        d.pillar.setOpacity((1 - pU) * 0.95);
        d.pillar.setDissolve(pU);
        d.pillar.setHdr(PAL.r.hdr);
        d.pillar.setTime(t);
        d.pillar.setVisible(pU < 0.98);
      }

      if (d.critSeal) {
        const cU = remap(t, 0, 0.55);
        const s = lerp(0.6, 2.6, easeOutExpo(cU));
        d.critSeal.setPos(hx, hy + 0.15, hz);
        d.critSeal.setRot(-HALF_PI, 0, -t * 3.6);
        d.critSeal.setScale(s, s, 1);
        d.critSeal.setOpacity((1 - cU) * 0.95);
        d.critSeal.setTime(t * 3.0);
        d.critSeal.setVisible(cU < 0.98);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Module Export Contract
// ---------------------------------------------------------------------------
export default {
  atk: {
    upgraded: true,
    speed: 2150,
    topology: 'linear-rail',
    fire(k, a, fromPos, toPos) {
      return fireAutoAttack(k, a, fromPos, toPos);
    },
    hit(k, a, hitPos) {
      hitAutoAttack(k, a, hitPos);
    },
  },

  q: {
    upgraded: true,
    topology: 'linear-rail',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'charge') return startQCharge(k, m);
      if (m.k === 'chargeEnd') {
        stopActiveCharge(m.sid);
        return true;
      }
      if (m.k === 'hit') {
        if (m.id != null) {
          k.socketPos(m.id, 'chest', _v0);
          spawnQHit(k, m, _v0.x, _v0.y, _v0.z, isSpotted(k, m.id));
        }
        return false;
      }
      if (m.k === 'proj' || !m.k) return fireQProjectile(k, m);
      return false;
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      spawnQHit(k, m, x * S, 0.72, y * S, false);
    },
  },

  w: {
    upgraded: true,
    topology: 'flocking-swarm',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'circle' || m.k === 'zone' || m.k === 'area') return false;
      return castWScoutDrone(k, m);
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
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
            spinDir: 1.6,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const r = ctx.data.ring;
          if (!r) return;
          const s = lerp(0.5, 1.5, easeOutCubic(beats.progress));
          r.setPos(x * S, 0.08, y * S);
          r.setRot(-HALF_PI, 0, t * 2.0);
          r.setScale(s, s, 1);
          r.setOpacity(1 - beats.aftermath);
          r.setTime(t * 2.0);
        },
      });
    },
  },

  e: {
    upgraded: true,
    topology: 'catenary-chains',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'hit') {
        spawnESlowClamp(k, m);
        return false;
      }
      if (m.k === 'dash' || !m.k) return castEEdgeCase(k, m);
      return false;
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      k.spawnEffect({
        dur: 0.40,
        holdEnd: 0.03,
        hdrPeak: PAL.e.hdr,
        onInit(ctx) {
          ctx.data.box = ctx.mesh('solid', 'cageFrame', {
            dark: PAL.e.dark,
            mid: PAL.e.mid,
            core: PAL.e.core,
            hdrBoost: PAL.e.hdr,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const b = ctx.data.box;
          if (!b) return;
          const s = lerp(0.65, 1.35, easeOutQuad(beats.progress));
          b.setPos(x * S, 0.05, y * S);
          b.setRot(0, 0.785, 0);
          b.setScale(s, 0.35 * (1 - beats.aftermath), s);
          b.setOpacity(1 - beats.aftermath);
          b.setDissolve(beats.aftermath);
          b.setTime(t);
        },
      });
    },
  },

  r: {
    upgraded: true,
    topology: 'linear-rail',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'gping') return castRGlobalSightline(k, m);
      if (m.k === 'hit') {
        if (m.id != null) {
          k.socketPos(m.id, 'chest', _v0);
          spawnRChampionImpact(k, m, _v0.x, _v0.y, _v0.z, isSpotted(k, m.id));
        }
        return false;
      }
      if (m.k === 'proj' || !m.k) return fireRProjectile(k, m);
      return false;
    },
    land(k, m, x, y) {
      if (!fin(x, y)) return;
      spawnRChampionImpact(k, m, x * S, 0.85, y * S, false);
    },
  },
};

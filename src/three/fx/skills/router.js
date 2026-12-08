/**
 * Three.js AAA 3D VFX Module — Router (`router`, "the Network Engineer").
 *
 * Implements all 5 locked 3D silhouettes, programmer-office networking motifs,
 * 3-value HDR selective-bloom palettes (hot cores > 1.05), 5-beat choreography
 * (45-85ms pre-impact hold + climax), depth-softened contact seams, bone/socket
 * anchors, Bounce `hop` stepped vector traces, `Scanned` priority beacons, and
 * paired allies-only RJ45 Port Forward archways:
 *  - AA : Linear Rail          — Mint-emerald TCP frame chevron + ACK blink + LED trail
 *  - Q  : Stepped Fractal Arcs — High-speed Ping Burst hop-packet bolt + TTL hop ticks
 *  - W  : Orthogonal Cage      — Sweeping mint-wireframe Port Scan matrix cube + blind visor + Scanned beacon
 *  - E  : Orthogonal Cage      — Twin beveled square RJ45 Port Forward archways + green-only LEDs + fiber conduit
 *  - R  : Flocking Swarm       — 80-packet orbiting Broadcast Storm halo + 4-hop chain peel + LED spark rain
 *
 * Plain JavaScript ES module (Three.js r160), zero Math.random(), zero per-frame
 * heap allocations, and deterministic parametric evaluateAt(t) scrubbability.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInQuad,
  easeOutBack,
  easeOutExpo,
  easeOutQuad,
  lerp,
  pulseEnvelope,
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
    dark: '#092E22',
    mid: '#2EE6A6',
    core: '#E0FFF4',
    hexDark: 0x092e22,
    hexMid: 0x2ee6a6,
    hexCore: 0xe0fff4,
    hdr: 2.0,
  },
  q: {
    dark: '#0A3024',
    mid: '#2EE6A6',
    core: '#FFFFFF',
    hexDark: 0x0a3024,
    hexMid: 0x2ee6a6,
    hexCore: 0xffffff,
    hdr: 2.6,
  },
  w: {
    dark: '#0B2B22',
    mid: '#7FFFD4',
    core: '#FFFFFF',
    hexDark: 0x0b2b22,
    hexMid: 0x7fffd4,
    hexCore: 0xffffff,
    hdr: 2.6,
  },
  e: {
    dark: '#08291E',
    mid: '#2EE6A6',
    core: '#D4FFF0',
    hexDark: 0x08291e,
    hexMid: 0x2ee6a6,
    hexCore: 0xd4fff0,
    hdr: 2.5,
  },
  r: {
    dark: '#062B1E',
    mid: '#2EE6A6',
    core: '#FFFFFF',
    hexDark: 0x062b1e,
    hexMid: 0x2ee6a6,
    hexCore: 0xffffff,
    hdr: 3.0,
  },
};

// Hop width tapering across n = 1..4 (100% -> 75% -> 60% -> 48%)
const HOP_WIDTH_MUL = [1.0, 0.75, 0.60, 0.48];
const HOP_HDR_BOOST = [2.3, 2.5, 2.75, 3.0];

// Corner port-bracket sign tables for W Port Scan (:80, :443, :2567, :8080)
const CORNER_SX = [-1, 1, 1, -1];
const CORNER_SZ = [-1, -1, 1, 1];

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Buffers
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _trailPt = new THREE.Vector3();
const _axisY = new THREE.Vector3(0, 1, 0);
const _qTmp = new THREE.Quaternion();
const _eTmp = new THREE.Euler(0, 0, 0, 'XYZ');

const _posObj = { x: 0, y: 0, z: 0 };
const _dirObj = { x: 0, y: 0, z: 1 };
const _emptyObj = Object.freeze({});
const _eLandScratch = { sid: null, oid: null, pair: null, x: 0, y: 0, r: 70, ms: 6000 };

const _lOpts = {
  seed: 1,
  jitter: 0.22,
  widthStart: 0.14,
  widthEnd: 0.06,
  archY: 0.18,
};

const _impOpts = {
  worldPos: _vPost,
  dur: 0.30,
  washA: '#062B1E',
  washB: '#2EE6A6',
  shockwave: 0,
  shockDur: 0.30,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.045,
  impactMode: 4,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

// Bounded per-entity active registries (replaced cleanly on refresh/expiry)
const activeScanned = new Map(); // entityId -> { handle, expiresAtMs, pulseAtMs, wx, wz }
const activePortals = new Map(); // oid -> portal record
const activeStorms = new Map();  // sid -> { handle, expiresAtMs, peelTimer, peelDirX, peelDirZ }
const hopThrottle = new Map();   // sid -> { windowStartMs, count }

const MAX_HOPS_PER_SEC = 14;

// ---------------------------------------------------------------------------
// Shared Pure Deterministic Helpers (Zero Heap Allocation)
// ---------------------------------------------------------------------------
function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function hashSeed(x, y, salt) {
  const xi = Math.round((fin(x) ? x : 0) * 17);
  const yi = Math.round((fin(y) ? y : 0) * 23);
  return ((Math.imul(xi, 73856093) ^ Math.imul(yi, 19349663) ^ Math.imul(salt | 0, 83492791)) | 0) || 1;
}

function hash01(seed, idx, salt) {
  let h = ((seed | 0) ^ Math.imul(idx + 1, 374761393) ^ Math.imul(salt | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return (((h ^ (h >>> 16)) >>> 0) % 1000000) / 1000000;
}

function clearImpactOpts() {
  _impOpts.dur = 0.30;
  _impOpts.washA = '#062B1E';
  _impOpts.washB = '#2EE6A6';
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.30;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.045;
  _impOpts.impactMode = 4;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

function hasBuffToken(buffs, token) {
  if (!buffs) return false;
  const s = String(buffs);
  return s === token || s.startsWith(token + ',') || s.endsWith(',' + token) || s.includes(',' + token + ',');
}

function isEntityStructureOrWard(e) {
  if (!e) return false;
  const kind = e.kind || e.utype || '';
  return e.etype === 'struct' || kind === 'tower' || kind === 'core' || kind === 'obj' || kind === 'ward';
}

function isEntityScanned(k, entityId) {
  if (entityId == null) return false;
  const rec = activeScanned.get(entityId);
  if (rec && rec.expiresAtMs > nowMs()) return true;
  if (typeof k.ent === 'function') {
    const e = k.ent(entityId);
    if (e && hasBuffToken(e.buffs, 'scanned')) return true;
  }
  return false;
}

function resolveAimDir(k, m, outVec) {
  if (m && fin(m.dx) && fin(m.dy)) {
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
  if (m && m.sid != null) {
    const basis = k.socketBasis(m.sid, 'weapon_tip', _v1, _dir);
    const l = Math.hypot(basis.dir.x, basis.dir.z);
    if (l > 1e-4) {
      outVec.set(basis.dir.x / l, 0, basis.dir.z / l);
      return outVec;
    }
  }
  outVec.set(1, 0, 0);
  return outVec;
}

/**
 * Analytically populates a dynamic ribbon trail along [headU - spanU, headU]
 * with stepped LED dash modulation so trails stay 100% deterministic on scrub.
 */
function populateLedTrail(trail, ox, oy, oz, ex, ey, ez, headU, spanU, steps, width, camPos) {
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
    const dash = (i & 1) === 0 ? 1.0 : 0.62;
    _trailPt.set(lerp(ox, ex, u), lerp(oy, ey, u), lerp(oz, ez, u));
    trail.push(_trailPt, camPos, width * dash);
  }
  trail.setVisible(true);
}

/**
 * Places an oriented 3D rectangular bar inside a custom InstancedMesh 'box' bank
 * connecting (ax, ay, az) -> (bx, by, bz) using singularity-free XYZ Euler angles.
 */
function placeBarInstance(group, idx, ax, ay, az, bx, by, bz, sx, sy, colorHex, hdr) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len <= 1e-4 || sx <= 1e-4 || sy <= 1e-4) {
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
  group.setInstance(idx, mx, my, mz, rx, ry, 0, sx, sy, len, colorHex, hdr);
}

/**
 * Solves XYZ Euler angles aligning local +Y (shard geometry nose) along unit direction (ux, uy, uz).
 */
function eulerAlignYToDir(ux, uy, uz, outEuler) {
  if (uy < -0.999) {
    outEuler.set(PI, 0, 0);
    return outEuler;
  }
  if (uy > 0.999) {
    outEuler.set(0, 0, 0);
    return outEuler;
  }
  _v4.set(ux, uy, uz);
  _qTmp.setFromUnitVectors(_axisY, _v4);
  outEuler.setFromQuaternion(_qTmp, 'XYZ');
  return outEuler;
}

function hideInstances(group, fromIdx, toIdx) {
  if (!group) return;
  for (let i = fromIdx; i < toIdx; i += 1) {
    group.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  }
}

/**
 * Stamps a 3D TCP packet chevron (`>` dark bezel + mint body + glowing header)
 * using 5 instances inside a custom 'box' InstancedMesh group.
 */
function placeTcpChevron(group, baseIdx, cx, cy, cz, dirX, dirZ, scale, darkHex, midHex, coreHex, hdrCore) {
  const rx = -dirZ;
  const rz = dirX;
  const wingBack = 0.24 * scale;
  const wingSpread = 0.22 * scale;
  const nose = 0.14 * scale;
  const thick = 0.042 * scale;
  const darkThick = 0.056 * scale;

  const nx = cx + dirX * nose;
  const nz = cz + dirZ * nose;
  const lx = cx - dirX * wingBack + rx * wingSpread;
  const lz = cz - dirZ * wingBack + rz * wingSpread;
  const rrx = cx - dirX * wingBack - rx * wingSpread;
  const rrz = cz - dirZ * wingBack - rz * wingSpread;

  // 0-1: Dark matte PCB outer chevron rails (below bloom threshold)
  placeBarInstance(group, baseIdx + 0, lx, cy - 0.02, lz, nx, cy - 0.02, nz, darkThick, darkThick, darkHex, 0.85);
  placeBarInstance(group, baseIdx + 1, rrx, cy - 0.02, rrz, nx, cy - 0.02, nz, darkThick, darkThick, darkHex, 0.85);
  // 2-3: Luminous mint inner chevron arms
  placeBarInstance(group, baseIdx + 2, lx, cy + 0.015, lz, nx, cy + 0.015, nz, thick, thick, midHex, 1.35);
  placeBarInstance(group, baseIdx + 3, rrx, cy + 0.015, rrz, nx, cy + 0.015, nz, thick, thick, midHex, 1.35);
  // 4: Hot ACK header crossbar core (> 1.05 bloom)
  const bx = cx - dirX * (wingBack * 0.35);
  const bz = cz - dirZ * (wingBack * 0.35);
  placeBarInstance(
    group,
    baseIdx + 4,
    bx + rx * (wingSpread * 0.48), cy + 0.02, bz + rz * (wingSpread * 0.48),
    bx - rx * (wingSpread * 0.48), cy + 0.02, bz - rz * (wingSpread * 0.48),
    thick * 0.9, thick * 0.9, coreHex, hdrCore,
  );
}

// ---------------------------------------------------------------------------
// Shared System 1: Broadcast Storm Active Tracker & Packet Peel Cue
// ---------------------------------------------------------------------------
function notifyStormPeel(sid, dirX, dirZ) {
  if (sid == null) return;
  const rec = activeStorms.get(sid);
  if (!rec || rec.expiresAtMs <= nowMs()) return;
  rec.peelTimer = 0.22;
  rec.peelDirX = dirX;
  rec.peelDirZ = dirZ;
}

function isStormActive(sid) {
  if (sid == null) return false;
  const rec = activeStorms.get(sid);
  return !!(rec && rec.expiresAtMs > nowMs());
}

// ---------------------------------------------------------------------------
// Shared System 2: Scanned Mark (3000ms Overhead Beacon) + Blind Visor (1000ms)
// ---------------------------------------------------------------------------
function pulseScannedBeacon(entityId) {
  if (entityId == null) return;
  const rec = activeScanned.get(entityId);
  if (rec) rec.pulseAtMs = nowMs();
}

function applyScannedStatus(k, entityId, fallbackWx, fallbackWz, blindMs = 1000, markMs = 3000) {
  if (!k || !k.spawnEffect || entityId == null) return;
  const prev = activeScanned.get(entityId);
  if (prev && prev.handle && prev.handle.isAlive()) {
    prev.handle.stop();
  }
  activeScanned.delete(entityId);

  const blindSec = Math.max(0.2, blindMs * 0.001);
  const markSec = Math.max(0.8, markMs * 0.001);
  const dur = Math.max(blindSec, markSec) + 0.25;
  const rec = {
    handle: null,
    expiresAtMs: nowMs() + markSec * 1000,
    pulseAtMs: -99999,
    wx: fallbackWx,
    wz: fallbackWz,
  };

  rec.handle = k.spawnEffect({
    dur,
    seed: hashSeed(fallbackWx * 100, fallbackWz * 100, 313),
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: markSec,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.eid = entityId;
      d.wx = fallbackWx;
      d.wz = fallbackWz;
      d.blindSec = blindSec;
      d.markSec = markSec;

      // Rotating aquamarine overhead Scanned reticle + diamond beacon (0.55m above head)
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 1.8,
      });

      // Custom box bank: 0-1 blind scanline visor bars across head eyes; 2-3 overhead diamond bracket ticks
      d.visor = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 4,
        life: dur + 0.05,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 1.8,
      });

      // Rotating aquamarine diamond shard hovering 0.55m above head
      d.diamond = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: 1,
        life: dur + 0.05,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 2.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      let hx = d.wx;
      let hy = 1.45;
      let hz = d.wz;

      if (d.eid != null && typeof k.ent === 'function' && k.ent(d.eid)) {
        k.socketPos(d.eid, 'head', _v0);
        hx = _v0.x;
        hy = _v0.y;
        hz = _v0.z;
        d.wx = hx;
        d.wz = hz;
        rec.wx = hx;
        rec.wz = hz;
      }

      const markFade = 1.0 - smoothstep(d.markSec - 0.20, d.markSec + 0.22, t);
      const pulseAge = (nowMs() - rec.pulseAtMs) * 0.001;
      const lockPulse = pulseAge >= 0 && pulseAge < 0.28 ? (1.0 - pulseAge / 0.28) : 0;
      const beaconY = hy + 0.55 + Math.sin(t * 4.5) * 0.04;

      if (d.reticle) {
        const sc = (0.44 + 0.16 * lockPulse) * smoothstep(0.0, 0.08, t) * (0.65 + 0.35 * markFade);
        d.reticle.setVisible(markFade > 0.01);
        if (markFade > 0.01) {
          d.reticle
            .setPos(hx, beaconY, hz)
            .setRot(-HALF_PI, 0, t * 2.4)
            .setScale(sc, sc, 1)
            .setOpacity(Math.min(1, (0.78 + 0.45 * lockPulse) * markFade))
            .setTime(t * 2.2);
        }
      }

      if (d.diamond && d.diamond.count > 0) {
        if (markFade > 0.01) {
          const ds = (0.20 + 0.11 * lockPulse) * smoothstep(0.0, 0.08, t) * markFade;
          const col = lockPulse > 0.2 ? PAL.w.hexCore : PAL.w.hexMid;
          const hdr = lerp(1.55, PAL.w.hdr, lockPulse);
          d.diamond.setInstance(0, hx, beaconY + 0.12, hz, 0, t * 3.6, 0, ds * 1.15, ds * 1.45, ds * 1.15, col, hdr);
        } else {
          d.diamond.setInstance(0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }

      if (d.visor && d.visor.count >= 4) {
        // 1000ms flickering dark-aquamarine blind scanline visor across head eyes
        const blindActive = t < d.blindSec;
        if (blindActive) {
          const bFade = 1.0 - smoothstep(d.blindSec - 0.14, d.blindSec, t);
          const flicker = 0.65 + 0.35 * Math.sin(t * 44.0);
          const sweepY = Math.sin(t * 14.0) * 0.05;
          d.visor.setInstance(0, hx, hy + 0.03, hz, 0, t * 1.4, 0, 0.48 * bFade, 0.11 * bFade, 0.48 * bFade, PAL.w.hexDark, 0.9);
          d.visor.setInstance(1, hx, hy + 0.03 + sweepY, hz, 0, -t * 2.2, 0, 0.54 * bFade, 0.032 * bFade, 0.54 * bFade, PAL.w.hexMid, 1.45 * flicker);
        } else {
          d.visor.setInstance(0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          d.visor.setInstance(1, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }

        // Overhead vertical port-bracket pips flanking the rotating Scanned diamond
        if (markFade > 0.01) {
          const ang = t * 2.4;
          const ox = Math.cos(ang) * (0.24 + 0.06 * lockPulse);
          const oz = Math.sin(ang) * (0.24 + 0.06 * lockPulse);
          const hTick = 0.16 * markFade;
          const col = lockPulse > 0.25 ? PAL.w.hexCore : PAL.w.hexMid;
          const hdr = lerp(1.35, 2.4, lockPulse);
          d.visor.setInstance(2, hx + ox, beaconY + 0.08, hz + oz, 0, -ang, 0, 0.035, hTick, 0.035, col, hdr);
          d.visor.setInstance(3, hx - ox, beaconY + 0.08, hz - oz, 0, -ang, 0, 0.035, hTick, 0.035, col, hdr);
        } else {
          d.visor.setInstance(2, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          d.visor.setInstance(3, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }
    },
    onDispose() {
      const cur = activeScanned.get(entityId);
      if (cur === rec) activeScanned.delete(entityId);
    },
  });

  activeScanned.set(entityId, rec);
}

// ---------------------------------------------------------------------------
// Shared System 3: Bounce `hop` Stepped Fractal PCB Vector Arcs + TTL Ticks
// ---------------------------------------------------------------------------
function allowHopFx(sid) {
  const key = sid != null ? sid : '_global';
  const now = nowMs();
  let rec = hopThrottle.get(key);
  if (!rec) {
    rec = { windowStartMs: now, count: 0 };
    hopThrottle.set(key, rec);
  }
  if (now - rec.windowStartMs >= 1000) {
    rec.windowStartMs = now;
    rec.count = 0;
  }
  if (rec.count >= MAX_HOPS_PER_SEC) return false;
  rec.count += 1;
  return true;
}

function spawnBounceHop(k, sid, x0Sim, y0Sim, x1Sim, y1Sim, hopIndex = 1, scannedBoost = false, showTtl = true) {
  if (!k || !k.spawnEffect || !fin(x0Sim, y0Sim, x1Sim, y1Sim)) return false;
  if (!allowHopFx(sid)) return false;

  const nIdx = Math.max(0, Math.min(3, (hopIndex | 0) - 1));
  const wMul = HOP_WIDTH_MUL[nIdx];
  const hdrPeak = scannedBoost ? Math.max(2.7, HOP_HDR_BOOST[nIdx]) : HOP_HDR_BOOST[nIdx];
  const ax = x0Sim * S;
  const az = y0Sim * S;
  const bx = x1Sim * S;
  const bz = y1Sim * S;
  const ay = 0.85;
  const by = 0.85;

  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.08) return false;

  const seed = hashSeed(x0Sim + x1Sim, y0Sim + y1Sim, 400 + hopIndex * 37);
  const dur = 0.34;
  const midHex = scannedBoost ? PAL.w.hexMid : PAL.q.hexMid;
  const midStr = scannedBoost ? PAL.w.mid : PAL.q.mid;

  // Deterministic orthogonal PCB right-angle elbow waypoint
  const perpSign = (hopIndex & 1) === 0 ? 1 : -1;
  const invD = 1 / dist;
  const rx = -dz * invD * perpSign;
  const rz = dx * invD * perpSign;
  const elbowOff = Math.min(0.68, dist * 0.24);
  const elbowX = lerp(ax, bx, 0.5) + rx * elbowOff;
  const elbowY = 0.94 + 0.10 * nIdx;
  const elbowZ = lerp(az, bz, 0.5) + rz * elbowOff;

  k.spawnEffect({
    dur,
    seed,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.018,
    climaxEnd: 0.09,
    sustainEnd: 0.20,
    hdrPeak,
    onInit(ctx) {
      const d = ctx.data;
      d.seed = seed;

      // 24fps quantized stepped fractal PCB vector arc
      d.arc = ctx.lightning({
        dark: PAL.q.dark,
        mid: midStr,
        core: PAL.q.core,
        scrollSpeed: 6.0,
        hdrBoost: hdrPeak,
        additive: true,
      });

      // Right-angle PCB bus segments (2) + TTL hop-counter pips (up to 4) = 6 box instances
      d.bars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 6,
        life: dur + 0.05,
        colorA: midStr,
        colorB: PAL.q.core,
        hdr: hdrPeak,
      });

      // Crisp arrival diamond / Scanned priority lock snap
      d.snap = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: midStr,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.2 + nIdx * 0.5,
      });

      // Directional exit sparks at target chest
      _posObj.x = bx;
      _posObj.y = by;
      _posObj.z = bz;
      _dirObj.x = dx * invD;
      _dirObj.y = 0.2;
      _dirObj.z = dz * invD;
      ctx.burstInstanced('glint', {
        origin: _posObj,
        dir: _dirObj,
        coneSpread: 1.5,
        count: k.lite ? 3 : 6,
        delay: 0.02,
        life: 0.28,
        speedMin: 1.8,
        speedMax: 4.5,
        upMin: 0.4,
        upMax: 1.8,
        gravity: 3.0,
        scaleMin: 0.09,
        scaleMax: 0.19,
        colorA: PAL.q.core,
        colorB: midStr,
        hdr: hdrPeak,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const alpha = (1.0 - beats.aftermath) * smoothstep(0.0, 0.02, t);
      const qFrame = Math.floor(t * 24);

      if (d.arc) {
        _v0.set(ax, ay, az);
        _v1.set(bx, by, bz);
        _lOpts.seed = d.seed + qFrame * 31;
        _lOpts.jitter = 0.18 * wMul;
        _lOpts.widthStart = 0.16 * wMul;
        _lOpts.widthEnd = 0.07 * wMul;
        _lOpts.archY = 0.16 + 0.06 * nIdx;
        d.arc.update(_v0, _v1, _lOpts);
        d.arc.setOpacity(alpha);
        d.arc.setDissolve(beats.aftermath);
        d.arc.setHdr(lerp(1.4, hdrPeak, beats.climax));
        d.arc.setTime(t);
        d.arc.setVisible(alpha > 0.01);
      }

      if (d.bars && d.bars.count >= 6) {
        if (alpha > 0.01) {
          const barW = 0.042 * wMul * (1.0 - 0.5 * beats.aftermath);
          const colBus = beats.climax > 0.25 ? PAL.q.hexCore : midHex;
          const hdrBus = lerp(1.3, hdrPeak, beats.climax);
          // Stepped 90-degree PCB elbow trace (2 segments: A -> Elbow -> B)
          placeBarInstance(d.bars, 0, ax, ay, az, elbowX, elbowY, elbowZ, barW, barW, colBus, hdrBus);
          placeBarInstance(d.bars, 1, elbowX, elbowY, elbowZ, bx, by, bz, barW, barW, colBus, hdrBus);

          // Flashing TTL hop-counter ticks hovering above bounced target (1..4 crisp ticks)
          const ttlCount = showTtl ? (nIdx + 1) : 0;
          const ttlEnv = pulseEnvelope(t, 0.01, 0.04, 0.18, 0.32);
          const tickY = by + 1.12 + 0.08 * easeOutQuad(remap(t, 0.0, 0.22));
          for (let i = 0; i < 4; i += 1) {
            if (i < ttlCount && ttlEnv > 0.02) {
              const offset = (i - (ttlCount - 1) * 0.5) * 0.12;
              d.bars.setInstance(
                2 + i,
                bx + offset, tickY, bz,
                0, 0, 0,
                0.045 * ttlEnv, 0.16 * ttlEnv, 0.045 * ttlEnv,
                i === ttlCount - 1 ? PAL.q.hexCore : midHex,
                hdrPeak * 0.9,
              );
            } else {
              d.bars.setInstance(2 + i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            }
          }
        } else {
          hideInstances(d.bars, 0, d.bars.count);
        }
      }

      if (d.snap) {
        const snapEnv = pulseEnvelope(t, 0.01, 0.04, 0.10, 0.26);
        d.snap.setVisible(snapEnv > 0.01);
        if (snapEnv > 0.01) {
          const sc = lerp(0.32, scannedBoost ? 0.95 : 0.68, easeOutExpo(remap(t, 0.01, 0.18))) * wMul;
          d.snap
            .setPos(bx, by, bz)
            .setRot(-HALF_PI, 0, t * 3.0)
            .setScale(sc, sc, 1)
            .setOpacity(snapEnv)
            .setTime(t * 2.5);
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 1. AA — Basic Attack: Linear Rail (Mint-Emerald TCP Frame Chevron + ACK Blink)
// Palette: #092E22 (Dark) / #2EE6A6 (Mid) / #E0FFF4 (Hot Core 2.0x)
// ---------------------------------------------------------------------------
const atk = {
  upgraded: true,
  speed: 2000,
  topology: 'Linear Rail',

  fire(k, a, fromPos, toPos) {
    if (!k || !k.spawnEffect || !fromPos || !toPos) return;
    const fx = fromPos.x;
    const fy = fromPos.y;
    const fz = fromPos.z;
    const tx = toPos.x;
    const ty = toPos.y;
    const tz = toPos.z;

    const dx = tx - fx;
    const dz = tz - fz;
    const dist = Math.hypot(dx, dz);
    const invD = dist > 1e-4 ? 1 / dist : 1;
    const ux = dist > 1e-4 ? dx * invD : 1;
    const uz = dist > 1e-4 ? dz * invD : 0;

    const windupSec = 0.025; // 25ms antenna blip
    const flightSec = Math.min(0.45, Math.max(0.055, dist / 20.0)); // 2000 px/s = 20 u/s (0.25s at 500px)
    const fadeSec = 0.14;
    const dur = windupSec + flightSec + fadeSec;
    const storm = a && a.f != null ? isStormActive(a.f) : false;

    if (a && a.f != null) {
      k.recoil(a.f, 'atk', 0.25);
      k.pulseRim(a.f, PAL.aa.hexMid, storm ? 1.25 : 0.85, 0.14);
      if (storm) notifyStormPeel(a.f, ux, uz);
    }

    const seed = hashSeed(fx * 100 + tx * 50, fz * 100 + tz * 50, 101);

    k.spawnEffect({
      dur,
      seed,
      buildupEnd: windupSec,
      telegraphEnd: windupSec,
      holdStart: 0.005,
      holdEnd: windupSec,
      climaxEnd: windupSec + 0.045,
      sustainEnd: windupSec + flightSec,
      hdrPeak: storm ? 2.4 : PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.len = Math.min(0.85, Math.max(0.40, dist * 0.20));

        // Hot #E0FFF4 (2.0x) TCP packet core rail spine
        d.spine = ctx.mesh('beam', 'beam', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          scrollSpeed: 5.2,
          hdrBoost: storm ? 2.35 : PAL.aa.hdr,
          additive: true,
        });

        // 3D TCP frame chevron assembly (5 box bars: dark chassis + mint wings + hot header)
        d.chevron = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 5,
          life: dur + 0.05,
          colorA: PAL.aa.mid,
          colorB: PAL.aa.core,
          hdr: PAL.aa.hdr,
        });

        // Beat 1 25ms antenna link-LED blip at weapon_tip
        d.muzzleBlip = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.core,
          spinDir: 2.4,
        });

        // Razor ribbon trail of fading green LED dashes
        d.trail = ctx.trail({
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          scrollSpeed: 4.4,
          hdrBoost: 1.75,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const inWindup = t < windupSec;
        const flightU = clamp01((t - windupSec) / flightSec);
        const afterU = clamp01((t - (windupSec + flightSec)) / fadeSec);

        // 25ms antenna link-LED blip on weapon_tip
        if (d.muzzleBlip) {
          if (inWindup) {
            const u = remap(t, 0, windupSec);
            const sz = lerp(0.46, 0.22, easeOutQuad(u));
            d.muzzleBlip.mesh.position.set(fx, fy, fz);
            d.muzzleBlip.mesh.lookAt(tx, ty, tz);
            d.muzzleBlip.setScale(sz, sz, 1);
            d.muzzleBlip.setOpacity(0.95);
            d.muzzleBlip.setTime(t * 3.0);
            d.muzzleBlip.setVisible(true);
          } else {
            d.muzzleBlip.setVisible(false);
          }
        }

        // TCP packet core rail + 3D chevron body
        if (inWindup || afterU >= 0.99) {
          if (d.spine) d.spine.setVisible(false);
          if (d.chevron) hideInstances(d.chevron, 0, d.chevron.count);
        } else {
          const px = lerp(fx, tx, flightU);
          const py = lerp(fy, ty, flightU);
          const pz = lerp(fz, tz, flightU);

          if (d.spine) {
            const tailU = Math.max(0, flightU - d.len / Math.max(0.25, dist));
            const sx = lerp(fx, tx, tailU);
            const sy = lerp(fy, ty, tailU);
            const sz = lerp(fz, tz, tailU);
            const segLen = Math.max(0.16, (flightU - tailU) * dist);
            d.spine.mesh.position.set(sx, sy, sz);
            d.spine.mesh.lookAt(tx, ty, tz);
            d.spine.setScale(0.24, 0.24, segLen);
            d.spine.setOpacity((1.0 - afterU) * 0.92);
            d.spine.setDissolve(afterU);
            d.spine.setHdr((storm ? 2.35 : PAL.aa.hdr) * (0.9 + 0.15 * beats.climax));
            d.spine.setTime(t);
            d.spine.setVisible(true);
          }

          if (d.chevron && d.chevron.count >= 5) {
            const chevScale = (storm ? 1.18 : 1.0) * (1.0 - 0.55 * afterU);
            placeTcpChevron(
              d.chevron, 0,
              px, py, pz,
              ux, uz,
              chevScale,
              PAL.aa.hexDark,
              PAL.aa.hexMid,
              PAL.aa.hexCore,
              storm ? 2.35 : PAL.aa.hdr,
            );
          }
        }

        // Stepped green LED dash trail
        if (d.trail) {
          if (inWindup || afterU >= 0.99) {
            d.trail.setVisible(false);
          } else {
            const spanU = Math.min(0.42, 1.35 / Math.max(0.3, dist));
            populateLedTrail(
              d.trail,
              fx, fy, fz,
              tx, ty, tz,
              flightU,
              spanU,
              5,
              0.095 * (1.0 - afterU),
              ctx.cameraPos,
            );
            d.trail.setOpacity(1.0 - afterU);
            d.trail.setDissolve(afterU * 0.85);
            d.trail.setTime(t);
          }
        }
      },
    });

    return windupSec + flightSec;
  },

  hit(k, a, hitPos) {
    if (!k || !k.spawnEffect || !hitPos) return;
    const hx = hitPos.x;
    const hy = hitPos.y;
    const hz = hitPos.z;
    const targetEnt = a && a.t != null && typeof k.ent === 'function' ? k.ent(a.t) : null;
    const isStruct = isEntityStructureOrWard(targetEnt);
    const scanned = !isStruct && a && a.t != null ? isEntityScanned(k, a.t) : false;

    if (a && a.t != null) {
      if (scanned) {
        pulseScannedBeacon(a.t);
        k.pulseRim(a.t, PAL.w.hexMid, 1.25, 0.16);
      } else {
        k.pulseRim(a.t, PAL.aa.hexMid, 0.85, 0.12);
      }
    }

    const midStr = scanned ? PAL.w.mid : PAL.aa.mid;
    const midHex = scanned ? PAL.w.hexMid : PAL.aa.hexMid;
    const coreStr = scanned ? PAL.w.core : PAL.aa.core;
    const hdr = scanned ? 2.45 : PAL.aa.hdr;

    k.spawnEffect({
      dur: 0.24,
      seed: hashSeed(hx * 100, hz * 100, 127),
      buildupEnd: 0.01,
      telegraphEnd: 0.01,
      holdStart: 0.0,
      holdEnd: 0.012,
      climaxEnd: 0.075,
      sustainEnd: 0.14,
      hdrPeak: hdr,
      onInit(ctx) {
        const d = ctx.data;
        // Clean mint packet snap + brief ACK blink at target chest
        d.ackSigil = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: midStr,
          secondary: PAL.aa.dark,
          core: coreStr,
          spinDir: scanned ? 3.2 : 1.8,
        });

        // Brief horizontal ACK blink bar (2 bars: ACK frame + bright blink dash)
        d.ackBars = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 2,
          life: 0.22,
          colorA: midStr,
          colorB: coreStr,
          hdr,
        });

        // Clean LED hit sparks (structure hits get minimal non-bouncing sparks)
        _posObj.x = hx;
        _posObj.y = hy;
        _posObj.z = hz;
        ctx.burstInstanced('glint', {
          origin: _posObj,
          count: isStruct ? 3 : (scanned ? 8 : 5),
          delay: 0.0,
          life: 0.22,
          speedMin: 1.6,
          speedMax: scanned ? 4.8 : 3.6,
          upMin: 0.5,
          upMax: 1.9,
          gravity: 3.5,
          scaleMin: 0.08,
          scaleMax: scanned ? 0.20 : 0.15,
          colorA: coreStr,
          colorB: midStr,
          hdr,
        });
        d.yaw = ctx.rngRange(0, TAU);
      },
      onUpdate(t, _dt, _beats, ctx) {
        const d = ctx.data;
        const env = 1.0 - smoothstep(0.04, 0.16, t);
        if (d.ackSigil) {
          d.ackSigil.setVisible(env > 0.01);
          if (env > 0.01) {
            const sc = lerp(0.28, scanned ? 0.92 : 0.62, easeOutExpo(remap(t, 0, 0.12)));
            d.ackSigil
              .setPos(hx, hy, hz)
              .setRot(-HALF_PI, 0, d.yaw + t * 2.2)
              .setScale(sc, sc, 1)
              .setOpacity(env * 0.95)
              .setTime(t * 2.8);
          }
        }

        if (d.ackBars && d.ackBars.count >= 2) {
          const blinkEnv = pulseEnvelope(t, 0.0, 0.02, 0.07, 0.15);
          if (blinkEnv > 0.02) {
            const w = lerp(0.18, scanned ? 0.64 : 0.44, easeOutExpo(remap(t, 0, 0.08)));
            d.ackBars.setInstance(0, hx, hy + 0.04, hz, 0, d.yaw, 0, w, 0.04 * blinkEnv, 0.04 * blinkEnv, PAL.aa.hexCore, hdr);
            d.ackBars.setInstance(1, hx, hy - 0.04, hz, 0, d.yaw, 0, w * 0.72, 0.03 * blinkEnv, 0.03 * blinkEnv, midHex, 1.35);
          } else {
            hideInstances(d.ackBars, 0, 2);
          }
        }
      },
    });
  },
};

// ---------------------------------------------------------------------------
// 2. Q — Ping Burst (projectile, bounce) | Topology: Stepped Fractal Arcs
// Palette: #0A3024 (Dark) / #2EE6A6 (Mid) / #FFFFFF (Hot Core 2.6x)
// ---------------------------------------------------------------------------
function spawnQImpactDiamond(k, sid, targetId, wx, wy, wz) {
  if (!k || !k.spawnEffect) return;
  const scanned = targetId != null ? isEntityScanned(k, targetId) : false;
  if (targetId != null) {
    if (scanned) pulseScannedBeacon(targetId);
    k.pulseRim(targetId, scanned ? PAL.w.hexMid : PAL.q.hexMid, scanned ? 1.45 : 1.15, 0.20);
  }
  const midStr = scanned ? PAL.w.mid : PAL.q.mid;
  const midHex = scanned ? PAL.w.hexMid : PAL.q.hexMid;

  k.lightWorld(wx, wy + 0.35, wz, midHex, 10, 0.20);

  k.spawnEffect({
    dur: 0.38,
    seed: hashSeed(wx * 100, wz * 100, 211),
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.018,
    climaxEnd: 0.09,
    sustainEnd: 0.22,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Crisp mint-white impact diamond reticle
      d.diamond = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: midStr,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.8,
      });

      // Expanding stepped vector bounce-ready shock ring
      d.ring = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.q.dark,
        mid: midStr,
        core: PAL.q.core,
        scrollSpeed: 4.8,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // 6 drifting green LED pips (Beat 5 aftermath)
      _posObj.x = wx;
      _posObj.y = wy;
      _posObj.z = wz;
      ctx.burstInstanced('glint', {
        origin: _posObj,
        count: k.lite ? 4 : 6,
        delay: 0.02,
        life: 0.34,
        speedMin: 1.5,
        speedMax: 4.2,
        upMin: 0.6,
        upMax: 2.2,
        gravity: 2.2,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.q.core,
        colorB: midStr,
        hdr: PAL.q.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const env = 1.0 - beats.aftermath;

      if (d.diamond) {
        const sc = lerp(0.38, scanned ? 1.25 : 0.98, easeOutExpo(remap(t, 0, 0.14)));
        d.diamond.setVisible(env > 0.01);
        if (env > 0.01) {
          d.diamond
            .setPos(wx, wy, wz)
            .setRot(-HALF_PI, 0, PI * 0.25 + t * 2.5)
            .setScale(sc, sc, 1)
            .setOpacity(env)
            .setTime(t * 2.6);
        }
      }

      if (d.ring) {
        const rEnv = pulseEnvelope(t, 0.0, 0.03, 0.10, 0.30);
        const rSc = lerp(0.32, 1.15, easeOutExpo(remap(t, 0, 0.26)));
        d.ring.setVisible(rEnv > 0.01);
        if (rEnv > 0.01) {
          d.ring
            .setPos(wx, wy, wz)
            .setRot(HALF_PI, 0, t * 3.5)
            .setScale(rSc, rSc, 0.32)
            .setOpacity(rEnv * 0.9)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.4, PAL.q.hdr, beats.climax))
            .setTime(t);
        }
      }
    },
  });
}

function fireQPingBurst(k, m) {
  if (!k || !k.spawnEffect) return false;
  const sid = m.sid;
  const me = k.me(m);
  const oxSim = fin(m.x) ? m.x : me.x;
  const oySim = fin(m.y) ? m.y : me.y;
  const dir = resolveAimDir(k, m, _dir);
  const dx = dir.x;
  const dz = dir.z;
  const yaw = Math.atan2(dx, dz);

  const rangeSim = fin(m.range) && m.range > 0 ? m.range : 700;
  const widthSim = fin(m.width) && m.width > 0 ? m.width : 56;
  const speedSim = fin(m.speed) && m.speed > 0 ? m.speed : 1900;

  const rangeW = rangeSim * S;
  const widthW = widthSim * S;
  const speedW = speedSim * S;

  // Beat 1: Router snaps hand_r antenna forward
  if (sid != null) {
    k.recoil(sid, 'q', 0.4);
    k.pulseRim(sid, PAL.q.hexMid, 1.15, 0.20);
  }

  // Beat 2: Authoritative 700x56px mint-green packet lane guide
  k.line(oxSim, oySim, dx, dz, rangeSim, widthSim, PAL.q.hexMid, 0.26, 0.20);

  // Resolve weapon_tip socket height while honoring authoritative sim origin
  k.socketPos(sid, 'weapon_tip', _v0);
  const wx0 = fin(m.x) ? oxSim * S : _v0.x;
  const wy0 = Math.max(0.70, _v0.y);
  const wz0 = fin(m.y) ? oySim * S : _v0.z;
  const ex = wx0 + dx * rangeW;
  const ez = wz0 + dz * rangeW;

  // Exact 5-beat timing from router.md: 45ms hold -> dispatch -> 368ms flight -> 920ms end
  const holdEnd = 0.045;
  const flightDur = Math.max(0.18, rangeW / speedW); // 0.368s for 700px at 1900px/s
  const climaxEnd = holdEnd + 0.085;
  const sustainEnd = Math.max(holdEnd + flightDur + 0.12, 0.54);
  const dur = 0.92;

  const seed = hashSeed(oxSim, oySim, 202);
  const dashCount = k.lite ? 6 : 10;

  k.spawnEffect({
    dur,
    seed,
    buildupEnd: 0.022,
    telegraphEnd: 0.075,
    holdStart: 0.010,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.seed = seed;
      d.dashCount = dashCount;

      // High-speed 3D ICMP hop-packet bolt core (#FFFFFF 2.6x)
      d.boltCore = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 6.4,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Muzzle dispatch pulse reticle at weapon_tip
      d.muzzle = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.6,
      });

      // Quantized 24fps stepped fractal PCB vector arc trailing the hop-packet
      d.pcbArc = ctx.lightning({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Crisp bus-trace ribbon trail
      d.trail = ctx.trail({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 4.2,
        hdrBoost: 1.9,
      });

      // Custom box bank:
      // 0-1: Beat 1 twin converging bus-clock ticks at weapon_tip
      // 2-6: 5-part 3D hop-packet chassis spine + chevron fins (#0A3024 / #2EE6A6 / #FFFFFF)
      // 7..(7+dashCount-1): Beat 2-5 dashed PCB trace centerline downrange
      d.bars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 7 + dashCount,
        life: dur + 0.05,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: PAL.q.hdr,
      });

      // Beat 5: 6 tiny green LED pips drifting away after bolt expires
      _posObj.x = ex;
      _posObj.y = wy0;
      _posObj.z = ez;
      ctx.burstInstanced('glint', {
        origin: _posObj,
        count: k.lite ? 4 : 6,
        delay: holdEnd + flightDur,
        life: 0.42,
        speedMin: 1.2,
        speedMax: 3.2,
        upMin: 0.4,
        upMax: 1.6,
        gravity: 1.8,
        scaleMin: 0.09,
        scaleMax: 0.17,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      if (t < holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired && dt > 0) {
        d.climaxFired = true;
        k.bloomPulse(0.44, 0.12);
        k.lightWorld(wx0, wy0 + 0.25, wz0, PAL.q.hexMid, 10, 0.22);
      }

      const inHold = t < holdEnd;
      const flightU = clamp01((t - holdEnd) / flightDur);
      const flightDone = t >= holdEnd + flightDur;
      const postFlightU = clamp01((t - (holdEnd + flightDur)) / 0.20);
      const rx = -dz;
      const rz = dx;

      // Beat 1: Muzzle reticle + twin parallel bus-clock ticks converging onto weapon_tip
      if (d.muzzle) {
        const mEnv = pulseEnvelope(t, 0.0, 0.02, holdEnd + 0.03, holdEnd + 0.14);
        d.muzzle.setVisible(mEnv > 0.01);
        if (mEnv > 0.01) {
          const sc = inHold
            ? lerp(0.68, 0.26, easeOutQuad(remap(t, 0, holdEnd)))
            : lerp(0.32, 0.92, easeOutExpo(remap(t, holdEnd, holdEnd + 0.12)));
          d.muzzle.mesh.position.set(wx0, wy0, wz0);
          d.muzzle.mesh.lookAt(ex, wy0, ez);
          d.muzzle.setScale(sc, sc, 1);
          d.muzzle.setOpacity(mEnv * (inHold ? (1.0 - 0.35 * beats.holdDip) : 1.0));
          d.muzzle.setTime(t * 3.2);
        }
      }

      if (d.bars && d.bars.count >= 7) {
        // 0-1: Converging twin bus-clock ticks during 0-45ms anticipation/hold
        if (inHold) {
          const u = remap(t, 0, holdEnd);
          const sep = lerp(0.42, 0.08, easeOutQuad(u));
          const tickLen = lerp(0.34, 0.18, u);
          const hdrTick = lerp(1.3, 2.2, 1.0 - beats.holdDip);
          d.bars.setInstance(0, wx0 + rx * sep, wy0, wz0 + rz * sep, 0, yaw, 0, 0.045, 0.045, tickLen, PAL.q.hexCore, hdrTick);
          d.bars.setInstance(1, wx0 - rx * sep, wy0, wz0 - rz * sep, 0, yaw, 0, 0.045, 0.045, tickLen, PAL.q.hexCore, hdrTick);
        } else {
          d.bars.setInstance(0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          d.bars.setInstance(1, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }

        // 2-6: High-speed 3D hop-packet bolt chevron (#0A3024 spine, #2EE6A6 fins, #FFFFFF core)
        if (!inHold && postFlightU < 0.98) {
          const px = lerp(wx0, ex, flightU);
          const pz = lerp(wz0, ez, flightU);
          const sc = 1.48 * (1.0 - 0.65 * postFlightU);
          placeTcpChevron(
            d.bars, 2,
            px, wy0, pz,
            dx, dz,
            sc,
            PAL.q.hexDark,
            PAL.q.hexMid,
            PAL.q.hexCore,
            lerp(2.1, PAL.q.hdr, beats.climax),
          );
        } else {
          hideInstances(d.bars, 2, 7);
        }

        // 7+: Dashed PCB trace centerline downrange (erodes sequentially from origin outward in Beat 5)
        const count = Math.min(d.dashCount, d.bars.count - 7);
        const segLen = (rangeW / Math.max(1, count)) * 0.56;
        for (let i = 0; i < count; i += 1) {
          const frac = (i + 0.5) / count;
          const reveal = smoothstep(frac * 0.06, frac * 0.06 + 0.03, t);
          const erode = 1.0 - smoothstep(sustainEnd + frac * 0.14, sustainEnd + 0.22 + frac * 0.14, t);
          const vis = reveal * erode;
          if (vis > 0.02) {
            const bx = wx0 + dx * (frac * rangeW);
            const bz = wz0 + dz * (frac * rangeW);
            const passed = !inHold && Math.abs(flightU - frac) < 0.12;
            const col = passed ? PAL.q.hexCore : PAL.q.hexMid;
            const hdrDash = passed ? 2.4 : 1.15;
            d.bars.setInstance(7 + i, bx, 0.06, bz, 0, yaw, 0, 0.055 * vis, 0.025, segLen * vis, col, hdrDash);
          } else {
            d.bars.setInstance(7 + i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          }
        }
      }

      // Core ICMP volumetric beam spine
      if (d.boltCore) {
        if (inHold || postFlightU >= 0.98) {
          d.boltCore.setVisible(false);
        } else {
          const tailU = Math.max(0, flightU - 1.35 / Math.max(0.5, rangeW));
          const sx = lerp(wx0, ex, tailU);
          const sz = lerp(wz0, ez, tailU);
          const segLen = Math.max(0.25, (flightU - tailU) * rangeW);
          d.boltCore.mesh.position.set(sx, wy0, sz);
          d.boltCore.mesh.lookAt(ex, wy0, ez);
          d.boltCore.setScale(widthW * 0.52, widthW * 0.52, segLen);
          d.boltCore.setOpacity((1.0 - postFlightU) * 0.95);
          d.boltCore.setDissolve(postFlightU);
          d.boltCore.setHdr(lerp(1.85, PAL.q.hdr, beats.climax));
          d.boltCore.setTime(t);
          d.boltCore.setVisible(true);
        }
      }

      // 24fps stepped fractal PCB vector arc trailing the hop-packet
      if (d.pcbArc) {
        const arcFade = 1.0 - smoothstep(sustainEnd * 0.85, dur, t);
        if (inHold || arcFade <= 0.01) {
          d.pcbArc.setVisible(false);
        } else {
          const tailU = flightDone ? clamp01((t - (holdEnd + flightDur)) / 0.35) : Math.max(0, flightU - 0.55);
          const headU = flightU;
          if (headU > tailU + 0.02) {
            _v0.set(lerp(wx0, ex, tailU), wy0, lerp(wz0, ez, tailU));
            _v1.set(lerp(wx0, ex, headU), wy0, lerp(wz0, ez, headU));
            _lOpts.seed = d.seed + Math.floor(t * 24) * 29;
            _lOpts.jitter = 0.16;
            _lOpts.widthStart = 0.08;
            _lOpts.widthEnd = 0.16;
            _lOpts.archY = 0.08;
            d.pcbArc.update(_v0, _v1, _lOpts);
            d.pcbArc.setOpacity(arcFade * 0.92);
            d.pcbArc.setDissolve(beats.aftermath);
            d.pcbArc.setHdr(lerp(1.5, PAL.q.hdr, beats.climax));
            d.pcbArc.setTime(t);
            d.pcbArc.setVisible(true);
          } else {
            d.pcbArc.setVisible(false);
          }
        }
      }

      // Bus-trace ribbon trail
      if (d.trail) {
        if (inHold || postFlightU >= 0.98) {
          d.trail.setVisible(false);
        } else {
          populateLedTrail(
            d.trail,
            wx0, wy0, wz0,
            ex, wy0, ez,
            flightU,
            0.34,
            6,
            0.16 * (1.0 - postFlightU),
            ctx.cameraPos,
          );
          d.trail.setOpacity(1.0 - postFlightU);
          d.trail.setDissolve(postFlightU * 0.85);
          d.trail.setTime(t);
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 3. W — Port Scan (circle, blind, Scanned) | Topology: Orthogonal Cage
// Palette: #0B2B22 (Dark) / #7FFFD4 (Mid) / #FFFFFF (Hot Core 2.6x)
// ---------------------------------------------------------------------------
function castWPortScanWindup(k, m) {
  if (!k || !k.spawnEffect || !fin(m.x, m.y)) return;
  const sid = m.sid;
  const R = (m.r || 220) * S; // 2.2m
  const delaySec = Math.max(0.08, (m.delay || 400) / 1000); // 0.40s
  const holdLen = Math.min(0.065, delaySec * 0.35); // Exact 65ms port-sweep ping hush
  const holdStart = Math.max(0.02, delaySec - holdLen);
  const wx = m.x * S;
  const wz = m.y * S;
  const cubeW = R * 1.44; // Inscribed square corners touch exact r=220px circle

  if (sid != null) {
    k.recoil(sid, 'w', 0.4);
    k.pulseRim(sid, PAL.w.hexMid, 1.15, 0.28);
  }

  k.spawnEffect({
    dur: delaySec + 0.04,
    seed: hashSeed(m.x, m.y, 301),
    buildupEnd: Math.min(0.12, holdStart * 0.6),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delaySec,
    climaxEnd: delaySec + 0.04,
    sustainEnd: delaySec + 0.04,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Beat 1: Miniature aquamarine wireframe scanner cube expanding above hand_l
      d.handCube = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.0,
        contactWidth: 0.35,
        hdrBoost: 1.55,
      });

      // Beat 1: Scanning projection beam from hand_l to target zone
      d.projBeam = !k.lite ? ctx.mesh('beam', 'beam', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 4.6,
        hdrBoost: 1.35,
        additive: true,
      }) : null;

      // Beat 2: Orthogonal mint-wireframe port-number matrix perimeter inscribed in r=220px
      d.perimeter = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 0.45,
      });

      // Beat 2-3a: 4 corner port-bracket markers (:80, :443, :2567, :8080) + 1 horizontal lock scan-slit (5 box instances)
      d.brackets = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 5,
        life: delaySec + 0.06,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 1.75,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / delaySec);
      const holdDim = 1.0 - 0.58 * beats.holdDip; // 65ms port-sweep ping hush dim

      let hx = wx;
      let hy = 1.05;
      let hz = wz;
      if (sid != null && typeof k.ent === 'function' && k.ent(sid)) {
        k.socketPos(sid, 'hand_l', _v0);
        hx = _v0.x;
        hy = _v0.y + 0.24;
        hz = _v0.z;
      }

      if (d.handCube) {
        const hEnv = pulseEnvelope(t, 0.0, 0.06, holdStart, delaySec);
        d.handCube.setVisible(hEnv > 0.01);
        if (hEnv > 0.01) {
          const sc = lerp(0.14, 0.42, easeOutBack(remap(t, 0, 0.14))) * (1.0 - 0.18 * beats.holdDip);
          d.handCube
            .setPos(hx, hy, hz)
            .setRot(t * 2.2, t * 3.1, 0)
            .setScale(sc)
            .setOpacity(hEnv * holdDim)
            .setHdr(lerp(1.2, 1.85, u) * holdDim)
            .setTime(t);
        }
      }

      if (d.projBeam) {
        const bEnv = pulseEnvelope(t, 0.02, 0.08, holdStart, delaySec);
        const distB = Math.hypot(wx - hx, 0.12 - hy, wz - hz);
        d.projBeam.setVisible(bEnv > 0.01 && distB > 0.2);
        if (bEnv > 0.01 && distB > 0.2) {
          d.projBeam.mesh.position.set(hx, hy, hz);
          d.projBeam.mesh.lookAt(wx, 0.12, wz);
          d.projBeam.setScale(0.16, 0.16, distB);
          d.projBeam.setOpacity(bEnv * 0.48 * holdDim);
          d.projBeam.setHdr(1.25 * holdDim);
          d.projBeam.setTime(t);
        }
      }

      if (d.perimeter) {
        const pEnv = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(delaySec - 0.02, delaySec + 0.04, t));
        d.perimeter.setVisible(pEnv > 0.01);
        if (pEnv > 0.01) {
          const sc = R * 2.02 * (1.0 - 0.04 * beats.holdDip);
          d.perimeter
            .setPos(wx, 0.055, wz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(sc, sc, 1)
            .setOpacity(pEnv * 0.88 * holdDim)
            .setTime(t * 1.4);
        }
      }

      if (d.brackets && d.brackets.count >= 5) {
        const halfC = cubeW * 0.5 * (1.0 - 0.05 * beats.holdDip);
        const rotAng = u * HALF_PI * 0.5;
        const cosA = Math.cos(rotAng);
        const sinA = Math.sin(rotAng);
        const hdrB = lerp(1.15, 1.85, u) * holdDim;

        for (let i = 0; i < 4; i += 1) {
          const lx = CORNER_SX[i] * halfC;
          const lz = CORNER_SZ[i] * halfC;
          const rx = lx * cosA - lz * sinA;
          const rz = lx * sinA + lz * cosA;
          const pillarH = lerp(0.18, 0.65, u) * (1.0 - 0.25 * beats.holdDip);
          d.brackets.setInstance(
            i,
            wx + rx, 0.05 + pillarH * 0.5, wz + rz,
            0, -rotAng, 0,
            0.09, pillarH, 0.09,
            PAL.w.hexMid,
            hdrB,
          );
        }

        // Index 4: Horizontal optical scan-slit locking flat across perimeter during 65ms hold
        const slitSweep = t < holdStart ? lerp(-halfC, 0, easeOutQuad(u)) : 0;
        const slitHdr = t >= holdStart ? (0.85 + 0.65 * (1.0 - beats.holdDip)) : 1.5;
        d.brackets.setInstance(
          4,
          wx, 0.14, wz + slitSweep,
          0, 0, 0,
          cubeW * 0.98, 0.035, 0.065,
          PAL.w.hexCore,
          slitHdr,
        );
      }
    },
  });
}

function landWPortScan(k, m, x, y) {
  if (!k || !k.spawnEffect || !fin(x, y)) return;
  const R = ((m && m.r) || 220) * S; // 2.2m
  const wx = x * S;
  const wz = y * S;
  const cubeW = R * 1.44;
  const cubeH = 2.15;

  // Beat 3b Climax at t=400ms: optical scan ripple + HDR bloom + PointLight
  _vPost.set(wx, 0.85, wz);
  clearImpactOpts();
  _impOpts.worldPos = _vPost;
  _impOpts.dur = 0.28;
  _impOpts.washA = PAL.w.mid;
  _impOpts.washB = PAL.w.core;
  _impOpts.shockwave = 0.24;
  _impOpts.shockDur = 0.26;
  _impOpts.colorWash = 0.14;
  k.impactPost(_impOpts);
  k.bloomPulse(0.46, 0.16);
  k.lightWorld(wx, 1.35, wz, PAL.w.hexMid, 13, 0.28);

  // If message carries an explicit target id, attach 1000ms blind visor + 3000ms Scanned beacon immediately
  if (m && m.id != null) {
    applyScannedStatus(k, m.id, wx, wz, 1000, 3000);
  } else if (m && Array.isArray(m.targets)) {
    for (let i = 0; i < m.targets.length; i += 1) {
      const tid = m.targets[i];
      if (tid != null) applyScannedStatus(k, tid, wx, wz, 1000, 3000);
    }
  }

  // Post-impact: 400-850ms cube sustain (0.45s) + 850-1350ms cooling aftermath (0.50s) = 0.95s
  const dur = 0.95;
  const slitCount = k.lite ? 6 : 10;

  k.spawnEffect({
    dur,
    seed: hashSeed(x, y, 309),
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.012,
    climaxEnd: 0.12,
    sustainEnd: 0.45,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.slitCount = slitCount;

      // Rising 3D orthogonal wireframe port-number matrix cube (#0B2B22 stanchions, #7FFFD4 edges, DEPTH_FADE_GLSL floor seam)
      d.matrixCube = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.1,
        contactWidth: 0.65,
        hdrBoost: 1.9,
      });

      // Depth-softened translucent base contact skirt along exact 220px perimeter
      d.contactSkirt = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.3,
        contactWidth: 0.68,
        hdrBoost: 1.65,
      });

      // Orthogonal port-grid floor sigil
      d.floorGrid = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 0.75,
      });

      // Sweeping optical laser scan-slits + port-number matrix tick rows (custom box bank)
      // 0: Horizontal blinding white-mint laser scan-slit plane sweeping across Z
      // 1: Vertical optical scan-slit sweeping across X
      // 2..(2+slitCount-1): Matrix port-grid ticks collapsing in Beat 5
      d.slits = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 2 + slitCount,
        life: dur + 0.05,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: PAL.w.hdr,
      });

      // Overhead rotating Scanned diamond beacon crest hovering above the scan cube
      d.beaconDiamond = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: 1,
        life: dur + 0.05,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: PAL.w.hdr,
      });

      // Blinding mint-white laser flash sparks
      _posObj.x = wx;
      _posObj.y = 0.65;
      _posObj.z = wz;
      ctx.burstInstanced('glint', {
        origin: _posObj,
        count: k.lite ? 6 : 12,
        delay: 0.01,
        life: 0.48,
        spreadRadius: R * 0.72,
        speedMin: 1.4,
        speedMax: 4.0,
        upMin: 0.8,
        upMax: 2.6,
        gravity: 2.4,
        scaleMin: 0.11,
        scaleMax: 0.22,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const riseU = easeOutExpo(remap(t, 0.0, 0.14));
      const collapseU = beats.aftermath; // 0 -> 1 over 0.45..0.95s
      const alpha = (1.0 - collapseU) * smoothstep(0.0, 0.02, t);
      const curH = cubeH * riseU * (1.0 - 0.88 * easeInQuad(collapseU));

      if (d.matrixCube) {
        d.matrixCube.setVisible(alpha > 0.01);
        if (alpha > 0.01) {
          d.matrixCube
            .setPos(wx, 0.0, wz)
            .setRot(0, t * 0.28, 0)
            .setScale(cubeW, Math.max(0.05, curH), cubeW)
            .setOpacity(alpha * 0.94)
            .setDissolve(collapseU)
            .setHdr(lerp(1.45, PAL.w.hdr, beats.climax))
            .setTime(t);
        }
      }

      if (d.contactSkirt) {
        const sAlpha = pulseEnvelope(t, 0.0, 0.04, 0.28, 0.72);
        d.contactSkirt.setVisible(sAlpha > 0.01);
        if (sAlpha > 0.01) {
          d.contactSkirt
            .setPos(wx, 0.02, wz)
            .setRot(0, -t * 0.65, 0)
            .setScale(R * 1.01, 0.72 * (1.0 - 0.6 * collapseU), R * 1.01)
            .setOpacity(sAlpha * 0.52)
            .setDissolve(collapseU)
            .setHdr(lerp(1.25, 2.25, beats.climax))
            .setTime(t);
        }
      }

      if (d.floorGrid) {
        d.floorGrid.setVisible(alpha > 0.01);
        if (alpha > 0.01) {
          d.floorGrid
            .setPos(wx, 0.055, wz)
            .setRot(-HALF_PI, 0, t * 0.28)
            .setScale(R * 2.02, R * 2.02, 1)
            .setOpacity(alpha * 0.82)
            .setTime(t * 1.8);
        }
      }

      if (d.beaconDiamond && d.beaconDiamond.count > 0) {
        if (alpha > 0.02) {
          const bY = Math.max(0.45, curH + 0.42 + Math.sin(t * 5.2) * 0.05);
          const bs = 0.24 * alpha * (1.0 + 0.32 * beats.climax);
          d.beaconDiamond.setInstance(
            0,
            wx, bY, wz,
            0, t * 4.2, 0,
            bs * 1.15, bs * 1.55, bs * 1.15,
            beats.climax > 0.25 ? PAL.w.hexCore : PAL.w.hexMid,
            lerp(1.75, PAL.w.hdr, beats.climax),
          );
        } else {
          d.beaconDiamond.setInstance(0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }

      if (d.slits && d.slits.count >= 2) {
        if (alpha > 0.01) {
          const halfW = cubeW * 0.48;
          const rot = t * 0.28;
          const cosR = Math.cos(rot);
          const sinR = Math.sin(rot);

          // 0: Horizontal blinding #FFFFFF (2.6x) optical laser scan-slit sweeping up/down & across
          const sweepH = Math.sin(t * 9.5) * halfW;
          const slitY = lerp(0.18, Math.max(0.22, curH * 0.85), 0.5 + 0.5 * Math.cos(t * 7.2));
          const sx0 = -sweepH * sinR;
          const sz0 = sweepH * cosR;
          d.slits.setInstance(
            0,
            wx + sx0, slitY, wz + sz0,
            0, -rot, 0,
            cubeW * 0.96, 0.048 + 0.05 * beats.climax, 0.14 + 0.14 * beats.climax,
            PAL.w.hexCore,
            lerp(1.9, PAL.w.hdr, beats.climax),
          );

          // 1: Vertical rotating optical scan-slit sweeping orthogonally across cube
          const sweepV = Math.cos(t * 8.2) * halfW;
          const sx1 = sweepV * cosR;
          const sz1 = sweepV * sinR;
          d.slits.setInstance(
            1,
            wx + sx1, Math.max(0.1, curH * 0.5), wz + sz1,
            0, -rot, 0,
            0.055 + 0.04 * beats.climax, Math.max(0.08, curH * 0.94), cubeW * 0.96,
            PAL.w.hexCore,
            lerp(1.75, PAL.w.hdr, beats.climax),
          );

          // 2+: Port-number matrix grid ticks hovering on cube faces and collapsing vertically in Beat 5
          const cnt = Math.min(d.slitCount, d.slits.count - 2);
          for (let i = 0; i < cnt; i += 1) {
            const frac = (i + 0.5) / cnt;
            const side = i & 3;
            const along = (frac * 2.0 - 1.0) * halfW * 0.82;
            const localX = (side === 0 ? -halfW : side === 1 ? halfW : along);
            const localZ = (side === 2 ? -halfW : side === 3 ? halfW : along);
            const rx = localX * cosR - localZ * sinR;
            const rz = localX * sinR + localZ * cosR;
            const ty = (0.28 + ((i * 0.37) % 0.65) * curH) * (1.0 - collapseU * 0.75);
            const tickW = (0.22 + 0.14 * ((i % 3) === 0 ? 1 : 0)) * (1.0 - collapseU);
            const blink = ((Math.floor(t * 16 + i) & 1) === 0) ? 1.0 : 0.45;
            d.slits.setInstance(
              2 + i,
              wx + rx, Math.max(0.06, ty), wz + rz,
              0, -rot + (side < 2 ? HALF_PI : 0), 0,
              tickW, 0.045 * (1.0 - collapseU), 0.045 * (1.0 - collapseU),
              i % 3 === 0 ? PAL.w.hexCore : PAL.w.hexMid,
              lerp(1.2, 2.2, beats.climax) * blink,
            );
          }
        } else {
          hideInstances(d.slits, 0, d.slits.count);
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 4. E — Port Forward (place, portal pair, alliesOnly) | Topology: Orthogonal Cage
// Palette: #08291E (Dark) / #2EE6A6 (Mid) / #D4FFF0 (Hot Core 2.5x)
// ---------------------------------------------------------------------------
function findPortalMate(rec) {
  for (const other of activePortals.values()) {
    if (other.oid === rec.oid || other.closing) continue;
    const samePair = rec.pair && other.pair && other.pair === rec.pair;
    const sameSid = rec.sid != null && other.sid === rec.sid;
    if (!samePair && !sameSid) continue;
    const distSim = Math.hypot(other.wx - rec.wx, other.wz - rec.wz) / S;
    if (distSim <= 960 && distSim >= 15) return other;
  }
  return null;
}

function updateConduitGeometry(conduit, ax, az, bx, bz, thickness) {
  if (!conduit) return;
  const dist = Math.hypot(bx - ax, bz - az);
  if (dist < 0.15) {
    conduit.setVisible(false);
    return;
  }
  conduit.mesh.position.set(ax, 0.08, az);
  conduit.mesh.lookAt(bx, 0.08, bz);
  conduit.setScale(thickness, thickness * 0.55, dist);
  conduit.setVisible(true);
}

function spawnFiberLinkUpPulse(k, ax, az, bx, bz) {
  if (!k || !k.spawnEffect) return;
  const dist = Math.hypot(bx - ax, bz - az);
  if (dist < 0.2) return;

  k.spawnEffect({
    dur: 0.42,
    seed: hashSeed(ax * 100, bz * 100, 419),
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.14,
    sustainEnd: 0.28,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      ctx.data.pulseBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 7.5,
        contactWidth: 0.45,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const b = ctx.data.pulseBeam;
      if (!b) return;
      const prog = easeOutExpo(remap(t, 0.0, 0.22));
      const alpha = 1.0 - beats.aftermath;
      b.setVisible(alpha > 0.01);
      if (alpha > 0.01) {
        b.mesh.position.set(ax, 0.10, az);
        b.mesh.lookAt(bx, 0.10, bz);
        b.setScale(0.32 * (1.0 - 0.4 * beats.aftermath), 0.18, dist);
        b.setProgress(prog);
        b.setOpacity(alpha);
        b.setDissolve(beats.aftermath);
        b.setHdr(lerp(1.6, PAL.e.hdr, beats.climax));
        b.setTime(t);
      }
    },
  });
}

function spawnFiberTransitZip(k, x0Sim, y0Sim, x1Sim, y1Sim) {
  if (!k || !k.spawnEffect || !fin(x0Sim, y0Sim, x1Sim, y1Sim)) return;
  const ax = x0Sim * S;
  const az = y0Sim * S;
  const bx = x1Sim * S;
  const bz = y1Sim * S;
  const dist = Math.hypot(bx - ax, bz - az);

  k.lightWorld(ax, 1.05, az, PAL.e.hexMid, 9, 0.20);
  k.lightWorld(bx, 1.05, bz, PAL.e.hexCore, 12, 0.24);
  k.bloomPulse(0.45, 0.14);

  k.spawnEffect({
    dur: 0.46,
    seed: hashSeed(x0Sim + x1Sim, y0Sim + y1Sim, 433),
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.26,
    hdrPeak: 2.7,
    onInit(ctx) {
      const d = ctx.data;
      d.seed = hashSeed(x0Sim, y1Sim, 439);

      // Instantaneous #FFFFFF / #2EE6A6 fiber-optic data-zip streak between gates
      d.zipBeam = dist > 0.15 ? ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: '#FFFFFF',
        scrollSpeed: 8.5,
        contactWidth: 0.45,
        hdrBoost: 2.7,
        additive: true,
      }) : null;

      d.zipArc = dist > 0.15 ? ctx.lightning({
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: '#FFFFFF',
        scrollSpeed: 7.0,
        hdrBoost: 2.7,
        additive: true,
      }) : null;

      // Clean exit decompression ring at destination gate
      d.exitRing = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 5.2,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      d.exitSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: '#FFFFFF',
        spinDir: 2.6,
      });

      _posObj.x = bx;
      _posObj.y = 0.95;
      _posObj.z = bz;
      ctx.burstInstanced('glint', {
        origin: _posObj,
        count: k.lite ? 5 : 10,
        delay: 0.02,
        life: 0.36,
        spreadRadius: 0.32,
        speedMin: 1.8,
        speedMax: 4.6,
        upMin: 0.6,
        upMax: 2.2,
        gravity: 2.4,
        scaleMin: 0.10,
        scaleMax: 0.21,
        colorA: '#FFFFFF',
        colorB: PAL.e.mid,
        hdr: 2.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const env = 1.0 - beats.aftermath;

      if (d.zipBeam) {
        const bEnv = pulseEnvelope(t, 0.0, 0.025, 0.10, 0.32);
        d.zipBeam.setVisible(bEnv > 0.01);
        if (bEnv > 0.01) {
          d.zipBeam.mesh.position.set(ax, 0.92, az);
          d.zipBeam.mesh.lookAt(bx, 0.92, bz);
          d.zipBeam.setScale(0.30 * bEnv, 0.30 * bEnv, dist);
          d.zipBeam.setOpacity(bEnv);
          d.zipBeam.setDissolve(beats.aftermath);
          d.zipBeam.setHdr(lerp(1.7, 2.7, beats.climax));
          d.zipBeam.setTime(t);
        }
      }

      if (d.zipArc) {
        const aEnv = pulseEnvelope(t, 0.0, 0.02, 0.10, 0.28);
        d.zipArc.setVisible(aEnv > 0.01);
        if (aEnv > 0.01) {
          _v0.set(ax, 0.92, az);
          _v1.set(bx, 0.92, bz);
          _lOpts.seed = d.seed + Math.floor(t * 24) * 19;
          _lOpts.jitter = 0.15;
          _lOpts.widthStart = 0.18;
          _lOpts.widthEnd = 0.18;
          _lOpts.archY = 0.22;
          d.zipArc.update(_v0, _v1, _lOpts);
          d.zipArc.setOpacity(aEnv);
          d.zipArc.setHdr(2.6);
          d.zipArc.setTime(t);
        }
      }

      if (d.exitRing) {
        const rEnv = pulseEnvelope(t, 0.01, 0.04, 0.14, 0.42);
        const rSc = lerp(0.35, 1.45, easeOutExpo(remap(t, 0.01, 0.32)));
        d.exitRing.setVisible(rEnv > 0.01);
        if (rEnv > 0.01) {
          d.exitRing
            .setPos(bx, 0.95, bz)
            .setRot(HALF_PI, 0, t * 4.2)
            .setScale(rSc, rSc, 0.42)
            .setOpacity(rEnv)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.5, PAL.e.hdr, beats.climax))
            .setTime(t);
        }
      }

      if (d.exitSigil) {
        d.exitSigil.setVisible(env > 0.01);
        if (env > 0.01) {
          const sc = lerp(0.55, 1.42, easeOutExpo(remap(t, 0, 0.24)));
          d.exitSigil
            .setPos(bx, 0.06, bz)
            .setRot(-HALF_PI, 0, t * 2.0)
            .setScale(sc, sc, 1)
            .setOpacity(env * 0.9)
            .setTime(t * 2.5);
        }
      }
    },
  });
}

function castEPortForward(k, m) {
  if (!k || !k.spawnEffect || !m) return false;

  // Clean unlatch + vertical dissolve on objEnd
  if (m.k === 'objEnd') {
    const rec = m.oid ? activePortals.get(m.oid) : null;
    if (rec) {
      rec.closing = true;
      rec.closeAge = 0;
    }
    return false;
  }

  // High-speed green fiber-optic zip on ally portal transit (`tp`) + 1500ms cooldown dim
  if (m.k === 'tp' && fin(m.x0, m.y0, m.x1, m.y1)) {
    spawnFiberTransitZip(k, m.x0, m.y0, m.x1, m.y1);
    const cdSec = (m.gapMs || 1500) / 1000;
    const ax = m.x0 * S;
    const az = m.y0 * S;
    const bx = m.x1 * S;
    const bz = m.y1 * S;
    for (const rec of activePortals.values()) {
      if (Math.hypot(rec.wx - ax, rec.wz - az) < 1.8 || Math.hypot(rec.wx - bx, rec.wz - bz) < 1.8) {
        rec.cooldownLeft = Math.max(rec.cooldownLeft, cdSec);
      }
    }
    return true;
  }

  // Portal placement (obj kind:'portal' or direct test cast)
  const p = k.at(m);
  if (!fin(p.x, p.y)) return false;

  const sid = m.sid;
  const oid = m.oid || ('rj45:' + (sid != null ? sid : 's') + ':' + Math.round(p.x) + ',' + Math.round(p.y));
  const wx = p.x * S;
  const wz = p.y * S;
  const rWorld = Math.max(0.55, (m.r || 70) * S); // Exact 70px = 0.70m
  const lifeSec = Math.max(1.2, (m.ms || 6000) / 1000); // 6000ms
  const dissolveDur = 0.42; // 420ms cooling aftermath
  const sustainEnd = Math.max(0.4, lifeSec - dissolveDur);

  const existing = activePortals.get(oid);
  if (existing && existing.handle && existing.handle.isAlive()) {
    existing.closing = false;
    existing.closeAge = 0;
    return m.k !== 'obj';
  }

  // Beat 1: Router flicks hand_l patch-cable connector toward ground
  if (sid != null) {
    k.recoil(sid, 'e', 0.35);
    k.pulseRim(sid, PAL.e.hexMid, 1.1, 0.22);
  }

  let archYaw = 0;
  if (sid != null && typeof k.ent === 'function' && k.ent(sid)) {
    k.socketPos(sid, 'feet', _v0);
    archYaw = Math.atan2(_v0.x - wx, _v0.z - wz);
  }

  const rec = {
    oid,
    pair: m.pair || null,
    sid,
    wx,
    wz,
    rWorld,
    archYaw,
    mateOid: null,
    cooldownLeft: 0,
    closing: false,
    closeAge: 0,
    handle: null,
  };

  const mate = findPortalMate(rec);
  if (mate) {
    rec.mateOid = mate.oid;
    mate.mateOid = rec.oid;
    rec.archYaw = Math.atan2(mate.wx - wx, mate.wz - wz);
    mate.archYaw = rec.archYaw + PI;
  }

  const pulseCount = k.lite ? 4 : 8;
  const holdEnd = 0.055; // Exact 55ms mechanical RJ45 latch click

  rec.handle = k.spawnEffect({
    dur: lifeSec,
    seed: hashSeed(p.x, p.y, 401),
    buildupEnd: 0.025,
    telegraphEnd: holdEnd,
    holdStart: 0.012,
    holdEnd,
    climaxEnd: holdEnd + 0.095,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.pulseCount = pulseCount;

      // Beat 1: Crisp square RJ45 plug outline snapping above hand_l
      d.handPlug = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 0.0,
      });

      // Beat 2: Authoritative r=70px beveled square-framed portal footprint
      d.footprint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 0.0,
      });

      // Beat 3-5: 1.9m tall beveled square RJ45 network-jack archway (#08291E rack-bezel, DEPTH_FADE_GLSL sill seam)
      d.archFrame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.2,
        contactWidth: 0.62,
        hdrBoost: 1.75,
      });

      // Beat 3-5: Translucent green link curtain with DEPTH_FADE_GLSL sill contact rim
      d.curtain = ctx.mesh('dome', 'energyDome', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 1.6,
      });

      // 8-pin top RJ45 gold-mint contacts (0..7) + 2 blinking green-only ally-access LEDs (8..9)
      d.pinsAndLeds = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 10,
        life: lifeSec + 0.1,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: PAL.e.hdr,
      });

      // Live glowing fiber-optic floor conduit linking Port A <-> Port B
      d.conduit = mate ? ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 3.4,
        contactWidth: 0.45,
        hdrBoost: 1.45,
        additive: true,
      }) : null;

      // Traveling green data-pulse glints along the live fiber-optic conduit
      d.conduitPips = mate ? ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: pulseCount,
        life: lifeSec + 0.1,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.0,
      }) : null;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (rec.cooldownLeft > 0 && dt > 0) rec.cooldownLeft = Math.max(0, rec.cooldownLeft - dt);
      if (rec.closing && dt > 0) rec.closeAge += dt;

      const erode = rec.closing ? clamp01(rec.closeAge / dissolveDur) : beats.aftermath;
      if (rec.closing && rec.closeAge >= dissolveDur + 0.02 && rec.handle) {
        rec.handle.stop();
        return;
      }

      if (t < holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired && dt > 0) {
        d.climaxFired = true;
        k.bloomPulse(0.42, 0.14);
        k.lightWorld(wx, 1.15, wz, PAL.e.hexMid, 11, 0.24);
        const liveMate = rec.mateOid ? activePortals.get(rec.mateOid) : null;
        if (liveMate && !liveMate.closing) {
          spawnFiberLinkUpPulse(k, liveMate.wx, liveMate.wz, wx, wz);
        }
      }

      const alpha = (1.0 - erode) * smoothstep(0.0, 0.03, t);
      const cdDim = rec.cooldownLeft > 0 ? 0.52 : 1.0;

      // Beat 1: RJ45 plug outline snapping at hand_l
      if (d.handPlug) {
        const hEnv = pulseEnvelope(t, 0.0, 0.02, holdEnd, holdEnd + 0.09);
        d.handPlug.setVisible(hEnv > 0.01);
        if (hEnv > 0.01) {
          let hx = wx;
          let hy = 0.95;
          let hz = wz;
          if (sid != null && typeof k.ent === 'function' && k.ent(sid)) {
            k.socketPos(sid, 'hand_l', _v0);
            hx = _v0.x;
            hy = _v0.y;
            hz = _v0.z;
          }
          d.handPlug
            .setPos(hx, hy, hz)
            .setRot(-HALF_PI, 0, -rec.archYaw)
            .setScale(0.55 * (0.75 + 0.3 * hEnv))
            .setOpacity(hEnv)
            .setTime(t);
        }
      }

      // Beat 2-5: Authoritative r=70px beveled square portal footprint
      if (d.footprint) {
        d.footprint.setVisible(alpha > 0.01);
        if (alpha > 0.01) {
          const footAlpha = (0.40 + 0.60 * beats.telegraph) * alpha * cdDim;
          d.footprint
            .setPos(wx, 0.05, wz)
            .setRot(-HALF_PI, 0, -rec.archYaw)
            .setScale(rWorld * 2.02, rWorld * 2.02, 1)
            .setOpacity(Math.min(1, footAlpha))
            .setTime(t);
        }
      }

      // Beat 3-5: 1.9m tall beveled square RJ45 network-jack archway (compresses during 55ms latch, snaps upright)
      const archW = rWorld * 2.02;
      const latchPop = t < holdEnd
        ? lerp(0.18, 0.52, remap(t, 0, holdEnd)) * (1.0 - 0.30 * beats.holdDip)
        : easeOutBack(remap(t, holdEnd, holdEnd + 0.11));
      const archH = 1.90 * clamp01(latchPop) * (1.0 - 0.35 * erode);

      if (d.archFrame) {
        d.archFrame.setVisible(alpha > 0.01);
        if (alpha > 0.01) {
          d.archFrame
            .setPos(wx, 0.0, wz)
            .setRot(0, rec.archYaw, 0)
            .setScale(archW, Math.max(0.05, archH), 0.34)
            .setOpacity(alpha * 0.96)
            .setDissolve(erode)
            .setHdr(lerp(1.25, PAL.e.hdr, beats.climax) * cdDim)
            .setTime(t);
        }
      }

      // Translucent green link curtain inside the RJ45 archway (DEPTH_FADE_GLSL floor seam)
      if (d.curtain) {
        const cAlpha = smoothstep(holdEnd, holdEnd + 0.06, t) * (1.0 - erode) * cdDim;
        d.curtain.setVisible(cAlpha > 0.01);
        if (cAlpha > 0.01) {
          const pulse = 0.88 + 0.12 * Math.sin(t * 7.5);
          d.curtain
            .setPos(wx, 0.02, wz)
            .setRot(0, rec.archYaw, 0)
            .setScale(archW * 0.44, Math.max(0.05, archH * 0.90), 0.14)
            .setOpacity(cAlpha * 0.62 * pulse)
            .setDissolve(erode)
            .setHdr(lerp(1.3, 2.2, beats.climax) * cdDim)
            .setTime(t);
        }
      }

      // 8-pin top RJ45 gold-mint contacts (0..7) + 2 blinking green-only ally-link LEDs (8..9)
      if (d.pinsAndLeds && d.pinsAndLeds.count >= 10) {
        if (alpha > 0.02 && archH > 0.45) {
          const cosY = Math.cos(rec.archYaw);
          const sinY = Math.sin(rec.archYaw);
          const pinSpan = archW * 0.72;
          const pinY = archH - 0.13;
          const pinHdr = lerp(1.45, PAL.e.hdr, beats.climax) * cdDim;

          for (let i = 0; i < 8; i += 1) {
            const frac = (i / 7) - 0.5;
            const lx = frac * pinSpan;
            const px = wx + lx * cosY;
            const pz = wz - lx * sinY;
            d.pinsAndLeds.setInstance(
              i,
              px, pinY, pz,
              0, rec.archYaw, 0,
              0.042, 0.15 * alpha, 0.09,
              beats.climax > 0.2 ? PAL.e.hexCore : PAL.e.hexMid,
              pinHdr,
            );
          }

          // Strictly green-only ally-access LEDs (left = solid link-up green, right = blinking activity green)
          const ledOffset = archW * 0.42;
          const ledY = archH + 0.05;
          const linkOn = (erode < 0.25) ? (rec.cooldownLeft > 0 ? (Math.sin(t * 6.0) > 0 ? 1.0 : 0.35) : 1.0) : 0.0;
          const actBlink = (erode < 0.25) ? ((Math.floor(t * 9.0) & 1) === 0 ? 1.0 : 0.3) : 0.0;

          d.pinsAndLeds.setInstance(
            8,
            wx - ledOffset * cosY, ledY, wz + ledOffset * sinY,
            0, rec.archYaw, 0,
            0.10, 0.08, 0.12,
            PAL.e.hexMid,
            (1.25 + 0.9 * beats.climax) * linkOn,
          );
          d.pinsAndLeds.setInstance(
            9,
            wx + ledOffset * cosY, ledY, wz - ledOffset * sinY,
            0, rec.archYaw, 0,
            0.10, 0.08, 0.12,
            PAL.e.hexCore,
            1.85 * actBlink * cdDim,
          );
        } else {
          hideInstances(d.pinsAndLeds, 0, 10);
        }
      }

      // Live fiber-optic floor conduit linking Port A <-> Port B
      const liveMate = rec.mateOid ? activePortals.get(rec.mateOid) : null;
      const conduitActive = !!(liveMate && !liveMate.closing && alpha > 0.02);

      if (d.conduit) {
        if (conduitActive) {
          updateConduitGeometry(d.conduit, wx, wz, liveMate.wx, liveMate.wz, 0.14 * cdDim);
          d.conduit.setOpacity(alpha * 0.56 * cdDim);
          d.conduit.setDissolve(erode);
          d.conduit.setHdr(1.45 * cdDim);
          d.conduit.setTime(t);
        } else {
          d.conduit.setVisible(false);
        }
      }

      if (d.conduitPips) {
        if (conduitActive) {
          const cnt = Math.min(d.pulseCount, d.conduitPips.count);
          for (let i = 0; i < cnt; i += 1) {
            const forward = (i & 1) === 0;
            const phase = ((t * (forward ? 0.95 : 0.82) + i / cnt) % 1.0);
            const u = forward ? phase : (1.0 - phase);
            const px = lerp(wx, liveMate.wx, u);
            const pz = lerp(wz, liveMate.wz, u);
            const scl = 0.13 * Math.sin(u * PI) * alpha * cdDim;
            d.conduitPips.setInstance(i, px, 0.12, pz, 0, 0, 0, scl, scl, scl, PAL.e.hexCore, 2.0 * cdDim);
          }
        } else {
          hideInstances(d.conduitPips, 0, d.conduitPips.count);
        }
      }
    },
    onDispose() {
      const cur = activePortals.get(oid);
      if (cur === rec) activePortals.delete(oid);
      if (rec.mateOid) {
        const mRec = activePortals.get(rec.mateOid);
        if (mRec && mRec.mateOid === oid) mRec.mateOid = null;
      }
    },
  });

  activePortals.set(oid, rec);
  return m.k !== 'obj';
}

// ---------------------------------------------------------------------------
// 5. R — Broadcast Storm (self, 5000ms, 4-hop bounce) | Topology: Flocking Swarm
// Palette: #062B1E (Dark) / #2EE6A6 (Mid) / #FFFFFF (Hot Core 3.0x)
// ---------------------------------------------------------------------------
function updateStormSwarmBank(bank, offsetIdx, count, seed, cx, cy, cz, t, activeDur, afterU, holdDip, climax, peelTimer, peelDirX, peelDirZ) {
  if (!bank || bank.count <= 0) return;
  const n = Math.min(count, bank.count);
  const inAftermath = t >= activeDur;
  const fallT = inAftermath ? (t - activeDur) : 0;
  const fadeOut = 1.0 - smoothstep(0.68, 1.0, afterU);
  const launchEnv = smoothstep(0.06, 0.14, t);

  for (let i = 0; i < n; i += 1) {
    const gIdx = offsetIdx + i;
    const phase = hash01(seed, gIdx, 11) * TAU;
    const tilt = (hash01(seed, gIdx, 17) - 0.5) * 1.15;
    const baseR = lerp(0.62, 1.38, hash01(seed, gIdx, 23));
    const speed = lerp(2.8, 5.2, hash01(seed, gIdx, 29)) * ((gIdx & 1) === 0 ? 1 : -1);
    const yOff = (hash01(seed, gIdx, 31) - 0.35) * 0.78;
    const sizeBase = lerp(0.11, 0.19, hash01(seed, gIdx, 37));
    const isHotCore = (gIdx % 5) === 0;
    const isDarkEdge = (gIdx % 7) === 0;

    // Figure-eight orbital spline around Router's chest/head antennae
    const orbT = inAftermath ? activeDur : t;
    const ang = phase + orbT * speed;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const fig8 = Math.sin(ang * 2.0) * 0.32;

    // Compress tightly during 85ms hold, burst outward on climax
    const rMul = t < 0.085
      ? lerp(0.45, 0.28, holdDip)
      : (1.0 + 0.35 * climax);
    const r = baseR * rMul;

    let px = cx + cosA * r;
    let py = cy + yOff + fig8 * Math.cos(tilt) + sinA * r * Math.sin(tilt) * 0.35;
    let pz = cz + sinA * r;

    // Analytic tangent velocity for crisp chevron nose alignment
    let vx = -sinA * r * speed;
    let vy = Math.cos(ang * 2.0) * 0.64 * speed * Math.cos(tilt) + cosA * r * speed * Math.sin(tilt) * 0.35;
    let vz = cosA * r * speed;

    // Peel 4 leading packets outward toward AA shot trajectory when Router fires during R
    let peeled = false;
    if (!inAftermath && peelTimer > 0 && gIdx < 4) {
      const pu = clamp01(1.0 - peelTimer / 0.22);
      const outArc = Math.sin(pu * PI) * 1.45;
      const lat = (gIdx - 1.5) * 0.18;
      px += peelDirX * outArc - peelDirZ * lat;
      pz += peelDirZ * outArc + peelDirX * lat;
      py += 0.12 * Math.sin(pu * PI);
      vx = peelDirX * 8.0;
      vy = 0.3;
      vz = peelDirZ * 8.0;
      peeled = true;
    }

    // Beat 5 (5000-5650ms): tangential break-away into raining green LED sparks with crisp floor bounce
    if (inAftermath) {
      const vLen = Math.hypot(vx, vz) || 1;
      const tx = (vx / vLen) * lerp(1.6, 3.4, hash01(seed, gIdx, 43));
      const tz = (vz / vLen) * lerp(1.6, 3.4, hash01(seed, gIdx, 47));
      px += tx * fallT;
      pz += tz * fallT;
      const rawY = py + 0.65 * fallT - 4.9 * fallT * fallT;
      if (rawY < 0.04) {
        // Light elastic bounce off ground floor
        const bouncePen = 0.04 - rawY;
        py = 0.04 + Math.min(0.24, bouncePen * 0.38);
      } else {
        py = rawY;
      }
      vx = tx;
      vy = 0.65 - 9.8 * fallT;
      vz = tz;
    }

    const scl = sizeBase * (t < 0.085 ? (0.45 + 0.45 * (1.0 - holdDip)) : launchEnv) * fadeOut * (peeled ? 1.25 : 1.0);
    if (scl <= 0.002) {
      bank.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      continue;
    }

    const vMag = Math.hypot(vx, vy, vz) || 1;
    eulerAlignYToDir(vx / vMag, vy / vMag, vz / vMag, _eTmp);

    let colHex = PAL.r.hexMid;
    let hdr = 1.45;
    if (peeled || isHotCore || climax > 0.35) {
      colHex = PAL.r.hexCore;
      hdr = lerp(2.1, PAL.r.hdr, Math.max(climax, peeled ? 0.85 : 0));
    } else if (isDarkEdge) {
      colHex = PAL.r.hexDark;
      hdr = 0.9;
    }
    if (inAftermath) hdr *= fadeOut;

    bank.setInstance(
      i,
      px, Math.max(0.04, py), pz,
      _eTmp.x, _eTmp.y, _eTmp.z,
      scl * 0.85, scl * 1.95, scl * 0.55,
      colHex,
      hdr,
    );
  }
}

function castRBroadcastStorm(k, m) {
  if (!k || !k.spawnEffect) return false;
  const sid = m && m.sid;
  const me = k.me(m || _emptyObj);
  const initWx = me.x * S;
  const initWz = me.y * S;

  if (sid != null) {
    const prev = activeStorms.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeStorms.delete(sid);

    // Beat 1: Router plants feet wide & spreads antennae
    k.recoil(sid, 'r', 0.75);
    k.pulseRim(sid, PAL.r.hexMid, 1.6, 0.50);
  }

  const activeDur = Math.max(1.0, ((m && m.duration) || 5000) / 1000); // 5.0s
  const holdEnd = 0.085; // Exact 85ms flood-switch hum hold
  const climaxEnd = holdEnd + 0.14;
  const dur = activeDur + 0.65; // 5.00..5.65s cooling LED spark rain

  // Desktop: 2 x 40 = 80 packets (single 'shard' InstancedMesh draw call); Mobile/lite: 2 x 24 = 48 packets
  const halfSwarm = k.lite ? 24 : 40;
  const seed = hashSeed(me.x, me.y, 503);

  const rec = {
    handle: null,
    expiresAtMs: nowMs() + activeDur * 1000,
    peelTimer: 0,
    peelDirX: 1,
    peelDirZ: 0,
  };

  rec.handle = k.spawnEffect({
    dur,
    seed,
    buildupEnd: 0.035,
    telegraphEnd: holdEnd,
    holdStart: 0.015,
    holdEnd,
    climaxEnd,
    sustainEnd: activeDur,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;
      d.seed = seed;
      d.halfSwarm = halfSwarm;
      d.wx = initWx;
      d.wz = initWz;

      // Beat 1: Compressing emerald switch-rack ring around head antennae
      d.chargeRing = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 5.4,
        hdrBoost: 1.9,
        additive: true,
      });

      // Beat 2 & 4: Crisp 1.6m broadcast-domain floor grid perimeter around feet
      d.floorGrid = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 1.1,
      });

      // Beat 3: 2-frame #FFFFFF (3.0x) emerald-white broadcast surge skirt (DEPTH_FADE_GLSL floor seam)
      d.surgeDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 1.85,
        contactWidth: 0.72,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Beat 3-4: Swirling broadcast-domain floor vortex wave
      d.floorWave = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.core,
        hot: PAL.r.core,
        swirlTwist: 1.6,
        spinSpeed: 2.4,
        radialSpeed: 0.85,
        hdrBoost: 2.0,
      });

      // Beat 4: Hyper-dense 80-packet (48 mobile) orbiting broadcast swarm in 1 shared 'shard' InstancedMesh bank
      d.swarmA = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: halfSwarm,
        life: dur + 0.1,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 2.0,
      });
      d.swarmB = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: halfSwarm,
        life: dur + 0.1,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 2.0,
      });

      // Beat 4: Flood-switch crown arcs crackling around Router's head antennae
      d.crownArcA = ctx.lightning({
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 6.5,
        hdrBoost: 2.5,
        additive: true,
      });
      d.crownArcB = !k.lite ? ctx.lightning({
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 6.5,
        hdrBoost: 2.5,
        additive: true,
      }) : null;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (rec.peelTimer > 0 && dt > 0) rec.peelTimer = Math.max(0, rec.peelTimer - dt);

      // Resolve live chest, head, and feet sockets every frame so swarm tracks Router cleanly while moving
      let cx = d.wx;
      let cy = 1.05;
      let cz = d.wz;
      let hx = d.wx;
      let hy = 1.52;
      let hz = d.wz;
      let fx = d.wx;
      let fz = d.wz;

      if (sid != null && typeof k.ent === 'function' && k.ent(sid)) {
        k.socketPos(sid, 'chest', _v0);
        cx = _v0.x;
        cy = _v0.y + 0.12;
        cz = _v0.z;
        k.socketPos(sid, 'head', _v1);
        hx = _v1.x;
        hy = _v1.y + 0.14;
        hz = _v1.z;
        k.socketPos(sid, 'feet', _v2);
        fx = _v2.x;
        fz = _v2.z;
        d.wx = fx;
        d.wz = fz;
      }

      // Beat 3b Climax detonation at exact t = 85ms
      if (t < holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired && dt > 0) {
        d.climaxFired = true;
        _vPost.set(hx, hy, hz);
        clearImpactOpts();
        _impOpts.worldPos = _vPost;
        _impOpts.dur = 0.36;
        _impOpts.washA = PAL.r.dark;
        _impOpts.washB = PAL.r.mid;
        _impOpts.shockwave = 0.34;
        _impOpts.shockDur = 0.34;
        _impOpts.colorWash = 0.18;
        _impOpts.chroma = 0.16; // Automatically disabled when reducedMotion is true
        _impOpts.impactFrame = 0.55;
        _impOpts.impactDur = 0.04;
        k.impactPost(_impOpts);
        k.bloomPulse(0.54, 0.24);
        k.lightWorld(cx, 1.35, cz, PAL.r.hexMid, 16, 0.38);
        k.shake(0.14);
      }

      const afterU = beats.aftermath; // 0 during 0..5.0s, 0->1 during 5.0..5.65s
      const holdDim = 1.0 - 0.62 * beats.holdDip;

      // Beat 1: Compressing emerald switch-rack ring around head antennae
      if (d.chargeRing) {
        const cEnv = pulseEnvelope(t, 0.0, 0.025, holdEnd, holdEnd + 0.12);
        d.chargeRing.setVisible(cEnv > 0.01);
        if (cEnv > 0.01) {
          const rSc = t < holdEnd
            ? lerp(1.55, 0.34, easeOutQuad(remap(t, 0, holdEnd)))
            : lerp(0.45, 2.35, easeOutExpo(remap(t, holdEnd, holdEnd + 0.12)));
          d.chargeRing
            .setPos(hx, hy, hz)
            .setRot(HALF_PI, 0, t * 5.2)
            .setScale(rSc, rSc, 0.38)
            .setOpacity(cEnv * (t < holdEnd ? holdDim : 1.0))
            .setHdr(t < holdEnd ? 1.5 * holdDim : PAL.r.hdr)
            .setTime(t);
        }
      }

      // Beat 2 & 4: Crisp 1.6m broadcast-domain floor grid perimeter around feet
      if (d.floorGrid) {
        const gAlpha = smoothstep(0.0, 0.03, t) * (1.0 - afterU);
        d.floorGrid.setVisible(gAlpha > 0.01);
        if (gAlpha > 0.01) {
          const gSc = 3.20 * (t < holdEnd ? (1.0 - 0.06 * beats.holdDip) : (1.0 + 0.08 * beats.climax));
          const op = (t < holdEnd ? 0.85 * holdDim : (0.36 + 0.54 * beats.climax)) * gAlpha;
          d.floorGrid
            .setPos(fx, 0.05, fz)
            .setRot(-HALF_PI, 0, t * 0.85)
            .setScale(gSc, gSc, 1)
            .setOpacity(Math.min(1, op))
            .setTime(t * 1.6);
        }
      }

      // Beat 3: 2-frame #FFFFFF (3.0x) emerald-white broadcast surge expanding outward from antennae
      if (d.surgeDome) {
        const sEnv = pulseEnvelope(t, holdEnd, holdEnd + 0.025, holdEnd + 0.06, holdEnd + 0.28);
        d.surgeDome.setVisible(sEnv > 0.01);
        if (sEnv > 0.01) {
          const uS = easeOutExpo(remap(t, holdEnd, holdEnd + 0.26));
          const rad = lerp(0.45, 2.85, uS);
          d.surgeDome
            .setPos(fx, 0.02, fz)
            .setRot(0, t * 2.4, 0)
            .setScale(rad, lerp(1.55, 0.85, uS), rad)
            .setOpacity(sEnv * 0.85)
            .setDissolve(smoothstep(holdEnd + 0.10, holdEnd + 0.28, t))
            .setHdr(lerp(1.8, PAL.r.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Beat 3-4: Broadcast-domain swirling floor pulse
      if (d.floorWave) {
        const wEnv = pulseEnvelope(t, holdEnd, holdEnd + 0.04, activeDur - 0.25, dur);
        d.floorWave.setVisible(wEnv > 0.01);
        if (wEnv > 0.01) {
          const pulse = 1.0 + 0.05 * Math.sin(t * 8.0);
          d.floorWave
            .setPos(fx, 0.045, fz)
            .setScale(1.62 * pulse, 1.0, 1.62 * pulse)
            .setOpacity(wEnv * (0.28 + 0.55 * beats.climax))
            .setDissolve(afterU)
            .setHdr(lerp(1.25, 2.4, beats.climax))
            .setTime(t);
        }
      }

      // Beat 4 & 5: 80-packet (48 mobile) orbiting broadcast swarm + tangential LED spark rain
      updateStormSwarmBank(
        d.swarmA, 0, d.halfSwarm, d.seed,
        cx, cy, cz, t, activeDur, afterU, beats.holdDip, beats.climax,
        rec.peelTimer, rec.peelDirX, rec.peelDirZ,
      );
      updateStormSwarmBank(
        d.swarmB, d.halfSwarm, d.halfSwarm, d.seed,
        cx, cy, cz, t, activeDur, afterU, beats.holdDip, beats.climax,
        rec.peelTimer, rec.peelDirX, rec.peelDirZ,
      );

      // Beat 4: Crackling flood-switch crown arcs around head antennae
      const arcEnv = smoothstep(holdEnd, holdEnd + 0.05, t) * (1.0 - smoothstep(activeDur - 0.15, activeDur + 0.10, t));
      const qFrame = Math.floor(t * 24);
      if (d.crownArcA) {
        d.crownArcA.setVisible(arcEnv > 0.01);
        if (arcEnv > 0.01) {
          const a0 = t * 4.2;
          _v0.set(hx + Math.cos(a0) * 0.42, hy + 0.06, hz + Math.sin(a0) * 0.42);
          _v1.set(hx - Math.cos(a0) * 0.42, hy + 0.18, hz - Math.sin(a0) * 0.42);
          _lOpts.seed = d.seed + qFrame * 23;
          _lOpts.jitter = 0.14;
          _lOpts.widthStart = 0.09;
          _lOpts.widthEnd = 0.05;
          _lOpts.archY = 0.16;
          d.crownArcA.update(_v0, _v1, _lOpts);
          d.crownArcA.setOpacity(arcEnv * 0.85);
          d.crownArcA.setHdr(lerp(1.75, PAL.r.hdr, beats.climax));
          d.crownArcA.setTime(t);
        }
      }
      if (d.crownArcB) {
        d.crownArcB.setVisible(arcEnv > 0.01);
        if (arcEnv > 0.01) {
          const a1 = -t * 3.6 + HALF_PI;
          _v0.set(hx + Math.cos(a1) * 0.56, hy - 0.12, hz + Math.sin(a1) * 0.56);
          _v1.set(hx - Math.cos(a1) * 0.56, hy + 0.24, hz - Math.sin(a1) * 0.56);
          _lOpts.seed = d.seed + 777 + qFrame * 31;
          _lOpts.jitter = 0.16;
          _lOpts.widthStart = 0.08;
          _lOpts.widthEnd = 0.05;
          _lOpts.archY = 0.12;
          d.crownArcB.update(_v0, _v1, _lOpts);
          d.crownArcB.setOpacity(arcEnv * 0.72);
          d.crownArcB.setHdr(lerp(1.65, 2.6, beats.climax));
          d.crownArcB.setTime(t);
        }
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeStorms.get(sid);
        if (cur === rec) activeStorms.delete(sid);
      }
    },
  });

  if (sid != null) activeStorms.set(sid, rec);
  return true;
}

// ---------------------------------------------------------------------------
// Export Contract (`atk`, `q`, `w`, `e`, `r`)
// ---------------------------------------------------------------------------
const q = {
  upgraded: true,
  topology: 'Stepped Fractal Arcs',
  cast(k, m) {
    if (!m) return false;
    if (m.k === 'hop') {
      const scanned = m.tid != null ? isEntityScanned(k, m.tid) : false;
      if (scanned) pulseScannedBeacon(m.tid);
      return spawnBounceHop(k, m.sid, m.x0, m.y0, m.x1, m.y1, m.n || 1, scanned, true);
    }
    if (m.k === 'hit') {
      if (m.id != null && typeof k.ent === 'function' && k.ent(m.id)) {
        k.socketPos(m.id, 'chest', _v0);
        spawnQImpactDiamond(k, m.sid, m.id, _v0.x, _v0.y, _v0.z);
      } else if (fin(m.x, m.y)) {
        spawnQImpactDiamond(k, m.sid, m.id, m.x * S, 0.85, m.y * S);
      }
      return false;
    }
    if (m.k === 'proj' || !m.k) {
      return fireQPingBurst(k, m);
    }
    return false;
  },
  land(k, m, x, y) {
    if (!fin(x, y)) return;
    spawnQImpactDiamond(k, m ? m.sid : null, m ? m.id : null, x * S, 0.85, y * S);
  },
};

const w = {
  upgraded: true,
  topology: 'Orthogonal Cage',
  cast(k, m) {
    if (!m) return false;
    if (m.k === 'hit') {
      if (m.id != null && typeof k.ent === 'function' && k.ent(m.id)) {
        k.socketPos(m.id, 'chest', _v0);
        applyScannedStatus(k, m.id, _v0.x, _v0.z, 1000, 3000);
      } else if (m.id != null && fin(m.x, m.y)) {
        applyScannedStatus(k, m.id, m.x * S, m.y * S, 1000, 3000);
      }
      return false;
    }
    if (m.k === 'circle') {
      const delayMs = m.delay !== undefined ? m.delay : 400;
      if (delayMs > 40) castWPortScanWindup(k, m);
      // Preserve authoritative telegraph.js (r=220px, 400ms) + w.land()
      return false;
    }
    if (!m.k && fin(m.x, m.y)) {
      castWPortScanWindup(k, m);
      return false;
    }
    return false;
  },
  land(k, m, x, y) {
    if (!fin(x, y)) return;
    landWPortScan(k, m, x, y);
  },
};

const e = {
  upgraded: true,
  topology: 'Orthogonal Cage',
  cast(k, m) {
    return castEPortForward(k, m);
  },
  land(k, m, x, y) {
    if (!fin(x, y)) return;
    _eLandScratch.sid = m ? m.sid : null;
    _eLandScratch.oid = m ? m.oid : null;
    _eLandScratch.pair = m ? m.pair : null;
    _eLandScratch.x = x;
    _eLandScratch.y = y;
    _eLandScratch.r = (m && fin(m.r)) ? m.r : 70;
    _eLandScratch.ms = (m && fin(m.ms)) ? m.ms : 6000;
    castEPortForward(k, _eLandScratch);
  },
};

const r = {
  upgraded: true,
  topology: 'Flocking Swarm',
  cast(k, m) {
    if (!m) return false;
    if (m.k === 'hop') {
      const scanned = m.tid != null ? isEntityScanned(k, m.tid) : false;
      if (scanned) pulseScannedBeacon(m.tid);
      return spawnBounceHop(k, m.sid, m.x0, m.y0, m.x1, m.y1, m.n || 1, scanned, false);
    }
    if (m.k === 'buff' || !m.k) {
      return castRBroadcastStorm(k, m);
    }
    return false;
  },
  land(k, m) {
    castRBroadcastStorm(k, m || _emptyObj);
  },
};

export default { atk, q, w, e, r };

/**
 * Champion AAA 3D VFX Module: Aide (`aide`) — the Executive Assistant.
 *
 * Locked Topologies & 3-Value HDR Palettes (selective bloom > 1.05 on hot cores only):
 *  - AA (Basic Attack)        : Flocking Swarm              | #241B36 / #B39DDB / #F5EEFF (2.0x)
 *  - Q  (Out of Office Reply) : Architectural Drop          | #2B1C3D / #D1C4E9 / #FFFFFF (2.5x)
 *  - W  (Coffee Run)          : Flocking Swarm              | #261F33 / #A1887F / #FFF5E6 (2.5x)
 *  - E  (Plus One)            : Curved Refractive Dome/Wall | #221838 / #B39DDB / #FFFFFF (2.6x)
 *  - R  (Clear Your Schedule) : Cresting Wave               | #2A1842 / #E1BEE7 / #FFFFFF (3.1x)
 *
 * Programmer-office motifs: gliding origami lavender calendar-reminder paper planes,
 * beveled airmail "OOO" auto-reply envelopes unfolding into translucent visor curtains
 * and drifting postage stamps, an orbiting 18-cup Coffee Run espresso tray pouring
 * cream-lilac aroma wakes, a translucent VIP-lanyard Plus One escort bubble with 500ms
 * planner-heal waves, and a sweeping Clear Your Schedule amethyst calendar-wipe wave
 * with crystalline 3s standby hourglasses, 1.5s host spell-shield visor, and reboot spire.
 *
 * Zero per-frame heap allocations, zero non-deterministic RNG, deterministic scrubbable
 * 5-beat timelines via VfxPool, host-cast forwarding during E attach, and WebGL2
 * DepthTexture floor contact seams.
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
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const PI = Math.PI;
const TAU = PI * 2;
const HALF_PI = PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark <= 0.90 / Mid <= 1.05 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#241B36',
    mid: '#B39DDB',
    core: '#F5EEFF',
    hexDark: 0x241b36,
    hexMid: 0xb39ddb,
    hexCore: 0xf5eeff,
    hdr: 2.0,
  },
  q: {
    dark: '#2B1C3D',
    mid: '#D1C4E9',
    core: '#FFFFFF',
    hexDark: 0x2b1c3d,
    hexMid: 0xd1c4e9,
    hexCore: 0xffffff,
    hdr: 2.5,
  },
  w: {
    dark: '#261F33',
    mid: '#A1887F',
    lilac: '#D1C4E9',
    core: '#FFF5E6',
    hexDark: 0x261f33,
    hexMid: 0xa1887f,
    hexLilac: 0xd1c4e9,
    hexCore: 0xfff5e6,
    hdr: 2.5,
  },
  e: {
    dark: '#221838',
    mid: '#B39DDB',
    core: '#FFFFFF',
    hexDark: 0x221838,
    hexMid: 0xb39ddb,
    hexCore: 0xffffff,
    hdr: 2.6,
  },
  r: {
    dark: '#2A1842',
    mid: '#E1BEE7',
    core: '#FFFFFF',
    hexDark: 0x2a1842,
    hexMid: 0xe1bee7,
    hexCore: 0xffffff,
    hdr: 3.1,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Objects (NEVER allocate inside onUpdate)
// ---------------------------------------------------------------------------
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vImp = new THREE.Vector3();

const _linkOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.06,
  widthStart: 0.11,
  widthEnd: 0.09,
  archY: 0.42,
};

const _impOpts = {
  worldPos: _vImp,
  dur: 0.24,
  washA: '#D1C4E9',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.24,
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

function resetImpOpts(wx, wy, wz, dur, washA, washB) {
  _vImp.set(wx, wy, wz);
  _impOpts.worldPos = _vImp;
  _impOpts.dur = dur;
  _impOpts.washA = washA;
  _impOpts.washB = washB;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = dur;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.045;
  _impOpts.impactMode = 0;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

// ---------------------------------------------------------------------------
// Deterministic Hash & Runtime State Registries
// ---------------------------------------------------------------------------
function hash01(seed, idx) {
  let h = ((seed | 0) * 374761393 + (idx | 0) * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function nowMs() {
  return (typeof performance !== 'undefined' && typeof performance.now === 'function')
    ? performance.now()
    : Date.now();
}

function trimMap(map, limit = 32) {
  if (map.size <= limit) return;
  const firstKey = map.keys().next().value;
  if (firstKey !== undefined) map.delete(firstKey);
}

// Tracks live Q envelope flights by caster id so `hit` stops flight & snaps OOO curtain
const activeQFlights = new Map();
// Tracks active E Plus One attachments by caster id for Host-Cast Forwarding + clean detach
const activeAttachments = new Map();
// Tracks active R standby hourglass guards by ally id so `revive` shatters them cleanly
const activeReviveGuards = new Map();
// Deduplicates twin `buff` + `heal` wire pairs for W/R emitted in the same server tick
const recentSlotCasts = new Map();

function getAttachedHostId(k, sid, m) {
  if (m && m.hostId != null) return m.hostId;
  if (sid != null) {
    const rec = activeAttachments.get(sid);
    if (rec && !rec.ended && rec.hostId != null) return rec.hostId;
    const tags = k.kitTags ? k.kitTags(sid) : null;
    if (tags) {
      const tagged = tags.attach || tags.host || tags.escort;
      if (tagged && tagged !== '0' && tagged !== 'false') return tagged;
    }
  }
  return null;
}

/**
 * Resolves origin coordinates respecting E (Plus One) Host-Cast Forwarding:
 * prefers authoritative message coordinates (m.x, m.y), then live Aide or
 * attached host socket coordinates. Writes into outVec3 (world units).
 */
function resolveCastOrigin(k, sid, m, socketName, outVec3) {
  const hostId = getAttachedHostId(k, sid, m);
  if (m && fin(m.x, m.y)) {
    const fallbackY = socketName === 'feet' ? 0.04 : (socketName === 'head' ? 1.45 : 0.88);
    outVec3.set(m.x * S, fallbackY, m.y * S);
    if (sid != null && k.ent(sid)) {
      k.socketPos(sid, socketName, _vD);
      const dx = _vD.x - outVec3.x;
      const dz = _vD.z - outVec3.z;
      // Snap to true bone socket when within host/orbit envelope (<= 1.1 u)
      if (dx * dx + dz * dz <= 1.21) {
        outVec3.copy(_vD);
      } else if (hostId != null && k.ent(hostId)) {
        k.socketPos(hostId, socketName, _vD);
        outVec3.y = _vD.y;
      }
    }
    return outVec3;
  }
  if (hostId != null && k.ent(hostId)) {
    return k.socketPos(hostId, socketName, outVec3);
  }
  if (sid != null && k.ent(sid)) {
    return k.socketPos(sid, socketName, outVec3);
  }
  const p = k.me(m || {});
  const y = socketName === 'feet' ? 0.04 : 0.88;
  outVec3.set(p.x * S, y, p.y * S);
  return outVec3;
}

/**
 * Collects unique ally descriptors within `maxRadiusW` (world units) of (cx, cz).
 * Writes into a reusable module-level buffer? No — caller stores compact primitive
 * arrays only inside `onInit` (once per cast, zero per-frame allocations).
 */
function collectAlliesInRange(k, m, sid, cx, cz, maxRadiusW) {
  const outIds = [];
  const outX = [];
  const outZ = [];
  const maxR2 = maxRadiusW * maxRadiusW;

  const tryPush = (id, fx, fz) => {
    if (id != null) {
      for (let i = 0; i < outIds.length; i += 1) {
        if (outIds[i] === id) return;
      }
    }
    let ax = fx;
    let az = fz;
    if (id != null && k.ent(id)) {
      k.socketPos(id, 'feet', _vD);
      ax = _vD.x;
      az = _vD.z;
    }
    if (!fin(ax, az)) return;
    const dx = ax - cx;
    const dz = az - cz;
    if (dx * dx + dz * dz > maxR2 + 0.02) return;
    outIds.push(id);
    outX.push(ax);
    outZ.push(az);
  };

  // Include attached host first if present and in range
  const hostId = getAttachedHostId(k, sid, m);
  if (hostId != null) tryPush(hostId, cx, cz);

  // Include explicit ally/target lists from wire payload or VFX Lab test harness
  const rawList = (m && (Array.isArray(m.allies) ? m.allies
    : (Array.isArray(m.targets) ? m.targets
      : (Array.isArray(m.ids) ? m.ids : null)))) || null;
  if (rawList) {
    for (let i = 0; i < rawList.length && outIds.length < 8; i += 1) {
      const entry = rawList[i];
      if (entry == null) continue;
      if (typeof entry === 'object') {
        const eid = entry.id != null ? entry.id : null;
        const ex = fin(entry.x) ? entry.x * S : NaN;
        const ez = fin(entry.y) ? entry.y * S : NaN;
        tryPush(eid, ex, ez);
      } else {
        tryPush(entry, NaN, NaN);
      }
    }
  }

  // Single-ally targeted buff message (m.id !== sid)
  if (m && m.id != null && m.id !== sid) {
    tryPush(m.id, NaN, NaN);
  }

  // Always include self (Aide) inside own radius
  if (sid != null) {
    tryPush(sid, cx, cz);
  } else if (outIds.length === 0) {
    outIds.push(null);
    outX.push(cx);
    outZ.push(cz);
  }

  return { ids: outIds, xs: outX, zs: outZ, count: outIds.length };
}

// ===========================================================================
// AA — BASIC ATTACK: FOLDED CALENDAR PAPER PLANE (`Flocking Swarm`)
// ===========================================================================

function fireAtk(k, a, fromPos, toPos) {
  if (!k || !a || !fromPos || !toPos) return 0.2;

  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx0 = toPos.x;
  const ty0 = toPos.y;
  const tz0 = toPos.z;

  const dist = Math.max(0.35, Math.hypot(tx0 - fx, ty0 - fy, tz0 - fz));
  const speedW = 15.5; // 1550 px/s
  const windup = 0.030; // 30 ms graceful wrist flick
  const flightDur = Math.min(0.46, Math.max(0.08, dist / speedW));
  const travelEnd = windup + flightDur;
  const totalDur = travelEnd + 0.24;

  // Beat 1: 30ms poised wrist flick + soft non-blooming lavender rim pulse
  if (a.f != null) {
    k.recoil(a.f, 'atk', 0.30);
    k.pulseRim(a.f, PAL.aa.hexMid, 0.85, 0.16);
  }

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: windup,
    telegraphEnd: windup,
    holdStart: 0,
    holdEnd: windup,
    climaxEnd: travelEnd,
    sustainEnd: travelEnd,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.casterId = a.f;
      d.targetId = a.t;
      d.fx = fx;
      d.fy = fy;
      d.fz = fz;
      d.tx = tx0;
      d.ty = ty0;
      d.tz = tz0;
      d.windup = windup;
      d.flightDur = flightDur;
      d.travelEnd = travelEnd;
      d.curveSign = ctx.rng() < 0.5 ? 1 : -1;
      d.seed = (ctx.rng() * 10000) | 0;
      d.lastT = -1;
      d.targetMissing = false;

      // Origami 3D folded paper plane (5 shards: crease keel, L/R wings, hot leading edge, calendar tab)
      d.plane = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 5,
        life: totalDur,
        hdr: 1.0,
      });

      // 2 tiny trailing calendar-tick specks (also double as 2 soft fold-down specks on miss/cancel)
      d.ticks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 2,
        life: totalDur,
        hdr: 1.0,
      });

      // Delicate lilac aerodynamic slipstream ribbon from weapon_tip
      d.trail = ctx.trail({
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        hdrBoost: 1.45,
        scrollSpeed: 2.8,
      });
      if (d.trail) {
        _vA.set(fx, fy, fz);
        d.trail.reset(_vA);
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Track live target chest while alive; preserve last known position if target disappears (miss/cancel)
      if (d.targetId != null) {
        const te = k.ent(d.targetId);
        if (te && !te.dead) {
          k.socketPos(d.targetId, 'chest', _vA);
          d.tx = _vA.x;
          d.ty = _vA.y;
          d.tz = _vA.z;
          d.targetMissing = false;
        } else {
          d.targetMissing = true;
        }
      }

      // Keep launch anchor pinned to weapon_tip during 30ms wrist flick
      if (t <= d.windup && d.casterId != null && k.ent(d.casterId)) {
        k.socketPos(d.casterId, 'weapon_tip', _vA);
        d.fx = _vA.x;
        d.fy = _vA.y;
        d.fz = _vA.z;
      }

      const dx = d.tx - d.fx;
      const dy = d.ty - d.fy;
      const dz = d.tz - d.fz;
      const horizLen = Math.max(0.01, Math.hypot(dx, dz));
      const ux = dx / horizLen;
      const uz = dz / horizLen;
      const sideX = -uz;
      const sideZ = ux;

      const u = clamp01((t - d.windup) / Math.max(0.01, d.flightDur));
      const inFlight = t <= d.travelEnd;
      const postU = clamp01((t - d.travelEnd) / 0.22);

      // Gentle aerodynamic glide curve & bank
      const arcLat = Math.sin(u * PI) * 0.20 * d.curveSign;
      const arcLift = Math.sin(u * PI) * 0.24;
      const px = lerp(d.fx, d.tx, u) + sideX * arcLat;
      const py = lerp(d.fy, d.ty, u) + arcLift;
      const pz = lerp(d.fz, d.tz, u) + sideZ * arcLat;

      // Tangent yaw & aerodynamic bank angle
      const dArcLat = Math.cos(u * PI) * PI * 0.20 * d.curveSign;
      const tanX = dx + sideX * dArcLat;
      const tanZ = dz + sideZ * dArcLat;
      const tanY = dy + Math.cos(u * PI) * PI * 0.24;
      const yaw = Math.atan2(tanX, tanZ);
      const pitch = -Math.atan2(tanY, Math.max(0.01, Math.hypot(tanX, tanZ)));
      const bank = d.curveSign * (0.28 * Math.cos(u * PI) + 0.14 * Math.sin(u * TAU));

      // Draw crisp origami folded paper plane
      if (d.plane) {
        const appear = smoothstep(0, d.windup, t);
        const foldScale = inFlight
          ? (0.65 + 0.35 * appear)
          : (d.targetMissing ? (1.0 - smoothstep(0, 0.45, postU)) * 0.65 : 0);

        if (foldScale > 0.01) {
          const fwdX = Math.sin(yaw);
          const fwdZ = Math.cos(yaw);
          const rgtX = fwdZ;
          const rgtZ = -fwdX;
          const s = foldScale;

          // 0: Dark center keel crease (#241B36, non-blooming)
          d.plane.setInstance(
            0,
            px,
            py - 0.025 * s,
            pz,
            HALF_PI + pitch,
            yaw,
            bank,
            0.14 * s,
            0.52 * s,
            0.16 * s,
            PAL.aa.hexDark,
            0.88,
          );
          // 1: Left lavender swept paper wing (#B39DDB)
          d.plane.setInstance(
            1,
            px - rgtX * 0.12 * s - fwdX * 0.05 * s,
            py + 0.02 * s,
            pz - rgtZ * 0.12 * s - fwdZ * 0.05 * s,
            HALF_PI + pitch,
            yaw - 0.30,
            bank + 0.28,
            0.46 * s,
            0.42 * s,
            0.05 * s,
            PAL.aa.hexMid,
            0.98,
          );
          // 2: Right lavender swept paper wing (#B39DDB)
          d.plane.setInstance(
            2,
            px + rgtX * 0.12 * s - fwdX * 0.05 * s,
            py + 0.02 * s,
            pz + rgtZ * 0.12 * s - fwdZ * 0.05 * s,
            HALF_PI + pitch,
            yaw + 0.30,
            bank - 0.28,
            0.46 * s,
            0.42 * s,
            0.05 * s,
            PAL.aa.hexMid,
            0.98,
          );
          // 3: Hot crisp leading fold nose-ridge (#F5EEFF 2.0x selective bloom)
          d.plane.setInstance(
            3,
            px + fwdX * 0.11 * s,
            py + 0.01 * s,
            pz + fwdZ * 0.11 * s,
            HALF_PI + pitch,
            yaw,
            bank,
            0.14 * s,
            0.46 * s,
            0.09 * s,
            PAL.aa.hexCore,
            PAL.aa.hdr,
          );
          // 4: Rear calendar-reminder tab accent
          d.plane.setInstance(
            4,
            px - fwdX * 0.16 * s,
            py + 0.03 * s,
            pz - fwdZ * 0.16 * s,
            HALF_PI + pitch,
            yaw,
            bank,
            0.24 * s,
            0.16 * s,
            0.06 * s,
            PAL.aa.hexMid,
            0.94,
          );
        } else {
          for (let i = 0; i < 5; i += 1) {
            d.plane.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.aa.hexDark, 0);
          }
        }
      }

      // 2 tiny trailing calendar-tick specks (flutter down softly on miss/cancel path)
      if (d.ticks) {
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        const rgtX = fwdZ;
        const rgtZ = -fwdX;
        for (let i = 0; i < 2; i += 1) {
          const sgn = i === 0 ? -1 : 1;
          if (inFlight && t > d.windup) {
            const lag = 0.24 + i * 0.14;
            const flutter = Math.sin(t * 22.0 + i * 3.1) * 0.07;
            const sc = 0.085 * smoothstep(0, 0.12, u);
            d.ticks.setInstance(
              i,
              px - fwdX * lag + rgtX * (0.14 * sgn + flutter),
              py + Math.cos(t * 18.0 + i * 2.3) * 0.05,
              pz - fwdZ * lag + rgtZ * (0.14 * sgn + flutter),
              t * 6.0 + i,
              yaw + t * 4.0 * sgn,
              t * 8.0 * sgn,
              sc,
              sc * 0.18,
              sc * 1.25,
              i === 0 ? PAL.aa.hexCore : PAL.aa.hexMid,
              i === 0 ? 1.55 : 0.96,
            );
          } else if (!inFlight && d.targetMissing && postU < 1.0) {
            const fade = 1.0 - smoothstep(0.4, 1.0, postU);
            const drift = easeOutQuad(postU) * 0.35;
            const sc = 0.095 * fade;
            d.ticks.setInstance(
              i,
              d.tx + rgtX * sgn * drift,
              Math.max(0.06, d.ty - easeInQuad(postU) * 0.38),
              d.tz + rgtZ * sgn * drift,
              postU * 5.0,
              postU * 4.0 * sgn,
              postU * 6.0,
              sc,
              sc * 0.18,
              sc * 1.25,
              PAL.aa.hexMid,
              0.92,
            );
          } else {
            d.ticks.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.aa.hexDark, 0);
          }
        }
      }

      // Delicate lilac slipstream ribbon (scrub-safe)
      if (d.trail) {
        const tailFade = 1.0 - smoothstep(d.travelEnd, d.travelEnd + 0.22, t);
        if (t >= d.windup && tailFade > 0.01) {
          if (dt === 0 || d.lastT > t || d.lastT < d.windup) {
            const u0 = Math.max(0, u - 0.58);
            const a0 = Math.sin(u0 * PI) * 0.20 * d.curveSign;
            _vB.set(lerp(d.fx, d.tx, u0) + sideX * a0, lerp(d.fy, d.ty, u0) + Math.sin(u0 * PI) * 0.24, lerp(d.fz, d.tz, u0) + sideZ * a0);
            d.trail.reset(_vB);
            for (let s = 1; s <= 12; s += 1) {
              const us = lerp(u0, u, s / 12);
              const as = Math.sin(us * PI) * 0.20 * d.curveSign;
              _vB.set(lerp(d.fx, d.tx, us) + sideX * as, lerp(d.fy, d.ty, us) + Math.sin(us * PI) * 0.24, lerp(d.fz, d.tz, us) + sideZ * as);
              d.trail.push(_vB, ctx.cameraPos, 0.13);
            }
          } else if (inFlight) {
            _vB.set(px, py, pz);
            d.trail.push(_vB, ctx.cameraPos, 0.13);
          }
          d.trail.setOpacity(tailFade * 0.85);
          d.trail.setDissolve(1.0 - tailFade);
          d.trail.setTime(t);
        } else {
          d.trail.setVisible(false);
        }
      }

      d.lastT = t;
    },
  });

  return travelEnd;
}

function hitAtk(k, a, hitPos) {
  if (!k || !hitPos) return;
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;

  if (!k.lite) {
    k.lightWorld(hx, hy + 0.15, hz, PAL.aa.hexCore, 4.2, 0.14);
  }

  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0,
    holdEnd: 0.015,
    climaxEnd: 0.12,
    sustainEnd: 0.22,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.seed = (ctx.rng() * 10000) | 0;

      // Soft #F5EEFF (2.0x) lavender pop sigil
      d.pop = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
        spinDir: 1.6,
      });

      // 4 seeded fluttering paper specks spiraling gently downward
      d.specks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: 0.42,
        hdr: 1.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / 0.42);

      if (d.pop) {
        const popU = clamp01(t / 0.16);
        const popOp = (1.0 - popU) * (1.0 - popU);
        if (popOp > 0.01) {
          const sc = 0.28 + 0.56 * easeOutExpo(popU);
          d.pop.setVisible(true);
          d.pop.setPos(d.hx, d.hy, d.hz);
          d.pop.setRot(-HALF_PI * 0.65, popU * 2.2, 0);
          d.pop.setScale(sc, sc, 1);
          d.pop.setOpacity(popOp * 0.92);
          d.pop.setTime(t);
        } else {
          d.pop.setVisible(false);
        }
      }

      if (d.specks) {
        const fade = 1.0 - smoothstep(0.58, 1.0, u);
        for (let i = 0; i < 4; i += 1) {
          const baseAng = (i / 4) * TAU + hash01(d.seed, i) * 0.9;
          const spiralAng = baseAng + u * 3.8 * ((i & 1) ? 1 : -1);
          const rad = (0.14 + 0.42 * easeOutQuad(u)) * (0.75 + 0.45 * hash01(d.seed, i + 10));
          const px = d.hx + Math.cos(spiralAng) * rad;
          const pz = d.hz + Math.sin(spiralAng) * rad;
          const py = Math.max(0.05, d.hy + 0.16 * Math.sin(u * PI) - easeInQuad(u) * 0.52);
          const sc = (0.095 + 0.03 * hash01(d.seed, i + 20)) * fade;
          d.specks.setInstance(
            i,
            px,
            py,
            pz,
            u * 7.5 + i,
            spiralAng,
            Math.sin(u * 11.0 + i) * 1.1,
            sc * 1.15,
            sc * 0.14,
            sc * 0.88,
            i === 0 ? PAL.aa.hexCore : PAL.aa.hexMid,
            i === 0 ? PAL.aa.hdr : 0.96,
          );
        }
      }
    },
  });
}

// ===========================================================================
// Q — OUT OF OFFICE REPLY (`Architectural Drop`, Envelope Projectile + Blind)
// ===========================================================================

function spawnQMissStamps(k, wx, wy, wz) {
  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.18,
    hdrPeak: 1.5,
    onInit(ctx) {
      ctx.burstInstanced('box', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? 3 : 5,
        delay: 0,
        spreadRadius: 0.18,
        speedMin: 0.9,
        speedMax: 2.2,
        upMin: 0.6,
        upMax: 1.6,
        scaleMin: 0.10,
        scaleMax: 0.16,
        aspectX: 0.95,
        aspectY: 0.12,
        aspectZ: 1.2,
        life: 0.42,
        drag: 3.2,
        gravity: 3.4,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 0.96,
      });
    },
  });
}

function spawnQBlindImpact(k, sid, targetId, wx, wy, wz, blindMs) {
  const blindSec = Math.max(0.5, (fin(blindMs) ? blindMs : 1200) / 1000);
  const holdEnd = 0.050; // 50 ms mid-air envelope flap snap pause flush in front of foe
  const climaxEnd = holdEnd + 0.070;
  const sustainEnd = holdEnd + blindSec; // 1.25 s
  const totalDur = sustainEnd + 0.42; // +420 ms postage-stamp erosion aftermath

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: holdEnd * 0.5,
    telegraphEnd: holdEnd,
    holdStart: 0,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.targetId = targetId;
      d.wx = wx;
      d.wy = Math.max(1.18, wy);
      d.wz = wz;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.climaxFired = false;
      d.stampCount = k.lite ? 5 : 8;
      d.seed = (ctx.rng() * 10000) | 0;

      // Resolve initial visor anchor on target head
      if (targetId != null && k.ent(targetId)) {
        k.socketPos(targetId, 'head', _vA);
        d.wx = _vA.x;
        d.wy = _vA.y;
        d.wz = _vA.z;
      }

      // Beat 3-5: Unfolded frosted lilac "OOO" auto-reply screen-curtain (stays below HP bar)
      d.veil = ctx.mesh('solid', 'plane', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.2,
        contactWidth: 0.35,
        hdrBoost: 1.45,
        additive: false,
        depthWrite: false,
      });

      // Beat 3b: 2-frame #FFFFFF (2.5x) auto-reply flash sigil
      d.flash = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 1.4,
      });

      // Architectural "OOO" notification card framing:
      // 0: dark header bar | 1-4: 4 white corner pins | 5-16: three crisp square-ring "O O O" glyphs (4 bars x 3)
      // 17-18: two subtle auto-reply text lines | 19-20: unfolding top/bottom envelope flaps
      d.oooFrame = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 21,
        life: totalDur,
        hdr: 1.0,
      });

      // Beat 5: 8 seeded drifting postage-stamp shards after 1200ms blind ends
      ctx.burstInstanced('box', {
        origin: { x: d.wx, y: d.wy, z: d.wz },
        count: d.stampCount,
        delay: sustainEnd,
        spreadRadius: 0.34,
        speedMin: 1.1,
        speedMax: 2.8,
        upMin: 0.7,
        upMax: 2.0,
        scaleMin: 0.11,
        scaleMax: 0.17,
        aspectX: 0.92,
        aspectY: 0.12,
        aspectZ: 1.18,
        life: 0.42,
        drag: 2.8,
        gravity: 2.6,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 1.65,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Track target head visor cleanly (keep below floating HP bar)
      let vx = d.wx;
      let vy = d.wy;
      let vz = d.wz;
      if (d.targetId != null && k.ent(d.targetId)) {
        k.socketPos(d.targetId, 'head', _vA);
        vx = _vA.x;
        vy = _vA.y;
        vz = _vA.z;
        d.wx = vx;
        d.wy = vy;
        d.wz = vz;
      }

      // Face camera horizontally so "OOO" screen-curtain reads legibly at all camera angles
      const toCamX = ctx.cameraPos.x - vx;
      const toCamZ = ctx.cameraPos.z - vz;
      const faceYaw = Math.atan2(toCamX, toCamZ);
      const fwdX = Math.sin(faceYaw);
      const fwdZ = Math.cos(faceYaw);
      const rgtX = fwdZ;
      const rgtZ = -fwdX;

      // Climax one-shot cues at exact end of 50ms flap snap pause
      if (t < d.holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.44, 0.16);
        resetImpOpts(vx, vy, vz, 0.22, PAL.q.mid, PAL.q.core);
        _impOpts.shockwave = 0.22;
        _impOpts.shockDur = 0.20;
        _impOpts.flash = 0.24;
        _impOpts.colorWash = 0.10;
        k.impactPost(_impOpts);
        k.lightWorld(vx, vy + 0.15, vz, PAL.q.hexMid, 9.0, 0.22);
      }

      // Sway gently during 1200ms blind without rising into HP bar
      const swayX = Math.sin(t * 3.8) * 0.04;
      const swayY = Math.cos(t * 2.9) * 0.025;
      const cx = vx + fwdX * 0.34 + rgtX * swayX;
      const cy = vy - 0.04 + swayY;
      const cz = vz + fwdZ * 0.34 + rgtZ * swayX;

      const unfold = t < d.holdEnd
        ? 0.22 * (1.0 - 0.25 * beats.holdDip)
        : easeOutBack(clamp01((t - d.holdEnd) / 0.11));
      const foldBack = 1.0 - smoothstep(0.0, 0.85, beats.aftermath);
      const cardW = 0.94 * (0.45 + 0.55 * clamp01(unfold)) * (0.6 + 0.4 * foldBack);
      const cardH = 0.58 * clamp01(unfold) * (0.35 + 0.65 * foldBack);

      // 2-frame #FFFFFF (2.5x) auto-reply flash
      if (d.flash) {
        const flOp = beats.climax * 1.15;
        if (flOp > 0.01) {
          const fs = 0.55 + 0.95 * easeOutExpo(1.0 - beats.climax * 0.6);
          d.flash.setVisible(true);
          d.flash.setPos(cx + fwdX * 0.04, cy, cz + fwdZ * 0.04);
          d.flash.setRot(0, faceYaw, t * 2.5);
          d.flash.setScale(fs, fs * 0.72, 1);
          d.flash.setOpacity(clamp01(flOp));
          d.flash.setTime(t);
        } else {
          d.flash.setVisible(false);
        }
      }

      // Frosted lilac translucent OOO screen-curtain
      if (d.veil) {
        const veilOp = (t < d.holdEnd ? 0.55 : 0.76) * (1.0 - beats.aftermath);
        if (veilOp > 0.01) {
          d.veil.setVisible(true);
          d.veil.setPos(cx, cy, cz);
          d.veil.setRot(0, faceYaw, Math.sin(t * 3.8) * 0.04);
          d.veil.setScale(cardW, cardH, 1);
          d.veil.setOpacity(veilOp);
          d.veil.setDissolve(beats.aftermath);
          d.veil.setHdr(lerp(1.25, PAL.q.hdr, beats.climax));
          d.veil.setTime(t);
        } else {
          d.veil.setVisible(false);
        }
      }

      // Crisp architectural OOO notification framing + 3 "O O O" glyphs + corner pins + unfolding flaps
      if (d.oooFrame) {
        const vis = (1.0 - smoothstep(0.15, 0.92, beats.aftermath));
        const openAmt = t < d.holdEnd ? 0 : clamp01((t - d.holdEnd) / 0.11);
        const hw = cardW * 0.5;
        const hh = cardH * 0.5;
        const pinH = 0.065 * vis;
        const frontOff = 0.028;

        if (vis <= 0.01) {
          for (let i = 0; i < 21; i += 1) {
            d.oooFrame.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
          }
        } else {
          // 0: Dark #2B1C3D auto-reply header bar across top edge
          d.oooFrame.setInstance(
            0,
            cx + fwdX * frontOff,
            cy + hh - 0.055 * vis,
            cz + fwdZ * frontOff,
            0,
            faceYaw,
            0,
            cardW * 0.98,
            0.095 * vis,
            0.03,
            PAL.q.hexDark,
            0.90,
          );

          // 1-4: Four #FFFFFF (2.5x) corner pins
          const cMul = lerp(1.65, PAL.q.hdr, beats.climax);
          for (let c = 0; c < 4; c += 1) {
            const sx = (c & 1) ? 1 : -1;
            const sy = (c & 2) ? 1 : -1;
            d.oooFrame.setInstance(
              1 + c,
              cx + rgtX * (sx * (hw - 0.03)) + fwdX * (frontOff + 0.012),
              cy + sy * (hh - 0.03),
              cz + rgtZ * (sx * (hw - 0.03)) + fwdZ * (frontOff + 0.012),
              0,
              faceYaw,
              0,
              pinH,
              pinH,
              0.035,
              PAL.q.hexCore,
              cMul,
            );
          }

          // 5-16: Three crisp square-ring "O O O" notification glyphs (4 struts each)
          const oScale = openAmt * vis;
          const oW = 0.16 * oScale;
          const oH = 0.18 * oScale;
          const barT = 0.032 * oScale;
          const oY = cy + 0.02;
          const oHdr = lerp(1.55, PAL.q.hdr, beats.climax);
          for (let g = 0; g < 3; g += 1) {
            const gx = (g - 1) * 0.25 * cardW;
            const baseIdx = 5 + g * 4;
            if (oScale < 0.05) {
              for (let b = 0; b < 4; b += 1) {
                d.oooFrame.setInstance(baseIdx + b, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexCore, 0);
              }
              continue;
            }
            const ox = cx + rgtX * gx + fwdX * (frontOff + 0.015);
            const oz = cz + rgtZ * gx + fwdZ * (frontOff + 0.015);
            // Top bar
            d.oooFrame.setInstance(baseIdx + 0, ox, oY + oH * 0.5, oz, 0, faceYaw, 0, oW, barT, 0.025, PAL.q.hexCore, oHdr);
            // Bottom bar
            d.oooFrame.setInstance(baseIdx + 1, ox, oY - oH * 0.5, oz, 0, faceYaw, 0, oW, barT, 0.025, PAL.q.hexCore, oHdr);
            // Left bar
            d.oooFrame.setInstance(baseIdx + 2, ox - rgtX * oW * 0.5, oY, oz - rgtZ * oW * 0.5, 0, faceYaw, 0, barT, oH, 0.025, PAL.q.hexCore, oHdr);
            // Right bar
            d.oooFrame.setInstance(baseIdx + 3, ox + rgtX * oW * 0.5, oY, oz + rgtZ * oW * 0.5, 0, faceYaw, 0, barT, oH, 0.025, PAL.q.hexCore, oHdr);
          }

          // 17-18: Subtle auto-reply body text bars below "OOO"
          for (let l = 0; l < 2; l += 1) {
            const lw = (l === 0 ? 0.62 : 0.42) * cardW * openAmt;
            d.oooFrame.setInstance(
              17 + l,
              cx + fwdX * (frontOff + 0.01),
              cy - 0.14 - l * 0.07,
              cz + fwdZ * (frontOff + 0.01),
              0,
              faceYaw,
              0,
              lw,
              0.028 * oScale,
              0.02,
              PAL.q.hexMid,
              0.96,
            );
          }

          // 19-20: Hinged top & bottom envelope flaps snapping open during Beat 3
          const flapFade = 1.0 - smoothstep(d.holdEnd + 0.08, d.holdEnd + 0.30, t);
          if (flapFade > 0.01) {
            const flapPitch = lerp(0.1, 1.35, openAmt);
            d.oooFrame.setInstance(
              19,
              cx - fwdX * 0.02,
              cy + hh * (0.4 + 0.75 * openAmt),
              cz - fwdZ * 0.02,
              -flapPitch,
              faceYaw,
              0,
              cardW * 0.94,
              0.24 * flapFade,
              0.03,
              PAL.q.hexDark,
              0.88,
            );
            d.oooFrame.setInstance(
              20,
              cx - fwdX * 0.02,
              cy - hh * (0.4 + 0.75 * openAmt),
              cz - fwdZ * 0.02,
              flapPitch,
              faceYaw,
              0,
              cardW * 0.94,
              0.24 * flapFade,
              0.03,
              PAL.q.hexMid,
              0.98,
            );
          } else {
            d.oooFrame.setInstance(19, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
            d.oooFrame.setInstance(20, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
          }
        }
      }
    },
  });
}

function castQ(k, m) {
  if (!k || !m) return false;
  const sid = m.sid != null ? m.sid : null;

  // Hit confirmation on enemy: stop in-flight envelope & snap open the 1200ms OOO blind curtain
  if (m.k === 'hit') {
    const fl = sid != null ? activeQFlights.get(sid) : null;
    if (fl) {
      fl.hit = true;
      if (fl.handle && fl.handle.isAlive()) fl.handle.stop();
      activeQFlights.delete(sid);
    }
    const targetId = m.id != null ? m.id : (m.tid != null ? m.tid : null);
    let wx = (fin(m.x) ? m.x : 0) * S;
    let wy = 1.25;
    let wz = (fin(m.y) ? m.y : 0) * S;
    if (targetId != null && k.ent(targetId)) {
      k.socketPos(targetId, 'head', _vA);
      wx = _vA.x;
      wy = _vA.y;
      wz = _vA.z;
    }
    spawnQBlindImpact(k, sid, targetId, wx, wy, wz, (m.blind && m.blind.ms) || m.ms || 1200);
    // Return false so router.js cancels its internal bolt cleanly
    return false;
  }

  // Resolve origin respecting E (Plus One) Host-Cast Forwarding
  resolveCastOrigin(k, sid, m, 'weapon_tip', _vA);
  const ox = _vA.x;
  const oy = Math.max(0.75, _vA.y);
  const oz = _vA.z;

  const dLen = Math.hypot(m.dx || 0, m.dy || 0);
  const dx = dLen > 1e-4 ? (m.dx / dLen) : Math.cos(k.ang(m));
  const dz = dLen > 1e-4 ? (m.dy / dLen) : Math.sin(k.ang(m));
  const sideX = -dz;
  const sideZ = dx;
  const yaw = Math.atan2(dx, dz);
  const ang = Math.atan2(dz, dx);

  const rangeSim = fin(m.range) ? m.range : 800;
  const widthSim = fin(m.width) ? m.width : 70;
  const speedSim = fin(m.speed) ? m.speed : 1600;
  const rangeW = Math.max(1.0, rangeSim * S);
  const halfW = Math.max(0.24, widthSim * S * 0.5);
  const holdDur = 0.050; // Beat 1: 50ms send-chime envelope seal
  const flightDur = Math.max(0.12, rangeSim / Math.max(200, speedSim));
  const travelEnd = holdDur + flightDur;
  const totalDur = travelEnd + 0.30;

  // Beat 1: 50ms envelope seal flick + rim pulse
  if (sid != null) {
    k.recoil(sid, 'q', 0.40);
    k.pulseRim(sid, PAL.q.hexMid, 1.1, 0.20);
  }
  if (!k.lite) {
    k.lightWorld(ox, oy, oz, PAL.q.hexMid, 5.5, 0.14);
  }

  // Beat 2: Authoritative 800x70px corridor telegraph (0 -> 90ms)
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: ox / S,
      y: oz / S,
      mode: 2,
      a: rangeW,
      b: halfW,
      rot: -ang,
      color: PAL.q.hexMid,
      delay: 0.090,
    });
  }

  if (sid != null && activeQFlights.has(sid)) {
    const prev = activeQFlights.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeQFlights.delete(sid);
  }

  const flightRec = { handle: null, hit: false, casterId: sid };
  const tickPairs = k.lite ? 4 : 6;

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: holdDur,
    telegraphEnd: 0.090,
    holdStart: 0.010,
    holdEnd: holdDur,
    climaxEnd: holdDur + 0.055,
    sustainEnd: travelEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.ox = ox;
      d.oy = oy;
      d.oz = oz;
      d.dx = dx;
      d.dz = dz;
      d.sideX = sideX;
      d.sideZ = sideZ;
      d.yaw = yaw;
      d.rangeW = rangeW;
      d.halfW = halfW;
      d.holdDur = holdDur;
      d.flightDur = flightDur;
      d.travelEnd = travelEnd;
      d.tickPairs = tickPairs;
      d.lastT = -1;

      // Beat 1: 50ms send-chime seal sigil at weapon_tip
      d.sealSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.4,
      });

      // Beat 4 (In Flight): Beveled 3D folded lilac envelope body
      d.envBody = ctx.mesh('solid', 'box', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.35,
        hdrBoost: 1.45,
      });
      if (d.envBody) d.envBody.setVisible(false);

      // Envelope architectural trim:
      // 0: dark folded seal flap | 1: glowing #FFFFFF (2.5x) wax-seal stamp
      // 2-3: crisp airmail edge stripes | 4..(4 + tickPairs*2 - 1): corridor airmail corner ticks
      d.envTrim = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 4 + tickPairs * 2,
        life: totalDur,
        hdr: 1.0,
      });

      // Crisp lilac airmail ribbon trail
      d.trail = ctx.trail({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        hdrBoost: 1.85,
        scrollSpeed: 3.4,
      });
      if (d.trail) {
        _vB.set(ox, oy, oz);
        d.trail.reset(_vB);
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Beat 1: Send-chime seal ring at launch socket (0 -> 50ms)
      if (d.sealSigil) {
        const sOp = (1.0 - smoothstep(d.holdDur * 0.5, d.holdDur + 0.06, t)) * smoothstep(0, 0.015, t);
        if (sOp > 0.01) {
          const rad = lerp(0.58, 0.24, beats.holdDip);
          d.sealSigil.setVisible(true);
          d.sealSigil.setPos(d.ox, d.oy, d.oz);
          d.sealSigil.setRot(0, d.yaw, t * 8.0);
          d.sealSigil.setScale(rad, rad, 1);
          d.sealSigil.setOpacity(sOp * 0.92);
          d.sealSigil.setTime(t);
        } else {
          d.sealSigil.setVisible(false);
        }
      }

      const u = clamp01((t - d.holdDur) / Math.max(0.01, d.flightDur));
      const inFlight = t >= d.holdDur && t <= d.travelEnd;
      const tailFade = 1.0 - smoothstep(d.travelEnd, d.travelEnd + 0.26, t);
      const distNow = u * d.rangeW;
      const px = d.ox + d.dx * distNow;
      const py = d.oy + Math.sin(u * PI) * 0.12;
      const pz = d.oz + d.dz * distNow;
      const roll = Math.sin(u * PI * 2.0) * 0.14;

      // Beveled 3D folded lilac envelope body
      if (d.envBody) {
        if (inFlight) {
          const pop = 0.72 + 0.28 * easeOutExpo(clamp01((t - d.holdDur) / 0.05));
          d.envBody.setVisible(true);
          d.envBody.setPos(px, py, pz);
          d.envBody.setRot(0.08, d.yaw, roll);
          d.envBody.setScale(0.58 * pop, 0.08 * pop, 0.42 * pop);
          d.envBody.setOpacity(0.96);
          d.envBody.setDissolve(0);
          d.envBody.setHdr(lerp(1.35, PAL.q.hdr, beats.climax));
          d.envBody.setTime(t);
        } else {
          d.envBody.setVisible(false);
        }
      }

      // Envelope flap + #FFFFFF (2.5x) wax-seal stamp + airmail corridor corner ticks
      if (d.envTrim) {
        if (inFlight) {
          // 0: Dark #2B1C3D V-seal flap on top face
          d.envTrim.setInstance(
            0,
            px + d.dx * 0.06,
            py + 0.052,
            pz + d.dz * 0.06,
            0.12,
            d.yaw + 0.785,
            roll,
            0.28,
            0.032,
            0.28,
            PAL.q.hexDark,
            0.88,
          );
          // 1: Glowing #FFFFFF (2.5x) wax-seal stamp at envelope center
          d.envTrim.setInstance(
            1,
            px,
            py + 0.072,
            pz,
            0,
            d.yaw,
            roll,
            0.13,
            0.042,
            0.13,
            PAL.q.hexCore,
            PAL.q.hdr,
          );
          // 2-3: Crisp lilac-white airmail edge trim stripes
          d.envTrim.setInstance(
            2,
            px + d.sideX * 0.25,
            py + 0.045,
            pz + d.sideZ * 0.25,
            0.08,
            d.yaw,
            roll,
            0.045,
            0.03,
            0.38,
            PAL.q.hexCore,
            1.6,
          );
          d.envTrim.setInstance(
            3,
            px - d.sideX * 0.25,
            py + 0.045,
            pz - d.sideZ * 0.25,
            0.08,
            d.yaw,
            roll,
            0.045,
            0.03,
            0.38,
            PAL.q.hexCore,
            1.6,
          );
        } else {
          for (let i = 0; i < 4; i += 1) {
            d.envTrim.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
          }
        }

        // Beat 2: Crisp airmail lilac-white corner ticks edging the 800x70px corridor (0 -> 0.28s)
        const tickOp = smoothstep(0, 0.025, t) * (1.0 - smoothstep(0.09, 0.30, t));
        for (let p = 0; p < d.tickPairs; p += 1) {
          const idxL = 4 + p * 2;
          const idxR = idxL + 1;
          if (tickOp <= 0.01) {
            d.envTrim.setInstance(idxL, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexMid, 0);
            d.envTrim.setInstance(idxR, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexMid, 0);
            continue;
          }
          const frac = (p + 0.5) / d.tickPairs;
          const distTick = frac * d.rangeW;
          const cx = d.ox + d.dx * distTick;
          const cz = d.oz + d.dz * distTick;
          const isEnd = p === 0 || p === d.tickPairs - 1;
          const col = isEnd ? PAL.q.hexCore : PAL.q.hexMid;
          const hdr = isEnd ? 1.75 : 0.96;
          d.envTrim.setInstance(
            idxL,
            cx + d.sideX * d.halfW,
            0.06,
            cz + d.sideZ * d.halfW,
            0,
            d.yaw,
            0,
            0.07 * tickOp,
            0.025,
            0.34 * tickOp,
            col,
            hdr,
          );
          d.envTrim.setInstance(
            idxR,
            cx - d.sideX * d.halfW,
            0.06,
            cz - d.sideZ * d.halfW,
            0,
            d.yaw,
            0,
            0.07 * tickOp,
            0.025,
            0.34 * tickOp,
            col,
            hdr,
          );
        }
      }

      // Lilac airmail ribbon trail (scrub-safe)
      if (d.trail) {
        if (t >= d.holdDur && tailFade > 0.01) {
          if (dt === 0 || d.lastT > t || d.lastT < d.holdDur) {
            const u0 = Math.max(0, u - 0.52);
            _vB.set(d.ox + d.dx * u0 * d.rangeW, d.oy + Math.sin(u0 * PI) * 0.12, d.oz + d.dz * u0 * d.rangeW);
            d.trail.reset(_vB);
            for (let s = 1; s <= 12; s += 1) {
              const us = lerp(u0, u, s / 12);
              _vB.set(d.ox + d.dx * us * d.rangeW, d.oy + Math.sin(us * PI) * 0.12, d.oz + d.dz * us * d.rangeW);
              d.trail.push(_vB, ctx.cameraPos, 0.24);
            }
          } else if (inFlight) {
            _vB.set(px, py, pz);
            d.trail.push(_vB, ctx.cameraPos, 0.24);
          }
          d.trail.setOpacity(tailFade * 0.90);
          d.trail.setDissolve(1.0 - tailFade);
          d.trail.setTime(t);
        } else {
          d.trail.setVisible(false);
        }
      }

      d.lastT = t;
    },
    onDispose() {
      if (sid != null && activeQFlights.get(sid) === flightRec) {
        activeQFlights.delete(sid);
      }
    },
  });

  flightRec.handle = handle;
  if (sid != null) {
    trimMap(activeQFlights);
    activeQFlights.set(sid, flightRec);
  }

  // Return false so router.js preserves authoritative corridor + land() callback
  return false;
}

function landQ(k, m, x, y) {
  if (!k) return;
  const sid = m && m.sid != null ? m.sid : null;
  const fl = sid != null ? activeQFlights.get(sid) : null;
  if (fl && fl.hit) return;

  const wx = (fin(x) ? x : 0) * S;
  const wz = (fin(y) ? y : 0) * S;
  const targetId = m && (m.id != null ? m.id : (m.tid != null ? m.tid : null));

  // If hit target present OR standalone land() call without prior flight, trigger full OOO blind impact
  if (targetId != null || (m && m.hit) || !fl) {
    spawnQBlindImpact(k, sid, targetId, wx, 1.25, wz, (m && m.blind && m.blind.ms) || (m && m.ms) || 1200);
  } else {
    // Empty-lane 800px max-range miss: fold down cleanly into postage stamps with zero blind curtain
    spawnQMissStamps(k, wx, 0.90, wz);
  }
}

// ===========================================================================
// W — COFFEE RUN (`Flocking Swarm`, 18-Cup Espresso Tray Heal + Haste)
// ===========================================================================

function castW(k, m) {
  if (!k || !m) return false;
  const sid = m.sid != null ? m.sid : null;

  // Deduplicate simultaneous `buff` + `heal` wire events from the same cast tick
  const now = nowMs();
  const dedupKey = sid != null ? `${sid}:w` : 'anon:w';
  const prevTs = recentSlotCasts.get(dedupKey);
  if (prevTs !== undefined && now - prevTs < 90) {
    return true;
  }
  trimMap(recentSlotCasts);
  recentSlotCasts.set(dedupKey, now);

  // Resolve origin honoring E (Plus One) Host-Cast Forwarding
  resolveCastOrigin(k, sid, m, 'feet', _vA);
  const cx = _vA.x;
  const cz = _vA.z;
  const radSim = fin(m.r) ? m.r : 500;
  const R = Math.max(1.5, radSim * S); // 5.0 u for 500 px
  const durSec = Math.max(0.9, (fin(m.duration) ? m.duration : (fin(m.ms) ? m.ms : 2000)) / 1000);
  const holdEnd = 0.050; // Beat 1/3a: 50ms tray lift & balance dip
  const climaxEnd = holdEnd + 0.095;
  const sustainEnd = durSec; // 2.00 s
  const totalDur = sustainEnd + 0.45; // 2.45 s (+450ms aroma aftermath)

  // Beat 1: 50ms balanced serving-tray lift + cream rim pulse
  if (sid != null) {
    k.recoil(sid, 'w', 0.42);
    k.pulseRim(sid, PAL.w.hexCore, 1.2, 0.24);
  }

  // Beat 2: Authoritative 500px (5.0 u) circle telegraph (0 -> 70ms)
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: cx / S,
      y: cz / S,
      mode: 0,
      a: R,
      ext: R * 1.05,
      color: PAL.w.hexMid,
      delay: 0.070,
    });
  }

  const allies = collectAlliesInRange(k, m, sid, cx, cz, R);
  const cupCount = k.lite ? 10 : 18; // Locked: 18 desktop / 10 low-end
  const saucerDashCount = k.lite ? 8 : 14;
  const hostId = getAttachedHostId(k, sid, m);

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.032,
    telegraphEnd: 0.070,
    holdStart: 0.015,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.hostId = hostId;
      d.cx = cx;
      d.cz = cz;
      d.R = R;
      d.cupCount = cupCount;
      d.saucerDashCount = saucerDashCount;
      d.allyIds = allies.ids;
      d.allyXs = allies.xs;
      d.allyZs = allies.zs;
      d.allyCount = allies.count;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.climaxFired = false;
      d.seed = (ctx.rng() * 10000) | 0;
      d.lastT = -1;

      // Beat 1: Balanced executive serving tray at chest/hands
      d.tray = ctx.mesh('solid', 'polarRing', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.2,
        contactWidth: 0.40,
        hdrBoost: 1.55,
      });

      // Beat 2-4: Warm cream-lilac aroma floor seam (500px perimeter)
      d.aromaDisc = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        inner: PAL.w.lilac,
        hot: PAL.w.core,
        swirlTwist: 1.9,
        spinSpeed: 1.25,
        radialSpeed: 0.55,
        flowStrength: 0.14,
        serration: 0.16,
        hdrBoost: 1.45,
      });
      if (d.aromaDisc) d.aromaDisc.setVisible(false);

      // Depth-softened espresso steam pillow with DEPTH_FADE_GLSL floor seam
      d.steamPuff = ctx.mesh('smoke', 'plane', {
        shadow: PAL.w.dark,
        lit: PAL.w.core,
        softRange: 0.85,
      });
      if (d.steamPuff) d.steamPuff.setVisible(false);

      // Mini-cup flock:
      // 0..(cupCount-1): roasted mocha cups (#A1887F)
      // cupCount..(2*cupCount-1): dark saucer bases (#261F33)
      // 2*cupCount..(2*cupCount + saucerDashCount - 1): Beat 2 warm cream-lilac 500px saucer dashes
      d.cupsAndSaucers = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: cupCount * 2 + saucerDashCount,
        life: totalDur,
        hdr: 1.0,
      });

      // Hot #FFF5E6 (2.5x) espresso crema tops + ally steam-pop glints
      d.cremaTops = ctx.swarmInstanced('glint', {
        mode: 'custom',
        manual: true,
        count: cupCount,
        life: totalDur,
        hdr: PAL.w.hdr,
      });

      // Curling warm cream-lilac aroma steam ribbons trailing heels for 2000ms
      d.aromaTrailA = ctx.trail({
        outer: PAL.w.dark,
        mid: PAL.w.lilac,
        hot: PAL.w.core,
        hdrBoost: 1.55,
        scrollSpeed: 2.2,
      });
      if (d.aromaTrailA) {
        _vB.set(cx, 0.35, cz);
        d.aromaTrailA.reset(_vB);
      }
      if (!k.lite) {
        d.aromaTrailB = ctx.trail({
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          hot: PAL.w.core,
          hdrBoost: 1.65,
          scrollSpeed: 2.6,
        });
        if (d.aromaTrailB) {
          _vB.set(cx, 0.55, cz);
          d.aromaTrailB.reset(_vB);
        }
      }

      // Beat 5: 10 seeded rising aroma swirls after 2000ms haste expires
      ctx.burstInstanced('glint', {
        origin: { x: cx, y: 0.72, z: cz },
        count: k.lite ? 6 : 10,
        delay: sustainEnd,
        spreadRadius: Math.min(2.4, R * 0.48),
        speedMin: 0.4,
        speedMax: 1.5,
        upMin: 1.6,
        upMax: 3.2,
        scaleMin: 0.16,
        scaleMax: 0.30,
        life: 0.45,
        drag: 1.8,
        gravity: -1.4,
        colorA: PAL.w.core,
        colorB: PAL.w.lilac,
        hdr: 1.8,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Update live center if caster/host moves
      let ox = d.cx;
      let oz = d.cz;
      const trackId = d.hostId != null && k.ent(d.hostId) ? d.hostId : d.sid;
      if (trackId != null && k.ent(trackId)) {
        k.socketPos(trackId, 'feet', _vA);
        ox = _vA.x;
        oz = _vA.z;
        d.cx = ox;
        d.cz = oz;
      }

      // Refresh live ally positions for cups zipping to moving teammates inside 500px
      for (let a = 0; a < d.allyCount; a += 1) {
        const aid = d.allyIds[a];
        if (aid != null && k.ent(aid)) {
          k.socketPos(aid, 'feet', _vA);
          d.allyXs[a] = _vA.x;
          d.allyZs[a] = _vA.z;
        }
      }

      // Beat 3b Climax cues at 50ms tray dispatch
      if (t < d.holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.42, 0.18);
        k.lightWorld(ox, 1.25, oz, PAL.w.hexCore, 9.0, 0.24);
        for (let a = 0; a < d.allyCount; a += 1) {
          const aid = d.allyIds[a];
          if (aid != null && aid !== d.sid) {
            k.pulseRim(aid, PAL.w.hexCore, 1.25, 0.32);
          }
        }
      }

      // Beat 1: Balanced serving tray lifting at hands/chest (0 -> 0.45s)
      if (d.tray) {
        const trayFade = 1.0 - smoothstep(0.18, 0.46, t);
        if (trayFade > 0.01) {
          const lift = 0.86 + 0.20 * smoothstep(0, d.holdEnd, t) - 0.08 * beats.holdDip;
          const sc = (0.72 + 0.18 * beats.climax) * (0.65 + 0.35 * trayFade);
          d.tray.setVisible(true);
          d.tray.setPos(ox, lift, oz);
          d.tray.setRot(0.06 * Math.sin(t * 8.0), t * 3.2, 0);
          d.tray.setScale(sc, 0.22, sc);
          d.tray.setOpacity(trayFade * 0.90);
          d.tray.setDissolve(1.0 - trayFade);
          d.tray.setHdr(lerp(1.2, PAL.w.hdr, beats.climax));
          d.tray.setTime(t);
        } else {
          d.tray.setVisible(false);
        }
      }

      // Beat 3-5: Expanding warm cream-lilac aroma floor ring across exact 500px radius
      if (d.aromaDisc) {
        const uExp = clamp01((t - d.holdEnd) / 0.32);
        const discOp = t >= d.holdEnd
          ? (0.65 * (1.0 - 0.55 * smoothstep(0.28, 1.2, t)) * (1.0 - beats.aftermath))
          : (0.28 * beats.telegraph);
        if (discOp > 0.01) {
          const radNow = t < d.holdEnd ? d.R * 0.25 : lerp(0.8, d.R, easeOutExpo(uExp));
          d.aromaDisc.setVisible(true);
          d.aromaDisc.setPos(ox, 0.06, oz);
          d.aromaDisc.setScale(radNow, 1.0, radNow);
          d.aromaDisc.setOpacity(discOp);
          d.aromaDisc.setDissolve(beats.aftermath);
          d.aromaDisc.setHdr(lerp(1.15, PAL.w.hdr, beats.climax));
          d.aromaDisc.setTime(t);
        } else {
          d.aromaDisc.setVisible(false);
        }
      }

      // Depth-softened espresso steam pillow rising from tray dispatch
      if (d.steamPuff) {
        const puffU = clamp01((t - d.holdEnd) / 0.85);
        const puffOp = t >= d.holdEnd ? Math.sin(puffU * PI) * 0.52 : 0;
        if (puffOp > 0.01) {
          const ps = lerp(1.2, 3.2, easeOutQuad(puffU));
          d.steamPuff.setVisible(true);
          d.steamPuff.setPos(ox, 0.42 + puffU * 0.95, oz);
          d.steamPuff.setRot(-HALF_PI, t * 0.8, 0);
          d.steamPuff.setScale(ps, ps, 1);
          d.steamPuff.setOpacity(puffOp);
          d.steamPuff.setDissolve(smoothstep(0.45, 1.0, puffU));
        } else {
          d.steamPuff.setVisible(false);
        }
      }

      // Beat 1-5: 18 (10 lite) miniature steaming espresso cups on dark saucers + hot crema tops
      const hasExternalAllies = d.allyCount > 1;
      const dispatchU = clamp01((t - d.holdEnd) / 0.34);
      const afterU = beats.aftermath;
      const cupVis = 1.0 - smoothstep(0.18, 0.95, afterU);

      if (d.cupsAndSaucers && d.cremaTops) {
        for (let i = 0; i < d.cupCount; i += 1) {
          const phase = (i / d.cupCount) * TAU;
          const rngLane = hash01(d.seed, i);
          const trayAng = phase + t * 4.4;
          const trayR = 0.72 * (1.0 - 0.16 * beats.holdDip);

          let tx;
          let tz;
          if (hasExternalAllies) {
            // Assign cups evenly across every ally inside 500px
            const allyIdx = i % d.allyCount;
            const orbitAng = phase + t * 3.1;
            const orbitR = 0.62 + 0.18 * rngLane;
            tx = d.allyXs[allyIdx] + Math.cos(orbitAng) * orbitR;
            tz = d.allyZs[allyIdx] + Math.sin(orbitAng) * orbitR;
          } else {
            // Solo fallback: zip out to exact 500px perimeter saucers and swirl back around Aide
            const waveR = lerp(trayR, d.R * (0.78 + 0.20 * rngLane), Math.sin(clamp01((t - d.holdEnd) / 1.85) * PI * 0.85));
            const swirlAng = phase + t * 2.15 + easeOutExpo(dispatchU) * 1.4;
            tx = ox + Math.cos(swirlAng) * waveR;
            tz = oz + Math.sin(swirlAng) * waveR;
          }

          let px;
          let py;
          let pz;
          if (t < d.holdEnd) {
            const appear = smoothstep(0, d.holdEnd * 0.7, t);
            px = ox + Math.cos(trayAng) * trayR * appear;
            pz = oz + Math.sin(trayAng) * trayR * appear;
            py = 0.94 + Math.sin(phase * 2.0) * 0.04;
          } else {
            const zip = easeOutExpo(dispatchU);
            const curl = Math.sin(dispatchU * PI) * (0.55 + 0.35 * rngLane);
            const midAng = phase + 1.25;
            px = lerp(ox + Math.cos(trayAng) * trayR, tx, zip) + Math.cos(midAng) * curl;
            pz = lerp(oz + Math.sin(trayAng) * trayR, tz, zip) + Math.sin(midAng) * curl;
            py = 0.96 + Math.sin(dispatchU * PI) * 0.42 + Math.sin(t * 4.5 + phase) * 0.10 + afterU * 0.32;
          }

          if (cupVis <= 0.01) {
            d.cupsAndSaucers.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexMid, 0);
            d.cupsAndSaucers.setInstance(d.cupCount + i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
            d.cremaTops.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexCore, 0);
            continue;
          }

          // Tip cups cleanly to pour heal on arrival and during Beat 5 aftermath
          const pourTip = (dispatchU > 0.72 ? Math.sin(clamp01((t - 0.32) * 3.0) * PI) * 0.38 : 0) + afterU * 1.05;
          const sc = (0.145 + 0.03 * rngLane) * cupVis * (t < d.holdEnd ? smoothstep(0, 0.025, t) : 1.0);
          const cupYaw = phase + t * 2.6;

          // Mocha espresso cup body (#A1887F)
          d.cupsAndSaucers.setInstance(
            i,
            px,
            py,
            pz,
            pourTip,
            cupYaw,
            0,
            sc * 0.85,
            sc * 1.15,
            sc * 0.85,
            PAL.w.hexMid,
            0.96,
          );
          // Dark saucer base (#261F33)
          d.cupsAndSaucers.setInstance(
            d.cupCount + i,
            px,
            py - sc * 0.65,
            pz,
            pourTip * 0.45,
            cupYaw,
            0,
            sc * 1.48,
            sc * 0.20,
            sc * 1.48,
            PAL.w.hexDark,
            0.86,
          );
          // Hot #FFF5E6 (2.5x) crema top & steam glint
          const cremaHdr = lerp(1.55, PAL.w.hdr, Math.max(beats.climax, 1.0 - dispatchU * 0.6));
          d.cremaTops.setInstance(
            i,
            px,
            py + sc * 0.78,
            pz,
            0,
            0,
            0,
            sc * 1.45,
            sc * 1.45,
            sc * 1.45,
            PAL.w.hexCore,
            cremaHdr,
          );
        }

        // Beat 2: Warm cream-lilac saucer dashes ringing exact 500px perimeter
        const dashOp = smoothstep(0, 0.025, t) * (1.0 - smoothstep(0.08, 0.42, t));
        const dashBase = d.cupCount * 2;
        for (let s = 0; s < d.saucerDashCount; s += 1) {
          if (dashOp <= 0.01) {
            d.cupsAndSaucers.setInstance(dashBase + s, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexCore, 0);
            continue;
          }
          const ang = (s / d.saucerDashCount) * TAU + t * 0.55;
          const isEven = (s & 1) === 0;
          d.cupsAndSaucers.setInstance(
            dashBase + s,
            ox + Math.cos(ang) * d.R,
            0.06,
            oz + Math.sin(ang) * d.R,
            0,
            -ang,
            0,
            0.09 * dashOp,
            0.025,
            0.46 * dashOp,
            isEven ? PAL.w.hexCore : PAL.w.hexLilac,
            isEven ? 1.55 : 0.96,
          );
        }
      }

      // Beat 4: Curling warm cream-lilac aroma steam ribbons trailing heels for 2000ms (scrub-safe)
      const ribbonFade = t >= d.holdEnd ? (1.0 - beats.aftermath) : 0;
      const updateAromaTrail = (tr, phaseOff, radMul, yBase) => {
        if (!tr) return;
        if (ribbonFade > 0.01) {
          const curAng = t * 3.8 + phaseOff;
          const curR = 0.65 * radMul;
          const curX = ox + Math.cos(curAng) * curR;
          const curY = yBase + Math.sin(t * 5.2 + phaseOff) * 0.22;
          const curZ = oz + Math.sin(curAng) * curR;
          if (dt === 0 || d.lastT > t || d.lastT < d.holdEnd) {
            const t0 = Math.max(d.holdEnd, t - 0.42);
            const a0 = t0 * 3.8 + phaseOff;
            _vB.set(ox + Math.cos(a0) * curR, yBase + Math.sin(t0 * 5.2 + phaseOff) * 0.22, oz + Math.sin(a0) * curR);
            tr.reset(_vB);
            for (let s = 1; s <= 12; s += 1) {
              const ts = lerp(t0, t, s / 12);
              const as = ts * 3.8 + phaseOff;
              _vB.set(ox + Math.cos(as) * curR, yBase + Math.sin(ts * 5.2 + phaseOff) * 0.22, oz + Math.sin(as) * curR);
              tr.push(_vB, ctx.cameraPos, 0.16);
            }
          } else {
            _vB.set(curX, curY, curZ);
            tr.push(_vB, ctx.cameraPos, 0.16);
          }
          tr.setOpacity(ribbonFade * 0.82);
          tr.setDissolve(beats.aftermath);
          tr.setTime(t);
        } else {
          tr.setVisible(false);
        }
      };

      updateAromaTrail(d.aromaTrailA, 0, 1.0, 0.32);
      updateAromaTrail(d.aromaTrailB, PI, 1.22, 0.56);

      d.lastT = t;
    },
  });

  return true;
}

// ===========================================================================
// E — PLUS ONE (`Curved Refractive Dome/Wall`, VIP Escort Bubble + Orbit)
// ===========================================================================

function spawnEDetachAftermath(k, hx, hz, isHardCcEject) {
  if (isHardCcEject) {
    if (!k.lite) k.lightWorld(hx, 1.15, hz, PAL.e.hexCore, 6.5, 0.20);
    k.spawnEffect({
      dur: 0.44,
      buildupEnd: 0.02,
      telegraphEnd: 0.02,
      holdStart: 0,
      holdEnd: 0.02,
      climaxEnd: 0.12,
      sustainEnd: 0.20,
      hdrPeak: PAL.e.hdr,
      onInit(ctx) {
        // Crisp faceted lavender glass fracture (12 shards) on hard-CC eject
        ctx.burstInstanced('shard', {
          origin: { x: hx, y: 0.95, z: hz },
          count: k.lite ? 8 : 12,
          delay: 0,
          spreadRadius: 0.55,
          speedMin: 2.8,
          speedMax: 6.2,
          upMin: 1.4,
          upMax: 3.6,
          scaleMin: 0.16,
          scaleMax: 0.28,
          life: 0.42,
          drag: 2.2,
          gravity: 8.5,
          colorA: PAL.e.core,
          colorB: PAL.e.mid,
          hdr: 2.1,
        });
      },
    });
    return;
  }

  // Normal / recast step-off: velvet-rope curtain shimmer into 10 seeded lilac motes
  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.18,
    hdrPeak: 1.8,
    onInit(ctx) {
      ctx.burstInstanced('glint', {
        origin: { x: hx, y: 0.82, z: hz },
        count: k.lite ? 6 : 10,
        delay: 0,
        spreadRadius: 0.65,
        speedMin: 0.6,
        speedMax: 1.8,
        upMin: 1.2,
        upMax: 2.6,
        scaleMin: 0.14,
        scaleMax: 0.24,
        life: 0.40,
        drag: 2.4,
        gravity: -0.6,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 1.75,
      });
    },
  });
}

function castE(k, m) {
  if (!k || !m) return false;
  const sid = m.sid != null ? m.sid : null;

  // Handle `attachEnd` (normal step-off, recast, or hard-CC eject)
  if (m.k === 'attachEnd') {
    let rec = sid != null ? activeAttachments.get(sid) : null;
    if (!rec && m.id != null) {
      for (const entry of activeAttachments.values()) {
        if (entry.hostId === m.id) { rec = entry; break; }
      }
    }
    let hx = (fin(m.x) ? m.x : 0) * S;
    let hz = (fin(m.y) ? m.y : 0) * S;
    const hostId = (rec && rec.hostId != null) ? rec.hostId : (m.id != null ? m.id : sid);
    if (hostId != null && k.ent(hostId)) {
      k.socketPos(hostId, 'feet', _vA);
      hx = _vA.x;
      hz = _vA.z;
    } else if (rec) {
      hx = rec.hx;
      hz = rec.hz;
    }
    if (rec) {
      rec.ended = true;
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      if (rec.sid != null && activeAttachments.get(rec.sid) === rec) {
        activeAttachments.delete(rec.sid);
      }
    }
    spawnEDetachAftermath(k, hx, hz, m.why === 'cc');
    return true;
  }

  // Starting E (Plus One) attach
  const hostId = m.id != null ? m.id : (m.tid != null ? m.tid : null);
  const attachSec = Math.max(0.8, (fin(m.ms) ? m.ms : 3500) / 1000);
  const offsetW = Math.max(0.45, (fin(m.offset) ? m.offset : 70) * S); // 0.70 u = 70 px
  const tickSec = Math.max(0.25, (fin(m.tickMs) ? m.tickMs : 500) / 1000); // 0.50 s
  const holdEnd = 0.055; // Beat 1/3a: 55ms badge-scan chime lock
  const climaxEnd = holdEnd + 0.095;
  const sustainEnd = holdEnd + attachSec;
  const totalDur = sustainEnd + 0.40; // +400ms velvet-rope aftermath

  // Resolve initial Aide & host positions
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'chest', _vA);
  } else {
    const me = k.me(m);
    _vA.set(me.x * S, 0.90, me.y * S);
  }
  const ax0 = _vA.x;
  const ay0 = _vA.y;
  const az0 = _vA.z;

  if (hostId != null && k.ent(hostId)) {
    k.socketPos(hostId, 'feet', _vB);
  } else if (fin(m.x, m.y)) {
    _vB.set(m.x * S, 0.04, m.y * S);
  } else {
    _vB.set(ax0, 0.04, az0);
  }
  const hx0 = _vB.x;
  const hz0 = _vB.z;

  // Beat 1: VIP lanyard badge flash + rim pulse
  if (sid != null) {
    k.recoil(sid, 'e', 0.45);
    k.pulseRim(sid, PAL.e.hexMid, 1.3, 0.25);
  }

  // Clean up prior attach record if re-casting
  if (sid != null && activeAttachments.has(sid)) {
    const prev = activeAttachments.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeAttachments.delete(sid);
  }

  const attachRec = { sid, hostId, hx: hx0, hz: hz0, handle: null, ended: false };
  const moteCount = k.lite ? 6 : 10;

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.035,
    telegraphEnd: holdEnd,
    holdStart: 0.015,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.hostId = hostId;
      d.ax0 = ax0;
      d.ay0 = ay0;
      d.az0 = az0;
      d.hx = hx0;
      d.hz = hz0;
      d.offsetW = offsetW;
      d.tickSec = tickSec;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.moteCount = moteCount;
      d.climaxFired = false;
      d.lastTickIdx = -1;
      d.lastT = -1;
      d.seed = (ctx.rng() * 10000) | 0;

      // Beat 2: Crisp lavender VIP-lanyard link bridging Aide -> host (<= 700px)
      d.lanyard = ctx.lightning({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        hdrBoost: 1.9,
        scrollSpeed: 3.2,
      });

      // Beat 3b: 2-frame #FFFFFF (2.6x) VIP-clearance merge ring flash
      d.clearRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        hdrBoost: PAL.e.hdr,
        scrollSpeed: 3.5,
      });
      if (d.clearRing) d.clearRing.setVisible(false);

      // Beat 4: Sleek curved translucent lavender VIP-escort dome with DEPTH_FADE_GLSL floor seam
      d.escortDome = ctx.mesh('dome', 'energyDome', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        fresnelPower: 2.35,
        contactWidth: 0.65,
        hdrBoost: 1.85,
        additive: false,
      });
      if (d.escortDome) d.escortDome.setVisible(false);

      // Beat 1 VIP badge scan -> Beat 4 untargetable glass-lilac escort halo at 70px orbital slot
      d.escortHalo = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 1.35,
      });

      // Beat 4: 500ms concentric lavender heal-tick pulse wave into host chest
      d.healWave = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.core,
        hot: PAL.e.core,
        swirlTwist: 1.4,
        spinSpeed: 1.8,
        radialSpeed: 0.9,
        flowStrength: 0.12,
        serration: 0.12,
        hdrBoost: 1.9,
      });
      if (d.healWave) d.healWave.setVisible(false);

      // Beat 4: Soft +20% MS heel ribbon trailing host
      d.hasteTrail = ctx.trail({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        hdrBoost: 1.55,
        scrollSpeed: 2.4,
      });
      if (d.hasteTrail) {
        _vC.set(hx0, 0.22, hz0);
        d.hasteTrail.reset(_vC);
      }

      // Velvet-rope VIP shimmer motes (orbit meridian during escort, dissolve outward in Beat 5)
      d.motes = ctx.swarmInstanced('glint', {
        mode: 'custom',
        manual: true,
        count: moteCount,
        life: totalDur,
        hdr: 1.9,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Track live host position
      let hx = d.hx;
      let hz = d.hz;
      if (d.hostId != null && k.ent(d.hostId)) {
        k.socketPos(d.hostId, 'feet', _vA);
        hx = _vA.x;
        hz = _vA.z;
        d.hx = hx;
        d.hz = hz;
        attachRec.hx = hx;
        attachRec.hz = hz;
      } else if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'feet', _vA);
        hx = _vA.x;
        hz = _vA.z;
        d.hx = hx;
        d.hz = hz;
        attachRec.hx = hx;
        attachRec.hz = hz;
      }

      // Orbit position at exact 70 px (0.70 u) offset beside host
      const orbAng = t * 1.45 + 0.8;
      let orbX = hx + Math.cos(orbAng) * d.offsetW;
      let orbZ = hz + Math.sin(orbAng) * d.offsetW;
      let orbY = 1.02 + Math.sin(t * 2.8) * 0.08;
      if (t >= d.holdEnd && d.sid != null && d.sid !== d.hostId && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _vB);
        const dxO = _vB.x - hx;
        const dzO = _vB.z - hz;
        if (dxO * dxO + dzO * dzO <= 2.25) {
          orbX = _vB.x;
          orbY = _vB.y;
          orbZ = _vB.z;
        }
      }

      // Beat 2: Lavender VIP lanyard bridge during 0 -> 140ms scan & glide
      if (d.lanyard) {
        const linkFade = 1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.14, t);
        if (linkFade > 0.01) {
          _vA.set(d.ax0, d.ay0, d.az0);
          _vB.set(hx, 0.92, hz);
          _linkOpts.cameraPos = ctx.cameraPos;
          _linkOpts.seed = d.seed + ((t * 16) | 0);
          _linkOpts.jitter = 0.06;
          _linkOpts.widthStart = 0.12 * linkFade;
          _linkOpts.widthEnd = 0.09 * linkFade;
          _linkOpts.archY = 0.45;
          d.lanyard.update(_vA, _vB, _linkOpts);
          d.lanyard.setOpacity(linkFade * 0.92);
          d.lanyard.setHdr(lerp(1.5, PAL.e.hdr, beats.climax));
          d.lanyard.setTime(t);
        } else {
          d.lanyard.setVisible(false);
        }
      }

      // Beat 3b Climax cues at exact 55ms badge-scan completion
      if (t < d.holdEnd) {
        d.climaxFired = false;
        d.lastTickIdx = -1;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.44, 0.18);
        k.lightWorld(hx, 1.30, hz, PAL.e.hexMid, 10.0, 0.25);
        if (d.hostId != null) k.pulseRim(d.hostId, PAL.e.hexCore, 1.35, 0.30);
      }

      // 500ms heal-pulse tick cycle (7 ticks over 3500ms)
      const activeAge = Math.max(0, t - d.holdEnd);
      const tickIdx = t >= d.holdEnd && t < d.sustainEnd ? Math.floor(activeAge / d.tickSec) : -1;
      const tickLocal = t >= d.holdEnd ? (activeAge % d.tickSec) / d.tickSec : 1.0;
      const tickPulse = t >= d.holdEnd && t < d.sustainEnd
        ? Math.pow(Math.max(0, 1.0 - clamp01(tickLocal / 0.42)), 1.7)
        : 0;

      if (tickIdx > d.lastTickIdx && tickIdx >= 0) {
        d.lastTickIdx = tickIdx;
        if (d.hostId != null) k.pulseRim(d.hostId, PAL.e.hexMid, 1.05, 0.22);
        if (d.sid != null && d.sid !== d.hostId) k.pulseRim(d.sid, PAL.e.hexCore, 0.95, 0.22);
      }

      // Beat 3b: 2-frame #FFFFFF (2.6x) VIP-clearance ring flash
      if (d.clearRing) {
        const ringU = clamp01((t - d.holdEnd) / 0.24);
        const ringOp = t >= d.holdEnd ? (1.0 - ringU) * (1.0 - ringU) : 0;
        if (ringOp > 0.01) {
          const rs = lerp(0.45, 1.42, easeOutExpo(ringU));
          d.clearRing.setVisible(true);
          d.clearRing.setPos(hx, 0.90, hz);
          d.clearRing.setRot(HALF_PI, t * 4.5, 0);
          d.clearRing.setScale(rs, rs, rs);
          d.clearRing.setOpacity(ringOp);
          d.clearRing.setHdr(PAL.e.hdr);
          d.clearRing.setTime(t);
        } else {
          d.clearRing.setVisible(false);
        }
      }

      // Beat 4-5: Sleek curved translucent lavender VIP-escort dome enclosing host
      if (d.escortDome) {
        const domeEnter = t >= d.holdEnd ? easeOutBack(clamp01((t - d.holdEnd) / 0.14)) : 0;
        const domeExit = 1.0 - beats.aftermath;
        const domeOp = domeEnter * domeExit;
        if (domeOp > 0.01) {
          const breath = 1.0 + 0.03 * Math.sin(t * 4.0) + 0.06 * tickPulse + 0.18 * beats.aftermath;
          const rad = 1.18 * (0.45 + 0.55 * clamp01(domeEnter)) * breath;
          d.escortDome.setVisible(true);
          d.escortDome.setPos(hx, 0.02, hz);
          d.escortDome.setRot(0, t * 0.45, 0);
          d.escortDome.setScale(rad, rad * 1.18, rad);
          d.escortDome.setOpacity(domeOp * (0.78 + 0.22 * beats.climax));
          d.escortDome.setDissolve(beats.aftermath);
          d.escortDome.setHdr(lerp(1.45, PAL.e.hdr, Math.max(beats.climax, tickPulse * 0.65)));
          d.escortDome.setTime(t);
        } else {
          d.escortDome.setVisible(false);
        }
      }

      // Beat 1 VIP badge scan -> Beat 4 untargetable glass-lilac escort halo at 70px orbit
      if (d.escortHalo) {
        const haloOp = (t < d.holdEnd ? smoothstep(0, 0.02, t) : 1.0) * (1.0 - beats.aftermath);
        if (haloOp > 0.01) {
          d.escortHalo.setVisible(true);
          if (t < d.holdEnd) {
            const sc = lerp(0.62, 0.34, beats.holdDip);
            d.escortHalo.setPos(d.ax0, d.ay0, d.az0);
            d.escortHalo.setRot(0, t * 6.0, 0);
            d.escortHalo.setScale(sc, sc, 1);
          } else {
            const sc = 0.46 + 0.12 * tickPulse;
            d.escortHalo.setPos(orbX, orbY + 0.38, orbZ);
            d.escortHalo.setRot(-HALF_PI, 0, t * 2.2);
            d.escortHalo.setScale(sc, sc, 1);
          }
          d.escortHalo.setOpacity(haloOp * (0.78 + 0.22 * tickPulse));
          d.escortHalo.setTime(t);
        } else {
          d.escortHalo.setVisible(false);
        }
      }

      // Beat 4: 500ms concentric lavender heal wave pulsing from orbit into host chest
      if (d.healWave) {
        if (tickPulse > 0.01) {
          const waveU = clamp01(tickLocal / 0.42);
          const wx = lerp(orbX, hx, easeOutQuad(waveU));
          const wz = lerp(orbZ, hz, easeOutQuad(waveU));
          const rs = lerp(0.32, 1.32, easeOutExpo(waveU));
          d.healWave.setVisible(true);
          d.healWave.setPos(wx, 0.14 + 0.55 * Math.sin(waveU * PI), wz);
          d.healWave.setScale(rs, 1.0, rs);
          d.healWave.setOpacity(tickPulse * 0.85);
          d.healWave.setDissolve(waveU * 0.65);
          d.healWave.setHdr(lerp(1.4, PAL.e.hdr, tickPulse));
          d.healWave.setTime(t);
        } else {
          d.healWave.setVisible(false);
        }
      }

      // Beat 4: Soft +20% MS heel ribbon trailing host (scrub-safe)
      if (d.hasteTrail) {
        const trOp = t >= d.holdEnd ? (1.0 - beats.aftermath) : 0;
        if (trOp > 0.01) {
          const aH = t * 4.2;
          const rH = 0.52;
          const tx = hx + Math.cos(aH) * rH;
          const ty = 0.18 + Math.sin(t * 5.0) * 0.08;
          const tz = hz + Math.sin(aH) * rH;
          if (dt === 0 || d.lastT > t || d.lastT < d.holdEnd) {
            const t0 = Math.max(d.holdEnd, t - 0.36);
            _vC.set(hx + Math.cos(t0 * 4.2) * rH, 0.18, hz + Math.sin(t0 * 4.2) * rH);
            d.hasteTrail.reset(_vC);
            for (let s = 1; s <= 10; s += 1) {
              const ts = lerp(t0, t, s / 10);
              _vC.set(hx + Math.cos(ts * 4.2) * rH, 0.18 + Math.sin(ts * 5.0) * 0.08, hz + Math.sin(ts * 4.2) * rH);
              d.hasteTrail.push(_vC, ctx.cameraPos, 0.14);
            }
          } else {
            _vC.set(tx, ty, tz);
            d.hasteTrail.push(_vC, ctx.cameraPos, 0.14);
          }
          d.hasteTrail.setOpacity(trOp * 0.78);
          d.hasteTrail.setDissolve(beats.aftermath);
          d.hasteTrail.setTime(t);
        } else {
          d.hasteTrail.setVisible(false);
        }
      }

      // Velvet-rope VIP shimmer motes (orbit dome during escort, disperse softly in Beat 5)
      if (d.motes) {
        const afterU = beats.aftermath;
        for (let i = 0; i < d.moteCount; i += 1) {
          const baseAng = (i / d.moteCount) * TAU + hash01(d.seed, i) * 0.6;
          const ang = baseAng + t * (1.2 + 0.5 * hash01(d.seed, i + 20));
          const rad = 1.12 + 0.55 * easeOutQuad(afterU);
          const elev = 0.25 + 1.05 * hash01(d.seed, i + 40) + Math.sin(t * 3.0 + i) * 0.12 + afterU * 0.55;
          const fade = (t >= d.holdEnd ? smoothstep(d.holdEnd, d.holdEnd + 0.12, t) : 0) * (1.0 - smoothstep(0.35, 1.0, afterU));
          const sc = (0.14 + 0.07 * tickPulse) * fade;
          d.motes.setInstance(
            i,
            hx + Math.cos(ang) * rad,
            elev,
            hz + Math.sin(ang) * rad,
            0,
            0,
            0,
            sc,
            sc,
            sc,
            (i & 1) ? PAL.e.hexCore : PAL.e.hexMid,
            (i & 1) ? lerp(1.55, PAL.e.hdr, tickPulse) : 1.15,
          );
        }
      }

      d.lastT = t;
    },
    onDispose() {
      attachRec.ended = true;
      if (sid != null && activeAttachments.get(sid) === attachRec) {
        activeAttachments.delete(sid);
      }
    },
  });

  attachRec.handle = handle;
  if (sid != null) {
    trimMap(activeAttachments);
    activeAttachments.set(sid, attachRec);
  }

  return true;
}

// ===========================================================================
// R — CLEAR YOUR SCHEDULE (`Cresting Wave`, Team Cleanse + 3s Revive Guard)
// ===========================================================================

function spawnStandbyHourglass(k, allyId, wx0, wz0, guardSec) {
  const key = allyId != null ? allyId : `pos:${Math.round(wx0 * 10)},${Math.round(wz0 * 10)}`;
  if (activeReviveGuards.has(key)) {
    const prev = activeReviveGuards.get(key);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeReviveGuards.delete(key);
  }

  const totalDur = guardSec + 0.35; // 3.0s standby + 0.35s gentle evaporation
  const rec = { allyId, wx: wx0, wz: wz0, handle: null };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.08,
    telegraphEnd: 0.08,
    holdStart: 0,
    holdEnd: 0.08,
    climaxEnd: 0.18,
    sustainEnd: guardSec,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.allyId = allyId;
      d.wx = wx0;
      d.wz = wz0;
      d.guardSec = guardSec;

      // Sleek crystalline amethyst standby hourglass (zero solid-mesh pool cost!):
      // 0: upper inverted crystal bulb | 1: lower crystal bulb | 2-3: top/bottom caps | 4-5: side pillars
      d.hourglass = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 6,
        life: totalDur,
        hdr: 1.0,
      });

      // Falling crystalline sand-spark core + standby halo glints
      d.sand = ctx.swarmInstanced('glint', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: totalDur,
        hdr: PAL.r.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      let ax = d.wx;
      let ay = 1.05;
      let az = d.wz;
      let backX = 0;
      let backZ = -0.42;

      if (d.allyId != null && k.ent(d.allyId)) {
        k.socketBasis(d.allyId, 'chest', _vA, _vB);
        ax = _vA.x;
        ay = _vA.y + 0.24;
        az = _vA.z;
        backX = -_vB.x * 0.42;
        backZ = -_vB.z * 0.42;
        d.wx = ax;
        d.wz = az;
        rec.wx = ax;
        rec.wz = az;
      }

      const px = ax + backX;
      const py = ay + Math.sin(t * 3.4) * 0.06 + beats.aftermath * 0.35;
      const pz = az + backZ;
      const appear = easeOutBack(clamp01(t / 0.14));
      const fade = appear * (1.0 - beats.aftermath);
      const uCount = clamp01(t / Math.max(0.1, d.guardSec));
      const spin = t * 1.35;

      if (d.hourglass) {
        if (fade <= 0.01) {
          for (let i = 0; i < 6; i += 1) {
            d.hourglass.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexMid, 0);
          }
        } else {
          const topFill = Math.max(0.18, 1.0 - uCount * 0.72);
          const botFill = 0.22 + uCount * 0.78;
          // 0: Upper crystal bulb (shrinks as 3s standby ticks down)
          d.hourglass.setInstance(0, px, py + 0.16 * fade, pz, PI, spin, 0, 0.36 * topFill * fade, 0.28 * fade, 0.36 * topFill * fade, PAL.r.hexMid, 1.04);
          // 1: Lower crystal bulb (fills over 3s standby)
          d.hourglass.setInstance(1, px, py - 0.16 * fade, pz, 0, spin, 0, 0.36 * botFill * fade, 0.28 * fade, 0.36 * botFill * fade, PAL.r.hexCore, lerp(1.35, 2.2, uCount));
          // 2-3: Top & bottom deep-plum architectural caps
          d.hourglass.setInstance(2, px, py + 0.31 * fade, pz, HALF_PI, spin, 0, 0.46 * fade, 0.09 * fade, 0.46 * fade, PAL.r.hexDark, 0.90);
          d.hourglass.setInstance(3, px, py - 0.31 * fade, pz, HALF_PI, spin, 0, 0.46 * fade, 0.09 * fade, 0.46 * fade, PAL.r.hexDark, 0.90);
          // 4-5: Twin side amethyst struts
          const sx = Math.cos(spin) * 0.18 * fade;
          const sz = Math.sin(spin) * 0.18 * fade;
          d.hourglass.setInstance(4, px + sx, py, pz + sz, 0, spin, 0, 0.06 * fade, 0.60 * fade, 0.06 * fade, PAL.r.hexMid, 1.02);
          d.hourglass.setInstance(5, px - sx, py, pz - sz, 0, spin, 0, 0.06 * fade, 0.60 * fade, 0.06 * fade, PAL.r.hexMid, 1.02);
        }
      }

      if (d.sand) {
        for (let i = 0; i < 4; i += 1) {
          if (fade <= 0.01) {
            d.sand.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexCore, 0);
            continue;
          }
          if (i === 0) {
            // Waist glow spark
            const sc = (0.20 + 0.06 * Math.sin(t * 14.0)) * fade;
            d.sand.setInstance(0, px, py, pz, 0, 0, 0, sc, sc, sc, PAL.r.hexCore, 2.4);
          } else {
            // Falling sand motes from waist into lower bulb
            const drop = ((t * 2.4 + i * 0.33) % 1.0);
            const sc = 0.11 * fade * Math.sin(drop * PI);
            d.sand.setInstance(i, px, py + 0.08 - drop * 0.24, pz, 0, 0, 0, sc, sc, sc, PAL.r.hexCore, 2.0);
          }
        }
      }
    },
    onDispose() {
      if (activeReviveGuards.get(key) === rec) {
        activeReviveGuards.delete(key);
      }
    },
  });

  rec.handle = handle;
  trimMap(activeReviveGuards);
  activeReviveGuards.set(key, rec);
}

function spawnHostSpellShield(k, hostId, hx0, hz0, shieldSec) {
  const totalDur = shieldSec + 0.25;
  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.06,
    telegraphEnd: 0.06,
    holdStart: 0,
    holdEnd: 0.06,
    climaxEnd: 0.16,
    sustainEnd: shieldSec,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.hostId = hostId;
      d.hx = hx0;
      d.hz = hz0;

      // Crisp faceted translucent white-amethyst 1500ms spell-shield visor on attached host
      d.visor = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 1.9,
        contactWidth: 0.55,
        hdrBoost: 2.1,
        additive: false,
      });

      d.crest = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: -1.6,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      let hx = d.hx;
      let hy = 0.95;
      let hz = d.hz;
      if (d.hostId != null && k.ent(d.hostId)) {
        k.socketPos(d.hostId, 'chest', _vA);
        hx = _vA.x;
        hy = _vA.y;
        hz = _vA.z;
        d.hx = hx;
        d.hz = hz;
      }

      const fade = easeOutExpo(clamp01(t / 0.10)) * (1.0 - beats.aftermath);
      if (d.visor) {
        if (fade > 0.01) {
          const sc = 1.08 + 0.05 * Math.sin(t * 5.0) + 0.12 * beats.climax;
          d.visor.setVisible(true);
          d.visor.setPos(hx, hy - 0.15, hz);
          d.visor.setRot(0, -t * 1.1, 0);
          d.visor.setScale(sc, sc * 1.45, sc);
          d.visor.setOpacity(fade * 0.85);
          d.visor.setDissolve(beats.aftermath);
          d.visor.setHdr(lerp(1.65, PAL.r.hdr, beats.climax));
          d.visor.setTime(t);
        } else {
          d.visor.setVisible(false);
        }
      }
      if (d.crest) {
        if (fade > 0.01) {
          d.crest.setVisible(true);
          d.crest.setPos(hx, hy + 0.62, hz);
          d.crest.setRot(-HALF_PI, 0, t * 2.0);
          d.crest.setScale(0.75 * fade, 0.75 * fade, 1);
          d.crest.setOpacity(fade * 0.82);
          d.crest.setTime(t);
        } else {
          d.crest.setVisible(false);
        }
      }
    },
  });
}

function spawnReviveRebootSpire(k, m) {
  const allyId = m.id != null ? m.id : (m.tid != null ? m.tid : (m.sid != null ? m.sid : null));
  let rx = (fin(m.x) ? m.x : 0) * S;
  let rz = (fin(m.y) ? m.y : 0) * S;
  if (allyId != null && k.ent(allyId)) {
    k.socketPos(allyId, 'feet', _vA);
    rx = _vA.x;
    rz = _vA.z;
  }

  // Shatter active standby hourglass on this ally
  if (allyId != null && activeReviveGuards.has(allyId)) {
    const rec = activeReviveGuards.get(allyId);
    if (rec && rec.handle && rec.handle.isAlive()) rec.handle.stop();
    activeReviveGuards.delete(allyId);
  }

  const untargetSec = Math.max(0.5, (fin(m.ms) ? m.ms : 1000) / 1000); // 1000ms untargetable crystal shell
  const totalDur = untargetSec + 0.35;

  if (allyId != null) {
    k.pulseRim(allyId, PAL.r.hexCore, 2.0, 0.55);
  }
  k.bloomPulse(0.55, 0.24);
  resetImpOpts(rx, 1.0, rz, 0.30, PAL.r.mid, PAL.r.core);
  _impOpts.shockwave = 0.26;
  _impOpts.shockDur = 0.26;
  _impOpts.flash = 0.28;
  _impOpts.colorWash = 0.14;
  k.impactPost(_impOpts);
  k.lightWorld(rx, 1.6, rz, PAL.r.hexCore, 13.0, 0.34);

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0,
    holdEnd: 0.02,
    climaxEnd: 0.18,
    sustainEnd: untargetSec,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.allyId = allyId;
      d.rx = rx;
      d.rz = rz;

      // Vertical crystalline reboot spire (#2A1842 / #E1BEE7 / #FFFFFF 3.1x)
      d.spire = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 4.6,
        contactWidth: 0.65,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      if (!k.lite) {
        d.helix = ctx.mesh('beam', 'beamHelix', {
          dark: PAL.r.dark,
          mid: PAL.r.mid,
          core: PAL.r.core,
          scrollSpeed: 5.2,
          contactWidth: 0.50,
          hdrBoost: 2.6,
          additive: true,
        });
      }

      // Translucent 1000ms untargetable crystal shell wrapping rebooted ally
      d.shell = ctx.mesh('dome', 'energyDome', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 2.25,
        additive: false,
      });

      // Crystalline amethyst-white hourglass shatter burst (16 shards)
      ctx.burstInstanced('shard', {
        origin: { x: rx, y: 1.15, z: rz },
        count: k.lite ? 9 : 16,
        delay: 0,
        spreadRadius: 0.35,
        speedMin: 2.6,
        speedMax: 6.4,
        upMin: 1.8,
        upMax: 4.8,
        scaleMin: 0.16,
        scaleMax: 0.30,
        life: 0.68,
        drag: 2.0,
        gravity: 6.5,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: PAL.r.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      let px = d.rx;
      let pz = d.rz;
      if (d.allyId != null && k.ent(d.allyId)) {
        k.socketPos(d.allyId, 'feet', _vA);
        px = _vA.x;
        pz = _vA.z;
        d.rx = px;
        d.rz = pz;
      }

      // Vertical reboot spire erupts sharply and dissolves by 0.65s
      const spireU = clamp01(t / 0.65);
      const spireOp = 1.0 - smoothstep(0.28, 1.0, spireU);
      if (d.spire) {
        if (spireOp > 0.01) {
          const rad = lerp(2.2, 0.75, easeOutQuad(spireU));
          const len = lerp(0.8, 6.2, easeOutExpo(clamp01(t / 0.14)));
          d.spire.setVisible(true);
          d.spire.setPos(px, 0.04, pz);
          d.spire.setRot(-HALF_PI, t * 2.5, 0);
          d.spire.setScale(rad, rad, len);
          d.spire.setOpacity(spireOp);
          d.spire.setDissolve(smoothstep(0.35, 1.0, spireU));
          d.spire.setHdr(lerp(PAL.r.hdr, 1.4, spireU));
          d.spire.setTime(t);
        } else {
          d.spire.setVisible(false);
        }
      }

      if (d.helix) {
        if (spireOp > 0.01) {
          const len = lerp(0.8, 5.4, easeOutExpo(clamp01(t / 0.16)));
          d.helix.setVisible(true);
          d.helix.setPos(px, 0.04, pz);
          d.helix.setRot(-HALF_PI, -t * 4.5, 0);
          d.helix.setScale(1.85, 1.85, len);
          d.helix.setOpacity(spireOp * 0.9);
          d.helix.setDissolve(smoothstep(0.32, 1.0, spireU));
          d.helix.setHdr(2.5);
          d.helix.setTime(t);
        } else {
          d.helix.setVisible(false);
        }
      }

      // Translucent 1000ms untargetable crystal shell
      if (d.shell) {
        const shOp = easeOutExpo(clamp01(t / 0.08)) * (1.0 - beats.aftermath);
        if (shOp > 0.01) {
          const sc = 1.12 + 0.08 * beats.climax + 0.14 * beats.aftermath;
          d.shell.setVisible(true);
          d.shell.setPos(px, 0.02, pz);
          d.shell.setRot(0, t * 0.9, 0);
          d.shell.setScale(sc, sc * 1.24, sc);
          d.shell.setOpacity(shOp * 0.88);
          d.shell.setDissolve(beats.aftermath);
          d.shell.setHdr(lerp(1.7, PAL.r.hdr, beats.climax));
          d.shell.setTime(t);
        } else {
          d.shell.setVisible(false);
        }
      }
    },
  });
}

function castR(k, m) {
  if (!k || !m) return false;
  const sid = m.sid != null ? m.sid : null;

  // Handle `revive` or `untarget` trigger from 3s reviveGuard
  if (m.k === 'revive' || m.k === 'untarget') {
    spawnReviveRebootSpire(k, m);
    return true;
  }

  // Deduplicate simultaneous `buff` + `heal` wire events from the same cast tick
  const now = nowMs();
  const dedupKey = sid != null ? `${sid}:r` : 'anon:r';
  const prevTs = recentSlotCasts.get(dedupKey);
  if (prevTs !== undefined && now - prevTs < 90) {
    return true;
  }
  trimMap(recentSlotCasts);
  recentSlotCasts.set(dedupKey, now);

  // Resolve origin honoring E (Plus One) Host-Cast Forwarding
  resolveCastOrigin(k, sid, m, 'feet', _vA);
  const cx = _vA.x;
  const cz = _vA.z;
  const radSim = fin(m.r) ? m.r : 650;
  const R = Math.max(2.0, radSim * S); // 6.5 u for 650 px
  const durSec = Math.max(1.2, (fin(m.duration) ? m.duration : (fin(m.ms) ? m.ms : 2500)) / 1000); // 2.50 s
  const guardSec = Math.max(1.5, ((m.reviveGuard && m.reviveGuard.ms) || 3000) / 1000); // 3.00 s
  const hostShieldSec = Math.max(0.8, (fin(m.hostSpellShieldMs) ? m.hostSpellShieldMs : 1500) / 1000); // 1.50 s

  const holdEnd = 0.095; // Exact 95ms calendar-clear chime silence
  const climaxEnd = holdEnd + 0.11;
  const sustainEnd = durSec; // 2.50 s
  const totalDur = sustainEnd + 0.95; // 3.45 s (+950ms erased calendar tiles aftermath)

  // Beat 1: Open executive planner wide above head + amethyst rim pulse
  if (sid != null) {
    k.recoil(sid, 'r', 0.60);
    k.pulseRim(sid, PAL.r.hexMid, 1.6, 0.35);
  }

  // Beat 2: Authoritative 650px (6.5 u) perimeter telegraph (0 -> 95ms)
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: cx / S,
      y: cz / S,
      mode: 0,
      a: R,
      ext: R * 1.05,
      color: PAL.r.hexMid,
      delay: holdEnd,
    });
  }

  const allies = collectAlliesInRange(k, m, sid, cx, cz, R);
  const hostId = getAttachedHostId(k, sid, m);
  const crestCount = k.lite ? 2 : 4;
  const tileCount = k.lite ? 12 : 22;

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.055,
    telegraphEnd: 0.080,
    holdStart: 0.035,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.hostId = hostId;
      d.cx = cx;
      d.cz = cz;
      d.R = R;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.guardSec = guardSec;
      d.hostShieldSec = hostShieldSec;
      d.crestCount = crestCount;
      d.allyIds = allies.ids;
      d.allyXs = allies.xs;
      d.allyZs = allies.zs;
      d.allyCount = allies.count;
      d.climaxFired = false;
      d.seed = (ctx.rng() * 10000) | 0;

      // Beat 1: Luminous amethyst bookmark sweeping above head -> Beat 4 cresting wave rim
      d.bookmark = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        hdrBoost: 2.3,
        scrollSpeed: 3.4,
      });

      // Beat 2: Crisp amethyst calendar-grid week perimeter sigil (650px)
      d.calGrid = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 0.35,
      });
      if (d.calGrid) {
        d.calGrid.setPos(cx, 0.05, cz);
        d.calGrid.setRot(-HALF_PI, 0, 0);
      }

      // Beat 4: Sweeping amethyst-white calendar-wipe wave disc with 2-phase curl-flowmap shimmer
      d.wipeWave = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.core,
        hot: PAL.r.core,
        swirlTwist: 1.55,
        spinSpeed: 1.25,
        radialSpeed: 1.05,
        flowStrength: 0.16,
        serration: 0.14,
        hdrBoost: 2.15,
      });
      if (d.wipeWave) d.wipeWave.setVisible(false);

      // Multi-tiered 3D sculpted waveCrest walls grounded with DEPTH_FADE_GLSL
      d.crests = [];
      for (let i = 0; i < crestCount; i += 1) {
        const cMesh = ctx.mesh('solid', 'waveCrest', {
          dark: PAL.r.dark,
          mid: PAL.r.mid,
          core: PAL.r.core,
          fresnelPower: 2.0,
          contactWidth: 0.72,
          hdrBoost: PAL.r.hdr,
        });
        if (cMesh) cMesh.setVisible(false);
        d.crests.push(cMesh);
      }

      // Beat 1: 24 (12 lite) pale calendar-tile sparkles drawn inward during 95ms chime silence
      ctx.swarmInstanced('box', {
        mode: 'suction',
        origin: { x: cx, y: 1.15, z: cz },
        count: k.lite ? 12 : 24,
        delay: 0,
        life: holdEnd + 0.05,
        radius: 2.8,
        height: 1.4,
        speed: 2.8,
        scaleMin: 0.11,
        scaleMax: 0.20,
        aspectX: 1.0,
        aspectY: 0.12,
        aspectZ: 0.80,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 1.85,
      });

      // Beat 5: 22 (12 lite) seeded erased calendar-page tiles drifting upward cleanly
      ctx.burstInstanced('box', {
        origin: { x: cx, y: 0.35, z: cz },
        count: tileCount,
        delay: Math.max(0.8, sustainEnd - 0.15),
        spreadRadius: R * 0.72,
        speedMin: 0.45,
        speedMax: 1.65,
        upMin: 1.1,
        upMax: 2.8,
        scaleMin: 0.16,
        scaleMax: 0.28,
        aspectX: 0.96,
        aspectY: 0.08,
        aspectZ: 0.78,
        life: 1.05,
        drag: 1.9,
        gravity: -0.95,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 1.75,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Beat 3b Climax cues at exact end of 95ms calendar-clear chime silence
      if (t < d.holdEnd) {
        d.climaxFired = false;
      } else if (!d.climaxFired) {
        d.climaxFired = true;
        k.bloomPulse(0.55, 0.28);
        resetImpOpts(d.cx, 1.0, d.cz, 0.38, PAL.r.mid, PAL.r.core);
        _impOpts.shockwave = 0.42;
        _impOpts.shockDur = 0.34;
        _impOpts.colorWash = 0.22;
        _impOpts.flash = 0.34;
        _impOpts.impactFrame = 0.20;
        _impOpts.impactDur = 0.045;
        k.impactPost(_impOpts);
        k.shake(0.11);
        k.lightWorld(d.cx, 1.50, d.cz, PAL.r.hexMid, 15.0, 0.38);

        // Deploy 3000ms crystalline standby hourglass pillars on every ally within 650px
        for (let a = 0; a < d.allyCount; a += 1) {
          const aid = d.allyIds[a];
          spawnStandbyHourglass(k, aid, d.allyXs[a], d.allyZs[a], d.guardSec);
          if (aid != null) k.pulseRim(aid, PAL.r.hexCore, 1.5, 0.40);
        }

        // If Aide is attached via E, grant host the 1500ms faceted spell-shield visor
        if (d.hostId != null) {
          let hx = d.cx;
          let hz = d.cz;
          if (k.ent(d.hostId)) {
            k.socketPos(d.hostId, 'feet', _vA);
            hx = _vA.x;
            hz = _vA.z;
          }
          spawnHostSpellShield(k, d.hostId, hx, hz, d.hostShieldSec);
        }
      }

      // Wave expansion progression from 0.4u -> 6.5u (650px) after 95ms silence
      const waveU = clamp01((t - d.holdEnd) / 0.52);
      const waveRad = lerp(0.45, d.R, easeOutExpo(waveU));
      const sustainFade = 1.0 - beats.aftermath;

      // Beat 2: Calendar-grid week perimeter markers at exact 650px
      if (d.calGrid) {
        const gOp = beats.telegraph * 0.62 + beats.climax * 0.85 + beats.sustain * 0.26 * sustainFade;
        if (gOp > 0.01) {
          const gs = d.R * 2.02 * (1.0 - 0.03 * beats.holdDip);
          d.calGrid.setVisible(true);
          d.calGrid.setPos(d.cx, 0.05, d.cz);
          d.calGrid.setScale(gs, gs, 1);
          d.calGrid.setOpacity(clamp01(gOp));
          d.calGrid.setTime(t);
        } else {
          d.calGrid.setVisible(false);
        }
      }

      // Beat 1 overhead bookmark sweep -> Beat 4 radiant erasing-edge ribbon
      if (d.bookmark) {
        if (t < d.holdEnd) {
          let bx = d.cx;
          let by = 1.65;
          let bz = d.cz;
          if (d.sid != null && k.ent(d.sid)) {
            k.socketPos(d.sid, 'head', _vA);
            bx = _vA.x;
            by = _vA.y + 0.22;
            bz = _vA.z;
          }
          const bs = lerp(0.95, 0.55, beats.holdDip);
          d.bookmark.setVisible(true);
          d.bookmark.setPos(bx, by, bz);
          d.bookmark.setRot(0.24, t * 14.0, 0.18);
          d.bookmark.setScale(bs, 0.85, bs);
          d.bookmark.setOpacity(smoothstep(0, 0.025, t) * 0.92);
          d.bookmark.setDissolve(0);
          d.bookmark.setHdr(2.0);
          d.bookmark.setTime(t);
        } else if (sustainFade > 0.01) {
          const rimOp = (0.95 * (1.0 - 0.45 * smoothstep(0.3, 1.4, t))) * sustainFade;
          d.bookmark.setVisible(true);
          d.bookmark.setPos(d.cx, 0.46 * (1.0 - 0.35 * waveU), d.cz);
          d.bookmark.setRot(0.06, t * 2.2, 0);
          d.bookmark.setScale(waveRad * 0.96, 1.0 + 0.45 * beats.climax, waveRad * 0.96);
          d.bookmark.setOpacity(clamp01(rimOp));
          d.bookmark.setDissolve(beats.aftermath);
          d.bookmark.setHdr(lerp(1.75, PAL.r.hdr, beats.climax));
          d.bookmark.setTime(t);
        } else {
          d.bookmark.setVisible(false);
        }
      }

      // Beat 4: Amethyst-white calendar-wipe vortex floor disc
      if (d.wipeWave) {
        const wOp = t >= d.holdEnd ? (0.88 * (1.0 - 0.40 * smoothstep(0.45, 2.0, t)) * sustainFade) : 0;
        if (wOp > 0.01) {
          d.wipeWave.setVisible(true);
          d.wipeWave.setPos(d.cx, 0.08, d.cz);
          d.wipeWave.setScale(waveRad, 1.0, waveRad);
          d.wipeWave.setOpacity(clamp01(wOp));
          d.wipeWave.setDissolve(beats.aftermath);
          d.wipeWave.setHdr(lerp(1.55, PAL.r.hdr, beats.climax));
          d.wipeWave.setTime(t);
        } else {
          d.wipeWave.setVisible(false);
        }
      }

      // Beat 3-5: Multi-tiered 3D cresting waveCrest walls sweeping to 650px with DEPTH_FADE_GLSL
      const crestLife = clamp01((t - d.holdEnd) / 1.45);
      const crestOp = t >= d.holdEnd
        ? (smoothstep(0, 0.06, crestLife) * (1.0 - smoothstep(0.55, 1.0, crestLife)) * sustainFade)
        : 0;
      for (let i = 0; i < d.crestCount; i += 1) {
        const cMesh = d.crests[i];
        if (!cMesh) continue;
        if (crestOp > 0.01) {
          const ang = (i / d.crestCount) * TAU + t * 0.65;
          const rPos = waveRad * 0.86;
          const wScale = (waveRad * 0.56) * (0.85 + 0.15 * beats.climax);
          const hScale = (1.15 + 0.45 * beats.climax) * (1.0 - 0.35 * crestLife);
          cMesh.setVisible(true);
          cMesh.setPos(d.cx + Math.cos(ang) * rPos, 0.02, d.cz + Math.sin(ang) * rPos);
          cMesh.setRot(0, Math.atan2(Math.cos(ang), Math.sin(ang)), 0);
          cMesh.setScale(wScale, hScale, 1.25);
          cMesh.setOpacity(clamp01(crestOp * 0.92));
          cMesh.setDissolve(Math.max(beats.aftermath, smoothstep(0.45, 1.0, crestLife)));
          cMesh.setHdr(lerp(1.65, PAL.r.hdr, beats.climax));
          cMesh.setTime(t);
        } else {
          cMesh.setVisible(false);
        }
      }
    },
  });

  return true;
}

// ===========================================================================
// EXPORT CONTRACT (`src/three/fx/skills/aide.js`)
// ===========================================================================
export default {
  atk: {
    upgraded: true,
    topology: 'Flocking Swarm',
    speed: 1550,
    fire: fireAtk,
    hit: hitAtk,
  },
  q: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast: castQ,
    land: landQ,
  },
  w: {
    upgraded: true,
    topology: 'Flocking Swarm',
    cast: castW,
    land(k, m, x, y) {
      if (!k) return;
      castW(k, m || { x, y, r: 500, duration: 2000 });
    },
  },
  e: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast: castE,
    land(k, m, x, y) {
      if (!k) return;
      castE(k, m || { x, y, ms: 3500, offset: 70, tickMs: 500 });
    },
  },
  r: {
    upgraded: true,
    topology: 'Cresting Wave',
    cast: castR,
    land(k, m, x, y) {
      if (!k) return;
      castR(k, m || { x, y, r: 650, duration: 2500 });
    },
  },
};

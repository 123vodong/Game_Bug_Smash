/**
 * Three.js AAA 3D VFX Module — Closer (`closer`, "the Sales Rep").
 *
 * Locked Topologies & 3-Value HDR Palettes (selective bloom threshold > 1.05):
 *  - AA (Basic Attack)            : Angular Cone                | #0C302D / #1FB5A8 / #E0FFF9 (2.0x)
 *  - Q  (Pitch, Follow-up, Close) : Fault-Line Rupture          | #0D3330 / #1FB5A8 / #FFFFFF (2.8x)
 *  - W  (Quota Pressure)          : Flocking Swarm              | #382606 / #FFA84D / #FFFCE0 (2.5x)
 *  - E  (Counteroffer)            : Curved Refractive Dome/Wall | #361C12 / #FF9E43 / #FFFFFF (2.5x)
 *  - R  (Quota Season)            : Architectural Drop          | #3B2805 / #FFD23F / #FFFFFF (3.1x)
 *
 * Programmer-office sales motifs: diagonal teal fountain-pen signature slashes,
 * escalating 3-stage sales-funnel floor wedges with skidding presentation slides,
 * orbiting golden commission-bar coins collapsing into an upward-arrow lifesteal swarm,
 * slammed redlined boardroom contract dome, and a quarterly-close briefcase vault drop.
 *
 * Zero per-frame heap allocations, deterministic seeded RNG only (zero Math.random()),
 * and scrubbable analytical evaluation compatible with evaluateAt(t) and reducedMotion.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInCubic,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  easeOutQuad,
  lerp,
  pulseEnvelope,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const DEG32 = (32 * Math.PI) / 180;
const ARC_STD_SPAN = Math.PI * 1.35;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark <= 0.35 / Mid <= 0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#0C302D',
    mid: '#1FB5A8',
    core: '#E0FFF9',
    hexDark: 0x0c302d,
    hexMid: 0x1fb5a8,
    hexCore: 0xe0fff9,
    hdr: 2.0,
  },
  q: {
    dark: '#0D3330',
    mid: '#1FB5A8',
    core: '#FFFFFF',
    hexDark: 0x0d3330,
    hexMid: 0x1fb5a8,
    hexCore: 0xffffff,
    hdr: 2.8,
  },
  w: {
    dark: '#382606',
    mid: '#FFA84D',
    core: '#FFFCE0',
    hexDark: 0x382606,
    hexMid: 0xffa84d,
    hexCore: 0xfffce0,
    hdr: 2.5,
  },
  e: {
    dark: '#361C12',
    mid: '#FF9E43',
    core: '#FFFFFF',
    hexDark: 0x361c12,
    hexMid: 0xff9e43,
    hexCore: 0xffffff,
    hdr: 2.5,
  },
  r: {
    dark: '#3B2805',
    mid: '#FFD23F',
    core: '#FFFFFF',
    hexDark: 0x3b2805,
    hexMid: 0xffd23f,
    hexCore: 0xffffff,
    hdr: 3.1,
  },
  heal: {
    dark: '#0C302D',
    mid: '#3CE6A8',
    core: '#FFFCE0',
    hexMid: 0x3ce6a8,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Buffers (NEVER allocate inside onUpdate)
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _impWorld = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const _orig = { x: 0, y: 0, z: 0 };
const _targ = { x: 0, y: 0, z: 0 };
const _dir = { x: 0, y: 0, z: 1 };

function hash01(seed, idx) {
  let h = (seed ^ Math.imul(idx + 1, 2654435761)) | 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const _impOpts = {
  worldPos: _impWorld,
  dur: 0.32,
  washA: PAL.q.dark,
  washB: PAL.q.mid,
  shockwave: 0,
  shockDur: 0.3,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.06,
  impactMode: 1,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

function resetImpOpts(wx, wy, wz) {
  _impWorld.set(wx, wy, wz);
  _impOpts.worldPos = _impWorld;
  _impOpts.dur = 0.32;
  _impOpts.washA = PAL.q.dark;
  _impOpts.washB = PAL.q.mid;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.3;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.06;
  _impOpts.impactMode = 1;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

function setOrig(x, y, z) {
  _orig.x = x;
  _orig.y = y;
  _orig.z = z;
  return _orig;
}

function setTarg(x, y, z) {
  _targ.x = x;
  _targ.y = y;
  _targ.z = z;
  return _targ;
}

function setDir(x, y, z) {
  _dir.x = x;
  _dir.y = y;
  _dir.z = z;
  return _dir;
}

function setMeshQuatYXZ(handle, rx, ry, rz) {
  if (!handle || !handle.mesh) return;
  _euler.set(rx, ry, rz, 'YXZ');
  handle.mesh.quaternion.setFromEuler(_euler);
}

// ---------------------------------------------------------------------------
// Bounded Per-Caster State Maps (Zero Unbounded Growth)
// ---------------------------------------------------------------------------
const MAX_TRACKED = 12;
const atkParity = new Map();       // sid -> 0 | 1 alternating +-32 deg pen stroke
const leadCache = new Map();       // sid -> last observed lead count (0..5)
const qChainState = new Map();     // sid -> { step, untilMs, pipHandle }
const activeShields = new Map();   // sid -> effectHandle
const activeWAuras = new Map();    // sid -> effectHandle
const lastQResetMs = new Map();    // sid -> ms debounce

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function trimMap(map) {
  if (map.size <= MAX_TRACKED) return;
  const firstKey = map.keys().next().value;
  if (firstKey !== undefined) map.delete(firstKey);
}

function readTagInt(k, sid, key) {
  if (sid == null || typeof k.kitTags !== 'function') return -1;
  const raw = k.kitTags(sid)[key];
  if (raw === undefined || raw === null) return -1;
  const parsed = Number(raw);
  return fin(parsed) ? Math.round(parsed) : -1;
}

function syncLeads(k, sid, explicitCount) {
  if (sid == null) return fin(explicitCount) ? Math.max(0, Math.min(5, Math.round(explicitCount))) : 0;
  const tagVal = readTagInt(k, sid, 'leads');
  if (tagVal >= 0) {
    const clamped = Math.max(0, Math.min(5, tagVal));
    leadCache.set(sid, clamped);
    trimMap(leadCache);
    return clamped;
  }
  if (fin(explicitCount)) {
    const clamped = Math.max(0, Math.min(5, Math.round(explicitCount)));
    leadCache.set(sid, clamped);
    trimMap(leadCache);
    return clamped;
  }
  return leadCache.get(sid) || 0;
}

function resolveSpentLeads(k, m, fallbackDefault) {
  const sid = m && m.sid;
  const explicit = fin(m && m.leads)
    ? m.leads
    : (fin(m && m.spent) ? m.spent : (fin(m && m.n) ? m.n : NaN));
  if (fin(explicit)) {
    if (explicit <= 0) return 0;
    return Math.max(1, Math.min(5, Math.round(explicit)));
  }
  // Infer from scaled R radius (300 * (1 + 0.04 * leads) = 312..360 px)
  if (m && m.slot === 'r' && fin(m.r) && m.r > 304) {
    const inferred = Math.round(((m.r / 300) - 1.0) / 0.04);
    if (inferred >= 1 && inferred <= 5) return inferred;
  }
  const tagVal = readTagInt(k, sid, 'leads');
  if (tagVal > 0) return Math.min(5, tagVal);
  const cached = sid != null ? leadCache.get(sid) : 0;
  if (cached > 0) return Math.min(5, cached);
  return fallbackDefault;
}

function resolveQStep(k, m) {
  const sid = m && m.sid;
  if (fin(m && m.step) && m.step >= 1 && m.step <= 3) {
    return Math.round(m.step);
  }
  const tagStep = readTagInt(k, sid, 'dashchain');
  if (tagStep >= 1 && tagStep <= 3) {
    return tagStep;
  }
  // Infer step 3 from extended 340 px dash distance when no explicit step field exists
  if (fin(m && m.x0, m && m.y0, m && m.x1, m && m.y1)) {
    const dist = Math.hypot(m.x1 - m.x0, m.y1 - m.y0);
    if (dist >= 305) return 3;
  }
  const tNow = nowMs();
  const prev = sid != null ? qChainState.get(sid) : null;
  if (prev && tNow < prev.untilMs) {
    return prev.step >= 3 ? 1 : prev.step + 1;
  }
  return 1;
}

function recordQStep(sid, step) {
  if (sid == null) return;
  const existing = qChainState.get(sid);
  if (existing && existing.pipHandle && existing.pipHandle.isAlive()) {
    existing.pipHandle.stop();
  }
  if (step >= 3) {
    qChainState.delete(sid);
    return;
  }
  qChainState.set(sid, { step, untilMs: nowMs() + 2500, pipHandle: null });
  trimMap(qChainState);
}

/**
 * Analytically populates a pooled ribbon trail along a diagonal fountain-pen curve
 * so live playback and scrubbed evaluateAt(t) produce identical calligraphic sweeps.
 */
function populateDiagonalSlashTrail(
  trail,
  cx,
  cy,
  cz,
  ang,
  radius,
  tiltSign,
  uStart,
  uEnd,
  width,
  camPos,
  steps,
) {
  if (!trail) return;
  if (uEnd <= uStart + 0.01) {
    trail.setVisible(false);
    return;
  }
  const fwdX = Math.cos(ang);
  const fwdZ = Math.sin(ang);
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const sweepSpan = 1.65; // ~95 deg brisk diagonal stroke

  for (let i = 0; i <= steps; i += 1) {
    const frac = i / steps;
    const u = lerp(uStart, uEnd, frac);
    const sweep = (-0.52 + u * 1.04) * sweepSpan * tiltSign;
    const cs = Math.cos(sweep);
    const sn = Math.sin(sweep);
    const localR = radius * (0.86 + 0.22 * Math.sin(u * Math.PI));
    const dx = (fwdX * cs + rightX * sn) * localR;
    const dz = (fwdZ * cs + rightZ * sn) * localR;
    const dy = (u - 0.5) * 0.72 * tiltSign + Math.sin(u * Math.PI) * 0.14;
    _v2.set(cx + dx, cy + dy, cz + dz);
    if (i === 0) trail.reset(_v2);
    else trail.push(_v2, camPos, width * (0.45 + 0.55 * Math.sin(frac * Math.PI)));
  }
}

/**
 * Analytically populates a pooled ribbon trail along a linear sales-funnel dash rail.
 */
function populateDashRailTrail(trail, x0, y0, z0, x1, y1, z1, uStart, uEnd, width, camPos, steps) {
  if (!trail) return;
  if (uEnd <= uStart + 0.01) {
    trail.setVisible(false);
    return;
  }
  for (let i = 0; i <= steps; i += 1) {
    const frac = i / steps;
    const u = lerp(uStart, uEnd, frac);
    const arch = Math.sin(u * Math.PI) * 0.16;
    _v2.set(lerp(x0, x1, u), lerp(y0, y1, u) + arch, lerp(z0, z1, u));
    if (i === 0) trail.reset(_v2);
    else trail.push(_v2, camPos, width * (0.35 + 0.65 * frac));
  }
}

// ---------------------------------------------------------------------------
// Shared Signature Sub-Effects (Lead Coin Gain, Lifesteal Siphon, Q-Reset Glint)
// ---------------------------------------------------------------------------
function spawnLeadGainAndSiphon(k, casterSid, hitPos, isChampion) {
  if (!k.vfxPool || casterSid == null) return;
  const hx = hitPos.x;
  const hy = Math.max(0.55, hitPos.y);
  const hz = hitPos.z;
  const isLite = !!k.lite;

  k.socketPos(casterSid, 'chest', _v0);
  const cx = _v0.x;
  const cy = _v0.y;
  const cz = _v0.z;

  if (isChampion) {
    const prev = syncLeads(k, casterSid);
    const nextLeads = Math.min(5, prev + 1);
    leadCache.set(casterSid, nextLeads);
    trimMap(leadCache);
    if (nextLeads >= 5) {
      k.pulseRim(casterSid, PAL.r.hexMid, 1.15, 0.24);
    }
  }

  k.spawnEffect({
    dur: 0.44,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.34,
    hdrPeak: 2.1,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = casterSid;
      d.cx = cx;
      d.cy = cy;
      d.cz = cz;
      // Teal-emerald lifesteal droplet arcing back to Closer's chest
      d.siphon = ctx.swarmInstanced('glint', {
        mode: 'arc',
        origin: setOrig(hx, hy, hz),
        target: setTarg(cx, cy, cz),
        count: isLite ? 2 : 4,
        life: 0.38,
        height: 0.65,
        spread: 0.32,
        scaleMin: 0.11,
        scaleMax: 0.19,
        colorA: PAL.aa.mid,
        colorB: PAL.aa.core,
        hdr: 1.95,
      });
      // Golden commission-bar lead coin jumping into Closer's orbiting lead ring on champion hit
      if (isChampion) {
        d.leadCoin = ctx.swarmInstanced('shard', {
          mode: 'arc',
          origin: setOrig(hx, hy + 0.12, hz),
          target: setTarg(cx, cy + 0.18, cz),
          count: isLite ? 1 : 2,
          life: 0.40,
          height: 0.95,
          spread: 0.22,
          scaleMin: 0.16,
          scaleMax: 0.22,
          aspectX: 1.25,
          aspectY: 0.35,
          aspectZ: 1.25,
          colorA: PAL.w.mid,
          colorB: PAL.w.core,
          hdr: 2.25,
        });
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'chest', _v0);
        if (d.siphon) d.siphon.setTarget(_v0.x, _v0.y, _v0.z);
        if (d.leadCoin) d.leadCoin.setTarget(_v0.x, _v0.y + 0.16, _v0.z);
      }
    },
  });
}

function spawnQResetGlint(k, sid) {
  if (!k.vfxPool || sid == null) return;
  const tNow = nowMs();
  const last = lastQResetMs.get(sid) || 0;
  if (tNow - last < 180) return;
  lastQResetMs.set(sid, tNow);
  trimMap(lastQResetMs);

  k.pulseRim(sid, PAL.q.hexMid, 1.5, 0.32);

  k.spawnEffect({
    dur: 0.52,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.14,
    sustainEnd: 0.36,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      k.socketPos(sid, 'weapon_tip', _v0);
      d.ring = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        hdrBoost: 2.4,
        scrollSpeed: 4.0,
      });
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.aa.core,
        core: PAL.q.core,
        spinDir: 1.5,
      });
      d.sparks = ctx.burstInstanced('glint', {
        origin: setOrig(_v0.x, _v0.y, _v0.z),
        count: k.lite ? 4 : 8,
        speedMin: 1.2,
        speedMax: 3.4,
        upMin: 0.6,
        upMax: 2.0,
        life: 0.36,
        scaleMin: 0.10,
        scaleMax: 0.22,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.4,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      k.socketPos(d.sid, 'weapon_tip', _v0);
      const env = (beats.climax + beats.sustain * 0.7) * (1.0 - beats.aftermath);
      if (d.ring) {
        const s = 0.28 + easeOutExpo(beats.progress) * 0.68;
        d.ring.setPos(_v0.x, _v0.y, _v0.z);
        d.ring.setRot(HALF_PI, t * 8.0, 0);
        d.ring.setScale(s);
        d.ring.setOpacity(env * 0.95);
        d.ring.setDissolve(beats.aftermath * 0.9);
        d.ring.setHdr(beats.hdrMul);
        d.ring.setTime(t);
      }
      if (d.sigil) {
        const s = 0.45 + easeOutCubic(beats.progress) * 0.65;
        d.sigil.setPos(_v0.x, _v0.y, _v0.z);
        d.sigil.setRot(-HALF_PI, 0, t * 5.0);
        d.sigil.setScale(s);
        d.sigil.setOpacity(env * 0.85);
        d.sigil.setTime(t);
      }
    },
  });
}

function spawnQuotaHealRibbons(k, sid) {
  if (!k.vfxPool || sid == null) return;
  const isLite = !!k.lite;
  k.socketPos(sid, 'chest', _v0);

  k.spawnEffect({
    dur: 0.82,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.16,
    sustainEnd: 0.58,
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.ribbon = ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL.heal.dark,
        mid: PAL.heal.mid,
        core: PAL.heal.core,
        hdrBoost: 1.9,
        scrollSpeed: 3.4,
      });
      d.motes = ctx.swarmInstanced('glint', {
        mode: 'vortex',
        origin: setOrig(_v0.x, 0.25, _v0.z),
        target: setTarg(_v0.x, 1.85, _v0.z),
        count: isLite ? 6 : 12,
        life: 0.76,
        radius: 0.68,
        height: 1.55,
        speed: 3.2,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.heal.mid,
        colorB: PAL.r.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      k.socketPos(d.sid, 'feet', _v0);
      if (d.motes) {
        d.motes.setOrigin(_v0.x, 0.22, _v0.z);
        d.motes.setTarget(_v0.x, 1.85, _v0.z);
      }
      if (d.ribbon) {
        const env = (beats.sustain + beats.climax * 0.45) * (1.0 - beats.aftermath);
        d.ribbon.setPos(_v0.x, 0.35 + beats.progress * 1.15, _v0.z);
        d.ribbon.setRot(0.28, t * 7.5, 0.18);
        d.ribbon.setScale(0.74 - beats.progress * 0.14);
        d.ribbon.setOpacity(env * 0.88);
        d.ribbon.setDissolve(beats.aftermath * 0.9);
        d.ribbon.setHdr(beats.hdrMul);
        d.ribbon.setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 1. Basic Attack (AA) — Fountain-Pen Signature Slash (Angular Cone)
// ---------------------------------------------------------------------------
function fireAA(k, a, fromPos, toPos) {
  if (!k.vfxPool) return;
  const sid = a && a.f;
  const isLite = !!k.lite;

  const prevParity = sid != null ? (atkParity.get(sid) || 0) : 0;
  const tiltSign = prevParity === 0 ? 1 : -1;
  if (sid != null) {
    atkParity.set(sid, prevParity ^ 1);
    trimMap(atkParity);
  }

  // Beat 1 anticipation recoil & sleek teal rim pulse
  k.recoil(sid, 'atk', 0.35);
  k.pulseRim(sid, PAL.aa.hexMid, 0.85, 0.18);

  const fx = fromPos.x;
  const fy = Math.max(0.72, fromPos.y);
  const fz = fromPos.z;
  const tx = toPos.x;
  const tz = toPos.z;
  const dx = tx - fx;
  const dz = tz - fz;
  const len = Math.hypot(dx, dz);
  const nx = len > 1e-4 ? dx / len : 1;
  const nz = len > 1e-4 ? dz / len : 0;
  const ang = Math.atan2(nz, nx);
  const rotZ = Math.atan2(nx, nz);

  k.socketPos(sid, 'chest', _v0);
  const ox = _v0.x;
  const oy = Math.max(0.76, fy);
  const oz = _v0.z;
  const reach = 1.25; // Exact 125 px melee reach

  k.spawnEffect({
    dur: 0.38,
    buildupEnd: 0.055,
    telegraphEnd: 0.055,
    holdStart: 0.055,
    holdEnd: 0.085, // 30ms crisp pen-flourish hold
    climaxEnd: 0.165,
    sustainEnd: 0.25,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.ox = ox;
      d.oy = oy;
      d.oz = oz;
      d.fx = fx;
      d.fy = fy;
      d.fz = fz;
      d.ang = ang;
      d.rotZ = rotZ;
      d.tiltSign = tiltSign;

      // Crisp nib glint during 30ms flourish hold
      d.nib = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        hdrBoost: 1.9,
        scrollSpeed: 5.0,
      });

      // Dark calligraphic ink-shadow base (keeps razor silhouette with Bloom OFF)
      d.inkDark = ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL.aa.dark,
        mid: PAL.aa.dark,
        core: PAL.aa.mid,
        additive: false,
        hdrBoost: 0.92,
        scrollSpeed: 3.2,
      });

      // Saturated teal + 2.0x wet-ink core signature ribbon
      d.inkHot = ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        additive: true,
        hdrBoost: PAL.aa.hdr,
        scrollSpeed: 4.8,
      });

      // Progressive fountain-pen curve trail (scrubbable)
      d.trail = ctx.trail({
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        hdrBoost: 1.85,
        scrollSpeed: 4.0,
      });

      // 4 trailing teal-white ink droplets
      d.droplets = ctx.burstInstanced('shard', {
        origin: setOrig(ox + nx * 0.95, oy, oz + nz * 0.95),
        dir: setDir(nx, 0.25, nz),
        coneSpread: 1.05,
        count: isLite ? 3 : 4,
        delay: 0.095,
        life: 0.26,
        speedMin: 1.8,
        speedMax: 4.2,
        upMin: 0.4,
        upMax: 1.6,
        drag: 3.2,
        gravity: 6.5,
        scaleMin: 0.08,
        scaleMax: 0.16,
        aspectX: 0.65,
        aspectY: 1.5,
        aspectZ: 0.5,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: 1.85,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'chest', _v0);
        d.ox = _v0.x;
        d.oy = Math.max(0.76, _v0.y);
        d.oz = _v0.z;
        k.socketPos(d.sid, 'weapon_tip', _v1);
        d.fx = _v1.x;
        d.fy = _v1.y;
        d.fz = _v1.z;
      }

      // Beat 1: Nib glint pulls back and sharpens during 30ms flourish hold
      if (d.nib) {
        const holdEnv = beats.anticipation * 0.75 + beats.holdDip * 1.15;
        d.nib.setVisible(t < 0.14);
        d.nib.setPos(d.fx, d.fy, d.fz);
        d.nib.setRot(0, d.rotZ, d.tiltSign * DEG32);
        d.nib.setScale(0.14 + (1.0 - beats.holdDip * 0.35) * 0.18);
        d.nib.setOpacity(clamp01(holdEnv) * (1.0 - smoothstep(0.085, 0.13, t)));
        d.nib.setHdr(lerp(1.3, 2.0, beats.holdDip));
        d.nib.setTime(t);
      }

      // Beat 2-5: Diagonal calligraphic signature slash (+-32 deg)
      const slashU = remap(t, 0.085, 0.165);
      const slashActive = t >= 0.08;
      const swingSweep = lerp(-0.55, 0.55, easeOutExpo(slashU)) * d.tiltSign;
      const baseRy = ARC_STD_SPAN * 0.5 - d.ang + swingSweep;
      const slashFade = slashActive
        ? smoothstep(0.08, 0.10, t) * (1.0 - beats.aftermath)
        : 0;
      const slashScale = reach * (0.72 + 0.32 * easeOutExpo(slashU));

      if (d.inkDark) {
        d.inkDark.setVisible(slashActive && slashFade > 0.01);
        d.inkDark.setPos(d.ox, d.oy - 0.03, d.oz);
        setMeshQuatYXZ(d.inkDark, d.tiltSign * DEG32, baseRy, 0);
        d.inkDark.setScale(slashScale, 1.05, slashScale);
        d.inkDark.setOpacity(slashFade * 0.82);
        d.inkDark.setDissolve(beats.aftermath * 0.95);
        d.inkDark.setTime(t);
      }

      if (d.inkHot) {
        d.inkHot.setVisible(slashActive && slashFade > 0.01);
        d.inkHot.setPos(d.ox, d.oy, d.oz);
        setMeshQuatYXZ(d.inkHot, d.tiltSign * DEG32, baseRy, 0);
        d.inkHot.setScale(slashScale * 1.03, 0.95, slashScale * 1.03);
        d.inkHot.setOpacity(slashFade * (0.75 + 0.35 * beats.climax));
        d.inkHot.setDissolve(beats.aftermath * 0.95);
        d.inkHot.setHdr(lerp(1.25, PAL.aa.hdr, beats.climax));
        d.inkHot.setTime(t);
      }

      if (d.trail) {
        const uEnd = easeOutCubic(remap(t, 0.085, 0.19));
        const uStart = easeInQuad(remap(t, 0.14, 0.34));
        populateDiagonalSlashTrail(
          d.trail,
          d.ox,
          d.oy,
          d.oz,
          d.ang,
          reach * 0.96,
          d.tiltSign,
          uStart,
          uEnd,
          0.22,
          ctx.cameraPos,
          isLite ? 9 : 14,
        );
        d.trail.setOpacity(slashFade * 0.9);
        d.trail.setDissolve(beats.aftermath * 0.85);
        d.trail.setHdr(beats.hdrMul);
        d.trail.setTime(t);
      }
    },
  });
}

function hitAA(k, a, hitPos) {
  if (!k.vfxPool) return;
  const sid = a && a.f;
  const tid = a && a.t;
  const targetEnt = tid != null && typeof k.ent === 'function' ? k.ent(tid) : null;
  const isChamp = !!(targetEnt && targetEnt.champ);
  const hx = hitPos.x;
  const hy = Math.max(0.55, hitPos.y);
  const hz = hitPos.z;
  const isLite = !!k.lite;

  k.lightWorld(hx, hy + 0.25, hz, PAL.aa.hexMid, isChamp ? 6.2 : 4.2, 0.14);

  k.spawnEffect({
    dur: 0.28,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.085,
    sustainEnd: 0.18,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.glint = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        hdrBoost: PAL.aa.hdr,
        scrollSpeed: 5.5,
      });
      d.sparks = ctx.burstInstanced('glint', {
        origin: setOrig(hx, hy, hz),
        count: isLite ? 4 : (isChamp ? 8 : 5),
        speedMin: 1.6,
        speedMax: 4.5,
        upMin: 0.5,
        upMax: 2.2,
        drag: 3.6,
        gravity: 2.4,
        life: 0.24,
        scaleMin: 0.10,
        scaleMax: 0.22,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.glint) {
        const s = 0.22 + easeOutExpo(beats.progress) * 0.48;
        const env = (beats.climax + beats.sustain * 0.45) * (1.0 - beats.aftermath);
        d.glint.setPos(hx, hy, hz);
        d.glint.setRot(0.4, t * 10.0, 0.6);
        d.glint.setScale(s);
        d.glint.setOpacity(env);
        d.glint.setDissolve(beats.aftermath * 0.9);
        d.glint.setHdr(beats.hdrMul);
        d.glint.setTime(t);
      }
    },
  });

  if (sid != null) {
    spawnLeadGainAndSiphon(k, sid, hitPos, isChamp);
  }
}

// ---------------------------------------------------------------------------
// 2. Q — Pitch, Follow-up, Close (Fault-Line Rupture, 3-Step dashChain)
// ---------------------------------------------------------------------------
function spawnQRecastRing(k, sid, step) {
  if (!k.vfxPool || sid == null || step >= 3) return;
  const entry = qChainState.get(sid);
  if (!entry) return;

  k.socketPos(sid, 'feet', _v0);
  const handle = k.spawnEffect({
    dur: 2.5,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.14,
    sustainEnd: 2.25,
    hdrPeak: 1.5,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.step = step;
      // 3-segment teal step ticks hugging Closer's feet (1/3 or 2/3 lit)
      d.ticks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 3,
        life: 2.5,
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.ticks) return;
      k.socketPos(d.sid, 'feet', _v0);
      const fade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(2.25, 2.5, t));
      const baseAng = t * 1.1;
      for (let i = 0; i < 3; i += 1) {
        const a = baseAng + (i * TWO_PI) / 3;
        const lit = i < d.step;
        const r = 0.72;
        const px = _v0.x + Math.cos(a) * r;
        const pz = _v0.z + Math.sin(a) * r;
        const scl = fade * (lit ? 0.22 : 0.12);
        d.ticks.setInstance(
          i,
          px,
          0.06,
          pz,
          0,
          -a + HALF_PI,
          0,
          scl * 1.6,
          scl * 0.16,
          scl * 0.45,
          lit ? PAL.q.hexCore : PAL.q.hexDark,
          lit ? 1.8 : 0.75,
        );
      }
    },
  });
  entry.pipHandle = handle;
}

function spawnQRuptureLand(k, sid, xSim, ySim, step, dirX, dirZ) {
  if (!k.vfxPool) return;
  const wx = xSim * S;
  const wz = ySim * S;
  const isStep3 = step >= 3;
  const hitR = isStep3 ? 1.10 : 0.90;
  const rotZ = Math.atan2(dirX, dirZ);
  const isLite = !!k.lite;

  if (isStep3) {
    resetImpOpts(wx, 0.45, wz);
    _impOpts.dur = 0.36;
    _impOpts.washA = PAL.q.dark;
    _impOpts.washB = PAL.q.mid;
    _impOpts.shockwave = 0.34;
    _impOpts.shockDur = 0.32;
    _impOpts.flash = 0.22;
    _impOpts.chroma = 0.0045;
    _impOpts.impactFrame = 0.28;
    _impOpts.impactDur = 0.05;
    _impOpts.impactMode = 1;
    k.impactPost(_impOpts);
    k.bloomPulse(0.48, 0.18);
    k.shake(0.11);
    k.lightWorld(wx, 1.0, wz, PAL.q.hexMid, 12.0, 0.34);
  } else {
    k.lightWorld(wx, 0.75, wz, PAL.q.hexMid, 7.2, 0.20);
    k.shake(0.035);
  }

  k.spawnEffect({
    dur: isStep3 ? 0.88 : 0.50,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: isStep3 ? 0.14 : 0.10,
    sustainEnd: isStep3 ? 0.58 : 0.30,
    hdrPeak: isStep3 ? PAL.q.hdr : 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.hitR = hitR;
      d.rotZ = rotZ;
      d.isStep3 = isStep3;

      // Ground fault seam ring (DEPTH_FADE_GLSL + flowmap erosion)
      d.seam = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.aa.core,
        hot: PAL.q.core,
        additive: false,
        swirlTwist: isStep3 ? 2.4 : 1.4,
        spinSpeed: isStep3 ? 2.2 : 1.5,
        hdrBoost: isStep3 ? 1.8 : 1.35,
      });

      // Erupted obsidian fault slab ridge
      d.slabMain = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        additive: false,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: isStep3 ? 2.4 : 1.7,
      });

      if (isStep3) {
        // Rising 3D angled hockey-wedge presentation-chart ramp (650ms airborne knockup silhouette)
        d.wedge = ctx.mesh('solid', 'coneWedge', {
          dark: PAL.q.dark,
          mid: PAL.q.mid,
          core: PAL.q.core,
          additive: false,
          fresnelPower: 1.8,
          contactWidth: 0.5,
          hdrBoost: PAL.q.hdr,
        });

        // 2-frame teal-white climax flash dome
        d.flashDome = ctx.mesh('dome', 'domeHalf', {
          base: PAL.q.dark,
          rim: PAL.q.mid,
          hot: PAL.q.core,
          additive: true,
          fresnelPower: 1.8,
          contactWidth: 0.65,
          hdrBoost: PAL.q.hdr,
        });

        // Rising presentation-chart beveled debris chunks around airborne target
        d.liftDebris = ctx.burstInstanced('debris', {
          origin: setOrig(wx, 0.15, wz),
          spreadRadius: 0.55,
          count: isLite ? 6 : 10,
          speedMin: 1.2,
          speedMax: 3.4,
          upMin: 3.8,
          upMax: 6.4,
          drag: 1.6,
          gravity: 9.2,
          floorClamp: true,
          life: 0.72,
          scaleMin: 0.16,
          scaleMax: 0.30,
          colorA: PAL.q.mid,
          colorB: PAL.q.dark,
          hdr: 1.45,
        });
      }

      // Skidding presentation-slide cards sliding flat along floor with friction drag
      d.slides = ctx.burstInstanced('box', {
        origin: setOrig(wx, 0.08, wz),
        spreadRadius: 0.35,
        count: isStep3 ? (isLite ? 8 : 12) : (isLite ? 4 : 6),
        speedMin: 2.2,
        speedMax: isStep3 ? 5.6 : 3.8,
        upMin: 0.35,
        upMax: isStep3 ? 1.25 : 0.75,
        drag: 3.5,
        gravity: 7.8,
        floorClamp: true,
        life: isStep3 ? 0.82 : 0.44,
        scaleMin: 0.18,
        scaleMax: 0.30,
        aspectX: 1.4,
        aspectY: 0.08,
        aspectZ: 1.0,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 1.75,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const pop = easeOutBack(clamp01(t / (d.isStep3 ? 0.14 : 0.10)));
      const fade = 1.0 - beats.aftermath;

      if (d.seam) {
        const sr = d.hitR * (0.42 + 0.62 * easeOutExpo(clamp01(t / 0.18)));
        d.seam.setPos(d.wx, 0.045, d.wz);
        d.seam.setScale(sr, 1.0, sr);
        d.seam.setOpacity((beats.sustain + beats.climax * 0.4) * 0.88);
        d.seam.setDissolve(beats.aftermath * 0.95);
        d.seam.setHdr(lerp(1.1, d.isStep3 ? 2.4 : 1.7, beats.climax));
        d.seam.setTime(t);
      }

      if (d.slabMain) {
        const hScl = (d.isStep3 ? 1.35 : 0.65) * pop * (1.0 - beats.aftermath * 0.45);
        d.slabMain.setPos(d.wx - Math.sin(d.rotZ) * d.hitR * 0.45, 0.02, d.wz - Math.cos(d.rotZ) * d.hitR * 0.45);
        d.slabMain.setRot(0, d.rotZ, 0);
        d.slabMain.setScale(d.isStep3 ? 1.55 : 0.95, Math.max(0.05, hScl), d.hitR * 1.15);
        d.slabMain.setOpacity(fade * 0.95);
        d.slabMain.setDissolve(beats.aftermath);
        d.slabMain.setHdr(lerp(1.25, d.isStep3 ? PAL.q.hdr : 2.1, beats.climax));
        d.slabMain.setTime(t);
      }

      if (d.wedge) {
        // Angled upward hockey-wedge ramp peaking for the 650ms airborne window
        const rise = easeOutExpo(clamp01(t / 0.16));
        const pitch = lerp(-0.15, -0.58, rise);
        d.wedge.setPos(d.wx - Math.sin(d.rotZ) * 0.35, 0.04, d.wz - Math.cos(d.rotZ) * 0.35);
        setMeshQuatYXZ(d.wedge, pitch, d.rotZ, 0);
        d.wedge.setScale(d.hitR * 1.22, 1.65 * rise, d.hitR * 1.32);
        d.wedge.setOpacity(fade * 0.92);
        d.wedge.setDissolve(beats.aftermath * 0.95);
        d.wedge.setHdr(lerp(1.3, PAL.q.hdr, beats.climax));
        d.wedge.setTime(t);
      }

      if (d.flashDome) {
        const flashU = clamp01(t / 0.16);
        const flashA = pulseEnvelope(t, 0.0, 0.025, 0.06, 0.16);
        d.flashDome.setVisible(flashA > 0.01);
        d.flashDome.setPos(d.wx, 0.04, d.wz);
        d.flashDome.setScale(d.hitR * (0.45 + 0.85 * easeOutExpo(flashU)));
        d.flashDome.setOpacity(flashA * 0.9);
        d.flashDome.setHdr(PAL.q.hdr);
        d.flashDome.setTime(t);
      }
    },
  });
}

function castQ(k, m) {
  if (!k.vfxPool) return false;
  const sid = m && m.sid;

  // Handle individual hit pings routed under Q
  if (m.k === 'hit') {
    if (m.id != null) {
      k.socketPos(m.id, 'chest', _v0);
      const targetEnt = typeof k.ent === 'function' ? k.ent(m.id) : null;
      spawnLeadGainAndSiphon(k, sid, _v0, !!(targetEnt && targetEnt.champ));
    }
    return true;
  }

  let p0x;
  let p0y;
  if (fin(m.x0, m.y0)) {
    p0x = m.x0;
    p0y = m.y0;
  } else {
    const mePos = k.me(m);
    p0x = mePos.x;
    p0y = mePos.y;
  }

  let p1x;
  let p1y;
  if (fin(m.x1, m.y1)) {
    p1x = m.x1;
    p1y = m.y1;
  } else {
    const atPos = k.at(m);
    p1x = atPos.x;
    p1y = atPos.y;
  }

  const x0 = p0x * S;
  const z0 = p0y * S;
  const x1 = p1x * S;
  const z1 = p1y * S;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const rawDist = Math.hypot(dx, dz);
  const ang = rawDist > 1e-4 ? Math.atan2(dz, dx) : k.ang(m);
  const nx = rawDist > 1e-4 ? dx / rawDist : Math.cos(ang);
  const nz = rawDist > 1e-4 ? dz / rawDist : Math.sin(ang);
  const rotZ = Math.atan2(nx, nz);

  const step = resolveQStep(k, m);
  const isStep3 = step >= 3;
  const dashLen = rawDist > 0.25 ? rawDist : (isStep3 ? 3.4 : 2.8);
  const endX = x0 + nx * dashLen;
  const endZ = z0 + nz * dashLen;
  const hitR = isStep3 ? 1.10 : 0.90;
  const isLite = !!k.lite;

  recordQStep(sid, step);

  // Beat 1 escalating anticipation recoil & rim pulse
  k.recoil(sid, 'q', isStep3 ? 0.9 : 0.5);
  k.pulseRim(sid, isStep3 ? PAL.q.hexCore : PAL.q.hexMid, isStep3 ? 1.5 : 1.0, isStep3 ? 0.3 : 0.2);

  // Escalating pre-impact holds: 40ms (steps 1-2) -> 75ms (step 3)
  const holdStart = isStep3 ? 0.025 : 0.015;
  const holdEnd = isStep3 ? 0.100 : 0.055;
  const dur = isStep3 ? 0.96 : 0.58;

  k.spawnEffect({
    dur,
    buildupEnd: holdStart,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd: holdEnd + (isStep3 ? 0.12 : 0.095),
    sustainEnd: isStep3 ? 0.64 : 0.36,
    hdrPeak: isStep3 ? PAL.q.hdr : 2.35,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.endX = endX;
      d.endZ = endZ;
      d.dashLen = dashLen;
      d.nx = nx;
      d.nz = nz;
      d.rotZ = rotZ;
      d.hitR = hitR;
      d.step = step;
      d.isStep3 = isStep3;
      d.holdEnd = holdEnd;
      d.climaxFired = false;

      // Beat 1-2: Sales-funnel chevron telegraph lane + pen-lunge spearhead beam
      d.lane = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        additive: true,
        scrollSpeed: 5.5,
        hdrBoost: isStep3 ? PAL.q.hdr : 2.2,
      });

      // Floor gouge fault-line ridge along the dash path
      d.gouge = ctx.mesh('solid', 'faultSlab', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        additive: false,
        fresnelPower: 2.2,
        contactWidth: 0.55,
        hdrBoost: isStep3 ? 2.5 : 1.7,
      });

      // Tapered ribbon trail sales-funnel rail
      d.rail = ctx.trail({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        hdrBoost: isStep3 ? 2.5 : 2.1,
        scrollSpeed: 4.5,
      });

      // Step 3 closing-wedge 110 px arrival reticle / Step 1-2 funnel spearhead ring
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: isStep3 ? 5 : 0,
        primary: PAL.q.mid,
        secondary: PAL.aa.core,
        core: PAL.q.core,
        spinDir: isStep3 ? 1.4 : -1.2,
      });

      // Ground fault seam ring at arrival (DEPTH_FADE_GLSL + flowmap cooling)
      d.seam = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.aa.core,
        hot: PAL.q.core,
        additive: false,
        swirlTwist: isStep3 ? 2.4 : 1.4,
        spinSpeed: isStep3 ? 2.2 : 1.5,
        hdrBoost: isStep3 ? 1.85 : 1.35,
      });

      // Origin pre-charge spearhead glint
      d.originFlash = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        hdrBoost: isStep3 ? 2.5 : 1.9,
        scrollSpeed: 4.5,
      });

      if (isStep3) {
        // Rising 3D angled hockey-wedge presentation-chart ramp (650ms airborne knockup silhouette)
        d.wedge = ctx.mesh('solid', 'coneWedge', {
          dark: PAL.q.dark,
          mid: PAL.q.mid,
          core: PAL.q.core,
          additive: false,
          fresnelPower: 1.8,
          contactWidth: 0.5,
          hdrBoost: PAL.q.hdr,
        });

        // 2-frame teal-white climax flash dome
        d.flashDome = ctx.mesh('dome', 'domeHalf', {
          base: PAL.q.dark,
          rim: PAL.q.mid,
          hot: PAL.q.core,
          additive: true,
          fresnelPower: 1.8,
          contactWidth: 0.65,
          hdrBoost: PAL.q.hdr,
        });

        // Rising presentation-chart beveled slabs around airborne target
        d.liftDebris = ctx.burstInstanced('debris', {
          origin: setOrig(endX, 0.15, endZ),
          delay: holdEnd,
          spreadRadius: 0.55,
          count: isLite ? 6 : 10,
          speedMin: 1.2,
          speedMax: 3.4,
          upMin: 3.8,
          upMax: 6.4,
          drag: 1.6,
          gravity: 9.2,
          floorClamp: true,
          life: 0.72,
          scaleMin: 0.16,
          scaleMax: 0.30,
          colorA: PAL.q.mid,
          colorB: PAL.q.dark,
          hdr: 1.45,
        });
      }

      // Skidding presentation-slide cards sliding flat along the floor with friction drag
      d.slides = ctx.burstInstanced('box', {
        origin: setOrig(endX, 0.08, endZ),
        delay: holdEnd,
        spreadRadius: 0.35,
        count: isStep3 ? (isLite ? 8 : 12) : (isLite ? 4 : 6),
        speedMin: 2.2,
        speedMax: isStep3 ? 5.6 : 3.8,
        upMin: 0.35,
        upMax: isStep3 ? 1.25 : 0.75,
        drag: 3.5,
        gravity: 7.8,
        floorClamp: true,
        life: isStep3 ? 0.82 : 0.44,
        scaleMin: 0.18,
        scaleMax: 0.30,
        aspectX: 1.4,
        aspectY: 0.08,
        aspectZ: 1.0,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 1.75,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const postHold = t >= d.holdEnd;
      const postT = postHold ? (t - d.holdEnd) : 0;
      const dashU = easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.11));

      // Fire one-shot optical/audio-aligned climax cues cleanly when crossing holdEnd live
      if (postHold && !d.climaxFired && dt > 0) {
        d.climaxFired = true;
        if (d.isStep3) {
          resetImpOpts(d.endX, 0.45, d.endZ);
          _impOpts.dur = 0.36;
          _impOpts.washA = PAL.q.dark;
          _impOpts.washB = PAL.q.mid;
          _impOpts.shockwave = 0.34;
          _impOpts.shockDur = 0.32;
          _impOpts.flash = 0.22;
          _impOpts.chroma = 0.0045;
          _impOpts.impactFrame = 0.28;
          _impOpts.impactDur = 0.05;
          _impOpts.impactMode = 1;
          k.impactPost(_impOpts);
          k.bloomPulse(0.48, 0.18);
          k.shake(0.11);
          k.lightWorld(d.endX, 1.0, d.endZ, PAL.q.hexMid, 12.0, 0.34);
        } else {
          k.lightWorld(d.endX, 0.75, d.endZ, PAL.q.hexMid, 7.2, 0.20);
          k.shake(0.035);
        }
      }

      if (d.originFlash) {
        const preEnv = (beats.anticipation + beats.holdDip * 0.9) * (1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.08, t));
        d.originFlash.setVisible(preEnv > 0.01);
        d.originFlash.setPos(d.x0, 0.72, d.z0);
        d.originFlash.setRot(0, d.rotZ, 0);
        d.originFlash.setScale(0.32 + (1.0 - beats.holdDip * 0.35) * (d.isStep3 ? 0.55 : 0.32));
        d.originFlash.setOpacity(preEnv);
        d.originFlash.setHdr(lerp(1.2, d.isStep3 ? 2.6 : 2.0, beats.holdDip));
        d.originFlash.setTime(t);
      }

      if (d.reticle) {
        const retEnv = postHold
          ? (1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.24, t)) * 0.9
          : (0.45 + 0.55 * beats.telegraph) * (1.0 - beats.holdDip * 0.35);
        d.reticle.setVisible(retEnv > 0.01);
        d.reticle.setPos(d.endX, 0.05, d.endZ);
        d.reticle.setRot(-HALF_PI, 0, t * (d.isStep3 ? 3.2 : 2.0));
        d.reticle.setScale(d.hitR * 2.0 * (postHold ? (1.0 + 0.14 * beats.climax) : (1.08 - 0.08 * beats.telegraph)));
        d.reticle.setOpacity(retEnv);
        d.reticle.setTime(t);
      }

      if (d.lane) {
        const laneW = d.isStep3 ? 1.55 : 1.05;
        const preAlpha = (beats.telegraph * 0.35) * (1.0 - beats.holdDip * 0.5);
        const postAlpha = postHold ? (beats.climax * 0.95 + beats.sustain * 0.55) * (1.0 - beats.aftermath) : 0;
        const alpha = postHold ? postAlpha : preAlpha;
        d.lane.setVisible(alpha > 0.01);
        d.lane.setPos(d.x0, postHold ? 0.62 : 0.12, d.z0);
        d.lane.setRot(0, d.rotZ, 0);
        d.lane.setScale(laneW * (postHold ? (1.0 + 0.25 * beats.climax) : 0.65), postHold ? 0.72 : 0.18, d.dashLen);
        d.lane.setProgress(postHold ? dashU : 1.0);
        d.lane.setOpacity(alpha);
        d.lane.setDissolve(beats.aftermath * 0.95);
        d.lane.setHdr(beats.hdrMul);
        d.lane.setTime(t);
      }

      if (d.gouge) {
        const gGrow = postHold ? easeOutCubic(clamp01(postT / 0.16)) : 0;
        const gEnv = postHold ? (1.0 - beats.aftermath) : (d.isStep3 ? beats.anticipation * 0.38 : 0);
        d.gouge.setVisible(gEnv > 0.01);
        d.gouge.setPos(d.x0, 0.02, d.z0);
        d.gouge.setRot(0, d.rotZ, 0);
        const curLen = postHold ? Math.max(0.25, d.dashLen * gGrow) : 0.75;
        const curH = postHold ? (d.isStep3 ? 1.15 : 0.54) * (0.4 + 0.6 * gGrow) : 0.24;
        d.gouge.setScale(d.isStep3 ? 1.38 : 0.85, curH, curLen);
        d.gouge.setOpacity(gEnv * 0.94);
        d.gouge.setDissolve(beats.aftermath);
        d.gouge.setHdr(lerp(1.15, d.isStep3 ? PAL.q.hdr : 2.1, beats.climax));
        d.gouge.setTime(t);
      }

      if (d.seam) {
        const seamFade = postHold ? (1.0 - beats.aftermath) * 0.88 : 0;
        const sr = d.hitR * (0.42 + 0.62 * easeOutExpo(clamp01(postT / 0.18)));
        d.seam.setVisible(seamFade > 0.01);
        d.seam.setPos(d.endX, 0.045, d.endZ);
        d.seam.setScale(sr, 1.0, sr);
        d.seam.setOpacity(seamFade);
        d.seam.setDissolve(beats.aftermath * 0.95);
        d.seam.setHdr(lerp(1.1, d.isStep3 ? 2.4 : 1.7, beats.climax));
        d.seam.setTime(t);
      }

      if (d.wedge) {
        const rise = postHold ? easeOutExpo(clamp01(postT / 0.16)) : 0;
        const wFade = postHold ? (1.0 - beats.aftermath) * 0.94 : 0;
        d.wedge.setVisible(wFade > 0.01);
        d.wedge.setPos(d.endX - d.nx * 0.35, 0.04, d.endZ - d.nz * 0.35);
        setMeshQuatYXZ(d.wedge, lerp(-0.15, -0.58, rise), d.rotZ, 0);
        d.wedge.setScale(d.hitR * 1.24, Math.max(0.05, 1.65 * rise), d.hitR * 1.34);
        d.wedge.setOpacity(wFade);
        d.wedge.setDissolve(beats.aftermath * 0.95);
        d.wedge.setHdr(lerp(1.3, PAL.q.hdr, beats.climax));
        d.wedge.setTime(t);
      }

      if (d.flashDome) {
        const fEnv = postHold ? pulseEnvelope(postT, 0.0, 0.025, 0.06, 0.16) : 0;
        d.flashDome.setVisible(fEnv > 0.01);
        d.flashDome.setPos(d.endX, 0.04, d.endZ);
        d.flashDome.setScale(d.hitR * (0.45 + 0.85 * easeOutExpo(clamp01(postT / 0.16))));
        d.flashDome.setOpacity(fEnv * 0.9);
        d.flashDome.setHdr(PAL.q.hdr);
        d.flashDome.setTime(t);
      }

      if (d.rail) {
        const uEnd = postHold ? dashU : 0;
        const uStart = postHold ? easeInQuad(remap(t, d.holdEnd + 0.14, d.isStep3 ? 0.72 : 0.46)) : 0;
        populateDashRailTrail(
          d.rail,
          d.x0,
          0.74,
          d.z0,
          d.endX,
          d.isStep3 ? 1.05 : 0.72,
          d.endZ,
          uStart,
          uEnd,
          d.isStep3 ? 0.42 : 0.26,
          ctx.cameraPos,
          isLite ? 9 : 14,
        );
        d.rail.setOpacity(postHold ? (1.0 - beats.aftermath) * 0.92 : 0);
        d.rail.setDissolve(beats.aftermath * 0.9);
        d.rail.setHdr(beats.hdrMul);
        d.rail.setTime(t);
      }
    },
  });

  if (!isStep3) {
    spawnQRecastRing(k, sid, step);
  }
  return true;
}

function landQ(k, m, x, y) {
  if (!k.vfxPool) return;
  const sid = m && m.sid;
  const step = resolveQStep(k, m);
  let p0x;
  let p0y;
  if (fin(m && m.x0, m && m.y0)) {
    p0x = m.x0;
    p0y = m.y0;
  } else {
    const mePos = k.me(m || {});
    p0x = mePos.x;
    p0y = mePos.y;
  }
  const dx = x - p0x;
  const dy = y - p0y;
  const len = Math.hypot(dx, dy);
  const nx = len > 1e-4 ? dx / len : Math.cos(k.ang(m || {}));
  const nz = len > 1e-4 ? dy / len : Math.sin(k.ang(m || {}));
  spawnQRuptureLand(k, sid, x, y, step, nx, nz);
}

// ---------------------------------------------------------------------------
// 3. W — Quota Pressure (Flocking Swarm, spend 1..5 leads)
// ---------------------------------------------------------------------------
function castW(k, m) {
  if (!k.vfxPool) return false;
  const sid = m && m.sid;
  const spentLeads = resolveSpentLeads(k, m, 3);
  if (spentLeads <= 0) return true; // 0 leads: rejected cast, emit no VFX

  if (sid != null) {
    leadCache.set(sid, 0);
    const prevAura = activeWAuras.get(sid);
    if (prevAura && prevAura.isAlive()) prevAura.stop();
  }

  const buffSec = Math.max(0.8, ((m && m.ms) || 3000) / 1000);
  const dur = buffSec + 0.35; // Includes cooling aftermath tail
  const isLite = !!k.lite;
  const swarmCount = isLite ? Math.min(16, 6 + spentLeads * 2) : (12 + spentLeads * 6);

  // Beat 1: Anticipation recoil & warm gold rim pulse
  k.recoil(sid, 'w', 0.38);
  k.pulseRim(sid, PAL.w.hexMid, 1.1, 0.25);

  k.socketPos(sid, 'feet', _v0);
  const startWx = _v0.x;
  const startWz = _v0.z;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.018,
    telegraphEnd: 0.018,
    holdStart: 0.008,
    holdEnd: 0.058, // 50ms cash-register chime implosion hold
    climaxEnd: 0.17,
    sustainEnd: Math.max(0.35, buffSec - 0.25),
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = startWx;
      d.wz = startWz;
      d.spent = spentLeads;
      d.swarmCount = swarmCount;
      d.climaxFired = false;

      // Zero-alloc deterministic per-tick seed for the upward-arrow flocking swarm
      d.swarmSeed = Math.floor(ctx.rng() * 1000000) | 0;

      // 1..5 orbiting golden commission-bar coins collapsing inward into chest
      d.coins = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: spentLeads,
        life: 0.22,
        hdr: 2.3,
      });

      // Single-draw InstancedMesh flocking swarm of upward-arrow commission ticks
      d.swarm = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: swarmCount,
        life: dur,
        hdr: 1.95,
      });

      // Compact 0.85 m self-ring telegraph / momentum swirl
      d.ring = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.w.mid,
        secondary: PAL.aa.mid,
        core: PAL.w.core,
        spinDir: 1.3,
      });

      // Upward golden chevron climax burst ring
      d.chevronBurst = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        additive: true,
        hdrBoost: PAL.w.hdr,
        scrollSpeed: 4.5,
      });

      // Translucent gold-teal Fresnel lifesteal sheen wrapping Closer's torso
      d.sheen = ctx.mesh('dome', 'energyDome', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        additive: false,
        fresnelPower: 2.6,
        contactWidth: 0.55,
        hdrBoost: 1.55,
      });

      // Cash-register chime climax spark burst
      d.glints = ctx.burstInstanced('glint', {
        origin: setOrig(startWx, 1.05, startWz),
        delay: 0.058,
        count: isLite ? 6 : (8 + spentLeads * 2),
        speedMin: 1.8,
        speedMax: 4.6,
        upMin: 1.6,
        upMax: 4.2,
        drag: 2.8,
        gravity: 1.4,
        life: 0.42,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'feet', _v0);
        d.wx = _v0.x;
        d.wz = _v0.z;
        k.socketPos(d.sid, 'chest', _v1);
      } else {
        _v1.set(d.wx, 1.05, d.wz);
      }
      const cx = _v1.x;
      const cy = _v1.y;
      const cz = _v1.z;

      // Climax cues at t = 58ms (end of 50ms cash-register chime hold)
      if (t >= 0.058 && !d.climaxFired && dt > 0) {
        d.climaxFired = true;
        k.bloomPulse(0.42, 0.14);
        k.lightWorld(cx, cy + 0.15, cz, PAL.w.hexMid, 8.5, 0.22);
      }

      // Beat 1-3: 1..5 golden commission coins flare outward 0.35m then snap into chest
      if (d.coins) {
        const coinActive = t < 0.11;
        for (let i = 0; i < d.spent; i += 1) {
          if (!coinActive) {
            d.coins.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const baseAng = (i * TWO_PI) / d.spent + t * 9.5;
          let r;
          let scl;
          if (t < 0.025) {
            const uOut = easeOutQuad(t / 0.025);
            r = lerp(0.62, 0.97, uOut);
            scl = 0.22;
          } else {
            const uIn = easeInCubic(remap(t, 0.025, 0.068));
            r = lerp(0.97, 0.04, uIn);
            scl = lerp(0.24, 0.02, uIn) * (1.0 - smoothstep(0.068, 0.10, t));
          }
          const px = cx + Math.cos(baseAng) * r;
          const py = cy + Math.sin(baseAng * 2.0) * 0.12;
          const pz = cz + Math.sin(baseAng) * r;
          d.coins.setInstance(
            i,
            px,
            py,
            pz,
            0.35,
            -baseAng,
            t * 12.0,
            scl * 1.15,
            scl * 0.28,
            scl * 1.15,
            t > 0.04 ? PAL.w.hexCore : PAL.w.hexMid,
            t > 0.04 ? PAL.w.hdr : 1.75,
          );
        }
      }

      // Beat 2 & 4: Self-ring telegraph + lifesteal ground collar
      if (d.ring) {
        const ringR = 0.85 + d.spent * 0.045;
        const env = (beats.telegraph * 0.7 + beats.climax * 0.8 + beats.sustain * 0.48) * (1.0 - beats.aftermath);
        d.ring.setPos(d.wx, 0.055, d.wz);
        d.ring.setRot(-HALF_PI, 0, t * (1.4 + d.spent * 0.25));
        d.ring.setScale(ringR * 2.0 * (1.0 + 0.12 * beats.climax));
        d.ring.setOpacity(env);
        d.ring.setTime(t);
      }

      // Beat 3: Upward golden chevron burst on cash-in climax
      if (d.chevronBurst) {
        const bU = remap(t, 0.058, 0.30);
        const bEnv = pulseEnvelope(t, 0.058, 0.085, 0.13, 0.30);
        d.chevronBurst.setVisible(bEnv > 0.01);
        d.chevronBurst.setPos(d.wx, 0.28 + easeOutCubic(bU) * 1.45, d.wz);
        d.chevronBurst.setRot(HALF_PI, t * 6.0, 0);
        d.chevronBurst.setScale(0.55 + easeOutExpo(bU) * (0.65 + d.spent * 0.08));
        d.chevronBurst.setOpacity(bEnv * 0.95);
        d.chevronBurst.setDissolve(bU * 0.85);
        d.chevronBurst.setHdr(PAL.w.hdr);
        d.chevronBurst.setTime(t);
      }

      // Beat 4-5: Translucent gold-teal Fresnel lifesteal sheen + shield cupola
      if (d.sheen) {
        const sheenFade = smoothstep(0.058, 0.14, t) * (1.0 - beats.aftermath);
        const sR = 0.72 + d.spent * 0.035;
        d.sheen.setVisible(sheenFade > 0.01);
        d.sheen.setPos(d.wx, 0.03, d.wz);
        d.sheen.setScale(sR, 1.25 + 0.08 * Math.sin(t * 5.0), sR);
        d.sheen.setOpacity(sheenFade * (0.46 + 0.22 * beats.climax));
        d.sheen.setDissolve(beats.aftermath);
        d.sheen.setHdr(lerp(1.15, 2.0, beats.climax));
        d.sheen.setTime(t);
      }

      // Beat 4-5: Upward-arrow flocking swarm spiraling along curled spline ribbons
      if (d.swarm) {
        const swarmActive = t >= 0.058;
        const speedMul = lerp(1.0, 0.35, beats.aftermath);
        const outDrift = beats.aftermath * 0.72;
        const globalFade = smoothstep(0.058, 0.16, t) * (1.0 - smoothstep(0.55, 1.0, beats.aftermath));

        for (let i = 0; i < d.swarmCount; i += 1) {
          if (!swarmActive || globalFade <= 0.01) {
            d.swarm.setInstance(i, 0, -10, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const ph = hash01(d.swarmSeed, i * 3);
          const ln = hash01(d.swarmSeed, i * 3 + 1);
          const baseScl = lerp(0.11, 0.21, hash01(d.swarmSeed, i * 3 + 2));
          const cycle = (t * (0.72 + 0.28 * ln) * speedMul + ph) % 1.0;
          const env = Math.sin(cycle * Math.PI);
          const spiralAng = ph * TWO_PI + t * (2.8 + ln * 1.6) + cycle * 4.4;
          const r = (0.46 + 0.42 * ln + 0.22 * Math.sin(cycle * Math.PI)) + outDrift;
          const px = d.wx + Math.cos(spiralAng) * r;
          const py = 0.12 + cycle * 1.92;
          const pz = d.wz + Math.sin(spiralAng) * r;
          const scl = baseScl * env * globalFade;
          const isHot = (i % 3 === 0);
          const colHex = (i % 5 === 0) ? PAL.aa.hexMid : (isHot ? PAL.w.hexCore : PAL.w.hexMid);
          d.swarm.setInstance(
            i,
            px,
            py,
            pz,
            0.15 * Math.sin(t * 4.0 + ph * 6.0),
            -spiralAng,
            0,
            scl * 0.85,
            scl * 1.45,
            scl * 0.52,
            colHex,
            isHot ? 2.15 : 1.5,
          );
        }
      }
    },
  });

  if (sid != null && handle) {
    activeWAuras.set(sid, handle);
    trimMap(activeWAuras);
  }
  return true;
}

// ---------------------------------------------------------------------------
// 4. E — Counteroffer (Curved Refractive Dome/Wall, 250 px circle + 3s shield)
// ---------------------------------------------------------------------------
function spawnSelfShieldCupola(k, sid, durSec, paletteObj) {
  if (!k.vfxPool || sid == null) return;
  const prev = activeShields.get(sid);
  if (prev && prev.isAlive()) prev.stop();

  k.socketPos(sid, 'feet', _v0);
  const startWx = _v0.x;
  const startWz = _v0.z;

  const handle = k.spawnEffect({
    dur: durSec,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.16,
    sustainEnd: Math.max(0.4, durSec - 0.35),
    hdrPeak: 1.9,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = startWx;
      d.wz = startWz;

      // Compact 0.85 m curved refractive shield dome (DEPTH_FADE_GLSL seam)
      d.cupola = ctx.mesh('dome', 'energyDome', {
        base: paletteObj.dark,
        rim: paletteObj.mid,
        hot: paletteObj.core,
        additive: false,
        fresnelPower: 2.3,
        contactWidth: 0.62,
        hdrBoost: 1.65,
      });

      // Crisp ground border ring
      d.collar = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: paletteObj.mid,
        secondary: paletteObj.core,
        core: paletteObj.core,
        spinDir: 0.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'feet', _v0);
        d.wx = _v0.x;
        d.wz = _v0.z;
      }
      const enter = easeOutExpo(clamp01(t / 0.14));
      const fade = 1.0 - beats.aftermath;

      if (d.cupola) {
        const s = 0.85 * (0.65 + 0.35 * enter);
        d.cupola.setPos(d.wx, 0.03, d.wz);
        d.cupola.setScale(s, 1.38 * (0.75 + 0.25 * enter), s);
        d.cupola.setOpacity(fade * (0.52 + 0.28 * beats.climax));
        d.cupola.setDissolve(beats.aftermath);
        d.cupola.setHdr(lerp(1.2, 2.0, beats.climax));
        d.cupola.setTime(t);
      }

      if (d.collar) {
        d.collar.setPos(d.wx, 0.05, d.wz);
        d.collar.setRot(-HALF_PI, 0, t * 0.9);
        d.collar.setScale(1.78 * enter);
        d.collar.setOpacity(fade * 0.58);
        d.collar.setTime(t);
      }
    },
  });

  if (handle) {
    activeShields.set(sid, handle);
    trimMap(activeShields);
  }
}

function spawnSlowStripes(k, targetId) {
  if (!k.vfxPool || targetId == null) return;
  k.socketPos(targetId, 'feet', _v0);
  const sx = _v0.x;
  const sz = _v0.z;

  k.spawnEffect({
    dur: 1.5,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 1.22,
    hdrPeak: 1.6,
    onInit(ctx) {
      const d = ctx.data;
      d.tid = targetId;
      d.stripes = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: 1.5,
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.stripes) return;
      k.socketPos(d.tid, 'feet', _v0);
      const wx = fin(_v0.x) ? _v0.x : sx;
      const wz = fin(_v0.z) ? _v0.z : sz;
      const fade = smoothstep(0.0, 0.1, t) * (1.0 - beats.aftermath);
      for (let i = 0; i < 4; i += 1) {
        const a = (i * TWO_PI) / 4 + t * 1.4;
        const r = 0.56;
        d.stripes.setInstance(
          i,
          wx + Math.cos(a) * r,
          0.16 + (i & 1) * 0.18,
          wz + Math.sin(a) * r,
          0,
          -a + HALF_PI,
          0.25,
          0.26 * fade,
          0.05 * fade,
          0.08 * fade,
          PAL.e.hexMid,
          1.55,
        );
      }
    },
  });
}

function castE(k, m) {
  if (!k.vfxPool) return false;
  const sid = m && m.sid;

  // Hit slow-stripe feedback + champion lead gain
  if (m.k === 'hit') {
    if (m.id != null) {
      spawnSlowStripes(k, m.id);
      k.socketPos(m.id, 'chest', _v0);
      const targetEnt = typeof k.ent === 'function' ? k.ent(m.id) : null;
      spawnLeadGainAndSiphon(k, sid, _v0, !!(targetEnt && targetEnt.champ));
    }
    return true;
  }

  let px;
  let py;
  if (fin(m.x, m.y)) {
    px = m.x;
    py = m.y;
  } else {
    const mePos = k.me(m);
    px = mePos.x;
    py = mePos.y;
  }
  const wx = px * S;
  const wz = py * S;
  const R = (m.r || 250) * S; // Exact 250 px -> 2.50 m
  const delaySec = Math.max(0.06, (m.delay || 200) / 1000);
  const holdStart = Math.max(0.0, delaySec - 0.055); // Exact 55ms contract slam hold

  // Beat 1: Raise hand_l contract portfolio + immediate 3000 ms self-shield cupola
  k.recoil(sid, 'e', 0.65);
  k.pulseRim(sid, PAL.e.hexMid, 1.15, 0.28);
  spawnSelfShieldCupola(k, sid, 3.0, PAL.e);

  k.spawnEffect({
    dur: delaySec + 0.04,
    buildupEnd: holdStart * 0.65,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delaySec,
    climaxEnd: delaySec + 0.04,
    sustainEnd: delaySec + 0.04,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.delaySec = delaySec;

      // Glowing redlined contract portfolio raised overhead at hand_l
      d.portfolio = ctx.mesh('solid', 'box', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        additive: false,
        fresnelPower: 2.0,
        contactWidth: 0.45,
        hdrBoost: 1.85,
      });

      // Redlined-margin SDF perimeter ring tightening inward to exact 2.50 m
      d.perimeter = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.core,
        core: PAL.e.core,
        spinDir: -1.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'hand_l', _v0);
      } else {
        _v0.set(d.wx, 1.35, d.wz);
      }

      if (d.portfolio) {
        const uPre = clamp01(t / Math.max(0.01, d.delaySec));
        const slamDip = smoothstep(d.delaySec - 0.025, d.delaySec, t);
        const yOff = lerp(0.35, 0.78, easeOutCubic(clamp01(uPre * 1.4))) - slamDip * 0.95;
        d.portfolio.setPos(_v0.x, Math.max(0.18, _v0.y + yOff), _v0.z);
        d.portfolio.setRot(0.18 - slamDip * 0.4, t * 3.5, 0.12);
        d.portfolio.setScale(0.56, 0.07, 0.74);
        d.portfolio.setOpacity((1.0 - beats.holdDip * 0.45) * (1.0 - smoothstep(d.delaySec, d.delaySec + 0.04, t)));
        d.portfolio.setHdr(lerp(1.5, 0.4, beats.holdDip));
        d.portfolio.setTime(t);
      }

      if (d.perimeter) {
        const tighten = lerp(1.07, 1.0, easeOutQuad(clamp01(t / Math.max(0.01, d.delaySec))));
        d.perimeter.setPos(d.wx, 0.055, d.wz);
        d.perimeter.setRot(-HALF_PI, 0, t * 1.6);
        d.perimeter.setScale(d.R * 2.0 * tighten);
        d.perimeter.setOpacity((0.65 + 0.35 * beats.telegraph) * (1.0 - beats.holdDip * 0.55));
        d.perimeter.setTime(t);
      }
    },
  });

  // Preserve authoritative telegraph.js circle + land() callback at exact t = 200 ms
  return false;
}

function landE(k, m, x, y) {
  if (!k.vfxPool) return;
  const wx = x * S;
  const wz = y * S;
  const R = ((m && m.r) || 250) * S; // Exact 2.50 m
  const isLite = !!k.lite;

  // Beat 3 Climax cues at exact t = 200 ms
  resetImpOpts(wx, 0.55, wz);
  _impOpts.dur = 0.30;
  _impOpts.washA = PAL.e.dark;
  _impOpts.washB = PAL.e.mid;
  _impOpts.shockwave = 0.26;
  _impOpts.shockDur = 0.28;
  _impOpts.bubbleDistort = 0.14;
  _impOpts.bubbleRadius = 0.22;
  _impOpts.flash = 0.16;
  _impOpts.chroma = 0.003;
  k.impactPost(_impOpts);
  k.bloomPulse(0.44, 0.16);
  k.shake(0.08);
  k.lightWorld(wx, 1.1, wz, PAL.e.hexMid, 9.5, 0.26);

  k.spawnEffect({
    dur: 0.72,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.12,
    sustainEnd: 0.38,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.R = R;

      // Faceted translucent redlined contract-page shock dome snapping outward to 2.50 m
      d.shockDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        additive: false,
        fresnelPower: 2.1,
        contactWidth: 0.72,
        hdrBoost: PAL.e.hdr,
      });

      // Bright additive Fresnel tabletop rim flash
      d.rimFlash = ctx.mesh('dome', 'domeHalf', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        additive: true,
        fresnelPower: 3.0,
        contactWidth: 0.75,
        hdrBoost: PAL.e.hdr,
      });

      // Boardroom glass tabletop ripple disc with 2-phase curl-flowmap clause lines
      d.tabletop = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.w.core,
        hot: PAL.e.core,
        additive: false,
        swirlTwist: 1.6,
        spinSpeed: 1.8,
        radialSpeed: 0.85,
        flowStrength: 0.18,
        hdrBoost: 1.65,
      });

      // Floating redlined paper corners & shattered glass tabletop facets
      d.papers = ctx.burstInstanced('box', {
        origin: setOrig(wx, 0.32, wz),
        spreadRadius: R * 0.55,
        count: isLite ? 10 : 18,
        speedMin: 1.6,
        speedMax: 4.8,
        upMin: 1.2,
        upMax: 3.4,
        drag: 2.7,
        gravity: 2.6,
        floorClamp: true,
        life: 0.66,
        scaleMin: 0.16,
        scaleMax: 0.30,
        aspectX: 1.35,
        aspectY: 0.07,
        aspectZ: 0.95,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.0,
      });

      // Crisp tabletop shatter glints
      d.glints = ctx.burstInstanced('glint', {
        origin: setOrig(wx, 0.38, wz),
        spreadRadius: R * 0.45,
        count: isLite ? 6 : 12,
        speedMin: 2.0,
        speedMax: 5.5,
        upMin: 0.8,
        upMax: 2.8,
        drag: 3.0,
        gravity: 1.6,
        life: 0.42,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const snap = easeOutExpo(clamp01(t / 0.15));
      const curR = d.R * (0.28 + 0.72 * snap);
      const fade = 1.0 - beats.aftermath;

      if (d.shockDome) {
        d.shockDome.setPos(d.wx, 0.03, d.wz);
        d.shockDome.setScale(curR, d.R * 0.58 * (0.55 + 0.45 * snap), curR);
        d.shockDome.setOpacity(fade * (0.68 + 0.25 * beats.climax));
        d.shockDome.setDissolve(beats.aftermath * 0.95);
        d.shockDome.setHdr(lerp(1.25, PAL.e.hdr, beats.climax));
        d.shockDome.setTime(t);
      }

      if (d.rimFlash) {
        const flashEnv = pulseEnvelope(t, 0.0, 0.025, 0.08, 0.26);
        d.rimFlash.setVisible(flashEnv > 0.01);
        d.rimFlash.setPos(d.wx, 0.04, d.wz);
        d.rimFlash.setScale(curR * 1.03, d.R * 0.62 * (0.55 + 0.45 * snap), curR * 1.03);
        d.rimFlash.setOpacity(flashEnv * 0.92);
        d.rimFlash.setHdr(PAL.e.hdr);
        d.rimFlash.setTime(t);
      }

      if (d.tabletop) {
        d.tabletop.setPos(d.wx, 0.05, d.wz);
        d.tabletop.setScale(curR, 1.0, curR);
        d.tabletop.setOpacity(fade * 0.85);
        d.tabletop.setDissolve(beats.aftermath * 0.95);
        d.tabletop.setHdr(lerp(1.15, 2.2, beats.climax));
        d.tabletop.setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 5. R — Quota Season (Architectural Drop, 300 px + 4%/lead, 250 ms delay)
// ---------------------------------------------------------------------------
function castR(k, m) {
  if (!k.vfxPool) return false;
  const sid = m && m.sid;

  // Handle auxiliary R messages (heal ribbons, kill-refund Q-reset glint, hits)
  if (m.k === 'heal') {
    spawnQuotaHealRibbons(k, sid);
    return true;
  }
  if (m.k === 'buff' || m.killRefund) {
    spawnQResetGlint(k, sid);
    return true;
  }
  if (m.k === 'hit') {
    if (m.id != null) {
      const targetEnt = typeof k.ent === 'function' ? k.ent(m.id) : null;
      if (targetEnt && targetEnt.champ && (targetEnt.dead || (fin(targetEnt.hp) && targetEnt.hp <= 0))) {
        spawnQResetGlint(k, sid);
      }
    }
    return true;
  }

  const spentLeads = resolveSpentLeads(k, m, 3);
  if (spentLeads <= 0) return true; // 0 leads: blocked cast, emit no VFX

  if (sid != null) leadCache.set(sid, 0);

  let px;
  let py;
  if (fin(m.x, m.y)) {
    px = m.x;
    py = m.y;
  } else {
    const mePos = k.me(m);
    px = mePos.x;
    py = mePos.y;
  }
  const wx = px * S;
  const wz = py * S;
  const R = (fin(m.r) ? m.r : (300 * (1 + 0.04 * spentLeads))) * S; // 3.12..3.60 m
  const vaultScale = 1.0 + 0.04 * spentLeads; // 1.04x..1.20x
  const delaySec = Math.max(0.10, (m.delay || 250) / 1000); // 250 ms authoritative
  const holdStart = Math.max(0.0, delaySec - 0.095); // Exact 95ms end-of-quarter bell toll hold

  // Beat 1: Anticipation leap recoil & intense gold rim pulse
  k.recoil(sid, 'r', 1.0);
  k.pulseRim(sid, PAL.r.hexMid, 1.6, 0.45);

  k.spawnEffect({
    dur: delaySec + 0.04,
    buildupEnd: holdStart * 0.72,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delaySec,
    climaxEnd: delaySec + 0.04,
    sustainEnd: delaySec + 0.04,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.vaultScale = vaultScale;
      d.delaySec = delaySec;
      d.holdStart = holdStart;

      // 1..5 orbiting lead coins rocketing upward from chest into the overhead briefcase vault
      k.socketPos(sid, 'chest', _v0);
      d.coinLaunch = ctx.swarmInstanced('box', {
        mode: 'arc',
        origin: setOrig(_v0.x, _v0.y, _v0.z),
        target: setTarg(wx, 2.85, wz),
        count: spentLeads,
        life: Math.max(0.12, holdStart + 0.03),
        height: 0.75,
        spread: 0.65,
        scaleMin: 0.16,
        scaleMax: 0.24,
        aspectX: 1.25,
        aspectY: 0.30,
        aspectZ: 1.25,
        colorA: PAL.r.mid,
        colorB: PAL.w.core,
        hdr: 2.35,
      });

      // Overhead dark-bronze-and-gold quarterly-close briefcase vault suspending at 2.8m
      d.vault = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        additive: false,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: 1.85,
      });

      // Gilded briefcase vault lock-cage frame
      d.vaultCage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        additive: true,
        fresnelPower: 1.6,
        contactWidth: 0.45,
        hdrBoost: 2.2,
      });

      // Golden quarterly-calendar SDF grid bezel (Q1/Q2/Q3/Q4 ticks) matching exact R
      d.calendar = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.r.mid,
        secondary: PAL.aa.mid,
        core: PAL.r.core,
        spinDir: 0.85,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uRise = easeOutCubic(clamp01(t / Math.max(0.01, d.holdStart)));
      const plunge = easeInCubic(remap(t, d.delaySec - 0.038, d.delaySec));
      const hoverY = lerp(3.4, 2.8, uRise) * (1.0 - plunge) + 0.06 * plunge;
      // Interior light contracts near 0 during the 95ms end-of-quarter bell toll hold
      const holdDim = lerp(1.0, 0.18, beats.holdDip);
      const endFade = 1.0 - smoothstep(d.delaySec, d.delaySec + 0.04, t);

      if (d.vault) {
        const vs = d.vaultScale * (0.45 + 0.55 * uRise);
        d.vault.setPos(d.wx, hoverY, d.wz);
        d.vault.setRot(0, lerp(0.55, 0.0, uRise), 0);
        d.vault.setScale(1.65 * vs, 1.05 * vs, 0.92 * vs);
        d.vault.setOpacity(0.95 * endFade);
        d.vault.setHdr(1.75 * holdDim);
        d.vault.setTime(t);
      }

      if (d.vaultCage) {
        const vs = d.vaultScale * (0.52 + 0.48 * uRise) * (1.0 - 0.12 * beats.holdDip);
        d.vaultCage.setPos(d.wx, hoverY, d.wz);
        d.vaultCage.setRot(0, lerp(0.55, 0.0, uRise), 0);
        d.vaultCage.setScale(1.82 * vs, 1.22 * vs, 1.08 * vs);
        d.vaultCage.setOpacity(0.85 * holdDim * endFade);
        d.vaultCage.setHdr(2.1 * holdDim);
        d.vaultCage.setTime(t);
      }

      if (d.calendar) {
        d.calendar.setPos(d.wx, 0.055, d.wz);
        d.calendar.setRot(-HALF_PI, 0, t * 0.9);
        d.calendar.setScale(d.R * 2.02 * (1.05 - 0.05 * uRise));
        d.calendar.setOpacity((0.68 + 0.32 * beats.telegraph) * lerp(1.0, 0.35, beats.holdDip) * endFade);
        d.calendar.setTime(t);
      }
    },
  });

  // Preserve authoritative telegraph.js ground circle + land() callback at exact t = 250 ms
  return false;
}

function landR(k, m, x, y) {
  if (!k.vfxPool) return;
  const sid = m && m.sid;
  const wx = x * S;
  const wz = y * S;
  const spentLeads = resolveSpentLeads(k, m, 3);
  const R = ((m && fin(m.r) ? m.r : (300 * (1 + 0.04 * spentLeads))) || 312) * S; // 3.12..3.60 m
  const vaultScale = 1.0 + 0.04 * spentLeads;
  const isLite = !!k.lite;

  // Beat 3 Climax cues at exact t = 250 ms (3-frame 3.1x gold-teal slam)
  resetImpOpts(wx, 0.65, wz);
  _impOpts.dur = 0.44;
  _impOpts.washA = PAL.r.dark;
  _impOpts.washB = PAL.r.mid;
  _impOpts.shockwave = 0.42;
  _impOpts.shockDur = 0.38;
  _impOpts.flash = 0.28;
  _impOpts.colorWash = 0.22;
  _impOpts.chroma = 0.006;
  _impOpts.impactFrame = 0.45;
  _impOpts.impactDur = 0.06;
  _impOpts.impactMode = 1;
  k.impactPost(_impOpts);
  k.bloomPulse(0.55, 0.22);
  k.shake(0.18);
  k.lightWorld(wx, 1.45, wz, PAL.r.hexMid, 16.0, 0.44);

  // Beat 4: Simultaneous emerald-gold heal ribbons + 3000 ms gilded shield dome on Closer
  if (sid != null) {
    spawnQuotaHealRibbons(k, sid);
    spawnSelfShieldCupola(k, sid, 3.0, PAL.r);
    if (m && (m.killRefund || m.killed)) {
      spawnQResetGlint(k, sid);
    }
  }

  k.spawnEffect({
    dur: 1.35, // 250 ms -> 1600 ms total timeline
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.14,
    sustainEnd: 0.56,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.vaultScale = vaultScale;

      // Slammed quarterly-close briefcase vault monolith (solid contrast mass for Bloom OFF)
      d.vault = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        additive: false,
        fresnelPower: 2.1,
        contactWidth: 0.65,
        hdrBoost: 2.5,
      });

      // Expanding beveled briefcase-vault lock ribs sweeping out to exact perimeter R
      d.lockRibs = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        additive: true,
        fresnelPower: 1.7,
        contactWidth: 0.55,
        hdrBoost: PAL.r.hdr,
      });

      // 3-frame gold-teal climax flash dome
      d.climaxDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.q.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        additive: true,
        fresnelPower: 1.8,
        contactWidth: 0.72,
        hdrBoost: PAL.r.hdr,
      });

      // Radiant engraved floor handshake seal (SDF interlocking sigil)
      d.handshakeSeal = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: PAL.r.mid,
        secondary: PAL.aa.mid,
        core: PAL.r.core,
        spinDir: 0.75,
      });

      // Depth-softened expanding perimeter shock ring sweeping to exact 3.12..3.60 m
      d.shockRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.aa.mid,
        hot: PAL.r.core,
        additive: false,
        swirlTwist: 2.2,
        spinSpeed: 1.7,
        radialSpeed: 0.9,
        flowStrength: 0.16,
        hdrBoost: 1.9,
      });

      // 32 (16 mobile) instanced golden confetti bar-chart strips fluttering downward (g = 1.35)
      d.confetti = ctx.burstInstanced('box', {
        origin: setOrig(wx, 1.35, wz),
        spreadRadius: R * 0.48,
        count: isLite ? 16 : 32,
        delay: 0.05,
        life: 1.24,
        speedMin: 1.4,
        speedMax: R * 1.12,
        upMin: 2.6,
        upMax: 5.2,
        drag: 2.4,
        gravity: 1.35,
        floorClamp: true,
        scaleMin: 0.16,
        scaleMax: 0.30,
        aspectX: 0.55,
        aspectY: 0.08,
        aspectZ: 1.48,
        colorA: PAL.w.core,
        colorB: PAL.r.mid,
        hdr: 2.25,
      });

      // Brushed-brass climax sparks
      d.sparks = ctx.burstInstanced('glint', {
        origin: setOrig(wx, 0.55, wz),
        spreadRadius: 0.6,
        count: isLite ? 8 : 16,
        life: 0.55,
        speedMin: 2.8,
        speedMax: R * 2.1,
        upMin: 1.2,
        upMax: 4.0,
        drag: 2.6,
        gravity: 2.0,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.r.core,
        colorB: PAL.aa.mid,
        hdr: PAL.r.hdr,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const sweep = easeOutExpo(clamp01(t / 0.22));
      const bounce = 1.0 - 0.16 * Math.sin(clamp01(t / 0.18) * Math.PI);
      const fade = 1.0 - beats.aftermath;

      if (d.vault) {
        const vs = d.vaultScale;
        d.vault.setPos(d.wx, 0.04, d.wz);
        d.vault.setScale(1.78 * vs * (1.0 + 0.12 * (1.0 - bounce)), 1.08 * vs * bounce, 1.02 * vs);
        d.vault.setOpacity(fade * 0.96);
        d.vault.setDissolve(beats.aftermath);
        d.vault.setHdr(lerp(1.25, PAL.r.hdr, beats.climax));
        d.vault.setTime(t);
      }

      if (d.lockRibs) {
        const ribR = lerp(0.9, d.R * 1.36, sweep);
        const ribH = lerp(1.35, 0.72, sweep);
        d.lockRibs.setPos(d.wx, 0.04, d.wz);
        d.lockRibs.setRot(0, sweep * 0.45, 0);
        d.lockRibs.setScale(ribR, ribH, ribR);
        d.lockRibs.setOpacity(fade * (0.85 * beats.sustain + 0.45 * beats.climax));
        d.lockRibs.setDissolve(beats.aftermath * 0.95);
        d.lockRibs.setHdr(lerp(1.3, PAL.r.hdr, beats.climax));
        d.lockRibs.setTime(t);
      }

      if (d.climaxDome) {
        const cEnv = pulseEnvelope(t, 0.0, 0.025, 0.075, 0.22);
        d.climaxDome.setVisible(cEnv > 0.01);
        d.climaxDome.setPos(d.wx, 0.04, d.wz);
        d.climaxDome.setScale(d.R * (0.35 + 0.72 * sweep), d.R * 0.56 * (0.4 + 0.6 * sweep), d.R * (0.35 + 0.72 * sweep));
        d.climaxDome.setOpacity(cEnv * 0.95);
        d.climaxDome.setHdr(PAL.r.hdr);
        d.climaxDome.setTime(t);
      }

      if (d.handshakeSeal) {
        d.handshakeSeal.setPos(d.wx, 0.055, d.wz);
        d.handshakeSeal.setRot(-HALF_PI, 0, t * 0.85);
        d.handshakeSeal.setScale(d.R * 2.02 * (0.42 + 0.58 * sweep));
        d.handshakeSeal.setOpacity(fade * (0.82 + 0.25 * beats.climax));
        d.handshakeSeal.setTime(t);
      }

      if (d.shockRing) {
        const curR = d.R * (0.32 + 0.68 * sweep);
        d.shockRing.setPos(d.wx, 0.045, d.wz);
        d.shockRing.setScale(curR, 1.0, curR);
        d.shockRing.setOpacity(fade * 0.88);
        d.shockRing.setDissolve(beats.aftermath * 0.95);
        d.shockRing.setHdr(lerp(1.2, 2.5, beats.climax));
        d.shockRing.setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Exported Champion Skill Contract (`closer`)
// ---------------------------------------------------------------------------
export default {
  atk: {
    upgraded: true,
    topology: 'Angular Cone',
    fire(k, a, fromPos, toPos) {
      fireAA(k, a, fromPos, toPos);
    },
    hit(k, a, hitPos) {
      hitAA(k, a, hitPos);
    },
  },

  q: {
    upgraded: true,
    topology: 'Fault-Line Rupture',
    cast(k, m) {
      return castQ(k, m);
    },
    land(k, m, x, y) {
      landQ(k, m, x, y);
    },
  },

  w: {
    upgraded: true,
    topology: 'Flocking Swarm',
    cast(k, m) {
      return castW(k, m);
    },
  },

  e: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast(k, m) {
      return castE(k, m);
    },
    land(k, m, x, y) {
      landE(k, m, x, y);
    },
  },

  r: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast(k, m) {
      return castR(k, m);
    },
    land(k, m, x, y) {
      landR(k, m, x, y);
    },
  },
};

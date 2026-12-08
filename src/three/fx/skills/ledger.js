/**
 * Three.js AAA 3D VFX Module — Ledger (`ledger`, "the Accountant").
 *
 * Implements all 8 locked silhouettes with programmer-office accounting motifs,
 * 3-value selective-bloom HDR palettes (only hot cores > 1.05 cross bloom threshold 1.06),
 * deterministic 5-beat choreography (50-90ms pre-impact hold + climax), depth-softened
 * contact shaders, socket anchors, and zero per-frame heap allocations.
 *
 * Locked Silhouettes:
 *  1. AA              : Angular Cone               — Emerald-gold abacus-blade chop + 5 bouncing gold cent sparks
 *  2. Q (Solvent)     : Linear Rail                — Unrolling 480x130px emerald receipt-tape carpet + red-ink audit checkmarks
 *  3. Q (Overdraft)   : Fault-Line Rupture         — Crimson red-crayon slash-dash floor trench + tumbling wax shards
 *  4. W (Solvent)     : Curved Refractive Dome/Wall— Hinged gold-trimmed bank-ledger vault shutters + Fresnel cupola
 *  5. W (Overdraft)   : Architectural Drop         — Parachuting crimson-gold federal bailout crate + HP-burn + emerald restore
 *  6. E               : Flocking Swarm             — Accelerating 60-piece emerald-gold percentage coins & compound-curve bars
 *  7. R (Solvent)     : Catenary Chains            — 4 floor-staked gilded bank chains + oversized spinning brass padlock disarm
 *  8. R (Overdraft)   : Cresting Wave              — Crimson "CLEARANCE SALE" shockwave crest + price-tag blast + heal receipts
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
const ARC_STD_SPAN = PI * 1.35; // Matches geoLib.arcRibbon
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aaSolvent: {
    dark: '#0E2B1E',
    mid: '#2E7D5B',
    core: '#FFF5A8',
    midHex: 0x2e7d5b,
    coreHex: 0xfff5a8,
    accentHex: 0xf4e04d,
    hdr: 2.0,
  },
  aaOverdraft: {
    dark: '#3B0E0E',
    mid: '#FF533C',
    core: '#FFF5A8',
    midHex: 0xff533c,
    coreHex: 0xfff5a8,
    accentHex: 0xff533c,
    hdr: 2.1,
  },
  qSolvent: {
    dark: '#0C291C',
    mid: '#2E7D5B',
    core: '#F4E04D',
    check: '#FF533C',
    midHex: 0x2e7d5b,
    coreHex: 0xf4e04d,
    checkHex: 0xff533c,
    hdr: 2.6,
  },
  qOverdraft: {
    dark: '#3B0E0E',
    mid: '#FF533C',
    core: '#FFF0CC',
    midHex: 0xff533c,
    coreHex: 0xfff0cc,
    hdr: 2.8,
  },
  wSolvent: {
    dark: '#2E2608',
    mid: '#F4E04D',
    core: '#E0FFF0',
    midHex: 0xf4e04d,
    coreHex: 0xe0fff0,
    gainHex: 0x7ed957,
    hdr: 2.4,
  },
  wOverdraft: {
    dark: '#3B0E12',
    mid: '#FF533C',
    core: '#FFF5A8',
    restoreMid: '#7ED957',
    restoreCore: '#E0FFF0',
    midHex: 0xff533c,
    coreHex: 0xf4e04d,
    restoreHex: 0x7ed957,
    hdr: 2.8,
  },
  eInterest: {
    dark: '#123320',
    mid: '#7ED957',
    core: '#FFF5A8',
    gold: '#F4E04D',
    midHex: 0x7ed957,
    coreHex: 0xfff5a8,
    goldHex: 0xf4e04d,
    hdr: 2.6,
  },
  rSolvent: {
    dark: '#332908',
    mid: '#F4E04D',
    core: '#FFFFFF',
    midHex: 0xf4e04d,
    coreHex: 0xffffff,
    hdr: 3.0,
  },
  rOverdraft: {
    dark: '#3D0B10',
    mid: '#FF533C',
    core: '#FFFFFF',
    healMid: '#7ED957',
    healCore: '#E0FFF0',
    midHex: 0xff533c,
    coreHex: 0xffffff,
    healHex: 0x7ed957,
    hdr: 3.1,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Objects (NEVER allocate inside onUpdate)
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _impWorld = new THREE.Vector3();

const _postOpts = {
  worldPos: _impWorld,
  dur: 0.35,
  washA: null,
  washB: null,
  shockwave: 0,
  shockDur: 0.3,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.065,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

function triggerPost(
  k,
  wx,
  wy,
  wz,
  dur,
  washA,
  washB,
  shockwave = 0,
  shockDur = 0.28,
  flash = 0,
  colorWash = 0,
  chroma = 0,
  impactFrame = 0,
  impactDur = 0.06,
  impactMode = 0,
  impactAngle = 0,
  heatHaze = 0,
) {
  _impWorld.set(wx, wy, wz);
  _postOpts.worldPos = _impWorld;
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
  _postOpts.heatHaze = heatHaze;
  _postOpts.bubbleDistort = 0;
  _postOpts.bubbleRadius = 0;
  _postOpts.blackHoleMass = 0;
  _postOpts.blackHoleRadius = 0;
  k.impactPost(_postOpts);
}

// Active effect tracking maps (strictly bounded)
const _activeVaults = new Map();     // sid -> handle (W Solvent)
const _activeZones = new Map();      // tid -> handle (E Compound Interest)
const _activeZonesBySid = new Map(); // sid -> handle (fallback if tid absent)
const _lastHealRibbonMs = new Map(); // sid -> timestamp (dedupe knock + heal)

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function capMap(map, limit = 16) {
  if (map.size > limit) map.clear();
}

function stopTracked(map, key) {
  if (key === undefined || key === null) return;
  const h = map.get(key);
  if (h) {
    map.delete(key);
    if (typeof h.isAlive === 'function' && h.isAlive()) h.stop();
  }
}

// ---------------------------------------------------------------------------
// Stance & Analytic Helpers
// ---------------------------------------------------------------------------
function isOverdraftColor(c) {
  return c === 0xff5a3c || c === 0xff533c || c === 0xff4538;
}

function readStanceTag(k, sid) {
  if (!sid || typeof k.kitTags !== 'function') return '';
  const st = k.kitTags(sid).stance;
  return st === 'overdraft' || st === 'solvent' ? st : '';
}

function resolveQStance(k, m) {
  if (m.k === 'dash' || m.fx === 'writeOffDash' || m.stance === 'overdraft' || m.style === 'overdraft') {
    return 'overdraft';
  }
  if (m.k === 'area' || m.fx === 'auditLine' || m.stance === 'solvent' || m.style === 'solvent') {
    return 'solvent';
  }
  if (isOverdraftColor(m.color)) return 'overdraft';
  return readStanceTag(k, m.sid) || 'solvent';
}

function resolveWStance(k, m) {
  // Check payload first: server exitOverdraft may flip kit:stance to solvent before buff arrives.
  if (m.fx === 'bailout' || m.stance === 'overdraft' || m.style === 'overdraft' || isOverdraftColor(m.color)) {
    return 'overdraft';
  }
  if (m.fx === 'ledgerClose' || m.stance === 'solvent' || m.style === 'solvent' || m.color === 0xf4e04d) {
    return 'solvent';
  }
  return readStanceTag(k, m.sid) || 'solvent';
}

function resolveRStance(k, m) {
  if (
    m.k === 'circle'
    || m.k === 'knock'
    || m.k === 'heal'
    || m.fx === 'liquidate'
    || m.stance === 'overdraft'
    || m.style === 'overdraft'
    || isOverdraftColor(m.color)
  ) {
    return 'overdraft';
  }
  if (m.k === 'tgt' || m.fx === 'foreclose' || m.stance === 'solvent' || m.style === 'solvent') {
    return 'solvent';
  }
  return readStanceTag(k, m.sid) || 'solvent';
}

/**
 * Pure deterministic [0, 1) hash derived from effect seed + element index.
 * Zero heap allocation and 100% invariant under forward/backward timeline scrubbing.
 */
function hash01(seed, idx) {
  let x = ((seed | 0) ^ Math.imul(idx + 1, 2654435761)) | 0;
  x = Math.imul(x ^ (x >>> 16), 2246822507) | 0;
  x = Math.imul(x ^ (x >>> 13), 3266489909) | 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * Populates a pooled dynamic ribbon trail analytically from uStart to uEnd
 * so scrubbing forward/backward via evaluateAt(t) stays 100% deterministic.
 */
function populateLinearTrail(trail, x0, y0, z0, x1, y1, z1, archY, uStart, uEnd, width, camPos, steps) {
  if (!trail) return;
  const a = clamp01(uStart);
  const b = clamp01(uEnd);
  if (b <= a + 0.002) {
    trail.setVisible(false);
    return;
  }
  const n = Math.max(4, steps);
  for (let i = 0; i <= n; i += 1) {
    const f = i / n;
    const u = lerp(a, b, f);
    _v4.set(
      lerp(x0, x1, u),
      lerp(y0, y1, u) + Math.sin(u * PI) * archY,
      lerp(z0, z1, u),
    );
    if (i === 0) trail.reset(_v4);
    else trail.push(_v4, camPos, width);
  }
}

/**
 * Closed-form integral of Compound Interest orbit angle where angular velocity
 * escalates +18% on every `tickSec` (500ms) step. Continuous and scrub-safe.
 */
function compoundOrbitAngle(localT, tickSec, baseOmega) {
  if (localT <= 0) return 0;
  const step = Math.floor(localT / tickSec);
  const rem = localT - step * tickSec;
  const fullSteps = (step + 0.09 * step * (step - 1)) * tickSec;
  const partialStep = (1.0 + 0.18 * step) * rem;
  return baseOmega * (fullSteps + partialStep);
}

/**
 * Closed-form damped bouncing height above floorY for scattering coins / cent sparks.
 */
function dampedBounceY(yStart, vyStart, grav, dt, floorY = 0.05) {
  if (dt <= 0) return Math.max(floorY, yStart);
  const y0 = Math.max(floorY, yStart);
  const disc = vyStart * vyStart + 2.0 * grav * Math.max(0, y0 - floorY);
  const tHit1 = (vyStart + Math.sqrt(Math.max(0.0001, disc))) / grav;
  if (dt < tHit1) {
    return Math.max(floorY, y0 + vyStart * dt - 0.5 * grav * dt * dt);
  }
  const vImp1 = Math.sqrt(Math.max(0.0001, disc));
  const vReb1 = vImp1 * 0.48;
  const dt1 = dt - tHit1;
  const tAir1 = (2.0 * vReb1) / grav;
  if (dt1 < tAir1) {
    return floorY + Math.max(0, vReb1 * dt1 - 0.5 * grav * dt1 * dt1);
  }
  const vReb2 = vReb1 * 0.42;
  const dt2 = dt1 - tAir1;
  const tAir2 = (2.0 * vReb2) / grav;
  if (dt2 < tAir2) {
    return floorY + Math.max(0, vReb2 * dt2 - 0.5 * grav * dt2 * dt2);
  }
  return floorY;
}

/**
 * Shared emerald heal-receipt ribbon whipping along a curved arc from a knocked
 * enemy champion back into Ledger's chest (used by R Overdraft Liquidation).
 */
function spawnHealReceiptRibbon(k, fromWx, fromWy, fromWz, sid, scale = 1.0) {
  if (!k.vfxPool) return;
  const isLite = !!k.lite;
  const pal = PAL.rOverdraft;
  k.socketPos(sid, 'chest', _v0);
  const tx0 = _v0.x;
  const ty0 = _v0.y;
  const tz0 = _v0.z;

  k.spawnEffect({
    dur: 0.62,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: 0.42,
    hdrPeak: 2.3,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.fx = fromWx;
      d.fy = fromWy;
      d.fz = fromWz;
      d.tx = tx0;
      d.ty = ty0;
      d.tz = tz0;
      d.arrived = false;
      d.arch = 0.72 * scale;
      d.sideSign = ctx.rng() < 0.5 ? -1 : 1;

      d.trail = ctx.trail({
        outer: '#123320',
        mid: pal.healMid,
        hot: pal.healCore,
        hdrBoost: 1.85,
        scrollSpeed: 3.4,
        additive: true,
      });
      d.receipts = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: isLite ? 5 : 9,
        life: 0.62,
        hdr: 1.9,
        colorA: pal.healMid,
        colorB: pal.healCore,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _v0);
        d.tx = _v0.x;
        d.ty = _v0.y;
        d.tz = _v0.z;
      }

      const uHead = easeOutCubic(remap(t, 0.04, 0.36));
      const uTail = remap(t, 0.16, 0.52);

      if (!d.arrived && t >= 0.34) {
        d.arrived = true;
        k.pulseRim(d.sid, pal.healHex, 1.25, 0.28);
        k.lightWorld(d.tx, d.ty + 0.25, d.tz, pal.healHex, 8, 0.18);
      } else if (d.arrived && t < 0.34) {
        d.arrived = false;
      }

      if (d.trail) {
        populateLinearTrail(
          d.trail,
          d.fx, d.fy, d.fz,
          d.tx, d.ty, d.tz,
          d.arch,
          uTail, uHead,
          0.19 * scale * (1.0 - beats.aftermath * 0.65),
          ctx.cameraPos,
          isLite ? 8 : 12,
        );
        d.trail.setOpacity(clamp01(1.0 - beats.aftermath));
        d.trail.setDissolve(beats.aftermath * 0.9);
        d.trail.setTime(t);
      }

      if (d.receipts) {
        const count = d.receipts.count;
        const dx = d.tx - d.fx;
        const dz = d.tz - d.fz;
        const len = Math.max(0.001, Math.hypot(dx, dz));
        const perpX = (-dz / len) * d.sideSign;
        const perpZ = (dx / len) * d.sideSign;
        const yaw = Math.atan2(dx, dz);
        for (let i = 0; i < count; i += 1) {
          const frac = count > 1 ? i / (count - 1) : 0.5;
          const u = clamp01(uHead - frac * 0.32);
          const vis = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.85, 1.0, u)) * (1.0 - beats.aftermath);
          const arch = Math.sin(u * PI) * d.arch;
          const lat = Math.sin(u * PI) * (0.28 * scale) * Math.cos(frac * PI * 2.0 + t * 5.0);
          const px = lerp(d.fx, d.tx, u) + perpX * lat;
          const py = lerp(d.fy, d.ty, u) + arch;
          const pz = lerp(d.fz, d.tz, u) + perpZ * lat;
          const s = (0.13 + 0.05 * (i % 2)) * scale * vis;
          d.receipts.setInstance(
            i,
            px, py, pz,
            t * 5.5 + i * 0.7,
            yaw + t * 3.0,
            Math.sin(t * 7.0 + i) * 0.5,
            s * 1.15, s * 0.14, s * 1.75,
            i % 3 === 0 ? pal.healCore : pal.healMid,
            i % 3 === 0 ? 2.1 : 1.15,
          );
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 1. BASIC ATTACK (AA) — Angular Cone: Heavy Emerald-Gold Abacus-Blade Chop
// ---------------------------------------------------------------------------
function fireAA(k, a, fromPos, toPos) {
  if (!k.vfxPool) return;
  const sid = a.f;
  const isOverdraft = readStanceTag(k, sid) === 'overdraft';
  const pal = isOverdraft ? PAL.aaOverdraft : PAL.aaSolvent;

  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx = toPos.x;
  const ty = toPos.y;
  const tz = toPos.z;

  const dx = tx - fx;
  const dz = tz - fz;
  const dist = Math.max(0.25, Math.hypot(dx, dz));
  const yaw = Math.atan2(dx, dz); // +Z aligned toward target
  const reach = Math.min(1.42, Math.max(0.92, dist * 0.96));

  // Beat 1: 45ms heavy blade wind-up recoil + brass rim glint
  k.recoil(sid, 'atk', 0.45);
  k.pulseRim(sid, isOverdraft ? 0xff533c : 0xf4e04d, 0.85, 0.14);

  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.03,
    telegraphEnd: 0.035,
    holdStart: 0.012,
    holdEnd: 0.045,
    climaxEnd: 0.135,
    sustainEnd: 0.24,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.fx = fx;
      d.fy = fy;
      d.fz = fz;
      d.yaw = yaw;
      d.reach = reach;
      // Compute anchor offset near caster chest so diagonal chop sweeps through target
      k.socketPos(sid, 'chest', _v0);
      d.cx = _v0.x;
      d.cy = _v0.y;
      d.cz = _v0.z;

      // Beat 1 tight brass-emerald anticipation bead at weapon_tip
      d.bead = ctx.mesh('solid', 'icosahedron', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        hdrBoost: 1.55,
        fresnelPower: 2.0,
        additive: true,
      });

      // Layer 1: Dark #0E2B1E ink-backing chop ribbon (crisp silhouette with bloom OFF)
      d.arcBack = ctx.mesh('ribbon', 'arcRibbon', {
        outer: pal.dark,
        mid: pal.dark,
        hot: pal.mid,
        hdrBoost: 0.92,
        scrollSpeed: 3.2,
        additive: false,
      });

      // Layer 2: Carved ledger-ruled mid-ribbon with #FFF5A8 (2.0x) hot leading edge
      d.arcCore = ctx.mesh('ribbon', 'arcRibbon', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: pal.hdr,
        scrollSpeed: 4.8,
        additive: true,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _v0);
        d.cx = _v0.x;
        d.cy = _v0.y;
        d.cz = _v0.z;
        k.socketPos(d.sid, 'weapon_tip', _v1);
        d.fx = _v1.x;
        d.fy = _v1.y;
        d.fz = _v1.z;
      }

      // Beat 1 (0-45ms): Tight anticipation charge bead compresses at weapon_tip
      if (d.bead) {
        const bEnv = t < 0.075 ? smoothstep(0.0, 0.025, t) * (1.0 - smoothstep(0.045, 0.075, t)) : 0;
        const compress = 1.0 - beats.holdDip * 0.35;
        d.bead.setVisible(bEnv > 0.01);
        d.bead.setPos(d.fx, d.fy, d.fz);
        d.bead.setScale(0.20 * compress * (0.4 + 0.6 * bEnv));
        d.bead.setOpacity(bEnv * 0.95);
        d.bead.setTime(t);
      }

      // Beat 2-4 (45-240ms): Vertical-diagonal heavy abacus-blade chop sweep
      const sweepU = easeOutExpo(remap(t, 0.045, 0.165));
      const swingVis = t >= 0.04 ? smoothstep(0.04, 0.055, t) * (1.0 - smoothstep(0.18, 0.38, t)) : 0;
      const erode = smoothstep(0.16, 0.40, t);
      // Orient arcRibbon (built in XZ from theta=0..1.35*PI) canted diagonally across chop plane
      const sweepRotY = d.yaw - HALF_PI - ARC_STD_SPAN * 0.5 + lerp(-0.55, 0.42, sweepU);
      const bankTilt = 0.72; // Heavy vertical-diagonal overhead chop slant

      if (d.arcBack) {
        d.arcBack.setVisible(swingVis > 0.01);
        d.arcBack.setPos(d.cx, d.cy + 0.06, d.cz);
        d.arcBack.setRot(bankTilt, sweepRotY, -0.34);
        d.arcBack.setScale(d.reach * 1.04, 1.15, d.reach * 1.04);
        d.arcBack.setOpacity(swingVis * 0.85);
        d.arcBack.setDissolve(erode);
        d.arcBack.setTime(t);
      }

      if (d.arcCore) {
        d.arcCore.setVisible(swingVis > 0.01);
        d.arcCore.setPos(d.cx, d.cy + 0.08, d.cz);
        d.arcCore.setRot(bankTilt, sweepRotY + 0.06, -0.34);
        d.arcCore.setScale(d.reach * (0.98 + beats.climax * 0.14), 1.0, d.reach * (0.98 + beats.climax * 0.14));
        d.arcCore.setOpacity(swingVis * 0.98);
        d.arcCore.setDissolve(erode * 0.92);
        d.arcCore.setHdr(lerp(1.25, pal.hdr, beats.climax));
        d.arcCore.setTime(t * 1.3);
      }
    },
  });
}

function hitAA(k, a, hitPos) {
  if (!k.vfxPool) return;
  const isOverdraft = readStanceTag(k, a && a.f) === 'overdraft';
  const pal = isOverdraft ? PAL.aaOverdraft : PAL.aaSolvent;
  const tid = a && a.t;
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;
  const isLite = !!k.lite;

  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.02,
    telegraphEnd: 0.03,
    holdStart: 0.02,
    holdEnd: 0.055, // Aligns crisp hit flash with abacus blade sweep contact
    climaxEnd: 0.14,
    sustainEnd: 0.24,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.tid = tid;
      d.fired = false;

      // Directional brass-emerald spark cross at target chest
      d.cross = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: 1.5,
        additive: true,
      });

      // 5 metallic gold cent sparks bouncing off floor (deterministic seeded arcs)
      d.cents = ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        count: 5,
        delay: 0.055,
        life: 0.36,
        speedMin: 1.6,
        speedMax: 3.8,
        upMin: 2.2,
        upMax: 4.1,
        gravity: 13.5,
        drag: 1.1,
        floorClamp: true,
        scaleMin: 0.13,
        scaleMax: 0.20,
        aspectX: 1.35,
        aspectY: 0.24,
        aspectZ: 1.35,
        colorA: pal.core,
        colorB: '#F4E04D',
        hdr: 2.0,
      });

      // Green-ledger ink sparks
      ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        count: isLite ? 4 : 7,
        delay: 0.055,
        life: 0.24,
        speedMin: 1.8,
        speedMax: 4.6,
        upMin: 0.6,
        upMax: 2.4,
        gravity: 4.0,
        scaleMin: 0.16,
        scaleMax: 0.30,
        colorA: pal.core,
        colorB: pal.mid,
        hdr: 1.9,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.055) {
        d.fired = true;
        k.lightWorld(d.hx, d.hy + 0.15, d.hz, pal.coreHex, 6, 0.16);
        if (d.tid) k.pulseRim(d.tid, pal.accentHex, 1.0, 0.14);
      } else if (d.fired && t < 0.055) {
        d.fired = false;
      }

      if (d.cross) {
        const cOp = t >= 0.05 ? smoothstep(0.05, 0.065, t) * (1.0 - smoothstep(0.11, 0.23, t)) : 0;
        d.cross.setVisible(cOp > 0.01);
        d.cross.setPos(d.hx, d.hy, d.hz);
        d.cross.mesh.lookAt(ctx.cameraPos);
        d.cross.setScale(0.55 + easeOutExpo(remap(t, 0.055, 0.18)) * 0.62);
        d.cross.setOpacity(cOp * 1.15);
        d.cross.setTime(t * 2.5);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 2. Q (SOLVENT) — Audit Trail (`line`, Linear Rail: 480x130px Receipt Carpet)
// ---------------------------------------------------------------------------
function castQSolvent(k, m) {
  if (!k.vfxPool) return false;
  if (m.k === 'hit') {
    hitQSolvent(k, m);
    return true;
  }

  const sid = m.sid;
  const pal = PAL.qSolvent;
  const oxSim = fin(m.x) ? m.x : k.me(m).x;
  const ozSim = fin(m.y) ? m.y : k.me(m).y;
  const ang = k.ang(m);
  const dx = Math.cos(ang);
  const dz = Math.sin(ang);
  const len = (m.len || m.range || 480) * S;
  const width = (m.w || m.width || 130) * S;
  const halfW = width * 0.5;
  const delay = Math.max(0.15, (m.delay || 250) / 1000);
  const holdStart = Math.max(0.06, delay - 0.065); // 65ms receipt-printer whirr compression

  const ox = oxSim * S;
  const oz = ozSim * S;
  const yawZ = Math.atan2(dx, dz);
  const perpX = -dz;
  const perpZ = dx;

  // Beat 1 anticipation pose + emerald rim pulse
  k.recoil(sid, 'q', 0.5);
  k.pulseRim(sid, pal.midHex, 1.1, 0.25);

  k.socketPos(sid, 'weapon_tip', _v0);
  const tipX = _v0.x;
  const tipY = _v0.y;
  const tipZ = _v0.z;

  // Beats 1-3a: Printer windup + perforated tractor-feed rail guides + 65ms hold dip
  k.spawnEffect({
    dur: delay + 0.06,
    buildupEnd: Math.min(0.09, holdStart * 0.6),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.05,
    sustainEnd: delay + 0.05,
    hdrPeak: 1.5,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.ox = ox;
      d.oz = oz;
      d.dx = dx;
      d.dz = dz;
      d.perpX = perpX;
      d.perpZ = perpZ;
      d.len = len;
      d.halfW = halfW;
      d.yawZ = yawZ;
      d.delay = delay;

      // Printer feed reticle at caster feet
      d.originSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: 1.0,
        additive: true,
      });

      // Left & right perforated tractor-feed guide rails along the exact 480x130px lane
      d.railL = ctx.mesh('ribbon', 'plane', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: 1.25,
        scrollSpeed: 3.6,
        additive: true,
      });
      d.railR = ctx.mesh('ribbon', 'plane', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: 1.25,
        scrollSpeed: -3.6,
        additive: true,
      });

      // 6 inward emerald ink micro-ticks into weapon_tip
      d.inkPull = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: tipX, y: tipY, z: tipZ },
        count: 6,
        life: Math.max(0.12, delay * 0.9),
        radius: 0.85,
        height: 0.35,
        speed: 3.8,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: pal.mid,
        colorB: pal.core,
        hdr: 1.6,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid && k.ent(d.sid) && d.inkPull) {
        k.socketPos(d.sid, 'weapon_tip', _v0);
        d.inkPull.setOrigin(_v0.x, _v0.y, _v0.z);
      }

      // 65ms receipt-printer whirr: perimeter ticks tighten 8% inward and dim to 0.15 alpha
      const tighten = 1.0 - 0.08 * beats.holdDip;
      const holdDim = lerp(1.0, 0.15, beats.holdDip);
      const env = clamp01(beats.telegraph + beats.anticipation * 0.4) * (1.0 - smoothstep(d.delay - 0.01, d.delay + 0.05, t));

      if (d.originSigil) {
        d.originSigil.setVisible(env > 0.01);
        d.originSigil.setPos(d.ox, 0.06, d.oz);
        d.originSigil.setRot(-HALF_PI, 0, -ang);
        d.originSigil.setScale(d.halfW * 1.45 * tighten);
        d.originSigil.setOpacity(env * 0.72 * holdDim);
        d.originSigil.setTime(t * 2.2);
      }

      const midX = d.ox + d.dx * d.len * 0.5;
      const midZ = d.oz + d.dz * d.len * 0.5;
      const lat = d.halfW * tighten;

      if (d.railL) {
        d.railL.setVisible(env > 0.01);
        d.railL.setPos(midX + d.perpX * lat, 0.065, midZ + d.perpZ * lat);
        d.railL.setRot(-HALF_PI, 0, -ang);
        d.railL.setScale(d.len, 0.11, 1.0);
        d.railL.setOpacity(env * 0.85 * holdDim);
        d.railL.setTime(t * 1.6);
      }
      if (d.railR) {
        d.railR.setVisible(env > 0.01);
        d.railR.setPos(midX - d.perpX * lat, 0.065, midZ - d.perpZ * lat);
        d.railR.setRot(-HALF_PI, 0, -ang);
        d.railR.setScale(d.len, 0.11, 1.0);
        d.railR.setOpacity(env * 0.85 * holdDim);
        d.railR.setTime(t * 1.6);
      }
    },
  });

  // Preserve authoritative telegraph.js 480x130px rectangle + scheduled land() at delay=250ms
  return false;
}

function landQSolvent(k, m, _lx, _ly) {
  if (!k.vfxPool) return;
  const pal = PAL.qSolvent;
  const isLite = !!k.lite;

  const oxSim = fin(m.x) ? m.x : k.me(m).x;
  const ozSim = fin(m.y) ? m.y : k.me(m).y;
  const ang = k.ang(m);
  const dx = Math.cos(ang);
  const dz = Math.sin(ang);
  const len = (m.len || m.range || 480) * S;
  const width = (m.w || m.width || 130) * S;
  const halfW = width * 0.5;

  const ox = oxSim * S;
  const oz = ozSim * S;
  const yawZ = Math.atan2(dx, dz);
  const perpX = -dz;
  const perpZ = dx;
  const midX = ox + dx * len * 0.5;
  const midZ = oz + dz * len * 0.5;

  // Beats 3b-5 (900ms after 250ms delay -> 1150ms total)
  k.spawnEffect({
    dur: 0.90,
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.12,
    sustainEnd: 0.43, // 250 + 430 = 680ms
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox;
      d.oz = oz;
      d.dx = dx;
      d.dz = dz;
      d.perpX = perpX;
      d.perpZ = perpZ;
      d.len = len;
      d.width = width;
      d.halfW = halfW;
      d.ang = ang;
      d.yawZ = yawZ;
      d.midX = midX;
      d.midZ = midZ;
      d.fired = false;

      // Depth-softened 3D unrolling emerald receipt-tape carpet (4.8m x 1.3m, elevated 0.06m)
      d.carpet = ctx.mesh('solid', 'box', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        hdrBoost: 1.35,
        fresnelPower: 1.8,
        contactWidth: 0.35,
        additive: false,
      });

      // Hot #F4E04D (2.6x) core lane slam beam
      d.coreBeam = ctx.mesh('beam', 'beam', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        hdrBoost: pal.hdr,
        scrollSpeed: 5.0,
        contactWidth: 0.45,
        additive: true,
      });

      // 2-phase curl flowmap emerald ink column drift along the carpet
      d.inkDrift = ctx.mesh('vortex', 'plane', {
        outer: pal.dark,
        mid: pal.mid,
        inner: pal.core,
        hot: pal.core,
        hdrBoost: 1.15,
        swirlTwist: 0.6,
        spinSpeed: 0.35,
        radialSpeed: 0.85,
        flowStrength: 0.18,
        innerFade: 0.0,
        outerFade: 0.98,
        additive: true,
      });

      // 4 bold red-ink audit checkmarks (8 box strokes) + curling perforated tractor edges (8 strips)
      const edgePairs = isLite ? 2 : 4;
      d.edgePairs = edgePairs;
      d.glyphs = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 8 + edgePairs * 2,
        life: 0.90,
        hdr: 2.1,
        colorA: pal.check,
        colorB: pal.core,
      });

      // Beat 5: 10 drifting perforated paper-chad specks
      ctx.burstInstanced('box', {
        origin: { x: midX, y: 0.14, z: midZ },
        spreadRadius: len * 0.42,
        count: isLite ? 6 : 10,
        delay: 0.36,
        life: 0.52,
        speedMin: 0.35,
        speedMax: 1.35,
        upMin: 0.7,
        upMax: 1.9,
        gravity: 1.8,
        drag: 2.4,
        scaleMin: 0.07,
        scaleMax: 0.12,
        aspectX: 1.1,
        aspectY: 0.15,
        aspectZ: 1.1,
        colorA: pal.core,
        colorB: pal.mid,
        hdr: 1.25,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.015) {
        d.fired = true;
        k.bloomPulse(0.46, 0.14);
        k.lightWorld(d.midX, 0.85, d.midZ, pal.midHex, 12, 0.28);
        k.shake(0.06);
        triggerPost(
          k,
          d.midX, 0.35, d.midZ,
          0.32,
          pal.mid, pal.core,
          0.42, 0.24,
          0.18, 0.10, 0.006,
          0.35, 0.045, 1, d.ang,
        );
      } else if (d.fired && t < 0.015) {
        d.fired = false;
      }

      const unroll = easeOutExpo(remap(t, 0.0, 0.16));
      const curLen = Math.max(0.08, d.len * unroll);
      const curMidX = d.ox + d.dx * curLen * 0.5;
      const curMidZ = d.oz + d.dz * curLen * 0.5;
      const sustainOp = clamp01(beats.climax * 1.1 + beats.sustain);
      const dissolve = beats.aftermath;

      // Unrolling emerald receipt carpet (0.06m elevated slab)
      if (d.carpet) {
        d.carpet.setVisible(sustainOp > 0.01);
        d.carpet.setPos(curMidX, 0.06, curMidZ);
        d.carpet.setRot(0, d.yawZ, 0);
        d.carpet.setScale(d.width * 0.96, 0.035 + beats.climax * 0.04, curLen);
        d.carpet.setOpacity(sustainOp * 0.92);
        d.carpet.setDissolve(dissolve * 0.95);
        d.carpet.setHdr(lerp(1.1, 2.2, beats.climax));
        d.carpet.setTime(t);
      }

      // Climax hot core lane slam
      if (d.coreBeam) {
        const bOp = clamp01(beats.climax * 1.35 + beats.sustain * 0.45) * (1.0 - smoothstep(0.18, 0.48, t));
        d.coreBeam.setVisible(bOp > 0.01);
        d.coreBeam.setPos(d.ox, 0.14, d.oz);
        d.coreBeam.setRot(0, d.yawZ, 0);
        d.coreBeam.setScale(d.width * 1.55, 0.55 + beats.climax * 0.45, curLen);
        d.coreBeam.setProgress(unroll);
        d.coreBeam.setOpacity(bOp);
        d.coreBeam.setDissolve(dissolve);
        d.coreBeam.setHdr(lerp(1.5, pal.hdr, beats.climax));
        d.coreBeam.setTime(t);
      }

      // Curl flowmap ledger column shimmer
      if (d.inkDrift) {
        d.inkDrift.setVisible(sustainOp > 0.01);
        d.inkDrift.setPos(curMidX, 0.095, curMidZ);
        d.inkDrift.setRot(-HALF_PI, 0, -d.ang);
        d.inkDrift.setScale(curLen * 0.98, d.width * 0.88, 1.0);
        d.inkDrift.setOpacity(sustainOp * 0.65);
        d.inkDrift.setDissolve(dissolve);
        d.inkDrift.setTime(t);
      }

      // 4 sequential red-ink audit checkmarks + curling perforated paper edges
      if (d.glyphs) {
        const total = d.glyphs.count;
        const fade = 1.0 - dissolve;
        // First 8 instances: 4 extruded red-ink checkmarks (2 strokes each)
        for (let c = 0; c < 4; c += 1) {
          const frac = (c + 0.5) / 4.0;
          const popAt = 0.04 + c * 0.045;
          const pop = easeOutBack(remap(t, popAt, popAt + 0.09));
          const stampFlash = 1.0 - smoothstep(popAt, popAt + 0.14, t);
          const vis = t >= popAt ? clamp01(pop) * fade : 0;
          const dist = d.len * frac;
          const bx = d.ox + d.dx * dist;
          const bz = d.oz + d.dz * dist;
          const lift = 0.13 + stampFlash * 0.12 + dissolve * 0.14;
          const col = stampFlash > 0.35 ? pal.core : pal.check;
          const hdr = stampFlash > 0.35 ? 2.4 : 1.55;

          // Short descending leg of checkmark
          const s0 = vis * 0.36;
          d.glyphs.setInstance(
            c * 2,
            bx - d.dx * 0.10 - d.perpX * 0.12, lift, bz - d.dz * 0.10 - d.perpZ * 0.12,
            0, d.yawZ + 0.68, 0,
            s0 * 0.24, s0 * 0.18, s0 * 0.85,
            col, hdr,
          );
          // Long ascending stroke of checkmark
          const s1 = vis * 0.56;
          d.glyphs.setInstance(
            c * 2 + 1,
            bx + d.dx * 0.12 + d.perpX * 0.08, lift, bz + d.dz * 0.12 + d.perpZ * 0.08,
            0, d.yawZ - 0.52, 0,
            s1 * 0.20, s1 * 0.18, s1 * 1.15,
            col, hdr,
          );
        }

        // Remaining instances: perforated tractor-feed paper borders curling upward in Beat 5
        const segLen = (d.len / d.edgePairs) * 0.88;
        const curlAngle = dissolve * 0.95;
        const curlY = 0.065 + dissolve * 0.22;
        for (let e = 0; e < d.edgePairs; e += 1) {
          const frac = (e + 0.5) / d.edgePairs;
          const dist = d.len * frac;
          const vis = (unroll >= frac * 0.85 ? 1 : 0) * fade;
          const ex = d.ox + d.dx * dist;
          const ez = d.oz + d.dz * dist;
          const idxL = 8 + e * 2;
          const idxR = idxL + 1;
          const edgeCol = dissolve > 0.35 ? pal.dark : pal.mid;
          const edgeHdr = lerp(1.35, 0.7, dissolve);

          if (idxL < total) {
            d.glyphs.setInstance(
              idxL,
              ex + d.perpX * (d.halfW * 0.96), curlY, ez + d.perpZ * (d.halfW * 0.96),
              0, d.yawZ, curlAngle,
              0.12 * vis, 0.03 * vis, segLen * vis,
              edgeCol, edgeHdr,
            );
          }
          if (idxR < total) {
            d.glyphs.setInstance(
              idxR,
              ex - d.perpX * (d.halfW * 0.96), curlY, ez - d.perpZ * (d.halfW * 0.96),
              0, d.yawZ, -curlAngle,
              0.12 * vis, 0.03 * vis, segLen * vis,
              edgeCol, edgeHdr,
            );
          }
        }
      }
    },
  });
}

function hitQSolvent(k, m) {
  if (!k.vfxPool) return;
  const pal = PAL.qSolvent;
  const tid = m.id;
  if (tid) k.socketPos(tid, 'feet', _v0);
  else {
    const p = k.at(m);
    _v0.set(p.x * S, 0.05, p.y * S);
  }
  const hx = _v0.x;
  const hz = _v0.z;

  if (tid) k.pulseRim(tid, pal.midHex, 0.95, 0.22);

  // Subtle emerald receipt-tag tick at target feet + checkmark spark
  k.spawnEffect({
    dur: 0.45,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.28,
    hdrPeak: 2.0,
    onInit(ctx) {
      const d = ctx.data;
      d.tid = tid;
      d.hx = hx;
      d.hz = hz;
      d.tag = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        additive: true,
      });
      ctx.burstInstanced('glint', {
        origin: { x: hx, y: 0.65, z: hz },
        count: 6,
        delay: 0.0,
        life: 0.30,
        speedMin: 1.4,
        speedMax: 3.4,
        upMin: 0.8,
        upMax: 2.2,
        scaleMin: 0.14,
        scaleMax: 0.24,
        colorA: pal.core,
        colorB: pal.check,
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.tid && k.ent(d.tid)) {
        k.socketPos(d.tid, 'feet', _v0);
        d.hx = _v0.x;
        d.hz = _v0.z;
      }
      if (d.tag) {
        const op = clamp01(1.0 - beats.aftermath);
        d.tag.setVisible(op > 0.01);
        d.tag.setPos(d.hx, 0.07, d.hz);
        d.tag.setRot(-HALF_PI, 0, t * 1.5);
        d.tag.setScale(0.72 + beats.climax * 0.25);
        d.tag.setOpacity(op * 0.85);
        d.tag.setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 3. Q (OVERDRAFT) — Write-Off (`dash`, Fault-Line Rupture: 380px Red-Crayon Trench)
// ---------------------------------------------------------------------------
function castQOverdraft(k, m) {
  if (!k.vfxPool) return true;
  if (m.k === 'hit') {
    hitQOverdraft(k, m);
    return true;
  }

  const sid = m.sid;
  const pal = PAL.qOverdraft;
  const isLite = !!k.lite;

  const pMe = k.me(m);
  const x0Sim = fin(m.x0) ? m.x0 : pMe.x;
  const y0Sim = fin(m.y0) ? m.y0 : pMe.y;
  const x1Sim = fin(m.x1) ? m.x1 : (x0Sim + Math.cos(k.ang(m)) * (m.range || 380));
  const y1Sim = fin(m.y1) ? m.y1 : (y0Sim + Math.sin(k.ang(m)) * (m.range || 380));

  const x0 = x0Sim * S;
  const z0 = y0Sim * S;
  const x1 = x1Sim * S;
  const z1 = y1Sim * S;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.max(0.45, Math.hypot(dx, dz));
  const dirX = dx / dist;
  const dirZ = dz / dist;
  const ang = Math.atan2(dz, dx);
  const yawZ = Math.atan2(dirX, dirZ);
  const hitWidth = (m.hitRadius ? m.hitRadius * 2 : 170) * S; // 2 * 85px = 1.70m
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;

  // Beat 1: 50ms pen-grind lean + crimson rim ignition
  k.recoil(sid, 'q', 0.7);
  k.pulseRim(sid, pal.midHex, 1.4, 0.25);

  k.spawnEffect({
    dur: 1.05,
    buildupEnd: 0.032,
    telegraphEnd: 0.045,
    holdStart: 0.012,
    holdEnd: 0.05, // 50ms pen-grind lean hold
    climaxEnd: 0.14,
    sustainEnd: 0.45,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.mx = mx;
      d.mz = mz;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.dist = dist;
      d.hitWidth = hitWidth;
      d.ang = ang;
      d.yawZ = yawZ;
      d.fired = false;

      // Beat 2: Crisp 380x170px jagged crimson strikethrough corridor guide
      d.guide = ctx.mesh('ribbon', 'plane', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: 1.45,
        scrollSpeed: 5.2,
        additive: true,
      });

      // Beat 3: Blazing #FFF0CC (2.8x) leading slash wedge tearing down the corridor
      d.wedge = ctx.mesh('ribbon', 'coneWedge', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: pal.hdr,
        scrollSpeed: 5.6,
        additive: true,
      });

      // Beat 4: Segmented zigzag fault-line floor trench — dark #3B0E0E crust + hot #FF533C seam
      d.crust = ctx.mesh('solid', 'faultSlab', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        hdrBoost: 1.15,
        fresnelPower: 2.0,
        contactWidth: 0.42,
        additive: false,
      });
      d.fissure = ctx.mesh('solid', 'faultSlab', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        hdrBoost: pal.hdr,
        fresnelPower: 1.6,
        contactWidth: 0.35,
        additive: true,
      });

      // Red-crayon dynamic ribbon trail sweeping at weapon height
      d.trail = ctx.trail({
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: 2.2,
        scrollSpeed: 4.4,
        additive: true,
      });

      // 14 tumbling crimson wax-crayon shards ejected laterally along the trench
      ctx.burstInstanced('debris', {
        origin: { x: mx, y: 0.32, z: mz },
        spreadRadius: dist * 0.42,
        count: isLite ? 8 : 14,
        delay: 0.055,
        life: 0.62,
        speedMin: 2.0,
        speedMax: 5.2,
        upMin: 1.8,
        upMax: 4.5,
        gravity: 11.8,
        drag: 1.4,
        floorClamp: true,
        scaleMin: 0.14,
        scaleMax: 0.28,
        aspectX: 0.85,
        aspectY: 0.55,
        aspectZ: 1.65,
        colorA: pal.mid,
        colorB: pal.dark,
        hdr: 1.7,
      });

      // Beat 5: 8 tiny rising crimson wax embers
      ctx.burstInstanced('glint', {
        origin: { x: mx, y: 0.16, z: mz },
        spreadRadius: dist * 0.44,
        count: isLite ? 5 : 8,
        delay: 0.42,
        life: 0.58,
        speedMin: 0.25,
        speedMax: 1.1,
        upMin: 0.9,
        upMax: 2.2,
        gravity: -0.4,
        drag: 1.6,
        floorClamp: false,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: pal.core,
        colorB: pal.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.05) {
        d.fired = true;
        k.bloomPulse(0.50, 0.16);
        k.lightWorld(d.mx, 0.95, d.mz, pal.midHex, 14, 0.25);
        k.shake(0.11);
        triggerPost(
          k,
          d.mx, 0.55, d.mz,
          0.32,
          pal.mid, pal.core,
          0.48, 0.24,
          0.26, 0.14, 0.009,
          0.45, 0.05, 1, d.ang,
        );
      } else if (d.fired && t < 0.05) {
        d.fired = false;
      }

      const dashU = easeOutExpo(remap(t, 0.05, 0.17));
      const sustainOp = clamp01(beats.climax * 1.15 + beats.sustain);
      const dissolve = beats.aftermath;

      // Beat 2 guide corridor (flashes crisply then clears at launch)
      if (d.guide) {
        const gOp = t < 0.14 ? smoothstep(0.0, 0.018, t) * (1.0 - smoothstep(0.05, 0.14, t)) : 0;
        const holdDim = lerp(1.0, 0.28, beats.holdDip);
        d.guide.setVisible(gOp > 0.01);
        d.guide.setPos(d.mx, 0.06, d.mz);
        d.guide.setRot(-HALF_PI, 0, -d.ang);
        d.guide.setScale(d.dist, d.hitWidth * (1.0 - 0.08 * beats.holdDip), 1.0);
        d.guide.setOpacity(gOp * 0.72 * holdDim);
        d.guide.setTime(t * 2.0);
      }

      // Beat 3 blazing leading slash wedge
      if (d.wedge) {
        const wOp = t >= 0.048 ? smoothstep(0.048, 0.065, t) * (1.0 - smoothstep(0.14, 0.28, t)) : 0;
        const headX = lerp(d.x0, d.x1, dashU);
        const headZ = lerp(d.z0, d.z1, dashU);
        d.wedge.setVisible(wOp > 0.01);
        d.wedge.setPos(headX - d.dirX * 0.55, 0.45, headZ - d.dirZ * 0.55);
        d.wedge.setRot(0, d.yawZ, 0);
        d.wedge.setScale(d.hitWidth * 0.92, 1.35, 1.45);
        d.wedge.setOpacity(wOp * 0.95);
        d.wedge.setDissolve(smoothstep(0.12, 0.28, t));
        d.wedge.setHdr(lerp(1.7, pal.hdr, beats.climax));
        d.wedge.setTime(t * 1.8);
      }

      // Beat 4-5 zigzag fault-line floor trench (beveled dark crust + glowing crimson inner seam)
      const trenchLen = Math.max(0.1, d.dist * dashU);
      const trenchH = lerp(0.55, 0.22, dissolve);
      if (d.crust) {
        d.crust.setVisible(t >= 0.05 && sustainOp > 0.01);
        d.crust.setPos(d.x0, 0.02, d.z0);
        d.crust.setRot(0, d.yawZ, 0);
        d.crust.setScale(d.hitWidth * 1.42, trenchH, trenchLen);
        d.crust.setOpacity(sustainOp * 0.96);
        d.crust.setDissolve(dissolve * 0.95);
        d.crust.setTime(t);
      }
      if (d.fissure) {
        d.fissure.setVisible(t >= 0.05 && sustainOp > 0.01);
        d.fissure.setPos(d.x0, 0.045, d.z0);
        d.fissure.setRot(0, d.yawZ, 0);
        d.fissure.setScale(d.hitWidth * 0.78, trenchH * 1.18, trenchLen);
        d.fissure.setOpacity(sustainOp * (0.95 - dissolve * 0.35));
        d.fissure.setDissolve(dissolve * 0.90);
        d.fissure.setHdr(lerp(1.4, pal.hdr, beats.climax));
        d.fissure.setTime(t * 1.4);
      }

      // Red-crayon slash trail
      if (d.trail) {
        const uTail = remap(t, 0.14, 0.42);
        populateLinearTrail(
          d.trail,
          d.x0, 0.62, d.z0,
          d.x1, 0.62, d.z1,
          0.16,
          uTail, dashU,
          0.46 * (1.0 - dissolve * 0.7),
          ctx.cameraPos,
          isLite ? 8 : 14,
        );
        d.trail.setOpacity(clamp01(1.0 - dissolve));
        d.trail.setDissolve(dissolve * 0.92);
        d.trail.setTime(t);
      }
    },
  });

  return true;
}

function hitQOverdraft(k, m) {
  if (!k.vfxPool) return;
  const pal = PAL.qOverdraft;
  const tid = m.id;
  if (tid) k.socketPos(tid, 'chest', _v0);
  else {
    const p = k.at(m);
    _v0.set(p.x * S, 0.85, p.y * S);
  }
  const hx = _v0.x;
  const hy = _v0.y;
  const hz = _v0.z;
  if (tid) k.pulseRim(tid, pal.midHex, 1.3, 0.22);

  // Sharp diagonal red strikethrough cross across victim chest
  k.spawnEffect({
    dur: 0.38,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.11,
    sustainEnd: 0.22,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.tid = tid;
      d.strike = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 2,
        life: 0.38,
        hdr: 2.5,
        colorA: pal.core,
        colorB: pal.mid,
      });
      ctx.burstInstanced('shard', {
        origin: { x: hx, y: hy, z: hz },
        count: 6,
        delay: 0.0,
        life: 0.32,
        speedMin: 2.2,
        speedMax: 4.8,
        upMin: 1.2,
        upMax: 3.0,
        gravity: 9.5,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: pal.core,
        colorB: pal.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.tid && k.ent(d.tid)) {
        k.socketPos(d.tid, 'chest', _v0);
        d.hx = _v0.x;
        d.hy = _v0.y;
        d.hz = _v0.z;
      }
      if (d.strike) {
        const pop = easeOutExpo(remap(t, 0.0, 0.08));
        const fade = 1.0 - beats.aftermath;
        const len = 1.05 * pop * fade;
        const thick = 0.11 * fade;
        const col = beats.climax > 0.35 ? pal.core : pal.mid;
        const hdr = lerp(1.5, pal.hdr, beats.climax);
        d.strike.setInstance(0, d.hx, d.hy, d.hz, 0.35, 0.78, 0.62, len, thick, thick, col, hdr);
        d.strike.setInstance(1, d.hx, d.hy, d.hz, -0.35, -0.78, -0.62, len, thick, thick, col, hdr);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 4. W (SOLVENT) — Quarterly Close (`self`, Curved Refractive Dome/Wall: 2s Vault Shutters)
// ---------------------------------------------------------------------------
function castWSolvent(k, m) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  const pal = PAL.wSolvent;
  const isLite = !!k.lite;
  const activeSec = Math.max(0.8, (m.duration || m.ms || 2000) / 1000);
  const totalDur = activeSec + 0.48;

  stopTracked(_activeVaults, sid);

  // Beat 1: Shield inward snap + golden rim flash
  k.recoil(sid, 'w', 0.45);
  k.pulseRim(sid, pal.midHex, 1.2, 0.3);

  k.socketPos(sid, 'feet', _v0);
  const startFx = _v0.x;
  const startFz = _v0.z;
  k.socketPos(sid, 'chest', _v1);
  const startCx = _v1.x;
  const startCy = _v1.y;
  const startCz = _v1.z;
  const casterEnt = k.ent(sid);
  const initHp = casterEnt && fin(casterEnt.hp) ? casterEnt.hp : -1;

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.032,
    telegraphEnd: 0.045,
    holdStart: 0.012,
    holdEnd: 0.05, // 50ms mechanical vault-bolt click
    climaxEnd: 0.15,
    sustainEnd: activeSec,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.fx = startFx;
      d.fz = startFz;
      d.cx = startCx;
      d.cy = startCy;
      d.cz = startCz;
      d.fired = false;
      d.lastHp = initHp;
      d.hitRippleT = -10;
      d.activeSec = activeSec;
      d.seed = (ctx.rng() * 1000000) | 0;

      // Beat 2: Compact 1.1m golden stance perimeter bezel under feet
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: 0.65,
        additive: true,
      });

      // Beat 3-4: Curved faceted Fresnel vault cupola with DEPTH_FADE_GLSL floor contact rim
      d.cupola = ctx.mesh('dome', 'energyDome', {
        base: pal.dark,
        rim: pal.mid,
        hot: pal.core,
        fresnelPower: 2.2,
        contactWidth: 0.55,
        hdrBoost: pal.hdr,
        additive: false,
      });

      // 4 hinged gold-trimmed bank-ledger vault shutters (panel + gold louver + hot lock rivet)
      const perShutter = isLite ? 3 : 4;
      d.perShutter = perShutter;
      d.shutters = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 4 * perShutter,
        life: totalDur,
        hdr: 1.75,
        colorA: pal.mid,
        colorB: pal.core,
      });

      // Beat 1: Golden ledger lines contracting inward to chest
      d.inward = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: startCx, y: startCy, z: startCz },
        count: isLite ? 5 : 8,
        life: 0.16,
        radius: 1.3,
        height: 0.5,
        speed: 4.2,
        scaleMin: 0.14,
        scaleMax: 0.24,
        colorA: pal.mid,
        colorB: pal.core,
        hdr: 1.9,
      });

      // Beat 3: Upward emerald-gold +30% budget gain chevron sparks
      d.gainBurst = ctx.burstInstanced('shard', {
        origin: { x: startCx, y: startCy + 0.1, z: startCz },
        count: isLite ? 5 : 8,
        delay: 0.05,
        life: 0.48,
        speedMin: 0.4,
        speedMax: 1.1,
        upMin: 2.2,
        upMax: 3.8,
        gravity: 1.5,
        drag: 1.4,
        floorClamp: false,
        scaleMin: 0.12,
        scaleMax: 0.20,
        colorA: '#7ED957',
        colorB: pal.mid,
        hdr: 2.2,
      });

      // Beat 5: Settling gold ledger dust tracking Ledger's live position
      d.goldDust = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: isLite ? 5 : 10,
        life: totalDur,
        hdr: 1.65,
        colorA: pal.mid,
        colorB: pal.core,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const ent = d.sid ? k.ent(d.sid) : null;
      if (ent) {
        k.socketPos(d.sid, 'feet', _v0);
        d.fx = _v0.x;
        d.fz = _v0.z;
        k.socketPos(d.sid, 'chest', _v1);
        d.cx = _v1.x;
        d.cy = _v1.y;
        d.cz = _v1.z;
        // Detect incoming damage during DR window to pulse localized hexagonal shutter ripple
        if (fin(ent.hp)) {
          if (d.lastHp >= 0 && ent.hp < d.lastHp - 1) {
            d.hitRippleT = t;
            k.pulseRim(d.sid, pal.coreHex, 1.35, 0.16);
          }
          d.lastHp = ent.hp;
        }
      }

      if (d.inward && t < 0.18) {
        d.inward.setOrigin(d.cx, d.cy, d.cz);
      }

      if (!d.fired && t >= 0.05) {
        d.fired = true;
        k.bloomPulse(0.42, 0.12);
        k.lightWorld(d.cx, d.cy + 0.35, d.cz, pal.midHex, 11, 0.28);
      } else if (d.fired && t < 0.05) {
        d.fired = false;
      }

      const hitRipple = t >= d.hitRippleT && t < d.hitRippleT + 0.24
        ? (1.0 - smoothstep(0.0, 0.24, t - d.hitRippleT))
        : 0;
      const clampU = easeOutBack(remap(t, 0.05, 0.16));
      const dissolve = beats.aftermath;
      const sustainOp = clamp01(beats.climax * 1.1 + beats.sustain);

      // Ground perimeter bezel (1.1m radius)
      if (d.bezel) {
        const bOp = clamp01(beats.telegraph * 0.9 + sustainOp * 0.72) * (1.0 - dissolve);
        d.bezel.setVisible(bOp > 0.01);
        d.bezel.setPos(d.fx, 0.055, d.fz);
        d.bezel.setRot(-HALF_PI, 0, t * 0.45);
        d.bezel.setScale(2.2 * (1.0 - 0.06 * beats.holdDip + hitRipple * 0.07));
        d.bezel.setOpacity(bOp * lerp(1.0, 0.25, beats.holdDip));
        d.bezel.setTime(t);
      }

      // Curved Fresnel vault cupola
      if (d.cupola) {
        const domeR = 1.08 * lerp(1.18, 1.0, clamp01(clampU)) + hitRipple * 0.06 + dissolve * 0.18;
        d.cupola.setVisible(t >= 0.045 && sustainOp > 0.01);
        d.cupola.setPos(d.fx, 0.04, d.fz);
        d.cupola.setRot(0, t * 0.32, 0);
        d.cupola.setScale(domeR, domeR * 1.24, domeR);
        d.cupola.setOpacity(sustainOp * (0.82 + hitRipple * 0.22));
        d.cupola.setDissolve(dissolve * 0.96);
        d.cupola.setHdr(lerp(1.25, pal.hdr, Math.max(beats.climax, hitRipple * 0.85)));
        d.cupola.setTime(t + hitRipple * 0.6);
      }

      // 4 hinged bank-ledger vault shutters clamping inward at 50ms and swinging open 20 deg in Beat 5
      if (d.shutters) {
        const openAngle = lerp(0.45, 0.0, clamp01(clampU)) + dissolve * 0.35; // 20 deg = 0.35 rad outward
        const radius = lerp(1.38, 1.02, clamp01(clampU)) + dissolve * 0.26 + hitRipple * 0.06;
        const fade = t >= 0.045 ? (1.0 - dissolve) : 0;
        const spin = t * 0.22;

        for (let i = 0; i < 4; i += 1) {
          const a = spin + i * HALF_PI + PI * 0.25;
          const nx = Math.cos(a);
          const nz = Math.sin(a);
          const yaw = Math.atan2(nx, nz);
          const base = i * d.perShutter;
          const px = d.fx + nx * radius;
          const pz = d.fz + nz * radius;
          const plateY = d.cy + 0.04;

          // 0: Solid dark-gold vault plate (#2E2608)
          d.shutters.setInstance(
            base,
            px, plateY, pz,
            -openAngle, yaw, 0,
            0.86 * fade, 1.02 * fade, 0.07 * fade,
            pal.dark, 0.92 + hitRipple * 0.35,
          );
          // 1: Beveled gold ledger trim frame (#F4E04D)
          d.shutters.setInstance(
            base + 1,
            px + nx * 0.03, plateY + 0.42, pz + nz * 0.03,
            -openAngle, yaw, 0,
            0.94 * fade, 0.11 * fade, 0.11 * fade,
            pal.mid, 1.25 + beats.climax * 0.65 + hitRipple * 0.6,
          );
          // 2: Hot seam lock rivet (#E0FFF0 2.4x)
          const rivetHdr = lerp(1.35, pal.hdr, Math.max(beats.climax, hitRipple));
          d.shutters.setInstance(
            base + 2,
            px + nx * 0.05, plateY, pz + nz * 0.05,
            -openAngle, yaw, PI * 0.25,
            0.16 * fade, 0.16 * fade, 0.12 * fade,
            pal.core, rivetHdr,
          );
          // 3 (Desktop): Bottom brass hinge bar
          if (d.perShutter >= 4) {
            d.shutters.setInstance(
              base + 3,
              px + nx * 0.03, plateY - 0.42, pz + nz * 0.03,
              -openAngle, yaw, 0,
              0.94 * fade, 0.10 * fade, 0.11 * fade,
              pal.mid, 1.15 + hitRipple * 0.4,
            );
          }
        }
      }

      // Beat 5: Live-anchored settling gold ledger dust
      if (d.goldDust) {
        const count = d.goldDust.count;
        const dustT = Math.max(0, t - d.activeSec);
        const dustU = clamp01(dustT / 0.46);
        const dustVis = dustT > 0 ? smoothstep(0.0, 0.12, dustU) * (1.0 - smoothstep(0.55, 1.0, dustU)) : 0;
        for (let i = 0; i < count; i += 1) {
          const ang = hash01(d.seed, i * 3) * TAU + dustU * 0.6;
          const r = 0.45 + hash01(d.seed, i * 3 + 1) * 0.85 + dustU * 0.35;
          const startY = 0.75 + hash01(d.seed, i * 3 + 2) * 0.75;
          const py = Math.max(0.06, startY - dustU * dustU * 1.15);
          const s = (0.12 + 0.08 * hash01(d.seed, i * 3 + 3)) * dustVis;
          d.goldDust.setInstance(
            i,
            d.fx + Math.cos(ang) * r,
            py,
            d.fz + Math.sin(ang) * r,
            0, 0, 0,
            s, s, s,
            i % 2 === 0 ? pal.mid : pal.core,
            1.6,
          );
        }
      }
    },
    onDispose() {
      if (sid !== undefined && _activeVaults.get(sid) === handle) {
        _activeVaults.delete(sid);
      }
    },
  });

  if (sid !== undefined && handle) {
    capMap(_activeVaults, 16);
    _activeVaults.set(sid, handle);
  }
  return true;
}

// ---------------------------------------------------------------------------
// 5. W (OVERDRAFT) — Bailout (`self`, Architectural Drop: Parachuting Federal Crate)
// ---------------------------------------------------------------------------
function castWOverdraft(k, m) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  const pal = PAL.wOverdraft;
  const isLite = !!k.lite;

  stopTracked(_activeVaults, sid);

  // Beat 1: Raises arms, blood-price rim pulse
  k.recoil(sid, 'w', 0.65);
  k.pulseRim(sid, pal.midHex, 1.45, 0.35);

  k.socketPos(sid, 'feet', _v0);
  const startFx = _v0.x;
  const startFz = _v0.z;
  k.socketPos(sid, 'chest', _v1);
  const startCx = _v1.x;
  const startCy = _v1.y;
  const startCz = _v1.z;

  k.spawnEffect({
    dur: 1.05,
    buildupEnd: 0.045,
    telegraphEnd: 0.06,
    holdStart: 0.015,
    holdEnd: 0.07, // 70ms siren-drop hold before touchdown
    climaxEnd: 0.17,
    sustainEnd: 0.52,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.fx = startFx;
      d.fz = startFz;
      d.cx = startCx;
      d.cy = startCy;
      d.cz = startCz;
      d.fired = false;
      d.restored = false;

      // Beat 2: Octagonal hazard drop-pad stencil (1.15m radius) under feet
      d.pad = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: -1.1,
        additive: true,
      });

      // Architectural Drop: Armored crimson-gold federal relief crate chassis
      d.crate = ctx.mesh('solid', 'dropMonolith', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        hdrBoost: 1.55,
        fresnelPower: 2.0,
        contactWidth: 0.45,
        additive: false,
      });

      // Parachute canopy dome overhead during descent -> relief rim flash at touchdown
      d.canopy = ctx.mesh('dome', 'domeHalf', {
        base: pal.dark,
        rim: pal.mid,
        hot: pal.core,
        fresnelPower: 2.0,
        contactWidth: 0.5,
        hdrBoost: 1.85,
        additive: false,
      });

      // Beat 3-4: Vertical bailout beam -> clean emerald-gold budget restoration column
      d.beam = ctx.mesh('beam', 'beam', {
        dark: '#123320',
        mid: pal.restoreMid,
        core: pal.core,
        hdrBoost: pal.hdr,
        scrollSpeed: 4.5,
        contactWidth: 0.55,
        additive: true,
      });

      // 4 hinged crate side panels splitting open radially (0 -> 78 deg) + 4 hazard corner struts
      d.panels = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 8,
        life: 1.05,
        hdr: 1.85,
        colorA: pal.dark,
        colorB: pal.mid,
      });

      // Beat 1: Crimson blood-price tether drawing 12% HP red sparks inward to chest
      d.bloodPull = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: startCx, y: startCy, z: startCz },
        count: isLite ? 5 : 8,
        life: 0.14,
        radius: 1.25,
        height: 0.65,
        speed: 4.8,
        scaleMin: 0.14,
        scaleMax: 0.25,
        colorA: pal.mid,
        colorB: pal.core,
        hdr: 2.2,
      });

      // Beat 3: Crimson 12% HP-burn spark burst at touchdown
      ctx.burstInstanced('shard', {
        origin: { x: startCx, y: startCy, z: startCz },
        count: isLite ? 7 : 12,
        delay: 0.07,
        life: 0.52,
        speedMin: 2.2,
        speedMax: 5.4,
        upMin: 1.8,
        upMax: 4.8,
        gravity: 10.5,
        drag: 1.5,
        floorClamp: true,
        scaleMin: 0.14,
        scaleMax: 0.26,
        colorA: pal.mid,
        colorB: pal.core,
        hdr: 2.3,
      });

      // Beat 5: Rising crimson emergency flare smoke (depth-faded)
      d.smoke = ctx.mesh('smoke', 'plane', {
        shadow: pal.dark,
        lit: pal.mid,
        softRange: 0.85,
        additive: false,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid && k.ent(d.sid)) {
        k.socketPos(d.sid, 'feet', _v0);
        d.fx = _v0.x;
        d.fz = _v0.z;
        k.socketPos(d.sid, 'chest', _v1);
        d.cx = _v1.x;
        d.cy = _v1.y;
        d.cz = _v1.z;
      }

      if (d.bloodPull && t < 0.15) {
        d.bloodPull.setOrigin(d.cx, d.cy, d.cz);
      }

      if (!d.fired && t >= 0.07) {
        d.fired = true;
        k.bloomPulse(0.52, 0.18);
        k.lightWorld(d.fx, 1.35, d.fz, pal.coreHex, 15, 0.35);
        k.shake(0.11);
        triggerPost(
          k,
          d.fx, 0.85, d.fz,
          0.36,
          pal.mid, pal.core,
          0.56, 0.28,
          0.30, 0.16, 0.008,
          0.42, 0.055, 0, 0,
        );
      } else if (d.fired && t < 0.07) {
        d.fired = false;
      }

      if (!d.restored && t >= 0.22) {
        d.restored = true;
        k.pulseRim(d.sid, pal.restoreHex, 1.35, 0.42);
      } else if (d.restored && t < 0.22) {
        d.restored = false;
      }

      const dropU = easeInQuad(remap(t, 0.0, 0.07));
      const splitU = easeOutExpo(remap(t, 0.10, 0.34));
      const dissolve = beats.aftermath;
      const sustainOp = clamp01(beats.climax * 1.1 + beats.sustain);

      // Octagonal hazard drop-pad stencil (1.15m radius)
      if (d.pad) {
        const pOp = clamp01(beats.telegraph * 0.95 + beats.climax * 0.8) * (1.0 - smoothstep(0.28, 0.65, t));
        d.pad.setVisible(pOp > 0.01);
        d.pad.setPos(d.fx, 0.06, d.fz);
        d.pad.setRot(-HALF_PI, 0, t * 1.2);
        d.pad.setScale(2.3 * (1.0 - 0.08 * beats.holdDip + beats.climax * 0.14));
        d.pad.setOpacity(pOp * lerp(1.0, 0.25, beats.holdDip));
        d.pad.setTime(t * 2.0);
      }

      // Parachuting relief crate slamming down onto Ledger
      const crateY = lerp(5.2, 0.04, dropU);
      if (d.crate) {
        const cOp = t < 0.07 ? smoothstep(0.0, 0.025, t) : (1.0 - smoothstep(0.18, 0.56, t));
        d.crate.setVisible(cOp > 0.01);
        d.crate.setPos(d.fx, crateY, d.fz);
        d.crate.setRot(0, PI * 0.25, 0);
        const squash = t >= 0.07 ? (1.0 + beats.climax * 0.22) : 1.0;
        const stretch = t >= 0.07 ? (1.0 - beats.climax * 0.18) : 1.12;
        d.crate.setScale(1.18 * squash, 0.92 * stretch, 1.18 * squash);
        d.crate.setOpacity(cOp * 0.92);
        d.crate.setDissolve(smoothstep(0.22, 0.58, t));
        d.crate.setHdr(lerp(1.2, pal.hdr, beats.climax));
        d.crate.setTime(t);
      }

      // Parachute canopy descending above crate, then snapping open at touchdown
      if (d.canopy) {
        const canOp = t < 0.20 ? smoothstep(0.0, 0.02, t) * (1.0 - smoothstep(0.07, 0.20, t)) : 0;
        d.canopy.setVisible(canOp > 0.01);
        d.canopy.setPos(d.fx, crateY + 1.55 + remap(t, 0.07, 0.20) * 1.4, d.fz);
        d.canopy.setScale(1.35 + remap(t, 0.07, 0.20) * 0.65, 1.0, 1.35 + remap(t, 0.07, 0.20) * 0.65);
        d.canopy.setOpacity(canOp * 0.88);
        d.canopy.setDissolve(remap(t, 0.07, 0.20));
        d.canopy.setTime(t);
      }

      // Vertical bailout beam -> emerald-gold budget restoration column (pointing upward +Y)
      if (d.beam) {
        const bOp = t >= 0.068 ? sustainOp : 0;
        d.beam.setVisible(bOp > 0.01);
        d.beam.setPos(d.fx, 0.04, d.fz);
        d.beam.setRot(-HALF_PI, 0, 0); // Beam built along +Z -> rotateX(-PI/2) aligns +Z to +Y
        const rBeam = 3.2 * (1.0 + beats.climax * 0.55 - dissolve * 0.35);
        d.beam.setScale(rBeam, rBeam, 4.6 * (0.75 + 0.25 * (1.0 - dissolve)));
        d.beam.setProgress(easeOutExpo(remap(t, 0.07, 0.18)));
        d.beam.setOpacity(bOp * 0.92);
        d.beam.setDissolve(dissolve * 0.95);
        d.beam.setHdr(lerp(1.4, pal.hdr, beats.climax));
        d.beam.setTime(t * 1.3);
      }

      // 4 hinged crate side panels splitting open radially into 4 flat doors + 4 emergency stripes
      if (d.panels) {
        const fade = t >= 0.07 ? (1.0 - dissolve) : 0;
        const hingeTilt = splitU * 1.36; // 0 -> 78 deg radial split-open
        const rad = 0.68 + splitU * 0.56;
        for (let i = 0; i < 4; i += 1) {
          const a = i * HALF_PI + PI * 0.25;
          const nx = Math.cos(a);
          const nz = Math.sin(a);
          const yaw = Math.atan2(nx, nz);
          const px = d.fx + nx * rad;
          const pz = d.fz + nz * rad;
          const py = lerp(0.68, 0.22, splitU);

          // Crimson-dark chassis panel
          d.panels.setInstance(
            i,
            px, py, pz,
            hingeTilt, yaw, 0,
            0.88 * fade, 1.05 * fade, 0.09 * fade,
            pal.dark, 0.95,
          );
          // High-vis crimson-gold emergency stripe bar
          d.panels.setInstance(
            i + 4,
            px + nx * 0.05, py + 0.14 * (1.0 - splitU * 0.6), pz + nz * 0.05,
            hingeTilt, yaw, 0,
            0.94 * fade, 0.16 * fade, 0.11 * fade,
            beats.climax > 0.3 ? pal.core : pal.mid,
            lerp(1.45, pal.hdr, beats.climax),
          );
        }
      }

      // Beat 5: Rising crimson emergency flare smoke
      if (d.smoke) {
        const smOp = smoothstep(0.32, 0.52, t) * (1.0 - smoothstep(0.72, 1.05, t));
        d.smoke.setVisible(smOp > 0.01);
        d.smoke.setPos(d.fx, 0.65 + dissolve * 1.55, d.fz);
        d.smoke.mesh.lookAt(ctx.cameraPos);
        d.smoke.setScale(1.35 + dissolve * 1.15);
        d.smoke.setOpacity(smOp * 0.62);
        d.smoke.setDissolve(dissolve * 0.92);
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 6. E — Compound Interest (`zone`, Flocking Swarm: 60 Coins & Rising Bars, 3s)
// ---------------------------------------------------------------------------
function castEInterest(k, m) {
  if (!k.vfxPool) return false;

  if (m.k === 'trapEnd') {
    if (m.tid !== undefined) stopTracked(_activeZones, m.tid);
    if (m.sid !== undefined) stopTracked(_activeZonesBySid, m.sid);
    return false; // Let router.js call tg.end(m.tid)
  }

  const sid = m.sid;
  const tid = m.tid;
  const pal = PAL.eInterest;
  const isLite = !!k.lite;
  const rad = (m.r || m.radius || 250) * S; // 2.50 m
  const activeSec = Math.max(0.8, (m.ms || m.duration || 3000) / 1000);
  const tickSec = Math.max(0.25, (m.tickMs || 500) / 1000);
  const totalDur = activeSec + 0.55; // 3.55s total including Beat 5 coin scatter

  if (tid !== undefined) stopTracked(_activeZones, tid);
  if (sid !== undefined) stopTracked(_activeZonesBySid, sid);

  const p0 = k.me(m);
  const startFx = (fin(m.x) ? m.x : p0.x) * S;
  const startFz = (fin(m.y) ? m.y : p0.y) * S;

  // Beat 1: Calculator tap recoil + emerald-lime rim pulse
  k.recoil(sid, 'e', 0.42);
  k.pulseRim(sid, pal.midHex, 1.1, 0.25);

  const coinCount = isLite ? 20 : 36;
  const barCount = isLite ? 16 : 24; // 36 + 24 = 60 desktop / 20 + 16 = 36 mobile!

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.035,
    telegraphEnd: 0.048,
    holdStart: 0.012,
    holdEnd: 0.055, // 55ms coin-stack chime compression
    climaxEnd: 0.16,
    sustainEnd: activeSec,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.tid = tid;
      d.fx = startFx;
      d.fz = startFz;
      d.rad = rad;
      d.activeSec = activeSec;
      d.tickSec = tickSec;
      d.fired = false;
      d.lastTickIdx = 0;

      // Ground low-alpha dark emerald compound-curve axis grid (exact 2.5m radius)
      d.grid = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: 0.45,
        additive: true,
      });

      // Radial chime ring & DEPTH_FADE_GLSL floor perimeter pulsing on every 500ms tick
      d.ring = ctx.mesh('vortex', 'polarRing', {
        outer: pal.dark,
        mid: pal.mid,
        inner: pal.gold,
        hot: pal.core,
        hdrBoost: 1.45,
        swirlTwist: 2.2,
        spinSpeed: 1.8,
        radialSpeed: 0.55,
        flowStrength: 0.14,
        innerFade: 0.62,
        outerFade: 0.99,
        serration: 0.18,
        additive: true,
      });

      // Group A: Spinning emerald-gold percentage coins (36 desktop / 20 mobile)
      d.coins = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: coinCount,
        life: totalDur,
        hdr: 1.85,
        colorA: pal.gold,
        colorB: pal.mid,
      });

      // Group B: Rising exponential compound-interest step-bar columns (24 desktop / 16 mobile)
      d.bars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: barCount,
        life: totalDur,
        hdr: 1.65,
        colorA: pal.dark,
        colorB: pal.mid,
      });

      // Group C: Coin-stack anticipation glints + tick chime sparkles
      d.glints = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: isLite ? 6 : 12,
        life: totalDur,
        hdr: 2.2,
        colorA: pal.core,
        colorB: pal.mid,
      });

      d.seed = (ctx.rng() * 1000000) | 0;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid && k.ent(d.sid)) {
        k.socketPos(d.sid, 'feet', _v0);
        d.fx = _v0.x;
        d.fz = _v0.z;
      }

      const localT = Math.max(0, t - 0.055);
      const activeT = Math.min(localT, d.activeSec);
      const tickIdx = Math.floor(activeT / d.tickSec);
      const tickFrac = (activeT - tickIdx * d.tickSec) / d.tickSec;
      const tickPulse = t >= 0.055 && t < d.activeSec
        ? (1.0 - smoothstep(0.0, 0.28, tickFrac))
        : 0;

      // Ignition climax at t = 55ms
      if (!d.fired && t >= 0.055) {
        d.fired = true;
        k.bloomPulse(0.44, 0.14);
        k.lightWorld(d.fx, 0.95, d.fz, pal.midHex, 10, 0.25);
      } else if (d.fired && t < 0.055) {
        d.fired = false;
        d.lastTickIdx = 0;
      }

      // Escalating 500ms tick chime pulse (scrub-safe)
      if (tickIdx > d.lastTickIdx && t < d.activeSec) {
        d.lastTickIdx = tickIdx;
        k.lightWorld(d.fx, 0.85, d.fz, pal.coreHex, 7 + tickIdx * 0.9, 0.16);
        k.pulseRim(d.sid, pal.midHex, 0.95 + tickIdx * 0.08, 0.15);
      } else if (tickIdx < d.lastTickIdx) {
        d.lastTickIdx = tickIdx;
      }

      const expandU = easeOutExpo(remap(t, 0.055, 0.22));
      const dissolve = beats.aftermath;
      const sustainOp = clamp01(beats.climax * 1.1 + beats.sustain);
      const baseOmega = 2.05;

      // Ground dark-emerald compound-curve axis grid (2.5m radius = 5.0m diameter)
      if (d.grid) {
        const gOp = clamp01(beats.telegraph * 0.65 + sustainOp * 0.45) * (1.0 - dissolve);
        d.grid.setVisible(gOp > 0.01);
        d.grid.setPos(d.fx, 0.055, d.fz);
        d.grid.setRot(-HALF_PI, 0, t * (0.25 + tickIdx * 0.06));
        d.grid.setScale(d.rad * 2.0 * (1.0 - 0.05 * beats.holdDip));
        d.grid.setOpacity(gOp * lerp(1.0, 0.25, beats.holdDip));
        d.grid.setTime(t);
      }

      // Expanding radial chime ring pulsing on every 500ms tick
      if (d.ring) {
        const rScale = d.rad * (0.35 + 0.65 * expandU) * (1.0 + tickPulse * 0.04);
        d.ring.setVisible(t >= 0.05 && sustainOp > 0.01);
        d.ring.setPos(d.fx, 0.075, d.fz);
        d.ring.setRot(0, t * (0.9 + tickIdx * 0.22), 0);
        d.ring.setScale(rScale, 1.0 + tickPulse * 0.4, rScale);
        d.ring.setOpacity(sustainOp * (0.72 + tickPulse * 0.28));
        d.ring.setDissolve(dissolve * 0.95);
        d.ring.setHdr(lerp(1.15, pal.hdr, Math.max(beats.climax, tickPulse * 0.72)));
        d.ring.setTime(t * (1.0 + tickIdx * 0.16));
      }

      // Closed-form accelerating orbit angle (+18% speed per 500ms tick)
      const orbitAng = compoundOrbitAngle(activeT, d.tickSec, baseOmega);
      const endOmega = baseOmega * (1.0 + 0.18 * Math.floor(d.activeSec / d.tickSec));
      const scatterDt = Math.max(0, t - d.activeSec);

      // Group A: Spinning emerald-gold percentage coins (orbit -> tangential scatter & floor clink)
      if (d.coins) {
        const count = d.coins.count;
        const fadeOut = 1.0 - smoothstep(0.55, 1.0, dissolve);
        const intro = smoothstep(0.0, 0.06, t);
        for (let i = 0; i < count; i += 1) {
          const ph = (i / count) * TAU + (hash01(d.seed, i * 4) - 0.5) * 0.28;
          const rNorm = 0.32 + 0.65 * ((i % 5) / 4.0) + (hash01(d.seed, i * 4 + 1) - 0.5) * 0.08;
          const cH = 0.24 + 0.72 * hash01(d.seed, i * 4 + 2);
          const cSpin = (5.0 + 4.5 * hash01(d.seed, i * 4 + 3)) * (i % 2 === 0 ? 1 : -1);
          const rOrbit = d.rad * rNorm * (0.20 + 0.80 * expandU);
          const curAng = ph + orbitAng * (1.15 - 0.25 * rNorm);
          const cosA = Math.cos(curAng);
          const sinA = Math.sin(curAng);

          let px = d.fx + cosA * rOrbit;
          let pz = d.fz + sinA * rOrbit;
          let py = cH + Math.sin(curAng * 2.0 + ph) * 0.16 + tickPulse * 0.12;

          if (scatterDt > 0) {
            // Break orbit tangentially with damped clink bounces on the floor
            const tangSpeed = rOrbit * endOmega * 0.42;
            const effT = (1.0 - Math.exp(-2.2 * scatterDt)) / 2.2;
            px += (-sinA * tangSpeed + cosA * 0.85) * effT;
            pz += (cosA * tangSpeed + sinA * 0.85) * effT;
            py = dampedBounceY(py, 1.15, 11.5, scatterDt, 0.055);
          }

          const s = (0.16 + (i % 3) * 0.025) * intro * fadeOut;
          const isHot = tickPulse > 0.45 && (i % 3 === 0);
          const col = isHot ? pal.core : (i % 2 === 0 ? pal.gold : pal.mid);
          const hdr = isHot ? pal.hdr : (i % 2 === 0 ? 1.55 : 1.25);

          d.coins.setInstance(
            i,
            px, py, pz,
            HALF_PI * 0.85, curAng + t * cSpin, 0.25,
            s * 1.15, s * 0.22, s * 1.15,
            col, hdr,
          );
        }
      }

      // Group B: Rising exponential compound-interest step-bar columns around perimeter
      if (d.bars) {
        const count = d.bars.count;
        const barFade = t >= 0.055 ? (1.0 - dissolve) : 0;
        // Exponential step growth across the 6 ticks
        const expStep = 0.30 + 0.70 * ((Math.pow(1.24, Math.min(6, tickIdx + 1)) - 1.0) / (Math.pow(1.24, 6) - 1.0));
        for (let i = 0; i < count; i += 1) {
          const frac = i / count;
          const a = frac * TAU + orbitAng * 0.35;
          const barR = d.rad * (0.78 + 0.18 * ((i % 2) === 0 ? 1 : 0)) * expandU;
          const curveBoost = 0.45 + 0.55 * Math.pow(frac, 1.6);
          const h = (0.22 + 0.92 * expStep * curveBoost + tickPulse * 0.18) * barFade;
          const px = d.fx + Math.cos(a) * barR;
          const pz = d.fz + Math.sin(a) * barR;
          const col = tickPulse > 0.4 && (i % 4 === 0) ? pal.core : (i % 2 === 0 ? pal.mid : pal.dark);
          const hdr = tickPulse > 0.4 && (i % 4 === 0) ? 2.3 : (i % 2 === 0 ? 1.25 : 0.85);
          d.bars.setInstance(
            i,
            px, h * 0.5 + 0.04, pz,
            0, -a, 0,
            0.10 * barFade, Math.max(0.01, h), 0.10 * barFade,
            col, hdr,
          );
        }
      }

      // Group C: Anticipation coin-stack spiral glints + 500ms tick perimeter chime sparkles
      if (d.glints) {
        const count = d.glints.count;
        const gEnv = t < 0.055
          ? smoothstep(0.0, 0.025, t)
          : Math.max(beats.climax, tickPulse * 0.85) * (1.0 - dissolve);
        for (let i = 0; i < count; i += 1) {
          const a = (i / count) * TAU + t * 4.5;
          const r = t < 0.055
            ? lerp(0.2, 0.95, remap(t, 0.0, 0.055))
            : d.rad * lerp(0.55, 1.0, tickFrac);
          const s = 0.24 * gEnv;
          d.glints.setInstance(
            i,
            d.fx + Math.cos(a) * r,
            0.18 + Math.sin(a * 2.0 + t * 5.0) * 0.14,
            d.fz + Math.sin(a) * r,
            0, 0, 0,
            s, s, s,
            i % 2 === 0 ? pal.core : pal.gold,
            pal.hdr,
          );
        }
      }
    },
    onDispose() {
      if (tid !== undefined && _activeZones.get(tid) === handle) _activeZones.delete(tid);
      if (sid !== undefined && _activeZonesBySid.get(sid) === handle) _activeZonesBySid.delete(sid);
    },
  });

  if (handle) {
    if (tid !== undefined) {
      capMap(_activeZones, 16);
      _activeZones.set(tid, handle);
    }
    if (sid !== undefined) {
      capMap(_activeZonesBySid, 16);
      _activeZonesBySid.set(sid, handle);
    }
  }

  // Preserve authoritative telegraph.js 250px zone footprint + trapEnd teardown
  return false;
}

// ---------------------------------------------------------------------------
// 7. R (SOLVENT) — Foreclosure (`target`, Catenary Chains + Brass Padlock Disarm)
// ---------------------------------------------------------------------------
function castRSolvent(k, m) {
  if (!k.vfxPool) return false;
  const sid = m.sid;
  const pal = PAL.rSolvent;

  // Beat 1 caster-side stamp pose: drives 1H_Sword upright + stamps hand_l seal forward
  k.recoil(sid, 'r', 0.8);
  k.pulseRim(sid, pal.midHex, 1.5, 0.4);

  k.socketPos(sid, 'hand_l', _v0);
  const hx = _v0.x;
  const hy = _v0.y;
  const hz = _v0.z;

  k.spawnEffect({
    dur: 0.34,
    holdStart: 0.015,
    holdEnd: 0.09,
    climaxEnd: 0.18,
    sustainEnd: 0.24,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.stamp = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: 1.4,
        additive: true,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.stamp) {
        const op = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.14, 0.34, t));
        d.stamp.setVisible(op > 0.01);
        d.stamp.setPos(d.hx, d.hy, d.hz);
        d.stamp.mesh.lookAt(ctx.cameraPos);
        d.stamp.setScale(0.75 + beats.climax * 0.55);
        d.stamp.setOpacity(op * lerp(1.0, 0.3, beats.holdDip));
        d.stamp.setTime(t * 2.4);
      }
    },
  });

  // Return false so router.js executes land() cleanly for `tgt` without double-spawning
  return false;
}

function landRSolvent(k, m, lx, ly) {
  if (!k.vfxPool) return;
  const sid = m.sid;
  const tid = m.tid ?? m.id ?? m.t ?? null;
  const pal = PAL.rSolvent;
  const isLite = !!k.lite;
  const disarmSec = Math.max(0.8, (m.ms || 1800) / 1000);
  const holdEnd = 0.09; // 90ms heavy padlock-clank compression
  const sustainEnd = holdEnd + disarmSec; // 1.89s
  const totalDur = sustainEnd + 0.56;     // 2.45s

  const txSim = fin(lx) ? lx : (fin(m.x1) ? m.x1 : k.at(m).x);
  const tySim = fin(ly) ? ly : (fin(m.y1) ? m.y1 : k.at(m).y);
  let initFx = txSim * S;
  let initFz = tySim * S;
  let initCy = 0.95;
  if (tid && k.ent(tid)) {
    k.socketPos(tid, 'feet', _v0);
    initFx = _v0.x;
    initFz = _v0.z;
    k.socketPos(tid, 'chest', _v1);
    initCy = _v1.y;
  }

  k.socketPos(sid, 'chest', _v2);
  const casterCx = _v2.x;
  const casterCy = _v2.y;
  const casterCz = _v2.z;

  const linksPerChain = isLite ? 5 : 9; // 4 stakes + 4 * 9 = 40 desktop / 24 mobile

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.045,
    telegraphEnd: 0.075,
    holdStart: 0.015,
    holdEnd,
    climaxEnd: holdEnd + 0.10,
    sustainEnd,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.tid = tid;
      d.fx = initFx;
      d.fz = initFz;
      d.cy = initCy;
      d.lx = initFx - 0.36;
      d.ly = initCy;
      d.lz = initFz;
      d.rx = initFx + 0.36;
      d.ry = initCy;
      d.rz = initFz;
      d.linksPerChain = linksPerChain;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.fired = false;
      d.popped = false;
      d.seed = (ctx.rng() * 1000000) | 0;

      // Beat 2 & 5: Gilded foreclosure wax-seal stencil (0.95m radius) under target feet
      d.seal = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: 0.75,
        additive: true,
      });

      // Beat 4: Oversized spinning 3D brass padlock body over target chest/head
      d.padlock = ctx.mesh('solid', 'dropMonolith', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        hdrBoost: 1.85,
        fresnelPower: 2.0,
        contactWidth: 0.4,
        additive: false,
      });

      // Beat 3: 2-frame #FFFFFF (3.0x) golden seal climax flash + padlock shackle arch
      d.climaxRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: pal.hdr,
        scrollSpeed: 4.5,
        additive: true,
      });

      // 4 dark-gold bank anchor stakes + 4 instanced catenary gold-iron bank chains
      d.chains = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 4 + 4 * linksPerChain,
        life: totalDur,
        hdr: 1.9,
        colorA: pal.dark,
        colorB: pal.mid,
      });

      // Golden +30% budget-gain ribbon arcing from target back to Ledger at t = 90ms
      d.budgetArc = ctx.swarmInstanced('glint', {
        mode: 'arc',
        origin: { x: initFx, y: initCy, z: initFz },
        target: { x: casterCx, y: casterCy, z: casterCz },
        count: isLite ? 6 : 10,
        delay: holdEnd,
        life: 0.42,
        height: 1.05,
        spread: 0.35,
        scaleMin: 0.14,
        scaleMax: 0.24,
        colorA: pal.mid,
        colorB: '#7ED957',
        hdr: 2.3,
      });

      // Beat 5: Padlock fractures into 8 eroding brass shards at live target position (t = 1890ms)
      d.shatter = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: 8,
        life: totalDur,
        hdr: 2.1,
        colorA: pal.core,
        colorB: pal.mid,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      // Track live moving target champion sockets for the full 1800ms disarm
      if (d.tid && k.ent(d.tid)) {
        k.socketPos(d.tid, 'feet', _v0);
        d.fx = _v0.x;
        d.fz = _v0.z;
        k.socketPos(d.tid, 'chest', _v1);
        d.cy = _v1.y;
        k.socketPos(d.tid, 'hand_l', _v2);
        d.lx = _v2.x;
        d.ly = _v2.y;
        d.lz = _v2.z;
        k.socketPos(d.tid, 'hand_r', _v3);
        d.rx = _v3.x;
        d.ry = _v3.y;
        d.rz = _v3.z;
      } else {
        d.lx = d.fx - 0.36;
        d.ly = d.cy;
        d.lz = d.fz;
        d.rx = d.fx + 0.36;
        d.ry = d.cy;
        d.rz = d.fz;
      }

      if (d.budgetArc && d.sid && k.ent(d.sid) && t < d.holdEnd + 0.45) {
        k.socketPos(d.sid, 'chest', _v0);
        d.budgetArc.setTarget(_v0.x, _v0.y, _v0.z);
      }

      // Beat 3 Climax: 90ms padlock clamp snap
      if (!d.fired && t >= d.holdEnd) {
        d.fired = true;
        k.bloomPulse(0.55, 0.22);
        k.lightWorld(d.fx, d.cy + 0.45, d.fz, pal.midHex, 16, 0.35);
        k.shake(0.12);
        if (d.tid) k.pulseRim(d.tid, pal.coreHex, 1.5, 0.32);
        if (d.sid) k.pulseRim(d.sid, 0x7ed957, 1.15, 0.30);
        triggerPost(
          k,
          d.fx, d.cy, d.fz,
          0.38,
          pal.mid, pal.core,
          0.62, 0.28,
          0.34, 0.16, 0.010,
          0.68, 0.055, 0, 0,
        );
      } else if (d.fired && t < d.holdEnd) {
        d.fired = false;
      }

      // Beat 5 Padlock unlock burst at disarm end
      if (!d.popped && t >= d.sustainEnd) {
        d.popped = true;
        k.lightWorld(d.fx, d.cy + 0.55, d.fz, pal.midHex, 9, 0.22);
      } else if (d.popped && t < d.sustainEnd) {
        d.popped = false;
      }

      const dissolve = beats.aftermath;
      const clamped = t >= d.holdEnd;
      const clampSnap = easeOutBack(remap(t, d.holdEnd, d.holdEnd + 0.12));
      const disarmPulse = clamped && t < d.sustainEnd ? (0.5 + 0.5 * Math.sin((t - d.holdEnd) * 7.5)) : 0;

      // Gilded foreclosure floor wax-seal stencil (0.95m radius -> 1.9m scale)
      if (d.seal) {
        const sOp = clamp01(beats.telegraph * 0.95 + beats.climax * 1.1 + beats.sustain * 0.78) * (1.0 - dissolve);
        d.seal.setVisible(sOp > 0.01);
        d.seal.setPos(d.fx, 0.06, d.fz);
        d.seal.setRot(-HALF_PI, 0, t * (clamped ? 0.42 : 1.6));
        d.seal.setScale(1.90 * (1.0 - 0.08 * beats.holdDip + beats.climax * 0.16));
        d.seal.setOpacity(sOp * lerp(1.0, 0.22, beats.holdDip));
        d.seal.setTime(t);
      }

      // Oversized spinning 3D brass padlock over target chest/head during disarm
      if (d.padlock) {
        const pVis = clamped && t < d.sustainEnd + 0.12;
        const pFade = 1.0 - smoothstep(d.sustainEnd - 0.04, d.sustainEnd + 0.12, t);
        d.padlock.setVisible(pVis && pFade > 0.01);
        d.padlock.setPos(d.fx, d.cy + 0.68 + Math.sin(t * 4.5) * 0.06, d.fz);
        d.padlock.setRot(0, t * 2.2, 0);
        const s = (0.52 + 0.06 * disarmPulse) * clamp01(clampSnap) * pFade;
        d.padlock.setScale(s * 1.15, s * 0.92, s * 0.58);
        d.padlock.setOpacity(pFade * 0.96);
        d.padlock.setDissolve(smoothstep(d.sustainEnd - 0.04, d.sustainEnd + 0.12, t));
        d.padlock.setHdr(lerp(1.4, pal.hdr, Math.max(beats.climax, disarmPulse * 0.45)));
        d.padlock.setTime(t);
      }

      // 2-frame #FFFFFF (3.0x) golden seal climax flash ring
      if (d.climaxRing) {
        const cU = remap(t, d.holdEnd, d.holdEnd + 0.24);
        const cOp = clamped ? (1.0 - smoothstep(0.0, 1.0, cU)) : 0;
        d.climaxRing.setVisible(cOp > 0.01);
        d.climaxRing.setPos(d.fx, d.cy + 0.1, d.fz);
        d.climaxRing.setRot(HALF_PI, 0, t * 3.0);
        d.climaxRing.setScale(0.45 + easeOutExpo(cU) * 1.65);
        d.climaxRing.setOpacity(cOp);
        d.climaxRing.setHdr(lerp(1.6, pal.hdr, beats.climax));
        d.climaxRing.setTime(t);
      }

      // 4 bank anchor stakes (1.1m square around feet) + 4 taut catenary chains
      if (d.chains) {
        const stakeFade = smoothstep(0.0, 0.04, t) * (1.0 - dissolve);
        const stakeOff = 0.78; // half-diagonal of 1.1m square
        const sagAmt = !clamped
          ? lerp(0.32, 0.02, smoothstep(0.015, d.holdEnd, t)) // pulls dead-taut during 90ms hold
          : (0.04 + dissolve * 0.95); // slackens onto floor in Beat 5

        for (let c = 0; c < 4; c += 1) {
          const sxSign = (c === 0 || c === 3) ? -1 : 1;
          const szSign = (c < 2) ? -1 : 1;
          const sx = d.fx + sxSign * stakeOff;
          const sz = d.fz + szSign * stakeOff;
          const sy = 0.04;

          // Anchor stake planted into floor
          d.chains.setInstance(
            c,
            sx, 0.28 * stakeFade + 0.04, sz,
            0, PI * 0.25, 0,
            0.13 * stakeFade, 0.52 * stakeFade, 0.13 * stakeFade,
            c % 2 === 0 ? pal.dark : pal.mid,
            lerp(1.1, 2.0, beats.climax),
          );

          // Target weapon socket (alternating hand_l and hand_r)
          const tx = (c % 2 === 0) ? d.lx : d.rx;
          const ty = lerp((c % 2 === 0) ? d.ly : d.ry, 0.06, dissolve);
          const tz = (c % 2 === 0) ? d.lz : d.rz;
          const segYaw = Math.atan2(tx - sx, tz - sz);

          for (let j = 0; j < d.linksPerChain; j += 1) {
            const frac = (j + 0.5) / d.linksPerChain;
            const cat = Math.sin(frac * PI) * sagAmt;
            const lxPos = lerp(sx, tx, frac);
            const lyPos = Math.max(0.05, lerp(sy + 0.32, ty, frac) - cat);
            const lzPos = lerp(sz, tz, frac);
            const idx = 4 + c * d.linksPerChain + j;
            const isGold = (j % 2 === 0);
            const col = beats.climax > 0.35 ? pal.core : (isGold ? pal.mid : pal.dark);
            const hdr = beats.climax > 0.35
              ? pal.hdr
              : (isGold ? (1.35 + disarmPulse * 0.45) : 0.85);
            const ls = 0.14 * stakeFade;

            d.chains.setInstance(
              idx,
              lxPos, lyPos, lzPos,
              (j % 2) * HALF_PI * 0.65,
              segYaw,
              (j % 2 === 0 ? 0.35 : -0.35),
              ls * 0.72, ls * 0.46, ls * 1.55,
              col, hdr,
            );
          }
        }
      }

      // Beat 5: 8 eroding brass padlock shards bursting from live target position at t = 1890ms
      if (d.shatter) {
        const count = d.shatter.count;
        const shDt = Math.max(0, t - d.sustainEnd);
        const shU = clamp01(shDt / 0.52);
        const shVis = shDt > 0 ? (1.0 - smoothstep(0.55, 1.0, shU)) : 0;
        const effT = shDt > 0 ? (1.0 - Math.exp(-1.4 * shDt)) / 1.4 : 0;
        for (let i = 0; i < count; i += 1) {
          const ang = (i / count) * TAU + (hash01(d.seed, i * 3) - 0.5) * 0.45;
          const spd = 1.9 + 2.5 * hash01(d.seed, i * 3 + 1);
          const upV = 1.8 + 2.0 * hash01(d.seed, i * 3 + 2);
          const px = d.fx + Math.cos(ang) * spd * effT;
          const pz = d.fz + Math.sin(ang) * spd * effT;
          const py = dampedBounceY(d.cy + 0.68, upV, 11.5, shDt, 0.05);
          const s = (0.16 + 0.08 * (i % 2)) * shVis;
          d.shatter.setInstance(
            i,
            px, py, pz,
            shDt * 8.0 + i, shDt * 6.5 - i, shDt * 9.0,
            s, s * 1.2, s * 0.6,
            i % 2 === 0 ? pal.core : pal.mid,
            lerp(2.3, 1.1, shU),
          );
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 8. R (OVERDRAFT) — Liquidation (`circle`, Cresting Wave: 340px Clearance Blast)
// ---------------------------------------------------------------------------
function castROverdraft(k, m) {
  if (!k.vfxPool) return false;

  if (m.k === 'knock') {
    castROverdraftKnock(k, m);
    return true;
  }
  if (m.k === 'heal') {
    castROverdraftHeal(k, m);
    return true;
  }

  const sid = m.sid;
  const pal = PAL.rOverdraft;
  const isLite = !!k.lite;
  const rad = (m.r || m.radius || 340) * S; // 3.40 m
  const delay = Math.max(0.14, (m.delay || 200) / 1000);
  const holdStart = Math.max(0.05, delay - 0.09); // 90ms auction-gavel silence hold

  const p0 = k.me(m);
  const wx = (fin(m.x) ? m.x : p0.x) * S;
  const wz = (fin(m.y) ? m.y : p0.y) * S;

  // Beat 1: Slams 1H_Sword + Badge_Shield overhead + crimson rim ignition
  k.recoil(sid, 'r', 0.9);
  k.pulseRim(sid, pal.midHex, 1.6, 0.45);

  k.socketPos(sid, 'chest', _v0);
  const chestX = _v0.x;
  const chestY = _v0.y;
  const chestZ = _v0.z;

  // Beats 1-3a: Perforated crimson-gold "CLEARANCE SALE" border + 90ms auction-gavel silence
  k.spawnEffect({
    dur: delay + 0.05,
    buildupEnd: Math.min(0.11, holdStart),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.04,
    sustainEnd: delay + 0.04,
    hdrPeak: 1.6,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = wx;
      d.wz = wz;
      d.rad = rad;
      d.delay = delay;

      // Perforated crimson-gold clearance border SDF (contracts 10% inward & darkens in holdDip)
      d.border = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: pal.mid,
        secondary: pal.dark,
        core: '#F4E04D',
        spinDir: -1.35,
        additive: true,
      });

      // Crimson auction-tag wisps drawing inward to chest
      d.wisps = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: chestX, y: chestY, z: chestZ },
        count: isLite ? 6 : 12,
        life: Math.max(0.14, delay * 0.92),
        radius: rad * 0.72,
        height: 0.95,
        speed: 4.5,
        scaleMin: 0.14,
        scaleMax: 0.26,
        colorA: pal.mid,
        colorB: '#F4E04D',
        hdr: 2.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid && k.ent(d.sid) && d.wisps) {
        k.socketPos(d.sid, 'chest', _v0);
        d.wisps.setOrigin(_v0.x, _v0.y, _v0.z);
      }

      if (d.border) {
        // Contracts 10% inward and darkens sharply during 90ms auction-gavel silence
        const contract = 1.0 - 0.10 * beats.holdDip;
        const holdDim = lerp(1.0, 0.16, beats.holdDip);
        const env = clamp01(beats.telegraph + beats.anticipation * 0.5) * (1.0 - smoothstep(d.delay - 0.01, d.delay + 0.04, t));
        d.border.setVisible(env > 0.01);
        d.border.setPos(d.wx, 0.065, d.wz);
        d.border.setRot(-HALF_PI, 0, -t * 1.4);
        d.border.setScale(d.rad * 2.0 * contract);
        d.border.setOpacity(env * 0.85 * holdDim);
        d.border.setTime(t * 2.0);
      }
    },
  });

  // Preserve authoritative telegraph.js 340px circle + scheduled land() at delay=200ms
  return false;
}

function landROverdraft(k, m, lx, ly) {
  if (!k.vfxPool) return;
  const pal = PAL.rOverdraft;
  const isLite = !!k.lite;
  const rad = (m.r || m.radius || 340) * S; // 3.40 m
  const wx = (fin(lx) ? lx : (fin(m.x) ? m.x : k.me(m).x)) * S;
  const wz = (fin(ly) ? ly : (fin(m.y) ? m.y : k.me(m).y)) * S;
  const tagCount = isLite ? 16 : 28; // Locked: 28 desktop / 16 mobile price tags

  // Beats 3b-5 (1150ms after 200ms delay -> 1350ms total)
  k.spawnEffect({
    dur: 1.15,
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.11, // 3-frame white-hot crimson-gold blast core
    sustainEnd: 0.52,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.rad = rad;
      d.fired = false;

      // 3D curved flared crimson shockwave crest (DEPTH_FADE_GLSL floor contact rim)
      d.crestDome = ctx.mesh('dome', 'domeHalf', {
        base: pal.dark,
        rim: pal.mid,
        hot: pal.core,
        fresnelPower: 2.0,
        contactWidth: 0.72,
        hdrBoost: pal.hdr,
        additive: false,
      });

      // 2-phase curl-flowmap scorch wave expanding cleanly to exact 3.4m radius
      d.scorch = ctx.mesh('vortex', 'polarRing', {
        outer: pal.dark,
        mid: pal.mid,
        inner: '#F4E04D',
        hot: pal.core,
        hdrBoost: 2.1,
        swirlTwist: 1.8,
        spinSpeed: 1.4,
        radialSpeed: 1.25,
        flowStrength: 0.20,
        innerFade: 0.16,
        outerFade: 0.99,
        serration: 0.30,
        additive: true,
      });

      // Paired opposing sculpted 3D cresting wave arcs (distinct non-circular Cresting Wave topology)
      d.waveA = ctx.mesh('ribbon', 'waveCrest', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: pal.hdr,
        scrollSpeed: 4.2,
        additive: true,
      });
      d.waveB = ctx.mesh('ribbon', 'waveCrest', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: pal.hdr,
        scrollSpeed: 4.2,
        additive: true,
      });

      // 28 desktop / 16 mobile red "CLEARANCE SALE" price tags blasted outward + fluttering rain
      d.tags = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: tagCount,
        life: 1.15,
        hdr: 1.9,
        colorA: pal.mid,
        colorB: pal.core,
      });

      d.seed = (ctx.rng() * 1000000) | 0;

      // White-gold auction-gavel blast sparks at climax
      ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.72, z: wz },
        count: isLite ? 8 : 14,
        delay: 0.015,
        life: 0.42,
        speedMin: 3.4,
        speedMax: 8.2,
        upMin: 1.0,
        upMax: 3.6,
        gravity: 6.5,
        drag: 1.6,
        scaleMin: 0.16,
        scaleMax: 0.34,
        colorA: pal.core,
        colorB: '#F4E04D',
        hdr: 2.8,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.015) {
        d.fired = true;
        k.bloomPulse(0.55, 0.25);
        k.lightWorld(d.wx, 1.4, d.wz, pal.midHex, 18, 0.40);
        k.shake(0.18);
        triggerPost(
          k,
          d.wx, 0.85, d.wz,
          0.42,
          pal.mid, pal.core,
          0.74, 0.32,
          0.38, 0.18, 0.012,
          0.65, 0.065, 0, 0,
          isLite ? 0 : 0.28, // Heat-haze capped/off on low tier
        );
      } else if (d.fired && t < 0.015) {
        d.fired = false;
      }

      const expU = easeOutExpo(remap(t, 0.015, 0.28));
      const curR = lerp(0.6, d.rad, expU);
      const dissolve = beats.aftermath;
      const sustainOp = clamp01(beats.climax * 1.2 + beats.sustain);

      // Expanding curved cresting crimson shockwave dome
      if (d.crestDome) {
        const dOp = clamp01(beats.climax * 1.3 + beats.sustain * 0.72) * (1.0 - smoothstep(0.32, 0.78, t));
        d.crestDome.setVisible(dOp > 0.01);
        d.crestDome.setPos(d.wx, 0.03, d.wz);
        d.crestDome.setRot(0, t * 0.65, 0);
        d.crestDome.setScale(curR, lerp(1.55, 0.58, expU), curR);
        d.crestDome.setOpacity(dOp * 0.92);
        d.crestDome.setDissolve(smoothstep(0.26, 0.78, t));
        d.crestDome.setHdr(lerp(1.4, pal.hdr, beats.climax));
        d.crestDome.setTime(t * 1.4);
      }

      // Ground curl-flowmap scorch ring eroding into #3D0B10 soot
      if (d.scorch) {
        d.scorch.setVisible(sustainOp > 0.01);
        d.scorch.setPos(d.wx, 0.06, d.wz);
        d.scorch.setRot(0, -t * 0.5, 0);
        d.scorch.setScale(curR, 1.0, curR);
        d.scorch.setOpacity(sustainOp * 0.88);
        d.scorch.setDissolve(dissolve * 0.96);
        d.scorch.setHdr(lerp(1.2, pal.hdr, beats.climax));
        d.scorch.setTime(t);
      }

      // Opposing 3D sculpted cresting wave walls racing out to 3.4m
      const waveDist = curR * 0.72;
      const waveOp = clamp01(beats.climax * 1.15 + beats.sustain * 0.85) * (1.0 - smoothstep(0.34, 0.76, t));
      const waveH = lerp(1.35, 0.55, expU);
      const waveW = curR * 0.75;
      if (d.waveA) {
        d.waveA.setVisible(waveOp > 0.01);
        d.waveA.setPos(d.wx, 0.04, d.wz + waveDist * 0.5);
        d.waveA.setRot(0, 0, 0);
        d.waveA.setScale(waveW, waveH, 0.95);
        d.waveA.setOpacity(waveOp);
        d.waveA.setDissolve(smoothstep(0.30, 0.76, t));
        d.waveA.setHdr(lerp(1.5, pal.hdr, beats.climax));
        d.waveA.setTime(t * 1.5);
      }
      if (d.waveB) {
        d.waveB.setVisible(waveOp > 0.01);
        d.waveB.setPos(d.wx, 0.04, d.wz - waveDist * 0.5);
        d.waveB.setRot(0, PI, 0);
        d.waveB.setScale(waveW, waveH, 0.95);
        d.waveB.setOpacity(waveOp);
        d.waveB.setDissolve(smoothstep(0.30, 0.76, t));
        d.waveB.setHdr(lerp(1.5, pal.hdr, beats.climax));
        d.waveB.setTime(t * 1.5);
      }

      // 28 desktop / 16 mobile red "CLEARANCE SALE" price-tag rectangles blasting out + fluttering down
      if (d.tags) {
        const count = d.tags.count;
        const blastU = easeOutExpo(remap(t, 0.015, 0.36));
        const flutterU = remap(t, 0.32, 1.12);
        const fade = t >= 0.015 ? (1.0 - smoothstep(0.68, 1.0, flutterU)) : 0;

        for (let i = 0; i < count; i += 1) {
          const a = (i / count) * TAU + (hash01(d.seed, i * 5) - 0.5) * 0.24;
          const distK = 0.55 + 0.49 * hash01(d.seed, i * 5 + 1);
          const peakY = 1.25 + 1.20 * hash01(d.seed, i * 5 + 2);
          const spin = (4.0 + 5.0 * hash01(d.seed, i * 5 + 3)) * (i % 2 === 0 ? 1 : -1);
          const phase = hash01(d.seed, i * 5 + 4) * TAU;
          const r = lerp(0.35, d.rad * distK, blastU) + Math.sin(flutterU * 7.0 + phase) * 0.16 * flutterU;
          const px = d.wx + Math.cos(a) * r;
          const pz = d.wz + Math.sin(a) * r;
          // Parabolic launch into gentle fluttering paper fall to floor
          const launchY = 0.45 + Math.sin(clamp01(remap(t, 0.015, 0.46)) * HALF_PI) * peakY;
          const py = t < 0.36
            ? launchY
            : Math.max(0.05, lerp(peakY * 0.92 + 0.35, 0.05, easeOutQuad(flutterU)));

          const flutterTilt = Math.sin(t * 9.0 + phase) * 0.65;
          const s = (0.20 + (i % 3) * 0.03) * fade;
          const isHot = beats.climax > 0.4 && (i % 3 === 0);
          const col = isHot ? pal.core : (i % 4 === 0 ? '#F4E04D' : pal.mid);
          const hdr = isHot ? pal.hdr : (i % 4 === 0 ? 1.8 : 1.35);

          d.tags.setInstance(
            i,
            px, py, pz,
            flutterTilt, -a + t * spin * (1.0 - flutterU * 0.65), flutterTilt * 0.7,
            s * 1.15, s * 0.12, s * 1.75,
            col, hdr,
          );
        }
      }
    },
  });
}

function castROverdraftKnock(k, m) {
  if (!k.vfxPool) return;
  const pal = PAL.rOverdraft;
  const sid = m.sid;
  const x0 = (fin(m.x0) ? m.x0 : k.me(m).x) * S;
  const z0 = (fin(m.y0) ? m.y0 : k.me(m).y) * S;
  const x1 = (fin(m.x1) ? m.x1 : x0 / S) * S;
  const z1 = (fin(m.y1) ? m.y1 : z0 / S) * S;

  // Crisp 220px crimson knockback skid smear
  k.spawnEffect({
    dur: 0.40,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.24,
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.trail = ctx.trail({
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        hdrBoost: 2.0,
        scrollSpeed: 4.5,
        additive: true,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.trail) {
        const uHead = easeOutExpo(remap(t, 0.0, 0.16));
        const uTail = remap(t, 0.10, 0.36);
        populateLinearTrail(
          d.trail,
          d.x0, 0.55, d.z0,
          d.x1, 0.55, d.z1,
          0.18,
          uTail, uHead,
          0.32 * (1.0 - beats.aftermath * 0.7),
          ctx.cameraPos,
          8,
        );
        d.trail.setOpacity(clamp01(1.0 - beats.aftermath));
        d.trail.setDissolve(beats.aftermath * 0.9);
        d.trail.setTime(t);
      }
    },
  });

  // If knocked victim is an enemy champion, whip an emerald heal receipt ribbon back to Ledger
  const vid = m.id ?? m.tid ?? null;
  const vEnt = vid ? k.ent(vid) : null;
  if (sid && (!vEnt || vEnt.champ)) {
    capMap(_lastHealRibbonMs, 16);
    _lastHealRibbonMs.set(sid, nowMs());
    spawnHealReceiptRibbon(k, x1, 0.75, z1, sid, 1.0);
  }
}

function castROverdraftHeal(k, m) {
  if (!k.vfxPool) return;
  const sid = m.sid || m.id;
  if (!sid) return;
  // Deduplicate if knock already spawned emerald receipt ribbons within 80ms
  const prev = _lastHealRibbonMs.get(sid) || 0;
  if (nowMs() - prev < 80) return;

  const p = k.at(m);
  const fx = p.x * S;
  const fz = p.y * S;
  k.socketPos(sid, 'chest', _v0);
  const dist = Math.hypot(fx - _v0.x, fz - _v0.z);
  if (dist > 0.25) {
    spawnHealReceiptRibbon(k, fx, 0.75, fz, sid, 1.0);
  } else {
    // Self-centered heal fallback: twin curving emerald receipt ribbons
    spawnHealReceiptRibbon(k, _v0.x + 1.5, 0.7, _v0.z + 0.6, sid, 0.9);
    spawnHealReceiptRibbon(k, _v0.x - 1.5, 0.7, _v0.z - 0.6, sid, 0.9);
  }
}

// ---------------------------------------------------------------------------
// Exported Champion Skill Contract (`ledger`)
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
    topology: 'Linear Rail',
    topologyByStance: {
      solvent: 'Linear Rail',
      overdraft: 'Fault-Line Rupture',
    },
    cast(k, m) {
      const stance = resolveQStance(k, m);
      if (stance === 'overdraft') return castQOverdraft(k, m);
      return castQSolvent(k, m);
    },
    land(k, m, x, y) {
      const stance = resolveQStance(k, m);
      if (stance === 'solvent') {
        landQSolvent(k, m, x, y);
      }
    },
  },

  w: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    topologyByStance: {
      solvent: 'Curved Refractive Dome/Wall',
      overdraft: 'Architectural Drop',
    },
    cast(k, m) {
      const stance = resolveWStance(k, m);
      if (stance === 'overdraft') return castWOverdraft(k, m);
      return castWSolvent(k, m);
    },
  },

  e: {
    upgraded: true,
    topology: 'Flocking Swarm',
    cast(k, m) {
      return castEInterest(k, m);
    },
  },

  r: {
    upgraded: true,
    topology: 'Catenary Chains',
    topologyByStance: {
      solvent: 'Catenary Chains',
      overdraft: 'Cresting Wave',
    },
    cast(k, m) {
      const stance = resolveRStance(k, m);
      if (stance === 'overdraft') return castROverdraft(k, m);
      return castRSolvent(k, m);
    },
    land(k, m, x, y) {
      const stance = resolveRStance(k, m);
      if (stance === 'overdraft') {
        landROverdraft(k, m, x, y);
      } else {
        landRSolvent(k, m, x, y);
      }
    },
  },
};

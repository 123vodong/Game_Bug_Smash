/**
 * Champion AAA 3D VFX Module: Viral (`viral`) — the Social Media Manager.
 *
 * Implements all locked 3D silhouettes, programmer-office / social-media motifs
 * (faceted spinning neon-pink like-heart shard trailing 3 notification dots,
 * molten coral-magenta Hot Take quote-flame cresting wave with 2-tier charge
 * satellites and arcing repost bounces, interlocking 3D neon-pink `#` octothorpe
 * Hashtag cage with 6s rotating overhead Trending crown, 70-degree Clickbait
 * holographic thumbnail spotlight wedge lined with pulsing giant 3D red-arrow
 * chevrons and 900ms charm tethers, and Going Viral 120-arrow instanced repost
 * murmuration across 5 escalating chromatic hops with vertical pink glitch-rain
 * re-materialization), 3-value HDR selective bloom palettes (hot cores > 1.05),
 * 5-beat choreography with crisp 50-110ms holds, depth-softened shaders, and
 * bone/socket anchors.
 *
 * Plain JavaScript ES module (Three.js r160), strictly deterministic seeded
 * PRNG (zero nondeterministic randomness), zero per-frame heap allocations, and
 * scrubbable evaluateAt(t) timelines.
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
const TAU = PI * 2;
const HALF_PI = PI * 0.5;
const fin = Number.isFinite;

// Native coneWedge geometry arc angle in VfxGeometry.js (Math.PI * 0.38)
const CONE_GEO_ANGLE = PI * 0.38;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#360D20',
    mid: '#FF4F8B',
    core: '#FFE6F2',
    hexDark: 0x360d20,
    hexMid: 0xff4f8b,
    hexCore: 0xffe6f2,
    hdr: 2.0,
  },
  q: {
    dark: '#3B1218',
    mid: '#FF7B54',
    core: '#FFF5CC',
    pink: '#FF4F8B',
    hexDark: 0x3b1218,
    hexMid: 0xff7b54,
    hexCore: 0xfff5cc,
    hexPink: 0xff4f8b,
    hdr: 2.7,
  },
  w: {
    dark: '#3B0B1E',
    mid: '#FF4B83',
    core: '#FFFFFF',
    hexDark: 0x3b0b1e,
    hexMid: 0xff4b83,
    hexCore: 0xffffff,
    hdr: 2.6,
  },
  e: {
    dark: '#3B1A14',
    mid: '#FF9F67',
    core: '#FFE6F2',
    pink: '#FF9ECB',
    arrowRed: '#FF2A55',
    hexDark: 0x3b1a14,
    hexMid: 0xff9f67,
    hexCore: 0xffe6f2,
    hexPink: 0xff9ecb,
    hexArrowRed: 0xff2a55,
    hdr: 2.6,
  },
  r: {
    dark: '#3D0820',
    mid: '#FF4B83',
    core: '#FFFFFF',
    hexDark: 0x3d0820,
    hexMid: 0xff4b83,
    hexCore: 0xffffff,
    hdr: 3.2,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Pre-Allocated Scratch Objects (Strict Zero Per-Frame Alloc)
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _trailPt = new THREE.Vector3();

const _impOpts = {
  worldPos: _vPost,
  dur: 0.28,
  washA: '#ff4f8b',
  washB: '#ffffff',
  shockwave: 0,
  shockDur: 0.24,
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

function clearImpactOpts() {
  _impOpts.dur = 0.28;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.24;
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

// Active persistent state registries (bounded, cleaned on stop/dispose)
const activeQCharges = new Map();
const activeQWaves = new Map();
const activeQBounces = new Map();
const activeTrending = new Map();
const activeRSwarms = new Map();
const recentECasts = new Map();

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function yawFromDir(dx, dz) {
  return Math.atan2(dx, dz);
}

function hasTrendingBuff(ent) {
  if (!ent || !ent.buffs) return false;
  return String(ent.buffs).includes('trending');
}

/**
 * Deterministic scrub-safe ribbon trail builder along a straight or arched path.
 * Resets and populates `steps` points along [uStart..uEnd] so evaluateAt(t)
 * produces identical trails regardless of play direction or pause state.
 */
function populateArcTrail(
  trail,
  x0,
  y0,
  z0,
  x1,
  y1,
  z1,
  uHead,
  uSpan,
  archY,
  swayAmp,
  swayFreq,
  swayPhase,
  steps,
  width,
  camPos,
) {
  if (!trail) return;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const sideX = -dz / len;
  const sideZ = dx / len;
  const uStart = Math.max(0, uHead - uSpan);
  const uEnd = clamp01(uHead);
  if (uEnd <= uStart + 0.002) {
    trail.setVisible(false);
    return;
  }

  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const u = lerp(uStart, uEnd, f);
    const env = Math.sin(u * PI);
    const sway = swayAmp !== 0 ? Math.sin(u * swayFreq + swayPhase) * swayAmp * env : 0;
    const px = lerp(x0, x1, u) + sideX * sway;
    const py = lerp(y0, y1, u) + env * archY;
    const pz = lerp(z0, z1, u) + sideZ * sway;
    _trailPt.set(px, py, pz);
    if (i === 0) trail.reset(_trailPt);
    else trail.push(_trailPt, camPos, width * (0.28 + 0.72 * f));
  }
}

/**
 * Orients a pooled beam mesh (local +Z from 0..1) cleanly from A to B in 3D.
 * Requires `beam.mesh.rotation.order = 'YXZ'` (set in onInit, restored in onDispose).
 */
function orientBeam3D(beam, ax, ay, az, bx, by, bz, radiusScale) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.005) {
    beam.setVisible(false);
    return 0;
  }
  const horiz = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const pitch = -Math.atan2(dy, Math.max(1e-5, horiz));
  beam
    .setVisible(true)
    .setPos(ax, ay, az)
    .setRot(pitch, yaw, 0)
    .setScale(radiusScale, radiusScale, len);
  return len;
}

/**
 * Finds nearest live enemy champion near sim (xSim, ySim), preferring Trending marks
 * when `preferTrending` is true. Writes result into `outObj` (zero alloc).
 */
function findNearestEnemy(k, casterId, xSim, ySim, maxRangeSim, excludeId, preferTrending) {
  const caster = casterId != null ? k.ent(casterId) : null;
  const casterTeam = caster ? caster.team : null;
  // Scan tracked Trending targets first when prioritizing for R
  if (preferTrending) {
    let bestT = null;
    let bestDist = maxRangeSim;
    activeTrending.forEach((rec, tid) => {
      if (tid === excludeId || tid === casterId) return;
      const e = k.ent(tid);
      if (!e || e.dead || !fin(e.x, e.y)) return;
      if (casterTeam != null && e.team === casterTeam) return;
      const d = Math.hypot(e.x - xSim, e.y - ySim);
      if (d <= bestDist) {
        bestDist = d;
        bestT = e;
      }
    });
    if (bestT) return bestT;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Shared Helper: Trending `#` Crown & R Detonation Burst (W <-> R Synergy)
// ---------------------------------------------------------------------------
function spawnTrendingCrown(k, victimId, wxFallback, wzFallback, lifeSec) {
  if (victimId != null) {
    const prev = activeTrending.get(victimId);
    if (prev && prev.handle && prev.handle.isAlive()) {
      prev.handle.stop();
    }
    activeTrending.delete(victimId);
  }

  const markLife = lifeSec > 0.4 ? lifeSec : 6.0;
  const fadeDur = 0.35;
  const dur = markLife + fadeDur;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: markLife,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.headY = 1.65;
      d.markLife = markLife;

      // 8-bar instanced miniature 3D `#` crown: 4 dark chassis backings + 4 neon-pink/white rails
      d.crownBars = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 8,
        life: dur,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 1.8,
      });

      // Subtle floor Trending footprint sigil at target feet (non-blooming rim)
      d.footSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.8,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.mid,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      let aliveTarget = true;
      if (d.vid != null) {
        const te = k.ent(d.vid);
        if (!te || te.dead) {
          aliveTarget = false;
        } else {
          k.socketPos(d.vid, 'head', _v0);
          d.wx = _v0.x;
          d.headY = _v0.y;
          d.wz = _v0.z;
        }
      }

      if (!aliveTarget) {
        if (d.footSigil) d.footSigil.setVisible(false);
        if (d.crownBars) {
          for (let i = 0; i < d.crownBars.count; i += 1) {
            d.crownBars.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
          }
        }
        return;
      }

      const popIn = easeOutBack(remap(t, 0, 0.14));
      const fadeOut = 1.0 - smoothstep(d.markLife, dur, t);
      const vis = popIn * fadeOut;
      const cy = d.headY + 0.50 + Math.sin(t * 4.2) * 0.045;
      const rotY = t * 2.1;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const pulse = 1.0 + 0.08 * Math.sin(t * 7.5);
      const span = 0.44 * vis * pulse;
      const off = 0.115 * vis * pulse;
      const barT = 0.042 * vis;
      const hdrBar = lerp(1.65, 2.35, 0.5 + 0.5 * Math.sin(t * 6.0)) * fadeOut;

      // Render crisp 3D `#` octothorpe halo rotated around Y (upright billboarded spin)
      if (d.crownBars) {
        // 2 vertical tilted strokes + 2 horizontal strokes of `#` (local X = width, local Y = height)
        for (let i = 0; i < 4; i += 1) {
          const isHoriz = i >= 2;
          const sign = (i & 1) === 0 ? -1 : 1;
          const lx = isHoriz ? 0 : sign * off;
          const ly = isHoriz ? sign * off : 0;
          const px = d.wx + lx * cosR;
          const py = cy + ly;
          const pz = d.wz - lx * sinR;
          const rz = isHoriz ? 0.0 : -0.16; // Classic slight italic `#` slant
          const sx = isHoriz ? span : barT;
          const sy = isHoriz ? barT : span;
          const sz = barT * 0.9;

          // Dark chassis bevel backing (no bloom)
          d.crownBars.setInstance(
            i,
            px, py, pz,
            0, rotY, rz,
            sx * 1.12, sy * 1.12, sz * 1.35,
            PAL.w.hexDark, 0.75 * fadeOut,
          );
          // Luminous neon-pink / hot-white core rail
          d.crownBars.setInstance(
            i + 4,
            px, py, pz,
            0, rotY, rz,
            sx * 0.92, sy * 0.92, sz * 0.72,
            (i & 1) === 0 ? PAL.w.hexMid : PAL.w.hexCore,
            (i & 1) === 0 ? 0.95 * fadeOut : hdrBar,
          );
        }
      }

      if (d.footSigil) {
        const fOp = 0.34 * vis * (0.8 + 0.2 * Math.sin(t * 5.0));
        d.footSigil
          .setVisible(fOp > 0.01)
          .setPos(d.wx, 0.055, d.wz)
          .setRot(-HALF_PI, 0, -t * 1.1)
          .setScale(1.25 * vis, 1.25 * vis, 1)
          .setOpacity(fOp)
          .setTime(t * 1.8);
      }
    },
    onDispose() {
      if (victimId != null) {
        const cur = activeTrending.get(victimId);
        if (cur && cur.handle === handle) activeTrending.delete(victimId);
      }
    },
  });

  if (victimId != null && handle) {
    activeTrending.set(victimId, { handle, wx: wxFallback, wz: wzFallback });
  }
  return handle;
}

function spawnTrendingDetonation(k, wx, wy, wz) {
  _vPost.set(wx, wy, wz);
  clearImpactOpts();
  _impOpts.dur = 0.28;
  _impOpts.washA = PAL.r.mid;
  _impOpts.washB = PAL.r.core;
  _impOpts.shockwave = 0.42;
  _impOpts.shockDur = 0.24;
  _impOpts.flash = 0.32;
  _impOpts.chroma = 0.24;
  _impOpts.impactFrame = 0.40;
  _impOpts.impactDur = 0.045;
  k.impactPost(_impOpts);
  k.bloomPulse(0.55, 0.18);
  k.lightWorld(wx, wy + 0.4, wz, PAL.r.hexMid, 16.0, 0.24);
  k.shake(0.11);

  const dur = 0.56;
  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.14,
    sustainEnd: 0.26,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wy = wy;
      d.wz = wz;

      // Shattering 3D `#` octothorpe bars flying outward at #FFFFFF (3.2x)
      d.shatterBars = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 8,
        life: dur,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: PAL.r.hdr,
      });

      // Explosive depth-softened white-magenta flash dome
      d.flashDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 1.8,
        contactWidth: 0.65,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Crisp `#` shockwave ring on floor
      d.shockSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.2,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });

      // 16 magenta-white detonation sparks
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? 8 : 16,
        delay: 0.0,
        life: 0.48,
        speedMin: 2.8,
        speedMax: 7.2,
        upMin: 1.0,
        upMax: 3.6,
        gravity: 6.5,
        drag: 2.2,
        scaleMin: 0.12,
        scaleMax: 0.28,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.8,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      const burst = easeOutExpo(remap(t, 0.0, 0.26));
      const fade = 1.0 - smoothstep(0.24, 1.0, u);

      if (d.shatterBars) {
        for (let i = 0; i < 8; i += 1) {
          const isOuter = i < 4;
          const idx = i & 3;
          const ang = idx * HALF_PI + (isOuter ? 0.35 : -0.35);
          const dist = (0.35 + burst * (isOuter ? 1.85 : 1.35));
          const px = d.wx + Math.cos(ang) * dist;
          const py = d.wy + (isOuter ? 0.25 : -0.15) * burst + Math.sin(u * PI) * 0.45;
          const pz = d.wz + Math.sin(ang) * dist;
          const spin = u * (isOuter ? 5.2 : -4.4) + idx;
          const len = (isOuter ? 0.92 : 0.68) * fade;
          const thick = (isOuter ? 0.095 : 0.065) * fade;
          d.shatterBars.setInstance(
            i,
            px, py, pz,
            spin * 0.4, ang + spin * 0.3, spin * 0.6,
            len, thick, thick,
            isOuter ? PAL.r.hexCore : PAL.r.hexMid,
            isOuter ? lerp(PAL.r.hdr, 0.9, u) : 0.95 * fade,
          );
        }
      }

      if (d.flashDome) {
        const dOp = (1.0 - smoothstep(0.05, 0.40, t)) * 0.95;
        d.flashDome
          .setVisible(dOp > 0.01)
          .setPos(d.wx, 0.04, d.wz)
          .setScale(0.6 + burst * 1.85, 0.55 + burst * 1.4, 0.6 + burst * 1.85)
          .setOpacity(dOp)
          .setDissolve(remap(t, 0.08, 0.40))
          .setHdr(lerp(PAL.r.hdr, 0.85, u))
          .setTime(t * 3.8);
      }

      if (d.shockSigil) {
        const sOp = (1.0 - smoothstep(0.10, 0.46, t)) * 0.92;
        d.shockSigil
          .setVisible(sOp > 0.01)
          .setPos(d.wx, 0.06, d.wz)
          .setRot(-HALF_PI, 0, u * 1.8)
          .setScale(0.9 + burst * 2.4, 0.9 + burst * 2.4, 1)
          .setOpacity(sOp)
          .setTime(t * 3.0);
      }
    },
  });
}

function consumeTrendingMark(k, targetId, wx, wy, wz) {
  let marked = false;
  if (targetId != null) {
    const rec = activeTrending.get(targetId);
    if (rec) {
      marked = true;
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      activeTrending.delete(targetId);
    }
    if (!marked && hasTrendingBuff(k.ent(targetId))) {
      marked = true;
    }
  }
  if (marked) {
    spawnTrendingDetonation(k, wx, wy, wz);
  }
  return marked;
}

// ---------------------------------------------------------------------------
// 1. AA — Like-Heart Shard Flock (`Flocking Swarm`, Ranged 460 px)
// ---------------------------------------------------------------------------
const atk = {
  upgraded: true,
  topology: 'Flocking Swarm',
  speed: 1650,

  fire(k, a, fromPos, toPos) {
    if (!fromPos || !toPos) return 0.1;
    const sx = fromPos.x;
    const sy = fromPos.y;
    const sz = fromPos.z;
    const tx = toPos.x;
    const ty = toPos.y;
    const tz = toPos.z;

    const casterId = a ? a.f : null;
    const targetId = a ? a.t : null;
    const dist = Math.hypot(tx - sx, tz - sz);

    const holdSec = 0.030; // 30ms brisk thumb-post flick
    const flightSec = Math.min(0.42, Math.max(0.055, dist / 16.5)); // 1650 px/s = 16.5 u/s
    const tailSec = 0.14;
    const dur = holdSec + flightSec + tailSec;

    if (casterId != null) {
      k.recoil(casterId, 'atk', 0.35);
      k.pulseRim(casterId, PAL.aa.hexMid, 0.85, 0.14);
    }

    k.spawnEffect({
      dur,
      buildupEnd: holdSec,
      telegraphEnd: holdSec,
      holdStart: 0.0,
      holdEnd: holdSec,
      climaxEnd: holdSec + 0.04,
      sustainEnd: holdSec + flightSec,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sx = sx;
        d.sy = sy;
        d.sz = sz;
        d.tx = tx;
        d.ty = ty;
        d.tz = tz;
        d.cid = casterId;
        d.tid = targetId;
        d.holdSec = holdSec;
        d.flightSec = flightSec;
        d.targetDead = false;
        d.missPopFired = false;

        // Beat 1: 30ms thumb-post flick flash at weapon_tip
        d.muzzleFlick = ctx.mesh('sigil', 'plane', {
          style: 2,
          spinDir: 2.6,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.core,
        });

        // Core faceted heart-shard chassis (dark #360D20 bevel + #FF4F8B body + #FFE6F2 2.0x specular edge)
        d.heartCore = ctx.mesh('solid', 'shard', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          fresnelPower: 2.0,
          hdrBoost: PAL.aa.hdr,
          additive: false,
        });

        // Twin angled heart-lobe crystal facets rotating rigidly with heartCore
        d.heartLobes = ctx.swarmInstanced('shard', {
          mode: 'custom',
          manual: true,
          count: 2,
          life: dur,
          colorA: PAL.aa.mid,
          colorB: PAL.aa.core,
          hdr: PAL.aa.hdr,
        });

        // 3 tightly orbiting miniature notification-dot pips in staggered triangular wake
        d.notifDots = ctx.swarmInstanced('glint', {
          mode: 'custom',
          manual: true,
          count: 3,
          life: dur,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: 1.55,
        });

        // Sleek magenta engagement ribbon trail along curled helix path
        d.trail = ctx.trail({
          outer: PAL.aa.dark,
          mid: PAL.aa.mid,
          hot: PAL.aa.core,
          scrollSpeed: 5.2,
          hdrBoost: 1.45,
          additive: true,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;

        // Track live target chest if alive; remember last known coords if target dies
        if (d.tid != null) {
          const te = k.ent(d.tid);
          if (te && !te.dead) {
            k.socketPos(d.tid, 'chest', _v0);
            d.tx = _v0.x;
            d.ty = _v0.y;
            d.tz = _v0.z;
          } else {
            d.targetDead = true;
          }
        }

        // Refresh caster weapon_tip during 30ms wind-up
        if (t < d.holdSec && d.cid != null && k.ent(d.cid)) {
          k.socketPos(d.cid, 'weapon_tip', _v1);
          d.sx = _v1.x;
          d.sy = _v1.y;
          d.sz = _v1.z;
        }

        // Beat 1: 30ms post flick glint
        if (d.muzzleFlick) {
          const mU = remap(t, 0, d.holdSec + 0.045);
          if (mU < 0.99) {
            const mOp = (1.0 - smoothstep(d.holdSec, d.holdSec + 0.045, t)) * 0.92;
            const mScl = 0.24 + 0.34 * easeOutExpo(mU);
            d.muzzleFlick
              .setVisible(true)
              .setPos(d.sx, d.sy, d.sz)
              .setRot(-HALF_PI, 0, t * 8.0)
              .setScale(mScl, mScl, 1)
              .setOpacity(mOp)
              .setTime(t * 4.0);
          } else {
            d.muzzleFlick.setVisible(false);
          }
        }

        const flightU = remap(t, d.holdSec, d.holdSec + d.flightSec);
        const postU = remap(t, d.holdSec + d.flightSec, dur);
        const dx = d.tx - d.sx;
        const dy = d.ty - d.sy;
        const dz = d.tz - d.sz;
        const distHoriz = Math.hypot(dx, dz) || 1;
        const dirX = dx / distHoriz;
        const dirZ = dz / distHoriz;
        const sideX = -dirZ;
        const sideZ = dirX;
        const yaw = yawFromDir(dirX, dirZ);

        // Gentle curled helix flight path (enveloped to 0 at launch & arrival)
        const helixEnv = Math.sin(flightU * PI);
        const helixAng = flightU * TAU * 1.25;
        const helixR = 0.13 * helixEnv;
        const px = lerp(d.sx, d.tx, flightU) + sideX * Math.cos(helixAng) * helixR;
        const py = lerp(d.sy, d.ty, flightU) + Math.sin(helixAng) * helixR * 0.65 + helixEnv * 0.12;
        const pz = lerp(d.sz, d.tz, flightU) + sideZ * Math.cos(helixAng) * helixR;

        const inFlight = t >= d.holdSec * 0.45 && postU < 0.05;
        const spin = t * 5.0; // Locked 5 rad/s rotation
        const scalePop = easeOutBack(remap(t, d.holdSec * 0.45, d.holdSec + 0.045));

        // Heart-shard core prism
        if (d.heartCore) {
          if (inFlight) {
            d.heartCore
              .setVisible(true)
              .setPos(px, py - 0.04, pz)
              .setRot(PI, yaw + spin, 0)
              .setScale(0.32 * scalePop, 0.30 * scalePop, 0.30 * scalePop)
              .setOpacity(1.0)
              .setDissolve(0)
              .setHdr(PAL.aa.hdr)
              .setTime(t * 3.2);
          } else {
            d.heartCore.setVisible(false);
          }
        }

        // Twin angled heart lobes forming crisp faceted 3D heart silhouette
        if (d.heartLobes) {
          if (inFlight) {
            const cosS = Math.cos(yaw + spin);
            const sinS = Math.sin(yaw + spin);
            const lobeOff = 0.075 * scalePop;
            for (let i = 0; i < 2; i += 1) {
              const sgn = i === 0 ? -1 : 1;
              const lx = px + cosS * lobeOff * sgn;
              const ly = py + 0.055 * scalePop;
              const lz = pz - sinS * lobeOff * sgn;
              d.heartLobes.setInstance(
                i,
                lx, ly, lz,
                0, yaw + spin, sgn * 0.48,
                0.24 * scalePop, 0.22 * scalePop, 0.22 * scalePop,
                i === 0 ? PAL.aa.hexMid : PAL.aa.hexCore,
                i === 0 ? 0.98 : 1.75,
              );
            }
          } else {
            d.heartLobes.setInstance(0, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.aa.hexDark, 0);
            d.heartLobes.setInstance(1, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.aa.hexDark, 0);
          }
        }

        // 3 miniature notification dots trailing in staggered triangular wake (or soft unlit miss pop)
        if (d.notifDots) {
          const aliveDots = t >= d.holdSec && postU < 0.98;
          for (let i = 0; i < 3; i += 1) {
            if (!aliveDots) {
              d.notifDots.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.aa.hexDark, 0);
              continue;
            }
            if (postU <= 0.02) {
              // Staggered triangular wake orbiting gently behind the heart
              const lag = 0.14 + i * 0.11;
              const orbitA = t * 7.0 + i * (TAU / 3);
              const lateral = (i === 0 ? 0 : (i === 1 ? -0.15 : 0.15)) + Math.cos(orbitA) * 0.05;
              const vert = (i === 0 ? 0.11 : -0.07) + Math.sin(orbitA) * 0.05;
              const nx = px - dirX * lag + sideX * lateral;
              const ny = py + vert;
              const nz = pz - dirZ * lag + sideZ * lateral;
              const dotScl = (0.14 - i * 0.02) * scalePop;
              d.notifDots.setInstance(
                i,
                nx, ny, nz,
                0, 0, 0,
                dotScl, dotScl, dotScl,
                i === 0 ? PAL.aa.hexCore : PAL.aa.hexMid,
                i === 0 ? 1.75 : 1.15,
              );
            } else {
              // Soft tail fade (or unlit 3-dot miss pop when target died mid-flight)
              const popA = i * (TAU / 3) + 0.5;
              const popR = postU * 0.34;
              const dotScl = (1.0 - postU) * (d.targetDead ? 0.10 : 0.12);
              const col = d.targetDead ? PAL.aa.hexMid : PAL.aa.hexCore;
              const hdr = d.targetDead ? 0.72 * (1.0 - postU) : 1.2 * (1.0 - postU);
              d.notifDots.setInstance(
                i,
                d.tx + Math.cos(popA) * popR,
                d.ty + postU * 0.24,
                d.tz + Math.sin(popA) * popR,
                0, 0, 0,
                dotScl, dotScl, dotScl,
                col,
                hdr,
              );
            }
          }
        }

        // Curled helix ribbon trail
        if (d.trail) {
          const trailFade = 1.0 - smoothstep(0.0, 0.9, postU);
          if (t >= d.holdSec && trailFade > 0.02) {
            populateArcTrail(
              d.trail,
              d.sx, d.sy, d.sz,
              d.tx, d.ty, d.tz,
              flightU,
              0.38,
              0.12,
              0.12,
              TAU * 1.25,
              0,
              8,
              0.14,
              ctx.cameraPos,
            );
            d.trail.setOpacity(trailFade * 0.78);
            d.trail.setDissolve(1.0 - trailFade);
            d.trail.setTime(t * 4.5);
          } else {
            d.trail.setVisible(false);
          }
        }
      },
    });

    return holdSec + flightSec;
  },

  hit(k, a, hitPos) {
    if (!hitPos) return;
    const hx = hitPos.x;
    const hy = hitPos.y;
    const hz = hitPos.z;
    const targetId = a ? a.t : null;
    const te = targetId != null ? k.ent(targetId) : null;
    const isMissOrDead = !!(targetId != null && (!te || te.dead));

    // Miss / target-death path: soft 3 unlit dots with zero bright hit spark
    if (isMissOrDead) {
      k.spawnEffect({
        dur: 0.26,
        buildupEnd: 0.01,
        telegraphEnd: 0.01,
        holdStart: 0.0,
        holdEnd: 0.01,
        climaxEnd: 0.06,
        sustainEnd: 0.14,
        hdrPeak: 0.85,
        onInit(ctx) {
          ctx.data.missDots = ctx.burstInstanced('glint', {
            origin: { x: hx, y: hy, z: hz },
            count: 3,
            delay: 0,
            life: 0.24,
            speedMin: 0.6,
            speedMax: 1.2,
            upMin: 0.4,
            upMax: 0.9,
            gravity: 0.5,
            scaleMin: 0.09,
            scaleMax: 0.13,
            colorA: PAL.aa.mid,
            colorB: PAL.aa.dark,
            hdr: 0.72,
          });
        },
      });
      return;
    }

    // Target hit-flash aligned on impact frame
    if (targetId != null) {
      k.pulseRim(targetId, PAL.aa.hexMid, 1.05, 0.14);
    }
    k.lightWorld(hx, hy + 0.2, hz, PAL.aa.hexMid, 5.5, 0.13);

    const dur = 0.34;
    k.spawnEffect({
      dur,
      buildupEnd: 0.01,
      telegraphEnd: 0.01,
      holdStart: 0.0,
      holdEnd: 0.01,
      climaxEnd: 0.08,
      sustainEnd: 0.16,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx;
        d.hy = hy;
        d.hz = hz;

        // Crisp #FFE6F2 (2.0x) heart-pop flash ring
        d.popSigil = ctx.mesh('sigil', 'plane', {
          style: 2,
          spinDir: -2.0,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.core,
        });

        // 4 fading pink engagement dots drifting upward
        d.engageDots = ctx.burstInstanced('glint', {
          origin: { x: hx, y: hy, z: hz },
          spreadRadius: 0.18,
          count: 4,
          delay: 0.0,
          life: 0.32,
          speedMin: 0.7,
          speedMax: 1.8,
          upMin: 1.3,
          upMax: 2.5,
          gravity: 0.4,
          drag: 2.4,
          scaleMin: 0.12,
          scaleMax: 0.20,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: PAL.aa.hdr,
        });
      },
      onUpdate(t, _dt, _beats, ctx) {
        const d = ctx.data;
        if (d.popSigil) {
          const u = remap(t, 0, 0.16);
          if (u < 0.99) {
            const scl = 0.25 + 0.65 * easeOutExpo(u);
            d.popSigil
              .setVisible(true)
              .setPos(d.hx, d.hy, d.hz)
              .setRot(-HALF_PI, 0, t * 5.0)
              .setScale(scl, scl, 1)
              .setOpacity((1.0 - u) * 0.95)
              .setTime(t * 4.0);
          } else {
            d.popSigil.setVisible(false);
          }
        }
      },
    });
  },
};

// ---------------------------------------------------------------------------
// 2. Q — Hot Take (`Cresting Wave`, Hold-Charged Projectile + 0-2 Bounces)
// ---------------------------------------------------------------------------
function spawnQChargeAura(k, m) {
  const sid = m && m.sid != null ? m.sid : null;
  if (sid != null) {
    const prev = activeQCharges.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeQCharges.delete(sid);
  }

  const maxHoldSec = 1.35;
  const me = k.me(m || {});
  const initDirX = fin(m && m.dx) ? m.dx : 1;
  const initDirZ = fin(m && m.dy) ? m.dy : 0;

  if (sid != null) {
    k.pulseRim(sid, PAL.q.hexMid, 0.95, 0.25);
  }

  const handle = k.spawnEffect({
    dur: maxHoldSec,
    buildupEnd: 0.65,
    telegraphEnd: 1.17,
    holdStart: 1.17,
    holdEnd: 1.30,
    climaxEnd: 1.35,
    sustainEnd: 1.35,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.ox = me.x * S;
      d.oy = 0.92;
      d.oz = me.y * S;
      d.dirX = initDirX;
      d.dirZ = initDirZ;
      d.tier1Pulsed = false;
      d.tier2Pulsed = false;

      // Molten coral-magenta quote-flame orb swelling at weapon_tip (0.55 -> 1.35)
      d.chargeDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.45,
        hdrBoost: 1.75,
        additive: true,
      });

      // Mini curling quote-flame crest preview at weapon_tip
      d.chargeCrest = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.1,
        hdrBoost: 1.9,
        additive: false,
      });

      // 2 orbiting mini quote-spark satellites igniting at 50% and 90% charge + 2 typing sparks at hand_l/hand_r
      d.satellites = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: maxHoldSec,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.2,
      });

      // Dynamic elongating ground lane (546px -> 1014px) with coral bounce-tier ticks
      d.teleTicks = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 6,
        life: maxHoldSec,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.25,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const chargeU = clamp01(t / 1.30);

      if (d.sid != null && k.ent(d.sid)) {
        const basis = k.socketBasis(d.sid, 'weapon_tip', _v0, _v1);
        d.ox = basis.pos.x;
        d.oy = basis.pos.y;
        d.oz = basis.pos.z;
        const bLen = Math.hypot(basis.dir.x, basis.dir.z);
        if (bLen > 1e-4) {
          d.dirX = basis.dir.x / bLen;
          d.dirZ = basis.dir.z / bLen;
        }
        k.socketPos(d.sid, 'hand_l', _v2);
        k.socketPos(d.sid, 'hand_r', _v3);
      } else {
        _v2.set(d.ox - 0.16, d.oy, d.oz);
        _v3.set(d.ox + 0.16, d.oy, d.oz);
      }

      // Rising pulseRim at 50% and 90% bounce-tier unlocks
      if (!d.tier1Pulsed && chargeU >= 0.50) {
        d.tier1Pulsed = true;
        if (d.sid != null) k.pulseRim(d.sid, PAL.q.hexMid, 1.22, 0.25);
      }
      if (!d.tier2Pulsed && chargeU >= 0.90) {
        d.tier2Pulsed = true;
        if (d.sid != null) k.pulseRim(d.sid, PAL.q.hexMid, 1.50, 0.25);
      }

      const yaw = yawFromDir(d.dirX, d.dirZ);
      const sideX = -d.dirZ;
      const sideZ = d.dirX;
      const swell = lerp(0.55, 1.35, easeOutQuad(chargeU));
      const pulse = 1.0 + 0.06 * Math.sin(t * 16.0);

      if (d.chargeDome) {
        d.chargeDome
          .setVisible(true)
          .setPos(d.ox, d.oy - 0.12, d.oz)
          .setRot(0, yaw + t * 2.4, 0)
          .setScale(0.32 * swell * pulse, 0.36 * swell * pulse, 0.32 * swell * pulse)
          .setOpacity(0.55 + 0.35 * chargeU)
          .setHdr(lerp(1.25, 2.35, chargeU))
          .setTime(t * 3.5);
      }

      if (d.chargeCrest) {
        d.chargeCrest
          .setVisible(true)
          .setPos(d.ox + d.dirX * 0.18, d.oy - 0.06, d.oz + d.dirZ * 0.18)
          .setRot(0, yaw, 0)
          .setScale(0.24 * swell, 0.28 * swell, 0.26 * swell)
          .setOpacity(0.75 + 0.25 * chargeU)
          .setHdr(lerp(1.3, 2.5, chargeU))
          .setTime(t * 3.8);
      }

      if (d.satellites) {
        // Satellites 0 & 1: orbiting quote-spark pairs unlocked at 50% and 90%
        const sat1On = chargeU >= 0.50;
        const sat2On = chargeU >= 0.90;
        const orbitR = 0.42 * swell;
        for (let i = 0; i < 2; i += 1) {
          const active = i === 0 ? sat1On : sat2On;
          if (!active) {
            d.satellites.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
            continue;
          }
          const ang = t * 5.8 + i * PI;
          const pop = easeOutBack(remap(chargeU, i === 0 ? 0.50 : 0.90, i === 0 ? 0.62 : 0.98));
          d.satellites.setInstance(
            i,
            d.ox + Math.cos(ang) * orbitR,
            d.oy + 0.12 + Math.sin(ang * 2.0) * 0.09,
            d.oz + Math.sin(ang) * orbitR,
            0.35, -ang, 0.4,
            0.18 * pop, 0.24 * pop, 0.18 * pop,
            i === 1 ? PAL.q.hexCore : PAL.q.hexMid,
            i === 1 ? 2.45 : 1.75,
          );
        }
        // Satellites 2 & 3: rapid two-hand spicy-draft typing sparks at hand_l and hand_r
        const tapL = 0.5 + 0.5 * Math.sin(t * 28.0);
        const tapR = 0.5 + 0.5 * Math.sin(t * 28.0 + PI);
        d.satellites.setInstance(
          2,
          _v2.x, _v2.y + 0.08 * tapL, _v2.z,
          t * 5.0, yaw, 0,
          0.09 * tapL, 0.12 * tapL, 0.09 * tapL,
          PAL.q.hexPink, 1.35,
        );
        d.satellites.setInstance(
          3,
          _v3.x, _v3.y + 0.08 * tapR, _v3.z,
          -t * 5.0, yaw, 0,
          0.09 * tapR, 0.12 * tapR, 0.09 * tapR,
          PAL.q.hexCore, 1.65,
        );
      }

      // Dynamic elongating coral perimeter ticks (546px -> 1014px, width 70px)
      if (d.teleTicks) {
        const rangeW = lerp(5.46, 10.14, chargeU);
        const halfW = 0.35; // 70px / 2 = 0.35u
        const fx = d.ox;
        const fz = d.oz;
        for (let i = 0; i < 3; i += 1) {
          const frac = (i + 1) / 3;
          const distU = rangeW * frac;
          const unlocked = (i === 0) || (i === 1 && chargeU >= 0.50) || (i === 2 && chargeU >= 0.90);
          const col = unlocked ? PAL.q.hexCore : PAL.q.hexMid;
          const hdr = unlocked ? 1.45 : 0.72;
          const tickLen = unlocked ? 0.42 : 0.24;
          const bx = fx + d.dirX * distU;
          const bz = fz + d.dirZ * distU;
          d.teleTicks.setInstance(
            i * 2,
            bx + sideX * halfW, 0.06, bz + sideZ * halfW,
            0, yaw, 0,
            0.05, 0.04, tickLen,
            col, hdr,
          );
          d.teleTicks.setInstance(
            i * 2 + 1,
            bx - sideX * halfW, 0.06, bz - sideZ * halfW,
            0, yaw, 0,
            0.05, 0.04, tickLen,
            col, hdr,
          );
        }
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeQCharges.get(sid);
        if (cur && cur.handle === handle) activeQCharges.delete(sid);
      }
    },
  });

  if (sid != null && handle) {
    activeQCharges.set(sid, { handle, startedAt: nowMs() });
  }
  return handle;
}

function spawnQCrestImpact(k, wx, wz, scaleMul) {
  const s = scaleMul > 0 ? scaleMul : 1.0;
  _vPost.set(wx, 0.75, wz);
  clearImpactOpts();
  _impOpts.dur = 0.26;
  _impOpts.washA = PAL.q.mid;
  _impOpts.washB = PAL.q.core;
  _impOpts.shockwave = 0.28 * s;
  _impOpts.shockDur = 0.22;
  _impOpts.flash = 0.24 * s;
  _impOpts.colorWash = 0.16 * s;
  _impOpts.heatHaze = 0.18 * s;
  k.impactPost(_impOpts);
  k.bloomPulse(0.48 * Math.min(1.0, s + 0.1), 0.18);
  k.lightWorld(wx, 0.95, wz, PAL.q.hexMid, 11.0 * s, 0.24);
  k.shake(0.065 * s);

  const dur = 0.56;
  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.11,
    sustainEnd: 0.22,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.s = s;

      // 2-frame #FFF5CC (2.7x) coral-white crest impact dome with depth-softened floor seam
      d.impactDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.q.core,
        fresnelPower: 1.9,
        contactWidth: 0.65,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Curl-flowmap eroding floor scorch wave ring
      d.floorVortex = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.q.pink,
        hot: PAL.q.core,
        swirlTwist: 2.2,
        spinSpeed: 2.6,
        radialSpeed: 0.75,
        flowStrength: 0.20,
        hdrBoost: 2.1,
        additive: true,
      });

      // Upward coral-pink quote crest burst arc
      d.crestRing = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 4.5,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // 12 seeded smoldering comment embers drifting upward (Beat 5 aftermath)
      d.embers = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.45, z: wz },
        spreadRadius: 0.55 * s,
        count: k.lite ? 6 : 12,
        delay: 0.03,
        life: 0.52,
        speedMin: 0.8,
        speedMax: 2.6 * s,
        upMin: 1.4,
        upMax: 3.4,
        gravity: 0.8,
        drag: 2.1,
        scaleMin: 0.10 * s,
        scaleMax: 0.22 * s,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      const pop = easeOutExpo(remap(t, 0, 0.18));
      const after = beats.aftermath;

      if (d.impactDome) {
        const op = (1.0 - smoothstep(0.06, 0.34, t)) * 0.95;
        d.impactDome
          .setVisible(op > 0.01)
          .setPos(d.wx, 0.04, d.wz)
          .setScale((0.45 + pop * 1.15) * d.s, (0.40 + pop * 0.95) * d.s, (0.45 + pop * 1.15) * d.s)
          .setOpacity(op)
          .setDissolve(remap(t, 0.07, 0.34))
          .setHdr(lerp(PAL.q.hdr, 0.72, u))
          .setTime(t * 3.8);
      }

      if (d.floorVortex) {
        const vOp = (1.0 - smoothstep(0.18, dur, t)) * 0.88;
        const r = (0.55 + pop * 1.15) * d.s;
        d.floorVortex
          .setVisible(vOp > 0.01)
          .setPos(d.wx, 0.06, d.wz)
          .setScale(r, 1.0, r)
          .setOpacity(vOp)
          .setDissolve(after)
          .setHdr(lerp(2.2, 0.65, after))
          .setTime(t * 2.8);
      }

      if (d.crestRing) {
        const cOp = (1.0 - smoothstep(0.08, 0.38, t)) * 0.90;
        const cr = (0.42 + pop * 0.95) * d.s;
        d.crestRing
          .setVisible(cOp > 0.01)
          .setPos(d.wx, 0.38 + pop * 0.35, d.wz)
          .setRot(0.32, t * 4.5, 0)
          .setScale(cr, cr * 0.85, cr)
          .setOpacity(cOp)
          .setDissolve(remap(t, 0.10, 0.38))
          .setHdr(lerp(PAL.q.hdr, 0.80, u))
          .setTime(t * 4.2);
      }
    },
  });
}

function spawnQBounceLeap(k, x0Sim, y0Sim, x1Sim, y1Sim, bounceIdx) {
  const scaleMul = bounceIdx === 0 ? 0.85 : 0.70; // Matches [0.5, 0.35] damage decay
  const x0 = x0Sim * S;
  const z0 = y0Sim * S;
  const x1 = x1Sim * S;
  const z1 = y1Sim * S;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.hypot(dx, dz) || 1;
  const yaw = yawFromDir(dx / dist, dz / dist);
  const hopSec = Math.min(0.28, Math.max(0.14, dist / 16.5));
  const afterSec = 0.30;
  const dur = hopSec + afterSec;

  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: hopSec,
    sustainEnd: hopSec,
    hdrPeak: PAL.q.hdr * scaleMul,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.yaw = yaw;
      d.hopSec = hopSec;
      d.scaleMul = scaleMul;
      d.impactFired = false;

      // Mini leaping fiery repost-wave crest
      d.miniCrest = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        hdrBoost: PAL.q.hdr * scaleMul,
        additive: false,
      });

      // Dynamic arcing repost ribbon trail
      d.arcTrail = ctx.trail({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 5.5,
        hdrBoost: 2.1 * scaleMul,
        additive: true,
      });

      // Orbiting quote-spark twin flanking the bounce
      d.quoteSparks = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 2,
        life: dur,
        colorA: PAL.q.core,
        colorB: PAL.q.pink,
        hdr: 2.3 * scaleMul,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = remap(t, 0, d.hopSec);
      const after = remap(t, d.hopSec, dur);
      const archH = 0.85 * d.scaleMul;
      const px = lerp(d.x0, d.x1, u);
      const py = 0.55 + Math.sin(u * PI) * archH;
      const pz = lerp(d.z0, d.z1, u);

      if (!d.impactFired && t >= d.hopSec - 0.012) {
        d.impactFired = true;
        spawnQCrestImpact(k, d.x1, d.z1, d.scaleMul);
      }

      if (d.miniCrest) {
        const op = 1.0 - smoothstep(0.0, 0.75, after);
        if (op > 0.01) {
          const pitch = -Math.cos(u * PI) * 0.55;
          d.miniCrest
            .setVisible(true)
            .setPos(px, py - 0.18, pz)
            .setRot(pitch, d.yaw, 0)
            .setScale(0.58 * d.scaleMul, 0.62 * d.scaleMul, 0.62 * d.scaleMul)
            .setOpacity(op)
            .setDissolve(after)
            .setHdr(lerp(PAL.q.hdr * d.scaleMul, 0.7, after))
            .setTime(t * 4.2);
        } else {
          d.miniCrest.setVisible(false);
        }
      }

      if (d.quoteSparks) {
        const alive = after < 0.35;
        for (let i = 0; i < 2; i += 1) {
          if (!alive) {
            d.quoteSparks.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
            continue;
          }
          const a = t * 9.0 + i * PI;
          const r = 0.28 * d.scaleMul;
          const sc = 0.15 * d.scaleMul * (1.0 - after * 2.5);
          d.quoteSparks.setInstance(
            i,
            px + Math.cos(a) * r, py + 0.14 + Math.sin(a) * 0.1, pz + Math.sin(a) * r,
            0.3, -a, 0.4,
            sc, sc * 1.4, sc,
            i === 0 ? PAL.q.hexCore : PAL.q.hexPink,
            2.1 * d.scaleMul,
          );
        }
      }

      if (d.arcTrail) {
        const tFade = 1.0 - smoothstep(0.0, 0.95, after);
        if (tFade > 0.02) {
          populateArcTrail(
            d.arcTrail,
            d.x0, 0.58, d.z0,
            d.x1, 0.58, d.z1,
            u,
            0.68,
            archH,
            0.08,
            8.0,
            bounceIdx * 2.1,
            10,
            0.26 * d.scaleMul,
            ctx.cameraPos,
          );
          d.arcTrail.setOpacity(tFade * 0.88);
          d.arcTrail.setDissolve(1.0 - tFade);
          d.arcTrail.setTime(t * 5.0);
        } else {
          d.arcTrail.setVisible(false);
        }
      }
    },
  });
}

function spawnQHotTakeWave(k, m) {
  const sid = m && m.sid != null ? m.sid : null;
  if (sid != null) {
    const ch = activeQCharges.get(sid);
    if (ch && ch.handle && ch.handle.isAlive()) ch.handle.stop();
    activeQCharges.delete(sid);
    activeQBounces.set(sid, 0);
  }

  const me = k.me(m || {});
  const sxSim = fin(m && m.x) ? m.x : me.x;
  const sySim = fin(m && m.y) ? m.y : me.y;
  let dx = fin(m && m.dx) ? m.dx : Math.cos(k.ang(m || {}));
  let dz = fin(m && m.dy) ? m.dy : Math.sin(k.ang(m || {}));
  const dLen = Math.hypot(dx, dz) || 1;
  dx /= dLen;
  dz /= dLen;

  const rangeSim = fin(m && m.range) ? m.range : 820;
  const speedSim = fin(m && m.speed) ? m.speed : 1650;
  const widthSim = fin(m && m.width) ? m.width : 70;
  const chargeFrac = clamp01((rangeSim - 546) / (1014 - 546));

  // Resolve launch anchor from weapon_tip when caster is close to projectile origin
  let ox = sxSim * S;
  let oz = sySim * S;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
    if (Math.hypot(_v0.x - ox, _v0.z - oz) < 1.2) {
      ox = _v0.x;
      oz = _v0.z;
    }
  }

  const rangeW = rangeSim * S;
  const speedW = Math.max(8.0, speedSim * S);
  const widthW = Math.max(0.55, widthSim * S);
  const ex = ox + dx * rangeW;
  const ez = oz + dz * rangeW;
  const yaw = yawFromDir(dx, dz);

  const holdEnd = 0.070; // Locked 70ms spicy-draft compression swell
  const flightSec = Math.min(0.75, Math.max(0.24, rangeW / speedW));
  const afterDur = 0.52; // Locked +520ms cooling aftermath
  const dur = holdEnd + flightSec + afterDur;
  const chargeScale = lerp(0.82, 1.22, chargeFrac);

  if (sid != null) {
    k.recoil(sid, 'q', lerp(0.38, 0.62, chargeFrac));
    k.pulseRim(sid, PAL.q.hexMid, lerp(1.05, 1.50, chargeFrac), 0.25);
  }

  const handle = k.spawnEffect({
    dur,
    buildupEnd: holdEnd * 0.4,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: holdEnd + 0.09,
    sustainEnd: holdEnd + flightSec,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox;
      d.oz = oz;
      d.ex = ex;
      d.ez = ez;
      d.dx = dx;
      d.dz = dz;
      d.yaw = yaw;
      d.rangeW = rangeW;
      d.widthW = widthW;
      d.chargeScale = chargeScale;
      d.holdEnd = holdEnd;
      d.flightSec = flightSec;
      d.launchFired = false;
      d.endFired = false;
      d.stoppedAtU = -1;

      // Beat 3: #FFF5CC (2.7x) muzzle compression ring flare at release
      d.muzzleRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 5.0,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Beat 4: Sculpted 3D Cresting Flame Wave shell (#3B1218 soot underside / #FF7B54 mid / #FFF5CC 2.7x lip)
      d.waveShell = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: PAL.q.hdr,
        additive: false,
      });

      // 2-phase scrolling coral-pink flame ribbon crest wrapping the wave lip
      d.flameRibbon = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.q.dark,
        mid: PAL.q.pink,
        hot: PAL.q.core,
        scrollSpeed: 4.8,
        hdrBoost: 2.25,
        additive: true,
      });

      // Floor curl-flowmap scorch wake sliding directly under the cresting wave
      d.floorWake = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.q.pink,
        hot: PAL.q.core,
        swirlTwist: 2.0,
        spinSpeed: 2.4,
        radialSpeed: 0.65,
        flowStrength: 0.18,
        hdrBoost: 1.45,
        additive: true,
      });

      // Sculpted twin quotation-mark flame horns flanking the wave crest + 2 orbiting quote sparks
      d.quoteHorns = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 4,
        life: dur,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.4,
      });

      // Molten coral ribbon trail streaming behind the crest
      d.trail = ctx.trail({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 5.0,
        hdrBoost: 1.95,
        additive: true,
      });

      // Beat 5: 12 seeded smoldering comment embers drifting upward from wave dissolution
      d.embers = ctx.burstInstanced('glint', {
        origin: { x: ex, y: 0.35, z: ez },
        spreadRadius: 0.65 * chargeScale,
        count: k.lite ? 6 : 12,
        delay: holdEnd + flightSec * 0.92,
        life: afterDur,
        speedMin: 0.6,
        speedMax: 2.1,
        upMin: 1.1,
        upMax: 2.8,
        gravity: 0.4,
        drag: 2.2,
        scaleMin: 0.09,
        scaleMax: 0.19,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 1.85,
      });

      // Soot debris motes cooling to #3B1218 (non-blooming)
      d.soot = ctx.burstInstanced('box', {
        origin: { x: ex, y: 0.25, z: ez },
        spreadRadius: 0.6 * chargeScale,
        count: k.lite ? 4 : 8,
        delay: holdEnd + flightSec * 0.95,
        life: afterDur,
        speedMin: 0.4,
        speedMax: 1.5,
        upMin: 0.8,
        upMax: 1.8,
        gravity: 0.6,
        drag: 2.5,
        scaleMin: 0.06,
        scaleMax: 0.12,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 0.72,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const sideX = -d.dz;
      const sideZ = d.dx;

      // One-shot release climax cue at t = holdEnd (70ms)
      if (!d.launchFired && t >= d.holdEnd - 0.01) {
        d.launchFired = true;
        k.lightWorld(d.ox + d.dx * 0.4, 0.95, d.oz + d.dz * 0.4, PAL.q.hexMid, 10.5, 0.22);
        k.bloomPulse(0.44, 0.15);
      }

      // Flight progress with easeOutExpo surge snap at release
      const rawFlight = remap(t, d.holdEnd, d.holdEnd + d.flightSec);
      const flightU = d.stoppedAtU >= 0 ? Math.min(rawFlight, d.stoppedAtU) : rawFlight;
      const surgeU = lerp(flightU, easeOutExpo(flightU), 0.18);
      const afterU = beats.aftermath;

      const curX = lerp(d.ox, d.ex, surgeU);
      const curZ = lerp(d.oz, d.ez, surgeU);

      // Muzzle compression ring flare across 0 -> holdEnd + 0.14s
      if (d.muzzleRing) {
        const mOp = t < d.holdEnd
          ? (0.45 + 0.55 * smoothstep(0, d.holdEnd, t))
          : (1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.16, t));
        if (mOp > 0.01) {
          const compress = t < d.holdEnd
            ? lerp(0.92, 0.52, easeInQuad(t / d.holdEnd))
            : lerp(0.52, 1.48, easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.16)));
          d.muzzleRing
            .setVisible(true)
            .setPos(d.ox + d.dx * 0.25, 0.78, d.oz + d.dz * 0.25)
            .setRot(0, d.yaw, t * 5.0)
            .setScale(compress * d.chargeScale, compress * d.chargeScale, compress * 0.75)
            .setOpacity(mOp * 0.95)
            .setDissolve(t < d.holdEnd ? 0 : remap(t, d.holdEnd + 0.04, d.holdEnd + 0.16))
            .setHdr(t < d.holdEnd ? 1.85 : PAL.q.hdr)
            .setTime(t * 4.5);
        } else {
          d.muzzleRing.setVisible(false);
        }
      }

      // Primary 3D Cresting Flame Wave
      const waveAlive = afterU < 0.98;
      const preScale = t < d.holdEnd
        ? lerp(0.42, 0.28, easeInQuad(t / d.holdEnd)) // 70ms compression swell
        : easeOutBack(remap(t, d.holdEnd, d.holdEnd + 0.08));
      const crestH = (0.86 + 0.24 * Math.sin(flightU * PI)) * d.chargeScale * preScale * (1.0 - 0.45 * afterU);
      const crestW = (d.widthW * 1.15) * d.chargeScale * preScale * (1.0 - 0.22 * afterU);
      const crestD = 1.05 * d.chargeScale * preScale * (1.0 - 0.35 * afterU);

      if (d.waveShell) {
        if (waveAlive) {
          d.waveShell
            .setVisible(true)
            .setPos(curX, 0.04, curZ)
            .setRot(0, d.yaw, 0)
            .setScale(crestW, Math.max(0.05, crestH), crestD)
            .setOpacity((1.0 - afterU) * 0.96)
            .setDissolve(afterU)
            .setHdr(lerp(PAL.q.hdr, 0.65, afterU))
            .setTime(t * 3.8);
        } else {
          d.waveShell.setVisible(false);
        }
      }

      // Sweeping coral-pink flame crest ribbon
      if (d.flameRibbon) {
        if (waveAlive && t >= d.holdEnd * 0.7) {
          d.flameRibbon
            .setVisible(true)
            .setPos(curX, 0.44 * d.chargeScale * (1.0 - 0.3 * afterU), curZ)
            .setRot(0.28, d.yaw - HALF_PI + Math.sin(t * 9.0) * 0.12, 0)
            .setScale(crestW * 0.72, crestH * 0.78, crestD * 0.85)
            .setOpacity((1.0 - afterU) * 0.86)
            .setDissolve(afterU)
            .setHdr(lerp(2.45, 0.65, afterU))
            .setTime(t * 5.2);
        } else {
          d.flameRibbon.setVisible(false);
        }
      }

      // Curl-flowmap floor scorch wake
      if (d.floorWake) {
        const wOp = (1.0 - afterU) * (t < d.holdEnd ? 0.45 : 0.78);
        if (wOp > 0.01) {
          d.floorWake
            .setVisible(true)
            .setPos(curX, 0.055, curZ)
            .setScale(crestW * 0.92, 1.0, crestD * 1.1)
            .setOpacity(wOp)
            .setDissolve(afterU)
            .setHdr(lerp(1.65, 0.60, afterU))
            .setTime(t * 3.4);
        } else {
          d.floorWake.setVisible(false);
        }
      }

      // Sculpted quotation-mark flame horns flanking the wave crest
      if (d.quoteHorns) {
        const showQ = t >= d.holdEnd * 0.8 && afterU < 0.72;
        const qFade = 1.0 - smoothstep(0.0, 0.72, afterU);
        for (let i = 0; i < 4; i += 1) {
          if (!showQ) {
            d.quoteHorns.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
            continue;
          }
          const isLeft = (i & 1) === 0;
          const isRear = i >= 2;
          const sgn = isLeft ? -1 : 1;
          const lat = sgn * (0.42 + (isRear ? 0.16 : 0.0)) * d.chargeScale;
          const back = (isRear ? -0.32 : 0.14) * d.chargeScale;
          const bob = Math.sin(t * 14.0 + i * 1.4) * 0.08;
          const sc = (isRear ? 0.16 : 0.24) * d.chargeScale * qFade;
          d.quoteHorns.setInstance(
            i,
            curX + sideX * lat + d.dx * back,
            (isRear ? 0.62 : 0.82) * d.chargeScale + bob,
            curZ + sideZ * lat + d.dz * back,
            0.42, d.yaw + sgn * 0.35, sgn * 0.52,
            sc, sc * 1.55, sc,
            isRear ? PAL.q.hexPink : PAL.q.hexCore,
            isRear ? 1.55 * qFade : 2.55 * qFade,
          );
        }
      }

      // Molten flame ribbon trail behind wave
      if (d.trail) {
        const tFade = 1.0 - smoothstep(0.0, 0.85, afterU);
        if (t >= d.holdEnd && tFade > 0.02) {
          populateArcTrail(
            d.trail,
            d.ox, 0.42, d.oz,
            d.ex, 0.42, d.ez,
            surgeU,
            0.34,
            0.10,
            0.14 * d.chargeScale,
            10.0,
            t * 2.0,
            10,
            0.38 * d.chargeScale,
            ctx.cameraPos,
          );
          d.trail.setOpacity(tFade * 0.86);
          d.trail.setDissolve(1.0 - tFade);
          d.trail.setTime(t * 5.0);
        } else {
          d.trail.setVisible(false);
        }
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeQWaves.get(sid);
        if (cur && cur.handle === handle) activeQWaves.delete(sid);
      }
    },
  });

  if (sid != null && handle) {
    activeQWaves.set(sid, { handle, ox, oz, dx, dz, rangeW });
  }
  return handle;
}

const q = {
  upgraded: true,
  topology: 'Cresting Wave',

  cast(k, m) {
    if (!m) return false;

    // Beat 1 & 2: 200-1300ms Hot Take charge swell
    if (m.k === 'charge') {
      spawnQChargeAura(k, m);
      return true;
    }

    if (m.k === 'chargeEnd') {
      if (m.sid != null) {
        const rec = activeQCharges.get(m.sid);
        if (rec && rec.handle && rec.handle.isAlive()) rec.handle.stop();
        activeQCharges.delete(m.sid);
      }
      return true;
    }

    // Repost bounces (0..2 leaps within 380px, decaying 0.85x -> 0.70x)
    if (m.k === 'hop' || m.k === 'zap') {
      if (fin(m.x0, m.y0, m.x1, m.y1)) {
        const idx = m.sid != null ? (activeQBounces.get(m.sid) || 0) : 0;
        if (m.sid != null) activeQBounces.set(m.sid, Math.min(2, idx + 1));
        spawnQBounceLeap(k, m.x0, m.y0, m.x1, m.y1, idx);
        return true;
      }
      return false;
    }

    // Primary impact hit
    if (m.k === 'hit') {
      const vp = m.id != null ? k.ent(m.id) : null;
      const wx = vp && fin(vp.x) ? vp.x * S : (fin(m.x) ? m.x * S : null);
      const wz = vp && fin(vp.y) ? vp.y * S : (fin(m.y) ? m.y * S : null);
      if (wx !== null && wz !== null) {
        spawnQCrestImpact(k, wx, wz, 1.0);
      }
      return true;
    }

    // Projectile release: return true so legacy 2D bolt does not overlap our 3D Cresting Wave
    spawnQHotTakeWave(k, m);
    return true;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    spawnQCrestImpact(k, x * S, y * S, 1.0);
  },
};

// ---------------------------------------------------------------------------
// 3. W — Hashtag (`Orthogonal Cage`, Instant Target + 6000ms Trending Mark)
// ---------------------------------------------------------------------------
function spawnWHashtagStamp(k, m, xSim, ySim) {
  const sid = m && m.sid != null ? m.sid : null;
  const tid = m && (m.tid != null ? m.tid : (m.id != null ? m.id : null));
  const markMs = m && fin(m.ms) ? m.ms : 6000;

  let sx;
  let sy;
  let sz;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
    sx = _v0.x;
    sy = _v0.y;
    sz = _v0.z;
  } else {
    const me = k.me(m || {});
    sx = (fin(m && m.x0) ? m.x0 : me.x) * S;
    sy = 0.92;
    sz = (fin(m && m.y0) ? m.y0 : me.y) * S;
  }

  let tx = xSim * S;
  let ty = 0.95;
  let tz = ySim * S;
  if (tid != null && k.ent(tid)) {
    k.socketPos(tid, 'chest', _v1);
    tx = _v1.x;
    ty = _v1.y;
    tz = _v1.z;
  }

  const holdEnd = 0.050; // Locked 50ms tag-stamp click
  const sustainEnd = 0.55; // Cage stays rigid 0.05 -> 0.55s
  const dur = 0.95; // Cooling erosion 0.55 -> 0.95s

  if (sid != null) {
    k.recoil(sid, 'w', 0.45);
    k.pulseRim(sid, PAL.w.hexMid, 1.1, 0.18);
  }

  // Spawn persistent 6000ms overhead rotating `#` Trending crown on target
  spawnTrendingCrown(k, tid, tx, tz, markMs * 0.001);

  k.spawnEffect({
    dur,
    buildupEnd: holdEnd,
    telegraphEnd: holdEnd,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: holdEnd + 0.08,
    sustainEnd,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.tid = tid;
      d.sx = sx;
      d.sy = sy;
      d.sz = sz;
      d.tx = tx;
      d.ty = ty;
      d.tz = tz;
      d.holdEnd = holdEnd;
      d.climaxFired = false;

      // Beat 1: Crisp #FF4B83 laser-tag vector from weapon_tip to target chest
      d.tagBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 6.5,
        contactWidth: 0.35,
        hdrBoost: 2.2,
        additive: true,
      });
      if (d.tagBeam) d.tagBeam.mesh.rotation.order = 'YXZ';

      // Beat 2: Orthogonal `#` corner-bracket ground footprint snap (r = 0.85u)
      d.footBracket = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
      });

      // Beat 3 & 4: Depth-softened 3D orthogonal cage chassis at target base
      d.cageBase = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.1,
        contactWidth: 0.55,
        hdrBoost: PAL.w.hdr,
        additive: false,
      });

      // 4 interlocking 3D `#` octothorpe bars (4 dark bevel chassis + 4 neon rails + 4 white weld joints = 12 instances)
      d.octothorpe = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 12,
        life: dur,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: PAL.w.hdr,
      });

      // Beat 5: 8 seeded magenta sparks drifting off during cage erosion
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: tx, y: 0.85, z: tz },
        spreadRadius: 0.72,
        count: k.lite ? 4 : 8,
        delay: sustainEnd - 0.02,
        life: 0.38,
        speedMin: 1.0,
        speedMax: 3.0,
        upMin: 0.8,
        upMax: 2.4,
        gravity: 2.0,
        drag: 2.4,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Track moving target champion cleanly throughout cage clamp & erosion
      if (d.tid != null) {
        const te = k.ent(d.tid);
        if (te && !te.dead) {
          k.socketPos(d.tid, 'chest', _v0);
          d.tx = _v0.x;
          d.ty = _v0.y;
          d.tz = _v0.z;
        }
      }
      if (t < 0.14 && d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'weapon_tip', _v1);
        d.sx = _v1.x;
        d.sy = _v1.y;
        d.sz = _v1.z;
      }

      // One-shot Beat 3 clamp climax at t = 50ms
      if (!d.climaxFired && t >= d.holdEnd - 0.008) {
        d.climaxFired = true;
        _vPost.set(d.tx, d.ty, d.tz);
        clearImpactOpts();
        _impOpts.dur = 0.20;
        _impOpts.washA = PAL.w.mid;
        _impOpts.washB = PAL.w.core;
        _impOpts.shockwave = 0.20;
        _impOpts.shockDur = 0.18;
        _impOpts.flash = 0.18;
        k.impactPost(_impOpts);
        k.bloomPulse(0.44, 0.16);
        k.lightWorld(d.tx, 1.05, d.tz, PAL.w.hexMid, 10.0, 0.22);
        if (d.tid != null) k.pulseRim(d.tid, PAL.w.hexMid, 1.35, 0.22);
      }

      const afterU = beats.aftermath;

      // Beat 1: Crisp laser-tag vector from weapon_tip to target chest (0 -> 0.16s)
      if (d.tagBeam) {
        const bOp = 1.0 - smoothstep(0.05, 0.17, t);
        if (bOp > 0.01) {
          const rad = lerp(0.45, 0.95, easeOutExpo(remap(t, 0, 0.05))) * bOp;
          orientBeam3D(d.tagBeam, d.sx, d.sy, d.sz, d.tx, d.ty, d.tz, rad);
          d.tagBeam
            .setOpacity(bOp * 0.95)
            .setProgress(easeOutExpo(remap(t, 0, 0.045)))
            .setDissolve(remap(t, 0.06, 0.17))
            .setHdr(t >= d.holdEnd ? PAL.w.hdr : 1.75)
            .setTime(t * 6.0);
        } else {
          d.tagBeam.setVisible(false);
        }
      }

      // Beat 2: Orthogonal ground corner-bracket footprint (r = 0.85u)
      if (d.footBracket) {
        const fOp = (1.0 - afterU) * (t < d.holdEnd ? 0.95 : 0.72);
        if (fOp > 0.01) {
          const snap = t < d.holdEnd
            ? lerp(2.35, 1.70, easeOutExpo(t / d.holdEnd))
            : 1.70 * (1.0 - 0.12 * afterU);
          d.footBracket
            .setVisible(true)
            .setPos(d.tx, 0.055, d.tz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(snap, snap, 1)
            .setOpacity(fOp)
            .setTime(t * 2.5);
        } else {
          d.footBracket.setVisible(false);
        }
      }

      // Beat 3 & 4: Depth-softened floor-projected cage frame
      if (d.cageBase) {
        if (t >= d.holdEnd * 0.8 && afterU < 0.96) {
          const clampIn = easeOutBack(remap(t, d.holdEnd, d.holdEnd + 0.09));
          const radW = lerp(1.55, 1.15, clamp01(clampIn)) * (1.0 - 0.18 * afterU);
          const h = 1.48 * (1.0 - 0.25 * afterU);
          d.cageBase
            .setVisible(true)
            .setPos(d.tx, 0.04, d.tz)
            .setRot(0, 0, 0)
            .setScale(radW, h, radW)
            .setOpacity((1.0 - afterU) * 0.72)
            .setDissolve(afterU)
            .setHdr(beats.climax > 0.2 ? PAL.w.hdr : 1.35)
            .setTime(t * 2.4);
        } else {
          d.cageBase.setVisible(false);
        }
      }

      // 4 interlocking 3D neon-pink `#` octothorpe bars slamming inward around the target
      if (d.octothorpe) {
        const showBars = t >= d.holdEnd * 0.7 && afterU < 0.98;
        const slamU = easeOutBack(remap(t, d.holdEnd, d.holdEnd + 0.085));
        const flash2f = 1.0 - smoothstep(d.holdEnd + 0.02, d.holdEnd + 0.085, t);
        const fade = 1.0 - afterU;
        // Outer bars erode inward along their axial UV during aftermath
        const axialLen = 1.62 * (1.0 - 0.78 * easeInQuad(afterU));
        const spread = lerp(1.18, 0.44, clamp01(slamU));
        const barThick = 0.095 * fade;
        const centerY = 0.88;

        for (let i = 0; i < 4; i += 1) {
          if (!showBars || axialLen <= 0.05) {
            d.octothorpe.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
            d.octothorpe.setInstance(i + 4, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
            d.octothorpe.setInstance(i + 8, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
            continue;
          }
          // Bars 0,1 run along X (z = +/- spread); Bars 2,3 run along Z (x = +/- spread) -> crisp 3D `#` lattice!
          const alongZ = i >= 2;
          const sgn = (i & 1) === 0 ? -1 : 1;
          const bx = d.tx + (alongZ ? sgn * spread : 0);
          const bz = d.tz + (alongZ ? 0 : sgn * spread);
          const by = centerY + (alongZ ? 0.06 : -0.06);
          const sx = alongZ ? barThick : axialLen;
          const sz = alongZ ? axialLen : barThick;
          const sy = barThick * 1.15;

          // Layer A: Dark #3B0B1E beveled chassis (no bloom)
          d.octothorpe.setInstance(
            i,
            bx, by, bz,
            0, 0, 0,
            sx * 1.08, sy * 1.22, sz * 1.08,
            PAL.w.hexDark, 0.78 * fade,
          );
          // Layer B: Glowing #FF4B83 neon-pink rails (spikes white on 2-frame clamp climax)
          d.octothorpe.setInstance(
            i + 4,
            bx, by, bz,
            0, 0, 0,
            sx * 0.94, sy * 0.76, sz * 0.94,
            flash2f > 0.35 ? PAL.w.hexCore : PAL.w.hexMid,
            flash2f > 0.35 ? PAL.w.hdr : 1.02 * fade,
          );
          // Layer C: 4 `#FFFFFF (2.6x)` core weld joints at the 4 intersections of the `#`
          const jx = d.tx + ((i & 1) === 0 ? -spread : spread);
          const jz = d.tz + (i < 2 ? -spread : spread);
          const jointS = (0.14 + 0.12 * flash2f) * fade;
          d.octothorpe.setInstance(
            i + 8,
            jx, centerY, jz,
            0, PI * 0.25, 0,
            jointS, jointS * 1.4, jointS,
            PAL.w.hexCore,
            lerp(1.65, PAL.w.hdr, flash2f) * fade,
          );
        }
      }
    },
    onDispose(ctx) {
      if (ctx.data.tagBeam) ctx.data.tagBeam.mesh.rotation.order = 'XYZ';
    },
  });
}

const w = {
  upgraded: true,
  topology: 'Orthogonal Cage',

  cast(k, m) {
    if (!m) return false;
    const pt = k.at(m);
    spawnWHashtagStamp(k, m, pt.x, pt.y);
    return true;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    spawnWHashtagStamp(k, m || {}, x, y);
  },
};

// ---------------------------------------------------------------------------
// 4. E — Clickbait (`Angular Cone`, 70-deg Delayed Charm Cone + Tethers)
// ---------------------------------------------------------------------------
function spawnECharmTether(k, casterId, victimId, lifeSec) {
  const dur = lifeSec > 0.2 ? lifeSec : 0.90;
  k.spawnEffect({
    dur,
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.14,
    sustainEnd: dur - 0.15,
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.cid = casterId;
      d.vid = victimId;

      // Glowing neon-pink charm pointer beam linking victim head -> Viral chest
      d.tetherBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.pink,
        core: PAL.e.core,
        scrollSpeed: 4.5,
        contactWidth: 0.35,
        hdrBoost: 1.75,
        additive: true,
      });
      if (d.tetherBeam) d.tetherBeam.mesh.rotation.order = 'YXZ';

      // 3 inward-sliding clickbait arrow shards pulling victim's gaze toward Viral
      d.arrows = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: 3,
        life: dur,
        colorA: PAL.e.core,
        colorB: PAL.e.arrowRed,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const ce = d.cid != null ? k.ent(d.cid) : null;
      const ve = d.vid != null ? k.ent(d.vid) : null;
      if (!ce || ce.dead || !ve || ve.dead) {
        if (d.tetherBeam) d.tetherBeam.setVisible(false);
        if (d.arrows) {
          for (let i = 0; i < 3; i += 1) {
            d.arrows.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
          }
        }
        return;
      }

      k.socketPos(d.vid, 'head', _v0);
      k.socketPos(d.cid, 'chest', _v1);
      const fade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(dur - 0.16, dur, t));

      if (d.tetherBeam) {
        orientBeam3D(d.tetherBeam, _v0.x, _v0.y, _v0.z, _v1.x, _v1.y, _v1.z, 0.45 * fade);
        d.tetherBeam
          .setOpacity(fade * 0.82)
          .setDissolve(1.0 - fade)
          .setTime(t * 4.5);
      }

      if (d.arrows) {
        const dx = _v1.x - _v0.x;
        const dz = _v1.z - _v0.z;
        const yaw = yawFromDir(dx, dz);
        for (let i = 0; i < 3; i += 1) {
          const frac = (t * 1.9 + i / 3) % 1.0;
          const ax = lerp(_v0.x, _v1.x, frac);
          const ay = lerp(_v0.y, _v1.y, frac) + Math.sin(frac * PI) * 0.18;
          const az = lerp(_v0.z, _v1.z, frac);
          const env = Math.sin(frac * PI) * fade;
          const sc = 0.18 * env;
          d.arrows.setInstance(
            i,
            ax, ay, az,
            HALF_PI, yaw, 0,
            sc, sc * 1.5, sc,
            i === 0 ? PAL.e.hexCore : PAL.e.hexArrowRed,
            i === 0 ? 2.1 * fade : 1.55 * fade,
          );
        }
      }
    },
    onDispose(ctx) {
      if (ctx.data.tetherBeam) ctx.data.tetherBeam.mesh.rotation.order = 'XYZ';
    },
  });
}

function spawnEClickbaitCone(k, oxSim, oySim, ang, lenSim, coneAngRad, delaySec, sid) {
  const ox = oxSim * S;
  const oz = oySim * S;
  const lenW = Math.max(2.0, lenSim * S); // Authoritative 560px = 5.6u
  const coneAng = coneAngRad > 0.2 ? coneAngRad : 1.2217; // 70 deg
  const halfAng = coneAng * 0.5;
  const dirX = Math.cos(ang);
  const dirZ = Math.sin(ang);
  const sideX = -dirZ;
  const sideZ = dirX;
  const yaw = yawFromDir(dirX, dirZ);
  const widthScale = lenW * (coneAng / CONE_GEO_ANGLE);

  const holdEnd = Math.max(0.08, delaySec); // 200ms authoritative delay
  const holdStart = Math.max(0.02, holdEnd - 0.060); // Locked 60ms thumbnail flash-charge hold
  const sustainEnd = holdEnd + 0.45; // 0.20 -> 0.65s spotlight cone
  const dur = sustainEnd + 0.50; // 0.65 -> 1.15s shutter aftermath

  if (sid != null) {
    k.recoil(sid, 'e', 0.50);
    k.pulseRim(sid, PAL.e.hexMid, 1.30, 0.28);
  }

  k.spawnEffect({
    dur,
    buildupEnd: holdStart,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd: holdEnd + 0.09,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.ox = ox;
      d.oz = oz;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.sideX = sideX;
      d.sideZ = sideZ;
      d.ang = ang;
      d.yaw = yaw;
      d.lenW = lenW;
      d.halfAng = halfAng;
      d.widthScale = widthScale;
      d.holdStart = holdStart;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.climaxFired = false;

      // Beat 1: Holographic clickbait thumbnail shutter at weapon_tip
      d.shutterSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.8,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
      });

      // Beat 2: Flashing coral-pink thumbnail crop-corners framing the 70-deg cone (8 bars = 4 L-corners)
      d.cropCorners = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 8,
        life: holdEnd + 0.16,
        colorA: PAL.e.pink,
        colorB: PAL.e.core,
        hdr: 1.35,
      });

      // Beat 3 & 4: Layered 3D volumetric 70-deg angular spotlight wedge (dark #3B1A14 vignette / #FF9F67 coral / #FFE6F2 2.6x crest)
      d.coneShell = ctx.mesh('solid', 'coneWedge', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.1,
        contactWidth: 0.60,
        hdrBoost: PAL.e.hdr,
        additive: false,
      });

      // Glossy additive studio-flash wedge beam layered above coneShell
      d.coneGlow = ctx.mesh('ribbon', 'coneWedge', {
        outer: PAL.e.dark,
        mid: PAL.e.pink,
        hot: PAL.e.core,
        scrollSpeed: 4.2,
        hdrBoost: 2.35,
        additive: true,
      });

      // 3 staggered pulsing giant 3D red-arrow clickbait chevrons pulling inward (3 arrows x 3 struts = 9 instances)
      d.clickArrows = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 9,
        life: dur,
        colorA: PAL.e.arrowRed,
        colorB: PAL.e.core,
        hdr: 2.2,
      });

      // Beat 5: 14 seeded glittering hype motes drifting upward as spotlight shutters closed
      d.hypeMotes = ctx.burstInstanced('glint', {
        origin: { x: ox + dirX * lenW * 0.52, y: 0.35, z: oz + dirZ * lenW * 0.52 },
        spreadRadius: lenW * 0.38,
        count: k.lite ? 7 : 14,
        delay: sustainEnd - 0.05,
        life: 0.52,
        speedMin: 0.5,
        speedMax: 1.8,
        upMin: 1.0,
        upMax: 2.6,
        gravity: 0.25,
        drag: 2.2,
        scaleMin: 0.10,
        scaleMax: 0.22,
        colorA: PAL.e.core,
        colorB: PAL.e.pink,
        hdr: 2.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Resolve live weapon_tip during Beat 1/3 aperture shutter
      let tipX = d.ox + d.dirX * 0.35;
      let tipY = 0.92;
      let tipZ = d.oz + d.dirZ * 0.35;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'weapon_tip', _v0);
        tipX = _v0.x;
        tipY = _v0.y;
        tipZ = _v0.z;
      }

      // Beat 1 & 3a: Holographic thumbnail shutter contracts sharply during 60ms holdDip
      if (d.shutterSigil) {
        const sOp = t < d.holdEnd
          ? (0.55 + 0.45 * smoothstep(0, d.holdStart, t))
          : (1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.14, t));
        if (sOp > 0.01) {
          const aperture = t < d.holdStart
            ? lerp(0.35, 1.05, easeOutQuad(t / Math.max(0.01, d.holdStart)))
            : (t < d.holdEnd
              ? lerp(1.05, 0.42, easeInQuad((t - d.holdStart) / Math.max(0.01, d.holdEnd - d.holdStart)))
              : lerp(0.42, 1.85, easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.14))));
          d.shutterSigil
            .setVisible(true)
            .setPos(tipX, tipY, tipZ)
            .setRot(0, d.yaw, t * 3.5)
            .setScale(aperture, aperture, 1)
            .setOpacity(sOp * 0.95)
            .setTime(t * 4.0);
        } else {
          d.shutterSigil.setVisible(false);
        }
      }

      // Beat 2: Flashing coral-pink thumbnail crop-corners framing the 70-deg cone
      if (d.cropCorners) {
        const cOp = 1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.12, t);
        const blink = 0.65 + 0.35 * Math.sin(t * 32.0);
        const contract = t >= d.holdStart && t < d.holdEnd
          ? lerp(1.0, 0.90, (t - d.holdStart) / Math.max(0.01, d.holdEnd - d.holdStart))
          : 1.0;
        const rOuter = d.lenW * contract;
        const rInner = d.lenW * 0.28 * contract;

        for (let c = 0; c < 4; c += 1) {
          if (cOp <= 0.02) {
            d.cropCorners.setInstance(c * 2, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            d.cropCorners.setInstance(c * 2 + 1, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            continue;
          }
          const isOuter = c >= 2;
          const sgn = (c & 1) === 0 ? -1 : 1;
          const edgeAng = d.ang + sgn * d.halfAng;
          const r = isOuter ? rOuter : rInner;
          const cx = d.ox + Math.cos(edgeAng) * r;
          const cz = d.oz + Math.sin(edgeAng) * r;
          const armLen = (isOuter ? 0.58 : 0.36) * cOp;
          const eYaw = yawFromDir(Math.cos(edgeAng), Math.sin(edgeAng));
          const col = blink > 0.82 ? PAL.e.hexCore : PAL.e.hexPink;
          const hdr = (blink > 0.82 ? 1.55 : 0.95) * cOp;

          // Radial bracket arm
          d.cropCorners.setInstance(
            c * 2,
            cx, 0.07, cz,
            0, eYaw, 0,
            0.055, 0.05, armLen,
            col, hdr,
          );
          // Tangential bracket arm (90-deg thumbnail crop mark)
          d.cropCorners.setInstance(
            c * 2 + 1,
            cx, 0.07, cz,
            0, eYaw + HALF_PI, 0,
            0.055, 0.05, armLen * 0.85,
            col, hdr,
          );
        }
      }

      // One-shot Beat 3 climax at exact t = 200ms (holdEnd)
      if (!d.climaxFired && t >= d.holdEnd - 0.008) {
        d.climaxFired = true;
        const midX = d.ox + d.dirX * d.lenW * 0.5;
        const midZ = d.oz + d.dirZ * d.lenW * 0.5;
        _vPost.set(midX, 0.85, midZ);
        clearImpactOpts();
        _impOpts.dur = 0.26;
        _impOpts.washA = PAL.e.mid;
        _impOpts.washB = PAL.e.core;
        _impOpts.shockwave = 0.18;
        _impOpts.shockDur = 0.22;
        _impOpts.flash = 0.26;
        _impOpts.colorWash = 0.26;
        _impOpts.chroma = 0.14;
        k.impactPost(_impOpts);
        k.bloomPulse(0.48, 0.20);
        k.shake(0.08);
        k.lightWorld(midX, 1.15, midZ, PAL.e.hexMid, 11.0, 0.26);

        // Scan tracked Trending enemies inside the 70-deg cone for 900ms charm tethers
        if (d.sid != null && typeof k.ent === 'function') {
          const caster = k.ent(d.sid);
          const casterTeam = caster ? caster.team : null;
          for (const tid of activeTrending.keys()) {
            const te = k.ent(tid);
            if (!te || te.dead || (casterTeam != null && te.team === casterTeam)) continue;
            const ex = te.x * S - d.ox;
            const ez = te.y * S - d.oz;
            const dist = Math.hypot(ex, ez);
            if (dist > 0.1 && dist <= d.lenW + 0.45) {
              const dot = (ex * d.dirX + ez * d.dirZ) / dist;
              if (dot >= Math.cos(d.halfAng + 0.08)) {
                spawnECharmTether(k, d.sid, tid, 0.90);
              }
            }
          }
        }
      }

      const afterU = beats.aftermath;
      const inPayload = t >= d.holdEnd - 0.005 && afterU < 0.99;

      // Beat 3/4/5: Layered 3D Volumetric 70-deg Clickbait Spotlight Wedge
      if (d.coneShell) {
        if (inPayload) {
          const burstU = easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.085));
          // Shutters closed from outer arc inward during aftermath
          const shutterShrink = 1.0 - 0.55 * easeInQuad(afterU);
          const flash2f = 1.0 - smoothstep(d.holdEnd + 0.02, d.holdEnd + 0.09, t);
          d.coneShell
            .setVisible(true)
            .setPos(d.ox, 0.05, d.oz)
            .setRot(0, d.yaw, 0)
            .setScale(
              d.widthScale * burstU * (1.0 - 0.15 * afterU),
              (0.75 + 0.45 * flash2f) * (1.0 - 0.45 * afterU),
              d.lenW * burstU * shutterShrink,
            )
            .setOpacity((1.0 - afterU) * 0.88)
            .setDissolve(afterU)
            .setHdr(lerp(PAL.e.hdr, 0.72, afterU))
            .setTime(t * 3.4);
        } else {
          d.coneShell.setVisible(false);
        }
      }

      if (d.coneGlow) {
        if (inPayload) {
          const burstU = easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.075));
          const shutterShrink = 1.0 - 0.62 * easeInQuad(afterU);
          d.coneGlow
            .setVisible(true)
            .setPos(d.ox, 0.16, d.oz)
            .setRot(0, d.yaw, 0)
            .setScale(
              d.widthScale * 0.92 * burstU,
              1.05 * (1.0 - 0.5 * afterU),
              d.lenW * 0.96 * burstU * shutterShrink,
            )
            .setOpacity((1.0 - afterU) * (0.68 + 0.28 * beats.climax))
            .setDissolve(afterU)
            .setHdr(lerp(PAL.e.hdr, 0.75, afterU))
            .setTime(t * 4.8);
        } else {
          d.coneGlow.setVisible(false);
        }
      }

      // 3 Staggered Pulsing Giant 3D Red-Arrow Clickbait Chevrons pulling inward toward Viral
      if (d.clickArrows) {
        const showArr = inPayload && afterU < 0.82;
        const localPlay = Math.max(0, t - d.holdEnd);
        const fade = (1.0 - smoothstep(0.0, 0.82, afterU)) * easeOutExpo(remap(localPlay, 0, 0.07));

        for (let a = 0; a < 3; a += 1) {
          const baseI = a * 3;
          if (!showArr) {
            d.clickArrows.setInstance(baseI, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            d.clickArrows.setInstance(baseI + 1, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            d.clickArrows.setInstance(baseI + 2, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            continue;
          }
          // Arrows pull visually INWARD from outer arc (0.86) toward Viral (0.24)
          const cycle = (localPlay * 1.45 + a * 0.333) % 1.0;
          const depthFrac = lerp(0.86, 0.24, cycle);
          const lateralAng = d.ang + (a - 1) * (d.halfAng * 0.48);
          const aDirX = Math.cos(lateralAng);
          const aDirZ = Math.sin(lateralAng);
          // Point INWARD toward Viral (reverse of outward ray)
          const inwardYaw = yawFromDir(-aDirX, -aDirZ);
          const cx = d.ox + aDirX * (d.lenW * depthFrac);
          const cz = d.oz + aDirZ * (d.lenW * depthFrac);
          const cy = 0.58 + Math.sin(cycle * PI) * 0.26;
          const pulse = 0.88 + 0.24 * Math.sin(localPlay * 18.0 + a * 2.0);
          const env = Math.sin(cycle * PI) * fade;
          const scl = (0.78 + a * 0.08) * pulse * env;
          const colMain = beats.climax > 0.35 ? PAL.e.hexCore : PAL.e.hexArrowRed;
          const hdrA = beats.climax > 0.35 ? PAL.e.hdr : 1.75;

          // Arrow tip offset (pointing toward Viral along -aDir)
          const tipOff = 0.28 * scl;
          const headX = cx - aDirX * tipOff;
          const headZ = cz - aDirZ * tipOff;
          const barbSideX = -aDirZ;
          const barbSideZ = aDirX;

          // Part 0: Bold red arrow shaft
          d.clickArrows.setInstance(
            baseI,
            cx + aDirX * 0.14 * scl, cy, cz + aDirZ * 0.14 * scl,
            0, inwardYaw, 0,
            0.14 * scl, 0.12 * scl, 0.78 * scl,
            colMain, hdrA * fade,
          );
          // Part 1: Left angled arrowhead chevron wing
          d.clickArrows.setInstance(
            baseI + 1,
            headX + aDirX * 0.14 * scl - barbSideX * 0.16 * scl, cy, headZ + aDirZ * 0.14 * scl - barbSideZ * 0.16 * scl,
            0, inwardYaw - 0.68, 0,
            0.13 * scl, 0.14 * scl, 0.56 * scl,
            PAL.e.hexCore, 2.25 * fade,
          );
          // Part 2: Right angled arrowhead chevron wing
          d.clickArrows.setInstance(
            baseI + 2,
            headX + aDirX * 0.14 * scl + barbSideX * 0.16 * scl, cy, headZ + aDirZ * 0.14 * scl + barbSideZ * 0.16 * scl,
            0, inwardYaw + 0.68, 0,
            0.13 * scl, 0.14 * scl, 0.56 * scl,
            PAL.e.hexCore, 2.25 * fade,
          );
        }
      }
    },
  });
}

const e = {
  upgraded: true,
  topology: 'Angular Cone',

  cast(k, m) {
    if (!m) return false;

    // Charm tether on hit or cc event passthrough (links charmed head -> Viral chest for 900ms)
    if ((m.k === 'hit' || (m.k === 'cc' && m.type === 'charm')) && m.sid != null && m.id != null) {
      spawnECharmTether(k, m.sid, m.id, (fin(m.ms) ? m.ms : 900) * 0.001);
      return m.k === 'hit';
    }

    const me = k.me(m);
    const oxSim = fin(m.x) ? m.x : me.x;
    const oySim = fin(m.y) ? m.y : me.y;
    const ang = k.ang(m);
    const lenSim = fin(m.len) ? m.len : 560;
    const coneAng = fin(m.ang) ? m.ang : 1.2217;
    const delaySec = Math.max(0.15, (fin(m.delay) ? m.delay : 200) * 0.001);

    if (m.sid != null) {
      recentECasts.set(m.sid, { at: nowMs(), delayMs: delaySec * 1000 });
    }

    spawnEClickbaitCone(k, oxSim, oySim, ang, lenSim, coneAng, delaySec, m.sid);
    // Return false so router.js preserves authoritative telegraph.js 70-deg cone + land()
    return false;
  },

  land(k, m, x, y) {
    // Deduplicate when e.cast already launched the unified 5-beat effect for this area cast
    if (m && m.sid != null && recentECasts.has(m.sid)) {
      const rec = recentECasts.get(m.sid);
      if (nowMs() - rec.at < rec.delayMs + 350) {
        recentECasts.delete(m.sid);
        return;
      }
      recentECasts.delete(m.sid);
    }

    if (!fin(x, y)) return;
    const ang = k.ang(m || {});
    const lenSim = (m && fin(m.len)) ? m.len : 560;
    const coneAng = (m && fin(m.ang)) ? m.ang : 1.2217;
    const oxSim = x - Math.cos(ang) * lenSim * 0.5;
    const oySim = y - Math.sin(ang) * lenSim * 0.5;
    spawnEClickbaitCone(k, oxSim, oySim, ang, lenSim, coneAng, 0.20, m && m.sid);
  },
};

// ---------------------------------------------------------------------------
// 5. R — Going Viral (`Flocking Swarm`, 5-Hop Untargetable Ricochet)
// ---------------------------------------------------------------------------
function triggerRHopImpact(k, hx, hz, hopIndex, targetId) {
  const idx = Math.max(0, Math.min(4, hopIndex));
  const ramp = 1.0 + 0.12 * idx; // +12% ramp per hop

  _vPost.set(hx, 0.90, hz);
  clearImpactOpts();
  _impOpts.dur = 0.22;
  _impOpts.washA = PAL.r.mid;
  _impOpts.washB = PAL.r.core;
  _impOpts.shockwave = lerp(0.25, 0.48, idx / 4);
  _impOpts.shockDur = 0.20;
  _impOpts.chroma = lerp(0.14, 0.34, idx / 4);
  _impOpts.flash = lerp(0.18, 0.32, idx / 4);
  _impOpts.impactFrame = idx >= 3 ? 0.35 : 0.0;
  _impOpts.impactDur = 0.045;
  k.impactPost(_impOpts);
  k.bloomPulse(lerp(0.45, 0.55, idx / 4), 0.16);
  k.lightWorld(hx, 1.05, hz, PAL.r.hexMid, lerp(10.0, 16.0, idx / 4), 0.20);
  k.shake(0.05 + idx * 0.014);

  if (targetId != null) {
    k.pulseRim(targetId, PAL.r.hexMid, 1.25 * ramp, 0.20);
  }

  // Detonate Trending `#` mark (+20% bonus) if present on struck champion
  consumeTrendingMark(k, targetId, hx, 0.95, hz);

  // Escalating chromatic hop impact flash & ring
  const dur = 0.36;
  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.09,
    sustainEnd: 0.18,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hz = hz;
      d.ramp = ramp;

      d.hopFlash = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.0,
        contactWidth: 0.55,
        hdrBoost: Math.min(PAL.r.hdr, 2.35 * ramp),
        additive: true,
      });

      d.hopRing = ctx.mesh('sigil', 'plane', {
        style: 2,
        spinDir: (idx & 1) === 0 ? 2.4 : -2.4,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });

      d.hopSparks = ctx.burstInstanced('glint', {
        origin: { x: hx, y: 0.85, z: hz },
        count: k.lite ? 4 : 8,
        delay: 0.0,
        life: 0.32,
        speedMin: 2.2,
        speedMax: 5.5 * ramp,
        upMin: 0.8,
        upMax: 2.6,
        gravity: 4.5,
        scaleMin: 0.10,
        scaleMax: 0.22 * ramp,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: Math.min(PAL.r.hdr, 2.4 * ramp),
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      const pop = easeOutExpo(remap(t, 0, 0.14));
      if (d.hopFlash) {
        const op = (1.0 - smoothstep(0.05, 0.28, t)) * 0.90;
        d.hopFlash
          .setVisible(op > 0.01)
          .setPos(d.hx, 0.04, d.hz)
          .setScale((0.4 + pop * 0.95) * d.ramp, (0.35 + pop * 0.85) * d.ramp, (0.4 + pop * 0.95) * d.ramp)
          .setOpacity(op)
          .setDissolve(u)
          .setHdr(lerp(PAL.r.hdr, 0.8, u))
          .setTime(t * 4.5);
      }
      if (d.hopRing) {
        const op = (1.0 - smoothstep(0.08, dur, t)) * 0.88;
        const r = (0.55 + pop * 1.35) * d.ramp;
        d.hopRing
          .setVisible(op > 0.01)
          .setPos(d.hx, 0.06, d.hz)
          .setRot(-HALF_PI, 0, t * 4.0)
          .setScale(r, r, 1)
          .setOpacity(op)
          .setTime(t * 3.5);
      }
    },
  });
}

function spawnRGlitchRainExit(k, ex, ez) {
  k.lightWorld(ex, 1.1, ez, PAL.r.hexMid, 12.0, 0.30);
  k.bloomPulse(0.46, 0.18);

  const dur = 0.70; // Locked +700ms cooling aftermath
  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.16,
    sustainEnd: 0.34,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.ex = ex;
      d.ez = ez;

      // Vertical neon-pink glitch-rain re-materialization veil (DEPTH_FADE_GLSL floor seam)
      d.glitchVeil = ctx.mesh('dome', 'energyDome', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.2,
        contactWidth: 0.70,
        hdrBoost: 2.35,
        additive: true,
      });

      // Vertical scanline core pillar
      d.scanColumn = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 6.2,
        contactWidth: 0.55,
        hdrBoost: 2.4,
        additive: true,
      });

      // Floor landing pad sigil at feet
      d.landPad = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -1.4,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });

      // 20 seeded magenta-white pixel shards shedding vertically in pink glitch rain
      d.glitchShards = ctx.burstInstanced('box', {
        origin: { x: ex, y: 1.55, z: ez },
        spreadRadius: 0.75,
        count: k.lite ? 10 : 20,
        delay: 0.02,
        life: 0.66,
        speedMin: 0.4,
        speedMax: 1.8,
        upMin: -1.2,
        upMax: 1.4,
        gravity: 4.8,
        drag: 1.6,
        scaleMin: 0.06,
        scaleMax: 0.15,
        aspectX: 0.55,
        aspectY: 2.1,
        aspectZ: 0.55,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      const rise = easeOutExpo(remap(t, 0, 0.14));
      const fade = 1.0 - smoothstep(0.24, 1.0, u);

      if (d.glitchVeil) {
        d.glitchVeil
          .setVisible(fade > 0.01)
          .setPos(d.ex, 0.04, d.ez)
          .setRot(0, t * 2.4, 0)
          .setScale(0.88 * rise * (1.0 + 0.18 * u), 1.95 * rise * (1.0 - 0.35 * u), 0.88 * rise * (1.0 + 0.18 * u))
          .setOpacity(fade * 0.88)
          .setDissolve(smoothstep(0.20, 1.0, u))
          .setHdr(lerp(2.45, 0.65, u))
          .setTime(t * 5.0);
      }

      if (d.scanColumn) {
        const cOp = (1.0 - smoothstep(0.12, 0.52, t)) * 0.90;
        if (cOp > 0.01) {
          d.scanColumn
            .setVisible(true)
            .setPos(d.ex, 0.05, d.ez)
            .setRot(-HALF_PI, 0, 0)
            .setScale(1.8 * (1.0 - 0.5 * u), 1.8 * (1.0 - 0.5 * u), 2.35 * rise)
            .setOpacity(cOp)
            .setDissolve(remap(t, 0.16, 0.52))
            .setHdr(lerp(2.6, 0.7, u))
            .setTime(t * 7.0);
        } else {
          d.scanColumn.setVisible(false);
        }
      }

      if (d.landPad) {
        const pOp = fade * 0.86;
        d.landPad
          .setVisible(pOp > 0.01)
          .setPos(d.ex, 0.055, d.ez)
          .setRot(-HALF_PI, 0, -t * 1.6)
          .setScale(1.65 * rise, 1.65 * rise, 1)
          .setOpacity(pOp)
          .setTime(t * 2.8);
      }
    },
  });
}

function spawnRGoingViral(k, m) {
  const sid = m && m.sid != null ? m.sid : null;
  if (sid != null) {
    const prev = activeRSwarms.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeRSwarms.delete(sid);
  }

  const me = k.me(m || {});
  const tgt = k.at(m || {});
  let sx = me.x * S;
  let sz = me.y * S;
  let tipY = 1.05;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'chest', _v0);
    sx = _v0.x;
    sz = _v0.z;
    k.socketPos(sid, 'weapon_tip', _v1);
    tipY = _v1.y + 0.35;
  }

  // First hop target coordinates (fall back cleanly to forward target if m had only caster)
  let t1x = tgt.x * S;
  let t1z = tgt.y * S;
  if (Math.hypot(t1x - sx, t1z - sz) < 0.25) {
    const a = k.ang(m || {});
    t1x = sx + Math.cos(a) * 3.8;
    t1z = sz + Math.sin(a) * 3.8;
  }

  // Build deterministic 5-hop default waypoint array (dynamically overridable by live ricochetHop events)
  const firstDelay = 0.150; // Locked 150ms firstDelayMs (0..60ms POST tap + 60..150ms 90ms silence)
  const hopSec = 0.260; // Locked 260ms per hop
  const hopCount = 5;
  const maxSwarmDur = firstDelay + hopCount * hopSec; // 1.45s
  const afterDur = 0.70; // +700ms glitch-rain re-materialization
  const totalDur = maxSwarmDur + afterDur;

  // Check if a Trending-marked enemy exists within 520px of target #1 for hop #2 priority
  const trendEnt = findNearestEnemy(k, sid, t1x / S, t1z / S, 520, m && m.tid, true);
  const hopPtsX = new Float32Array(hopCount + 1);
  const hopPtsZ = new Float32Array(hopCount + 1);
  hopPtsX[0] = sx;
  hopPtsZ[0] = sz;
  hopPtsX[1] = t1x;
  hopPtsZ[1] = t1z;

  const baseAng = Math.atan2(t1z - sz, t1x - sx);
  for (let h = 2; h <= hopCount; h += 1) {
    if (h === 2 && trendEnt && fin(trendEnt.x, trendEnt.y)) {
      hopPtsX[h] = trendEnt.x * S;
      hopPtsZ[h] = trendEnt.y * S;
    } else {
      // Deterministic pentagram ricochet spread within 3.2u..4.4u around target cluster
      const starAng = baseAng + (h - 1) * 2.15;
      const rad = 2.4 + ((h % 2) * 0.9);
      hopPtsX[h] = t1x + Math.cos(starAng) * rad;
      hopPtsZ[h] = t1z + Math.sin(starAng) * rad;
    }
  }

  if (sid != null) {
    k.recoil(sid, 'r', 0.60);
    k.pulseRim(sid, PAL.r.hexMid, 1.60, 0.25);
  }

  // Per-arrow deterministic parameters (120 desktop / 36 low-end, 1 draw call on shared 'shard' bank!)
  const groupCounts = k.lite ? [18, 18] : [40, 40, 40];
  const totalArrows = k.lite ? 36 : 120;
  const arrowPhase = new Float32Array(totalArrows);
  const arrowLane = new Float32Array(totalArrows);
  const arrowHeight = new Float32Array(totalArrows);
  const arrowScale = new Float32Array(totalArrows);
  const arrowRole = new Uint8Array(totalArrows); // 0=dark backing, 1=mid pink, 2=hot white tip

  const swarmRec = {
    handle: null,
    sid,
    hopPtsX,
    hopPtsZ,
    hopFired: new Uint8Array(hopCount),
    liveHopCount: 0,
    endedAt: -1,
    exitX: hopPtsX[hopCount],
    exitZ: hopPtsZ[hopCount],
    exitFired: false,
    firstTid: m && (m.tid != null ? m.tid : null),
    trendTid: trendEnt ? trendEnt.id : null,
  };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.060, // 0..60ms POST button tap + suction
    telegraphEnd: 0.060,
    holdStart: 0.060,
    holdEnd: firstDelay, // 60..150ms = 90ms "POST" click silence
    climaxEnd: firstDelay + 0.08,
    sustainEnd: maxSwarmDur,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.rec = swarmRec;
      d.sx = sx;
      d.sz = sz;
      d.tipY = tipY;
      d.dissolveFired = false;

      // Seed deterministic arrow flock orbits via ctx.rng()
      for (let i = 0; i < totalArrows; i += 1) {
        arrowPhase[i] = ctx.rng();
        arrowLane[i] = ctx.rng() * 2.0 - 1.0;
        arrowHeight[i] = ctx.rng() * 2.0 - 1.0;
        arrowScale[i] = lerp(0.14, 0.28, ctx.rng());
        const rRoll = ctx.rng();
        arrowRole[i] = rRoll < 0.25 ? 0 : (rRoll < 0.80 ? 1 : 2);
      }

      // Beat 1: Holographic "POST" pill button above weapon_tip + tap flash ring
      d.postBtn = ctx.mesh('solid', 'box', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.8,
        hdrBoost: 2.3,
        additive: false,
      });

      // Beat 1: 32 pink share-shards pulled tightly into chest (suction)
      d.suctionShards = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: sx, y: 0.95, z: sz },
        count: k.lite ? 16 : 32,
        delay: 0.0,
        life: firstDelay,
        radius: 1.65,
        height: 0.95,
        speed: 4.5,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.1,
      });

      // Beat 2: Dotted magenta engagement-graph vector Viral -> Target #1 (10 dots)
      d.graphDots = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 10,
        life: firstDelay + 0.08,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 1.6,
      });

      // Beat 2: Lock reticle wrapping Target #1
      d.lockReticle = ctx.mesh('sigil', 'plane', {
        style: 2,
        spinDir: 2.0,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });

      // Beat 3: Viral chest dissolve flash dome at t = 150ms
      d.dissolveFlash = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 1.7,
        contactWidth: 0.65,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Beat 4: 120 instanced 3D curved repost-arrows (3 groups x 40 on desktop / 2 x 18 on low, 1 draw call!)
      d.swarmGroups = [];
      for (let g = 0; g < groupCounts.length; g += 1) {
        const grp = ctx.swarmInstanced('shard', {
          mode: 'custom',
          manual: true,
          count: groupCounts[g],
          life: totalDur,
          colorA: PAL.r.mid,
          colorB: PAL.r.core,
          hdr: PAL.r.hdr,
        });
        if (grp) d.swarmGroups.push(grp);
      }

      // Beat 4: 3 pooled share-ribbon streamers weaving along the hop arcs
      const trailCnt = k.lite ? 2 : 3;
      d.streamers = [];
      for (let s = 0; s < trailCnt; s += 1) {
        const tr = ctx.trail({
          outer: PAL.r.dark,
          mid: PAL.r.mid,
          hot: PAL.r.core,
          scrollSpeed: 6.2,
          hdrBoost: 2.25,
          additive: true,
        });
        if (tr) d.streamers.push(tr);
      }

      // Beat 5 (embedded for deterministic scrub): vertical neon-pink glitch-rain veil + 20 pixel shards
      d.glitchVeil = ctx.mesh('dome', 'energyDome', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.2,
        contactWidth: 0.70,
        hdrBoost: 2.4,
        additive: true,
      });

      d.landPad = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -1.4,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
      });

      d.glitchShards = ctx.burstInstanced('box', {
        origin: { x: swarmRec.exitX, y: 1.55, z: swarmRec.exitZ },
        spreadRadius: 0.75,
        count: k.lite ? 10 : 20,
        delay: maxSwarmDur,
        life: afterDur * 0.95,
        speedMin: 0.4,
        speedMax: 1.8,
        upMin: -1.2,
        upMax: 1.4,
        gravity: 4.8,
        drag: 1.6,
        scaleMin: 0.06,
        scaleMax: 0.15,
        aspectX: 0.55,
        aspectY: 2.1,
        aspectZ: 0.55,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const rec = d.rec;

      // Beat 1: Holographic "POST" button tap above weapon_tip (0 -> 150ms)
      if (d.postBtn) {
        if (t < firstDelay) {
          const tapPress = t < 0.060
            ? easeOutBack(t / 0.060)
            : lerp(1.0, 0.25, easeInQuad((t - 0.060) / 0.090)); // 90ms POST click compression silence
          const yaw0 = yawFromDir(rec.hopPtsX[1] - d.sx, rec.hopPtsZ[1] - d.sz);
          d.postBtn
            .setVisible(true)
            .setPos(d.sx, d.tipY + (t < 0.060 ? 0.15 : 0.02), d.sz)
            .setRot(0, yaw0, 0)
            .setScale(0.56 * tapPress, 0.24 * tapPress, 0.12 * tapPress)
            .setOpacity(0.95)
            .setHdr(t >= 0.060 ? PAL.r.hdr : 1.95)
            .setTime(t * 5.0);
        } else {
          d.postBtn.setVisible(false);
        }
      }

      // Beat 2: Dotted engagement-graph vector Viral -> Target #1 + lock reticle
      if (d.graphDots) {
        const showG = t < firstDelay + 0.04;
        for (let i = 0; i < 10; i += 1) {
          if (!showG) {
            d.graphDots.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
            continue;
          }
          const frac = (i + 0.5) / 10;
          const gx = lerp(d.sx, rec.hopPtsX[1], frac);
          const gz = lerp(d.sz, rec.hopPtsZ[1], frac);
          const gy = 0.22 + Math.sin(frac * PI) * 0.35;
          const pulse = 0.75 + 0.35 * Math.sin(t * 28.0 - i * 0.9);
          const fade = 1.0 - smoothstep(firstDelay - 0.02, firstDelay + 0.04, t);
          d.graphDots.setInstance(
            i,
            gx, gy, gz,
            0, yawFromDir(rec.hopPtsX[1] - d.sx, rec.hopPtsZ[1] - d.sz), 0,
            0.09 * pulse * fade, 0.09 * pulse * fade, 0.20 * fade,
            (i & 1) === 0 ? PAL.r.hexCore : PAL.r.hexMid,
            (i & 1) === 0 ? 1.85 * fade : 1.15 * fade,
          );
        }
      }

      if (d.lockReticle) {
        const lOp = 1.0 - smoothstep(firstDelay, firstDelay + 0.08, t);
        if (lOp > 0.01) {
          const tighten = lerp(2.15, 1.35, easeOutCubic(clamp01(t / firstDelay)));
          d.lockReticle
            .setVisible(true)
            .setPos(rec.hopPtsX[1], 0.06, rec.hopPtsZ[1])
            .setRot(-HALF_PI, 0, t * 4.2)
            .setScale(tighten, tighten, 1)
            .setOpacity(lOp * 0.92)
            .setTime(t * 3.5);
        } else {
          d.lockReticle.setVisible(false);
        }
      }

      // Beat 3: Instantaneous Viral dissolve flash into 120-arrow swarm at t = 150ms
      if (!d.dissolveFired && t >= firstDelay - 0.008) {
        d.dissolveFired = true;
        k.lightWorld(d.sx, 1.05, d.sz, PAL.r.hexMid, 12.0, 0.20);
        k.bloomPulse(0.46, 0.14);
      }
      if (d.dissolveFlash) {
        const dfU = remap(t, firstDelay, firstDelay + 0.22);
        if (t >= firstDelay && dfU < 0.99) {
          const pop = easeOutExpo(dfU);
          d.dissolveFlash
            .setVisible(true)
            .setPos(d.sx, 0.05, d.sz)
            .setScale(0.4 + pop * 1.45, 0.6 + pop * 1.35, 0.4 + pop * 1.45)
            .setOpacity((1.0 - dfU) * 0.95)
            .setDissolve(dfU)
            .setHdr(lerp(PAL.r.hdr, 0.8, dfU))
            .setTime(t * 5.0);
        } else {
          d.dissolveFlash.setVisible(false);
        }
      }

      // Determine active hop index and convergence state
      const swarmEnd = rec.endedAt > 0 ? rec.endedAt : maxSwarmDur;
      const inSwarm = t >= firstDelay && t < swarmEnd;
      const inConverge = t >= swarmEnd && t < swarmEnd + 0.24;

      let activeHop = 0;
      let hopU = 0;
      if (inSwarm) {
        const elapsed = t - firstDelay;
        activeHop = Math.min(hopCount - 1, Math.floor(elapsed / hopSec));
        hopU = clamp01((elapsed - activeHop * hopSec) / hopSec);

        // Fire one-shot hop impact climax upon arriving at each hop target
        if (hopU >= 0.78 && !rec.hopFired[activeHop]) {
          rec.hopFired[activeHop] = 1;
          const strikeTid = activeHop === 0 ? rec.firstTid : (activeHop === 1 ? rec.trendTid : null);
          triggerRHopImpact(k, rec.hopPtsX[activeHop + 1], rec.hopPtsZ[activeHop + 1], activeHop, strikeTid);
        }
      }

      // Trigger Beat 5 re-materialization light/bloom cue once at swarmEnd
      if (!rec.exitFired && t >= swarmEnd - 0.01) {
        rec.exitFired = true;
        k.lightWorld(rec.exitX, 1.1, rec.exitZ, PAL.r.hexMid, 12.0, 0.30);
        k.bloomPulse(0.46, 0.18);
      }

      // Beat 5: Scrub-accurate vertical neon-pink glitch-rain veil + landing pad
      const afterU = remap(t, swarmEnd, swarmEnd + afterDur);
      const showExit = t >= swarmEnd - 0.005 && afterU < 0.99;
      const exitRise = easeOutExpo(remap(t, swarmEnd, swarmEnd + 0.14));
      const exitFade = 1.0 - smoothstep(0.24, 1.0, afterU);

      if (d.glitchVeil) {
        if (showExit && exitFade > 0.01) {
          d.glitchVeil
            .setVisible(true)
            .setPos(rec.exitX, 0.04, rec.exitZ)
            .setRot(0, t * 2.4, 0)
            .setScale(
              0.88 * exitRise * (1.0 + 0.18 * afterU),
              1.95 * exitRise * (1.0 - 0.35 * afterU),
              0.88 * exitRise * (1.0 + 0.18 * afterU),
            )
            .setOpacity(exitFade * 0.88)
            .setDissolve(smoothstep(0.20, 1.0, afterU))
            .setHdr(lerp(2.45, 0.65, afterU))
            .setTime(t * 5.0);
        } else {
          d.glitchVeil.setVisible(false);
        }
      }

      if (d.landPad) {
        if (showExit && exitFade > 0.01) {
          d.landPad
            .setVisible(true)
            .setPos(rec.exitX, 0.055, rec.exitZ)
            .setRot(-HALF_PI, 0, -t * 1.6)
            .setScale(1.65 * exitRise, 1.65 * exitRise, 1)
            .setOpacity(exitFade * 0.86)
            .setTime(t * 2.8);
        } else {
          d.landPad.setVisible(false);
        }
      }

      // Beat 4: Update 120-arrow (36 low) curved repost-arrow murmuration (zero alloc!)
      const p0x = rec.hopPtsX[activeHop];
      const p0z = rec.hopPtsZ[activeHop];
      const p1x = rec.hopPtsX[activeHop + 1];
      const p1z = rec.hopPtsZ[activeHop + 1];
      const segDx = p1x - p0x;
      const segDz = p1z - p0z;
      const segLen = Math.hypot(segDx, segDz) || 1;
      const dirX = segDx / segLen;
      const dirZ = segDz / segLen;
      const sideX = -dirZ;
      const sideZ = dirX;
      const segYaw = yawFromDir(dirX, dirZ);
      const rampHdr = lerp(2.15, PAL.r.hdr, activeHop / 4);
      const rampScale = 1.0 + activeHop * 0.07;

      let globalIdx = 0;
      for (let g = 0; g < d.swarmGroups.length; g += 1) {
        const grp = d.swarmGroups[g];
        const cnt = grp.count;
        for (let i = 0; i < cnt; i += 1) {
          const ai = globalIdx++;
          if (!inSwarm && !inConverge) {
            grp.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
            continue;
          }

          const ph = arrowPhase[ai];
          const ln = arrowLane[ai];
          const ht = arrowHeight[ai];
          const bScl = arrowScale[ai] * rampScale;
          const role = arrowRole[ai];
          const col = role === 0 ? PAL.r.hexDark : (role === 1 ? PAL.r.hexMid : PAL.r.hexCore);
          const hdr = role === 0 ? 0.82 : (role === 1 ? 0.98 : rampHdr);

          if (inConverge) {
            // Converge tightly onto Viral's exit pad before glitch-rain re-materialization
            const convU = clamp01((t - swarmEnd) / 0.24);
            const r = lerp(1.45, 0.08, easeInQuad(convU)) * (0.5 + 0.5 * ph);
            const ang = ph * TAU + t * 9.5;
            const px = rec.exitX + Math.cos(ang) * r;
            const py = lerp(0.95 + ht * 0.55, 1.05, convU);
            const pz = rec.exitZ + Math.sin(ang) * r;
            const sc = bScl * (1.0 - convU);
            grp.setInstance(i, px, py, pz, 0.3, -ang, 0.6, sc, sc * 1.8, sc, col, hdr * (1.0 - convU));
            continue;
          }

          // Split flock behavior: 75% darting along curled hop stream, 25% swirling tight around struck target
          const staggeredU = clamp01(hopU * 1.28 - ph * 0.28);
          const env = Math.sin(staggeredU * PI);
          let px;
          let py;
          let pz;
          let yawA;
          let pitchA;

          if ((ai & 3) === 0 && hopU > 0.45) {
            // Swirling halo around target champion on strike
            const swirlA = ph * TAU + t * 11.0;
            const swirlR = 0.52 + 0.38 * Math.abs(ln);
            px = p1x + Math.cos(swirlA) * swirlR;
            py = 0.85 + ht * 0.55 + Math.sin(swirlA * 2.0) * 0.16;
            pz = p1z + Math.sin(swirlA) * swirlR;
            yawA = -swirlA;
            pitchA = 0.35;
          } else {
            // Roaring curled spline murmuration darting from (p0) -> (p1)
            const weave = Math.sin(staggeredU * 7.5 + ph * TAU + t * 4.0) * 0.68 * env + ln * 0.42 * env;
            const lift = Math.cos(staggeredU * 5.0 + ph * 4.0) * 0.32 * env + 0.65 * env + ht * 0.28;
            px = lerp(p0x, p1x, staggeredU) + sideX * weave;
            py = Math.max(0.18, 0.78 + lift);
            pz = lerp(p0z, p1z, staggeredU) + sideZ * weave;
            yawA = segYaw + ln * 0.32 * env;
            pitchA = HALF_PI - Math.cos(staggeredU * PI) * 0.48;
          }

          const envScl = bScl * (0.45 + 0.55 * Math.sin(clamp01(staggeredU) * PI));
          grp.setInstance(
            i,
            px, py, pz,
            pitchA, yawA, ln * 0.65,
            envScl * 0.85, envScl * 2.1, envScl * 0.65,
            col,
            hdr,
          );
        }
      }

      // Beat 4: 3 dynamic share-ribbon streamers weaving along the active hop
      for (let s = 0; s < d.streamers.length; s += 1) {
        const tr = d.streamers[s];
        if (!inSwarm) {
          tr.setVisible(false);
          continue;
        }
        const arch = 0.65 + s * 0.26;
        const sway = (s === 0 ? 0.32 : (s === 1 ? -0.42 : 0.50));
        populateArcTrail(
          tr,
          p0x, 0.78 + s * 0.14, p0z,
          p1x, 0.82 + s * 0.14, p1z,
          clamp01(hopU * 1.15),
          0.78,
          arch,
          sway,
          8.5,
          s * 2.1 + activeHop * 1.3,
          10,
          0.22 + activeHop * 0.03,
          ctx.cameraPos,
        );
        tr.setOpacity(0.86);
        tr.setDissolve(0.0);
        tr.setHdr(lerp(1.85, PAL.r.hdr, activeHop / 4));
        tr.setTime(t * 6.0);
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeRSwarms.get(sid);
        if (cur && cur.handle === handle) activeRSwarms.delete(sid);
      }
    },
  });

  swarmRec.handle = handle;
  if (sid != null && handle) {
    activeRSwarms.set(sid, swarmRec);
  }
  return handle;
}

const r = {
  upgraded: true,
  topology: 'Flocking Swarm',

  cast(k, m) {
    if (!m) return false;

    // Live authoritative hop update: steer active swarm & trigger escalating hop climax
    if (m.k === 'ricochetHop') {
      const x1 = fin(m.x1) ? m.x1 * S : null;
      const z1 = fin(m.y1) ? m.y1 * S : null;
      const rec = m.sid != null ? activeRSwarms.get(m.sid) : null;
      if (rec && rec.handle && rec.handle.isAlive() && x1 !== null && z1 !== null) {
        const idx = Math.min(4, rec.liveHopCount);
        rec.liveHopCount += 1;
        if (fin(m.x0, m.y0)) {
          rec.hopPtsX[idx] = m.x0 * S;
          rec.hopPtsZ[idx] = m.y0 * S;
        }
        rec.hopPtsX[idx + 1] = x1;
        rec.hopPtsZ[idx + 1] = z1;
        rec.exitX = x1;
        rec.exitZ = z1;
        rec.hopFired[idx] = 1;
        triggerRHopImpact(k, x1, z1, idx, m.tid != null ? m.tid : m.id);
        return true;
      }
      if (x1 !== null && z1 !== null) {
        triggerRHopImpact(k, x1, z1, 0, m.tid != null ? m.tid : m.id);
        return true;
      }
      return false;
    }

    // Live authoritative end / early-abort (e.g. 1-target early end or why: 'blocked')
    if (m.k === 'ricochetEnd') {
      const me = k.me(m);
      const ex = (fin(m.x) ? m.x : me.x) * S;
      const ez = (fin(m.y) ? m.y : me.y) * S;
      const rec = m.sid != null ? activeRSwarms.get(m.sid) : null;
      if (rec && rec.handle && rec.handle.isAlive()) {
        rec.exitX = ex;
        rec.exitZ = ez;
        rec.exitFired = true;
        rec.handle.stop();
      }
      spawnRGlitchRainExit(k, ex, ez);
      return true;
    }

    // Primary Going Viral cast (ricochet / tgt / lab trigger)
    spawnRGoingViral(k, m);
    return true;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const wx = x * S;
    const wz = y * S;
    triggerRHopImpact(k, wx, wz, 4, m && (m.tid != null ? m.tid : m.id));
    spawnRGlitchRainExit(k, wx, wz);
  },
};

export default { atk, q, w, e, r };

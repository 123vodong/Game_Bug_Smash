/**
 * Three.js AAA 3D VFX Module — Patch (`dev`, "the Software Engineer").
 * Covers all 11 locked entries: AA, W (`git checkout`), and all 3 Git branch stances
 * (`main`, `hotfix`, `feature`) across Q, E, and R with 5-beat choreography,
 * 3-value HDR palettes (selective bloom > 1.05), depth-softened shaders, and socket anchors.
 *
 * Zero per-frame heap allocations, deterministic seeded RNG only (zero Math.random()),
 * and scrubbable analytical evaluation compatible with evaluateAt(t) and reducedMotion.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  lerp,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const ARC_WIDE_SPAN = Math.PI * 1.75; // Matches geoLib.arcRibbonWide
const ARC_STD_SPAN = Math.PI * 1.35;  // Matches geoLib.arcRibbon
const fin = Number.isFinite;
const T_KEYS = ['t0', 't1', 't2', 't3', 't4', 't5'];
const A_KEYS = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5'];
const W_KEYS = ['w0', 'w1', 'w2', 'w3'];

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes & Stance Metadata
// ---------------------------------------------------------------------------
const STANCE_META = {
  main: {
    hex: 0x5c7cfa,
    dark: '#14263B',
    mid: '#39C2FF',
    core: '#FFFFFF',
    accent: '#B8F2FF',
    nodeIdx: 0,
  },
  hotfix: {
    hex: 0xff4f8b,
    dark: '#3B0B1A',
    mid: '#FF3E5A',
    core: '#FFFFFF',
    accent: '#FFE0EC',
    nodeIdx: 1,
  },
  feature: {
    hex: 0x39ff9a,
    dark: '#0F2E18',
    mid: '#7ED957',
    core: '#FFFFFF',
    accent: '#E0FFCC',
    nodeIdx: 2,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Objects (NEVER allocate inside onUpdate)
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _impWorld = new THREE.Vector3();

const _lightOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.3,
  widthStart: 0.14,
  widthEnd: 0.05,
  archY: 0,
};

const _impOpts = {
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
  impactDur: 0.075,
  impactMode: 0,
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
  _impOpts.dur = 0.35;
  _impOpts.washA = null;
  _impOpts.washB = null;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.3;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.075;
  _impOpts.impactMode = 0;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

// Per-caster lightweight tracking maps (bounded cleanup on cast/dispose)
const activeFeatureZones = new Map(); // tid -> effectHandle
const activeWGlints = new Map();      // sid -> effectHandle
const activeEForks = new Map();       // sid -> { x, y, expiresAt, pipHandle }
const activeAllyShields = new Map();  // id  -> effectHandle
const lastWPrismMs = new Map();       // sid -> ms
const lastReleaseMs = new Map();      // sid -> ms

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function capMap(map, limit = 16) {
  if (map.size > limit) map.clear();
}

// ---------------------------------------------------------------------------
// Stance & Coordinate Resolution Helpers
// ---------------------------------------------------------------------------
function readTagStance(k, sid) {
  if (!sid || typeof k.kitTags !== 'function') return '';
  const st = k.kitTags(sid).stance;
  return st === 'main' || st === 'hotfix' || st === 'feature' ? st : '';
}

function resolveQStance(k, m) {
  if (m.k === 'dash' || m.fx === 'hotfixSlash' || m.style === 'hotfix' || m.stance === 'hotfix') return 'hotfix';
  if (m.k === 'zone' || m.k === 'trapEnd' || m.fx === 'featureAura' || m.style === 'feature' || m.stance === 'feature') return 'feature';
  if (m.k === 'area' || m.shape === 'arc' || m.style === 'main' || m.stance === 'main') return 'main';
  return readTagStance(k, m.sid) || 'main';
}

function resolveWStance(k, m) {
  if (m.stance === 'main' || m.stance === 'hotfix' || m.stance === 'feature') return m.stance;
  if (m.style === 'main' || m.style === 'hotfix' || m.style === 'feature') return m.style;
  const tag = readTagStance(k, m.sid);
  if (tag) return tag;
  if (m.color === 0xff4f8b || m.color === 0xff3e5a || m.color === 0xff3b8a) return 'hotfix';
  if (m.color === 0x39ff9a || m.color === 0x7ed957) return 'feature';
  return 'main';
}

function resolveEStance(k, m) {
  if (m.k === 'blink' || m.k === 'tp' || m.fx === 'cherryPick' || m.style === 'hotfix' || m.stance === 'hotfix') return 'hotfix';
  if (m.k === 'circle' || m.k === 'knock' || m.fx === 'scopeCreep' || m.style === 'feature' || m.stance === 'feature') return 'feature';
  if (m.k === 'dash' || m.style === 'main' || m.stance === 'main') return 'main';
  return readTagStance(k, m.sid) || 'main';
}

function resolveRStance(k, m) {
  if (m.k === 'allies' || m.k === 'buff' || m.fx === 'release' || m.style === 'feature' || m.stance === 'feature') return 'feature';
  if (
    m.fx === 'forcePush'
    || m.style === 'hotfix'
    || m.stance === 'hotfix'
    || m.color === 0xff1744
    || m.color === 0xff1f44
    || m.color === 0xff4f8b
  ) {
    return 'hotfix';
  }
  if (m.fx === 'mergeConflict' || m.style === 'main' || m.stance === 'main') return 'main';
  const tag = readTagStance(k, m.sid);
  return tag || 'main';
}

function resolveSimOrigin(k, m, out) {
  if (fin(m.x0, m.y0)) {
    out.x = m.x0;
    out.y = m.y0;
    return out;
  }
  const p = k.me(m);
  out.x = p.x;
  out.y = p.y;
  return out;
}

function resolveSimTarget(k, m, out, fallbackX, fallbackY) {
  if (fin(fallbackX, fallbackY)) {
    out.x = fallbackX;
    out.y = fallbackY;
    return out;
  }
  const tid = m.tid || m.to || m.id;
  if (tid != null && typeof k.pos === 'function') {
    const tp = k.pos(tid);
    if (tp && fin(tp.x, tp.y)) {
      out.x = tp.x;
      out.y = tp.y;
      return out;
    }
  }
  if (fin(m.x1, m.y1)) {
    out.x = m.x1;
    out.y = m.y1;
    return out;
  }
  if (fin(m.x, m.y)) {
    out.x = m.x;
    out.y = m.y;
    return out;
  }
  const p = k.me(m);
  out.x = p.x;
  out.y = p.y;
  return out;
}

const _simA = { x: 0, y: 0 };
const _simB = { x: 0, y: 0 };

/**
 * Analytically populates a pooled ribbon trail along a circular sweep arc at time `t`
 * so both live playback and scrubbed evaluateAt(t) produce identical progressive arcs.
 */
function populateArcTrail(trail, cx, cy, cz, radius, angStart, angEnd, width, camPos, steps) {
  if (!trail) return;
  const span = angEnd - angStart;
  if (Math.abs(span) < 0.01) {
    trail.setVisible(false);
    return;
  }
  _v1.set(cx + Math.cos(angStart) * radius, cy, cz + Math.sin(angStart) * radius);
  trail.reset(_v1);
  for (let i = 1; i <= steps; i += 1) {
    const u = i / steps;
    const a = angStart + span * u;
    _v1.set(
      cx + Math.cos(a) * radius,
      cy + Math.sin(u * Math.PI) * 0.14,
      cz + Math.sin(a) * radius,
    );
    trail.push(_v1, camPos, width);
  }
}

/**
 * Analytically populates a pooled ribbon trail along a bowed branch-fork spline from (x0,z0) to (x1,z1).
 */
function populateSplineTrail(trail, x0, y0, z0, x1, y1, z1, sideX, sideZ, bowAmp, uStart, uEnd, width, camPos, steps) {
  if (!trail) return;
  if (uEnd <= uStart + 0.005) {
    trail.setVisible(false);
    return;
  }
  const env0 = Math.sin(uStart * Math.PI);
  _v1.set(
    lerp(x0, x1, uStart) + sideX * bowAmp * env0,
    lerp(y0, y1, uStart) + env0 * 0.16,
    lerp(z0, z1, uStart) + sideZ * bowAmp * env0,
  );
  trail.reset(_v1);
  for (let i = 1; i <= steps; i += 1) {
    const frac = i / steps;
    const u = lerp(uStart, uEnd, frac);
    const env = Math.sin(u * Math.PI);
    _v1.set(
      lerp(x0, x1, u) + sideX * bowAmp * env,
      lerp(y0, y1, u) + env * 0.16,
      lerp(z0, z1, u) + sideZ * bowAmp * env,
    );
    trail.push(_v1, camPos, width);
  }
}

// ---------------------------------------------------------------------------
// Shared Emerald `+` Heal Siphon Ribbon (Q Main & R Main champion hits)
// ---------------------------------------------------------------------------
function spawnHealSiphon(k, casterSid, fromSimX, fromSimY, strength = 1.0) {
  if (!k.vfxPool) return;
  const fromWx = fromSimX * S;
  const fromWz = fromSimY * S;
  const isLite = !!k.lite;
  const count = isLite ? 6 : Math.round(10 * strength);

  k.spawnEffect({
    dur: 0.62,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.16,
    sustainEnd: 0.44,
    hdrPeak: 2.5,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = casterSid;
      d.fx = fromWx;
      d.fy = 0.82;
      d.fz = fromWz;
      k.socketPos(casterSid, 'chest', _v0);
      d.tx = _v0.x;
      d.ty = _v0.y;
      d.tz = _v0.z;
      d.ribbon = ctx.lightning({
        dark: '#0F2E18',
        mid: '#39FF9A',
        core: '#E0FFCC',
        hdrBoost: 2.2,
      });
      d.plusSwarm = ctx.swarmInstanced('box', {
        mode: 'arc',
        origin: { x: fromWx, y: 0.82, z: fromWz },
        target: { x: d.tx, y: d.ty, z: d.tz },
        count,
        life: 0.52,
        height: 1.05,
        spread: 0.55,
        scaleMin: 0.08 * strength,
        scaleMax: 0.16 * strength,
        aspectX: 1.15,
        aspectY: 0.38,
        aspectZ: 1.15,
        colorA: '#7ED957',
        colorB: '#B8FFE0',
        hdr: 2.1,
      });
      d.chestFlash = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#7ED957',
        secondary: '#39FF9A',
        core: '#E0FFCC',
      });
      if (d.chestFlash) {
        d.chestFlash.setRot(-HALF_PI, 0, 0);
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'chest', _v0);
        d.tx = _v0.x;
        d.ty = _v0.y;
        d.tz = _v0.z;
      }
      if (d.plusSwarm) {
        d.plusSwarm.setTarget(d.tx, d.ty, d.tz);
      }
      if (d.ribbon) {
        _v1.set(d.fx, d.fy, d.fz);
        _v2.set(d.tx, d.ty, d.tz);
        _lightOpts.cameraPos = ctx.cameraPos;
        _lightOpts.seed = 17 + Math.floor(t * 18);
        _lightOpts.jitter = 0.22;
        _lightOpts.widthStart = 0.09 * strength;
        _lightOpts.widthEnd = 0.16 * strength;
        _lightOpts.archY = 0.85;
        d.ribbon.update(_v1, _v2, _lightOpts);
        d.ribbon.setOpacity((beats.sustain + beats.climax * 0.5) * (1.0 - beats.aftermath));
        d.ribbon.setDissolve(beats.aftermath * 0.8);
        d.ribbon.setTime(t);
      }
      if (d.chestFlash) {
        const arrive = smoothstep(0.28, 0.44, t) * (1.0 - smoothstep(0.46, 0.62, t));
        d.chestFlash.setPos(d.tx, 0.08, d.tz);
        d.chestFlash.setScale(0.65 + arrive * 0.75);
        d.chestFlash.setOpacity(arrive * 0.9);
        d.chestFlash.setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 1. Basic Attack (AA) — Mechanical-Keyboard Axe Chop (Angular Cone)
// ---------------------------------------------------------------------------
function fireAA(k, a, fromPos, toPos) {
  if (!k.vfxPool) return;
  const sid = a && a.f;
  const stance = readTagStance(k, sid) || 'main';
  const stMeta = STANCE_META[stance] || STANCE_META.main;

  k.recoil(sid, 'atk', -0.26);
  k.pulseRim(sid, 0x8e44ad, 0.9, 0.16);

  const fx = fromPos.x;
  const fy = fromPos.y;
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

  // Anchor melee arc at attacker center/weapon origin
  k.socketPos(sid, 'chest', _v0);
  const ox = _v0.x;
  const oy = Math.max(0.72, fy);
  const oz = _v0.z;

  k.spawnEffect({
    dur: 0.40,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.15,
    sustainEnd: 0.24,
    hdrPeak: 2.1,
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
      d.reach = 1.50;

      // Weapon-tip keycap glint during 40ms axe heft
      d.glint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: stMeta.mid,
        secondary: '#8E44AD',
        core: '#D6F0FF',
      });
      if (d.glint) d.glint.setRot(-HALF_PI, 0, 0);

      // Wide 95-deg violet-cyan mechanical-keyboard cleave ribbon
      d.slash = ctx.mesh('ribbon', 'arcRibbon', {
        dark: '#1E1033',
        mid: '#8E44AD',
        hot: '#D6F0FF',
        hdrBoost: 2.1,
        scrollSpeed: 3.6,
      });

      // Dark chassis backing wedge for tactile weight without bloom
      d.chassis = ctx.mesh('solid', 'coneWedge', {
        dark: '#1E1033',
        mid: '#8E44AD',
        core: stMeta.accent,
        hdrBoost: 1.5,
        additive: false,
      });

      // 2 loose keycap cubes flying off even on miss
      d.looseCaps = ctx.burstInstanced('box', {
        origin: { x: ox + nx * 0.95, y: oy, z: oz + nz * 0.95 },
        dir: { x: nx, y: 0, z: nz },
        coneSpread: 1.35,
        count: 2,
        delay: 0.05,
        life: 0.34,
        speedMin: 2.2,
        speedMax: 4.0,
        upMin: 1.4,
        upMax: 2.8,
        gravity: 12.0,
        scaleMin: 0.11,
        scaleMax: 0.16,
        aspectX: 1.0,
        aspectY: 0.45,
        aspectZ: 1.0,
        colorA: '#D6F0FF',
        colorB: '#8E44AD',
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'weapon_tip', _v0);
        d.fx = _v0.x;
        d.fy = _v0.y;
        d.fz = _v0.z;
      }

      if (d.glint) {
        const gOp = (beats.anticipation + beats.holdDip) * (t < 0.12 ? 1 : 0);
        d.glint.setPos(d.fx, d.fy, d.fz);
        d.glint.setScale(0.28 + beats.anticipation * 0.34 - beats.holdDip * 0.12);
        d.glint.setOpacity(gOp * 1.15);
        d.glint.setTime(t * 2.5);
      }

      const sweepU = easeOutExpo(remap(t, 0.04, 0.15));
      const fade = 1.0 - smoothstep(0.15, 0.38, t);

      if (d.slash) {
        const vis = t >= 0.035 && fade > 0.01;
        d.slash.setVisible(vis);
        if (vis) {
          const swingAng = d.ang + lerp(-0.85, 0.85, sweepU);
          d.slash.setPos(d.ox, d.oy, d.oz);
          d.slash.setRot(0.18, -swingAng + ARC_STD_SPAN * 0.5, -0.14);
          d.slash.setScale(d.reach * (0.78 + 0.24 * sweepU), 1.0, d.reach * (0.78 + 0.24 * sweepU));
          d.slash.setOpacity(clamp01(fade * 1.15));
          d.slash.setDissolve(beats.aftermath * 0.9);
          d.slash.setHdr(lerp(1.4, 2.1, beats.climax));
          d.slash.setTime(t);
        }
      }

      if (d.chassis) {
        const cOp = clamp01(beats.climax * 0.9 + beats.sustain * 0.55) * (1.0 - beats.aftermath);
        d.chassis.setVisible(t >= 0.04 && cOp > 0.02);
        if (t >= 0.04 && cOp > 0.02) {
          d.chassis.setPos(d.ox, d.oy - 0.12, d.oz);
          d.chassis.setRot(0, d.rotZ + lerp(-0.55, 0.55, sweepU), 0);
          d.chassis.setScale(d.reach * 1.15, 0.85, d.reach * 1.05);
          d.chassis.setOpacity(cOp * 0.82);
          d.chassis.setDissolve(beats.aftermath);
          d.chassis.setTime(t);
        }
      }
    },
  });
}

function hitAA(k, a, hitPos) {
  if (!k.vfxPool) return;
  const sid = a && a.f;
  const stance = readTagStance(k, sid) || 'main';
  const stMeta = STANCE_META[stance] || STANCE_META.main;

  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;
  const keyCount = k.lite ? 4 : 6;
  const sparkCount = k.lite ? 4 : 8;

  k.spawnEffect({
    dur: 0.36,
    holdStart: 0.04,
    holdEnd: 0.09,
    climaxEnd: 0.17,
    sustainEnd: 0.24,
    hdrPeak: 2.1,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.fired = false;

      d.flash = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#8E44AD',
        secondary: stMeta.mid,
        core: '#D6F0FF',
      });
      if (d.flash) d.flash.setRot(-HALF_PI, 0, 0);

      d.arcPop = ctx.mesh('ribbon', 'muzzleRing', {
        dark: '#1E1033',
        mid: '#8E44AD',
        hot: '#D6F0FF',
        hdrBoost: 2.1,
      });

      // 6 seeded bouncing 3D keycap cubes (crisp elastic floor bounce at y = 0.05)
      d.keycaps = ctx.burstInstanced('box', {
        origin: { x: hx, y: hy, z: hz },
        count: keyCount,
        delay: 0.09,
        life: 0.27,
        speedMin: 1.8,
        speedMax: 4.2,
        upMin: 2.2,
        upMax: 4.0,
        drag: 1.5,
        gravity: 15.0,
        floorClamp: true,
        scaleMin: 0.10,
        scaleMax: 0.17,
        aspectX: 1.0,
        aspectY: 0.46,
        aspectZ: 1.0,
        colorA: '#D6F0FF',
        colorB: '#8E44AD',
        hdr: 1.85,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        count: sparkCount,
        delay: 0.09,
        life: 0.22,
        speedMin: 2.6,
        speedMax: 5.8,
        upMin: 0.8,
        upMax: 2.8,
        gravity: 4.0,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: '#D6F0FF',
        colorB: stMeta.mid,
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.09) {
        d.fired = true;
        k.lightWorld(d.hx, d.hy + 0.25, d.hz, 0x8e44ad, 6, 0.14);
      }

      const active = t >= 0.085;
      const u = remap(t, 0.09, 0.26);
      const env = active ? (1.0 - smoothstep(0.0, 1.0, u)) : 0;

      if (d.flash) {
        d.flash.setVisible(active && env > 0.01);
        d.flash.setPos(d.hx, d.hy, d.hz);
        d.flash.setScale(0.45 + easeOutExpo(u) * 0.95);
        d.flash.setOpacity(env * 1.15);
        d.flash.setTime(t * 3.0);
      }

      if (d.arcPop) {
        d.arcPop.setVisible(active && env > 0.01);
        d.arcPop.setPos(d.hx, d.hy, d.hz);
        d.arcPop.setRot(0.35, t * 5.0, 0.25);
        d.arcPop.setScale(0.35 + easeOutExpo(u) * 0.85);
        d.arcPop.setOpacity(env);
        d.arcPop.setHdr(lerp(1.3, 2.1, beats.climax));
        d.arcPop.setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 2. Q (Main) — Refactor (200-deg Sweeping Syntax-Diff Arc + Emerald Heal Siphons)
// ---------------------------------------------------------------------------
function castQMain(k, m) {
  if (!k.vfxPool) return false;
  const sid = m.sid;
  const delay = Math.max(0.08, (m.delay > 0 ? m.delay : 80) / 1000);
  const ang = k.ang(m);
  const range = (m.len || m.range || 330) * S;
  const ox = (fin(m.x) ? m.x : k.me(m).x) * S;
  const oz = (fin(m.y) ? m.y : k.me(m).y) * S;

  k.recoil(sid, 'q', -0.45);
  k.pulseRim(sid, 0xb084ff, 1.3, 0.22);

  // Beat 1-3a: 60ms wide backswing cocked at -100 deg + leading diff cursor line
  k.spawnEffect({
    dur: Math.max(0.16, delay + 0.04),
    holdStart: Math.max(0.015, delay - 0.06),
    holdEnd: delay,
    climaxEnd: delay + 0.04,
    sustainEnd: Math.max(0.16, delay + 0.04),
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.ox = ox;
      d.oz = oz;
      d.leadAng = ang - (100 * Math.PI) / 180;
      d.rotZ = Math.atan2(Math.cos(d.leadAng), Math.sin(d.leadAng));
      d.range = range;

      d.cursorLine = ctx.mesh('beam', 'beam', {
        dark: '#201038',
        mid: '#B084FF',
        core: '#B8FFE0',
        hdrBoost: 2.2,
        scrollSpeed: 4.5,
      });

      d.feetSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#B084FF',
        secondary: '#201038',
        core: '#B8FFE0',
      });
      if (d.feetSigil) d.feetSigil.setRot(-HALF_PI, 0, 0);
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.cursorLine) {
        const op = clamp01(beats.anticipation * 0.9 + beats.telegraph * 0.7) * (1.0 - beats.holdDip * 0.35);
        d.cursorLine.setPos(d.ox, 0.16, d.oz);
        d.cursorLine.setRot(0, d.rotZ, 0);
        d.cursorLine.setScale(0.32, 0.32, d.range);
        d.cursorLine.setProgress(easeOutExpo(remap(t, 0, delay * 0.75)));
        d.cursorLine.setOpacity(op);
        d.cursorLine.setTime(t);
      }
      if (d.feetSigil) {
        d.feetSigil.setPos(d.ox, 0.06, d.oz);
        d.feetSigil.setScale(0.85 + beats.anticipation * 0.55 - beats.holdDip * 0.18);
        d.feetSigil.setOpacity(beats.anticipation + beats.telegraph * 0.5);
        d.feetSigil.setTime(t * 2.0);
      }
    },
  });

  // Preserve authoritative telegraph.js 200-deg arc & router land() trigger
  return false;
}

function landQMain(k, m) {
  if (!k.vfxPool) return;
  const sid = m.sid;
  const ang = k.ang(m);
  const halfArc = fin(m.ang) ? m.ang * 0.5 : (100 * Math.PI) / 180;
  const range = (m.len || m.range || 330) * S;
  const sweepDur = Math.max(0.16, (m.sweepMs || 260) / 1000);
  // IMPORTANT: router.js passes midpoint to land(); use caster/message origin for arc center
  const ox = (fin(m.x) ? m.x : k.me(m).x) * S;
  const oz = (fin(m.y) ? m.y : k.me(m).y) * S;
  const isLite = !!k.lite;
  const trailSteps = isLite ? 10 : 16;

  k.spawnEffect({
    dur: sweepDur + 0.52,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.14,
    sustainEnd: sweepDur + 0.04,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox;
      d.oz = oz;
      d.ang = ang;
      d.halfArc = halfArc;
      d.angStart = ang - halfArc;
      d.angEnd = ang + halfArc;
      d.range = range;
      d.sweepDur = sweepDur;
      d.fired = false;

      // Progressive outer leading syntax-diff blade trail (left-to-right 200 deg)
      d.outerTrail = ctx.trail({
        dark: '#201038',
        mid: '#B084FF',
        hot: '#B8FFE0',
        hdrBoost: 2.6,
        scrollSpeed: 4.0,
      });

      // Inner deleted-diff shadow ribbon tail
      d.innerTrail = ctx.trail({
        dark: '#201038',
        mid: '#FF575E',
        hot: '#B084FF',
        hdrBoost: 1.5,
        scrollSpeed: 3.0,
      });

      // Sculpted sweeping crescent blade wave
      d.arcBlade = ctx.mesh('ribbon', 'arcRibbonWide', {
        dark: '#201038',
        mid: '#B084FF',
        hot: '#B8FFE0',
        hdrBoost: 2.6,
        scrollSpeed: 3.4,
      });

      // Eroding violet slash furrow with 2-phase curl flowmap
      d.furrow = ctx.mesh('vortex', 'polarRing', {
        outer: '#201038',
        mid: '#B084FF',
        inner: '#7ED957',
        hot: '#B8FFE0',
        swirlTwist: 1.4,
        spinSpeed: 2.2,
        radialSpeed: 0.35,
        flowStrength: 0.16,
        innerFade: 0.14,
        outerFade: 0.96,
        hdrBoost: 1.85,
        additive: false,
      });

      // Floating + / - syntax-diff sparks along arc
      const midX = ox + Math.cos(ang) * range * 0.65;
      const midZ = oz + Math.sin(ang) * range * 0.65;
      d.diffGlints = ctx.burstInstanced('glint', {
        origin: { x: midX, y: 0.65, z: midZ },
        spreadRadius: range * 0.55,
        count: isLite ? 8 : 16,
        delay: 0.04,
        life: 0.56,
        speedMin: 1.2,
        speedMax: 3.6,
        upMin: 1.0,
        upMax: 2.6,
        gravity: 2.4,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: '#B8FFE0',
        colorB: '#B084FF',
        hdr: 2.4,
      });

      d.diffTiles = ctx.burstInstanced('box', {
        origin: { x: midX, y: 0.55, z: midZ },
        spreadRadius: range * 0.5,
        count: isLite ? 5 : 10,
        delay: 0.06,
        life: 0.62,
        speedMin: 1.0,
        speedMax: 2.8,
        upMin: 1.2,
        upMax: 2.8,
        gravity: 4.5,
        scaleMin: 0.09,
        scaleMax: 0.16,
        aspectX: 1.35,
        aspectY: 0.35,
        aspectZ: 0.45,
        colorA: '#7ED957',
        colorB: '#FF575E',
        hdr: 1.75,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.02) {
        d.fired = true;
        const fx = d.ox + Math.cos(d.ang) * d.range * 0.55;
        const fz = d.oz + Math.sin(d.ang) * d.range * 0.55;
        k.bloomPulse(0.45, 0.16);
        k.lightWorld(fx, 1.1, fz, 0xb084ff, 11, 0.24);
        k.shake(0.08);
        resetImpOpts(fx, 0.6, fz);
        _impOpts.shockwave = 0.38;
        _impOpts.shockDur = 0.26;
        _impOpts.washA = '#b084ff';
        _impOpts.washB = '#b8ffe0';
        _impOpts.colorWash = 0.14;
        _impOpts.flash = 0.18;
        k.impactPost(_impOpts);
      }

      const headU = clamp01(t / d.sweepDur);
      const tailU = clamp01((t - 0.14) / (d.sweepDur + 0.28));
      const aTail = lerp(d.angStart, d.angEnd, tailU);
      const aHead = lerp(d.angStart, d.angEnd, easeOutCubic(headU));
      const trailFade = 1.0 - smoothstep(d.sweepDur, d.sweepDur + 0.38, t);

      if (d.outerTrail) {
        populateArcTrail(
          d.outerTrail,
          d.ox, 0.72, d.oz,
          d.range * 0.92,
          aTail, aHead,
          0.62 * (0.45 + 0.55 * trailFade),
          ctx.cameraPos,
          trailSteps,
        );
        d.outerTrail.setOpacity(trailFade);
        d.outerTrail.setDissolve(beats.aftermath * 0.85);
        d.outerTrail.setHdr(lerp(1.6, 2.6, beats.climax));
        d.outerTrail.setTime(t);
      }

      if (d.innerTrail) {
        populateArcTrail(
          d.innerTrail,
          d.ox, 0.42, d.oz,
          d.range * 0.52,
          aTail, aHead,
          0.38 * (0.4 + 0.6 * trailFade),
          ctx.cameraPos,
          trailSteps,
        );
        d.innerTrail.setOpacity(trailFade * 0.78);
        d.innerTrail.setDissolve(beats.aftermath);
        d.innerTrail.setTime(t);
      }

      if (d.arcBlade) {
        const bFade = clamp01((beats.climax + beats.sustain) * 1.1) * (1.0 - beats.aftermath * 0.9);
        d.arcBlade.setVisible(bFade > 0.01);
        if (bFade > 0.01) {
          const curAng = lerp(d.angStart + 0.5, d.angEnd - 0.4, easeOutCubic(headU));
          d.arcBlade.setPos(d.ox, 0.65, d.oz);
          d.arcBlade.setRot(0.12, -curAng + ARC_WIDE_SPAN * 0.5, 0);
          d.arcBlade.setScale(d.range * 0.96, 1.0, d.range * 0.96);
          d.arcBlade.setOpacity(bFade * 0.88);
          d.arcBlade.setDissolve(beats.aftermath);
          d.arcBlade.setHdr(lerp(1.5, 2.6, beats.climax));
          d.arcBlade.setTime(t);
        }
      }

      if (d.furrow) {
        const fOp = clamp01(smoothstep(0.02, 0.14, t) * (1.0 - beats.aftermath));
        d.furrow.setVisible(fOp > 0.01);
        d.furrow.setPos(d.ox, 0.07, d.oz);
        d.furrow.setScale(d.range * (0.85 + 0.15 * headU), 1.0, d.range * (0.85 + 0.15 * headU));
        d.furrow.setOpacity(fOp * 0.68);
        d.furrow.setDissolve(beats.aftermath * 0.95);
        d.furrow.setTime(t);
      }
    },
  });

  // If sim/lab explicitly flags a healed hit position, fire emerald heal siphon immediately
  if (m.healOnHit || m.healed) {
    spawnHealSiphon(
      k,
      sid,
      (ox / S) + Math.cos(ang) * (range / S) * 0.65,
      (oz / S) + Math.sin(ang) * (range / S) * 0.65,
      1.0,
    );
  }
}

// ---------------------------------------------------------------------------
// 3. Q (Hotfix) — Hotfix (Linear Rail Emergency Patch Dash)
// ---------------------------------------------------------------------------
function castQHotfix(k, m) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  resolveSimOrigin(k, m, _simA);
  resolveSimTarget(k, m, _simB);
  const x0 = _simA.x * S;
  const z0 = _simA.y * S;
  const x1 = _simB.x * S;
  const z1 = _simB.y * S;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.max(0.6, Math.hypot(dx, dz));
  const nx = dx / dist;
  const nz = dz / dist;
  const ang = Math.atan2(nz, nx);
  const rotZ = Math.atan2(nx, nz);
  const hitR = (m.hitRadius || 100) * S;
  const isLite = !!k.lite;
  const trailSteps = isLite ? 10 : 16;

  k.recoil(sid, 'q', -0.38);
  k.pulseRim(sid, 0xff3e5a, 1.4, 0.20);

  // Brief crisp 300 x 200 px corridor telegraph if telegraph pool is available
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: _simA.x,
      y: _simA.y,
      mode: 2,
      a: dist,
      b: hitR,
      rot: -ang,
      color: 0xff3e5a,
      delay: 0.055,
    });
  }

  k.spawnEffect({
    dur: 0.72,
    holdStart: 0.015,
    holdEnd: 0.06,
    climaxEnd: 0.16,
    sustainEnd: 0.28,
    hdrPeak: 2.7,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.mx = (x0 + x1) * 0.5;
      d.mz = (z0 + z1) * 0.5;
      d.dist = dist;
      d.ang = ang;
      d.rotZ = rotZ;
      d.fired = false;

      // Blistering red-hot suture-tape rail beam
      d.rail = ctx.mesh('beam', 'beam', {
        dark: '#3B0B1A',
        mid: '#FF3E5A',
        core: '#FFE0EC',
        hdrBoost: 2.7,
        scrollSpeed: 5.2,
      });

      // Helical crimson suture-stitch ribbon wrapping the cut rail
      d.suture = ctx.mesh('ribbon', 'beamHelix', {
        dark: '#3B0B1A',
        mid: '#FF3E5A',
        hot: '#FFE0EC',
        hdrBoost: 2.3,
        scrollSpeed: 4.5,
      });

      // Dynamic razor dash trail
      d.trail = ctx.trail({
        dark: '#3B0B1A',
        mid: '#FF3E5A',
        hot: '#FFE0EC',
        hdrBoost: 2.7,
        scrollSpeed: 5.0,
      });

      // Suture cross-tick reticle at impact arrival
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FF3E5A',
        secondary: '#3B0B1A',
        core: '#FFE0EC',
      });
      if (d.sigil) d.sigil.setRot(-HALF_PI, 0, 0);

      // Arrival directional slash ring
      d.popRing = ctx.mesh('ribbon', 'muzzleRing', {
        dark: '#3B0B1A',
        mid: '#FF3E5A',
        hot: '#FFE0EC',
        hdrBoost: 2.5,
      });

      // Smoking crimson cut line aftermath
      d.smoke = ctx.mesh('smoke', 'plane', {
        shadow: '#3B0B1A',
        lit: '#FF3E5A',
        softRange: 0.75,
      });
      if (d.smoke) d.smoke.setRot(-HALF_PI, 0, 0);

      // 8 seeded hotfix shards + impact sparks
      d.shards = ctx.burstInstanced('shard', {
        origin: { x: x1, y: 0.65, z: z1 },
        dir: { x: nx, y: 0, z: nz },
        coneSpread: 1.5,
        count: isLite ? 5 : 8,
        delay: 0.06,
        life: 0.52,
        speedMin: 2.6,
        speedMax: 6.4,
        upMin: 1.0,
        upMax: 3.4,
        gravity: 9.5,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: '#FFE0EC',
        colorB: '#FF3E5A',
        hdr: 2.4,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: d.mx, y: 0.55, z: d.mz },
        spreadRadius: dist * 0.45,
        count: isLite ? 6 : 12,
        delay: 0.06,
        life: 0.42,
        speedMin: 1.5,
        speedMax: 4.2,
        upMin: 0.6,
        upMax: 2.4,
        gravity: 2.5,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: '#FFE0EC',
        colorB: '#FF3E5A',
        hdr: 2.6,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.06) {
        d.fired = true;
        k.bloomPulse(0.46, 0.14);
        k.lightWorld(d.mx, 0.9, d.mz, 0xff3e5a, 12, 0.18);
        k.shake(0.08);
        resetImpOpts(d.x1, 0.6, d.z1);
        _impOpts.shockwave = 0.42;
        _impOpts.shockDur = 0.24;
        _impOpts.impactFrame = 0.42;
        _impOpts.impactMode = 1;
        _impOpts.impactAngle = d.ang;
        _impOpts.impactDur = 0.055;
        _impOpts.washA = '#ff3e5a';
        _impOpts.washB = '#ffe0ec';
        _impOpts.colorWash = 0.18;
        _impOpts.flash = 0.22;
        k.impactPost(_impOpts);
      }

      const dashU = easeOutExpo(remap(t, 0.06, 0.16));
      const railOp = clamp01(beats.climax * 1.2 + beats.sustain) * (1.0 - beats.aftermath);

      if (d.rail) {
        d.rail.setVisible(t >= 0.05 && railOp > 0.01);
        d.rail.setPos(d.x0, 0.68, d.z0);
        d.rail.setRot(0, d.rotZ, 0);
        d.rail.setScale(0.95 + beats.climax * 0.45, 0.95 + beats.climax * 0.45, d.dist);
        d.rail.setProgress(dashU);
        d.rail.setOpacity(railOp);
        d.rail.setDissolve(beats.aftermath * 0.95);
        d.rail.setHdr(lerp(1.5, 2.7, beats.climax));
        d.rail.setTime(t);
      }

      if (d.suture) {
        d.suture.setVisible(t >= 0.06 && railOp > 0.01);
        d.suture.setPos(d.x0, 0.68, d.z0);
        d.suture.setRot(0, d.rotZ, t * 5.0);
        d.suture.setScale(1.15, 1.15, d.dist * dashU);
        d.suture.setOpacity(railOp * 0.85);
        d.suture.setDissolve(beats.aftermath);
        d.suture.setTime(t);
      }

      if (d.trail) {
        const uTail = remap(t, 0.14, 0.42);
        populateSplineTrail(
          d.trail,
          d.x0, 0.66, d.z0,
          d.x1, 0.66, d.z1,
          0, 0, 0,
          uTail, dashU,
          0.52 * (1.0 - beats.aftermath * 0.7),
          ctx.cameraPos,
          trailSteps,
        );
        d.trail.setOpacity(clamp01(1.0 - beats.aftermath));
        d.trail.setDissolve(beats.aftermath * 0.9);
        d.trail.setTime(t);
      }

      if (d.sigil) {
        const sOp = clamp01(beats.telegraph + beats.climax * 1.1) * (1.0 - smoothstep(0.24, 0.52, t));
        d.sigil.setVisible(sOp > 0.01);
        d.sigil.setPos(d.x1, 0.08, d.z1);
        d.sigil.setScale(0.95 + beats.climax * 0.75);
        d.sigil.setOpacity(sOp);
        d.sigil.setTime(t * 2.4);
      }

      if (d.popRing) {
        const pU = remap(t, 0.06, 0.24);
        const pOp = t >= 0.06 ? (1.0 - smoothstep(0.0, 1.0, pU)) : 0;
        d.popRing.setVisible(pOp > 0.01);
        d.popRing.setPos(d.x1, 0.72, d.z1);
        d.popRing.setRot(0, d.rotZ, 0);
        d.popRing.setScale(0.35 + easeOutExpo(pU) * 1.15);
        d.popRing.setOpacity(pOp);
        d.popRing.setTime(t);
      }

      if (d.smoke) {
        const smOp = smoothstep(0.14, 0.28, t) * (1.0 - smoothstep(0.45, 0.72, t));
        d.smoke.setVisible(smOp > 0.01);
        d.smoke.setPos(d.mx, 0.14 + beats.aftermath * 0.35, d.mz);
        d.smoke.setScale(d.dist * 1.05, 0.85 + beats.aftermath * 0.55, 1.0);
        d.smoke.setOpacity(smOp * 0.55);
        d.smoke.setDissolve(beats.aftermath * 0.9);
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 4. Q (Feature) — Feature Creep (Spline Tendrils Creeping Git-Branch Zone)
// ---------------------------------------------------------------------------
function castQFeature(k, m) {
  if (!k.vfxPool) return false;
  if (m.k === 'trapEnd') {
    const existing = m.tid !== undefined ? activeFeatureZones.get(m.tid) : null;
    if (existing) {
      existing.stop();
      activeFeatureZones.delete(m.tid);
    }
    return false;
  }

  const sid = m.sid;
  const tid = m.tid;
  const rad = (m.r || m.radius || 280) * S;
  const life = Math.max(0.8, (m.ms || m.duration || 2500) / 1000);
  const tickSec = Math.max(0.25, (m.tickMs || 500) / 1000);
  const p0 = k.at(m);
  const startWx = p0.x * S;
  const startWz = p0.y * S;
  const isLite = !!k.lite;
  const tendrilCount = isLite ? 4 : 6;
  const nodeCount = tendrilCount * 3; // 18 desktop / 12 mobile glowing commit nodes

  k.recoil(sid, 'q', 0.42);
  k.pulseRim(sid, 0x7ed957, 1.3, 0.24);

  const handle = k.spawnEffect({
    dur: life + 0.50,
    holdStart: 0.02,
    holdEnd: 0.075,
    climaxEnd: 0.22,
    sustainEnd: life,
    hdrPeak: 2.5,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.tid = tid;
      d.wx = startWx;
      d.wz = startWz;
      d.rad = rad;
      d.life = life;
      d.tickSec = tickSec;
      d.tendrilCount = tendrilCount;
      d.fired = false;

      // Ground dark-emerald root mesh (readable without bloom)
      d.rootDisc = ctx.mesh('vortex', 'polarRing', {
        outer: '#0F2E18',
        mid: '#7ED957',
        inner: '#7ED957',
        hot: '#E0FFCC',
        swirlTwist: 2.1,
        spinSpeed: 0.75,
        radialSpeed: -0.35,
        flowStrength: 0.16,
        innerFade: 0.08,
        outerFade: 0.96,
        hdrBoost: 1.55,
        additive: false,
      });

      // 6 (or 4 mobile) radial procedural branching spline tendrils stored flat on ctx.data
      for (let i = 0; i < tendrilCount; i += 1) {
        const msh = ctx.mesh('ribbon', 'beamHelix', {
          dark: '#0F2E18',
          mid: '#7ED957',
          hot: '#E0FFCC',
          hdrBoost: 2.5,
          scrollSpeed: 1.8,
        });
        d[T_KEYS[i]] = msh;
        d[A_KEYS[i]] = (i / tendrilCount) * TWO_PI + ctx.rngRange(-0.18, 0.18);
      }

      // Pooled commit-node cubes sitting along the creeping branches, pulsing every 500ms
      d.nodes = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: nodeCount,
        life: life + 0.50,
        colorA: '#7ED957',
        colorB: '#E0FFCC',
        hdr: 2.1,
      });

      // Root eruption ring pulse
      d.pulseSigil = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: '#7ED957',
        secondary: '#0F2E18',
        core: '#E0FFCC',
      });
      if (d.pulseSigil) d.pulseSigil.setRot(-HALF_PI, 0, 0);
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'feet', _v0);
        d.wx = _v0.x;
        d.wz = _v0.z;
      }

      if (!d.fired && t >= 0.075) {
        d.fired = true;
        k.bloomPulse(0.42, 0.15);
        k.lightWorld(d.wx, 0.7, d.wz, 0x7ed957, 10, 0.20);
        k.shake(0.06);
      }

      // 500ms rhythmic commit-node tick pulse
      const tickPhase = t >= 0.075 ? ((t - 0.075) % d.tickSec) / d.tickSec : 1.0;
      const tickFlare = t >= 0.075 && t < d.life ? Math.exp(-tickPhase * 5.2) : 0;

      // Progressive outward growth -> sustain -> inward retraction in Beat 5
      const growU = easeOutExpo(remap(t, 0.075, 0.42));
      const retractU = 1.0 - smoothstep(d.life, d.life + 0.48, t);
      const reach = d.rad * (0.18 + 0.82 * growU) * retractU;

      if (d.rootDisc) {
        const rOp = clamp01(beats.sustain * 0.72 + tickFlare * 0.22) * retractU;
        d.rootDisc.setVisible(rOp > 0.01);
        d.rootDisc.setPos(d.wx, 0.06, d.wz);
        d.rootDisc.setScale(Math.max(0.25, reach), 1.0, Math.max(0.25, reach));
        d.rootDisc.setOpacity(rOp);
        d.rootDisc.setDissolve(beats.aftermath * 0.92);
        d.rootDisc.setHdr(1.25 + tickFlare * 1.15);
        d.rootDisc.setTime(t);
      }

      for (let i = 0; i < d.tendrilCount; i += 1) {
        const tendril = d[T_KEYS[i]];
        if (!tendril) continue;
        const baseA = d[A_KEYS[i]];
        const sway = Math.sin(t * 2.6 + i * 1.35) * 0.12;
        const dirA = baseA + sway;
        const tOp = clamp01((beats.climax + beats.sustain) * 0.95) * retractU;
        tendril.setVisible(t >= 0.06 && tOp > 0.01);
        tendril.setPos(d.wx, 0.16, d.wz);
        tendril.setRot(0, dirA, t * 0.65 + i);
        tendril.setScale(0.75 + tickFlare * 0.35, 0.55 + tickFlare * 0.25, Math.max(0.1, reach));
        tendril.setOpacity(tOp);
        tendril.setDissolve(beats.aftermath * 0.95);
        tendril.setHdr(1.35 + tickFlare * 1.15 + beats.climax * 0.6);
        tendril.setTime(t);
      }

      if (d.nodes) {
        const count = d.nodes.count;
        const nVis = t >= 0.01 ? retractU : 0;
        for (let i = 0; i < count; i += 1) {
          const branchIdx = i % d.tendrilCount;
          const tier = Math.floor(i / d.tendrilCount); // 0=inner, 1=mid fork, 2=tip
          const baseA = d[A_KEYS[branchIdx]];
          const sway = Math.sin(t * 2.6 + branchIdx * 1.35) * 0.12;
          const forkOff = tier === 1 ? (branchIdx % 2 === 0 ? 0.24 : -0.24) : 0;
          const a = baseA + sway + forkOff;
          const rFrac = tier === 0 ? 0.34 : tier === 1 ? 0.68 : 0.96;
          const distR = t < 0.075 ? 0.45 * beats.anticipation : reach * rFrac;
          const px = d.wx + Math.sin(a) * distR;
          const pz = d.wz + Math.cos(a) * distR;
          const py = 0.18 + Math.sin(t * 4.5 + i) * 0.05 + tickFlare * 0.12;
          const sz = (0.11 + tier * 0.025 + tickFlare * 0.09) * nVis;
          const col = tickFlare > 0.35 ? 0xe0ffcc : 0x7ed957;
          const hdr = 1.2 + tickFlare * 1.3;
          d.nodes.setInstance(i, px, py, pz, t * 1.5 + i, a, t * 1.2, sz, sz, sz, col, hdr);
        }
      }

      if (d.pulseSigil) {
        const sOp = clamp01(beats.telegraph * 0.9 + tickFlare * 0.85) * retractU;
        d.pulseSigil.setVisible(sOp > 0.01);
        d.pulseSigil.setPos(d.wx, 0.08, d.wz);
        d.pulseSigil.setScale(t < 0.075 ? 0.85 + beats.anticipation * 0.6 : d.rad * (0.45 + 0.58 * (1.0 - tickFlare)));
        d.pulseSigil.setOpacity(sOp);
        d.pulseSigil.setTime(t * 1.8);
      }
    },
    onDispose() {
      if (tid !== undefined && activeFeatureZones.get(tid) === handle) {
        activeFeatureZones.delete(tid);
      }
    },
  });

  if (tid !== undefined && handle) {
    const prev = activeFeatureZones.get(tid);
    if (prev && prev !== handle) prev.stop();
    capMap(activeFeatureZones, 16);
    activeFeatureZones.set(tid, handle);
  }

  // Preserve authoritative telegraph.js 280 px zone perimeter
  return false;
}

// ---------------------------------------------------------------------------
// 5. W — `git checkout` (Orthogonal Cage 3-Node Commit-Graph Prism + 3s AD Glint)
// ---------------------------------------------------------------------------
function castWCheckout(k, m) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  const stance = resolveWStance(k, m);
  const stMeta = STANCE_META[stance] || STANCE_META.main;
  const tNow = nowMs();

  // Deduplicate if sim fires stance + buff back-to-back within 120ms
  const prevMs = lastWPrismMs.get(sid) || 0;
  if (m.k === 'buff' && tNow - prevMs < 120) {
    return true;
  }
  capMap(lastWPrismMs, 16);
  lastWPrismMs.set(sid, tNow);

  k.recoil(sid, 'w', 0.25);

  k.socketPos(sid, 'chest', _v0);
  const startX = _v0.x;
  const startY = _v0.y;
  const startZ = _v0.z;

  // 1) Crisp 0.85s 5-beat spinning 3-node Git commit-graph prism snap
  k.spawnEffect({
    dur: 0.85,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.14,
    sustainEnd: 0.50,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.cx = startX;
      d.cy = startY;
      d.cz = startZ;
      d.targetIdx = stMeta.nodeIdx;
      d.targetHex = stMeta.hex;
      d.fired = false;

      // Orthogonal 3-node commit-graph prism cage
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: stMeta.dark,
        mid: stMeta.mid,
        core: '#FFFFFF',
        hdrBoost: 2.4,
        additive: false,
      });

      // Floor Git commit-graph SDF icon
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: stMeta.mid,
        secondary: stMeta.dark,
        core: '#FFFFFF',
      });
      if (d.sigil) d.sigil.setRot(-HALF_PI, 0, 0);

      // 3 branch commit nodes (Main cyan, Hotfix crimson, Feature emerald)
      d.nodes = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 3,
        life: 0.85,
        colorA: stMeta.mid,
        colorB: '#FFFFFF',
        hdr: 2.2,
      });

      // Brief HEAD-pointer switch ring halo
      d.halo = ctx.mesh('ribbon', 'arcRibbonWide', {
        dark: stMeta.dark,
        mid: stMeta.mid,
        hot: '#FFFFFF',
        hdrBoost: 2.4,
        scrollSpeed: 3.5,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null) {
        k.socketPos(d.sid, 'chest', _v0);
        d.cx = _v0.x;
        d.cy = _v0.y;
        d.cz = _v0.z;
      }

      if (!d.fired && t >= 0.05) {
        d.fired = true;
        k.pulseRim(d.sid, d.targetHex, 1.7, 0.28);
        k.bloomPulse(0.42, 0.12);
        k.lightWorld(d.cx, d.cy + 0.35, d.cz, d.targetHex, 8, 0.16);
      }

      const snapU = easeOutBack(remap(t, 0.05, 0.22));
      const fade = 1.0 - beats.aftermath;

      if (d.cage) {
        const cageOp = clamp01(beats.anticipation * 0.75 + beats.climax * 1.2 + beats.sustain * 0.9) * fade;
        d.cage.setVisible(cageOp > 0.01);
        const scl = t < 0.05
          ? lerp(1.65, 0.82, beats.anticipation)
          : lerp(0.88, 1.22, clamp01(snapU));
        d.cage.setPos(d.cx, d.cy - 0.62, d.cz);
        d.cage.setRot(0, t * 4.2 + beats.climax * 0.6, 0);
        d.cage.setScale(scl, 1.35 * scl, scl);
        d.cage.setOpacity(cageOp * 0.88);
        d.cage.setDissolve(beats.aftermath * 0.95);
        d.cage.setHdr(lerp(1.2, 2.4, beats.climax));
        d.cage.setTime(t);
      }

      if (d.sigil) {
        const sOp = clamp01(beats.telegraph + beats.climax * 1.1 + beats.sustain * 0.65) * fade;
        d.sigil.setVisible(sOp > 0.01);
        d.sigil.setPos(d.cx, 0.07, d.cz);
        d.sigil.setScale(1.15 + beats.climax * 0.55);
        d.sigil.setOpacity(sOp);
        d.sigil.setTime(t * 2.2);
      }

      if (d.halo) {
        const hOp = clamp01(beats.climax * 1.2 + beats.sustain * 0.75) * fade;
        d.halo.setVisible(t >= 0.05 && hOp > 0.01);
        d.halo.setPos(d.cx, d.cy + 0.15, d.cz);
        d.halo.setRot(0.22, t * 6.5, -0.18);
        d.halo.setScale(0.95 + beats.climax * 0.35, 1.0, 0.95 + beats.climax * 0.35);
        d.halo.setOpacity(hOp);
        d.halo.setDissolve(beats.aftermath);
        d.halo.setHdr(lerp(1.4, 2.4, beats.climax));
        d.halo.setTime(t);
      }

      if (d.nodes) {
        const rOrbit = t < 0.05 ? lerp(1.15, 0.52, beats.anticipation) : 0.78;
        const spin = t * 5.2;
        for (let i = 0; i < 3; i += 1) {
          const isHead = i === d.targetIdx;
          const a = spin + i * (TWO_PI / 3);
          const px = d.cx + Math.cos(a) * rOrbit;
          const pz = d.cz + Math.sin(a) * rOrbit;
          const py = d.cy + (isHead ? 0.25 : -0.05) + Math.sin(t * 7.0 + i) * 0.06;
          const sz = (isHead ? 0.24 + beats.climax * 0.10 : 0.14) * fade;
          const col = i === 0 ? 0x39c2ff : i === 1 ? 0xff3e5a : 0x7ed957;
          const hdr = isHead ? (1.8 + beats.climax * 0.8) : 1.05;
          d.nodes.setInstance(i, px, py, pz, t * 3.0, a, t * 2.5, sz, sz, sz, isHead && beats.climax > 0.45 ? 0xffffff : col, hdr);
        }
      }
    },
  });

  // 2) Lightweight 3000ms `+10% AD` weapon_tip branch edge glint (0 mesh slots, replaces prior)
  const prevGlint = activeWGlints.get(sid);
  if (prevGlint) prevGlint.stop();
  const buffDur = Math.max(0.5, (m.ms || m.duration || 3000) / 1000);
  const glintHandle = k.spawnEffect({
    dur: buffDur,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.2,
    sustainEnd: buffDur - 0.35,
    hdrPeak: 2.0,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.col = stMeta.hex;
      d.glints = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: 3,
        life: buffDur,
        colorA: stMeta.mid,
        colorB: '#FFFFFF',
        hdr: 1.9,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.glints) return;
      k.socketPos(d.sid, 'weapon_tip', _v0);
      const fade = 1.0 - smoothstep(buffDur - 0.35, buffDur, t);
      for (let i = 0; i < 3; i += 1) {
        const a = t * 6.0 + i * (TWO_PI / 3);
        const r = 0.09 + 0.04 * Math.sin(t * 8.0 + i);
        const sz = (0.14 + 0.05 * Math.sin(t * 10.0 + i)) * fade;
        d.glints.setInstance(
          i,
          _v0.x + Math.cos(a) * r,
          _v0.y + Math.sin(a * 1.5) * 0.06,
          _v0.z + Math.sin(a) * r,
          0, 0, 0,
          sz, sz, sz,
          i === 0 ? 0xffffff : d.col,
          1.75,
        );
      }
    },
    onDispose() {
      if (activeWGlints.get(sid) === glintHandle) activeWGlints.delete(sid);
    },
  });
  if (glintHandle) {
    capMap(activeWGlints, 16);
    activeWGlints.set(sid, glintHandle);
  }

  return true;
}

// ---------------------------------------------------------------------------
// 6. E (Main) — `git checkout -b` (Spline Tendrils Twin Fork Dash + 3s Recast Pip)
// ---------------------------------------------------------------------------
function spawnRecastPip(k, sid, durationSec) {
  const prev = activeEForks.get(sid);
  if (prev && prev.pipHandle) prev.pipHandle.stop();

  const handle = k.spawnEffect({
    dur: durationSec,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.15,
    sustainEnd: durationSec - 0.25,
    hdrPeak: 2.3,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.dur = durationSec;
      d.pips = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 3,
        life: durationSec,
        colorA: '#B8F2FF',
        colorB: '#FF3E5A',
        hdr: 2.1,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.pips) return;
      k.socketPos(d.sid, 'chest', _v0);
      const fade = 1.0 - smoothstep(d.dur - 0.22, d.dur, t);
      const urgent = t > d.dur - 0.8 ? (0.75 + 0.25 * Math.sin(t * 24.0)) : 1.0;
      for (let i = 0; i < 3; i += 1) {
        const a = t * 4.4 + i * (TWO_PI / 3);
        const r = i === 0 ? 0.68 : 0.56;
        const py = _v0.y + 0.15 + Math.sin(t * 5.0 + i * 2.1) * 0.10;
        const sz = (i === 0 ? 0.15 : 0.09) * fade * urgent;
        d.pips.setInstance(
          i,
          _v0.x + Math.cos(a) * r,
          py,
          _v0.z + Math.sin(a) * r,
          t * 3.0, a, t * 2.2,
          sz, sz, sz,
          i === 0 ? 0xb8f2ff : 0xff3e5a,
          i === 0 ? 2.2 : 1.5,
        );
      }
    },
    onDispose() {
      const st = activeEForks.get(sid);
      if (st && st.pipHandle === handle) {
        st.pipHandle = null;
      }
    },
  });
  return handle;
}

function castEMain(k, m) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  resolveSimOrigin(k, m, _simA);
  resolveSimTarget(k, m, _simB);
  const x0 = _simA.x * S;
  const z0 = _simA.y * S;
  const x1 = _simB.x * S;
  const z1 = _simB.y * S;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.max(0.6, Math.hypot(dx, dz));
  const nx = dx / dist;
  const nz = dz / dist;
  const sideX = -nz;
  const sideZ = nx;
  const ang = Math.atan2(nz, nx);
  const rotZ = Math.atan2(nx, nz);
  const hitR = (m.hitRadius || 90) * S;
  const isLite = !!k.lite;
  const trailSteps = isLite ? 10 : 16;

  // Detect Recast 2 within 3000ms fork window
  const tNow = nowMs();
  const prevFork = activeEForks.get(sid);
  const isRecast2 = !!(prevFork && tNow < prevFork.expiresAt);
  const prevX = isRecast2 ? prevFork.x : x0;
  const prevZ = isRecast2 ? prevFork.z : z0;
  if (isRecast2) {
    if (prevFork.pipHandle) prevFork.pipHandle.stop();
    activeEForks.delete(sid);
  } else {
    capMap(activeEForks, 16);
    const pipHandle = spawnRecastPip(k, sid, 3.0);
    activeEForks.set(sid, { x: x1, z: z1, expiresAt: tNow + 3000, pipHandle });
  }

  k.recoil(sid, 'e', -0.35);
  k.pulseRim(sid, 0xb8f2ff, 1.35, 0.22);

  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: _simA.x,
      y: _simA.y,
      mode: 2,
      a: dist,
      b: hitR,
      rot: -ang,
      color: 0xff3e5a,
      delay: 0.06,
    });
  }

  k.spawnEffect({
    dur: 0.90,
    holdStart: 0.015,
    holdEnd: 0.065,
    climaxEnd: 0.18,
    sustainEnd: 0.35,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.mx = (x0 + x1) * 0.5;
      d.mz = (z0 + z1) * 0.5;
      d.sideX = sideX;
      d.sideZ = sideZ;
      d.dist = dist;
      d.rotZ = rotZ;
      d.isRecast2 = isRecast2;
      d.prevX = prevX;
      d.prevZ = prevZ;
      d.fired = false;

      // Twin diverging cyan-violet & magenta curved branch-fork spline ribbons
      d.branchLeft = ctx.trail({
        dark: '#24143D',
        mid: '#39C2FF',
        hot: '#B8F2FF',
        hdrBoost: 2.6,
        scrollSpeed: 3.8,
      });

      d.branchRight = ctx.trail({
        dark: '#24143D',
        mid: '#FF3E5A',
        hot: '#B8F2FF',
        hdrBoost: 2.4,
        scrollSpeed: 3.8,
      });

      // Chained parent-branch line when Recast 2 extends from Fork 1 landing dot
      d.chainLine = isRecast2
        ? ctx.lightning({
          dark: '#24143D',
          mid: '#39C2FF',
          core: '#B8F2FF',
          hdrBoost: 2.2,
        })
        : null;

      // Origin commit dot stamp
      d.originNode = ctx.mesh('solid', 'icosahedron', {
        dark: '#24143D',
        mid: '#FF3E5A',
        core: '#B8F2FF',
        hdrBoost: 2.4,
      });

      // Fork path git-tree spline spine
      d.spine = ctx.mesh('ribbon', 'beamHelix', {
        dark: '#24143D',
        mid: '#FF3E5A',
        hot: '#B8F2FF',
        hdrBoost: 2.2,
        scrollSpeed: 3.2,
      });

      // Commit-node markers seated along both diverging fork curves
      d.commitNodes = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: isLite ? 6 : 8,
        life: 0.90,
        colorA: '#B8F2FF',
        colorB: '#FF3E5A',
        hdr: 2.2,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: x1, y: 0.55, z: z1 },
        count: isLite ? 5 : 10,
        delay: 0.08,
        life: 0.48,
        speedMin: 1.8,
        speedMax: 4.5,
        upMin: 0.8,
        upMax: 2.6,
        gravity: 3.0,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: '#B8F2FF',
        colorB: '#FF3E5A',
        hdr: 2.4,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.065) {
        d.fired = true;
        k.bloomPulse(0.44, 0.14);
        k.lightWorld(d.mx, 0.9, d.mz, 0xb8f2ff, 10, 0.18);
        k.shake(0.06);
      }

      const headU = easeOutExpo(remap(t, 0.065, 0.22));
      const tailU = remap(t, 0.34, 0.86);
      const fade = 1.0 - beats.aftermath;

      if (d.branchLeft) {
        populateSplineTrail(
          d.branchLeft,
          d.x0, 0.32, d.z0,
          d.x1, 0.42, d.z1,
          d.sideX, d.sideZ, 0.62,
          tailU, headU,
          0.34 * (0.4 + 0.6 * fade),
          ctx.cameraPos,
          trailSteps,
        );
        d.branchLeft.setOpacity(fade);
        d.branchLeft.setDissolve(beats.aftermath * 0.9);
        d.branchLeft.setTime(t);
      }

      if (d.branchRight) {
        populateSplineTrail(
          d.branchRight,
          d.x0, 0.32, d.z0,
          d.x1, 0.42, d.z1,
          d.sideX, d.sideZ, -0.62,
          tailU, headU,
          0.34 * (0.4 + 0.6 * fade),
          ctx.cameraPos,
          trailSteps,
        );
        d.branchRight.setOpacity(fade);
        d.branchRight.setDissolve(beats.aftermath * 0.9);
        d.branchRight.setTime(t);
      }

      if (d.chainLine) {
        _v1.set(d.prevX, 0.36, d.prevZ);
        _v2.set(d.x0, 0.36, d.z0);
        _lightOpts.cameraPos = ctx.cameraPos;
        _lightOpts.seed = 91;
        _lightOpts.jitter = 0.06;
        _lightOpts.widthStart = 0.12;
        _lightOpts.widthEnd = 0.12;
        _lightOpts.archY = 0.12;
        d.chainLine.update(_v1, _v2, _lightOpts);
        d.chainLine.setOpacity(fade * 0.85);
        d.chainLine.setDissolve(beats.aftermath);
        d.chainLine.setTime(t);
      }

      if (d.originNode) {
        const nOp = clamp01(beats.anticipation + beats.climax + beats.sustain) * fade;
        d.originNode.setVisible(nOp > 0.01);
        d.originNode.setPos(d.x0, 0.34, d.z0);
        d.originNode.setRot(t * 2.0, t * 3.5, 0);
        d.originNode.setScale(0.32 + beats.climax * 0.22);
        d.originNode.setOpacity(nOp);
        d.originNode.setDissolve(beats.aftermath);
        d.originNode.setTime(t);
      }

      if (d.spine) {
        const sOp = clamp01(beats.climax + beats.sustain * 0.7) * fade;
        d.spine.setVisible(t >= 0.06 && sOp > 0.01);
        d.spine.setPos(d.x0, 0.34, d.z0);
        d.spine.setRot(0, d.rotZ, t * 2.5);
        d.spine.setScale(0.85, 0.65, d.dist * headU);
        d.spine.setOpacity(sOp * 0.72);
        d.spine.setDissolve(beats.aftermath);
        d.spine.setTime(t);
      }

      if (d.commitNodes) {
        const cnt = d.commitNodes.count;
        for (let i = 0; i < cnt; i += 1) {
          const isLeft = (i & 1) === 0;
          const u = (Math.floor(i / 2) + 1) / (Math.ceil(cnt / 2) + 0.5);
          const vis = u <= headU && u >= tailU;
          if (!vis) {
            d.commitNodes.setInstance(i, d.x0, -5, d.z0, 0, 0, 0, 0, 0, 0, 0xb8f2ff, 1);
            continue;
          }
          const env = Math.sin(u * Math.PI);
          const bow = (isLeft ? 0.62 : -0.62) * env;
          const px = lerp(d.x0, d.x1, u) + d.sideX * bow;
          const pz = lerp(d.z0, d.z1, u) + d.sideZ * bow;
          const py = 0.34 + env * 0.16;
          const sz = 0.14 * fade;
          d.commitNodes.setInstance(
            i, px, py, pz, t * 2.0, d.rotZ, t * 2.0, sz, sz, sz,
            isLeft ? 0xb8f2ff : 0xff3e5a,
            1.9,
          );
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 7. E (Hotfix) — Cherry-pick (Flocking Swarm 24 Crimson Commit Cubes, Instant Blink)
// ---------------------------------------------------------------------------
function castEHotfix(k, m) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  resolveSimOrigin(k, m, _simA);
  resolveSimTarget(k, m, _simB);
  const x0 = _simA.x * S;
  const z0 = _simA.y * S;
  const x1 = _simB.x * S;
  const z1 = _simB.y * S;
  const isLite = !!k.lite;
  const swarmCount = isLite ? 12 : 24;

  k.recoil(sid, 'e', 0.32);
  k.pulseRim(sid, 0xff3e5a, 1.5, 0.22);

  k.spawnEffect({
    dur: 0.80,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: 0.36,
    hdrPeak: 2.7,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.fired = false;

      // Twin pinpoint origin/destination commit brackets
      d.origBracket = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FF3E5A',
        secondary: '#380A18',
        core: '#FFD6E4',
      });
      if (d.origBracket) d.origBracket.setRot(-HALF_PI, 0, 0);

      d.destBracket = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FF3E5A',
        secondary: '#380A18',
        core: '#FFD6E4',
      });
      if (d.destBracket) d.destBracket.setRot(-HALF_PI, 0, 0);

      // Dual-point crimson pop dome at origin & arrival ring
      d.origPop = ctx.mesh('dome', 'domeHalf', {
        base: '#380A18',
        rim: '#FF3E5A',
        hot: '#FFD6E4',
        hdrBoost: 2.5,
      });

      d.destRing = ctx.mesh('ribbon', 'muzzleRing', {
        dark: '#380A18',
        mid: '#FF3E5A',
        hot: '#FFD6E4',
        hdrBoost: 2.7,
      });

      // Taut crimson cherry-pick link flicker across blink gap
      d.link = ctx.lightning({
        dark: '#380A18',
        mid: '#FF3E5A',
        core: '#FFD6E4',
        hdrBoost: 2.4,
      });

      // Single pooled InstancedMesh: 24 (desktop) / 12 (mobile) cherry-commit crystal cubes
      d.cherrySwarm = ctx.swarmInstanced('box', {
        mode: 'flock',
        origin: { x: x0, y: 0.75, z: z0 },
        target: { x: x1, y: 0.85, z: z1 },
        count: swarmCount,
        delay: 0.0,
        life: 0.34,
        speed: 5.8,
        spread: 0.95,
        height: 0.85,
        scaleMin: 0.11,
        scaleMax: 0.21,
        colorA: '#FF3E5A',
        colorB: '#FFD6E4',
        hdr: 2.35,
      });

      // Cooling aftermath: drifting red cherry-cube embers rising gently
      d.embers = ctx.burstInstanced('box', {
        origin: { x: x1, y: 0.55, z: z1 },
        spreadRadius: 0.65,
        count: isLite ? 6 : 12,
        delay: 0.22,
        life: 0.56,
        speedMin: 0.4,
        speedMax: 1.4,
        upMin: 0.9,
        upMax: 2.2,
        drag: 1.4,
        gravity: -1.1,
        floorClamp: false,
        scaleMin: 0.07,
        scaleMax: 0.13,
        colorA: '#FFD6E4',
        colorB: '#FF3E5A',
        hdr: 1.9,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && t >= 0.02) {
        k.socketPos(d.sid, 'chest', _v0);
        if (d.cherrySwarm) d.cherrySwarm.setTarget(_v0.x, _v0.y, _v0.z);
      }

      if (!d.fired && t >= 0.04) {
        d.fired = true;
        k.bloomPulse(0.48, 0.15);
        k.lightWorld(d.x1, 1.0, d.z1, 0xff3e5a, 12, 0.18);
        k.shake(0.07);
        resetImpOpts(d.x1, 0.7, d.z1);
        _impOpts.shockwave = 0.36;
        _impOpts.shockDur = 0.22;
        _impOpts.washA = '#ff3e5a';
        _impOpts.washB = '#ffd6e4';
        _impOpts.colorWash = 0.14;
        _impOpts.flash = 0.18;
        k.impactPost(_impOpts);
      }

      const popU = easeOutExpo(remap(t, 0.0, 0.26));
      const popFade = 1.0 - smoothstep(0.14, 0.42, t);

      if (d.origBracket) {
        d.origBracket.setVisible(popFade > 0.01);
        d.origBracket.setPos(d.x0, 0.07, d.z0);
        d.origBracket.setScale(0.75 + popU * 0.75);
        d.origBracket.setOpacity(popFade);
        d.origBracket.setTime(t * 2.8);
      }

      if (d.destBracket) {
        d.destBracket.setVisible(popFade > 0.01);
        d.destBracket.setPos(d.x1, 0.07, d.z1);
        d.destBracket.setScale(0.95 + popU * 0.85);
        d.destBracket.setOpacity(popFade * 1.15);
        d.destBracket.setTime(-t * 2.8);
      }

      if (d.origPop) {
        const oOp = (1.0 - smoothstep(0.04, 0.30, t));
        d.origPop.setVisible(oOp > 0.01);
        d.origPop.setPos(d.x0, 0.04, d.z0);
        d.origPop.setScale(0.45 + popU * 0.85, 0.95 + popU * 0.45, 0.45 + popU * 0.85);
        d.origPop.setOpacity(oOp * 0.85);
        d.origPop.setDissolve(remap(t, 0.08, 0.30));
        d.origPop.setTime(t);
      }

      if (d.destRing) {
        const rOp = 1.0 - smoothstep(0.06, 0.32, t);
        d.destRing.setVisible(rOp > 0.01);
        d.destRing.setPos(d.x1, 0.78, d.z1);
        d.destRing.setRot(HALF_PI, t * 4.5, 0);
        d.destRing.setScale(0.45 + popU * 1.15);
        d.destRing.setOpacity(rOp);
        d.destRing.setHdr(lerp(1.5, 2.7, beats.climax));
        d.destRing.setTime(t);
      }

      if (d.link) {
        const lOp = 1.0 - smoothstep(0.06, 0.22, t);
        if (lOp > 0.01) {
          _v1.set(d.x0, 0.8, d.z0);
          _v2.set(d.x1, 0.85, d.z1);
          _lightOpts.cameraPos = ctx.cameraPos;
          _lightOpts.seed = 41 + Math.floor(t * 24);
          _lightOpts.jitter = 0.28;
          _lightOpts.widthStart = 0.14;
          _lightOpts.widthEnd = 0.06;
          _lightOpts.archY = 0.35;
          d.link.update(_v1, _v2, _lightOpts);
          d.link.setOpacity(lOp);
          d.link.setTime(t);
        } else {
          d.link.setVisible(false);
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 8. E (Feature) — Scope Creep (Gravitational Singularity, 500ms Delay + 150px Pull-In)
// ---------------------------------------------------------------------------
function castEFeature(k, m) {
  if (!k.vfxPool) return false;
  // Optional knock/pull-in streak emitted on pulled victims
  if (m.k === 'knock' && fin(m.x0, m.y0, m.x1, m.y1)) {
    const x0 = m.x0 * S;
    const z0 = m.y0 * S;
    const x1 = m.x1 * S;
    const z1 = m.y1 * S;
    k.spawnEffect({
      dur: 0.34,
      holdStart: 0.0,
      holdEnd: 0.02,
      climaxEnd: 0.12,
      sustainEnd: 0.22,
      hdrPeak: 2.3,
      onInit(ctx) {
        ctx.data.tether = ctx.lightning({
          dark: '#0E2B16',
          mid: '#7ED957',
          core: '#F0FFE0',
          hdrBoost: 2.3,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const tether = ctx.data.tether;
        if (!tether) return;
        _v1.set(x0, 0.65, z0);
        _v2.set(x1, 0.65, z1);
        _lightOpts.cameraPos = ctx.cameraPos;
        _lightOpts.seed = 73 + Math.floor(t * 20);
        _lightOpts.jitter = 0.16;
        _lightOpts.widthStart = 0.16;
        _lightOpts.widthEnd = 0.08;
        _lightOpts.archY = 0.15;
        tether.update(_v1, _v2, _lightOpts);
        tether.setOpacity(1.0 - beats.aftermath);
        tether.setTime(t);
      },
    });
    return true;
  }

  const sid = m.sid;
  const p = k.at(m);
  const cx = p.x * S;
  const cz = p.y * S;
  const rad = (m.r || m.radius || 260) * S;
  const delaySec = (m.delay > 40 ? m.delay : 0) / 1000;

  k.recoil(sid, 'e', 0.35);
  k.pulseRim(sid, 0x7ed957, 1.3, 0.25);

  // If delay > 40ms (standard 500ms), run Beat 1-3a buildup (ticket toss + inflating backlog wireframe + 75ms hold)
  if (delaySec > 0.04) {
    k.socketPos(sid, 'hand_r', _v0);
    const hx = _v0.x;
    const hy = _v0.y;
    const hz = _v0.z;
    const holdStart = Math.max(0.05, delaySec - 0.075);

    k.spawnEffect({
      dur: delaySec + 0.03,
      holdStart,
      holdEnd: delaySec,
      climaxEnd: delaySec + 0.03,
      sustainEnd: delaySec + 0.03,
      hdrPeak: 2.3,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx;
        d.hy = hy;
        d.hz = hz;
        d.cx = cx;
        d.cz = cz;
        d.rad = rad;
        d.delaySec = delaySec;

        // Glowing green backlog ticket beacon tossed from hand_r
        d.beacon = ctx.mesh('solid', 'box', {
          dark: '#0E2B16',
          mid: '#7ED957',
          core: '#F0FFE0',
          hdrBoost: 2.1,
        });

        // Expanding green sprint-backlog wireframe crater
        d.craterCage = ctx.mesh('solid', 'cageFrame', {
          dark: '#0E2B16',
          mid: '#7ED957',
          core: '#F0FFE0',
          hdrBoost: 1.9,
          additive: false,
        });

        d.sigil = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: '#7ED957',
          secondary: '#0E2B16',
          core: '#F0FFE0',
        });
        if (d.sigil) d.sigil.setRot(-HALF_PI, 0, 0);
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const tossU = clamp01(t / 0.14);
        const bloatU = easeOutCubic(remap(t, 0.05, d.delaySec - 0.075));

        if (d.beacon) {
          const bx = lerp(d.hx, d.cx, tossU);
          const bz = lerp(d.hz, d.cz, tossU);
          const by = lerp(d.hy, 0.25, tossU) + Math.sin(tossU * Math.PI) * 1.15;
          d.beacon.setPos(bx, by, bz);
          d.beacon.setRot(t * 7.0, t * 5.0, t * 4.0);
          const bScl = 0.24 + (1.0 - tossU) * 0.08 + beats.holdDip * 0.12;
          d.beacon.setScale(bScl * 1.3, bScl * 0.45, bScl);
          d.beacon.setOpacity(1.0 - smoothstep(d.delaySec - 0.02, d.delaySec + 0.02, t));
          d.beacon.setTime(t);
        }

        // During 75ms hold (425-500ms), outer wireframe bows taut before snapping inward at land()
        const taut = 1.0 + beats.holdDip * 0.07;
        const frameR = d.rad * (0.28 + 0.72 * bloatU) * taut;

        if (d.craterCage) {
          d.craterCage.setPos(d.cx, 0.04, d.cz);
          d.craterCage.setRot(0, t * 1.1 + beats.holdDip * 0.22, 0);
          d.craterCage.setScale(frameR * 1.42, 0.55 + bloatU * 0.45, frameR * 1.42);
          d.craterCage.setOpacity(clamp01(0.35 + bloatU * 0.55) * (1.0 - beats.holdDip * 0.2));
          d.craterCage.setHdr(1.25 + beats.holdDip * 0.85);
          d.craterCage.setTime(t);
        }

        if (d.sigil) {
          d.sigil.setPos(d.cx, 0.06, d.cz);
          d.sigil.setScale(frameR * 2.0);
          d.sigil.setOpacity(0.55 + bloatU * 0.45);
          d.sigil.setTime(t * 1.8);
        }
      },
    });
  }

  // Preserve authoritative telegraph.js 260 px 500ms circle + router land() trigger
  return false;
}

function landEFeature(k, m, x, y) {
  if (!k.vfxPool) return;
  const cx = (fin(x) ? x : k.at(m).x) * S;
  const cz = (fin(y) ? y : k.at(m).y) * S;
  const rad = (m.r || m.radius || 260) * S;
  const isLite = !!k.lite;

  k.spawnEffect({
    dur: 0.93,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.14,
    sustainEnd: 0.38,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.cx = cx;
      d.cz = cz;
      d.rad = rad;
      d.fired = false;

      // Dark #0E2B16 gravitational singularity disc pulling inward
      d.singularity = ctx.mesh('vortex', 'singularityDisc', {
        outer: '#0E2B16',
        mid: '#7ED957',
        inner: '#7ED957',
        hot: '#F0FFE0',
        swirlTwist: 3.6,
        spinSpeed: 2.8,
        radialSpeed: -1.15,
        flowStrength: 0.18,
        innerFade: 0.06,
        outerFade: 0.96,
        hdrBoost: 2.1,
        additive: false,
      });

      // Collapsing wireframe backlog cage snapping violently inward
      d.snapCage = ctx.mesh('solid', 'cageFrame', {
        dark: '#0E2B16',
        mid: '#7ED957',
        core: '#F0FFE0',
        hdrBoost: 2.6,
        additive: false,
      });

      // Radial emerald shockwave ring
      d.waveRing = ctx.mesh('ribbon', 'polarRing', {
        dark: '#0E2B16',
        mid: '#7ED957',
        hot: '#F0FFE0',
        hdrBoost: 2.6,
        scrollSpeed: 3.4,
      });

      // Elastic inward pull streaks yanking into the bloated scope core
      d.pullStreaks = ctx.swarmInstanced('shard', {
        mode: 'suction',
        origin: { x: cx, y: 0.35, z: cz },
        count: isLite ? 12 : 22,
        delay: 0.0,
        life: 0.46,
        radius: rad,
        height: 0.75,
        speed: 3.2,
        scaleMin: 0.16,
        scaleMax: 0.34,
        aspectX: 0.7,
        aspectY: 2.1,
        aspectZ: 0.7,
        colorA: '#7ED957',
        colorB: '#F0FFE0',
        hdr: 2.35,
      });

      // Collapsing backlog tick-mark debris
      d.ticks = ctx.burstInstanced('box', {
        origin: { x: cx, y: 0.45, z: cz },
        spreadRadius: rad * 0.35,
        count: isLite ? 6 : 12,
        delay: 0.04,
        life: 0.68,
        speedMin: 1.2,
        speedMax: 3.6,
        upMin: 1.4,
        upMax: 3.4,
        gravity: 8.5,
        scaleMin: 0.09,
        scaleMax: 0.16,
        aspectX: 1.4,
        aspectY: 0.35,
        aspectZ: 0.55,
        colorA: '#F0FFE0',
        colorB: '#7ED957',
        hdr: 1.9,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.02) {
        d.fired = true;
        k.bloomPulse(0.48, 0.16);
        k.lightWorld(d.cx, 1.0, d.cz, 0x7ed957, 13, 0.24);
        k.shake(0.11);
        resetImpOpts(d.cx, 0.5, d.cz);
        _impOpts.shockwave = 0.55;
        _impOpts.shockDur = 0.28;
        _impOpts.blackHoleMass = 0.55;
        _impOpts.blackHoleRadius = 0.16;
        _impOpts.washA = '#7ed957';
        _impOpts.washB = '#f0ffe0';
        _impOpts.colorWash = 0.18;
        _impOpts.flash = 0.24;
        k.impactPost(_impOpts);
      }

      const snapU = easeOutExpo(remap(t, 0.0, 0.24));
      const fade = 1.0 - beats.aftermath;

      if (d.singularity) {
        d.singularity.setVisible(fade > 0.01);
        d.singularity.setPos(d.cx, 0.24, d.cz);
        const sR = d.rad * lerp(1.06, 0.52, snapU);
        d.singularity.setScale(sR, 1.0, sR);
        d.singularity.setOpacity(clamp01(beats.climax + beats.sustain * 0.9) * fade);
        d.singularity.setDissolve(beats.aftermath * 0.95);
        d.singularity.setHdr(lerp(1.4, 2.6, beats.climax));
        d.singularity.setTime(t);
      }

      if (d.snapCage) {
        const cOp = (1.0 - smoothstep(0.20, 0.52, t));
        d.snapCage.setVisible(cOp > 0.01);
        const cR = d.rad * lerp(1.45, 0.36, snapU);
        d.snapCage.setPos(d.cx, 0.04, d.cz);
        d.snapCage.setRot(0, -t * 4.5, 0);
        d.snapCage.setScale(cR, 1.15 - snapU * 0.45, cR);
        d.snapCage.setOpacity(cOp);
        d.snapCage.setDissolve(remap(t, 0.24, 0.52));
        d.snapCage.setHdr(lerp(1.5, 2.6, beats.climax));
        d.snapCage.setTime(t);
      }

      if (d.waveRing) {
        const wU = easeOutExpo(remap(t, 0.0, 0.32));
        const wOp = 1.0 - smoothstep(0.12, 0.36, t);
        d.waveRing.setVisible(wOp > 0.01);
        d.waveRing.setPos(d.cx, 0.10, d.cz);
        d.waveRing.setScale(d.rad * lerp(1.08, 0.22, wU), 1.0, d.rad * lerp(1.08, 0.22, wU));
        d.waveRing.setOpacity(wOp);
        d.waveRing.setHdr(lerp(1.5, 2.6, beats.climax));
        d.waveRing.setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 9. R (Main) — Merge Conflict (Fault-Line Rupture, Opposing Red/Green Code Walls + 1.5s Stun)
// ---------------------------------------------------------------------------
function castRMain(k, m, fxX, fxY) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  const tid = m.tid || m.to || m.id || null;
  resolveSimOrigin(k, m, _simA);
  resolveSimTarget(k, m, _simB, fxX, fxY);
  const ox = _simA.x * S;
  const oz = _simA.y * S;
  const tx = _simB.x * S;
  const tz = _simB.y * S;
  const dx = tx - ox;
  const dz = tz - oz;
  const dist = Math.max(0.2, Math.hypot(dx, dz));
  const nx = dx / dist;
  const nz = dz / dist;
  // Perpendicular wall-clash axis flanking target at +/-1.60 units
  const perpX = -nz;
  const perpZ = nx;
  const axisAng = Math.atan2(nz, nx);
  const wallRotY = Math.atan2(nx, nz);
  const stunSec = Math.max(0.8, (m.ms || 1500) / 1000);
  const isLite = !!k.lite;
  const chevCount = isLite ? 8 : 12;

  k.recoil(sid, 'r', -0.55);
  k.pulseRim(sid, 0xff575e, 1.8, 0.35);

  k.spawnEffect({
    dur: 0.095 + stunSec + 0.80,
    holdStart: 0.0,
    holdEnd: 0.095,
    climaxEnd: 0.24,
    sustainEnd: 0.095 + stunSec,
    hdrPeak: 3.1,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.tid = tid;
      d.tx = tx;
      d.tz = tz;
      d.perpX = perpX;
      d.perpZ = perpZ;
      d.axisAng = axisAng;
      d.wallRotY = wallRotY;
      d.stunEnd = 0.095 + stunSec;
      d.fired = false;

      // Left opposing `<<<<<<< HEAD` crimson code-slab wall
      d.wallRed = ctx.mesh('solid', 'faultSlab', {
        dark: '#331020',
        mid: '#FF575E',
        core: '#FFFFFF',
        hdrBoost: 3.1,
        additive: false,
      });

      // Right opposing `>>>>>>> branch` emerald code-slab wall
      d.wallGreen = ctx.mesh('solid', 'faultSlab', {
        dark: '#0F2E18',
        mid: '#39FF9A',
        core: '#FFFFFF',
        hdrBoost: 2.9,
        additive: false,
      });

      // Jagged ground fissure seam
      d.fissure = ctx.mesh('vortex', 'polarRing', {
        outer: '#331020',
        mid: '#FF575E',
        inner: '#39FF9A',
        hot: '#FFFFFF',
        swirlTwist: 1.8,
        spinSpeed: 1.2,
        radialSpeed: 0.25,
        flowStrength: 0.18,
        innerFade: 0.06,
        outerFade: 0.96,
        hdrBoost: 2.2,
        additive: false,
      });

      // Twin opposing fault rails lock-on telegraph
      d.railSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FF575E',
        secondary: '#39FF9A',
        core: '#FFFFFF',
      });
      if (d.railSigil) d.railSigil.setRot(-HALF_PI, 0, 0);

      // Interlocking `<<<<<<< / >>>>>>>` conflict chevrons around target chest for full 1500ms stun
      d.chevrons = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: chevCount,
        life: 0.095 + stunSec + 0.80,
        colorA: '#FF575E',
        colorB: '#39FF9A',
        hdr: 2.4,
      });

      // Shattered conflict slab sparks on clash
      d.shards = ctx.burstInstanced('shard', {
        origin: { x: tx, y: 0.85, z: tz },
        count: isLite ? 8 : 16,
        delay: 0.095,
        life: 0.65,
        speedMin: 2.6,
        speedMax: 7.2,
        upMin: 1.6,
        upMax: 4.8,
        gravity: 9.8,
        scaleMin: 0.14,
        scaleMax: 0.30,
        colorA: '#FF575E',
        colorB: '#39FF9A',
        hdr: 2.5,
      });

      // Cooling charred syntax ash smoke
      d.ash = ctx.mesh('smoke', 'plane', {
        shadow: '#331020',
        lit: '#FF575E',
        softRange: 0.85,
      });
      if (d.ash) d.ash.setRot(-HALF_PI, 0, 0);
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.tid != null && typeof k.pos === 'function') {
        const tp = k.pos(d.tid);
        if (tp && fin(tp.x, tp.y)) {
          d.tx = tp.x * S;
          d.tz = tp.y * S;
        }
      }

      if (!d.fired && t >= 0.095) {
        d.fired = true;
        k.bloomPulse(0.55, 0.25);
        k.lightWorld(d.tx, 1.2, d.tz, 0xff575e, 22, 0.36);
        k.shake(0.22);
        resetImpOpts(d.tx, 0.8, d.tz);
        _impOpts.shockwave = 0.78;
        _impOpts.shockDur = 0.34;
        _impOpts.impactFrame = 0.85;
        _impOpts.impactMode = 1;
        _impOpts.impactAngle = d.axisAng;
        _impOpts.impactDur = 0.075;
        _impOpts.chroma = 0.024;
        _impOpts.washA = '#ff575e';
        _impOpts.washB = '#39ff9a';
        _impOpts.colorWash = 0.28;
        _impOpts.flash = 0.38;
        k.impactPost(_impOpts);

        // Emerald heal siphon flowing back into Patch's chest
        spawnHealSiphon(k, d.sid, d.tx / S, d.tz / S, 1.25);
      }

      // Poised at +/-1.60 during 95ms hold, then slamming together to +/-0.42 clamp
      const slamU = easeOutExpo(remap(t, 0.095, 0.175));
      const tremor = t >= 0.175 && t < d.stunEnd ? Math.sin(t * 42.0) * 0.035 : 0;
      const offset = (t < 0.095 ? 1.60 - beats.holdDip * 0.12 : lerp(1.60, 0.42, slamU)) + tremor;
      const fade = 1.0 - beats.aftermath;

      if (d.wallRed) {
        d.wallRed.setVisible(fade > 0.01);
        d.wallRed.setPos(
          d.tx - d.perpX * offset - Math.cos(d.axisAng) * 1.15,
          0.02,
          d.tz - d.perpZ * offset - Math.sin(d.axisAng) * 1.15,
        );
        d.wallRed.setRot(0, d.wallRotY, t < 0.095 ? 0.28 : 0.14);
        d.wallRed.setScale(1.35, 2.35, 2.30);
        d.wallRed.setOpacity(clamp01(0.45 + slamU * 0.55) * fade);
        d.wallRed.setDissolve(beats.aftermath * 0.95);
        d.wallRed.setHdr(lerp(1.4, 3.1, beats.climax));
        d.wallRed.setTime(t);
      }

      if (d.wallGreen) {
        d.wallGreen.setVisible(fade > 0.01);
        d.wallGreen.setPos(
          d.tx + d.perpX * offset - Math.cos(d.axisAng) * 1.15,
          0.02,
          d.tz + d.perpZ * offset - Math.sin(d.axisAng) * 1.15,
        );
        d.wallGreen.setRot(0, d.wallRotY, t < 0.095 ? -0.28 : -0.14);
        d.wallGreen.setScale(1.35, 2.35, 2.30);
        d.wallGreen.setOpacity(clamp01(0.45 + slamU * 0.55) * fade);
        d.wallGreen.setDissolve(beats.aftermath * 0.95);
        d.wallGreen.setHdr(lerp(1.4, 2.9, beats.climax));
        d.wallGreen.setTime(t);
      }

      if (d.fissure) {
        const fOp = clamp01(beats.climax + beats.sustain * 0.85) * fade;
        d.fissure.setVisible(t >= 0.09 && fOp > 0.01);
        d.fissure.setPos(d.tx, 0.07, d.tz);
        d.fissure.setScale(1.65 + beats.climax * 0.45, 1.0, 1.65 + beats.climax * 0.45);
        d.fissure.setOpacity(fOp);
        d.fissure.setDissolve(beats.aftermath * 0.95);
        d.fissure.setHdr(lerp(1.4, 3.0, beats.climax));
        d.fissure.setTime(t);
      }

      if (d.railSigil) {
        const rOp = clamp01(beats.telegraph * 1.1 + beats.climax * 0.9) * (1.0 - smoothstep(0.25, 0.65, t));
        d.railSigil.setVisible(rOp > 0.01);
        d.railSigil.setPos(d.tx, 0.08, d.tz);
        d.railSigil.setScale(2.4 - slamU * 0.55);
        d.railSigil.setOpacity(rOp);
        d.railSigil.setTime(t * 2.5);
      }

      if (d.chevrons) {
        const cnt = d.chevrons.count;
        const cFade = t >= 0.09 ? fade : beats.anticipation * 0.6;
        for (let i = 0; i < cnt; i += 1) {
          const isLeft = (i & 1) === 0;
          const rank = Math.floor(i / 2);
          const sideSign = isLeft ? -1 : 1;
          const spreadR = (0.58 + rank * 0.16) * (t < 0.095 ? 1.45 : 1.0) + beats.aftermath * 0.65;
          const yOff = 0.65 + (rank % 3) * 0.34 + Math.sin(t * 6.0 + i) * 0.05;
          const px = d.tx + d.perpX * sideSign * spreadR;
          const pz = d.tz + d.perpZ * sideSign * spreadR;
          const sz = (0.20 + beats.climax * 0.08) * cFade;
          const tiltZ = sideSign * 0.78;
          d.chevrons.setInstance(
            i, px, yOff, pz,
            0.25, d.wallRotY, tiltZ,
            sz * 1.2, sz * 1.6, sz * 0.7,
            beats.climax > 0.55 ? 0xffffff : (isLeft ? 0xff575e : 0x39ff9a),
            1.6 + beats.climax * 1.4,
          );
        }
      }

      if (d.ash) {
        const aOp = smoothstep(d.stunEnd - 0.15, d.stunEnd + 0.15, t) * (1.0 - smoothstep(d.stunEnd + 0.35, d.stunEnd + 0.80, t));
        d.ash.setVisible(aOp > 0.01);
        d.ash.setPos(d.tx, 0.18 + beats.aftermath * 0.55, d.tz);
        d.ash.setScale(1.8 + beats.aftermath * 1.1, 1.8 + beats.aftermath * 1.1, 1.0);
        d.ash.setOpacity(aOp * 0.65);
        d.ash.setDissolve(beats.aftermath * 0.85);
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 10. R (Hotfix) — Force Push (Architectural Drop `--force` Piston + Execute Scaling)
// ---------------------------------------------------------------------------
function castRHotfix(k, m, fxX, fxY) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  const tid = m.tid || m.to || m.id || null;
  resolveSimOrigin(k, m, _simA);
  resolveSimTarget(k, m, _simB, fxX, fxY);
  const ox = _simA.x * S;
  const oz = _simA.y * S;
  const tx = _simB.x * S;
  const tz = _simB.y * S;
  const dx = tx - ox;
  const dz = tz - oz;
  const dist = Math.max(0.2, Math.hypot(dx, dz));
  const nx = dx / dist;
  const nz = dz / dist;
  const pushAng = Math.atan2(nz, nx);
  const pushRotY = Math.atan2(nx, nz);

  // Authoritative missing-HP execute scaling (scales debris 12->24 & shockwave 1.0x->1.45x)
  const tgtEnt = tid != null && typeof k.ent === 'function' ? k.ent(tid) : null;
  let missingRatio = 0.35;
  if (fin(m.missingHpPct)) {
    missingRatio = clamp01(m.missingHpPct);
  } else if (tgtEnt && fin(tgtEnt.hp, tgtEnt.maxHp) && tgtEnt.maxHp > 0) {
    missingRatio = clamp01(1.0 - tgtEnt.hp / tgtEnt.maxHp);
  }
  const isExecute = missingRatio >= 0.60; // Target HP <= 40%
  const execScale = lerp(1.0, 1.45, missingRatio);
  const isLite = !!k.lite;
  const debrisCount = Math.round(lerp(isLite ? 8 : 12, isLite ? 14 : 24, missingRatio));
  const sparkCount = Math.round(lerp(isLite ? 10 : 16, isLite ? 16 : 28, missingRatio));

  k.recoil(sid, 'r', -0.60);
  k.pulseRim(sid, 0xff1f44, 2.0, 0.35);

  k.spawnEffect({
    dur: 1.50,
    holdStart: 0.015,
    holdEnd: 0.10,
    climaxEnd: 0.26,
    sustainEnd: 0.60,
    hdrPeak: 3.2,
    onInit(ctx) {
      const d = ctx.data;
      d.tid = tid;
      d.tx = tx;
      d.tz = tz;
      d.nx = nx;
      d.nz = nz;
      d.pushAng = pushAng;
      d.pushRotY = pushRotY;
      d.execScale = execScale;
      d.isExecute = isExecute;
      d.fired = false;

      // Colossal crimson `--force` hydraulic piston monolith
      d.piston = ctx.mesh('solid', 'dropMonolith', {
        dark: '#3D0610',
        mid: '#FF1F44',
        core: '#FFFFFF',
        hdrBoost: 3.2,
        additive: false,
      });

      // Industrial hydraulic hazard rail frame
      d.frame = ctx.mesh('solid', 'cageFrame', {
        dark: '#3D0610',
        mid: '#FF1F44',
        core: '#FFFFFF',
        hdrBoost: 2.5,
        additive: false,
      });

      // Sharp crimson terminal override target stamp at feet
      d.stamp = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FF1F44',
        secondary: '#3D0610',
        core: '#FFFFFF',
      });
      if (d.stamp) d.stamp.setRot(-HALF_PI, 0, 0);

      // Deep scorched override crater + radial shockwave disc
      d.crater = ctx.mesh('vortex', 'polarRing', {
        outer: '#3D0610',
        mid: '#FF1F44',
        inner: '#FF575E',
        hot: '#FFFFFF',
        swirlTwist: 1.6,
        spinSpeed: 2.2,
        radialSpeed: 0.85,
        flowStrength: 0.2,
        innerFade: 0.05,
        outerFade: 0.96,
        hdrBoost: 2.6,
        additive: false,
      });

      // Scorching exhaust vent smoke plumes
      d.ventA = ctx.mesh('smoke', 'plane', {
        shadow: '#3D0610',
        lit: '#FF1F44',
        softRange: 0.85,
      });
      if (d.ventA) d.ventA.setRot(-HALF_PI, 0, 0);

      d.ventB = ctx.mesh('smoke', 'plane', {
        shadow: '#3D0610',
        lit: '#FF1F44',
        softRange: 0.85,
      });
      if (d.ventB) d.ventB.setRot(-HALF_PI, 0, 0);

      // Inward vent compression sparks during 100ms silence hold
      d.ventPull = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: { x: tx, y: 2.8, z: tz },
        count: isLite ? 6 : 12,
        delay: 0.0,
        life: 0.11,
        radius: 1.8 * execScale,
        height: 1.2,
        speed: 4.5,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: '#FF1F44',
        colorB: '#FFFFFF',
        hdr: 2.8,
      });

      // Radial shattered code-block slabs (12 -> 24 scaled by missing HP)
      d.debris = ctx.burstInstanced('debris', {
        origin: { x: tx, y: 0.45, z: tz },
        spreadRadius: 0.45,
        count: debrisCount,
        delay: 0.10,
        life: 0.95,
        speedMin: 2.8 * execScale,
        speedMax: 7.4 * execScale,
        upMin: 2.4,
        upMax: 6.2,
        gravity: 11.5,
        floorClamp: true,
        scaleMin: 0.16,
        scaleMax: 0.34,
        colorA: '#FF1F44',
        colorB: '#3D0610',
        hdr: 2.1,
      });

      // Execute hot white-crimson burst sparks
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: tx, y: 0.65, z: tz },
        count: sparkCount,
        delay: 0.10,
        life: 0.62,
        speedMin: 3.4 * execScale,
        speedMax: 8.8 * execScale,
        upMin: 1.4,
        upMax: 5.2,
        gravity: 5.0,
        scaleMin: 0.14,
        scaleMax: 0.32,
        colorA: '#FFFFFF',
        colorB: '#FF1F44',
        hdr: 3.1,
      });

      // Rising crimson override embers in Beat 5
      d.embers = ctx.burstInstanced('box', {
        origin: { x: tx, y: 0.25, z: tz },
        spreadRadius: 1.25 * execScale,
        count: isLite ? 6 : 12,
        delay: 0.42,
        life: 1.02,
        speedMin: 0.3,
        speedMax: 1.2,
        upMin: 1.1,
        upMax: 2.6,
        drag: 1.2,
        gravity: -1.4,
        floorClamp: false,
        scaleMin: 0.08,
        scaleMax: 0.14,
        colorA: '#FF1F44',
        colorB: '#FFFFFF',
        hdr: 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.tid != null && t < 0.10 && typeof k.pos === 'function') {
        const tp = k.pos(d.tid);
        if (tp && fin(tp.x, tp.y)) {
          d.tx = tp.x * S;
          d.tz = tp.y * S;
        }
      }

      if (!d.fired && t >= 0.10) {
        d.fired = true;
        k.bloomPulse(0.55, 0.26);
        k.lightWorld(d.tx, 1.3, d.tz, 0xff1f44, 24, 0.40);
        k.shake(0.24 * d.execScale);
        resetImpOpts(d.tx, 0.7, d.tz);
        _impOpts.shockwave = 0.72 * d.execScale;
        _impOpts.shockDur = 0.36;
        _impOpts.impactFrame = d.isExecute ? 0.98 : 0.78;
        _impOpts.impactMode = 4;
        _impOpts.impactAngle = d.pushAng;
        _impOpts.impactDur = 0.08;
        _impOpts.chroma = 0.028 * d.execScale;
        _impOpts.heatHaze = 0.55;
        _impOpts.washA = '#ff1f44';
        _impOpts.washB = '#ffffff';
        _impOpts.colorWash = 0.30;
        _impOpts.flash = 0.42;
        k.impactPost(_impOpts);
      }

      const slamU = easeOutExpo(remap(t, 0.10, 0.18));
      const fade = 1.0 - beats.aftermath;

      if (d.piston) {
        const pY = t < 0.10
          ? 4.6 + beats.holdDip * 0.28
          : lerp(4.6, 0.0, slamU) + beats.aftermath * 1.85;
        const backOff = t < 0.10 ? 0.65 : lerp(0.65, 0.0, slamU);
        d.piston.setVisible(fade > 0.01);
        d.piston.setPos(d.tx - d.nx * backOff, pY, d.tz - d.nz * backOff);
        d.piston.setRot(0.14 * (1.0 - slamU), d.pushRotY, 0);
        d.piston.setScale(1.35 * d.execScale, 2.25 * d.execScale, 1.35 * d.execScale);
        d.piston.setOpacity(clamp01(0.55 + slamU * 0.45) * fade);
        d.piston.setDissolve(beats.aftermath * 0.95);
        d.piston.setHdr(lerp(1.4, 3.2, beats.climax));
        d.piston.setTime(t);
      }

      if (d.frame) {
        const fOp = clamp01(beats.anticipation + beats.climax + beats.sustain * 0.75) * fade;
        d.frame.setVisible(fOp > 0.01);
        d.frame.setPos(d.tx, 0.04, d.tz);
        d.frame.setRot(0, d.pushRotY, 0);
        const fScl = 1.65 * d.execScale * (t < 0.10 ? 1.15 - beats.holdDip * 0.18 : 1.0);
        d.frame.setScale(fScl, 3.1 * d.execScale, fScl);
        d.frame.setOpacity(fOp * 0.82);
        d.frame.setDissolve(beats.aftermath);
        d.frame.setHdr(lerp(1.3, 2.8, beats.climax));
        d.frame.setTime(t);
      }

      if (d.stamp) {
        const stOp = clamp01(beats.telegraph * (d.isExecute ? 1.35 : 1.0) + beats.climax + beats.sustain * 0.7) * fade;
        d.stamp.setVisible(stOp > 0.01);
        d.stamp.setPos(d.tx, 0.08, d.tz);
        d.stamp.setScale((d.isExecute ? 2.55 : 1.95) * d.execScale);
        d.stamp.setOpacity(stOp);
        d.stamp.setTime(t * 2.4);
      }

      if (d.crater) {
        const cOp = clamp01(beats.climax * 1.2 + beats.sustain * 0.9) * fade;
        d.crater.setVisible(t >= 0.095 && cOp > 0.01);
        d.crater.setPos(d.tx, 0.06, d.tz);
        const cR = 1.95 * d.execScale * (0.55 + 0.45 * slamU);
        d.crater.setScale(cR, 1.0, cR);
        d.crater.setOpacity(cOp);
        d.crater.setDissolve(beats.aftermath * 0.92);
        d.crater.setHdr(lerp(1.5, 3.2, beats.climax));
        d.crater.setTime(t);
      }

      const ventU = easeOutCubic(remap(t, 0.10, 0.55));
      const ventOp = t >= 0.10 ? (1.0 - smoothstep(0.28, 0.95, t)) : 0;
      if (d.ventA) {
        d.ventA.setVisible(ventOp > 0.01);
        d.ventA.setPos(d.tx + d.nx * (0.45 + ventU * 1.35), 0.18 + ventU * 0.45, d.tz + d.nz * (0.45 + ventU * 1.35));
        d.ventA.setScale(1.1 + ventU * 1.4 * d.execScale, 1.1 + ventU * 1.4 * d.execScale, 1.0);
        d.ventA.setOpacity(ventOp * 0.65);
        d.ventA.setDissolve(remap(t, 0.35, 0.95));
      }
      if (d.ventB) {
        d.ventB.setVisible(ventOp > 0.01);
        d.ventB.setPos(d.tx - d.nx * (0.45 + ventU * 1.35), 0.18 + ventU * 0.45, d.tz - d.nz * (0.45 + ventU * 1.35));
        d.ventB.setScale(1.1 + ventU * 1.4 * d.execScale, 1.1 + ventU * 1.4 * d.execScale, 1.0);
        d.ventB.setOpacity(ventOp * 0.65);
        d.ventB.setDissolve(remap(t, 0.35, 0.95));
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 11. R (Feature) — Release (Cresting Wave 800 px Emerald Team Release + 5s Ally Buffs)
// ---------------------------------------------------------------------------
function spawnAllyReleaseBuff(k, allyId, buffSec, delaySec) {
  if (!k.vfxPool || allyId == null) return;
  const prev = activeAllyShields.get(allyId);
  if (prev) prev.stop();
  const isLite = !!k.lite;

  // 1) Upward rocket-launch vapor pillar (0.95s burst on wave touch)
  k.spawnEffect({
    dur: delaySec + 0.95,
    holdStart: delaySec,
    holdEnd: delaySec + 0.04,
    climaxEnd: delaySec + 0.18,
    sustainEnd: delaySec + 0.55,
    hdrPeak: 2.7,
    onInit(ctx) {
      const d = ctx.data;
      d.id = allyId;
      d.delaySec = delaySec;

      d.pillar = ctx.mesh('beam', 'beam', {
        dark: '#0D301C',
        mid: '#7ED957',
        core: '#FFFFFF',
        hdrBoost: 2.7,
        scrollSpeed: 4.2,
      });

      d.vapor = ctx.mesh('smoke', 'plane', {
        shadow: '#0D301C',
        lit: '#7ED957',
        softRange: 0.9,
      });
      if (d.vapor) d.vapor.setRot(-HALF_PI, 0, 0);
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const lt = t - d.delaySec;
      if (lt < 0) {
        if (d.pillar) d.pillar.setVisible(false);
        if (d.vapor) d.vapor.setVisible(false);
        return;
      }
      k.socketPos(d.id, 'feet', _v0);
      const u = clamp01(lt / 0.95);
      const op = smoothstep(0.0, 0.10, u) * (1.0 - smoothstep(0.45, 1.0, u));

      if (d.pillar) {
        d.pillar.setVisible(op > 0.01);
        d.pillar.setPos(_v0.x, _v0.y, _v0.z);
        d.pillar.setRot(-HALF_PI, 0, 0); // Point +Z beam straight UP (+Y)
        d.pillar.setScale(1.65 * (1.0 - u * 0.35), 1.65 * (1.0 - u * 0.35), 2.8 + easeOutExpo(u) * 2.4);
        d.pillar.setProgress(easeOutExpo(remap(lt, 0, 0.24)));
        d.pillar.setOpacity(op * 0.92);
        d.pillar.setDissolve(smoothstep(0.45, 1.0, u));
        d.pillar.setTime(t);
      }

      if (d.vapor) {
        d.vapor.setVisible(op > 0.01);
        d.vapor.setPos(_v0.x, _v0.y + 0.14 + u * 0.85, _v0.z);
        d.vapor.setScale(1.1 + u * 1.4, 1.1 + u * 1.4, 1.0);
        d.vapor.setOpacity(op * 0.65);
        d.vapor.setDissolve(smoothstep(0.4, 1.0, u));
      }
    },
  });

  // 2) Crisp translucent emerald shield collar + `+20% AD` weapon edge streaks (5000ms)
  const shieldHandle = k.spawnEffect({
    dur: delaySec + buffSec,
    holdStart: delaySec,
    holdEnd: delaySec + 0.05,
    climaxEnd: delaySec + 0.22,
    sustainEnd: delaySec + buffSec - 0.45,
    hdrPeak: 2.3,
    onInit(ctx) {
      const d = ctx.data;
      d.id = allyId;
      d.delaySec = delaySec;
      d.buffSec = buffSec;
      d.dome = !isLite
        ? ctx.mesh('dome', 'domeHalf', {
          base: '#0D301C',
          rim: '#7ED957',
          hot: '#FFFFFF',
          fresnelPower: 2.5,
          hdrBoost: 1.9,
        })
        : null;
      d.weaponGlint = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: isLite ? 2 : 4,
        life: delaySec + buffSec,
        colorA: '#7ED957',
        colorB: '#FFFFFF',
        hdr: 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const lt = t - d.delaySec;
      if (lt < 0) {
        if (d.dome) d.dome.setVisible(false);
        return;
      }
      const fade = smoothstep(0.0, 0.14, lt) * (1.0 - smoothstep(d.buffSec - 0.45, d.buffSec, lt));

      if (d.dome) {
        k.socketPos(d.id, 'feet', _v0);
        d.dome.setVisible(fade > 0.01);
        d.dome.setPos(_v0.x, _v0.y + 0.02, _v0.z);
        const pulse = 1.0 + 0.04 * Math.sin(lt * 5.0);
        d.dome.setScale(0.95 * pulse, 1.35 * pulse, 0.95 * pulse);
        d.dome.setOpacity(fade * 0.62);
        d.dome.setDissolve(smoothstep(d.buffSec - 0.45, d.buffSec, lt));
        d.dome.setTime(t);
      }

      if (d.weaponGlint) {
        k.socketPos(d.id, 'weapon_tip', _v1);
        const cnt = d.weaponGlint.count;
        for (let i = 0; i < cnt; i += 1) {
          const a = lt * 5.6 + i * (TWO_PI / cnt);
          const r = 0.11 + 0.04 * Math.sin(lt * 7.0 + i);
          const sz = (0.14 + 0.04 * Math.sin(lt * 9.0 + i)) * fade;
          d.weaponGlint.setInstance(
            i,
            _v1.x + Math.cos(a) * r,
            _v1.y + Math.sin(a * 1.4) * 0.07,
            _v1.z + Math.sin(a) * r,
            0, 0, 0,
            sz, sz, sz,
            i === 0 ? 0xffffff : 0x7ed957,
            1.95,
          );
        }
      }
    },
    onDispose() {
      if (activeAllyShields.get(allyId) === shieldHandle) activeAllyShields.delete(allyId);
    },
  });

  if (shieldHandle) {
    capMap(activeAllyShields, 16);
    activeAllyShields.set(allyId, shieldHandle);
  }
}

function castRFeature(k, m) {
  if (!k.vfxPool) return true;
  const sid = m.sid;
  const buffSec = Math.max(1.0, (m.ms || m.duration || 5000) / 1000);

  // If this is a per-ally follow-up buff/heal message from Release, apply ally pillar + 5s shield only
  if ((m.k === 'buff' || m.k === 'heal') && m.id != null && m.id !== sid) {
    spawnAllyReleaseBuff(k, m.id, buffSec, 0.08);
    return true;
  }

  const tNow = nowMs();
  const prevMs = lastReleaseMs.get(sid) || 0;
  if (m.k === 'buff' && tNow - prevMs < 250) {
    return true;
  }
  capMap(lastReleaseMs, 16);
  lastReleaseMs.set(sid, tNow);

  const p = k.me(m);
  const cx = p.x * S;
  const cz = p.y * S;
  const rad = (m.r || m.radius || 800) * S;
  const isLite = !!k.lite;
  const crestCount = isLite ? 2 : 4;

  k.recoil(sid, 'r', 0.50);
  k.pulseRim(sid, 0x7ed957, 1.7, 0.35);

  // Crisp 800 px emerald version-tag perimeter ripple via authoritative telegraph.js
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: p.x,
      y: p.y,
      mode: 0,
      a: rad,
      ext: rad * 1.05,
      color: 0x7ed957,
      delay: 0.085,
    });
  }

  k.spawnEffect({
    dur: 1.65,
    holdStart: 0.0,
    holdEnd: 0.085,
    climaxEnd: 0.24,
    sustainEnd: 0.80,
    hdrPeak: 2.9,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.cx = cx;
      d.cz = cz;
      d.rad = rad;
      d.crestCount = crestCount;
      d.fired = false;

      // Launch countdown hex sigil at feet
      d.countdown = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: '#7ED957',
        secondary: '#0D301C',
        core: '#FFFFFF',
      });
      if (d.countdown) d.countdown.setRot(-HALF_PI, 0, 0);

      // Head release banner ignition flare
      d.banner = ctx.mesh('beam', 'beam', {
        dark: '#0D301C',
        mid: '#7ED957',
        core: '#FFFFFF',
        hdrBoost: 2.9,
        scrollSpeed: 4.0,
      });

      // Rolling emerald-white cresting floor wave (2-phase curl flowmap foam)
      d.waveDisc = ctx.mesh('vortex', 'polarRing', {
        outer: '#0D301C',
        mid: '#7ED957',
        inner: '#B8FFE0',
        hot: '#FFFFFF',
        swirlTwist: 1.1,
        spinSpeed: 1.4,
        radialSpeed: 1.1,
        flowStrength: 0.18,
        innerFade: 0.52,
        outerFade: 0.98,
        hdrBoost: 2.4,
        additive: false,
      });

      // Sculpted 3D cresting wave fronts rolling outward symmetrically
      for (let i = 0; i < crestCount; i += 1) {
        d[W_KEYS[i]] = ctx.mesh('solid', 'waveCrest', {
          dark: '#0D301C',
          mid: '#7ED957',
          core: '#FFFFFF',
          hdrBoost: 2.9,
          additive: false,
        });
      }

      // Shipping-crate confetti wave tiles
      d.confetti = ctx.burstInstanced('box', {
        origin: { x: cx, y: 0.75, z: cz },
        spreadRadius: 1.8,
        count: isLite ? 14 : 28,
        delay: 0.085,
        life: 1.45,
        speedMin: 3.2,
        speedMax: 9.2,
        upMin: 2.4,
        upMax: 5.8,
        drag: 1.4,
        gravity: 6.2,
        floorClamp: true,
        scaleMin: 0.12,
        scaleMax: 0.24,
        aspectX: 1.25,
        aspectY: 0.42,
        aspectZ: 1.0,
        colorA: '#7ED957',
        colorB: '#FFFFFF',
        hdr: 2.25,
      });

      // Drifting green version-tag sparkles
      d.sparkles = ctx.burstInstanced('glint', {
        origin: { x: cx, y: 0.95, z: cz },
        spreadRadius: 3.4,
        count: isLite ? 12 : 24,
        delay: 0.14,
        life: 1.42,
        speedMin: 1.6,
        speedMax: 5.2,
        upMin: 1.2,
        upMax: 3.6,
        drag: 1.6,
        gravity: 1.4,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: '#FFFFFF',
        colorB: '#7ED957',
        hdr: 2.6,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.fired && t >= 0.085) {
        d.fired = true;
        k.bloomPulse(0.52, 0.22);
        k.lightWorld(d.cx, 1.4, d.cz, 0x7ed957, 18, 0.34);
        k.shake(0.15);
        resetImpOpts(d.cx, 0.7, d.cz);
        _impOpts.shockwave = 0.68;
        _impOpts.shockDur = 0.42;
        _impOpts.washA = '#7ed957';
        _impOpts.washB = '#ffffff';
        _impOpts.colorWash = 0.22;
        _impOpts.flash = 0.30;
        k.impactPost(_impOpts);
      }

      const waveU = easeOutCubic(remap(t, 0.085, 0.78));
      const curR = lerp(0.75, d.rad, waveU);
      const fade = 1.0 - beats.aftermath;

      if (d.countdown) {
        const cOp = clamp01(beats.anticipation + beats.telegraph + beats.climax * 0.9) * (1.0 - smoothstep(0.24, 0.55, t));
        d.countdown.setVisible(cOp > 0.01);
        d.countdown.setPos(d.cx, 0.08, d.cz);
        d.countdown.setScale(1.4 + beats.anticipation * 0.8 + beats.climax * 1.4);
        d.countdown.setOpacity(cOp);
        d.countdown.setTime(t * 2.6);
      }

      if (d.banner) {
        const bOp = clamp01(beats.anticipation * 0.7 + beats.climax * 1.2) * (1.0 - smoothstep(0.22, 0.58, t));
        d.banner.setVisible(bOp > 0.01);
        k.socketPos(d.sid, 'head', _v0);
        d.banner.setPos(_v0.x, _v0.y, _v0.z);
        d.banner.setRot(-HALF_PI, 0, 0);
        d.banner.setScale(1.25 + beats.climax * 0.75, 1.25 + beats.climax * 0.75, 2.2 + beats.climax * 2.6);
        d.banner.setProgress(easeOutExpo(remap(t, 0.0, 0.16)));
        d.banner.setOpacity(bOp);
        d.banner.setDissolve(smoothstep(0.24, 0.58, t));
        d.banner.setTime(t);
      }

      if (d.waveDisc) {
        const wOp = clamp01(beats.climax + beats.sustain) * fade;
        d.waveDisc.setVisible(t >= 0.08 && wOp > 0.01);
        d.waveDisc.setPos(d.cx, 0.09, d.cz);
        d.waveDisc.setScale(curR, 1.0, curR);
        d.waveDisc.setOpacity(wOp * 0.88);
        d.waveDisc.setDissolve(beats.aftermath * 0.95);
        d.waveDisc.setHdr(lerp(1.5, 2.9, beats.climax));
        d.waveDisc.setTime(t);
      }

      const crestFade = clamp01(beats.climax + beats.sustain) * (1.0 - smoothstep(0.62, 1.15, t));
      for (let i = 0; i < d.crestCount; i += 1) {
        const crest = d[W_KEYS[i]];
        if (!crest) continue;
        crest.setVisible(t >= 0.085 && crestFade > 0.01);
        if (t >= 0.085 && crestFade > 0.01) {
          const dirA = (i / d.crestCount) * TWO_PI + 0.35;
          const distOut = curR * 0.82;
          crest.setPos(d.cx + Math.sin(dirA) * distOut, 0.02, d.cz + Math.cos(dirA) * distOut);
          crest.setRot(0, dirA, 0);
          const wSpan = 1.25 + waveU * 2.4;
          const wH = (1.15 + beats.climax * 0.45) * (1.0 - waveU * 0.35);
          crest.setScale(wSpan, wH, 1.15 + waveU * 0.55);
          crest.setOpacity(crestFade * 0.86);
          crest.setDissolve(smoothstep(0.58, 1.12, t));
          crest.setHdr(lerp(1.5, 2.9, beats.climax));
          crest.setTime(t);
        }
      }
    },
  });

  // Trigger rocket-launch vapor pillar + 5000ms emerald shield & +20% AD glow on Patch and any listed allies in range
  spawnAllyReleaseBuff(k, sid, buffSec, 0.085);
  const allyIds = Array.isArray(m.allies) ? m.allies : (Array.isArray(m.ids) ? m.ids : null);
  if (allyIds) {
    for (let i = 0; i < allyIds.length; i += 1) {
      const aid = allyIds[i];
      if (aid == null || aid === sid) continue;
      const ap = typeof k.pos === 'function' ? k.pos(aid) : null;
      const distSim = ap && fin(ap.x, ap.y) ? Math.hypot(ap.x - p.x, ap.y - p.y) : 0;
      const travelDelay = 0.085 + clamp01(distSim / Math.max(1, rad / S)) * 0.52;
      spawnAllyReleaseBuff(k, aid, buffSec, travelDelay);
    }
  }

  return true;
}

// ---------------------------------------------------------------------------
// Exported Champion Skill Contract (`dev`)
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
    topology: 'Angular Cone',
    topologyByStance: {
      main: 'Angular Cone',
      hotfix: 'Linear Rail',
      feature: 'Spline Tendrils',
    },
    cast(k, m) {
      if (m.k === 'heal') {
        const p = k.at(m);
        spawnHealSiphon(k, m.sid, p.x, p.y, 1.0);
        return true;
      }
      const stance = resolveQStance(k, m);
      if (stance === 'hotfix') return castQHotfix(k, m);
      if (stance === 'feature') return castQFeature(k, m);
      return castQMain(k, m);
    },
    land(k, m, x, y) {
      const stance = resolveQStance(k, m);
      if (stance === 'main') {
        landQMain(k, m, x, y);
      }
    },
  },

  w: {
    upgraded: true,
    topology: 'Orthogonal Cage',
    cast(k, m) {
      return castWCheckout(k, m);
    },
  },

  e: {
    upgraded: true,
    topology: 'Spline Tendrils',
    topologyByStance: {
      main: 'Spline Tendrils',
      hotfix: 'Flocking Swarm',
      feature: 'Gravitational Singularity',
    },
    cast(k, m) {
      const stance = resolveEStance(k, m);
      if (stance === 'hotfix') return castEHotfix(k, m);
      if (stance === 'feature') return castEFeature(k, m);
      return castEMain(k, m);
    },
    land(k, m, x, y) {
      const stance = resolveEStance(k, m);
      if (stance === 'feature') {
        landEFeature(k, m, x, y);
      }
    },
  },

  r: {
    upgraded: true,
    topology: 'Fault-Line Rupture',
    topologyByStance: {
      main: 'Fault-Line Rupture',
      hotfix: 'Architectural Drop',
      feature: 'Cresting Wave',
    },
    cast(k, m) {
      if (m.k === 'heal') {
        const stance = resolveRStance(k, m);
        if (stance === 'feature' && m.id != null && m.id !== m.sid) {
          return castRFeature(k, m);
        }
        const p = k.at(m);
        spawnHealSiphon(k, m.sid, p.x, p.y, 1.25);
        return true;
      }
      const stance = resolveRStance(k, m);
      if (stance === 'feature') return castRFeature(k, m);
      if (stance === 'hotfix') return castRHotfix(k, m);
      return castRMain(k, m);
    },
    land(k, m, x, y) {
      const stance = resolveRStance(k, m);
      if (stance === 'hotfix') castRHotfix(k, m, x, y);
      else if (stance === 'main') castRMain(k, m, x, y);
    },
  },
};

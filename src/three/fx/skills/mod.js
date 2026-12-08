/**
 * Three.js AAA 3D VFX Module — Mod (`mod`, the Community Moderator).
 *
 * Implements locked 3D silhouettes, programmer-office moderation motifs, 3-value
 * HDR selective-bloom palettes (only hot cores > 1.05 cross bloom threshold 1.06),
 * deterministic 5-beat choreography with 50-110ms holds, depth-softened shaders,
 * and zero per-frame heap allocations.
 *
 * Slots:
 *  - AA : Linear Rail                — Spinning steel-grey moderation-badge disk + warning-red edge tracer + rule-ticks
 *  - Q  : Architectural Drop         — Tall crimson pennant flagpole in octagonal steel plinth + trip siren-spotlight flare
 *  - W  : Curved Refractive Dome/Wall — Faceted slate-blue Fresnel hex-shield firewall + crimson absorb ripples + -1s CD return pulse
 *  - E  : Gravitational Singularity  — Acoustic-vacuum dampening sphere + hovering 3D crossed-microphone silence core
 *  - R  : Orthogonal Cage            — Octagonal crimson-slate no-fly airspace perimeter + 8 angled laser stanchions + deny tethers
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
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const PI = Math.PI;
const HALF_PI = PI * 0.5;
const TAU = PI * 2;
const fin = Number.isFinite;

// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
const PAL = {
  aa: {
    dark: '#1F2733',
    mid: '#7A8AA0',
    warn: '#E04848',
    core: '#FFD6D6',
    darkHex: 0x1f2733,
    midHex: 0x7a8aa0,
    warnHex: 0xe04848,
    coreHex: 0xffd6d6,
    hdr: 2.0,
  },
  q: {
    dark: '#361214',
    mid: '#E04848',
    steel: '#7A8AA0',
    core: '#FFFFFF',
    darkHex: 0x361214,
    midHex: 0xe04848,
    steelHex: 0x7a8aa0,
    coreHex: 0xffffff,
    hdr: 2.5,
  },
  w: {
    dark: '#1E2838',
    mid: '#9FB4D0',
    core: '#FFFFFF',
    warn: '#E04848',
    stress: '#FF8A5C',
    cd: '#B8E6FF',
    darkHex: 0x1e2838,
    midHex: 0x9fb4d0,
    coreHex: 0xffffff,
    warnHex: 0xe04848,
    stressHex: 0xff8a5c,
    cdHex: 0xb8e6ff,
    hdr: 2.7,
  },
  e: {
    dark: '#222938',
    mid: '#8893A6',
    warn: '#E04848',
    core: '#FFE0E0',
    darkHex: 0x222938,
    midHex: 0x8893a6,
    warnHex: 0xe04848,
    coreHex: 0xffe0e0,
    hdr: 2.6,
  },
  r: {
    dark: '#360E14',
    mid: '#E04848',
    slate: '#7A8AA0',
    core: '#FFFFFF',
    darkHex: 0x360e14,
    midHex: 0xe04848,
    slateHex: 0x7a8aa0,
    coreHex: 0xffffff,
    hdr: 3.0,
  },
};

// Module-level pre-allocated scratch objects (strict zero per-frame allocations)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _vPost = new THREE.Vector3();

const _lOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.04,
  widthStart: 0.11,
  widthEnd: 0.08,
  archY: 0.0,
};

const _postOpts = {
  worldPos: _vPost,
  dur: 0.34,
  washA: '#E04848',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.30,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.055,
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
  dur = 0.34,
  washA = PAL.r.mid,
  washB = PAL.r.core,
  shockwave = 0,
  shockDur = 0.28,
  flash = 0,
  colorWash = 0,
  chroma = 0,
  impactFrame = 0,
  impactDur = 0.055,
  impactMode = 0,
  blackHoleMass = 0,
  blackHoleRadius = 0,
) {
  _vPost.set(wx, wy, wz);
  _postOpts.worldPos = _vPost;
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
  _postOpts.impactAngle = 0;
  _postOpts.heatHaze = 0;
  _postOpts.bubbleDistort = 0;
  _postOpts.bubbleRadius = 0;
  _postOpts.blackHoleMass = blackHoleMass;
  _postOpts.blackHoleRadius = blackHoleRadius;
  k.impactPost(_postOpts);
}

// Active persistent state registries (bounded & cleaned on dispose)
const activePins = new Map();       // oid -> { handle, sid, wx, wz, rWorld }
const casterPinOrder = new Map();   // sid -> [oid, ...] (enforces maxActive: 3)
const activeWalls = new Map();      // oid -> wallState
const casterWall = new Map();       // sid -> oid (enforces maxActive: 1)
const activeZones = new Map();      // tid -> zoneState
const casterZone = new Map();       // sid -> tid

function yawFromDir(dx, dz) {
  return Math.atan2(dx, dz);
}

function orientBeamMesh(mesh, ax, ay, az, bx, by, bz) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return 0;
  mesh.position.set(ax, ay, az);
  if (Math.hypot(dx, dz) < 1e-4) {
    mesh.rotation.set(dy >= 0 ? -HALF_PI : HALF_PI, 0, 0);
  } else {
    mesh.lookAt(bx, by, bz);
  }
  return len;
}

function removeCasterPinOrder(sid, oid) {
  if (!sid) return;
  const list = casterPinOrder.get(sid);
  if (!list) return;
  const idx = list.indexOf(oid);
  if (idx >= 0) list.splice(idx, 1);
  if (list.length === 0) casterPinOrder.delete(sid);
}

function findNearestWall(wx, wz, sid) {
  if (sid && casterWall.has(sid)) {
    const rec = activeWalls.get(casterWall.get(sid));
    if (rec && rec.handle && rec.handle.isAlive()) return rec;
  }
  let best = null;
  let bestD2 = 9.0; // within 3.0 m
  for (const rec of activeWalls.values()) {
    if (!rec.handle || !rec.handle.isAlive()) continue;
    const dx = wx - rec.midX;
    const dz = wz - rec.midZ;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = rec;
    }
  }
  return best;
}

function findNearestZone(wx, wz, sid) {
  if (sid && casterZone.has(sid)) {
    const rec = activeZones.get(casterZone.get(sid));
    if (rec && rec.handle && rec.handle.isAlive()) return rec;
  }
  let best = null;
  let bestD2 = 25.0; // within 5.0 m
  for (const rec of activeZones.values()) {
    if (!rec.handle || !rec.handle.isAlive()) continue;
    const dx = wx - rec.wx;
    const dz = wz - rec.wz;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = rec;
    }
  }
  return best;
}

// =============================================================================
// AA — Basic Attack (Ranged 460 px) | Topology: Linear Rail
// Steel-grey moderation-badge disk + warning-red edge tracer + rule-ticks
// Palette: #1F2733 / #7A8AA0 / #FFD6D6 (2.0x)
// =============================================================================

const atk = {
  upgraded: true,
  topology: 'Linear Rail',
  speed: 1500,

  fire(k, a, fromPos, toPos) {
    const sx = fromPos.x, sy = fromPos.y, sz = fromPos.z;
    const tx = toPos.x, ty = toPos.y, tz = toPos.z;
    const distWorld = Math.hypot(tx - sx, tz - sz);
    const windup = 0.080; // 0-80ms windup with 30ms badge-flick hold [50ms, 80ms]
    const clampedDist = Math.min(4.60, Math.max(0.45, distWorld));
    const flightDur = Math.min(0.36, Math.max(0.055, clampedDist / (1500 * k.S)));
    const totalDur = windup + flightDur + 0.095;

    // Beat 1: hand_r snaps back with brushed steel rim pulse
    k.recoil(a.f, 'atk', 0.35);
    k.pulseRim(a.f, PAL.aa.midHex, 0.85, 0.16);

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: 0.050,
      telegraphEnd: 0.050,
      holdStart: 0.050,
      holdEnd: windup, // 30ms badge-flick hold [50ms, 80ms]
      climaxEnd: windup + 0.045,
      sustainEnd: windup + flightDur,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sx = sx; d.sy = sy; d.sz = sz;
        d.tx = tx; d.ty = ty; d.tz = tz;
        d.casterId = a ? a.f : null;
        d.targetId = a ? a.t : null;
        d.windup = windup;
        d.flightDur = flightDur;
        d.vanished = false;
        d.vanishT = -1;
        d.trailReady = false;
        d.prevT = -1;

        // Metallic hex rim glint at weapon_tip during windup + 30ms hold
        d.muzzleGlint = ctx.mesh('sigil', 'plane', {
          style: 0,
          spinDir: 1.8,
          primary: PAL.aa.mid,
          secondary: PAL.aa.warn,
          core: PAL.aa.core,
        });

        // Spinning beveled steel-grey hexagonal moderation-badge disk
        d.badgeDisk = ctx.mesh('solid', 'dropMonolith', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          fresnelPower: 2.0,
          hdrBoost: PAL.aa.hdr,
          additive: false,
        });

        // Crisp warning-red hex emblem seated on the badge face
        d.badgeSeal = ctx.mesh('sigil', 'plane', {
          style: 0,
          spinDir: 2.6,
          primary: PAL.aa.warn,
          secondary: PAL.aa.mid,
          core: PAL.aa.core,
        });

        // Crisp warning-red leading-edge ribbon tracer
        d.edgeTracer = ctx.trail({
          outer: PAL.aa.dark,
          mid: PAL.aa.warn,
          hot: PAL.aa.core,
          scrollSpeed: 4.5,
          hdrBoost: 1.85,
          additive: true,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;

        // Track weapon_tip during windup
        if (t <= d.windup && d.casterId != null && k.ent(d.casterId)) {
          k.socketPos(d.casterId, 'weapon_tip', _v0);
          d.sx = _v0.x; d.sy = _v0.y; d.sz = _v0.z;
        }

        // Track live target chest while alive; cleanly switch to miss dissolve if target vanishes
        if (d.targetId != null && !d.vanished) {
          const tEnt = k.ent(d.targetId);
          if (tEnt && !tEnt.dead) {
            k.socketPos(d.targetId, 'chest', _v0);
            d.tx = _v0.x; d.ty = _v0.y; d.tz = _v0.z;
          } else if (t > d.windup) {
            d.vanished = true;
            d.vanishT = t;
          }
        }

        const dx = d.tx - d.sx;
        const dy = d.ty - d.sy;
        const dz = d.tz - d.sz;
        const yaw = yawFromDir(dx, dz);

        // Beat 1: Windup + 30ms badge-flick hold glint at weapon_tip
        if (d.muzzleGlint) {
          const vis = t <= d.windup + 0.045;
          const holdTight = 1.0 - 0.35 * beats.holdDip;
          const rs = lerp(0.46, 0.20, easeOutQuad(clamp01(t / d.windup))) * holdTight;
          const fade = 1.0 - smoothstep(d.windup, d.windup + 0.045, t);
          d.muzzleGlint
            .setVisible(vis)
            .setPos(d.sx, d.sy, d.sz)
            .setRot(0, yaw, t * 7.0)
            .setScale(rs, rs, 1)
            .setOpacity(vis ? fade * (0.7 + beats.holdDip * 0.3) : 0)
            .setTime(t);
        }

        // Compute flight position along linear rail
        const flightProg = clamp01((t - d.windup) / Math.max(0.02, d.flightDur));
        const px = lerp(d.sx, d.tx, flightProg);
        const py = lerp(d.sy, d.ty, flightProg);
        const pz = lerp(d.sz, d.tz, flightProg);

        // Miss dissolve or post-impact tail fade
        const missFade = d.vanished ? 1.0 - remap(t, d.vanishT, d.vanishT + 0.09) : 1.0;
        const tailFade = (1.0 - beats.aftermath) * missFade;
        const inFlight = t >= d.windup * 0.55;
        const diskScale = inFlight
          ? lerp(0.16, 0.32, easeOutExpo(remap(t, d.windup * 0.55, d.windup + 0.03))) * (0.75 + 0.25 * missFade)
          : 0.001;

        if (d.badgeDisk) {
          const spin = t * 18.0;
          d.badgeDisk
            .setVisible(inFlight && tailFade > 0.01)
            .setPos(px, py - diskScale * 0.07, pz)
            .setRot(0.14, yaw + spin, 0.08)
            .setScale(diskScale, diskScale * 0.16, diskScale)
            .setOpacity(clamp01(tailFade))
            .setDissolve(clamp01(beats.aftermath + (1.0 - missFade)))
            .setHdr(lerp(1.25, PAL.aa.hdr, beats.climax + beats.holdDip * 0.4))
            .setTime(t);
        }

        if (d.badgeSeal) {
          const sealR = diskScale * 1.18;
          d.badgeSeal
            .setVisible(inFlight && tailFade > 0.01)
            .setPos(px, py + 0.035, pz)
            .setRot(-HALF_PI, 0, -t * 12.0)
            .setScale(sealR, sealR, 1)
            .setOpacity(clamp01(tailFade * 0.92))
            .setTime(t);
        }

        // Scrub-safe warning-red edge tracer
        if (d.edgeTracer) {
          const jumped = !d.trailReady || t < d.prevT || t - d.prevT > 0.08;
          if (t < d.windup) {
            _v1.set(d.sx, d.sy, d.sz);
            d.edgeTracer.reset(_v1).setVisible(false);
            d.trailReady = false;
          } else {
            if (jumped) {
              const steps = 6;
              for (let i = 0; i <= steps; i += 1) {
                const frac = Math.max(0, flightProg - (1.0 - i / steps) * 0.26);
                _v1.set(lerp(d.sx, d.tx, frac), lerp(d.sy, d.ty, frac), lerp(d.sz, d.tz, frac));
                if (i === 0) d.edgeTracer.reset(_v1);
                else d.edgeTracer.push(_v1, ctx.cameraPos, 0.14);
              }
              d.trailReady = true;
            } else {
              _v1.set(px, py, pz);
              d.edgeTracer.push(_v1, ctx.cameraPos, 0.14);
            }
            d.edgeTracer
              .setOpacity(clamp01(tailFade * 0.95))
              .setDissolve(beats.aftermath)
              .setHdr(lerp(1.4, PAL.aa.hdr, beats.climax))
              .setTime(t);
          }
        }

        d.prevT = t;
      },
    });

    return windup + flightDur;
  },

  hit(k, a, hitPos) {
    const hx = hitPos.x, hy = hitPos.y, hz = hitPos.z;
    k.lightWorld(hx, hy + 0.25, hz, PAL.aa.warnHex, 4.2, 0.15);

    k.spawnEffect({
      dur: 0.24,
      buildupEnd: 0.015,
      telegraphEnd: 0.015,
      holdStart: 0.015,
      holdEnd: 0.025,
      climaxEnd: 0.085,
      sustainEnd: 0.13,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx; d.hy = hy; d.hz = hz;
        d.targetId = a ? a.t : null;

        // Crisp metallic grey-red hex badge snap ring
        d.hitSigil = ctx.mesh('sigil', 'plane', {
          style: 0,
          spinDir: -2.0,
          primary: PAL.aa.warn,
          secondary: PAL.aa.mid,
          core: PAL.aa.core,
        });

        // Metallic grey-red starGlint spark burst on target chest
        d.glints = ctx.burstInstanced('glint', {
          origin: { x: hx, y: hy, z: hz },
          count: k.lite ? 4 : 6,
          delay: 0.0,
          life: 0.18,
          speedMin: 1.5,
          speedMax: 3.6,
          upMin: 0.4,
          upMax: 1.8,
          gravity: 2.5,
          scaleMin: 0.16,
          scaleMax: 0.30,
          colorA: PAL.aa.core,
          colorB: PAL.aa.warn,
          hdr: PAL.aa.hdr,
        });

        // 4 tiny steel-red rule-ticks falling cleanly (g = -3.0)
        d.ruleTicks = ctx.burstInstanced('box', {
          origin: { x: hx, y: hy, z: hz },
          count: 4,
          delay: 0.01,
          life: 0.22,
          speedMin: 1.1,
          speedMax: 2.4,
          upMin: 0.6,
          upMax: 1.5,
          gravity: 3.0,
          drag: 1.4,
          scaleMin: 0.07,
          scaleMax: 0.11,
          aspectX: 0.35,
          aspectY: 1.6,
          aspectZ: 0.35,
          colorA: PAL.aa.mid,
          colorB: PAL.aa.warn,
          hdr: 1.0,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.targetId != null && k.ent(d.targetId)) {
          k.socketPos(d.targetId, 'chest', _v0);
          d.hx = _v0.x; d.hy = _v0.y; d.hz = _v0.z;
        }
        if (d.hitSigil) {
          const fade = 1.0 - smoothstep(0.06, 0.20, t);
          const rs = lerp(0.24, 0.76, easeOutExpo(clamp01(t / 0.12)));
          d.hitSigil
            .setVisible(fade > 0.01)
            .setPos(d.hx, d.hy, d.hz)
            .setRot(-HALF_PI, 0, t * 4.0)
            .setScale(rs, rs, 1)
            .setOpacity(fade * 0.92)
            .setTime(t);
        }
      },
    });
  },
};

// =============================================================================
// Q — Flag Post (`place`, `pin`, `fx: 'flagPin'`) | Topology: Architectural Drop
// Visible tall crimson pennant flagpole in octagonal steel plinth + trip flare
// Palette: #361214 / #E04848 / #FFFFFF (2.5x)
// =============================================================================

function spawnSpottedBeacon(k, victimId, wxFallback, wzFallback) {
  k.spawnEffect({
    dur: 3.0,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.04,
    holdEnd: 0.08,
    climaxEnd: 0.18,
    sustainEnd: 2.72,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wy = 1.85;
      d.wz = wzFallback;

      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.8,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
      });

      d.chevron = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        hdrBoost: 1.75,
        additive: false,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null) {
        const vEnt = k.ent(d.vid);
        if (!vEnt || vEnt.dead) {
          if (d.reticle) d.reticle.setVisible(false);
          if (d.chevron) d.chevron.setVisible(false);
          return;
        }
        k.socketPos(d.vid, 'head', _v0);
        d.wx = _v0.x; d.wy = _v0.y + 0.52; d.wz = _v0.z;
      }

      const fade = (1.0 - beats.aftermath) * smoothstep(0, 0.06, t);
      const bob = Math.sin(t * 5.2) * 0.06;

      if (d.reticle) {
        const s = 0.62 + 0.08 * Math.sin(t * 7.0);
        d.reticle
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy + bob, d.wz)
          .setRot(-HALF_PI, 0, t * 2.2)
          .setScale(s, s, 1)
          .setOpacity(fade * 0.90)
          .setTime(t);
      }

      if (d.chevron) {
        d.chevron
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy + 0.30 + bob, d.wz)
          .setRot(PI, t * 2.8, 0)
          .setScale(0.16, 0.18, 0.16)
          .setOpacity(fade)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.3, 2.2, beats.climax))
          .setTime(t);
      }
    },
  });
}

function spawnFlagTrip(k, wx, wz, rWorld, victimId) {
  k.spawnEffect({
    dur: 0.72,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.045, // 45ms flare compression hold
    climaxEnd: 0.18,
    sustainEnd: 0.32,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.rWorld = rWorld;
      d.climaxFired = false;

      // Vertical 1.8m crimson siren-spotlight flare column (DEPTH_FADE_GLSL)
      d.sirenBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 5.5,
        contactWidth: 0.55,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Expanding crimson siren dome pulse
      d.sirenDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.5,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Loud waveform siren ground ring
      d.sirenSigil = ctx.mesh('sigil', 'plane', {
        style: 3,
        spinDir: 2.5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
      });

      // 10 settling red ash flakes (g = -3.0 downward)
      d.ashFlakes = ctx.burstInstanced('shard', {
        origin: { x: wx, y: 0.85, z: wz },
        count: k.lite ? 6 : 10,
        delay: 0.05,
        life: 0.62,
        spreadRadius: 0.38,
        speedMin: 1.2,
        speedMax: 3.1,
        upMin: 1.6,
        upMax: 3.2,
        gravity: 3.0,
        drag: 2.0,
        scaleMin: 0.09,
        scaleMax: 0.17,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 1.85,
      });

      // Crisp burst glints at flare pop
      d.popGlints = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.65, z: wz },
        count: k.lite ? 5 : 9,
        delay: 0.045,
        life: 0.28,
        speedMin: 2.0,
        speedMax: 4.8,
        upMin: 1.2,
        upMax: 3.6,
        gravity: 2.0,
        scaleMin: 0.20,
        scaleMax: 0.38,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: PAL.q.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < 0.045) d.climaxFired = false;
      if (!d.climaxFired && t >= 0.045) {
        d.climaxFired = true;
        triggerPost(
          k,
          d.wx,
          0.85,
          d.wz,
          0.28,
          PAL.q.mid,
          PAL.q.core,
          0.22,
          0.26,
          0.20,
          0.15,
          0.012,
        );
        k.bloomPulse(0.42, 0.14);
        k.lightWorld(d.wx, 1.0, d.wz, PAL.q.midHex, 9.0, 0.24);
        k.shake(0.08);
      }

      const postHold = t >= 0.045;
      const snap = easeOutExpo(remap(t, 0.045, 0.20));
      const fade = 1.0 - beats.aftermath;

      if (d.sirenBeam) {
        const w = postHold
          ? lerp(0.95, 0.32, smoothstep(0.045, 0.55, t))
          : lerp(0.55, 0.12, clamp01(t / 0.045));
        const h = postHold ? lerp(0.45, 1.85, snap) * (1.0 - beats.aftermath * 0.45) : 0.35;
        d.sirenBeam
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.04, d.wz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(w, w, h)
          .setProgress(postHold ? 1.0 : 0.4)
          .setOpacity(clamp01(fade * (postHold ? 0.95 : 0.55)))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.4, PAL.q.hdr, beats.climax))
          .setTime(t);
      }

      if (d.sirenDome) {
        const dr = lerp(0.35, d.rWorld * 1.18, snap);
        const dh = lerp(0.35, 1.35, snap) * (1.0 - beats.aftermath * 0.5);
        d.sirenDome
          .setVisible(postHold && fade > 0.01)
          .setPos(d.wx, 0.02, d.wz)
          .setScale(dr, dh, dr)
          .setOpacity(clamp01(fade * (0.72 + beats.climax * 0.4)))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.4, PAL.q.hdr, beats.climax))
          .setTime(t);
      }

      if (d.sirenSigil) {
        const sr = postHold ? lerp(d.rWorld * 0.75, d.rWorld * 1.35, snap) : lerp(d.rWorld, d.rWorld * 0.45, clamp01(t / 0.045));
        d.sirenSigil
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.08, d.wz)
          .setRot(-HALF_PI, 0, t * 4.0)
          .setScale(sr, sr, 1)
          .setOpacity(clamp01(fade * 0.92))
          .setTime(t);
      }
    },
  });

  if (victimId != null) {
    spawnSpottedBeacon(k, victimId, wx, wz);
  }
}

function spawnFlagPost(k, m, xSim, ySim) {
  const oid = m && m.oid ? m.oid : null;
  const sid = m && m.sid ? m.sid : null;
  if (oid && activePins.has(oid)) {
    const existing = activePins.get(oid);
    if (existing.handle && existing.handle.isAlive()) return;
    activePins.delete(oid);
  }

  // Enforce maxActive: 3 per caster by cleanly folding oldest pole
  if (sid && oid) {
    let list = casterPinOrder.get(sid);
    if (!list) {
      list = [];
      casterPinOrder.set(sid, list);
    }
    while (list.length >= 3) {
      const oldestOid = list.shift();
      const oldRec = activePins.get(oldestOid);
      if (oldRec && oldRec.handle && oldRec.handle.isAlive()) oldRec.handle.stop();
      activePins.delete(oldestOid);
    }
    list.push(oid);
  }

  const wx = xSim * S;
  const wz = ySim * S;
  const rWorld = Math.max(0.55, (m && fin(m.r) ? m.r : 90) * S);
  const armDur = Math.max(0.15, (m && fin(m.armMs) ? m.armMs : 300) / 1000);
  const dur = Math.max(1.2, (m && fin(m.ms) ? m.ms : 25000) / 1000);
  const holdStart = Math.max(0.05, armDur - 0.045); // exact 45ms pole-plant lock hold

  // Beat 1: hand_r ban-hammer toss recoil + crimson rim pulse
  if (sid) {
    k.recoil(sid, 'q', 0.50);
    k.pulseRim(sid, PAL.q.midHex, 0.9, 0.20);
    k.socketPos(sid, 'weapon_tip', _v0);
  } else {
    _v0.set(wx, 1.4, wz);
  }
  const origX = _v0.x, origY = _v0.y, origZ = _v0.z;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.070,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: armDur, // 45ms pole-plant lock hold [255ms, 300ms]
    climaxEnd: armDur + 0.095,
    sustainEnd: Math.max(armDur + 0.35, dur - 0.40),
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.oid = oid;
      d.sid = sid;
      d.wx = wx;
      d.wz = wz;
      d.origX = origX;
      d.origY = origY;
      d.origZ = origZ;
      d.rWorld = rWorld;
      d.armDur = armDur;
      d.holdStart = holdStart;
      d.wavePhase = ctx.rng() * TAU;
      d.plantFired = false;

      // Octagonal steel thread-marker base plinth (DEPTH_FADE_GLSL)
      d.plinth = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.q.dark,
        mid: PAL.q.steel,
        core: PAL.q.core,
        fresnelPower: 2.3,
        contactWidth: 0.45,
        hdrBoost: 1.5,
        additive: false,
      });

      // Tall steel flagpole mast
      d.pole = ctx.mesh('solid', 'cylinder', {
        dark: PAL.q.dark,
        mid: PAL.q.steel,
        core: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.35,
        hdrBoost: 1.45,
        additive: false,
      });

      // Arming progress ring / persistent visible trigger boundary (90 px exact)
      d.armSigil = ctx.mesh('sigil', 'plane', {
        style: 0,
        spinDir: 1.1,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
      });

      // Crisp white-crimson lock flash ring on pole plant
      d.lockRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 3.4,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Fluttering crimson pennant cloth (6 wave segments + 1 finial cap = 7 boxes)
      d.pennant = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 7,
        life: dur,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < d.armDur) d.plantFired = false;
      if (!d.plantFired && t >= d.armDur) {
        d.plantFired = true;
        k.lightWorld(d.wx, 0.55, d.wz, PAL.q.midHex, 6.8, 0.22);
        k.shake(0.045);
      }

      const armU = clamp01(t / d.holdStart);
      const planted = t >= d.armDur;
      const retract = easeInQuad(beats.aftermath);
      const fade = 1.0 - retract;

      // Stake trajectory during Beat 1-2 -> suspended 0.22m during 45ms hold -> locked flush at armDur
      let poleX = d.wx;
      let poleZ = d.wz;
      let baseLift = 0.0;
      let tiltX = 0.0;

      if (t < d.holdStart) {
        const arc = easeOutCubic(armU);
        poleX = lerp(d.origX, d.wx, arc);
        poleZ = lerp(d.origZ, d.wz, arc);
        baseLift = lerp(d.origY * 0.55, 0.22, arc) + Math.sin(armU * PI) * 0.95;
        tiltX = lerp(0.55, 0.0, arc);
      } else if (!planted) {
        // 45ms pole-plant lock hold suspended just above plinth socket
        const hu = remap(t, d.holdStart, d.armDur);
        baseLift = lerp(0.22, 0.14, easeInQuad(hu));
      } else {
        // Subtle impact squash settle then smooth retract into floor seam on expiry
        const settle = Math.exp(-(t - d.armDur) * 18.0) * 0.05;
        baseLift = -retract * 1.55 - settle;
      }

      const poleH = 1.62 * (1.0 - retract * 0.72);
      const plinthVis = (t >= d.holdStart * 0.5) && fade > 0.01;

      // Heavy octagonal steel thread-marker plinth
      if (d.plinth) {
        const pScale = planted
          ? (1.0 + beats.climax * 0.12) * (1.0 - retract * 0.65)
          : lerp(0.35, 0.92, remap(t, d.holdStart * 0.5, d.holdStart));
        d.plinth
          .setVisible(plinthVis)
          .setPos(d.wx, 0.01 - retract * 0.18, d.wz)
          .setRot(0, 0.3927, 0)
          .setScale(0.42 * pScale, 0.16 * pScale, 0.42 * pScale)
          .setOpacity(clamp01(fade * (planted ? 1.0 : 0.78)))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.15, PAL.q.hdr, beats.climax))
          .setTime(t);
      }

      // Tall steel flagpole mast
      if (d.pole) {
        d.pole
          .setVisible(fade > 0.01)
          .setPos(poleX, Math.max(0.02, baseLift + poleH * 0.5), poleZ)
          .setRot(tiltX, 0, 0)
          .setScale(0.075, Math.max(0.05, poleH), 0.075)
          .setOpacity(clamp01(fade))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.15, PAL.q.hdr, beats.climax))
          .setTime(t);
      }

      // Visible trigger circle (exact rWorld = 0.90m) + crimson arming closing ring
      if (d.armSigil) {
        const ringScale = planted
          ? d.rWorld * (1.0 + 0.03 * Math.sin(t * 4.5 + d.wavePhase))
          : lerp(d.rWorld * 1.24, d.rWorld, easeOutQuad(clamp01(t / d.armDur)));
        const sigOp = planted
          ? fade * (0.48 + beats.climax * 0.45 + 0.10 * Math.sin(t * 4.0 + d.wavePhase))
          : lerp(0.35, 0.92, clamp01(t / d.armDur));
        d.armSigil
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.055, d.wz)
          .setRot(-HALF_PI, 0, planted ? t * 0.55 : t * 2.8)
          .setScale(ringScale, ringScale, 1)
          .setOpacity(clamp01(sigOp))
          .setTime(t);
      }

      // Plant lock flash ring (climax only)
      if (d.lockRing) {
        const ringU = remap(t, d.armDur, d.armDur + 0.24);
        const vis = planted && ringU < 1.0;
        const rs = lerp(0.32, d.rWorld * 1.08, easeOutExpo(ringU));
        d.lockRing
          .setVisible(vis)
          .setPos(d.wx, 0.09, d.wz)
          .setRot(-HALF_PI, 0, t * 2.0)
          .setScale(rs, rs, 0.6)
          .setOpacity(vis ? (1.0 - smoothstep(0.25, 1.0, ringU)) * 0.95 : 0)
          .setHdr(PAL.q.hdr)
          .setTime(t);
      }

      // Fluttering crimson pennant cloth (6 tapered wave strips + 1 top finial)
      if (d.pennant) {
        const unfurl = planted ? easeOutBack(remap(t, d.armDur, d.armDur + 0.16)) : 0.0;
        const mastTopY = Math.max(0.05, baseLift + poleH);

        // Index 0: Beacon finial cap at top of pole
        const finS = (0.11 + beats.climax * 0.06) * fade;
        d.pennant.setInstance(
          0,
          poleX,
          mastTopY + 0.04,
          poleZ,
          0,
          t * 1.8,
          0,
          finS,
          finS * 1.15,
          finS,
          beats.climax > 0.35 ? PAL.q.coreHex : PAL.q.midHex,
          lerp(1.25, PAL.q.hdr, beats.climax),
        );

        // Indices 1..6: Fluttering triangular-tapered crimson pennant strips
        const segCount = 6;
        const flagLen = 0.72 * clamp01(unfurl) * fade;
        for (let i = 0; i < segCount; i += 1) {
          const frac = (i + 0.5) / segCount;
          if (!planted || flagLen < 0.02) {
            d.pennant.setInstance(i + 1, poleX, mastTopY, poleZ, 0, 0, 0, 0, 0, 0, PAL.q.midHex, 1.0);
            continue;
          }
          const wave = Math.sin(t * 7.2 - frac * 4.4 + d.wavePhase) * 0.085 * frac;
          const waveSlope = Math.cos(t * 7.2 - frac * 4.4 + d.wavePhase) * 0.32 * frac;
          const segH = lerp(0.42, 0.08, frac) * fade;
          const segW = (flagLen / segCount) * 1.18;
          const px = poleX + frac * flagLen;
          const py = mastTopY - 0.22 + wave * 0.22;
          const pz = poleZ + wave;
          const isEdge = i === 0 || i === segCount - 1;
          d.pennant.setInstance(
            i + 1,
            px,
            py,
            pz,
            0,
            -waveSlope,
            0,
            segW,
            segH,
            0.028,
            beats.climax > 0.45 && isEdge ? PAL.q.coreHex : (i % 2 === 0 ? PAL.q.midHex : PAL.q.darkHex),
            beats.climax > 0.45 && isEdge ? PAL.q.hdr : 0.92,
          );
        }
      }
    },
    onDispose(ctx) {
      const d = ctx.data;
      if (d.oid && activePins.get(d.oid)?.handle === handle) {
        activePins.delete(d.oid);
        removeCasterPinOrder(d.sid, d.oid);
      }
    },
  });

  if (oid && handle) {
    activePins.set(oid, { handle, sid, wx, wz, rWorld });
  }
}

const q = {
  upgraded: true,
  topology: 'Architectural Drop',

  cast(k, m) {
    if (!m) return false;
    if (m.k === 'objEnd' || m.k === 'pinBoom') {
      const rec = m.oid ? activePins.get(m.oid) : null;
      const wx = fin(m.x) ? m.x * S : (rec ? rec.wx : 0);
      const wz = fin(m.y) ? m.y * S : (rec ? rec.wz : 0);
      const rWorld = rec ? rec.rWorld : 0.90;
      if (rec && rec.handle && rec.handle.isAlive()) rec.handle.stop();
      if (m.oid) activePins.delete(m.oid);
      if (rec) removeCasterPinOrder(rec.sid, m.oid);
      if (m.boom || m.k === 'pinBoom') {
        spawnFlagTrip(k, wx, wz, rWorld, m.id || m.tid || null);
      }
      return false;
    }

    const p = k.at(m);
    spawnFlagPost(k, m, p.x, p.y);
    return false;
  },

  land(k, m, x, y) {
    if (m && (m.boom || m.k === 'pinBoom' || m.trip)) {
      const rWorld = Math.max(0.55, (fin(m.r) ? m.r : 90) * S);
      spawnFlagTrip(k, x * S, y * S, rWorld, m.id || m.tid || null);
      return;
    }
    spawnFlagPost(k, m, x, y);
  },
};

// =============================================================================
// W — Rules of Engagement (`place`, `firewall`, `fx: 'ruleWall'`)
// Topology: Curved Refractive Dome/Wall
// Faceted slate-blue translucent hex-shield firewall + crimson absorb ripples
// Palette: #1E2838 / #9FB4D0 / #FFFFFF (2.7x)
// =============================================================================

function spawnWallAbsorbRipple(k, wall, hx, hz) {
  const mx = hx;
  const mz = hz;
  const wallYaw = wall ? wall.wallYaw : 0;
  const casterId = wall ? wall.sid : null;
  const canRefund = wall ? wall.absorbs <= 3 : true;

  k.lightWorld(mx, 0.85, mz, PAL.w.warnHex, 6.2, 0.20);
  if (casterId && canRefund) {
    k.pulseRim(casterId, PAL.w.cdHex, 1.0, 0.20);
  }

  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.015,
    holdEnd: 0.030,
    climaxEnd: 0.12,
    sustainEnd: 0.24,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      d.mx = mx;
      d.mz = mz;
      d.wallYaw = wallYaw;
      d.casterId = casterId;
      d.canRefund = canRefund;

      // Concentric crimson warning hex-ripple across the honeycomb panels
      d.hexRipple = ctx.mesh('sigil', 'plane', {
        style: 0,
        spinDir: 1.8,
        primary: PAL.w.warn,
        secondary: PAL.w.mid,
        core: PAL.w.core,
      });

      // 2.4x white-crimson center impact spark burst
      d.impactSparks = ctx.burstInstanced('glint', {
        origin: { x: mx, y: 0.78, z: mz },
        count: k.lite ? 4 : 7,
        delay: 0.0,
        life: 0.22,
        speedMin: 1.8,
        speedMax: 4.2,
        upMin: 0.5,
        upMax: 2.0,
        gravity: 2.5,
        scaleMin: 0.18,
        scaleMax: 0.34,
        colorA: PAL.w.core,
        colorB: PAL.w.warn,
        hdr: 2.4,
      });

      // Crisp slate-cyan -1s CD shave return pulse zipping back to Mod's chest
      if (canRefund && casterId) {
        d.cdPulse = ctx.mesh('solid', 'icosahedron', {
          dark: PAL.w.dark,
          mid: PAL.w.cd,
          core: PAL.w.core,
          fresnelPower: 1.6,
          hdrBoost: 2.2,
          additive: true,
        });
        d.cdTrail = ctx.trail({
          outer: PAL.w.dark,
          mid: PAL.w.cd,
          hot: PAL.w.core,
          scrollSpeed: 5.0,
          hdrBoost: 1.9,
          additive: true,
        });
        d.trailInit = false;
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const fade = 1.0 - beats.aftermath;

      if (d.hexRipple) {
        const u = clamp01(t / 0.28);
        const rs = lerp(0.28, 1.28, easeOutExpo(u));
        const op = (1.0 - smoothstep(0.35, 1.0, u)) * 0.95;
        d.hexRipple
          .setVisible(op > 0.01)
          .setPos(d.mx, 0.78, d.mz)
          .setRot(0, d.wallYaw, t * 2.2)
          .setScale(rs, rs, 1)
          .setOpacity(op)
          .setTime(t);
      }

      if (d.cdPulse && d.casterId) {
        k.socketPos(d.casterId, 'chest', _v0);
        const u = clamp01(t / 0.30);
        const arch = Math.sin(u * PI) * 0.45;
        const px = lerp(d.mx, _v0.x, easeInQuad(u));
        const py = lerp(0.80, _v0.y, u) + arch;
        const pz = lerp(d.mz, _v0.z, easeInQuad(u));
        const vis = u < 0.98;
        const s = lerp(0.22, 0.12, u);
        d.cdPulse
          .setVisible(vis)
          .setPos(px, py, pz)
          .setScale(s, s, s)
          .setOpacity(vis ? fade : 0)
          .setHdr(2.2)
          .setTime(t);

        if (d.cdTrail) {
          _v1.set(px, py, pz);
          if (!d.trailInit) {
            d.cdTrail.reset(_v1);
            d.trailInit = true;
          } else {
            d.cdTrail.push(_v1, ctx.cameraPos, 0.13);
          }
          d.cdTrail.setOpacity(clamp01(fade * 0.9)).setTime(t);
        }
      }
    },
  });
}

function spawnWallShatter(k, wall, hx, hz) {
  const ox = fin(hx) ? hx : (wall ? wall.midX : 0);
  const oz = fin(hz) ? hz : (wall ? wall.midZ : 0);

  k.lightWorld(ox, 0.9, oz, PAL.w.midHex, 7.5, 0.22);
  k.shake(0.07);

  k.spawnEffect({
    dur: 0.45,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.09,
    sustainEnd: 0.16,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      // 16 instanced faceted blue-glass shards bursting cleanly away (g = -3.0)
      ctx.data.shards = ctx.burstInstanced('shard', {
        origin: { x: ox, y: 0.80, z: oz },
        count: k.lite ? 10 : 16,
        delay: 0.0,
        life: 0.42,
        spreadRadius: 0.95,
        speedMin: 2.2,
        speedMax: 5.4,
        upMin: 1.0,
        upMax: 3.2,
        gravity: 3.0,
        drag: 1.6,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 1.85,
      });

      ctx.data.flashRing = ctx.mesh('sigil', 'plane', {
        style: 0,
        spinDir: -2.4,
        primary: PAL.w.mid,
        secondary: PAL.w.warn,
        core: PAL.w.core,
      });
      ctx.data.ox = ox;
      ctx.data.oz = oz;
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.flashRing) {
        const u = clamp01(t / 0.24);
        const op = 1.0 - smoothstep(0.2, 1.0, u);
        const rs = lerp(0.55, 2.2, easeOutExpo(u));
        d.flashRing
          .setVisible(op > 0.01)
          .setPos(d.ox, 0.65, d.oz)
          .setRot(-HALF_PI, 0, t * 3.0)
          .setScale(rs, rs, 1)
          .setOpacity(op * 0.85)
          .setTime(t);
      }
    },
  });
}

function spawnRuleWall(k, m) {
  const oid = m && m.oid ? m.oid : null;
  const sid = m && m.sid ? m.sid : null;

  // Enforce maxActive: 1 per caster
  if (sid && casterWall.has(sid)) {
    const oldOid = casterWall.get(sid);
    const oldRec = activeWalls.get(oldOid);
    if (oldRec && oldRec.handle && oldRec.handle.isAlive()) oldRec.handle.stop();
    activeWalls.delete(oldOid);
    casterWall.delete(sid);
  }
  if (oid && activeWalls.has(oid)) {
    const prev = activeWalls.get(oid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeWalls.delete(oid);
  }

  // Resolve exact 420x28 px perpendicular span
  let ax, az, bx, bz;
  if (m && fin(m.x, m.y, m.x2, m.y2)) {
    ax = m.x * S; az = m.y * S;
    bx = m.x2 * S; bz = m.y2 * S;
  } else {
    const p = k.at(m || {});
    const me = k.me(m || {});
    const aimAng = Math.atan2(p.y - me.y, p.x - me.x);
    const perpAng = aimAng + HALF_PI;
    const halfL = ((m && fin(m.len) ? m.len : 420) * S) * 0.5;
    ax = p.x * S - Math.cos(perpAng) * halfL;
    az = p.y * S - Math.sin(perpAng) * halfL;
    bx = p.x * S + Math.cos(perpAng) * halfL;
    bz = p.y * S + Math.sin(perpAng) * halfL;
  }

  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.max(0.8, Math.hypot(dx, dz));
  const ux = dx / len;
  const uz = dz / len;
  // Outward normal perpendicular to wall span (oriented away from caster)
  let nx = -uz;
  let nz = ux;
  const midX = (ax + bx) * 0.5;
  const midZ = (az + bz) * 0.5;
  if (sid) {
    const me = k.me(m || {});
    const toWallX = midX - me.x * S;
    const toWallZ = midZ - me.y * S;
    if (toWallX * nx + toWallZ * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
  }

  const thick = Math.max(0.24, (m && fin(m.thick) ? m.thick : 28) * S);
  const wallYaw = Math.atan2(nx, nz); // local +Z faces outward normal, local +X runs along span
  const dur = Math.max(0.8, (m && fin(m.ms) ? m.ms : 3500) / 1000);
  const holdEnd = 0.060; // exact 60ms barrier-raise compression hold

  // Beat 1: hand_l forward palm projection recoil + slate-blue rim pulse
  if (sid) {
    k.recoil(sid, 'w', 0.60);
    k.pulseRim(sid, PAL.w.midHex, 1.1, 0.25);
  }

  const wallRec = {
    handle: null,
    oid,
    sid,
    ax, az, bx, bz,
    midX, midZ,
    ux, uz, nx, nz,
    len,
    thick,
    wallYaw,
    absorbs: 0,
    lastHitX: midX,
    lastHitZ: midZ,
    hitFlash: 0,
  };

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.028,
    telegraphEnd: 0.055,
    holdStart: 0.028,
    holdEnd, // 60ms barrier raise hold
    climaxEnd: holdEnd + 0.095,
    sustainEnd: Math.max(holdEnd + 0.25, dur - 0.35),
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wall = wallRec;
      d.climaxFired = false;
      d.scanPhase = ctx.rng() * TAU;

      // Hero Curved Refractive Dome/Wall (DEPTH_FADE_GLSL glowing floor seam)
      d.shieldDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.15,
        contactWidth: 0.62,
        hdrBoost: PAL.w.hdr,
        additive: false,
      });

      // Twin #1E2838 steel-blue emitter pylons at exact wall ends
      d.pylonL = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.3,
        contactWidth: 0.45,
        hdrBoost: 1.65,
        additive: false,
      });
      d.pylonR = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        fresnelPower: 2.3,
        contactWidth: 0.45,
        hdrBoost: 1.65,
        additive: false,
      });

      // Glowing floor seam + top bezel ignition flash beam
      d.seamBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 3.2,
        contactWidth: 0.55,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      d.bezelBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 4.5,
        contactWidth: 0.40,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      // Faceted hex-shield honeycomb panel ribs & curved structural grid (18 struts)
      d.hexGrid = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 18,
        life: dur,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 1.35,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const w = d.wall;
      if (t < holdEnd) d.climaxFired = false;
      if (!d.climaxFired && t >= holdEnd) {
        d.climaxFired = true;
        k.bloomPulse(0.40, 0.14);
        k.lightWorld(w.midX, 0.95, w.midZ, PAL.w.midHex, 8.5, 0.22);
        k.shake(0.055);
      }

      if (w.hitFlash > 0 && dt > 0) {
        w.hitFlash = Math.max(0, w.hitFlash - dt * 4.5);
      }

      const raised = t >= holdEnd;
      const raiseU = raised ? easeOutExpo(remap(t, holdEnd, holdEnd + 0.11)) : 0;
      const powerDown = easeInQuad(beats.aftermath); // top-to-bottom power-down
      const fade = 1.0 - powerDown;
      const wallH = 1.45 * raiseU * (1.0 - powerDown * 0.92);
      const stressed = w.absorbs >= 2;
      const flashMix = clamp01(w.hitFlash);

      // Twin steel-blue emitter pylons snap into floor at Beat 1
      const pylonScale = easeOutBack(remap(t, 0, holdEnd)) * (1.0 - powerDown * 0.85);
      const pylonH = 0.88 * Math.max(0.01, pylonScale);
      if (d.pylonL) {
        d.pylonL
          .setVisible(fade > 0.01)
          .setPos(w.ax, 0.01, w.az)
          .setRot(0, w.wallYaw, 0)
          .setScale(0.28, pylonH, 0.28)
          .setOpacity(clamp01(fade))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.25, PAL.w.hdr, beats.climax + flashMix * 0.6))
          .setTime(t);
      }
      if (d.pylonR) {
        d.pylonR
          .setVisible(fade > 0.01)
          .setPos(w.bx, 0.01, w.bz)
          .setRot(0, w.wallYaw, 0)
          .setScale(0.28, pylonH, 0.28)
          .setOpacity(clamp01(fade))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.25, PAL.w.hdr, beats.climax + flashMix * 0.6))
          .setTime(t);
      }

      // Curved faceted Fresnel glass dome-wall (convex arc facing outward)
      if (d.shieldDome) {
        const domeH = Math.max(0.01, wallH / 0.57);
        const domeDepth = Math.max(0.32, w.thick * 1.45);
        d.shieldDome
          .setVisible(raised && fade > 0.01)
          .setPos(w.midX + w.nx * 0.06, 0.02, w.midZ + w.nz * 0.06)
          .setRot(0, w.wallYaw, 0)
          .setScale(w.len * 0.50, domeH, domeDepth)
          .setOpacity(clamp01(fade * (0.76 + beats.climax * 0.24)))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.35, PAL.w.hdr, beats.climax + flashMix * 0.5))
          .setTime(t);
      }

      // Glowing floor contact seam along exact 4.20 m span
      if (d.seamBeam) {
        const seamLen = orientBeamMesh(d.seamBeam.mesh, w.ax, 0.06, w.az, w.bx, 0.06, w.bz);
        const seamW = lerp(0.36, 0.68, beats.climax + beats.telegraph * 0.35);
        d.seamBeam
          .setVisible(fade > 0.01 && seamLen > 0.05)
          .setScale(seamW, seamW * 0.45, seamLen)
          .setProgress(clamp01(t / holdEnd))
          .setOpacity(clamp01(fade * (0.75 + beats.climax * 0.25)))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.4, PAL.w.hdr, beats.climax))
          .setTime(t);
      }

      // Top bezel ignition flash rail (powers down top-to-bottom on expiry)
      if (d.bezelBeam) {
        const topY = Math.max(0.08, wallH);
        const topLen = orientBeamMesh(d.bezelBeam.mesh, w.ax, topY, w.az, w.bx, topY, w.bz);
        const topW = lerp(0.28, 0.85, beats.climax + flashMix * 0.5);
        d.bezelBeam
          .setVisible(raised && fade > 0.01 && topLen > 0.05)
          .setScale(topW, topW * 0.4, topLen)
          .setProgress(1.0)
          .setOpacity(clamp01(fade * (0.45 + beats.climax * 0.55 + flashMix * 0.4)))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.6, PAL.w.hdr, beats.climax + flashMix * 0.5))
          .setTime(t);
      }

      // Faceted hex-shield honeycomb structural panels along convex curve (18 struts)
      if (d.hexGrid) {
        // 7 curved vertical hex-panel ribs (0..6), 7 angled diagonal honeycomb cross-struts (7..13),
        // 2 horizontal framing chords (14..15), 2 stress/shimmer bars (16..17)
        for (let i = 0; i < 7; i += 1) {
          const frac = (i + 0.5) / 7;
          const uSpan = (frac - 0.5) * w.len * 0.92;
          const arch = Math.sin(frac * PI) * 0.22; // convex dome-wall bow
          const px = w.midX + w.ux * uSpan + w.nx * arch;
          const pz = w.midZ + w.uz * uSpan + w.nz * arch;
          const shimmer = 0.5 + 0.5 * Math.sin(t * 4.5 + frac * 8.0 + d.scanPhase);
          const col = flashMix > 0.25
            ? PAL.w.warnHex
            : (stressed && (i % 2 === 1) ? PAL.w.stressHex : (beats.climax > 0.4 ? PAL.w.coreHex : PAL.w.darkHex));
          const hdr = flashMix > 0.25 ? 2.1 : (stressed && (i % 2 === 1) ? 1.55 : lerp(0.75, 1.85, beats.climax + shimmer * 0.2));

          // Vertical rib
          d.hexGrid.setInstance(
            i,
            px,
            wallH * 0.5,
            pz,
            0,
            w.wallYaw,
            0,
            0.055,
            raised ? wallH * 0.94 : 0,
            0.055,
            col,
            hdr,
          );

          // Angled honeycomb hex diagonal strut
          const diagTilt = (i % 2 === 0 ? 0.56 : -0.56);
          const diagCol = flashMix > 0.2
            ? PAL.w.warnHex
            : (stressed && i >= 2 && i <= 4 ? PAL.w.warnHex : PAL.w.midHex);
          d.hexGrid.setInstance(
            7 + i,
            px,
            wallH * (0.36 + (i % 2) * 0.26),
            pz,
            0,
            w.wallYaw,
            diagTilt,
            0.042,
            raised ? Math.min(0.68, wallH * 0.58) : 0,
            0.042,
            diagCol,
            lerp(0.95, 2.2, beats.climax + flashMix * 0.7 + shimmer * 0.15),
          );
        }

        // 2 horizontal structural bezel chords (lower & upper hex borders)
        const chordY0 = wallH * 0.28;
        const chordY1 = wallH * 0.72;
        const chordLen = w.len * 0.94;
        const chordCol = flashMix > 0.25 ? PAL.w.warnHex : (beats.climax > 0.35 ? PAL.w.coreHex : PAL.w.midHex);
        d.hexGrid.setInstance(
          14,
          w.midX + w.nx * 0.18,
          chordY0,
          w.midZ + w.nz * 0.18,
          0,
          w.wallYaw,
          0,
          raised ? chordLen : 0,
          0.042,
          0.045,
          chordCol,
          lerp(0.95, 2.1, beats.climax + flashMix * 0.6),
        );
        d.hexGrid.setInstance(
          15,
          w.midX + w.nx * 0.16,
          chordY1,
          w.midZ + w.nz * 0.16,
          0,
          w.wallYaw,
          0,
          raised ? chordLen : 0,
          0.042,
          0.045,
          chordCol,
          lerp(0.95, 2.1, beats.climax + flashMix * 0.6),
        );

        // 2 glowing top-pylon emitter caps
        const capS = raised ? 0.14 * fade : 0;
        const capCol = flashMix > 0.2 ? PAL.w.warnHex : PAL.w.coreHex;
        d.hexGrid.setInstance(16, w.ax, pylonH + 0.08, w.az, 0, w.wallYaw, 0, capS, capS, capS, capCol, 2.0);
        d.hexGrid.setInstance(17, w.bx, pylonH + 0.08, w.bz, 0, w.wallYaw, 0, capS, capS, capS, capCol, 2.0);
      }
    },
    onDispose(ctx) {
      const w = ctx.data.wall;
      if (w && w.oid && activeWalls.get(w.oid) === w) {
        activeWalls.delete(w.oid);
        if (w.sid && casterWall.get(w.sid) === w.oid) casterWall.delete(w.sid);
      }
    },
  });

  wallRec.handle = handle;
  const key = oid || (sid ? 'w:' + sid : 'w:lab');
  wallRec.oid = key;
  activeWalls.set(key, wallRec);
  if (sid) casterWall.set(sid, key);
}

const w = {
  upgraded: true,
  topology: 'Curved Refractive Dome/Wall',

  cast(k, m) {
    if (!m) return false;

    // Projectile absorb event: crimson hex-ripple + -1s CD shave pulse to Mod chest
    if (m.k === 'objHit') {
      const hx = fin(m.x) ? m.x * S : 0;
      const hz = fin(m.y) ? m.y * S : 0;
      const wall = (m.oid && activeWalls.get(m.oid)) || findNearestWall(hx, hz, m.sid);
      if (wall) {
        wall.absorbs += 1;
        wall.lastHitX = hx;
        wall.lastHitZ = hz;
        wall.hitFlash = 1.0;
      }
      spawnWallAbsorbRipple(k, wall, hx, hz);
      return false;
    }

    // Wall break / expiry teardown
    if (m.k === 'objEnd') {
      const wall = m.oid ? activeWalls.get(m.oid) : null;
      if (wall) {
        if (wall.handle && wall.handle.isAlive()) wall.handle.stop();
        activeWalls.delete(wall.oid);
        if (wall.sid && casterWall.get(wall.sid) === wall.oid) casterWall.delete(wall.sid);
        if (m.boom) {
          spawnWallShatter(k, wall, fin(m.x) ? m.x * S : wall.lastHitX, fin(m.y) ? m.y * S : wall.lastHitZ);
        }
      } else if (m.boom && fin(m.x, m.y)) {
        spawnWallShatter(k, null, m.x * S, m.y * S);
      }
      return false;
    }

    spawnRuleWall(k, m);
    return false;
  },

  land(k, m, x, y) {
    if (m && m.k === 'objHit') {
      const wall = (m.oid && activeWalls.get(m.oid)) || findNearestWall(x * S, y * S, m.sid);
      if (wall) {
        wall.absorbs += 1;
        wall.lastHitX = x * S;
        wall.lastHitZ = y * S;
        wall.hitFlash = 1.0;
      }
      spawnWallAbsorbRipple(k, wall, x * S, y * S);
      return;
    }
    if (m && m.oid && activeWalls.has(m.oid)) return;
    spawnRuleWall(k, m || { x, y });
  },
};

// =============================================================================
// E — Mute (`target`, `silence`, `fx: 'muteHammer'`)
// Topology: Gravitational Singularity
// Acoustic-vacuum dampening sphere + hovering 3D crossed-microphone silence core
// Palette: #222938 / #8893A6 / #FFE0E0 (2.6x)
// =============================================================================

function spawnMuteSingularity(k, m, xSim, ySim) {
  const sid = m && m.sid ? m.sid : null;
  const targetId = m && (m.tid || m.id) ? (m.tid || m.id) : null;
  const tx = xSim * S;
  const tz = ySim * S;
  const silenceDur = Math.max(0.45, (m && fin(m.ms) ? m.ms : 1100) / 1000);
  const holdEnd = 0.055; // exact 55ms acoustic-vacuum implosion hold
  const sustainEnd = holdEnd + silenceDur; // 1.155s exact silence duration
  const totalDur = sustainEnd + 0.345; // 1.500s total with aftermath pop

  // Resolve caster hand_r socket for immediate acoustic-cut snap beam
  if (sid) {
    k.socketPos(sid, 'hand_r', _v0);
  } else if (m && fin(m.x0, m.y0)) {
    _v0.set(m.x0 * S, 1.0, m.y0 * S);
  } else {
    _v0.set(tx, 1.1, tz - 1.5);
  }
  const srcX = _v0.x, srcY = _v0.y, srcZ = _v0.z;

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.025,
    telegraphEnd: holdEnd,
    holdStart: 0.012,
    holdEnd, // 55ms audio-cut implosion
    climaxEnd: holdEnd + 0.10,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.targetId = targetId;
      d.srcX = srcX; d.srcY = srcY; d.srcZ = srcZ;
      d.tx = tx; d.ty = 1.48; d.tz = tz;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.climaxFired = false;

      // Immediate thin acoustic-cut beam from Mod hand_r to target head
      d.cutBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 6.5,
        contactWidth: 0.35,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Dark translucent acoustic-vacuum dampening sphere over target head
      d.dampSphere = ctx.mesh('dome', 'icosahedron', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        fresnelPower: 2.3,
        contactWidth: 0.35,
        hdrBoost: 1.65,
        additive: false,
      });

      // Warped singularity accretion / acoustic photon-ring disc
      d.photonDisc = ctx.mesh('vortex', 'singularityDisc', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.warn,
        hot: PAL.e.core,
        swirlTwist: 3.1,
        spinSpeed: 2.6,
        radialSpeed: -0.75,
        flowStrength: 0.16,
        innerFade: 0.12,
        outerFade: 0.96,
        serration: 0.18,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Concentric oscilloscope waveform ring (Beat 2 telegraph + Beat 5 pop)
      d.waveRing = ctx.mesh('sigil', 'plane', {
        style: 3,
        spinDir: 2.0,
        primary: PAL.e.mid,
        secondary: PAL.e.warn,
        core: PAL.e.core,
      });

      // Radial soundwave ticks compressing violently inward during 55ms implosion
      d.soundSuction = ctx.swarmInstanced('box', {
        mode: 'suction',
        origin: { x: tx, y: 1.45, z: tz },
        count: k.lite ? 8 : 12,
        delay: 0.0,
        life: holdEnd + 0.04,
        radius: 1.05,
        height: 0.38,
        speed: 4.5,
        scaleMin: 0.055,
        scaleMax: 0.10,
        aspectX: 0.35,
        aspectY: 1.9,
        aspectZ: 0.35,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: 1.8,
      });

      // Hovering 3D Crossed-Microphone Mute Emblem (6 articulated struts)
      // 0: mic capsule body, 1: dark mesh grille band, 2: left cradle arm,
      // 3: right cradle arm, 4: base stem, 5: bold 45-deg #FFE0E0 slash bar
      d.muteEmblem = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 6,
        life: totalDur,
        colorA: PAL.e.mid,
        colorB: PAL.e.core,
        hdr: 1.8,
      });

      // Beat 5 aftermath: 6 muted grey-red waveform release sparks
      d.releaseSparks = ctx.burstInstanced('glint', {
        origin: { x: tx, y: 1.65, z: tz },
        count: 6,
        delay: sustainEnd,
        life: 0.33,
        speedMin: 1.4,
        speedMax: 3.0,
        upMin: 0.3,
        upMax: 1.4,
        gravity: 0.8,
        scaleMin: 0.16,
        scaleMax: 0.28,
        colorA: PAL.e.core,
        colorB: PAL.e.warn,
        hdr: 1.65,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Track live enemy champion head socket throughout 1100ms silence
      if (d.targetId != null) {
        const tEnt = k.ent(d.targetId);
        if (tEnt && !tEnt.dead) {
          k.socketPos(d.targetId, 'head', _v0);
          d.tx = _v0.x; d.ty = _v0.y; d.tz = _v0.z;
          if (d.soundSuction) d.soundSuction.setOrigin(d.tx, d.ty + 0.35, d.tz);
        }
      }

      if (t < d.holdEnd) d.climaxFired = false;
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        triggerPost(
          k,
          d.tx,
          d.ty + 0.45,
          d.tz,
          0.28,
          PAL.e.mid,
          PAL.e.core,
          0.26,
          0.24,
          0.20,
          0.14,
          0.014,
          0,
          0.055,
          0,
          0.22,
          0.15,
        );
        k.bloomPulse(0.44, 0.14);
        k.lightWorld(d.tx, d.ty + 0.55, d.tz, PAL.e.midHex, 9.0, 0.22);
        k.shake(0.055);
      }

      const imploded = t >= d.holdEnd;
      const coreY = d.ty + 0.48;
      const aft = beats.aftermath;
      const fade = 1.0 - aft;

      // Immediate thin acoustic-cut beam (Beat 1 -> early Beat 3)
      if (d.cutBeam) {
        const beamU = remap(t, 0, 0.16);
        const vis = beamU < 1.0;
        const len = vis ? orientBeamMesh(d.cutBeam.mesh, d.srcX, d.srcY, d.srcZ, d.tx, coreY, d.tz) : 0;
        const wBeam = lerp(0.28, 0.08, beamU) * (1.0 - beats.holdDip * 0.45);
        d.cutBeam
          .setVisible(vis && len > 0.05)
          .setScale(wBeam, wBeam, Math.max(0.01, len))
          .setProgress(easeOutExpo(clamp01(t / 0.035)))
          .setOpacity(vis ? (1.0 - smoothstep(0.35, 1.0, beamU)) * 0.90 : 0)
          .setHdr(PAL.e.hdr)
          .setTime(t);
      }

      // Dark translucent acoustic-vacuum dampening sphere
      if (d.dampSphere) {
        let s;
        if (!imploded) {
          // Collapsing inward tightly during 55ms audio-cut implosion
          s = lerp(0.95, 0.14, easeInCubic(clamp01(t / d.holdEnd)));
        } else if (aft <= 0.001) {
          const snap = easeOutBack(remap(t, d.holdEnd, d.holdEnd + 0.14));
          s = lerp(0.14, 0.64, clamp01(snap)) + Math.sin(t * 6.5) * 0.025;
        } else {
          // Gentle outward pop on silence release
          s = lerp(0.64, 1.08, easeOutQuad(aft));
        }
        d.dampSphere
          .setVisible(fade > 0.01)
          .setPos(d.tx, coreY, d.tz)
          .setRot(t * 0.4, -t * 1.1, 0)
          .setScale(s, s, s)
          .setOpacity(clamp01(fade * (imploded ? 0.84 : 0.68)))
          .setDissolve(aft)
          .setHdr(lerp(1.35, PAL.e.hdr, beats.climax))
          .setTime(t);
      }

      // Equatorial photon-ring singularity disc
      if (d.photonDisc) {
        const snap = easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.16));
        const rDisc = imploded
          ? lerp(0.24, 0.86, snap) * (1.0 + aft * 0.35)
          : lerp(0.95, 0.16, easeInQuad(clamp01(t / d.holdEnd)));
        d.photonDisc
          .setVisible(fade > 0.01)
          .setPos(d.tx, coreY, d.tz)
          .setRot(0.24, t * 2.4, -0.18)
          .setScale(rDisc, rDisc * 0.6, rDisc)
          .setOpacity(clamp01(fade * (0.55 + beats.climax * 0.45)))
          .setDissolve(aft)
          .setHdr(lerp(1.45, PAL.e.hdr, beats.climax))
          .setTime(t);
      }

      // Concentric waveform ring (0.95m telegraph implosion -> release pulse pop)
      if (d.waveRing) {
        let wr = 0.95;
        let wOp = 0;
        let wy = d.ty * 0.08 + 0.06;
        if (!imploded) {
          const iu = clamp01(t / d.holdEnd);
          wr = lerp(0.98, 0.22, easeInQuad(iu));
          wOp = 0.92;
          wy = lerp(0.08, coreY, iu);
        } else if (beats.climax > 0.02) {
          const cu = remap(t, d.holdEnd, d.holdEnd + 0.16);
          wr = lerp(0.24, 1.15, easeOutExpo(cu));
          wOp = (1.0 - cu) * 0.92;
          wy = coreY;
        } else if (aft > 0.001) {
          wr = lerp(0.60, 1.38, easeOutQuad(aft));
          wOp = (1.0 - aft) * 0.72;
          wy = coreY;
        }
        d.waveRing
          .setVisible(wOp > 0.01)
          .setPos(d.tx, wy, d.tz)
          .setRot(-HALF_PI, 0, t * 3.5)
          .setScale(wr, wr, 1)
          .setOpacity(clamp01(wOp))
          .setTime(t);
      }

      // Hovering 3D Crossed-Microphone Mute Emblem rotating above target head
      if (d.muteEmblem) {
        const show = imploded && fade > 0.01;
        const pop = show ? clamp01(easeOutBack(remap(t, d.holdEnd, d.holdEnd + 0.12))) * fade : 0;
        const emY = coreY + 0.06 + Math.sin(t * 4.5) * 0.04;
        const spinY = t * 1.9;
        const cosY = Math.cos(spinY);
        const sinY = Math.sin(spinY);
        const s = pop;

        // 0: Microphone capsule body (#8893A6)
        d.muteEmblem.setInstance(0, d.tx, emY + 0.08 * s, d.tz, 0, spinY, 0, 0.13 * s, 0.24 * s, 0.13 * s, PAL.e.midHex, 1.0);
        // 1: Dark grille band (#222938)
        d.muteEmblem.setInstance(1, d.tx, emY + 0.14 * s, d.tz, 0, spinY, 0, 0.145 * s, 0.09 * s, 0.145 * s, PAL.e.darkHex, 0.85);
        // 2 & 3: U-cradle left & right arms
        const armOff = 0.12 * s;
        d.muteEmblem.setInstance(2, d.tx + cosY * armOff, emY + 0.01 * s, d.tz - sinY * armOff, 0, spinY, 0, 0.032 * s, 0.16 * s, 0.032 * s, PAL.e.midHex, 0.95);
        d.muteEmblem.setInstance(3, d.tx - cosY * armOff, emY + 0.01 * s, d.tz + sinY * armOff, 0, spinY, 0, 0.032 * s, 0.16 * s, 0.032 * s, PAL.e.midHex, 0.95);
        // 4: Cradle floor & stand stem
        d.muteEmblem.setInstance(4, d.tx, emY - 0.10 * s, d.tz, 0, spinY, 0, 0.24 * s, 0.036 * s, 0.04 * s, PAL.e.midHex, 0.95);
        // 5: Bold glowing 45-degree #FFE0E0 (2.6x) crossed slash bar
        d.muteEmblem.setInstance(
          5,
          d.tx + sinY * 0.08 * s,
          emY + 0.04 * s,
          d.tz + cosY * 0.08 * s,
          0,
          spinY,
          0.7854,
          0.56 * s,
          0.055 * s,
          0.055 * s,
          PAL.e.coreHex,
          lerp(1.85, PAL.e.hdr, beats.climax),
        );
      }
    },
  });
}

const e = {
  upgraded: true,
  topology: 'Gravitational Singularity',

  cast(k, m) {
    if (m && m.sid) {
      k.recoil(m.sid, 'e', 0.55);
      k.pulseRim(m.sid, PAL.e.midHex, 1.0, 0.22);
    }
    return false; // preserve router.js -> land() dispatch without duplicating beam/impact
  },

  land(k, m, x, y) {
    spawnMuteSingularity(k, m, x, y);
  },
};

// =============================================================================
// R — Community Guidelines (`zone`, `ground`, `fx: 'noFlyZone'`)
// Topology: Orthogonal Cage
// Massive crimson-slate octagonal no-fly perimeter + 8 angled laser stanchions
// + crossed-arrow ground stencils + anti-flight deny tether beams
// Palette: #360E14 / #E04848 / #FFFFFF (3.0x)
// =============================================================================

function spawnDenyTethers(k, zone, targetId, fxFallback, fzFallback) {
  let fx = fxFallback;
  let fz = fzFallback;
  if (targetId != null && k.ent(targetId)) {
    k.socketPos(targetId, 'feet', _v0);
    fx = _v0.x; fz = _v0.z;
  }

  // Pick 2 nearest stanchion vertices on the octagonal perimeter
  let p1x = fx + 1.8, p1z = fz;
  let p2x = fx - 1.8, p2z = fz;
  if (zone) {
    let best1 = 1e9, best2 = 1e9;
    let i1 = 0, i2 = 1;
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * TAU + PI / 8;
      const sx = zone.wx + Math.cos(ang) * zone.rWorld;
      const sz = zone.wz + Math.sin(ang) * zone.rWorld;
      const d2 = (sx - fx) * (sx - fx) + (sz - fz) * (sz - fz);
      if (d2 < best1) {
        best2 = best1; i2 = i1;
        best1 = d2; i1 = i;
      } else if (d2 < best2) {
        best2 = d2; i2 = i;
      }
    }
    const a1 = (i1 / 8) * TAU + PI / 8;
    const a2 = (i2 / 8) * TAU + PI / 8;
    p1x = zone.wx + Math.cos(a1) * zone.rWorld;
    p1z = zone.wz + Math.sin(a1) * zone.rWorld;
    p2x = zone.wx + Math.cos(a2) * zone.rWorld;
    p2z = zone.wz + Math.sin(a2) * zone.rWorld;
  }

  k.lightWorld(fx, 0.55, fz, PAL.r.midHex, 7.5, 0.24);
  if (targetId != null) {
    k.pulseRim(targetId, PAL.r.midHex, 1.4, 0.30);
  }

  k.spawnEffect({
    dur: 0.38,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.020,
    climaxEnd: 0.11,
    sustainEnd: 0.26,
    hdrPeak: 2.8,
    onInit(ctx) {
      const d = ctx.data;
      d.targetId = targetId;
      d.fx = fx; d.fz = fz;
      d.p1x = p1x; d.p1z = p1z;
      d.p2x = p2x; d.p2z = p2z;

      // Two taut 2.8x crimson-white anti-flight laser tether beams
      d.tetherA = ctx.lightning({
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 5.5,
        hdrBoost: 2.8,
        additive: true,
      });
      d.tetherB = ctx.lightning({
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 5.5,
        hdrBoost: 2.8,
        additive: true,
      });

      // Crisp crimson X lock flash at enemy feet
      d.xLock = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 2,
        life: 0.38,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.6,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: fx, y: 0.25, z: fz },
        count: k.lite ? 4 : 8,
        delay: 0.01,
        life: 0.28,
        speedMin: 1.8,
        speedMax: 4.0,
        upMin: 0.6,
        upMax: 2.2,
        gravity: 3.0,
        scaleMin: 0.18,
        scaleMax: 0.34,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.6,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.targetId != null && k.ent(d.targetId)) {
        k.socketPos(d.targetId, 'feet', _v0);
        d.fx = _v0.x; d.fz = _v0.z;
      }

      const fade = 1.0 - beats.aftermath;
      const stepSeed = Math.floor(t * 24) + 11;
      _v2.set(d.fx, 0.18, d.fz);
      _lOpts.cameraPos = ctx.cameraPos;
      _lOpts.jitter = 0.04; // taut anti-flight laser rail
      _lOpts.widthStart = 0.12;
      _lOpts.widthEnd = 0.09;
      _lOpts.archY = 0.0;

      if (d.tetherA) {
        _v1.set(d.p1x, 1.05, d.p1z);
        _lOpts.seed = stepSeed;
        d.tetherA.update(_v1, _v2, _lOpts);
        d.tetherA.setOpacity(clamp01(fade * 0.98)).setHdr(2.8).setTime(t);
      }
      if (d.tetherB) {
        _v1.set(d.p2x, 1.05, d.p2z);
        _lOpts.seed = stepSeed + 37;
        d.tetherB.update(_v1, _v2, _lOpts);
        d.tetherB.setOpacity(clamp01(fade * 0.98)).setHdr(2.8).setTime(t);
      }

      if (d.xLock) {
        const s = lerp(0.55, 1.05, easeOutExpo(clamp01(t / 0.10))) * fade;
        const col = beats.climax > 0.35 ? PAL.r.coreHex : PAL.r.midHex;
        const hdr = lerp(1.9, 2.8, beats.climax);
        d.xLock.setInstance(0, d.fx, 0.09, d.fz, 0, 0.7854, 0, 1.05 * s, 0.045, 0.12 * s, col, hdr);
        d.xLock.setInstance(1, d.fx, 0.09, d.fz, 0, -0.7854, 0, 1.05 * s, 0.045, 0.12 * s, col, hdr);
      }
    },
  });
}

function spawnNoFlyZone(k, m, xSim, ySim) {
  const tid = m && m.tid ? m.tid : null;
  const sid = m && m.sid ? m.sid : null;
  if (tid && activeZones.has(tid)) {
    const existing = activeZones.get(tid);
    if (existing.handle && existing.handle.isAlive()) return;
    activeZones.delete(tid);
  }

  const wx = xSim * S;
  const wz = ySim * S;
  const rWorld = Math.max(1.2, (m && fin(m.r) ? m.r : 360) * S);
  const delayDur = Math.max(0.15, (m && fin(m.delay) ? m.delay : 300) / 1000);
  const activeDur = Math.max(1.0, (m && fin(m.ms) ? m.ms : 4500) / 1000);
  const tickSec = Math.max(0.1, (m && fin(m.tickMs) ? m.tickMs : 250) / 1000);
  const holdStart = Math.max(0.05, delayDur - 0.090); // exact 90ms lockdown-buzzer hold [210ms, 300ms]
  const sustainEnd = delayDur + activeDur; // 4.800s
  const totalDur = sustainEnd + 0.500; // 5.300s including sequential rail shutdown & flowmap erosion

  // Beat 1: overhead ban-hammer lockdown slam recoil + crimson rim pulse
  if (sid) {
    k.recoil(sid, 'r', 1.0);
    k.pulseRim(sid, PAL.r.midHex, 1.6, 0.45);
  }

  const zoneRec = { handle: null, tid, sid, wx, wz, rWorld };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: holdStart * 0.72,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delayDur, // exact 300ms impact slam
    climaxEnd: delayDur + 0.12,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.zone = zoneRec;
      d.wx = wx;
      d.wz = wz;
      d.rWorld = rWorld;
      d.delayDur = delayDur;
      d.holdStart = holdStart;
      d.sustainEnd = sustainEnd;
      d.tickSec = tickSec;
      d.climaxFired = false;

      // Perimeter DEPTH_FADE_GLSL floor contact seam skirt (low interior alpha)
      d.perimeterSeam = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 3.1,
        contactWidth: 0.75,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // 2-phase curl-flowmap outer perimeter floor border (erodes to dark scorch ticks in Beat 5)
      d.floorBorder = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.dark,
        hot: PAL.r.core,
        swirlTwist: 0.35,
        spinSpeed: 0.32,
        radialSpeed: 0.08,
        flowStrength: 0.16,
        noiseScaleU: 8.0,
        noiseScaleV: 1.4,
        innerFade: 0.74,
        outerFade: 0.99,
        serration: 0.10,
        hdrBoost: 1.65,
        additive: false,
      });

      // Subtle low-alpha octagonal/orthogonal floor stencil reticle (keeps silhouettes clean)
      d.floorSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.18,
        primary: PAL.r.mid,
        secondary: PAL.r.slate,
        core: PAL.r.core,
      });

      // 2-frame perimeter lock slam ring (climax burst)
      d.slamRing = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 4.2,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Instanced Group A (24 boxes, safe on desktop & mobile):
      // 0..7   : 8 angled steel-crimson laser stanchion pylons
      // 8..15  : 8 floor socket collars
      // 16..23 : 8 lower horizontal crimson laser rails (y = 0.52m)
      d.cageA = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 24,
        life: totalDur,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 1.8,
      });

      // Instanced Group B (12 boxes, safe on desktop & mobile):
      // 0..7   : 8 upper horizontal crimson laser rails (y = 1.18m)
      // 8..11  : 4 central crossed-arrow no-fly ground stencil bars
      d.cageB = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 12,
        life: totalDur,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 1.8,
      });

      // Perimeter lock spark burst on 300ms slam
      d.lockGlints = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.45, z: wz },
        count: k.lite ? 8 : 16,
        delay: delayDur,
        life: 0.36,
        spreadRadius: rWorld * 0.92,
        speedMin: 1.5,
        speedMax: 3.8,
        upMin: 1.0,
        upMax: 3.2,
        gravity: 2.2,
        scaleMin: 0.22,
        scaleMax: 0.40,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: PAL.r.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < d.delayDur) d.climaxFired = false;
      if (!d.climaxFired && t >= d.delayDur) {
        d.climaxFired = true;
        triggerPost(
          k,
          d.wx,
          0.95,
          d.wz,
          0.38,
          PAL.r.mid,
          PAL.r.core,
          0.38,
          0.34,
          0.28,
          0.20,
          0.018,
          0.55,
          0.050,
          0,
        );
        k.bloomPulse(0.54, 0.20);
        k.lightWorld(d.wx, 1.4, d.wz, PAL.r.midHex, 15.0, 0.36);
        k.shake(0.16);
      }

      const locked = t >= d.delayDur;
      const aft = beats.aftermath; // [sustainEnd..totalDur] over 500ms
      const fade = 1.0 - aft;

      // Crisp 250ms authoritative tick pulse during active lockdown
      let tickPulse = 0;
      if (locked && aft < 0.01) {
        const sinceTick = (t - d.delayDur) % d.tickSec;
        tickPulse = Math.exp(-sinceTick * 16.0);
      }

      // 2-frame white-hot perimeter slam intensity (first ~38ms after 300ms lock)
      const twoFrameFlash = locked ? 1.0 - smoothstep(0.0, 0.042, t - d.delayDur) : 0;

      // Perimeter DEPTH_FADE_GLSL floor contact seam skirt
      if (d.perimeterSeam) {
        const seamH = locked ? (0.48 + twoFrameFlash * 0.55) * fade : 0.14;
        d.perimeterSeam
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.02, d.wz)
          .setRot(0, t * 0.18, 0)
          .setScale(d.rWorld, seamH, d.rWorld)
          .setOpacity(clamp01(fade * (locked ? (0.34 + twoFrameFlash * 0.55 + tickPulse * 0.14) : 0.22)))
          .setDissolve(aft)
          .setHdr(lerp(1.45, PAL.r.hdr, twoFrameFlash + tickPulse * 0.25))
          .setTime(t);
      }

      // 2-phase curl-flowmap floor border (erodes to dark #360E14 scorch ticks in Beat 5)
      if (d.floorBorder) {
        const bScale = locked ? d.rWorld * 1.03 : lerp(d.rWorld * 1.09, d.rWorld * 1.01, clamp01(t / d.delayDur));
        d.floorBorder
          .setVisible(fade > 0.01)
          .setPos(d.wx, 0.045, d.wz)
          .setScale(bScale, 1, bScale)
          .setOpacity(clamp01(fade * (locked ? 0.85 : 0.55)))
          .setDissolve(aft)
          .setHdr(lerp(1.25, PAL.r.hdr, twoFrameFlash))
          .setTime(t);
      }

      // Low-alpha (<= 0.18) central orthogonal floor reticle so teamfight silhouettes remain crisp
      if (d.floorSigil) {
        const sOp = fade * (locked ? (0.14 + tickPulse * 0.08 + twoFrameFlash * 0.25) : 0.15);
        d.floorSigil
          .setVisible(sOp > 0.01)
          .setPos(d.wx, 0.052, d.wz)
          .setRot(-HALF_PI, 0, PI / 8)
          .setScale(d.rWorld * 0.96, d.rWorld * 0.96, 1)
          .setOpacity(clamp01(sOp))
          .setTime(t);
      }

      // 2-frame perimeter slam shock ring
      if (d.slamRing) {
        const ru = remap(t, d.delayDur, d.delayDur + 0.28);
        const vis = locked && ru < 1.0;
        const rs = lerp(d.rWorld * 0.72, d.rWorld * 1.12, easeOutExpo(ru));
        d.slamRing
          .setVisible(vis)
          .setPos(d.wx, 0.22 + ru * 0.35, d.wz)
          .setRot(0, t * 2.4, 0)
          .setScale(rs, 1.0, rs)
          .setOpacity(vis ? (1.0 - smoothstep(0.25, 1.0, ru)) * 0.95 : 0)
          .setHdr(PAL.r.hdr)
          .setTime(t);
      }

      // Octagonal stanchions, sockets, twin horizontal laser rails, and crossed-arrow stencil
      const R = d.rWorld;
      const edgeLen = 2.0 * R * Math.sin(PI / 8); // exact octagon chord length
      const retractU = smoothstep(0.15, 0.95, aft);

      // Compute stanchion vertical offset: descend -> 90ms hover at 0.25m -> slam to 0 -> retract
      let stanchionLift = 0.0;
      if (t < d.holdStart) {
        stanchionLift = lerp(1.95, 0.25, easeOutCubic(clamp01(t / d.holdStart)));
      } else if (!locked) {
        // 90ms lockdown-buzzer hold suspended 0.25m above sockets
        const hu = remap(t, d.holdStart, d.delayDur);
        stanchionLift = 0.25 * (1.0 - 0.18 * easeInQuad(hu));
      } else {
        stanchionLift = -retractU * 1.65;
      }

      const stanchionH = 1.52 * (1.0 - retractU * 0.75);
      const lean = 0.20; // inward containment lean (radians)

      for (let i = 0; i < 8; i += 1) {
        const ang0 = (i / 8) * TAU + PI / 8;
        const ang1 = ((i + 1) / 8) * TAU + PI / 8;
        const x0 = d.wx + Math.cos(ang0) * R;
        const z0 = d.wz + Math.sin(ang0) * R;
        const x1 = d.wx + Math.cos(ang1) * R;
        const z1 = d.wz + Math.sin(ang1) * R;

        // Sequential rail shutdown around the octagon over first 300ms of Beat 5
        const railCutoff = (i / 8) * 0.60;
        const railAlive = locked
          ? 1.0 - smoothstep(railCutoff, railCutoff + 0.14, aft)
          : 0.0;

        if (d.cageA) {
          // 0..7: Angled steel-crimson stanchion posts leaning radially inward
          const rx = -Math.sin(ang0) * lean;
          const rz = Math.cos(ang0) * lean;
          const postCol = twoFrameFlash > 0.25
            ? PAL.r.coreHex
            : (tickPulse > 0.55 ? PAL.r.midHex : PAL.r.darkHex);
          const postHdr = twoFrameFlash > 0.25 ? PAL.r.hdr : lerp(0.85, 1.45, tickPulse);
          const pVis = stanchionH > 0.05 && fade > 0.01;
          d.cageA.setInstance(
            i,
            x0,
            Math.max(0.02, stanchionLift + stanchionH * 0.5),
            z0,
            rx,
            -ang0,
            rz,
            pVis ? 0.14 : 0,
            pVis ? stanchionH : 0,
            pVis ? 0.16 : 0,
            postCol,
            postHdr,
          );

          // 8..15: Octagonal floor socket collars
          const sockS = (1.0 - retractU * 0.85) * (locked ? 1.0 : lerp(0.45, 1.0, clamp01(t / d.holdStart)));
          const sockCol = twoFrameFlash > 0.2 ? PAL.r.coreHex : (tickPulse > 0.45 ? PAL.r.midHex : PAL.r.slateHex);
          d.cageA.setInstance(
            8 + i,
            x0,
            0.04,
            z0,
            0,
            -ang0,
            0,
            0.34 * sockS,
            0.08 * sockS,
            0.34 * sockS,
            sockCol,
            lerp(0.95, PAL.r.hdr, twoFrameFlash + tickPulse * 0.35),
          );

          // 16..23: Lower horizontal crimson laser rails (y = 0.52m)
          const mx = (x0 + x1) * 0.5;
          const mz = (z0 + z1) * 0.5;
          const railYaw = Math.atan2(x1 - x0, z1 - z0);
          // During 90ms hold, subtle inward-contracting warning beams; after lock, taut full rails
          const holdWarn = (!locked && t >= d.holdStart) ? remap(t, d.holdStart, d.delayDur) : 0;
          const lScale = locked ? railAlive : holdWarn * 0.65;
          const lThick = (0.065 + twoFrameFlash * 0.075 + tickPulse * 0.022) * lScale;
          const railCol = twoFrameFlash > 0.25 ? PAL.r.coreHex : PAL.r.midHex;
          const railHdr = lerp(1.55, PAL.r.hdr, twoFrameFlash + tickPulse * 0.35);
          d.cageA.setInstance(
            16 + i,
            mx,
            locked ? 0.52 : lerp(0.75, 0.52, holdWarn),
            mz,
            0,
            railYaw,
            0,
            lThick,
            lThick,
            lScale > 0.01 ? edgeLen * (locked ? 1.0 : lerp(0.55, 1.0, holdWarn)) : 0,
            railCol,
            railHdr,
          );
        }

        if (d.cageB) {
          // 0..7: Upper horizontal crimson laser rails (y = 1.18m)
          const mx = (x0 + x1) * 0.5;
          const mz = (z0 + z1) * 0.5;
          const railYaw = Math.atan2(x1 - x0, z1 - z0);
          // Inset slightly to match inward-leaning stanchions at y=1.18m
          const inset = 1.0 - (1.18 * Math.sin(lean)) / Math.max(1.0, R);
          const uScale = railAlive;
          const uThick = (0.060 + twoFrameFlash * 0.070 + tickPulse * 0.024) * uScale;
          const uCol = twoFrameFlash > 0.2 ? PAL.r.coreHex : PAL.r.midHex;
          const uHdr = lerp(1.65, PAL.r.hdr, twoFrameFlash + tickPulse * 0.4);
          d.cageB.setInstance(
            i,
            d.wx + (mx - d.wx) * inset,
            1.18,
            d.wz + (mz - d.wz) * inset,
            0,
            railYaw,
            0,
            uThick,
            uThick,
            uScale > 0.01 ? edgeLen * inset : 0,
            uCol,
            uHdr,
          );
        }
      }

      // Central bold crossed-arrow no-fly floor stencil (4 low-profile bars in cageB 8..11)
      if (d.cageB) {
        const stFade = fade * (locked ? 1.0 : 0.72);
        const stS = (R * 0.38) * stFade;
        const stCol = twoFrameFlash > 0.25 ? PAL.r.coreHex : PAL.r.midHex;
        const stHdr = lerp(0.92, 1.75, twoFrameFlash + tickPulse * 0.30);
        // 8: Horizontal arrow shaft (crossed-out dash symbol)
        d.cageB.setInstance(8, d.wx, 0.052, d.wz, 0, 0, 0, stS * 1.45, 0.018, 0.14 * stFade, PAL.r.slateHex, 0.85);
        // 9 & 10: Arrowhead chevrons pointing cleanly into +X tip
        d.cageB.setInstance(9, d.wx + stS * 0.52, 0.053, d.wz - stS * 0.22, 0, -0.7854, 0, stS * 0.66, 0.018, 0.14 * stFade, PAL.r.slateHex, 0.85);
        d.cageB.setInstance(10, d.wx + stS * 0.52, 0.053, d.wz + stS * 0.22, 0, 0.7854, 0, stS * 0.66, 0.018, 0.14 * stFade, PAL.r.slateHex, 0.85);
        // 11: Bold crimson diagonal prohibition slash crossing the dash arrow
        d.cageB.setInstance(11, d.wx, 0.058, d.wz, 0, 0.7854, 0, stS * 1.85, 0.022, 0.18 * stFade, stCol, stHdr);
      }
    },
    onDispose(ctx) {
      const z = ctx.data.zone;
      if (z && z.tid && activeZones.get(z.tid) === z) {
        activeZones.delete(z.tid);
        if (z.sid && casterZone.get(z.sid) === z.tid) casterZone.delete(z.sid);
      }
    },
  });

  zoneRec.handle = handle;
  const key = tid || (sid ? 'r:' + sid : 'r:lab');
  zoneRec.tid = key;
  activeZones.set(key, zoneRec);
  if (sid) casterZone.set(sid, key);
}

const r = {
  upgraded: true,
  topology: 'Orthogonal Cage',

  cast(k, m) {
    if (!m) return false;

    if (m.k === 'trapEnd') {
      const z = m.tid ? activeZones.get(m.tid) : null;
      if (z && z.handle && z.handle.isAlive()) z.handle.stop();
      if (m.tid) activeZones.delete(m.tid);
      return false;
    }

    if (m.k === 'deny') {
      const vid = m.id || m.tid || null;
      let fx = fin(m.x) ? m.x * S : 0;
      let fz = fin(m.y) ? m.y * S : 0;
      if (vid != null && k.ent(vid)) {
        k.socketPos(vid, 'feet', _v0);
        fx = _v0.x; fz = _v0.z;
      }
      const zone = findNearestZone(fx, fz, m.sid);
      spawnDenyTethers(k, zone, vid, fx, fz);
      return false;
    }

    const p = k.at(m);
    spawnNoFlyZone(k, m, p.x, p.y);
    return false; // preserve authoritative telegraph.js circle
  },

  land(k, m, x, y) {
    if (m && m.k === 'deny') {
      const vid = m.id || m.tid || null;
      const zone = findNearestZone(x * S, y * S, m.sid);
      spawnDenyTethers(k, zone, vid, x * S, y * S);
      return;
    }
    if (m && m.tid && activeZones.has(m.tid)) return;
    spawnNoFlyZone(k, m, x, y);
  },
};

export default {
  atk,
  q,
  w,
  e,
  r,
};

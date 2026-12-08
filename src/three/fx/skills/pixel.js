/**
 * Champion AAA 3D VFX Module: Pixel (`pixel`) — the Frontend Wizard.
 *
 * Implements locked 3D silhouettes, programmer-office motifs (CSS bounding-box
 * cursor, drafting caliper ruler laser fence, stepped 90-deg CSS flexbox rails,
 * Ctrl+Z undo scrub timeline, and JSX < /> DOM refactoring rail), 3-value HDR
 * palettes (bloom strictly on hot cores > 1.05), 5-beat choreography with
 * 50-110ms pre-impact holds, depth-softened shaders, and deterministic scrubbable
 * `evaluateAt(t)` timelines with zero per-frame allocations and zero Math.random().
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import { clamp01, easeInQuad, easeOutBack, easeOutCubic, easeOutExpo, lerp, remap, smoothstep } from '../vfx-kit/VfxTimeline.js';

const PI = Math.PI;
const TAU = PI * 2;
const HALF_PI = PI * 0.5;
const fin = Number.isFinite;

// Pre-allocated module-level scratch vectors & option objects (strict zero per-frame alloc)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vPost = new THREE.Vector3();

const _lOpts = {
  seed: 1,
  jitter: 0.16,
  widthStart: 0.12,
  widthEnd: 0.06,
  archY: 0,
};

const _impOpts = {
  worldPos: _vPost,
  dur: 0.3,
  washA: '#39c2ff',
  washB: '#e0faff',
  shockwave: 0,
  shockDur: 0.28,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.06,
  impactMode: 4,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

function clearImpactOpts() {
  _impOpts.dur = 0.3;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.28;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.06;
  _impOpts.impactMode = 4;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

// Active persistent handles indexed by wall oid / marked victim id / recent R cast
const activeWalls = new Map();
const activeGlitches = new Map();
const recentRCasts = new Map();

function hasGlitchBuff(ent) {
  if (!ent || !ent.buffs) return false;
  const s = String(ent.buffs);
  return s.includes('glitch');
}

function consumeGlitchMark(k, targetId, m) {
  let marked = !!(m && (m.detonate || m.glitch));
  if (targetId != null) {
    const rec = activeGlitches.get(targetId);
    if (rec) {
      marked = true;
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      activeGlitches.delete(targetId);
    }
    if (!marked && hasGlitchBuff(k.ent(targetId))) {
      marked = true;
    }
  }
  return marked;
}

function yawFromDir(dx, dz) {
  return Math.atan2(dx, dz);
}

// -----------------------------------------------------------------------------
// Glitch Mark Reticle & Amplified Detonation Helper (Shared by Q / W / R)
// -----------------------------------------------------------------------------

function spawnGlitchTag(k, victimId, wxFallback, wzFallback) {
  if (victimId != null) {
    const prev = activeGlitches.get(victimId);
    if (prev && prev.handle && prev.handle.isAlive()) {
      prev.handle.stop();
    }
    activeGlitches.delete(victimId);
  }

  const handle = k.spawnEffect({
    dur: 5.0,
    buildupEnd: 0.06,
    telegraphEnd: 0.06,
    holdStart: 0.06,
    holdEnd: 0.11,
    climaxEnd: 0.22,
    sustainEnd: 4.65,
    hdrPeak: 2.5,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.wy = 1.65;

      // Rotating 3D CSS Glitch bounding-box tag above victim head
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: '#102038',
        mid: '#ff4fa3',
        core: '#ffe6f4',
        hdrBoost: 1.5,
        fresnelPower: 2.0,
        additive: false,
      });

      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -1.4,
        primary: '#39c2ff',
        secondary: '#ff4fa3',
        core: '#ffe6f4',
      });

      d.sparks = ctx.burstInstanced('box', {
        origin: { x: wxFallback, y: 1.25, z: wzFallback },
        count: k.lite ? 3 : 5,
        delay: 0.05,
        life: 0.42,
        speedMin: 1.2,
        speedMax: 3.1,
        upMin: 0.8,
        upMax: 2.4,
        gravity: 5.5,
        scaleMin: 0.06,
        scaleMax: 0.12,
        colorA: '#ffe6f4',
        colorB: '#ff4fa3',
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null) {
        const ent = k.ent(d.vid);
        if (ent && ent.dead) {
          if (d.cage) d.cage.setVisible(false);
          if (d.reticle) d.reticle.setVisible(false);
          return;
        }
        if (ent) {
          k.socketPos(d.vid, 'head', _vA);
          d.wx = _vA.x;
          d.wy = _vA.y + 0.34;
          d.wz = _vA.z;
        }
      }

      const step24 = Math.floor(t * 24) / 24;
      const jitterX = Math.sin(step24 * 37.0) * 0.045 * (0.35 + beats.climax);
      const jitterZ = Math.cos(step24 * 29.0) * 0.045 * (0.35 + beats.climax);
      const env = beats.anticipation * 0.8 + beats.sustain + beats.climax * 0.6;
      const fade = 1.0 - beats.aftermath;

      if (d.cage) {
        const scl = (0.48 + 0.14 * beats.climax - 0.12 * beats.holdDip) * (0.35 + 0.65 * clamp01(env));
        d.cage
          .setVisible(fade > 0.01)
          .setPos(d.wx + jitterX, d.wy - scl * 0.5, d.wz + jitterZ)
          .setRot(0.18 * Math.sin(step24 * 12.0), step24 * 2.4, 0.12 * Math.cos(step24 * 9.0))
          .setScale(scl * 1.15, scl * 0.72, scl * 1.15)
          .setOpacity(clamp01(fade * 0.92))
          .setDissolve(beats.aftermath)
          .setHdr(1.15 + beats.climax * 1.35)
          .setTime(t);
      }

      if (d.reticle) {
        const rScl = 0.74 + 0.22 * beats.climax;
        d.reticle
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy + 0.04, d.wz)
          .setRot(-HALF_PI, 0, step24 * 1.8)
          .setScale(rScl, rScl, 1)
          .setOpacity(clamp01(fade * (0.65 + beats.climax * 0.55)))
          .setTime(t);
      }
    },
    onDispose() {
      if (victimId != null) {
        const cur = activeGlitches.get(victimId);
        if (cur && cur.handle === handle) activeGlitches.delete(victimId);
      }
    },
  });

  if (victimId != null && handle) {
    activeGlitches.set(victimId, { handle });
  }
}

function spawnGlitchDetonation(k, wx, wy, wz, power) {
  k.spawnEffect({
    dur: 0.46,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd: 0.06,
    climaxEnd: 0.14,
    sustainEnd: 0.26,
    hdrPeak: 2.8,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wy = wy;
      d.wz = wz;
      d.power = power;
      d.climaxFired = false;

      d.cube = ctx.mesh('solid', 'cageFrame', {
        dark: '#2b0d2c',
        mid: '#ff4fa3',
        core: '#fff0fa',
        hdrBoost: 2.6,
        fresnelPower: 1.8,
        additive: true,
      });

      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.2,
        primary: '#ff4fa3',
        secondary: '#39c2ff',
        core: '#fff0fa',
      });

      d.cubes = ctx.burstInstanced('box', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? 6 : 12,
        delay: 0.04,
        life: 0.40,
        speedMin: 2.4,
        speedMax: 6.2,
        upMin: 1.4,
        upMax: 4.0,
        gravity: 9.2,
        scaleMin: 0.09,
        scaleMax: 0.19,
        colorA: '#fff0fa',
        colorB: '#ff4fa3',
        hdr: 2.6,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < 0.06) d.climaxFired = false;
      if (!d.climaxFired && t >= 0.06) {
        d.climaxFired = true;
        clearImpactOpts();
        _vPost.set(d.wx, d.wy, d.wz);
        _impOpts.worldPos = _vPost;
        _impOpts.dur = 0.24;
        _impOpts.washA = '#ff4fa3';
        _impOpts.washB = '#fff0fa';
        _impOpts.shockwave = 0.26 * d.power;
        _impOpts.shockDur = 0.22;
        _impOpts.chroma = 0.018 * d.power;
        _impOpts.colorWash = 0.22 * d.power;
        _impOpts.flash = 0.26 * d.power;
        _impOpts.impactFrame = 0.55 * d.power;
        _impOpts.impactMode = 4;
        _impOpts.impactDur = 0.055;
        k.impactPost(_impOpts);
        k.bloomPulse(0.46, 0.14);
        k.lightWorld(d.wx, d.wy + 0.35, d.wz, 0xff4fa3, 5.2 * d.power, 0.22);
      }

      const snap = easeOutExpo(remap(t, 0.06, 0.24));
      const fade = 1.0 - beats.aftermath;

      if (d.cube) {
        const s = lerp(0.32, 1.35 * d.power, snap) * (1.0 - 0.35 * beats.holdDip);
        d.cube
          .setPos(d.wx, Math.max(0.06, d.wy - s * 0.5), d.wz)
          .setRot(0.35, t * 4.2, -0.25)
          .setScale(s, s, s)
          .setOpacity(clamp01(fade * (0.45 + beats.climax * 0.95)))
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }

      if (d.sigil) {
        const rs = lerp(0.55, 1.85 * d.power, snap);
        d.sigil
          .setPos(d.wx, 0.08, d.wz)
          .setRot(-HALF_PI, 0, t * 3.0)
          .setScale(rs, rs, 1)
          .setOpacity(clamp01(fade * (0.55 + beats.climax * 0.8)))
          .setTime(t);
      }
    },
  });
}

// -----------------------------------------------------------------------------
// AA — Basic Attack (Ranged 460 px) | Topology: Linear Rail
// Palette: #0A2438 (Dark) / #39C2FF (Mid) / #E0FAFF (Hot Core 2.1x) + #FF4FA3 whiskers
// -----------------------------------------------------------------------------

const atk = {
  upgraded: true,
  topology: 'Linear Rail',
  speed: 1650,

  fire(k, a, fromPos, toPos) {
    const sx = fromPos.x, sy = fromPos.y, sz = fromPos.z;
    const tx = toPos.x, ty = toPos.y, tz = toPos.z;
    const distWorld = Math.hypot(tx - sx, tz - sz);
    const windup = 0.035;
    const flightDur = Math.min(1.35, Math.max(0.055, distWorld / (1650 * k.S)));
    const totalDur = windup + flightDur + 0.09;

    // Beat 1 anticipation wrist snap + Fresnel rim pulse
    k.recoil(a.f, 'atk', 0.35);
    k.pulseRim(a.f, 0x39c2ff, 0.85, 0.16);

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: windup,
      telegraphEnd: windup,
      holdStart: windup * 0.6,
      holdEnd: windup,
      climaxEnd: windup + 0.04,
      sustainEnd: windup + flightDur,
      hdrPeak: 2.1,
      onInit(ctx) {
        const d = ctx.data;
        d.sx = sx; d.sy = sy; d.sz = sz;
        d.tx = tx; d.ty = ty; d.tz = tz;
        d.targetId = a.t;
        d.casterId = a.f;
        d.windup = windup;
        d.flightDur = flightDur;
        d.vanished = false;
        d.vanishT = -1;
        d.trailReady = false;
        d.prevT = -1;

        // Tight #39C2FF bounding-box convergence reticle at weapon_tip
        d.muzzleReticle = ctx.mesh('sigil', 'plane', {
          style: 5,
          spinDir: 1.6,
          primary: '#39c2ff',
          secondary: '#ff4fa3',
          core: '#e0faff',
        });

        // Rotating 3D CSS bounding-box cursor shard
        d.cursorShard = ctx.mesh('solid', 'cageFrame', {
          dark: '#0a2438',
          mid: '#39c2ff',
          core: '#e0faff',
          hdrBoost: 2.1,
          fresnelPower: 2.0,
          additive: false,
        });

        // Twin #FF4FA3 pixel-snapping whiskers via pooled ribbon trails
        d.whiskerL = ctx.trail({
          outer: '#2b0d2c',
          mid: '#ff4fa3',
          hot: '#e0faff',
          scrollSpeed: 4.0,
          hdrBoost: 1.55,
          additive: true,
        });
        d.whiskerR = k.lite ? null : ctx.trail({
          outer: '#2b0d2c',
          mid: '#ff4fa3',
          hot: '#e0faff',
          scrollSpeed: 4.0,
          hdrBoost: 1.55,
          additive: true,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;

        // Track live target chest if still alive; collapse cleanly if target vanishes mid-flight
        if (d.targetId != null && !d.vanished) {
          const tEnt = k.ent(d.targetId);
          if (tEnt && !tEnt.dead) {
            k.socketPos(d.targetId, 'chest', _vA);
            d.tx = _vA.x;
            d.ty = _vA.y;
            d.tz = _vA.z;
          } else if (t > d.windup) {
            d.vanished = true;
            d.vanishT = t;
          }
        }

        // Update launch origin during brief 35ms windup
        if (t <= d.windup && d.casterId != null && k.ent(d.casterId)) {
          k.socketPos(d.casterId, 'weapon_tip', _vA);
          d.sx = _vA.x; d.sy = _vA.y; d.sz = _vA.z;
        }

        const dx = d.tx - d.sx;
        const dy = d.ty - d.sy;
        const dz = d.tz - d.sz;
        const horizLen = Math.max(0.001, Math.hypot(dx, dz));
        const perpX = -dz / horizLen;
        const perpZ = dx / horizLen;
        const yaw = yawFromDir(dx, dz);

        // Beat 1: Tight bounding-box reticle converging on weapon_tip
        if (d.muzzleReticle) {
          const mu = remap(t, 0, d.windup + 0.05);
          const vis = t <= d.windup + 0.06;
          const rs = lerp(0.56, 0.16, easeOutCubic(clamp01(t / d.windup)));
          d.muzzleReticle
            .setVisible(vis)
            .setPos(d.sx, d.sy, d.sz)
            .setRot(0, yaw, t * 5.0)
            .setScale(rs, rs, 1)
            .setOpacity(vis ? (1.0 - smoothstep(0.65, 1.0, mu)) * 0.95 : 0)
            .setTime(t);
        }

        // Miss / Vanished mid-flight: crisp 4-pixel horizontal scanline blink collapse
        if (d.vanished) {
          const vu = remap(t, d.vanishT, d.vanishT + 0.08);
          const prog = clamp01((d.vanishT - d.windup) / d.flightDur);
          const px = lerp(d.sx, d.tx, prog);
          const py = lerp(d.sy, d.ty, prog);
          const pz = lerp(d.sz, d.tz, prog);
          if (d.cursorShard) {
            const alive = vu < 1.0;
            d.cursorShard
              .setVisible(alive)
              .setPos(px, py, pz)
              .setRot(0, yaw, 0)
              .setScale(lerp(0.42, 0.01, vu), 0.025, 0.04)
              .setOpacity(1.0 - vu)
              .setHdr(1.9)
              .setTime(t);
          }
          if (d.whiskerL) d.whiskerL.setOpacity(Math.max(0, 1.0 - vu * 1.5)).setTime(t);
          if (d.whiskerR) d.whiskerR.setOpacity(Math.max(0, 1.0 - vu * 1.5)).setTime(t);
          d.prevT = t;
          return;
        }

        const flyU = remap(t, d.windup, d.windup + d.flightDur);
        const inFlight = t >= d.windup && flyU < 1.0;
        const px = lerp(d.sx, d.tx, flyU);
        const py = lerp(d.sy, d.ty, flyU) + Math.sin(flyU * PI) * 0.08;
        const pz = lerp(d.sz, d.tz, flyU);

        // Rotating 3D CSS bounding-box cursor shard
        if (d.cursorShard) {
          if (t < d.windup) {
            const wu = clamp01(t / d.windup);
            const ws = lerp(0.08, 0.24, wu);
            d.cursorShard
              .setVisible(true)
              .setPos(d.sx, d.sy - ws * 0.5, d.sz)
              .setRot(0, yaw, wu * 1.2)
              .setScale(ws, ws, ws * 1.35)
              .setOpacity(0.9)
              .setHdr(1.25)
              .setTime(t);
          } else {
            const tailFade = 1.0 - remap(t, d.windup + d.flightDur, ctx.dur);
            const cs = 0.26 * (0.65 + 0.35 * tailFade);
            d.cursorShard
              .setVisible(tailFade > 0.01)
              .setPos(px, py - cs * 0.5, pz)
              .setRot(t * 7.5, yaw, t * 5.2)
              .setScale(cs, cs, cs * 1.45)
              .setOpacity(clamp01(tailFade))
              .setHdr(inFlight ? 2.1 : 1.4)
              .setTime(t);
          }
        }

        // Twin #FF4FA3 pixel-snapping whiskers (deterministic 6-point rebuild when scrubbing)
        const trailFade = t < d.windup ? 0 : (1.0 - remap(t, d.windup + d.flightDur, ctx.dur));
        if (d.whiskerL) {
          const isScrub = dt === 0 || !d.trailReady || t < d.prevT;
          if (t < d.windup) {
            d.whiskerL.setVisible(false);
            if (d.whiskerR) d.whiskerR.setVisible(false);
          } else if (isScrub) {
            // Reconstruct 6 crisp stepped whisker points analytically for scrub/pause accuracy
            const span = Math.min(0.085, t - d.windup);
            const steps = 6;
            for (let i = 0; i <= steps; i += 1) {
              const st = Math.max(d.windup, t - span * (1.0 - i / steps));
              const su = remap(st, d.windup, d.windup + d.flightDur);
              const qSnap = Math.floor(st * 24) % 2 === 0 ? 0.11 : 0.16;
              const bx = lerp(d.sx, d.tx, su);
              const by = lerp(d.sy, d.ty, su) + Math.sin(su * PI) * 0.08;
              const bz = lerp(d.sz, d.tz, su);
              _vB.set(bx + perpX * qSnap, by, bz + perpZ * qSnap);
              if (i === 0) d.whiskerL.reset(_vB);
              else d.whiskerL.push(_vB, ctx.cameraPos, 0.065);
              if (d.whiskerR) {
                _vC.set(bx - perpX * qSnap, by, bz - perpZ * qSnap);
                if (i === 0) d.whiskerR.reset(_vC);
                else d.whiskerR.push(_vC, ctx.cameraPos, 0.065);
              }
            }
            d.trailReady = true;
          } else {
            const qSnap = Math.floor(t * 24) % 2 === 0 ? 0.11 : 0.16;
            _vB.set(px + perpX * qSnap, py, pz + perpZ * qSnap);
            d.whiskerL.push(_vB, ctx.cameraPos, 0.065);
            if (d.whiskerR) {
              _vC.set(px - perpX * qSnap, py, pz - perpZ * qSnap);
              d.whiskerR.push(_vC, ctx.cameraPos, 0.065);
            }
          }
          d.whiskerL.setOpacity(clamp01(trailFade * 0.92)).setTime(t);
          if (d.whiskerR) d.whiskerR.setOpacity(clamp01(trailFade * 0.92)).setTime(t);
        }

        d.prevT = t;
      },
    });

    return windup + flightDur;
  },

  hit(k, a, hitPos) {
    const hx = hitPos.x, hy = hitPos.y, hz = hitPos.z;
    k.spawnEffect({
      dur: 0.24,
      buildupEnd: 0.015,
      telegraphEnd: 0.015,
      holdStart: 0.015,
      holdEnd: 0.03,
      climaxEnd: 0.09,
      sustainEnd: 0.14,
      hdrPeak: 2.1,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx; d.hy = hy; d.hz = hz;
        d.targetId = a ? a.t : null;

        // Crisp #E0FAFF 90-degree square alignment bracket around target chest for 90ms
        d.bracket = ctx.mesh('solid', 'cageFrame', {
          dark: '#0a2438',
          mid: '#39c2ff',
          core: '#e0faff',
          hdrBoost: 2.1,
          fresnelPower: 1.6,
          additive: true,
        });

        d.snapSigil = ctx.mesh('sigil', 'plane', {
          style: 5,
          spinDir: 0.0,
          primary: '#39c2ff',
          secondary: '#ff4fa3',
          core: '#e0faff',
        });

        // 4 seeded disintegrating 8-bit voxel shards alternating #39C2FF / #FF4FA3
        d.voxels = ctx.burstInstanced('box', {
          origin: { x: hx, y: hy, z: hz },
          count: 4,
          delay: 0.0,
          life: 0.23,
          speedMin: 1.8,
          speedMax: 4.0,
          upMin: 0.8,
          upMax: 2.2,
          gravity: 8.5,
          scaleMin: 0.075,
          scaleMax: 0.135,
          colorA: '#39c2ff',
          colorB: '#ff4fa3',
          hdr: 1.85,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.targetId != null && k.ent(d.targetId)) {
          k.socketPos(d.targetId, 'chest', _vA);
          d.hx = _vA.x; d.hy = _vA.y; d.hz = _vA.z;
        }

        // Crisp 90ms snap envelope then rapid dissolve within 240ms
        const snapVis = t <= 0.11;
        const bracketFade = 1.0 - smoothstep(0.06, 0.12, t);
        if (d.bracket) {
          const s = lerp(0.72, 0.44, easeOutExpo(clamp01(t / 0.09)));
          d.bracket
            .setVisible(snapVis)
            .setPos(d.hx, d.hy - s * 0.5, d.hz)
            .setRot(0, 0.785, 0)
            .setScale(s, s, s)
            .setOpacity(bracketFade * 0.95)
            .setHdr(2.1)
            .setTime(t);
        }

        if (d.snapSigil) {
          const sigFade = 1.0 - beats.aftermath;
          const rs = lerp(0.45, 0.95, easeOutExpo(clamp01(t / 0.11)));
          d.snapSigil
            .setVisible(sigFade > 0.01)
            .setPos(d.hx, d.hy, d.hz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(rs, rs, 1)
            .setOpacity(sigFade * 0.88)
            .setTime(t);
        }
      },
    });
  },
};

// -----------------------------------------------------------------------------
// Q — Laser Fence (`place`, drag) | Topology: Orthogonal Cage
// Palette: #102038 (Dark) / #39C2FF (Mid) / #FFE6F4 (Hot Core 2.5x)
// -----------------------------------------------------------------------------

const q = {
  upgraded: true,
  topology: 'Orthogonal Cage',

  cast(k, m) {
    // Handle early teardown from objEnd
    if (m.k === 'objEnd' && m.oid) {
      const old = activeWalls.get(m.oid);
      if (old && old.isAlive()) old.stop();
      activeWalls.delete(m.oid);
      return false;
    }

    // Handle enemy crossing hit (rehit 700ms): segment flash + 5000ms 3D Glitch tag
    if (m.k === 'hit') {
      const vid = m.id;
      const vp = vid != null ? k.ent(vid) : null;
      const wx = vp && fin(vp.x) ? vp.x * k.S : (fin(m.x) ? m.x * k.S : 0);
      const wz = vp && fin(vp.y) ? vp.y * k.S : (fin(m.y) ? m.y * k.S : 0);
      spawnGlitchTag(k, vid, wx, wz);

      // Crisp magenta ruler crossing flash
      k.spawnEffect({
        dur: 0.28,
        buildupEnd: 0.01,
        telegraphEnd: 0.01,
        holdStart: 0.01,
        holdEnd: 0.03,
        climaxEnd: 0.09,
        sustainEnd: 0.14,
        hdrPeak: 2.5,
        onInit(ctx) {
          ctx.data.flashBeam = ctx.mesh('beam', 'beam', {
            dark: '#102038',
            mid: '#ff4fa3',
            core: '#ffe6f4',
            scrollSpeed: 6.0,
            hdrBoost: 2.5,
            additive: true,
          });
          ctx.data.wx = wx;
          ctx.data.wz = wz;
        },
        onUpdate(t, _dt, beats, ctx) {
          const b = ctx.data.flashBeam;
          if (!b) return;
          const fade = 1.0 - beats.aftermath;
          b.setPos(ctx.data.wx, 0.05, ctx.data.wz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(0.95 + beats.climax * 0.7, 0.95 + beats.climax * 0.7, 1.35)
            .setOpacity(clamp01(fade * (0.65 + beats.climax * 0.7)))
            .setDissolve(beats.aftermath)
            .setHdr(2.5)
            .setTime(t);
        },
      });
      k.lightWorld(wx, 0.85, wz, 0xffe6f4, 3.6, 0.18);
      return false;
    }

    // Resolve drag endpoints (x, y) -> (x2, y2) with tap fallback (520 px span)
    const S = k.S;
    let ax, az, bx, bz;
    if (fin(m.x, m.y, m.x2, m.y2)) {
      ax = m.x * S; az = m.y * S;
      bx = m.x2 * S; bz = m.y2 * S;
    } else {
      const p = k.at(m);
      const me = k.me(m);
      const ang = Math.atan2(p.y - me.y, p.x - me.x) + HALF_PI;
      const halfL = 2.6;
      ax = p.x * S - Math.cos(ang) * halfL;
      az = p.y * S - Math.sin(ang) * halfL;
      bx = p.x * S + Math.cos(ang) * halfL;
      bz = p.y * S + Math.sin(ang) * halfL;
    }

    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.max(0.5, Math.hypot(dx, dz));
    const ux = dx / len;
    const uz = dz / len;
    const midX = (ax + bx) * 0.5;
    const midZ = (az + bz) * 0.5;
    const thickW = Math.max(0.32, (m.thick || 46) * S);
    const beamYaw = yawFromDir(ux, uz);
    const wallAng = Math.atan2(dz, dx);
    const dur = Math.max(1.2, (m.ms || 4000) / 1000);
    const oid = m.oid || null;

    // Beat 1 anticipation stylus sweep + Fresnel rim pulse
    k.recoil(m.sid, 'q', 0.42);
    k.pulseRim(m.sid, 0x39c2ff, 1.1, 0.25);

    if (oid && activeWalls.has(oid)) {
      const prev = activeWalls.get(oid);
      if (prev && prev.isAlive()) prev.stop();
      activeWalls.delete(oid);
    }

    const handle = k.spawnEffect({
      dur,
      buildupEnd: 0.055,
      telegraphEnd: 0.120,
      holdStart: 0.120,
      holdEnd: 0.185, // 65ms pylon drop-lock stillness clamp
      climaxEnd: 0.235,
      sustainEnd: Math.max(0.5, dur - 0.35),
      hdrPeak: 2.5,
      onInit(ctx) {
        const d = ctx.data;
        d.ax = ax; d.az = az;
        d.bx = bx; d.bz = bz;
        d.ux = ux; d.uz = uz;
        d.midX = midX; d.midZ = midZ;
        d.len = len;
        d.thickW = thickW;
        d.beamYaw = beamYaw;
        d.wallAng = wallAng;
        d.climaxFired = false;

        // Twin vertical drafting caliper pylons (#102038 dark / #39C2FF mid / #FFE6F4 rim)
        d.pylonA = ctx.mesh('solid', 'dropMonolith', {
          dark: '#102038',
          mid: '#39c2ff',
          core: '#ffe6f4',
          fresnelPower: 2.1,
          contactWidth: 0.55,
          hdrBoost: 1.6,
          additive: false,
        });
        d.pylonB = ctx.mesh('solid', 'dropMonolith', {
          dark: '#102038',
          mid: '#39c2ff',
          core: '#ffe6f4',
          fresnelPower: 2.1,
          contactWidth: 0.55,
          hdrBoost: 1.6,
          additive: false,
        });

        // 3 stacked horizontal CSS laser grid-lines (2 on lite)
        const beamPal = {
          dark: '#102038',
          mid: '#39c2ff',
          core: '#ffe6f4',
          scrollSpeed: 3.4,
          contactWidth: 0.5,
          hdrBoost: 1.85,
          additive: true,
        };
        d.laserBot = ctx.mesh('beam', 'beam', beamPal);
        d.laserMid = ctx.mesh('beam', 'beam', beamPal);
        d.laserTop = k.lite ? null : ctx.mesh('beam', 'beam', beamPal);

        // Translucent blueprint curtain spanning A -> B
        d.curtain = ctx.mesh('ribbon', 'plane', {
          outer: '#102038',
          mid: '#39c2ff',
          hot: '#ffe6f4',
          scrollSpeed: 1.8,
          hdrBoost: 1.25,
          additive: true,
        });

        // Dual drafting-caliper endpoint target ticks (1 on lite)
        d.tickA = ctx.mesh('sigil', 'plane', {
          style: 5,
          spinDir: 1.0,
          primary: '#39c2ff',
          secondary: '#ff4fa3',
          core: '#ffe6f4',
        });
        d.tickB = k.lite ? null : ctx.mesh('sigil', 'plane', {
          style: 5,
          spinDir: -1.0,
          primary: '#39c2ff',
          secondary: '#ff4fa3',
          core: '#ffe6f4',
        });

        // Draggable tick-mark ruler pips along the caliper span (zero extra draw calls)
        d.tickCount = k.lite ? 8 : 14;
        d.rulerTicks = ctx.swarmInstanced('box', {
          mode: 'custom',
          manual: true,
          count: d.tickCount,
          life: dur,
          colorA: '#39c2ff',
          colorB: '#ffe6f4',
          hdr: 1.5,
        });

        // Chalk-blue floor blueprint seam
        d.floorSeam = ctx.mesh('vortex', 'plane', {
          outer: '#102038',
          mid: '#39c2ff',
          inner: '#ff4fa3',
          hot: '#ffe6f4',
          swirlTwist: 0.08,
          spinSpeed: 0.12,
          radialSpeed: 0.04,
          flowStrength: 0.16,
          noiseScaleU: 5.0,
          noiseScaleV: 1.6,
          innerFade: 0.05,
          outerFade: 0.95,
          hdrBoost: 1.35,
          additive: true,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const holdEnd = 0.185;

        // Beat 3 Climax one-shot cue (scrub-safe reset on backward seek)
        if (t < holdEnd) d.climaxFired = false;
        if (!d.climaxFired && t >= holdEnd) {
          d.climaxFired = true;
          clearImpactOpts();
          _vPost.set(d.midX, 0.65, d.midZ);
          _impOpts.worldPos = _vPost;
          _impOpts.dur = 0.28;
          _impOpts.washA = '#39c2ff';
          _impOpts.washB = '#ffe6f4';
          _impOpts.shockwave = 0.18;
          _impOpts.shockDur = 0.26;
          _impOpts.flash = 0.20;
          _impOpts.colorWash = 0.12;
          k.impactPost(_impOpts);
          k.lightWorld(d.midX, 0.85, d.midZ, 0xffe6f4, 4.5, 0.26);
          k.shake(0.05);
        }

        // Beat 1-2: Vertical pylon drop from y=1.35 -> y=0, lock during 65ms holdDip, retract in Beat 5
        const dropU = easeOutCubic(remap(t, 0.04, 0.125));
        const dropY = lerp(1.35, 0.0, dropU);
        const retract = 1.0 - easeInQuad(beats.aftermath);
        const pylonH = 0.78 * retract * (1.0 - 0.08 * beats.holdDip);
        const pylonW = 0.26 * (1.0 + 0.18 * beats.climax);
        const pylonHdr = t >= holdEnd ? (1.15 + beats.climax * 1.35) : (0.95 - 0.4 * beats.holdDip);

        if (d.pylonA) {
          d.pylonA
            .setVisible(retract > 0.02)
            .setPos(d.ax, dropY, d.az)
            .setRot(0, d.beamYaw, 0)
            .setScale(pylonW, Math.max(0.01, pylonH), pylonW)
            .setOpacity(clamp01(dropU * retract))
            .setDissolve(beats.aftermath * 0.85)
            .setHdr(pylonHdr)
            .setTime(t);
        }
        if (d.pylonB) {
          d.pylonB
            .setVisible(retract > 0.02)
            .setPos(d.bx, dropY, d.bz)
            .setRot(0, d.beamYaw + PI, 0)
            .setScale(pylonW, Math.max(0.01, pylonH), pylonW)
            .setOpacity(clamp01(dropU * retract))
            .setDissolve(beats.aftermath * 0.85)
            .setHdr(pylonHdr)
            .setTime(t);
        }

        // Beat 1-2 Endpoint drafting-caliper target ticks (fade gently after ignition)
        const tickOp = clamp01(beats.anticipation + beats.telegraph * 0.9 + beats.climax * 0.9 + beats.sustain * 0.35) * retract;
        const tickScl = (0.72 - 0.18 * beats.holdDip + 0.25 * beats.climax);
        if (d.tickA) {
          d.tickA
            .setVisible(tickOp > 0.01)
            .setPos(d.ax, 0.06, d.az)
            .setRot(-HALF_PI, 0, -d.wallAng)
            .setScale(tickScl, tickScl, 1)
            .setOpacity(tickOp)
            .setTime(t);
        }
        if (d.tickB) {
          d.tickB
            .setVisible(tickOp > 0.01)
            .setPos(d.bx, 0.06, d.bz)
            .setRot(-HALF_PI, 0, -d.wallAng)
            .setScale(tickScl, tickScl, 1)
            .setOpacity(tickOp)
            .setTime(t);
        }

        // Beat 3-5: 3 stacked CSS laser grid-lines; step-shut from TOP -> MID -> BOT in aftermath
        const ignited = t >= holdEnd;
        const snapProg = ignited ? easeOutExpo(remap(t, holdEnd, holdEnd + 0.07)) : 0;
        const topErode = remap(beats.aftermath, 0.0, 0.38);
        const midErode = remap(beats.aftermath, 0.26, 0.68);
        const botErode = remap(beats.aftermath, 0.54, 1.0);
        const beamRadius = (0.28 + 0.24 * beats.climax);
        const beamHdr = 1.25 + beats.climax * 1.25;

        if (d.laserBot) {
          const op = ignited ? (1.0 - botErode) : (beats.telegraph * 0.28);
          d.laserBot
            .setVisible(op > 0.01)
            .setPos(d.ax, 0.28, d.az)
            .setRot(0, d.beamYaw, 0)
            .setScale(ignited ? beamRadius : 0.12, ignited ? beamRadius : 0.12, d.len)
            .setProgress(ignited ? snapProg : clamp01(t / 0.12))
            .setOpacity(op)
            .setDissolve(botErode)
            .setHdr(ignited ? beamHdr : 0.9)
            .setTime(t);
        }
        if (d.laserMid) {
          const op = ignited ? (1.0 - midErode) : 0;
          d.laserMid
            .setVisible(op > 0.01)
            .setPos(d.ax, 0.62, d.az)
            .setRot(0, d.beamYaw, 0)
            .setScale(beamRadius * 1.08, beamRadius * 1.08, d.len)
            .setProgress(snapProg)
            .setOpacity(op)
            .setDissolve(midErode)
            .setHdr(beamHdr * 1.05)
            .setTime(t);
        }
        if (d.laserTop) {
          const op = ignited ? (1.0 - topErode) : 0;
          d.laserTop
            .setVisible(op > 0.01)
            .setPos(d.ax, 0.96, d.az)
            .setRot(0, d.beamYaw, 0)
            .setScale(beamRadius * 0.92, beamRadius * 0.92, d.len)
            .setProgress(snapProg)
            .setOpacity(op)
            .setDissolve(topErode)
            .setHdr(beamHdr)
            .setTime(t);
        }

        // Translucent blueprint curtain between pylons
        if (d.curtain) {
          const cOp = ignited ? (0.32 + 0.35 * beats.climax) * (1.0 - beats.aftermath) : 0;
          d.curtain
            .setVisible(cOp > 0.01)
            .setPos(d.midX, 0.58, d.midZ)
            .setRot(0, -d.wallAng, 0)
            .setScale(d.len * snapProg, 0.86, 1)
            .setOpacity(cOp)
            .setDissolve(beats.aftermath)
            .setHdr(1.1 + beats.climax * 1.2)
            .setTime(t);
        }

        // Chalk-blue blueprint floor seam (spans exact 46 px width)
        if (d.floorSeam) {
          const fOp = clamp01(beats.telegraph * 0.55 + (ignited ? 0.55 : 0)) * (1.0 - beats.aftermath * 0.9);
          d.floorSeam
            .setVisible(fOp > 0.01)
            .setPos(d.midX, 0.04, d.midZ)
            .setRot(-HALF_PI, 0, -d.wallAng)
            .setScale(d.len, d.thickW, 1)
            .setOpacity(fOp)
            .setDissolve(beats.aftermath)
            .setHdr(ignited ? (1.05 + beats.climax * 1.1) : 0.85)
            .setTime(t);
        }

        // Draggable tick-mark ruler pips along the blueprint rail
        if (d.rulerTicks) {
          const vis = retract > 0.02;
          const cnt = d.rulerTicks.count;
          for (let i = 0; i < cnt; i += 1) {
            const frac = (i + 0.5) / cnt;
            const px = lerp(d.ax, d.bx, frac);
            const pz = lerp(d.az, d.bz, frac);
            const major = (i % 3 === 0);
            const hTick = (major ? 0.18 : 0.09) * retract;
            const py = ignited ? (major ? 1.06 : 0.10) : 0.07;
            const colHex = (beats.climax > 0.25 || major) ? 0xffe6f4 : 0x39c2ff;
            const hdr = beats.climax > 0.25 ? 2.5 : (ignited ? 1.35 : 0.95);
            if (!vis || (ignited && frac > snapProg)) {
              d.rulerTicks.setInstance(i, px, py, pz, 0, -d.wallAng, 0, 0, 0, 0, colHex, 0);
            } else {
              d.rulerTicks.setInstance(
                i,
                px, py, pz,
                0, -d.wallAng, 0,
                0.035, hTick, major ? 0.14 : 0.08,
                colHex, hdr,
              );
            }
          }
        }
      },
      onDispose() {
        if (oid && activeWalls.get(oid) === handle) activeWalls.delete(oid);
      },
    });

    if (oid && handle) activeWalls.set(oid, handle);
    return false;
  },

  land(k, m, x, y) {
    // Fallback if invoked directly without obj
    if (!fin(x, y)) return;
    k.light(x, y, 0.8, 0x39c2ff, 3.2, 0.22);
  },
};

// -----------------------------------------------------------------------------
// W — Flexbox Orbs (`target`, chain) | Topology: Stepped Fractal Arcs
// Palette: #1D123D (Dark) / #7EC8FF (Mid) / #FFF0FA (Hot Core 2.6x) + #FF4FA3 Glitch pop
// -----------------------------------------------------------------------------

function spawnFlexRailAndNode(k, sx, sy, sz, tx, ty, tz, targetId, casterId, isBounce, isGlitch, bounceIndex) {
  const dur = isBounce ? 0.64 : 0.78;
  const buildupEnd = isBounce ? 0.02 : 0.045;
  const telegraphEnd = isBounce ? 0.045 : 0.080;
  const holdStart = isBounce ? 0.045 : 0.080;
  const holdEnd = isBounce ? 0.095 : 0.135; // 55ms layout-collapse dip
  const climaxEnd = isBounce ? 0.145 : 0.185;
  const sustainEnd = isBounce ? 0.360 : 0.420;

  k.spawnEffect({
    dur,
    buildupEnd,
    telegraphEnd,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.sx = sx; d.sy = sy; d.sz = sz;
      d.tx = tx; d.ty = ty; d.tz = tz;
      d.targetId = targetId;
      d.casterId = casterId;
      d.isBounce = isBounce;
      d.isGlitch = isGlitch;
      d.holdEnd = holdEnd;
      d.climaxFired = false;
      d.elbowFlip = (bounceIndex % 2 === 0) ? 1 : -1;
      d.seedOffset = Math.floor(ctx.rng() * 997);

      // Beat 1 anticipation compact 3D flex-container cube at weapon_tip (primary cast only)
      d.casterBox = isBounce ? null : ctx.mesh('solid', 'cageFrame', {
        dark: '#1d123d',
        mid: '#7ec8ff',
        core: '#fff0fa',
        fresnelPower: 2.0,
        hdrBoost: 1.75,
        additive: false,
      });

      // Target 3D nested CSS container-box wireframe
      d.nodeBox = ctx.mesh('solid', 'cageFrame', {
        dark: '#1d123d',
        mid: isGlitch ? '#ff4fa3' : '#7ec8ff',
        core: '#fff0fa',
        fresnelPower: 1.9,
        hdrBoost: 2.4,
        additive: false,
      });

      // Alignment corner reticle on ground under target container
      d.alignSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.0,
        primary: isGlitch ? '#ff4fa3' : '#7ec8ff',
        secondary: '#1d123d',
        core: '#fff0fa',
      });

      // 90-degree stepped orthogonal flexbox alignment rail (two perpendicular legs meeting at right-angle corner)
      const railPal = {
        outer: '#1d123d',
        mid: isGlitch ? '#ff4fa3' : '#7ec8ff',
        hot: '#fff0fa',
        scrollSpeed: 5.5,
        hdrBoost: 2.6,
        additive: true,
      };
      d.railSegA = ctx.lightning(railPal);
      d.railSegB = k.lite ? null : ctx.lightning(railPal);

      // 6 seeded pixel shards drifting downward in Beat 5 aftermath
      d.shards = ctx.burstInstanced('box', {
        origin: { x: tx, y: ty, z: tz },
        count: isBounce ? (k.lite ? 3 : 4) : (k.lite ? 4 : 6),
        delay: holdEnd,
        life: Math.max(0.35, dur - holdEnd),
        speedMin: 1.4,
        speedMax: 3.6,
        upMin: 0.6,
        upMax: 2.0,
        gravity: 6.4,
        scaleMin: 0.075,
        scaleMax: 0.145,
        colorA: isGlitch ? '#ff4fa3' : '#7ec8ff',
        colorB: '#fff0fa',
        hdr: 2.1,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      if (!d.isBounce && t <= 0.08 && d.casterId != null && k.ent(d.casterId)) {
        k.socketPos(d.casterId, 'weapon_tip', _vA);
        d.sx = _vA.x; d.sy = _vA.y; d.sz = _vA.z;
      }
      if (d.targetId != null && k.ent(d.targetId)) {
        k.socketPos(d.targetId, 'chest', _vA);
        d.tx = _vA.x; d.ty = _vA.y; d.tz = _vA.z;
      }

      // Beat 3 Climax optical + light trigger
      if (t < d.holdEnd) d.climaxFired = false;
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        k.lightWorld(d.tx, d.ty + 0.35, d.tz, d.isGlitch ? 0xff4fa3 : 0x7ec8ff, d.isGlitch ? 6.2 : 4.2, 0.24);
        if (d.isGlitch) {
          spawnGlitchDetonation(k, d.tx, d.ty, d.tz, 1.15);
        } else if (!d.isBounce) {
          clearImpactOpts();
          _vPost.set(d.tx, d.ty, d.tz);
          _impOpts.worldPos = _vPost;
          _impOpts.dur = 0.22;
          _impOpts.washA = '#7ec8ff';
          _impOpts.washB = '#fff0fa';
          _impOpts.shockwave = 0.20;
          _impOpts.shockDur = 0.22;
          _impOpts.flash = 0.18;
          k.impactPost(_impOpts);
        }
      }

      // Beat 1 compact flex-container cube at weapon_tip
      if (d.casterBox) {
        const cFade = 1.0 - smoothstep(0.08, 0.22, t);
        const cScl = 0.34 * (1.0 - 0.45 * beats.holdDip) * cFade;
        d.casterBox
          .setVisible(cFade > 0.02)
          .setPos(d.sx, d.sy - cScl * 0.5, d.sz)
          .setRot(0, t * 4.5, 0)
          .setScale(cScl, cScl, cScl)
          .setOpacity(cFade * 0.92)
          .setHdr(1.5 + beats.anticipation * 0.6)
          .setTime(t);
      }

      // 24fps quantized stepped right-angle flexbox alignment rails
      const qFrame = Math.floor(t * 24) + d.seedOffset;
      const railFade = 1.0 - beats.aftermath;
      const railOp = clamp01(beats.telegraph * 0.55 + beats.climax * 1.1 + beats.sustain * 0.85) * railFade;
      const isGuide = t < d.holdEnd;

      // Build exact 90-degree orthogonal elbow in XZ plane
      const elbowX = d.elbowFlip > 0 ? d.tx : d.sx;
      const elbowZ = d.elbowFlip > 0 ? d.sz : d.tz;
      const elbowY = (d.sy + d.ty) * 0.5 + 0.12;

      if (d.railSegA) {
        if (railOp > 0.01) {
          _vB.set(d.sx, d.sy, d.sz);
          if (d.railSegB) {
            _vC.set(elbowX, elbowY, elbowZ);
          } else {
            _vC.set(d.tx, d.ty, d.tz);
          }
          _lOpts.seed = qFrame;
          _lOpts.jitter = isGuide ? 0.02 : 0.085;
          _lOpts.widthStart = isGuide ? 0.045 : (0.14 + 0.08 * beats.climax);
          _lOpts.widthEnd = isGuide ? 0.045 : (0.10 + 0.05 * beats.climax);
          _lOpts.archY = 0;
          d.railSegA
            .update(_vB, _vC, _lOpts)
            .setOpacity(railOp)
            .setDissolve(beats.aftermath)
            .setHdr(isGuide ? 1.05 : beats.hdrMul)
            .setTime(t);
        } else {
          d.railSegA.setVisible(false);
        }
      }

      if (d.railSegB) {
        if (railOp > 0.01) {
          _vC.set(elbowX, elbowY, elbowZ);
          _vD.set(d.tx, d.ty, d.tz);
          _lOpts.seed = qFrame + 17;
          _lOpts.jitter = isGuide ? 0.02 : 0.085;
          _lOpts.widthStart = isGuide ? 0.045 : (0.12 + 0.07 * beats.climax);
          _lOpts.widthEnd = isGuide ? 0.045 : (0.09 + 0.05 * beats.climax);
          _lOpts.archY = 0;
          d.railSegB
            .update(_vC, _vD, _lOpts)
            .setOpacity(railOp)
            .setDissolve(beats.aftermath)
            .setHdr(isGuide ? 1.05 : beats.hdrMul)
            .setTime(t);
        } else {
          d.railSegB.setVisible(false);
        }
      }

      // Beat 3-4: Target 3D CSS container-box wireframe (55ms inward layout-collapse dip -> snap pop)
      if (d.nodeBox) {
        const snap = easeOutBack(remap(t, d.holdEnd, d.holdEnd + 0.09));
        let boxScale;
        if (t < d.holdEnd) {
          // Layout-collapse compression dip
          boxScale = lerp(0.95, 0.42, beats.holdDip) * clamp01(t / 0.05);
        } else {
          boxScale = lerp(0.42, d.isGlitch ? 1.22 : 0.96, clamp01(snap));
        }
        const boxOp = clamp01((t < d.holdEnd ? 0.72 : 0.95) * (1.0 - beats.aftermath));
        d.nodeBox
          .setVisible(boxOp > 0.01)
          .setPos(d.tx, Math.max(0.05, d.ty - boxScale * 0.5), d.tz)
          .setRot(0, (Math.floor(t * 24) % 4) * 0.02, 0)
          .setScale(boxScale * 1.12, boxScale * 0.95, boxScale * 1.12)
          .setOpacity(boxOp)
          .setDissolve(beats.aftermath)
          .setHdr(t < d.holdEnd ? 0.95 : beats.hdrMul)
          .setTime(t);
      }

      if (d.alignSigil) {
        const sOp = clamp01((beats.telegraph * 0.7 + beats.climax + beats.sustain * 0.6) * (1.0 - beats.aftermath));
        const rs = (d.isGlitch ? 1.35 : 1.05) * (1.0 - 0.3 * beats.holdDip + 0.18 * beats.climax);
        d.alignSigil
          .setVisible(sOp > 0.01)
          .setPos(d.tx, 0.06, d.tz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(rs, rs, 1)
          .setOpacity(sOp)
          .setTime(t);
      }
    },
  });
}

let wBounceSeq = 0;

const w = {
  upgraded: true,
  topology: 'Stepped Fractal Arcs',

  cast(k, m) {
    const S = k.S;

    // Chain bounces arrive on wire event `zap` (return true to suppress legacy router beam)
    if (m.k === 'zap' && fin(m.x0, m.y0, m.x1, m.y1)) {
      const tid = m.tid != null ? m.tid : (m.id != null ? m.id : null);
      const isGlitch = consumeGlitchMark(k, tid, m);
      wBounceSeq = (wBounceSeq + 1) & 15;
      spawnFlexRailAndNode(
        k,
        m.x0 * S, 0.85, m.y0 * S,
        m.x1 * S, 0.85, m.y1 * S,
        tid, m.sid, true, isGlitch, wBounceSeq,
      );
      return true;
    }

    // Ignore secondary hit events (handled by tgt / zap)
    if (m.k === 'hit') return false;

    // Primary target cast (`tgt`): recoil + rim pulse + flex rail from weapon_tip -> target chest
    k.recoil(m.sid, 'w', 0.45);
    k.pulseRim(m.sid, 0x7ec8ff, 1.2, 0.22);

    k.socketPos(m.sid, 'weapon_tip', _vA);
    const sx = fin(m.x0) && !k.ent(m.sid) ? m.x0 * S : _vA.x;
    const sy = _vA.y;
    const sz = fin(m.y0) && !k.ent(m.sid) ? m.y0 * S : _vA.z;

    let tx, ty, tz;
    if (m.tid != null && k.ent(m.tid)) {
      k.socketPos(m.tid, 'chest', _vB);
      tx = _vB.x; ty = _vB.y; tz = _vB.z;
    } else if (fin(m.x1, m.y1)) {
      tx = m.x1 * S; ty = 0.85; tz = m.y1 * S;
    } else {
      const p = k.at(m);
      tx = p.x * S; ty = 0.85; tz = p.y * S;
    }

    const isGlitch = consumeGlitchMark(k, m.tid, m);
    wBounceSeq = 0;
    spawnFlexRailAndNode(k, sx, sy, sz, tx, ty, tz, m.tid, m.sid, false, isGlitch, 0);
    return false;
  },

  land(k, m, x, y) {
    // Primary target VFX already spawned in cast(); fallback only if land() called directly without tgt
    if (m && m.k === 'tgt') return;
    if (!fin(x, y)) return;
    k.socketPos(m && m.sid, 'weapon_tip', _vA);
    spawnFlexRailAndNode(k, _vA.x, _vA.y, _vA.z, x * k.S, 0.85, y * k.S, m && m.tid, m && m.sid, false, false, 0);
  },
};

// -----------------------------------------------------------------------------
// E — Ctrl+Z (`rewind`) | Topology: Gravitational Singularity
// Palette: #161B2E (Dark) / #B084FF (Mid) / #FFFFFF (Hot Core 2.8x)
// -----------------------------------------------------------------------------

const e = {
  upgraded: true,
  topology: 'Gravitational Singularity',

  cast(k, m) {
    const S = k.S;
    const list = Array.isArray(m.list) && m.list.length > 0 ? m.list : null;
    const entry = list ? list[0] : m;
    const me = k.me(m);

    const x0 = entry && fin(entry.x0, entry.y0) ? entry.x0 * S : (fin(m.x) ? m.x * S : me.x * S);
    const z0 = entry && fin(entry.x0, entry.y0) ? entry.y0 * S : (fin(m.y) ? m.y * S : me.y * S);
    const x1 = entry && fin(entry.x1, entry.y1) ? entry.x1 * S : x0;
    const z1 = entry && fin(entry.x1, entry.y1) ? entry.y1 * S : z0;

    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    const hasTravel = dist > 0.18;
    const railYaw = hasTravel ? yawFromDir(dx / dist, dz / dist) : 0;

    // Beat 1 anticipation hand_l raise + violet rim pulse
    k.recoil(m.sid, 'e', 0.45);
    k.pulseRim(m.sid, 0xb084ff, 1.35, 0.35);

    k.spawnEffect({
      dur: 1.05,
      buildupEnd: 0.035,
      telegraphEnd: 0.060,
      holdStart: 0.060,
      holdEnd: 0.120, // 60ms time-freeze shutter
      climaxEnd: 0.180,
      sustainEnd: 0.560,
      hdrPeak: 2.8,
      onInit(ctx) {
        const d = ctx.data;
        d.x0 = x0; d.z0 = z0;
        d.x1 = x1; d.z1 = z1;
        d.dist = dist;
        d.hasTravel = hasTravel;
        d.railYaw = railYaw;
        d.sid = m.sid;
        d.climaxFired = false;

        // Beat 1-3: Ctrl+Z undo keycap aperture frame (#161B2E base, #B084FF bevel, #FFFFFF core)
        d.keycap = ctx.mesh('solid', 'cageFrame', {
          dark: '#161b2e',
          mid: '#b084ff',
          core: '#ffffff',
          fresnelPower: 2.0,
          contactWidth: 0.55,
          hdrBoost: 2.2,
          additive: false,
        });

        // Beat 2: Counter-clockwise 3D scrub-timeline dial (polarRing vortex + notched astrolabe sigil)
        d.scrubDial = ctx.mesh('vortex', 'polarRing', {
          outer: '#161b2e',
          mid: '#b084ff',
          inner: '#d4b8ff',
          hot: '#ffffff',
          swirlTwist: -2.8,
          spinSpeed: -2.4,
          radialSpeed: -0.55,
          flowStrength: 0.16,
          innerFade: 0.12,
          outerFade: 0.96,
          hdrBoost: 1.85,
          additive: true,
        });

        d.notchedDial = ctx.mesh('sigil', 'plane', {
          style: 1, // Clockwork / timeline dial with notched frame ticks
          spinDir: -1.8, // Counter-clockwise undo scrub
          primary: '#b084ff',
          secondary: '#39c2ff',
          core: '#ffffff',
        });

        // Beat 3-4: Cleanse dome + DEPTH_FADE_GLSL floor rim at destination (x1, z1)
        d.cleanseDome = ctx.mesh('dome', 'domeHalf', {
          base: '#161b2e',
          rim: '#b084ff',
          hot: '#ffffff',
          fresnelPower: 2.2,
          contactWidth: 0.65,
          hdrBoost: 2.4,
          additive: false,
        });

        // Beat 4: Inverted holographic timeline ribbon spooling backward (x0, z0) -> (x1, z1)
        d.rewindRibbon = hasTravel ? ctx.mesh('beam', 'beam', {
          dark: '#161b2e',
          mid: '#b084ff',
          core: '#ffffff',
          scrollSpeed: -4.6,
          contactWidth: 0.45,
          hdrBoost: 2.2,
          additive: true,
        }) : null;

        // Beat 4-5: 4 translucent Ctrl+Z keyframe wireframe silhouettes (torso + head = 8 box instances)
        d.ghostFrames = ctx.swarmInstanced('box', {
          mode: 'custom',
          manual: true,
          count: 8,
          life: 1.05,
          colorA: '#b084ff',
          colorB: '#ffffff',
          hdr: 1.8,
        });

        // Beat 5: Tiny violet timestamp ticks drifting upward and extinguishing
        d.timeTicks = ctx.burstInstanced('glint', {
          origin: { x: x1, y: 0.35, z: z1 },
          count: k.lite ? 5 : 10,
          delay: 0.14,
          life: 0.88,
          spreadRadius: 0.85,
          speedMin: 0.4,
          speedMax: 1.35,
          upMin: 1.1,
          upMax: 2.6,
          drag: 1.2,
          gravity: -0.4,
          scaleMin: 0.14,
          scaleMax: 0.28,
          colorA: '#ffffff',
          colorB: '#b084ff',
          hdr: 2.1,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const holdEnd = 0.120;

        // Beat 3: Inverted white-violet shutter flash + radial lens contraction + cleanse pulse
        if (t < holdEnd) d.climaxFired = false;
        if (!d.climaxFired && t >= holdEnd) {
          d.climaxFired = true;
          clearImpactOpts();
          _vPost.set(d.x1, 0.85, d.z1);
          _impOpts.worldPos = _vPost;
          _impOpts.dur = 0.32;
          _impOpts.washA = '#b084ff';
          _impOpts.washB = '#ffffff';
          _impOpts.blackHoleMass = 0.42;
          _impOpts.blackHoleRadius = 0.13;
          _impOpts.flash = 0.42;
          _impOpts.colorWash = 0.26;
          _impOpts.impactFrame = 0.65;
          _impOpts.impactMode = 0; // Shattered Clockwork / Radial Dial
          _impOpts.impactDur = 0.06;
          k.impactPost(_impOpts);
          k.bloomPulse(0.42, 0.14);
          k.lightWorld(d.x1, 0.95, d.z1, 0xffffff, 5.5, 0.28);
          k.pulseRim(d.sid, 0xffffff, 1.5, 0.28);
        }

        const fade = 1.0 - beats.aftermath;

        // Beat 1-3: Undo keycap aperture collapsing into destination chest
        if (d.keycap) {
          const pre = t < holdEnd;
          const kx = pre ? d.x0 : d.x1;
          const kz = pre ? d.z0 : d.z1;
          const collapse = pre ? lerp(1.05, 0.28, beats.holdDip) : lerp(0.28, 1.15, easeOutExpo(remap(t, holdEnd, 0.24)));
          const kOp = clamp01((pre ? 0.9 : (1.0 - remap(t, 0.18, 0.56))) * fade);
          d.keycap
            .setVisible(kOp > 0.01)
            .setPos(kx, 0.88 - collapse * 0.35, kz)
            .setRot(0, -t * 3.6, 0)
            .setScale(collapse * 1.15, collapse * 0.65, collapse * 1.15)
            .setOpacity(kOp)
            .setDissolve(beats.aftermath)
            .setHdr(pre ? (1.1 - 0.5 * beats.holdDip) : beats.hdrMul)
            .setTime(t);
        }

        // Beat 2-4: Counter-clockwise scrub-timeline dial at feet (collapses during holdDip)
        const dialX = t < holdEnd ? d.x0 : d.x1;
        const dialZ = t < holdEnd ? d.z0 : d.z1;
        const dialR = t < holdEnd
          ? lerp(1.45, 0.38, beats.holdDip)
          : lerp(0.45, 1.75, easeOutExpo(remap(t, holdEnd, 0.28)));

        if (d.scrubDial) {
          const sOp = clamp01((beats.anticipation + beats.telegraph + beats.climax + beats.sustain * 0.75) * fade);
          d.scrubDial
            .setVisible(sOp > 0.01)
            .setPos(dialX, 0.06, dialZ)
            .setRot(0, -t * 3.2, 0)
            .setScale(dialR, 1.0, dialR)
            .setOpacity(sOp)
            .setDissolve(beats.aftermath)
            .setHdr(t < holdEnd ? 1.15 : beats.hdrMul)
            .setTime(t);
        }

        if (d.notchedDial) {
          const nOp = clamp01((beats.telegraph + beats.climax + beats.sustain * 0.85) * fade);
          d.notchedDial
            .setVisible(nOp > 0.01)
            .setPos(d.x1, 0.08, d.z1)
            .setRot(-HALF_PI, 0, 0)
            .setScale(dialR * 1.25, dialR * 1.25, 1)
            .setOpacity(nOp)
            .setTime(t);
        }

        // Beat 3-4: Cleanse shimmer dome + DEPTH_FADE_GLSL floor rim at destination
        if (d.cleanseDome) {
          const clU = remap(t, holdEnd, 0.54);
          const domeOp = t >= holdEnd ? (1.0 - smoothstep(0.35, 1.0, clU)) * 0.85 : 0;
          const domeR = lerp(0.35, 1.55, easeOutExpo(clU));
          d.cleanseDome
            .setVisible(domeOp > 0.01)
            .setPos(d.x1, 0.03, d.z1)
            .setScale(domeR, domeR * 1.05, domeR)
            .setOpacity(domeOp)
            .setDissolve(smoothstep(0.45, 1.0, clU))
            .setHdr(beats.hdrMul)
            .setTime(t);
        }

        // Beat 4: Inverted holographic timeline ribbon spooling backward (x0,z0 -> x1,z1)
        if (d.rewindRibbon) {
          const spoolProg = easeOutCubic(remap(t, holdEnd, 0.34));
          const rOp = t >= holdEnd ? (0.85 + 0.35 * beats.climax) * fade : (beats.telegraph * 0.25);
          d.rewindRibbon
            .setVisible(rOp > 0.01)
            .setPos(d.x0, 0.68, d.z0)
            .setRot(0, d.railYaw, 0)
            .setScale(0.72 * (1.0 - 0.55 * beats.aftermath), 0.72 * (1.0 - 0.55 * beats.aftermath), d.dist)
            .setProgress(t >= holdEnd ? spoolProg : clamp01(t / 0.06))
            .setOpacity(rOp)
            .setDissolve(beats.aftermath)
            .setHdr(beats.hdrMul)
            .setTime(t);
        }

        // Beat 4-5: 4 translucent keyframe wireframe silhouettes eroding newest (i=0) -> oldest (i=3)
        if (d.ghostFrames) {
          const spoolU = remap(t, holdEnd, 0.42);
          for (let gIdx = 0; gIdx < 4; gIdx += 1) {
            const frac = (gIdx + 1) / 4; // 0.25, 0.50, 0.75, 1.0 along path
            const appeared = t >= holdEnd && spoolU >= frac * 0.65;
            // Erode newest (near x0, gIdx=0) first, oldest (near x1, gIdx=3) last
            const erodeStart = gIdx * 0.18;
            const erodeEnd = erodeStart + 0.46;
            const ghostFade = 1.0 - remap(beats.aftermath, erodeStart, erodeEnd);

            let gx, gz;
            if (d.hasTravel) {
              gx = lerp(d.x0, d.x1, frac);
              gz = lerp(d.z0, d.z1, frac);
            } else {
              // Stationary 3s fallback: radial keyframe ring around (x1, z1)
              const a = (gIdx / 4) * TAU - t * 2.2;
              gx = d.x1 + Math.cos(a) * 0.65;
              gz = d.z1 + Math.sin(a) * 0.65;
            }

            const baseI = gIdx * 2;
            const s = appeared ? ghostFade * (0.65 + 0.35 * frac) : 0;
            const colHex = gIdx === 3 ? 0xffffff : 0xb084ff;
            const hdr = gIdx === 3 ? 2.4 : 1.55;

            if (s <= 0.02) {
              d.ghostFrames.setInstance(baseI, gx, 0.6, gz, 0, 0, 0, 0, 0, 0, colHex, 0);
              d.ghostFrames.setInstance(baseI + 1, gx, 1.2, gz, 0, 0, 0, 0, 0, 0, colHex, 0);
            } else {
              const lift = beats.aftermath * 0.22 * (4 - gIdx);
              // Torso wireframe slab
              d.ghostFrames.setInstance(
                baseI,
                gx, 0.62 + lift, gz,
                0, d.railYaw, 0,
                0.34 * s, 0.58 * s, 0.22 * s,
                colHex, hdr,
              );
              // Head wireframe cube
              d.ghostFrames.setInstance(
                baseI + 1,
                gx, 1.12 + lift, gz,
                0, d.railYaw, 0,
                0.24 * s, 0.24 * s, 0.24 * s,
                0xffffff, hdr * 1.1,
              );
            }
          }
        }
      },
    });

    // Return true for rewind so router.js does not double-spawn legacy teleport + dashTrail
    return m.k === 'rewind';
  },
};

// -----------------------------------------------------------------------------
// R — Framework Rewrite (`line`) | Topology: Linear Rail
// Palette: #2B0D2C (Dark) / #FF4FA3 (Mid) / #E6FBFF (Hot Core 3.0x)
// -----------------------------------------------------------------------------

function spawnFrameworkRewrite(k, ox, oz, ang, lenWorld, widthWorld, delaySec, sid) {
  const dirX = Math.cos(ang);
  const dirZ = Math.sin(ang);
  const perpX = -dirZ;
  const perpZ = dirX;
  const beamYaw = yawFromDir(dirX, dirZ);
  const midX = ox + dirX * lenWorld * 0.5;
  const midZ = oz + dirZ * lenWorld * 0.5;

  const holdDur = 0.095; // Exact 95ms wireframe lock-in silence
  const holdEnd = Math.max(0.15, delaySec);
  const holdStart = Math.max(0.05, holdEnd - holdDur);
  const buildupEnd = Math.min(0.220, holdStart * 0.6);
  const climaxEnd = holdEnd + 0.12;
  const sustainEnd = holdEnd + 0.58; // 700..1280ms sustained payload
  const dur = holdEnd + 1.45; // 1280..2150ms cooling aftermath

  // Beat 1: Both hands brace + strong torso recoil + magenta Fresnel rim pulse
  k.recoil(sid, 'r', 0.85);
  k.pulseRim(sid, 0xff4fa3, 1.6, Math.min(0.8, holdEnd));

  k.spawnEffect({
    dur,
    buildupEnd,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: 3.0,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oz = oz;
      d.midX = midX; d.midZ = midZ;
      d.dirX = dirX; d.dirZ = dirZ;
      d.perpX = perpX; d.perpZ = perpZ;
      d.ang = ang;
      d.beamYaw = beamYaw;
      d.len = lenWorld;
      d.width = widthWorld;
      d.holdStart = holdStart;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.sid = sid;
      d.climaxFired = false;

      // Beat 1: Syntax reticle orbiting weapon_tip
      d.muzzleSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.4,
        primary: '#ff4fa3',
        secondary: '#39c2ff',
        core: '#e6fbff',
      });

      // Beat 3-4: Muzzle accelerator ring at weapon_tip
      d.muzzleRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#2b0d2c',
        mid: '#ff4fa3',
        hot: '#e6fbff',
        scrollSpeed: 4.5,
        hdrBoost: 2.5,
        additive: true,
      });

      // Beat 2-4: Outer containment trench (VolumetricBeam with DEPTH_FADE_GLSL floor burn seam)
      d.outerBeam = ctx.mesh('beam', 'beam', {
        dark: '#2b0d2c',
        mid: '#ff4fa3',
        core: '#e6fbff',
        scrollSpeed: 4.2,
        contactWidth: 0.72,
        hdrBoost: 2.1,
        additive: true,
      });

      // Beat 3-4: Scrolling JSX chevron energy helix sheath (desktop high/med)
      d.helixBeam = k.lite ? null : ctx.mesh('beam', 'beamHelix', {
        dark: '#2b0d2c',
        mid: '#ff4fa3',
        core: '#e6fbff',
        scrollSpeed: 5.4,
        contactWidth: 0.55,
        hdrBoost: 2.4,
        additive: true,
      });

      // Beat 3-4: Hot collimated inner core rail (#E6FBFF 3.0x HDR)
      d.coreBeam = ctx.mesh('beam', 'beam', {
        dark: '#ff4fa3',
        mid: '#e6fbff',
        core: '#e6fbff',
        scrollSpeed: 6.8,
        contactWidth: 0.45,
        hdrBoost: 3.0,
        additive: true,
      });

      // Beat 2 low-alpha DOM grid scan + Beat 5 charred cyan-magenta grid-tile floor scorch (2-phase curl erosion)
      d.floorScorch = ctx.mesh('vortex', 'plane', {
        outer: '#2b0d2c',
        mid: '#ff4fa3',
        inner: '#39c2ff',
        hot: '#e6fbff',
        swirlTwist: 0.14,
        spinSpeed: 0.18,
        radialSpeed: 0.06,
        flowStrength: 0.24,
        noiseScaleU: 6.5,
        noiseScaleV: 2.2,
        innerFade: 0.04,
        outerFade: 0.96,
        serration: 0.18,
        hdrBoost: 1.65,
        additive: true,
      });

      // Beat 2-4: 6 angled 3D JSX `< />` chevron accelerator gates erected sequentially down corridor
      // 5 beveled struts per gate (left `<` x2, right `>` x2, overhead `/` x1) = 30 instances (<= 32 mobile cap)
      d.gateCount = 6;
      d.strutsPerGate = k.lite ? 4 : 5;
      d.gates = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: d.gateCount * d.strutsPerGate,
        life: dur,
        colorA: '#ff4fa3',
        colorB: '#e6fbff',
        hdr: 1.85,
      });

      // Beat 4: 32 instanced refactoring debris cubes (16 on lite) bulldozing forward through the gates
      d.debrisCubes = ctx.burstInstanced('box', {
        origin: { x: ox + dirX * 0.65, y: 0.72, z: oz + dirZ * 0.65 },
        dir: { x: dirX, y: 0, z: dirZ },
        coneSpread: 0.36,
        count: k.lite ? 16 : 32,
        delay: holdEnd,
        life: 0.68,
        spreadRadius: widthWorld * 0.42,
        speedMin: 6.5,
        speedMax: 15.5,
        upMin: 0.4,
        upMax: 2.2,
        drag: 1.15,
        gravity: 3.4,
        scaleMin: 0.11,
        scaleMax: 0.24,
        colorA: '#e6fbff',
        colorB: '#ff4fa3',
        hdr: 2.35,
      });

      // Beat 5: Rising seeded magenta syntax embers along charred lane
      d.embers = ctx.burstInstanced('glint', {
        origin: { x: midX, y: 0.14, z: midZ },
        count: k.lite ? 8 : 16,
        delay: sustainEnd - 0.12,
        life: 0.95,
        spreadRadius: lenWorld * 0.38,
        speedMin: 0.25,
        speedMax: 0.85,
        upMin: 0.85,
        upMax: 2.2,
        drag: 0.9,
        gravity: -0.6,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: '#ff4fa3',
        colorB: '#39c2ff',
        hdr: 1.95,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Resolve muzzle height from weapon_tip socket if caster alive
      let mzX = d.ox, mzY = 0.88, mzZ = d.oz;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'weapon_tip', _vA);
        mzY = _vA.y;
        if (t < d.holdEnd) {
          mzX = _vA.x;
          mzZ = _vA.z;
        }
      }

      // Beat 3 Climax at exact t = holdEnd (700ms): 3-frame blueprint invert + shockwave + bloom + light
      if (t < d.holdEnd) d.climaxFired = false;
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        clearImpactOpts();
        _vPost.set(d.midX, 0.85, d.midZ);
        _impOpts.worldPos = _vPost;
        _impOpts.dur = 0.42;
        _impOpts.washA = '#ff4fa3';
        _impOpts.washB = '#e6fbff';
        _impOpts.shockwave = 0.72;
        _impOpts.shockDur = 0.36;
        _impOpts.chroma = 0.024;
        _impOpts.flash = 0.55;
        _impOpts.colorWash = 0.38;
        _impOpts.impactFrame = 0.92;
        _impOpts.impactMode = 4; // High-Voltage Inverted RGB Scan-Glitch (blueprint invert)
        _impOpts.impactDur = 0.06;
        _impOpts.impactAngle = d.ang;
        k.impactPost(_impOpts);
        k.bloomPulse(0.55, 0.24);
        k.lightWorld(d.midX, 1.25, d.midZ, 0xe6fbff, 10.0, 0.45);
        k.shake(0.20);
      }

      const fired = t >= d.holdEnd;
      const beamCollapse = 1.0 - easeInQuad(remap(t, d.sustainEnd, d.sustainEnd + 0.32));
      const beamProg = fired ? easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.09)) : 0;

      // Beat 1-3: Muzzle syntax reticle at weapon_tip
      if (d.muzzleSigil) {
        const mOp = fired
          ? (1.0 - remap(t, d.holdEnd, d.holdEnd + 0.35))
          : clamp01(beats.anticipation + beats.telegraph * 0.9) * (1.0 - 0.55 * beats.holdDip);
        const mScl = fired
          ? lerp(0.85, 2.1, remap(t, d.holdEnd, d.holdEnd + 0.14))
          : lerp(1.35, 0.45, remap(t, 0, d.holdEnd));
        d.muzzleSigil
          .setVisible(mOp > 0.01)
          .setPos(mzX, mzY, mzZ)
          .setRot(0, d.beamYaw, t * 4.0)
          .setScale(mScl, mScl, 1)
          .setOpacity(mOp)
          .setTime(t);
      }

      // Beat 3-4: Muzzle accelerator ring
      if (d.muzzleRing) {
        const mrU = remap(t, d.holdEnd, d.holdEnd + 0.38);
        const mrOp = fired ? (1.0 - smoothstep(0.35, 1.0, mrU)) * 0.95 : 0;
        const mrScl = lerp(0.55, 1.75, easeOutExpo(mrU));
        d.muzzleRing
          .setVisible(mrOp > 0.01)
          .setPos(d.ox + d.dirX * 0.35, mzY, d.oz + d.dirZ * 0.35)
          .setRot(0, d.beamYaw, t * 3.5)
          .setScale(mrScl, mrScl, 1.0)
          .setOpacity(mrOp)
          .setDissolve(mrU)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }

      // Beat 3 Hold (hairline cyan lock-in laser) -> Beat 3-4 Full collimated DOM refactoring beam
      if (d.coreBeam) {
        if (!fired && t >= d.holdStart) {
          // 95ms wireframe lock-in silence: hairline cyan laser snapping across full lane
          const hOp = 0.65 * beats.holdDip;
          d.coreBeam
            .setVisible(hOp > 0.01)
            .setPos(d.ox, mzY, d.oz)
            .setRot(0, d.beamYaw, 0)
            .setScale(0.18, 0.18, d.len)
            .setProgress(1.0)
            .setOpacity(hOp)
            .setDissolve(0)
            .setHdr(1.5)
            .setTime(t);
        } else if (fired && beamCollapse > 0.01) {
          const coreW = (d.width * 0.42 + 0.38 * beats.climax) * beamCollapse;
          d.coreBeam
            .setVisible(true)
            .setPos(d.ox, mzY, d.oz)
            .setRot(0, d.beamYaw, 0)
            .setScale(coreW * 2.1, coreW * 1.45, d.len)
            .setProgress(beamProg)
            .setOpacity(clamp01(beamCollapse * (0.95 + beats.climax * 0.4)))
            .setDissolve(1.0 - beamCollapse)
            .setHdr(lerp(1.85, 3.0, beats.climax))
            .setTime(t);
        } else {
          d.coreBeam.setVisible(false);
        }
      }

      // Outer containment trench spanning exact 170 px (1.70 world) lane width
      if (d.outerBeam) {
        const oOp = fired ? clamp01(beamCollapse * (0.72 + 0.28 * beats.climax)) : 0;
        if (oOp > 0.01) {
          const outerW = (d.width * 2.55) * (0.7 + 0.3 * beamCollapse);
          d.outerBeam
            .setVisible(true)
            .setPos(d.ox, 0.62, d.oz)
            .setRot(0, d.beamYaw, 0)
            .setScale(outerW, d.width * 1.45 * beamCollapse, d.len)
            .setProgress(beamProg)
            .setOpacity(oOp)
            .setDissolve(1.0 - beamCollapse)
            .setHdr(1.45 + beats.climax * 1.2)
            .setTime(t);
        } else {
          d.outerBeam.setVisible(false);
        }
      }

      // Scrolling JSX chevron energy helix wrapping the collimated rail
      if (d.helixBeam) {
        const hOp = fired ? clamp01(beamCollapse * 0.85) : 0;
        if (hOp > 0.01) {
          const hs = d.width * 1.45 * beamCollapse;
          d.helixBeam
            .setVisible(true)
            .setPos(d.ox, mzY, d.oz)
            .setRot(0, d.beamYaw, t * 5.5)
            .setScale(hs, hs, d.len)
            .setProgress(beamProg)
            .setOpacity(hOp)
            .setDissolve(1.0 - beamCollapse)
            .setHdr(1.75 + beats.climax * 1.0)
            .setTime(t);
        } else {
          d.helixBeam.setVisible(false);
        }
      }

      // Beat 2 low-alpha DOM scan (<= 0.25) -> Beat 5 charred grid-tile floor scorch eroded by 2-phase curl noise
      if (d.floorScorch) {
        let fOp;
        let fDissolve;
        if (!fired) {
          fOp = 0.22 * beats.telegraph * (1.0 - 0.45 * beats.holdDip);
          fDissolve = 0.0;
        } else {
          const aft = beats.aftermath;
          fOp = clamp01((0.78 + 0.22 * beats.climax) * (1.0 - aft * 0.92));
          fDissolve = aft;
        }
        d.floorScorch
          .setVisible(fOp > 0.01)
          .setPos(d.midX, 0.045, d.midZ)
          .setRot(-HALF_PI, 0, -d.ang)
          .setScale(d.len, d.width * 1.02, 1)
          .setOpacity(fOp)
          .setDissolve(fDissolve)
          .setHdr(fired ? (1.15 + beats.climax * 1.3) : 0.85)
          .setTime(t);
      }

      // Beat 2-4: 6 angled 3D JSX `< />` chevron accelerator gates erecting sequentially down the 1050x170 lane
      if (d.gates) {
        const halfW = d.width * 0.5;
        const gateFade = 1.0 - smoothstep(0.0, 0.55, beats.aftermath);
        const perGate = d.strutsPerGate;

        for (let g = 0; g < d.gateCount; g += 1) {
          const frac = (g + 0.5) / d.gateCount;
          // Sequential erection across 0..540ms
          const spawnAt = frac * (d.holdStart * 0.72);
          const erectU = easeOutBack(remap(t, spawnAt, spawnAt + 0.14));
          const vis = erectU > 0.01 && gateFade > 0.01;

          // At holdStart..holdEnd, gates snap sharply inward; on climax, kick outward & scroll forward slightly
          const pinch = fired
            ? lerp(0.72, 1.16, easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.14)))
            : lerp(1.06, 0.62, beats.holdDip);
          const kickFwd = fired ? easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.35)) * 0.38 : 0;
          const distAlong = frac * d.len + kickFwd;
          const gx = d.ox + d.dirX * distAlong;
          const gz = d.oz + d.dirZ * distAlong;

          const sideOff = halfW * pinch;
          const hGate = 1.18 * clamp01(erectU) * gateFade;
          const colOuter = fired ? 0xff4fa3 : 0x2b0d2c;
          const colRim = (beats.climax > 0.25) ? 0xe6fbff : 0xff4fa3;
          const hdrGate = fired ? (1.4 + beats.climax * 1.55) : (0.95 + 0.35 * (1.0 - beats.holdDip));
          const baseI = g * perGate;

          if (!vis) {
            for (let s = 0; s < perGate; s += 1) {
              d.gates.setInstance(baseI + s, gx, 0, gz, 0, 0, 0, 0, 0, 0, colOuter, 0);
            }
            continue;
          }

          // Strut 0 & 1: Left `<` angled chevron bracket
          const lx = gx + d.perpX * sideOff;
          const lz = gz + d.perpZ * sideOff;
          d.gates.setInstance(
            baseI + 0,
            lx, 0.34 * hGate, lz,
            0.0, d.beamYaw, 0.52,
            0.085, 0.72 * hGate, 0.12,
            colRim, hdrGate,
          );
          d.gates.setInstance(
            baseI + 1,
            lx, 0.92 * hGate, lz,
            0.0, d.beamYaw, -0.52,
            0.085, 0.72 * hGate, 0.12,
            colRim, hdrGate,
          );

          // Strut 2 & 3: Right `>` angled chevron bracket
          const rx = gx - d.perpX * sideOff;
          const rz = gz - d.perpZ * sideOff;
          d.gates.setInstance(
            baseI + 2,
            rx, 0.34 * hGate, rz,
            0.0, d.beamYaw, -0.52,
            0.085, 0.72 * hGate, 0.12,
            colRim, hdrGate,
          );
          d.gates.setInstance(
            baseI + 3,
            rx, 0.92 * hGate, rz,
            0.0, d.beamYaw, 0.52,
            0.085, 0.72 * hGate, 0.12,
            colRim, hdrGate,
          );

          // Strut 4: Overhead angled JSX `/` accelerator crossbar (keeps floor silhouettes unobstructed)
          if (perGate >= 5) {
            d.gates.setInstance(
              baseI + 4,
              gx, 1.24 * hGate, gz,
              0.0, d.beamYaw + 0.42, HALF_PI,
              0.065, d.width * 0.78 * pinch * gateFade, 0.085,
              beats.climax > 0.2 ? 0xe6fbff : 0x39c2ff, hdrGate * 1.1,
            );
          }
        }
      }
    },
  });
}

const r = {
  upgraded: true,
  topology: 'Linear Rail',

  cast(k, m) {
    const S = k.S;

    // Handle enemy hit during R: erupt secondary magenta syntax-detonation cubes if Glitch-marked
    if (m.k === 'hit') {
      const vid = m.id;
      const vp = vid != null ? k.ent(vid) : null;
      const wx = vp && fin(vp.x) ? vp.x * S : (fin(m.x) ? m.x * S : 0);
      const wz = vp && fin(vp.y) ? vp.y * S : (fin(m.y) ? m.y * S : 0);
      const isGlitch = consumeGlitchMark(k, vid, m);
      if (isGlitch) {
        spawnGlitchDetonation(k, wx, 0.95, wz, 1.3);
      } else {
        // Crisp cyan-magenta refactor hit pop
        k.spawnEffect({
          dur: 0.32,
          buildupEnd: 0.01,
          telegraphEnd: 0.01,
          holdStart: 0.01,
          holdEnd: 0.03,
          climaxEnd: 0.10,
          sustainEnd: 0.16,
          hdrPeak: 2.6,
          onInit(ctx) {
            ctx.data.sparks = ctx.burstInstanced('box', {
              origin: { x: wx, y: 0.85, z: wz },
              count: k.lite ? 4 : 7,
              delay: 0,
              life: 0.30,
              speedMin: 2.0,
              speedMax: 4.8,
              upMin: 1.0,
              upMax: 2.8,
              gravity: 8.5,
              scaleMin: 0.07,
              scaleMax: 0.14,
              colorA: '#e6fbff',
              colorB: '#ff4fa3',
              hdr: 2.4,
            });
          },
        });
      }
      return false;
    }

    // Authoritative `area` line cast: return false so router.js keeps spawning telegraph.js rectangle
    const me = k.me(m);
    const ox = (fin(m.x) ? m.x : me.x) * S;
    const oz = (fin(m.y) ? m.y : me.y) * S;
    const ang = k.ang(m);
    const lenWorld = (m.len || 1050) * S;
    const widthWorld = (m.w || m.width || 170) * S;
    const delaySec = Math.max(0.15, (m.delay !== undefined ? m.delay : 700) / 1000);

    if (m.sid != null) {
      recentRCasts.set(m.sid, { at: typeof performance !== 'undefined' ? performance.now() : Date.now(), delayMs: delaySec * 1000 });
    }

    spawnFrameworkRewrite(k, ox, oz, ang, lenWorld, widthWorld, delaySec, m.sid);
    return false;
  },

  land(k, m, x, y) {
    // If r.cast already spawned the unified 5-beat R effect for this area cast, do not double-spawn
    if (m && m.sid != null && recentRCasts.has(m.sid)) {
      const rec = recentRCasts.get(m.sid);
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - rec.at < rec.delayMs + 400) {
        recentRCasts.delete(m.sid);
        return;
      }
      recentRCasts.delete(m.sid);
    }

    // Standalone land() fallback (e.g. direct unit/lab invocation)
    if (!fin(x, y)) return;
    const S = k.S;
    const ang = k.ang(m || {});
    const lenWorld = ((m && m.len) || 1050) * S;
    const widthWorld = ((m && (m.w || m.width)) || 170) * S;
    const ox = x * S - Math.cos(ang) * lenWorld * 0.5;
    const oz = y * S - Math.sin(ang) * lenWorld * 0.5;
    spawnFrameworkRewrite(k, ox, oz, ang, lenWorld, widthWorld, 0.15, m && m.sid);
  },
};

export default { atk, q, w, e, r };

/**
 * Champion AAA 3D VFX Module: Hira (`hr`) — the People Partner.
 *
 * Locked Topologies & 3-Value HDR Palettes (selective bloom > 1.05 on hot cores only):
 *  - AA (Basic Attack)      : Flocking Swarm     | #2E1E36 / #F7A072 / #FFF0E0 (2.0x)
 *  - Q  (Feedback Hook)     : Spline Tendrils    | #361C2E / #F7A072 / #FFF5EB (2.6x)
 *  - W  (Buddy System)      : Catenary Chains    | #193020 / #7ED957 / #FFE8D6 (2.4x)
 *  - E  (Policy Update)     : Orthogonal Cage    | #30202E / #FFD59E / #FFF8E8 (2.4x)
 *  - R  (Mandatory Meeting) : Architectural Drop | #381726 / #FF6B6B / #FFF2E6 (3.0x)
 *
 * Programmer-office motifs: gliding origami peach-plum memo-cards, calendar-invite
 * charm envelopes with calligraphy ribbons and speech-bubble hearts, braided HR
 * lanyard badge-straps with damage-share tension pulses, floor-bound compliance
 * handbook grids with 500ms redline scans, and "NO DECLINE" conference-room calendar
 * monolith drops with overhead muted-microphone silence crests.
 *
 * Zero per-frame heap allocations, zero Math.random(), deterministic scrubbable
 * 5-beat timelines via VfxPool, and WebGL2 DepthTexture floor contact seams.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInExpo,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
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
    dark: '#2E1E36',
    mid: '#F7A072',
    core: '#FFF0E0',
    hexDark: 0x2e1e36,
    hexMid: 0xf7a072,
    hexCore: 0xfff0e0,
    hdr: 2.0,
  },
  q: {
    dark: '#361C2E',
    mid: '#F7A072',
    rose: '#FF8FB1',
    core: '#FFF5EB',
    hexDark: 0x361c2e,
    hexMid: 0xf7a072,
    hexRose: 0xff8fb1,
    hexCore: 0xfff5eb,
    hdr: 2.6,
  },
  w: {
    dark: '#193020',
    mid: '#7ED957',
    core: '#FFE8D6',
    warn: '#F7A072',
    hexDark: 0x193020,
    hexMid: 0x7ed957,
    hexCore: 0xffe8d6,
    hexWarn: 0xf7a072,
    hdr: 2.4,
  },
  e: {
    dark: '#30202E',
    mid: '#FFD59E',
    core: '#FFF8E8',
    red: '#E85D75',
    hexDark: 0x30202e,
    hexMid: 0xffd59e,
    hexCore: 0xfff8e8,
    hexRed: 0xe85d75,
    hdr: 2.4,
  },
  r: {
    dark: '#381726',
    mid: '#FF6B6B',
    core: '#FFF2E6',
    hexDark: 0x381726,
    hexMid: 0xff6b6b,
    hexCore: 0xfff2e6,
    hdr: 3.0,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Objects (NEVER allocate inside onUpdate)
// ---------------------------------------------------------------------------
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _colMix = new THREE.Color();

const _arcOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.08,
  widthStart: 0.14,
  widthEnd: 0.10,
  archY: 0,
};

const _impOpts = {
  worldPos: _vPost,
  dur: 0.32,
  washA: '#F7A072',
  washB: '#FFF5EB',
  shockwave: 0,
  shockDur: 0.30,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.036,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

function resetImpOpts(wx, wy, wz, dur) {
  _vPost.set(wx, wy, wz);
  _impOpts.worldPos = _vPost;
  _impOpts.dur = dur;
  _impOpts.washA = '#F7A072';
  _impOpts.washB = '#FFF5EB';
  _impOpts.shockwave = 0;
  _impOpts.shockDur = dur;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.036;
  _impOpts.impactMode = 0;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

const _eOut = [0, 0];
function alignZToDir(dx, dy, dz) {
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) {
    _eOut[0] = 0;
    _eOut[1] = 0;
    return _eOut;
  }
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  const cx = ux < -1 ? -1 : ux > 1 ? 1 : ux;
  _eOut[1] = Math.asin(cx);
  _eOut[0] = Math.atan2(-uy, uz);
  return _eOut;
}

function nowMs() {
  return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
}

// Pre-baked 3D speech-bubble heart coordinates (normalized local XY pairs for Q hit pop)
const HEART_PTS = [
  [0.0, -0.34, 0.14, 0.14, 0.785],    // bottom heart tip / bubble pointer
  [-0.14, -0.18, 0.15, 0.13, -0.62],  // lower-left cheek
  [0.14, -0.18, 0.15, 0.13, 0.62],    // lower-right cheek
  [-0.26, 0.02, 0.16, 0.15, -0.25],   // mid-left lobe
  [0.26, 0.02, 0.16, 0.15, 0.25],     // mid-right lobe
  [-0.20, 0.22, 0.17, 0.14, 0.28],    // upper-left crest
  [0.20, 0.22, 0.17, 0.14, -0.28],    // upper-right crest
  [0.0, 0.14, 0.14, 0.12, 0.0],       // center cleft jewel
  [0.0, -0.02, 0.22, 0.20, 0.785],    // warm heart core
];

// Pre-baked handbook paragraph rule-bar descriptors [zRowFrac, xCenterFrac, halfWidthFrac]
const HANDBOOK_ROWS = [
  [-0.64, -0.22, 0.34],
  [-0.64, 0.28, 0.26],
  [-0.44, -0.12, 0.56],
  [-0.44, 0.42, 0.16],
  [-0.24, -0.28, 0.36],
  [-0.24, 0.22, 0.40],
  [-0.04, 0.0, 0.68],
  [0.16, -0.24, 0.42],
  [0.16, 0.30, 0.28],
  [0.36, -0.10, 0.56],
  [0.56, -0.26, 0.30],
  [0.56, 0.22, 0.34],
];

// Active per-entity / per-event registries (bounded, self-cleaning on dispose)
const activeQFlights = new Map();       // sid -> { handle, hit, casterId, ... }
const activeCharms = new Map();         // victimId -> { handle }
const activeLinks = new Map();          // lid / sid -> link record
const activeZones = new Map();          // tid / sid -> zone record
const recentRCasts = new Map();         // sid -> { at, delayMs }
const activeSilenceCrests = new Map();  // victimId -> { handle }

// ---------------------------------------------------------------------------
// Q Helpers: Feedback Hook Hit Climax, Speech-Bubble Heart & 1100ms Charm Tether
// ---------------------------------------------------------------------------
function spawnQMissPetals(k, wx, wy, wz) {
  k.spawnEffect({
    dur: 0.48,
    buildupEnd: 0.03,
    telegraphEnd: 0.03,
    holdStart: 0.03,
    holdEnd: 0.05,
    climaxEnd: 0.12,
    sustainEnd: 0.22,
    hdrPeak: 1.4,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wy = wy;
      d.wz = wz;

      if (!k.lite) {
        d.puff = ctx.mesh('smoke', 'plane', {
          shadow: PAL.q.dark,
          lit: PAL.q.mid,
          softRange: 0.75,
        });
      }

      ctx.burstInstanced('shard', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? 8 : 14,
        delay: 0,
        life: 0.45,
        speedMin: 0.9,
        speedMax: 2.8,
        upMin: 0.6,
        upMax: 1.9,
        drag: 3.4,
        gravity: 2.1,
        scaleMin: 0.10,
        scaleMax: 0.19,
        aspectX: 1.4,
        aspectY: 0.35,
        aspectZ: 1.0,
        colorA: PAL.q.mid,
        colorB: PAL.q.rose,
        hdr: 1.05,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.puff) {
        const u = clamp01(t / 0.45);
        const s = 0.65 + 0.95 * easeOutQuad(u);
        d.puff.setPos(d.wx, d.wy + u * 0.22, d.wz);
        d.puff.mesh.lookAt(ctx.cameraPos);
        d.puff.setScale(s, s, 1);
        d.puff.setOpacity((1.0 - smoothstep(0.25, 1.0, u)) * 0.55);
        d.puff.setDissolve(smoothstep(0.2, 1.0, u));
      }
    },
  });
}

function spawnQCharmClimaxAndTether(k, casterId, victimId, hx, hy, hz, charmMs) {
  if (victimId != null) {
    const prev = activeCharms.get(victimId);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeCharms.delete(victimId);
  }

  const charmDur = Math.max(0.4, (charmMs || 1100) / 1000);
  const aftermathDur = 0.45;
  const totalDur = charmDur + aftermathDur;

  if (victimId != null) {
    k.pulseRim(victimId, PAL.q.hexRose, 1.5, 0.45);
  }
  k.lightWorld(hx, 1.25, hz, PAL.q.hexMid, 10, 0.36);
  k.bloomPulse(0.42, 0.18);
  resetImpOpts(hx, hy, hz, 0.28);
  _impOpts.shockwave = 0.12;
  _impOpts.shockDur = 0.28;
  _impOpts.colorWash = 0.08;
  _impOpts.washA = PAL.q.mid;
  _impOpts.washB = PAL.q.core;
  k.impactPost(_impOpts);

  let initCx = hx;
  let initCy = 0.95;
  let initCz = hz - 3.5;
  if (casterId != null && k.ent(casterId)) {
    k.socketPos(casterId, 'weapon_tip', _vA);
    initCx = _vA.x;
    initCy = _vA.y;
    initCz = _vA.z;
  }

  const beadCount = k.lite ? 10 : 16;
  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.14,
    sustainEnd: charmDur,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.casterId = casterId;
      d.victimId = victimId;
      d.vx = hx;
      d.vy = Math.max(1.35, hy + 0.55);
      d.vz = hz;
      d.cx = initCx;
      d.cy = initCy;
      d.cz = initCz;
      d.charmDur = charmDur;
      d.beadCount = beadCount;

      // Blooming speech-bubble heart halo sigil (Beat 3 Climax -> Beat 4 charm halo)
      d.halo = ctx.mesh('sigil', 'plane', {
        style: 4,
        primary: PAL.q.mid,
        secondary: PAL.q.rose,
        core: PAL.q.core,
        spinDir: 1.4,
      });

      if (!k.lite) {
        d.burstSigil = ctx.mesh('sigil', 'plane', {
          style: 2,
          primary: PAL.q.rose,
          secondary: PAL.q.mid,
          core: PAL.q.core,
          spinDir: -2.2,
        });
      }

      // Sculpted blooming 3D speech-bubble heart silhouette on impact pop
      d.heart = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: HEART_PTS.length,
        life: totalDur,
        hdr: 1.0,
      });

      // Soft translucent rose-peach charm-pull tendril linking victim head -> Hira weapon_tip
      d.tendril = ctx.lightning({
        outer: PAL.q.dark,
        mid: PAL.q.rose,
        hot: PAL.q.core,
        hdrBoost: 1.65,
        scrollSpeed: 3.0,
      });

      // Calligraphy ribbon paper-petal beads flowing along the pull spline toward Hira
      d.beads = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: beadCount,
        life: totalDur,
        hdr: 1.0,
      });

      // Beat 5: 14 seeded drifting rose-peach paper petals on charm expiry
      ctx.burstInstanced('shard', {
        origin: { x: hx, y: Math.max(1.1, hy), z: hz },
        count: k.lite ? 9 : 14,
        delay: charmDur,
        life: aftermathDur,
        speedMin: 0.7,
        speedMax: 2.3,
        upMin: 0.5,
        upMax: 1.7,
        drag: 3.1,
        gravity: 1.8,
        scaleMin: 0.09,
        scaleMax: 0.17,
        aspectX: 1.45,
        aspectY: 0.35,
        aspectZ: 1.0,
        colorA: PAL.q.core,
        colorB: PAL.q.rose,
        hdr: 1.25,
      });

      if (!k.lite) {
        d.afterPuff = ctx.mesh('smoke', 'plane', {
          shadow: PAL.q.dark,
          lit: PAL.q.mid,
          softRange: 0.8,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.victimId != null) {
        const ve = k.ent(d.victimId);
        if (ve && !ve.dead) {
          k.socketPos(d.victimId, 'head', _vA);
          d.vx = _vA.x;
          d.vy = _vA.y + 0.12;
          d.vz = _vA.z;
        }
      }
      if (d.casterId != null) {
        const ce = k.ent(d.casterId);
        if (ce && !ce.dead) {
          k.socketPos(d.casterId, 'weapon_tip', _vB);
          d.cx = _vB.x;
          d.cy = _vB.y;
          d.cz = _vB.z;
        }
      }

      const activeFade = 1.0 - beats.aftermath;
      const popU = clamp01(t / 0.42);
      const popScale = easeOutBack(clamp01(t / 0.14)) * (1.0 - smoothstep(0.28, 0.55, t));

      // Blooming speech-bubble heart silhouette popping above victim head
      if (d.heart) {
        if (popScale > 0.01) {
          const yaw = Math.atan2(ctx.cameraPos.x - d.vx, ctx.cameraPos.z - d.vz);
          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          const baseY = d.vy + 0.42 + popU * 0.25;
          const sc = 0.85 * popScale;
          for (let i = 0; i < HEART_PTS.length; i += 1) {
            const pt = HEART_PTS[i];
            const lx = pt[0] * sc;
            const ly = pt[1] * sc;
            const wx = d.vx + cosY * lx;
            const wz = d.vz - sinY * lx;
            const isCore = i >= 7;
            const colHex = isCore ? PAL.q.hexCore : (i % 2 === 0 ? PAL.q.hexMid : PAL.q.hexRose);
            const hdrVal = isCore ? lerp(1.5, PAL.q.hdr, beats.climax) : 1.02;
            d.heart.setInstance(
              i,
              wx,
              baseY + ly,
              wz,
              0,
              yaw,
              pt[4],
              pt[2] * sc,
              pt[3] * sc,
              0.055 * sc,
              colHex,
              hdrVal,
            );
          }
        } else {
          for (let i = 0; i < HEART_PTS.length; i += 1) {
            d.heart.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
          }
        }
      }

      // Charm halo above charmed enemy's head
      if (d.halo) {
        const hScale = 0.78 + 0.34 * beats.climax + 0.08 * Math.sin(t * 7.0);
        d.halo.setVisible(activeFade > 0.01);
        d.halo.setPos(d.vx, d.vy + 0.36, d.vz);
        d.halo.setRot(-HALF_PI, 0, t * 1.4);
        d.halo.setScale(hScale, hScale, 1);
        d.halo.setOpacity(clamp01(activeFade * (0.72 + beats.climax * 0.45)));
        d.halo.setTime(t);
      }

      if (d.burstSigil) {
        const bOp = 1.0 - smoothstep(0.05, 0.34, t);
        if (bOp > 0.01) {
          const bScl = 0.65 + 1.15 * easeOutExpo(clamp01(t / 0.22));
          d.burstSigil.setVisible(true);
          d.burstSigil.setPos(d.vx, d.vy - 0.15, d.vz);
          d.burstSigil.mesh.lookAt(ctx.cameraPos);
          d.burstSigil.setScale(bScl, bScl, 1);
          d.burstSigil.setOpacity(bOp * 0.95);
          d.burstSigil.setTime(t);
        } else {
          d.burstSigil.setVisible(false);
        }
      }

      // Continuous rose-peach charm-pull spline tendril (victim head -> Hira weapon_tip)
      const dx = d.cx - d.vx;
      const dy = d.cy - d.vy;
      const dz = d.cz - d.vz;
      const dist = Math.hypot(dx, dy, dz);

      if (d.tendril) {
        if (activeFade > 0.01 && dist > 0.15) {
          _vA.set(d.vx, d.vy, d.vz);
          _vB.set(d.cx, d.cy, d.cz);
          _arcOpts.cameraPos = ctx.cameraPos;
          _arcOpts.seed = 41 + Math.floor(t * 8);
          _arcOpts.jitter = 0.09;
          _arcOpts.widthStart = 0.13 * activeFade;
          _arcOpts.widthEnd = 0.09 * activeFade;
          _arcOpts.archY = 0.28 + 0.08 * Math.sin(t * 5.0);
          d.tendril.update(_vA, _vB, _arcOpts);
          d.tendril.setOpacity(clamp01(activeFade * 0.88));
          d.tendril.setDissolve(beats.aftermath);
          d.tendril.setHdr(lerp(1.35, PAL.q.hdr, beats.climax));
          d.tendril.setTime(t);
        } else {
          d.tendril.setVisible(false);
        }
      }

      // Calligraphy ribbon beads flowing from charmed target back toward Hira
      if (d.beads) {
        const horizLen = Math.hypot(dx, dz);
        const sideX = horizLen > 1e-4 ? -dz / horizLen : 1;
        const sideZ = horizLen > 1e-4 ? dx / horizLen : 0;
        const yaw = Math.atan2(dx, dz);

        for (let i = 0; i < d.beadCount; i += 1) {
          if (activeFade <= 0.01 || dist <= 0.15) {
            d.beads.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
            continue;
          }
          const frac = ((i / d.beadCount) + t * 0.72) % 1.0;
          const env = Math.sin(frac * PI);
          const sign = (i & 1) ? 1 : -1;
          const sway = Math.sin(frac * PI * 4.0 - t * 6.5) * 0.18 * env * sign;
          const lift = env * 0.28 + Math.cos(frac * PI * 3.0 + t * 4.5) * 0.08 * env;
          const px = lerp(d.vx, d.cx, frac) + sideX * sway;
          const py = lerp(d.vy, d.cy, frac) + lift;
          const pz = lerp(d.vz, d.cz, frac) + sideZ * sway;
          const sc = (0.10 + 0.05 * env) * activeFade;
          const isHot = (i % 4 === 0);
          d.beads.setInstance(
            i,
            px,
            py,
            pz,
            t * 2.5 + i,
            yaw,
            t * 3.0 * sign,
            sc * 1.45,
            sc * 0.45,
            sc * 0.95,
            isHot ? PAL.q.hexCore : (sign > 0 ? PAL.q.hexMid : PAL.q.hexRose),
            isHot ? 1.85 : 1.0,
          );
        }
      }

      if (d.afterPuff) {
        if (beats.aftermath > 0.01) {
          const uA = beats.aftermath;
          const s = 0.55 + 1.0 * easeOutQuad(uA);
          d.afterPuff.setVisible(true);
          d.afterPuff.setPos(d.vx, d.vy, d.vz);
          d.afterPuff.mesh.lookAt(ctx.cameraPos);
          d.afterPuff.setScale(s, s, 1);
          d.afterPuff.setOpacity(Math.sin(uA * PI) * 0.48);
          d.afterPuff.setDissolve(uA);
        } else {
          d.afterPuff.setVisible(false);
        }
      }
    },
    onDispose() {
      if (victimId != null) {
        const cur = activeCharms.get(victimId);
        if (cur && cur.handle === handle) activeCharms.delete(victimId);
      }
    },
  });

  if (victimId != null && handle) {
    activeCharms.set(victimId, { handle });
  }
}

// ---------------------------------------------------------------------------
// W Helpers: Buddy System Break Recoil Whip & Clean Untie Aftermath
// ---------------------------------------------------------------------------
function spawnLinkAftermath(k, ax, ay, az, bx, by, bz, snapped) {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const mz = (az + bz) * 0.5;
  const dur = 0.45;

  if (snapped) {
    k.lightWorld(mx, my + 0.25, mz, PAL.w.hexWarn, 6.5, 0.22);
  }

  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.16,
    hdrPeak: snapped ? PAL.w.hdr : 1.35,
    onInit(ctx) {
      const d = ctx.data;
      d.ax = ax; d.ay = ay; d.az = az;
      d.bx = bx; d.by = by; d.bz = bz;
      d.mx = mx; d.my = my; d.mz = mz;
      d.snapped = snapped;

      if (snapped) {
        // Twin whipping peach recoil ribbons snapping back toward A and B
        d.whipA = ctx.lightning({
          outer: PAL.w.dark,
          mid: PAL.w.warn,
          hot: PAL.w.core,
          hdrBoost: PAL.w.hdr,
          scrollSpeed: 5.2,
        });
        d.whipB = ctx.lightning({
          outer: PAL.w.dark,
          mid: PAL.w.warn,
          hot: PAL.w.core,
          hdrBoost: PAL.w.hdr,
          scrollSpeed: 5.2,
        });

        // Crisp 6-spark peach recoil snap burst at midpoint
        ctx.burstInstanced('glint', {
          origin: { x: mx, y: my, z: mz },
          count: 6,
          delay: 0,
          life: 0.38,
          speedMin: 2.2,
          speedMax: 4.8,
          upMin: 0.6,
          upMax: 2.4,
          drag: 3.0,
          gravity: 4.2,
          scaleMin: 0.16,
          scaleMax: 0.28,
          colorA: PAL.w.core,
          colorB: PAL.w.warn,
          hdr: PAL.w.hdr,
        });
      } else {
        // Clean symmetric ribbon untie emerald-peach motes
        ctx.burstInstanced('glint', {
          origin: { x: mx, y: my, z: mz },
          count: k.lite ? 6 : 10,
          delay: 0,
          life: 0.44,
          spreadRadius: 0.65,
          speedMin: 0.6,
          speedMax: 1.9,
          upMin: 0.7,
          upMax: 1.8,
          drag: 2.8,
          gravity: 0.9,
          scaleMin: 0.12,
          scaleMax: 0.22,
          colorA: PAL.w.core,
          colorB: PAL.w.mid,
          hdr: 1.45,
        });
      }
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      if (!d.snapped) return;
      const u = clamp01(t / dur);
      const retract = easeOutCubic(u);
      const fade = 1.0 - smoothstep(0.25, 1.0, u);

      if (d.whipA) {
        if (fade > 0.01) {
          _vA.set(d.ax, d.ay, d.az);
          _vB.set(
            lerp(d.mx, d.ax, retract),
            lerp(d.my, d.ay, retract) + Math.sin(u * PI) * 0.45,
            lerp(d.mz, d.az, retract),
          );
          _arcOpts.cameraPos = ctx.cameraPos;
          _arcOpts.seed = 11 + Math.floor(t * 20);
          _arcOpts.jitter = 0.22 * (1.0 - retract * 0.6);
          _arcOpts.widthStart = 0.11 * fade;
          _arcOpts.widthEnd = 0.04 * fade;
          _arcOpts.archY = 0.15;
          d.whipA.update(_vA, _vB, _arcOpts);
          d.whipA.setOpacity(fade);
          d.whipA.setDissolve(u);
          d.whipA.setTime(t);
        } else {
          d.whipA.setVisible(false);
        }
      }

      if (d.whipB) {
        if (fade > 0.01) {
          _vA.set(d.bx, d.by, d.bz);
          _vB.set(
            lerp(d.mx, d.bx, retract),
            lerp(d.my, d.by, retract) + Math.sin(u * PI) * 0.45,
            lerp(d.mz, d.bz, retract),
          );
          _arcOpts.cameraPos = ctx.cameraPos;
          _arcOpts.seed = 29 + Math.floor(t * 20);
          _arcOpts.jitter = 0.22 * (1.0 - retract * 0.6);
          _arcOpts.widthStart = 0.11 * fade;
          _arcOpts.widthEnd = 0.04 * fade;
          _arcOpts.archY = 0.15;
          d.whipB.update(_vA, _vB, _arcOpts);
          d.whipB.setOpacity(fade);
          d.whipB.setDissolve(u);
          d.whipB.setTime(t);
        } else {
          d.whipB.setVisible(false);
        }
      }
    },
  });
}

function triggerLinkSharePulse(k, rec, victimId, partnerId) {
  if (!rec) return;
  rec.shareT0 = rec.lastT;
  rec.shareFromA = victimId === rec.aId;
  rec.shareCount += 1;
  if (partnerId != null) {
    k.pulseRim(partnerId, PAL.w.hexCore, 1.45, 0.25);
    if (k.ent(partnerId)) {
      k.socketPos(partnerId, 'chest', _vC);
      k.lightWorld(_vC.x, _vC.y + 0.2, _vC.z, PAL.w.hexCore, 5.5, 0.18);
    }
  }
}

// ---------------------------------------------------------------------------
// E Helper: Policy Update Floor Handbook Page Grid (Orthogonal Cage)
// ---------------------------------------------------------------------------
function spawnPolicyZone(k, m, xSim, ySim) {
  const tid = (m && m.tid) || null;
  const sid = (m && m.sid) || null;
  if (tid && activeZones.has(tid)) {
    const prev = activeZones.get(tid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeZones.delete(tid);
  }

  const wx = xSim * S;
  const wz = ySim * S;
  const R = Math.max(1.2, ((m && (m.r || m.radius)) || 225) * S);
  const zoneDur = Math.max(0.8, ((m && (m.ms || m.duration)) || 3000) / 1000);
  const tickSec = Math.max(0.2, ((m && m.tickMs) || 500) / 1000);
  const aftermathDur = 0.65;
  const totalDur = zoneDur + aftermathDur;
  const holdStart = 0.0;
  const holdEnd = 0.06; // 60ms rubber-stamp press hold

  if (sid != null) {
    k.recoil(sid, 'e', 0.60);
    k.pulseRim(sid, PAL.e.hexMid, 1.2, 0.28);
  }

  let hasCastSock = false;
  let sx0 = wx;
  let sy0 = 1.2;
  let sz0 = wz;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _vA);
    sx0 = _vA.x;
    sy0 = _vA.y;
    sz0 = _vA.z;
    hasCastSock = true;
  }

  // Paragraph rows + 4 raised crimson-peach corner margin brackets + 1 redline scan bar
  const rowCount = k.lite ? 8 : HANDBOOK_ROWS.length;
  const totalBars = rowCount + 4 + 1;
  const tickSparkCount = k.lite ? 6 : 10;

  const rec = { tid, sid, handle: null };
  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.06,
    telegraphEnd: 0.10,
    holdStart,
    holdEnd,
    climaxEnd: 0.15,
    sustainEnd: zoneDur,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.zoneDur = zoneDur;
      d.tickSec = tickSec;
      d.holdEnd = holdEnd;
      d.rowCount = rowCount;
      d.totalBars = totalBars;
      d.tickSparkCount = tickSparkCount;
      d.climaxFired = false;
      d.lastTickIdx = -1;
      d.sx0 = sx0;
      d.sy0 = sy0;
      d.sz0 = sz0;
      d.hasCastSock = hasCastSock;

      // Orthogonal handbook-margin bezel (createSdfSigilMaterial style 5: 90-degree reticle)
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.red,
        core: PAL.e.core,
        spinDir: 0.25,
      });

      // Floor-bound handbook ink surface with 2-phase curl flowmap erosion
      d.floorBase = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.red,
        hot: PAL.e.core,
        swirlTwist: 0.45,
        spinSpeed: 0.22,
        radialSpeed: 0.15,
        flowStrength: 0.16,
        innerFade: 0.04,
        outerFade: 0.98,
        serration: 0.08,
        hdrBoost: 1.2,
      });

      // Low-profile DEPTH_FADE_GLSL floor contact seam membrane clipped to exact R = 2.25
      d.seamDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        fresnelPower: 2.8,
        contactWidth: 0.55,
        hdrBoost: 1.35,
      });

      // Orthogonal compliance margin cage (Orthogonal Cage locked silhouette)
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.e.red,
        core: PAL.e.core,
        fresnelPower: 2.1,
        contactWidth: 0.5,
        hdrBoost: 1.45,
      });

      // Rectilinear glowing paragraph rule-bars, corner margin brackets, & redline scanner
      d.bars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: totalBars,
        life: totalDur,
        hdr: 1.0,
      });

      // Upward clause sparks triggered on every 500ms redline scan tick
      d.tickSparks = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: tickSparkCount,
        life: totalDur,
        hdr: PAL.e.hdr,
      });

      // Beat 5: 14 seeded amber-plum curling parchment ash embers at zone expiry
      ctx.burstInstanced('shard', {
        origin: { x: wx, y: 0.16, z: wz },
        count: k.lite ? 9 : 14,
        delay: zoneDur,
        life: aftermathDur - 0.03,
        spreadRadius: R * 0.72,
        speedMin: 0.4,
        speedMax: 1.5,
        upMin: 0.9,
        upMax: 2.4,
        drag: 2.6,
        gravity: 0.5,
        scaleMin: 0.11,
        scaleMax: 0.21,
        aspectX: 1.5,
        aspectY: 0.25,
        aspectZ: 1.1,
        colorA: PAL.e.mid,
        colorB: PAL.e.dark,
        hdr: 1.15,
      });

      if (!k.lite) {
        d.ashPuff = ctx.mesh('smoke', 'plane', {
          shadow: PAL.e.dark,
          lit: PAL.e.mid,
          softRange: 0.85,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < d.holdEnd) d.climaxFired = false;

      // Beat 3 Climax: 60ms stamp unfurl flash + pooled PointLight (intensity 8, #FFD59E)
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        k.lightWorld(d.wx, 1.35, d.wz, PAL.e.hexMid, 8, 0.34);
        k.bloomPulse(0.42, 0.18);
        if (d.hasCastSock) {
          k.lightWorld(d.sx0, d.sy0, d.sz0, PAL.e.hexCore, 4.0, 0.14);
        }
      }

      const unfurl = t < d.holdEnd
        ? 0.22 + 0.15 * easeOutQuad(clamp01(t / d.holdEnd))
        : easeOutExpo(clamp01((t - d.holdEnd) / 0.12));
      const fade = 1.0 - beats.aftermath;

      // Harmonic 500ms redline scan pulse (t = 0.5, 1.0, 1.5, 2.0, 2.5, 3.0s)
      const inActive = t >= d.holdEnd && t <= d.zoneDur + 0.04;
      const tickElapsed = Math.max(0, t - d.holdEnd);
      const tickIdx = Math.floor(tickElapsed / d.tickSec);
      const tickLocal = tickElapsed - tickIdx * d.tickSec;
      const scanU = inActive ? clamp01(tickLocal / 0.28) : 1.0;
      const scanActive = inActive && tickLocal < 0.30;
      const scanXNorm = lerp(-0.88, 0.88, easeOutQuad(scanU));
      const tickPulse = inActive ? (1.0 - smoothstep(0.0, 0.24, tickLocal)) : 0;

      if (inActive && tickIdx > 0 && tickIdx !== d.lastTickIdx) {
        d.lastTickIdx = tickIdx;
        k.lightWorld(d.wx, 1.1, d.wz, PAL.e.hexMid, 4.5, 0.22);
      } else if (t < d.holdEnd) {
        d.lastTickIdx = -1;
      }

      // Handbook margin bezel
      if (d.bezel) {
        const bScl = d.R * 2.04 * (0.75 + 0.25 * unfurl);
        d.bezel.setVisible(fade > 0.01);
        d.bezel.setPos(d.wx, 0.055, d.wz);
        d.bezel.setRot(-HALF_PI, 0, 0);
        d.bezel.setScale(bScl, bScl, 1);
        d.bezel.setOpacity(clamp01(fade * (0.68 + beats.climax * 0.55 + tickPulse * 0.32)));
        d.bezel.setTime(t);
      }

      // Floor plum-ink page backing with curl-flowmap erosion
      if (d.floorBase) {
        const fScl = d.R * unfurl;
        d.floorBase.setVisible(fade > 0.01);
        d.floorBase.setPos(d.wx, 0.045, d.wz);
        d.floorBase.setScale(fScl, 1, fScl);
        d.floorBase.setOpacity(clamp01(fade * (0.72 + beats.climax * 0.28)));
        d.floorBase.setDissolve(beats.aftermath);
        d.floorBase.setHdr(lerp(1.05, PAL.e.hdr, Math.max(beats.climax, tickPulse * 0.6)));
        d.floorBase.setTime(t);
      }

      // Low-profile DEPTH_FADE_GLSL floor contact seam clipped to exact R = 225 px
      if (d.seamDome) {
        const sR = d.R * unfurl;
        d.seamDome.setVisible(fade > 0.01);
        d.seamDome.setPos(d.wx, 0.02, d.wz);
        d.seamDome.setScale(sR, 0.16 + 0.08 * tickPulse, sR);
        d.seamDome.setOpacity(clamp01(fade * (0.48 + beats.climax * 0.35 + tickPulse * 0.2)));
        d.seamDome.setDissolve(beats.aftermath);
        d.seamDome.setHdr(lerp(1.1, PAL.e.hdr, Math.max(beats.climax, tickPulse * 0.5)));
        d.seamDome.setTime(t);
      }

      // Raised red-ink orthogonal margin cage
      if (d.cage) {
        const cW = d.R * 1.40 * unfurl;
        const cH = (0.24 + 0.10 * beats.climax + 0.06 * tickPulse) * (1.0 - beats.aftermath * 0.5);
        d.cage.setVisible(fade > 0.01);
        d.cage.setPos(d.wx, 0.04, d.wz);
        d.cage.setRot(0, 0, 0);
        d.cage.setScale(cW, cH, cW);
        d.cage.setOpacity(clamp01(fade * (0.78 + tickPulse * 0.22)));
        d.cage.setDissolve(beats.aftermath);
        d.cage.setHdr(lerp(1.1, PAL.e.hdr, Math.max(beats.climax, tickPulse * 0.65)));
        d.cage.setTime(t);
      }

      // Rectilinear compliance paragraph rule-bars + 4 corner margin brackets + redline scan bar
      if (d.bars) {
        const curlAmt = beats.aftermath;
        for (let i = 0; i < d.rowCount; i += 1) {
          const row = HANDBOOK_ROWS[i];
          const rZ = row[0] * d.R * 0.92 * unfurl;
          const rX = row[1] * d.R * 0.92 * unfurl;
          const barW = row[2] * d.R * 1.65 * unfurl * fade;
          if (barW < 0.01) {
            d.bars.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            continue;
          }
          // Highlight rule-bar to 2.4x #FFF8E8 as the 500ms redline sweep crosses it
          const barNormX = row[1];
          const scanDist = Math.abs(barNormX - scanXNorm);
          const lit = scanActive ? (1.0 - smoothstep(0.0, 0.28, scanDist)) : 0;
          const curlLift = curlAmt * (0.16 + 0.24 * Math.abs(row[0]));
          const curlPitch = curlAmt * (row[0] >= 0 ? -0.65 : 0.65);
          const colHex = (lit > 0.45 || beats.climax > 0.4)
            ? PAL.e.hexCore
            : (i % 3 === 0 ? PAL.e.hexRed : PAL.e.hexMid);
          const hdrVal = (lit > 0.45 || beats.climax > 0.4)
            ? lerp(1.15, PAL.e.hdr, Math.max(lit, beats.climax))
            : 0.96;

          d.bars.setInstance(
            i,
            d.wx + rX,
            0.08 + lit * 0.06 + curlLift,
            d.wz + rZ,
            curlPitch,
            0,
            0,
            barW,
            0.032 + lit * 0.025,
            0.075 * fade,
            colHex,
            hdrVal,
          );
        }

        // 4 raised crimson-peach corner margin brackets around the handbook perimeter
        for (let c = 0; c < 4; c += 1) {
          const idx = d.rowCount + c;
          if (fade <= 0.01) {
            d.bars.setInstance(idx, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            continue;
          }
          const ang = c * HALF_PI + PI * 0.25;
          const rad = d.R * 0.94 * unfurl;
          const bx = d.wx + Math.cos(ang) * rad;
          const bz = d.wz + Math.sin(ang) * rad;
          const curlLift = curlAmt * 0.35;
          d.bars.setInstance(
            idx,
            bx,
            0.16 + curlLift,
            bz,
            curlAmt * 0.5,
            -ang,
            0,
            0.10 * fade,
            0.28 * fade,
            0.42 * fade,
            tickPulse > 0.3 ? PAL.e.hexCore : PAL.e.hexRed,
            tickPulse > 0.3 ? 1.85 : 1.02,
          );
        }

        // Scanning red-ink redline laser bar sweeping left-to-right every 500ms
        const scanIdx = d.rowCount + 4;
        if (scanActive && fade > 0.05) {
          const sx = scanXNorm * d.R * 0.90;
          const chordHalf = Math.sqrt(Math.max(0.05, 1.0 - scanXNorm * scanXNorm * 0.85)) * d.R * 1.75;
          const sOp = Math.sin(scanU * PI);
          d.bars.setInstance(
            scanIdx,
            d.wx + sx,
            0.14,
            d.wz,
            0,
            0,
            0,
            0.075,
            0.05,
            chordHalf * sOp,
            PAL.e.hexCore,
            PAL.e.hdr,
          );
        } else {
          d.bars.setInstance(scanIdx, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
        }
      }

      // Subtle upward clause sparks under the zone on every 500ms tick
      if (d.tickSparks) {
        for (let i = 0; i < d.tickSparkCount; i += 1) {
          if (!inActive || tickLocal > 0.36) {
            d.tickSparks.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            continue;
          }
          const uS = clamp01(tickLocal / 0.36);
          const ang = ((i * 2.39996 + tickIdx * 1.13) % TAU);
          const rr = d.R * (0.22 + 0.66 * (((i * 0.37 + tickIdx * 0.29) % 1.0)));
          const px = d.wx + Math.cos(ang) * rr;
          const pz = d.wz + Math.sin(ang) * rr;
          const py = 0.14 + easeOutQuad(uS) * (0.65 + (i % 3) * 0.22);
          const sc = 0.16 * Math.sin(uS * PI) * fade;
          d.tickSparks.setInstance(
            i,
            px,
            py,
            pz,
            0,
            0,
            0,
            sc,
            sc,
            sc,
            (i & 1) ? PAL.e.hexCore : PAL.e.hexMid,
            (i & 1) ? PAL.e.hdr : 1.35,
          );
        }
      }

      // Beat 5 curling parchment ash puff
      if (d.ashPuff) {
        if (beats.aftermath > 0.01) {
          const uA = beats.aftermath;
          const s = d.R * (0.95 + 0.45 * easeOutQuad(uA));
          d.ashPuff.setVisible(true);
          d.ashPuff.setPos(d.wx, 0.25 + uA * 0.45, d.wz);
          d.ashPuff.mesh.lookAt(ctx.cameraPos);
          d.ashPuff.setScale(s, s, 1);
          d.ashPuff.setOpacity(Math.sin(uA * PI) * 0.42);
          d.ashPuff.setDissolve(uA);
        } else {
          d.ashPuff.setVisible(false);
        }
      }
    },
    onDispose() {
      if (tid && activeZones.get(tid) === rec) activeZones.delete(tid);
      if (sid && activeZones.get(sid) === rec) activeZones.delete(sid);
    },
  });

  rec.handle = handle;
  if (tid) activeZones.set(tid, rec);
  if (sid) activeZones.set(sid, rec);
}

// ---------------------------------------------------------------------------
// R Helpers: Muted-Microphone Silence Crest (2500ms) & Mandatory Meeting Drop
// ---------------------------------------------------------------------------
function spawnSilenceCrest(k, victimId, wxFallback, wzFallback, durSec = 2.5) {
  if (victimId != null) {
    const prev = activeSilenceCrests.get(victimId);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeSilenceCrests.delete(victimId);
  }

  if (victimId != null) {
    k.pulseRim(victimId, PAL.r.hexMid, 1.35, 0.45);
  }

  const handle = k.spawnEffect({
    dur: durSec,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: Math.max(0.2, durSec - 0.28),
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wy = 1.95;
      d.wz = wzFallback;

      // Sculpted 3D muted-microphone slash crest (mic capsule + grille + stem + base + crimson-white slash)
      d.mic = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 6,
        life: durSec,
        hdr: 1.0,
      });

      if (!k.lite) {
        d.ring = ctx.mesh('sigil', 'plane', {
          style: 3,
          primary: PAL.r.mid,
          secondary: PAL.r.dark,
          core: PAL.r.core,
          spinDir: 0.8,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null) {
        const ve = k.ent(d.vid);
        if (ve && ve.dead) {
          if (d.ring) d.ring.setVisible(false);
          if (d.mic) {
            for (let i = 0; i < 6; i += 1) {
              d.mic.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
            }
          }
          return;
        }
        if (ve) {
          k.socketPos(d.vid, 'head', _vA);
          d.wx = _vA.x;
          d.wy = _vA.y + 0.52;
          d.wz = _vA.z;
        }
      }

      const fade = 1.0 - beats.aftermath;
      const pop = easeOutBack(clamp01(t / 0.12)) * fade;
      const bob = Math.sin(t * 5.2) * 0.05;
      const cy = d.wy + bob;
      const yaw = Math.atan2(ctx.cameraPos.x - d.wx, ctx.cameraPos.z - d.wz);

      if (d.mic) {
        if (pop > 0.01) {
          const s = pop;
          // 0: Dark plum mic lower body
          d.mic.setInstance(0, d.wx, cy + 0.02 * s, d.wz, 0, yaw, 0, 0.13 * s, 0.14 * s, 0.11 * s, PAL.r.hexDark, 0.85);
          // 1: Bright white-cream mic top grille
          d.mic.setInstance(1, d.wx, cy + 0.14 * s, d.wz, 0, yaw, 0, 0.135 * s, 0.13 * s, 0.115 * s, PAL.r.hexCore, 1.55);
          // 2: Mic stand stem
          d.mic.setInstance(2, d.wx, cy - 0.10 * s, d.wz, 0, yaw, 0, 0.045 * s, 0.12 * s, 0.045 * s, PAL.r.hexDark, 0.85);
          // 3: Mic stand base
          d.mic.setInstance(3, d.wx, cy - 0.17 * s, d.wz, 0, yaw, 0, 0.18 * s, 0.04 * s, 0.08 * s, PAL.r.hexMid, 1.0);
          // 4: Crimson diagonal mute-slash bar
          d.mic.setInstance(4, d.wx, cy + 0.04 * s, d.wz, 0, yaw, 0.785, 0.52 * s, 0.07 * s, 0.14 * s, PAL.r.hexMid, 1.15);
          // 5: Hot white-peach inner slash core (> 1.05 bloom)
          d.mic.setInstance(5, d.wx, cy + 0.04 * s, d.wz, 0, yaw, 0.785, 0.46 * s, 0.032 * s, 0.155 * s, PAL.r.hexCore, lerp(1.65, 2.5, beats.climax));
        } else {
          for (let i = 0; i < 6; i += 1) {
            d.mic.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
          }
        }
      }

      if (d.ring) {
        const rScl = 0.62 * pop;
        d.ring.setVisible(pop > 0.01);
        d.ring.setPos(d.wx, cy + 0.04, d.wz);
        d.ring.mesh.lookAt(ctx.cameraPos);
        d.ring.setScale(rScl, rScl, 1);
        d.ring.setOpacity(clamp01(fade * 0.65));
        d.ring.setTime(t);
      }
    },
    onDispose() {
      if (victimId != null) {
        const cur = activeSilenceCrests.get(victimId);
        if (cur && cur.handle === handle) activeSilenceCrests.delete(victimId);
      }
    },
  });

  if (victimId != null && handle) {
    activeSilenceCrests.set(victimId, { handle });
  }
}

function fireRImpactCues(k, wx, wz) {
  // 2-frame 3.0x HDR muted-plum acoustic dampen flash + heavy radial shockwave
  resetImpOpts(wx, 0.55, wz, 0.36);
  _impOpts.shockwave = 0.28;
  _impOpts.shockDur = 0.34;
  _impOpts.colorWash = 0.18;
  _impOpts.washA = PAL.r.dark;
  _impOpts.washB = PAL.r.mid;
  _impOpts.chroma = 0.14;
  _impOpts.impactFrame = 0.65;
  _impOpts.impactDur = 0.036; // ~2 frames at 60fps
  _impOpts.impactMode = 0;
  k.impactPost(_impOpts);
  k.bloomPulse(0.55, 0.25);
  k.lightWorld(wx, 2.2, wz, PAL.r.hexMid, 18, 0.44);
  k.shake(0.16);
}

function spawnMandatoryMeeting(k, m, xSim, ySim, delaySec) {
  const sid = m ? m.sid : null;
  const wx = xSim * S;
  const wz = ySim * S;
  const R = Math.max(1.8, ((m && (m.r || m.radius)) || 360) * S);
  const dSec = Math.max(0.14, delaySec);
  const holdLen = Math.min(0.095, dSec * 0.4); // Crisp 95ms calendar-chime hold [555ms, 650ms]
  const holdStart = Math.max(0.04, dSec - holdLen);
  const holdEnd = dSec;
  const climaxEnd = holdEnd + 0.09; // 650-740ms slam climax
  const sustainEnd = holdEnd + 0.95; // 740-1600ms conference-room stencil imprint
  const totalDur = holdEnd + 1.85;   // 1600-2500ms aftermath curl-flowmap dissolve

  if (sid != null) {
    k.recoil(sid, 'r', 0.90);
    k.pulseRim(sid, PAL.r.hexMid, 1.7, 0.50);
  }

  // Calendar grid bars (6 inner grid lines + 4 header/perimeter bars + 2 central NO-DECLINE mute-slash bars + 4 floor muted-mic icons)
  const gridBarCount = k.lite ? 12 : 16;

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: Math.min(0.18, holdStart),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.holdStart = holdStart;
      d.holdEnd = holdEnd;
      d.climaxEnd = climaxEnd;
      d.sustainEnd = sustainEnd;
      d.gridBarCount = gridBarCount;
      d.climaxFired = false;

      // Beat 2: Procedural calendar-grid countdown clockwork bezel (style 1)
      d.clockBezel = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 1.8,
      });

      if (!k.lite) {
        // Orthogonal calendar-block floor frame bezel (style 5)
        d.frameBezel = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.r.mid,
          secondary: PAL.r.dark,
          core: PAL.r.core,
          spinDir: -0.35,
        });
      }

      // Beat 1-4: Giant translucent conference-room calendar monolith (Architectural Drop)
      d.monolith = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 2.1,
        contactWidth: 0.72,
        hdrBoost: 1.8,
      });

      // Architectural wireframe ribs framing the descending calendar block
      d.ribs = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 1.8,
        contactWidth: 0.65,
        hdrBoost: 1.9,
      });

      // Beat 3a-3b: Inward acoustic dampening pinch ring -> outward slam wave
      d.pinchRing = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        hdrBoost: 2.0,
        scrollSpeed: 3.6,
      });

      // Beat 3b-4: Translucent depth-softened acoustic silence dome with floor contact seam
      d.silenceDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.3,
        contactWidth: 0.72,
        hdrBoost: 1.65,
      });
      if (d.silenceDome) d.silenceDome.setVisible(false);

      // Beat 4-5: Conference-room floor stencil with curl-flowmap ink-soot erosion
      d.stencil = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.dark,
        hot: PAL.r.core,
        swirlTwist: 0.65,
        spinSpeed: 0.28,
        radialSpeed: 0.18,
        flowStrength: 0.18,
        innerFade: 0.05,
        outerFade: 0.98,
        serration: 0.10,
        hdrBoost: 1.35,
      });
      if (d.stencil) d.stencil.setVisible(false);

      // Glowing "NO DECLINE" calendar grid bars, central mute-slash seal & floor muted-mic icons
      d.gridBars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: gridBarCount,
        life: totalDur,
        hdr: 1.0,
      });

      // Beat 5: 18 seeded muted-mic and calendar-tile shards scattering on slam & aftermath
      ctx.burstInstanced('shard', {
        origin: { x: wx, y: 0.35, z: wz },
        count: k.lite ? 10 : 18,
        delay: holdEnd,
        life: 1.45,
        spreadRadius: R * 0.68,
        speedMin: 1.2,
        speedMax: 4.4,
        upMin: 1.1,
        upMax: 3.6,
        drag: 2.4,
        gravity: 6.2,
        scaleMin: 0.12,
        scaleMax: 0.24,
        aspectX: 1.35,
        aspectY: 0.45,
        aspectZ: 1.0,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 1.55,
      });

      if (!k.lite) {
        d.sootPuff = ctx.mesh('smoke', 'plane', {
          shadow: PAL.r.dark,
          lit: PAL.r.mid,
          softRange: 0.9,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < d.holdEnd) d.climaxFired = false;

      // Exact impact slam at t = 650ms (holdEnd)
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        if (m) m._hrRClimaxFired = true;
        fireRImpactCues(k, d.wx, d.wz);
      }

      const preImpact = t < d.holdEnd;
      const inHold = t >= d.holdStart && t < d.holdEnd;
      const postImpact = t >= d.holdEnd;
      const fade = 1.0 - beats.aftermath;

      // Overhead block descent profile:
      // [0 .. 555ms]: steady descent y = 4.2 -> 1.6
      // [555 .. 650ms]: crisp 95ms calendar-chime hold at y = 1.6 with micro chime tremor
      // [650 .. 695ms]: easeInExpo slam y = 1.6 -> 0.04 flush onto ground
      // [740 .. 1350ms]: compresses flat into floor conference-room stencil
      let blockY = 4.2;
      let blockH = 1.85;
      let blockRad = d.R * 0.72;
      let blockOp = 1.0;

      if (t < d.holdStart) {
        const uDesc = clamp01(t / Math.max(0.05, d.holdStart));
        blockY = lerp(4.2, 1.6, easeOutQuad(uDesc));
        blockH = 1.65;
        blockRad = d.R * lerp(0.56, 0.76, easeOutCubic(uDesc));
        blockOp = clamp01(smoothstep(0.0, 0.14, t) * 0.78);
      } else if (inHold) {
        const uHold = clamp01((t - d.holdStart) / Math.max(0.01, d.holdEnd - d.holdStart));
        blockY = 1.6 + Math.sin(uHold * PI * 6.0) * 0.03;
        blockH = 1.65 * (1.0 + 0.08 * Math.sin(uHold * PI));
        blockRad = d.R * (0.76 - 0.05 * beats.holdDip);
        blockOp = 0.86;
      } else {
        const tPost = t - d.holdEnd;
        const slamU = clamp01(tPost / 0.045);
        blockY = lerp(1.6, 0.04, easeInExpo(slamU));
        const compressU = smoothstep(0.10, 0.68, tPost);
        blockH = lerp(1.55, 0.16, compressU);
        blockRad = d.R * lerp(0.82, 0.96, easeOutExpo(clamp01(tPost / 0.12)));
        blockOp = clamp01(fade * lerp(0.95, 0.58, compressU));
      }

      // Beat 2 countdown bezel
      if (d.clockBezel) {
        if (preImpact) {
          const uPre = clamp01(t / d.holdEnd);
          const s = d.R * 2.02 * (1.0 - 0.06 * beats.holdDip);
          d.clockBezel.setVisible(true);
          d.clockBezel.setPos(d.wx, 0.06, d.wz);
          d.clockBezel.setRot(-HALF_PI, 0, t * (1.5 + uPre * 5.0));
          d.clockBezel.setScale(s, s, 1);
          d.clockBezel.setOpacity(clamp01(0.42 + uPre * 0.55));
          d.clockBezel.setTime(t * (1.0 + uPre * 2.5));
        } else {
          const bFade = 1.0 - smoothstep(0.0, 0.22, t - d.holdEnd);
          if (bFade > 0.01) {
            const s = d.R * (2.05 + 0.35 * (1.0 - bFade));
            d.clockBezel.setVisible(true);
            d.clockBezel.setPos(d.wx, 0.06, d.wz);
            d.clockBezel.setRot(-HALF_PI, 0, t * 2.0);
            d.clockBezel.setScale(s, s, 1);
            d.clockBezel.setOpacity(bFade * 0.9);
            d.clockBezel.setTime(t);
          } else {
            d.clockBezel.setVisible(false);
          }
        }
      }

      if (d.frameBezel) {
        const fOp = preImpact
          ? clamp01(smoothstep(0.0, 0.16, t) * 0.72)
          : clamp01(fade * (0.78 + beats.climax * 0.4));
        const s = d.R * 2.04;
        d.frameBezel.setVisible(fOp > 0.01);
        d.frameBezel.setPos(d.wx, 0.055, d.wz);
        d.frameBezel.setRot(-HALF_PI, 0, 0);
        d.frameBezel.setScale(s, s, 1);
        d.frameBezel.setOpacity(fOp);
        d.frameBezel.setTime(t);
      }

      // Descending & slammed conference-room calendar monolith
      if (d.monolith) {
        const show = blockOp > 0.01;
        d.monolith.setVisible(show);
        if (show) {
          d.monolith.setPos(d.wx, blockY, d.wz);
          d.monolith.setRot(0, PI * 0.25, 0);
          d.monolith.setScale(blockRad * 1.45, blockH * 0.62, blockRad * 1.45);
          d.monolith.setOpacity(blockOp * 0.68);
          d.monolith.setDissolve(beats.aftermath);
          d.monolith.setHdr(inHold ? 0.65 : lerp(1.15, PAL.r.hdr, beats.climax));
          d.monolith.setTime(t);
        }
      }

      // Dark-plum architectural wireframe ribs
      if (d.ribs) {
        const show = blockOp > 0.01;
        d.ribs.setVisible(show);
        if (show) {
          d.ribs.setPos(d.wx, blockY, d.wz);
          d.ribs.setRot(0, 0, 0);
          d.ribs.setScale(blockRad * 1.38, blockH, blockRad * 1.38);
          d.ribs.setOpacity(blockOp * 0.92);
          d.ribs.setDissolve(beats.aftermath);
          d.ribs.setHdr(inHold ? 0.72 : lerp(1.2, PAL.r.hdr, beats.climax));
          d.ribs.setTime(t);
        }
      }

      // Inward acoustic dampening pinch ring during 95ms hold -> outward shockwave on slam
      if (d.pinchRing) {
        if (inHold) {
          const uHold = clamp01((t - d.holdStart) / Math.max(0.01, d.holdEnd - d.holdStart));
          const rPinch = lerp(d.R * 0.98, d.R * 0.30, easeInQuad(uHold));
          d.pinchRing.setVisible(true);
          d.pinchRing.setPos(d.wx, 0.32 + (1.0 - uHold) * 0.4, d.wz);
          d.pinchRing.setRot(0, t * 5.0, 0);
          d.pinchRing.setScale(rPinch, 0.85, rPinch);
          d.pinchRing.setOpacity(0.82 * Math.sin(uHold * PI * 0.85 + 0.15));
          d.pinchRing.setDissolve(0);
          d.pinchRing.setHdr(1.35);
          d.pinchRing.setTime(t);
        } else if (postImpact) {
          const uWave = clamp01((t - d.holdEnd) / 0.34);
          if (uWave < 1.0) {
            const rWave = lerp(d.R * 0.35, d.R * 1.08, easeOutExpo(uWave));
            d.pinchRing.setVisible(true);
            d.pinchRing.setPos(d.wx, 0.18, d.wz);
            d.pinchRing.setRot(0, -t * 3.2, 0);
            d.pinchRing.setScale(rWave, 0.72 * (1.0 - uWave * 0.5), rWave);
            d.pinchRing.setOpacity(1.0 - smoothstep(0.25, 1.0, uWave));
            d.pinchRing.setDissolve(smoothstep(0.35, 1.0, uWave));
            d.pinchRing.setHdr(lerp(PAL.r.hdr, 1.0, uWave));
            d.pinchRing.setTime(t);
          } else {
            d.pinchRing.setVisible(false);
          }
        } else {
          d.pinchRing.setVisible(false);
        }
      }

      // Translucent acoustic silence dome (DEPTH_FADE_GLSL floor contact seam)
      if (d.silenceDome) {
        if (postImpact && fade > 0.01) {
          const tPost = t - d.holdEnd;
          const domePop = easeOutExpo(clamp01(tPost / 0.10));
          const domeHeight = lerp(0.85, 0.38, smoothstep(0.14, 0.85, tPost));
          d.silenceDome.setVisible(true);
          d.silenceDome.setPos(d.wx, 0.02, d.wz);
          d.silenceDome.setScale(d.R * domePop, d.R * domeHeight * domePop, d.R * domePop);
          d.silenceDome.setOpacity(clamp01(fade * (0.52 + beats.climax * 0.45)));
          d.silenceDome.setDissolve(beats.aftermath);
          d.silenceDome.setHdr(lerp(1.25, PAL.r.hdr, beats.climax));
          d.silenceDome.setTime(t);
        } else {
          d.silenceDome.setVisible(false);
        }
      }

      // Conference-room floor stencil with curl-flowmap soot erosion
      if (d.stencil) {
        if (postImpact && fade > 0.01) {
          const sPop = easeOutExpo(clamp01((t - d.holdEnd) / 0.10));
          d.stencil.setVisible(true);
          d.stencil.setPos(d.wx, 0.045, d.wz);
          d.stencil.setScale(d.R * sPop, 1, d.R * sPop);
          d.stencil.setOpacity(clamp01(fade * (0.78 + beats.climax * 0.25)));
          d.stencil.setDissolve(beats.aftermath);
          d.stencil.setHdr(lerp(1.1, PAL.r.hdr, beats.climax));
          d.stencil.setTime(t);
        } else {
          d.stencil.setVisible(false);
        }
      }

      // "NO DECLINE" calendar grid bars, central mute-slash seal & lingering muted-mic floor icons
      if (d.gridBars) {
        const showGrid = fade > 0.01;
        const gridY = preImpact ? blockY + 0.05 : 0.10;
        const span = blockRad * 1.32;
        const barFade = preImpact ? blockOp * 0.85 : fade;

        for (let i = 0; i < d.gridBarCount; i += 1) {
          if (!showGrid || barFade <= 0.01) {
            d.gridBars.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
            continue;
          }
          if (i < 3) {
            // 3 horizontal calendar row dividers
            const zOff = (i - 1) * span * 0.34;
            d.gridBars.setInstance(
              i,
              d.wx,
              gridY,
              d.wz + zOff,
              0,
              0,
              0,
              span * barFade,
              0.045,
              0.065,
              PAL.r.hexMid,
              inHold ? 0.78 : lerp(1.02, 1.5, beats.climax),
            );
          } else if (i < 6) {
            // 3 vertical calendar column dividers
            const xOff = (i - 4) * span * 0.34;
            d.gridBars.setInstance(
              i,
              d.wx + xOff,
              gridY,
              d.wz,
              0,
              0,
              0,
              0.065,
              0.045,
              span * barFade,
              PAL.r.hexMid,
              inHold ? 0.78 : lerp(1.02, 1.5, beats.climax),
            );
          } else if (i === 6) {
            // Top calendar "ALL-HANDS" header bar (dark plum + crimson trim)
            d.gridBars.setInstance(
              i,
              d.wx,
              gridY + 0.03,
              d.wz - span * 0.48,
              0,
              0,
              0,
              span * 1.04 * barFade,
              0.08,
              0.24 * barFade,
              PAL.r.hexDark,
              0.88,
            );
          } else if (i === 7) {
            // Central glowing "NO DECLINE" diagonal mute-bar outer crimson beam
            d.gridBars.setInstance(
              i,
              d.wx,
              gridY + 0.09,
              d.wz,
              0,
              PI * 0.25,
              0,
              span * 1.24 * barFade,
              0.08,
              0.22 * barFade,
              PAL.r.hexMid,
              inHold ? 0.85 : lerp(1.15, 2.2, beats.climax),
            );
          } else if (i === 8) {
            // Central glowing "NO DECLINE" diagonal mute-bar hot white-peach core (3.0x HDR)
            d.gridBars.setInstance(
              i,
              d.wx,
              gridY + 0.13,
              d.wz,
              0,
              PI * 0.25,
              0,
              span * 1.18 * barFade,
              0.05,
              0.085 * barFade,
              PAL.r.hexCore,
              inHold ? 0.65 : lerp(1.5, PAL.r.hdr, beats.climax),
            );
          } else if (i === 9) {
            // Central muted-mic floor badge core
            d.gridBars.setInstance(
              i,
              d.wx,
              gridY + 0.07,
              d.wz,
              0,
              0,
              0,
              0.36 * barFade,
              0.10,
              0.52 * barFade,
              PAL.r.hexDark,
              0.85,
            );
          } else if (i < 12) {
            // 2 conference-table boundary side rails
            const side = i === 10 ? -1 : 1;
            d.gridBars.setInstance(
              i,
              d.wx + side * span * 0.52,
              gridY + 0.04,
              d.wz,
              0,
              0,
              0,
              0.10,
              0.12 * barFade,
              span * 1.02 * barFade,
              PAL.r.hexDark,
              0.88,
            );
          } else {
            // 4 lingering muted-mic floor icons around the 360px perimeter (post-impact)
            if (postImpact) {
              const qIdx = i - 12;
              const ang = qIdx * HALF_PI + PI * 0.25;
              const rad = d.R * 0.68;
              const ix = d.wx + Math.cos(ang) * rad;
              const iz = d.wz + Math.sin(ang) * rad;
              d.gridBars.setInstance(
                i,
                ix,
                0.11,
                iz,
                0,
                PI * 0.25,
                0,
                0.48 * fade,
                0.045,
                0.09 * fade,
                PAL.r.hexCore,
                lerp(1.25, 2.2, beats.climax),
              );
            } else {
              d.gridBars.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
            }
          }
        }
      }

      // Beat 5 ink-soot aftermath puff
      if (d.sootPuff) {
        if (beats.aftermath > 0.01) {
          const uA = beats.aftermath;
          const s = d.R * (1.05 + 0.55 * easeOutQuad(uA));
          d.sootPuff.setVisible(true);
          d.sootPuff.setPos(d.wx, 0.35 + uA * 0.5, d.wz);
          d.sootPuff.mesh.lookAt(ctx.cameraPos);
          d.sootPuff.setScale(s, s, 1);
          d.sootPuff.setOpacity(Math.sin(uA * PI) * 0.45);
          d.sootPuff.setDissolve(uA);
        } else {
          d.sootPuff.setVisible(false);
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Public Champion VFX Export Contract (`hr`)
// ---------------------------------------------------------------------------
export default {
  // =========================================================================
  // AA — Origami Memo-Card (Ranged 460 px, speed 1500 px/s) | Flocking Swarm
  // =========================================================================
  atk: {
    upgraded: true,
    topology: 'Flocking Swarm',
    speed: 1500,
    fire(k, a, fromPos, toPos) {
      const fx = fromPos.x;
      const fy = fromPos.y;
      const fz = fromPos.z;
      const tx = toPos.x;
      const ty = toPos.y;
      const tz = toPos.z;
      const worldDist = Math.hypot(tx - fx, ty - fy, tz - fz);
      const windupDur = 0.035; // 35ms staff flourish
      const flightDur = Math.min(0.46, Math.max(0.08, worldDist / 15.0));
      const impactAt = windupDur + flightDur;
      const totalDur = impactAt + 0.18;

      if (a && a.f != null) {
        k.recoil(a.f, 'atk', 0.40);
        k.pulseRim(a.f, PAL.aa.hexMid, 0.85, 0.16);
      }
      k.lightWorld(fx, fy, fz, PAL.aa.hexMid, 2.4, 0.10);

      k.spawnEffect({
        dur: totalDur,
        buildupEnd: windupDur,
        telegraphEnd: windupDur,
        holdStart: windupDur * 0.4,
        holdEnd: windupDur,
        climaxEnd: windupDur + 0.04,
        sustainEnd: impactAt,
        hdrPeak: PAL.aa.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.attackerId = a ? a.f : null;
          d.targetId = a ? a.t : null;
          d.fx = fx;
          d.fy = fy;
          d.fz = fz;
          d.tx = tx;
          d.ty = ty;
          d.tz = tz;
          d.windup = windupDur;
          d.flight = flightDur;
          d.impactAt = impactAt;
          d.arcSign = ctx.rng() < 0.5 ? 1 : -1;
          d.arcBow = Math.min(0.52, worldDist * 0.13) * d.arcSign;
          d.lastT = -1;
          d.fPhase0 = ctx.rng() * TAU;
          d.fPhase1 = ctx.rng() * TAU;
          d.fPhase2 = ctx.rng() * TAU;

          // Beat 1: Warm peach wax-seal glint on weapon_tip
          d.seal = ctx.mesh('sigil', 'plane', {
            style: 0,
            primary: PAL.aa.mid,
            secondary: PAL.aa.dark,
            core: PAL.aa.core,
            spinDir: 2.2,
          });

          // Crisp folded origami crest (#FFF0E0 2.0x HDR hot core)
          d.crest = ctx.mesh('solid', 'shard', {
            dark: PAL.aa.dark,
            mid: PAL.aa.mid,
            core: PAL.aa.core,
            fresnelPower: 1.9,
            hdrBoost: PAL.aa.hdr,
          });
          if (d.crest) d.crest.setVisible(false);

          // Folded 3D origami memo-card planes (dark plum underside + peach face + hot seal tab)
          d.card = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: 3,
            life: totalDur,
            hdr: 1.0,
          });

          // 3 tiny instanced paper-slip flockers curling along seeded offset splines
          d.flockers = ctx.swarmInstanced('shard', {
            mode: 'custom',
            count: 3,
            life: totalDur,
            hdr: 1.0,
          });

          // Gentle stationery ribbon wake
          d.trail = ctx.trail({
            outer: PAL.aa.dark,
            mid: PAL.aa.mid,
            hot: PAL.aa.core,
            hdrBoost: 1.45,
            scrollSpeed: 3.4,
          });
          if (d.trail) {
            _vA.set(fx, fy, fz);
            d.trail.reset(_vA);
          }
        },
        onUpdate(t, dt, _beats, ctx) {
          const d = ctx.data;
          if (d.targetId != null && k.ent(d.targetId)) {
            k.socketPos(d.targetId, 'chest', _vB);
            d.tx = _vB.x;
            d.ty = _vB.y;
            d.tz = _vB.z;
          }

          // Beat 1: 35ms wax-seal glint on weapon_tip
          if (d.seal) {
            const sOp = 1.0 - smoothstep(0.015, 0.075, t);
            if (sOp > 0.01) {
              if (d.attackerId != null && k.ent(d.attackerId)) {
                k.socketPos(d.attackerId, 'weapon_tip', _vA);
                d.fx = _vA.x;
                d.fy = _vA.y;
                d.fz = _vA.z;
              }
              const s = 0.24 + 0.34 * easeOutExpo(clamp01(t / 0.04));
              d.seal.setVisible(true);
              d.seal.setPos(d.fx, d.fy, d.fz);
              d.seal.mesh.lookAt(ctx.cameraPos);
              d.seal.setScale(s, s, 1);
              d.seal.setOpacity(sOp);
              d.seal.setTime(t);
            } else {
              d.seal.setVisible(false);
            }
          }

          const uFlight = clamp01((t - d.windup) / Math.max(0.01, d.flight));
          const inFlight = t >= d.windup && t <= d.impactAt;
          const dx = d.tx - d.fx;
          const dy = d.ty - d.fy;
          const dz = d.tz - d.fz;
          const hLen = Math.max(0.001, Math.hypot(dx, dz));
          const sideX = -dz / hLen;
          const sideZ = dx / hLen;
          const archEnv = Math.sin(uFlight * PI);
          const px = lerp(d.fx, d.tx, uFlight) + sideX * d.arcBow * archEnv;
          const py = lerp(d.fy, d.ty, uFlight) + archEnv * 0.22;
          const pz = lerp(d.fz, d.tz, uFlight) + sideZ * d.arcBow * archEnv;

          // Tangent along curved glide path
          const dArch = Math.cos(uFlight * PI) * PI;
          const tanX = dx + sideX * d.arcBow * dArch;
          const tanY = dy + 0.22 * dArch;
          const tanZ = dz + sideZ * d.arcBow * dArch;
          const e = alignZToDir(tanX, tanY, tanZ);
          const spinY = t * 8.5 * d.arcSign;

          if (d.crest) {
            if (inFlight) {
              d.crest.setVisible(true);
              d.crest.setPos(px, py + 0.03, pz);
              d.crest.setRot(HALF_PI, e[1] + spinY, 0.28 * d.arcSign);
              d.crest.setScale(0.22, 0.34, 0.14);
              d.crest.setOpacity(1.0);
              d.crest.setHdr(PAL.aa.hdr);
              d.crest.setTime(t);
            } else {
              d.crest.setVisible(false);
            }
          }

          if (d.card) {
            if (inFlight) {
              const bank = 0.36 * d.arcSign * archEnv;
              // 0: Dark-plum underside fold (#2E1E36, zero bloom)
              d.card.setInstance(0, px, py - 0.025, pz, e[0] + 0.08, e[1] + spinY, bank, 0.30, 0.028, 0.22, PAL.aa.hexDark, 0.82);
              // 1: Warm peach origami face (#F7A072)
              d.card.setInstance(1, px, py + 0.012, pz, e[0] - 0.06, e[1] + spinY, bank, 0.28, 0.024, 0.20, PAL.aa.hexMid, 0.98);
              // 2: Hot folded wax-seal crest (#FFF0E0 2.0x)
              d.card.setInstance(2, px, py + 0.032, pz, e[0], e[1] + spinY, bank, 0.09, 0.03, 0.09, PAL.aa.hexCore, PAL.aa.hdr);
            } else {
              // Miss / blind path: unfolds cleanly into 3 dim #2E1E36 paper flakes
              const uFade = clamp01((t - d.impactAt) / 0.16);
              const flFade = 1.0 - uFade;
              if (flFade > 0.02 && t > d.impactAt) {
                for (let i = 0; i < 3; i += 1) {
                  const ang = i * 2.094 + d.fPhase0;
                  const drift = easeOutQuad(uFade) * 0.38;
                  d.card.setInstance(
                    i,
                    d.tx + Math.cos(ang) * drift,
                    d.ty - uFade * 0.22 + (i - 1) * 0.04,
                    d.tz + Math.sin(ang) * drift,
                    uFade * 2.5 + i,
                    ang,
                    uFade * 1.8,
                    0.16 * flFade,
                    0.02 * flFade,
                    0.12 * flFade,
                    PAL.aa.hexDark,
                    0.75,
                  );
                }
              } else {
                for (let i = 0; i < 3; i += 1) {
                  d.card.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.aa.hexDark, 0);
                }
              }
            }
          }

          // 3 tiny instanced paper-slip flockers curling around the memo-card
          if (d.flockers) {
            for (let i = 0; i < 3; i += 1) {
              if (!inFlight) {
                d.flockers.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.aa.hexDark, 0);
                continue;
              }
              const ph = i === 0 ? d.fPhase0 : (i === 1 ? d.fPhase1 : d.fPhase2);
              const lagU = clamp01(uFlight - (i + 1) * 0.065);
              const lEnv = Math.sin(lagU * PI);
              const orbitR = 0.16 + 0.08 * i;
              const ang = lagU * 9.5 + ph;
              const ox = lerp(d.fx, d.tx, lagU) + sideX * (d.arcBow * lEnv + Math.cos(ang) * orbitR);
              const oy = lerp(d.fy, d.ty, lagU) + lEnv * 0.20 + Math.sin(ang) * orbitR * 0.65;
              const oz = lerp(d.fz, d.tz, lagU) + sideZ * (d.arcBow * lEnv + Math.cos(ang) * orbitR);
              const sc = (0.09 + 0.03 * lEnv) * smoothstep(0.0, 0.08, lagU);
              d.flockers.setInstance(
                i,
                ox,
                oy,
                oz,
                ang * 0.8,
                e[1],
                ang * 1.3,
                sc * 1.4,
                sc * 0.35,
                sc * 0.9,
                i === 0 ? PAL.aa.hexCore : PAL.aa.hexMid,
                i === 0 ? 1.55 : 0.95,
              );
            }
          }

          // Scrub-safe warm stationery ribbon trail
          if (d.trail) {
            if (t >= d.windup) {
              if (dt === 0 || d.lastT > t) {
                const u0 = Math.max(0, uFlight - 0.55);
                const e0 = Math.sin(u0 * PI);
                _vC.set(
                  lerp(d.fx, d.tx, u0) + sideX * d.arcBow * e0,
                  lerp(d.fy, d.ty, u0) + e0 * 0.22,
                  lerp(d.fz, d.tz, u0) + sideZ * d.arcBow * e0,
                );
                d.trail.reset(_vC);
                for (let s = 1; s <= 10; s += 1) {
                  const us = lerp(u0, uFlight, s / 10);
                  const es = Math.sin(us * PI);
                  _vC.set(
                    lerp(d.fx, d.tx, us) + sideX * d.arcBow * es,
                    lerp(d.fy, d.ty, us) + es * 0.22,
                    lerp(d.fz, d.tz, us) + sideZ * d.arcBow * es,
                  );
                  d.trail.push(_vC, ctx.cameraPos, 0.11);
                }
              } else if (inFlight) {
                _vC.set(px, py, pz);
                d.trail.push(_vC, ctx.cameraPos, 0.11);
              }
              const tailFade = 1.0 - smoothstep(d.impactAt, d.impactAt + 0.16, t);
              d.trail.setOpacity(tailFade * 0.85);
              d.trail.setDissolve(1.0 - tailFade);
              d.trail.setTime(t);
              d.lastT = t;
            } else {
              d.trail.setVisible(false);
            }
          }
        },
      });

      return impactAt;
    },

    hit(k, a, hitPos) {
      const hx = hitPos.x;
      const hy = hitPos.y;
      const hz = hitPos.z;
      if (a && a.t != null) {
        k.pulseRim(a.t, PAL.aa.hexMid, 0.85, 0.16);
      }
      k.lightWorld(hx, hy, hz, PAL.aa.hexMid, 3.2, 0.16);

      k.spawnEffect({
        dur: 0.34,
        buildupEnd: 0.01,
        telegraphEnd: 0.01,
        holdStart: 0.0,
        holdEnd: 0.01,
        climaxEnd: 0.08,
        sustainEnd: 0.14,
        hdrPeak: PAL.aa.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.hx = hx;
          d.hy = hy;
          d.hz = hz;

          // Warm peach wax-seal pop at target chest
          d.sealPop = ctx.mesh('sigil', 'plane', {
            style: 0,
            primary: PAL.aa.mid,
            secondary: PAL.aa.dark,
            core: PAL.aa.core,
            spinDir: 1.6,
          });

          d.ring = ctx.mesh('ribbon', 'muzzleRing', {
            outer: PAL.aa.dark,
            mid: PAL.aa.mid,
            hot: PAL.aa.core,
            hdrBoost: PAL.aa.hdr,
            scrollSpeed: 3.0,
          });

          // 5 seeded parchment motes drifting upward with gentle flutter drag
          ctx.burstInstanced('shard', {
            origin: { x: hx, y: hy, z: hz },
            count: 5,
            delay: 0,
            life: 0.32,
            speedMin: 0.8,
            speedMax: 2.2,
            upMin: 0.9,
            upMax: 2.0,
            drag: 3.4,
            gravity: 0.8,
            scaleMin: 0.09,
            scaleMax: 0.16,
            aspectX: 1.45,
            aspectY: 0.35,
            aspectZ: 1.0,
            colorA: PAL.aa.core,
            colorB: PAL.aa.mid,
            hdr: 1.65,
          });
        },
        onUpdate(t, _dt, _beats, ctx) {
          const d = ctx.data;
          const u = clamp01(t / 0.24);
          if (d.sealPop) {
            const s = 0.28 + 0.54 * easeOutExpo(u);
            d.sealPop.setPos(d.hx, d.hy, d.hz);
            d.sealPop.mesh.lookAt(ctx.cameraPos);
            d.sealPop.setScale(s, s, 1);
            d.sealPop.setOpacity((1.0 - smoothstep(0.35, 1.0, u)) * 0.92);
            d.sealPop.setTime(t);
          }
          if (d.ring) {
            const s = 0.20 + 0.52 * easeOutQuad(u);
            d.ring.setPos(d.hx, d.hy, d.hz);
            d.ring.mesh.lookAt(ctx.cameraPos);
            d.ring.setScale(s, s, s * 0.45);
            d.ring.setOpacity(1.0 - smoothstep(0.25, 1.0, u));
            d.ring.setDissolve(smoothstep(0.32, 1.0, u));
            d.ring.setHdr(lerp(PAL.aa.hdr, 0.85, u));
            d.ring.setTime(t);
          }
        },
      });
    },
  },

  // =========================================================================
  // Q — Feedback Hook (`projectile`, charm 1100ms) | Spline Tendrils
  // =========================================================================
  q: {
    upgraded: true,
    topology: 'Spline Tendrils',
    cast(k, m) {
      if (!m) return false;
      const sid = m.sid != null ? m.sid : null;

      // Champion / enemy hit event: snap envelope open into speech-bubble heart + 1100ms charm tether
      if (m.k === 'hit') {
        const victimId = m.id != null ? m.id : (m.tid != null ? m.tid : null);
        const fl = sid != null ? activeQFlights.get(sid) : null;
        if (fl) {
          fl.hit = true;
          if (fl.handle && fl.handle.isAlive()) fl.handle.stop();
          activeQFlights.delete(sid);
        }
        let hx = 0;
        let hy = 0.95;
        let hz = 0;
        if (victimId != null && k.ent(victimId)) {
          k.socketPos(victimId, 'chest', _vA);
          hx = _vA.x;
          hy = _vA.y;
          hz = _vA.z;
        } else if (fin(m.x, m.y)) {
          hx = m.x * S;
          hz = m.y * S;
        }
        spawnQCharmClimaxAndTether(k, sid, victimId, hx, hy, hz, (m.charm && m.charm.ms) || m.ms || 1100);
        return false;
      }

      if (m.k !== 'proj' && !fin(m.x, m.y)) return false;

      // Clean up prior flight if caster double-casts in practice ground
      if (sid != null && activeQFlights.has(sid)) {
        const prev = activeQFlights.get(sid);
        if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
        activeQFlights.delete(sid);
      }

      const rangeSim = fin(m.range) ? m.range : 880;
      const speedSim = fin(m.speed) ? m.speed : 1650;
      const widthSim = fin(m.width) ? m.width : 75;
      const rangeW = rangeSim * S;
      const halfW = Math.max(0.28, widthSim * S * 0.5);
      const holdDur = 0.055; // 55ms invite-toss windup
      const flightDur = Math.max(0.14, rangeSim / Math.max(100, speedSim)); // ~0.533s
      const travelEnd = holdDur + flightDur;
      const totalDur = travelEnd + 0.45;

      const me = k.me(m);
      let ox = (fin(m.x) ? m.x : me.x) * S;
      let oy = 0.90;
      let oz = (fin(m.y) ? m.y : me.y) * S;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'weapon_tip', _vA);
        ox = _vA.x;
        oy = _vA.y;
        oz = _vA.z;
      }

      const dLen = Math.hypot(m.dx || 0, m.dy || 0);
      const dx = dLen > 1e-4 ? (m.dx / dLen) : Math.cos(k.ang(m));
      const dz = dLen > 1e-4 ? (m.dy / dLen) : Math.sin(k.ang(m));
      const sideX = -dz;
      const sideZ = dx;
      const yaw = Math.atan2(dx, dz);

      if (sid != null) {
        k.recoil(sid, 'q', 0.65);
        k.pulseRim(sid, PAL.q.hexMid, 1.25, 0.28);
      }
      k.lightWorld(ox, oy, oz, PAL.q.hexMid, 5.0, 0.16);

      const dashPairs = k.lite ? 4 : 7;
      const flightRec = { handle: null, hit: false, casterId: sid };

      const handle = k.spawnEffect({
        dur: totalDur,
        buildupEnd: holdDur,
        telegraphEnd: holdDur,
        holdStart: holdDur * 0.2,
        holdEnd: holdDur,
        climaxEnd: holdDur + 0.06,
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
          d.dashPairs = dashPairs;
          d.lastT = -1;

          // Beat 1: Rose-peach calligraphy ribbon coiling around weapon_tip during 55ms hold
          d.coil = ctx.mesh('ribbon', 'arcRibbon', {
            outer: PAL.q.dark,
            mid: PAL.q.rose,
            hot: PAL.q.core,
            hdrBoost: 1.75,
            scrollSpeed: 4.0,
          });

          // Beat 2: Subtle peach quotation-mark border dashes edging the 880x75px corridor
          d.laneDashes = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: dashPairs * 2,
            life: totalDur,
            hdr: 1.0,
          });

          // Beat 4: Beveled 3D calendar-invite envelope body (#361C2E backing + #F7A072 body + 2.6x #FFF5EB crease)
          d.envBack = ctx.mesh('solid', 'box', {
            dark: PAL.q.dark,
            mid: PAL.q.mid,
            core: PAL.q.core,
            fresnelPower: 2.0,
            hdrBoost: 1.35,
          });
          if (d.envBack) d.envBack.setVisible(false);

          d.envCrease = ctx.mesh('solid', 'shard', {
            dark: PAL.q.dark,
            mid: PAL.q.mid,
            core: PAL.q.core,
            fresnelPower: 1.6,
            hdrBoost: PAL.q.hdr,
          });
          if (d.envCrease) d.envCrease.setVisible(false);

          // Envelope trim + rose wax seal + twin calendar date-tab notches
          d.envTrim = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: 4,
            life: totalDur,
            hdr: 1.0,
          });

          // Twin sinusoidal calligraphy spline ribbons unspooling behind the invite
          d.trailA = ctx.trail({
            outer: PAL.q.dark,
            mid: PAL.q.mid,
            hot: PAL.q.core,
            hdrBoost: 1.9,
            scrollSpeed: 3.4,
          });
          if (d.trailA) {
            _vA.set(ox, oy, oz);
            d.trailA.reset(_vA);
          }

          if (!k.lite) {
            d.trailB = ctx.trail({
              outer: PAL.q.dark,
              mid: PAL.q.rose,
              hot: PAL.q.core,
              hdrBoost: 1.75,
              scrollSpeed: 3.8,
            });
            if (d.trailB) {
              _vA.set(ox, oy, oz);
              d.trailB.reset(_vA);
            }
          }
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;

          // Beat 1: 55ms calligraphy coil around weapon_tip
          if (d.coil) {
            const cOp = 1.0 - smoothstep(d.holdDur * 0.5, d.holdDur + 0.08, t);
            if (cOp > 0.01) {
              if (d.sid != null && k.ent(d.sid)) {
                k.socketPos(d.sid, 'weapon_tip', _vA);
                d.ox = _vA.x;
                d.oy = _vA.y;
                d.oz = _vA.z;
              }
              const rad = lerp(0.55, 0.20, beats.holdDip);
              d.coil.setVisible(true);
              d.coil.setPos(d.ox, d.oy, d.oz);
              d.coil.setRot(0.35, t * 14.0, 0.25);
              d.coil.setScale(rad, 0.75, rad);
              d.coil.setOpacity(cOp * 0.92);
              d.coil.setTime(t);
            } else {
              d.coil.setVisible(false);
            }
          }

          const uFlight = clamp01((t - d.holdDur) / Math.max(0.01, d.flightDur));
          const inFlight = t >= d.holdDur && t <= d.travelEnd;
          const tailFade = 1.0 - smoothstep(d.travelEnd, d.travelEnd + 0.42, t);
          const distNow = uFlight * d.rangeW;
          const px = d.ox + d.dx * distNow;
          const py = d.oy + Math.sin(uFlight * PI) * 0.14;
          const pz = d.oz + d.dz * distNow;

          // Beat 2: Subtle peach quotation-mark border dashes along 880x75px corridor
          if (d.laneDashes) {
            const laneOp = (1.0 - smoothstep(d.travelEnd * 0.65, d.travelEnd, t)) * smoothstep(0.0, 0.03, t);
            for (let i = 0; i < d.dashPairs; i += 1) {
              const frac = (i + 0.5) / d.dashPairs;
              const passed = frac < uFlight;
              const s = (passed ? 0.35 : 1.0) * laneOp;
              const along = frac * d.rangeW;
              const bx = d.ox + d.dx * along;
              const bz = d.oz + d.dz * along;
              const idxL = i * 2;
              const idxR = idxL + 1;
              if (s > 0.02) {
                d.laneDashes.setInstance(
                  idxL,
                  bx + d.sideX * d.halfW,
                  0.06,
                  bz + d.sideZ * d.halfW,
                  0,
                  d.yaw + 0.12,
                  0,
                  0.06 * s,
                  0.03,
                  0.34 * s,
                  PAL.q.hexMid,
                  0.98,
                );
                d.laneDashes.setInstance(
                  idxR,
                  bx - d.sideX * d.halfW,
                  0.06,
                  bz - d.sideZ * d.halfW,
                  0,
                  d.yaw - 0.12,
                  0,
                  0.06 * s,
                  0.03,
                  0.34 * s,
                  PAL.q.hexMid,
                  0.98,
                );
              } else {
                d.laneDashes.setInstance(idxL, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
                d.laneDashes.setInstance(idxR, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
              }
            }
          }

          // Spiraling 3D calendar-invite envelope
          const roll = uFlight * PI * 3.5;
          if (d.envBack) {
            if (inFlight) {
              d.envBack.setVisible(true);
              d.envBack.setPos(px, py, pz);
              d.envBack.setRot(0.18, d.yaw, roll);
              d.envBack.setScale(0.56, 0.085, 0.38);
              d.envBack.setOpacity(1.0);
              d.envBack.setHdr(1.25);
              d.envBack.setTime(t);
            } else {
              d.envBack.setVisible(false);
            }
          }

          if (d.envCrease) {
            if (inFlight) {
              d.envCrease.setVisible(true);
              d.envCrease.setPos(px, py + 0.04, pz);
              d.envCrease.setRot(HALF_PI, d.yaw, roll);
              d.envCrease.setScale(0.34, 0.44, 0.14);
              d.envCrease.setOpacity(1.0);
              d.envCrease.setHdr(PAL.q.hdr);
              d.envCrease.setTime(t);
            } else {
              d.envCrease.setVisible(false);
            }
          }

          if (d.envTrim) {
            if (inFlight) {
              // 0: Hot top crease edge (#FFF5EB 2.6x)
              d.envTrim.setInstance(0, px + d.dx * 0.16, py + 0.03, pz + d.dz * 0.16, 0.18, d.yaw, roll, 0.54, 0.04, 0.06, PAL.q.hexCore, PAL.q.hdr);
              // 1: Rose wax-seal heart dot centered on envelope
              d.envTrim.setInstance(1, px, py + 0.065, pz, 0.18, d.yaw, roll + 0.785, 0.14, 0.045, 0.14, PAL.q.hexRose, 1.45);
              // 2-3: Twin calendar date-tab notches along top rim
              d.envTrim.setInstance(2, px + d.dx * 0.21 + d.sideX * 0.16, py + 0.04, pz + d.dz * 0.21 + d.sideZ * 0.16, 0, d.yaw, roll, 0.07, 0.06, 0.08, PAL.q.hexDark, 0.85);
              d.envTrim.setInstance(3, px + d.dx * 0.21 - d.sideX * 0.16, py + 0.04, pz + d.dz * 0.21 - d.sideZ * 0.16, 0, d.yaw, roll, 0.07, 0.06, 0.08, PAL.q.hexDark, 0.85);
            } else {
              for (let i = 0; i < 4; i += 1) {
                d.envTrim.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
              }
            }
          }

          // Twin sinusoidal calligraphy spline ribbons (scrub-safe rebuild when dt === 0 or scrub backwards)
          const waveAmp = 0.26 * Math.sin(clamp01(uFlight * 1.15) * PI * 0.85 + 0.15);
          const waveA = Math.sin(uFlight * PI * 5.0) * waveAmp;
          const liftA = Math.cos(uFlight * PI * 5.0) * 0.13;

          if (d.trailA) {
            if (t >= d.holdDur) {
              if (dt === 0 || d.lastT > t) {
                const u0 = Math.max(0, uFlight - 0.62);
                const w0 = Math.sin(u0 * PI * 5.0) * 0.24;
                const l0 = Math.cos(u0 * PI * 5.0) * 0.13;
                _vC.set(d.ox + d.dx * u0 * d.rangeW + d.sideX * w0, d.oy + l0, d.oz + d.dz * u0 * d.rangeW + d.sideZ * w0);
                d.trailA.reset(_vC);
                for (let s = 1; s <= 14; s += 1) {
                  const us = lerp(u0, uFlight, s / 14);
                  const ws = Math.sin(us * PI * 5.0) * 0.24;
                  const ls = Math.cos(us * PI * 5.0) * 0.13;
                  _vC.set(d.ox + d.dx * us * d.rangeW + d.sideX * ws, d.oy + Math.sin(us * PI) * 0.14 + ls, d.oz + d.dz * us * d.rangeW + d.sideZ * ws);
                  d.trailA.push(_vC, ctx.cameraPos, 0.20);
                }
              } else if (inFlight) {
                _vC.set(px + d.sideX * waveA, py + liftA, pz + d.sideZ * waveA);
                d.trailA.push(_vC, ctx.cameraPos, 0.20);
              }
              d.trailA.setOpacity(tailFade * 0.92);
              d.trailA.setDissolve(1.0 - tailFade);
              d.trailA.setTime(t);
            } else {
              d.trailA.setVisible(false);
            }
          }

          if (d.trailB) {
            if (t >= d.holdDur) {
              if (dt === 0 || d.lastT > t) {
                const u0 = Math.max(0, uFlight - 0.62);
                const w0 = -Math.sin(u0 * PI * 5.0) * 0.24;
                const l0 = -Math.cos(u0 * PI * 5.0) * 0.13;
                _vC.set(d.ox + d.dx * u0 * d.rangeW + d.sideX * w0, d.oy + l0, d.oz + d.dz * u0 * d.rangeW + d.sideZ * w0);
                d.trailB.reset(_vC);
                for (let s = 1; s <= 14; s += 1) {
                  const us = lerp(u0, uFlight, s / 14);
                  const ws = -Math.sin(us * PI * 5.0) * 0.24;
                  const ls = -Math.cos(us * PI * 5.0) * 0.13;
                  _vC.set(d.ox + d.dx * us * d.rangeW + d.sideX * ws, d.oy + Math.sin(us * PI) * 0.14 + ls, d.oz + d.dz * us * d.rangeW + d.sideZ * ws);
                  d.trailB.push(_vC, ctx.cameraPos, 0.16);
                }
              } else if (inFlight) {
                _vC.set(px - d.sideX * waveA, py - liftA, pz - d.sideZ * waveA);
                d.trailB.push(_vC, ctx.cameraPos, 0.16);
              }
              d.trailB.setOpacity(tailFade * 0.85);
              d.trailB.setDissolve(1.0 - tailFade);
              d.trailB.setTime(t);
            } else {
              d.trailB.setVisible(false);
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
      if (sid != null) activeQFlights.set(sid, flightRec);

      // Return false so router.js preserves authoritative 880x75px telegraph corridor + land()
      return false;
    },

    land(k, m, x, y) {
      const sid = m && m.sid != null ? m.sid : null;
      const fl = sid != null ? activeQFlights.get(sid) : null;
      if (fl && fl.hit) return;

      const wx = (fin(x) ? x : 0) * S;
      const wz = (fin(y) ? y : 0) * S;
      const targetId = m && (m.id != null ? m.id : (m.tid != null ? m.tid : null));

      if (targetId != null) {
        spawnQCharmClimaxAndTether(k, sid, targetId, wx, 0.95, wz, (m && m.charm && m.charm.ms) || 1100);
      } else {
        // Max-range miss: clean ribbon fade into 14 seeded rose-peach paper petals (zero charm tether)
        spawnQMissPetals(k, wx, 0.85, wz);
      }
    },
  },

  // =========================================================================
  // W — Buddy System (`link` / `linkShare` / `linkEnd`, 6000ms) | Catenary Chains
  // =========================================================================
  w: {
    upgraded: true,
    topology: 'Catenary Chains',
    cast(k, m) {
      if (!m) return false;
      const lid = m.lid || null;
      const sid = m.sid != null ? m.sid : null;

      // 1. Damage-Split Pulse (`linkShare`): race 2.4x HDR surge bead from victim (m.a) to partner (m.b)
      if (m.k === 'linkShare') {
        let rec = lid ? activeLinks.get(lid) : null;
        if (!rec && (m.a != null || m.b != null)) {
          for (const r of activeLinks.values()) {
            if ((r.aId === m.a && r.bId === m.b) || (r.aId === m.b && r.bId === m.a)) {
              rec = r;
              break;
            }
          }
        }
        if (rec) {
          triggerLinkSharePulse(k, rec, m.a, m.b);
        } else if (m.b != null && k.ent(m.b)) {
          k.pulseRim(m.b, PAL.w.hexCore, 1.4, 0.24);
        }
        return true;
      }

      // 2. Link Termination (`linkEnd`): snap whip if broken by distance/death, else clean symmetric untie
      if (m.k === 'linkEnd') {
        const rec = (lid && activeLinks.get(lid)) || (sid != null && activeLinks.get(sid)) || null;
        if (rec) {
          if (rec.lid) activeLinks.delete(rec.lid);
          if (rec.sid != null && activeLinks.get(rec.sid) === rec) activeLinks.delete(rec.sid);
          const entA = rec.aId != null ? k.ent(rec.aId) : null;
          const entB = rec.bId != null ? k.ent(rec.bId) : null;
          const sep = Math.hypot(rec.bx - rec.ax, rec.bz - rec.az);
          const broken = !!(m.broken || (entA && entA.dead) || (entB && entB.dead) || sep > 8.6 || rec.lastT < rec.linkDur - 0.15);
          spawnLinkAftermath(k, rec.ax, rec.ay, rec.az, rec.bx, rec.by, rec.bz, broken);
          if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
        }
        return true;
      }

      if (m.k === 'heal') {
        const hid = m.id != null ? m.id : sid;
        if (hid != null) k.pulseRim(hid, PAL.w.hexMid, 1.15, 0.28);
        return true;
      }

      // 3. Link Creation (`link` or direct cast): clean up any prior link for this caster/lid
      const prev = (lid && activeLinks.get(lid)) || (sid != null && activeLinks.get(sid)) || null;
      if (prev) {
        if (prev.lid) activeLinks.delete(prev.lid);
        if (prev.sid != null && activeLinks.get(prev.sid) === prev) activeLinks.delete(prev.sid);
        if (prev.handle && prev.handle.isAlive()) prev.handle.stop();
      }

      const aId = m.a != null ? m.a : (m.tid != null ? m.tid : (m.to != null ? m.to : sid));
      const bId = m.b != null ? m.b : (sid != null && sid !== aId ? sid : null);
      const linkDur = Math.max(0.6, ((m.ms || 6000) / 1000));
      const aftermathDur = 0.45;
      const totalDur = linkDur + aftermathDur;
      const holdStart = 0.04;
      const holdEnd = 0.09; // 50ms lanyard clasp click hold

      if (sid != null) {
        k.recoil(sid, 'w', 0.55);
        k.pulseRim(sid, PAL.w.hexMid, 1.2, 0.28);
      }

      let initAx = 0; let initAy = 0.85; let initAz = 0;
      if (aId != null && k.ent(aId)) {
        k.socketPos(aId, 'chest', _vA);
        initAx = _vA.x; initAy = _vA.y; initAz = _vA.z;
      } else {
        const p0 = k.me(m);
        initAx = p0.x * S; initAz = p0.y * S;
      }

      let initBx = initAx + 3.2; let initBy = 0.85; let initBz = initAz;
      if (bId != null && k.ent(bId)) {
        k.socketPos(bId, 'chest', _vB);
        initBx = _vB.x; initBy = _vB.y; initBz = _vB.z;
      } else if (fin(m.x, m.y)) {
        initBx = m.x * S; initBz = m.y * S;
      }

      let initHandX = initAx; let initHandY = 0.82; let initHandZ = initAz;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'hand_l', _vC);
        initHandX = _vC.x; initHandY = _vC.y; initHandZ = _vC.z;
      }

      const segCount = k.lite ? 12 : 20; // Locked mobile:12 / desktop:20 catenary segments
      const entA0 = aId != null ? k.ent(aId) : null;
      const entB0 = bId != null ? k.ent(bId) : null;

      const rec = {
        lid,
        sid,
        aId,
        bId,
        ax: initAx, ay: initAy, az: initAz,
        bx: initBx, by: initBy, bz: initBz,
        linkDur,
        lastT: 0,
        shareT0: -9,
        shareFromA: true,
        shareCount: 0,
        prevHpA: entA0 && fin(entA0.hp) ? entA0.hp : -1,
        prevHpB: entB0 && fin(entB0.hp) ? entB0.hp : -1,
        handle: null,
      };

      const handle = k.spawnEffect({
        dur: totalDur,
        buildupEnd: 0.05,
        telegraphEnd: 0.09,
        holdStart,
        holdEnd,
        climaxEnd: 0.14,
        sustainEnd: linkDur,
        hdrPeak: PAL.w.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.rec = rec;
          d.segCount = segCount;
          d.holdEnd = holdEnd;
          d.linkDur = linkDur;
          d.lockFired = false;
          d.autoBroke = false;
          d.handX = initHandX;
          d.handY = initHandY;
          d.handZ = initHandZ;

          // Beat 1-3: Clasp glint sigils at hand_l / ally A & ally B
          d.claspA = ctx.mesh('sigil', 'plane', {
            style: 0,
            primary: PAL.w.mid,
            secondary: PAL.w.warn,
            core: PAL.w.core,
            spinDir: 1.6,
          });
          d.claspB = ctx.mesh('sigil', 'plane', {
            style: 0,
            primary: PAL.w.mid,
            secondary: PAL.w.warn,
            core: PAL.w.core,
            spinDir: -1.6,
          });

          // Beat 2-3: Soft emerald heal rings around both allies' feet
          if (!k.lite) {
            d.healA = ctx.mesh('vortex', 'polarRing', {
              outer: PAL.w.dark,
              mid: PAL.w.mid,
              inner: PAL.w.core,
              hot: PAL.w.core,
              swirlTwist: 1.8,
              spinSpeed: 1.4,
              hdrBoost: 1.35,
            });
            d.healB = ctx.mesh('vortex', 'polarRing', {
              outer: PAL.w.dark,
              mid: PAL.w.mid,
              inner: PAL.w.core,
              hot: PAL.w.core,
              swirlTwist: -1.8,
              spinSpeed: 1.4,
              hdrBoost: 1.35,
            });
          }

          // Beat 3-4: Twin HR ID-Badge medallions snapping onto a.chest and b.chest
          d.badgeA = ctx.mesh('solid', 'box', {
            dark: PAL.w.dark,
            mid: PAL.w.mid,
            core: PAL.w.core,
            fresnelPower: 2.0,
            hdrBoost: 1.45,
          });
          d.badgeB = ctx.mesh('solid', 'box', {
            dark: PAL.w.dark,
            mid: PAL.w.mid,
            core: PAL.w.core,
            fresnelPower: 2.0,
            hdrBoost: 1.45,
          });

          // Beat 4: Twin braided emerald-peach lanyard straps (2 * segCount instanced links)
          d.braid = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: segCount * 2,
            life: totalDur,
            hdr: 1.0,
          });

          // Glowing central stitch core along the catenary curve
          d.stitch = ctx.lightning({
            outer: PAL.w.dark,
            mid: PAL.w.mid,
            hot: PAL.w.core,
            hdrBoost: 1.55,
            scrollSpeed: 2.6,
          });

          // Damage-Split Climax: 2.4x HDR #FFE8D6 surge bead + 4 trailing glint sparks
          d.surge = ctx.swarmInstanced('glint', {
            mode: 'custom',
            count: 5,
            life: totalDur,
            hdr: PAL.w.hdr,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;
          const r = d.rec;
          r.lastT = t;
          if (t < d.holdEnd) d.lockFired = false;

          // Resolve live ally chest sockets
          const entA = r.aId != null ? k.ent(r.aId) : null;
          const entB = r.bId != null ? k.ent(r.bId) : null;
          if (entA && !entA.dead) {
            k.socketPos(r.aId, 'chest', _vA);
            r.ax = _vA.x; r.ay = _vA.y; r.az = _vA.z;
          }
          if (entB && !entB.dead) {
            k.socketPos(r.bId, 'chest', _vB);
            r.bx = _vB.x; r.by = _vB.y; r.bz = _vB.z;
          }

          const dx = r.bx - r.ax;
          const dy = r.by - r.ay;
          const dz = r.bz - r.az;
          const distW = Math.hypot(dx, dz);
          const dist3 = Math.max(0.001, Math.hypot(dx, dy, dz));

          // Live gameplay self-monitoring (when linkShare/linkEnd wire events omit slot):
          if (dt > 0 && t > 0.14 && t < d.linkDur && !d.autoBroke) {
            // 1) Detect live break (> 900px = 9.0 world units or death)
            if ((entA && entA.dead) || (entB && entB.dead) || distW > 9.05) {
              d.autoBroke = true;
              spawnLinkAftermath(k, r.ax, r.ay, r.az, r.bx, r.by, r.bz, true);
              if (r.handle && r.handle.isAlive()) r.handle.stop();
              return;
            }
            // 2) Detect live HP drop on either linked ally as fallback linkShare pulse (throttled 4/s)
            if (entA && entB && fin(entA.hp, entB.hp)) {
              const dropA = r.prevHpA > 0 ? (r.prevHpA - entA.hp) : 0;
              const dropB = r.prevHpB > 0 ? (r.prevHpB - entB.hp) : 0;
              r.prevHpA = entA.hp;
              r.prevHpB = entB.hp;
              if ((t - r.shareT0) > 0.24) {
                if (dropA >= 6 && dropB >= 3) {
                  triggerLinkSharePulse(k, r, r.aId, r.bId);
                } else if (dropB >= 6 && dropA >= 3) {
                  triggerLinkSharePulse(k, r, r.bId, r.aId);
                }
              }
            }
          }

          // Beat 3 Link Lock Climax (50ms clasp click -> 2.4x HDR flash + dual heal wash)
          if (!d.lockFired && t >= d.holdEnd) {
            d.lockFired = true;
            if (r.aId != null) k.pulseRim(r.aId, PAL.w.hexMid, 1.35, 0.36);
            if (r.bId != null) k.pulseRim(r.bId, PAL.w.hexMid, 1.35, 0.36);
            k.lightWorld((r.ax + r.bx) * 0.5, (r.ay + r.by) * 0.5 + 0.3, (r.az + r.bz) * 0.5, PAL.w.hexMid, 7.5, 0.28);
            k.bloomPulse(0.40, 0.16);
          }

          // Damage-share surge bead kinematics (180ms travel + 35% catenary tension snap)
          const shareAge = t - r.shareT0;
          const shareActive = shareAge >= 0 && shareAge <= 0.22;
          const shareU = shareActive ? clamp01(shareAge / 0.18) : 0;
          const tensionSnap = shareActive ? Math.sin(clamp01(shareAge / 0.20) * PI) : 0;

          // Distance tension warning: 750–900 px (7.5–9.0 world units = 83%–100% of breakRange)
          const warnMix = smoothstep(7.5, 9.0, distW);
          const baseSag = Math.max(0.15, Math.min(0.65, 0.18 + 0.06 * distW));
          const ySag = baseSag * (1.0 - 0.35 * tensionSnap) * (1.0 - 0.72 * warnMix);

          const fade = 1.0 - beats.aftermath;
          const strapGrow = t < d.holdEnd ? clamp01(t / d.holdEnd) * 0.45 : easeOutExpo(clamp01((t - d.holdEnd) / 0.10));

          // Beat 1-3: Clasp glint sigils on A & B (and hand_l during Beat 1)
          const claspOp = t < 0.28
            ? (1.0 - smoothstep(0.14, 0.28, t))
            : (shareActive ? Math.sin(clamp01(shareAge / 0.20) * PI) * 0.85 : 0);
          if (d.claspA) {
            if (claspOp > 0.01) {
              const s = 0.36 + 0.32 * beats.climax + 0.22 * tensionSnap;
              const cx = t < 0.05 ? d.handX : r.ax;
              const cy = t < 0.05 ? d.handY : r.ay;
              const cz = t < 0.05 ? d.handZ : r.az;
              d.claspA.setVisible(true);
              d.claspA.setPos(cx, cy, cz);
              d.claspA.mesh.lookAt(ctx.cameraPos);
              d.claspA.setScale(s, s, 1);
              d.claspA.setOpacity(claspOp);
              d.claspA.setTime(t);
            } else {
              d.claspA.setVisible(false);
            }
          }
          if (d.claspB) {
            if (claspOp > 0.01) {
              const s = 0.36 + 0.32 * beats.climax + 0.26 * tensionSnap;
              d.claspB.setVisible(true);
              d.claspB.setPos(r.bx, r.by, r.bz);
              d.claspB.mesh.lookAt(ctx.cameraPos);
              d.claspB.setScale(s, s, 1);
              d.claspB.setOpacity(claspOp);
              d.claspB.setTime(t);
            } else {
              d.claspB.setVisible(false);
            }
          }

          // Beat 2-3: Soft emerald heal rings around both allies' feet (0–0.55s)
          const healOp = smoothstep(0.03, 0.09, t) * (1.0 - smoothstep(0.32, 0.62, t));
          if (d.healA) {
            if (healOp > 0.01) {
              const hs = 0.75 + 0.45 * easeOutExpo(clamp01(t / 0.28));
              d.healA.setVisible(true);
              d.healA.setPos(r.ax, 0.05, r.az);
              d.healA.setScale(hs, 1, hs);
              d.healA.setOpacity(healOp * 0.85);
              d.healA.setTime(t);
            } else {
              d.healA.setVisible(false);
            }
          }
          if (d.healB) {
            if (healOp > 0.01) {
              const hs = 0.75 + 0.45 * easeOutExpo(clamp01(t / 0.28));
              d.healB.setVisible(true);
              d.healB.setPos(r.bx, 0.05, r.bz);
              d.healB.setScale(hs, 1, hs);
              d.healB.setOpacity(healOp * 0.85);
              d.healB.setTime(t);
            } else {
              d.healB.setVisible(false);
            }
          }

          // Twin HR ID-Badge Medallions hovering cleanly at a.chest and b.chest
          const badgeScale = easeOutBack(clamp01((t - 0.04) / 0.12)) * fade;
          const badgeYaw = Math.atan2(dx, dz);
          const partnerPulseA = (shareActive && !r.shareFromA) ? tensionSnap : 0;
          const partnerPulseB = (shareActive && r.shareFromA) ? tensionSnap : 0;

          if (d.badgeA) {
            d.badgeA.setVisible(badgeScale > 0.01);
            if (badgeScale > 0.01) {
              const scA = badgeScale * (1.0 + 0.25 * partnerPulseA + 0.18 * beats.climax);
              d.badgeA.setPos(r.ax + (dx / dist3) * 0.22, r.ay + 0.04 + Math.sin(t * 3.5) * 0.03, r.az + (dz / dist3) * 0.22);
              d.badgeA.setRot(0, badgeYaw, Math.sin(t * 3.0) * 0.08);
              d.badgeA.setScale(0.24 * scA, 0.32 * scA, 0.05 * scA);
              d.badgeA.setOpacity(clamp01(fade * 0.94));
              d.badgeA.setDissolve(beats.aftermath);
              d.badgeA.setHdr(lerp(1.15, PAL.w.hdr, Math.max(beats.climax, partnerPulseA)));
              d.badgeA.setTime(t);
            }
          }
          if (d.badgeB) {
            d.badgeB.setVisible(badgeScale > 0.01);
            if (badgeScale > 0.01) {
              const scB = badgeScale * (1.0 + 0.25 * partnerPulseB + 0.18 * beats.climax);
              d.badgeB.setPos(r.bx - (dx / dist3) * 0.22, r.by + 0.04 + Math.cos(t * 3.5) * 0.03, r.bz - (dz / dist3) * 0.22);
              d.badgeB.setRot(0, badgeYaw + PI, -Math.sin(t * 3.0) * 0.08);
              d.badgeB.setScale(0.24 * scB, 0.32 * scB, 0.05 * scB);
              d.badgeB.setOpacity(clamp01(fade * 0.94));
              d.badgeB.setDissolve(beats.aftermath);
              d.badgeB.setHdr(lerp(1.15, PAL.w.hdr, Math.max(beats.climax, partnerPulseB)));
              d.badgeB.setTime(t);
            }
          }

          // Twin braided lanyard badge-straps (Catenary Chains: 20 desktop / 12 mobile segments)
          if (d.braid) {
            const sideX = distW > 1e-4 ? -dz / distW : 1;
            const sideZ = distW > 1e-4 ? dx / distW : 0;
            const segLen = (dist3 / d.segCount) * 1.18;

            _colA.set(PAL.w.mid);
            _colB.set(PAL.w.warn);
            _colMix.copy(_colA).lerp(_colB, warnMix);
            const strandHex = _colMix.getHex();

            for (let i = 0; i < d.segCount; i += 1) {
              const frac = (i + 0.5) / d.segCount;
              // Normal expiry dissolves symmetrically from midpoint outward
              const midDist = Math.abs(frac - 0.5) * 2.0;
              const untieMask = beats.aftermath > 0.001
                ? smoothstep(beats.aftermath * 1.15, beats.aftermath * 1.15 + 0.18, midDist)
                : 1.0;
              const segVis = strapGrow * untieMask;
              const idx0 = i * 2;
              const idx1 = idx0 + 1;

              if (segVis <= 0.02 || dist3 < 0.08) {
                d.braid.setInstance(idx0, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
                d.braid.setInstance(idx1, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
                continue;
              }

              const env = Math.sin(frac * PI);
              const bx = lerp(r.ax, r.bx, frac);
              const by = lerp(r.ay, r.by, frac) - env * ySag;
              const bz = lerp(r.az, r.bz, frac);

              // Analytic catenary tangent for clean segment alignment
              const dSag = -Math.cos(frac * PI) * PI * ySag;
              const e = alignZToDir(dx, dy + dSag, dz);

              // Double-helix braided lanyard weave
              const braidAng = frac * PI * 6.0 - t * 2.4;
              const braidR = 0.048 * (1.0 - 0.45 * warnMix);
              const offSide = Math.sin(braidAng) * braidR;
              const offUp = Math.cos(braidAng) * braidR * 0.7;

              // Proximity boost when damage-share bead passes this segment
              const beadFrac = r.shareFromA ? shareU : (1.0 - shareU);
              const surgeLit = shareActive ? (1.0 - smoothstep(0.0, 0.16, Math.abs(frac - beadFrac))) : 0;
              const isDarkWeave = (i & 1) === 0;
              const col0 = surgeLit > 0.35 ? PAL.w.hexCore : (isDarkWeave ? PAL.w.hexDark : strandHex);
              const col1 = surgeLit > 0.35 ? PAL.w.hexCore : (isDarkWeave ? strandHex : PAL.w.hexCore);
              const hdr0 = surgeLit > 0.35 ? lerp(1.2, PAL.w.hdr, surgeLit) : (isDarkWeave ? 0.85 : 1.0);
              const hdr1 = surgeLit > 0.35 ? lerp(1.2, PAL.w.hdr, surgeLit) : (isDarkWeave ? 1.0 : 1.18);
              const thick = (0.042 + 0.025 * surgeLit) * segVis;

              d.braid.setInstance(
                idx0,
                bx + sideX * offSide,
                by + offUp,
                bz + sideZ * offSide,
                e[0],
                e[1],
                braidAng * 0.35,
                thick,
                thick * 0.65,
                segLen * segVis,
                col0,
                hdr0,
              );
              d.braid.setInstance(
                idx1,
                bx - sideX * offSide,
                by - offUp,
                bz - sideZ * offSide,
                e[0],
                e[1],
                -braidAng * 0.35,
                thick * 0.85,
                thick * 0.6,
                segLen * segVis,
                col1,
                hdr1,
              );
            }
          }

          // Glowing central stitch core along catenary
          if (d.stitch) {
            if (fade > 0.02 && dist3 > 0.12 && strapGrow > 0.05) {
              _vA.set(r.ax, r.ay, r.az);
              _vB.set(r.bx, r.by, r.bz);
              _arcOpts.cameraPos = ctx.cameraPos;
              _arcOpts.seed = 7 + Math.floor(t * 6);
              _arcOpts.jitter = 0.025 + 0.03 * warnMix;
              _arcOpts.widthStart = (0.055 + 0.045 * tensionSnap) * fade;
              _arcOpts.widthEnd = (0.055 + 0.045 * tensionSnap) * fade;
              _arcOpts.archY = -ySag;
              d.stitch.update(_vA, _vB, _arcOpts);
              // Zero-alloc tint shift toward warning peach-amber near breakRange
              if (d.stitch.uniforms && d.stitch.uniforms.uColorMid) {
                d.stitch.uniforms.uColorMid.value.copy(_colMix);
              }
              d.stitch.setOpacity(clamp01(fade * (0.72 + 0.28 * tensionSnap)));
              d.stitch.setDissolve(beats.aftermath);
              d.stitch.setHdr(lerp(1.25, PAL.w.hdr, Math.max(beats.climax, tensionSnap)));
              d.stitch.setTime(t);
            } else {
              d.stitch.setVisible(false);
            }
          }

          // Damage-Split Climax: 2.4x HDR #FFE8D6 surge bead racing from victim -> partner over 180ms
          // Also doubles as symmetric emerald-peach untie motes during Beat 5 normal expiry
          if (d.surge) {
            const uAfter = beats.aftermath;
            for (let i = 0; i < 5; i += 1) {
              if (uAfter > 0.01) {
                const mx = (r.ax + r.bx) * 0.5;
                const my = (r.ay + r.by) * 0.5 - ySag;
                const mz = (r.az + r.bz) * 0.5;
                const ang = i * 1.2566 + 0.4;
                const drift = easeOutQuad(uAfter) * (0.45 + (i % 3) * 0.25);
                const sc = 0.20 * Math.sin(uAfter * PI);
                d.surge.setInstance(
                  i,
                  mx + Math.cos(ang) * drift,
                  my + easeOutQuad(uAfter) * (0.55 + (i & 1) * 0.35),
                  mz + Math.sin(ang) * drift,
                  0,
                  0,
                  0,
                  sc,
                  sc,
                  sc,
                  (i & 1) ? PAL.w.hexCore : PAL.w.hexMid,
                  (i & 1) ? 1.55 : 1.05,
                );
                continue;
              }
              if (!shareActive || fade <= 0.05) {
                d.surge.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
                continue;
              }
              const trailLag = i * 0.055;
              const uBead = clamp01(shareU - trailLag);
              const frac = r.shareFromA ? uBead : (1.0 - uBead);
              const bx = lerp(r.ax, r.bx, frac);
              const by = lerp(r.ay, r.by, frac) - Math.sin(frac * PI) * ySag;
              const bz = lerp(r.az, r.bz, frac);
              const sc = (i === 0 ? 0.42 : 0.24 * (1.0 - i * 0.16)) * Math.sin(uBead * PI * 0.9 + 0.05);
              d.surge.setInstance(
                i,
                bx,
                by,
                bz,
                0,
                0,
                0,
                sc,
                sc,
                sc,
                i === 0 ? PAL.w.hexCore : PAL.w.hexMid,
                i === 0 ? PAL.w.hdr : 1.6,
              );
            }
          }
        },
        onDispose() {
          if (lid && activeLinks.get(lid) === rec) activeLinks.delete(lid);
          if (sid != null && activeLinks.get(sid) === rec) activeLinks.delete(sid);
        },
      });

      rec.handle = handle;
      if (lid) activeLinks.set(lid, rec);
      if (sid != null) activeLinks.set(sid, rec);
      return true;
    },

    land(k, m, x, y) {
      // Fallback for standalone land() invocation in test harnesses
      if (!m) return;
      if (!activeLinks.has(m.lid || m.sid)) {
        this.cast(k, m);
      }
    },
  },

  // =========================================================================
  // E — Policy Update (`zone`, r=225px, 3000ms, 500ms ticks) | Orthogonal Cage
  // =========================================================================
  e: {
    upgraded: true,
    topology: 'Orthogonal Cage',
    cast(k, m) {
      if (!m) return false;
      if (m.k === 'trapEnd') {
        const rec = m.tid ? activeZones.get(m.tid) : null;
        if (rec) {
          activeZones.delete(m.tid);
          if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
        }
        return false;
      }

      const p = k.at(m);
      m._hrECast = true;
      spawnPolicyZone(k, m, p.x, p.y);
      // Return false so router.js preserves authoritative r = 225 px telegraph.js zone ring
      return false;
    },

    land(k, m, x, y) {
      if (m && m._hrECast) return;
      if (!fin(x, y)) return;
      spawnPolicyZone(k, m || {}, x, y);
    },
  },

  // =========================================================================
  // R — Mandatory Meeting (`circle`, r=360px, delay=650ms, silence=2500ms) | Architectural Drop
  // =========================================================================
  r: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast(k, m) {
      if (!m) return false;

      // Silence / hit confirmation on enemy inside Mandatory Meeting
      if (m.k === 'hit') {
        const victimId = m.id != null ? m.id : (m.tid != null ? m.tid : null);
        const ve = victimId != null ? k.ent(victimId) : null;
        const wx = ve && fin(ve.x) ? ve.x * S : ((fin(m.x) ? m.x : 0) * S);
        const wz = ve && fin(ve.y) ? ve.y * S : ((fin(m.y) ? m.y : 0) * S);
        spawnSilenceCrest(k, victimId, wx, wz, ((m.silence && m.silence.ms) || 2500) / 1000);
        return false;
      }

      const p = k.at(m);
      const delaySec = fin(m.delay) ? Math.max(0.14, m.delay / 1000) : 0.65;
      m._hrRCast = true;
      m._hrRClimaxFired = false;
      if (m.sid != null) {
        recentRCasts.set(m.sid, { at: nowMs(), delayMs: delaySec * 1000 });
      }
      spawnMandatoryMeeting(k, m, p.x, p.y, delaySec);
      // Return false so router.js preserves authoritative r = 360 px telegraph.js circle + land()
      return false;
    },

    land(k, m, x, y) {
      const wx = (fin(x) ? x : 0) * S;
      const wz = (fin(y) ? y : 0) * S;

      let alreadyCast = !!(m && m._hrRCast);
      if (!alreadyCast && m && m.sid != null && recentRCasts.has(m.sid)) {
        const rec = recentRCasts.get(m.sid);
        if (nowMs() - rec.at < rec.delayMs + 450) {
          alreadyCast = true;
        }
        recentRCasts.delete(m.sid);
      }

      if (!alreadyCast && fin(x, y)) {
        // Standalone land() fallback (e.g. direct lab/unit trigger)
        spawnMandatoryMeeting(k, m || {}, x, y, 0.14);
      } else if (!m || !m._hrRClimaxFired) {
        if (m) m._hrRClimaxFired = true;
        fireRImpactCues(k, wx, wz);
      }

      // Optional explicit hit-target list (e.g. VFX Practice Ground deterministic silence test)
      if (m && Array.isArray(m.hits)) {
        for (let i = 0; i < m.hits.length; i += 1) {
          const hid = m.hits[i];
          const ve = k.ent(hid);
          const vx = ve && fin(ve.x) ? ve.x * S : wx;
          const vz = ve && fin(ve.y) ? ve.y * S : wz;
          spawnSilenceCrest(k, hid, vx, vz, 2.5);
        }
      }
    },
  },
};

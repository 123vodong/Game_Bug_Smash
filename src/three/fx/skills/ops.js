/**
 * Ops (`ops` — the DevOps Medic) Three.js AAA 3D VFX Module.
 *
 * Locked Topologies & 3-Value HDR Palettes (bloom threshold > 1.05):
 *  - AA (Basic Attack)     : Linear Rail        | #2B2308 / #FFD23F / #FFF8CC (2.0x)
 *  - Q  (Health Check)     : Orthogonal Cage    | #26210B / #FFD23F / #E0FFF9 (2.5x)
 *  - W  (Hotfix Tether)    : Catenary Chains    | #182914 / #7ED957 / #FFF29C (2.4x)
 *  - E  (Hot Swap)         : Stepped Fractal    | #122638 / #7EC8FF / #FFF4B8 (2.7x)
 *  - R  (Blue-Green Deploy): Cresting Wave      | #0D263B / #39C2FF + #7ED957 / #B8FFE0 (2.9x)
 *
 * Zero per-frame heap allocations, zero Math.random(), deterministic scrubbable
 * 5-beat timelines via VfxPool, and WebGL2 DepthTexture contact seams.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  lerp,
  remap,
  smoothstep,
  easeOutQuad,
  easeOutExpo,
  easeOutBack,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark / Mid / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: { dark: '#2B2308', mid: '#FFD23F', core: '#FFF8CC', hexMid: 0xffd23f, hexCore: 0xfff8cc, hdr: 2.0 },
  q:  { dark: '#26210B', mid: '#FFD23F', core: '#E0FFF9', hexMid: 0xffd23f, hexCore: 0xe0fff9, hexHeal: 0x7ed957, hdr: 2.5 },
  w:  { dark: '#182914', mid: '#7ED957', core: '#FFF29C', warn: '#FFD23F', hexMid: 0x7ed957, hexCore: 0xfff29c, hexWarn: 0xffd23f, hdr: 2.4 },
  e:  { dark: '#122638', mid: '#7EC8FF', core: '#FFF4B8', hexMid: 0x7ec8ff, hexCore: 0xfff4b8, hdr: 2.7 },
  r:  { dark: '#0D263B', blue: '#39C2FF', green: '#7ED957', core: '#B8FFE0', hexBlue: 0x39c2ff, hexGreen: 0x7ed957, hexCore: 0xb8ffe0, hdr: 2.9 },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Objects
// ---------------------------------------------------------------------------
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _impPos = new THREE.Vector3();
const _colBlend = new THREE.Color();
const _colTmpA = new THREE.Color();
const _colTmpB = new THREE.Color();

const _arcOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.4,
  widthStart: 0.12,
  widthEnd: 0.12,
  archY: 0,
};

const _impOpts = {
  worldPos: _impPos,
  dur: 0.28,
  washA: '#FFD23F',
  washB: '#E0FFF9',
  shockwave: 0,
  shockDur: 0.28,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
};

// Active W tether registry keyed by tid and sid for clean unplug on tetherEnd / recast
const activeTethers = new Map();

function resetImpOpts(wx, wy, wz, dur) {
  _impPos.set(wx, wy, wz);
  _impOpts.worldPos = _impPos;
  _impOpts.dur = dur;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = dur;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
}

/**
 * Computes XYZ Euler angles (rx, ry) aligning local +Z along unit vector (dx, dy, dz).
 * Returns values into out[0] = rx, out[1] = ry with zero allocation.
 */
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
  const clampedX = ux < -1 ? -1 : ux > 1 ? 1 : ux;
  _eOut[1] = Math.asin(clampedX);
  _eOut[0] = Math.atan2(-uy, uz);
  return _eOut;
}

/**
 * Deterministic EKG heartbeat waveform impulse in [-0.25..1.0] for phase u.
 */
function ekgWave(u) {
  const p = ((u % 1) + 1) % 1;
  if (p < 0.12) return Math.sin((p / 0.12) * Math.PI) * 0.22;
  if (p < 0.20) return -Math.sin(((p - 0.12) / 0.08) * Math.PI) * 0.25;
  if (p < 0.30) return Math.sin(((p - 0.20) / 0.10) * Math.PI) * 1.0;
  if (p < 0.38) return -Math.sin(((p - 0.30) / 0.08) * Math.PI) * 0.34;
  if (p < 0.55) return Math.sin(((p - 0.38) / 0.17) * Math.PI) * 0.28;
  return 0;
}

/**
 * Evaluates a point on a catenary curve between (ax, ay, az) and (bx, by, bz) into outVec.
 */
function evalCatenary(ax, ay, az, bx, by, bz, sag, u, outVec) {
  const drop = Math.sin(u * Math.PI) * sag;
  outVec.set(
    lerp(ax, bx, u),
    Math.max(0.06, lerp(ay, by, u) - drop),
    lerp(az, bz, u),
  );
  return outVec;
}

/**
 * Helper: spawns clean jack unplug sparks at one or two sockets for W Hotfix Tether.
 */
function spawnTetherUnplugSparks(k, ax, ay, az, bx, by, bz) {
  k.spawnEffect({
    dur: 0.28,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.06,
    sustainEnd: 0.12,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const cnt = k.lite ? 4 : 6;
      ctx.burstInstanced('glint', {
        origin: { x: ax, y: ay, z: az },
        count: cnt,
        speedMin: 1.4,
        speedMax: 3.4,
        upMin: 0.5,
        upMax: 2.0,
        scaleMin: 0.12,
        scaleMax: 0.24,
        life: 0.24,
        drag: 3.0,
        gravity: 3.5,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
      ctx.burstInstanced('glint', {
        origin: { x: bx, y: by, z: bz },
        count: cnt,
        speedMin: 1.4,
        speedMax: 3.4,
        upMin: 0.5,
        upMax: 2.0,
        scaleMin: 0.12,
        scaleMax: 0.24,
        life: 0.24,
        drag: 3.0,
        gravity: 3.5,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
    },
  });
}

/**
 * Helper: spawns an emerald-cyan heal siphon ribbon arcing from victim chest to Ops chest,
 * plus amber diagnostic lag ticks orbiting the slowed target (Q Health Check hit).
 */
function spawnHealthCheckSiphon(k, opsId, victimId, vxSim, vySim) {
  const hasVictimEnt = victimId != null && !!k.ent(victimId);
  if (hasVictimEnt) k.socketPos(victimId, 'chest', _vA);
  else k.toWorld(vxSim, vySim, 0.85, _vA);
  const sx = _vA.x;
  const sy = _vA.y;
  const sz = _vA.z;

  if (opsId != null && k.ent(opsId)) k.socketPos(opsId, 'chest', _vB);
  else _vB.set(sx, sy, sz);
  const ex = _vB.x;
  const ey = _vB.y;
  const ez = _vB.z;

  k.spawnEffect({
    dur: 0.62,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.44,
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.opsId = opsId;
      d.victimId = victimId;
      d.sx = sx;
      d.sy = sy;
      d.sz = sz;
      d.ex = ex;
      d.ey = ey;
      d.ez = ez;
      d.trail = ctx.trail({
        outer: PAL.q.dark,
        mid: '#7ED957',
        hot: PAL.q.core,
        hdrBoost: 2.1,
        scrollSpeed: 3.6,
      });
      if (d.trail) {
        _vA.set(sx, sy, sz);
        d.trail.reset(_vA);
      }
      d.beads = ctx.swarmInstanced('glint', {
        mode: 'arc',
        origin: { x: sx, y: sy, z: sz },
        target: { x: ex, y: ey, z: ez },
        count: k.lite ? 5 : 8,
        height: 1.15,
        spread: 0.32,
        scaleMin: 0.14,
        scaleMax: 0.24,
        life: 0.52,
        colorA: PAL.q.core,
        colorB: '#7ED957',
        hdr: 2.2,
      });
      d.lagTicks = ctx.swarmInstanced('box', {
        mode: 'orbit',
        origin: { x: sx, y: 0.35, z: sz },
        count: k.lite ? 3 : 4,
        radius: 0.68,
        height: 0.42,
        speed: 2.8,
        life: 0.60,
        scaleMin: 0.16,
        scaleMax: 0.22,
        aspectX: 1.8,
        aspectY: 0.35,
        aspectZ: 0.35,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.0,
      });
      d.lastT = -1;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.victimId != null && k.ent(d.victimId)) {
        k.socketPos(d.victimId, 'chest', _vA);
        d.sx = _vA.x;
        d.sy = _vA.y;
        d.sz = _vA.z;
      }
      if (d.opsId != null && k.ent(d.opsId)) {
        k.socketPos(d.opsId, 'chest', _vB);
        d.ex = _vB.x;
        d.ey = _vB.y;
        d.ez = _vB.z;
      }
      if (d.beads) {
        d.beads.setOrigin(d.sx, d.sy, d.sz);
        d.beads.setTarget(d.ex, d.ey, d.ez);
      }
      if (d.lagTicks) {
        d.lagTicks.setOrigin(d.sx, 0.35, d.sz);
      }

      if (d.trail) {
        const u = clamp01(t / 0.42);
        const arch = Math.sin(u * Math.PI) * 1.15;
        if (dt === 0 || d.lastT > t) {
          // Deterministic scrub reconstruction
          const u0 = Math.max(0, u - 0.45);
          _vC.set(lerp(d.sx, d.ex, u0), lerp(d.sy, d.ey, u0) + Math.sin(u0 * Math.PI) * 1.15, lerp(d.sz, d.ez, u0));
          d.trail.reset(_vC);
          for (let s = 1; s <= 10; s += 1) {
            const us = lerp(u0, u, s / 10);
            _vC.set(lerp(d.sx, d.ex, us), lerp(d.sy, d.ey, us) + Math.sin(us * Math.PI) * 1.15, lerp(d.sz, d.ez, us));
            d.trail.push(_vC, ctx.cameraPos, 0.16);
          }
        } else {
          _vC.set(lerp(d.sx, d.ex, u), lerp(d.sy, d.ey, u) + arch, lerp(d.sz, d.ez, u));
          d.trail.push(_vC, ctx.cameraPos, 0.16 * (1.0 - 0.35 * u));
        }
        d.trail.setOpacity((1.0 - smoothstep(0.38, 0.62, t)) * 0.95);
        d.trail.setDissolve(beats.aftermath);
        d.trail.setTime(t);
        d.lastT = t;
      }
    },
  });
}

/**
 * Helper: spawns the 5-beat Q Health Check Orthogonal Cage radar-scan cube effect.
 */
function spawnHealthCheckZone(k, m, xSim, ySim, delaySec) {
  const radSim = fin(m && m.r) ? m.r : 200;
  const R = Math.max(0.8, radSim * S);
  const wx = (fin(xSim) ? xSim : 0) * S;
  const wz = (fin(ySim) ? ySim : 0) * S;
  const sid = m ? m.sid : null;
  const holdLen = delaySec >= 0.09 ? 0.065 : Math.max(0.02, delaySec * 0.5);
  const holdEnd = Math.max(0.02, delaySec);
  const holdStart = Math.max(0, holdEnd - holdLen);
  const buildupEnd = Math.min(0.095, holdStart * 0.55);
  const climaxEnd = holdEnd + 0.09;
  const sustainEnd = holdEnd + 0.46;
  const totalDur = holdEnd + 0.95; // ~1.25s for 300ms delay

  if (sid != null) {
    k.recoil(sid, 'q', 0.45);
    k.pulseRim(sid, PAL.q.hexMid, 1.15, 0.3);
  }

  k.spawnEffect({
    dur: totalDur,
    buildupEnd,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.m = m;
      d.sid = sid;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.holdEnd = holdEnd;
      d.climaxFired = false;

      // Beat 1: Uplink chirp sigil on caster visor/weapon_tip
      d.uplink = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.2,
      });

      // Beat 2: Diagnostic cross-hatched floor grid (low-alpha cyber reticle)
      d.floorGrid = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 0.0,
      });
      if (d.floorGrid) {
        d.floorGrid.setPos(wx, 0.05, wz);
        d.floorGrid.setRot(-HALF_PI, 0, 0);
      }

      // Beat 2-3: 4 dark-chassis corner telemetry brackets (4 corners x 3 struts = 12 boxes)
      d.brackets = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 12,
        life: totalDur,
        hdr: 1.0,
      });

      // Beat 3-5: Ascending 3D radar-scan cube (Orthogonal Cage with DEPTH_FADE_GLSL seam)
      d.cube = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: PAL.q.hdr,
      });
      if (d.cube) {
        d.cube.setPos(wx, 0.04, wz);
        d.cube.setVisible(false);
      }

      // Beat 3-4: Crisp amber-cyan EKG pulse sweep ring on floor
      d.ekgRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: '#7ED957',
        hot: PAL.q.core,
        swirlTwist: 0.35,
        spinSpeed: 1.6,
        radialSpeed: 1.25,
        serration: 0.08,
        hdrBoost: PAL.q.hdr,
      });
      if (d.ekgRing) {
        d.ekgRing.setPos(wx, 0.06, wz);
        d.ekgRing.setVisible(false);
      }

      // Beat 4: Two intersecting animated EKG waveform shader planes inside the cube
      d.ekgPlaneA = ctx.mesh('ribbon', 'plane', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 3.4,
        hdrBoost: 1.9,
      });
      d.ekgPlaneB = ctx.mesh('ribbon', 'plane', {
        outer: PAL.q.dark,
        mid: '#7ED957',
        hot: PAL.q.core,
        scrollSpeed: -3.2,
        hdrBoost: 1.9,
      });
      if (d.ekgPlaneA) d.ekgPlaneA.setVisible(false);
      if (d.ekgPlaneB) d.ekgPlaneB.setVisible(false);

      // Climax diagnostic sparks
      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.35, z: wz },
        count: k.lite ? 6 : 12,
        delay: holdEnd,
        spreadRadius: R * 0.55,
        speedMin: 1.6,
        speedMax: 4.2,
        upMin: 1.4,
        upMax: 3.8,
        scaleMin: 0.14,
        scaleMax: 0.26,
        life: 0.45,
        drag: 2.6,
        gravity: 3.2,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: PAL.q.hdr,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const wx0 = d.wx;
      const wz0 = d.wz;
      const rad = d.R;

      // Beat 1: Uplink chirp on caster visor / weapon_tip
      if (d.uplink) {
        const upAlpha = beats.anticipation * (1.0 - smoothstep(0.11, 0.18, t));
        if (upAlpha > 0.01 && d.sid != null && k.ent(d.sid)) {
          k.socketPos(d.sid, 'head', _vA);
          d.uplink.setVisible(true);
          d.uplink.setPos(_vA.x, _vA.y + 0.12, _vA.z);
          d.uplink.setRot(-HALF_PI, 0, t * 3.0);
          d.uplink.setScale(0.45 + 0.55 * easeOutExpo(remap(t, 0, 0.11)));
          d.uplink.setOpacity(upAlpha * 0.95);
          d.uplink.setTime(t);
        } else {
          d.uplink.setVisible(false);
        }
      }

      // Beat 2-5: Cross-hatched diagnostic floor grid
      if (d.floorGrid) {
        const gridOp = beats.telegraph * 0.42 + beats.climax * 0.72 + beats.sustain * 0.36 * (1.0 - beats.aftermath);
        if (gridOp > 0.01) {
          d.floorGrid.setVisible(true);
          const lockScale = rad * 2.02 * (1.0 - 0.06 * beats.holdDip);
          d.floorGrid.setScale(lockScale, lockScale, 1);
          d.floorGrid.setOpacity(gridOp);
          d.floorGrid.setTime(t);
        } else {
          d.floorGrid.setVisible(false);
        }
      }

      // Beat 2-5: Four dark-chassis 3D corner telemetry brackets locking inward during 65ms hold
      if (d.brackets) {
        const brkAlpha = clamp01(smoothstep(0, 0.06, t) * (1.0 - beats.aftermath));
        const cornerDist = rad * (0.76 - 0.07 * beats.holdDip + 0.03 * beats.climax);
        const legLen = rad * 0.30 * brkAlpha;
        const postH = (0.38 + 0.85 * easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.14))) * brkAlpha;
        const barThick = 0.065 * brkAlpha;
        const hdrCol = beats.climax > 0.15 ? PAL.q.core : (beats.holdDip > 0.2 ? PAL.q.mid : PAL.q.dark);
        const hdrMul = beats.climax > 0.15 ? 2.1 : (beats.holdDip > 0.2 ? 0.95 : 0.85);
        const trimCol = beats.climax > 0.15 ? PAL.q.core : PAL.q.mid;
        const trimMul = beats.climax > 0.15 ? 2.2 : 0.92;

        for (let c = 0; c < 4; c += 1) {
          const baseIdx = c * 3;
          if (brkAlpha <= 0.01) {
            d.brackets.setInstance(baseIdx, 0, -99, 0, 0, 0, 0, 0, 0, 0, hdrCol, 0);
            d.brackets.setInstance(baseIdx + 1, 0, -99, 0, 0, 0, 0, 0, 0, 0, trimCol, 0);
            d.brackets.setInstance(baseIdx + 2, 0, -99, 0, 0, 0, 0, 0, 0, 0, trimCol, 0);
            continue;
          }
          const sx = (c & 1) ? 1 : -1;
          const sz = (c & 2) ? 1 : -1;
          const cx = wx0 + sx * cornerDist;
          const cz = wz0 + sz * cornerDist;
          // Vertical corner post (dark chassis)
          d.brackets.setInstance(baseIdx, cx, 0.04 + postH * 0.5, cz, 0, 0, 0, barThick, postH, barThick, hdrCol, hdrMul);
          // Ground X leg (amber trim)
          d.brackets.setInstance(baseIdx + 1, cx - sx * legLen * 0.5, 0.07, cz, 0, 0, 0, legLen, barThick * 0.85, barThick * 0.85, trimCol, trimMul);
          // Ground Z leg (amber trim)
          d.brackets.setInstance(baseIdx + 2, cx, 0.07, cz - sz * legLen * 0.5, 0, 0, 0, barThick * 0.85, barThick * 0.85, legLen, trimCol, trimMul);
        }
      }

      // Climax one-shot fallback (for instant casts or VFX lab scrubbing without router tg.tele)
      if (t >= d.holdEnd && !d.climaxFired && (!d.m || !d.m._opsQClimaxFired)) {
        d.climaxFired = true;
        if (d.m) d.m._opsQClimaxFired = true;
        resetImpOpts(wx0, 0.4, wz0, 0.28);
        _impOpts.shockwave = 0.18;
        _impOpts.shockDur = 0.28;
        _impOpts.colorWash = 0.08;
        _impOpts.washA = PAL.q.mid;
        _impOpts.washB = PAL.q.core;
        k.impactPost(_impOpts);
        k.lightWorld(wx0, 1.35, wz0, PAL.q.hexCore, 5.5, 0.32);
        k.shake(0.05);
      }

      // Beat 3-5: Ascending 3D radar-scan cube (elevates 1.6 world units)
      if (d.cube) {
        if (t >= d.holdEnd) {
          const postT = t - d.holdEnd;
          const rise = easeOutBack(clamp01(postT / 0.16));
          const cubeW = rad * 1.42 * (0.86 + 0.14 * rise);
          const cubeH = 1.6 * clamp01(rise);
          d.cube.setVisible(true);
          d.cube.setPos(wx0, 0.04, wz0);
          d.cube.setScale(cubeW, Math.max(0.05, cubeH), cubeW);
          d.cube.setRot(0, postT * 0.22, 0);
          d.cube.setOpacity(clamp01(beats.climax * 1.3 + beats.sustain));
          d.cube.setDissolve(beats.aftermath);
          d.cube.setHdr(beats.hdrMul);
          d.cube.setTime(t);
        } else {
          d.cube.setVisible(false);
        }
      }

      // Beat 3-4: Amber-cyan EKG pulse sweep ring
      if (d.ekgRing) {
        if (t >= d.holdEnd) {
          const uSweep = clamp01((t - d.holdEnd) / 0.38);
          const rSweep = rad * (0.28 + 0.78 * easeOutExpo(uSweep));
          d.ekgRing.setVisible(true);
          d.ekgRing.setScale(rSweep, 1, rSweep);
          d.ekgRing.setOpacity((1.0 - smoothstep(0.55, 1.0, uSweep)) * 0.92);
          d.ekgRing.setDissolve(smoothstep(0.45, 1.0, uSweep));
          d.ekgRing.setHdr(beats.hdrMul);
          d.ekgRing.setTime(t);
        } else {
          d.ekgRing.setVisible(false);
        }
      }

      // Beat 4-5: Two intersecting animated EKG waveform planes inside the scan cube
      const planeOp = (beats.climax * 0.8 + beats.sustain * 0.72) * (1.0 - beats.aftermath);
      if (d.ekgPlaneA && d.ekgPlaneB) {
        if (t >= d.holdEnd && planeOp > 0.01) {
          const postT = t - d.holdEnd;
          const rise = easeOutExpo(clamp01(postT / 0.15));
          const pw = rad * 1.34;
          const ph = 1.35 * rise;
          const py = 0.08 + ph * 0.5 + ekgWave(postT * 2.2) * 0.12;
          const yaw = postT * 0.22;

          d.ekgPlaneA.setVisible(true);
          d.ekgPlaneA.setPos(wx0, py, wz0);
          d.ekgPlaneA.setRot(0, yaw, 0);
          d.ekgPlaneA.setScale(pw, Math.max(0.08, ph * 0.55), 1);
          d.ekgPlaneA.setOpacity(planeOp);
          d.ekgPlaneA.setDissolve(beats.aftermath);
          d.ekgPlaneA.setHdr(beats.hdrMul * 0.9);
          d.ekgPlaneA.setTime(t);

          d.ekgPlaneB.setVisible(true);
          d.ekgPlaneB.setPos(wx0, py, wz0);
          d.ekgPlaneB.setRot(0, yaw + HALF_PI, 0);
          d.ekgPlaneB.setScale(pw, Math.max(0.08, ph * 0.55), 1);
          d.ekgPlaneB.setOpacity(planeOp * 0.9);
          d.ekgPlaneB.setDissolve(beats.aftermath);
          d.ekgPlaneB.setHdr(beats.hdrMul * 0.85);
          d.ekgPlaneB.setTime(t);
        } else {
          d.ekgPlaneA.setVisible(false);
          d.ekgPlaneB.setVisible(false);
        }
      }
    },
  });
}

/**
 * Helper: spawns the 1000ms emerald-cyan Container Reboot Spire on R revive / untarget trigger.
 */
function spawnRebootSpire(k, m) {
  const id = m.id || m.sid || null;
  let wx;
  let wz;
  if (fin(m.x, m.y)) {
    wx = m.x * S;
    wz = m.y * S;
  } else if (id != null && k.ent(id)) {
    k.socketPos(id, 'feet', _vA);
    wx = _vA.x;
    wz = _vA.z;
  } else {
    const p = k.me(m);
    wx = p.x * S;
    wz = p.y * S;
  }

  const dur = Math.max(0.6, (m.ms || 1000) / 1000);
  const restoreT = dur * 0.86;
  if (id != null) k.pulseRim(id, PAL.r.hexCore, 1.7, dur);

  k.spawnEffect({
    dur: dur + 0.25,
    buildupEnd: 0.06,
    telegraphEnd: 0.12,
    holdStart: restoreT - 0.07,
    holdEnd: restoreT,
    climaxEnd: dur,
    sustainEnd: dur + 0.06,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.id = id;
      d.wx = wx;
      d.wz = wz;
      d.dur = dur;
      d.restoreT = restoreT;
      d.restoreFired = false;

      // Vertical emerald-cyan Container Reboot Spire beam
      d.spire = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.blue,
        core: PAL.r.core,
        scrollSpeed: 4.4,
        contactWidth: 0.7,
        hdrBoost: PAL.r.hdr,
      });
      if (d.spire) {
        d.spire.setPos(wx, 0.04, wz);
        d.spire.setRot(-HALF_PI, 0, 0);
      }

      // Container pod cage housing around rebooting ally
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.r.dark,
        mid: PAL.r.green,
        core: PAL.r.core,
        fresnelPower: 2.0,
        contactWidth: 0.6,
        hdrBoost: 2.2,
      });
      if (d.cage) d.cage.setPos(wx, 0.04, wz);

      // Spinning reboot chevrons rising up the spire
      d.chevrons = ctx.swarmInstanced('shard', {
        mode: 'vortex',
        origin: { x: wx, y: 0.15, z: wz },
        count: k.lite ? 8 : 14,
        radius: 1.05,
        height: 2.5,
        speed: 3.4,
        life: dur,
        scaleMin: 0.20,
        scaleMax: 0.34,
        colorA: PAL.r.blue,
        colorB: PAL.r.core,
        hdr: 2.4,
      });

      // Floor reboot bezel
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.r.green,
        secondary: PAL.r.blue,
        core: PAL.r.core,
        spinDir: 1.8,
      });
      if (d.bezel) {
        d.bezel.setPos(wx, 0.06, wz);
        d.bezel.setRot(-HALF_PI, 0, 0);
      }

      // 30% HP restore burst at end of 1000ms channel
      d.restoreBurst = ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.9, z: wz },
        count: k.lite ? 8 : 14,
        delay: restoreT,
        speedMin: 2.4,
        speedMax: 5.8,
        upMin: 1.2,
        upMax: 4.0,
        scaleMin: 0.16,
        scaleMax: 0.32,
        life: 0.36,
        drag: 2.4,
        gravity: 2.0,
        colorA: PAL.r.core,
        colorB: PAL.r.green,
        hdr: PAL.r.hdr,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.id != null && k.ent(d.id)) {
        k.socketPos(d.id, 'feet', _vA);
        d.wx = _vA.x;
        d.wz = _vA.z;
      }
      const wx0 = d.wx;
      const wz0 = d.wz;
      const uProg = clamp01(t / d.dur);

      if (d.chevrons) d.chevrons.setOrigin(wx0, 0.15, wz0);

      if (d.spire) {
        const beamOp = smoothstep(0, 0.08, t) * (1.0 - beats.aftermath);
        const radius = 0.72 + 0.45 * beats.climax - 0.18 * beats.holdDip;
        const height = 2.8 + 1.2 * uProg + 0.8 * beats.climax;
        d.spire.setPos(wx0, 0.04, wz0);
        d.spire.setScale(radius, radius, height);
        d.spire.setOpacity(beamOp * 0.92);
        d.spire.setDissolve(beats.aftermath);
        d.spire.setHdr(lerp(1.7, PAL.r.hdr, beats.climax));
        d.spire.setTime(t);
      }

      if (d.cage) {
        const cageOp = smoothstep(0, 0.08, t) * (1.0 - beats.aftermath);
        const w = 1.25 * (1.0 - 0.15 * beats.holdDip + 0.25 * beats.climax);
        const h = 2.0 * (0.4 + 0.6 * easeOutExpo(uProg));
        d.cage.setPos(wx0, 0.04, wz0);
        d.cage.setRot(0, t * 2.2, 0);
        d.cage.setScale(w, h, w);
        d.cage.setOpacity(cageOp);
        d.cage.setDissolve(beats.aftermath);
        d.cage.setHdr(beats.hdrMul);
        d.cage.setTime(t);
      }

      if (d.bezel) {
        const bezScale = 2.1 + 1.1 * beats.climax;
        d.bezel.setPos(wx0, 0.06, wz0);
        d.bezel.setScale(bezScale, bezScale, 1);
        d.bezel.setOpacity(smoothstep(0, 0.06, t) * (1.0 - beats.aftermath) * 0.9);
        d.bezel.setTime(t);
      }

      if (t >= d.restoreT && !d.restoreFired) {
        d.restoreFired = true;
        resetImpOpts(wx0, 0.9, wz0, 0.30);
        _impOpts.shockwave = 0.24;
        _impOpts.shockDur = 0.30;
        _impOpts.colorWash = 0.12;
        _impOpts.washA = PAL.r.green;
        _impOpts.washB = PAL.r.core;
        k.impactPost(_impOpts);
        k.bloomPulse(0.45, 0.20);
        k.lightWorld(wx0, 1.5, wz0, PAL.r.hexCore, 7.5, 0.28);
        k.shake(0.08);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Public Champion VFX Export Contract (`ops`)
// ---------------------------------------------------------------------------
export default {
  // =========================================================================
  // AA — Telemetry Packet Dart (Ranged 450 px, speed 1600 px/s) | Linear Rail
  // =========================================================================
  atk: {
    upgraded: true,
    topology: 'Linear Rail',
    speed: 1600,
    fire(k, a, fromPos, toPos) {
      const fx = fromPos.x;
      const fy = fromPos.y;
      const fz = fromPos.z;
      const tx = toPos.x;
      const ty = toPos.y;
      const tz = toPos.z;
      const worldDist = Math.hypot(tx - fx, ty - fy, tz - fz);
      const windupDur = 0.03; // 30ms beacon chirp
      const flightDur = Math.min(0.48, Math.max(0.075, worldDist / 16.0));
      const impactAt = windupDur + flightDur;
      const totalDur = impactAt + 0.16;

      if (a && a.f != null) {
        k.recoil(a.f, 'atk', 0.3);
        k.pulseRim(a.f, PAL.aa.hexMid, 0.8, 0.14);
      }
      k.lightWorld(fx, fy, fz, PAL.aa.hexMid, 2.2, 0.09);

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
          d.lastT = -1;

          // 30ms weapon_tip beacon chirp
          d.chirp = ctx.mesh('sigil', 'plane', {
            style: 3,
            primary: PAL.aa.mid,
            secondary: PAL.aa.dark,
            core: PAL.aa.core,
            spinDir: 3.0,
          });

          // Telemetry packet dart nose core (#FFF8CC 2.0x HDR)
          d.nose = ctx.mesh('solid', 'shard', {
            dark: PAL.aa.dark,
            mid: PAL.aa.mid,
            core: PAL.aa.core,
            fresnelPower: 1.8,
            hdrBoost: PAL.aa.hdr,
          });
          if (d.nose) d.nose.setVisible(false);

          // Matte casing (#2B2308) + twin amber stabilizer fins (#FFD23F)
          d.fins = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: 3,
            life: totalDur,
            hdr: 1.0,
          });

          // Thin amber heartbeat-waveform ribbon trail
          d.trail = ctx.trail({
            outer: PAL.aa.dark,
            mid: PAL.aa.mid,
            hot: PAL.aa.core,
            hdrBoost: 1.55,
            scrollSpeed: 4.5,
          });
          if (d.trail) {
            _vA.set(fx, fy, fz);
            d.trail.reset(_vA);
          }
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;
          if (d.targetId != null && k.ent(d.targetId)) {
            k.socketPos(d.targetId, 'chest', _vB);
            d.tx = _vB.x;
            d.ty = _vB.y;
            d.tz = _vB.z;
          }

          // Beat 1: 30ms miniature amber beacon chirp on weapon_tip
          if (d.chirp) {
            const cOp = 1.0 - smoothstep(0.015, 0.065, t);
            if (cOp > 0.01) {
              if (d.attackerId != null && k.ent(d.attackerId)) {
                k.socketPos(d.attackerId, 'weapon_tip', _vA);
                d.fx = _vA.x;
                d.fy = _vA.y;
                d.fz = _vA.z;
              }
              const s = 0.22 + 0.36 * easeOutExpo(clamp01(t / 0.035));
              d.chirp.setVisible(true);
              d.chirp.setPos(d.fx, d.fy, d.fz);
              d.chirp.mesh.lookAt(ctx.cameraPos);
              d.chirp.setScale(s, s, 1);
              d.chirp.setOpacity(cOp);
              d.chirp.setTime(t);
            } else {
              d.chirp.setVisible(false);
            }
          }

          // Flight phase [windup .. impactAt]
          const uFlight = clamp01((t - d.windup) / Math.max(0.01, d.flight));
          const inFlight = t >= d.windup && t <= d.impactAt;
          const dx = d.tx - d.fx;
          const dy = d.ty - d.fy;
          const dz = d.tz - d.fz;
          const segLen = Math.max(0.001, Math.hypot(dx, dy, dz));
          const ux = dx / segLen;
          const uy = dy / segLen;
          const uz = dz / segLen;

          // Horizontal side vector perpendicular to flight
          let sx = -uz;
          let sz = ux;
          const sLen = Math.hypot(sx, sz);
          if (sLen > 1e-4) {
            sx /= sLen;
            sz /= sLen;
          } else {
            sx = 1;
            sz = 0;
          }

          const px = lerp(d.fx, d.tx, uFlight);
          const py = lerp(d.fy, d.ty, uFlight);
          const pz = lerp(d.fz, d.tz, uFlight);

          if (d.nose) {
            if (inFlight) {
              d.nose.setVisible(true);
              d.nose.setPos(px + ux * 0.14, py + uy * 0.14, pz + uz * 0.14);
              _vD.set(px + ux * 1.14, py + uy * 1.14, pz + uz * 1.14);
              d.nose.mesh.lookAt(_vD);
              d.nose.mesh.rotateX(HALF_PI);
              d.nose.setScale(0.26, 0.38, 0.26);
              d.nose.setOpacity(1.0);
              d.nose.setHdr(PAL.aa.hdr);
              d.nose.setTime(t);
            } else {
              d.nose.setVisible(false);
            }
          }

          if (d.fins) {
            if (inFlight) {
              const e = alignZToDir(ux, uy, uz);
              // Instance 0: Dark matte casing (#2B2308, zero bloom)
              d.fins.setInstance(0, px - ux * 0.04, py - uy * 0.04, pz - uz * 0.04, e[0], e[1], 0, 0.11, 0.09, 0.30, PAL.aa.dark, 0.85);
              // Instances 1-2: Twin angled telemetry stabilizer fins (#FFD23F)
              d.fins.setInstance(1, px - ux * 0.10 + sx * 0.11, py - uy * 0.10, pz - uz * 0.10 + sz * 0.11, e[0], e[1], 0.35, 0.14, 0.025, 0.22, PAL.aa.mid, 0.98);
              d.fins.setInstance(2, px - ux * 0.10 - sx * 0.11, py - uy * 0.10, pz - uz * 0.10 - sz * 0.11, e[0], e[1], -0.35, 0.14, 0.025, 0.22, PAL.aa.mid, 0.98);
            } else {
              // Miss/max-range horizontal amber telemetry blip fade
              const blipFade = 1.0 - smoothstep(d.impactAt, d.impactAt + 0.14, t);
              const blipW = 0.28 + 0.24 * (1.0 - blipFade);
              d.fins.setInstance(0, d.tx, d.ty, d.tz, 0, 0, 0, blipW * blipFade, 0.03 * blipFade, 0.03 * blipFade, PAL.aa.mid, 1.0);
              d.fins.setInstance(1, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.aa.dark, 0);
              d.fins.setInstance(2, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.aa.dark, 0);
            }
          }

          // Heartbeat-waveform ribbon trail
          if (d.trail) {
            if (t >= d.windup) {
              const ekgOffset = ekgWave(uFlight * 2.2) * 0.11;
              if (dt === 0 || d.lastT > t) {
                const u0 = Math.max(0, uFlight - 0.55);
                _vC.set(lerp(d.fx, d.tx, u0), lerp(d.fy, d.ty, u0) + ekgWave(u0 * 2.2) * 0.11, lerp(d.fz, d.tz, u0));
                d.trail.reset(_vC);
                for (let s = 1; s <= 12; s += 1) {
                  const us = lerp(u0, uFlight, s / 12);
                  _vC.set(lerp(d.fx, d.tx, us), lerp(d.fy, d.ty, us) + ekgWave(us * 2.2) * 0.11, lerp(d.fz, d.tz, us));
                  d.trail.push(_vC, ctx.cameraPos, 0.10);
                }
              } else if (inFlight) {
                _vC.set(px, py + ekgOffset, pz);
                d.trail.push(_vC, ctx.cameraPos, 0.10);
              }
              const tailFade = 1.0 - smoothstep(d.impactAt, d.impactAt + 0.15, t);
              d.trail.setOpacity(tailFade * 0.92);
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
      k.lightWorld(hx, hy, hz, PAL.aa.hexMid, 2.8, 0.14);

      k.spawnEffect({
        dur: 0.24,
        buildupEnd: 0.01,
        telegraphEnd: 0.01,
        holdStart: 0.0,
        holdEnd: 0.01,
        climaxEnd: 0.07,
        sustainEnd: 0.12,
        hdrPeak: PAL.aa.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.hx = hx;
          d.hy = hy;
          d.hz = hz;

          // Crisp 200-OK amber orthogonal pulse reticle pop
          d.pop = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: PAL.aa.mid,
            secondary: PAL.aa.dark,
            core: PAL.aa.core,
            spinDir: 1.2,
          });
          d.ring = ctx.mesh('ribbon', 'muzzleRing', {
            outer: PAL.aa.dark,
            mid: PAL.aa.mid,
            hot: PAL.aa.core,
            hdrBoost: PAL.aa.hdr,
            scrollSpeed: 3.0,
          });

          // 4 seeded status-tick sparks fading over 220ms
          ctx.burstInstanced('glint', {
            origin: { x: hx, y: hy, z: hz },
            count: 4,
            speedMin: 1.8,
            speedMax: 3.6,
            upMin: 0.4,
            upMax: 1.7,
            scaleMin: 0.13,
            scaleMax: 0.23,
            life: 0.22,
            drag: 3.2,
            gravity: 2.2,
            colorA: PAL.aa.core,
            colorB: PAL.aa.mid,
            hdr: PAL.aa.hdr,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;
          const u = clamp01(t / 0.22);
          if (d.pop) {
            const s = 0.32 + 0.62 * easeOutExpo(u);
            d.pop.setPos(d.hx, d.hy, d.hz);
            d.pop.mesh.lookAt(ctx.cameraPos);
            d.pop.setScale(s, s, 1);
            d.pop.setOpacity((1.0 - smoothstep(0.35, 1.0, u)) * 0.95);
            d.pop.setTime(t);
          }
          if (d.ring) {
            const s = 0.22 + 0.56 * easeOutQuad(u);
            d.ring.setPos(d.hx, d.hy, d.hz);
            d.ring.mesh.lookAt(ctx.cameraPos);
            d.ring.setScale(s, s, s * 0.45);
            d.ring.setOpacity(1.0 - smoothstep(0.25, 1.0, u));
            d.ring.setDissolve(smoothstep(0.30, 1.0, u));
            d.ring.setHdr(lerp(PAL.aa.hdr, 0.9, u));
            d.ring.setTime(t);
          }
        },
      });
    },
  },

  // =========================================================================
  // Q — Health Check (`circle`) | Orthogonal Cage
  // =========================================================================
  q: {
    upgraded: true,
    topology: 'Orthogonal Cage',
    cast(k, m) {
      if (!m) return false;
      // On enemy champion hit: arc emerald-cyan heal siphon back to Ops + amber lag ticks
      if (m.k === 'hit') {
        const victim = m.id != null ? k.ent(m.id) : null;
        if (victim && victim.champ) {
          spawnHealthCheckSiphon(k, m.sid, m.id, victim.x, victim.y);
        }
        return false;
      }
      if (m.k === 'heal') {
        // Self-heal confirmation rim flash on Ops (replaces generic green heal ring)
        if (m.sid != null) k.pulseRim(m.sid, PAL.q.hexHeal, 1.15, 0.28);
        return true;
      }

      const p = k.at(m);
      const delaySec = fin(m.delay) ? Math.max(0, m.delay / 1000) : 0.3;
      m._opsQCast = true;
      m._opsQClimaxFired = false;
      spawnHealthCheckZone(k, m, p.x, p.y, delaySec);
      // Return false so router.js preserves authoritative telegraph.js 200px ring + land()
      return false;
    },

    land(k, m, x, y) {
      const wx = x * S;
      const wz = y * S;
      if (m && !m._opsQCast) {
        // Standalone land() fallback (no prior cast())
        spawnHealthCheckZone(k, m, x, y, 0.04);
      }
      if (!m || !m._opsQClimaxFired) {
        if (m) m._opsQClimaxFired = true;
        resetImpOpts(wx, 0.4, wz, 0.28);
        _impOpts.shockwave = 0.18;
        _impOpts.shockDur = 0.28;
        _impOpts.colorWash = 0.08;
        _impOpts.washA = PAL.q.mid;
        _impOpts.washB = PAL.q.core;
        k.impactPost(_impOpts);
        k.lightWorld(wx, 1.35, wz, PAL.q.hexCore, 5.5, 0.32);
        k.shake(0.05);
      }
      // Optional explicit hit-target list (e.g. VFX Practice Ground deterministic combo)
      if (m && Array.isArray(m.hits)) {
        for (let i = 0; i < m.hits.length; i += 1) {
          const hid = m.hits[i];
          const ve = k.ent(hid);
          if (ve) spawnHealthCheckSiphon(k, m.sid, hid, ve.x, ve.y);
        }
      }
    },
  },

  // =========================================================================
  // W — Hotfix Tether (`tether`) | Catenary Chains
  // =========================================================================
  w: {
    upgraded: true,
    topology: 'Catenary Chains',
    cast(k, m) {
      if (!m) return false;
      const tid = m.tid || null;
      const sid = m.sid || null;

      // Clean tether termination on tetherEnd (recast cancel or break)
      if (m.k === 'tetherEnd') {
        const rec = (tid && activeTethers.get(tid)) || (sid && activeTethers.get(sid)) || null;
        if (rec) {
          if (rec.tid) activeTethers.delete(rec.tid);
          if (rec.sid) activeTethers.delete(rec.sid);
          spawnTetherUnplugSparks(k, rec.ax, rec.ay, rec.az, rec.bx, rec.by, rec.bz);
          if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
        }
        return true;
      }

      if (m.k === 'heal') {
        if (sid != null) k.pulseRim(sid, PAL.w.hexMid, 0.9, 0.2);
        return true;
      }

      // Cleanly unplug any existing tether from this Ops before attaching new cable
      const prev = (sid && activeTethers.get(sid)) || (tid && activeTethers.get(tid)) || null;
      if (prev) {
        if (prev.tid) activeTethers.delete(prev.tid);
        if (prev.sid) activeTethers.delete(prev.sid);
        spawnTetherUnplugSparks(k, prev.ax, prev.ay, prev.az, prev.bx, prev.by, prev.bz);
        if (prev.handle && prev.handle.isAlive()) prev.handle.stop();
      }

      const toId = m.to || null;
      const linkDur = Math.max(0.5, (m.ms || 5000) / 1000);
      const dissolveDur = 0.22;
      const totalDur = linkDur + dissolveDur;
      const holdStart = 0.035;
      const holdEnd = 0.085; // 50ms jack plug-in snap hold

      if (sid != null && k.ent(sid)) k.socketPos(sid, 'weapon_tip', _vA);
      else {
        const p0 = k.me(m);
        k.toWorld(p0.x, p0.y, 0.85, _vA);
      }
      const initAx = _vA.x;
      const initAy = _vA.y;
      const initAz = _vA.z;

      if (toId != null && k.ent(toId)) k.socketPos(toId, 'chest', _vB);
      else if (fin(m.x1, m.y1)) k.toWorld(m.x1, m.y1, 0.85, _vB);
      else _vB.set(initAx + 4.0, 0.85, initAz);
      const initBx = _vB.x;
      const initBy = _vB.y;
      const initBz = _vB.z;

      if (sid != null) {
        k.recoil(sid, 'w', 0.35);
        k.pulseRim(sid, PAL.w.hexMid, 1.1, 0.22);
      }

      const rec = {
        tid,
        sid,
        ax: initAx,
        ay: initAy,
        az: initAz,
        bx: initBx,
        by: initBy,
        bz: initBz,
        handle: null,
      };

      const segCount = k.lite ? 12 : 16;
      const handle = k.spawnEffect({
        dur: totalDur,
        buildupEnd: holdStart,
        telegraphEnd: holdStart,
        holdStart,
        holdEnd,
        climaxEnd: holdEnd + 0.05,
        sustainEnd: linkDur,
        hdrPeak: PAL.w.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.sid = sid;
          d.toId = toId;
          d.rec = rec;
          d.linkDur = linkDur;
          d.holdEnd = holdEnd;
          d.segCount = segCount;
          d.latchFired = false;
          d.unplugFired = false;
          d.breakAt = -1;
          d.lastTickIdx = -1;

          // Beat 1-3: Fiber-optic connector jack extending from weapon_tip
          d.jack = ctx.mesh('solid', 'cylinder', {
            dark: PAL.w.dark,
            mid: PAL.w.mid,
            core: PAL.w.core,
            fresnelPower: 2.0,
            hdrBoost: PAL.w.hdr,
          });

          // Beat 2-3: Socket link lock brackets on Ops chest & Ally chest
          d.sockA = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: PAL.w.mid,
            secondary: PAL.w.warn,
            core: PAL.w.core,
            spinDir: 1.5,
          });
          d.sockB = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: PAL.w.mid,
            secondary: PAL.w.warn,
            core: PAL.w.core,
            spinDir: -1.5,
          });

          // Beat 4: Braided fiber-optic jacket segments (16 instanced catenary ferrules)
          d.cable = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: segCount,
            life: totalDur,
            hdr: 1.0,
          });

          // Translucent glowing fiber-optic core running through the braided jacket
          d.coreArc = ctx.lightning({
            outer: PAL.w.dark,
            mid: PAL.w.mid,
            hot: PAL.w.core,
            hdrBoost: 1.55,
            scrollSpeed: 3.4,
          });

          // Periodic 500ms bi-directional LED ferrule beads (2 forward + 2 40%-return)
          d.leds = ctx.swarmInstanced('glint', {
            mode: 'custom',
            count: 4,
            life: totalDur,
            hdr: PAL.w.hdr,
          });

          // Beat 3: Plug-in latch spark burst at ally chest
          d.latchSparks = ctx.burstInstanced('glint', {
            origin: { x: initBx, y: initBy, z: initBz },
            count: k.lite ? 4 : 6,
            delay: holdEnd,
            speedMin: 1.5,
            speedMax: 3.6,
            upMin: 0.4,
            upMax: 1.8,
            scaleMin: 0.13,
            scaleMax: 0.24,
            life: 0.25,
            drag: 3.0,
            gravity: 2.8,
            colorA: PAL.w.core,
            colorB: PAL.w.mid,
            hdr: PAL.w.hdr,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;
          const r = d.rec;

          // Live endpoint tracking (seamless across E Hot Swap!)
          const entA = d.sid != null ? k.ent(d.sid) : null;
          const entB = d.toId != null ? k.ent(d.toId) : null;
          if (entA) {
            k.socketPos(d.sid, 'weapon_tip', _vA);
            r.ax = _vA.x;
            r.ay = _vA.y;
            r.az = _vA.z;
          }
          if (entB) {
            k.socketPos(d.toId, 'chest', _vB);
            r.bx = _vB.x;
            r.by = _vB.y;
            r.bz = _vB.z;
          }

          const ax = r.ax;
          const ay = r.ay;
          const az = r.az;
          const bx = r.bx;
          const by = r.by;
          const bz = r.bz;

          const worldDist = Math.hypot(bx - ax, by - ay, bz - az);
          const distPx = worldDist / S;

          // Auto-break if ally exceeds 850px break range or either champion dies in live play
          if (dt > 0 && d.breakAt < 0 && t > d.holdEnd + 0.08 && entA && entB) {
            if (distPx > 860 || entA.dead || entB.dead) {
              d.breakAt = t;
            }
          }
          const breakDissolve = d.breakAt >= 0 ? smoothstep(d.breakAt, d.breakAt + 0.22, t) : 0;
          const effAftermath = Math.max(beats.aftermath, breakDissolve);
          const isBroken = d.breakAt >= 0;

          // 720-850 px tension band: cable tightens taut and shifts warning-amber
          const tension = smoothstep(720, 850, distPx);
          const baseSag = Math.min(0.65, worldDist * 0.14);
          const sag = lerp(baseSag, 0.05, tension);

          // Beat 1-3: Extending connector jack from weapon_tip toward ally chest
          if (d.jack) {
            if (t < d.holdEnd + 0.06) {
              const extU = easeOutExpo(clamp01(t / d.holdEnd));
              const jx = lerp(ax, bx, extU);
              const jy = lerp(ay, by, extU);
              const jz = lerp(az, bz, extU);
              d.jack.setVisible(true);
              d.jack.setPos(jx, jy, jz);
              _vD.set(bx, by, bz);
              d.jack.mesh.lookAt(_vD);
              d.jack.mesh.rotateX(HALF_PI);
              d.jack.setScale(0.16, 0.34, 0.16);
              d.jack.setOpacity(1.0 - smoothstep(d.holdEnd, d.holdEnd + 0.06, t));
              d.jack.setHdr(lerp(1.4, PAL.w.hdr, beats.climax));
              d.jack.setTime(t);
            } else {
              d.jack.setVisible(false);
            }
          }

          // Beat 2-3: Socket link lock brackets on both chests
          const sockOp = (beats.anticipation * 0.7 + beats.telegraph * 0.9 + beats.climax * 1.0) * (1.0 - smoothstep(0.24, 0.36, t));
          if (d.sockA && d.sockB) {
            if (sockOp > 0.01) {
              const ss = 0.58 * (1.0 - 0.16 * beats.holdDip + 0.24 * beats.climax);
              d.sockA.setVisible(true);
              d.sockA.setPos(ax, ay, az);
              d.sockA.mesh.lookAt(ctx.cameraPos);
              d.sockA.setScale(ss, ss, 1);
              d.sockA.setOpacity(sockOp);
              d.sockA.setTime(t);

              d.sockB.setVisible(true);
              d.sockB.setPos(bx, by, bz);
              d.sockB.mesh.lookAt(ctx.cameraPos);
              d.sockB.setScale(ss, ss, 1);
              d.sockB.setOpacity(sockOp);
              d.sockB.setTime(t);
            } else {
              d.sockA.setVisible(false);
              d.sockB.setVisible(false);
            }
          }

          // Beat 3 climax: 50ms jack plug-in snap
          if (t >= d.holdEnd && !d.latchFired) {
            d.latchFired = true;
            if (d.toId != null) k.pulseRim(d.toId, PAL.w.hexMid, 1.25, 0.3);
            k.lightWorld(bx, by, bz, PAL.w.hexCore, 4.2, 0.22);
          }

          // Beat 4-5: Braided 16-segment catenary fiber-optic jumper cable
          const cableEnv = clamp01(smoothstep(d.holdEnd * 0.6, d.holdEnd + 0.03, t) * (1.0 - effAftermath));
          const segLen = Math.max(0.10, (worldDist / d.segCount) * 0.92);

          if (d.cable) {
            _colTmpA.set(PAL.w.mid);
            _colTmpB.set(PAL.w.warn);
            _colBlend.copy(_colTmpA).lerp(_colTmpB, tension);
            const trimHex = _colBlend.getHex();
            const warnPulse = tension > 0.05 ? 0.85 + 0.25 * Math.sin(t * 22.0) : 0.92;

            for (let i = 0; i < d.segCount; i += 1) {
              if (cableEnv <= 0.01) {
                d.cable.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.dark, 0);
                continue;
              }
              const u0 = i / d.segCount;
              const u1 = (i + 1) / d.segCount;
              const um = (u0 + u1) * 0.5;
              evalCatenary(ax, ay, az, bx, by, bz, sag, u0, _vC);
              evalCatenary(ax, ay, az, bx, by, bz, sag, u1, _vD);
              const mx = (_vC.x + _vD.x) * 0.5;
              const my = (_vC.y + _vD.y) * 0.5;
              const mz = (_vC.z + _vD.z) * 0.5;
              const e = alignZToDir(_vD.x - _vC.x, _vD.y - _vC.y, _vD.z - _vC.z);

              // Alternating dark braided jacket (#182914) and status ferrule trim (#7ED957 -> #FFD23F)
              const isJacket = (i & 1) === 0;
              const thick = (isJacket ? 0.075 : 0.055) * cableEnv;
              const col = isJacket ? PAL.w.dark : trimHex;
              const hdrMul = isJacket ? 0.82 : warnPulse;
              d.cable.setInstance(i, mx, my, mz, e[0], e[1], um * 6.0, thick, thick, segLen * cableEnv, col, hdrMul);
            }
          }

          // Continuous glowing fiber-optic core running through braided jacket
          if (d.coreArc) {
            if (cableEnv > 0.01 && worldDist > 0.08) {
              _vA.set(ax, ay, az);
              _vB.set(bx, by, bz);
              _arcOpts.cameraPos = ctx.cameraPos;
              _arcOpts.seed = 42 + ((t * 12) | 0);
              _arcOpts.jitter = 0.025 + 0.04 * tension;
              _arcOpts.widthStart = 0.065 * cableEnv;
              _arcOpts.widthEnd = 0.065 * cableEnv;
              _arcOpts.archY = -sag;
              d.coreArc.update(_vA, _vB, _arcOpts);
              d.coreArc.setOpacity(cableEnv * 0.85);
              d.coreArc.setDissolve(effAftermath);
              d.coreArc.setHdr(lerp(1.35, 1.85, tension) * (0.9 + 0.1 * Math.sin(t * 14.0)));
              d.coreArc.setTime(t);
            } else {
              d.coreArc.setVisible(false);
            }
          }

          // Bi-directional 500ms LED ferrule heal pulses (purely parametric for scrub!)
          if (d.leds) {
            const activeT = t - d.holdEnd;
            if (!isBroken && activeT >= 0 && t < d.linkDur && cableEnv > 0.05) {
              const tickPeriod = 0.5;
              const tickIdx = Math.floor(activeT / tickPeriod);
              const tickLocal = activeT - tickIdx * tickPeriod;

              // Forward LED ferrule bead (Ops -> Ally, 100% scale, #FFF29C 2.4x)
              const uFwd = clamp01(tickLocal / 0.34);
              const fwdEnv = Math.sin(uFwd * Math.PI);
              evalCatenary(ax, ay, az, bx, by, bz, sag, uFwd, _vC);
              d.leds.setInstance(0, _vC.x, _vC.y, _vC.z, 0, 0, 0, 0.34 * fwdEnv, 0.34 * fwdEnv, 0.34 * fwdEnv, PAL.w.core, PAL.w.hdr);
              d.leds.setInstance(1, _vC.x, _vC.y, _vC.z, 0, 0, 0, 0.52 * fwdEnv, 0.52 * fwdEnv, 0.52 * fwdEnv, PAL.w.mid, 1.35);

              // Return 40% self-heal LED bead (Ally -> Ops, 40% scale)
              const uRet = 1.0 - clamp01((tickLocal - 0.08) / 0.34);
              const retEnv = tickLocal >= 0.08 ? Math.sin(clamp01((tickLocal - 0.08) / 0.34) * Math.PI) : 0;
              evalCatenary(ax, ay, az, bx, by, bz, sag, uRet, _vD);
              d.leds.setInstance(2, _vD.x, _vD.y, _vD.z, 0, 0, 0, 0.18 * retEnv, 0.18 * retEnv, 0.18 * retEnv, PAL.w.core, PAL.w.hdr * 0.92);
              d.leds.setInstance(3, _vD.x, _vD.y, _vD.z, 0, 0, 0, 0.28 * retEnv, 0.28 * retEnv, 0.28 * retEnv, PAL.w.mid, 1.2);

              if (dt > 0 && tickIdx > d.lastTickIdx) {
                d.lastTickIdx = tickIdx;
                if (d.toId != null) k.pulseRim(d.toId, PAL.w.hexMid, 0.85, 0.18);
                k.lightWorld(bx, by, bz, PAL.w.hexMid, 2.8, 0.14);
              }
            } else {
              for (let i = 0; i < 4; i += 1) {
                d.leds.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.core, 0);
              }
            }
          }

          // Beat 5: Clean jack unplug spark at break or 5000ms expiry
          if ((isBroken || t >= d.linkDur) && !d.unplugFired) {
            d.unplugFired = true;
            spawnTetherUnplugSparks(k, ax, ay, az, bx, by, bz);
          }
        },
        onDispose(ctx) {
          const r = ctx.data.rec;
          if (r) {
            if (r.tid && activeTethers.get(r.tid) === r) activeTethers.delete(r.tid);
            if (r.sid && activeTethers.get(r.sid) === r) activeTethers.delete(r.sid);
          }
        },
      });

      rec.handle = handle;
      if (tid) activeTethers.set(tid, rec);
      if (sid) activeTethers.set(sid, rec);
      return true;
    },
  },

  // =========================================================================
  // E — Hot Swap (`swap` / `blink` / `tp`) | Stepped Fractal Arcs
  // =========================================================================
  e: {
    upgraded: true,
    topology: 'Stepped Fractal Arcs',
    cast(k, m) {
      if (!m) return false;
      // Suppress companion buff fx (the swap effect carries the full 2500ms shield + MS slipstream)
      if (m.k === 'buff') return true;

      const sid = m.sid || null;
      const toId = m.to || m.tid || null;
      const p0 = fin(m.x0, m.y0) ? { x: m.x0, y: m.y0 } : k.me(m);
      const p1 = fin(m.x1, m.y1) ? { x: m.x1, y: m.y1 } : k.at(m);
      const ax = p0.x * S;
      const az = p0.y * S;
      const bx = p1.x * S;
      const bz = p1.y * S;

      const buffDur = Math.max(1.0, (m.duration || 2500) / 1000);
      const totalDur = buffDur + 0.13;
      const buildupEnd = 0.035;
      const telegraphEnd = 0.065;
      const holdStart = 0.065;
      const holdEnd = 0.130; // exact 65ms dual-socket freeze

      if (sid != null) {
        k.recoil(sid, 'e', 0.55);
        k.pulseRim(sid, PAL.e.hexMid, 1.3, 0.3);
      }
      if (toId != null) {
        k.pulseRim(toId, PAL.e.hexMid, 1.3, 0.3);
      }

      k.spawnEffect({
        dur: totalDur,
        buildupEnd,
        telegraphEnd,
        holdStart,
        holdEnd,
        climaxEnd: holdEnd + 0.06,
        sustainEnd: buffDur - 0.18,
        hdrPeak: PAL.e.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.sid = sid;
          d.toId = toId;
          d.ax = ax;
          d.az = az;
          d.bx = bx;
          d.bz = bz;
          d.holdEnd = holdEnd;
          d.buffDur = buffDur;
          d.climaxFired = false;
          d.seedBase = (ctx.rng() * 10000) | 0;

          // Beat 2-3: Twin inverted [ ] swap-rail brackets at (x0, y0) and (x1, y1)
          // 2 locations x 2 brackets ([ and ]) x 3 bars = 12 instanced boxes
          d.brackets = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: 12,
            life: 0.92,
            hdr: 1.0,
          });

          // Beat 3-5: 24fps stepped high-voltage load-balancer lightning arcs linking A <-> B
          d.arcMain = ctx.lightning({
            outer: PAL.e.dark,
            mid: PAL.e.mid,
            hot: PAL.e.core,
            hdrBoost: PAL.e.hdr,
            scrollSpeed: 6.2,
          });
          d.arcTwin = k.lite ? null : ctx.lightning({
            outer: PAL.e.dark,
            mid: '#FFD23F',
            hot: PAL.e.core,
            hdrBoost: 2.3,
            scrollSpeed: -5.4,
          });

          // Beat 4: Twin warm holographic chassis afterimages at vacated coordinates (erode vertically 130-900ms)
          d.ghostA = ctx.mesh('solid', 'dropMonolith', {
            dark: PAL.e.dark,
            mid: PAL.e.mid,
            core: PAL.e.core,
            fresnelPower: 2.0,
            contactWidth: 0.55,
            hdrBoost: 1.9,
          });
          d.ghostB = ctx.mesh('solid', 'dropMonolith', {
            dark: PAL.e.dark,
            mid: '#FFD23F',
            core: PAL.e.core,
            fresnelPower: 2.0,
            contactWidth: 0.55,
            hdrBoost: 1.9,
          });
          if (d.ghostA) { d.ghostA.setPos(ax, 0.04, az); d.ghostA.setVisible(false); }
          if (d.ghostB) { d.ghostB.setPos(bx, 0.04, bz); d.ghostB.setVisible(false); }

          // Beat 4: 2500ms load-balancer shield domes (DEPTH_FADE_GLSL floor rings) on both champions
          d.shieldOps = ctx.mesh('dome', 'domeHalf', {
            base: PAL.e.dark,
            rim: PAL.e.mid,
            hot: PAL.e.core,
            fresnelPower: 2.2,
            contactWidth: 0.55,
            hdrBoost: 1.55,
          });
          d.shieldAlly = ctx.mesh('dome', 'domeHalf', {
            base: PAL.e.dark,
            rim: PAL.e.mid,
            hot: PAL.e.core,
            fresnelPower: 2.2,
            contactWidth: 0.55,
            hdrBoost: 1.55,
          });
          if (d.shieldOps) d.shieldOps.setVisible(false);
          if (d.shieldAlly) d.shieldAlly.setVisible(false);

          // +30% MS chevron slipstreams orbiting both swapped champions for 2500ms
          d.chevrons = ctx.swarmInstanced('shard', {
            mode: 'custom',
            count: 6,
            life: totalDur,
            hdr: 1.65,
          });

          // Climax swap sparks at both sockets
          ctx.burstInstanced('glint', {
            origin: { x: ax, y: 0.85, z: az },
            count: k.lite ? 5 : 8,
            delay: holdEnd,
            speedMin: 2.0,
            speedMax: 4.8,
            upMin: 0.6,
            upMax: 2.4,
            scaleMin: 0.14,
            scaleMax: 0.26,
            life: 0.36,
            drag: 2.8,
            gravity: 2.4,
            colorA: PAL.e.core,
            colorB: PAL.e.mid,
            hdr: PAL.e.hdr,
          });
          ctx.burstInstanced('glint', {
            origin: { x: bx, y: 0.85, z: bz },
            count: k.lite ? 5 : 8,
            delay: holdEnd,
            speedMin: 2.0,
            speedMax: 4.8,
            upMin: 0.6,
            upMax: 2.4,
            scaleMin: 0.14,
            scaleMax: 0.26,
            life: 0.36,
            drag: 2.8,
            gravity: 2.4,
            colorA: PAL.e.core,
            colorB: PAL.e.mid,
            hdr: PAL.e.hdr,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;
          const ax0 = d.ax;
          const az0 = d.az;
          const bx0 = d.bx;
          const bz0 = d.bz;

          // Compute swap axis yaw so [ ] brackets face along the rail line
          const dx = bx0 - ax0;
          const dz = bz0 - az0;
          const railYaw = Math.atan2(dx, dz);
          const sideX = Math.cos(railYaw);
          const sideZ = -Math.sin(railYaw);

          // Beat 2-3: Twin inverted [ ] swap-rail brackets clamping during 65ms freeze
          if (d.brackets) {
            const bFade = smoothstep(0.02, 0.055, t) * (1.0 - smoothstep(0.45, 0.85, t));
            const clampW = 0.72 * (1.0 - 0.28 * beats.holdDip + 0.12 * beats.climax);
            const postH = 1.45 * bFade;
            const armL = 0.34 * bFade;
            const barT = 0.07 * bFade;
            const cDark = beats.climax > 0.2 ? PAL.e.core : PAL.e.dark;
            const cTrim = beats.climax > 0.2 ? PAL.e.core : PAL.e.mid;
            const mDark = beats.climax > 0.2 ? 2.2 : 0.88;
            const mTrim = beats.climax > 0.2 ? 2.4 : 0.96;

            for (let loc = 0; loc < 2; loc += 1) {
              const cx = loc === 0 ? ax0 : bx0;
              const cz = loc === 0 ? az0 : bz0;
              for (let side = 0; side < 2; side += 1) {
                const sgn = side === 0 ? -1 : 1;
                const idx = (loc * 2 + side) * 3;
                if (bFade <= 0.01) {
                  d.brackets.setInstance(idx, 0, -99, 0, 0, 0, 0, 0, 0, 0, cDark, 0);
                  d.brackets.setInstance(idx + 1, 0, -99, 0, 0, 0, 0, 0, 0, 0, cTrim, 0);
                  d.brackets.setInstance(idx + 2, 0, -99, 0, 0, 0, 0, 0, 0, 0, cTrim, 0);
                  continue;
                }
                const px = cx + sideX * sgn * clampW;
                const pz = cz + sideZ * sgn * clampW;
                // Vertical rail bar
                d.brackets.setInstance(idx, px, 0.04 + postH * 0.5, pz, 0, railYaw, 0, barT, postH, barT, cDark, mDark);
                // Top inward bracket lip
                d.brackets.setInstance(idx + 1, px - sideX * sgn * armL * 0.5, 0.04 + postH, pz - sideZ * sgn * armL * 0.5, 0, railYaw, 0, armL, barT * 0.85, barT * 0.85, cTrim, mTrim);
                // Bottom inward bracket lip
                d.brackets.setInstance(idx + 2, px - sideX * sgn * armL * 0.5, 0.08, pz - sideZ * sgn * armL * 0.5, 0, railYaw, 0, armL, barT * 0.85, barT * 0.85, cTrim, mTrim);
              }
            }
          }

          // Beat 3 Climax: 2-frame optical position-swap flash + dual-point lens warp + 7.0 light
          if (t >= d.holdEnd && !d.climaxFired) {
            d.climaxFired = true;
            const mx = (ax0 + bx0) * 0.5;
            const mz = (az0 + bz0) * 0.5;
            resetImpOpts(mx, 0.9, mz, 0.28);
            _impOpts.bubbleDistort = 0.24;
            _impOpts.bubbleRadius = 0.34;
            _impOpts.shockwave = 0.20;
            _impOpts.shockDur = 0.26;
            _impOpts.flash = 0.22;
            _impOpts.chroma = 0.16;
            _impOpts.colorWash = 0.12;
            _impOpts.washA = PAL.e.mid;
            _impOpts.washB = PAL.e.core;
            k.impactPost(_impOpts);
            k.bloomPulse(0.42, 0.16);
            k.lightWorld(mx, 1.3, mz, PAL.e.hexCore, 7.0, 0.30);
            k.shake(0.08);
          }

          // Beat 3-5: 24fps stepped high-voltage load-balancer arcs (130-900ms)
          const arcFade = 1.0 - smoothstep(0.45, 0.90, t);
          if (t >= d.holdEnd && arcFade > 0.01) {
            const stepSeed = d.seedBase + Math.floor(t * 24);
            _vA.set(ax0, 0.92, az0);
            _vB.set(bx0, 0.92, bz0);

            if (d.arcMain) {
              _arcOpts.cameraPos = ctx.cameraPos;
              _arcOpts.seed = stepSeed;
              _arcOpts.jitter = 0.38;
              _arcOpts.widthStart = 0.16 * (0.4 + 0.6 * arcFade);
              _arcOpts.widthEnd = 0.16 * (0.4 + 0.6 * arcFade);
              _arcOpts.archY = 0.25;
              d.arcMain.update(_vA, _vB, _arcOpts);
              d.arcMain.setOpacity(arcFade);
              d.arcMain.setDissolve(smoothstep(0.45, 0.90, t));
              d.arcMain.setHdr(lerp(PAL.e.hdr, 1.15, 1.0 - arcFade));
              d.arcMain.setTime(t);
            }
            if (d.arcTwin) {
              _arcOpts.cameraPos = ctx.cameraPos;
              _arcOpts.seed = stepSeed + 193;
              _arcOpts.jitter = 0.52;
              _arcOpts.widthStart = 0.10 * arcFade;
              _arcOpts.widthEnd = 0.10 * arcFade;
              _arcOpts.archY = 0.62;
              d.arcTwin.update(_vA, _vB, _arcOpts);
              d.arcTwin.setOpacity(arcFade * 0.85);
              d.arcTwin.setDissolve(smoothstep(0.45, 0.90, t));
              d.arcTwin.setHdr(lerp(2.3, 1.0, 1.0 - arcFade));
              d.arcTwin.setTime(t);
            }
          } else {
            if (d.arcMain) d.arcMain.setVisible(false);
            if (d.arcTwin) d.arcTwin.setVisible(false);
          }

          // Beat 4: Twin warm holographic chassis afterimages eroding vertically (130-900ms)
          const ghostDissolve = smoothstep(0.32, 0.90, t);
          const ghostOp = t >= d.holdEnd ? (1.0 - ghostDissolve) * 0.88 : 0;
          if (d.ghostA && d.ghostB) {
            if (ghostOp > 0.01) {
              const gScale = 0.78 * (1.0 + 0.08 * beats.climax);
              d.ghostA.setVisible(true);
              d.ghostA.setScale(gScale, 0.92, gScale);
              d.ghostA.setOpacity(ghostOp);
              d.ghostA.setDissolve(ghostDissolve);
              d.ghostA.setHdr(lerp(2.0, 0.9, ghostDissolve));
              d.ghostA.setTime(t);

              d.ghostB.setVisible(true);
              d.ghostB.setScale(gScale, 0.92, gScale);
              d.ghostB.setOpacity(ghostOp);
              d.ghostB.setDissolve(ghostDissolve);
              d.ghostB.setHdr(lerp(2.0, 0.9, ghostDissolve));
              d.ghostB.setTime(t);
            } else {
              d.ghostA.setVisible(false);
              d.ghostB.setVisible(false);
            }
          }

          // Beat 4-5: 2500ms load-balancer shield arcs + +30% MS chevron slipstreams on both champions
          const shieldOp = t >= d.holdEnd ? smoothstep(d.holdEnd, d.holdEnd + 0.08, t) * (1.0 - beats.aftermath) : 0;

          // Ops tracks live sid (post-swap at bx0, bz0); Ally tracks toId or fallback (ax0, az0)
          let ox = bx0;
          let oz = bz0;
          if (d.sid != null && k.ent(d.sid)) {
            k.socketPos(d.sid, 'feet', _vA);
            ox = _vA.x;
            oz = _vA.z;
          }
          let lx = ax0;
          let lz = az0;
          if (d.toId != null && k.ent(d.toId)) {
            k.socketPos(d.toId, 'feet', _vB);
            lx = _vB.x;
            lz = _vB.z;
          }

          if (d.shieldOps && d.shieldAlly) {
            if (shieldOp > 0.01) {
              const pulse = 1.0 + 0.04 * Math.sin(t * 7.5);
              d.shieldOps.setVisible(true);
              d.shieldOps.setPos(ox, 0.04, oz);
              d.shieldOps.setScale(0.92 * pulse, 1.85, 0.92 * pulse);
              d.shieldOps.setOpacity(shieldOp * 0.68);
              d.shieldOps.setDissolve(beats.aftermath);
              d.shieldOps.setHdr(1.45);
              d.shieldOps.setTime(t);

              d.shieldAlly.setVisible(true);
              d.shieldAlly.setPos(lx, 0.04, lz);
              d.shieldAlly.setScale(0.92 * pulse, 1.85, 0.92 * pulse);
              d.shieldAlly.setOpacity(shieldOp * 0.68);
              d.shieldAlly.setDissolve(beats.aftermath);
              d.shieldAlly.setHdr(1.45);
              d.shieldAlly.setTime(t);
            } else {
              d.shieldOps.setVisible(false);
              d.shieldAlly.setVisible(false);
            }
          }

          if (d.chevrons) {
            for (let i = 0; i < 6; i += 1) {
              if (shieldOp <= 0.02) {
                d.chevrons.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.e.mid, 0);
                continue;
              }
              const isOps = i < 3;
              const cx = isOps ? ox : lx;
              const cz = isOps ? oz : lz;
              const kIdx = i % 3;
              const ang = t * 3.8 + kIdx * (TWO_PI / 3) + (isOps ? 0 : 1.05);
              const px = cx + Math.cos(ang) * 0.88;
              const pz = cz + Math.sin(ang) * 0.88;
              const py = 0.55 + Math.sin(t * 5.0 + kIdx * 2.1) * 0.22;
              const scl = 0.22 * shieldOp;
              d.chevrons.setInstance(i, px, py, pz, HALF_PI, -ang, 0, scl * 0.8, scl * 1.4, scl * 0.6, kIdx === 0 ? PAL.e.core : PAL.e.mid, kIdx === 0 ? 1.85 : 1.25);
            }
          }
        },
      });

      return true;
    },
  },

  // =========================================================================
  // R — Blue-Green Deploy (`allies` / `heal` / `revive`) | Cresting Wave
  // =========================================================================
  r: {
    upgraded: true,
    topology: 'Cresting Wave',
    cast(k, m) {
      if (!m) return false;
      // Suppress companion buff fx (already rendered by primary Blue-Green Deploy wave)
      if (m.k === 'buff') return true;
      // Failover lethal trigger -> 1000ms emerald-cyan Container Reboot Spire
      if (m.k === 'revive' || m.k === 'untarget') {
        spawnRebootSpire(k, m);
        return true;
      }

      const sid = m.sid || null;
      const p = fin(m.x, m.y) ? { x: m.x, y: m.y } : k.me(m);
      const oxSim = p.x;
      const oySim = p.y;
      const ox = oxSim * S;
      const oz = oySim * S;
      const radSim = fin(m.r) ? m.r : 800;
      const R = Math.max(2.0, radSim * S); // 8.0 world units for 800 px

      // Authoritative 800px floor telegraph lock during 0-180ms buildup + cluster silence
      if (k.telegraph && typeof k.telegraph.tele === 'function') {
        k.telegraph.tele({
          x: oxSim,
          y: oySim,
          mode: 0,
          a: R,
          ext: R * 1.04,
          color: PAL.r.hexBlue,
          delay: 0.18,
        });
      }

      if (sid != null) {
        k.recoil(sid, 'r', 0.85);
        k.pulseRim(sid, PAL.r.hexBlue, 1.6, 0.65);
      }

      const podCount = k.lite ? 8 : 16;
      const crestCount = k.lite ? 2 : 4;
      const allies = Array.isArray(m.allies) ? m.allies : (Array.isArray(m.targets) ? m.targets : null);
      const sustainEnd = Math.max(1.5, (m.duration || 3000) / 1000); // 3.0s
      const totalDur = sustainEnd + 0.85; // 3.85s

      k.spawnEffect({
        dur: totalDur,
        buildupEnd: 0.045,
        telegraphEnd: 0.090,
        holdStart: 0.090,
        holdEnd: 0.180, // exact 90ms cluster switch silence
        climaxEnd: 0.30,
        sustainEnd,
        hdrPeak: PAL.r.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.sid = sid;
          d.ox = ox;
          d.oz = oz;
          d.R = R;
          d.podCount = podCount;
          d.crestCount = crestCount;
          d.allies = allies;
          d.sustainEnd = sustainEnd;
          d.climaxFired = false;

          // Deterministic scalar seed for analytic pod orbit phases (zero per-cast TypedArray alloc)
          d.podSeed = (ctx.rng() * 10000) | 0;

          // Beat 1: Overhead headlamp alternating blue/green cluster strobe
          d.strobe = ctx.mesh('sigil', 'plane', {
            style: 1,
            primary: PAL.r.blue,
            secondary: PAL.r.green,
            core: PAL.r.core,
            spinDir: 3.5,
          });

          // Beat 2: 800px perimeter deployment bezel (#0D263B + blue/green quadrant ticks)
          d.bezel = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: PAL.r.blue,
            secondary: PAL.r.green,
            core: PAL.r.dark,
            spinDir: 0.35,
          });
          if (d.bezel) {
            d.bezel.setPos(ox, 0.05, oz);
            d.bezel.setRot(-HALF_PI, 0, 0);
          }

          // Beat 3-5: Dual counter-rotating 3D cresting deployment curtain waves
          d.crests = [];
          for (let i = 0; i < crestCount; i += 1) {
            const isBlue = (i & 1) === 0;
            const cMesh = ctx.mesh('solid', 'waveCrest', {
              dark: PAL.r.dark,
              mid: isBlue ? PAL.r.blue : PAL.r.green,
              core: PAL.r.core,
              fresnelPower: 2.1,
              contactWidth: 0.72,
              hdrBoost: PAL.r.hdr,
            });
            if (cMesh) cMesh.setVisible(false);
            d.crests.push(cMesh);
          }

          // Counter-rotating cobalt-blue & emerald-green curl-flowmap curtain discs
          d.waveBlue = ctx.mesh('vortex', 'polarRing', {
            outer: PAL.r.dark,
            mid: PAL.r.blue,
            inner: PAL.r.core,
            hot: PAL.r.core,
            swirlTwist: 1.8,
            spinSpeed: 1.35,
            radialSpeed: 0.95,
            flowStrength: 0.16,
            serration: 0.16,
            hdrBoost: 1.8,
          });
          d.waveGreen = ctx.mesh('vortex', 'polarRing', {
            outer: PAL.r.dark,
            mid: PAL.r.green,
            inner: PAL.r.blue,
            hot: PAL.r.core,
            swirlTwist: -1.8,
            spinSpeed: -1.25,
            radialSpeed: 0.85,
            flowStrength: 0.16,
            serration: 0.16,
            hdrBoost: 1.75,
          });
          if (d.waveBlue) { d.waveBlue.setPos(ox, 0.07, oz); d.waveBlue.setVisible(false); }
          if (d.waveGreen) { d.waveGreen.setPos(ox, 0.11, oz); d.waveGreen.setVisible(false); }

          // Beat 4-5: 16 (8 mobile) floating failover container pods (#0D263B chassis + glowing status bars)
          d.pods = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: podCount,
            life: totalDur,
            hdr: 1.0,
          });
          d.podBars = ctx.swarmInstanced('glint', {
            mode: 'custom',
            count: podCount,
            life: totalDur,
            hdr: PAL.r.hdr,
          });

          // Climax deployment foam sparks
          ctx.burstInstanced('glint', {
            origin: { x: ox, y: 0.4, z: oz },
            count: k.lite ? 8 : 16,
            delay: 0.18,
            spreadRadius: R * 0.25,
            speedMin: 4.5,
            speedMax: 10.5,
            upMin: 1.4,
            upMax: 3.6,
            scaleMin: 0.16,
            scaleMax: 0.30,
            life: 0.65,
            drag: 2.2,
            gravity: 2.6,
            colorA: PAL.r.core,
            colorB: PAL.r.blue,
            hdr: PAL.r.hdr,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const d = ctx.data;
          const ox0 = d.ox;
          const oz0 = d.oz;
          const rad = d.R;

          // Beat 1: Overhead headlamp alternating blue/green cluster strobe
          if (d.strobe) {
            const stOp = (1.0 - smoothstep(0.18, 0.36, t)) * smoothstep(0, 0.025, t);
            if (stOp > 0.01 && d.sid != null && k.ent(d.sid)) {
              k.socketPos(d.sid, 'head', _vA);
              d.strobe.setVisible(true);
              d.strobe.setPos(_vA.x, _vA.y + 0.22, _vA.z);
              d.strobe.setRot(-HALF_PI, 0, t * 5.0);
              const ss = 0.65 + 0.55 * easeOutExpo(clamp01(t / 0.12));
              d.strobe.setScale(ss, ss, 1);
              d.strobe.setOpacity(stOp);
              d.strobe.setTime(t);
            } else {
              d.strobe.setVisible(false);
            }
          }

          // Beat 2-5: Perimeter 800px deployment bezel
          if (d.bezel) {
            const bezOp = beats.telegraph * 0.48 + beats.climax * 0.72 + beats.sustain * 0.28 * (1.0 - beats.aftermath);
            if (bezOp > 0.01) {
              d.bezel.setVisible(true);
              const bs = rad * 2.02 * (1.0 - 0.03 * beats.holdDip);
              d.bezel.setScale(bs, bs, 1);
              d.bezel.setOpacity(bezOp);
              d.bezel.setTime(t);
            } else {
              d.bezel.setVisible(false);
            }
          }

          // Beat 3 Climax at t = 180ms: shockwave + blue-green wash + bloom pulse + 9.5 light
          if (t >= 0.18 && !d.climaxFired) {
            d.climaxFired = true;
            resetImpOpts(ox0, 0.7, oz0, 0.42);
            _impOpts.shockwave = 0.30;
            _impOpts.shockDur = 0.42;
            _impOpts.colorWash = 0.14;
            _impOpts.flash = 0.14;
            _impOpts.washA = PAL.r.blue;
            _impOpts.washB = PAL.r.green;
            k.impactPost(_impOpts);
            k.bloomPulse(0.50, 0.25);
            k.lightWorld(ox0, 1.8, oz0, PAL.r.hexBlue, 9.5, 0.45);
            k.shake(0.14);
          }

          // Beat 3-5: Dual counter-rotating 3D cresting deployment curtain waves sweeping to full 800px
          const postT = t - 0.18;
          if (postT >= 0) {
            const waveU = clamp01(postT / 0.58);
            const waveR = rad * (0.14 + 0.84 * easeOutExpo(waveU));
            const waveH = (1.35 + 0.55 * beats.climax) * (1.0 - 0.35 * smoothstep(0.58, 1.2, postT)) * (1.0 - beats.aftermath);
            const crestOp = smoothstep(0, 0.04, postT) * (1.0 - beats.aftermath);

            for (let i = 0; i < d.crests.length; i += 1) {
              const cm = d.crests[i];
              if (!cm) continue;
              if (crestOp <= 0.01) {
                cm.setVisible(false);
                continue;
              }
              const isBlue = (i & 1) === 0;
              const baseAng = (i / d.crests.length) * TWO_PI;
              const spin = (isBlue ? 1.0 : -1.0) * (postT * 0.95);
              const ang = baseAng + spin;
              const rLag = isBlue ? waveR : waveR * 0.88;

              cm.setVisible(true);
              cm.setPos(ox0 + Math.sin(ang) * rLag, 0.04, oz0 + Math.cos(ang) * rLag);
              cm.setRot(0, ang, 0);
              cm.setScale(Math.max(1.2, rLag * 0.92), Math.max(0.12, waveH), Math.max(0.75, rLag * 0.24));
              cm.setOpacity(crestOp * (isBlue ? 0.92 : 0.84));
              cm.setDissolve(beats.aftermath);
              cm.setHdr(lerp(1.65, PAL.r.hdr, beats.climax));
              cm.setTime(t);
            }

            // Counter-rotating curl-flowmap deployment curtain discs (2-phase noise erosion in Beat 5)
            if (d.waveBlue) {
              const bOp = smoothstep(0, 0.05, postT) * (1.0 - beats.aftermath) * 0.72;
              d.waveBlue.setVisible(bOp > 0.01);
              d.waveBlue.setScale(waveR, 1, waveR);
              d.waveBlue.setOpacity(bOp);
              d.waveBlue.setDissolve(beats.aftermath);
              d.waveBlue.setHdr(lerp(1.45, PAL.r.hdr * 0.85, beats.climax));
              d.waveBlue.setTime(t);
            }
            if (d.waveGreen) {
              const gOp = smoothstep(0.03, 0.10, postT) * (1.0 - beats.aftermath) * 0.64;
              const gR = waveR * 0.92;
              d.waveGreen.setVisible(gOp > 0.01);
              d.waveGreen.setScale(gR, 1, gR);
              d.waveGreen.setOpacity(gOp);
              d.waveGreen.setDissolve(beats.aftermath);
              d.waveGreen.setHdr(lerp(1.4, PAL.r.hdr * 0.8, beats.climax));
              d.waveGreen.setTime(t);
            }
          } else {
            for (let i = 0; i < d.crests.length; i += 1) {
              if (d.crests[i]) d.crests[i].setVisible(false);
            }
            if (d.waveBlue) d.waveBlue.setVisible(false);
            if (d.waveGreen) d.waveGreen.setVisible(false);
          }

          // Beat 4-5: 16 (8 mobile) floating failover container pods riding waves -> orbital halos
          if (d.pods && d.podBars) {
            const podFold = 1.0 - beats.aftermath;
            const podAppear = smoothstep(0.18, 0.30, t);
            const settleU = smoothstep(0.55, 0.95, t);

            // Live Ops anchor for orbital halo
            let opsX = ox0;
            let opsZ = oz0;
            if (d.sid != null && k.ent(d.sid)) {
              k.socketPos(d.sid, 'feet', _vA);
              opsX = _vA.x;
              opsZ = _vA.z;
            }

            const allyList = d.allies;
            const allyLen = allyList ? allyList.length : 0;

            for (let i = 0; i < d.podCount; i += 1) {
              if (podAppear <= 0.01 || podFold <= 0.01) {
                d.pods.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.dark, 0);
                d.podBars.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.core, 0);
                continue;
              }
              const isBlue = (i & 1) === 0;
              const hVal = (((i + 1) * 2654435761 + d.podSeed) >>> 0) % 1000;
              const phase = (i / d.podCount) * TWO_PI + ((hVal / 1000) - 0.5) * 0.16;
              const tier = 0.25 + 0.70 * ((((i + 7) * 1597334677 + d.podSeed) >>> 0) % 1000) / 1000;

              // Wave-riding position
              const rideR = rad * (0.16 + 0.78 * easeOutExpo(clamp01((t - 0.18) / 0.52))) * (0.65 + 0.35 * tier);
              const rideAng = phase + (isBlue ? 1 : -1) * (t - 0.18) * 1.1;
              const rideX = ox0 + Math.cos(rideAng) * rideR;
              const rideZ = oz0 + Math.sin(rideAng) * rideR;

              // Settled orbital halo center (distributed across guarded allies if supplied, else dual blue/green halos around Ops + zone)
              let haloX = opsX;
              let haloZ = opsZ;
              let orbitR = 1.05 + (isBlue ? 0.0 : 0.22);
              if (allyLen > 0) {
                const aid = allyList[i % allyLen];
                if (aid != null && k.ent(aid)) {
                  k.socketPos(aid, 'feet', _vB);
                  haloX = _vB.x;
                  haloZ = _vB.z;
                }
              } else if (i >= (d.podCount >> 1)) {
                // Outer perimeter failover pods guarding the deployment zone
                haloX = ox0;
                haloZ = oz0;
                orbitR = rad * 0.55;
              }

              const orbAng = phase + (isBlue ? 1.85 : -1.85) * t;
              const tgtX = haloX + Math.cos(orbAng) * orbitR;
              const tgtZ = haloZ + Math.sin(orbAng) * orbitR;

              const px = lerp(rideX, tgtX, settleU);
              const pz = lerp(rideZ, tgtZ, settleU);
              const py = 0.85 + Math.sin(t * 3.6 + phase) * 0.18 + (1.0 - settleU) * 0.45;

              // Fold shut vertically during Beat 5 cooling aftermath
              const sx = 0.28 * podAppear * podFold;
              const sy = 0.20 * podAppear * (0.12 + 0.88 * podFold * podFold);
              const sz = 0.38 * podAppear * podFold;

              d.pods.setInstance(i, px, py, pz, 0, -orbAng, 0, sx, sy, sz, PAL.r.dark, 0.86);

              // Glowing blue / emerald-cyan status bar mounted on top of container pod
              const barS = 0.22 * podAppear * podFold;
              const barCol = (i % 4 === 0) ? PAL.r.core : (isBlue ? PAL.r.blue : PAL.r.green);
              const barHdr = (i % 4 === 0) ? PAL.r.hdr : 1.55;
              d.podBars.setInstance(i, px, py + sy * 0.65, pz, 0, 0, 0, barS, barS, barS, barCol, barHdr);
            }
          }
        },
      });

      return true;
    },
  },
};

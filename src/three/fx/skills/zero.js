/**
 * Zero (`zero`, the Security Ninja) — Three.js AAA 3D VFX Module.
 *
 * Topologies & 3-Value HDR Palettes (bloom threshold > 1.05):
 *  - AA (Basic Attack)  : Angular Cone              | #120C24 / #B084FF / #F2E6FF (2.2x)
 *  - Q  (Fork Process)  : Spline Tendrils           | #0E0A1F / #B084FF / #E0CCFF (2.5x)
 *  - W  (Context Switch): Fault-Line Rupture        | #140F2E / #8A6CFF / #D6F0FF (2.6x)
 *  - E  (Brute Force)   : Flocking Swarm            | #1B0D33 / #D0A2FF / #FFFFFF (2.7x)
 *  - R  (Zero-Day)      : Gravitational Singularity | #1A061A / #FF3E5A / #FFFFFF (3.3x)
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInQuad,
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
const DEG38 = (38 * Math.PI) / 180;
const DEG42 = (42 * Math.PI) / 180;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark <= 0.35 / Mid <= 0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: { dark: '#120C24', mid: '#B084FF', hot: '#F2E6FF', hexMid: 0xb084ff, hexHot: 0xf2e6ff, hexDark: 0x120c24 },
  q:  { dark: '#0E0A1F', mid: '#B084FF', hot: '#E0CCFF', hexMid: 0xb084ff, hexHot: 0xe0ccff, hexDark: 0x0e0a1f },
  w:  { dark: '#140F2E', mid: '#8A6CFF', hot: '#D6F0FF', hexMid: 0x8a6cff, hexHot: 0xd6f0ff, hexDark: 0x140f2e },
  e:  { dark: '#1B0D33', mid: '#D0A2FF', hot: '#FFFFFF', hexMid: 0xd0a2ff, hexHot: 0xffffff, hexDark: 0x1b0d33 },
  r:  { dark: '#1A061A', mid: '#FF3E5A', hot: '#FFFFFF', hexMid: 0xff3e5a, hexHot: 0xffffff, hexDark: 0x1a061a },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Buffers & Bounded State Tracking
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vImp = new THREE.Vector3();

const _orig = { x: 0, y: 0, z: 0 };
const _targ = { x: 0, y: 0, z: 0 };
const _lOpts = { seed: 1, jitter: 0.25, widthStart: 0.14, widthEnd: 0.04, archY: 0 };
const _impOpts = {
  worldPos: _vImp,
  dur: 0.3,
  washA: '#1A061A',
  washB: '#FF3E5A',
  shockwave: 0,
  shockDur: 0.3,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.065,
  impactMode: 1,
  impactAngle: -0.72,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

const MAX_TRACKED = 12;
const atkParity = new Map();
const activeShadows = new Map();
const activeUlts = new Map();

function trimMap(map) {
  if (map.size <= MAX_TRACKED) return;
  const firstKey = map.keys().next().value;
  if (firstKey !== undefined) map.delete(firstKey);
}

function resetImpOpts(wx, wy, wz) {
  _vImp.set(wx, wy, wz);
  _impOpts.worldPos = _vImp;
  _impOpts.dur = 0.28;
  _impOpts.washA = PAL.w.dark;
  _impOpts.washB = PAL.w.mid;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.3;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.065;
  _impOpts.impactMode = 1;
  _impOpts.impactAngle = -0.72;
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

function setLOpts(seed, jitter, widthStart, widthEnd, archY) {
  _lOpts.seed = seed | 0;
  _lOpts.jitter = jitter;
  _lOpts.widthStart = widthStart;
  _lOpts.widthEnd = widthEnd;
  _lOpts.archY = archY;
  return _lOpts;
}

function hash01(seed, idx) {
  let s = ((seed | 0) ^ Math.imul((idx + 1) | 0, 374761393)) | 0;
  s = Math.imul(s ^ (s >>> 13), 1274126177) | 0;
  return (((s ^ (s >>> 16)) >>> 0) % 1000000) / 1000000;
}

function hasVulnTag(k, id) {
  if (id == null) return false;
  const tags = k.kitTags(id);
  if (tags && (tags.vuln || tags.mark === 'vuln')) return true;
  const e = k.ent(id);
  if (e && e.buffs) {
    const s = String(e.buffs);
    return s.includes('vuln');
  }
  return false;
}

// ===========================================================================
// AA — Basic Attack (Melee 125 px / 1.25 u) | Topology: Angular Cone
// Twin-dagger violet-black hex-address cross-slashes from hand_r / hand_l
// ===========================================================================
const atk = {
  upgraded: true,
  topology: 'Angular Cone',

  fire(k, a, fromPos, toPos) {
    const sid = a && a.f;
    const parity = ((atkParity.get(sid) || 0) + 1) & 1;
    if (sid != null) {
      atkParity.set(sid, parity);
      trimMap(atkParity);
    }

    const leadSocket = parity ? 'hand_r' : 'hand_l';
    const offSocket = parity ? 'hand_l' : 'hand_r';
    k.socketPos(sid, leadSocket, _v0);
    k.socketPos(sid, offSocket, _v1);

    const fx = fin(_v0.x) ? _v0.x : fromPos.x;
    const fy = fin(_v0.y) ? _v0.y : Math.max(0.65, fromPos.y);
    const fz = fin(_v0.z) ? _v0.z : fromPos.z;
    const ox = fin(_v1.x) ? _v1.x : fx;
    const oy = fin(_v1.y) ? _v1.y : fy;
    const oz = fin(_v1.z) ? _v1.z : fz;

    const tx = toPos.x;
    const ty = Math.max(0.55, toPos.y);
    const tz = toPos.z;

    const dx = tx - fx;
    const dz = tz - fz;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 0;
    const dirZ = dist > 1e-4 ? dz / dist : 1;
    const yawZ = Math.atan2(dirX, dirZ);
    const yawX = Math.atan2(dirZ, dirX);
    const reach = Math.min(1.35, Math.max(0.85, dist > 0.1 ? dist : 1.25));
    const handSign = parity ? 1 : -1;

    // Beat 1 anticipation wrist flick + violet Fresnel rim
    k.recoil(sid, 'atk', 0.42);
    k.pulseRim(sid, PAL.aa.hexMid, 0.9, 0.16);

    const mx = fx + dirX * reach * 0.48;
    const my = lerp(fy, ty, 0.5);
    const mz = fz + dirZ * reach * 0.48;

    k.spawnEffect({
      dur: 0.28,
      buildupEnd: 0.035,
      telegraphEnd: 0.035,
      holdStart: 0.022,
      holdEnd: 0.035,
      climaxEnd: 0.11,
      sustainEnd: 0.16,
      hdrPeak: 2.2,
      onInit(ctx) {
        const d = ctx.data;
        // Dark hex-data angular cone backing (normal blending keeps crisp silhouette with bloom OFF)
        d.cone = ctx.mesh('solid', 'coneWedge', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.hot,
          fresnelPower: 2.6,
          hdrBoost: 1.05,
          additive: false,
          depthWrite: false,
        });
        // Primary dagger arc (+38 deg)
        d.slashA = ctx.mesh('ribbon', 'arcRibbon', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.hot,
          scrollSpeed: 5.5,
          hdrBoost: 2.2,
          additive: true,
        });
        // Alternating cross-dagger arc (-38 deg)
        d.slashB = ctx.mesh('ribbon', 'arcRibbon', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.hot,
          scrollSpeed: -6.0,
          hdrBoost: 2.0,
          additive: true,
        });
        // Prime gleam streak from lead hand socket
        d.prime = ctx.mesh('ribbon', 'arcRibbon', {
          dark: PAL.aa.dark,
          mid: PAL.aa.dark,
          core: PAL.aa.mid,
          scrollSpeed: 3.0,
          hdrBoost: 0.9,
          additive: false,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const wind = clamp01(t / 0.035);
        const sweepA = easeOutExpo(remap(t, 0.035, 0.145));
        const sweepB = easeOutExpo(remap(t, 0.055, 0.165));
        const closeFade = 1.0 - smoothstep(0.155, 0.28, t);
        const dissolve = smoothstep(0.15, 0.28, t);

        if (d.prime) {
          const pVis = pulseEnvelope(t, 0.0, 0.018, 0.035, 0.07);
          d.prime
            .setPos(fx, fy, fz)
            .setRot(DEG38 * handSign, -yawX - 1.2 + wind * 0.4 * handSign, 0.2 * handSign)
            .setScale(0.35 + wind * 0.28, 0.55, 0.35 + wind * 0.28)
            .setOpacity(pVis * 0.85)
            .setDissolve(smoothstep(0.035, 0.07, t))
            .setTime(t);
        }

        if (d.cone) {
          const cOp = pulseEnvelope(t, 0.03, 0.055, 0.11, 0.24) * 0.72;
          const sc = reach * (0.55 + 0.52 * sweepA);
          d.cone
            .setPos(fx, my - 0.1, fz)
            .setRot(0.08 * handSign, yawZ, DEG38 * 0.45 * handSign)
            .setScale(sc * 0.95, 0.65, sc)
            .setOpacity(cOp)
            .setDissolve(dissolve)
            .setTime(t);
        }

        if (d.slashA) {
          const aOp = pulseEnvelope(t, 0.032, 0.05, 0.11, 0.26) * closeFade;
          const rotSweep = -yawX - 1.9 + sweepA * 1.65 * handSign;
          d.slashA
            .setPos(mx, my + 0.06, mz)
            .setRot(DEG38 * handSign, rotSweep, 0.35 * handSign)
            .setScale(reach * (0.62 + 0.32 * sweepA), 0.72, reach * (0.62 + 0.32 * sweepA))
            .setOpacity(aOp)
            .setDissolve(dissolve)
            .setHdr(lerp(1.4, 2.2, beats.climax))
            .setTime(t);
        }

        if (d.slashB) {
          const bOp = pulseEnvelope(t, 0.052, 0.075, 0.135, 0.28) * closeFade;
          const rotSweep = -yawX - 1.85 - sweepB * 1.55 * handSign;
          d.slashB
            .setPos(lerp(ox, tx, 0.55), lerp(oy, ty, 0.55) - 0.04, lerp(oz, tz, 0.55))
            .setRot(-DEG38 * handSign, rotSweep, -0.35 * handSign)
            .setScale(reach * (0.56 + 0.30 * sweepB), 0.64, reach * (0.56 + 0.30 * sweepB))
            .setOpacity(bOp * 0.92)
            .setDissolve(smoothstep(0.16, 0.28, t))
            .setHdr(lerp(1.3, 2.1, beats.climax))
            .setTime(t);
        }
      },
    });
  },

  hit(k, _a, hitPos) {
    const hx = hitPos.x;
    const hy = Math.max(0.55, hitPos.y);
    const hz = hitPos.z;

    k.lightWorld(hx, hy + 0.2, hz, PAL.aa.hexMid, 3.8, 0.12);

    k.spawnEffect({
      dur: 0.38,
      buildupEnd: 0.015,
      holdStart: 0.01,
      holdEnd: 0.02,
      climaxEnd: 0.09,
      sustainEnd: 0.18,
      hdrPeak: 2.2,
      onInit(ctx) {
        const d = ctx.data;
        // Crisp violet-white hex data-tear impact flash
        d.tear = ctx.mesh('sigil', 'plane', {
          style: 5,
          core: PAL.aa.hot,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          spinDir: 1.5,
          additive: true,
        });
        // 6 seeded black-violet bit flakes drifting upward (negative gravity = +1.5 lift)
        d.bits = ctx.burstInstanced('shard', {
          origin: setOrig(hx, hy, hz),
          count: 6,
          delay: 0.01,
          life: 0.35,
          drag: 2.6,
          gravity: -1.5,
          floorClamp: false,
          speedMin: 1.4,
          speedMax: 3.4,
          upMin: 0.6,
          upMax: 1.8,
          scaleMin: 0.12,
          scaleMax: 0.22,
          aspectX: 0.9,
          aspectY: 0.65,
          aspectZ: 0.32,
          colorA: PAL.aa.hot,
          colorB: PAL.aa.dark,
          hdr: 1.65,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.tear) {
          const op = pulseEnvelope(t, 0.0, 0.02, 0.06, 0.22);
          const sc = 0.55 + easeOutExpo(remap(t, 0.0, 0.12)) * 0.75;
          d.tear.mesh.position.set(hx, hy, hz);
          d.tear.mesh.lookAt(ctx.cameraPos);
          d.tear.mesh.rotateZ(0.785);
          d.tear.setScale(sc, sc, 1);
          d.tear.setOpacity(op * (0.9 + 0.5 * beats.climax));
          d.tear.setTime(t * 2.4);
        }
      },
    });
  },
};

// ===========================================================================
// Q — Fork Process (`shadow`, place) | Topology: Spline Tendrils
// Ink-black floor spline tendrils -> 55ms snap -> hollow wireframe shadow clone
// ===========================================================================
function spawnShadowDecompile(k, wx, wz) {
  k.spawnEffect({
    dur: 0.45,
    buildupEnd: 0.04,
    holdStart: 0.04,
    holdEnd: 0.08,
    climaxEnd: 0.15,
    sustainEnd: 0.22,
    hdrPeak: 1.8,
    onInit(ctx) {
      const d = ctx.data;
      d.frame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.hot,
        fresnelPower: 2.0,
        hdrBoost: 1.35,
        additive: true,
      });
      d.shards = ctx.burstInstanced('shard', {
        origin: setOrig(wx, 0.65, wz),
        count: k.lite ? 6 : 10,
        life: 0.42,
        drag: 2.8,
        gravity: -1.4,
        speedMin: 0.8,
        speedMax: 2.2,
        upMin: 0.5,
        upMax: 1.6,
        scaleMin: 0.1,
        scaleMax: 0.18,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.25,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / 0.45);
      if (d.frame) {
        d.frame
          .setPos(wx, 0.04, wz)
          .setRot(0, u * 1.4, 0)
          .setScale(0.62 * (1.0 - u * 0.25), Math.max(0.05, 1.38 * (1.0 - easeInQuad(u))), 0.56 * (1.0 - u * 0.25))
          .setOpacity(1.0 - u)
          .setDissolve(u)
          .setTime(t);
      }
    },
  });
}

function spawnForkProcess(k, m, txSim, tySim) {
  const sid = m.sid;
  const prev = sid != null ? activeShadows.get(sid) : null;
  if (prev && prev.handle && prev.handle.isAlive()) {
    prev.handle.stop();
  }

  k.socketPos(sid, 'feet', _v0);
  const meSim = k.me(m);
  const ox = fin(_v0.x) && (_v0.x !== 0 || _v0.z !== 0) ? _v0.x : meSim.x * S;
  const oz = fin(_v0.z) && (_v0.x !== 0 || _v0.z !== 0) ? _v0.z : meSim.y * S;
  const tx = txSim * S;
  const tz = tySim * S;

  const dx = tx - ox;
  const dz = tz - oz;
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 1e-4 ? dx / dist : 0;
  const dirZ = dist > 1e-4 ? dz / dist : 1;
  const perpX = -dirZ;
  const perpZ = dirX;
  const faceYaw = Math.atan2(-dirX, -dirZ);

  const lifeSec = Math.max(1.2, Math.min(6.5, (fin(m.ms) && m.ms > 0 ? m.ms : 6000) / 1000));
  const sustainEnd = Math.max(0.35, lifeSec - 0.45);
  const tendrilSpread = Math.min(0.85, Math.max(0.28, dist * 0.16));

  // Beat 1 anticipation hand_l downward slash + Fresnel rim
  k.recoil(sid, 'q', 0.45);
  k.pulseRim(sid, PAL.q.hexMid, 1.2, 0.25);

  const shRec = { handle: null, x: txSim, y: tySim };

  const handle = k.spawnEffect({
    dur: lifeSec,
    buildupEnd: 0.04,
    telegraphEnd: 0.095,
    holdStart: 0.095,
    holdEnd: 0.15, // exact 55ms thread-split snap hold
    climaxEnd: 0.24,
    sustainEnd,
    hdrPeak: 2.5,
    onInit(ctx) {
      const d = ctx.data;
      d.prevT = -0.01;
      d.baseSeed = (ctx.rng() * 9999) | 0;

      // Beat 1: ink-black fork() sigil around caster feet
      d.castSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL.q.hot,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        spinDir: -1.4,
        additive: true,
      });

      // Beat 2: 3 progressive floor spline tendrils (2 on mobile/lite to preserve pool headroom)
      d.tCenter = ctx.lightning({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.hot,
        scrollSpeed: 5.0,
        hdrBoost: 1.5,
        additive: true,
      });
      d.tLeft = ctx.lightning({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.dark,
        scrollSpeed: 4.2,
        hdrBoost: 0.95,
        additive: false,
      });
      d.tRight = k.lite ? null : ctx.lightning({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.hot,
        scrollSpeed: 4.6,
        hdrBoost: 1.25,
        additive: true,
      });

      // Beat 3: vertical wireframe crystallization flash pillar
      d.crystalBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.hot,
        scrollSpeed: 6.5,
        contactWidth: 0.5,
        hdrBoost: 2.5,
        additive: true,
      });

      // Beat 4: hollow wireframe shadow process clone (dark inner void + crisp wireframe lattice + depth floor rim)
      d.voidBody = ctx.mesh('dome', 'energyDome', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.q.hot,
        fresnelPower: 2.6,
        contactWidth: 0.55,
        hdrBoost: 1.0,
        additive: false,
      });
      d.wireFrame = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.hot,
        fresnelPower: 1.85,
        contactWidth: 0.55,
        hdrBoost: 1.45,
        additive: true,
      });
      d.floorRim = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.q.mid,
        hot: PAL.q.hot,
        swirlTwist: 1.8,
        spinSpeed: 1.2,
        radialSpeed: 0.25,
        serration: 0.2,
        hdrBoost: 1.15,
        additive: false,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const sx = t < 0.16 ? tx : shRec.x * S;
      const sz = t < 0.16 ? tz : shRec.y * S;
      const stepSeed = d.baseSeed + Math.floor(t * 24);

      // One-shot crystallization climax light at exact t = 0.15 (end of 55ms hold)
      if (dt > 0 && d.prevT < 0.15 && t >= 0.15) {
        k.lightWorld(sx, 1.15, sz, PAL.q.hexHot, 5.5, 0.28);
      }
      d.prevT = t;

      // Beat 1: caster feet fork() crack
      if (d.castSigil) {
        const sOp = pulseEnvelope(t, 0.0, 0.02, 0.06, 0.22);
        const sSc = 0.9 + easeOutQuad(remap(t, 0.0, 0.12)) * 0.75;
        d.castSigil
          .setPos(ox, 0.05, oz)
          .setRot(-HALF_PI, 0, t * 2.2)
          .setScale(sSc, sSc, 1)
          .setOpacity(sOp)
          .setTime(t);
      }

      // Beat 2-3: progressive floor tendrils (0.04..0.095), taut 55ms hold (0.095..0.15), then floor tether
      const raceU = easeOutCubic(remap(t, 0.025, 0.095));
      const holdTaut = beats.holdDip;
      const liveCaster = sid != null ? k.ent(sid) : null;
      const tetherOx = (t >= 0.18 && liveCaster && fin(liveCaster.x, liveCaster.y)) ? liveCaster.x * S : ox;
      const tetherOz = (t >= 0.18 && liveCaster && fin(liveCaster.x, liveCaster.y)) ? liveCaster.y * S : oz;

      if (d.tCenter) {
        const endX = lerp(ox, sx, raceU);
        const endZ = lerp(oz, sz, raceU);
        if (t < 0.15) {
          _v0.set(ox, 0.08, oz);
          _v1.set(endX, 0.08, endZ);
          d.tCenter
            .update(_v0, _v1, setLOpts(stepSeed, 0.22 * (1.0 - 0.65 * holdTaut), 0.16, 0.07, 0.06))
            .setOpacity(0.95)
            .setHdr(lerp(1.3, 0.45, holdTaut))
            .setTime(t);
        } else {
          // Beat 4-5: faint floor-hugging memory thread from Zero back to shadow
          const threadFade = (1.0 - beats.aftermath) * (0.28 + 0.12 * Math.sin(t * 7.0));
          _v0.set(tetherOx, 0.07, tetherOz);
          _v1.set(sx, 0.07, sz);
          d.tCenter
            .update(_v0, _v1, setLOpts(d.baseSeed + Math.floor(t * 10), 0.09, 0.07, 0.05, 0.02))
            .setOpacity(threadFade)
            .setHdr(0.95)
            .setTime(t);
        }
      }

      const flankOp = pulseEnvelope(t, 0.03, 0.07, 0.16, 0.42) * (1.0 - beats.aftermath);
      if (d.tLeft) {
        if (flankOp > 0.01) {
          const bend = Math.sin(raceU * Math.PI) * tendrilSpread * (1.0 - 0.55 * holdTaut);
          _v0.set(ox, 0.06, oz);
          _v1.set(lerp(ox, sx, raceU) + perpX * bend * 0.35, 0.06, lerp(oz, sz, raceU) + perpZ * bend * 0.35);
          d.tLeft
            .update(_v0, _v1, setLOpts(stepSeed + 17, 0.34 * (1.0 - 0.5 * holdTaut), 0.19, 0.06, 0.03))
            .setOpacity(flankOp * 0.92)
            .setTime(t);
        } else {
          d.tLeft.setVisible(false);
        }
      }
      if (d.tRight) {
        if (flankOp > 0.01) {
          const bend = -Math.sin(raceU * Math.PI) * tendrilSpread * (1.0 - 0.55 * holdTaut);
          _v0.set(ox, 0.06, oz);
          _v1.set(lerp(ox, sx, raceU) + perpX * bend * 0.35, 0.06, lerp(oz, sz, raceU) + perpZ * bend * 0.35);
          d.tRight
            .update(_v0, _v1, setLOpts(stepSeed + 41, 0.30 * (1.0 - 0.5 * holdTaut), 0.14, 0.05, 0.04))
            .setOpacity(flankOp * 0.85)
            .setHdr(lerp(1.2, 2.2, beats.climax))
            .setTime(t);
        } else {
          d.tRight.setVisible(false);
        }
      }

      // Beat 3: vertical wireframe crystallization snap flash
      if (d.crystalBeam) {
        const bOp = pulseEnvelope(t, 0.145, 0.165, 0.21, 0.36);
        const bProg = easeOutExpo(remap(t, 0.148, 0.22));
        d.crystalBeam
          .setPos(sx, 0.04, sz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(0.42 * (1.0 - bProg * 0.35), 0.42 * (1.0 - bProg * 0.35), 2.15 * bProg + 0.15)
          .setProgress(bProg)
          .setOpacity(bOp)
          .setDissolve(smoothstep(0.22, 0.36, t))
          .setHdr(lerp(1.4, 2.5, beats.climax))
          .setTime(t);
      }

      // Beat 4-5: hollow wireframe shadow process clone
      const cloneIn = easeOutExpo(remap(t, 0.15, 0.24));
      const cloneOp = t < 0.15 ? 0 : cloneIn * (1.0 - beats.aftermath);
      const bobY = 0.05 + Math.sin(t * 3.4) * 0.03;
      const decompileH = 1.0 - easeInQuad(beats.aftermath) * 0.45;
      const curYaw = (liveCaster && fin(liveCaster.x, liveCaster.y))
        ? Math.atan2(liveCaster.x * S - sx, liveCaster.y * S - sz)
        : faceYaw;

      if (d.voidBody) {
        d.voidBody
          .setPos(sx, bobY, sz)
          .setRot(0, curYaw, 0)
          .setScale(0.42, 1.18 * cloneIn * decompileH, 0.38)
          .setOpacity(cloneOp * 0.88)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(0.95, 2.1, beats.climax))
          .setTime(t);
      }
      if (d.wireFrame) {
        d.wireFrame
          .setPos(sx, bobY, sz)
          .setRot(0, curYaw + Math.sin(t * 1.8) * 0.08, 0)
          .setScale(0.56, 1.38 * cloneIn * decompileH, 0.50)
          .setOpacity(cloneOp * (0.78 + 0.22 * beats.climax))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.15, 2.5, beats.climax))
          .setTime(t);
      }
      if (d.floorRim) {
        const rimOp = t < 0.08 ? smoothstep(0.04, 0.08, t) * 0.45 : (0.78 * (1.0 - beats.aftermath));
        const rimSc = t < 0.15 ? lerp(0.45, 0.92, holdTaut) : 0.92 * (1.0 - beats.aftermath * 0.35);
        d.floorRim
          .setPos(sx, 0.04, sz)
          .setScale(rimSc, 1, rimSc)
          .setOpacity(rimOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.0, 2.2, beats.climax))
          .setTime(t);
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeShadows.get(sid);
        if (cur && cur.handle === handle) activeShadows.delete(sid);
      }
    },
  });

  shRec.handle = handle;
  if (sid != null && handle) {
    activeShadows.set(sid, shRec);
    trimMap(activeShadows);
  }
}

const q = {
  upgraded: true,
  topology: 'Spline Tendrils',

  cast(k, m) {
    if (!m) return false;
    if (m.k === 'shadowEnd') {
      const rec = m.sid != null ? activeShadows.get(m.sid) : null;
      if (rec) {
        if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
        spawnShadowDecompile(k, rec.x * S, rec.y * S);
        activeShadows.delete(m.sid);
      }
      return false;
    }
    const p = k.at(m);
    if (fin(p.x, p.y)) {
      spawnForkProcess(k, m, p.x, p.y);
    }
    return false;
  },

  land(k, m, x, y) {
    if (fin(x, y)) {
      spawnForkProcess(k, m, x, y);
    }
  },
};

// ===========================================================================
// W — Context Switch (`shadow`, swap) | Topology: Fault-Line Rupture
// Jagged memory-address shear line + shattered silhouette husk + 0.9s stealth veil
// ===========================================================================
const w = {
  upgraded: true,
  topology: 'Fault-Line Rupture',

  cast(k, m) {
    if (!m) return false;
    const sid = m.sid;

    // Graceful stealth buff visual refresh if W buff fires standalone
    if (m.k === 'buff') {
      const p = k.me(m);
      if (fin(p.x, p.y)) {
        k.pulseRim(sid, PAL.w.hexMid, 1.1, 0.35);
      }
      return true;
    }

    const has0 = fin(m.x0, m.y0);
    const has1 = fin(m.x1, m.y1);
    if (!has0 && !has1) return true; // zero-error no-op when no shadow exists

    const me = k.me(m);
    const x0Sim = has0 ? m.x0 : me.x;
    const y0Sim = has0 ? m.y0 : me.y;
    const x1Sim = has1 ? m.x1 : (fin(m.x, m.y) ? m.x : x0Sim);
    const y1Sim = has1 ? m.y1 : (fin(m.x, m.y) ? m.y : y0Sim);

    const x0 = x0Sim * S;
    const z0 = y0Sim * S;
    const x1 = x1Sim * S;
    const z1 = y1Sim * S;

    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    const yawZ = dist > 1e-4 ? Math.atan2(dx, dz) : 0;
    const faultLen = Math.max(0.65, dist);

    // Update tracked shadow location (shadow relocated to vacated x0, y0)
    if (sid != null) {
      const shRec = activeShadows.get(sid);
      if (shRec) {
        shRec.x = x0Sim;
        shRec.y = y0Sim;
      }
    }

    // Beat 1 anticipation register-dump pose
    k.recoil(sid, 'w', 0.38);
    k.pulseRim(sid, PAL.w.hexMid, 1.35, 0.28);

    const shardCount = k.lite ? 10 : 18;
    const wispCount = k.lite ? 5 : 9;

    k.spawnEffect({
      dur: 1.5,
      buildupEnd: 0.035,
      telegraphEnd: 0.05,
      holdStart: 0.035,
      holdEnd: 0.085, // exact 50ms register-dump glitch hold
      climaxEnd: 0.16,
      sustainEnd: 0.9, // 900ms stealth veil; 900-1500ms MS wisp cooling tail
      hdrPeak: 2.6,
      onInit(ctx) {
        const d = ctx.data;
        d.prevT = -0.01;
        d.baseSeed = (ctx.rng() * 9999) | 0;

        // Beat 2-5: jagged erupted memory-address fault-line slab between (x0,z0) and (x1,z1)
        d.fault = ctx.mesh('solid', 'faultSlab', {
          dark: PAL.w.dark,
          mid: PAL.w.mid,
          core: PAL.w.hot,
          fresnelPower: 2.0,
          contactWidth: 0.55,
          hdrBoost: 1.65,
          additive: false,
          depthWrite: false,
        });

        // Jagged shear rift lightning seam tracing exact swap corridor
        d.riftArc = ctx.lightning({
          dark: PAL.w.dark,
          mid: PAL.w.mid,
          core: PAL.w.hot,
          scrollSpeed: 6.2,
          hdrBoost: 2.6,
          additive: true,
        });

        // Beat 4: shattered dark wireframe silhouette husk left at vacated position (x0, z0)
        d.husk = ctx.mesh('solid', 'cageFrame', {
          dark: PAL.w.dark,
          mid: PAL.w.mid,
          core: PAL.w.hot,
          fresnelPower: 2.1,
          contactWidth: 0.45,
          hdrBoost: 1.5,
          additive: false,
          depthWrite: false,
        });

        // 18 instanced memory-page shards exploding from the vacated husk
        d.shards = ctx.burstInstanced('shard', {
          origin: setOrig(x0, 0.72, z0),
          count: shardCount,
          delay: 0.085,
          life: 0.82,
          drag: 2.4,
          gravity: 5.5,
          floorClamp: true,
          spreadRadius: 0.28,
          speedMin: 1.6,
          speedMax: 4.4,
          upMin: 1.1,
          upMax: 3.2,
          scaleMin: 0.14,
          scaleMax: 0.28,
          aspectX: 1.2,
          aspectY: 0.72,
          aspectZ: 0.22,
          colorA: PAL.w.hot,
          colorB: PAL.w.dark,
          hdr: 1.85,
        });

        // Beat 4: 900ms translucent #140F2E stealth smoke veil with DEPTH_FADE_GLSL soft seam
        d.veil = ctx.mesh('smoke', 'plane', {
          shadow: PAL.w.dark,
          lit: PAL.w.mid,
          softRange: 0.85,
          additive: false,
        });

        // Destination floor contact seam
        d.dstRing = ctx.mesh('vortex', 'polarRing', {
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          inner: PAL.w.mid,
          hot: PAL.w.hot,
          swirlTwist: 2.0,
          spinSpeed: 2.2,
          radialSpeed: 0.5,
          serration: 0.24,
          hdrBoost: 1.35,
          additive: false,
        });

        // Subtle #8A6CFF speed wisps trailing Zero during 1500ms +25% MS buff
        d.wisps = ctx.swarmInstanced('glint', {
          mode: 'custom',
          count: wispCount,
          origin: setOrig(x1, 0.45, z1),
          life: 1.5,
          colorA: PAL.w.mid,
          colorB: PAL.w.hot,
          hdr: 1.25,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const stepSeed = d.baseSeed + Math.floor(t * 24);

        // Beat 3 climax optical pulse at exact end of 50ms register-dump glitch hold (t = 0.085)
        if (dt > 0 && d.prevT < 0.085 && t >= 0.085) {
          resetImpOpts(x1, 0.85, z1);
          _impOpts.dur = 0.22;
          _impOpts.washA = PAL.w.mid;
          _impOpts.washB = PAL.w.hot;
          _impOpts.shockwave = 0.22;
          _impOpts.shockDur = 0.24;
          _impOpts.flash = 0.34;
          _impOpts.colorWash = 0.16;
          _impOpts.chroma = 0.018;
          k.impactPost(_impOpts);
          k.lightWorld(x1, 1.15, z1, PAL.w.hexHot, 6.0, 0.26);
          k.lightWorld(x0, 0.9, z0, PAL.w.hexMid, 3.5, 0.2);
        }
        d.prevT = t;

        // Track Zero's live world position for the stealth veil + MS wisps (deterministic fallback to x1, z1)
        const liveZero = sid != null ? k.ent(sid) : null;
        const zx = (t >= 0.085 && liveZero && fin(liveZero.x, liveZero.y)) ? liveZero.x * S : x1;
        const zz = (t >= 0.085 && liveZero && fin(liveZero.x, liveZero.y)) ? liveZero.y * S : z1;

        // Jagged fault-line rupture spanning (x0, z0) <-> (x1, z1), zipping shut 450..900ms
        const faultOpen = easeOutExpo(remap(t, 0.025, 0.085));
        const faultZip = smoothstep(0.45, 0.9, t);
        const faultVis = (1.0 - faultZip) * smoothstep(0.015, 0.04, t);
        const curLen = faultLen * Math.max(0.02, faultOpen * (1.0 - faultZip * 0.85));
        const trimFrac = faultZip * 0.425;
        const fxStart = lerp(x0, x1, trimFrac);
        const fzStart = lerp(z0, z1, trimFrac);

        if (d.fault) {
          d.fault
            .setPos(fxStart, 0.04, fzStart)
            .setRot(0, yawZ, 0)
            .setScale(0.95 * (1.0 - faultZip * 0.65), 0.72 * (1.0 - 0.5 * beats.holdDip) * (1.0 - faultZip * 0.6), curLen)
            .setOpacity(faultVis * 0.92)
            .setDissolve(faultZip)
            .setHdr(lerp(1.2, 2.6, beats.climax))
            .setTime(t);
        }

        if (d.riftArc) {
          if (faultVis > 0.02) {
            const fxEnd = lerp(x0, x1, 1.0 - trimFrac);
            const fzEnd = lerp(z0, z1, 1.0 - trimFrac);
            _v0.set(fxStart, 0.24, fzStart);
            _v1.set(fxEnd, 0.24, fzEnd);
            d.riftArc
              .update(_v0, _v1, setLOpts(stepSeed, 0.32 * (1.0 - 0.6 * beats.holdDip), 0.18, 0.14, 0.08))
              .setOpacity(faultVis * (0.65 + 0.35 * beats.climax))
              .setDissolve(faultZip)
              .setHdr(lerp(1.3, 2.6, beats.climax))
              .setTime(t);
          } else {
            d.riftArc.setVisible(false);
          }
        }

        // Shattered wireframe silhouette husk left behind at (x0, z0)
        if (d.husk) {
          const huskPop = smoothstep(0.06, 0.09, t);
          const huskErode = smoothstep(0.18, 0.72, t);
          const expand = 1.0 + huskErode * 0.32;
          d.husk
            .setPos(x0, 0.04 + huskErode * 0.08, z0)
            .setRot(huskErode * 0.16, yawZ + huskErode * 0.4, -huskErode * 0.12)
            .setScale(0.58 * expand, 1.35 * (1.0 - huskErode * 0.25), 0.52 * expand)
            .setOpacity(huskPop * (1.0 - huskErode) * 0.92)
            .setDissolve(huskErode)
            .setHdr(lerp(1.1, 2.6, beats.climax))
            .setTime(t);
        }

        // 900ms translucent #140F2E stealth smoke veil around Zero
        if (d.veil) {
          const veilOp = pulseEnvelope(t, 0.08, 0.12, 0.68, 0.92);
          const veilSc = 1.65 + easeOutQuad(remap(t, 0.085, 0.9)) * 0.65;
          d.veil.mesh.position.set(zx, 0.85, zz);
          d.veil.mesh.lookAt(ctx.cameraPos);
          d.veil.setScale(veilSc, veilSc, 1);
          d.veil.setOpacity(veilOp * 0.78);
          d.veil.setDissolve(smoothstep(0.62, 0.92, t));
        }

        // Destination floor contact seam
        if (d.dstRing) {
          const rOp = pulseEnvelope(t, 0.075, 0.10, 0.32, 0.75);
          const rSc = 0.6 + easeOutExpo(remap(t, 0.085, 0.25)) * 0.85;
          d.dstRing
            .setPos(x1, 0.04, z1)
            .setScale(rSc, 1, rSc)
            .setOpacity(rOp * 0.88)
            .setDissolve(smoothstep(0.38, 0.75, t))
            .setHdr(lerp(1.1, 2.5, beats.climax))
            .setTime(t);
        }

        // Subtle #8A6CFF speed wisps trailing Zero for the full 1500ms +25% MS buff
        if (d.wisps) {
          const wEnv = pulseEnvelope(t, 0.085, 0.15, 1.15, 1.5);
          const cnt = d.wisps.count;
          for (let i = 0; i < cnt; i += 1) {
            const frac = i / Math.max(1, cnt);
            const ang = frac * TWO_PI + t * 4.2;
            const rad = 0.42 + 0.28 * Math.sin(t * 5.0 + i * 1.7);
            const lift = ((t * 1.1 + frac) % 1.0) * 1.15;
            const scl = wEnv * 0.16 * Math.sin(((t * 1.1 + frac) % 1.0) * Math.PI);
            d.wisps.setInstance(
              i,
              zx + Math.cos(ang) * rad,
              0.12 + lift,
              zz + Math.sin(ang) * rad,
              0, 0, 0,
              scl, scl, scl,
              (i & 1) ? PAL.w.hexMid : PAL.w.hexHot,
              (i & 1) ? 0.95 : 1.25,
            );
          }
        }
      },
    });

    return true;
  },
};

// ===========================================================================
// E — Brute Force (`circle`, alsoAtShadow) | Topology: Flocking Swarm
// Synchronized twin cyclones of 48 orbiting razor keygen blade-shards (24/origin)
// + crimson-violet Vuln security-breach lock sigil on hit champions (4000ms)
// ===========================================================================
function spawnVulnLockSigil(k, tid) {
  if (tid == null) return;
  k.socketPos(tid, 'head', _v0);
  const hx0 = _v0.x;
  const hy0 = Math.max(1.5, _v0.y + 0.52);
  const hz0 = _v0.z;

  k.spawnEffect({
    dur: 4.0,
    buildupEnd: 0.06,
    holdStart: 0.04,
    holdEnd: 0.08,
    climaxEnd: 0.18,
    sustainEnd: 3.55,
    hdrPeak: 2.2,
    onInit(ctx) {
      const d = ctx.data;
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        core: PAL.r.hot,
        primary: PAL.r.mid,
        secondary: PAL.e.mid,
        spinDir: 1.25,
        additive: true,
      });
      d.lockBox = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.e.dark,
        mid: PAL.r.mid,
        core: PAL.r.hot,
        fresnelPower: 2.0,
        hdrBoost: 1.45,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const e = k.ent(tid);
      let wx = hx0;
      let wy = hy0;
      let wz = hz0;
      if (e) {
        if (e.dead) {
          if (d.reticle) d.reticle.setVisible(false);
          if (d.lockBox) d.lockBox.setVisible(false);
          return;
        }
        k.socketPos(tid, 'head', _v0);
        wx = _v0.x;
        wy = Math.max(1.5, _v0.y + 0.52);
        wz = _v0.z;
      }

      const op = smoothstep(0.0, 0.08, t) * (1.0 - beats.aftermath);
      const pulse = 1.0 + 0.08 * Math.sin(t * 7.5);
      const snap = 0.55 + 0.45 * easeOutExpo(remap(t, 0.0, 0.12));

      if (d.reticle) {
        d.reticle.setVisible(true);
        d.reticle.mesh.position.set(wx, wy + 0.08, wz);
        d.reticle.mesh.lookAt(ctx.cameraPos);
        d.reticle.setScale(0.68 * snap * pulse, 0.68 * snap * pulse, 1);
        d.reticle.setOpacity(op * (0.85 + 0.4 * beats.climax));
        d.reticle.setTime(t);
      }
      if (d.lockBox) {
        d.lockBox.setVisible(true);
        d.lockBox
          .setPos(wx, wy - 0.14, wz)
          .setRot(0.35, t * 2.1, 0.35)
          .setScale(0.34 * snap * pulse)
          .setOpacity(op * 0.9)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.25, 2.2, beats.climax))
          .setTime(t);
      }
    },
  });
}

function spawnKeygenCyclone(k, m, cxSim, cySim, rPx, emitPost) {
  const cx = cxSim * S;
  const cz = cySim * S;
  const R = Math.max(0.8, (rPx || 240) * S);
  const shardCount = k.lite ? 12 : 24; // 24 per origin x 2 (Zero + shadow) = 48 desktop / 24 mobile

  k.spawnEffect({
    dur: 0.86,
    buildupEnd: 0.045,
    telegraphEnd: 0.06,
    holdStart: 0.015,
    holdEnd: 0.045, // exact 45ms blade-fan draw inward compression
    climaxEnd: 0.14,
    sustainEnd: 0.42,
    hdrPeak: 2.7,
    onInit(ctx) {
      const d = ctx.data;
      d.prevT = -0.01;
      d.baseSeed = (ctx.rng() * 9999) | 0;

      // Exact 240px perimeter floor contact ring with dark #1B0D33 border & #D0A2FF hex teeth
      d.floorVortex = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.mid,
        hot: PAL.e.hot,
        swirlTwist: 3.1,
        spinSpeed: 3.4,
        radialSpeed: 0.65,
        serration: 0.30,
        innerFade: 0.18,
        outerFade: 0.98,
        hdrBoost: 1.4,
        additive: false,
      });

      // Dark violet slash ribbon backing (normal blend -> high contrast without bloom)
      d.ribbonDark = ctx.mesh('ribbon', 'arcRibbonWide', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.mid,
        scrollSpeed: 5.5,
        hdrBoost: 0.95,
        additive: false,
      });

      // Hot razor keygen cyclone edge ribbon (#FFFFFF 2.7x climax)
      d.ribbonHot = ctx.mesh('ribbon', 'arcRibbonWide', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.hot,
        scrollSpeed: 7.2,
        hdrBoost: 2.7,
        additive: true,
      });

      // Depth-softened floor seam dome skirt
      d.seam = ctx.mesh('dome', 'domeHalf', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.hot,
        fresnelPower: 2.8,
        contactWidth: 0.6,
        hdrBoost: 1.35,
        additive: false,
      });

      // 24 orbiting razor keygen blade-shards (1 InstancedMesh shared bank across both origins!)
      d.swarm = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: shardCount,
        origin: setOrig(cx, 0.55, cz),
        life: 0.86,
        colorA: PAL.e.mid,
        colorB: PAL.e.hot,
        hdr: 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;

      // Beat 3 climax optical pulse + light at t = 0.045
      if (dt > 0 && d.prevT < 0.045 && t >= 0.045) {
        k.lightWorld(cx, 1.15, cz, PAL.e.hexMid, 7.0, 0.24);
        if (emitPost) {
          resetImpOpts(cx, 0.6, cz);
          _impOpts.dur = 0.24;
          _impOpts.washA = PAL.e.mid;
          _impOpts.washB = PAL.e.hot;
          _impOpts.shockwave = 0.20;
          _impOpts.shockDur = 0.26;
          _impOpts.flash = 0.22;
          _impOpts.colorWash = 0.12;
          k.impactPost(_impOpts);
          k.shake(0.08);
        }
      }
      d.prevT = t;

      // Analytic expansion: inward compression during 0..45ms hold, explosive snap to R=2.40 at 45ms
      const drawIn = 1.0 - 0.55 * beats.holdDip;
      const burstExp = easeOutExpo(remap(t, 0.045, 0.14));
      const curRad = t < 0.045 ? R * (0.45 * drawIn) : R * lerp(0.32, 1.0, burstExp);
      const sustainOp = t < 0.045 ? (0.45 + 0.35 * beats.anticipation) : (1.0 - beats.aftermath);
      const spinAngle = t < 0.045 ? t * 4.0 : 0.18 + (t - 0.045) * 10.5 * (1.0 - 0.35 * beats.aftermath);

      if (d.floorVortex) {
        d.floorVortex
          .setPos(cx, 0.04, cz)
          .setScale(R, 1, R)
          .setOpacity(sustainOp * 0.9)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.05, 2.2, beats.climax))
          .setTime(t);
      }

      if (d.seam) {
        d.seam
          .setPos(cx, 0.03, cz)
          .setScale(curRad, 0.38 * (1.0 - beats.aftermath * 0.6), curRad)
          .setOpacity(sustainOp * 0.42)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.0, 2.0, beats.climax))
          .setTime(t);
      }

      if (d.ribbonDark) {
        d.ribbonDark
          .setPos(cx, 0.58, cz)
          .setRot(0.14, -spinAngle, -0.1)
          .setScale(curRad * 0.94, 0.95, curRad * 0.94)
          .setOpacity(t < 0.045 ? 0.35 : sustainOp * 0.88)
          .setDissolve(beats.aftermath)
          .setTime(t);
      }

      if (d.ribbonHot) {
        d.ribbonHot
          .setPos(cx, 0.72, cz)
          .setRot(-0.16, -spinAngle * 1.18 + 2.1, 0.12)
          .setScale(curRad * 0.98, 0.82, curRad * 0.98)
          .setOpacity(t < 0.045 ? 0.25 : sustainOp * (0.72 + 0.28 * beats.climax))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.5, 2.7, beats.climax))
          .setTime(t);
      }

      // Beat 1-5: 24 orbiting razor keygen shards -> rain downward onto floor during aftermath
      if (d.swarm) {
        const cnt = d.swarm.count;
        const rainU = remap(t, 0.42, 0.86);
        const rainFall = rainU * rainU;
        const shardHdr = t < 0.045 ? 0.85 : lerp(1.55, 2.7, beats.climax) * (1.0 - 0.55 * rainU);

        for (let i = 0; i < cnt; i += 1) {
          const basePh = (i / cnt) * TWO_PI + (hash01(d.baseSeed, i * 3) - 0.5) * 0.24;
          const tier = (i % 3) * 0.34 + hash01(d.baseSeed, i * 3 + 1) * 0.14;
          const rMul = 0.62 + 0.38 * ((i % 4) / 3) + (hash01(d.baseSeed, i * 3 + 2) - 0.5) * 0.12;

          // Angular velocity decelerates cleanly in aftermath
          const omega = 8.4 + (i % 3) * 1.9;
          const ang = basePh + (t < 0.045 ? t * 2.5 : 0.11 + (t - 0.045) * omega * (1.0 - 0.42 * rainU));
          const rad = curRad * rMul * (1.0 + 0.12 * Math.sin(t * 9.0 + i)) * (1.0 - 0.08 * rainU);
          const baseY = 0.26 + tier + 0.16 * Math.sin(ang * 2.0 + i);
          const py = Math.max(0.05, baseY * (1.0 - rainFall * 0.92));

          const px = cx + Math.cos(ang) * rad;
          const pz = cz + Math.sin(ang) * rad;

          // Razor blade tangent orientation + tumble when raining down
          const tanYaw = -ang + HALF_PI;
          const pitch = lerp(0.28, 1.35, rainFall);
          const roll = lerp(0.55 * ((i & 1) ? 1 : -1), 0.1, rainFall);
          const scl = (0.20 + 0.10 * ((i % 3) * 0.5)) * (1.0 - smoothstep(0.65, 1.0, rainU));
          const isHot = (i % 3) === 0;

          d.swarm.setInstance(
            i,
            px, py, pz,
            pitch, tanYaw, roll,
            scl * 0.72, scl * 1.55, scl * 0.38,
            isHot ? PAL.e.hexHot : ((i % 3) === 1 ? PAL.e.hexMid : PAL.e.hexDark),
            isHot ? shardHdr : ((i % 3) === 1 ? Math.min(1.5, shardHdr * 0.65) : 0.9),
          );
        }
      }
    },
  });
}

const e = {
  upgraded: true,
  topology: 'Flocking Swarm',

  cast(k, m) {
    if (!m) return false;
    // Apply crimson-violet Vuln breach lock sigil above hit enemy head (4000ms)
    if (m.k === 'hit') {
      if (m.id != null) {
        const tgt = k.ent(m.id);
        if (!tgt || tgt.champ) spawnVulnLockSigil(k, m.id);
      }
      return false;
    }

    // Beat 1 anticipation blade-fan recoil + violet Fresnel rim
    k.recoil(m.sid, 'e', 0.6);
    k.pulseRim(m.sid, PAL.e.hexMid, 1.3, 0.25);

    if (m.k === 'bladeSpin') {
      const p = k.at(m);
      if (fin(p.x, p.y)) {
        spawnKeygenCyclone(k, m, p.x, p.y, m.r || 240, true);
        if (m.alsoAtShadow) {
          const sx = fin(m.sx) ? m.sx : (activeShadows.get(m.sid)?.x);
          const sy = fin(m.sy) ? m.sy : (activeShadows.get(m.sid)?.y);
          if (fin(sx, sy)) spawnKeygenCyclone(k, m, sx, sy, m.r || 240, false);
        }
      }
      return true;
    }

    // Return false on `circle` so router.js preserves telegraph.js and calls land()
    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const me = k.me(m);
    const isPrimary = Math.hypot(x - me.x, y - me.y) < 120;
    spawnKeygenCyclone(k, m, x, y, (m && m.r) || 240, isPrimary);

    // Support synthetic single-message lab tests with explicit alsoAtShadow flag
    if (m && m.alsoAtShadow) {
      const sx = fin(m.sx) ? m.sx : (activeShadows.get(m.sid)?.x);
      const sy = fin(m.sy) ? m.sy : (activeShadows.get(m.sid)?.y);
      if (fin(sx, sy) && Math.hypot(sx - x, sy - y) > 25) {
        spawnKeygenCyclone(k, m, sx, sy, m.r || 240, false);
      }
    }
  },
};

// ===========================================================================
// R — Zero-Day (`target`, suppress/execute) | Topology: Gravitational Singularity
// Pitch-black kernel-panic void spear + 1s imploding accretion ring + 110ms hold
// + 3-frame black-crimson X-slash (3.3x) + Einstein lensing + dark glitch crater
// ===========================================================================
function spawnResetGlint(k, sid) {
  if (sid == null) return;
  k.pulseRim(sid, PAL.r.hexMid, 1.5, 0.35);
  k.spawnEffect({
    dur: 0.45,
    buildupEnd: 0.04,
    holdStart: 0.03,
    holdEnd: 0.05,
    climaxEnd: 0.16,
    sustainEnd: 0.25,
    hdrPeak: 2.5,
    onInit(ctx) {
      const d = ctx.data;
      d.glintR = ctx.mesh('sigil', 'plane', {
        style: 2,
        core: PAL.r.hot,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        spinDir: 2.0,
        additive: true,
      });
      d.glintL = ctx.mesh('sigil', 'plane', {
        style: 2,
        core: PAL.r.hot,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        spinDir: -2.0,
        additive: true,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const op = pulseEnvelope(t, 0.0, 0.06, 0.16, 0.45);
      const sc = 0.25 + easeOutExpo(remap(t, 0.0, 0.15)) * 0.48;
      if (d.glintR) {
        k.socketPos(sid, 'hand_r', _v0);
        d.glintR.mesh.position.copy(_v0);
        d.glintR.mesh.lookAt(ctx.cameraPos);
        d.glintR.setScale(sc, sc, 1).setOpacity(op).setTime(t * 2.5);
      }
      if (d.glintL) {
        k.socketPos(sid, 'hand_l', _v1);
        d.glintL.mesh.position.copy(_v1);
        d.glintL.mesh.lookAt(ctx.cameraPos);
        d.glintL.setScale(sc, sc, 1).setOpacity(op).setTime(t * 2.5);
      }
    },
  });
}

function spawnAbortShatter(k, wx, wz) {
  k.lightWorld(wx, 0.9, wz, PAL.r.hexMid, 3.2, 0.18);
  k.spawnEffect({
    dur: 0.55,
    buildupEnd: 0.02,
    holdStart: 0.01,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.22,
    hdrPeak: 1.6,
    onInit(ctx) {
      const d = ctx.data;
      d.ring = ctx.mesh('vortex', 'singularityDisc', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.dark,
        hot: PAL.r.mid,
        swirlTwist: 1.2,
        spinSpeed: -2.0,
        hdrBoost: 1.1,
        additive: false,
      });
      d.sparks = ctx.burstInstanced('shard', {
        origin: setOrig(wx, 0.85, wz),
        count: k.lite ? 10 : 18,
        life: 0.5,
        drag: 2.2,
        gravity: 7.0,
        floorClamp: true,
        speedMin: 2.2,
        speedMax: 5.5,
        upMin: 1.4,
        upMax: 3.4,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: PAL.r.mid,
        colorB: PAL.r.dark,
        hdr: 1.35,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / 0.42);
      if (d.ring) {
        d.ring
          .setPos(wx, 0.22, wz)
          .setScale(1.0 + u * 0.95, 1.0, 1.0 + u * 0.95)
          .setOpacity((1.0 - u) * 0.72)
          .setDissolve(u)
          .setTime(t);
      }
    },
  });
}

function spawnZeroDay(k, m, x1Sim, y1Sim, startAtClimax = false) {
  const sid = m.sid;
  const tid = m.tid || m.to || null;
  const ultKey = sid != null ? `s:${sid}` : (tid != null ? `t:${tid}` : 'default');
  const prevUlt = activeUlts.get(ultKey);
  if (prevUlt && prevUlt.handle && prevUlt.handle.isAlive()) {
    prevUlt.handle.stop();
  }

  const me = k.me(m);
  const x0Sim = fin(m.x0) ? m.x0 : me.x;
  const y0Sim = fin(m.y0) ? m.y0 : me.y;
  const x0 = x0Sim * S;
  const z0 = y0Sim * S;
  const tx0 = x1Sim * S;
  const tz0 = y1Sim * S;

  const dx = tx0 - x0;
  const dz = tz0 - z0;
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 1e-4 ? dx / dist : 0;
  const dirZ = dist > 1e-4 ? dz / dist : 1;
  const yawZ = Math.atan2(dirX, dirZ);
  const yawX = Math.atan2(dirZ, dirX);

  const suppressSec = startAtClimax ? 0.04 : Math.max(0.4, Math.min(1.5, (fin(m.ms) && m.ms > 0 ? m.ms : 1000) / 1000));
  const holdLen = startAtClimax ? 0.02 : Math.min(0.11, suppressSec * 0.15);
  const holdStart = Math.max(0.01, suppressSec - holdLen);
  const holdEnd = suppressSec;
  const climaxEnd = holdEnd + 0.12;
  const sustainEnd = holdEnd + 0.45;
  const totalDur = holdEnd + 1.25; // 2.25s total for 1.0s suppress

  const vulnMarked = !!(m.vuln || hasVulnTag(k, tid));
  const shardCount = k.lite ? 14 : 24;

  // Beat 1: Zero blinks behind target, crimson Fresnel rim
  k.recoil(sid, 'r', 0.72);
  k.pulseRim(sid, PAL.r.hexMid, 1.6, suppressSec);

  const rec = { handle: null, aborted: false, wx: tx0, wz: tz0 };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: Math.min(0.06, holdStart * 0.5),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd, // exact 110ms total implosion hold (890..1000ms)
    climaxEnd,
    sustainEnd,
    hdrPeak: 3.3,
    onInit(ctx) {
      const d = ctx.data;
      d.prevT = -0.01;
      d.baseSeed = (ctx.rng() * 9999) | 0;
      d.tx = tx0;
      d.ty = 0.88;
      d.tz = tz0;

      // Beat 1: pitch-black kernel-panic void spear pinning through target chest from behind
      d.spear = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.hot,
        scrollSpeed: 5.5,
        contactWidth: 0.45,
        hdrBoost: 1.85,
        additive: false,
      });

      // Beat 2-5: gravitational singularity accretion disc -> morphs into pitch-black void crater at t = 1.0s
      d.singularity = ctx.mesh('vortex', 'singularityDisc', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.q.mid,
        hot: PAL.r.hot,
        swirlTwist: 3.6,
        spinSpeed: 2.8,
        radialSpeed: -0.75,
        flowStrength: 0.18,
        serration: 0.28,
        innerFade: 0.06,
        outerFade: 0.96,
        hdrBoost: 1.55,
        additive: false,
      });

      // Beat 2: tilted photon ring -> Beat 3 climax X-slash blade A (+42 deg)
      d.slashA = ctx.mesh('ribbon', 'arcRibbonWide', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.hot,
        scrollSpeed: 6.0,
        hdrBoost: 3.3,
        additive: true,
      });

      // Beat 3 climax X-slash blade B (-42 deg)
      d.slashB = ctx.mesh('ribbon', 'arcRibbonWide', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.hot,
        scrollSpeed: -6.5,
        hdrBoost: 3.3,
        additive: true,
      });

      // Beat 2: crimson Vuln glitch brackets / singularity event-horizon lock
      d.brackets = ctx.mesh('sigil', 'plane', {
        style: vulnMarked ? 5 : 4,
        core: PAL.r.hot,
        primary: PAL.r.mid,
        secondary: PAL.q.mid,
        spinDir: -1.6,
        additive: true,
      });

      // Beat 3-5: depth-softened floor singularity veil (DEPTH_FADE_GLSL seam)
      d.craterDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.hot,
        fresnelPower: 2.5,
        contactWidth: 0.65,
        hdrBoost: 1.5,
        additive: false,
      });

      // Beat 1 blink tear + Beat 2 420px break-tether indicator
      d.blinkTear = ctx.lightning({
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.hot,
        scrollSpeed: 7.0,
        hdrBoost: 2.2,
        additive: true,
      });
      d.tether = ctx.lightning({
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.q.mid,
        scrollSpeed: 3.0,
        hdrBoost: 1.15,
        additive: true,
      });

      // Beat 4-5: 24 orbiting void shards -> rising crimson-violet static flakes
      d.voidShards = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: shardCount,
        origin: setOrig(tx0, 0.5, tz0),
        life: totalDur,
        colorA: PAL.r.mid,
        colorB: PAL.r.hot,
        hdr: 2.2,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const stepSeed = d.baseSeed + Math.floor(t * 24);

      // Follow suppressed victim during countdown if live entity exists
      const liveTgt = tid != null ? k.ent(tid) : null;
      const liveCaster = sid != null ? k.ent(sid) : null;
      if (liveTgt && fin(liveTgt.x, liveTgt.y) && t < holdEnd) {
        k.socketPos(tid, 'chest', _v2);
        d.tx = _v2.x;
        d.ty = Math.max(0.65, _v2.y);
        d.tz = _v2.z;
        rec.wx = d.tx;
        rec.wz = d.tz;
      }

      // Live-play safety abort check (never runs during scrubbed dt === 0 playback)
      if (dt > 0 && !rec.aborted && !startAtClimax && t > 0.14 && t < holdEnd - 0.04) {
        if (liveCaster && liveCaster.dead) {
          rec.aborted = true;
          spawnAbortShatter(k, d.tx, d.tz);
          handle.stop();
          return;
        }
        if (liveCaster && liveTgt && fin(liveCaster.x, liveCaster.y, liveTgt.x, liveTgt.y)) {
          const curDist = Math.hypot(liveTgt.x - liveCaster.x, liveTgt.y - liveCaster.y);
          if (curDist > 455) {
            rec.aborted = true;
            spawnAbortShatter(k, d.tx, d.tz);
            handle.stop();
            return;
          }
        }
      }

      const cx = d.tx;
      const cy = d.ty;
      const cz = d.tz;

      // Beat 3 Climax one-shot optical post + bloom + shake + light at exact t = holdEnd (1.00s)
      if (dt > 0 && !rec.aborted && d.prevT < holdEnd && t >= holdEnd) {
        resetImpOpts(cx, cy, cz);
        _impOpts.dur = 0.42;
        _impOpts.washA = PAL.r.dark;
        _impOpts.washB = PAL.r.mid;
        _impOpts.shockwave = 0.45;
        _impOpts.shockDur = 0.34;
        _impOpts.flash = 0.52;
        _impOpts.colorWash = 0.30;
        _impOpts.chroma = 0.024;
        _impOpts.impactFrame = 0.88;
        _impOpts.impactDur = 0.065;
        _impOpts.impactMode = 1; // Diagonal Dimension-Cut Slash Inversion
        _impOpts.impactAngle = -0.72;
        _impOpts.blackHoleMass = 0.45; // Einstein-ring gravitational lensing pulse
        _impOpts.blackHoleRadius = 0.16;
        k.impactPost(_impOpts);
        k.bloomPulse(0.55, 0.30);
        k.shake(0.25);
        k.lightWorld(cx, 1.25, cz, PAL.r.hexMid, 12.0, 0.38);

        if (liveTgt && liveTgt.dead) {
          spawnResetGlint(k, sid);
        }
      }
      d.prevT = t;

      const preExecute = t < holdEnd;
      const countU = remap(t, 0.06, holdStart);
      const holdU = remap(t, holdStart, holdEnd);
      const postU = remap(t, holdEnd, climaxEnd);

      // 1. Origin blink tear (0..220ms)
      if (d.blinkTear) {
        const bOp = pulseEnvelope(t, 0.0, 0.02, 0.09, 0.24);
        if (bOp > 0.01 && dist > 0.25) {
          _v0.set(x0, 0.85, z0);
          _v1.set(cx + dirX * 0.65, 0.85, cz + dirZ * 0.65);
          d.blinkTear
            .update(_v0, _v1, setLOpts(stepSeed + 5, 0.24, 0.18, 0.06, 0.1))
            .setOpacity(bOp)
            .setDissolve(smoothstep(0.09, 0.24, t))
            .setTime(t);
        } else {
          d.blinkTear.setVisible(false);
        }
      }

      // 2. 420px break-tether indicator between Zero and victim during suppress countdown
      if (d.tether) {
        if (preExecute && !startAtClimax) {
          const zx = (liveCaster && fin(liveCaster.x, liveCaster.y)) ? liveCaster.x * S : (cx + dirX * 0.72);
          const zz = (liveCaster && fin(liveCaster.x, liveCaster.y)) ? liveCaster.y * S : (cz + dirZ * 0.72);
          const tOp = smoothstep(0.04, 0.1, t) * (0.42 + 0.25 * Math.sin(t * 12.0)) * (1.0 - holdU * 0.85);
          _v0.set(zx, 0.22, zz);
          _v1.set(cx, 0.22, cz);
          d.tether
            .update(_v0, _v1, setLOpts(d.baseSeed + Math.floor(t * 16), 0.10, 0.07, 0.07, 0.03))
            .setOpacity(tOp)
            .setTime(t);
        } else {
          d.tether.setVisible(false);
        }
      }

      // 3. Pitch-black kernel-panic void spear pinning target chest from behind
      if (d.spear) {
        if (t < climaxEnd + 0.08) {
          const thrust = easeOutExpo(remap(t, 0.0, 0.06));
          const compress = 1.0 - 0.72 * holdU;
          const spearExit = smoothstep(holdEnd, climaxEnd + 0.08, t);
          const spLen = 2.35 * thrust;
          const startX = cx + dirX * 1.15;
          const startZ = cz + dirZ * 1.15;
          d.spear
            .setVisible(true)
            .setPos(startX, cy + 0.18, startZ)
            .setRot(0.14, yawZ + Math.PI, 0)
            .setScale(0.62 * compress * (1.0 + 0.4 * beats.climax), 0.62 * compress, spLen)
            .setProgress(thrust)
            .setOpacity((1.0 - spearExit) * 0.96)
            .setDissolve(spearExit)
            .setHdr(preExecute ? lerp(1.5, 0.42, beats.holdDip) : 3.3)
            .setTime(t);
        } else {
          d.spear.setVisible(false);
        }
      }

      // 4. Imploding accretion disc (60..1000ms) -> dark kernel-panic void crater (1000..2250ms)
      if (d.singularity) {
        if (preExecute) {
          // Steadily tightens 2.15u -> 0.62u, then collapses 0.62u -> 0.08u over 110ms hold
          const rad = t < holdStart
            ? lerp(2.15, 0.62, easeOutQuad(countU))
            : lerp(0.62, 0.08, easeInQuad(holdU));
          const tilt = 0.22 * (1.0 - holdU * 0.7);
          const op = smoothstep(0.03, 0.09, t) * (0.92 - 0.25 * holdU);
          d.singularity
            .setPos(cx, 0.16 + 0.42 * holdU, cz)
            .setRot(tilt, t * 2.4, -tilt * 0.6)
            .setScale(rad, 1.0 + holdU * 0.5, rad)
            .setOpacity(op)
            .setDissolve(0)
            .setHdr(lerp(1.45, 0.35, beats.holdDip))
            .setTime(t * (1.0 + countU * 1.8));
        } else {
          // Beat 4-5: pitch-black kernel-panic void crater erupting to 1.85u, eroding inward 1450..2250ms
          const craterGrow = easeOutExpo(postU);
          const craterRad = 1.85 * craterGrow * (1.0 - beats.aftermath * 0.25);
          d.singularity
            .setPos(cx, 0.06, cz)
            .setRot(0, t * 0.55, 0)
            .setScale(craterRad, 0.85, craterRad)
            .setOpacity(0.95 * (1.0 - beats.aftermath))
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.25, 3.0, beats.climax))
            .setTime(t);
        }
      }

      // 5. Tilted photon ring (pre-execute) -> colossal 3-frame black-crimson X-slash (climax)
      if (d.slashA) {
        if (preExecute) {
          const pRad = t < holdStart ? lerp(1.75, 0.55, countU) : lerp(0.55, 0.12, easeInQuad(holdU));
          d.slashA
            .setPos(cx, cy, cz)
            .setRot(0.58, t * 4.5, -0.32)
            .setScale(pRad, 0.52, pRad)
            .setOpacity(smoothstep(0.05, 0.12, t) * 0.85 * (1.0 - 0.65 * holdU))
            .setDissolve(0)
            .setHdr(lerp(1.6, 0.4, beats.holdDip))
            .setTime(t);
        } else {
          const xOp = pulseEnvelope(t, holdEnd, holdEnd + 0.025, holdEnd + 0.14, holdEnd + 0.52);
          const xGrow = easeOutExpo(remap(t, holdEnd, holdEnd + 0.11));
          const xSc = 2.45 * (0.45 + 0.55 * xGrow);
          d.slashA
            .setPos(cx, cy + 0.05, cz)
            .setRot(DEG42, -yawX - 1.65 + xGrow * 1.15, 0.35)
            .setScale(xSc, 1.35, xSc)
            .setOpacity(xOp)
            .setDissolve(smoothstep(holdEnd + 0.16, holdEnd + 0.52, t))
            .setHdr(lerp(1.8, 3.3, beats.climax))
            .setTime(t);
        }
      }

      if (d.slashB) {
        if (preExecute) {
          d.slashB.setVisible(false);
        } else {
          const xOp = pulseEnvelope(t, holdEnd + 0.01, holdEnd + 0.035, holdEnd + 0.16, holdEnd + 0.56);
          const xGrow = easeOutExpo(remap(t, holdEnd + 0.01, holdEnd + 0.13));
          const xSc = 2.45 * (0.45 + 0.55 * xGrow);
          d.slashB.setVisible(xOp > 0.005);
          d.slashB
            .setPos(cx, cy - 0.04, cz)
            .setRot(-DEG42, -yawX - 1.65 - xGrow * 1.15, -0.35)
            .setScale(xSc, 1.35, xSc)
            .setOpacity(xOp)
            .setDissolve(smoothstep(holdEnd + 0.18, holdEnd + 0.56, t))
            .setHdr(lerp(1.8, 3.3, beats.climax))
            .setTime(t);
        }
      }

      // 6. Vuln glitch brackets / event-horizon floor lock
      if (d.brackets) {
        if (preExecute) {
          const bRad = t < holdStart ? lerp(2.2, 0.95, countU) : lerp(0.95, 0.25, holdU);
          const bOp = smoothstep(0.05, 0.12, t) * (vulnMarked ? 0.95 : 0.65) * (1.0 - 0.5 * holdU);
          d.brackets
            .setPos(cx, 0.06, cz)
            .setRot(-HALF_PI, 0, -t * (vulnMarked ? 2.6 : 1.4))
            .setScale(bRad * 2.0, bRad * 2.0, 1)
            .setOpacity(bOp)
            .setTime(t);
        } else {
          // Jagged crimson-white X-scar rim around crater
          const scarOp = pulseEnvelope(t, holdEnd, holdEnd + 0.04, sustainEnd, totalDur);
          d.brackets
            .setPos(cx, 0.07, cz)
            .setRot(-HALF_PI, 0, 0.785)
            .setScale(3.2, 3.2, 1)
            .setOpacity(scarOp * 0.78)
            .setTime(t * 0.45);
        }
      }

      // 7. Depth-softened dark singularity dome seam at execute climax -> aftermath
      if (d.craterDome) {
        if (preExecute) {
          const dRad = t < holdStart ? lerp(1.2, 0.45, countU) : lerp(0.45, 0.14, holdU);
          d.craterDome
            .setPos(cx, 0.04, cz)
            .setScale(dRad, dRad * 0.6, dRad)
            .setOpacity(smoothstep(0.06, 0.14, t) * 0.45 * (1.0 - 0.5 * holdU))
            .setDissolve(0)
            .setHdr(lerp(1.1, 0.35, beats.holdDip))
            .setTime(t);
        } else {
          const burstSc = 0.6 + easeOutExpo(remap(t, holdEnd, holdEnd + 0.22)) * 1.45;
          d.craterDome
            .setPos(cx, 0.04, cz)
            .setScale(burstSc, 0.55 * (1.0 - beats.aftermath * 0.5), burstSc)
            .setOpacity(0.55 * (1.0 - beats.aftermath))
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.2, 2.8, beats.climax))
            .setTime(t);
        }
      }

      // 8. 24 void shards: pulled inward during countdown -> orbit crater rim -> rise as static flakes
      if (d.voidShards) {
        const cnt = d.voidShards.count;
        const afterU = beats.aftermath;
        for (let i = 0; i < cnt; i += 1) {
          const ph = (i / cnt) * TWO_PI + (hash01(d.baseSeed, i * 3) - 0.5) * 0.30;
          const rBase = 0.80 + hash01(d.baseSeed, i * 3 + 1) * 1.10;
          const liftH = 0.45 + hash01(d.baseSeed, i * 3 + 2) * 1.30;
          let px;
          let py;
          let pz;
          let scl;
          let colHex;
          let hdrVal;

          if (preExecute) {
            const pull = t < holdStart ? (1.0 - 0.7 * countU) : (0.3 * (1.0 - easeInQuad(holdU)));
            const ang = ph + t * (2.6 + countU * 4.5);
            const r = (0.35 + rBase * 1.15) * pull;
            px = cx + Math.cos(ang) * r;
            py = 0.22 + (0.65 * liftH * pull);
            pz = cz + Math.sin(ang) * r;
            scl = 0.14 * smoothstep(0.05, 0.14, t) * (0.45 + 0.55 * pull);
            colHex = (i % 3) === 0 ? PAL.r.hexMid : PAL.r.hexDark;
            hdrVal = (i % 3) === 0 ? lerp(1.3, 0.4, beats.holdDip) : 0.85;
          } else {
            const postT = t - holdEnd;
            const outBurst = easeOutExpo(remap(postT, 0.0, 0.16));
            const ang = ph + postT * (3.8 * (1.0 - 0.5 * afterU));
            const r = rBase * 1.15 * outBurst * (1.0 - 0.22 * afterU);
            px = cx + Math.cos(ang) * r;
            py = 0.18 + 0.25 * Math.sin(ang * 2.0 + i) + afterU * liftH;
            pz = cz + Math.sin(ang) * r;
            scl = (0.16 + 0.08 * ((i % 3) * 0.5)) * (1.0 - smoothstep(0.55, 1.0, afterU));
            const isCore = (i % 4) === 0;
            colHex = isCore ? PAL.r.hexHot : ((i & 1) ? PAL.r.hexMid : PAL.q.hexMid);
            hdrVal = isCore ? lerp(1.6, 3.1, beats.climax) * (1.0 - 0.5 * afterU) : 1.25 * (1.0 - 0.4 * afterU);
          }

          d.voidShards.setInstance(
            i,
            px, py, pz,
            t * 3.5 + i, t * 4.2 + ph, t * 2.8,
            scl * 0.8, scl * 1.35, scl * 0.45,
            colHex,
            hdrVal,
          );
        }
      }
    },
    onDispose() {
      const cur = activeUlts.get(ultKey);
      if (cur && cur.handle === handle) activeUlts.delete(ultKey);
    },
  });

  rec.handle = handle;
  if (handle) {
    activeUlts.set(ultKey, rec);
    trimMap(activeUlts);
  }
}

const r = {
  upgraded: true,
  topology: 'Gravitational Singularity',

  cast(k, m) {
    if (!m) return false;
    const sid = m.sid;
    const tid = m.tid || m.to || null;
    const ultKey = sid != null ? `s:${sid}` : (tid != null ? `t:${tid}` : 'default');

    // Explicit suppressEnd wire event (lab or routed override)
    if (m.k === 'suppressEnd') {
      const cur = activeUlts.get(ultKey);
      const p = (tid != null && k.ent(tid)) ? k.ent(tid) : k.at(m);
      const wx = cur ? cur.wx : (fin(p.x) ? p.x * S : 0);
      const wz = cur ? cur.wz : (fin(p.y) ? p.y * S : 0);

      if (m.why === 'cancel') {
        if (cur) {
          cur.aborted = true;
          if (cur.handle && cur.handle.isAlive()) cur.handle.stop();
          activeUlts.delete(ultKey);
        }
        spawnAbortShatter(k, wx, wz);
        return true;
      }

      if (m.why === 'done') {
        if (!cur || !cur.handle || !cur.handle.isAlive()) {
          if (fin(p.x, p.y)) spawnZeroDay(k, m, p.x, p.y, true);
        }
        return true;
      }
      return false;
    }

    // Kill-reset dagger glint when R strike kills its target
    if (m.k === 'hit') {
      const victim = m.id != null ? k.ent(m.id) : null;
      if (victim && victim.dead) {
        spawnResetGlint(k, sid);
      }
      return false;
    }

    // Direct suppress / execute events (e.g. lab harness)
    if (m.k === 'suppress' || m.k === 'execute') {
      const p = (tid != null && k.ent(tid)) ? k.ent(tid) : k.at(m);
      if (fin(p.x, p.y)) {
        spawnZeroDay(k, m, p.x, p.y, m.k === 'execute' && !(m.ms > 0));
      }
      return true;
    }

    // Authoritative `tgt` event: preserve router.js -> land(k, m, x1, y1) when full coords exist
    if (m.k === 'tgt') {
      if (fin(m.x0, m.y0, m.x1, m.y1)) {
        k.recoil(sid, 'r', 0.72);
        k.pulseRim(sid, PAL.r.hexMid, 1.6, 1.0);
        return false;
      }
      const p = k.at(m);
      if (fin(p.x, p.y)) spawnZeroDay(k, m, p.x, p.y, false);
      return true;
    }

    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    spawnZeroDay(k, m || {}, x, y, false);
  },
};

export default { atk, q, w, e, r };

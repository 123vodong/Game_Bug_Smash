/**
 * Summoner Spells (`D` / `F`) Three.js AAA 3D VFX Module.
 *
 * Locked Topologies & 3-Value HDR Palettes (bloom threshold > 1.05):
 *  - flash   (Alt+Tab)      : Orthogonal Cage             | #382B08 / #FFE166 / #FFFFFF (3.0x)
 *  - heal    (Coffee Break) : Cresting Wave               | #123016 / #7ED957 / #F2FFE0 (2.6x)
 *  - ghost   (Overtime)     : Spline Tendrils             | #0A2438 / #39C2FF / #E0FAFF (2.6x)
 *  - barrier (Ctrl+Z)       : Curved Refractive Dome/Wall | #14263D / #BFE6FF / #FFFFFF (2.7x)
 *  - ignite  (Escalate)     : Flocking Swarm              | #3B1008 / #FF6E2A / #FFF0B8 (2.9x)
 *  - smite   (kill -9)      : Stepped Fractal Arcs        | #3D0810 / #FF3E5A / #FFFFFF (3.3x)
 *
 * Cross-roster rig-agnostic (GLB + ProcRig), zero per-frame heap allocations,
 * deterministic seeded PRNG, scrubbable 5-beat timelines via VfxPool,
 * and WebGL2 DepthTexture contact seams.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  lerp,
  smoothstep,
  easeOutQuad,
  easeOutExpo,
  easeOutBack,
} from '../vfx-kit/VfxTimeline.js';
import { P_SPELL } from '../vfx-kit/VfxPool.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark / Mid / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  flash: {
    dark: '#382B08',
    mid: '#FFE166',
    core: '#FFFFFF',
    hexMid: 0xffe166,
    hdr: 3.0,
  },
  heal: {
    dark: '#123016',
    mid: '#7ED957',
    core: '#F2FFE0',
    hexMid: 0x7ed957,
    hdr: 2.6,
  },
  ghost: {
    dark: '#0A2438',
    mid: '#39C2FF',
    core: '#E0FAFF',
    hexMid: 0x39c2ff,
    hdr: 2.6,
  },
  barrier: {
    dark: '#14263D',
    mid: '#BFE6FF',
    core: '#FFFFFF',
    hexMid: 0xbfe6ff,
    hdr: 2.7,
  },
  ignite: {
    dark: '#3B1008',
    mid: '#FF6E2A',
    core: '#FFF0B8',
    crack: '#FF3E5A',
    hexMid: 0xff6e2a,
    hdr: 2.9,
  },
  smite: {
    dark: '#3D0810',
    mid: '#FF3E5A',
    core: '#FFFFFF',
    smokeLit: '#8E3946',
    healMid: '#7ED957',
    healCore: '#F2FFE0',
    hexMid: 0xff3e5a,
    hexHeal: 0x7ed957,
    hdr: 3.3,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Objects & Registries
// ---------------------------------------------------------------------------
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _impPos = new THREE.Vector3();
const _origObj = { x: 0, y: 0, z: 0 };
const _targObj = { x: 0, y: 0, z: 0 };

const _rigOut = {
  feetX: 0,
  feetY: 0.04,
  feetZ: 0,
  chestX: 0,
  chestY: 0.85,
  chestZ: 0,
  headX: 0,
  headY: 1.45,
  headZ: 0,
  scale: 1.0,
};

const _arcOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.55,
  widthStart: 0.34,
  widthEnd: 0.22,
  archY: 0,
};

const _impOpts = {
  worldPos: _impPos,
  dur: 0.24,
  washA: '#FFFFFF',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.20,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.055,
  impactMode: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
};

// Sustained spell registries for clean recast / early termination
const activeGhost = new Map();
const activeBarrier = new Map();
const activeIgnite = new Map();

function resetImpOpts(wx, wy, wz, dur, washA, washB) {
  _impPos.set(wx, wy, wz);
  _impOpts.worldPos = _impPos;
  _impOpts.dur = dur;
  _impOpts.washA = washA;
  _impOpts.washB = washB;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = dur;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.055;
  _impOpts.impactMode = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
}

/** Deterministic integer hash -> [0, 1) with zero allocation. */
function hash01(idx, seed) {
  const h = (((idx + 1) * 2654435761) ^ ((seed | 0) * 1597334677)) >>> 0;
  return (h % 1000000) / 1000000;
}

/**
 * Resolves live rig-normalized feet / chest / head coordinates and height scale
 * into module-level `_rigOut` with zero heap allocation.
 */
function resolveRigMetrics(k, id, fallbackX, fallbackZ) {
  const e = id != null ? k.ent(id) : null;
  if (e && fin(e.x, e.y)) {
    k.socketPos(id, 'feet', _vA);
    k.socketPos(id, 'chest', _vB);
    k.socketPos(id, 'head', _vC);
    const groundY = typeof k.groundYWorld === 'function' ? k.groundYWorld(_vA.x, _vA.z, 0.04) : 0.04;
    _rigOut.feetX = _vA.x;
    _rigOut.feetY = groundY;
    _rigOut.feetZ = _vA.z;
    _rigOut.chestX = _vB.x;
    _rigOut.chestY = Math.max(groundY + 0.41, _vB.y);
    _rigOut.chestZ = _vB.z;
    _rigOut.headX = _vC.x;
    _rigOut.headY = Math.max(_rigOut.chestY + 0.35, _vC.y);
    _rigOut.headZ = _vC.z;
    const hNorm = (_rigOut.headY - _rigOut.feetY) / 1.41;
    _rigOut.scale = hNorm < 0.78 ? 0.78 : hNorm > 1.38 ? 1.38 : hNorm;
  } else {
    const groundY = typeof k.groundYWorld === 'function' ? k.groundYWorld(fallbackX, fallbackZ, 0.04) : 0.04;
    _rigOut.feetX = fallbackX;
    _rigOut.feetY = groundY;
    _rigOut.feetZ = fallbackZ;
    _rigOut.chestX = fallbackX;
    _rigOut.chestY = groundY + 0.81;
    _rigOut.chestZ = fallbackZ;
    _rigOut.headX = fallbackX;
    _rigOut.headY = groundY + 1.41;
    _rigOut.headZ = fallbackZ;
    _rigOut.scale = 1.0;
  }
  return _rigOut;
}

/** Resolves a distinct secondary entity ID (ally for heal, target for ignite/smite). */
function resolveTargetId(m) {
  if (!m) return null;
  const cand = m.id !== undefined && m.id !== '' ? m.id : (m.tid !== undefined && m.tid !== '' ? m.tid : null);
  return cand != null && cand !== m.sid ? cand : null;
}

/** Orients a +Z-aligned pooled mesh (beam / beamHelix) cleanly between two world points. */
function orientBeam(handle, sx, sy, sz, ex, ey, ez, radiusScale) {
  if (!handle) return;
  const dx = ex - sx;
  const dy = ey - sy;
  const dz = ez - sz;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.01) {
    handle.setVisible(false);
    return;
  }
  handle.setVisible(true);
  handle.mesh.position.set(sx, sy, sz);
  handle.mesh.lookAt(ex, ey, ez);
  handle.mesh.scale.set(radiusScale, radiusScale, dist);
}

/** Zero-allocation helper updating a single Ghost shoulder/heel spline tendril. */
function updateGhostTendril(
  tr, hx, hy, hz, baseW, phase,
  activeEnv, speedMul, rigScale, scrubReset,
  velX, velZ, rightX, rightZ, speed, t, aftermath, hdrNow, cameraPos,
) {
  if (!tr) return;
  if (activeEnv <= 0.01) {
    tr.setVisible(false);
    return;
  }
  const w = baseW * activeEnv * speedMul * rigScale;
  if (scrubReset) {
    const tailLen = (1.35 + 0.45 * speedMul) * rigScale;
    _vE.set(hx - velX * tailLen, hy, hz - velZ * tailLen);
    tr.reset(_vE);
    for (let s = 1; s <= 10; s += 1) {
      const f = s / 10;
      const curl = Math.sin(f * 5.2 + t * 9.0 + phase) * 0.10 * (1.0 - f);
      _vE.set(
        hx - velX * tailLen * (1.0 - f) + rightX * curl,
        hy + Math.cos(f * 4.0 + phase) * 0.05 * (1.0 - f),
        hz - velZ * tailLen * (1.0 - f) + rightZ * curl,
      );
      tr.push(_vE, cameraPos, w);
    }
  } else {
    const weave = Math.sin(t * 11.0 + phase) * 0.045 * rigScale;
    const lag = speed < 0.25 ? 0.14 : 0.0;
    _vE.set(
      hx - velX * lag + rightX * weave,
      hy,
      hz - velZ * lag + rightZ * weave,
    );
    tr.push(_vE, cameraPos, w);
  }
  tr.setOpacity(activeEnv * 0.92).setDissolve(aftermath).setHdr(hdrNow).setTime(t);
}

// ===========================================================================
// 1. FLASH — Alt+Tab (`Orthogonal Cage`, Instant Wall-Crossing Blink)
// ===========================================================================
const flash = {
  upgraded: true,
  topology: 'Orthogonal Cage',
  cast(k, m) {
    if (!k || typeof k.spawnEffect !== 'function') return true;
    const sid = m ? m.sid : null;
    const x0 = (fin(m && m.x0) ? m.x0 : 0) * S;
    const z0 = (fin(m && m.y0) ? m.y0 : 0) * S;
    const hasDest = fin(m && m.x1, m && m.y1);
    const x1 = hasDest ? m.x1 * S : x0;
    const z1 = hasDest ? m.y1 * S : z0;

    const rig = resolveRigMetrics(k, sid, x1, z1);
    const rigScale = rig.scale;
    const chestY = rig.chestY;

    let dx = x1 - x0;
    let dz = z1 - z0;
    let dist = Math.hypot(dx, dz);
    if (dist < 0.05) {
      k.socketBasis(sid, 'chest', _vA, _vB);
      dx = _vB.x;
      dz = _vB.z;
      dist = Math.hypot(dx, dz) || 1;
    }
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const yaw = Math.atan2(dirX, dirZ);

    if (sid != null) {
      k.pulseRim(sid, PAL.flash.hexMid, 1.4, 0.16);
    }
    k.bloomPulse(0.50, 0.16);
    k.lightWorld(x1, 1.1, z1, PAL.flash.hexMid, 13, 0.20);
    resetImpOpts(x1, chestY, z1, 0.18, PAL.flash.mid, PAL.flash.core);
    _impOpts.shockwave = 0.28;
    _impOpts.shockDur = 0.16;
    _impOpts.flash = 0.24;
    k.impactPost(_impOpts);

    const y0 = typeof k.groundYWorld === 'function' ? k.groundYWorld(x0, z0, 0.04) : 0.04;
    const y1 = rig.feetY;

    k.spawnEffect({
      dur: 0.85,
      priority: P_SPELL,
      instant: true,
      kind: 'flash',
      buildupEnd: 0,
      telegraphEnd: 0,
      holdStart: 0,
      holdEnd: 0,
      climaxEnd: 0.09,
      sustainEnd: 0.42,
      hdrPeak: PAL.flash.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.x0 = x0;
        d.y0 = y0;
        d.z0 = z0;
        d.x1 = x1;
        d.y1 = y1;
        d.z1 = z1;
        d.dirX = dirX;
        d.dirZ = dirZ;
        d.rightX = -dirZ;
        d.rightZ = dirX;
        d.dist = dist;
        d.yaw = yaw;
        d.rigScale = rigScale;
        d.chestY = chestY;
        d.cardCount = 3;
        d.chevCount = k.lite ? 4 : 6;

        // Destination orthogonal Alt+Tab corner-bracket cage (DEPTH_FADE_GLSL floor seam)
        d.destCage = ctx.mesh('solid', 'cageFrame', {
          dark: PAL.flash.dark,
          mid: PAL.flash.mid,
          core: PAL.flash.core,
          fresnelPower: 1.9,
          contactWidth: 0.55,
          hdrBoost: 1.85,
        });
        // Origin collapsing Alt+Tab frame
        d.origCage = ctx.mesh('solid', 'cageFrame', {
          dark: PAL.flash.dark,
          mid: PAL.flash.mid,
          core: PAL.flash.core,
          fresnelPower: 2.1,
          contactWidth: 0.55,
          hdrBoost: 1.7,
        });
        // Orthogonal 90-degree ground corner brackets at origin & destination
        d.destFloor = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.flash.mid,
          secondary: PAL.flash.dark,
          core: PAL.flash.core,
          spinDir: 0.0,
        });
        d.origFloor = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.flash.mid,
          secondary: PAL.flash.dark,
          core: PAL.flash.core,
          spinDir: 0.0,
        });
        if (d.destFloor) d.destFloor.setRot(-HALF_PI, 0, yaw).setPos(x1, y1, z1);
        if (d.origFloor) d.origFloor.setRot(-HALF_PI, 0, yaw).setPos(x0, y0, z0);

        // 3 stacked beveled Alt+Tab window thumbnail cards + 3 glowing titlebar headers
        d.cards = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 6,
          life: 0.85,
          colorA: PAL.flash.dark,
          colorB: PAL.flash.mid,
          hdr: 1.15,
        });

        // Directional golden window-carousel chevrons pointing strictly origin -> destination
        d.chevrons = ctx.swarmInstanced('shard', {
          mode: 'custom',
          count: d.chevCount,
          life: 0.50,
          colorA: PAL.flash.mid,
          colorB: PAL.flash.core,
          hdr: 2.2,
        });

        // Instantaneous 1-frame window-swap core flashes at origin & destination
        d.swapFlash = ctx.swarmInstanced('glint', {
          mode: 'custom',
          count: 2,
          life: 0.14,
          colorA: PAL.flash.core,
          colorB: PAL.flash.mid,
          hdr: PAL.flash.hdr,
        });

        // Beat 5: 10 seeded golden pixel flecks eroding from origin window ghosts
        _origObj.x = x0;
        _origObj.y = chestY;
        _origObj.z = z0;
        d.flecks = ctx.burstInstanced('box', {
          origin: _origObj,
          count: k.lite ? 6 : 10,
          delay: 0.40,
          life: 0.45,
          spreadRadius: 0.55 * rigScale,
          speedMin: 0.8,
          speedMax: 2.4,
          upMin: 0.6,
          upMax: 2.1,
          gravity: 1.8,
          drag: 2.4,
          scaleMin: 0.06,
          scaleMax: 0.13,
          aspectX: 1.4,
          aspectY: 0.85,
          aspectZ: 0.25,
          colorA: PAL.flash.core,
          colorB: PAL.flash.mid,
          hdr: 1.8,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const sc = d.rigScale;

        // Instantaneous Frame-0 window-swap flash at both endpoints (no pre-impact lag)
        const swapSpike = t <= 0.095
          ? Math.exp(-Math.pow(t / 0.032, 2))
          : 0;
        if (d.swapFlash) {
          const fs = swapSpike > 0.02 ? (1.15 + 0.95 * swapSpike) * sc : 0;
          const hdr = PAL.flash.hdr * (0.45 + 0.55 * swapSpike);
          d.swapFlash.setInstance(0, d.x0, d.chestY, d.z0, 0, 0, 0, fs, fs, fs, PAL.flash.core, hdr);
          d.swapFlash.setInstance(1, d.x1, d.chestY, d.z1, 0, 0, 0, fs * 1.15, fs * 1.15, fs * 1.15, PAL.flash.core, hdr);
        }

        // Destination orthogonal Alt+Tab corner-bracket cage (visible immediately on Frame 0)
        if (d.destCage) {
          const pop = easeOutBack(clamp01(0.32 + t / 0.085));
          const shut = 1.0 - smoothstep(0.42, 0.72, t);
          const xz = 1.28 * sc * pop * (0.18 + 0.82 * shut);
          const h = 1.65 * sc * pop * (0.25 + 0.75 * shut);
          d.destCage
            .setVisible(shut > 0.01)
            .setPos(d.x1, d.y1, d.z1)
            .setRot(0, d.yaw, 0)
            .setScale(xz, h, xz)
            .setOpacity(clamp01(shut * 1.15))
            .setDissolve(smoothstep(0.46, 0.84, t))
            .setHdr(lerp(1.55, PAL.flash.hdr, beats.climax))
            .setTime(t);
        }

        // Origin collapsing Alt+Tab frame
        if (d.origCage) {
          const contract = lerp(1.22, 0.35, smoothstep(0.0, 0.45, t));
          const op = 1.0 - smoothstep(0.28, 0.62, t);
          d.origCage
            .setVisible(op > 0.01)
            .setPos(d.x0, d.y0, d.z0)
            .setRot(0, d.yaw, 0)
            .setScale(contract * sc, (1.52 * (0.4 + 0.6 * op)) * sc, contract * sc)
            .setOpacity(op)
            .setDissolve(smoothstep(0.25, 0.62, t))
            .setHdr(lerp(1.4, PAL.flash.hdr, beats.climax))
            .setTime(t);
        }

        // Ground corner brackets at both origin and destination
        if (d.origFloor) {
          const op = (1.0 - smoothstep(0.32, 0.65, t)) * (0.75 + 0.55 * swapSpike);
          const s = (1.45 - 0.35 * smoothstep(0.0, 0.45, t)) * sc;
          d.origFloor.setVisible(op > 0.01).setScale(s, s, 1).setOpacity(op).setTime(t);
        }
        if (d.destFloor) {
          const op = (1.0 - smoothstep(0.42, 0.78, t)) * (0.85 + 0.75 * swapSpike);
          const s = lerp(1.65, 1.32, easeOutExpo(clamp01(t / 0.18))) * sc;
          d.destFloor.setVisible(op > 0.01).setScale(s, s, 1).setOpacity(op).setTime(t);
        }

        // 3 stacked beveled Alt+Tab window-switcher thumbnail cards at origin
        if (d.cards) {
          const cardAlive = 1.0 - smoothstep(0.42, 0.80, t);
          const flipU = smoothstep(0.42, 0.78, t);
          for (let i = 0; i < 3; i += 1) {
            const idxBar = i + 3;
            if (cardAlive <= 0.01) {
              d.cards.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.flash.dark, 0);
              d.cards.setInstance(idxBar, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.flash.mid, 0);
              continue;
            }
            const slotOff = i - 1; // -1, 0, +1
            const shutterSpread = lerp(0.18, 0.62, easeOutExpo(clamp01(t / 0.24)));
            const fwdPush = i * 0.24 + smoothstep(0.0, 0.42, t) * 0.32;
            const px = d.x0 + d.rightX * (slotOff * shutterSpread * sc) + d.dirX * (fwdPush * sc);
            const py = d.chestY + (slotOff * 0.14 + flipU * 0.22) * sc;
            const pz = d.z0 + d.rightZ * (slotOff * shutterSpread * sc) + d.dirZ * (fwdPush * sc);

            // Beat 5 horizontal window-flip & noise-eroded collapse
            const flipAngle = d.yaw + flipU * Math.PI + slotOff * 0.12;
            const activeWin = i === 1;
            const wScale = (activeWin ? 0.76 : 0.58) * sc * cardAlive;
            const hScale = (activeWin ? 0.48 : 0.38) * sc * (0.2 + 0.8 * cardAlive);

            // Dark beveled window body (#382B08)
            d.cards.setInstance(
              i,
              px, py, pz,
              0, flipAngle, 0,
              wScale, hScale, 0.045 * sc,
              PAL.flash.dark,
              0.92,
            );
            // Bright active golden titlebar strip (#FFE166 / #FFFFFF HDR on center active window)
            const barHdr = activeWin ? lerp(1.5, PAL.flash.hdr, beats.climax) : 1.15;
            const barCol = activeWin && swapSpike > 0.2 ? PAL.flash.core : PAL.flash.mid;
            d.cards.setInstance(
              idxBar,
              px, py + hScale * 0.42, pz,
              0, flipAngle, 0,
              wScale * 1.03, hScale * 0.22, 0.06 * sc,
              barCol,
              barHdr,
            );
          }
        }

        // Directional window-carousel chevrons pointing strictly origin -> destination
        if (d.chevrons) {
          const chevOp = 1.0 - smoothstep(0.18, 0.46, t);
          const pairCount = d.chevCount >> 1;
          for (let p = 0; p < pairCount; p += 1) {
            const iL = p * 2;
            const iR = iL + 1;
            const frac = (p + 0.5) / Math.max(1, pairCount);
            const sweep = clamp01(frac + smoothstep(0.0, 0.28, t) * 0.22);
            const vis = chevOp * smoothstep(0.0, 0.025, t + (1 - frac) * 0.02);
            if (vis <= 0.01) {
              d.chevrons.setInstance(iL, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.flash.mid, 0);
              d.chevrons.setInstance(iR, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.flash.mid, 0);
              continue;
            }
            const cx = lerp(d.x0, d.x1, sweep);
            const cz = lerp(d.z0, d.z1, sweep);
            const cy = d.chestY * 0.78 + Math.sin(sweep * Math.PI) * 0.16;
            const wingLen = (0.44 + 0.18 * swapSpike) * vis * sc;
            const wingThick = 0.10 * vis * sc;
            const spread = 0.16 * sc;
            const col = swapSpike > 0.25 ? PAL.flash.core : PAL.flash.mid;
            const hdr = lerp(1.35, PAL.flash.hdr, Math.max(swapSpike, beats.climax * 0.8));

            d.chevrons.setInstance(
              iL,
              cx - d.rightX * spread, cy, cz - d.rightZ * spread,
              HALF_PI, 0, -(d.yaw + 0.65),
              wingThick, wingLen, wingThick,
              col, hdr,
            );
            d.chevrons.setInstance(
              iR,
              cx + d.rightX * spread, cy, cz + d.rightZ * spread,
              HALF_PI, 0, -(d.yaw - 0.65),
              wingThick, wingLen, wingThick,
              col, hdr,
            );
          }
        }
      },
    });

    return true;
  },
};

// ===========================================================================
// 2. HEAL — Coffee Break (`Cresting Wave`, Dual-Target Heal + 1000ms Haste)
// ===========================================================================
const heal = {
  upgraded: true,
  topology: 'Cresting Wave',
  cast(k, m) {
    if (!k || typeof k.spawnEffect !== 'function') return true;
    const sid = m ? m.sid : null;
    const allyId = resolveTargetId(m);
    const x0 = (fin(m && m.x0) ? m.x0 : 0) * S;
    const z0 = (fin(m && m.y0) ? m.y0 : 0) * S;
    const x1 = fin(m && m.x1) ? m.x1 * S : x0;
    const z1 = fin(m && m.y1) ? m.y1 * S : z0;
    const hasAlly = Math.hypot(x1 - x0, z1 - z0) > 0.12 || allyId != null;

    const selfRig = resolveRigMetrics(k, sid, x0, z0);
    const cx0 = selfRig.chestX;
    const cy0 = selfRig.chestY;
    const cz0 = selfRig.chestZ;
    const selfScale = selfRig.scale;

    if (sid != null) k.pulseRim(sid, PAL.heal.hexMid, 1.2, 0.25);
    if (allyId != null) k.pulseRim(allyId, PAL.heal.hexMid, 1.2, 0.25);
    k.bloomPulse(0.42, 0.18);
    k.lightWorld(cx0, 1.0, cz0, PAL.heal.hexMid, 10, 0.24);

    k.spawnEffect({
      dur: 1.45,
      priority: P_SPELL,
      instant: true,
      buildupEnd: 0,
      telegraphEnd: 0,
      holdStart: 0,
      holdEnd: 0,
      climaxEnd: 0.13,
      sustainEnd: 1.00,
      hdrPeak: PAL.heal.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sid = sid;
        d.allyId = allyId;
        d.hasAlly = hasAlly;
        d.sx = x0;
        d.sz = z0;
        d.scy = cy0;
        d.selfScale = selfScale;
        d.ax = x1;
        d.az = z1;
        d.acy = 0.85;
        d.allyScale = 1.0;
        d.lastT = -1;

        if (hasAlly) {
          const ar = resolveRigMetrics(k, allyId, x1, z1);
          d.ax = ar.feetX;
          d.az = ar.feetZ;
          d.acy = ar.chestY;
          d.allyScale = ar.scale;
        }

        // Beat 1: 50ms ceramic-clink suction drawing 8 verdant-cream steam curls into caster chest
        _origObj.x = cx0;
        _origObj.y = cy0;
        _origObj.z = cz0;
        d.clinkCurls = ctx.swarmInstanced('glint', {
          mode: 'suction',
          origin: _origObj,
          count: k.lite ? 5 : 8,
          radius: 1.15 * selfScale,
          height: 0.45,
          speed: 3.4,
          life: 0.11,
          scaleMin: 0.14,
          scaleMax: 0.24,
          colorA: PAL.heal.core,
          colorB: PAL.heal.mid,
          hdr: 2.1,
        });

        // Self espresso saucer wave crest (curl-flowmap polarRing + sculpted 3D waveCrest)
        d.saucerSelf = ctx.mesh('vortex', 'polarRing', {
          outer: PAL.heal.dark,
          mid: PAL.heal.mid,
          inner: PAL.heal.mid,
          hot: PAL.heal.core,
          swirlTwist: 2.1,
          spinSpeed: 1.5,
          radialSpeed: -0.35,
          flowStrength: 0.18,
          hdrBoost: 1.55,
          additive: false,
        });
        d.waveSelf = ctx.mesh('solid', 'waveCrest', {
          dark: PAL.heal.dark,
          mid: PAL.heal.mid,
          core: PAL.heal.core,
          fresnelPower: 2.0,
          contactWidth: 0.65,
          hdrBoost: 1.75,
        });

        // Self haste vapor ribbon from feet for exact 1000ms +30% MS window
        d.hasteSelf = ctx.trail({
          outer: PAL.heal.dark,
          mid: PAL.heal.mid,
          hot: PAL.heal.core,
          scrollSpeed: 3.0,
          hdrBoost: 1.7,
        });
        if (d.hasteSelf) {
          _vA.set(d.sx, 0.24, d.sz);
          d.hasteSelf.reset(_vA);
        }

        // Dual-target ally saucer + braided steam ribbon bridge + ally haste ribbon
        if (hasAlly) {
          d.saucerAlly = ctx.mesh('vortex', 'polarRing', {
            outer: PAL.heal.dark,
            mid: PAL.heal.mid,
            inner: PAL.heal.mid,
            hot: PAL.heal.core,
            swirlTwist: -2.1,
            spinSpeed: 1.5,
            radialSpeed: -0.35,
            flowStrength: 0.18,
            hdrBoost: 1.55,
            additive: false,
          });
          if (!k.lite) {
            d.waveAlly = ctx.mesh('solid', 'waveCrest', {
              dark: PAL.heal.dark,
              mid: PAL.heal.mid,
              core: PAL.heal.core,
              fresnelPower: 2.0,
              contactWidth: 0.65,
              hdrBoost: 1.75,
            });
          }
          d.bridgeHelix = ctx.mesh('ribbon', 'beamHelix', {
            outer: PAL.heal.dark,
            mid: PAL.heal.mid,
            hot: PAL.heal.core,
            scrollSpeed: 3.8,
            hdrBoost: 1.9,
          });
          _origObj.x = cx0;
          _origObj.y = cy0;
          _origObj.z = cz0;
          _targObj.x = d.ax;
          _targObj.y = d.acy;
          _targObj.z = d.az;
          d.aromaArc = ctx.swarmInstanced('glint', {
            mode: 'arc',
            origin: _origObj,
            target: _targObj,
            count: k.lite ? 6 : 10,
            delay: 0.02,
            life: 0.44,
            height: 1.15,
            spread: 0.36,
            scaleMin: 0.16,
            scaleMax: 0.28,
            colorA: PAL.heal.core,
            colorB: PAL.heal.mid,
            hdr: 2.2,
          });
          d.hasteAlly = ctx.trail({
            outer: PAL.heal.dark,
            mid: PAL.heal.mid,
            hot: PAL.heal.core,
            scrollSpeed: 3.0,
            hdrBoost: 1.7,
          });
          if (d.hasteAlly) {
            _vA.set(d.ax, 0.24, d.az);
            d.hasteAlly.reset(_vA);
          }
        }

        // Beat 5: 12 seeded rising warm mist motes
        _origObj.x = d.sx;
        _origObj.y = 0.22;
        _origObj.z = d.sz;
        d.mistMotes = ctx.burstInstanced('glint', {
          origin: _origObj,
          count: k.lite ? 8 : 12,
          delay: 0.94,
          life: 0.50,
          spreadRadius: 0.85 * selfScale,
          speedMin: 0.25,
          speedMax: 0.95,
          upMin: 1.2,
          upMax: 2.5,
          gravity: -0.6,
          drag: 1.6,
          scaleMin: 0.14,
          scaleMax: 0.26,
          colorA: PAL.heal.core,
          colorB: PAL.heal.mid,
          hdr: 1.75,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const sr = resolveRigMetrics(k, d.sid, d.sx, d.sz);
        d.sx = sr.feetX;
        d.sz = sr.feetZ;
        d.scy = sr.chestY;
        d.selfScale = sr.scale;

        if (d.hasAlly) {
          const ar = resolveRigMetrics(k, d.allyId, d.ax, d.az);
          d.ax = ar.feetX;
          d.az = ar.feetZ;
          d.acy = ar.chestY;
          d.allyScale = ar.scale;
        }

        if (d.clinkCurls) {
          d.clinkCurls.setOrigin(d.sx, d.scy, d.sz);
        }

        // Saucer crest expansion & rise (instant Frame-0 response, grounded to terrain)
        const popU = easeOutExpo(clamp01(t / 0.22));
        const saucerOp = 1.0 - smoothstep(0.95, 1.42, t);
        const hdrNow = lerp(1.35, PAL.heal.hdr, beats.climax);
        const sFeetY = sr.feetY;

        if (d.saucerSelf) {
          const rSelf = lerp(0.55, 1.38, popU) * d.selfScale;
          d.saucerSelf
            .setVisible(saucerOp > 0.01)
            .setPos(d.sx, sFeetY + smoothstep(0.0, 1.0, t) * 0.12, d.sz)
            .setScale(rSelf, 1.2 + 0.55 * popU, rSelf)
            .setOpacity(saucerOp)
            .setDissolve(beats.aftermath)
            .setHdr(hdrNow)
            .setTime(t);
        }

        // Sculpted 3D rising steam-wave bowl wrapping caster
        if (d.waveSelf) {
          const wOp = 1.0 - smoothstep(0.88, 1.38, t);
          const wScl = lerp(0.52, 1.08, popU) * d.selfScale;
          d.waveSelf
            .setVisible(wOp > 0.01)
            .setPos(d.sx, sFeetY, d.sz)
            .setRot(0, t * 2.8, 0)
            .setScale(wScl, wScl * (0.7 + 0.55 * popU), wScl)
            .setOpacity(wOp * 0.88)
            .setDissolve(beats.aftermath)
            .setHdr(hdrNow)
            .setTime(t);
        }

        // Paired ally saucer + steam bowl + 420ms braided chest-to-chest ribbon
        if (d.hasAlly) {
          const aFeetY = typeof k.groundYWorld === 'function' ? k.groundYWorld(d.ax, d.az, 0.04) : 0.04;
          if (d.saucerAlly) {
            const rAlly = lerp(0.55, 1.38, popU) * d.allyScale;
            d.saucerAlly
              .setVisible(saucerOp > 0.01)
              .setPos(d.ax, aFeetY + smoothstep(0.0, 1.0, t) * 0.12, d.az)
              .setScale(rAlly, 1.2 + 0.55 * popU, rAlly)
              .setOpacity(saucerOp)
              .setDissolve(beats.aftermath)
              .setHdr(hdrNow)
              .setTime(t);
          }
          if (d.waveAlly) {
            const wOp = 1.0 - smoothstep(0.88, 1.38, t);
            const wScl = lerp(0.52, 1.08, popU) * d.allyScale;
            d.waveAlly
              .setVisible(wOp > 0.01)
              .setPos(d.ax, aFeetY, d.az)
              .setRot(0, -t * 2.8 + 1.2, 0)
              .setScale(wScl, wScl * (0.7 + 0.55 * popU), wScl)
              .setOpacity(wOp * 0.88)
              .setDissolve(beats.aftermath)
              .setHdr(hdrNow)
              .setTime(t);
          }
          if (d.bridgeHelix) {
            const bOp = smoothstep(0.02, 0.08, t) * (1.0 - smoothstep(0.34, 0.48, t));
            if (bOp > 0.01) {
              orientBeam(d.bridgeHelix, d.sx, d.scy, d.sz, d.ax, d.acy, d.az, 0.95 * (0.5 + 0.5 * bOp));
              d.bridgeHelix
                .setOpacity(bOp)
                .setDissolve(smoothstep(0.32, 0.48, t))
                .setHdr(lerp(1.6, PAL.heal.hdr, beats.climax))
                .setTime(t);
            } else {
              d.bridgeHelix.setVisible(false);
            }
          }
          if (d.aromaArc) {
            d.aromaArc.setOrigin(d.sx, d.scy, d.sz);
            d.aromaArc.setTarget(d.ax, d.acy, d.az);
          }
        }

        // Exact 1000ms haste vapor ribbons from feet (caster + paired ally)
        const hasteOp = smoothstep(0.04, 0.10, t) * (1.0 - smoothstep(0.88, 1.06, t));
        const scrubReset = dt === 0 || d.lastT > t;

        if (d.hasteSelf) {
          if (hasteOp > 0.01) {
            k.socketBasis(d.sid, 'feet', _vA, _vB);
            if (scrubReset) {
              _vC.set(d.sx - _vB.x * 1.1, 0.24, d.sz - _vB.z * 1.1);
              d.hasteSelf.reset(_vC);
              for (let s = 1; s <= 8; s += 1) {
                const f = s / 8;
                const w = Math.sin(f * Math.PI * 2 + t * 8) * 0.12;
                _vC.set(
                  d.sx - _vB.x * (1.1 * (1 - f)) - _vB.z * w,
                  0.24 + f * 0.12,
                  d.sz - _vB.z * (1.1 * (1 - f)) + _vB.x * w,
                );
                d.hasteSelf.push(_vC, ctx.cameraPos, 0.22 * hasteOp);
              }
            } else {
              const swirl = Math.sin(t * 14.0) * 0.14;
              _vC.set(d.sx - _vB.z * swirl, 0.26, d.sz + _vB.x * swirl);
              d.hasteSelf.push(_vC, ctx.cameraPos, 0.22 * hasteOp);
            }
            d.hasteSelf.setOpacity(hasteOp * 0.85).setDissolve(smoothstep(0.85, 1.06, t)).setTime(t);
          } else {
            d.hasteSelf.setVisible(false);
          }
        }

        if (d.hasteAlly) {
          if (hasteOp > 0.01) {
            k.socketBasis(d.allyId, 'feet', _vA, _vB);
            if (scrubReset) {
              _vC.set(d.ax - _vB.x * 1.1, 0.24, d.az - _vB.z * 1.1);
              d.hasteAlly.reset(_vC);
              for (let s = 1; s <= 8; s += 1) {
                const f = s / 8;
                const w = Math.sin(f * Math.PI * 2 + t * 8) * 0.12;
                _vC.set(
                  d.ax - _vB.x * (1.1 * (1 - f)) - _vB.z * w,
                  0.24 + f * 0.12,
                  d.az - _vB.z * (1.1 * (1 - f)) + _vB.x * w,
                );
                d.hasteAlly.push(_vC, ctx.cameraPos, 0.22 * hasteOp);
              }
            } else {
              const swirl = Math.cos(t * 14.0) * 0.14;
              _vC.set(d.ax - _vB.z * swirl, 0.26, d.az + _vB.x * swirl);
              d.hasteAlly.push(_vC, ctx.cameraPos, 0.22 * hasteOp);
            }
            d.hasteAlly.setOpacity(hasteOp * 0.85).setDissolve(smoothstep(0.85, 1.06, t)).setTime(t);
          } else {
            d.hasteAlly.setVisible(false);
          }
        }

        d.lastT = t;
      },
    });

    return true;
  },
};

// ===========================================================================
// 3. GHOST — Overtime (`Spline Tendrils`, 6000ms Haste + Unit Ghosting)
// ===========================================================================
const ghost = {
  upgraded: true,
  topology: 'Spline Tendrils',
  cast(k, m) {
    if (!k || typeof k.spawnEffect !== 'function') return true;
    const sid = m ? m.sid : null;
    if (sid != null) {
      const prev = activeGhost.get(sid);
      if (prev && prev.isAlive()) prev.stop();
    }

    const x0 = (fin(m && m.x0) ? m.x0 : 0) * S;
    const z0 = (fin(m && m.y0) ? m.y0 : 0) * S;
    const rig = resolveRigMetrics(k, sid, x0, z0);

    if (sid != null) k.pulseRim(sid, PAL.ghost.hexMid, 1.3, 0.30);
    k.bloomPulse(0.40, 0.18);
    k.lightWorld(rig.chestX, 1.0, rig.chestZ, PAL.ghost.hexMid, 9, 0.22);

    const handle = k.spawnEffect({
      dur: 6.50,
      priority: P_SPELL,
      instant: true,
      buildupEnd: 0,
      telegraphEnd: 0,
      holdStart: 0,
      holdEnd: 0,
      climaxEnd: 0.14,
      sustainEnd: 6.00,
      hdrPeak: PAL.ghost.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sid = sid;
        d.cx = rig.feetX;
        d.cz = rig.feetZ;
        d.prevX = rig.feetX;
        d.prevZ = rig.feetZ;
        d.velX = 0;
        d.velZ = 1;
        d.speed = 0;
        d.rigScale = rig.scale;
        d.lastT = -1;
        d.nextRimT = 0.28;
        d.moteSeed = (ctx.rng() * 100000) | 0;
        d.moteCount = k.lite ? 6 : 10;
        d.chevCount = k.lite ? 4 : 6;
        d.endX = rig.feetX;
        d.endZ = rig.feetZ;
        d.endCaptured = false;

        const trailPal = {
          outer: PAL.ghost.dark,
          mid: PAL.ghost.mid,
          hot: PAL.ghost.core,
          scrollSpeed: 3.4,
          hdrBoost: 1.75,
        };

        // Desktop: 4 continuous splines (hand_l, hand_r, twin heel offsets); Mobile: 2 splines
        d.trailHandL = ctx.trail(trailPal);
        d.trailFootR = ctx.trail(trailPal);
        if (!k.lite) {
          d.trailHandR = ctx.trail(trailPal);
          d.trailFootL = ctx.trail(trailPal);
        }

        // Initialize trail origins cleanly
        k.socketPos(sid, 'hand_l', _vA);
        if (d.trailHandL) d.trailHandL.reset(_vA);
        k.socketPos(sid, 'hand_r', _vB);
        if (d.trailHandR) d.trailHandR.reset(_vB);
        _vC.set(rig.feetX, 0.14, rig.feetZ);
        if (d.trailFootL) d.trailFootL.reset(_vC);
        if (d.trailFootR) d.trailFootR.reset(_vC);

        // Beat 1-2: Timeclock punch-in dial at feet
        d.clockDial = ctx.mesh('sigil', 'plane', {
          style: 1,
          primary: PAL.ghost.mid,
          secondary: PAL.ghost.dark,
          core: PAL.ghost.core,
          spinDir: 1.4,
        });
        if (d.clockDial) d.clockDial.setRot(-HALF_PI, 0, 0).setPos(rig.feetX, 0.04, rig.feetZ);

        // Beat 4: Trailing translucent ghostly Fresnel afterimage shell
        d.ghostShell = ctx.mesh('dome', 'domeHalf', {
          base: PAL.ghost.dark,
          rim: PAL.ghost.mid,
          hot: PAL.ghost.core,
          fresnelPower: 2.9,
          contactWidth: 0.55,
          hdrBoost: 1.55,
          additive: true,
        });

        // Beat 2: Sleek forward cyan velocity chevrons along movement heading
        d.chevrons = ctx.swarmInstanced('shard', {
          mode: 'custom',
          count: d.chevCount,
          life: 6.50,
          colorA: PAL.ghost.mid,
          colorB: PAL.ghost.core,
          hdr: 2.1,
        });

        // Beat 5: 10 seeded cyan clock-out motes drifting behind at t = 6.00 -> 6.50
        d.clockOutMotes = ctx.swarmInstanced('glint', {
          mode: 'custom',
          count: d.moteCount,
          life: 6.50,
          colorA: PAL.ghost.core,
          colorB: PAL.ghost.mid,
          hdr: 1.85,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const e = d.sid != null ? k.ent(d.sid) : null;
        const dead = !!(e && e.dead);
        const r = resolveRigMetrics(k, d.sid, d.cx, d.cz);
        d.rigScale = r.scale;

        // Track heading & speed without allocation
        const moveDx = r.feetX - d.prevX;
        const moveDz = r.feetZ - d.prevZ;
        const moveDist = Math.hypot(moveDx, moveDz);
        if (dt > 0.0001 && moveDist > 0.003) {
          d.velX = moveDx / moveDist;
          d.velZ = moveDz / moveDist;
          d.speed = lerp(d.speed, Math.min(12.0, moveDist / dt), 0.35);
        } else if (dt > 0.0001) {
          d.speed = lerp(d.speed, 0, 0.15);
          k.socketBasis(d.sid, 'chest', _vA, _vB);
          if (Math.hypot(_vB.x, _vB.z) > 0.1) {
            d.velX = _vB.x;
            d.velZ = _vB.z;
          }
        } else {
          k.socketBasis(d.sid, 'chest', _vA, _vB);
          if (Math.hypot(_vB.x, _vB.z) > 0.1) {
            d.velX = _vB.x;
            d.velZ = _vB.z;
          }
        }
        d.prevX = r.feetX;
        d.prevZ = r.feetZ;
        d.cx = r.feetX;
        d.cz = r.feetZ;

        const rightX = -d.velZ;
        const rightZ = d.velX;
        const yaw = Math.atan2(d.velX, d.velZ);

        // Sustained low-amplitude ghostly Fresnel rim pulse across full 6000ms
        if (!dead && dt > 0 && t >= d.nextRimT && t < 5.95 && d.sid != null) {
          k.pulseRim(d.sid, PAL.ghost.hexMid, 0.65, 0.34);
          d.nextRimT = t + 0.28;
        }

        // Beat 1-2 timeclock dial at feet
        if (d.clockDial) {
          const dialOp = dead ? 0 : (1.0 - smoothstep(0.18, 0.42, t)) * (0.75 + 0.6 * beats.climax);
          const ds = lerp(0.95, 1.55, easeOutExpo(clamp01(t / 0.18))) * d.rigScale;
          d.clockDial
            .setVisible(dialOp > 0.01)
            .setPos(d.cx, 0.04, d.cz)
            .setScale(ds, ds, 1)
            .setOpacity(dialOp)
            .setTime(t);
        }

        // Beat 3-5 envelope for trails & ghostly shell
        const activeEnv = dead ? 0 : smoothstep(0.03, 0.09, t) * (1.0 - beats.aftermath);
        const hdrNow = lerp(1.65, PAL.ghost.hdr, beats.climax);
        const speedMul = 0.72 + 0.45 * clamp01(d.speed / 6.0);
        const scrubReset = dt === 0 || d.lastT > t || moveDist > 2.5;

        // Resolve shoulder / hand and twin heel anchors
        if (d.sid != null && e) {
          k.socketPos(d.sid, 'hand_l', _vA);
          k.socketPos(d.sid, 'hand_r', _vB);
        } else {
          _vA.set(d.cx - rightX * 0.34 * d.rigScale, r.chestY + 0.12, d.cz - rightZ * 0.34 * d.rigScale);
          _vB.set(d.cx + rightX * 0.34 * d.rigScale, r.chestY + 0.12, d.cz + rightZ * 0.34 * d.rigScale);
        }

        updateGhostTendril(
          d.trailHandL, _vA.x, _vA.y, _vA.z, 0.20, 0.0,
          activeEnv, speedMul, d.rigScale, scrubReset,
          d.velX, d.velZ, rightX, rightZ, d.speed, t, beats.aftermath, hdrNow, ctx.cameraPos,
        );
        updateGhostTendril(
          d.trailHandR, _vB.x, _vB.y, _vB.z, 0.20, 1.57,
          activeEnv, speedMul, d.rigScale, scrubReset,
          d.velX, d.velZ, rightX, rightZ, d.speed, t, beats.aftermath, hdrNow, ctx.cameraPos,
        );
        updateGhostTendril(
          d.trailFootL, d.cx - rightX * 0.24 * d.rigScale, 0.14, d.cz - rightZ * 0.24 * d.rigScale, 0.17, 3.14,
          activeEnv, speedMul, d.rigScale, scrubReset,
          d.velX, d.velZ, rightX, rightZ, d.speed, t, beats.aftermath, hdrNow, ctx.cameraPos,
        );
        updateGhostTendril(
          d.trailFootR, d.cx + rightX * 0.24 * d.rigScale, 0.14, d.cz + rightZ * 0.24 * d.rigScale, 0.17, 4.71,
          activeEnv, speedMul, d.rigScale, scrubReset,
          d.velX, d.velZ, rightX, rightZ, d.speed, t, beats.aftermath, hdrNow, ctx.cameraPos,
        );

        // Trailing ghostly Fresnel contour shell confirming unit-collision phasing
        if (d.ghostShell) {
          const pulse = 0.72 + 0.28 * Math.sin(t * 7.5);
          const shOp = activeEnv * 0.42 * pulse;
          const backOff = (0.28 + 0.18 * clamp01(d.speed / 5.0)) * d.rigScale;
          d.ghostShell
            .setVisible(shOp > 0.01)
            .setPos(d.cx - d.velX * backOff, 0.05, d.cz - d.velZ * backOff)
            .setRot(0, yaw, 0)
            .setScale(0.76 * d.rigScale, 1.45 * d.rigScale, 0.88 * d.rigScale)
            .setOpacity(shOp)
            .setDissolve(beats.aftermath)
            .setHdr(hdrNow)
            .setTime(t);
        }

        // Beat 2 forward cyan velocity chevrons (+ periodic slipstream flares)
        if (d.chevrons) {
          const introOp = (1.0 - smoothstep(0.16, 0.36, t));
          const slipPhase = (t % 1.2) / 1.2;
          const slipOp = t > 0.4 && t < 5.85 ? Math.sin(clamp01(slipPhase / 0.28) * Math.PI) * 0.55 : 0;
          const cOp = dead ? 0 : Math.max(introOp, slipOp) * (1.0 - beats.aftermath);
          const pairs = d.chevCount >> 1;
          for (let p = 0; p < pairs; p += 1) {
            const iL = p * 2;
            const iR = iL + 1;
            if (cOp <= 0.02) {
              d.chevrons.setInstance(iL, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.ghost.mid, 0);
              d.chevrons.setInstance(iR, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.ghost.mid, 0);
              continue;
            }
            const fwd = (0.45 + p * 0.42 + (introOp > slipOp ? t * 2.2 : slipPhase * 1.4)) * d.rigScale;
            const px = d.cx + d.velX * fwd;
            const pz = d.cz + d.velZ * fwd;
            const py = r.chestY * 0.72;
            const len = 0.38 * cOp * d.rigScale;
            const th = 0.085 * cOp * d.rigScale;
            const lat = 0.14 * d.rigScale;
            const col = p === 0 ? PAL.ghost.core : PAL.ghost.mid;
            d.chevrons.setInstance(iL, px - rightX * lat, py, pz - rightZ * lat, HALF_PI, 0, -(yaw + 0.65), th, len, th, col, hdrNow);
            d.chevrons.setInstance(iR, px + rightX * lat, py, pz + rightZ * lat, HALF_PI, 0, -(yaw - 0.65), th, len, th, col, hdrNow);
          }
        }

        // Beat 5: 10 seeded cyan clock-out motes drifting behind at t >= 5.95
        if (t >= 5.95 && !d.endCaptured) {
          d.endX = d.cx;
          d.endZ = d.cz;
          d.endCaptured = true;
        } else if (t < 5.95) {
          d.endX = d.cx;
          d.endZ = d.cz;
          d.endCaptured = false;
        }
        if (d.clockOutMotes) {
          const mU = clamp01((t - 5.95) / 0.55);
          for (let i = 0; i < d.moteCount; i += 1) {
            if (dead || mU <= 0.001 || mU >= 0.999) {
              d.clockOutMotes.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.ghost.mid, 0);
              continue;
            }
            const h1 = hash01(i * 3, d.moteSeed);
            const h2 = hash01(i * 3 + 1, d.moteSeed);
            const h3 = hash01(i * 3 + 2, d.moteSeed);
            const ang = h1 * TWO_PI;
            const spread = (0.25 + h2 * 0.65) * d.rigScale;
            const driftBack = (0.4 + h3 * 1.2) * mU * d.rigScale;
            const px = d.endX + Math.cos(ang) * spread - d.velX * driftBack;
            const py = 0.25 + h3 * r.headY * 0.85 + mU * (0.45 + h1 * 0.65);
            const pz = d.endZ + Math.sin(ang) * spread - d.velZ * driftBack;
            const env = Math.sin(mU * Math.PI);
            const ms = (0.14 + 0.14 * h2) * env * d.rigScale;
            d.clockOutMotes.setInstance(
              i, px, py, pz, 0, 0, 0, ms, ms, ms,
              (i & 1) ? PAL.ghost.core : PAL.ghost.mid,
              1.9 * (1.0 - 0.5 * mU),
            );
          }
        }

        d.lastT = t;
      },
      onDispose(ctx) {
        if (ctx.data.sid != null && activeGhost.get(ctx.data.sid) === handle) {
          activeGhost.delete(ctx.data.sid);
        }
      },
    });

    if (sid != null && handle) activeGhost.set(sid, handle);
    return true;
  },
};

// ===========================================================================
// 4. BARRIER — Ctrl+Z (`Curved Refractive Dome/Wall`, 2500ms Geodesic Shield)
// ===========================================================================
const barrier = {
  upgraded: true,
  topology: 'Curved Refractive Dome/Wall',
  cast(k, m) {
    if (!k || typeof k.spawnEffect !== 'function') return true;
    const sid = m ? m.sid : null;
    if (sid != null) {
      const prev = activeBarrier.get(sid);
      if (prev && prev.isAlive()) prev.stop();
    }

    const x0 = (fin(m && m.x0) ? m.x0 : 0) * S;
    const z0 = (fin(m && m.y0) ? m.y0 : 0) * S;
    const rig = resolveRigMetrics(k, sid, x0, z0);

    if (sid != null) k.pulseRim(sid, PAL.barrier.hexMid, 1.3, 0.22);
    k.bloomPulse(0.46, 0.18);
    k.lightWorld(rig.chestX, 1.0, rig.chestZ, PAL.barrier.hexMid, 11, 0.24);
    resetImpOpts(rig.chestX, rig.chestY, rig.chestZ, 0.20, PAL.barrier.mid, PAL.barrier.core);
    _impOpts.shockwave = 0.22;
    _impOpts.shockDur = 0.18;
    _impOpts.bubbleDistort = 0.16;
    _impOpts.bubbleRadius = 0.14;
    k.impactPost(_impOpts);

    const handle = k.spawnEffect({
      dur: 2.95,
      priority: P_SPELL,
      instant: true,
      buildupEnd: 0,
      telegraphEnd: 0,
      holdStart: 0,
      holdEnd: 0,
      climaxEnd: 0.12,
      sustainEnd: 2.50,
      hdrPeak: PAL.barrier.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sid = sid;
        d.cx = rig.feetX;
        d.cz = rig.feetZ;
        d.chestY = rig.chestY;
        d.rigScale = rig.scale;
        d.shardSeed = (ctx.rng() * 100000) | 0;
        d.shardCount = k.lite ? 9 : 14;
        d.hitPulse = 0;
        d.hadShield = false;
        d.prevShield = 0;
        d.prevHp = 0;
        d.breakT = 2.50;
        d.brokenEarly = false;

        const initE = sid != null ? k.ent(sid) : null;
        if (initE) {
          d.prevShield = fin(initE.shield) ? initE.shield : 0;
          d.prevHp = fin(initE.hp) ? initE.hp : 0;
          d.hadShield = d.prevShield > 1;
        }

        // Primary geodesic refraction cupola with DEPTH_FADE_GLSL floor seam
        d.dome = ctx.mesh('dome', 'energyDome', {
          base: PAL.barrier.dark,
          rim: PAL.barrier.mid,
          hot: PAL.barrier.core,
          fresnelPower: 2.35,
          contactWidth: 0.65,
          hdrBoost: 1.7,
          additive: false,
        });

        // Inner/outer faceted icosahedral geodesic lattice (pulses brightly on hit)
        d.facetShell = ctx.mesh('solid', 'icosahedron', {
          dark: PAL.barrier.dark,
          mid: PAL.barrier.mid,
          core: PAL.barrier.core,
          fresnelPower: 2.9,
          contactWidth: 0.55,
          hdrBoost: 1.6,
          additive: true,
        });

        // Ground-pinned ice-blue hex floor perimeter ring at feet (y = 0.04)
        d.floorHex = ctx.mesh('sigil', 'plane', {
          style: 0,
          primary: PAL.barrier.mid,
          secondary: PAL.barrier.dark,
          core: PAL.barrier.core,
          spinDir: -0.65,
        });
        if (d.floorHex) d.floorHex.setRot(-HALF_PI, 0, 0).setPos(d.cx, 0.04, d.cz);

        // Curved counter-clockwise Ctrl+Z reverse-arrow emblem on front face
        d.undoArc = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.barrier.dark,
          mid: PAL.barrier.mid,
          hot: PAL.barrier.core,
          scrollSpeed: -2.6,
          hdrBoost: 2.1,
        });
        d.undoHead = ctx.swarmInstanced('shard', {
          mode: 'custom',
          count: 1,
          life: 2.95,
          colorA: PAL.barrier.core,
          colorB: PAL.barrier.mid,
          hdr: PAL.barrier.hdr,
        });

        // 14 seeded pale-blue hexagonal tile shards (Beat 1 inward snap + Beat 5 shatter)
        d.shards = ctx.swarmInstanced('shard', {
          mode: 'custom',
          count: d.shardCount,
          life: 2.95,
          colorA: PAL.barrier.mid,
          colorB: PAL.barrier.core,
          hdr: 1.9,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const e = d.sid != null ? k.ent(d.sid) : null;
        const r = resolveRigMetrics(k, d.sid, d.cx, d.cz);
        d.cx = r.feetX;
        d.cz = r.feetZ;
        d.chestY = r.chestY;
        d.rigScale = r.scale;
        const sc = d.rigScale;

        // Live damage hit-reaction ripple & early shield-break detection
        if (e && dt > 0) {
          const curSh = fin(e.shield) ? e.shield : 0;
          const curHp = fin(e.hp) ? e.hp : 0;
          if (curSh > 1) d.hadShield = true;
          if (curSh < d.prevShield - 1 || curHp < d.prevHp - 1) {
            d.hitPulse = 1.0;
          }
          if (!d.brokenEarly && t > 0.18 && t < 2.45 && (e.dead || (d.hadShield && curSh <= 0.5))) {
            d.brokenEarly = true;
            d.breakT = t;
          }
          d.prevShield = curSh;
          d.prevHp = curHp;
          d.hitPulse = Math.max(0, d.hitPulse - dt * 5.2);
        } else if (dt === 0) {
          // Reset early-break state cleanly when timeline is scrubbed backward
          if (t < d.breakT) {
            d.brokenEarly = false;
            d.breakT = 2.50;
          }
        }

        const shatterStart = d.breakT;
        const shatterU = clamp01((t - shatterStart) / 0.45);
        const isShattering = t >= shatterStart;
        const lockU = easeOutBack(clamp01(0.28 + t / 0.085));
        const activeOp = isShattering ? (1.0 - smoothstep(0.0, 0.14, shatterU)) : 1.0;
        const hdrNow = lerp(1.55, PAL.barrier.hdr, Math.max(beats.climax, d.hitPulse));

        // Primary geodesic refraction dome tightly framing champion
        if (d.dome) {
          const domeR = 1.08 * sc * lerp(0.72, 1.0, lockU) * (1.0 + d.hitPulse * 0.06);
          const domeH = 1.62 * sc * lerp(0.75, 1.0, lockU);
          d.dome
            .setVisible(activeOp > 0.01)
            .setPos(d.cx, r.feetY, d.cz)
            .setRot(0, -t * 0.45, 0)
            .setScale(domeR, domeH, domeR)
            .setOpacity(activeOp * (0.86 + 0.14 * d.hitPulse))
            .setDissolve(isShattering ? shatterU * 1.4 : 0)
            .setHdr(hdrNow)
            .setTime(t);
        }

        // Faceted icosahedral refraction wireframe/lattice + hit-reaction flash
        if (d.facetShell) {
          const fOp = activeOp * (0.28 + 0.42 * beats.climax + 0.55 * d.hitPulse);
          const fScl = 2.02 * sc * lerp(0.78, 1.0, lockU) * (1.0 + d.hitPulse * 0.09);
          d.facetShell
            .setVisible(fOp > 0.01)
            .setPos(d.cx, d.chestY + 0.05, d.cz)
            .setRot(t * 0.35, -t * 0.65, 0)
            .setScale(fScl, fScl * 1.12, fScl)
            .setOpacity(fOp)
            .setDissolve(isShattering ? shatterU * 1.5 : 0)
            .setHdr(hdrNow)
            .setTime(t);
        }

        // Floor perimeter hex ring at feet
        if (d.floorHex) {
          const flOp = isShattering ? (1.0 - shatterU) : (0.72 + 0.35 * beats.climax + 0.3 * d.hitPulse);
          const flS = 2.15 * sc * lerp(0.85, 1.0, lockU);
          d.floorHex
            .setVisible(flOp > 0.01)
            .setPos(d.cx, r.feetY, d.cz)
            .setScale(flS, flS, 1)
            .setOpacity(flOp)
            .setTime(t);
        }

        // Curved counter-clockwise Ctrl+Z undo arrow embossed on camera-facing front of dome
        _dir.subVectors(ctx.cameraPos, _vA.set(d.cx, d.chestY, d.cz));
        _dir.y = 0;
        if (_dir.lengthSq() < 1e-5) _dir.set(0, 0, 1);
        else _dir.normalize();
        const frontYaw = Math.atan2(_dir.x, _dir.z);
        const frontX = d.cx + _dir.x * (0.98 * sc);
        const frontZ = d.cz + _dir.z * (0.98 * sc);
        const frontY = d.chestY + 0.14 * sc;

        if (d.undoArc) {
          const uOp = activeOp * (0.85 + 0.15 * Math.sin(t * 6.0));
          const uScl = 0.46 * sc * lerp(0.4, 1.0, lockU);
          if (uOp > 0.01) {
            d.undoArc
              .setVisible(true)
              .setPos(frontX, frontY, frontZ)
              .setScale(uScl, uScl, uScl)
              .setOpacity(uOp)
              .setDissolve(isShattering ? shatterU * 1.5 : 0)
              .setHdr(hdrNow)
              .setTime(t);
            d.undoArc.mesh.lookAt(ctx.cameraPos);
            d.undoArc.mesh.rotateX(HALF_PI);
            d.undoArc.mesh.rotateY(0.55 + beats.climax * 0.45);
          } else {
            d.undoArc.setVisible(false);
          }
        }
        if (d.undoHead) {
          if (activeOp > 0.02) {
            const rx = -_dir.z;
            const rz = _dir.x;
            const headS = 0.24 * sc * lerp(0.4, 1.0, lockU);
            d.undoHead.setInstance(
              0,
              frontX - rx * 0.34 * sc,
              frontY + 0.24 * sc,
              frontZ - rz * 0.34 * sc,
              0.4, frontYaw, 1.05,
              headS, headS * 1.35, headS * 0.55,
              PAL.barrier.core,
              hdrNow,
            );
          } else {
            d.undoHead.setInstance(0, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.barrier.core, 0);
          }
        }

        // 14 seeded pale-blue hexagonal tile shards: Beat 1 radial snap-in + Beat 5 shatter
        if (d.shards) {
          const pullPhase = t < 0.065;
          const pullU = clamp01(t / 0.055);
          for (let i = 0; i < d.shardCount; i += 1) {
            const h1 = hash01(i * 4, d.shardSeed);
            const h2 = hash01(i * 4 + 1, d.shardSeed);
            const h3 = hash01(i * 4 + 2, d.shardSeed);
            const h4 = hash01(i * 4 + 3, d.shardSeed);
            const az = (i / d.shardCount) * TWO_PI + (h1 - 0.5) * 0.35;
            const elev = 0.22 + h2 * 0.72;
            const nx = Math.cos(az) * Math.cos(elev * 0.85);
            const ny = Math.sin(elev * 1.15);
            const nz = Math.sin(az) * Math.cos(elev * 0.85);

            if (pullPhase) {
              const rPull = lerp(1.75, 0.96, easeOutExpo(pullU)) * sc;
              const s = 0.22 * sc * Math.sin(pullU * Math.PI);
              d.shards.setInstance(
                i,
                d.cx + nx * rPull,
                0.18 + ny * rPull * 0.95,
                d.cz + nz * rPull,
                h1 * 3 + t * 5, az, h2 * 3,
                s * 1.4, s * 0.65, s * 1.4,
                (i & 1) ? PAL.barrier.core : PAL.barrier.mid,
                1.85,
              );
            } else if (isShattering && shatterU < 0.99) {
              const burstR = (1.02 + easeOutExpo(shatterU) * (0.95 + h3 * 0.95)) * sc;
              const dropY = -0.55 * shatterU * shatterU;
              const fade = 1.0 - smoothstep(0.38, 1.0, shatterU);
              const s = (0.18 + 0.14 * h4) * sc * fade;
              d.shards.setInstance(
                i,
                d.cx + nx * burstR,
                Math.max(0.06, 0.24 + ny * burstR * 0.95 + dropY),
                d.cz + nz * burstR,
                h1 * 6 + shatterU * (6 + h2 * 6),
                az + shatterU * (4 + h3 * 5),
                h4 * 6 + shatterU * 5,
                s * 1.45, s * 0.55, s * 1.45,
                (i % 3 === 0) ? PAL.barrier.core : PAL.barrier.mid,
                lerp(PAL.barrier.hdr, 0.8, shatterU),
              );
            } else {
              d.shards.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.barrier.mid, 0);
            }
          }
        }
      },
      onDispose(ctx) {
        if (ctx.data.sid != null && activeBarrier.get(ctx.data.sid) === handle) {
          activeBarrier.delete(ctx.data.sid);
        }
      },
    });

    if (sid != null && handle) activeBarrier.set(sid, handle);
    return true;
  },
};

// ===========================================================================
// 5. IGNITE — Escalate (`Flocking Swarm`, 45 Flame-Slips + Anti-Heal Sigil)
// ===========================================================================
const ignite = {
  upgraded: true,
  topology: 'Flocking Swarm',
  cast(k, m) {
    if (!k || typeof k.spawnEffect !== 'function') return true;
    const sid = m ? m.sid : null;
    const tid = resolveTargetId(m);
    if (tid != null) {
      const prev = activeIgnite.get(tid);
      if (prev && prev.isAlive()) prev.stop();
    }

    const x0 = (fin(m && m.x0) ? m.x0 : 0) * S;
    const z0 = (fin(m && m.y0) ? m.y0 : 0) * S;
    const x1 = fin(m && m.x1) ? m.x1 * S : x0;
    const z1 = fin(m && m.y1) ? m.y1 * S : z0;

    const targRig = resolveRigMetrics(k, tid, x1, z1);
    const tx = targRig.feetX;
    const ty = targRig.chestY;
    const tz = targRig.feetZ;

    // Caster subtle hand flick without interrupting champion ability animations
    if (sid != null) {
      k.pulseRim(sid, PAL.ignite.hexMid, 1.1, 0.18);
      k.recoil(sid, 'spell', 0.25);
    }
    if (tid != null) {
      k.pulseRim(tid, PAL.ignite.hexMid, 1.4, 0.26);
    }
    k.bloomPulse(0.48, 0.20);
    k.lightWorld(tx, 1.1, tz, PAL.ignite.hexMid, 12, 0.26);
    resetImpOpts(tx, ty, tz, 0.30, PAL.ignite.mid, PAL.ignite.core);
    _impOpts.heatHaze = 0.24;
    _impOpts.flash = 0.16;
    k.impactPost(_impOpts);

    // Resolve caster hand_r origin for Beat 1 escalation ping
    let handX = x0;
    let handY = 0.82;
    let handZ = z0;
    if (sid != null && k.ent(sid)) {
      k.socketPos(sid, 'hand_r', _vA);
      handX = _vA.x;
      handY = _vA.y;
      handZ = _vA.z;
    }

    const handle = k.spawnEffect({
      dur: 5.55,
      priority: P_SPELL,
      instant: true,
      buildupEnd: 0,
      telegraphEnd: 0,
      holdStart: 0,
      holdEnd: 0,
      climaxEnd: 0.14,
      sustainEnd: 5.00,
      hdrPeak: PAL.ignite.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sid = sid;
        d.tid = tid;
        d.hx = handX;
        d.hy = handY;
        d.hz = handZ;
        d.tx = tx;
        d.tz = tz;
        d.tChestY = targRig.chestY;
        d.tHeadY = targRig.headY;
        d.rigScale = targRig.scale;
        d.slipCount = k.lite ? 24 : 45;
        d.ashCount = k.lite ? 8 : 14;
        d.swarmSeed = (ctx.rng() * 100000) | 0;
        d.extinguishT = 5.00;
        d.extinguishedEarly = false;
        d.lastTickIdx = 0;

        // Beat 1: Sharp 55ms escalation ping beam from caster hand_r -> target chest
        d.pingBeam = ctx.mesh('beam', 'beam', {
          dark: PAL.ignite.dark,
          mid: PAL.ignite.mid,
          core: PAL.ignite.core,
          scrollSpeed: 5.0,
          hdrBoost: 2.3,
        });

        // Beat 2: Blazing orange-red target-lock bracket at target feet
        d.lockBracket = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.ignite.mid,
          secondary: PAL.ignite.dark,
          core: PAL.ignite.core,
          spinDir: 0.35,
        });
        if (d.lockBracket) d.lockBracket.setRot(-HALF_PI, 0, 0).setPos(tx, 0.04, tz);

        // Ground ember vortex beneath target feet
        d.emberVortex = ctx.mesh('vortex', 'polarRing', {
          outer: PAL.ignite.dark,
          mid: PAL.ignite.mid,
          inner: PAL.ignite.mid,
          hot: PAL.ignite.core,
          swirlTwist: 3.1,
          spinSpeed: 2.4,
          radialSpeed: -0.4,
          flowStrength: 0.18,
          hdrBoost: 1.55,
          additive: false,
        });

        // Beat 4: 45-slip (24 mobile) "URGENT CC: VP" fiery memo-slip tornado (single InstancedMesh bank)
        d.slips = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: d.slipCount,
          life: 5.55,
          colorA: PAL.ignite.mid,
          colorB: PAL.ignite.core,
          hdr: 1.85,
        });

        // Beat 4-5: Cracked anti-heal heart sigil hovering beside target head (6 shards)
        d.heart = ctx.swarmInstanced('shard', {
          mode: 'custom',
          count: 6,
          life: 5.55,
          colorA: PAL.ignite.crack,
          colorB: PAL.ignite.core,
          hdr: 2.1,
        });

        // Beat 5: 14 seeded drifting charred ash embers
        d.ash = ctx.swarmInstanced('glint', {
          mode: 'custom',
          count: d.ashCount,
          life: 5.55,
          colorA: PAL.ignite.mid,
          colorB: PAL.ignite.dark,
          hdr: 1.6,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        const te = d.tid != null ? k.ent(d.tid) : null;
        const tr = resolveRigMetrics(k, d.tid, d.tx, d.tz);
        d.tx = tr.feetX;
        d.tz = tr.feetZ;
        d.tChestY = tr.chestY;
        d.tHeadY = tr.headY;
        d.rigScale = tr.scale;
        const sc = d.rigScale;

        // Extinguish immediately if target dies early
        if (te && te.dead && !d.extinguishedEarly && t < 4.95) {
          d.extinguishedEarly = true;
          d.extinguishT = t;
        } else if (dt === 0 && t < d.extinguishT) {
          d.extinguishedEarly = false;
          d.extinguishT = 5.00;
        }

        const coolStart = d.extinguishT;
        const coolU = clamp01((t - coolStart) / 0.55);
        const isCooling = t >= coolStart;
        const aliveOp = 1.0 - coolU;

        // Pulse brighter every 1000ms authoritative DoT tick
        const tickIdx = Math.floor(t);
        const tickFrac = t - tickIdx;
        const tickPulse = !isCooling ? Math.exp(-tickFrac * 6.0) : 0;
        if (dt > 0 && !isCooling && tickIdx > d.lastTickIdx && tickIdx >= 1 && tickIdx <= 4 && d.tid != null) {
          k.pulseRim(d.tid, PAL.ignite.hexMid, 1.15, 0.22);
          d.lastTickIdx = tickIdx;
        } else if (dt === 0) {
          d.lastTickIdx = tickIdx;
        }

        const hdrNow = lerp(1.55, PAL.ignite.hdr, Math.max(beats.climax, tickPulse * 0.72));

        // Beat 1: 55ms escalation ping beam from caster hand_r -> target chest
        if (d.pingBeam) {
          const pOp = t < 0.14 ? (1.0 - smoothstep(0.055, 0.14, t)) : 0;
          if (pOp > 0.01) {
            if (d.sid != null && k.ent(d.sid)) {
              k.socketPos(d.sid, 'hand_r', _vA);
              d.hx = _vA.x;
              d.hy = _vA.y;
              d.hz = _vA.z;
            }
            orientBeam(d.pingBeam, d.hx, d.hy, d.hz, d.tx, d.tChestY, d.tz, 0.55 * pOp);
            d.pingBeam
              .setOpacity(pOp)
              .setProgress(clamp01(t / 0.05))
              .setDissolve(smoothstep(0.06, 0.14, t))
              .setHdr(PAL.ignite.hdr)
              .setTime(t);
          } else {
            d.pingBeam.setVisible(false);
          }
        }

        // Beat 2: Target-lock bracket at feet + subtle tick pulse
        if (d.lockBracket) {
          const introBracket = 1.0 - smoothstep(0.08, 0.24, t);
          const bOp = Math.max(introBracket, tickPulse * 0.45 * (1.0 - coolU));
          const bs = lerp(1.95, 1.35, easeOutExpo(clamp01(t / 0.07))) * sc;
          d.lockBracket
            .setVisible(bOp > 0.01)
            .setPos(d.tx, tr.feetY, d.tz)
            .setScale(bs, bs, 1)
            .setOpacity(bOp)
            .setTime(t);
        }

        // Ground ember vortex
        if (d.emberVortex) {
          const vOp = aliveOp * (0.68 + 0.32 * tickPulse);
          const vr = (0.95 + 0.18 * tickPulse) * sc;
          d.emberVortex
            .setVisible(vOp > 0.01)
            .setPos(d.tx, tr.feetY, d.tz)
            .setScale(vr, 1.0, vr)
            .setOpacity(vOp)
            .setDissolve(coolU)
            .setHdr(hdrNow)
            .setTime(t);
        }

        // Beat 4: 45-slip (24 mobile) fiery escalation memo-slip tornado
        if (d.slips) {
          const colH = (d.tHeadY + 0.45) * 1.05;
          for (let i = 0; i < d.slipCount; i += 1) {
            const h1 = hash01(i * 4, d.swarmSeed);
            const h2 = hash01(i * 4 + 1, d.swarmSeed);
            const h3 = hash01(i * 4 + 2, d.swarmSeed);
            const h4 = hash01(i * 4 + 3, d.swarmSeed);

            // Staggered burn-down erosion during Beat 5
            const burnMask = isCooling ? (1.0 - smoothstep(h1 * 0.45, h1 * 0.45 + 0.55, coolU)) : 1.0;
            const env = smoothstep(0.035, 0.11, t) * burnMask;
            if (env <= 0.01) {
              d.slips.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.ignite.dark, 0);
              continue;
            }

            const riseRate = 0.55 + h2 * 0.65;
            const riseU = (t * riseRate + h1) % 1.0;
            const spiralAng = h3 * TWO_PI + t * (4.4 + h4 * 2.2) + riseU * 4.8;
            const funnelR = (0.42 + 0.48 * riseU + 0.12 * Math.sin(t * 7.0 + h1 * 6.0)) * sc;
            const px = d.tx + Math.cos(spiralAng) * funnelR;
            const py = 0.12 + riseU * colH;
            const pz = d.tz + Math.sin(spiralAng) * funnelR;

            const lifeEnv = Math.sin(riseU * Math.PI);
            const cardS = (0.16 + 0.11 * h4) * sc * env * (0.35 + 0.65 * lifeEnv);

            // 3-value ramp: charred dark paper bottom/cool -> searing orange mid -> burning tips HDR
            let col = PAL.ignite.mid;
            let sHdr = 1.35 + 0.65 * tickPulse;
            if (isCooling && coolU > 0.35) {
              col = PAL.ignite.dark;
              sHdr = 0.75;
            } else if (riseU > 0.68 || (i % 5 === 0 && tickPulse > 0.35) || beats.climax > 0.35) {
              col = PAL.ignite.core;
              sHdr = lerp(1.75, PAL.ignite.hdr, Math.max(beats.climax, tickPulse * 0.85));
            } else if (riseU < 0.22) {
              col = PAL.ignite.dark;
              sHdr = 0.9;
            }

            // Thin fluttering memo-slip aspect ratio
            d.slips.setInstance(
              i,
              px, py, pz,
              0.45 + Math.sin(t * 8.0 + h2 * 6.0) * 0.55,
              -spiralAng + HALF_PI,
              Math.cos(t * 6.5 + h3 * 6.0) * 0.45,
              cardS * 1.15,
              cardS * 1.45,
              cardS * 0.14,
              col,
              sHdr,
            );
          }
        }

        // Beat 4-5: Cracked anti-heal heart sigil hovering beside target head
        if (d.heart) {
          const hOp = smoothstep(0.05, 0.14, t) * (1.0 - smoothstep(0.15, 0.85, coolU));
          if (hOp <= 0.01) {
            for (let i = 0; i < 6; i += 1) {
              d.heart.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.ignite.dark, 0);
            }
          } else {
            _dir.subVectors(ctx.cameraPos, _vA.set(d.tx, d.tHeadY + 0.42, d.tz));
            _dir.y = 0;
            if (_dir.lengthSq() < 1e-5) _dir.set(0, 0, 1);
            else _dir.normalize();
            const fYaw = Math.atan2(_dir.x, _dir.z);
            const rx = -_dir.z;
            const rz = _dir.x;

            const bob = Math.sin(t * 4.5) * 0.05;
            const hx = d.tx + rx * (0.58 * sc);
            const hy = d.tHeadY + 0.42 * sc + bob;
            const hz = d.tz + rz * (0.58 * sc);
            const split = isCooling ? easeOutQuad(coolU) * 0.36 * sc : 0.025 * sc;
            const beatS = (1.0 + 0.16 * tickPulse) * hOp * sc;

            // Left upper heart lobe & left lower tip
            d.heart.setInstance(0, hx - rx * (0.11 * sc + split), hy + 0.09 * sc, hz - rz * (0.11 * sc + split), 0, fYaw, 0.48, 0.28 * beatS, 0.24 * beatS, 0.16 * beatS, PAL.ignite.crack, 1.35);
            d.heart.setInstance(1, hx - rx * (0.06 * sc + split), hy - 0.09 * sc, hz - rz * (0.06 * sc + split), 0, fYaw, -0.52, 0.22 * beatS, 0.28 * beatS, 0.15 * beatS, PAL.ignite.dark, 0.95);
            // Right upper heart lobe & right lower tip
            d.heart.setInstance(2, hx + rx * (0.11 * sc + split), hy + 0.09 * sc, hz + rz * (0.11 * sc + split), 0, fYaw, -0.48, 0.28 * beatS, 0.24 * beatS, 0.16 * beatS, PAL.ignite.crack, 1.35);
            d.heart.setInstance(3, hx + rx * (0.06 * sc + split), hy - 0.09 * sc, hz + rz * (0.06 * sc + split), 0, fYaw, 0.52, 0.22 * beatS, 0.28 * beatS, 0.15 * beatS, PAL.ignite.dark, 0.95);
            // Jagged glowing amber-white fracture crack bisecting the heart
            const crackOp = isCooling ? (1.0 - smoothstep(0.0, 0.45, coolU)) : 1.0;
            d.heart.setInstance(4, hx, hy + 0.07 * sc, hz, 0, fYaw, 0.28, 0.07 * beatS * crackOp, 0.22 * beatS * crackOp, 0.18 * beatS * crackOp, PAL.ignite.core, hdrNow);
            d.heart.setInstance(5, hx, hy - 0.07 * sc, hz, 0, fYaw, -0.32, 0.07 * beatS * crackOp, 0.22 * beatS * crackOp, 0.18 * beatS * crackOp, PAL.ignite.mid, hdrNow);
          }
        }

        // Beat 5: 14 seeded rising charred ash embers
        if (d.ash) {
          for (let i = 0; i < d.ashCount; i += 1) {
            if (!isCooling || coolU >= 0.99) {
              d.ash.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.ignite.dark, 0);
              continue;
            }
            const h1 = hash01(i * 3 + 17, d.swarmSeed);
            const h2 = hash01(i * 3 + 18, d.swarmSeed);
            const h3 = hash01(i * 3 + 19, d.swarmSeed);
            const ang = h1 * TWO_PI + coolU * 2.2;
            const rad = (0.35 + h2 * 0.72 + coolU * 0.45) * sc;
            const px = d.tx + Math.cos(ang) * rad;
            const py = 0.25 + h3 * d.tHeadY + coolU * (1.15 + h1 * 0.95);
            const pz = d.tz + Math.sin(ang) * rad;
            const env = Math.sin(coolU * Math.PI);
            const s = (0.10 + 0.12 * h2) * sc * env;
            d.ash.setInstance(
              i, px, py, pz, 0, 0, 0, s, s, s,
              (i % 3 === 0) ? PAL.ignite.mid : PAL.ignite.dark,
              lerp(1.4, 0.65, coolU),
            );
          }
        }
      },
      onDispose(ctx) {
        if (ctx.data.tid != null && activeIgnite.get(ctx.data.tid) === handle) {
          activeIgnite.delete(ctx.data.tid);
        }
      },
    });

    if (tid != null && handle) activeIgnite.set(tid, handle);
    return true;
  },
};

// ===========================================================================
// 6. SMITE — kill -9 (`Stepped Fractal Arcs`, Sky-Drop SIGKILL Bolt + Heal)
// ===========================================================================
const smite = {
  upgraded: true,
  topology: 'Stepped Fractal Arcs',
  cast(k, m) {
    if (!k || typeof k.spawnEffect !== 'function') return true;
    const sid = m ? m.sid : null;
    const tid = resolveTargetId(m);
    const x0 = (fin(m && m.x0) ? m.x0 : 0) * S;
    const z0 = (fin(m && m.y0) ? m.y0 : 0) * S;
    const x1 = fin(m && m.x1) ? m.x1 * S : x0;
    const z1 = fin(m && m.y1) ? m.y1 * S : z0;

    const targRig = resolveRigMetrics(k, tid, x1, z1);
    const tx = targRig.feetX;
    const tz = targRig.feetZ;
    const tChestY = targRig.chestY;
    const tHeadY = targRig.headY;

    const selfRig = resolveRigMetrics(k, sid, x0, z0);
    const sx0 = selfRig.chestX;
    const sy0 = selfRig.chestY;
    const sz0 = selfRig.chestZ;

    if (sid != null) {
      k.pulseRim(sid, PAL.smite.hexMid, 1.3, 0.20);
      k.recoil(sid, 'spell', 0.25);
    }
    if (tid != null) {
      k.pulseRim(tid, PAL.smite.hexMid, 1.8, 0.26);
    }
    k.bloomPulse(0.55, 0.24);
    k.shake(0.14);
    k.lightWorld(tx, 1.5, tz, PAL.smite.hexMid, 16, 0.30);
    resetImpOpts(tx, 0.65, tz, 0.30, PAL.smite.mid, PAL.smite.core);
    _impOpts.shockwave = 0.45;
    _impOpts.shockDur = 0.24;
    _impOpts.colorWash = 0.22;
    _impOpts.impactFrame = 0.65;
    _impOpts.impactDur = 0.055;
    _impOpts.impactMode = 0;
    k.impactPost(_impOpts);

    const tFeetY = targRig.feetY;

    k.spawnEffect({
      dur: 1.35,
      priority: P_SPELL,
      instant: true,
      kind: 'smite',
      buildupEnd: 0,
      telegraphEnd: 0,
      holdStart: 0,
      holdEnd: 0,
      climaxEnd: 0.13,
      sustainEnd: 0.50,
      hdrPeak: PAL.smite.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sid = sid;
        d.tid = tid;
        d.tx = tx;
        d.tFeetY = tFeetY;
        d.tz = tz;
        d.tChestY = tChestY;
        d.tHeadY = tHeadY;
        d.sx = sx0;
        d.sy = sy0;
        d.sz = sz0;
        d.boltSeed = ((ctx.rng() * 100000) | 0) + 17;
        d.lastT = -1;
        d.siphonLanded = false;

        // Beat 1: Crimson [kill -9] reticle snapping directly over target head
        d.headReticle = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.smite.mid,
          secondary: PAL.smite.dark,
          core: PAL.smite.core,
          spinDir: 0.0,
        });

        // Beat 2: Razor crimson crosshair + X-bracket at target feet (r = 0.85 u)
        d.feetCross = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.smite.mid,
          secondary: PAL.smite.dark,
          core: PAL.smite.core,
          spinDir: 0.0,
        });
        if (d.feetCross) d.feetCross.setRot(-HALF_PI, 0, Math.PI * 0.25).setPos(tx, tFeetY, tz);

        // Beat 3-4: Colossal vertical 24fps crimson SIGKILL stepped lightning bolt + 2 side forks
        const boltPal = {
          outer: PAL.smite.dark,
          mid: PAL.smite.mid,
          hot: PAL.smite.core,
          scrollSpeed: 6.0,
          hdrBoost: PAL.smite.hdr,
        };
        d.boltMain = ctx.lightning(boltPal);
        d.boltForkA = ctx.lightning(boltPal);
        if (!k.lite) d.boltForkB = ctx.lightning(boltPal);

        // Beat 3-4: Expanding floor shockwave dome with DEPTH_FADE_GLSL seam
        d.shockDome = ctx.mesh('dome', 'domeHalf', {
          base: PAL.smite.dark,
          rim: PAL.smite.mid,
          hot: PAL.smite.core,
          fresnelPower: 2.0,
          contactWidth: 0.65,
          hdrBoost: 2.2,
          additive: true,
        });

        // Beat 4-5: Smoking blood-red killed scorch crater decal grounded at y = 0.04
        d.crater = ctx.mesh('vortex', 'polarRing', {
          outer: PAL.smite.dark,
          mid: PAL.smite.mid,
          inner: PAL.smite.mid,
          hot: PAL.smite.core,
          swirlTwist: 1.4,
          spinSpeed: 0.55,
          radialSpeed: 0.2,
          flowStrength: 0.14,
          hdrBoost: 1.65,
          additive: false,
        });

        // Beat 4-5: Bevel-cracked blood-red terminal prompt `>_` glyph inside crater (3 boxes)
        d.prompt = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 3,
          life: 1.35,
          colorA: PAL.smite.mid,
          colorB: PAL.smite.core,
          hdr: 2.4,
        });

        // Beat 4: 8% self-heal process-reclaim ribbon whipping from target -> caster chest
        d.siphonTrail = ctx.trail({
          outer: PAL.smite.dark,
          mid: PAL.smite.healMid,
          hot: PAL.smite.healCore,
          scrollSpeed: 4.2,
          hdrBoost: 2.1,
        });
        if (d.siphonTrail) {
          _vA.set(tx, tChestY, tz);
          d.siphonTrail.reset(_vA);
        }
        _origObj.x = tx;
        _origObj.y = tChestY;
        _origObj.z = tz;
        _targObj.x = sx0;
        _targObj.y = sy0;
        _targObj.z = sz0;
        d.siphonBeads = ctx.swarmInstanced('glint', {
          mode: 'arc',
          origin: _origObj,
          target: _targObj,
          delay: 0.01,
          life: 0.42,
          count: k.lite ? 5 : 8,
          height: 1.05,
          spread: 0.28,
          scaleMin: 0.14,
          scaleMax: 0.26,
          colorA: PAL.smite.mid,
          colorB: PAL.smite.healCore,
          hdr: 2.3,
        });

        // Beat 5: Thin depth-softened terminal smoke rising from crater
        d.smoke = ctx.mesh('smoke', 'plane', {
          shadow: PAL.smite.dark,
          lit: PAL.smite.smokeLit,
          softRange: 0.85,
        });

        // Beat 5: 16 seeded rising crimson-white sparks from crater
        _origObj.x = tx;
        _origObj.y = tFeetY + 0.14;
        _origObj.z = tz;
        d.sparks = ctx.burstInstanced('glint', {
          origin: _origObj,
          count: k.lite ? 10 : 16,
          delay: 0.0,
          life: 1.15,
          spreadRadius: 0.65,
          speedMin: 1.2,
          speedMax: 3.8,
          upMin: 1.6,
          upMax: 4.8,
          gravity: 2.4,
          drag: 2.0,
          scaleMin: 0.12,
          scaleMax: 0.25,
          colorA: PAL.smite.core,
          colorB: PAL.smite.mid,
          hdr: 2.5,
        });
      },
      onUpdate(t, dt, beats, ctx) {
        const d = ctx.data;
        if (d.sid != null && k.ent(d.sid)) {
          k.socketPos(d.sid, 'chest', _vA);
          d.sx = _vA.x;
          d.sy = _vA.y;
          d.sz = _vA.z;
        }

        const step24 = Math.floor(t * 24);
        const hdrNow = lerp(1.65, PAL.smite.hdr, beats.climax);
        const fy = d.tFeetY;

        // Instant Frame-0 kill confirmation head reticle & floor crosshair
        if (d.headReticle) {
          const rOp = t < 0.11 ? (1.0 - smoothstep(0.04, 0.11, t)) : 0;
          const rs = lerp(1.35, 0.92, easeOutExpo(clamp01(t / 0.06)));
          d.headReticle
            .setVisible(rOp > 0.01)
            .setPos(d.tx, d.tHeadY + 0.55, d.tz)
            .setScale(rs, rs, 1)
            .setOpacity(rOp)
            .setTime(t);
          if (rOp > 0.01) d.headReticle.mesh.lookAt(ctx.cameraPos);
        }

        // Floor razor crimson crosshair + X-bracket (grounded to riverbed/floor)
        if (d.feetCross) {
          const cOp = t < 0.12 ? (1.0 - smoothstep(0.04, 0.12, t)) : 0;
          const cs = 1.70 * lerp(1.18, 1.0, easeOutExpo(clamp01(t / 0.06)));
          d.feetCross
            .setVisible(cOp > 0.01)
            .setPos(d.tx, fy, d.tz)
            .setScale(cs, cs, 1)
            .setOpacity(cOp)
            .setTime(t);
        }

        // Frame-0 colossal vertical 14u SIGKILL stepped fractal bolt (24fps quantized)
        if (d.boltMain) {
          const bOp = 1.0 - smoothstep(0.20, 0.44, t);
          if (bOp > 0.01) {
            _vB.set(d.tx, fy + 14.0, d.tz);
            _vC.set(d.tx, fy, d.tz);
            _arcOpts.cameraPos = ctx.cameraPos;
            _arcOpts.seed = d.boltSeed + step24 * 37;
            _arcOpts.jitter = 0.78;
            _arcOpts.widthStart = 0.48 + 0.28 * beats.climax;
            _arcOpts.widthEnd = 0.32 + 0.18 * beats.climax;
            _arcOpts.archY = 0;
            d.boltMain
              .update(_vB, _vC, _arcOpts)
              .setOpacity(bOp)
              .setDissolve(smoothstep(0.24, 0.44, t))
              .setHdr(hdrNow)
              .setTime(t);
          } else {
            d.boltMain.setVisible(false);
          }
        }

        // 2 branching secondary 24fps side forks (instant Frame-0 strike)
        const forkOp = 1.0 - smoothstep(0.18, 0.38, t);
        if (d.boltForkA) {
          if (forkOp > 0.01) {
            _vB.set(d.tx + 0.18, fy + 7.6, d.tz - 0.15);
            _vC.set(d.tx + 1.05, fy + 0.02, d.tz - 0.78);
            _arcOpts.cameraPos = ctx.cameraPos;
            _arcOpts.seed = d.boltSeed + step24 * 53 + 101;
            _arcOpts.jitter = 0.58;
            _arcOpts.widthStart = 0.22;
            _arcOpts.widthEnd = 0.08;
            _arcOpts.archY = 0;
            d.boltForkA
              .update(_vB, _vC, _arcOpts)
              .setOpacity(forkOp * 0.9)
              .setDissolve(smoothstep(0.20, 0.38, t))
              .setHdr(hdrNow)
              .setTime(t);
          } else {
            d.boltForkA.setVisible(false);
          }
        }
        if (d.boltForkB) {
          if (forkOp > 0.01) {
            _vB.set(d.tx - 0.14, fy + 4.8, d.tz + 0.18);
            _vC.set(d.tx - 0.96, fy + 0.02, d.tz + 0.88);
            _arcOpts.cameraPos = ctx.cameraPos;
            _arcOpts.seed = d.boltSeed + step24 * 71 + 211;
            _arcOpts.jitter = 0.52;
            _arcOpts.widthStart = 0.20;
            _arcOpts.widthEnd = 0.07;
            _arcOpts.archY = 0;
            d.boltForkB
              .update(_vB, _vC, _arcOpts)
              .setOpacity(forkOp * 0.85)
              .setDissolve(smoothstep(0.20, 0.38, t))
              .setHdr(hdrNow)
              .setTime(t);
          } else {
            d.boltForkB.setVisible(false);
          }
        }

        // Expanding floor shockwave dome at instant Frame-0 strike climax
        if (d.shockDome) {
          const shU = clamp01(t / 0.26);
          const shOp = 1.0 - easeOutQuad(shU);
          if (shOp > 0.01) {
            const sr = lerp(0.45, 1.95, easeOutExpo(shU));
            d.shockDome
              .setVisible(true)
              .setPos(d.tx, fy, d.tz)
              .setScale(sr, lerp(1.15, 0.35, shU), sr)
              .setOpacity(shOp * 0.9)
              .setDissolve(shU)
              .setHdr(hdrNow)
              .setTime(t);
          } else {
            d.shockDome.setVisible(false);
          }
        }

        // Beat 4-5: Smoking blood-red killed scorch crater decal eroding rim-inward
        if (d.crater) {
          const crOp = 1.0 - smoothstep(0.95, 1.35, t);
          const crR = lerp(0.92, 1.55, easeOutExpo(clamp01(t / 0.14)));
          d.crater
            .setVisible(crOp > 0.01)
            .setPos(d.tx, fy, d.tz)
            .setScale(crR, 1.0, crR)
            .setOpacity(crOp * 0.95)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.55, 0.72, beats.aftermath) + beats.climax * 1.1)
            .setTime(t);
        }

        // Beat 4-5: Terminal prompt `>_` crater glyph (grounded to riverbed/floor)
        if (d.prompt) {
          const pOp = 1.0 - smoothstep(0.75, 1.25, t);
          if (pOp <= 0.01) {
            for (let i = 0; i < 3; i += 1) {
              d.prompt.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.smite.dark, 0);
            }
          } else {
            const blink = Math.sin(t * 22.0) > -0.25 ? 1.0 : 0.35;
            const gCol = beats.climax > 0.25 ? PAL.smite.core : PAL.smite.mid;
            const gHdr = lerp(2.2, 0.85, beats.aftermath) + beats.climax * 1.1;
            const s = pOp;
            const py = fy + 0.03;
            // `>` upper slash, `>` lower slash, `_` blinking cursor bar
            d.prompt.setInstance(0, d.tx - 0.26, py, d.tz - 0.14, 0, 0.58, 0, 0.42 * s, 0.05, 0.10 * s, gCol, gHdr);
            d.prompt.setInstance(1, d.tx - 0.26, py, d.tz + 0.14, 0, -0.58, 0, 0.42 * s, 0.05, 0.10 * s, gCol, gHdr);
            d.prompt.setInstance(2, d.tx + 0.24, py, d.tz + 0.22, 0, 0, 0, 0.38 * s * blink, 0.05, 0.10 * s, PAL.smite.core, gHdr * blink);
          }
        }

        // Beat 4: 8% self-heal process-reclaim ribbon whipping from target -> caster chest
        if (d.siphonBeads) {
          d.siphonBeads.setTarget(d.sx, d.sy, d.sz);
        }
        if (d.siphonTrail) {
          const sU = clamp01((t - 0.01) / 0.38);
          const sOp = t >= 0.01 ? (1.0 - smoothstep(0.36, 0.50, t)) : 0;
          if (sOp > 0.01) {
            const scrubReset = dt === 0 || d.lastT > t;
            if (scrubReset) {
              const u0 = Math.max(0, sU - 0.48);
              _vD.set(
                lerp(d.tx, d.sx, u0),
                lerp(d.tChestY, d.sy, u0) + Math.sin(u0 * Math.PI) * 1.1,
                lerp(d.tz, d.sz, u0),
              );
              d.siphonTrail.reset(_vD);
              for (let s = 1; s <= 10; s += 1) {
                const us = lerp(u0, sU, s / 10);
                _vD.set(
                  lerp(d.tx, d.sx, us),
                  lerp(d.tChestY, d.sy, us) + Math.sin(us * Math.PI) * 1.1,
                  lerp(d.tz, d.sz, us),
                );
                d.siphonTrail.push(_vD, ctx.cameraPos, 0.20 * sOp);
              }
            } else {
              _vD.set(
                lerp(d.tx, d.sx, sU),
                lerp(d.tChestY, d.sy, sU) + Math.sin(sU * Math.PI) * 1.1,
                lerp(d.tz, d.sz, sU),
              );
              d.siphonTrail.push(_vD, ctx.cameraPos, 0.20 * (1.0 - 0.3 * sU));
            }
            d.siphonTrail
              .setOpacity(sOp)
              .setDissolve(smoothstep(0.34, 0.50, t))
              .setHdr(2.0)
              .setTime(t);
          } else {
            d.siphonTrail.setVisible(false);
          }

          // Flash crisp emerald self-heal glint on jungler once siphon arrives
          if (dt > 0 && !d.siphonLanded && d.lastT < 0.36 && t >= 0.36 && d.sid != null) {
            d.siphonLanded = true;
            k.pulseRim(d.sid, PAL.smite.hexHeal, 1.15, 0.24);
          }
        }

        // Beat 5: Thin depth-softened terminal smoke rising above crater
        if (d.smoke) {
          const smU = clamp01((t - 0.04) / 1.25);
          const smOp = smoothstep(0.0, 0.16, smU) * (1.0 - smoothstep(0.58, 1.0, smU)) * 0.65;
          if (smOp > 0.01) {
            const smS = lerp(0.95, 2.35, smU);
            d.smoke
              .setVisible(true)
              .setPos(d.tx, fy + 0.31 + smU * 1.45, d.tz)
              .setScale(smS, smS, 1)
              .setOpacity(smOp)
              .setDissolve(smoothstep(0.45, 1.0, smU));
            d.smoke.mesh.lookAt(ctx.cameraPos);
          } else {
            d.smoke.setVisible(false);
          }
        }

        d.lastT = t;
      },
    });

    return true;
  },
};

export default { flash, heal, ghost, barrier, ignite, smite };

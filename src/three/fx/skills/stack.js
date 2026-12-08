// Stack ('stack' — Backend Tank): AAA 3D VFX module.
// Locked topologies & 3-value HDR palettes (selective bloom > 1.05 on hot cores only):
//   AA: Angular Cone               (#142E12 / #7ED957 / #E4FFCC 2.0x)
//   Q : Catenary Chains            (#163314 / #7ED957 / #F2FFE0 2.7x)
//   W : Curved Refractive Dome/Wall(#1D2F18 / #B7F27A / #FFF7C2 2.2x)
//   E : Curved Refractive Dome/Wall(#0F2E28 / #39C2FF / #B8FF9E 2.5x)
//   R : Architectural Drop         (#0E2914 / #55FF55 / #FFFFFF 3.0x)
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import * as THREE from 'three';
import {
  clamp01,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  lerp,
  pulseEnvelope,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const fin = Number.isFinite;

// Pre-allocated zero-allocation module scratch vectors & argument containers
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _posObj = { x: 0, y: 0, z: 0 };
const _dirObj = { x: 0, y: 0, z: 1 };
const _impOpt = {
  worldPos: null,
  shockwave: 0,
  shockDur: 0.32,
  flash: 0,
  colorWash: 0,
  washA: '#7ED957',
  washB: '#F2FFE0',
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.045,
  impactMode: 4,
  bubbleDistort: 0,
  bubbleRadius: 0.24,
  dur: 0.32,
};

// Active per-owner / per-object coordination registries (bounded, self-cleaning on dispose)
const activeHooks = new Map();   // sid -> { handle, sid, ox, oy, oz, dx, dz, range, speed, headX, headY, headZ, hitLock }
const activeShields = new Map(); // sid -> { handle, lastMs }
const activePortals = new Map(); // oid -> portal record

function nowMs() {
  return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
}

function getStance(k, m) {
  if (m && (m.stance === 'open' || m.stance === 'allies')) return m.stance;
  if (m && (m.access === 'open' || m.access === 'allies')) return m.access;
  if (m && m.sid) {
    const tags = k.kitTags(m.sid);
    if (tags && (tags.stance === 'open' || tags.stance === 'allies')) return tags.stance;
  }
  return 'open';
}

function portalColors(access) {
  if (access === 'allies') {
    return {
      dark: '#0F2E28',
      mid: '#39C2FF',
      core: '#FFF7C2',
      hexMid: 0x39c2ff,
      hexCore: 0xfff7c2,
    };
  }
  return {
    dark: '#0F2E28',
    mid: '#55EFC4',
    core: '#B8FF9E',
    hexMid: 0x55efc4,
    hexCore: 0xb8ff9e,
  };
}

function applyPortalAccessVisuals(rec, access, k, pulse) {
  rec.access = access;
  rec.pulseTimer = pulse ? 0.32 : rec.pulseTimer;
  const pal = portalColors(access);
  if (rec.arch) {
    rec.arch.setPalette({
      dark: pal.dark,
      mid: pal.mid,
      core: pal.core,
      fresnelPower: 2.2,
      contactWidth: 0.6,
      hdrBoost: 1.55,
    });
  }
  if (rec.iris) {
    rec.iris.setPalette({
      outer: pal.dark,
      mid: pal.mid,
      inner: pal.core,
      hot: pal.core,
      swirlTwist: access === 'allies' ? 1.8 : 2.6,
      spinSpeed: access === 'allies' ? -1.8 : 2.2,
      radialSpeed: 0.48,
      hdrBoost: 1.75,
    });
  }
  if (rec.rimDome) {
    rec.rimDome.setPalette({
      base: pal.dark,
      rim: pal.mid,
      hot: pal.core,
      fresnelPower: 2.1,
      contactWidth: 0.65,
      hdrBoost: 1.55,
    });
  }
  if (rec.conduit) {
    rec.conduit.setPalette({
      dark: pal.dark,
      mid: pal.mid,
      core: pal.core,
      scrollSpeed: 2.4,
      contactWidth: 0.45,
      hdrBoost: 1.25,
    });
  }
  if (pulse && k) {
    k.lightWorld(rec.wx, 1.0, rec.wz, pal.hexMid, 4.2, 0.22);
  }
}

function syncPortalsForOwner(k, sid, access) {
  if (!sid) return;
  for (const rec of activePortals.values()) {
    if (rec.sid === sid) {
      applyPortalAccessVisuals(rec, access, k, true);
    }
  }
}

function findPortalMate(rec) {
  for (const other of activePortals.values()) {
    if (other.oid === rec.oid || other.closing) continue;
    if ((rec.pair && other.pair === rec.pair) || (!rec.pair && rec.sid && other.sid === rec.sid)) {
      return other;
    }
  }
  return null;
}

function updatePortalConduitTransform(rec, mate) {
  if (!rec || !rec.conduit || !mate) return;
  const dx = mate.wx - rec.wx;
  const dz = mate.wz - rec.wz;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.15) {
    rec.conduit.setVisible(false);
    return;
  }
  const yaw = Math.atan2(dx, dz);
  rec.conduit
    .setVisible(true)
    .setPos(rec.wx, 0.10, rec.wz)
    .setRot(0, yaw, 0)
    .setScale(0.65, 0.22, dist);
}

// -----------------------------------------------------------------------------
// AA — Basic Attack (Melee) | Topology: Angular Cone
// Heavy emerald SQL bracket-cleave blade arc + semicolon chip debris
// -----------------------------------------------------------------------------
function aaFire(k, a, fromPos, toPos) {
  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx = toPos.x;
  const tz = toPos.z;
  const dx = tx - fx;
  const dz = tz - fz;
  const targetPhi = Math.atan2(dz, dx);
  const yaw = Math.atan2(dx, dz);
  const attackerId = a && a.f;

  if (attackerId != null) {
    k.recoil(attackerId, 'atk', 0.48);
    k.pulseRim(attackerId, 0x7ed957, 0.85, 0.18);
  }

  k.spawnEffect({
    dur: 0.31,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.02,
    holdEnd: 0.04,
    climaxEnd: 0.11,
    sustainEnd: 0.17,
    hdrPeak: 2.0,
    onInit(ctx) {
      // Beat 1: weapon_tip edge-glint reticle
      ctx.data.glint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#7ED957',
        secondary: '#142E12',
        core: '#E4FFCC',
        spinDir: 2.2,
      });

      // Beat 2-4: Dark ink-backing angular SQL bracket wedge (68 deg coneWedge, radius 1.25)
      ctx.data.backing = ctx.mesh('ribbon', 'coneWedge', {
        outer: '#142E12',
        mid: '#142E12',
        hot: '#7ED957',
        scrollSpeed: 3.4,
        hdrBoost: 0.95,
        additive: false,
      });

      // Beat 2-4: Carved emerald bracket-cleave blade arc with #E4FFCC (2.0x) leading razor rim
      ctx.data.arc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: '#142E12',
        mid: '#7ED957',
        hot: '#E4FFCC',
        scrollSpeed: 4.4,
        hdrBoost: 2.0,
        additive: true,
      });

      // Beat 5: Fading emerald bracket dust along the cleave edge (zero residual light)
      _posObj.x = fx + Math.sin(yaw) * 0.72;
      _posObj.y = fy;
      _posObj.z = fz + Math.cos(yaw) * 0.72;
      _dirObj.x = Math.sin(yaw);
      _dirObj.y = 0.15;
      _dirObj.z = Math.cos(yaw);
      ctx.data.dust = ctx.burstInstanced('glint', {
        origin: _posObj,
        dir: _dirObj,
        coneSpread: 1.18,
        count: k.lite ? 4 : 7,
        delay: 0.13,
        life: 0.17,
        speedMin: 0.9,
        speedMax: 2.4,
        upMin: 0.2,
        upMax: 1.1,
        gravity: 1.4,
        drag: 3.2,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: '#E4FFCC',
        colorB: '#7ED957',
        hdr: 1.35,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      let ax = fx;
      let ay = fy;
      let az = fz;
      if (attackerId != null && k.ent(attackerId)) {
        k.socketPos(attackerId, 'weapon_tip', _v0);
        ax = _v0.x;
        ay = _v0.y;
        az = _v0.z;
      }

      const { glint, backing, arc } = ctx.data;

      // 0-40ms broadsword brace glint
      if (glint) {
        const gEnv = pulseEnvelope(t, 0.0, 0.02, 0.04, 0.09);
        glint.setVisible(gEnv > 0.01);
        if (gEnv > 0.01) {
          glint
            .setPos(ax, ay, az)
            .setRot(-HALF_PI, 0, yaw)
            .setScale(0.55 * (0.6 + 0.5 * gEnv))
            .setOpacity(gEnv * 0.95)
            .setTime(t);
        }
      }

      // 40-170ms SQL bracket-cleave sweep + 140ms tail-to-tip dissolve
      const sweepU = remap(t, 0.04, 0.17);
      const activeVis = t >= 0.035 && t < 0.305;
      const arcOpacity = activeVis ? smoothstep(0.035, 0.055, t) * (1.0 - smoothstep(0.18, 0.31, t)) : 0;
      const sweepEase = easeOutCubic(sweepU);

      if (backing) {
        backing.setVisible(arcOpacity > 0.01);
        if (arcOpacity > 0.01) {
          const swingYaw = yaw + lerp(0.58, -0.58, sweepEase);
          backing
            .setPos(ax, Math.max(0.45, ay - 0.05), az)
            .setRot(0, swingYaw, -0.10)
            .setScale(1.25, 0.95, 1.25)
            .setOpacity(arcOpacity * 0.78)
            .setDissolve(beats.aftermath)
            .setTime(t);
        }
      }

      if (arc) {
        arc.setVisible(arcOpacity > 0.01);
        if (arcOpacity > 0.01) {
          // Sweep leading arc tip across target direction by 68 deg (1.187 rad)
          const leadingAngle = Math.PI * 1.15;
          const arcRotY = leadingAngle - targetPhi + lerp(-0.62, 0.56, sweepEase);
          arc
            .setPos(ax, Math.max(0.52, ay), az)
            .setRot(0, arcRotY, 0.08)
            .setScale(1.25, 0.85, 1.25)
            .setOpacity(arcOpacity)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.2, 2.0, beats.climax + beats.sustain * 0.35))
            .setTime(t);
        }
      }
    },
  });
}

function aaHit(k, _a, hitPos) {
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;

  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.02,
    holdEnd: 0.04,
    climaxEnd: 0.11,
    sustainEnd: 0.20,
    hdrPeak: 2.0,
    onInit(ctx) {
      // Green-gold terminal spark chop cross at target chest
      ctx.data.chop = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#7ED957',
        secondary: '#E4FFCC',
        core: '#E4FFCC',
        spinDir: -2.0,
      });

      ctx.data.ring = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#142E12',
        mid: '#7ED957',
        hot: '#E4FFCC',
        scrollSpeed: 4.0,
        hdrBoost: 2.0,
        additive: true,
      });

      // 5 seeded floating semicolon & bracket chips tumbling with heavy gravity (g = 9.0 downward)
      _posObj.x = hx;
      _posObj.y = hy;
      _posObj.z = hz;
      ctx.data.chips = ctx.burstInstanced('shard', {
        origin: _posObj,
        count: 5,
        delay: 0.04,
        life: 0.36,
        spreadRadius: 0.18,
        speedMin: 1.3,
        speedMax: 3.1,
        upMin: 1.8,
        upMax: 3.4,
        gravity: 9.0,
        drag: 1.4,
        floorClamp: true,
        scaleMin: 0.16,
        scaleMax: 0.25,
        aspectX: 0.72,
        aspectY: 1.35,
        aspectZ: 0.42,
        colorA: '#E4FFCC',
        colorB: '#7ED957',
        hdr: 1.8,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const { chop, ring } = ctx.data;
      const env = pulseEnvelope(t, 0.035, 0.05, 0.085, 0.22);

      if (chop) {
        chop.setVisible(env > 0.01);
        if (env > 0.01) {
          chop
            .setPos(hx, hy, hz)
            .setRot(0.35, t * 5.0, 0.785)
            .setScale(0.75 * (0.7 + 0.55 * easeOutExpo(remap(t, 0.035, 0.12))))
            .setOpacity(env)
            .setTime(t);
        }
      }

      if (ring) {
        const rEnv = pulseEnvelope(t, 0.04, 0.055, 0.09, 0.20);
        ring.setVisible(rEnv > 0.01);
        if (rEnv > 0.01) {
          const scl = lerp(0.28, 0.88, easeOutCubic(remap(t, 0.04, 0.20)));
          ring
            .setPos(hx, hy, hz)
            .setRot(HALF_PI, 0, t * 4.0)
            .setScale(scl, scl * 0.5, scl)
            .setOpacity(rEnv * 0.9)
            .setDissolve(beats.aftermath)
            .setHdr(2.0)
            .setTime(t);
        }
      }
    },
  });
}

// -----------------------------------------------------------------------------
// Q — SQL Hook (projectile, pull) | Topology: Catenary Chains
// Barbed 3D foreign-key trident + 18 hexagonal database-index chain links
// -----------------------------------------------------------------------------
function renderCatenaryChain(chain, ox, oy, oz, tx, ty, tz, linkCount, sagAmt, tautness, activeRatio, t, hdrVal) {
  if (!chain) return;
  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;
  const dist = Math.hypot(dx, dy, dz);
  const yaw = Math.atan2(dx, dz);
  const horiz = Math.max(0.001, Math.hypot(dx, dz));
  const pitch = -Math.atan2(dy, horiz);

  const visibleLinks = Math.max(1, Math.round(linkCount * clamp01(activeRatio)));
  const perX = -dz / horiz;
  const perZ = dx / horiz;

  for (let i = 0; i < linkCount; i += 1) {
    if (i >= visibleLinks || dist < 0.12) {
      chain.setInstance(i, ox, oy, oz, 0, 0, 0, 0, 0, 0, 0x163314, 0.5);
      continue;
    }
    const frac = visibleLinks > 1 ? i / (visibleLinks - 1) : 0.5;
    const droop = Math.sin(frac * Math.PI) * sagAmt * (1.0 - tautness);
    const whip = Math.sin(frac * 10.0 - t * 18.0) * 0.08 * (1.0 - tautness) * Math.sin(frac * Math.PI);

    const px = lerp(ox, tx, frac) + perX * whip;
    const py = Math.max(0.08, lerp(oy, ty, frac) - droop);
    const pz = lerp(oz, tz, frac) + perZ * whip;

    // Alternating 90-deg hexagonal index chain link orientation
    const roll = (i & 1) ? HALF_PI : 0.0;
    const hotMix = tautness > 0.65 ? ((i & 1) ? 0xf2ffe0 : 0x7ed957) : ((i & 1) ? 0x7ed957 : 0x163314);
    const linkHdr = tautness > 0.65 ? hdrVal : ((i & 1) ? 1.35 : 0.9);
    const sx = 0.16;
    const sy = 0.10;
    const sz = Math.max(0.18, Math.min(0.36, (dist / Math.max(1, visibleLinks)) * 1.15));

    chain.setInstance(i, px, py, pz, 0, yaw, roll, sx, sy, sz, hotMix, linkHdr);
  }
}

function spawnHookClimaxAndPull(k, sid, victimId, hitX, hitY, hitZ, pullToX, pullToZ) {
  const linkCount = k.lite ? 10 : 18;
  const pinCount = k.lite ? 5 : 8;

  k.spawnEffect({
    dur: 0.78,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.065,    // Exact 65 ms reel tension click (holdDip)
    climaxEnd: 0.145,
    sustainEnd: 0.42,  // ~320 ms metallic yank reel-in + lock orbit
    hdrPeak: 2.7,
    onInit(ctx) {
      ctx.data.climaxFired = false;

      // Barbed foreign-key trident head clamping target chest
      ctx.data.trident = ctx.mesh('solid', 'dropMonolith', {
        dark: '#163314',
        mid: '#7ED957',
        core: '#F2FFE0',
        fresnelPower: 2.0,
        contactWidth: 0.5,
        hdrBoost: 2.1,
      });
      if (ctx.data.trident) ctx.data.trident.mesh.rotation.order = 'YXZ';

      // Prong lock flash collar around victim chest
      ctx.data.lockCollar = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#163314',
        mid: '#7ED957',
        hot: '#F2FFE0',
        scrollSpeed: 5.0,
        hdrBoost: 2.7,
        additive: true,
      });

      // Depth-faded floor friction seam along the yank path
      ctx.data.floorSeam = ctx.mesh('beam', 'beam', {
        dark: '#163314',
        mid: '#7ED957',
        core: '#F2FFE0',
        scrollSpeed: 4.8,
        contactWidth: 0.55,
        hdrBoost: 1.85,
        additive: true,
      });

      // Rotating #7ED957 SQL lock-key stun sigil orbiting target head for 600 ms stun
      ctx.data.stunSigil = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: '#7ED957',
        secondary: '#163314',
        core: '#F2FFE0',
        spinDir: 2.4,
      });

      // 18 hexagonal database-index chain links reeling into hand_r
      ctx.data.chain = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: linkCount,
        life: 0.45,
        colorA: '#7ED957',
        colorB: '#F2FFE0',
        hdr: 2.2,
      });

      // Twin emerald friction sparks shearing along victim floor contact during yank
      _posObj.x = hitX;
      _posObj.y = 0.14;
      _posObj.z = hitZ;
      ctx.data.sparks = ctx.burstInstanced('glint', {
        origin: _posObj,
        count: k.lite ? 8 : 14,
        delay: 0.065,
        life: 0.34,
        spreadRadius: 0.35,
        speedMin: 2.2,
        speedMax: 5.0,
        upMin: 0.8,
        upMax: 2.6,
        gravity: 5.5,
        drag: 2.0,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: '#F2FFE0',
        colorB: '#7ED957',
        hdr: 2.4,
      });

      // Beat 5: 8 seeded hexagonal index pins skittering across arena floor post-pull
      _posObj.x = pullToX;
      _posObj.y = 0.42;
      _posObj.z = pullToZ;
      ctx.data.pins = ctx.burstInstanced('box', {
        origin: _posObj,
        count: pinCount,
        delay: 0.38,
        life: 0.39,
        spreadRadius: 0.28,
        speedMin: 1.6,
        speedMax: 3.8,
        upMin: 1.4,
        upMax: 2.8,
        gravity: 9.8,
        drag: 1.3,
        floorClamp: true,
        scaleMin: 0.12,
        scaleMax: 0.20,
        aspectX: 1.2,
        aspectY: 0.55,
        aspectZ: 1.2,
        colorA: '#7ED957',
        colorB: '#163314',
        hdr: 1.45,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      // Resolve live caster hand_r socket
      let ox = pullToX;
      let oy = 0.92;
      let oz = pullToZ;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'hand_r', _v0);
        ox = _v0.x;
        oy = _v0.y;
        oz = _v0.z;
      }

      // Compute current clamped victim / trident position during 65ms hold -> 320ms yank
      const pullU = easeOutCubic(remap(t, 0.065, 0.385));
      let vx = lerp(hitX, pullToX, pullU);
      let vy = hitY;
      let vz = lerp(hitZ, pullToZ, pullU);
      let headY = 2.05;
      if (victimId != null && k.ent(victimId)) {
        k.socketPos(victimId, 'chest', _v1);
        vx = lerp(vx, _v1.x, 0.65);
        vy = _v1.y;
        vz = lerp(vz, _v1.z, 0.65);
        k.socketPos(victimId, 'head', _v2);
        headY = _v2.y + 0.38;
      }

      // Re-arm climax cue if scrubbed backward
      if (t < 0.065) {
        ctx.data.climaxFired = false;
      } else if (!ctx.data.climaxFired && dt > 0) {
        ctx.data.climaxFired = true;
        _v3.set(hitX, hitY, hitZ);
        _impOpt.worldPos = _v3;
        _impOpt.shockwave = 0.26;
        _impOpt.shockDur = 0.32;
        _impOpt.flash = 0.20;
        _impOpt.colorWash = 0.14;
        _impOpt.washA = '#7ED957';
        _impOpt.washB = '#F2FFE0';
        _impOpt.chroma = 0;
        _impOpt.impactFrame = 0;
        _impOpt.bubbleDistort = 0;
        _impOpt.dur = 0.32;
        k.impactPost(_impOpt);
        k.bloomPulse(0.42, 0.16);
        k.shake(0.11);
        k.lightWorld(hitX, 1.0, hitZ, 0xf2ffe0, 7.0, 0.26);
      }

      const { trident, lockCollar, floorSeam, stunSigil, chain } = ctx.data;
      const dx = vx - ox;
      const dz = vz - oz;
      const yaw = Math.atan2(dx, dz);

      // Taut straight chain during 65ms tension hold and 320ms reel-in; unlinks at 0.39s
      const chainActive = t < 0.40;
      const reelRemain = 1.0 - smoothstep(0.08, 0.39, t) * 0.88;
      renderCatenaryChain(
        chain,
        ox, oy, oz,
        vx, vy, vz,
        linkCount,
        0.0,
        1.0,
        chainActive ? reelRemain : 0,
        t,
        lerp(1.5, 2.7, beats.climax + beats.holdDip * 0.4),
      );

      if (trident) {
        const triVis = t < 0.44;
        trident.setVisible(triVis);
        if (triVis) {
          const clampScale = 1.0 + 0.22 * beats.holdDip + 0.18 * beats.climax;
          trident
            .setPos(vx, vy, vz)
            .setRot(HALF_PI, yaw, 0)
            .setScale(0.36 * clampScale, 0.56 * clampScale, 0.36 * clampScale)
            .setOpacity(1.0 - smoothstep(0.34, 0.44, t))
            .setDissolve(smoothstep(0.32, 0.44, t))
            .setHdr(beats.hdrMul)
            .setTime(t);
        }
      }

      if (lockCollar) {
        const cEnv = pulseEnvelope(t, 0.0, 0.065, 0.13, 0.30);
        lockCollar.setVisible(cEnv > 0.01);
        if (cEnv > 0.01) {
          const scl = lerp(0.55, 1.45, easeOutExpo(remap(t, 0.065, 0.22)));
          lockCollar
            .setPos(vx, vy, vz)
            .setRot(HALF_PI, yaw, t * 5.0)
            .setScale(scl, scl * 0.45, scl)
            .setOpacity(cEnv)
            .setHdr(lerp(1.3, 2.7, beats.climax))
            .setTime(t);
        }
      }

      if (floorSeam) {
        const sEnv = pulseEnvelope(t, 0.065, 0.11, 0.34, 0.50);
        const sDist = Math.hypot(hitX - vx, hitZ - vz);
        floorSeam.setVisible(sEnv > 0.01 && sDist > 0.15);
        if (sEnv > 0.01 && sDist > 0.15) {
          const seamYaw = Math.atan2(vx - hitX, vz - hitZ);
          floorSeam
            .setPos(hitX, 0.08, hitZ)
            .setRot(0, seamYaw, 0)
            .setScale(0.95, 0.22, sDist)
            .setOpacity(sEnv * 0.85)
            .setProgress(1.0)
            .setDissolve(smoothstep(0.36, 0.50, t))
            .setHdr(1.75)
            .setTime(t);
        }
      }

      // Rotating #7ED957 SQL lock-key indicator orbiting victim head for 600ms stun (0.065 -> 0.665s)
      if (stunSigil) {
        const stunEnv = pulseEnvelope(t, 0.065, 0.11, 0.60, 0.72);
        stunSigil.setVisible(stunEnv > 0.01);
        if (stunEnv > 0.01) {
          stunSigil
            .setPos(vx, headY + Math.sin(t * 9.0) * 0.05, vz)
            .setRot(-HALF_PI, 0, t * 3.8)
            .setScale(0.82)
            .setOpacity(stunEnv)
            .setTime(t);
        }
      }
    },
    onDispose(ctx) {
      if (ctx.data.trident) ctx.data.trident.mesh.rotation.order = 'XYZ';
    },
  });
}

function qCast(k, m) {
  if (!m) return false;
  const sid = m.sid;

  // Handle enemy hit / pull knock event by snapping active catenary chain taut
  if (m.k === 'hit' || m.k === 'knock') {
    const hook = sid != null ? activeHooks.get(sid) : null;
    if (hook && hook.hitLock) return true;

    let hx = 0;
    let hy = 0.9;
    let hz = 0;
    let victimId = m.id != null ? m.id : null;
    if (victimId != null && k.ent(victimId)) {
      k.socketPos(victimId, 'chest', _v0);
      hx = _v0.x;
      hy = _v0.y;
      hz = _v0.z;
    } else if (fin(m.x0, m.y0)) {
      hx = m.x0 * S;
      hz = m.y0 * S;
    } else if (hook) {
      hx = hook.headX;
      hy = hook.headY;
      hz = hook.headZ;
    } else {
      const p = k.at(m);
      hx = p.x * S;
      hz = p.y * S;
    }

    // Compute pull destination (680 px toward Stack, or explicit x1/y1 from knock)
    let px = hx;
    let pz = hz;
    if (fin(m.x1, m.y1)) {
      px = m.x1 * S;
      pz = m.y1 * S;
    } else if (sid != null && k.ent(sid)) {
      k.socketPos(sid, 'hand_r', _v1);
      const dx = _v1.x - hx;
      const dz = _v1.z - hz;
      const dist = Math.hypot(dx, dz) || 1;
      const pullDist = Math.min(Math.max(0, dist - 0.85), 6.8);
      px = hx + (dx / dist) * pullDist;
      pz = hz + (dz / dist) * pullDist;
    }

    if (hook) {
      hook.hitLock = true;
      if (hook.handle && hook.handle.isAlive()) hook.handle.stop();
      activeHooks.delete(sid);
    }

    spawnHookClimaxAndPull(k, sid, victimId, hx, hy, hz, px, pz);
    return true;
  }

  // Primary SQL Hook projectile launch
  if (m.k !== 'proj' || !fin(m.x, m.y, m.dx, m.dy)) return false;

  const rangeSim = m.range || 820;
  const speedSim = m.speed || 1750;
  const widthSim = m.width || 72;
  const rangeW = rangeSim * S;
  const flightDur = Math.max(0.18, Math.min(0.65, rangeSim / speedSim));
  const totalDur = flightDur + 0.44;
  const dx = m.dx;
  const dz = m.dy;
  const yaw = Math.atan2(dx, dz);
  const startWx = m.x * S;
  const startWz = m.y * S;
  const linkCount = k.lite ? 10 : 18;
  const pinCount = k.lite ? 5 : 8;

  // Authoritative 820 x 72 px query-rail corridor telegraph
  k.line(m.x, m.y, dx, dz, rangeSim, widthSim, 0x7ed957, 0.28, 0.22);

  // Beat 1 anticipation pose & rim pulse
  if (sid != null) {
    k.recoil(sid, 'q', 0.65);
    k.pulseRim(sid, 0x7ed957, 1.25, 0.28);
    const prev = activeHooks.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
  }

  const hookState = {
    handle: null,
    sid,
    ox: startWx,
    oy: 0.92,
    oz: startWz,
    dx,
    dz,
    range: rangeW,
    speed: speedSim * S,
    headX: startWx,
    headY: 0.92,
    headZ: startWz,
    hitLock: false,
  };

  hookState.handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.05,
    telegraphEnd: 0.09,
    holdStart: 0.035,
    holdEnd: 0.05,
    climaxEnd: 0.12,
    sustainEnd: flightDur,
    hdrPeak: 2.3,
    onInit(ctx) {
      // Beat 2: 72px-wide floor query-rail corridor flash
      ctx.data.rail = ctx.mesh('beam', 'beam', {
        dark: '#163314',
        mid: '#7ED957',
        core: '#F2FFE0',
        scrollSpeed: 5.2,
        contactWidth: 0.4,
        hdrBoost: 1.55,
        additive: true,
      });

      // Beat 1: weapon_tip launch muzzle ring
      ctx.data.muzzle = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#163314',
        mid: '#7ED957',
        hot: '#F2FFE0',
        scrollSpeed: 4.0,
        hdrBoost: 2.1,
        additive: true,
      });

      // Barbed 3D foreign-key trident projectile head
      ctx.data.trident = ctx.mesh('solid', 'dropMonolith', {
        dark: '#163314',
        mid: '#7ED957',
        core: '#F2FFE0',
        fresnelPower: 2.1,
        contactWidth: 0.4,
        hdrBoost: 2.1,
      });
      if (ctx.data.trident) ctx.data.trident.mesh.rotation.order = 'YXZ';

      // Outer barbed query prong halo on flying trident
      ctx.data.prongs = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#163314',
        mid: '#7ED957',
        hot: '#F2FFE0',
        scrollSpeed: 6.0,
        hdrBoost: 2.2,
        additive: true,
      });

      // 18 hexagonal database-index catenary chain links sagging from hand_r to trident
      ctx.data.chain = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: linkCount,
        life: totalDur,
        colorA: '#163314',
        colorB: '#7ED957',
        hdr: 1.65,
      });

      // Beat 5 (max-range miss): 8 seeded hexagonal index pins skittering on floor
      _posObj.x = startWx + dx * rangeW;
      _posObj.y = 0.42;
      _posObj.z = startWz + dz * rangeW;
      ctx.data.missPins = ctx.burstInstanced('box', {
        origin: _posObj,
        count: pinCount,
        delay: flightDur,
        life: 0.42,
        spreadRadius: 0.25,
        speedMin: 1.2,
        speedMax: 3.2,
        upMin: 1.2,
        upMax: 2.4,
        gravity: 9.6,
        drag: 1.4,
        floorClamp: true,
        scaleMin: 0.11,
        scaleMax: 0.19,
        aspectX: 1.2,
        aspectY: 0.55,
        aspectZ: 1.2,
        colorA: '#7ED957',
        colorB: '#163314',
        hdr: 1.35,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      let ox = startWx;
      let oy = 0.92;
      let oz = startWz;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'hand_r', _v0);
        ox = _v0.x;
        oy = _v0.y;
        oz = _v0.z;
      }
      hookState.ox = ox;
      hookState.oy = oy;
      hookState.oz = oz;

      // Parametric flight progress -> clean max-range retraction
      const isRetracting = t > flightDur;
      const outU = clamp01(t / flightDur);
      const retractU = isRetracting ? easeInQuad(remap(t, flightDur, totalDur - 0.08)) : 0;
      const travelDist = isRetracting ? lerp(rangeW, 0.2, retractU) : (rangeW * outU);

      const hx = startWx + dx * travelDist;
      const hy = 0.92 + Math.sin(outU * Math.PI) * 0.14;
      const hz = startWz + dz * travelDist;
      hookState.headX = hx;
      hookState.headY = hy;
      hookState.headZ = hz;

      const { rail, muzzle, trident, prongs, chain } = ctx.data;

      // Beat 2 floor query-rail corridor (0-180ms crisp flash)
      if (rail) {
        const rEnv = pulseEnvelope(t, 0.0, 0.025, 0.09, 0.24);
        rail.setVisible(rEnv > 0.01);
        if (rEnv > 0.01) {
          rail
            .setPos(startWx, 0.08, startWz)
            .setRot(0, yaw, 0)
            .setScale(widthSim * S * 2.2, 0.16, rangeW)
            .setOpacity(rEnv * 0.72)
            .setProgress(Math.min(1.0, remap(t, 0.0, 0.08)))
            .setDissolve(smoothstep(0.11, 0.24, t))
            .setTime(t);
        }
      }

      // Beat 1 muzzle launch ring at weapon_tip
      if (muzzle) {
        const mEnv = pulseEnvelope(t, 0.0, 0.03, 0.06, 0.16);
        muzzle.setVisible(mEnv > 0.01);
        if (mEnv > 0.01) {
          const scl = lerp(0.28, 0.95, easeOutExpo(remap(t, 0.0, 0.14)));
          muzzle
            .setPos(ox, oy, oz)
            .setRot(0, yaw, 0)
            .setScale(scl, scl, scl * 0.5)
            .setOpacity(mEnv)
            .setTime(t);
        }
      }

      // Barbed 3D foreign-key trident flying head
      const headAlpha = isRetracting ? (1.0 - smoothstep(flightDur + 0.16, totalDur - 0.08, t)) : 1.0;
      if (trident) {
        trident.setVisible(headAlpha > 0.01);
        if (headAlpha > 0.01) {
          trident
            .setPos(hx, hy, hz)
            .setRot(HALF_PI, yaw, 0)
            .setScale(0.32, 0.58, 0.32)
            .setOpacity(headAlpha)
            .setDissolve(isRetracting ? retractU * 0.65 : 0)
            .setHdr(isRetracting ? 1.05 : 2.15)
            .setTime(t);
        }
      }

      if (prongs) {
        prongs.setVisible(headAlpha > 0.01);
        if (headAlpha > 0.01) {
          prongs
            .setPos(hx - dx * 0.12, hy, hz - dz * 0.12)
            .setRot(0, yaw, t * 7.5)
            .setScale(0.46, 0.46, 0.36)
            .setOpacity(headAlpha * 0.92)
            .setHdr(isRetracting ? 1.0 : 2.35)
            .setTime(t);
        }
      }

      // Catenary sagging chain links during flight; reels back cleanly on miss
      const sag = Math.min(0.42, travelDist * 0.075);
      const activeRatio = isRetracting ? (1.0 - retractU) : clamp01(0.18 + outU * 0.82);
      renderCatenaryChain(
        chain,
        ox, oy, oz,
        hx, hy, hz,
        linkCount,
        sag,
        isRetracting ? 0.45 : 0.0,
        activeRatio,
        t,
        1.65,
      );
    },
    onDispose(ctx) {
      if (ctx.data.trident) ctx.data.trident.mesh.rotation.order = 'XYZ';
      if (sid != null && activeHooks.get(sid) === hookState) {
        activeHooks.delete(sid);
      }
    },
  });

  if (sid != null) {
    activeHooks.set(sid, hookState);
  }
  return true;
}

function qLand(k, m, x, y) {
  const sid = m && m.sid;
  const hook = sid != null ? activeHooks.get(sid) : null;
  if (hook && hook.hitLock) return;
  const wx = x * S;
  const wz = y * S;
  let px = wx;
  let pz = wz;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'hand_r', _v0);
    const dx = _v0.x - wx;
    const dz = _v0.z - wz;
    const d = Math.hypot(dx, dz) || 1;
    const pull = Math.min(Math.max(0, d - 0.85), 6.8);
    px = wx + (dx / d) * pull;
    pz = wz + (dz / d) * pull;
  }
  spawnHookClimaxAndPull(k, sid, m && m.id, wx, 0.9, wz, px, pz);
}

// -----------------------------------------------------------------------------
// W — Access Control (stance) | Topology: Curved Refractive Dome/Wall
// Faceted translucent RBAC badge cupola snapping between open & allies louvers
// -----------------------------------------------------------------------------
function wCast(k, m) {
  if (!m) return false;
  const sid = m.sid || m.id;
  const stance = getStance(k, m);
  const isAllies = stance === 'allies';

  // Synchronize live active portals immediately whenever Access Control fires
  syncPortalsForOwner(k, sid, stance);

  // Deduplicate simultaneous stance + buff wire messages on the same cast
  const now = nowMs();
  const prev = sid != null ? activeShields.get(sid) : null;
  if (m.k === 'buff' && prev && (now - prev.lastMs) < 160 && prev.handle && prev.handle.isAlive()) {
    return true;
  }
  if (prev && prev.handle && prev.handle.isAlive()) {
    prev.handle.stop();
  }

  const shieldMs = (m.ms && m.ms > 300) ? m.ms : 2500;
  const sustainEnd = Math.min(4.0, Math.max(0.8, shieldMs / 1000));
  const totalDur = sustainEnd + 0.45;
  const midHex = isAllies ? '#39C2FF' : '#B7F27A';
  const rimColNum = isAllies ? 0x39c2ff : 0xb7f27a;
  const plateColNum = isAllies ? 0xfff7c2 : 0xb7f27a;
  const p = k.me(m);
  const initWx = p.x * S;
  const initWz = p.y * S;

  if (sid != null) {
    k.recoil(sid, 'w', 0.42);
    k.pulseRim(sid, rimColNum, 1.2, 0.25);
  }

  const shieldHandle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.035,
    telegraphEnd: 0.05,
    holdStart: 0.035,
    holdEnd: 0.085,   // Exact 50 ms louver shutter snap
    climaxEnd: 0.145,
    sustainEnd,
    hdrPeak: 2.2,
    onInit(ctx) {
      ctx.data.climaxFired = false;

      // Beat 2: Compressed hexagonal permission bezel around feet (r = 1.15 world units)
      ctx.data.feetBezel = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: midHex,
        secondary: '#1D2F18',
        core: '#FFF7C2',
        spinDir: isAllies ? -1.4 : 1.4,
      });

      // Beat 3-4: Translucent faceted RBAC badge cupola with DEPTH_FADE_GLSL floor contact seam
      ctx.data.cupola = ctx.mesh('dome', 'energyDome', {
        base: '#1D2F18',
        rim: midHex,
        hot: '#FFF7C2',
        fresnelPower: 2.3,
        contactWidth: 0.65,
        hdrBoost: 1.65,
      });

      // Beat 4-5: Hovering permission badge glyph above chest
      ctx.data.badge = ctx.mesh('sigil', 'plane', {
        style: isAllies ? 5 : 0,
        primary: midHex,
        secondary: '#FFF7C2',
        core: '#FFF7C2',
        spinDir: isAllies ? 0.6 : -1.2,
      });

      // 6 faceted interlocking RBAC louver / keycard plates around Stack
      ctx.data.louvers = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 6,
        life: totalDur,
        colorA: midHex,
        colorB: '#FFF7C2',
        hdr: 1.45,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      let wx = initWx;
      let wz = initWz;
      let chestY = 1.05;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'feet', _v0);
        wx = _v0.x;
        wz = _v0.z;
        k.socketPos(sid, 'chest', _v1);
        chestY = _v1.y;
      }

      if (t < 0.085) {
        ctx.data.climaxFired = false;
      } else if (!ctx.data.climaxFired && dt > 0) {
        ctx.data.climaxFired = true;
        _v2.set(wx, chestY, wz);
        _impOpt.worldPos = _v2;
        _impOpt.shockwave = 0;
        _impOpt.flash = 0;
        _impOpt.colorWash = 0.12;
        _impOpt.washA = midHex;
        _impOpt.washB = '#FFF7C2';
        _impOpt.chroma = 0;
        _impOpt.impactFrame = 0;
        _impOpt.bubbleDistort = 0.14;
        _impOpt.bubbleRadius = 0.22;
        _impOpt.dur = 0.28;
        k.impactPost(_impOpt);
        k.lightWorld(wx, 1.05, wz, 0xfff7c2, 5.5, 0.22);
      }

      const { feetBezel, cupola, badge, louvers } = ctx.data;

      // Beat 2-4 hexagonal permission bezel at feet (r = 1.15)
      if (feetBezel) {
        const bEnv = smoothstep(0.0, 0.035, t) * (1.0 - smoothstep(sustainEnd, totalDur, t));
        feetBezel.setVisible(bEnv > 0.01);
        if (bEnv > 0.01) {
          const snapScl = 2.3 * (0.85 + 0.18 * easeOutBack(remap(t, 0.0, 0.10)) - 0.08 * beats.holdDip);
          feetBezel
            .setPos(wx, 0.06, wz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(snapScl)
            .setOpacity(bEnv * (0.55 + 0.45 * beats.telegraph + 0.35 * beats.climax))
            .setTime(t);
        }
      }

      // Beat 3-5 faceted translucent RBAC cupola
      if (cupola) {
        const cEnv = smoothstep(0.035, 0.095, t) * (1.0 - smoothstep(sustainEnd + 0.1, totalDur, t));
        cupola.setVisible(cEnv > 0.01);
        if (cEnv > 0.01) {
          const rad = 1.15 * (0.92 + 0.12 * beats.climax - 0.07 * beats.holdDip);
          const hScl = 1.48 * (1.0 + 0.05 * Math.sin(t * 4.5));
          cupola
            .setPos(wx, 0.02, wz)
            .setRot(0, t * (isAllies ? -0.45 : 0.65), 0)
            .setScale(rad, hScl, rad)
            .setOpacity(cEnv * (0.72 + 0.28 * beats.climax))
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.25, 2.2, beats.climax))
            .setTime(t);
        }
      }

      // 6 faceted louver / keycard plates snapping open or interlocking closed
      if (louvers) {
        const plateIntro = easeOutCubic(remap(t, 0.02, 0.11));
        const peel = easeInQuad(beats.aftermath);
        const plateR = (isAllies ? 1.06 : 1.18) * (1.0 - 0.09 * beats.holdDip) + peel * 0.28;
        const spin = t * (isAllies ? -0.55 : 0.95);
        const louverTilt = isAllies
          ? lerp(0.42, 0.0, smoothstep(0.035, 0.11, t))   // Allies: fortified interlocking vertical keycard plates
          : lerp(0.0, 0.42, smoothstep(0.035, 0.11, t));  // Open: angled green intake louvers

        for (let i = 0; i < 6; i += 1) {
          const ang = spin + (i * TWO_PI) / 6;
          const px = wx + Math.cos(ang) * plateR;
          const pz = wz + Math.sin(ang) * plateR;
          const py = chestY * 0.9 + Math.sin(t * 3.5 + i) * 0.04 + peel * 0.95;
          const sclFade = plateIntro * (1.0 - peel);
          const plateW = (isAllies ? 0.68 : 0.54) * sclFade;
          const plateH = (isAllies ? 0.52 : 0.34) * sclFade;
          const plateD = 0.06 * sclFade;
          const pCol = (i & 1) ? plateColNum : (isAllies ? 0x39c2ff : 0x1d2f18);
          const pHdr = lerp(1.25, 2.2, beats.climax);
          louvers.setInstance(
            i,
            px, py, pz,
            0, -ang + HALF_PI, louverTilt,
            plateW, plateH, plateD,
            pCol,
            pHdr,
          );
        }
      }

      // Hovering permission badge glyph fading above chest in Beat 4-5
      if (badge) {
        const gEnv = smoothstep(0.085, 0.14, t) * (1.0 - smoothstep(sustainEnd, totalDur, t));
        badge.setVisible(gEnv > 0.01);
        if (gEnv > 0.01) {
          badge
            .setPos(wx, chestY + 0.95 + beats.aftermath * 0.45, wz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(0.75 * (1.0 + 0.25 * beats.climax))
            .setOpacity(gEnv * 0.9)
            .setTime(t);
        }
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeShields.get(sid);
        if (cur && cur.handle === shieldHandle) activeShields.delete(sid);
      }
    },
  });

  if (sid != null) {
    activeShields.set(sid, { handle: shieldHandle, lastMs: now });
  }
  return true;
}

// -----------------------------------------------------------------------------
// E — Portal Pair (place, recast, tp) | Topology: Curved Refractive Dome/Wall
// Twin vertical database gateway arches + rotating SQL row-index aperture irises
// -----------------------------------------------------------------------------
function spawnPortalWarpRipple(k, x0, y0, x1, y1, access) {
  const pal = portalColors(access);
  const ax = x0 * S;
  const az = y0 * S;
  const bx = x1 * S;
  const bz = y1 * S;

  _v0.set(bx, 1.0, bz);
  k.impactPost({
    worldPos: _v0,
    bubbleDistort: 0.22,
    bubbleRadius: 0.26,
    shockwave: 0.18,
    shockDur: 0.28,
    colorWash: 0.14,
    washA: pal.mid,
    washB: pal.core,
    dur: 0.30,
  });
  k.lightWorld(ax, 1.1, az, pal.hexMid, 5.0, 0.22);
  k.lightWorld(bx, 1.1, bz, pal.hexCore, 6.2, 0.26);

  k.spawnEffect({
    dur: 0.48,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.12,
    sustainEnd: 0.26,
    hdrPeak: 2.5,
    onInit(ctx) {
      ctx.data.ringA = ctx.mesh('ribbon', 'muzzleRing', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        scrollSpeed: 5.0,
        hdrBoost: 2.5,
        additive: true,
      });
      ctx.data.ringB = ctx.mesh('ribbon', 'muzzleRing', {
        outer: pal.dark,
        mid: pal.mid,
        hot: pal.core,
        scrollSpeed: 5.0,
        hdrBoost: 2.5,
        additive: true,
      });
      _posObj.x = bx;
      _posObj.y = 1.0;
      _posObj.z = bz;
      ctx.data.sparks = ctx.burstInstanced('glint', {
        origin: _posObj,
        count: k.lite ? 6 : 12,
        delay: 0.02,
        life: 0.40,
        spreadRadius: 0.35,
        speedMin: 1.8,
        speedMax: 4.4,
        upMin: 0.6,
        upMax: 2.4,
        gravity: 2.5,
        drag: 2.4,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: pal.core,
        colorB: pal.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const env = pulseEnvelope(t, 0.0, 0.04, 0.12, 0.42);
      const scl = lerp(0.35, 1.55, easeOutExpo(remap(t, 0.0, 0.32)));
      if (ctx.data.ringA) {
        ctx.data.ringA
          .setVisible(env > 0.01)
          .setPos(ax, 1.08, az)
          .setRot(0, t * 4.5, 0)
          .setScale(scl, scl, scl * 0.45)
          .setOpacity(env * 0.9)
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }
      if (ctx.data.ringB) {
        ctx.data.ringB
          .setVisible(env > 0.01)
          .setPos(bx, 1.08, bz)
          .setRot(0, -t * 4.5, 0)
          .setScale(scl * 1.12, scl * 1.12, scl * 0.5)
          .setOpacity(env)
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }
    },
  });
}

function eCast(k, m) {
  if (!m) return false;

  // Live portal permission toggle via objUpd
  if (m.k === 'objUpd') {
    const rec = m.oid ? activePortals.get(m.oid) : null;
    if (rec && (m.access === 'open' || m.access === 'allies')) {
      applyPortalAccessVisuals(rec, m.access, k, true);
    }
    return false;
  }

  // Clean portal expiration teardown via objEnd
  if (m.k === 'objEnd') {
    const rec = m.oid ? activePortals.get(m.oid) : null;
    if (rec) {
      rec.closing = true;
      rec.closeAge = 0;
    }
    return false;
  }

  // Twin-gate portal traversal warp ripple + 1500ms cooldown dim
  if (m.k === 'tp' && fin(m.x0, m.y0, m.x1, m.y1)) {
    const access = getStance(k, m);
    spawnPortalWarpRipple(k, m.x0, m.y0, m.x1, m.y1, access);
    const cdSec = (m.gapMs || 1500) / 1000;
    const ax = m.x0 * S;
    const az = m.y0 * S;
    const bx = m.x1 * S;
    const bz = m.y1 * S;
    for (const rec of activePortals.values()) {
      if (Math.hypot(rec.wx - ax, rec.wz - az) < 1.8 || Math.hypot(rec.wx - bx, rec.wz - bz) < 1.8) {
        rec.cooldownLeft = Math.max(rec.cooldownLeft, cdSec);
      }
    }
    return true;
  }

  // Portal placement (obj kind:'portal' or direct test cast)
  const p = k.at(m);
  if (!fin(p.x, p.y)) return false;

  const sid = m.sid;
  const oid = m.oid || ('portal:' + (sid || 's') + ':' + Math.round(p.x) + ',' + Math.round(p.y));
  const wx = p.x * S;
  const wz = p.y * S;
  const rWorld = Math.max(0.55, (m.r || 70) * S);
  const lifeSec = Math.max(1.2, (m.ms || 9000) / 1000);
  const sustainEnd = Math.max(0.4, lifeSec - 0.45);
  const access = getStance(k, m);
  const pal = portalColors(access);

  // Refresh existing portal if duplicate oid arrives
  const existing = activePortals.get(oid);
  if (existing && existing.handle && existing.handle.isAlive()) {
    applyPortalAccessVisuals(existing, access, k, true);
    return false;
  }

  // Beat 1 anticipation pose at caster
  if (sid != null) {
    k.recoil(sid, 'e', 0.4);
    k.pulseRim(sid, pal.hexMid, 1.0, 0.22);
  }

  // Compute portal arch facing (face mate if paired, otherwise face caster)
  let archYaw = 0;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'feet', _v0);
    archYaw = Math.atan2(_v0.x - wx, _v0.z - wz);
  }

  const rec = {
    oid,
    pair: m.pair || null,
    sid,
    wx,
    wz,
    rWorld,
    access,
    lastBuffs: null,
    archYaw,
    arch: null,
    iris: null,
    rimDome: null,
    conduit: null,
    mateOid: null,
    cooldownLeft: 0,
    pulseTimer: 0,
    closing: false,
    closeAge: 0,
    handle: null,
  };

  const mate = findPortalMate(rec);
  if (mate) {
    rec.mateOid = mate.oid;
    mate.mateOid = rec.oid;
    rec.archYaw = Math.atan2(mate.wx - wx, mate.wz - wz);
    mate.archYaw = rec.archYaw + Math.PI;
  }

  rec.handle = k.spawnEffect({
    dur: lifeSec,
    buildupEnd: 0.04,
    telegraphEnd: 0.08,
    holdStart: 0.04,
    holdEnd: 0.10,    // Exact 60 ms aperture iris dilation
    climaxEnd: 0.18,
    sustainEnd,
    hdrPeak: 2.5,
    onInit(ctx) {
      ctx.data.climaxFired = false;

      // Beat 1: Brief SQL row-index ring spinning at hand_r
      ctx.data.handRing = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: 2.6,
      });

      // Beat 2: Authoritative 70px ground footprint perimeter corner brackets
      ctx.data.footprint = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: pal.mid,
        secondary: pal.dark,
        core: pal.core,
        spinDir: 0.0,
      });

      // Beat 3-4: Sculpted vertical database gateway arch (#0F2E28 chassis frame)
      rec.arch = ctx.mesh('solid', 'cageFrame', {
        dark: pal.dark,
        mid: pal.mid,
        core: pal.core,
        fresnelPower: 2.2,
        contactWidth: 0.6,
        hdrBoost: 1.55,
      });

      // Beat 3-4: Rotating concentric SQL row-index aperture iris inside the arch
      rec.iris = ctx.mesh('vortex', 'polarRing', {
        outer: pal.dark,
        mid: pal.mid,
        inner: pal.core,
        hot: pal.core,
        swirlTwist: access === 'allies' ? 1.8 : 2.6,
        spinSpeed: access === 'allies' ? -1.8 : 2.2,
        radialSpeed: 0.48,
        hdrBoost: 1.85,
      });
      if (rec.iris) rec.iris.mesh.rotation.order = 'YXZ';

      // Beat 3-4: Glowing DEPTH_FADE_GLSL base contact rim dome
      rec.rimDome = ctx.mesh('dome', 'domeHalf', {
        base: pal.dark,
        rim: pal.mid,
        hot: pal.core,
        fresnelPower: 2.1,
        contactWidth: 0.65,
        hdrBoost: 1.55,
      });

      // Paired low-alpha floor conduit ribbon linking Portal A <-> Portal B
      if (mate) {
        rec.conduit = ctx.mesh('beam', 'beam', {
          dark: pal.dark,
          mid: pal.mid,
          core: pal.core,
          scrollSpeed: 2.4,
          contactWidth: 0.45,
          hdrBoost: 1.25,
          additive: true,
        });
        updatePortalConduitTransform(rec, mate);
      }
    },
    onUpdate(t, dt, beats, ctx) {
      if (rec.cooldownLeft > 0 && dt > 0) rec.cooldownLeft = Math.max(0, rec.cooldownLeft - dt);
      if (rec.pulseTimer > 0 && dt > 0) rec.pulseTimer = Math.max(0, rec.pulseTimer - dt);
      if (rec.closing && dt > 0) rec.closeAge += dt;

      // Zero-alloc live stance/access poll from owner buffs (catches kit:stance:* transitions)
      if (sid != null) {
        const owner = k.ent(sid);
        if (owner && owner.buffs !== rec.lastBuffs) {
          rec.lastBuffs = owner.buffs;
          const tags = k.kitTags(sid);
          const st = tags && (tags.stance === 'allies' ? 'allies' : (tags.stance === 'open' ? 'open' : null));
          if (st && st !== rec.access) {
            applyPortalAccessVisuals(rec, st, k, true);
          }
        }
      }

      // Early teardown erosion if objEnd arrived
      const erode = rec.closing
        ? clamp01(rec.closeAge / 0.42)
        : beats.aftermath;

      if (rec.closing && rec.closeAge >= 0.44 && rec.handle) {
        rec.handle.stop();
        return;
      }

      if (t < 0.10) {
        ctx.data.climaxFired = false;
      } else if (!ctx.data.climaxFired && dt > 0) {
        ctx.data.climaxFired = true;
        k.lightWorld(wx, 1.15, wz, 0xb8ff9e, 5.0, 0.26);
      }

      const { handRing, footprint } = ctx.data;
      const pulseBoost = rec.pulseTimer > 0 ? (rec.pulseTimer / 0.32) : 0;

      // Beat 1 hand_r SQL row-index spin
      if (handRing) {
        const hEnv = pulseEnvelope(t, 0.0, 0.025, 0.06, 0.16);
        handRing.setVisible(hEnv > 0.01);
        if (hEnv > 0.01) {
          let hx = wx;
          let hy = 1.0;
          let hz = wz;
          if (sid != null && k.ent(sid)) {
            k.socketPos(sid, 'hand_r', _v0);
            hx = _v0.x;
            hy = _v0.y;
            hz = _v0.z;
          }
          handRing
            .setPos(hx, hy, hz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(0.65 * (0.7 + 0.4 * hEnv))
            .setOpacity(hEnv)
            .setTime(t);
        }
      }

      // Beat 2 authoritative 70px corner-bracket footprint (stays subtle during sustain)
      if (footprint) {
        const fEnv = smoothstep(0.0, 0.04, t) * (1.0 - erode);
        footprint.setVisible(fEnv > 0.01);
        if (fEnv > 0.01) {
          const footAlpha = (0.32 + 0.68 * beats.telegraph + 0.35 * pulseBoost) * fEnv;
          footprint
            .setPos(wx, 0.05, wz)
            .setRot(-HALF_PI, 0, -rec.archYaw)
            .setScale(rWorld * 2.02)
            .setOpacity(Math.min(1, footAlpha))
            .setTime(t);
        }
      }

      // Vertical database gateway arch frame locking into ground
      const riseU = easeOutBack(remap(t, 0.02, 0.14));
      if (rec.arch) {
        const aAlpha = smoothstep(0.02, 0.06, t) * (1.0 - erode);
        rec.arch.setVisible(aAlpha > 0.01);
        if (aAlpha > 0.01) {
          const archW = rWorld * 2.15;
          const archH = 2.18 * clamp01(riseU);
          rec.arch
            .setPos(wx, 0.0, wz)
            .setRot(0, rec.archYaw, 0)
            .setScale(archW, Math.max(0.05, archH), 0.34)
            .setOpacity(aAlpha * 0.94)
            .setDissolve(erode)
            .setHdr(lerp(1.25, 2.5, beats.climax + pulseBoost * 0.45))
            .setTime(t);
        }
      }

      // Rotating SQL row-index aperture iris inside vertical arch (dilates on 60ms holdDip, spins shut in Beat 5)
      if (rec.iris) {
        const iAlpha = smoothstep(0.04, 0.11, t) * (1.0 - erode);
        rec.iris.setVisible(iAlpha > 0.01);
        if (iAlpha > 0.01) {
          const irisDilation = (1.0 - 0.38 * beats.holdDip + 0.14 * beats.climax) * (1.0 - erode * 0.72);
          const irisR = rWorld * 0.92 * Math.max(0.05, irisDilation);
          rec.iris
            .setPos(wx, 1.08, wz)
            .setRot(HALF_PI, rec.archYaw, 0)
            .setScale(irisR, 1.0, irisR)
            .setOpacity(iAlpha * (0.85 + 0.15 * Math.sin(t * 5.0)))
            .setDissolve(erode)
            .setHdr(lerp(1.35, 2.5, beats.climax + pulseBoost * 0.5))
            .setTime(t);
        }
      }

      // Glowing DEPTH_FADE_GLSL base contact rim
      if (rec.rimDome) {
        const dAlpha = smoothstep(0.05, 0.12, t) * (1.0 - erode);
        rec.rimDome.setVisible(dAlpha > 0.01);
        if (dAlpha > 0.01) {
          rec.rimDome
            .setPos(wx, 0.02, wz)
            .setRot(0, t * 0.6, 0)
            .setScale(rWorld * 1.08, 0.42, rWorld * 1.08)
            .setOpacity(dAlpha * (0.68 + 0.32 * beats.climax + 0.25 * pulseBoost))
            .setDissolve(erode)
            .setHdr(lerp(1.25, 2.3, beats.climax + pulseBoost * 0.5))
            .setTime(t);
        }
      }

      // Paired underground floor link conduit (dims during 1500ms traversal cooldown)
      if (rec.conduit) {
        const liveMate = rec.mateOid ? activePortals.get(rec.mateOid) : null;
        if (!liveMate || liveMate.closing) {
          rec.conduit.setVisible(false);
        } else {
          updatePortalConduitTransform(rec, liveMate);
          const cdDim = rec.cooldownLeft > 0 ? lerp(0.26, 1.0, 1.0 - clamp01(rec.cooldownLeft / 1.5)) : 1.0;
          const cAlpha = smoothstep(0.10, 0.22, t) * (1.0 - erode) * 0.42 * cdDim;
          rec.conduit
            .setOpacity(cAlpha)
            .setProgress(1.0)
            .setDissolve(erode)
            .setHdr(1.15 + pulseBoost * 0.8)
            .setTime(t);
        }
      }
    },
    onDispose() {
      if (rec.iris) rec.iris.mesh.rotation.order = 'XYZ';
      if (activePortals.get(oid) === rec) {
        activePortals.delete(oid);
      }
      rec.arch = null;
      rec.iris = null;
      rec.rimDome = null;
      rec.conduit = null;
    },
  });

  activePortals.set(oid, rec);
  return false;
}

// -----------------------------------------------------------------------------
// R — Database Lock (circle, pullIn) | Topology: Architectural Drop
// Four obsidian SQL table-monolith slabs slamming down in a square vise + row-lift piston
// -----------------------------------------------------------------------------
function rCast(k, m) {
  if (!m) return false;
  // Beat 1 anticipation recoil on delayed telegraphs; return false so router runs telegraph.js + r.land
  if (m.sid != null && m.delay && m.delay > 40) {
    k.recoil(m.sid, 'r', 0.9);
    k.pulseRim(m.sid, 0x55ff55, 1.7, 0.55);
  }
  return false;
}

function rLand(k, m, x, y) {
  const sid = m && m.sid;
  const rSim = (m && m.r) || 350;
  const R = rSim * S; // Exact 3.50 world units
  const wx = x * S;
  const wz = y * S;

  // Beat 1 instant-cast anticipation pose + hardhat warning flash
  if (sid != null) {
    k.recoil(sid, 'r', 0.9);
    k.pulseRim(sid, 0x55ff55, 1.7, 0.55);
    if (k.ent(sid)) {
      k.socketPos(sid, 'head', _v0);
      k.lightWorld(_v0.x, _v0.y + 0.35, _v0.z, 0x55ff55, 4.5, 0.22);
    }
  }

  // Beat 2 crisp ground perimeter lock on frame 0
  k.ring(x, y, rSim, 0x55ff55, 0.52, 0, 0.85);

  k.spawnEffect({
    dur: 1.95,
    buildupEnd: 0.045,
    telegraphEnd: 0.065,
    holdStart: 0.065,
    holdEnd: 0.150,   // Exact 85 ms hydraulic lock clunk (holdDip)
    climaxEnd: 0.220, // 2-frame inverted deadlock flash + piston eruption
    sustainEnd: 1.05, // Matches 900 ms airborne lift duration
    hdrPeak: 3.0,
    onInit(ctx) {
      ctx.data.climaxFired = false;

      // Beat 2: Octagonal-square perimeter bezel locked on frame 0 (exact 350 px radius)
      ctx.data.bezel = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#55FF55',
        secondary: '#0E2914',
        core: '#FFFFFF',
        spinDir: 0.0,
      });

      // Beat 3-5: Four towering obsidian SQL table-monolith slabs in a square vise
      ctx.data.slabs = [
        ctx.mesh('solid', 'dropMonolith', {
          dark: '#0E2914',
          mid: '#55FF55',
          core: '#FFFFFF',
          fresnelPower: 2.2,
          contactWidth: 0.65,
          hdrBoost: 1.65,
        }),
        ctx.mesh('solid', 'dropMonolith', {
          dark: '#0E2914',
          mid: '#55FF55',
          core: '#FFFFFF',
          fresnelPower: 2.2,
          contactWidth: 0.65,
          hdrBoost: 1.65,
        }),
        ctx.mesh('solid', 'dropMonolith', {
          dark: '#0E2914',
          mid: '#55FF55',
          core: '#FFFFFF',
          fresnelPower: 2.2,
          contactWidth: 0.65,
          hdrBoost: 1.65,
        }),
        ctx.mesh('solid', 'dropMonolith', {
          dark: '#0E2914',
          mid: '#55FF55',
          core: '#FFFFFF',
          fresnelPower: 2.2,
          contactWidth: 0.65,
          hdrBoost: 1.65,
        }),
      ];

      // Beat 3-4: Central hydraulic row-lift piston (solid cylinder on desktop + volumetric beam core)
      ctx.data.pistonSolid = !k.lite ? ctx.mesh('solid', 'cylinder', {
        dark: '#0E2914',
        mid: '#55FF55',
        core: '#FFFFFF',
        fresnelPower: 2.0,
        contactWidth: 0.6,
        hdrBoost: 2.2,
      }) : null;

      ctx.data.pistonBeam = ctx.mesh('beam', 'beam', {
        dark: '#0E2914',
        mid: '#55FF55',
        core: '#FFFFFF',
        scrollSpeed: 4.8,
        contactWidth: 0.6,
        hdrBoost: 3.0,
        additive: true,
      });

      // Beat 3-5: Ground deadlock vortex & cooling dark #0E2914 scorch grid
      ctx.data.floorGrid = ctx.mesh('vortex', 'polarRing', {
        outer: '#0E2914',
        mid: '#55FF55',
        inner: '#55FF55',
        hot: '#FFFFFF',
        swirlTwist: 1.2,
        spinSpeed: 1.1,
        radialSpeed: 0.75,
        hdrBoost: 2.2,
      });

      // Beat 3: Inward 170 px pull-in suction streams from the 350 px perimeter
      _posObj.x = wx;
      _posObj.y = 0.55;
      _posObj.z = wz;
      ctx.data.suction = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: _posObj,
        count: k.lite ? 10 : 18,
        radius: R * 0.95,
        height: 0.95,
        speed: 2.8,
        delay: 0.04,
        life: 0.34,
        scaleMin: 0.16,
        scaleMax: 0.30,
        colorA: '#55FF55',
        colorB: '#FFFFFF',
        hdr: 2.4,
      });

      // Beat 4-5: 28 instanced shattered schema floor tiles arcing through gravity and settling
      _posObj.x = wx;
      _posObj.y = 0.14;
      _posObj.z = wz;
      ctx.data.tiles = ctx.burstInstanced('debris', {
        origin: _posObj,
        count: k.lite ? 14 : 28,
        delay: 0.15,
        life: 1.55,
        spreadRadius: R * 0.72,
        speedMin: 1.3,
        speedMax: 4.1,
        upMin: 3.5,
        upMax: 6.4,
        gravity: 11.5,
        drag: 0.85,
        floorClamp: true,
        scaleMin: 0.22,
        scaleMax: 0.44,
        aspectX: 1.38,
        aspectY: 0.30,
        aspectZ: 1.22,
        colorA: '#55FF55',
        colorB: '#0E2914',
        hdr: 1.45,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      // One-shot climax impulse at t = 150ms (end of 85ms hydraulic lock clunk)
      if (t < 0.150) {
        ctx.data.climaxFired = false;
      } else if (!ctx.data.climaxFired && dt > 0) {
        ctx.data.climaxFired = true;
        _v0.set(wx, 0.85, wz);
        _impOpt.worldPos = _v0;
        _impOpt.shockwave = 0.38;
        _impOpt.shockDur = 0.42;
        _impOpt.flash = 0.32;
        _impOpt.colorWash = 0.22;
        _impOpt.washA = '#0E2914';
        _impOpt.washB = '#55FF55';
        _impOpt.chroma = 0.26;
        _impOpt.impactFrame = 0.85;
        _impOpt.impactDur = 0.045;
        _impOpt.impactMode = 4; // Inverted RGB/monochrome scan-glitch (auto-disabled under reducedMotion)
        _impOpt.bubbleDistort = 0;
        _impOpt.dur = 0.45;
        k.impactPost(_impOpt);
        k.bloomPulse(0.55, 0.26);
        k.shake(0.22);
        k.lightWorld(wx, 1.8, wz, 0xffffff, 11.0, 0.38);
      }

      const { bezel, slabs, pistonSolid, pistonBeam, floorGrid } = ctx.data;

      // Beat 2-5 perimeter bezel (exact 350 px radius = R * 2.02 plane width)
      if (bezel) {
        const bAlpha = (1.0 - smoothstep(1.25, 1.95, t));
        bezel.setVisible(bAlpha > 0.01);
        if (bAlpha > 0.01) {
          const bezelPulse = 0.72 + 0.28 * beats.telegraph + 0.35 * beats.climax;
          bezel
            .setPos(wx, 0.06, wz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(R * 2.02 * (1.0 - 0.04 * beats.holdDip))
            .setOpacity(Math.min(1.0, bAlpha * bezelPulse))
            .setTime(t);
        }
      }

      // Beat 3-5 four obsidian SQL table-monolith slabs in a square vise
      const dropU = easeInQuad(remap(t, 0.0, 0.065));
      const sinkU = easeInQuad(beats.aftermath);
      const clampIn = 0.36 * beats.holdDip + 0.24 * beats.sustain;
      const slabDist = R * 0.86 - clampIn;
      const slabY = t < 0.065
        ? lerp(5.4, 0.0, dropU)
        : lerp(0.0, -2.6, sinkU);
      const slabWidth = R * 0.90;
      const slabHeight = 2.35 * (1.0 - 0.08 * beats.holdDip + 0.05 * beats.climax);
      const slabAlpha = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.72, 1.0, beats.aftermath));
      const slabHdr = lerp(1.35, 3.0, beats.climax);

      for (let i = 0; i < 4; i += 1) {
        const slab = slabs[i];
        if (!slab) continue;
        slab.setVisible(slabAlpha > 0.01);
        if (slabAlpha <= 0.01) continue;

        const ang = i * HALF_PI;
        const vib = (t >= 0.15 && t <= 1.05) ? (Math.sin(t * 48.0 + i * 1.7) * 0.025) : 0;
        const sx = wx + Math.cos(ang) * (slabDist + vib);
        const sz = wz + Math.sin(ang) * (slabDist + vib);

        slab
          .setPos(sx, slabY, sz)
          .setRot(0, -ang + HALF_PI, 0)
          .setScale(slabWidth, slabHeight, 0.72)
          .setOpacity(slabAlpha)
          .setDissolve(beats.aftermath * 0.85)
          .setHdr(slabHdr)
          .setTime(t);
      }

      // Beat 3-5 central row-lift hydraulic piston erupting at t = 150ms
      const pistonRise = easeOutExpo(remap(t, 0.150, 0.235));
      const pistonDrop = easeInQuad(beats.aftermath);
      const pistonEnv = t >= 0.148 ? (pistonRise * (1.0 - pistonDrop)) : 0;
      const pistonH = 2.85 * pistonEnv;

      if (pistonSolid) {
        pistonSolid.setVisible(pistonEnv > 0.02);
        if (pistonEnv > 0.02) {
          const pRad = lerp(1.25, 0.95, remap(t, 0.15, 1.05));
          pistonSolid
            .setPos(wx, pistonH * 0.5, wz)
            .setRot(0, t * 1.6, 0)
            .setScale(pRad, Math.max(0.05, pistonH), pRad)
            .setOpacity(Math.min(1, pistonEnv * 1.1))
            .setDissolve(beats.aftermath * 0.8)
            .setHdr(lerp(1.4, 3.0, beats.climax))
            .setTime(t);
        }
      }

      if (pistonBeam) {
        pistonBeam.setVisible(pistonEnv > 0.02);
        if (pistonEnv > 0.02) {
          const bRad = lerp(3.4, 2.2, remap(t, 0.15, 1.05)) * (1.0 + 0.35 * beats.climax);
          pistonBeam
            .setPos(wx, 0.05, wz)
            .setRot(-HALF_PI, 0, 0)
            .setScale(bRad, bRad, Math.max(0.1, pistonH * 1.18))
            .setOpacity(pistonEnv * 0.92)
            .setProgress(1.0)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.5, 3.0, beats.climax))
            .setTime(t);
        }
      }

      // Beat 3-5 ground shockwave + cooling dark #0E2914 schema scorch grid
      if (floorGrid) {
        const gAlpha = smoothstep(0.14, 0.18, t) * (1.0 - smoothstep(0.55, 1.0, beats.aftermath));
        floorGrid.setVisible(gAlpha > 0.01);
        if (gAlpha > 0.01) {
          const gScale = lerp(R * 0.45, R * 1.02, easeOutExpo(remap(t, 0.14, 0.34)));
          floorGrid
            .setPos(wx, 0.07, wz)
            .setRot(0, 0, 0)
            .setScale(gScale, 1.0, gScale)
            .setOpacity(gAlpha * 0.86)
            .setDissolve(beats.aftermath * 0.92)
            .setHdr(lerp(0.65, 2.6, beats.climax + beats.sustain * 0.25))
            .setTime(t);
        }
      }
    },
  });
}

export default {
  atk: {
    upgraded: true,
    topology: 'Angular Cone',
    fire: aaFire,
    hit: aaHit,
  },
  q: {
    upgraded: true,
    topology: 'Catenary Chains',
    cast: qCast,
    land: qLand,
  },
  w: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast: wCast,
  },
  e: {
    upgraded: true,
    topology: 'Curved Refractive Dome/Wall',
    cast: eCast,
  },
  r: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast: rCast,
    land: rLand,
  },
};

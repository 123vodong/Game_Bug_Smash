/**
 * Rush (`courier`) — AAA 3D VFX Module.
 *
 * Theme: High-speed urban parcel-delivery rider (box-cutter tracking-barcode slashes,
 * scorching twin tire-track GPS turn-chevron speed gates, corrugated shipping parcels
 * with holographic route odometers, 40-instance tip-coin & receipt flocking fountains,
 * and 24 fps crimson-gold surge-pricing lightning arcs with orbiting 2x neon chevrons).
 *
 * Locked Topologies & 3-Value HDR Palettes (bloom threshold 1.06):
 *  - AA : Angular Cone        | #361905 / #FF7A1A / #FFF2D6 (2.0x)
 *  - Q  : Linear Rail         | #3B1A06 / #FF7A1A / #FFFFFF (2.8x)
 *  - W  : Architectural Drop  | #33200B / #FFD23F / #FFFBE0 (2.2x)
 *  - E  : Flocking Swarm      | #382308 / #FFBA49 / #FFFFFF (2.7x)
 *  - R  : Stepped Fractal Arcs| #3D0E0E / #FF3E3B / #FFF59E (3.0x)
 *
 * Zero Math.random(), zero per-frame heap allocations, deterministic scrub-safe timelines.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import { clamp01, easeInQuad, easeOutBack, easeOutExpo, lerp, remap, smoothstep } from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const fin = Number.isFinite;

// Module-level zero-allocation scratch math & parameter containers
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _dir0 = new THREE.Vector3();
const _dir1 = new THREE.Vector3();
const _gates = [null, null, null, null];
const _chevs = [null, null];

const _lgtOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.35,
  widthStart: 0.12,
  widthEnd: 0.04,
  archY: 0,
};

const _impOpts = {
  worldPos: _v5,
  dur: 0.24,
  washA: '#ff7a1a',
  washB: '#ffffff',
  shockwave: 0,
  shockDur: 0.2,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.05,
  impactMode: 4,
  impactAngle: 0,
  heatHaze: 0,
};

// Active per-entity state trackers (package carry + Peak Hours 2x surge)
const activePackages = new Map();
const activePeakHours = new Map();

// Deterministic [0..1) hash from integer seed + index (zero allocations)
function hash01(seed, idx) {
  let h = (seed ^ Math.imul(idx + 1, 374761393)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return (((h ^ (h >>> 16)) >>> 0) % 1000000) / 1000000;
}

function isPeakActive(k, sid) {
  if (sid && activePeakHours.has(sid)) {
    const rec = activePeakHours.get(sid);
    if (rec && rec.handle && rec.handle.isAlive()) return true;
    activePeakHours.delete(sid);
  }
  const tags = sid ? k.kitTags(sid) : null;
  return !!(tags && (tags.peak === '1' || tags.peak === 'true' || tags.tipMul === '2'));
}

function normalizeTip(rawTip, fallback = 0.25) {
  if (!fin(rawTip)) return fallback;
  const v = rawTip > 2.0 ? rawTip * 0.01 : rawTip;
  return Math.max(0.25, Math.min(2.0, v));
}

function resolveEntityWorld(k, id, fallbackSimX, fallbackSimY, yWorld, outVec) {
  if (id != null && k.ent(id)) {
    k.socketPos(id, 'feet', outVec);
    outVec.y = yWorld;
    return outVec;
  }
  outVec.set((fin(fallbackSimX) ? fallbackSimX : 0) * S, yWorld, (fin(fallbackSimY) ? fallbackSimY : 0) * S);
  return outVec;
}

/**
 * Spawns alpha-eroding brown-gold cardboard & packing-tape confetti shred
 * when a carried parcel times out (25 s) or drops on death without delivery.
 */
function spawnPackageShred(k, wx, wy, wz, seedVal) {
  if (!k || !k.spawnEffect) return;
  const isLite = !!k.lite;
  k.spawnEffect({
    dur: 0.65,
    seed: seedVal,
    holdStart: 0.0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: 0.26,
    hdrPeak: 1.5,
    onInit(ctx) {
      ctx.data.shred = ctx.burstInstanced('box', {
        origin: { x: wx, y: wy, z: wz },
        count: isLite ? 8 : 16,
        delay: 0.02,
        life: 0.58,
        speedMin: 1.4,
        speedMax: 3.4,
        upMin: 1.2,
        upMax: 3.0,
        drag: 2.6,
        gravity: 7.5,
        scaleMin: 0.14,
        scaleMax: 0.26,
        aspectX: 1.2,
        aspectY: 0.18,
        aspectZ: 0.75,
        colorA: '#33200B',
        colorB: '#FFD23F',
        hdr: 1.0,
      });
      ctx.data.tape = ctx.burstInstanced('debris', {
        origin: { x: wx, y: wy, z: wz },
        count: isLite ? 5 : 10,
        delay: 0.03,
        life: 0.52,
        speedMin: 1.0,
        speedMax: 2.6,
        upMin: 0.8,
        upMax: 2.2,
        drag: 3.0,
        gravity: 5.2,
        scaleMin: 0.10,
        scaleMax: 0.20,
        aspectX: 1.5,
        aspectY: 0.22,
        aspectZ: 0.45,
        colorA: '#FFD23F',
        colorB: '#33200B',
        hdr: 0.95,
      });
    },
  });
}

/**
 * Sustained 25 s Carried Package + Holographic Route Odometer state synced with `kit:pkg`.
 * Handles Low Tip (< 1300 px), High/Max Tip (1300-2600 px or Peak 2x), Expiring (< 4 s),
 * death/stealth hiding, and clean timeout dissolve.
 */
function startCarriedPackage(k, sid, m) {
  if (!k || !k.spawnEffect || !sid) return;
  const prev = activePackages.get(sid);
  if (prev) {
    prev.delivered = true; // suppress shred on intentional re-pickup
    if (prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activePackages.delete(sid);
  }

  const isLite = !!k.lite;
  const carryDur = Math.max(1.0, ((m && fin(m.ms) ? m.ms : 25000) / 1000));
  const initTip = normalizeTip(m && m.tip, 0.25);
  const initDist = fin(m && m.dist) ? Math.max(0, m.dist) : Math.max(0, (initTip - 0.25) / 0.75) * 2600;
  const state = {
    sid,
    handle: null,
    distPx: initDist,
    tipFrac: initTip,
    delivered: false,
    shredded: false,
    lastX: 0,
    lastZ: 0,
    hasLast: false,
    bobLagY: 0,
    lastStep: -1,
    hadPkgTag: false,
  };

  const handle = k.spawnEffect({
    dur: carryDur,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.12,
    sustainEnd: Math.max(0.5, carryDur - 0.45),
    hdrPeak: 2.0,
    onInit(ctx) {
      const basis = k.socketBasis(sid, 'chest', _v0, _dir0);
      state.lastX = basis.pos.x;
      state.lastZ = basis.pos.z;
      state.hasLast = true;
      state.bobLagY = basis.pos.y;

      // Sculpted corrugated cardboard shipping parcel riding on chest rear offset
      ctx.data.parcel = ctx.mesh('solid', 'box', {
        dark: '#33200B',
        mid: '#9E6B2E',
        core: '#FFD23F',
        fresnelPower: 2.6,
        contactWidth: 0.4,
        hdrBoost: 0.92,
        additive: false,
      });

      // Holographic packing-slip tape harness & scanner barcode frame
      ctx.data.straps = !isLite
        ? ctx.mesh('ribbon', 'cageFrame', {
          outer: '#33200B',
          mid: '#FFD23F',
          hot: '#FFFBE0',
          scrollSpeed: 1.8,
          hdrBoost: 0.9,
          additive: true,
        })
        : null;

      // Holographic route odometer ribbon trailing behind chest
      ctx.data.odoTrail = ctx.trail({
        outer: '#33200B',
        mid: '#FFD23F',
        hot: '#FFFBE0',
        scrollSpeed: 3.4,
        hdrBoost: 1.15,
        additive: true,
      });
      if (ctx.data.odoTrail) {
        _v1.set(
          basis.pos.x - basis.dir.x * 0.28,
          basis.pos.y + 0.06,
          basis.pos.z - basis.dir.z * 0.28,
        );
        ctx.data.odoTrail.reset(_v1);
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const { parcel, straps, odoTrail } = ctx.data;
      const ent = k.ent(sid);
      const tags = k.kitTags(sid);
      const hasTag = !!(tags.pkg && tags.pkg !== '0' && tags.pkg !== 'false');
      if (hasTag) state.hadPkgTag = true;

      // Death or stealth visibility gate
      const isDead = !!(ent && (ent.dead || ent.alive === false));
      const isStealthed = !!(ent && ent.stealthed);
      if (isDead && !state.delivered && !state.shredded) {
        state.shredded = true;
        k.socketPos(sid, 'chest', _v0);
        spawnPackageShred(k, _v0.x, _v0.y, _v0.z, (t * 1000) | 0);
        if (parcel) parcel.setVisible(false);
        if (straps) straps.setVisible(false);
        if (odoTrail) odoTrail.setVisible(false);
        if (state.handle && state.handle.isAlive()) state.handle.stop();
        return;
      }

      // If live sim cleared kit:pkg tag without delivery, dissolve cleanly
      if (state.hadPkgTag && !hasTag && !state.delivered && !state.shredded && t > 0.25) {
        state.shredded = true;
        k.socketPos(sid, 'chest', _v0);
        spawnPackageShred(k, _v0.x, _v0.y, _v0.z, ((t * 1000) | 0) + 17);
        if (parcel) parcel.setVisible(false);
        if (straps) straps.setVisible(false);
        if (odoTrail) odoTrail.setVisible(false);
        if (state.handle && state.handle.isAlive()) state.handle.stop();
        return;
      }

      if (isStealthed) {
        if (parcel) parcel.setVisible(false);
        if (straps) straps.setVisible(false);
        if (odoTrail) odoTrail.setVisible(false);
        return;
      }

      const basis = k.socketBasis(sid, 'chest', _v0, _dir0);
      const cx = basis.pos.x;
      const cy = basis.pos.y;
      const cz = basis.pos.z;
      const fx = basis.dir.x;
      const fz = basis.dir.z;

      // Accumulate real traveled distance for odometer ribbon & tip scaling
      if (state.hasLast && dt > 0) {
        const movedW = Math.hypot(cx - state.lastX, cz - state.lastZ);
        if (movedW > 0.002 && movedW < 12.0) {
          state.distPx = Math.min(2600, state.distPx + movedW / S);
        }
      }
      state.lastX = cx;
      state.lastZ = cz;
      state.hasLast = true;

      // Sync optional explicit tag/preset tip overrides
      if (tags.pkgDist && fin(Number(tags.pkgDist))) {
        state.distPx = Math.max(state.distPx, Number(tags.pkgDist));
      }
      const peakOn = isPeakActive(k, sid);
      const baseTip = clamp01(0.25 + 0.75 * clamp01(state.distPx / 2600));
      state.tipFrac = peakOn ? Math.min(2.0, baseTip * 2.0) : baseTip;

      const highTip = state.distPx >= 1300 || peakOn;
      const remaining = carryDur - t;
      const expiring = remaining < 4.0;
      const expireFade = remaining < 0.45 ? clamp01(remaining / 0.45) : 1.0;

      // 2-frame inertia bob behind torso cadence (1.6 s cycle period)
      const cadenceY = Math.sin(((t - 0.033) / 1.6) * TWO_PI * 2.0) * 0.025;
      state.bobLagY = dt > 0 ? lerp(state.bobLagY, cy + cadenceY, Math.min(1, dt * 24)) : (cy + cadenceY);

      const px = cx - fx * 0.28;
      const py = state.bobLagY + 0.08;
      const pz = cz - fz * 0.28;
      const yaw = Math.atan2(fx, fz);

      // Expiring barcode warning pulses amber-red briskly (< 4000 ms)
      const warnPulse = expiring ? (0.5 + 0.5 * Math.sin(t * 28.0)) : 0.0;
      const introPop = smoothstep(0.0, 0.08, t);

      if (parcel) {
        parcel.setVisible(true);
        parcel.setPos(px, py, pz);
        // +8 deg forward-braced carry posture tilt
        parcel.setRot(0.14, yaw, 0);
        const sPop = 0.2 + 0.8 * introPop;
        parcel.setScale(0.36 * sPop, 0.30 * sPop, 0.32 * sPop);
        parcel.setOpacity(expireFade);
        parcel.setDissolve(1.0 - expireFade);
        // Idle core luminance stays < 0.9 at low tip, intensifies at max tip / peak 2x
        const parcelHdr = expiring
          ? lerp(0.95, 1.85, warnPulse)
          : (highTip ? 1.55 : 0.85);
        parcel.setHdr(parcelHdr);
        parcel.setTime(t);
        if (expiring && parcel.uniforms.uColorCore) {
          parcel.uniforms.uColorCore.value.setHex(warnPulse > 0.55 ? 0xff3e3b : 0xffd23f);
        } else if (parcel.uniforms.uColorCore) {
          parcel.uniforms.uColorCore.value.setHex(highTip ? 0xfffbe0 : 0xffd23f);
        }
      }

      if (straps) {
        straps.setVisible(true);
        straps.setPos(px, py - 0.16, pz);
        straps.setRot(0.14, yaw, 0);
        const sPop = 0.2 + 0.8 * introPop;
        straps.setScale(0.39 * sPop, 0.33 * sPop, 0.35 * sPop);
        straps.setOpacity((highTip ? 0.92 : 0.65) * expireFade);
        straps.setDissolve(1.0 - expireFade);
        straps.setHdr(expiring ? lerp(1.0, 2.1, warnPulse) : (highTip ? 1.85 : 0.88));
        straps.setTime(t);
        if (straps.uniforms.uColorMid) {
          straps.uniforms.uColorMid.value.setHex(expiring && warnPulse > 0.5 ? 0xff3e3b : (highTip ? 0xfffbe0 : 0xffd23f));
        }
      }

      // Elongating holographic route odometer ribbon behind chest
      if (odoTrail) {
        const showRibbon = state.distPx > 140 || highTip || peakOn;
        odoTrail.setVisible(showRibbon);
        if (showRibbon) {
          const ribbonW = lerp(0.08, peakOn ? 0.24 : 0.18, clamp01(state.distPx / 2600));
          _v1.set(px - fx * 0.16, py, pz - fz * 0.16);
          odoTrail.push(_v1, ctx.cameraPos, ribbonW);
          odoTrail.setOpacity(lerp(0.35, 0.88, clamp01(state.distPx / 2600)) * expireFade);
          odoTrail.setHdr(expiring ? lerp(1.0, 2.0, warnPulse) : (highTip ? 1.75 : 1.05));
          odoTrail.setTime(t);
          if (odoTrail.uniforms.uColorMid) {
            odoTrail.uniforms.uColorMid.value.setHex(
              expiring && warnPulse > 0.5 ? 0xff3e3b : (peakOn ? 0xff7a1a : 0xffd23f),
            );
          }
        }
      }
    },
    onDispose() {
      if (activePackages.get(sid) === state) activePackages.delete(sid);
      if (!state.delivered && !state.shredded) {
        state.shredded = true;
        k.socketPos(sid, 'chest', _v0);
        spawnPackageShred(k, _v0.x, _v0.y, _v0.z, 9137);
      }
    },
  });

  state.handle = handle;
  activePackages.set(sid, state);
}

/**
 * Spawns the E (Deliver) arrival burst, 40-instance flocking tip-coin + receipt fountain,
 * and either Ally Champion gift-tape shield wrap or Allied Tower shipping-crate repair seal.
 */
function spawnDeliverPayload(k, m, txSim, tySim, rushSid, tipFrac, peakOn, isTower) {
  if (!k || !k.spawnEffect) return;
  const isLite = !!k.lite;
  const targId = (m && (m.id ?? m.tid ?? m.to)) ?? null;
  const x0Sim = fin(m && m.x0) ? m.x0 : (k.me(m).x);
  const y0Sim = fin(m && m.y0) ? m.y0 : (k.me(m).y);
  const x1Sim = fin(txSim) ? txSim : x0Sim;
  const y1Sim = fin(tySim) ? tySim : y0Sim;

  const dxSim = x1Sim - x0Sim;
  const dySim = y1Sim - y0Sim;
  const distSim = Math.hypot(dxSim, dySim);
  const ux = distSim > 1e-3 ? dxSim / distSim : 1;
  const uz = distSim > 1e-3 ? dySim / distSim : 0;
  const simAng = Math.atan2(uz, ux);
  const yaw = Math.atan2(ux, uz);
  const lenW = Math.max(0.4, Math.min(7.2, distSim * S));

  // Scale coin & receipt swarm count: 18 at tipMin -> 40 at maxTip / Peak 2x (mobile capped at 20)
  const tipNorm = clamp01((tipFrac - 0.25) / 0.75);
  const desktopCount = Math.round(lerp(18, 40, peakOn ? 1.0 : tipNorm));
  const swarmCount = isLite ? Math.min(20, Math.max(10, Math.round(desktopCount * 0.5))) : desktopCount;

  // Authoritative telegraph drop-route line on ground
  if (k.telegraph && distSim > 30) {
    k.telegraph.tele({
      x: x0Sim,
      y: y0Sim,
      mode: 2,
      a: lenW,
      b: 0.42,
      rot: -simAng,
      color: 0xffba49,
      delay: 0.14,
    });
  }

  // Anticipation recoil & rim flash on Rush
  if (rushSid) {
    k.recoil(rushSid, 'e', 0.42);
    k.pulseRim(rushSid, 0xffba49, 1.3, 0.26);
  }

  // Clear carried package immediately on delivery launch/climax
  const pkgRec = rushSid ? activePackages.get(rushSid) : null;
  if (pkgRec) pkgRec.delivered = true;

  const x0W = x0Sim * S;
  const z0W = y0Sim * S;
  const x1W = x1Sim * S;
  const z1W = y1Sim * S;
  const effectDur = isTower ? 2.15 : 3.20;

  k.spawnEffect({
    dur: effectDur,
    buildupEnd: 0.05,
    telegraphEnd: 0.14,
    holdStart: 0.14,
    holdEnd: 0.20, // crisp 60 ms doorbell-ring pause at arrival
    climaxEnd: 0.30,
    sustainEnd: effectDur - 0.75, // 750 ms cooling aftermath
    hdrPeak: 2.7,
    onInit(ctx) {
      ctx.data.climaxFired = false;
      ctx.data.seedVal = ((ctx.rng() * 1e6) | 0) + 41;

      // Beat 2: Express-route packing ribbon bridge + arrival drop-mat sigil
      ctx.data.routeBeam = ctx.mesh('beam', 'beam', {
        dark: '#382308',
        mid: '#FFBA49',
        core: '#FFFFFF',
        scrollSpeed: 5.2,
        hdrBoost: 1.9,
        contactWidth: 0.45,
      });

      ctx.data.dropMat = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: '#FFBA49',
        secondary: '#382308',
        core: '#FFFFFF',
        spinDir: 1.0,
      });

      ctx.data.dashRibbon = ctx.trail({
        outer: '#382308',
        mid: '#FFBA49',
        hot: '#FFFFFF',
        scrollSpeed: 4.0,
        hdrBoost: 2.1,
      });
      if (ctx.data.dashRibbon) {
        _v0.set(x0W, 0.85, z0W);
        ctx.data.dashRibbon.reset(_v0);
      }

      // Beat 3: Parcel explosion starburst ring + doorbell-compression parcel cube
      ctx.data.parcelBox = ctx.mesh('solid', 'box', {
        dark: '#382308',
        mid: '#FFBA49',
        core: '#FFFFFF',
        fresnelPower: 2.0,
        contactWidth: 0.4,
        hdrBoost: 1.8,
      });

      ctx.data.starRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#382308',
        mid: '#FFBA49',
        hot: '#FFFFFF',
        scrollSpeed: 5.5,
        hdrBoost: 2.7,
      });

      // Beat 4a: Single pooled InstancedMesh for 40 golden tip coins + spinning paper receipts
      ctx.data.coinSwarm = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: swarmCount,
        delay: 0.20,
        life: 1.35,
        colorA: '#FFBA49',
        colorB: '#FFFFFF',
        hdr: 2.2,
      });

      // Beat 4b: Target-specific outcome (Ally Shield Ribbon vs Tower Repair Seal)
      if (isTower) {
        ctx.data.towerCage = ctx.mesh('solid', 'cageFrame', {
          dark: '#382308',
          mid: '#FFBA49',
          core: '#FFFFFF',
          fresnelPower: 2.2,
          contactWidth: 0.65,
          hdrBoost: 1.95,
          additive: false,
        });
        ctx.data.towerDome = ctx.mesh('dome', 'energyDome', {
          base: '#1E3818',
          rim: '#7ED957',
          hot: '#FFBA49',
          fresnelPower: 2.1,
          contactWidth: 0.70,
          hdrBoost: 1.75,
        });
        ctx.data.healHelix = !isLite
          ? ctx.mesh('ribbon', 'beamHelix', {
            outer: '#382308',
            mid: '#7ED957',
            hot: '#FFBA49',
            scrollSpeed: 3.4,
            hdrBoost: 2.15,
          })
          : null;
      } else {
        ctx.data.allyShield = ctx.mesh('dome', 'energyDome', {
          base: '#382308',
          rim: '#FFBA49',
          hot: '#FFFFFF',
          fresnelPower: 2.3,
          contactWidth: 0.65,
          hdrBoost: 1.65,
        });
        ctx.data.giftSash = !isLite
          ? ctx.mesh('ribbon', 'arcRibbonWide', {
            outer: '#382308',
            mid: '#FFBA49',
            hot: '#FFFFFF',
            scrollSpeed: 2.8,
            hdrBoost: 1.9,
          })
          : null;
        ctx.data.speedSigil = ctx.mesh('sigil', 'plane', {
          style: 0,
          primary: '#FFBA49',
          secondary: '#382308',
          core: '#FFFFFF',
          spinDir: 2.2,
        });
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const {
        routeBeam,
        dropMat,
        dashRibbon,
        parcelBox,
        starRing,
        coinSwarm,
        towerCage,
        towerDome,
        healHelix,
        allyShield,
        giftSash,
        speedSigil,
      } = ctx.data;

      if (dt === 0 && t < 0.20) ctx.data.climaxFired = false;

      // Live target anchor (follows ally champion or static tower)
      resolveEntityWorld(k, targId, x1Sim, y1Sim, 0.06, _v1);
      const txW = _v1.x;
      const tzW = _v1.z;

      // Live Rush chest position for coin-payout banking arc
      if (rushSid && k.ent(rushSid)) {
        k.socketPos(rushSid, 'chest', _v2);
      } else {
        _v2.set(txW - ux * 0.55, 0.95, tzW - uz * 0.55);
      }

      // Beat 1-2: Express route beam & golden dash ribbon bridge (0 -> 0.14 s)
      const dashProg = easeOutExpo(remap(t, 0.02, 0.14));
      if (routeBeam) {
        const showRoute = t < 0.42;
        routeBeam.setVisible(showRoute);
        if (showRoute) {
          routeBeam.setPos(x0W, 0.52, z0W);
          routeBeam.setRot(0, yaw, 0);
          const wScale = lerp(0.55, 1.05, beats.telegraph + beats.climax);
          routeBeam.setScale(wScale, wScale * 0.5, lenW);
          routeBeam.setProgress(dashProg);
          routeBeam.setOpacity((1.0 - smoothstep(0.22, 0.42, t)) * 0.85);
          routeBeam.setDissolve(smoothstep(0.22, 0.42, t));
          routeBeam.setHdr(lerp(1.4, 2.4, beats.climax));
          routeBeam.setTime(t);
        }
      }

      if (dashRibbon) {
        const showTrail = t < 0.55;
        dashRibbon.setVisible(showTrail);
        if (showTrail) {
          const hx = lerp(x0W, txW, dashProg);
          const hz = lerp(z0W, tzW, dashProg);
          const hy = 0.85 + Math.sin(dashProg * Math.PI) * 0.42;
          _v0.set(hx, hy, hz);
          dashRibbon.push(_v0, ctx.cameraPos, 0.24 * (1.0 - smoothstep(0.26, 0.55, t)));
          dashRibbon.setOpacity(1.0 - smoothstep(0.28, 0.55, t));
          dashRibbon.setDissolve(smoothstep(0.28, 0.55, t));
          dashRibbon.setHdr(lerp(1.5, 2.5, beats.climax));
          dashRibbon.setTime(t);
        }
      }

      // Beat 2: Expanding arrival drop-mat border at target feet
      if (dropMat) {
        const showMat = t < 0.36;
        dropMat.setVisible(showMat);
        if (showMat) {
          const matR = (isTower ? 1.85 : 1.15) * (0.7 + 0.35 * easeOutExpo(remap(t, 0, 0.14)));
          dropMat.setPos(txW, 0.06, tzW);
          dropMat.setRot(-HALF_PI, 0, simAng);
          dropMat.setScale(matR * 2.15, matR * 2.15, 1);
          const matOp = t < 0.20 ? (0.45 + 0.55 * beats.telegraph) : (1.0 - smoothstep(0.20, 0.36, t));
          dropMat.setOpacity(matOp);
          dropMat.setTime(t);
        }
      }

      // Beat 3a: Parcel flies in -> 60 ms doorbell-ring compression dip -> explodes at t = 0.20 s
      if (parcelBox) {
        const showParcel = t < 0.24;
        parcelBox.setVisible(showParcel);
        if (showParcel) {
          const bx = lerp(x0W, txW, dashProg);
          const bz = lerp(z0W, tzW, dashProg);
          const by = 0.92 + Math.sin(dashProg * Math.PI) * 0.45 - beats.holdDip * 0.16;
          const squashY = 1.0 - beats.holdDip * 0.36 + beats.climax * 0.45;
          const stretchXZ = 1.0 + beats.holdDip * 0.24 + beats.climax * 0.55;
          parcelBox.setPos(bx, by, bz);
          parcelBox.setRot(0.2 * (1.0 - dashProg), yaw + t * 5.0, 0);
          parcelBox.setScale(0.42 * stretchXZ, 0.36 * squashY, 0.38 * stretchXZ);
          parcelBox.setOpacity(t < 0.20 ? 1.0 : (1.0 - smoothstep(0.20, 0.24, t)));
          parcelBox.setHdr(t < 0.20 ? lerp(1.2, 0.55, beats.holdDip) : 2.7);
          parcelBox.setTime(t);
        }
      }

      // Beat 3b: One-shot 2-frame #FFFFFF (2.7x) starburst climax at t = 0.20 s
      if (!ctx.data.climaxFired && t >= 0.20) {
        ctx.data.climaxFired = true;
        if (pkgRec && pkgRec.handle && pkgRec.handle.isAlive()) {
          pkgRec.delivered = true;
          pkgRec.handle.stop();
        }
        k.bloomPulse(0.48, 0.18);
        k.lightWorld(txW, 1.05, tzW, 0xffba49, 15, 0.26);
        k.shake(0.07);
        _v5.set(txW, 0.95, tzW);
        _impOpts.worldPos = _v5;
        _impOpts.dur = 0.26;
        _impOpts.washA = '#ffba49';
        _impOpts.washB = '#ffffff';
        _impOpts.shockwave = 0.36;
        _impOpts.shockDur = 0.22;
        _impOpts.flash = 0.20;
        _impOpts.colorWash = 0.08;
        _impOpts.chroma = 0.12;
        _impOpts.impactFrame = 0;
        _impOpts.heatHaze = 0.12;
        k.impactPost(_impOpts);
        if (targId != null) {
          k.pulseRim(targId, isTower ? 0x7ed957 : 0xffba49, 1.6, 0.38);
        }
      }

      // Starburst explosion ring
      if (starRing) {
        const ringU = remap(t, 0.20, 0.48);
        const showRing = t >= 0.20 && t < 0.48;
        starRing.setVisible(showRing);
        if (showRing) {
          const rScl = (isTower ? 1.65 : 1.15) * (0.35 + 1.25 * easeOutExpo(ringU));
          starRing.setPos(txW, 0.95, tzW);
          starRing.setRot(HALF_PI, t * 3.5, 0);
          starRing.setScale(rScl, rScl, rScl * 0.65);
          starRing.setOpacity(1.0 - easeInQuad(ringU));
          starRing.setDissolve(smoothstep(0.4, 1.0, ringU));
          starRing.setHdr(lerp(2.7, 1.2, ringU));
          starRing.setTime(t);
        }
      }

      // Beat 4a & 5: 40-instance flocking tip coins (fountain -> bank to Rush chest) + fluttering paper receipts
      if (coinSwarm) {
        const localT = t - 0.20;
        const swarmLife = 1.35;
        const active = localT >= 0 && localT < swarmLife;
        const sSeed = ctx.data.seedVal;
        const cnt = coinSwarm.count;

        for (let i = 0; i < cnt; i += 1) {
          if (!active) {
            coinSwarm.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const r0 = hash01(sSeed, i * 5 + 0);
          const r1 = hash01(sSeed, i * 5 + 1);
          const r2 = hash01(sSeed, i * 5 + 2);
          const r3 = hash01(sSeed, i * 5 + 3);
          const r4 = hash01(sSeed, i * 5 + 4);

          const isReceipt = (i % 5 === 1) || (i % 5 === 4); // ~40% fluttering receipts, ~60% golden tip coins
          const pDelay = r0 * 0.14;
          const pt = localT - pDelay;
          if (pt <= 0) {
            coinSwarm.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }

          const ang = r1 * TWO_PI;
          const outR = lerp(0.55, isTower ? 2.15 : 1.65, r2);
          const apexH = lerp(1.45, 2.85, r3);

          if (!isReceipt) {
            // Golden Tip Coin: curls up in fountain around target, then banks back to Rush's chest
            const coinLife = lerp(0.72, 1.05, r4);
            const u = clamp01(pt / coinLife);
            if (u >= 1.0) {
              coinSwarm.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0);
              continue;
            }
            const fntU = clamp01(u / 0.50);
            const bankU = clamp01((u - 0.48) / 0.52);
            const fntX = txW + Math.cos(ang + fntU * 1.4) * outR * easeOutExpo(fntU);
            const fntZ = tzW + Math.sin(ang + fntU * 1.4) * outR * easeOutExpo(fntU);
            const fntY = 0.85 + Math.sin(fntU * Math.PI * 0.72) * apexH;

            const swirlOff = Math.sin(bankU * Math.PI) * 0.45 * (r2 - 0.5);
            const px = lerp(fntX, _v2.x, easeInQuad(bankU)) - Math.sin(ang) * swirlOff;
            const pz = lerp(fntZ, _v2.z, easeInQuad(bankU)) + Math.cos(ang) * swirlOff;
            const py = lerp(fntY, _v2.y, easeInQuad(bankU)) + Math.sin(bankU * Math.PI) * 0.35;

            const scl = (0.2 + 0.8 * smoothstep(0, 0.1, u)) * (1.0 - smoothstep(0.84, 1.0, u));
            const spin = pt * (10.0 + r3 * 8.0);
            const col = (i & 2) ? 0xffffff : 0xffba49;
            const hdr = (i & 2) ? 2.4 : 1.75;
            coinSwarm.setInstance(
              i,
              px, py, pz,
              spin * 0.6, spin, ang,
              0.17 * scl, 0.045 * scl, 0.17 * scl,
              col, hdr,
            );
          } else {
            // Paper Receipt Slip: erupts upward then flutters gently downward (g = -1.8) with curl wobble
            const recLife = lerp(0.95, 1.28, r4);
            const u = clamp01(pt / recLife);
            if (u >= 1.0) {
              coinSwarm.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0);
              continue;
            }
            const rise = easeOutExpo(clamp01(u * 2.2));
            const wobbleX = Math.sin(pt * 7.5 + r0 * TWO_PI) * 0.22 * u;
            const wobbleZ = Math.cos(pt * 6.2 + r1 * TWO_PI) * 0.22 * u;
            const px = txW + Math.cos(ang) * outR * 1.1 * rise + wobbleX;
            const pz = tzW + Math.sin(ang) * outR * 1.1 * rise + wobbleZ;
            const pyRaw = 0.95 + apexH * 0.72 * rise - 0.9 * pt * pt; // g = -1.8 -> 0.5 * 1.8 = 0.9
            const py = pyRaw < 0.05 ? 0.05 : pyRaw;

            const scl = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.62, 1.0, u));
            const flutter = Math.sin(pt * 9.0 + r2 * TWO_PI);
            coinSwarm.setInstance(
              i,
              px, py, pz,
              flutter * 0.9, ang + pt * 2.2, Math.cos(pt * 8.0 + r3 * TWO_PI) * 0.7,
              0.12 * scl, 0.015 * scl, 0.26 * scl,
              0xfffbe0, 1.0,
            );
          }
        }
      }

      // Beat 4b: Allied Tower Variant (shipping-crate repair seal + rising emerald-gold receipt ribbons)
      if (isTower) {
        const showSeal = t >= 0.19;
        const sealIn = easeOutBack(remap(t, 0.19, 0.36));
        const sealFade = 1.0 - beats.aftermath;
        if (towerCage) {
          towerCage.setVisible(showSeal);
          if (showSeal) {
            towerCage.setPos(txW, 0.05, tzW);
            towerCage.setRot(0, t * 0.45, 0);
            towerCage.setScale(1.85 * sealIn, 2.2 * sealIn, 1.85 * sealIn);
            towerCage.setOpacity(0.92 * sealFade);
            towerCage.setDissolve(beats.aftermath);
            towerCage.setHdr(lerp(1.4, 2.3, beats.climax));
            towerCage.setTime(t);
          }
        }
        if (towerDome) {
          towerDome.setVisible(showSeal);
          if (showSeal) {
            towerDome.setPos(txW, 0.04, tzW);
            towerDome.setScale(1.65 * sealIn, 2.1 * sealIn, 1.65 * sealIn);
            towerDome.setOpacity(0.72 * sealFade);
            towerDome.setDissolve(beats.aftermath);
            towerDome.setHdr(lerp(1.3, 2.1, beats.climax));
            towerDome.setTime(t);
          }
        }
        if (healHelix) {
          healHelix.setVisible(showSeal);
          if (showSeal) {
            const rise = remap(t, 0.20, 1.55);
            healHelix.setPos(txW, 0.12 + rise * 0.65, tzW);
            // Rotate +Z helix upright along +Y
            healHelix.setRot(-HALF_PI, t * 2.8, 0);
            healHelix.setScale(2.4, 2.4, 2.6 * (0.4 + 0.6 * easeOutExpo(remap(t, 0.20, 0.55))));
            healHelix.setOpacity(0.9 * sealFade);
            healHelix.setDissolve(beats.aftermath);
            healHelix.setHdr(lerp(1.6, 2.4, beats.climax));
            healHelix.setTime(t);
          }
        }
      } else {
        // Beat 4b: Ally Champion Variant (3000 ms wrapping gift-tape shield ribbon + brisk speed chevrons at feet)
        const showBuff = t >= 0.19;
        const buffIn = easeOutExpo(remap(t, 0.19, 0.34));
        const buffFade = 1.0 - beats.aftermath;
        if (allyShield) {
          allyShield.setVisible(showBuff);
          if (showBuff) {
            const pulse = 1.0 + 0.035 * Math.sin(t * 7.5);
            allyShield.setPos(txW, 0.05, tzW);
            allyShield.setScale(0.95 * buffIn * pulse, 1.42 * buffIn * pulse, 0.95 * buffIn * pulse);
            allyShield.setOpacity(0.68 * buffFade);
            allyShield.setDissolve(beats.aftermath);
            allyShield.setHdr(lerp(1.25, 2.2, beats.climax));
            allyShield.setTime(t);
          }
        }
        if (giftSash) {
          giftSash.setVisible(showBuff);
          if (showBuff) {
            giftSash.setPos(txW, 0.92, tzW);
            giftSash.setRot(0.58, t * 3.2, 0.42);
            giftSash.setScale(0.78 * buffIn, 0.78 * buffIn, 0.78 * buffIn);
            giftSash.setOpacity(0.88 * buffFade);
            giftSash.setDissolve(beats.aftermath);
            giftSash.setHdr(lerp(1.45, 2.3, beats.climax));
            giftSash.setTime(t);
          }
        }
        if (speedSigil) {
          speedSigil.setVisible(showBuff);
          if (showBuff) {
            speedSigil.setPos(txW, 0.06, tzW);
            speedSigil.setRot(-HALF_PI, 0, t * 2.8);
            const sigS = 1.05 * 2.15 * buffIn;
            speedSigil.setScale(sigS, sigS, 1);
            speedSigil.setOpacity(0.78 * buffFade);
            speedSigil.setTime(t);
          }
        }
      }
    },
  });
}

/**
 * Spawns Q Champion-Hit `-1.5 s` CD refund rewind spark streak snapping from victim chest back to Rush chest.
 */
function spawnQRefundStreak(k, m) {
  if (!k || !k.spawnEffect) return;
  const victimId = m.id;
  const rushSid = m.sid;
  if (!victimId || !rushSid) return;
  const victimEnt = k.ent(victimId);
  // Emphasize champion hits (or training dummies) for -1.5 s Q CD refund accent
  if (victimEnt && !victimEnt.champ && victimEnt.kind !== 'dummy') return;

  k.socketPos(victimId, 'chest', _v0);
  k.socketPos(rushSid, 'chest', _v1);
  const vx = _v0.x;
  const vy = _v0.y;
  const vz = _v0.z;
  const isLite = !!k.lite;

  k.spawnEffect({
    dur: 0.42,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.14,
    sustainEnd: 0.28,
    hdrPeak: 2.6,
    onInit(ctx) {
      ctx.data.refundSwarm = ctx.swarmInstanced('glint', {
        mode: 'arc',
        origin: { x: vx, y: vy, z: vz },
        target: { x: _v1.x, y: _v1.y, z: _v1.z },
        count: isLite ? 5 : 10,
        delay: 0.0,
        life: 0.34,
        height: 0.72,
        spread: 0.38,
        scaleMin: 0.12,
        scaleMax: 0.24,
        colorA: '#FFFFFF',
        colorB: '#FF7A1A',
        hdr: 2.5,
      });
      ctx.data.rewindTrail = ctx.trail({
        outer: '#3B1A06',
        mid: '#FF7A1A',
        hot: '#FFFFFF',
        scrollSpeed: 5.5,
        hdrBoost: 2.5,
      });
      if (ctx.data.rewindTrail) {
        _v2.set(vx, vy, vz);
        ctx.data.rewindTrail.reset(_v2);
      }
      ctx.data.chestPing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: '#3B1A06',
        mid: '#FFD23F',
        hot: '#FFFFFF',
        scrollSpeed: 4.0,
        hdrBoost: 2.4,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const { refundSwarm, rewindTrail, chestPing } = ctx.data;
      k.socketPos(rushSid, 'chest', _v1);
      if (refundSwarm) {
        refundSwarm.setTarget(_v1.x, _v1.y, _v1.z);
      }
      const u = easeOutExpo(remap(t, 0.0, 0.24));
      if (rewindTrail) {
        _v2.set(
          lerp(vx, _v1.x, u),
          lerp(vy, _v1.y, u) + Math.sin(u * Math.PI) * 0.58,
          lerp(vz, _v1.z, u),
        );
        rewindTrail.push(_v2, ctx.cameraPos, 0.14 * (1.0 - smoothstep(0.24, 0.42, t)));
        rewindTrail.setOpacity(1.0 - smoothstep(0.24, 0.42, t));
        rewindTrail.setTime(t);
      }
      if (chestPing) {
        const showPing = t >= 0.20;
        chestPing.setVisible(showPing);
        if (showPing) {
          const pu = remap(t, 0.20, 0.42);
          chestPing.setPos(_v1.x, _v1.y, _v1.z);
          chestPing.setRot(HALF_PI, -t * 6.0, 0);
          const sc = 0.22 + 0.58 * easeOutExpo(pu);
          chestPing.setScale(sc, sc, sc * 0.5);
          chestPing.setOpacity(1.0 - pu);
          chestPing.setTime(t);
        }
      }
    },
  });
}

export default {
  // ---------------------------------------------------------------------------
  // Basic Attack (AA): Box-Cutter Parcel-Tape Slash — Angular Cone
  // Palette: #361905 / #FF7A1A / #FFF2D6 (2.0x) | 0.30 s total | 30 ms flick
  // ---------------------------------------------------------------------------
  atk: {
    upgraded: true,
    topology: 'Angular Cone',
    fire(k, a, fromPos, toPos) {
      if (!k || !k.spawnEffect || !fromPos || !toPos) return;
      const isLite = !!k.lite;
      const fx = fromPos.x;
      const fy = fromPos.y;
      const fz = fromPos.z;
      const tx = toPos.x;
      const ty = toPos.y;
      const tz = toPos.z;

      const dx = tx - fx;
      const dz = tz - fz;
      const dist = Math.hypot(dx, dz);
      const ux = dist > 1e-4 ? dx / dist : 1;
      const uz = dist > 1e-4 ? dz / dist : 0;
      const simAng = Math.atan2(uz, ux);
      const yaw = Math.atan2(ux, uz);
      const attackerId = a && a.f;

      // Wind-up recoil & reactive rim pulse on Rush
      if (attackerId != null) {
        k.recoil(attackerId, 'atk', -0.2);
        k.pulseRim(attackerId, 0xff7a1a, 0.9, 0.14);
      }

      k.spawnEffect({
        dur: 0.30,
        buildupEnd: 0.015,
        telegraphEnd: 0.025,
        holdStart: 0.005,
        holdEnd: 0.030, // 30 ms cutter flick
        climaxEnd: 0.110,
        sustainEnd: 0.180,
        hdrPeak: 2.0,
        onInit(ctx) {
          // Blade tip glint during 30 ms cutter flick
          ctx.data.bladeGlint = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: '#FF7A1A',
            secondary: '#361905',
            core: '#FFF2D6',
            spinDir: 3.0,
          });

          // Diagonal box-cutter parcel-tape arc ribbon (65 deg crisp slice)
          ctx.data.slashArc = ctx.mesh('ribbon', 'arcRibbon', {
            outer: '#361905',
            mid: '#FF7A1A',
            hot: '#FFF2D6',
            scrollSpeed: 6.2,
            hdrBoost: 2.0,
          });

          // Volumetric angular-cone sweep fan anchored to weapon_tip
          ctx.data.slashCone = !isLite
            ? ctx.mesh('ribbon', 'coneWedge', {
              outer: '#361905',
              mid: '#FF7A1A',
              hot: '#FFF2D6',
              scrollSpeed: 5.0,
              hdrBoost: 1.75,
            })
            : null;

          // Vertical tracking-barcode sliver ticks across the slash arc
          ctx.data.barcodeBars = ctx.burstInstanced('box', {
            origin: { x: fx + ux * 0.45, y: fy, z: fz + uz * 0.45 },
            dir: { x: ux, y: 0, z: uz },
            coneSpread: 1.15,
            count: isLite ? 4 : 8,
            delay: 0.03,
            life: 0.16,
            speedMin: 1.6,
            speedMax: 3.8,
            upMin: -0.2,
            upMax: 0.6,
            drag: 4.5,
            gravity: 0.5,
            scaleMin: 0.08,
            scaleMax: 0.15,
            aspectX: 0.18,
            aspectY: 2.2,
            aspectZ: 0.22,
            colorA: '#FFF2D6',
            colorB: '#FF7A1A',
            hdr: 2.0,
          });

          // 2 loose brown-tape flecks (present even on clean miss path)
          ctx.data.looseFlecks = ctx.burstInstanced('debris', {
            origin: { x: fx + ux * 0.65, y: fy, z: fz + uz * 0.65 },
            dir: { x: ux, y: 0, z: uz },
            coneSpread: 0.9,
            count: 2,
            delay: 0.05,
            life: 0.24,
            speedMin: 1.4,
            speedMax: 2.6,
            upMin: 0.6,
            upMax: 1.5,
            drag: 2.8,
            gravity: 6.8,
            scaleMin: 0.08,
            scaleMax: 0.13,
            aspectX: 1.5,
            aspectY: 0.25,
            aspectZ: 0.5,
            colorA: '#361905',
            colorB: '#FF7A1A',
            hdr: 0.95,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const { bladeGlint, slashArc, slashCone } = ctx.data;
          // Follow live weapon_tip socket during flick if entity exists
          if (attackerId != null && k.ent(attackerId)) {
            k.socketPos(attackerId, 'weapon_tip', _v0);
          } else {
            _v0.set(fx, fy, fz);
          }

          if (bladeGlint) {
            const showGlint = t < 0.065;
            bladeGlint.setVisible(showGlint);
            if (showGlint) {
              const gEnv = t < 0.03 ? smoothstep(0, 0.03, t) : (1.0 - smoothstep(0.03, 0.065, t));
              bladeGlint.setPos(_v0.x, _v0.y, _v0.z);
              bladeGlint.setRot(0, yaw, t * 8.0);
              const gScl = 0.28 + 0.34 * gEnv;
              bladeGlint.setScale(gScl, gScl, 1);
              bladeGlint.setOpacity(gEnv * 1.15);
              bladeGlint.setTime(t);
            }
          }

          const sweepU = easeOutExpo(remap(t, 0.03, 0.11));
          const slashAlpha = t < 0.03 ? 0 : (1.0 - smoothstep(0.11, 0.28, t));

          if (slashArc) {
            slashArc.setVisible(slashAlpha > 0.005);
            if (slashAlpha > 0.005) {
              slashArc.setPos(_v0.x, _v0.y, _v0.z);
              // Diagonal 65 deg box-cutter slash sweeping across target vector
              const sweepRot = -simAng + 1.45 - sweepU * 1.15;
              slashArc.setRot(0.38, sweepRot, -0.32);
              const sR = 0.88 + 0.32 * sweepU;
              slashArc.setScale(sR, sR * 0.72, sR);
              slashArc.setOpacity(slashAlpha);
              slashArc.setDissolve(smoothstep(0.11, 0.28, t));
              slashArc.setHdr(lerp(1.4, 2.0, beats.climax));
              slashArc.setTime(t);
            }
          }

          if (slashCone) {
            slashCone.setVisible(slashAlpha > 0.005);
            if (slashAlpha > 0.005) {
              slashCone.setPos(_v0.x, _v0.y - 0.08, _v0.z);
              slashCone.setRot(0.28, yaw + (0.35 - sweepU * 0.7), -0.25);
              const cR = 1.25 * (0.45 + 0.55 * sweepU);
              slashCone.setScale(cR * 0.95, 0.65, cR);
              slashCone.setOpacity(slashAlpha * 0.72);
              slashCone.setDissolve(smoothstep(0.10, 0.26, t));
              slashCone.setHdr(lerp(1.25, 1.9, beats.climax));
              slashCone.setTime(t);
            }
          }
        },
      });
    },

    hit(k, a, hitPos) {
      if (!k || !k.spawnEffect || !hitPos) return;
      const hx = hitPos.x;
      const hy = hitPos.y;
      const hz = hitPos.z;
      const isLite = !!k.lite;

      k.spawnEffect({
        dur: 0.28,
        buildupEnd: 0.03,
        telegraphEnd: 0.05,
        holdStart: 0.04,
        holdEnd: 0.07, // synced with brief Hit Impact (t = 0.07 s)
        climaxEnd: 0.13,
        sustainEnd: 0.18,
        hdrPeak: 2.0,
        onInit(ctx) {
          ctx.data.hitFired = false;
          ctx.data.snapRing = ctx.mesh('ribbon', 'muzzleRing', {
            outer: '#361905',
            mid: '#FF7A1A',
            hot: '#FFF2D6',
            scrollSpeed: 5.5,
            hdrBoost: 2.0,
          });
          // Crisp orange tape-snap spark burst
          ctx.data.snapSparks = ctx.burstInstanced('glint', {
            origin: { x: hx, y: hy, z: hz },
            count: isLite ? 6 : 10,
            delay: 0.07,
            life: 0.18,
            speedMin: 2.2,
            speedMax: 4.8,
            upMin: 0.4,
            upMax: 2.4,
            drag: 3.4,
            gravity: 3.0,
            scaleMin: 0.10,
            scaleMax: 0.20,
            colorA: '#FFF2D6',
            colorB: '#FF7A1A',
            hdr: 2.0,
          });
          // 6 seeded shredded brown-tape curls
          ctx.data.tapeCurls = ctx.burstInstanced('debris', {
            origin: { x: hx, y: hy, z: hz },
            count: 6,
            delay: 0.07,
            life: 0.21,
            speedMin: 1.5,
            speedMax: 3.6,
            upMin: 0.8,
            upMax: 2.2,
            drag: 2.8,
            gravity: 8.0,
            scaleMin: 0.10,
            scaleMax: 0.17,
            aspectX: 1.55,
            aspectY: 0.22,
            aspectZ: 0.48,
            colorA: '#361905',
            colorB: '#FF7A1A',
            hdr: 0.95,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const { snapRing } = ctx.data;
          if (dt === 0 && t < 0.07) ctx.data.hitFired = false;
          if (!ctx.data.hitFired && t >= 0.07) {
            ctx.data.hitFired = true;
            k.lightWorld(hx, hy, hz, 0xff7a1a, 5, 0.11);
          }
          if (snapRing) {
            const show = t >= 0.07 && t < 0.21;
            snapRing.setVisible(show);
            if (show) {
              const u = remap(t, 0.07, 0.21);
              snapRing.setPos(hx, hy, hz);
              snapRing.setRot(0.65, t * 8.0, 0.45);
              const sc = 0.20 + 0.48 * easeOutExpo(u);
              snapRing.setScale(sc, sc, sc * 0.5);
              snapRing.setOpacity(1.0 - u);
              snapRing.setDissolve(smoothstep(0.35, 1.0, u));
              snapRing.setHdr(lerp(2.0, 1.1, u));
              snapRing.setTime(t);
            }
          }
        },
      });
    },
  },

  // ---------------------------------------------------------------------------
  // Q — Express Delivery (`dash`, Wall Phase + CD Refund) — Linear Rail
  // Palette: #3B1A06 / #FF7A1A / #FFFFFF (2.8x) | 55 ms hold | 650 ms aftermath
  // ---------------------------------------------------------------------------
  q: {
    upgraded: true,
    topology: 'Linear Rail',
    cast(k, m) {
      if (!k || !k.spawnEffect || !m) return false;
      // Champion hit CD-refund rewind spark streak (-1.5 s)
      if (m.k === 'hit') {
        spawnQRefundStreak(k, m);
        return true;
      }
      // Preserve authoritative telegraph + land() if routed as delayed area/circle/proj
      if (m.k === 'area' || m.k === 'circle' || m.k === 'proj') return false;

      const isLite = !!k.lite;
      const rushSid = m.sid;
      const me = k.me(m);
      const x0Sim = fin(m.x0) ? m.x0 : me.x;
      const y0Sim = fin(m.y0) ? m.y0 : me.y;
      const x1Sim = fin(m.x1) ? m.x1 : (fin(m.x) ? m.x : x0Sim + Math.cos(k.ang(m)) * 620);
      const y1Sim = fin(m.y1) ? m.y1 : (fin(m.y) ? m.y : y0Sim + Math.sin(k.ang(m)) * 620);

      const dxSim = x1Sim - x0Sim;
      const dySim = y1Sim - y0Sim;
      const distSim = Math.hypot(dxSim, dySim) || 620;
      const ux = dxSim / distSim;
      const uz = dySim / distSim;
      const perpX = -uz;
      const perpZ = ux;
      const simAng = Math.atan2(uz, ux);
      const yaw = Math.atan2(ux, uz);
      const lenW = Math.max(0.8, distSim * S);
      const hitRadiusW = (fin(m.hitRadius) ? m.hitRadius : (fin(m.r) ? m.r : 85)) * S;

      const x0W = x0Sim * S;
      const z0W = y0Sim * S;
      const x1W = x1Sim * S;
      const z1W = y1Sim * S;

      // Credit dash distance toward active kit:pkg route odometer immediately
      const pkgRec = rushSid ? activePackages.get(rushSid) : null;
      if (pkgRec && !pkgRec.delivered) {
        pkgRec.distPx = Math.min(2600, pkgRec.distPx + distSim);
      }

      // Detect wall-phase shortcut (<= 200 px wall)
      const hasWallPhase = !!(m.phased || m.wallPhase || fin(m.wallX) || (m.wall && fin(m.wall.x)));
      const wallFrac = fin(m.wallX, m.wallY)
        ? clamp01(Math.hypot(m.wallX - x0Sim, m.wallY - y0Sim) / distSim)
        : 0.48;
      const wallThickW = Math.min(2.0, Math.max(0.55, (fin(m.wallThick) ? m.wallThick : 140) * S));

      // Beat 1: Anticipation throttle crouch & rim pulse
      if (rushSid) {
        k.recoil(rushSid, 'q', 0.45);
        k.pulseRim(rushSid, 0xff7a1a, 1.4, 0.22);
      }

      // Beat 2: Authoritative 620 x 170 px (2 * hitRadius) lane border via telegraph.js
      if (k.telegraph) {
        k.telegraph.tele({
          x: x0Sim,
          y: y0Sim,
          mode: 2,
          a: lenW,
          b: hitRadiusW,
          rot: -simAng,
          color: 0xff7a1a,
          delay: 0.10,
        });
      }

      const gateCount = isLite ? 3 : 4;
      k.spawnEffect({
        dur: 1.10, // 0.45 s dash/sustain + 0.65 s (650 ms) cooling aftermath
        buildupEnd: 0.045,
        telegraphEnd: 0.055,
        holdStart: 0.045,
        holdEnd: 0.100, // crisp 55 ms throttle-rev compression dip
        climaxEnd: 0.185,
        sustainEnd: 0.450,
        hdrPeak: 2.8,
        onInit(ctx) {
          ctx.data.climaxFired = false;
          ctx.data.wallFired = false;

          // Beat 1: Rear wheel/boot orange throttle sparks at feet
          ctx.data.revSparks = ctx.burstInstanced('glint', {
            origin: { x: x0W - ux * 0.25, y: 0.14, z: z0W - uz * 0.25 },
            dir: { x: -ux, y: 0, z: -uz },
            coneSpread: 0.85,
            count: isLite ? 5 : 9,
            delay: 0.0,
            life: 0.24,
            speedMin: 1.8,
            speedMax: 4.2,
            upMin: 0.6,
            upMax: 1.8,
            drag: 3.5,
            gravity: 4.0,
            scaleMin: 0.09,
            scaleMax: 0.18,
            colorA: '#FFFFFF',
            colorB: '#FF7A1A',
            hdr: 2.4,
          });

          // Beat 3-4: Leading GPS speed-gate linear rail beam
          ctx.data.railBeam = ctx.mesh('beam', 'beam', {
            dark: '#3B1A06',
            mid: '#FF7A1A',
            core: '#FFFFFF',
            scrollSpeed: 6.4,
            hdrBoost: 2.8,
            contactWidth: 0.55,
          });

          // Beat 4: Four staggered 3D holographic GPS turn-chevron speed gates along corridor
          ctx.data.g0 = ctx.mesh('ribbon', 'muzzleRing', {
            outer: '#3B1A06', mid: '#FF7A1A', hot: '#FFFFFF', scrollSpeed: 4.2, hdrBoost: 2.6,
          });
          ctx.data.g1 = ctx.mesh('ribbon', 'muzzleRing', {
            outer: '#3B1A06', mid: '#FF7A1A', hot: '#FFFFFF', scrollSpeed: 4.4, hdrBoost: 2.7,
          });
          ctx.data.g2 = ctx.mesh('ribbon', 'muzzleRing', {
            outer: '#3B1A06', mid: '#FF7A1A', hot: '#FFFFFF', scrollSpeed: 4.6, hdrBoost: 2.8,
          });
          ctx.data.g3 = gateCount >= 4
            ? ctx.mesh('ribbon', 'muzzleRing', {
              outer: '#3B1A06', mid: '#FF7A1A', hot: '#FFFFFF', scrollSpeed: 4.8, hdrBoost: 2.8,
            })
            : null;

          // Twin scorching rubber-tire exhaust ribbons trailing from feet
          ctx.data.tireL = ctx.trail({
            outer: '#3B1A06',
            mid: '#FF7A1A',
            hot: '#FFFFFF',
            scrollSpeed: 5.0,
            hdrBoost: 2.3,
          });
          ctx.data.tireR = !isLite
            ? ctx.trail({
              outer: '#3B1A06',
              mid: '#FF7A1A',
              hot: '#FFFFFF',
              scrollSpeed: 5.0,
              hdrBoost: 2.3,
            })
            : null;
          if (ctx.data.tireL) {
            _v0.set(x0W + perpX * 0.25, 0.08, z0W + perpZ * 0.25);
            ctx.data.tireL.reset(_v0);
          }
          if (ctx.data.tireR) {
            _v0.set(x0W - perpX * 0.25, 0.08, z0W - perpZ * 0.25);
            ctx.data.tireR.reset(_v0);
          }

          // Optional wall-phase shortcut breach rings (entry + exit wall face)
          if (hasWallPhase) {
            ctx.data.wallEntry = ctx.mesh('ribbon', 'muzzleRing', {
              outer: '#3B1A06', mid: '#FF7A1A', hot: '#FFFFFF', scrollSpeed: 6.5, hdrBoost: 2.8,
            });
            ctx.data.wallExit = ctx.mesh('ribbon', 'muzzleRing', {
              outer: '#3B1A06', mid: '#FF7A1A', hot: '#FFFFFF', scrollSpeed: 6.5, hdrBoost: 2.8,
            });
          } else {
            ctx.data.wallEntry = null;
            ctx.data.wallExit = null;
          }

          // Beat 5: Smoking asphalt skid-mark erosion bed + 14 orange exhaust embers
          ctx.data.skidSmoke = !isLite
            ? ctx.mesh('smoke', 'plane', {
              shadow: '#3B1A06',
              lit: '#FF7A1A',
              softRange: 0.72,
            })
            : null;

          ctx.data.embers = ctx.burstInstanced('glint', {
            origin: { x: (x0W + x1W) * 0.5, y: 0.18, z: (z0W + z1W) * 0.5 },
            spreadRadius: lenW * 0.42,
            count: isLite ? 8 : 14,
            delay: 0.14,
            life: 0.85,
            speedMin: 0.4,
            speedMax: 1.6,
            upMin: 0.8,
            upMax: 2.4,
            drag: 2.2,
            gravity: 0.35,
            scaleMin: 0.09,
            scaleMax: 0.18,
            colorA: '#FFFFFF',
            colorB: '#FF7A1A',
            hdr: 2.2,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const { railBeam, g0, g1, g2, g3, tireL, tireR, wallEntry, wallExit, skidSmoke } = ctx.data;
          if (dt === 0 && t < 0.10) {
            ctx.data.climaxFired = false;
            ctx.data.wallFired = false;
          }

          // Beat 3: One-shot 2-frame #FFFFFF (2.8x) speed-gate ignition + directional speed-warp
          if (!ctx.data.climaxFired && t >= 0.100) {
            ctx.data.climaxFired = true;
            const midX = (x0W + x1W) * 0.5;
            const midZ = (z0W + z1W) * 0.5;
            k.bloomPulse(0.50, 0.16);
            k.lightWorld(midX, 0.95, midZ, 0xff7a1a, 15, 0.22);
            k.shake(0.08);
            _v5.set(midX, 0.85, midZ);
            _impOpts.worldPos = _v5;
            _impOpts.dur = 0.24;
            _impOpts.washA = '#ff7a1a';
            _impOpts.washB = '#ffffff';
            _impOpts.shockwave = 0.34;
            _impOpts.shockDur = 0.20;
            _impOpts.flash = 0.18;
            _impOpts.colorWash = 0.06;
            _impOpts.chroma = 0.16;
            _impOpts.impactFrame = 0;
            _impOpts.impactAngle = simAng;
            _impOpts.heatHaze = 0.22;
            k.impactPost(_impOpts);
          }

          // Straight-line launch progression (easeOutExpo)
          const launchU = easeOutExpo(remap(t, 0.100, 0.300));
          const erode = beats.aftermath;
          const tailFade = 1.0 - erode;

          // Leading linear rail beam
          if (railBeam) {
            const showRail = t >= 0.095;
            railBeam.setVisible(showRail);
            if (showRail) {
              railBeam.setPos(x0W, 0.52, z0W);
              railBeam.setRot(0, yaw, 0);
              const rW = (0.75 + 0.65 * beats.climax) * (1.0 - 0.35 * erode);
              railBeam.setScale(rW * hitRadiusW * 1.15, rW * 0.72, lenW);
              railBeam.setProgress(launchU);
              railBeam.setOpacity(0.95 * tailFade);
              railBeam.setDissolve(erode);
              railBeam.setHdr(lerp(1.4, 2.8, beats.climax));
              railBeam.setTime(t);
            }
          }

          // 4 staggered 3D GPS turn-chevron speed gates along the 620 px corridor
          _gates[0] = g0;
          _gates[1] = g1;
          _gates[2] = g2;
          _gates[3] = g3;
          for (let i = 0; i < 4; i += 1) {
            const gate = _gates[i];
            if (!gate) continue;
            const frac = (i + 0.65) / gateCount;
            const triggerT = 0.100 + frac * 0.14;
            const showG = t >= triggerT - 0.01;
            gate.setVisible(showG);
            if (showG) {
              const popU = easeOutExpo(remap(t, triggerT, triggerT + 0.09));
              const gx = x0W + ux * (lenW * frac);
              const gz = z0W + uz * (lenW * frac);
              gate.setPos(gx, 0.68, gz);
              // Slight forward lean to read as directional GPS turn-chevron speed gates
              gate.setRot(0.22, yaw, 0);
              const gs = hitRadiusW * (0.45 + 0.65 * popU) * (1.0 + 0.18 * erode);
              gate.setScale(gs, gs * 0.92, gs * 0.55);
              gate.setOpacity((0.92 * popU) * tailFade);
              gate.setDissolve(erode);
              gate.setHdr(lerp(1.6, 2.8, beats.climax));
              gate.setTime(t + i * 0.12);
            }
          }

          // Twin scorching rubber-tire exhaust trails at feet
          const headX = lerp(x0W, x1W, launchU);
          const headZ = lerp(z0W, z1W, launchU);
          const trackW = 0.24 * (1.0 - 0.5 * erode);
          if (tireL) {
            const showT = t >= 0.095;
            tireL.setVisible(showT);
            if (showT) {
              _v0.set(headX + perpX * 0.25, 0.08, headZ + perpZ * 0.25);
              tireL.push(_v0, ctx.cameraPos, trackW);
              tireL.setOpacity(0.95 * tailFade);
              tireL.setDissolve(erode);
              tireL.setHdr(lerp(1.3, 2.5, beats.climax));
              tireL.setTime(t);
            }
          }
          if (tireR) {
            const showT = t >= 0.095;
            tireR.setVisible(showT);
            if (showT) {
              _v1.set(headX - perpX * 0.25, 0.08, headZ - perpZ * 0.25);
              tireR.push(_v1, ctx.cameraPos, trackW);
              tireR.setOpacity(0.95 * tailFade);
              tireR.setDissolve(erode);
              tireR.setHdr(lerp(1.3, 2.5, beats.climax));
              tireR.setTime(t);
            }
          }

          // Wall-phase shortcut breach rings (entry & exit wall faces)
          if (wallEntry && wallExit) {
            const wallT = 0.100 + wallFrac * 0.14;
            const showW = t >= 0.03;
            wallEntry.setVisible(showW);
            wallExit.setVisible(showW);
            if (showW) {
              const entryD = Math.max(0.4, lenW * wallFrac - wallThickW * 0.5);
              const exitD = Math.min(lenW - 0.3, lenW * wallFrac + wallThickW * 0.5);
              const burstU = easeOutExpo(remap(t, wallT, wallT + 0.10));
              const ringFade = t < wallT ? (0.45 * beats.telegraph) : (1.0 - smoothstep(wallT + 0.12, 0.65, t));
              const wScl = t < wallT ? 0.55 : (0.55 + 0.95 * burstU);

              wallEntry.setPos(x0W + ux * entryD, 0.72, z0W + uz * entryD);
              wallEntry.setRot(0, yaw, t * 4.0);
              wallEntry.setScale(wScl, wScl, wScl * 0.45);
              wallEntry.setOpacity(ringFade);
              wallEntry.setDissolve(smoothstep(wallT + 0.14, 0.65, t));
              wallEntry.setHdr(t >= wallT ? 2.8 : 1.4);
              wallEntry.setTime(t);

              wallExit.setPos(x0W + ux * exitD, 0.72, z0W + uz * exitD);
              wallExit.setRot(0, yaw, -t * 4.5);
              wallExit.setScale(wScl * 1.08, wScl * 1.08, wScl * 0.45);
              wallExit.setOpacity(ringFade);
              wallExit.setDissolve(smoothstep(wallT + 0.14, 0.65, t));
              wallExit.setHdr(t >= wallT ? 2.8 : 1.5);
              wallExit.setTime(t);

              if (!ctx.data.wallFired && t >= wallT) {
                ctx.data.wallFired = true;
                k.lightWorld(x0W + ux * exitD, 0.85, z0W + uz * exitD, 0xffffff, 10, 0.15);
              }
            }
          }

          // Beat 5: Smoking asphalt skid-mark bed eroding tail-to-head
          if (skidSmoke) {
            const showSmk = t >= 0.14;
            skidSmoke.setVisible(showSmk);
            if (showSmk) {
              const smkU = remap(t, 0.14, 1.10);
              const drift = erode * 0.35;
              skidSmoke.setPos((x0W + x1W) * 0.5 + ux * drift, 0.10 + erode * 0.24, (z0W + z1W) * 0.5 + uz * drift);
              skidSmoke.setRot(-HALF_PI, 0, -simAng);
              skidSmoke.setScale(lenW * 0.96, hitRadiusW * (1.1 + 0.35 * erode), 1);
              skidSmoke.setOpacity(0.55 * smoothstep(0.0, 0.14, smkU) * (1.0 - smoothstep(0.45, 1.0, smkU)));
              skidSmoke.setDissolve(erode);
            }
          }
        },
      });

      return true;
    },
    land(k, m, x, y) {
      if (!k || !k.spawnEffect || !fin(x, y)) return;
      const wx = x * S;
      const wz = y * S;
      k.spawnEffect({
        dur: 0.45,
        holdStart: 0.0,
        holdEnd: 0.04,
        climaxEnd: 0.14,
        sustainEnd: 0.24,
        hdrPeak: 2.6,
        onInit(ctx) {
          ctx.data.ring = ctx.mesh('ribbon', 'muzzleRing', {
            outer: '#3B1A06', mid: '#FF7A1A', hot: '#FFFFFF', scrollSpeed: 5.0, hdrBoost: 2.6,
          });
          ctx.data.sparks = ctx.burstInstanced('glint', {
            origin: { x: wx, y: 0.55, z: wz },
            count: k.lite ? 6 : 12,
            delay: 0.02,
            life: 0.38,
            speedMin: 2.0,
            speedMax: 4.5,
            upMin: 0.6,
            upMax: 2.2,
            colorA: '#FFFFFF',
            colorB: '#FF7A1A',
            hdr: 2.4,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const { ring } = ctx.data;
          if (ring) {
            const u = remap(t, 0, 0.42);
            ring.setPos(wx, 0.55, wz);
            ring.setRot(HALF_PI, t * 4.0, 0);
            const sc = 0.4 + 0.9 * easeOutExpo(u);
            ring.setScale(sc, sc, sc * 0.5);
            ring.setOpacity(1.0 - u);
            ring.setDissolve(u);
            ring.setTime(t);
          }
        },
      });
    },
  },

  // ---------------------------------------------------------------------------
  // W — Pick Up Order (`pickup`, Package State Activation) — Architectural Drop
  // Palette: #33200B / #FFD23F / #FFFBE0 (2.2x) | 45 ms hoist | 25 s carry
  // ---------------------------------------------------------------------------
  w: {
    upgraded: true,
    topology: 'Architectural Drop',
    cast(k, m) {
      if (!k || !k.spawnEffect || !m) return false;
      const rushSid = m.sid;
      const isLite = !!k.lite;

      // Handle package expiration / loss event (`k: 'pkg', on: false` or `m.expired / m.lost`)
      if (m.on === false || m.expired || m.lost) {
        const rec = rushSid ? activePackages.get(rushSid) : null;
        if (rec) {
          const wasDelivered = rec.delivered;
          rec.shredded = true;
          if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
          activePackages.delete(rushSid);
          if (!wasDelivered) {
            k.socketPos(rushSid, 'chest', _v0);
            spawnPackageShred(k, _v0.x, _v0.y, _v0.z, 7717);
          }
        } else if (m.expired || m.lost) {
          const me = k.me(m);
          spawnPackageShred(k, me.x * S, 0.95, me.y * S, 7717);
        }
        return true;
      }

      const me = k.me(m);
      const pxSim = me.x;
      const pySim = me.y;
      const pxW = pxSim * S;
      const pzW = pySim * S;

      // Beat 1: Anticipation reach & rim pulse
      if (rushSid) {
        k.recoil(rushSid, 'w', 0.32);
        k.pulseRim(rushSid, 0xffd23f, 1.3, 0.22);
      }

      // Launch sustained 25 s carried parcel + holographic route odometer state
      if (rushSid) {
        startCarriedPackage(k, rushSid, m);
      }

      // 5-beat Architectural Drop pickup & barcode-scanner flash sequence (0.90 s)
      k.spawnEffect({
        dur: 0.90, // 0.50 s pickup/hoist + 0.40 s (400 ms) cooling settle
        buildupEnd: 0.040,
        telegraphEnd: 0.045,
        holdStart: 0.040,
        holdEnd: 0.085, // crisp 45 ms box-hoist catch freeze
        climaxEnd: 0.190,
        sustainEnd: 0.500,
        hdrPeak: 2.2,
        onInit(ctx) {
          ctx.data.climaxFired = false;

          // Beat 1: Floor drop-zone barcode reticle at feet
          ctx.data.dropReticle = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: '#FFD23F',
            secondary: '#33200B',
            core: '#FFFBE0',
            spinDir: 1.2,
          });

          // Beat 2: Vertical golden scanline beam dropping 1.6 units onto Rush's shoulders
          ctx.data.scanBeam = ctx.mesh('beam', 'beam', {
            dark: '#33200B',
            mid: '#FFD23F',
            core: '#FFFBE0',
            scrollSpeed: 5.5,
            hdrBoost: 2.0,
            contactWidth: 0.5,
          });

          // Beat 3-4: Sculpted architectural shipping-parcel drop monolith snapping onto back
          ctx.data.dropParcel = ctx.mesh('solid', 'dropMonolith', {
            dark: '#33200B',
            mid: '#FFD23F',
            core: '#FFFBE0',
            fresnelPower: 2.2,
            contactWidth: 0.45,
            hdrBoost: 1.85,
            additive: false,
          });

          // Beat 3: Horizontal HDR barcode-scanner flash bar sweeping across the parcel (2.2x)
          ctx.data.scanBar = ctx.mesh('ribbon', 'box', {
            outer: '#33200B',
            mid: '#FFD23F',
            hot: '#FFFBE0',
            scrollSpeed: 7.0,
            hdrBoost: 2.2,
          });

          // Beat 5: 8 seeded shipping-label motes drifting upward after pickup
          ctx.data.labelMotes = ctx.burstInstanced('box', {
            origin: { x: pxW, y: 1.05, z: pzW },
            spreadRadius: 0.45,
            count: isLite ? 5 : 8,
            delay: 0.10,
            life: 0.72,
            speedMin: 0.35,
            speedMax: 1.1,
            upMin: 0.9,
            upMax: 2.1,
            drag: 2.0,
            gravity: 0.15,
            scaleMin: 0.09,
            scaleMax: 0.16,
            aspectX: 1.15,
            aspectY: 0.08,
            aspectZ: 0.65,
            colorA: '#FFFBE0',
            colorB: '#FFD23F',
            hdr: 1.15,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const { dropReticle, scanBeam, dropParcel, scanBar } = ctx.data;
          if (dt === 0 && t < 0.085) ctx.data.climaxFired = false;

          if (rushSid && k.ent(rushSid)) {
            k.socketPos(rushSid, 'feet', _v0);
            k.socketPos(rushSid, 'chest', _v1);
          } else {
            _v0.set(pxW, 0.04, pzW);
            _v1.set(pxW, 0.98, pzW);
          }

          // Beat 1-2: Floor barcode reticle
          if (dropReticle) {
            const showR = t < 0.42;
            dropReticle.setVisible(showR);
            if (showR) {
              dropReticle.setPos(_v0.x, 0.05, _v0.z);
              dropReticle.setRot(-HALF_PI, 0, t * 1.5);
              const rS = (0.72 + 0.25 * beats.climax) * 2.15;
              dropReticle.setScale(rS, rS, 1);
              const op = t < 0.085
                ? (0.55 + 0.45 * beats.anticipation)
                : (1.0 - smoothstep(0.16, 0.42, t));
              dropReticle.setOpacity(op);
              dropReticle.setTime(t);
            }
          }

          // Beat 2: Vertical golden scanline beam dropping 1.6 units onto shoulders
          if (scanBeam) {
            const showB = t < 0.32;
            scanBeam.setVisible(showB);
            if (showB) {
              const dropU = easeOutExpo(remap(t, 0.0, 0.075));
              scanBeam.setPos(_v1.x, _v1.y + 1.6, _v1.z);
              // Point +Z beam straight downward (-Y) via +PI/2 around X
              scanBeam.setRot(HALF_PI, 0, 0);
              const bW = lerp(1.35, 0.55, dropU) * (1.0 + 0.4 * beats.climax);
              scanBeam.setScale(bW, bW, 1.6);
              scanBeam.setProgress(dropU);
              scanBeam.setOpacity(1.0 - smoothstep(0.14, 0.32, t));
              scanBeam.setDissolve(smoothstep(0.14, 0.32, t));
              scanBeam.setHdr(lerp(1.3, 2.2, beats.climax));
              scanBeam.setTime(t);
            }
          }

          // Beat 3: One-shot barcode-scanner flash climax
          if (!ctx.data.climaxFired && t >= 0.085) {
            ctx.data.climaxFired = true;
            k.lightWorld(_v1.x, _v1.y + 0.3, _v1.z, 0xffd23f, 8, 0.18);
            k.bloomPulse(0.36, 0.12);
          }

          // Beat 3-4: Sculpted cardboard drop settling onto Rush's shoulders then dissolving into carried state
          if (dropParcel) {
            const showP = t >= 0.02 && t < 0.68;
            dropParcel.setVisible(showP);
            if (showP) {
              const dropProg = easeOutExpo(remap(t, 0.02, 0.085));
              const hoistY = lerp(_v1.y + 1.45, _v1.y - 0.12, dropProg) - beats.holdDip * 0.08;
              const squash = 1.0 - beats.holdDip * 0.22;
              dropParcel.setPos(_v1.x, hoistY, _v1.z);
              dropParcel.setRot(0, t * 1.4, 0);
              dropParcel.setScale(0.55 / squash, 0.34 * squash, 0.55 / squash);
              dropParcel.setOpacity(1.0 - smoothstep(0.35, 0.68, t));
              dropParcel.setDissolve(smoothstep(0.35, 0.68, t));
              dropParcel.setHdr(lerp(1.1, 2.2, beats.climax));
              dropParcel.setTime(t);
            }
          }

          // Beat 3: Crisp horizontal HDR barcode-scanner laser sweep across the parcel
          if (scanBar) {
            const showScan = t >= 0.085 && t < 0.28;
            scanBar.setVisible(showScan);
            if (showScan) {
              const sU = remap(t, 0.085, 0.28);
              scanBar.setPos(_v1.x, _v1.y + lerp(-0.18, 0.42, sU), _v1.z);
              scanBar.setRot(0, 0.35, 0);
              const bw = 0.85 * (1.0 + 0.35 * beats.climax);
              scanBar.setScale(bw, 0.045, bw * 0.85);
              scanBar.setOpacity(1.0 - easeInQuad(sU));
              scanBar.setHdr(lerp(2.2, 1.3, sU));
              scanBar.setTime(t);
            }
          }
        },
      });

      return true;
    },
  },

  // ---------------------------------------------------------------------------
  // E — Deliver (`deliver`, Ally Shield/Buff vs Tower Heal) — Flocking Swarm
  // Palette: #382308 / #FFBA49 / #FFFFFF (2.7x) | 60 ms doorbell pause | 40 coins
  // ---------------------------------------------------------------------------
  e: {
    upgraded: true,
    topology: 'Flocking Swarm',
    cast(k, m) {
      if (!k || !k.spawnEffect || !m) return false;
      // Blocked cast guard for Practice Lab (`!hasPkg` preset -> fire zero VFX)
      if (m.hasPkg === false) return true;
      // Preserve authoritative telegraph/land flow if routed as `tgt`
      if (m.k === 'tgt') return false;
      // Ignore secondary heal/buff mirror packets if `deliver` already drives the outcome
      if (m.k === 'heal' || m.k === 'buff') return true;

      const rushSid = m.sid;
      const pkgRec = rushSid ? activePackages.get(rushSid) : null;
      const peakOn = m.peak === true || isPeakActive(k, rushSid);
      const fallbackTip = pkgRec ? pkgRec.tipFrac : (peakOn ? 2.0 : 0.65);
      const tipFrac = normalizeTip(m.tip, fallbackTip);

      const targId = m.id ?? m.tid ?? m.to ?? null;
      const targEnt = targId != null ? k.ent(targId) : null;
      const isTower = !!(
        m.struct === true ||
        m.toStruct === true ||
        m.isTower === true ||
        m.targetKind === 'tower' ||
        (targEnt && (targEnt.kind === 'tower' || targEnt.kind === 'core'))
      );

      const at = k.at(m);
      const txSim = fin(m.x1) ? m.x1 : (targEnt && fin(targEnt.x) ? targEnt.x : at.x);
      const tySim = fin(m.y1) ? m.y1 : (targEnt && fin(targEnt.y) ? targEnt.y : at.y);

      spawnDeliverPayload(k, m, txSim, tySim, rushSid, tipFrac, peakOn, isTower);
      return true;
    },
    land(k, m, x, y) {
      if (!k || !k.spawnEffect || !m) return;
      if (m.hasPkg === false) return;
      const rushSid = m.sid;
      const pkgRec = rushSid ? activePackages.get(rushSid) : null;
      const peakOn = m.peak === true || isPeakActive(k, rushSid);
      const tipFrac = normalizeTip(m.tip, pkgRec ? pkgRec.tipFrac : 0.65);
      const targId = m.id ?? m.tid ?? m.to ?? null;
      const targEnt = targId != null ? k.ent(targId) : null;
      const isTower = !!(
        m.struct === true ||
        m.toStruct === true ||
        m.isTower === true ||
        m.targetKind === 'tower' ||
        (targEnt && (targEnt.kind === 'tower' || targEnt.kind === 'core'))
      );
      spawnDeliverPayload(k, m, x, y, rushSid, tipFrac, peakOn, isTower);
    },
  },

  // ---------------------------------------------------------------------------
  // R — Peak Hours (`self`, Surge Pricing + W Reset) — Stepped Fractal Arcs
  // Palette: #3D0E0E / #FF3E3B / #FFF59E (3.0x) | 80 ms hold | 6000 ms + 600 ms
  // ---------------------------------------------------------------------------
  r: {
    upgraded: true,
    topology: 'Stepped Fractal Arcs',
    cast(k, m) {
      if (!k || !k.spawnEffect || !m) return false;
      const rushSid = m.sid;
      const isLite = !!k.lite;
      const me = k.me(m);
      const pxW = me.x * S;
      const pzW = me.y * S;

      // Replace any prior Peak Hours effect for this entity cleanly (zero pool leaks)
      if (rushSid && activePeakHours.has(rushSid)) {
        const oldRec = activePeakHours.get(rushSid);
        if (oldRec && oldRec.handle && oldRec.handle.isAlive()) oldRec.handle.stop();
        activePeakHours.delete(rushSid);
      }

      const buffSec = Math.max(0.8, (fin(m.ms) ? m.ms : 6000) / 1000);
      const totalDur = buffSec + 0.60; // 6000 ms sustained payload + 600 ms cooling aftermath
      const arcCount = isLite ? 2 : 3;
      const chevCount = isLite ? 1 : 2;

      // Beat 1: Helmet visor slam recoil + reactive crimson rim pulse
      if (rushSid) {
        k.recoil(rushSid, 'r', 0.55);
        k.pulseRim(rushSid, 0xff3e3b, 1.8, 0.35);
      }

      const peakRec = { handle: null, sid: rushSid };
      const handle = k.spawnEffect({
        dur: totalDur,
        buildupEnd: 0.070,
        telegraphEnd: 0.080,
        holdStart: 0.070,
        holdEnd: 0.150, // exact 80 ms surge-meter spike hold
        climaxEnd: 0.250,
        sustainEnd: buffSec,
        hdrPeak: 3.0,
        onInit(ctx) {
          ctx.data.climaxFired = false;
          ctx.data.sputterFired = false;
          ctx.data.prevX = pxW;
          ctx.data.prevZ = pzW;

          // Beat 1: Crimson surge-meter bars climbing from feet to chest on both shoulders
          ctx.data.meterL = ctx.mesh('beam', 'beam', {
            dark: '#3D0E0E', mid: '#FF3E3B', core: '#FFF59E', scrollSpeed: 6.0, hdrBoost: 2.2,
          });
          ctx.data.meterR = !isLite
            ? ctx.mesh('beam', 'beam', {
              dark: '#3D0E0E', mid: '#FF3E3B', core: '#FFF59E', scrollSpeed: 6.0, hdrBoost: 2.2,
            })
            : null;

          // Beat 2: High-contrast neon street-sign 2x multiplier ring at feet (r = 160 px)
          ctx.data.surgeSigil = ctx.mesh('sigil', 'plane', {
            style: 3,
            primary: '#FF3E3B',
            secondary: '#3D0E0E',
            core: '#FFF59E',
            spinDir: 1.6,
          });

          // Beat 3: Gold W cooldown-reset chime glint at hand_r
          ctx.data.wResetGlint = ctx.mesh('sigil', 'plane', {
            style: 2,
            primary: '#FFD23F',
            secondary: '#FF3E3B',
            core: '#FFF59E',
            spinDir: -2.4,
          });

          // Beat 4: 3 pooled stepped fractal lightning strips (24 fps quantized)
          ctx.data.arc0 = ctx.lightning({
            outer: '#3D0E0E', mid: '#FF3E3B', hot: '#FFF59E', scrollSpeed: 5.0, hdrBoost: 2.8,
          });
          ctx.data.arc1 = ctx.lightning({
            outer: '#3D0E0E', mid: '#FF3E3B', hot: '#FFF59E', scrollSpeed: 5.2, hdrBoost: 2.8,
          });
          ctx.data.arc2 = arcCount >= 3
            ? ctx.lightning({
              outer: '#3D0E0E', mid: '#FF3E3B', hot: '#FFF59E', scrollSpeed: 5.5, hdrBoost: 2.9,
            })
            : null;

          // Beat 4: Two orbiting floating 2x neon street-sign chevrons around head
          ctx.data.chev0 = ctx.mesh('solid', 'shard', {
            dark: '#3D0E0E', mid: '#FF3E3B', core: '#FFF59E', fresnelPower: 1.9, contactWidth: 0.35, hdrBoost: 2.5,
          });
          ctx.data.chev1 = chevCount >= 2
            ? ctx.mesh('solid', 'shard', {
              dark: '#3D0E0E', mid: '#FF3E3B', core: '#FFF59E', fresnelPower: 1.9, contactWidth: 0.35, hdrBoost: 2.5,
            })
            : null;

          // Beat 4: Blistering red-gold afterimage speed trail behind chest
          ctx.data.speedTrail = ctx.trail({
            outer: '#3D0E0E',
            mid: '#FF3E3B',
            hot: '#FFF59E',
            scrollSpeed: 5.0,
            hdrBoost: 2.2,
          });
          if (ctx.data.speedTrail) {
            if (rushSid && k.ent(rushSid)) k.socketPos(rushSid, 'chest', _v1);
            else _v1.set(pxW, 0.95, pzW);
            ctx.data.speedTrail.reset(_v1);
          }

          // Beat 4-5: Street-heat shimmer wake under feet
          ctx.data.heatWake = ctx.mesh('vortex', 'polarRing', {
            outer: '#3D0E0E',
            mid: '#FF3E3B',
            inner: '#FF7A1A',
            hot: '#FFF59E',
            swirlTwist: 1.4,
            spinSpeed: 2.2,
            radialSpeed: 0.55,
            hdrBoost: 1.35,
            additive: true,
          });
        },
        onUpdate(t, dt, beats, ctx) {
          const {
            meterL, meterR, surgeSigil, wResetGlint,
            arc0, arc1, arc2, chev0, chev1, speedTrail, heatWake,
          } = ctx.data;

          if (dt === 0 && t < 0.150) ctx.data.climaxFired = false;
          if (dt === 0 && t < buffSec) ctx.data.sputterFired = false;

          const ent = rushSid ? k.ent(rushSid) : null;
          const isDead = !!(ent && (ent.dead || ent.alive === false));
          const isStealthed = !!(ent && ent.stealthed);

          if (isDead) {
            if (peakRec.handle && peakRec.handle.isAlive()) peakRec.handle.stop();
            return;
          }

          // Resolve live unified sockets
          if (rushSid && ent) {
            k.socketPos(rushSid, 'feet', _v0);
            k.socketPos(rushSid, 'chest', _v1);
            k.socketPos(rushSid, 'head', _v2);
            k.socketPos(rushSid, 'hand_r', _v3);
          } else {
            _v0.set(pxW, 0.04, pzW);
            _v1.set(pxW, 0.96, pzW);
            _v2.set(pxW, 1.56, pzW);
            _v3.set(pxW + 0.32, 0.92, pzW);
          }

          if (isStealthed) {
            if (meterL) meterL.setVisible(false);
            if (meterR) meterR.setVisible(false);
            if (surgeSigil) surgeSigil.setVisible(false);
            if (wResetGlint) wResetGlint.setVisible(false);
            if (arc0) arc0.setVisible(false);
            if (arc1) arc1.setVisible(false);
            if (arc2) arc2.setVisible(false);
            if (chev0) chev0.setVisible(false);
            if (chev1) chev1.setVisible(false);
            if (speedTrail) speedTrail.setVisible(false);
            if (heatWake) heatWake.setVisible(false);
            return;
          }

          // Beat 1: Crimson surge-meter bars climbing up both shoulders (0 -> 0.15 s)
          const showMeters = t < 0.24;
          const meterH = 1.05 * easeOutExpo(remap(t, 0.0, 0.070));
          const meterOp = t < 0.150
            ? (0.85 * (1.0 - 0.55 * beats.holdDip))
            : (1.0 - smoothstep(0.150, 0.240, t));
          if (meterL) {
            meterL.setVisible(showMeters);
            if (showMeters) {
              meterL.setPos(_v0.x - 0.42, 0.06, _v0.z);
              meterL.setRot(-HALF_PI, 0, 0);
              meterL.setScale(0.52, 0.52, Math.max(0.05, meterH));
              meterL.setOpacity(meterOp);
              meterL.setHdr(lerp(1.4, 2.8, beats.climax));
              meterL.setTime(t);
            }
          }
          if (meterR) {
            meterR.setVisible(showMeters);
            if (showMeters) {
              meterR.setPos(_v0.x + 0.42, 0.06, _v0.z);
              meterR.setRot(-HALF_PI, 0, 0);
              meterR.setScale(0.52, 0.52, Math.max(0.05, meterH));
              meterR.setOpacity(meterOp);
              meterR.setHdr(lerp(1.4, 2.8, beats.climax));
              meterR.setTime(t);
            }
          }

          // Beat 2: Neon street-sign 2x multiplier ring at feet (r = 160 px = 1.6 world units)
          if (surgeSigil) {
            const showSig = t < 0.42;
            surgeSigil.setVisible(showSig);
            if (showSig) {
              surgeSigil.setPos(_v0.x, 0.06, _v0.z);
              surgeSigil.setRot(-HALF_PI, 0, t * 2.2);
              const sigS = 1.60 * 2.15 * (0.75 + 0.25 * easeOutExpo(remap(t, 0, 0.08)) + 0.18 * beats.climax);
              surgeSigil.setScale(sigS, sigS, 1);
              const sOp = t < 0.150
                ? (0.55 + 0.45 * beats.telegraph) * (1.0 - 0.55 * beats.holdDip)
                : (1.0 - smoothstep(0.18, 0.42, t));
              surgeSigil.setOpacity(sOp);
              surgeSigil.setTime(t);
            }
          }

          // Beat 3: One-shot 2-frame #FFF59E (3.0x) / #FF3E3B neon rush-hour climax at t = 0.150 s
          if (!ctx.data.climaxFired && t >= 0.150) {
            ctx.data.climaxFired = true;
            k.bloomPulse(0.54, 0.22);
            k.lightWorld(_v1.x, _v1.y + 0.18, _v1.z, 0xff3e3b, 18, 0.32);
            k.shake(0.14);
            _v5.set(_v1.x, _v1.y, _v1.z);
            _impOpts.worldPos = _v5;
            _impOpts.dur = 0.34;
            _impOpts.washA = '#ff3e3b';
            _impOpts.washB = '#fff59e';
            _impOpts.shockwave = 0.42;
            _impOpts.shockDur = 0.26;
            _impOpts.flash = 0.22;
            _impOpts.colorWash = 0.16;
            _impOpts.chroma = 0.18;
            _impOpts.impactFrame = 0.55;
            _impOpts.impactDur = 0.06;
            _impOpts.impactMode = 4;
            _impOpts.heatHaze = 0.28;
            k.impactPost(_impOpts);
          }

          // Crisp gold W-cooldown reset chime glint at hand_r
          if (wResetGlint) {
            const showW = t >= 0.150 && t < 0.55;
            wResetGlint.setVisible(showW);
            if (showW) {
              const wu = remap(t, 0.150, 0.55);
              wResetGlint.setPos(_v3.x, _v3.y + 0.12, _v3.z);
              wResetGlint.setRot(0, t * 5.0, t * 3.0);
              const ws = 0.32 + 0.52 * easeOutExpo(wu);
              wResetGlint.setScale(ws, ws, 1);
              wResetGlint.setOpacity(1.0 - easeInQuad(wu));
              wResetGlint.setTime(t);
            }
          }

          // Beat 3-5: Quantized 24 fps stepped crimson-gold surge-pricing lightning arcs
          const step24 = Math.floor(t * 24);
          const erode = beats.aftermath;
          // During 600 ms aftermath, arcs sputter intermittently before dying
          const sputterOn = erode <= 0.001 || ((step24 % 3) !== 0 && erode < 0.88);
          const arcOp = t < 0.070
            ? 0
            : (t < 0.150 ? (0.45 * (1.0 - 0.5 * beats.holdDip)) : (sputterOn ? (0.95 * (1.0 - erode)) : 0.12));
          const arcHdr = lerp(2.2, 3.0, beats.climax) * (1.0 - 0.4 * erode);
          const tightR = t < 0.150 ? lerp(0.55, 0.22, beats.holdDip) : (0.48 + 0.12 * beats.climax);

          _lgtOpts.cameraPos = ctx.cameraPos;
          _lgtOpts.archY = 0;

          if (arc0) {
            const show = arcOp > 0.02;
            arc0.setVisible(show);
            if (show) {
              const a0 = step24 * 0.85;
              _v4.set(_v0.x + Math.cos(a0) * tightR, _v0.y + 0.12, _v0.z + Math.sin(a0) * tightR);
              _dir1.set(_v1.x + Math.cos(a0 + 1.8) * tightR * 0.85, _v1.y + 0.18, _v1.z + Math.sin(a0 + 1.8) * tightR * 0.85);
              _lgtOpts.seed = step24 * 13 + 17;
              _lgtOpts.jitter = t < 0.150 ? 0.16 : 0.34;
              _lgtOpts.widthStart = 0.11;
              _lgtOpts.widthEnd = 0.045;
              arc0.update(_v4, _dir1, _lgtOpts);
              arc0.setOpacity(arcOp);
              arc0.setHdr(arcHdr);
              arc0.setTime(t);
            }
          }

          if (arc1) {
            const show = arcOp > 0.02;
            arc1.setVisible(show);
            if (show) {
              const a1 = step24 * 0.92 + 2.1;
              _v4.set(_v1.x + Math.cos(a1) * tightR * 0.9, _v1.y - 0.08, _v1.z + Math.sin(a1) * tightR * 0.9);
              _dir1.set(_v2.x + Math.cos(a1 + 2.2) * tightR * 0.72, _v2.y + 0.12, _v2.z + Math.sin(a1 + 2.2) * tightR * 0.72);
              _lgtOpts.seed = step24 * 19 + 53;
              _lgtOpts.jitter = t < 0.150 ? 0.14 : 0.30;
              _lgtOpts.widthStart = 0.10;
              _lgtOpts.widthEnd = 0.04;
              arc1.update(_v4, _dir1, _lgtOpts);
              arc1.setOpacity(arcOp);
              arc1.setHdr(arcHdr);
              arc1.setTime(t);
            }
          }

          if (arc2) {
            const show = arcOp > 0.02 && t >= 0.150;
            arc2.setVisible(show);
            if (show) {
              const a2 = step24 * 1.07 + 4.2;
              _v4.set(_v0.x + Math.cos(a2) * 0.56, _v0.y + 0.25, _v0.z + Math.sin(a2) * 0.56);
              _dir1.set(_v2.x + Math.cos(a2 + 2.7) * 0.44, _v2.y + 0.05, _v2.z + Math.sin(a2 + 2.7) * 0.44);
              _lgtOpts.seed = step24 * 29 + 101;
              _lgtOpts.jitter = 0.38;
              _lgtOpts.widthStart = 0.10;
              _lgtOpts.widthEnd = 0.04;
              arc2.update(_v4, _dir1, _lgtOpts);
              arc2.setOpacity(arcOp);
              arc2.setHdr(arcHdr);
              arc2.setTime(t);
            }
          }

          // Beat 4: Two orbiting floating 2x neon street-sign chevrons around head
          const showCrown = t >= 0.150;
          const crownIn = easeOutBack(remap(t, 0.150, 0.300));
          const crownFade = 1.0 - erode;
          _chevs[0] = chev0;
          _chevs[1] = chev1;
          for (let i = 0; i < 2; i += 1) {
            const ch = _chevs[i];
            if (!ch) continue;
            ch.setVisible(showCrown);
            if (showCrown) {
              const orbAng = t * 3.4 + i * Math.PI;
              const orbR = 0.54 * crownIn;
              ch.setPos(
                _v2.x + Math.cos(orbAng) * orbR,
                _v2.y + 0.24 + Math.sin(t * 5.0 + i * Math.PI) * 0.06,
                _v2.z + Math.sin(orbAng) * orbR,
              );
              // Forward-tilted chevron street-sign silhouette
              ch.setRot(0.32, -orbAng + HALF_PI, 0.45);
              const cs = 0.34 * crownIn * (0.35 + 0.65 * crownFade);
              ch.setScale(cs * 1.25, cs * 0.95, cs * 0.55);
              ch.setOpacity(0.95 * crownFade);
              ch.setDissolve(erode);
              ch.setHdr(lerp(2.1, 3.0, beats.climax));
              ch.setTime(t);
            }
          }

          // Beat 4: Blistering red-gold afterimage speed trail behind chest when moving
          if (speedTrail) {
            const showTrail = t >= 0.150;
            speedTrail.setVisible(showTrail);
            if (showTrail) {
              const moved = Math.hypot(_v1.x - ctx.data.prevX, _v1.z - ctx.data.prevZ);
              const tw = moved > 0.008 ? 0.30 : 0.16;
              speedTrail.push(_v1, ctx.cameraPos, tw * crownFade);
              speedTrail.setOpacity((moved > 0.008 ? 0.92 : 0.45) * crownFade);
              speedTrail.setDissolve(erode);
              speedTrail.setHdr(lerp(1.8, 2.8, beats.climax));
              speedTrail.setTime(t);
            }
          }
          ctx.data.prevX = _v1.x;
          ctx.data.prevZ = _v1.z;

          // Beat 5: One-shot sputtering red-gold spark burst at live chest when buff expires
          if (!ctx.data.sputterFired && t >= buffSec) {
            ctx.data.sputterFired = true;
            const sx = _v1.x;
            const sy = _v1.y;
            const sz = _v1.z;
            k.spawnEffect({
              dur: 0.56,
              holdStart: 0.0,
              holdEnd: 0.03,
              climaxEnd: 0.12,
              sustainEnd: 0.25,
              hdrPeak: 2.4,
              onInit(sCtx) {
                sCtx.data.sparks = sCtx.burstInstanced('glint', {
                  origin: { x: sx, y: sy, z: sz },
                  spreadRadius: 0.45,
                  count: isLite ? 8 : 16,
                  delay: 0.0,
                  life: 0.52,
                  speedMin: 1.4,
                  speedMax: 3.6,
                  upMin: 0.8,
                  upMax: 2.5,
                  drag: 2.8,
                  gravity: 3.2,
                  scaleMin: 0.09,
                  scaleMax: 0.19,
                  colorA: '#FFF59E',
                  colorB: '#FF3E3B',
                  hdr: 2.4,
                });
              },
            });
          }

          // Beat 4-5: Street-heat shimmer wake at feet
          if (heatWake) {
            const showWake = t >= 0.150;
            heatWake.setVisible(showWake);
            if (showWake) {
              heatWake.setPos(_v0.x, 0.05, _v0.z);
              heatWake.setRot(0, t * 1.4, 0);
              const wS = 1.25 * crownIn + 0.25 * beats.climax;
              heatWake.setScale(wS, 1, wS);
              heatWake.setOpacity(0.48 * crownFade);
              heatWake.setDissolve(erode);
              heatWake.setHdr(lerp(1.15, 2.1, beats.climax));
              heatWake.setTime(t);
            }
          }
        },
        onDispose() {
          if (rushSid && activePeakHours.get(rushSid) === peakRec) {
            activePeakHours.delete(rushSid);
          }
        },
      });

      peakRec.handle = handle;
      if (rushSid) activePeakHours.set(rushSid, peakRec);
      return true;
    },
  },
};

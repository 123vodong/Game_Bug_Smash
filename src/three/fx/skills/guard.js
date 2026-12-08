/**
 * Three.js AAA 3D VFX Module — Brick (`guard`, the Security Guard).
 *
 * Implements locked 3D silhouettes, programmer-office security motifs, 3-value HDR
 * selective-bloom palettes (only hot cores > 1.05 cross bloom threshold 1.06),
 * deterministic 5-beat choreography, and zero per-frame heap allocations.
 *
 * Slots:
 *  - AA : Angular Cone       — Steel-blue clipboard-edge shoulder slam + caution-tape sparks
 *  - Q  : Linear Rail        — V-shaped hazard-chevron riot bumper + twin tire-screech trails + wall-splat
 *  - W  : Orthogonal Cage    — Rectilinear policy-handbook stamp frame + compliance tethers + spell-shield visor
 *  - E  : Architectural Drop — Heavy concrete-and-steel traffic sawhorse barricade + twin amber beacon strobes
 *  - R  : Architectural Drop — Overhead blast-door alarm bell + concentric steel shutter baffles + lockdown strobe
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInQuad,
  easeOutBack,
  easeOutExpo,
  easeOutQuad,
  lerp,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const PI = Math.PI;
const HALF_PI = Math.PI * 0.5;
const TAU = Math.PI * 2;
const ARC_MID_THETA = PI * 1.35 * 0.5;
const fin = Number.isFinite;

// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
const PAL = {
  aa: { dark: '#121B30', mid: '#4A7BD0', core: '#FFF0A8', midHex: 0x4a7bd0, coreHex: 0xfff0a8, hdr: 2.0 },
  q:  { dark: '#18223A', mid: '#FF575E', core: '#FFE885', midHex: 0xff575e, coreHex: 0xffe885, hdr: 2.7 },
  w:  { dark: '#1A2740', mid: '#9EC4FF', core: '#FFF5B8', midHex: 0x9ec4ff, coreHex: 0xfff5b8, hdr: 2.5 },
  e:  { dark: '#1C2538', mid: '#4A7BD0', core: '#FFD23F', midHex: 0x4a7bd0, coreHex: 0xffd23f, hdr: 2.4 },
  r:  { dark: '#212B42', mid: '#FFD23F', core: '#FFFFFF', midHex: 0xffd23f, coreHex: 0xffffff, hdr: 3.0 },
};

// Module-level zero-allocation scratch objects
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _lOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.05,
  widthStart: 0.11,
  widthEnd: 0.07,
  archY: 0.08,
};
const _postOpts = {
  worldPos: _v3,
  dur: 0.36,
  washA: '#4A7BD0',
  washB: '#FFF0A8',
  shockwave: 0,
  shockDur: 0.32,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.065,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

// Active per-caster handles so Q charge / W visor terminate cleanly on release or shatter
const _activeCharge = new Map();
const _activeVisor = new Map();
const _activeCollar = new Map();

function triggerPost(
  k,
  wx,
  wy,
  wz,
  dur = 0.36,
  washA = PAL.r.mid,
  washB = PAL.r.core,
  shockwave = 0,
  shockDur = 0.32,
  flash = 0,
  colorWash = 0,
  chroma = 0,
  impactFrame = 0,
  impactDur = 0.065,
  impactMode = 0,
  impactAngle = 0,
) {
  _v3.set(wx, wy, wz);
  _postOpts.worldPos = _v3;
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
  _postOpts.impactAngle = impactAngle;
  k.impactPost(_postOpts);
}

function stopTracked(map, key) {
  if (!key) return;
  const rec = map.get(key);
  if (rec) {
    map.delete(key);
    if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
  }
}

/**
 * Shared concrete wall-splat fracture + knockback skid burst for Q Shoulder Bash
 * and R Building Lockdown when enemies are slammed into walls or E Barricades.
 */
function spawnWallSplat(k, xSim, ySim, dirX, dirZ, pal, isWall) {
  const wx = xSim * S;
  const wz = ySim * S;

  if (isWall) {
    k.bloomPulse(0.50, 0.16);
    k.lightWorld(wx, 1.05, wz, pal.coreHex, 15, 0.24);
    k.shake(0.14);
    triggerPost(k, wx, 0.85, wz, 0.34, pal.mid, pal.core, 0.62, 0.28, 0.42, 0.18, 0.012, 0.72, 0.055, 3, 0);
  } else {
    k.lightWorld(wx, 0.8, wz, pal.coreHex, 8, 0.16);
  }

  k.spawnEffect({
    dur: isWall ? 0.82 : 0.46,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.025,
    climaxEnd: 0.12,
    sustainEnd: isWall ? 0.36 : 0.22,
    hdrPeak: pal.hdr,
    onInit(ctx) {
      const d = ctx.data;
      if (isWall) {
        // Vertical concrete-fracture fault decal + jagged rubble plate
        d.fault = ctx.mesh('solid', 'faultSlab', {
          dark: pal.dark,
          mid: pal.mid,
          core: pal.core,
          hdrBoost: pal.hdr,
          fresnelPower: 2.0,
          additive: false,
        });
        d.crack = ctx.mesh('solid', 'faultSlab', {
          dark: pal.dark,
          mid: pal.core,
          core: '#FFFFFF',
          hdrBoost: pal.hdr * 0.95,
          fresnelPower: 1.8,
          additive: true,
        });
        d.shock = ctx.mesh('ribbon', 'muzzleRing', {
          outer: pal.dark,
          mid: pal.mid,
          hot: pal.core,
          hdrBoost: pal.hdr,
          scrollSpeed: 4.0,
          additive: true,
        });
        ctx.burstInstanced('debris', {
          origin: { x: wx, y: 0.85, z: wz },
          dir: { x: -dirX, y: 0.35, z: -dirZ },
          coneSpread: 1.85,
          count: 14,
          delay: 0.01,
          life: 0.72,
          speedMin: 2.6,
          speedMax: 6.4,
          upMin: 2.0,
          upMax: 5.2,
          gravity: 11.5,
          scaleMin: 0.20,
          scaleMax: 0.40,
          colorA: pal.core,
          colorB: pal.dark,
          hdr: 1.6,
        });
      }
      // Skid/impact sparks for both open knockback and wall splat
      ctx.burstInstanced('glint', {
        origin: { x: wx, y: 0.55, z: wz },
        dir: { x: dirX, y: 0.2, z: dirZ },
        coneSpread: 2.2,
        count: isWall ? 12 : 8,
        delay: 0.01,
        life: 0.42,
        speedMin: 2.2,
        speedMax: 5.8,
        upMin: 1.0,
        upMax: 3.2,
        gravity: 4.5,
        scaleMin: 0.16,
        scaleMax: 0.30,
        colorA: pal.core,
        colorB: pal.mid,
        hdr: pal.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const snap = easeOutExpo(remap(t, 0.01, 0.12));
      if (d.fault) {
        d.fault.mesh.position.set(wx, 0.06, wz);
        d.fault.mesh.lookAt(wx - dirX, 0.06, wz - dirZ);
        d.fault.mesh.rotateX(-HALF_PI * 0.85);
        d.fault
          .setScale(1.15 * snap, 1.35 * snap, 1.45 * snap)
          .setOpacity(clamp01(beats.climax * 1.1 + beats.sustain * 0.92))
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }
      if (d.crack) {
        d.crack.mesh.position.set(wx - dirX * 0.06, 0.14, wz - dirZ * 0.06);
        d.crack.mesh.lookAt(wx - dirX * 1.06, 0.14, wz - dirZ * 1.06);
        d.crack.mesh.rotateX(-HALF_PI * 0.75);
        d.crack.mesh.rotateZ(0.38);
        d.crack
          .setScale(0.92 * snap, 1.1 * snap, 1.25 * snap)
          .setOpacity(clamp01(beats.climax * 0.95 + beats.sustain * 0.45))
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }
      if (d.shock) {
        const sR = lerp(0.35, 1.55, snap);
        d.shock.mesh.position.set(wx, 0.85, wz);
        d.shock.mesh.lookAt(wx - dirX, 0.85, wz - dirZ);
        d.shock
          .setScale(sR, sR, 0.85)
          .setOpacity(clamp01(beats.climax * 1.15 + beats.sustain * 0.35) * (1.0 - beats.aftermath))
          .setDissolve(beats.aftermath)
          .setHdr(beats.hdrMul)
          .setTime(t);
      }
    },
  });
}

function handleKnockFx(k, m, pal) {
  const x0 = fin(m.x0) ? m.x0 : (fin(m.x) ? m.x : 0);
  const y0 = fin(m.y0) ? m.y0 : (fin(m.y) ? m.y : 0);
  const x1 = fin(m.x1) ? m.x1 : x0;
  const y1 = fin(m.y1) ? m.y1 : y0;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const dirX = dist > 1 ? dx / dist : 0;
  const dirZ = dist > 1 ? dy / dist : 1;

  // Yellow skid arc during knockback travel
  if (dist > 20) {
    const yaw = Math.atan2(dirX, dirZ);
    const lenW = dist * S;
    k.spawnEffect({
      dur: 0.44,
      buildupEnd: 0.01,
      telegraphEnd: 0.01,
      holdStart: 0,
      holdEnd: 0.02,
      climaxEnd: 0.14,
      sustainEnd: 0.24,
      hdrPeak: pal.hdr * 0.85,
      onInit(ctx) {
        ctx.data.skid = ctx.mesh('beam', 'beam', {
          dark: pal.dark,
          mid: pal.mid,
          core: pal.core,
          hdrBoost: pal.hdr * 0.8,
          scrollSpeed: 5.0,
          additive: true,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const skid = ctx.data.skid;
        if (!skid) return;
        skid
          .setPos(x0 * S, 0.14, y0 * S)
          .setRot(0, yaw, 0)
          .setScale(1.1, 0.35, lenW)
          .setProgress(easeOutExpo(remap(t, 0, 0.16)))
          .setOpacity(clamp01(beats.climax + beats.sustain * 0.8))
          .setDissolve(beats.aftermath)
          .setTime(t);
      },
    });
  }
  spawnWallSplat(k, x1, y1, dirX, dirZ, pal, !!m.wall);
  return true;
}

/**
 * Spawns Brick's W self buffs:
 *  - 4000 ms grounded octagonal badge collar around chest (low opacity for silhouette clarity)
 *  - 2000 ms curved front compliance glass spell-shield visor ahead of chest
 */
function spawnWSelfShield(k, sid) {
  if (!sid) return;

  // 1. 4000 ms Max-HP Shield + Armor Octagonal Badge Collar
  stopTracked(_activeCollar, sid);
  const collarRec = { handle: null };
  collarRec.handle = k.spawnEffect({
    dur: 4.0,
    buildupEnd: 0.12,
    telegraphEnd: 0.12,
    holdStart: 0.12,
    holdEnd: 0.16,
    climaxEnd: 0.32,
    sustainEnd: 3.55,
    hdrPeak: 1.45,
    onInit(ctx) {
      const d = ctx.data;
      d.collar = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.w.dark,
        mid: '#4A7BD0',
        inner: PAL.w.mid,
        hot: PAL.w.core,
        swirlTwist: 0.55,
        spinSpeed: 0.9,
        radialSpeed: 0.15,
        hdrBoost: 1.15,
        additive: false,
      });
      d.badges = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 8,
        life: 4.0,
        colorA: PAL.w.mid,
        colorB: PAL.w.dark,
        hdr: 1.25,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const e = k.ent(sid);
      if (e && e.dead) {
        if (collarRec.handle && collarRec.handle.isAlive()) collarRec.handle.stop();
        return;
      }
      k.socketPos(sid, 'chest', _v0);
      const fadeIn = smoothstep(0, 0.14, t);
      const fadeOut = 1.0 - smoothstep(3.55, 4.0, t);
      const env = fadeIn * fadeOut;

      if (d.collar) {
        d.collar
          .setPos(_v0.x, _v0.y - 0.12, _v0.z)
          .setRot(0, t * 0.7, 0)
          .setScale(0.82, 1.0, 0.82)
          .setOpacity(0.36 * env + 0.18 * beats.climax)
          .setDissolve(beats.aftermath)
          .setTime(t);
      }
      if (d.badges) {
        const rad = 0.72 + 0.04 * Math.sin(t * 4.0);
        const sMul = env * (1.0 - 0.5 * beats.aftermath);
        for (let i = 0; i < 8; i += 1) {
          const ang = (i / 8) * TAU + t * 1.45;
          const bx = _v0.x + Math.cos(ang) * rad;
          const bz = _v0.z + Math.sin(ang) * rad;
          const by = _v0.y + 0.04 * Math.sin(t * 3.5 + i);
          d.badges.setInstance(
            i,
            bx, by, bz,
            0, -ang + HALF_PI, 0,
            0.22 * sMul, 0.14 * sMul, 0.05 * sMul,
            (i & 1) ? PAL.w.mid : PAL.w.dark,
            (i & 1) ? 1.25 : 0.95,
          );
        }
      }
    },
    onDispose() {
      if (_activeCollar.get(sid) === collarRec) _activeCollar.delete(sid);
    },
  });
  _activeCollar.set(sid, collarRec);

  // 2. 2000 ms Front Curved Compliance Spell-Shield Visor
  stopTracked(_activeVisor, sid);
  const visorRec = { handle: null };
  visorRec.handle = k.spawnEffect({
    dur: 2.0,
    buildupEnd: 0.08,
    telegraphEnd: 0.08,
    holdStart: 0.08,
    holdEnd: 0.12,
    climaxEnd: 0.24,
    sustainEnd: 1.72,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.visor = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.6,
        contactWidth: 0.5,
        hdrBoost: 2.1,
        additive: true,
      });
      d.trim = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        hdrBoost: 1.9,
        fresnelPower: 2.0,
        additive: false,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const e = k.ent(sid);
      if (e && e.dead) {
        if (visorRec.handle && visorRec.handle.isAlive()) visorRec.handle.stop();
        return;
      }
      k.socketBasis(sid, 'chest', _v0, _dir);
      const vx = _v0.x + _dir.x * 0.52;
      const vy = _v0.y + 0.06;
      const vz = _v0.z + _dir.z * 0.52;
      const yaw = Math.atan2(_dir.x, _dir.z);
      const pop = easeOutBack(remap(t, 0, 0.14));
      const fadeOut = 1.0 - smoothstep(1.72, 2.0, t);

      if (d.visor) {
        d.visor.mesh.position.set(vx, vy, vz);
        d.visor.mesh.lookAt(vx + _dir.x, vy, vz + _dir.z);
        d.visor.mesh.rotateX(HALF_PI);
        d.visor
          .setScale(0.62 * pop, 0.45 * pop, 0.54 * pop)
          .setOpacity((0.68 + 0.28 * beats.climax) * fadeOut)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.45, PAL.w.hdr, beats.climax))
          .setTime(t);
      }
      if (d.trim) {
        d.trim
          .setPos(vx, vy + 0.34, vz)
          .setRot(0, yaw, 0)
          .setScale(0.92 * pop, 0.065, 0.08)
          .setOpacity(0.85 * fadeOut)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.3, 2.2, beats.climax))
          .setTime(t);
      }
    },
    onDispose() {
      if (_activeVisor.get(sid) === visorRec) _activeVisor.delete(sid);
    },
  });
  _activeVisor.set(sid, visorRec);
}

/**
 * Spell-shield deflection shatter climax when `ccBlock` intercepts an enemy spell.
 */
function spawnVisorShatter(k, id, xSim, ySim) {
  stopTracked(_activeVisor, id);
  if (id) k.socketPos(id, 'chest', _v0);
  else _v0.set((fin(xSim) ? xSim : 0) * S, 0.92, (fin(ySim) ? ySim : 0) * S);

  const wx = _v0.x;
  const wy = _v0.y;
  const wz = _v0.z;

  k.pulseRim(id, PAL.w.coreHex, 1.8, 0.26);
  k.bloomPulse(0.48, 0.15);
  k.lightWorld(wx, wy + 0.2, wz, PAL.w.coreHex, 12, 0.22);
  k.shake(0.08);
  triggerPost(k, wx, wy, wz, 0.32, PAL.w.mid, PAL.w.core, 0.45, 0.26, 0.36, 0.14, 0, 0, 0.065, 0, 0);

  k.spawnEffect({
    dur: 0.56,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.025,
    climaxEnd: 0.12,
    sustainEnd: 0.24,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      ctx.data.shell = ctx.mesh('dome', 'energyDome', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.2,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });
      // 12 crisp geometric badge panes bursting outward
      ctx.burstInstanced('box', {
        origin: { x: wx, y: wy, z: wz },
        count: 12,
        delay: 0.01,
        life: 0.52,
        speedMin: 2.6,
        speedMax: 6.2,
        upMin: 1.2,
        upMax: 3.6,
        gravity: 7.5,
        aspectX: 0.95,
        aspectY: 0.68,
        aspectZ: 0.14,
        scaleMin: 0.22,
        scaleMax: 0.36,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
      ctx.burstInstanced('glint', {
        origin: { x: wx, y: wy, z: wz },
        count: 10,
        delay: 0.01,
        life: 0.34,
        speedMin: 2.0,
        speedMax: 4.8,
        upMin: 0.8,
        upMax: 2.6,
        gravity: 2.5,
        scaleMin: 0.18,
        scaleMax: 0.32,
        colorA: '#FFFFFF',
        colorB: PAL.w.core,
        hdr: PAL.w.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const sh = ctx.data.shell;
      if (!sh) return;
      const expand = lerp(0.75, 1.55, easeOutExpo(remap(t, 0, 0.22)));
      sh
        .setPos(wx, wy - 0.55, wz)
        .setScale(expand)
        .setOpacity(clamp01(beats.climax * 1.1 + beats.sustain * 0.4) * (1.0 - beats.aftermath))
        .setDissolve(clamp01(remap(t, 0.06, 0.36)))
        .setHdr(beats.hdrMul)
        .setTime(t);
    },
  });
}

export default {
  // ───────────────────────────────────────────────────────────────────────────
  // Basic Attack (AA) — Angular Cone: Clipboard-Edge Shoulder Slam
  // ───────────────────────────────────────────────────────────────────────────
  atk: {
    upgraded: true,
    topology: 'Angular Cone',

    fire(k, a, fromPos, toPos) {
      const sid = a && a.f;
      if (fromPos) _v0.copy(fromPos);
      else k.socketPos(sid, 'weapon_tip', _v0);
      const fx = _v0.x;
      const fy = _v0.y;
      const fz = _v0.z;

      let dx = 0;
      let dz = 1;
      if (toPos) {
        dx = toPos.x - fx;
        dz = toPos.z - fz;
      }
      const len = Math.hypot(dx, dz);
      if (len > 1e-4) {
        dx /= len;
        dz /= len;
      } else {
        k.socketBasis(sid, 'weapon_tip', _v1, _dir);
        dx = _dir.x;
        dz = _dir.z;
      }

      const angXZ = Math.atan2(dz, dx);
      const yaw = Math.atan2(dx, dz);

      // Beat 1: 45 ms shoulder dip recoil & navy-blue rim pulse
      k.recoil(sid, 'atk', -0.25);
      k.pulseRim(sid, PAL.aa.midHex, 0.9, 0.16);

      k.spawnEffect({
        dur: 0.38,
        buildupEnd: 0.045,
        telegraphEnd: 0.045,
        holdStart: 0.045,
        holdEnd: 0.085,
        climaxEnd: 0.165,
        sustainEnd: 0.22,
        hdrPeak: PAL.aa.hdr,
        onInit(ctx) {
          const d = ctx.data;
          // Weapon-tip corner glint during 45ms shoulder-dip wind-up
          d.glint = ctx.mesh('solid', 'shard', {
            dark: PAL.aa.dark,
            mid: PAL.aa.mid,
            core: PAL.aa.core,
            hdrBoost: PAL.aa.hdr,
            additive: true,
          });
          // Dark steel clipboard backing wedge (keeps Angular Cone silhouette legible with Bloom OFF)
          d.wedge = ctx.mesh('solid', 'coneWedge', {
            dark: PAL.aa.dark,
            mid: PAL.aa.mid,
            core: PAL.aa.core,
            hdrBoost: 1.55,
            fresnelPower: 2.3,
            additive: false,
          });
          // Cutting leading edge ribbon sweeping -40 deg -> +35 deg in 80 ms
          d.arc = ctx.mesh('ribbon', 'arcRibbon', {
            outer: PAL.aa.dark,
            mid: PAL.aa.mid,
            hot: PAL.aa.core,
            hdrBoost: PAL.aa.hdr,
            scrollSpeed: 4.5,
            additive: true,
          });
          // 3 trailing yellow caution-tape flecks even on open-air miss
          ctx.burstInstanced('box', {
            origin: { x: fx + dx * 0.55, y: fy, z: fz + dz * 0.55 },
            dir: { x: dx, y: 0.15, z: dz },
            coneSpread: 1.25,
            count: 3,
            delay: 0.09,
            life: 0.27,
            speedMin: 1.5,
            speedMax: 3.2,
            upMin: 0.8,
            upMax: 2.0,
            gravity: 4.0,
            aspectX: 0.35,
            aspectY: 0.08,
            aspectZ: 0.95,
            scaleMin: 0.14,
            scaleMax: 0.22,
            colorA: PAL.aa.core,
            colorB: PAL.aa.mid,
            hdr: 1.8,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const d = ctx.data;
          if (sid) k.socketPos(sid, 'chest', _v0);
          else _v0.set(fx, fy, fz);
          if (sid) k.socketPos(sid, 'weapon_tip', _v1);
          else _v1.set(fx, fy, fz);

          // Corner glint charges on weapon_tip then dips in 45ms hold
          if (d.glint) {
            const gVis = t < 0.11;
            const gScl = gVis ? lerp(0.14, 0.34, beats.anticipation) * (1.0 - 0.42 * beats.holdDip) : 0.001;
            d.glint
              .setVisible(gVis)
              .setPos(_v1.x, _v1.y, _v1.z)
              .setRot(t * 9.0, yaw, 0.4)
              .setScale(gScl, gScl * 1.4, gScl)
              .setOpacity(clamp01(beats.anticipation + beats.holdDip * 0.6))
              .setHdr(PAL.aa.hdr)
              .setTime(t);
          }

          // 80ms sweep (-40 deg -> +35 deg) anchored around shoulder/weapon reach (125 px = 1.25 u)
          const sweepU = easeOutExpo(remap(t, 0.08, 0.16));
          const sweepOff = lerp(-0.698, 0.611, sweepU);
          const arcActive = t >= 0.075;

          if (d.arc) {
            const op = arcActive ? clamp01(beats.climax * 1.15 + beats.sustain * 0.72) * (1.0 - beats.aftermath) : 0;
            d.arc
              .setVisible(op > 0.01)
              .setPos(_v0.x, _v0.y + 0.04, _v0.z)
              .setRot(0.14, ARC_MID_THETA - (angXZ + sweepOff * 0.42), -0.10)
              .setScale(1.18, 0.85, 1.18)
              .setOpacity(op)
              .setDissolve(beats.aftermath)
              .setHdr(lerp(1.4, PAL.aa.hdr, beats.climax))
              .setTime(t);
          }

          if (d.wedge) {
            const wOp = arcActive ? clamp01(beats.climax * 0.95 + beats.sustain * 0.65) * (1.0 - beats.aftermath) : 0;
            const reach = lerp(0.45, 1.28, sweepU);
            d.wedge
              .setVisible(wOp > 0.01)
              .setPos(_v0.x, _v0.y - 0.08, _v0.z)
              .setRot(0, yaw + sweepOff * 0.52, 0.12)
              .setScale(reach * 1.05, 0.85, reach)
              .setOpacity(wOp)
              .setDissolve(beats.aftermath)
              .setHdr(lerp(1.2, 1.85, beats.climax))
              .setTime(t);
          }
        },
      });
    },

    hit(k, a, hitPos) {
      if (hitPos) _v0.copy(hitPos);
      else if (a && a.t != null) k.socketPos(a.t, 'chest', _v0);
      else return;
      const hx = _v0.x;
      const hy = _v0.y;
      const hz = _v0.z;

      let nx = 0;
      let nz = 1;
      if (a && a.f != null) {
        k.socketPos(a.f, 'chest', _v1);
        const dx = hx - _v1.x;
        const dz = hz - _v1.z;
        const d = Math.hypot(dx, dz);
        if (d > 1e-4) {
          nx = dx / d;
          nz = dz / d;
        }
      }

      k.spawnEffect({
        dur: 0.36,
        buildupEnd: 0.04,
        telegraphEnd: 0.08,
        holdStart: 0.045,
        holdEnd: 0.095,
        climaxEnd: 0.16,
        sustainEnd: 0.22,
        hdrPeak: PAL.aa.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.lit = false;
          d.shard = ctx.mesh('solid', 'shard', {
            dark: PAL.aa.dark,
            mid: PAL.aa.mid,
            core: PAL.aa.core,
            hdrBoost: PAL.aa.hdr,
            additive: true,
          });
          d.thud = ctx.mesh('ribbon', 'muzzleRing', {
            outer: PAL.aa.dark,
            mid: PAL.aa.mid,
            hot: PAL.aa.core,
            hdrBoost: PAL.aa.hdr,
            scrollSpeed: 3.6,
            additive: true,
          });
          // 8 seeded tumbling yellow caution-tape flecks fanning along impact normal
          ctx.burstInstanced('debris', {
            origin: { x: hx, y: hy, z: hz },
            dir: { x: nx, y: 0.25, z: nz },
            coneSpread: 1.55,
            count: 8,
            delay: 0.095,
            life: 0.26,
            speedMin: 2.2,
            speedMax: 5.0,
            upMin: 1.0,
            upMax: 2.8,
            gravity: 4.0,
            aspectX: 0.42,
            aspectY: 0.12,
            aspectZ: 1.15,
            scaleMin: 0.15,
            scaleMax: 0.25,
            colorA: PAL.aa.core,
            colorB: '#FFD23F',
            hdr: 1.9,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const d = ctx.data;
          if (t < 0.05) d.lit = false;
          if (!d.lit && t >= 0.095) {
            d.lit = true;
            k.lightWorld(hx, hy, hz, PAL.aa.coreHex, 6, 0.14);
          }

          const hitActive = t >= 0.09;
          const pop = easeOutExpo(remap(t, 0.095, 0.16));
          if (d.shard) {
            const s = lerp(0.18, 0.72, pop);
            d.shard
              .setVisible(hitActive)
              .setPos(hx, hy, hz)
              .setRot(0.45, Math.atan2(nx, nz), t * 7.0)
              .setScale(s * 1.1, s * 1.35, s * 0.65)
              .setOpacity(hitActive ? clamp01(beats.climax * 1.2) * (1.0 - beats.aftermath) : 0)
              .setDissolve(beats.aftermath)
              .setHdr(PAL.aa.hdr)
              .setTime(t);
          }
          if (d.thud) {
            const r = lerp(0.22, 0.88, pop);
            d.thud.mesh.position.set(hx, hy, hz);
            d.thud.mesh.lookAt(hx + nx, hy, hz + nz);
            d.thud
              .setVisible(hitActive)
              .setScale(r, r, 0.55)
              .setOpacity(hitActive ? clamp01(beats.climax * 0.95 + beats.sustain * 0.3) * (1.0 - beats.aftermath) : 0)
              .setDissolve(beats.aftermath)
              .setHdr(beats.hdrMul)
              .setTime(t);
          }
        },
      });
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // Q — Shoulder Bash (Linear Rail, Hold 200-1100 ms, Dash + Knock + Wall Stun)
  // ───────────────────────────────────────────────────────────────────────────
  q: {
    upgraded: true,
    topology: 'Linear Rail',

    cast(k, m) {
      if (!m) return false;

      // 1. Charge End cleanup
      if (m.k === 'chargeEnd') {
        stopTracked(_activeCharge, m.sid);
        return true;
      }

      // 2. Knockback / Wall-Stun impact variant
      if (m.k === 'knock') {
        return handleKnockFx(k, m, PAL.q);
      }

      // 3. Hold Charge Anticipation + Stretching Corridor Telegraph (200-1100 ms)
      if (m.k === 'charge') {
        const sid = m.sid;
        stopTracked(_activeCharge, sid);
        k.recoil(sid, 'q', -0.45);
        k.pulseRim(sid, PAL.q.midHex, 0.85, 0.22);

        const maxSec = Math.max(0.4, (m.maxMs || 1100) / 1000);
        const rec = { handle: null };
        rec.handle = k.spawnEffect({
          dur: maxSec + 0.35,
          buildupEnd: 0.20,
          telegraphEnd: maxSec,
          holdStart: maxSec * 0.82,
          holdEnd: maxSec + 0.35,
          hdrPeak: 2.35,
          onInit(ctx) {
            const d = ctx.data;
            d.nextRim = 0.18;
            // V-shaped riot bumper dark steel chassis flanks locking onto chest
            d.flankL = ctx.mesh('solid', 'box', {
              dark: PAL.q.dark,
              mid: PAL.q.mid,
              core: PAL.q.core,
              hdrBoost: 1.85,
              fresnelPower: 2.0,
              additive: false,
            });
            d.flankR = ctx.mesh('solid', 'box', {
              dark: PAL.q.dark,
              mid: PAL.q.mid,
              core: PAL.q.core,
              hdrBoost: 1.85,
              fresnelPower: 2.0,
              additive: false,
            });
            // Scrolling crimson-gold hazard stripe beams along the V-nose
            d.stripeL = ctx.mesh('beam', 'beam', {
              dark: PAL.q.dark,
              mid: PAL.q.mid,
              core: PAL.q.core,
              scrollSpeed: 3.2,
              hdrBoost: 2.1,
              additive: true,
            });
            d.stripeR = ctx.mesh('beam', 'beam', {
              dark: PAL.q.dark,
              mid: PAL.q.mid,
              core: PAL.q.core,
              scrollSpeed: 3.2,
              hdrBoost: 2.1,
              additive: true,
            });
            // SDF caution-stripe lane outline stretching 260 px -> 728 px at width 190 px
            d.lane = ctx.mesh('sigil', 'plane', {
              style: 5,
              primary: PAL.q.mid,
              secondary: PAL.q.dark,
              core: PAL.q.core,
              spinDir: 0.0,
              additive: true,
            });
            // End-cap chevron brightening sharply at >= 850 ms high-charge threshold
            d.endCap = ctx.mesh('solid', 'coneWedge', {
              dark: PAL.q.dark,
              mid: PAL.q.mid,
              core: PAL.q.core,
              hdrBoost: 2.4,
              additive: true,
            });
            // Inward yellow dust ticks pulling toward feet
            d.suction = ctx.swarmInstanced('glint', {
              mode: 'suction',
              origin: { x: 0, y: 0.12, z: 0 },
              count: 14,
              radius: 1.65,
              height: 0.85,
              speed: 2.4,
              life: maxSec + 0.35,
              scaleMin: 0.12,
              scaleMax: 0.22,
              colorA: PAL.q.core,
              colorB: PAL.q.mid,
              hdr: 1.85,
            });
          },
          onUpdate(t, _dt, _beats, ctx) {
            const d = ctx.data;
            const e = k.ent(sid);
            if (e && e.dead) {
              if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
              return;
            }
            const q = clamp01(t / maxSec);
            const highCharge = smoothstep(0.74, 0.84, t / Math.max(0.85, maxSec));

            if (t >= d.nextRim) {
              d.nextRim = t + 0.18;
              k.pulseRim(sid, PAL.q.midHex, 0.7 + 0.9 * q, 0.2);
            }

            k.socketBasis(sid, 'chest', _v0, _dir);
            k.socketPos(sid, 'feet', _v1);
            const yaw = Math.atan2(_dir.x, _dir.z);
            const sideX = _dir.z;
            const sideZ = -_dir.x;

            // V-plow chassis locks inward from wide stance to tight armored prow
            const noseDist = lerp(0.58, 0.88, q);
            const latSpread = lerp(0.68, 0.44, easeOutQuad(q));
            const noseX = _v0.x + _dir.x * noseDist;
            const noseY = _v0.y - 0.04;
            const noseZ = _v0.z + _dir.z * noseDist;
            const hdrCharge = lerp(1.35, PAL.q.hdr, q);
            const lockOp = smoothstep(0, 0.12, t);

            if (d.flankL) {
              d.flankL
                .setPos(noseX - _dir.x * 0.24 - sideX * latSpread, noseY, noseZ - _dir.z * 0.24 - sideZ * latSpread)
                .setRot(0, yaw - 0.56, 0)
                .setScale(0.18, 0.44 + 0.12 * q, 0.92 + 0.22 * q)
                .setOpacity(0.92 * lockOp)
                .setHdr(hdrCharge)
                .setTime(t);
            }
            if (d.flankR) {
              d.flankR
                .setPos(noseX - _dir.x * 0.24 + sideX * latSpread, noseY, noseZ - _dir.z * 0.24 + sideZ * latSpread)
                .setRot(0, yaw + 0.56, 0)
                .setScale(0.18, 0.44 + 0.12 * q, 0.92 + 0.22 * q)
                .setOpacity(0.92 * lockOp)
                .setHdr(hdrCharge)
                .setTime(t);
            }
            if (d.stripeL) {
              d.stripeL.uniforms.uScrollSpeed.value = lerp(2.5, 8.5, q);
              d.stripeL
                .setPos(noseX, noseY + 0.04, noseZ)
                .setRot(0, yaw + PI - 0.56, 0)
                .setScale(0.45, 0.85, 0.95 + 0.25 * q)
                .setOpacity((0.45 + 0.5 * q) * lockOp)
                .setHdr(hdrCharge)
                .setTime(t);
            }
            if (d.stripeR) {
              d.stripeR.uniforms.uScrollSpeed.value = lerp(2.5, 8.5, q);
              d.stripeR
                .setPos(noseX, noseY + 0.04, noseZ)
                .setRot(0, yaw + PI + 0.56, 0)
                .setScale(0.45, 0.85, 0.95 + 0.25 * q)
                .setOpacity((0.45 + 0.5 * q) * lockOp)
                .setHdr(hdrCharge)
                .setTime(t);
            }

            // Stretching corridor telegraph: 260 px -> 728 px at exact width 190 px (1.90 u)
            const lenW = lerp(2.60, 7.28, q);
            const midX = _v1.x + _dir.x * (lenW * 0.5);
            const midZ = _v1.z + _dir.z * (lenW * 0.5);
            if (d.lane) {
              d.lane
                .setPos(midX, 0.055, midZ)
                .setRot(-HALF_PI, 0, yaw + PI)
                .setScale(1.90, lenW, 1.0)
                .setOpacity((0.32 + 0.34 * q + 0.22 * highCharge) * lockOp)
                .setTime(t);
            }
            if (d.endCap) {
              const tipX = _v1.x + _dir.x * lenW;
              const tipZ = _v1.z + _dir.z * lenW;
              const pulse = 1.0 + 0.14 * highCharge * Math.sin(t * 24.0);
              d.endCap
                .setPos(tipX - _dir.x * 0.65, 0.07, tipZ - _dir.z * 0.65)
                .setRot(0, yaw, 0)
                .setScale(1.15 * pulse, 0.35, 0.85 * pulse)
                .setOpacity((0.35 + 0.65 * highCharge) * lockOp)
                .setHdr(lerp(1.2, PAL.q.hdr, highCharge))
                .setTime(t);
            }
            if (d.suction) {
              d.suction.setOrigin(_v1.x, 0.14, _v1.z);
            }
          },
          onDispose() {
            if (_activeCharge.get(sid) === rec) _activeCharge.delete(sid);
          },
        });
        _activeCharge.set(sid, rec);
        return true;
      }

      // 4. Dash Release — 75ms Pre-Impact Compression + V-Chevron Riot Bumper Rail + Skid Trails
      stopTracked(_activeCharge, m.sid);
      const pMe = k.me(m);
      const x0 = fin(m.x0) ? m.x0 : pMe.x;
      const y0 = fin(m.y0) ? m.y0 : pMe.y;
      const x1 = fin(m.x1) ? m.x1 : (fin(m.x) ? m.x : x0 + 320);
      const y1 = fin(m.y1) ? m.y1 : (fin(m.y) ? m.y : y0);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const distPx = Math.max(40, Math.hypot(dx, dy));
      const distW = distPx * S;
      const dirX = dx / distPx;
      const dirZ = dy / distPx;
      const sideX = dirZ;
      const sideZ = -dirX;
      const yaw = Math.atan2(dirX, dirZ);
      const q = clamp01((distPx - 260) / (728 - 260));

      // 75 ms stance compression hold -> fast easeOutExpo dash transit -> 550 ms cooling aftermath
      const holdEnd = 0.075;
      const transitDur = lerp(0.14, 0.25, q);
      const impactT = holdEnd + transitDur;
      const totalDur = impactT + 0.55;

      k.recoil(m.sid, 'q', 0.55);
      k.pulseRim(m.sid, PAL.q.midHex, 1.35 + 0.45 * q, 0.35);

      k.spawnEffect({
        dur: totalDur,
        buildupEnd: 0.02,
        telegraphEnd: 0.02,
        holdStart: 0.0,
        holdEnd,
        climaxEnd: impactT + 0.08,
        sustainEnd: impactT + 0.12,
        hdrPeak: PAL.q.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.firedImpact = false;
          d.lastTrailT = -1;

          // Armored 3D V-chevron riot bumper flanks (dark steel + crimson-gold hazard core)
          d.bumperL = ctx.mesh('solid', 'box', {
            dark: PAL.q.dark,
            mid: PAL.q.mid,
            core: PAL.q.core,
            hdrBoost: PAL.q.hdr,
            fresnelPower: 1.9,
            additive: false,
          });
          d.bumperR = ctx.mesh('solid', 'box', {
            dark: PAL.q.dark,
            mid: PAL.q.mid,
            core: PAL.q.core,
            hdrBoost: PAL.q.hdr,
            fresnelPower: 1.9,
            additive: false,
          });
          // Twin glowing energy plow rails along V flanks
          d.railL = ctx.mesh('beam', 'beam', {
            dark: PAL.q.dark,
            mid: PAL.q.mid,
            core: PAL.q.core,
            scrollSpeed: 6.5,
            hdrBoost: PAL.q.hdr,
            additive: true,
          });
          d.railR = ctx.mesh('beam', 'beam', {
            dark: PAL.q.dark,
            mid: PAL.q.mid,
            core: PAL.q.core,
            scrollSpeed: 6.5,
            hdrBoost: PAL.q.hdr,
            additive: true,
          });
          // Corridor wake beam along the full linear rail
          d.wake = ctx.mesh('beam', 'beam', {
            dark: PAL.q.dark,
            mid: PAL.q.mid,
            core: PAL.q.core,
            scrollSpeed: 5.2,
            hdrBoost: 2.1,
            additive: true,
          });
          // Bumper impact shockwave ring perpendicular to dash vector
          d.impactRing = ctx.mesh('ribbon', 'muzzleRing', {
            outer: PAL.q.dark,
            mid: PAL.q.mid,
            hot: PAL.q.core,
            hdrBoost: PAL.q.hdr,
            scrollSpeed: 4.0,
            additive: true,
          });
          // Ground skid impact disc at exact hitRadius (95 px = 0.95 u)
          d.skidDisc = ctx.mesh('vortex', 'polarRing', {
            outer: PAL.q.dark,
            mid: PAL.q.mid,
            inner: PAL.q.core,
            hot: '#FFFFFF',
            swirlTwist: 0.45,
            spinSpeed: 1.4,
            radialSpeed: 1.2,
            flowStrength: 0.16,
            hdrBoost: 2.2,
            additive: false,
          });
          // Twin dynamic tire-screech caution-stripe trails pinned to feet
          d.trailL = ctx.trail({
            outer: PAL.q.dark,
            mid: PAL.q.mid,
            hot: PAL.q.core,
            hdrBoost: 2.1,
            scrollSpeed: 3.6,
            additive: true,
          });
          d.trailR = ctx.trail({
            outer: PAL.q.dark,
            mid: PAL.q.mid,
            hot: PAL.q.core,
            hdrBoost: 2.1,
            scrollSpeed: 3.6,
            additive: true,
          });
          if (d.trailL) {
            _v0.set(x0 * S - sideX * 0.46, 0.08, y0 * S - sideZ * 0.46);
            d.trailL.reset(_v0);
          }
          if (d.trailR) {
            _v0.set(x0 * S + sideX * 0.46, 0.08, y0 * S + sideZ * 0.46);
            d.trailR.reset(_v0);
          }

          // Twin rear boot spark pins during 75ms stance compression hold
          ctx.burstInstanced('glint', {
            origin: { x: x0 * S - dirX * 0.3, y: 0.12, z: y0 * S - dirZ * 0.3 },
            dir: { x: -dirX, y: 0.25, z: -dirZ },
            coneSpread: 1.2,
            count: 6,
            delay: 0.0,
            life: 0.16,
            speedMin: 1.2,
            speedMax: 2.8,
            upMin: 0.4,
            upMax: 1.4,
            gravity: 3.0,
            scaleMin: 0.14,
            scaleMax: 0.24,
            colorA: PAL.q.core,
            colorB: PAL.q.mid,
            hdr: 2.1,
          });

          // 12 seeded hazard-tape flecks settling across 550ms aftermath
          ctx.burstInstanced('box', {
            origin: { x: x1 * S, y: 0.72, z: y1 * S },
            dir: { x: dirX, y: 0.25, z: dirZ },
            coneSpread: 2.0,
            count: 12,
            delay: impactT,
            life: 0.54,
            speedMin: 2.0,
            speedMax: 5.4,
            upMin: 1.2,
            upMax: 3.4,
            gravity: 4.0,
            aspectX: 0.35,
            aspectY: 0.08,
            aspectZ: 1.05,
            scaleMin: 0.16,
            scaleMax: 0.26,
            colorA: PAL.q.core,
            colorB: PAL.q.mid,
            hdr: 2.1,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const d = ctx.data;
          if (t < holdEnd) d.firedImpact = false;

          // Parametric dash progress (frozen during 75ms hold dip, then easeOutExpo sprint)
          const p = t < holdEnd ? 0 : easeOutExpo(remap(t, holdEnd, impactT));
          const curX = lerp(x0, x1, p) * S;
          const curZ = lerp(y0, y1, p) * S;
          const crouchY = t < holdEnd ? lerp(0.84, 0.62, beats.holdDip) : 0.82;
          const cool = smoothstep(impactT + 0.06, totalDur, t);

          // One-shot impact climax at end of bash
          if (!d.firedImpact && t >= impactT) {
            d.firedImpact = true;
            k.bloomPulse(0.48, 0.16);
            k.lightWorld(x1 * S, 1.0, y1 * S, PAL.q.coreHex, 14, 0.22);
            k.shake(0.10 + 0.07 * q);
            triggerPost(k, x1 * S, 0.85, y1 * S, 0.34, PAL.q.mid, PAL.q.core, 0.50 + 0.20 * q, 0.30, 0.34, 0.14, 0, 0, 0.065, 0, 0);
            if (m.wall) {
              spawnWallSplat(k, x1, y1, dirX, dirZ, PAL.q, true);
            }
          }

          // V-chevron riot bumper nose leading Brick's chest
          const noseX = curX + dirX * 0.82;
          const noseZ = curZ + dirZ * 0.82;
          const dipMul = t < holdEnd ? (1.0 - 0.18 * beats.holdDip) : 1.0;
          const bumperOp = (t < holdEnd ? 0.85 : 1.0) * (1.0 - smoothstep(0.55, 1.0, cool));
          const hdrNow = t < holdEnd ? lerp(1.2, 0.4, beats.holdDip) : lerp(PAL.q.hdr, 0.75, cool);

          if (d.bumperL) {
            d.bumperL
              .setPos(noseX - dirX * 0.26 - sideX * 0.48, crouchY, noseZ - dirZ * 0.26 - sideZ * 0.48)
              .setRot(0, yaw - 0.58, 0)
              .setScale(0.22 * dipMul, 0.56 * dipMul, 1.18 * dipMul)
              .setOpacity(bumperOp)
              .setDissolve(cool)
              .setHdr(hdrNow)
              .setTime(t);
          }
          if (d.bumperR) {
            d.bumperR
              .setPos(noseX - dirX * 0.26 + sideX * 0.48, crouchY, noseZ - dirZ * 0.26 + sideZ * 0.48)
              .setRot(0, yaw + 0.58, 0)
              .setScale(0.22 * dipMul, 0.56 * dipMul, 1.18 * dipMul)
              .setOpacity(bumperOp)
              .setDissolve(cool)
              .setHdr(hdrNow)
              .setTime(t);
          }
          if (d.railL) {
            d.railL
              .setPos(noseX, crouchY + 0.04, noseZ)
              .setRot(0, yaw + PI - 0.58, 0)
              .setScale(0.58, 0.95, 1.25)
              .setOpacity(bumperOp * 0.95)
              .setDissolve(cool)
              .setHdr(hdrNow)
              .setTime(t);
          }
          if (d.railR) {
            d.railR
              .setPos(noseX, crouchY + 0.04, noseZ)
              .setRot(0, yaw + PI + 0.58, 0)
              .setScale(0.58, 0.95, 1.25)
              .setOpacity(bumperOp * 0.95)
              .setDissolve(cool)
              .setHdr(hdrNow)
              .setTime(t);
          }

          // Corridor rail wake stretched along full dash path
          if (d.wake) {
            const wakeVis = t >= holdEnd;
            d.wake
              .setVisible(wakeVis)
              .setPos(x0 * S, 0.22, y0 * S)
              .setRot(0, yaw, 0)
              .setScale(3.6, 0.42, distW)
              .setProgress(p)
              .setOpacity(wakeVis ? 0.65 * (1.0 - cool) : 0)
              .setDissolve(cool)
              .setHdr(lerp(2.2, 0.7, cool))
              .setTime(t);
          }

          // Twin tire-screech caution trails (scrub-safe with reverse reset!)
          if (d.trailL && d.trailR) {
            if (t < d.lastTrailT) {
              _v0.set(x0 * S - sideX * 0.46, 0.08, y0 * S - sideZ * 0.46);
              d.trailL.reset(_v0);
              _v0.set(x0 * S + sideX * 0.46, 0.08, y0 * S + sideZ * 0.46);
              d.trailR.reset(_v0);
              if (p > 0.01) {
                for (let s = 1; s <= 8; s += 1) {
                  const sp = p * (s / 8);
                  const sx = lerp(x0, x1, sp) * S;
                  const sz = lerp(y0, y1, sp) * S;
                  _v0.set(sx - sideX * 0.46, 0.08, sz - sideZ * 0.46);
                  d.trailL.push(_v0, ctx.cameraPos, 0.24);
                  _v0.set(sx + sideX * 0.46, 0.08, sz + sideZ * 0.46);
                  d.trailR.push(_v0, ctx.cameraPos, 0.24);
                }
              }
              d.lastTrailT = t;
            } else if (t >= holdEnd && t <= impactT + 0.04 && (t - d.lastTrailT > 0.008 || d.lastTrailT < 0)) {
              _v0.set(curX - sideX * 0.46, 0.08, curZ - sideZ * 0.46);
              d.trailL.push(_v0, ctx.cameraPos, 0.26);
              _v0.set(curX + sideX * 0.46, 0.08, curZ + sideZ * 0.46);
              d.trailR.push(_v0, ctx.cameraPos, 0.26);
              d.lastTrailT = t;
            }
            const tOp = t >= holdEnd ? 0.88 * (1.0 - cool) : 0;
            d.trailL.setOpacity(tOp).setDissolve(cool).setTime(t);
            d.trailR.setOpacity(tOp).setDissolve(cool).setTime(t);
          }

          // Impact bumper shockwave + ground hitRadius disc at (x1, y1)
          const impVis = t >= impactT;
          const impU = easeOutExpo(remap(t, impactT, impactT + 0.18));
          if (d.impactRing) {
            const rScl = lerp(0.42, 1.45 + 0.35 * q, impU);
            d.impactRing.mesh.position.set(x1 * S, 0.82, y1 * S);
            d.impactRing.mesh.lookAt(x1 * S + dirX, 0.82, y1 * S + dirZ);
            d.impactRing
              .setVisible(impVis)
              .setScale(rScl, rScl, 0.78)
              .setOpacity(impVis ? (1.0 - smoothstep(0.0, 0.55, cool)) : 0)
              .setDissolve(cool)
              .setHdr(lerp(PAL.q.hdr, 0.8, cool))
              .setTime(t);
          }
          if (d.skidDisc) {
            const dScl = lerp(0.35, 0.98, impU);
            d.skidDisc
              .setVisible(impVis)
              .setPos(x1 * S, 0.075, y1 * S)
              .setScale(dScl, 1.0, dScl)
              .setOpacity(impVis ? 0.85 * (1.0 - cool) : 0)
              .setDissolve(cool)
              .setHdr(lerp(2.2, 0.7, cool))
              .setTime(t);
          }
        },
      });
      return true;
    },

    land(k, m, x, y) {
      const p0 = k.me(m);
      const dx = x - p0.x;
      const dy = y - p0.y;
      const d = Math.hypot(dx, dy);
      const dirX = d > 1 ? dx / d : 0;
      const dirZ = d > 1 ? dy / d : 1;
      spawnWallSplat(k, x, y, dirX, dirZ, PAL.q, m ? (m.wall !== false) : true);
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // W — Clipboard of Rules (Orthogonal Cage, r = 300 px, delay = 200 ms)
  // ───────────────────────────────────────────────────────────────────────────
  w: {
    upgraded: true,
    topology: 'Orthogonal Cage',

    cast(k, m) {
      if (!m) return false;

      // 1. Spell-shield deflection shatter variant
      if (m.k === 'ccBlock') {
        spawnVisorShatter(k, m.id || m.sid, m.x, m.y);
        return true;
      }

      // 2. Self buff message -> spawn 4s armor collar + 2s spell-shield visor
      if (m.k === 'buff') {
        spawnWSelfShield(k, m.sid || m.id);
        return true;
      }

      // 3. Circle cast (r = 300 px, delay = 200 ms) -> Beat 1 + Beat 2 + Beat 3a (60ms gavel-clip hold)
      // Return FALSE so router.js preserves authoritative telegraph.js + calls land() at t = 200 ms!
      const sid = m.sid;
      const p = fin(m.x) && fin(m.y) ? m : k.me(m);
      const cx = p.x * S;
      const cz = p.y * S;
      const R = (m.r || 300) * S;
      const delaySec = Math.max(0.14, (m.delay || 200) / 1000);
      const holdStart = Math.max(0.06, delaySec - 0.06);

      k.recoil(sid, 'w', -0.35);
      k.pulseRim(sid, PAL.w.midHex, 1.3, 0.25);
      spawnWSelfShield(k, sid);

      k.spawnEffect({
        dur: delaySec + 0.06,
        buildupEnd: delaySec * 0.45,
        telegraphEnd: holdStart,
        holdStart,
        holdEnd: delaySec,
        climaxEnd: delaySec + 0.06,
        sustainEnd: delaySec + 0.06,
        hdrPeak: 2.1,
        onInit(ctx) {
          const d = ctx.data;
          // Raised glowing policy clipboard above hand_r / chest
          d.clipboard = ctx.mesh('solid', 'box', {
            dark: PAL.w.dark,
            mid: PAL.w.mid,
            core: PAL.w.core,
            hdrBoost: 1.9,
            fresnelPower: 2.1,
            additive: false,
          });
          // Expanding 90-degree rectilinear policy-handbook stamp border
          d.stampGrid = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: PAL.w.mid,
            secondary: PAL.w.dark,
            core: PAL.w.core,
            spinDir: 0.0,
            additive: true,
          });
          // Orthogonal corner bracket frame contracting 4% during 60ms gavel-clip hold
          d.preCage = ctx.mesh('solid', 'cageFrame', {
            dark: PAL.w.dark,
            mid: PAL.w.mid,
            core: PAL.w.core,
            hdrBoost: 1.7,
            fresnelPower: 2.2,
            additive: true,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const d = ctx.data;
          if (sid) k.socketPos(sid, 'hand_r', _v0);
          else _v0.set(cx, 1.15, cz);

          const grow = easeOutQuad(remap(t, 0, holdStart));
          const contract = 1.0 - 0.04 * beats.holdDip;
          const dropU = easeInQuad(remap(t, delaySec - 0.03, delaySec + 0.03));

          if (d.clipboard) {
            const liftY = lerp(0.18, 0.68, smoothstep(0, 0.09, t)) - 0.42 * dropU;
            d.clipboard
              .setPos(_v0.x, _v0.y + liftY, _v0.z)
              .setRot(-0.25 + 0.9 * dropU, t * 0.8, 0)
              .setScale(0.42, 0.56, 0.08)
              .setOpacity(1.0 - smoothstep(delaySec, delaySec + 0.06, t))
              .setHdr(lerp(1.4, 0.65, beats.holdDip))
              .setTime(t);
          }
          if (d.stampGrid) {
            const dia = R * 2.0 * lerp(0.45, 1.0, grow) * contract;
            d.stampGrid
              .setPos(cx, 0.06, cz)
              .setRot(-HALF_PI, 0, 0)
              .setScale(dia, dia, 1.0)
              .setOpacity((0.55 + 0.30 * grow) * (1.0 - smoothstep(delaySec, delaySec + 0.06, t)))
              .setTime(t);
          }
          if (d.preCage) {
            const sideLen = R * 1.414 * lerp(0.55, 1.0, grow) * contract;
            d.preCage
              .setPos(cx, 0.04, cz)
              .setScale(sideLen, lerp(0.18, 0.85, grow), sideLen)
              .setOpacity((0.42 + 0.25 * beats.telegraph) * (1.0 - 0.35 * beats.holdDip) * (1.0 - smoothstep(delaySec, delaySec + 0.06, t)))
              .setHdr(lerp(1.5, 0.7, beats.holdDip))
              .setTime(t);
          }
        },
      });
      return false;
    },

    land(k, m, x, y) {
      const sid = m && m.sid;
      const cx = x * S;
      const cz = y * S;
      const R = ((m && m.r) || 300) * S;

      // Beat 3b: Sharp golden-blue gavel-stamp checkbox cage climax (t = 200 ms)
      k.bloomPulse(0.44, 0.14);
      k.lightWorld(cx, 1.15, cz, PAL.w.coreHex, 11, 0.22);
      k.shake(0.08);
      triggerPost(k, cx, 0.65, cz, 0.30, PAL.w.mid, PAL.w.core, 0.35, 0.26, 0.28, 0.12, 0, 0, 0.065, 0, 0);

      const tids = m && Array.isArray(m.tids) ? m.tids : null;

      // Beat 4 (1000 ms taunt cage + compliance tethers) + Beat 5 (500 ms cooling aftermath)
      k.spawnEffect({
        dur: 1.50,
        buildupEnd: 0.01,
        telegraphEnd: 0.01,
        holdStart: 0.0,
        holdEnd: 0.02,
        climaxEnd: 0.12,
        sustainEnd: 1.00,
        hdrPeak: PAL.w.hdr,
        onInit(ctx) {
          const d = ctx.data;
          // Primary 90-degree Orthogonal Policy Cage Frame (depth-softened contact seam)
          d.cage = ctx.mesh('solid', 'cageFrame', {
            dark: PAL.w.dark,
            mid: PAL.w.mid,
            core: PAL.w.core,
            hdrBoost: PAL.w.hdr,
            fresnelPower: 2.0,
            contactWidth: 0.6,
            additive: false,
          });
          // Inner compliance stamp bezel rotated 45 deg
          d.innerCage = ctx.mesh('solid', 'cageFrame', {
            dark: PAL.w.dark,
            mid: PAL.w.mid,
            core: PAL.w.core,
            hdrBoost: 2.1,
            fresnelPower: 2.2,
            additive: true,
          });
          // Rule-grid floor outline eroding in Beat 5
          d.floorGrid = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: PAL.w.mid,
            secondary: PAL.w.dark,
            core: PAL.w.core,
            spinDir: 0.0,
            additive: true,
          });
          // 16 rectilinear floating perimeter checkbox verticals + corner compliance ticks
          d.checks = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: 16,
            life: 1.50,
            colorA: PAL.w.core,
            colorB: PAL.w.mid,
            hdr: 2.1,
          });
          // 4 taut compliance taunt tether strips (24fps stepped tick pulses)
          d.t0 = ctx.lightning({ outer: PAL.w.dark, mid: PAL.w.mid, hot: PAL.w.core, hdrBoost: 2.2, scrollSpeed: 4.0 });
          d.t1 = ctx.lightning({ outer: PAL.w.dark, mid: PAL.w.mid, hot: PAL.w.core, hdrBoost: 2.2, scrollSpeed: 4.0 });
          d.t2 = ctx.lightning({ outer: PAL.w.dark, mid: PAL.w.mid, hot: PAL.w.core, hdrBoost: 2.2, scrollSpeed: 4.0 });
          d.t3 = ctx.lightning({ outer: PAL.w.dark, mid: PAL.w.mid, hot: PAL.w.core, hdrBoost: 2.2, scrollSpeed: 4.0 });
          // Golden ink motes drifting upward & extinguishing in Beat 5
          ctx.burstInstanced('glint', {
            origin: { x: cx, y: 0.22, z: cz },
            spreadRadius: R * 0.78,
            count: 14,
            delay: 0.02,
            life: 1.35,
            speedMin: 0.4,
            speedMax: 1.5,
            upMin: 0.8,
            upMax: 2.2,
            gravity: -0.35,
            scaleMin: 0.14,
            scaleMax: 0.26,
            colorA: PAL.w.core,
            colorB: PAL.w.mid,
            hdr: 2.1,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const d = ctx.data;
          const snap = easeOutExpo(remap(t, 0, 0.10));
          const sideLen = R * 1.414;
          const sustainOp = clamp01(beats.climax * 1.2 + beats.sustain * 0.86);

          if (d.cage) {
            d.cage
              .setPos(cx, 0.03, cz)
              .setScale(sideLen * lerp(0.88, 1.0, snap), lerp(0.35, 1.62, snap), sideLen * lerp(0.88, 1.0, snap))
              .setOpacity(sustainOp)
              .setDissolve(beats.aftermath)
              .setHdr(beats.hdrMul)
              .setTime(t);
          }
          if (d.innerCage) {
            const innerSide = R * 1.02;
            d.innerCage
              .setPos(cx, 0.05, cz)
              .setRot(0, PI * 0.25, 0)
              .setScale(innerSide * lerp(0.75, 1.0, snap), lerp(0.15, 0.52, snap), innerSide * lerp(0.75, 1.0, snap))
              .setOpacity(clamp01(beats.climax * 1.1 + beats.sustain * 0.55))
              .setDissolve(beats.aftermath)
              .setHdr(beats.hdrMul)
              .setTime(t);
          }
          if (d.floorGrid) {
            d.floorGrid
              .setPos(cx, 0.06, cz)
              .setRot(-HALF_PI, 0, 0)
              .setScale(R * 2.0, R * 2.0, 1.0)
              .setOpacity(clamp01(beats.climax * 1.15 + beats.sustain * 0.62) * (1.0 - beats.aftermath))
              .setTime(t);
          }

          // Floating rectilinear perimeter checkbox bars + corner compliance ticks
          if (d.checks) {
            const halfS = sideLen * 0.5;
            const env = clamp01(snap * (1.0 - beats.aftermath));
            for (let i = 0; i < 16; i += 1) {
              if (i < 8) {
                // 8 perimeter vertical bars (2 per orthogonal face)
                const face = i >> 1;
                const along = (i & 1) ? 0.45 : -0.45;
                let px = cx;
                let pz = cz;
                if (face === 0) { px = cx + along * halfS; pz = cz - halfS; }
                else if (face === 1) { px = cx + halfS; pz = cz + along * halfS; }
                else if (face === 2) { px = cx + along * halfS; pz = cz + halfS; }
                else { px = cx - halfS; pz = cz + along * halfS; }
                const h = (0.65 + 0.25 * Math.sin(t * 5.0 + i)) * env;
                d.checks.setInstance(
                  i,
                  px, 0.15 + h * 0.5 + 0.12 * beats.aftermath, pz,
                  0, face * HALF_PI, 0,
                  0.14 * env, h, 0.08 * env,
                  PAL.w.core,
                  lerp(1.4, PAL.w.hdr, beats.climax),
                );
              } else {
                // 8 floating corner checkbox brackets (2 angled strokes forming a crisp checkmark per corner)
                const kIdx = i - 8;
                const corner = kIdx >> 1;
                const leg = kIdx & 1;
                const sx = (corner === 0 || corner === 3) ? -1 : 1;
                const sz = (corner < 2) ? -1 : 1;
                const px = cx + sx * halfS * 0.88 + (leg ? sx * 0.08 : 0);
                const pz = cz + sz * halfS * 0.88;
                const py = 1.15 + 0.14 * Math.sin(t * 4.2 + corner) + 0.35 * beats.aftermath;
                d.checks.setInstance(
                  i,
                  px, py, pz,
                  0, corner * HALF_PI + (leg ? 0.55 : -0.65), leg ? 0.48 : -0.52,
                  (leg ? 0.36 : 0.20) * env, 0.075 * env, 0.075 * env,
                  PAL.w.core,
                  PAL.w.hdr,
                );
              }
            }
          }

          // 4 taut compliance taunt tether strips (linking taunted enemy heads or cage corners to Brick's chest)
          const tetherVis = t < 1.15;
          const tetherOp = tetherVis ? clamp01(beats.climax + beats.sustain * 0.82) * (1.0 - smoothstep(0.92, 1.15, t)) : 0;
          if (sid) k.socketPos(sid, 'chest', _v0);
          else _v0.set(cx, 0.92, cz);

          const halfS = sideLen * 0.5;
          const seedTick = Math.floor(t * 24) + 11;
          _lOpts.cameraPos = ctx.cameraPos;
          _lOpts.jitter = 0.045;
          _lOpts.widthStart = 0.10;
          _lOpts.widthEnd = 0.065;
          _lOpts.archY = 0.08;

          for (let ti = 0; ti < 4; ti += 1) {
            const strip = ti === 0 ? d.t0 : ti === 1 ? d.t1 : ti === 2 ? d.t2 : d.t3;
            if (!strip) continue;
            if (!tetherVis || tetherOp <= 0.01) {
              strip.setVisible(false);
              continue;
            }
            if (tids && tids[ti] != null && k.ent(tids[ti])) {
              k.socketPos(tids[ti], 'head', _v1);
            } else {
              const sx = (ti === 0 || ti === 3) ? -1 : 1;
              const sz = (ti < 2) ? -1 : 1;
              _v1.set(cx + sx * halfS, 1.05, cz + sz * halfS);
            }
            _lOpts.seed = seedTick + ti * 31;
            strip
              .update(_v0, _v1, _lOpts)
              .setOpacity(tetherOp)
              .setHdr(lerp(1.6, PAL.w.hdr, beats.climax))
              .setTime(t);
          }
        },
      });
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // E — Barricade (Architectural Drop, r = 62 px, 6000 ms, Destructible)
  // ───────────────────────────────────────────────────────────────────────────
  e: {
    upgraded: true,
    topology: 'Architectural Drop',

    cast(k, m) {
      if (!m) return false;

      // 1. Barricade End Variant: Concrete rubble crumble on destruction vs clean retraction on timeout
      if (m.k === 'objEnd') {
        const p = fin(m.x) && fin(m.y) ? m : (m.oid ? k.pos(m.oid) : null);
        if (!p) return true;
        const wx = p.x * S;
        const wz = p.y * S;

        if (m.boom) {
          k.lightWorld(wx, 0.72, wz, PAL.e.coreHex, 9, 0.18);
          k.shake(0.07);
          k.spawnEffect({
            dur: 0.50,
            buildupEnd: 0.01,
            telegraphEnd: 0.01,
            holdStart: 0,
            holdEnd: 0.02,
            climaxEnd: 0.10,
            sustainEnd: 0.20,
            hdrPeak: PAL.e.hdr,
            onInit(ctx) {
              ctx.data.dust = ctx.mesh('smoke', 'plane', {
                shadow: PAL.e.dark,
                lit: '#7C8EA8',
                softRange: 0.85,
                additive: false,
              });
              // 14 seeded concrete rubble chunks
              ctx.burstInstanced('debris', {
                origin: { x: wx, y: 0.35, z: wz },
                count: 14,
                delay: 0.01,
                life: 0.48,
                speedMin: 2.0,
                speedMax: 5.4,
                upMin: 1.8,
                upMax: 4.5,
                gravity: 11.0,
                scaleMin: 0.20,
                scaleMax: 0.38,
                colorA: PAL.e.mid,
                colorB: PAL.e.dark,
                hdr: 1.25,
              });
              // Amber beacon spark-out
              ctx.burstInstanced('glint', {
                origin: { x: wx, y: 0.78, z: wz },
                count: 10,
                delay: 0.01,
                life: 0.34,
                speedMin: 1.8,
                speedMax: 4.6,
                upMin: 1.2,
                upMax: 3.2,
                gravity: 4.0,
                scaleMin: 0.16,
                scaleMax: 0.28,
                colorA: PAL.e.core,
                colorB: '#FFF5B8',
                hdr: PAL.e.hdr,
              });
            },
            onUpdate(t, _dt, beats, ctx) {
              const dust = ctx.data.dust;
              if (!dust) return;
              const s = lerp(0.85, 2.55, easeOutQuad(remap(t, 0, 0.45)));
              dust
                .setPos(wx, 0.18, wz)
                .setRot(-HALF_PI, 0, t * 0.4)
                .setScale(s, s, 1.0)
                .setOpacity(0.72 * (1.0 - smoothstep(0.18, 0.50, t)))
                .setDissolve(beats.aftermath)
                .setTime(t);
            },
          });
        } else {
          // Clean hydraulic clamp retraction into floor seam (zero explosion noise)
          k.spawnEffect({
            dur: 0.45,
            buildupEnd: 0.05,
            telegraphEnd: 0.05,
            holdStart: 0.05,
            holdEnd: 0.08,
            climaxEnd: 0.15,
            sustainEnd: 0.25,
            hdrPeak: 1.4,
            onInit(ctx) {
              ctx.data.seam = ctx.mesh('sigil', 'plane', {
                style: 5,
                primary: PAL.e.mid,
                secondary: PAL.e.dark,
                core: PAL.e.core,
                spinDir: 0.0,
                additive: true,
              });
              ctx.data.clamp = ctx.mesh('solid', 'cageFrame', {
                dark: PAL.e.dark,
                mid: PAL.e.mid,
                core: PAL.e.core,
                hdrBoost: 1.35,
                additive: false,
              });
            },
            onUpdate(t, _dt, beats, ctx) {
              const u = clamp01(t / 0.45);
              const shrink = 1.0 - easeInQuad(u);
              if (ctx.data.seam) {
                ctx.data.seam
                  .setPos(wx, 0.055, wz)
                  .setRot(-HALF_PI, 0, 0)
                  .setScale(1.35 * (0.4 + 0.6 * shrink), 1.35 * (0.4 + 0.6 * shrink), 1.0)
                  .setOpacity(0.75 * shrink)
                  .setTime(t);
              }
              if (ctx.data.clamp) {
                ctx.data.clamp
                  .setPos(wx, 0.02, wz)
                  .setScale(1.05 * shrink, Math.max(0.04, 0.72 * shrink), 1.05 * shrink)
                  .setOpacity(0.85 * shrink)
                  .setDissolve(beats.aftermath)
                  .setTime(t);
              }
            },
          });
        }
        return true;
      }

      // 2. Placement Drop Choreography — 65ms laser ping -> 55ms shadow lock hold -> Vertical Sawhorse Slam
      const sid = m.sid;
      const pTarget = k.at(m);
      const tx = pTarget.x * S;
      const tz = pTarget.y * S;
      const R = (m.r || 62) * S;

      k.socketPos(sid, 'weapon_tip', _v0);
      const sx = _v0.x;
      const sy = _v0.y;
      const sz = _v0.z;
      const dx = tx - sx;
      const dz = tz - sz;
      const yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : 0;

      k.recoil(sid, 'e', -0.25);
      k.pulseRim(sid, PAL.e.midHex, 1.0, 0.22);

      // Authoritative 62 px drop footprint telegraph
      if (k.telegraph && typeof k.telegraph.tele === 'function') {
        k.telegraph.tele({
          x: pTarget.x,
          y: pTarget.y,
          mode: 0,
          a: R,
          ext: R * 1.12,
          color: PAL.e.midHex,
          delay: 0.15,
        });
      }

      k.spawnEffect({
        dur: 1.20,
        buildupEnd: 0.065,
        telegraphEnd: 0.095,
        holdStart: 0.095,
        holdEnd: 0.150,
        climaxEnd: 0.25,
        sustainEnd: 0.82,
        hdrPeak: PAL.e.hdr,
        onInit(ctx) {
          const d = ctx.data;
          d.firedSlam = false;
          // Beat 1: Steel-blue placement laser ping from weapon_tip to target floor
          d.laser = ctx.mesh('beam', 'beam', {
            dark: PAL.e.dark,
            mid: PAL.e.mid,
            core: PAL.e.core,
            scrollSpeed: 7.5,
            hdrBoost: 1.9,
            additive: true,
          });
          // Beat 2 + 3a: 62 px floor anchor reticle tightening during 55 ms drop shadow lock
          d.pad = ctx.mesh('sigil', 'plane', {
            style: 5,
            primary: PAL.e.mid,
            secondary: PAL.e.dark,
            core: PAL.e.core,
            spinDir: 0.0,
            additive: true,
          });
          // Beat 3b + 4: Heavy concrete plinth & steel traffic sawhorse bollard dropping vertically
          d.plinth = ctx.mesh('solid', 'dropMonolith', {
            dark: PAL.e.dark,
            mid: PAL.e.mid,
            core: PAL.e.core,
            hdrBoost: PAL.e.hdr,
            fresnelPower: 2.1,
            contactWidth: 0.55,
            additive: false,
          });
          d.crossbar = ctx.mesh('solid', 'box', {
            dark: PAL.e.dark,
            mid: PAL.e.core,
            core: '#FFF5B8',
            hdrBoost: 2.2,
            fresnelPower: 2.0,
            additive: false,
          });
          // Depth-softened radial dust ring on slam
          d.dustRing = ctx.mesh('smoke', 'polarRing', {
            shadow: PAL.e.dark,
            lit: '#8496B0',
            softRange: 0.85,
            additive: false,
          });
          // 4 corner anchor bolts + 2 twin top amber beacon domes (6 custom instances)
          d.hw = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: 6,
            life: 1.20,
            colorA: PAL.e.core,
            colorB: PAL.e.mid,
            hdr: PAL.e.hdr,
          });
          // Slam gravel & caution chips
          ctx.burstInstanced('debris', {
            origin: { x: tx, y: 0.10, z: tz },
            count: 8,
            delay: 0.15,
            life: 0.44,
            speedMin: 1.6,
            speedMax: 3.8,
            upMin: 1.2,
            upMax: 3.0,
            gravity: 9.8,
            scaleMin: 0.12,
            scaleMax: 0.22,
            colorA: PAL.e.core,
            colorB: PAL.e.dark,
            hdr: 1.7,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const d = ctx.data;
          if (t < 0.10) d.firedSlam = false;

          // Beat 1: Placement laser ping (0..150 ms)
          if (d.laser) {
            const laserAlive = t < 0.19;
            if (sid) k.socketPos(sid, 'weapon_tip', _v0);
            else _v0.set(sx, sy, sz);
            const lx = tx - _v0.x;
            const ly = 0.08 - _v0.y;
            const lz = tz - _v0.z;
            const lDist = Math.max(0.1, Math.hypot(lx, ly, lz));
            d.laser.mesh.position.set(_v0.x, _v0.y, _v0.z);
            d.laser.mesh.lookAt(tx, 0.08, tz);
            d.laser
              .setVisible(laserAlive)
              .setScale(0.32, 0.32, lDist)
              .setProgress(easeOutQuad(remap(t, 0, 0.065)))
              .setOpacity(laserAlive ? 0.85 * (1.0 - smoothstep(0.095, 0.19, t)) : 0)
              .setDissolve(smoothstep(0.095, 0.19, t))
              .setTime(t);
          }

          // Beat 2 & 3a: Drop shadow lock footprint tightening 12% during 55ms hold
          if (d.pad) {
            const tighten = 1.0 - 0.12 * beats.holdDip;
            const padDia = R * 2.15 * tighten;
            d.pad
              .setPos(tx, 0.055, tz)
              .setRot(-HALF_PI, 0, yaw)
              .setScale(padDia, padDia, 1.0)
              .setOpacity(clamp01(beats.anticipation + beats.telegraph + beats.climax * 0.9 + beats.sustain * 0.4) * (1.0 - beats.aftermath))
              .setTime(t);
          }

          // One-shot slam climax at t = 150 ms
          if (!d.firedSlam && t >= 0.15) {
            d.firedSlam = true;
            k.lightWorld(tx, 0.92, tz, PAL.e.coreHex, 8, 0.18);
            k.shake(0.06);
            k.bloomPulse(0.42, 0.12);
          }

          // Vertical sawhorse bollard drop: pauses overhead at y=1.65 during 55ms hold, slams to y=0 via easeOutExpo
          let dropY = 3.2;
          if (t < 0.095) {
            dropY = lerp(3.4, 1.65, easeOutQuad(remap(t, 0, 0.095)));
          } else if (t < 0.150) {
            dropY = 1.65 + 0.08 * beats.holdDip;
          } else {
            dropY = lerp(1.65, 0.0, easeOutExpo(remap(t, 0.150, 0.225)));
          }
          const squash = t >= 0.150 && t < 0.28 ? (1.0 + 0.16 * Math.sin(remap(t, 0.15, 0.28) * PI)) : 1.0;
          const solidOp = smoothstep(0.03, 0.09, t) * (1.0 - beats.aftermath);
          const hdrDrop = t < 0.15 ? lerp(1.1, 0.45, beats.holdDip) : beats.hdrMul;

          if (d.plinth) {
            d.plinth
              .setPos(tx, dropY, tz)
              .setRot(0, yaw, 0)
              .setScale(1.18 * squash, 0.56 / squash, 0.82 * squash)
              .setOpacity(solidOp)
              .setDissolve(beats.aftermath)
              .setHdr(hdrDrop)
              .setTime(t);
          }
          if (d.crossbar) {
            d.crossbar
              .setPos(tx, dropY + 0.78 / squash, tz)
              .setRot(0, yaw, 0)
              .setScale(1.24 * squash, 0.22, 0.24)
              .setOpacity(solidOp)
              .setDissolve(beats.aftermath)
              .setHdr(hdrDrop)
              .setTime(t);
          }

          // 4 floor anchor bolts + 2 top amber flashing beacon strobes (1.2 Hz pulse, 2.4x HDR)
          if (d.hw) {
            const cosY = Math.cos(yaw);
            const sinY = Math.sin(yaw);
            const boltOp = smoothstep(0.04, 0.11, t) * (1.0 - beats.aftermath);
            for (let i = 0; i < 4; i += 1) {
              const bx = ((i & 1) ? 0.54 : -0.54);
              const bz = ((i >> 1) ? 0.46 : -0.46);
              const wxB = tx + bx * cosY + bz * sinY;
              const wzB = tz - bx * sinY + bz * cosY;
              d.hw.setInstance(
                i,
                wxB, 0.07, wzB,
                0, yaw, 0,
                0.14 * boltOp, 0.14 * boltOp, 0.14 * boltOp,
                PAL.e.mid,
                1.3,
              );
            }
            // Twin amber beacons atop the sawhorse crossbar
            const blink = 0.55 + 0.45 * Math.sin((t - 0.15) * TAU * 1.2);
            const beaconHdr = t >= 0.15 ? lerp(1.35, PAL.e.hdr, Math.max(beats.climax, blink)) : 0.6;
            for (let b = 0; b < 2; b += 1) {
              const lx = b === 0 ? -0.46 : 0.46;
              const wxL = tx + lx * cosY;
              const wzL = tz - lx * sinY;
              const bs = (0.17 + 0.06 * beats.climax) * solidOp;
              d.hw.setInstance(
                4 + b,
                wxL, dropY + 0.98 / squash, wzL,
                0, yaw, 0,
                bs, bs * 1.15, bs,
                PAL.e.core,
                beaconHdr,
              );
            }
          }

          // Radial soft-smoke dust ring on slam
          if (d.dustRing) {
            const dustVis = t >= 0.15;
            const dU = easeOutQuad(remap(t, 0.15, 0.65));
            const rDust = lerp(R * 0.75, R * 2.35, dU);
            d.dustRing
              .setVisible(dustVis)
              .setPos(tx, 0.12, tz)
              .setScale(rDust, 1.0, rDust)
              .setOpacity(dustVis ? 0.78 * (1.0 - smoothstep(0.28, 0.72, t)) : 0)
              .setDissolve(smoothstep(0.25, 0.72, t))
              .setTime(t);
          }
        },
      });
      return true;
    },

    land(k, m, x, y) {
      // Fallback if invoked directly via land()
      if (!m) return;
      this.cast(k, { ...m, x, y });
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // R — Building Lockdown (Architectural Drop, r = 390 px, delay = 250 ms)
  // ───────────────────────────────────────────────────────────────────────────
  r: {
    upgraded: true,
    topology: 'Architectural Drop',

    cast(k, m) {
      if (!m) return false;

      // 1. Knockback / Wall-Stun impact variant from lockdown radial blast
      if (m.k === 'knock') {
        return handleKnockFx(k, m, PAL.r);
      }

      // 2. Circle cast (r = 390 px, delay = 250 ms) -> Beat 1 + Beat 2 + Beat 3a (95ms siren breath-in hold)
      // Return FALSE so router.js preserves authoritative telegraph.js + calls land() at t = 250 ms!
      const sid = m.sid;
      const p = fin(m.x) && fin(m.y) ? m : k.me(m);
      const cx = p.x * S;
      const cz = p.y * S;
      const R = (m.r || 390) * S;
      const delaySec = Math.max(0.20, (m.delay || 250) / 1000);
      const holdStart = Math.max(0.08, delaySec - 0.095);

      k.recoil(sid, 'r', -0.55);
      k.pulseRim(sid, PAL.r.midHex, 1.8, 0.32);

      k.spawnEffect({
        dur: delaySec + 0.04,
        buildupEnd: 0.10,
        telegraphEnd: holdStart,
        holdStart,
        holdEnd: delaySec,
        climaxEnd: delaySec + 0.04,
        sustainEnd: delaySec + 0.04,
        hdrPeak: 2.5,
        onInit(ctx) {
          const d = ctx.data;
          // Colossal overhead steel blast-door alarm bell descending from y = 4.2 to y = 0.6
          d.bell = ctx.mesh('solid', 'dropMonolith', {
            dark: PAL.r.dark,
            mid: PAL.r.mid,
            core: PAL.r.core,
            hdrBoost: 1.9,
            fresnelPower: 2.0,
            additive: false,
          });
          // Caution collar rib encircling the descending bell housing
          d.collar = ctx.mesh('solid', 'polarRing', {
            dark: PAL.r.dark,
            mid: PAL.r.mid,
            core: PAL.r.core,
            hdrBoost: 2.1,
            fresnelPower: 1.8,
            additive: false,
          });
          // Low-alpha interlocking blast-shutter perimeter sigil at exact 390 px radius
          d.dial = ctx.mesh('sigil', 'plane', {
            style: 1,
            primary: PAL.r.mid,
            secondary: PAL.r.dark,
            core: PAL.r.core,
            spinDir: 0.55,
            additive: true,
          });
          // 8 interlocking steel blast-shutter teeth closing inward along exact 390 px perimeter
          d.teeth = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: 8,
            life: delaySec + 0.04,
            colorA: PAL.r.dark,
            colorB: PAL.r.mid,
            hdr: 1.55,
          });
          // Inward acoustic suction rings pulling into the overhead bell
          ctx.swarmInstanced('glint', {
            mode: 'suction',
            origin: { x: cx, y: 0.45, z: cz },
            count: 20,
            radius: R * 0.94,
            height: 1.65,
            speed: 3.1,
            life: delaySec,
            scaleMin: 0.14,
            scaleMax: 0.26,
            colorA: PAL.r.mid,
            colorB: PAL.r.core,
            hdr: 2.0,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const d = ctx.data;
          const descU = easeOutQuad(remap(t, 0, holdStart));
          // Pauses at y = 0.60 during the 95 ms siren breath-in hold dip
          const bellY = t < holdStart ? lerp(4.2, 0.60, descU) : 0.60 + 0.08 * beats.holdDip;
          const contract = 1.0 - 0.06 * beats.holdDip;
          const op = smoothstep(0, 0.05, t) * (1.0 - smoothstep(delaySec, delaySec + 0.04, t));
          const hdrPre = lerp(1.5, 0.5, beats.holdDip);

          if (d.bell) {
            d.bell
              .setPos(cx, bellY, cz)
              .setRot(0, t * 0.6, 0)
              .setScale(2.15 * contract, 1.45, 2.15 * contract)
              .setOpacity(0.92 * op)
              .setHdr(hdrPre)
              .setTime(t);
          }
          if (d.collar) {
            d.collar
              .setPos(cx, bellY + 0.32, cz)
              .setRot(0, -t * 1.4, 0)
              .setScale(2.35 * contract, 1.0, 2.35 * contract)
              .setOpacity(0.88 * op)
              .setHdr(hdrPre * 1.15)
              .setTime(t);
          }
          if (d.dial) {
            d.dial
              .setPos(cx, 0.06, cz)
              .setRot(-HALF_PI, 0, 0)
              .setScale(R * 2.0 * contract, R * 2.0 * contract, 1.0)
              .setOpacity((0.36 + 0.28 * descU) * op)
              .setTime(t);
          }
          if (d.teeth) {
            const rad = R * (1.0 - 0.08 * beats.holdDip);
            const sEnv = smoothstep(0, 0.07, t) * op;
            for (let i = 0; i < 8; i += 1) {
              const ang = (i / 8) * TAU + 0.2 * descU;
              const tx = cx + Math.cos(ang) * rad;
              const tz = cz + Math.sin(ang) * rad;
              d.teeth.setInstance(
                i,
                tx, 0.22, tz,
                0, -ang, 0,
                0.72 * sEnv, 0.34 * sEnv, 0.28 * sEnv,
                (i & 1) ? PAL.r.mid : PAL.r.dark,
                (i & 1) ? 1.55 : 0.95,
              );
            }
          }
        },
      });
      return false;
    },

    land(k, m, x, y) {
      const cx = x * S;
      const cz = y * S;
      const R = ((m && m.r) || 390) * S;

      // Beat 3b: 2-frame #FFFFFF (3.0x) / #FFD23F amber security strobe + radial blast-shutter detonation
      k.bloomPulse(0.55, 0.24);
      k.lightWorld(cx, 1.85, cz, PAL.r.coreHex, 22, 0.38);
      k.shake(0.24);
      triggerPost(k, cx, 0.75, cz, 0.48, PAL.r.mid, PAL.r.core, 1.05, 0.40, 0.65, 0.28, 0.018, 0.88, 0.068, 0, 0);

      // Beat 4 (250-900 ms concentric 3D steel shutter baffles + pressure dust) + Beat 5 (950 ms cooling aftermath)
      k.spawnEffect({
        dur: 1.60,
        buildupEnd: 0.01,
        telegraphEnd: 0.01,
        holdStart: 0.0,
        holdEnd: 0.02,
        climaxEnd: 0.14,
        sustainEnd: 0.65,
        hdrPeak: PAL.r.hdr,
        onInit(ctx) {
          const d = ctx.data;
          // Slammed overhead blast-door bell housing dissolving upward in Beat 5
          d.bell = ctx.mesh('solid', 'dropMonolith', {
            dark: PAL.r.dark,
            mid: PAL.r.mid,
            core: PAL.r.core,
            hdrBoost: PAL.r.hdr,
            fresnelPower: 1.8,
            contactWidth: 0.7,
            additive: false,
          });
          // 2-phase curl-flowmap radial shockwave blast-collar across exact 390 px radius
          d.blastWave = ctx.mesh('vortex', 'polarRing', {
            outer: PAL.r.dark,
            mid: PAL.r.mid,
            inner: '#FFE885',
            hot: PAL.r.core,
            swirlTwist: 0.32,
            spinSpeed: 0.55,
            radialSpeed: 1.9,
            flowStrength: 0.18,
            hdrBoost: 2.6,
            additive: false,
          });
          // Depth-softened pressure dust rolling outward across 390 px
          d.dust = ctx.mesh('smoke', 'polarRing', {
            shadow: PAL.r.dark,
            lit: '#C9B472',
            softRange: 0.92,
            additive: false,
          });
          // Cracked steel floor plate lockdown dial fading back into clean office tiles
          d.cracks = ctx.mesh('sigil', 'plane', {
            style: 1,
            primary: PAL.r.mid,
            secondary: PAL.r.dark,
            core: PAL.r.core,
            spinDir: 0.0,
            additive: true,
          });
          // 16 segmented concentric 3D steel shutter baffles (inner 8 + outer 8 louvered armor ribs)
          d.baffles = ctx.swarmInstanced('box', {
            mode: 'custom',
            count: 16,
            life: 1.56,
            colorA: PAL.r.dark,
            colorB: PAL.r.mid,
            hdr: 2.1,
          });
          // 24 seeded ringing-alarm dust sparks drifting & dying across 950ms aftermath
          ctx.burstInstanced('glint', {
            origin: { x: cx, y: 0.45, z: cz },
            spreadRadius: R * 0.42,
            count: 24,
            delay: 0.01,
            life: 1.38,
            speedMin: 3.0,
            speedMax: 8.4,
            upMin: 1.5,
            upMax: 4.6,
            drag: 2.3,
            gravity: 3.4,
            scaleMin: 0.18,
            scaleMax: 0.36,
            colorA: PAL.r.core,
            colorB: PAL.r.mid,
            hdr: 2.8,
          });
          // Cracked floor plate rubble chips
          ctx.burstInstanced('debris', {
            origin: { x: cx, y: 0.18, z: cz },
            spreadRadius: R * 0.55,
            count: 14,
            delay: 0.02,
            life: 1.15,
            speedMin: 2.6,
            speedMax: 7.0,
            upMin: 2.2,
            upMax: 5.4,
            gravity: 11.2,
            scaleMin: 0.18,
            scaleMax: 0.34,
            colorA: PAL.r.mid,
            colorB: PAL.r.dark,
            hdr: 1.4,
          });
        },
        onUpdate(t, _dt, beats, ctx) {
          const d = ctx.data;
          const slamU = easeOutExpo(remap(t, 0, 0.055));
          const waveU = easeOutExpo(remap(t, 0, 0.38));
          const dustU = easeOutQuad(remap(t, 0.02, 0.85));
          // 2-frame amber-white security strobe pulse during climax
          const strobe = t < 0.09 ? (0.65 + 0.35 * Math.sin(t * 140.0)) : 0.0;

          if (d.bell) {
            const bellY = lerp(0.60, 0.0, slamU) + 1.15 * beats.aftermath;
            const bellScl = lerp(2.2, 2.55, slamU);
            d.bell
              .setPos(cx, bellY, cz)
              .setScale(bellScl, lerp(1.55, 1.15, slamU), bellScl)
              .setOpacity(clamp01(beats.climax * 1.2 + beats.sustain * 0.92))
              .setDissolve(beats.aftermath)
              .setHdr(lerp(beats.hdrMul, PAL.r.hdr, strobe))
              .setTime(t);
          }

          if (d.blastWave) {
            const rW = lerp(R * 0.25, R * 1.02, waveU);
            d.blastWave
              .setPos(cx, 0.09, cz)
              .setScale(rW, 1.35, rW)
              .setOpacity(clamp01(beats.climax * 1.2 + beats.sustain * 0.85))
              .setDissolve(beats.aftermath)
              .setHdr(lerp(2.4, PAL.r.hdr, beats.climax))
              .setTime(t);
          }

          if (d.dust) {
            const rD = lerp(R * 0.32, R * 1.08, dustU);
            d.dust
              .setPos(cx, 0.16, cz)
              .setScale(rD, 1.0, rD)
              .setOpacity(0.75 * smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.45, 1.45, t)))
              .setDissolve(smoothstep(0.42, 1.50, t))
              .setTime(t);
          }

          if (d.cracks) {
            d.cracks
              .setPos(cx, 0.06, cz)
              .setRot(-HALF_PI, 0, 0)
              .setScale(R * 2.0, R * 2.0, 1.0)
              .setOpacity(clamp01(beats.climax * 1.15 + beats.sustain * 0.58) * (1.0 - beats.aftermath))
              .setTime(t);
          }

          // Concentric 3D segmented steel shutter ribs punching outward across exact 390 px radius
          if (d.baffles) {
            const env = 1.0 - beats.aftermath;
            for (let i = 0; i < 16; i += 1) {
              const outer = i >= 8;
              const idx = i & 7;
              const ang = (idx / 8) * TAU + (outer ? PI / 8 : 0);
              const targetR = outer ? R * 0.96 : R * 0.56;
              const rad = lerp(R * 0.22, targetR, waveU);
              const bx = cx + Math.cos(ang) * rad;
              const bz = cz + Math.sin(ang) * rad;
              const h = (outer ? 0.95 : 0.72) * lerp(1.25, 0.65, waveU) * env;
              const w = (outer ? 1.15 : 0.82) * env;
              const tilt = outer ? 0.24 : 0.16;
              const isHot = (idx & 1) === 0 || strobe > 0.5;
              d.baffles.setInstance(
                i,
                bx, Math.max(0.05, h * 0.45), bz,
                0, -ang, -tilt,
                0.22 * env, Math.max(0.04, h), w,
                isHot ? PAL.r.mid : PAL.r.dark,
                isHot ? lerp(1.5, PAL.r.hdr, Math.max(beats.climax, strobe)) : 0.9,
              );
            }
          }
        },
      });
    },
  },
};

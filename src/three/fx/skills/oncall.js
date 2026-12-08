/**
 * Champion AAA 3D VFX Module: Pager (`oncall`) — the On-Call SRE.
 *
 * Locked Topologies & 3-Value HDR Palettes (bloom strictly on hot cores > 1.05):
 *  - AA (Basic Attack)  : Angular Cone              | #2B1218 / #FF5252 / #FFE6E6 (2.1x)
 *  - Q  (Ping)          : Stepped Fractal Arcs      | #330D14 / #FF5252 / #FFFFFF (2.7x / 3.0x Paged)
 *  - W  (Page Everyone) : Linear Rail               | #3B1E08 / #FFAD33 / #FFF0E0 (2.6x)
 *  - E  (Postmortem)    : Fault-Line Rupture        | #2E1418 / #FFFFFF / #FF6E6E (2.8x)
 *  - R  (Rollback)      : Gravitational Singularity | #380814 / #FF1F44 / #FFF3B8 (3.2x)
 *
 * Plain JavaScript ES module (Three.js r160), deterministic scrubbable evaluateAt(t)
 * timelines via VfxPool, zero Math.random(), zero per-frame heap allocations, and
 * WebGL2 DepthTexture soft contact seams.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  easeOutQuad,
  lerp,
  pulseEnvelope,
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const PI = Math.PI;
const TAU = PI * 2;
const HALF_PI = PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark <= 0.35 / Mid <= 0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#2B1218',
    mid: '#FF5252',
    hot: '#FFE6E6',
    hexDark: 0x2b1218,
    hexMid: 0xff5252,
    hexHot: 0xffe6e6,
    hdr: 2.1,
  },
  q: {
    dark: '#330D14',
    mid: '#FF5252',
    hot: '#FFFFFF',
    hexDark: 0x330d14,
    hexMid: 0xff5252,
    hexHot: 0xffffff,
    hdr: 2.7,
    hdrPaged: 3.0,
  },
  w: {
    dark: '#3B1E08',
    mid: '#FFAD33',
    hot: '#FFF0E0',
    alert: '#FF5252',
    hexDark: 0x3b1e08,
    hexMid: 0xffad33,
    hexHot: 0xfff0e0,
    hexAlert: 0xff5252,
    hdr: 2.6,
  },
  e: {
    dark: '#2E1418',
    mid: '#FFFFFF',
    hot: '#FF6E6E',
    fear: '#C84BFF',
    hexDark: 0x2e1418,
    hexMid: 0xffffff,
    hexHot: 0xff6e6e,
    hexFear: 0xc84bff,
    hdr: 2.8,
  },
  r: {
    dark: '#380814',
    mid: '#FF1F44',
    hot: '#FFF3B8',
    heal: '#5CE6A0',
    hexDark: 0x380814,
    hexMid: 0xff1f44,
    hexHot: 0xfff3b8,
    hexHeal: 0x5ce6a0,
    hdr: 3.2,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Buffers & Bounded State Maps
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _vTrail = new THREE.Vector3();

const _orig = { x: 0, y: 0, z: 0 };
const _lOpts = {
  seed: 1,
  jitter: 0.36,
  widthStart: 0.14,
  widthEnd: 0.08,
  archY: 0.35,
};

const _impOpts = {
  worldPos: _vPost,
  dur: 0.30,
  washA: '#FF5252',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.28,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.05,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

const MAX_TRACKED = 16;
const activePaged = new Map();
const recentPagedDetonations = new Map();
const recentECasts = new Map();

function trimMap(map) {
  if (map.size <= MAX_TRACKED) return;
  const firstKey = map.keys().next().value;
  if (firstKey !== undefined) map.delete(firstKey);
}

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function setOrig(x, y, z) {
  _orig.x = x;
  _orig.y = y;
  _orig.z = z;
  return _orig;
}

function setLOpts(seed, jitter, widthStart, widthEnd, archY) {
  _lOpts.seed = seed | 0;
  _lOpts.jitter = jitter;
  _lOpts.widthStart = widthStart;
  _lOpts.widthEnd = widthEnd;
  _lOpts.archY = archY;
  return _lOpts;
}

function resetImpOpts(wx, wy, wz, dur) {
  _vPost.set(wx, wy, wz);
  _impOpts.worldPos = _vPost;
  _impOpts.dur = dur !== undefined ? dur : 0.28;
  _impOpts.washA = PAL.q.mid;
  _impOpts.washB = PAL.q.hot;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.28;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.05;
  _impOpts.impactMode = 0;
  _impOpts.impactAngle = 0;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

function hash01(seed, idx) {
  let s = ((seed | 0) ^ Math.imul((idx + 1) | 0, 374761393)) | 0;
  s = Math.imul(s ^ (s >>> 13), 1274126177) | 0;
  return (((s ^ (s >>> 16)) >>> 0) % 1000000) / 1000000;
}

function hasBuffToken(buffs, token) {
  if (!buffs) return false;
  const s = String(buffs);
  return (
    s === token ||
    s.startsWith(token + ',') ||
    s.endsWith(',' + token) ||
    s.includes(',' + token + ',') ||
    s.includes(':' + token) ||
    s.includes(token + ':')
  );
}

function hasPagedTag(k, id) {
  if (id == null) return false;
  const tags = typeof k.kitTags === 'function' ? k.kitTags(id) : null;
  if (tags && (tags.paged || tags.mark === 'paged')) return true;
  const e = typeof k.ent === 'function' ? k.ent(id) : null;
  return !!(e && hasBuffToken(e.buffs, 'paged'));
}

function isNonChampUnit(ent) {
  if (!ent) return false;
  if (ent.champ) return false;
  return !!(ent.kind || ent.isMinion || ent.isMonster);
}

/**
 * Deterministically populates a dynamic ribbon trail along an arched rewind path
 * from (x0, y0, z0) toward (x1, y1, z1) over [startU .. endU] so rewind tapes
 * remain 100% accurate under evaluateAt(t) timeline scrubbing.
 */
function populateRewindTape(trail, x0, y0, z0, x1, y1, z1, startU, endU, archY, width, steps, camPos) {
  if (!trail) return;
  const sU = clamp01(startU);
  const eU = clamp01(endU);
  if (eU - sU < 0.015) {
    trail.setVisible(false);
    return;
  }
  const nSteps = Math.max(4, steps);
  for (let i = 0; i <= nSteps; i += 1) {
    const frac = i / nSteps;
    const u = lerp(sU, eU, frac);
    const px = lerp(x0, x1, u);
    const py = lerp(y0, y1, u) + Math.sin(u * PI) * archY;
    const pz = lerp(z0, z1, u);
    _vTrail.set(px, py, pz);
    if (i === 0) trail.reset(_vTrail);
    else trail.push(_vTrail, camPos, width);
  }
  trail.setVisible(true);
}

// ---------------------------------------------------------------------------
// Shared Paged Alert-Beacon (W Mark, 6000 ms) & Escalated Q Detonation
// ---------------------------------------------------------------------------
function spawnPagedBeacon(k, vid, wxFallback, wzFallback) {
  if (vid != null) {
    const prev = activePaged.get(vid);
    if (prev && prev.handle && prev.handle.isAlive()) {
      prev.handle.stop();
    }
    activePaged.delete(vid);
  }

  const dur = 6.0;
  let handleRef = null;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.05,
    holdEnd: 0.10,
    climaxEnd: 0.22,
    sustainEnd: 5.55,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = vid;
      d.wx = wxFallback;
      d.wy = 2.05;
      d.wz = wzFallback;

      // Hovering 3D pulsing SEV-1 Paged alert-beacon prism 0.55u above head
      d.prism = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.w.dark,
        mid: PAL.w.alert,
        core: PAL.w.hot,
        fresnelPower: 1.85,
        hdrBoost: 1.9,
        additive: false,
      });

      // Alert-bracket radar reticle framing the beacon
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -2.2,
        primary: PAL.w.alert,
        secondary: PAL.w.mid,
        core: PAL.w.hot,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const e = d.vid != null ? k.ent(d.vid) : null;
      if (e && e.dead) {
        if (d.prism) d.prism.setVisible(false);
        if (d.reticle) d.reticle.setVisible(false);
        return;
      }
      if (d.vid != null && e) {
        k.socketPos(d.vid, 'head', _v0);
        d.wx = _v0.x;
        d.wy = _v0.y + 0.55;
        d.wz = _v0.z;
      }

      const popIn = easeOutBack(clamp01(t / 0.16));
      const fadeOut = 1.0 - beats.aftermath;
      const strobe = 0.5 + 0.5 * Math.sin(t * 16.5);
      const bob = Math.sin(t * 5.2) * 0.05;
      const px = d.wx;
      const py = d.wy + bob;
      const pz = d.wz;

      if (d.prism) {
        const s = (0.24 + 0.04 * strobe) * popIn * (0.4 + 0.6 * fadeOut);
        d.prism
          .setVisible(fadeOut > 0.01)
          .setPos(px, py, pz)
          .setRot(0.35, t * 3.4, 0.25)
          .setScale(s * 0.85, s * 1.45, s * 0.85)
          .setOpacity(0.95 * fadeOut)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.45, 2.5, strobe))
          .setTime(t);
      }

      if (d.reticle) {
        const rs = (0.68 + 0.14 * strobe) * popIn;
        d.reticle.mesh.position.set(px, py, pz);
        d.reticle.mesh.lookAt(ctx.cameraPos);
        d.reticle
          .setVisible(fadeOut > 0.01)
          .setScale(rs, rs, 1)
          .setOpacity((0.55 + 0.42 * strobe) * fadeOut)
          .setTime(t * 1.6);
      }
    },
    onDispose() {
      if (vid != null) {
        const cur = activePaged.get(vid);
        if (cur && cur.handle === handleRef) {
          activePaged.delete(vid);
        }
      }
    },
  });

  handleRef = handle;
  if (vid != null && handle) {
    activePaged.set(vid, { handle, wx: wxFallback, wz: wzFallback, at: nowMs() });
    trimMap(activePaged);
  }
}

function spawnPagedDetonation(k, vid, hx, hy, hz) {
  k.bloomPulse(0.50, 0.18);
  k.shake(0.10);
  k.lightWorld(hx, hy + 0.45, hz, PAL.q.hexMid, 14.0, 0.28);
  if (vid != null) k.pulseRim(vid, PAL.q.hexHot, 1.85, 0.30);

  resetImpOpts(hx, hy, hz, 0.28);
  _impOpts.washA = PAL.q.mid;
  _impOpts.washB = PAL.q.hot;
  _impOpts.shockwave = 0.20;
  _impOpts.shockDur = 0.28;
  _impOpts.flash = 0.28;
  k.impactPost(_impOpts);

  k.spawnEffect({
    dur: 0.56,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.035,
    climaxEnd: 0.14,
    sustainEnd: 0.32,
    hdrPeak: PAL.q.hdrPaged,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;

      // Imploding -> exploding Paged prism shatter core (3.0x HDR)
      d.core = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.hot,
        fresnelPower: 1.5,
        hdrBoost: PAL.q.hdrPaged,
        additive: true,
      });

      // White-crimson true-damage alert burst sigil
      d.burstSigil = ctx.mesh('sigil', 'plane', {
        style: 3,
        spinDir: 3.2,
        primary: PAL.q.mid,
        secondary: PAL.w.mid,
        core: PAL.q.hot,
        additive: true,
      });

      // 14 seeded crimson-white true-damage shatter shards
      ctx.burstInstanced('shard', {
        origin: setOrig(hx, hy + 0.35, hz),
        count: k.lite ? 8 : 14,
        delay: 0.03,
        life: 0.48,
        drag: 2.4,
        gravity: 7.5,
        speedMin: 2.8,
        speedMax: 6.4,
        upMin: 1.4,
        upMax: 3.8,
        scaleMin: 0.12,
        scaleMax: 0.24,
        aspectX: 0.8,
        aspectY: 1.35,
        aspectZ: 0.45,
        colorA: PAL.q.hot,
        colorB: PAL.q.mid,
        hdr: 2.85,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const pre = t < 0.035;

      if (d.core) {
        if (pre) {
          const u = clamp01(t / 0.035);
          const sc = lerp(0.55, 0.14, easeInQuad(u));
          d.core
            .setVisible(true)
            .setPos(d.hx, d.hy + 0.45, d.hz)
            .setRot(u * 2.0, u * 4.0, 0)
            .setScale(sc)
            .setOpacity(0.95)
            .setDissolve(0)
            .setHdr(1.1)
            .setTime(t);
        } else {
          const u = remap(t, 0.035, 0.38);
          const sc = lerp(0.25, 1.55, easeOutExpo(u));
          const op = (1.0 - smoothstep(0.25, 1.0, u)) * 0.95;
          d.core
            .setVisible(op > 0.01)
            .setPos(d.hx, d.hy + 0.30, d.hz)
            .setRot(t * 5.0, t * 7.0, 0)
            .setScale(sc)
            .setOpacity(op)
            .setDissolve(smoothstep(0.18, 0.95, u))
            .setHdr(lerp(1.7, PAL.q.hdrPaged, beats.climax))
            .setTime(t);
        }
      }

      if (d.burstSigil) {
        const u = remap(t, 0.03, 0.50);
        const sc = lerp(0.55, 2.35, easeOutExpo(u));
        const op = t < 0.03 ? 0 : (1.0 - smoothstep(0.35, 1.0, u));
        d.burstSigil
          .setVisible(op > 0.01)
          .setPos(d.hx, 0.10, d.hz)
          .setRot(-HALF_PI, 0, t * 2.8)
          .setScale(sc, sc, 1)
          .setOpacity(op)
          .setTime(t * 2.2);
      }
    },
  });
}

function consumePagedMark(k, targetId, hx, hy, hz, m) {
  const now = nowMs();
  if (targetId != null) {
    const last = recentPagedDetonations.get(targetId);
    if (last !== undefined && now - last < 160) {
      return false;
    }
  }

  let marked = !!(m && (m.detonate || m.paged));
  if (targetId != null) {
    const rec = activePaged.get(targetId);
    if (rec) {
      marked = true;
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      activePaged.delete(targetId);
    }
    if (!marked && hasPagedTag(k, targetId)) {
      marked = true;
    }
  }

  if (marked) {
    if (targetId != null) {
      recentPagedDetonations.set(targetId, now);
      trimMap(recentPagedDetonations);
    }
    spawnPagedDetonation(k, targetId, hx, hy, hz);
  }
  return marked;
}

// ===========================================================================
// AA — Basic Attack (Melee 140 px / 1.40 u) | Topology: Angular Cone
// Sharp crimson 3-bar stepped Wi-Fi signal swipe from `weapon_tip` pager baton
// ===========================================================================
const atk = {
  upgraded: true,
  topology: 'Angular Cone',

  fire(k, a, fromPos, toPos) {
    const sid = a && a.f;
    k.socketPos(sid, 'weapon_tip', _v0);
    const fx = fin(_v0.x) ? _v0.x : fromPos.x;
    const fy = fin(_v0.y) ? _v0.y : Math.max(0.68, fromPos.y);
    const fz = fin(_v0.z) ? _v0.z : fromPos.z;

    const tx = toPos.x;
    const ty = Math.max(0.58, toPos.y);
    const tz = toPos.z;

    const dx = tx - fx;
    const dz = tz - fz;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 0;
    const dirZ = dist > 1e-4 ? dz / dist : 1;
    const yawZ = Math.atan2(dirX, dirZ);
    const yawX = Math.atan2(dirZ, dirX);
    const reach = 1.40; // Exact 140 px melee reach

    // Beat 1 (0-35 ms): Pager baton draw-back recoil + crimson LED rim pulse
    k.recoil(sid, 'atk', 0.45);
    k.pulseRim(sid, PAL.aa.hexMid, 0.90, 0.14);

    k.spawnEffect({
      dur: 0.24,
      buildupEnd: 0.035,
      telegraphEnd: 0.035,
      holdStart: 0.020,
      holdEnd: 0.035,
      climaxEnd: 0.095,
      sustainEnd: 0.140,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.fx = fx;
        d.fy = fy;
        d.fz = fz;
        d.my = lerp(fy, ty, 0.45);
        d.dirX = dirX;
        d.dirZ = dirZ;
        d.yawZ = yawZ;
        d.yawX = yawX;
        d.reach = reach;

        // Beat 1: Sharp crimson LED glint on weapon_tip during 0-35ms wind-up
        d.ledGlint = ctx.mesh('sigil', 'plane', {
          style: 3,
          spinDir: 4.0,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.hot,
          additive: true,
        });

        // Beat 2-3: Dark #2B1218 chassis backing wedge (60 deg Angular Cone, bloom-off legible)
        d.wedge = ctx.mesh('solid', 'coneWedge', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.hot,
          fresnelPower: 2.5,
          hdrBoost: 1.0,
          additive: false,
          depthWrite: false,
        });

        // 3 discrete concentric stepped Wi-Fi signal-strength bars (2 on lite)
        d.bar1 = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.aa.dark,
          mid: PAL.aa.mid,
          hot: PAL.aa.mid,
          scrollSpeed: 5.5,
          hdrBoost: 1.25,
          additive: true,
        });
        d.bar2 = k.lite ? null : ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.aa.dark,
          mid: PAL.aa.mid,
          hot: PAL.aa.hot,
          scrollSpeed: 6.4,
          hdrBoost: 1.70,
          additive: true,
        });
        // Outer hot signal lip (#FFE6E6 2.1x HDR)
        d.bar3 = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.aa.mid,
          mid: PAL.aa.mid,
          hot: PAL.aa.hot,
          scrollSpeed: 7.4,
          hdrBoost: PAL.aa.hdr,
          additive: true,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const windU = clamp01(t / 0.035);
        const swipeU = easeOutExpo(remap(t, 0.035, 0.140));
        const dissolve = smoothstep(0.125, 0.240, t);
        const fadeOut = 1.0 - smoothstep(0.135, 0.240, t);

        if (d.ledGlint) {
          const op = pulseEnvelope(t, 0.0, 0.016, 0.035, 0.075);
          const sc = lerp(0.16, 0.52, windU);
          d.ledGlint.mesh.position.set(d.fx, d.fy, d.fz);
          d.ledGlint.mesh.lookAt(ctx.cameraPos);
          d.ledGlint
            .setVisible(op > 0.01)
            .setScale(sc, sc, 1)
            .setOpacity(op)
            .setTime(t * 3.0);
        }

        if (d.wedge) {
          const wOp = pulseEnvelope(t, 0.032, 0.055, 0.105, 0.220) * 0.72;
          const sc = d.reach * (0.45 + 0.55 * swipeU);
          d.wedge
            .setVisible(wOp > 0.01)
            .setPos(d.fx, d.my - 0.12, d.fz)
            .setRot(0.06, d.yawZ, 0.14)
            .setScale(sc * 0.92, 0.58, sc)
            .setOpacity(wOp)
            .setDissolve(dissolve)
            .setTime(t);
        }

        // Base arc orientation sweeping cleanly through the 60 deg cone in front of Pager
        const sweepRot = -d.yawX - 1.95 + swipeU * 1.15;

        if (d.bar1) {
          const u1 = easeOutExpo(remap(t, 0.035, 0.115));
          const op1 = pulseEnvelope(t, 0.035, 0.050, 0.115, 0.215) * fadeOut;
          const r1 = d.reach * (0.42 + 0.14 * u1);
          d.bar1
            .setVisible(op1 > 0.01)
            .setPos(d.fx, d.my, d.fz)
            .setRot(0.14, sweepRot, 0.12)
            .setScale(r1, 0.42, r1)
            .setOpacity(op1 * 0.88)
            .setDissolve(dissolve)
            .setHdr(lerp(1.15, 1.55, beats.climax))
            .setTime(t);
        }

        if (d.bar2) {
          const u2 = easeOutExpo(remap(t, 0.047, 0.130));
          const op2 = pulseEnvelope(t, 0.045, 0.062, 0.125, 0.230) * fadeOut;
          const r2 = d.reach * (0.66 + 0.14 * u2);
          d.bar2
            .setVisible(op2 > 0.01)
            .setPos(d.fx, d.my + 0.03, d.fz)
            .setRot(0.10, sweepRot + 0.06, 0.08)
            .setScale(r2, 0.48, r2)
            .setOpacity(op2 * 0.92)
            .setDissolve(dissolve)
            .setHdr(lerp(1.35, 1.85, beats.climax))
            .setTime(t);
        }

        if (d.bar3) {
          const u3 = easeOutExpo(remap(t, 0.056, 0.140));
          const op3 = pulseEnvelope(t, 0.054, 0.072, 0.132, 0.240) * fadeOut;
          const r3 = d.reach * (0.86 + 0.16 * u3);
          d.bar3
            .setVisible(op3 > 0.01)
            .setPos(d.fx, d.my + 0.06, d.fz)
            .setRot(0.06, sweepRot + 0.12, 0.04)
            .setScale(r3, 0.56, r3)
            .setOpacity(op3)
            .setDissolve(dissolve)
            .setHdr(lerp(1.5, PAL.aa.hdr, beats.climax))
            .setTime(t);
        }
      },
    });

    // Miss / Blind path: complete swipe cleanly without impact flash or shard pop
    if (a && a.miss) return false;
    return undefined;
  },

  hit(k, a, hitPos) {
    const tid = a && a.t;
    const hx = hitPos.x;
    const hy = Math.max(0.58, hitPos.y);
    const hz = hitPos.z;

    if (tid != null) k.pulseRim(tid, PAL.aa.hexMid, 0.90, 0.14);
    k.lightWorld(hx, hy + 0.22, hz, PAL.aa.hexMid, 4.2, 0.14);

    k.spawnEffect({
      dur: 0.34,
      buildupEnd: 0.035,
      telegraphEnd: 0.035,
      holdStart: 0.025,
      holdEnd: 0.035,
      climaxEnd: 0.095,
      sustainEnd: 0.175,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx;
        d.hy = hy;
        d.hz = hz;

        // Crisp red signal-bar waveform slash flash at target chest
        d.flash = ctx.mesh('sigil', 'plane', {
          style: 3,
          spinDir: -2.6,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.hot,
          additive: true,
        });

        // 5 seeded stepped signal-tick shards
        ctx.burstInstanced('shard', {
          origin: setOrig(hx, hy, hz),
          count: 5,
          delay: 0.035,
          life: 0.29,
          drag: 2.8,
          gravity: 7.5,
          speedMin: 1.8,
          speedMax: 4.2,
          upMin: 0.7,
          upMax: 2.2,
          scaleMin: 0.10,
          scaleMax: 0.19,
          aspectX: 0.65,
          aspectY: 1.25,
          aspectZ: 0.35,
          colorA: PAL.aa.hot,
          colorB: PAL.aa.mid,
          hdr: 1.95,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.flash) {
          const op = pulseEnvelope(t, 0.032, 0.048, 0.090, 0.230);
          const sc = lerp(0.35, 1.15, easeOutExpo(remap(t, 0.032, 0.145)));
          d.flash.mesh.position.set(d.hx, d.hy, d.hz);
          d.flash.mesh.lookAt(ctx.cameraPos);
          d.flash
            .setVisible(op > 0.01)
            .setScale(sc, sc, 1)
            .setOpacity(op * (0.9 + 0.35 * beats.climax))
            .setTime(t * 2.6);
        }
      },
    });
  },
};

// ===========================================================================
// Q — Ping (`dash`, toTarget) | Topology: Stepped Fractal Arcs
// Jagged crimson-white 24fps ICMP echo-packet lightning dash through walls
// ===========================================================================
function spawnPingDash(k, m, x0Sim, y0Sim, x1Sim, y1Sim) {
  const sid = m && m.sid;
  const x0 = x0Sim * S;
  const z0 = y0Sim * S;
  const x1 = x1Sim * S;
  const z1 = y1Sim * S;
  const hitR = ((m && m.hitRadius) || 65) * S; // 0.65 u

  k.socketPos(sid, 'weapon_tip', _v0);
  const wx0 = fin(_v0.x) && Math.hypot(_v0.x - x0, _v0.z - z0) < 1.8 ? _v0.x : x0;
  const wy0 = fin(_v0.y) ? _v0.y : 0.92;
  const wz0 = fin(_v0.z) && Math.hypot(_v0.x - x0, _v0.z - z0) < 1.8 ? _v0.z : z0;

  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 1e-4 ? dx / dist : 0;
  const dirZ = dist > 1e-4 ? dz / dist : 1;
  const yawZ = Math.atan2(dirX, dirZ);

  // Beat 1: Cast recoil + crimson Fresnel rim
  k.recoil(sid, 'q', 0.70);
  k.pulseRim(sid, PAL.q.hexMid, 1.4, 0.25);

  // Beat 2: Authoritative 65 px impact circle flash via telegraph.js
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: x1Sim,
      y: y1Sim,
      mode: 0,
      a: hitR,
      ext: hitR * 1.15,
      color: PAL.q.hexMid,
      delay: 0.08,
    });
  }

  k.spawnEffect({
    dur: 0.95,
    buildupEnd: 0.025,
    telegraphEnd: 0.035,
    holdStart: 0.0,
    holdEnd: 0.050, // Exact 50 ms sonar ping-beep compression hold
    climaxEnd: 0.145,
    sustainEnd: 0.420,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.wx0 = wx0;
      d.wy0 = wy0;
      d.wz0 = wz0;
      d.x1 = x1;
      d.z1 = z1;
      d.dist = Math.max(0.2, dist);
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.yawZ = yawZ;
      d.hitR = hitR;
      d.climaxFired = false;
      d.tid = m ? (m.tid || m.to || null) : null;
      d.baseSeed = (ctx.rng() * 99991) | 0;

      // Beat 1: Razor 50 ms sonar-ping ring contracting onto weapon_tip at (x0, y0)
      d.sonarStart = ctx.mesh('sigil', 'plane', {
        style: 3,
        spinDir: 3.5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.hot,
        additive: true,
      });

      // Beat 2: Crisp red latency-probe vector line bridging (x0,y0) -> (x1,y1) through walls
      d.probeBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.hot,
        scrollSpeed: 7.5,
        contactWidth: 0.35,
        hdrBoost: 1.85,
        additive: true,
      });

      // Beat 3-4: Quantized 24 fps jagged crimson-white ICMP echo-packet lightning strip
      d.boltMain = ctx.lightning({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.hot,
        scrollSpeed: 6.5,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });
      d.boltEcho = k.lite ? null : ctx.lightning({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.mid,
        scrollSpeed: -5.2,
        hdrBoost: 1.65,
        additive: true,
      });

      // Beat 3: Arrival echo muzzle ring at (x1, y1)
      d.arrivalRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.hot,
        scrollSpeed: 5.0,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Beat 4: Ground-skimming DEPTH_FADE_GLSL red packet-hop ring at (x1, y1)
      d.floorSeam = ctx.mesh('dome', 'domeHalf', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.q.hot,
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 1.9,
        additive: true,
      });

      d.landDisc = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.q.mid,
        hot: PAL.q.hot,
        swirlTwist: 1.4,
        spinSpeed: 2.2,
        radialSpeed: 0.85,
        innerFade: 0.58,
        outerFade: 0.98,
        serration: 0.14,
        hdrBoost: 1.75,
        additive: true,
      });

      // Beat 4: 3 sequential wall-phase glitch chevrons along the dash path (2 struts per chevron = 6 boxes)
      d.chevrons = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 6,
        life: 0.95,
        colorA: PAL.q.mid,
        colorB: PAL.q.hot,
        hdr: 2.2,
      });

      // Beat 5: 12 seeded crimson packet sparks scattering at arrival
      ctx.burstInstanced('glint', {
        origin: setOrig(x1, 0.72, z1),
        count: k.lite ? 7 : 12,
        delay: 0.050,
        life: 0.78,
        drag: 2.3,
        gravity: 3.2,
        speedMin: 2.0,
        speedMax: 5.4,
        upMin: 0.8,
        upMax: 2.8,
        scaleMin: 0.16,
        scaleMax: 0.32,
        colorA: PAL.q.hot,
        colorB: PAL.q.mid,
        hdr: 2.45,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const holdEnd = 0.050;
      const arrived = t >= holdEnd;

      if (t < holdEnd * 0.5) d.climaxFired = false;
      if (!d.climaxFired && arrived) {
        d.climaxFired = true;
        if (dt > 0) {
          k.lightWorld(d.x1, 1.05, d.z1, PAL.q.hexMid, 12.0, 0.28);
          resetImpOpts(d.x1, 0.85, d.z1, 0.26);
          _impOpts.washA = PAL.q.mid;
          _impOpts.washB = PAL.q.hot;
          _impOpts.shockwave = 0.16;
          _impOpts.shockDur = 0.24;
          k.impactPost(_impOpts);
          if (d.tid != null) {
            consumePagedMark(k, d.tid, d.x1, 0.85, d.z1, m);
          }
        }
      }

      // Beat 1: Contracting 50 ms sonar-ping ring on weapon_tip
      if (d.sonarStart) {
        const sU = clamp01(t / holdEnd);
        const op = !arrived ? (0.4 + 0.6 * Math.sin(sU * PI)) : (1.0 - remap(t, holdEnd, 0.16)) * 0.5;
        const sc = !arrived ? lerp(1.25, 0.20, easeInQuad(sU)) : lerp(0.20, 0.95, remap(t, holdEnd, 0.16));
        d.sonarStart
          .setVisible(op > 0.01)
          .setPos(d.wx0, d.wy0, d.wz0)
          .setRot(-HALF_PI, 0, t * 4.5)
          .setScale(sc, sc, 1)
          .setOpacity(op)
          .setTime(t * 3.0);
      }

      // Beat 2: Crisp latency-probe vector line bridging (x0,y0) -> (x1,y1)
      if (d.probeBeam) {
        const pOp = !arrived
          ? smoothstep(0.0, 0.02, t) * (1.0 - 0.35 * beats.holdDip)
          : (1.0 - remap(t, holdEnd, 0.24)) * 0.85;
        const rad = !arrived ? 0.12 : lerp(0.32, 0.05, remap(t, holdEnd, 0.24));
        d.probeBeam
          .setVisible(pOp > 0.01)
          .setPos(d.x0, 0.58, d.z0)
          .setRot(0, d.yawZ, 0)
          .setScale(rad, rad, d.dist)
          .setOpacity(pOp)
          .setProgress(1.0)
          .setDissolve(arrived ? remap(t, holdEnd, 0.24) : 0)
          .setHdr(arrived ? PAL.q.hdr : 1.55)
          .setTime(t);
      }

      // Beat 4-5: Quantized 24 fps jagged ICMP echo-packet lightning (flickers out tail-to-head)
      const qStep = Math.floor(t * 24);
      const afterU = beats.aftermath;
      const tailAdvance = smoothstep(0.42, 0.92, t);
      const boltFade = arrived ? (1.0 - smoothstep(0.55, 0.95, t)) : 0;
      const flicker = ((qStep * 17 + d.baseSeed) & 3) === 0 && afterU > 0.35 ? 0.22 : 1.0;

      if (d.boltMain) {
        if (!arrived || boltFade <= 0.01 || tailAdvance >= 0.96) {
          d.boltMain.setVisible(false);
        } else {
          _v0.set(lerp(d.x0, d.x1, tailAdvance), lerp(0.88, 0.78, tailAdvance), lerp(d.z0, d.z1, tailAdvance));
          _v1.set(d.x1, 0.78, d.z1);
          const wStart = lerp(0.22, 0.08, afterU);
          const wEnd = lerp(0.14, 0.04, afterU);
          d.boltMain
            .update(_v0, _v1, setLOpts(d.baseSeed + qStep * 37, 0.42 * (1.0 - 0.35 * afterU), wStart, wEnd, 0.32))
            .setOpacity(boltFade * flicker)
            .setDissolve(afterU * 0.85)
            .setHdr(lerp(1.75, PAL.q.hdr, beats.climax))
            .setTime(t);
        }
      }

      if (d.boltEcho) {
        if (!arrived || boltFade <= 0.01 || tailAdvance >= 0.92) {
          d.boltEcho.setVisible(false);
        } else {
          _v0.set(lerp(d.x0, d.x1, tailAdvance * 0.9), 0.72, lerp(d.z0, d.z1, tailAdvance * 0.9));
          _v1.set(d.x1, 0.65, d.z1);
          d.boltEcho
            .update(_v0, _v1, setLOpts(d.baseSeed + 719 + qStep * 53, 0.56, 0.13, 0.05, 0.52))
            .setOpacity(boltFade * 0.72 * flicker)
            .setDissolve(afterU)
            .setHdr(1.75)
            .setTime(t);
        }
      }

      // Beat 3: Arrival echo muzzle burst ring
      if (d.arrivalRing) {
        const u = remap(t, holdEnd, 0.36);
        const op = arrived ? (1.0 - smoothstep(0.30, 1.0, u)) : 0;
        const sc = lerp(0.30, d.hitR * 1.9, easeOutExpo(u));
        d.arrivalRing
          .setVisible(op > 0.01)
          .setPos(d.x1, 0.72, d.z1)
          .setRot(HALF_PI, 0, t * 4.0)
          .setScale(sc, sc, 0.85)
          .setOpacity(op)
          .setDissolve(u)
          .setHdr(lerp(1.5, PAL.q.hdr, beats.climax))
          .setTime(t);
      }

      // Beat 4: Ground-skimming DEPTH_FADE_GLSL packet-hop ring at (x1, y1)
      if (d.floorSeam) {
        const u = remap(t, holdEnd, 0.55);
        const op = arrived ? (1.0 - smoothstep(0.35, 1.0, u)) * 0.75 : 0;
        const sc = d.hitR * lerp(0.45, 1.35, easeOutExpo(u));
        d.floorSeam
          .setVisible(op > 0.01)
          .setPos(d.x1, 0.04, d.z1)
          .setScale(sc, 0.28 * (1.0 - u * 0.5), sc)
          .setOpacity(op)
          .setDissolve(smoothstep(0.35, 1.0, u))
          .setHdr(lerp(1.4, PAL.q.hdr, beats.climax))
          .setTime(t);
      }

      if (d.landDisc) {
        const op = arrived ? (1.0 - smoothstep(0.45, 0.90, t)) * 0.88 : 0;
        const sc = d.hitR * (0.85 + 0.35 * easeOutExpo(remap(t, holdEnd, 0.22)));
        d.landDisc
          .setVisible(op > 0.01)
          .setPos(d.x1, 0.06, d.z1)
          .setScale(sc, 1.0, sc)
          .setOpacity(op)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.3, 2.2, beats.climax))
          .setTime(t);
      }

      // Beat 4: 3 sequential wall-phase glitch chevrons bridging the dash span
      if (d.chevrons) {
        const perpX = -d.dirZ;
        const perpZ = d.dirX;
        for (let c = 0; c < 3; c += 1) {
          const cDelay = holdEnd + c * 0.042;
          const cU = remap(t, cDelay, cDelay + 0.34);
          const cVis = t >= cDelay && cU < 1.0;
          const frac = 0.24 + c * 0.26;
          const cx = lerp(d.x0, d.x1, frac);
          const cz = lerp(d.z0, d.z1, frac);
          const env = cVis ? Math.sin(cU * PI) : 0;
          const sc = env * (0.45 + 0.35 * easeOutExpo(cU));
          const spread = 0.24 * (0.6 + 0.6 * cU);
          const colHex = c === 2 ? PAL.q.hexHot : PAL.q.hexMid;
          const hdr = c === 2 ? 2.4 : 1.9;

          // Left & right chevron wings forming a crisp forward `>` phase bracket
          d.chevrons.setInstance(
            c * 2 + 0,
            cx + perpX * spread - d.dirX * 0.08, 0.72, cz + perpZ * spread - d.dirZ * 0.08,
            0, d.yawZ + 0.62, 0,
            0.065 * sc, 0.56 * sc, 0.34 * sc,
            colHex, hdr,
          );
          d.chevrons.setInstance(
            c * 2 + 1,
            cx - perpX * spread - d.dirX * 0.08, 0.72, cz - perpZ * spread - d.dirZ * 0.08,
            0, d.yawZ - 0.62, 0,
            0.065 * sc, 0.56 * sc, 0.34 * sc,
            colHex, hdr,
          );
        }
      }
    },
  });
}

const q = {
  upgraded: true,
  topology: 'Stepped Fractal Arcs',

  cast(k, m) {
    if (!m) return false;

    // Handle Q impact hit: detonate Paged mark (+30% true dmg) if present, else clean ICMP pop
    if (m.k === 'hit') {
      const vid = m.id;
      const vp = vid != null ? k.ent(vid) : null;
      const hx = vp && fin(vp.x) ? vp.x * S : (fin(m.x) ? m.x * S : 0);
      const hz = vp && fin(vp.y) ? vp.y * S : (fin(m.y) ? m.y * S : 0);
      const hy = 0.85;

      if (!consumePagedMark(k, vid, hx, hy, hz, m)) {
        if (vid != null) k.pulseRim(vid, PAL.q.hexMid, 1.05, 0.20);
        k.spawnEffect({
          dur: 0.34,
          buildupEnd: 0.015,
          telegraphEnd: 0.015,
          holdStart: 0,
          holdEnd: 0.02,
          climaxEnd: 0.10,
          sustainEnd: 0.18,
          hdrPeak: 2.3,
          onInit(ctx) {
            ctx.data.pop = ctx.mesh('sigil', 'plane', {
              style: 3,
              spinDir: 2.4,
              primary: PAL.q.mid,
              secondary: PAL.q.dark,
              core: PAL.q.hot,
              additive: true,
            });
            ctx.burstInstanced('glint', {
              origin: setOrig(hx, hy, hz),
              count: k.lite ? 4 : 6,
              life: 0.30,
              speedMin: 1.8,
              speedMax: 4.4,
              upMin: 0.6,
              upMax: 2.2,
              scaleMin: 0.14,
              scaleMax: 0.26,
              colorA: PAL.q.hot,
              colorB: PAL.q.mid,
              hdr: 2.1,
            });
          },
          onUpdate(t, _dt, beats, ctx) {
            const p = ctx.data.pop;
            if (p) {
              const op = 1.0 - smoothstep(0.08, 0.30, t);
              const sc = lerp(0.35, 1.25, easeOutExpo(remap(t, 0, 0.14)));
              p.mesh.position.set(hx, hy, hz);
              p.mesh.lookAt(ctx.cameraPos);
              p.setVisible(op > 0.01).setScale(sc, sc, 1).setOpacity(op).setTime(t * 2.5);
            }
          },
        });
      }
      return false;
    }

    // Authoritative blink / dash wire event: return true so router.js does not double-spawn legacy teleport
    if (m.k === 'blink' || m.k === 'dash') {
      const me = k.me(m);
      const x0 = fin(m.x0) ? m.x0 : me.x;
      const y0 = fin(m.y0) ? m.y0 : me.y;
      const x1 = fin(m.x1) ? m.x1 : (fin(m.x) ? m.x : x0);
      const y1 = fin(m.y1) ? m.y1 : (fin(m.y) ? m.y : y0);
      spawnPingDash(k, m, x0, y0, x1, y1);
      return true;
    }

    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const me = k.me(m || {});
    spawnPingDash(k, m || {}, me.x, me.y, x, y);
  },
};

// ===========================================================================
// W — Page Everyone (`projectile`, pierce champOnly) | Topology: Linear Rail
// 1400 px pulsing amber-crimson SEV-1 ticker beam + 6000 ms Paged head beacons
// ===========================================================================
function spawnPageWave(k, m, oxSim, oySim, dx, dy, rangeSim, speedSim, widthSim) {
  const sid = m && m.sid;
  const lenNorm = Math.hypot(dx, dy);
  const dirX = lenNorm > 1e-4 ? dx / lenNorm : 1;
  const dirZ = lenNorm > 1e-4 ? dy / lenNorm : 0;
  const ang = Math.atan2(dirZ, dirX);
  const yawZ = Math.atan2(dirX, dirZ);
  const perpX = -dirZ;
  const perpZ = dirX;

  const rangeW = Math.max(2.0, rangeSim * S); // 14.00 u
  const widthW = Math.max(0.45, widthSim * S); // 0.90 u
  const speedW = Math.max(4.0, speedSim * S); // 18.00 u/s
  const holdDur = 0.060; // Exact 60 ms pager-vibrate buzz hold
  const flightDur = rangeW / speedW; // 0.778 s
  const sustainEnd = holdDur + flightDur; // 0.838 s
  const dur = sustainEnd + 0.66; // 1.50 s total

  k.socketPos(sid, 'weapon_tip', _v0);
  const ox = oxSim * S;
  const oz = oySim * S;
  const mzX = fin(_v0.x) && Math.hypot(_v0.x - ox, _v0.z - oz) < 1.8 ? _v0.x : ox;
  const mzY = fin(_v0.y) ? _v0.y : 0.88;
  const mzZ = fin(_v0.z) && Math.hypot(_v0.x - ox, _v0.z - oz) < 1.8 ? _v0.z : oz;

  // Beat 1: Broadcast button jam recoil + amber Fresnel rim
  k.recoil(sid, 'w', 0.65);
  k.pulseRim(sid, PAL.w.hexMid, 1.35, 0.28);

  // Beat 2: Authoritative 1400 x 90 px broadcast corridor telegraph
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: oxSim,
      y: oySim,
      mode: 2,
      a: rangeW,
      b: widthW * 0.5,
      ext: rangeW * 1.03,
      rot: -ang,
      color: PAL.w.hexMid,
      delay: 0.16,
    });
  }
  k.line(oxSim, oySim, dirX, dirZ, rangeSim, widthSim, PAL.w.hexMid, 0.22, 0.16);

  k.spawnEffect({
    dur,
    buildupEnd: 0.032,
    telegraphEnd: 0.055,
    holdStart: 0.0,
    holdEnd: holdDur,
    climaxEnd: holdDur + 0.11,
    sustainEnd,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox;
      d.oz = oz;
      d.mzX = mzX;
      d.mzY = mzY;
      d.mzZ = mzZ;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.perpX = perpX;
      d.perpZ = perpZ;
      d.yawZ = yawZ;
      d.rangeW = rangeW;
      d.widthW = widthW;
      d.holdDur = holdDur;
      d.flightDur = flightDur;
      d.sustainEnd = sustainEnd;
      d.climaxFired = false;

      // Beat 1-3: Pager-vibrate muzzle reticle at weapon_tip
      d.muzzleSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 3.0,
        primary: PAL.w.mid,
        secondary: PAL.w.alert,
        core: PAL.w.hot,
        additive: true,
      });

      // Beat 3: Broadcast muzzle flare ring (2.6x HDR #FFF0E0)
      d.muzzleRing = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.hot,
        scrollSpeed: 5.5,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      // Beat 4: Main 90 px amber-crimson VolumetricBeam ticker carriage (DEPTH_FADE_GLSL floor skim)
      d.railMain = ctx.mesh('beam', 'beam', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.hot,
        scrollSpeed: 5.8,
        contactWidth: 0.65,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      // Beat 4: Dark alert-housing under-rail for crisp bloom-off contrast & floor skim
      d.railSkim = k.lite ? null : ctx.mesh('beam', 'beam', {
        dark: PAL.w.dark,
        mid: PAL.w.alert,
        core: PAL.w.mid,
        scrollSpeed: 4.4,
        contactWidth: 0.72,
        hdrBoost: 1.35,
        additive: false,
      });

      // Beat 4: Leading-edge hot broadcast wave crest riding at exact projectile head
      d.leadCrest = ctx.mesh('solid', 'waveCrest', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.hot,
        fresnelPower: 1.9,
        contactWidth: 0.60,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      // Beat 5: Curl-flowmap floor ticker ghost dissolving tail-to-front into dark soot streaks
      d.tickerGhost = ctx.mesh('vortex', 'plane', {
        outer: PAL.w.dark,
        mid: PAL.w.alert,
        inner: PAL.w.mid,
        hot: PAL.w.hot,
        swirlTwist: 0.08,
        spinSpeed: 0.12,
        radialSpeed: 0.95,
        flowStrength: 0.26,
        noiseScaleU: 8.0,
        noiseScaleV: 2.0,
        innerFade: 0.02,
        outerFade: 0.98,
        serration: 0.12,
        hdrBoost: 1.55,
        additive: true,
      });

      // 3 muzzle vibrate brackets (6 struts) + 5 scrolling beveled SEV-1 chevron plates (10 struts) = 16 boxes
      d.chevronPlates = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 16,
        life: dur,
        colorA: PAL.w.mid,
        colorB: PAL.w.hot,
        hdr: 2.35,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const released = t >= d.holdDur;

      if (t < d.holdDur * 0.5) d.climaxFired = false;
      if (!d.climaxFired && released) {
        d.climaxFired = true;
        if (dt > 0) {
          k.lightWorld(d.mzX + d.dirX * 0.5, d.mzY + 0.2, d.mzZ + d.dirZ * 0.5, PAL.w.hexMid, 11.0, 0.35);
          k.bloomPulse(0.42, 0.16);
        }
      }

      // Quantized 30 Hz vibrate jitter during 60 ms buzz hold
      const buzz = !released ? Math.sin(Math.floor(t * 60) * 2.7) * 0.07 : 0;
      const flyU = clamp01(remap(t, d.holdDur, d.sustainEnd));
      const headDist = flyU * d.rangeW;
      const afterU = beats.aftermath;

      // Tail-to-front retraction during Beat 5 aftermath
      const tailDist = lerp(0, d.rangeW * 0.88, easeInQuad(afterU));
      const segLen = Math.max(0.01, headDist - tailDist);
      const tailX = d.ox + d.dirX * tailDist;
      const tailZ = d.oz + d.dirZ * tailDist;
      const headX = d.ox + d.dirX * headDist;
      const headZ = d.oz + d.dirZ * headDist;

      // Beat 1-3: Vibrating muzzle reticle
      if (d.muzzleSigil) {
        const mOp = !released
          ? smoothstep(0.0, 0.02, t) * (1.0 - 0.35 * beats.holdDip)
          : (1.0 - remap(t, d.holdDur, d.holdDur + 0.24));
        const mSc = !released ? lerp(0.42, 0.85, t / d.holdDur) : lerp(0.85, 1.45, remap(t, d.holdDur, d.holdDur + 0.16));
        d.muzzleSigil
          .setVisible(mOp > 0.01)
          .setPos(d.mzX + d.perpX * buzz, d.mzY, d.mzZ + d.perpZ * buzz)
          .setRot(0, d.yawZ, t * 4.5)
          .setScale(mSc, mSc, 1)
          .setOpacity(mOp)
          .setTime(t * 2.2);
      }

      // Beat 3: Broadcast muzzle flare ring
      if (d.muzzleRing) {
        const u = remap(t, d.holdDur, d.holdDur + 0.30);
        const op = released ? (1.0 - smoothstep(0.28, 1.0, u)) : 0;
        const sc = lerp(0.42, 1.35, easeOutExpo(u));
        d.muzzleRing
          .setVisible(op > 0.01)
          .setPos(d.ox + d.dirX * 0.35, 0.72, d.oz + d.dirZ * 0.35)
          .setRot(0, d.yawZ, t * 5.0)
          .setScale(sc, sc, 0.9)
          .setOpacity(op)
          .setDissolve(u)
          .setHdr(lerp(1.6, PAL.w.hdr, beats.climax))
          .setTime(t);
      }

      // Beat 4-5: Main 90 px pulsing amber-crimson ticker beam
      if (d.railMain) {
        const op = released ? (1.0 - smoothstep(0.65, 1.0, afterU)) * 0.94 : 0;
        const pulse = 0.92 + 0.14 * Math.sin(t * 26.0);
        const rRad = d.widthW * 1.45 * pulse * (1.0 - 0.55 * afterU);
        d.railMain
          .setVisible(op > 0.01 && segLen > 0.12)
          .setPos(tailX, 0.56, tailZ)
          .setRot(0, d.yawZ, 0)
          .setScale(rRad, rRad * 0.55, segLen)
          .setOpacity(op)
          .setProgress(1.0)
          .setDissolve(afterU)
          .setHdr(lerp(1.7, PAL.w.hdr, beats.climax) * (1.0 - 0.45 * afterU))
          .setTime(t);
      }

      if (d.railSkim) {
        const op = released ? (1.0 - smoothstep(0.55, 1.0, afterU)) * 0.78 : 0;
        const rRad = d.widthW * 2.15 * (1.0 - 0.35 * afterU);
        d.railSkim
          .setVisible(op > 0.01 && segLen > 0.12)
          .setPos(tailX, 0.14, tailZ)
          .setRot(0, d.yawZ, 0)
          .setScale(rRad, 0.24, segLen)
          .setOpacity(op)
          .setProgress(1.0)
          .setDissolve(afterU * 0.9)
          .setHdr(lerp(1.1, 1.5, beats.climax))
          .setTime(t);
      }

      // Beat 4: Hot scrolling leading edge riding along the 1400 px corridor
      if (d.leadCrest) {
        const crestOp = released && flyU < 1.0
          ? smoothstep(0.0, 0.06, flyU) * (1.0 - smoothstep(0.88, 1.0, flyU))
          : 0;
        d.leadCrest
          .setVisible(crestOp > 0.01)
          .setPos(headX, 0.10, headZ)
          .setRot(0, d.yawZ, 0)
          .setScale(d.widthW * 0.85, 0.92, 0.85)
          .setOpacity(crestOp)
          .setDissolve(0)
          .setHdr(PAL.w.hdr)
          .setTime(t * 2.2);
      }

      // Beat 5: Glowing red ticker ghost floor strip eroding via curl flowmap into dark soot
      if (d.tickerGhost) {
        const gOp = released ? smoothstep(0.02, 0.14, flyU) * (1.0 - smoothstep(0.75, 1.0, afterU)) * 0.68 : 0;
        const midX = (tailX + headX) * 0.5;
        const midZ = (tailZ + headZ) * 0.5;
        d.tickerGhost
          .setVisible(gOp > 0.01 && segLen > 0.2)
          .setPos(midX, 0.06, midZ)
          .setRot(-HALF_PI, 0, -Math.atan2(d.dirZ, d.dirX))
          .setScale(segLen, d.widthW * 1.15, 1)
          .setOpacity(gOp)
          .setDissolve(afterU)
          .setHdr(lerp(1.45, 0.65, afterU))
          .setTime(t);
      }

      // Instanced beveled brackets: slots 0..5 = triple muzzle brackets; slots 6..15 = 5 scrolling SEV-1 chevron plates
      if (d.chevronPlates) {
        // 3 snapping alert brackets outward from weapon_tip during 0-180 ms
        for (let b = 0; b < 3; b += 1) {
          const bStart = b * 0.018;
          const bU = remap(t, bStart, bStart + 0.16);
          const bVis = t >= bStart && bU < 1.0;
          const bEnv = bVis ? (1.0 - smoothstep(0.55, 1.0, bU)) : 0;
          const off = (0.18 + b * 0.14 + easeOutExpo(bU) * 0.28) * (released ? 1.35 : 1.0);
          const fwd = 0.20 + b * 0.16;
          const bx = d.mzX + d.dirX * fwd + d.perpX * buzz;
          const bz = d.mzZ + d.dirZ * fwd + d.perpZ * buzz;
          const colB = b === 0 ? PAL.w.hexHot : (b === 1 ? PAL.w.hexMid : PAL.w.hexAlert);
          const hB = b === 0 ? 2.4 : 1.8;

          d.chevronPlates.setInstance(
            b * 2 + 0,
            bx + d.perpX * off, d.mzY, bz + d.perpZ * off,
            0, d.yawZ, 0,
            0.055 * bEnv, 0.34 * bEnv, 0.12 * bEnv,
            colB, hB,
          );
          d.chevronPlates.setInstance(
            b * 2 + 1,
            bx - d.perpX * off, d.mzY, bz - d.perpZ * off,
            0, d.yawZ, 0,
            0.055 * bEnv, 0.34 * bEnv, 0.12 * bEnv,
            colB, hB,
          );
        }

        // 5 scrolling beveled SEV-1 chevron wave plates riding down the 90 px corridor
        const halfW = d.widthW * 0.44;
        for (let c = 0; c < 5; c += 1) {
          const baseIdx = 6 + c * 2;
          const lag = c * 1.45;
          const distC = headDist - lag;
          const visible = released && distC > tailDist + 0.15 && distC <= d.rangeW;
          const fade = visible
            ? smoothstep(tailDist, tailDist + 0.9, distC) * (1.0 - smoothstep(0.65, 1.0, afterU))
            : 0;

          if (fade <= 0.01) {
            d.chevronPlates.setInstance(baseIdx + 0, 0, -9, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
            d.chevronPlates.setInstance(baseIdx + 1, 0, -9, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
            continue;
          }

          const cx = d.ox + d.dirX * distC;
          const cz = d.oz + d.dirZ * distC;
          const cy = 0.42 + 0.08 * Math.sin(t * 14.0 - c * 1.1);
          const isLead = c === 0;
          const colHex = isLead ? PAL.w.hexHot : ((c & 1) ? PAL.w.hexMid : PAL.w.hexAlert);
          const hdrC = isLead ? PAL.w.hdr : lerp(2.1, 0.8, afterU);
          const wingLen = halfW * 1.25 * fade;

          // Left & right angled SEV-1 chevron blades forming `>` down the lane
          d.chevronPlates.setInstance(
            baseIdx + 0,
            cx + d.perpX * (halfW * 0.55) - d.dirX * 0.16, cy, cz + d.perpZ * (halfW * 0.55) - d.dirZ * 0.16,
            0, d.yawZ + 0.68, 0.14,
            0.09 * fade, 0.36 * fade, wingLen,
            colHex, hdrC,
          );
          d.chevronPlates.setInstance(
            baseIdx + 1,
            cx - d.perpX * (halfW * 0.55) - d.dirX * 0.16, cy, cz - d.perpZ * (halfW * 0.55) - d.dirZ * 0.16,
            0, d.yawZ - 0.68, -0.14,
            0.09 * fade, 0.36 * fade, wingLen,
            colHex, hdrC,
          );
        }
      }
    },
  });
}

const w = {
  upgraded: true,
  topology: 'Linear Rail',

  cast(k, m) {
    if (!m) return false;

    // Champion-only hit: bypass minions/monsters cleanly, tag enemy champions with 6000 ms Paged beacon
    if (m.k === 'hit') {
      const vid = m.id;
      const ent = vid != null ? k.ent(vid) : null;
      if (isNonChampUnit(ent)) {
        return false;
      }

      const wx = ent && fin(ent.x) ? ent.x * S : (fin(m.x) ? m.x * S : 0);
      const wz = ent && fin(ent.y) ? ent.y * S : (fin(m.y) ? m.y * S : 0);

      if (vid != null) k.pulseRim(vid, PAL.w.hexMid, 1.35, 0.32);
      spawnPagedBeacon(k, vid, wx, wz);

      // Crisp crimson-amber champion tag flash
      k.spawnEffect({
        dur: 0.36,
        buildupEnd: 0.01,
        telegraphEnd: 0.01,
        holdStart: 0,
        holdEnd: 0.02,
        climaxEnd: 0.10,
        sustainEnd: 0.18,
        hdrPeak: PAL.w.hdr,
        onInit(ctx) {
          ctx.data.flash = ctx.mesh('sigil', 'plane', {
            style: 5,
            spinDir: 2.8,
            primary: PAL.w.mid,
            secondary: PAL.w.alert,
            core: PAL.w.hot,
            additive: true,
          });
          ctx.burstInstanced('shard', {
            origin: setOrig(wx, 0.95, wz),
            count: k.lite ? 4 : 7,
            life: 0.34,
            speedMin: 2.0,
            speedMax: 4.8,
            upMin: 1.0,
            upMax: 2.8,
            scaleMin: 0.10,
            scaleMax: 0.18,
            colorA: PAL.w.hot,
            colorB: PAL.w.alert,
            hdr: 2.35,
          });
        },
        onUpdate(t, _dt, _beats, ctx) {
          const fl = ctx.data.flash;
          if (fl) {
            const op = 1.0 - smoothstep(0.08, 0.32, t);
            const sc = lerp(0.45, 1.45, easeOutExpo(remap(t, 0, 0.15)));
            fl.mesh.position.set(wx, 0.95, wz);
            fl.mesh.lookAt(ctx.cameraPos);
            fl.setVisible(op > 0.01).setScale(sc, sc, 1).setOpacity(op).setTime(t * 2.2);
          }
        },
      });
      return false;
    }

    // Authoritative `proj` broadcast: return true so router.js does not draw legacy bolt streaks/puffs
    if (m.k === 'proj') {
      const me = k.me(m);
      const ox = fin(m.x) ? m.x : me.x;
      const oy = fin(m.y) ? m.y : me.y;
      const dx = fin(m.dx) ? m.dx : 1;
      const dy = fin(m.dy) ? m.dy : 0;
      const range = m.range || 1400;
      const speed = m.speed || 1800;
      const width = m.width || 90;
      spawnPageWave(k, m, ox, oy, dx, dy, range, speed, width);
      return true;
    }

    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const wx = x * S;
    const wz = y * S;
    k.spawnEffect({
      dur: 0.38,
      buildupEnd: 0.02,
      holdStart: 0,
      holdEnd: 0.02,
      climaxEnd: 0.10,
      sustainEnd: 0.18,
      hdrPeak: 2.1,
      onInit(ctx) {
        ctx.data.endRing = ctx.mesh('sigil', 'plane', {
          style: 3,
          spinDir: -2.0,
          primary: PAL.w.mid,
          secondary: PAL.w.alert,
          core: PAL.w.hot,
          additive: true,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const er = ctx.data.endRing;
        if (er) {
          const op = 1.0 - beats.aftermath;
          const sc = lerp(0.45, 1.35, easeOutExpo(remap(t, 0, 0.18)));
          er.setVisible(op > 0.01).setPos(wx, 0.08, wz).setRot(-HALF_PI, 0, t * 2.0).setScale(sc, sc, 1).setOpacity(op).setTime(t);
        }
      },
    });
  },
};

// ===========================================================================
// E — Postmortem (`circle`, fear) | Topology: Fault-Line Rupture
// 150ms delay (65ms clipboard snap-shut hold) -> blinding 5-Whys fault slabs
// ===========================================================================
function spawnFearSignifier(k, vid, wxFallback, wzFallback) {
  const dur = 1.50; // 800 ms fear crest -> 1500 ms 40% crimson ankle drag
  k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0,
    holdEnd: 0.04,
    climaxEnd: 0.14,
    sustainEnd: 1.25,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = vid;
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.headY = 1.95;

      // Pulsing violet-crimson fleeing `!` exclamation crest above head (0-800 ms)
      d.exclaim = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 2,
        life: 0.90,
        colorA: PAL.e.fear,
        colorB: PAL.e.hot,
        hdr: 2.35,
      });

      // 40% crimson ankle slow drag ring at feet (transitions smoothly through 1500 ms)
      d.slowRing = ctx.mesh('sigil', 'plane', {
        style: 3,
        spinDir: -1.4,
        primary: PAL.e.hot,
        secondary: PAL.e.dark,
        core: PAL.e.mid,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const e = d.vid != null ? k.ent(d.vid) : null;
      if (e && e.dead) {
        if (d.slowRing) d.slowRing.setVisible(false);
        if (d.exclaim) {
          d.exclaim.setInstance(0, 0, -9, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexFear, 0);
          d.exclaim.setInstance(1, 0, -9, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexFear, 0);
        }
        return;
      }
      if (d.vid != null && e) {
        k.socketPos(d.vid, 'head', _v0);
        d.wx = _v0.x;
        d.headY = _v0.y + 0.52;
        d.wz = _v0.z;
      }

      const fearFade = 1.0 - smoothstep(0.68, 0.85, t);
      const pulse = 0.88 + 0.22 * Math.sin(t * 22.0);
      const jitterX = Math.sin(Math.floor(t * 24) * 3.1) * 0.04 * fearFade;

      if (d.exclaim) {
        if (fearFade <= 0.01) {
          d.exclaim.setInstance(0, 0, -9, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexFear, 0);
          d.exclaim.setInstance(1, 0, -9, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexFear, 0);
        } else {
          const pop = easeOutBack(clamp01(t / 0.10)) * fearFade * pulse;
          const colA = (Math.floor(t * 14) & 1) === 0 ? PAL.e.hexFear : PAL.e.hexHot;
          // Vertical `!` stem
          d.exclaim.setInstance(
            0,
            d.wx + jitterX, d.headY + 0.24, d.wz,
            0, t * 2.2, 0,
            0.09 * pop, 0.34 * pop, 0.09 * pop,
            colA, 2.35,
          );
          // Bottom `!` dot
          d.exclaim.setInstance(
            1,
            d.wx + jitterX, d.headY - 0.02, d.wz,
            0, t * 2.2, 0,
            0.10 * pop, 0.10 * pop, 0.10 * pop,
            PAL.e.hexMid, 2.45,
          );
        }
      }

      if (d.slowRing) {
        const sIn = smoothstep(0.05, 0.18, t);
        const sOut = 1.0 - beats.aftermath;
        const sc = 0.88 + 0.10 * Math.sin(t * 7.0);
        d.slowRing
          .setVisible(sIn * sOut > 0.01)
          .setPos(d.wx, 0.07, d.wz)
          .setRot(-HALF_PI, 0, -t * 1.4)
          .setScale(sc, sc, 1)
          .setOpacity(sIn * sOut * (t < 0.80 ? 0.55 : 0.85))
          .setTime(t);
      }
    },
  });
}

function spawnPostmortem(k, m, cxSim, cySim, rSim, delaySec) {
  const sid = m && m.sid;
  const cx = cxSim * S;
  const cz = cySim * S;
  const radW = Math.max(0.8, rSim * S); // 2.70 u

  const holdEnd = Math.max(0.065, delaySec); // 0.150 s authoritative delay
  const holdStart = Math.max(0.0, holdEnd - 0.065); // Exact 65 ms clipboard snap-shut hold [85..150 ms]
  const buildupEnd = holdStart;
  const climaxEnd = holdEnd + 0.080; // [150..230 ms]
  const sustainEnd = holdEnd + 0.630; // [230..780 ms]
  const dur = holdEnd + 1.350; // [780..1500 ms] aftermath

  // Beat 1: Incident dossier flip-open recoil + blinding white Fresnel rim
  k.recoil(sid, 'e', 0.80);
  k.pulseRim(sid, PAL.e.hexMid, 1.5, 0.30);

  k.spawnEffect({
    dur,
    buildupEnd,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.cx = cx;
      d.cz = cz;
      d.radW = radW;
      d.holdStart = holdStart;
      d.holdEnd = holdEnd;
      d.climaxEnd = climaxEnd;
      d.sustainEnd = sustainEnd;
      d.climaxFired = false;
      d.baseSeed = (ctx.rng() * 88883) | 0;

      // Beat 1-3a: Stark overhead interrogation spotlight narrowing onto Pager's feet
      d.spotlight = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.hot,
        scrollSpeed: 3.4,
        contactWidth: 0.65,
        hdrBoost: 1.9,
        additive: true,
      });

      // Beat 2: White-crimson root-cause crosshair ticks at exact r = 270 px
      d.crosshair = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.2,
        primary: PAL.e.mid,
        secondary: PAL.e.hot,
        core: PAL.e.mid,
        additive: true,
      });

      // Beat 3-5: Ground fissure rupture disc (2-phase curl erosion into #2E1418 dark floor cracks)
      d.ruptureDisc = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.hot,
        inner: PAL.e.mid,
        hot: PAL.e.hot,
        swirlTwist: 0.35,
        spinSpeed: 0.30,
        radialSpeed: 0.95,
        flowStrength: 0.22,
        innerFade: 0.04,
        outerFade: 0.98,
        serration: 0.28,
        hdrBoost: 2.15,
        additive: false,
      });

      // Beat 3-4: Depth-softened perimeter shock dome seam (DEPTH_FADE_GLSL floor seam)
      d.floorSeam = ctx.mesh('dome', 'domeHalf', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.hot,
        fresnelPower: 2.1,
        contactWidth: 0.70,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Beat 4: Eight jagged root-cause fault-line slabs (4 on lite to respect mobile solid pool)
      const slabCount = k.lite ? 4 : 8;
      d.slabCount = slabCount;
      d.slabs = new Array(slabCount);
      d.slabAngles = new Float32Array(slabCount);
      d.slabHeights = new Float32Array(slabCount);
      for (let i = 0; i < slabCount; i += 1) {
        d.slabAngles[i] = (i / slabCount) * TAU + ctx.rngRange(-0.14, 0.14);
        d.slabHeights[i] = ctx.rngRange(0.85, 1.32);
        d.slabs[i] = ctx.mesh('solid', 'faultSlab', {
          dark: PAL.e.dark,
          mid: PAL.e.mid,
          core: PAL.e.hot,
          fresnelPower: 2.0,
          contactWidth: 0.65,
          hdrBoost: PAL.e.hdr,
          additive: false,
        });
      }

      // Beat 4-5: 18 seeded spinning white-and-black redacted incident-dossier pages blasting outward
      ctx.burstInstanced('shard', {
        origin: setOrig(cx, 0.55, cz),
        count: k.lite ? 10 : 18,
        delay: holdEnd,
        life: Math.max(0.55, dur - holdEnd - 0.04),
        drag: 2.5,
        gravity: 2.2,
        floorClamp: true,
        speedMin: 2.4,
        speedMax: 6.2,
        upMin: 1.8,
        upMax: 4.2,
        scaleMin: 0.16,
        scaleMax: 0.26,
        aspectX: 1.35,
        aspectY: 0.08,
        aspectZ: 1.85,
        colorA: PAL.e.mid,
        colorB: PAL.e.dark,
        hdr: 1.45,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const erupted = t >= d.holdEnd;

      // Track caster feet during pre-impact anticipation if caster moves slightly
      if (!erupted && d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'feet', _v0);
        if (fin(_v0.x, _v0.z)) {
          d.cx = _v0.x;
          d.cz = _v0.z;
        }
      }

      if (t < d.holdEnd * 0.5) d.climaxFired = false;
      if (!d.climaxFired && erupted) {
        d.climaxFired = true;
        if (dt > 0) {
          k.bloomPulse(0.52, 0.20);
          k.lightWorld(d.cx, 1.45, d.cz, PAL.e.hexMid, 16.0, 0.34);
          k.shake(0.12);

          resetImpOpts(d.cx, 0.85, d.cz, 0.32);
          _impOpts.washA = PAL.e.hot;
          _impOpts.washB = PAL.e.mid;
          _impOpts.shockwave = 0.22;
          _impOpts.shockDur = 0.32;
          _impOpts.flash = 0.32;
          _impOpts.impactFrame = 0.82;
          _impOpts.impactDur = 0.045;
          _impOpts.impactMode = 3; // Shattered Voronoi root-cause fracture
          k.impactPost(_impOpts);
        }
      }

      const afterU = beats.aftermath;

      // Beat 1-3a: Overhead interrogation spotlight narrowing tight during 65ms clipboard snap-shut hold
      if (d.spotlight) {
        if (!erupted) {
          const preU = clamp01(t / d.holdEnd);
          const holdU = remap(t, d.holdStart, d.holdEnd);
          const coneW = t < d.holdStart
            ? lerp(2.2, 1.15, easeOutQuad(preU))
            : lerp(1.15, 0.26, easeInQuad(holdU));
          const op = smoothstep(0.0, 0.03, t) * (1.0 - 0.55 * beats.holdDip);
          d.spotlight
            .setVisible(op > 0.01)
            .setPos(d.cx, 4.2, d.cz)
            .setRot(HALF_PI, 0, 0)
            .setScale(coneW, coneW, 4.18)
            .setOpacity(op * 0.78)
            .setProgress(1.0)
            .setDissolve(0)
            .setHdr(lerp(1.3, 0.35, beats.holdDip))
            .setTime(t);
        } else {
          // 2-frame interrogation-flash glare at exact t = 150 ms
          const flashU = remap(t, d.holdEnd, d.holdEnd + 0.14);
          const op = (1.0 - smoothstep(0.15, 1.0, flashU)) * 0.92;
          const flareW = lerp(0.55, d.radW * 1.45, easeOutExpo(flashU));
          d.spotlight
            .setVisible(op > 0.01)
            .setPos(d.cx, 4.4, d.cz)
            .setRot(HALF_PI, 0, 0)
            .setScale(flareW, flareW, 4.38)
            .setOpacity(op)
            .setProgress(1.0)
            .setDissolve(flashU)
            .setHdr(PAL.e.hdr)
            .setTime(t);
        }
      }

      // Beat 2: Authoritative r = 270 px root-cause crosshair sigil
      if (d.crosshair) {
        const cOp = !erupted
          ? smoothstep(0.0, 0.035, t) * (0.95 - 0.35 * beats.holdDip)
          : (1.0 - remap(t, d.holdEnd, d.holdEnd + 0.28)) * 0.85;
        const sc = d.radW * 2.0 * (!erupted ? lerp(1.05, 0.96, beats.holdDip) : lerp(1.0, 1.12, remap(t, d.holdEnd, d.holdEnd + 0.18)));
        d.crosshair
          .setVisible(cOp > 0.01)
          .setPos(d.cx, 0.07, d.cz)
          .setRot(-HALF_PI, 0, !erupted ? t * 0.9 : 0.785)
          .setScale(sc, sc, 1)
          .setOpacity(cOp)
          .setTime(t);
      }

      // Beat 3-5: Radial fault-line floor rupture disc
      if (d.ruptureDisc) {
        if (!erupted) {
          d.ruptureDisc.setVisible(false);
        } else {
          const eruptU = easeOutExpo(remap(t, d.holdEnd, d.climaxEnd + 0.06));
          const op = (1.0 - smoothstep(0.65, 1.0, afterU)) * 0.94;
          const sc = d.radW * (0.28 + 0.76 * eruptU);
          d.ruptureDisc
            .setVisible(op > 0.01)
            .setPos(d.cx, 0.05, d.cz)
            .setScale(sc, 1.0, sc)
            .setOpacity(op)
            .setDissolve(afterU)
            .setHdr(lerp(1.4, PAL.e.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Beat 3-4: Outward fear-fissure shockwave floor seam (DEPTH_FADE_GLSL)
      if (d.floorSeam) {
        if (!erupted) {
          d.floorSeam.setVisible(false);
        } else {
          const u = remap(t, d.holdEnd, d.holdEnd + 0.38);
          const op = (1.0 - smoothstep(0.32, 1.0, u)) * 0.82;
          const sc = d.radW * lerp(0.25, 1.08, easeOutExpo(u));
          d.floorSeam
            .setVisible(op > 0.01)
            .setPos(d.cx, 0.04, d.cz)
            .setScale(sc, 0.42 * (1.0 - u * 0.65), sc)
            .setOpacity(op)
            .setDissolve(u * 0.85)
            .setHdr(lerp(1.6, PAL.e.hdr, beats.climax))
            .setTime(t);
        }
      }

      // Beat 4-5: 8 jagged root-cause fault-line slabs erupting radially to r = 270 px then sinking
      const eruptPop = erupted ? easeOutExpo(remap(t, d.holdEnd, d.climaxEnd + 0.05)) : 0;
      const sinkFactor = 1.0 - easeInQuad(afterU);
      const slabOp = erupted ? (1.0 - smoothstep(0.70, 1.0, afterU)) * 0.96 : 0;

      for (let i = 0; i < d.slabCount; i += 1) {
        const slab = d.slabs[i];
        if (!slab) continue;
        if (!erupted || slabOp <= 0.01) {
          slab.setVisible(false);
          continue;
        }
        const ang = d.slabAngles[i];
        const hMul = d.slabHeights[i];
        const lenScale = d.radW * (0.25 + 0.73 * eruptPop);
        const yScale = Math.max(0.04, hMul * (0.35 + 0.85 * eruptPop) * (0.08 + 0.92 * sinkFactor));
        const wScale = 1.15 * (0.65 + 0.35 * sinkFactor);
        slab
          .setVisible(true)
          .setPos(d.cx, 0.03, d.cz)
          .setRot(0, ang, 0)
          .setScale(wScale, yScale, lenScale)
          .setOpacity(slabOp)
          .setDissolve(afterU)
          .setHdr(lerp(1.5, PAL.e.hdr, beats.climax) * (1.0 - 0.5 * afterU))
          .setTime(t);
      }
    },
  });
}

const e = {
  upgraded: true,
  topology: 'Fault-Line Rupture',

  cast(k, m) {
    if (!m) return false;

    // Enemy hit by E: attach 800 ms fleeing exclamation crest -> 1500 ms 40% crimson ankle drag
    if (m.k === 'hit') {
      const vid = m.id;
      const vp = vid != null ? k.ent(vid) : null;
      const wx = vp && fin(vp.x) ? vp.x * S : (fin(m.x) ? m.x * S : 0);
      const wz = vp && fin(vp.y) ? vp.y * S : (fin(m.y) ? m.y * S : 0);
      if (vid != null) k.pulseRim(vid, PAL.e.hexHot, 1.35, 0.35);
      spawnFearSignifier(k, vid, wx, wz);
      return false;
    }

    // Authoritative `circle` cast: launch unified 5-beat Postmortem timeline AND return false
    // so router.js preserves authoritative telegraph.js circle + land() lifecycle
    if (m.k === 'circle') {
      const me = k.me(m);
      const cx = fin(m.x) ? m.x : me.x;
      const cy = fin(m.y) ? m.y : me.y;
      const r = m.r || 270;
      const delayMs = m.delay !== undefined ? m.delay : 150;
      if (m.sid != null) {
        recentECasts.set(m.sid, { at: nowMs(), delayMs });
        trimMap(recentECasts);
      }
      spawnPostmortem(k, m, cx, cy, r, delayMs / 1000);
      return false;
    }

    return false;
  },

  land(k, m, x, y) {
    // Deduplicate when e.cast already launched the unified 5-beat Postmortem timeline
    if (m && m.sid != null && recentECasts.has(m.sid)) {
      const rec = recentECasts.get(m.sid);
      if (nowMs() - rec.at < rec.delayMs + 350) {
        recentECasts.delete(m.sid);
        return;
      }
      recentECasts.delete(m.sid);
    }

    if (!fin(x, y)) return;
    const r = (m && m.r) || 270;
    spawnPostmortem(k, m || {}, x, y, r, 0.065);
  },
};

// ===========================================================================
// R — Rollback (`rewind`, allies) | Topology: Gravitational Singularity
// Team-wide 900 px crimson-amber magnetic tape-reel rewind vortex + ghost tapes
// ===========================================================================
function spawnRollback(k, m, cxSim, cySim, rSim) {
  const sid = m && m.sid;
  const radW = Math.max(2.0, rSim * S); // 9.00 u
  const holdDur = 0.105; // Exact 105 ms VCR tape-stop silence hold
  const climaxEnd = 0.210;
  const sustainEnd = 1.100;
  const dur = 2.000;

  // Resolve up to 6 rewound allies from authoritative m.list (3 on lite for mobile budgets)
  const maxEntries = k.lite ? 3 : 6;
  const rawList = m && Array.isArray(m.list) && m.list.length > 0 ? m.list : null;
  const entryCount = rawList ? Math.min(maxEntries, rawList.length) : 1;

  // Extract caster's rewound destination (x1, y1) when present so singularity tracks Pager's arrival
  let coreX = cxSim * S;
  let coreZ = cySim * S;
  let destX = coreX;
  let destZ = coreZ;
  if (rawList) {
    for (let i = 0; i < rawList.length; i += 1) {
      const item = rawList[i];
      if (!item) continue;
      if (item.id === sid || i === 0) {
        if (fin(item.x0, item.y0)) {
          coreX = item.x0 * S;
          coreZ = item.y0 * S;
        }
        if (fin(item.x1, item.y1)) {
          destX = item.x1 * S;
          destZ = item.y1 * S;
        }
        if (item.id === sid) break;
      }
    }
  } else {
    destX = coreX - 2.2;
  }

  // Beat 1: Strong recoil + crimson Fresnel rim pulse
  k.recoil(sid, 'r', 0.95);
  k.pulseRim(sid, PAL.r.hexMid, 1.9, 0.50);

  // Beat 2: Authoritative r = 900 px perimeter sweep via telegraph.js
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: cxSim,
      y: cySim,
      mode: 0,
      a: radW,
      ext: radW * 1.03,
      color: PAL.r.hexMid,
      delay: 0.22,
    });
  }

  k.spawnEffect({
    dur,
    buildupEnd: 0.055,
    telegraphEnd: 0.075,
    holdStart: 0.0,
    holdEnd: holdDur,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.coreX = coreX;
      d.coreZ = coreZ;
      d.destX = destX;
      d.destZ = destZ;
      d.radW = radW;
      d.holdDur = holdDur;
      d.sustainEnd = sustainEnd;
      d.climaxFired = false;
      d.baseSeed = (ctx.rng() * 77773) | 0;

      // Pre-allocate flat typed coordinate buffers for zero-alloc per-frame rewind evaluation
      d.count = entryCount;
      d.ids = new Array(entryCount);
      d.x0 = new Float32Array(entryCount);
      d.z0 = new Float32Array(entryCount);
      d.x1 = new Float32Array(entryCount);
      d.z1 = new Float32Array(entryCount);
      d.trails = new Array(entryCount);

      for (let i = 0; i < entryCount; i += 1) {
        const item = rawList ? rawList[i] : null;
        const ax0 = item && fin(item.x0) ? item.x0 * S : coreX;
        const az0 = item && fin(item.y0) ? item.y0 * S : coreZ;
        const ax1 = item && fin(item.x1) ? item.x1 * S : destX;
        const az1 = item && fin(item.y1) ? item.y1 * S : destZ;
        d.ids[i] = item ? item.id : sid;
        d.x0[i] = ax0;
        d.z0[i] = az0;
        d.x1[i] = ax1;
        d.z1[i] = az1;

        // Converging luminous crimson-amber magnetic ghost-tape ribbon per rewound ally
        d.trails[i] = ctx.trail({
          outer: PAL.r.dark,
          mid: PAL.r.mid,
          hot: PAL.r.hot,
          scrollSpeed: -6.2, // Negative scroll for reverse-scrub VCR tape rewind
          hdrBoost: 2.55,
          additive: true,
        });
      }

      // Beat 2: Authoritative r = 900 px counter-clockwise timecode perimeter dial
      d.perimeterDial = ctx.mesh('sigil', 'plane', {
        style: 1, // Clockwork / timecode dial
        spinDir: -2.2, // Counter-clockwise rewind
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.hot,
        additive: true,
      });

      // Beat 1-5: Tilted dark #380814 magnetic tape-reel singularity accretion vortex
      d.singularity = ctx.mesh('vortex', 'singularityDisc', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.mid,
        hot: PAL.r.hot,
        swirlTwist: -3.4,
        spinSpeed: -2.8, // Rewind spin
        radialSpeed: -0.65,
        flowStrength: 0.20,
        innerFade: 0.06,
        outerFade: 0.96,
        serration: 0.20,
        hdrBoost: 2.35,
        additive: false,
      });

      // Beat 1-5: Dark absorbing magnetic tape-hub core at Pager's chest
      d.tapeHub = ctx.mesh('solid', 'cylinder', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.hot,
        fresnelPower: 1.9,
        contactWidth: 0.55,
        hdrBoost: 1.8,
        additive: false,
      });

      // Beat 3-4: Counter-rotating crimson-amber magnetic-tape photon rings (3.2x HDR)
      d.photonRingA = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.hot,
        scrollSpeed: -5.4,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });
      d.photonRingB = k.lite ? null : ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.hot,
        scrollSpeed: 4.8,
        hdrBoost: 2.6,
        additive: true,
      });

      // Beat 4: DEPTH_FADE_GLSL floor contact seam beneath singularity core
      d.floorSeam = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.hot,
        fresnelPower: 2.1,
        contactWidth: 0.75,
        hdrBoost: 2.4,
        additive: true,
      });

      // Shared instanced box bank:
      //  - 2 twin magnetic tape-spool flanges at Pager chest
      //  - count * 3 frozen ghost-silhouette snapshots along each ally's tape path
      //  - count emerald-amber HP restoration spires at each ally's (x1, y1)
      //  - chevCount counter-clockwise `<<` VCR chevrons on 900 px perimeter
      const chevCount = k.lite ? 4 : 8;
      d.chevCount = chevCount;
      d.tapeProps = ctx.swarmInstanced('box', {
        mode: 'custom',
        manual: true,
        count: 2 + entryCount * 4 + chevCount,
        life: dur,
        colorA: PAL.r.mid,
        colorB: PAL.r.hot,
        hdr: 2.4,
      });

      // Shared instanced shard bank:
      //  - timecodeCount (24 desktop / 12 lite) glowing red-amber timecode shards drifting upward
      //  - entryCount * 2 cleanse-shatter shards bursting at each ally's old (x0, y0)
      const timecodeCount = k.lite ? 12 : 24;
      d.timecodeCount = timecodeCount;
      d.timecodeShards = ctx.swarmInstanced('shard', {
        mode: 'custom',
        manual: true,
        count: timecodeCount + entryCount * 2,
        life: dur,
        colorA: PAL.r.mid,
        colorB: PAL.r.hot,
        hdr: 2.35,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const snapped = t >= d.holdDur;
      const afterU = beats.aftermath;

      // Exact single-frame position snap on t >= 105 ms (zero interpolated running backward)
      const hubX = snapped ? d.destX : d.coreX;
      const hubZ = snapped ? d.destZ : d.coreZ;
      const hubY = 0.96;

      if (t < d.holdDur * 0.5) d.climaxFired = false;
      if (!d.climaxFired && snapped) {
        d.climaxFired = true;
        if (dt > 0) {
          k.bloomPulse(0.55, 0.28);
          k.lightWorld(hubX, 1.55, hubZ, PAL.r.hexMid, 20.0, 0.45);
          k.shake(0.16);

          resetImpOpts(hubX, hubY, hubZ, 0.40);
          _impOpts.washA = PAL.r.mid;
          _impOpts.washB = PAL.r.hot;
          _impOpts.shockwave = 0.26;
          _impOpts.shockDur = 0.36;
          _impOpts.chroma = 0.016;
          _impOpts.flash = 0.30;
          _impOpts.blackHoleMass = 0.30;
          _impOpts.blackHoleRadius = 0.18;
          _impOpts.impactFrame = 0.88;
          _impOpts.impactDur = 0.055;
          _impOpts.impactMode = 0; // Clockwork / VCR timecode radial dial
          k.impactPost(_impOpts);

          // Pulse Fresnel rim on every rewound ally in m.list
          for (let i = 0; i < d.count; i += 1) {
            if (d.ids[i] != null) k.pulseRim(d.ids[i], PAL.r.hexHot, 1.6, 0.35);
          }
        }
      }

      // 1. Authoritative 900 px counter-clockwise timecode perimeter dial
      if (d.perimeterDial) {
        const pOp = !snapped
          ? smoothstep(0.0, 0.03, t) * (0.90 - 0.35 * beats.holdDip)
          : (1.0 - smoothstep(0.30, 1.15, t)) * 0.68;
        const pSc = d.radW * 2.0 * (!snapped ? lerp(1.02, 0.98, beats.holdDip) : 1.0);
        d.perimeterDial
          .setVisible(pOp > 0.01)
          .setPos(d.coreX, 0.07, d.coreZ)
          .setRot(-HALF_PI, 0, -t * 1.15)
          .setScale(pSc, pSc, 1)
          .setOpacity(pOp)
          .setTime(t * 1.4);
      }

      // 2. Tilted dark #380814 magnetic tape-reel singularity core (20% inward pinch during 105 ms hold)
      if (d.singularity) {
        const pinch = !snapped ? (1.0 - 0.20 * beats.holdDip) : 1.0;
        const pop = snapped ? easeOutExpo(remap(t, d.holdDur, 0.28)) : smoothstep(0.0, 0.055, t);
        const sRad = (snapped ? lerp(1.25, 2.55, pop) : 1.45) * pinch * (1.0 - 0.35 * afterU);
        const sOp = (snapped ? 0.96 * (1.0 - afterU) : 0.85) * smoothstep(0.0, 0.025, t);
        d.singularity
          .setVisible(sOp > 0.01)
          .setPos(hubX, 0.22 + (snapped ? 0.14 : 0.0), hubZ)
          .setRot(0.24, -t * 3.6, -0.14)
          .setScale(sRad, 1.05, sRad)
          .setOpacity(sOp)
          .setDissolve(afterU)
          .setHdr(lerp(1.5, PAL.r.hdr, beats.climax) * (1.0 - 0.55 * beats.holdDip))
          .setTime(t);
      }

      // 3. Dark absorbing magnetic tape-hub at Pager chest
      if (d.tapeHub) {
        const pinch = !snapped ? (1.0 - 0.20 * beats.holdDip) : 1.0;
        const hOp = (1.0 - smoothstep(0.65, 1.0, afterU)) * smoothstep(0.0, 0.03, t);
        const sc = (snapped ? 0.62 : 0.48) * pinch * (1.0 - 0.45 * afterU);
        d.tapeHub
          .setVisible(hOp > 0.01)
          .setPos(hubX, hubY, hubZ)
          .setRot(0.24, -t * 5.2, -0.14)
          .setScale(sc, sc * 0.28, sc)
          .setOpacity(hOp * 0.94)
          .setDissolve(afterU)
          .setHdr(lerp(1.25, 2.4, beats.climax))
          .setTime(t);
      }

      // 4. Counter-rotating magnetic-tape photon rings
      if (d.photonRingA) {
        const u = remap(t, d.holdDur, 1.65);
        const op = snapped ? (1.0 - smoothstep(0.55, 1.0, u)) * 0.95 : smoothstep(0.0, 0.04, t) * 0.55 * (1.0 - 0.5 * beats.holdDip);
        const sc = snapped ? lerp(0.85, 2.35, easeOutExpo(remap(t, d.holdDur, 0.35))) * (1.0 - 0.28 * afterU) : 1.15 * (1.0 - 0.20 * beats.holdDip);
        d.photonRingA
          .setVisible(op > 0.01)
          .setPos(hubX, hubY, hubZ)
          .setRot(0.45, -t * 5.4, -0.25)
          .setScale(sc, 0.85, sc)
          .setOpacity(op)
          .setDissolve(afterU)
          .setHdr(lerp(1.65, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      if (d.photonRingB) {
        const u = remap(t, d.holdDur, 1.55);
        const op = snapped ? (1.0 - smoothstep(0.50, 1.0, u)) * 0.85 : 0;
        const sc = lerp(0.65, 1.85, easeOutExpo(remap(t, d.holdDur, 0.32))) * (1.0 - 0.30 * afterU);
        d.photonRingB
          .setVisible(op > 0.01)
          .setPos(hubX, hubY + 0.08, hubZ)
          .setRot(-0.52, t * 4.4, 0.32)
          .setScale(sc, 0.72, sc)
          .setOpacity(op)
          .setDissolve(afterU)
          .setHdr(lerp(1.5, 2.8, beats.climax))
          .setTime(t);
      }

      // 5. DEPTH_FADE_GLSL floor contact seam beneath singularity core
      if (d.floorSeam) {
        const op = snapped ? (1.0 - smoothstep(0.45, 1.0, afterU)) * 0.72 : 0;
        const sc = lerp(0.65, 2.45, easeOutExpo(remap(t, d.holdDur, 0.34))) * (1.0 - 0.2 * afterU);
        d.floorSeam
          .setVisible(op > 0.01)
          .setPos(hubX, 0.04, hubZ)
          .setScale(sc, 0.45 * (1.0 - afterU * 0.6), sc)
          .setOpacity(op)
          .setDissolve(afterU)
          .setHdr(lerp(1.4, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      // 6. Converging luminous magnetic ghost-tape ribbons spooling backward from (x0,y0) -> (x1,y1)
      const reelIn = smoothstep(d.sustainEnd, dur - 0.08, t);
      const tapeOp = !snapped
        ? smoothstep(0.0, 0.04, t) * 0.28 * (1.0 - 0.5 * beats.holdDip)
        : (1.0 - smoothstep(0.70, 1.0, afterU)) * 0.95;

      for (let i = 0; i < d.count; i += 1) {
        const tr = d.trails[i];
        if (!tr) continue;
        const ax0 = d.x0[i];
        const az0 = d.z0[i];
        const ax1 = d.x1[i];
        const az1 = d.z1[i];
        const spanDist = Math.hypot(ax1 - ax0, az1 - az0);
        if (spanDist < 0.20 || tapeOp <= 0.01) {
          tr.setVisible(false);
          continue;
        }
        const archY = Math.min(1.35, 0.35 + spanDist * 0.12);
        const startU = snapped ? reelIn : 0.0;
        const endU = snapped ? 1.0 : lerp(0.15, 0.95, clamp01(t / d.holdDur));
        populateRewindTape(
          tr,
          ax0, 0.85, az0,
          ax1, 0.85, az1,
          startU, endU,
          archY,
          snapped ? 0.32 * (1.0 - 0.45 * afterU) : 0.14,
          14,
          ctx.cameraPos,
        );
        tr.setOpacity(tapeOp)
          .setDissolve(afterU * 0.9)
          .setHdr(lerp(1.6, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      // 7. Instanced box bank: twin spools + 3 frozen ghost silhouettes per ally + HP spires + perimeter `<<` chevrons
      if (d.tapeProps) {
        let idx = 0;

        // 7a. Twin backup magnetic tape-spool flanges orbiting Pager's chest
        const spoolFade = (1.0 - afterU) * smoothstep(0.0, 0.03, t);
        const spoolR = 0.58 * (!snapped ? (1.0 - 0.20 * beats.holdDip) : 1.0);
        for (let s = 0; s < 2; s += 1) {
          const ang = s * PI - t * 4.8;
          d.tapeProps.setInstance(
            idx++,
            hubX + Math.cos(ang) * spoolR, hubY + 0.10, hubZ + Math.sin(ang) * spoolR,
            0.24, ang, 0,
            0.28 * spoolFade, 0.09 * spoolFade, 0.28 * spoolFade,
            s === 0 ? PAL.r.hexMid : PAL.r.hexHot, lerp(1.5, 2.7, beats.climax),
          );
        }

        // 7b. Per-ally: 3 frozen ghost-silhouette snapshots along each tape path + emerald-amber HP spire at (x1, y1)
        for (let i = 0; i < d.count; i += 1) {
          const ax0 = d.x0[i];
          const az0 = d.z0[i];
          const ax1 = d.x1[i];
          const az1 = d.z1[i];
          const yaw = Math.atan2(ax1 - ax0, az1 - az0);

          for (let g = 0; g < 3; g += 1) {
            const baseU = 0.22 + g * 0.28;
            const ghostU = snapped ? lerp(baseU, 1.0, easeInQuad(reelIn)) : baseU;
            const gx = lerp(ax0, ax1, ghostU);
            const gz = lerp(az0, az1, ghostU);
            const gFade = snapped
              ? (1.0 - smoothstep(0.55, 0.96, reelIn)) * (0.45 + 0.22 * g)
              : smoothstep(0.0, 0.05, t) * 0.35;
            const gCol = g === 2 ? PAL.r.hexHot : PAL.r.hexMid;
            const gHdr = g === 2 ? lerp(1.8, 2.9, beats.climax) : 1.7;

            d.tapeProps.setInstance(
              idx++,
              gx, 0.72 * gFade, gz,
              0, yaw, 0,
              0.30 * gFade, 1.25 * gFade, 0.14 * gFade,
              gCol, gHdr,
            );
          }

          // Luminous destination anchor (Beat 1-3a) -> Emerald-amber HP restoration spire at (x1, y1) (Beat 3b-4)
          if (!snapped) {
            const aPop = smoothstep(0.0, 0.04, t) * (0.75 + 0.25 * Math.sin(t * 28.0));
            d.tapeProps.setInstance(
              idx++,
              ax1, 0.55, az1,
              0, -t * 3.0, 0,
              0.24 * aPop, 1.05 * aPop, 0.24 * aPop,
              PAL.r.hexHot, 2.1,
            );
          } else {
            const hU = remap(t, d.holdDur, 0.95);
            const hFade = 1.0 - smoothstep(0.45, 1.0, hU);
            const hLift = easeOutExpo(clamp01(hU * 2.2));
            d.tapeProps.setInstance(
              idx++,
              ax1, 0.95 * hLift, az1,
              0, -t * 4.0, 0,
              0.34 * hFade, 1.85 * hFade * hLift, 0.34 * hFade,
              hU < 0.25 ? PAL.r.hexHot : PAL.r.hexHeal,
              lerp(2.8, 1.4, hU),
            );
          }
        }

        // 7c. Counter-clockwise `<<` VCR rewind chevrons around the exact 900 px perimeter
        const chevFade = !snapped
          ? smoothstep(0.0, 0.03, t)
          : (1.0 - smoothstep(0.25, 1.05, t));
        for (let c = 0; c < d.chevCount; c += 1) {
          const ang = (c / d.chevCount) * TAU - t * 1.4;
          const cx = d.coreX + Math.cos(ang) * d.radW;
          const cz = d.coreZ + Math.sin(ang) * d.radW;
          d.tapeProps.setInstance(
            idx++,
            cx, 0.24, cz,
            0, -ang, 0.45,
            0.14 * chevFade, 0.42 * chevFade, 0.48 * chevFade,
            (c & 1) === 0 ? PAL.r.hexHot : PAL.r.hexMid,
            lerp(1.6, 2.6, beats.climax),
          );
        }
      }

      // 8. Instanced shard bank: 24 glowing red-amber timecode shards + cleanse shatters at old (x0, y0)
      if (d.timecodeShards) {
        let sIdx = 0;

        // 8a. 24 seeded glowing red-amber timecode shards drifting upward and fading in Beat 4-5
        const tcFade = snapped ? (1.0 - smoothstep(0.65, 1.0, afterU)) : 0;
        const postT = Math.max(0, t - d.holdDur);
        for (let i = 0; i < d.timecodeCount; i += 1) {
          if (!snapped || tcFade <= 0.01) {
            d.timecodeShards.setInstance(sIdx++, 0, -9, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexMid, 0);
            continue;
          }
          const h0 = hash01(d.baseSeed, i * 3 + 0);
          const h1 = hash01(d.baseSeed, i * 3 + 1);
          const h2 = hash01(d.baseSeed, i * 3 + 2);
          const allyIdx = i % d.count;
          const baseX = d.x1[allyIdx];
          const baseZ = d.z1[allyIdx];
          const orbitAng = h0 * TAU - postT * (1.8 + h1 * 1.6);
          const orbitR = (0.35 + h1 * 1.55) * (0.45 + 0.55 * easeOutExpo(clamp01(postT * 2.5)));
          const riseY = 0.22 + postT * (0.85 + h2 * 1.15);
          const sc = (0.11 + 0.09 * h2) * tcFade * smoothstep(0.0, 0.12, postT);
          const isHot = (i % 3) === 0;

          d.timecodeShards.setInstance(
            sIdx++,
            baseX + Math.cos(orbitAng) * orbitR, riseY, baseZ + Math.sin(orbitAng) * orbitR,
            postT * 2.4 + i, orbitAng, postT * 1.8,
            sc * 0.75, sc * 1.45, sc * 0.35,
            isHot ? PAL.r.hexHot : PAL.r.hexMid,
            isHot ? lerp(1.9, 3.0, beats.climax) * tcFade : 1.65 * tcFade,
          );
        }

        // 8b. Crisp cleanse-shatter bursts exploding at each ally's old (x0, y0) on exact rewind snap
        const cU = remap(t, d.holdDur, d.holdDur + 0.45);
        const cVis = snapped && cU < 1.0;
        for (let i = 0; i < d.count; i += 1) {
          for (let j = 0; j < 2; j += 1) {
            if (!cVis) {
              d.timecodeShards.setInstance(sIdx++, 0, -9, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexHot, 0);
              continue;
            }
            const ang = (i * 1.7 + j * PI) + cU * 2.4;
            const rOut = 0.20 + easeOutExpo(cU) * 1.35;
            const sc = (1.0 - cU) * 0.22;
            d.timecodeShards.setInstance(
              sIdx++,
              d.x0[i] + Math.cos(ang) * rOut, 0.75 + Math.sin(cU * PI) * 0.65, d.z0[i] + Math.sin(ang) * rOut,
              cU * 6.0, ang, cU * 4.0,
              sc, sc * 1.5, sc * 0.5,
              j === 0 ? PAL.r.hexHot : PAL.r.hexHeal,
              2.5 * (1.0 - cU * 0.5),
            );
          }
        }
      }
    },
  });
}

const r = {
  upgraded: true,
  topology: 'Gravitational Singularity',

  cast(k, m) {
    if (!m) return false;

    // Authoritative `rewind` cast: return true so router.js does not double-spawn legacy teleport/dashTrail
    if (m.k === 'rewind') {
      const me = k.me(m);
      const cx = fin(m.x) ? m.x : me.x;
      const cy = fin(m.y) ? m.y : me.y;
      const rad = m.r || 900;
      spawnRollback(k, m, cx, cy, rad);
      return true;
    }

    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const rad = (m && m.r) || 900;
    spawnRollback(k, m || {}, x, y, rad);
  },
};

export default { atk, q, w, e, r };

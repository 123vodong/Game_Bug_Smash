/**
 * Champion AAA 3D VFX Module: Cache (`cache`) — the Data Engineer.
 *
 * Implements all locked 3D silhouettes, programmer-office data-engineering motifs,
 * 3-value HDR selective-bloom palettes (hot cores > 1.05), 5-beat choreography
 * (50-110ms pre-impact hold + climax), depth-softened shaders, and bone/socket anchors:
 *  - AA : Linear Rail                — L1 memory-block slug + twin stepped bus-line tracers + 4 orthogonal RAM-bit sparks
 *  - Q  : Linear Rail                — articulated 3-cartridge Batch Job train + crimson Stale stacks (1-3) + CD-refund tick
 *  - W  : Curved Refractive Dome/Wall — twin offset holographic mirror-buffer panels (5s arm, Q/E ghost capture, 1.2s echoFire replay)
 *  - E  : Orthogonal Cage            — active/standby server-rack failover cube swap + 600ms untargetable glass cage
 *  - R  : Linear Rail                — 2100x115px crimson-indigo Full Table Scan comb (9/5 teeth) + scaled Stale purge detonations
 *
 * Plain JavaScript ES module (Three.js r160), zero Math.random(), zero per-frame
 * heap allocations, and deterministic parametric evaluateAt(t) scrubbability.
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
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const PI = Math.PI;
const TAU = PI * 2;
const HALF_PI = PI * 0.5;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#121938',
    mid: '#5C7CFA',
    core: '#E0ECFF',
    hexDark: 0x121938,
    hexMid: 0x5c7cfa,
    hexCore: 0xe0ecff,
    hdr: 2.1,
  },
  q: {
    dark: '#161E42',
    mid: '#5C7CFA',
    core: '#D6E4FF',
    hexDark: 0x161e42,
    hexMid: 0x5c7cfa,
    hexCore: 0xd6e4ff,
    staleStr: '#D64545',
    staleDark: '#3B0E14',
    staleCore: '#FFE8EC',
    staleHex: 0xd64545,
    hdr: 2.6,
  },
  w: {
    dark: '#1F1B47',
    mid: '#91A7FF',
    core: '#FFFFFF',
    hexDark: 0x1f1b47,
    hexMid: 0x91a7ff,
    hexCore: 0xffffff,
    hdr: 2.5,
  },
  e: {
    dark: '#141D3D',
    mid: '#748FFC',
    core: '#FFFFFF',
    hexDark: 0x141d3d,
    hexMid: 0x748ffc,
    hexCore: 0xffffff,
    untargetHex: 0xd8f0ff,
    hdr: 2.7,
  },
  r: {
    dark: '#3B0E14',
    mid: '#D64545',
    core: '#FFE8EC',
    indigoStr: '#5C7CFA',
    hexDark: 0x3b0e14,
    hexMid: 0xd64545,
    hexCore: 0xffe8ec,
    hexIndigo: 0x5c7cfa,
    hdr: 3.1,
  },
};

// Module-level pre-allocated scratch vectors & options (strict zero per-frame alloc)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vPost = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _trailPt = new THREE.Vector3();

const _lOpts = {
  seed: 1,
  jitter: 0.14,
  widthStart: 0.10,
  widthEnd: 0.05,
  archY: 0,
};

const _impOpts = {
  worldPos: _vPost,
  dur: 0.30,
  washA: '#91A7FF',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.30,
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
  _impOpts.dur = 0.30;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.30;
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

// Pre-allocated orthogonal unit offsets for AA 4 cubic RAM-bit sparks (+X, -X, +Z, -Z)
const ORTHO_DX = [1, -1, 0, 0];
const ORTHO_DZ = [0, 0, 1, -1];

// Pre-allocated 12 cube edges for holographic E failover ghost inside W mirror panels
const CUBE_EA = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3];
const CUBE_EB = [1, 2, 3, 0, 5, 6, 7, 4, 4, 5, 6, 7];
const CUBE_VX = [-0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5];
const CUBE_VY = [-0.5, -0.5, -0.5, -0.5, 0.5, 0.5, 0.5, 0.5];
const CUBE_VZ = [-0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5];

// Active per-entity state registries (bounded, recycled cleanly on expiry/dispose)
const activeStaleMarks = new Map(); // victimId -> { stacks, handle, expiresAtMs }
const activeEchoes = new Map();     // sid -> echoState record
const pendingEchoCopies = new Map(); // sid -> { slot, atMs }

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function hasBuffToken(buffs, token) {
  if (!buffs) return false;
  const s = String(buffs);
  return s === token || s.startsWith(token + ',') || s.endsWith(',' + token) || s.includes(',' + token + ',');
}

function resolveAimDir(k, m, outVec) {
  if (m && fin(m.dx) && fin(m.dy)) {
    const l = Math.hypot(m.dx, m.dy);
    if (l > 1e-4) {
      outVec.set(m.dx / l, 0, m.dy / l);
      return outVec;
    }
  }
  if (m && fin(m.x0, m.y0, m.x1, m.y1)) {
    const dx = m.x1 - m.x0;
    const dz = m.y1 - m.y0;
    const l = Math.hypot(dx, dz);
    if (l > 1e-4) {
      outVec.set(dx / l, 0, dz / l);
      return outVec;
    }
  }
  if (m && fin(m.a)) {
    outVec.set(Math.cos(m.a), 0, Math.sin(m.a));
    return outVec;
  }
  if (m && m.sid != null) {
    const basis = k.socketBasis(m.sid, 'weapon_tip', _v1, _dir);
    const l = Math.hypot(basis.dir.x, basis.dir.z);
    if (l > 1e-4) {
      outVec.set(basis.dir.x / l, 0, basis.dir.z / l);
      return outVec;
    }
  }
  outVec.set(1, 0, 0);
  return outVec;
}

/**
 * Analytically populates a dynamic ribbon trail along [headU - spanU, headU]
 * with optional lateral offset so stepped bus-line tracers are 100% scrubbable.
 */
function populateBusTrail(trail, ox, oy, oz, ex, ey, ez, headU, spanU, steps, width, camPos, latX, latZ) {
  if (!trail) return;
  const u1 = clamp01(headU);
  const u0 = clamp01(headU - spanU);
  if (u1 <= u0 + 1e-4 || width <= 1e-4) {
    trail.setVisible(false);
    return;
  }
  _trailPt.set(lerp(ox, ex, u0) + latX, lerp(oy, ey, u0), lerp(oz, ez, u0) + latZ);
  trail.reset(_trailPt);
  const count = steps > 1 ? steps : 5;
  for (let i = 1; i <= count; i += 1) {
    const f = i / count;
    const u = lerp(u0, u1, f);
    // Stepped bus-line notch modulation along trail width
    const notch = (i & 1) === 0 ? 1.0 : 0.74;
    _trailPt.set(lerp(ox, ex, u) + latX, lerp(oy, ey, u), lerp(oz, ez, u) + latZ);
    trail.push(_trailPt, camPos, width * notch);
  }
  trail.setVisible(true);
}

/**
 * Places an oriented 3D rectangular bar inside a custom InstancedMesh 'box' bank
 * connecting (ax, ay, az) -> (bx, by, bz) with zero allocations.
 */
function placeBarInstance(group, idx, ax, ay, az, bx, by, bz, sx, sy, colorHex, hdr) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len <= 1e-4 || sx <= 1e-4 || sy <= 1e-4) {
    group.setInstance(idx, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    return;
  }
  const invLen = 1 / len;
  const ux = dx * invLen;
  const uy = dy * invLen;
  const uz = dz * invLen;
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const mz = (az + bz) * 0.5;
  const ry = Math.asin(ux < -1 ? -1 : ux > 1 ? 1 : ux);
  const rx = Math.atan2(-uy, uz);
  group.setInstance(idx, mx, my, mz, rx, ry, 0, sx, sy, len, colorHex, hdr);
}

function hideInstances(group, fromIdx, toIdx) {
  if (!group) return;
  for (let i = fromIdx; i < toIdx; i += 1) {
    group.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  }
}

// ---------------------------------------------------------------------------
// Shared System A: Stale Stack Tracker (1-3 Crimson Memory-Address Bars)
// ---------------------------------------------------------------------------

function applyStaleMark(k, victimId, fallbackWx, fallbackWz) {
  if (victimId == null) return;
  const now = nowMs();
  let stacks = 1;
  const prev = activeStaleMarks.get(victimId);
  if (prev) {
    if (prev.expiresAtMs > now) {
      stacks = Math.min(3, prev.stacks + 1);
    }
    if (prev.handle && prev.handle.isAlive()) {
      prev.handle.stop();
    }
    activeStaleMarks.delete(victimId);
  }

  const dur = 6.0;
  const rec = { stacks, handle: null, expiresAtMs: now + dur * 1000 };

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.04,
    holdEnd: 0.09,
    climaxEnd: 0.20,
    sustainEnd: 5.55,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.stacks = stacks;
      d.wx = fallbackWx;
      d.wy = 1.72;
      d.wz = fallbackWz;

      // 3 stacked crimson memory-address bars + 3 right-hand address chevron tabs (6 instances)
      d.bars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 6,
        life: dur,
        colorA: PAL.q.staleStr,
        colorB: PAL.q.staleCore,
        hdr: 1.5,
      });

      // Crisp orthogonal Stale read-out reticle hovering above head
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.2,
        primary: PAL.q.staleStr,
        secondary: PAL.q.mid,
        core: PAL.q.staleCore,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      let dead = false;
      if (d.vid != null) {
        const ent = k.ent(d.vid);
        if (ent && (ent.dead || ent.alive === false)) {
          dead = true;
        } else if (ent) {
          k.socketPos(d.vid, 'head', _v0);
          d.wx = _v0.x;
          d.wy = _v0.y + 0.34;
          d.wz = _v0.z;
        }
      }

      const fade = dead ? 0 : (1 - beats.aftermath);
      const bob = Math.sin(t * 4.2) * 0.035;
      const snap = 1.0 + 0.26 * beats.climax - 0.14 * beats.holdDip;
      const yaw = Math.floor(t * 16) * 0.08;

      if (d.reticle) {
        const rScl = (0.58 + 0.10 * d.stacks) * snap;
        d.reticle
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy + bob, d.wz)
          .setRot(-HALF_PI, 0, yaw)
          .setScale(rScl, rScl, 1)
          .setOpacity(clamp01(fade * (0.62 + 0.55 * beats.climax)))
          .setTime(t);
      }

      if (d.bars) {
        if (fade <= 0.01) {
          hideInstances(d.bars, 0, 6);
        } else {
          for (let i = 0; i < 3; i += 1) {
            const active = i < d.stacks;
            if (!active) {
              d.bars.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
              d.bars.setInstance(i + 3, 0, 0, 0, 0, 0, 0, 0, 0, 0);
              continue;
            }
            const isTop = i === d.stacks - 1;
            const barY = d.wy + 0.10 + i * 0.14 + bob;
            const barW = (0.48 + i * 0.06) * snap * fade;
            const barH = 0.055 * fade;
            const barD = 0.075 * fade;
            const hdrBar = isTop ? (1.45 + 1.15 * beats.climax) : 1.18;
            const colBar = isTop && beats.climax > 0.25 ? PAL.r.hexCore : PAL.q.staleHex;

            d.bars.setInstance(i, d.wx, barY, d.wz, 0, yaw * 0.5, 0, barW, barH, barD, colBar, hdrBar);
            // Bright memory-address index chevron cap on the right end of each bar
            const capX = d.wx + Math.cos(-yaw * 0.5) * (barW * 0.58);
            const capZ = d.wz + Math.sin(-yaw * 0.5) * (barW * 0.58);
            d.bars.setInstance(
              i + 3,
              capX,
              barY,
              capZ,
              0,
              yaw * 0.5 + 0.785,
              0,
              0.09 * fade * snap,
              0.075 * fade,
              0.09 * fade * snap,
              PAL.r.hexCore,
              1.65 + 0.9 * beats.climax,
            );
          }
        }
      }
    },
    onDispose() {
      const cur = activeStaleMarks.get(victimId);
      if (cur && cur.handle === handle) {
        activeStaleMarks.delete(victimId);
      }
    },
  });

  rec.handle = handle;
  activeStaleMarks.set(victimId, rec);
}

function consumeStaleStacks(k, victimId) {
  if (victimId == null) return 0;
  let stacks = 0;
  const now = nowMs();
  const rec = activeStaleMarks.get(victimId);
  if (rec) {
    if (rec.expiresAtMs > now) stacks = rec.stacks;
    if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
    activeStaleMarks.delete(victimId);
  }
  if (stacks === 0) {
    const ent = k.ent(victimId);
    if (ent && hasBuffToken(ent.buffs, 'stale')) {
      stacks = 1;
    }
  }
  return stacks;
}

/**
 * Secondary 3.0x HDR crimson-white purge burst when R Full Table Scan detonates
 * 1-3 Stale stacks, scaled strictly by 1.0x / 1.3x / 1.6x.
 */
function spawnStalePurgeDetonation(k, wx, wy, wz, stacks, victimId) {
  const clampedStacks = stacks >= 3 ? 3 : stacks === 2 ? 2 : 1;
  const scaleMul = 1.0 + (clampedStacks - 1) * 0.30; // 1.0x / 1.3x / 1.6x
  const dur = 0.56 + (clampedStacks - 1) * 0.08;
  const holdEnd = 0.055;

  if (victimId != null) {
    k.pulseRim(victimId, PAL.r.hexMid, 1.45 + clampedStacks * 0.28, 0.32);
  }

  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd,
    climaxEnd: holdEnd + 0.10,
    sustainEnd: holdEnd + 0.24,
    hdrPeak: 3.0,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Imploding -> detonating crimson memory-address cage
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        hdrBoost: 2.6,
        contactWidth: 0.60,
        additive: false,
      });

      // Depth-softened purge shock dome
      d.dome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.0,
        contactWidth: 0.65,
        hdrBoost: 2.4,
        additive: true,
      });

      // Orthogonal crimson register-purge sigil
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -2.2,
        primary: PAL.r.mid,
        secondary: PAL.r.indigoStr,
        core: PAL.r.core,
      });

      // Crimson-white address block shrapnel
      d.blocks = ctx.burstInstanced('box', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? (4 + clampedStacks * 2) : (8 + clampedStacks * 4),
        delay: holdEnd,
        life: 0.42,
        speedMin: 2.4 * scaleMul,
        speedMax: 6.0 * scaleMul,
        upMin: 1.4,
        upMax: 3.8,
        gravity: 9.2,
        scaleMin: 0.08 * scaleMul,
        scaleMax: 0.16 * scaleMul,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.6,
      });

      d.glints = ctx.burstInstanced('glint', {
        origin: { x: wx, y: wy, z: wz },
        count: k.lite ? 4 : 8,
        delay: holdEnd,
        life: 0.24,
        speedMin: 1.5 * scaleMul,
        speedMax: 4.5 * scaleMul,
        upMin: 0.4,
        upMax: 2.2,
        gravity: 1.5,
        scaleMin: 0.22 * scaleMul,
        scaleMax: 0.44 * scaleMul,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 3.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < holdEnd * 0.5) d.climaxFired = false;
      if (!d.climaxFired && t >= holdEnd) {
        d.climaxFired = true;
        k.lightWorld(wx, wy + 0.45, wz, PAL.r.hexMid, 10 + clampedStacks * 3, 0.24);
        if (clampedStacks >= 2) k.bloomPulse(0.52, 0.16);
      }

      const postU = clamp01((t - holdEnd) / Math.max(0.05, dur - holdEnd));
      const fade = 1 - beats.aftermath;

      if (d.cage) {
        const pinch = t < holdEnd
          ? lerp(0.95, 0.42, easeInQuad(remap(t, 0, holdEnd)))
          : lerp(0.45, 1.55, easeOutExpo(postU));
        const s = pinch * scaleMul;
        d.cage
          .setPos(wx, Math.max(0.04, wy - s * 0.5), wz)
          .setRot(0, postU * 1.4 + 0.785, 0)
          .setScale(s, s, s)
          .setOpacity(clamp01(fade * 0.95))
          .setDissolve(beats.aftermath)
          .setHdr(1.6 + beats.climax * 1.4)
          .setTime(t);
      }

      if (d.dome) {
        const visible = t >= holdEnd && fade > 0.01;
        const r = lerp(0.28, 1.65, easeOutCubic(postU)) * scaleMul;
        d.dome
          .setVisible(visible)
          .setPos(wx, 0.04, wz)
          .setScale(r, r * 1.05, r)
          .setOpacity(clamp01((1 - postU) * 0.92))
          .setDissolve(beats.aftermath)
          .setHdr(2.0 + beats.climax * 1.0)
          .setTime(t);
      }

      if (d.sigil) {
        const s = lerp(0.55, 2.05, easeOutExpo(postU)) * scaleMul;
        d.sigil
          .setPos(wx, 0.09, wz)
          .setRot(-HALF_PI, 0, t * 2.4)
          .setScale(s, s, 1)
          .setOpacity(clamp01((t < holdEnd ? 0.55 : (1 - postU)) * 1.15))
          .setTime(t);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Shared System B: W Cache Line Echo State Machine (5s Arm + 1.2s Replay)
// ---------------------------------------------------------------------------

function isEchoReplayPending(sid, slot) {
  if (sid == null) return false;
  const rec = pendingEchoCopies.get(sid);
  if (!rec) return false;
  const age = nowMs() - rec.atMs;
  if (age > 350) {
    pendingEchoCopies.delete(sid);
    return false;
  }
  if (!rec.slot || rec.slot === slot) {
    pendingEchoCopies.delete(sid);
    return true;
  }
  return false;
}

function recordEchoSkill(k, sid, slot, dx, dz) {
  if (sid == null || (slot !== 'q' && slot !== 'e')) return;
  let rec = activeEchoes.get(sid);
  if (rec && rec.phase === 'armed' && rec.handle && rec.handle.isAlive()) {
    rec.phase = 'recording';
    rec.recordedSlot = slot;
    rec.recordedDx = dx;
    rec.recordedDz = dz;
    rec.recordStartT = rec.lastT;
    return;
  }
  // Fallback if live sim armed kit:echo:1 without routing slot:'w' through w.cast
  const tags = k.kitTags(sid);
  if (tags && tags.echo === '1') {
    const started = spawnWCacheLine(k, { sid, ms: 1650 }, slot, dx, dz);
    if (started) {
      started.phase = 'recording';
      started.recordedSlot = slot;
      started.recordedDx = dx;
      started.recordedDz = dz;
      started.recordStartT = 0.08;
    }
  }
}

function spawnWEchoFireClimax(k, sid, slot, fallbackX, fallbackZ) {
  const dur = 0.52;
  const pinchEnd = 0.055; // 55ms refractive pinch before double-exposure replay burst

  if (sid != null) {
    k.socketPos(sid, 'chest', _v0);
  } else {
    _v0.set(fallbackX, 0.85, fallbackZ);
  }
  const ox = _v0.x;
  const oy = _v0.y;
  const oz = _v0.z;

  if (sid != null) {
    k.pulseRim(sid, PAL.w.hexMid, 1.55, 0.28);
  }

  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.01,
    holdEnd: pinchEnd,
    climaxEnd: pinchEnd + 0.09,
    sustainEnd: pinchEnd + 0.18,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = ox;
      d.wy = oy;
      d.wz = oz;
      d.climaxFired = false;

      // Twin shattering curved refractive mirror panels
      d.panelL = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 1.9,
        contactWidth: 0.55,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });
      d.panelR = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 1.9,
        contactWidth: 0.55,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });

      // Double-exposure refractive burst ring
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 2.0,
        primary: PAL.w.mid,
        secondary: PAL.q.mid,
        core: PAL.w.core,
      });

      // 10 seeded periwinkle mirror-buffer shards shattering along horizontal scanlines
      d.shards = ctx.burstInstanced('shard', {
        origin: { x: ox, y: oy, z: oz },
        count: k.lite ? 6 : 10,
        delay: pinchEnd,
        life: 0.45,
        spreadRadius: 0.55,
        speedMin: 1.8,
        speedMax: 4.8,
        upMin: 0.6,
        upMax: 2.4,
        gravity: 6.5,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 2.3,
      });

      d.glints = ctx.burstInstanced('glint', {
        origin: { x: ox, y: oy, z: oz },
        count: k.lite ? 4 : 8,
        delay: pinchEnd,
        life: 0.24,
        spreadRadius: 0.35,
        speedMin: 1.2,
        speedMax: 3.6,
        upMin: 0.3,
        upMax: 1.6,
        gravity: 0.5,
        scaleMin: 0.20,
        scaleMax: 0.38,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      let yaw = 0;
      if (d.sid != null && k.ent(d.sid)) {
        const basis = k.socketBasis(d.sid, 'chest', _v0, _dir);
        d.wx = basis.pos.x;
        d.wy = basis.pos.y;
        d.wz = basis.pos.z;
        yaw = Math.atan2(basis.dir.x, basis.dir.z);
      }

      if (t < pinchEnd * 0.5) d.climaxFired = false;
      if (!d.climaxFired && t >= pinchEnd) {
        d.climaxFired = true;
        k.lightWorld(d.wx, d.wy + 0.35, d.wz, PAL.w.hexMid, 10, 0.22);
        k.bloomPulse(0.46, 0.18);
        clearImpactOpts();
        _vPost.set(d.wx, d.wy, d.wz);
        _impOpts.dur = 0.26;
        _impOpts.washA = PAL.w.mid;
        _impOpts.washB = PAL.w.core;
        _impOpts.chroma = 0.14;
        _impOpts.bubbleDistort = 0.14;
        _impOpts.bubbleRadius = 0.22;
        _impOpts.flash = 0.14;
        k.impactPost(_impOpts);
      }

      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const inPinch = t < pinchEnd;
      const postU = clamp01((t - pinchEnd) / (dur - pinchEnd));
      const flankDist = inPinch
        ? lerp(0.72, 0.40, easeInQuad(remap(t, 0, pinchEnd)))
        : lerp(0.42, 1.28, easeOutExpo(postU));
      const dissolve = smoothstep(0.08, 0.92, postU);
      const op = inPinch ? 0.95 : (1 - postU) * 0.95;
      const hdr = inPinch ? 1.8 : lerp(PAL.w.hdr, 0.85, postU);

      if (d.panelL) {
        d.panelL
          .setVisible(op > 0.01)
          .setPos(d.wx - rightX * flankDist, d.wy, d.wz - rightZ * flankDist)
          .setRot(0, yaw, HALF_PI)
          .setScale(0.62 * (1 + 0.25 * beats.climax), 0.36, 0.52)
          .setOpacity(op)
          .setDissolve(dissolve)
          .setHdr(hdr)
          .setTime(t);
      }
      if (d.panelR) {
        d.panelR
          .setVisible(op > 0.01)
          .setPos(d.wx + rightX * flankDist, d.wy, d.wz + rightZ * flankDist)
          .setRot(0, yaw, -HALF_PI)
          .setScale(0.62 * (1 + 0.25 * beats.climax), 0.36, 0.52)
          .setOpacity(op)
          .setDissolve(dissolve)
          .setHdr(hdr)
          .setTime(t);
      }
      if (d.sigil) {
        const s = inPinch ? lerp(1.1, 0.65, remap(t, 0, pinchEnd)) : lerp(0.75, 2.2, easeOutExpo(postU));
        d.sigil
          .setVisible(op > 0.01)
          .setPos(d.wx, 0.08, d.wz)
          .setRot(-HALF_PI, 0, yaw + postU * 1.4)
          .setScale(s, s, 1)
          .setOpacity(clamp01(op * (0.75 + 0.55 * beats.climax)))
          .setTime(t);
      }
    },
  });
}

function triggerEchoFire(k, m) {
  const sid = m && m.sid;
  const slot = m && (m.slot === 'q' || m.slot === 'e') ? m.slot : null;
  if (sid != null) {
    pendingEchoCopies.set(sid, { slot, atMs: nowMs() });
    const rec = activeEchoes.get(sid);
    if (rec) {
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      activeEchoes.delete(sid);
    }
  }
  const me = k.me(m || {});
  spawnWEchoFireClimax(k, sid, slot, me.x * S, me.y * S);
  return true;
}

function spawnWCacheLine(k, m, initialRecordedSlot = null, initDx = 1, initDz = 0) {
  const sid = m && m.sid;
  if (sid != null) {
    const prev = activeEchoes.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) {
      prev.handle.stop();
    }
    activeEchoes.delete(sid);
  }

  const armSec = Math.max(0.8, Math.min(8.0, (m && fin(m.ms) ? m.ms : 5000) / 1000));
  const recordWindowSec = 1.20;
  const coolSec = 0.45;
  // Allocate enough lifetime so a Q/E cast near the end of the 5s arm window finishes its 1.2s countdown
  const maxDur = armSec + recordWindowSec + coolSec;
  const holdEnd = 0.055; // 55ms mirror-latch

  const me = k.me(m || {});
  if (sid != null) {
    k.recoil(sid, 'w', 0.45);
    k.pulseRim(sid, PAL.w.hexMid, 1.3, 0.30);
  }

  const echoRec = {
    handle: null,
    phase: initialRecordedSlot ? 'recording' : 'armed', // 'armed' | 'recording' | 'powerdown'
    recordedSlot: initialRecordedSlot,
    recordedDx: initDx,
    recordedDz: initDz,
    recordStartT: initialRecordedSlot ? 0.08 : -1,
    powerDownStartT: -1,
    lastT: 0,
  };

  const handle = k.spawnEffect({
    dur: maxDur,
    buildupEnd: 0.03,
    telegraphEnd: 0.12,
    holdStart: 0.015,
    holdEnd,
    climaxEnd: 0.13,
    sustainEnd: armSec,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.wx = me.x * S;
      d.wy = 0.85;
      d.wz = me.y * S;
      d.climaxFired = false;

      // Twin curved beveled holographic mirror-buffer panels flanking chest (+/- 0.72u)
      d.panelL = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.3,
        contactWidth: 0.60,
        hdrBoost: 1.55,
        additive: false,
      });
      d.panelR = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.3,
        contactWidth: 0.60,
        hdrBoost: 1.55,
        additive: false,
      });

      // Subtle 90px (0.90u radius -> 1.80u diameter) dual-bracket buffer ring around feet
      d.feetRing = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0.9,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
      });

      // Beat 1 anticipation refractive lens arc converging onto chest flanks
      d.arc = ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 3.4,
        hdrBoost: 2.1,
      });

      // Custom box bank (20 instances):
      //  0..3  : Top/bottom dark-periwinkle bezel rails on L/R curved panels
      //  4..5  : Vertical chime / radial phase sweep scanlines across L/R mirror panes
      //  6..17 : Frozen holographic wireframe ghost silhouette (3-cartridge train for Q, 12-edge rack cube for E)
      //  18..19: Dual feet bracket notches
      d.frame = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 20,
        life: maxDur,
        colorA: PAL.w.mid,
        colorB: PAL.w.core,
        hdr: 1.5,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      echoRec.lastT = t;

      let yaw = 0;
      let dead = false;
      if (d.sid != null) {
        const ent = k.ent(d.sid);
        if (ent && (ent.dead || ent.alive === false)) {
          dead = true;
        } else if (ent) {
          const basis = k.socketBasis(d.sid, 'chest', _v0, _dir);
          d.wx = basis.pos.x;
          d.wy = basis.pos.y;
          d.wz = basis.pos.z;
          yaw = Math.atan2(basis.dir.x, basis.dir.z);
        }
      }

      if (t < holdEnd * 0.5) d.climaxFired = false;
      if (!d.climaxFired && t >= holdEnd && !dead) {
        d.climaxFired = true;
        k.lightWorld(d.wx, d.wy + 0.30, d.wz, PAL.w.hexMid, 7, 0.20);
      }

      // Determine clean power-down (5s arm expiry, 1.2s CC-skip timeout, or death)
      let powerDownU = 0;
      let recProg = 0;
      const isRecording = echoRec.phase === 'recording' && echoRec.recordStartT >= 0 && t >= echoRec.recordStartT;

      if (dead) {
        powerDownU = 1;
      } else if (isRecording) {
        const recAge = t - echoRec.recordStartT;
        recProg = clamp01(recAge / recordWindowSec);
        if (recAge > recordWindowSec + 0.10) {
          // Skipped by hard CC — power down smoothly to #1F1B47 dark glass with zero bloom flash
          powerDownU = clamp01((recAge - (recordWindowSec + 0.10)) / coolSec);
        }
      } else if (t > armSec) {
        // 5000ms arm window expired unused — power down smoothly with zero bloom flash
        powerDownU = clamp01((t - armSec) / coolSec);
      }

      const aliveFade = 1.0 - powerDownU;
      if (aliveFade <= 0.005) {
        if (d.panelL) d.panelL.setVisible(false);
        if (d.panelR) d.panelR.setVisible(false);
        if (d.feetRing) d.feetRing.setVisible(false);
        if (d.arc) d.arc.setVisible(false);
        hideInstances(d.frame, 0, 20);
        return;
      }

      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);

      // Beat 1 anticipation convergence arc (0..130ms)
      if (d.arc) {
        const arcVis = t < 0.16;
        if (!arcVis) {
          d.arc.setVisible(false);
        } else {
          const aU = clamp01(t / 0.16);
          const aRad = lerp(1.35, 0.74, easeOutCubic(aU));
          d.arc
            .setVisible(true)
            .setPos(d.wx, d.wy, d.wz)
            .setRot(0, yaw + aU * 2.6, 0)
            .setScale(aRad, 0.72, aRad)
            .setOpacity((1 - aU) * 0.92)
            .setHdr(1.5 + beats.climax * 1.0)
            .setTime(t);
        }
      }

      // Subtle 90px dual-bracket ground buffer ring around feet
      if (d.feetRing) {
        const openScale = lerp(0.55, 1.80, easeOutBack(clamp01(t / 0.12)));
        const pulse = 1.0 + 0.03 * Math.sin(t * 5.0);
        const fOp = (0.34 + 0.32 * beats.telegraph + 0.28 * beats.climax) * aliveFade;
        d.feetRing
          .setVisible(true)
          .setPos(d.wx, 0.05, d.wz)
          .setRot(-HALF_PI, 0, yaw + t * (isRecording ? 1.8 : 0.65))
          .setScale(openScale * pulse, openScale * pulse, 1)
          .setOpacity(clamp01(fOp))
          .setTime(t);
      }

      // Twin curved holographic mirror-buffer panels hovering at +/- 0.72u beside chest
      const latchOpen = easeOutBack(clamp01(remap(t, 0.02, 0.12)));
      const hoverBob = Math.sin(t * 3.8) * 0.045;
      const flank = lerp(1.05, 0.72, clamp01(remap(t, 0.0, holdEnd))) * (1.0 - 0.06 * beats.holdDip);
      const panelY = d.wy + hoverBob;
      const panelHdr = powerDownU > 0.01
        ? lerp(0.95, 0.55, powerDownU) // Strictly below 1.05 bloom threshold on power-down!
        : (1.25 + beats.climax * 1.25 + (isRecording ? 0.35 * recProg : 0));
      const panelOp = clamp01((0.76 + 0.18 * beats.climax) * aliveFade * latchOpen);
      const panelDissolve = powerDownU > 0.01 ? smoothstep(0.15, 1.0, powerDownU) : 0;

      let lx = d.wx - rightX * flank;
      let lz = d.wz - rightZ * flank;
      let rx = d.wx + rightX * flank;
      let rz = d.wz + rightZ * flank;
      let ly = panelY;
      let ry = panelY;
      if (t < holdEnd && d.sid != null && k.ent(d.sid)) {
        const pullU = easeOutQuad(remap(t, 0, holdEnd));
        k.socketPos(d.sid, 'hand_l', _v1);
        k.socketPos(d.sid, 'hand_r', _v2);
        lx = lerp(_v1.x, lx, pullU);
        ly = lerp(_v1.y, panelY, pullU);
        lz = lerp(_v1.z, lz, pullU);
        rx = lerp(_v2.x, rx, pullU);
        ry = lerp(_v2.y, panelY, pullU);
        rz = lerp(_v2.z, rz, pullU);
      }

      if (d.panelL) {
        d.panelL
          .setVisible(true)
          .setPos(lx, ly, lz)
          .setRot(0, yaw - 0.18, HALF_PI)
          .setScale(0.56 * latchOpen, 0.32 * latchOpen, 0.48 * latchOpen)
          .setOpacity(panelOp)
          .setDissolve(panelDissolve)
          .setHdr(panelHdr)
          .setTime(t);
      }
      if (d.panelR) {
        d.panelR
          .setVisible(true)
          .setPos(rx, ry, rz)
          .setRot(0, yaw + 0.18, -HALF_PI)
          .setScale(0.56 * latchOpen, 0.32 * latchOpen, 0.48 * latchOpen)
          .setOpacity(panelOp)
          .setDissolve(panelDissolve)
          .setHdr(panelHdr)
          .setTime(t);
      }

      if (d.frame) {
        const bezelCol = powerDownU > 0.01 ? PAL.w.hexDark : PAL.w.hexMid;
        const bezelHdr = powerDownU > 0.01 ? 0.65 : (1.15 + 0.85 * beats.climax);
        const bLen = 0.72 * latchOpen * aliveFade;
        const bTh = 0.042 * aliveFade;

        // 0..3: Top and bottom beveled frame bars on left/right panels
        d.frame.setInstance(0, lx, panelY + 0.44, lz, 0, yaw - 0.18, 0, bTh, bTh, bLen, bezelCol, bezelHdr);
        d.frame.setInstance(1, lx, panelY - 0.44, lz, 0, yaw - 0.18, 0, bTh, bTh, bLen, bezelCol, bezelHdr);
        d.frame.setInstance(2, rx, panelY + 0.44, rz, 0, yaw + 0.18, 0, bTh, bTh, bLen, bezelCol, bezelHdr);
        d.frame.setInstance(3, rx, panelY - 0.44, rz, 0, yaw + 0.18, 0, bTh, bTh, bLen, bezelCol, bezelHdr);

        // 4..5: Vertical scanline chime (arming climax) or radial phase-sweep countdown bar (recording 1.2s)
        const sweepY = isRecording
          ? lerp(-0.38, 0.38, recProg)
          : Math.sin(t * 4.5) * 0.32;
        const scanH = beats.climax > 0.1 ? 0.84 : 0.045;
        const scanHdr = powerDownU > 0.01
          ? 0.50
          : (beats.climax > 0.1 ? PAL.w.hdr : (isRecording ? 1.55 + 0.75 * recProg : 1.2));
        d.frame.setInstance(4, lx + rightX * 0.04, panelY + sweepY, lz + rightZ * 0.04, 0, yaw - 0.18, 0, 0.03 * aliveFade, scanH * aliveFade, bLen * 0.92, PAL.w.hexCore, scanHdr);
        d.frame.setInstance(5, rx - rightX * 0.04, panelY + sweepY, rz - rightZ * 0.04, 0, yaw + 0.18, 0, 0.03 * aliveFade, scanH * aliveFade, bLen * 0.92, PAL.w.hexCore, scanHdr);

        // 6..17: Frozen holographic wireframe ghost of recorded Q (3-cartridge train) or E (standby rack cube)
        if (isRecording && powerDownU < 0.85) {
          const ghostY = d.wy + 0.56 + hoverBob * 0.6;
          const ghostGx = d.wx + fwdX * 0.18;
          const ghostGz = d.wz + fwdZ * 0.18;
          const gFade = aliveFade * (0.75 + 0.25 * Math.sin(t * 14.0));
          const gHdr = 1.45 + 0.85 * recProg;

          if (echoRec.recordedSlot === 'q') {
            // 3 coupled holographic cartridges + 2 couplers + 1 spine = 6 instances (hide 12..17)
            const recYaw = Math.atan2(echoRec.recordedDx, echoRec.recordedDz);
            const rdx = echoRec.recordedDx;
            const rdz = echoRec.recordedDz;
            for (let c = 0; c < 3; c += 1) {
              const off = (1 - c) * 0.26;
              d.frame.setInstance(
                6 + c,
                ghostGx + rdx * off,
                ghostY,
                ghostGz + rdz * off,
                0,
                recYaw,
                0,
                0.13 * gFade,
                0.10 * gFade,
                0.20 * gFade,
                c === 0 ? PAL.w.hexCore : PAL.w.hexMid,
                gHdr,
              );
            }
            for (let c = 0; c < 2; c += 1) {
              const off = (0.5 - c) * 0.26;
              d.frame.setInstance(
                9 + c,
                ghostGx + rdx * off,
                ghostY,
                ghostGz + rdz * off,
                0,
                recYaw,
                0,
                0.06 * gFade,
                0.05 * gFade,
                0.10 * gFade,
                PAL.q.hexMid,
                1.2,
              );
            }
            // Countdown progress bar below Q ghost
            d.frame.setInstance(
              11,
              ghostGx,
              ghostY - 0.14,
              ghostGz,
              0,
              recYaw,
              0,
              0.04 * gFade,
              0.03 * gFade,
              0.72 * (1 - recProg) * gFade,
              PAL.w.hexCore,
              1.8,
            );
            hideInstances(d.frame, 12, 18);
          } else {
            // 12-edge holographic standby server-rack wireframe cube for recorded E!
            const cScl = 0.42 * gFade;
            const spin = t * 1.6;
            const cs = Math.cos(spin);
            const sn = Math.sin(spin);
            for (let eIdx = 0; eIdx < 12; eIdx += 1) {
              const ia = CUBE_EA[eIdx];
              const ib = CUBE_EB[eIdx];
              const ax0 = CUBE_VX[ia] * cScl;
              const az0 = CUBE_VZ[ia] * cScl;
              const bx0 = CUBE_VX[ib] * cScl;
              const bz0 = CUBE_VZ[ib] * cScl;
              const ax = ghostGx + ax0 * cs - az0 * sn;
              const ay = ghostY + CUBE_VY[ia] * cScl;
              const az = ghostGz + ax0 * sn + az0 * cs;
              const bx = ghostGx + bx0 * cs - bz0 * sn;
              const by = ghostY + CUBE_VY[ib] * cScl;
              const bz = ghostGz + bx0 * sn + bz0 * cs;
              placeBarInstance(
                d.frame,
                6 + eIdx,
                ax, ay, az,
                bx, by, bz,
                0.028 * gFade,
                0.028 * gFade,
                eIdx >= 8 ? PAL.w.hexCore : PAL.e.hexMid,
                gHdr,
              );
            }
          }
        } else {
          hideInstances(d.frame, 6, 18);
        }

        // 18..19: Dual feet bracket ticks flanking ground ring
        const footFlank = 0.88 * latchOpen;
        d.frame.setInstance(18, d.wx - rightX * footFlank, 0.06, d.wz - rightZ * footFlank, 0, yaw, 0, 0.05 * aliveFade, 0.04 * aliveFade, 0.36 * aliveFade, bezelCol, bezelHdr);
        d.frame.setInstance(19, d.wx + rightX * footFlank, 0.06, d.wz + rightZ * footFlank, 0, yaw, 0, 0.05 * aliveFade, 0.04 * aliveFade, 0.36 * aliveFade, bezelCol, bezelHdr);
      }
    },
    onDispose() {
      if (sid != null) {
        const cur = activeEchoes.get(sid);
        if (cur && cur.handle === handle) activeEchoes.delete(sid);
      }
    },
  });

  echoRec.handle = handle;
  if (sid != null) activeEchoes.set(sid, echoRec);
  return echoRec;
}

// ---------------------------------------------------------------------------
// 1. Basic Attack (AA) — L1 Memory-Block Slug (Linear Rail)
// ---------------------------------------------------------------------------

function fireAutoAttack(k, a, fromPos, toPos) {
  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx = toPos.x;
  const ty = toPos.y;
  const tz = toPos.z;

  const dx0 = tx - fx;
  const dz0 = tz - fz;
  const dist = Math.max(0.25, Math.hypot(dx0, dz0));

  const holdSec = 0.030; // 30ms bus latch
  const flightSec = Math.min(0.65, Math.max(0.045, dist / 19.5)); // 1950 px/s = 19.5 u/s
  const fadeSec = 0.14;
  const dur = holdSec + flightSec + fadeSec;
  const targetId = a ? a.t : null;

  if (a && a.f != null) {
    k.recoil(a.f, 'atk', 0.35);
    k.pulseRim(a.f, PAL.aa.hexMid, 0.78, 0.14);
  }

  k.spawnEffect({
    dur,
    buildupEnd: holdSec,
    telegraphEnd: holdSec,
    holdStart: 0.008,
    holdEnd: holdSec,
    climaxEnd: holdSec + 0.05,
    sustainEnd: holdSec + flightSec,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.targetId = targetId;
      d.endX = tx;
      d.endY = ty;
      d.endZ = tz;

      // Chamfered dark L1 memory-block chassis core
      d.chassis = ctx.mesh('solid', 'box', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        fresnelPower: 2.0,
        hdrBoost: 1.55,
        additive: false,
      });

      // Hot leading bevel / bus-core spine
      d.coreBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        core: PAL.aa.core,
        scrollSpeed: 5.8,
        hdrBoost: PAL.aa.hdr,
        additive: true,
      });

      // Beat 1 crisp cobalt bus-latch click glint at weapon_tip
      d.latchSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.8,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
      });

      // Twin parallel stepped bus-line tracers (1 on mobile/lite to save draws)
      d.trailL = ctx.trail({
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 4.5,
        hdrBoost: 1.75,
      });
      d.trailR = k.lite ? null : ctx.trail({
        dark: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 4.5,
        hdrBoost: 1.75,
      });

      // Custom box group (5 instances):
      //  0..1: Twin glowing #5C7CFA edge rails on the slug
      //  2   : 2.1x #E0ECFF leading bevel nose
      //  3..4: 2 dim #121938 parity motes on miss / clean dissipation
      d.bits = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 5,
        life: dur,
        colorA: PAL.aa.mid,
        colorB: PAL.aa.core,
        hdr: 1.8,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.targetId != null && k.ent(d.targetId)) {
        k.socketPos(d.targetId, 'chest', _v0);
        d.endX = _v0.x;
        d.endY = _v0.y;
        d.endZ = _v0.z;
      }

      const inHold = t < holdSec;
      const flightU = clamp01((t - holdSec) / flightSec);
      const afterU = clamp01((t - (holdSec + flightSec)) / fadeSec);
      const aliveTarget = d.targetId != null && !!k.ent(d.targetId);

      // Current slug world position
      const sx = lerp(fx, d.endX, flightU);
      const sy = lerp(fy, d.endY, flightU);
      const sz = lerp(fz, d.endZ, flightU);

      const curDx = d.endX - fx;
      const curDz = d.endZ - fz;
      const curDist = Math.max(0.25, Math.hypot(curDx, curDz));
      const udx = curDx / curDist;
      const udz = curDz / curDist;
      const curYaw = Math.atan2(udx, udz);
      const curLatX = udz;
      const curLatZ = -udx;

      // Beat 1 bus-latch click glint at weapon_tip
      if (d.latchSigil) {
        const latchVis = t < holdSec + 0.065;
        if (!latchVis) {
          d.latchSigil.setVisible(false);
        } else {
          const lu = clamp01(t / (holdSec + 0.065));
          const lScl = inHold ? lerp(0.50, 0.24, remap(t, 0, holdSec)) : lerp(0.28, 0.62, easeOutExpo(lu));
          d.latchSigil
            .setVisible(true)
            .setPos(fx, fy, fz)
            .setRot(0, curYaw, lu * 1.2)
            .setScale(lScl, lScl, 1)
            .setOpacity((1 - lu) * 1.15)
            .setTime(t);
        }
      }

      // Slug chassis + hot core spine
      const slugVis = !inHold && afterU < 0.35;
      const slugAlpha = slugVis ? (1 - remap(afterU, 0, 0.35)) : 0;

      if (d.chassis) {
        d.chassis
          .setVisible(slugVis)
          .setPos(sx, sy, sz)
          .setRot(0, curYaw, 0)
          .setScale(0.18, 0.11, 0.42)
          .setOpacity(slugAlpha)
          .setDissolve(afterU)
          .setHdr(1.45 + 0.45 * beats.climax)
          .setTime(t);
      }

      if (d.coreBeam) {
        if (!slugVis) {
          d.coreBeam.setVisible(false);
        } else {
          const tailU = Math.max(0, flightU - 0.55 / curDist);
          const bx = lerp(fx, d.endX, tailU);
          const by = lerp(fy, d.endY, tailU);
          const bz = lerp(fz, d.endZ, tailU);
          const bLen = Math.max(0.22, (flightU - tailU) * curDist);
          d.coreBeam.mesh.position.set(bx, by, bz);
          d.coreBeam.mesh.lookAt(d.endX, d.endY, d.endZ);
          d.coreBeam
            .setScale(0.22, 0.16, bLen)
            .setOpacity(slugAlpha * 0.92)
            .setDissolve(afterU)
            .setHdr(PAL.aa.hdr)
            .setTime(t)
            .setVisible(true);
        }
      }

      // Twin parallel stepped bus-line tracers
      const trailOp = inHold ? 0 : (1 - afterU) * 0.86;
      const spanU = Math.min(0.45, 1.55 / curDist);
      if (d.trailL) {
        const offset = d.trailR ? 0.095 : 0;
        populateBusTrail(
          d.trailL,
          fx, fy, fz,
          d.endX, d.endY, d.endZ,
          flightU, spanU, 6, 0.065 * trailOp,
          ctx.cameraPos,
          curLatX * offset, curLatZ * offset,
        );
        d.trailL.setOpacity(trailOp).setDissolve(afterU).setTime(t);
      }
      if (d.trailR) {
        populateBusTrail(
          d.trailR,
          fx, fy, fz,
          d.endX, d.endY, d.endZ,
          flightU, spanU, 6, 0.065 * trailOp,
          ctx.cameraPos,
          -curLatX * 0.095, -curLatZ * 0.095,
        );
        d.trailR.setOpacity(trailOp).setDissolve(afterU).setTime(t);
      }

      // Edge rails + leading bevel + clean miss parity motes
      if (d.bits) {
        if (slugVis) {
          // 0..1: Glowing cobalt edge rails flanking dark chassis
          d.bits.setInstance(0, sx + curLatX * 0.105, sy, sz + curLatZ * 0.105, 0, curYaw, 0, 0.032, 0.048, 0.44, PAL.aa.hexMid, 1.45);
          d.bits.setInstance(1, sx - curLatX * 0.105, sy, sz - curLatZ * 0.105, 0, curYaw, 0, 0.032, 0.048, 0.44, PAL.aa.hexMid, 1.45);
          // 2: 2.1x HDR leading bevel nose
          d.bits.setInstance(2, sx + udx * 0.22, sy, sz + udz * 0.22, 0, curYaw, 0, 0.16, 0.085, 0.10, PAL.aa.hexCore, PAL.aa.hdr);
        } else {
          hideInstances(d.bits, 0, 3);
        }

        // Miss / blind path dissipation: 2 dim #121938 parity motes (zero target rim flash)
        if (!aliveTarget && afterU > 0.01 && afterU < 0.99) {
          const mFade = 1 - afterU;
          const drift = afterU * 0.42;
          d.bits.setInstance(3, d.endX + curLatX * drift, d.endY + afterU * 0.22, d.endZ + curLatZ * drift, afterU * 3, curYaw, 0, 0.075 * mFade, 0.075 * mFade, 0.075 * mFade, PAL.aa.hexDark, 0.72);
          d.bits.setInstance(4, d.endX - curLatX * drift, d.endY + afterU * 0.16, d.endZ - curLatZ * drift, -afterU * 3, curYaw, 0, 0.075 * mFade, 0.075 * mFade, 0.075 * mFade, PAL.aa.hexDark, 0.72);
        } else {
          hideInstances(d.bits, 3, 5);
        }
      }
    },
  });

  return holdSec + flightSec;
}

function hitAutoAttack(k, a, hitPos) {
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;
  const targetId = a ? a.t : null;
  const hasTarget = targetId != null && !!k.ent(targetId);

  if (hasTarget) {
    k.pulseRim(targetId, PAL.aa.hexMid, 0.85, 0.14);
  }

  const dur = 0.34;
  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.09,
    sustainEnd: 0.16,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // Sharp indigo square register-write flash at target chest
      d.snap = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.5,
        primary: PAL.aa.mid,
        secondary: PAL.aa.dark,
        core: PAL.aa.core,
      });

      // Star-glint flash at impact core
      d.glint = ctx.burstInstanced('glint', {
        origin: { x: hx, y: hy, z: hz },
        count: k.lite ? 2 : 3,
        delay: 0,
        life: 0.16,
        speedMin: 0.2,
        speedMax: 1.1,
        upMin: 0.0,
        upMax: 0.5,
        gravity: 0,
        scaleMin: 0.24,
        scaleMax: 0.44,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: PAL.aa.hdr,
      });

      // 4 seeded cubic RAM-bit sparks (createShardGeometry) popping orthogonally along X/Z
      d.sparks = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: 4,
        life: dur,
        colorA: PAL.aa.core,
        colorB: PAL.aa.mid,
        hdr: 1.95,
      });
      d.s0 = ctx.rngRange(2.2, 3.4);
      d.s1 = ctx.rngRange(2.2, 3.4);
      d.s2 = ctx.rngRange(2.2, 3.4);
      d.s3 = ctx.rngRange(2.2, 3.4);
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);

      if (d.snap) {
        const s = lerp(0.28, 0.92, easeOutExpo(u));
        d.snap
          .setPos(hx, hy, hz)
          .setRot(0, u * 0.9, 0)
          .setScale(s, s, 1)
          .setOpacity(clamp01((1 - u) * 1.15))
          .setTime(t);
      }

      if (d.sparks) {
        const fade = 1 - smoothstep(0.45, 1.0, u);
        if (fade <= 0.01) {
          hideInstances(d.sparks, 0, 4);
        } else {
          const effT = (1 - Math.exp(-3.6 * t)) / 3.6;
          for (let i = 0; i < 4; i += 1) {
            const spd = i === 0 ? d.s0 : i === 1 ? d.s1 : i === 2 ? d.s2 : d.s3;
            const px = hx + ORTHO_DX[i] * spd * effT;
            const py = Math.max(0.05, hy + 1.35 * effT - 4.2 * t * t);
            const pz = hz + ORTHO_DZ[i] * spd * effT;
            const scl = 0.14 * fade;
            d.sparks.setInstance(
              i,
              px, py, pz,
              t * 9.0 + i,
              t * 7.0,
              t * 5.0,
              scl, scl, scl,
              (i & 1) === 0 ? PAL.aa.hexCore : PAL.aa.hexMid,
              (i & 1) === 0 ? PAL.aa.hdr : 1.45,
            );
          }
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// 2. Q — Batch Job (Linear Rail, 3-Cartridge Train + Stale + CD Refund)
// ---------------------------------------------------------------------------

function spawnQCdRefundTick(k, sid, fromX, fromY, fromZ) {
  if (sid == null) return;
  const dur = 0.42;
  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.30,
    hdrPeak: 2.3,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.arc = ctx.swarmInstanced('glint', {
        mode: 'arc',
        origin: { x: fromX, y: fromY, z: fromZ },
        target: { x: fromX, y: fromY, z: fromZ },
        count: k.lite ? 4 : 7,
        life: dur * 0.85,
        height: 0.95,
        spread: 0.35,
        scaleMin: 0.14,
        scaleMax: 0.26,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 2.2,
      });
      d.pulse = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -2.0,
        primary: PAL.q.mid,
        secondary: PAL.q.core,
        core: PAL.w.core,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _v0);
        if (d.arc) d.arc.setTarget(_v0.x, _v0.y, _v0.z);
        if (d.pulse) {
          const arriveU = remap(t, dur * 0.55, dur);
          const vis = arriveU > 0 && arriveU < 1;
          d.pulse
            .setVisible(vis)
            .setPos(_v0.x, _v0.y, _v0.z)
            .setRot(-HALF_PI, 0, t * 4.0)
            .setScale(lerp(0.35, 1.05, easeOutExpo(arriveU)), lerp(0.35, 1.05, easeOutExpo(arriveU)), 1)
            .setOpacity((1 - arriveU) * 1.05)
            .setTime(t);
        }
      } else if (d.pulse) {
        d.pulse.setVisible(false);
      }
    },
  });
}

function spawnQHitSnap(k, m) {
  const victimId = m.id;
  const ent = victimId != null ? k.ent(victimId) : null;
  if (victimId != null && ent) {
    k.socketPos(victimId, 'chest', _v0);
  } else if (fin(m.x, m.y)) {
    _v0.set(m.x * S, 0.85, m.y * S);
  } else {
    return;
  }
  const hx = _v0.x;
  const hy = _v0.y;
  const hz = _v0.z;

  const isChampOrDummy = !!(ent && (ent.champ || ent.kind === 'dummy'));
  if (victimId != null) {
    k.pulseRim(victimId, isChampOrDummy ? PAL.q.staleHex : PAL.q.hexMid, 1.15, 0.20);
  }
  if (isChampOrDummy) {
    applyStaleMark(k, victimId, hx, hz);
    if (m.sid != null) {
      spawnQCdRefundTick(k, m.sid, hx, hy, hz);
    }
  }

  const dur = 0.36;
  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.09,
    sustainEnd: 0.18,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.8,
        primary: isChampOrDummy ? PAL.q.staleStr : PAL.q.mid,
        secondary: PAL.q.mid,
        core: PAL.q.core,
      });
      d.cage = ctx.mesh('solid', 'cageFrame', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        hdrBoost: 2.1,
        additive: true,
      });
      d.sparks = ctx.burstInstanced('box', {
        origin: { x: hx, y: hy, z: hz },
        count: k.lite ? 4 : 7,
        delay: 0,
        life: 0.30,
        speedMin: 1.8,
        speedMax: 4.5,
        upMin: 0.8,
        upMax: 2.6,
        gravity: 7.8,
        scaleMin: 0.06,
        scaleMax: 0.12,
        colorA: PAL.q.core,
        colorB: isChampOrDummy ? PAL.q.staleStr : PAL.q.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      const s = lerp(0.35, 1.18, easeOutExpo(u));
      if (d.sigil) {
        d.sigil
          .setPos(hx, hy, hz)
          .setRot(-HALF_PI, 0, u * 1.4)
          .setScale(s, s, 1)
          .setOpacity(clamp01((1 - u) * 1.15))
          .setTime(t);
      }
      if (d.cage) {
        const cs = lerp(0.30, 0.86, easeOutCubic(u));
        d.cage
          .setPos(hx, hy - cs * 0.5, hz)
          .setRot(0, 0.785 + u * 0.8, 0)
          .setScale(cs, cs, cs)
          .setOpacity(clamp01((1 - u) * 0.90))
          .setDissolve(u)
          .setTime(t);
      }
    },
  });
}

function fireQBatchJob(k, m) {
  const sid = m && m.sid;
  const me = k.me(m || {});
  const oxSim = fin(m && m.x) ? m.x : me.x;
  const oySim = fin(m && m.y) ? m.y : me.y;
  resolveAimDir(k, m, _v2);
  const dx = _v2.x;
  const dz = _v2.z;

  const isEcho = !!(m && m._echo) || isEchoReplayPending(sid, 'q');
  if (!isEcho) {
    recordEchoSkill(k, sid, 'q', dx, dz);
  }

  const rangeSim = fin(m && m.range) ? m.range : 960;
  const speedSim = fin(m && m.speed) ? m.speed : 1850;
  const widthSim = fin(m && m.width) ? m.width : 75;
  const rangeW = rangeSim * S;
  const widthW = widthSim * S;
  const holdSec = 0.050; // 50ms queue lock
  const flightSec = Math.max(0.18, rangeSim / Math.max(400, speedSim)); // ~0.519s
  const coolSec = 0.58;  // 570ms..1150ms cooling aftermath
  const dur = holdSec + flightSec + coolSec;

  // Muzzle anchor from weapon_tip socket
  let startX = oxSim * S;
  let startY = 0.82;
  let startZ = oySim * S;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
    startX = _v0.x;
    startY = _v0.y;
    startZ = _v0.z;
    k.recoil(sid, 'q', isEcho ? 0.35 : 0.65);
    k.pulseRim(sid, isEcho ? PAL.w.hexMid : PAL.q.hexMid, isEcho ? 1.0 : 1.2, 0.25);
  }

  const endX = oxSim * S + dx * rangeW;
  const endY = startY;
  const endZ = oySim * S + dz * rangeW;
  const yaw = Math.atan2(dx, dz);
  const latX = dz;
  const latZ = -dx;

  // Authoritative Beat 2 lane telegraph via telegraph.js (exact 960 x 75 px corridor)
  const colHex = isEcho ? PAL.w.hexMid : PAL.q.hexMid;
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: oxSim,
      y: oySim,
      mode: 2,
      a: rangeW,
      b: widthW * 0.5,
      ext: rangeW * 1.04,
      rot: -Math.atan2(dz, dx),
      color: colHex,
      delay: holdSec + flightSec * 0.45,
    });
  } else {
    k.line(oxSim, oySim, dx, dz, rangeSim, widthSim, colHex, 0.32, 0.20);
  }

  const darkStr = isEcho ? PAL.w.dark : PAL.q.dark;
  const midStr = isEcho ? PAL.w.mid : PAL.q.mid;
  const coreStr = isEcho ? PAL.w.core : PAL.q.core;
  const darkHex = isEcho ? PAL.w.hexDark : PAL.q.hexDark;
  const midHex = isEcho ? PAL.w.hexMid : PAL.q.hexMid;
  const coreHex = isEcho ? PAL.w.hexCore : PAL.q.hexCore;
  const scaleK = isEcho ? 0.80 : 1.0;
  const alphaK = isEcho ? 0.72 : 1.0;

  k.spawnEffect({
    dur,
    buildupEnd: 0.03,
    telegraphEnd: holdSec,
    holdStart: 0.015,
    holdEnd: holdSec,
    climaxEnd: holdSec + 0.09,
    sustainEnd: holdSec + flightSec,
    hdrPeak: isEcho ? 2.2 : PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Segmented core rail spine (DEPTH_FADE_GLSL floor skim shimmer)
      d.spine = ctx.mesh('beam', 'beam', {
        dark: darkStr,
        mid: midStr,
        core: coreStr,
        scrollSpeed: 5.4,
        contactWidth: 0.55,
        hdrBoost: isEcho ? 1.9 : PAL.q.hdr,
        additive: true,
      });

      // Beat 3 muzzle discharge ring
      d.muzzleRing = ctx.mesh('ribbon', 'muzzleRing', {
        dark: darkStr,
        mid: midStr,
        hot: coreStr,
        scrollSpeed: 4.5,
        hdrBoost: isEcho ? 2.0 : PAL.q.hdr,
      });

      // Beat 1/3 orthogonal queue-lock muzzle sigil
      d.muzzleSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 1.6,
        primary: midStr,
        secondary: darkStr,
        core: coreStr,
      });

      // Dual-rail data-bus ribbon trails (1 on lite/mobile)
      d.trailL = ctx.trail({
        dark: darkStr,
        mid: midStr,
        hot: coreStr,
        scrollSpeed: 3.6,
        hdrBoost: isEcho ? 1.5 : 1.85,
      });
      d.trailR = k.lite ? null : ctx.trail({
        dark: darkStr,
        mid: midStr,
        hot: coreStr,
        scrollSpeed: 3.6,
        hdrBoost: isEcho ? 1.5 : 1.85,
      });

      // Articulated 3-cartridge train in a single custom box bank (16 instances):
      //  0..2  : 3 coupled cartridge chassis hulls
      //  3..4  : 2 armored couplers between cartridges
      //  5..10 : 6 glowing side bus strips (L/R x 3 cartridges)
      //  11    : 2.6x HDR leading nose wedge
      //  12..13: 2 crimson Stale-stamper side fins on lead cartridge
      //  14..15: 2 corridor double-track edge rails
      d.train = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 16,
        life: dur,
        colorA: midStr,
        colorB: coreStr,
        hdr: isEcho ? 1.7 : 2.1,
      });

      // Beat 5 aftermath bit dust when the 3 cartridges decouple at max range
      d.dust = ctx.burstInstanced('box', {
        origin: { x: endX, y: endY, z: endZ },
        count: k.lite ? 5 : 10,
        delay: holdSec + flightSec,
        life: coolSec * 0.85,
        spreadRadius: 0.35,
        speedMin: 1.0,
        speedMax: 3.4,
        upMin: 0.3,
        upMax: 1.6,
        gravity: 3.5,
        scaleMin: 0.055,
        scaleMax: 0.11,
        colorA: midStr,
        colorB: darkStr,
        hdr: 0.92,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < holdSec * 0.5) d.climaxFired = false;
      if (!d.climaxFired && t >= holdSec) {
        d.climaxFired = true;
        k.lightWorld(startX, startY + 0.35, startZ, colHex, isEcho ? 6 : 10, 0.22);
        if (!isEcho) k.bloomPulse(0.42, 0.14);
      }

      const inHold = t < holdSec;
      const flightU = clamp01((t - holdSec) / flightSec);
      const afterU = clamp01((t - (holdSec + flightSec)) / coolSec);
      const fade = (1 - afterU) * alphaK;

      // Muzzle discharge ring & queue-lock sigil
      if (d.muzzleRing) {
        const mAge = t - holdSec;
        const mVis = mAge >= 0 && mAge < 0.24;
        if (!mVis) {
          d.muzzleRing.setVisible(false);
        } else {
          const mu = clamp01(mAge / 0.24);
          const mScl = lerp(0.24, 0.92, easeOutExpo(mu)) * scaleK;
          d.muzzleRing.mesh.position.set(startX + dx * 0.25, startY, startZ + dz * 0.25);
          d.muzzleRing.mesh.lookAt(endX, endY, endZ);
          d.muzzleRing
            .setScale(mScl, mScl, mScl)
            .setOpacity((1 - mu) * alphaK)
            .setDissolve(mu)
            .setHdr(isEcho ? 1.9 : PAL.q.hdr)
            .setTime(t)
            .setVisible(true);
        }
      }

      if (d.muzzleSigil) {
        const sVis = t < holdSec + 0.18;
        if (!sVis) {
          d.muzzleSigil.setVisible(false);
        } else {
          const su = clamp01(t / (holdSec + 0.18));
          const sScl = inHold
            ? lerp(0.85, 0.42, easeInQuad(remap(t, 0, holdSec)))
            : lerp(0.46, 1.15, easeOutExpo(remap(t, holdSec, holdSec + 0.18)));
          d.muzzleSigil
            .setVisible(true)
            .setPos(startX, startY, startZ)
            .setRot(0, yaw, su * 1.5)
            .setScale(sScl * scaleK, sScl * scaleK, 1)
            .setOpacity((1 - su) * 1.1 * alphaK)
            .setTime(t);
        }
      }

      // Segmented core rail spine hugging the 3-cartridge train
      if (d.spine) {
        if (inHold || afterU > 0.72) {
          d.spine.setVisible(false);
        } else {
          const headDist = flightU * rangeW;
          const tailDist = Math.max(0, headDist - 2.15 * scaleK);
          const bx = startX + dx * tailDist;
          const bz = startZ + dz * tailDist;
          const bLen = Math.max(0.25, headDist - tailDist);
          d.spine.mesh.position.set(bx, startY, bz);
          d.spine.mesh.lookAt(endX, endY, endZ);
          d.spine
            .setScale(0.32 * scaleK, 0.24 * scaleK, bLen)
            .setOpacity(clamp01((1 - remap(afterU, 0, 0.72)) * 0.90 * alphaK))
            .setDissolve(remap(afterU, 0.1, 0.72))
            .setHdr((isEcho ? 1.85 : PAL.q.hdr) * (0.9 + 0.15 * beats.climax))
            .setTime(t)
            .setVisible(true);
        }
      }

      // Dual-rail data-bus ribbon tracks fading sequentially tail-to-nose in aftermath
      const trackSpan = Math.min(0.85, 4.6 / Math.max(1.0, rangeW));
      const headTrackU = inHold ? 0 : flightU;
      const tailFadeSpan = trackSpan * (1 - afterU * 0.85);
      const trackOp = inHold ? 0 : (1 - afterU) * 0.82 * alphaK;
      const trackLat = widthW * 0.36 * scaleK;

      if (d.trailL) {
        const off = d.trailR ? trackLat : 0;
        populateBusTrail(
          d.trailL,
          startX, 0.14, startZ,
          endX, 0.14, endZ,
          headTrackU, tailFadeSpan, 9, 0.12 * scaleK * (1 - afterU * 0.6),
          ctx.cameraPos,
          latX * off, latZ * off,
        );
        d.trailL.setOpacity(trackOp).setDissolve(afterU).setTime(t);
      }
      if (d.trailR) {
        populateBusTrail(
          d.trailR,
          startX, 0.14, startZ,
          endX, 0.14, endZ,
          headTrackU, tailFadeSpan, 9, 0.12 * scaleK * (1 - afterU * 0.6),
          ctx.cameraPos,
          -latX * trackLat, -latZ * trackLat,
        );
        d.trailR.setOpacity(trackOp).setDissolve(afterU).setTime(t);
      }

      // Articulated 3-cartridge data-packet train
      if (d.train) {
        if (fade <= 0.01) {
          hideInstances(d.train, 0, 16);
        } else if (inHold) {
          // Beat 1: 3 miniature cobalt packet cartridges rack sequentially into weapon_tip
          const rackU = remap(t, 0, holdSec);
          for (let c = 0; c < 3; c += 1) {
            const cU = clamp01((rackU - c * 0.22) / 0.55);
            if (cU <= 0.01) {
              d.train.setInstance(c, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            } else {
              const distOff = lerp(0.55 + c * 0.22, -c * 0.14, easeOutCubic(cU));
              const lift = (1 - cU) * 0.26;
              d.train.setInstance(
                c,
                startX + dx * distOff,
                startY + lift,
                startZ + dz * distOff,
                0,
                yaw,
                0,
                0.22 * scaleK,
                0.15 * scaleK,
                0.32 * scaleK,
                midHex,
                1.45,
              );
            }
          }
          hideInstances(d.train, 3, 14);
          // Double-track low-alpha corridor border rails during Beat 2 telegraph
          const railDist = rangeW * 0.5;
          const railOp = 0.55 * rackU;
          d.train.setInstance(14, startX + dx * railDist + latX * widthW * 0.5, 0.06, startZ + dz * railDist + latZ * widthW * 0.5, 0, yaw, 0, 0.045, 0.025, rangeW, midHex, 0.85 * railOp);
          d.train.setInstance(15, startX + dx * railDist - latX * widthW * 0.5, 0.06, startZ + dz * railDist - latZ * widthW * 0.5, 0, yaw, 0, 0.045, 0.025, rangeW, midHex, 0.85 * railOp);
        } else {
          // Beat 4 flight + Beat 5 decouple & dissolve at max range
          const leadDist = flightU * rangeW;
          const decoupleGap = afterU > 0 ? easeOutQuad(afterU) * 0.42 : 0;
          const stepGap = (0.58 + decoupleGap) * scaleK;
          const cFade = clamp01(1 - remap(afterU, 0.05, 0.72));
          const cScl = scaleK * (0.4 + 0.6 * cFade);

          if (cFade <= 0.01) {
            hideInstances(d.train, 0, 14);
          } else {
            for (let c = 0; c < 3; c += 1) {
              const distC = leadDist - c * stepGap;
              if (distC < -0.25) {
                d.train.setInstance(c, 0, 0, 0, 0, 0, 0, 0, 0, 0);
                d.train.setInstance(5 + c * 2, 0, 0, 0, 0, 0, 0, 0, 0, 0);
                d.train.setInstance(6 + c * 2, 0, 0, 0, 0, 0, 0, 0, 0, 0);
                continue;
              }
              const cx = startX + dx * distC;
              const cy = startY + (afterU > 0 ? (c - 1) * 0.08 * afterU : Math.sin(t * 18 - c * 1.4) * 0.02);
              const cz = startZ + dz * distC;
              const roll = afterU > 0 ? (c - 1) * afterU * 0.7 : 0;

              // 0..2: Dark armored cartridge hull
              d.train.setInstance(c, cx, cy, cz, 0, yaw, roll, 0.34 * cScl, 0.22 * cScl, 0.44 * cScl, darkHex, isEcho ? 1.15 : 0.92);
              // 5..10: Glowing left/right bus strips per cartridge
              const stripLat = 0.20 * cScl;
              d.train.setInstance(5 + c * 2, cx + latX * stripLat, cy, cz + latZ * stripLat, 0, yaw, roll, 0.048 * cScl, 0.075 * cScl, 0.46 * cScl, midHex, (isEcho ? 1.5 : 1.7) * cFade);
              d.train.setInstance(6 + c * 2, cx - latX * stripLat, cy, cz - latZ * stripLat, 0, yaw, roll, 0.048 * cScl, 0.075 * cScl, 0.46 * cScl, midHex, (isEcho ? 1.5 : 1.7) * cFade);
            }

            // 3..4: Armored couplers linking cartridges 1-2 and 2-3 (snap off during decouple aftermath)
            for (let kIdx = 0; kIdx < 2; kIdx += 1) {
              const distK = leadDist - (kIdx + 0.5) * stepGap;
              if (distK < 0 || afterU > 0.25) {
                d.train.setInstance(3 + kIdx, 0, 0, 0, 0, 0, 0, 0, 0, 0);
              } else {
                d.train.setInstance(3 + kIdx, startX + dx * distK, startY, startZ + dz * distK, 0, yaw, 0, 0.14 * cScl, 0.10 * cScl, 0.20 * cScl, coreHex, 1.35 * cFade);
              }
            }

            // 11: 2.6x HDR leading nose wedge
            const noseDist = leadDist + 0.26 * scaleK;
            d.train.setInstance(11, startX + dx * noseDist, startY, startZ + dz * noseDist, 0, yaw, 0, 0.28 * cScl, 0.15 * cScl, 0.16 * cScl, coreHex, (isEcho ? 2.0 : PAL.q.hdr) * cFade);

            // 12..13: Crimson Stale-stamper accent teeth flanking lead cartridge
            const finLat = 0.28 * cScl;
            const finDist = leadDist + 0.06 * scaleK;
            d.train.setInstance(12, startX + dx * finDist + latX * finLat, startY, startZ + dz * finDist + latZ * finLat, 0, yaw, 0, 0.055 * cScl, 0.065 * cScl, 0.22 * cScl, isEcho ? PAL.w.hexCore : PAL.q.staleHex, 1.65 * cFade);
            d.train.setInstance(13, startX + dx * finDist - latX * finLat, startY, startZ + dz * finDist - latZ * finLat, 0, yaw, 0, 0.055 * cScl, 0.065 * cScl, 0.22 * cScl, isEcho ? PAL.w.hexCore : PAL.q.staleHex, 1.65 * cFade);
          }

          // 14..15: Fading double-track bus corridor border rails
          const rFade = clamp01(1 - flightU * 0.7 - afterU);
          if (rFade > 0.02) {
            const railDist = rangeW * 0.5;
            d.train.setInstance(14, startX + dx * railDist + latX * widthW * 0.5, 0.05, startZ + dz * railDist + latZ * widthW * 0.5, 0, yaw, 0, 0.036, 0.02, rangeW, midHex, 0.80 * rFade);
            d.train.setInstance(15, startX + dx * railDist - latX * widthW * 0.5, 0.05, startZ + dz * railDist - latZ * widthW * 0.5, 0, yaw, 0, 0.036, 0.02, rangeW, midHex, 0.80 * rFade);
          } else {
            hideInstances(d.train, 14, 16);
          }
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 3. E — Failover (Orthogonal Cage, Blink + 0.6s Untargetable)
// ---------------------------------------------------------------------------

function castEFailover(k, m) {
  const sid = m && m.sid;
  const me = k.me(m || {});
  const x0Sim = fin(m && m.x0) ? m.x0 : me.x;
  const y0Sim = fin(m && m.y0) ? m.y0 : me.y;

  let x1Sim = fin(m && m.x1) ? m.x1 : x0Sim;
  let y1Sim = fin(m && m.y1) ? m.y1 : y0Sim;
  if (Math.hypot(x1Sim - x0Sim, y1Sim - y0Sim) < 1) {
    resolveAimDir(k, m, _v2);
    x1Sim = x0Sim + _v2.x * 400;
    y1Sim = y0Sim + _v2.z * 400;
  }

  const dx0 = x1Sim - x0Sim;
  const dz0 = y1Sim - y0Sim;
  const distSim = Math.max(1, Math.hypot(dx0, dz0));
  const dx = dx0 / distSim;
  const dz = dz0 / distSim;

  const isEcho = !!(m && m._echo) || isEchoReplayPending(sid, 'e');
  if (!isEcho) {
    recordEchoSkill(k, sid, 'e', dx, dz);
  }

  const ox = x0Sim * S;
  const oz = y0Sim * S;
  const tx = x1Sim * S;
  const tz = y1Sim * S;

  const holdSec = 0.050;    // 50ms active-passive switch glitch
  const untargetEnd = 0.60; // exact 600ms untargetable standby rack duration
  const dur = 1.10;         // 600..1100ms cooling aftermath

  if (sid != null) {
    k.recoil(sid, 'e', 0.40);
    k.pulseRim(sid, PAL.e.hexMid, 1.5, 0.25);
  }

  const darkStr = isEcho ? PAL.w.dark : PAL.e.dark;
  const midStr = isEcho ? PAL.w.mid : PAL.e.mid;
  const coreStr = PAL.e.core;
  const midHex = isEcho ? PAL.w.hexMid : PAL.e.hexMid;
  const alphaK = isEcho ? 0.78 : 1.0;

  k.spawnEffect({
    dur,
    buildupEnd: 0.025,
    telegraphEnd: holdSec,
    holdStart: 0.012,
    holdEnd: holdSec,
    climaxEnd: 0.12,
    sustainEnd: untargetEnd,
    hdrPeak: isEcho ? 2.3 : PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.destX = tx;
      d.destZ = tz;
      d.climaxFired = false;

      // Origin active-node orthogonal server-rack wireframe cage (collapses inward over 300ms)
      d.origCage = ctx.mesh('solid', 'cageFrame', {
        dark: darkStr,
        mid: midStr,
        core: coreStr,
        fresnelPower: 2.0,
        contactWidth: 0.60,
        hdrBoost: 1.9,
        additive: false,
      });

      // Destination standby orthogonal server-rack cage (persists exact 600ms untargetable window)
      d.destCage = ctx.mesh('solid', 'cageFrame', {
        dark: darkStr,
        mid: midStr,
        core: coreStr,
        fresnelPower: 2.1,
        contactWidth: 0.65,
        hdrBoost: isEcho ? 2.0 : 2.3,
        additive: false,
      });

      // Destination translucent 4-wall refractive server-rack glass bezel with DEPTH_FADE_GLSL seam
      d.destGlass = ctx.mesh('dome', 'box', {
        base: darkStr,
        rim: midStr,
        hot: coreStr,
        fresnelPower: 2.2,
        contactWidth: 0.65,
        hdrBoost: 1.55,
        additive: false,
      });

      // Dual 80px (0.80u) square rack-mount footprints at origin and destination
      d.footOrig = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0,
        primary: midStr,
        secondary: darkStr,
        core: coreStr,
      });
      d.footDest = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: 0,
        primary: midStr,
        secondary: darkStr,
        core: coreStr,
      });

      // Thin stepped failover bus-line connecting origin -> destination
      d.busArc = ctx.lightning({
        dark: darkStr,
        mid: midStr,
        hot: coreStr,
        scrollSpeed: 6.0,
        hdrBoost: isEcho ? 1.8 : 2.2,
      });

      // 12 seeded server-LED cooling motes drifting upward at t = 600ms unlatch
      d.leds = ctx.burstInstanced('box', {
        origin: { x: tx, y: 0.95, z: tz },
        count: k.lite ? 6 : 12,
        delay: untargetEnd,
        life: 0.48,
        spreadRadius: 0.52,
        speedMin: 0.4,
        speedMax: 1.8,
        upMin: 1.4,
        upMax: 3.2,
        gravity: -0.6,
        scaleMin: 0.055,
        scaleMax: 0.11,
        colorA: coreStr,
        colorB: midStr,
        hdr: 1.85,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      // Track live destination position during 600ms untargetable standby window
      if (d.sid != null && t >= holdSec && t <= untargetEnd + 0.15) {
        const ent = k.ent(d.sid);
        if (ent && fin(ent.x, ent.y)) {
          d.destX = ent.x * S;
          d.destZ = ent.y * S;
        }
      }

      if (t < holdSec * 0.5) d.climaxFired = false;
      if (!d.climaxFired && t >= holdSec) {
        d.climaxFired = true;
        k.lightWorld(d.destX, 1.05, d.destZ, midHex, isEcho ? 7 : 11, 0.24);
        k.bloomPulse(0.45, 0.16);
        if (d.sid != null) {
          // Translucent cyan-white untargetable Fresnel rim for exact 600ms duration
          k.pulseRim(d.sid, PAL.e.untargetHex, 1.6, 0.60);
        }
        clearImpactOpts();
        _vPost.set(d.destX, 0.85, d.destZ);
        _impOpts.dur = 0.24;
        _impOpts.washA = midStr;
        _impOpts.washB = coreStr;
        _impOpts.bubbleDistort = 0.16;
        _impOpts.bubbleRadius = 0.20;
        _impOpts.chroma = 0.10;
        _impOpts.flash = 0.14;
        k.impactPost(_impOpts);
      }

      const inHold = t < holdSec;
      const origCollapseU = clamp01((t - holdSec) / 0.30); // collapses over 300ms
      const afterU = clamp01((t - untargetEnd) / (dur - untargetEnd));
      const glitchStep = Math.floor(t * 24);
      const glitchJitter = inHold ? ((glitchStep & 1) === 0 ? 0.06 : -0.06) : 0;

      // 1. Origin active-node wireframe cage: slams tight during 50ms glitch, collapses inward over 300ms
      if (d.origCage) {
        if (origCollapseU >= 0.99) {
          d.origCage.setVisible(false);
        } else {
          const sx = inHold
            ? lerp(1.32, 1.02, remap(t, 0, holdSec))
            : lerp(1.02, 0.12, easeInQuad(origCollapseU));
          const sy = inHold
            ? 1.52
            : lerp(1.52, 0.08, easeInQuad(origCollapseU));
          d.origCage
            .setVisible(true)
            .setPos(ox + glitchJitter, 0.04, oz - glitchJitter)
            .setRot(0, 0, 0)
            .setScale(sx, sy, sx)
            .setOpacity(clamp01((1 - origCollapseU) * 0.92 * alphaK))
            .setDissolve(origCollapseU)
            .setHdr(inHold ? 2.2 : 1.3)
            .setTime(t);
        }
      }

      // 2. Destination standby server-rack cube: instant swap at 50ms, persists 600ms, unlatches upward in aftermath
      if (d.destCage) {
        if (inHold || afterU >= 0.99) {
          d.destCage.setVisible(false);
        } else {
          const snapS = lerp(1.22, 1.04, easeOutExpo(clamp01((t - holdSec) / 0.10)));
          const unlatchY = afterU > 0 ? 0.04 + easeOutQuad(afterU) * 0.95 : 0.04;
          const cageH = afterU > 0 ? lerp(1.56, 1.15, afterU) : 1.56;
          d.destCage
            .setVisible(true)
            .setPos(d.destX, unlatchY, d.destZ)
            .setRot(0, 0, 0)
            .setScale(snapS, cageH, snapS)
            .setOpacity(clamp01((1 - afterU) * 0.96 * alphaK))
            .setDissolve(afterU)
            .setHdr(1.55 + beats.climax * 1.15)
            .setTime(t);
        }
      }

      // 3. Destination translucent 4-wall refractive glass bezel
      if (d.destGlass) {
        if (inHold || afterU > 0.65) {
          d.destGlass.setVisible(false);
        } else {
          const gFade = 1 - remap(afterU, 0, 0.65);
          const unlatchY = afterU > 0 ? 0.82 + easeOutQuad(afterU) * 0.65 : 0.82;
          d.destGlass
            .setVisible(true)
            .setPos(d.destX, unlatchY, d.destZ)
            .setRot(0, 0, 0)
            .setScale(0.98, 1.48, 0.98)
            .setOpacity(clamp01((0.46 + 0.30 * beats.climax) * gFade * alphaK))
            .setDissolve(remap(afterU, 0, 0.65))
            .setHdr(1.35 + beats.climax * 1.35)
            .setTime(t);
        }
      }

      // 4. Dual 80px square rack-mount footprints at origin & destination
      if (d.footOrig) {
        const fo = 1 - origCollapseU;
        d.footOrig
          .setVisible(fo > 0.01)
          .setPos(ox, 0.06, oz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(1.18, 1.18, 1)
          .setOpacity(clamp01(fo * (0.75 + 0.45 * beats.telegraph) * alphaK))
          .setTime(t);
      }

      if (d.footDest) {
        const fd = 1 - afterU;
        const fScl = inHold ? 1.15 : lerp(1.55, 1.22, easeOutExpo(clamp01((t - holdSec) / 0.14)));
        d.footDest
          .setVisible(fd > 0.01)
          .setPos(d.destX, 0.06, d.destZ)
          .setRot(-HALF_PI, 0, 0)
          .setScale(fScl, fScl, 1)
          .setOpacity(clamp01(fd * (0.70 + 0.65 * beats.climax) * alphaK))
          .setTime(t);
      }

      // 5. Stepped failover bus-line connecting origin -> destination
      if (d.busArc) {
        const busVis = t < 0.28;
        if (!busVis) {
          d.busArc.setVisible(false);
        } else {
          const bu = clamp01(t / 0.28);
          _v0.set(ox, 0.65, oz);
          _v1.set(d.destX, 0.65, d.destZ);
          _lOpts.seed = 42 + glitchStep * 7;
          _lOpts.jitter = 0.16;
          _lOpts.widthStart = 0.12 * (1 - bu * 0.5);
          _lOpts.widthEnd = 0.07 * (1 - bu * 0.5);
          _lOpts.archY = 0.14;
          d.busArc
            .update(_v0, _v1, _lOpts)
            .setOpacity((1 - bu) * alphaK)
            .setDissolve(bu * 0.8)
            .setHdr(isEcho ? 1.8 : PAL.e.hdr)
            .setTime(t);
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// 4. R — Full Table Scan (Linear Rail, 2100x115px Comb + Stale Detonation)
// ---------------------------------------------------------------------------

function spawnRHitImpact(k, m) {
  const victimId = m.id;
  const ent = victimId != null ? k.ent(victimId) : null;
  if (victimId != null && ent) {
    k.socketPos(victimId, 'chest', _v0);
  } else if (fin(m.x, m.y)) {
    _v0.set(m.x * S, 0.85, m.y * S);
  } else {
    return;
  }
  const hx = _v0.x;
  const hy = _v0.y;
  const hz = _v0.z;

  // Check and detonate Stale stacks (+20% true damage per stack -> 1.0x / 1.3x / 1.6x burst)
  const staleStacks = consumeStaleStacks(k, victimId);
  if (staleStacks > 0) {
    spawnStalePurgeDetonation(k, hx, hy, hz, staleStacks, victimId);
    return;
  }

  // Standard scan-line slice impact (0 Stale stacks)
  if (victimId != null) {
    k.pulseRim(victimId, PAL.r.hexMid, 1.25, 0.22);
  }
  const dur = 0.34;
  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.09,
    sustainEnd: 0.16,
    hdrPeak: 2.7,
    onInit(ctx) {
      const d = ctx.data;
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -1.6,
        primary: PAL.r.mid,
        secondary: PAL.r.indigoStr,
        core: PAL.r.core,
      });
      d.sparks = ctx.burstInstanced('box', {
        origin: { x: hx, y: hy, z: hz },
        count: k.lite ? 4 : 7,
        delay: 0,
        life: 0.28,
        speedMin: 1.8,
        speedMax: 4.4,
        upMin: 0.6,
        upMax: 2.2,
        gravity: 8.0,
        scaleMin: 0.06,
        scaleMax: 0.12,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.4,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      if (d.sigil) {
        const s = lerp(0.45, 1.30, easeOutExpo(u));
        d.sigil
          .setPos(hx, hy, hz)
          .setRot(-HALF_PI, 0, u * 1.2)
          .setScale(s, s, 1)
          .setOpacity(clamp01((1 - u) * 1.15))
          .setTime(t);
      }
    },
  });
}

function fireRFullTableScan(k, m) {
  const sid = m && m.sid;
  const me = k.me(m || {});
  const oxSim = fin(m && m.x) ? m.x : me.x;
  const oySim = fin(m && m.y) ? m.y : me.y;
  resolveAimDir(k, m, _v2);
  const dx = _v2.x;
  const dz = _v2.z;

  const rangeSim = fin(m && m.range) ? m.range : 2100;
  const speedSim = fin(m && m.speed) ? m.speed : 2450;
  const widthSim = fin(m && m.width) ? m.width : 115;
  const rangeW = rangeSim * S; // 21.0 units
  const widthW = widthSim * S; // 1.15 units
  const halfW = widthW * 0.5;

  const holdSec = 0.095; // 95ms index-lock whine
  const flightSec = Math.max(0.28, rangeSim / Math.max(600, speedSim)); // ~0.857s
  const coolSec = 0.895; // 955ms..1850ms charred row-scan cooling aftermath
  const dur = holdSec + flightSec + coolSec;

  let startX = oxSim * S;
  let startY = 0.85;
  let startZ = oySim * S;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _v0);
    startX = _v0.x;
    startY = _v0.y;
    startZ = _v0.z;
    k.recoil(sid, 'r', 0.95);
    k.pulseRim(sid, PAL.r.hexMid, 1.8, 0.45);
  }

  const endX = oxSim * S + dx * rangeW;
  const endY = startY;
  const endZ = oySim * S + dz * rangeW;
  const yaw = Math.atan2(dx, dz);
  const latX = dz;
  const latZ = -dx;
  const combCount = k.lite ? 5 : 9; // Desktop: 9 comb teeth, Mobile: 5 strips
  const rulerPairs = k.lite ? 5 : 9;
  const emberCount = k.lite ? 12 : 24;

  // Authoritative Beat 2 lane telegraph via telegraph.js (exact 2100 x 115 px scan corridor)
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: oxSim,
      y: oySim,
      mode: 2,
      a: rangeW,
      b: halfW,
      ext: rangeW * 1.03,
      rot: -Math.atan2(dz, dx),
      color: PAL.r.hexMid,
      delay: holdSec + flightSec * 0.55,
    });
  } else {
    k.line(oxSim, oySim, dx, dz, rangeSim, widthSim, PAL.r.hexMid, 0.45, 0.22);
  }

  k.spawnEffect({
    dur,
    buildupEnd: 0.045,
    telegraphEnd: holdSec,
    holdStart: 0.02,
    holdEnd: holdSec,
    climaxEnd: holdSec + 0.11,
    sustainEnd: holdSec + flightSec,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxFired = false;

      // Transverse 115px sequential-read laser scanner bar head (DEPTH_FADE_GLSL)
      d.scanBar = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 6.5,
        contactWidth: 0.65,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Floor-level longitudinal contact burn line sweeping down the lane
      d.floorBurn = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 4.2,
        contactWidth: 0.72,
        hdrBoost: 2.3,
        additive: true,
      });

      // Beat 3 launch muzzle shock ring
      d.muzzleRing = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.r.hdr,
      });

      // Beat 1/3 index-lock muzzle reticle
      d.muzzleSigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        spinDir: -2.0,
        primary: PAL.r.mid,
        secondary: PAL.r.indigoStr,
        core: PAL.r.core,
      });

      // Wide carved row-scan wake trails (2 parallel rails on desktop, 1 wide center wake on mobile)
      d.wakeL = ctx.trail({
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 3.4,
        hdrBoost: 2.0,
      });
      d.wakeR = k.lite ? null : ctx.trail({
        dark: PAL.r.dark,
        mid: PAL.r.indigoStr,
        hot: PAL.r.core,
        scrollSpeed: 3.4,
        hdrBoost: 1.85,
      });

      // Single custom box bank for scanner architecture (max 30 instances <= 32 lite cap!):
      //  0..1                        : Twin dark #3B0E14 carriage rails flanking the 115px scanner head
      //  2..(2 + combCount - 1)      : 9 (or 5) parallel #D64545 / #5C7CFA comb-tooth data beams
      //  11..(11 + rulerPairs*2 - 1) : Left/right table-row ruler notches along corridor
      d.combGroup = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 2 + combCount + rulerPairs * 2,
        life: dur,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 2.3,
      });

      // 24 (12 mobile) seeded crimson-indigo address-hex embers drifting upward along swept lane
      d.embers = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: emberCount,
        life: dur,
        colorA: PAL.r.mid,
        colorB: PAL.r.indigoStr,
        hdr: 1.75,
      });
      d.emberSeed = ((ctx.rng() * 100000) | 0) + 137;
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t < holdSec * 0.5) d.climaxFired = false;
      if (!d.climaxFired && t >= holdSec) {
        d.climaxFired = true;
        k.lightWorld(startX + dx * 1.4, startY + 0.45, startZ + dz * 1.4, PAL.r.hexMid, 18, 0.36);
        k.bloomPulse(0.55, 0.24);
        k.shake(0.15);
        clearImpactOpts();
        _vPost.set(startX + dx * 1.5, startY, startZ + dz * 1.5);
        _impOpts.dur = 0.38;
        _impOpts.washA = PAL.r.mid;
        _impOpts.washB = PAL.r.indigoStr;
        _impOpts.shockwave = 0.26;
        _impOpts.shockDur = 0.34;
        _impOpts.impactFrame = 0.55;
        _impOpts.impactDur = 0.06;
        _impOpts.impactMode = 4;
        _impOpts.impactAngle = Math.atan2(dz, dx);
        _impOpts.chroma = 0.14;
        _impOpts.flash = 0.20;
        k.impactPost(_impOpts);
      }

      const inHold = t < holdSec;
      const flightU = clamp01((t - holdSec) / flightSec);
      const afterU = clamp01((t - (holdSec + flightSec)) / coolSec);
      const headDist = flightU * rangeW;
      const hx = startX + dx * headDist;
      const hz = startZ + dz * headDist;

      // Beat 1/3 muzzle index-lock reticle & launch shock ring
      if (d.muzzleSigil) {
        const sVis = t < holdSec + 0.24;
        if (!sVis) {
          d.muzzleSigil.setVisible(false);
        } else {
          const su = clamp01(t / (holdSec + 0.24));
          const sScl = inHold
            ? lerp(1.35, 0.52, easeInQuad(remap(t, 0, holdSec)))
            : lerp(0.58, 1.85, easeOutExpo(remap(t, holdSec, holdSec + 0.24)));
          d.muzzleSigil
            .setVisible(true)
            .setPos(startX, startY, startZ)
            .setRot(0, yaw, su * 1.8)
            .setScale(sScl, sScl, 1)
            .setOpacity((1 - su) * 1.25)
            .setTime(t);
        }
      }

      if (d.muzzleRing) {
        const mAge = t - holdSec;
        const mVis = mAge >= 0 && mAge < 0.28;
        if (!mVis) {
          d.muzzleRing.setVisible(false);
        } else {
          const mu = clamp01(mAge / 0.28);
          const mScl = lerp(0.32, 1.45, easeOutExpo(mu));
          d.muzzleRing.mesh.position.set(startX + dx * 0.3, startY, startZ + dz * 0.3);
          d.muzzleRing.mesh.lookAt(endX, endY, endZ);
          d.muzzleRing
            .setScale(mScl, mScl, mScl)
            .setOpacity(1 - mu)
            .setDissolve(mu)
            .setHdr(PAL.r.hdr)
            .setTime(t)
            .setVisible(true);
        }
      }

      // Transverse 115px sequential-read laser bar head
      if (d.scanBar) {
        if (inHold || afterU > 0.32) {
          d.scanBar.setVisible(false);
        } else {
          const bFade = 1 - remap(afterU, 0, 0.32);
          const leftX = hx - latX * halfW;
          const leftZ = hz - latZ * halfW;
          const rightX = hx + latX * halfW;
          const rightZ = hz + latZ * halfW;
          d.scanBar.mesh.position.set(leftX, 0.56, leftZ);
          d.scanBar.mesh.lookAt(rightX, 0.56, rightZ);
          d.scanBar
            .setScale(0.45 + 0.25 * beats.climax, 0.45 + 0.25 * beats.climax, widthW)
            .setOpacity(bFade * 0.98)
            .setDissolve(remap(afterU, 0, 0.32))
            .setHdr(PAL.r.hdr * (0.92 + 0.16 * beats.climax))
            .setTime(t)
            .setVisible(true);
        }
      }

      // Floor-level longitudinal contact burn line sweeping down the 2100px lane
      if (d.floorBurn) {
        if (inHold || afterU >= 0.96) {
          d.floorBurn.setVisible(false);
        } else {
          const tailDist = afterU > 0 ? easeInQuad(afterU) * rangeW * 0.85 : 0;
          const segLen = Math.max(0.25, headDist - tailDist);
          d.floorBurn.mesh.position.set(startX + dx * tailDist, 0.12, startZ + dz * tailDist);
          d.floorBurn.mesh.lookAt(endX, 0.12, endZ);
          d.floorBurn
            .setScale(widthW * 1.15, 0.22, segLen)
            .setOpacity(clamp01((1 - afterU) * 0.86))
            .setDissolve(smoothstep(0.05, 0.95, afterU))
            .setHdr(lerp(2.4, 0.75, afterU))
            .setTime(t)
            .setVisible(true);
        }
      }

      // Wide carved row-scan wake trails
      const wakeOp = inHold ? 0 : (1 - afterU) * 0.88;
      const wakeSpan = Math.min(0.95, (afterU > 0 ? (1 - afterU * 0.78) : 0.45));
      if (d.wakeL) {
        const off = d.wakeR ? halfW * 0.52 : 0;
        populateBusTrail(
          d.wakeL,
          startX, 0.22, startZ,
          endX, 0.22, endZ,
          flightU, wakeSpan, 12, (d.wakeR ? 0.34 : 0.78) * (1 - afterU * 0.55),
          ctx.cameraPos,
          latX * off, latZ * off,
        );
        d.wakeL.setOpacity(wakeOp).setDissolve(afterU).setTime(t);
      }
      if (d.wakeR) {
        populateBusTrail(
          d.wakeR,
          startX, 0.22, startZ,
          endX, 0.22, endZ,
          flightU, wakeSpan, 12, 0.34 * (1 - afterU * 0.55),
          ctx.cameraPos,
          -latX * halfW * 0.52, -latZ * halfW * 0.52,
        );
        d.wakeR.setOpacity(wakeOp).setDissolve(afterU).setTime(t);
      }

      // Carriage rails + 9 (or 5) comb-tooth data beams + table-row ruler notches
      if (d.combGroup) {
        const totalCombInst = 2 + combCount + rulerPairs * 2;
        if (afterU >= 0.95) {
          hideInstances(d.combGroup, 0, totalCombInst);
        } else if (inHold) {
          // Beat 1: Crimson-indigo row-index teeth converge horizontally onto weapon_tip
          const lockU = remap(t, 0, holdSec);
          const convSpread = lerp(widthW * 1.15, halfW * 0.75, easeInQuad(lockU));
          hideInstances(d.combGroup, 0, 2);
          for (let i = 0; i < combCount; i += 1) {
            const frac = combCount > 1 ? (i / (combCount - 1)) * 2 - 1 : 0;
            const lat = frac * convSpread;
            const isIndigo = (i & 1) === 1;
            d.combGroup.setInstance(
              2 + i,
              startX + dx * 0.25 + latX * lat,
              startY,
              startZ + dz * 0.25 + latZ * lat,
              0,
              yaw,
              0,
              0.055,
              0.075,
              lerp(0.22, 0.75, lockU),
              isIndigo ? PAL.r.hexIndigo : PAL.r.hexMid,
              1.4 + 0.9 * lockU,
            );
          }
          // Beat 2: Table-row ruler notches lining the 2100 x 115 px scan corridor
          const notchBase = 2 + combCount;
          for (let r = 0; r < rulerPairs; r += 1) {
            const rDist = ((r + 0.5) / rulerPairs) * rangeW;
            const rx = startX + dx * rDist;
            const rz = startZ + dz * rDist;
            d.combGroup.setInstance(notchBase + r * 2, rx + latX * halfW, 0.06, rz + latZ * halfW, 0, yaw, 0, 0.16, 0.03, 0.055, PAL.r.hexMid, 1.3 * lockU);
            d.combGroup.setInstance(notchBase + r * 2 + 1, rx - latX * halfW, 0.06, rz - latZ * halfW, 0, yaw, 0, 0.16, 0.03, 0.055, PAL.r.hexMid, 1.3 * lockU);
          }
        } else {
          // Beat 4 full-lane sweep + Beat 5 sequential soot cooling
          const headFade = 1 - remap(afterU, 0, 0.45);
          if (headFade > 0.01) {
            // 0..1: Dark #3B0E14 twin carriage rails flanking the 115px scanning bar
            const railLen = 1.45 * headFade;
            d.combGroup.setInstance(0, hx + latX * halfW - dx * 0.45, 0.52, hz + latZ * halfW - dz * 0.45, 0, yaw, 0, 0.12, 0.18, railLen, PAL.r.hexDark, 0.85);
            d.combGroup.setInstance(1, hx - latX * halfW - dx * 0.45, 0.52, hz - latZ * halfW - dz * 0.45, 0, yaw, 0, 0.12, 0.18, railLen, PAL.r.hexDark, 0.85);

            // 2..(2+combCount-1): 9 (or 5) parallel crimson/indigo comb-tooth data beams
            for (let i = 0; i < combCount; i += 1) {
              const frac = combCount > 1 ? (i / (combCount - 1)) * 2 - 1 : 0;
              const lat = frac * (halfW * 0.88);
              const isCenter = i === ((combCount - 1) >> 1);
              const isIndigo = (i & 1) === 1;
              const toothLen = (isCenter ? 2.45 : isIndigo ? 1.65 : 2.05) * headFade;
              const col = isCenter ? PAL.r.hexCore : isIndigo ? PAL.r.hexIndigo : PAL.r.hexMid;
              const hdr = (isCenter ? PAL.r.hdr : isIndigo ? 1.85 : 2.25) * headFade;
              d.combGroup.setInstance(
                2 + i,
                hx - dx * (toothLen * 0.42) + latX * lat,
                0.50,
                hz - dz * (toothLen * 0.42) + latZ * lat,
                0,
                yaw,
                0,
                isCenter ? 0.085 : 0.055,
                0.085,
                toothLen,
                col,
                hdr,
              );
            }
          } else {
            hideInstances(d.combGroup, 0, 2 + combCount);
          }

          // Table-row ruler notches cooling sequentially along the swept lane
          const notchBase = 2 + combCount;
          for (let r = 0; r < rulerPairs; r += 1) {
            const frac = (r + 0.5) / rulerPairs;
            const rDist = frac * rangeW;
            const swept = headDist >= rDist;
            const localCool = afterU > 0 ? clamp01((afterU - frac * 0.45) / 0.55) : 0;
            const nFade = 1 - localCool;
            if (nFade <= 0.02) {
              d.combGroup.setInstance(notchBase + r * 2, 0, 0, 0, 0, 0, 0, 0, 0, 0);
              d.combGroup.setInstance(notchBase + r * 2 + 1, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            } else {
              const rx = startX + dx * rDist;
              const rz = startZ + dz * rDist;
              const nCol = localCool > 0.35 ? PAL.r.hexDark : (swept ? PAL.r.hexCore : PAL.r.hexMid);
              const nHdr = localCool > 0.35 ? 0.65 : (swept ? 1.75 * nFade : 1.05);
              d.combGroup.setInstance(notchBase + r * 2, rx + latX * halfW, 0.06, rz + latZ * halfW, 0, yaw, 0, 0.18 * nFade, 0.03, 0.06, nCol, nHdr);
              d.combGroup.setInstance(notchBase + r * 2 + 1, rx - latX * halfW, 0.06, rz - latZ * halfW, 0, yaw, 0, 0.18 * nFade, 0.03, 0.06, nCol, nHdr);
            }
          }
        }
      }

      // 24 (12 mobile) seeded red-indigo address-hex embers drifting upward after sweep passes
      if (d.embers) {
        if (inHold) {
          hideInstances(d.embers, 0, emberCount);
        } else {
          for (let i = 0; i < emberCount; i += 1) {
            // Pure inline deterministic LCG per ember (zero allocations, 100% scrubbable)
            let st = (d.emberSeed + i * 7919) | 0;
            st = (st * 1664525 + 1013904223) | 0;
            const r0 = ((st >>> 0) % 10000) / 10000;
            st = (st * 1664525 + 1013904223) | 0;
            const r1 = ((st >>> 0) % 10000) / 10000;
            st = (st * 1664525 + 1013904223) | 0;
            const r2 = ((st >>> 0) % 10000) / 10000;
            st = (st * 1664525 + 1013904223) | 0;
            const r3 = ((st >>> 0) % 10000) / 10000;

            const frac = 0.05 + r0 * 0.93;
            const lat = (r1 * 2 - 1) * halfW * 0.95;
            const spd = 0.85 + r2 * 1.40;
            const baseScl = 0.055 + r3 * 0.060;
            const delay = r1 * 0.22;

            const passT = holdSec + frac * flightSec + delay;
            const age = t - passT;
            const life = 0.78;
            if (age <= 0 || age >= life) {
              d.embers.setInstance(i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
              continue;
            }
            const eu = age / life;
            const fadeE = smoothstep(0, 0.12, eu) * (1 - smoothstep(0.55, 1.0, eu));
            const eDist = frac * rangeW;
            const ex = startX + dx * eDist + latX * lat;
            const ey = 0.12 + spd * age;
            const ez = startZ + dz * eDist + latZ * lat;
            const scl = baseScl * fadeE;
            const col = (i % 3) === 0 ? PAL.r.hexIndigo : (eu < 0.35 ? PAL.r.hexMid : PAL.r.hexDark);
            const hdr = eu < 0.35 ? 1.65 : 0.75;
            d.embers.setInstance(i, ex, ey, ez, age * 4.5 + i, age * 3.2, 0, scl, scl, scl, col, hdr);
          }
        }
      }
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// Module Export Contract
// ---------------------------------------------------------------------------

const atk = {
  upgraded: true,
  topology: 'Linear Rail',
  speed: 1950,
  fire(k, a, fromPos, toPos) {
    if (!fromPos || !toPos) return false;
    return fireAutoAttack(k, a, fromPos, toPos);
  },
  hit(k, a, hitPos) {
    if (!hitPos) return;
    hitAutoAttack(k, a, hitPos);
  },
};

const q = {
  upgraded: true,
  topology: 'Linear Rail',
  cast(k, m) {
    if (!m) return false;
    if (m.k === 'echoFire') return triggerEchoFire(k, m);
    if (m.k === 'buff') {
      if (m.sid != null && k.ent(m.sid)) {
        k.socketPos(m.sid, 'chest', _v0);
        spawnQCdRefundTick(k, m.sid, _v0.x, _v0.y + 0.65, _v0.z);
        k.pulseRim(m.sid, PAL.q.hexCore, 1.15, 0.20);
      }
      return true;
    }
    if (m.k === 'hit') {
      spawnQHitSnap(k, m);
      return false;
    }
    if (m.k === 'proj' || !m.k) {
      return fireQBatchJob(k, m);
    }
    return false;
  },
  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const wx = x * S;
    const wz = y * S;
    k.spawnEffect({
      dur: 0.34,
      holdEnd: 0.02,
      hdrPeak: PAL.q.hdr,
      onInit(ctx) {
        ctx.data.sigil = ctx.mesh('sigil', 'plane', {
          style: 5,
          spinDir: 1.4,
          primary: PAL.q.mid,
          secondary: PAL.q.dark,
          core: PAL.q.core,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const s = ctx.data.sigil;
        if (!s) return;
        const scl = lerp(0.42, 1.15, easeOutExpo(beats.progress));
        s.setPos(wx, 0.08, wz)
          .setRot(-HALF_PI, 0, t * 1.8)
          .setScale(scl, scl, 1)
          .setOpacity(1 - beats.progress)
          .setTime(t);
      },
    });
  },
};

const w = {
  upgraded: true,
  topology: 'Curved Refractive Dome/Wall',
  cast(k, m) {
    if (!m) return false;
    if (m.k === 'echoFire') return triggerEchoFire(k, m);
    if (m.k === 'echo' || !m.k) {
      spawnWCacheLine(k, m);
      return true;
    }
    return false;
  },
  land(k, m, x, y) {
    if (!fin(x, y)) return;
    spawnWEchoFireClimax(k, m && m.sid, null, x * S, y * S);
  },
};

const e = {
  upgraded: true,
  topology: 'Orthogonal Cage',
  cast(k, m) {
    if (!m) return false;
    if (m.k === 'echoFire') return triggerEchoFire(k, m);
    if (m.k === 'untarget') {
      if (m.sid != null) k.pulseRim(m.sid, PAL.e.untargetHex, 1.6, 0.60);
      return true;
    }
    if (m.k === 'blink' || !m.k) {
      return castEFailover(k, m);
    }
    return false;
  },
  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const wx = x * S;
    const wz = y * S;
    k.spawnEffect({
      dur: 0.42,
      holdEnd: 0.03,
      hdrPeak: PAL.e.hdr,
      onInit(ctx) {
        ctx.data.cage = ctx.mesh('solid', 'cageFrame', {
          dark: PAL.e.dark,
          mid: PAL.e.mid,
          core: PAL.e.core,
          hdrBoost: 2.0,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const c = ctx.data.cage;
        if (!c) return;
        const s = lerp(0.85, 1.15, easeOutQuad(beats.progress));
        c.setPos(wx, 0.04, wz)
          .setScale(s, 1.35 * (1 - beats.aftermath), s)
          .setOpacity(1 - beats.aftermath)
          .setDissolve(beats.aftermath)
          .setTime(t);
      },
    });
  },
};

const r = {
  upgraded: true,
  topology: 'Linear Rail',
  cast(k, m) {
    if (!m) return false;
    if (m.k === 'hit') {
      spawnRHitImpact(k, m);
      return false;
    }
    if (m.k === 'proj' || !m.k) {
      return fireRFullTableScan(k, m);
    }
    return false;
  },
  land(k, m, x, y) {
    if (!fin(x, y)) return;
    spawnStalePurgeDetonation(k, x * S, 0.85, y * S, 1, null);
  },
};

export default { atk, q, w, e, r };

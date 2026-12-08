/**
 * Champion AAA 3D VFX Module: Ticket (`ticket`) — the IT Helpdesk.
 *
 * Locked Topologies & 3-Value HDR Palettes (selective bloom > 1.05 on hot cores only):
 *  - AA (Basic Attack)   : Linear Rail     | #0B2838 / #4FC3F7 / #E6FAFF (2.0x)
 *  - Q  (Escalate)       : Catenary Chains | #0A2638 / #4FC3F7 / #FFFFFF (2.7x)
 *  - W  (Knowledge Base) : Spline Tendrils | #1E1B3B / #B2EBF2 / #FFFFFF (2.4x)
 *  - E  (Raise Ticket)   : Catenary Chains | #362A08 / #FFD23F / #FFFFFF (2.7x)
 *  - R  (Major Incident) : Catenary Chains | #3D0A0E / #FF3E3B / #FFFFFF (3.1x)
 *
 * Programmer-office motifs: perforated sky-cyan helpdesk ticket-stub darts with
 * paper-chad bursts and Open-mark CD-shave return sparks, coiled cyan-white
 * telephone-cord grapple with P1 escalation clasp and crossed-headset silence
 * crest, braided Knowledge Base wiki-page spline tendrils with 500ms shield
 * sheen, hovering golden priority-ticket beacon with 1500px interactive rescue
 * zip-line and "CLOSED — WON'T FIX" enemy-close crunch, and colossal crimson P1
 * Major Incident server-cable hollow annulus (110-330px, stark safe eye center)
 * with floor-bollard root shackles and golden E-reset cue.
 *
 * Plain JavaScript ES module (Three.js r160), deterministic scrubbable
 * evaluateAt(t) timelines via VfxPool, zero non-deterministic RNG, zero
 * per-frame heap allocations, and WebGL2 DepthTexture soft contact seams.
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
// Locked 3-Value HDR Palettes (Dark <= 0.35 / Mid <= 0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#0B2838',
    mid: '#4FC3F7',
    core: '#E6FAFF',
    hexDark: 0x0b2838,
    hexMid: 0x4fc3f7,
    hexCore: 0xe6faff,
    hdr: 2.0,
  },
  q: {
    dark: '#0A2638',
    mid: '#4FC3F7',
    core: '#FFFFFF',
    hexDark: 0x0a2638,
    hexMid: 0x4fc3f7,
    hexCore: 0xffffff,
    hdr: 2.7,
  },
  w: {
    dark: '#1E1B3B',
    mid: '#B2EBF2',
    core: '#FFFFFF',
    warn: '#FF6B4A',
    hexDark: 0x1e1b3b,
    hexMid: 0xb2ebf2,
    hexCore: 0xffffff,
    hexWarn: 0xff6b4a,
    hdr: 2.4,
  },
  e: {
    dark: '#362A08',
    mid: '#FFD23F',
    core: '#FFFFFF',
    closed: '#FF3B3B',
    hexDark: 0x362a08,
    hexMid: 0xffd23f,
    hexCore: 0xffffff,
    hexClosed: 0xff3b3b,
    hdr: 2.7,
  },
  r: {
    dark: '#3D0A0E',
    mid: '#FF3E3B',
    core: '#FFFFFF',
    gold: '#FFD23F',
    hexDark: 0x3d0a0e,
    hexMid: 0xff3e3b,
    hexCore: 0xffffff,
    hexGold: 0xffd23f,
    hdr: 3.1,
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
const _eulerOut = [0, 0, 0];

const _lOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.08,
  widthStart: 0.11,
  widthEnd: 0.08,
  archY: 0.0,
};

const _impOpts = {
  worldPos: _vPost,
  dur: 0.30,
  washA: '#4FC3F7',
  washB: '#FFFFFF',
  shockwave: 0,
  shockDur: 0.28,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.04,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

// Bounded active-state maps for live gameplay coordination & clean teardown
const activeOpenMarks = new Map();  // victimId -> { handle, pingAt }
const activeQFlights = new Map();   // sid -> { handle, hit, ox, oy, oz, dx, dz, rangeW }
const activeTethers = new Map();    // tid / sid -> rec
const activeBeacons = new Map();    // oid / sid -> rec
const activeZips = new Map();       // oid / id -> { handle }
const recentRCasts = new Map();     // sid -> { at, delayMs }

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function resetImpOpts(wx, wy, wz, dur) {
  _vPost.set(wx, wy, wz);
  _impOpts.worldPos = _vPost;
  _impOpts.dur = dur;
  _impOpts.washA = PAL.q.mid;
  _impOpts.washB = PAL.q.core;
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

/**
 * Exact Three.js XYZ Euler angles aligning local +Z along (dx, dy, dz).
 * Writes into module-level _eulerOut with zero heap allocations.
 */
function alignZToDir(dx, dy, dz) {
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) {
    _eulerOut[0] = 0;
    _eulerOut[1] = 0;
    _eulerOut[2] = 0;
    return _eulerOut;
  }
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  const clampedX = ux < -1 ? -1 : ux > 1 ? 1 : ux;
  _eulerOut[0] = Math.atan2(-uy, uz);
  _eulerOut[1] = Math.asin(clampedX);
  _eulerOut[2] = 0;
  return _eulerOut;
}

function isTargetOpenMarked(k, targetId) {
  if (targetId == null) return false;
  if (activeOpenMarks.has(targetId)) return true;
  const ent = k.ent(targetId);
  if (!ent || !ent.buffs) return false;
  const s = String(ent.buffs);
  return s.includes('open') || s.includes('kit:open');
}

function det01(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function hideInstancedRange(group, start, end, hex) {
  if (!group) return;
  const lim = Math.min(end, group.count);
  for (let i = start; i < lim; i += 1) {
    group.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, hex, 0);
  }
}

// ---------------------------------------------------------------------------
// Q Shared Helpers: Open Ticket Mark (4000ms), Hit/Pull/Silence, Miss Recoil
// ---------------------------------------------------------------------------

function spawnOpenTicketBadge(k, victimId, wxFallback, wzFallback, durSec = 4.0) {
  if (victimId != null) {
    const prev = activeOpenMarks.get(victimId);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeOpenMarks.delete(victimId);
  }

  const totalDur = Math.max(0.8, durSec);
  const rec = { handle: null, pingUntilT: -1, lastT: 0 };

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.05,
    holdEnd: 0.09,
    climaxEnd: 0.18,
    sustainEnd: Math.max(0.4, totalDur - 0.35),
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wy = 1.95;
      d.wz = wzFallback;

      // 4-part beveled 3D hovering "OPEN" ticket-tag badge above target head
      d.badge = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 4,
        life: totalDur,
        hdr: 1.0,
      });

      if (!k.lite) {
        d.halo = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.q.mid,
          secondary: PAL.q.dark,
          core: PAL.q.core,
          spinDir: 1.2,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      rec.lastT = t;

      if (d.vid != null) {
        const ve = k.ent(d.vid);
        if (ve && ve.dead) {
          hideInstancedRange(d.badge, 0, 4, PAL.q.hexDark);
          if (d.halo) d.halo.setVisible(false);
          return;
        }
        if (ve) {
          k.socketPos(d.vid, 'head', _vA);
          d.wx = _vA.x;
          d.wy = _vA.y + 0.45; // Locked brief height: 0.45 u above target head
          d.wz = _vA.z;
        }
      }

      const fade = 1.0 - beats.aftermath;
      const pop = easeOutBack(clamp01(t / 0.14)) * fade;
      const pingPulse = t <= rec.pingUntilT
        ? (1.0 - smoothstep(rec.pingUntilT - 0.22, rec.pingUntilT, t))
        : 0;
      const bob = Math.sin(t * 4.2) * 0.045;
      const cy = d.wy + bob;
      const yaw = t * 2.1;
      const s = pop * (1.0 + 0.28 * pingPulse + 0.16 * beats.climax);
      const coreHdr = lerp(1.45, PAL.q.hdr, Math.max(beats.climax, pingPulse));

      if (d.badge) {
        if (s > 0.01) {
          // 0: Dark perforated ticket border frame
          d.badge.setInstance(0, d.wx, cy, d.wz, 0.08, yaw, 0, 0.34 * s, 0.21 * s, 0.032 * s, PAL.q.hexDark, 0.85);
          // 1: Sky-cyan ticket body
          d.badge.setInstance(1, d.wx, cy - 0.012 * s, d.wz, 0.08, yaw, 0, 0.30 * s, 0.15 * s, 0.042 * s, PAL.q.hexMid, 1.0 + 0.55 * pingPulse);
          // 2: Hot glowing perforated top tear-strip (> 1.05 bloom core)
          d.badge.setInstance(2, d.wx, cy + 0.082 * s, d.wz, 0.08, yaw, 0, 0.31 * s, 0.042 * s, 0.048 * s, PAL.q.hexCore, coreHdr);
          // 3: Printed "OPEN" ink bar across ticket face
          d.badge.setInstance(3, d.wx, cy - 0.018 * s, d.wz, 0.08, yaw, 0, 0.21 * s, 0.032 * s, 0.052 * s, PAL.q.hexDark, 0.8);
        } else {
          hideInstancedRange(d.badge, 0, 4, PAL.q.hexDark);
        }
      }

      if (d.halo) {
        const hs = (0.48 + 0.16 * pingPulse) * pop;
        d.halo
          .setVisible(hs > 0.01)
          .setPos(d.wx, cy - 0.12, d.wz)
          .setRot(-HALF_PI, 0, yaw)
          .setScale(hs, hs, 1)
          .setOpacity(clamp01(fade * (0.55 + 0.45 * pingPulse)))
          .setTime(t);
      }
    },
    onDispose() {
      if (victimId != null) {
        const cur = activeOpenMarks.get(victimId);
        if (cur && cur.handle === handle) activeOpenMarks.delete(victimId);
      }
    },
  });

  rec.handle = handle;
  if (victimId != null && handle) {
    activeOpenMarks.set(victimId, rec);
  }
}

function spawnCdShaveSpark(k, fromPos, casterId) {
  if (casterId == null || !k.ent(casterId)) return;
  const sx = fromPos.x, sy = fromPos.y, sz = fromPos.z;
  k.socketPos(casterId, 'hand_r', _vB);
  const tx0 = _vB.x, ty0 = _vB.y, tz0 = _vB.z;
  const dur = 0.24;

  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd: 0.03,
    climaxEnd: 0.18,
    sustainEnd: 0.20,
    hdrPeak: PAL.aa.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sx = sx; d.sy = sy; d.sz = sz;
      d.tx = tx0; d.ty = ty0; d.tz = tz0;
      d.casterId = casterId;
      d.arrived = false;
      d.trailReady = false;
      d.prevT = -1;

      d.spark = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: 2,
        life: dur,
        hdr: PAL.aa.hdr,
      });

      d.ribbon = ctx.trail({
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.aa.hdr,
        additive: true,
      });
    },
    onUpdate(t, dt, _beats, ctx) {
      const d = ctx.data;
      if (d.casterId != null && k.ent(d.casterId)) {
        k.socketPos(d.casterId, 'hand_r', _vA);
        d.tx = _vA.x; d.ty = _vA.y; d.tz = _vA.z;
      }

      const u = clamp01(t / 0.19);
      const eu = easeOutQuad(u);
      const px = lerp(d.sx, d.tx, eu);
      const py = lerp(d.sy, d.ty, eu) + Math.sin(u * PI) * 0.65;
      const pz = lerp(d.sz, d.tz, eu);
      const fade = 1.0 - smoothstep(0.17, dur, t);

      if (t < 0.18) d.arrived = false;
      if (!d.arrived && t >= 0.18) {
        d.arrived = true;
        k.pulseRim(d.casterId, PAL.aa.hexCore, 1.15, 0.16);
      }

      if (d.spark) {
        const sc = 0.26 * (1.0 - 0.35 * u) * fade;
        d.spark.setInstance(0, px, py, pz, 0, 0, 0, sc, sc, sc, PAL.aa.hexCore, PAL.aa.hdr);
        const popSc = d.arrived ? 0.42 * fade : 0;
        d.spark.setInstance(1, d.tx, d.ty, d.tz, 0, 0, 0, popSc, popSc, popSc, PAL.aa.hexCore, PAL.aa.hdr);
      }

      if (d.ribbon) {
        const isScrub = dt === 0 || !d.trailReady || t < d.prevT;
        if (isScrub) {
          const steps = 6;
          for (let i = 0; i <= steps; i += 1) {
            const su = Math.max(0, u - 0.32 * (1.0 - i / steps));
            const seu = easeOutQuad(su);
            _vC.set(
              lerp(d.sx, d.tx, seu),
              lerp(d.sy, d.ty, seu) + Math.sin(su * PI) * 0.65,
              lerp(d.sz, d.tz, seu),
            );
            if (i === 0) d.ribbon.reset(_vC);
            else d.ribbon.push(_vC, ctx.cameraPos, 0.08);
          }
          d.trailReady = true;
        } else {
          _vC.set(px, py, pz);
          d.ribbon.push(_vC, ctx.cameraPos, 0.08);
        }
        d.ribbon.setOpacity(clamp01(fade * 0.9)).setTime(t);
      }

      d.prevT = t;
    },
  });
}

function spawnQHitAndPull(k, sid, targetId, hxFallback, hyFallback, hzFallback, silenceMs = 700) {
  const holdEnd = 0.055; // Locked 55ms cord-tension freeze onto target chest
  const pullEnd = 0.42;  // 520px yank duration
  const silenceDur = Math.max(0.45, silenceMs / 1000);
  const recoilEnd = pullEnd + 0.45; // Locked +450ms cooling aftermath
  const totalDur = Math.max(recoilEnd, holdEnd + silenceDur + 0.12);

  let sx0 = hxFallback, sy0 = 0.88, sz0 = hzFallback;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'weapon_tip', _vA);
    sx0 = _vA.x; sy0 = _vA.y; sz0 = _vA.z;
  }

  let tx0 = hxFallback, ty0 = hyFallback, tz0 = hzFallback;
  if (targetId != null && k.ent(targetId)) {
    k.socketPos(targetId, 'chest', _vB);
    tx0 = _vB.x; ty0 = _vB.y; tz0 = _vB.z;
  }

  const coilCount = k.lite ? 10 : 16;
  const crestCount = 6; // Crossed-headset mute ring (2 earcups + headband + mic + crimson/white mute slash)

  // Spawn 4000ms hovering OPEN ticket-tag badge above target head
  spawnOpenTicketBadge(k, targetId, tx0, tz0, 4.0);

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: holdEnd + 0.065,
    sustainEnd: pullEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.targetId = targetId;
      d.sx = sx0; d.sy = sy0; d.sz = sz0;
      d.hx = sx0; d.hy = sy0; d.hz = sz0;
      d.tx = tx0; d.ty = ty0; d.tz = tz0;
      d.headX = tx0; d.headY = ty0 + 0.72; d.headZ = tz0;
      d.coilCount = coilCount;
      d.crestCount = crestCount;
      d.holdEnd = holdEnd;
      d.pullEnd = pullEnd;
      d.silenceDur = silenceDur;
      d.climaxFired = false;

      // Helical coiled telephone-cord sheath
      d.helix = ctx.mesh('ribbon', 'beamHelix', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 6.5,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Climax silence wave ring at target chest
      d.muteRing = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 1.8,
      });

      // Instanced coiled telephone-cord segments + P1 escalation clasp + crossed-headset mute crest
      d.parts = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: coilCount + crestCount,
        life: totalDur,
        hdr: 1.0,
      });

      // Beat 5: 10 seeded cyan-white recoiling coil sparks along live retracting cord
      d.recoilSparks = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: k.lite ? 6 : 10,
        life: totalDur,
        hdr: 2.2,
      });
      d.sparkSeed = Math.floor(ctx.rng() * 997);
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, t >= d.pullEnd ? 'hand_r' : 'weapon_tip', _vA);
        d.sx = _vA.x; d.sy = _vA.y; d.sz = _vA.z;
      }
      if (d.targetId != null && k.ent(d.targetId)) {
        const te = k.ent(d.targetId);
        if (!te.dead) {
          k.socketPos(d.targetId, 'chest', _vB);
          d.tx = _vB.x; d.ty = _vB.y; d.tz = _vB.z;
          k.socketPos(d.targetId, 'head', _vC);
          d.headX = _vC.x; d.headY = _vC.y + 0.16; d.headZ = _vC.z;
        }
      }

      // Beat 3 Climax: 2-frame 2.7x white-cyan silence flash, shockwave, bloom, shake, light
      if (t < d.holdEnd) d.climaxFired = false;
      if (!d.climaxFired && t >= d.holdEnd) {
        d.climaxFired = true;
        if (d.sid != null) k.recoil(d.sid, 'q', 0.42);
        if (d.targetId != null) k.pulseRim(d.targetId, PAL.q.hexCore, 1.9, 0.32);
        resetImpOpts(d.tx, d.ty, d.tz, 0.28);
        _impOpts.washA = PAL.q.mid;
        _impOpts.washB = PAL.q.core;
        _impOpts.shockwave = 0.30;
        _impOpts.shockDur = 0.25;
        _impOpts.flash = 0.24;
        _impOpts.impactFrame = 0.45;
        _impOpts.impactDur = 0.036; // 2 frames
        k.impactPost(_impOpts);
        k.bloomPulse(0.48, 0.18);
        k.shake(0.08);
        k.lightWorld(d.tx, d.ty + 0.35, d.tz, PAL.q.hexMid, 12, 0.25);
      }

      // Cord endpoint: locked to target during hold+pull, retracts smoothly to hand_r in aftermath
      const retractU = remap(t, d.pullEnd, d.pullEnd + 0.42);
      const retractEase = easeOutCubic(retractU);
      const ex = lerp(d.tx, d.sx, retractEase);
      const ey = lerp(d.ty, d.sy, retractEase);
      const ez = lerp(d.tz, d.sz, retractEase);
      const cordFade = 1.0 - smoothstep(0.65, 1.0, retractU);

      const dx = ex - d.sx;
      const dy = ey - d.sy;
      const dz = ez - d.sz;
      const dist = Math.hypot(dx, dy, dz);
      const horiz = Math.max(0.001, Math.hypot(dx, dz));
      const sideX = -dz / horiz;
      const sideZ = dx / horiz;
      const taut = t >= d.holdEnd && t <= d.pullEnd;
      const sag = taut ? 0.04 : (0.28 * (1.0 - retractEase));

      // Helical ribbon sheath stretched cleanly from weapon_tip to clasp
      if (d.helix) {
        const showHelix = cordFade > 0.02 && dist > 0.15;
        d.helix.setVisible(showHelix);
        if (showHelix) {
          d.helix.setPos(d.sx, d.sy, d.sz);
          d.helix.mesh.lookAt(ex, ey, ez);
          const rad = (taut ? 0.36 : 0.26) * (1.0 + 0.25 * beats.climax) * (1.0 - 0.35 * beats.holdDip);
          d.helix.setScale(rad, rad, dist);
          d.helix.setOpacity(clamp01(cordFade * (0.78 + 0.22 * beats.climax)));
          d.helix.setDissolve(retractU);
          d.helix.setHdr(t < d.holdEnd ? lerp(1.1, 0.55, beats.holdDip) : lerp(1.45, PAL.q.hdr, beats.climax));
          d.helix.setTime(t);
        }
      }

      // Coiled telephone-cord segments (indices 0 .. coilCount - 1)
      if (d.parts) {
        const segLen = Math.max(0.08, (dist / d.coilCount) * 1.12);
        const coilR = taut ? 0.075 : 0.125;
        for (let i = 0; i < d.coilCount; i += 1) {
          if (cordFade <= 0.02 || dist < 0.15) {
            d.parts.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
            continue;
          }
          const frac = (i + 0.5) / d.coilCount;
          const env = Math.sin(frac * PI);
          const spiralAng = frac * PI * 10.0 - t * 14.0;
          const offS = Math.cos(spiralAng) * coilR * env;
          const offY = Math.sin(spiralAng) * coilR * env - sag * env;
          const px = lerp(d.sx, ex, frac) + sideX * offS;
          const py = lerp(d.sy, ey, frac) + offY;
          const pz = lerp(d.sz, ez, frac) + sideZ * offS;
          const e = alignZToDir(dx, dy, dz);
          const isLast = i === d.coilCount - 1;
          const ridge = (i % 3 === 0);
          const col = isLast || beats.climax > 0.35 ? PAL.q.hexCore : (ridge ? PAL.q.hexMid : PAL.q.hexDark);
          const hdr = isLast
            ? lerp(1.6, PAL.q.hdr, beats.climax)
            : (ridge ? (taut ? 1.45 : 1.0) : 0.85);
          const thick = (isLast ? 0.13 : 0.055) * cordFade;
          d.parts.setInstance(
            i,
            px, py, pz,
            e[0], e[1], spiralAng * 0.4,
            thick,
            thick * (isLast ? 1.15 : 0.85),
            isLast ? 0.24 * cordFade : segLen * 0.85,
            col,
            hdr,
          );
        }

        // Crossed-headset silence mute crest (indices coilCount .. coilCount + 5, 700ms silence)
        const silU = remap(t, d.holdEnd, d.holdEnd + d.silenceDur);
        const silFade = t >= d.holdEnd && silU < 1.0
          ? (1.0 - smoothstep(0.72, 1.0, silU))
          : 0;
        const ms = easeOutBack(clamp01((t - d.holdEnd) / 0.09)) * silFade;
        const baseIdx = d.coilCount;
        if (ms > 0.01) {
          const cy = d.headY + 0.14 + Math.sin(t * 7.0) * 0.03;
          const camYaw = Math.atan2(ctx.cameraPos.x - d.headX, ctx.cameraPos.z - d.headZ);
          const rightX = Math.cos(camYaw);
          const rightZ = -Math.sin(camYaw);
          const earOff = 0.21 * ms;
          // Left & right headset earcups
          d.parts.setInstance(baseIdx + 0, d.headX - rightX * earOff, cy, d.headZ - rightZ * earOff, 0, camYaw, 0, 0.08 * ms, 0.16 * ms, 0.10 * ms, PAL.q.hexDark, 0.85);
          d.parts.setInstance(baseIdx + 1, d.headX + rightX * earOff, cy, d.headZ + rightZ * earOff, 0, camYaw, 0, 0.08 * ms, 0.16 * ms, 0.10 * ms, PAL.q.hexDark, 0.85);
          // Headset top arc band
          d.parts.setInstance(baseIdx + 2, d.headX, cy + 0.14 * ms, d.headZ, 0, camYaw, 0, 0.44 * ms, 0.055 * ms, 0.075 * ms, PAL.q.hexMid, 1.05);
          // Mic boom
          d.parts.setInstance(baseIdx + 3, d.headX + rightX * (0.09 * ms), cy - 0.10 * ms, d.headZ + rightZ * (0.09 * ms), 0, camYaw, 0.25, 0.22 * ms, 0.032 * ms, 0.04 * ms, PAL.q.hexMid, 1.0);
          // Crossed mute slash outer bar
          d.parts.setInstance(baseIdx + 4, d.headX, cy + 0.02 * ms, d.headZ, 0, camYaw, 0.785, 0.56 * ms, 0.068 * ms, 0.12 * ms, PAL.q.hexMid, 1.25);
          // Hot white mute slash core (> 1.05 selective bloom)
          d.parts.setInstance(baseIdx + 5, d.headX, cy + 0.02 * ms, d.headZ, 0, camYaw, 0.785, 0.50 * ms, 0.030 * ms, 0.135 * ms, PAL.q.hexCore, lerp(1.7, PAL.q.hdr, beats.climax));
        } else {
          hideInstancedRange(d.parts, baseIdx, baseIdx + 6, PAL.q.hexDark);
        }
      }

      // Silence wave ring expanding around target chest at climax
      if (d.muteRing) {
        const ru = remap(t, d.holdEnd, d.holdEnd + 0.36);
        const vis = t >= d.holdEnd && ru < 1.0;
        const rScl = lerp(0.55, 1.65, easeOutExpo(ru));
        d.muteRing
          .setVisible(vis)
          .setPos(d.tx, d.ty, d.tz)
          .setRot(-HALF_PI, 0, t * 4.5)
          .setScale(rScl, rScl, 1)
          .setOpacity(vis ? (1.0 - ru) * 0.95 : 0)
          .setTime(t);
      }

      // Beat 5: 10 seeded cyan-white recoiling sparks shedding off the retracting cord
      if (d.recoilSparks) {
        const rT = t - d.pullEnd;
        const sCnt = d.recoilSparks.count;
        if (rT <= 0 || rT >= 0.45) {
          hideInstancedRange(d.recoilSparks, 0, sCnt, PAL.q.hexDark);
        } else {
          const ru = clamp01(rT / 0.45);
          const sFade = smoothstep(0.0, 0.08, ru) * (1.0 - smoothstep(0.5, 1.0, ru));
          const effT = (1.0 - Math.exp(-2.8 * rT)) / 2.8;
          for (let i = 0; i < sCnt; i += 1) {
            const sd = d.sparkSeed + i * 17;
            const frac = 0.15 + 0.75 * det01(sd);
            const ang = det01(sd + 3) * TAU;
            const spd = lerp(1.4, 3.8, det01(sd + 5));
            const upV = lerp(0.8, 2.2, det01(sd + 7));
            const px = lerp(d.sx, ex, frac) + Math.cos(ang) * spd * effT;
            const py = Math.max(0.06, lerp(d.sy, ey, frac) + upV * effT - 2.4 * rT * rT);
            const pz = lerp(d.sz, ez, frac) + Math.sin(ang) * spd * effT;
            const sc = lerp(0.14, 0.24, det01(sd + 11)) * sFade;
            const hot = (i & 1) === 0;
            d.recoilSparks.setInstance(i, px, py, pz, 0, 0, 0, sc, sc, sc, hot ? PAL.q.hexCore : PAL.q.hexMid, hot ? 2.2 : 1.45);
          }
        }
      }
    },
  });
}

function spawnQMissRecoil(k, sid, endX, endY, endZ) {
  let sx0 = endX, sy0 = 0.85, sz0 = endZ;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'hand_r', _vA);
    sx0 = _vA.x; sy0 = _vA.y; sz0 = _vA.z;
  }
  const dur = 0.42;
  const coilCount = k.lite ? 8 : 14;

  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd: 0.04,
    climaxEnd: 0.08,
    sustainEnd: 0.14,
    hdrPeak: 1.35,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.sx = sx0; d.sy = sy0; d.sz = sz0;
      d.ex = endX; d.ey = endY; d.ez = endZ;
      d.coilCount = coilCount;

      d.coils = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: coilCount,
        life: dur,
        hdr: 1.0,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: endX, y: endY, z: endZ },
        count: k.lite ? 4 : 6,
        delay: 0.02,
        life: 0.34,
        speedMin: 0.7,
        speedMax: 1.8,
        upMin: 0.4,
        upMax: 1.2,
        drag: 3.0,
        gravity: 3.8,
        scaleMin: 0.09,
        scaleMax: 0.16,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.1,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'hand_r', _vA);
        d.sx = _vA.x; d.sy = _vA.y; d.sz = _vA.z;
      }

      const u = clamp01(t / dur);
      const reel = easeOutQuad(u);
      const tx = lerp(d.ex, d.sx, reel);
      const ty = lerp(d.ey, d.sy, reel);
      const tz = lerp(d.ez, d.sz, reel);
      const fade = 1.0 - smoothstep(0.55, 1.0, u);
      const dx = tx - d.sx, dy = ty - d.sy, dz = tz - d.sz;
      const dist = Math.hypot(dx, dy, dz);
      const horiz = Math.max(0.001, Math.hypot(dx, dz));
      const sideX = -dz / horiz, sideZ = dx / horiz;

      if (d.coils) {
        const sag = 0.48 * (1.0 - reel * 0.7);
        const segLen = Math.max(0.06, (dist / d.coilCount) * 1.05);
        for (let i = 0; i < d.coilCount; i += 1) {
          if (fade <= 0.02 || dist < 0.12) {
            d.coils.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
            continue;
          }
          const frac = (i + 0.5) / d.coilCount;
          const env = Math.sin(frac * PI);
          const ang = frac * PI * 9.0 + t * 10.0;
          const px = lerp(d.sx, tx, frac) + sideX * Math.cos(ang) * 0.11 * env;
          const py = Math.max(0.06, lerp(d.sy, ty, frac) - sag * env + Math.sin(ang) * 0.07 * env);
          const pz = lerp(d.sz, tz, frac) + sideZ * Math.cos(ang) * 0.11 * env;
          const e = alignZToDir(dx, dy, dz);
          d.coils.setInstance(
            i,
            px, py, pz,
            e[0], e[1], ang * 0.3,
            0.048 * fade, 0.042 * fade, segLen * 0.78,
            (i & 1) ? PAL.q.hexMid : PAL.q.hexDark,
            0.9,
          );
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// W Shared Helper: Knowledge Base Fold-Shut Dissolve Aftermath (+380ms)
// ---------------------------------------------------------------------------

function spawnWTetherDissolve(k, ax, ay, az, bx, by, bz) {
  const dur = 0.38;
  const pageCount = k.lite ? 4 : 6;
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5 + 0.55;
  const mz = (az + bz) * 0.5;

  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd: 0.04,
    climaxEnd: 0.08,
    sustainEnd: 0.14,
    hdrPeak: 1.8,
    onInit(ctx) {
      const d = ctx.data;
      d.ax = ax; d.ay = ay; d.az = az;
      d.bx = bx; d.by = by; d.bz = bz;
      d.pageCount = pageCount;

      d.foldingPages = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: pageCount,
        life: dur,
        hdr: 1.0,
      });

      // 8 seeded periwinkle dissolution motes along the spline
      d.motes = ctx.burstInstanced('glint', {
        origin: { x: mx, y: my, z: mz },
        count: k.lite ? 5 : 8,
        delay: 0.04,
        life: 0.34,
        spreadRadius: 0.95,
        speedMin: 0.5,
        speedMax: 1.6,
        upMin: 0.5,
        upMax: 1.5,
        drag: 2.6,
        gravity: 0.8,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 1.7,
      });
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      const fold = 1.0 - easeInQuad(u);
      const yaw = Math.atan2(d.bx - d.ax, d.bz - d.az);
      if (d.foldingPages) {
        for (let i = 0; i < d.pageCount; i += 1) {
          if (fold <= 0.02) {
            d.foldingPages.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
            continue;
          }
          const frac = (i + 0.5) / d.pageCount;
          const px = lerp(d.ax, d.bx, frac);
          const py = lerp(d.ay, d.by, frac) + Math.sin(frac * PI) * 0.58 + u * 0.25;
          const pz = lerp(d.az, d.bz, frac);
          // Pages fold flat shut along their spine as u -> 1
          d.foldingPages.setInstance(
            i,
            px, py, pz,
            0.15, yaw + u * 1.4, 0,
            0.22 * fold * fold,
            0.28 * fold,
            0.03 * fold,
            (i & 1) ? PAL.w.hexMid : PAL.w.hexCore,
            (i & 1) ? 1.0 : 1.5,
          );
        }
      }
    },
  });
}

// ---------------------------------------------------------------------------
// E Shared Helpers: Rescue Zip-Line, Arrival Shield (3000ms), Tear / Closed
// ---------------------------------------------------------------------------

function spawnEArrivalShield(k, allyId, wxFallback, wzFallback, durSec = 3.0) {
  const totalDur = Math.max(0.6, durSec);
  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.04,
    holdEnd: 0.06,
    climaxEnd: 0.22,
    sustainEnd: Math.max(0.4, totalDur - 0.35),
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.allyId = allyId;
      d.wx = wxFallback;
      d.wy = 0.08;
      d.wz = wzFallback;

      // Golden geodesic arrival shield dome (DEPTH_FADE_GLSL soft contact seam)
      d.dome = ctx.mesh('dome', 'energyDome', {
        base: PAL.e.dark,
        rim: PAL.e.mid,
        hot: PAL.e.core,
        fresnelPower: 2.3,
        contactWidth: 0.55,
        hdrBoost: 1.55,
      });

      if (!k.lite) {
        d.ring = ctx.mesh('sigil', 'plane', {
          style: 0,
          primary: PAL.e.mid,
          secondary: PAL.e.dark,
          core: PAL.e.core,
          spinDir: 1.1,
        });
      }
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.allyId != null) {
        const ae = k.ent(d.allyId);
        if (ae && ae.dead) {
          if (d.dome) d.dome.setVisible(false);
          if (d.ring) d.ring.setVisible(false);
          return;
        }
        if (ae) {
          k.socketPos(d.allyId, 'feet', _vA);
          d.wx = _vA.x; d.wy = _vA.y; d.wz = _vA.z;
        }
      }

      const fade = 1.0 - beats.aftermath;
      const pop = easeOutBack(clamp01(t / 0.14));
      const pulse = 1.0 + 0.035 * Math.sin(t * 7.5);
      if (d.dome) {
        const r = 1.08 * pop * pulse;
        d.dome
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy, d.wz)
          .setRot(0, t * 0.65, 0)
          .setScale(r, r * 1.15, r)
          .setOpacity(clamp01(fade * (0.62 + 0.38 * beats.climax)))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.35, PAL.e.hdr, beats.climax))
          .setTime(t);
      }
      if (d.ring) {
        const rs = 1.35 * pop;
        d.ring
          .setVisible(fade > 0.01)
          .setPos(d.wx, d.wy + 0.04, d.wz)
          .setRot(-HALF_PI, 0, t * 1.5)
          .setScale(rs, rs, 1)
          .setOpacity(clamp01(fade * 0.65))
          .setTime(t);
      }
    },
  });
}

function spawnETicketAftermath(k, wx, wz, enemyClosed) {
  const dur = 0.45;
  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd: 0.04,
    climaxEnd: 0.12,
    sustainEnd: 0.22,
    hdrPeak: enemyClosed ? 1.4 : PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.enemyClosed = enemyClosed;

      if (enemyClosed) {
        // Sharp red-stamped "CLOSED — WON'T FIX" X-crunch bars (zero shield burst)
        d.stamp = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 2,
          life: dur,
          hdr: 1.0,
        });
        d.scraps = ctx.burstInstanced('box', {
          origin: { x: wx, y: 0.65, z: wz },
          count: k.lite ? 6 : 10,
          delay: 0.02,
          life: 0.42,
          speedMin: 1.4,
          speedMax: 3.6,
          upMin: 0.8,
          upMax: 2.4,
          drag: 2.2,
          gravity: 8.8,
          scaleMin: 0.07,
          scaleMax: 0.14,
          aspectY: 0.25,
          colorA: PAL.e.dark,
          colorB: PAL.e.closed,
          hdr: 1.05,
        });
      } else {
        // Clean perforated tear into two drifting golden halves + 10 sparkles
        d.halves = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 2,
          life: dur,
          hdr: 1.0,
        });
        d.sparkles = ctx.burstInstanced('glint', {
          origin: { x: wx, y: 0.85, z: wz },
          count: k.lite ? 6 : 10,
          delay: 0.02,
          life: 0.42,
          spreadRadius: 0.45,
          speedMin: 1.2,
          speedMax: 3.4,
          upMin: 0.9,
          upMax: 2.5,
          drag: 2.4,
          gravity: 2.2,
          scaleMin: 0.13,
          scaleMax: 0.24,
          colorA: PAL.e.core,
          colorB: PAL.e.mid,
          hdr: 2.1,
        });
      }
    },
    onUpdate(t, _dt, _beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / dur);
      const fade = 1.0 - smoothstep(0.45, 1.0, u);

      if (d.enemyClosed && d.stamp) {
        const snap = easeOutExpo(clamp01(t / 0.08));
        const sc = lerp(1.35, 0.92, snap) * fade;
        const y = lerp(1.25, 0.14, snap);
        if (sc > 0.01) {
          d.stamp.setInstance(0, d.wx, y, d.wz, 0, 0.785, 0, 0.88 * sc, 0.06 * sc, 0.14 * sc, PAL.e.hexClosed, 1.25);
          d.stamp.setInstance(1, d.wx, y + 0.02, d.wz, 0, -0.785, 0, 0.88 * sc, 0.06 * sc, 0.14 * sc, PAL.e.hexClosed, 1.25);
        } else {
          hideInstancedRange(d.stamp, 0, 2, PAL.e.hexDark);
        }
      } else if (!d.enemyClosed && d.halves) {
        const sep = easeOutQuad(u) * 0.58;
        const driftY = 0.82 + Math.sin(u * PI) * 0.35 - u * 0.42;
        if (fade > 0.01) {
          d.halves.setInstance(0, d.wx - sep, Math.max(0.08, driftY), d.wz, u * 1.4, u * 1.8, -u * 1.1, 0.22 * fade, 0.30 * fade, 0.04 * fade, PAL.e.hexMid, 1.2);
          d.halves.setInstance(1, d.wx + sep, Math.max(0.08, driftY + 0.06), d.wz, -u * 1.2, -u * 1.5, u * 1.3, 0.22 * fade, 0.18 * fade, 0.04 * fade, PAL.e.hexCore, 1.85);
        } else {
          hideInstancedRange(d.halves, 0, 2, PAL.e.hexDark);
        }
      }
    },
  });
}

function spawnEZipWindup(k, m) {
  const oid = m.oid || null;
  const allyId = m.id != null ? m.id : null;
  const key = oid || allyId || 'e-zip';
  const prev = activeZips.get(key);
  if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();

  const x0 = fin(m.x0) ? m.x0 * S : (allyId != null && k.ent(allyId) ? k.ent(allyId).x * S : 0);
  const z0 = fin(m.y0) ? m.y0 * S : (allyId != null && k.ent(allyId) ? k.ent(allyId).y * S : 0);
  const beaconRec = oid ? activeBeacons.get(oid) : null;
  const x1 = fin(m.x1) ? m.x1 * S : (beaconRec ? beaconRec.wx : x0 + 3.0);
  const z1 = fin(m.y1) ? m.y1 * S : (beaconRec ? beaconRec.wz : z0);
  const windDur = Math.max(0.18, (m.ms || 700) / 1000);
  const holdStart = Math.max(0.06, windDur - 0.07); // Locked 70ms ally-click zip windup compression

  if (allyId != null) k.pulseRim(allyId, PAL.e.hexMid, 1.25, windDur);

  const handle = k.spawnEffect({
    dur: windDur + 0.06,
    buildupEnd: 0.08,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: windDur,
    climaxEnd: windDur + 0.05,
    sustainEnd: windDur + 0.05,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.allyId = allyId;
      d.x0 = x0; d.y0 = 0.85; d.z0 = z0;
      d.x1 = x1; d.y1 = 0.88; d.z1 = z1;
      d.windDur = windDur;

      // Contracting golden countdown ring around clicking ally
      d.countdown = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 2.2,
      });

      // Shimmering preview zip-line locking onto the beacon
      d.previewLine = ctx.lightning({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 5.0,
        hdrBoost: 1.75,
        additive: true,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.allyId != null && k.ent(d.allyId)) {
        k.socketPos(d.allyId, 'chest', _vA);
        d.x0 = _vA.x; d.y0 = _vA.y; d.z0 = _vA.z;
      }

      const u = clamp01(t / d.windDur);
      const compress = 1.0 - 0.32 * beats.holdDip;
      const ringR = lerp(1.45, 0.58, easeInQuad(u)) * compress;
      if (d.countdown) {
        d.countdown
          .setVisible(t <= d.windDur + 0.04)
          .setPos(d.x0, 0.08, d.z0)
          .setRot(-HALF_PI, 0, t * 4.0)
          .setScale(ringR, ringR, 1)
          .setOpacity(clamp01(0.55 + 0.45 * u))
          .setTime(t);
      }

      if (d.previewLine) {
        _vA.set(d.x0, d.y0, d.z0);
        _vB.set(d.x1, d.y1, d.z1);
        _lOpts.cameraPos = ctx.cameraPos;
        _lOpts.seed = 31 + Math.floor(t * 16);
        _lOpts.jitter = 0.05 * (1.0 - u * 0.7);
        _lOpts.widthStart = (0.07 + 0.06 * u) * compress;
        _lOpts.widthEnd = 0.06 * compress;
        _lOpts.archY = 0.35 * (1.0 - u * 0.65);
        d.previewLine.update(_vA, _vB, _lOpts);
        d.previewLine.setOpacity(clamp01(0.45 + 0.5 * u));
        d.previewLine.setHdr(lerp(1.15, 2.1, u) * (1.0 - 0.4 * beats.holdDip));
        d.previewLine.setTime(t);
      }
    },
    onDispose() {
      const cur = activeZips.get(key);
      if (cur && cur.handle === handle) activeZips.delete(key);
    },
  });

  if (handle) activeZips.set(key, { handle });
}

function spawnEZipGo(k, m) {
  const oid = m.oid || null;
  const allyId = m.id != null ? m.id : null;
  const key = oid || allyId || 'e-zip';
  const prev = activeZips.get(key);
  if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();

  const beaconRec = oid ? activeBeacons.get(oid) : null;
  const x0 = fin(m.x0) ? m.x0 * S : (allyId != null && k.ent(allyId) ? k.ent(allyId).x * S : 0);
  const z0 = fin(m.y0) ? m.y0 * S : (allyId != null && k.ent(allyId) ? k.ent(allyId).y * S : 0);
  const x1 = fin(m.x1) ? m.x1 * S : (beaconRec ? beaconRec.wx : x0 + 6.0);
  const z1 = fin(m.y1) ? m.y1 * S : (beaconRec ? beaconRec.wz : z0);
  const distWorld = Math.max(0.5, Math.hypot(x1 - x0, z1 - z0));
  const pullSpeedWorld = 2200 * S; // 2200 px/s
  const zipDur = fin(m.ms) && m.ms > 40 ? m.ms / 1000 : Math.min(0.85, Math.max(0.14, distWorld / pullSpeedWorld));
  const totalDur = zipDur + 0.45;
  const linkCount = k.lite ? 14 : 24;

  if (beaconRec) {
    beaconRec.consumed = true;
    if (beaconRec.handle && beaconRec.handle.isAlive()) beaconRec.handle.stop();
  }

  // Beat 3 launch: 2-frame #FFFFFF (2.7x) harness clip-in flash at clicking ally
  if (allyId != null) k.pulseRim(allyId, PAL.e.hexCore, 2.0, 0.25);
  k.lightWorld(x0, 1.0, z0, PAL.e.hexCore, 9, 0.16);

  const handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.03,
    climaxEnd: 0.09,
    sustainEnd: zipDur,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.allyId = allyId;
      d.x0 = x0; d.y0 = 0.92; d.z0 = z0;
      d.x1 = x1; d.y1 = 0.95; d.z1 = z1;
      d.zipDur = zipDur;
      d.linkCount = linkCount;
      d.arrived = false;
      d.trailReady = false;
      d.prevT = -1;

      // Launch clip-in flash sigil at ally start
      d.clipFlash = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 2.0,
      });

      // Taut segmented golden catenary zip-cable spanning up to 1500px
      d.links = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: linkCount,
        life: totalDur,
        hdr: 1.0,
      });

      // Hot golden tension cable core
      d.coreLine = ctx.lightning({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 7.0,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Sliding pulley spark trail tracking rescued ally
      d.pulleyTrail = ctx.trail({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 5.5,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Arrival burst sparks at beacon
      d.arriveSparks = ctx.burstInstanced('glint', {
        origin: { x: x1, y: 0.95, z: z1 },
        count: k.lite ? 6 : 12,
        delay: zipDur,
        life: 0.42,
        spreadRadius: 0.4,
        speedMin: 2.0,
        speedMax: 5.2,
        upMin: 1.0,
        upMax: 3.0,
        drag: 2.5,
        gravity: 3.2,
        scaleMin: 0.14,
        scaleMax: 0.28,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: PAL.e.hdr,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const u = clamp01(t / d.zipDur);
      const fade = 1.0 - beats.aftermath;

      // Arrival climax at beacon (t = zipDur): warm golden shield burst + perforated ticket tear
      if (t < d.zipDur) d.arrived = false;
      if (!d.arrived && t >= d.zipDur) {
        d.arrived = true;
        resetImpOpts(d.x1, 0.9, d.z1, 0.28);
        _impOpts.washA = PAL.e.mid;
        _impOpts.washB = PAL.e.core;
        _impOpts.shockwave = 0.26;
        _impOpts.shockDur = 0.26;
        _impOpts.flash = 0.22;
        k.impactPost(_impOpts);
        k.bloomPulse(0.48, 0.20);
        k.shake(0.06);
        k.lightWorld(d.x1, 1.05, d.z1, PAL.e.hexMid, 12, 0.28);
        spawnEArrivalShield(k, d.allyId, d.x1, d.z1, 3.0);
        spawnETicketAftermath(k, d.x1, d.z1, false);
      }

      if (d.clipFlash) {
        const cfU = clamp01(t / 0.14);
        const cfS = lerp(0.55, 1.45, easeOutExpo(cfU));
        d.clipFlash
          .setVisible(cfU < 1.0)
          .setPos(d.x0, d.y0, d.z0)
          .setRot(-HALF_PI, 0, t * 5.0)
          .setScale(cfS, cfS, 1)
          .setOpacity((1.0 - cfU) * 0.95)
          .setTime(t);
      }

      const dx = d.x1 - d.x0;
      const dy = d.y1 - d.y0;
      const dz = d.z1 - d.z0;
      const dist = Math.max(0.01, Math.hypot(dx, dy, dz));
      const sag = 0.18 * (1.0 - 0.5 * Math.sin(u * PI));

      // Taut segmented golden catenary zip-line links
      if (d.links) {
        const segLen = (dist / d.linkCount) * 1.08;
        for (let i = 0; i < d.linkCount; i += 1) {
          const frac = (i + 0.5) / d.linkCount;
          if (fade <= 0.02 || frac < u * 0.85) {
            d.links.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
            continue;
          }
          const env = Math.sin(frac * PI);
          const px = lerp(d.x0, d.x1, frac);
          const py = lerp(d.y0, d.y1, frac) - sag * env;
          const pz = lerp(d.z0, d.z1, frac);
          const dSag = -Math.cos(frac * PI) * PI * sag;
          const e = alignZToDir(dx, dy + dSag, dz);
          const nearPulley = 1.0 - smoothstep(0.0, 0.12, Math.abs(frac - u));
          const col = nearPulley > 0.3 ? PAL.e.hexCore : ((i & 1) ? PAL.e.hexMid : PAL.e.hexDark);
          const hdr = nearPulley > 0.3 ? PAL.e.hdr : ((i & 1) ? 1.15 : 0.85);
          d.links.setInstance(
            i,
            px, py, pz,
            e[0], e[1], (i & 1) ? 0.5 : -0.5,
            (0.055 + 0.03 * nearPulley) * fade,
            (0.045 + 0.02 * nearPulley) * fade,
            segLen * fade,
            col,
            hdr,
          );
        }
      }

      // Tension core cable
      if (d.coreLine) {
        if (fade > 0.02) {
          const ax = lerp(d.x0, d.x1, u * 0.75);
          const ay = lerp(d.y0, d.y1, u * 0.75) - Math.sin(u * 0.75 * PI) * sag;
          const az = lerp(d.z0, d.z1, u * 0.75);
          _vA.set(ax, ay, az);
          _vB.set(d.x1, d.y1, d.z1);
          _lOpts.cameraPos = ctx.cameraPos;
          _lOpts.seed = 47 + Math.floor(t * 20);
          _lOpts.jitter = 0.03;
          _lOpts.widthStart = 0.08 * fade;
          _lOpts.widthEnd = 0.08 * fade;
          _lOpts.archY = -sag * 0.4;
          d.coreLine.update(_vA, _vB, _lOpts);
          d.coreLine.setOpacity(clamp01(fade * 0.92));
          d.coreLine.setDissolve(beats.aftermath);
          d.coreLine.setHdr(lerp(1.5, PAL.e.hdr, beats.climax));
          d.coreLine.setTime(t);
        } else {
          d.coreLine.setVisible(false);
        }
      }

      // Sliding pulley spark trail following ally across the zip-line
      if (d.pulleyTrail) {
        const curX = lerp(d.x0, d.x1, u);
        const curY = lerp(d.y0, d.y1, u) - Math.sin(u * PI) * sag + 0.15;
        const curZ = lerp(d.z0, d.z1, u);
        const isScrub = dt === 0 || !d.trailReady || t < d.prevT;
        if (isScrub) {
          const steps = 8;
          for (let i = 0; i <= steps; i += 1) {
            const su = Math.max(0, u - 0.35 * (1.0 - i / steps));
            _vC.set(
              lerp(d.x0, d.x1, su),
              lerp(d.y0, d.y1, su) - Math.sin(su * PI) * sag + 0.15,
              lerp(d.z0, d.z1, su),
            );
            if (i === 0) d.pulleyTrail.reset(_vC);
            else d.pulleyTrail.push(_vC, ctx.cameraPos, 0.16);
          }
          d.trailReady = true;
        } else if (t <= d.zipDur) {
          _vC.set(curX, curY, curZ);
          d.pulleyTrail.push(_vC, ctx.cameraPos, 0.16);
        }
        d.pulleyTrail.setOpacity(clamp01(fade * 0.95)).setDissolve(beats.aftermath).setTime(t);
      }

      d.prevT = t;
    },
    onDispose() {
      const cur = activeZips.get(key);
      if (cur && cur.handle === handle) activeZips.delete(key);
    },
  });

  if (handle) activeZips.set(key, { handle });
}

// ---------------------------------------------------------------------------
// R Shared Helpers: Root Shackles (1000ms), Major Incident Hollow Annulus
// ---------------------------------------------------------------------------

function spawnRRootShackles(k, victimId, wxFallback, wzFallback, durSec = 1.0) {
  const totalDur = Math.max(0.45, durSec) + 0.35;
  const rootDur = Math.max(0.45, durSec);

  k.spawnEffect({
    dur: totalDur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.02,
    holdEnd: 0.04,
    climaxEnd: 0.12,
    sustainEnd: rootDur,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.vid = victimId;
      d.wx = wxFallback;
      d.wz = wzFallback;
      d.rootDur = rootDur;

      // 2 floor bollards + 6 crimson catenary cable shackle links binding victim ankles/chest
      d.shackles = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 8,
        life: totalDur,
        hdr: 1.0,
      });

      d.sparks = ctx.burstInstanced('glint', {
        origin: { x: wxFallback, y: 0.45, z: wzFallback },
        count: k.lite ? 4 : 6,
        delay: rootDur,
        life: 0.32,
        speedMin: 1.6,
        speedMax: 3.8,
        upMin: 0.8,
        upMax: 2.2,
        drag: 2.6,
        gravity: 4.5,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.vid != null && k.ent(d.vid)) {
        const ve = k.ent(d.vid);
        if (ve.dead) {
          hideInstancedRange(d.shackles, 0, 8, PAL.r.hexDark);
          return;
        }
        k.socketPos(d.vid, 'feet', _vA);
        d.wx = _vA.x; d.wz = _vA.z;
      }

      const fade = 1.0 - beats.aftermath;
      const snap = easeOutExpo(clamp01(t / 0.08));
      const bolOff = 0.62;
      if (d.shackles) {
        if (fade <= 0.02) {
          hideInstancedRange(d.shackles, 0, 8, PAL.r.hexDark);
          return;
        }
        // 2 floor bollards flanking victim
        d.shackles.setInstance(0, d.wx - bolOff, 0.18 * snap, d.wz, 0, 0, 0, 0.12 * fade, 0.36 * snap * fade, 0.12 * fade, PAL.r.hexDark, 0.85);
        d.shackles.setInstance(1, d.wx + bolOff, 0.18 * snap, d.wz, 0, 0, 0, 0.12 * fade, 0.36 * snap * fade, 0.12 * fade, PAL.r.hexDark, 0.85);

        // 6 glowing catenary cable loops tethering floor bollards to victim torso/ankles
        for (let i = 0; i < 6; i += 1) {
          const isLeft = i < 3;
          const frac = ((i % 3) + 0.5) / 3.0;
          const bx = isLeft ? d.wx - bolOff : d.wx + bolOff;
          const px = lerp(bx, d.wx, frac);
          const py = lerp(0.18, 0.55, frac) - Math.sin(frac * PI) * 0.10;
          const pz = d.wz + (isLeft ? 0.06 : -0.06) * Math.sin(frac * PI);
          const e = alignZToDir(d.wx - bx, 0.37, 0);
          const hot = beats.climax > 0.3 || (i % 3 === 1);
          d.shackles.setInstance(
            2 + i,
            px, py, pz,
            e[0], e[1], 0,
            0.055 * fade, 0.055 * fade, 0.28 * snap * fade,
            hot ? PAL.r.hexCore : PAL.r.hexMid,
            hot ? lerp(1.5, PAL.r.hdr, beats.climax) : 1.15,
          );
        }
      }
    },
  });
}

function fireRClimaxCues(k, wx, wz) {
  // 3-frame #FFFFFF (3.1x) / #FF3E3B annular chain lock slam + crimson edge wash
  resetImpOpts(wx, 0.55, wz, 0.40);
  _impOpts.washA = PAL.r.mid;
  _impOpts.washB = PAL.r.core;
  _impOpts.shockwave = 0.46;
  _impOpts.shockDur = 0.36;
  _impOpts.colorWash = 0.24;
  _impOpts.flash = 0.30;
  _impOpts.chroma = 0.022;
  _impOpts.impactFrame = 0.72;
  _impOpts.impactDur = 0.052; // 3 frames at 60fps (clamped under reducedMotion)
  _impOpts.impactMode = 0;
  k.impactPost(_impOpts);
  k.bloomPulse(0.55, 0.26);
  k.shake(0.16);
  k.lightWorld(wx, 1.85, wz, PAL.r.hexMid, 16, 0.36);
}

function spawnMajorIncident(k, m, xSim, ySim, delaySec) {
  const sid = m ? m.sid : null;
  const wx = xSim * S;
  const wz = ySim * S;
  const outerR = Math.max(1.8, ((m && (m.r || m.radius)) || 330) * S);   // 3.3 u
  const innerR = Math.min(outerR * 0.65, Math.max(0.6, ((m && m.inner) || 110) * S)); // 1.1 u safe eye
  const dSec = Math.max(0.16, delaySec);
  const holdLen = Math.min(0.095, dSec * 0.4); // Locked 95ms P1 siren swell [555 -> 650ms]
  const holdStart = Math.max(0.05, dSec - holdLen);
  const holdEnd = dSec;                        // Exact slam at 650ms
  const climaxEnd = holdEnd + 0.09;
  const sustainEnd = holdEnd + 1.00;           // Matches 1000ms root duration [0.65 -> 1.65s]
  const totalDur = sustainEnd + 0.75;          // [1.65 -> 2.40s] cooling aftermath

  // Beat 1: Emergency P1 button slam at chest + dome head strobe + golden E-reset glint in hand_l
  if (sid != null) {
    k.recoil(sid, 'r', 0.65);
    k.pulseRim(sid, PAL.r.hexMid, 1.6, 0.45);
    if (k.ent(sid)) {
      k.socketPos(sid, 'hand_l', _vC);
      k.lightWorld(_vC.x, _vC.y + 0.15, _vC.z, PAL.r.hexGold, 8, 0.24);
    }
  }

  // Hollow annulus catenary structure: strictly confined to [innerR, outerR]
  // Desktop: 8 outer bollards + 8 inner safe-eye bollards + 16 outer catenary links + 8 radial annulus shackles + 4 E-reset/siren cues = 44
  // Mobile (lite): 6 outer + 6 inner + 6 outer links + 6 radial shackles = 24
  const postN = k.lite ? 6 : 8;
  const linksPerSpan = k.lite ? 1 : 2;
  const radialN = postN;
  const totalParts = postN * 2 + postN * linksPerSpan + radialN;

  // Polar ring UV mapping: geoLib.polarRing has innerR=0.18, outerR=1.0
  // Keep inner safe eye (0..innerR) completely clear!
  const ratioInner = innerR / outerR;
  const innerFadeUV = clamp01((ratioInner - 0.18) / 0.82 + 0.03);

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
      d.sid = sid;
      d.wx = wx;
      d.wz = wz;
      d.outerR = outerR;
      d.innerR = innerR;
      d.holdStart = holdStart;
      d.holdEnd = holdEnd;
      d.sustainEnd = sustainEnd;
      d.postN = postN;
      d.linksPerSpan = linksPerSpan;
      d.radialN = radialN;
      d.totalParts = totalParts;
      d.climaxFired = false;

      // Ground hollow annular danger surface (110..330px ONLY; inner safe eye strictly clear!)
      d.annulusFloor = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.dark,
        hot: PAL.r.core,
        swirlTwist: 1.4,
        spinSpeed: 1.9,
        radialSpeed: 0.35,
        flowStrength: 0.18,
        innerFade: innerFadeUV,
        outerFade: 0.98,
        serration: 0.14,
        hdrBoost: 1.3,
      });

      // Explicit dark safe-eye shadow contrast disc covering strictly 0..1.1 u center
      d.safeEyeShadow = ctx.mesh('dome', 'domeHalf', {
        base: '#070A10',
        rim: PAL.r.dark,
        hot: PAL.r.mid,
        fresnelPower: 3.4,
        contactWidth: 0.35,
        hdrBoost: 0.85,
        additive: false,
      });

      // Explicit inner safe-eye boundary ring at exact r = 1.1 u (counterplay safe-zone legibility)
      d.safeEyeRing = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.r.dark,
        secondary: PAL.r.mid,
        core: PAL.r.core,
        spinDir: -0.9,
      });

      // Outer 330px P1 siren wall ribbon (grounded with floor contact seam)
      d.outerWall = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 4.5,
        hdrBoost: 1.85,
        additive: true,
      });

      // Caster head rotating P1 crimson siren strobe + golden E-reset glint
      if (!k.lite) {
        d.headStrobe = ctx.mesh('sigil', 'plane', {
          style: 3,
          primary: PAL.r.mid,
          secondary: PAL.r.dark,
          core: PAL.r.core,
          spinDir: 3.5,
        });
        d.resetGlint = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.r.gold,
          secondary: PAL.r.core,
          core: PAL.r.core,
          spinDir: -2.6,
        });
      }

      // Chained steel server-cable annulus + bollards + radial shackles (strictly 1.1..3.3 u)
      d.cableWall = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: totalParts,
        life: totalDur,
        hdr: 1.0,
      });

      // Beat 5: 20 seeded sparking red-white severed wire bursts around the 1.1..3.3 u annulus
      d.severSparks = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: k.lite ? 10 : 20,
        life: totalDur,
        hdr: PAL.r.hdr,
      });
      d.sparkSeed = Math.floor(ctx.rng() * 997);
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const slammed = t >= d.holdEnd;
      const fade = 1.0 - beats.aftermath;

      // Beat 3 Climax at exact t = 650ms (holdEnd)
      if (t < d.holdEnd) d.climaxFired = false;
      if (!d.climaxFired && slammed) {
        d.climaxFired = true;
        if (m) m._ticketRClimaxFired = true;
        fireRClimaxCues(k, d.wx, d.wz);
      }

      // Beat 1 Caster cues: crimson siren strobe on dome head + golden E-reset glint in hand_l
      if (d.sid != null && k.ent(d.sid)) {
        const cueU = clamp01(t / 0.34);
        const cueFade = 1.0 - smoothstep(0.55, 1.0, cueU);
        if (d.headStrobe) {
          k.socketPos(d.sid, 'head', _vA);
          const hs = lerp(0.35, 1.05, easeOutExpo(cueU));
          d.headStrobe
            .setVisible(cueFade > 0.02)
            .setPos(_vA.x, _vA.y + 0.28, _vA.z)
            .setRot(-HALF_PI, 0, t * 9.0)
            .setScale(hs, hs, 1)
            .setOpacity(cueFade * 0.92)
            .setTime(t);
        }
        if (d.resetGlint) {
          k.socketPos(d.sid, 'hand_l', _vB);
          const gs = lerp(0.28, 0.85, easeOutBack(clamp01(t / 0.16))) * cueFade;
          d.resetGlint
            .setVisible(cueFade > 0.02)
            .setPos(_vB.x, _vB.y + 0.06, _vB.z)
            .setRot(0, t * 5.0, 0)
            .setScale(gs, gs, 1)
            .setOpacity(cueFade * 0.95)
            .setTime(t);
        }
      } else {
        if (d.headStrobe) d.headStrobe.setVisible(false);
        if (d.resetGlint) d.resetGlint.setVisible(false);
      }

      // Hollow Annular Floor Surface (1.1..3.3 u; inner safe eye remains dark & clear)
      if (d.annulusFloor) {
        const teleOp = beats.telegraph * 0.42;
        const activeOp = slammed ? (0.85 + 0.15 * beats.climax) * fade : teleOp;
        const rScale = d.outerR * (slammed ? (1.0 + 0.03 * beats.climax) : (0.96 + 0.04 * (1.0 - beats.holdDip)));
        d.annulusFloor
          .setVisible(activeOp > 0.01)
          .setPos(d.wx, 0.05, d.wz)
          .setRot(0, slammed ? t * 0.45 : t * 1.4, 0)
          .setScale(rScale, 1, rScale)
          .setOpacity(clamp01(activeOp))
          .setDissolve(beats.aftermath)
          .setHdr(slammed ? lerp(1.25, PAL.r.hdr, beats.climax) : lerp(0.85, 0.45, beats.holdDip))
          .setTime(t);
      }

      // Dark shadowed safe-eye center disc (0..1.1 u) for stark safe-zone contrast
      if (d.safeEyeShadow) {
        const shOp = (slammed ? 0.46 * fade : 0.34 * clamp01(t / 0.18));
        d.safeEyeShadow
          .setVisible(shOp > 0.01)
          .setPos(d.wx, 0.03, d.wz)
          .setRot(0, 0, 0)
          .setScale(d.innerR * 0.98, 0.05, d.innerR * 0.98)
          .setOpacity(clamp01(shOp))
          .setDissolve(beats.aftermath)
          .setHdr(0.75)
          .setTime(t);
      }

      // Inner 110px (1.1 u) Safe-Eye Perimeter Border Ring
      if (d.safeEyeRing) {
        const eyeOp = (slammed ? 0.82 * fade : (0.65 * clamp01(t / 0.18)));
        const eyeScl = d.innerR * 2.18 * (1.0 - 0.06 * beats.holdDip);
        d.safeEyeRing
          .setVisible(eyeOp > 0.01)
          .setPos(d.wx, 0.06, d.wz)
          .setRot(-HALF_PI, 0, -t * 1.8)
          .setScale(eyeScl, eyeScl, 1)
          .setOpacity(clamp01(eyeOp))
          .setTime(t);
      }

      // Outer 330px P1 Crimson Wall Ribbon (strictly on outer rim, never inside safe eye)
      if (d.outerWall) {
        const wOp = slammed ? (0.72 + 0.28 * beats.climax) * fade : (beats.telegraph * 0.25);
        const wallY = slammed ? (0.42 + 0.18 * beats.climax) : lerp(2.2, 1.65, clamp01(t / d.holdStart)) + 0.35 * beats.holdDip;
        d.outerWall
          .setVisible(wOp > 0.01)
          .setPos(d.wx, wallY, d.wz)
          .setRot(0, t * (slammed ? 1.8 : 4.2), 0)
          .setScale(d.outerR * 0.98, slammed ? 1.25 : 0.65, d.outerR * 0.98)
          .setOpacity(clamp01(wOp))
          .setDissolve(beats.aftermath)
          .setHdr(slammed ? lerp(1.35, PAL.r.hdr, beats.climax) : 0.95)
          .setTime(t);
      }

      // Interlocking 3D Server-Cable Catenary Wall + Bollards + Radial Shackles (1.1..3.3 u)
      if (d.cableWall) {
        const dropProgress = slammed
          ? easeOutExpo(remap(t, d.holdEnd, d.holdEnd + 0.08))
          : 0;
        // Pre-slam overhead suspension height -> sharp 95ms hold pull-up -> vertical slam to ground
        const hoverY = slammed
          ? lerp(1.85, 0.0, dropProgress)
          : (lerp(2.8, 1.65, easeOutQuad(clamp01(t / d.holdStart))) + 0.42 * beats.holdDip);
        const severSpread = easeOutQuad(beats.aftermath) * 0.65;
        const visFade = slammed ? fade : clamp01(t / 0.15) * 0.85;
        const postH = slammed ? 1.05 : 0.65;

        let idx = 0;

        // A. Outer 3.3 u steel bollards + Inner 1.1 u safe-eye bollards
        for (let p = 0; p < d.postN; p += 1) {
          const ang = (p / d.postN) * TAU + (slammed ? 0 : t * 0.55);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);

          // Outer bollard at r = 3.3 u
          const ox = d.wx + ca * (d.outerR + severSpread * 0.4);
          const oz = d.wz + sa * (d.outerR + severSpread * 0.4);
          if (visFade > 0.02) {
            const pCol = beats.climax > 0.35 ? PAL.r.hexCore : PAL.r.hexDark;
            const pHdr = beats.climax > 0.35 ? PAL.r.hdr : 0.9;
            d.cableWall.setInstance(idx, ox, hoverY + postH * 0.5, oz, 0, -ang, 0, 0.18 * visFade, postH * visFade, 0.18 * visFade, pCol, pHdr);
          } else {
            d.cableWall.setInstance(idx, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
          }
          idx += 1;

          // Inner safe-eye boundary bollard at r = 1.1 u (keeps 0..1.1 u calm & shadowed)
          const ix = d.wx + ca * d.innerR;
          const iz = d.wz + sa * d.innerR;
          if (visFade > 0.02) {
            const iCol = beats.climax > 0.35 ? PAL.r.hexCore : PAL.r.hexMid;
            const iHdr = beats.climax > 0.35 ? PAL.r.hdr : 1.05;
            d.cableWall.setInstance(idx, ix, hoverY + postH * 0.34, iz, 0, -ang, 0, 0.13 * visFade, postH * 0.68 * visFade, 0.13 * visFade, iCol, iHdr);
          } else {
            d.cableWall.setInstance(idx, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
          }
          idx += 1;
        }

        // B. Outer catenary server-cable chains draped between adjacent outer bollards (r = 3.3 u)
        const chordLen = 2.0 * d.outerR * Math.sin(PI / d.postN);
        const linkLen = (chordLen / d.linksPerSpan) * 0.96;
        for (let p = 0; p < d.postN; p += 1) {
          const ang0 = (p / d.postN) * TAU + (slammed ? 0 : t * 0.55);
          const ang1 = ((p + 1) / d.postN) * TAU + (slammed ? 0 : t * 0.55);
          const ax = d.wx + Math.cos(ang0) * d.outerR;
          const az = d.wz + Math.sin(ang0) * d.outerR;
          const bx = d.wx + Math.cos(ang1) * d.outerR;
          const bz = d.wz + Math.sin(ang1) * d.outerR;
          const cdx = bx - ax;
          const cdz = bz - az;

          for (let l = 0; l < d.linksPerSpan; l += 1) {
            if (idx >= d.cableWall.count) break;
            if (visFade <= 0.02) {
              d.cableWall.setInstance(idx, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
              idx += 1;
              continue;
            }
            const frac = (l + 0.5) / d.linksPerSpan;
            const sag = slammed ? 0.24 : (0.36 * (1.0 - beats.holdDip * 0.75));
            const severKick = beats.aftermath > 0.01 ? ((l & 1) ? 1 : -1) * severSpread : 0;
            const px = lerp(ax, bx, frac) + Math.cos((ang0 + ang1) * 0.5) * severSpread;
            const py = Math.max(0.08, hoverY + 0.72 - Math.sin(frac * PI) * sag + severKick * 0.25);
            const pz = lerp(az, bz, frac) + Math.sin((ang0 + ang1) * 0.5) * severSpread;
            const e = alignZToDir(cdx, -Math.cos(frac * PI) * sag * 2.0, cdz);
            const rivetHot = beats.climax > 0.3 || (l === 0 && (p & 1) === 0);
            const col = rivetHot ? PAL.r.hexCore : PAL.r.hexMid;
            const hdr = rivetHot ? lerp(1.5, PAL.r.hdr, beats.climax) : (slammed ? 1.15 : 0.9);
            d.cableWall.setInstance(
              idx,
              px, py, pz,
              e[0], e[1], severKick * 0.6,
              0.105 * visFade, 0.105 * visFade, linkLen * visFade,
              col,
              hdr,
            );
            idx += 1;
          }
        }

        // C. Radial chained floor shackles spanning strictly innerR (1.1 u) -> outerR (3.3 u)
        const spanW = d.outerR - d.innerR;
        const midR = (d.innerR + d.outerR) * 0.5;
        for (let rIdx = 0; rIdx < d.radialN; rIdx += 1) {
          if (idx >= d.cableWall.count) break;
          if (visFade <= 0.02) {
            d.cableWall.setInstance(idx, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexDark, 0);
            idx += 1;
            continue;
          }
          const ang = (rIdx / d.radialN) * TAU + (slammed ? 0 : t * 0.55);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const rx = d.wx + ca * (midR + severSpread * 0.35);
          const rz = d.wz + sa * (midR + severSpread * 0.35);
          const e = alignZToDir(ca, 0, sa);
          const barY = slammed ? (0.12 + 0.05 * beats.climax) : hoverY + 0.18;
          const col = beats.climax > 0.35 ? PAL.r.hexCore : ((rIdx & 1) ? PAL.r.hexMid : PAL.r.hexDark);
          const hdr = beats.climax > 0.35 ? PAL.r.hdr : ((rIdx & 1) ? 1.2 : 0.85);
          d.cableWall.setInstance(
            idx,
            rx, barY, rz,
            e[0], e[1], 0,
            0.09 * visFade, 0.065 * visFade, spanW * 0.94 * visFade,
            col,
            hdr,
          );
          idx += 1;
        }
      }

      // Beat 5: 20 seeded sparking red-white severed wire bursts strictly in [1.1 u, 3.3 u]
      if (d.severSparks) {
        const afterT = t - d.sustainEnd;
        const sCount = d.severSparks.count;
        if (afterT <= 0 || afterT >= 0.72) {
          hideInstancedRange(d.severSparks, 0, sCount, PAL.r.hexDark);
        } else {
          const su = clamp01(afterT / 0.72);
          const sFade = (1.0 - smoothstep(0.45, 1.0, su)) * smoothstep(0.0, 0.08, su);
          const effT = (1.0 - Math.exp(-2.6 * afterT)) / 2.6;
          for (let i = 0; i < sCount; i += 1) {
            const sd = d.sparkSeed + i * 23;
            const ang = (i / Math.max(1, sCount)) * TAU + (det01(sd) - 0.5) * 0.25;
            const rad0 = lerp(d.innerR + 0.18, d.outerR, det01(sd + 3));
            const spd = lerp(1.1, 3.4, det01(sd + 5));
            const upV = lerp(1.6, 3.6, det01(sd + 7));
            const rad = rad0 + spd * effT * 0.55;
            const px = d.wx + Math.cos(ang) * rad;
            const py = Math.max(0.06, 0.35 + upV * effT - 4.2 * afterT * afterT);
            const pz = d.wz + Math.sin(ang) * rad;
            const sc = (0.18 + (i % 3) * 0.045) * sFade;
            const isHot = (i & 1) === 0;
            d.severSparks.setInstance(
              i,
              px, py, pz,
              0, 0, 0,
              sc, sc, sc,
              isHot ? PAL.r.hexCore : PAL.r.hexMid,
              isHot ? PAL.r.hdr : 1.5,
            );
          }
        }
      }
    },
  });
}

// ===========================================================================
// AA — Basic Attack (Perforated Ticket-Stub Dart) | Linear Rail
// ===========================================================================
const atk = {
  upgraded: true,
  topology: 'Linear Rail',
  speed: 1600,

  fire(k, a, fromPos, toPos) {
    const sx = fromPos.x, sy = fromPos.y, sz = fromPos.z;
    const tx = toPos.x, ty = toPos.y, tz = toPos.z;
    const distWorld = Math.hypot(tx - sx, tz - sz);
    const windup = 0.030; // Locked 30ms hole-punch flick
    const flightDur = Math.min(1.2, Math.max(0.05, distWorld / (1600 * S)));
    const totalDur = windup + flightDur + 0.16;

    // Beat 1: 30ms hole-punch flick recoil + sky-cyan rim pulse
    k.recoil(a.f, 'atk', 0.35);
    k.pulseRim(a.f, PAL.aa.hexMid, 0.9, 0.16);

    k.spawnEffect({
      dur: totalDur,
      buildupEnd: windup,
      telegraphEnd: windup,
      holdStart: windup * 0.5,
      holdEnd: windup,
      climaxEnd: windup + 0.035,
      sustainEnd: windup + flightDur,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sx = sx; d.sy = sy; d.sz = sz;
        d.tx = tx; d.ty = ty; d.tz = tz;
        d.casterId = a.f;
        d.targetId = a.t;
        d.windup = windup;
        d.flightDur = flightDur;
        d.vanished = false;
        d.vanishT = -1;
        d.trailReady = false;
        d.prevT = -1;

        // Compact hole-punch reticle at weapon_tip
        d.muzzle = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.core,
          spinDir: 1.5,
        });

        // 4-part rigid rectangular perforated helpdesk ticket-stub dart (also used for 2-chad flutter on miss)
        d.stub = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: 4,
          life: totalDur,
          hdr: 1.0,
        });

        // Crisp Linear Rail ribbon trail
        d.rail = ctx.trail({
          outer: PAL.aa.dark,
          mid: PAL.aa.mid,
          hot: PAL.aa.core,
          scrollSpeed: 4.8,
          hdrBoost: 1.6,
          additive: true,
        });
      },
      onUpdate(t, dt, _beats, ctx) {
        const d = ctx.data;

        if (t <= d.windup && d.casterId != null && k.ent(d.casterId)) {
          k.socketPos(d.casterId, 'weapon_tip', _vA);
          d.sx = _vA.x; d.sy = _vA.y; d.sz = _vA.z;
        }
        if (d.targetId != null && !d.vanished) {
          const te = k.ent(d.targetId);
          if (te && !te.dead) {
            k.socketPos(d.targetId, 'chest', _vB);
            d.tx = _vB.x; d.ty = _vB.y; d.tz = _vB.z;
          } else if (t > d.windup) {
            d.vanished = true;
            d.vanishT = t;
          }
        }

        const dx = d.tx - d.sx;
        const dy = d.ty - d.sy;
        const dz = d.tz - d.sz;
        const yaw = Math.atan2(dx, dz);

        if (d.muzzle) {
          const mu = remap(t, 0, d.windup + 0.045);
          const vis = t <= d.windup + 0.05;
          const ms = lerp(0.46, 0.14, easeOutCubic(clamp01(t / d.windup)));
          d.muzzle
            .setVisible(vis)
            .setPos(d.sx, d.sy, d.sz)
            .setRot(0, yaw, t * 4.5)
            .setScale(ms, ms, 1)
            .setOpacity(vis ? (1.0 - smoothstep(0.6, 1.0, mu)) * 0.9 : 0)
            .setTime(t);
        }

        // Miss / Target Death Path: reaches last known point and flutters into 2 dim chads (zero hit flash)
        if (d.vanished) {
          const vu = remap(t, d.vanishT, d.vanishT + 0.14);
          const prog = clamp01((d.vanishT - d.windup) / d.flightDur);
          const fx = lerp(d.sx, d.tx, prog);
          const fy = lerp(d.sy, d.ty, prog);
          const fz = lerp(d.sz, d.tz, prog);
          const flFade = 1.0 - vu;
          if (d.stub) {
            if (flFade > 0.02) {
              d.stub.setInstance(0, fx - vu * 0.22, Math.max(0.06, fy - vu * 0.35), fz + vu * 0.12, vu * 5.0, yaw, vu * 3.0, 0.11 * flFade, 0.02 * flFade, 0.09 * flFade, PAL.aa.hexDark, 0.75);
              d.stub.setInstance(1, fx + vu * 0.20, Math.max(0.06, fy - vu * 0.28), fz - vu * 0.15, -vu * 4.0, yaw + 1.0, -vu * 3.5, 0.09 * flFade, 0.02 * flFade, 0.08 * flFade, PAL.aa.hexMid, 0.85);
              hideInstancedRange(d.stub, 2, 4, PAL.aa.hexDark);
            } else {
              hideInstancedRange(d.stub, 0, 4, PAL.aa.hexDark);
            }
          }
          if (d.rail) d.rail.setOpacity(Math.max(0, flFade * 0.6)).setTime(t);
          d.prevT = t;
          return;
        }

        const flyU = remap(t, d.windup, d.windup + d.flightDur);
        const tailFade = t < d.windup ? 1.0 : (1.0 - remap(t, d.windup + d.flightDur, ctx.dur));
        const px = lerp(d.sx, d.tx, flyU);
        const py = lerp(d.sy, d.ty, flyU) + Math.sin(flyU * PI) * 0.05;
        const pz = lerp(d.sz, d.tz, flyU);
        const e = alignZToDir(dx, dy, dz);
        const hLen = Math.max(0.001, Math.hypot(dx, dz));
        const fxDir = dx / hLen;
        const fzDir = dz / hLen;

        if (d.stub) {
          const s = t < d.windup ? lerp(0.35, 1.0, clamp01(t / d.windup)) : tailFade;
          if (s > 0.02) {
            // 0: Dark punched-hole edge shadow backing
            d.stub.setInstance(0, px, py - 0.006, pz, e[0], e[1], 0, 0.24 * s, 0.024 * s, 0.36 * s, PAL.aa.hexDark, 0.85);
            // 1: Sky-cyan rectangular paper stub body
            d.stub.setInstance(1, px, py + 0.004, pz, e[0], e[1], 0, 0.20 * s, 0.026 * s, 0.30 * s, PAL.aa.hexMid, 1.0);
            // 2: Hot #E6FAFF (2.0x) leading perforated tear-strip
            d.stub.setInstance(2, px + fxDir * 0.16 * s, py + 0.006, pz + fzDir * 0.16 * s, e[0], e[1], 0, 0.22 * s, 0.032 * s, 0.075 * s, PAL.aa.hexCore, PAL.aa.hdr);
            // 3: Dark ticket print line across mid-stub
            d.stub.setInstance(3, px - fxDir * 0.04 * s, py + 0.012, pz - fzDir * 0.04 * s, e[0], e[1], 0, 0.15 * s, 0.018 * s, 0.04 * s, PAL.aa.hexDark, 0.8);
          } else {
            hideInstancedRange(d.stub, 0, 4, PAL.aa.hexDark);
          }
        }

        if (d.rail) {
          const isScrub = dt === 0 || !d.trailReady || t < d.prevT;
          if (t < d.windup) {
            d.rail.setVisible(false);
          } else if (isScrub) {
            const steps = 6;
            const span = Math.min(0.08, t - d.windup);
            for (let i = 0; i <= steps; i += 1) {
              const st = Math.max(d.windup, t - span * (1.0 - i / steps));
              const su = remap(st, d.windup, d.windup + d.flightDur);
              _vC.set(
                lerp(d.sx, d.tx, su),
                lerp(d.sy, d.ty, su) + Math.sin(su * PI) * 0.05,
                lerp(d.sz, d.tz, su),
              );
              if (i === 0) d.rail.reset(_vC);
              else d.rail.push(_vC, ctx.cameraPos, 0.095);
            }
            d.trailReady = true;
          } else if (flyU < 1.0) {
            _vC.set(px, py, pz);
            d.rail.push(_vC, ctx.cameraPos, 0.095);
          }
          d.rail.setOpacity(clamp01(tailFade * 0.88)).setTime(t);
        }

        d.prevT = t;
      },
    });

    return windup + flightDur;
  },

  hit(k, a, hitPos) {
    const hx = hitPos.x, hy = hitPos.y, hz = hitPos.z;
    const targetId = a ? a.t : null;
    const casterId = a ? a.f : null;

    // If hitting an enemy marked 'open' by Q: flash OPEN badge + emit -0.5s Q CD return spark to hand_r
    if (isTargetOpenMarked(k, targetId)) {
      const markRec = activeOpenMarks.get(targetId);
      if (markRec) markRec.pingUntilT = markRec.lastT + 0.24;
      spawnCdShaveSpark(k, hitPos, casterId);
    }

    // Clean sky-blue pop + 5 seeded square paper-chad flecks
    k.spawnEffect({
      dur: 0.28,
      buildupEnd: 0.01,
      telegraphEnd: 0.01,
      holdStart: 0.01,
      holdEnd: 0.025,
      climaxEnd: 0.085,
      sustainEnd: 0.14,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.hx = hx; d.hy = hy; d.hz = hz;

        d.popSigil = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.core,
          spinDir: 1.4,
        });

        // 5 seeded square paper-chad bits (InstancedMesh)
        d.chads = ctx.burstInstanced('box', {
          origin: { x: hx, y: hy, z: hz },
          count: 5,
          delay: 0.0,
          life: 0.26,
          speedMin: 1.4,
          speedMax: 3.4,
          upMin: 0.8,
          upMax: 2.2,
          drag: 2.6,
          gravity: 7.2,
          scaleMin: 0.065,
          scaleMax: 0.115,
          aspectY: 0.24,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: 1.55,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const fade = 1.0 - beats.aftermath;
        if (d.popSigil) {
          const rs = lerp(0.32, 0.88, easeOutExpo(clamp01(t / 0.12)));
          d.popSigil
            .setVisible(fade > 0.02)
            .setPos(d.hx, d.hy, d.hz)
            .setRot(-HALF_PI, 0, t * 3.0)
            .setScale(rs, rs, 1)
            .setOpacity(clamp01(fade * 0.9))
            .setTime(t);
        }
      },
    });
  },
};

// ===========================================================================
// Q — Escalate (`proj`, pull 520px, silence 700ms, Open 4000ms) | Catenary Chains
// ===========================================================================
const q = {
  upgraded: true,
  topology: 'Catenary Chains',

  cast(k, m) {
    if (!m) return false;
    if (m.k === 'knock') return false;
    const sid = m.sid != null ? m.sid : null;

    // 1. Enemy hit confirmation: stop flight, run 55ms hold + climax + taut pull + 700ms silence + 4000ms Open mark
    if (m.k === 'hit') {
      const fl = sid != null ? activeQFlights.get(sid) : null;
      if (fl) {
        fl.hit = true;
        if (fl.handle && fl.handle.isAlive()) fl.handle.stop();
        activeQFlights.delete(sid);
      }
      const vid = m.id != null ? m.id : (m.tid != null ? m.tid : null);
      const ve = vid != null ? k.ent(vid) : null;
      const hx = ve && fin(ve.x) ? ve.x * S : (fin(m.x) ? m.x * S : (fl ? fl.ox : 0));
      const hz = ve && fin(ve.y) ? ve.y * S : (fin(m.y) ? m.y * S : (fl ? fl.oz : 0));
      spawnQHitAndPull(k, sid, vid, hx, 0.88, hz, (m.silence && m.silence.ms) || 700);
      return false;
    }

    // 2. Projectile cast (`proj` or default)
    const prev = sid != null ? activeQFlights.get(sid) : null;
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    if (sid != null) activeQFlights.delete(sid);

    const me = k.me(m);
    const oxSim = fin(m.x) ? m.x : me.x;
    const oySim = fin(m.y) ? m.y : me.y;
    const dirLen = Math.hypot(m.dx || 0, m.dy || 0) || 1;
    const dx = (m.dx || 1) / dirLen;
    const dz = (m.dy || 0) / dirLen;
    const rangeW = Math.max(2.0, (m.range || 900) * S);
    const speedW = Math.max(4.0, (m.speed || 1750) * S);
    const widthW = Math.max(0.35, (m.width || 70) * S);
    const holdDur = 0.055; // Locked 55ms hold-music snap anticipation
    const flightDur = Math.min(1.2, rangeW / speedW);
    const totalDur = holdDur + flightDur + 0.08;

    let sx0 = oxSim * S, sy0 = 0.88, sz0 = oySim * S;
    if (sid != null && k.ent(sid)) {
      k.socketPos(sid, 'weapon_tip', _vA);
      sx0 = _vA.x; sy0 = _vA.y; sz0 = _vA.z;
      k.recoil(sid, 'q', 0.50);
      k.pulseRim(sid, PAL.q.hexMid, 1.3, 0.22);
    }

    const coilCount = k.lite ? 10 : 18;
    const tickPairs = k.lite ? 4 : 6; // Subtle coiled-cord corridor wave ticks
    const flightRec = { handle: null, hit: false, ox: sx0, oy: sy0, oz: sz0, dx, dz, rangeW };

    const handle = k.spawnEffect({
      dur: totalDur,
      buildupEnd: holdDur,
      telegraphEnd: 0.090,
      holdStart: holdDur * 0.45,
      holdEnd: holdDur,
      climaxEnd: holdDur + 0.055,
      sustainEnd: holdDur + flightDur,
      hdrPeak: PAL.q.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sid = sid;
        d.ox = sx0; d.oy = sy0; d.oz = sz0;
        d.dx = dx; d.dz = dz;
        d.sideX = -dz; d.sideZ = dx;
        d.rangeW = rangeW;
        d.widthW = widthW;
        d.holdDur = holdDur;
        d.flightDur = flightDur;
        d.coilCount = coilCount;
        d.tickPairs = tickPairs;

        // Beat 1: Charging P1 escalation clasp waveform at weapon_tip
        d.chargeSigil = ctx.mesh('sigil', 'plane', {
          style: 3,
          primary: PAL.q.mid,
          secondary: PAL.q.dark,
          core: PAL.q.core,
          spinDir: 2.2,
        });

        // Dynamic unspooling helical telephone cord ribbon
        d.helix = ctx.mesh('ribbon', 'beamHelix', {
          outer: PAL.q.dark,
          mid: PAL.q.mid,
          hot: PAL.q.core,
          scrollSpeed: 7.2,
          hdrBoost: PAL.q.hdr,
          additive: true,
        });

        // Instanced coils + 4-part P1 escalation-tag clasp head
        d.cordAndClasp = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: coilCount + 4,
          life: totalDur,
          hdr: 1.0,
        });

        // Beat 2: Subtle coiled-cord corridor wave ticks along outer 70px bounds (0..90ms)
        d.corridorTicks = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: tickPairs * 2,
          life: 0.14,
          hdr: 1.0,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.sid != null && k.ent(d.sid)) {
          k.socketPos(d.sid, 'weapon_tip', _vA);
          d.ox = _vA.x; d.oy = _vA.y; d.oz = _vA.z;
          flightRec.ox = d.ox; flightRec.oy = d.oy; flightRec.oz = d.oz;
        }

        const uFlight = clamp01((t - d.holdDur) / d.flightDur);
        const curLen = t < d.holdDur ? 0.18 * (1.0 - 0.35 * beats.holdDip) : Math.max(0.25, uFlight * d.rangeW);
        const hx = d.ox + d.dx * curLen;
        const hy = d.oy + Math.sin(uFlight * PI) * 0.08;
        const hz = d.oz + d.dz * curLen;
        const yaw = Math.atan2(d.dx, d.dz);
        const tailFade = 1.0 - beats.aftermath;

        // Beat 1: Charging clasp waveform at weapon_tip
        if (d.chargeSigil) {
          const chVis = t <= d.holdDur + 0.08;
          const chFade = 1.0 - remap(t, d.holdDur, d.holdDur + 0.08);
          const chS = lerp(0.65, 0.24, easeOutQuad(clamp01(t / d.holdDur))) * (1.0 - 0.25 * beats.holdDip);
          d.chargeSigil
            .setVisible(chVis)
            .setPos(d.ox, d.oy, d.oz)
            .setRot(0, yaw, t * 7.0)
            .setScale(chS, chS, 1)
            .setOpacity(chVis ? chFade * 0.95 : 0)
            .setTime(t);
        }

        // Beat 2: Subtle coiled-cord wave ticks lining the 900x70px corridor (0..90ms)
        if (d.corridorTicks) {
          const tickFade = t <= 0.12 ? (1.0 - smoothstep(0.065, 0.12, t)) * smoothstep(0.0, 0.025, t) : 0;
          const halfW = d.widthW * 0.5;
          for (let i = 0; i < d.tickPairs; i += 1) {
            const frac = (i + 0.5) / d.tickPairs;
            const dist = frac * d.rangeW;
            const cx = d.ox + d.dx * dist;
            const cz = d.oz + d.dz * dist;
            const wave = Math.sin(frac * 12.0 - t * 24.0) * 0.06;
            const iL = i * 2;
            const iR = iL + 1;
            if (tickFade > 0.02) {
              d.corridorTicks.setInstance(iL, cx + d.sideX * (halfW + wave), 0.06, cz + d.sideZ * (halfW + wave), 0, yaw, 0, 0.05 * tickFade, 0.025, 0.24 * tickFade, PAL.q.hexMid, 1.0);
              d.corridorTicks.setInstance(iR, cx - d.sideX * (halfW + wave), 0.06, cz - d.sideZ * (halfW + wave), 0, yaw, 0, 0.05 * tickFade, 0.025, 0.24 * tickFade, PAL.q.hexMid, 1.0);
            } else {
              d.corridorTicks.setInstance(iL, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
              d.corridorTicks.setInstance(iR, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
            }
          }
        }

        // Dynamic unspooling helical telephone cord ribbon
        if (d.helix) {
          const show = t >= d.holdDur && curLen > 0.3 && tailFade > 0.02;
          d.helix.setVisible(show);
          if (show) {
            d.helix.setPos(d.ox, d.oy, d.oz);
            d.helix.mesh.lookAt(hx, hy, hz);
            d.helix.setScale(0.32, 0.32, curLen);
            d.helix.setOpacity(clamp01(tailFade * 0.85));
            d.helix.setDissolve(beats.aftermath);
            d.helix.setHdr(lerp(1.45, PAL.q.hdr, beats.climax));
            d.helix.setTime(t);
          }
        }

        // Coiled telephone-cord segments + 4-part P1 escalation-tag clasp head
        if (d.cordAndClasp) {
          const sag = 0.22 * (1.0 - 0.5 * uFlight);
          const segLen = Math.max(0.08, (curLen / d.coilCount) * 1.1);
          for (let i = 0; i < d.coilCount; i += 1) {
            if (t < d.holdDur || tailFade <= 0.02) {
              d.cordAndClasp.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexDark, 0);
              continue;
            }
            const frac = (i + 0.5) / d.coilCount;
            const env = Math.sin(frac * PI);
            const ang = frac * PI * 12.0 - t * 18.0;
            const rCoil = 0.11 * env;
            const px = lerp(d.ox, hx, frac) + d.sideX * Math.cos(ang) * rCoil;
            const py = lerp(d.oy, hy, frac) + Math.sin(ang) * rCoil - sag * env;
            const pz = lerp(d.oz, hz, frac) + d.sideZ * Math.cos(ang) * rCoil;
            const isRidge = (i % 3 === 0);
            d.cordAndClasp.setInstance(
              i,
              px, py, pz,
              0, yaw, ang * 0.35,
              0.052 * tailFade, 0.048 * tailFade, segLen * 0.82,
              isRidge ? PAL.q.hexCore : ((i & 1) ? PAL.q.hexMid : PAL.q.hexDark),
              isRidge ? 1.8 : ((i & 1) ? 1.05 : 0.85),
            );
          }

          // 4-part P1 escalation-tag clasp head at (hx, hy, hz)
          const cIdx = d.coilCount;
          const cs = tailFade * (t < d.holdDur ? lerp(0.55, 1.0, clamp01(t / d.holdDur)) : 1.0);
          if (cs > 0.02) {
            const jawOpen = t < d.holdDur ? 0.12 * (1.0 - beats.holdDip * 0.6) : 0.14;
            // Clasp housing
            d.cordAndClasp.setInstance(cIdx + 0, hx, hy, hz, 0, yaw, 0, 0.22 * cs, 0.16 * cs, 0.28 * cs, PAL.q.hexDark, 0.85);
            // Left & right spring-loaded grapple jaws
            d.cordAndClasp.setInstance(cIdx + 1, hx + d.dx * 0.16 * cs + d.sideX * jawOpen * cs, hy, hz + d.dz * 0.16 * cs + d.sideZ * jawOpen * cs, 0, yaw - 0.32, 0, 0.06 * cs, 0.11 * cs, 0.26 * cs, PAL.q.hexMid, 1.15);
            d.cordAndClasp.setInstance(cIdx + 2, hx + d.dx * 0.16 * cs - d.sideX * jawOpen * cs, hy, hz + d.dz * 0.16 * cs - d.sideZ * jawOpen * cs, 0, yaw + 0.32, 0, 0.06 * cs, 0.11 * cs, 0.26 * cs, PAL.q.hexMid, 1.15);
            // Hot P1 escalation-tag core clasp (> 1.05 selective bloom)
            d.cordAndClasp.setInstance(cIdx + 3, hx + d.dx * 0.10 * cs, hy + 0.09 * cs, hz + d.dz * 0.10 * cs, 0, yaw, 0, 0.16 * cs, 0.08 * cs, 0.20 * cs, PAL.q.hexCore, lerp(1.85, PAL.q.hdr, beats.climax));
          } else {
            hideInstancedRange(d.cordAndClasp, cIdx, cIdx + 4, PAL.q.hexDark);
          }
        }
      },
      onDispose() {
        if (sid != null && activeQFlights.get(sid) === flightRec) {
          activeQFlights.delete(sid);
        }
      },
    });

    flightRec.handle = handle;
    if (sid != null) activeQFlights.set(sid, flightRec);

    // Return false so router.js preserves authoritative 900x70px corridor telegraph + land()
    return false;
  },

  land(k, m, x, y) {
    const sid = m && m.sid != null ? m.sid : null;
    const fl = sid != null ? activeQFlights.get(sid) : null;
    if (fl && fl.hit) return;
    if (fl) {
      if (fl.handle && fl.handle.isAlive()) fl.handle.stop();
      activeQFlights.delete(sid);
    }

    const wx = (fin(x) ? x : 0) * S;
    const wz = (fin(y) ? y : 0) * S;
    const targetId = m && (m.id != null ? m.id : (m.tid != null ? m.tid : null));

    if (targetId != null) {
      spawnQHitAndPull(k, sid, targetId, wx, 0.88, wz, (m && m.silence && m.silence.ms) || 700);
    } else {
      // Max-range miss at 900px: slack coiled cord reels back quietly to hand_r with zero shockwave
      spawnQMissRecoil(k, sid, wx, 0.85, wz);
    }
  },
};

// ===========================================================================
// W — Knowledge Base (`tether`, ally 600px, break 850px, 5000ms, tick 500ms) | Spline Tendrils
// ===========================================================================
const w = {
  upgraded: true,
  topology: 'Spline Tendrils',

  cast(k, m) {
    if (!m) return false;
    const tid = m.tid || null;
    const sid = m.sid != null ? m.sid : null;

    // 1. Tether End (`tetherEnd` — expiry, early recast, or >850px break)
    if (m.k === 'tetherEnd') {
      const rec = (tid && activeTethers.get(tid)) || (sid != null && activeTethers.get(sid)) || null;
      if (rec) {
        if (rec.tid) activeTethers.delete(rec.tid);
        if (rec.sid != null && activeTethers.get(rec.sid) === rec) activeTethers.delete(rec.sid);
        spawnWTetherDissolve(k, rec.ax, rec.ay, rec.az, rec.bx, rec.by, rec.bz);
        if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      }
      return true;
    }

    // 2. Tether Start (`tether` or direct cast): clean up any prior tether for this caster/tid
    const prev = (tid && activeTethers.get(tid)) || (sid != null && activeTethers.get(sid)) || null;
    if (prev) {
      if (prev.tid) activeTethers.delete(prev.tid);
      if (prev.sid != null && activeTethers.get(prev.sid) === prev) activeTethers.delete(prev.sid);
      if (prev.handle && prev.handle.isAlive()) prev.handle.stop();
    }

    const allyId = m.to != null ? m.to : (m.tid && k.ent(m.tid) ? m.tid : null);
    const tetherDur = Math.max(0.6, (m.ms || 5000) / 1000);
    const tickSec = Math.max(0.2, (m.tickMs || 500) / 1000);
    const aftermathDur = 0.38; // Locked +380ms page-close dissolve
    const totalDur = tetherDur + aftermathDur;
    const holdEnd = 0.045; // Locked 45ms KB link open handshake

    if (sid != null) {
      k.recoil(sid, 'w', 0.35);
      k.pulseRim(sid, PAL.w.hexMid, 1.0, 0.20);
    }

    let ax0 = 0, ay0 = 0.90, az0 = 0;
    if (sid != null && k.ent(sid)) {
      k.socketPos(sid, 'chest', _vA);
      ax0 = _vA.x; ay0 = _vA.y; az0 = _vA.z;
    } else {
      const p0 = k.me(m);
      ax0 = p0.x * S; az0 = p0.y * S;
    }

    let bx0 = ax0 + 3.6, by0 = 0.90, bz0 = az0;
    if (allyId != null && k.ent(allyId)) {
      k.socketPos(allyId, 'chest', _vB);
      bx0 = _vB.x; by0 = _vB.y; bz0 = _vB.z;
    } else if (fin(m.x, m.y)) {
      bx0 = m.x * S; bz0 = m.y * S;
    }

    const pageCount = k.lite ? 5 : 8; // Locked 8 floating wiki-article pages (5 mobile)
    const rec = {
      tid,
      sid,
      allyId,
      ax: ax0, ay: ay0, az: az0,
      bx: bx0, by: by0, bz: bz0,
      handle: null,
    };

    const handle = k.spawnEffect({
      dur: totalDur,
      buildupEnd: 0.025,
      telegraphEnd: holdEnd,
      holdStart: 0.02,
      holdEnd,
      climaxEnd: holdEnd + 0.075,
      sustainEnd: tetherDur,
      hdrPeak: PAL.w.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.sid = sid;
        d.allyId = allyId;
        d.holdEnd = holdEnd;
        d.tickSec = tickSec;
        d.tetherDur = tetherDur;
        d.pageCount = pageCount;
        d.climaxFired = false;
        d.lastTickIdx = -1;

        // Beat 1/3: Holographic wiki index / page-open flash at Ticket chest & Ally chest
        d.casterSigil = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.w.mid,
          secondary: PAL.w.dark,
          core: PAL.w.core,
          spinDir: 1.5,
        });
        d.allySigil = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.w.mid,
          secondary: PAL.w.dark,
          core: PAL.w.core,
          spinDir: -1.5,
        });

        // Twin braided arched hyperlink spline ribbons (archY > 0 prevents ground clipping)
        d.splineA = ctx.lightning({
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          hot: PAL.w.core,
          scrollSpeed: 3.6,
          hdrBoost: PAL.w.hdr,
          additive: true,
        });
        d.splineB = k.lite ? null : ctx.lightning({
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          hot: PAL.w.core,
          scrollSpeed: -3.2,
          hdrBoost: 1.8,
          additive: true,
        });

        // Rhythmic 500ms shield-sheen dome ripple across ally's chest
        d.shieldSheen = ctx.mesh('dome', 'energyDome', {
          base: PAL.w.dark,
          rim: PAL.w.mid,
          hot: PAL.w.core,
          fresnelPower: 2.5,
          contactWidth: 0.5,
          hdrBoost: PAL.w.hdr,
        });

        // 8 instanced miniature beveled translucent wiki-article cards gliding Ticket -> Ally
        d.wikiPages = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: pageCount,
          life: totalDur,
          hdr: 1.0,
        });

        // Beat 5: 8 seeded periwinkle motes emerging from live spline on natural expiry
        d.endMotes = ctx.swarmInstanced('glint', {
          mode: 'custom',
          count: k.lite ? 5 : 8,
          life: totalDur,
          hdr: 1.75,
        });
        d.moteSeed = Math.floor(ctx.rng() * 997);
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;

        if (d.sid != null && k.ent(d.sid)) {
          k.socketPos(d.sid, t < d.holdEnd ? 'weapon_tip' : 'chest', _vA);
          rec.ax = _vA.x; rec.ay = _vA.y; rec.az = _vA.z;
        }
        if (d.allyId != null && k.ent(d.allyId)) {
          const ae = k.ent(d.allyId);
          if (!ae.dead) {
            k.socketPos(d.allyId, 'chest', _vB);
            rec.bx = _vB.x; rec.by = _vB.y; rec.bz = _vB.z;
          }
        }

        // Beat 3 Climax at t = 45ms: page-open flash at both chests + bloom + light
        if (t < d.holdEnd) {
          d.climaxFired = false;
          d.lastTickIdx = -1;
        }
        if (!d.climaxFired && t >= d.holdEnd) {
          d.climaxFired = true;
          if (d.allyId != null) k.pulseRim(d.allyId, PAL.w.hexCore, 1.5, 0.24);
          k.bloomPulse(0.38, 0.16);
          k.lightWorld(rec.bx, rec.by + 0.25, rec.bz, PAL.w.hexMid, 8, 0.20);
        }

        // Rhythmic 500ms tick pulses (10 pulses over 5000ms)
        const activeT = t - d.holdEnd;
        const tickIdx = activeT >= 0 && t < d.tetherDur ? Math.floor(activeT / d.tickSec) : -1;
        if (tickIdx > d.lastTickIdx && tickIdx >= 0) {
          d.lastTickIdx = tickIdx;
          if (d.allyId != null) k.pulseRim(d.allyId, PAL.w.hexMid, 1.25, 0.20);
        }
        const tickLocal = activeT >= 0 && t < d.tetherDur ? (activeT % d.tickSec) / d.tickSec : 1.0;
        const tickPulse = activeT >= 0 && t < d.tetherDur ? (1.0 - smoothstep(0.0, 0.42, tickLocal)) : 0;

        const dx = rec.bx - rec.ax;
        const dy = rec.by - rec.ay;
        const dz = rec.bz - rec.az;
        const dist = Math.hypot(dx, dz);
        const horiz = Math.max(0.001, dist);
        const sideX = -dz / horiz;
        const sideZ = dx / horiz;
        const yaw = Math.atan2(dx, dz);

        // Distance warning tint: 750..850 px (7.5..8.5 u) shifts periwinkle-cyan -> amber-red
        const warnMix = smoothstep(7.5, 8.5, dist);
        _colA.set(PAL.w.mid);
        _colB.set(PAL.w.warn);
        _colMix.copy(_colA).lerp(_colB, warnMix);
        const strandHex = _colMix.getHex();

        const fade = 1.0 - beats.aftermath;
        const archH = Math.min(1.15, 0.48 + dist * 0.08);
        const locked = t >= d.holdEnd;

        // Socket page-open sigils at Ticket & Ally chests
        if (d.casterSigil) {
          const cs = (0.48 + 0.28 * beats.climax + 0.14 * tickPulse) * fade;
          d.casterSigil
            .setVisible(cs > 0.02)
            .setPos(rec.ax, rec.ay, rec.az)
            .setRot(0, yaw, t * 2.5)
            .setScale(cs, cs, 1)
            .setOpacity(clamp01(fade * (0.45 + 0.55 * beats.climax + 0.3 * tickPulse)))
            .setTime(t);
        }
        if (d.allySigil) {
          const as = (0.54 + 0.34 * beats.climax + 0.22 * tickPulse) * fade;
          d.allySigil
            .setVisible(locked && as > 0.02)
            .setPos(rec.bx, rec.by, rec.bz)
            .setRot(0, yaw + PI, -t * 2.5)
            .setScale(as, as, 1)
            .setOpacity(clamp01(fade * (0.5 + 0.5 * beats.climax + 0.35 * tickPulse)))
            .setTime(t);
        }

        // Twin braided arched hyperlink splines
        if (d.splineA) {
          if (fade > 0.02 && dist > 0.12) {
            _vA.set(rec.ax, rec.ay, rec.az);
            _vB.set(rec.bx, rec.by, rec.bz);
            _lOpts.cameraPos = ctx.cameraPos;
            _lOpts.seed = 13 + Math.floor(t * 8);
            _lOpts.jitter = 0.04 + 0.06 * warnMix;
            _lOpts.widthStart = (locked ? 0.11 : 0.05) * (1.0 + 0.35 * tickPulse) * fade;
            _lOpts.widthEnd = (locked ? 0.11 : 0.05) * (1.0 + 0.35 * tickPulse) * fade;
            _lOpts.archY = archH;
            d.splineA.update(_vA, _vB, _lOpts);
            if (d.splineA.uniforms && d.splineA.uniforms.uColorMid) {
              d.splineA.uniforms.uColorMid.value.copy(_colMix);
            }
            d.splineA.setOpacity(clamp01(fade * (locked ? 0.88 : 0.55)));
            d.splineA.setDissolve(beats.aftermath);
            d.splineA.setHdr(lerp(1.35, PAL.w.hdr, Math.max(beats.climax, tickPulse)));
            d.splineA.setTime(t);
          } else {
            d.splineA.setVisible(false);
          }
        }
        if (d.splineB) {
          if (locked && fade > 0.02 && dist > 0.12) {
            _vA.set(rec.ax + sideX * 0.12, rec.ay + 0.06, rec.az + sideZ * 0.12);
            _vB.set(rec.bx - sideX * 0.12, rec.by + 0.06, rec.bz - sideZ * 0.12);
            _lOpts.cameraPos = ctx.cameraPos;
            _lOpts.seed = 29 + Math.floor(t * 8);
            _lOpts.jitter = 0.05 + 0.05 * warnMix;
            _lOpts.widthStart = 0.075 * fade;
            _lOpts.widthEnd = 0.075 * fade;
            _lOpts.archY = archH * 0.82;
            d.splineB.update(_vA, _vB, _lOpts);
            if (d.splineB.uniforms && d.splineB.uniforms.uColorMid) {
              d.splineB.uniforms.uColorMid.value.copy(_colMix);
            }
            d.splineB.setOpacity(clamp01(fade * 0.72));
            d.splineB.setDissolve(beats.aftermath);
            d.splineB.setHdr(lerp(1.2, 2.0, tickPulse));
            d.splineB.setTime(t);
          } else {
            d.splineB.setVisible(false);
          }
        }

        // Rhythmic 500ms #FFFFFF shield-sheen ripple across ally chest
        if (d.shieldSheen) {
          const sheenEnv = Math.max(beats.climax, tickPulse);
          const vis = locked && sheenEnv > 0.02 && fade > 0.02;
          const sr = lerp(0.72, 1.12, 1.0 - sheenEnv);
          d.shieldSheen
            .setVisible(vis)
            .setPos(rec.bx, Math.max(0.06, rec.by - 0.65), rec.bz)
            .setRot(0, t * 1.4, 0)
            .setScale(sr, sr * 1.15, sr)
            .setOpacity(vis ? sheenEnv * 0.68 * fade : 0)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.3, PAL.w.hdr, sheenEnv))
            .setTime(t);
        }

        // 8 floating beveled wiki-article pages gliding smoothly along the spline Ticket -> Ally
        if (d.wikiPages) {
          const foldWidth = 1.0 - easeInQuad(beats.aftermath);
          for (let i = 0; i < d.pageCount; i += 1) {
            if (!locked || fade <= 0.02 || dist < 0.15) {
              d.wikiPages.setInstance(i, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexDark, 0);
              continue;
            }
            const flow = (i / d.pageCount + t * 0.48) % 1.0;
            const env = Math.sin(flow * PI);
            const weave = Math.sin(flow * PI * 4.0 + i * 1.3) * 0.16 * env;
            const px = lerp(rec.ax, rec.bx, flow) + sideX * weave;
            const py = lerp(rec.ay, rec.by, flow) + env * archH + Math.cos(flow * PI * 4.0 + i) * 0.08;
            const pz = lerp(rec.az, rec.bz, flow) + sideZ * weave;
            const cardPop = smoothstep(0.0, 0.12, flow) * (1.0 - smoothstep(0.86, 1.0, flow)) * fade;
            const isDataHot = (i % 3 === 0) || tickPulse > 0.45;
            d.wikiPages.setInstance(
              i,
              px, py, pz,
              0.22 * Math.cos(flow * PI),
              yaw + Math.sin(t * 2.4 + i) * 0.35,
              0.18 * Math.sin(flow * PI * 2.0),
              0.22 * cardPop * foldWidth,
              0.28 * cardPop,
              0.032 * cardPop,
              isDataHot ? PAL.w.hexCore : strandHex,
              isDataHot ? lerp(1.5, PAL.w.hdr, Math.max(beats.climax, tickPulse)) : 1.0,
            );
          }
        }

        // Beat 5: 8 seeded periwinkle motes drifting off the live spline on natural expiry
        if (d.endMotes) {
          const aT = t - d.tetherDur;
          const mCnt = d.endMotes.count;
          if (aT <= 0 || aT >= aftermathDur) {
            hideInstancedRange(d.endMotes, 0, mCnt, PAL.w.hexDark);
          } else {
            const mu = clamp01(aT / aftermathDur);
            const mFade = smoothstep(0.0, 0.10, mu) * (1.0 - smoothstep(0.45, 1.0, mu));
            const effT = (1.0 - Math.exp(-2.4 * aT)) / 2.4;
            for (let i = 0; i < mCnt; i += 1) {
              const sd = d.moteSeed + i * 19;
              const frac = (i + 0.5) / mCnt;
              const ang = det01(sd) * TAU;
              const spd = lerp(0.5, 1.6, det01(sd + 3));
              const upV = lerp(0.6, 1.5, det01(sd + 7));
              const px = lerp(rec.ax, rec.bx, frac) + Math.cos(ang) * spd * effT;
              const py = lerp(rec.ay, rec.by, frac) + Math.sin(frac * PI) * archH + upV * effT - 0.35 * aT * aT;
              const pz = lerp(rec.az, rec.bz, frac) + Math.sin(ang) * spd * effT;
              const sc = lerp(0.12, 0.22, det01(sd + 11)) * mFade;
              const hot = (i & 1) === 0;
              d.endMotes.setInstance(i, px, py, pz, 0, 0, 0, sc, sc, sc, hot ? PAL.w.hexCore : strandHex, hot ? 1.75 : 1.15);
            }
          }
        }
      },
      onDispose() {
        if (tid && activeTethers.get(tid) === rec) activeTethers.delete(tid);
        if (sid != null && activeTethers.get(sid) === rec) activeTethers.delete(sid);
      },
    });

    rec.handle = handle;
    if (tid) activeTethers.set(tid, rec);
    if (sid != null) activeTethers.set(sid, rec);
    return true;
  },

  land(k, m, _x, _y) {
    if (!m) return;
    if (!activeTethers.has(m.tid || m.sid)) {
      this.cast(k, m);
    }
  },
};

// ===========================================================================
// E — Raise Ticket (`obj` beacon 9000ms + `ticketUse` 1500px zip-line) | Catenary Chains
// ===========================================================================
const e = {
  upgraded: true,
  topology: 'Catenary Chains',

  cast(k, m) {
    if (!m) return false;
    const oid = m.oid || null;
    const sid = m.sid != null ? m.sid : null;

    // 1. Interactive rescue zip-line & enemy-close events (`ticketUse`)
    if (m.k === 'ticketUse') {
      if (m.stage === 'wind') {
        spawnEZipWindup(k, m);
        return true;
      }
      if (m.stage === 'go') {
        spawnEZipGo(k, m);
        return true;
      }
      if (m.stage === 'closed') {
        const rec = (oid && activeBeacons.get(oid)) || (sid != null && activeBeacons.get(sid)) || null;
        const cx = fin(m.x1) ? m.x1 * S : (fin(m.x) ? m.x * S : (rec ? rec.wx : 0));
        const cz = fin(m.y1) ? m.y1 * S : (fin(m.y) ? m.y * S : (rec ? rec.wz : 0));
        if (rec) {
          rec.consumed = true;
          if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
        }
        spawnETicketAftermath(k, cx, cz, true);
        return true;
      }
      return false;
    }

    // 2. Beacon removal / expiry (`objEnd`)
    if (m.k === 'objEnd') {
      const rec = (oid && activeBeacons.get(oid)) || (sid != null && activeBeacons.get(sid)) || null;
      if (rec) {
        const wasConsumed = rec.consumed;
        const bx = rec.wx, bz = rec.wz;
        rec.consumed = true;
        if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
        if (!wasConsumed) {
          spawnETicketAftermath(k, bx, bz, !!m.closed);
        }
      }
      return false;
    }

    // 3. Beacon Placement (`obj` or direct cast): maxActive = 1 per caster
    const prev = (oid && activeBeacons.get(oid)) || (sid != null && activeBeacons.get(sid)) || null;
    if (prev) {
      prev.consumed = true;
      if (prev.handle && prev.handle.isAlive()) prev.handle.stop();
    }

    const p = fin(m.x, m.y) ? m : k.me(m);
    const wx = p.x * S;
    const wz = p.y * S;
    const beaconR = Math.max(0.5, (m.r || 70) * S); // 70px = 0.7 u
    const armDur = Math.max(0.12, (m.armMs || 300) / 1000);
    const lifeDur = Math.max(1.2, (m.ms || 9000) / 1000);
    const totalDur = lifeDur + 0.45;

    // Beat 1: Stamp golden priority slip downward at feet
    if (sid != null) {
      k.recoil(sid, 'e', 0.40);
      k.pulseRim(sid, PAL.e.hexMid, 1.2, 0.25);
    }
    k.lightWorld(wx, 0.75, wz, PAL.e.hexMid, 8, 0.24);

    const rec = { oid, sid, wx, wz, consumed: false, handle: null };

    const handle = k.spawnEffect({
      dur: totalDur,
      buildupEnd: 0.05,
      telegraphEnd: armDur,
      holdStart: Math.max(0.05, armDur - 0.06),
      holdEnd: armDur,
      climaxEnd: armDur + 0.09,
      sustainEnd: lifeDur,
      hdrPeak: PAL.e.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.wx = wx;
        d.wz = wz;
        d.beaconR = beaconR;
        d.armDur = armDur;
        d.lifeDur = lifeDur;
        d.armedFired = false;

        // Placement & arming bezel (70px interaction circle)
        d.bezel = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.e.mid,
          secondary: PAL.e.dark,
          core: PAL.e.core,
          spinDir: 1.1,
        });

        // Glowing DEPTH_FADE_GLSL floor pad strictly clipped to 70px interaction radius
        d.pad = ctx.mesh('dome', 'domeHalf', {
          base: PAL.e.dark,
          rim: PAL.e.mid,
          hot: PAL.e.core,
          fresnelPower: 2.6,
          contactWidth: 0.55,
          hdrBoost: 1.45,
        });

        // Faint golden 1500px rescue-range perimeter guide ticks (8 cardinal markers) + 5-part golden ticket slab
        d.ticketAndGuides = ctx.swarmInstanced('box', {
          mode: 'custom',
          count: k.lite ? 9 : 13,
          life: totalDur,
          hdr: 1.0,
        });

        // Natural expiry tear sparkles
        d.expireSparks = ctx.burstInstanced('glint', {
          origin: { x: wx, y: 0.82, z: wz },
          count: k.lite ? 5 : 10,
          delay: lifeDur,
          life: 0.42,
          spreadRadius: 0.4,
          speedMin: 1.0,
          speedMax: 3.0,
          upMin: 0.8,
          upMax: 2.2,
          drag: 2.4,
          gravity: 2.4,
          scaleMin: 0.12,
          scaleMax: 0.22,
          colorA: PAL.e.core,
          colorB: PAL.e.mid,
          hdr: 2.0,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const armed = t >= d.armDur;
        const fade = 1.0 - beats.aftermath;

        if (t < d.armDur) d.armedFired = false;
        if (!d.armedFired && armed) {
          d.armedFired = true;
          k.lightWorld(d.wx, 0.9, d.wz, PAL.e.hexCore, 9, 0.20);
        }

        // 70px placement bezel
        if (d.bezel) {
          const armSnap = armed ? (1.0 + 0.18 * beats.climax) : lerp(0.55, 1.0, easeOutQuad(clamp01(t / d.armDur)));
          const bs = d.beaconR * 2.15 * armSnap;
          d.bezel
            .setVisible(fade > 0.02)
            .setPos(d.wx, 0.06, d.wz)
            .setRot(-HALF_PI, 0, t * (armed ? 0.9 : 3.4))
            .setScale(bs, bs, 1)
            .setOpacity(clamp01(fade * (armed ? 0.88 : 0.65)))
            .setTime(t);
        }

        // Glowing floor pad with WebGL2 DepthTexture contact seam
        if (d.pad) {
          const pScl = d.beaconR * (armed ? 1.05 : lerp(0.35, 0.95, clamp01(t / d.armDur)));
          d.pad
            .setVisible(fade > 0.02)
            .setPos(d.wx, 0.02, d.wz)
            .setRot(0, -t * 0.7, 0)
            .setScale(pScl, 0.34 * pScl, pScl)
            .setOpacity(clamp01(fade * (armed ? (0.68 + 0.32 * beats.climax) : 0.42)))
            .setDissolve(beats.aftermath)
            .setHdr(armed ? lerp(1.35, PAL.e.hdr, beats.climax) : 0.95)
            .setTime(t);
        }

        // Hovering beveled 3D golden priority ticket slab (0..4) + subtle rescue-range perimeter ticks (5..end)
        if (d.ticketAndGuides) {
          const stampDrop = easeOutBack(clamp01(t / 0.16));
          const bob = Math.sin(t * 3.4) * 0.075;
          const cy = lerp(1.45, 0.82, stampDrop) + bob;
          const yaw = t * 1.45;
          const tearSep = easeOutQuad(beats.aftermath) * 0.42;
          const s = fade * (0.85 + 0.15 * (armed ? 1 : 0) + 0.18 * beats.climax);
          const stubHdr = armed ? lerp(1.65, PAL.e.hdr, beats.climax) : 1.0;

          if (s > 0.02) {
            // 0: Dark #362A08 beveled ticket edge casing
            d.ticketAndGuides.setInstance(0, d.wx, cy - tearSep * 0.3, d.wz, 0.06, yaw, 0, 0.44 * s, 0.54 * s, 0.06 * s, PAL.e.hexDark, 0.85);
            // 1: Golden #FFD23F priority ticket body
            d.ticketAndGuides.setInstance(1, d.wx, cy - 0.04 * s - tearSep * 0.35, d.wz, 0.06, yaw, 0, 0.38 * s, 0.38 * s, 0.075 * s, PAL.e.hexMid, armed ? 1.1 : 0.9);
            // 2: Hot #FFFFFF (2.7x) perforated top tear-off stub
            d.ticketAndGuides.setInstance(2, d.wx + tearSep * 0.6, cy + 0.21 * s + tearSep * 0.45, d.wz, 0.06, yaw, -tearSep * 0.9, 0.40 * s, 0.11 * s, 0.082 * s, PAL.e.hexCore, stubHdr);
            // 3: Priority barcode stripe
            d.ticketAndGuides.setInstance(3, d.wx, cy - 0.08 * s - tearSep * 0.35, d.wz, 0.06, yaw, 0, 0.26 * s, 0.055 * s, 0.088 * s, PAL.e.hexDark, 0.8);
            // 4: Floating golden priority chevron pip above stub
            d.ticketAndGuides.setInstance(4, d.wx, cy + 0.38 * s + Math.sin(t * 6.0) * 0.03, d.wz, 0, yaw * 1.5, 0.785, 0.11 * s, 0.11 * s, 0.05 * s, PAL.e.hexCore, stubHdr);
          } else {
            hideInstancedRange(d.ticketAndGuides, 0, 5, PAL.e.hexDark);
          }

          // Subtle golden 1500px (15 u) rescue-range indicator ticks around outer perimeter
          const guideStart = 5;
          const guideCount = d.ticketAndGuides.count - guideStart;
          const guideR = 15.0; // Exact 1500px useRange
          const gFade = armed ? fade * (0.45 + 0.25 * Math.sin(t * 3.0)) : 0;
          for (let g = 0; g < guideCount; g += 1) {
            const gi = guideStart + g;
            if (gFade <= 0.02) {
              d.ticketAndGuides.setInstance(gi, 0, -99, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexDark, 0);
              continue;
            }
            const ang = (g / guideCount) * TAU + t * 0.08;
            const gx = d.wx + Math.cos(ang) * guideR;
            const gz = d.wz + Math.sin(ang) * guideR;
            d.ticketAndGuides.setInstance(gi, gx, 0.05, gz, 0, -ang, 0, 0.08, 0.03, 0.58 * gFade, PAL.e.hexMid, 0.95);
          }
        }
      },
      onDispose() {
        if (oid && activeBeacons.get(oid) === rec) activeBeacons.delete(oid);
        if (sid != null && activeBeacons.get(sid) === rec) activeBeacons.delete(sid);
      },
    });

    rec.handle = handle;
    if (oid) activeBeacons.set(oid, rec);
    if (sid != null) activeBeacons.set(sid, rec);

    // Return false so router.js / objects.js preserve authoritative 70px beacon lifecycle
    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    if (!m || !activeBeacons.has(m.oid || m.sid)) {
      this.cast(k, m || { x, y, r: 70, ms: 9000 });
    }
  },
};

// ===========================================================================
// R — Major Incident (`circle` hollow annulus 110-330px, delay 650ms, root 1000ms) | Catenary Chains
// ===========================================================================
const r = {
  upgraded: true,
  topology: 'Catenary Chains',

  cast(k, m) {
    if (!m) return false;

    // Enemy hit inside the 110..330px danger annulus: bind with 1000ms glowing crimson cable root shackles
    if (m.k === 'hit') {
      const vid = m.id != null ? m.id : (m.tid != null ? m.tid : null);
      const ve = vid != null ? k.ent(vid) : null;
      const vx = ve && fin(ve.x) ? ve.x * S : (fin(m.x) ? m.x * S : 0);
      const vz = ve && fin(ve.y) ? ve.y * S : (fin(m.y) ? m.y * S : 0);
      spawnRRootShackles(k, vid, vx, vz, ((m.root && m.root.ms) || 1000) / 1000);
      return false;
    }

    const p = k.at(m);
    const delaySec = fin(m.delay) ? Math.max(0.16, m.delay / 1000) : 0.65;
    m._ticketRCast = true;
    m._ticketRClimaxFired = false;
    if (m.sid != null) {
      recentRCasts.set(m.sid, { at: nowMs(), delayMs: delaySec * 1000 });
    }

    spawnMajorIncident(k, m, p.x, p.y, delaySec);

    // Return false so router.js preserves authoritative r=330px telegraph.js ring + land()
    return false;
  },

  land(k, m, x, y) {
    const wx = (fin(x) ? x : 0) * S;
    const wz = (fin(y) ? y : 0) * S;

    let alreadyCast = !!(m && m._ticketRCast);
    if (!alreadyCast && m && m.sid != null && recentRCasts.has(m.sid)) {
      const rec = recentRCasts.get(m.sid);
      if (nowMs() - rec.at < rec.delayMs + 450) {
        alreadyCast = true;
      }
      recentRCasts.delete(m.sid);
    }

    if (!alreadyCast && fin(x, y)) {
      // Standalone land() fallback (e.g. direct lab / unit harness trigger)
      spawnMajorIncident(k, m || {}, x, y, 0.16);
    } else if (!m || !m._ticketRClimaxFired) {
      if (m) m._ticketRClimaxFired = true;
      fireRClimaxCues(k, wx, wz);
    }

    // Optional explicit hit list (e.g. VFX lab deterministic root-shackle verification)
    if (m && Array.isArray(m.hits)) {
      const innerW = ((m.inner || 110) * S);
      const outerW = ((m.r || 330) * S);
      for (let i = 0; i < m.hits.length; i += 1) {
        const hid = m.hits[i];
        const ve = k.ent(hid);
        const vx = ve && fin(ve.x) ? ve.x * S : wx;
        const vz = ve && fin(ve.y) ? ve.y * S : wz;
        const dCenter = Math.hypot(vx - wx, vz - wz);
        // Strictly respect inner 110px safe eye and outer 330px bound
        if (dCenter >= innerW - 0.05 && dCenter <= outerW + 0.05) {
          spawnRRootShackles(k, hid, vx, vz, 1.0);
        }
      }
    }
  },
};

export default { atk, q, w, e, r };

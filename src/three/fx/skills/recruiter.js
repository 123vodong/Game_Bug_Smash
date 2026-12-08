/**
 * Recruiter (`recruiter`, "the Headhunter") — Three.js AAA 3D VFX Module.
 *
 * Locked 3D Topologies & 3-Value HDR Palettes (selective bloom > 1.05 on hot cores only):
 *  - AA (Basic Attack)       : Angular Cone              | #360D20 / #E0447C / #FFE6F0 (2.1x)
 *  - Q  (Cold Call)          : Stepped Fractal Arcs      | #380E22 / #E0447C / #FFFFFF (2.5x)
 *  - W  (Non-Compete Clause) : Catenary Chains           | #3B1226 / #FF7896 / #FFFFFF (2.6x)
 *  - E  (Poach)              : Flocking Swarm            | #381420 / #FF9F67 / #FFFFFF (2.7x)
 *  - R  (Headhunted)         : Gravitational Singularity | #3D081C / #E0447C / #FFFFFF (3.2x)
 *
 * Programmer-office headhunter motifs: razor business-card flick-slashes, 24fps
 * Cold Call phone-ring oscilloscope waveforms, red-tape Non-Compete catenary
 * legal ropes with wax-seal lock emblems, briefcase Poach paper-sheet swarms,
 * hovering gold-trimmed CV dossiers (pickup/deny/vacuum pipeline), and
 * Headhunted crosshair singularity execute with drifting offer letters.
 *
 * Zero per-frame heap allocations, deterministic seeded RNG only,
 * NaN-safe math, WebGL2 DepthTexture contact seams, and scrubbable evaluateAt(t)
 * timelines strictly within desktop (<= 45) and mobile (<= 20) draw-call budgets.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';
import {
  clamp01,
  easeInCubic,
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
const TWO_PI = PI * 2;
const HALF_PI = PI * 0.5;
const DEG42 = (42 * PI) / 180;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: {
    dark: '#360D20',
    mid: '#E0447C',
    core: '#FFE6F0',
    hexDark: 0x360d20,
    hexMid: 0xe0447c,
    hexCore: 0xffe6f0,
    hdr: 2.1,
  },
  q: {
    dark: '#380E22',
    mid: '#E0447C',
    core: '#FFFFFF',
    hexDark: 0x380e22,
    hexMid: 0xe0447c,
    hexCore: 0xffffff,
    hdr: 2.5,
  },
  w: {
    dark: '#3B1226',
    mid: '#FF7896',
    core: '#FFFFFF',
    hexDark: 0x3b1226,
    hexMid: 0xff7896,
    hexCore: 0xffffff,
    hdr: 2.6,
  },
  e: {
    dark: '#381420',
    mid: '#FF9F67',
    core: '#FFFFFF',
    hexDark: 0x381420,
    hexMid: 0xff9f67,
    hexCore: 0xffffff,
    hdr: 2.7,
  },
  r: {
    dark: '#3D081C',
    mid: '#E0447C',
    core: '#FFFFFF',
    hexDark: 0x3d081c,
    hexMid: 0xe0447c,
    hexCore: 0xffffff,
    hdr: 3.2,
  },
  cv: {
    dark: '#222B3A',
    paper: '#FFF5F9',
    gold: '#FFD875',
    heal: '#7CF7C8',
    denyAsh: '#6E7482',
    denyRed: '#C93B5B',
    hexDark: 0x222b3a,
    hexPaper: 0xfff5f9,
    hexGold: 0xffd875,
    hexHeal: 0x7cf7c8,
    hexDenyAsh: 0x6e7482,
    hexDenyRed: 0xc93b5b,
  },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Buffers & Bounded State Tracking
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vPost = new THREE.Vector3();

const _orig = { x: 0, y: 0, z: 0 };
const _targ = { x: 0, y: 0, z: 0 };
const _lOpts = { seed: 1, jitter: 0.22, widthStart: 0.16, widthEnd: 0.06, archY: 0 };
const _impOpts = {
  worldPos: _vPost,
  dur: 0.34,
  washA: PAL.r.dark,
  washB: PAL.r.mid,
  shockwave: 0,
  shockDur: 0.32,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.055,
  impactMode: 1,
  impactAngle: -0.68,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

const MAX_TRACKED = 16;
const MAX_CVS = 6;
const CV_RADIUS_PX = 50;
const CV_RADIUS_W = CV_RADIUS_PX * S;
const CV_PICKUP_REACH_PX = 78;
const CV_LIFE_SEC = 12.0;
const CV_VICTIM_GAP_MS = 2000;
const R_VACUUM_RADIUS_PX = 900;
const R_VACUUM_RADIUS_W = R_VACUUM_RADIUS_PX * S;

const atkParity = new Map();
const activeQBolts = new Map();
const cvManagers = new Map();
const cvVictimStamp = new Map();
const recentRLand = new Map();
const seenEnemies = new Set();

function trimMap(map) {
  if (map.size <= MAX_TRACKED) return;
  const firstKey = map.keys().next().value;
  if (firstKey !== undefined) map.delete(firstKey);
}

function trackEnemy(id) {
  if (id == null) return;
  if (seenEnemies.size >= MAX_TRACKED && !seenEnemies.has(id)) {
    const first = seenEnemies.values().next().value;
    if (first !== undefined) seenEnemies.delete(first);
  }
  seenEnemies.add(id);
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

function resetImpOpts(wx, wy, wz) {
  _vPost.set(wx, wy, wz);
  _impOpts.worldPos = _vPost;
  _impOpts.dur = 0.34;
  _impOpts.washA = PAL.r.dark;
  _impOpts.washB = PAL.r.mid;
  _impOpts.shockwave = 0;
  _impOpts.shockDur = 0.32;
  _impOpts.flash = 0;
  _impOpts.colorWash = 0;
  _impOpts.chroma = 0;
  _impOpts.impactFrame = 0;
  _impOpts.impactDur = 0.055;
  _impOpts.impactMode = 1;
  _impOpts.impactAngle = -0.68;
  _impOpts.heatHaze = 0;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
}

/** Pure deterministic integer hash -> [0, 1). Zero allocations, deterministic RNG. */
function hash01(seed, idx) {
  let s = ((seed | 0) ^ Math.imul((idx + 1) | 0, 374761393)) | 0;
  s = Math.imul(s ^ (s >>> 13), 1274126177) | 0;
  return (((s ^ (s >>> 16)) >>> 0) % 1000000) / 1000000;
}

function resolveAimDir(k, m, outXRef) {
  let dx = fin(m && m.dx) ? m.dx : 0;
  let dy = fin(m && m.dy) ? m.dy : 0;
  let len = Math.hypot(dx, dy);
  if (len < 1e-4 && m && fin(m.a)) {
    dx = Math.cos(m.a);
    dy = Math.sin(m.a);
    len = 1;
  }
  if (len < 1e-4 && m && fin(m.x0, m.y0, m.x1, m.y1)) {
    dx = m.x1 - m.x0;
    dy = m.y1 - m.y0;
    len = Math.hypot(dx, dy);
  }
  if (len < 1e-4 && m && m.sid != null) {
    const b = k.socketBasis(m.sid, 'weapon_tip', _v0, _v1);
    dx = b.dir.x;
    dy = b.dir.z;
    len = Math.hypot(dx, dy);
  }
  if (len > 1e-4) {
    outXRef.x = dx / len;
    outXRef.z = dy / len;
  } else {
    outXRef.x = 1;
    outXRef.z = 0;
  }
  return outXRef;
}

/**
 * Analytically populates a pooled ribbon trail along an arched parabolic curve
 * from (x0, y0, z0) to (x1, y1, z1) with lateral curve bow. 100% scrubbable.
 */
function populateCurvedArcTrail(trail, x0, y0, z0, x1, y1, z1, archY, bowX, bowZ, uStart, uEnd, width, camPos, steps) {
  if (!trail) return;
  if (uEnd <= uStart + 0.01) {
    trail.setVisible(false);
    return;
  }
  for (let i = 0; i <= steps; i += 1) {
    const frac = i / steps;
    const u = lerp(uStart, uEnd, frac);
    const arc = Math.sin(u * PI);
    _v3.set(
      lerp(x0, x1, u) + bowX * arc,
      lerp(y0, y1, u) + archY * arc,
      lerp(z0, z1, u) + bowZ * arc,
    );
    if (i === 0) trail.reset(_v3);
    else trail.push(_v3, camPos, width * (0.35 + 0.65 * Math.sin(frac * PI)));
  }
}

// ===========================================================================
// CV Pickup Pipeline Manager (Persistent Hovering Gold-Trimmed Dossiers)
// Max 6 live CVs per Recruiter, r = 50 px, ms = 12000 ms, take / deny / expire
// ===========================================================================
function spawnCvTakeRibbon(k, sid, fromX, fromY, fromZ, staggerDelay) {
  if (!k.vfxPool) return;
  const delay = staggerDelay > 0 ? staggerDelay : 0;
  const travelDur = 0.24;
  const dur = delay + travelDur + 0.24;

  let tx = fromX;
  let ty = 0.92;
  let tz = fromZ;
  if (sid != null && k.ent(sid)) {
    k.socketPos(sid, 'chest', _v0);
    tx = _v0.x;
    ty = Math.max(0.65, _v0.y);
    tz = _v0.z;
  }

  const dx = tx - fromX;
  const dz = tz - fromZ;
  const dist = Math.hypot(dx, dz);
  const sideX = dist > 1e-4 ? -dz / dist : 1;
  const sideZ = dist > 1e-4 ? dx / dist : 0;
  const bowSign = ((Math.round((fromX + fromZ) * 10) & 1) ? 1 : -1);
  const bowMag = Math.min(0.75, Math.max(0.18, dist * 0.18)) * bowSign;

  k.spawnEffect({
    dur,
    buildupEnd: delay + 0.02,
    telegraphEnd: delay + 0.02,
    holdStart: delay,
    holdEnd: delay + 0.02,
    climaxEnd: delay + travelDur + 0.08,
    sustainEnd: delay + travelDur + 0.14,
    hdrPeak: 2.3,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.fx = fromX;
      d.fy = Math.max(0.28, fromY);
      d.fz = fromZ;
      d.tx = tx;
      d.ty = ty;
      d.tz = tz;
      d.bowX = sideX * bowMag;
      d.bowZ = sideZ * bowMag;
      d.delay = delay;
      d.travelDur = travelDur;
      d.arrived = false;

      // Glowing magenta-gold vacuum ribbon trail snapping to Recruiter's chest
      d.trail = ctx.trail({
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.cv.gold,
        scrollSpeed: 5.5,
        hdrBoost: 2.1,
        additive: true,
      });

      // Flying golden-trimmed CV page + chest heal/CDR chime glint
      d.page = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 2,
        life: dur,
        hdr: 1.5,
      });

      d.chime = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: PAL.cv.heal,
        secondary: PAL.cv.gold,
        core: PAL.q.core,
        spinDir: 2.2,
        additive: true,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'chest', _v0);
        d.tx = _v0.x;
        d.ty = Math.max(0.65, _v0.y);
        d.tz = _v0.z;
      }

      const localT = t - d.delay;
      const u = clamp01(localT / d.travelDur);
      const easeU = easeInQuad(u);
      const arriveT = d.delay + d.travelDur;

      if (dt > 0 && !d.arrived && t >= arriveT) {
        d.arrived = true;
        if (d.sid != null) {
          k.pulseRim(d.sid, PAL.cv.hexGold, 1.0, 0.20);
        }
        k.lightWorld(d.tx, d.ty + 0.15, d.tz, PAL.cv.hexGold, 5.5, 0.18);
      }

      if (d.trail) {
        if (localT >= 0 && t < arriveT + 0.16) {
          const tailFade = 1.0 - smoothstep(arriveT, arriveT + 0.16, t);
          const uTail = Math.max(0, easeU - 0.55);
          populateCurvedArcTrail(
            d.trail,
            d.fx,
            d.fy,
            d.fz,
            d.tx,
            d.ty,
            d.tz,
            0.55,
            d.bowX,
            d.bowZ,
            uTail,
            easeU,
            0.16 * tailFade,
            ctx.cameraPos,
            k.lite ? 8 : 12,
          );
          d.trail.setOpacity(tailFade * 0.95).setTime(t);
        } else {
          d.trail.setVisible(false);
        }
      }

      if (d.page) {
        if (localT >= 0 && u < 1.0) {
          const arc = Math.sin(easeU * PI);
          const px = lerp(d.fx, d.tx, easeU) + d.bowX * arc;
          const py = lerp(d.fy, d.ty, easeU) + 0.55 * arc;
          const pz = lerp(d.fz, d.tz, easeU) + d.bowZ * arc;
          const sc = 1.0 - 0.55 * easeInCubic(u);
          d.page.setInstance(0, px, py, pz, t * 9.0, t * 6.5, t * 5.0, 0.26 * sc, 0.025 * sc, 0.34 * sc, PAL.cv.hexPaper, 1.25);
          d.page.setInstance(1, px, py + 0.02, pz, t * 9.0, t * 6.5, t * 5.0, 0.22 * sc, 0.03 * sc, 0.08 * sc, PAL.cv.hexGold, 1.85);
        } else {
          d.page.setInstance(0, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexPaper, 0);
          d.page.setInstance(1, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexGold, 0);
        }
      }

      if (d.chime) {
        const chEnv = pulseEnvelope(t, arriveT - 0.01, arriveT + 0.03, arriveT + 0.09, dur);
        if (chEnv > 0.01) {
          const chS = lerp(0.32, 1.05, easeOutExpo(remap(t, arriveT, dur)));
          d.chime
            .setVisible(true)
            .setPos(d.tx, d.ty, d.tz)
            .setRot(-HALF_PI, 0, t * 4.5)
            .setScale(chS, chS, 1)
            .setOpacity(chEnv * 0.92)
            .setTime(t * 2.2);
        } else {
          d.chime.setVisible(false);
        }
      }
    },
  });
}

function spawnCvDenyShred(k, wx, wz) {
  if (!k.vfxPool) return;
  k.lightWorld(wx, 0.45, wz, PAL.cv.hexDenyRed, 4.5, 0.16);
  k.spawnEffect({
    dur: 0.48,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.22,
    hdrPeak: 1.4,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      // Grey-red shredded resume paper scraps at enemy feet
      ctx.burstInstanced('box', {
        origin: setOrig(wx, 0.14, wz),
        spreadRadius: 0.22,
        count: k.lite ? 7 : 12,
        life: 0.46,
        drag: 3.1,
        gravity: 4.8,
        floorClamp: true,
        speedMin: 1.4,
        speedMax: 3.8,
        upMin: 1.0,
        upMax: 2.6,
        scaleMin: 0.10,
        scaleMax: 0.18,
        aspectX: 1.5,
        aspectY: 0.12,
        aspectZ: 0.55,
        colorA: PAL.cv.denyAsh,
        colorB: PAL.cv.denyRed,
        hdr: 0.95,
      });

      // Sharp stomp-deny crimson X flash on floor
      d.denyMark = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.cv.denyRed,
        secondary: PAL.cv.denyAsh,
        core: PAL.cv.denyRed,
        spinDir: 0.0,
        additive: false,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.denyMark) {
        const op = pulseEnvelope(t, 0.0, 0.02, 0.10, 0.34);
        const sc = lerp(0.55, 1.05, easeOutExpo(remap(t, 0.0, 0.16)));
        d.denyMark
          .setVisible(op > 0.01)
          .setPos(d.wx, 0.055, d.wz)
          .setRot(-HALF_PI, 0, 0.785)
          .setScale(sc, sc, 1)
          .setOpacity(op * 0.85)
          .setTime(t);
      }
    },
  });
}

function getOrCreateCvManager(k, sid) {
  const key = sid != null ? sid : '__recruiter__';
  let mgr = cvManagers.get(key);
  if (mgr && mgr.handle && mgr.handle.isAlive()) return mgr;

  const slots = new Array(MAX_CVS);
  for (let i = 0; i < MAX_CVS; i += 1) {
    slots[i] = {
      active: false,
      oid: null,
      xSim: 0,
      ySim: 0,
      wx: 0,
      wz: 0,
      bornT: 0,
      ttl: CV_LIFE_SEC,
      ejectUp: false,
      liftUntilT: 0,
      liftDirX: 0,
      liftDirZ: 1,
      phase: i * 1.047,
    };
  }

  mgr = {
    sid,
    key,
    clock: 0,
    slots,
    handle: null,
    newestIdx: -1,
  };

  const ringTickCount = k.lite ? 4 : 6;
  const totalRingTicks = MAX_CVS * ringTickCount;

  const handle = k.spawnEffect({
    dur: 3600, // persistent manager while CVs are active; auto-stops when all CVs expire
    buildupEnd: 0.05,
    telegraphEnd: 0.05,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.12,
    sustainEnd: 3599,
    hdrPeak: 1.8,
    onInit(ctx) {
      const d = ctx.data;
      d.ringTickCount = ringTickCount;
      // 6 hovering resume sheets (0..5) + 6 golden header foil bars (6..11)
      d.pages = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: MAX_CVS * 2,
        life: 3600,
        hdr: 1.4,
      });
      // Exact 50px (0.50m) perimeter pickup ticks for all 6 CVs in 1 draw call
      d.rings = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: totalRingTicks,
        life: 3600,
        hdr: 1.4,
      });
      // Soft glowing pickup beacons
      d.beacons = ctx.swarmInstanced('glint', {
        mode: 'custom',
        count: MAX_CVS,
        life: 3600,
        hdr: 1.5,
      });
      // Depth-softened DEPTH_FADE_GLSL pickup halo on newest CV (zero dome pool starvation)
      d.haloDome = ctx.mesh('dome', 'domeHalf', {
        base: PAL.q.dark,
        rim: PAL.q.mid,
        hot: PAL.cv.gold,
        fresnelPower: 2.6,
        contactWidth: 0.45,
        hdrBoost: 1.35,
        additive: false,
      });
    },
    onUpdate(t, dt, _beats, ctx) {
      mgr.clock = t;
      const d = ctx.data;
      const ownerEnt = sid != null ? k.ent(sid) : null;
      const ownerTeam = ownerEnt ? ownerEnt.team : null;
      const ownerAlive = !!(ownerEnt && !ownerEnt.dead && fin(ownerEnt.x, ownerEnt.y));
      let liveCount = 0;
      let focusIdx = -1;
      let newestBorn = -1;

      for (let i = 0; i < MAX_CVS; i += 1) {
        const cv = slots[i];
        if (!cv.active) {
          if (d.pages) {
            d.pages.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexPaper, 0);
            d.pages.setInstance(MAX_CVS + i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexGold, 0);
          }
          if (d.beacons) {
            d.beacons.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexGold, 0);
          }
          if (d.rings) {
            const base = i * d.ringTickCount;
            for (let j = 0; j < d.ringTickCount; j += 1) {
              d.rings.setInstance(base + j, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexMid, 0);
            }
          }
          continue;
        }

        const age = t - cv.bornT;
        if (age >= cv.ttl) {
          cv.active = false;
          cv.oid = null;
          continue;
        }

        // Live walk-over pickup / deny detection (only during live ticking, never during scrub)
        if (dt > 0 && age > 0.22) {
          if (ownerEnt && ownerEnt.dead) {
            cv.active = false;
            cv.oid = null;
            continue;
          }
          if (ownerAlive && Math.hypot(ownerEnt.x - cv.xSim, ownerEnt.y - cv.ySim) <= CV_PICKUP_REACH_PX) {
            cv.active = false;
            cv.oid = null;
            spawnCvTakeRibbon(k, sid, cv.wx, 0.30, cv.wz, 0);
            continue;
          }
          if (ownerTeam && seenEnemies.size > 0) {
            let denied = false;
            for (const eid of seenEnemies) {
              const e = k.ent(eid);
              if (!e || e.dead || !e.champ || e.team === ownerTeam || !fin(e.x, e.y)) continue;
              if (Math.hypot(e.x - cv.xSim, e.y - cv.ySim) <= CV_PICKUP_REACH_PX) {
                cv.active = false;
                cv.oid = null;
                spawnCvDenyShred(k, cv.wx, cv.wz);
                denied = true;
                break;
              }
            }
            if (denied) continue;
          }
        }

        liveCount += 1;
        if (cv.bornT >= newestBorn) {
          newestBorn = cv.bornT;
          focusIdx = i;
        }

        // Smooth 0.9m upward spinning eject -> hovering at y = 0.28m, or R-lift (+0.6m)
        const fadeOut = 1.0 - smoothstep(Math.max(0.1, cv.ttl - 0.55), cv.ttl, age);
        const popIn = easeOutBack(clamp01(age / 0.16));
        let hoverY = 0.28 + Math.sin(t * 3.4 + cv.phase) * 0.05;
        let spinY = t * 1.9 + cv.phase;
        let pitchX = 0.22 * Math.sin(t * 2.5 + cv.phase);
        let rollZ = 0.16 * Math.cos(t * 2.1 + cv.phase);

        if (cv.ejectUp && age < 0.34) {
          const eu = clamp01(age / 0.34);
          hoverY = lerp(0.55, 0.28, eu) + Math.sin(eu * PI) * 0.90;
          spinY += (1.0 - eu) * 14.0;
          pitchX += (1.0 - eu) * 5.2;
        }

        if (t < cv.liftUntilT) {
          const lu = clamp01(1.0 - (cv.liftUntilT - t) / 0.11);
          hoverY += easeOutCubic(lu) * 0.60;
          pitchX = 0.55 * lu;
          spinY = Math.atan2(cv.liftDirX, cv.liftDirZ);
        }

        const sc = fadeOut * Math.min(1.0, popIn);
        if (d.pages) {
          // Crisp cream-rose resume page
          d.pages.setInstance(
            i,
            cv.wx,
            hoverY,
            cv.wz,
            pitchX,
            spinY,
            rollZ,
            0.28 * sc,
            0.024 * sc,
            0.36 * sc,
            PAL.cv.hexPaper,
            1.02,
          );
          // Gold header foil trim bar (selective bloom accent)
          d.pages.setInstance(
            MAX_CVS + i,
            cv.wx,
            hoverY + 0.022 * sc,
            cv.wz,
            pitchX,
            spinY,
            rollZ,
            0.25 * sc,
            0.028 * sc,
            0.08 * sc,
            PAL.cv.hexGold,
            1.45,
          );
        }

        if (d.beacons) {
          const pulse = 0.75 + 0.25 * Math.sin(t * 5.2 + cv.phase);
          d.beacons.setInstance(
            i,
            cv.wx,
            hoverY + 0.04,
            cv.wz,
            0,
            0,
            0,
            0.26 * sc * pulse,
            0.26 * sc * pulse,
            0.26 * sc * pulse,
            PAL.cv.hexGold,
            1.35,
          );
        }

        // Exact r = 50px (0.50m) ground perimeter ring ticks
        if (d.rings) {
          const base = i * d.ringTickCount;
          const rCur = CV_RADIUS_W * (0.94 + 0.06 * Math.sin(t * 4.0 + cv.phase));
          for (let j = 0; j < d.ringTickCount; j += 1) {
            const ang = (j / d.ringTickCount) * TWO_PI + t * 0.9 + cv.phase;
            const tx = cv.wx + Math.cos(ang) * rCur;
            const tz = cv.wz + Math.sin(ang) * rCur;
            const isGold = (j & 1) === 0;
            d.rings.setInstance(
              base + j,
              tx,
              0.055,
              tz,
              HALF_PI,
              -ang,
              0,
              0.09 * sc,
              0.24 * sc,
              0.06 * sc,
              isGold ? PAL.cv.hexGold : PAL.q.hexMid,
              isGold ? 1.35 : 0.95,
            );
          }
        }
      }

      if (d.haloDome) {
        if (focusIdx >= 0) {
          const fc = slots[focusIdx];
          const fAge = t - fc.bornT;
          const fFade = 1.0 - smoothstep(Math.max(0.1, fc.ttl - 0.55), fc.ttl, fAge);
          d.haloDome
            .setVisible(fFade > 0.01)
            .setPos(fc.wx, 0.02, fc.wz)
            .setScale(CV_RADIUS_W, 0.16, CV_RADIUS_W)
            .setOpacity(fFade * 0.62)
            .setDissolve(1.0 - fFade)
            .setTime(t);
        } else {
          d.haloDome.setVisible(false);
        }
      }

      if (liveCount === 0 && t > 0.35 && dt > 0) {
        handle.stop();
      }
    },
    onDispose() {
      if (cvManagers.get(key) === mgr) cvManagers.delete(key);
    },
  });

  mgr.handle = handle;
  cvManagers.set(key, mgr);
  trimMap(cvManagers);
  return mgr;
}

function addCvDossier(k, sid, xSim, ySim, oidOpt, msOpt, ejectUp) {
  if (!k.vfxPool || !fin(xSim, ySim)) return;
  const mgr = getOrCreateCvManager(k, sid);
  const nowT = mgr.clock;
  const ttl = Math.max(0.8, (fin(msOpt) && msOpt > 0 ? msOpt : 12000) * 0.001);

  // Deduplicate if server 'obj' arrives right after skill-side spawn
  for (let i = 0; i < MAX_CVS; i += 1) {
    const s = mgr.slots[i];
    if (!s.active) continue;
    if (oidOpt && s.oid === oidOpt) {
      s.bornT = nowT;
      s.ttl = ttl;
      return;
    }
    if (oidOpt && !s.oid && Math.abs(nowT - s.bornT) < 0.25 && Math.hypot(s.xSim - xSim, s.ySim - ySim) < 65) {
      s.oid = oidOpt;
      s.xSim = xSim;
      s.ySim = ySim;
      s.wx = xSim * S;
      s.wz = ySim * S;
      return;
    }
  }

  // Find free slot or evict oldest (FIFO cap = 6 per Cv.js)
  let pick = -1;
  let oldestT = 1e9;
  for (let i = 0; i < MAX_CVS; i += 1) {
    if (!mgr.slots[i].active) {
      pick = i;
      break;
    }
    if (mgr.slots[i].bornT < oldestT) {
      oldestT = mgr.slots[i].bornT;
      pick = i;
    }
  }
  if (pick < 0) pick = 0;

  const slot = mgr.slots[pick];
  slot.active = true;
  slot.oid = oidOpt || null;
  slot.xSim = xSim;
  slot.ySim = ySim;
  slot.wx = xSim * S;
  slot.wz = ySim * S;
  slot.bornT = nowT;
  slot.ttl = ttl;
  slot.ejectUp = !!ejectUp;
  slot.liftUntilT = 0;
  mgr.newestIdx = pick;
}

function handleCvEvent(k, m) {
  if (!m) return false;
  if (m.k === 'obj' && m.kind === 'cv' && fin(m.x, m.y)) {
    addCvDossier(k, m.sid, m.x, m.y, m.oid || null, m.ms, false);
    return true;
  }
  if (m.k === 'objEnd' && m.oid && String(m.oid).startsWith('cv_')) {
    for (const mgr of cvManagers.values()) {
      for (let i = 0; i < MAX_CVS; i += 1) {
        const s = mgr.slots[i];
        if (!s.active || s.oid !== m.oid) continue;
        s.active = false;
        s.oid = null;
        if (m.by === 'take') {
          spawnCvTakeRibbon(k, m.id != null ? m.id : mgr.sid, s.wx, 0.30, s.wz, 0);
        } else if (m.by === 'deny') {
          spawnCvDenyShred(k, s.wx, s.wz);
        }
        return true;
      }
    }
    // Fallback if objEnd arrives for an untracked CV
    if (m.by === 'deny' && m.id != null) {
      k.socketPos(m.id, 'feet', _v0);
      spawnCvDenyShred(k, _v0.x, _v0.z);
      return true;
    }
    return false;
  }
  return false;
}

// ===========================================================================
// 1. AA — Basic Attack (Melee 125 px) | Topology: Angular Cone
// Razor magenta business-card flick-slash + 5 fluttering mini resume scraps
// ===========================================================================
const atk = {
  upgraded: true,
  topology: 'Angular Cone',

  fire(k, a, fromPos, toPos) {
    const sid = a && a.f;
    if (a && a.t != null) trackEnemy(a.t);

    const parity = ((atkParity.get(sid) || 0) + 1) & 1;
    if (sid != null) {
      atkParity.set(sid, parity);
      trimMap(atkParity);
    }

    k.socketPos(sid, 'hand_r', _v0);
    k.socketPos(sid, 'weapon_tip', _v1);
    const fx = fin(_v1.x) && (_v1.x !== 0 || _v1.z !== 0) ? _v1.x : fromPos.x;
    const fy = fin(_v1.y) && _v1.y > 0.1 ? _v1.y : Math.max(0.72, fromPos.y);
    const fz = fin(_v1.z) && (_v1.x !== 0 || _v1.z !== 0) ? _v1.z : fromPos.z;
    const hx = fin(_v0.x) && (_v0.x !== 0 || _v0.z !== 0) ? _v0.x : fx;
    const hy = fin(_v0.y) && _v0.y > 0.1 ? _v0.y : fy;
    const hz = fin(_v0.z) && (_v0.x !== 0 || _v0.z !== 0) ? _v0.z : fz;

    const tx = toPos.x;
    const ty = Math.max(0.55, toPos.y);
    const tz = toPos.z;
    const dx = tx - fx;
    const dz = tz - fz;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 1;
    const dirZ = dist > 1e-4 ? dz / dist : 0;
    const rightX = -dirZ;
    const rightZ = dirX;
    const yawZ = Math.atan2(dirX, dirZ);
    const yawX = Math.atan2(dirZ, dirX);
    const reach = Math.min(1.30, Math.max(0.95, dist > 0.1 ? dist : 1.25));
    const slashSign = parity ? 1 : -1;

    // Beat 1 anticipation (0-35ms): wrist snap + corporate-magenta rim pulse
    k.recoil(sid, 'atk', 0.38);
    k.pulseRim(sid, PAL.aa.hexMid, 0.9, 0.12);

    const mx = fx + dirX * reach * 0.45;
    const my = lerp(fy, ty, 0.52);
    const mz = fz + dirZ * reach * 0.45;

    k.spawnEffect({
      dur: 0.36,
      buildupEnd: 0.035,
      telegraphEnd: 0.035,
      holdStart: 0.020,
      holdEnd: 0.035, // 35ms wrist snap
      climaxEnd: 0.135,
      sustainEnd: 0.25,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        // Sharp rectangular business-card glint at weapon_tip during 0-35ms windup
        d.card = ctx.mesh('solid', 'box', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          fresnelPower: 1.6,
          hdrBoost: PAL.aa.hdr,
          additive: true,
        });
        // Dark wine Angular Cone contrast backing (normal blend = crisp with bloom OFF)
        d.cone = ctx.mesh('solid', 'coneWedge', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          fresnelPower: 2.5,
          hdrBoost: 1.0,
          additive: false,
          depthWrite: false,
        });
        // Sleek 85-deg corporate-crimson business-card flick-slash ribbon
        d.arc = ctx.mesh('ribbon', 'arcRibbon', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          scrollSpeed: 6.2 * slashSign,
          hdrBoost: PAL.aa.hdr,
          additive: true,
        });
        // Paper-cut leading edge ribbon trail (desktop)
        d.edgeTrail = k.lite ? null : ctx.trail({
          outer: PAL.aa.dark,
          mid: PAL.aa.mid,
          hot: PAL.aa.core,
          scrollSpeed: 7.5,
          hdrBoost: PAL.aa.hdr,
          additive: true,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const windU = clamp01(t / 0.035);
        const sweepU = easeOutExpo(remap(t, 0.035, 0.135));
        const erode = smoothstep(0.24, 0.36, t);
        const fadeOut = 1.0 - erode;

        // Beat 1: Rectangular business-card corner glint at weapon_tip
        if (d.card) {
          const cOp = pulseEnvelope(t, 0.0, 0.018, 0.035, 0.095);
          d.card
            .setVisible(cOp > 0.01)
            .setPos(lerp(hx, fx, windU), lerp(hy, fy, windU), lerp(hz, fz, windU))
            .setRot(0.35 * slashSign, yawZ + windU * 0.9 * slashSign, 0.45 * slashSign)
            .setScale(0.24 * (0.7 + 0.5 * windU), 0.025, 0.15 * (0.7 + 0.5 * windU))
            .setOpacity(cOp)
            .setHdr(lerp(1.2, PAL.aa.hdr, beats.climax))
            .setTime(t);
        }

        // Beat 2-4: Angular Cone dark contrast backing
        if (d.cone) {
          const coneOp = pulseEnvelope(t, 0.032, 0.055, 0.13, 0.32) * 0.78;
          const sc = reach * (0.62 + 0.44 * sweepU);
          d.cone
            .setVisible(coneOp > 0.01)
            .setPos(fx, my - 0.08, fz)
            .setRot(0.10 * slashSign, yawZ, DEG42 * 0.48 * slashSign)
            .setScale(sc * 0.92, 0.46, sc)
            .setOpacity(coneOp)
            .setDissolve(erode)
            .setTime(t);
        }

        // Beat 2-4: Razor 85-degree diagonal corporate-crimson arc ribbon
        if (d.arc) {
          const arcOp = pulseEnvelope(t, 0.035, 0.052, 0.135, 0.36) * fadeOut;
          const rotSweep = -yawX - 1.75 + sweepU * 1.48 * slashSign;
          const arcS = reach * (0.66 + 0.34 * sweepU);
          d.arc
            .setVisible(arcOp > 0.01)
            .setPos(mx, my + 0.04, mz)
            .setRot(DEG42 * slashSign, rotSweep, 0.32 * slashSign)
            .setScale(arcS, 0.58, arcS)
            .setOpacity(arcOp)
            .setDissolve(erode)
            .setHdr(lerp(1.35, PAL.aa.hdr, beats.climax))
            .setTime(t);
        }

        // Analytical scrubbable paper-cut leading-edge trail
        if (d.edgeTrail) {
          if (t >= 0.035 && t < 0.28) {
            const uEnd = sweepU;
            const uStart = Math.max(0, uEnd - 0.65);
            const steps = 8;
            for (let i = 0; i <= steps; i += 1) {
              const frac = i / steps;
              const u = lerp(uStart, uEnd, frac);
              const ang = (-0.74 + u * 1.48) * slashSign; // ~85 deg sweep
              const ca = Math.cos(ang);
              const sa = Math.sin(ang);
              const r = reach * (0.88 + 0.14 * Math.sin(u * PI));
              _v2.set(
                fx + (dirX * ca + rightX * sa) * r,
                my + (u - 0.5) * 0.56 * slashSign,
                fz + (dirZ * ca + rightZ * sa) * r,
              );
              if (i === 0) d.edgeTrail.reset(_v2);
              else d.edgeTrail.push(_v2, ctx.cameraPos, 0.15 * Math.sin(frac * PI));
            }
            d.edgeTrail.setOpacity((1.0 - smoothstep(0.135, 0.28, t)) * 0.92).setTime(t);
          } else {
            d.edgeTrail.setVisible(false);
          }
        }
      },
    });
  },

  hit(k, a, hitPos) {
    const hx = hitPos.x;
    const hy = Math.max(0.55, hitPos.y);
    const hz = hitPos.z;
    if (a && a.t != null) {
      trackEnemy(a.t);
      k.pulseRim(a.t, PAL.aa.hexMid, 0.95, 0.14);
    }
    k.lightWorld(hx, hy + 0.25, hz, PAL.aa.hexMid, 6.0, 0.14);

    k.spawnEffect({
      dur: 0.34,
      buildupEnd: 0.015,
      telegraphEnd: 0.015,
      holdStart: 0.0,
      holdEnd: 0.015,
      climaxEnd: 0.095,
      sustainEnd: 0.18,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;
        // Crisp magenta glint cross at target chest
        d.cross = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.aa.mid,
          secondary: PAL.aa.dark,
          core: PAL.aa.core,
          spinDir: 0.0,
          additive: true,
        });
        // 5 fluttering miniature resume-paper scraps tumbling via ctx.rng()
        ctx.burstInstanced('box', {
          origin: setOrig(hx, hy, hz),
          spreadRadius: 0.18,
          count: 5,
          delay: 0.0,
          life: 0.33,
          drag: 3.4,
          gravity: 2.6,
          floorClamp: true,
          speedMin: 1.2,
          speedMax: 3.2,
          upMin: 0.8,
          upMax: 2.1,
          scaleMin: 0.10,
          scaleMax: 0.16,
          aspectX: 1.15,
          aspectY: 0.08,
          aspectZ: 1.45,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: 1.45,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        if (d.cross) {
          const op = pulseEnvelope(t, 0.0, 0.015, 0.06, 0.20);
          const sc = lerp(0.35, 0.92, easeOutExpo(remap(t, 0.0, 0.11)));
          d.cross.mesh.position.set(hx, hy, hz);
          d.cross.mesh.lookAt(ctx.cameraPos);
          d.cross.mesh.rotateZ(0.785);
          d.cross.setScale(sc, sc, 1);
          d.cross.setOpacity(op * (0.9 + 0.4 * beats.climax));
          d.cross.setTime(t * 2.0);
        }
      },
    });
  },
};

// ===========================================================================
// 2. Q — Cold Call (`projectile` + CV) | Topology: Stepped Fractal Arcs
// 24fps phone-ring oscilloscope waveform bolt + spinning CV drop on champ hit
// ===========================================================================
function spawnQColdCallHit(k, m, wx, wy, wz, victimEnt) {
  if (!k.vfxPool) return;
  const sid = m && m.sid;
  const isChamp = !!(
    (victimEnt && victimEnt.champ) ||
    (m && m.isChamp)
  );
  const casterEnt = sid != null ? k.ent(sid) : null;
  const isEnemyChamp = isChamp && (!casterEnt || !victimEnt || victimEnt.team !== casterEnt.team);

  k.bloomPulse(0.42, 0.12);
  k.lightWorld(wx, wy + 0.3, wz, PAL.q.hexMid, 10.0, 0.22);
  if (victimEnt && victimEnt.id != null) {
    k.pulseRim(victimEnt.id, PAL.q.hexMid, 1.3, 0.24);
  }

  // On enemy champion hit, eject spinning golden-trimmed CV page 0.9m upward (2000ms victimGapMs)
  if (isEnemyChamp) {
    const vid = (victimEnt && victimEnt.id != null) ? victimEnt.id : (m && m.id != null ? m.id : 'champ');
    const gapKey = String(sid || '') + ':' + String(vid);
    const nowMs = Date.now();
    const prevMs = cvVictimStamp.get(gapKey) || -1e9;
    if (nowMs - prevMs >= CV_VICTIM_GAP_MS) {
      cvVictimStamp.set(gapKey, nowMs);
      trimMap(cvVictimStamp);
      const xSim = victimEnt && fin(victimEnt.x) ? victimEnt.x : wx / S;
      const ySim = victimEnt && fin(victimEnt.y) ? victimEnt.y : wz / S;
      addCvDossier(k, sid, xSim, ySim, null, 12000, true);
    }
  }

  const eqCount = k.lite ? 8 : 14;
  k.spawnEffect({
    dur: 0.42,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.12,
    sustainEnd: 0.24,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wy = Math.max(0.55, wy);
      d.wz = wz;
      d.baseSeed = (ctx.rng() * 9999) | 0;
      d.eqCount = eqCount;

      // Quantized 24fps acoustic ring-arc snapping across target chest
      d.ringSigil = ctx.mesh('sigil', 'plane', {
        style: 3, // oscilloscope waveform ring
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.0,
        additive: true,
      });

      // Stepped 24fps fractal acoustic arc snapping around target
      d.arcA = ctx.lightning({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 6.5,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });
      d.arcB = k.lite ? null : ctx.lightning({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: -6.0,
        hdrBoost: 2.1,
        additive: true,
      });

      // Fading vertical equalizer soundwave bars
      d.eqBars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: eqCount,
        life: 0.42,
        hdr: 1.85,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const step24 = Math.floor(t * 24);
      const stepSeed = d.baseSeed + step24;
      const fade = 1.0 - beats.aftermath;

      if (d.ringSigil) {
        const sc = lerp(0.45, 1.45, easeOutExpo(remap(t, 0.0, 0.14)));
        const op = pulseEnvelope(t, 0.0, 0.02, 0.10, 0.34);
        d.ringSigil.mesh.position.set(d.wx, d.wy, d.wz);
        d.ringSigil.mesh.lookAt(ctx.cameraPos);
        d.ringSigil.setScale(sc, sc, 1);
        d.ringSigil.setOpacity(op * (0.95 + 0.35 * beats.climax));
        d.ringSigil.setTime(step24 / 24);
      }

      const arcR = lerp(0.35, 0.92, easeOutCubic(remap(t, 0.0, 0.16)));
      const arcOp = pulseEnvelope(t, 0.0, 0.02, 0.11, 0.32);
      if (d.arcA) {
        if (arcOp > 0.01) {
          const a0 = hash01(stepSeed, 1) * TWO_PI;
          const a1 = a0 + 2.35;
          _v0.set(d.wx + Math.cos(a0) * arcR, d.wy - 0.18, d.wz + Math.sin(a0) * arcR);
          _v1.set(d.wx + Math.cos(a1) * arcR, d.wy + 0.24, d.wz + Math.sin(a1) * arcR);
          d.arcA
            .update(_v0, _v1, setLOpts(stepSeed + 7, 0.24, 0.14 * arcOp, 0.08 * arcOp, 0.26))
            .setOpacity(arcOp)
            .setHdr(lerp(1.5, PAL.q.hdr, beats.climax))
            .setTime(t);
        } else {
          d.arcA.setVisible(false);
        }
      }
      if (d.arcB) {
        if (arcOp > 0.01) {
          const a0 = hash01(stepSeed, 2) * TWO_PI + PI;
          const a1 = a0 - 2.1;
          _v0.set(d.wx + Math.cos(a0) * arcR * 0.85, d.wy + 0.15, d.wz + Math.sin(a0) * arcR * 0.85);
          _v1.set(d.wx + Math.cos(a1) * arcR * 0.85, d.wy - 0.16, d.wz + Math.sin(a1) * arcR * 0.85);
          d.arcB
            .update(_v0, _v1, setLOpts(stepSeed + 23, 0.20, 0.11 * arcOp, 0.06 * arcOp, -0.18))
            .setOpacity(arcOp * 0.88)
            .setHdr(2.0)
            .setTime(t);
        } else {
          d.arcB.setVisible(false);
        }
      }

      if (d.eqBars) {
        const spread = lerp(0.28, 1.05, easeOutQuad(remap(t, 0.0, 0.26)));
        for (let i = 0; i < d.eqCount; i += 1) {
          const ang = (i / d.eqCount) * TWO_PI;
          const hNoise = 0.4 + 0.6 * hash01(stepSeed, i + 10);
          const barH = (0.14 + 0.48 * hNoise) * fade;
          const px = d.wx + Math.cos(ang) * spread;
          const pz = d.wz + Math.sin(ang) * spread;
          const isHot = (i % 3 === 0) && t < 0.16;
          d.eqBars.setInstance(
            i,
            px,
            0.06 + barH * 0.5,
            pz,
            0,
            -ang,
            0,
            0.055 * fade,
            barH,
            0.055 * fade,
            isHot ? PAL.q.hexCore : PAL.q.hexMid,
            isHot ? PAL.q.hdr : 1.1,
          );
        }
      }
    },
  });
}

function fireQColdCall(k, m) {
  const sid = m && m.sid;
  if (sid != null) {
    const prev = activeQBolts.get(sid);
    if (prev && prev.handle && prev.handle.isAlive()) prev.handle.stop();
    activeQBolts.delete(sid);
  }

  const me = k.me(m);
  const oxSim = fin(m && m.x) ? m.x : me.x;
  const oySim = fin(m && m.y) ? m.y : me.y;
  const dir = resolveAimDir(k, m, _v2);
  const dx = dir.x;
  const dz = dir.z;
  const perpX = -dz;
  const perpZ = dx;
  const aimAng = Math.atan2(dz, dx);
  const yawZ = Math.atan2(dx, dz);

  const rangeSim = fin(m && m.range) && m.range > 0 ? m.range : 720;
  const speedSim = fin(m && m.speed) && m.speed > 0 ? m.speed : 1900;
  const widthSim = fin(m && m.width) && m.width > 0 ? m.width : 56;
  const rangeW = rangeSim * S;
  const widthW = widthSim * S;
  const holdEnd = 0.045; // 45ms dial-tone snap
  const flightDur = Math.max(0.08, rangeSim / speedSim); // ~0.379s
  const sustainEnd = holdEnd + flightDur;
  const dur = sustainEnd + 0.28; // 280ms equalizer fade aftermath

  // Beat 1 anticipation: earpiece tap + weapon_tip flick
  k.recoil(sid, 'q', 0.40);
  k.pulseRim(sid, PAL.q.hexMid, 1.1, 0.20);

  // Beat 2 authoritative 720x56px corridor telegraph via telegraph.js
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: oxSim,
      y: oySim,
      mode: 2,
      a: rangeW,
      b: widthW * 0.5,
      rot: -aimAng,
      color: PAL.q.hexMid,
      delay: 0.075,
      ext: rangeW * 1.05,
    });
  }

  k.socketPos(sid, 'weapon_tip', _v0);
  k.socketPos(sid, 'head', _v1);
  const startX = fin(m && m.x) ? oxSim * S : _v0.x;
  const startY = fin(_v0.y) && _v0.y > 0.2 ? _v0.y : 0.86;
  const startZ = fin(m && m.y) ? oySim * S : _v0.z;
  const headX = fin(_v1.x) && (_v1.x !== 0 || _v1.z !== 0) ? _v1.x : startX;
  const headY = fin(_v1.y) && _v1.y > 0.4 ? _v1.y : 1.48;
  const headZ = fin(_v1.z) && (_v1.x !== 0 || _v1.z !== 0) ? _v1.z : startZ;

  const eqCount = k.lite ? 10 : 18;
  const boltRec = { handle: null, hitAt: -1, hitX: 0, hitZ: 0 };

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.030,
    telegraphEnd: 0.075,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: holdEnd + 0.07,
    sustainEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.baseSeed = (ctx.rng() * 9999) | 0;
      d.launchFired = false;
      d.eqCount = eqCount;

      // Beat 1: Corporate earpiece ring ping on head socket
      d.earPing = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 2.5,
        additive: true,
      });

      // Beat 1-3: Concentric dial-tone compression ring at weapon_tip
      d.muzzleRing = ctx.mesh('ribbon', 'muzzleRing', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 7.0,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });

      // Beat 4: Quantized 24fps phone-ring oscilloscope waveform bolt (framed inside 56px width)
      d.waveCore = ctx.lightning({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 8.5,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });
      // Dark wine outer waveform envelope (keeps crisp silhouette with bloom OFF)
      d.waveDark = k.lite ? null : ctx.lightning({
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.dark,
        scrollSpeed: 6.0,
        hdrBoost: 0.95,
        additive: false,
      });

      // Leading acoustic ring crest riding bolt tip
      d.headWave = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: -3.2,
        additive: true,
      });

      // Trailing vertical soundwave equalizer ticks + hairline dashed call-trace
      d.eqBars = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: eqCount,
        life: dur,
        hdr: 1.55,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const step24 = Math.floor(t * 24);
      const stepSeed = d.baseSeed + step24;

      if (dt > 0 && !d.launchFired && t >= holdEnd) {
        d.launchFired = true;
        k.lightWorld(startX, startY, startZ, PAL.q.hexMid, 7.5, 0.14);
      }

      // Beat 1: Earpiece ring ping at head socket
      if (d.earPing) {
        const epOp = pulseEnvelope(t, 0.0, 0.015, 0.045, 0.15);
        if (epOp > 0.01) {
          const epS = lerp(0.18, 0.62, easeOutQuad(remap(t, 0.0, 0.12)));
          d.earPing.mesh.position.set(headX, headY + 0.04, headZ);
          d.earPing.mesh.lookAt(ctx.cameraPos);
          d.earPing.setScale(epS, epS, 1);
          d.earPing.setOpacity(epOp * 0.95);
          d.earPing.setTime(step24 / 24);
        } else {
          d.earPing.setVisible(false);
        }
      }

      // Beat 1-3: 45ms dial-tone pinch -> crisp #FFFFFF (2.5x) muzzle bar pop
      if (d.muzzleRing) {
        const mzOp = pulseEnvelope(t, 0.0, 0.025, holdEnd + 0.02, holdEnd + 0.11);
        if (mzOp > 0.01) {
          const pinch = t < holdEnd
            ? lerp(0.68, 0.20, easeInQuad(t / holdEnd))
            : lerp(0.24, 0.88, easeOutExpo(remap(t, holdEnd, holdEnd + 0.09)));
          d.muzzleRing
            .setVisible(true)
            .setPos(startX + dx * 0.22, startY, startZ + dz * 0.22)
            .setRot(0, yawZ, t * 8.0)
            .setScale(pinch, pinch, 0.55)
            .setOpacity(mzOp)
            .setDissolve(smoothstep(holdEnd + 0.04, holdEnd + 0.11, t))
            .setHdr(t < holdEnd ? lerp(1.1, 0.45, beats.holdDip) : PAL.q.hdr)
            .setTime(t);
        } else {
          d.muzzleRing.setVisible(false);
        }
      }

      // Beat 4-5: Advancing 24fps oscilloscope waveform bolt
      const flyU = clamp01((t - holdEnd) / flightDur);
      const maxDist = boltRec.hitAt >= 0 ? Math.hypot(boltRec.hitX - startX, boltRec.hitZ - startZ) : rangeW;
      const headDist = Math.min(maxDist, flyU * rangeW);
      const boltSpan = Math.min(2.4, Math.max(0.35, headDist));
      const tailDist = Math.max(0, headDist - boltSpan);
      const postEnd = t > sustainEnd ? remap(t, sustainEnd, dur) : (boltRec.hitAt >= 0 ? remap(t, boltRec.hitAt, boltRec.hitAt + 0.22) : 0);
      const boltOp = t < holdEnd ? 0 : (1.0 - smoothstep(0.0, 0.85, postEnd));

      const hx = startX + dx * headDist;
      const hz = startZ + dz * headDist;
      const tx = startX + dx * tailDist;
      const tz = startZ + dz * tailDist;

      if (d.waveCore) {
        if (boltOp > 0.01 && headDist > 0.08) {
          _v0.set(tx, startY, tz);
          _v1.set(hx, startY, hz);
          // Constrained strictly inside 56px (0.56m) width
          d.waveCore
            .update(_v0, _v1, setLOpts(stepSeed, 0.22, 0.14 * boltOp, 0.24 * boltOp, 0.04))
            .setOpacity(boltOp)
            .setDissolve(postEnd)
            .setHdr(lerp(1.85, PAL.q.hdr, beats.climax))
            .setTime(t);
        } else {
          d.waveCore.setVisible(false);
        }
      }

      if (d.waveDark) {
        if (boltOp > 0.01 && headDist > 0.08) {
          _v0.set(tx, startY - 0.03, tz);
          _v1.set(hx, startY - 0.03, hz);
          d.waveDark
            .update(_v0, _v1, setLOpts(stepSeed + 31, 0.25, 0.22 * boltOp, 0.30 * boltOp, -0.02))
            .setOpacity(boltOp * 0.88)
            .setDissolve(postEnd)
            .setTime(t);
        } else {
          d.waveDark.setVisible(false);
        }
      }

      if (d.headWave) {
        const hVis = t >= holdEnd && boltOp > 0.05 && boltRec.hitAt < 0;
        if (hVis) {
          d.headWave
            .setVisible(true)
            .setPos(hx, startY, hz)
            .setRot(0, yawZ, step24 * 0.45)
            .setScale(widthW * 1.05, widthW * 1.05, 1)
            .setOpacity(boltOp)
            .setTime(step24 / 24);
        } else {
          d.headWave.setVisible(false);
        }
      }

      // Beat 2 call-trace dashes -> Beat 4-5 vertical soundwave equalizer ticks
      if (d.eqBars) {
        for (let i = 0; i < d.eqCount; i += 1) {
          const frac = (i + 0.5) / d.eqCount;
          const distAt = frac * rangeW;
          if (t < holdEnd) {
            // Beat 2 hairline dashed call-trace along corridor
            const trOp = smoothstep(0.0, 0.025, t) * (1.0 - 0.45 * beats.holdDip);
            const px = startX + dx * distAt;
            const pz = startZ + dz * distAt;
            d.eqBars.setInstance(
              i,
              px,
              0.06,
              pz,
              0,
              yawZ,
              0,
              0.04,
              0.025,
              0.18 * trOp,
              PAL.q.hexMid,
              1.1,
            );
          } else if (distAt <= headDist + 0.05) {
            const passedAt = holdEnd + (distAt / rangeW) * flightDur;
            const barAge = t - passedAt;
            const barFade = 1.0 - smoothstep(0.06, 0.30, barAge);
            if (barFade <= 0.01) {
              d.eqBars.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexMid, 0);
              continue;
            }
            const side = ((i & 1) ? 1 : -1) * widthW * 0.40;
            const osc = 0.35 + 0.65 * Math.abs(Math.sin(step24 * 0.85 + i * 1.3));
            const h = (0.14 + 0.42 * osc) * barFade;
            const px = startX + dx * distAt + perpX * side;
            const pz = startZ + dz * distAt + perpZ * side;
            const isPeak = barAge < 0.06 && osc > 0.72;
            d.eqBars.setInstance(
              i,
              px,
              0.06 + h * 0.5,
              pz,
              0,
              yawZ,
              0,
              0.055 * barFade,
              h,
              0.055 * barFade,
              isPeak ? PAL.q.hexCore : PAL.q.hexMid,
              isPeak ? PAL.q.hdr : 1.05,
            );
          } else {
            d.eqBars.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.q.hexMid, 0);
          }
        }
      }
    },
    onDispose() {
      if (sid != null && activeQBolts.get(sid) === boltRec) {
        activeQBolts.delete(sid);
      }
    },
  });

  boltRec.handle = handle;
  if (sid != null && handle) {
    activeQBolts.set(sid, boltRec);
    trimMap(activeQBolts);
  }
  return true;
}

const q = {
  upgraded: true,
  topology: 'Stepped Fractal Arcs',

  cast(k, m) {
    if (!m) return false;
    if (handleCvEvent(k, m)) return true;
    if (m.k === 'hit') {
      const vEnt = m.id != null ? k.ent(m.id) : null;
      if (m.id != null) trackEnemy(m.id);
      let wx = fin(m.x) ? m.x * S : 0;
      let wy = 0.85;
      let wz = fin(m.y) ? m.y * S : 0;
      if (m.id != null && vEnt) {
        k.socketPos(m.id, 'chest', _v0);
        wx = _v0.x;
        wy = Math.max(0.55, _v0.y);
        wz = _v0.z;
      }
      if (m.sid != null) {
        const rec = activeQBolts.get(m.sid);
        if (rec) {
          rec.hitX = wx;
          rec.hitZ = wz;
          rec.hitAt = 0.001; // marks early termination for bolt visual
          if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
          activeQBolts.delete(m.sid);
        }
      }
      spawnQColdCallHit(k, m, wx, wy, wz, vEnt);
      return true;
    }
    if (m.k === 'proj' || !m.k) {
      return fireQColdCall(k, m);
    }
    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const vEnt = m && m.id != null ? k.ent(m.id) : null;
    spawnQColdCallHit(k, m, x * S, 0.85, y * S, vEnt);
  },
};

// ===========================================================================
// 3. W — Non-Compete Clause (`circle`, root) | Topology: Catenary Chains
// 500ms contract-clause telegraph -> 75ms clinch -> taut red-tape ankle ropes
// ===========================================================================
function castWTelegraph(k, m) {
  const sid = m && m.sid;
  const at = k.at(m);
  if (!fin(at.x, at.y)) return false;

  const delaySec = fin(m.delay) && m.delay > 0 ? m.delay * 0.001 : 0.5;
  if (delaySec <= 0.04) return false; // instant detonation handled by land()

  const wx = at.x * S;
  const wz = at.y * S;
  const R = Math.max(0.6, (fin(m.r) && m.r > 0 ? m.r : 170) * S); // exact 1.70m

  // Beat 1 anticipation: hand_l briefcase snap-open + red-tape scroll toss
  k.recoil(sid, 'w', 0.45);
  k.pulseRim(sid, PAL.w.hexMid, 1.15, 0.30);

  k.socketPos(sid, 'hand_l', _v0);
  const hx = fin(_v0.x) && (_v0.x !== 0 || _v0.z !== 0) ? _v0.x : wx;
  const hy = fin(_v0.y) && _v0.y > 0.15 ? _v0.y : 0.82;
  const hz = fin(_v0.z) && (_v0.x !== 0 || _v0.z !== 0) ? _v0.z : wz;

  const holdLen = Math.min(0.075, delaySec * 0.35);
  const holdStart = Math.max(0.05, delaySec - holdLen); // exact 425-500ms 75ms fine-print clinch

  k.spawnEffect({
    dur: delaySec + 0.03,
    buildupEnd: Math.min(0.15, holdStart * 0.5),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delaySec,
    climaxEnd: delaySec + 0.03,
    sustainEnd: delaySec + 0.03,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.hx = hx;
      d.hy = hy;
      d.hz = hz;
      d.holdStart = holdStart;
      d.delaySec = delaySec;

      // Beat 1: Flung red-tape contract scroll arcing from hand_l to center
      d.scrollTrail = ctx.trail({
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 4.5,
        hdrBoost: 1.75,
        additive: true,
      });

      // Beat 2: Authored SDF fine-print clause ring (style 2 syntax seal)
      d.clauseRing = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 0.7,
        additive: true,
      });

      // 6 outer red-tape anchor pins (0..5) + 6 paragraph perimeter ticks (6..11)
      d.pins = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 12,
        life: delaySec + 0.03,
        hdr: 1.45,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const inHold = t >= d.holdStart;
      const holdU = inHold ? clamp01((t - d.holdStart) / Math.max(0.01, d.delaySec - d.holdStart)) : 0;
      // 75ms fine-print clinch pulls the 6 perimeter anchor pins 10% inward
      const clinchR = d.R * (1.0 - 0.10 * easeInQuad(holdU));

      // Beat 1: Flung red-tape scroll (0-180ms)
      if (d.scrollTrail) {
        const sU = clamp01(t / 0.18);
        if (t < 0.24 && Math.hypot(d.wx - d.hx, d.wz - d.hz) > 0.2) {
          const tailU = Math.max(0, sU - 0.55);
          const fade = 1.0 - smoothstep(0.16, 0.24, t);
          populateCurvedArcTrail(
            d.scrollTrail,
            d.hx,
            d.hy,
            d.hz,
            d.wx,
            0.12,
            d.wz,
            1.15,
            0,
            0,
            tailU,
            sU,
            0.16 * fade,
            ctx.cameraPos,
            k.lite ? 8 : 12,
          );
          d.scrollTrail.setOpacity(fade * 0.92).setTime(t);
        } else {
          d.scrollTrail.setVisible(false);
        }
      }

      // Beat 2 & 3a: SDF fine-print clause ring (dips alpha during 75ms hold)
      if (d.clauseRing) {
        const ringFade = smoothstep(0.0, 0.08, t) * lerp(1.0, 0.42, beats.holdDip);
        const sc = clinchR * 2.02;
        d.clauseRing
          .setPos(d.wx, 0.055, d.wz)
          .setRot(-HALF_PI, 0, t * 0.65)
          .setScale(sc, sc, 1)
          .setOpacity(ringFade * 0.85)
          .setTime(t);
      }

      // 6 outer red-tape anchor pins + 6 paragraph perimeter ticks
      if (d.pins) {
        const dropIn = easeOutBack(clamp01(t / 0.14));
        const pinHdr = inHold ? lerp(1.1, 2.2, holdU) : 1.25;
        for (let i = 0; i < 6; i += 1) {
          const ang = (i / 6) * TWO_PI + 0.26;
          const px = d.wx + Math.cos(ang) * clinchR;
          const pz = d.wz + Math.sin(ang) * clinchR;
          // Anchor pin stake
          d.pins.setInstance(
            i,
            px,
            0.22 * dropIn,
            pz,
            0,
            -ang,
            0,
            0.09,
            0.44 * dropIn,
            0.09,
            inHold && holdU > 0.65 ? PAL.w.hexCore : PAL.w.hexMid,
            pinHdr,
          );
          // Fine-print paragraph tick on rim midpoint
          const midAng = ang + PI / 6;
          const mx = d.wx + Math.cos(midAng) * clinchR;
          const mz = d.wz + Math.sin(midAng) * clinchR;
          d.pins.setInstance(
            6 + i,
            mx,
            0.06,
            mz,
            0,
            -midAng,
            0,
            0.06,
            0.04,
            0.26 * dropIn,
            PAL.w.hexDark,
            0.95,
          );
        }
      }
    },
  });

  // Return false so router.js preserves authoritative telegraph.js + calls w.land() at exact delay
  return false;
}

function landWNonCompete(k, m, xSim, ySim) {
  if (!k.vfxPool || !fin(xSim, ySim)) return;
  const sid = m && m.sid;
  const casterEnt = sid != null ? k.ent(sid) : null;
  const casterTeam = casterEnt ? casterEnt.team : null;
  const wx = xSim * S;
  const wz = ySim * S;
  const rPx = fin(m && m.r) && m.r > 0 ? m.r : 170;
  const R = Math.max(0.6, rPx * S); // exact 1.70m
  const rootDur = Math.max(0.6, (fin(m && m.rootMs) ? m.rootMs : 1000) * 0.001); // 1000ms root
  const aftermathDur = 0.55; // 1500-2050ms total
  const dur = rootDur + aftermathDur;

  // Gather rooted enemy IDs strictly inside 170px at detonation timestamp (up to 4)
  let rootCount = 0;
  let rootId0 = null;
  let rootId1 = null;
  let rootId2 = null;
  let rootId3 = null;
  const pushRoot = (id) => {
    if (id == null || rootCount >= 4) return;
    if (id === rootId0 || id === rootId1 || id === rootId2 || id === rootId3) return;
    const e = k.ent(id);
    if (!e || e.dead || !fin(e.x, e.y)) return;
    if (casterTeam && e.team === casterTeam) return;
    if (Math.hypot(e.x - xSim, e.y - ySim) > rPx + 24) return; // escaped before 500ms
    if (rootCount === 0) rootId0 = id;
    else if (rootCount === 1) rootId1 = id;
    else if (rootCount === 2) rootId2 = id;
    else rootId3 = id;
    rootCount += 1;
    k.pulseRim(id, PAL.w.hexMid, 1.35, rootDur);
  };
  if (m && Array.isArray(m.targets)) {
    for (let i = 0; i < m.targets.length; i += 1) pushRoot(m.targets[i]);
  }
  if (m && m.id != null) pushRoot(m.id);
  if (m && m.tid != null) pushRoot(m.tid);
  for (const eid of seenEnemies) pushRoot(eid);

  // Beat 3b Climax: Wax-seal lock flash + optical ring pulse + bloom + light
  resetImpOpts(wx, 0.35, wz);
  _impOpts.dur = 0.28;
  _impOpts.washA = PAL.w.dark;
  _impOpts.washB = PAL.w.mid;
  _impOpts.shockwave = 0.24;
  _impOpts.shockDur = 0.26;
  _impOpts.flash = 0.18;
  _impOpts.colorWash = 0.14;
  k.impactPost(_impOpts);
  k.bloomPulse(0.46, 0.16);
  k.lightWorld(wx, 1.15, wz, PAL.w.hexMid, 13.0, 0.30);
  k.shake(0.08);

  const ribbonSegCount = k.lite ? 24 : 36; // 6 catenary red-tape clauses x 4-6 segments
  const ankleSlotCount = 16; // 4 enemies x 4 ankle-coil segments

  k.spawnEffect({
    dur,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.12,
    sustainEnd: rootDur,
    hdrPeak: PAL.w.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx;
      d.wz = wz;
      d.R = R;
      d.rootDur = rootDur;
      d.rootCount = rootCount;
      d.rootId0 = rootId0;
      d.rootId1 = rootId1;
      d.rootId2 = rootId2;
      d.rootId3 = rootId3;
      d.baseSeed = (ctx.rng() * 9999) | 0;
      d.ribbonSegCount = ribbonSegCount;

      // Central wax-seal lock emblem + clause perimeter sigil
      d.waxSeal = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: -1.1,
        additive: true,
      });

      // Depth-softened DEPTH_FADE_GLSL floor contact seam at exact R = 1.70m
      d.floorSeam = ctx.mesh('dome', 'domeHalf', {
        base: PAL.w.dark,
        rim: PAL.w.mid,
        hot: PAL.w.core,
        fresnelPower: 2.5,
        contactWidth: 0.55,
        hdrBoost: 1.45,
        additive: false,
      });

      // Dark wine wax-seal floor stain cooling in Beat 5
      d.floorVortex = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        inner: PAL.w.mid,
        hot: PAL.w.core,
        swirlTwist: 0.8,
        spinSpeed: 0.45,
        radialSpeed: -0.25,
        flowStrength: 0.16,
        serration: 0.14,
        hdrBoost: 1.35,
        additive: false,
      });

      // 3 taut crisscrossing catenary red-tape legal ropes across the 1.7m circle (2 on mobile)
      d.ropeA = ctx.lightning({
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 4.0,
        hdrBoost: PAL.w.hdr,
        additive: true,
      });
      d.ropeB = ctx.lightning({
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: -4.2,
        hdrBoost: 2.2,
        additive: true,
      });
      d.ropeC = k.lite ? null : ctx.lightning({
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        scrollSpeed: 3.6,
        hdrBoost: 2.1,
        additive: true,
      });

      // Segmented catenary red-tape clause dashes (6 perimeter chords) + 6 anchor pins
      d.tapeDashes = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: ribbonSegCount + 6,
        life: dur,
        hdr: 1.6,
      });

      // Ankle tether coils + wax-seal locks around up to 4 rooted foes
      d.ankleCoils = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: ankleSlotCount,
        life: dur,
        hdr: 1.85,
      });

      // Beat 5 (t = 1000ms): Snapping shredded red-tape strips curling free
      ctx.burstInstanced('box', {
        origin: setOrig(wx, 0.24, wz),
        spreadRadius: R * 0.72,
        count: k.lite ? 10 : 18,
        delay: rootDur,
        life: aftermathDur - 0.03,
        drag: 3.0,
        gravity: 3.8,
        floorClamp: true,
        speedMin: 1.4,
        speedMax: 3.8,
        upMin: 0.9,
        upMax: 2.4,
        scaleMin: 0.10,
        scaleMax: 0.18,
        aspectX: 2.0,
        aspectY: 0.08,
        aspectZ: 0.48,
        colorA: PAL.w.mid,
        colorB: PAL.w.dark,
        hdr: 1.25,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const snapIn = easeOutExpo(remap(t, 0.0, 0.08));
      const inAfter = t >= d.rootDur;
      const recoilU = inAfter ? clamp01((t - d.rootDur) / 0.22) : 0;
      const fade = 1.0 - beats.aftermath;

      // Central wax-seal lock emblem
      if (d.waxSeal) {
        const sc = lerp(0.55, d.R * 0.95, snapIn) * (1.0 + 0.14 * beats.climax);
        d.waxSeal
          .setPos(d.wx, 0.075, d.wz)
          .setRot(-HALF_PI, 0, t * 0.9)
          .setScale(sc, sc, 1)
          .setOpacity(fade * (0.78 + 0.45 * beats.climax))
          .setTime(t);
      }

      // Depth-softened DEPTH_FADE_GLSL floor contact seam at exact R = 1.70m
      if (d.floorSeam) {
        const h = lerp(0.42, 0.22, smoothstep(0.0, 0.18, t)) * (1.0 - 0.5 * beats.aftermath);
        d.floorSeam
          .setPos(d.wx, 0.02, d.wz)
          .setScale(d.R, h, d.R)
          .setOpacity(fade * (0.58 + 0.35 * beats.climax))
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.3, PAL.w.hdr, beats.climax))
          .setTime(t);
      }

      // Wax-seal floor ring cooling to #3B1226 in aftermath
      if (d.floorVortex) {
        d.floorVortex
          .setPos(d.wx, 0.04, d.wz)
          .setScale(d.R, 1, d.R)
          .setOpacity(fade * 0.78)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.15, 2.2, beats.climax))
          .setTime(t);
      }

      // 3 crisscrossing catenary red-tape ropes (snap taut at t=0, whip-back recoil at t=1000ms)
      const ropeSag = inAfter ? (-0.28 * recoilU) : (-0.16 * (1.0 - snapIn) - 0.06);
      const ropeReach = inAfter ? d.R * (1.0 - 0.45 * easeInQuad(recoilU)) : d.R;
      const ropeOp = fade * (inAfter ? (1.0 - recoilU * 0.85) : 0.95);
      const vib = 0.035 + 0.08 * beats.climax + 0.14 * recoilU;
      const stepSeed = d.baseSeed + Math.floor(t * 16);

      const updateRope = (rope, idxA, idxB, yH, seedOff) => {
        if (!rope) return;
        if (ropeOp <= 0.01) {
          rope.setVisible(false);
          return;
        }
        const a0 = (idxA / 6) * TWO_PI + 0.26;
        const a1 = (idxB / 6) * TWO_PI + 0.26;
        _v0.set(d.wx + Math.cos(a0) * ropeReach, yH, d.wz + Math.sin(a0) * ropeReach);
        _v1.set(d.wx + Math.cos(a1) * ropeReach, yH, d.wz + Math.sin(a1) * ropeReach);
        rope
          .update(_v0, _v1, setLOpts(stepSeed + seedOff, vib, 0.10 * ropeOp, 0.10 * ropeOp, ropeSag))
          .setOpacity(ropeOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.5, PAL.w.hdr, beats.climax))
          .setTime(t);
      };
      updateRope(d.ropeA, 0, 3, 0.34, 3);
      updateRope(d.ropeB, 1, 4, 0.42, 11);
      updateRope(d.ropeC, 2, 5, 0.28, 19);

      // 6 taut perimeter catenary red-tape chords with scrolling clause dashes + 6 anchor pins
      if (d.tapeDashes) {
        const segsPerChord = Math.floor(d.ribbonSegCount / 6);
        let idx = 0;
        for (let c = 0; c < 6; c += 1) {
          const a0 = (c / 6) * TWO_PI + 0.26;
          const a1 = ((c + 1) / 6) * TWO_PI + 0.26;
          const x0 = d.wx + Math.cos(a0) * d.R;
          const z0 = d.wz + Math.sin(a0) * d.R;
          const x1 = d.wx + Math.cos(a1) * d.R;
          const z1 = d.wz + Math.sin(a1) * d.R;
          const chordYaw = Math.atan2(x1 - x0, z1 - z0);
          for (let s = 0; s < segsPerChord; s += 1) {
            const frac = ((s + 0.5) / segsPerChord + t * 0.45) % 1.0;
            const sag = Math.sin(frac * PI) * (inAfter ? 0.22 * recoilU : 0.10);
            const whipOut = inAfter ? easeInQuad(recoilU) * 0.45 * (frac - 0.5) : 0;
            const px = lerp(x0, x1, frac) + Math.cos(a0) * whipOut;
            const py = Math.max(0.05, 0.30 - sag);
            const pz = lerp(z0, z1, frac) + Math.sin(a0) * whipOut;
            const isClause = (s & 1) === 0;
            const scl = fade * (inAfter ? (1.0 - recoilU * 0.7) : 1.0);
            d.tapeDashes.setInstance(
              idx,
              px,
              py,
              pz,
              0,
              chordYaw,
              0,
              0.055 * scl,
              0.08 * scl,
              0.24 * scl,
              isClause ? (beats.climax > 0.3 ? PAL.w.hexCore : PAL.w.hexMid) : PAL.w.hexDark,
              isClause ? lerp(1.35, PAL.w.hdr, beats.climax) : 0.85,
            );
            idx += 1;
          }
          // Anchor pin posts (last 6 slots)
          const pinScl = fade * (1.0 - 0.5 * recoilU);
          d.tapeDashes.setInstance(
            d.ribbonSegCount + c,
            x0,
            0.22 * pinScl,
            z0,
            0,
            -a0,
            0,
            0.09 * pinScl,
            0.44 * pinScl,
            0.09 * pinScl,
            beats.climax > 0.25 ? PAL.w.hexCore : PAL.w.hexMid,
            lerp(1.25, PAL.w.hdr, beats.climax),
          );
        }
      }

      // Ankle tether coils wrapping rooted enemy feet for full 1000ms root
      if (d.ankleCoils) {
        for (let i = 0; i < 4; i += 1) {
          const eid = i === 0 ? d.rootId0 : i === 1 ? d.rootId1 : i === 2 ? d.rootId2 : d.rootId3;
          const e = eid != null ? k.ent(eid) : null;
          const aliveRoot = !!(e && !e.dead && !inAfter);
          if (aliveRoot) {
            k.socketPos(eid, 'feet', _v2);
          }
          for (let j = 0; j < 4; j += 1) {
            const slotIdx = i * 4 + j;
            if (!aliveRoot) {
              d.ankleCoils.setInstance(slotIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.w.hexMid, 0);
              continue;
            }
            const ang = (j / 4) * TWO_PI + t * 2.4 + i;
            const cr = 0.42 * (1.0 - 0.12 * Math.sin(t * 8.0));
            const px = _v2.x + Math.cos(ang) * cr;
            const py = 0.14 + (j & 1) * 0.14;
            const pz = _v2.z + Math.sin(ang) * cr;
            const isSeal = j === 0;
            d.ankleCoils.setInstance(
              slotIdx,
              px,
              py,
              pz,
              0.2,
              -ang,
              0.25,
              isSeal ? 0.16 : 0.06,
              isSeal ? 0.16 : 0.07,
              isSeal ? 0.05 : 0.34,
              isSeal ? PAL.w.hexCore : PAL.w.hexMid,
              isSeal ? PAL.w.hdr : 1.45,
            );
          }
        }
      }
    },
  });
}

const w = {
  upgraded: true,
  topology: 'Catenary Chains',

  cast(k, m) {
    if (!m) return false;
    if (handleCvEvent(k, m)) return true;
    return castWTelegraph(k, m);
  },

  land(k, m, x, y) {
    landWNonCompete(k, m, x, y);
  },
};

// ===========================================================================
// 4. E — Poach (`dash`, toTarget + 2 CVs) | Topology: Flocking Swarm
// Briefcase burst -> 2 origin CVs + 24 fluttering paper swarm + arrival stab
// ===========================================================================
function spawnEArrivalStab(k, wx, wz, yawZ) {
  if (!k.vfxPool) return;
  k.bloomPulse(0.46, 0.15);
  k.lightWorld(wx, 1.05, wz, PAL.e.hexMid, 12.0, 0.25);
  k.shake(0.07);

  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.015,
    telegraphEnd: 0.015,
    holdStart: 0.0,
    holdEnd: 0.015,
    climaxEnd: 0.11,
    sustainEnd: 0.24,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.stab = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 7.5,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });
      d.sigil = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 2.0,
        additive: true,
      });
      ctx.burstInstanced('glint', {
        origin: setOrig(wx, 0.85, wz),
        count: k.lite ? 5 : 9,
        life: 0.36,
        speedMin: 2.2,
        speedMax: 5.0,
        upMin: 0.6,
        upMax: 2.2,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: PAL.e.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const fade = 1.0 - beats.aftermath;
      if (d.stab) {
        const len = lerp(0.3, 1.9, easeOutExpo(remap(t, 0.0, 0.10)));
        d.stab
          .setPos(wx - Math.sin(yawZ) * len * 0.5, 0.85, wz - Math.cos(yawZ) * len * 0.5)
          .setRot(0, yawZ, 0)
          .setScale(0.38 * fade, 0.38 * fade, len)
          .setOpacity(fade)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.5, PAL.e.hdr, beats.climax))
          .setTime(t);
      }
      if (d.sigil) {
        const sc = lerp(0.45, 1.35, easeOutExpo(remap(t, 0.0, 0.12)));
        d.sigil
          .setPos(wx, 0.08, wz)
          .setRot(-HALF_PI, 0, yawZ + t * 2.5)
          .setScale(sc, sc, 1)
          .setOpacity(fade * 0.9)
          .setTime(t * 2.0);
      }
    },
  });
}

function castEPoach(k, m) {
  const sid = m && m.sid;
  const me = k.me(m);
  const x0Sim = fin(m && m.x0) ? m.x0 : me.x;
  const y0Sim = fin(m && m.y0) ? m.y0 : me.y;
  let x1Sim = fin(m && m.x1) ? m.x1 : (fin(m && m.x) ? m.x : x0Sim + 360);
  let y1Sim = fin(m && m.y1) ? m.y1 : (fin(m && m.y) ? m.y : y0Sim);
  if (m && (m.tid != null || m.to != null)) trackEnemy(m.tid != null ? m.tid : m.to);

  const dxSim = x1Sim - x0Sim;
  const dySim = y1Sim - y0Sim;
  const distSim = Math.hypot(dxSim, dySim);
  const dirX = distSim > 1e-4 ? dxSim / distSim : 1;
  const dirZ = distSim > 1e-4 ? dySim / distSim : 0;
  const sideX = -dirZ;
  const sideZ = dirX;
  const dashAng = Math.atan2(dirZ, dirX);
  const yawZ = Math.atan2(dirX, dirZ);

  const x0 = x0Sim * S;
  const z0 = y0Sim * S;
  const x1 = x1Sim * S;
  const z1 = y1Sim * S;
  const dashLenW = Math.max(0.6, distSim * S);
  const hitR = 0.65; // exact 65px hitRadius (130px corridor width)

  // Beat 1 anticipation (0-45ms): low briefcase coil + coral Fresnel rim
  k.recoil(sid, 'e', 0.60);
  k.pulseRim(sid, PAL.e.hexMid, 1.3, 0.25);

  // Beat 2 authoritative lunge corridor via telegraph.js (exact actual stopAtFirst span x 130px)
  if (k.telegraph && typeof k.telegraph.tele === 'function') {
    k.telegraph.tele({
      x: x0Sim,
      y: y0Sim,
      mode: 2,
      a: dashLenW,
      b: hitR,
      rot: -dashAng,
      color: PAL.e.hexMid,
      delay: 0.055,
      ext: Math.max(dashLenW, hitR) * 1.05,
    });
  }

  // Drop 2 golden-trimmed CV dossiers at launch origin (+36, +12 offset matching Cv.js!)
  addCvDossier(k, sid, x0Sim, y0Sim, null, 12000, true);
  addCvDossier(k, sid, x0Sim + 36, y0Sim + 12, null, 12000, true);

  const holdEnd = 0.045; // 45ms lunge coil snap
  const swarmCount = k.lite ? 14 : 24; // 24 desktop / 14 mobile curled resume sheets

  k.spawnEffect({
    dur: 0.88,
    buildupEnd: 0.030,
    telegraphEnd: 0.045,
    holdStart: 0.0,
    holdEnd,
    climaxEnd: 0.16,
    sustainEnd: 0.42,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.x0 = x0;
      d.z0 = z0;
      d.x1 = x1;
      d.z1 = z1;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.sideX = sideX;
      d.sideZ = sideZ;
      d.yawZ = yawZ;
      d.dashLenW = dashLenW;
      d.swarmCount = swarmCount;
      d.baseSeed = (ctx.rng() * 9999) | 0;
      d.climaxFired = false;

      // Beat 1: Coral-magenta draft ring compressing around origin feet
      d.coilRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.mid,
        hot: PAL.e.core,
        swirlTwist: 2.8,
        spinSpeed: 3.4,
        radialSpeed: -1.4,
        hdrBoost: 1.7,
        additive: false,
      });

      // Beat 3: Arrival razor stab lance (#FFFFFF 2.7x)
      d.stabBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        scrollSpeed: 8.0,
        hdrBoost: PAL.e.hdr,
        additive: true,
      });

      // Beat 3: Arrival angular cleave wedge silhouette
      d.arriveCone = ctx.mesh('solid', 'coneWedge', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.1,
        hdrBoost: 1.8,
        additive: false,
        depthWrite: false,
      });

      // Beat 3: Origin briefcase snap-open burst sigil
      d.originSnap = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.e.mid,
        secondary: PAL.cv.gold,
        core: PAL.e.core,
        spinDir: 1.8,
        additive: true,
      });

      // Beat 4: Dynamic hand_l briefcase slipstream trail along lunge curve
      d.lungeTrail = ctx.trail({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 6.5,
        hdrBoost: 2.0,
        additive: true,
      });

      // Beat 3-5: Single InstancedMesh Flocking Swarm of 24 curled resume sheets
      d.paperSwarm = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: swarmCount,
        life: 0.88,
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (dt > 0 && !d.climaxFired && t >= holdEnd) {
        d.climaxFired = true;
        k.bloomPulse(0.46, 0.15);
        k.lightWorld(d.x1, 1.05, d.z1, PAL.e.hexMid, 12.0, 0.25);
        k.lightWorld(d.x0, 0.65, d.z0, PAL.cv.hexGold, 6.0, 0.16);
        k.shake(0.07);
      }

      // Beat 1-3: Origin coil compression -> briefcase burst
      if (d.coilRing) {
        const cOp = pulseEnvelope(t, 0.0, 0.02, 0.06, 0.26);
        const r = t < holdEnd
          ? lerp(1.15, 0.58, easeInQuad(t / holdEnd))
          : lerp(0.58, 1.35, easeOutExpo(remap(t, holdEnd, 0.22)));
        d.coilRing
          .setVisible(cOp > 0.01)
          .setPos(d.x0, 0.05, d.z0)
          .setScale(r, 1, r)
          .setOpacity(cOp * 0.88)
          .setDissolve(smoothstep(0.10, 0.26, t))
          .setHdr(t < holdEnd ? 1.1 : 2.1)
          .setTime(t);
      }

      if (d.originSnap) {
        const oOp = pulseEnvelope(t, holdEnd - 0.005, holdEnd + 0.02, 0.10, 0.28);
        const oSc = lerp(0.4, 1.45, easeOutExpo(remap(t, holdEnd, 0.20)));
        d.originSnap
          .setVisible(oOp > 0.01)
          .setPos(d.x0, 0.07, d.z0)
          .setRot(-HALF_PI, 0, t * 2.5)
          .setScale(oSc, oSc, 1)
          .setOpacity(oOp * 0.92)
          .setTime(t * 2.2);
      }

      // Beat 3-4: Lunge slipstream ribbon trail (analytically scrubbable)
      const lungeU = easeOutCubic(remap(t, holdEnd, 0.21));
      if (d.lungeTrail) {
        if (t >= holdEnd && t < 0.44) {
          const tFade = 1.0 - smoothstep(0.22, 0.44, t);
          const uTail = Math.max(0, lungeU - 0.72);
          populateCurvedArcTrail(
            d.lungeTrail,
            d.x0,
            0.76,
            d.z0,
            d.x1,
            0.84,
            d.z1,
            0.22,
            d.sideX * 0.18,
            d.sideZ * 0.18,
            uTail,
            lungeU,
            0.34 * tFade,
            ctx.cameraPos,
            k.lite ? 8 : 14,
          );
          d.lungeTrail.setOpacity(tFade * 0.92).setTime(t);
        } else {
          d.lungeTrail.setVisible(false);
        }
      }

      // Beat 3: Arrival razor stab flash at (x1, z1)
      const arriveStart = 0.085;
      if (d.stabBeam) {
        const bOp = pulseEnvelope(t, arriveStart, arriveStart + 0.025, 0.18, 0.40);
        if (bOp > 0.01) {
          const bLen = lerp(0.35, 2.05, easeOutExpo(remap(t, arriveStart, 0.18)));
          d.stabBeam
            .setVisible(true)
            .setPos(d.x1 - d.dirX * bLen * 0.45, 0.86, d.z1 - d.dirZ * bLen * 0.45)
            .setRot(0, d.yawZ, 0)
            .setScale(0.36 * bOp, 0.36 * bOp, bLen)
            .setOpacity(bOp)
            .setDissolve(smoothstep(0.18, 0.40, t))
            .setHdr(lerp(1.6, PAL.e.hdr, beats.climax))
            .setTime(t);
        } else {
          d.stabBeam.setVisible(false);
        }
      }

      if (d.arriveCone) {
        const acOp = pulseEnvelope(t, arriveStart, arriveStart + 0.03, 0.19, 0.42) * 0.84;
        if (acOp > 0.01) {
          const acS = lerp(0.55, 1.38, easeOutExpo(remap(t, arriveStart, 0.20)));
          d.arriveCone
            .setVisible(true)
            .setPos(d.x1 - d.dirX * 0.42, 0.72, d.z1 - d.dirZ * 0.42)
            .setRot(0.08, d.yawZ, 0.25)
            .setScale(acS * 0.9, 0.55, acS)
            .setOpacity(acOp)
            .setDissolve(smoothstep(0.20, 0.42, t))
            .setHdr(lerp(1.2, PAL.e.hdr, beats.climax))
            .setTime(t);
        } else {
          d.arriveCone.setVisible(false);
        }
      }

      // Beat 3-5: 24-sheet Flocking Paper Swarm sweeping curled spline -> seeded flutter fall
      if (d.paperSwarm) {
        const afterU = remap(t, 0.42, 0.88);
        const globalFade = t < holdEnd ? 0 : (1.0 - smoothstep(0.45, 1.0, afterU));
        for (let i = 0; i < d.swarmCount; i += 1) {
          if (globalFade <= 0.01) {
            d.paperSwarm.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.e.hexMid, 0);
            continue;
          }
          const hA = hash01(d.baseSeed, i * 3 + 0);
          const hB = hash01(d.baseSeed, i * 3 + 1);
          const hC = hash01(d.baseSeed, i * 3 + 2);
          const frac = i / Math.max(1, d.swarmCount - 1);

          // Each sheet bursts out from origin and flocks along curled spline into target
          const sheetProg = clamp01(remap(t, holdEnd + frac * 0.06, 0.34 + hA * 0.14));
          const env = Math.sin(sheetProg * PI);
          const curlAng = sheetProg * 7.5 + hB * TWO_PI + t * 5.2;
          const lateral = (Math.sin(curlAng) * 0.62 + (hC - 0.5) * 0.55) * (0.25 + 0.75 * env);
          const lift = 0.72 + Math.cos(curlAng * 0.75) * 0.42 * env + env * 0.45;

          let px = lerp(d.x0, d.x1, easeOutQuad(sheetProg)) + d.sideX * lateral;
          let py = lift;
          let pz = lerp(d.z0, d.z1, easeOutQuad(sheetProg)) + d.sideZ * lateral;

          // Beat 5 (420-880ms): sheets lose lift and flutter gently downward with seeded drift
          if (afterU > 0) {
            const drop = easeInQuad(afterU) * (0.78 + hA * 0.45);
            const sway = Math.sin(t * 7.5 + hB * TWO_PI) * 0.24 * afterU;
            px += d.sideX * sway + d.dirX * (hC - 0.3) * 0.35 * afterU;
            py = Math.max(0.04, py - drop);
            pz += d.sideZ * sway + d.dirZ * (hC - 0.3) * 0.35 * afterU;
          }

          const scl = (0.72 + 0.45 * hC) * globalFade * smoothstep(holdEnd, holdEnd + 0.03, t);
          const colorType = i % 4;
          const colHex = colorType === 0
            ? PAL.e.hexCore
            : colorType === 3
              ? PAL.e.hexDark
              : PAL.e.hexMid;
          const hdrVal = colorType === 0 ? lerp(1.5, PAL.e.hdr, beats.climax) : (colorType === 3 ? 0.8 : 1.25);

          d.paperSwarm.setInstance(
            i,
            px,
            py,
            pz,
            t * (5.5 + hA * 4.5) + hB * 6.0,
            d.yawZ + t * (4.0 - hC * 8.0),
            Math.sin(t * 6.5 + i) * 0.9,
            0.24 * scl,
            0.022 * scl,
            0.34 * scl,
            colHex,
            hdrVal,
          );
        }
      }
    },
  });

  return true;
}

const e = {
  upgraded: true,
  topology: 'Flocking Swarm',

  cast(k, m) {
    if (!m) return false;
    if (handleCvEvent(k, m)) return true;
    if (m.k === 'dash' || !m.k) return castEPoach(k, m);
    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const me = k.me(m);
    const yawZ = Math.atan2(x - me.x, y - me.y);
    spawnEArrivalStab(k, x * S, y * S, yawZ);
  },
};

// ===========================================================================
// 5. R — Headhunted (`target`, execute + CV collect)
// Topology: Gravitational Singularity
// 105ms sniper hold -> 3-frame rose-white execute cut + 900px CV vacuum storm
// ===========================================================================
function spawnEResetBriefcaseGlint(k, sid) {
  if (!k.vfxPool || sid == null) return;
  k.pulseRim(sid, PAL.cv.hexGold, 1.55, 0.45);
  k.socketPos(sid, 'hand_l', _v0);
  const bx = _v0.x;
  const by = Math.max(0.6, _v0.y);
  const bz = _v0.z;
  k.lightWorld(bx, by + 0.25, bz, PAL.cv.hexGold, 9.5, 0.30);

  k.spawnEffect({
    dur: 0.62,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.14,
    sustainEnd: 0.38,
    hdrPeak: 2.6,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.bx = bx;
      d.by = by;
      d.bz = bz;
      // Crisp golden "HIRED / E-RESET" ring flashing around hand_l briefcase
      d.ring = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: PAL.cv.gold,
        secondary: PAL.r.mid,
        core: PAL.r.core,
        spinDir: 2.8,
        additive: true,
      });
      ctx.burstInstanced('glint', {
        origin: setOrig(bx, by, bz),
        count: k.lite ? 6 : 10,
        life: 0.52,
        speedMin: 1.6,
        speedMax: 3.8,
        upMin: 1.2,
        upMax: 2.8,
        scaleMin: 0.12,
        scaleMax: 0.22,
        colorA: PAL.r.core,
        colorB: PAL.cv.gold,
        hdr: 2.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (d.sid != null && k.ent(d.sid)) {
        k.socketPos(d.sid, 'hand_l', _v0);
        d.bx = _v0.x;
        d.by = Math.max(0.55, _v0.y);
        d.bz = _v0.z;
      }
      if (d.ring) {
        const sc = lerp(0.32, 1.32, easeOutExpo(remap(t, 0.0, 0.18)));
        const fade = 1.0 - beats.aftermath;
        d.ring.mesh.position.set(d.bx, d.by, d.bz);
        d.ring.mesh.lookAt(ctx.cameraPos);
        d.ring.setScale(sc, sc, 1);
        d.ring.setOpacity(fade * (0.9 + 0.4 * beats.climax));
        d.ring.setTime(t * 2.6);
      }
    },
  });
}

function castRHeadhunted(k, m, txFallback, tyFallback) {
  if (!k.vfxPool) return false;
  const sid = m && m.sid;
  const tid = m && (m.tid != null ? m.tid : (m.to != null ? m.to : m.id));
  if (tid != null) trackEnemy(tid);

  const me = k.me(m);
  const cxSim = fin(m && m.x0) ? m.x0 : me.x;
  const cySim = fin(m && m.y0) ? m.y0 : me.y;
  const txSim = fin(m && m.x1) ? m.x1 : (fin(txFallback) ? txFallback : (fin(m && m.x) ? m.x : cxSim + 340));
  const tySim = fin(m && m.y1) ? m.y1 : (fin(tyFallback) ? tyFallback : (fin(m && m.y) ? m.y : cySim));

  const cx0 = cxSim * S;
  const cz0 = cySim * S;
  let tx0 = txSim * S;
  let ty0 = 0.90;
  let tz0 = tySim * S;
  if (tid != null && k.ent(tid)) {
    k.socketPos(tid, 'chest', _v0);
    tx0 = _v0.x;
    ty0 = Math.max(0.65, _v0.y);
    tz0 = _v0.z;
  }

  const dx = tx0 - cx0;
  const dz = tz0 - cz0;
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 1e-4 ? dx / dist : 1;
  const dirZ = dist > 1e-4 ? dz / dist : 0;
  const yawZ = Math.atan2(dirX, dirZ);

  // Beat 1 anticipation (0-105ms): raise hand_r offer-stamp blade + crimson rim
  k.recoil(sid, 'r', 0.85);
  k.pulseRim(sid, PAL.r.hexMid, 1.6, 0.45);

  // Capture all live own CVs strictly within 900px (9.0m) of Recruiter for vacuum storm
  const vacX = new Float32Array(MAX_CVS);
  const vacZ = new Float32Array(MAX_CVS);
  let vacCount = 0;
  const mgrKey = sid != null ? sid : '__recruiter__';
  const mgr = cvManagers.get(mgrKey);
  if (mgr) {
    for (let i = 0; i < MAX_CVS; i += 1) {
      const cv = mgr.slots[i];
      if (!cv.active) continue;
      const dPx = Math.hypot(cv.xSim - cxSim, cv.ySim - cySim);
      if (dPx <= R_VACUUM_RADIUS_PX) {
        vacX[vacCount] = cv.wx;
        vacZ[vacCount] = cv.wz;
        vacCount += 1;
        // Lift CV during 0-105ms hold, then consume into R's vacuum storm
        cv.active = false;
        cv.oid = null;
      }
    }
  }

  const holdEnd = 0.105; // exact 105ms sniper-offer silence
  const climaxEnd = 0.22;
  const sustainEnd = 0.76;
  const dur = 1.45;
  const letterCount = k.lite ? 10 : 16; // 16 desktop / 10 mobile gold-edged offer letters
  const maxVacTrails = Math.min(vacCount, k.lite ? 2 : 4);

  if (sid != null) {
    recentRLand.set(sid, Date.now());
    trimMap(recentRLand);
  }

  k.spawnEffect({
    dur,
    buildupEnd: 0.045,
    telegraphEnd: 0.085,
    holdStart: 0.0,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.sid = sid;
      d.tid = tid;
      d.cx = cx0;
      d.cy = 0.92;
      d.cz = cz0;
      d.tx = tx0;
      d.ty = ty0;
      d.tz = tz0;
      d.txSim = txSim;
      d.tySim = tySim;
      d.dirX = dirX;
      d.dirZ = dirZ;
      d.yawZ = yawZ;
      d.baseSeed = (ctx.rng() * 9999) | 0;
      d.climaxFired = false;
      d.killChecked = false;
      d.explicitKill = !!(m && m.kill);
      d.vacCount = vacCount;
      d.vacX = vacX;
      d.vacZ = vacZ;
      d.vacArrivedMask = 0;
      d.letterCount = letterCount;
      d.maxVacTrails = maxVacTrails;

      // Beat 1-2: Crimson-magenta sniper crosshair reticle over target chest + 1.2m feet lock
      d.crosshair = ctx.mesh('sigil', 'plane', {
        style: 5, // 90-deg targeting crosshair
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: -1.4,
        additive: true,
      });
      d.feetReticle = ctx.mesh('sigil', 'plane', {
        style: 4, // void corona lock
        primary: PAL.r.mid,
        secondary: PAL.cv.gold,
        core: PAL.r.core,
        spinDir: 1.1,
        additive: true,
      });

      // Beat 2: Faint 900px (9.0m) CV-collection radar sweep ring around Recruiter
      d.radarRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.cv.gold,
        hot: PAL.r.core,
        swirlTwist: 0.6,
        spinSpeed: 0.8,
        radialSpeed: 1.2,
        innerFade: 0.72,
        outerFade: 0.99,
        serration: 0.08,
        hdrBoost: 1.25,
        additive: true,
      });

      // Beat 1-4: Pitch-wine #3D081C collapsing gravitational singularity void core
      d.voidCore = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.r.dark,
        mid: PAL.r.dark,
        core: PAL.r.mid,
        fresnelPower: 2.8,
        hdrBoost: 1.35,
        additive: false,
        depthWrite: false,
      });

      // Beat 3-5: Tilted crosshair photon accretion disc (Gravitational Singularity silhouette)
      d.accretion = ctx.mesh('vortex', 'singularityDisc', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.r.mid,
        hot: PAL.r.core,
        swirlTwist: 3.4,
        spinSpeed: 3.2,
        radialSpeed: -0.95,
        flowStrength: 0.20,
        serration: 0.24,
        hdrBoost: PAL.r.hdr,
        additive: false,
      });

      // Beat 3-5: Depth-softened floor shadow dome (DEPTH_FADE_GLSL seam)
      d.floorShadow = ctx.mesh('dome', 'domeHalf', {
        base: PAL.r.dark,
        rim: PAL.r.mid,
        hot: PAL.r.core,
        fresnelPower: 2.6,
        contactWidth: 0.65,
        hdrBoost: 1.4,
        additive: false,
      });

      // Beat 3: Blistering 3-frame #FFFFFF (3.2x) rose-white diagonal execute cut
      d.execSlash = ctx.mesh('ribbon', 'arcRibbonWide', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 7.5,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });
      d.execCounter = k.lite ? null : ctx.mesh('ribbon', 'arcRibbon', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: -8.0,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Beat 1-2: 4 converging corner brackets (8 bars) + Beat 4: flying vacuum CVs (up to 6x2)
      d.bracketsAndCvs = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 8 + MAX_CVS * 2,
        life: dur,
        hdr: 1.9,
      });

      // Beat 4: Inward CV vacuum ribbon trails (up to 4 desktop / 2 mobile)
      d.vacTrail0 = maxVacTrails > 0 ? ctx.trail({ outer: PAL.r.dark, mid: PAL.r.mid, hot: PAL.cv.gold, scrollSpeed: 6.5, hdrBoost: 2.3, additive: true }) : null;
      d.vacTrail1 = maxVacTrails > 1 ? ctx.trail({ outer: PAL.r.dark, mid: PAL.r.mid, hot: PAL.cv.gold, scrollSpeed: 6.5, hdrBoost: 2.3, additive: true }) : null;
      d.vacTrail2 = maxVacTrails > 2 ? ctx.trail({ outer: PAL.r.dark, mid: PAL.r.mid, hot: PAL.cv.gold, scrollSpeed: 6.5, hdrBoost: 2.3, additive: true }) : null;
      d.vacTrail3 = maxVacTrails > 3 ? ctx.trail({ outer: PAL.r.dark, mid: PAL.r.mid, hot: PAL.cv.gold, scrollSpeed: 6.5, hdrBoost: 2.3, additive: true }) : null;

      // Beat 5: 16 gold-edged offer letters drifting downward from execute slice
      d.offerLetters = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: letterCount,
        life: dur,
        hdr: 1.5,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const liveCaster = d.sid != null ? k.ent(d.sid) : null;
      const liveTarget = d.tid != null ? k.ent(d.tid) : null;

      if (liveCaster && fin(liveCaster.x, liveCaster.y)) {
        k.socketPos(d.sid, 'chest', _v0);
        d.cx = _v0.x;
        d.cy = Math.max(0.65, _v0.y);
        d.cz = _v0.z;
      }
      if (liveTarget && !liveTarget.dead && fin(liveTarget.x, liveTarget.y) && t < holdEnd + 0.04) {
        k.socketPos(d.tid, 'chest', _v1);
        d.tx = _v1.x;
        d.ty = Math.max(0.65, _v1.y);
        d.tz = _v1.z;
        d.txSim = liveTarget.x;
        d.tySim = liveTarget.y;
      }

      // Beat 3 Climax one-shot at exact t = 105ms: optical Einstein lensing + 2-frame rose-black impact accent
      if (dt > 0 && !d.climaxFired && t >= holdEnd) {
        d.climaxFired = true;
        resetImpOpts(d.tx, d.ty, d.tz);
        _impOpts.dur = 0.42;
        _impOpts.washA = PAL.r.dark;
        _impOpts.washB = PAL.r.mid;
        _impOpts.shockwave = 0.42;
        _impOpts.shockDur = 0.34;
        _impOpts.flash = 0.48;
        _impOpts.colorWash = 0.28;
        _impOpts.chroma = 0.022;
        _impOpts.impactFrame = 0.85;
        _impOpts.impactDur = 0.055; // 2-3 frame rose-black high-contrast accent (off under reducedMotion)
        _impOpts.impactMode = 1;
        _impOpts.impactAngle = -0.68;
        _impOpts.blackHoleMass = 0.48; // radial Einstein-ring lensing pulse
        _impOpts.blackHoleRadius = 0.17;
        k.impactPost(_impOpts);
        k.bloomPulse(0.55, 0.28);
        k.lightWorld(d.tx, 1.35, d.tz, PAL.r.hexMid, 18.0, 0.42);
        k.shake(0.20);
        if (d.tid != null) k.pulseRim(d.tid, PAL.r.hexCore, 1.8, 0.35);
      }

      // Kill detection window (105ms..260ms): E-reset briefcase flash + 2 fresh takedown CVs
      if (dt > 0 && !d.killChecked && t >= holdEnd && t <= 0.28) {
        const targetDead = d.explicitKill || !!(liveTarget && (liveTarget.dead || (fin(liveTarget.hp) && liveTarget.hp <= 0)));
        if (targetDead) {
          d.killChecked = true;
          spawnEResetBriefcaseGlint(k, d.sid);
          addCvDossier(k, d.sid, d.txSim, d.tySim, null, 12000, true);
          addCvDossier(k, d.sid, d.txSim + 36, d.tySim + 12, null, 12000, true);
        }
      }

      const preCut = t < holdEnd;
      const holdU = clamp01(t / holdEnd);
      const postCutU = remap(t, holdEnd, sustainEnd);
      const fade = 1.0 - beats.aftermath;

      // 1. Beat 1-2: 900px (9.0m) CV-collection radar sweep ring around Recruiter
      if (d.radarRing) {
        const radOp = pulseEnvelope(t, 0.0, 0.04, 0.14, 0.42) * 0.45;
        if (radOp > 0.01) {
          const radR = lerp(1.2, R_VACUUM_RADIUS_W, easeOutCubic(remap(t, 0.0, 0.26)));
          d.radarRing
            .setVisible(true)
            .setPos(d.cx, 0.045, d.cz)
            .setScale(radR, 1, radR)
            .setOpacity(radOp)
            .setDissolve(smoothstep(0.16, 0.42, t))
            .setTime(t);
        } else {
          d.radarRing.setVisible(false);
        }
      }

      // 2. Beat 1-2 -> Beat 5: Crimson-magenta sniper crosshair framing target chest + 1.2m feet lock
      if (d.crosshair) {
        const cOp = preCut
          ? lerp(0.95, 0.38, beats.holdDip)
          : (1.0 - smoothstep(0.14, 0.55, t)) * 0.92;
        const cSc = preCut
          ? lerp(2.15, 0.85, easeInQuad(holdU))
          : lerp(0.85, 1.85, easeOutExpo(remap(t, holdEnd, 0.28)));
        d.crosshair.mesh.position.set(d.tx, d.ty, d.tz);
        d.crosshair.mesh.lookAt(ctx.cameraPos);
        d.crosshair.setScale(cSc, cSc, 1);
        d.crosshair.setOpacity(cOp);
        d.crosshair.setTime(t * 2.2);
      }

      if (d.feetReticle) {
        const fOp = (preCut ? lerp(0.85, 0.35, beats.holdDip) : fade * 0.85);
        const fSc = preCut ? lerp(1.55, 1.20, easeInQuad(holdU)) * 2.0 : 2.40 * (1.0 - 0.18 * beats.aftermath);
        d.feetReticle
          .setVisible(fOp > 0.01)
          .setPos(d.tx, 0.055, d.tz)
          .setRot(-HALF_PI, 0, t * (preCut ? 2.4 : 1.1))
          .setScale(fSc, fSc, 1)
          .setOpacity(fOp)
          .setTime(t);
      }

      // 3. Beat 1-4: Pitch-wine #3D081C collapsing void core (pinches to pinpoint during 105ms hold -> implodes)
      if (d.voidCore) {
        const coreOp = preCut ? smoothstep(0.0, 0.04, t) * 0.92 : fade * 0.95;
        let coreR;
        if (preCut) {
          coreR = lerp(0.72, 0.14, easeInCubic(holdU));
        } else {
          const snap = easeOutExpo(remap(t, holdEnd, 0.22));
          coreR = lerp(0.14, 0.88, snap) * (1.0 - 0.85 * easeInQuad(postCutU)) * (1.0 - beats.aftermath);
        }
        d.voidCore
          .setVisible(coreOp > 0.01 && coreR > 0.02)
          .setPos(d.tx, d.ty, d.tz)
          .setRot(t * 2.6, t * 3.8, t * 1.9)
          .setScale(coreR, coreR, coreR)
          .setOpacity(coreOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.1, 2.4, beats.climax))
          .setTime(t);
      }

      // 4. Beat 3-5: Tilted crosshair photon accretion disc (curl-flowmap dissolve in Beat 5)
      if (d.accretion) {
        const accOp = preCut ? 0 : smoothstep(holdEnd, holdEnd + 0.03, t) * fade;
        const accR = lerp(0.55, 1.75, easeOutExpo(remap(t, holdEnd, 0.24))) * (1.0 - 0.22 * postCutU);
        d.accretion
          .setVisible(accOp > 0.01)
          .setPos(d.tx, d.ty - 0.12, d.tz)
          .setRot(0.32, d.yawZ + t * 2.2, -0.24)
          .setScale(accR, 1.15, accR)
          .setOpacity(accOp * 0.94)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.65, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      // 5. Beat 3-5: Depth-softened floor shadow dome (DEPTH_FADE_GLSL seam)
      if (d.floorShadow) {
        const shOp = preCut ? smoothstep(0.02, 0.09, t) * 0.35 : fade * 0.72;
        const shR = lerp(1.15, 1.55, easeOutExpo(remap(t, holdEnd, 0.26))) * (1.0 - 0.25 * beats.aftermath);
        d.floorShadow
          .setVisible(shOp > 0.01)
          .setPos(d.tx, 0.02, d.tz)
          .setScale(shR, 0.35 * (1.0 - 0.6 * beats.aftermath), shR)
          .setOpacity(shOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.15, 2.2, beats.climax))
          .setTime(t);
      }

      // 6. Beat 3: Blistering 3-frame #FFFFFF (3.2x) rose-white diagonal execute cut
      if (d.execSlash) {
        const slOp = pulseEnvelope(t, holdEnd - 0.004, holdEnd + 0.018, holdEnd + 0.075, 0.36);
        if (slOp > 0.01) {
          const sw = easeOutExpo(remap(t, holdEnd, 0.22));
          d.execSlash
            .setVisible(true)
            .setPos(d.tx, d.ty + 0.06, d.tz)
            .setRot(0.68, -d.yawZ - 1.4 + sw * 1.9, -0.52)
            .setScale(1.45 + sw * 0.55, 0.85, 1.45 + sw * 0.55)
            .setOpacity(slOp)
            .setDissolve(smoothstep(0.18, 0.36, t))
            .setHdr(PAL.r.hdr)
            .setTime(t);
        } else {
          d.execSlash.setVisible(false);
        }
      }

      if (d.execCounter) {
        const cOp = pulseEnvelope(t, holdEnd + 0.012, holdEnd + 0.032, holdEnd + 0.085, 0.34);
        if (cOp > 0.01) {
          const sw = easeOutExpo(remap(t, holdEnd + 0.012, 0.24));
          d.execCounter
            .setVisible(true)
            .setPos(d.tx, d.ty - 0.05, d.tz)
            .setRot(-0.62, -d.yawZ + 1.1 - sw * 1.8, 0.48)
            .setScale(1.25 + sw * 0.48, 0.72, 1.25 + sw * 0.48)
            .setOpacity(cOp * 0.92)
            .setDissolve(smoothstep(0.19, 0.34, t))
            .setHdr(PAL.r.hdr)
            .setTime(t);
        } else {
          d.execCounter.setVisible(false);
        }
      }

      // 7. Beat 1-2: 4 converging corner brackets + Beat 4: Inward spiraling CV vacuum storm
      if (d.bracketsAndCvs) {
        // 4 corner brackets (indices 0..7)
        const brFade = preCut ? lerp(1.0, 0.35, beats.holdDip) : (1.0 - smoothstep(holdEnd, 0.24, t));
        const brR = preCut ? lerp(1.45, 0.72, easeInQuad(holdU)) : lerp(0.72, 1.85, easeOutExpo(remap(t, holdEnd, 0.24)));
        for (let b = 0; b < 4; b += 1) {
          const baseIdx = b * 2;
          if (brFade <= 0.01) {
            d.bracketsAndCvs.setInstance(baseIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexMid, 0);
            d.bracketsAndCvs.setInstance(baseIdx + 1, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.r.hexMid, 0);
            continue;
          }
          const ang = (b * HALF_PI) + 0.785;
          const bx = d.tx + Math.cos(ang) * brR;
          const bz = d.tz + Math.sin(ang) * brR;
          const col = (!preCut && t < 0.16) ? PAL.r.hexCore : PAL.r.hexMid;
          const hdr = (!preCut && t < 0.16) ? PAL.r.hdr : 1.5;
          // Ground corner arm
          d.bracketsAndCvs.setInstance(baseIdx, bx, 0.12, bz, 0, -ang, 0, 0.08 * brFade, 0.08 * brFade, 0.42 * brFade, col, hdr);
          // Chest corner vertical strut
          d.bracketsAndCvs.setInstance(baseIdx + 1, bx, d.ty, bz, 0, -ang, 0, 0.07 * brFade, 0.44 * brFade, 0.07 * brFade, col, hdr);
        }

        // Vacuumed CVs (indices 8..19): lift 0.6m during 0-105ms hold, then whip inward into Recruiter's chest
        for (let i = 0; i < MAX_CVS; i += 1) {
          const pIdx = 8 + i * 2;
          const gIdx = pIdx + 1;
          const trail = i === 0 ? d.vacTrail0 : i === 1 ? d.vacTrail1 : i === 2 ? d.vacTrail2 : i === 3 ? d.vacTrail3 : null;
          if (i >= d.vacCount) {
            d.bracketsAndCvs.setInstance(pIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexPaper, 0);
            d.bracketsAndCvs.setInstance(gIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexGold, 0);
            if (trail) trail.setVisible(false);
            continue;
          }
          const vx = d.vacX[i];
          const vz = d.vacZ[i];
          const toX = d.cx - vx;
          const toZ = d.cz - vz;
          const vDist = Math.hypot(toX, toZ);
          const vSideX = vDist > 1e-4 ? -toZ / vDist : 1;
          const vSideZ = vDist > 1e-4 ? toX / vDist : 0;
          const bow = Math.min(1.35, Math.max(0.35, vDist * 0.22)) * ((i & 1) ? 1 : -1);

          const startVac = holdEnd + i * 0.035;
          const endVac = startVac + 0.32;

          if (t < startVac) {
            // Beat 1-2: Lift 0.6m off ground and tilt toward Recruiter
            const liftU = easeOutCubic(clamp01(t / holdEnd));
            const py = 0.28 + liftU * 0.60;
            const aimYaw = Math.atan2(toX, toZ);
            d.bracketsAndCvs.setInstance(pIdx, vx, py, vz, 0.55 * liftU, aimYaw, 0, 0.28, 0.025, 0.36, PAL.cv.hexPaper, 1.25);
            d.bracketsAndCvs.setInstance(gIdx, vx, py + 0.025, vz, 0.55 * liftU, aimYaw, 0, 0.24, 0.03, 0.08, PAL.cv.hexGold, 1.85);
            if (trail) trail.setVisible(false);
          } else if (t <= endVac + 0.16) {
            const vu = clamp01((t - startVac) / 0.32);
            const easeV = easeInQuad(vu);
            const arc = Math.sin(easeV * PI);
            const px = lerp(vx, d.cx, easeV) + vSideX * bow * arc;
            const py = lerp(0.88, d.cy, easeV) + 0.72 * arc;
            const pz = lerp(vz, d.cz, easeV) + vSideZ * bow * arc;

            // Pop heal + CDR chime glint as each CV hits Recruiter's chest
            if (dt > 0 && vu >= 1.0 && (d.vacArrivedMask & (1 << i)) === 0) {
              d.vacArrivedMask |= (1 << i);
              k.pulseRim(d.sid, PAL.cv.hexHeal, 1.15, 0.20);
              k.lightWorld(d.cx, d.cy + 0.15, d.cz, PAL.cv.hexGold, 5.5, 0.15);
            }

            if (vu < 1.0) {
              const sc = 1.0 - 0.55 * easeInCubic(vu);
              d.bracketsAndCvs.setInstance(pIdx, px, py, pz, t * 11.0 + i, t * 7.5, t * 6.0, 0.28 * sc, 0.026 * sc, 0.36 * sc, PAL.cv.hexPaper, 1.5);
              d.bracketsAndCvs.setInstance(gIdx, px, py + 0.02, pz, t * 11.0 + i, t * 7.5, t * 6.0, 0.24 * sc, 0.03 * sc, 0.08 * sc, PAL.cv.hexGold, 2.2);
            } else {
              d.bracketsAndCvs.setInstance(pIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexPaper, 0);
              d.bracketsAndCvs.setInstance(gIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexGold, 0);
            }

            if (trail) {
              const trFade = 1.0 - smoothstep(endVac, endVac + 0.16, t);
              const uTail = Math.max(0, easeV - 0.62);
              populateCurvedArcTrail(
                trail,
                vx,
                0.88,
                vz,
                d.cx,
                d.cy,
                d.cz,
                0.72,
                vSideX * bow,
                vSideZ * bow,
                uTail,
                easeV,
                0.20 * trFade,
                ctx.cameraPos,
                k.lite ? 8 : 12,
              );
              trail.setOpacity(trFade * 0.95).setTime(t);
            }
          } else {
            d.bracketsAndCvs.setInstance(pIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexPaper, 0);
            d.bracketsAndCvs.setInstance(gIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexGold, 0);
            if (trail) trail.setVisible(false);
          }
        }
      }

      // 8. Beat 5 (760-1450ms, emerging from execute slice): 16 gold-edged offer letters drifting gently downward
      if (d.offerLetters) {
        const lStart = 0.20;
        const lFade = 1.0 - smoothstep(0.95, dur, t);
        for (let i = 0; i < d.letterCount; i += 1) {
          if (t < lStart || lFade <= 0.01) {
            d.offerLetters.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexPaper, 0);
            continue;
          }
          const hA = hash01(d.baseSeed, i * 4 + 100);
          const hB = hash01(d.baseSeed, i * 4 + 101);
          const hC = hash01(d.baseSeed, i * 4 + 102);
          const hD = hash01(d.baseSeed, i * 4 + 103);
          const lu = clamp01((t - lStart - hA * 0.14) / 1.12);
          if (lu <= 0) {
            d.offerLetters.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0, PAL.cv.hexPaper, 0);
            continue;
          }
          const ang = hB * TWO_PI + lu * 1.1;
          const rOut = (0.35 + hC * 1.55) * easeOutQuad(lu);
          const sway = Math.sin(t * 4.8 + hD * TWO_PI) * 0.22;
          const px = d.tx + Math.cos(ang) * rOut + sway;
          const py = Math.max(0.04, (d.ty + 0.85 + hD * 0.65) - easeInQuad(lu) * (1.75 + hA * 0.45));
          const pz = d.tz + Math.sin(ang) * rOut + Math.cos(t * 4.2 + i) * 0.18;
          const sc = (0.78 + 0.38 * hC) * lFade * smoothstep(0.0, 0.08, lu);
          const isGold = (i % 3 === 0);
          d.offerLetters.setInstance(
            i,
            px,
            py,
            pz,
            Math.sin(t * 3.8 + i) * 0.65,
            ang + t * 1.4,
            Math.cos(t * 4.2 + i) * 0.55,
            0.22 * sc,
            0.02 * sc,
            0.30 * sc,
            isGold ? PAL.cv.hexGold : PAL.cv.hexPaper,
            isGold ? 1.55 : 0.98,
          );
        }
      }
    },
  });

  return true;
}

const r = {
  upgraded: true,
  topology: 'Gravitational Singularity',

  cast(k, m) {
    if (!m) return false;
    if (handleCvEvent(k, m)) return true;
    return castRHeadhunted(k, m, m.x1, m.y1);
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const sid = m && m.sid;
    if (sid != null) {
      const prev = recentRLand.get(sid);
      if (prev && Date.now() - prev < 120) return;
    }
    castRHeadhunted(k, m, x, y);
  },
};

export default { atk, q, w, e, r };

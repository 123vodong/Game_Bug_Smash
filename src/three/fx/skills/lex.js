/**
 * Three.js AAA 3D VFX Module — Lex (`lex`, the Lawyer).
 *
 * Implements locked 3D silhouettes, corporate legal-warfare programmer-office
 * motifs, 3-value HDR selective-bloom palettes (only hot cores > 1.05 cross
 * bloom threshold 1.06), deterministic 5-beat choreography with 50-110 ms
 * pre-impact holds, depth-softened shaders, and zero per-frame heap allocations.
 *
 * Slots:
 *  - AA : Angular Cone       — Heavy navy-and-gold law-tome briefcase cleave + crimson Bleed drop
 *  - Q  : Angular Cone       — Cross-Examination 100-deg triple parchment shear + Bleed ink + shredded clauses
 *  - W  : Architectural Drop — Exhibit A brass-trimmed evidence-folder plinth + wax-seal prism + trip detonation
 *  - E  : Linear Rail        — Subpoena crimson-gold court-summons scroll lance + 4 wax-seal hoops + chest stamp
 *  - R  : Architectural Drop — Closing Argument monumental judge's gavel slam + chained 1.4x Exhibit verdict columns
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
  remap,
  smoothstep,
} from '../vfx-kit/VfxTimeline.js';

const S = 0.01;
const PI = Math.PI;
const HALF_PI = Math.PI * 0.5;
const TAU = Math.PI * 2;
const ARC_MID_THETA = PI * 1.35 * 0.5;
const DEG100_RAD = (100 * PI) / 180;
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa: { dark: '#12203B', mid: '#D4AF37', core: '#FFF5CC', midHex: 0xd4af37, coreHex: 0xfff5cc, hdr: 2.0 },
  q:  { dark: '#152542', mid: '#D4AF37', core: '#FFECE0', midHex: 0xd4af37, coreHex: 0xffece0, hdr: 2.6 },
  w:  { dark: '#2E240B', mid: '#FFE26A', core: '#FFFFFF', midHex: 0xffe26a, coreHex: 0xffffff, hdr: 2.4, tripHdr: 2.6 },
  e:  { dark: '#2B1B0C', mid: '#C99E47', core: '#FFFFFF', midHex: 0xc99e47, coreHex: 0xffffff, hdr: 2.6 },
  r:  { dark: '#3B0E14', mid: '#FF535A', core: '#FFF7CC', midHex: 0xff535a, coreHex: 0xfff7cc, hdr: 3.2 },
  bleed: { dark: '#5C0D12', mid: '#D02A2A', core: '#FF8A80', hex: 0xd02a2a },
  brass: { dark: '#2E240B', mid: '#D4AF37', core: '#FFF5CC', hex: 0xd4af37 },
};

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Objects & Bounded State Maps
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();

const _orig = { x: 0, y: 0, z: 0 };
const _targ = { x: 0, y: 0, z: 0 };
const _dirObj = { x: 0, y: 0, z: 1 };

const _lOpts = {
  cameraPos: null,
  seed: 1,
  jitter: 0.06,
  widthStart: 0.09,
  widthEnd: 0.06,
  archY: 0.14,
};

const _postOpts = {
  worldPos: _v3,
  dur: 0.32,
  washA: '#D4AF37',
  washB: '#FFECE0',
  shockwave: 0,
  shockDur: 0.28,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.055,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

// Bounded live trackers for Q climax handoff & W Exhibit A -> R chain detonations
const MAX_TRACKED_CASTERS = 12;
const MAX_EXHIBITS_PER_CASTER = 3;
const _pendingQ = new Map();       // sid -> { fired: boolean, handle }
const _activeExhibits = new Map(); // sid -> Array<{ oid, x, y, r, handle, seq }>
let _exhibitSeq = 1;

function trimMap(map) {
  if (map.size <= MAX_TRACKED_CASTERS) return;
  const oldestKey = map.keys().next().value;
  if (oldestKey !== undefined) map.delete(oldestKey);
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

function setDirObj(x, y, z) {
  _dirObj.x = x;
  _dirObj.y = y;
  _dirObj.z = z;
  return _dirObj;
}

function triggerPost(
  k,
  wx,
  wy,
  wz,
  dur = 0.30,
  washA = PAL.q.mid,
  washB = PAL.q.core,
  shockwave = 0,
  shockDur = 0.26,
  flash = 0,
  colorWash = 0,
  chroma = 0,
  impactFrame = 0,
  impactDur = 0.052,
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

function readBleedStacks(k, m) {
  if (m && fin(m.n) && m.n > 0) return Math.min(5, Math.max(1, Math.round(m.n)));
  const tid = m && (m.tid ?? m.to ?? m.id);
  if (tid != null) {
    const tags = k.kitTags(tid);
    if (tags && fin(tags.bleed) && tags.bleed > 0) return Math.min(5, Math.max(1, Math.round(tags.bleed)));
    const e = k.ent(tid);
    if (e && e.buffs) {
      const s = String(e.buffs);
      const idx = s.indexOf('bleed:');
      if (idx >= 0) {
        const parsed = parseInt(s.slice(idx + 6), 10);
        if (fin(parsed) && parsed > 0) return Math.min(5, Math.max(1, parsed));
      }
    }
  }
  return 3;
}

function normalizeConeAngleRad(ang) {
  if (!fin(ang) || ang <= 0) return DEG100_RAD;
  // Support either radians (normal sim wire) or degrees (lab overrides)
  return ang > TAU ? (ang * PI) / 180 : ang;
}

// ---------------------------------------------------------------------------
// Exhibit A Lifecycle Helpers (Max 3 Active, Quiet Eviction, Trip & R Chain)
// ---------------------------------------------------------------------------
function spawnExhibitQuietDissolve(k, xSim, ySim, rSim) {
  const wx = xSim * S;
  const wz = ySim * S;
  const R = (rSim || 80) * S;

  k.spawnEffect({
    dur: 0.36,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.10,
    sustainEnd: 0.14,
    hdrPeak: 1.1,
    onInit(ctx) {
      const d = ctx.data;
      d.folder = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: PAL.brass.mid,
        core: PAL.w.mid,
        hdrBoost: 1.0,
        fresnelPower: 2.2,
        additive: false,
      });
      ctx.burstInstanced('box', {
        origin: setOrig(wx, 0.18, wz),
        spreadRadius: R * 0.25,
        count: k.lite ? 3 : 5,
        delay: 0.02,
        life: 0.34,
        speedMin: 0.6,
        speedMax: 1.6,
        upMin: 0.8,
        upMax: 1.8,
        drag: 3.0,
        gravity: 2.0,
        aspectX: 1.2,
        aspectY: 0.08,
        aspectZ: 0.85,
        scaleMin: 0.14,
        scaleMax: 0.24,
        colorA: PAL.w.mid,
        colorB: PAL.w.dark,
        hdr: 1.0,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const f = ctx.data.folder;
      if (!f) return;
      const u = clamp01(t / 0.36);
      f
        .setPos(wx, 0.07 * (1.0 - u), wz)
        .setRot(0, u * 1.4, 0)
        .setScale(0.54 * (1.0 - 0.7 * u), 0.09 * (1.0 - u * 0.8), 0.40 * (1.0 - 0.7 * u))
        .setOpacity(0.75 * (1.0 - u))
        .setDissolve(u)
        .setTime(t);
    },
  });
}

function registerExhibit(k, sid, oid, xSim, ySim, rSim, handle) {
  const key = sid != null ? sid : '__lex_default__';
  let list = _activeExhibits.get(key);
  if (!list) {
    list = [];
    _activeExhibits.set(key, list);
    trimMap(_activeExhibits);
  }
  // Refresh if same oid already tracked
  if (oid != null) {
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].oid === oid) {
        if (list[i].handle && list[i].handle.isAlive()) list[i].handle.stop();
        list[i].x = xSim;
        list[i].y = ySim;
        list[i].r = rSim;
        list[i].handle = handle;
        return list[i];
      }
    }
  }
  // Evict oldest cleanly on 4th Exhibit placement with quiet paper-fold fade
  while (list.length >= MAX_EXHIBITS_PER_CASTER) {
    const evicted = list.shift();
    if (evicted) {
      if (evicted.handle && evicted.handle.isAlive()) evicted.handle.stop();
      spawnExhibitQuietDissolve(k, evicted.x, evicted.y, evicted.r);
    }
  }
  const rec = {
    oid: oid != null ? oid : `ex_${_exhibitSeq++}`,
    x: xSim,
    y: ySim,
    r: rSim || 80,
    handle,
  };
  list.push(rec);
  return rec;
}

function removeExhibit(sid, oid, xSim, ySim) {
  const checkList = (list) => {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const rec = list[i];
      const matchOid = oid != null && rec.oid === oid;
      const matchPos = oid == null && fin(xSim, ySim) && Math.hypot(rec.x - xSim, rec.y - ySim) < 60;
      if (matchOid || matchPos) {
        if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
        list.splice(i, 1);
        return rec;
      }
    }
    return null;
  };
  if (sid != null) {
    const list = _activeExhibits.get(sid);
    if (list) return checkList(list);
  }
  for (const list of _activeExhibits.values()) {
    const found = checkList(list);
    if (found) return found;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Shared Climax / Impact Spawners
// ---------------------------------------------------------------------------
function fireQClimaxOptics(k, ox, oz, dirX, dirZ, lenW) {
  const cx = ox + dirX * lenW * 0.52;
  const cz = oz + dirZ * lenW * 0.52;
  k.bloomPulse(0.42, 0.14);
  k.lightWorld(cx, 0.92, cz, PAL.q.midHex, 7.0, 0.42);
  k.shake(0.06);
  triggerPost(k, cx, 0.72, cz, 0.28, PAL.q.mid, PAL.q.core, 0.22, 0.22, 0.22, 0.10, 0.006, 0, 0.05, 0, Math.atan2(dirZ, dirX));
}

function spawnCrossExamCone(k, m, immediate) {
  const sid = m && m.sid;
  const p = k.me(m);
  const xSim = fin(m && m.x) ? m.x : p.x;
  const ySim = fin(m && m.y) ? m.y : p.y;
  const angXZ = k.ang(m || {});
  const dirX = Math.cos(angXZ);
  const dirZ = Math.sin(angXZ);
  const yaw = Math.atan2(dirX, dirZ);
  const ox = xSim * S;
  const oz = ySim * S;

  const lenW = ((m && fin(m.len) ? m.len : 330)) * S;
  const coneRad = normalizeConeAngleRad(m && m.ang);
  // coneWedge base angle is PI * 0.38 (~68.4 deg); scale width to span exact 100 deg cone cleanly
  const wedgeWidthRatio = clamp01(coneRad / (PI * 0.38)) * 0.38 + 0.94;
  const delaySec = immediate ? 0.02 : Math.max(0.11, ((m && fin(m.delay) ? m.delay : 150)) / 1000);
  const holdStart = immediate ? 0.0 : Math.max(0.03, delaySec - 0.06);
  const holdEnd = delaySec;
  const climaxEnd = holdEnd + 0.09;
  const sustainEnd = holdEnd + 0.27;
  const totalDur = holdEnd + 0.70; // 150ms + 700ms = 850ms exact brief window

  if (!immediate) {
    k.recoil(sid, 'q', 0.7);
    k.pulseRim(sid, PAL.q.midHex, 1.1, 0.25);
  }

  const stateRec = {
    fired: false,
    ox,
    oz,
    dirX,
    dirZ,
    lenW,
    handle: null,
  };

  if (sid != null && !immediate) {
    _pendingQ.set(sid, stateRec);
    trimMap(_pendingQ);
  }

  const clauseCount = k.lite ? 7 : 14;
  const bleedCount = k.lite ? 5 : 10;

  stateRec.handle = k.spawnEffect({
    dur: totalDur,
    buildupEnd: holdStart,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd,
    sustainEnd,
    hdrPeak: PAL.q.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.climaxTriggered = false;

      // Beat 1-3a: 3 stacked gilt legal-binder page tabs fanning at weapon_tip/hand_r
      d.tabs = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 3,
        life: holdEnd + 0.08,
        colorA: PAL.q.mid,
        colorB: PAL.q.core,
        hdr: 1.45,
      });

      // Beat 2: crisp ruled legal-pad margin SDF bezel (low alpha to keep telegraph.js cone clear)
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.q.mid,
        secondary: PAL.q.dark,
        core: PAL.q.core,
        spinDir: 0.4,
        additive: true,
      });

      // Beat 3b-5: Dark navy ink-shadow underside cone (normal blending keeps silhouette crisp with Bloom OFF)
      d.underside = ctx.mesh('solid', 'coneWedge', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        fresnelPower: 2.4,
        contactWidth: 0.6,
        hdrBoost: 0.95,
        additive: false,
        depthWrite: false,
      });

      // Beat 3b-5: 3 staggered vertical-offset parchment blades (y = 0.42 m, 0.68 m, 0.94 m)
      d.bladeLow = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 4.4,
        hdrBoost: 1.55,
        additive: false,
      });
      d.bladeMid = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 5.8,
        hdrBoost: PAL.q.hdr,
        additive: true,
      });
      if (!k.lite) {
        d.bladeTop = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.q.dark,
          mid: PAL.q.mid,
          hot: PAL.q.core,
          scrollSpeed: -5.2,
          hdrBoost: 2.35,
          additive: true,
        });
      }

      // Beat 4: depth-softened floor seam graze rim along the 3.30 m perimeter
      d.graze = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        inner: PAL.q.core,
        hot: PAL.q.core,
        swirlTwist: 1.1,
        spinSpeed: 2.2,
        radialSpeed: 0.6,
        innerFade: 0.55,
        outerFade: 0.98,
        hdrBoost: 1.35,
        additive: false,
      });

      // Beat 4: sharp crimson redline ink Bleed droplets spraying into the 100-deg cone
      ctx.burstInstanced('shard', {
        origin: setOrig(ox + dirX * 0.55, 0.85, oz + dirZ * 0.55),
        dir: setDirObj(dirX, 0.15, dirZ),
        coneSpread: coneRad * 0.92,
        count: bleedCount,
        delay: holdEnd + 0.01,
        life: 0.46,
        speedMin: 3.4,
        speedMax: 7.8,
        upMin: 0.6,
        upMax: 2.2,
        drag: 2.6,
        gravity: 4.2,
        aspectX: 0.72,
        aspectY: 1.15,
        aspectZ: 0.45,
        scaleMin: 0.14,
        scaleMax: 0.25,
        colorA: PAL.bleed.mid,
        colorB: PAL.bleed.dark,
        hdr: 1.55,
      });

      // Beat 5: 14 instanced shredded legal-clause paper strips tumbling slowly (g = -2.0)
      ctx.burstInstanced('box', {
        origin: setOrig(ox + dirX * lenW * 0.45, 0.74, oz + dirZ * lenW * 0.45),
        dir: setDirObj(dirX, 0.25, dirZ),
        coneSpread: coneRad * 0.95,
        spreadRadius: lenW * 0.28,
        count: clauseCount,
        delay: holdEnd + 0.05,
        life: 0.62,
        speedMin: 1.4,
        speedMax: 4.2,
        upMin: 0.8,
        upMax: 2.4,
        drag: 2.8,
        gravity: 2.0,
        aspectX: 1.45,
        aspectY: 0.08,
        aspectZ: 0.44,
        scaleMin: 0.16,
        scaleMax: 0.30,
        colorA: PAL.q.core,
        colorB: PAL.q.mid,
        hdr: 1.35,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;

      // Fire one-shot climax optics at t >= holdEnd if land() has not already fired them
      if (t >= holdEnd && !d.climaxTriggered && !stateRec.fired) {
        d.climaxTriggered = true;
        stateRec.fired = true;
        fireQClimaxOptics(k, ox, oz, dirX, dirZ, lenW);
      }

      // Beat 1-3a: accordion legal binder whipping open at weapon_tip, compressing during 60ms hold
      if (d.tabs) {
        const preVis = t < holdEnd + 0.04;
        if (preVis) {
          if (sid != null) k.socketPos(sid, 'weapon_tip', _v0);
          else _v0.set(ox + dirX * 0.35, 0.88, oz + dirZ * 0.35);
          const openU = easeOutCubic(remap(t, 0, Math.max(0.02, holdStart)));
          const holdCompress = lerp(1.0, 0.15, beats.holdDip);
          const sclPop = smoothstep(0, 0.03, t) * (1.0 - smoothstep(holdEnd, holdEnd + 0.04, t));
          for (let i = 0; i < 3; i += 1) {
            const fanOff = (i - 1) * (0.28 * openU * (1.0 - 0.35 * beats.holdDip));
            const a = angXZ + fanOff;
            const px = _v0.x + Math.cos(a) * (0.22 + 0.18 * openU);
            const py = _v0.y + (i - 1) * 0.10;
            const pz = _v0.z + Math.sin(a) * (0.22 + 0.18 * openU);
            d.tabs.setInstance(
              i,
              px, py, pz,
              0.12 * (i - 1), -a + HALF_PI, 0.18 * openU,
              0.32 * sclPop, 0.04 * sclPop, 0.22 * sclPop,
              i === 1 ? PAL.q.core : PAL.q.mid,
              lerp(0.55, 1.8, holdCompress),
            );
          }
        } else {
          for (let i = 0; i < 3; i += 1) {
            d.tabs.setInstance(i, ox, -5, oz, 0, 0, 0, 0, 0, 0, PAL.q.dark, 0);
          }
        }
      }

      // Beat 2: legal-pad margin SDF bezel (0.14-0.22 low interior alpha so cone telegraph stays clean)
      if (d.bezel) {
        const bzAlpha = (beats.anticipation * 0.18 + beats.telegraph * 0.16) * (1.0 - 0.78 * beats.holdDip);
        const bzScl = lerp(lenW * 0.55, lenW * 0.88, easeOutQuad(remap(t, 0, holdEnd)));
        d.bezel
          .setVisible(bzAlpha > 0.01)
          .setPos(ox + dirX * lenW * 0.42, 0.055, oz + dirZ * lenW * 0.42)
          .setRot(-HALF_PI, yaw, 0)
          .setScale(bzScl, bzScl, 1.0)
          .setOpacity(bzAlpha)
          .setTime(t);
      }

      // Beat 3b-5: Shear cone & 3 staggered parchment blades
      const post = t >= holdEnd;
      const snapU = easeOutExpo(remap(t, holdEnd, holdEnd + 0.085));
      const sweepU = easeOutCubic(remap(t, holdEnd, holdEnd + 0.24));
      const baseRotY = ARC_MID_THETA - angXZ;
      const bladeOp = post ? clamp01(beats.climax * 1.15 + beats.sustain * 0.92) : 0;

      if (d.underside) {
        d.underside
          .setVisible(post && bladeOp > 0.01)
          .setPos(ox, 0.10, oz)
          .setRot(0, yaw, 0)
          .setScale(lenW * wedgeWidthRatio * snapU, lerp(0.55, 1.15, snapU), lenW * 0.94 * snapU)
          .setOpacity(bladeOp * 0.76)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(0.85, 1.02, beats.climax))
          .setTime(t);
      }

      if (d.bladeLow) {
        const r1 = lenW * lerp(0.42, 0.96, snapU);
        const sweepRot = baseRotY + lerp(-0.48, 0.34, sweepU);
        d.bladeLow
          .setVisible(post && bladeOp > 0.01)
          .setPos(ox, 0.42, oz)
          .setRot(0.06, sweepRot, -0.05)
          .setScale(r1, 0.85, r1)
          .setProgress(clamp01(snapU * 1.15))
          .setOpacity(bladeOp * 0.95)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.1, 1.7, beats.climax))
          .setTime(t);
      }

      if (d.bladeMid) {
        const r2 = lenW * lerp(0.48, 1.02, snapU);
        const sweepRot = baseRotY + lerp(-0.62, 0.46, sweepU);
        d.bladeMid
          .setVisible(post && bladeOp > 0.01)
          .setPos(ox, 0.68, oz)
          .setRot(-0.04, sweepRot, 0.06)
          .setScale(r2, 1.05, r2)
          .setProgress(clamp01(snapU * 1.25))
          .setOpacity(bladeOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.45, PAL.q.hdr, beats.climax))
          .setTime(t);
      }

      if (d.bladeTop) {
        const r3 = lenW * lerp(0.38, 0.88, snapU);
        const sweepRot = baseRotY + lerp(0.54, -0.42, sweepU);
        d.bladeTop
          .setVisible(post && bladeOp > 0.01)
          .setPos(ox, 0.94, oz)
          .setRot(0.08, sweepRot, -0.08)
          .setScale(r3, 0.78, r3)
          .setProgress(clamp01(snapU * 1.1))
          .setOpacity(bladeOp * 0.88)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.3, 2.35, beats.climax))
          .setTime(t);
      }

      if (d.graze) {
        const grazeOp = post ? clamp01(beats.climax * 0.75 + beats.sustain * 0.45) * (1.0 - beats.aftermath) : 0;
        const grazeR = lenW * lerp(0.55, 1.0, snapU);
        d.graze
          .setVisible(grazeOp > 0.01)
          .setPos(ox + dirX * lenW * 0.24, 0.05, oz + dirZ * lenW * 0.24)
          .setRot(0, yaw, 0)
          .setScale(grazeR * 0.76, 1.0, grazeR * 0.76)
          .setOpacity(grazeOp)
          .setDissolve(beats.aftermath)
          .setTime(t);
      }
    },
    onDispose() {
      if (sid != null && _pendingQ.get(sid) === stateRec) _pendingQ.delete(sid);
    },
  });
}

function spawnExhibitTrip(k, m, xSim, ySim) {
  const wx = xSim * S;
  const wz = ySim * S;
  const R = ((m && fin(m.r) ? m.r : 80)) * S;
  const tagCount = k.lite ? 5 : 10;
  const bleedCount = k.lite ? 4 : 8;

  k.spawnEffect({
    dur: 0.52,
    buildupEnd: 0.03,
    telegraphEnd: 0.03,
    holdStart: 0.0,
    holdEnd: 0.05, // 50ms snap-open compression before razor paper-cut burst
    climaxEnd: 0.14,
    sustainEnd: 0.22,
    hdrPeak: PAL.w.tripHdr,
    onInit(ctx) {
      const d = ctx.data;
      d.opticsFired = false;

      // Dark-bronze plinth snapping open during 50ms compression
      d.plinth = ctx.mesh('solid', 'box', {
        dark: PAL.w.dark,
        mid: PAL.w.mid,
        core: PAL.w.core,
        hdrBoost: 1.5,
        fresnelPower: 2.1,
        additive: false,
      });

      // Radial razor-edged parchment blades bursting outward
      d.slashA = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 6.0,
        hdrBoost: PAL.w.tripHdr,
        additive: true,
      });
      if (!k.lite) {
        d.slashB = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.w.dark,
          mid: PAL.brass.mid,
          hot: PAL.w.core,
          scrollSpeed: -5.4,
          hdrBoost: 2.2,
          additive: true,
        });
      }

      // Ground brass shock rim (DEPTH_FADE_GLSL floor seam)
      d.shock = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        inner: PAL.w.core,
        hot: PAL.w.core,
        swirlTwist: 1.6,
        spinSpeed: 3.4,
        radialSpeed: 0.85,
        hdrBoost: 1.8,
        additive: false,
      });

      // Crimson Bleed ink burst (+2 Bleed confirmation)
      ctx.burstInstanced('shard', {
        origin: setOrig(wx, 0.42, wz),
        spreadRadius: R * 0.35,
        count: bleedCount,
        delay: 0.05,
        life: 0.40,
        speedMin: 2.2,
        speedMax: 5.4,
        upMin: 1.2,
        upMax: 3.2,
        drag: 2.4,
        gravity: 6.5,
        scaleMin: 0.14,
        scaleMax: 0.24,
        colorA: PAL.bleed.mid,
        colorB: PAL.bleed.dark,
        hdr: 1.6,
      });

      // 10 floating numbered evidence-tag shards drifting upward and alpha-eroding
      ctx.burstInstanced('box', {
        origin: setOrig(wx, 0.26, wz),
        spreadRadius: R * 0.45,
        count: tagCount,
        delay: 0.055,
        life: 0.46,
        speedMin: 1.0,
        speedMax: 3.0,
        upMin: 1.4,
        upMax: 3.0,
        drag: 2.4,
        gravity: 1.6,
        aspectX: 0.82,
        aspectY: 1.12,
        aspectZ: 0.10,
        scaleMin: 0.15,
        scaleMax: 0.26,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 1.5,
      });

      // Wax-seal core glint burst
      ctx.burstInstanced('glint', {
        origin: setOrig(wx, 0.36, wz),
        spreadRadius: R * 0.22,
        count: k.lite ? 5 : 10,
        delay: 0.05,
        life: 0.28,
        speedMin: 1.6,
        speedMax: 4.5,
        upMin: 0.8,
        upMax: 2.6,
        drag: 2.8,
        gravity: 2.0,
        scaleMin: 0.16,
        scaleMax: 0.30,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: PAL.w.tripHdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (t >= 0.05 && !d.opticsFired) {
        d.opticsFired = true;
        k.lightWorld(wx, 0.72, wz, PAL.w.midHex, 8.0, 0.22);
        k.bloomPulse(0.40, 0.12);
        k.shake(0.07);
        triggerPost(k, wx, 0.48, wz, 0.24, PAL.w.mid, PAL.w.core, 0.20, 0.20, 0.22, 0.08, 0, 0, 0.05, 0, 0);
      }

      const post = t >= 0.05;
      const snap = easeOutExpo(remap(t, 0.05, 0.15));

      if (d.plinth) {
        const sq = post ? lerp(1.25, 0.15, beats.aftermath) : lerp(1.0, 0.65, beats.holdDip);
        d.plinth
          .setVisible(!post || beats.aftermath < 0.85)
          .setPos(wx, post ? 0.16 * snap : 0.08, wz)
          .setRot(0, post ? snap * 2.2 : 0, 0)
          .setScale(0.58 * sq, 0.11 * (post ? 1.5 : 0.75), 0.44 * sq)
          .setOpacity(post ? (1.0 - beats.aftermath) * 0.85 : 0.9)
          .setDissolve(post ? beats.aftermath : 0)
          .setHdr(post ? lerp(1.4, PAL.w.tripHdr, beats.climax) : lerp(1.1, 0.28, beats.holdDip))
          .setTime(t);
      }

      if (d.slashA) {
        const sR = lerp(R * 0.35, R * 1.18, snap);
        d.slashA
          .setVisible(post)
          .setPos(wx, 0.44, wz)
          .setRot(0.18, t * 8.5, -0.14)
          .setScale(sR, 0.92, sR)
          .setProgress(snap)
          .setOpacity(post ? clamp01(beats.climax * 1.2 + beats.sustain * 0.8) : 0)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.4, PAL.w.tripHdr, beats.climax))
          .setTime(t);
      }

      if (d.slashB) {
        const sR = lerp(R * 0.28, R * 1.04, snap);
        d.slashB
          .setVisible(post)
          .setPos(wx, 0.72, wz)
          .setRot(-0.22, -t * 9.5 + 1.4, 0.18)
          .setScale(sR, 0.78, sR)
          .setProgress(snap)
          .setOpacity(post ? clamp01(beats.climax + beats.sustain * 0.65) : 0)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.3, 2.2, beats.climax))
          .setTime(t);
      }

      if (d.shock) {
        const rW = lerp(R * 0.35, R * 1.12, snap);
        d.shock
          .setVisible(post)
          .setPos(wx, 0.06, wz)
          .setScale(rW, 1.0, rW)
          .setOpacity(post ? clamp01(beats.climax * 1.1 + beats.sustain * 0.7) * (1.0 - beats.aftermath) : 0)
          .setDissolve(beats.aftermath)
          .setTime(t);
      }
    },
  });
}

function spawnSubpoenaImpact(k, m, xSim, ySim, dirX = 0, dirZ = 1) {
  const wx = xSim * S;
  const wz = ySim * S;
  const hitR = 0.70; // exact 70 px hitRadius

  k.lightWorld(wx, 0.95, wz, PAL.e.midHex, 9.0, 0.24);
  k.bloomPulse(0.45, 0.14);
  k.shake(0.08);
  triggerPost(k, wx, 0.88, wz, 0.28, PAL.e.mid, PAL.e.core, 0.24, 0.22, 0.28, 0.12, 0.008, 0, 0.05, 0, 0);

  k.spawnEffect({
    dur: 0.58,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.02,
    climaxEnd: 0.11,
    sustainEnd: 0.30,
    hdrPeak: PAL.e.hdr,
    onInit(ctx) {
      const d = ctx.data;
      // 2-frame 2.6x court-stamp wax seal squarely on target chest
      d.stamp = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 1.8,
        additive: true,
      });

      // Gold 35% slow ankle ribbon ring wrapping target feet
      d.slowRing = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.core,
        hot: PAL.e.core,
        swirlTwist: 1.8,
        spinSpeed: 2.4,
        radialSpeed: -0.25,
        innerFade: 0.52,
        outerFade: 0.96,
        hdrBoost: 1.35,
        additive: false,
      });

      // +1 crimson Bleed ink flare at chest
      ctx.burstInstanced('shard', {
        origin: setOrig(wx, 0.88, wz),
        dir: setDirObj(-dirX, 0.2, -dirZ),
        coneSpread: 2.1,
        count: k.lite ? 4 : 7,
        delay: 0.01,
        life: 0.42,
        speedMin: 1.8,
        speedMax: 4.4,
        upMin: 0.8,
        upMax: 2.2,
        drag: 2.6,
        gravity: 6.2,
        scaleMin: 0.13,
        scaleMax: 0.22,
        colorA: PAL.bleed.mid,
        colorB: PAL.bleed.dark,
        hdr: 1.55,
      });

      // Crisp brass court-stamp sparks
      ctx.burstInstanced('glint', {
        origin: setOrig(wx, 0.90, wz),
        spreadRadius: 0.24,
        count: k.lite ? 5 : 10,
        delay: 0.01,
        life: 0.30,
        speedMin: 2.0,
        speedMax: 5.2,
        upMin: 0.6,
        upMax: 2.4,
        drag: 3.0,
        gravity: 2.2,
        scaleMin: 0.16,
        scaleMax: 0.30,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: PAL.e.hdr,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const snap = easeOutExpo(remap(t, 0.0, 0.09));
      if (d.stamp) {
        const sScl = lerp(0.45, 1.35, snap);
        d.stamp.mesh.position.set(wx, 0.90, wz);
        d.stamp.mesh.lookAt(wx - dirX, 0.90, wz - dirZ);
        d.stamp.mesh.rotateZ(t * 2.5);
        d.stamp
          .setScale(sScl, sScl, 1.0)
          .setOpacity(clamp01(beats.climax * 1.25 + beats.sustain * 0.45) * (1.0 - beats.aftermath))
          .setTime(t);
      }
      if (d.slowRing) {
        d.slowRing
          .setPos(wx, 0.14, wz)
          .setScale(hitR * lerp(0.75, 1.02, snap), 1.0, hitR * lerp(0.75, 1.02, snap))
          .setOpacity(clamp01(beats.climax * 0.95 + beats.sustain * 0.85) * (1.0 - beats.aftermath))
          .setDissolve(beats.aftermath)
          .setTime(t);
      }
    },
  });
}

function spawnCaseClosedRefund(k, sid) {
  if (sid != null) k.socketPos(sid, 'chest', _v0);
  else _v0.set(0, 0.92, 0);
  const wx = _v0.x;
  const wy = _v0.y;
  const wz = _v0.z;

  k.pulseRim(sid, PAL.brass.hex, 1.65, 0.38);
  k.bloomPulse(0.44, 0.15);
  k.lightWorld(wx, wy + 0.25, wz, PAL.brass.hex, 10.5, 0.28);

  k.spawnEffect({
    dur: 0.68,
    buildupEnd: 0.04,
    telegraphEnd: 0.04,
    holdStart: 0.0,
    holdEnd: 0.05,
    climaxEnd: 0.16,
    sustainEnd: 0.38,
    hdrPeak: 2.4,
    onInit(ctx) {
      const d = ctx.data;
      // Bright #D4AF37 brass "CASE CLOSED" seal ring flashing back onto Lex's chest
      d.seal = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.brass.mid,
        secondary: PAL.brass.dark,
        core: PAL.brass.core,
        spinDir: -2.2,
        additive: true,
      });
      d.halo = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.brass.dark,
        mid: PAL.brass.mid,
        inner: PAL.brass.core,
        hot: PAL.brass.core,
        swirlTwist: 1.5,
        spinSpeed: 3.2,
        radialSpeed: -0.6,
        hdrBoost: 1.9,
        additive: false,
      });
      ctx.burstInstanced('glint', {
        origin: setOrig(wx, wy, wz),
        spreadRadius: 0.35,
        count: k.lite ? 6 : 12,
        delay: 0.04,
        life: 0.45,
        speedMin: 1.4,
        speedMax: 3.8,
        upMin: 1.2,
        upMax: 3.0,
        drag: 2.6,
        gravity: 1.5,
        scaleMin: 0.16,
        scaleMax: 0.28,
        colorA: PAL.brass.core,
        colorB: PAL.brass.mid,
        hdr: 2.2,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      if (sid != null) k.socketPos(sid, 'chest', _v0);
      else _v0.set(wx, wy, wz);
      const snap = easeOutBack(remap(t, 0.04, 0.18));
      if (d.seal) {
        const sc = lerp(1.55, 0.85, clamp01(t / 0.25)) * snap;
        d.seal
          .setPos(_v0.x, _v0.y, _v0.z)
          .setRot(-HALF_PI, 0, t * 2.2)
          .setScale(sc, sc, 1.0)
          .setOpacity(clamp01(beats.climax * 1.2 + beats.sustain * 0.75) * (1.0 - beats.aftermath))
          .setTime(t);
      }
      if (d.halo) {
        d.halo
          .setPos(_v0.x, _v0.y - 0.52, _v0.z)
          .setScale(lerp(1.25, 0.72, clamp01(t / 0.28)), 1.0, lerp(1.25, 0.72, clamp01(t / 0.28)))
          .setOpacity(clamp01(beats.climax + beats.sustain * 0.7) * (1.0 - beats.aftermath))
          .setDissolve(beats.aftermath)
          .setTime(t);
      }
    },
  });
}

function spawnClosingArgument(k, m, xSim, ySim) {
  const sid = m && m.sid;
  const tx = xSim * S;
  const tz = ySim * S;
  const stacks = readBleedStacks(k, m);

  // Snapshot live Exhibit A plinths owned by caster for synchronized 1.4x (112 px) chain detonation
  const liveList = sid != null ? _activeExhibits.get(sid) : null;
  let exCount = 0;
  let ex0x = 0; let ex0z = 0; let ex0r = 1.12;
  let ex1x = 0; let ex1z = 0; let ex1r = 1.12;
  let ex2x = 0; let ex2z = 0; let ex2r = 1.12;

  if (liveList && liveList.length > 0) {
    const cap = k.lite ? 2 : MAX_EXHIBITS_PER_CASTER;
    for (let i = 0; i < liveList.length && exCount < cap; i += 1) {
      const rec = liveList[i];
      if (!rec) continue;
      if (rec.handle && rec.handle.isAlive()) rec.handle.stop();
      const rad = ((rec.r || 80) * 1.4) * S; // exact 1.4x = 112 px = 1.12 m
      if (exCount === 0) { ex0x = rec.x * S; ex0z = rec.y * S; ex0r = rad; }
      else if (exCount === 1) { ex1x = rec.x * S; ex1z = rec.y * S; ex1r = rad; }
      else if (exCount === 2) { ex2x = rec.x * S; ex2z = rec.y * S; ex2r = rad; }
      exCount += 1;
    }
    liveList.length = 0;
  }

  // Compute gavel orientation facing from caster -> target
  const pMe = k.me(m || {});
  const cxSim = fin(m && m.x0) ? m.x0 : pMe.x;
  const cySim = fin(m && m.y0) ? m.y0 : pMe.y;
  const dx = xSim - cxSim;
  const dy = ySim - cySim;
  const dist = Math.hypot(dx, dy);
  const dirX = dist > 1 ? dx / dist : 0;
  const dirZ = dist > 1 ? dy / dist : 1;
  const yaw = Math.atan2(dirX, dirZ);

  const filamentCount = Math.min(k.lite ? 10 : 20, stacks * (k.lite ? 2 : 4));
  const emberCount = k.lite ? 12 : 24;
  const chipCount = k.lite ? 6 : 12;

  k.spawnEffect({
    dur: 1.65,
    buildupEnd: 0.12,
    telegraphEnd: 0.18,
    holdStart: 0.18,
    holdEnd: 0.285, // Exact 105 ms courtroom hush hold [180 ms, 285 ms]
    climaxEnd: 0.38,
    sustainEnd: 0.72,
    hdrPeak: PAL.r.hdr,
    onInit(ctx) {
      const d = ctx.data;
      d.slamFired = false;
      d.chainFired = false;
      d.exCount = exCount;
      d.ex0x = ex0x; d.ex0z = ex0z; d.ex0r = ex0r;
      d.ex1x = ex1x; d.ex1z = ex1z; d.ex1r = ex1r;
      d.ex2x = ex2x; d.ex2z = ex2z; d.ex2r = ex2r;

      // Beat 1-3a: Bleed stack verdict filaments pulling from target torso into 3.4m apex gavel
      d.filaments = ctx.swarmInstanced('shard', {
        mode: 'custom',
        count: filamentCount,
        life: 0.34,
        colorA: PAL.r.mid,
        colorB: PAL.r.core,
        hdr: 2.1,
      });

      // Beat 2-5: Authoritative courtroom seal SDF ring beneath target (persists as cracked brass seal)
      d.seal = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.r.mid,
        secondary: PAL.r.dark,
        core: PAL.r.core,
        spinDir: 1.0,
        additive: true,
      });

      // Beat 3a-5: Monumental 3D Judge's Gavel Head (obsidian-crimson beveled dropMonolith rotated horizontal)
      d.gavelHead = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        fresnelPower: 2.1,
        contactWidth: 0.65,
        hdrBoost: 1.9,
        additive: false,
      });

      // Beat 3a-5: Judge's Gavel Handle Shaft
      d.gavelHandle = ctx.mesh('solid', 'cylinder', {
        dark: PAL.r.dark,
        mid: PAL.brass.mid,
        core: PAL.r.core,
        fresnelPower: 2.3,
        contactWidth: 0.5,
        hdrBoost: 1.5,
        additive: false,
      });

      // Beat 3b-5: Grounded Brass Sounding-Block Anvil beneath target feet (DEPTH_FADE_GLSL seam)
      d.anvil = ctx.mesh('solid', 'cylinder', {
        dark: PAL.brass.dark,
        mid: PAL.brass.mid,
        core: PAL.r.core,
        fresnelPower: 2.0,
        contactWidth: 0.72,
        hdrBoost: 1.65,
        additive: false,
      });

      // Beat 3b-5: Glowing crimson-gold floor fracture seam (DEPTH_FADE_GLSL contact)
      d.fracture = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        inner: PAL.brass.mid,
        hot: PAL.r.core,
        swirlTwist: 2.2,
        spinSpeed: 1.6,
        radialSpeed: 0.55,
        serration: 0.30,
        hdrBoost: 2.1,
        additive: false,
      });

      // Beat 3b-4: Vertical verdict slam column at impact
      d.strikeCol = ctx.mesh('beam', 'beam', {
        dark: PAL.r.dark,
        mid: PAL.r.mid,
        core: PAL.r.core,
        scrollSpeed: 5.5,
        contactWidth: 0.75,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });

      // Beat 3b-4: Scales-of-justice radial shock arcs
      d.shockArcA = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.r.dark,
        mid: PAL.r.mid,
        hot: PAL.r.core,
        scrollSpeed: 5.2,
        hdrBoost: PAL.r.hdr,
        additive: true,
      });
      if (!k.lite) {
        d.shockArcB = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.brass.dark,
          mid: PAL.brass.mid,
          hot: PAL.r.core,
          scrollSpeed: -4.8,
          hdrBoost: 2.4,
          additive: true,
        });
      }

      // Beat 4: 5 radial scales-of-justice shock bars scaled by consumed Bleed stacks (1..5)
      d.scaleRibs = ctx.swarmInstanced('box', {
        mode: 'custom',
        count: 10,
        life: 1.65,
        colorA: PAL.r.mid,
        colorB: PAL.brass.mid,
        hdr: 2.2,
      });

      // Chained live Exhibit A tethers, 1.4x (1.12m) warning rings, and +35ms verdict pillars
      for (let i = 0; i < exCount; i += 1) {
        const exX = i === 0 ? ex0x : (i === 1 ? ex1x : ex2x);
        const exZ = i === 0 ? ex0z : (i === 1 ? ex1z : ex2z);
        const exR = i === 0 ? ex0r : (i === 1 ? ex1r : ex2r);

        const tether = ctx.lightning({
          dark: PAL.brass.dark,
          mid: PAL.brass.mid,
          core: PAL.r.core,
          scrollSpeed: 5.5,
          hdrBoost: 2.0,
          additive: true,
        });
        const ring = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.r.mid,
          secondary: PAL.brass.mid,
          core: PAL.r.core,
          spinDir: -1.4,
          additive: true,
        });
        const pillar = ctx.mesh('beam', 'beam', {
          dark: PAL.r.dark,
          mid: PAL.r.mid,
          core: PAL.r.core,
          scrollSpeed: 6.0,
          contactWidth: 0.70,
          hdrBoost: PAL.r.hdr,
          additive: true,
        });
        ctx.burstInstanced('glint', {
          origin: setOrig(exX, 0.45, exZ),
          spreadRadius: exR * 0.45,
          count: k.lite ? 4 : 8,
          delay: 0.32, // exact +35ms stagger after 285ms slam
          life: 0.55,
          speedMin: 2.0,
          speedMax: 5.2,
          upMin: 1.8,
          upMax: 4.4,
          drag: 2.4,
          gravity: 3.2,
          scaleMin: 0.16,
          scaleMax: 0.30,
          colorA: PAL.r.core,
          colorB: PAL.r.mid,
          hdr: PAL.r.hdr,
        });

        if (i === 0) { d.exTether0 = tether; d.exRing0 = ring; d.exPillar0 = pillar; }
        else if (i === 1) { d.exTether1 = tether; d.exRing1 = ring; d.exPillar1 = pillar; }
        else { d.exTether2 = tether; d.exRing2 = ring; d.exPillar2 = pillar; }
      }

      // Beat 5: 24 crimson-gold verdict embers drifting downward over aftermath
      ctx.burstInstanced('glint', {
        origin: setOrig(tx, 1.45, tz),
        spreadRadius: 1.15,
        count: emberCount,
        delay: 0.29,
        life: 1.32,
        speedMin: 1.2,
        speedMax: 4.8,
        upMin: 0.8,
        upMax: 3.6,
        drag: 2.4,
        gravity: 3.4,
        scaleMin: 0.16,
        scaleMax: 0.32,
        colorA: PAL.r.core,
        colorB: PAL.r.mid,
        hdr: 2.6,
      });

      // Cracked brass floor chips on gavel slam
      ctx.burstInstanced('debris', {
        origin: setOrig(tx, 0.22, tz),
        spreadRadius: 0.55,
        count: chipCount,
        delay: 0.285,
        life: 0.95,
        speedMin: 2.4,
        speedMax: 6.2,
        upMin: 2.0,
        upMax: 5.0,
        drag: 1.9,
        gravity: 11.2,
        scaleMin: 0.16,
        scaleMax: 0.30,
        colorA: PAL.brass.mid,
        colorB: PAL.r.dark,
        hdr: 1.4,
      });
    },
    onUpdate(t, _dt, beats, ctx) {
      const d = ctx.data;
      const preSlam = t < 0.285;
      const slamU = easeOutExpo(remap(t, 0.285, 0.33));
      const postFade = 1.0 - beats.aftermath;

      // Exact t = 285ms 3-frame 3.2x crimson-gold verdict impact frame & seismic shockwave
      if (t >= 0.285 && !d.slamFired) {
        d.slamFired = true;
        k.bloomPulse(0.55, 0.22);
        k.shake(0.18);
        k.lightWorld(tx, 1.35, tz, PAL.r.midHex, 16.0, 0.45);
        triggerPost(k, tx, 0.85, tz, 0.44, PAL.r.mid, PAL.r.core, 0.42, 0.34, 0.55, 0.24, 0.016, 0.92, 0.052, 2, 0);
      }
      // Exact +35ms stagger (t = 320ms) light pulse on chained Exhibits
      if (t >= 0.32 && d.exCount > 0 && !d.chainFired) {
        d.chainFired = true;
        k.lightWorld(d.ex0x, 1.2, d.ex0z, PAL.r.midHex, 11.0, 0.30);
      }

      // Beat 1-3a: Bleed stack crimson filaments pulling upward into 3.4m gavel apex
      if (d.filaments) {
        if (preSlam) {
          const riseU = easeInQuad(remap(t, 0.0, 0.18));
          const implodeU = easeInCubic(remap(t, 0.18, 0.285));
          const rad = lerp(0.95, 0.08, implodeU);
          const fHdr = lerp(2.1, 0.22, beats.holdDip);
          for (let i = 0; i < filamentCount; i += 1) {
            const frac = i / Math.max(1, filamentCount);
            const ang = frac * TAU + t * 5.2;
            const py = lerp(0.75 + (i % 4) * 0.22, 3.35, clamp01(riseU * 0.72 + implodeU * 0.42));
            const px = tx + Math.cos(ang) * rad;
            const pz = tz + Math.sin(ang) * rad;
            const sc = smoothstep(0.0, 0.04, t) * (1.0 - 0.55 * implodeU);
            d.filaments.setInstance(
              i,
              px, py, pz,
              0, -ang, 0.15,
              0.14 * sc, 0.68 * sc, 0.14 * sc,
              (i & 1) ? PAL.r.core : PAL.r.mid,
              fHdr,
            );
          }
        } else {
          for (let i = 0; i < filamentCount; i += 1) {
            d.filaments.setInstance(i, tx, -5, tz, 0, 0, 0, 0, 0, 0, PAL.r.dark, 0);
          }
        }
      }

      // Beat 2-5: Authoritative courtroom seal SDF ring beneath target -> cracked brass aftermath
      if (d.seal) {
        const sealOp = preSlam
          ? clamp01(beats.anticipation * 0.55 + beats.telegraph * 0.82) * lerp(1.0, 0.14, beats.holdDip)
          : clamp01(beats.climax * 1.15 + beats.sustain * 0.62) * (1.0 - smoothstep(0.72, 1.62, t));
        const sealScl = preSlam ? lerp(1.6, 2.35, easeOutQuad(remap(t, 0, 0.18))) : lerp(2.35, 2.75, slamU);
        d.seal
          .setVisible(sealOp > 0.01)
          .setPos(tx, 0.055, tz)
          .setRot(-HALF_PI, 0, preSlam ? t * 1.4 : 0.2)
          .setScale(sealScl, sealScl, 1.0)
          .setOpacity(sealOp)
          .setTime(preSlam ? t : 0.285);
      }

      // Beat 3a-5: Monumental Judge's Gavel (poised at y=3.4m during 105ms hush -> slams vertically onto anvil at 285ms)
      const gavelAppear = smoothstep(0.06, 0.16, t);
      const gavelY = preSlam
        ? lerp(4.1, 3.4, easeOutCubic(remap(t, 0.06, 0.18)))
        : lerp(3.4, 0.22, slamU) + 0.32 * beats.aftermath;
      // Pitch back slightly during 105ms courtroom hush, then snap dead-vertical on slam
      const gavelTilt = preSlam ? lerp(-0.32, -0.44, beats.holdDip) : lerp(-0.44, 0.0, slamU);
      const gavelHdr = preSlam
        ? lerp(1.35, 0.12, beats.holdDip)
        : lerp(1.75, PAL.r.hdr, beats.climax);
      const gavelOp = gavelAppear * (1.0 - smoothstep(0.72, 1.60, t));
      const malletRad = 1.05 * (0.88 + 0.04 * stacks);
      const malletH = 0.82 * (0.90 + 0.03 * stacks);

      if (d.gavelHead) {
        d.gavelHead.mesh.position.set(tx, gavelY, tz);
        d.gavelHead.mesh.lookAt(tx + dirX, gavelY, tz + dirZ);
        d.gavelHead.mesh.rotateX(gavelTilt);
        d.gavelHead
          .setVisible(gavelOp > 0.01)
          .setScale(malletRad, malletH, malletRad)
          .setOpacity(gavelOp)
          .setDissolve(beats.aftermath)
          .setHdr(gavelHdr)
          .setTime(t);
      }

      if (d.gavelHandle) {
        const handleLen = 1.95;
        const midY = gavelY + malletH * 0.78;
        const hx = tx - dirX * (handleLen * 0.52);
        const hz = tz - dirZ * (handleLen * 0.52);
        const hy = midY - Math.sin(gavelTilt) * (handleLen * 0.45);
        d.gavelHandle.mesh.position.set(hx, hy, hz);
        d.gavelHandle.mesh.lookAt(tx, midY, tz);
        d.gavelHandle.mesh.rotateX(HALF_PI);
        d.gavelHandle
          .setVisible(gavelOp > 0.01)
          .setScale(0.26, handleLen, 0.26)
          .setOpacity(gavelOp * 0.95)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.0, 2.2, beats.climax) * (preSlam ? lerp(1.0, 0.15, beats.holdDip) : 1.0))
          .setTime(t);
      }

      // Grounded brass sounding-block anvil under target feet
      if (d.anvil) {
        const anvilVis = t >= 0.12 && postFade > 0.01;
        const anvilH = preSlam ? lerp(0.05, 0.22, smoothstep(0.12, 0.22, t)) : lerp(0.26, 0.18, slamU);
        d.anvil
          .setVisible(anvilVis)
          .setPos(tx, anvilH * 0.5, tz)
          .setScale(1.85, anvilH, 1.85)
          .setOpacity(preSlam ? 0.65 * smoothstep(0.12, 0.20, t) : 0.94 * postFade)
          .setDissolve(beats.aftermath)
          .setHdr(preSlam ? 0.9 : lerp(1.35, 2.5, beats.climax))
          .setTime(t);
      }

      // Glowing floor fracture seam + vertical impact column + radial shock arcs
      if (d.fracture) {
        const fR = lerp(0.85, 2.25 + stacks * 0.14, slamU);
        d.fracture
          .setVisible(!preSlam && postFade > 0.01)
          .setPos(tx, 0.07, tz)
          .setScale(fR, 1.0, fR)
          .setOpacity(clamp01(beats.climax * 1.2 + beats.sustain * 0.85) * postFade)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.5, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      if (d.strikeCol) {
        const colOp = !preSlam ? clamp01(beats.climax * 1.25 + beats.sustain * 0.55) * (1.0 - smoothstep(0.45, 0.85, t)) : 0;
        const colW = lerp(1.4, 2.4, slamU);
        d.strikeCol
          .setVisible(colOp > 0.01)
          .setPos(tx, 0.08, tz)
          .setRot(-HALF_PI, 0, 0)
          .setScale(colW, colW, 4.6)
          .setProgress(clamp01(slamU * 1.2))
          .setOpacity(colOp)
          .setDissolve(smoothstep(0.42, 0.85, t))
          .setHdr(lerp(1.8, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      if (d.shockArcA) {
        const arcOp = !preSlam ? clamp01(beats.climax * 1.2 + beats.sustain * 0.72) * (1.0 - beats.aftermath) : 0;
        const arcR = lerp(0.55, 2.45 + stacks * 0.16, easeOutCubic(remap(t, 0.285, 0.62)));
        d.shockArcA
          .setVisible(arcOp > 0.01)
          .setPos(tx, 0.36, tz)
          .setRot(0.08, t * 4.2, -0.06)
          .setScale(arcR, 1.15, arcR)
          .setProgress(slamU)
          .setOpacity(arcOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.5, PAL.r.hdr, beats.climax))
          .setTime(t);
      }

      if (d.shockArcB) {
        const arcOp = !preSlam ? clamp01(beats.climax + beats.sustain * 0.58) * (1.0 - beats.aftermath) : 0;
        const arcR = lerp(0.42, 1.95 + stacks * 0.12, easeOutCubic(remap(t, 0.285, 0.60)));
        d.shockArcB
          .setVisible(arcOp > 0.01)
          .setPos(tx, 0.72, tz)
          .setRot(-0.10, -t * 5.0 + 1.2, 0.08)
          .setScale(arcR, 0.85, arcR)
          .setProgress(slamU)
          .setOpacity(arcOp)
          .setDissolve(beats.aftermath)
          .setHdr(lerp(1.4, 2.4, beats.climax))
          .setTime(t);
      }

      // 5 radial scales-of-justice shock arcs (pair of 5 inner brass + 5 outer crimson ribs scaled by stacks)
      if (d.scaleRibs) {
        const activePairs = Math.min(5, Math.max(1, stacks));
        if (!preSlam && postFade > 0.02) {
          const waveU = easeOutCubic(remap(t, 0.285, 0.64));
          for (let i = 0; i < 10; i += 1) {
            const pairIdx = i % 5;
            const outer = i >= 5;
            if (pairIdx >= activePairs) {
              d.scaleRibs.setInstance(i, tx, -5, tz, 0, 0, 0, 0, 0, 0, PAL.r.dark, 0);
              continue;
            }
            const ang = (pairIdx / activePairs) * TAU + yaw + (outer ? 0.24 : 0);
            const rad = lerp(0.45, outer ? 2.15 : 1.38, waveU);
            const bx = tx + Math.cos(ang) * rad;
            const bz = tz + Math.sin(ang) * rad;
            const h = (outer ? 0.62 : 0.88) * postFade;
            d.scaleRibs.setInstance(
              i,
              bx, Math.max(0.06, h * 0.45), bz,
              0, -ang, outer ? -0.22 : -0.10,
              0.16 * postFade, Math.max(0.04, h), (outer ? 0.78 : 0.56) * postFade,
              outer ? PAL.r.mid : PAL.brass.mid,
              lerp(1.4, PAL.r.hdr, beats.climax),
            );
          }
        } else {
          for (let i = 0; i < 10; i += 1) {
            d.scaleRibs.setInstance(i, tx, -5, tz, 0, 0, 0, 0, 0, 0, PAL.r.dark, 0);
          }
        }
      }

      // Chained live Exhibit A docket tethers, 1.4x (112 px) warning rings, and +35ms verdict columns
      const chainPost = t >= 0.32;
      const chainSnap = easeOutExpo(remap(t, 0.32, 0.42));
      const chainFade = 1.0 - smoothstep(0.72, 1.55, t);
      _lOpts.cameraPos = ctx.cameraPos;
      _lOpts.seed = (Math.floor(t * 24) + 17) | 0;
      _lOpts.jitter = 0.06;
      _lOpts.widthStart = 0.09;
      _lOpts.widthEnd = 0.05;
      _lOpts.archY = 0.26;

      for (let i = 0; i < d.exCount; i += 1) {
        const exX = i === 0 ? d.ex0x : (i === 1 ? d.ex1x : d.ex2x);
        const exZ = i === 0 ? d.ex0z : (i === 1 ? d.ex1z : d.ex2z);
        const exR = i === 0 ? d.ex0r : (i === 1 ? d.ex1r : d.ex2r);
        const tether = i === 0 ? d.exTether0 : (i === 1 ? d.exTether1 : d.exTether2);
        const ring = i === 0 ? d.exRing0 : (i === 1 ? d.exRing1 : d.exRing2);
        const pillar = i === 0 ? d.exPillar0 : (i === 1 ? d.exPillar1 : d.exPillar2);

        if (tether) {
          if (t < 0.38) {
            _v0.set(tx, 0.90, tz);
            _v1.set(exX, 0.35, exZ);
            _lOpts.seed = (Math.floor(t * 24) + i * 31 + 7) | 0;
            tether
              .update(_v0, _v1, _lOpts)
              .setOpacity(smoothstep(0.02, 0.10, t) * (1.0 - smoothstep(0.28, 0.38, t)))
              .setHdr(preSlam ? lerp(1.6, 0.35, beats.holdDip) : 2.6)
              .setTime(t);
          } else {
            tether.setVisible(false);
          }
        }

        if (ring) {
          const rOp = !chainPost
            ? smoothstep(0.02, 0.10, t) * 0.72 * lerp(1.0, 0.25, beats.holdDip)
            : 0.95 * chainFade;
          ring
            .setVisible(rOp > 0.01)
            .setPos(exX, 0.06, exZ)
            .setRot(-HALF_PI, 0, t * -1.8)
            .setScale(exR * 2.0, exR * 2.0, 1.0) // exact 1.4x = 112 px radius
            .setOpacity(rOp)
            .setTime(t);
        }

        if (pillar) {
          const pOp = chainPost ? clamp01(chainSnap * 1.15) * chainFade : 0;
          const pW = exR * 2.2 * lerp(0.5, 1.0, chainSnap);
          pillar
            .setVisible(pOp > 0.01)
            .setPos(exX, 0.06, exZ)
            .setRot(-HALF_PI, 0, 0)
            .setScale(pW, pW, 3.6 * lerp(0.3, 1.0, chainSnap))
            .setProgress(chainSnap)
            .setOpacity(pOp)
            .setDissolve(smoothstep(0.72, 1.55, t))
            .setHdr(lerp(1.6, PAL.r.hdr, 1.0 - smoothstep(0.32, 0.50, t)))
            .setTime(t);
        }
      }
    },
  });
}

// ===========================================================================
// Exported Champion Skill Contract (`atk`, `q`, `w`, `e`, `r`)
// ===========================================================================
const atk = {
  upgraded: true,
  topology: 'Angular Cone',

  fire(k, a, fromPos, toPos) {
    const sid = a && a.f;
    if (fromPos) _v0.copy(fromPos);
    else k.socketPos(sid, 'weapon_tip', _v0);
    const fx = _v0.x;
    const fy = Math.max(0.55, _v0.y);
    const fz = _v0.z;

    let dx = 0;
    let dz = 1;
    let dist = 1.25;
    if (toPos) {
      dx = toPos.x - fx;
      dz = toPos.z - fz;
      const dLen = Math.hypot(dx, dz);
      if (dLen > 1e-4) {
        dx /= dLen;
        dz /= dLen;
        dist = Math.min(1.38, Math.max(0.90, dLen));
      } else {
        k.socketBasis(sid, 'hand_r', _v1, _dir);
        dx = _dir.x;
        dz = _dir.z;
      }
    } else {
      k.socketBasis(sid, 'hand_r', _v1, _dir);
      dx = _dir.x;
      dz = _dir.z;
    }

    const angXZ = Math.atan2(dz, dx);
    const yaw = Math.atan2(dx, dz);
    const reach = Math.min(1.35, Math.max(1.05, dist));
    const fleckCount = k.lite ? 4 : 6;

    // Beat 1: briefcase heft pullback + warm gold Fresnel rim pulse
    k.recoil(sid, 'atk', 0.45);
    k.pulseRim(sid, PAL.aa.midHex, 0.72, 0.18);

    k.spawnEffect({
      dur: 0.46,
      buildupEnd: 0.070,
      telegraphEnd: 0.070,
      holdStart: 0.070,
      holdEnd: 0.115, // Exact 45 ms briefcase heft hold [70 ms, 115 ms]
      climaxEnd: 0.210,
      sustainEnd: 0.250,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        const d = ctx.data;

        // Beat 1: warm #D4AF37 brass latch glint tightening on weapon_tip
        d.glint = ctx.mesh('solid', 'shard', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          hdrBoost: 1.8,
          additive: true,
        });

        // Beat 2-4: Dark #12203B navy contrast backing (keeps cleave silhouette crisp with Bloom OFF)
        d.backing = ctx.mesh('solid', 'coneWedge', {
          dark: PAL.aa.dark,
          mid: PAL.aa.mid,
          core: PAL.aa.core,
          fresnelPower: 2.5,
          hdrBoost: 0.95,
          additive: false,
          depthWrite: false,
        });

        // Beat 2-4: Gilded #D4AF37 legal-pad edge ribbon (normal-blended body)
        d.padEdge = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.aa.dark,
          mid: PAL.aa.mid,
          hot: PAL.aa.core,
          scrollSpeed: 4.8,
          hdrBoost: 1.45,
          additive: false,
        });

        // Beat 2-4: Hot 2.0x #FFF5CC leading razor line
        d.razor = ctx.mesh('ribbon', 'arcRibbon', {
          outer: PAL.aa.dark,
          mid: PAL.aa.mid,
          hot: PAL.aa.core,
          scrollSpeed: 6.2,
          hdrBoost: PAL.aa.hdr,
          additive: true,
        });

        // Beat 4-5: 6 instanced gilt paper flecks fluttering with g = -2 drag
        ctx.burstInstanced('shard', {
          origin: setOrig(fx + dx * reach * 0.55, fy, fz + dz * reach * 0.55),
          dir: setDirObj(dx, 0.2, dz),
          coneSpread: 1.9,
          spreadRadius: 0.30,
          count: fleckCount,
          delay: 0.14,
          life: 0.32,
          speedMin: 1.2,
          speedMax: 3.4,
          upMin: 0.5,
          upMax: 1.6,
          drag: 2.6,
          gravity: 2.0,
          aspectX: 1.35,
          aspectY: 0.85,
          aspectZ: 0.14,
          scaleMin: 0.12,
          scaleMax: 0.22,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: 1.4,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const pre = t < 0.115;

        if (d.glint) {
          if (pre) {
            if (sid != null) k.socketPos(sid, 'weapon_tip', _v1);
            else _v1.set(fx, fy, fz);
            const gScl = lerp(0.10, 0.34, beats.anticipation) * lerp(1.0, 0.48, beats.holdDip);
            d.glint
              .setVisible(gScl > 0.01)
              .setPos(_v1.x, _v1.y, _v1.z)
              .setRot(0.3, yaw + t * 5.0, 0.4)
              .setScale(gScl, gScl * 1.4, gScl)
              .setOpacity(0.9 * lerp(1.0, 0.25, beats.holdDip))
              .setHdr(lerp(1.4, 0.4, beats.holdDip))
              .setTime(t);
          } else {
            d.glint.setVisible(false);
          }
        }

        const swingU = easeOutExpo(remap(t, 0.115, 0.210));
        const op = !pre ? clamp01(beats.climax * 1.15 + beats.sustain * 0.9) : 0;
        const baseRotY = ARC_MID_THETA - angXZ;
        const chopRotY = baseRotY + lerp(-0.58, 0.42, swingU);
        const chopPitch = lerp(0.28, -0.22, swingU);

        if (d.backing) {
          d.backing
            .setVisible(!pre && op > 0.01)
            .setPos(fx, fy - 0.14, fz)
            .setRot(chopPitch * 0.5, yaw, 0)
            .setScale(reach * 1.18 * swingU, 0.62, reach * 0.96 * swingU)
            .setOpacity(op * 0.72)
            .setDissolve(beats.aftermath)
            .setHdr(0.95)
            .setTime(t);
        }

        if (d.padEdge) {
          d.padEdge
            .setVisible(!pre && op > 0.01)
            .setPos(fx, fy, fz)
            .setRot(chopPitch, chopRotY, 0.14)
            .setScale(reach * lerp(0.62, 1.0, swingU), 0.75, reach * lerp(0.62, 1.0, swingU))
            .setProgress(swingU)
            .setOpacity(op * 0.95)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.1, 1.55, beats.climax))
            .setTime(t);
        }

        if (d.razor) {
          d.razor
            .setVisible(!pre && op > 0.01)
            .setPos(fx, fy + 0.04, fz)
            .setRot(chopPitch, chopRotY + 0.06, 0.14)
            .setScale(reach * lerp(0.68, 1.04, swingU), 0.42, reach * lerp(0.68, 1.04, swingU))
            .setProgress(swingU)
            .setOpacity(op)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.3, PAL.aa.hdr, beats.climax))
            .setTime(t);
        }
      },
    });
  },

  hit(k, a, hitPos) {
    if (!hitPos) return;
    const hx = hitPos.x;
    const hy = Math.max(0.55, hitPos.y);
    const hz = hitPos.z;
    const tid = a && a.t;

    if (tid != null) k.pulseRim(tid, PAL.bleed.hex, 0.75, 0.16);
    k.lightWorld(hx, hy + 0.15, hz, PAL.aa.midHex, 5.5, 0.14);

    k.spawnEffect({
      dur: 0.30,
      buildupEnd: 0.01,
      telegraphEnd: 0.01,
      holdStart: 0.0,
      holdEnd: 0.015,
      climaxEnd: 0.075,
      sustainEnd: 0.12,
      hdrPeak: PAL.aa.hdr,
      onInit(ctx) {
        // 1-frame brass-gold impact spark (starGlint billboard) at target chest
        ctx.burstInstanced('glint', {
          origin: setOrig(hx, hy, hz),
          spreadRadius: 0.08,
          count: k.lite ? 3 : 5,
          delay: 0.0,
          life: 0.16,
          speedMin: 1.4,
          speedMax: 3.6,
          upMin: 0.4,
          upMax: 1.6,
          drag: 3.5,
          gravity: 2.0,
          scaleMin: 0.18,
          scaleMax: 0.34,
          colorA: PAL.aa.core,
          colorB: PAL.aa.mid,
          hdr: PAL.aa.hdr,
        });

        // 1 crisp crimson #D02A2A legal-ink Bleed droplet confirming kit.bleed stack increment
        ctx.burstInstanced('shard', {
          origin: setOrig(hx, hy, hz),
          spreadRadius: 0.06,
          count: 1,
          delay: 0.01,
          life: 0.28,
          speedMin: 0.8,
          speedMax: 1.4,
          upMin: 1.2,
          upMax: 1.8,
          drag: 2.0,
          gravity: 7.5,
          aspectX: 0.85,
          aspectY: 1.35,
          aspectZ: 0.85,
          scaleMin: 0.20,
          scaleMax: 0.24,
          colorA: PAL.bleed.mid,
          colorB: PAL.bleed.dark,
          hdr: 1.45,
        });
      },
    });
  },
};

const q = {
  upgraded: true,
  topology: 'Angular Cone',

  cast(k, m) {
    if (!m) return false;
    if (m.k === 'hit') return true;
    spawnCrossExamCone(k, m, false);
    // Preserve authoritative router.js telegraph.js 100-deg cone footprint + land() callback
    return false;
  },

  land(k, m, x, y) {
    const sid = m && m.sid;
    const pending = sid != null ? _pendingQ.get(sid) : null;
    if (pending && pending.handle && pending.handle.isAlive()) {
      if (!pending.fired) {
        pending.fired = true;
        fireQClimaxOptics(k, pending.ox, pending.oz, pending.dirX, pending.dirZ, pending.lenW);
      }
      return;
    }
    // Standalone land() invocation (e.g. direct harness check)
    if (m || fin(x, y)) {
      spawnCrossExamCone(k, m || { x, y, len: 330, ang: DEG100_RAD, delay: 0 }, true);
    }
  },
};

const w = {
  upgraded: true,
  topology: 'Architectural Drop',

  cast(k, m) {
    if (!m) return false;
    const sid = m.sid;

    if (m.k === 'pinBoom' || (m.k === 'objEnd' && m.boom)) {
      const removed = removeExhibit(sid, m.oid, m.x, m.y);
      const px = fin(m.x) ? m.x : (removed ? removed.x : k.at(m).x);
      const py = fin(m.y) ? m.y : (removed ? removed.y : k.at(m).y);
      if (fin(px, py)) spawnExhibitTrip(k, m, px, py);
      return false;
    }
    if (m.k === 'objEnd') {
      const removed = removeExhibit(sid, m.oid, m.x, m.y);
      if (removed) spawnExhibitQuietDissolve(k, removed.x, removed.y, removed.r);
      return false;
    }
    if (m.k === 'circle') {
      return false;
    }

    const p = k.at(m);
    if (!fin(p.x, p.y)) return false;
    const tx = p.x * S;
    const tz = p.y * S;
    const R = ((fin(m.r) ? m.r : 80)) * S; // exact 80 px = 0.80 m
    const armSec = 0.40;                   // exact 400 ms arming window
    const holdStart = 0.35;                // exact 50 ms evidence-stamp compression hold [350ms, 400ms]
    const hideSec = Math.max(0.8, (fin(m.hiddenAfterMs) ? m.hiddenAfterMs : 2000) / 1000);
    const totalDur = hideSec + 0.38;

    // Resolve hand_l launch socket for Beat 1 parabolic folder toss
    if (sid != null) k.socketPos(sid, 'hand_l', _v0);
    else _v0.set(tx, 1.15, tz - 1.2);
    const sx = _v0.x;
    const sy = Math.max(0.75, _v0.y);
    const sz = _v0.z;

    k.recoil(sid, 'w', 0.45);
    k.pulseRim(sid, PAL.w.midHex, 0.9, 0.22);

    const handle = k.spawnEffect({
      dur: totalDur,
      buildupEnd: 0.08,
      telegraphEnd: holdStart,
      holdStart,
      holdEnd: armSec,
      climaxEnd: armSec + 0.14,
      sustainEnd: hideSec,
      hdrPeak: PAL.w.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.armFlashFired = false;

        // Beat 1-5: Sculpted dark-bronze (#2E240B) beveled evidence-folder plinth
        d.folder = ctx.mesh('solid', 'box', {
          dark: PAL.w.dark,
          mid: PAL.brass.mid,
          core: PAL.w.mid,
          fresnelPower: 2.1,
          contactWidth: 0.55,
          hdrBoost: 1.45,
          additive: false,
        });

        // Beat 1-5: Floating glowing yellow "EXHIBIT" wax-seal prism (0.32 m height)
        d.sealPrism = ctx.mesh('solid', 'icosahedron', {
          dark: PAL.w.dark,
          mid: PAL.w.mid,
          core: PAL.w.core,
          fresnelPower: 1.9,
          hdrBoost: PAL.w.hdr,
          additive: true,
        });

        // Beat 2-4: SDF brass evidence-stamp perimeter ring ticking inward over armMs: 400ms
        d.stampRing = ctx.mesh('sigil', 'plane', {
          style: 1,
          primary: PAL.w.mid,
          secondary: PAL.w.dark,
          core: PAL.w.core,
          spinDir: 1.2,
          additive: true,
        });

        // Beat 3b-4: Circular brass base rim (DEPTH_FADE_GLSL floor seam)
        d.baseRim = ctx.mesh('vortex', 'polarRing', {
          outer: PAL.w.dark,
          mid: PAL.w.mid,
          inner: PAL.w.core,
          hot: PAL.w.core,
          swirlTwist: 1.0,
          spinSpeed: 1.2,
          radialSpeed: -0.2,
          innerFade: 0.58,
          outerFade: 0.98,
          hdrBoost: 1.4,
          additive: false,
        });

        // Beat 3b: 2.4x wax-seal arm-lock flash sparkles at exact t = 400ms
        ctx.burstInstanced('glint', {
          origin: setOrig(tx, 0.28, tz),
          spreadRadius: R * 0.28,
          count: k.lite ? 4 : 8,
          delay: armSec,
          life: 0.28,
          speedMin: 1.2,
          speedMax: 3.2,
          upMin: 0.8,
          upMax: 2.2,
          drag: 3.0,
          gravity: 1.8,
          scaleMin: 0.14,
          scaleMax: 0.26,
          colorA: PAL.w.core,
          colorB: PAL.w.mid,
          hdr: PAL.w.hdr,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const armed = t >= armSec;
        const tossU = easeOutCubic(remap(t, 0.0, 0.14));
        const stealthFade = 1.0 - beats.aftermath;

        if (armed && !d.armFlashFired) {
          d.armFlashFired = true;
          k.lightWorld(tx, 0.55, tz, PAL.w.midHex, 6.5, 0.22);
          k.bloomPulse(0.36, 0.10);
        }

        // Parabolic toss arc from hand_l -> floor plinth -> 50ms compression -> armed settle
        const px = lerp(sx, tx, tossU);
        const pz = lerp(sz, tz, tossU);
        const pyToss = lerp(sy, 0.07, tossU) + Math.sin(tossU * PI) * 1.15;
        const compY = !armed ? lerp(1.0, 0.72, beats.holdDip) : lerp(0.72, 1.0, easeOutBack(remap(t, armSec, armSec + 0.12)));

        if (d.folder) {
          d.folder
            .setPos(px, tossU < 1 ? pyToss : 0.065 * compY, pz)
            .setRot((1.0 - tossU) * 1.6, (1.0 - tossU) * 3.1, 0)
            .setScale(0.60, 0.11 * compY, 0.46)
            .setOpacity(0.92 * stealthFade)
            .setDissolve(beats.aftermath)
            .setHdr(armed ? lerp(1.25, PAL.w.hdr, beats.climax) : lerp(1.05, 0.25, beats.holdDip))
            .setTime(t);
        }

        if (d.sealPrism) {
          const hoverY = tossU < 1 ? pyToss + 0.16 : 0.32 + Math.sin(t * 4.5) * 0.04;
          const pScl = armed ? lerp(0.28, 0.22, clamp01((t - armSec) / 0.16)) : lerp(0.18, 0.12, beats.holdDip);
          d.sealPrism
            .setPos(px, hoverY, pz)
            .setRot(0.4, t * 2.2, 0.3)
            .setScale(pScl, pScl * 1.15, pScl)
            .setOpacity(0.95 * stealthFade)
            .setDissolve(beats.aftermath)
            .setHdr(armed ? lerp(1.55, PAL.w.hdr, beats.climax) : lerp(1.2, 0.22, beats.holdDip))
            .setTime(t);
        }

        if (d.stampRing) {
          // Ticks inward from 1.16*R -> exact R over 400ms arming window
          const tickR = !armed ? lerp(R * 1.16, R, remap(t, 0.0, armSec)) : R;
          const ringOp = !armed
            ? clamp01(0.32 + 0.45 * remap(t, 0.0, holdStart)) * lerp(1.0, 0.20, beats.holdDip)
            : clamp01(beats.climax * 1.1 + 0.34) * stealthFade;
          d.stampRing
            .setVisible(ringOp > 0.01)
            .setPos(tx, 0.055, tz)
            .setRot(-HALF_PI, 0, t * (armed ? 0.8 : 2.6))
            .setScale(tickR * 2.0, tickR * 2.0, 1.0)
            .setOpacity(ringOp)
            .setTime(t);
        }

        if (d.baseRim) {
          const rimOp = armed ? clamp01(beats.climax * 1.05 + 0.42) * stealthFade : 0;
          d.baseRim
            .setVisible(rimOp > 0.01)
            .setPos(tx, 0.05, tz)
            .setScale(R, 1.0, R)
            .setOpacity(rimOp)
            .setDissolve(beats.aftermath)
            .setTime(t);
        }
      },
    });

    registerExhibit(k, sid, m.oid, p.x, p.y, fin(m.r) ? m.r : 80, handle);
    // Preserve objects.js persistent stealth pin & telegraph.js boundary
    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    removeExhibit(m && m.sid, m && m.oid, x, y);
    spawnExhibitTrip(k, m || { r: 80 }, x, y);
  },
};

const e = {
  upgraded: true,
  topology: 'Linear Rail',

  cast(k, m) {
    if (!m) return false;
    const sid = m.sid;

    if (m.k === 'hit') {
      const p = m.id != null ? k.ent(m.id) : null;
      const hx = p && fin(p.x) ? p.x : k.at(m).x;
      const hy = p && fin(p.y) ? p.y : k.at(m).y;
      if (fin(hx, hy)) spawnSubpoenaImpact(k, m, hx, hy, 0, 1);
      return true;
    }

    if (m.k !== 'dash' && !fin(m.x0, m.y0, m.x1, m.y1)) {
      return false;
    }

    const pMe = k.me(m);
    const x0Sim = fin(m.x0) ? m.x0 : pMe.x;
    const y0Sim = fin(m.y0) ? m.y0 : pMe.y;
    const x1Sim = fin(m.x1) ? m.x1 : (fin(m.x) ? m.x : x0Sim + 300);
    const y1Sim = fin(m.y1) ? m.y1 : (fin(m.y) ? m.y : y0Sim);

    const dxSim = x1Sim - x0Sim;
    const dySim = y1Sim - y0Sim;
    const distSim = Math.max(40, Math.hypot(dxSim, dySim));
    const dirX = dxSim / distSim;
    const dirZ = dySim / distSim;
    const yaw = Math.atan2(dirX, dirZ);

    const wx0 = x0Sim * S;
    const wz0 = y0Sim * S;
    const wx1 = x1Sim * S;
    const wz1 = y1Sim * S;
    const distW = distSim * S;
    const hitW = 0.70; // exact 70 px half-width summons corridor

    // Beat 1: hand_r unroll recoil + crimson-gold rim pulse + authoritative 70px guideline flash
    k.recoil(sid, 'e', 0.6);
    k.pulseRim(sid, PAL.e.midHex, 1.15, 0.28);
    k.line(x0Sim, y0Sim, dirX, dirZ, distSim, 140, PAL.e.midHex, 0.22, 0.18);

    const hoopCount = k.lite ? 2 : 4;

    k.spawnEffect({
      dur: 0.82,
      buildupEnd: 0.05,
      telegraphEnd: 0.05,
      holdStart: 0.0,
      holdEnd: 0.05, // Exact 50 ms wax-seal snap hold
      climaxEnd: 0.17,
      sustainEnd: 0.34,
      hdrPeak: PAL.e.hdr,
      onInit(ctx) {
        const d = ctx.data;
        d.impactFired = false;
        d.hoopCount = hoopCount;

        // Beat 1: inward golden bracket contraction around origin feet
        d.originBracket = ctx.mesh('sigil', 'plane', {
          style: 5,
          primary: PAL.e.mid,
          secondary: PAL.e.dark,
          core: PAL.e.core,
          spinDir: -1.6,
          additive: true,
        });

        // Beat 3-5: Dark-bronze contrast scroll-lance body (keeps Linear Rail crisp with Bloom OFF)
        d.railDark = ctx.mesh('beam', 'beam', {
          dark: PAL.e.dark,
          mid: PAL.e.mid,
          core: PAL.e.mid,
          scrollSpeed: 4.5,
          contactWidth: 0.45,
          hdrBoost: 0.95,
          additive: false,
        });

        // Beat 3-5: Collimated crimson-gold court-summons scroll lance (2.6x HDR core)
        d.railHot = ctx.mesh('beam', 'beam', {
          dark: PAL.e.dark,
          mid: PAL.e.mid,
          core: PAL.e.core,
          scrollSpeed: 7.2,
          contactWidth: 0.55,
          hdrBoost: PAL.e.hdr,
          additive: true,
        });

        // Beat 4: 4 (2 on lite) spinning beveled wax-seal accelerator hoops spaced evenly along rail
        d.hoop0 = ctx.mesh('ribbon', 'muzzleRing', {
          outer: PAL.e.dark, mid: PAL.e.mid, hot: PAL.e.core, scrollSpeed: 5.0, hdrBoost: 2.1, additive: true,
        });
        d.hoop1 = ctx.mesh('ribbon', 'muzzleRing', {
          outer: PAL.e.dark, mid: PAL.e.mid, hot: PAL.e.core, scrollSpeed: -5.0, hdrBoost: 2.1, additive: true,
        });
        if (hoopCount >= 4) {
          d.hoop2 = ctx.mesh('ribbon', 'muzzleRing', {
            outer: PAL.e.dark, mid: PAL.e.mid, hot: PAL.e.core, scrollSpeed: 5.5, hdrBoost: 2.2, additive: true,
          });
          d.hoop3 = ctx.mesh('ribbon', 'muzzleRing', {
            outer: PAL.e.dark, mid: PAL.e.mid, hot: PAL.e.core, scrollSpeed: -5.5, hdrBoost: 2.2, additive: true,
          });
        }

        // Beat 4-5: dynamic golden court ribbon trail anchored to transit chest
        d.trail = ctx.trail({
          outer: PAL.e.dark,
          mid: PAL.e.mid,
          hot: PAL.e.core,
          scrollSpeed: 3.6,
          hdrBoost: 1.9,
          additive: true,
        });
        if (d.trail) {
          _v0.set(wx0, 0.85, wz0);
          d.trail.reset(_v0);
        }

        // Beat 3-5: arrival court-stamp seal & slow ankle ring at (wx1, wz1)
        d.stamp = ctx.mesh('sigil', 'plane', {
          style: 1,
          primary: PAL.e.mid,
          secondary: PAL.e.dark,
          core: PAL.e.core,
          spinDir: 2.0,
          additive: true,
        });
        d.slowRing = ctx.mesh('vortex', 'polarRing', {
          outer: PAL.e.dark,
          mid: PAL.e.mid,
          inner: PAL.e.core,
          hot: PAL.e.core,
          swirlTwist: 1.8,
          spinSpeed: 2.6,
          radialSpeed: -0.2,
          innerFade: 0.52,
          outerFade: 0.96,
          hdrBoost: 1.4,
          additive: false,
        });

        // +1 crimson Bleed ink flare at arrival chest
        ctx.burstInstanced('shard', {
          origin: setOrig(wx1, 0.88, wz1),
          dir: setDirObj(-dirX, 0.2, -dirZ),
          coneSpread: 2.0,
          count: k.lite ? 4 : 7,
          delay: 0.11,
          life: 0.44,
          speedMin: 1.8,
          speedMax: 4.5,
          upMin: 0.8,
          upMax: 2.2,
          drag: 2.5,
          gravity: 6.2,
          scaleMin: 0.13,
          scaleMax: 0.22,
          colorA: PAL.bleed.mid,
          colorB: PAL.bleed.dark,
          hdr: 1.6,
        });

        // Wax-seal chest-stamp glints at arrival
        ctx.burstInstanced('glint', {
          origin: setOrig(wx1, 0.90, wz1),
          spreadRadius: 0.24,
          count: k.lite ? 5 : 10,
          delay: 0.105,
          life: 0.34,
          speedMin: 2.0,
          speedMax: 5.4,
          upMin: 0.6,
          upMax: 2.4,
          drag: 2.9,
          gravity: 2.2,
          scaleMin: 0.16,
          scaleMax: 0.30,
          colorA: PAL.e.core,
          colorB: PAL.e.mid,
          hdr: PAL.e.hdr,
        });
      },
      onUpdate(t, _dt, beats, ctx) {
        const d = ctx.data;
        const launched = t >= 0.05;
        const flightU = easeOutExpo(remap(t, 0.05, 0.13));
        const arrived = t >= 0.105;

        // Trigger arrival opticals & pooled PointLight once on chest contact
        if (arrived && !d.impactFired) {
          d.impactFired = true;
          k.lightWorld(wx1, 0.95, wz1, PAL.e.midHex, 9.0, 0.24);
          k.bloomPulse(0.45, 0.14);
          k.shake(0.08);
          triggerPost(k, wx1, 0.88, wz1, 0.26, PAL.e.mid, PAL.e.core, 0.24, 0.22, 0.28, 0.12, 0.008, 0, 0.05, 0, 0);
        }

        // Beat 1: inward golden bracket contraction around origin feet
        if (d.originBracket) {
          const bOp = t < 0.12 ? (1.0 - smoothstep(0.05, 0.12, t)) * lerp(0.85, 0.30, beats.holdDip) : 0;
          const bScl = lerp(1.65, 0.82, clamp01(t / 0.05));
          d.originBracket
            .setVisible(bOp > 0.01)
            .setPos(wx0, 0.06, wz0)
            .setRot(-HALF_PI, yaw, 0)
            .setScale(bScl, bScl, 1.0)
            .setOpacity(bOp)
            .setTime(t);
        }

        // Beat 3-5: Collimated scroll lance (dark backing + hot core)
        const railOp = launched ? clamp01(beats.climax * 1.15 + beats.sustain * 0.88) : 0;
        const railW = lerp(1.6, 1.0, beats.aftermath);

        if (d.railDark) {
          d.railDark
            .setVisible(launched && railOp > 0.01)
            .setPos(wx0, 0.82, wz0)
            .setRot(0, yaw, 0)
            .setScale(1.85 * railW, 1.35 * railW, distW)
            .setProgress(flightU)
            .setOpacity(railOp * 0.78)
            .setDissolve(beats.aftermath)
            .setHdr(0.95)
            .setTime(t);
        }

        if (d.railHot) {
          d.railHot
            .setVisible(launched && railOp > 0.01)
            .setPos(wx0, 0.84, wz0)
            .setRot(0, yaw, 0)
            .setScale(1.25 * railW, 1.05 * railW, distW)
            .setProgress(flightU)
            .setOpacity(railOp)
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.4, PAL.e.hdr, beats.climax))
            .setTime(t);
        }

        // Beat 4-5: 4 spinning wax-seal accelerator hoops spaced evenly along rail
        for (let i = 0; i < d.hoopCount; i += 1) {
          const hoop = i === 0 ? d.hoop0 : (i === 1 ? d.hoop1 : (i === 2 ? d.hoop2 : d.hoop3));
          if (!hoop) continue;
          const frac = (i + 0.8) / (d.hoopCount + 0.6);
          const gateT = 0.05 + frac * 0.07;
          const hVis = t >= gateT && beats.aftermath < 0.96;
          if (!hVis) {
            hoop.setVisible(false);
            continue;
          }
          const hPop = easeOutBack(remap(t, gateT, gateT + 0.08));
          const spinSpeed = lerp(11.0, 1.2, beats.aftermath) * ((i & 1) ? -1 : 1);
          const hx = lerp(wx0, wx1, frac);
          const hz = lerp(wz0, wz1, frac);
          const hR = 0.56 * hPop * (1.0 - 0.25 * beats.aftermath);
          hoop.mesh.position.set(hx, 0.84, hz);
          hoop.mesh.lookAt(hx + dirX, 0.84, hz + dirZ);
          hoop.mesh.rotateZ(t * spinSpeed + i * 1.1);
          hoop
            .setVisible(true)
            .setScale(hR, hR, 0.65)
            .setOpacity(clamp01(beats.climax * 1.1 + beats.sustain * 0.85) * (1.0 - beats.aftermath))
            .setDissolve(beats.aftermath)
            .setHdr(lerp(1.3, PAL.e.hdr, beats.climax))
            .setTime(t);
        }

        // Dynamic golden court ribbon trail anchored to Lex's transit chest
        if (d.trail) {
          if (launched && beats.aftermath < 0.95) {
            _v0.set(lerp(wx0, wx1, flightU), 0.86, lerp(wz0, wz1, flightU));
            d.trail
              .push(_v0, ctx.cameraPos, lerp(0.38, 0.14, beats.aftermath))
              .setOpacity(clamp01(beats.climax + beats.sustain * 0.85) * (1.0 - beats.aftermath))
              .setDissolve(beats.aftermath)
              .setTime(t);
          } else {
            d.trail.setVisible(false);
          }
        }

        // Arrival 2-frame court-stamp flash on target chest + slow ankle ribbon ring
        const arrSnap = easeOutExpo(remap(t, 0.105, 0.19));
        if (d.stamp) {
          const stOp = arrived ? clamp01(beats.climax * 1.25 + beats.sustain * 0.45) * (1.0 - beats.aftermath) : 0;
          const stScl = lerp(0.45, 1.38, arrSnap);
          d.stamp.mesh.position.set(wx1, 0.90, wz1);
          d.stamp.mesh.lookAt(wx1 - dirX, 0.90, wz1 - dirZ);
          d.stamp.mesh.rotateZ(t * 2.4);
          d.stamp
            .setVisible(stOp > 0.01)
            .setScale(stScl, stScl, 1.0)
            .setOpacity(stOp)
            .setTime(t);
        }

        if (d.slowRing) {
          const slOp = arrived ? clamp01(beats.climax * 0.9 + beats.sustain * 0.85) * (1.0 - beats.aftermath) : 0;
          d.slowRing
            .setVisible(slOp > 0.01)
            .setPos(wx1, 0.14, wz1)
            .setScale(hitW * lerp(0.75, 1.02, arrSnap), 1.0, hitW * lerp(0.75, 1.02, arrSnap))
            .setOpacity(slOp)
            .setDissolve(beats.aftermath)
            .setTime(t);
        }
      },
    });

    // Replace legacy router.js dashTrail / generic SH.RAYS
    return true;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    const pMe = k.me(m || {});
    const dx = x - pMe.x;
    const dy = y - pMe.y;
    const d = Math.hypot(dx, dy);
    spawnSubpoenaImpact(k, m || {}, x, y, d > 1 ? dx / d : 0, d > 1 ? dy / d : 1);
  },
};

const r = {
  upgraded: true,
  topology: 'Architectural Drop',

  cast(k, m) {
    if (!m) return false;
    const sid = m.sid;

    // 50% CD refund on kill (SkillEngine.js emits { k: 'buff', sid, slot: 'r', color: 0xffd23f })
    if (m.k === 'buff') {
      spawnCaseClosedRefund(k, sid);
      return true;
    }

    // Authoritative tgt cast: fire caster anticipation and preserve router.js -> r.land(k, m, x1, y1)
    if (m.k === 'tgt') {
      k.recoil(sid, 'r', 1.0);
      k.pulseRim(sid, PAL.r.midHex, 1.6, 0.45);
      if (fin(m.x0, m.y0, m.x1, m.y1)) return false;
      const p = k.at(m);
      if (fin(p.x, p.y)) spawnClosingArgument(k, m, p.x, p.y);
      return true;
    }

    const p = k.at(m);
    if (fin(p.x, p.y)) {
      k.recoil(sid, 'r', 1.0);
      k.pulseRim(sid, PAL.r.midHex, 1.6, 0.45);
      spawnClosingArgument(k, m, p.x, p.y);
      return true;
    }
    return false;
  },

  land(k, m, x, y) {
    if (!fin(x, y)) return;
    spawnClosingArgument(k, m || {}, x, y);
  },
};

export default { atk, q, w, e, r };

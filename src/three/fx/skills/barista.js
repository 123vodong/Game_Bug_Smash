/**
 * Three.js AAA 3D VFX module for Brew (`barista` — the Office Barista).
 *
 * Covers all 9 locked programmer-office cafe topologies with zero-allocation pooled
 * 3D geometry, 3-value HDR palettes (bloom strictly on hot cores > 1.05), 5-beat
 * choreography (50-110ms pre-impact hold + climax), depth-softened shaders, chest
 * ingredient mix pips (`kit:mix:<S|M|G>`), and socket anchors:
 *  - AA        (`Cresting Wave`)              : Roasted coffee bean + curved crema crest + steam ribbon
 *  - Q         (`Angular Cone`)               : Espresso Shot — 3-stream 28 deg portafilter jets + blind visor splatter
 *  - W         (`Cresting Wave`)              : Steamed Milk — billowing ivory micro-foam wave + latte-rosetta ribbons
 *  - E         (`Spline Tendrils`)            : Syrup Spill — arcing caramel glob + 10 stretching honey-amber tendrils
 *  - R (Shot)  (`Fault-Line Rupture`)         : Serve: Triple Espresso — volcanic dark-roast caldera + brass steam spikes
 *  - R (Milk)  (`Curved Refractive Dome/Wall`): Serve: Latte Art — porcelain-foam rosetta dome + ally shield shells
 *  - R (Syrup) (`Flocking Swarm`)             : Serve: Sugar Rush — 90-prism caramelized sugar crystal tornadoes
 *  - R (Mocha) (`Cresting Wave`)              : Serve: Mocha Break — 4s dual-swirl chocolate-mint vortex + 500ms ticks
 *  - R (Plain) (`Architectural Drop`)         : Serve: Plain Drip — comical oversized glass office drip-carafe splash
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
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;
const DEG2RAD = Math.PI / 180;
const CONE_WEDGE_TAN = Math.tan(Math.PI * 0.19); // matches VfxGeometry coneWedge half-angle (0.38 * PI / 2)
const fin = Number.isFinite;

// ---------------------------------------------------------------------------
// Locked 3-Value HDR Palettes (Dark < 0.35 / Mid 0.50-0.95 / Hot Core > 1.05)
// ---------------------------------------------------------------------------
const PAL = {
  aa:     { dark: '#2B1A0E', mid: '#C8864A', core: '#FFF2DC', hexMid: 0xc8864a, hexCore: 0xfff2dc, peak: 2.0 },
  q:      { dark: '#2E160A', mid: '#C8864A', core: '#FFE8B8', hexMid: 0xc8864a, hexCore: 0xffe8b8, peak: 2.6 },
  w:      { dark: '#3B3126', mid: '#F5E6D3', core: '#FFFFFF', hexMid: 0xf5e6d3, hexCore: 0xffffff, peak: 2.4 },
  e:      { dark: '#382206', mid: '#FFAD33', core: '#FFF3B8', hexMid: 0xffad33, hexCore: 0xfff3b8, peak: 2.5 },
  rShot:  { dark: '#291208', mid: '#C8864A', core: '#FFF5C2', hexMid: 0xc8864a, hexCore: 0xfff5c2, peak: 3.0 },
  rMilk:  { dark: '#3B3228', mid: '#F5E6D3', core: '#FFFFFF', hexMid: 0xf5e6d3, hexCore: 0xffffff, peak: 2.8 },
  rSyrup: { dark: '#3B2408', mid: '#FFAD33', core: '#FFFFFF', hexMid: 0xffad33, hexCore: 0xffffff, peak: 2.9 },
  rMocha: { dark: '#241712', mid: '#7ED957', core: '#F5E6D3', hexMid: 0x7ed957, hexCore: 0xf5e6d3, peak: 2.8 },
  rPlain: { dark: '#261F1A', mid: '#8D6E63', core: '#E0D4CC', hexMid: 0x8d6e63, hexCore: 0xe0d4cc, peak: 2.1 },
};

const PIP_COLORS = {
  S: 0xc8864a,
  M: 0xf5e6d3,
  G: 0xffad33,
};

const SERVE_SIZE_MUL = [0.60, 0.85, 1.00];

// ---------------------------------------------------------------------------
// Module-Level Zero-Allocation Scratch Objects (Never Allocate Inside onUpdate)
// ---------------------------------------------------------------------------
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _vImp = new THREE.Vector3();
const _basisPos = new THREE.Vector3();
const _basisDir = new THREE.Vector3();

const _oPos = { x: 0, y: 0, z: 0 };
const _tPos = { x: 0, y: 0, z: 0 };
const _dVec = { x: 0, y: 0, z: 1 };

const _lOpts = {
  seed: 1,
  jitter: 0.16,
  widthStart: 0.10,
  widthEnd: 0.04,
  archY: 0.24,
};

const _impOpts = {
  worldPos: _vImp,
  dur: 0.28,
  washA: '#C8864A',
  washB: '#FFF5C2',
  shockwave: 0,
  shockDur: 0.26,
  flash: 0,
  colorWash: 0,
  chroma: 0,
  impactFrame: 0,
  impactDur: 0.06,
  impactMode: 0,
  impactAngle: 0,
  heatHaze: 0,
  bubbleDistort: 0,
  bubbleRadius: 0,
  blackHoleMass: 0,
  blackHoleRadius: 0,
};

const IMP_E_SPLAT = Object.freeze({
  dur: 0.26,
  shockwave: 0.12,
  shockDur: 0.24,
  washA: PAL.e.mid,
  washB: PAL.e.core,
  colorWash: 0.08,
  flash: 0.14,
});

const IMP_R_SHOT = Object.freeze({
  dur: 0.36,
  shockwave: 0.26,
  shockDur: 0.32,
  washA: PAL.rShot.mid,
  washB: PAL.rShot.core,
  colorWash: 0.18,
  flash: 0.32,
  chroma: 0.012,
  impactFrame: 0.18,
  impactDur: 0.055,
  heatHaze: 0.32,
});

const IMP_R_MILK = Object.freeze({
  dur: 0.34,
  shockwave: 0.14,
  shockDur: 0.30,
  washA: PAL.rMilk.mid,
  washB: PAL.rMilk.core,
  colorWash: 0.14,
  flash: 0.22,
});

const IMP_R_SYRUP = Object.freeze({
  dur: 0.30,
  shockwave: 0.18,
  shockDur: 0.26,
  washA: PAL.rSyrup.mid,
  washB: PAL.rSyrup.core,
  colorWash: 0.12,
  flash: 0.24,
});

const IMP_R_MOCHA = Object.freeze({
  dur: 0.32,
  shockwave: 0.16,
  shockDur: 0.28,
  washA: PAL.rMocha.mid,
  washB: PAL.rMocha.core,
  colorWash: 0.12,
  flash: 0.18,
});

// Bounded per-caster state maps (zero unbounded growth over long matches)
const _mixMem = new Map();       // sid -> { str, ts }
const _pipHandles = new Map();   // sid -> active chest pip orbit handle
const _qVolleyMem = new Map();   // sid -> { ts, refA, minA, maxA, count, fxData }
const _qLandDedup = new Map();   // key -> ts
const _wDedup = new Map();       // sid -> ts
const _rServeMem = new Map();    // sid -> { ts, outcome, mix, sizeMul, hasInnerCircle, firedImpact }
const _activeZones = new Map();  // tid -> Mocha Break effect handle

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

function trimMap(map, limit = 24) {
  if (map.size > limit) map.clear();
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function unwrapAngle(ang, ref) {
  return ref + Math.atan2(Math.sin(ang - ref), Math.cos(ang - ref));
}

function triggerImpactPost(k, wx, wy, wz, cfg, scale = 1.0) {
  if (!k || typeof k.impactPost !== 'function' || !cfg) return;
  _vImp.set(wx, wy, wz);
  _impOpts.worldPos = _vImp;
  _impOpts.dur = cfg.dur !== undefined ? cfg.dur : 0.28;
  _impOpts.washA = cfg.washA || '#C8864A';
  _impOpts.washB = cfg.washB || '#FFF5C2';
  _impOpts.shockwave = (cfg.shockwave || 0) * scale;
  _impOpts.shockDur = cfg.shockDur !== undefined ? cfg.shockDur : _impOpts.dur;
  _impOpts.flash = (cfg.flash || 0) * scale;
  _impOpts.colorWash = (cfg.colorWash || 0) * scale;
  _impOpts.chroma = (cfg.chroma || 0) * scale;
  _impOpts.impactFrame = (cfg.impactFrame || 0) * scale;
  _impOpts.impactDur = cfg.impactDur !== undefined ? cfg.impactDur : 0.055;
  _impOpts.impactMode = cfg.impactMode !== undefined ? cfg.impactMode : 0;
  _impOpts.impactAngle = cfg.impactAngle !== undefined ? cfg.impactAngle : 0;
  _impOpts.heatHaze = (cfg.heatHaze || 0) * scale;
  _impOpts.bubbleDistort = 0;
  _impOpts.bubbleRadius = 0;
  _impOpts.blackHoleMass = 0;
  _impOpts.blackHoleRadius = 0;
  k.impactPost(_impOpts);
}

/**
 * Deterministically rebuilds a parabolic arc trail at exact parametric progress `u`
 * (compatible with pause, reverse scrub, and 0-dt evaluation).
 */
function syncParabolicTrail(trail, sx, sy, sz, tx, ty, tz, arcLift, uEnd, camPos, width) {
  const segs = 10;
  const uMax = clamp01(uEnd);
  const uMin = Math.max(0, uMax - 0.55);
  _v3.set(
    lerp(sx, tx, uMin),
    lerp(sy, ty, uMin) + Math.sin(uMin * Math.PI) * arcLift,
    lerp(sz, tz, uMin),
  );
  trail.reset(_v3);
  for (let i = 1; i <= segs; i += 1) {
    const f = i / segs;
    const u = lerp(uMin, uMax, f);
    _v3.set(
      lerp(sx, tx, u),
      lerp(sy, ty, u) + Math.sin(u * Math.PI) * arcLift,
      lerp(sz, tz, u),
    );
    trail.push(_v3, camPos, width * (0.35 + 0.65 * f));
  }
}

function resolveAimDir(k, m, outVec) {
  if (m && fin(m.dx, m.dy)) {
    const len = Math.hypot(m.dx, m.dy);
    if (len > 1e-5) {
      outVec.set(m.dx / len, 0, m.dy / len);
      return outVec;
    }
  }
  if (m && fin(m.a)) {
    outVec.set(Math.cos(m.a), 0, Math.sin(m.a));
    return outVec;
  }
  const basis = k.socketBasis(m && m.sid, 'weapon_tip', _basisPos, _basisDir);
  outVec.set(basis.dir.x, 0, basis.dir.z);
  const len = Math.hypot(outVec.x, outVec.z);
  if (len > 1e-5) {
    outVec.x /= len;
    outVec.z /= len;
  } else {
    outVec.set(1, 0, 0);
  }
  return outVec;
}

function registerZone(tid, handle) {
  if (tid === undefined || tid === null || !handle) return;
  const prev = _activeZones.get(tid);
  if (prev && prev !== handle && prev.isAlive()) prev.stop();
  trimMap(_activeZones);
  _activeZones.set(tid, handle);
}

function endZoneByTid(tid) {
  if (tid === undefined || tid === null) return;
  const h = _activeZones.get(tid);
  if (h) {
    if (h.isAlive()) h.stop();
    _activeZones.delete(tid);
  }
}

// ---------------------------------------------------------------------------
// Mix State (`kit:mix:<S|M|G>`) & Orbiting Chest Ingredient Pips
// ---------------------------------------------------------------------------
function sanitizeMix(raw) {
  if (typeof raw !== 'string' || !raw.length) return '';
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const c = raw.charAt(i).toUpperCase();
    if (c === 'S' || c === 'M' || c === 'G') out += c;
  }
  return out.length > 3 ? out.slice(out.length - 3) : out;
}

function readMixString(k, sid, m) {
  if (m && typeof m.mix === 'string') return sanitizeMix(m.mix);
  if (sid != null && k && typeof k.kitTags === 'function') {
    const tags = k.kitTags(sid);
    if (tags && typeof tags.mix === 'string' && tags.mix.length > 0) {
      return sanitizeMix(tags.mix);
    }
  }
  if (sid != null && _mixMem.has(sid)) {
    const rec = _mixMem.get(sid);
    if (nowMs() - rec.ts < 15000) return rec.str;
    _mixMem.delete(sid);
  }
  return '';
}

function recordIngredientAdded(k, sid, letter) {
  if (sid == null) return letter;
  const live = k && typeof k.kitTags === 'function' ? sanitizeMix(k.kitTags(sid).mix || '') : '';
  const prevRec = _mixMem.get(sid);
  const prev = (prevRec && nowMs() - prevRec.ts < 15000) ? prevRec.str : '';
  let next;
  if (live.length > 0 && live.charAt(live.length - 1) === letter) {
    next = live;
  } else {
    next = sanitizeMix((live || prev) + letter);
  }
  trimMap(_mixMem);
  _mixMem.set(sid, { str: next, ts: nowMs() });
  syncChestMixPips(k, sid, next);
  return next;
}

function stopChestMixPips(sid) {
  if (sid == null) return;
  const prev = _pipHandles.get(sid);
  if (prev) {
    if (prev.isAlive()) prev.stop();
    _pipHandles.delete(sid);
  }
}

function syncChestMixPips(k, sid, mixStr) {
  if (sid == null || !k || !k.vfxPool || !k.spawnEffect) return;
  stopChestMixPips(sid);
  const clean = sanitizeMix(mixStr);
  if (!clean.length) return;

  const pipCount = clean.length;
  const c0 = clean.charAt(0);
  const c1 = pipCount > 1 ? clean.charAt(1) : '';
  const c2 = pipCount > 2 ? clean.charAt(2) : '';

  const handle = k.spawnEffect({
    dur: 15.0,
    buildupEnd: 0.14,
    telegraphEnd: 0.14,
    holdStart: 0.14,
    holdEnd: 0.14,
    climaxEnd: 0.24,
    sustainEnd: 14.3,
    hdrPeak: 1.35,
    onInit(ctx) {
      const d = ctx.data;
      d.count = pipCount;
      d.c0 = c0;
      d.c1 = c1;
      d.c2 = c2;
      _oPos.x = 0; _oPos.y = 0.9; _oPos.z = 0;
      // Single instanced custom group (0 extra draw calls — shares shard bank)
      d.pips = ctx.swarmInstanced('shard', {
        mode: 'custom',
        origin: _oPos,
        count: 3,
        life: 15.0,
        colorA: PAL.aa.mid,
        colorB: PAL.w.mid,
        hdr: 1.15,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (!d.pips) return;
      const ent = k.ent(sid);
      if (!ent || ent.dead) {
        for (let i = 0; i < 3; i += 1) d.pips.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
        return;
      }

      // Sync with authoritative kit:mix tag if present
      const tags = k.kitTags(sid);
      const liveTag = tags && typeof tags.mix === 'string' ? sanitizeMix(tags.mix) : null;
      const activeCount = liveTag !== null ? liveTag.length : d.count;

      k.socketPos(sid, 'chest', _v0);
      const cx = _v0.x;
      const cy = _v0.y;
      const cz = _v0.z;

      const fade = smoothstep(0, 0.14, t) * (1.0 - smoothstep(14.3, 15.0, t));
      const snapPop = 1.0 + 0.35 * (1.0 - smoothstep(0, 0.22, t));
      const orbitR = 0.54;

      for (let i = 0; i < 3; i += 1) {
        if (i >= activeCount || fade <= 0.01) {
          d.pips.setInstance(i, cx, -50, cz, 0, 0, 0, 0, 0, 0);
          continue;
        }
        const ch = liveTag !== null
          ? liveTag.charAt(i)
          : (i === 0 ? d.c0 : i === 1 ? d.c1 : d.c2);
        const ang = t * 2.35 + (i * TWO_PI) / Math.max(1, activeCount);
        const px = cx + Math.cos(ang) * orbitR;
        const py = cy + 0.06 + Math.sin(t * 3.4 + i * 2.1) * 0.08;
        const pz = cz + Math.sin(ang) * orbitR;
        const col = PIP_COLORS[ch] || PIP_COLORS.S;
        const scl = fade * (i === activeCount - 1 ? snapPop : 1.0);
        const sx = ch === 'M' ? 0.16 * scl : (ch === 'G' ? 0.12 * scl : 0.14 * scl);
        const sy = ch === 'G' ? 0.20 * scl : (ch === 'S' ? 0.17 * scl : 0.14 * scl);
        const sz = ch === 'M' ? 0.16 * scl : 0.13 * scl;
        const hdr = ch === 'M' ? 1.08 : (ch === 'G' ? 1.24 : 1.16);
        d.pips.setInstance(i, px, py, pz, t * 1.4, -ang, t * 0.9, sx, sy, sz, col, hdr);
      }
    },
    onDispose() {
      if (_pipHandles.get(sid) === handle) _pipHandles.delete(sid);
    },
  });

  if (handle) {
    trimMap(_pipHandles);
    _pipHandles.set(sid, handle);
  }
}

/**
 * Resolves exact outcome ('shot' | 'milk' | 'syrup' | 'mocha' | 'plain')
 * from wire payload fields (outcome, style, fx, mix, k, color, r) and kit:mix tag.
 */
function outcomeFromMix(mixStr) {
  if (!mixStr || !mixStr.length) return 'plain';
  let s = 0;
  let m = 0;
  let g = 0;
  for (let i = 0; i < mixStr.length; i += 1) {
    const ch = mixStr.charAt(i);
    if (ch === 'S') s += 1;
    else if (ch === 'M') m += 1;
    else if (ch === 'G') g += 1;
  }
  const mx = s > m ? (s > g ? s : g) : (m > g ? m : g);
  let winners = 0;
  if (s === mx) winners += 1;
  if (m === mx) winners += 1;
  if (g === mx) winners += 1;
  if (winners > 1) return 'mocha';
  if (s === mx) return 'shot';
  if (m === mx) return 'milk';
  return 'syrup';
}

function normalizeOutcomeName(raw) {
  if (typeof raw !== 'string') return '';
  const lo = raw.toLowerCase();
  if (lo === 'shot' || lo === 'serveshot' || lo === 'espresso' || lo === 'tripleespresso') return 'shot';
  if (lo === 'milk' || lo === 'servemilk' || lo === 'latte' || lo === 'latteart') return 'milk';
  if (lo === 'syrup' || lo === 'sugar' || lo === 'servesugar' || lo === 'servesyrup' || lo === 'sugarrush') return 'syrup';
  if (lo === 'mocha' || lo === 'servemocha' || lo === 'mochabreak') return 'mocha';
  if (lo === 'plain' || lo === 'serveplain' || lo === 'drip' || lo === 'plaindrip') return 'plain';
  return '';
}

function resolveROutcome(k, m, mixStr) {
  if (m) {
    const byOut = normalizeOutcomeName(m.outcome);
    if (byOut) return byOut;
    const byStyle = normalizeOutcomeName(m.style);
    if (byStyle) return byStyle;
    const byFx = normalizeOutcomeName(m.fx);
    if (byFx) return byFx;
    if (typeof m.mix === 'string') return outcomeFromMix(sanitizeMix(m.mix));
    if (m.k === 'zone') return 'mocha';
    if (m.k === 'heal') return 'milk';
    if (m.k === 'buff') {
      if (m.color === 0xf5e6d3) return 'milk';
      if (m.color === 0xffb347 || m.color === 0xffad33) return 'syrup';
      if (mixStr) {
        const fromMix = outcomeFromMix(mixStr);
        if (fromMix === 'milk' || fromMix === 'syrup') return fromMix;
      }
      return 'syrup';
    }
    if (m.k === 'circle') {
      if (m.color === 0xc8864a) return 'shot';
      if (m.color === 0x8d6e63) return 'plain';
      if (fin(m.r) && m.r >= 245) return 'shot';
      if (fin(m.r) && m.r <= 230) return 'plain';
      if (fin(m.delay) && m.delay >= 400) return 'shot';
      return 'plain';
    }
  }
  if (mixStr) return outcomeFromMix(mixStr);
  return 'plain';
}

function resolveSizeMul(m, mixStr, outcome) {
  if (m && fin(m.sizeMul) && m.sizeMul > 0) return clamp(m.sizeMul, 0.5, 1.25);
  if (outcome === 'plain') return 1.0;
  const count = (m && fin(m.mixCount))
    ? clamp(Math.round(m.mixCount), 0, 3)
    : (mixStr ? mixStr.length : 3);
  if (count <= 0) return 1.0;
  return SERVE_SIZE_MUL[clamp(count, 1, 3) - 1];
}

/**
 * Unified Beat 1 brass service-bell tap at `hand_l`, acoustic ding ring at `head`,
 * and inward collapse of 0..3 orbiting `chest` ingredient pips into the bell flash.
 */
function spawnServiceBellCollapse(k, sid, mixStr, outcomePal, sizeMul) {
  if (!k || !k.vfxPool || !k.spawnEffect || sid == null) return;
  stopChestMixPips(sid);
  const count = mixStr ? mixStr.length : 0;
  const c0 = count > 0 ? mixStr.charAt(0) : 'S';
  const c1 = count > 1 ? mixStr.charAt(1) : 'M';
  const c2 = count > 2 ? mixStr.charAt(2) : 'G';

  k.spawnEffect({
    dur: 0.34,
    buildupEnd: 0.06,
    telegraphEnd: 0.075,
    holdStart: 0.05,
    holdEnd: 0.095,
    climaxEnd: 0.17,
    sustainEnd: 0.24,
    hdrPeak: Math.min(2.6, outcomePal.peak * 0.85),
    onInit(ctx) {
      const d = ctx.data;
      d.count = count;
      d.c0 = c0;
      d.c1 = c1;
      d.c2 = c2;

      // Brass service bell flash at hand_l
      d.bell = ctx.mesh('solid', 'cylinder', {
        dark: '#4A3410',
        mid: '#E6B84C',
        core: outcomePal.core,
        fresnelPower: 2.2,
        hdrBoost: 1.85,
      });

      // Acoustic ding ring expanding outward from head socket
      d.dingRing = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: outcomePal.mid,
        secondary: outcomePal.dark,
        core: outcomePal.core,
        spinDir: 1.0,
      });
      if (d.dingRing) d.dingRing.setRot(-HALF_PI, 0, 0);

      if (count > 0) {
        _oPos.x = 0; _oPos.y = 0.85; _oPos.z = 0;
        d.collapse = ctx.swarmInstanced('shard', {
          mode: 'custom',
          origin: _oPos,
          count,
          life: 0.18,
          colorA: outcomePal.mid,
          colorB: outcomePal.core,
          hdr: 1.65,
        });
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      k.socketPos(sid, 'hand_l', _v0);
      k.socketPos(sid, 'head', _v1);
      k.socketPos(sid, 'chest', _v2);

      if (d.bell) {
        const bEnv = smoothstep(0, 0.04, t) * (1.0 - smoothstep(0.14, 0.30, t));
        d.bell.setVisible(bEnv > 0.01);
        if (bEnv > 0.01) {
          const s = (0.20 + 0.14 * beats.climax) * (0.85 + 0.15 * sizeMul);
          d.bell.setPos(_v0.x, _v0.y + 0.05, _v0.z);
          d.bell.setScale(s * 1.25, s * 0.55, s * 1.25);
          d.bell.setOpacity(bEnv);
          d.bell.setHdr(lerp(1.3, 2.3, beats.climax));
          d.bell.setTime(t);
        }
      }

      if (d.dingRing) {
        const u = remap(t, 0.03, 0.32);
        const rOp = smoothstep(0, 0.15, u) * (1.0 - smoothstep(0.45, 1.0, u));
        d.dingRing.setVisible(rOp > 0.01);
        if (rOp > 0.01) {
          const rad = (0.45 + easeOutCubic(u) * 1.35) * (0.85 + 0.15 * sizeMul);
          d.dingRing.setPos(_v1.x, _v1.y + 0.25 + u * 0.35, _v1.z);
          d.dingRing.setScale(rad * 2.0, rad * 2.0, 1.0);
          d.dingRing.setOpacity(rOp * 0.9);
          d.dingRing.setTime(t);
        }
      }

      if (d.collapse) {
        const uPull = easeInQuad(remap(t, 0, 0.13));
        const alive = t <= 0.15;
        for (let i = 0; i < d.count; i += 1) {
          if (!alive) {
            d.collapse.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const ch = i === 0 ? d.c0 : i === 1 ? d.c1 : d.c2;
          const ang = (i * TWO_PI) / Math.max(1, d.count) + uPull * 3.8;
          const rad = 0.54 * (1.0 - uPull);
          const px = lerp(_v2.x + Math.cos(ang) * rad, _v0.x, uPull);
          const py = lerp(_v2.y + 0.08, _v0.y + 0.06, uPull);
          const pz = lerp(_v2.z + Math.sin(ang) * rad, _v0.z, uPull);
          const scl = 0.16 * (1.0 - 0.55 * uPull);
          d.collapse.setInstance(i, px, py, pz, t * 8, ang, t * 5, scl, scl * 1.2, scl, PIP_COLORS[ch] || outcomePal.hexMid, 1.85);
        }
      }
    },
  });
}

// =============================================================================
// ROW 1 — BASIC ATTACK (AA): Roasted-Bean Crema Droplet (`Cresting Wave`)
// =============================================================================
function fireAtk(k, a, fromPos, toPos) {
  if (!k || !fromPos || !toPos) return 0.22;

  const fx = fromPos.x;
  const fy = fromPos.y;
  const fz = fromPos.z;
  const tx = toPos.x;
  const ty = toPos.y;
  const tz = toPos.z;

  const attackerId = a && a.f != null ? a.f : null;
  const targetId = a && a.t != null ? a.t : null;

  // Beat 1 — 35ms tamper flick portafilter wind-up
  if (attackerId != null) k.recoil(attackerId, 'atk', 0.40);

  const distW = Math.hypot(tx - fx, tz - fz);
  const holdEnd = 0.035; // 35ms tamper flick
  const travelDur = clamp(distW / 14.0, 0.075, 0.52); // 1400 px/s -> 14.0 units/s
  const flightEnd = holdEnd + travelDur;
  const dur = flightEnd + 0.24;

  if (!k.vfxPool || !k.spawnEffect) return flightEnd;

  k.spawnEffect({
    dur,
    buildupEnd: 0.02,
    telegraphEnd: 0.02,
    holdStart: 0.01,
    holdEnd,
    climaxEnd: holdEnd + 0.06,
    sustainEnd: flightEnd,
    hdrPeak: PAL.aa.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.fx = fx; d.fy = fy; d.fz = fz;
      d.tx = tx; d.ty = ty; d.tz = tz;

      // Warm crema glint at weapon_tip during 35ms tamper flick
      d.glint = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 3.4,
        hdrBoost: 1.95,
      });

      // Tumbling dark-roast roasted coffee bean
      d.bean = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.aa.dark,
        mid: '#6F4E37',
        core: PAL.aa.core,
        fresnelPower: 2.6,
        contactWidth: 0.3,
        hdrBoost: 1.4,
      });

      // Curved teardrop crema crest hugging the bean leading arc
      d.crest = ctx.mesh('ribbon', 'waveCrest', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 3.2,
        hdrBoost: PAL.aa.peak,
      });

      // Curling non-bloom aromatic steam ribbon trail
      d.steamTrail = ctx.trail({
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        additive: false,
        scrollSpeed: 2.2,
        hdrBoost: 1.15,
      });
      if (d.steamTrail) {
        _v0.set(fx, fy, fz);
        d.steamTrail.reset(_v0);
      }

      // Miss / floor splash droplets if target disappears mid-flight
      if (targetId == null || !k.ent(targetId)) {
        _oPos.x = tx; _oPos.y = 0.08; _oPos.z = tz;
        d.missSplash = ctx.burstInstanced('debris', {
          origin: _oPos,
          count: 4,
          delay: flightEnd,
          life: 0.22,
          speedMin: 0.7,
          speedMax: 1.8,
          upMin: 0.6,
          upMax: 1.6,
          gravity: 9.2,
          scaleMin: 0.06,
          scaleMax: 0.11,
          colorA: PAL.aa.mid,
          colorB: PAL.aa.dark,
          hdr: 1.1,
        });
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (t <= holdEnd && attackerId != null && k.ent(attackerId)) {
        k.socketPos(attackerId, 'weapon_tip', _v0);
        d.fx = _v0.x; d.fy = _v0.y; d.fz = _v0.z;
      }
      if (targetId != null && k.ent(targetId)) {
        k.socketPos(targetId, 'chest', _v1);
        d.tx = _v1.x; d.ty = _v1.y; d.tz = _v1.z;
      }

      const uFlight = t <= holdEnd ? 0 : clamp01((t - holdEnd) / travelDur);
      const arcLift = Math.min(0.45, 0.16 + distW * 0.055);
      const px = lerp(d.fx, d.tx, uFlight);
      const py = lerp(d.fy, d.ty, uFlight) + Math.sin(uFlight * Math.PI) * arcLift;
      const pz = lerp(d.fz, d.tz, uFlight);
      const yaw = Math.atan2(d.tx - d.fx, d.tz - d.fz);

      // Portafilter tamper glint
      if (d.glint) {
        const gOp = t < 0.10 ? (1.0 - smoothstep(0.03, 0.10, t)) : 0;
        d.glint.setVisible(gOp > 0.01);
        if (gOp > 0.01) {
          d.glint.setPos(d.fx, d.fy, d.fz);
          d.glint.setRot(0, yaw, t * 7.5);
          d.glint.setScale(0.18 + 0.26 * smoothstep(0, 0.07, t));
          d.glint.setOpacity(gOp * 0.92);
          d.glint.setTime(t);
        }
      }

      const inAir = t <= flightEnd + 0.025;
      if (d.bean) {
        d.bean.setVisible(inAir);
        if (inAir) {
          const s = t < holdEnd ? (0.65 + 0.35 * (t / holdEnd)) : 1.0;
          d.bean.setPos(px, py, pz);
          d.bean.setRot(t * 14.0, yaw + t * 9.0, 0.4 * Math.sin(t * 12.0));
          d.bean.setScale(0.17 * s, 0.11 * s, 0.22 * s);
          d.bean.setOpacity(1.0);
          d.bean.setHdr(1.35);
          d.bean.setTime(t);
        }
      }

      if (d.crest) {
        const cVis = t >= holdEnd * 0.5 && inAir;
        d.crest.setVisible(cVis);
        if (cVis) {
          d.crest.setPos(px, py - 0.05, pz);
          d.crest.setRot(0.22, yaw, Math.sin(uFlight * Math.PI * 2.0) * 0.28);
          d.crest.setScale(0.24, 0.22, 0.30);
          d.crest.setOpacity(0.92);
          d.crest.setHdr(clamp(beats.hdrMul, 1.35, PAL.aa.peak));
          d.crest.setTime(t);
        }
      }

      if (d.steamTrail) {
        const trOp = (1.0 - smoothstep(flightEnd, dur, t)) * 0.68;
        d.steamTrail.setVisible(trOp > 0.01 && t >= holdEnd * 0.4);
        if (trOp > 0.01 && t >= holdEnd * 0.4) {
          syncParabolicTrail(
            d.steamTrail,
            d.fx, d.fy, d.fz,
            d.tx, d.ty, d.tz,
            arcLift,
            uFlight,
            ctx.cameraPos,
            0.15,
          );
          d.steamTrail.setOpacity(trOp);
          d.steamTrail.setDissolve(smoothstep(flightEnd, dur, t) * 0.9);
          d.steamTrail.setTime(t);
        }
      }
    },
  });

  return flightEnd;
}

function hitAtk(k, a, hitPos) {
  if (!k || !hitPos) return;
  const hx = hitPos.x;
  const hy = hitPos.y;
  const hz = hitPos.z;
  const tid = a && a.t != null ? a.t : null;
  const hasTarget = tid != null && !!k.ent(tid);

  // Brief target rim pulse only on actual unit hit (miss path splashes quietly on floor)
  if (hasTarget) {
    k.pulseRim(tid, PAL.aa.hexMid, 0.85, 0.16);
  }
  k.lightWorld(hx, hy + 0.16, hz, PAL.aa.hexMid, 4.5, 0.12);
  if (!k.vfxPool || !k.spawnEffect) return;

  k.spawnEffect({
    dur: 0.44,
    buildupEnd: 0.01,
    telegraphEnd: 0.01,
    holdStart: 0.0,
    holdEnd: 0.01,
    climaxEnd: 0.07,
    sustainEnd: 0.18,
    hdrPeak: PAL.aa.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.hx = hx; d.hy = hy; d.hz = hz;

      // Warm crema splash dot + micro wave-crest pop
      d.splashRing = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 3.0,
        hdrBoost: PAL.aa.peak,
      });
      if (d.splashRing) d.splashRing.setPos(hx, hy, hz);

      d.crestPop = ctx.mesh('ribbon', 'waveCrest', {
        outer: PAL.aa.dark,
        mid: PAL.aa.mid,
        hot: PAL.aa.core,
        scrollSpeed: 3.6,
        hdrBoost: PAL.aa.peak,
      });
      if (d.crestPop) {
        d.crestPop.setPos(hx, hy - 0.08, hz);
        d.crestPop.setRot(0, ctx.rngRange(0, TWO_PI), 0);
      }

      // 5 seeded coffee droplets
      _oPos.x = hx; _oPos.y = hy; _oPos.z = hz;
      d.drops = ctx.burstInstanced('debris', {
        origin: _oPos,
        count: 5,
        life: 0.34,
        speedMin: 1.2,
        speedMax: 2.8,
        upMin: 0.9,
        upMax: 2.3,
        gravity: 9.4,
        scaleMin: 0.065,
        scaleMax: 0.12,
        colorA: PAL.aa.mid,
        colorB: PAL.aa.dark,
        hdr: 1.35,
      });

      // 2 curling aromatic steam puffs (smokePuff atlas, non-bloom)
      d.s0 = ctx.mesh('smoke', 'plane', { shadow: '#3B281B', lit: '#F5E6D3', softRange: 0.75 });
      d.s1 = !k.lite ? ctx.mesh('smoke', 'plane', { shadow: '#3B281B', lit: '#F5E6D3', softRange: 0.75 }) : null;
      d.ang0 = ctx.rngRange(0, TWO_PI);
      d.ang1 = d.ang0 + 2.4;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uRing = remap(t, 0, 0.22);
      if (d.splashRing) {
        const op = (1.0 - smoothstep(0.25, 1.0, uRing)) * 0.92;
        d.splashRing.setVisible(op > 0.01);
        if (op > 0.01) {
          const r = 0.14 + easeOutExpo(uRing) * 0.42;
          d.splashRing.setScale(r, 0.25, r);
          d.splashRing.setOpacity(op);
          d.splashRing.setHdr(lerp(PAL.aa.peak, 1.1, uRing));
          d.splashRing.setTime(t);
        }
      }

      if (d.crestPop) {
        const uC = remap(t, 0, 0.24);
        const op = (1.0 - smoothstep(0.30, 1.0, uC)) * 0.85;
        d.crestPop.setVisible(op > 0.01);
        if (op > 0.01) {
          const sc = 0.20 + easeOutCubic(uC) * 0.34;
          d.crestPop.setScale(sc, sc * 0.9, sc);
          d.crestPop.setOpacity(op);
          d.crestPop.setDissolve(uC * 0.85);
          d.crestPop.setTime(t);
        }
      }

      for (let i = 0; i < 2; i += 1) {
        const sm = i === 0 ? d.s0 : d.s1;
        if (!sm) continue;
        const u = remap(t, i * 0.04, 0.44);
        const op = Math.sin(u * Math.PI) * 0.46;
        sm.setVisible(op > 0.01);
        if (op > 0.01) {
          const ang = (i === 0 ? d.ang0 : d.ang1) + u * 0.8;
          const off = 0.12 + u * 0.22;
          const sz = 0.42 + u * 0.48;
          sm.setPos(d.hx + Math.cos(ang) * off, d.hy + 0.12 + u * 0.62, d.hz + Math.sin(ang) * off);
          sm.mesh.lookAt(ctx.cameraPos);
          sm.setScale(sz, sz, 1.0);
          sm.setOpacity(op);
          sm.setDissolve(smoothstep(0.45, 1.0, u) * 0.85);
        }
      }
    },
  });
}

// =============================================================================
// ROW 2 — Q: Espresso Shot (`Angular Cone`, 3-Stream 28 deg + 1000ms Blind)
// =============================================================================
function spawnQBlindHit(k, tid, wx, wy, wz) {
  if (!k || !k.vfxPool || !k.spawnEffect) return;
  if (tid != null) k.pulseRim(tid, PAL.q.hexMid, 1.15, 0.24);
  k.lightWorld(wx, wy + 0.2, wz, PAL.q.hexMid, 7.5, 0.16);

  k.spawnEffect({
    dur: 1.05,
    instant: true,
    kind: 'hit',
    buildupEnd: 0,
    telegraphEnd: 0,
    holdStart: 0,
    holdEnd: 0,
    climaxEnd: 0.09,
    sustainEnd: 0.88,
    hdrPeak: PAL.q.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx; d.wy = wy; d.wz = wz;

      // 1000ms dark-roast espresso visor-splatter blind crown around head
      d.blindCrown = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        additive: false,
        scrollSpeed: 1.6,
        hdrBoost: 1.35,
      });

      // Scalding crema splash burst on impact
      d.splash = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 3.6,
        hdrBoost: PAL.q.peak,
      });

      _oPos.x = wx; _oPos.y = wy; _oPos.z = wz;
      d.droplets = ctx.burstInstanced('debris', {
        origin: _oPos,
        count: k.lite ? 5 : 9,
        life: 0.42,
        speedMin: 1.4,
        speedMax: 3.4,
        upMin: 0.8,
        upMax: 2.5,
        gravity: 9.8,
        scaleMin: 0.075,
        scaleMax: 0.14,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.25,
      });

      d.steam = ctx.mesh('smoke', 'plane', { shadow: '#2E160A', lit: '#F5E6D3', softRange: 0.8 });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (tid != null && k.ent(tid)) {
        k.socketPos(tid, 'head', _v0);
        d.wx = _v0.x; d.wy = _v0.y; d.wz = _v0.z;
      }

      if (d.blindCrown) {
        const bOp = smoothstep(0, 0.05, t) * (1.0 - smoothstep(0.82, 1.02, t));
        d.blindCrown.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          d.blindCrown.setPos(d.wx, d.wy + 0.06, d.wz);
          d.blindCrown.setRot(0.28 * Math.sin(t * 3.5), t * 3.2, 0.18 * Math.cos(t * 2.8));
          d.blindCrown.setScale(0.56, 0.32, 0.56);
          d.blindCrown.setOpacity(bOp * 0.90);
          d.blindCrown.setDissolve(smoothstep(0.80, 1.02, t) * 0.95);
          d.blindCrown.setTime(t);
        }
      }

      if (d.splash) {
        const uS = remap(t, 0, 0.24);
        const sOp = (1.0 - smoothstep(0.20, 1.0, uS)) * 0.95;
        d.splash.setVisible(sOp > 0.01);
        if (sOp > 0.01) {
          d.splash.setPos(d.wx, d.wy - 0.15, d.wz);
          d.splash.setRot(HALF_PI, t * 5.0, 0);
          d.splash.setScale(0.25 + easeOutExpo(uS) * 0.65);
          d.splash.setOpacity(sOp);
          d.splash.setHdr(lerp(PAL.q.peak, 1.15, uS));
          d.splash.setTime(t);
        }
      }

      if (d.steam) {
        const uSm = remap(t, 0.02, 0.65);
        const smOp = Math.sin(uSm * Math.PI) * 0.50;
        d.steam.setVisible(smOp > 0.01);
        if (smOp > 0.01) {
          const sz = 0.65 + uSm * 0.72;
          d.steam.setPos(d.wx, d.wy + 0.22 + uSm * 0.85, d.wz);
          d.steam.mesh.lookAt(ctx.cameraPos);
          d.steam.setScale(sz, sz, 1.0);
          d.steam.setOpacity(smOp);
          d.steam.setDissolve(smoothstep(0.45, 1.0, uSm) * 0.9);
        }
      }
    },
  });
}

function castQ(k, m) {
  if (!k || !m) return false;

  if (m.k === 'hit') {
    if (m.id != null && k.ent(m.id)) {
      k.socketPos(m.id, 'head', _v0);
      spawnQBlindHit(k, m.id, _v0.x, _v0.y, _v0.z);
    } else if (fin(m.x, m.y)) {
      spawnQBlindHit(k, null, m.x * S, 1.25, m.y * S);
    }
    return true;
  }

  const sid = m.sid;
  const vKey = sid != null ? sid : 'self';
  const now = nowMs();
  resolveAimDir(k, m, _v1);
  const rayAng = Math.atan2(_v1.z, _v1.x); // sim angle: cos(a)=dx, sin(a)=dz

  // Deduplicate the 3 fanned projectile wire events emitted in the same server tick
  const existing = _qVolleyMem.get(vKey);
  if (existing && (now - existing.ts) < 60 && existing.count < 3) {
    const uAng = unwrapAngle(rayAng, existing.refA);
    existing.minA = Math.min(existing.minA, uAng);
    existing.maxA = Math.max(existing.maxA, uAng);
    const idx = existing.count;
    existing.count += 1;
    if (existing.fxData) {
      if (idx === 1) existing.fxData.ang1 = uAng;
      else if (idx === 2) existing.fxData.ang2 = uAng;
      existing.fxData.centerAng = 0.5 * (existing.minA + existing.maxA);
    }
    return true;
  }

  // Record +SHOT ingredient and refresh chest mix pips
  recordIngredientAdded(k, sid, 'S');

  // Beat 1 — Anticipation & valve recoil
  if (sid != null) {
    k.recoil(sid, 'q', 0.65);
    k.pulseRim(sid, PAL.q.hexMid, 1.25, 0.25);
    k.socketPos(sid, 'weapon_tip', _v0);
  } else {
    const me = k.me(m);
    _v0.set(me.x * S, 0.85, me.y * S);
  }

  const ox = fin(m.x) ? m.x * S : _v0.x;
  const oy = _v0.y > 0.18 ? _v0.y : 0.85;
  const oz = fin(m.y) ? m.y * S : _v0.z;

  const rangeW = (m.range || 700) * S;
  const speedW = (m.speed || 1450) * S;
  const widthW = (m.width || 70) * S;
  const spreadRad = 28 * DEG2RAD;
  const halfSpread = spreadRad * 0.5;
  const travelDur = clamp(rangeW / speedW, 0.20, 0.72); // ~0.483s

  const holdStart = 0.012;
  const holdEnd = 0.050; // 50ms steam-valve hiss hold
  const flightEnd = holdEnd + travelDur; // ~0.533s
  const dur = flightEnd + 0.55; // ~1.083s

  k.lightWorld(ox, oy + 0.25, oz, PAL.q.hexMid, 10, 0.26);
  k.bloomPulse(0.44, 0.14);

  if (!k.vfxPool || !k.spawnEffect) return false;

  const volleyRec = { ts: now, refA: rayAng, minA: rayAng, maxA: rayAng, count: 1, fxData: null };
  trimMap(_qVolleyMem);
  _qVolleyMem.set(vKey, volleyRec);

  k.spawnEffect({
    dur,
    buildupEnd: 0.042,
    telegraphEnd: holdEnd,
    holdStart,
    holdEnd,
    climaxEnd: holdEnd + 0.085,
    sustainEnd: flightEnd,
    hdrPeak: PAL.q.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oy = oy; d.oz = oz;
      d.ang0 = rayAng - halfSpread;
      d.ang1 = rayAng;
      d.ang2 = rayAng + halfSpread;
      d.centerAng = rayAng;
      volleyRec.fxData = d;

      // Sculpted 28 deg angular espresso spray cone wedge (Angular Cone topology)
      d.cone = ctx.mesh('ribbon', 'coneWedge', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 4.2,
        hdrBoost: 1.75,
      });

      // Portafilter nozzle scalding crema burst ring at weapon_tip
      d.muzzle = ctx.mesh('ribbon', 'muzzleRing', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 4.8,
        hdrBoost: PAL.q.peak,
      });

      // 3 pressurized dark-roast espresso jet streams (tapered fluid beams)
      d.j0 = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 5.2,
        contactWidth: 0.45,
        hdrBoost: PAL.q.peak,
      });
      d.j1 = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 5.5,
        contactWidth: 0.45,
        hdrBoost: PAL.q.peak,
      });
      d.j2 = ctx.mesh('beam', 'beam', {
        dark: PAL.q.dark,
        mid: PAL.q.mid,
        core: PAL.q.core,
        scrollSpeed: 5.2,
        contactWidth: 0.45,
        hdrBoost: PAL.q.peak,
      });

      // Scalding leading crema crest arcing across the 28 deg fan front
      d.cremaArc = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.q.dark,
        mid: PAL.q.mid,
        hot: PAL.q.core,
        scrollSpeed: 4.0,
        hdrBoost: PAL.q.peak,
      });

      // Beat 1 backward pressurized steam-valve hiss from weapon_tip
      _oPos.x = ox; _oPos.y = oy + 0.05; _oPos.z = oz;
      _dVec.x = -Math.cos(rayAng); _dVec.y = 0.25; _dVec.z = -Math.sin(rayAng);
      d.backVent = ctx.burstInstanced('glint', {
        origin: _oPos,
        dir: _dVec,
        coneSpread: 0.55,
        count: k.lite ? 4 : 8,
        delay: 0.0,
        life: 0.16,
        speedMin: 1.6,
        speedMax: 3.4,
        upMin: 0.2,
        upMax: 0.9,
        gravity: 0.6,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: '#FFFFFF',
        colorB: '#F5E6D3',
        hdr: 1.5,
      });

      // Forward scalding espresso droplets fanning across 28 deg
      _dVec.x = Math.cos(rayAng); _dVec.y = 0.1; _dVec.z = Math.sin(rayAng);
      d.sprayDrops = ctx.burstInstanced('debris', {
        origin: _oPos,
        dir: _dVec,
        coneSpread: spreadRad * 1.08,
        count: k.lite ? 8 : 16,
        delay: holdEnd,
        life: travelDur + 0.30,
        speedMin: speedW * 0.55,
        speedMax: speedW * 0.98,
        upMin: 0.5,
        upMax: 1.8,
        drag: 1.2,
        gravity: 6.2,
        scaleMin: 0.075,
        scaleMax: 0.145,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.35,
      });

      // Evaporating crema steam plumes along the 28 deg corridor
      d.s0 = ctx.mesh('smoke', 'plane', { shadow: '#2E160A', lit: '#F5E6D3', softRange: 0.85 });
      d.s1 = !k.lite ? ctx.mesh('smoke', 'plane', { shadow: '#2E160A', lit: '#F5E6D3', softRange: 0.85 }) : null;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (t <= holdEnd && sid != null && k.ent(sid)) {
        k.socketPos(sid, 'weapon_tip', _v0);
        d.ox = _v0.x; d.oy = _v0.y; d.oz = _v0.z;
      }

      const uFlight = t <= holdEnd ? 0 : clamp01((t - holdEnd) / travelDur);
      const uAfter = beats.aftermath;
      const centerYaw = HALF_PI - d.centerAng;

      // Angular Cone floor-hugging crema mist wedge (exact 28 deg fan)
      if (d.cone) {
        const cOp = (t < holdEnd ? beats.anticipation * 0.35 : (0.72 * (1.0 - uAfter)));
        d.cone.setVisible(cOp > 0.01);
        if (cOp > 0.01) {
          const reach = rangeW * (t < holdEnd ? 0.18 : (0.20 + 0.80 * easeOutCubic(uFlight)));
          const widthScale = (Math.tan(halfSpread) / CONE_WEDGE_TAN) * reach;
          d.cone.setPos(d.ox, 0.16, d.oz);
          d.cone.setRot(0, centerYaw, 0);
          d.cone.setScale(widthScale, 0.65 + 0.35 * beats.climax, reach);
          d.cone.setOpacity(cOp);
          d.cone.setDissolve(uAfter * 0.95);
          d.cone.setHdr(clamp(beats.hdrMul * 0.85, 0.8, 2.2));
          d.cone.setTime(t);
        }
      }

      // Portafilter nozzle burst during valve release
      if (d.muzzle) {
        const mOp = t >= holdStart && t < holdEnd + 0.16
          ? smoothstep(holdStart, holdEnd, t) * (1.0 - smoothstep(holdEnd + 0.03, holdEnd + 0.16, t))
          : 0;
        d.muzzle.setVisible(mOp > 0.01);
        if (mOp > 0.01) {
          const sc = 0.25 + easeOutExpo(remap(t, holdEnd, holdEnd + 0.12)) * 0.72;
          d.muzzle.setPos(d.ox, d.oy, d.oz);
          d.muzzle.setRot(0, centerYaw, t * 9.0);
          d.muzzle.setScale(sc);
          d.muzzle.setOpacity(mOp * 0.95);
          d.muzzle.setHdr(PAL.q.peak);
          d.muzzle.setTime(t);
        }
      }

      // 3 pressurized espresso jet streams fanning across 28 deg
      const jetReach = easeOutQuad(uFlight) * rangeW;
      const jetTail = easeInQuad(remap(uFlight, 0.18, 1.0)) * rangeW * 0.72;
      const jetLen = Math.max(0.35, jetReach - jetTail);
      const jetOp = t >= holdEnd ? (1.0 - smoothstep(0.0, 0.92, uAfter)) * (0.95 - 0.15 * uFlight) : 0;

      for (let i = 0; i < 3; i += 1) {
        const jet = i === 0 ? d.j0 : i === 1 ? d.j1 : d.j2;
        if (!jet) continue;
        jet.setVisible(jetOp > 0.01);
        if (jetOp > 0.01) {
          const ang = i === 0 ? d.ang0 : i === 1 ? d.ang1 : d.ang2;
          const dx = Math.cos(ang);
          const dz = Math.sin(ang);
          const yaw = Math.atan2(dx, dz);
          const startDist = jetTail;
          const jx = d.ox + dx * startDist;
          const jz = d.oz + dz * startDist;
          const radScale = widthW * (0.85 + 0.25 * beats.climax) * (1.0 - 0.45 * uAfter);
          jet.setPos(jx, lerp(d.oy, 0.56, uFlight), jz);
          jet.setRot(0, yaw, 0);
          jet.setScale(radScale, radScale * 0.75, jetLen);
          jet.setOpacity(jetOp);
          jet.setProgress(1.0);
          jet.setDissolve(uAfter * 0.95);
          jet.setHdr(clamp(beats.hdrMul, 1.15, PAL.q.peak));
          jet.setTime(t + i * 0.17);
        }
      }

      // Leading scalding crema arc sweeping forward across the 3 jets
      if (d.cremaArc) {
        const arcVis = t >= holdEnd && uAfter < 0.85;
        d.cremaArc.setVisible(arcVis);
        if (arcVis) {
          const r = 0.55 + easeOutQuad(uFlight) * (rangeW - 0.55);
          d.cremaArc.setPos(d.ox, 0.62, d.oz);
          d.cremaArc.setRot(0, centerYaw - 0.65, 0);
          d.cremaArc.setScale(r * 0.45, 0.55, r * 0.45);
          d.cremaArc.setOpacity((1.0 - uAfter) * 0.82);
          d.cremaArc.setDissolve(uAfter * 0.95);
          d.cremaArc.setHdr(PAL.q.peak);
          d.cremaArc.setTime(t);
        }
      }

      // Rising evaporating crema steam plumes
      for (let i = 0; i < 2; i += 1) {
        const sm = i === 0 ? d.s0 : d.s1;
        if (!sm) continue;
        const uSm = remap(t, holdEnd + i * 0.10, dur);
        const smOp = Math.sin(uSm * Math.PI) * 0.46;
        sm.setVisible(smOp > 0.01);
        if (smOp > 0.01) {
          const dist = rangeW * (0.32 + i * 0.36);
          const ang = d.centerAng + (i === 0 ? -0.10 : 0.10);
          const sz = 0.95 + uSm * 1.15;
          sm.setPos(d.ox + Math.cos(ang) * dist, 0.35 + uSm * 1.45, d.oz + Math.sin(ang) * dist);
          sm.mesh.lookAt(ctx.cameraPos);
          sm.setScale(sz, sz * 1.1, 1.0);
          sm.setOpacity(smOp);
          sm.setDissolve(smoothstep(0.45, 1.0, uSm) * 0.9);
        }
      }
    },
  });

  // Handled fully by the 8-mesh AAA 3-jet volley; return true so router.js does not double-render 3 legacy bolts
  return true;
}

function landQ(k, m, x, y) {
  if (!k || !k.vfxPool || !k.spawnEffect || !fin(x, y)) return;
  const key = `${m && m.sid != null ? m.sid : 'q'}:${Math.round(x / 60)}:${Math.round(y / 60)}`;
  const now = nowMs();
  const prev = _qLandDedup.get(key);
  if (prev !== undefined && (now - prev) < 90) return;
  trimMap(_qLandDedup);
  _qLandDedup.set(key, now);

  const wx = x * S;
  const wz = y * S;
  k.spawnEffect({
    dur: 0.48,
    instant: true,
    kind: 'hit',
    buildupEnd: 0,
    telegraphEnd: 0,
    holdStart: 0,
    holdEnd: 0,
    climaxEnd: 0.07,
    sustainEnd: 0.22,
    hdrPeak: 1.8,
    onInit(ctx) {
      const d = ctx.data;
      d.wx = wx; d.wz = wz;
      _oPos.x = wx; _oPos.y = 0.14; _oPos.z = wz;
      d.specks = ctx.burstInstanced('debris', {
        origin: _oPos,
        count: k.lite ? 4 : 6,
        life: 0.38,
        speedMin: 0.7,
        speedMax: 1.9,
        upMin: 0.6,
        upMax: 1.6,
        gravity: 9.0,
        scaleMin: 0.06,
        scaleMax: 0.11,
        colorA: PAL.q.mid,
        colorB: PAL.q.dark,
        hdr: 1.15,
      });
      d.puff = ctx.mesh('smoke', 'plane', { shadow: '#2E160A', lit: '#F5E6D3', softRange: 0.8 });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      if (d.puff) {
        const u = remap(t, 0, 0.48);
        const op = Math.sin(u * Math.PI) * 0.42;
        d.puff.setVisible(op > 0.01);
        if (op > 0.01) {
          const sz = 0.55 + u * 0.65;
          d.puff.setPos(d.wx, 0.25 + u * 0.85, d.wz);
          d.puff.mesh.lookAt(ctx.cameraPos);
          d.puff.setScale(sz, sz, 1.0);
          d.puff.setOpacity(op);
          d.puff.setDissolve(smoothstep(0.45, 1.0, u) * 0.9);
        }
      }
    },
  });
}

// =============================================================================
// ROW 3 — W: Steamed Milk (`Cresting Wave`, r = 450 px, 3000 ms, +MILK)
// =============================================================================
function castW(k, m) {
  if (!k || !m) return false;
  const sid = m.sid;
  const now = nowMs();

  // SkillEngine emits `heal` then `buff` back-to-back in the same tick; deduplicate
  if (m.k === 'buff' && sid != null) {
    const prevTs = _wDedup.get(sid);
    if (prevTs !== undefined && (now - prevTs) < 120) return true;
  }
  if (sid != null) {
    trimMap(_wDedup);
    _wDedup.set(sid, now);
  }

  recordIngredientAdded(k, sid, 'M');

  if (sid != null) {
    k.recoil(sid, 'w', 0.55);
    k.pulseRim(sid, PAL.w.hexMid, 1.2, 0.28);
    k.socketPos(sid, 'feet', _v0);
  } else {
    const p = k.me(m);
    _v0.set(p.x * S, 0.04, p.y * S);
  }

  const ox = fin(m.x) ? m.x * S : _v0.x;
  const oz = fin(m.y) ? m.y * S : _v0.z;
  const R = (m.r || 450) * S; // 4.50 units
  const buffDur = Math.max(1.2, (m.ms || m.duration || 3000) / 1000);
  const holdStart = 0.015;
  const holdEnd = 0.055; // 55ms steam-wand hiss hold
  const waveEnd = 0.85;
  const dur = buffDur + 0.50; // 3.50s

  const allyIds = Array.isArray(m.allies) ? m.allies : (Array.isArray(m.ids) ? m.ids : null);

  k.lightWorld(ox, 0.9, oz, PAL.w.hexMid, 9, 0.30);
  k.bloomPulse(0.40, 0.14);

  if (!k.vfxPool || !k.spawnEffect) return true;

  k.spawnEffect({
    dur,
    buildupEnd: 0.045,
    telegraphEnd: holdEnd,
    holdStart,
    holdEnd,
    climaxEnd: 0.145,
    sustainEnd: buffDur,
    hdrPeak: PAL.w.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oz = oz;
      d.allyIds = allyIds;

      // Beat 2 — Soft ivory perimeter contour at exact r = 450 px
      d.perimeter = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.w.mid,
        secondary: PAL.w.dark,
        core: PAL.w.core,
        spinDir: 1.0,
      });
      if (d.perimeter) {
        d.perimeter.setPos(ox, 0.05, oz);
        d.perimeter.setRot(-HALF_PI, 0, 0);
      }

      // Beat 3-4 — Billowing 3D ivory micro-foam wave (Cresting Wave with DEPTH_FADE_GLSL seam)
      d.foamWave = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        inner: PAL.w.mid,
        hot: PAL.w.core,
        swirlTwist: 2.2,
        spinSpeed: 1.25,
        radialSpeed: 0.65,
        flowStrength: 0.18,
        serration: 0.16,
        hdrBoost: PAL.w.peak,
      });
      if (d.foamWave) d.foamWave.setPos(ox, 0.09, oz);

      // 4 sculpted curling wave-crest lips rolling outward flush to R = 4.50
      const crestCount = k.lite ? 2 : 4;
      d.crestCount = crestCount;
      d.c0 = ctx.mesh('ribbon', 'waveCrest', { outer: PAL.w.dark, mid: PAL.w.mid, hot: PAL.w.core, scrollSpeed: 2.0, hdrBoost: PAL.w.peak });
      d.c1 = ctx.mesh('ribbon', 'waveCrest', { outer: PAL.w.dark, mid: PAL.w.mid, hot: PAL.w.core, scrollSpeed: 2.0, hdrBoost: PAL.w.peak });
      d.c2 = crestCount > 2 ? ctx.mesh('ribbon', 'waveCrest', { outer: PAL.w.dark, mid: PAL.w.mid, hot: PAL.w.core, scrollSpeed: 2.0, hdrBoost: PAL.w.peak }) : null;
      d.c3 = crestCount > 3 ? ctx.mesh('ribbon', 'waveCrest', { outer: PAL.w.dark, mid: PAL.w.mid, hot: PAL.w.core, scrollSpeed: 2.0, hdrBoost: PAL.w.peak }) : null;

      // Swirling latte-rosetta heal ribbon wrapping Brew (+ allies) for full 3000ms
      d.rosettaA = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 1.8,
        hdrBoost: 1.75,
      });
      d.rosettaB = !k.lite ? ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.w.dark,
        mid: PAL.w.mid,
        hot: PAL.w.core,
        scrollSpeed: 2.2,
        hdrBoost: 1.65,
      }) : null;

      // Soft ivory +12% MS foot vapor motes orbiting Brew & buffed allies
      _oPos.x = ox; _oPos.y = 0.25; _oPos.z = oz;
      d.motes = ctx.swarmInstanced('glint', {
        mode: 'custom',
        origin: _oPos,
        count: k.lite ? 10 : 20,
        delay: holdEnd,
        life: dur - holdEnd,
        colorA: PAL.w.core,
        colorB: PAL.w.mid,
        hdr: 1.55,
      });

      // Soft rising milk-vapor puffs (smokePuff atlas)
      d.s0 = ctx.mesh('smoke', 'plane', { shadow: '#3B3126', lit: '#F5E6D3', softRange: 0.9 });
      d.s1 = !k.lite ? ctx.mesh('smoke', 'plane', { shadow: '#3B3126', lit: '#F5E6D3', softRange: 0.9 }) : null;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      let cx = d.ox;
      let cz = d.oz;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'feet', _v0);
        cx = _v0.x;
        cz = _v0.z;
      }

      // Perimeter contour
      if (d.perimeter) {
        const pOp = t < 0.75
          ? smoothstep(0, 0.04, t) * (1.0 - smoothstep(0.28, 0.75, t)) * (1.0 - 0.35 * beats.holdDip)
          : 0;
        d.perimeter.setVisible(pOp > 0.01);
        if (pOp > 0.01) {
          d.perimeter.setPos(d.ox, 0.05, d.oz);
          d.perimeter.setScale(R * 2.0, R * 2.0, 1.0);
          d.perimeter.setOpacity(pOp * 0.75);
          d.perimeter.setTime(t);
        }
      }

      // Plush rising ivory micro-foam wave stopping flush at R = 4.50
      const uWave = remap(t, holdEnd, waveEnd);
      const uWaveFade = remap(t, waveEnd, 1.50);
      if (d.foamWave) {
        const fwOp = t >= holdEnd && uWaveFade < 0.99
          ? smoothstep(0, 0.08, uWave) * (1.0 - smoothstep(0.0, 1.0, uWaveFade))
          : 0;
        d.foamWave.setVisible(fwOp > 0.01);
        if (fwOp > 0.01) {
          const curR = R * (0.14 + 0.86 * easeOutCubic(uWave));
          d.foamWave.setPos(d.ox, 0.09, d.oz);
          d.foamWave.setScale(curR, 1.15 + 0.55 * beats.climax, curR);
          d.foamWave.setOpacity(fwOp * 0.86);
          d.foamWave.setDissolve(uWaveFade * 0.95);
          d.foamWave.setHdr(lerp(PAL.w.peak, 1.15, uWave));
          d.foamWave.setTime(t);
        }
      }

      // 4 curling wave crests racing to R = 4.50
      for (let i = 0; i < d.crestCount; i += 1) {
        const cr = i === 0 ? d.c0 : i === 1 ? d.c1 : i === 2 ? d.c2 : d.c3;
        if (!cr) continue;
        const crOp = t >= holdEnd && uWaveFade < 0.92
          ? smoothstep(0, 0.08, uWave) * (1.0 - smoothstep(0.55, 1.0, uWave)) * (1.0 - uWaveFade)
          : 0;
        cr.setVisible(crOp > 0.01);
        if (crOp > 0.01) {
          const ang = (i * TWO_PI) / d.crestCount + uWave * 0.55;
          const dist = R * (0.18 + 0.78 * easeOutCubic(uWave));
          const sx = (0.75 + 1.05 * easeOutQuad(uWave));
          const sy = (0.52 + 0.45 * Math.sin(uWave * Math.PI)) * (1.0 - 0.5 * uWaveFade);
          cr.setPos(d.ox + Math.cos(ang) * dist, 0.06, d.oz + Math.sin(ang) * dist);
          cr.setRot(0, HALF_PI - ang, 0);
          cr.setScale(sx, sy, 0.85);
          cr.setOpacity(crOp * 0.9);
          cr.setDissolve(smoothstep(0.50, 1.0, uWave) * 0.85);
          cr.setHdr(lerp(PAL.w.peak, 1.25, uWave));
          cr.setTime(t);
        }
      }

      // Sustained 3000ms latte-rosetta heal ribbons hugging Brew
      const ribOp = t >= holdEnd ? smoothstep(holdEnd, 0.20, t) * (1.0 - beats.aftermath) : 0;
      if (d.rosettaA) {
        d.rosettaA.setVisible(ribOp > 0.01);
        if (ribOp > 0.01) {
          d.rosettaA.setPos(cx, 0.52 + Math.sin(t * 2.4) * 0.10, cz);
          d.rosettaA.setRot(0.24, t * 2.1, 0.18);
          d.rosettaA.setScale(0.76, 0.68, 0.76);
          d.rosettaA.setOpacity(ribOp * 0.78);
          d.rosettaA.setDissolve(beats.aftermath * 0.95);
          d.rosettaA.setHdr(lerp(1.7, 1.15, remap(t, 0.25, buffDur)));
          d.rosettaA.setTime(t);
        }
      }
      if (d.rosettaB) {
        d.rosettaB.setVisible(ribOp > 0.01);
        if (ribOp > 0.01) {
          d.rosettaB.setPos(cx, 0.88 + Math.cos(t * 2.8) * 0.08, cz);
          d.rosettaB.setRot(-0.22, -t * 2.5, -0.15);
          d.rosettaB.setScale(0.62, 0.55, 0.62);
          d.rosettaB.setOpacity(ribOp * 0.68);
          d.rosettaB.setDissolve(beats.aftermath * 0.95);
          d.rosettaB.setTime(t);
        }
      }

      // Swirling +12% MS ivory vapor motes around Brew & supplied allies inside 450px
      if (d.motes && t >= holdEnd) {
        const mFade = smoothstep(holdEnd, 0.25, t) * (1.0 - beats.aftermath);
        const list = d.allyIds;
        const aLen = list && list.length ? list.length : 0;
        const cnt = d.motes.count;
        for (let i = 0; i < cnt; i += 1) {
          if (mFade <= 0.01) {
            d.motes.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          let ax = cx;
          let az = cz;
          if (aLen > 0) {
            const aid = list[i % aLen];
            if (aid != null && k.ent(aid)) {
              k.socketPos(aid, 'feet', _v1);
              if (Math.hypot(_v1.x - d.ox, _v1.z - d.oz) <= R + 0.55) {
                ax = _v1.x;
                az = _v1.z;
              }
            }
          }
          const frac = i / cnt;
          const ang = frac * TWO_PI * 2.0 + t * 2.8;
          const rad = 0.42 + 0.28 * (i % 3) * 0.5;
          const lift = ((t * 0.65 + frac) % 1.0);
          const scl = (0.11 + 0.08 * Math.sin(lift * Math.PI)) * mFade;
          d.motes.setInstance(
            i,
            ax + Math.cos(ang) * rad,
            0.12 + lift * 1.25,
            az + Math.sin(ang) * rad,
            0, 0, 0,
            scl, scl, scl,
            (i & 1) ? PAL.w.hexCore : PAL.w.hexMid,
            1.45,
          );
        }
      }

      // Soft dissipating milk vapor puffs
      for (let i = 0; i < 2; i += 1) {
        const sm = i === 0 ? d.s0 : d.s1;
        if (!sm) continue;
        const uSm = remap(t, 0.22 + i * 0.25, 1.55);
        const op = Math.sin(uSm * Math.PI) * 0.44;
        sm.setVisible(op > 0.01);
        if (op > 0.01) {
          const ang = i * 3.1 + uSm * 0.8;
          const sz = 1.25 + uSm * 1.45;
          sm.setPos(d.ox + Math.cos(ang) * (R * 0.35), 0.38 + uSm * 1.35, d.oz + Math.sin(ang) * (R * 0.35));
          sm.mesh.lookAt(ctx.cameraPos);
          sm.setScale(sz, sz, 1.0);
          sm.setOpacity(op);
          sm.setDissolve(smoothstep(0.45, 1.0, uSm) * 0.9);
        }
      }
    },
  });

  return true;
}

// =============================================================================
// ROW 4 — E: Syrup Spill (`Spline Tendrils`, r = 190 px, delay = 400 ms, +SYRUP)
// =============================================================================
function castE(k, m) {
  if (!k || !m || !fin(m.x, m.y)) return false;
  const sid = m.sid;
  recordIngredientAdded(k, sid, 'G');

  const tx = m.x * S;
  const tz = m.y * S;
  const R = (m.r || 190) * S; // 1.90 units
  const delay = Math.max(0.16, (m.delay || 400) / 1000);
  const holdLen = Math.min(0.060, delay * 0.25); // 60ms bottle-tip / apex hang at [340ms, 400ms]
  const holdStart = Math.max(0.05, delay - holdLen);

  if (sid != null) {
    k.recoil(sid, 'e', 0.60);
    k.pulseRim(sid, PAL.e.hexMid, 1.2, 0.25);
    k.socketPos(sid, 'weapon_tip', _v0);
  } else {
    const me = k.me(m);
    _v0.set(me.x * S, 0.85, me.y * S);
  }
  const sx = _v0.x;
  const sy = _v0.y;
  const sz = _v0.z;
  const dist = Math.hypot(tx - sx, tz - sz);
  const arcLift = clamp(1.15 + dist * 0.22, 1.35, 2.55);

  if (!k.vfxPool || !k.spawnEffect) return false;

  k.spawnEffect({
    dur: delay + 0.04,
    buildupEnd: Math.min(0.11, holdStart * 0.35),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.04,
    sustainEnd: delay + 0.04,
    hdrPeak: PAL.e.peak,
    onInit(ctx) {
      const d = ctx.data;

      // Honey-drop perimeter bezel reinforcing authoritative telegraph.js r = 190 px
      d.bezel = ctx.mesh('sigil', 'plane', {
        style: 2,
        primary: PAL.e.mid,
        secondary: PAL.e.dark,
        core: PAL.e.core,
        spinDir: 1.0,
      });
      if (d.bezel) {
        d.bezel.setPos(tx, 0.06, tz);
        d.bezel.setRot(-HALF_PI, 0, 0);
      }

      // Thick glossy caramel-syrup glob arcing from weapon_tip
      d.glob = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 2.0,
        contactWidth: 0.45,
        hdrBoost: 1.85,
      });
      if (d.glob) d.glob.setPos(sx, sy, sz);

      // Stretching honey-amber pour ribbon trailing the arcing glob
      d.pourTrail = ctx.trail({
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 3.0,
        hdrBoost: 1.7,
      });
      if (d.pourTrail) {
        _v1.set(sx, sy, sz);
        d.pourTrail.reset(_v1);
      }
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uArc = remap(t, 0, holdStart);
      const uHold = remap(t, holdStart, delay);
      const inHold = t >= holdStart;

      let gx;
      let gy;
      let gz;
      if (!inHold) {
        gx = lerp(sx, tx, uArc);
        gz = lerp(sz, tz, uArc);
        gy = lerp(sy, 1.05, uArc) + Math.sin(uArc * Math.PI) * arcLift;
      } else {
        // 60ms apex hang stillness, then vertical viscous drop right onto t = delay
        const drop = easeInQuad(remap(uHold, 0.65, 1.0));
        gx = tx;
        gz = tz;
        gy = lerp(1.05, 0.20, drop) + Math.sin(uHold * Math.PI) * 0.05;
      }

      if (d.glob) {
        const vis = t <= delay + 0.015;
        d.glob.setVisible(vis);
        if (vis) {
          const stretchY = inHold ? lerp(1.25, 1.65, uHold) : (0.95 + 0.25 * Math.sin(uArc * Math.PI));
          const radXZ = 0.24 / Math.sqrt(stretchY);
          d.glob.setPos(gx, gy, gz);
          d.glob.setRot(t * 4.0, t * 2.5, 0);
          d.glob.setScale(radXZ, 0.26 * stretchY, radXZ);
          d.glob.setOpacity(1.0);
          d.glob.setHdr(inHold ? lerp(1.6, PAL.e.peak, uHold) : 1.7);
          d.glob.setTime(t);
        }
      }

      if (d.pourTrail) {
        const trOp = (1.0 - smoothstep(delay - 0.02, delay + 0.04, t)) * 0.85;
        d.pourTrail.setVisible(trOp > 0.01);
        if (trOp > 0.01) {
          syncParabolicTrail(d.pourTrail, sx, sy, sz, tx, 1.05, tz, arcLift, uArc, ctx.cameraPos, 0.20);
          d.pourTrail.setOpacity(trOp);
          d.pourTrail.setTime(t);
        }
      }

      if (d.bezel) {
        const pulse = 1.0 - 0.05 * beats.holdDip;
        d.bezel.setScale(R * 2.0 * pulse, R * 2.0 * pulse, 1.0);
        d.bezel.setOpacity((0.28 + 0.50 * easeOutQuad(uArc)) * (1.0 - 0.45 * beats.holdDip));
        d.bezel.setTime(t);
      }
    },
  });

  // Preserve router.js authoritative telegraph.js + land()
  return false;
}

function landE(k, m, x, y) {
  if (!k || !fin(x, y)) return;
  const wx = x * S;
  const wz = y * S;
  const R = (m && m.r ? m.r : 190) * S; // 1.90 units

  // Beat 3b — Glossy amber splash peak + subtle sticky radial ripple
  k.bloomPulse(0.42, 0.14);
  k.lightWorld(wx, 0.85, wz, PAL.e.hexMid, 10, 0.30);
  k.shake(0.06);
  triggerImpactPost(k, wx, 0.35, wz, IMP_E_SPLAT, 1.0);

  if (!k.vfxPool || !k.spawnEffect) return;

  k.spawnEffect({
    dur: 1.70, // 400ms..2100ms total span
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.005,
    climaxEnd: 0.075,
    sustainEnd: 0.95,
    hdrPeak: PAL.e.peak,
    onInit(ctx) {
      const d = ctx.data;

      // Glossy amber impact splat crown
      d.splatCrown = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.e.dark,
        mid: PAL.e.mid,
        core: PAL.e.core,
        fresnelPower: 1.8,
        hdrBoost: PAL.e.peak,
      });
      if (d.splatCrown) d.splatCrown.setPos(wx, 0.25, wz);

      // Caramel-syrup hardening glaze puddle (DEPTH_FADE_GLSL floor seam)
      d.glaze = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        inner: PAL.e.mid,
        hot: PAL.e.core,
        swirlTwist: 1.4,
        spinSpeed: 0.55,
        radialSpeed: 0.22,
        flowStrength: 0.16,
        serration: 0.28,
        hdrBoost: 1.85,
      });
      if (d.glaze) d.glaze.setPos(wx, 0.07, wz);

      // Coiled glossy syrup splatter ribbons
      d.coilA = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 1.4,
        hdrBoost: 2.1,
      });
      d.coilB = !k.lite ? ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.e.dark,
        mid: PAL.e.mid,
        hot: PAL.e.core,
        scrollSpeed: 1.6,
        hdrBoost: 1.9,
      }) : null;

      // 3 stretching viscous honey-syrup spline ropes (lightning strip curved smooth splines)
      d.rope0 = ctx.lightning({ outer: PAL.e.dark, mid: PAL.e.mid, hot: PAL.e.core, scrollSpeed: 1.8, hdrBoost: 2.2 });
      d.rope1 = ctx.lightning({ outer: PAL.e.dark, mid: PAL.e.mid, hot: PAL.e.core, scrollSpeed: 1.8, hdrBoost: 2.2 });
      d.rope2 = !k.lite ? ctx.lightning({ outer: PAL.e.dark, mid: PAL.e.mid, hot: PAL.e.core, scrollSpeed: 1.8, hdrBoost: 2.2 }) : null;
      d.ropeSeed = (ctx.rng() * 900) | 0;

      // 10 seeded stretching caramel-syrup spline tendrils (10 tendrils x 4 segments = 40 instances, 1 bank)
      const tendrilCount = k.lite ? 6 : 10;
      const segsPer = 4;
      d.tendrilCount = tendrilCount;
      d.segsPer = segsPer;
      d.tAng = new Float32Array(tendrilCount);
      d.tReach = new Float32Array(tendrilCount);
      d.tArch = new Float32Array(tendrilCount);
      for (let i = 0; i < tendrilCount; i += 1) {
        d.tAng[i] = (i * TWO_PI) / tendrilCount + ctx.rngRange(-0.22, 0.22);
        d.tReach[i] = R * ctx.rngRange(0.76, 1.02);
        d.tArch[i] = ctx.rngRange(0.22, 0.56);
      }
      _oPos.x = wx; _oPos.y = 0.12; _oPos.z = wz;
      d.tendrils = ctx.swarmInstanced('shard', {
        mode: 'custom',
        origin: _oPos,
        count: tendrilCount * segsPer,
        life: 1.70,
        colorA: PAL.e.mid,
        colorB: PAL.e.dark,
        hdr: 1.85,
      });

      // 10 seeded amber sugar droplets settling into the glaze
      d.sugarDrops = ctx.burstInstanced('debris', {
        origin: _oPos,
        count: k.lite ? 6 : 10,
        delay: 0.02,
        life: 0.85,
        speedMin: 1.1,
        speedMax: 2.9,
        upMin: 1.3,
        upMax: 3.1,
        gravity: 9.6,
        scaleMin: 0.08,
        scaleMax: 0.15,
        colorA: PAL.e.core,
        colorB: PAL.e.mid,
        hdr: 1.65,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uOpen = easeOutExpo(remap(t, 0, 0.18));
      const uHarden = beats.aftermath; // 0->1 over 0.95..1.70s

      // Glossy amber impact splash peak
      if (d.splatCrown) {
        const uC = remap(t, 0, 0.20);
        const op = (1.0 - smoothstep(0.25, 1.0, uC)) * 0.95;
        d.splatCrown.setVisible(op > 0.01);
        if (op > 0.01) {
          d.splatCrown.setScale(0.32 + uC * 0.85, 0.45 * (1.0 - uC * 0.65), 0.32 + uC * 0.85);
          d.splatCrown.setOpacity(op);
          d.splatCrown.setHdr(lerp(PAL.e.peak, 1.1, uC));
          d.splatCrown.setTime(t);
        }
      }

      // Floor caramel glaze hardening from glossy amber to dull #382206 and eroding
      if (d.glaze) {
        const gOp = (1.0 - smoothstep(0.0, 1.0, uHarden)) * 0.90;
        d.glaze.setVisible(gOp > 0.01);
        if (gOp > 0.01) {
          const rad = R * (0.25 + 0.75 * uOpen);
          d.glaze.setScale(rad, 0.6, rad);
          d.glaze.setOpacity(gOp);
          d.glaze.setDissolve(uHarden * 0.95);
          d.glaze.setHdr(lerp(PAL.e.peak * 0.82, 0.75, uHarden));
          d.glaze.setTime(t * (1.0 - 0.6 * uHarden));
        }
      }

      // Coiled honey ribbons splashing outward
      if (d.coilA) {
        const cOp = (1.0 - smoothstep(0.45, 1.0, remap(t, 0, 1.35))) * 0.85;
        d.coilA.setVisible(cOp > 0.01);
        if (cOp > 0.01) {
          const rad = R * (0.35 + 0.58 * easeOutCubic(remap(t, 0, 0.32)));
          d.coilA.setPos(wx, 0.22 * (1.0 - 0.65 * uHarden), wz);
          d.coilA.setRot(0.16, t * 1.1, 0);
          d.coilA.setScale(rad, 0.42 * (1.0 - 0.5 * uHarden), rad);
          d.coilA.setOpacity(cOp);
          d.coilA.setDissolve(uHarden * 0.92);
          d.coilA.setHdr(lerp(PAL.e.peak, 0.85, uHarden));
          d.coilA.setTime(t);
        }
      }
      if (d.coilB) {
        const cOp = (1.0 - smoothstep(0.45, 1.0, remap(t, 0, 1.25))) * 0.75;
        d.coilB.setVisible(cOp > 0.01);
        if (cOp > 0.01) {
          const rad = R * (0.25 + 0.48 * easeOutCubic(remap(t, 0, 0.28)));
          d.coilB.setPos(wx, 0.36 * (1.0 - 0.7 * uHarden), wz);
          d.coilB.setRot(-0.18, -t * 1.4 + 1.5, 0);
          d.coilB.setScale(rad, 0.35, rad);
          d.coilB.setOpacity(cOp);
          d.coilB.setDissolve(uHarden * 0.92);
          d.coilB.setTime(t);
        }
      }

      // 3 stretching viscous honey-syrup spline ropes
      const ropeOp = smoothstep(0, 0.04, t) * (1.0 - smoothstep(0.25, 1.0, uHarden));
      for (let i = 0; i < 3; i += 1) {
        const rope = i === 0 ? d.rope0 : i === 1 ? d.rope1 : d.rope2;
        if (!rope) continue;
        rope.setVisible(ropeOp > 0.01);
        if (ropeOp > 0.01) {
          const angA = (i * TWO_PI) / 3 + 0.25;
          const angB = angA + 2.1;
          const rad = R * (0.30 + 0.65 * easeOutCubic(remap(t, 0, 0.35)));
          _v0.set(wx + Math.cos(angA) * rad * 0.25, 0.14, wz + Math.sin(angA) * rad * 0.25);
          _v1.set(wx + Math.cos(angB) * rad, 0.10, wz + Math.sin(angB) * rad);
          _lOpts.seed = d.ropeSeed + i * 31;
          _lOpts.jitter = 0.12 * (1.0 - 0.5 * uHarden);
          _lOpts.widthStart = 0.13 * (1.0 - 0.4 * uHarden);
          _lOpts.widthEnd = 0.05;
          _lOpts.archY = (0.38 + 0.16 * beats.climax) * (1.0 - 0.65 * uHarden);
          rope.update(_v0, _v1, _lOpts);
          rope.setOpacity(ropeOp * 0.88);
          rope.setDissolve(uHarden * 0.95);
          rope.setHdr(lerp(2.2, 0.85, uHarden));
          rope.setTime(t);
        }
      }

      // 10 seeded stretching caramel-syrup spline tendrils pulling taut across the floor
      if (d.tendrils) {
        const tCount = d.tendrilCount;
        const sPer = d.segsPer;
        const stretch = easeOutBack(remap(t, 0, 0.28));
        const taut = 1.0 - 0.65 * uHarden;
        const fade = 1.0 - smoothstep(0.15, 1.0, uHarden);
        let idx = 0;
        for (let i = 0; i < tCount; i += 1) {
          const ang = d.tAng[i];
          const reach = d.tReach[i] * Math.min(1.06, stretch);
          const archH = d.tArch[i] * taut;
          const dx = Math.cos(ang);
          const dz = Math.sin(ang);
          const yaw = Math.atan2(dx, dz);
          for (let s = 0; s < sPer; s += 1) {
            if (fade <= 0.01) {
              d.tendrils.setInstance(idx, 0, -50, 0, 0, 0, 0, 0, 0, 0);
              idx += 1;
              continue;
            }
            const u = (s + 0.5) / sPer;
            const dist = reach * u;
            const sway = Math.sin(u * Math.PI + t * 2.4 + i) * 0.10 * taut;
            const px = wx + dx * dist - dz * sway;
            const pz = wz + dz * dist + dx * sway;
            const py = 0.06 + Math.sin(u * Math.PI) * archH;
            const pitch = HALF_PI + Math.cos(u * Math.PI) * archH * 0.85;
            const segLen = (reach / sPer) * 1.12;
            const thick = (0.14 - 0.04 * u) * fade;
            const col = s === 0 ? PAL.e.hexCore : (uHarden > 0.55 ? 0x382206 : PAL.e.hexMid);
            const hdr = lerp(s === 0 ? 2.1 : 1.55, 0.72, uHarden);
            d.tendrils.setInstance(idx, px, py, pz, pitch, yaw, 0, thick, segLen, thick, col, hdr);
            idx += 1;
          }
        }
      }
    },
  });
}

// =============================================================================
// ROW 5 — R (Shot): Serve: Triple Espresso (`Fault-Line Rupture`)
// =============================================================================
function castRShot(k, m, mixStr, sizeMul, isStandalone) {
  if (!k || !fin(m.x, m.y)) return false;
  const sid = m.sid;
  const tx = m.x * S;
  const tz = m.y * S;
  const R = (m.r || 290) * S; // 2.90 units (authoritative hitbox radius never altered)
  const delay = Math.max(0.20, (m.delay || 450) / 1000);
  const holdLen = Math.min(0.085, delay * 0.30); // 85ms service-bell ding + pressure silence
  const holdStart = Math.max(0.06, delay - holdLen);

  if (sid != null) {
    k.recoil(sid, 'r', 0.78);
    k.pulseRim(sid, PAL.rShot.hexMid, 1.7, 0.42);
    spawnServiceBellCollapse(k, sid, mixStr, PAL.rShot, sizeMul);
    k.socketPos(sid, 'weapon_tip', _v0);
  } else {
    const me = k.me(m);
    _v0.set(me.x * S, 0.9, me.y * S);
  }

  if (!k.vfxPool || !k.spawnEffect) return false;

  const rec = sid != null ? _rServeMem.get(sid) : null;

  k.spawnEffect({
    dur: delay + 0.06,
    buildupEnd: Math.min(0.13, holdStart * 0.4),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.06,
    sustainEnd: delay + 0.06,
    hdrPeak: PAL.rShot.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.triggeredStandalone = false;

      // Brass pressure-gauge caldera telegraph ring (exact R = 2.90)
      d.gauge = ctx.mesh('sigil', 'plane', {
        style: 4,
        primary: PAL.rShot.mid,
        secondary: PAL.rShot.dark,
        core: PAL.rShot.core,
        spinDir: 1.0,
      });
      if (d.gauge) {
        d.gauge.setPos(tx, 0.06, tz);
        d.gauge.setRot(-HALF_PI, 0, 0);
      }

      // Pressurized dark-roasted steam jet venting down onto caldera center
      d.ventBeam = ctx.mesh('beam', 'beam', {
        dark: PAL.rShot.dark,
        mid: PAL.rShot.mid,
        core: PAL.rShot.core,
        scrollSpeed: 4.6,
        contactWidth: 0.65,
        hdrBoost: 1.85,
      });

      // Swirling pressure suction motes converging inward before eruption
      _oPos.x = tx; _oPos.y = 0.25; _oPos.z = tz;
      d.suction = ctx.swarmInstanced('glint', {
        mode: 'suction',
        origin: _oPos,
        count: k.lite ? 8 : Math.round(16 * sizeMul),
        radius: R * 0.92,
        height: 1.15,
        speed: 3.6,
        life: delay,
        scaleMin: 0.10,
        scaleMax: 0.20,
        colorA: PAL.rShot.core,
        colorB: PAL.rShot.mid,
        hdr: 1.8,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uPre = remap(t, 0, holdStart);
      const inHold = t >= holdStart;

      if (d.gauge) {
        // Vibrating brass pressure-gauge ticks tightening sharply during 85ms pressure silence
        const vib = inHold ? 0 : Math.sin(t * 48.0) * 0.015 * uPre;
        const scl = (1.0 - 0.07 * beats.holdDip + vib) * R * 2.0;
        d.gauge.setScale(scl, scl, 1.0);
        d.gauge.setOpacity((0.35 + 0.55 * easeOutQuad(uPre)) * (1.0 - 0.68 * beats.holdDip));
        d.gauge.setTime(t * (1.0 + 1.8 * uPre));
      }

      if (d.ventBeam) {
        const bOp = smoothstep(0, 0.08, t) * (1.0 - 0.72 * beats.holdDip) * (t <= delay ? 1.0 : 0);
        d.ventBeam.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          const rad = (0.30 + 0.45 * uPre) * (1.0 - 0.5 * beats.holdDip) * (0.75 + 0.25 * sizeMul);
          d.ventBeam.setPos(tx, 3.8, tz);
          d.ventBeam.setRot(HALF_PI, 0, 0);
          d.ventBeam.setScale(rad, rad, 3.8);
          d.ventBeam.setOpacity(bOp * 0.65);
          d.ventBeam.setHdr(lerp(1.4, 0.45, beats.holdDip));
          d.ventBeam.setTime(t);
        }
      }

      // Standalone Lab fallback if `k:'serve'` was sent without a follow-up inner `circle`
      if (isStandalone && !d.triggeredStandalone && t >= delay && (!rec || !rec.hasInnerCircle)) {
        d.triggeredStandalone = true;
        landRShot(k, m, m.x, m.y, sizeMul);
      }
    },
  });

  return false;
}

function landRShot(k, m, x, y, sizeMulArg) {
  if (!k || !fin(x, y)) return;
  const sid = m && m.sid != null ? m.sid : null;
  const rec = sid != null ? _rServeMem.get(sid) : null;
  const sizeMul = fin(sizeMulArg) ? sizeMulArg : (rec ? rec.sizeMul : 1.0);

  const wx = x * S;
  const wz = y * S;
  const R = (m && m.r ? m.r : 290) * S; // 2.90 units

  // Beat 3b — 2-frame espresso-gold shockwave + strong optical shockwave + PointLight + trauma shake
  k.bloomPulse(0.55 * (0.78 + 0.22 * sizeMul), 0.24);
  k.lightWorld(wx, 1.35, wz, PAL.rShot.hexMid, 18 * sizeMul, 0.36);
  k.shake(0.15 * sizeMul);
  triggerImpactPost(k, wx, 0.55, wz, IMP_R_SHOT, 0.72 + 0.28 * sizeMul);

  if (!k.vfxPool || !k.spawnEffect) return;

  k.spawnEffect({
    dur: 1.65, // 450ms..2100ms total span
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.005,
    climaxEnd: 0.095,
    sustainEnd: 0.85,
    hdrPeak: PAL.rShot.peak * (0.85 + 0.15 * sizeMul),
    onInit(ctx) {
      const d = ctx.data;

      // 2-frame 3.0x HDR espresso-gold shockwave ring
      d.shockRing = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.rShot.dark,
        mid: PAL.rShot.mid,
        hot: PAL.rShot.core,
        scrollSpeed: 4.5,
        hdrBoost: PAL.rShot.peak,
      });
      if (d.shockRing) d.shockRing.setPos(wx, 0.14, wz);

      // Glowing dark-roast caldera floor fissures (DEPTH_FADE_GLSL floor crevices)
      d.caldera = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.rShot.dark,
        mid: PAL.rShot.mid,
        inner: PAL.rShot.mid,
        hot: PAL.rShot.core,
        swirlTwist: 0.85,
        spinSpeed: 0.35,
        radialSpeed: 0.28,
        flowStrength: 0.15,
        serration: 0.42,
        hdrBoost: 2.35,
      });
      if (d.caldera) d.caldera.setPos(wx, 0.07, wz);

      // Over-extracted volcanic espresso geyser column (vertical beam)
      d.geyser = ctx.mesh('beam', 'beam', {
        dark: PAL.rShot.dark,
        mid: PAL.rShot.mid,
        core: PAL.rShot.core,
        scrollSpeed: 6.2,
        contactWidth: 0.72,
        hdrBoost: PAL.rShot.peak,
      });
      if (d.geyser) {
        d.geyser.setPos(wx, 0.05, wz);
        d.geyser.setRot(-HALF_PI, 0, 0);
      }

      // 4 radial beveled Fault-Line Rupture crust ridges erupting from caldera center
      const ridgeCount = k.lite ? 2 : 4;
      d.ridgeCount = ridgeCount;
      d.r0 = ctx.mesh('solid', 'faultSlab', { dark: PAL.rShot.dark, mid: PAL.rShot.mid, core: PAL.rShot.core, fresnelPower: 2.2, hdrBoost: 2.1 });
      d.r1 = ctx.mesh('solid', 'faultSlab', { dark: PAL.rShot.dark, mid: PAL.rShot.mid, core: PAL.rShot.core, fresnelPower: 2.2, hdrBoost: 2.1 });
      d.r2 = ridgeCount > 2 ? ctx.mesh('solid', 'faultSlab', { dark: PAL.rShot.dark, mid: PAL.rShot.mid, core: PAL.rShot.core, fresnelPower: 2.2, hdrBoost: 2.1 }) : null;
      d.r3 = ridgeCount > 3 ? ctx.mesh('solid', 'faultSlab', { dark: PAL.rShot.dark, mid: PAL.rShot.mid, core: PAL.rShot.core, fresnelPower: 2.2, hdrBoost: 2.1 }) : null;
      d.ridgeSeed = ctx.rngRange(0, TWO_PI);

      // 10 beveled cracked espresso-crust slabs ringing the 290 px caldera perimeter
      const slabCount = k.lite ? 6 : 10;
      d.slabCount = slabCount;
      d.slabAng = new Float32Array(slabCount);
      d.slabTilt = new Float32Array(slabCount);
      for (let i = 0; i < slabCount; i += 1) {
        d.slabAng[i] = (i * TWO_PI) / slabCount + ctx.rngRange(-0.14, 0.14);
        d.slabTilt[i] = ctx.rngRange(0.28, 0.58);
      }
      _oPos.x = wx; _oPos.y = 0.08; _oPos.z = wz;
      d.slabs = ctx.swarmInstanced('debris', {
        mode: 'custom',
        origin: _oPos,
        count: slabCount,
        life: 1.65,
        colorA: PAL.rShot.dark,
        colorB: PAL.rShot.mid,
        hdr: 1.35,
      });

      // High-pressure brass steam spikes erupting upward along the caldera cracks
      const spikeCount = k.lite ? 6 : Math.max(6, Math.round(14 * sizeMul));
      d.spikeCount = spikeCount;
      d.spikeAng = new Float32Array(spikeCount);
      d.spikeRad = new Float32Array(spikeCount);
      for (let i = 0; i < spikeCount; i += 1) {
        d.spikeAng[i] = (i * TWO_PI) / spikeCount + ctx.rngRange(-0.2, 0.2);
        d.spikeRad[i] = R * ctx.rngRange(0.25, 0.88);
      }
      d.spikes = ctx.swarmInstanced('shard', {
        mode: 'custom',
        origin: _oPos,
        count: spikeCount,
        life: 1.15,
        colorA: PAL.rShot.core,
        colorB: PAL.rShot.mid,
        hdr: 2.35,
      });

      // Rising espresso steam sparks + 3 billowing scalding espresso steam plumes
      d.steamFlecks = ctx.burstInstanced('glint', {
        origin: _oPos,
        count: k.lite ? 10 : Math.max(12, Math.round(22 * sizeMul)),
        delay: 0.04,
        life: 1.45,
        spreadRadius: R * 0.72,
        speedMin: 0.4,
        speedMax: 1.6,
        upMin: 1.8,
        upMax: 4.2 * (0.75 + 0.25 * sizeMul),
        drag: 1.4,
        gravity: -0.4,
        scaleMin: 0.12,
        scaleMax: 0.26,
        colorA: PAL.rShot.core,
        colorB: PAL.rShot.mid,
        hdr: 1.9,
      });

      d.s0 = ctx.mesh('smoke', 'plane', { shadow: '#291208', lit: '#C8864A', softRange: 0.9 });
      d.s1 = ctx.mesh('smoke', 'plane', { shadow: '#291208', lit: '#F5E6D3', softRange: 0.9 });
      d.s2 = !k.lite ? ctx.mesh('smoke', 'plane', { shadow: '#291208', lit: '#C8864A', softRange: 0.9 }) : null;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uAfter = beats.aftermath;

      // 2-frame espresso-gold shockwave ring
      if (d.shockRing) {
        const uS = remap(t, 0, 0.30);
        const op = (1.0 - smoothstep(0.18, 1.0, uS)) * 0.98;
        d.shockRing.setVisible(op > 0.01);
        if (op > 0.01) {
          const rad = R * (0.20 + 0.92 * easeOutExpo(uS));
          d.shockRing.setScale(rad, 0.55 * (1.0 - uS * 0.6), rad);
          d.shockRing.setOpacity(op);
          d.shockRing.setHdr(lerp(PAL.rShot.peak, 1.15, uS));
          d.shockRing.setTime(t);
        }
      }

      // Caldera floor scorch & magma-crema crevices
      if (d.caldera) {
        const cOp = (1.0 - smoothstep(0.0, 1.0, uAfter)) * 0.92;
        d.caldera.setVisible(cOp > 0.01);
        if (cOp > 0.01) {
          const rad = R * (0.40 + 0.60 * easeOutExpo(remap(t, 0, 0.12)));
          d.caldera.setScale(rad, 0.75, rad);
          d.caldera.setOpacity(cOp);
          d.caldera.setDissolve(uAfter * 0.96);
          d.caldera.setHdr(lerp(PAL.rShot.peak * 0.85, 0.65, uAfter));
          d.caldera.setTime(t);
        }
      }

      // Volcanic espresso geyser spout
      if (d.geyser) {
        const uG = remap(t, 0, 0.65);
        const gOp = (1.0 - smoothstep(0.32, 1.0, uG)) * 0.94;
        d.geyser.setVisible(gOp > 0.01);
        if (gOp > 0.01) {
          const h = (2.8 + 1.8 * sizeMul) * easeOutExpo(remap(t, 0, 0.14));
          const rad = (0.75 + 0.45 * sizeMul) * (1.0 - 0.35 * uG);
          d.geyser.setScale(rad, rad, h);
          d.geyser.setOpacity(gOp);
          d.geyser.setDissolve(smoothstep(0.35, 1.0, uG) * 0.95);
          d.geyser.setHdr(lerp(PAL.rShot.peak, 1.2, uG));
          d.geyser.setTime(t);
        }
      }

      // 4 radial beveled Fault-Line Rupture crust ridges
      const erupt = easeOutBack(remap(t, 0, 0.18));
      const settle = 1.0 - smoothstep(0.0, 1.0, uAfter);
      for (let i = 0; i < d.ridgeCount; i += 1) {
        const rg = i === 0 ? d.r0 : i === 1 ? d.r1 : i === 2 ? d.r2 : d.r3;
        if (!rg) continue;
        rg.setVisible(settle > 0.01);
        if (settle > 0.01) {
          const ang = d.ridgeSeed + (i * TWO_PI) / d.ridgeCount;
          const len = R * 0.95 * Math.min(1.05, erupt);
          const h = (0.85 + 0.55 * sizeMul) * Math.min(1.12, erupt) * settle;
          rg.setPos(wx, 0.02, wz);
          rg.setRot(0, ang, 0);
          rg.setScale(1.05, h, len);
          rg.setOpacity(settle * 0.96);
          rg.setDissolve(uAfter * 0.92);
          rg.setHdr(lerp(2.2, 0.72, uAfter));
          rg.setTime(t);
        }
      }

      // 10 beveled cracked espresso-crust slabs ringing the exact 290 px perimeter
      if (d.slabs) {
        const sPop = easeOutBack(remap(t, 0, 0.16));
        const sFade = 1.0 - smoothstep(0.15, 1.0, uAfter);
        for (let i = 0; i < d.slabCount; i += 1) {
          if (sFade <= 0.01) {
            d.slabs.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const ang = d.slabAng[i];
          const rad = R * (0.78 + 0.14 * Math.min(1.0, sPop));
          const sx = 0.58 * sFade;
          const sy = (0.48 + 0.30 * sizeMul) * Math.min(1.1, sPop) * sFade;
          const sz = 0.36 * sFade;
          d.slabs.setInstance(
            i,
            wx + Math.cos(ang) * rad,
            sy * 0.42,
            wz + Math.sin(ang) * rad,
            d.slabTilt[i],
            HALF_PI - ang,
            0,
            sx, sy, sz,
            (i & 1) ? 0x291208 : 0x5c2f16,
            lerp(1.45, 0.65, uAfter),
          );
        }
      }

      // High-pressure brass steam spikes shooting up along caldera crevices
      if (d.spikes) {
        const uSp = remap(t, 0.02, 1.05);
        const spOp = smoothstep(0, 0.08, uSp) * (1.0 - smoothstep(0.38, 1.0, uSp));
        for (let i = 0; i < d.spikeCount; i += 1) {
          if (spOp <= 0.01) {
            d.spikes.setInstance(i, 0, -50, 0, 0, 0, 0, 0, 0, 0);
            continue;
          }
          const ang = d.spikeAng[i];
          const rad = d.spikeRad[i];
          const h = (0.85 + 1.15 * sizeMul) * easeOutExpo(remap(uSp, 0, 0.22)) * spOp;
          d.spikes.setInstance(
            i,
            wx + Math.cos(ang) * rad,
            h * 0.48,
            wz + Math.sin(ang) * rad,
            0.18 * Math.sin(ang),
            ang,
            0.18 * Math.cos(ang),
            0.22 * spOp, h, 0.22 * spOp,
            (i & 1) ? PAL.rShot.hexCore : PAL.rShot.hexMid,
            lerp(PAL.rShot.peak, 1.1, uSp),
          );
        }
      }

      // Rising scalding espresso steam plumes
      for (let i = 0; i < 3; i += 1) {
        const sm = i === 0 ? d.s0 : i === 1 ? d.s1 : d.s2;
        if (!sm) continue;
        const uSm = remap(t, 0.08 + i * 0.14, 1.62);
        const op = Math.sin(uSm * Math.PI) * 0.56;
        sm.setVisible(op > 0.01);
        if (op > 0.01) {
          const ang = i * 2.1 + uSm * 0.7;
          const rad = R * 0.28 * (0.4 + uSm);
          const sz = (1.1 + uSm * 1.65) * (0.8 + 0.2 * sizeMul);
          sm.setPos(wx + Math.cos(ang) * rad, 0.45 + uSm * 2.55, wz + Math.sin(ang) * rad);
          sm.mesh.lookAt(ctx.cameraPos);
          sm.setScale(sz, sz * 1.15, 1.0);
          sm.setOpacity(op);
          sm.setDissolve(smoothstep(0.45, 1.0, uSm) * 0.9);
        }
      }
    },
  });
}

// =============================================================================
// ROW 6 — R (Milk): Serve: Latte Art (`Curved Refractive Dome/Wall`, r = 650 px)
// =============================================================================
function castRMilk(k, m, mixStr, sizeMul) {
  if (!k) return true;
  const sid = m && m.sid != null ? m.sid : null;
  if (sid != null) {
    k.recoil(sid, 'r', 0.62);
    k.pulseRim(sid, PAL.rMilk.hexMid, 1.6, 0.40);
    spawnServiceBellCollapse(k, sid, mixStr, PAL.rMilk, sizeMul);
    k.socketPos(sid, 'feet', _v0);
  } else {
    const p = k.me(m);
    _v0.set(p.x * S, 0.04, p.y * S);
  }

  const ox = fin(m && m.x) ? m.x * S : _v0.x;
  const oz = fin(m && m.y) ? m.y * S : _v0.z;
  const R = (m && m.r ? m.r : 650) * S; // 6.50 units
  const shieldDur = Math.max(1.5, ((m && (m.ms || m.duration)) || 3000) / 1000);
  const holdStart = 0.075;
  const holdEnd = 0.150; // 75ms brass bell chime hold
  const cupolaEnd = 1.15;
  const dur = shieldDur + 0.60; // 3.60s
  const allyIds = m && Array.isArray(m.allies) ? m.allies : (m && Array.isArray(m.ids) ? m.ids : null);

  k.bloomPulse(0.50 * (0.78 + 0.22 * sizeMul), 0.22);
  k.lightWorld(ox, 1.4, oz, PAL.rMilk.hexMid, 15 * sizeMul, 0.34);
  triggerImpactPost(k, ox, 0.6, oz, IMP_R_MILK, 0.75 + 0.25 * sizeMul);

  if (!k.vfxPool || !k.spawnEffect) return true;

  k.spawnEffect({
    dur,
    buildupEnd: 0.075,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd: 0.24,
    sustainEnd: shieldDur,
    hdrPeak: PAL.rMilk.peak * (0.85 + 0.15 * sizeMul),
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oz = oz;
      d.allyIds = allyIds;

      // Delicate porcelain-rim perimeter ring at exact r = 650 px
      d.rimRing = ctx.mesh('sigil', 'plane', {
        style: 1,
        primary: PAL.rMilk.mid,
        secondary: PAL.rMilk.dark,
        core: PAL.rMilk.core,
        spinDir: 1.0,
      });
      if (d.rimRing) {
        d.rimRing.setPos(ox, 0.05, oz);
        d.rimRing.setRot(-HALF_PI, 0, 0);
      }

      // Giant translucent porcelain-foam rosetta dome (Curved Refractive Dome/Wall + DEPTH_FADE_GLSL)
      d.cupola = ctx.mesh('dome', 'energyDome', {
        base: PAL.rMilk.dark,
        rim: PAL.rMilk.mid,
        hot: PAL.rMilk.core,
        fresnelPower: 2.35,
        contactWidth: 0.72,
        hdrBoost: PAL.rMilk.peak,
      });
      if (d.cupola) d.cupola.setPos(ox, 0.02, oz);

      // Etched latte-art rosetta swirl ribbon across the dome crown
      d.rosettaCrown = ctx.mesh('ribbon', 'arcRibbonWide', {
        outer: PAL.rMilk.dark,
        mid: PAL.rMilk.mid,
        hot: PAL.rMilk.core,
        scrollSpeed: 1.5,
        hdrBoost: 2.3,
      });

      // Frosted base floor seam ring
      d.baseSeam = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.rMilk.dark,
        mid: PAL.rMilk.mid,
        inner: PAL.rMilk.mid,
        hot: PAL.rMilk.core,
        swirlTwist: 2.4,
        spinSpeed: 0.9,
        radialSpeed: 0.35,
        flowStrength: 0.15,
        hdrBoost: 1.85,
      });
      if (d.baseSeam) d.baseSeam.setPos(ox, 0.07, oz);

      // Layered curved latte-art shield shell hugging Brew for full 3000ms
      d.selfShield = ctx.mesh('dome', 'domeHalf', {
        base: PAL.rMilk.dark,
        rim: PAL.rMilk.mid,
        hot: PAL.rMilk.core,
        fresnelPower: 2.5,
        contactWidth: 0.52,
        hdrBoost: 1.95,
      });

      // Optional ally curved shield shells (up to 2 pooled domes for nearby allies)
      d.allyShield0 = !k.lite && allyIds && allyIds.length > 0
        ? ctx.mesh('dome', 'domeHalf', { base: PAL.rMilk.dark, rim: PAL.rMilk.mid, hot: PAL.rMilk.core, fresnelPower: 2.5, hdrBoost: 1.85 })
        : null;
      d.allyShield1 = !k.lite && allyIds && allyIds.length > 1
        ? ctx.mesh('dome', 'domeHalf', { base: PAL.rMilk.dark, rim: PAL.rMilk.mid, hot: PAL.rMilk.core, fresnelPower: 2.5, hdrBoost: 1.85 })
        : null;

      // 20 gently floating ivory foam wisps peeling upward via alpha erosion
      _oPos.x = ox; _oPos.y = 0.25; _oPos.z = oz;
      d.wisps = ctx.swarmInstanced('glint', {
        mode: 'vortex',
        origin: _oPos,
        count: k.lite ? 10 : Math.max(12, Math.round(20 * sizeMul)),
        delay: holdEnd,
        life: dur - holdEnd,
        radius: R * 0.68,
        height: 2.6 * (0.78 + 0.22 * sizeMul),
        speed: 1.5,
        scaleMin: 0.11,
        scaleMax: 0.24,
        colorA: PAL.rMilk.core,
        colorB: PAL.rMilk.mid,
        hdr: 1.75,
      });

      // Soft ivory mist puffs
      d.s0 = ctx.mesh('smoke', 'plane', { shadow: '#3B3228', lit: '#F5E6D3', softRange: 0.9 });
      d.s1 = !k.lite ? ctx.mesh('smoke', 'plane', { shadow: '#3B3228', lit: '#F5E6D3', softRange: 0.9 }) : null;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      let cx = d.ox;
      let cz = d.oz;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'feet', _v0);
        cx = _v0.x;
        cz = _v0.z;
      }

      // Porcelain-rim perimeter contour
      if (d.rimRing) {
        const pOp = t < 1.0
          ? smoothstep(0, 0.06, t) * (1.0 - smoothstep(0.42, 1.0, t)) * (1.0 - 0.55 * beats.holdDip)
          : 0;
        d.rimRing.setVisible(pOp > 0.01);
        if (pOp > 0.01) {
          d.rimRing.setScale(R * 2.0, R * 2.0, 1.0);
          d.rimRing.setOpacity(pOp * 0.85);
          d.rimRing.setTime(t);
        }
      }

      // Sweeping porcelain-foam rosetta cupola (0.15..1.85s)
      const uCupOpen = easeOutExpo(remap(t, holdEnd, 0.42));
      const uCupErode = remap(t, cupolaEnd, 1.85);
      if (d.cupola) {
        const cOp = t >= holdEnd && uCupErode < 0.99
          ? smoothstep(holdEnd, holdEnd + 0.06, t) * (1.0 - uCupErode)
          : 0;
        d.cupola.setVisible(cOp > 0.01);
        if (cOp > 0.01) {
          const rad = R * (0.18 + 0.82 * uCupOpen);
          const domeH = R * (0.38 + 0.14 * sizeMul) * (0.45 + 0.55 * uCupOpen);
          d.cupola.setPos(d.ox, 0.02, d.oz);
          d.cupola.setRot(0, t * 0.35, 0);
          d.cupola.setScale(rad, domeH, rad);
          d.cupola.setOpacity(cOp * 0.82);
          d.cupola.setDissolve(uCupErode * 0.96);
          d.cupola.setHdr(lerp(PAL.rMilk.peak, 1.25, uCupErode));
          d.cupola.setTime(t);
        }
      }

      // Etched latte-art rosetta ribbon swirling across the cupola
      if (d.rosettaCrown) {
        const rOp = t >= holdEnd && uCupErode < 0.95
          ? smoothstep(holdEnd, 0.25, t) * (1.0 - uCupErode)
          : 0;
        d.rosettaCrown.setVisible(rOp > 0.01);
        if (rOp > 0.01) {
          const rad = R * (0.35 + 0.48 * uCupOpen);
          d.rosettaCrown.setPos(d.ox, 0.95 + 0.55 * uCupOpen, d.oz);
          d.rosettaCrown.setRot(0.18, t * 1.15, 0.12);
          d.rosettaCrown.setScale(rad, 0.75, rad);
          d.rosettaCrown.setOpacity(rOp * 0.78);
          d.rosettaCrown.setDissolve(uCupErode * 0.95);
          d.rosettaCrown.setTime(t);
        }
      }

      // Floor contact seam
      if (d.baseSeam) {
        const bOp = t >= holdEnd && uCupErode < 0.98
          ? smoothstep(holdEnd, 0.24, t) * (1.0 - uCupErode)
          : 0;
        d.baseSeam.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          const rad = R * (0.20 + 0.80 * uCupOpen);
          d.baseSeam.setScale(rad, 0.75, rad);
          d.baseSeam.setOpacity(bOp * 0.74);
          d.baseSeam.setDissolve(uCupErode * 0.95);
          d.baseSeam.setTime(t);
        }
      }

      // Layered curved latte-art shield shell hugging Brew for full 3000ms
      const shOp = t >= holdEnd ? smoothstep(holdEnd, 0.28, t) * (1.0 - beats.aftermath) : 0;
      if (d.selfShield) {
        d.selfShield.setVisible(shOp > 0.01);
        if (shOp > 0.01) {
          const breath = 1.0 + 0.04 * Math.sin(t * 4.2);
          d.selfShield.setPos(cx, 0.04, cz);
          d.selfShield.setRot(0, -t * 0.85, 0);
          d.selfShield.setScale(1.08 * breath, 2.15 * breath, 1.08 * breath);
          d.selfShield.setOpacity(shOp * 0.78);
          d.selfShield.setDissolve(beats.aftermath * 0.96);
          d.selfShield.setHdr(lerp(2.1, 1.3, remap(t, 0.3, shieldDur)));
          d.selfShield.setTime(t);
        }
      }

      // Curved ally shield shells for supplied allies within 650 px
      for (let i = 0; i < 2; i += 1) {
        const ash = i === 0 ? d.allyShield0 : d.allyShield1;
        if (!ash) continue;
        const aid = d.allyIds && d.allyIds[i];
        const valid = shOp > 0.01 && aid != null && aid !== sid && !!k.ent(aid);
        ash.setVisible(valid);
        if (valid) {
          k.socketPos(aid, 'feet', _v1);
          const breath = 1.0 + 0.04 * Math.sin(t * 4.2 + i * 1.7);
          ash.setPos(_v1.x, 0.04, _v1.z);
          ash.setRot(0, -t * 0.85 + i, 0);
          ash.setScale(1.04 * breath, 2.05 * breath, 1.04 * breath);
          ash.setOpacity(shOp * 0.76);
          ash.setDissolve(beats.aftermath * 0.96);
          ash.setTime(t);
        }
      }

      // Floating ivory foam vapor puffs
      for (let i = 0; i < 2; i += 1) {
        const sm = i === 0 ? d.s0 : d.s1;
        if (!sm) continue;
        const uSm = remap(t, 0.35 + i * 0.35, 2.1);
        const op = Math.sin(uSm * Math.PI) * 0.42;
        sm.setVisible(op > 0.01);
        if (op > 0.01) {
          const ang = i * 3.14 + uSm * 0.6;
          const sz = 1.65 + uSm * 1.5;
          sm.setPos(d.ox + Math.cos(ang) * (R * 0.38), 0.6 + uSm * 1.8, d.oz + Math.sin(ang) * (R * 0.38));
          sm.mesh.lookAt(ctx.cameraPos);
          sm.setScale(sz, sz, 1.0);
          sm.setOpacity(op);
          sm.setDissolve(smoothstep(0.45, 1.0, uSm) * 0.9);
        }
      }
    },
  });

  return true;
}

// =============================================================================
// ROW 7 — R (Syrup): Serve: Sugar Rush (`Flocking Swarm`, 90 Sugar Prisms, 4000ms)
// =============================================================================
function castRSyrup(k, m, mixStr, sizeMul) {
  if (!k) return true;
  const sid = m && m.sid != null ? m.sid : null;
  if (sid != null) {
    k.recoil(sid, 'r', 0.65);
    k.pulseRim(sid, PAL.rSyrup.hexMid, 1.6, 0.38);
    spawnServiceBellCollapse(k, sid, mixStr, PAL.rSyrup, sizeMul);
    k.socketPos(sid, 'feet', _v0);
  } else {
    const p = k.me(m);
    _v0.set(p.x * S, 0.04, p.y * S);
  }

  const ox = fin(m && m.x) ? m.x * S : _v0.x;
  const oz = fin(m && m.y) ? m.y * S : _v0.z;
  const R = (m && m.r ? m.r : 650) * S; // 6.50 units
  const rushDur = Math.max(1.8, ((m && (m.ms || m.duration)) || 4000) / 1000);
  const holdStart = 0.070;
  const holdEnd = 0.140; // 70ms bell ding hold
  const dur = rushDur + 0.75; // 4.75s
  const allyIds = m && Array.isArray(m.allies) ? m.allies : (m && Array.isArray(m.ids) ? m.ids : null);

  k.bloomPulse(0.52 * (0.78 + 0.22 * sizeMul), 0.20);
  k.lightWorld(ox, 1.3, oz, PAL.rSyrup.hexMid, 16 * sizeMul, 0.32);
  triggerImpactPost(k, ox, 0.55, oz, IMP_R_SYRUP, 0.75 + 0.25 * sizeMul);

  if (!k.vfxPool || !k.spawnEffect) return true;

  // 90 glittering caramelized sugar-crystal prisms on Desktop (capped at 45 on Mobile/lite),
  // scaled by sizeMul and split across 2 custom groups on the SAME single `shard` InstancedMesh (1 draw call!)
  const maxPrisms = k.lite ? 45 : 90;
  const totalPrisms = Math.max(k.lite ? 24 : 54, Math.round(maxPrisms * sizeMul));
  const countA = Math.min(k.lite ? 23 : 45, Math.ceil(totalPrisms * 0.5));
  const countB = Math.min(k.lite ? 22 : 45, totalPrisms - countA);

  k.spawnEffect({
    dur,
    buildupEnd: 0.070,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd: 0.23,
    sustainEnd: rushDur,
    hdrPeak: PAL.rSyrup.peak * (0.85 + 0.15 * sizeMul),
    onInit(ctx) {
      const d = ctx.data;
      d.ox = ox; d.oz = oz;
      d.allyIds = allyIds;
      d.countA = countA;
      d.countB = countB;

      // Crisp amber-gold range ring at exact r = 650 px with sparkling chevrons
      d.rangeRing = ctx.mesh('sigil', 'plane', {
        style: 5,
        primary: PAL.rSyrup.mid,
        secondary: PAL.rSyrup.dark,
        core: PAL.rSyrup.core,
        spinDir: 1.0,
      });
      if (d.rangeRing) {
        d.rangeRing.setPos(ox, 0.05, oz);
        d.rangeRing.setRot(-HALF_PI, 0, 0);
      }

      // Climax caramelized crystal burst wave expanding across 650 px
      d.burstWave = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.rSyrup.dark,
        mid: PAL.rSyrup.mid,
        hot: PAL.rSyrup.core,
        scrollSpeed: 4.4,
        hdrBoost: PAL.rSyrup.peak,
      });
      if (d.burstWave) d.burstWave.setPos(ox, 0.16, oz);

      // Sparkling sugar-dust foot ribbon orbiting Brew
      d.footRibbon = ctx.mesh('ribbon', 'arcRibbon', {
        outer: PAL.rSyrup.dark,
        mid: PAL.rSyrup.mid,
        hot: PAL.rSyrup.core,
        scrollSpeed: 3.6,
        hdrBoost: 2.1,
      });

      // Deterministic per-prism orbital parameters (allocated once in onInit, zero alloc in onUpdate)
      const tot = countA + countB;
      d.pPhase = new Float32Array(tot);
      d.pRadius = new Float32Array(tot);
      d.pHeight = new Float32Array(tot);
      d.pSpeed = new Float32Array(tot);
      d.pBurstR = new Float32Array(tot);
      d.pScale = new Float32Array(tot);
      for (let i = 0; i < tot; i += 1) {
        d.pPhase[i] = ctx.rngRange(0, TWO_PI);
        d.pRadius[i] = ctx.rngRange(0.48, 1.28);
        d.pHeight[i] = ctx.rngRange(0.18, 1.85);
        d.pSpeed[i] = ctx.rngRange(4.4, 7.6) * ((i & 1) ? 1 : -1);
        d.pBurstR[i] = R * ctx.rngRange(0.32, 1.0);
        d.pScale[i] = ctx.rngRange(0.12, 0.25);
      }

      _oPos.x = ox; _oPos.y = 0.6; _oPos.z = oz;
      d.swarmA = ctx.swarmInstanced('shard', {
        mode: 'custom',
        origin: _oPos,
        count: countA,
        life: dur,
        colorA: PAL.rSyrup.core,
        colorB: PAL.rSyrup.mid,
        hdr: 2.35,
      });
      d.swarmB = countB > 0 ? ctx.swarmInstanced('shard', {
        mode: 'custom',
        origin: _oPos,
        count: countB,
        life: dur,
        colorA: PAL.rSyrup.mid,
        colorB: PAL.rSyrup.dark,
        hdr: 2.1,
      }) : null;

      // Sparkling sugar-dust glitter motes
      d.glitter = ctx.swarmInstanced('glint', {
        mode: 'orbit',
        origin: _oPos,
        count: k.lite ? 10 : Math.max(12, Math.round(22 * sizeMul)),
        delay: holdEnd,
        life: dur - holdEnd,
        radius: 1.15,
        height: 1.35,
        speed: 4.8,
        scaleMin: 0.08,
        scaleMax: 0.17,
        colorA: PAL.rSyrup.core,
        colorB: PAL.rSyrup.mid,
        hdr: 2.0,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      let cx = d.ox;
      let cz = d.oz;
      if (sid != null && k.ent(sid)) {
        k.socketPos(sid, 'feet', _v0);
        cx = _v0.x;
        cz = _v0.z;
      }

      // Range ring flash
      if (d.rangeRing) {
        const rOp = t < 0.85
          ? smoothstep(0, 0.05, t) * (1.0 - smoothstep(0.35, 0.85, t)) * (1.0 - 0.55 * beats.holdDip)
          : 0;
        d.rangeRing.setVisible(rOp > 0.01);
        if (rOp > 0.01) {
          d.rangeRing.setScale(R * 2.0, R * 2.0, 1.0);
          d.rangeRing.setOpacity(rOp * 0.88);
          d.rangeRing.setTime(t);
        }
      }

      // Caramelized burst shock ring across 650 px
      if (d.burstWave) {
        const uB = remap(t, holdEnd, 0.58);
        const bOp = t >= holdEnd && uB < 0.99 ? (1.0 - smoothstep(0.25, 1.0, uB)) * 0.92 : 0;
        d.burstWave.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          const rad = R * (0.14 + 0.86 * easeOutExpo(uB));
          d.burstWave.setScale(rad, 0.45 * (1.0 - uB * 0.5), rad);
          d.burstWave.setOpacity(bOp);
          d.burstWave.setHdr(lerp(PAL.rSyrup.peak, 1.25, uB));
          d.burstWave.setTime(t);
        }
      }

      // Sugar-dust foot ribbon orbiting Brew
      if (d.footRibbon) {
        const fOp = t >= holdEnd ? smoothstep(holdEnd, 0.25, t) * (1.0 - beats.aftermath) : 0;
        d.footRibbon.setVisible(fOp > 0.01);
        if (fOp > 0.01) {
          d.footRibbon.setPos(cx, 0.22, cz);
          d.footRibbon.setRot(0.14, t * 5.2, 0.1);
          d.footRibbon.setScale(0.95, 0.45, 0.95);
          d.footRibbon.setOpacity(fOp * 0.82);
          d.footRibbon.setDissolve(beats.aftermath * 0.95);
          d.footRibbon.setTime(t);
        }
      }

      if (d.glitter) d.glitter.setOrigin(cx, 0.25, cz);

      // Update all 90 (or 45 lite) caramelized sugar-crystal prisms across 2 groups on 1 InstancedMesh
      const uExplode = easeOutExpo(remap(t, holdEnd, 0.48));
      const uGather = smoothstep(0.32, 0.72, t);
      const uScatter = beats.aftermath; // 0->1 over 4.00..4.75s
      const fadeOut = 1.0 - smoothstep(0.15, 1.0, uScatter);
      const list = d.allyIds;
      const aLen = list && list.length ? list.length : 0;
      const tot = d.countA + d.countB;

      for (let i = 0; i < tot; i += 1) {
        const grp = i < d.countA ? d.swarmA : d.swarmB;
        const localIdx = i < d.countA ? i : (i - d.countA);
        if (!grp) continue;

        if (fadeOut <= 0.01) {
          grp.setInstance(localIdx, 0, -50, 0, 0, 0, 0, 0, 0, 0);
          continue;
        }

        let px;
        let py;
        let pz;
        let scl;
        const ph = d.pPhase[i];
        const spd = d.pSpeed[i];

        if (t < holdEnd) {
          // Beat 1-3a: glittering sugar grains converging at weapon_tip
          const uConv = remap(t, 0, holdEnd);
          const rad = lerp(0.95, 0.14, uConv);
          const ang = ph + uConv * 4.5;
          px = cx + Math.cos(ang) * rad;
          py = 0.85 + Math.sin(ph * 2.0) * 0.25 * (1.0 - uConv);
          pz = cz + Math.sin(ang) * rad;
          scl = d.pScale[i] * (0.45 + 0.55 * uConv);
        } else {
          // Determine orbit anchor (Brew or distributed ally within 650 px)
          let ax = cx;
          let az = cz;
          if (aLen > 0) {
            const aid = list[i % aLen];
            if (aid != null && k.ent(aid)) {
              k.socketPos(aid, 'feet', _v1);
              if (Math.hypot(_v1.x - d.ox, _v1.z - d.oz) <= R + 0.55) {
                ax = _v1.x;
                az = _v1.z;
              }
            }
          }

          // Phase 1: sweep outward across 650 px; Phase 2: tight golden crystal tornado around ally; Phase 3: decelerate & scatter
          const burstAng = ph + uExplode * 1.4;
          const bx = d.ox + Math.cos(burstAng) * d.pBurstR[i] * uExplode;
          const by = 0.45 + Math.sin(uExplode * Math.PI) * 1.45 + d.pHeight[i] * 0.35;
          const bz = d.oz + Math.sin(burstAng) * d.pBurstR[i] * uExplode;

          const decel = 1.0 - 0.55 * uScatter;
          const orbAng = ph + (t - holdEnd) * spd * decel;
          const orbR = d.pRadius[i] * (1.0 + 1.65 * uScatter);
          const oxT = ax + Math.cos(orbAng) * orbR;
          const oyT = d.pHeight[i] + Math.sin(orbAng * 1.3 + ph) * 0.24 - uScatter * 0.35;
          const ozT = az + Math.sin(orbAng) * orbR;

          px = lerp(bx, oxT, uGather);
          py = Math.max(0.08, lerp(by, oyT, uGather));
          pz = lerp(bz, ozT, uGather);
          scl = d.pScale[i] * fadeOut * (1.0 + 0.35 * beats.climax);
        }

        const facetBand = i % 3;
        const col = facetBand === 0 ? PAL.rSyrup.hexCore : (facetBand === 1 ? PAL.rSyrup.hexMid : 0x3b2408);
        const hdr = facetBand === 0
          ? lerp(PAL.rSyrup.peak, 1.35, uScatter)
          : (facetBand === 1 ? 1.65 : 0.90);
        grp.setInstance(
          localIdx,
          px, py, pz,
          t * 4.2 + ph,
          t * 5.8 + ph,
          t * 3.1,
          scl * 0.85, scl * 1.45, scl * 0.65,
          col,
          hdr,
        );
      }
    },
  });

  return true;
}

// =============================================================================
// ROW 8 — R (Mocha): Serve: Mocha Break (`Cresting Wave`, 4s Zone, 500ms Ticks)
// =============================================================================
function castRMocha(k, m, mixStr, sizeMul) {
  if (!k || !fin(m && m.x, m && m.y)) return false;
  const sid = m.sid;
  const wx = m.x * S;
  const wz = m.y * S;
  const R = (m.r || 330) * S; // 3.30 units
  const zoneDur = Math.max(1.5, (m.ms || m.duration || 4000) / 1000);
  const tickSec = Math.max(0.25, (m.tickMs || 500) / 1000);
  const holdStart = 0.080;
  const holdEnd = 0.160; // 80ms double bell chime hold
  const dur = zoneDur + 0.90; // 4.90s
  const tid = m.tid;

  if (sid != null) {
    k.recoil(sid, 'r', 0.68);
    k.pulseRim(sid, PAL.rMocha.hexMid, 1.6, 0.40);
    spawnServiceBellCollapse(k, sid, mixStr, PAL.rMocha, sizeMul);
  }

  k.bloomPulse(0.48 * (0.78 + 0.22 * sizeMul), 0.22);
  k.lightWorld(wx, 1.15, wz, PAL.rMocha.hexMid, 14 * sizeMul, 0.35);
  triggerImpactPost(k, wx, 0.45, wz, IMP_R_MOCHA, 0.75 + 0.25 * sizeMul);

  if (!k.vfxPool || !k.spawnEffect) return false;

  const handle = k.spawnEffect({
    dur,
    buildupEnd: 0.080,
    telegraphEnd: holdStart,
    holdStart,
    holdEnd,
    climaxEnd: 0.24,
    sustainEnd: zoneDur,
    hdrPeak: PAL.rMocha.peak * (0.85 + 0.15 * sizeMul),
    onInit(ctx) {
      const d = ctx.data;

      // Zone border stamped with alternating mint-green heal & dark-mocha scald ticks
      d.border = ctx.mesh('sigil', 'plane', {
        style: 3,
        primary: PAL.rMocha.mid,
        secondary: PAL.rMocha.dark,
        core: PAL.rMocha.core,
        spinDir: 1.0,
      });
      if (d.border) {
        d.border.setPos(wx, 0.05, wz);
        d.border.setRot(-HALF_PI, 0, 0);
      }

      // Dual-swirl chocolate-and-cream cafe vortex (Cresting Wave + DEPTH_FADE_GLSL floor seam)
      d.vortex = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.rMocha.dark,
        mid: PAL.rMocha.mid,
        inner: PAL.rMocha.core,
        hot: PAL.rMocha.core,
        swirlTwist: 3.1,
        spinSpeed: 1.55,
        radialSpeed: 0.48,
        flowStrength: 0.20,
        serration: 0.22,
        hdrBoost: 2.05,
      });
      if (d.vortex) d.vortex.setPos(wx, 0.08, wz);

      // Counter-rotating marbled foam crests: whipped-cream crest + mint-cocoa crest
      d.creamCrest = ctx.mesh('ribbon', 'waveCrest', {
        outer: PAL.rMocha.dark,
        mid: PAL.rMocha.core,
        hot: '#FFFFFF',
        scrollSpeed: 2.2,
        hdrBoost: PAL.rMocha.peak,
      });
      d.mintCrest = ctx.mesh('ribbon', 'waveCrest', {
        outer: PAL.rMocha.dark,
        mid: PAL.rMocha.mid,
        hot: PAL.rMocha.core,
        scrollSpeed: 2.4,
        hdrBoost: 2.25,
      });

      // Harmonic 500ms aromatic ripple ring expanding outward on every tick
      d.tickRipple = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.rMocha.dark,
        mid: PAL.rMocha.mid,
        hot: PAL.rMocha.core,
        scrollSpeed: 3.0,
        hdrBoost: PAL.rMocha.peak,
      });
      if (d.tickRipple) d.tickRipple.setPos(wx, 0.13, wz);

      // Beat 1 dual descending pour ribbon (chocolate + mint-ivory spiral)
      d.pourSpiral = ctx.mesh('ribbon', 'beamHelix', {
        outer: PAL.rMocha.dark,
        mid: PAL.rMocha.mid,
        hot: PAL.rMocha.core,
        scrollSpeed: 4.2,
        hdrBoost: 2.1,
      });
      if (d.pourSpiral) {
        d.pourSpiral.setPos(wx, 3.4, wz);
        d.pourSpiral.setRot(HALF_PI, 0, 0);
      }

      // Emerald-ivory heal wisps rising continuously across the cafe zone
      _oPos.x = wx; _oPos.y = 0.16; _oPos.z = wz;
      d.healWisps = ctx.swarmInstanced('glint', {
        mode: 'vortex',
        origin: _oPos,
        count: k.lite ? 10 : Math.max(12, Math.round(20 * sizeMul)),
        delay: holdEnd,
        life: dur - holdEnd,
        radius: R * 0.78,
        height: 2.0 * (0.8 + 0.2 * sizeMul),
        speed: 2.1,
        scaleMin: 0.10,
        scaleMax: 0.22,
        colorA: PAL.rMocha.core,
        colorB: PAL.rMocha.mid,
        hdr: 1.9,
      });

      // Orbiting dark-cocoa scald droplets swirling at perimeter
      d.cocoaDrops = ctx.swarmInstanced('debris', {
        mode: 'orbit',
        origin: _oPos,
        count: k.lite ? 6 : Math.max(8, Math.round(12 * sizeMul)),
        delay: holdEnd,
        life: zoneDur - holdEnd,
        radius: R * 0.72,
        height: 0.65,
        speed: -2.4,
        scaleMin: 0.08,
        scaleMax: 0.14,
        colorA: '#3B2318',
        colorB: PAL.rMocha.dark,
        hdr: 1.15,
      });

      // Drifting chocolate-mint steam wisps
      d.s0 = ctx.mesh('smoke', 'plane', { shadow: '#241712', lit: '#F5E6D3', softRange: 0.9 });
      d.s1 = ctx.mesh('smoke', 'plane', { shadow: '#241712', lit: '#7ED957', softRange: 0.9 });
      d.s2 = !k.lite ? ctx.mesh('smoke', 'plane', { shadow: '#241712', lit: '#F5E6D3', softRange: 0.9 }) : null;
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uOpen = easeOutExpo(remap(t, holdEnd, 0.40));
      const uDrain = beats.aftermath; // 0->1 over 4.00..4.90s
      const elapsed = Math.max(0, t - holdEnd);
      const tickPhase = (elapsed % tickSec) / tickSec;
      const tickPulse = t >= holdEnd && uDrain < 0.85 ? (1.0 - smoothstep(0.0, 0.55, tickPhase)) : 0;

      // Dual descending pour spiral during Beat 1-3a
      if (d.pourSpiral) {
        const pOp = t < 0.34 ? smoothstep(0, 0.05, t) * (1.0 - smoothstep(holdEnd, 0.34, t)) * (1.0 - 0.5 * beats.holdDip) : 0;
        d.pourSpiral.setVisible(pOp > 0.01);
        if (pOp > 0.01) {
          d.pourSpiral.setScale(1.15, 1.15, 3.4);
          d.pourSpiral.setOpacity(pOp * 0.9);
          d.pourSpiral.setTime(t);
        }
      }

      // Zone border
      if (d.border) {
        const bOp = smoothstep(0, 0.06, t) * (1.0 - uDrain) * (1.0 - 0.45 * beats.holdDip);
        d.border.setVisible(bOp > 0.01);
        if (bOp > 0.01) {
          d.border.setScale(R * 2.0, R * 2.0, 1.0);
          d.border.setOpacity(bOp * (0.62 + 0.25 * tickPulse));
          d.border.setTime(t * (1.0 - 0.6 * uDrain));
        }
      }

      // Continuous dual-swirl marbled chocolate-and-cream cafe vortex
      if (d.vortex) {
        const vOp = t >= holdEnd && uDrain < 0.99 ? smoothstep(holdEnd, holdEnd + 0.08, t) * (1.0 - uDrain) : 0;
        d.vortex.setVisible(vOp > 0.01);
        if (vOp > 0.01) {
          const rad = R * (0.22 + 0.78 * uOpen);
          d.vortex.setScale(rad, 0.85 + 0.25 * tickPulse, rad);
          d.vortex.setOpacity(vOp * 0.90);
          d.vortex.setDissolve(uDrain * 0.96);
          d.vortex.setHdr(lerp(1.65, PAL.rMocha.peak, beats.climax + tickPulse * 0.35) * (1.0 - 0.45 * uDrain));
          d.vortex.setTime(t * (1.0 - 0.55 * uDrain));
        }
      }

      // Counter-rotating whipped-cream & mint-cocoa sculpted wave crests
      const crestVis = t >= holdEnd && uDrain < 0.95;
      if (d.creamCrest) {
        d.creamCrest.setVisible(crestVis);
        if (crestVis) {
          const ang = elapsed * 1.95 * (1.0 - 0.45 * uDrain);
          const rad = R * 0.54 * uOpen;
          d.creamCrest.setPos(wx + Math.cos(ang) * rad, 0.12, wz + Math.sin(ang) * rad);
          d.creamCrest.setRot(0, HALF_PI - ang + 0.35, 0);
          d.creamCrest.setScale(1.45, (0.72 + 0.22 * tickPulse) * (0.8 + 0.2 * sizeMul) * (1.0 - uDrain), 1.05);
          d.creamCrest.setOpacity((1.0 - uDrain) * 0.88);
          d.creamCrest.setDissolve(uDrain * 0.95);
          d.creamCrest.setHdr(lerp(1.8, PAL.rMocha.peak, tickPulse));
          d.creamCrest.setTime(t);
        }
      }
      if (d.mintCrest) {
        d.mintCrest.setVisible(crestVis);
        if (crestVis) {
          const ang = -elapsed * 1.65 * (1.0 - 0.45 * uDrain) + Math.PI;
          const rad = R * 0.62 * uOpen;
          d.mintCrest.setPos(wx + Math.cos(ang) * rad, 0.10, wz + Math.sin(ang) * rad);
          d.mintCrest.setRot(0, HALF_PI - ang - 0.35, 0);
          d.mintCrest.setScale(1.35, (0.65 + 0.20 * tickPulse) * (0.8 + 0.2 * sizeMul) * (1.0 - uDrain), 0.98);
          d.mintCrest.setOpacity((1.0 - uDrain) * 0.84);
          d.mintCrest.setDissolve(uDrain * 0.95);
          d.mintCrest.setHdr(lerp(1.65, 2.35, tickPulse));
          d.mintCrest.setTime(t);
        }
      }

      // Harmonic 500ms aromatic ripple ring expanding outward to exact R = 3.30
      if (d.tickRipple) {
        const ripOp = t >= holdEnd && uDrain < 0.85 ? (1.0 - smoothstep(0.18, 0.92, tickPhase)) * (1.0 - uDrain) : 0;
        d.tickRipple.setVisible(ripOp > 0.01);
        if (ripOp > 0.01) {
          const rad = R * (0.18 + 0.82 * easeOutCubic(tickPhase));
          d.tickRipple.setScale(rad, 0.35, rad);
          d.tickRipple.setOpacity(ripOp * 0.85);
          d.tickRipple.setHdr(lerp(PAL.rMocha.peak, 1.25, tickPhase));
          d.tickRipple.setTime(t);
        }
      }

      // Chocolate-mint aromatic steam wisps rising on harmonic cadence
      for (let i = 0; i < 3; i += 1) {
        const sm = i === 0 ? d.s0 : i === 1 ? d.s1 : d.s2;
        if (!sm) continue;
        const vis = t >= holdEnd && uDrain < 0.98;
        sm.setVisible(vis);
        if (vis) {
          const cycle = ((elapsed / (tickSec * 2.2)) + i / 3) % 1.0;
          const ang = (i * TWO_PI) / 3 + elapsed * 0.65;
          const rad = R * (0.25 + 0.38 * ((i + 1) / 4));
          const env = Math.sin(cycle * Math.PI) * (1.0 - uDrain * 0.8);
          const sz = 1.15 + cycle * 1.25;
          sm.setPos(wx + Math.cos(ang) * rad, 0.36 + cycle * 2.1 + uDrain * 0.7, wz + Math.sin(ang) * rad);
          sm.mesh.lookAt(ctx.cameraPos);
          sm.setScale(sz, sz * 1.15, 1.0);
          sm.setOpacity(env * 0.48);
          sm.setDissolve(smoothstep(0.45, 1.0, cycle) * 0.88 + uDrain * 0.45);
        }
      }
    },
    onDispose() {
      if (tid !== undefined && tid !== null && _activeZones.get(tid) === handle) {
        _activeZones.delete(tid);
      }
    },
  });

  registerZone(tid, handle);
  // Preserve router.js authoritative mode:1 zone telegraph
  return false;
}

// =============================================================================
// ROW 9 — R (Plain): Serve: Plain Drip (`Architectural Drop`, r = 200 px, 350ms)
// =============================================================================
function castRPlain(k, m, mixStr, isStandalone) {
  if (!k || !fin(m && m.x, m && m.y)) return false;
  const sid = m.sid;
  const tx = m.x * S;
  const tz = m.y * S;
  const R = (m.r || 200) * S; // 2.00 units
  const delay = Math.max(0.16, (m.delay || 350) / 1000);
  const holdLen = Math.min(0.055, delay * 0.25); // 55ms hollow drip echo hold at [295ms, 350ms]
  const holdStart = Math.max(0.05, delay - holdLen);

  // Casual shrug toss + subtle muted rim pulse (comical understatement vs full 3-mix serve)
  if (sid != null) {
    k.recoil(sid, 'r', 0.45);
    k.pulseRim(sid, PAL.rPlain.hexMid, 0.90, 0.24);
    spawnServiceBellCollapse(k, sid, mixStr, PAL.rPlain, 0.75);
  }

  if (!k.vfxPool || !k.spawnEffect) return false;

  const rec = sid != null ? _rServeMem.get(sid) : null;

  k.spawnEffect({
    dur: delay + 0.05,
    buildupEnd: Math.min(0.09, holdStart * 0.35),
    telegraphEnd: holdStart,
    holdStart,
    holdEnd: delay,
    climaxEnd: delay + 0.05,
    sustainEnd: delay + 0.05,
    hdrPeak: PAL.rPlain.peak,
    onInit(ctx) {
      const d = ctx.data;
      d.triggeredStandalone = false;

      // Modest break-room drip puddle reticle (exact R = 2.00)
      d.reticle = ctx.mesh('sigil', 'plane', {
        style: 0,
        primary: PAL.rPlain.mid,
        secondary: PAL.rPlain.dark,
        core: PAL.rPlain.core,
        spinDir: 0.6,
      });
      if (d.reticle) {
        d.reticle.setPos(tx, 0.05, tz);
        d.reticle.setRot(-HALF_PI, 0, 0);
      }

      // Comical oversized office glass drip-carafe descending vertically (Architectural Drop)
      d.carafe = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.rPlain.dark,
        mid: PAL.rPlain.mid,
        core: PAL.rPlain.core,
        fresnelPower: 2.4,
        contactWidth: 0.5,
        hdrBoost: 1.35,
      });

      // Plastic black carafe lid & handle collar
      d.lid = ctx.mesh('solid', 'cylinder', {
        dark: '#14110F',
        mid: '#3A322D',
        core: PAL.rPlain.core,
        fresnelPower: 2.6,
        hdrBoost: 1.1,
      });

      // Single lukewarm drip bead hanging beneath carafe during 55ms hollow drip echo hold
      d.dripBead = ctx.mesh('solid', 'icosahedron', {
        dark: PAL.rPlain.dark,
        mid: PAL.rPlain.mid,
        core: PAL.rPlain.core,
        fresnelPower: 2.0,
        hdrBoost: 1.45,
      });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uFall = remap(t, 0, holdStart);
      const uHold = remap(t, holdStart, delay);
      const inHold = t >= holdStart;

      let cy;
      if (!inHold) {
        cy = lerp(5.4, 1.35, easeInQuad(uFall));
      } else {
        // 55ms hollow drip echo hover, then abrupt lukewarm plunge onto floor
        const drop = easeInQuad(remap(uHold, 0.68, 1.0));
        cy = lerp(1.35, 0.10, drop);
      }

      const vis = t <= delay + 0.015;
      if (d.carafe) {
        d.carafe.setVisible(vis);
        if (vis) {
          const tilt = inHold ? 0.14 : Math.sin(uFall * Math.PI) * 0.22;
          d.carafe.setPos(tx, cy, tz);
          d.carafe.setRot(tilt, 0.4, 0);
          d.carafe.setScale(1.05, 0.92, 1.05);
          d.carafe.setOpacity(0.95);
          d.carafe.setHdr(inHold ? lerp(1.25, 1.75, uHold) : 1.3);
          d.carafe.setTime(t);
        }
      }

      if (d.lid) {
        d.lid.setVisible(vis);
        if (vis) {
          d.lid.setPos(tx, cy + 1.42, tz);
          d.lid.setScale(0.76, 0.22, 0.76);
          d.lid.setOpacity(0.96);
          d.lid.setTime(t);
        }
      }

      if (d.dripBead) {
        const bVis = inHold && vis;
        d.dripBead.setVisible(bVis);
        if (bVis) {
          d.dripBead.setPos(tx, cy - 0.18 - uHold * 0.35, tz);
          d.dripBead.setScale(0.14, 0.22 + uHold * 0.16, 0.14);
          d.dripBead.setOpacity(0.92);
          d.dripBead.setTime(t);
        }
      }

      if (d.reticle) {
        const pulse = 1.0 - 0.04 * beats.holdDip;
        d.reticle.setScale(R * 2.0 * pulse, R * 2.0 * pulse, 1.0);
        d.reticle.setOpacity((0.24 + 0.42 * easeOutQuad(uFall)) * (1.0 - 0.45 * beats.holdDip));
        d.reticle.setTime(t);
      }

      if (isStandalone && !d.triggeredStandalone && t >= delay && (!rec || !rec.hasInnerCircle)) {
        d.triggeredStandalone = true;
        landRPlain(k, m, m.x, m.y);
      }
    },
  });

  return false;
}

function landRPlain(k, m, x, y) {
  if (!k || !fin(x, y)) return;
  const wx = x * S;
  const wz = y * S;
  const R = (m && m.r ? m.r : 200) * S; // 2.00 units

  // Intentionally understated lukewarm pop (zero heavy bloom surge, minimal 0.05 shake)
  k.lightWorld(wx, 0.65, wz, PAL.rPlain.hexMid, 6, 0.18);
  k.shake(0.05);

  if (!k.vfxPool || !k.spawnEffect) return;

  k.spawnEffect({
    dur: 1.20, // 350ms..1550ms total span
    buildupEnd: 0.005,
    telegraphEnd: 0.005,
    holdStart: 0.0,
    holdEnd: 0.005,
    climaxEnd: 0.065,
    sustainEnd: 0.60,
    hdrPeak: PAL.rPlain.peak,
    onInit(ctx) {
      const d = ctx.data;

      // Squashed carafe splash silhouette collapsing into the floor
      d.carafeSplat = ctx.mesh('solid', 'dropMonolith', {
        dark: PAL.rPlain.dark,
        mid: PAL.rPlain.mid,
        core: PAL.rPlain.core,
        fresnelPower: 2.2,
        hdrBoost: PAL.rPlain.peak,
      });
      if (d.carafeSplat) d.carafeSplat.setPos(wx, 0.02, wz);

      // Damp lukewarm break-room coffee puddle (DEPTH_FADE_GLSL wet floor rim, exact R = 2.00)
      d.puddle = ctx.mesh('vortex', 'polarRing', {
        outer: PAL.rPlain.dark,
        mid: PAL.rPlain.mid,
        inner: PAL.rPlain.mid,
        hot: PAL.rPlain.core,
        swirlTwist: 0.65,
        spinSpeed: 0.30,
        radialSpeed: 0.35,
        flowStrength: 0.10,
        serration: 0.18,
        hdrBoost: 1.25,
      });
      if (d.puddle) d.puddle.setPos(wx, 0.06, wz);

      // Lukewarm brown concentric splash ripple
      d.ripple = ctx.mesh('ribbon', 'polarRing', {
        outer: PAL.rPlain.dark,
        mid: PAL.rPlain.mid,
        hot: PAL.rPlain.core,
        scrollSpeed: 1.8,
        hdrBoost: PAL.rPlain.peak,
      });
      if (d.ripple) d.ripple.setPos(wx, 0.10, wz);

      // Modest brown coffee splash droplets
      _oPos.x = wx; _oPos.y = 0.14; _oPos.z = wz;
      d.drops = ctx.burstInstanced('debris', {
        origin: _oPos,
        count: k.lite ? 5 : 9,
        life: 0.52,
        speedMin: 0.9,
        speedMax: 2.4,
        upMin: 0.8,
        upMax: 2.1,
        gravity: 9.8,
        scaleMin: 0.07,
        scaleMax: 0.13,
        colorA: PAL.rPlain.mid,
        colorB: PAL.rPlain.dark,
        hdr: 1.15,
      });

      // Single thin lukewarm vapor wisp drifting lazily upward
      d.wisp = ctx.mesh('smoke', 'plane', { shadow: '#261F1A', lit: '#E0D4CC', softRange: 0.85 });
    },
    onUpdate(t, dt, beats, ctx) {
      const d = ctx.data;
      const uAfter = beats.aftermath;

      if (d.carafeSplat) {
        const uS = remap(t, 0, 0.24);
        const op = (1.0 - smoothstep(0.25, 1.0, uS)) * 0.90;
        d.carafeSplat.setVisible(op > 0.01);
        if (op > 0.01) {
          d.carafeSplat.setScale(1.10 + uS * 0.85, Math.max(0.08, 0.65 * (1.0 - uS * 0.88)), 1.10 + uS * 0.85);
          d.carafeSplat.setOpacity(op);
          d.carafeSplat.setDissolve(uS * 0.9);
          d.carafeSplat.setHdr(lerp(PAL.rPlain.peak, 0.85, uS));
          d.carafeSplat.setTime(t);
        }
      }

      if (d.puddle) {
        const pOp = (1.0 - smoothstep(0.0, 1.0, uAfter)) * 0.86;
        d.puddle.setVisible(pOp > 0.01);
        if (pOp > 0.01) {
          const rad = R * (0.28 + 0.72 * easeOutCubic(remap(t, 0, 0.22)));
          d.puddle.setScale(rad, 0.45, rad);
          d.puddle.setOpacity(pOp);
          d.puddle.setDissolve(uAfter * 0.96);
          d.puddle.setHdr(lerp(1.35, 0.70, uAfter));
          d.puddle.setTime(t);
        }
      }

      if (d.ripple) {
        const uR = remap(t, 0, 0.45);
        const rOp = (1.0 - smoothstep(0.22, 1.0, uR)) * 0.82;
        d.ripple.setVisible(rOp > 0.01);
        if (rOp > 0.01) {
          const rad = R * (0.22 + 0.80 * easeOutCubic(uR));
          d.ripple.setScale(rad, 0.30, rad);
          d.ripple.setOpacity(rOp);
          d.ripple.setHdr(lerp(PAL.rPlain.peak, 0.95, uR));
          d.ripple.setTime(t);
        }
      }

      if (d.wisp) {
        const uW = remap(t, 0.08, 1.18);
        const op = Math.sin(uW * Math.PI) * 0.36;
        d.wisp.setVisible(op > 0.01);
        if (op > 0.01) {
          const sz = 0.68 + uW * 0.85;
          d.wisp.setPos(wx + Math.sin(uW * 3.0) * 0.15, 0.25 + uW * 1.25, wz);
          d.wisp.mesh.lookAt(ctx.cameraPos);
          d.wisp.setScale(sz, sz * 1.3, 1.0);
          d.wisp.setOpacity(op);
          d.wisp.setDissolve(smoothstep(0.45, 1.0, uW) * 0.9);
        }
      }
    },
  });
}

// =============================================================================
// R ROUTER — Unified 5-Outcome Serve Dispatcher (`shot|milk|syrup|mocha|plain`)
// =============================================================================
function castR(k, m) {
  if (!k || !m) return false;
  if (m.k === 'trapEnd') {
    endZoneByTid(m.tid);
    return false;
  }

  const sid = m.sid;
  const now = nowMs();
  const prevRec = sid != null ? _rServeMem.get(sid) : null;
  const isFreshServe = prevRec && (now - prevRec.ts) < 120;

  // Deduplicate inner follow-up wire events when a `k:'serve'` or `heal`+`buff` pair fires in the same tick
  if (isFreshServe && m.k !== 'serve') {
    if (m.k === 'circle' && (prevRec.outcome === 'shot' || prevRec.outcome === 'plain')) {
      prevRec.hasInnerCircle = true;
      return false; // preserve telegraph.js + land()
    }
    if (m.k === 'zone' && prevRec.outcome === 'mocha') {
      return false; // preserve mode:1 zone telegraph
    }
    if ((m.k === 'buff' || m.k === 'heal') && (prevRec.outcome === 'milk' || prevRec.outcome === 'syrup')) {
      return true; // already spawned on first event
    }
  }

  const mixStr = readMixString(k, sid, m);
  const outcome = resolveROutcome(k, m, mixStr);
  const sizeMul = resolveSizeMul(m, mixStr, outcome);

  if (sid != null) {
    trimMap(_rServeMem);
    _rServeMem.set(sid, {
      ts: now,
      outcome,
      mix: mixStr,
      sizeMul,
      hasInnerCircle: m.k === 'circle',
    });
    _mixMem.delete(sid);
    stopChestMixPips(sid);
  }

  const isStandaloneServe = m.k === 'serve';

  switch (outcome) {
    case 'shot':
      return castRShot(k, m, mixStr, sizeMul, isStandaloneServe);
    case 'milk':
      return castRMilk(k, m, mixStr, sizeMul);
    case 'syrup':
      return castRSyrup(k, m, mixStr, sizeMul);
    case 'mocha':
      return castRMocha(k, m, mixStr, sizeMul);
    case 'plain':
    default:
      return castRPlain(k, m, mixStr, isStandaloneServe);
  }
}

function landR(k, m, x, y) {
  if (!k || !m) return;
  const sid = m.sid;
  const rec = sid != null ? _rServeMem.get(sid) : null;
  const mixStr = (rec && rec.mix) || readMixString(k, sid, m);
  const outcome = (rec && (nowMs() - rec.ts) < 1500) ? rec.outcome : resolveROutcome(k, m, mixStr);
  const sizeMul = (rec && (nowMs() - rec.ts) < 1500) ? rec.sizeMul : resolveSizeMul(m, mixStr, outcome);

  if (outcome === 'shot') {
    landRShot(k, m, x, y, sizeMul);
  } else if (outcome === 'plain') {
    landRPlain(k, m, x, y);
  }
}

// =============================================================================
// EXPORT CONTRACT
// =============================================================================
export default {
  atk: {
    upgraded: true,
    topology: 'Cresting Wave',
    speed: 1400,
    fire: fireAtk,
    hit: hitAtk,
  },
  q: {
    upgraded: true,
    topology: 'Angular Cone',
    cast: castQ,
    land: landQ,
  },
  w: {
    upgraded: true,
    topology: 'Cresting Wave',
    cast: castW,
  },
  e: {
    upgraded: true,
    topology: 'Spline Tendrils',
    cast: castE,
    land: landE,
  },
  r: {
    upgraded: true,
    topology: 'Fault-Line Rupture',
    outcomeTopologies: {
      shot: 'Fault-Line Rupture',
      milk: 'Curved Refractive Dome/Wall',
      syrup: 'Flocking Swarm',
      mocha: 'Cresting Wave',
      plain: 'Architectural Drop',
    },
    cast: castR,
    land: landR,
  },
};

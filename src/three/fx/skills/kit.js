// Themed-VFX kit for per-skill styles and Phase 1 AAA 3D VFX runtime helpers.
// Zero per-frame allocations (pre-allocated scratch vectors/objects, pooled shapes/particles/vfxPool),
// deterministic seeded RNG, bone/socket queries, 5-beat choreography, and optical post-pass hooks.
// Legacy helpers accept sim px and convert to scene units (S = 0.01); AAA helpers use world Vector3 / toWorld().
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { createSeededRng, evaluateFiveBeat } from '../vfx-kit/VfxTimeline.js';
import { P_SKILL, P_ULT, VFX_PRIORITY } from '../vfx-kit/VfxPool.js';
import { RELATION_SELF } from '../vfx-kit/VfxShaders.js';
import { terrainHeight } from '../../world/ground.js';
import { parseKitTags } from '../../../../shared/moba/champions.js';

const SOCKET_Y_FALLBACK = {
  weapon_tip: 0.85,
  hand_r: 0.78,
  hand_l: 0.78,
  chest: 0.85,
  head: 1.45,
  feet: 0.04,
};
const EMPTY_TAGS = Object.freeze({});

export function createKit(b) {
  const { sh, parts, SH, S, lite } = b;
  const rng = typeof b.rng === 'function' ? b.rng : createSeededRng(1337);
  const rnd = typeof b.rnd === 'function'
    ? b.rnd
    : (a = 1, b2) => (b2 === undefined ? rng() * a : a + rng() * (b2 - a));
  const mix = typeof b.mix === 'function'
    ? b.mix
    : (a, b2) => (rng() < 0.5 ? a : b2);
  const n = (v) => Math.max(1, Math.round(v * (lite ? 0.55 : 1)));
  const A = { x: 0, y: 0 }, M = { x: 0, y: 0 };
  const fin = Number.isFinite;

  // Pre-allocated scratch objects for zero-allocation queries
  const _sockPos = new THREE.Vector3();
  const _sockDir = new THREE.Vector3(0, 0, 1);
  const _worldPos = new THREE.Vector3();
  const _basisOut = { pos: _sockPos, dir: _sockDir };
  const _beatOut = {
    beat: 'anticipation',
    progress: 0,
    anticipation: 0,
    telegraph: 0,
    holdDip: 0,
    climax: 0,
    sustain: 0,
    aftermath: 0,
    hdrMul: 1,
    alive: true,
  };
  const _impArg = {
    worldPos: null,
    camera: null,
    dur: undefined,
    washA: undefined,
    washB: undefined,
    shockwave: 0,
    shockDur: undefined,
    flash: 0,
    colorWash: 0,
    chroma: 0,
    impactFrame: 0,
    impactDur: undefined,
    impactMode: undefined,
    impactAngle: undefined,
    heatHaze: 0,
    bubbleDistort: 0,
    bubbleRadius: 0,
    blackHoleMass: 0,
    blackHoleRadius: 0,
  };

  const _scopeArg = {
    local: false,
    ult: false,
    x: 0,
    y: 0,
    run: typeof b.withFxScope === 'function' ? b.withFxScope : null,
    priority: undefined,
    relation: undefined,
  };
  const _teleArg = {};

  const k = { ...b, n, rng, rnd, mix, PRIORITY: VFX_PRIORITY };

  /** Samples deterministic terrain elevation at world (wx, wz), clamped for river/pit floor alignment. */
  k.groundYWorld = (wx, wz, offset = 0) => {
    const world = typeof b.getWorld === 'function' ? b.getWorld() : (b.world || (b.source && b.source.world) || null);
    const h = terrainHeight(fin(wx) ? wx : 0, fin(wz) ? wz : 0, world);
    const base = fin(h) ? (h < -0.42 ? -0.42 : h) : 0;
    return base + (fin(offset) ? offset : 0);
  };

  /** Samples deterministic terrain elevation at sim (xSim, ySim) + world height offset. */
  k.groundY = (xSim, ySim, offset = 0) => k.groundYWorld(
    (fin(xSim) ? xSim : 0) * S,
    (fin(ySim) ? ySim : 0) * S,
    offset,
  );

  /** Read-only entity lookup (champions / units / structures). */
  k.ent = (id) => (typeof b.ent === 'function' ? b.ent(id) : null);

  /** Parsed kit:* tag map from entity buffs (returns frozen empty object if absent). */
  k.kitTags = (id) => {
    const e = k.ent(id);
    return e && e.buffs ? parseKitTags(e.buffs) : EMPTY_TAGS;
  };

  /** Zero-alloc sim (x, y) -> Three.js world (x * S, groundY + yWorld, y * S). Uses scratch Vector3 if outVec3 omitted. */
  k.toWorld = (xSim, ySim, yWorld = 0.05, outVec3 = _worldPos) => {
    const wx = (fin(xSim) ? xSim : 0) * S;
    const wz = (fin(ySim) ? ySim : 0) * S;
    outVec3.set(wx, k.groundYWorld(wx, wz, yWorld), wz);
    return outVec3;
  };

  /**
   * Resolves world-space bone/socket position for an entity into outVec3 and returns outVec3.
   * NOTE: If outVec3 is omitted, writes into an internal scratch THREE.Vector3 (consume immediately).
   */
  k.socketPos = (id, socketName = 'weapon_tip', outVec3 = _sockPos) => {
    if (b.units && typeof b.units.getSocketWorldPos === 'function') {
      if (b.units.getSocketWorldPos(id, socketName, outVec3)) return outVec3;
    }
    const p = b.pos ? b.pos(id) : null;
    const h = SOCKET_Y_FALLBACK[socketName] !== undefined ? SOCKET_Y_FALLBACK[socketName] : 0.85;
    if (p && fin(p.x, p.y)) {
      const wx = p.x * S;
      const wz = p.y * S;
      outVec3.set(wx, k.groundYWorld(wx, wz, h), wz);
    } else {
      outVec3.set(0, h, 0);
    }
    return outVec3;
  };

  /**
   * Resolves world-space socket position and unit forward direction.
   * NOTE: Returns a reused scratch `{ pos, dir }` container; pass explicit outPos/outDir to retain values.
   */
  k.socketBasis = (id, socketName = 'weapon_tip', outPos = _sockPos, outDir = _sockDir) => {
    if (b.units && typeof b.units.getSocketBasis === 'function') {
      if (b.units.getSocketBasis(id, socketName, outPos, outDir)) {
        _basisOut.pos = outPos;
        _basisOut.dir = outDir;
        return _basisOut;
      }
    }
    k.socketPos(id, socketName, outPos);
    const e = k.ent(id);
    const yaw = e && fin(e.yaw) ? e.yaw : (e && fin(e.facing) ? e.facing : 0);
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const len = Math.hypot(dx, dz);
    if (len > 1e-5) outDir.set(dx / len, 0, dz / len);
    else outDir.set(0, 0, 1);
    _basisOut.pos = outPos;
    _basisOut.dir = outDir;
    return _basisOut;
  };

  /** Triggers reactive character Fresnel rim pulse on a champion view. */
  k.pulseRim = (id, colorHex, intensity = 1.4, dur = 0.35) => {
    if (b.units && typeof b.units.pulseRim === 'function') {
      b.units.pulseRim(id, colorHex, intensity, dur);
    }
  };

  /** Triggers anticipation pull-back / cast recoil impulse on a champion view. */
  k.recoil = (id, slot, strength = 0.45) => {
    if (b.units && typeof b.units.triggerCastRecoil === 'function') {
      b.units.triggerCastRecoil(id, slot, strength);
    }
  };

  /** Registers a scrubbable 5-beat parametric AAA effect on the shared VfxPool.
   * Captures the active dispatch scope (local/ult/origin/relation) flat onto the pool slot
   * with ZERO wrapper object or per-frame closure allocations. */
  k.spawnEffect = (spec) => {
    if (!b.vfxPool || !spec) return null;
    const hasExplicitRel = spec.teamRelation !== undefined || spec.relation !== undefined;
    if (typeof b.getFxScope === 'function') {
      const sc = b.getFxScope();
      _scopeArg.local = !!(sc && sc.local);
      _scopeArg.ult = !!(sc && sc.ult);
      _scopeArg.x = sc && fin(sc.x) ? sc.x : 0;
      _scopeArg.y = sc && fin(sc.y) ? sc.y : 0;
      _scopeArg.run = typeof b.withFxScope === 'function' ? b.withFxScope : null;
      _scopeArg.priority = _scopeArg.ult ? P_ULT : P_SKILL;
      let rel;
      if (hasExplicitRel) {
        rel = spec.teamRelation !== undefined ? spec.teamRelation : spec.relation;
      } else if (typeof b.getRelation === 'function' && (spec.sid !== undefined || spec.team !== undefined)) {
        rel = b.getRelation(spec.sid, spec.team);
      } else if (sc && sc.relation !== undefined) {
        rel = sc.relation;
      } else if (_scopeArg.local) {
        rel = RELATION_SELF;
      }
      _scopeArg.relation = rel;
      return b.vfxPool.spawnEffect(spec, _scopeArg);
    }
    if (!hasExplicitRel && typeof b.getRelation === 'function' && (spec.sid !== undefined || spec.team !== undefined)) {
      _scopeArg.local = false;
      _scopeArg.ult = false;
      _scopeArg.x = 0;
      _scopeArg.y = 0;
      _scopeArg.run = typeof b.withFxScope === 'function' ? b.withFxScope : null;
      _scopeArg.priority = P_SKILL;
      _scopeArg.relation = b.getRelation(spec.sid, spec.team);
      return b.vfxPool.spawnEffect(spec, _scopeArg);
    }
    return b.vfxPool.spawnEffect(spec);
  };

  /** Direct reference to the shared VfxPool registry (borrowMesh, borrowLightning, borrowTrail, geoLib, stats). */
  k.vfxPool = b.vfxPool || null;

  /** Evaluates the canonical 5-beat choreography curve at age t (seconds). */
  k.fiveBeat = (t, spec, out = _beatOut) => evaluateFiveBeat(t, spec, out);

  /** Triggers optical post-processing impulse (shockwave, heat-haze, lensing, wash, impact frame). */
  k.impactPost = (opts) => {
    if (!b.impactController || typeof b.impactController.trigger !== 'function' || !opts) return;
    _impArg.worldPos = opts.worldPos || null;
    _impArg.camera = opts.camera || (typeof b.getCamera === 'function' ? b.getCamera() : b.camera) || null;
    _impArg.dur = opts.dur;
    _impArg.washA = opts.washA;
    _impArg.washB = opts.washB;
    _impArg.shockwave = opts.shockwave || 0;
    _impArg.shockDur = opts.shockDur;
    _impArg.flash = opts.flash || 0;
    _impArg.colorWash = opts.colorWash || 0;
    _impArg.chroma = opts.chroma || 0;
    _impArg.impactFrame = opts.impactFrame || 0;
    _impArg.impactDur = opts.impactDur;
    _impArg.impactMode = opts.impactMode;
    _impArg.impactAngle = opts.impactAngle;
    _impArg.heatHaze = opts.heatHaze || 0;
    _impArg.bubbleDistort = opts.bubbleDistort || 0;
    _impArg.bubbleRadius = opts.bubbleRadius || 0;
    _impArg.blackHoleMass = opts.blackHoleMass || 0;
    _impArg.blackHoleRadius = opts.blackHoleRadius || 0;
    b.impactController.trigger(_impArg);
  };

  /** Modulates selective HDR bloom strength briefly during impact climax (no-op when bloom is off). */
  k.bloomPulse = (peakStrength = 0.48, dur = 0.16) => {
    if (typeof b.bloomPulse === 'function') b.bloomPulse(peakStrength, dur);
  };

  /** Triggers a pooled PointLight using sim (xSim, ySim) and world height zWorld. */
  k.light = (xSim, ySim, zWorld, colorHex, peak = 10, dur = 0.25) => {
    if (typeof b.lightWorld === 'function') {
      b.lightWorld(xSim * S, zWorld, ySim * S, colorHex, peak, dur);
    }
  };

  /** Triggers a pooled PointLight using direct Three.js world coordinates (wx, wy, wz). */
  k.lightWorld = (wx, wy, wz, colorHex, peak = 10, dur = 0.25) => {
    if (typeof b.lightWorld === 'function') {
      b.lightWorld(wx, wy, wz, colorHex, peak, dur);
    }
  };

  /** Adds camera trauma shake (clamped to 0 when reducedMotion is enabled). */
  k.shake = (amt) => {
    if (typeof b.addShake === 'function') b.addShake(amt);
  };

  /** Team-aware wrapper around the authoritative ground telegraph pool (telegraph.js). */
  k.telegraph = b.tg
    ? {
      tele(opts) {
        if (!opts) return null;
        if (opts.relation !== undefined || opts.teamRelation !== undefined) {
          return b.tg.tele(opts);
        }
        let rel;
        if (typeof b.getRelation === 'function' && (opts.sid !== undefined || opts.team !== undefined)) {
          rel = b.getRelation(opts.sid, opts.team);
        } else if (typeof b.getFxScope === 'function') {
          const sc = b.getFxScope();
          if (sc && sc.relation !== undefined) rel = sc.relation;
          else if (sc && sc.local) rel = RELATION_SELF;
        }
        if (rel === undefined) return b.tg.tele(opts);
        _teleArg.x = opts.x;
        _teleArg.y = opts.y;
        _teleArg.mode = opts.mode;
        _teleArg.a = opts.a;
        _teleArg.b = opts.b;
        _teleArg.rot = opts.rot;
        _teleArg.color = opts.color;
        _teleArg.delay = opts.delay;
        _teleArg.life = opts.life;
        _teleArg.ext = opts.ext;
        _teleArg.onEnd = opts.onEnd;
        _teleArg.follow = opts.follow;
        _teleArg.tid = opts.tid;
        _teleArg.relation = rel;
        _teleArg.teamRelation = rel;
        return b.tg.tele(_teleArg);
      },
      end(tid) { return b.tg.end(tid); },
      update(dt) { return b.tg.update(dt); },
      setQuality(s) { return b.tg.setQuality ? b.tg.setQuality(s) : undefined; },
      get count() { return b.tg.count; },
    }
    : null;

  /** caster position (scratch object, consume immediately) */
  k.me = (m, o = M) => { const p = b.pos(m.sid); if (p) { o.x = p.x; o.y = p.y; } else if (fin(m.x0) && fin(m.y0)) { o.x = m.x0; o.y = m.y0; } else { o.x = fin(m.x) ? m.x : 0; o.y = fin(m.y) ? m.y : 0; } return o; };
  /** best target point of a message (m.x/y, else m.x1/y1, else caster) */
  k.at = (m) => { if (fin(m.x) && fin(m.y)) { A.x = m.x; A.y = m.y; } else if (fin(m.x1) && fin(m.y1)) { A.x = m.x1; A.y = m.y1; } else k.me(m, A); return A; };
  /** facing angle of a message (area fx carry `a`, others dx/dy) */
  k.ang = (m) => (fin(m.a) ? m.a : Math.atan2(m.dy || 0, m.dx || 1));
  const shape = (type, x, y, size, color, o = {}) => sh.add({ type, x: x * S, y: y * S, z: o.z === undefined ? 0.09 : o.z, rot: o.rot || 0, sx: size * S, sz: (o.sz === undefined ? size : o.sz) * S, dur: o.dur || 0.5, delay: o.delay || 0, color, alpha: o.alpha === undefined ? 1 : o.alpha, prio: o.prio === undefined ? 0 : o.prio });
  k.shape = shape;
  /** ring / hex at the TRUE radius (telegraph-grade, prio 1) */
  k.ring = (x, y, r, color, dur = 0.5, delay = 0, alpha = 1) => shape(SH.RING, x, y, r, color, { dur, delay, alpha, prio: 1 });
  k.hex = (x, y, r, color, dur = 0.6, delay = 0, alpha = 1) => shape(SH.HEX, x, y, r, color, { dur, delay, alpha, prio: 1 });
  k.dot = (x, y, z, color, size, life, vx = 0, vy = 0, vz = 0, g = 0) => {
    const wx = x * S;
    const wz = y * S;
    return parts.puff(wx, k.groundYWorld(wx, wz, z), wz, vx, vy, vz, life, size, color, 1, g, 0.6);
  };
  /** pixel grid of dots inside radius r (Pixel / Cache) */
  k.lattice = (x, y, r, color, c2, life = 0.7) => {
    const st = Math.max(r / 3, 28), m = Math.floor(r / st);
    for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) { if (i * i + j * j > m * m + 1 || (lite && (i + j) & 1)) continue; k.dot(x + i * st, y + j * st, 0.12, (i + j) & 1 ? color : c2, 0.2, life * rnd(0.7, 1), 0, rnd(0.1, 0.5), 0, 0); }
  };
  /** binary glyphs: 0 = small ring, 1 = thin vertical bar (Zero) */
  k.bits = (x, y, r, color, count = 6, dur = 0.7) => {
    for (let i = 0, c = n(count); i < c; i++) {
      const a = rnd(6.283), d = Math.sqrt(rng()) * r, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, dl = rnd(0.25);
      if (i & 1) shape(SH.RING, px, py, 16, color, { dur, delay: dl, z: 0.3 }); else shape(SH.STREAK, px, py, 18, color, { dur, delay: dl, sz: 4, rot: 1.5708, z: 0.3 });
    }
    for (let i = 0, c = n(8); i < c; i++) { const a = rnd(6.283), d = Math.sqrt(rng()) * r; k.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.2, mix(color, 0xffffff), 0.16, dur, 0, rnd(0.5, 1.5), 0, 0); }
  };
  /** red bug crosshair (Tester): ring + plus + diagonal tick */
  k.cross = (x, y, r, color = 0xff3b3b, dur = 0.55) => { k.ring(x, y, r, color, dur); shape(SH.PLUS, x, y, r * 1.1, color, { dur, alpha: 0.9 }); shape(SH.PLUS, x, y, r * 0.55, 0xffffff, { dur: dur * 0.8, rot: 0.785, alpha: 0.8 }); };
  k.pings = (x, y, r, color, count = 3, gap = 0.12) => { for (let i = 0, c = n(count); i < c; i++) k.ring(x, y, r * (1 - i * 0.18), color, 0.55, i * gap, 1 - i * 0.2); };
  k.steam = (x, y, r, color, count = 10, rise = 1.4) => { for (let i = 0, c = n(count); i < c; i++) { const a = rnd(6.283), d = Math.sqrt(rng()) * r; k.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.1, color, rnd(0.2, 0.34), rnd(0.8, 1.3), rnd(-0.1, 0.1), rise * rnd(0.6, 1.2), 0, 0.6); } };
  k.drops = (x, y, r, color, count = 8) => { for (let i = 0, c = n(count); i < c; i++) { const a = rnd(6.283), d = Math.sqrt(rng()) * r; k.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, rnd(0.9, 1.8), color, rnd(0.12, 0.2), rnd(0.5, 0.8), 0, 0, 0, -9); } };
  /** stacked block tower (Stack) */
  k.tower = (x, y, color, count = 3, size = 60, delay = 0) => { for (let i = 0; i < count; i++) shape(SH.HEX, x, y, size * (1 - i * 0.1), i & 1 ? 0xb7ff9a : color, { dur: 0.7, delay: delay + i * 0.07, z: 0.1 + i * 0.22 }); };
  /** scatter-plot dots joined by thin lines (Model) */
  k.scatter = (x, y, r, color, c2, count = 8) => {
    let px = 0, py = 0;
    for (let i = 0, c = n(count); i < c; i++) {
      const a = rnd(6.283), d = Math.sqrt(rng()) * r, qx = x + Math.cos(a) * d, qy = y + Math.sin(a) * d; k.dot(qx, qy, 0.25, i & 1 ? color : c2, 0.2, 0.8, 0, rnd(0.2, 0.8), 0, 0);
      if (i > 0 && i < 4) shape(SH.STREAK, (px + qx) / 2, (py + qy) / 2, Math.hypot(qx - px, qy - py) / 2, c2, { rot: Math.atan2(qy - py, qx - px), sz: 4, dur: 0.6, alpha: 0.7, z: 0.25 });
      px = qx; py = qy;
    }
  };
  /** terminal prompt '>_' (Ops) */
  k.cursor = (x, y, color, size = 60, dur = 0.8) => { shape(SH.CHEVRON, x - size * 0.5, y, size * 0.6, color, { dur, sz: size * 0.5, z: 0.3 }); shape(SH.STREAK, x + size * 0.3, y + size * 0.3, size * 0.4, 0xffffff, { dur, sz: size * 0.1, z: 0.3 }); shape(SH.STREAK, x + size * 0.3, y + size * 0.3, size * 0.4, color, { dur: dur * 0.5, delay: dur * 0.5, sz: size * 0.1, z: 0.3 }); };
  k.shards = (x, y, color, count = 6, len = 70, dur = 0.4) => { for (let i = 0, c = n(count); i < c; i++) { const a = (i / c) * 6.283 + rnd(0.3); shape(SH.STREAK, x + Math.cos(a) * len * 0.8, y + Math.sin(a) * len * 0.8, len, color, { rot: a, sz: 8, dur, z: 0.4 }); } };
  k.chev = (x, y, ang, color, count = 3, gap = 70, size = 60, dur = 0.4) => { for (let i = 0; i < count; i++) shape(SH.CHEVRON, x + Math.cos(ang) * gap * i, y + Math.sin(ang) * gap * i, size, color, { rot: ang, dur, delay: i * 0.05, z: 0.35 }); };
  k.spiral = (x, y, r, color, count = 14, inward = true, dur = 0.7) => {
    const s = inward ? -1 : 1;
    for (let i = 0, c = n(count); i < c; i++) { const a = (i / c) * 12.5, d = r * (i / c); k.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.15, color, 0.18, dur, -Math.sin(a) * 1.5 + s * Math.cos(a), 0.2, Math.cos(a) * 1.5 + s * Math.sin(a), 0); }
  };
  /** range/width telegraph flash from (x,y) along unit dir (true length / full width) */
  k.line = (x, y, dx, dy, len, w, color, dur = 0.28, alpha = 0.22) => { const a = Math.atan2(dy, dx); shape(SH.STREAK, x + dx * len * 0.5, y + dy * len * 0.5, len / 2, color, { rot: a, sz: Math.max(14, w / 2), dur, alpha, z: 0.06 }); };
  k.pin = (x, y, color, r = 60) => { shape(SH.PLUS, x, y, r * 0.5, color, { rot: 0.785, dur: 1.0, z: 0.4 }); k.ring(x, y, r, color, 0.6); };
  k.rays = (x, y, r, color, dur = 0.4) => shape(SH.RAYS, x, y, r, color, { dur, z: 0.5, rot: rnd(3) });
  k.flash = (x, y, r, color, dur = 0.35) => shape(SH.FLASH, x, y, r, color, { dur, z: 0.5 });
  k.blot = (x, y, r, color, dur = 0.8) => shape(SH.BLOT, x, y, r, color, { dur });
  k.ticks = (x, y, r, color, count = 8, dur = 0.6) => { for (let i = 0, c = n(count); i < c; i++) { const a = (i / c) * 6.283; shape(SH.STREAK, x + Math.cos(a) * r, y + Math.sin(a) * r, 14, color, { rot: a, sz: 4, dur, z: 0.2 }); } };
  k.bubbles = (x, y, r, color, count = 8) => { for (let i = 0, c = n(count); i < c; i++) { const a = rnd(6.283), d = Math.sqrt(rng()) * r; k.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.1, color, rnd(0.16, 0.3), rnd(0.7, 1.2), 0, rnd(0.5, 1.2), 0, 0.5); } };
  k.sparks = (x, y, color, count = 8, spd = 3) => { for (let i = 0, c = n(count); i < c; i++) { const a = rnd(6.283), s = rnd(0.4, 1) * spd; k.dot(x, y, 0.5, mix(color, 0xffffff), 0.1, rnd(0.3, 0.5), Math.cos(a) * s, rnd(0.5, 2), Math.sin(a) * s, -6); } };
  return k;
}

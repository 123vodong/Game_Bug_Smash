// units/index.js - Champions (36 sculpted ProcRig profiles), minions/bestiary/camps, server-rack towers,
// Production Core Nexus, segmented MOBA HP bars, and vector crest billboards from source.state().
// Contract (Renderer.js):
//   createUnits({THREE,scene,vfxRootGroup,source,mode,quality,camera,clock})
//     -> {ready, sync(state,dtSec,tSec,pred,ctx), pick, pickAny, setHover, setQuality, setReducedMotion,
//         attack, getSocketWorldPos, getSocketBasis, pulseRim, triggerCastRecoil, triggerCast,
//         flash, lunge, entity, dispose}
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { S, disposeTree } from '../world/ground.js';
import { makeBatches } from './instanced.js';
import { FX, isColorblindMode, getTeamPalette } from './geo.js';
import { HpBars } from './hpbars.js';
import {
  initStructures,
  syncStructures,
  setStructuresLite,
  triggerStructureShot,
  disposeStructures,
} from './structures.js';
import {
  loadChampionModels,
  preloadChampionModels,
  ChampView,
  SOCKET_HEIGHT,
  SOCKET_FWD,
  SOCKET_RIGHT,
} from './champions.js';
import { ChampIcons } from './icons.js';
import { loadSkillModels } from '../assets/skill-assets.js';

const each = (m, fn) => { if (m && m.forEach) m.forEach(fn); };

const HOVER_R = { champ: 0.62, core: 1.75, inhibitor: 0.92, tower: 1.0, deadline: 1.35, golden: 0.95, herald: 1.18, siege_bot: 1.0, super: 0.80 };
const CHAMP_CULL_LITE_SQ = 20 * 20;
const CHAMP_CULL_STD_SQ = 28 * 28;
const UNIT_CULL_LITE_SQ = 22 * 22;
const UNIT_CULL_STD_SQ = 28 * 28;
const UNIT_UI_CULL_SQ = 24 * 24;
const DYING_POOL_MAX = 24;
const DYING_DUR = 0.35;
const STRUCTURE_SHADOW_KEYS = new Set(['tBody', 'tCrystal', 'iBody', 'iCrystal', 'cBody', 'cCrystal', 'rubble']);

const _deadCol = new THREE.Color();
const _pickRay = { valid: false, ox: 0, oy: 0, oz: 0, gx: 0, gz: 0, ux: 0, uy: 0, uz: 0, invDenom: 1 };
const _pickHit = { dist: 0, t: 0 };

function unitCapsuleSpec(u) {
  const k = u && u.kind;
  if (k === 'deadline') return { y0: 0.10, h: 3.75, r: 1.18 };
  if (k === 'herald') return { y0: 0.10, h: 1.85, r: 1.08 };
  if (k === 'golden') return { y0: 0.10, h: 1.55, r: 0.96 };
  if (k === 'siege_bot') return { y0: 0.10, h: 1.75, r: 0.96 };
  if (k === 'super') return { y0: 0.10, h: 1.60, r: 0.86 };
  if (k === 'big') return { y0: 0.10, h: 1.55, r: 0.78 };
  return { y0: 0.05, h: 0.90, r: 0.68 };
}

function structCapsuleSpec(s) {
  const k = s && s.kind;
  if (k === 'core') return { y0: 0.10, h: 4.60, r: 1.65 };
  if (k === 'inhibitor') return { y0: 0.10, h: 2.25, r: 0.96 };
  return { y0: 0.10, h: 3.70, r: 0.96 };
}

function hoverHexFor(rel, pal) {
  if (rel === 'ally') return pal.ally;
  if (rel === 'neutral') return pal.neutral;
  return pal.enemy;
}

function hasBuffTag(buffs, tag) {
  if (!buffs || typeof buffs !== 'string') return false;
  return buffs === tag || buffs.startsWith(tag + ',') || buffs.endsWith(',' + tag) || buffs.includes(',' + tag + ',');
}

function isStealthed(c) {
  return !!(c && (c.stealthed || hasBuffTag(c.buffs, 'stealth')));
}

const CAMP_BATCH = Object.freeze({
  small: 'drone',
  medium: 'shredder',
  big: 'mainframe',
  golden: 'scarab',
  herald: 'herald',
  deadline: 'clock',
});
const CAMP_SCALE = Object.freeze({
  small: 1.2,
  medium: 1.3,
  big: 1.5,
  golden: 1.8,
  herald: 1.65,
  deadline: 2.6,
});
const SIEGE_BOT_SCALE = 1.45;

const BESTIARY_BATCH = Object.freeze({
  bugNull: 'bugNull',
  null: 'bugNull',
  null_pointer: 'bugNull',
  bugLeak: 'bugLeak',
  leak: 'bugLeak',
  memory_leak: 'bugLeak',
  bugRace: 'bugRace',
  race: 'bugRace',
  race_condition: 'bugRace',
  bugLegacy: 'bugLegacy',
  legacy: 'bugLegacy',
  bugHeisen: 'bugHeisen',
  heisen: 'bugHeisen',
  heisenbug: 'bugHeisen',
  bugLady: 'bugLady',
  lady: 'bugLady',
  ladybug: 'bugLady',
  bugCrit: 'bugCrit',
  crit: 'bugCrit',
  critical: 'bugCrit',
  dead: 'bugCrit',
});

export function createUnits({
  scene,
  vfxRootGroup,
  source,
  mode,
  quality,
  camera,
  clock,
  models: initialModels,
  hideLocal = false,
  hideActor,
  showIcons = true,
} = {}) {
  const overlayRoot = vfxRootGroup || scene;
  const root = new THREE.Group();
  root.name = 'units';
  scene.add(root);

  const b = makeBatches(scene);
  const hp = new HpBars(overlayRoot);
  const icons = new ChampIcons(overlayRoot);
  const batchEntries = Object.entries(b).filter(([, batch]) => batch && batch.inst);
  const batchList = batchEntries.map(([, batch]) => batch);

  const seen = new Set();
  const seenU = new Set();
  const preloadedChamps = new Set();
  const champs = new Map();
  const minions = new Map();
  const flashes = new Map();
  const lunges = new Map();
  const hpLag = new Map();
  const _hpOpts = { shield: 0, maxHp: 0, lag: 0 }; // Reused every frame (zero heap allocations).
  const _cols = { ally: 0x5fe36a, foe: 0xff3b52, me: 0x39e8ff, neutral: 0xffd23f };
  const _structOpts = {
    lite: false,
    camX: 0,
    camZ: 0,
    hasCam: false,
    hideBars: false,
    srvNow: 0,
    colorblind: false,
    pred: null,
    minions,
    champs,
    myId: null,
  };
  const _camFocus = { x: 0, z: 0, valid: false };
  const dyingPool = Array.from({ length: DYING_POOL_MAX }, () => ({
    active: false,
    t: 0,
    batchKey: '',
    wx: 0,
    wz: 0,
    yaw: 0,
    scale: 1,
    col: 0xffffff,
    side: 1,
  }));
  let dyingCursor = 0;

  let curLite = !!(quality && (quality.lite || quality.lodMode === 'low'));
  let curMed = !curLite && !!(quality && (quality.lodMode === 'med' || quality.shadow === 'low'));
  let curShadows = !(quality && quality.shadow === 'off');
  let curReducedMotion = !!(quality && quality.reducedMotion);
  let lastThreeCam = (camera && camera.isCamera) ? camera : (camera && camera.camera && camera.camera.isCamera ? camera.camera : null);
  let disposed = false;
  let hoverId = null;
  let hoverRel = '';
  let hoverScale = 0.62;

  // Pre-allocate dormant structure overlays at boot so Renderer.warmupShaders compiles them with zero mid-combat stall.
  initStructures(overlayRoot, curLite);

  // Local player telemetry for directional trauma, FOV punch, and hitstop kinesthetics.
  let localLastHp = -1;
  let localLastDead = false;
  let localLastKills = -1;
  let localLastSeq = -1;
  let lastLocalAttackerId = null;
  let lastLocalTargetId = null;
  let fxAnimT = 0;

  // All 36 procedural champions are ready immediately on frame 1; presentation poses attach when loaded.
  let models = initialModels || {
    base: {},
    gray: {},
    clips: [],
    procedural: true,
    lite: curLite,
    reducedMotion: curReducedMotion,
  };

  const hoverRing = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1.0, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xff4a4a,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  hoverRing.position.y = 0.05;
  hoverRing.renderOrder = 12;
  hoverRing.visible = false;
  overlayRoot.add(hoverRing);

  function preloadChampions(champIds) {
    if (disposed || !champIds) return Promise.resolve([]);
    const list = typeof champIds === 'string' ? [champIds] : champIds;
    let missing = null;
    for (const id of list) {
      if (!id || preloadedChamps.has(id)) continue;
      preloadedChamps.add(id);
      if (!missing) missing = [];
      missing.push(id);
    }
    return missing ? preloadChampionModels(missing) : Promise.resolve([]);
  }

  function preloadFromState(st) {
    if (disposed || !st) return null;
    let missing = null;
    const collect = (c) => {
      if (!c || !c.champ || preloadedChamps.has(c.champ)) return;
      preloadedChamps.add(c.champ);
      if (!missing) missing = [];
      missing.push(c.champ);
    };
    each(st.champions, collect);
    each(st.scores, collect);
    return missing ? preloadChampionModels(missing) : null;
  }

  const initialPreload = preloadFromState(source && typeof source.state === 'function' ? source.state() : null);

  const bundle = initialModels
    ? Promise.resolve(initialModels)
    : Promise.all([
      loadChampionModels(),
      initialPreload || null,
      mode === 'team'
        ? loadSkillModels().catch((error) => { console.warn('[units] skill art fallback', error); return null; })
        : null,
    ]).then(([base, _preloaded, skillModels]) => ({
      ...base,
      ...(skillModels ? { presentation: skillModels } : {}),
      lite: curLite,
      reducedMotion: curReducedMotion,
    }));

  const ready = bundle.then((m) => {
    if (disposed) return;
    models = m;
    if (m && m.presentation && m.presentation.poses) {
      for (const v of champs.values()) {
        if (!v.skillPoses) v.skillPoses = m.presentation.poses[v.champ] || null;
      }
    }
  }).catch((e) => console.warn('[units] champion models failed', e));

  const myTeam = (st) => {
    const me = st && st.champions && st.champions.get && st.champions.get(source.localId);
    return me ? me.team : 'blue';
  };

  const entity = (id) => {
    const st = source && source.state ? source.state() : null;
    return st && (
      (st.champions && st.champions.get(id)) ||
      (st.units && st.units.get(id)) ||
      (st.structures && st.structures.get(id))
    );
  };

  const lunge = (id) => { lunges.set(id, 0.18); };

  function resolveCameraCtrl(ctx) {
    const raw = (ctx && ctx.camera) || camera || (typeof window !== 'undefined' && window.__three && window.__three.camera) || null;
    if (!raw) return null;
    if (typeof raw.addTrauma === 'function') return raw;
    if (raw.userData && raw.userData.cam && typeof raw.userData.cam.addTrauma === 'function') {
      return raw.userData.cam;
    }
    return null;
  }

  function resolveClockCtrl(ctx) {
    const clk = (ctx && ctx.clock)
      || clock
      || (typeof window !== 'undefined' && window.__three && (window.__three.clock || (window.__three.renderer && window.__three.renderer.clock)))
      || null;
    if (clk && typeof clk.triggerHitstop === 'function') return clk;
    return null;
  }

  function triggerGameFeel(ctx, traumaAmt, hitstopMs, dirX = 0, dirZ = 0, fovDelta = 0, fovDur = 0.18) {
    if (curReducedMotion) return;
    const cam = resolveCameraCtrl(ctx);
    if (cam) {
      if (traumaAmt > 0 && typeof cam.addTrauma === 'function') {
        cam.addTrauma(traumaAmt, dirX, dirZ);
      }
      if (fovDelta > 0 && typeof cam.pulseFov === 'function') {
        cam.pulseFov(fovDelta, fovDur);
      }
    }
    const clk = resolveClockCtrl(ctx);
    if (clk && hitstopMs > 0 && typeof clk.triggerHitstop === 'function') {
      clk.triggerHitstop(hitstopMs);
    }
  }

  function spawnDyingUnit(ms) {
    if (!ms || !ms.batchKey || !b[ms.batchKey]) return;
    let slot = null;
    for (let i = 0; i < DYING_POOL_MAX; i++) {
      if (!dyingPool[i].active) { slot = dyingPool[i]; break; }
    }
    if (!slot) {
      slot = dyingPool[dyingCursor];
      dyingCursor = (dyingCursor + 1) % DYING_POOL_MAX;
    }
    slot.active = true;
    slot.t = 0;
    slot.batchKey = ms.batchKey;
    slot.wx = ms.x * S;
    slot.wz = ms.y * S;
    slot.yaw = ms.yaw || 0;
    slot.scale = ms.scale || 1;
    slot.col = ms.col != null ? ms.col : 0xffffff;
    slot.side = ((Math.sin(ms.ph || 0) >= 0) ? 1 : -1);
  }

  function stepHpLag(id, frac, dt) {
    const prev = hpLag.has(id) ? hpLag.get(id) : frac;
    const next = frac >= prev ? frac : Math.max(frac, prev - dt * 0.45);
    hpLag.set(id, next);
    return next;
  }

  function resolveCameraFocus(ctx, me, pred, out) {
    const raw = (ctx && ctx.camera)
      || camera
      || (typeof window !== 'undefined' && window.__three && (window.__three.camera || (window.__three.renderer && window.__three.renderer.camera)))
      || null;
    const threeCam = raw && raw.isCamera
      ? raw
      : (raw && raw.camera && raw.camera.isCamera ? raw.camera : null);
    if (threeCam) lastThreeCam = threeCam;
    if (threeCam && threeCam.position && threeCam.matrixWorld) {
      const e = threeCam.matrixWorld.elements;
      const pos = threeCam.position;
      if (pos.y > 0.1 && e[9] > 0.15) {
        const dist = pos.y / e[9];
        const fx = pos.x - e[8] * dist;
        const fz = pos.z - e[10] * dist;
        if (Number.isFinite(fx) && Number.isFinite(fz)) {
          out.x = fx;
          out.z = fz;
          out.valid = true;
          return out;
        }
      }
    }
    if (pred && me && !me.dead && Number.isFinite(pred.x) && Number.isFinite(pred.y)) {
      out.x = pred.x * S;
      out.z = pred.y * S;
      out.valid = true;
      return out;
    }
    if (me && Number.isFinite(me.x) && Number.isFinite(me.y)) {
      out.x = me.x * S;
      out.z = me.y * S;
      out.valid = true;
      return out;
    }
    if (threeCam && threeCam.position && Number.isFinite(threeCam.position.x) && Number.isFinite(threeCam.position.z)) {
      out.x = threeCam.position.x;
      out.z = threeCam.position.z;
      out.valid = true;
      return out;
    }
    out.valid = false;
    return out;
  }

  function applyBatchQuality() {
    b._lite = curLite;
    setStructuresLite(curLite);
    for (let i = 0; i < batchEntries.length; i++) {
      const key = batchEntries[i][0];
      const batch = batchEntries[i][1];
      if (typeof batch.setLite === 'function') {
        batch.setLite(curLite);
      }
      const wantShadow = batch._wantShadow !== undefined ? batch._wantShadow : true;
      if (!curShadows || curLite) {
        batch.inst.castShadow = false;
        batch.inst.receiveShadow = false;
      } else if (curMed) {
        const isStruct = STRUCTURE_SHADOW_KEYS.has(key);
        batch.inst.castShadow = isStruct && wantShadow;
        batch.inst.receiveShadow = isStruct && wantShadow;
      } else {
        batch.inst.castShadow = wantShadow;
        batch.inst.receiveShadow = wantShadow;
      }
    }
  }

  function setQuality(settings) {
    if (!settings) return;
    curLite = !!(settings.lite || settings.lodMode === 'low');
    curMed = !curLite && !!(settings.lodMode === 'med' || settings.shadow === 'low');
    curShadows = settings.shadow !== 'off';
    if (settings.reducedMotion !== undefined) {
      curReducedMotion = !!settings.reducedMotion;
    }
    if (models && typeof models === 'object') {
      models.lite = curLite;
      models.reducedMotion = curReducedMotion;
    }
    for (const v of champs.values()) {
      v.setQuality(settings);
    }
    applyBatchQuality();
  }

  function setReducedMotion(flag) {
    curReducedMotion = !!flag;
    if (models && typeof models === 'object') {
      models.reducedMotion = curReducedMotion;
    }
    for (const v of champs.values()) {
      v.setReducedMotion(curReducedMotion);
    }
  }

  if (quality) setQuality(quality);
  else applyBatchQuality();

  function setHover(info) {
    if (hoverId && (!info || info.id !== hoverId)) {
      const prev = champs.get(hoverId);
      if (prev) prev.setHover('');
    }
    if (info && info.id) {
      hoverId = info.id;
      hoverRel = info.rel || 'enemy';
      hoverScale = HOVER_R[info.kind] || 0.5;
      const pal = getTeamPalette();
      const cv = champs.get(hoverId);
      if (cv) cv.setHover(hoverRel);
      hoverRing.material.color.setHex(hoverHexFor(hoverRel, pal));
      hoverRing.position.set(info.x * S, 0.05, info.y * S);
      hoverRing.scale.setScalar(hoverScale);
      hoverRing.visible = true;
    } else {
      hoverId = null;
      hoverRel = '';
      hoverRing.visible = false;
    }
  }

  function sync(st, dt = 0.016, t = 0, pred = null, ctx = null) {
    if (disposed || !st) return;
    const rawDt = Math.min(Math.max(dt, 0), 0.1);
    const clk = resolveClockCtrl(ctx);
    const animDt = (!curReducedMotion && clk && Number.isFinite(clk.vfxDt) && clk.vfxScale < 0.999)
      ? Math.min(rawDt, Math.max(0, clk.vfxDt))
      : rawDt;
    if (animDt > 0) fxAnimT = animDt === rawDt && t > 0 ? t : (fxAnimT + animDt);
    FX.uT.value = fxAnimT;
    for (let i = 0; i < batchList.length; i++) batchList[i].begin();
    hp.begin();
    icons.begin();

    const myId = source ? source.localId : null;
    const me = myId && st.champions && st.champions.get ? st.champions.get(myId) : null;
    const team = me ? me.team : 'blue';
    const srvNow = (source && typeof source.srvNow === 'function') ? source.srvNow() : Date.now();
    const hideChampBars = !!(typeof window !== 'undefined' && window.__three && window.__three.hud && window.__three.hud.hideChampBars);
    const cb = isColorblindMode();
    const pal = getTeamPalette(cb);
    _cols.me = pal.local;
    _cols.ally = pal.ally;
    _cols.foe = pal.enemy;
    _cols.neutral = pal.neutral;

    resolveCameraFocus(ctx, me, pred, _camFocus);
    const hasCam = _camFocus.valid;
    const camX = _camFocus.x;
    const camZ = _camFocus.z;
    const champCullSq = curLite ? CHAMP_CULL_LITE_SQ : CHAMP_CULL_STD_SQ;
    const unitCullSq = curLite ? UNIT_CULL_LITE_SQ : UNIT_CULL_STD_SQ;

    // Preload lazy champion batches for any newly seen champions in match state or scoreboard.
    preloadFromState(st);

    // Champions
    seen.clear();
    each(st.champions, (c, key) => {
      const id = c.id || key;
      seen.add(id);
      let v = champs.get(id);
      if (v && v.champ !== c.champ) {
        v.dispose();
        champs.delete(id);
        hpLag.delete(id);
        v = null;
      }
      if (!v) {
        if (!models) return;
        v = new ChampView(root, c, id, models);
        v.setLite(curLite);
        v.setReducedMotion(curReducedMotion);
        champs.set(id, v);
      }

      // Local game-feel impulses: directional trauma + subtle FOV punch; zero hitstop on taking damage.
      if (id === myId) {
        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);

        if (localLastSeq >= 0 && c.action_seq !== localLastSeq && c.action === 'r' && !c.dead) {
          triggerGameFeel(ctx, 0.28, 36, fwdX, fwdZ, 1.15, 0.18);
        }
        localLastSeq = c.action_seq || 0;

        const kills = Number.isFinite(c.kills) ? c.kills : 0;
        if (localLastKills >= 0 && kills > localLastKills) {
          let kx = fwdX;
          let kz = fwdZ;
          const kt = lastLocalTargetId ? entity(lastLocalTargetId) : null;
          if (kt && Number.isFinite(kt.x) && Number.isFinite(kt.y)) {
            kx = kt.x - c.x;
            kz = kt.y - c.y;
          }
          triggerGameFeel(ctx, 0.36, 48, kx, kz, 1.25, 0.20);
        }
        localLastKills = kills;

        if (!localLastDead && c.dead) {
          let dx = 0;
          let dz = 0;
          const att = lastLocalAttackerId ? entity(lastLocalAttackerId) : null;
          if (att && Number.isFinite(att.x) && Number.isFinite(att.y)) {
            dx = c.x - att.x;
            dz = c.y - att.y;
          }
          triggerGameFeel(ctx, 0.42, 46, dx, dz, 1.1, 0.22);
        } else if (!c.dead && localLastHp > 0 && Number.isFinite(c.hp) && c.hp < localLastHp) {
          const dropFrac = (localLastHp - c.hp) / Math.max(1, c.maxHp || 500);
          if (dropFrac >= 0.18) {
            let dx = -fwdX;
            let dz = -fwdZ;
            const att = lastLocalAttackerId ? entity(lastLocalAttackerId) : null;
            if (att && Number.isFinite(att.x) && Number.isFinite(att.y)) {
              dx = c.x - att.x;
              dz = c.y - att.y;
            }
            // Keep directional trauma & subtle FOV pulse without freezing hitstop so escaping/Flashing stays instant!
            triggerGameFeel(ctx, 0.24, 0, dx, dz, 0.90, 0.16);
          }
        }
        localLastDead = !!c.dead;
        localLastHp = Number.isFinite(c.hp) ? c.hp : -1;
      }

      const usePred = !!(pred && id === myId && !c.dead && Number.isFinite(pred.x) && Number.isFinite(pred.y));
      const cx = usePred ? pred.x : c.x;
      const cy = usePred ? pred.y : c.y;
      const cwx = cx * S;
      const cwz = cy * S;
      const culled = hasCam && ((cwx - camX) * (cwx - camX) + (cwz - camZ) * (cwz - camZ) > champCullSq);
      v.setCulled(culled);
      const silRel = id === myId ? 'local' : (c.team === team ? 'ally' : 'enemy');
      const isTargeted = !!(me && me.targetId && me.targetId === id);
      v.setSilhouetteRole(silRel, isTargeted, cb);
      v.update(c, animDt, srvNow, usePred ? cx : undefined, usePred ? cy : undefined);
      const visible = !culled && !(isStealthed(c) && c.team !== team);
      v.root.visible = visible && !(hideLocal && id === myId) && !hideActor?.(id);

      if (!c.dead && visible) {
        const hpFrac = c.maxHp > 0 ? c.hp / c.maxHp : 0;
        const lagFrac = stepHpLag(id, hpFrac, rawDt);
        if (!hideChampBars) {
          _hpOpts.shield = c.shield || 0;
          _hpOpts.maxHp = c.maxHp || 0;
          _hpOpts.lag = lagFrac;
          hp.add(
            cwx,
            1.5,
            cwz,
            0.95,
            0.11,
            hpFrac,
            id === myId ? _cols.me : c.team === team ? _cols.ally : _cols.foe,
            _hpOpts,
          );
          if (showIcons) icons.add(c.champ, cwx, 1.9, cwz);
        }
      } else if (c.dead) {
        hpLag.set(id, 0);
      }
    });
    for (const [id, v] of champs) {
      if (!seen.has(id)) v.root.visible = false;
    }

    // Minions, bestiary bugs, jungle camps, epics, pets, wards, dummies
    seenU.clear();
    each(st.units, (u, key) => {
      const id = u.id || key;
      if (u.alive === false) {
        const prevMs = minions.get(id);
        if (prevMs && prevMs.wasAlive && !prevMs.culled && prevMs.batchKey) {
          spawnDyingUnit(prevMs);
        }
        if (prevMs) {
          minions.delete(id);
          lunges.delete(id);
          hpLag.delete(id);
        }
        return;
      }
      seenU.add(id);
      let ms = minions.get(id);
      if (!ms) {
        const initYaw = u.kind === 'herald' ? 0.78 : (u.team === 'blue' ? 2.4 : -0.7);
        ms = {
          x: u.x,
          y: u.y,
          yaw: initYaw,
          ph: Math.random() * 6,
          hitSeq: u.hit_seq,
          recentHit: 0,
          wasAlive: true,
          culled: false,
          batchKey: '',
          scale: 1,
          col: 0xffffff,
          lastHpFrac: 1,
        };
        minions.set(id, ms);
      }
      ms.wasAlive = true;
      ms.lastHpFrac = u.maxHp > 0 ? u.hp / u.maxHp : 1;
      if (ms.recentHit > 0) ms.recentHit = Math.max(0, ms.recentHit - rawDt);
      if (u.hit_seq !== undefined && ms.hitSeq !== undefined && u.hit_seq !== ms.hitSeq) {
        flashes.set(id, 0.14);
        ms.recentHit = 0.5;
      }
      ms.hitSeq = u.hit_seq;

      // Distance-cull off-screen minions, camps & wards before animation/batching
      const rawWx = u.x * S;
      const rawWz = u.y * S;
      if (hasCam && ((rawWx - camX) * (rawWx - camX) + (rawWz - camZ) * (rawWz - camZ) > unitCullSq)) {
        ms.x = u.x;
        ms.y = u.y;
        ms.culled = true;
        return;
      }
      ms.culled = false;

      const dx = u.x - ms.x;
      const dy = u.y - ms.y;
      const d = Math.hypot(dx, dy);
      ms.x += dx * Math.min(1, rawDt * 18);
      ms.y += dy * Math.min(1, rawDt * 18);
      const isSiegeBot = u.kind === 'siege_bot';
      if (d > (isSiegeBot ? 0.35 : 0.6)) {
        const want = Math.atan2(dx, dy);
        let df = want - ms.yaw;
        df = Math.atan2(Math.sin(df), Math.cos(df));
        ms.yaw += df * Math.min(1, rawDt * (isSiegeBot ? 14 : 10));
      }
      const moving = d / Math.max(rawDt, 1e-3) > 30;
      ms.ph += animDt * (moving ? 12 : 2);
      let lg = lunges.get(id) || 0;
      if (lg > 0) {
        lg = Math.max(0, lg - animDt);
        if (lg <= 0) lunges.delete(id);
        else lunges.set(id, lg);
      }
      const f = Math.max(0, flashes.get(id) || 0);
      if (f > 0) {
        const nextF = f - animDt;
        if (nextF <= 0) flashes.delete(id);
        else flashes.set(id, nextF);
      }
      const fl = f / 0.14;
      const lgP = lg > 0 ? Math.sin((lg / 0.18) * Math.PI) : 0;
      const bob = moving ? Math.abs(Math.sin(ms.ph)) * 0.06 : Math.sin(ms.ph) * 0.01;
      const walkSway = moving ? Math.sin(ms.ph) : 0;

      // CC knockup Y-lift & stun wobble on non-champion units
      const uBuffs = u.buffs || '';
      const isAirborne = (u.airUntil || 0) > srvNow
        || (!!uBuffs && (hasBuffTag(uBuffs, 'cc:air') || uBuffs.includes('cc:airborne') || uBuffs.includes('cc:knockup')));
      const isStunned = !isAirborne && (
        (u.stunnedUntil || 0) > srvNow
        || (u.suppressUntil || 0) > srvNow
        || (!!uBuffs && (uBuffs.includes('cc:stun') || uBuffs.includes('cc:suppress')))
      );

      let ccY = 0;
      let ccPitch = 0;
      let ccRoll = 0;
      let ccScaleY = 1;
      if (isAirborne) {
        ccY = 0.42 + Math.sin(fxAnimT * 8.0 + ms.ph) * 0.08;
        ccPitch = 0.42;
        ccRoll = Math.sin(fxAnimT * 10.0 + ms.ph) * 0.34;
      } else if (isStunned) {
        ccPitch = 0.14;
        ccRoll = Math.sin(fxAnimT * 22.0 + ms.ph) * 0.16;
        ccScaleY = 0.92;
      }

      const isRangedUnit = u.kind === 'ranged' || u.kind === 'siege';
      const lungeD = lgP * (isRangedUnit ? -0.10 : 0.20);
      const px = ms.x * S + Math.sin(ms.yaw) * lungeD;
      const pz = ms.y * S + Math.cos(ms.yaw) * lungeD;
      // Relative + colorblind-aware unit team tint
      const col = u.team === team ? pal.allyUnit : u.team === 'neutral' ? 0xb18cff : pal.enemy;

      let top = 1.2;
      let w = 0.55;
      let batchKey = '';
      let baseScale = 1;
      let unitCol = col;
      let py = bob;
      let pitch = 0;
      let roll = 0;
      let sxMul = 1;
      let syMul = 1;
      let szMul = 1;

      const bestiaryKey = BESTIARY_BATCH[u.bugType || u.kind];
      if (bestiaryKey && b[bestiaryKey]) {
        batchKey = bestiaryKey;
        baseScale = Number.isFinite(u.scale) ? u.scale : 1.25;
        unitCol = 0xffffff;
        pitch = lgP * 0.28 + (moving ? 0.07 : 0);
        roll = walkSway * 0.09;
        syMul = 1 - 0.10 * lgP;
        szMul = 1 + 0.14 * lgP;
        top = 1.15 * baseScale;
        w = 0.55 * baseScale;
      } else if (u.kind === 'melee') {
        batchKey = 'melee';
        baseScale = 1.25;
        pitch = lgP * 0.28 + (moving ? 0.08 : 0);
        roll = walkSway * 0.08;
        sxMul = 1 + 0.05 * lgP;
        syMul = 1 - 0.10 * lgP;
        szMul = 1 + 0.14 * lgP;
      } else if (u.kind === 'ranged') {
        batchKey = 'ranged';
        baseScale = 1.25;
        pitch = -lgP * 0.22;
        roll = walkSway * 0.06;
        syMul = 1 - 0.08 * lgP;
        szMul = 1 - 0.10 * lgP;
      } else if (u.kind === 'pet') {
        const isDrone = !!(u.owner && st.champions && st.champions.get && st.champions.get(u.owner)?.champ === 'tester');
        if (isDrone) {
          batchKey = 'drone';
          baseScale = 1.2;
          unitCol = 0xffd28a;
          py = 0.25 + Math.sin(ms.ph * 3) * 0.04;
          pitch = (moving ? 0.14 : 0) - lgP * 0.22;
          roll = walkSway * 0.12;
          top = 1.0;
          w = 0.4;
        } else {
          batchKey = 'duck';
          baseScale = 1.3;
          unitCol = 0xffffff;
          py = bob * 1.5;
          pitch = lgP * 0.22;
          roll = walkSway * 0.12;
          top = 0.7;
          w = 0.3;
        }
      } else if (u.kind === 'ward') {
        batchKey = 'ward';
        baseScale = 1.2;
        py = 0;
        top = 0.9;
        w = 0.3;
      } else if (u.kind === 'dummy') {
        batchKey = 'dummy';
        baseScale = 1.4;
        unitCol = 0xffffff;
        py = 0;
        ms.yaw = 0.4;
        pitch = fl > 0 ? Math.sin(fl * 22.0) * fl * 0.18 : 0;
        top = 1.8;
        w = 0.6;
      } else if (u.kind === 'siege') {
        batchKey = 'siege';
        baseScale = 1.2;
        py = bob * 0.3;
        pitch = -lgP * 0.20;
        syMul = 1 - 0.08 * lgP;
        szMul = 1 - 0.08 * lgP;
        top = 0.9;
        w = 0.7;
      } else if (u.kind === 'super') {
        batchKey = 'superMinion';
        baseScale = 1.42;
        py = bob * 0.25;
        pitch = lgP * 0.30 + (moving ? 0.06 : 0);
        roll = walkSway * 0.06;
        sxMul = 1 + 0.08 * lgP;
        syMul = 1 - 0.11 * lgP;
        szMul = 1 + 0.12 * lgP;
        top = 1.55;
        w = 0.92;
      } else if (u.kind === 'siege_bot') {
        batchKey = 'siege_bot';
        baseScale = SIEGE_BOT_SCALE;
        py = bob * 0.25;
        pitch = lgP * 0.32 + (moving ? 0.06 : 0);
        sxMul = 1 + 0.08 * lgP;
        syMul = 1 - 0.12 * lgP;
        szMul = 1 + 0.10 * lgP;
        top = 1.35 * baseScale;
        w = 1.05;
      } else if (CAMP_BATCH[u.kind]) {
        batchKey = CAMP_BATCH[u.kind];
        baseScale = CAMP_SCALE[u.kind];
        unitCol = 0xe6e6e6;
        if (u.kind === 'small') {
          py = 0.12 + Math.sin(ms.ph * 3) * 0.04;
          pitch = (moving ? 0.16 : 0) - lgP * 0.24;
          roll = walkSway * 0.14;
        } else if (u.kind === 'herald') {
          py = bob * 0.25;
          pitch = lgP * 0.34;
          sxMul = 1 + 0.10 * lgP;
          syMul = 1 - 0.12 * lgP;
        } else if (u.kind === 'deadline' || u.kind === 'golden') {
          py = bob * 0.6;
          pitch = lgP * 0.36;
          roll = walkSway * 0.07;
          sxMul = 1 + 0.12 * lgP;
          syMul = 1 - 0.14 * lgP;
          szMul = 1 + 0.10 * lgP;
        } else {
          py = bob * 0.6;
          pitch = lgP * 0.30;
          roll = walkSway * 0.07;
          sxMul = 1 + 0.08 * lgP;
          syMul = 1 - 0.10 * lgP;
        }
        top = (u.kind === 'herald' ? 1.28 : 1.1) * baseScale;
        w = u.kind === 'herald' ? 1.3 : 0.5 * baseScale + 0.2;
      } else if (u.kind === 'obj') {
        top = 0.9;
        w = 0.4; // Kit objects are rendered by fx/objects.js; HP bar only.
      } else if (u.team === 'neutral') {
        batchKey = 'monster';
        baseScale = u.maxHp > 3000 ? 2.4 : 1.7;
        unitCol = 0xff5ad8;
        py = bob * 0.6;
        pitch = lgP * 0.30;
        roll = walkSway * 0.08;
        sxMul = 1 + 0.08 * lgP;
        syMul = 1 - 0.10 * lgP;
        top = 0.95 * baseScale + 0.1;
        w = 0.5 * baseScale + 0.2;
      } else {
        batchKey = 'misc';
        baseScale = 1;
        py = bob * 0.3;
        pitch = lgP * 0.20;
        top = 0.75;
        w = 0.4;
      }

      ms.batchKey = batchKey;
      ms.scale = baseScale;
      ms.col = unitCol;

      if (batchKey && b[batchKey]) {
        b[batchKey].add(
          px,
          py + ccY,
          pz,
          ms.yaw,
          baseScale * sxMul,
          baseScale * syMul * ccScaleY,
          baseScale * szMul,
          unitCol,
          fl,
          pitch + ccPitch,
          roll + ccRoll,
        );
      }

      const unitNearCam = !hasCam || ((px - camX) * (px - camX) + (pz - camZ) * (pz - camZ) <= UNIT_UI_CULL_SQ);
      if (unitNearCam && (u.hp < u.maxHp || u.team === 'neutral' || u.kind === 'siege_bot' || u.kind === 'super') && !hideChampBars) {
        const uFrac = u.maxHp > 0 ? u.hp / u.maxHp : 0;
        const isEpic = u.kind === 'deadline' || u.kind === 'golden' || u.kind === 'herald';
        const isBoss = isEpic || u.kind === 'siege_bot' || u.kind === 'super' || u.kind === 'big';
        if (isBoss) {
          _hpOpts.shield = u.shield || 0;
          _hpOpts.maxHp = u.maxHp || 0;
          _hpOpts.lag = stepHpLag(id, uFrac, rawDt);
        }
        const barH = isEpic ? 0.11 : (u.kind === 'siege_bot' || u.kind === 'super') ? 0.095 : 0.07;
        hp.add(
          px,
          top + ccY,
          pz,
          w,
          barH,
          uFrac,
          u.team === team ? _cols.ally : u.team === 'neutral' ? _cols.neutral : _cols.foe,
          isBoss ? _hpOpts : null,
        );
      }
    });
    for (const [id, ms] of minions) {
      if (!seenU.has(id)) {
        if (ms && ms.wasAlive && !ms.culled && ms.batchKey && (ms.lastHpFrac <= 0.35 || ms.recentHit > 0)) {
          spawnDyingUnit(ms);
        }
        minions.delete(id);
        lunges.delete(id);
        hpLag.delete(id);
      }
    }

    // Step 0.35s dying unit tip/sink animation pool (zero allocations)
    for (let i = 0; i < DYING_POOL_MAX; i++) {
      const d = dyingPool[i];
      if (!d.active) continue;
      d.t += animDt;
      if (d.t >= DYING_DUR) {
        d.active = false;
        continue;
      }
      const batch = b[d.batchKey];
      if (!batch) { d.active = false; continue; }
      const p = d.t / DYING_DUR;
      const tipEase = 1 - (1 - p) * (1 - p);
      const roll = d.side * tipEase * 1.45;
      const pitch = p * 0.35;
      const sinkY = p > 0.35 ? -((p - 0.35) / 0.65) * 0.55 * d.scale : 0;
      const sc = d.scale * (1 - 0.35 * p * p);
      _deadCol.setHex(d.col).multiplyScalar(1 - 0.55 * p);
      const deathFlash = p < 0.18 ? (1 - p / 0.18) * 0.65 : 0;
      batch.add(d.wx, sinkY, d.wz, d.yaw, sc, sc, sc, _deadCol, deathFlash, pitch, roll);
    }

    // Server-rack towers, Deploy Gate Inhibitors, Production Core Nexus, progressive damage states, and VFX-root overlays.
    _structOpts.lite = curLite;
    _structOpts.camX = camX;
    _structOpts.camZ = camZ;
    _structOpts.hasCam = hasCam;
    _structOpts.hideBars = hideChampBars;
    _structOpts.srvNow = srvNow;
    _structOpts.colorblind = cb;
    _structOpts.pred = pred;
    _structOpts.myId = myId;
    syncStructures(st, b, hp, flashes, animDt, t, team, _cols, overlayRoot, _structOpts);

    if (hoverId) {
      const he = entity(hoverId);
      if (!he || he.dead || he.alive === false || (isStealthed(he) && he.team !== team)) {
        setHover(null);
      } else {
        const cv = champs.get(hoverId);
        if (cv) cv.setHover(hoverRel);
        const hx = pred && hoverId === myId && !he.dead ? pred.x : he.x;
        const hy = pred && hoverId === myId && !he.dead ? pred.y : he.y;
        hoverRing.material.color.setHex(hoverHexFor(hoverRel, pal));
        hoverRing.position.set(hx * S, 0.05, hy * S);
        hoverRing.scale.setScalar(hoverScale * (1 + Math.sin(t * 8) * 0.06));
        hoverRing.visible = true;
      }
    }

    for (let i = 0; i < batchList.length; i++) batchList[i].end();
    hp.end();
    icons.end();
  }

  function preparePickRay(simX, simY) {
    const gx = simX * S;
    const gz = simY * S;
    _pickRay.gx = gx;
    _pickRay.gz = gz;
    const cam = lastThreeCam || (camera && camera.isCamera ? camera : (camera && camera.camera && camera.camera.isCamera ? camera.camera : null));
    if (cam && cam.position && cam.position.y > 0.5) {
      const ox = cam.position.x;
      const oy = cam.position.y;
      const oz = cam.position.z;
      const dx = gx - ox;
      const dy = -oy;
      const dz = gz - oz;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-4) {
        const uy = dy / len;
        _pickRay.valid = true;
        _pickRay.ox = ox;
        _pickRay.oy = oy;
        _pickRay.oz = oz;
        _pickRay.ux = dx / len;
        _pickRay.uy = uy;
        _pickRay.uz = dz / len;
        _pickRay.invDenom = 1 / Math.max(0.05, 1 - uy * uy);
        return _pickRay;
      }
    }
    _pickRay.valid = false;
    return _pickRay;
  }

  function testVerticalCapsule(ray, exWorld, ezWorld, y0, height, radWorld) {
    if (!ray.valid) {
      const d2 = Math.hypot(exWorld - ray.gx, ezWorld - ray.gz);
      if (d2 >= radWorld) return false;
      _pickHit.dist = d2;
      _pickHit.t = 0;
      return true;
    }
    const w0x = exWorld - ray.ox;
    const w0y = y0 - ray.oy;
    const w0z = ezWorld - ray.oz;
    const d = ray.ux * w0x + ray.uy * w0y + ray.uz * w0z;
    let s = (ray.uy * d - w0y) * ray.invDenom;
    if (s < 0) s = 0;
    else if (s > height) s = height;
    const t = Math.max(0, d + ray.uy * s);
    const ddx = t * ray.ux - w0x;
    const ddy = t * ray.uy - (w0y + s);
    const ddz = t * ray.uz - w0z;
    const dist3D = Math.hypot(ddx, ddy, ddz);
    if (dist3D >= radWorld) return false;
    _pickHit.dist = dist3D;
    _pickHit.t = t;
    return true;
  }

  /** Nearest attackable enemy champion / unit / structure via 3D vertical capsule picking (enemy champs take priority over overlapping minions). */
  function pick(x, y) {
    const st = source.state();
    if (!st) return null;
    const team = myTeam(st);
    const ray = preparePickRay(x, y);

    // 1. Enemy champions ALWAYS win over overlapping minions when their 3D capsule is clicked
    let bestChamp = null;
    let bestChampScore = 1e9;
    each(st.champions, (c, k) => {
      if (c.team === team || c.dead || isStealthed(c)) return;
      const id = c.id || k;
      const cv = champs.get(id);
      const ex = (cv && Number.isFinite(cv.px) ? cv.px : c.x) * S;
      const ez = (cv && Number.isFinite(cv.py) ? cv.py : c.y) * S;
      if (!testVerticalCapsule(ray, ex, ez, 0.08, 1.45, 0.84)) return;
      const score = _pickHit.dist + _pickHit.t * 0.008;
      if (score < bestChampScore) {
        bestChampScore = score;
        bestChamp = id;
      }
    });
    if (bestChamp) return bestChamp;

    // 2. Enemy units (epics/bosses/minions) & tall structures (~3.8u towers, ~4.6u Production Core)
    let best = null;
    let bestScore = 1e9;
    each(st.units, (u, k) => {
      if (u.team === team || u.alive === false || u.kind === 'pet' || u.invulnerable) return;
      const id = u.id || k;
      const ms = minions.get(id);
      const ex = (ms && Number.isFinite(ms.x) ? ms.x : u.x) * S;
      const ez = (ms && Number.isFinite(ms.y) ? ms.y : u.y) * S;
      const spec = unitCapsuleSpec(u);
      if (!testVerticalCapsule(ray, ex, ez, spec.y0, spec.h, spec.r)) return;
      const score = (_pickHit.dist / spec.r) + _pickHit.t * 0.012;
      if (score < bestScore) {
        bestScore = score;
        best = id;
      }
    });
    each(st.structures, (s, k) => {
      if (s.team === team || s.alive === false) return;
      const id = s.id || k;
      const spec = structCapsuleSpec(s);
      if (!testVerticalCapsule(ray, s.x * S, s.y * S, spec.y0, spec.h, spec.r)) return;
      const score = (_pickHit.dist / spec.r) + _pickHit.t * 0.012;
      if (score < bestScore) {
        bestScore = score;
        best = id;
      }
    });
    return best;
  }

  /** Nearest alive visible champion / unit / structure (any team) via 3D vertical capsule picking -> {id, rel, kind, x, y, r} | null. */
  function pickAny(x, y) {
    const st = source.state();
    if (!st) return null;
    const team = myTeam(st);
    const ray = preparePickRay(x, y);
    const relOf = (e) => (e.team === team ? 'ally' : e.team === 'neutral' ? 'neutral' : 'enemy');

    let bestEnemyChamp = null;
    let bestEnemyChampScore = 1e9;
    let bestAllyChamp = null;
    let bestAllyChampScore = 1e9;
    each(st.champions, (c, k) => {
      if (c.dead || (isStealthed(c) && c.team !== team)) return;
      const id = c.id || k;
      const cv = champs.get(id);
      const px = cv && Number.isFinite(cv.px) ? cv.px : c.x;
      const py = cv && Number.isFinite(cv.py) ? cv.py : c.y;
      if (!testVerticalCapsule(ray, px * S, py * S, 0.08, 1.45, 0.84)) return;
      const score = _pickHit.dist + _pickHit.t * 0.008;
      const rel = relOf(c);
      if (rel === 'enemy') {
        if (score < bestEnemyChampScore) {
          bestEnemyChampScore = score;
          bestEnemyChamp = { id, rel, kind: 'champ', x: px, y: py, r: 90 };
        }
      } else if (score < bestAllyChampScore) {
        bestAllyChampScore = score;
        bestAllyChamp = { id, rel, kind: 'champ', x: px, y: py, r: 90 };
      }
    });
    if (bestEnemyChamp) return bestEnemyChamp;
    if (bestAllyChamp) return bestAllyChamp;

    let best = null;
    let bestScore = 1e9;
    each(st.units, (u, k) => {
      if (u.alive === false || u.kind === 'pet') return;
      const id = u.id || k;
      const ms = minions.get(id);
      const px = ms && Number.isFinite(ms.x) ? ms.x : u.x;
      const py = ms && Number.isFinite(ms.y) ? ms.y : u.y;
      const spec = unitCapsuleSpec(u);
      if (!testVerticalCapsule(ray, px * S, py * S, spec.y0, spec.h, spec.r)) return;
      const score = (_pickHit.dist / spec.r) + _pickHit.t * 0.012;
      if (score < bestScore) {
        bestScore = score;
        best = { id, rel: relOf(u), kind: u.kind || 'unit', x: px, y: py, r: Math.round(spec.r / S) };
      }
    });
    each(st.structures, (s, k) => {
      if (s.alive === false) return;
      const id = s.id || k;
      const spec = structCapsuleSpec(s);
      if (!testVerticalCapsule(ray, s.x * S, s.y * S, spec.y0, spec.h, spec.r)) return;
      const score = (_pickHit.dist / spec.r) + _pickHit.t * 0.012;
      if (score < bestScore) {
        bestScore = score;
        const kind = s.kind === 'core' ? 'core' : s.kind === 'inhibitor' ? 'inhibitor' : 'tower';
        best = { id, rel: relOf(s), kind, x: s.x, y: s.y, r: Math.round(spec.r / S) };
      }
    });
    return best;
  }

  function attack(attackerId, targetId) {
    const st = source && source.state ? source.state() : null;
    const t = entity(targetId);
    if (source && targetId === source.localId) {
      lastLocalAttackerId = attackerId;
    } else if (source && attackerId === source.localId) {
      lastLocalTargetId = targetId;
    }
    if (champs.has(attackerId)) {
      const a = st && st.champions && st.champions.get ? st.champions.get(attackerId) : null;
      champs.get(attackerId).attack(t?.x, t?.y, a?.as);
    } else if (minions.has(attackerId)) {
      const ms = minions.get(attackerId);
      if (t) ms.yaw = Math.atan2(t.x - ms.x, t.y - ms.y);
      lunge(attackerId);
    } else if (st && st.structures && st.structures.get && st.structures.get(attackerId)) {
      const isChampTgt = !!(st.champions && st.champions.get && st.champions.get(targetId));
      triggerStructureShot(attackerId, targetId, isChampTgt);
    }
  }

  function resolveEntityFallbackYaw(entityId, e) {
    const ms = minions.get(entityId);
    if (ms && Number.isFinite(ms.yaw)) return ms.yaw;
    if (Number.isFinite(e.yaw)) return e.yaw;
    if (Number.isFinite(e.facing)) return e.facing;
    return e.team === 'blue' ? -0.7 : 2.4;
  }

  function getSocketWorldPos(entityId, socketName, outVec3) {
    if (!outVec3 || entityId == null) return false;
    const v = champs.get(entityId);
    if (v) return v.getSocketWorldPos(socketName, outVec3);
    const e = entity(entityId);
    if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return false;
    const key = socketName || 'chest';
    const yaw = resolveEntityFallbackYaw(entityId, e);
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const h = SOCKET_HEIGHT[key] !== undefined ? SOCKET_HEIGHT[key] : SOCKET_HEIGHT.chest;
    const fwd = SOCKET_FWD[key] || 0;
    const right = SOCKET_RIGHT[key] || 0;
    outVec3.set(
      e.x * S + sinY * fwd - cosY * right,
      h,
      e.y * S + cosY * fwd + sinY * right
    );
    return true;
  }

  function getSocketBasis(entityId, socketName, outPos, outDir) {
    if (entityId == null) return false;
    const v = champs.get(entityId);
    if (v) return v.getSocketBasis(socketName, outPos, outDir);
    const e = entity(entityId);
    if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return false;
    const yaw = resolveEntityFallbackYaw(entityId, e);
    if (outPos) {
      const key = socketName || 'chest';
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const h = SOCKET_HEIGHT[key] !== undefined ? SOCKET_HEIGHT[key] : SOCKET_HEIGHT.chest;
      const fwd = SOCKET_FWD[key] || 0;
      const right = SOCKET_RIGHT[key] || 0;
      outPos.set(
        e.x * S + sinY * fwd - cosY * right,
        h,
        e.y * S + cosY * fwd + sinY * right
      );
    }
    if (outDir) {
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);
      const len = Math.hypot(dx, dz);
      if (len > 1e-5) outDir.set(dx / len, 0, dz / len);
      else outDir.set(0, 0, 1);
    }
    return true;
  }

  function pulseRim(entityId, colorHex, intensity, durationSec) {
    const v = champs.get(entityId);
    if (v) v.pulseRim(colorHex, intensity, durationSec);
  }

  function triggerCastRecoil(entityId, slot, strength) {
    const v = champs.get(entityId);
    if (v) v.triggerCastRecoil(slot, strength);
  }

  function triggerCast(entityId, slot, kind, dur) {
    const v = champs.get(entityId);
    if (v) v.triggerCast(slot, kind, dur);
  }

  return {
    ready,
    sync,
    preloadChampions,
    pick,
    pickAny,
    setHover,
    setQuality,
    setReducedMotion,
    attack,
    getSocketWorldPos,
    getSocketBasis,
    pulseRim,
    triggerCastRecoil,
    triggerCast,
    flash(id) {
      const v = champs.get(id);
      if (v) v.flash();
      else {
        flashes.set(id, 0.14);
        const ms = minions.get(id);
        if (ms) ms.recentHit = 0.5;
      }
    },
    lunge,
    entity,
    dispose() {
      disposed = true;
      preloadedChamps.clear();
      for (const v of champs.values()) v.dispose();
      champs.clear();
      minions.clear();
      hpLag.clear();
      for (let i = 0; i < DYING_POOL_MAX; i++) dyingPool[i].active = false;
      hoverRing.geometry.dispose();
      hoverRing.material.dispose();
      if (hoverRing.parent) hoverRing.parent.remove(hoverRing);
      disposeStructures(overlayRoot);
      for (let i = 0; i < batchList.length; i++) batchList[i].dispose();
      hp.dispose();
      icons.dispose();
      disposeTree(root);
    },
  };
}

export default createUnits;

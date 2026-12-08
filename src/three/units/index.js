// units/index.js - Champions (36 sculpted ProcRig profiles), minions/bestiary/camps, server-rack towers,
// Production Core Nexus, segmented MOBA HP bars, and vector crest billboards from source.state().
// Contract (Renderer.js):
//   createUnits({THREE,scene,vfxRootGroup,source,mode,quality,camera,clock})
//     -> {ready, sync(state,dtSec,tSec,pred,ctx), pick, pickAny, setHover, setQuality, setReducedMotion,
//         attack, getSocketWorldPos, getSocketBasis, pulseRim, triggerCastRecoil, triggerCast,
//         flash, lunge, entity, dispose}
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { S, TEAM_COL, disposeTree } from '../world/ground.js';
import { makeBatches } from './instanced.js';
import { FX } from './geo.js';
import { HpBars } from './hpbars.js';
import { syncStructures, setStructuresLite, disposeStructures } from './structures.js';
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

const COLS = { ally: 0x5fe36a, foe: 0xff4f5f, me: 0x39e8ff, neutral: 0xffd23f };
const each = (m, fn) => { if (m && m.forEach) m.forEach(fn); };

const HOVER_COL = { enemy: 0xff4a4a, ally: 0x5fe36a, neutral: 0xffd23f };
const HOVER_R = { champ: 0.62, core: 1.45, inhibitor: 0.92, tower: 1.0, deadline: 1.3, golden: 0.9, herald: 1.15, siege_bot: 1.0, super: 0.78 };
const CHAMP_CULL_LITE_SQ = 20 * 20;
const CHAMP_CULL_STD_SQ = 28 * 28;
const UNIT_UI_CULL_SQ = 24 * 24;
const STRUCTURE_SHADOW_KEYS = new Set(['tBody', 'tCrystal', 'iBody', 'iCrystal', 'cBody', 'cCrystal', 'rubble']);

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
  const _structOpts = { lite: false, camX: 0, camZ: 0, hasCam: false };
  const _camFocus = { x: 0, z: 0, valid: false };

  let curLite = !!(quality && (quality.lite || quality.lodMode === 'low'));
  let curMed = !curLite && !!(quality && (quality.lodMode === 'med' || quality.shadow === 'low'));
  let curShadows = !(quality && quality.shadow === 'off');
  let curReducedMotion = !!(quality && quality.reducedMotion);
  let disposed = false;
  let hoverId = null;
  let hoverRel = '';
  let hoverScale = 0.62;

  // Local player telemetry for optional trauma/hitstop kinesthetics on heavy hits, kills, and ultimates.
  let localLastHp = -1;
  let localLastDead = false;
  let localLastKills = -1;
  let localLastSeq = -1;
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

  function triggerGameFeel(ctx, traumaAmt, hitstopMs) {
    if (curReducedMotion) return;
    const cam = resolveCameraCtrl(ctx);
    if (cam && traumaAmt > 0 && typeof cam.addTrauma === 'function') {
      cam.addTrauma(traumaAmt);
    }
    const clk = resolveClockCtrl(ctx);
    if (clk && hitstopMs > 0 && typeof clk.triggerHitstop === 'function') {
      clk.triggerHitstop(hitstopMs);
    }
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
      const cv = champs.get(hoverId);
      if (cv) cv.setHover(hoverRel);
      hoverRing.material.color.setHex(HOVER_COL[hoverRel] || HOVER_COL.enemy);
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

    resolveCameraFocus(ctx, me, pred, _camFocus);
    const hasCam = _camFocus.valid;
    const camX = _camFocus.x;
    const camZ = _camFocus.z;
    const champCullSq = curLite ? CHAMP_CULL_LITE_SQ : CHAMP_CULL_STD_SQ;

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

      // Optional local game-feel impulses on ultimate casts, kills, deaths, and heavy hits.
      if (id === myId) {
        if (localLastSeq >= 0 && c.action_seq !== localLastSeq && c.action === 'r' && !c.dead) {
          triggerGameFeel(ctx, 0.26, 38);
        }
        localLastSeq = c.action_seq || 0;

        const kills = Number.isFinite(c.kills) ? c.kills : 0;
        if (localLastKills >= 0 && kills > localLastKills) {
          triggerGameFeel(ctx, 0.38, 52);
        }
        localLastKills = kills;

        if (!localLastDead && c.dead) {
          triggerGameFeel(ctx, 0.44, 58);
        } else if (!c.dead && localLastHp > 0 && Number.isFinite(c.hp) && c.hp < localLastHp) {
          const dropFrac = (localLastHp - c.hp) / Math.max(1, c.maxHp || 500);
          if (dropFrac >= 0.18) triggerGameFeel(ctx, 0.22, 35);
        }
        localLastDead = !!c.dead;
        localLastHp = Number.isFinite(c.hp) ? c.hp : -1;
      }

      const pc = pred && id === myId && !c.dead ? Object.assign(Object.create(c), { x: pred.x, y: pred.y }) : c;
      const cwx = pc.x * S;
      const cwz = pc.y * S;
      const culled = hasCam && ((cwx - camX) * (cwx - camX) + (cwz - camZ) * (cwz - camZ) > champCullSq);
      v.setCulled(culled);
      const silRel = id === myId ? 'local' : (c.team === team ? 'ally' : 'enemy');
      const isTargeted = !!(me && me.targetId && me.targetId === id);
      v.setSilhouetteRole(silRel, isTargeted);
      v.update(pc, animDt, srvNow);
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
            id === myId ? COLS.me : c.team === team ? COLS.ally : COLS.foe,
            _hpOpts,
          );
        }
        if (showIcons) icons.add(c.champ, cwx, 1.9, cwz);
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
      if (u.alive === false) return;
      const id = u.id || key;
      seenU.add(id);
      let ms = minions.get(id);
      if (!ms) {
        const initYaw = u.kind === 'herald' ? 0.78 : (u.team === 'blue' ? 2.4 : -0.7);
        ms = { x: u.x, y: u.y, yaw: initYaw, ph: Math.random() * 6 };
        minions.set(id, ms);
      }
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
        lg -= animDt;
        lunges.set(id, lg);
      }
      const bob = moving ? Math.abs(Math.sin(ms.ph)) * 0.06 : Math.sin(ms.ph) * 0.01;
      const f = Math.max(0, flashes.get(id) || 0);
      if (f > 0) flashes.set(id, f - animDt);
      const fl = f / 0.14;
      const lungeD = lg > 0 ? Math.sin((lg / 0.18) * Math.PI) * 0.2 : 0;
      const px = ms.x * S + Math.sin(ms.yaw) * lungeD;
      const pz = ms.y * S + Math.cos(ms.yaw) * lungeD;
      const col = u.team === 'blue' ? TEAM_COL.blue : u.team === 'red' ? TEAM_COL.red : 0xb18cff;
      let top = 1.2;
      let w = 0.55;

      const bestiaryKey = BESTIARY_BATCH[u.bugType || u.kind];
      if (bestiaryKey && b[bestiaryKey]) {
        const k = Number.isFinite(u.scale) ? u.scale : 1.25;
        b[bestiaryKey].add(px, bob, pz, ms.yaw, k, k, k, 0xffffff, fl);
        top = 1.15 * k;
        w = 0.55 * k;
      } else if (u.kind === 'melee' || u.kind === 'ranged') {
        b[u.kind].add(px, bob, pz, ms.yaw, 1.25, 1.25, 1.25, col, fl);
      } else if (u.kind === 'pet') {
        const isDrone = !!(u.owner && st.champions && st.champions.get && st.champions.get(u.owner)?.champ === 'tester');
        if (isDrone) {
          b.drone.add(px, 0.25 + Math.sin(ms.ph * 3) * 0.04, pz, ms.yaw, 1.2, 1.2, 1.2, 0xffd28a, fl);
          top = 1.0;
          w = 0.4;
        } else {
          b.duck.add(px, bob * 1.5, pz, ms.yaw, 1.3, 1.3, 1.3, 0xffffff, fl);
          top = 0.7;
          w = 0.3;
        }
      } else if (u.kind === 'ward') {
        b.ward.add(px, 0, pz, ms.yaw, 1.2, 1.2, 1.2, col, fl);
        top = 0.9;
        w = 0.3;
      } else if (u.kind === 'dummy') {
        b.dummy.add(px, 0, pz, 0.4, 1.4, 1.4, 1.4, 0xffffff, fl);
        top = 1.8;
        w = 0.6;
      } else if (u.kind === 'siege') {
        b.siege.add(px, bob * 0.3, pz, ms.yaw, 1.2, 1.2, 1.2, col, fl);
        top = 0.9;
        w = 0.7;
      } else if (u.kind === 'super') {
        b.superMinion.add(px, bob * 0.25, pz, ms.yaw, 1.42, 1.42, 1.42, col, fl);
        top = 1.55;
        w = 0.92;
      } else if (u.kind === 'siege_bot') {
        const k = SIEGE_BOT_SCALE;
        b.siege_bot.add(px, bob * 0.25, pz, ms.yaw, k, k, k, col, fl);
        top = 1.35 * k;
        w = 1.05;
      } else if (CAMP_BATCH[u.kind]) {
        const campKey = CAMP_BATCH[u.kind];
        const k = CAMP_SCALE[u.kind];
        const wob = u.kind === 'small'
          ? 0.12 + Math.sin(ms.ph * 3) * 0.04
          : u.kind === 'herald'
            ? bob * 0.25
            : bob * 0.6;
        b[campKey].add(px, wob, pz, ms.yaw, k, k, k, 0xe6e6e6, fl);
        top = (u.kind === 'herald' ? 1.28 : 1.1) * k;
        w = u.kind === 'herald' ? 1.3 : 0.5 * k + 0.2;
      } else if (u.kind === 'obj') {
        top = 0.9;
        w = 0.4; // Kit objects are rendered by fx/objects.js; HP bar only.
      } else if (u.team === 'neutral') {
        const k = u.maxHp > 3000 ? 2.4 : 1.7;
        b.monster.add(px, bob * 0.6, pz, ms.yaw, k, k, k, 0xff5ad8, fl);
        top = 0.95 * k + 0.1;
        w = 0.5 * k + 0.2;
      } else {
        b.misc.add(px, bob * 0.3, pz, ms.yaw, 1, 1, 1, col, fl);
        top = 0.75;
        w = 0.4;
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
          top,
          pz,
          w,
          barH,
          uFrac,
          u.team === team ? COLS.ally : u.team === 'neutral' ? COLS.neutral : COLS.foe,
          isBoss ? _hpOpts : null,
        );
      }
    });
    for (const id of minions.keys()) {
      if (!seenU.has(id)) {
        minions.delete(id);
        lunges.delete(id);
        hpLag.delete(id);
      }
    }

    // Server-rack towers, Deploy Gate Inhibitors, Production Core Nexus, progressive damage states, and VFX-root overlays.
    _structOpts.lite = curLite;
    _structOpts.camX = camX;
    _structOpts.camZ = camZ;
    _structOpts.hasCam = hasCam;
    _structOpts.hideBars = hideChampBars;
    _structOpts.srvNow = srvNow;
    syncStructures(st, b, hp, flashes, dt, t, team, COLS, overlayRoot, _structOpts);

    if (hoverId) {
      const he = entity(hoverId);
      if (!he || he.dead || he.alive === false || (isStealthed(he) && he.team !== team)) {
        setHover(null);
      } else {
        const cv = champs.get(hoverId);
        if (cv) cv.setHover(hoverRel);
        const hx = pred && hoverId === myId && !he.dead ? pred.x : he.x;
        const hy = pred && hoverId === myId && !he.dead ? pred.y : he.y;
        hoverRing.position.set(hx * S, 0.05, hy * S);
        hoverRing.scale.setScalar(hoverScale * (1 + Math.sin(t * 8) * 0.06));
        hoverRing.visible = true;
      }
    }

    for (let i = 0; i < batchList.length; i++) batchList[i].end();
    hp.end();
    icons.end();
  }

  /** Nearest attackable enemy champion / unit / structure around a sim-space point -> id | null. */
  function pick(x, y) {
    const st = source.state();
    if (!st) return null;
    const team = myTeam(st);
    let best = null;
    let bd = 1e9;
    const test = (e, key, r, ok) => {
      if (!ok) return;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < r && d < bd) { bd = d; best = e.id || key; }
    };
    each(st.champions, (c, k) => test(c, k, 90, c.team !== team && !c.dead && !isStealthed(c)));
    each(st.units, (u, k) => {
      const r = u.kind === 'deadline' || u.kind === 'golden' || u.kind === 'herald' ? 115 : u.kind === 'siege_bot' ? 95 : u.kind === 'super' ? 88 : 70;
      test(u, k, r, u.team !== team && u.alive !== false && u.kind !== 'pet' && !u.invulnerable);
    });
    each(st.structures, (s, k) => test(s, k, s.kind === 'core' ? 150 : s.kind === 'inhibitor' ? 105 : 110, s.team !== team && s.alive !== false));
    return best;
  }

  /** Nearest alive visible champion / unit / structure (any team) around a sim-space point -> {id, rel, kind, x, y, r} | null. */
  function pickAny(x, y) {
    const st = source.state();
    if (!st) return null;
    const team = myTeam(st);
    let best = null;
    let bd = 1e9;
    const relOf = (e) => (e.team === team ? 'ally' : e.team === 'neutral' ? 'neutral' : 'enemy');
    const test = (e, key, r, kind, ok) => {
      if (!ok) return;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < r && d < bd) { bd = d; best = { id: e.id || key, rel: relOf(e), kind, x: e.x, y: e.y, r }; }
    };
    each(st.champions, (c, k) => test(c, k, 90, 'champ', !c.dead && !(isStealthed(c) && c.team !== team)));
    each(st.units, (u, k) => {
      const r = u.kind === 'deadline' || u.kind === 'golden' || u.kind === 'herald' ? 115 : u.kind === 'siege_bot' ? 95 : u.kind === 'super' ? 88 : 70;
      test(u, k, r, u.kind || 'unit', u.alive !== false && u.kind !== 'pet');
    });
    each(st.structures, (s, k) => test(s, k, s.kind === 'core' ? 150 : s.kind === 'inhibitor' ? 105 : 110, s.kind === 'core' ? 'core' : s.kind === 'inhibitor' ? 'inhibitor' : 'tower', s.alive !== false));
    return best;
  }

  function attack(attackerId, targetId) {
    const t = entity(targetId);
    if (champs.has(attackerId)) {
      champs.get(attackerId).attack(t?.x, t?.y);
    } else if (minions.has(attackerId)) {
      const ms = minions.get(attackerId);
      if (t) ms.yaw = Math.atan2(t.x - ms.x, t.y - ms.y);
      lunge(attackerId);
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
    if (source && entityId === source.localId && slot === 'r') {
      triggerGameFeel(null, 0.26, 38);
    }
  }

  function triggerCast(entityId, slot, kind, dur) {
    const v = champs.get(entityId);
    if (v) v.triggerCast(slot, kind, dur);
    if (source && entityId === source.localId && slot === 'r') {
      triggerGameFeel(null, 0.26, 38);
    }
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
      else flashes.set(id, 0.14);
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

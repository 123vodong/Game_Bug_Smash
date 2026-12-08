// units/index.js - champions, minions/monsters, towers/cores and HP bars from source.state() (already fog-filtered:
// fog-hidden enemies are simply absent, their view is hidden). Contract (Renderer.js):
//   createUnits({THREE,scene,source,mode}) -> {sync(state,dtSec,tSec), pick(wx,wy)->id|null, dispose()}
// Extras: ready (Promise, champion GLBs loaded; minions/structures work immediately), flash(id), lunge(id), entity(id).
import * as THREE from 'three';
import { S, TEAM_COL, disposeTree } from '../world/ground.js';
import { makeBatches } from './instanced.js';
import { FX } from './geo.js';
import { HpBars } from './hpbars.js';
import { syncStructures } from './structures.js';
import { loadChampionModels, ChampView, SOCKET_HEIGHT, SOCKET_FWD, SOCKET_RIGHT } from './champions.js';
import { ChampIcons } from './icons.js';
import { loadSkillModels } from '../assets/skill-assets.js';

const COLS = { ally: 0x5fe36a, foe: 0xff4f5f, me: 0x39e8ff, neutral: 0xffd23f };
const each = (m, fn) => { if (m && m.forEach) m.forEach(fn); };

export function createUnits({ scene, vfxRootGroup, source, mode, models: initialModels, hideLocal = false, hideActor, showIcons = true } = {}) {
  const overlayRoot = vfxRootGroup || scene;
  const root = new THREE.Group(); root.name = 'units'; scene.add(root);
  const b = makeBatches(scene), hp = new HpBars(overlayRoot), icons = new ChampIcons(overlayRoot);
  const batchList = Object.values(b), seen = new Set(), seenU = new Set(); // reused every frame
  const champs = new Map(), minions = new Map(), flashes = new Map(), lunges = new Map();
  let models = initialModels || null, disposed = false, hoverId = null, hoverRel = '', hoverScale = 0.62;
  const hoverRing = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1.0, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xff4a4a, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
  );
  hoverRing.position.y = 0.05;
  hoverRing.renderOrder = 12;
  hoverRing.visible = false;
  overlayRoot.add(hoverRing);
  const bundle = initialModels ? Promise.resolve(initialModels) : Promise.all([
    loadChampionModels(),
    mode === 'team' ? loadSkillModels().catch(error => { console.warn('[units] skill art fallback', error); return null; }) : null
  ]).then(([base, skillModels]) => skillModels ? { ...base, presentation: skillModels } : base);
  const ready = bundle.then((m) => {
    if (!disposed) models = m;
  }).catch((e) => console.warn('[units] champion models failed', e));

  const myTeam = (st) => { const me = st.champions && st.champions.get && st.champions.get(source.localId); return me ? me.team : 'blue'; };
  const entity = (id) => { const st = source.state(); return st && ((st.champions && st.champions.get(id)) || (st.units && st.units.get(id)) || (st.structures && st.structures.get(id))); };
  const lunge = (id) => { lunges.set(id, 0.18); };
  const HOVER_COL = { enemy: 0xff4a4a, ally: 0x5fe36a, neutral: 0xffd23f };
  const HOVER_R = { champ: 0.62, core: 1.45, tower: 1.0, deadline: 1.3, golden: 0.9 };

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

  function sync(st, dt = 0.016, t = 0, pred = null) {
    if (disposed || !st) return;
    dt = Math.min(Math.max(dt, 0), 0.1);
    FX.uT.value = t;
    for (let i = 0; i < batchList.length; i++) batchList[i].begin();
    hp.begin(); icons.begin();
    const team = myTeam(st), myId = source.localId;
    // champions
    seen.clear();
    each(st.champions, (c, key) => {
      const id = c.id || key; seen.add(id);
      let v = champs.get(id);
      if (v && v.champ !== c.champ) { v.dispose(); champs.delete(id); v = null; } // sandbox SWAP CHAMP
      if (!v) { if (!models) return; v = new ChampView(root, c, id, models); champs.set(id, v); }
      const pc = pred && id === myId && !c.dead ? Object.assign(Object.create(c), { x: pred.x, y: pred.y }) : c; // online prediction for the local champion
      v.update(pc, dt);
      const visible = !(c.stealthed && c.team !== team);
      v.root.visible = visible && !(hideLocal && id === myId) && !hideActor?.(id);
      if (!c.dead && visible) {
        if (!window.__three?.hud?.hideChampBars) hp.add(pc.x * S, 1.5, pc.y * S, 0.95, 0.11, c.maxHp > 0 ? c.hp / c.maxHp : 0, id === myId ? COLS.me : c.team === team ? COLS.ally : COLS.foe);
        if (showIcons) icons.add(c.champ, pc.x * S, 1.9, pc.y * S);
      }
    });
    for (const [id, v] of champs) if (!seen.has(id)) v.root.visible = false; // fog-hidden / left
    // minions, monsters, misc units
    seenU.clear();
    each(st.units, (u, key) => {
      if (u.alive === false) return;
      const id = u.id || key; seenU.add(id);
      let ms = minions.get(id);
      if (!ms) { ms = { x: u.x, y: u.y, yaw: u.team === 'blue' ? 2.4 : -0.7, ph: Math.random() * 6 }; minions.set(id, ms); }
      const dx = u.x - ms.x, dy = u.y - ms.y, d = Math.hypot(dx, dy);
      ms.x += dx * Math.min(1, dt * 18); ms.y += dy * Math.min(1, dt * 18);
      if (d > 0.6) { const want = Math.atan2(dx, dy); let df = want - ms.yaw; df = Math.atan2(Math.sin(df), Math.cos(df)); ms.yaw += df * Math.min(1, dt * 10); }
      const moving = d / Math.max(dt, 1e-3) > 30; ms.ph += dt * (moving ? 12 : 2);
      let lg = lunges.get(id) || 0; if (lg > 0) { lg -= dt; lunges.set(id, lg); }
      const bob = moving ? Math.abs(Math.sin(ms.ph)) * 0.06 : Math.sin(ms.ph) * 0.01;
      const f = Math.max(0, flashes.get(id) || 0); if (f > 0) flashes.set(id, f - dt);
      const fl = f / 0.14, lungeD = lg > 0 ? Math.sin((lg / 0.18) * Math.PI) * 0.2 : 0;
      const px = ms.x * S + Math.sin(ms.yaw) * lungeD, pz = ms.y * S + Math.cos(ms.yaw) * lungeD;
      const col = u.team === 'blue' ? TEAM_COL.blue : u.team === 'red' ? TEAM_COL.red : 0xb18cff;
      let top = 1.2, w = 0.55;
      if (u.kind === 'melee' || u.kind === 'ranged') b[u.kind].add(px, bob, pz, ms.yaw, 1.25, 1.25, 1.25, col, fl);
      else if (u.kind === 'pet') {
        const isDrone = !!(u.owner && st.champions && st.champions.get && st.champions.get(u.owner)?.champ === 'tester');
        if (isDrone) { b.drone.add(px, 0.25 + Math.sin(ms.ph * 3) * 0.04, pz, ms.yaw, 1.2, 1.2, 1.2, 0xffd28a, fl); top = 1.0; w = 0.4; }
        else { b.duck.add(px, bob * 1.5, pz, ms.yaw, 1.3, 1.3, 1.3, 0xffffff, fl); top = 0.7; w = 0.3; }
      }
      else if (u.kind === 'ward') { b.ward.add(px, 0, pz, ms.yaw, 1.2, 1.2, 1.2, col, fl); top = 0.9; w = 0.3; } // CCTV eye
      else if (u.kind === 'dummy') { b.dummy.add(px, 0, pz, 0.4, 1.4, 1.4, 1.4, 0xffffff, fl); top = 1.8; w = 0.6; } // training dummy w/ bug sticker
      else if (u.kind === 'siege') { b.siege.add(px, bob * 0.3, pz, ms.yaw, 1.2, 1.2, 1.2, col, fl); top = 0.9; w = 0.7; }
      else if (u.kind === 'small' || u.kind === 'medium' || u.kind === 'big' || u.kind === 'golden' || u.kind === 'deadline') {
        // dev-themed camps (Coffee Drone / Shredder Bot / Legacy Mainframe / golden scarab / THE DEADLINE bomb-clock), see instanced.js campGeos
        const key = { small: 'drone', medium: 'shredder', big: 'mainframe', golden: 'scarab', deadline: 'clock' }[u.kind];
        const k = { small: 1.2, medium: 1.3, big: 1.5, golden: 1.8, deadline: 2.6 }[u.kind];
        const wob = u.kind === 'small' ? 0.12 + Math.sin(ms.ph * 3) * 0.04 : bob * 0.6;
        b[key].add(px, wob, pz, ms.yaw, k, k, k, 0xe6e6e6, fl); top = 1.1 * k; w = 0.5 * k + 0.2;
      } else if (u.kind === 'obj') { top = 0.9; w = 0.4; // kit objects (turret, barricade...) are drawn by fx/objects.js; only the bar here
      } else if (u.team === 'neutral' || u.kind === 'small' || u.kind === 'medium' || u.kind === 'big') {
        const k = { small: 0.8, medium: 1.1, big: 1.5 }[u.kind] || (u.maxHp > 3000 ? 2.4 : 1.7);
        const hue = { small: 0x7ed957, medium: 0xb18cff, big: 0xff9a4a }[u.kind] || 0xff5ad8;
        b.monster.add(px, bob * 0.6, pz, ms.yaw, k, k, k, hue, fl); top = 0.95 * k + 0.1; w = 0.5 * k + 0.2;
      } else { b.misc.add(px, bob * 0.3, pz, ms.yaw, 1, 1, 1, col, fl); top = 0.75; w = 0.4; }
      if ((u.hp < u.maxHp || u.team === 'neutral') && !window.__three?.hud?.hideChampBars) hp.add(px, top, pz, w, 0.07, u.maxHp > 0 ? u.hp / u.maxHp : 0, u.team === team ? COLS.ally : u.team === 'neutral' ? COLS.neutral : COLS.foe);
    });
    for (const id of minions.keys()) if (!seenU.has(id)) { minions.delete(id); lunges.delete(id); }
    syncStructures(st, b, hp, flashes, dt, t, team, COLS);
    if (hoverId) {
      const he = entity(hoverId);
      if (!he || he.dead || he.alive === false || (he.stealthed && he.team !== team)) {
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
    hp.end(); icons.end();
  }

  /** nearest attackable enemy champion / unit / structure around a sim-space point -> id | null */
  function pick(x, y) {
    const st = source.state(); if (!st) return null;
    const team = myTeam(st); let best = null, bd = 1e9;
    const test = (e, key, r, ok) => { if (!ok) return; const d = Math.hypot(e.x - x, e.y - y); if (d < r && d < bd) { bd = d; best = e.id || key; } };
    each(st.champions, (c, k) => test(c, k, 90, c.team !== team && !c.dead && !(c.stealthed)));
    each(st.units, (u, k) => test(u, k, 70, u.team !== team && u.alive !== false && u.kind !== 'pet' && !u.invulnerable));
    each(st.structures, (s, k) => test(s, k, s.kind === 'core' ? 150 : 110, s.team !== team && s.alive !== false));
    return best;
  }

  /** nearest alive visible champion / unit / structure (any team) around a sim-space point -> {id, rel, kind, x, y, r} | null */
  function pickAny(x, y) {
    const st = source.state(); if (!st) return null;
    const team = myTeam(st); let best = null, bd = 1e9;
    const relOf = (e) => (e.team === team ? 'ally' : e.team === 'neutral' ? 'neutral' : 'enemy');
    const test = (e, key, r, kind, ok) => {
      if (!ok) return;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < r && d < bd) { bd = d; best = { id: e.id || key, rel: relOf(e), kind, x: e.x, y: e.y, r }; }
    };
    each(st.champions, (c, k) => test(c, k, 90, 'champ', !c.dead && !(c.stealthed && c.team !== team)));
    each(st.units, (u, k) => {
      const r = u.kind === 'deadline' || u.kind === 'golden' ? 115 : 70;
      test(u, k, r, u.kind || 'unit', u.alive !== false && u.kind !== 'pet');
    });
    each(st.structures, (s, k) => test(s, k, s.kind === 'core' ? 150 : 110, s.kind === 'core' ? 'core' : 'tower', s.alive !== false));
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
  }

  return {
    ready, sync, pick, pickAny, setHover, attack,
    getSocketWorldPos, getSocketBasis, pulseRim, triggerCastRecoil,
    flash(id) { const v = champs.get(id); if (v) v.flash(); else flashes.set(id, 0.14); },
    lunge,
    entity,
    dispose() {
      disposed = true;
      for (const v of champs.values()) v.dispose();
      champs.clear(); minions.clear();
      hoverRing.geometry.dispose(); hoverRing.material.dispose();
      if (hoverRing.parent) hoverRing.parent.remove(hoverRing);
      for (const x of Object.values(b)) x.dispose();
      hp.dispose(); icons.dispose(); disposeTree(root);
    },
  };
}
export default createUnits;

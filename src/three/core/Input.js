// Input (breakdown 3.3, task C5): DOM -> source.send.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createInput({canvas, source, pick, project, camera, mode}) -> input
//   input.update(dtSec)      per frame (flushes throttled order/cast queue, runs prediction, drag-move repeat)
//   input.applySettings(s)   reloads remappable keybinds, cast modes, attack-move, and target-champs-only prefs
//   input.dispose()
//   input.pred               {x,y}|null  predicted own position (sim px). ALSO written to camera.userData.pred each frame
//   input.mouseWorld         {x,y}|null  cursor on the ground (sim px)
//   input.selectedId         id|null     desktop left-click inspect target
//   input.isBlocked          assignable () => bool; return true while a modal/shop/chat overlay is open (HUD sets it)
//   input.hooks              assignable callbacks, all optional: {scoreboard(bool), chat(), shop(), info(), escape(),
//                            select(id|null), pingWheel, minimapScreenToWorld(cx,cy), setTargetChampsOnly(bool),
//                            toast(msgOrObj,color,iconKey), deny(slot,text), clickMark(x,y,attackOrColor),
//                            hoverPick(x,y), setHover(info)}
//   input.minimapTap(x,y)    HUD minimap click (sim px) -> move order        input.minimapView(x,y,'down'|'move'|'up') camera peek
//   input.cast(slot,viaButton) / input.spell(slot,viaButton) / input.upgrade(slot) / input.recall() / input.attackNearest()
//                            / input.stop() / input.vote(yes): for HUD buttons (viaButton = auto-aim, as on touch)
import * as R from '../../../shared/moba/rules.js';
import { CHAMP_RADIUS, STRUCTURE_RADIUS } from '../../../shared/moba/map.js';
import { CHAMPIONS, resolveSkill, parseKitTags, parseCcTags, CC_TYPES, autoAimsAtEnemy, autoAimReach } from '../../../shared/moba/champions.js';
import { masteryLevelForPoints } from '../../../shared/moba/progression.js';
import { SPELLS } from '../../../shared/moba/spells.js';
import { t } from '../../core/I18n.js';
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager, DEFAULT_KEYBINDS } from '../../core/SaveManager.js';
import { installWebShortcutGuard } from '../../core/WebShortcutGuard.js';
import { createAim } from './aim.js';
import * as THREE from 'three';

const PRED_SNAP_PX = 120;      // mirrors TeamModeScene PRED_SNAP_PX
const DRAG_ORDER_MS = 100;     // held-button move repeat (Phaser: _dragAt)
const STICK_ORDER_MS = 110;    // arrow-key move cadence
const MIN_AIM_DIST = 24;       // mirrors SkillEngine.MIN_AIM_DIST: cursor closer than this aims along champion facing
const INPUT_BUFFER_MS = 180;   // single-slot skill/spell input buffer window
const SKILL_CAST_RATE_MS = Math.min(55, (R.CAST_RATE_MS || 50) + 5); // aligns with server CAST_RATE_MS = 50ms
const SPELL_CAST_RATE_MS = Math.min(55, (R.CAST_RATE_MS || 50) + 5);
const DASH_SETTLE_MS = 80;     // short fallback settle when dash/reload FX omits landing coordinates
const SNAP_HOLD_MS = 120;      // grace window so pre-patch server coords don't pull back a snapped dash/blink
const TARGET_CAST_SLACK = R.TARGET_CAST_SLACK ?? 30;
const RANGE_SLACK = R.RANGE_SLACK ?? 12;
const AIM_DRAG_PX = 14;        // touch: finger travel from a skill button before it counts as a drag-aim
const PING_DEADZONE_PX = 26;   // radial ping wheel deadzone radius (CSS px)
const PING_CANCEL_PX = 136;    // radial ping wheel outer cancel ring radius (CSS px, matches pingwheel.js)
const CHAMP_PICK_RADIUS = 95;  // fallback champion pick radius when Target Champions Only filters out minions/towers
const EMOTE_CLIENT_THROTTLE_MS = 3500; // client-side throttle matching server 4s emote rate limit
const OBJECTIVE_SCAN_PAD_PX = 320;
const OBJECTIVE_ADVANCE_PX = 240;
const TOUCH_WARD_LEAD_PX = 240;
const NO_AIM_TYPES = new Set(['stance', 'echo', 'timebox', 'pickup', 'objcmd', 'resolve', 'rewind']);
const FORCED_CC = new Set(['suppress', 'airborne', 'charm', 'fear', 'taunt']);
const SPEC_BLUE_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 };
const SPEC_RED_KEYS = { Digit6: 0, Digit7: 1, Digit8: 2, Digit9: 3, Digit0: 4, KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3, KeyT: 4 };
const ALLY_CAM_KEYS = { F2: 0, F3: 1, F4: 2, F5: 3 }; // F1 is reserved for Controls Cheatsheet in hud.js
const approach = (dt, k) => 1 - Math.exp(-dt * k);

function resolvePingKindFallback(dx, dy) {
  const dist = Math.hypot(dx, dy);
  if (dist >= PING_CANCEL_PX) return 'cancel';
  if (dist < PING_DEADZONE_PX) return 'default';
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg >= -120 && deg < -60) return 'danger';
  if (deg >= -60 && deg < 0) return 'push';
  if (deg >= 0 && deg < 60) return 'omw';
  if (deg >= 60 && deg < 120) return 'assist';
  if (deg >= 120 && deg < 180) return 'vision';
  return 'missing';
}

function ccIconKey(cc) {
  if (cc === 'silence') return 'silence';
  if (cc === 'fear' || cc === 'charm' || cc === 'taunt') return 'retreat';
  return 'stun';
}

function eachEntry(col, fn) {
  if (!col) return;
  if (typeof col.forEach === 'function') {
    col.forEach((v, k) => fn(v, k));
    return;
  }
  if (typeof col === 'object') {
    for (const [k, v] of Object.entries(col)) fn(v, k);
  }
}

/**
 * Pure objective target resolver for touch TOWER / CREEP attack-move priority.
 * Never selects enemy champions. Prefers structures (or minions when priority === 'minion'),
 * falling back to an advance point along lastMoveDir or toward the enemy core.
 */
export function resolveObjectiveAttackTarget(state, pos, myTeam, range = 300, lastMoveDir = null, priority = 'structure') {
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return null;
  const reach = (Number.isFinite(range) && range > 0 ? range : 300) + OBJECTIVE_SCAN_PAD_PX;
  let bestStruct = null;
  let bestStructDist = reach + 1e-6;
  let enemyCore = null;

  eachEntry(state && state.structures, (s, key) => {
    if (!s || s.team === myTeam) return;
    if (s.kind === 'core' && Number.isFinite(s.x) && Number.isFinite(s.y)) enemyCore = s;
    if (s.alive === false || (s.hp != null && s.hp <= 0) || s.invulnerable) return;
    if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) return;
    const d = Math.hypot(s.x - pos.x, s.y - pos.y);
    if (d <= bestStructDist) {
      bestStructDist = d;
      bestStruct = { id: s.id != null ? s.id : key, x: s.x, y: s.y, kind: 'structure' };
    }
  });

  let bestUnit = null;
  let bestUnitDist = reach + 1e-6;
  let bestUnitEpic = false;
  eachEntry(state && state.units, (u, key) => {
    if (!u || u.team === myTeam) return;
    if (u.alive === false || (u.hp != null && u.hp <= 0)) return;
    if (u.kind === 'pet' || u.kind === 'ward' || u.kind === 'obj') return;
    if (!Number.isFinite(u.x) || !Number.isFinite(u.y)) return;
    const d = Math.hypot(u.x - pos.x, u.y - pos.y);
    if (d > reach + 1e-6) return;
    const isEpic = u.kind === 'deadline' || u.kind === 'golden' || u.kind === 'herald';
    const better = d < bestUnitDist - 1 || (Math.abs(d - bestUnitDist) <= 1 && isEpic && !bestUnitEpic);
    if (better) {
      bestUnitDist = d;
      bestUnitEpic = isEpic;
      bestUnit = { id: u.id != null ? u.id : key, x: u.x, y: u.y, kind: 'unit' };
    }
  });

  if (priority === 'minion') {
    if (bestUnit) return bestUnit;
    if (bestStruct) return bestStruct;
  } else {
    if (bestStruct) return bestStruct;
    if (bestUnit) return bestUnit;
  }

  let dx = 0;
  let dy = 0;
  if (lastMoveDir && Number.isFinite(lastMoveDir.x) && Number.isFinite(lastMoveDir.y)) {
    const l = Math.hypot(lastMoveDir.x, lastMoveDir.y);
    if (l > 1e-4) { dx = lastMoveDir.x / l; dy = lastMoveDir.y / l; }
  }
  if (!dx && !dy && enemyCore) {
    const cx = enemyCore.x - pos.x;
    const cy = enemyCore.y - pos.y;
    const l = Math.hypot(cx, cy);
    if (l > 1e-4) { dx = cx / l; dy = cy / l; }
  }
  if (!dx && !dy) {
    dx = myTeam === 'red' ? -Math.SQRT1_2 : Math.SQRT1_2;
    dy = myTeam === 'red' ? Math.SQRT1_2 : -Math.SQRT1_2;
  }
  return {
    id: null,
    x: pos.x + dx * OBJECTIVE_ADVANCE_PX,
    y: pos.y + dy * OBJECTIVE_ADVANCE_PX,
    kind: 'advance',
  };
}

export function createInput({ canvas, source, pick, project, camera, mode = 'team' }) {
  const hooks = {};
  const input = { hooks, isBlocked: null, pred: null, mouseWorld: null, selectedId: null };
  const subs = [];
  let disposed = false;
  let lastOrderAt = -1e9, pendingOrder = null;
  let lastCastAt = -1e9, castQueue = [], pendingCast = null;
  let lastSpellAt = -1e9, spellQueue = [], pendingSpell = null;
  let _bufferedCast = null; // single-slot 180ms input buffer { kind, slot, viaButton, manual, keyCode, bufferedAt, expiresAt, denyPayload }
  let moveDest = null, movePath = null, dashUntil = 0, lastMoveDir = null, aimDir = null;
  let snapHoldUntil = 0, snapHoldX = 0, snapHoldY = 0;
  let ptrX = -1, ptrY = -1, ptrIn = false, ptrType = 'mouse';
  let rawClientX = 0, rawClientY = 0;
  let dragAt = 0, stickAt = 0, sticking = false, voteOpen = false, voteMine = false, noEnemyAt = -1e9, stunToastAt = -1e9, lastEmoteAt = -1e9, hoverAt = 0, lastCursor = '';
  let lastSpecFollowId = null, allyCamKey = null, wasDead = false;
  const keys = new Set();
  const now = () => performance.now();
  const cam = () => (camera && camera.userData && camera.userData.cam) || null;
  const toggleCamLock = () => { const c = cam(); return c && typeof c.toggleLock === 'function' ? c.toggleLock() : undefined; };
  let audioPrimed = false;
  const primeAudio = () => {
    if (audioPrimed) return;
    audioPrimed = true;
    try { AudioManager.prime?.(); } catch (_) { /* ignore */ }
  };

  // ---------------- live settings & remappable keybinds ----------------
  let settings = SaveManager.getSettings();
  let keybinds = SaveManager.getKeybinds();
  let codeToAction = Object.create(null);

  let armed = null; // { slot, kind: 'skill'|'spell', mode: 'quick_indicator'|'normal', keyCode, isHoldDrag }
  let attackMoveArmed = false;
  let targetChampsActive = false;
  let pingSess = null; // { trigger: 'alt'|'key', keyCode, sx0, sy0, wx0, wy0, targetId, targetIsEnemyThreat, mouseUsed }
  let emoteSess = null; // { keyCode, sx0, sy0 }

  function rebuildKeybindMap() {
    const map = Object.create(null);
    const kb = keybinds || DEFAULT_KEYBINDS;
    for (const action of Object.keys(DEFAULT_KEYBINDS)) {
      const code = kb[action] || DEFAULT_KEYBINDS[action];
      if (code) map[code] = action;
    }
    codeToAction = map;
  }
  rebuildKeybindMap();

  function castModeFor(slot) {
    const ov = settings && settings.slotCastModes && settings.slotCastModes[slot];
    if (ov === 'quick' || ov === 'quick_indicator' || ov === 'normal') return ov;
    return (settings && settings.castMode) || 'quick';
  }

  function syncCursorClasses() {
    const am = !!attackMoveArmed;
    const co = !!targetChampsActive;
    if (canvas && canvas.classList) {
      canvas.classList.toggle('bsh-cur-amove', am);
      canvas.classList.toggle('bsh-cur-champonly', co);
    }
    const parent = canvas && canvas.parentElement;
    if (parent && parent !== canvas && parent.classList) {
      parent.classList.toggle('bsh-cur-amove', am);
      parent.classList.toggle('bsh-cur-champonly', co);
    }
    if (am || co) {
      if (lastCursor !== '') {
        lastCursor = '';
        canvas.style.cursor = '';
      }
    }
  }

  function setAttackMoveArmed(on) {
    const next = !!on && !isSpectator();
    if (next === attackMoveArmed) return;
    attackMoveArmed = next;
    syncCursorClasses();
    if (!attackMoveArmed && !hoverSlot && !held && !armed && !(aimSess && aimSess.moved) && aim) {
      aim.begin();
      aim.end();
    }
  }

  function setTargetChampsActive(on) {
    const next = !!on && !isSpectator();
    if (next === targetChampsActive) return;
    targetChampsActive = next;
    syncCursorClasses();
    try { if (hooks.setTargetChampsOnly) hooks.setTargetChampsOnly(targetChampsActive); } catch (_) { /* ignore */ }
    try { if (hooks.onTargetChampsOnly) hooks.onTargetChampsOnly(targetChampsActive); } catch (_) { /* ignore */ }
  }

  function clearArmed() {
    if (!armed) return false;
    armed = null;
    if (!hoverSlot && !held && !attackMoveArmed && !(aimSess && aimSess.moved) && aim) {
      aim.begin();
      aim.end();
    }
    return true;
  }

  function applySettings(next) {
    const src = next && typeof next === 'object' ? next : SaveManager.getSettings();
    settings = { ...settings, ...src };
    keybinds = src && src.keybinds ? { ...DEFAULT_KEYBINDS, ...src.keybinds } : SaveManager.getKeybinds();
    rebuildKeybindMap();
    if (settings.targetChampsMode !== 'toggle' && targetChampsActive) {
      const tcCode = keybinds.targetChamps || DEFAULT_KEYBINDS.targetChamps;
      if (!keys.has(tcCode)) setTargetChampsActive(false);
    }
    if (armed && castModeFor(armed.slot) === 'quick') clearArmed();
  }

  const offSettings = SaveManager.onSettingsChange((s) => {
    if (!disposed) applySettings(s);
  });

  const state = () => source.state();
  const isOnlineSource = () => !!(source && (source.kind === 'online' || source.isOnline));
  const isSpectator = () => !!(source && source.isSpectator);
  const me = () => { const st = state(); return st && st.champions && st.champions.get ? st.champions.get(source.localId) : null; };
  const srvNow = () => (source.srvNow ? source.srvNow() : Date.now());
  const toast = (m, color, iconKey) => { try { hooks.toast && hooks.toast(m, color, iconKey); } catch (_) { /* ignore */ } };
  const blocked = () => {
    if (disposed) return true;
    const st = state();
    if (!st || (st.phase && st.phase !== 'playing') || st.winner) return true;
    return !!(input.isBlocked && input.isBlocked());
  };
  const canAct = () => { if (isSpectator()) return false; const m = me(); return !!m && !m.dead && !blocked(); };
  const canPing = () => { if (isSpectator() || blocked()) return false; return !!me(); };
  const send = (type, msg) => { try { source.send(type, msg); } catch (e) { console.error('[Input] send', type, e); } };

  // ---------------- throttled order / cast / spell ----------------
  function order(msg) {
    const t = now();
    if (t - lastOrderAt < R.MOVE_ORDER_RATE_MS + 10) { pendingOrder = msg; return; }
    lastOrderAt = t; pendingOrder = null; send('order', msg);
  }
  function spellSend(msg) {
    const t = now(), item = { type: 'spell', msg };
    if (t - lastSpellAt < SPELL_CAST_RATE_MS) {
      if (spellQueue.length < 2) spellQueue.push(item);
      pendingSpell = spellQueue[0];
      return;
    }
    lastSpellAt = t; pendingSpell = null; send('spell', msg);
  }
  function castSend(msg, type = 'cast') {
    if (type === 'spell') { spellSend(msg); return; }
    const t = now(), item = { type, msg };
    if (t - lastCastAt < SKILL_CAST_RATE_MS) {
      if (castQueue.length < 3) castQueue.push(item);
      pendingCast = castQueue[0];
      return;
    }
    lastCastAt = t; pendingCast = null; send(type, msg);
  }
  function flush(t) {
    if (pendingOrder && t - lastOrderAt >= R.MOVE_ORDER_RATE_MS + 10) { const m = pendingOrder; pendingOrder = null; lastOrderAt = t; send('order', m); }
    if (pendingCast && t - lastCastAt >= SKILL_CAST_RATE_MS) {
      const it = castQueue.length ? castQueue.shift() : pendingCast;
      pendingCast = castQueue.length ? castQueue[0] : null; lastCastAt = t; send(it.type, it.msg);
    }
    if (pendingSpell && t - lastSpellAt >= SPELL_CAST_RATE_MS) {
      const it = spellQueue.length ? spellQueue.shift() : pendingSpell;
      pendingSpell = spellQueue.length ? spellQueue[0] : null; lastSpellAt = t; send(it.type, it.msg);
    }
  }

  // ---------------- world helpers ----------------
  const entity = (id) => {
    const st = state(); if (!st || !id) return null;
    return (st.champions && st.champions.get(id)) || (st.units && st.units.get && st.units.get(id)) || (st.structures && st.structures.get && st.structures.get(id)) || null;
  };
  const isChampId = (id) => {
    const st = state();
    return !!(id && st && st.champions && st.champions.get && st.champions.get(id));
  };
  const myTeam = () => { const m = me(); return m ? m.team : ''; };
  const isEnemyId = (id) => { const e = entity(id); return !!e && e.team !== myTeam() && e.dead !== true && e.alive !== false && e.kind !== 'pet' && !e.invulnerable; };
  const posNow = () => input.pred || me();

  /** nearest visible enemy (champions first) to (x,y) within radius; returns entity with id or null */
  function nearestEnemy(x, y, radius, champsOnly, filt, includeStructs) {
    const st = state(); if (!st) return null;
    let best = null, bd = radius;
    const consider = (e, id) => { if (filt && !filt(id, e)) return; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = { id, x: e.x, y: e.y }; } };
    if (st.champions) st.champions.forEach((e, id) => { if (!e.dead && e.team !== myTeam()) consider(e, id); });
    if (best || champsOnly) return best;
    if (st.units) st.units.forEach((e, id) => { if (e.hp > 0 && e.kind !== 'pet' && e.team !== myTeam()) consider(e, id); });
    if (includeStructs && st.structures) st.structures.forEach((s, id) => { if (s.alive !== false && s.hp > 0 && !s.invulnerable && s.team !== myTeam()) consider(s, id); });
    return best;
  }

  function entityRadius(e) {
    if (!e) return 0;
    if (Number.isFinite(e.radius) && e.radius > 0) return e.radius;
    if (e.champ) return CHAMP_RADIUS || 30;
    if (e.kind === 'core') return STRUCTURE_RADIUS.core || 115;
    if (e.kind === 'tower') return STRUCTURE_RADIUS.tower || 70;
    if (e.kind === 'inhibitor') return STRUCTURE_RADIUS.inhibitor || 62;
    return 22;
  }

  function hasEnemyInAttackRange(pos, range, champsOnly) {
    const st = state();
    if (!st || !pos) return false;
    let found = false;
    const check = (e) => {
      if (found || !e) return;
      const rad = entityRadius(e);
      if (Math.hypot(e.x - pos.x, e.y - pos.y) <= range + rad + RANGE_SLACK) found = true;
    };
    if (st.champions) st.champions.forEach((e) => { if (!e.dead && e.team !== myTeam()) check(e); });
    if (found || champsOnly) return found;
    if (st.units) st.units.forEach((e) => { if (e.alive !== false && e.hp > 0 && e.kind !== 'pet' && e.team !== myTeam()) check(e); });
    if (found) return true;
    if (st.structures) st.structures.forEach((s) => { if (s.alive !== false && s.hp > 0 && !s.invulnerable && s.team !== myTeam()) check(s); });
    return found;
  }

  function updateAimDir(dx, dy, updateMove = false) {
    const l = Math.hypot(dx, dy);
    if (l > 1e-3) {
      const dir = { x: dx / l, y: dy / l };
      aimDir = dir;
      if (updateMove && l > 20) lastMoveDir = dir;
    }
  }

  function getAimDir(m) {
    if (aimDir && Number.isFinite(aimDir.x) && Number.isFinite(aimDir.y)) return aimDir;
    if (m && Number.isFinite(m.faceX) && Number.isFinite(m.faceY)) {
      const l = Math.hypot(m.faceX, m.faceY);
      if (l > 0.01) return { x: m.faceX / l, y: m.faceY / l };
    }
    if (lastMoveDir && Number.isFinite(lastMoveDir.x) && Number.isFinite(lastMoveDir.y)) return lastMoveDir;
    return myTeam() === 'red'
      ? { x: -Math.SQRT1_2, y: Math.SQRT1_2 }
      : { x: Math.SQRT1_2, y: -Math.SQRT1_2 };
  }

  /** Filtered canvas pick honoring Target Champions Only (also recovers enemy champs overlapped by minions/towers). */
  function pickFiltered(sx, sy, champsOnly) {
    const hit = pick ? pick(sx, sy) : null;
    if (!hit) return null;
    if (!champsOnly) return hit;
    if (hit.unitId && isChampId(hit.unitId) && isEnemyId(hit.unitId)) return hit;
    if (hit.ground) {
      const champ = nearestEnemy(hit.ground.x, hit.ground.y, CHAMP_PICK_RADIUS, true);
      return { ground: hit.ground, unitId: champ ? champ.id : null };
    }
    return { ground: hit.ground, unitId: null };
  }

  function specTeamIds(team) {
    const st = state();
    if (!st || !st.champions || !st.champions.forEach) return [];
    const list = [];
    st.champions.forEach((c, id) => {
      if (c && c.team === team) list.push({ id, slot: Number.isFinite(c.slot) ? c.slot : 99 });
    });
    list.sort((a, b) => (a.slot - b.slot) || String(a.id).localeCompare(String(b.id)));
    return list.map((x) => x.id);
  }

  function followSpectatorSlot(team, idx) {
    const c = cam();
    if (!c || typeof c.setFollowId !== 'function') return;
    const ids = specTeamIds(team);
    const id = ids[idx];
    if (!id) return;
    lastSpecFollowId = id;
    c.setFollowId(id);
  }

  function allyTeamIds() {
    const m = me();
    if (!m) return [];
    return specTeamIds(m.team).filter((id) => id !== source.localId);
  }

  function focusAllySlot(idx, keyCode = null) {
    const c = cam();
    if (!c || typeof c.setFollowId !== 'function') return false;
    const ids = allyTeamIds();
    const targetId = ids[idx];
    if (!targetId) return false;
    if (keyCode) allyCamKey = keyCode;
    c.setFollowId(targetId);
    return true;
  }

  function toggleSpectatorFreeCam() {
    const c = cam();
    if (!c || typeof c.setFollowId !== 'function') return;
    const cur = typeof c.getFollowId === 'function' ? c.getFollowId() : null;
    if (cur) {
      lastSpecFollowId = cur;
      c.setFollowId(null);
      if (typeof c.setLock === 'function') c.setLock(false);
    } else {
      const next = lastSpecFollowId || specTeamIds('blue')[0] || specTeamIds('red')[0] || null;
      if (next) {
        lastSpecFollowId = next;
        c.setFollowId(next);
      }
    }
  }

  // ---------------- orders ----------------
  function checkHardCcToast() {
    const m = me(); if (!m) return;
    const sn = srvNow();
    if ((m.stunnedUntil || 0) > sn || ccList(m).includes('suppress')) {
      const tNow = now();
      if (tNow - stunToastAt >= 1200) { stunToastAt = tNow; toast({ icon: 'stun', text: 'Stunned!' }, '#ffd23f'); }
    }
  }
  function predictMoveTo(cx, cy) {
    const w = source.world;
    const from = posNow();
    if (from) updateAimDir(cx - from.x, cy - from.y, true);
    let path = null;
    if (from && w && w.nav && w.nav.findPath) { try { path = w.nav.findPath(from.x, from.y, cx, cy, CHAMP_RADIUS); } catch (_) { path = null; } }
    if (!path || !path.length) path = [{ x: cx, y: cy }];
    movePath = path.map((q) => ({ x: q.x, y: q.y }));
    const end = movePath[movePath.length - 1];
    moveDest = { x: end.x, y: end.y };
    return end;
  }
  function moveOrder(x, y, mark) {
    if (!canAct()) return;
    checkHardCcToast();
    const w = source.world, c = w && w.clampToMap ? w.clampToMap(x, y) : { x, y };
    order({ type: 'move', x: Math.round(c.x), y: Math.round(c.y) });
    const end = predictMoveTo(c.x, c.y);
    if (mark && hooks.clickMark) hooks.clickMark(end.x, end.y, false);
  }
  function attackOrder(id) {
    if (!canAct()) return;
    const e = entity(id);
    if (e && e.invulnerable) { toast({ icon: 'shieldLock', text: 'That Firewall is still protected' }, '#ffd27a'); return; }
    checkHardCcToast();
    const from = posNow();
    if (e && from) updateAimDir(e.x - from.x, e.y - from.y, false);
    order({ type: 'attack', id });
    moveDest = null; movePath = null;
    if (e && hooks.clickMark) hooks.clickMark(e.x, e.y, true);
  }
  function attackMoveOrder(x, y) {
    if (!canAct()) return;
    checkHardCcToast();
    const w = source.world, c = w && w.clampToMap ? w.clampToMap(x, y) : { x, y };
    order({
      type: 'attackMove',
      x: Math.round(c.x),
      y: Math.round(c.y),
      cursorTarget: settings.attackMoveCursor !== false,
      champsOnly: !!targetChampsActive,
    });
    if (hooks.clickMark) hooks.clickMark(c.x, c.y, 0xff5e5e);
    const m = me(), p = posNow();
    const range = (m && m.range) || 300;
    if (!hasEnemyInAttackRange(p, range, targetChampsActive)) {
      predictMoveTo(c.x, c.y);
    } else {
      moveDest = null;
      movePath = null;
    }
  }
  function stop() {
    if (!canAct()) return;
    clearBufferedCast();
    clearArmed();
    setAttackMoveArmed(false);
    cancelHeld();
    order({ type: 'stop' });
    moveDest = null; movePath = null;
  }
  function attackNearest(_viaButton = false) {
    if (!canAct()) return;
    const m = me(), p = posNow(), reach = (m.range || 300) + 160;
    const co = !!targetChampsActive;
    const tg = nearestEnemy(p.x, p.y, reach, true) || (co ? null : nearestEnemy(p.x, p.y, reach, false, null, true));
    if (!tg) {
      const n = now();
      if (n - noEnemyAt > 3000) { noEnemyAt = n; toast({ icon: 'target', text: co ? 'No enemy champion in range' : 'No enemy in range' }); }
      return;
    }
    attackOrder(tg.id);
  }
  function attackObjective(priority = 'structure') {
    if (!canAct()) return false;
    checkHardCcToast();
    const m = me(), p = posNow();
    if (!m || !p) return false;
    const prio = priority === 'minion' ? 'minion' : 'structure';
    const range = m.range || 300;
    const resolved = resolveObjectiveAttackTarget(state(), p, myTeam(), range, lastMoveDir, prio);
    const rawX = resolved ? resolved.x : p.x;
    const rawY = resolved ? resolved.y : p.y;
    const w = source.world;
    const c = w && w.clampToMap ? w.clampToMap(rawX, rawY) : { x: rawX, y: rawY };
    order({
      type: 'attackMove',
      x: Math.round(c.x),
      y: Math.round(c.y),
      cursorTarget: true,
      champsOnly: false,
      prefer: 'objective',
      objectivePriority: prio,
    });
    if (hooks.clickMark) hooks.clickMark(c.x, c.y, 0xf5b841);
    const inReach = resolved && resolved.kind !== 'advance' && Math.hypot(resolved.x - p.x, resolved.y - p.y) <= range + 75;
    if (inReach) {
      moveDest = null;
      movePath = null;
    } else {
      predictMoveTo(c.x, c.y);
    }
    return true;
  }
  function triggerEmote(kind = 'mastery') {
    if (!canAct()) return false;
    const m = me();
    if (!m || m.dead) return false;
    const tNow = now();
    if (tNow - lastEmoteAt < EMOTE_CLIENT_THROTTLE_MS) return false;
    lastEmoteAt = tNow;
    let level = 1;
    try {
      const info = SaveManager.getChampMastery?.(m.champ);
      if (info && Number.isFinite(Number(info.level))) {
        level = Number(info.level);
      } else if (info && Number.isFinite(Number(info.points))) {
        level = masteryLevelForPoints(info.points).level;
      }
    } catch (_) {
      level = 1;
    }
    level = Math.max(1, Math.min(7, Math.floor(level) || 1));
    const kinds = Array.isArray(R.EMOTE_KINDS) && R.EMOTE_KINDS.length ? R.EMOTE_KINDS : ['mastery'];
    const validKind = (typeof kind === 'string' && kinds.includes(kind)) ? kind : 'mastery';
    send('emote', { kind: validKind, level });
    try { if (hooks.onEmoteSent) hooks.onEmoteSent(R.EMOTE_COOLDOWN_MS || 4000); } catch (_) { /* ignore */ }
    return true;
  }
  function placeWardAuto() {
    if (!canAct()) return false;
    const p = posNow();
    if (!p) return false;
    const d = lastMoveDir && Number.isFinite(lastMoveDir.x) && Number.isFinite(lastMoveDir.y)
      ? lastMoveDir
      : { x: 0, y: 0 };
    const rx = p.x + d.x * TOUCH_WARD_LEAD_PX;
    const ry = p.y + d.y * TOUCH_WARD_LEAD_PX;
    const w = source.world;
    const c = w && w.clampToMap ? w.clampToMap(rx, ry) : { x: rx, y: ry };
    send('ward', { x: Math.round(c.x), y: Math.round(c.y) });
    return true;
  }
  let cachedCanvasRect = null;
  const getCanvasRect = () => {
    if (!cachedCanvasRect) cachedCanvasRect = canvas.getBoundingClientRect();
    return cachedCanvasRect;
  };
  const onWinResize = () => { cachedCanvasRect = null; };
  function getCameraFocusWorld() {
    if (!pick || !canvas) return null;
    const r = getCanvasRect();
    if (!(r.width > 0 && r.height > 0)) return null;
    const h = pick(r.width * 0.5, r.height * 0.5);
    if (h && h.ground && Number.isFinite(h.ground.x) && Number.isFinite(h.ground.y)) {
      return { x: h.ground.x, y: h.ground.y };
    }
    return null;
  }
  function sendTouchPing(kind = 'default', worldPos = null) {
    if (!canPing() || kind === 'cancel') return false;
    const allowed = Array.isArray(R.PING_KINDS) ? R.PING_KINDS : ['default', 'danger', 'missing', 'omw', 'assist', 'vision', 'push'];
    const safeKind = allowed.includes(kind) ? kind : 'default';
    let pt = worldPos && Number.isFinite(worldPos.x) && Number.isFinite(worldPos.y) ? worldPos : null;
    if (!pt) {
      const c = cam();
      if (c && c.locked === false) pt = getCameraFocusWorld();
    }
    if (!pt) pt = posNow() || me();
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return false;
    const w = source.world;
    const clamped = w && w.clampToMap ? w.clampToMap(pt.x, pt.y) : { x: pt.x, y: pt.y };
    send('ping', { kind: safeKind, x: Math.round(clamped.x), y: Math.round(clamped.y) });
    return true;
  }

  // ---------------- casts ----------------
  let held = null, aimSess = null, aimFlash = null, hoverSlot = null, recastUntil = {};
  const ccList = (m) => parseCcTags((m && m.buffs) || '') || [];
  const ccForced = (m) => ccList(m).find((k) => FORCED_CC.has(k)) || '';
  const ccLabel = (k) => { const s = t(`cc.${k}`); return s === `cc.${k}` ? ((CC_TYPES[k] && CC_TYPES[k].label) || k) : s; };
  const kt = (key, def) => { const s = t(key); return s === key ? def : s; };
  const deny = (slot, payload) => {
    const text = typeof payload === 'string' ? payload : (payload && payload.text) || '';
    try { if (hooks.deny) hooks.deny(slot, text); } catch (_) { /* ignore */ }
    toast(payload);
  };
  const specFor = (m, slot) => (m ? resolveSkill(CHAMPIONS[m.champ], slot, parseKitTags(m.buffs).stance) : null);
  /** cursor on the ground; while a touch drag-aim is active, the dragged finger */
  const effMouse = () => (aimSess && aimSess.moved && aimSess.world ? aimSess.world : input.mouseWorld);
  /** Auto-aim is strictly for touch/pen or explicit HUD button casts (never desktop mouse idle or close-to-self). */
  function autoAimWanted(pos) {
    if (aimSess && aimSess.moved) return false;
    if (!pos) return true;
    return ptrType !== 'mouse';
  }
  /** Resolve desktop cursor aim: when cursor is < MIN_AIM_DIST (24px) from self, aim along champion facing (aimDir). */
  function resolveDesktopAim(sk, pos, m, em) {
    if (!em) {
      const d = getAimDir(m);
      const r = (sk && sk.range) ? Math.min(sk.range, 450) : 400;
      return { x: pos.x + d.x * r, y: pos.y + d.y * r, id: null };
    }
    if (sk && (sk.type === 'self' || sk.type === 'allies' || NO_AIM_TYPES.has(sk.type) || sk.type === 'target' || sk.targets === 'ally' || sk.type === 'swap')) {
      return { x: em.x, y: em.y, id: null };
    }
    if (Math.hypot(em.x - pos.x, em.y - pos.y) < MIN_AIM_DIST) {
      const d = getAimDir(m);
      const isPointAoe = sk && (sk.type === 'circle' || sk.type === 'zone' || sk.type === 'place' || sk.type === 'summon' || sk.type === 'shadow');
      const r = isPointAoe
        ? Math.min((sk && sk.range) || 260, 90)
        : Math.max(MIN_AIM_DIST + 120, Math.min((sk && sk.range) || 400, 500));
      return { x: pos.x + d.x * r, y: pos.y + d.y * r, id: null };
    }
    return { x: em.x, y: em.y, id: null };
  }
  function allyNear(x, y, range, pos, toStruct) {
    const st = state(); let best = null, bd = Infinity;
    const lim = (range || 600) + 40;
    if (st && st.champions) st.champions.forEach((v, id) => {
      if (v.dead || v.team !== myTeam() || id === source.localId) return;
      if (Math.hypot(v.x - pos.x, v.y - pos.y) > lim) return;
      const d = Math.hypot(v.x - x, v.y - y); if (d < bd) { bd = d; best = { id, x: v.x, y: v.y }; }
    });
    if (toStruct && st && st.structures) st.structures.forEach((s, id) => {
      if (s.alive === false || s.team !== myTeam() || s.kind === 'core') return;
      if (Math.hypot(s.x - pos.x, s.y - pos.y) > lim) return;
      const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = { id, x: s.x, y: s.y }; }
    });
    return best;
  }
  /** point-and-click target near a world point: picked enemy, else nearest champion, else nearest unit; range-limited for `target` skills */
  function targetNear(x, y, champOnly, sk, pos) {
    const st = state(), lim = sk && sk.type === 'target' && sk.range ? sk.range + TARGET_CAST_SLACK : Infinity;
    const okR = (e) => !pos || Math.hypot(e.x - pos.x, e.y - pos.y) <= lim;
    const hit = pick && ptrIn && !(aimSess && aimSess.moved) ? pickFiltered(ptrX, ptrY, !!champOnly) : null;
    if (hit && hit.unitId && isEnemyId(hit.unitId)) {
      const e = entity(hit.unitId), isChamp = !!(st && st.champions && st.champions.get(hit.unitId)), isStruct = !!(st && st.structures && st.structures.get && st.structures.get(hit.unitId));
      if (e && !isStruct && (isChamp || !champOnly) && okR(e)) return { id: hit.unitId, x: e.x, y: e.y };
    }
    const f = (id, e) => okR(e);
    return nearestEnemy(x, y, 160, true, f) || (champOnly ? null : nearestEnemy(x, y, 160, false, f));
  }
  /** auto-aim (touch / HUD button): self-casts, ally targeting, nearest enemy in spec reach, else facing */
  function autoAim(sk, pos, champsOnlyOverride = false) {
    if (sk.type === 'self' || sk.type === 'allies' || NO_AIM_TYPES.has(sk.type)) return { x: pos.x, y: pos.y, id: null };
    if (sk.targets === 'ally') { const al = allyNear(pos.x, pos.y, sk.range, pos, !!sk.toStruct); if (al) return al; return sk.type === 'link' ? { x: pos.x, y: pos.y, id: null } : null; }
    if (sk.type === 'swap') { const al = allyNear(pos.x, pos.y, sk.range, pos); return al ? { x: al.x, y: al.y, id: null } : null; }
    if ((sk.type === 'circle' || sk.type === 'zone' || sk.type === 'place') && !sk.range) return { x: pos.x, y: pos.y, id: null };
    if (sk.global) {
      const st = state(); let spot = null, sd = Infinity, low = null, lp = Infinity;
      if (st && st.champions) st.champions.forEach((v, id) => {
        if (v.dead || v.team === myTeam()) return;
        const d = Math.hypot(v.x - pos.x, v.y - pos.y); if (d > autoAimReach(sk)) return;
        if (String(v.buffs || '').split(',').includes('spotted') && d < sd) { sd = d; spot = { id, x: v.x, y: v.y }; }
        const f = (v.hp || 0) / Math.max(1, v.maxHp || 1); if (f < lp) { lp = f; low = { id, x: v.x, y: v.y }; }
      });
      const gt = spot || low; if (gt) return gt;
    } else if (autoAimsAtEnemy(sk)) {
      const reach = autoAimReach(sk, R.AUTO_AIM_SLACK != null ? R.AUTO_AIM_SLACK : 150);
      const champOnly = sk.targets === 'enemyChamp' || !!champsOnlyOverride;
      const tg = nearestEnemy(pos.x, pos.y, reach, true) || (champOnly ? null : nearestEnemy(pos.x, pos.y, reach, false));
      if (tg) return { x: tg.x, y: tg.y, id: tg.id };
    }
    if (sk.type === 'target') return null;
    const d = getAimDir(me()), r = sk.type === 'place' ? Math.min(sk.range || 350, 350) : Math.min(sk.range || 400, 450);
    return { x: pos.x + d.x * r, y: pos.y + d.y * r, id: null };
  }
  function isReloadLocked(m, sk, kit) {
    if (!kit || !kit.reload || !sk || sk.type === 'reload') return false;
    const def = CHAMPIONS[m.champ];
    return !!(def && Object.values(def.skills || {}).some((s) => s.reload && s.reload.lockCasts));
  }
  function kitDeny(m, sk, kit) {
    const sp = sk.spend;
    if (sp && Number(kit[sp.res] || 0) < sp.min) return kt('kit.needRes', 'Not enough resource');
    if (sk.type === 'shadow' && sk.shadow && sk.shadow.mode === 'swap' && !kit.shadow) return kt('kit.noShadow', 'No shadow to swap with');
    if (sk.type === 'deliver' && !kit.pkg) return kt('kit.noPackage', 'You are not carrying a package');
    if (sk.type === 'resolve' && !(Number(kit.pins) > 0)) return kt('kit.noPins', 'No pins placed');
    if (sk.type === 'objcmd' && !(Number(kit.turrets) > 0)) return kt('kit.noTurrets', 'No turrets deployed');
    return '';
  }

  function clearBufferedCast() {
    _bufferedCast = null;
  }

  function bufferCast(kind, slot, viaButton, manual, keyCode, denyPayload) {
    const tNow = now();
    _bufferedCast = {
      kind,
      slot,
      viaButton: !!viaButton,
      manual: manual && Number.isFinite(manual.x) && Number.isFinite(manual.y) ? { x: manual.x, y: manual.y } : null,
      keyCode: keyCode || null,
      bufferedAt: tNow,
      expiresAt: tNow + INPUT_BUFFER_MS,
      denyPayload: denyPayload || null,
    };
  }

  function checkSkillCast(slot) {
    const m = me(); if (!m || blocked() || isSpectator()) return { ok: false, bufferable: false, denyPayload: null, sk: null };
    const sk = specFor(m, slot); if (!sk) return { ok: false, bufferable: false, denyPayload: null, sk: null };
    const sn = srvNow(), tNow = now();
    if (m.dead) return { ok: false, bufferable: false, denyPayload: { icon: 'skull', text: 'You are respawning' }, sk };
    if (slot === 'r' && (m.level || 1) < R.ULT_UNLOCK_LEVEL) {
      return { ok: false, bufferable: false, denyPayload: { icon: 'lock', text: `${sk.name} unlocks at level ${R.ULT_UNLOCK_LEVEL}` }, sk };
    }
    if (m.ranks && !(m.ranks[slot] > 0)) return { ok: false, bufferable: false, denyPayload: { icon: 'lock', text: t('skill.unlearned') }, sk };
    const kit = parseKitTags(m.buffs);
    const rcLive = (!!sk.recast && (recastUntil[slot] || 0) > tNow) || (sk.type === 'reload' && !!kit.reload) || (sk.type === 'tether' && !!kit.tether && !!(sk.tether && sk.tether.recastEnds));
    const left = (m['cd' + slot.toUpperCase()] || 0) - sn;
    if (!rcLive && left >= INPUT_BUFFER_MS) {
      return { ok: false, bufferable: false, denyPayload: { icon: 'hourglass', text: `${sk.name} ready in ${(left / 1000).toFixed(1)}s` }, sk };
    }
    if (!rcLive && (m.mana || 0) < sk.mana) return { ok: false, bufferable: false, denyPayload: { icon: 'mp', text: 'Not enough mana' }, sk };
    const kd = rcLive ? '' : kitDeny(m, sk, kit);
    if (kd) return { ok: false, bufferable: false, denyPayload: { icon: 'warn', text: kd }, sk };
    if ((m.stunnedUntil || 0) > sn) return { ok: false, bufferable: true, denyPayload: { icon: 'stun', text: 'Stunned!' }, sk };
    const fc = ccForced(m);
    if (fc) return { ok: false, bufferable: true, denyPayload: { icon: ccIconKey(fc), text: ccLabel(fc) }, sk };
    const ccs = ccList(m);
    if (ccs.includes('silence')) return { ok: false, bufferable: true, denyPayload: { icon: 'silence', text: ccLabel('silence') }, sk };
    if ((sk.type === 'dash' || sk.type === 'blink') && (m.rootedUntil || 0) > sn) {
      return { ok: false, bufferable: true, denyPayload: { icon: 'stun', text: ccLabel('root') }, sk };
    }
    if (!rcLive && isReloadLocked(m, sk, kit)) {
      return { ok: false, bufferable: true, denyPayload: { icon: 'warn', text: kt('kit.reloading', 'Reloading') }, sk };
    }
    if (ccs.includes('windup') || ccs.includes('castLock') || kit.castLock) {
      return { ok: false, bufferable: true, denyPayload: null, sk };
    }
    if (!rcLive && left > 0) {
      return { ok: false, bufferable: true, denyPayload: { icon: 'hourglass', text: `${sk.name} ready in ${(left / 1000).toFixed(1)}s` }, sk };
    }
    return { ok: true, bufferable: false, m, sk, sn, tNow, kit, rcLive };
  }

  function checkSpellCast(slot) {
    const m = me(); if (!m || blocked() || isSpectator()) return { ok: false, bufferable: false, denyPayload: null };
    const K = slot.toUpperCase();
    const spId = m['spell' + K];
    if (!spId) return { ok: false, bufferable: false, denyPayload: { icon: 'warn', text: 'No summoner spell in that slot' } };
    if (m.dead) return { ok: false, bufferable: false, denyPayload: { icon: 'skull', text: 'You are respawning' } };
    const sp = SPELLS[spId] || null;
    const sn = srvNow();
    const left = (m['cd' + K] || 0) - sn;
    if (left >= INPUT_BUFFER_MS) {
      return { ok: false, bufferable: false, denyPayload: { icon: 'hourglass', text: `Ready in ${(left / 1000).toFixed(1)}s` } };
    }
    if ((m.stunnedUntil || 0) > sn) return { ok: false, bufferable: true, denyPayload: { icon: 'stun', text: 'Stunned!' } };
    const hc = ccList(m).find((k) => k === 'suppress' || k === 'airborne'); // spells stay usable under charm / fear / taunt / silence
    if (hc) return { ok: false, bufferable: true, denyPayload: { icon: ccIconKey(hc), text: ccLabel(hc) } };
    if (sp && sp.kind === 'blink' && (m.rootedUntil || 0) > sn) {
      return { ok: false, bufferable: true, denyPayload: { icon: 'stun', text: ccLabel('root') } };
    }
    if (left > 0) {
      return { ok: false, bufferable: true, denyPayload: { icon: 'hourglass', text: `Ready in ${(left / 1000).toFixed(1)}s` } };
    }
    return { ok: true, bufferable: false, m, K, spId, sp, sn };
  }

  function executeSkillCast(slot, v, viaButton, manual, keyCode = null, quickTap = false) {
    const { m, sk, tNow, rcLive } = v;
    const pos = posNow(); if (!pos) return false;
    const co = !!targetChampsActive;
    const auto = !manual && (viaButton || autoAimWanted(pos));
    const em = manual || effMouse();
    let aimPt = auto ? autoAim(sk, pos, co) : resolveDesktopAim(sk, pos, m, em);
    if (!aimPt) {
      deny(slot, { icon: 'target', text: sk.targets === 'ally' ? kt('kit.noAlly', 'No ally in range') : 'No target in range' });
      return false;
    }
    if (sk.targets === 'ally' && !aimPt.id) { const al = allyNear(aimPt.x, aimPt.y, sk.range, pos, !!sk.toStruct); if (al) aimPt = al; }
    const inMode = sk.input || 'tap';
    if ((inMode === 'hold' || inMode === 'drag') && !quickTap) {
      held = { slot, mode: inMode, viaButton: !!viaButton, auto, since: tNow, ax: aimPt.x, ay: aimPt.y, spec: sk, keyCode: keyCode || keybinds[slot] || null, mouseTrigger: false };
      if (inMode === 'hold') castSend({ slot, x: Math.round(aimPt.x), y: Math.round(aimPt.y), ph: 'down' });
      if (Math.hypot(aimPt.x - pos.x, aimPt.y - pos.y) >= MIN_AIM_DIST) updateAimDir(aimPt.x - pos.x, aimPt.y - pos.y, false);
      aimFlash = { slot, until: tNow + 260, x: aimPt.x, y: aimPt.y, id: null, auto };
      return true;
    }
    if (sk.type === 'stance') recastUntil = {};
    let id = aimPt.id || null;
    const champOnly = sk.targets === 'enemyChamp' || (sk.type === 'target' && co);
    if ((sk.type === 'target' || (sk.type === 'dash' && sk.toTarget)) && !id) {
      const tg = targetNear(aimPt.x, aimPt.y, champOnly, sk, pos);
      if (tg) { id = tg.id; aimPt = { x: tg.x, y: tg.y }; }
    }
    if (sk.type === 'target') {
      if (!id) { deny(slot, { icon: 'target', text: 'Point at an enemy' }); return false; }
      const tv = entity(id);
      if (tv && Math.hypot(tv.x - pos.x, tv.y - pos.y) > sk.range + TARGET_CAST_SLACK) { deny(slot, { icon: 'target', text: 'Out of range' }); return false; }
    }
    if (Math.hypot(aimPt.x - pos.x, aimPt.y - pos.y) >= MIN_AIM_DIST) updateAimDir(aimPt.x - pos.x, aimPt.y - pos.y, false);
    const msg = { slot, x: Math.round(aimPt.x), y: Math.round(aimPt.y) };
    if (id) msg.id = id;
    castSend(msg);
    if (sk.recast) recastUntil[slot] = rcLive ? 0 : tNow + sk.recast.ms;
    if (sk.type === 'dash' || sk.type === 'blink') { moveDest = null; movePath = null; }
    aimFlash = { slot, until: tNow + 260, x: aimPt.x, y: aimPt.y, id: auto ? id : null, auto };
    return true;
  }

  /** Q/W/E/R. manual = {x,y} ground point forces manual aim; viaButton = auto-aim (touch / HUD). */
  function tryCast(slot, viaButton, manual, keyCode = null) {
    const chk = checkSkillCast(slot);
    if (!chk.ok) {
      if (chk.bufferable) {
        bufferCast('skill', slot, viaButton, manual, keyCode, chk.denyPayload);
      } else if (chk.denyPayload) {
        deny(slot, chk.denyPayload);
      }
      return false;
    }
    clearBufferedCast();
    return executeSkillCast(slot, chk, viaButton, manual, keyCode, false);
  }

  /** key / button up: fire a held skill at the release aim, or send a drag's second point. */
  function release(slot, manual) {
    const h = held; if (!h || h.slot !== slot) return;
    held = null;
    const m = me(); if (!m || blocked() || isSpectator()) return;
    const pos = posNow(), mw = manual || effMouse();
    let aimPt = h.auto ? autoAim(h.spec, pos) : resolveDesktopAim(h.spec, pos, m, mw);
    if (!aimPt) aimPt = { x: h.ax, y: h.ay, id: null };
    if (pos && Math.hypot(aimPt.x - pos.x, aimPt.y - pos.y) >= MIN_AIM_DIST) updateAimDir(aimPt.x - pos.x, aimPt.y - pos.y, false);
    if (h.mode === 'hold') send('cast', { slot, x: Math.round(aimPt.x), y: Math.round(aimPt.y), ph: 'up' });
    else {
      const msg = { slot, x: Math.round(h.ax), y: Math.round(h.ay) };
      if (!h.auto && mw) { msg.x2 = Math.round(mw.x); msg.y2 = Math.round(mw.y); }
      castSend(msg);
    }
    aimFlash = { slot, until: now() + 260, x: aimPt.x, y: aimPt.y, id: null, auto: h.auto };
  }

  /** Esc / S / stun / death: cancel a held charge (free) or drop a drag in progress. */
  function cancelHeld(sendIt = true) {
    const h = held; if (!h) return;
    held = null;
    if (h.mode === 'hold' && sendIt) send('cast', { slot: h.slot, x: Math.round(h.ax), y: Math.round(h.ay), ph: 'cancel' });
  }

  const cast = (slot, viaButton) => tryCast(slot, viaButton);

  function executeSpellCast(slot, v, viaButton, manual) {
    const { m, K, sp } = v;
    const pos = posNow();
    const co = !!targetChampsActive;
    let aimPt = null;
    if (manual) {
      let id = null;
      if (sp && (sp.kind === 'dot' || sp.kind === 'smite')) {
        const champOnly = sp.kind === 'dot' || co;
        const hit = pick && ptrIn ? pickFiltered(ptrX, ptrY, champOnly) : null;
        if (hit && hit.unitId && isEnemyId(hit.unitId) && (!champOnly || isChampId(hit.unitId))) {
          id = hit.unitId;
        } else {
          const tg = nearestEnemy(manual.x, manual.y, 160, true) || (champOnly ? null : nearestEnemy(manual.x, manual.y, 160, false));
          if (tg) id = tg.id;
        }
      }
      if (sp && sp.kind === 'blink' && pos && Math.hypot(manual.x - pos.x, manual.y - pos.y) < MIN_AIM_DIST) {
        const d = getAimDir(m);
        const r = sp.range || 420;
        aimPt = { x: pos.x + d.x * r, y: pos.y + d.y * r, id: null };
      } else {
        aimPt = { x: manual.x, y: manual.y, id };
      }
    } else {
      aimPt = aimFor(viaButton, sp);
    }
    if (!aimPt) return false;
    if (pos && Math.hypot(aimPt.x - pos.x, aimPt.y - pos.y) >= MIN_AIM_DIST) updateAimDir(aimPt.x - pos.x, aimPt.y - pos.y, false);
    const msg = { slot, x: Math.round(aimPt.x), y: Math.round(aimPt.y) };
    if (aimPt.id) msg.id = aimPt.id;
    spellSend(msg);
    if (m['spell' + K] === 'flash') { moveDest = null; movePath = null; }
    return true;
  }

  function spell(slot, viaButton, manual) {
    const chk = checkSpellCast(slot);
    if (!chk.ok) {
      if (chk.bufferable) {
        bufferCast('spell', slot, viaButton, manual, null, chk.denyPayload);
      } else if (chk.denyPayload) {
        deny(slot, chk.denyPayload);
      }
      return false;
    }
    clearBufferedCast();
    return executeSpellCast(slot, chk, viaButton, manual);
  }

  function processBufferedCast(tNow, m) {
    const b = _bufferedCast;
    if (!b) return;
    if (!m || m.dead || blocked() || isSpectator()) {
      _bufferedCast = null;
      return;
    }
    if (tNow > b.expiresAt) {
      _bufferedCast = null;
      if (b.denyPayload) deny(b.slot, b.denyPayload);
      return;
    }
    if (b.kind === 'skill') {
      const chk = checkSkillCast(b.slot);
      if (!chk.ok) {
        if (!chk.bufferable) {
          _bufferedCast = null;
          if (chk.denyPayload) deny(b.slot, chk.denyPayload);
        }
        return;
      }
      _bufferedCast = null;
      const quickTap = !b.viaButton && !!b.keyCode && !keys.has(b.keyCode);
      executeSkillCast(b.slot, chk, b.viaButton, b.manual, b.keyCode, quickTap);
    } else {
      const chk = checkSpellCast(b.slot);
      if (!chk.ok) {
        if (!chk.bufferable) {
          _bufferedCast = null;
          if (chk.denyPayload) deny(b.slot, chk.denyPayload);
        }
        return;
      }
      _bufferedCast = null;
      executeSpellCast(b.slot, chk, b.viaButton, b.manual);
    }
  }

  /** aim for a summoner spell: cursor (+ nearest enemy id) on desktop, or auto-aim on touch / HUD button */
  function aimFor(viaButton, sp = null) {
    const pos = posNow(); if (!pos) return null;
    const m = me();
    const co = !!targetChampsActive;
    if (!viaButton && !autoAimWanted(pos)) {
      const em = effMouse();
      if (!em) {
        const d = getAimDir(m);
        const r = (sp && sp.range) || 420;
        return { x: pos.x + d.x * r, y: pos.y + d.y * r, id: null };
      }
      if (sp && sp.kind === 'blink' && Math.hypot(em.x - pos.x, em.y - pos.y) < MIN_AIM_DIST) {
        const d = getAimDir(m);
        const r = sp.range || 420;
        return { x: pos.x + d.x * r, y: pos.y + d.y * r, id: null };
      }
      let id = null;
      const champOnly = (sp && sp.kind === 'dot') || co;
      const hit = pick && ptrIn ? pickFiltered(ptrX, ptrY, champOnly) : null;
      if (hit && hit.unitId && isEnemyId(hit.unitId) && (!champOnly || isChampId(hit.unitId))) id = hit.unitId;
      else {
        const tg = nearestEnemy(em.x, em.y, 140, true) || (champOnly ? null : nearestEnemy(em.x, em.y, 140, false));
        if (tg) id = tg.id;
      }
      return { x: em.x, y: em.y, id };
    }
    const tg = nearestEnemy(pos.x, pos.y, 900, true) || (co ? null : nearestEnemy(pos.x, pos.y, 700, false));
    if (tg) return { x: tg.x, y: tg.y, id: tg.id };
    const d = getAimDir(m);
    return { x: pos.x + d.x * 400, y: pos.y + d.y * 400, id: null };
  }

  // ---- Desktop Quick-Cast / Indicator / Normal Cast arming ----
  function handleDesktopSkillDown(slot, code) {
    const cm = castModeFor(slot);
    if (cm === 'quick') {
      clearArmed();
      setAttackMoveArmed(false);
      tryCast(slot, false, null, code);
      return;
    }
    const chk = checkSkillCast(slot);
    if (!chk.ok && !chk.bufferable) {
      if (chk.denyPayload) deny(slot, chk.denyPayload);
      return;
    }
    const { sk } = chk;
    if (!sk) return;
    const inMode = sk.input || 'tap';
    // Hold / drag kits keep native hold-release flow in quick_indicator; arm for LMB press+drag+release in normal.
    if (inMode === 'hold' || inMode === 'drag') {
      if (cm === 'quick_indicator') {
        clearArmed();
        setAttackMoveArmed(false);
        tryCast(slot, false, null, code);
        return;
      }
      setAttackMoveArmed(false);
      armed = { slot, kind: 'skill', mode: 'normal', keyCode: code, isHoldDrag: true };
      return;
    }
    const isSelfOrToggle = sk.type === 'self' || sk.type === 'toggle' || NO_AIM_TYPES.has(sk.type);
    const hasArea = (sk.radius > 0) || (sk.range > 0) || !!(sk.rewind && sk.rewind.radius);
    if (isSelfOrToggle) {
      if (cm === 'quick_indicator' && !(sk.radius > 0)) {
        clearArmed();
        setAttackMoveArmed(false);
        tryCast(slot, false, null, code);
        return;
      }
      if (cm === 'normal' && (sk.type === 'toggle' || NO_AIM_TYPES.has(sk.type)) && !hasArea) {
        clearArmed();
        setAttackMoveArmed(false);
        tryCast(slot, false, null, code);
        return;
      }
    }
    setAttackMoveArmed(false);
    armed = { slot, kind: 'skill', mode: cm, keyCode: code, isHoldDrag: false };
  }

  function handleDesktopSpellDown(slot, code) {
    const cm = castModeFor(slot);
    if (cm === 'quick') {
      clearArmed();
      setAttackMoveArmed(false);
      spell(slot, false);
      return;
    }
    const chk = checkSpellCast(slot);
    if (!chk.ok && !chk.bufferable) {
      if (chk.denyPayload) deny(slot, chk.denyPayload);
      return;
    }
    setAttackMoveArmed(false);
    armed = { slot, kind: 'spell', mode: cm, keyCode: code, isHoldDrag: false };
  }

  // ---- touch drag-from-button aiming (HUD): isolated from desktop cast modes / attack-move / targetChamps ----
  function groundAt(cx, cy) { const r = getCanvasRect(); const h = pick ? pick(cx - r.left, cy - r.top) : null; return h && h.ground ? { x: h.ground.x, y: h.ground.y } : null; }
  function beginAim(slot, ev) {
    if (!canAct() || !'qwerdf'.includes(slot)) return false;
    aimSess = { slot, sx: ev.clientX, sy: ev.clientY, cx: ev.clientX, cy: ev.clientY, moved: false, world: null };
    if ('qwer'.includes(slot)) { const m = me(), sk = m && specFor(m, slot); if (sk && (sk.input === 'hold' || sk.input === 'drag')) tryCast(slot, true); }
    return true;
  }
  function moveAim(ev) {
    const s = aimSess; if (!s) return;
    s.cx = ev.clientX; s.cy = ev.clientY;
    if (!s.moved && Math.hypot(s.cx - s.sx, s.cy - s.sy) > AIM_DRAG_PX) { s.moved = true; if (held && held.slot === s.slot) held.auto = false; }
    if (s.moved) s.world = groundAt(s.cx, s.cy) || s.world;
  }
  function endAim(slot, ev, cancel) {
    const s = aimSess; if (!s || s.slot !== slot) return;
    if (ev) moveAim(ev);
    if (cancel) { aimSess = null; if (held && held.slot === slot) cancelHeld(); return; }
    const moved = s.moved, w = s.world;
    if (held && held.slot === slot) { release(slot, moved ? w : null); aimSess = null; return; }
    if (!moved || !w) { aimSess = null; if ('qwer'.includes(slot)) tryCast(slot, true); else spell(slot, true); return; }
    if ('qwer'.includes(slot)) tryCast(slot, false, w); else spell(slot, false, w);
    aimSess = null;
  }
  function upgrade(slot) {
    const m = me(); if (!canAct() || !m || !(m.skillPoints > 0) || !'qwer'.includes(slot)) return;
    send('upgrade', { slot });
  }
  function recall() {
    const m = me(); if (!canAct() || !m) return;
    if ((m.recallUntil || 0) > srvNow()) return;
    clearBufferedCast(); clearArmed(); setAttackMoveArmed(false);
    send('recall'); moveDest = null; movePath = null;
  }
  function vote(yes) {
    if (isSpectator() || !voteOpen || voteMine || source.kind === 'offline') return;
    voteMine = true; send('vote', { yes: !!yes });
  }

  // ---------------- tactical radial ping wheel ----------------
  function resolvePingAnchor(clientX, clientY) {
    if (hooks.minimapScreenToWorld) {
      const mmPos = hooks.minimapScreenToWorld(clientX, clientY);
      if (mmPos && Number.isFinite(mmPos.x) && Number.isFinite(mmPos.y)) {
        return { wx: mmPos.x, wy: mmPos.y, targetId: null, targetIsEnemyThreat: false, fromMinimap: true };
      }
    }
    const r = getCanvasRect();
    const sx = clientX - r.left;
    const sy = clientY - r.top;
    const hit = pick && sx >= 0 && sy >= 0 && sx <= r.width && sy <= r.height ? pick(sx, sy) : null;
    if (hit && hit.ground) {
      let targetId = null;
      let targetIsEnemyThreat = false;
      if (hit.unitId) {
        const e = entity(hit.unitId);
        const st = state();
        const isChamp = !!(st && st.champions && st.champions.get && st.champions.get(hit.unitId));
        const isStruct = !!(st && st.structures && st.structures.get && st.structures.get(hit.unitId));
        const isEpic = !!(e && (e.kind === 'deadline' || e.kind === 'golden' || e.kind === 'herald'));
        if (e && e.dead !== true && e.alive !== false && (isChamp || isStruct || isEpic)) {
          targetId = hit.unitId;
          if (isEpic || (e.team && e.team !== myTeam())) targetIsEnemyThreat = true;
        }
      }
      return { wx: hit.ground.x, wy: hit.ground.y, targetId, targetIsEnemyThreat, fromMinimap: false };
    }
    if (input.mouseWorld) {
      return { wx: input.mouseWorld.x, wy: input.mouseWorld.y, targetId: null, targetIsEnemyThreat: false, fromMinimap: false };
    }
    return null;
  }

  function openPingWheel(trigger, clientX, clientY, keyCode) {
    if (!canPing()) return false;
    const anchor = resolvePingAnchor(clientX, clientY);
    if (!anchor) return false;
    clearArmed();
    setAttackMoveArmed(false);
    pingSess = {
      trigger,
      keyCode: keyCode || null,
      sx0: clientX,
      sy0: clientY,
      wx0: anchor.wx,
      wy0: anchor.wy,
      targetId: anchor.targetId,
      targetIsEnemyThreat: anchor.targetIsEnemyThreat,
      mouseUsed: trigger === 'alt',
    };
    const pw = hooks.pingWheel;
    if (pw && typeof pw.open === 'function') pw.open(clientX, clientY, { allowCancel: true });
    return true;
  }

  function commitPingWheel(clientX, clientY) {
    const s = pingSess;
    if (!s) return;
    pingSess = null;
    const pw = hooks.pingWheel;
    let kind;
    if (pw && typeof pw.update === 'function') {
      kind = pw.update(clientX, clientY, { allowCancel: true });
      if (typeof pw.close === 'function') pw.close();
    } else {
      kind = resolvePingKindFallback(clientX - s.sx0, clientY - s.sy0);
    }
    if (kind === 'cancel') return;
    const dist = Math.hypot(clientX - s.sx0, clientY - s.sy0);
    if (dist < PING_DEADZONE_PX && kind === 'default' && s.targetIsEnemyThreat) {
      kind = 'danger';
    }
    const w = source.world;
    const clamped = w && w.clampToMap ? w.clampToMap(s.wx0, s.wy0) : { x: s.wx0, y: s.wy0 };
    const msg = { kind: kind || 'default', x: Math.round(clamped.x), y: Math.round(clamped.y) };
    if (s.targetId) msg.targetId = s.targetId;
    send('ping', msg);
  }

  function cancelPingWheel() {
    if (!pingSess) return false;
    pingSess = null;
    const pw = hooks.pingWheel;
    if (pw && typeof pw.close === 'function') pw.close();
    return true;
  }

  function resolveEmoteKindFallback(dx, dy) {
    if (Math.hypot(dx, dy) < 28) return 'mastery';
    const adx = Math.abs(dx), ady = Math.abs(dy);
    if (dy < 0 && ady >= adx) return 'lgtm';
    if (dx > 0 && adx >= ady) return 'shipit';
    if (dy > 0 && ady >= adx) return 'coffee';
    return 'hotfix';
  }

  function openEmoteWheel(clientX, clientY, keyCode) {
    if (mode === 'story' || isSpectator() || !canAct()) return false;
    const m = me();
    if (!m || m.dead) return false;
    if (now() - lastEmoteAt < EMOTE_CLIENT_THROTTLE_MS) return false;
    if (pingSess) cancelPingWheel();
    emoteSess = { keyCode: keyCode || null, sx0: clientX, sy0: clientY };
    const ew = hooks.emoteWheel;
    if (ew && typeof ew.open === 'function') ew.open(clientX, clientY, { allowCancel: false });
    return true;
  }

  function commitEmoteWheel(clientX, clientY) {
    const s = emoteSess;
    if (!s) return;
    emoteSess = null;
    const ew = hooks.emoteWheel;
    let kind;
    if (ew && typeof ew.update === 'function') {
      kind = ew.update(clientX, clientY, { allowCancel: false });
      if (typeof ew.close === 'function') ew.close();
    } else {
      kind = resolveEmoteKindFallback(clientX - s.sx0, clientY - s.sy0);
    }
    if (kind && kind !== 'cancel') triggerEmote(kind);
  }

  function cancelEmoteWheel() {
    if (!emoteSess) return false;
    emoteSess = null;
    const ew = hooks.emoteWheel;
    if (ew && typeof ew.close === 'function') ew.close();
    return true;
  }

  // ---------------- pointer ----------------
  function setPtr(ev) {
    rawClientX = ev.clientX;
    rawClientY = ev.clientY;
    const r = getCanvasRect();
    ptrX = ev.clientX - r.left; ptrY = ev.clientY - r.top;
    ptrType = ev.pointerType || 'mouse';
    ptrIn = ptrX >= 0 && ptrY >= 0 && ptrX <= r.width && ptrY <= r.height;
  }
  function refreshMouse() {
    if (!pick || !ptrIn) return;
    const h = pick(ptrX, ptrY);
    if (h && h.ground) input.mouseWorld = { x: h.ground.x, y: h.ground.y };
  }
  let rightHeld = false, touchHeld = false;

  // Capture-phase window listener so Alt+LMB ping works seamlessly over both canvas and minimap,
  // and Right-Click cancels an open ping wheel before reaching any underlying widget.
  const onWinPointerDownCapture = (ev) => {
    if (disposed) return;
    rawClientX = ev.clientX;
    rawClientY = ev.clientY;
    if (emoteSess) {
      if (ev.button === 2) {
        ev.preventDefault();
        ev.stopPropagation();
        cancelEmoteWheel();
        return;
      }
      if (ev.button === 0) {
        ev.preventDefault();
        ev.stopPropagation();
        commitEmoteWheel(ev.clientX, ev.clientY);
        return;
      }
    }
    if (pingSess) {
      if (ev.button === 2) {
        ev.preventDefault();
        ev.stopPropagation();
        cancelPingWheel();
        return;
      }
      if (ev.button === 0 && pingSess.trigger === 'key') {
        ev.preventDefault();
        ev.stopPropagation();
        pingSess.mouseUsed = true;
        return;
      }
    }
    if (ev.altKey && ev.button === 0 && ev.pointerType !== 'touch' && ev.pointerType !== 'pen') {
      const overMinimap = !!(hooks.minimapScreenToWorld && hooks.minimapScreenToWorld(ev.clientX, ev.clientY));
      if (overMinimap || ev.target === canvas) {
        primeAudio();
        if (openPingWheel('alt', ev.clientX, ev.clientY, null)) {
          ev.preventDefault();
          ev.stopPropagation();
        }
      }
    }
  };

  const onDown = (ev) => {
    if (disposed) return;
    primeAudio();
    setPtr(ev); refreshMouse();
    if (ev.button === 1) return; // middle: camera drag handled by Camera.js
    if (pingSess || emoteSess) return;

    const right = ev.button === 2, touch = ev.pointerType === 'touch' || ev.pointerType === 'pen';

    if (isSpectator()) {
      if (!right && !touch && !blocked()) {
        const hit = pick ? pick(ptrX, ptrY) : null;
        input.selectedId = (hit && hit.unitId) || null;
        if (hooks.select) hooks.select(input.selectedId);
      }
      return;
    }

    if (!canAct()) return;

    if (right) {
      if (held || (aimSess && aimSess.moved)) { cancelHeld(); aimSess = null; return; }
      if (attackMoveArmed) setAttackMoveArmed(false);
      if (armed) clearArmed();
    }

    const co = !!targetChampsActive;
    const hit = pickFiltered(ptrX, ptrY, co);
    const g = hit && hit.ground; if (!g) return;

    if (!right && !touch) {
      if (attackMoveArmed) {
        setAttackMoveArmed(false);
        attackMoveOrder(g.x, g.y);
        return;
      }
      if (armed) {
        if (armed.mode === 'normal') {
          const a = armed;
          armed = null;
          if (a.kind === 'skill') {
            const ok = tryCast(a.slot, false, g, a.keyCode);
            if (ok && a.isHoldDrag && held && held.slot === a.slot) held.mouseTrigger = true;
          } else {
            spell(a.slot, false, g);
          }
        }
        return;
      }
    }

    if (right && ev.shiftKey && !touch) {
      attackMoveOrder(g.x, g.y);
      return;
    }

    const picked = hit.unitId ? entity(hit.unitId) : null;
    const invulnEnemy = !co && !!(picked && picked.invulnerable && picked.team !== myTeam() && picked.alive !== false);
    const enemyId = hit.unitId && ((isEnemyId(hit.unitId) && (!co || isChampId(hit.unitId))) || invulnEnemy) ? hit.unitId : null;
    if (!right && !touch) {
      input.selectedId = hit.unitId || null;
      if (hooks.select) hooks.select(input.selectedId);
      if (enemyId) attackOrder(enemyId);
      return;
    }
    if (enemyId) { attackOrder(enemyId); return; }
    moveOrder(g.x, g.y, true);
    if (right) rightHeld = true; else touchHeld = true;
    dragAt = now();
  };

  function setCursor(c) {
    if (attackMoveArmed || targetChampsActive) {
      if (lastCursor !== '') { lastCursor = ''; canvas.style.cursor = ''; }
      return;
    }
    if (c !== lastCursor) { lastCursor = c; canvas.style.cursor = c; }
  }
  function clearHover() { if (hooks.setHover) hooks.setHover(null); setCursor(''); }
  const onMove = (ev) => {
    if (disposed) return;
    setPtr(ev);
    if (emoteSess) {
      const ew = hooks.emoteWheel;
      if (ew && typeof ew.update === 'function') ew.update(ev.clientX, ev.clientY, { allowCancel: false });
      return;
    }
    if (pingSess) {
      const pw = hooks.pingWheel;
      if (pw && typeof pw.update === 'function') pw.update(ev.clientX, ev.clientY, { allowCancel: true });
      return;
    }
    if (input.isHoverBlocked && input.isHoverBlocked()) {
      clearHover();
      return;
    }
    refreshMouse();
    const tNow = now();
    if (tNow - hoverAt < 50) return;
    hoverAt = tNow;
    const st = state();
    if (!ptrIn || !input.mouseWorld || !st || st.phase !== 'playing' || (input.isBlocked && input.isBlocked())) { clearHover(); return; }
    let hv = hooks.hoverPick ? hooks.hoverPick(input.mouseWorld.x, input.mouseWorld.y) : null;
    if (targetChampsActive && hv && hv.rel === 'enemy' && !isChampId(hv.id)) {
      const ch = nearestEnemy(input.mouseWorld.x, input.mouseWorld.y, CHAMP_PICK_RADIUS, true);
      hv = ch ? { id: ch.id, rel: 'enemy' } : null;
    }
    if (hooks.setHover) hooks.setHover(hv);
    setCursor(hv ? (hv.rel === 'ally' ? 'pointer' : 'crosshair') : '');
  };
  const onUp = (ev) => {
    if (pingSess && ev.button === 0 && (pingSess.trigger === 'alt' || pingSess.mouseUsed)) {
      commitPingWheel(ev.clientX, ev.clientY);
    }
    if (held && held.mouseTrigger && ev.button === 0) {
      setPtr(ev);
      const g = groundAt(ev.clientX, ev.clientY) || input.mouseWorld;
      release(held.slot, g);
    }
    if (ev.button === 2) rightHeld = false;
    touchHeld = false;
  };
  const onLeave = () => { ptrIn = false; clearHover(); };
  const onCtx = (ev) => ev.preventDefault();

  // ---------------- keyboard ----------------
  const typing = (ev) => { const el = ev.target; return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable); };
  const onKeyDown = (ev) => {
    if (disposed || typing(ev)) return;
    primeAudio();
    const code = ev.code;
    keys.add(code);

    if (code === 'Escape') {
      clearBufferedCast();
      if (cancelEmoteWheel()) return;
      if (cancelPingWheel()) return;
      if (attackMoveArmed) { setAttackMoveArmed(false); return; }
      if (clearArmed()) return;
      if (held) { cancelHeld(); return; }
      hooks.escape && hooks.escape();
      return;
    }
    if (code === 'Tab') {
      ev.preventDefault();
      if (!ev.repeat && !(input.isBlocked && input.isBlocked())) hooks.scoreboard && hooks.scoreboard(true);
      return;
    }
    if (input.isBlocked && input.isBlocked()) return;
    if (code === 'Enter') { hooks.chat && hooks.chat(); return; }

    // Spectator hotkeys: camera follow (1-5 Blue, 6-0 / Q-T Red), Space free-cam toggle, M mute.
    if (isSpectator()) {
      if (ev.repeat) return;
      if (code in SPEC_BLUE_KEYS) { followSpectatorSlot('blue', SPEC_BLUE_KEYS[code]); return; }
      if (code in SPEC_RED_KEYS) { followSpectatorSlot('red', SPEC_RED_KEYS[code]); return; }
      if (code === 'Space') { ev.preventDefault(); toggleSpectatorFreeCam(); return; }
      if (code === 'KeyM') {
        try {
          const muted = AudioManager.toggleMute();
          SaveManager.setMuted(muted);
          toast(muted ? { icon: 'soundOff', text: 'Muted' } : { icon: 'soundOn', text: 'Sound on' });
        } catch (_) { /* ignore */ }
      }
      return;
    }

    const action = codeToAction[code] || '';
    if (ev.ctrlKey && (code === 'Digit6' || code === 'Numpad6')) {
      ev.preventDefault();
      ev.stopPropagation();
      if (!ev.repeat) triggerEmote('mastery');
      return;
    }
    if (ev.ctrlKey && (action === 'q' || action === 'w' || action === 'e' || action === 'r')) {
      ev.preventDefault(); ev.stopPropagation();
      if (!ev.repeat) upgrade(action);
      return;
    }
    if (ev.repeat) return;

    if (code === 'Space') ev.preventDefault();

    // Live player ally camera hotkeys (F2-F5 focus teammates 1..4; F1 stays bound to Controls Cheatsheet in hud.js).
    if (!ev.ctrlKey && !ev.altKey && !ev.metaKey && (code in ALLY_CAM_KEYS)) {
      ev.preventDefault();
      focusAllySlot(ALLY_CAM_KEYS[code], code);
      return;
    }

    switch (action) {
      case 'q': case 'w': case 'e': case 'r':
        if (ev.shiftKey || ev.ctrlKey) { ev.preventDefault(); ev.stopPropagation(); upgrade(action); }
        else handleDesktopSkillDown(action, code);
        break;
      case 'd': case 'f':
        handleDesktopSpellDown(action, code);
        break;
      case 'attackMove':
        if (canAct()) {
          clearArmed();
          cancelHeld();
          setAttackMoveArmed(true);
        }
        break;
      case 'targetChamps':
        if (settings.targetChampsMode === 'toggle') setTargetChampsActive(!targetChampsActive);
        else setTargetChampsActive(true);
        break;
      case 'info': hooks.info && hooks.info(); break;
      case 'recall': recall(); break;
      case 'shop': hooks.shop && hooks.shop(); break;
      case 'attackNearest': attackNearest(false); break;
      case 'stop': stop(); break;
      case 'itemActive': if (canAct()) send('active', {}); break;
      case 'ward': if (canAct() && input.mouseWorld) send('ward', { x: input.mouseWorld.x, y: input.mouseWorld.y }); break;
      case 'ping':
        if (!pingSess) openPingWheel('key', rawClientX, rawClientY, code);
        break;
      case 'emote':
        if (mode !== 'story' && !emoteSess && !pingSess) openEmoteWheel(rawClientX, rawClientY, code);
        break;
      case 'camLock':
        if (!ev.altKey) toggleCamLock();
        break;
      default:
        if (code === 'KeyM') {
          try {
            const muted = AudioManager.toggleMute();
            SaveManager.setMuted(muted);
            toast(muted ? { icon: 'soundOff', text: 'Muted' } : { icon: 'soundOn', text: 'Sound on' });
          } catch (_) { /* ignore */ }
        }
        break;
    }
  };

  const onKeyUp = (ev) => {
    const code = ev.code;
    keys.delete(code);
    if (code === 'Tab') { ev.preventDefault(); hooks.scoreboard && hooks.scoreboard(false); }
    if (emoteSess && code === emoteSess.keyCode) {
      commitEmoteWheel(rawClientX, rawClientY);
    }
    if (pingSess && pingSess.trigger === 'key' && code === pingSess.keyCode) {
      commitPingWheel(rawClientX, rawClientY);
    }
    if (armed && armed.mode === 'quick_indicator' && code === armed.keyCode) {
      const a = armed;
      armed = null;
      refreshMouse();
      const manual = (ptrIn && ptrType === 'mouse' && input.mouseWorld) ? input.mouseWorld : null;
      if (a.kind === 'skill') tryCast(a.slot, false, manual, code);
      else spell(a.slot, false, manual);
    }
    if (held && !held.mouseTrigger && (held.keyCode ? code === held.keyCode : code === keybinds[held.slot])) {
      release(held.slot);
    }
    if (allyCamKey && code === allyCamKey) {
      allyCamKey = null;
      const m = me();
      const c = cam();
      // While alive, releasing F2-F5 ends ally peek; while dead, stay on the chosen ally until respawn or center-cam.
      if (m && !m.dead && c && typeof c.setFollowId === 'function') {
        c.setFollowId(null);
      }
    }
    if (!isSpectator() && codeToAction[code] === 'targetChamps' && settings.targetChampsMode !== 'toggle') {
      setTargetChampsActive(false);
    }
  };

  const onBlur = () => {
    clearBufferedCast();
    if (allyCamKey) {
      allyCamKey = null;
      const m = me();
      const c = cam();
      if (m && !m.dead && c && typeof c.setFollowId === 'function') c.setFollowId(null);
    }
    cancelEmoteWheel();
    cancelPingWheel();
    clearArmed();
    setAttackMoveArmed(false);
    cancelHeld();
    aimSess = null;
    keys.clear();
    rightHeld = touchHeld = false;
    if (settings.targetChampsMode !== 'toggle') setTargetChampsActive(false);
    hooks.scoreboard && hooks.scoreboard(false);
  };
  const onVisChange = () => {
    if (typeof document !== 'undefined' && document.hidden) onBlur();
  };

  // ---------------- prediction ----------------
  function snapPred(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    moveDest = null; movePath = null; dashUntil = 0;
    if (input.pred) { input.pred.x = x; input.pred.y = y; }
    else input.pred = { x, y };
    snapHoldUntil = now() + SNAP_HOLD_MS;
    snapHoldX = x;
    snapHoldY = y;
  }
  function predict(c, dt, tNow) {
    if (c.dead) { input.pred = { x: c.x, y: c.y }; moveDest = null; movePath = null; dashUntil = 0; snapHoldUntil = 0; return; }
    if (!input.pred) input.pred = { x: c.x, y: c.y };
    const p = input.pred, sn = srvNow(), w = source.world, nav = w && w.nav;
    const prevX = p.x, prevY = p.y;
    if (snapHoldUntil > tNow) {
      if (Math.hypot(c.x - snapHoldX, c.y - snapHoldY) <= PRED_SNAP_PX) snapHoldUntil = 0;
    } else {
      snapHoldUntil = 0;
    }
    const err = Math.hypot(c.x - p.x, c.y - p.y);
    if (tNow < dashUntil) {
      if (moveDest) { dashUntil = 0; }
      else { const k = approach(dt, 28); p.x += (c.x - p.x) * k; p.y += (c.y - p.y) * k; return; }
    }
    if (snapHoldUntil <= tNow && err > PRED_SNAP_PX) { p.x = c.x; p.y = c.y; if (err > 400) { moveDest = null; movePath = null; } return; }
    const canMove = !((c.stunnedUntil || 0) > sn) && !((c.rootedUntil || 0) > sn) && !((c.recallUntil || 0) > sn) && !ccForced(c);
    if (moveDest && canMove) {
      // Online TeamRoom already bakes (1 - slow) into synced c.ms; OfflineSim applies slowPct during movement.
      const slow = !isOnlineSource() && (c.slowUntil || 0) > sn ? 1 - Math.min(90, c.slowPct || 0) / 100 : 1;
      let step = Math.max(0, (c.ms || 330) * slow) * dt;
      for (let guard = 0; guard < 4 && moveDest && step > 0; guard++) {
        const wp = movePath && movePath.length ? movePath[0] : moveDest;
        const dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy);
        if (d <= step) {
          if (nav && nav.moveSlide) { const m = nav.moveSlide(p.x, p.y, wp.x, wp.y, CHAMP_RADIUS); p.x = m.x; p.y = m.y; }
          else { p.x = wp.x; p.y = wp.y; }
          step -= d;
          if (movePath && movePath.length) movePath.shift();
          if (!movePath || !movePath.length) { moveDest = null; movePath = null; }
        } else {
          const nx = p.x + (dx / d) * step, ny = p.y + (dy / d) * step;
          if (nav && nav.moveSlide) { const m = nav.moveSlide(p.x, p.y, nx, ny, CHAMP_RADIUS); p.x = m.x; p.y = m.y; }
          else { p.x = nx; p.y = ny; }
          step = 0;
        }
      }
      if (snapHoldUntil <= tNow && err > 60) {
        const k = approach(dt, 2), bx = p.x + (c.x - p.x) * k, by = p.y + (c.y - p.y) * k;
        if (nav && nav.moveSlide) { const m = nav.moveSlide(p.x, p.y, bx, by, CHAMP_RADIUS); p.x = m.x; p.y = m.y; }
        else { p.x = bx; p.y = by; }
      }
    } else if (snapHoldUntil <= tNow) {
      const k = approach(dt, 9), bx = p.x + (c.x - p.x) * k, by = p.y + (c.y - p.y) * k;
      if (nav && nav.moveSlide) { const m = nav.moveSlide(p.x, p.y, bx, by, CHAMP_RADIUS); p.x = m.x; p.y = m.y; }
      else { p.x = bx; p.y = by; }
    }
    if (nav && nav.isBlocked && nav.isBlocked(p.x, p.y, CHAMP_RADIUS)) { const q = nav.pushOut(p.x, p.y, CHAMP_RADIUS); p.x = q.x; p.y = q.y; }
    if (Math.hypot(p.x - prevX, p.y - prevY) > 1) updateAimDir(p.x - prevX, p.y - prevY, false);
  }

  // ---------------- source messages ----------------
  const sub = (type, fn) => { try { const off = source.on(type, (m) => { if (!disposed) fn(m || {}); }); if (off) subs.push(off); } catch (_) { /* ignore */ } };
  sub('fx', (m) => {
    const mine = m.sid === source.localId, tNow = now();
    switch (m.k) {
      case 'dash': if (mine) {
        if (Number.isFinite(m.x1) && Number.isFinite(m.y1)) {
          if (Number.isFinite(m.x0) && Number.isFinite(m.y0)) updateAimDir(m.x1 - m.x0, m.y1 - m.y0, false);
          snapPred(m.x1, m.y1);
        } else {
          moveDest = null; movePath = null; dashUntil = tNow + DASH_SETTLE_MS;
        }
      } break;
      case 'blink': if (mine) {
        if (Number.isFinite(m.x0) && Number.isFinite(m.y0) && Number.isFinite(m.x1) && Number.isFinite(m.y1)) updateAimDir(m.x1 - m.x0, m.y1 - m.y0, false);
        snapPred(m.x1, m.y1);
      } break;
      case 'spell': if (mine && m.spell === 'flash') {
        if (Number.isFinite(m.x0) && Number.isFinite(m.y0) && Number.isFinite(m.x1) && Number.isFinite(m.y1)) updateAimDir(m.x1 - m.x0, m.y1 - m.y0, false);
        snapPred(m.x1, m.y1);
      } break;
      case 'tp': if (m.id === source.localId) snapPred(m.x1, m.y1); break;
      case 'rewind': { const e = Array.isArray(m.list) ? m.list.find((q) => q && q.id === source.localId) : null; if (e) snapPred(e.x1, e.y1); break; }
      case 'reload': if (mine) { if (Number.isFinite(m.x1) && Number.isFinite(m.y1)) snapPred(m.x1, m.y1); else { moveDest = null; movePath = null; dashUntil = tNow + DASH_SETTLE_MS; } } break;
      default: break;
    }
  });
  sub('vote', (m) => {
    if (!Number.isFinite(m.endsAt)) return;
    if (m.mine === true) voteMine = true; else if (m.mine === false) voteMine = false; else if (input._voteEnds !== m.endsAt) voteMine = false;
    input._voteEnds = m.endsAt; voteOpen = true;
  });
  sub('voteEnd', () => { voteOpen = false; voteMine = false; input._voteEnds = 0; });

  // ---------------- aim preview (ground meshes, aim.js) ----------------
  let aim = null, aimTried = 0;
  function getAim(tNow) {
    if (aim || tNow - aimTried < 500) return aim;
    aimTried = tNow;
    const sc = (window.__three && window.__three.renderer && window.__three.renderer.scene) || null;
    if (sc) { try { aim = createAim({ THREE, scene: sc }); } catch (e) { console.warn('[Input] aim preview', e); } }
    return aim;
  }
  function updatePreview(tNow, m) {
    const A = getAim(tNow); if (!A) return;
    const pos = posNow(), fl = aimFlash && tNow < aimFlash.until ? aimFlash : null;
    const slot = held ? held.slot : (aimSess && aimSess.moved) ? aimSess.slot : armed ? armed.slot : (hoverSlot || (fl && fl.slot));
    const sk = m && !m.dead && pos && slot && 'qwer'.includes(slot) ? specFor(m, slot) : null;
    A.begin();
    if (sk) {
      const live = !!held || !!(aimSess && aimSess.moved) || !!armed || !!hoverSlot;
      const a = live ? 1 : Math.max(0, (fl.until - tNow) / 260);
      const nav = source.world && source.world.nav, kit = parseKitTags(m.buffs), em = effMouse();
      if (held && held.mode === 'drag') {
        A.drawDrag(sk, pos, { x: held.ax, y: held.ay }, held.auto || !em ? { x: held.ax, y: held.ay } : em, 1);
      } else if (armed && sk.type === 'self' && !sk.radius && !sk.range) {
        A.drawSelf(pos, 110, sk.color ?? 0x39c2ff, a);
      } else if (!(sk.range === undefined && !sk.radius && !sk.obj && !sk.charge && !sk.grapple && !sk.arena && !sk.summon && !sk.attach && !(sk.rewind && sk.rewind.radius))) {
        const charge = held && held.slot === slot && held.mode === 'hold' && sk.hold && sk.hold.maxMs > 0
          ? Math.max(0, Math.min(1, (tNow - held.since) / sk.hold.maxMs)) : null;
        let tg = null, tpos = null;
        if (!live) tg = fl;
        else if (armed) tg = resolveDesktopAim(sk, pos, m, em);
        else if (autoAimWanted(pos) || (hoverSlot && !held)) tg = autoAim(sk, pos, targetChampsActive);
        else tg = resolveDesktopAim(sk, pos, m, em);
        if (tg) {
          const tid = live ? tg.id : fl.id; const te = tid ? entity(tid) : null;
          const champOnly = sk.targets === 'enemyChamp' || (sk.type === 'target' && targetChampsActive);
          const needsEnemy = sk.type === 'target' || sk.type === 'arena' || (sk.type === 'grapple' && sk.grapple && sk.grapple.mode === 'champ') || (sk.type === 'dash' && sk.toTarget);
          const needsAlly = sk.targets === 'ally' || sk.type === 'swap' || sk.type === 'attach';
          if (te) tpos = { x: te.x, y: te.y };
          else if (needsEnemy && tg) { const tn = targetNear(tg.x, tg.y, champOnly, sk, pos); if (tn) tpos = tn; }
          else if (needsAlly && tg) { const al = allyNear(tg.x, tg.y, sk.range, pos, !!sk.toStruct); if (al) tpos = al; }
          A.drawSkill(sk, pos, tg, { alpha: a, nav, kit, targetPos: tpos, charge });
        } else {
          A.drawSkill(sk, pos, null, { alpha: a, nav, kit, charge });
        }
      }
    } else if (m && !m.dead && pos && slot === 'aa') {
      const def = CHAMPIONS[m.champ];
      const kit = parseKitTags(m.buffs);
      const stMods = def && def.kit && def.kit.stance && def.kit.stance.mods && kit.stance ? def.kit.stance.mods[kit.stance] : null;
      const aaRange = (stMods && Number(stMods.range) > 0) ? Number(stMods.range) : (Number(m.range) || (def && def.base && Number(def.base.range)) || 300);
      A.drawAaRange(pos, aaRange, 0x0ac8b9, 0.92, effMouse());
    } else if (m && !m.dead && pos && (slot === 'd' || slot === 'f')) {
      const spId = m['spell' + slot.toUpperCase()];
      const sp = spId && SPELLS[spId];
      if (sp) {
        const live = !!(aimSess && aimSess.moved) || !!armed || !!hoverSlot;
        const a = live ? 1 : (fl ? Math.max(0, (fl.until - tNow) / 260) : 1);
        const nav = source.world && source.world.nav, em = effMouse();
        if (sp.kind === 'blink') {
          const tg = !live && fl ? fl : (armed ? resolveDesktopAim({ type: 'blink', range: sp.range || 420 }, pos, m, em) : (autoAimWanted(pos) || (hoverSlot && !held) ? aimFor(true, sp) : resolveDesktopAim({ type: 'blink', range: sp.range || 420 }, pos, m, em)));
          A.drawSkill({ type: 'blink', range: sp.range || 420, color: sp.color ?? 0xffe066 }, pos, tg, { alpha: a, nav });
        } else if (sp.kind === 'heal') {
          A.drawSelf(pos, sp.radius || 750, sp.color ?? 0x7ed957, a);
        } else if (sp.kind === 'haste' || sp.kind === 'shield') {
          A.drawSelf(pos, 110, sp.color ?? 0x39c2ff, a);
        } else if (sp.kind === 'dot' || sp.kind === 'smite') {
          const tg = !live && fl ? fl : (armed ? (em || aimFor(false, sp)) : (autoAimWanted(pos) || (hoverSlot && !held) ? aimFor(true, sp) : (em || aimFor(false, sp))));
          let tpos = null;
          if (tg) {
            const tid = tg.id; const te = tid ? entity(tid) : null;
            if (te) tpos = { x: te.x, y: te.y };
            else {
              const champOnly = sp.kind === 'dot' || targetChampsActive;
              const tn = nearestEnemy(tg.x, tg.y, 160, champOnly);
              if (tn) tpos = tn;
            }
          }
          A.drawSkill({ type: 'target', range: sp.range || 500, color: sp.color ?? 0xff7a1a }, pos, tg, { alpha: a, nav, targetPos: tpos });
        }
      }
    } else if (attackMoveArmed && m && !m.dead && pos) {
      A.drawAaRange(pos, m.range || 300, 0xff5e5e, 0.9, effMouse());
    }
    A.end();
  }

  // ---------------- per-frame ----------------
  input.update = function update(dtSec) {
    if (disposed) return;
    const tNow = now(), dt = Math.min(0.1, Math.max(0, dtSec || 0));
    flush(tNow);
    const m = me();
    if (m) {
      if (wasDead && !m.dead && !allyCamKey && !isSpectator()) {
        const c = cam();
        if (c && typeof c.setFollowId === 'function' && typeof c.getFollowId === 'function' && c.getFollowId() != null) {
          c.setFollowId(null);
        }
      }
      wasDead = !!m.dead;
      predict(m, dt, tNow);
      if (camera) { camera.userData = camera.userData || {}; camera.userData.pred = input.pred; camera.userData.dead = !!m.dead; }
    } else {
      wasDead = false;
      input.pred = null;
    }
    if (!(input.isHoverBlocked && input.isHoverBlocked())) refreshMouse();
    if (!m || m.dead || blocked() || isSpectator()) {
      clearBufferedCast();
      if (armed) clearArmed();
      if (attackMoveArmed) setAttackMoveArmed(false);
    } else {
      processBufferedCast(tNow, m);
    }
    if (isSpectator() && targetChampsActive) setTargetChampsActive(false);
    if (emoteSess && (isSpectator() || blocked() || !m || m.dead)) cancelEmoteWheel();
    if (pingSess && (isSpectator() || blocked())) cancelPingWheel();
    if (held && (!m || m.dead || (m.stunnedUntil || 0) > srvNow() || ccForced(m) || blocked())) {
      cancelHeld(!(m && (m.dead || (m.stunnedUntil || 0) > srvNow())));
    }
    if (aimSess && aimSess.moved) { aimSess.world = groundAt(aimSess.cx, aimSess.cy) || aimSess.world; }
    updatePreview(tNow, m);

    if ((rightHeld || touchHeld) && ptrIn && canAct() && tNow - dragAt > DRAG_ORDER_MS) {
      dragAt = tNow;
      const co = !!targetChampsActive;
      const h = pickFiltered(ptrX, ptrY, co);
      if (h && h.ground && !(h.unitId && isEnemyId(h.unitId) && (!co || isChampId(h.unitId)))) moveOrder(h.ground.x, h.ground.y, false);
    }

    const ax = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), ay = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    if ((ax || ay) && m && canAct()) {
      sticking = true;
      if (tNow - stickAt > STICK_ORDER_MS) { stickAt = tNow; const l = Math.hypot(ax, ay), p = posNow(); moveOrder(p.x + (ax / l) * 260, p.y + (ay / l) * 260, false); }
    } else if (sticking) { sticking = false; if (canAct()) order({ type: 'stop' }); moveDest = null; }
  };

  // ---------------- public hooks for HUD ----------------
  input.minimapTap = (x, y) => { if (canAct()) moveOrder(x, y, true); };
  input.minimapView = (x, y, phase) => { const c = cam(); if (!c) return; if (phase === 'up') c.endPeek(); else c.panTo(x, y); };
  input.beginAim = beginAim; input.moveAim = moveAim; input.endAim = endAim; input.release = release;
  input.cancelAim = () => { clearBufferedCast(); cancelHeld(); clearArmed(); setAttackMoveArmed(false); aimSess = null; };
  input.clearBufferedCast = clearBufferedCast;
  input.focusAlly = (idx) => focusAllySlot(idx, null);
  function setHoverSlot(slot) {
    hoverSlot = slot && (slot === 'aa' || 'qwerdf'.includes(slot)) ? slot : null;
    if (!hoverSlot && !held && !armed && !attackMoveArmed && !(aimSess && aimSess.moved) && aim) {
      aim.begin();
      aim.end();
    }
  }
  input.setHoverSlot = setHoverSlot;
  input.hoverSlot = setHoverSlot;
  input.applySettings = applySettings;
  input.toggleCamLock = toggleCamLock;
  input.heldInfo = () => held && { slot: held.slot, mode: held.mode, since: Date.now() - (now() - held.since), spec: held.spec };
  input.cast = cast; input.spell = spell; input.upgrade = upgrade; input.recall = recall;
  input.attackNearest = (viaButton = true) => attackNearest(viaButton);
  input.attackObjective = attackObjective;
  input.triggerEmote = triggerEmote;
  input.getEmoteCooldownMs = () => Math.max(0, (R.EMOTE_COOLDOWN_MS || 4000) - (now() - lastEmoteAt));
  input.setTargetChampsOnly = (on) => { setTargetChampsActive(on); return targetChampsActive; };
  input.toggleTargetChampsOnly = () => { setTargetChampsActive(!targetChampsActive); return targetChampsActive; };
  input.isTargetChampsOnly = () => !!targetChampsActive;
  input.getTargetChampsOnly = () => !!targetChampsActive;
  input.placeWardAuto = placeWardAuto;
  input.getCameraFocusWorld = getCameraFocusWorld;
  input.sendTouchPing = sendTouchPing;
  input.stop = stop; input.vote = vote;

  addEventListener('pointerdown', onWinPointerDownCapture, true);
  canvas.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('contextmenu', onCtx);
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', onBlur);
  addEventListener('resize', onWinResize);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisChange);
  const webGuard = installWebShortcutGuard({
    isMatchActive: () => {
      const st = state();
      return !!(st && st.phase === 'playing');
    },
  });

  input.dispose = function dispose() {
    if (disposed) return; disposed = true;
    clearBufferedCast();
    allyCamKey = null;
    try { webGuard.dispose(); } catch (_) { /* ignore */ }
    cancelEmoteWheel();
    cancelPingWheel();
    clearArmed();
    if (attackMoveArmed) { attackMoveArmed = false; }
    if (targetChampsActive) {
      targetChampsActive = false;
      try { if (hooks.setTargetChampsOnly) hooks.setTargetChampsOnly(false); } catch (_) { /* ignore */ }
      try { if (hooks.onTargetChampsOnly) hooks.onTargetChampsOnly(false); } catch (_) { /* ignore */ }
    }
    syncCursorClasses();
    clearHover();
    removeEventListener('pointerdown', onWinPointerDownCapture, true);
    canvas.removeEventListener('pointerdown', onDown);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('contextmenu', onCtx);
    removeEventListener('keydown', onKeyDown);
    removeEventListener('keyup', onKeyUp);
    removeEventListener('blur', onBlur);
    removeEventListener('resize', onWinResize);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisChange);
    if (typeof offSettings === 'function') { try { offSettings(); } catch (_) { /* ignore */ } }
    if (aim) { try { aim.dispose(); } catch (_) { /* ignore */ } aim = null; }
    for (const off of subs) { try { off(); } catch (_) { /* ignore */ } }
    subs.length = 0; pendingOrder = null; pendingCast = null; castQueue = []; pendingSpell = null; spellQueue = [];
  };
  return input;
}

export default createInput;

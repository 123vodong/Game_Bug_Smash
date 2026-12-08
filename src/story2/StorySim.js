// src/story2/StorySim.js — Story Mode 2.0 world: OfflineSim (champions, skills, damage, knockback,
// zones, pets, bushes) on a story floor, with the adventure layer on top.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
//
// Same interface as OfflineSim (TeamModeScene drives it): state · receive(type, msg) · update(dt) ·
// emit(type, payload) · debug(cmd, …). Extra:
//   receive('talk', { id })   talk to an NPC champion within reach (it may join the party)
//   emit('story', m)          m.k: 'say' · 'door' · 'join' · 'pickup' · 'objective' · 'cleared'
//                             · 'bossSpawn' · 'bossPhase' · 'bossTelegraph' · 'bossSlam' · 'bossDown' · 'combatHit'
//   story                     { doors, pickups, rooms, keys, smashed, allies, objective, optional, room, cleared }
//
// Teams: the party is 'blue' (you + allies + not-yet-met NPCs, which are invulnerable and idle);
// bugs, nests, and bosses are 'red' units with `_story` set. No waves, towers, camps or epics.
import { OfflineSim } from '../entities/moba/OfflineSim.js';
import * as B1 from '../entities/moba/OfflineBatch1.js';
import * as B2 from '../entities/moba/OfflineBatch2.js';
import * as R from '../../shared/moba/rules.js';
import { ITEMS } from '../../shared/moba/items.js';
import { CHAMPIONS, CHAMPION_IDS } from '../../shared/moba/champions.js';
import { CHAMP_RADIUS, distToSeg } from '../../shared/moba/map.js';
import { STORY_BUGS } from './bugs.js';

const DOOR_W = 54;                 // a closed door's wall thickness
const TALK_RANGE = 320;
const PICKUP_RANGE = 85;
const PICKUP_MAGNET_RANGE = 185;
const PICKUP_MAGNET_SPEED = 340;
const BOSS_ADD_CAP = 4;
const LOCKIN_INSET = 140;          // you must be this far inside a room before its lock-in doors close
const KEY_DOOR_RANGE = 300;
const ALLY_FOLLOW = 300, ALLY_STOP = 170, ALLY_FIGHT = 650, ALLY_TELEPORT = 1700;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inRect = (r, x, y, inset = 0) => x >= r[0] + inset && y >= r[1] + inset && x <= r[0] + r[2] - inset && y <= r[1] + r[3] - inset;
const toDropList = (drops) => (!drops ? [] : (Array.isArray(drops) ? drops : [drops]));
const hasKeyDrop = (drops, key) => toDropList(drops).some((d) => d && d.kind === 'keycard' && (d.key || 'blue') === key);

export class StorySim extends OfflineSim {
  constructor({ floor, world, champ, name, emit, spells = null, hat = '', carryOver = null }) {
    super({ champ, name, emit, lobbyMs: 0, spells, hat, world });
    this.floor = floor;
    this.state.structures.clear();                 // no towers / cores on a story floor
    const me = this.state.champions.get(this.localId);
    me.x = floor.spawn.x; me.y = floor.spawn.y;
    const prevLv = me.level;
    const floorLv = Math.max(1, Math.min(R.MAX_LEVEL, floor.startLevel || 1));
    const carryLv = carryOver && Number.isFinite(Number(carryOver.level)) ? Math.round(Number(carryOver.level)) : 0;
    me.level = Math.max(1, Math.min(R.MAX_LEVEL, Math.max(floorLv, carryLv)));
    me.xp = R.XP_TABLE[me.level - 1];
    me.skillPoints = (me.skillPoints || 0) + Math.max(0, me.level - prevLv);
    if (carryOver && Array.isArray(carryOver.items)) {
      const valid = carryOver.items.filter((id) => typeof id === 'string' && id && ITEMS[id] && !ITEMS[id].consumable).slice(0, R.INVENTORY_SLOTS);
      me.items = Array.from({ length: R.INVENTORY_SLOTS }, (_, i) => valid[i] || '');
    }
    this._recalc(me, true);
    const baseGold = Number.isFinite(floor.startGold) ? floor.startGold : R.START_GOLD;
    const carryGold = carryOver && Number.isFinite(Number(carryOver.gold)) ? Math.max(0, Math.round(Number(carryOver.gold))) : 0;
    me.gold = Math.max(baseGold, carryGold);
    this.story = {
      doors: floor.doors.map((d) => ({ ...d, state: d.kind === 'keycard' || d.kind === 'boss' ? 'locked' : 'open' })),
      pickups: floor.pickups.map((p, i) => ({ ...p, id: `pk${i}`, x: p.at.x, y: p.at.y, taken: false })),
      rooms: floor.rooms, keys: new Set(), smashed: 0, allies: [], objective: '', optional: '',
      room: '', seen: new Set(), locked: new Set(), cleared: false, startedAt: 0,
    };
    this._lockedSayAt = 0;
    for (const d of this.story.doors) if (d.state !== 'open') this._doorNav(d, true);
  }

  // ───────────────────────── client messages ─────────────────────────
  receive(type, m = {}) {
    if (type === 'talk') { if (this.state.phase === 'playing') this._talk(String(m.id || '')); return; }
    super.receive(type, m);
  }

  debug(cmd, a, b, c) {
    const me = this.state.champions.get(this.localId);
    if (cmd === 'clearRoom') { // harness: smash every bug + nest + spawned boss in a room
      for (let pass = 0; pass < 6; pass++) {
        const list = [...this.state.units.values()].filter((u) => u.alive && u._story && u._room === a);
        if (!list.length) break;
        for (const u of list) this._kill(u, me);
      }
      return true;
    }
    if (cmd === 'spawnBoss') { // harness: spawn boss_pm | boss_legacy | boss_deadline at (x, y)
      const kind = STORY_BUGS[a]?.boss ? a : 'boss_pm';
      const bx = Number.isFinite(b) ? b : (me ? me.x + 240 : this.floor.spawn.x + 240);
      const by = Number.isFinite(c) ? c : (me ? me.y : this.floor.spawn.y);
      const room = this._roomAt(bx, by)?.id || '';
      const boss = this._spawnBoss(kind, bx, by, room, null);
      this._objective();
      return boss ? boss.id : false;
    }
    if (cmd === 'key') { this.story.keys.add(String(a || 'blue')); this._objective(); return true; }
    if (cmd === 'tpTo') { // harness: next to an NPC / a door (b = y offset, default +160) / a pickup / the exit
      let p = null;
      const ch = this.state.champions.get(a), d = this.story.doors.find((x) => x.id === a), pk = this.story.pickups.find((x) => x.id === a);
      if (a === 'exit') p = { x: this.floor.exit.x, y: this.floor.exit.y };
      else if (ch) p = { x: ch.x, y: ch.y + 140 };
      else if (d) p = { x: (d.x1 + d.x2) / 2, y: (d.y1 + d.y2) / 2 + (Number.isFinite(b) ? b : 160) };
      else if (pk) p = { x: pk.x, y: pk.y };
      if (!p) return false;
      const q = this.nav.nearestFree(p.x, p.y, CHAMP_RADIUS);
      me.x = q.x; me.y = q.y; me._order = null; me._nav = null;
      return true;
    }
    return super.debug(cmd, a, b);
  }

  // ───────────────────────── setup ─────────────────────────
  _start() {
    const st = this.state, f = this.floor;
    st.phase = 'playing'; st.startedAt = this.t; this.story.startedAt = this.t;
    f.packs.forEach((p, i) => {
      for (let k = 0; k < p.n; k++) {
        const a = (k / Math.max(1, p.n)) * Math.PI * 2, r = p.n > 1 ? 70 : 0;
        const q = this.nav.nearestFree(p.at.x + Math.cos(a) * r, p.at.y + Math.sin(a) * r, 22);
        this._addStoryUnit(p.kind, q.x, q.y, p.room, `pack${i}`);
      }
    });
    for (const n of f.nests) {
      const id = this._addStoryUnit('nest', n.at.x, n.at.y, n.room, null);
      const u = st.units.get(id); u._nest = n; u._spawnAt = 0; u._spawnIdx = 0;
    }
    for (const b of f.bosses || []) {
      this._spawnBoss(b.kind, b.at.x, b.at.y, b.room, b.drops || null);
    }
    const mine = st.champions.get(this.localId)?.champ;
    this._who = {};   // NPC lines are written for the floor's champion; a stand-in speaks them instead
    for (const n of f.npcs) {
      const champ = this._npcChamp(n, mine);
      if (champ !== n.champ) this._who[n.champ] = champ;
      const name = champ === n.champ ? (n.name || CHAMPIONS[champ].name) : CHAMPIONS[champ].name;
      const c = this._addChamp(n.id, 'blue', champ, name || 'Coworker', true, CHAMPIONS[champ].lane);
      const prevLv = c.level;
      c.x = n.at.x; c.y = n.at.y; c._npc = true; c.invulnerable = true; c.level = st.champions.get(this.localId).level;
      c.xp = R.XP_TABLE[c.level - 1];
      c.skillPoints = (c.skillPoints || 0) + Math.max(0, c.level - prevLv);
      this._autoSpendSkills(c);
      this._recalc(c, true);
    }
    st.champions.forEach((c) => this._spawnPet(c));
    this._say(f.script?.intro);
    this._objective();
    this.emit('announce', { title: f.name, sub: `${f.clock} · Story Mode`, color: '#ffd23f', big: true });
  }

  _addStoryUnit(kind, x, y, room, pack) {
    const sp = STORY_BUGS[kind] || STORY_BUGS.bug_null;
    const id = this._addUnit({ x, y, team: 'red', kind, hp: sp.hp, spec: { ...sp }, home: { x, y } });
    const u = this.state.units.get(id);
    u._story = true; u._room = room || ''; u._pack = pack || '';
    return id;
  }

  _spawnBoss(kind, x, y, room = '', drops = null) {
    const bossKind = STORY_BUGS[kind]?.boss ? kind : 'boss_pm';
    const sp = STORY_BUGS[bossKind];
    const rad = Math.max(24, (sp.size || 78) * 0.42);
    const q = this.nav.nearestFree(x, y, rad);
    const resolvedRoom = room || this._roomAt(q.x, q.y)?.id || '';
    const id = this._addStoryUnit(bossKind, q.x, q.y, resolvedRoom, null);
    const u = this.state.units.get(id);
    u._boss = true;
    u._phase = 1;
    u._castAt = this.t + 1600;
    u._phaseWindupUntil = 0;
    u._telegraphs = [];
    u._patternIdx = 0;
    u._drops = drops || null;
    this.emit('story', {
      k: 'bossSpawn',
      id,
      kind: bossKind,
      name: sp.name,
      title: sp.title || '',
      hp: Math.round(u.hp),
      maxHp: Math.round(u.maxHp),
      phase: 1,
      color: sp.color || 0xff9800,
      x: Math.round(u.x),
      y: Math.round(u.y),
    });
    return u;
  }

  // ───────────────────────── tick ─────────────────────────
  update(dtMs, now = Date.now()) {
    const dt = Math.min(0.1, Math.max(0, (now - this.t) / 1000));
    this.t = now;
    const st = this.state;
    if (st.phase === 'lobby') { if (now >= st.lobbyEndsAt) this._start(); return; }
    if (st.phase !== 'playing') { if (this._objs.length) this._objClearAll(); return; }
    for (let i = this._timers.length - 1; i >= 0; i--) {
      if (this._timers[i][0] <= now) { const fn = this._timers[i][1]; this._timers.splice(i, 1); fn(); }
    }
    if (this._activeProjs.length) {
      let w = 0;
      for (let i = 0; i < this._activeProjs.length; i++) {
        const p = this._activeProjs[i];
        p.x += p.dx * p.speed * dt;
        p.y += p.dy * p.speed * dt;
        p.left -= p.speed * dt;
        if (p.left > 0 && (!p.endAt || now < p.endAt)) this._activeProjs[w++] = p;
      }
      this._activeProjs.length = w;
    }
    this._tickTraps(now);
    this._tickObjs(now);
    B1.bleedTick(this, now);
    B2.b2World(this, now);
    st.units.forEach((u) => this._unitTick(u, dt));
    st.champions.forEach((c) => this._champTick(c, dt));
    this._updateBushes();
    this._storyTick(dt);
    if (this._atk.length) { this.emit('atk', this._atk); this._atk = []; }
  }

  _damage(target, raw, src, byPet = false, trueDmg = false, dmgType = 'physical', meta = null) {
    const wasStory = !!(target && target._story && target.alive);
    const dealt = super._damage(target, raw, src, byPet, trueDmg, dmgType, meta);
    if (wasStory && dealt > 0) {
      if (target.alive && target._boss && src?.champ && !src._npc) target._aggro = target._aggro || src.id;
      if (target.alive && target.kind === 'bug_heisen' && !target._phased && target.hp <= target.maxHp * 0.6) {
        target._phased = true;
        const a = Math.atan2(target.y - (src?.y ?? target.y), target.x - (src?.x ?? target.x)) + (Math.random() < 0.5 ? 1.25 : -1.25);
        const q = this.nav.nearestFree(target.x + Math.cos(a) * 140, target.y + Math.sin(a) * 140, 22);
        target.x = q.x; target.y = q.y; target._nav = null;
        this.emit('fx', { k: 'circle', x: Math.round(q.x), y: Math.round(q.y), r: 52, delay: 0, color: 0x39e8ff });
      }
      this.emit('story', {
        k: 'combatHit',
        id: target.id,
        x: Math.round(target.x),
        y: Math.round(target.y),
        dmg: Math.round(dealt),
        kill: !target.alive,
        isBoss: !!target._boss,
        color: target._spec?.color || 0xff5e5e,
      });
    }
    return dealt;
  }

  _radius(e) {
    if (e && e._story) return e.kind === 'nest' ? 46 : Math.max(18, (e._spec?.size || 44) * 0.45);
    return super._radius(e);
  }

  /** Nearest party champion (not an NPC, not hidden in a bush from `team`) within `range` of `src`. */
  _partyFoe(src, range) {
    let best = null, bd = range;
    this.state.champions.forEach((c) => {
      if (c.dead || c.team === src.team || c._npc || this._hiddenFrom(c, src.team)) return;
      const d = dist(src, c);
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  }

  _unitTick(u, dt) {
    if (!u._story) { super._unitTick(u, dt); return; }
    if (!u.alive) return;
    const sp = u._spec;
    if (u.kind === 'nest') { this._nestTick(u); return; }
    let target = this._ent(u._aggro);
    if (!this._alive(target) || target.team === u.team || target._npc || (sp.leash && dist(target, u._home) > sp.leash)
      || this._hiddenFrom(target, u.team)) { target = null; u._aggro = ''; }
    if (!target) {
      target = this._partyFoe(u, sp.aggro);
      if (target) {
        u._aggro = target.id;
        // the whole pack wakes up
        if (u._pack) this.state.units.forEach((o) => { if (o.alive && o._pack === u._pack && !o._aggro) o._aggro = target.id; });
      }
    }
    if (u._boss && this._bossTick(u, dt, target)) return;
    if (!target) {
      if (dist(u, u._home) > 30) this._moveAlong(u, u._home, sp.speed, dt, 'home');
      else u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.25 * dt);
      return;
    }
    u._tgt = target.id;
    const reach = (sp.range || 90) + this._radius(target);
    if (dist(u, target) > reach) this._moveAlong(u, target, sp.speed, dt, target.id);
    else if (this.t >= u._atkAt) {
      u._atkAt = this.t + sp.atkMs;
      this._attack(u, target, sp.dmg, (sp.range || 0) > 200);
    }
  }

  /** Multi-phase boss controller: Phase 2/3 shifts, telegraph detonation, and pattern rotation. */
  _bossTick(u, dt, target) {
    const sp = u._spec;
    if (u._phase === 1 && u.hp <= u.maxHp * (sp.phase2Pct || 0.5)) {
      u._phase = 2;
      const mul = u.kind === 'boss_deadline' || u.kind === 'boss_zero_day'
        ? 1.25
        : (u.kind === 'boss_ci' ? 1.24 : (u.kind === 'boss_architect' ? 1.22 : 1.18));
      sp.speed = Math.round((sp.speed || 170) * mul);
      u.slowUntil = 0;
      u.slowPct = 0;
      u._phaseWindupUntil = this.t + 450;
      u._patternIdx = 0;
      u._castAt = this.t + 650;
      this.emit('story', {
        k: 'bossPhase',
        id: u.id,
        kind: u.kind,
        name: sp.name,
        phase: 2,
        label: sp.phase2Label || 'PHASE SHIFT',
        color: sp.phase2Color || sp.color || 0xff9800,
        x: Math.round(u.x),
        y: Math.round(u.y),
      });
    }
    if (sp.phase3Pct && u._phase === 2 && u.hp <= u.maxHp * sp.phase3Pct) {
      u._phase = 3;
      sp.speed = Math.round((sp.speed || 200) * 1.16);
      u.slowUntil = 0;
      u.slowPct = 0;
      u._phaseWindupUntil = this.t + 450;
      u._patternIdx = 0;
      u._castAt = this.t + 650;
      this.emit('story', {
        k: 'bossPhase',
        id: u.id,
        kind: u.kind,
        name: sp.name,
        phase: 3,
        label: sp.phase3Label || 'OVERDRIVE',
        color: sp.phase3Color || sp.phase2Color || 0x00f5d4,
        x: Math.round(u.x),
        y: Math.round(u.y),
      });
    }
    if (u._telegraphs && u._telegraphs.length) {
      for (let i = u._telegraphs.length - 1; i >= 0; i--) {
        const tg = u._telegraphs[i];
        if (this.t >= tg.detAt) {
          u._telegraphs.splice(i, 1);
          this._resolveBossSlam(u, tg);
        }
      }
    }
    if (this.t < (u._phaseWindupUntil || 0)) return true;
    if (target && this.t >= (u._castAt || 0)) {
      this._castBossPattern(u, target);
    }
    return false;
  }

  _queueBossTelegraph(u, spec) {
    if (!u.alive) return;
    const x = Math.round(spec.x ?? u.x);
    const y = Math.round(spec.y ?? u.y);
    const tx = Math.round(spec.tx ?? x);
    const ty = Math.round(spec.ty ?? y);
    const delayMs = Math.max(300, Math.round(spec.delayMs || 900));
    const color = spec.color ?? u._spec?.color ?? 0xff9800;
    const tg = {
      ability: spec.ability || 'BOSS SLAM',
      shape: spec.shape || 'circle',
      x, y, tx, ty,
      r: Math.round(spec.r || 0),
      rInner: Math.round(spec.rInner || 0),
      len: Math.round(spec.len || 0),
      w: Math.round(spec.w || 0),
      delayMs,
      detAt: this.t + delayMs,
      dmg: spec.dmg || 80,
      slowPct: spec.slowPct || 0,
      slowMs: spec.slowMs || 0,
      stunMs: spec.stunMs || 0,
      color,
    };
    (u._telegraphs ||= []).push(tg);
    this.emit('story', {
      k: 'bossTelegraph',
      id: u.id,
      kind: u.kind,
      name: u._spec?.name || 'Boss',
      ability: tg.ability,
      shape: tg.shape,
      x: tg.x, y: tg.y, tx: tg.tx, ty: tg.ty,
      r: tg.r, rInner: tg.rInner, len: tg.len, w: tg.w,
      delayMs: tg.delayMs,
      color: tg.color,
    });
  }

  _resolveBossSlam(u, tg) {
    this.emit('story', {
      k: 'bossSlam',
      id: u.id,
      kind: u.kind,
      shape: tg.shape,
      x: tg.x, y: tg.y, tx: tg.tx, ty: tg.ty,
      r: tg.r, rInner: tg.rInner, len: tg.len, w: tg.w,
      color: tg.color,
    });
    let ux = 1, uy = 0;
    if (tg.shape === 'line') {
      const dx = tg.tx - tg.x, dy = tg.ty - tg.y;
      const d = Math.hypot(dx, dy);
      if (d > 1) { ux = dx / d; uy = dy / d; }
    }
    const ex = tg.x + ux * tg.len, ey = tg.y + uy * tg.len;
    this.state.champions.forEach((c) => {
      if (c.dead || c.team !== 'blue' || c._npc) return;
      let hit = false;
      if (tg.shape === 'circle') {
        hit = Math.hypot(c.x - tg.tx, c.y - tg.ty) <= tg.r + CHAMP_RADIUS * 0.5;
      } else if (tg.shape === 'donut') {
        const d = Math.hypot(c.x - tg.tx, c.y - tg.ty);
        hit = d >= Math.max(0, tg.rInner - CHAMP_RADIUS * 0.4) && d <= tg.r + CHAMP_RADIUS * 0.4;
      } else if (tg.shape === 'line') {
        hit = distToSeg(c.x, c.y, tg.x, tg.y, ex, ey) <= tg.w * 0.5 + CHAMP_RADIUS * 0.5;
      }
      if (!hit) return;
      this._damage(c, tg.dmg, u, false, false, 'magic', { kind: 'skill', label: tg.ability });
      if (tg.stunMs > 0) c.stunnedUntil = Math.max(c.stunnedUntil || 0, this.t + tg.stunMs);
      if (tg.slowMs > 0 && tg.slowPct > 0) {
        c.slowUntil = Math.max(c.slowUntil || 0, this.t + tg.slowMs);
        c.slowPct = Math.max(c.slowPct || 0, Math.round(tg.slowPct * 100));
      }
    });
  }

  _castBossPattern(u, target) {
    const p2 = u._phase >= 2;
    const idx = (u._patternIdx || 0) % 2;
    u._patternIdx = (idx + 1) % 2;

    if (u.kind === 'boss_pm') {
      let aliveAdds = 0;
      this.state.units.forEach((o) => { if (o.alive && o._from === u.id) aliveAdds++; });
      if (idx === 1 && aliveAdds < BOSS_ADD_CAP) {
        const count = Math.min(2, BOSS_ADD_CAP - aliveAdds);
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 0.5) + i * Math.PI + (Math.random() - 0.5) * 0.6;
          const q = this.nav.nearestFree(u.x + Math.cos(a) * 115, u.y + Math.sin(a) * 115, 22);
          const id = this._addStoryUnit('bug_ladybug', q.x, q.y, u._room, null);
          const add = this.state.units.get(id);
          add._from = u.id; add._aggro = target.id;
          this.emit('fx', { k: 'circle', x: Math.round(q.x), y: Math.round(q.y), r: 65, delay: 0, color: 0xb084ff });
        }
        u._castAt = this.t + (p2 ? 4600 : 5500);
        return;
      }
      // Scope Creep Circle (Phase 2: twin staggered circles offset by 150px)
      const cx = target.x, cy = target.y;
      this._queueBossTelegraph(u, {
        ability: 'SCOPE CREEP', shape: 'circle', x: u.x, y: u.y, tx: cx, ty: cy,
        r: 190, delayMs: 950, dmg: 75, slowPct: 0.35, slowMs: 1400, color: 0xb084ff,
      });
      if (p2) {
        const ang = Math.atan2(cy - u.y, cx - u.x);
        const q2 = this.nav.nearestFree(cx + Math.cos(ang) * 150, cy + Math.sin(ang) * 150, 24);
        this._timers.push([this.t + 260, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: 'SCOPE PIVOT', shape: 'circle', x: u.x, y: u.y, tx: q2.x, ty: q2.y,
            r: 190, delayMs: 950, dmg: 75, slowPct: 0.35, slowMs: 1400, color: 0xb084ff,
          });
        }]);
      }
      u._castAt = this.t + (p2 ? 4200 : 5200);
      return;
    }

    if (u.kind === 'boss_legacy') {
      if (idx === 0) {
        // Deprecated Slam (+ Phase 2 delayed outer donut shock ring)
        const close = dist(u, target) <= 260;
        const cx = close ? u.x : target.x, cy = close ? u.y : target.y;
        this._queueBossTelegraph(u, {
          ability: 'DEPRECATED SLAM', shape: 'circle', x: u.x, y: u.y, tx: cx, ty: cy,
          r: 240, delayMs: 1050, dmg: 110, stunMs: 600, color: 0xff9800,
        });
        if (p2) {
          this._timers.push([this.t + 1050, () => {
            if (!u.alive) return;
            this._queueBossTelegraph(u, {
              ability: 'UNHANDLED SHOCKWAVE', shape: 'donut', x: cx, y: cy, tx: cx, ty: cy,
              rInner: 210, r: 370, delayMs: 750, dmg: 95, slowPct: 0.35, slowMs: 1200, color: 0xff9800,
            });
          }]);
        }
        u._castAt = this.t + (p2 ? 4600 : 5400);
        return;
      }
      // Tech Debt Line
      this._queueBossTelegraph(u, {
        ability: 'TECH DEBT LINE', shape: 'line', x: u.x, y: u.y, tx: target.x, ty: target.y,
        len: 520, w: 110, delayMs: 850, dmg: 95, slowPct: 0.4, slowMs: 1200, color: 0xff9800,
      });
      u._castAt = this.t + (p2 ? 4000 : 4800);
      return;
    }

    if (u.kind === 'boss_architect') {
      const col = p2 ? 0x39e8ff : 0x39c2ff;
      if (idx === 0) {
        // DEPENDENCY GRAPH: intersecting directional laser beams (2 beams P1, 3-beam fan P2)
        const baseAng = Math.atan2(target.y - u.y, target.x - u.x);
        const angles = p2 ? [-0.62, 0, 0.62] : [0, 0.72];
        angles.forEach((off, k) => {
          const ang = baseAng + off;
          const len = p2 ? 680 : (k === 0 ? 640 : 560);
          this._queueBossTelegraph(u, {
            ability: 'DEPENDENCY GRAPH',
            shape: 'line',
            x: u.x,
            y: u.y,
            tx: u.x + Math.cos(ang) * len,
            ty: u.y + Math.sin(ang) * len,
            len,
            w: p2 ? 105 : 100,
            delayMs: p2 ? 820 : (880 + k * 80),
            dmg: p2 ? 125 : 110,
            slowPct: 0.4,
            slowMs: 1300,
            stunMs: p2 ? 450 : 0,
            color: col,
          });
        });
        u._castAt = this.t + (p2 ? 3900 : 4800);
        return;
      }
      // CIRCULAR IMPORT: outer donut ring + microservice Heisenbug adds (+ P2 inner collapse)
      const close = dist(u, target) <= 250;
      const cx = close ? u.x : target.x, cy = close ? u.y : target.y;
      this._queueBossTelegraph(u, {
        ability: 'CIRCULAR IMPORT',
        shape: 'donut',
        x: cx,
        y: cy,
        tx: cx,
        ty: cy,
        rInner: 145,
        r: 300,
        delayMs: 900,
        dmg: p2 ? 130 : 115,
        slowPct: 0.45,
        slowMs: 1400,
        color: col,
      });
      if (p2) {
        this._timers.push([this.t + 420, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: 'CIRCULAR DEADLOCK',
            shape: 'circle',
            x: cx,
            y: cy,
            tx: cx,
            ty: cy,
            r: 170,
            delayMs: 780,
            dmg: 115,
            stunMs: 500,
            color: 0x39e8ff,
          });
        }]);
      }
      let aliveAdds = 0;
      this.state.units.forEach((o) => { if (o.alive && o._from === u.id) aliveAdds++; });
      const wantAdds = p2 ? 2 : 1;
      const spawnN = Math.min(wantAdds, BOSS_ADD_CAP - aliveAdds);
      for (let i = 0; i < spawnN; i++) {
        const a = (Math.PI * 0.35) + i * Math.PI + (Math.random() - 0.5) * 0.5;
        const q = this.nav.nearestFree(u.x + Math.cos(a) * 145, u.y + Math.sin(a) * 145, 22);
        const id = this._addStoryUnit('bug_heisen', q.x, q.y, u._room, null);
        const add = this.state.units.get(id);
        add._from = u.id; add._aggro = target.id;
        this.emit('fx', { k: 'circle', x: Math.round(q.x), y: Math.round(q.y), r: 65, delay: 0, color: col });
      }
      u._castAt = this.t + (p2 ? 4300 : 5100);
      return;
    }

    if (u.kind === 'boss_ci') {
      const col = p2 ? 0xffd23f : 0xff5252;
      if (idx === 0) {
        // BUILD FAILURE: sweeping CI laser beams (2 beams P1, 3-beam staggered sweep P2)
        const baseAng = Math.atan2(target.y - u.y, target.x - u.x);
        const offsets = p2 ? [0, -0.55, 0.55] : [-0.28, 0.28];
        offsets.forEach((off, k) => {
          const ang = baseAng + off;
          const len = p2 ? 700 : 660;
          const fire = () => {
            if (!u.alive) return;
            this._queueBossTelegraph(u, {
              ability: 'BUILD FAILURE',
              shape: 'line',
              x: u.x,
              y: u.y,
              tx: u.x + Math.cos(ang) * len,
              ty: u.y + Math.sin(ang) * len,
              len,
              w: p2 ? 110 : 105,
              delayMs: p2 ? 800 : (860 + k * 90),
              dmg: p2 ? 135 : 120,
              slowPct: 0.4,
              slowMs: 1300,
              stunMs: p2 ? 450 : 0,
              color: col,
            });
          };
          if (p2 && k > 0) this._timers.push([this.t + 160, fire]);
          else fire();
        });
        u._castAt = this.t + (p2 ? 3800 : 4700);
        return;
      }
      // DEPLOY ROLLBACK: radial burst (+ P2 outer cascade donut) + bug_race / bug_memory adds
      const close = dist(u, target) <= 250;
      const cx = close ? u.x : target.x, cy = close ? u.y : target.y;
      this._queueBossTelegraph(u, {
        ability: 'DEPLOY ROLLBACK',
        shape: 'circle',
        x: cx,
        y: cy,
        tx: cx,
        ty: cy,
        r: 220,
        delayMs: 880,
        dmg: p2 ? 135 : 125,
        slowPct: 0.45,
        slowMs: 1400,
        color: col,
      });
      if (p2) {
        this._timers.push([this.t + 360, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: 'ROLLBACK CASCADE',
            shape: 'donut',
            x: cx,
            y: cy,
            tx: cx,
            ty: cy,
            rInner: 200,
            r: 360,
            delayMs: 820,
            dmg: 135,
            stunMs: 500,
            color: 0xffd23f,
          });
        }]);
      }
      let aliveAdds = 0;
      this.state.units.forEach((o) => { if (o.alive && o._from === u.id) aliveAdds++; });
      const wantAdds = p2 ? 2 : 1;
      const spawnN = Math.min(wantAdds, BOSS_ADD_CAP - aliveAdds);
      const addKinds = ['bug_race', 'bug_memory'];
      for (let i = 0; i < spawnN; i++) {
        const a = (Math.PI * 0.4) + i * Math.PI + (Math.random() - 0.5) * 0.5;
        const q = this.nav.nearestFree(u.x + Math.cos(a) * 150, u.y + Math.sin(a) * 150, 22);
        const id = this._addStoryUnit(addKinds[i % addKinds.length], q.x, q.y, u._room, null);
        const add = this.state.units.get(id);
        add._from = u.id; add._aggro = target.id;
        this.emit('fx', { k: 'circle', x: Math.round(q.x), y: Math.round(q.y), r: 65, delay: 0, color: col });
      }
      u._castAt = this.t + (p2 ? 4200 : 5000);
      return;
    }

    if (u.kind === 'boss_zero_day') {
      const col = p2 ? 0xe879f9 : 0xc084fc;
      if (idx === 0) {
        // SQL INJECTION: directional fan beams + targeted exploit blast
        const baseAng = Math.atan2(target.y - u.y, target.x - u.x);
        const offsets = p2 ? [-0.52, 0, 0.52] : [-0.36, 0.36];
        for (const off of offsets) {
          const ang = baseAng + off;
          const len = p2 ? 720 : 680;
          this._queueBossTelegraph(u, {
            ability: 'SQL INJECTION',
            shape: 'line',
            x: u.x,
            y: u.y,
            tx: u.x + Math.cos(ang) * len,
            ty: u.y + Math.sin(ang) * len,
            len,
            w: p2 ? 112 : 104,
            delayMs: p2 ? 780 : 840,
            dmg: p2 ? 145 : 130,
            slowPct: 0.4,
            slowMs: 1300,
            stunMs: p2 ? 450 : 0,
            color: col,
          });
        }
        const bx = target.x, by = target.y;
        const fireBlast = () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: 'EXPLOIT BLAST',
            shape: 'circle',
            x: bx,
            y: by,
            tx: bx,
            ty: by,
            r: p2 ? 195 : 175,
            delayMs: p2 ? 780 : 920,
            dmg: p2 ? 140 : 125,
            slowPct: 0.35,
            slowMs: 1200,
            color: col,
          });
        };
        if (p2) this._timers.push([this.t + 240, fireBlast]);
        else fireBlast();
        u._castAt = this.t + (p2 ? 3700 : 4600);
        return;
      }
      // KERNEL PANIC: concentric donut rings + bug_heisen / bug_memory adds
      const close = dist(u, target) <= 250;
      const cx = close ? u.x : target.x, cy = close ? u.y : target.y;
      this._queueBossTelegraph(u, {
        ability: 'KERNEL PANIC',
        shape: 'donut',
        x: cx,
        y: cy,
        tx: cx,
        ty: cy,
        rInner: 150,
        r: 300,
        delayMs: 860,
        dmg: p2 ? 150 : 140,
        slowPct: 0.45,
        slowMs: 1400,
        color: col,
      });
      if (p2) {
        this._timers.push([this.t + 340, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: 'KERNEL PANIC II',
            shape: 'donut',
            x: cx,
            y: cy,
            tx: cx,
            ty: cy,
            rInner: 280,
            r: 420,
            delayMs: 800,
            dmg: 150,
            stunMs: 500,
            color: 0xe879f9,
          });
        }]);
      }
      let aliveAdds = 0;
      this.state.units.forEach((o) => { if (o.alive && o._from === u.id) aliveAdds++; });
      const wantAdds = p2 ? 2 : 1;
      const spawnN = Math.min(wantAdds, BOSS_ADD_CAP - aliveAdds);
      const addKinds = ['bug_heisen', 'bug_memory'];
      for (let i = 0; i < spawnN; i++) {
        const a = (Math.PI * 0.45) + i * Math.PI + (Math.random() - 0.5) * 0.5;
        const q = this.nav.nearestFree(u.x + Math.cos(a) * 150, u.y + Math.sin(a) * 150, 22);
        const id = this._addStoryUnit(addKinds[i % addKinds.length], q.x, q.y, u._room, null);
        const add = this.state.units.get(id);
        add._from = u.id; add._aggro = target.id;
        this.emit('fx', { k: 'circle', x: Math.round(q.x), y: Math.round(q.y), r: 65, delay: 0, color: col });
      }
      u._castAt = this.t + (p2 ? 4100 : 4900);
      return;
    }

    if (u.kind === 'boss_deadline_prime') {
      const p3 = u._phase >= 3;
      const col = p3 ? 0x00f5d4 : (p2 ? 0xff9800 : 0xff2942);
      const baseAng = Math.atan2(target.y - u.y, target.x - u.x);
      if (idx === 0) {
        if (!p2) {
          // Phase 1: MIDNIGHT COUNTDOWN — twin clock-hand beams + targeted countdown circle
          for (const off of [-0.36, 0.36]) {
            const ang = baseAng + off;
            this._queueBossTelegraph(u, {
              ability: 'MIDNIGHT COUNTDOWN', shape: 'line', x: u.x, y: u.y,
              tx: u.x + Math.cos(ang) * 700, ty: u.y + Math.sin(ang) * 700,
              len: 700, w: 105, delayMs: 850, dmg: 135, slowPct: 0.4, slowMs: 1300, color: col,
            });
          }
          this._queueBossTelegraph(u, {
            ability: 'MIDNIGHT COUNTDOWN', shape: 'circle', x: target.x, y: target.y, tx: target.x, ty: target.y,
            r: 195, delayMs: 920, dmg: 130, slowPct: 0.35, slowMs: 1200, color: col,
          });
          u._castAt = this.t + 4400;
          return;
        }
        if (!p3) {
          // Phase 2: ZERO-HOUR MERGE — 4-way sweeping cross beams + converging slam circle
          const offsets = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
          for (const off of offsets) {
            const ang = baseAng + off;
            this._queueBossTelegraph(u, {
              ability: 'ZERO-HOUR MERGE', shape: 'line', x: u.x, y: u.y,
              tx: u.x + Math.cos(ang) * 720, ty: u.y + Math.sin(ang) * 720,
              len: 720, w: 108, delayMs: 820, dmg: 145, slowPct: 0.45, slowMs: 1400, color: col,
            });
          }
          const cx = target.x, cy = target.y;
          this._timers.push([this.t + 260, () => {
            if (!u.alive) return;
            this._queueBossTelegraph(u, {
              ability: 'ZERO-HOUR MERGE', shape: 'circle', x: cx, y: cy, tx: cx, ty: cy,
              r: 210, delayMs: 800, dmg: 145, stunMs: 450, color: col,
            });
          }]);
          u._castAt = this.t + 3600;
          return;
        }
        // Phase 3: PROD MELTDOWN — 3-way cyan fan beams + inner circle + outer meltdown donut
        for (const off of [-0.52, 0, 0.52]) {
          const ang = baseAng + off;
          this._queueBossTelegraph(u, {
            ability: 'PROD MELTDOWN', shape: 'line', x: u.x, y: u.y,
            tx: u.x + Math.cos(ang) * 760, ty: u.y + Math.sin(ang) * 760,
            len: 760, w: 114, delayMs: 760, dmg: 155, slowPct: 0.45, slowMs: 1400, stunMs: 450, color: col,
          });
        }
        const cx = target.x, cy = target.y;
        this._queueBossTelegraph(u, {
          ability: 'PROD MELTDOWN', shape: 'circle', x: cx, y: cy, tx: cx, ty: cy,
          r: 185, delayMs: 780, dmg: 150, slowPct: 0.4, slowMs: 1200, color: 0xff2942,
        });
        this._timers.push([this.t + 300, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: 'PROD MELTDOWN', shape: 'donut', x: cx, y: cy, tx: cx, ty: cy,
            rInner: 195, r: 390, delayMs: 780, dmg: 160, stunMs: 500, color: col,
          });
        }]);
        u._castAt = this.t + 3000;
        return;
      }

      // Pattern 1: Chrono pulse rings + escalating adds
      const close = dist(u, target) <= 260;
      const cx = close ? u.x : target.x, cy = close ? u.y : target.y;
      const label = p3 ? 'PROD MELTDOWN' : (p2 ? 'ZERO-HOUR MERGE' : 'MIDNIGHT COUNTDOWN');
      if (p3) {
        this._queueBossTelegraph(u, {
          ability: label, shape: 'circle', x: cx, y: cy, tx: cx, ty: cy,
          r: 175, delayMs: 780, dmg: 145, slowPct: 0.45, slowMs: 1400, color: 0xff2942,
        });
        this._timers.push([this.t + 260, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: label, shape: 'donut', x: cx, y: cy, tx: cx, ty: cy,
            rInner: 165, r: 300, delayMs: 780, dmg: 155, slowPct: 0.45, slowMs: 1400, color: 0xff9800,
          });
        }]);
        this._timers.push([this.t + 520, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: label, shape: 'donut', x: cx, y: cy, tx: cx, ty: cy,
            rInner: 280, r: 430, delayMs: 780, dmg: 165, stunMs: 500, color: col,
          });
        }]);
      } else {
        this._queueBossTelegraph(u, {
          ability: label, shape: 'donut', x: cx, y: cy, tx: cx, ty: cy,
          rInner: 155, r: 310, delayMs: 850, dmg: p2 ? 150 : 135, slowPct: 0.45, slowMs: 1400, color: col,
        });
        if (p2) {
          this._timers.push([this.t + 320, () => {
            if (!u.alive) return;
            this._queueBossTelegraph(u, {
              ability: label, shape: 'donut', x: cx, y: cy, tx: cx, ty: cy,
              rInner: 270, r: 410, delayMs: 800, dmg: 155, stunMs: 450, color: col,
            });
          }]);
        }
      }
      let aliveAdds = 0;
      this.state.units.forEach((o) => { if (o.alive && o._from === u.id) aliveAdds++; });
      const wantAdds = p2 ? 2 : 1;
      const spawnN = Math.min(wantAdds, BOSS_ADD_CAP - aliveAdds);
      const addKinds = ['bug_heisen', 'bug_memory'];
      for (let i = 0; i < spawnN; i++) {
        const a = (Math.PI * 0.4) + i * Math.PI + (Math.random() - 0.5) * 0.5;
        const q = this.nav.nearestFree(u.x + Math.cos(a) * 155, u.y + Math.sin(a) * 155, 22);
        const id = this._addStoryUnit(addKinds[i % addKinds.length], q.x, q.y, u._room, null);
        const add = this.state.units.get(id);
        add._from = u.id; add._aggro = target.id;
        this.emit('fx', { k: 'circle', x: Math.round(q.x), y: Math.round(q.y), r: 65, delay: 0, color: col });
      }
      u._castAt = this.t + (p3 ? 3200 : (p2 ? 3900 : 4700));
      return;
    }

    // boss_deadline
    if (idx === 0) {
      const close = dist(u, target) <= 240;
      const cx = close ? u.x : target.x, cy = close ? u.y : target.y;
      if (!p2) {
        this._queueBossTelegraph(u, {
          ability: 'CRUNCH PULSE', shape: 'circle', x: u.x, y: u.y, tx: cx, ty: cy,
          r: 260, delayMs: 900, dmg: 120, slowPct: 0.45, slowMs: 1500, color: 0xff3b3b,
        });
      } else {
        // Phase 2: 3-ring expanding cadence
        this._queueBossTelegraph(u, {
          ability: 'OVERTIME RING I', shape: 'circle', x: cx, y: cy, tx: cx, ty: cy,
          r: 190, delayMs: 850, dmg: 105, slowPct: 0.4, slowMs: 1200, color: 0xff3b3b,
        });
        this._timers.push([this.t + 300, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: 'OVERTIME RING II', shape: 'donut', x: cx, y: cy, tx: cx, ty: cy,
            rInner: 170, r: 280, delayMs: 850, dmg: 115, slowPct: 0.45, slowMs: 1400, color: 0xff3b3b,
          });
        }]);
        this._timers.push([this.t + 600, () => {
          if (!u.alive) return;
          this._queueBossTelegraph(u, {
            ability: 'OVERTIME RING III', shape: 'donut', x: cx, y: cy, tx: cx, ty: cy,
            rInner: 260, r: 360, delayMs: 850, dmg: 125, slowPct: 0.45, slowMs: 1500, color: 0xff3b3b,
          });
        }]);
      }
      u._castAt = this.t + (p2 ? 4400 : 5000);
      return;
    }
    this._queueBossTelegraph(u, {
      ability: 'COUNTDOWN BEAM', shape: 'line', x: u.x, y: u.y, tx: target.x, ty: target.y,
      len: 640, w: 120, delayMs: 950, dmg: 135, stunMs: 500, color: 0xff3b3b,
    });
    u._castAt = this.t + (p2 ? 4000 : 4800);
  }

  _nestTick(u) {
    const n = u._nest;
    if (!n || this.t < (u._spawnAt || 0)) return;
    const near = this._partyFoe(u, u._spec.aggro);
    if (!near) return;
    let alive = 0;
    this.state.units.forEach((o) => { if (o.alive && o._from === u.id) alive++; });
    if (alive >= n.cap) { u._spawnAt = this.t + 1000; return; }
    const kind = n.spawns[(u._spawnIdx++) % n.spawns.length];
    const a = Math.random() * Math.PI * 2;
    const q = this.nav.nearestFree(u.x + Math.cos(a) * 120, u.y + 80 + Math.sin(a) * 60, 22);
    const id = this._addStoryUnit(kind, q.x, q.y, n.room, null);
    const s = this.state.units.get(id);
    s._from = u.id; s._aggro = near.id;
    u._spawnAt = this.t + n.everyMs;
    this.emit('fx', { k: 'circle', x: Math.round(q.x), y: Math.round(q.y), r: 70, delay: 0, color: 0xb084ff });
  }

  // ───────────────────────── party ─────────────────────────
  _botThink(c) {
    if (c._npc) return;                            // waiting to be talked to
    if (this.t < c._thinkAt) return;
    c._thinkAt = this.t + 280 + Math.random() * 200;
    const me = this.state.champions.get(this.localId);
    if (!me) return;
    if (me.dead) {
      const f = this.world.fountain.blue;
      if (dist(c, f) > 220) { c._order = { type: 'move', x: f.x, y: f.y }; c.targetId = ''; }
      return;
    }
    if (dist(c, me) > ALLY_TELEPORT) { // left behind (a lock-in door, a long walk): catch up
      const q = this.nav.nearestFree(me.x - 120, me.y + 90, CHAMP_RADIUS);
      c.x = q.x; c.y = q.y; c._nav = null; c._order = null; this._placePet(c);
    }
    if (this._allyHeal(c, me)) return;
    let foe = me.targetId ? this._ent(me.targetId) : null;
    if (!this._alive(foe) || foe.team === c.team || foe.kind === 'pet' || dist(c, foe) > ALLY_FIGHT + 300) foe = null;
    if (!foe) {
      let bd = ALLY_FIGHT;
      this.state.units.forEach((u) => {
        if (!u.alive || !u._story || u.team === c.team || this._hiddenFrom(u, c.team) || dist(u, me) > 950) return;
        const d = dist(c, u);
        if (d < bd) { bd = d; foe = u; }
      });
    }
    if (foe) {
      c._order = { type: 'attack', id: foe.id }; c.targetId = foe.id;
      this._allyCast(c, foe);
      return;
    }
    const d = dist(c, me);
    if (d > ALLY_FOLLOW) {
      const i = Math.max(0, this.story.allies.indexOf(c.id));
      const bx = -(me._mvx || 0), by = -(me._mvy || 1), side = i % 2 ? 1 : -1;
      const q = this.nav.nearestFree(me.x + bx * 160 - by * 90 * side, me.y + by * 160 + bx * 90 * side, CHAMP_RADIUS);
      c._order = { type: 'move', x: q.x, y: q.y }; c.targetId = '';
    } else if (d < ALLY_STOP && c._order?.type === 'move') c._order = null;
  }

  /** Heals / shields when the party is hurt. → true when it cast one. */
  _allyHeal(c, me) {
    const def = CHAMPIONS[c.champ];
    const party = [me, c];
    for (const slot of ['w', 'e', 'r', 'q']) {
      const sk = def.skills[slot];
      if (!sk || !(sk.heal || sk.shield)) continue;
      if (slot === 'r' && c.level < R.ULT_UNLOCK_LEVEL) continue;
      if (c[`cd${slot.toUpperCase()}`] > this.t || c.mana < sk.mana) continue;
      let want = false, at = c;
      if (sk.type === 'self') want = c.hp < c.maxHp * 0.5;
      else if (sk.type === 'allies') want = party.some((p) => !p.dead && p.hp < p.maxHp * 0.55 && dist(p, c) <= (sk.radius || 0) + 30);
      else if (sk.type === 'zone') { want = party.some((p) => !p.dead && p.hp < p.maxHp * 0.45); at = me; }
      if (want) { this._cast(c, { slot, x: at.x, y: at.y }); return true; }
    }
    return false;
  }

  _allyCast(c, foe) {
    const def = CHAMPIONS[c.champ], d = dist(c, foe);
    for (const slot of ['r', 'q', 'e', 'w']) {
      const sk = def.skills[slot];
      if (!sk || (slot === 'r' && c.level < R.ULT_UNLOCK_LEVEL)) continue;
      if (c[`cd${slot.toUpperCase()}`] > this.t || c.mana < sk.mana || Math.random() < 0.4) continue;
      let ok = false;
      switch (sk.type) {
        case 'projectile': ok = !!sk.dmg && d <= sk.range * 0.9; break;
        case 'circle': case 'zone': ok = !!(sk.dmg || sk.stun || sk.slow) && (sk.range ? d <= sk.range + sk.radius * 0.3 : d <= sk.radius * 0.8); break;
        case 'target': ok = d <= sk.range + 40; break;
        case 'dash': ok = !!(sk.dmg || sk.stun) && d <= sk.range && d > 150; break;
        case 'self': ok = !!(sk.buff?.as || sk.buff?.adPct || sk.buff?.apPct || sk.buff?.petPct) && d <= c.range + 200; break;
        case 'allies': ok = !!(sk.buff?.as || sk.buff?.msPct) && !sk.heal && d <= c.range + 300; break;
        default: ok = false;
      }
      if (ok) { this._cast(c, { slot, x: foe.x, y: foe.y, id: foe.id }); return; }
    }
  }

  _talk(id) {
    const st = this.state, me = st.champions.get(this.localId), c = st.champions.get(id);
    if (!c || !c._npc || c._talking || !me || me.dead || dist(me, c) > TALK_RANGE) return false;
    const npc = this.floor.npcs.find((n) => n.id === id);
    if (!npc) return false;
    c._talking = true;
    this._say(npc.script);
    // join once the lines have been read (the dialogue box types ~22 ms / char, then holds 2.3 s)
    const ms = Math.max(800, (npc.script || []).reduce((t, l) => t + String(l.line || '').length * 24 + 2500, 0));
    this._timers.push([this.t + ms, () => {
      c._talking = false;
      if (!npc.joins) return;
      c._npc = false; c.invulnerable = false; c._joined = true;
      this.story.allies.push(c.id);
      this.emit('story', { k: 'join', id: c.id, name: c.name, champ: c.champ });
      this.emit('announce', { title: `${c.name} joined your party`, sub: 'Allies follow you and fight with their full kit', color: '#7ed957' });
      this._objective();
    }]);
    return true;
  }

  // ───────────────────────── kills ─────────────────────────
  _spawnPickups(drops, x, y) {
    const list = toDropList(drops);
    let droppedKey = false;
    list.forEach((d, idx) => {
      if (!d || !d.kind) return;
      const offX = idx === 0 ? 0 : (idx % 2 ? 52 : -52);
      const q = this.nav.nearestFree(x + offX, y + 40, 18);
      this.story.pickups.push({ ...d, id: `pk${this.story.pickups.length}`, x: q.x, y: q.y, taken: false });
      if (d.kind === 'keycard') droppedKey = true;
    });
    return droppedKey;
  }

  _kill(target, src) {
    if (target.champ) {
      const was = target.dead;
      super._kill(target, src);
      if (!was && target.dead) {
        target.respawnAt = this.t + (target.id === this.localId ? 4000 : 7000);
        if (target.id === this.localId) this._say([{ who: 'duck', line: 'Ouch! Back to the break room. Your allies will regroup there.' }]);
      }
      return;
    }
    const wasAlive = target.alive;
    super._kill(target, src);
    if (!wasAlive || target.alive || !target._story) return;
    this.story.smashed++;
    const me = this.state.champions.get(this.localId);
    const killer = src?.champ ? src : null;
    // gold from an ally's kill goes to you (allies don't shop)
    if (killer && killer.id !== this.localId && killer.team === 'blue' && me) me.gold += target._spec?.gold || 0;
    if (target.kind === 'nest' && target._nest) {
      const n = target._nest;
      this.emit('announce', { title: 'BUG NEST DESTROYED', color: '#b084ff', big: true });
      if (n.spawnsBoss) {
        const b = n.spawnsBoss;
        const boss = this._spawnBoss(b.kind, target.x, target.y, n.room || target._room, b.drops || null);
        this.emit('fx', { k: 'circle', x: Math.round(target.x), y: Math.round(target.y), r: 190, delay: 0, color: boss?._spec?.color || 0xff9800 });
        this._say(this.floor.script?.nestDown);
      } else if (n.drops) {
        this._spawnPickups(n.drops, target.x, target.y);
        this._say(this.floor.script?.nestDown);
      }
    }
    if (target._boss) {
      target._telegraphs = [];
      const bName = target._spec?.name || 'Boss';
      this.emit('story', {
        k: 'bossDown',
        id: target.id,
        kind: target.kind,
        name: bName,
        x: Math.round(target.x),
        y: Math.round(target.y),
      });
      this.emit('announce', {
        title: `${String(bName).toUpperCase()} DEFEATED`,
        sub: target._spec?.title || 'Floor guardian cleared',
        color: '#ffd23f',
        big: true,
      });
      if (target._drops) {
        const droppedKey = this._spawnPickups(target._drops, target.x, target.y);
        if (droppedKey) this._say(this.floor.script?.bossLegacyDown || this.floor.script?.nestDown);
      }
    }
    this._objective();
  }

  // ───────────────────────── adventure layer ─────────────────────────
  _roomAt(x, y, inset = 0) {
    for (const r of this.story.rooms) if (inRect(r.rect, x, y, inset)) return r;
    return null;
  }

  _roomAlive(roomId) {
    for (const u of this.state.units.values()) if (u.alive && u._story && u._room === roomId) return true;
    return false;
  }

  _bossAliveInRoom(roomId) {
    for (const u of this.state.units.values()) if (u.alive && u._story && u._boss && (!roomId || u._room === roomId)) return true;
    return false;
  }

  /** A door's wall in the nav (closed) or not (open); closing pushes anyone standing in it out. */
  _doorNav(d, closed) {
    if (d.kind === 'auto') return;
    if (closed) {
      this.nav.setDynamic(d.id, { kind: 'seg', x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, w: DOOR_W });
      const push = (e, r) => {
        if (distToSeg(e.x, e.y, d.x1, d.y1, d.x2, d.y2) > DOOR_W / 2 + r + 4) return;
        const q = this.nav.pushOut(e.x, e.y, r); e.x = q.x; e.y = q.y; e._nav = null;
      };
      this.state.champions.forEach((c) => push(c, CHAMP_RADIUS));
      this.state.units.forEach((u) => push(u, 22));
    } else this.nav.setDynamic(d.id, null);
  }

  _setDoor(d, state) {
    if (d.state === state) return;
    d.state = state;
    this._doorNav(d, state !== 'open');
    this.emit('story', { k: 'door', id: d.id, state });
  }

  _storyTick(dt = 0) {
    const st = this.state, s = this.story, me = st.champions.get(this.localId);
    if (!me || s.cleared) return;
    // where you are: first visits say their lines; lock-in rooms close behind you
    const room = me.dead ? null : this._roomAt(me.x, me.y);
    if (room && room.id !== s.room) {
      s.room = room.id;
      if (!s.seen.has(room.id)) { s.seen.add(room.id); this._say(this.floor.script?.rooms?.[room.id], 12000); }
    }
    const deep = me.dead ? null : this._roomAt(me.x, me.y, LOCKIN_INSET);
    if (deep && !s.locked.has(deep.id) && this._roomAlive(deep.id)) {
      const doors = s.doors.filter((d) => d.kind === 'lockin' && d.room === deep.id && d.state === 'open');
      if (doors.length) {
        s.locked.add(deep.id);
        // bring the party in with you
        for (const id of s.allies) {
          const c = st.champions.get(id);
          if (c && !c.dead && dist(c, me) < 1600 && this._roomAt(c.x, c.y, 40)?.id !== deep.id) {
            const q = this.nav.nearestFree(me.x - 110, me.y + 80, CHAMP_RADIUS); c.x = q.x; c.y = q.y; c._nav = null; c._order = null; this._placePet(c);
          }
        }
        for (const d of doors) this._setDoor(d, 'closed');
        this.emit('announce', { title: 'LOCKED IN', sub: 'Clear the room to open the doors', color: '#ff8a8a' });
      }
    }
    for (const id of [...s.locked]) {
      if (this._roomAlive(id)) continue;
      s.locked.delete(id);
      for (const d of s.doors) if (d.kind === 'lockin' && d.room === id) this._setDoor(d, 'open');
      this.emit('announce', { title: 'ROOM CLEARED', sub: 'The doors are open', color: '#7ed957' });
      this._objective();
    }
    // keycard doors open when the party has the key and you walk up to them
    for (const d of s.doors) {
      if (d.kind !== 'keycard' || d.state === 'open' || me.dead) continue;
      const near = distToSeg(me.x, me.y, d.x1, d.y1, d.x2, d.y2) <= KEY_DOOR_RANGE;
      if (!near) continue;
      if (s.keys.has(d.key)) { this._setDoor(d, 'open'); this._say(this.floor.script?.doorOpen); this._objective(); }
      else if (this.t >= this._lockedSayAt) { this._lockedSayAt = this.t + 9000; this._say(this.floor.script?.locked); }
    }
    // pickups + gentle magnet pull within 185px
    for (const p of s.pickups) {
      if (p.taken || me.dead) continue;
      const dx = me.x - p.x, dy = me.y - p.y;
      let d = Math.hypot(dx, dy);
      if (d > PICKUP_RANGE && d <= PICKUP_MAGNET_RANGE && dt > 0) {
        const step = Math.min(d - PICKUP_RANGE * 0.5, PICKUP_MAGNET_SPEED * dt);
        if (step > 0 && d > 0.001) {
          p.x += (dx / d) * step;
          p.y += (dy / d) * step;
          d = Math.hypot(me.x - p.x, me.y - p.y);
        }
      }
      if (d <= PICKUP_RANGE) {
        p.taken = true;
        this._pickup(me, p);
      }
    }
    // the stairs up (guarded by any boss in exit.guardRoom, defaulting to 'records' for f1)
    const ex = this.floor.exit;
    const guardRoom = this._exitGuardRoom();
    if (ex && !me.dead && Math.hypot(me.x - ex.x, me.y - ex.y) <= ex.r && (!guardRoom || !this._bossAliveInRoom(guardRoom))) this._clearFloor();
  }

  _exitGuardRoom() {
    const ex = this.floor.exit;
    if (ex && 'guardRoom' in ex) return ex.guardRoom || '';
    return 'records';
  }

  _pickup(me, p) {
    if (p.kind === 'coffee') {
      me.hp = Math.min(me.maxHp, me.hp + me.maxHp * 0.3); me.mana = Math.min(me.maxMana, me.mana + me.maxMana * 0.3);
      me._coffeeUntil = this.t + 3000;
    } else if (p.kind === 'gold') {
      me.gold += p.amount || 50;
      this.emit('gold', { n: p.amount || 50, x: Math.round(p.x), y: Math.round(p.y) });
    } else if (p.kind === 'keycard') {
      const key = String(p.key || 'blue');
      const keyCol = key === 'red' ? '#ff5e5e' : (key === 'gold' ? '#ffd23f' : (key === 'purple' ? '#c084fc' : (key === 'cyan' ? '#00f5d4' : '#39c2ff')));
      const keyTitle = key === 'cyan' ? 'CYAN ROOT KEY' : `${key.toUpperCase()} KEYCARD`;
      this.story.keys.add(key);
      this.emit('announce', { title: keyTitle, sub: 'Opens the matching door', color: keyCol });
      this._say(this.floor.script?.keycard);
    } else if (p.kind === 'note' && p.text) {
      this._say([{ who: 'note', line: p.text }]);
    }
    this.emit('story', {
      k: 'pickup',
      id: p.id,
      kind: p.kind,
      key: p.key,
      amount: p.amount,
      x: Math.round(p.x),
      y: Math.round(p.y),
    });
    this._objective();
  }

  _clearFloor() {
    const st = this.state, s = this.story;
    s.cleared = true;
    if (this._objs.length) this._objClearAll();
    this._say(this.floor.script?.cleared);
    const me = st.champions.get(this.localId);
    const carryOver = me ? {
      level: me.level,
      gold: Math.round(me.gold || 0),
      items: Array.from(me.items || []),
    } : null;
    this.emit('story', {
      k: 'cleared',
      floorId: this.floor.id,
      finale: !!this.floor.finale,
      smashed: s.smashed,
      ms: this.t - s.startedAt,
      allies: s.allies.length,
      carryOver,
    });
    st.phase = 'ended'; st.winner = 'blue';
  }

  /** Recompute the tracker line (main objective + optional one); emits on change. */
  _objective() {
    const s = this.story, st = this.state;
    let text = this.floor.finale ? 'Step onto the launch pad to SHIP AURORA v1.0' : 'Take the stairs up';
    let keyDoorLocked = false;
    for (const d of s.doors) {
      if (d.kind !== 'keycard' || d.state === 'open') continue;
      keyDoorLocked = true;
      const key = d.key || 'blue', K = key.toUpperCase();
      if (s.keys.has(key)) { text = `Open the door with the ${K} keycard`; break; }
      const holderBoss = [...st.units.values()].find((u) => u.alive && u._boss && hasKeyDrop(u._drops, key));
      if (holderBoss) {
        const bRoom = s.rooms.find((r) => r.id === holderBoss._room);
        text = `Defeat ${holderBoss._spec?.name || 'the boss'} in ${bRoom?.name || 'the room'}`;
        break;
      }
      const nest = [...st.units.values()].find((u) => u.alive && u.kind === 'nest'
        && (hasKeyDrop(u._nest?.drops, key) || hasKeyDrop(u._nest?.spawnsBoss?.drops, key)));
      const drop = s.pickups.find((p) => !p.taken && p.kind === 'keycard' && p.key === key);
      const room = nest && s.rooms.find((r) => r.id === nest._room);
      text = nest ? `Destroy the bug nest in the ${room?.name || 'nest room'}` : drop ? `Pick up the ${K} keycard` : `Find the ${K} keycard`;
      break;
    }
    if (!keyDoorLocked) {
      const guardRoom = this._exitGuardRoom();
      const exitBoss = guardRoom
        ? [...st.units.values()].find((u) => u.alive && u._boss && u._room === guardRoom)
        : null;
      if (exitBoss) {
        const room = s.rooms.find((r) => r.id === exitBoss._room);
        text = `Defeat ${exitBoss._spec?.name || 'the boss'} in ${room?.name || 'the exit room'}`;
      }
    }
    const npc = [...st.champions.values()].find((c) => c._npc);
    const nroom = npc && this._roomAt(npc.x, npc.y);
    const optional = npc ? `Optional: talk to ${npc.name}${nroom ? ` (${nroom.name})` : ''}` : '';
    if (text !== s.objective || optional !== s.optional) {
      s.objective = text; s.optional = optional;
      this.emit('story', { k: 'objective', text, optional });
    }
  }

  /** ttl (ms): a line still queued that long after it was said is skipped (room-entry lines). */
  _say(lines, ttl = 0) {
    for (const l of lines || []) this.emit('story', { k: 'say', who: this._who?.[l.who] || l.who, line: l.line, ttl });
  }

  /** The NPC's champion. When you play that champion yourself, the floor's `alt` (else another champion
   *  of the same lane) stands in, so you never meet yourself. */
  _npcChamp(n, mine) {
    const want = CHAMPIONS[n.champ] ? n.champ : 'ops';
    if (want !== mine) return want;
    if (CHAMPIONS[n.alt] && n.alt !== mine) return n.alt;
    const lane = CHAMPIONS[want].lane;
    return CHAMPION_IDS.find((id) => id !== mine && CHAMPIONS[id].lane === lane) || CHAMPION_IDS.find((id) => id !== mine);
  }

  /** Story rule: skills that only hit champions in 5v5 (Zero-Day, Merge Conflict, On My Way, Regression
   *  Barrage) also hit bugs and nests, so every champion's whole kit works on a story floor. */
  _champTargetOk(e) { return !!e.champ || !!e._story; }
}

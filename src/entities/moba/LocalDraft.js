// src/entities/moba/LocalDraft.js — offline champion-select simulation (you + 9 bots), shared by the 2D and 3D select screens.
// Same shape as the server state the select UIs read: phase, selectEndsAt, loadingEndsAt, champs[].
// Author: Duke Nguyen
import { CHAMPIONS, CHAMPION_IDS, ROLE_ORDER, ROLE_PICKS, isChampionId } from '../../../shared/moba/champions.js';
import { DEFAULT_SPELLS, ROLE_SPELLS, validSpellPair } from '../../../shared/moba/spells.js';
import { TEAM_SIZE, SELECT_MS, SELECT_BOT_PICK_MS, SELECT_ALL_LOCKED_MS, LOADING_MS } from '../../../shared/moba/rules.js';

const BOT_NAMES = ['Intern Ivy', 'QA Quinn', 'Sr. Sam', 'PM Pat', 'DevOps Dee', 'Scrum Sid', 'CTO Cleo', 'Temp Tom', 'Archie Tect'];

const rand = (a, b) => a + Math.random() * (b - a);
export const OFFLINE_SELECT_MS = Math.min(SELECT_MS, 20000);  // EP-21: offline pick timer (you vs bots — no need for 30 s)
const OFFLINE_BOT_PICK_MAX_MS = 3000;                   // EP-21: offline bots lock within 3 s

// ═════════════════════════ offline draft (practice) ═════════════════════════
/** Same shape as the server state the scene reads: phase, selectEndsAt, loadingEndsAt, champs[]. */
export class LocalDraft {
  constructor({ name, champ, spells, hat = '' }) {
    const now = Date.now();
    this.phase = 'select';
    this.selectEndsAt = now + OFFLINE_SELECT_MS;
    this.loadingEndsAt = 0;
    this._allLocked = false;
    const myRole = CHAMPIONS[champ]?.lane || 'mid';
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    this.champs = [];
    this.me = {
      id: 'me', team: 'blue', champ: isChampionId(champ) ? champ : '', locked: false,
      spellD: spells[0], spellF: spells[1], name, isBot: false, role: myRole, hat,
    };
    this.champs.push(this.me);
    // Ally roles are decided when each bot picks (from YOUR current pick), see _assignRole.
    for (let i = 0; i < TEAM_SIZE - 1; i++) this._addBot(`b${i}`, 'blue', null, names.pop(), now);
    ROLE_ORDER.forEach((role, i) => this._addBot(`r${i}`, 'red', role, names.pop(), now));
  }

  _addBot(id, team, role, name, now) {
    // EP-21: offline practice drafts fast — bots lock within OFFLINE_BOT_PICK_MAX_MS.
    const lo = Math.min(SELECT_BOT_PICK_MS[0], OFFLINE_BOT_PICK_MAX_MS - 500), hi = Math.min(SELECT_BOT_PICK_MS[1], OFFLINE_BOT_PICK_MAX_MS);
    const lockAt = now + rand(lo, hi);
    const [d, f] = ROLE_SPELLS[role] || DEFAULT_SPELLS;   // ally bots: reset in _assignRole
    this.champs.push({
      id, team, role, name: name || 'Bot', isBot: true, champ: '', locked: false, spellD: d, spellF: f,
      hoverAt: Math.max(now + 400, lockAt - rand(500, 1500)), lockAt,
    });
  }

  /** Champion hovered/locked by a teammate of `who` (enemy duplicates are allowed). */
  takenByTeammate(who, champ) {
    return this.champs.some((c) => c !== who && c.team === who.team && c.champ === champ);
  }

  /** Ally bot role = a lane not used by your CURRENT pick nor by allies that already chose. */
  _assignRole(b) {
    if (b.role) return;
    const used = new Set(this.champs.filter((c) => c !== b && c.team === b.team && c.role && (c.isBot ? c.champ : true))
      .map((c) => (c === this.me ? (CHAMPIONS[c.champ]?.lane || c.role) : c.role)));
    const free = ROLE_ORDER.filter((r) => !used.has(r));
    b.role = free[Math.floor(Math.random() * free.length)] || ROLE_ORDER[Math.floor(Math.random() * ROLE_ORDER.length)];
    const [d, f] = ROLE_SPELLS[b.role] || DEFAULT_SPELLS;
    b.spellD = d; b.spellF = f;
  }

  /** Final roles for the handoff: your champion's lane + one distinct lane per ally. */
  finalRoles() {
    const myLane = CHAMPIONS[this.me.champ]?.lane || this.me.role;
    const used = new Set([myLane]);
    const out = new Map();
    const allies = this.champs.filter((c) => c.team === 'blue' && c !== this.me);
    for (const c of allies) {           // keep a bot's own lane when still free
      const lane = CHAMPIONS[c.champ]?.lane;
      const want = !used.has(c.role) ? c.role : (lane && !used.has(lane) ? lane : null);
      if (want) { out.set(c.id, want); used.add(want); }
    }
    for (const c of allies) {
      if (out.has(c.id)) continue;
      const r = ROLE_ORDER.find((x) => !used.has(x)) || c.role || 'mid';
      out.set(c.id, r); used.add(r);
    }
    return out;
  }

  _botChoice(b) {
    this._assignRole(b);
    const free = (id) => !this.takenByTeammate(b, id);
    const pool = (ROLE_PICKS[b.role] || []).filter(free);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    const any = CHAMPION_IDS.filter(free);
    return any[Math.floor(Math.random() * any.length)] || CHAMPION_IDS[0];
  }

  tick(now) {
    if (this.phase === 'select') {
      for (const b of this.champs) {
        if (!b.isBot || b.locked) continue;
        if (!b.champ && now >= b.hoverAt) b.champ = this._botChoice(b);
        if (now >= b.lockAt) {
          if (!b.champ || this.takenByTeammate(b, b.champ)) b.champ = this._botChoice(b);
          b.locked = true;
        }
      }
      if (!this._allLocked && this.champs.every((c) => c.locked)) {
        this._allLocked = true;
        this.selectEndsAt = Math.min(this.selectEndsAt, now + SELECT_ALL_LOCKED_MS);
      }
      if (now >= this.selectEndsAt) {
        for (const c of this.champs) {
          if (c.locked) continue;
          if (!c.champ || this.takenByTeammate(c, c.champ)) c.champ = this._botChoice(c);
          c.locked = true;
        }
        this.phase = 'loading';
        this.loadingEndsAt = now + LOADING_MS;
      }
    } else if (this.phase === 'loading' && now >= this.loadingEndsAt) {
      this.phase = 'playing';
    }
  }

  pick(champ) {
    const me = this.me;
    if (this.phase !== 'select' || me.locked || !isChampionId(champ) || this.takenByTeammate(me, champ)) return;
    me.champ = champ;
  }

  lock() { if (this.phase === 'select' && this.me.champ && !this.me.locked) this.me.locked = true; }

  spells(d, f) { if (validSpellPair(d, f)) { this.me.spellD = d; this.me.spellF = f; } }
}

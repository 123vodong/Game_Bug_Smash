// server/game/moba/Cv.js — CV pickups (Recruiter). Spec: docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md section 2.4.
// Author: Duke Nguyen
//
// A CV is an fx-only ground object (not in state.units, no HP): { oid, ownerId, team, x, y, until }. Capped per champion by
// kit.cv.max (oldest removed first). Only the owner collects (heal + cooldown reduction with a rolling cap); an enemy champion
// walking onto a CV destroys it.
import { scaledAmount } from '../../../shared/moba/rules.js';
import { KIT_TUNING } from '../../../shared/moba/champions.js';
import { CHAMP_RADIUS } from '../../../shared/moba/map.js';
import { nearestFree } from '../../../shared/moba/nav.js';

const SLOTS = ['q', 'w', 'e', 'r'];
const round = (v) => Math.round(v);

export class Cv {
  constructor(room) {
    this.room = room;
    this.list = new Map(); // oid -> cv
    this._seq = 0;
    this._nextAt = 0;
  }

  cfg(ch) { return ch?.def?.kit?.cv || null; }

  /** Live CVs of one champion, oldest first. */
  of(ch) {
    const out = [];
    for (const v of this.list.values()) if (v.ownerId === ch.id) out.push(v);
    return out;
  }

  count(ch) { let n = 0; for (const v of this.list.values()) if (v.ownerId === ch.id) n++; return n; }

  clear() { this.list.clear(); }

  /** Drop `n` CVs of `owner` around (x, y). */
  drop(owner, n, x, y, now) {
    const c = this.cfg(owner);
    if (!c || !(n > 0)) return;
    const max = Math.min(c.max, KIT_TUNING.MAX_CV_PER_CHAMP);
    for (let i = 0; i < n; i++) {
      const own = this.of(owner);
      if (own.length >= max) this._remove(own[0], 'expire');
      const p = nearestFree(x + (i ? 36 : 0), y + (i ? 12 : 0), 20);
      const cv = { oid: `cv_${++this._seq}`, ownerId: owner.id, team: owner.team, x: p.x, y: p.y, until: now + c.ms };
      this.list.set(cv.oid, cv);
      this.room._fx({ k: 'obj', oid: cv.oid, kind: 'cv', sid: owner.id, team: owner.team, x: round(cv.x), y: round(cv.y), ms: c.ms });
    }
  }

  _remove(cv, by, id) {
    this.list.delete(cv.oid);
    this.room._fx({ k: 'objEnd', oid: cv.oid, by, ...(id ? { id } : {}) });
  }

  /** A champion skill of `caster` hit champion `t`: drop perVictim CV at the victim, at most once per victimGapMs per victim. */
  onSkillHit(caster, t, now) {
    const c = this.cfg(caster);
    if (!c || t.etype !== 'champ' || t.team === caster.team) return;
    const m = caster._cvVictim || (caster._cvVictim = {});
    if (now - (m[t.id] ?? -1e9) < c.onSkillHit.victimGapMs) return;
    m[t.id] = now;
    this.drop(caster, c.onSkillHit.perVictim, t.x, t.y, now);
  }

  /** `v` died; `killer` and `assisters` earned the takedown: any Recruiter among them drops onTakedown CVs. */
  onTakedown(v, killer, assisters, now) {
    for (const c of [killer, ...(assisters || [])]) {
      const cfg = this.cfg(c);
      if (cfg && !c.dead) this.drop(c, cfg.onTakedown, v.x, v.y, now);
    }
  }

  /** Collect one CV: heal and cooldown reduction (per slot, capMs per rolling capWindowMs; past the cap it only heals). */
  collect(ch, cv, now) {
    const c = this.cfg(ch);
    this._remove(cv, 'take', ch.id);
    this.room._heal(ch, scaledAmount(c.heal, ch.level, ch.ad, ch.ap, ch.maxHp));
    const log = ch._cvCdr || (ch._cvCdr = { q: [], w: [], e: [], r: [] });
    for (const s of SLOTS) {
      const ev = (log[s] = log[s].filter((e) => now - e.at < c.capWindowMs));
      const used = ev.reduce((a, e) => a + e.ms, 0);
      const ms = Math.min(c.cdrMs[s], c.capMs - used, Math.max(0, (ch.cd[s] || 0) - now));
      if (ms > 0) { ch.cd[s] -= ms; ev.push({ at: now, ms }); }
    }
    this.room.kits.feed(`cv:${ch.id}`, { a: ch.name });
  }

  /** spec.cvCollect: every live own CV within `radius` at once. */
  collectAll(ch, radius, now) {
    for (const cv of this.of(ch)) if (Math.hypot(cv.x - ch.x, cv.y - ch.y) <= radius) this.collect(ch, cv, now);
  }

  /** Nearest own CV within `r` of the champion (bots). */
  nearest(ch, r) {
    let best = null, bd = r;
    for (const cv of this.of(ch)) {
      const d = Math.hypot(cv.x - ch.x, cv.y - ch.y);
      if (d <= bd) { best = cv; bd = d; }
    }
    return best;
  }

  tick(now) {
    if (!this.list.size || now < this._nextAt) return;
    this._nextAt = now + KIT_TUNING.OBJ_TICK_MS;
    const room = this.room;
    for (const cv of [...this.list.values()]) {
      const owner = room.champs.get(cv.ownerId);
      if (!owner || owner.dead) { this._remove(cv, 'expire'); continue; }
      if (now >= cv.until) { this._remove(cv, 'expire'); continue; }
      const c = this.cfg(owner);
      const reach = c.r + CHAMP_RADIUS;
      if (Math.hypot(owner.x - cv.x, owner.y - cv.y) <= reach) { this.collect(owner, cv, now); continue; }
      if (!c.deny) continue;
      for (const e of room.champs.values()) {
        if (e.dead || e.team === cv.team || Math.hypot(e.x - cv.x, e.y - cv.y) > reach) continue;
        this._remove(cv, 'deny', e.id);
        room.kits.feed(`cvDeny:${e.id}`, { a: e.name });
        break;
      }
    }
  }

  /** `kit:cv:<n>` while the champion has live CVs. */
  tag(ch) {
    if (!this.cfg(ch)) return '';
    const n = this.count(ch);
    return n > 0 ? `kit:cv:${n}` : '';
  }

  /** Death, respawn, match start: the champion's CVs vanish. */
  reset(ch) {
    if (!this.list.size) { ch._cvCdr = null; ch._cvVictim = null; return; }
    for (const cv of this.of(ch)) this._remove(cv, 'expire');
    ch._cvCdr = null; ch._cvVictim = null;
  }
}

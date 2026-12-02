// server/game/moba/Ricochet.js — Viral R chain ult. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md section 1.3.
// Author: Duke Nguyen
//
// The caster is locked (no move, attack, cast, summoner spell) and untargetable for the whole bounce. The untarget window is set
// directly on `_untargetUntil` (a channel hold, not capped by CC_TUNING.MAX_MS.untarget); it is bounded by `ricochet.maxMs`.
const round = (v) => Math.round(v);
const hpPct = (e) => e.hp / Math.max(1, e.maxHp);

export class Ricochet {
  constructor(room) { this.room = room; }

  /** `type:'target'` + `ricochet{}` (TYPE_HANDLERS.target). */
  cast(ch, slot, spec, aim, now) {
    const room = this.room, rc = spec.ricochet;
    const t = room._skillTarget(ch, aim, true, spec.range);
    if (!t) return false;
    const cdMs = Math.max(0, (ch.cd[slot] || now) - now); // the room already started the full cooldown
    if ((t._spellShieldUntil || 0) > now) { // a spell shield on the first target fizzles the ult
      t._spellShieldUntil = 0;
      room._fx({ k: 'hit', id: t.id, color: 0xffffff });
      ch.cd[slot] = now + cdMs * 0.4;
      room._fx({ k: 'ricochetEnd', sid: ch.id, why: 'blocked' });
      return true;
    }
    const r = { slot, spec, rc, cdMs, amount: room.skills.amount(ch, spec.dmg, slot), until: now + rc.maxMs, launched: 0, landed: 0, hits: new Map(), at: { x: ch.x, y: ch.y } };
    ch._rico = r;
    ch._castLockUntil = r.until;
    ch._untargetUntil = r.until;
    ch.order = null; ch.atkTarget = '';
    room._cancelRecall(ch);
    const fd = Math.hypot(t.x - ch.x, t.y - ch.y) || 1;
    ch.faceX = (t.x - ch.x) / fd; ch.faceY = (t.y - ch.y) / fd;
    room._fx({ k: 'untarget', id: ch.id, ms: rc.maxMs, x: round(ch.x), y: round(ch.y) });
    room._fx({ k: 'ricochet', sid: ch.id, ms: rc.maxMs, color: spec.color });
    this._launch(ch, r, t, rc.firstDelayMs, now);
    room.kits.feed('ricochet', { a: ch.name });
    return true;
  }

  _launch(ch, r, t, ms, now) {
    r.launched++;
    r.hits.set(t.id, (r.hits.get(t.id) || 0) + 1);
    r.pend = { tid: t.id, at: now + ms };
    this.room._fx({ k: 'ricochetHop', sid: ch.id, n: r.launched, x0: round(r.at.x), y0: round(r.at.y), x1: round(t.x), y1: round(t.y), tid: t.id, ms, color: r.spec.color });
  }

  tick(now) {
    for (const ch of this.room.champs.values()) if (ch._rico) this._step(ch, ch._rico, now);
  }

  _step(ch, r, now) {
    const room = this.room, rc = r.rc;
    if (now >= r.until) return this.end(ch, 'done', now);
    if (now < r.pend.at) return;
    const t = room.champs.get(r.pend.tid);
    r.landed++;
    if (t && room._isAlive(t)) {
      r.at = { x: t.x, y: t.y };
      room.skills._applyHit(ch, t, r.spec, r.amount * (1 + rc.ramp * (r.landed - 1)), now, ch.x, ch.y); // shield / untarget / stasis consume the hop
    }
    if (r.landed >= rc.hops) return this.end(ch, 'done', now);
    const next = this._next(ch, r, t, now);
    if (!next) return this.end(ch, 'no_target', now);
    this._launch(ch, r, next, rc.hopMs, now);
  }

  /** Trending-marked first, then lowest HP%; the champion just hit is only chosen again when nobody else is in range. */
  _next(ch, r, cur, now) {
    const room = this.room;
    const ok = (e) => e.team !== ch.team && room._isAlive(e) && room.canSee(ch.team, e, now) && !((e._untargetUntil || 0) > now)
      && (r.hits.get(e.id) || 0) < r.rc.rehitMax && Math.hypot(e.x - r.at.x, e.y - r.at.y) <= r.rc.range;
    const trending = (e) => (e._marks?.trending && e._marks.trending.until > now ? 0 : 1);
    const pool = [...room.champs.values()].filter(ok);
    const others = pool.filter((e) => e !== cur);
    const list = others.length ? others : pool;
    list.sort((a, b) => trending(a) - trending(b) || hpPct(a) - hpPct(b));
    return list[0] || null;
  }

  end(ch, why, now) {
    const r = ch._rico;
    if (!r) return;
    ch._rico = null;
    ch._castLockUntil = 0;
    ch._untargetUntil = 0;
    const room = this.room;
    if (why !== 'dead') {
      room._applyCC(ch, { slow: r.rc.postSlow }, now);
      ch.cd[r.slot] = now + r.cdMs * (r.landed >= 2 ? 1 : 0.4); // the cooldown starts when the chain ends
    }
    room._fx({ k: 'ricochetEnd', sid: ch.id, why });
  }

  reset(ch) { if (ch._rico) this.end(ch, 'dead', Date.now()); }
}

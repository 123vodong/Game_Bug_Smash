// server/game/moba/Bleed.js — stacking Bleed (Lex). Spec: docs/superpowers/specs/2026-12-01-new-champions-batch1-design.md section 2.1.
// Author: Duke Nguyen
//
// State lives on the TARGET: `t._bleed[srcId] = { n, until, next }`. Ticks go through room._dealDamage (kind 'bleed'),
// so armor, kill credit and assists apply but no on-hit passive or mark ever fires. Bleed is not CC: not cleansable,
// no diminishing returns, ignores spell shield.
import { scaledAmount } from '../../../shared/moba/rules.js';

export class Bleed {
  constructor(room) {
    this.room = room;
    this.targets = new Set(); // every target that currently carries at least one bleed
  }

  clear() { this.targets.clear(); }

  /** Champions, minions and non-epic monsters can bleed; structures, objects, pets and Epics cannot. */
  valid(t) {
    return !!t && !t.epic && t.etype !== 'struct' && t.utype !== 'obj' && t.utype !== 'pet';
  }

  /** Stacks applied per basic attack (`buff.bleedPerHit` overrides the champion's `kit.bleed.perHit` while active). */
  perHit(src, now) {
    let n = src.def.kit.bleed.perHit;
    for (const b of src.buffs) if (b.until > now && b.stats?.bleedPerHit) n = b.stats.bleedPerHit;
    return n;
  }

  apply(src, t, stacks, now) {
    const cfg = src?.def?.kit?.bleed;
    if (!cfg || !(stacks > 0) || !this.valid(t) || !this.room._isAlive(t)) return 0;
    const m = t._bleed || (t._bleed = {});
    let b = m[src.id];
    if (!b || b.until <= now) b = m[src.id] = { n: 0, until: 0, next: now + cfg.tickMs };
    b.n = Math.min(cfg.max, b.n + stacks);
    b.until = now + cfg.ms;
    this.targets.add(t);
    this.room._fx({ k: 'bleed', id: t.id, sid: src.id, n: b.n, ms: cfg.ms });
    return b.n;
  }

  stacksOn(t, srcId, now) {
    const b = t?._bleed?.[srcId];
    return b && b.until > now ? b.n : 0;
  }

  /** Highest live stack count on `t` from any source (the synced `kit:bleed` tag). */
  maxStacks(t, now) {
    const m = t?._bleed;
    if (!m) return 0;
    let n = 0;
    for (const id in m) if (m[id].until > now && m[id].n > n) n = m[id].n;
    return n;
  }

  /** Remove the caster's stacks from `t` and return how many there were. */
  consume(src, t, now) {
    const n = this.stacksOn(t, src.id, now);
    if (n > 0) {
      delete t._bleed[src.id];
      this.room._fx({ k: 'bleed', id: t.id, sid: src.id, n: 0, ms: 0 });
    }
    return n;
  }

  tick(now) {
    const room = this.room;
    for (const t of this.targets) {
      const m = t._bleed;
      if (!m || !room._isAlive(t)) { t._bleed = null; this.targets.delete(t); continue; }
      for (const sid in m) {
        const b = m[sid];
        const src = room.champs.get(sid);
        const cfg = src?.def?.kit?.bleed;
        if (!cfg || b.until <= now) {
          delete m[sid];
          room._fx({ k: 'bleed', id: t.id, sid, n: 0, ms: 0 });
          continue;
        }
        while (now >= b.next && room._isAlive(t)) {
          b.next += cfg.tickMs;
          room._dealDamage(src, t, b.n * scaledAmount(cfg.tick, src.level, src.ad, src.ap, src.maxHp), { kind: 'bleed' });
        }
        if (!room._isAlive(t)) break;
      }
      if (!room._isAlive(t) || !Object.keys(m).length) { t._bleed = null; this.targets.delete(t); }
    }
  }
}

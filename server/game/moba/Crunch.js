// server/game/moba/Crunch.js — Indie: Tumble empowered attack and the Crunch Counter. Spec:
// docs/superpowers/specs/2026-12-01-new-champions-batch1-design.md section 2.5.
// Author: Duke Nguyen
//
// Both ride the basic attack: TeamRoom._dealDamage calls onAttack() after a landed kind 'atk' hit (blind / disarm deal none,
// so they freeze the counter). The bonus damage uses kind 'crunch', which never crits and never procs on-hit effects.
import { scaledAmount } from '../../../shared/moba/rules.js';

const round = (v) => Math.round(v);

export class Crunch {
  constructor(room) { this.room = room; }

  /** `tumble` on a dash that just ended: arm the empowered attack, optionally reset the attack timer. */
  tumble(ch, slot, spec, now) {
    const tb = spec.tumble;
    ch._tumble = { until: now + tb.empowerMs, bonus: this.room.skills.amount(ch, tb.bonus, slot) };
    if (tb.resetAttack) ch.atkReadyAt = 0;
  }

  /** Targets that can take a counter hit: champions, minions, monsters. */
  valid(t) { return !!t && t.etype !== 'struct' && t.utype !== 'obj' && t.utype !== 'pet' && this.room._isAlive(t); }

  /** A basic attack of `src` landed on `t` (still alive). */
  onAttack(src, t, now) {
    if (!this.valid(t)) return;
    const tb = src._tumble;
    if (tb) {
      src._tumble = null;
      if (tb.until > now) this.room._dealDamage(src, t, tb.bonus, { kind: 'crunch', dmgType: 'physical' });
    }
    this.count(src, t, now);
  }

  /** One count toward the Crunch Counter (a basic attack, or a `crunchCount` skill hit). */
  count(src, t, now) {
    const cfg = src.def?.kit?.crunch;
    if (!cfg || !this.valid(t)) return;
    if (now - (src._crunchAt || 0) > cfg.idleResetMs) src._crunch = 0;
    src._crunchAt = now;
    let every = cfg.every;
    for (const b of src.buffs) if (b.until > now && b.stats?.crunchEvery) every = Math.min(every, b.stats.crunchEvery);
    src._crunch = (src._crunch || 0) + 1;
    if (src._crunch < every) return;
    src._crunch = 0;
    let dmg = Math.max(scaledAmount(cfg.min, src.level, src.ad, src.ap, src.maxHp), cfg.pctMaxHp * t.maxHp);
    if (t.utype === 'minion') dmg *= cfg.unitPct;
    else if (t.utype === 'monster') dmg = Math.min(dmg, t.epic ? cfg.capEpic : cfg.capMonster);
    const dealt = this.room._dealDamage(src, t, dmg, { kind: 'crunch', trueDmg: true });
    this.room._fx({ k: 'crunchHit', sid: src.id, tid: t.id, dmg: round(dealt), x: round(t.x), y: round(t.y) });
    if (cfg.qCdRefundMs && src.cd?.q > now) src.cd.q = Math.max(now, src.cd.q - cfg.qCdRefundMs);
    if (t.etype === 'champ') this.room.kits.feed('crunch', { a: src.def.name });
  }
}

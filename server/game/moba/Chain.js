// server/game/moba/Chain.js — Closer: 3-step chain dash (`dashChain`), all-damage lifesteal (`kit.lifesteal`) and the
// killRefund-on-R buff. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch1-design.md section 2.2.
// Author: Duke Nguyen
//
// Step 1 is a normal cast (SkillEngine._dash calls start()). Presses 2..N arrive as `recast` mode 'dashChain', are free,
// must come inside the window and at least gapMs after the previous step. The cooldown restarts, in full, when the chain ends.
import { MIN_AIM_DIST } from './SkillEngine.js';

const AUTO_AIM_SLACK = 150;

export class Chain {
  constructor(room) { this.room = room; }

  /** Step 1 landed: open the window. The room already set `cd[slot]` for the full cooldown. */
  start(ch, slot, spec, now) {
    const ms = spec.recast.ms;
    ch._chain = { slot, spec, step: 1, until: now + ms, last: now, cdMs: Math.max(0, (ch.cd[slot] || 0) - now) };
    this.room._fx({ k: 'dashChain', sid: ch.id, step: 1, ms });
  }

  /** Press 2..N (SkillEngine.recast, mode 'dashChain'). Returns false when the press is not allowed (nothing happens). */
  step(ch, slot, spec, aim, now) {
    const c = ch._chain;
    if (!c || c.slot !== slot || now >= c.until || now - c.last < spec.dashChain.gapMs) return false;
    const st = spec.dashChain.steps[c.step];
    if (!st) return false;
    let a = aim;
    if (!aim.id && Math.hypot(aim.x - ch.x, aim.y - ch.y) < MIN_AIM_DIST) a = this._nearestFoe(ch, (st.range || 0) + AUTO_AIM_SLACK, now) || aim;
    const sp = { ...spec, ...st, recast: null, dashChain: null, _slot: slot, _chainStep: c.step + 1 };
    if (!this.room.skills._dash(ch, slot, sp, a, now)) return false;
    c.step++;
    c.last = now;
    this.room._fx({ k: 'dashChain', sid: ch.id, step: c.step, ms: spec.recast.ms });
    if (c.step >= spec.dashChain.steps.length) this.end(ch, 'done', now);
    else {
      c.until = now + spec.recast.ms;
      ch._recast[slot] = { until: c.until, x0: ch.x, y0: ch.y };
    }
    return true;
  }

  _nearestFoe(ch, reach, now) {
    let best = null, bd = reach;
    for (const e of this.room.champs.values()) {
      if (e.dead || e.team === ch.team || (e._untargetUntil || 0) > now || !this.room.canSee(ch.team, e, now)) continue;
      const d = Math.hypot(e.x - ch.x, e.y - ch.y) - e.radius;
      if (d <= bd) { bd = d; best = e; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  end(ch, why, now) {
    const c = ch._chain;
    if (!c) return;
    ch._chain = null;
    if (ch._recast) ch._recast[c.slot] = null;
    ch.cd[c.slot] = now + c.cdMs; // the cooldown starts when the chain ends
    this.room._fx({ k: 'dashChainEnd', sid: ch.id, why });
    if (why === 'done') this.room.kits.feed('chain', { a: ch.def?.name || ch.name });
  }

  /** Window expiry and hard-CC cancel (stun, airborne, suppress, charm, fear, taunt, poly, knock). Death clears via Kits.reset. */
  tick(now) {
    for (const ch of this.room.champs.values()) {
      const c = ch._chain;
      if (!c) continue;
      if (ch.dead) { ch._chain = null; continue; }
      if (this.room.cc.hardOn(ch, now)) this.end(ch, 'cancel', now);
      else if (now >= c.until) this.end(ch, 'expire', now);
    }
  }

  // ───────────────────────── lifesteal ─────────────────────────
  /** After any damage instance by `src`: heal a share of the HP actually removed (shields excluded). */
  lifesteal(src, t, hpLoss, now) {
    const cfg = src.def?.kit?.lifesteal;
    if (!cfg || !(hpLoss > 0) || src.dead) return;
    let pct = 0;
    if (t.etype === 'champ') pct = cfg.pct;
    else if (t.etype === 'unit' && t.utype !== 'obj' && t.utype !== 'pet') pct = cfg.unitPct; // structures and objects give nothing
    if (!(pct > 0)) return;
    for (const b of src.buffs) if (b.until > now && b.stats?.lifestealPct) pct += b.stats.lifestealPct;
    pct = Math.min(cfg.cap ?? 1, pct);
    src.hp = Math.min(src.maxHp, src.hp + hpLoss * pct * this.room._healMul(src, now));
  }

  // ───────────────────────── R: killRefund on a buff ─────────────────────────
  /** `self` spec with killRefund: a champion kill by the caster during the buff refunds `slot`. */
  arm(ch, slot, spec, now) {
    const k = spec.killRefund;
    ch._krf = { slot: k.slot || slot, pct: k.pct, until: now + (spec.duration || 0) };
  }

  onKill(killer, victim, now) {
    const k = killer._krf;
    if (!k || k.until <= now || killer.dead || !killer.cd) return;
    killer.cd[k.slot] = now + Math.max(0, (killer.cd[k.slot] || 0) - now) * (1 - k.pct);
    this.room._fx({ k: 'buff', sid: killer.id, slot: k.slot, color: 0xffd23f });
  }
}

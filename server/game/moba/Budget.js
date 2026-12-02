// server/game/moba/Budget.js — Budget bar and Overdraft form (Ledger). Spec: docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md section 2.2.
// Author: Duke Nguyen
//
// State on the champion: _budget (float), _budgetMax, _budgetFull (refill pending), _budgetHitAt, _overdraftUntil.
// The bar absorbs physical and magic damage after armor / MR and shields, before HP; true damage skips it.
import { scaledAmount } from '../../../shared/moba/rules.js';

const round = (v) => Math.round(v);

export class Budget {
  constructor(room) { this.room = room; }

  cfg(ch) { return ch?.def?.kit?.budget || null; }

  reset(ch) {
    ch._budget = 0; ch._budgetMax = 0; ch._budgetFull = !!this.cfg(ch); ch._budgetHitAt = 0; ch._overdraftUntil = 0;
  }

  /** Keep the max in step with level / max HP; a refill pending (match start, respawn) tops the bar up. */
  refresh(ch) {
    const c = this.cfg(ch);
    if (!c) return;
    const max = Math.max(1, scaledAmount(c.max, ch.level, 0, 0, ch.maxHp));
    if (ch._budgetFull) { ch._budget = max; ch._budgetFull = false; }
    else if (max > ch._budgetMax && ch._budgetMax > 0 && ch._stance !== c.forms.broke) ch._budget += max - ch._budgetMax;
    ch._budgetMax = max;
    ch._budget = Math.min(ch._budget, max);
  }

  /** Damage `dmg` (after mitigation and shields) hits `ch`: returns what is left for HP. */
  absorb(ch, dmg, now, canAbsorb = true) {
    const c = this.cfg(ch);
    if (!c) return dmg;
    this.refresh(ch);
    ch._budgetHitAt = now;
    if (!canAbsorb || !(ch._budget > 0) || ch._stance === c.forms.broke) return dmg;
    const take = Math.min(ch._budget, dmg);
    ch._budget -= take;
    if (ch._budget <= 0.01) {
      ch._budget = 0;
      ch._overdraftUntil = now + c.overdraftMs;
      this.room.kits.setStance(ch, c.forms.broke, now);
      this.room._fx({ k: 'budget', id: ch.id, ev: 'break', pct: 0, x: round(ch.x), y: round(ch.y) });
      this.room.kits.feed(`budget:${ch.id}`, { a: ch.name });
    }
    return dmg - take;
  }

  /** Solvent only: add `pct` of the max to the bar. */
  gain(ch, pct, now) {
    const c = this.cfg(ch);
    if (!c || ch._stance === c.forms.broke) return false;
    this.refresh(ch);
    ch._budget = Math.min(ch._budgetMax, ch._budget + pct * ch._budgetMax);
    this.room._fx({ k: 'budget', id: ch.id, ev: 'gain', pct: this.pct(ch), x: round(ch.x), y: round(ch.y) });
    return true;
  }

  /** Leave Overdraft with `restorePct` of the max; Bailout also costs HP (never lethal, bypasses the bar and shields). */
  exitOverdraft(ch, now, restorePct, hpCostPct = 0) {
    const c = this.cfg(ch);
    if (!c || ch._stance !== c.forms.broke) return false;
    if (hpCostPct > 0) ch.hp = Math.max(Math.min(ch.hp, c.hpFloor), ch.hp - hpCostPct * ch.maxHp);
    ch._overdraftUntil = 0;
    this.refresh(ch);
    ch._budget = restorePct * ch._budgetMax;
    ch._budgetHitAt = now;
    this.room.kits.setStance(ch, c.forms.ok, now);
    this.room._fx({ k: 'budget', id: ch.id, ev: 'restore', pct: this.pct(ch), x: round(ch.x), y: round(ch.y) });
    return true;
  }

  /** Bailout (spec.budget.endOverdraft). False outside Overdraft: the cast fails with nothing spent. */
  bailout(ch, spec, now) {
    if (!this.exitOverdraft(ch, now, spec.restorePct, spec.nonLethal ? spec.hpCostPct : 0)) return false;
    this.room.kits.feed(`bailout:${ch.id}`, { a: ch.name });
    return true;
  }

  pct(ch) { return ch._budgetMax > 0 ? Math.max(0, Math.min(100, Math.round((ch._budget / ch._budgetMax) * 100))) : 0; }

  tick(ch, now, dt) {
    const c = this.cfg(ch);
    if (!c) return;
    this.refresh(ch);
    if (ch._stance === c.forms.broke) {
      if (now >= ch._overdraftUntil) this.exitOverdraft(ch, now, c.restorePct);
    } else if (now - ch._budgetHitAt >= c.regenDelayMs && ch._budget < ch._budgetMax) {
      ch._budget = Math.min(ch._budgetMax, ch._budget + c.regenPctPerSec * ch._budgetMax * (dt / 1000));
    }
  }

  /** `kit:budget:<0-100>` in steps of 5, '' for champions without a budget. */
  tag(ch) {
    if (!this.cfg(ch)) return '';
    return `kit:budget:${Math.round(this.pct(ch) / 5) * 5}`;
  }
}

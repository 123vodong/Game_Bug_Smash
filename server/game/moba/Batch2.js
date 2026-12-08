// server/game/moba/Batch2.js — roster batch 2 (Ledger, Roadmap, Recruiter, Arch, Cloudy, Router): the room's single entry point.
// Spec: docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md. Author: Duke Nguyen
//
// Owns the five primitive modules (budget, charge, cv, flight, bounce) so TeamRoom, Kits and SkillEngine need one hook line each,
// plus the two small passives that need no module of their own (Kickoff Meeting, Hot Migration).
import { Budget } from './Budget.js';
import { Charge } from './Charge.js';
import { Cv } from './Cv.js';
import { Flight } from './Flight.js';
import { Bounce } from './Bounce.js';
import { CC_FIELD } from './Cc.js';
import { championPassive } from '../../../shared/moba/champions.js';

const HARD_DOWN = ['stun', 'airborne', 'charm', 'fear', 'taunt', 'suppress']; // CC that brings a flyer down
const KICKOFF = { pct: 0.06, ms: 3000, gapMs: 8000, max: 3 };
const HOT = { windowMs: 3000, dmgMul: 1.4, slow: { pct: 0.2, ms: 1000 }, pierceMul: 0.5, pierceReach: 260, pierceWidth: 70 };

export class Batch2 {
  constructor(room) {
    this.room = room;
    this.budget = new Budget(room);
    this.charge = new Charge(room);
    this.cv = new Cv(room);
    this.flight = new Flight(room);
    this.bounce = new Bounce(room);
  }

  clear() { this.cv.clear(); }

  /** Match start, respawn, death (Kits.reset). */
  reset(ch) {
    this.budget.reset(ch);
    this.charge.reset(ch);
    this.flight.reset(ch);
    this.cv.reset(ch);
    ch._hotUntil = 0; ch._kick = null;
  }

  tick(now, dt) {
    for (const ch of this.room.champs.values()) {
      if (ch.dead) continue;
      if (ch.def.kit?.budget) this.budget.tick(ch, now, dt);
      if (ch._flightUntil > 0) this.flight.tick(ch, now);
    }
    this.charge.tick(now, dt);
    this.cv.tick(now);
  }

  /** Synced `kit:` tags of the batch 2 primitives (joined with commas, '' when none). */
  tags(ch, now) {
    const out = [this.budget.tag(ch), this.cv.tag(ch), this.charge.tag(ch)].filter(Boolean);
    return out.join(',');
  }

  /** room._applyCC: true = this CC key is ignored (Roadmap charging). */
  ccGate(t, key, now) { return t._unstoppableUntil > now && this.charge.blocks(t, key, now); }

  /** room._applyCC after the CC: a hard CC that landed on a flyer brings it down. */
  afterCc(t, now) {
    for (const k of HARD_DOWN) {
      const f = k === 'stun' ? 'stunnedUntil' : CC_FIELD[k];
      if ((t[f] || 0) > now) { this.flight.downedBy(t, now); return; }
    }
  }

  /** A stance SKILL switched form (Cloudy W): Hot Migration empowers the next attack. */
  onStance(ch, now) {
    if (championPassive(ch.def)?.id === 'hot_migration') ch._hotUntil = now + HOT.windowMs;
  }

  /** SkillEngine._applyHit on a champion: CV drops (Recruiter) and Kickoff Meeting (Roadmap). */
  onSkillHit(caster, t, now) {
    if (t.etype !== 'champ' || t.team === caster.team) return;
    if (caster.def?.kit?.cv) this.cv.onSkillHit(caster, t, now);
    if (championPassive(caster.def)?.id === 'kickoff') this._kickoff(caster, t, now);
  }

  _kickoff(caster, t, now) {
    const m = caster._kick || (caster._kick = {});
    if (now - (m[t.id] ?? -1e9) < KICKOFF.gapMs) return;
    let live = 0;
    for (const id in m) if (now - m[id] < KICKOFF.gapMs) live++;
    if (live >= KICKOFF.max) return;
    m[t.id] = now;
    this.room._addShield(caster, KICKOFF.pct * caster.maxHp, now + KICKOFF.ms, caster);
  }

  /** SkillEngine.cast succeeded: spec keys budget.gainPct, cvDrop, cvCollect. (ox, oy) = where the caster stood at cast start. */
  onCast(ch, slot, spec, now, ox, oy) {
    if (spec.budget?.gainPct) this.budget.gain(ch, spec.budget.gainPct, now);
    if (spec.cvDrop && ch.def.kit?.cv) this.cv.drop(ch, spec.cvDrop.n, spec.cvDrop.at === 'target' ? ch.x : ox, spec.cvDrop.at === 'target' ? ch.y : oy, now);
    if (spec.cvCollect && ch.def.kit?.cv) this.cv.collectAll(ch, spec.cvCollect.radius, now);
  }

  /** _onChampDeath: a Recruiter among the killer and assisters drops CVs at the victim. */
  onTakedown(v, killer, assisters, now) { this.cv.onTakedown(v, killer, assisters, now); }

  /**
   * Hot Migration, on the empowered basic attack (called from _dealDamage, kind 'atk'). Returns the damage multiplier.
   * Edge slows the target; Core pierces to a second enemy standing behind it (kind 'spell': no passives or on-hit).
   */
  hotAttack(src, t, raw, now) {
    src._hotUntil = 0;
    const room = this.room;
    if (src._stance === 'edge') room._applyCC(t, { slow: HOT.slow }, now, src);
    else if (src._stance === 'core') {
      const dx = t.x - src.x, dy = t.y - src.y, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      let best = null, bd = Infinity;
      const consider = (e) => {
        if (e === t || e.team === src.team || !room._isAlive(e) || e.etype === 'struct' || e.utype === 'obj' || e.utype === 'pet' || e.utype === 'ward') return;
        const ex = e.x - t.x, ey = e.y - t.y;
        const along = ex * ux + ey * uy, perp = Math.abs(ex * uy - ey * ux);
        if (along <= 0 || along > HOT.pierceReach || perp > HOT.pierceWidth + (e.radius || 0) || along >= bd) return;
        best = e; bd = along;
      };
      for (const c of room.champs.values()) consider(c);
      for (const u of room._unitsNear(t.x, t.y, HOT.pierceReach + 80)) consider(u);
      if (best) room._dealDamage(src, best, raw * HOT.dmgMul * HOT.pierceMul, { kind: 'spell', slot: 'p', label: 'Hot Migration' });
    }
    return HOT.dmgMul;
  }
}

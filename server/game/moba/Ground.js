// server/game/moba/Ground.js — soft `ground` status (Mod R). Spec: docs/superpowers/specs/2026-12-01-new-champions-batch1-design.md section 2.7.
// Author: Duke Nguyen
//
// A `zone` with `ground { lingerMs }` stamps `groundUntil` on every enemy champion, minion and non-epic monster inside it
// each tick. A grounded unit cannot START a mobility cast (dash, blink, swap, grapple, attach, phase, position rewind,
// shadow swap, Flash). Not DR, not cleansable, ignores spell shield and untargetable. Casts already in flight finish.
import { CC_TUNING } from '../../../shared/moba/champions.js';

const round = (v) => Math.round(v);
const DENY_TYPES = new Set(['dash', 'blink', 'swap', 'grapple', 'attach']);

export class Ground {
  constructor(room) { this.room = room; }

  active(e, now) { return (e.groundUntil || 0) > now; }

  /** One tick of a ground zone area `a` (SkillEngine area record). */
  tickZone(a, now) {
    const room = this.room, linger = a.spec.ground.lingerMs || CC_TUNING.GROUND_LINGER_MS;
    const stamp = (e, champ) => {
      const was = this.active(e, now);
      e.groundUntil = now + linger;
      if (!was && champ) {
        room._fx({ k: 'cc', id: e.id, type: 'ground', ms: linger, sid: a.owner.id, x: round(e.x), y: round(e.y) }); // once on entry
        room.kits.feed('ground');
      }
    };
    for (const c of room.champs.values()) {
      if (c.dead || c.team === a.team) continue;
      if (Math.hypot(c.x - a.x, c.y - a.y) <= a.r + c.radius * 0.5) stamp(c, true);
    }
    for (const u of room.units.values()) {
      if (!u.alive || u.resetting || u.team === a.team || u.epic || u.utype === 'pet' || u.utype === 'obj' || u.utype === 'ward') continue;
      if (Math.hypot(u.x - a.x, u.y - a.y) <= a.r + u.radius * 0.5) stamp(u, false);
    }
  }

  /** Would this resolved spec be denied for a grounded caster? `charge` (unstoppable) is never denied. */
  blocks(spec) {
    if (!spec || spec.type === 'charge') return false;
    return DENY_TYPES.has(spec.type) || spec.shadow?.mode === 'swap' || (spec.type === 'rewind' && !!spec.rewind?.pos) || !!spec.phase || !!spec.blink;
  }

  /** Cast gate: true (after emitting `deny`) when the grounded caster may not cast `spec`. Nothing is spent by the caller. */
  denyCast(ch, slot, spec, now) {
    if (!this.active(ch, now) || !this.blocks(spec)) return false;
    this.deny(ch, slot);
    return true;
  }

  /** Summoner Flash (a `blink` spell) while grounded. */
  denySpell(ch, slot, kind, now) {
    if (kind !== 'blink' || !this.active(ch, now)) return false;
    this.deny(ch, slot);
    return true;
  }

  deny(ch, slot, why = 'kit.groundDenied') {
    this.room._fx({ k: 'deny', id: ch.id, slot, x: round(ch.x), y: round(ch.y), why });
  }
}

// server/game/moba/Flight.js — Arch R flight. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md section 2.5.
// Author: Duke Nguyen
//
// State on the champion: _flightUntil, _flightHide (Set of attacker classes), _landedAt.
// The `flight` stance mods (slow, noAttack) come from the generic stance mods; this module owns the timer, the
// hideFrom rule (minions, monsters, towers and melee champions cannot target the flyer) and the hard-CC takedown.
import { KIT_TUNING } from '../../../shared/moba/champions.js';

export class Flight {
  constructor(room) { this.room = room; }

  /** type 'flight' cast: take off. */
  start(ch, spec, now) {
    const f = spec.flight;
    if (!f || ch._flightUntil > now) return false;
    ch._flightUntil = now + f.ms;
    ch._flightHide = new Set(f.hideFrom || []);
    this.room.kits.setStance(ch, 'flight', now);
    this.room._cancelRecall(ch);
    this.room._fx({ k: 'flight', sid: ch.id, on: 1, ms: f.ms });
    this.room.kits.feed(`flight:${ch.id}`, { a: ch.name });
    return true;
  }

  /** End flight. why: expire | land | downed | death. */
  end(ch, why, now) {
    if (!(ch._flightUntil > 0)) return false;
    ch._flightUntil = 0;
    ch._landedAt = now;
    if (why !== 'death') this.room.kits.setStance(ch, 'base', now);
    this.room._fx({ k: 'flight', sid: ch.id, on: 0, ms: 0, why });
    return true;
  }

  /** Death, respawn, match start: no stale flight. */
  reset(ch) {
    if (ch._flightUntil > 0) this.end(ch, 'death', Date.now());
    ch._flightUntil = 0; ch._flightHide = null; ch._landedAt = 0;
  }

  /** Attacker class of `att` for the hideFrom rule. */
  classOf(att) {
    if (att.etype === 'struct') return 'tower';
    if (att.etype === 'champ') return (att.def?.base?.range ?? 999) <= KIT_TUNING.MELEE_MAX_RANGE ? 'melee' : '';
    if (att.utype === 'minion') return 'minion';
    if (att.utype === 'monster') return 'monster';
    return '';
  }

  /** Can `att` neither target nor auto-attack `t` right now? Skills are never affected (they do not call this). */
  hides(att, t, now = Date.now()) {
    if (!(t?._flightUntil > now) || !t._flightHide) return false;
    const c = this.classOf(att);
    return !!c && t._flightHide.has(c);
  }

  /** A hard CC just landed on `t` (called by the room after the CC was applied). */
  downedBy(t, now) {
    if (!(t._flightUntil > now)) return false;
    this.room._fx({ k: 'ccBreak', id: t.id, type: 'flight', why: 'cancel' });
    this.end(t, 'downed', now);
    this.room.kits.feed(`flightDown:${t.id}`, { a: t.name });
    return true;
  }

  tick(ch, now) {
    if (ch._flightUntil > 0 && now >= ch._flightUntil) this.end(ch, 'expire', now);
  }
}

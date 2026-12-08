// server/game/moba/Attach.js — Aide rides an ally. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md section 1.6.
// Author: Duke Nguyen
//
// While attached Aide is untargetable (`_untargetUntil` set for the whole attach, not capped by CC_TUNING.MAX_MS.untarget),
// has no collision, cannot walk or attack, and is placed on the host every tick. Her skills cast from the host's position
// (SkillEngine.cast lends her the host's coordinates). The host is healed and sped up every `tickMs`.
import { CHAMP_RADIUS, clampToMap } from '../../../shared/moba/map.js';
import { clipMove, isBlocked, nearestFree } from '../../../shared/moba/nav.js';
import { KIT_TUNING } from '../../../shared/moba/champions.js';

const round = (v) => Math.round(v);

export class Attach {
  constructor(room) { this.room = room; }

  /** `type:'attach'` (TYPE_HANDLERS.attach). */
  cast(ch, slot, spec, aim, now) {
    const a = spec.attach, room = this.room;
    if (ch._attach) return false;
    const host = room.rewind.resolveAlly(ch, spec, aim);
    if (!host || host._attach || room.arena.insideEnemyRing(host, ch.team)) return false;
    ch._attach = { hostId: host.id, slot, spec, a, until: now + a.ms, nextAt: now + Math.max(a.tickMs, KIT_TUNING.ATTACH_TICK_MS) };
    host._hosted = ch.id;
    ch._untargetUntil = ch._attach.until;
    ch.order = null; ch.atkTarget = '';
    room._cancelRecall(ch);
    this._place(ch, host, a);
    room._fx({ k: 'untarget', id: ch.id, ms: a.ms, x: round(ch.x), y: round(ch.y) });
    room._fx({ k: 'attach', sid: ch.id, id: host.id, ms: a.ms, color: spec.color });
    room.kits.feed('attach', { a: ch.name, b: host.name });
    return true;
  }

  _place(ch, host, a) {
    let fx = host.faceX || 1, fy = host.faceY || 0;
    const l = Math.hypot(fx, fy) || 1;
    const raw = clampToMap(host.x - (fx / l) * a.offset, host.y - (fy / l) * a.offset, CHAMP_RADIUS);
    let p = isBlocked(raw.x, raw.y, CHAMP_RADIUS) ? clipMove(host.x, host.y, raw.x, raw.y, CHAMP_RADIUS) : raw;
    if (isBlocked(p.x, p.y, CHAMP_RADIUS)) p = nearestFree(p.x, p.y, CHAMP_RADIUS);
    ch.x = p.x; ch.y = p.y; ch.nav = null;
  }

  /** SkillEngine.cast wrapper: put the attached caster on the host for the cast, then back on the host's back. */
  lend(ch) {
    const host = this.room.champs.get(ch._attach.hostId);
    if (!host) return null;
    const saved = { x: ch.x, y: ch.y };
    ch.x = host.x; ch.y = host.y;
    return saved;
  }

  unlend(ch, saved) { ch.x = saved.x; ch.y = saved.y; }

  tick(now) {
    for (const ch of this.room.champs.values()) if (ch._attach) this._step(ch, ch._attach, now);
  }

  _step(ch, s, now) {
    const room = this.room, host = room.champs.get(s.hostId), cc = room.cc;
    if (!host || host.dead) return this.end(ch, 'host_dead', now);
    if (now >= s.until) return this.end(ch, 'time', now);
    if (s.a.ejectOnHardCc && hardCc(host, now)) return this.end(ch, 'host_cc', now);
    if (hardCc(ch, now)) return this.end(ch, 'cc', now);
    if (ch.order) ch.order = null;
    if (ch.atkTarget) ch.atkTarget = '';
    this._place(ch, host, s.a);
    if (now < s.nextAt) return;
    s.nextAt += Math.max(s.a.tickMs, KIT_TUNING.ATTACH_TICK_MS);
    room._heal(host, room.skills.amount(ch, s.a.heal, s.slot));
    room._addBuff(host, 'attach', { msPct: s.a.allyMsPct }, now + s.a.tickMs + 150, true); // refreshed before it lapses: no flicker
    room.roster3.inbox(ch, host, now);
    room._fx({ k: 'heal', sid: ch.id, slot: s.slot, x: round(host.x), y: round(host.y), r: 60, color: s.spec.color });
  }

  /** Detach (time, recast, host_dead, host_cc, cc, aide_dead): Aide steps off beside the host and keeps her remaining cooldown. */
  end(ch, why, now = Date.now()) {
    const s = ch._attach;
    if (!s) return;
    ch._attach = null;
    ch._untargetUntil = 0;
    const room = this.room, host = room.champs.get(s.hostId);
    if (host && host._hosted === ch.id) { host._hosted = ''; host.buffs = host.buffs.filter((b) => b.tag !== 'attach'); }
    if (host && !host.dead && why !== 'aide_dead') {
      const f = nearestFree(host.x - (host.faceX || 1) * (CHAMP_RADIUS + 20), host.y - (host.faceY || 0) * (CHAMP_RADIUS + 20), CHAMP_RADIUS);
      ch.x = f.x; ch.y = f.y;
    }
    ch.nav = null;
    if (why === 'host_cc') ch.cd[s.slot] = Math.max(ch.cd[s.slot] || 0, now + s.a.lockMs);
    room._fx({ k: 'attachEnd', sid: ch.id, id: s.hostId, why });
  }

  /** `allies` spec hook: Aide R gives an attached host a spell shield; Inbox Zero speed on every heal or shield. */
  allyGrant(ch, a, spec, now, granted) {
    if (spec.hostSpellShieldMs > 0 && ch._attach?.hostId === a.id) a._spellShieldUntil = Math.max(a._spellShieldUntil || 0, now + spec.hostSpellShieldMs);
    if (granted) this.room.roster3.inbox(ch, a, now);
  }

  reset(ch) {
    if (ch._attach) this.end(ch, 'aide_dead');
    if (ch._hosted) { const aide = this.room.champs.get(ch._hosted); if (aide?._attach?.hostId === ch.id) this.end(aide, 'host_dead'); ch._hosted = ''; }
  }
}

function hardCc(e, now) {
  return now < e.stunnedUntil || now < (e.airUntil || 0) || now < (e.charmUntil || 0) || now < (e.fearUntil || 0) || now < (e.tauntUntil || 0) || now < (e.suppressUntil || 0);
}

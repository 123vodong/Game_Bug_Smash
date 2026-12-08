// server/game/moba/Roster3.js — roster expansion batch 3 (EM, Cabler, Viral, Clip, Ticket, Aide): one place that owns the six
// primitives, the movement lock, the synced `kit:` tags and the six passives. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md
// Author: Duke Nguyen
import { scaledAmount } from '../../../shared/moba/rules.js';
import { Arena } from './Arena.js';
import { Grapple } from './Grapple.js';
import { Ricochet } from './Ricochet.js';
import { AtkStep } from './AtkStep.js';
import { Ticket } from './Ticket.js';
import { Attach } from './Attach.js';

export class Roster3 {
  constructor(room) {
    this.room = room;
    room.arena = new Arena(room);
    room.grapple = new Grapple(room);
    room.ricochet = new Ricochet(room);
    room.step = new AtkStep(room);
    room.ticket = new Ticket(room);
    room.attach = new Attach(room);
    this.mods = [room.arena, room.grapple, room.ricochet, room.step, room.ticket, room.attach];
    this._auraAt = 0;
  }

  clear() { for (const m of this.mods) m.clear?.(); }

  reset(ch) { for (const m of this.mods) m.reset?.(ch); }

  tick(now, dt) {
    for (const m of this.mods) m.tick?.(now, dt);
    if (now >= this._auraAt) { this._auraAt = now + 200; this._aura(now); }
  }

  /** Flat magic resist from active buffs (`mr` stat). */
  buffMr(ch, now) {
    let v = 0;
    for (const b of ch.buffs) if (b.until > now && b.stats?.mr) v += b.stats.mr;
    return v;
  }

  /** Forced or channelled states that replace the champion's own walking and basic attacks. */
  locked(ch) { return !!(ch._grapple || ch._tkUse || ch._tkPull || ch._rico || ch._attach); }

  /** `kit:` tags in contract order: arena, grapple, ricochet, live, ticket, attach, hosted. */
  tags(ch, now) {
    const out = [];
    const ap = this.room.arena.partner(ch);
    if (ap) out.push(`kit:arena:${ap}`);
    if (ch._grChain && now < ch._grChain.until) out.push(`kit:grapple:${ch._grChain.left}`);
    if (ch._rico) out.push('kit:ricochet:1');
    const live = ch.def.skills.r?.kitTag;
    if (live && ch.buffs.some((b) => b.tag === 'r' && b.until > now)) out.push(`kit:${live}:1`);
    if (ch._ntk > 0) out.push('kit:ticket:1');
    if (ch._attach) out.push(`kit:attach:${ch._attach.hostId}`);
    if (ch._hosted) out.push(`kit:hosted:${ch._hosted}`);
    return out;
  }

  // ───────────────────────── passives ─────────────────────────
  /** EM Servant Leadership: armor and magic resist for allies in range (EM excluded). */
  _aura(now) {
    const room = this.room;
    for (const em of room.champs.values()) {
      const au = em.def.kit?.aura;
      if (!au || em.dead) continue;
      const stats = { armor: scaledAmount(au.armor, em.level, 0, 0), mr: scaledAmount(au.mr, em.level, 0, 0) };
      for (const a of room.champs.values()) {
        if (a === em || a.dead || a.team !== em.team || Math.hypot(a.x - em.x, a.y - em.y) > au.radius) continue;
        room._addBuff(a, 'aura_em', stats, now + 450, true);
      }
    }
  }

  /** Cabler Cable Management: a swing landed. */
  onLand(ch, now) {
    const c = ch.def.kit?.onHit?.cable;
    if (!c) return;
    this.room._addBuff(ch, 'cable', { msPct: c.moveMs.pct }, now + c.moveMs.ms, true);
    ch._cableUntil = now + c.atk.ms;
  }

  /** Aide Inbox Zero: a heal or shield given to an ally. */
  inbox(ch, ally, now) {
    const ib = ch.def.kit?.inbox;
    if (ib && ally !== ch) this.room._addBuff(ally, 'inbox', { msPct: ib.msPct }, now + ib.ms, true);
  }

  /** TeamRoom._dealDamage hook (kind 'atk' or 'skill' dealt by a champion that carries `kit.onHit`). */
  onHit(src, t, kind, now) {
    const h = src.def.kit.onHit, room = this.room;
    if (kind === 'skill') {
      if (h.algo && t.etype === 'champ') src._algoUntil = now + h.algo.ms; // Viral: a skill hit arms the next attack
      return;
    }
    if (h.cable && (src._cableUntil || 0) > now) {
      src._cableUntil = 0;
      room._dealDamage(src, t, scaledAmount(h.cable.atk.dmg, src.level, src.ad, src.ap, src.maxHp), { kind: 'passive', slot: 'p', label: 'Cable Management' });
    }
    if (h.algo && (src._algoUntil || 0) > now && now >= (src._algoCd || 0)) {
      src._algoUntil = 0; src._algoCd = now + h.algo.gapMs;
      room._dealDamage(src, t, scaledAmount(h.algo.dmg, src.level, src.ad, src.ap, src.maxHp), { kind: 'passive', dmgType: 'magic', slot: 'p', label: 'Algorithm' });
    }
    const s = h.sla;
    if (s && t.etype === 'champ' && now >= (src._slaAt || 0) && t._marks?.[s.tag]?.until > now) {
      src._slaAt = now + s.gapMs;
      if (src.cd[s.slot] > now) src.cd[s.slot] = Math.max(now, src.cd[s.slot] - s.cdMs);
    }
  }
}

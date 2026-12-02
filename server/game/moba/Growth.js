// server/game/moba/Growth.js — Growth: permanent stacks (`kit.stacks`, `stackOnKill`) and the own-mark homing dash
// (`requires { mark, own }`). Spec: docs/superpowers/specs/2026-12-01-new-champions-batch1-design.md section 2.3.
// Author: Duke Nguyen
//
// `ch._stk[key]` is NOT reset on death or respawn (only when a match starts). Marks carry their owner: `_marks[tag].src`.
import { TARGET_CAST_SLACK } from './tuning.js';

const round = (v) => Math.round(v);

export class Growth {
  constructor(room) { this.room = room; }

  stacks(ch) {
    const k = ch.def?.kit?.stacks;
    return k ? (ch._stk?.[k.key] || 0) : 0;
  }

  /** Flat bonus AD from stacks (folded into TeamRoom._recalc). */
  bonusAd(ch) {
    const k = ch.def?.kit?.stacks;
    return k ? (ch._stk?.[k.key] || 0) * (k.perStack.ad || 0) : 0;
  }

  /** The killing blow of a spec with `stackOnKill`: minions and camp monsters count, champions and Epics give 0. */
  onKill(ch, t, spec, now) {
    const cfg = ch.def?.kit?.stacks;
    if (!cfg || !spec.stackOnKill || t.etype !== 'unit') return;
    const s = spec.stackOnKill;
    const n = t.utype === 'minion' ? s.minion : t.utype === 'monster' ? (t.epic ? s.epic : s[t.kind]) : 0;
    if (!(n > 0)) return;
    const stk = ch._stk || (ch._stk = {});
    const before = stk[cfg.key] || 0;
    const after = Math.min(cfg.max, before + n);
    if (after === before) return;
    stk[cfg.key] = after;
    this.room._recalc(ch, now);
    this.room._fx({ k: 'growth', sid: ch.id, n: after, d: after - before });
    if (after >= cfg.max) this.room.kits.feed('growth', { a: ch.def.name });
  }

  /** Champion id of the owner of a live Tracked mark on `t` (the synced `kit:tracked:<id>` tag), or ''. */
  trackedBy(t, now) {
    const m = t?._marks?.tracked;
    if (!m || m.until <= now || !m.src) return '';
    return this.room.champs.get(m.src)?.champ || '';
  }

  /** Dash with `requires { mark, own }`: home on the enemy champion carrying MY mark nearest the aim. */
  markDash(ch, slot, spec, aim, now) {
    const room = this.room, tag = spec.requires.mark;
    let best = null, bd = Infinity;
    for (const c of room.champs.values()) {
      if (c.dead || c.team === ch.team || (c._untargetUntil || 0) > now) continue;
      const m = c._marks?.[tag];
      if (!m || m.until <= now || (spec.requires.own && m.src !== ch.id)) continue;
      if (Math.hypot(c.x - ch.x, c.y - ch.y) > spec.range + TARGET_CAST_SLACK + c.radius || !room.canSee(ch.team, c, now)) continue;
      const d = Math.hypot(c.x - aim.x, c.y - aim.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) {
      room._fx({ k: 'deny', id: ch.id, slot, x: round(ch.x), y: round(ch.y), why: 'kit.needMark' });
      return false;
    }
    if (!room.skills._dash(ch, slot, spec, { x: best.x, y: best.y, id: best.id }, now)) return false;
    delete best._marks[tag];
    room._fx({ k: 'track', id: best.id });
    if (spec.shield) room._addShield(ch, room.skills.amount(ch, spec.shield, slot), now + (spec.duration || 3000));
    return true;
  }
}

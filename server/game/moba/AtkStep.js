// server/game/moba/AtkStep.js — Clip passive: every basic attack hops the caster along its movement direction.
// Spec: docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md section 1.4. Author: Duke Nguyen
//
// Movement input is read from the champion's displacement between ticks (human order walking and bot steering both move
// through the Mover), so a standing champion never hops. The hop is plain movement, not a dash: it uses clipMove, so walls,
// barricades and the duel ring stop it, and CC suppresses it.
import { KIT_TUNING } from '../../../shared/moba/champions.js';
import { CHAMP_RADIUS, clampToMap } from '../../../shared/moba/map.js';
import { clipMove } from '../../../shared/moba/nav.js';
import { resolveWalls } from './Mover.js';

const round = (v) => Math.round(v);
const HOP_MUL_CAP = 2.5;

export class AtkStep {
  constructor(room) { this.room = room; }

  /** Product of the active `hopMul` buff stats (W and R), capped. */
  hopMul(ch, now) {
    let m = 1;
    for (const b of ch.buffs) if (b.until > now && b.stats?.hopMul) m *= b.stats.hopMul;
    return Math.min(HOP_MUL_CAP, m);
  }

  /** Called by TeamRoom._tryChampAttack after the attack was released (also on a blind miss). */
  onAttack(ch, now) {
    const k = ch.def.kit.atkStep, room = this.room;
    if (now - (ch._moveAt ?? -1e9) > k.needMoveMs || now - (ch._stepAt ?? -1e9) < Math.max(k.minGapMs, KIT_TUNING.STEP_MIN_GAP_MS)) return;
    if (room.cc.hardOn(ch, now) || now < ch.rootedUntil || ch._hold) return; // stun, airborne, charm, fear, taunt, suppress, knock, root, hold
    const px = k.px * this.hopMul(ch, now);
    const want = clampToMap(ch.x + ch._mvx * px, ch.y + ch._mvy * px, 30);
    let c = clipMove(ch.x, ch.y, want.x, want.y, CHAMP_RADIUS);
    const bc = room.objects.clip(ch.x, ch.y, c.x, c.y, CHAMP_RADIUS);
    if (bc.hit) c = bc;
    if (Math.hypot(c.x - ch.x, c.y - ch.y) < 2) return;
    ch._stepAt = now;
    ch._step = { dx: c.x - ch.x, dy: c.y - ch.y, at: now, ms: k.ms, f: 0 };
    room._fx({ k: 'step', sid: ch.id, x0: round(ch.x), y0: round(ch.y), x1: round(c.x), y1: round(c.y), ms: k.ms });
    if (px >= k.px * 2) room.kits.feed('step', { a: ch.name }); // only while Go Live doubles the hop
  }

  tick(now) {
    for (const ch of this.room.champs.values()) {
      if (ch.dead || !ch.def.kit?.atkStep) continue;
      const room = this.room, s = ch._step;
      const px = ch._sx, py = ch._sy;
      if (px !== undefined && !ch.knock && !room.cc.stunLike(ch, now)) {
        const d = Math.hypot(ch.x - px, ch.y - py);
        if (d > 1) { ch._moveAt = now; ch._mvx = (ch.x - px) / d; ch._mvy = (ch.y - py) / d; }
      }
      if (s) {
        if (room.cc.hardOn(ch, now) || now < ch.rootedUntil) ch._step = null;
        else {
          const f = Math.min(1, (now - s.at) / s.ms);
          ch.x += s.dx * (f - s.f); ch.y += s.dy * (f - s.f); ch.nav = null;
          s.f = f;
          resolveWalls(ch);
          if (f >= 1) ch._step = null;
        }
      }
      ch._sx = ch.x; ch._sy = ch.y;
    }
  }

  reset(ch) { ch._step = null; ch._moveAt = undefined; ch._sx = undefined; }
}

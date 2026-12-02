// server/game/moba/Firewall.js — Mod W: the `firewall` object and enemy projectile absorption. Spec:
// docs/superpowers/specs/2026-12-01-new-champions-batch1-design.md section 2.6.
// Author: Duke Nguyen
//
// An fx-only segment object living in Objects.list (so it counts toward MAX_OBJECTS_PER_TEAM and expires like the others).
// SkillEngine.tick sweeps every projectile step against live enemy firewalls; a hit absorbs the projectile (no on-hit, CC,
// pull, mark, knockback or detonate). Areas, melee, dashes and ranged basic attacks (delayed shots) never touch it.
import { KIT_TUNING, championPassive } from '../../../shared/moba/champions.js';
import { clampToMap, distToSeg } from '../../../shared/moba/map.js';
import { aimDir } from './SkillEngine.js';

const round = (v) => Math.round(v);

export class Firewall {
  constructor(room) { this.room = room; }

  /** `type:'place'` + `obj.kind:'firewall'` (registered in Objects.PLACE). Tap = a wall perpendicular to the cast direction. */
  place(ch, slot, spec, aim, now) {
    const o = spec.obj, room = this.room, objs = room.objects;
    const { dx, dy, d } = aimDir(ch, aim.x, aim.y);
    const reach = d > 0 ? Math.min(spec.range, d) : Math.min(spec.range, 350);
    const c = clampToMap(ch.x + dx * reach, ch.y + dy * reach, 30);
    ch.faceX = dx; ch.faceY = dy;
    const half = o.len / 2, px = -dy, py = dx;
    const A = clampToMap(c.x - px * half, c.y - py * half, 0), B = clampToMap(c.x + px * half, c.y + py * half, 0);
    objs._makeRoom(ch, slot, o, now);
    const ob = objs._base(ch, slot, 'firewall', spec, A.x, A.y, now);
    ob.x2 = B.x; ob.y2 = B.y; ob.thick = o.thick;
    ob.integrity = room.skills.amount(ch, o.integrity, slot); // snapshot at placement
    ob.refunded = 0; ob.hitAt = 0; ob.integ0 = ob.integrity;
    objs._register(ob);
    room._fx({ k: 'obj', oid: ob.oid, kind: 'firewall', sid: ch.id, team: ch.team, x: round(A.x), y: round(A.y), x2: round(B.x), y2: round(B.y), thick: o.thick, ms: o.ms, color: spec.color });
    return true;
  }

  /** Swept test of projectile `p` moving to (x1, y1): the nearest enemy firewall hit as { ob, t } (t = px along the step) or null. */
  sweep(p, x1, y1) {
    const list = this.room.objects.list;
    if (!list.size) return null;
    const len = Math.hypot(x1 - p.x, y1 - p.y);
    const n = Math.max(1, Math.ceil(len / KIT_TUNING.SWEEP_STEP_PX));
    let best = null;
    for (const ob of list.values()) {
      if (ob.kind !== 'firewall' || ob.team === p.team) continue;
      const r = ob.thick / 2 + p.half;
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        if (distToSeg(p.x + (x1 - p.x) * k, p.y + (y1 - p.y) * k, ob.x, ob.y, ob.x2, ob.y2) <= r) {
          if (!best || len * k < best.t) best = { ob, t: len * k };
          break;
        }
      }
    }
    return best;
  }

  /** `p` was absorbed by `ob`: spend integrity (pre-mitigation launch damage, flat if none), refund W, maybe break. */
  absorb(p, ob, now) {
    const room = this.room;
    ob.integrity -= p.amount > 0 ? p.amount : KIT_TUNING.FIREWALL_FLAT_DMG;
    const pa = championPassive(ob.owner.def)?.onAbsorb;
    if (pa && !ob.owner.dead && ob.owner.cd) {
      const ms = Math.min(pa.ms, pa.capMs - ob.refunded);
      if (ms > 0) {
        ob.refunded += ms;
        ob.owner.cd[pa.refundSlot] = Math.max(now, (ob.owner.cd[pa.refundSlot] || 0) - ms);
      }
    }
    if (now - ob.hitAt >= KIT_TUNING.FIREWALL_HIT_FX_MS) {
      ob.hitAt = now;
      room._fx({ k: 'objHit', oid: ob.oid, pct: Math.max(0, Math.round((100 * ob.integrity) / ob.integ0)), x: round(p.x), y: round(p.y) });
    }
    if (ob.integrity <= 0) room.objects._remove(ob, true); // the breaking projectile is absorbed, the excess is lost
    room.kits.feed('firewall');
  }
}

// server/game/moba/Ticket.js — Ticket's placed ticket and the `useObj` client message. Spec: docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md section 1.5.
// Author: Duke Nguyen
//
// The ticket is an Objects entry of kind 'ticket' (fx-only, no HP). An allied champion sends `useObj { oid }`: after a wind-up
// (cannot move or cast, can be hit; cancelled by hard CC, death or a teleport) the champion is dragged to the ticket at pullSpeed.
import { KIT_TUNING } from '../../../shared/moba/champions.js';
import { CHAMP_RADIUS } from '../../../shared/moba/map.js';
import { clipMove, nearestFree } from '../../../shared/moba/nav.js';

const round = (v) => Math.round(v);
const OID = /^[A-Za-z0-9_]{1,32}$/;
const TELEPORT_PX = 120; // a champion this far from where the wind-up / pull left it was moved by a teleport

export class Ticket {
  constructor(room) {
    this.room = room;
    this._useAt = new Map(); // sid -> last accepted useObj (rate limit)
  }

  clear() { this._useAt.clear(); }

  /** Objects.PLACE.ticket. */
  place(ch, slot, spec, aim, now) {
    const o = spec.obj, room = this.room, objs = room.objects;
    const c = objs._center(ch, spec, aim, 0);
    objs._makeRoom(ch, slot, o, now);
    const ob = objs._base(ch, slot, 'ticket', spec, c.x, c.y, now);
    ob.armAt = now + (o.armMs || 0);
    ob.uses = o.maxUses || 1;
    ob.shield = o.arriveShield ? room.skills.amount(ch, o.arriveShield, slot) : 0;
    ob.onEnd = (b) => { b.owner._ntk = Math.max(0, (b.owner._ntk || 0) - 1); };
    ch._ntk = (ch._ntk || 0) + 1;
    objs._register(ob);
    room._fx({ k: 'obj', oid: ob.oid, kind: 'ticket', sid: ch.id, team: ch.team, x: round(c.x), y: round(c.y), r: o.r, ms: o.ms, useRange: o.useRange, color: spec.color });
    return true;
  }

  /** Objects.TICK.ticket: an enemy champion stepping on an armed ticket closes it. */
  tickObj(ob, now) {
    if (ob.obj.closeBy !== 'enemy' || now < ob.armAt) return;
    for (const c of this.room.champs.values()) {
      if (c.dead || c.team === ob.team || Math.hypot(c.x - ob.x, c.y - ob.y) > ob.r + c.radius * 0.5) continue;
      this.room._fx({ k: 'ticketUse', oid: ob.oid, id: c.id, stage: 'closed', x0: round(ob.x), y0: round(ob.y), x1: round(ob.x), y1: round(ob.y), ms: 0 });
      this.room.objects._remove(ob, false);
      return;
    }
  }

  /** `useObj { oid }` from a client. Malformed or invalid requests are ignored. */
  use(sid, msg) {
    const room = this.room;
    if (room.state.phase !== 'playing' || !msg || typeof msg !== 'object' || typeof msg.oid !== 'string' || !OID.test(msg.oid)) return false;
    const now = Date.now();
    if (now - (this._useAt.get(sid) || 0) < 1000 / KIT_TUNING.TICKET_USE_RATE_PER_S) return false;
    this._useAt.set(sid, now);
    const ch = room.champs.get(sid), ob = room.objects.list.get(msg.oid);
    if (!ch || ch.dead || !ob || ob.kind !== 'ticket' || ob.team !== ch.team || now < ob.armAt || ob.uses <= 0) return false;
    if (ch._tkUse || ch._tkPull || ch._rico || ch._grapple || ch._attach) return false;
    if (room.cc.hardOn(ch, now) || ch.knock) return false;
    if (Math.hypot(ch.x - ob.x, ch.y - ob.y) > ob.obj.useRange) return false;
    const ms = ob.obj.windupMs;
    ch._tkUse = { oid: ob.oid, until: now + ms, x: ch.x, y: ch.y };
    ch._castLockUntil = Math.max(ch._castLockUntil || 0, now + ms);
    ch.order = null; ch.atkTarget = '';
    room._cancelRecall(ch);
    room._fx({ k: 'ticketUse', oid: ob.oid, id: ch.id, stage: 'wind', x0: round(ch.x), y0: round(ch.y), x1: round(ob.x), y1: round(ob.y), ms });
    return true;
  }

  tick(now, dt) {
    for (const ch of this.room.champs.values()) {
      if (ch._tkUse) this._wind(ch, now);
      if (ch._tkPull) this._pull(ch, now, dt);
    }
    if (this._useAt.size > 64) for (const [k, t] of this._useAt) if (now - t > 5000) this._useAt.delete(k);
  }

  _wind(ch, now) {
    const room = this.room, w = ch._tkUse, ob = room.objects.list.get(w.oid);
    if (!ob || room.cc.hardOn(ch, now) || Math.hypot(ch.x - w.x, ch.y - w.y) > TELEPORT_PX) return this._cancel(ch, w, now);
    if (now < w.until) return;
    ch._tkUse = null;
    ch._castLockUntil = 0;
    ob.uses--;
    ch._tkPull = { x: ob.x, y: ob.y, speed: ob.obj.pullSpeed, shield: ob.shield, shieldMs: ob.obj.arriveShieldMs || 3000, lx: ch.x, ly: ch.y };
    room._fx({ k: 'ticketUse', oid: ob.oid, id: ch.id, stage: 'go', x0: round(ch.x), y0: round(ch.y), x1: round(ob.x), y1: round(ob.y), ms: round((Math.hypot(ob.x - ch.x, ob.y - ch.y) / ob.obj.pullSpeed) * 1000) });
    if (ob.uses <= 0) room.objects._remove(ob, false); // the use is spent when the pull starts
    room.kits.feed('ticketUse', { a: ch.name });
  }

  _cancel(ch, w, now) {
    ch._tkUse = null;
    ch._castLockUntil = 0;
    this.room._fx({ k: 'ticketUse', oid: w.oid, id: ch.id, stage: 'cancel', x0: round(ch.x), y0: round(ch.y), x1: round(ch.x), y1: round(ch.y), ms: 0 });
  }

  _pull(ch, now, dt) {
    const room = this.room, p = ch._tkPull;
    const moved = Math.hypot(ch.x - p.lx, ch.y - p.ly);
    const step = (p.speed * dt) / 1000;
    if (room.cc.stunLike(ch, now) || ch.knock || moved > step * 3 + TELEPORT_PX) { ch._tkPull = null; return; } // suppress, airborne, a teleport: it ends here
    const d = Math.hypot(p.x - ch.x, p.y - ch.y);
    if (d <= step) {
      const f = nearestFree(p.x, p.y, CHAMP_RADIUS);
      ch.x = f.x; ch.y = f.y; ch.nav = null;
      this._arrive(ch, p, now);
      return;
    }
    const nx = ch.x + ((p.x - ch.x) / d) * step, ny = ch.y + ((p.y - ch.y) / d) * step;
    let c = clipMove(ch.x, ch.y, nx, ny, CHAMP_RADIUS);
    const bc = room.objects.clip(ch.x, ch.y, c.x, c.y, CHAMP_RADIUS); // barricades, barriers and the duel ring stop it
    if (bc.hit) c = bc;
    const blocked = Math.hypot(c.x - nx, c.y - ny) > 1;
    ch.x = c.x; ch.y = c.y; ch.nav = null;
    p.lx = ch.x; p.ly = ch.y;
    if (blocked) this._arrive(ch, p, now);
  }

  _arrive(ch, p, now) {
    ch._tkPull = null;
    if (p.shield > 0) this.room._addShield(ch, p.shield, now + p.shieldMs);
  }

  reset(ch) {
    if (ch._tkUse) this._cancel(ch, ch._tkUse, Date.now());
    ch._tkPull = null;
  }
}

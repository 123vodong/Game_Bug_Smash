// server/game/moba/Bounce.js — attack / skill bounce (Router). Spec: docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md section 2.6.
// Author: Duke Nguyen
//
// A chain starts from the unit the primary hit landed on: the next target is the nearest valid enemy to the previously hit
// unit within `range`, not hit yet by this chain. Bounce hits go through room._dealDamage with kind 'spell' (own armor / MR
// calc, no on-hit effects, lifesteal or passives: those stay primary-only). `scanned` targets win ties.
import { skillDamageType, KIT_TUNING } from '../../../shared/moba/champions.js';

const round = (v) => Math.round(v);

export class Bounce {
  constructor(room) { this.room = room; }

  /** Active bounce config of `src`: a live `buff.bounce` overrides the champion's `kit.bounce`. */
  cfgFor(src, now) {
    const base = src?.def?.kit?.bounce;
    let over = null;
    for (const b of src?.buffs || []) if (b.until > now && b.stats?.bounce) over = b.stats.bounce;
    if (!base && !over) return null;
    return { ...(base || {}), ...(over || {}) };
  }

  /** Bounce-eligible enemy of `src`: living, visible, targetable, a champion, minion or non-epic monster. */
  valid(src, e, now) {
    const room = this.room;
    if (!e || e.team === src.team || !room._isAlive(e) || e.resetting || e.epic) return false;
    if (e.etype === 'struct' || e.utype === 'obj' || e.utype === 'pet' || e.utype === 'ward') return false;
    if ((e._untargetUntil || 0) > now || (e._stasisUntil || 0) > now) return false;
    return room.canSee(src.team, e, now);
  }

  scanned(e, now) { return !!(e._marks?.scanned && e._marks.scanned.until > now); }

  /** The next target after `prev` (null = chain ends). */
  next(src, prev, seen, cfg, now) {
    const room = this.room;
    const fromChamp = prev.etype === 'champ';
    let best = null, bestKey = Infinity;
    const consider = (e) => {
      if (seen.has(e.id) || !this.valid(src, e, now)) return;
      const isChamp = e.etype === 'champ';
      if (!fromChamp && isChamp) return; // a minion or monster chain stays on minions and monsters
      const d = Math.hypot(e.x - prev.x, e.y - prev.y) - (e.radius || 0);
      if (d > cfg.range) return;
      // champions first when the chain started on a champion, scanned targets first inside the range, then nearest
      const key = (fromChamp && !isChamp ? 2e6 : 0) + (this.scanned(e, now) ? 0 : 1e6) + d;
      if (key < bestKey) { best = e; bestKey = key; }
    };
    for (const c of room.champs.values()) consider(c);
    for (const u of room._unitsNear(prev.x, prev.y, cfg.range + 80)) consider(u);
    return best;
  }

  /** Run the chain: `raw` = the primary's raw damage, each hop deals raw x mul[i]. Returns the units hit. */
  chain(src, first, raw, cfg, dmgType, now) {
    const room = this.room;
    const hit = [];
    const seen = new Set([first.id]);
    let prev = first;
    const hops = Math.min(4, cfg.count || 0);
    for (let i = 0; i < hops; i++) {
      const nxt = this.next(src, prev, seen, cfg, now);
      if (!nxt) break;
      seen.add(nxt.id);
      hit.push(nxt);
      this.hopFx(src, prev, nxt, i + 1, now);
      room._dealDamage(src, nxt, raw * (cfg.mul?.[i] ?? 0), { kind: 'spell', dmgType });
      prev = nxt;
      if (room.state && room.state.phase !== 'playing') break;
    }
    if (first.etype === 'champ' && hit.length >= 2 && hit.every((e) => e.etype === 'champ')) room.kits.feed(`hopFull:${src.id}`, { a: src.name });
    return hit;
  }

  /** Basic attack landed on `t` (called from _dealDamage for kind 'atk'). */
  onAttack(src, t, raw, now) {
    const cfg = this.cfgFor(src, now);
    if (!cfg || t.etype === 'struct' || t.utype === 'obj' || t.epic) return;
    this.chain(src, t, raw, cfg, 'physical', now);
  }

  /** A projectile spec with `bounce` hit `t` (called from the projectile loop). */
  onSkillHit(src, t, spec, amount, now) {
    if (t.etype === 'struct' || t.utype === 'obj' || t.epic) return;
    if (this.chain(src, t, amount, spec.bounce, skillDamageType(spec), now).length) this.room.kits.feed(`hop:${src.id}`, { a: src.name });
  }

  hopFx(src, a, b, n, now) {
    const w = src._hopFx || (src._hopFx = { at: 0, n: 0 });
    if (now - w.at >= 1000) { w.at = now; w.n = 0; }
    if (w.n >= KIT_TUNING.BOUNCE_FX_PER_SEC) return;
    w.n++;
    this.room._fx({ k: 'hop', sid: src.id, x0: round(a.x), y0: round(a.y), x1: round(b.x), y1: round(b.y), n, color: src.def?.color });
  }
}

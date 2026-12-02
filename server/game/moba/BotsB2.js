// server/game/moba/BotsB2.js — bot rules for the batch 2 champions (budget, charge, flight, bounce, CV pickups).
// Spec: docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md sections 2 and 3. Author: Duke Nguyen
//
// Skills handled here carry `bot: 'skip'` so the generic MobaBots casts leave them alone; everything else (Q / W / E damage skills,
// Cloudy's stance by botPref, Ledger overdraft Q and R, Recruiter Q / W / E / R) already works through the generic classification.
import { resolveSkill } from '../../../shared/moba/champions.js';
import { TOWER, ULT_UNLOCK_LEVEL } from '../../../shared/moba/rules.js';
import { KIT_TUNING } from '../../../shared/moba/champions.js';

const SLOTS = ['q', 'w', 'e', 'r'];
const hpPct = (c) => c.hp / Math.max(1, c.maxHp);

function ready(ch, slot, spec, now) {
  return !!spec && now >= ch.cd[slot] && ch.mana >= spec.mana && !(slot === 'r' && ch.level < ULT_UNLOCK_LEVEL);
}

/** Roadmap R: where to aim (or null). 2+ champions in the lane cone, or 1 below 40% HP; needs an ally or an allied tower near the landing. */
export function chargeAim(bots, ch, spec, ctx) {
  const cfg = spec.charge;
  const inR = ctx.enemyChamps.filter((e) => e.d <= cfg.range);
  if (!inR.length) return null;
  const cone = (ux, uy) => inR.filter((e) => {
    const vx = e.e.x - ch.x, vy = e.e.y - ch.y, along = vx * ux + vy * uy, perp = Math.abs(vx * uy - vy * ux);
    return along > 0 && along <= cfg.range && perp <= cfg.grabRadius + e.e.radius;
  });
  let cx = 0, cy = 0;
  for (const e of inR) { cx += e.e.x; cy += e.e.y; }
  cx /= inR.length; cy /= inR.length;
  let d = Math.hypot(cx - ch.x, cy - ch.y) || 1;
  let aim = { x: cx, y: cy };
  if (cone((cx - ch.x) / d, (cy - ch.y) / d).length < 2) {
    const low = inR.find((e) => hpPct(e.e) < 0.4);
    if (!low) return null;
    aim = { x: low.e.x, y: low.e.y };
    d = low.d || 1;
  }
  const reach = Math.min(cfg.range, d);
  const ux = (aim.x - ch.x) / (d || 1), uy = (aim.y - ch.y) / (d || 1);
  const land = { x: ch.x + ux * reach, y: ch.y + uy * reach };
  const allyNear = ctx.allyChamps.some((a) => Math.hypot(a.e.x - land.x, a.e.y - land.y) <= 900);
  let towerNear = false;
  if (!allyNear) {
    for (const s of bots.room.structs.values()) {
      if (s.alive && s.team === ch.team && (s.kind === 'tower' || s.kind === 'core') && Math.hypot(s.x - land.x, s.y - land.y) <= TOWER.range) { towerNear = true; break; }
    }
  }
  return allyNear || towerNear ? aim : null;
}

/** One bot decision for the batch 2 skills. True = a cast was made (the caller skips the generic kit casts this think). */
export function b2Casts(bots, b, ch, ctx, now) {
  const foe = ctx.enemyChamps[0] || null;
  if (ch._flightUntil > now) { // Arch in flight: Land when the window is nearly over or HP is low, else bomb the nearest champion
    if ((ch._flightUntil - now < 700 || ctx.hp < 0.3) && bots._cast(b, 'r', ch.x, ch.y)) return true;
    if (foe) {
      for (const slot of ['q', 'w', 'e']) {
        const spec = resolveSkill(ch.def, slot, ch._stance);
        if (ready(ch, slot, spec, now) && foe.d <= spec.range && bots._cast(b, slot, foe.e.x, foe.e.y)) return true;
      }
    }
    return false;
  }
  const rc = ch._recast?.e; // Roadmap Pivot: pull back when hurt
  if (rc && rc.until > now && ctx.hp < 0.35 && foe && foe.d < 500 && bots._cast(b, 'e', rc.x0, rc.y0)) return true;
  for (const slot of SLOTS) {
    const spec = resolveSkill(ch.def, slot, ch._stance);
    if (!spec || spec.bot !== 'skip' || !ready(ch, slot, spec, now)) continue;
    const bud = ch._budgetMax > 0 ? ch._budget / ch._budgetMax : 1;
    if (spec.budget?.endOverdraft) { // Bailout
      if (ctx.hp < 0.45 && foe && foe.d <= 700 && bots._cast(b, slot, ch.x, ch.y)) return true;
    } else if (spec.budget?.gainPct && spec.type === 'self') { // Quarterly Close
      if (bud < 0.4 && foe && foe.d <= 600 && bots._cast(b, slot, ch.x, ch.y)) return true;
    } else if (spec.budget?.gainPct && spec.type === 'target') { // Foreclosure
      if (foe && foe.d <= spec.range + foe.e.radius && hpPct(foe.e) < 0.6 && bots._cast(b, slot, foe.e.x, foe.e.y, foe.e.id)) return true;
    } else if (spec.type === 'charge') {
      const aim = chargeAim(bots, ch, spec, ctx);
      if (aim && bots._cast(b, slot, aim.x, aim.y)) return true;
    } else if (spec.type === 'flight') {
      const melee = ctx.enemyChamps.some((e) => e.d < 300 && (e.e.def?.base?.range ?? 999) <= KIT_TUNING.MELEE_MAX_RANGE);
      if (foe && foe.d <= 700 && ctx.hp > 0.5 && !melee && bots._cast(b, slot, ch.x, ch.y)) return true;
    } else if (spec.buff?.bounce) { // Broadcast Storm
      const near = ctx.enemyChamps.filter((e) => e.d <= 520);
      const grouped = near.some((e) => ctx.enemyChamps.some((o) => o !== e && Math.hypot(o.e.x - e.e.x, o.e.y - e.e.y) <= 450));
      const wave = ctx.enemyMinions.length >= 4 && !!bots._enemyTowerAt(ch.x, ch.y, ch.team, 120);
      if ((grouped || wave) && bots._cast(b, slot, ch.x, ch.y)) return true;
    }
  }
  return false;
}

/** Recruiter: walk over an own CV within 300 px when no enemy champion is within 500 and no enemy tower covers it. */
export function cvWalk(bots, b, ch, ctx) {
  if (!ch.def.kit?.cv || ctx.enemyChamps.some((e) => e.d <= 500)) return false;
  const cv = bots.room.b2.cv.nearest(ch, 300);
  if (!cv || bots._enemyTowerAt(cv.x, cv.y, ch.team, 60)) return false;
  bots._move(b, ch, cv.x, cv.y);
  return true;
}

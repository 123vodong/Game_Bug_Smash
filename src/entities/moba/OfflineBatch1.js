// OfflineBatch1 — OfflineSim rules for roster batch 1 (Lex bleed, Closer dashChain + lifesteal, Growth stacks + own-mark dash,
// Wire poly, Indie tumble + crunch, Mod firewall + ground). Mirrors server/game/moba/{Bleed,Chain,Crunch,Growth,Firewall,Ground}.js
// and emits the same fx fields. OfflineSim calls these from small hook lines; `sim` is the OfflineSim instance.
import * as R from '../../../shared/moba/rules.js';
import { CHAMPIONS, KIT_TUNING as K, CC_TUNING as CCT, championPassive } from '../../../shared/moba/champions.js';

const rd = Math.round;
const MIN_AIM_DIST = 24;
const DENY_TYPES = new Set(['dash', 'blink', 'swap', 'grapple', 'attach']);
const kitOf = (c) => CHAMPIONS[c.champ]?.kit || {};
const isMonster = (e) => !!e.campId && !R.EPICS[e.kind] && e.kind !== 'obj' && e.kind !== 'dummy';
const isMinion = (e) => !!R.MINIONS[e.kind];
/** Targets of Bleed and Crunch: champions, minions, non-epic monsters (and training dummies). */
const hurtable = (sim, e) => !!e && sim._alive(e) && (e.champ || e.kind === 'dummy' || isMinion(e) || isMonster(e));
/** Sum of a buff stat over the champion's active slot buffs (same lookup as OfflineSim._recalc). */
function buffStat(sim, c, key, mode = 'sum') {
  const def = CHAMPIONS[c.champ];
  let v = 0;
  for (const [tag, until] of Object.entries(c._buffs || {})) {
    if (until <= sim.t) continue;
    const s = (c._bx?.[tag] || def.skills[tag]?.buff)?.[key];
    if (s) v = mode === 'max' ? Math.max(v, s) : v + s;
  }
  return v;
}
const amtOf = (c, spec) => R.scaledAmount(spec, c.level, c.ad, c.ap, c.maxHp);
const emit = (sim, p) => sim.emit('fx', p);

// ───────────────────────── Bleed (Lex) ─────────────────────────
export function bleedApply(sim, src, e, stacks) {
  const cfg = kitOf(src).bleed, t = sim.t;
  if (!cfg || !(stacks > 0) || !hurtable(sim, e) || R.EPICS[e.kind]) return 0;
  const m = e._bleed || (e._bleed = {});
  let b = m[src.id];
  if (!b || b.until <= t) b = m[src.id] = { n: 0, until: 0, next: t + cfg.tickMs };
  b.n = Math.min(cfg.max, b.n + stacks); b.until = t + cfg.ms;
  (sim._bleeding ||= new Set()).add(e);
  emit(sim, { k: 'bleed', id: e.id, sid: src.id, n: b.n, ms: cfg.ms });
  return b.n;
}
export const bleedStacks = (sim, e, srcId) => { const b = e?._bleed?.[srcId]; return b && b.until > sim.t ? b.n : 0; };
const bleedMax = (sim, e) => { let n = 0; for (const id in e._bleed || {}) if (e._bleed[id].until > sim.t) n = Math.max(n, e._bleed[id].n); return n; };
function bleedConsume(sim, src, e) {
  const n = bleedStacks(sim, e, src.id);
  if (n > 0) { delete e._bleed[src.id]; emit(sim, { k: 'bleed', id: e.id, sid: src.id, n: 0, ms: 0 }); }
  return n;
}
/** One pass over every bleeding target (OfflineSim.update). Ticks use the physical-damage path with on-hit effects off. */
export function bleedTick(sim, t) {
  const set = sim._bleeding;
  if (!set || !set.size) return;
  for (const e of [...set]) {
    const m = e._bleed;
    if (!m || !sim._alive(e)) { e._bleed = null; set.delete(e); continue; }
    for (const sid of Object.keys(m)) {
      const b = m[sid], src = sim.state.champions.get(sid), cfg = src && kitOf(src).bleed;
      if (!cfg || b.until <= t) { delete m[sid]; emit(sim, { k: 'bleed', id: e.id, sid, n: 0, ms: 0 }); continue; }
      while (t >= b.next && sim._alive(e)) {
        b.next += cfg.tickMs;
        sim._noOnHit = true;
        sim._damage(e, b.n * R.scaledAmount(cfg.tick, src.level, src.ad, src.ap, src.maxHp), src, false, false, 'physical', { kind: 'bleed', slot: 'p' });
        sim._noOnHit = false;
      }
      if (!sim._alive(e)) break;
    }
    if (!sim._alive(e) || !Object.keys(m).length) { e._bleed = null; set.delete(e); }
  }
}

// ───────────────────────── stat hooks ─────────────────────────
/** Growth: flat bonus AD from permanent stacks. */
export function bonusAd(c) { const k = CHAMPIONS[c.champ]?.kit?.stacks; return k ? (c._stk?.[k.key] || 0) * (k.perStack.ad || 0) : 0; }
/** adPct buffs multiply AD (Closer R). */
export const adMul = (sim, c) => 1 + buffStat(sim, c, 'adPct');
/** dmgReduction buffs (Lex W): damage kept multiplier. */
export const keepMul = (sim, c) => { let keep = 1; for (const [tag, until] of Object.entries(c._buffs || {})) { const r = until > sim.t && (c._bx?.[tag] || CHAMPIONS[c.champ].skills[tag]?.buff)?.dmgReduction; if (r) keep *= 1 - Math.min(0.9, r); } return keep; };
/** Lifesteal on any damage instance dealt by a Closer (hp actually removed, shields excluded). */
export function lifesteal(sim, src, t, hpLoss) {
  const cfg = kitOf(src).lifesteal;
  if (!cfg || !(hpLoss > 0) || src.dead) return;
  let pct = 0;
  if (t.champ || t.kind === 'dummy') pct = cfg.pct;
  else if (isMinion(t) || isMonster(t)) pct = cfg.unitPct;
  if (!(pct > 0)) return;
  pct = Math.min(cfg.cap ?? 1, pct + buffStat(sim, src, 'lifestealPct'));
  sim._healChamp(src, hpLoss * pct, src, true);
}

/** Closer leads: `kit.res.gainOnHit` units per attack / skill hit on an enemy champion (server Kits.onChampHit). */
function leadGain(src, t) {
  const r = kitOf(src).res;
  if (r?.gainOnHit && t.champ && src._res) src._res[r.key] = Math.min(r.max, (src._res[r.key] || 0) + r.gainOnHit);
}

// ───────────────────────── basic attacks (Lex bleed, Indie tumble + crunch) ─────────────────────────
export function onBasic(sim, src, target) {
  const k = kitOf(src), t = sim.t;
  leadGain(src, target);
  if (k.bleed) bleedApply(sim, src, target, buffStat(sim, src, 'bleedPerHit', 'max') || k.bleed.perHit);
  if (!hurtable(sim, target)) return;
  const tb = src._tumble;
  if (tb) {
    src._tumble = null;
    if (tb.until > t) { sim._noOnHit = true; sim._damage(target, tb.bonus, src, false, false, 'physical', { kind: 'skill', slot: 'q' }); sim._noOnHit = false; }
  }
  crunchCount(sim, src, target);
}
function crunchCount(sim, src, target) {
  const cfg = kitOf(src).crunch, t = sim.t;
  if (!cfg || !hurtable(sim, target)) return;
  if (t - (src._crunchAt || 0) > cfg.idleResetMs) src._crunch = 0;
  src._crunchAt = t;
  const every = Math.min(cfg.every, buffStat(sim, src, 'crunchEvery', 'max') || cfg.every);
  src._crunch = (src._crunch || 0) + 1;
  if (src._crunch < every) return;
  src._crunch = 0;
  let dmg = Math.max(R.scaledAmount(cfg.min, src.level, src.ad, src.ap, src.maxHp), cfg.pctMaxHp * target.maxHp);
  if (isMinion(target)) dmg *= cfg.unitPct;
  else if (isMonster(target)) dmg = Math.min(dmg, cfg.capMonster);
  const dealt = sim._damage(target, dmg, src, false, true, 'true', { kind: 'passive', slot: 'p' });
  emit(sim, { k: 'crunchHit', sid: src.id, tid: target.id, dmg: rd(dealt), x: rd(target.x), y: rd(target.y) });
  if (cfg.qCdRefundMs && src.cdQ > t) src.cdQ = Math.max(t, src.cdQ - cfg.qCdRefundMs);
}

// ───────────────────────── skill hit hook (called by OfflineSim `hit()` after the damage and effects) ─────────────────────────
/** Damage multiplier of a skill hit on `e`: Growth Q vs bugs, Wire's Low-Fi First on Sketched targets. */
export function dmgMul(sim, c, sk, e) {
  let m = 1;
  if (sk.vsUnitsMul && !e.champ && e.kind !== 'dummy' && !R.EPICS[e.kind]) m *= sk.vsUnitsMul;
  if (c.champ === 'wire' && e._marks?.sketch?.until > sim.t) m *= 1.12;
  return m;
}
export function skillHit(sim, ctx, sk, e, wasChampAlive) {
  const { c, t, slot, amt } = ctx;
  leadGain(c, e);
  if (sk.bleed) bleedApply(sim, c, e, sk.bleed.stacks);
  if (sk.mark?.own && e._marks?.[sk.mark.tag]) { e._marks[sk.mark.tag].src = c.id; emit(sim, { k: 'track', id: e.id, sid: c.id, ms: sk.mark.ms }); }
  if (sk.markAlso && e.champ && sim._alive(e)) (e._marks ||= {})[sk.markAlso.tag] = { n: 1, until: t + (sk.markAlso.ms || 3000) };
  if (sk.crunchCount && !ctx._crunched) { ctx._crunched = true; crunchCount(sim, c, e); }
  if (sk.trueBleed && sim._alive(e)) { // Lex R: cash in every stack as true damage
    const n = bleedConsume(sim, c, e);
    if (n > 0) {
      const dmg = n * amt(sk.trueBleed.perStack) + n * (sk.trueBleed.missingHpPctPerStack || 0) * (e.maxHp - e.hp);
      sim._damage(e, dmg, c, false, true, 'true', { kind: 'skill', slot });
      emit(sim, { k: 'verdict', sid: c.id, tid: e.id, n, x: rd(e.x), y: rd(e.y), kill: !sim._alive(e) });
    }
  }
  if (!sim._alive(e)) { // kill-only effects
    const st = kitOf(c).stacks;
    if (st && sk.stackOnKill && !e.champ && e.kind !== 'dummy') {
      const s = sk.stackOnKill, n = isMinion(e) ? s.minion : R.EPICS[e.kind] ? s.epic : e.campId ? s[e.kind] : 0;
      const stk = c._stk || (c._stk = {}), before = stk[st.key] || 0, after = Math.min(st.max, before + (n || 0));
      if (after !== before) { stk[st.key] = after; sim._recalc(c, false); emit(sim, { k: 'growth', sid: c.id, n: after, d: after - before }); }
    }
    if (sk.killRefund && sk.type !== 'self') {
      const sl = sk.killRefund.slot || slot, k2 = `cd${sl.toUpperCase()}`;
      if (c[k2] > t) c[k2] = t + (c[k2] - t) * (1 - sk.killRefund.pct);
      emit(sim, { k: 'buff', sid: c.id, slot: sl, color: 0xffd23f });
    }
  }
}
/** Champion kill while a Closer R `killRefund` buff is armed. */
export function onKill(sim, killer) {
  const k = killer._krf;
  if (!k || k.until <= sim.t || killer.dead) return;
  const k2 = `cd${k.slot.toUpperCase()}`;
  if (killer[k2] > sim.t) killer[k2] = sim.t + (killer[k2] - sim.t) * (1 - k.pct);
  emit(sim, { k: 'buff', sid: killer.id, slot: k.slot, color: 0xffd23f });
}

// ───────────────────────── cast gates ─────────────────────────
const blocksGround = (sk) => !!sk && sk.type !== 'charge' && (DENY_TYPES.has(sk.type) || sk.shadow?.mode === 'swap' || (sk.type === 'rewind' && !!sk.rewind?.pos) || !!sk.phase || !!sk.blink);
const deny = (sim, c, slot, why) => emit(sim, { k: 'deny', id: c.id, slot, x: rd(c.x), y: rd(c.y), why });
/** Called from OfflineSim._kitDeny: '' = allowed. Nothing is spent when this returns a reason. */
export function castDeny(sim, c, sk, m) {
  const t = sim.t;
  if ((c.groundUntil || 0) > t && blocksGround(sk)) { deny(sim, c, m.slot, 'kit.groundDenied'); return 'ground'; }
  if (sk.needBleed) { const e = sim._ent(m.id); if (!e || !bleedStacks(sim, e, c.id)) { deny(sim, c, m.slot, 'kit.needBleed'); return 'needBleed'; } }
  if (sk.requires?.own) {
    const tag = sk.requires.mark, ax = Number.isFinite(m.x) ? m.x : c.x, ay = Number.isFinite(m.y) ? m.y : c.y;
    let best = null, bd = Infinity;
    sim.state.champions.forEach((e) => {
      const mk = e._marks?.[tag];
      if (e.dead || e.team === c.team || !sim._isTargetable(e) || !mk || mk.until <= t || mk.src !== c.id) return;
      if (Math.hypot(e.x - c.x, e.y - c.y) > sk.range + 100 || sim._hiddenFrom(e, c.team)) return;
      const d = Math.hypot(e.x - ax, e.y - ay);
      if (d < bd) { bd = d; best = e; }
    });
    if (!best) { deny(sim, c, m.slot, 'kit.needMark'); return 'needMark'; }
    m.id = best.id; // the homing dash locks on the marked champion nearest the aim
  }
  return '';
}
export function denyFlash(sim, c, sp, m) {
  if (sp.kind !== 'blink' || (c.groundUntil || 0) <= sim.t) return false;
  deny(sim, c, m?.slot, 'kit.groundDenied');
  return true;
}

// ───────────────────────── cast-time hooks ─────────────────────────
/** Extra fields of the `dash` fx. */
export const dashFx = (sk) => ({ ...(sk.dashChain ? { step: 1 } : sk._chainStep ? { step: sk._chainStep } : {}), ...(sk.tumble ? { tumble: 1 } : {}) });
/** Before the type dispatch: returns true when handled here (ground zone). */
export function pre(sim, ctx, sk) {
  if (sk.requires?.own) ctx._hp0 = sim._ent(ctx.m.id)?.hp; // homing dash: the target is always struck on arrival (see post)
  if (sk.type !== 'zone' || !sk.ground) return false;
  const { c, t, slot, fx, towardRange } = ctx;
  const p = sk.range ? towardRange(sk.range) : { x: c.x, y: c.y };
  const tick = Math.max(100, sk.tickMs || 500), dur = Math.max(tick, sk.duration || 3000), delay = sk.delay || 0, linger = sk.ground.lingerMs || CCT.GROUND_LINGER_MS;
  fx({ k: 'zone', sid: c.id, slot, x: rd(p.x), y: rd(p.y), r: sk.radius, ms: dur, tickMs: tick, color: sk.color, ground: 1 });
  for (let k = 0; k * tick < dur; k++) {
    sim._timers.push([t + delay + k * tick, () => {
      if (sim.state.phase !== 'playing') return;
      const stamp = (e, champ) => {
        const was = (e.groundUntil || 0) > sim.t;
        e.groundUntil = sim.t + linger;
        if (!was && champ) emit(sim, { k: 'cc', id: e.id, type: 'ground', ms: linger, sid: c.id, x: rd(e.x), y: rd(e.y) });
      };
      sim.state.champions.forEach((e) => { if (!e.dead && e.team !== c.team && Math.hypot(e.x - p.x, e.y - p.y) <= sk.radius + 15) stamp(e, true); });
      sim.state.units.forEach((e) => { if (e.alive && e.team !== c.team && (isMinion(e) || isMonster(e)) && Math.hypot(e.x - p.x, e.y - p.y) <= sk.radius + 11) stamp(e, false); });
    }]);
  }
  return true;
}
/** After the dispatch: tumble arming, own-mark dash arrival, killRefund buff, chain start. */
export function post(sim, ctx, sk, m) {
  const { c, t, slot, key, amt } = ctx;
  if (sk.tumble) { c._tumble = { until: t + sk.tumble.empowerMs, bonus: amt(sk.tumble.bonus) }; if (sk.tumble.resetAttack) c._atkAt = 0; }
  if (sk.requires?.own) {
    const e = sim._ent(m.id);
    if (e && sim._alive(e) && e.hp >= ctx._hp0 && sk.dmg && Math.hypot(e.x - c.x, e.y - c.y) < 300) ctx.hit(e, 0, { x: c.x, y: c.y });
    if (e?._marks?.[sk.requires.mark]) { delete e._marks[sk.requires.mark]; emit(sim, { k: 'track', id: e.id }); }
    if (sk.shield) sim._grantShield(c, rd(amt(sk.shield)), t + (sk.duration || 3000), c, 'add');
  }
  if (sk.killRefund && sk.type === 'self') c._krf = { slot: sk.killRefund.slot || slot, pct: sk.killRefund.pct, until: t + (sk.duration || 0) };
  if (sk.dashChain && !m._chainStep) {
    c._chain = { slot, step: 1, until: t + sk.recast.ms, last: t, cdMs: Math.max(0, c[key] - t), spec: sk };
    emit(sim, { k: 'dashChain', sid: c.id, step: 1, ms: sk.recast.ms });
  }
}

// ───────────────────────── Closer chain ─────────────────────────
function chainEnd(sim, c, why) {
  const ch = c._chain;
  if (!ch) return;
  c._chain = null;
  if (c._recast) c._recast[ch.slot] = null;
  c[`cd${ch.slot.toUpperCase()}`] = sim.t + ch.cdMs; // the full cooldown starts when the chain ends
  emit(sim, { k: 'dashChainEnd', sid: c.id, why });
}
function nearestFoe(sim, c, reach) {
  let best = null, bd = reach;
  sim.state.champions.forEach((e) => {
    if (e.dead || e.team === c.team || !sim._isTargetable(e) || sim._hiddenFrom(e, c.team)) return;
    const d = Math.hypot(e.x - c.x, e.y - c.y) - 30;
    if (d <= bd) { bd = d; best = e; }
  });
  return best;
}
/** Press 2..N of a dashChain skill (OfflineSim recast branch). */
export function chainStep(sim, c, sk, slot, m) {
  const ch = c._chain, t = sim.t;
  if (!ch || ch.slot !== slot || t >= ch.until || t - ch.last < sk.dashChain.gapMs) { if (ch && t < ch.until) c._recast[slot] = { until: ch.until, x0: c.x, y0: c.y }; return; }
  const st = sk.dashChain.steps[ch.step];
  if (!st) return;
  let x = m.x, y = m.y;
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x - c.x, y - c.y) < MIN_AIM_DIST) {
    const f = nearestFoe(sim, c, (st.range || 0) + 150);
    if (f) { x = f.x; y = f.y; }
  }
  const sp = { ...sk, ...st, recast: null, dashChain: null, _chainStep: ch.step + 1 };
  sim._cast(c, { ...m, x, y, _again: true, _spec: sp, _chainStep: ch.step + 1 });
  ch.step++; ch.last = t;
  emit(sim, { k: 'dashChain', sid: c.id, step: ch.step, ms: sk.recast.ms });
  if (ch.step >= sk.dashChain.steps.length) chainEnd(sim, c, 'done');
  else { ch.until = t + sk.recast.ms; c._recast[slot] = { until: ch.until, x0: c.x, y0: c.y }; }
}

// ───────────────────────── per-champion tick ─────────────────────────
export function tick(sim, c, t) {
  const ch = c._chain;
  if (ch) {
    if (sim._hardCc(c, t) || c._dispUntil > t) chainEnd(sim, c, 'cancel');
    else if (t >= ch.until) chainEnd(sim, c, 'expire');
    else if (c.isBot && t - ch.last >= ch.spec.dashChain.gapMs && nearestFoe(sim, c, (ch.spec.dashChain.steps[ch.step]?.range || 280) + 100)) sim._cast(c, { slot: ch.slot });
  }
  if ((c.polyUntil || 0) > t) { // wireframe: slowed, cannot attack; a bot walks back to its base
    c.slowUntil = Math.max(c.slowUntil || 0, t + 150); c.slowPct = Math.max(c.slowPct || 0, rd(CCT.POLY_SLOW_PCT * 100));
    if (c.isBot) { const f = sim.world.fountain[c.team]; c._order = { type: 'move', x: f.x, y: f.y }; c.targetId = ''; }
  }
}
/** Death / respawn / champion switch. */
export function down(c) { c._chain = null; c._tumble = null; c._krf = null; c._crunch = 0; c.groundUntil = 0; if (c._recast) c._recast = {}; }

// ───────────────────────── synced tags ─────────────────────────
export function tags(sim, c, t) {
  const out = [], k = kitOf(c);
  if (c._chain && t < c._chain.until) out.push(`kit:dashchain:${c._chain.step}`);
  if (k.stacks) out.push(`kit:${k.stacks.key}:${Math.min(99, c._stk?.[k.stacks.key] || 0)}`);
  if (c._tumble && c._tumble.until > t) out.push('kit:tumble:1');
  if (k.crunch) out.push(`kit:crunch:${t - (c._crunchAt || 0) > k.crunch.idleResetMs ? 0 : Math.min(2, c._crunch || 0)}`);
  const bl = bleedMax(sim, c);
  if (bl) out.push(`kit:bleed:${bl}`);
  const tr = c._marks?.tracked;
  if (tr && tr.until > t && tr.src) { const o = sim.state.champions.get(tr.src); if (o) out.push(`kit:tracked:${o.champ}`); }
  return out;
}

// ───────────────────────── Mod firewall ─────────────────────────
export function placeFirewall(sim, ctx, base, send) {
  const { c, amt, aimX, aimY } = ctx, sk = ctx.getSk(), ob = sk.obj;
  const dx = aimX - c.x, dy = aimY - c.y, d = Math.hypot(dx, dy);
  const ux = d > 1 ? dx / d : (c.team === 'blue' ? 1 : -1), uy = d > 1 ? dy / d : 0;
  const reach = d > 1 ? Math.min(sk.range, d) : Math.min(sk.range, 350), half = ob.len / 2;
  const ctr = sim.world.clampToMap(c.x + ux * reach, c.y + uy * reach);
  const A = sim.world.clampToMap(ctr.x + uy * half, ctr.y - ux * half), B = sim.world.clampToMap(ctr.x - uy * half, ctr.y + ux * half);
  const integrity = amt(ob.integrity);
  const rec = sim._objAdd(c, { ...base, x: A.x, y: A.y, x2: B.x, y2: B.y, thick: ob.thick, integrity, integ0: integrity, refunded: 0, hitAt: 0 }, ob.maxActive || 1);
  send(rec, { x2: rd(B.x), y2: rd(B.y), thick: ob.thick, ms: ob.ms });
}
/** Swept test of a projectile (from c along u to x1,y1, half-width `half`) against live enemy firewalls. Returns the distance at which it is
 *  absorbed (Infinity = free) and charges the wall; hits beyond that distance must be dropped by the caller. */
export function absorbProjectile(sim, c, sk, ux, uy, x1, y1, amount) {
  const len = Math.hypot(x1 - c.x, y1 - c.y), half = (sk.width || 60) / 2, n = Math.max(1, Math.ceil(len / K.SWEEP_STEP_PX));
  let best = null;
  for (const o of sim._objs) {
    if (o.kind !== 'firewall' || o.team === c.team) continue;
    const r = o.thick / 2 + half;
    for (let i = 0; i <= n; i++) {
      const k = i / n, px = c.x + (x1 - c.x) * k, py = c.y + (y1 - c.y) * k;
      if (segDist(px, py, o.x, o.y, o.x2, o.y2) <= r) { if (!best || len * k < best.d) best = { o, d: len * k, px, py }; break; }
    }
  }
  if (!best) return Infinity;
  const o = best.o, owner = sim.state.champions.get(o.owner), pa = owner && championPassive(CHAMPIONS[owner.champ])?.onAbsorb;
  o.integrity -= amount > 0 ? amount : K.FIREWALL_FLAT_DMG;
  if (pa && !owner.dead) {
    const ms = Math.min(pa.ms, pa.capMs - o.refunded), k2 = `cd${pa.refundSlot.toUpperCase()}`;
    if (ms > 0) { o.refunded += ms; owner[k2] = Math.max(sim.t, (owner[k2] || 0) - ms); }
  }
  if (sim.t - o.hitAt >= K.FIREWALL_HIT_FX_MS) { o.hitAt = sim.t; emit(sim, { k: 'objHit', oid: o.oid, pct: Math.max(0, rd((100 * o.integrity) / o.integ0)), x: rd(best.px), y: rd(best.py) }); }
  if (o.integrity <= 0) sim._objRemove(o, true); // the breaking projectile is absorbed, the excess is lost
  return best.d;
}
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2)) : 0;
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}

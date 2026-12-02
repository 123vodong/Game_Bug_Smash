// Batch2Hud: HUD pieces for the batch 2 roster (kit chips from synced tags, tooltip lines per new spec key).
import { resolveSkill } from '../../../shared/moba/champions.js';

const sec = (ms) => `${+(Math.max(0, ms || 0) / 1000).toFixed(1)}s`;
const pc = (v) => `${Math.round((v || 0) * 100)}%`;

/** Kit chips: budget bar, CV count, charge, and the generic `bounce` buff as "+N hops". `chip(str, color, bar?, barCol?)` is MobaHud's. */
export function b2Chips(def, kit, buffs, chip) {
  if (kit.budget !== undefined) {
    const p = Math.max(0, Math.min(100, Number(kit.budget) || 0)), od = kit.stance === 'overdraft';
    chip(`Budget ${p}%${od ? ' OVERDRAFT' : ''}`, od ? 0xff6a6a : 0xc9d1dc, p / 100, od ? 0xff6a6a : 0x9aa6b6);
  }
  if (kit.cv !== undefined) chip(`CV ${Math.max(0, parseInt(kit.cv, 10) || 0)}/${def.kit?.cv?.max ?? 6}`, 0xff8ac8);
  if (kit.charge === '1') chip('Unstoppable', 0xffffff);
  // Active slot buffs are plain tags ('q'..'r'); one whose spec carries `buff.bounce` shows its hop count.
  const tags = buffs ? String(buffs).split(',') : [];
  for (const slot of ['q', 'w', 'e', 'r']) {
    if (!tags.includes(slot)) continue;
    const n = resolveSkill(def, slot, kit.stance)?.buff?.bounce?.count;
    if (n > 0) { chip(`+${n} hops`, 0x2ee6a6); break; }
  }
}

/** Tooltip lines for the batch 2 spec keys. */
export function b2Mechanics(sk, L) {
  const b = sk.budget;
  if (b?.gainPct) L.push(`Budget +${pc(b.gainPct)} of max (not while in Overdraft)`);
  if (b?.endOverdraft) L.push(`Only in Overdraft: ends it, budget to ${pc(b.restorePct)}, costs ${pc(b.hpCostPct)} max HP (never lethal)`);
  const ch = sk.charge;
  if (ch) L.push(`Charges ${ch.range}px after ${sec(ch.windupMs)}, unstoppable. Carries up to ${ch.maxCarry} enemies and drops them with a knock-up`);
  const fl = sk.flight;
  if (fl) L.push(`Flies for ${sec(fl.ms)}: slower, no basic attacks. Minions, towers, monsters and melee cannot touch you; hard CC brings you down`);
  if (sk.cvDrop) L.push(`Drops ${sk.cvDrop.n} CV${sk.cvDrop.n > 1 ? 's' : ''} at ${sk.cvDrop.at === 'origin' ? 'your start point' : 'the target'}`);
  if (sk.cvCollect) L.push(`Collects every CV of yours within ${sk.cvCollect.radius}px at once`);
  const bn = sk.bounce || sk.buff?.bounce;
  if (bn) L.push(`Bounces to ${bn.count} more targets within ${bn.range}px (${(bn.mul || []).map(pc).join(' / ')} damage)`);
}

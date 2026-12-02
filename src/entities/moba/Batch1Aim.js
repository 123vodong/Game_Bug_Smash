// Batch1Aim — client aim helpers for roster batch 1 (dashChain steps, Growth R own-mark, Lex R bleed, Mod firewall).
// Called from TeamModeScene._tryCast / _autoAim / _kitDenyLocal; return null to keep the default behaviour.
import { parseKitTags } from '../../../shared/moba/champions.js';

/** Nearest living enemy champion view within `reach` of pos whose kit tags satisfy `ok(kit)`. */
function nearestEnemy(sc, pos, reach, ok) {
  const st = sc._state?.();
  let best = null, bd = reach;
  for (const v of sc.views.champs.values()) {
    if (v.dead || v.team === sc.myTeam) continue;
    const d = Math.hypot(v.x - pos.x, v.y - pos.y);
    if (d > bd) continue;
    if (ok && !ok(parseKitTags(st?.champions?.get?.(v.id)?.buffs || ''))) continue;
    bd = d; best = v;
  }
  return best;
}

/** Aim override for this spec, or null. `kit` = the local champion's parsed kit tags. */
export function batch1Aim(sc, sk, pos, kit, me) {
  if (sk.dashChain && kit.dashchain) { // steps 2 and 3: auto-aim at the nearest enemy champion within range + 150, else stick / facing (default)
    const step = sk.dashChain.steps?.[Number(kit.dashchain)] || sk.dashChain.steps?.[0];
    const t = nearestEnemy(sc, pos, (step?.range ?? sk.range ?? 300) + 150);
    return t ? { x: t.x, y: t.y, id: null } : null;
  }
  if (sk.requires?.own) { // Growth R: the nearest enemy carrying my Tracked mark
    const t = nearestEnemy(sc, pos, (sk.range || 1400) + 100, (k) => k.tracked === me.champ || k.tracked === sc.localId);
    return t ? { x: t.x, y: t.y, id: t.id } : null;
  }
  if (sk.needBleed) {
    const t = nearestEnemy(sc, pos, (sk.range || 450) + 150, (k) => Number(k.bleed) > 0);
    return t ? { x: t.x, y: t.y, id: t.id } : null;
  }
  if (sk.type === 'place' && sk.obj?.kind === 'firewall') { // wall between me and the nearest enemy champion
    const t = nearestEnemy(sc, pos, (sk.range || 450) + 300);
    if (!t) return null;
    const d = Math.hypot(t.x - pos.x, t.y - pos.y) || 1, r = Math.min(sk.range || 450, d * 0.6);
    return { x: pos.x + ((t.x - pos.x) / d) * r, y: pos.y + ((t.y - pos.y) / d) * r, id: null };
  }
  return null;
}

/** Local denial text ('' = ok) for casts the server would refuse: Growth R without my mark, Lex R without bleed in reach. */
export function batch1Deny(sc, me, sk, kit, pos, kt) {
  if (sk.requires?.own && !batch1Aim(sc, sk, pos, kit, me)) return kt('kit.needMark', 'Needs an enemy you have Tracked');
  if (sk.needBleed && !nearestEnemy(sc, pos, (sk.range || 450) + 150, (k) => Number(k.bleed) > 0)) return kt('kit.needBleed', 'Needs a Bleeding champion');
  return '';
}

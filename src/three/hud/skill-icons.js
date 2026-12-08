// src/three/hud/skill-icons.js - Barrel registry & cached HTML helper for all 144 painted champion skill SVG emblems.
// Merges parallel batch modules skill-icons-b1.js..skill-icons-b6.js and falls back cleanly to skillFallbackSvg.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

import { SKILL_ICONS_B1 } from './skill-icons-b1.js';
import { SKILL_ICONS_B2 } from './skill-icons-b2.js';
import { SKILL_ICONS_B3 } from './skill-icons-b3.js';
import { SKILL_ICONS_B4 } from './skill-icons-b4.js';
import { SKILL_ICONS_B5 } from './skill-icons-b5.js';
import { SKILL_ICONS_B6 } from './skill-icons-b6.js';
import { SKILL_STANCE_ICONS } from './skill-icons-stances.js';
import { skillFallbackSvg } from './shop.js';

export const SKILL_ICONS = {
  ...SKILL_ICONS_B1,
  ...SKILL_ICONS_B2,
  ...SKILL_ICONS_B3,
  ...SKILL_ICONS_B4,
  ...SKILL_ICONS_B5,
  ...SKILL_ICONS_B6,
};

// Painted stance-variant skill overrides (`${champId}.${slot}.${stance}` across cleaner, dev, ledger, arch, cloudy).
export { SKILL_STANCE_ICONS };

const _resizeCache = new Map();

function resolveSkillEntry(champId, slot, stance = '') {
  if (typeof champId !== 'string' || !champId || typeof slot !== 'string' || !slot) {
    return null;
  }
  const baseKey = `${champId}.${slot}`;
  if (typeof stance === 'string' && stance) {
    const stanceKey = `${baseKey}.${stance}`;
    if (Object.hasOwn(SKILL_STANCE_ICONS, stanceKey)) {
      return { key: stanceKey, svg: SKILL_STANCE_ICONS[stanceKey] };
    }
  }
  if (Object.hasOwn(SKILL_ICONS, baseKey)) {
    return { key: baseKey, svg: SKILL_ICONS[baseKey] };
  }
  return null;
}

function resizeSkillSvgCached(resolvedKey, rawSvg, size) {
  const s = Math.max(10, Math.round(Number(size) || 34));
  const ck = `${resolvedKey}:${s}`;
  let out = _resizeCache.get(ck);
  if (out === undefined) {
    out = String(rawSvg || '').replace(/<svg\b([^>]*)>/i, (_, attrs) => {
      let a = attrs;
      a = /\bwidth="[^"]*"/i.test(a) ? a.replace(/\bwidth="[^"]*"/i, `width="${s}"`) : `${a} width="${s}"`;
      a = /\bheight="[^"]*"/i.test(a) ? a.replace(/\bheight="[^"]*"/i, `height="${s}"`) : `${a} height="${s}"`;
      return `<svg${a}>`;
    });
    _resizeCache.set(ck, out);
  }
  return out;
}

export function hasSkillIcon(champId, slot, stance = '') {
  return resolveSkillEntry(champId, slot, stance) !== null;
}

export function getSkillSvg(champId, slot, stance = '') {
  const entry = resolveSkillEntry(champId, slot, stance);
  return entry ? entry.svg : '';
}

export function skillIconHtml(champId, slot, sk = null, size = 34, stance = '') {
  const s = Math.max(10, Math.round(Number(size) || 34));
  const entry = resolveSkillEntry(champId, slot, stance);
  if (!entry) {
    return skillFallbackSvg(sk, s);
  }
  const svg = resizeSkillSvgCached(entry.key, entry.svg, s);
  return `<span class="bsi bsi-skill" style="width:${s}px;height:${s}px">${svg}</span>`;
}

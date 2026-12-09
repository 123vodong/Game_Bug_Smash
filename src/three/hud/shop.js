// hud/shop.js - LoL (Patch 14.19+) + AoV Office Supply Store & shared vector HUD/Item/Stat SVG registry.
// Full-color 48x48 item icons, atomic multi-component right-click/double-click smart-buy, auto-queue
// circular HUD progress ring, real server-backed 100% Undo, compact LoL All-Items icon grid, and
// interactive build tree. Zero raw emoji characters anywhere.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import {
  ITEMS,
  SHOP_ORDER,
  MAX_ITEM_SET_SLOTS,
  recipePlan,
  buyBlocker,
  missingComponents,
  smartBuyPlan,
  itemMatchesFilter,
  situationalCountersFor,
  sanitizeItemSet,
  resolveBuildOrder,
} from '../../../shared/moba/items.js';
import { sellValue, INVENTORY_SLOTS, SELL_REFUND_PCT } from '../../../shared/moba/rules.js';
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager } from '../../core/SaveManager.js';
import { t, tText, getLang, onLangChange } from '../../core/I18n.js';
import { esc, TIER_CSS, buildsInto } from './tooltip.js';
import { UI_ICONS, champCrestSvg } from './select-icons.js';
import { ITEM_ICONS_A } from './item-icons-a.js';
import { ITEM_ICONS_B, ITEM_FALLBACK_SVG } from './item-icons-b.js';

const _svgCache = new Map();
const _itemIconUriCache = new Map();
const _itemIconHtmlCache = new Map();
const _shopCardHtmlCache = new Map();
const _allBuildsIntoCache = new Map();

function itemIconDataUri(key) {
  let uri = _itemIconUriCache.get(key);
  if (uri === undefined) {
    const raw = ITEM_SVG[key] || ITEM_FALLBACK_SVG;
    const withNs = /\bxmlns=/i.test(raw)
      ? raw
      : raw.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}`;
    _itemIconUriCache.set(key, uri);
  }
  return uri;
}

function resizeSvgCached(group, key, rawSvg, size) {
  const s = Math.max(10, Math.round(Number(size) || 16));
  const ck = `${group}:${key}:${s}`;
  let out = _svgCache.get(ck);
  if (out === undefined) {
    out = String(rawSvg || '').replace(/<svg\b([^>]*)>/i, (_, attrs) => {
      let a = attrs;
      a = /\bwidth="[^"]*"/i.test(a) ? a.replace(/\bwidth="[^"]*"/i, `width="${s}"`) : `${a} width="${s}"`;
      a = /\bheight="[^"]*"/i.test(a) ? a.replace(/\bheight="[^"]*"/i, `height="${s}"`) : `${a} height="${s}"`;
      return `<svg${a}>`;
    });
    _svgCache.set(ck, out);
  }
  return out;
}

export function iconHtml(svgStr, size = 16, extraClass = '', color = '') {
  const s = Math.max(10, Math.round(Number(size) || 16));
  const cls = extraClass ? `bsi ${extraClass}` : 'bsi';
  const col = color ? `;color:${color}` : '';
  return `<span class="${cls}" style="width:${s}px;height:${s}px${col}">${svgStr}</span>`;
}

// -- Crisp inline Stat Vector Icons (20x20 viewBox, currentColor) --
export const STAT_ICONS = {
  ad: UI_ICONS.sword,
  ap: UI_ICONS.spark,
  ar: UI_ICONS.shield,
  armor: UI_ICONS.shield,
  mr: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.6L16.2 5.4V10.4C16.2 13.8 13.5 16.5 10 17.8C6.5 16.5 3.8 13.8 3.8 10.4V5.4L10 2.6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.6" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="0.9" fill="currentColor"/></svg>',
  as: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M11.6 2.4L5.6 10.6H9.6L8.4 17.6L14.4 9.4H10.4L11.6 2.4Z" fill="currentColor"/></svg>',
  rg: UI_ICONS.range,
  ms: UI_ICONS.speed,
  hp: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="3" y="3" width="14" height="14" rx="2.5" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.14"/><path d="M10 6.2V13.8M6.2 10H13.8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>',
  mana: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.6C10 2.6 15.2 8.4 15.2 12.2C15.2 15.1 12.9 17.4 10 17.4C7.1 17.4 4.8 15.1 4.8 12.2C4.8 8.4 10 2.6 10 2.6Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.22"/></svg>',
  manaRegen: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 3C10 3 14.6 8.2 14.6 11.8C14.6 14.4 12.6 16.6 10 16.6C7.4 16.6 5.4 14.4 5.4 11.8C5.4 8.2 10 3 10 3Z" stroke="currentColor" stroke-width="1.6"/><path d="M10 9.4V13.8M7.8 11.6H12.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  haste: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="10.8" r="6" stroke="currentColor" stroke-width="1.7"/><path d="M8 2.6H12M10 2.6V4.8M10 10.8V7.6M10 10.8L12.6 12.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  lifesteal: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 16.8C10 16.8 3.6 12.5 3.6 7.8C3.6 5.6 5.3 4 7.3 4C8.6 4 9.5 4.7 10 5.6C10.5 4.7 11.4 4 12.7 4C14.7 4 16.4 5.6 16.4 7.8C16.4 12.5 10 16.8 10 16.8Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.2"/></svg>',
  armorPen: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.8L15.6 5.2V9.8C15.6 13.1 13.2 15.6 10 17C6.8 15.6 4.4 13.1 4.4 9.8V5.2L10 2.8Z" stroke="currentColor" stroke-width="1.5" opacity="0.55"/><path d="M4 16L16 4M12 4H16V8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mrPen: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/><path d="M5 15L15 5M11.2 5H15V8.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  apPct: UI_ICONS.spark,
  gold: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><polygon points="10,2.2 16.6,6 16.6,14 10,17.8 3.4,14 3.4,6" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.2"/><polygon points="10,5.6 13.6,7.8 13.6,12.2 10,14.4 6.4,12.2 6.4,7.8" fill="currentColor" fill-opacity="0.55"/></svg>',
  cs: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><ellipse cx="10" cy="11" rx="4.4" ry="5.5" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.18"/><line x1="10" y1="5.5" x2="10" y2="16.5" stroke="currentColor" stroke-width="1.4"/><path d="M8.2 5.6L6.6 3.2M11.8 5.6L13.4 3.2M5.6 9H3M14.4 9H17M5.6 12.2H3.2M14.4 12.2H16.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  kda: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.2 15.8L15.4 4.6M12.2 4.2L15.8 4.2L15.8 7.8M15.8 15.8L4.6 4.6M7.8 4.2L4.2 4.2L4.2 7.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  crit: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="7.2" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5V5.8M12 18.2V21.5M2.5 12H5.8M18.2 12H21.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 8.2L13.3 10.7L15.8 12L13.3 13.3L12 15.8L10.7 13.3L8.2 12L10.7 10.7L12 8.2Z" fill="currentColor"/></svg>',
  tower: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="5" y="2.8" width="10" height="4.2" rx="0.8" stroke="currentColor" stroke-width="1.5"/><rect x="5" y="8" width="10" height="4.2" rx="0.8" stroke="currentColor" stroke-width="1.5"/><rect x="5" y="13.2" width="10" height="4.2" rx="0.8" stroke="currentColor" stroke-width="1.5"/><circle cx="7.4" cy="4.9" r="0.8" fill="currentColor"/><circle cx="7.4" cy="10.1" r="0.8" fill="currentColor"/><circle cx="7.4" cy="15.3" r="0.8" fill="currentColor"/></svg>',
  core: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><polygon points="10,2.2 17.8,10 10,17.8 2.2,10" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.18"/><polygon points="10,6 14,10 10,14 6,10" fill="currentColor"/></svg>',
};
STAT_ICONS.mp = STAT_ICONS.mana;
STAT_ICONS.cdr = STAT_ICONS.haste;
STAT_ICONS.ls = STAT_ICONS.lifesteal;

// -- Crisp inline HUD Action & State Vector Icons (zero raw emojis) --
export const HUD_ICONS = {
  shop: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M3 4.2H5.4L7.1 12.6H15.2L17 6.4H6.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8.2" cy="15.8" r="1.3" fill="currentColor"/><circle cx="14.2" cy="15.8" r="1.3" fill="currentColor"/></svg>',
  undo: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M7.6 5.4L3.8 9L7.6 12.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.6 9H12.2C14.6 9 16.4 10.6 16.4 12.7C16.4 14.8 14.6 16.2 12.2 16.2H9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.18"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.18"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M6.8 4.6L19.4 12L6.8 19.4V4.6Z" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.24" stroke-linejoin="round"/></svg>',
  door: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M13.5 4.2H6.2C5.2 4.2 4.5 5 4.5 6V18C4.5 19 5.2 19.8 6.2 19.8H13.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.5 12H20M16.6 8.6L20 12L16.6 15.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.8 12.6L9.6 17.4L19.4 7.2" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.2 5.4H19.8C20.5 5.4 21 5.9 21 6.6V15.4C21 16.1 20.5 16.6 19.8 16.6H9.4L5 20.2V16.6H4.2C3.5 16.6 3 16.1 3 15.4V6.6C3 5.9 3.5 5.4 4.2 5.4Z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.14" stroke-linejoin="round"/><path d="M7.5 9.8H16.5M7.5 13H13.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M4 6.5H20M4 12H20M4 17.5H20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  flag: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M5.5 20.5V4.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5.5 4.8H18.5L15.6 9.2L18.5 13.6H5.5" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.2" stroke-linejoin="round"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M7 4.2H17V10.4C17 13.2 14.8 15.4 12 15.4C9.2 15.4 7 13.2 7 10.4V4.2Z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/><path d="M7 6.2H4.2V8.8C4.2 10.4 5.4 11.6 7 11.6M17 6.2H19.8V8.8C19.8 10.4 18.6 11.6 17 11.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 15.4V19.6M8.2 19.8H15.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  chart: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M3.5 19.5H20.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><rect x="5.2" y="12.2" width="3.2" height="7.3" rx="0.7" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.22"/><rect x="10.4" y="8" width="3.2" height="11.5" rx="0.7" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.22"/><rect x="15.6" y="4.5" width="3.2" height="15" rx="0.7" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.22"/></svg>',
  medal: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M8.2 3.5L10.4 9.2M15.8 3.5L13.6 9.2M7.2 3.5H16.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="5.6" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.18"/><circle cx="12" cy="14.5" r="2" fill="currentColor"/></svg>',
  rankUp: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M5.5 11.5L12 5L18.5 11.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 18L12 11.5L18.5 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/></svg>',
  rankDown: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M5.5 6L12 12.5L18.5 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/><path d="M5.5 12.5L12 19L18.5 12.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><polygon points="12,3.2 14.7,8.8 20.8,9.6 16.4,13.9 17.5,20 12,17 6.5,20 7.6,13.9 3.2,9.6 9.3,8.8" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.22" stroke-linejoin="round"/></svg>',
  starFilled: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><polygon points="12,3.2 14.7,8.8 20.8,9.6 16.4,13.9 17.5,20 12,17 6.5,20 7.6,13.9 3.2,9.6 9.3,8.8" stroke="currentColor" stroke-width="1.6" fill="currentColor" stroke-linejoin="round"/></svg>',
  clipboard: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><rect x="5.2" y="5.4" width="13.6" height="15.2" rx="1.8" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.14"/><rect x="8.8" y="3.2" width="6.4" height="3.6" rx="1" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.25"/><path d="M8.6 11.2H15.4M8.6 14.8H15.4M8.6 18H12.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M12 2.8L14.3 9.7L21.2 12L14.3 14.3L12 21.2L9.7 14.3L2.8 12L9.7 9.7L12 2.8Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.26" stroke-linejoin="round"/><path d="M18.4 4.2V7.2M16.9 5.7H19.9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  bot: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><rect x="4.2" y="7.6" width="15.6" height="11.6" rx="2.6" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.14"/><line x1="12" y1="7.6" x2="12" y2="4.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="3.4" r="1.2" fill="currentColor"/><circle cx="8.8" cy="12.8" r="1.4" fill="currentColor"/><circle cx="15.2" cy="12.8" r="1.4" fill="currentColor"/><line x1="8.8" y1="16.2" x2="15.2" y2="16.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  bug: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><ellipse cx="12" cy="13.4" rx="5" ry="6.2" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.18"/><path d="M9.4 7.8C9.4 6 10.6 4.8 12 4.8C13.4 4.8 14.6 6 14.6 7.8" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="7.4" x2="12" y2="19.6" stroke="currentColor" stroke-width="1.6"/><path d="M9.6 5.2L7.4 3.4M14.4 5.2L16.6 3.4M7 10.8H3.8M20.2 10.8H17M6.8 14.2H3.6M20.4 14.2H17.2M7.6 17.4L4.8 19.2M16.4 17.4L19.2 19.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  chair: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><rect x="7.4" y="3.6" width="9.2" height="8.4" rx="2" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.16"/><path d="M6.2 14.2H17.8M12 14.2V19.6M7.8 19.8H16.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  tower: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><rect x="5.4" y="3.2" width="13.2" height="5" rx="1" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><rect x="5.4" y="9.5" width="13.2" height="5" rx="1" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><rect x="5.4" y="15.8" width="13.2" height="5" rx="1" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><circle cx="8.6" cy="5.7" r="1.1" fill="currentColor"/><circle cx="8.6" cy="12" r="1.1" fill="currentColor"/><circle cx="8.6" cy="18.3" r="1.1" fill="currentColor"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M4 6.5H20M4 12H20M4 17.5H20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="6.5" r="2.2" stroke="currentColor" stroke-width="1.8" fill="currentColor"/><circle cx="15.5" cy="12" r="2.2" stroke="currentColor" stroke-width="1.8" fill="currentColor"/><circle cx="10.5" cy="17.5" r="2.2" stroke="currentColor" stroke-width="1.8" fill="currentColor"/></svg>',
  keyboard: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><rect x="2.8" y="6" width="18.4" height="12" rx="2" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.14"/><path d="M6 9.8H7.8M10 9.8H11.8M14 9.8H15.8M17.8 9.8H18.4M6 12.8H7.8M10 12.8H11.8M14 12.8H15.8M7.2 15.4H16.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  camera: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M3.4 8.2C3.4 7.1 4.3 6.2 5.4 6.2H8L9.6 4.2H14.4L16 6.2H18.6C19.7 6.2 20.6 7.1 20.6 8.2V17.4C20.6 18.5 19.7 19.4 18.6 19.4H5.4C4.3 19.4 3.4 18.5 3.4 17.4V8.2Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.14" stroke-linejoin="round"/><circle cx="12" cy="12.8" r="3.4" stroke="currentColor" stroke-width="1.8"/></svg>',
  stackTrace: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.14"/><line x1="3" y1="8.4" x2="21" y2="8.4" stroke="currentColor" stroke-width="1.6"/><path d="M6.8 11.8L9.4 14L6.8 16.2M11.6 12.4H17.4M11.6 15.8H15.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  spectate: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M2.4 12C4.8 7.6 8.2 5.6 12 5.6C15.8 5.6 19.2 7.6 21.6 12C19.2 16.4 15.8 18.4 12 18.4C8.2 18.4 4.8 16.4 2.4 12Z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
  pingDefault: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.2" stroke="currentColor" stroke-width="1.8" opacity="0.55"/><circle cx="12" cy="12" r="4.6" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/></svg>',
  pingDanger: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M12 3.4L20.8 19.2H3.2L12 3.4Z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/><line x1="12" y1="9.2" x2="12" y2="14" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.15" fill="currentColor"/></svg>',
  pingMissing: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3.2 2.4"/><path d="M9.6 9.6C9.6 8.2 10.7 7.2 12.1 7.2C13.5 7.2 14.5 8.1 14.5 9.4C14.5 10.6 13.6 11.2 12.6 11.8C12.1 12.1 11.9 12.5 11.9 13.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.5" r="1.15" fill="currentColor"/></svg>',
  pingOmw: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M7 5.2L12 10.2L17 5.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/><path d="M7 10.4L12 15.4L17 10.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="12" cy="18.6" rx="6.8" ry="2.2" stroke="currentColor" stroke-width="1.7"/></svg>',
  pingAssist: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.4" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.14"/><path d="M12 7.4V16.6M7.4 12H16.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  stun: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M12 12C12 10.4 13.6 9.6 14.8 10.4C16.4 11.4 16.4 14.2 14.6 15.4C12 17 8.4 15.8 7.4 13C6.2 9.4 8.6 5.6 12.6 5.2C16.8 4.8 20 8.2 19.8 12.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="5.2" cy="6.8" r="1.2" fill="currentColor"/><circle cx="18.4" cy="18" r="1.2" fill="currentColor"/></svg>',
  silence: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M5.2 6.2H18.8C19.6 6.2 20.2 6.8 20.2 7.6V14.8C20.2 15.6 19.6 16.2 18.8 16.2H10.2L6.2 19.4V16.2H5.2C4.4 16.2 3.8 15.6 3.8 14.8V7.6C3.8 6.8 4.4 6.2 5.2 6.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><line x1="4.4" y1="19.6" x2="19.6" y2="4.4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>',
  retreat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M9.4 6.2L4.2 11.4L9.4 16.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.2 11.4H14.6C17.4 11.4 19.6 13.4 19.6 16C19.6 18 18.2 19.4 16.2 19.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  swap: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.5 8.2H19M15.2 4.6L19.2 8.2L15.2 11.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M19.5 15.8H5M8.8 12.2L4.8 15.8L8.8 19.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  skull: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.2 9.4C4.2 5.9 6.8 3.2 10 3.2C13.2 3.2 15.8 5.9 15.8 9.4C15.8 11.6 14.7 13.3 13.4 14.2V16.6H6.6V14.2C5.3 13.3 4.2 11.6 4.2 9.4Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.14"/><circle cx="7.8" cy="9.6" r="1.3" fill="currentColor"/><circle cx="12.2" cy="9.6" r="1.3" fill="currentColor"/><path d="M8.6 16.6V14.2M11.4 16.6V14.2" stroke="currentColor" stroke-width="1.4"/></svg>',
  bulb: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.8C6.9 2.8 4.6 5.1 4.6 8.1C4.6 10.1 5.8 11.6 7.2 12.8V14.8H12.8V12.8C14.2 11.6 15.4 10.1 15.4 8.1C15.4 5.1 13.1 2.8 10 2.8Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.16"/><line x1="7.8" y1="17.2" x2="12.2" y2="17.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  recall: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M3.2 9.8L10 3.6L16.8 9.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.4 8.4V16.4H14.6V8.4" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><rect x="8.6" y="11.6" width="2.8" height="4.8" fill="currentColor" fill-opacity="0.45"/></svg>',
  bush: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 16.2C10 11.5 7.4 7.8 3.2 5.8C4 10.2 6.2 13.4 10 16.2Z" fill="currentColor" fill-opacity="0.72"/><path d="M10 16.2C10 11.5 12.6 7.8 16.8 5.8C16 10.2 13.8 13.4 10 16.2Z" fill="currentColor" fill-opacity="0.72"/><path d="M10 14.6L8 8.2L10 2.8L12 8.2L10 14.6Z" fill="currentColor"/></svg>',
  eye: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M2.2 10C4.1 6.4 6.9 4.6 10 4.6C13.1 4.6 15.9 6.4 17.8 10C15.9 13.6 13.1 15.4 10 15.4C6.9 15.4 4.1 13.6 2.2 10Z" stroke="currentColor" stroke-width="1.7"/><circle cx="10" cy="10" r="2.6" fill="currentColor"/></svg>',
  lock: UI_ICONS.lock,
  unlock: UI_ICONS.unlock,
  crown: UI_ICONS.crown,
  warn: UI_ICONS.warn,
  shield: UI_ICONS.shield,
  target: UI_ICONS.range,
  gold: STAT_ICONS.gold,
  mp: STAT_ICONS.mana,
  shieldLock: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.4L16.4 5V10C16.4 13.8 13.6 16.6 10 17.8C6.4 16.6 3.6 13.8 3.6 10V5L10 2.4Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.16"/><rect x="7.4" y="9.4" width="5.2" height="4" rx="0.8" fill="currentColor"/><path d="M8.3 9.4V8.1C8.3 7.1 9.1 6.4 10 6.4C10.9 6.4 11.7 7.1 11.7 8.1V9.4" stroke="currentColor" stroke-width="1.4"/></svg>',
  goldenBug: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><polygon points="10,2.8 14.8,6.6 14.2,14.2 10,17.4 5.8,14.2 5.2,6.6" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.24"/><line x1="10" y1="3.4" x2="10" y2="16.8" stroke="currentColor" stroke-width="1.3"/><path d="M5.2 8.2L2.4 7M14.8 8.2L17.6 7M5.5 12.2L2.6 13.4M14.5 12.2L17.4 13.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  deadlineClock: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="11" r="6" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.14"/><path d="M3.6 5.6L6.6 3.2M16.4 5.6L13.4 3.2M10 11V7.6M10 11L12.8 12.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  teamBlue: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.4L15.6 15.8L10 12.6L4.4 15.8L10 2.4Z" stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.28" stroke-linejoin="round"/></svg>',
  teamRed: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><polygon points="4.4,3.2 15.6,3.2 14,16.8 6,16.8" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.24" stroke-linejoin="round"/><line x1="6.8" y1="7.2" x2="13.2" y2="7.2" stroke="currentColor" stroke-width="1.5"/><line x1="7.2" y1="11.2" x2="12.8" y2="11.2" stroke="currentColor" stroke-width="1.5"/></svg>',
  upArrow: '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M10 4.2L15.6 10.2H12.2V16H7.8V10.2H4.4L10 4.2Z" fill="currentColor"/></svg>',
  hourglass: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M5 3.2H15M5 16.8H15M6.2 3.2V6.4L10 10L6.2 13.6V16.8M13.8 3.2V6.4L10 10L13.8 13.6V16.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  coffee: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M4 8.2H13.6V13.8C13.6 15.5 12.2 16.8 10.6 16.8H7C5.3 16.8 4 15.5 4 13.8V8.2Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.16"/><path d="M13.6 9.6H15.4C16.5 9.6 17.3 10.4 17.3 11.5C17.3 12.6 16.5 13.4 15.4 13.4H13.6" stroke="currentColor" stroke-width="1.6"/><path d="M6.8 5.6L7.6 3.4M10.4 5.6L11.2 3.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  active: '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M11.6 2.4L5.6 10.6H9.6L8.4 17.6L14.4 9.4H10.4L11.6 2.4Z" fill="currentColor"/></svg>',
  passive: UI_ICONS.spark,
  ward: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M2.5 10C4.4 6.6 7 5 10 5C13 5 15.6 6.6 17.5 10C15.6 13.4 13 15 10 15C7 15 4.4 13.4 2.5 10Z" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10" r="2.2" fill="currentColor"/><line x1="10" y1="2.2" x2="10" y2="3.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  settings: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="3" stroke="currentColor" stroke-width="1.7"/><path d="M10 2.6V4.6M10 15.4V17.4M2.6 10H4.6M15.4 10H17.4M4.8 4.8L6.2 6.2M13.8 13.8L15.2 15.2M15.2 4.8L13.8 6.2M6.2 13.8L4.8 15.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  soundOn: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M3.5 7.8H6.8L11.2 4.2V15.8L6.8 12.2H3.5V7.8Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/><path d="M13.8 7.2C14.8 8 15.4 9 15.4 10C15.4 11 14.8 12 13.8 12.8M15.8 5.2C17.2 6.5 18 8.2 18 10C18 11.8 17.2 13.5 15.8 14.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  soundOff: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M3.5 7.8H6.8L11.2 4.2V15.8L6.8 12.2H3.5V7.8Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.6 7.4L17.4 12.6M17.4 7.4L13.6 12.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  search: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.4" stroke="currentColor" stroke-width="1.8"/><path d="M13 13L17 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  pin: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M12.4 3.2L16.8 7.6L14.4 9.2L12.8 13L11.6 14.2L8.6 11.2L4 16L8.8 11.4L5.8 8.4L7 7.2L10.8 5.6L12.4 3.2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  pinFilled: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M12.4 3.2L16.8 7.6L14.4 9.2L12.8 13L11.6 14.2L8.6 11.2L4 16L8.8 11.4L5.8 8.4L7 7.2L10.8 5.6L12.4 3.2Z" stroke="currentColor" stroke-width="1.4" fill="currentColor" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M10 4.2V15.8M4.2 10H15.8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  inhibitor: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><polygon points="6.6,2.4 13.4,2.4 17.6,6.6 17.6,13.4 13.4,17.6 6.6,17.6 2.4,13.4 2.4,6.6" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.16"/><polygon points="10,5.2 14.2,10 10,14.8 5.8,10" stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.45"/></svg>',
  chevLeft: '<svg viewBox="0 0 20 20" width="13" height="13" fill="none" aria-hidden="true"><path d="M12.6 4.8L7.4 10L12.6 15.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevRight: '<svg viewBox="0 0 20 20" width="13" height="13" fill="none" aria-hidden="true"><path d="M7.4 4.8L12.6 10L7.4 15.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
HUD_ICONS.mute = HUD_ICONS.soundOff;
HUD_ICONS.unmute = HUD_ICONS.soundOn;

// -- Full-color 48x48 Office-Gear Vector Item Icons (all 41 items in shared/moba/items.js) --
const ITEM_SVG = { ...ITEM_ICONS_A, ...ITEM_ICONS_B };

function isCssColor(v) {
  return typeof v === 'string' && /^(#|rgba?\(|hsla?\(|var\(|currentColor$|transparent$)/i.test(v.trim());
}

function splitIconArgs(colorOrCls, colorArg) {
  if (colorArg) return [colorOrCls || '', colorArg];
  if (!colorOrCls) return ['', ''];
  return isCssColor(colorOrCls) ? ['', colorOrCls] : [colorOrCls, ''];
}

export function statIconHtml(key, size = 14, colorOrCls = '', colorArg = '') {
  const raw = STAT_ICONS[key] || STAT_ICONS.ad;
  const [extraCls, col] = splitIconArgs(colorOrCls, colorArg);
  const cls = extraCls ? `bsi-st bsi-${key} ${extraCls}` : `bsi-st bsi-${key}`;
  return iconHtml(resizeSvgCached('st', key, raw, size), size, cls, col);
}

export function hudIconHtml(key, size = 15, colorOrCls = '', colorArg = '') {
  const raw = HUD_ICONS[key] || HUD_ICONS.shop;
  const [extraCls, col] = splitIconArgs(colorOrCls, colorArg);
  const cls = extraCls ? `bsi-hd bsi-${key} ${extraCls}` : `bsi-hd bsi-${key}`;
  return iconHtml(resizeSvgCached('hd', key, raw, size), size, cls, col);
}

export function itemIconHtml(itemId, size = 24) {
  const s = Math.max(10, Math.round(Number(size) || 24));
  const key = itemId || 'none';
  const ck = `${key}:${s}`;
  let out = _itemIconHtmlCache.get(ck);
  if (out === undefined) {
    const uri = itemIconDataUri(key);
    out = `<span class="bsi bsi-item" style="width:${s}px;height:${s}px"><img src="${uri}" width="${s}" height="${s}" alt="" draggable="false"></span>`;
    _itemIconHtmlCache.set(ck, out);
  }
  return out;
}

export function teamIconHtml(team, size = 16) {
  const key = team === 'red' ? 'teamRed' : 'teamBlue';
  const col = team === 'red' ? '#ff5e5e' : '#39c2ff';
  return hudIconHtml(key, size, col);
}

// -- Deterministic Cyber-IDE vector skill glyph fallback (zero raw emoji) --
const SKILL_ARCH_SVG = {
  proj: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><polygon points="16,3 28,9.8 28,22.2 16,29 4,22.2 4,9.8" stroke="currentColor" stroke-width="1.4" opacity="0.35"/><path d="M7 22L23 10M15 9.5L23.5 9.5L22.5 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11" cy="19" r="2.2" fill="currentColor"/></svg>',
  cone: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M7 24L13 7C18.8 8.2 23.4 12.8 25 18.6L7 24Z" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.22" stroke-linejoin="round"/><path d="M12.5 18.5L20 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  zone: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="10.5" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/><circle cx="16" cy="16" r="5.5" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.24"/><circle cx="16" cy="16" r="1.8" fill="currentColor"/></svg>',
  dash: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M5 10L12 16L5 22" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/><path d="M12 8.5L20 16L12 23.5" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.78"/><path d="M19 7.5L27 16L19 24.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shield: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M16 4.5L25.5 8.5V16C25.5 21.8 21.5 25.8 16 27.8C10.5 25.8 6.5 21.8 6.5 16V8.5L16 4.5Z" stroke="currentColor" stroke-width="2.1" fill="currentColor" fill-opacity="0.2" stroke-linejoin="round"/><path d="M16 9.5V22.5" stroke="currentColor" stroke-width="1.6" opacity="0.65"/></svg>',
  heal: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><rect x="5.5" y="5.5" width="21" height="21" rx="4" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><path d="M16 10V22M10 16H22" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  hook: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M7 24L20 11M16 8L23 9L22 16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 18C10 21 6.5 20.5 6.5 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  trap: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><polygon points="16,4.5 26.5,24.5 5.5,24.5" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/><circle cx="16" cy="18.5" r="2.2" fill="currentColor"/></svg>',
  rewind: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M24.5 13A9 9 0 1 0 24.5 19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M20.5 13H25.2V8.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.2" fill="currentColor"/></svg>',
  turret: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><rect x="7" y="13" width="14" height="10" rx="2" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.2"/><path d="M21 16H27M11 23L8 27M17 23L20 27" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="14" cy="18" r="2" fill="currentColor"/></svg>',
  stance: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M7 11.5H24M20 7.5L24.5 11.5L20 15.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 20.5H8M12 16.5L7.5 20.5L12 24.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  buff: '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M16 4.5L19.2 12.8L27.5 16L19.2 19.2L16 27.5L12.8 19.2L4.5 16L12.8 12.8L16 4.5Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.24" stroke-linejoin="round"/></svg>',
};

export function skillFallbackSvg(sk, size = 32) {
  let arch = 'proj';
  if (sk) {
    if (sk.rewind || sk.timebox || sk.echo) arch = 'rewind';
    else if (sk.type === 'stance') arch = 'stance';
    else if (sk.obj?.kind === 'turret' || sk.summon) arch = 'turret';
    else if (sk.trap || sk.obj?.trigger) arch = 'trap';
    else if (sk.pull || sk.tether || sk.link) arch = 'hook';
    else if (sk.heal && !sk.dmg) arch = 'heal';
    else if (sk.shield && !sk.dmg) arch = 'shield';
    else if (sk.type === 'dash' || sk.type === 'blink' || sk.type === 'swap') arch = 'dash';
    else if (sk.type === 'zone' || sk.radius >= 160) arch = 'zone';
    else if (sk.type === 'cone' || (sk.count | 0) > 1) arch = 'cone';
    else if (sk.buff || sk.invisMs || sk.stasis || sk.reload) arch = 'buff';
  }
  const col = sk && Number.isFinite(sk.color)
    ? '#' + ((sk.color >>> 0) & 0xffffff).toString(16).padStart(6, '0')
    : '#0ac8b9';
  return iconHtml(resizeSvgCached('sk', arch, SKILL_ARCH_SVG[arch], size), size, 'bsi-skill', col);
}

// -- Emoji-free Shop Item Detail / Tooltip Card HTML --
const SHOP_STAT_META = {
  ad: ['shop.stat.ad', 0, '#f0d58a'],
  ap: ['shop.stat.ap', 0, '#a78bfa'],
  hp: ['shop.stat.hp', 0, '#52e07a'],
  mana: ['shop.stat.mana', 0, '#38bdf8'],
  manaRegen: ['shop.stat.manaRegen', 1, '#38bdf8'],
  armor: ['shop.stat.armor', 0, '#fbbf24'],
  armorPen: ['shop.stat.armorPen', 2, '#f97316'],
  mr: ['shop.stat.mr', 0, '#60a5fa'],
  mrPen: ['shop.stat.mrPen', 2, '#c084fc'],
  ms: ['shop.stat.ms', 0, '#50e88a'],
  as: ['shop.stat.as', 2, '#fde047'],
  haste: ['shop.stat.haste', 2, '#0ac8b9'],
  lifesteal: ['shop.stat.lifesteal', 2, '#fb7185'],
  apPct: ['shop.stat.apPct', 2, '#a78bfa'],
};

const STAT_SEARCH_TERMS = {
  ad: 'ad attack damage physical',
  ap: 'ap ability power magic spell',
  hp: 'hp health tank life',
  mana: 'mana mp',
  manaRegen: 'mana regen mp',
  armor: 'armor tank defense physical',
  armorPen: 'armor pen shred penetration tank',
  mr: 'mr magic resist tank defense',
  mrPen: 'mr pen magic penetration',
  ms: 'ms move speed boots mobility',
  as: 'as attack speed',
  haste: 'cdr haste cooldown reduction',
  lifesteal: 'lifesteal vamp heal sustain',
  apPct: 'ap percent magic',
};

const COUNTER_TAG = {
  grievous_linter: ['shop.ctag.antiHeal', '#fb7185'],
  armor_shredder: ['shop.ctag.armorPen', '#f97316'],
  shield_breaker: ['shop.ctag.antiShield', '#facc15'],
  freeze_frame: ['shop.ctag.stasis', '#38bdf8'],
  git_revert: ['shop.ctag.cleanse', '#4ade80'],
  shadow_proxy: ['shop.ctag.stealth', '#c084fc'],
  thornmail_rack: ['shop.ctag.antiCrit', '#f59e0b'],
  vpn_hoodie: ['shop.ctag.magicDef', '#60a5fa'],
  guardian_backup: ['shop.ctag.lifeline', '#f0d58a'],
  frost_cache: ['shop.ctag.slowField', '#67e8f9'],
  midnight_oil: ['shop.ctag.mrPen', '#a78bfa'],
  firewall: ['shop.ctag.hybridDef', '#94a3b8'],
  server_rack: ['shop.ctag.dmgCut', '#fbbf24'],
  standing_desk: ['shop.ctag.dualResist', '#cbd5e1'],
  gauntlet: ['shop.ctag.execute', '#ef4444'],
};

function localizeBlocker(reason) {
  if (!reason) return t('shop.cannotBuy');
  if (reason === 'inventory full') return t('shop.block.full');
  if (reason === 'already own boots') return t('shop.block.boots');
  if (reason === 'already own active') return t('shop.block.active');
  if (reason === 'unknown item') return t('shop.cannotBuy');
  return reason[0].toUpperCase() + reason.slice(1);
}

function fmtShopStat(k, v) {
  const [labKey, mode, col] = SHOP_STAT_META[k] || [k, 0, '#e9f1f5'];
  const lab = SHOP_STAT_META[k] ? t(labKey) : k;
  const val = mode === 2 ? `+${Math.round(v * 100)}%` : `+${v}`;
  return `<span class="st">${statIconHtml(k, 13, col)}<b>${val}</b> ${esc(lab)}</span>`;
}

function fmtStatPill(k, v) {
  const [labKey, mode, col] = SHOP_STAT_META[k] || [k, 0, '#e9f1f5'];
  const lab = SHOP_STAT_META[k] ? t(labKey) : k;
  const val = mode === 2 ? `+${Math.round(v * 100)}%` : `+${v}`;
  return `<span class="bsx-spill" style="--sc:${col}">${statIconHtml(k, 12, col)}<b>${val}</b><span>${esc(lab)}</span></span>`;
}

function shopRecipeHtml(it, items) {
  if (!it.recipe) return '';
  const mc = missingComponents(items, it.id);
  const comp = it.recipe.map((c, idx) => {
    const ci = ITEMS[c];
    const have = !!(mc && mc.ownedFlags && mc.ownedFlags[idx]);
    const badge = have ? hudIconHtml('check', 10, '#52e07a') : `${ci ? ci.cost : ''}`;
    return `<span class="rc${have ? ' have' : ''}" title="${esc(ci && ci.name)} (${ci ? ci.cost : 0}g)">${itemIconHtml(c, 22)}<i>${badge}</i></span>`;
  }).join('<u>+</u>');
  return `<div class="ic-rec"><span class="lab">${esc(t('shop.requires'))}</span>${comp}<u>=</u><span class="rc fin">${itemIconHtml(it.id, 22)}</span></div>`;
}

export function shopItemCardHtml(id, items, gold) {
  const it = ITEMS[id];
  if (!it) return '';
  const plan = recipePlan(items, id);
  const cost = it.consumable ? it.cost : plan.cost;
  const shortHint = Number.isFinite(gold) && gold > 0 && gold < cost ? ` (-${cost - gold}g)` : '';
  const ck = `${getLang()}|${id}|${Array.isArray(items) ? items.join(',') : ''}|${shortHint}`;
  let cached = _shopCardHtmlCache.get(ck);
  if (cached !== undefined) return cached;
  const stats = it.stats ? Object.entries(it.stats).map(([k, v]) => fmtShopStat(k, v)).join('') : '';
  const eff = it.effect
    ? `<div class="ic-pas">${hudIconHtml('active', 13, '#52e07a')}<span>${esc(t('shop.useEffect', { heal: it.effect.heal || 0, mana: it.effect.mana || 0, sec: (it.effect.ms || 0) / 1000 }))}</span></div>`
    : '';
  const pas = it.passive
    ? `<div class="ic-pas">${hudIconHtml(it.active ? 'active' : 'passive', 13, it.active ? '#0ac8b9' : '#f0d58a')}<span>${esc(tText(`item.passive.${id}`, it.passive.desc))}</span></div>`
    : '';
  const into = !it.consumable && it.tier !== 'core' ? buildsInto(id) : [];
  const intoHtml = into.length
    ? `<div class="ic-rec"><span class="lab">${esc(t('shop.buildsInto'))}</span>${into.map((o) => `<span class="rc" title="${esc(ITEMS[o].name)}">${itemIconHtml(o, 22)}</span>`).join('')}</div>`
    : '';
  const grpLabel = it.group === 'boots' ? t('shop.flt.boots')
    : it.group === 'active' ? t('shop.flt.active')
    : (it.group ? it.group.toUpperCase() : '');
  const tier = it.tier === 'consumable'
    ? t('shop.tier.consumable')
    : it.tier === 'basic'
      ? t('shop.tab.basic')
      : t('shop.tab.core') + (grpLabel ? ' / ' + grpLabel : '');
  const desc = tText(`item.${id}`, it.desc || '');
  cached = `<div class="ic-h"><span class="e">${itemIconHtml(id, 36)}</span><div><div class="ic-n">${esc(it.name)}</div><div class="ic-t" style="color:${TIER_CSS[it.tier] || '#fff'}">${esc(tier)}</div></div><div class="ic-c" title="${esc(shortHint)}">${statIconHtml('gold', 14, '#f0d58a')}<span>${cost}</span>${plan.discount ? ` <s>${it.cost}</s>` : ''}</div></div>`
    + (stats ? `<div class="ic-st">${stats}</div>` : '')
    + eff + pas + shopRecipeHtml(it, items) + intoHtml
    + `<div class="ic-d">${esc(desc)}</div>`;
  if (_shopCardHtmlCache.size >= 96) _shopCardHtmlCache.clear();
  _shopCardHtmlCache.set(ck, cached);
  return cached;
}

// -- Shop Controller --
const el = (parent, tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
};
const toArr = (a) => (!a ? [] : Array.isArray(a) ? a : Array.from(a));
const allBuildsInto = (id) => {
  let out = _allBuildsIntoCache.get(id);
  if (out === undefined) {
    out = SHOP_ORDER.filter((o) => ITEMS[o] && ITEMS[o].recipe && ITEMS[o].recipe.includes(id));
    _allBuildsIntoCache.set(id, out);
  }
  return out;
};

const PRIMARY_TABS = [
  ['rec', 'shop.tab.rec'],
  ['all', 'shop.tab.all'],
  ['consumable', 'shop.tab.consumable'],
  ['basic', 'shop.tab.basic'],
  ['core', 'shop.tab.core'],
];

const STAT_FILTERS = [
  ['all', 'shop.flt.all'],
  ['ad', 'shop.flt.ad'],
  ['ap', 'shop.flt.ap'],
  ['as', 'shop.flt.as'],
  ['tank', 'shop.flt.tank'],
  ['util', 'shop.flt.util'],
  ['boots', 'shop.flt.boots'],
  ['active', 'shop.flt.active'],
];

const LOLQ_RING_R = 21;
const LOLQ_RING_CIRC = 2 * Math.PI * LOLQ_RING_R;

export function createShop({ root, source, toast = () => {}, tooltip = null }) {
  const panel = el(root, 'div', 'bsx-panel bsx-shop bsh-pop');
  panel.hidden = true;

  // Header: title + live gold + status + search box + undo + close
  const head = el(panel, 'div', 'bsx-ph');
  const title = el(head, 'div', 'bsx-pt');
  const trKey = (key, fb) => { const v = t(key); return !v || v === key ? fb : v; };
  const searchWrap = el(head, 'div', 'bsx-search-wrap');
  el(searchWrap, 'span', 'bsx-search-ico', hudIconHtml('search', 14, '#8ea3b0'));
  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.className = 'bsx-search';
  searchInput.placeholder = t('shop.searchPlaceholder');
  searchInput.autocomplete = 'off';
  searchInput.spellcheck = false;
  searchInput.setAttribute('aria-label', t('shop.searchPlaceholder'));
  searchWrap.appendChild(searchInput);
  const searchKbd = el(searchWrap, 'kbd', 'bsx-kbd', '/');
  searchKbd.title = trKey('shop.searchKeyHint', 'Press / to search');
  searchKbd.setAttribute('aria-hidden', 'true');
  const searchClr = el(searchWrap, 'button', 'bsx-search-clr', hudIconHtml('close', 11, '#8ea3b0'));
  searchClr.type = 'button';
  searchClr.title = t('shop.clearSearch');
  searchClr.hidden = true;
  const syncSearchAffordance = () => {
    const hasVal = !!searchInput.value;
    searchClr.hidden = !hasVal;
    searchKbd.hidden = hasVal;
  };

  const headActs = el(head, 'div', 'bsx-ph-acts');
  const undoBtn = el(headActs, 'button', 'bsh-btn bsx-undo', `${hudIconHtml('undo', 14, '#52e07a')}<span>${esc(t('shop.undoAction'))}</span>`);
  undoBtn.type = 'button';
  undoBtn.hidden = true;
  undoBtn.disabled = true;
  const closeBtn = el(headActs, 'button', 'bsh-btn bsx-close', `${hudIconHtml('close', 14)}<span>${esc(t('shop.close'))}</span>`);
  closeBtn.type = 'button';

  // Navigation bar: primary tabs + compact stat filters
  const navBar = el(panel, 'div', 'bsx-nav');
  const tabBar = el(navBar, 'div', 'bsx-tabs');
  const tabBtns = {};
  for (const [k, labelKey] of PRIMARY_TABS) {
    const b = el(tabBar, 'button', `bsh-btn bsx-tab${k === 'rec' ? ' on' : ''}`, esc(t(labelKey)));
    b.type = 'button';
    b.dataset.tab = k;
    tabBtns[k] = b;
  }
  const filterBar = el(navBar, 'div', 'bsx-filters');
  const filterBtns = {};
  for (const [k, labelKey] of STAT_FILTERS) {
    const b = el(filterBar, 'button', `bsh-btn bsx-flt${k === 'all' ? ' on' : ''}`, esc(t(labelKey)));
    b.type = 'button';
    b.dataset.flt = k;
    filterBtns[k] = b;
  }

  // Body: Left catalog + Right inspector (scrollable details + sticky buy/inventory dock)
  const body = el(panel, 'div', 'bsx-shop-b');
  const left = el(body, 'div', 'bsx-shop-l');
  const right = el(body, 'div', 'bsx-shop-r');
  const rScroll = el(right, 'div', 'bsx-r-scroll');
  const buildsIntoWrap = el(rScroll, 'div', 'bsx-into');
  buildsIntoWrap.hidden = true;
  const detail = el(rScroll, 'div', 'bsx-detail');
  const rFoot = el(right, 'div', 'bsx-r-foot');
  const actRow = el(rFoot, 'div', 'bsx-act');
  const invWrap = el(rFoot, 'div', 'bsx-inv');

  // LoL Item Queue progress ring (always visible when queued) + In-Base AoV Quick-Buy cards
  const qbar = el(root, 'div', 'bsx-qbar bsh-pop');
  qbar.hidden = true;

  let open = false, meRef = null, ctxRef = {}, selItem = '', selSlot = -1, treeRootId = '';
  let activeTab = 'rec', activeFilter = 'all', searchQuery = '', pinnedItem = '';
  let editBuildMode = false;
  let sig = '', leftSig = '', inspectorSig = '', actSig = '', invDockSig = '';
  let serverUndoCount = 0, disposed = false;
  let prevChamp = '', lastPointerType = 'mouse', qbarSig = '', lastQbarGold = -1;
  let lastTitleBaseSig = '', lastTitleGold = -1, titleGoldEl = null;
  let lastUndoHtml = '', lastBrowseKey = '';
  let lastPanelHoverEl = null, lastPanelHoverKey = '';
  let lastQbarHoverEl = null, lastQbarHoverKey = '';
  let lastClickKind = '', lastClickId = '', lastClickRole = '', lastClickParent = '', lastClickAt = 0, lastClickX = 0, lastClickY = 0, lastDblBuyAt = 0;
  let cachedCustomChamp = '', cachedCustomSet = null, customSetDirty = true;
  let searchCacheLang = '', searchIndex = new Map();
  const cleanup = [];
  const on = (tEl, ev, fn) => { tEl.addEventListener(ev, fn); cleanup.push(() => tEl.removeEventListener(ev, fn)); };
  const send = (type, msg) => { try { source.send(type, msg || {}); } catch (_) { /* closed */ } };

  if (source && typeof source.on === 'function') {
    const offUndo = source.on('shopUndo', (m) => {
      if (disposed) return;
      serverUndoCount = Math.max(0, Number(m?.count) || 0);
      sig = '';
      render();
    });
    if (typeof offUndo === 'function') cleanup.push(offUndo);
  }

  const inv = () => (meRef ? toArr(meRef.items) : []);
  const owns = (id) => inv().includes(id);
  const ownedCount = (id) => {
    let n = 0;
    for (const x of inv()) if (x === id) n++;
    return n;
  };
  const refund = (i) => {
    const it = ITEMS[inv()[i]];
    return it ? sellValue(it.cost, 0, 0) : 0;
  };

  const tr = (key, fallback, vars = null) => {
    const out = t(key, vars);
    if (out !== key) return out;
    if (!vars) return fallback;
    let s = fallback;
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };

  if (SaveManager && typeof SaveManager.onItemSetChange === 'function') {
    const offItemSet = SaveManager.onItemSetChange(() => {
      if (disposed) return;
      customSetDirty = true;
      sig = '';
      qbarSig = '';
      if (open) render();
      else updateQuickBar();
    });
    if (typeof offItemSet === 'function') cleanup.push(offItemSet);
  }

  function customSetOf(me) {
    const ch = me && me.champ ? me.champ : '';
    if (!ch || !SaveManager.getItemSet) return null;
    if (customSetDirty || ch !== cachedCustomChamp) {
      cachedCustomChamp = ch;
      cachedCustomSet = SaveManager.getItemSet(ch);
      customSetDirty = false;
    }
    return cachedCustomSet;
  }

  function recommended(me) {
    const d = me && CHAMPIONS[me.champ];
    return resolveBuildOrder(d?.build, customSetOf(me));
  }

  function saveCustomDraft(nextIds) {
    if (!meRef || !meRef.champ) return null;
    const saved = SaveManager.setItemSet(meRef.champ, nextIds);
    customSetDirty = true;
    sig = '';
    qbarSig = '';
    return saved;
  }

  function playUiError() {
    if (AudioManager.uiError) AudioManager.uiError();
    else AudioManager.uiClick?.();
  }

  function addItemToCustomBuild(itemId) {
    if (!meRef || !meRef.champ) return;
    const it = ITEMS[itemId];
    if (!it || it.consumable) {
      playUiError();
      toast({ icon: 'shop', text: tr('shop.customNoCons', 'Consumables cannot be added to custom builds') }, '#ff8a8a');
      return;
    }
    const cur = recommended(meRef).slice();
    if (cur.includes(itemId)) {
      AudioManager.uiClick?.();
      toast({ icon: 'check', text: tr('shop.customExists', '{item} is already in your build', { item: it.name }) }, '#8ea3b0');
      return;
    }
    // Enforce unique boots / active item group by replacing in-place cleanly.
    if (it.group === 'boots') {
      const bi = cur.findIndex((id) => ITEMS[id]?.group === 'boots');
      if (bi >= 0) {
        cur[bi] = itemId;
        saveCustomDraft(cur);
        AudioManager.uiClick?.();
        toast({ icon: 'sliders', text: tr('shop.customReplaced', 'Replaced boots slot with {item}', { item: it.name }) }, '#22d3ee');
        render();
        return;
      }
    }
    if (it.group === 'active' || it.active) {
      const ai = cur.findIndex((id) => ITEMS[id]?.group === 'active' || ITEMS[id]?.active);
      if (ai >= 0) {
        cur[ai] = itemId;
        saveCustomDraft(cur);
        AudioManager.uiClick?.();
        toast({ icon: 'sliders', text: tr('shop.customReplacedAct', 'Replaced active slot with {item}', { item: it.name }) }, '#22d3ee');
        render();
        return;
      }
    }
    if (cur.length >= MAX_ITEM_SET_SLOTS) {
      playUiError();
      toast({ icon: 'warn', text: tr('shop.customFull', 'Custom build full (6/6) - remove a slot first') }, '#ff8a8a');
      return;
    }
    cur.push(itemId);
    saveCustomDraft(cur);
    AudioManager.uiClick?.();
    toast({ icon: 'check', text: tr('shop.customAdded', 'Added {item} to custom build', { item: it.name }) }, '#52e07a');
    render();
  }

  function removeItemFromCustomBuild(index) {
    if (!meRef || !meRef.champ) return;
    const cur = recommended(meRef).slice();
    if (index < 0 || index >= cur.length) return;
    cur.splice(index, 1);
    if (!cur.length) {
      SaveManager.resetItemSet(meRef.champ);
      customSetDirty = true;
      toast({ icon: 'undo', text: tr('shop.customRestored', 'Custom build empty - restored default') }, '#f0d58a');
    } else {
      saveCustomDraft(cur);
    }
    AudioManager.uiClick?.();
    sig = '';
    qbarSig = '';
    render();
  }

  function moveItemInCustomBuild(index, delta) {
    if (!meRef || !meRef.champ) return;
    const cur = recommended(meRef).slice();
    const target = index + delta;
    if (index < 0 || index >= cur.length || target < 0 || target >= cur.length) return;
    const tmp = cur[index];
    cur[index] = cur[target];
    cur[target] = tmp;
    saveCustomDraft(cur);
    AudioManager.uiClick?.();
    render();
  }

  function resetCustomBuild() {
    if (!meRef || !meRef.champ) return;
    const def = CHAMPIONS[meRef.champ];
    SaveManager.resetItemSet(meRef.champ);
    customSetDirty = true;
    AudioManager.uiClick?.();
    toast({ icon: 'undo', text: tr('shop.customResetToast', 'Restored default build for {champ}', { champ: def ? def.name : meRef.champ }) }, '#f0d58a');
    sig = '';
    qbarSig = '';
    render();
  }

  function renderCustomBuildEditorHtml(rec, hasCustom) {
    if (!editBuildMode) return '';
    const slotsHtml = Array.from({ length: MAX_ITEM_SET_SLOTS }, (_, i) => {
      const id = rec[i] || '';
      const it = id ? ITEMS[id] : null;
      if (!it) {
        return `<div class="bsx-cset-slot empty"><span>+ SLOT ${i + 1}</span></div>`;
      }
      return `<div class="bsx-cset-slot filled" data-pick="${id}" title="${esc(it.name)}">`
        + `<span class="bsx-cset-idx">${i + 1}</span>`
        + `<span class="bsx-cset-ico">${itemIconHtml(id, 30)}</span>`
        + `<span class="bsx-cset-nm">${esc(it.name)}</span>`
        + `<div class="bsx-cset-ctl">`
        + `<button type="button" class="bsx-cset-mv" data-act="csetMove" data-idx="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} title="Move left">${hudIconHtml('chevLeft', 11)}</button>`
        + `<button type="button" class="bsx-cset-mv" data-act="csetMove" data-idx="${i}" data-dir="1" ${i >= rec.length - 1 ? 'disabled' : ''} title="Move right">${hudIconHtml('chevRight', 11)}</button>`
        + `<button type="button" class="bsx-cset-rm" data-act="csetRemove" data-idx="${i}" title="Remove">${hudIconHtml('close', 10, '#ff8a8a')}</button>`
        + `</div></div>`;
    }).join('');
    return `<div class="bsx-cset-editor">`
      + `<div class="bsx-cset-ehd">`
      + `<span>${hudIconHtml('sliders', 13, '#0ac8b9')}<b>${esc(tr('shop.customEditorTitle', 'CUSTOM BUILD PATH'))}</b> <small>${rec.length}/${MAX_ITEM_SET_SLOTS} · ${esc(tr('shop.customEditorHint', 'Click any item + ADD TO BUILD; drives Recommended & Quick-Buy'))}</small></span>`
      + `<div class="bsx-cset-eacts">`
      + `<button type="button" class="bsh-btn bsx-cset-rst" data-act="resetItemSet" ${hasCustom ? '' : 'disabled'}>${hudIconHtml('undo', 11)}<span>${esc(tr('shop.resetDefault', 'RESET DEFAULT'))}</span></button>`
      + `<button type="button" class="bsh-btn bsx-cset-done" data-act="toggleBuildEdit">${hudIconHtml('check', 11, '#52e07a')}<span>${esc(tr('shop.customDone', 'DONE'))}</span></button>`
      + `</div></div>`
      + `<div class="bsx-cset-slots">${slotsHtml}</div>`
      + `</div>`;
  }

  function ensureSearchIndex() {
    const lang = getLang();
    if (lang === searchCacheLang && searchIndex.size > 0) return;
    searchCacheLang = lang;
    searchIndex = new Map();
    for (const id of SHOP_ORDER) {
      const it = ITEMS[id];
      if (!it) continue;
      const parts = [
        id,
        it.name || '',
        it.tier || '',
        it.group || '',
        it.desc || '',
        it.passive?.id || '',
        it.passive?.desc || '',
        tText(`item.${id}`, ''),
        it.passive ? tText(`item.passive.${id}`, '') : '',
      ];
      if (it.active) parts.push('active', t('shop.flt.active'));
      if (it.stats) {
        for (const k of Object.keys(it.stats)) {
          parts.push(STAT_SEARCH_TERMS[k] || k);
          if (SHOP_STAT_META[k]) parts.push(t(SHOP_STAT_META[k][0]));
        }
      }
      if (COUNTER_TAG[id]) parts.push(t(COUNTER_TAG[id][0]));
      searchIndex.set(id, parts.join(' ').toLowerCase());
    }
  }

  function matchesSearch(id, q) {
    if (!q) return true;
    ensureSearchIndex();
    const hay = searchIndex.get(id) || '';
    const tokens = q.split(/\s+/).filter(Boolean);
    for (const tok of tokens) {
      if (!hay.includes(tok)) return false;
    }
    return true;
  }

  function syncStaticLabels() {
    searchInput.placeholder = t('shop.searchPlaceholder');
    searchInput.setAttribute('aria-label', t('shop.searchPlaceholder'));
    searchKbd.title = trKey('shop.searchKeyHint', 'Press / to search');
    searchClr.title = t('shop.clearSearch');
    closeBtn.innerHTML = `${hudIconHtml('close', 14)}<span>${esc(t('shop.close'))}</span>`;
    if (undoBtn.hidden) {
      undoBtn.innerHTML = `${hudIconHtml('undo', 14, '#52e07a')}<span>${esc(t('shop.undoAction'))}</span>`;
    }
    for (const [k, labelKey] of PRIMARY_TABS) {
      if (tabBtns[k]) tabBtns[k].textContent = t(labelKey);
    }
    for (const [k, labelKey] of STAT_FILTERS) {
      if (filterBtns[k]) filterBtns[k].textContent = t(labelKey);
    }
  }

  function syncNavButtons() {
    for (const k in tabBtns) tabBtns[k].classList.toggle('on', k === activeTab);
    for (const k in filterBtns) filterBtns[k].classList.toggle('on', k === activeFilter);
  }

  function syncChampItems(me) {
    if (!me) {
      prevChamp = '';
      serverUndoCount = 0;
      return;
    }
    if (prevChamp && me.champ && me.champ !== prevChamp) {
      pinnedItem = '';
      selItem = '';
      selSlot = -1;
      editBuildMode = false;
      serverUndoCount = 0;
    }
    prevChamp = me.champ || '';
    const cur = toArr(me.items);
    if (pinnedItem && cur.includes(pinnedItem) && !ITEMS[pinnedItem]?.consumable) {
      pinnedItem = '';
    }
  }

  function playBuySfx() {
    if (AudioManager.shopBuy) AudioManager.shopBuy();
    else AudioManager.reward?.();
  }

  function smartBuy(targetId, opts = null) {
    const target = ITEMS[targetId];
    if (!target) return;
    const items = inv();
    const gold = meRef ? meRef.gold | 0 : 0;
    const canShop = !!ctxRef.canShop;
    const sbp = smartBuyPlan(items, gold, targetId);
    const blocker = buyBlocker(items, targetId);
    const groupBlocked = !!(blocker && blocker.startsWith('already own'));
    const canQueue = !target.consumable && !owns(targetId) && !groupBlocked;

    // Case 1: In base & full item affordable/combinable
    if (canShop && sbp.mode === 'full') {
      playBuySfx();
      send('buy', target.consumable ? { item: targetId } : { item: targetId, smart: true });
      if (pinnedItem && pinnedItem === targetId) pinnedItem = '';
      if (opts && opts.showFullToast) {
        toast({ icon: 'shop', text: t('shop.boughtItem', { item: target.name, cost: sbp.cost }) }, '#52e07a');
      }
      sig = '';
      qbarSig = '';
      if (!open) updateQuickBar();
      return;
    }

    // Case 2: In base & 1+ missing components affordable -> atomic multi-part buy + auto-queue Core target
    if (canShop && sbp.mode === 'component' && Array.isArray(sbp.buyIds) && sbp.buyIds.length > 0) {
      const partNames = sbp.buyIds.map((cid) => ITEMS[cid]?.name || cid).join(' + ');
      playBuySfx();
      send('buy', { item: targetId, smart: true });
      if (!target.consumable && target.tier === 'core' && !owns(targetId)) {
        pinnedItem = targetId;
      }
      toast({ icon: 'shop', text: t('shop.boughtPart', { part: partNames, cost: sbp.cost, target: target.name }) }, '#22d3ee');
      sig = '';
      qbarSig = '';
      if (!open) updateQuickBar();
      return;
    }

    // Case 4: Permanently blocked (already own boots/active, or inventory full with 0 buyable paths)
    if (groupBlocked || sbp.mode === 'blocked') {
      playUiError();
      toast({ icon: 'shop', text: localizeBlocker(sbp.reason || blocker) }, '#ff8a8a');
      return;
    }

    // Case 3: Away from base OR need_gold (0 components affordable) -> LoL Patch 14.19 auto-queue
    if (!canShop || sbp.mode === 'need_gold') {
      if (canQueue && pinnedItem !== targetId) {
        pinnedItem = targetId;
        AudioManager.uiClick?.();
        toast({ icon: 'pinFilled', text: t('shop.queuedToast', { item: target.name }) }, '#f0d58a');
        sig = '';
        qbarSig = '';
        if (!open) updateQuickBar();
        return;
      }
      AudioManager.uiClick?.();
      if (!canShop) {
        toast({ icon: 'shop', text: t('shop.returnShop') }, '#f0d58a');
      } else if (sbp.nextComponentId && ITEMS[sbp.nextComponentId] && sbp.nextComponentCost > gold) {
        const partShort = sbp.nextComponentCost - gold;
        toast({ icon: 'shop', text: t('shop.needPartToast', { partGold: partShort, part: ITEMS[sbp.nextComponentId].name, fullGold: sbp.goldShort }) }, '#f0d58a');
      } else {
        const short = Number.isFinite(sbp.goldShort) ? sbp.goldShort : Math.max(1, (sbp.fullCost || target.cost) - gold);
        toast({ icon: 'shop', text: t('shop.needShort', { gold: short }) }, '#f0d58a');
      }
      return;
    }

    playUiError();
    toast({ icon: 'shop', text: localizeBlocker(sbp.reason || blocker) }, '#ff8a8a');
  }

  function buyTreeComponent(cid, parentId) {
    const comp = ITEMS[cid];
    if (!comp) return;
    const items = inv();
    const gold = meRef ? meRef.gold | 0 : 0;
    const why = buyBlocker(items, cid);
    if (ctxRef.canShop && !why && gold >= comp.cost) {
      playBuySfx();
      send('buy', { item: cid });
      if (parentId && parentId !== cid && ITEMS[parentId]) {
        toast({ icon: 'shop', text: t('shop.boughtPart', { part: comp.name, cost: comp.cost, target: ITEMS[parentId].name }) }, '#22d3ee');
      } else {
        toast({ icon: 'shop', text: t('shop.boughtItem', { item: comp.name, cost: comp.cost }) }, '#52e07a');
      }
      selItem = parentId || cid;
      selSlot = -1;
      sig = '';
      qbarSig = '';
      return;
    }
    selItem = cid;
    selSlot = -1;
    smartBuy(cid);
  }

  function quickBuyExact(buyId, targetId) {
    const it = ITEMS[buyId];
    if (!it) return;
    if (!ctxRef.canShop) {
      playUiError();
      toast({ icon: 'shop', text: t('shop.returnShop') }, '#ff8a8a');
      return;
    }
    const items = inv();
    const gold = meRef ? meRef.gold | 0 : 0;
    const plan = recipePlan(items, buyId);
    const cost = it.consumable ? it.cost : plan.cost;
    const why = buyBlocker(items, buyId);
    if (why || gold < cost) {
      playUiError();
      const msg = why ? localizeBlocker(why) : t('shop.needShort', { gold: cost - gold });
      toast({ icon: 'shop', text: msg }, '#ff8a8a');
      return;
    }
    playBuySfx();
    send('buy', { item: buyId });
    if (targetId && targetId !== buyId && ITEMS[targetId]) {
      toast({ icon: 'shop', text: t('shop.boughtPart', { part: it.name, cost, target: ITEMS[targetId].name }) }, '#22d3ee');
    } else {
      toast({ icon: 'shop', text: t('shop.boughtItem', { item: it.name, cost }) }, '#52e07a');
    }
    if (pinnedItem && pinnedItem === buyId) pinnedItem = '';
    sig = '';
    qbarSig = '';
    updateQuickBar();
  }

  function sell(slot) {
    if (!ctxRef.canShop) {
      playUiError();
      toast({ icon: 'shop', text: t('shop.returnSell') }, '#ff8a8a');
      return;
    }
    if (!inv()[slot]) return;
    if (AudioManager.shopSell) AudioManager.shopSell();
    else AudioManager.uiClick?.();
    send('sell', { slot });
    selSlot = -1;
    sig = '';
    qbarSig = '';
  }

  function undoAction() {
    if (!ctxRef.canShop || serverUndoCount <= 0) return;
    if (AudioManager.shopSell) AudioManager.shopSell();
    else AudioManager.uiClick?.();
    send('undo', {});
    toast({ icon: 'undo', text: t('shop.undoDone') }, '#52e07a');
    selSlot = -1;
    sig = '';
    qbarSig = '';
  }

  function togglePin(id) {
    if (!id || !ITEMS[id] || ITEMS[id].consumable) return;
    AudioManager.uiClick?.();
    if (pinnedItem === id) {
      pinnedItem = '';
      toast({ icon: 'pin', text: t('shop.unqueueToast', { item: ITEMS[id].name }) }, '#8ea3b0');
    } else {
      pinnedItem = id;
      toast({ icon: 'pinFilled', text: t('shop.queuedToast', { item: ITEMS[id].name }) }, '#f0d58a');
    }
    sig = '';
    qbarSig = '';
    if (open) render();
    else updateQuickBar();
  }

  // Search input keyboard isolation (typing never leaks to game skill hotkeys Q/W/E/R/P)
  on(searchInput, 'keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (searchInput.value) {
        searchInput.value = '';
        searchQuery = '';
        syncSearchAffordance();
        sig = '';
        render();
      } else {
        searchInput.blur();
        close();
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const firstCard = panel.querySelector('.bsx-it[data-v]');
      const firstId = firstCard?.dataset?.v;
      if (firstId && ITEMS[firstId]) {
        selItem = firstId;
        selSlot = -1;
        AudioManager.uiClick?.();
        sig = '';
        render();
        const highlighted = panel.querySelector(`.bsx-it[data-v="${firstId}"]`);
        highlighted?.scrollIntoView?.({ block: 'nearest' });
      }
      searchInput.blur();
    }
  });
  on(searchInput, 'keyup', (e) => e.stopPropagation());
  on(searchInput, 'keypress', (e) => e.stopPropagation());
  on(searchInput, 'input', () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    syncSearchAffordance();
    sig = '';
    render();
  });
  on(searchClr, 'click', (e) => {
    e.stopPropagation();
    searchInput.value = '';
    searchQuery = '';
    syncSearchAffordance();
    searchInput.focus();
    sig = '';
    render();
  });

  // Capture-phase shop shortcuts while open: `/` focuses search, `Esc` clears search before closing
  const onShopKey = (e) => {
    if (!open || disposed) return;
    const active = document.activeElement;
    const inInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !inInput) {
      e.preventDefault();
      e.stopImmediatePropagation();
      searchInput.focus();
      searchInput.select();
      return;
    }
    if (e.key === 'Escape' && !inInput) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (searchQuery || searchInput.value) {
        searchInput.value = '';
        searchQuery = '';
        syncSearchAffordance();
        sig = '';
        render();
      } else {
        close();
      }
    }
  };
  window.addEventListener('keydown', onShopKey, true);
  cleanup.push(() => window.removeEventListener('keydown', onShopKey, true));

  // Panel pointer/click/double-click/right-click handlers
  on(panel, 'pointerdown', (e) => {
    e.stopPropagation();
    lastPointerType = e.pointerType || 'mouse';
  });
  on(panel, 'click', (e) => {
    // Catch rapid second click at the same coordinates even if Click #1 shifted Builds-Into / Build-Tree layout.
    if (lastClickAt && (lastClickKind === 'pick' || lastClickKind === 'tree')) {
      const now = performance.now();
      const pt = e.pointerType || lastPointerType;
      const touch = pt === 'touch' || pt === 'pen';
      if (!touch && (now - lastClickAt) <= 420 && Math.hypot((e.clientX || 0) - lastClickX, (e.clientY || 0) - lastClickY) <= 22) {
        if (!e.target.closest('[data-act="smartbuy"], [data-act="pin"], [data-act="unpin"], [data-tab], [data-flt]')) {
          const buyKind = lastClickKind, buyId = lastClickId, buyRole = lastClickRole, buyParent = lastClickParent;
          lastClickKind = ''; lastClickId = ''; lastClickRole = ''; lastClickParent = ''; lastClickAt = 0;
          lastDblBuyAt = now;
          if (buyId && ITEMS[buyId]) {
            if (buyKind === 'tree' && buyRole === 'child') buyTreeComponent(buyId, buyParent);
            else { selItem = buyId; selSlot = -1; treeRootId = ''; smartBuy(buyId); }
            render();
            return;
          }
        }
      }
    }
    const tabEl = e.target.closest('[data-tab]');
    if (tabEl) {
      const nextTab = tabEl.dataset.tab;
      if (nextTab && (nextTab !== activeTab || (nextTab === 'rec' && activeFilter !== 'all'))) {
        activeTab = nextTab;
        if (nextTab === 'rec') activeFilter = 'all';
        syncNavButtons();
        AudioManager.uiClick?.();
        sig = '';
        render();
      }
      return;
    }
    const fltEl = e.target.closest('[data-flt]');
    if (fltEl) {
      const nextFlt = fltEl.dataset.flt;
      if (nextFlt) {
        activeFilter = nextFlt === activeFilter && nextFlt !== 'all' ? 'all' : nextFlt;
        if (activeFilter !== 'all' && activeTab === 'rec') activeTab = 'all';
        syncNavButtons();
        AudioManager.uiClick?.();
        sig = '';
        render();
      }
      return;
    }
    const csetToggle = e.target.closest('[data-act="toggleBuildEdit"]');
    if (csetToggle) {
      e.stopPropagation();
      editBuildMode = !editBuildMode;
      AudioManager.uiClick?.();
      sig = '';
      render();
      return;
    }
    const csetReset = e.target.closest('[data-act="resetItemSet"]');
    if (csetReset && !csetReset.disabled) {
      e.stopPropagation();
      resetCustomBuild();
      return;
    }
    const csetAdd = e.target.closest('[data-act="csetAdd"]');
    if (csetAdd) {
      e.stopPropagation();
      addItemToCustomBuild(csetAdd.dataset.v);
      return;
    }
    const csetRm = e.target.closest('[data-act="csetRemove"]');
    if (csetRm) {
      e.stopPropagation();
      removeItemFromCustomBuild(Number(csetRm.dataset.idx));
      return;
    }
    const csetMv = e.target.closest('[data-act="csetMove"]');
    if (csetMv && !csetMv.disabled) {
      e.stopPropagation();
      moveItemInCustomBuild(Number(csetMv.dataset.idx), Number(csetMv.dataset.dir));
      return;
    }
    const qadd = e.target.closest('[data-act="smartbuy"]');
    if (qadd) {
      e.stopPropagation();
      const v = qadd.dataset.v;
      if (v && ITEMS[v]) {
        selItem = v;
        selSlot = -1;
        smartBuy(v);
        render();
      }
      return;
    }
    const pinBtn = e.target.closest('[data-act="pin"]');
    if (pinBtn) {
      e.stopPropagation();
      togglePin(pinBtn.dataset.v);
      return;
    }
    const unpinBtn = e.target.closest('[data-act="unpin"]');
    if (unpinBtn) {
      e.stopPropagation();
      if (pinnedItem) togglePin(pinnedItem);
      return;
    }
    const resetBtn = e.target.closest('[data-act="resetFilter"]');
    if (resetBtn) {
      searchInput.value = '';
      searchQuery = '';
      syncSearchAffordance();
      activeFilter = 'all';
      activeTab = 'all';
      syncNavButtons();
      AudioManager.uiClick?.();
      sig = '';
      render();
      return;
    }
    const treeNode = e.target.closest('[data-tree]');
    if (treeNode) {
      const tid = treeNode.dataset.tree;
      if (tid && ITEMS[tid]) {
        const pt = e.pointerType || lastPointerType;
        const touch = pt === 'touch' || pt === 'pen';
        const now = performance.now();
        const role = treeNode.dataset.treeRole || '';
        const parentId = treeNode.dataset.treeParent || '';
        const already = selItem === tid && selSlot < 0;
        if (touch && already) {
          lastClickKind = ''; lastClickId = ''; lastClickRole = ''; lastClickParent = ''; lastClickAt = 0;
          lastDblBuyAt = now;
          if (role === 'child') buyTreeComponent(tid, parentId);
          else smartBuy(tid);
        } else {
          lastClickKind = 'tree';
          lastClickId = tid;
          lastClickRole = role;
          lastClickParent = parentId;
          lastClickAt = now;
          lastClickX = e.clientX || 0;
          lastClickY = e.clientY || 0;
          treeRootId = role === 'child' ? (parentId || treeRootId) : '';
          selItem = tid;
          selSlot = -1;
          AudioManager.uiClick?.();
        }
        render();
      }
      return;
    }
    const pickNode = e.target.closest('[data-pick]');
    if (pickNode) {
      const pid = pickNode.dataset.pick;
      if (pid && ITEMS[pid]) {
        const pt = e.pointerType || lastPointerType;
        const touch = pt === 'touch' || pt === 'pen';
        const now = performance.now();
        const already = selItem === pid && selSlot < 0;
        selItem = pid;
        selSlot = -1;
        treeRootId = '';
        if (touch && already) {
          lastClickKind = ''; lastClickId = ''; lastClickRole = ''; lastClickParent = ''; lastClickAt = 0;
          lastDblBuyAt = now;
          smartBuy(pid);
        } else {
          lastClickKind = 'pick';
          lastClickId = pid;
          lastClickRole = '';
          lastClickParent = '';
          lastClickAt = now;
          lastClickX = e.clientX || 0;
          lastClickY = e.clientY || 0;
          AudioManager.uiClick?.();
        }
        render();
      }
      return;
    }
    const tgt = e.target.closest('[data-act]');
    if (!tgt) return;
    const act = tgt.dataset.act, v = tgt.dataset.v;
    const pt = e.pointerType || lastPointerType;
    const touch = pt === 'touch' || pt === 'pen';
    if (act === 'close') { AudioManager.uiClick?.(); close(); return; }
    if (act === 'item') {
      const now = performance.now();
      const already = selItem === v && selSlot < 0;
      const rapidDbl = !touch && lastClickKind === 'item' && lastClickId === v && (now - lastClickAt) <= 420;
      selItem = v;
      selSlot = -1;
      treeRootId = '';
      if ((touch && already) || rapidDbl) {
        lastClickKind = ''; lastClickId = ''; lastClickRole = ''; lastClickParent = ''; lastClickAt = 0;
        lastDblBuyAt = now;
        smartBuy(v);
      } else {
        lastClickKind = 'item';
        lastClickId = v;
        lastClickRole = '';
        lastClickParent = '';
        lastClickAt = now;
        lastClickX = e.clientX || 0;
        lastClickY = e.clientY || 0;
        AudioManager.uiClick?.();
      }
      render();
    } else if (act === 'slot') {
      AudioManager.uiClick?.();
      const idx = Number(v);
      selSlot = selSlot === idx ? -1 : idx;
      treeRootId = '';
      render();
    } else if (act === 'sell') {
      sell(Number(v));
      render();
    } else if (act === 'undo') {
      undoAction();
      render();
    }
  });

  on(panel, 'keydown', (e) => {
    if (e.target === searchInput) return;
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.bsx-it[data-v]');
      if (card) {
        e.preventDefault();
        const v = card.dataset.v;
        if (selItem === v && selSlot < 0) smartBuy(v);
        else { selItem = v; selSlot = -1; AudioManager.uiClick?.(); }
        render();
      }
    }
  });

  on(panel, 'dblclick', (e) => {
    if (lastPointerType === 'touch' || lastPointerType === 'pen') return;
    if (performance.now() - lastDblBuyAt < 450) return;
    if (e.target.closest('[data-act="smartbuy"], [data-act="pin"], [data-act="unpin"]')) return;
    const tgt = e.target.closest('[data-act="item"], [data-tree], [data-pick]');
    if (!tgt) return;
    const id = tgt.dataset.tree || tgt.dataset.pick || tgt.dataset.v;
    if (!id || !ITEMS[id]) return;
    lastDblBuyAt = performance.now();
    lastClickKind = '';
    lastClickId = '';
    lastClickAt = 0;
    if (tgt.dataset.treeRole === 'child') {
      buyTreeComponent(id, tgt.dataset.treeParent || '');
    } else {
      selItem = id;
      selSlot = -1;
      smartBuy(id);
    }
    render();
  });

  on(panel, 'contextmenu', (e) => {
    if (e.target === searchInput) return;
    e.preventDefault();
    const slotEl = e.target.closest('[data-act="slot"]');
    if (slotEl) {
      sell(Number(slotEl.dataset.v));
      render();
      return;
    }
    const itemEl = e.target.closest('[data-act="item"], [data-tree], [data-pick]');
    if (itemEl) {
      const id = itemEl.dataset.tree || itemEl.dataset.pick || itemEl.dataset.v;
      if (id && ITEMS[id]) {
        if (itemEl.dataset.treeRole === 'child') {
          buyTreeComponent(id, itemEl.dataset.treeParent || '');
        } else {
          selItem = id;
          selSlot = -1;
          smartBuy(id);
        }
        render();
      }
    }
  });

  on(panel, 'pointerover', (e) => {
    if (!tooltip || e.pointerType !== 'mouse') return;
    const tgt = e.target.closest('[data-act="item"], [data-tree], [data-pick], [data-act="slot"]');
    if (!tgt) {
      if (lastPanelHoverEl) { lastPanelHoverEl = null; lastPanelHoverKey = ''; tooltip.hide(); }
      return;
    }
    const items = inv();
    const id = tgt.dataset.tree || tgt.dataset.pick || (tgt.dataset.act === 'slot' ? items[Number(tgt.dataset.v)] : tgt.dataset.v);
    if (id && ITEMS[id]) {
      const gold = meRef ? meRef.gold | 0 : 0;
      const it = ITEMS[id];
      const cost = it.consumable ? it.cost : recipePlan(items, id).cost;
      const shortG = gold > 0 && gold < cost ? (cost - gold) : 0;
      const hKey = `${id}|${items.join(',')}|${shortG}`;
      if (tgt === lastPanelHoverEl && hKey === lastPanelHoverKey) return;
      lastPanelHoverEl = tgt;
      lastPanelHoverKey = hKey;
      tooltip.show(shopItemCardHtml(id, items, gold), tgt);
    } else if (lastPanelHoverEl) {
      lastPanelHoverEl = null;
      lastPanelHoverKey = '';
      tooltip.hide();
    }
  });
  on(panel, 'pointerleave', () => {
    lastPanelHoverEl = null;
    lastPanelHoverKey = '';
    if (tooltip) tooltip.hide();
  });

  // LoL Item Queue progress ring + In-Base AoV Quick-Buy Bar events
  on(qbar, 'pointerdown', (e) => e.stopPropagation());
  on(qbar, 'click', (e) => {
    e.stopPropagation();
    const lolq = e.target.closest('[data-qact="lolq"]');
    if (lolq) {
      AudioManager.uiClick?.();
      const qid = lolq.dataset.qitem || pinnedItem;
      if (qid && ITEMS[qid]) selItem = qid;
      selSlot = -1;
      openIt();
      return;
    }
    const openBtn = e.target.closest('[data-qact="open"]');
    if (openBtn) { AudioManager.uiClick?.(); openIt(); return; }
    const card = e.target.closest('[data-qbuy]');
    if (card) {
      if (card.dataset.qsmart === '1' && card.dataset.qtarget) {
        smartBuy(card.dataset.qtarget, { showFullToast: true });
      } else {
        quickBuyExact(card.dataset.qbuy, card.dataset.qtarget || '');
      }
    }
  });
  on(qbar, 'contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const lolq = e.target.closest('[data-qact="lolq"]');
    if (lolq && pinnedItem && ITEMS[pinnedItem]) {
      const name = ITEMS[pinnedItem].name;
      pinnedItem = '';
      AudioManager.uiClick?.();
      toast({ icon: 'pin', text: t('shop.unqueueToast', { item: name }) }, '#8ea3b0');
      if (tooltip) tooltip.hide();
      sig = '';
      qbarSig = '';
      updateQuickBar();
    }
  });
  on(qbar, 'pointerover', (e) => {
    if (!tooltip || e.pointerType !== 'mouse') return;
    const lolq = e.target.closest('[data-qact="lolq"]');
    if (lolq) {
      const qid = lolq.dataset.qitem || pinnedItem;
      if (qid && ITEMS[qid]) {
        const items = inv();
        const gold = meRef ? meRef.gold | 0 : 0;
        const cost = ITEMS[qid].consumable ? ITEMS[qid].cost : recipePlan(items, qid).cost;
        const shortG = gold > 0 && gold < cost ? (cost - gold) : 0;
        const hKey = `q|${qid}|${items.join(',')}|${shortG}`;
        if (lolq === lastQbarHoverEl && hKey === lastQbarHoverKey) return;
        lastQbarHoverEl = lolq;
        lastQbarHoverKey = hKey;
        tooltip.show(shopItemCardHtml(qid, items, gold), lolq, { above: true });
      }
      return;
    }
    const card = e.target.closest('[data-qbuy]');
    if (!card) {
      if (lastQbarHoverEl) { lastQbarHoverEl = null; lastQbarHoverKey = ''; tooltip.hide(); }
      return;
    }
    const id = card.dataset.qtip || card.dataset.qbuy;
    if (id && ITEMS[id]) {
      const items = inv();
      const gold = meRef ? meRef.gold | 0 : 0;
      const cost = ITEMS[id].consumable ? ITEMS[id].cost : recipePlan(items, id).cost;
      const shortG = gold > 0 && gold < cost ? (cost - gold) : 0;
      const hKey = `c|${id}|${items.join(',')}|${shortG}`;
      if (card === lastQbarHoverEl && hKey === lastQbarHoverKey) return;
      lastQbarHoverEl = card;
      lastQbarHoverKey = hKey;
      tooltip.show(shopItemCardHtml(id, items, gold), card, { above: true });
    }
  });
  on(qbar, 'pointerleave', () => {
    lastQbarHoverEl = null;
    lastQbarHoverKey = '';
    if (tooltip) tooltip.hide();
  });

  cleanup.push(onLangChange(() => {
    searchCacheLang = '';
    _shopCardHtmlCache.clear();
    sig = '';
    qbarSig = '';
    lastTitleBaseSig = '';
    lastTitleGold = -1;
    titleGoldEl = null;
    lastUndoHtml = '';
    syncStaticLabels();
    if (open) render();
    else updateQuickBar();
  }));
  closeBtn.onclick = () => { AudioManager.uiClick?.(); close(); };
  undoBtn.onclick = () => { undoAction(); render(); };

  // Build up to 2 instant-buy candidates for the In-Base AoV Quick-Buy Bar
  function computeQuickCards() {
    const items = inv();
    const gold = meRef ? meRef.gold | 0 : 0;
    const cards = [];
    const usedTargets = new Set();
    const usedSig = new Set();

    const tryTarget = (targetId, isPinned) => {
      if (!targetId || !ITEMS[targetId] || cards.length >= 2 || usedTargets.has(targetId)) return;
      if (!ITEMS[targetId].consumable && owns(targetId)) return;
      const sbp = smartBuyPlan(items, gold, targetId);
      const buyIds = Array.isArray(sbp.buyIds) && sbp.buyIds.length ? sbp.buyIds : (sbp.buyId ? [sbp.buyId] : []);
      if ((sbp.mode === 'full' || sbp.mode === 'component') && buyIds.length > 0) {
        const bKey = sbp.mode === 'full' ? `full:${targetId}` : `part:${buyIds.join('+')}`;
        if (usedSig.has(bKey)) return;
        cards.push({
          buyId: buyIds[0],
          buyIds,
          cost: sbp.cost,
          targetId,
          mode: sbp.mode,
          isPinned,
          useSmart: !ITEMS[targetId].consumable,
        });
        usedTargets.add(targetId);
        usedSig.add(bKey);
      }
    };

    if (pinnedItem && ITEMS[pinnedItem] && !owns(pinnedItem)) {
      tryTarget(pinnedItem, true);
    }

    const rec = recommended(meRef);
    for (const id of rec) {
      if (cards.length >= 2) break;
      if (id === pinnedItem) continue;
      if (owns(id) || buyBlocker(items, id)) continue;
      tryTarget(id, false);
    }

    // Fallback: boots upgrade if owning basic sneakers and none added yet
    if (cards.length < 2 && owns('sneakers')) {
      for (const bid of ['jetpack', 'smartwatch', 'slippers']) {
        if (cards.length >= 2) break;
        if (rec.includes(bid)) tryTarget(bid, false);
      }
    }

    // Fallback: Coffee snack when injured and no 2nd candidate
    const coffee = ITEMS.coffee;
    if (cards.length < 2 && coffee && meRef && (meRef.maxHp || 0) > 0 && meRef.hp < meRef.maxHp * 0.85 && gold >= coffee.cost && !usedTargets.has('coffee')) {
      cards.push({ buyId: 'coffee', buyIds: ['coffee'], cost: coffee.cost, targetId: 'coffee', mode: 'full', isPinned: false, useSmart: false });
      usedTargets.add('coffee');
    }

    return cards;
  }

  function updateQuickBar() {
    const isSpec = !!(source && source.isSpectator);
    if (open || !meRef || meRef.dead || isSpec) {
      if (!qbar.hidden) {
        qbar.hidden = true;
        qbar.innerHTML = '';
        qbar.classList.remove('lolq-only');
        qbarSig = '';
        lastQbarGold = -1;
        lastQbarHoverEl = null;
        lastQbarHoverKey = '';
      }
      return;
    }

    const items = inv();
    const gold = meRef.gold | 0;
    const canShop = !!ctxRef.canShop;
    const hasQueue = !!(pinnedItem && ITEMS[pinnedItem] && !ITEMS[pinnedItem].consumable && !owns(pinnedItem));
    const cards = canShop ? computeQuickCards() : [];

    if (!hasQueue && !cards.length) {
      if (!qbar.hidden) {
        qbar.hidden = true;
        qbar.innerHTML = '';
        qbar.classList.remove('lolq-only');
        qbarSig = '';
        lastQbarGold = -1;
        lastQbarHoverEl = null;
        lastQbarHoverKey = '';
      }
      return;
    }

    let qIt = null, fullCost = 0, ready = false, shortGold = 0, dashOffset = LOLQ_RING_CIRC;
    let ownedFlags = [];
    if (hasQueue) {
      qIt = ITEMS[pinnedItem];
      const qPlan = recipePlan(items, pinnedItem);
      fullCost = qPlan.cost;
      ready = gold >= fullCost;
      shortGold = Math.max(0, fullCost - gold);
      const pct = fullCost <= 0 ? 1 : Math.max(0, Math.min(1, gold / fullCost));
      dashOffset = LOLQ_RING_CIRC * (1 - pct);
      if (qIt.recipe && qIt.recipe.length) {
        const mc = missingComponents(items, pinnedItem);
        ownedFlags = mc.ownedFlags || [];
      }
    }

    const lolqOnly = hasQueue && !cards.length;
    qbar.classList.toggle('lolq-only', lolqOnly);

    const nextSig = [
      getLang(),
      canShop ? 1 : 0,
      hasQueue ? pinnedItem : '',
      ready ? 1 : 0,
      ownedFlags.map((f) => (f ? 1 : 0)).join(''),
      cards.map((c) => `${c.targetId}:${c.buyIds.join('+')}:${c.cost}:${c.mode}:${c.isPinned ? 1 : 0}`).join(','),
    ].join('|');

    if (nextSig !== qbarSig) {
      qbarSig = nextSig;
      lastQbarGold = gold;
      let html = '';

      if (hasQueue && qIt) {
        const ownedParts = ownedFlags.filter(Boolean).length;
        const partHtml = ownedFlags.length
          ? `<span class="bsx-lolq-parts">${ownedFlags.map((f) => `<i class="bsx-lolq-pip${f ? ' on' : ''}"></i>`).join('')}<b>${ownedParts}/${ownedFlags.length}</b></span>`
          : '';
        html += `<button type="button" class="bsx-lolq${ready ? ' ready' : ''}${canShop ? ' in-base' : ''}" data-qact="lolq" data-qitem="${pinnedItem}" title="${esc(t('shop.queueHudTip', { item: qIt.name }))}">`
          + `<span class="bsx-lolq-dial">`
          + `<svg class="bsx-lolq-ring" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">`
          + `<circle class="bsx-lolq-bg" cx="24" cy="24" r="${LOLQ_RING_R}"/>`
          + `<circle class="bsx-lolq-arc" cx="24" cy="24" r="${LOLQ_RING_R}" stroke-dasharray="${LOLQ_RING_CIRC.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 24 24)"/>`
          + `</svg>`
          + `<span class="bsx-lolq-ico">${itemIconHtml(pinnedItem, 36)}</span>`
          + `</span>`
          + `<span class="bsx-lolq-meta">`
          + `<span class="bsx-lolq-cd${ready ? ' ready' : ''}">${ready ? esc(t('shop.queueReady')) : `-${shortGold}g`}</span>`
          + partHtml
          + `</span></button>`;
      }

      if (canShop && cards.length) {
        for (const c of cards) {
          const buyIt = ITEMS[c.buyId];
          const tgtIt = ITEMS[c.targetId];
          const isPart = c.mode === 'component' && tgtIt && c.targetId !== c.buyId;
          const multi = isPart && c.buyIds.length > 1;
          const icoId = multi ? c.targetId : c.buyId;
          const titleLabel = multi
            ? `${t('shop.buyParts', { n: c.buyIds.length })}: ${c.buyIds.map((cid) => ITEMS[cid]?.name || cid).join(' + ')}`
            : buyIt.name;
          html += `<button type="button" class="bsx-qcard${isPart ? ' part' : ' full'}${c.isPinned ? ' pinned' : ''}" data-qbuy="${c.buyId}" data-qtarget="${c.targetId}" data-qtip="${icoId}" data-qsmart="${c.useSmart ? '1' : '0'}" title="${esc(t('shop.quickBuyTitle', { item: titleLabel }))}">`
            + `<span class="bsx-qc-ico">${itemIconHtml(icoId, 30)}</span>`
            + `<span class="bsx-qc-meta">`
            + `<span class="bsx-qc-top"><b>${esc(titleLabel)}</b>${c.isPinned ? `<i class="bsx-qc-pin">${hudIconHtml('pinFilled', 10, '#f0d58a')}</i>` : ''}</span>`
            + `<span class="bsx-qc-sub"><em class="bsx-qc-cost">-${c.cost}g</em>${isPart ? `<span class="bsx-qc-for">${esc(t('shop.forItem', { item: tgtIt.name }))}</span>` : `<span class="bsx-qc-now">${esc(t('shop.quickBuy'))}</span>`}</span>`
            + `</span></button>`;
        }
        html += `<button type="button" class="bsh-btn bsx-qopen" data-qact="open" title="${esc(t('shop.title'))} (P)">${hudIconHtml('shop', 14, '#f0d58a')}<span>${esc(t('hud.shop'))}</span><kbd>P</kbd></button>`;
      }

      qbar.innerHTML = html;
      lastQbarHoverEl = null;
      lastQbarHoverKey = '';
    } else if (hasQueue && gold !== lastQbarGold) {
      lastQbarGold = gold;
      const arcEl = qbar.querySelector('.bsx-lolq-arc');
      if (arcEl) arcEl.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
      const cdEl = qbar.querySelector('.bsx-lolq-cd');
      if (cdEl) cdEl.textContent = ready ? t('shop.queueReady') : `-${shortGold}g`;
    }
    if (qbar.hidden) qbar.hidden = false;
  }

  function renderCardHtml(id, items, gold, canShop, recSet, counterMeta) {
    const it = ITEMS[id];
    if (!it) return '';
    const sbp = smartBuyPlan(items, gold, id);
    const plan = sbp.plan || recipePlan(items, id);
    const cost = it.consumable ? it.cost : plan.cost;
    const isRec = recSet.has(id);
    const count = ownedCount(id);
    const got = !it.consumable && count > 0 && (isRec || it.tier === 'core' || it.group === 'boots' || it.group === 'active');
    const isPinned = pinnedItem === id;
    const isSel = selItem === id && selSlot < 0;
    const canFull = canShop && sbp.mode === 'full';
    const canPart = canShop && sbp.mode === 'component';
    const isBlocked = sbp.mode === 'blocked';
    const isPoor = !canFull && !canPart && !got && gold < cost;

    let stateCls = 'idle';
    if (canFull) stateCls = 'can-full';
    else if (canPart) stateCls = 'can-part';
    else if (got) stateCls = 'is-owned';
    else if (!canShop) stateCls = 'is-away';
    else if (isBlocked) stateCls = 'is-blocked';
    else if (isPoor) stateCls = 'is-poor';

    let mc = null;
    let ownedParts = 0;
    if (it.recipe && it.recipe.length && !got) {
      mc = missingComponents(items, id);
      for (const f of mc.ownedFlags) if (f) ownedParts++;
    }

    let statusTag = '';
    if (counterMeta) {
      statusTag = `<span class="bsx-ctag" style="--cc:${counterMeta[1]}">${esc(t(counterMeta[0]))}</span>`;
    } else if (canPart) {
      statusTag = `<span class="bsx-ptag">${esc(t('shop.buyPartShort'))}</span>`;
    } else if (mc && ownedParts > 0) {
      statusTag = `<span class="bsx-prog">${ownedParts}/${mc.ownedFlags.length}</span>`;
    }

    let cornerBadge = '';
    if (got) {
      cornerBadge = `<span class="bsx-badge own">${hudIconHtml('check', 10, '#52e07a')}<span>${esc(t('shop.owned'))}</span></span>`;
    } else if (isPinned) {
      cornerBadge = `<span class="bsx-badge pin">${hudIconHtml('pinFilled', 10, '#f0d58a')}<span>${esc(t('shop.pinShort'))}</span></span>`;
    } else if (it.tier === 'basic' && count > 0) {
      cornerBadge = `<span class="bsx-badge cnt">x${count}</span>`;
    } else if (it.active) {
      cornerBadge = `<span class="bsx-badge actv">${esc(t('shop.actShort'))}</span>`;
    }

    let qadd = '';
    if (canFull || canPart) {
      const partCount = Array.isArray(sbp.buyIds) ? sbp.buyIds.length : 1;
      const qTitle = canFull
        ? `${t('shop.buy')} ${it.name} (-${sbp.cost}g)`
        : partCount > 1
          ? `${t('shop.buyParts', { n: partCount })} (-${sbp.cost}g)`
          : `${t('shop.buyPart', { item: ITEMS[sbp.buyId]?.name || sbp.buyId })} (-${sbp.cost}g)`;
      qadd = `<button type="button" class="bsx-qadd${canPart ? ' part' : ''}" data-act="smartbuy" data-v="${id}" title="${esc(qTitle)}">${hudIconHtml('plus', 11)}</button>`;
    }

    const tierCls = it.active ? 'active' : it.tier;
    return `<div class="bsx-it ${stateCls}${isSel ? ' sel' : ''}${isRec ? ' rec' : ''}${it.active ? ' actv' : ''}${isPinned ? ' pinned' : ''}" role="button" tabindex="0" data-act="item" data-v="${id}">`
      + `<span class="bsx-it-ico tier-${tierCls}">${itemIconHtml(id, 38)}</span>`
      + `<div class="bsx-it-info">`
      + `<div class="n">${esc(it.name)}</div>`
      + `<div class="bsx-it-sub">`
      + `<span class="c${isPoor ? ' poor' : ''}">${statIconHtml('gold', 11, isPoor ? '#ff8a8a' : '#f0d58a')}<span>${cost}</span>${plan.discount ? `<s>${it.cost}</s>` : ''}</span>`
      + statusTag
      + `</div></div>`
      + cornerBadge
      + qadd
      + `</div>`;
  }

  function renderCompactTileHtml(id, items, gold, canShop, recSet) {
    const it = ITEMS[id];
    if (!it) return '';
    const sbp = smartBuyPlan(items, gold, id);
    const plan = sbp.plan || recipePlan(items, id);
    const cost = it.consumable ? it.cost : plan.cost;
    const isRec = recSet.has(id);
    const count = ownedCount(id);
    const got = !it.consumable && count > 0 && (isRec || it.tier === 'core' || it.group === 'boots' || it.group === 'active');
    const isPinned = pinnedItem === id;
    const isSel = selItem === id && selSlot < 0;
    const canFull = canShop && sbp.mode === 'full';
    const canPart = canShop && sbp.mode === 'component';
    const isBlocked = sbp.mode === 'blocked';
    const isPoor = !canFull && !canPart && !got && gold < cost;

    let stateCls = 'idle';
    if (canFull) stateCls = 'can-full';
    else if (canPart) stateCls = 'can-part';
    else if (got) stateCls = 'is-owned';
    else if (isBlocked) stateCls = 'is-blocked';
    else if (!canShop) stateCls = 'is-away';
    else if (isPoor) stateCls = 'is-poor';

    let ownedParts = 0, totalParts = 0;
    if (it.recipe && it.recipe.length && !got) {
      const mc = missingComponents(items, id);
      totalParts = mc.ownedFlags.length;
      for (const f of mc.ownedFlags) if (f) ownedParts++;
    }

    let cornerR = '';
    if (got) {
      cornerR = `<span class="bsx-tbadge-c own">${hudIconHtml('check', 10, '#52e07a')}</span>`;
    } else if (isPinned) {
      cornerR = `<span class="bsx-tbadge-c pin">${hudIconHtml('pinFilled', 10, '#f0d58a')}</span>`;
    } else if (it.tier === 'basic' && count > 0) {
      cornerR = `<span class="bsx-tbadge-c cnt">x${count}</span>`;
    } else if (it.active) {
      cornerR = `<span class="bsx-tbadge-c actv">${hudIconHtml('active', 9, '#5eead4')}</span>`;
    }

    const cornerL = ownedParts > 0 && totalParts > 0
      ? `<span class="bsx-tbadge-l">${ownedParts}/${totalParts}</span>`
      : '';

    let qadd = '';
    if (canFull || canPart) {
      const partCount = Array.isArray(sbp.buyIds) ? sbp.buyIds.length : 1;
      const qTitle = canFull
        ? `${t('shop.buy')} ${it.name} (-${sbp.cost}g)`
        : partCount > 1
          ? `${t('shop.buyParts', { n: partCount })} (-${sbp.cost}g)`
          : `${t('shop.buyPart', { item: ITEMS[sbp.buyId]?.name || sbp.buyId })} (-${sbp.cost}g)`;
      qadd = `<button type="button" class="bsx-qadd compact-qadd${canPart ? ' part' : ''}" data-act="smartbuy" data-v="${id}" title="${esc(qTitle)}">${hudIconHtml('plus', 10)}</button>`;
    }

    const tierCls = it.active ? 'active' : it.tier;
    const costCol = isPoor ? '#ff8a8a' : (plan.discount > 0 ? '#5eead4' : '#f0d58a');
    return `<div class="bsx-it compact ${stateCls}${isSel ? ' sel' : ''}${isRec ? ' rec' : ''}${it.active ? ' actv' : ''}${isPinned ? ' pinned' : ''}" role="button" tabindex="0" aria-label="${esc(it.name)} (${cost}g)" data-act="item" data-v="${id}">`
      + `<span class="bsx-tile-ico tier-${tierCls}">${itemIconHtml(id, 46)}</span>`
      + `<span class="c${isPoor ? ' poor' : ''}${plan.discount > 0 ? ' disc' : ''}">${statIconHtml('gold', 10, costCol)}<span>${cost}</span></span>`
      + cornerL
      + cornerR
      + qadd
      + `</div>`;
  }

  function renderInspector(showId, items, gold, canShop) {
    if (!showId || !ITEMS[showId]) {
      buildsIntoWrap.hidden = true;
      buildsIntoWrap.innerHTML = '';
      detail.innerHTML = `<div class="bsx-empty-det">${esc(t('shop.pickHint'))}</div>`;
      return;
    }

    const it = ITEMS[showId];
    const sbp = smartBuyPlan(items, gold, showId);
    const plan = sbp.plan || recipePlan(items, showId);
    const cost = it.consumable ? it.cost : plan.cost;
    const isPinned = pinnedItem === showId;

    // 1. Builds Into strip (top of inspector)
    const into = !it.consumable && it.tier !== 'core' ? allBuildsInto(showId) : [];
    if (into.length) {
      buildsIntoWrap.hidden = false;
      buildsIntoWrap.innerHTML = `<div class="bsx-into-lb"><span>${esc(t('shop.buildsInto'))}</span><small>${esc(t('shop.treeHint'))}</small></div>`
        + `<div class="bsx-into-row">${into.map((oid) => {
          const op = smartBuyPlan(items, gold, oid);
          const cls = canShop && op.mode === 'full' ? ' ok' : (canShop && op.mode === 'component' ? ' part' : '');
          const oCost = ITEMS[oid].consumable ? ITEMS[oid].cost : (op.plan ? op.plan.cost : ITEMS[oid].cost);
          return `<button type="button" class="bsx-into-it${cls}" data-pick="${oid}" title="${esc(ITEMS[oid].name)} (${oCost}g)">${itemIconHtml(oid, 30)}<small>${oCost}</small></button>`;
        }).join('')}</div>`;
    } else {
      buildsIntoWrap.hidden = true;
      buildsIntoWrap.innerHTML = '';
    }

    // 2. Hero Card
    const tierBadge = it.tier === 'consumable'
      ? `<span class="bsx-tbadge t-cons">${esc(t('shop.tab.consumable'))}</span>`
      : it.tier === 'basic'
        ? `<span class="bsx-tbadge t-basic">${esc(t('shop.tab.basic'))}</span>`
        : `<span class="bsx-tbadge t-core">${esc(t('shop.tab.core'))}</span>`;
    const groupBadge = it.active
      ? `<span class="bsx-tbadge t-actv">${esc(t('shop.activeTag'))}</span>`
      : it.group === 'boots'
        ? `<span class="bsx-tbadge t-boots">${esc(t('shop.flt.boots'))}</span>`
        : '';
    const pinHtml = !it.consumable
      ? `<button type="button" class="bsh-btn bsx-pin${isPinned ? ' on' : ''}" data-act="pin" data-v="${showId}" title="${esc(t('shop.pinTitle'))}">${hudIconHtml(isPinned ? 'pinFilled' : 'pin', 13)}<span>${esc(isPinned ? t('shop.queued') : t('shop.queue'))}</span></button>`
      : '';
    const inCurBuild = !it.consumable && recommended(meRef).includes(showId);
    const addBuildHtml = editBuildMode && !it.consumable
      ? `<button type="button" class="bsh-btn bsx-cset-add${inCurBuild ? ' in' : ''}" data-act="csetAdd" data-v="${showId}" ${inCurBuild ? 'disabled' : ''}>${hudIconHtml(inCurBuild ? 'check' : 'plus', 12)}<span>${esc(inCurBuild ? tr('shop.inBuild', 'IN BUILD') : tr('shop.addToBuild', 'ADD TO BUILD'))}</span></button>`
      : '';
    const statsHtml = it.stats
      ? `<div class="bsx-stat-pills">${Object.entries(it.stats).map(([k, v]) => fmtStatPill(k, v)).join('')}</div>`
      : '';
    const effHtml = it.effect
      ? `<div class="bsx-eff-box cons">${hudIconHtml('active', 14, '#52e07a')}<div><b>${esc(t('shop.tier.consumable'))}:</b> ${esc(t('shop.useEffect', { heal: it.effect.heal || 0, mana: it.effect.mana || 0, sec: (it.effect.ms || 0) / 1000 }))}</div></div>`
      : '';
    const pasHtml = it.passive
      ? `<div class="bsx-eff-box${it.active ? ' actv' : ''}">${hudIconHtml(it.active ? 'active' : 'passive', 14, it.active ? '#0ac8b9' : '#f0d58a')}<div>${esc(tText(`item.passive.${showId}`, it.passive.desc))}</div></div>`
      : '';
    const desc = tText(`item.${showId}`, it.desc || '');

    let heroHtml = `<div class="bsx-hero">`
      + `<div class="bsx-hero-top">`
      + `<span class="bsx-hero-ico tier-${it.active ? 'active' : it.tier}">${itemIconHtml(showId, 52)}</span>`
      + `<div class="bsx-hero-mid">`
      + `<div class="bsx-hero-n">${esc(it.name)}</div>`
      + `<div class="bsx-hero-meta">${tierBadge}${groupBadge}<span class="bsx-hero-cost">${statIconHtml('gold', 13, '#f0d58a')}<b>${cost}</b>${plan.discount ? `<s>${it.cost}</s>` : ''}</span></div>`
      + `</div>`
      + `<div class="bsx-hero-btns">${addBuildHtml}${pinHtml}</div>`
      + `</div>`
      + statsHtml + effHtml + pasHtml
      + (desc ? `<div class="bsx-hero-desc">${esc(desc)}</div>` : '')
      + `</div>`;

    // 3. Interactive Visual Recipe Tree (stays anchored on Core parent when inspecting a child component, like LoL)
    const treeId = (it.recipe && it.recipe.length)
      ? showId
      : (treeRootId && ITEMS[treeRootId]?.recipe?.includes(showId) ? treeRootId : '');
    const treeIt = treeId ? ITEMS[treeId] : null;
    if (treeIt && treeIt.recipe && treeIt.recipe.length) {
      const treeSbp = treeId === showId ? sbp : smartBuyPlan(items, gold, treeId);
      const treePlan = treeSbp.plan || recipePlan(items, treeId);
      const treeCost = treeIt.consumable ? treeIt.cost : treePlan.cost;
      const mc = missingComponents(items, treeId);
      const compCostSum = treeIt.recipe.reduce((acc, cid) => acc + (ITEMS[cid]?.cost || 0), 0);
      const combineFee = Math.max(0, treeIt.cost - compCostSum);
      const rootReady = canShop && treeSbp.mode === 'full';
      const rootTag = rootReady
        ? t('shop.combineCost', { cost: treeSbp.cost })
        : treePlan.discount > 0
          ? t('shop.goldLeft', { cost: treeCost })
          : t('shop.combineFee', { cost: combineFee });

      const kidsHtml = treeIt.recipe.map((cid, idx) => {
        const ci = ITEMS[cid];
        if (!ci) return '';
        const owned = !!(mc && mc.ownedFlags && mc.ownedFlags[idx]);
        const compBlocked = !owned && !!buyBlocker(items, cid);
        const compReady = !owned && canShop && !compBlocked && gold >= ci.cost;
        const compPoor = !owned && !compReady && gold < ci.cost;
        const isSelChild = cid === showId && treeId !== showId;
        const nCls = owned ? 'owned' : compReady ? 'ready' : compPoor ? 'poor' : 'idle';
        const stLabel = owned
          ? `${hudIconHtml('check', 11, '#52e07a')}<span>${esc(t('shop.owned'))}</span>`
          : compReady
            ? `<span>${esc(t('shop.buy'))} ${ci.cost}g</span>`
            : `<span>${ci.cost}g</span>`;
        return `<div class="bsx-tree-branch${owned ? ' owned' : ''}">`
          + `<button type="button" class="bsx-tree-node ${nCls}${isSelChild ? ' sel' : ''}" data-tree="${cid}" data-tree-role="child" data-tree-parent="${treeId}" title="${esc(ci.name)} (${ci.cost}g) - ${esc(t('shop.treeHint'))}">`
          + `<span class="bsx-tn-ico">${itemIconHtml(cid, 34)}</span>`
          + `<span class="bsx-tn-name">${esc(ci.name)}</span>`
          + `<span class="bsx-tn-st">${stLabel}</span>`
          + `</button></div>`;
      }).join('');

      heroHtml += `<div class="bsx-tree">`
        + `<div class="bsx-tree-hd"><span>${esc(t('shop.buildTree'))}</span><small>${esc(t('shop.treeHint'))}</small></div>`
        + `<div class="bsx-tree-top">`
        + `<button type="button" class="bsx-tree-root${rootReady ? ' ready' : ''}${treeId === showId ? ' sel' : ''}" data-tree="${treeId}" data-tree-role="root" title="${esc(t('shop.smartHint'))}">`
        + `<span class="bsx-tr-ico">${itemIconHtml(treeId, 36)}</span>`
        + `<span class="bsx-tr-meta"><b>${esc(treeIt.name)}</b><small>${esc(rootTag)}</small></span>`
        + `</button></div>`
        + `<div class="bsx-tree-kids">${kidsHtml}</div>`
        + `</div>`;
    }

    detail.innerHTML = heroHtml;
  }

  function renderActionRow(showId, items, gold, canShop) {
    const pct = Math.round((SELL_REFUND_PCT || 0.75) * 100);
    if (selSlot >= 0 && items[selSlot] && ITEMS[items[selSlot]]) {
      const sit = ITEMS[items[selSlot]];
      actRow.innerHTML = `<button type="button" class="bsh-btn bsx-sellb" data-act="sell" data-v="${selSlot}">`
        + `${statIconHtml('gold', 15, '#ffe1ad')}`
        + `<span>${esc(t('shop.sell'))} ${esc(sit.name.toUpperCase())} +${refund(selSlot)}g (${pct}%)</span>`
        + `</button>`
        + `<div class="bsx-hint">${esc(t('shop.sellNowHint'))}</div>`;
      return;
    }

    if (!showId || !ITEMS[showId]) {
      actRow.innerHTML = '';
      return;
    }

    const it = ITEMS[showId];
    const sbp = smartBuyPlan(items, gold, showId);
    const blocker = buyBlocker(items, showId);
    const groupBlocked = !!(blocker && blocker.startsWith('already own'));
    const canQueue = !it.consumable && !owns(showId) && !groupBlocked && sbp.mode !== 'blocked';
    const isQueued = pinnedItem === showId;

    if (!canShop) {
      if (canQueue) {
        actRow.innerHTML = `<button type="button" class="bsh-btn bsx-buyb queue${isQueued ? ' queued' : ''}" data-act="pin" data-v="${showId}">`
          + `${hudIconHtml(isQueued ? 'pinFilled' : 'pin', 14)}`
          + `<span class="bsx-buy-lbl">${esc(isQueued ? t('shop.queued') : t('shop.queue'))}: ${esc(it.name.toUpperCase())}</span>`
          + `</button>`
          + `<div class="bsx-hint">${esc(t('shop.returnHint'))}</div>`;
        return;
      }
      actRow.innerHTML = `<button type="button" class="bsh-btn bsx-buyb off" disabled>${hudIconHtml('lock', 14)}<span>${esc(t('shop.returnBtn'))}</span></button>`
        + `<div class="bsx-hint">${esc(t('shop.returnHint'))}</div>`;
      return;
    }

    if (sbp.mode === 'full') {
      const saved = sbp.plan && sbp.plan.discount > 0
        ? t('shop.savedHint', { discount: sbp.plan.discount })
        : t('shop.smartHint');
      actRow.innerHTML = `<button type="button" class="bsh-btn bsx-buyb full" data-act="smartbuy" data-v="${showId}">`
        + `${hudIconHtml('shop', 15)}<span class="bsx-buy-lbl">${esc(t('shop.buy'))} ${esc(it.name.toUpperCase())}</span>`
        + `<span class="bsx-buy-cost">${statIconHtml('gold', 13, '#ffeaa0')}<b>-${sbp.cost}g</b></span>`
        + `</button><div class="bsx-hint">${esc(saved)}</div>`;
      return;
    }

    if (sbp.mode === 'component' && Array.isArray(sbp.buyIds) && sbp.buyIds.length > 0) {
      let btnLabel = '';
      if (sbp.buyIds.length === 1) {
        const comp = ITEMS[sbp.buyIds[0]];
        btnLabel = t('shop.buyPart', { item: (comp ? comp.name : sbp.buyIds[0]).toUpperCase() });
      } else {
        const names = sbp.buyIds.map((cid) => (ITEMS[cid]?.name || cid).toUpperCase()).join(' + ');
        btnLabel = `${t('shop.buyParts', { n: sbp.buyIds.length })}: ${names}`;
      }
      actRow.innerHTML = `<button type="button" class="bsh-btn bsx-buyb part" data-act="smartbuy" data-v="${showId}" title="${esc(btnLabel)} (-${sbp.cost}g)">`
        + `${hudIconHtml('plus', 14)}<span class="bsx-buy-lbl">${esc(btnLabel)}</span>`
        + `<span class="bsx-buy-cost">${statIconHtml('gold', 13, '#cffafe')}<b>-${sbp.cost}g</b></span>`
        + `</button>`
        + `<div class="bsx-hint">${esc(t('shop.fullCombineHint', { cost: sbp.fullCost }))}</div>`;
      return;
    }

    if (sbp.mode === 'blocked') {
      const whyTxt = (sbp.reason ? localizeBlocker(sbp.reason) : t('shop.cannotBuy')).toUpperCase();
      actRow.innerHTML = `<button type="button" class="bsh-btn bsx-buyb off" disabled>${hudIconHtml('warn', 14)}<span>${esc(whyTxt)}</span></button>`
        + `<div class="bsx-hint">${esc(t('shop.sellFreeHint'))}</div>`;
      return;
    }

    const needFull = Number.isFinite(sbp.goldShort) ? sbp.goldShort : Math.max(1, (sbp.fullCost || it.cost) - gold);
    const nextComp = sbp.nextComponentId && ITEMS[sbp.nextComponentId] ? ITEMS[sbp.nextComponentId] : null;
    const subHint = nextComp && sbp.nextComponentCost > gold
      ? t('shop.nextPartHint', { item: nextComp.name, cost: sbp.nextComponentCost, gold: sbp.nextComponentCost - gold })
      : t('shop.smartHint');
    if (canQueue) {
      actRow.innerHTML = `<div class="bsx-act-split">`
        + `<button type="button" class="bsh-btn bsx-buyb off" disabled>${statIconHtml('gold', 14, '#ff8a8a')}<span>${esc(t('shop.needShort', { gold: needFull }))}</span></button>`
        + `<button type="button" class="bsh-btn bsx-qbtn${isQueued ? ' on' : ''}" data-act="pin" data-v="${showId}">${hudIconHtml(isQueued ? 'pinFilled' : 'pin', 13)}<span>${esc(isQueued ? t('shop.queued') : t('shop.queue'))}</span></button>`
        + `</div><div class="bsx-hint">${esc(subHint)}</div>`;
      return;
    }
    actRow.innerHTML = `<button type="button" class="bsh-btn bsx-buyb off" disabled>${statIconHtml('gold', 14, '#ff8a8a')}<span>${esc(t('shop.needShort', { gold: needFull }))}</span></button>`
      + `<div class="bsx-hint">${esc(subHint)}</div>`;
  }

  function renderInventoryDock(items) {
    const filled = items.filter(Boolean).length;
    const pinIt = pinnedItem && ITEMS[pinnedItem] ? ITEMS[pinnedItem] : null;
    const pinChip = pinIt
      ? `<div class="bsx-inv-pin">`
        + `<button type="button" class="bsx-inv-pin-go" data-pick="${pinnedItem}" title="${esc(t('shop.inspectPin'))}">${hudIconHtml('pinFilled', 11, '#f0d58a')}${itemIconHtml(pinnedItem, 18)}<span>${esc(pinIt.name)}</span></button>`
        + `<button type="button" class="bsx-inv-pin-x" data-act="unpin" title="${esc(t('shop.unpinTitle'))}">${hudIconHtml('close', 10, '#8ea3b0')}</button>`
        + `</div>`
      : '';

    let ih = `<div class="bsx-inv-hd"><span class="lab">${esc(t('shop.inventory'))} <b>${filled}/${INVENTORY_SLOTS}</b> <small>${esc(t('shop.rClickSells'))}</small></span>${pinChip}</div>`
      + `<div class="bsx-inv-row">`;
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const it = ITEMS[items[i]];
      if (it) {
        ih += `<button type="button" class="bsx-slot on${selSlot === i ? ' sel' : ''}" data-act="slot" data-v="${i}" title="${esc(t('shop.slotTitle', { item: it.name, gold: refund(i) }))}">`
          + `${itemIconHtml(it.id, 30)}<small>${refund(i)}g</small></button>`;
      } else {
        ih += `<div class="bsx-slot empty"><span>${i + 1}</span></div>`;
      }
    }
    invWrap.innerHTML = ih + '</div>';
  }

  function cardAffordToken(id, items, gold, canShop) {
    const it = ITEMS[id];
    if (!it) return '';
    const sbp = smartBuyPlan(items, gold, id);
    const plan = sbp.plan || recipePlan(items, id);
    const cost = it.consumable ? it.cost : plan.cost;
    const canFull = canShop && sbp.mode === 'full';
    const canPart = canShop && sbp.mode === 'component';
    const isPoor = !canFull && !canPart && gold < cost;
    const partN = canPart && Array.isArray(sbp.buyIds) ? sbp.buyIds.length : 0;
    return `${sbp.mode[0]}${isPoor ? 1 : 0}${partN}:${sbp.cost || 0}:${cost}`;
  }

  function render() {
    if (!open) return;
    const me = meRef, items = inv(), gold = me ? me.gold | 0 : 0, canShop = !!ctxRef.canShop;
    const canUndo = serverUndoCount > 0 && canShop;
    const lang = getLang();

    const def = me && CHAMPIONS[me.champ];
    const customSet = customSetOf(me);
    const hasCustom = !!(customSet && customSet.length);
    const rec = recommended(me);
    const recSet = new Set(rec);
    const nextRec = rec.find((id) => !owns(id) && !buyBlocker(items, id)) || '';
    if (!selItem && selSlot < 0) selItem = pinnedItem || nextRec || 'mouse';

    // Update header title / gold / status independently of search input focus
    const titleBaseSig = `${lang}|${canShop ? 1 : 0}`;
    if (titleBaseSig !== lastTitleBaseSig || !titleGoldEl) {
      lastTitleBaseSig = titleBaseSig;
      lastTitleGold = gold;
      title.innerHTML = `${hudIconHtml('shop', 16, '#f0d58a')}<span>${esc(t('shop.title'))}</span>`
        + `<span class="bsx-gold-pill">${statIconHtml('gold', 14, '#f0d58a')}<b>${gold}</b></span>`
        + (canShop
          ? `<span class="bsx-base-tag">${esc(t('shop.baseTag'))}</span>`
          : `<span class="bsx-away-tag" title="${esc(t('shop.outBase'))}">${esc(t('shop.awayTag'))}</span>`);
      titleGoldEl = title.querySelector('.bsx-gold-pill b');
    } else if (gold !== lastTitleGold) {
      lastTitleGold = gold;
      titleGoldEl.textContent = String(gold);
    }

    if (undoBtn.hidden === canUndo) undoBtn.hidden = !canUndo;
    undoBtn.disabled = !canUndo;
    if (canUndo) {
      const uh = `${hudIconHtml('undo', 14, '#52e07a')}<span>${esc(t('shop.undoAction'))}</span>`
        + (serverUndoCount > 1 ? `<small>x${serverUndoCount}</small>` : '');
      if (uh !== lastUndoHtml) { lastUndoHtml = uh; undoBtn.innerHTML = uh; }
    }

    const invKey = items.join(',');
    const recKey = rec.join(',');
    const fullSig = [
      lang, activeTab, activeFilter, searchQuery, pinnedItem, invKey, gold,
      canShop ? 1 : 0, selItem, selSlot, serverUndoCount, me && me.champ,
      editBuildMode ? 1 : 0, hasCustom ? 1 : 0, recKey,
    ].join('|');
    if (sig === '') {
      leftSig = '';
      inspectorSig = '';
      actSig = '';
      invDockSig = '';
    } else if (fullSig === sig) {
      return;
    }
    sig = fullSig;

    // 1. Left item catalog — rebuild ONLY when layout/selection/affordability bucket changes (NOT every gold tick)
    const isRecView = activeTab === 'rec' && !searchQuery && activeFilter === 'all';
    let starterList = null, coreList = null, counters = null, matched = null, visibleIds = null;
    if (isRecView) {
      starterList = ['coffee'];
      let hasBoots = false;
      for (const id of rec) {
        const it = ITEMS[id];
        if (!it) continue;
        if (it.group === 'boots') hasBoots = true;
        if ((it.tier === 'basic' || it.group === 'boots') && !starterList.includes(id)) {
          starterList.push(id);
        }
      }
      if (!hasBoots && ITEMS.sneakers && !starterList.includes('sneakers')) starterList.push('sneakers');
      coreList = rec.filter((id) => !starterList.includes(id));
      counters = (situationalCountersFor(def) || []).filter((id) => ITEMS[id]);
      visibleIds = [...starterList, ...coreList, ...counters];
    } else {
      matched = SHOP_ORDER.filter((id) => {
        const it = ITEMS[id];
        if (!it) return false;
        if (!searchQuery && activeTab !== 'all' && activeTab !== 'rec' && it.tier !== activeTab) return false;
        if (activeFilter !== 'all' && !itemMatchesFilter(it, activeFilter)) return false;
        if (searchQuery && !matchesSearch(id, searchQuery)) return false;
        return true;
      });
      visibleIds = matched;
    }

    const affordSig = visibleIds.map((id) => cardAffordToken(id, items, gold, canShop)).join(',');
    // Selection state (.sel) is synced in-place below so clicking a card never destroys its DOM mid-dblclick.
    const nextLeftSig = [
      lang, activeTab, activeFilter, searchQuery, pinnedItem, invKey,
      canShop ? 1 : 0, me && me.champ,
      editBuildMode ? 1 : 0, hasCustom ? 1 : 0, recKey, affordSig,
    ].join('|');

    if (nextLeftSig !== leftSig) {
      leftSig = nextLeftSig;
      lastPanelHoverEl = null;
      lastPanelHoverKey = '';
      const browseKey = `${activeTab}|${activeFilter}|${searchQuery}`;
      const preserveScroll = browseKey === lastBrowseKey;
      const prevScrollTop = preserveScroll ? left.scrollTop : 0;
      lastBrowseKey = browseKey;

      let h = '';
      if (isRecView) {
        const crest = me && me.champ ? champCrestSvg(me.champ, 22) : '';
        const customBadge = hasCustom
          ? `<span class="bsx-cset-tag">${esc(tr('shop.customTag', 'CUSTOM'))}</span>`
          : '';
        h += `<div class="bsx-rec-banner">`
          + `<span class="bsx-rb-ch">${crest}<b>${esc(def ? def.name : t('shop.tab.rec'))}</b>${def && def.role ? `<small>${esc(def.role.toUpperCase())}</small>` : ''}${customBadge}</span>`
          + `<span class="bsx-rec-acts">`
          + `<button type="button" class="bsh-btn bsx-cset-btn${editBuildMode ? ' on' : ''}" data-act="toggleBuildEdit">${hudIconHtml('sliders', 12)}<span>${esc(editBuildMode ? tr('shop.customDone', 'DONE') : tr('shop.customBuild', 'CUSTOM BUILD'))}</span></button>`
          + (hasCustom ? `<button type="button" class="bsh-btn bsx-cset-rst" data-act="resetItemSet">${hudIconHtml('undo', 11)}<span>${esc(tr('shop.resetDefault', 'RESET DEFAULT'))}</span></button>` : '')
          + `</span>`
          + `</div>`;
        h += renderCustomBuildEditorHtml(rec, hasCustom);

        // 1. STARTER & BOOTS
        h += `<div class="bsx-sec sec-starter"><span>${esc(t('shop.sec.starter'))}</span></div><div class="bsx-grid">`;
        for (const id of starterList) h += renderCardHtml(id, items, gold, canShop, recSet, null);
        h += '</div>';

        // 2. CORE BUILD
        if (coreList.length) {
          h += `<div class="bsx-sec sec-core"><span>${esc(t('shop.sec.core'))}</span><small>${esc(t('shop.coreSub'))}</small></div><div class="bsx-grid">`;
          for (const id of coreList) h += renderCardHtml(id, items, gold, canShop, recSet, null);
          h += '</div>';
        }

        // 3. SITUATIONAL COUNTERS
        if (counters.length) {
          h += `<div class="bsx-sec sec-counter"><span>${esc(t('shop.sec.counters'))}</span><small>${esc(t('shop.counterSub'))}</small></div><div class="bsx-grid">`;
          for (const id of counters) {
            h += renderCardHtml(id, items, gold, canShop, recSet, COUNTER_TAG[id] || ['shop.ctag.counter', '#38bdf8']);
          }
          h += '</div>';
        }
      } else {
        if (editBuildMode) h += renderCustomBuildEditorHtml(rec, hasCustom);
        if (!matched.length) {
          h = `<div class="bsx-empty">`
            + `${hudIconHtml('search', 28, '#487284')}`
            + `<b>${esc(t('shop.noMatches'))}</b>`
            + `<small>${esc(t('shop.noMatchesSub'))}</small>`
            + `<button type="button" class="bsh-btn" data-act="resetFilter">${esc(t('shop.resetFilters'))}</button>`
            + `</div>`;
        } else {
          const groups = [
            [t('shop.sec.snacks'), 'sec-cons', matched.filter((id) => ITEMS[id].tier === 'consumable')],
            [t('shop.sec.basic'), 'sec-basic', matched.filter((id) => ITEMS[id].tier === 'basic' && ITEMS[id].group !== 'boots')],
            [t('shop.sec.bootsActive'), 'sec-actv', matched.filter((id) => ITEMS[id].group === 'boots' || ITEMS[id].group === 'active')],
            [t('shop.sec.coreGear'), 'sec-core', matched.filter((id) => ITEMS[id].tier === 'core' && ITEMS[id].group !== 'boots' && ITEMS[id].group !== 'active')],
          ];
          for (const [label, cls, ids] of groups) {
            if (!ids.length) continue;
            h += `<div class="bsx-sec ${cls}"><span>${esc(label)}</span><small>${ids.length}</small></div><div class="bsx-grid lol-compact">`;
            for (const id of ids) h += renderCompactTileHtml(id, items, gold, canShop, recSet);
            h += '</div>';
          }
        }
      }
      left.innerHTML = h;
      left.scrollTop = prevScrollTop;
    }

    // Sync active selection highlight in-place (preserves DOM nodes for native double-click)
    const wantSelId = selSlot < 0 ? selItem : '';
    left.querySelectorAll('.bsx-it.sel').forEach((node) => {
      if (node.dataset.v !== wantSelId) node.classList.remove('sel');
    });
    if (wantSelId) {
      left.querySelectorAll(`.bsx-it[data-v="${wantSelId}"]`).forEach((node) => node.classList.add('sel'));
    }

    const showId = selSlot >= 0 ? items[selSlot] : selItem;
    const showIt = showId && ITEMS[showId] ? ITEMS[showId] : null;
    const showSbp = showIt ? smartBuyPlan(items, gold, showId) : null;

    // 2. Right inspector — rebuild ONLY when selected item or its buildsInto/tree affordability flips
    let inspAfford = '';
    if (showIt) {
      const intoIds = !showIt.consumable && showIt.tier !== 'core' ? allBuildsInto(showId) : [];
      const intoTok = intoIds.map((oid) => smartBuyPlan(items, gold, oid).mode[0]).join('');
      const activeTree = (showIt.recipe && showIt.recipe.length)
        ? showIt
        : (treeRootId && ITEMS[treeRootId]?.recipe?.includes(showId) ? ITEMS[treeRootId] : null);
      const recTok = activeTree && activeTree.recipe
        ? activeTree.recipe.map((cid) => (gold >= (ITEMS[cid]?.cost || 0) ? '1' : '0')).join('')
        : '';
      inspAfford = `${showSbp.mode}|${intoTok}|${recTok}`;
    }
    const nextInspectorSig = [
      lang, showId || '', treeRootId, invKey, canShop ? 1 : 0, pinnedItem,
      editBuildMode ? 1 : 0, recKey, inspAfford,
    ].join('|');
    if (nextInspectorSig !== inspectorSig) {
      inspectorSig = nextInspectorSig;
      renderInspector(showId, items, gold, canShop);
    }

    // 3. Action row (1 button) — rebuild only when mode/cost/shortfall changes
    const needPartShort = showSbp && showSbp.nextComponentId && showSbp.nextComponentCost > gold
      ? (showSbp.nextComponentCost - gold)
      : 0;
    const nextActSig = [
      lang, showId || '', selSlot, canShop ? 1 : 0, pinnedItem, invKey,
      showSbp ? `${showSbp.mode}:${showSbp.cost}:${showSbp.goldShort}:${needPartShort}:${(showSbp.buyIds || []).join(',')}` : '',
    ].join('|');
    if (nextActSig !== actSig) {
      actSig = nextActSig;
      renderActionRow(showId, items, gold, canShop);
    }

    // 4. Inventory dock — never depends on raw gold
    const nextInvDockSig = `${lang}|${invKey}|${selSlot}|${pinnedItem}`;
    if (nextInvDockSig !== invDockSig) {
      invDockSig = nextInvDockSig;
      renderInventoryDock(items);
    }
  }

  function close() {
    if (!open) return;
    open = false;
    editBuildMode = false;
    treeRootId = '';
    lastClickKind = '';
    lastClickId = '';
    lastClickAt = 0;
    lastPanelHoverEl = null;
    lastPanelHoverKey = '';
    panel.hidden = true;
    searchInput.value = '';
    searchQuery = '';
    syncSearchAffordance();
    searchInput.blur();
    left.innerHTML = '';
    buildsIntoWrap.innerHTML = '';
    detail.innerHTML = '';
    actRow.innerHTML = '';
    invWrap.innerHTML = '';
    sig = '';
    leftSig = '';
    inspectorSig = '';
    actSig = '';
    invDockSig = '';
    if (tooltip) tooltip.hide();
    updateQuickBar();
  }

  function openIt(focusItemId = '') {
    open = true;
    panel.hidden = false;
    qbar.hidden = true;
    qbar.innerHTML = '';
    qbar.classList.remove('lolq-only');
    qbarSig = '';
    lastQbarGold = -1;
    lastQbarHoverEl = null;
    lastQbarHoverKey = '';
    lastPanelHoverEl = null;
    lastPanelHoverKey = '';
    sig = '';
    selSlot = -1;
    const focusId = typeof focusItemId === 'string' && focusItemId && ITEMS[focusItemId] ? focusItemId : '';
    if (focusId) {
      selItem = focusId;
      searchInput.value = '';
      searchQuery = '';
      syncSearchAffordance();
      activeFilter = 'all';
      const rec = recommended(meRef);
      const def = meRef && CHAMPIONS[meRef.champ];
      const counters = (situationalCountersFor(def) || []).filter((id) => ITEMS[id]);
      const inRec = rec.includes(focusId) || counters.includes(focusId) || focusId === 'coffee' || focusId === 'sneakers';
      activeTab = inRec ? 'rec' : 'all';
    }
    syncStaticLabels();
    syncSearchAffordance();
    syncNavButtons();
    render();
    if (focusId) {
      const card = left.querySelector(`[data-pick="${focusId}"]`);
      if (card && typeof card.scrollIntoView === 'function') {
        try { card.scrollIntoView({ block: 'nearest', behavior: 'auto' }); } catch (_) { /* ignore */ }
      }
    }
  }

  return {
    update(me, ctx) {
      if (disposed) return;
      meRef = me || null;
      ctxRef = ctx || {};
      if (!ctxRef.canShop && !meRef?.dead && serverUndoCount > 0) {
        serverUndoCount = 0;
        sig = '';
      }
      syncChampItems(meRef);
      if (open) render();
      else updateQuickBar();
    },
    toggle() { if (open) close(); else openIt(); },
    open: openIt,
    close,
    isOpen: () => open,
    dispose() {
      disposed = true;
      cleanup.forEach((f) => { try { f(); } catch (_) { /* ignore */ } });
      panel.remove();
      qbar.remove();
    },
  };
}

// hud/shop.js - Cyber-IDE Office Supply Store (C8) & shared vector HUD/Item/Stat SVG registry.
// Grid + category tabs + detail card (SVG stats / clickable recipe tree / passive) + hover tooltip
// + inventory with refund prices, recommended build, can-afford glow, 10 s undo, touch support.
// Zero raw emoji characters anywhere.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { ITEMS, SHOP_ORDER, recipePlan, buyBlocker } from '../../../shared/moba/items.js';
import { sellValue, INVENTORY_SLOTS, SELL_UNDO_MS, SELL_REFUND_PCT } from '../../../shared/moba/rules.js';
import { AudioManager } from '../../core/AudioManager.js';
import { t, tText, getLang, onLangChange } from '../../core/I18n.js';
import { esc, TIER_CSS, buildsInto } from './tooltip.js';
import { UI_ICONS, champCrestSvg } from './select-icons.js';

const _svgCache = new Map();

function resizeSvgCached(group, key, rawSvg, size) {
  const s = Math.max(10, Math.round(Number(size) || 16));
  const ck = `${group}:${key}:${s}`;
  let out = _svgCache.get(ck);
  if (out === undefined) {
    out = rawSvg
      .replace(/width="[^"]*"/, `width="${s}"`)
      .replace(/height="[^"]*"/, `height="${s}"`);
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

// ── Crisp inline Stat Vector Icons (20x20 viewBox, currentColor) ──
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
  tower: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="5" y="2.8" width="10" height="4.2" rx="0.8" stroke="currentColor" stroke-width="1.5"/><rect x="5" y="8" width="10" height="4.2" rx="0.8" stroke="currentColor" stroke-width="1.5"/><rect x="5" y="13.2" width="10" height="4.2" rx="0.8" stroke="currentColor" stroke-width="1.5"/><circle cx="7.4" cy="4.9" r="0.8" fill="currentColor"/><circle cx="7.4" cy="10.1" r="0.8" fill="currentColor"/><circle cx="7.4" cy="15.3" r="0.8" fill="currentColor"/></svg>',
  core: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><polygon points="10,2.2 17.8,10 10,17.8 2.2,10" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.18"/><polygon points="10,6 14,10 10,14 6,10" fill="currentColor"/></svg>',
};

// ── Crisp inline HUD Action & State Vector Icons (20x20 viewBox) ──
export const HUD_ICONS = {
  shop: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M3 4.2H5.4L7.1 12.6H15.2L17 6.4H6.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8.2" cy="15.8" r="1.3" fill="currentColor"/><circle cx="14.2" cy="15.8" r="1.3" fill="currentColor"/></svg>',
  undo: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M7.6 5.4L3.8 9L7.6 12.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.6 9H12.2C14.6 9 16.4 10.6 16.4 12.7C16.4 14.8 14.6 16.2 12.2 16.2H9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  close: UI_ICONS.close,
  check: UI_ICONS.check,
  star: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><polygon points="10,2.4 12.3,7.3 17.6,8 13.7,11.7 14.7,17 10,14.4 5.3,17 6.3,11.7 2.4,8 7.7,7.3" stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.28" stroke-linejoin="round"/></svg>',
  skull: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.2 9.4C4.2 5.9 6.8 3.2 10 3.2C13.2 3.2 15.8 5.9 15.8 9.4C15.8 11.6 14.7 13.3 13.4 14.2V16.6H6.6V14.2C5.3 13.3 4.2 11.6 4.2 9.4Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.14"/><circle cx="7.8" cy="9.6" r="1.3" fill="currentColor"/><circle cx="12.2" cy="9.6" r="1.3" fill="currentColor"/><path d="M8.6 16.6V14.2M11.4 16.6V14.2" stroke="currentColor" stroke-width="1.4"/></svg>',
  bulb: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.8C6.9 2.8 4.6 5.1 4.6 8.1C4.6 10.1 5.8 11.6 7.2 12.8V14.8H12.8V12.8C14.2 11.6 15.4 10.1 15.4 8.1C15.4 5.1 13.1 2.8 10 2.8Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.16"/><line x1="7.8" y1="17.2" x2="12.2" y2="17.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  recall: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M3.2 9.8L10 3.6L16.8 9.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.4 8.4V16.4H14.6V8.4" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><rect x="8.6" y="11.6" width="2.8" height="4.8" fill="currentColor" fill-opacity="0.45"/></svg>',
  bush: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 16.2C10 11.5 7.4 7.8 3.2 5.8C4 10.2 6.2 13.4 10 16.2Z" fill="currentColor" fill-opacity="0.72"/><path d="M10 16.2C10 11.5 12.6 7.8 16.8 5.8C16 10.2 13.8 13.4 10 16.2Z" fill="currentColor" fill-opacity="0.72"/><path d="M10 14.6L8 8.2L10 2.8L12 8.2L10 14.6Z" fill="currentColor"/></svg>',
  eye: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M2.2 10C4.1 6.4 6.9 4.6 10 4.6C13.1 4.6 15.9 6.4 17.8 10C15.9 13.6 13.1 15.4 10 15.4C6.9 15.4 4.1 13.6 2.2 10Z" stroke="currentColor" stroke-width="1.7"/><circle cx="10" cy="10" r="2.6" fill="currentColor"/></svg>',
  lock: UI_ICONS.lock,
  unlock: UI_ICONS.unlock,
  bot: UI_ICONS.bot,
  crown: UI_ICONS.crown,
  warn: UI_ICONS.warn,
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
};

// ── Crisp 24x24 Office-Gear Vector Item Icons (all 41 items in shared/moba/items.js) ──
const ITEM_SVG = {
  coffee: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M4.5 9.5H16V16.6C16 18.6 14.4 20.2 12.4 20.2H8.1C6.1 20.2 4.5 18.6 4.5 16.6V9.5Z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.18"/><path d="M16 11.2H18.2C19.6 11.2 20.5 12.2 20.5 13.5C20.5 14.8 19.6 15.8 18.2 15.8H16" stroke="currentColor" stroke-width="1.8"/><path d="M7.8 6.8L8.8 3.8M12 6.8L13 3.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  mouse: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="6.5" y="4" width="11" height="16.5" rx="5.5" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><line x1="12" y1="4" x2="12" y2="10.2" stroke="currentColor" stroke-width="1.6"/><rect x="10.9" y="6.8" width="2.2" height="3.6" rx="1" fill="currentColor"/></svg>',
  tech_book: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M5 4.2H17.5C18.3 4.2 19 4.9 19 5.7V18.3C19 19.1 18.3 19.8 17.5 19.8H5V4.2Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><line x1="8.2" y1="4.2" x2="8.2" y2="19.8" stroke="currentColor" stroke-width="1.6"/><path d="M11 9.5L13 11.2L11 12.9M14 13.2H16.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chair: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="7.5" y="3.5" width="9" height="8.5" rx="2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><path d="M6.5 14H17.5M12 14V19.5M8 19.5H16" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  hoodie: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M8.5 5.2L5 8L3.5 14.5L6.5 15.4L7.5 11.5V19.6H16.5V11.5L17.5 15.4L20.5 14.5L19 8L15.5 5.2C14.2 6.8 9.8 6.8 8.5 5.2Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/></svg>',
  power_bank: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="6" y="5" width="12" height="15.5" rx="2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><rect x="9.5" y="2.8" width="5" height="2.2" rx="0.6" fill="currentColor"/><path d="M13 8.4L9.6 13H12.2L11 17.4L14.4 12.6H11.8L13 8.4Z" fill="currentColor"/></svg>',
  pomodoro: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><circle cx="12" cy="13" r="7.2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><path d="M9.5 3.4H14.5M12 3.4V5.8M12 13V9.2M12 13L15.2 14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  sneakers: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M3.5 15.6V11.2L7.5 8.5L11 11.8L18.5 13C19.8 13.2 20.6 14.2 20.6 15.5V17.4H3.5V15.6Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/><line x1="3.5" y1="19.5" x2="20.6" y2="19.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  sticky_notes: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M5 4.5H19V14.5L14.5 19.5H5V4.5Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16" stroke-linejoin="round"/><path d="M14.5 19.5V14.5H19" stroke="currentColor" stroke-width="1.6"/><line x1="8" y1="9.2" x2="16" y2="9.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="8" y1="12.5" x2="13" y2="12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  caffeine: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="5.2" y="8.4" width="13.6" height="7.2" rx="3.6" transform="rotate(-35 12 12)" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/><line x1="9.6" y1="9.2" x2="14.4" y2="14.8" stroke="currentColor" stroke-width="1.7"/></svg>',
  red_pen: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M16.6 3.8L20.2 7.4L8.6 19L4 20L5 15.4L16.6 3.8Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/><line x1="14" y1="6.4" x2="17.6" y2="10" stroke="currentColor" stroke-width="1.6"/></svg>',
  rgb_keyboard: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="2.8" y="6.8" width="18.4" height="10.4" rx="1.8" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><path d="M5.8 10H7.6M9.6 10H11.4M13.4 10H15.2M17.2 10H18.4M6.5 13.8H17.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  ultrawide: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M2.6 6.2C7.8 7.6 16.2 7.6 21.4 6.2V15.8C16.2 14.6 7.8 14.6 2.6 15.8V6.2Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/><path d="M12 15.4V19.2M8.4 19.2H15.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  gauntlet: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M7.5 13.5V6.5C7.5 5.4 8.4 4.5 9.5 4.5H15C16.4 4.5 17.5 5.6 17.5 7V14.5C17.5 17.5 15.2 19.8 12.2 19.8H10.2C7.8 19.8 6 18 6 15.6V11.2L7.5 13.5Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/><path d="M10.8 4.5V10.5M14.2 4.5V10.5" stroke="currentColor" stroke-width="1.5"/></svg>',
  headphones: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M4.5 14V12C4.5 7.9 7.9 4.5 12 4.5C16.1 4.5 19.5 7.9 19.5 12V14" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><rect x="3.5" y="13" width="4" height="6.8" rx="1.6" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.22"/><rect x="16.5" y="13" width="4" height="6.8" rx="1.6" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.22"/></svg>',
  stackoverflow: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M5 14.5V19.5H19V14.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><line x1="8" y1="16.5" x2="16" y2="16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="8.4" y1="13.2" x2="16.2" y2="14.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="9.6" y1="9.6" x2="17" y2="11.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="11.8" y1="5.8" x2="18.2" y2="9.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  standing_desk: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="3" y="6.8" width="18" height="3.2" rx="1" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.2"/><path d="M6.5 10V19.5M17.5 10V19.5M4.5 19.5H8.5M15.5 19.5H19.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  server_rack: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="5" y="3.2" width="14" height="5" rx="1" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.16"/><rect x="5" y="9.5" width="14" height="5" rx="1" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.16"/><rect x="5" y="15.8" width="14" height="5" rx="1" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.16"/><circle cx="8" cy="5.7" r="1" fill="currentColor"/><circle cx="8" cy="12" r="1" fill="currentColor"/><circle cx="8" cy="18.3" r="1" fill="currentColor"/></svg>',
  rubber_duck: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><circle cx="10.2" cy="8.2" r="3.4" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/><path d="M6.8 8.2L3.5 9.2L7 10.4" fill="currentColor"/><path d="M7.5 13.2C7.5 12 10 11.4 13.5 11.8C17.2 12.2 19.5 11 20.2 13.6C20.8 16.4 18.2 19.2 13.2 19.2C8.8 19.2 6.8 17 7.5 13.2Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/></svg>',
  jetpack: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="6" y="4.5" width="4.8" height="11" rx="2.4" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.18"/><rect x="13.2" y="4.5" width="4.8" height="11" rx="2.4" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.18"/><line x1="10.8" y1="9" x2="13.2" y2="9" stroke="currentColor" stroke-width="1.8"/><path d="M7.2 16.5L8.4 20.5L9.6 16.5M14.4 16.5L15.6 20.5L16.8 16.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  slippers: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M4 15.5C4 12.5 7 10.5 11 10.5C15 10.5 19.8 12.4 20 15.8C20.1 17.5 18.5 18.6 16.5 18.6H6.8C5.2 18.6 4 17.3 4 15.5Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/><path d="M9.5 10.8C10.5 13.2 12 14.5 14.5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  smartwatch: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="6.8" y="6.8" width="10.4" height="10.4" rx="2.4" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/><path d="M9 6.8V3.4H15V6.8M9 17.2V20.6H15V17.2" stroke="currentColor" stroke-width="1.6"/><path d="M12 9.6V12.2L14 13.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  second_monitor: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="2.6" y="6" width="8.4" height="9.2" rx="1.2" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.16"/><rect x="13" y="6" width="8.4" height="9.2" rx="1.2" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.16"/><path d="M6.8 15.2V18.8M17.2 15.2V18.8M4.5 18.8H19.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  cloud_credits: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M6.8 18.2H17.4C19.6 18.2 21.2 16.6 21.2 14.5C21.2 12.6 19.8 11.1 18 10.9C17.4 7.8 14.7 5.6 11.5 5.6C8.2 5.6 5.5 8 5.2 11.2C3.8 11.7 2.8 13.1 2.8 14.7C2.8 16.7 4.6 18.2 6.8 18.2Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/></svg>',
  energy_crate: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="7" y="4.2" width="10" height="15.8" rx="1.8" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><path d="M13.2 8.2L9.4 13H12.2L10.8 17L14.6 12.2H11.8L13.2 8.2Z" fill="currentColor"/></svg>',
  vpn_hoodie: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M12 3.2L19.4 6.2V11.8C19.4 16.3 16.3 19.4 12 20.8C7.7 19.4 4.6 16.3 4.6 11.8V6.2L12 3.2Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><rect x="9" y="10.8" width="6" height="4.8" rx="1" stroke="currentColor" stroke-width="1.5"/><path d="M10.2 10.8V9.2C10.2 8.2 11 7.4 12 7.4C13 7.4 13.8 8.2 13.8 9.2V10.8" stroke="currentColor" stroke-width="1.5"/></svg>',
  letter_opener: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M19.5 4.5L10.5 13.5L8.2 11.2L17.2 2.2L19.5 4.5Z" fill="currentColor"/><path d="M6.8 10.2L13.8 17.2M4.5 19.5L9.5 14.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  kanban: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="1.6" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.12"/><rect x="6" y="7.5" width="3.2" height="9" rx="0.6" fill="currentColor" fill-opacity="0.8"/><rect x="10.4" y="7.5" width="3.2" height="6.2" rx="0.6" fill="currentColor" fill-opacity="0.6"/><rect x="14.8" y="7.5" width="3.2" height="4.2" rx="0.6" fill="currentColor" fill-opacity="0.45"/></svg>',
  team_lunch: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="3.8" y="6" width="16.4" height="12.4" rx="2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><line x1="12" y1="6" x2="12" y2="18.4" stroke="currentColor" stroke-width="1.6"/><line x1="12" y1="12.2" x2="20.2" y2="12.2" stroke="currentColor" stroke-width="1.6"/></svg>',
  firewall: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="1.5" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><line x1="3.5" y1="9.6" x2="20.5" y2="9.6" stroke="currentColor" stroke-width="1.6"/><line x1="3.5" y1="14.3" x2="20.5" y2="14.3" stroke="currentColor" stroke-width="1.6"/><line x1="9.5" y1="5" x2="9.5" y2="9.6" stroke="currentColor" stroke-width="1.5"/><line x1="14.5" y1="9.6" x2="14.5" y2="14.3" stroke="currentColor" stroke-width="1.5"/><line x1="9.5" y1="14.3" x2="9.5" y2="19" stroke="currentColor" stroke-width="1.5"/></svg>',
  midnight_oil: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M12 3.2C14.2 6 15.2 7.8 15.2 9.6C15.2 11.4 13.8 12.8 12 12.8C10.2 12.8 8.8 11.4 8.8 9.6C8.8 7.8 9.8 6 12 3.2Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.24"/><rect x="8.5" y="13.2" width="7" height="7" rx="1" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/></svg>',
  thornmail_rack: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M12 3.4L18.6 6.4V12C18.6 16.2 15.8 19.2 12 20.6C8.2 19.2 5.4 16.2 5.4 12V6.4L12 3.4Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.16"/><path d="M5.4 8L2.8 6.4M18.6 8L21.2 6.4M5.4 12.5L2.6 12.5M18.6 12.5L21.4 12.5M7.2 16.8L4.8 18.6M16.8 16.8L19.2 18.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  grievous_linter: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><circle cx="7" cy="17" r="2.6" stroke="currentColor" stroke-width="1.7"/><circle cx="7" cy="7" r="2.6" stroke="currentColor" stroke-width="1.7"/><path d="M9.2 8.4L19.5 16.5M9.2 15.6L19.5 7.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  crit_compiler: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M13.5 2.8L5.5 13H11.5L10.2 21.2L18.5 10.8H12.5L13.5 2.8Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.28" stroke-linejoin="round"/></svg>',
  frost_cache: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M12 3V21M4.2 7.5L19.8 16.5M19.8 7.5L4.2 16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.8" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.4"/></svg>',
  guardian_backup: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M12 4L18.5 7.2V12.5C18.5 16.4 15.8 19.3 12 20.6C8.2 19.3 5.5 16.4 5.5 12.5V7.2L12 4Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.16"/><path d="M12 8.6V15.4M8.6 12H15.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  armor_shredder: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><circle cx="8.5" cy="9.5" r="4.2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/><path d="M11.6 12.6L19.8 20.8M16.5 17.5L19 15M14.2 15.2L16.5 12.9" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  freeze_frame: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><polygon points="12,2.6 20.2,7.3 20.2,16.7 12,21.4 3.8,16.7 3.8,7.3" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.16"/><rect x="8.4" y="8" width="2.6" height="8" rx="0.6" fill="currentColor"/><rect x="13" y="8" width="2.6" height="8" rx="0.6" fill="currentColor"/></svg>',
  git_revert: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M9 6.5L4.5 11L9 15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 11H14.5C17.2 11 19.4 12.9 19.4 15.3C19.4 17.7 17.2 19.4 14.5 19.4H11" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  shield_breaker: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M12 3.2L18.8 6.2V11.8C18.8 15.6 16.2 18.6 12 20.2C7.8 18.6 5.2 15.6 5.2 11.8V6.2L12 3.2Z" stroke="currentColor" stroke-width="1.6" opacity="0.55"/><path d="M12 4.5L9.8 11L14.2 12.5L11.2 19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shadow_proxy: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="3.5" y="9" width="7.2" height="5.4" rx="2.4" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.22"/><rect x="13.3" y="9" width="7.2" height="5.4" rx="2.4" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.22"/><path d="M10.7 11.4H13.3M3.5 11L2.2 10.4M20.5 11L21.8 10.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
};

const ITEM_FALLBACK_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><polygon points="12,3 20,7.6 20,16.4 12,21 4,16.4 4,7.6" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.16"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>';

const ITEM_TIER_COL = {
  consumable: '#50e88a',
  basic: '#38bdf8',
  core: '#f0d58a',
  active: '#0ac8b9',
};

export function statIconHtml(key, size = 14, color = '') {
  const raw = STAT_ICONS[key] || STAT_ICONS.ad;
  return iconHtml(resizeSvgCached('st', key, raw, size), size, `bsi-st bsi-${key}`, color);
}

export function hudIconHtml(key, size = 15, color = '') {
  const raw = HUD_ICONS[key] || HUD_ICONS.shop;
  return iconHtml(resizeSvgCached('hd', key, raw, size), size, `bsi-hd bsi-${key}`, color);
}

export function itemIconHtml(itemId, size = 24) {
  const it = itemId && ITEMS[itemId] ? ITEMS[itemId] : null;
  const col = it?.active ? ITEM_TIER_COL.active : (ITEM_TIER_COL[it?.tier] || '#e9f1f5');
  const raw = ITEM_SVG[itemId] || ITEM_FALLBACK_SVG;
  return iconHtml(resizeSvgCached('it', itemId || 'none', raw, size), size, 'bsi-item', col);
}

export function teamIconHtml(team, size = 16) {
  const key = team === 'red' ? 'teamRed' : 'teamBlue';
  const col = team === 'red' ? '#ff5e5e' : '#39c2ff';
  return hudIconHtml(key, size, col);
}

// ── Deterministic Cyber-IDE vector skill glyph fallback (zero raw emoji!) ──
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

// ── Emoji-free Shop Item Detail / Tooltip Card HTML ──
const SHOP_STAT_META = {
  ad: ['AD', 0, '#f0d58a'],
  ap: ['AP', 0, '#a78bfa'],
  hp: ['HP', 0, '#52e07a'],
  mana: ['Mana', 0, '#38bdf8'],
  manaRegen: ['Mana/s', 1, '#38bdf8'],
  armor: ['Armor', 0, '#fbbf24'],
  armorPen: ['Armor Pen', 2, '#f97316'],
  mr: ['MR', 0, '#60a5fa'],
  mrPen: ['MR Pen', 2, '#c084fc'],
  ms: ['Move Speed', 0, '#50e88a'],
  as: ['Atk Speed', 2, '#fde047'],
  haste: ['CDR', 2, '#0ac8b9'],
  lifesteal: ['Lifesteal', 2, '#fb7185'],
  apPct: ['Total AP', 2, '#a78bfa'],
};

function fmtShopStat(k, v) {
  const [lab, mode, col] = SHOP_STAT_META[k] || [k, 0, '#e9f1f5'];
  const val = mode === 2 ? `+${Math.round(v * 100)}%` : `+${v}`;
  return `<span class="st">${statIconHtml(k, 13, col)}<b>${val}</b> ${lab}</span>`;
}

function shopRecipeHtml(it, items) {
  if (!it.recipe) return '';
  const pool = items.slice();
  const comp = it.recipe.map((c) => {
    const ci = ITEMS[c];
    const k = pool.indexOf(c);
    const have = k >= 0;
    if (have) pool[k] = null;
    const badge = have ? hudIconHtml('check', 10, '#52e07a') : `${ci ? ci.cost : ''}`;
    return `<span class="rc${have ? ' have' : ''}" title="${esc(ci && ci.name)} (${ci ? ci.cost : 0}g)">${itemIconHtml(c, 20)}<i>${badge}</i></span>`;
  }).join('<u>+</u>');
  return `<div class="ic-rec"><span class="lab">${esc(t('shop.requires'))}</span>${comp}<u>=</u><span class="rc fin">${itemIconHtml(it.id, 20)}</span></div>`;
}

export function shopItemCardHtml(id, items, gold) {
  const it = ITEMS[id];
  if (!it) return '';
  const plan = recipePlan(items, id);
  const cost = it.consumable ? it.cost : plan.cost;
  const stats = it.stats ? Object.entries(it.stats).map(([k, v]) => fmtShopStat(k, v)).join('') : '';
  const eff = it.effect ? `<div class="ic-pas">${hudIconHtml('active', 13, '#52e07a')}<span>Use: heal ${it.effect.heal || 0} HP, ${it.effect.mana || 0} mana over ${(it.effect.ms || 0) / 1000}s</span></div>` : '';
  const pas = it.passive ? `<div class="ic-pas">${hudIconHtml(it.active ? 'active' : 'passive', 13, it.active ? '#0ac8b9' : '#f0d58a')}<span>${esc(it.passive.desc)}</span></div>` : '';
  const into = !it.consumable && it.tier !== 'core' ? buildsInto(id) : [];
  const intoHtml = into.length
    ? `<div class="ic-rec"><span class="lab">${esc(t('shop.buildsInto'))}</span>${into.map((o) => `<span class="rc" title="${esc(ITEMS[o].name)}">${itemIconHtml(o, 20)}</span>`).join('')}</div>`
    : '';
  const tier = it.tier === 'consumable' ? 'CONSUMABLE' : it.tier === 'basic' ? 'BASIC' : 'CORE' + (it.group ? ' · ' + it.group.toUpperCase() : '');
  const desc = tText(`item.${id}`, it.desc || '');
  return `<div class="ic-h"><span class="e">${itemIconHtml(id, 30)}</span><div><div class="ic-n">${esc(it.name)}</div><div class="ic-t" style="color:${TIER_CSS[it.tier] || '#fff'}">${tier}</div></div><div class="ic-c">${statIconHtml('gold', 14, '#f0d58a')}<span>${cost}</span>${plan.discount ? ` <s>${it.cost}</s>` : ''}</div></div>`
    + (stats ? `<div class="ic-st">${stats}</div>` : '')
    + eff + pas + shopRecipeHtml(it, items) + intoHtml
    + `<div class="ic-d">${esc(desc)}</div>`;
}

// ── Shop Controller ──
const el = (parent, tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const toArr = (a) => (!a ? [] : Array.isArray(a) ? a : Array.from(a));
const SECTIONS = [
  ['consumable', 'SNACKS'],
  ['basic', 'BASIC GEAR'],
  ['core', 'CORE GEAR (COMBINE COMPONENTS)'],
];
const TABS = [
  ['all', 'ALL'],
  ['rec', 'RECOMMENDED'],
  ['consumable', 'SNACKS'],
  ['basic', 'BASIC'],
  ['core', 'CORE'],
];
const UNDO_MS = SELL_UNDO_MS > 0 ? SELL_UNDO_MS : 10000;

export function createShop({ root, source, toast = () => {}, tooltip = null }) {
  const panel = el(root, 'div', 'bsx-panel bsx-shop bsh-pop');
  panel.hidden = true;
  const head = el(panel, 'div', 'bsx-ph');
  const title = el(head, 'div', 'bsx-pt');
  const undoBtn = el(head, 'button', 'bsh-btn bsx-undo', `${hudIconHtml('undo', 14)}<span>UNDO</span>`);
  const closeBtn = el(head, 'button', 'bsh-btn bsx-close', `${hudIconHtml('close', 14)}<span>CLOSE</span>`);
  undoBtn.hidden = true;

  const tabBar = el(panel, 'div', 'bsx-tabs');
  const tabBtns = {};
  for (const [k, label] of TABS) {
    const b = el(tabBar, 'button', `bsh-btn bsx-tab${k === 'all' ? ' on' : ''}`, label);
    b.dataset.tab = k;
    tabBtns[k] = b;
  }

  const body = el(panel, 'div', 'bsx-shop-b');
  const left = el(body, 'div', 'bsx-shop-l');
  const right = el(body, 'div', 'bsx-shop-r');
  const detail = el(right, 'div', 'bsx-detail');
  const actRow = el(right, 'div', 'bsx-act');
  const invWrap = el(right, 'div', 'bsx-inv');
  const recWrap = el(right, 'div', 'bsx-rec');

  const nudge = el(root, 'button', 'bsx-nudge bsh-pop');
  nudge.hidden = true;

  let open = false, meRef = null, ctxRef = {}, selItem = '', selSlot = -1, activeTab = 'all';
  let sig = '', lastUndoSlot = -1, disposed = false;
  let prevItems = null, prevChamp = '', lastPointerType = 'mouse', nudgeItem = '', nudgeSig = '';
  let lastTitleHtml = '', lastUndoHtml = '';
  const localBoughtAt = [0, 0, 0, 0, 0, 0];
  const cleanup = [];
  const on = (tEl, ev, fn) => { tEl.addEventListener(ev, fn); cleanup.push(() => tEl.removeEventListener(ev, fn)); };
  const send = (type, msg) => { try { source.send(type, msg || {}); } catch (_) { /* closed */ } };

  const inv = () => (meRef ? toArr(meRef.items) : []);
  const boughtAt = (i) => {
    if (localBoughtAt[i]) return localBoughtAt[i];
    const b = meRef && (meRef._boughtAt || meRef.boughtAt);
    return b && b[i] ? b[i] : 0;
  };
  const undoable = (i) => { const b = boughtAt(i); return !!b && Date.now() - b <= UNDO_MS; };
  const refund = (i) => {
    const it = ITEMS[inv()[i]];
    if (!it) return 0;
    const b = boughtAt(i), now = Date.now();
    if (SELL_UNDO_MS > 0) return sellValue(it.cost, b, now);
    return b && now - b <= UNDO_MS ? it.cost : sellValue(it.cost, b, now);
  };
  const rowInfo = (id) => {
    const it = ITEMS[id], items = inv(), gold = meRef ? meRef.gold | 0 : 0;
    const plan = recipePlan(items, id), cost = it.consumable ? it.cost : plan.cost;
    const why = buyBlocker(items, id);
    return { it, cost, why, afford: gold >= cost, canShop: !!ctxRef.canShop, gold, plan };
  };
  const reason = (r) => (
    !r.canShop ? t('shop.returnShop')
      : r.why ? (r.why[0].toUpperCase() + r.why.slice(1))
        : r.gold < r.cost ? t('shop.needGold', { gold: r.cost - r.gold })
          : ''
  );

  function syncBoughtAt(me) {
    if (!me) { prevItems = null; prevChamp = ''; localBoughtAt.fill(0); return; }
    const cur = toArr(me.items);
    if (prevItems === null || (me.champ && me.champ !== prevChamp)) {
      prevChamp = me.champ || '';
      prevItems = cur.slice();
      localBoughtAt.fill(0);
      return;
    }
    const now = Date.now();
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const id = cur[i] || '';
      if (!id) localBoughtAt[i] = 0;
      else if (id !== (prevItems[i] || '')) localBoughtAt[i] = now;
    }
    prevItems = cur.slice();
  }

  function buy(id) {
    const r = rowInfo(id), why = reason(r);
    if (why) { AudioManager.failure?.(); toast(`[SHOP] ${why}`, '#ff8a8a'); return; }
    if (AudioManager.shopBuy) AudioManager.shopBuy();
    else AudioManager.reward?.();
    send('buy', { item: id });
    sig = '';
  }

  function sell(slot) {
    if (!ctxRef.canShop) { AudioManager.failure?.(); toast(`[SHOP] ${t('shop.returnSell')}`, '#ff8a8a'); return; }
    if (!inv()[slot]) return;
    if (AudioManager.shopSell) AudioManager.shopSell();
    else AudioManager.uiClick?.();
    send('sell', { slot });
    selSlot = -1;
    sig = '';
  }

  on(panel, 'pointerdown', (e) => { lastPointerType = e.pointerType || 'mouse'; });
  on(panel, 'click', (e) => {
    const tabEl = e.target.closest('[data-tab]');
    if (tabEl) {
      const nextTab = tabEl.dataset.tab;
      if (nextTab && nextTab !== activeTab) {
        activeTab = nextTab;
        for (const k in tabBtns) tabBtns[k].classList.toggle('on', k === activeTab);
        AudioManager.uiClick?.();
        sig = '';
        render();
      }
      return;
    }
    const pickNode = e.target.closest('[data-pick]');
    if (pickNode) {
      const pid = pickNode.dataset.pick;
      if (pid && ITEMS[pid]) { AudioManager.uiClick?.(); selItem = pid; selSlot = -1; sig = ''; render(); }
      return;
    }
    const tgt = e.target.closest('[data-act]');
    if (!tgt) return;
    const act = tgt.dataset.act, v = tgt.dataset.v;
    const pt = e.pointerType || lastPointerType;
    const touch = pt === 'touch' || pt === 'pen';
    if (act === 'close') { AudioManager.uiClick?.(); close(); return; }
    if (act === 'item') {
      selItem = v; selSlot = -1;
      if (touch) buy(v);
      else { AudioManager.uiClick?.(); sig = ''; }
      render();
    } else if (act === 'buy') { selItem = v; selSlot = -1; buy(v); render(); }
    else if (act === 'pick') { AudioManager.uiClick?.(); selItem = v; selSlot = -1; sig = ''; render(); }
    else if (act === 'slot') { AudioManager.uiClick?.(); selSlot = selSlot === Number(v) ? -1 : Number(v); sig = ''; render(); }
    else if (act === 'sell') sell(Number(v));
    else if (act === 'undo') { if (lastUndoSlot >= 0) sell(lastUndoSlot); }
  });
  on(panel, 'dblclick', (e) => {
    const tgt = e.target.closest('[data-act="item"]');
    if (!tgt) return;
    const v = tgt.dataset.v;
    if (!v) return;
    selItem = v; selSlot = -1; buy(v); render();
  });
  on(panel, 'contextmenu', (e) => {
    const tgt = e.target.closest('[data-act="slot"]');
    if (tgt) { e.preventDefault(); sell(Number(tgt.dataset.v)); }
  });
  on(panel, 'pointerover', (e) => {
    if (!tooltip || e.pointerType !== 'mouse') return;
    const tgt = e.target.closest('[data-act="item"],[data-act="buy"],[data-act="pick"],[data-pick],[data-act="slot"]');
    if (!tgt) { tooltip.hide(); return; }
    const id = tgt.dataset.pick || (tgt.dataset.act === 'slot' ? inv()[Number(tgt.dataset.v)] : tgt.dataset.v);
    if (id && ITEMS[id]) tooltip.show(shopItemCardHtml(id, inv(), 0), tgt);
    else tooltip.hide();
  });
  on(panel, 'pointerleave', () => tooltip && tooltip.hide());
  cleanup.push(onLangChange(() => { sig = ''; nudgeSig = ''; lastTitleHtml = ''; lastUndoHtml = ''; if (open) render(); else updateNudge(); }));
  closeBtn.onclick = () => { AudioManager.uiClick?.(); close(); };
  undoBtn.onclick = () => { if (lastUndoSlot >= 0) sell(lastUndoSlot); };
  nudge.onclick = () => { AudioManager.uiClick?.(); if (nudgeItem) selItem = nudgeItem; openIt(); };

  function recommended(me) {
    const d = me && CHAMPIONS[me.champ];
    return d && Array.isArray(d.build) ? d.build.filter((id) => ITEMS[id]) : [];
  }
  const owns = (id) => inv().includes(id);

  function wireRecipeClicks(showId) {
    const it = ITEMS[showId];
    if (!it) return;
    const recs = detail.querySelectorAll('.ic-rec');
    let ri = 0;
    if (it.recipe && recs[ri]) {
      const nodes = recs[ri].querySelectorAll('.rc:not(.fin)');
      it.recipe.forEach((cid, idx) => {
        const n = nodes[idx];
        if (n && ITEMS[cid]) { n.dataset.pick = cid; n.classList.add('rc-click'); }
      });
      ri++;
    }
    const into = !it.consumable && it.tier !== 'core' ? buildsInto(showId) : [];
    if (into.length && recs[ri]) {
      const nodes = recs[ri].querySelectorAll('.rc');
      into.forEach((oid, idx) => {
        const n = nodes[idx];
        if (n && ITEMS[oid]) { n.dataset.pick = oid; n.classList.add('rc-click'); }
      });
    }
  }

  function updateNudge() {
    if (open || !ctxRef.canShop || !meRef) { if (!nudge.hidden) nudge.hidden = true; return; }
    const items = inv(), gold = meRef.gold | 0;
    const rec = recommended(meRef);
    const nextRec = rec.find((id) => {
      if (owns(id) || buyBlocker(items, id)) return false;
      const it = ITEMS[id], cost = it.consumable ? it.cost : recipePlan(items, id).cost;
      return gold >= cost;
    }) || '';
    if (!nextRec) { if (!nudge.hidden) nudge.hidden = true; nudgeItem = ''; return; }
    const it = ITEMS[nextRec];
    nudgeItem = nextRec;
    const ns = `${nextRec}|${it.name}`;
    if (ns !== nudgeSig) {
      nudgeSig = ns;
      nudge.innerHTML = `${hudIconHtml('shop', 14, '#0ac8b9')}<span>BUY</span>${itemIconHtml(nextRec, 18)}<b>${esc(it.name)}</b><kbd>P</kbd>`;
    }
    if (nudge.hidden) nudge.hidden = false;
  }

  function render() {
    if (!open) return;
    const me = meRef, items = inv(), gold = me ? me.gold | 0 : 0, canShop = !!ctxRef.canShop, now = Date.now();
    let u = -1, ub = 0;
    items.forEach((id, i) => {
      const b = id ? boughtAt(i) : 0;
      if (b && now - b <= UNDO_MS && b > ub) { ub = b; u = i; }
    });
    lastUndoSlot = u;

    const rec = recommended(me);
    const nextRec = rec.find((id) => !owns(id) && !buyBlocker(items, id)) || '';
    if (!selItem && selSlot < 0) selItem = nextRec || 'mouse';
    const def = me && CHAMPIONS[me.champ];
    const rows = SHOP_ORDER.filter((id) => ITEMS[id]).map((id) => rowInfo(id));

    const titleHtml = `${hudIconHtml('shop', 16, '#f0d58a')}<span>${esc(t('shop.title'))}</span>`
      + `<span class="bsx-gold-pill">${statIconHtml('gold', 14, '#f0d58a')}<b>${gold}</b></span>`
      + (canShop ? '' : `<span class="bsx-away-tag">${esc(t('shop.outBase'))}</span>`);
    if (titleHtml !== lastTitleHtml) { lastTitleHtml = titleHtml; title.innerHTML = titleHtml; }

    if (undoBtn.hidden === (u >= 0)) undoBtn.hidden = u < 0;
    if (u >= 0) {
      const remS = Math.max(0, Math.ceil((UNDO_MS - (now - ub)) / 1000));
      const uh = `${hudIconHtml('undo', 14, '#52e07a')}<span>${esc(t('shop.undo'))}</span>${itemIconHtml(items[u], 16)}<b>+${refund(u)}g</b><small>(${remS}s)</small>`;
      if (uh !== lastUndoHtml) { lastUndoHtml = uh; undoBtn.innerHTML = uh; }
    }

    const s = [
      getLang(), activeTab, items.join(','),
      gold >= 0 ? rows.map((r) => (r.afford ? 1 : 0) + (r.why ? 'x' : '') + r.cost).join('') : '',
      canShop ? 1 : 0, selItem, selSlot, u, u >= 0 ? Math.floor((now - ub) / 1000) : '', me && me.champ,
    ].join('|');
    if (s === sig) return;
    sig = s;

    // Item grid filtered by activeTab
    let h = '';
    if (activeTab === 'rec') {
      const recRows = rows.filter((r) => rec.includes(r.it.id));
      h += `<div class="bsx-sec" style="color:#f0d58a">RECOMMENDED BUILD</div><div class="bsx-grid">`;
      for (const r of recRows) {
        const state = !canShop ? 'away' : r.why ? 'blocked' : r.afford ? 'ok' : 'poor', off = state !== 'ok';
        const got = owns(r.it.id);
        h += `<button class="bsh-btn bsx-it ${state}${off ? ' off' : ''}${selItem === r.it.id && selSlot < 0 ? ' sel' : ''} rec${r.it.active ? ' actv' : ''}" data-act="item" data-v="${r.it.id}">`
          + `<span class="e">${itemIconHtml(r.it.id, 24)}</span>`
          + `<span class="n">${esc(r.it.name)}</span>`
          + `<span class="c">${statIconHtml('gold', 12, '#f0d58a')}<span>${r.cost}</span>${r.plan.discount ? ' <s>' + r.it.cost + '</s>' : ''}</span>`
          + `<i class="star">${got ? hudIconHtml('check', 11, '#52e07a') : hudIconHtml('star', 11, '#f0d58a')}</i></button>`;
      }
      h += '</div>';
    } else {
      for (const [tier, label] of SECTIONS) {
        if (activeTab !== 'all' && activeTab !== tier) continue;
        h += `<div class="bsx-sec" style="color:${TIER_CSS[tier]}">${label}</div><div class="bsx-grid">`;
        for (const r of rows) {
          if (r.it.tier !== tier) continue;
          const state = !canShop ? 'away' : r.why ? 'blocked' : r.afford ? 'ok' : 'poor', off = state !== 'ok';
          const isRec = rec.includes(r.it.id), got = isRec && owns(r.it.id);
          h += `<button class="bsh-btn bsx-it ${state}${off ? ' off' : ''}${selItem === r.it.id && selSlot < 0 ? ' sel' : ''}${isRec ? ' rec' : ''}${r.it.active ? ' actv' : ''}" data-act="item" data-v="${r.it.id}">`
            + `<span class="e">${itemIconHtml(r.it.id, 24)}</span>`
            + `<span class="n">${esc(r.it.name)}</span>`
            + `<span class="c">${statIconHtml('gold', 12, '#f0d58a')}<span>${r.cost}</span>${r.plan.discount ? ' <s>' + r.it.cost + '</s>' : ''}</span>`
            + `${isRec ? `<i class="star">${got ? hudIconHtml('check', 11, '#52e07a') : hudIconHtml('star', 11, '#f0d58a')}</i>` : ''}</button>`;
        }
        h += '</div>';
      }
    }
    left.innerHTML = h;

    // Detail + buy/sell action
    const showId = selSlot >= 0 ? items[selSlot] : selItem;
    detail.innerHTML = showId ? shopItemCardHtml(showId, items, gold) : `<div class="ic-d">${esc(t('shop.pickHint'))}</div>`;
    if (showId) wireRecipeClicks(showId);

    const pct = Math.round((SELL_REFUND_PCT || 0.75) * 100);
    if (selSlot >= 0 && items[selSlot]) {
      actRow.innerHTML = `<button class="bsh-btn bsx-sellb" data-act="sell" data-v="${selSlot}">${statIconHtml('gold', 14, '#ffe1ad')}<span>${esc(t('shop.sell'))} +${refund(selSlot)}g${undoable(selSlot) ? ` (${esc(t('shop.undo'))})` : ` (${pct}%)`}</span></button>`;
    } else if (showId) {
      const r = rowInfo(showId), why = reason(r);
      actRow.innerHTML = `<button class="bsh-btn bsx-buyb${why ? ' off' : ''}" data-act="buy" data-v="${showId}">${hudIconHtml('shop', 14)}<span>${esc(t('shop.buy'))}</span>${statIconHtml('gold', 13, '#f0d58a')}<b>${r.cost}</b></button>`
        + (why ? `<div class="bsx-why">${esc(why)}</div>` : `<div class="bsx-hint">${esc(t('shop.hint'))}</div>`);
    } else {
      actRow.innerHTML = '';
    }

    // Inventory slots
    let ih = `<div class="lab">${esc(t('shop.inventory'))} ${items.filter(Boolean).length}/${INVENTORY_SLOTS} <small>(${esc(t('shop.sellHint'))})</small></div><div class="row">`;
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const it = ITEMS[items[i]];
      ih += it
        ? `<button class="bsx-slot on${selSlot === i ? ' sel' : ''}${undoable(i) ? ' undo' : ''}" data-act="slot" data-v="${i}">${itemIconHtml(it.id, 22)}<small>${refund(i)}g</small></button>`
        : '<div class="bsx-slot"></div>';
    }
    invWrap.innerHTML = ih + '</div>';

    // Recommended build strip
    const crest = me && me.champ ? champCrestSvg(me.champ, 18) : '';
    recWrap.innerHTML = rec.length
      ? `<div class="lab">${hudIconHtml('star', 12, '#f0d58a')}<span>${esc(t('shop.recommended'))}</span>${crest ? `<span class="rec-ch">${crest}${esc(def ? def.name : '')}</span>` : ''}</div>`
        + `<div class="row">${rec.map((id) => `<button class="bsx-slot rcm${owns(id) ? ' have' : ''}${id === nextRec ? ' next' : ''}" data-act="pick" data-v="${id}" title="${esc(ITEMS[id].name)}">${itemIconHtml(id, 22)}<small>${owns(id) ? hudIconHtml('check', 10, '#52e07a') : recipePlan(items, id).cost}</small></button>`).join('')}</div>`
        + (nextRec ? `<div class="bsx-next"><span>NEXT:</span>${itemIconHtml(nextRec, 15)}<b>${esc(ITEMS[nextRec].name)}</b></div>` : '')
      : '';
  }

  function close() { if (!open) return; open = false; panel.hidden = true; if (tooltip) tooltip.hide(); updateNudge(); }
  function openIt() { open = true; panel.hidden = false; nudge.hidden = true; sig = ''; selSlot = -1; render(); }

  return {
    update(me, ctx) { if (disposed) return; meRef = me || null; ctxRef = ctx || {}; syncBoughtAt(meRef); if (open) render(); else updateNudge(); },
    toggle() { if (open) close(); else openIt(); },
    open: openIt,
    close,
    isOpen: () => open,
    dispose() {
      disposed = true;
      cleanup.forEach((f) => { try { f(); } catch (_) { /* ignore */ } });
      panel.remove();
      nudge.remove();
    },
  };
}

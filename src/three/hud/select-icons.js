// src/three/hud/select-icons.js — Crisp inline SVG icon library and procedural champion crest generator
// for the 3D Champion Select interface. Zero raw emoji characters anywhere.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { spellIconRichHtml } from './augment-spell-icons.js';

function toHexColor(num, fallback = '#0ac8b9') {
  if (!Number.isFinite(num)) return fallback;
  return '#' + (num & 0xffffff).toString(16).padStart(6, '0');
}

function shadeHex(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

function mixHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return '#' + ((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0');
}

function resizeSvg(svg, size) {
  const s = Math.max(8, Math.round(Number(size) || 16));
  return svg
    .replace(/width="[^"]*"/, `width="${s}"`)
    .replace(/height="[^"]*"/, `height="${s}"`);
}

// Geometric MOBA lane emblems (18x18 viewBox, currentColor fill/stroke).
export const LANE_ICONS = {
  all: '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true"><rect x="2.2" y="2.2" width="5.4" height="5.4" rx="1" fill="currentColor"/><rect x="10.4" y="2.2" width="5.4" height="5.4" rx="1" fill="currentColor" opacity="0.72"/><rect x="2.2" y="10.4" width="5.4" height="5.4" rx="1" fill="currentColor" opacity="0.72"/><rect x="10.4" y="10.4" width="5.4" height="5.4" rx="1" fill="currentColor"/></svg>',

  top: '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true"><path d="M2.5 14.5V2.5H14.5L11.8 5.2H5.2V11.8L2.5 14.5Z" fill="currentColor"/><path d="M15.5 3.5V15.5H3.5L6.2 12.8H12.8V6.2L15.5 3.5Z" fill="currentColor" opacity="0.26"/><rect x="7.4" y="7.4" width="3.2" height="3.2" fill="currentColor" opacity="0.32"/></svg>',

  jungle: '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true"><path d="M9 15.8C9 11.4 6.7 7.6 2.8 5.4C3.5 9.6 5.6 12.8 9 15.8Z" fill="currentColor"/><path d="M9 15.8C9 11.4 11.3 7.6 15.2 5.4C14.5 9.6 12.4 12.8 9 15.8Z" fill="currentColor"/><path d="M9 13.8L7.1 7.6L9 2.2L10.9 7.6L9 13.8Z" fill="currentColor" opacity="0.92"/></svg>',

  mid: '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true"><path d="M2.5 11.6V2.5H11.6L9.4 4.7H4.7V9.4L2.5 11.6Z" fill="currentColor" opacity="0.26"/><path d="M15.5 6.4V15.5H6.4L8.6 13.3H13.3V8.6L15.5 6.4Z" fill="currentColor" opacity="0.26"/><path d="M3.2 14.8L12.4 3.2H15.2L5.8 14.8H3.2Z" fill="currentColor"/></svg>',

  bot: '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true"><path d="M2.5 14.5V2.5H14.5L11.8 5.2H5.2V11.8L2.5 14.5Z" fill="currentColor" opacity="0.26"/><path d="M15.5 3.5V15.5H3.5L6.2 12.8H12.8V6.2L15.5 3.5Z" fill="currentColor"/><rect x="7.4" y="7.4" width="3.2" height="3.2" fill="currentColor" opacity="0.32"/></svg>',

  support: '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true"><path d="M1.6 6.2L5.4 5.4L6.3 9.4L3.2 10.6L1.6 6.2Z" fill="currentColor" opacity="0.72"/><path d="M16.4 6.2L12.6 5.4L11.7 9.4L14.8 10.6L16.4 6.2Z" fill="currentColor" opacity="0.72"/><path d="M9 2.4L12.6 4.4V8.9C12.6 11.8 11 14 9 15.6C7 14 5.4 11.8 5.4 8.9V4.4L9 2.4Z" fill="currentColor"/></svg>',
};

// Office-perk summoner spell icons (24x24 viewBox, unmistakable silhouettes).
export const SPELL_ICONS = {
  // Alt+Tab: overlapping app windows + high-voltage blink bolt
  flash: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><rect x="2.5" y="4.5" width="11" height="9" rx="1.6" stroke="currentColor" stroke-width="1.7" opacity="0.45"/><line x1="2.5" y1="7.5" x2="13.5" y2="7.5" stroke="currentColor" stroke-width="1.5" opacity="0.45"/><rect x="8.5" y="9.5" width="12.5" height="10" rx="1.6" stroke="currentColor" stroke-width="1.8" opacity="0.82"/><path d="M15.8 3.2L9.4 12.4H13.8L12.2 20.8L19.6 10.8H14.9L15.8 3.2Z" fill="currentColor"/></svg>',

  // Coffee Break: steaming coffee mug with medical heal cross
  heal: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M4.5 9.5H16V16.8C16 18.8 14.4 20.4 12.4 20.4H8.1C6.1 20.4 4.5 18.8 4.5 16.8V9.5Z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.16"/><path d="M16 11.2H18.1C19.5 11.2 20.5 12.2 20.5 13.6C20.5 15 19.5 16 18.1 16H16" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M10.25 12.2V17.6M7.55 14.9H12.95" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7.6 6.8C7.6 5.4 8.9 5.2 8.9 3.6M11.6 6.8C11.6 5.4 12.9 5.2 12.9 3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/></svg>',

  // Overtime: triple speed chevrons + velocity streak
  ghost: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M3.2 6.8L8.4 12L3.2 17.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/><path d="M9 5.6L15.2 12L9 18.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.78"/><path d="M14.8 4.6L21.2 12L14.8 19.4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><line x1="2.5" y1="12" x2="10.2" y2="12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/></svg>',

  // Ctrl+Z: armored hexagonal shield with undo return arrow inside
  barrier: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M12 2.6L20 5.8V12C20 16.7 16.6 20 12 21.6C7.4 20 4 16.7 4 12V5.8L12 2.6Z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.16" stroke-linejoin="round"/><path d="M9.6 8.5L6.8 11.1L9.6 13.7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.6 11.1H13.4C15.1 11.1 16.3 12.2 16.3 13.7C16.3 15.2 15.1 16.3 13.4 16.3H10.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',

  // Escalate: sharp corporate-fire flame with upward escalation arrow
  ignite: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><path d="M12.4 2.5C14.8 5.6 18.8 8.3 18.8 13.4C18.8 17.6 15.8 21 11.8 21C7.9 21 5.2 17.9 5.2 14C5.2 11.4 6.5 9.1 8.2 7.4C8.1 9.2 8.9 10.3 10 10.8C9.8 7.6 10.8 4.8 12.4 2.5Z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.2" stroke-linejoin="round"/><path d="M12 17.8V10.6M9.4 13.2L12 10.4L14.6 13.2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',

  // kill -9: lethal precision crosshair pierced by a termination bolt
  smite: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="7.4" stroke="currentColor" stroke-width="1.8" opacity="0.8"/><line x1="12" y1="2.2" x2="12" y2="5.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="12" y1="18.4" x2="12" y2="21.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="2.2" y1="12" x2="5.6" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="18.4" y1="12" x2="21.8" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M13.6 6.4L8.8 12.6H12.2L10.6 17.8L15.4 11.4H12.1L13.6 6.4Z" fill="currentColor"/></svg>',
};

// General-purpose crisp inline UI vector icons (20x20 viewBox, default 16x16).
export const UI_ICONS = {
  lock: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="4.2" y="9" width="11.6" height="8.2" rx="1.6" stroke="currentColor" stroke-width="1.8"/><path d="M6.8 9V6.5C6.8 4.7 8.2 3.3 10 3.3C11.8 3.3 13.2 4.7 13.2 6.5V9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="13.1" r="1.2" fill="currentColor"/></svg>',

  unlock: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="4.2" y="9" width="11.6" height="8.2" rx="1.6" stroke="currentColor" stroke-width="1.8"/><path d="M6.8 9V6.3C6.8 4.5 8.2 3.2 10 3.2C11.4 3.2 12.5 4 12.9 5.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="13.1" r="1.2" fill="currentColor"/></svg>',

  search: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.3" stroke="currentColor" stroke-width="1.8"/><path d="M12.9 12.9L16.8 16.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',

  swap: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M4 7H15.5M12.5 4L15.8 7L12.5 10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 13H4.5M7.5 10L4.2 13L7.5 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',

  random: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="3.2" y="3.2" width="13.6" height="13.6" rx="2.4" stroke="currentColor" stroke-width="1.7"/><circle cx="7" cy="7" r="1.2" fill="currentColor"/><circle cx="13" cy="7" r="1.2" fill="currentColor"/><circle cx="10" cy="10" r="1.2" fill="currentColor"/><circle cx="7" cy="13" r="1.2" fill="currentColor"/><circle cx="13" cy="13" r="1.2" fill="currentColor"/></svg>',

  rotate: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M15.8 7.5A6.2 6.2 0 1 0 16 12.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M13 7.6H16.3V4.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',

  back: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M15.8 10H4.5M9.2 5.2L4.2 10L9.2 14.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',

  bot: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="3.6" y="6.4" width="12.8" height="9.4" rx="2.2" stroke="currentColor" stroke-width="1.7"/><line x1="10" y1="6.4" x2="10" y2="3.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="10" cy="2.8" r="1.1" fill="currentColor"/><circle cx="7.4" cy="10.8" r="1.2" fill="currentColor"/><circle cx="12.6" cy="10.8" r="1.2" fill="currentColor"/><line x1="7.5" y1="13.6" x2="12.5" y2="13.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',

  crown: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M2.8 14.8L4.2 6.4L7.8 9.6L10 4.6L12.2 9.6L15.8 6.4L17.2 14.8H2.8Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.2" stroke-linejoin="round"/><line x1="3.4" y1="16.8" x2="16.6" y2="16.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',

  user: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="6.6" r="3.2" stroke="currentColor" stroke-width="1.8"/><path d="M4.2 16.5C4.8 13.4 7.1 11.8 10 11.8C12.9 11.8 15.2 13.4 15.8 16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',

  copy: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="7" y="6.8" width="9.2" height="10" rx="1.5" stroke="currentColor" stroke-width="1.7"/><path d="M13 6.8V4.6C13 3.8 12.4 3.2 11.6 3.2H5.2C4.4 3.2 3.8 3.8 3.8 4.6V12.2C3.8 13 4.4 13.6 5.2 13.6H7" stroke="currentColor" stroke-width="1.7"/></svg>',

  link: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M8.4 11.6L11.6 8.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10.8 13.4L9 15.2C7.8 16.4 5.9 16.4 4.8 15.2C3.6 14.1 3.6 12.2 4.8 11L6.6 9.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M9.2 6.6L11 4.8C12.2 3.6 14.1 3.6 15.2 4.8C16.4 5.9 16.4 7.8 15.2 9L13.4 10.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',

  hat: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.6 13.4L6.4 6.2H13.6L15.4 13.4" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><line x1="2.4" y1="14.2" x2="17.6" y2="14.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><line x1="5.6" y1="11" x2="14.4" y2="11" stroke="currentColor" stroke-width="1.5"/></svg>',

  play: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M5.6 3.8L16.2 10L5.6 16.2V3.8Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',

  sandbox: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.8L16.6 6.4V13.6L10 17.2L3.4 13.6V6.4L10 2.8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M3.4 6.4L10 10L16.6 6.4M10 10V17.2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',

  globe: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6.8" stroke="currentColor" stroke-width="1.7"/><ellipse cx="10" cy="10" rx="3.1" ry="6.8" stroke="currentColor" stroke-width="1.5"/><line x1="3.4" y1="10" x2="16.6" y2="10" stroke="currentColor" stroke-width="1.5"/></svg>',

  room: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="3.2" y="3.8" width="13.6" height="12.4" rx="1.6" stroke="currentColor" stroke-width="1.7"/><line x1="3.2" y1="7.4" x2="16.8" y2="7.4" stroke="currentColor" stroke-width="1.5"/><circle cx="6" cy="5.6" r="0.8" fill="currentColor"/><circle cx="8.5" cy="5.6" r="0.8" fill="currentColor"/><path d="M6.8 10.6L8.8 12.2L6.8 13.8M10.4 13.8H13.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',

  check: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.2 10.4L8.2 14.4L15.8 6.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',

  warn: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 3.2L17.2 16H2.8L10 3.2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><line x1="10" y1="8" x2="10" y2="11.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14" r="0.95" fill="currentColor"/></svg>',

  close: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M5 5L15 15M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',

  spark: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.4L11.8 8.2L17.6 10L11.8 11.8L10 17.6L8.2 11.8L2.4 10L8.2 8.2L10 2.4Z" fill="currentColor"/></svg>',

  shield: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M10 2.6L16.2 5.2V10.1C16.2 13.8 13.5 16.5 10 17.8C6.5 16.5 3.8 13.8 3.8 10.1V5.2L10 2.6Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.16" stroke-linejoin="round"/></svg>',

  sword: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M15.8 3.2L16.8 4.2L9.4 11.6L8.4 10.6L15.8 3.2Z" fill="currentColor"/><path d="M6.4 9.6L10.4 13.6M4.2 15.8L7.8 12.2M3.6 16.4L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',

  range: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="5.6" stroke="currentColor" stroke-width="1.7"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/><line x1="10" y1="2.2" x2="10" y2="5.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><line x1="10" y1="14.8" x2="10" y2="17.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><line x1="2.2" y1="10" x2="5.2" y2="10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><line x1="14.8" y1="10" x2="17.8" y2="10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',

  speed: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M4.2 13.8A6.6 6.6 0 1 1 15.8 13.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10 11.6L13.8 7.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="10" cy="12" r="1.4" fill="currentColor"/></svg>',

  banSlash: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.9"/><line x1="4.8" y1="15.2" x2="15.2" y2="4.8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>',
};

// Unique 2-letter geometric monograms for all 36 champions.
const CHAMP_MONOGRAMS = {
  pixel: 'PI', stack: 'ST', ops: 'OP', tester: 'TE', zero: 'ZE', model: 'MD',
  guard: 'BK', cleaner: 'MP', courier: 'RU', embedded: 'VO', dev: 'PT', appdev: 'SW',
  sprint: 'SP', cache: 'CH', hr: 'HI', lint: 'LI', barista: 'BW', oncall: 'PG',
  lex: 'LX', closer: 'CS', growth: 'GR', wire: 'WI', indie: 'IN', mod: 'MO',
  ledger: 'LG', roadmap: 'RM', recruiter: 'RE', arch: 'AR', cloudy: 'CD', router: 'RT',
  em: 'EM', cabler: 'CB', viral: 'VI', clip: 'CP', ticket: 'TI', aide: 'AI',
};

// Micro lane glyph paths positioned inside the bottom badge of champCrestSvg (64x64 viewBox).
const CREST_LANE_GLYPH = {
  top: '<path d="M27.5 52.5V46.5H33.5L31.9 48.1H29.1V50.9L27.5 52.5Z" fill="#071018"/><path d="M36.5 47.5V53.5H30.5L32.1 51.9H34.9V49.1L36.5 47.5Z" fill="#071018" opacity="0.35"/>',
  jungle: '<path d="M32 54C32 51.4 30.6 49.2 28.2 47.8C28.7 50.3 29.9 52.2 32 54ZM32 54C32 51.4 33.4 49.2 35.8 47.8C35.3 50.3 34.1 52.2 32 54ZM32 52.6L30.9 49.1L32 46.2L33.1 49.1L32 52.6Z" fill="#071018"/>',
  mid: '<path d="M28.2 53L33.8 46.8H35.8L30.2 53H28.2Z" fill="#071018"/>',
  bot: '<path d="M36.5 47.5V53.5H30.5L32.1 51.9H34.9V49.1L36.5 47.5Z" fill="#071018"/><path d="M27.5 52.5V46.5H33.5L31.9 48.1H29.1V50.9L27.5 52.5Z" fill="#071018" opacity="0.35"/>',
  support: '<path d="M32 46.6L35 48.2V50.8C35 52.3 33.7 53.5 32 54.3C30.3 53.5 29 52.3 29 50.8V48.2L32 46.6Z" fill="#071018"/>',
};

/**
 * Generates a crisp, self-contained inline SVG hex crest portrait for any champion.
 * Uses explicit layered geometry (no shared SVG defs IDs) so multiple instances never collide.
 */
export function champCrestSvg(champId, size = 44) {
  const s = Math.max(20, Math.round(Number(size) || 44));
  const def = champId && CHAMPIONS[champId] ? CHAMPIONS[champId] : null;
  const accent = def ? toHexColor(def.color) : '#0ac8b9';
  const hi = mixHex(accent, '#ffffff', 0.34);
  const deep = mixHex('#071018', accent, 0.22);
  const rimDark = shadeHex(accent, 0.42);
  const lane = def?.lane || 'mid';
  const mono = CHAMP_MONOGRAMS[champId]
    || String(def?.name || champId || '??').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase()
    || '??';
  const laneMark = CREST_LANE_GLYPH[lane] || CREST_LANE_GLYPH.mid;

  return `<svg viewBox="0 0 64 64" width="${s}" height="${s}" fill="none" aria-hidden="true" style="display:block;flex-shrink:0">`
    + `<polygon points="32,2.5 57.5,17.2 57.5,46.8 32,61.5 6.5,46.8 6.5,17.2" fill="#060c14" stroke="${rimDark}" stroke-width="2.2"/>`
    + `<polygon points="32,5.6 54.8,18.8 54.8,45.2 32,58.4 9.2,45.2 9.2,18.8" fill="${deep}" stroke="${accent}" stroke-width="1.6"/>`
    + `<polygon points="32,6.4 53.8,19.1 32,33.5 10.2,19.1" fill="${accent}" fill-opacity="0.14"/>`
    + `<path d="M13 21.5L19 18M45 18L51 21.5M13 42.5L19 46M45 46L51 42.5" stroke="${hi}" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>`
    + `<text x="32" y="34.5" text-anchor="middle" dominant-baseline="central" fill="#f3f7fa" font-family="'Segoe UI',system-ui,sans-serif" font-weight="800" font-size="21" letter-spacing="1.2">${mono}</text>`
    + `<polygon points="32,43.2 40.2,47.8 40.2,54.6 32,59 23.8,54.6 23.8,47.8" fill="${accent}" stroke="#060c14" stroke-width="1.6"/>`
    + laneMark
    + `</svg>`;
}

/**
 * Returns a full-color painted inline SVG summoner spell card scaled cleanly to `size`.
 */
export function spellIconHtml(spellId, size = 24) {
  return spellIconRichHtml(spellId, size);
}

/**
 * Returns a crisp inline SVG lane emblem scaled cleanly to the requested pixel size.
 */
export function laneIconHtml(lane, size = 15) {
  const s = Math.max(10, Math.round(Number(size) || 15));
  const norm = lane === 'jg' ? 'jungle' : lane === 'sup' ? 'support' : lane;
  const key = norm && Object.hasOwn(LANE_ICONS, norm) ? norm : 'all';
  return resizeSvg(LANE_ICONS[key], s);
}

const ROLE_META = {
  top: { lane: 'top', label: 'TOP', color: '#f59e0b' },
  jg: { lane: 'jungle', label: 'JG', color: '#22c55e' },
  mid: { lane: 'mid', label: 'MID', color: '#a855f7' },
  bot: { lane: 'bot', label: 'BOT', color: '#38bdf8' },
  sup: { lane: 'support', label: 'SUP', color: '#f472b6' },
};

function normRoleKey(role) {
  const r = String(role || '').trim().toLowerCase();
  if (r === 'top') return 'top';
  if (r === 'jg' || r === 'jgl' || r === 'jungle') return 'jg';
  if (r === 'mid' || r === 'middle') return 'mid';
  if (r === 'bot' || r === 'adc' || r === 'bottom') return 'bot';
  if (r === 'sup' || r === 'supp' || r === 'support') return 'sup';
  return '';
}

/**
 * Returns a crisp Cyber-IDE vector lane icon badge for 'top' | 'jg' | 'mid' | 'bot' | 'sup'
 * using currentColor so callers control tint seamlessly. Zero raw emojis.
 */
export function roleIconHtml(role, size = 14) {
  const s = Math.max(10, Math.round(Number(size) || 14));
  const key = normRoleKey(role);
  const laneKey = key ? ROLE_META[key].lane : 'all';
  const svg = resizeSvg(LANE_ICONS[laneKey], s);
  return `<span class="bsi bs-role-ic" data-role="${key || 'all'}" style="display:inline-flex;align-items:center;justify-content:center;width:${s}px;height:${s}px;line-height:0;flex-shrink:0">${svg}</span>`;
}

/**
 * Returns a lane-colored role pill badge combining roleIconHtml with optional short label.
 */
export function roleBadgeHtml(roleTag, { size = 14, compact = false } = {}) {
  const key = normRoleKey(roleTag);
  if (!key) return '';
  const meta = ROLE_META[key];
  return `<span class="bs-role-badge" data-role="${key}" title="${meta.label}" style="display:inline-flex;align-items:center;gap:3px;color:${meta.color};font:800 10px/1 Consolas,monospace;letter-spacing:0.06em;flex-shrink:0">${roleIconHtml(key, size)}${compact ? '' : `<span>${meta.label}</span>`}</span>`;
}

const MASTERY_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const MASTERY_PALETTES = [
  // Lv 1: Intern (bronze)
  { outer: '#52341a', rim: '#b07d4f', hi: '#dfa976', core: '#19120c', facet: '#b07d4f', text: '#f6e4d0', pip: '#d9a473', wing: '', wingIn: '', crown: '', star: '' },
  // Lv 2: Junior Dev (forged bronze)
  { outer: '#613f1e', rim: '#c99c6b', hi: '#f1d4a7', core: '#1d150e', facet: '#c99c6b', text: '#fff0db', pip: '#f0c792', wing: '', wingIn: '', crown: '', star: '' },
  // Lv 3: Mid-Level (silver)
  { outer: '#475569', rim: '#cbd5e1', hi: '#f8fafc', core: '#0f1a26', facet: '#94a3b8', text: '#f8fafc', pip: '#e2e8f0', wing: '', wingIn: '', crown: '', star: '' },
  // Lv 4: Senior Dev (cyan-gold)
  { outer: '#7a5916', rim: '#d4aa4f', hi: '#f7df94', core: '#092029', facet: '#0ac8b9', text: '#ecfeff', pip: '#5ef2e6', wing: '#d4aa4f', wingIn: '#0ac8b9', crown: '', star: '' },
  // Lv 5: Staff Eng (forged gold-cyan)
  { outer: '#8c6010', rim: '#f5b841', hi: '#fff1b8', core: '#0b2530', facet: '#22d3ee', text: '#fffbeb', pip: '#fde047', wing: '#f5b841', wingIn: '#5ef2e6', crown: '', star: '' },
  // Lv 6: Principal (amethyst-gold)
  { outer: '#6b1d7d', rim: '#d946ef', hi: '#ffe394', core: '#1d0c2d', facet: '#f5b841', text: '#fff5d6', pip: '#f0abfc', wing: '#d946ef', wingIn: '#ffe394', crown: '#ffe394', star: '' },
  // Lv 7: Distinguished Architect (prismatic magenta-gold)
  { outer: '#7e166c', rim: '#ff3ef2', hi: '#ffe394', core: '#190a2a', facet: '#5ef2e6', text: '#ffffff', pip: '#ffe394', wing: '#ff3ef2', wingIn: '#5ef2e6', crown: '#ffe394', star: '#5ef2e6' },
];

/**
 * Generates a self-contained vector SVG Champion Mastery crest for levels 1..7.
 * Uses clean layered fills/strokes with zero <filter> tags, zero shared <defs> IDs,
 * and zero raw Unicode emojis so unlimited crests render safely anywhere in the DOM.
 */
export function masteryCrestSvg(level = 1, size = 24) {
  const lv = Math.max(1, Math.min(7, Math.floor(Number(level) || 1)));
  const s = Math.max(12, Math.round(Number(size) || 24));
  const p = MASTERY_PALETTES[lv - 1];
  const roman = MASTERY_ROMAN[lv - 1];

  let wings = '';
  if (lv >= 4) {
    wings = `<polygon points="13,22 2.5,16.5 6.8,30.5 3.5,38 13,36" fill="${p.outer}" stroke="${p.wing}" stroke-width="1.6" stroke-linejoin="round"/>`
      + `<polygon points="51,22 61.5,16.5 57.2,30.5 60.5,38 51,36" fill="${p.outer}" stroke="${p.wing}" stroke-width="1.6" stroke-linejoin="round"/>`
      + `<path d="M11.8 25.4L5.6 22.2L8.4 30.8M52.2 25.4L58.4 22.2L55.6 30.8" stroke="${p.wingIn}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (lv >= 6) {
      wings += `<polygon points="12.5,36.8 5,42.5 11.2,44.2 15.6,41.6" fill="${p.hi}" fill-opacity="0.88" stroke="${p.outer}" stroke-width="1.1" stroke-linejoin="round"/>`
        + `<polygon points="51.5,36.8 59,42.5 52.8,44.2 48.4,41.6" fill="${p.hi}" fill-opacity="0.88" stroke="${p.outer}" stroke-width="1.1" stroke-linejoin="round"/>`;
    }
  }

  let crown = '';
  if (lv >= 6) {
    crown = `<polygon points="22.5,11.6 25.8,4.6 32,9.2 38.2,4.6 41.5,11.6" fill="${p.crown}" stroke="${p.outer}" stroke-width="1.4" stroke-linejoin="round"/>`;
    if (lv >= 7) {
      crown += `<polygon points="32,1.6 35.2,5.6 32,9.4 28.8,5.6" fill="${p.star}" stroke="#ffffff" stroke-width="0.9" stroke-linejoin="round"/>`;
    }
  }

  const fontSize = roman.length >= 3 ? 13.5 : (roman.length === 2 ? 15.5 : 17);
  const pipCount = lv;
  const pipSpan = (pipCount - 1) * 5.2;
  let pips = '';
  for (let i = 0; i < pipCount; i++) {
    const px = +(32 - pipSpan / 2 + i * 5.2).toFixed(1);
    const py = +(49.4 + Math.abs(px - 32) * 0.14).toFixed(1);
    pips += `<polygon points="${px},${py - 2.1} ${px + 1.8},${py} ${px},${py + 2.1} ${px - 1.8},${py}" fill="${p.pip}" stroke="#060b12" stroke-width="0.65"/>`;
  }

  const innerRing = lv >= 6
    ? `<polygon points="32,10.2 50.8,21 50.8,43 32,53.8 13.2,43 13.2,21" fill="none" stroke="${p.hi}" stroke-width="1.35" opacity="0.9"/>`
    : '';
  const archStar = lv >= 7
    ? `<polygon points="32,15.5 34.4,19 32,22.5 29.6,19" fill="${p.star}" opacity="0.92"/>`
    : '';

  return `<svg viewBox="0 0 64 64" width="${s}" height="${s}" fill="none" aria-hidden="true" style="display:block;flex-shrink:0">`
    + wings
    + crown
    + `<polygon points="32,7.2 53.5,19.6 53.5,44.4 32,56.8 10.5,44.4 10.5,19.6" fill="#060c14" stroke="${p.outer}" stroke-width="2.4" stroke-linejoin="round"/>`
    + `<polygon points="32,9.8 51.2,20.9 51.2,43.1 32,54.2 12.8,43.1 12.8,20.9" fill="${p.core}" stroke="${p.rim}" stroke-width="2" stroke-linejoin="round"/>`
    + innerRing
    + `<polygon points="32,10.8 50,21.2 32,33 14,21.2" fill="${p.facet}" fill-opacity="0.18"/>`
    + `<polygon points="32,17.5 44.5,24.7 44.5,39.3 32,46.5 19.5,39.3 19.5,24.7" fill="#060b12" fill-opacity="0.45" stroke="${p.hi}" stroke-opacity="0.52" stroke-width="1.15"/>`
    + archStar
    + `<text x="32" y="33" text-anchor="middle" dominant-baseline="central" fill="${p.text}" font-family="'Segoe UI',system-ui,sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="0.4">${roman}</text>`
    + pips
    + `</svg>`;
}

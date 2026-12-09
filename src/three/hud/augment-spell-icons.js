// src/three/hud/augment-spell-icons.js - Bespoke painted 48x48 Code Augment (26) and Summoner Spell (6) SVG emblems.
// Tier-coded metallic frames (Silver/common, Gold/rare, Prismatic/epic), synergy corner pips, unique baug-*/bsp-* defs IDs,
// zero SVG filter tags, and zero raw Unicode emojis.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

const _svgUriCache = new Map();
const _iconHtmlCache = new Map();

function svgDataUriCached(group, key, rawSvg) {
  const ck = `${group}:${key}`;
  let uri = _svgUriCache.get(ck);
  if (uri === undefined) {
    const raw = String(rawSvg || '');
    const withNs = /\bxmlns=/i.test(raw)
      ? raw
      : raw.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}`;
    _svgUriCache.set(ck, uri);
  }
  return uri;
}

function synergyPip(synergy) {
  if (synergy === 'cascade_overflow') {
    return (
      `<g>` +
        `<circle cx="40.5" cy="7.5" r="4.2" fill="#431407" stroke="#fb923c" stroke-width="1"/>` +
        `<polygon points="40.5,4.4 43.3,7.5 40.5,10.6 37.7,7.5" fill="#fde047" stroke="#ea580c" stroke-width="0.65"/>` +
        `<circle cx="40.5" cy="7.5" r="0.95" fill="#ffffff"/>` +
      `</g>`
    );
  }
  if (synergy === 'immortal_hotfix') {
    return (
      `<g>` +
        `<circle cx="40.5" cy="7.5" r="4.2" fill="#064e3b" stroke="#6ee7b7" stroke-width="1"/>` +
        `<path d="M40.5 4.8V10.2M37.8 7.5H43.2" stroke="#fef08a" stroke-width="1.65" stroke-linecap="round"/>` +
        `<path d="M40.5 5.4V9.6M38.4 7.5H42.6" stroke="#ecfdf5" stroke-width="0.7" stroke-linecap="round"/>` +
      `</g>`
    );
  }
  if (synergy === 'shadow_ops') {
    return (
      `<g>` +
        `<circle cx="40.5" cy="7.5" r="4.2" fill="#1e1b4b" stroke="#22d3ee" stroke-width="1"/>` +
        `<polygon points="40.5,4.5 43.2,7.5 40.5,10.5 37.8,7.5" fill="#c084fc" stroke="#22d3ee" stroke-width="0.65"/>` +
        `<circle cx="40.5" cy="7.5" r="0.9" fill="#ecfeff"/>` +
      `</g>`
    );
  }
  return '';
}

function augmentCard(id, tier, synergy, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, cx = 24, cy = 24 } = palette;
  const p = `baug-${id}`;

  let rimStops;
  let bevelStops;
  let extraFrameDefs = '';
  let outerHalo = '';
  let frameAccent = '';
  let cornerStuds = '';
  let strokeW = '1.55';

  if (tier === 'prismatic') {
    strokeW = '1.8';
    rimStops =
      `<stop offset="0%" stop-color="#22d3ee"/>` +
      `<stop offset="26%" stop-color="#fef08a"/>` +
      `<stop offset="52%" stop-color="#f472b6"/>` +
      `<stop offset="76%" stop-color="#a855f7"/>` +
      `<stop offset="100%" stop-color="#fbbf24"/>`;
    bevelStops =
      `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.74"/>` +
      `<stop offset="50%" stop-color="#22d3ee" stop-opacity="0.48"/>` +
      `<stop offset="100%" stop-color="#f472b6" stop-opacity="0.65"/>`;
    extraFrameDefs =
      `<linearGradient id="${p}-pip" x1="0" y1="0" x2="1" y2="1">` +
        `<stop offset="0%" stop-color="#fef08a"/>` +
        `<stop offset="50%" stop-color="#f472b6"/>` +
        `<stop offset="100%" stop-color="#22d3ee"/>` +
      `</linearGradient>`;
    outerHalo = `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="#22d3ee" stroke-opacity="0.34" stroke-width="1"/>`;
    const stud = (x, y) =>
      `<polygon points="${x},${y - 3} ${x + 3},${y} ${x},${y + 3} ${x - 3},${y}" fill="#22d3ee" fill-opacity="0.32"/>` +
      `<polygon points="${x},${y - 2} ${x + 2},${y} ${x},${y + 2} ${x - 2},${y}" fill="url(#${p}-pip)" stroke="#fef9c3" stroke-width="0.55"/>` +
      `<circle cx="${x}" cy="${y}" r="0.65" fill="#ffffff"/>`;
    cornerStuds = stud(6.5, 6.5) + stud(41.5, 6.5) + stud(6.5, 41.5) + stud(41.5, 41.5);
  } else if (tier === 'gold') {
    strokeW = '1.65';
    rimStops =
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#c44dff"/>`;
    bevelStops =
      `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.5"/>` +
      `<stop offset="48%" stop-color="#f59e0b" stop-opacity="0.18"/>` +
      `<stop offset="100%" stop-color="#3b0764" stop-opacity="0.36"/>`;
    frameAccent =
      `<path d="M5.6 9.4V6.6C5.6 6.05 6.05 5.6 6.6 5.6H9.4M42.4 38.6V41.4C42.4 41.95 41.95 42.4 41.4 42.4H38.6M9.4 42.4H6.6C6.05 42.4 5.6 41.95 5.6 41.4V38.6" stroke="#fde047" stroke-opacity="0.44" stroke-width="0.95" stroke-linecap="round"/>` +
      `<path d="M19.2 3.3L24 6.1L28.8 3.3" fill="#451a03" fill-opacity="0.65" stroke="#fef08a" stroke-width="0.95" stroke-linejoin="round"/>`;
  } else {
    rimStops =
      `<stop offset="0%" stop-color="#f1f5f9"/>` +
      `<stop offset="50%" stop-color="#94a3b8"/>` +
      `<stop offset="100%" stop-color="#38bdf8"/>`;
    bevelStops =
      `<stop offset="0%" stop-color="#f8fafc" stop-opacity="0.34"/>` +
      `<stop offset="46%" stop-color="#38bdf8" stop-opacity="0.12"/>` +
      `<stop offset="100%" stop-color="#020617" stop-opacity="0.32"/>`;
    frameAccent =
      `<path d="M5.5 9V6.5C5.5 5.95 5.95 5.5 6.5 5.5H9M39 5.5H41.5C42.05 5.5 42.5 5.95 42.5 6.5V9M42.5 39V41.5C42.5 42.05 42.05 42.5 41.5 42.5H39M9 42.5H6.5C5.95 42.5 5.5 42.05 5.5 41.5V39" stroke="#38bdf8" stroke-opacity="0.38" stroke-width="0.9" stroke-linecap="round"/>`;
  }

  return (
    `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="${p}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="${bg0}"/>` +
      `<stop offset="52%" stop-color="${bg1}"/>` +
      `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="${p}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="${glow0}" stop-opacity="${tier === 'prismatic' ? '0.6' : '0.52'}"/>` +
      `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.22"/>` +
      `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="${p}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
      rimStops +
    `</linearGradient>` +
    `<linearGradient id="${p}-bevel" x1="3" y1="3" x2="44" y2="44" gradientUnits="userSpaceOnUse">` +
      bevelStops +
    `</linearGradient>` +
    extraFrameDefs +
    extraDefs +
    `</defs>` +
    outerHalo +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#${p}-bg)" stroke="url(#${p}-rim)" stroke-width="${strokeW}"/>` +
    `<rect x="2.5" y="2.5" width="43" height="43" rx="7.1" fill="url(#${p}-glow)"/>` +
    `<rect x="3.2" y="3.2" width="41.6" height="41.6" rx="6.3" stroke="url(#${p}-bevel)" stroke-width="0.95"/>` +
    frameAccent +
    body +
    cornerStuds +
    synergyPip(synergy) +
    `</svg>`
  );
}

function spellCard(id, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, rim0, rim1, rim2, ring = rim0, cx = 24, cy = 24 } = palette;
  const p = `bsp-${id}`;
  return (
    `<svg viewBox="0 0 48 48" width="28" height="28" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="${p}-bg" x1="3" y1="2" x2="45" y2="46" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="${bg0}"/>` +
      `<stop offset="54%" stop-color="${bg1}"/>` +
      `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="${p}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.58"/>` +
      `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.24"/>` +
      `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="${p}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="${rim0}"/>` +
      `<stop offset="52%" stop-color="${rim1}"/>` +
      `<stop offset="100%" stop-color="${rim2}"/>` +
    `</linearGradient>` +
    `<linearGradient id="${p}-bevel" x1="3" y1="3" x2="44" y2="44" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.34"/>` +
      `<stop offset="48%" stop-color="${rim0}" stop-opacity="0.14"/>` +
      `<stop offset="100%" stop-color="#020617" stop-opacity="0.32"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#${p}-bg)" stroke="url(#${p}-rim)" stroke-width="1.65"/>` +
    `<rect x="2.5" y="2.5" width="43" height="43" rx="7.1" fill="url(#${p}-glow)"/>` +
    `<rect x="3.2" y="3.2" width="41.6" height="41.6" rx="6.3" stroke="url(#${p}-bevel)" stroke-width="0.9"/>` +
    `<circle cx="24" cy="24" r="18.5" stroke="${ring}" stroke-opacity="0.26" stroke-width="1.15"/>` +
    `<circle cx="24" cy="24" r="15.4" stroke="${ring}" stroke-opacity="0.16" stroke-width="0.85" stroke-dasharray="5 3.2"/>` +
    `<path d="M24 4.2V6.6M24 41.4V43.8M4.2 24H6.6M41.4 24H43.8" stroke="${rim0}" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round"/>` +
    body +
    `</svg>`
  );
}

// ---------------------------------------------------------------------------
// 26 Code Augment Emblems (matching every key in shared/moba/augments.js)
// ---------------------------------------------------------------------------
export const AUGMENT_ICONS = {
  // 1. Chain Reaction (rare/Gold, Cascade Overflow): exploding molten amber-violet code block triggering radial blast rings to bug nodes
  chain_reaction: augmentCard(
    'chain_reaction',
    'gold',
    'cascade_overflow',
    { bg0: '#2e1326', bg1: '#1a0a1e', bg2: '#09040e', glow0: '#f59e0b', glow1: '#a855f7', cx: 23, cy: 25 },
    `<linearGradient id="baug-chain_reaction-blk" x1="15" y1="15" x2="32" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="45%" stop-color="#fb923c"/>` +
      `<stop offset="100%" stop-color="#c026d3"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-chain_reaction-bug" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="#fda4af"/>` +
      `<stop offset="55%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>`,
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<polygon points="23,13 32,19 29,31 17,31 14,19" fill="#03060e"/>` +
      `<circle cx="11.5" cy="14" r="4.2" fill="#03060e"/>` +
      `<circle cx="36" cy="34.5" r="4.4" fill="#03060e"/>` +
    `</g>` +
    // Cascading radial blast rings
    `<circle cx="23.5" cy="24.5" r="14.5" stroke="#fb923c" stroke-opacity="0.34" stroke-width="1.4" stroke-dasharray="4 2.5"/>` +
    `<circle cx="23.5" cy="24.5" r="10.2" stroke="#fde047" stroke-opacity="0.55" stroke-width="1.3"/>` +
    // Chain arcs linking central explosion to adjacent bug nodes
    `<path d="M18 19.5L13 15.5M29 29L34 33" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M18 19.5L13 15.5M29 29L34 33" stroke="#f97316" stroke-width="3.6" stroke-linecap="round" opacity="0.32"/>` +
    // Central fracturing molten code block
    `<polygon points="23.5,12.5 31.8,17.2 31.8,26.6 23.5,31.4 15.2,26.6 15.2,17.2" fill="url(#baug-chain_reaction-blk)" stroke="#2e1065" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M20.4 18.8C19 18.8 18.6 19.7 18.6 21C18.6 21.8 18 22.2 17.3 22.2C18 22.2 18.6 22.6 18.6 23.4C18.6 24.7 19 25.6 20.4 25.6M26.6 18.8C28 18.8 28.4 19.7 28.4 21C28.4 21.8 29 22.2 29.7 22.2C29 22.2 28.4 22.6 28.4 23.4C28.4 24.7 28 25.6 26.6 25.6" stroke="#2e1065" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M23.5 14.2L25.2 19.5L30.2 18.4L26.2 22.4L29.5 27L24 24.4L21.5 29.2L21.6 23.8L16.6 23.2L21.4 20.6Z" fill="#fffbeb" fill-opacity="0.72"/>` +
    // Adjacent crimson bug nodes jolted by blast
    `<g>` +
      `<ellipse cx="11.5" cy="14" rx="3.4" ry="4" fill="url(#baug-chain_reaction-bug)" stroke="#450a0a" stroke-width="1"/>` +
      `<path d="M11.5 10.5V17.5M8.2 12.6L6.6 11.6M8 15.2L6.6 16.2M14.8 12.6L16.4 11.6" stroke="#fecaca" stroke-width="1" stroke-linecap="round"/>` +
    `</g>` +
    `<g>` +
      `<ellipse cx="36" cy="34.5" rx="3.6" ry="4.2" fill="url(#baug-chain_reaction-bug)" stroke="#450a0a" stroke-width="1"/>` +
      `<path d="M36 30.8V38.2M32.4 33L30.8 32M39.6 33L41.2 32M39.6 36L41.2 37" stroke="#fecaca" stroke-width="1" stroke-linecap="round"/>` +
    `</g>` +
    `<circle cx="14.5" cy="33.5" r="1.4" fill="#fef08a"/>` +
    `<circle cx="32.5" cy="14.5" r="1.2" fill="#f0abfc"/>`
  ),

  // 2. Last Stand (rare/Gold, Immortal Hotfix): cracked gilded-steel tower shield blazing with crimson-gold low-HP fortification core
  last_stand: augmentCard(
    'last_stand',
    'gold',
    'immortal_hotfix',
    { bg0: '#2d1220', bg1: '#190b1b', bg2: '#09040d', glow0: '#ef4444', glow1: '#fbbf24', cx: 24, cy: 25 },
    `<linearGradient id="baug-last_stand-shd" x1="11" y1="9" x2="37" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="32%" stop-color="#94a3b8"/>` +
      `<stop offset="72%" stop-color="#475569"/>` +
      `<stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-last_stand-trim" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="52%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<radialGradient id="baug-last_stand-core" cx="24" cy="24" r="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="40%" stop-color="#fbbf24"/>` +
      `<stop offset="80%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#7f1d1d" stop-opacity="0"/>` +
    `</radialGradient>`,
    `<path d="M24 9.5L36.5 14V24.5C36.5 32.5 31.2 37.8 24 40.5C16.8 37.8 11.5 32.5 11.5 24.5V14L24 9.5Z" transform="translate(1.2 1.8)" fill="#03060e" opacity="0.62"/>` +
    // Tower shield body with gilded steel trim
    `<path d="M24 9.2L36.4 13.8V24.4C36.4 32.2 31.1 37.6 24 40.2C16.9 37.6 11.6 32.2 11.6 24.4V13.8L24 9.2Z" fill="url(#baug-last_stand-shd)" stroke="url(#baug-last_stand-trim)" stroke-width="2" stroke-linejoin="round"/>` +
    // Inner dark bevel plate
    `<path d="M24 12.2L33.4 15.6V24C33.4 30.2 29.4 34.4 24 36.8C18.6 34.4 14.6 30.2 14.6 24V15.6L24 12.2Z" fill="#0f172a" fill-opacity="0.45" stroke="#cbd5e1" stroke-opacity="0.4" stroke-width="0.9"/>` +
    // Blazing crimson-gold fortification core glow
    `<circle cx="24" cy="24.2" r="9.2" fill="url(#baug-last_stand-core)"/>` +
    // Battle cracks radiating outward with molten glow
    `<path d="M13.6 18.2L18.4 21.4L21.5 23.2M34.2 19.6L29.4 22.4L26.5 23.6M24 37.8L23 31.5L24.5 27.6M16.4 31.8L20.8 27.4" stroke="#450a0a" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M13.6 18.2L18.4 21.4L21.5 23.2M34.2 19.6L29.4 22.4L26.5 23.6M24 37.8L23 31.5L24.5 27.6M16.4 31.8L20.8 27.4" stroke="#fde047" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Unbreakable diamond core
    `<polygon points="24,18 28.8,24 24,30 19.2,24" fill="#ef4444" stroke="#fef08a" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<polygon points="24,20.4 26.6,24 24,27.6 21.4,24" fill="#fffbeb"/>` +
    // Top specular highlight
    `<path d="M14.2 14.6L24 11L31.4 13.7" stroke="#fef9c3" stroke-width="1.15" stroke-linecap="round" opacity="0.85"/>`
  ),

  // 3. Overload (rare/Gold, Cascade Overflow): 4 glowing amber-violet stack pips where 4th erupts in towering lightning bolt
  overload: augmentCard(
    'overload',
    'gold',
    'cascade_overflow',
    { bg0: '#2b1336', bg1: '#170a24', bg2: '#080410', glow0: '#fbbf24', glow1: '#c084fc', cx: 29, cy: 23 },
    `<linearGradient id="baug-overload-bolt" x1="25" y1="8" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="30%" stop-color="#fef08a"/>` +
      `<stop offset="70%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-overload-pip" x1="8" y1="24" x2="26" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e9d5ff"/>` +
      `<stop offset="55%" stop-color="#a855f7"/>` +
      `<stop offset="100%" stop-color="#581c87"/>` +
    `</linearGradient>`,
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M33 8.5L22.5 23H29L25.5 38.5L38 20.5H31.2L33 8.5Z" fill="#03060e"/>` +
      `<rect x="7.8" y="30" width="5.5" height="9" rx="1.6" fill="#03060e"/>` +
      `<rect x="14.8" y="25.5" width="5.5" height="13.5" rx="1.6" fill="#03060e"/>` +
      `<rect x="21.8" y="20.5" width="5.5" height="18.5" rx="1.6" fill="#03060e"/>` +
    `</g>` +
    // Rising 1-2-3 charged stack bars
    `<rect x="7.8" y="29.8" width="5.4" height="9.2" rx="1.5" fill="url(#baug-overload-pip)" stroke="#1e1b4b" stroke-width="1.1"/>` +
    `<rect x="14.6" y="25.2" width="5.4" height="13.8" rx="1.5" fill="url(#baug-overload-pip)" stroke="#1e1b4b" stroke-width="1.1"/>` +
    `<rect x="21.4" y="20.2" width="5.4" height="18.8" rx="1.5" fill="url(#baug-overload-pip)" stroke="#fef08a" stroke-width="1.1"/>` +
    `<path d="M9.4 31.6V37.2M16.2 27.2V37.2M23 22.2V37.2" stroke="#f5d0fe" stroke-width="1" stroke-linecap="round" opacity="0.8"/>` +
    // Energy surge connecting 3rd bar to 4th supercharged bolt
    `<path d="M27 25.5L31.5 21.5" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>` +
    // 4th pip erupting as towering supercharged gold-white lightning bolt
    `<path d="M33.2 8.2L23.2 22.8H29.6L26 39.2L38.8 20.4H31.8L33.2 8.2Z" stroke="#f59e0b" stroke-width="3.2" stroke-linejoin="round" opacity="0.34"/>` +
    `<path d="M33.2 8.2L23.2 22.8H29.6L26 39.2L38.8 20.4H31.8L33.2 8.2Z" fill="url(#baug-overload-bolt)" stroke="#451a03" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M32 11.4L26.2 21.2H31.4L28.8 33.4" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>` +
    // Electric arcs & sparks
    `<path d="M12.5 16.5L15.4 14.5L14.2 18.2L17.4 16.4" stroke="#e9d5ff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="38.2" cy="31.8" r="1.4" fill="#fef08a"/>` +
    `<circle cx="19.2" cy="12.6" r="1.2" fill="#c084fc"/>`
  ),

  // 4. Execution Protocol (common/Silver): silver-cyan sniper guillotine reticle slicing depleted red HP bar
  execution_protocol: augmentCard(
    'execution_protocol',
    'silver',
    '',
    { bg0: '#142336', bg1: '#0c1524', bg2: '#050912', glow0: '#38bdf8', glow1: '#ef4444', cx: 24, cy: 23 },
    `<linearGradient id="baug-execution_protocol-bld" x1="12" y1="8" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="45%" stop-color="#bae6fd"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-execution_protocol-hp" x1="10" y1="32" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb7185"/>` +
      `<stop offset="55%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>`,
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<circle cx="24" cy="21.5" r="11" stroke="#03060e" stroke-width="3"/>` +
      `<rect x="8.5" y="32" width="31" height="7" rx="2" fill="#03060e"/>` +
    `</g>` +
    // Low red segmented HP bar at bottom being sliced
    `<rect x="8.5" y="32" width="31" height="6.8" rx="1.8" fill="#0f172a" stroke="#64748b" stroke-width="1.15"/>` +
    `<rect x="10.2" y="33.5" width="9.8" height="3.8" rx="0.8" fill="url(#baug-execution_protocol-hp)"/>` +
    `<path d="M16 32.5V38.3M22.5 32.5V38.3M29 32.5V38.3" stroke="#1e293b" stroke-width="1"/>` +
    // Precision silver-cyan sniper reticle
    `<circle cx="24" cy="20.5" r="10.8" stroke="#94a3b8" stroke-width="2" fill="#0c1524" fill-opacity="0.45"/>` +
    `<circle cx="24" cy="20.5" r="6.8" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="3.5 2"/>` +
    `<path d="M24 7.2V12.5M24 28.5V32M10.5 20.5H15.8M32.2 20.5H37.5" stroke="#e2e8f0" stroke-width="1.65" stroke-linecap="round"/>` +
    // Guillotine cyber slash slicing through reticle & 25% HP threshold
    `<path d="M34.2 9.2L15.4 39.2L19.4 39.2L37.4 11.4Z" fill="url(#baug-execution_protocol-bld)" stroke="#0c4a6e" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M34.4 10.6L17.4 37.8" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>` +
    // Impact spark right on the 25% threshold
    `<path d="M20.2 31.2L21.3 33.4L23.5 34.5L21.3 35.6L20.2 37.8L19.1 35.6L16.9 34.5L19.1 33.4Z" fill="#e0f2fe"/>` +
    `<circle cx="24" cy="20.5" r="2.2" fill="#ef4444" stroke="#f8fafc" stroke-width="0.9"/>`
  ),

  // 5. Emergency Patch (rare/Gold, Immortal Hotfix): emerald-gold adhesive cyber-bandage sealing fractured heart circuit board
  emergency_patch: augmentCard(
    'emergency_patch',
    'gold',
    'immortal_hotfix',
    { bg0: '#132a24', bg1: '#0c1b1d', bg2: '#050b0e', glow0: '#34d399', glow1: '#fbbf24', cx: 24, cy: 24 },
    `<linearGradient id="baug-emergency_patch-hrt" x1="11" y1="11" x2="36" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb7185"/>` +
      `<stop offset="50%" stop-color="#dc2626"/>` +
      `<stop offset="100%" stop-color="#450a0a"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-emergency_patch-bnd" x1="12" y1="14" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d1fae5"/>` +
      `<stop offset="42%" stop-color="#10b981"/>` +
      `<stop offset="82%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#065f46"/>` +
    `</linearGradient>`,
    `<path d="M24 38.6C24 38.6 10.5 30 10.5 20C10.5 15.2 14.1 11.8 18.4 11.8C21 11.8 23 13.2 24 15.2C25 13.2 27 11.8 29.6 11.8C33.9 11.8 37.5 15.2 37.5 20C37.5 30 24 38.6 24 38.6Z" transform="translate(1.2 1.8)" fill="#03060e" opacity="0.6"/>` +
    // Heart-shaped circuit board
    `<path d="M24 38.2C24 38.2 10.5 29.6 10.5 19.8C10.5 15 14.1 11.6 18.4 11.6C21 11.6 23 13 24 15C25 13 27 11.6 29.6 11.6C33.9 11.6 37.5 15 37.5 19.8C37.5 29.6 24 38.2 24 38.2Z" fill="url(#baug-emergency_patch-hrt)" stroke="#2e0712" stroke-width="1.35" stroke-linejoin="round"/>` +
    // PCB traces on heart surface
    `<path d="M14.5 19.5H17.5L19.5 17.5M32.5 22H29.5L27.5 24M19.5 31.2V28.4" stroke="#fca5a5" stroke-opacity="0.55" stroke-width="1.05" stroke-linecap="round"/>` +
    `<circle cx="14.5" cy="19.5" r="1.1" fill="#fde047"/>` +
    `<circle cx="32.5" cy="22" r="1.1" fill="#fde047"/>` +
    // Fracture seam across the heart
    `<path d="M24 15L22.2 20L25.6 23.6L23 28.4L24.4 33.8" stroke="#1f050a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Diagonal emerald-and-gold adhesive cyber patch sealing the fracture
    `<g transform="rotate(-34 24 24.5)">` +
      `<rect x="11.5" y="19.5" width="25" height="10" rx="4.6" fill="#03060e" opacity="0.45" transform="translate(0.9 1.3)"/>` +
      `<rect x="11.5" y="19.5" width="25" height="10" rx="4.6" fill="url(#baug-emergency_patch-bnd)" stroke="#064e3b" stroke-width="1.2"/>` +
      `<rect x="19" y="20.6" width="10" height="7.8" rx="1.8" fill="#fef9c3" fill-opacity="0.88" stroke="#047857" stroke-width="0.85"/>` +
      `<path d="M24 22.1V26.9M21.6 24.5H26.4" stroke="#059669" stroke-width="1.75" stroke-linecap="round"/>` +
      `<circle cx="15" cy="23" r="0.85" fill="#064e3b"/><circle cx="15" cy="26" r="0.85" fill="#064e3b"/>` +
      `<circle cx="33" cy="23" r="0.85" fill="#064e3b"/><circle cx="33" cy="26" r="0.85" fill="#064e3b"/>` +
    `</g>` +
    // Restorative emerald-gold sparkles
    `<path d="M12.5 31.5V35.5M10.5 33.5H14.5" stroke="#6ee7b7" stroke-width="1.4" stroke-linecap="round"/>` +
    `<circle cx="35.2" cy="14.8" r="1.2" fill="#fef08a"/>`
  ),

  // 6. Crowd Control (common/Silver): interlocking frost-silver cyber shackles bound by crackling cyan amplification spark
  crowd_control: augmentCard(
    'crowd_control',
    'silver',
    '',
    { bg0: '#13273b', bg1: '#0c1828', bg2: '#050a14', glow0: '#38bdf8', glow1: '#94a3b8', cx: 24, cy: 24 },
    `<linearGradient id="baug-crowd_control-lk" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="45%" stop-color="#cbd5e1"/>` +
      `<stop offset="85%" stop-color="#64748b"/>` +
      `<stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-crowd_control-cy" x1="15" y1="15" x2="33" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/>` +
      `<stop offset="50%" stop-color="#22d3ee"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>`,
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<rect x="8.5" y="22.5" width="16.5" height="10" rx="5" transform="rotate(-45 16.8 27.5)" stroke="#03060e" stroke-width="4.2"/>` +
      `<rect x="23" y="15.5" width="16.5" height="10" rx="5" transform="rotate(-45 31.2 20.5)" stroke="#03060e" stroke-width="4.2"/>` +
    `</g>` +
    // Lower-left shackle link
    `<g transform="rotate(-45 16.8 31.2)">` +
      `<rect x="8.8" y="26.2" width="16.5" height="10" rx="5" stroke="#0f172a" stroke-width="5.2"/>` +
      `<rect x="8.8" y="26.2" width="16.5" height="10" rx="5" stroke="url(#baug-crowd_control-lk)" stroke-width="3.4"/>` +
      `<path d="M12.5 26.8H21.2" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.85"/>` +
    `</g>` +
    // Upper-right shackle link
    `<g transform="rotate(-45 31.2 16.8)">` +
      `<rect x="22.8" y="11.8" width="16.5" height="10" rx="5" stroke="#0f172a" stroke-width="5.2"/>` +
      `<rect x="22.8" y="11.8" width="16.5" height="10" rx="5" stroke="url(#baug-crowd_control-lk)" stroke-width="3.4"/>` +
      `<path d="M26.5 12.4H35.2" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.85"/>` +
    `</g>` +
    // Center hex lock clasp + crackling cyan amplification spark
    `<polygon points="24,17.2 29.8,20.6 29.8,27.4 24,30.8 18.2,27.4 18.2,20.6" fill="#0f172a" stroke="url(#baug-crowd_control-cy)" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M25.2 19.6L21.5 24.4H24.4L22.8 28.6L26.8 23.6H23.8L25.2 19.6Z" fill="#ecfeff"/>` +
    // Crackling cyan energy tendrils
    `<path d="M12.5 15.5L16.2 17.4L14.8 19.8M35.5 32.5L31.8 30.6L33.2 28.2" stroke="#22d3ee" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="13.2" cy="12.5" r="1.2" fill="#bae6fd"/>` +
    `<circle cx="35.2" cy="35.8" r="1.2" fill="#bae6fd"/>`
  ),

  // 7. CSS Split-Bolt (epic/Prismatic): iridescent cyan-magenta CSS prism splitting laser bolt into 3 splash rays
  evo_pixel_split: augmentCard(
    'evo_pixel_split',
    'prismatic',
    '',
    { bg0: '#161b3e', bg1: '#0c1028', bg2: '#050714', glow0: '#22d3ee', glow1: '#ec4899', cx: 24, cy: 24 },
    `<linearGradient id="baug-evo_pixel_split-prs" x1="14" y1="12" x2="29" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/>` +
      `<stop offset="38%" stop-color="#22d3ee"/>` +
      `<stop offset="72%" stop-color="#ec4899"/>` +
      `<stop offset="100%" stop-color="#6366f1"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-evo_pixel_split-in" x1="6" y1="24" x2="20" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.25"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Incoming concentrated CSS laser bolt
    `<path d="M7.5 24H19.5" stroke="#22d3ee" stroke-width="4.4" stroke-linecap="round" opacity="0.35"/>` +
    `<path d="M7.5 24H19.5" stroke="url(#baug-evo_pixel_split-in)" stroke-width="2.2" stroke-linecap="round"/>` +
    // 3 refracted splash rays (cyan, gold, magenta)
    `<path d="M25 21.5L39.5 13" stroke="#22d3ee" stroke-width="3.6" stroke-linecap="round" opacity="0.32"/>` +
    `<path d="M25 21.5L39.5 13" stroke="#a5f3fc" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M26.5 24L40.5 24" stroke="#fbbf24" stroke-width="3.8" stroke-linecap="round" opacity="0.34"/>` +
    `<path d="M26.5 24L40.5 24" stroke="#fef9c3" stroke-width="1.9" stroke-linecap="round"/>` +
    `<path d="M25 26.5L39.5 35" stroke="#ec4899" stroke-width="3.6" stroke-linecap="round" opacity="0.34"/>` +
    `<path d="M25 26.5L39.5 35" stroke="#fbcfe8" stroke-width="1.8" stroke-linecap="round"/>` +
    // Prism drop shadow + sculpted crystal triangle
    `<polygon points="22.5,11.5 31.2,35.2 13.8,35.2" transform="translate(1.2 1.7)" fill="#03060e" opacity="0.6"/>` +
    `<polygon points="22.5,11.2 31.2,35 13.8,35" fill="url(#baug-evo_pixel_split-prs)" stroke="#0f172a" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<polygon points="22.5,11.2 26.8,35 13.8,35" fill="#ffffff" fill-opacity="0.22"/>` +
    `<path d="M22.5 13.4L16.2 33.2" stroke="#ecfeff" stroke-width="1.15" stroke-linecap="round" opacity="0.88"/>` +
    // Pixel splash motes on tips
    `<rect x="37.6" y="11.2" width="2.8" height="2.8" rx="0.5" fill="#a5f3fc"/>` +
    `<rect x="38.6" y="22.6" width="2.8" height="2.8" rx="0.5" fill="#fef08a"/>` +
    `<rect x="37.6" y="33.6" width="2.8" height="2.8" rx="0.5" fill="#f472b6"/>`
  ),

  // 8. Cluster Shield (epic/Prismatic): emerald-gold clustered server padlock projecting layered holographic hex barrier rings
  evo_stack_lock: augmentCard(
    'evo_stack_lock',
    'prismatic',
    '',
    { bg0: '#102c28', bg1: '#0a1b1d', bg2: '#050b0f', glow0: '#34d399', glow1: '#fbbf24', cx: 24, cy: 24 },
    `<linearGradient id="baug-evo_stack_lock-bdy" x1="15" y1="20" x2="33" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a7f3d0"/>` +
      `<stop offset="45%" stop-color="#10b981"/>` +
      `<stop offset="100%" stop-color="#064e3b"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-evo_stack_lock-shk" x1="16" y1="10" x2="32" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="55%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>`,
    // Holographic hexagonal barrier rings behind padlock
    `<polygon points="24,6.5 39,15.2 39,32.8 24,41.5 9,32.8 9,15.2" stroke="#22d3ee" stroke-opacity="0.45" stroke-width="1.4" fill="#10b981" fill-opacity="0.1"/>` +
    `<polygon points="24,10.2 35.8,17 35.8,31 24,37.8 12.2,31 12.2,17" stroke="#fef08a" stroke-opacity="0.55" stroke-width="1.15" stroke-dasharray="4 2"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="15.5" y="21.5" width="17" height="14.2" rx="3" fill="#03060e"/>` +
    `</g>` +
    // Gilded lock shackle
    `<path d="M18.2 22V17.4C18.2 14.2 20.8 11.6 24 11.6C27.2 11.6 29.8 14.2 29.8 17.4V22" stroke="#064e3b" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M18.2 22V17.4C18.2 14.2 20.8 11.6 24 11.6C27.2 11.6 29.8 14.2 29.8 17.4V22" stroke="url(#baug-evo_stack_lock-shk)" stroke-width="2.6" stroke-linecap="round"/>` +
    // Emerald armored server padlock body
    `<rect x="15.4" y="21.2" width="17.2" height="14.2" rx="2.8" fill="url(#baug-evo_stack_lock-bdy)" stroke="#052e16" stroke-width="1.25"/>` +
    // Server cluster rack lines + golden keyhole
    `<path d="M18 24.4H30M18 32.4H30" stroke="#064e3b" stroke-width="1.15" stroke-linecap="round" opacity="0.65"/>` +
    `<circle cx="24" cy="27.2" r="2.2" fill="#fef08a" stroke="#064e3b" stroke-width="0.9"/>` +
    `<path d="M24 28.8V31.4" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round"/>` +
    `<circle cx="18.2" cy="24.4" r="0.9" fill="#22d3ee"/>` +
    `<circle cx="18.2" cy="32.4" r="0.9" fill="#22d3ee"/>`
  ),

  // 9. CI/CD Pipeline (epic/Prismatic): blazing gold-cyan orbital deployment rocket looping through illuminated CI/CD pipeline ring
  evo_tester_barrage: augmentCard(
    'evo_tester_barrage',
    'prismatic',
    '',
    { bg0: '#191a3d', bg1: '#0e1129', bg2: '#050714', glow0: '#fbbf24', glow1: '#22d3ee', cx: 24, cy: 24 },
    `<linearGradient id="baug-evo_tester_barrage-rkt" x1="18" y1="9" x2="36" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="38%" stop-color="#fbbf24"/>` +
      `<stop offset="80%" stop-color="#f97316"/>` +
      `<stop offset="100%" stop-color="#9a3412"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-evo_tester_barrage-ring" x1="8" y1="10" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee"/>` +
      `<stop offset="50%" stop-color="#a855f7"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Illuminated circular CI/CD pipeline track with directional chevron arrows
    `<circle cx="24" cy="24.5" r="13.8" stroke="url(#baug-evo_tester_barrage-ring)" stroke-width="2.4" stroke-dasharray="15 4.5"/>` +
    `<path d="M12.2 15.2L15.4 13.6L14.4 17.2M36 33.4L32.8 35L33.8 31.4" stroke="#a5f3fc" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Pipeline nodes
    `<circle cx="11.4" cy="29.4" r="2.1" fill="#22d3ee" stroke="#083344" stroke-width="0.9"/>` +
    `<circle cx="37.4" cy="21" r="2.1" fill="#f472b6" stroke="#500724" stroke-width="0.9"/>` +
    // Rocket drop shadow
    `<g transform="translate(1.2 1.7) rotate(42 25 22)" opacity="0.58">` +
      `<path d="M25 10C29 14.5 29.8 21 28.5 28H21.5C20.2 21 21 14.5 25 10Z" fill="#03060e"/>` +
    `</g>` +
    // Diagonal orbital deployment rocket
    `<g transform="rotate(42 25 22)">` +
      // Thruster exhaust flame
      `<path d="M22.2 28.4L25 36.2L27.8 28.4Z" fill="#22d3ee" fill-opacity="0.72"/>` +
      `<path d="M23.2 28.4L25 33.6L26.8 28.4Z" fill="#fef08a"/>` +
      // Fins
      `<path d="M21.4 23.2L17.4 28.4L21.8 27.6Z" fill="#ef4444" stroke="#450a0a" stroke-width="0.9" stroke-linejoin="round"/>` +
      `<path d="M28.6 23.2L32.6 28.4L28.2 27.6Z" fill="#ef4444" stroke="#450a0a" stroke-width="0.9" stroke-linejoin="round"/>` +
      // Hull
      `<path d="M25 9.6C29 14.2 29.8 20.8 28.4 28H21.6C20.2 20.8 21 14.2 25 9.6Z" fill="url(#baug-evo_tester_barrage-rkt)" stroke="#451a03" stroke-width="1.2" stroke-linejoin="round"/>` +
      `<circle cx="25" cy="19.2" r="2.3" fill="#083344" stroke="#a5f3fc" stroke-width="1.1"/>` +
      `<circle cx="24.4" cy="18.6" r="0.8" fill="#ecfeff"/>` +
    `</g>`
  ),

  // 10. Exploit Chain (epic/Prismatic): twin neon-violet and crimson cyber daggers forming circular cooldown-reset infinity loop
  evo_zero_reset: augmentCard(
    'evo_zero_reset',
    'prismatic',
    '',
    { bg0: '#271036', bg1: '#150821', bg2: '#07030f', glow0: '#f43f5e', glow1: '#a855f7', cx: 24, cy: 24 },
    `<linearGradient id="baug-evo_zero_reset-dg1" x1="10" y1="9" x2="32" y2="27" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f5d0fe"/>` +
      `<stop offset="50%" stop-color="#a855f7"/>` +
      `<stop offset="100%" stop-color="#4c1d95"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-evo_zero_reset-dg2" x1="38" y1="39" x2="16" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fecdd3"/>` +
      `<stop offset="50%" stop-color="#f43f5e"/>` +
      `<stop offset="100%" stop-color="#881337"/>` +
    `</linearGradient>`,
    // Circular cooldown-reset orbit ring with arrow tips
    `<path d="M35.4 17.6A13 13 0 0 0 12.6 18.2" stroke="#c084fc" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M12.6 30.4A13 13 0 0 0 35.4 29.8" stroke="#fb7185" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M33.2 13.8L36 18.2L31 18.8M14.8 34.2L12 29.8L17 29.2" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M11 21L27 11L25 20L15 24Z" fill="#03060e"/>` +
      `<path d="M37 27L21 37L23 28L33 24Z" fill="#03060e"/>` +
    `</g>` +
    // Top violet cyber dagger slicing right-upward
    `<path d="M12.2 21.6L29.2 11.4L26.6 19.6L16.4 23.6Z" fill="url(#baug-evo_zero_reset-dg1)" stroke="#1e1b4b" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M14.5 20.6L26.8 13.6" stroke="#ffffff" stroke-width="0.95" stroke-linecap="round" opacity="0.9"/>` +
    `<path d="M10.4 24.4L14.4 20.8M11.6 19.6L15.4 24.2" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>` +
    // Bottom crimson cyber dagger slicing left-downward
    `<path d="M35.8 26.4L18.8 36.6L21.4 28.4L31.6 24.4Z" fill="url(#baug-evo_zero_reset-dg2)" stroke="#4c0519" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M33.5 27.4L21.2 34.4" stroke="#fff1f2" stroke-width="0.95" stroke-linecap="round" opacity="0.9"/>` +
    `<path d="M37.6 23.6L33.6 27.2M36.4 28.4L32.6 23.8" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>` +
    // Central reset spark
    `<path d="M24 20.4L25.2 22.8L27.6 24L25.2 25.2L24 27.6L22.8 25.2L20.4 24L22.8 22.8Z" fill="#fef08a"/>`
  ),

  // 11. Auto-Scaler Field (epic/Prismatic): radiant emerald-cyan healing heart node expanding auto-scaling cluster rings
  evo_ops_field: augmentCard(
    'evo_ops_field',
    'prismatic',
    '',
    { bg0: '#0d2e29', bg1: '#091b1c', bg2: '#040a0e', glow0: '#34d399', glow1: '#22d3ee', cx: 24, cy: 24 },
    `<linearGradient id="baug-evo_ops_field-hrt" x1="15" y1="14" x2="33" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfdf5"/>` +
      `<stop offset="36%" stop-color="#34d399"/>` +
      `<stop offset="82%" stop-color="#059669"/>` +
      `<stop offset="100%" stop-color="#064e3b"/>` +
    `</linearGradient>`,
    // Concentric auto-scaling cluster rings
    `<circle cx="24" cy="24" r="15.8" stroke="#22d3ee" stroke-opacity="0.4" stroke-width="1.3" stroke-dasharray="4.5 2.8"/>` +
    `<circle cx="24" cy="24" r="11.8" stroke="#6ee7b7" stroke-opacity="0.6" stroke-width="1.4"/>` +
    // Orbiting scaled ally pod nodes
    `<circle cx="24" cy="8.2" r="2.3" fill="#a5f3fc" stroke="#083344" stroke-width="0.9"/>` +
    `<circle cx="38.2" cy="29.8" r="2.3" fill="#6ee7b7" stroke="#064e3b" stroke-width="0.9"/>` +
    `<circle cx="9.8" cy="29.8" r="2.3" fill="#fef08a" stroke="#451a03" stroke-width="0.9"/>` +
    // Radiant emerald-cyan healing heart core
    `<path d="M24 34.4C24 34.4 14.4 28.4 14.4 21.4C14.4 18 17 15.6 20 15.6C21.9 15.6 23.3 16.6 24 18C24.7 16.6 26.1 15.6 28 15.6C31 15.6 33.6 18 33.6 21.4C33.6 28.4 24 34.4 24 34.4Z" transform="translate(1 1.6)" fill="#03060e" opacity="0.56"/>` +
    `<path d="M24 34C24 34 14.4 28 14.4 21.2C14.4 17.8 17 15.4 20 15.4C21.9 15.4 23.3 16.4 24 17.8C24.7 16.4 26.1 15.4 28 15.4C31 15.4 33.6 17.8 33.6 21.2C33.6 28 24 34 24 34Z" fill="url(#baug-evo_ops_field-hrt)" stroke="#064e3b" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M24 20.6V27.4M20.6 24H27.4" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M16.8 19.6C17.4 18 18.7 17.2 20.2 17.2" stroke="#ecfdf5" stroke-width="1.1" stroke-linecap="round" opacity="0.88"/>`
  ),

  // 12. Overfit Nova (epic/Prismatic): glowing teal-violet neural brain core unleashing frost shockwave shattering armor shield
  evo_model_nova: augmentCard(
    'evo_model_nova',
    'prismatic',
    '',
    { bg0: '#15203b', bg1: '#0e1229', bg2: '#050714', glow0: '#00d4aa', glow1: '#a855f7', cx: 20, cy: 23 },
    `<linearGradient id="baug-evo_model_nova-brn" x1="10" y1="12" x2="29" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#99f6e4"/>` +
      `<stop offset="50%" stop-color="#14b8a6"/>` +
      `<stop offset="100%" stop-color="#7c3aed"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-evo_model_nova-shd" x1="29" y1="19" x2="41" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/>` +
      `<stop offset="55%" stop-color="#94a3b8"/>` +
      `<stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>`,
    // Frost-slow nova shockwave arc
    `<path d="M26 11C33.2 14.5 36.2 22.8 33.4 30.8" stroke="#22d3ee" stroke-width="2.6" stroke-linecap="round" opacity="0.5"/>` +
    `<path d="M26 11C33.2 14.5 36.2 22.8 33.4 30.8" stroke="#ecfeff" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="3.5 2"/>` +
    // Drop shadow
    `<ellipse cx="20.5" cy="23.5" rx="9.8" ry="10.2" transform="translate(1.1 1.6)" fill="#03060e" opacity="0.56"/>` +
    // Neural brain core on left-center
    `<path d="M20.2 13.4C15.4 13.4 11.8 16.8 11.8 21.4C11.8 23.6 12.6 25.4 13.8 26.8C13.6 30.4 16.4 33.2 20.2 33.2C24.4 33.2 27.6 30.2 27.6 26.2C28.8 24.8 29.4 23 29.4 21C29.4 16.6 25.4 13.4 20.2 13.4Z" fill="url(#baug-evo_model_nova-brn)" stroke="#1e1b4b" stroke-width="1.25"/>` +
    // Neural circuit synapse traces
    `<path d="M16 19.2C17.6 17.6 20 17.6 21 19.6C22.4 18.2 24.8 18.8 25.2 21M15.4 24.6C17.4 24.6 18.8 26.2 19.2 28.2M20.4 22.4V29.4M23.4 24.2H26" stroke="#ecfeff" stroke-width="1.2" stroke-linecap="round"/>` +
    `<circle cx="16" cy="19.2" r="1.2" fill="#fef08a"/>` +
    `<circle cx="25.2" cy="21" r="1.2" fill="#fef08a"/>` +
    `<circle cx="20.4" cy="29.4" r="1.2" fill="#f0abfc"/>` +
    // Shattered armor shield fragments being shredded on right
    `<path d="M31.6 21.2L38.4 23.2L37.4 30.2L31.4 27.4Z" fill="url(#baug-evo_model_nova-shd)" stroke="#0f172a" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M32.4 30.2L37.8 32.8L33.4 37.8L29.6 34.4Z" fill="url(#baug-evo_model_nova-shd)" stroke="#0f172a" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M29.4 28.8L39.6 28.4" stroke="#f472b6" stroke-width="1.5" stroke-linecap="round"/>`
  ),

  // 13. Servo Overdrive (epic/Prismatic): supercharged cyan-gold Servo companion bot head crackling with electric wings
  evo_volt_overdrive: augmentCard(
    'evo_volt_overdrive',
    'prismatic',
    '',
    { bg0: '#10263a', bg1: '#0a1628', bg2: '#040914', glow0: '#00e5ff', glow1: '#fbbf24', cx: 24, cy: 25 },
    `<linearGradient id="baug-evo_volt_overdrive-hd" x1="16" y1="15" x2="32" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/>` +
      `<stop offset="45%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#1e3a8a"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-evo_volt_overdrive-wg" x1="6" y1="14" x2="42" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="50%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#f97316"/>` +
    `</linearGradient>`,
    // Electric overdrive wings left & right
    `<path d="M16.4 22.5L7.4 16.5L11.2 22.5L6.8 25.8L13.4 26.8L9.6 31.8L16.8 28.8Z" fill="url(#baug-evo_volt_overdrive-wg)" stroke="#451a03" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<path d="M31.6 22.5L40.6 16.5L36.8 22.5L41.2 25.8L34.6 26.8L38.4 31.8L31.2 28.8Z" fill="url(#baug-evo_volt_overdrive-wg)" stroke="#451a03" stroke-width="1.05" stroke-linejoin="round"/>` +
    // Drop shadow
    `<rect x="16" y="17.2" width="16" height="16.4" rx="4.2" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.6"/>` +
    // Antenna
    `<path d="M24 17V11.8" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>` +
    `<circle cx="24" cy="10.4" r="2.2" fill="#22d3ee" stroke="#fef9c3" stroke-width="0.9"/>` +
    // Servo bot head chassis
    `<rect x="15.8" y="17" width="16.4" height="16.4" rx="4" fill="url(#baug-evo_volt_overdrive-hd)" stroke="#0f172a" stroke-width="1.3"/>` +
    // Dark visor screen + glowing cyan overdrive LED eyes
    `<rect x="18" y="21" width="12" height="6.8" rx="2.2" fill="#090d1a" stroke="#22d3ee" stroke-width="0.9"/>` +
    `<path d="M20.2 24.4L21.8 23.2L22.8 25.2M27.8 24.4L26.2 23.2L25.2 25.2" stroke="#00ffff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M20.4 30.4H27.6" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M18.6 18.8H29.4" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.8"/>`
  ),

  // 14. Branch Predictor (epic/Prismatic): sapphire-gold speculative CPU branch tree where 4th glowing leaf bursts with arcane sparks
  evo_cache_prefetch: augmentCard(
    'evo_cache_prefetch',
    'prismatic',
    '',
    { bg0: '#131d42', bg1: '#0b112a', bg2: '#050714', glow0: '#60a5fa', glow1: '#fbbf24', cx: 30, cy: 17 },
    `<linearGradient id="baug-evo_cache_prefetch-tr" x1="12" y1="38" x2="36" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#3b82f6"/>` +
      `<stop offset="55%" stop-color="#93c5fd"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>` +
    `<radialGradient id="baug-evo_cache_prefetch-brst" cx="34.5" cy="14" r="8.5" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="45%" stop-color="#fde047"/>` +
      `<stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Burst glow behind 4th leaf
    `<circle cx="34.5" cy="14" r="8.5" fill="url(#baug-evo_cache_prefetch-brst)"/>` +
    // Drop shadow
    `<path d="M24 38.5V28M24 28L14 21M24 28L34 21M14 21L10.5 14M14 21L19.5 14M34 21L28.5 14M34 21L34.5 14" transform="translate(1 1.6)" stroke="#03060e" stroke-width="3" stroke-linecap="round" opacity="0.56"/>` +
    // CPU branch prediction tree trunk & forks
    `<path d="M24 38.4V27.6M24 27.6L14.5 21.4M24 27.6L32.8 21.4M14.5 21.4L10.8 14.8M14.5 21.4L18.8 14.8M32.8 21.4L27.4 14.8" stroke="url(#baug-evo_cache_prefetch-tr)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 27.6L32.8 21.4L34.6 14.4" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Root CPU chip base
    `<rect x="20.4" y="34.4" width="7.2" height="5" rx="1.2" fill="#1e3a8a" stroke="#93c5fd" stroke-width="1.1"/>` +
    // Leaves 1, 2, 3 (sapphire nodes)
    `<circle cx="10.8" cy="14.5" r="2.7" fill="#3b82f6" stroke="#dbeafe" stroke-width="1"/>` +
    `<circle cx="18.8" cy="14.5" r="2.7" fill="#60a5fa" stroke="#dbeafe" stroke-width="1"/>` +
    `<circle cx="26.8" cy="14.5" r="2.7" fill="#818cf8" stroke="#e0e7ff" stroke-width="1"/>` +
    // 4th leaf bursting with golden arcane star
    `<path d="M34.6 9L36 12.6L39.6 14L36 15.4L34.6 19L33.2 15.4L29.6 14L33.2 12.6Z" fill="#fef08a" stroke="#b45309" stroke-width="0.75" stroke-linejoin="round"/>` +
    `<circle cx="34.6" cy="14" r="1.4" fill="#ffffff"/>` +
    `<circle cx="24" cy="27.6" r="2" fill="#93c5fd" stroke="#0f172a" stroke-width="0.9"/>`
  ),

  // 15. Merge Cleave (rare/Gold): twin crossed gilded keyboard-blades sweeping wide fiery amber-violet AoE cleave crescent
  evo_dev_cleave: augmentCard(
    'evo_dev_cleave',
    'gold',
    '',
    { bg0: '#2c1330', bg1: '#180a1f', bg2: '#08040e', glow0: '#fb923c', glow1: '#c084fc', cx: 24, cy: 26 },
    `<linearGradient id="baug-evo_dev_cleave-kb" x1="10" y1="10" x2="36" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="48%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#7c2d12"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-evo_dev_cleave-arc" x1="8" y1="26" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#c084fc"/>` +
      `<stop offset="50%" stop-color="#fde047"/>` +
      `<stop offset="100%" stop-color="#fb923c"/>` +
    `</linearGradient>`,
    // Sweeping fiery amber-violet AoE cleave crescent below
    `<path d="M7.6 28.4C13.6 38.4 34.4 38.4 40.4 28.4C33.8 33.4 14.2 33.4 7.6 28.4Z" fill="url(#baug-evo_dev_cleave-arc)" stroke="#7c2d12" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<path d="M10.4 31C16.8 36 31.2 36 37.6 31" stroke="#fffbeb" stroke-width="1.2" stroke-linecap="round"/>` +
    // Drop shadow for crossed keyboard-blades
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="19.5" y="9" width="8.5" height="23" rx="2" transform="rotate(-42 24 20.5)" fill="#03060e"/>` +
      `<rect x="19.5" y="9" width="8.5" height="23" rx="2" transform="rotate(42 24 20.5)" fill="#03060e"/>` +
    `</g>` +
    // Left-to-right crossed keyboard-blade
    `<g transform="rotate(-42 24 20.5)">` +
      `<path d="M20.2 9.4L24 6.2L27.8 9.4V27.6H20.2Z" fill="url(#baug-evo_dev_cleave-kb)" stroke="#2e1065" stroke-width="1.15" stroke-linejoin="round"/>` +
      `<rect x="21.8" y="11.2" width="1.8" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<rect x="24.4" y="11.2" width="1.8" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<rect x="21.8" y="14.4" width="1.8" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<rect x="24.4" y="14.4" width="1.8" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<rect x="21.8" y="17.6" width="4.4" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<path d="M22.4 27.6H25.6V32.4H22.4Z" fill="#475569" stroke="#0f172a" stroke-width="0.9"/>` +
    `</g>` +
    // Right-to-left crossed keyboard-blade
    `<g transform="rotate(42 24 20.5)">` +
      `<path d="M20.2 9.4L24 6.2L27.8 9.4V27.6H20.2Z" fill="url(#baug-evo_dev_cleave-kb)" stroke="#2e1065" stroke-width="1.15" stroke-linejoin="round"/>` +
      `<rect x="21.8" y="11.2" width="1.8" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<rect x="24.4" y="11.2" width="1.8" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<rect x="21.8" y="14.4" width="1.8" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<rect x="24.4" y="14.4" width="1.8" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<rect x="21.8" y="17.6" width="4.4" height="2" rx="0.4" fill="#1e1b4b"/>` +
      `<path d="M22.4 27.6H25.6V32.4H22.4Z" fill="#475569" stroke="#0f172a" stroke-width="0.9"/>` +
    `</g>` +
    `<circle cx="24" cy="20.5" r="2.2" fill="#fffbeb" stroke="#7c2d12" stroke-width="0.9"/>`
  ),

  // 16. Turbo Deploy (rare/Gold): swept aerodynamic gold-cyan afterburner jet stream behind triple dash chevrons
  evo_sprint_surge: augmentCard(
    'evo_sprint_surge',
    'gold',
    '',
    { bg0: '#1b1c36', bg1: '#101226', bg2: '#060812', glow0: '#fbbf24', glow1: '#22d3ee', cx: 26, cy: 24 },
    `<linearGradient id="baug-evo_sprint_surge-chv" x1="16" y1="12" x2="40" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="48%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-evo_sprint_surge-jet" x1="7" y1="24" x2="34" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee" stop-opacity="0.15"/>` +
      `<stop offset="55%" stop-color="#38bdf8" stop-opacity="0.85"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Speed wind lines + swept afterburner jet cone
    `<path d="M7 15.5H19M9 32.5H21M6.5 24H15" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="1.35" stroke-linecap="round"/>` +
    `<path d="M7.5 24C14 19.4 22.5 18.8 31.5 24C22.5 29.2 14 28.6 7.5 24Z" fill="url(#baug-evo_sprint_surge-jet)"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M13 13.5L22.5 24L13 34.5M21 12L31.5 24L21 36M29.5 10.8L40.5 24L29.5 37.2" stroke="#03060e" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>` +
    // Back cyan chevron
    `<path d="M13.2 14.2L22 24L13.2 33.8" stroke="#083344" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M13.2 14.2L22 24L13.2 33.8" stroke="#22d3ee" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Middle gold-cyan chevron
    `<path d="M21 12.4L30.8 24L21 35.6" stroke="#451a03" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M21 12.4L30.8 24L21 35.6" stroke="#fde047" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Lead blazing gold chevron
    `<path d="M29.4 11L40 24L29.4 37" stroke="#451a03" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M29.4 11L40 24L29.4 37" stroke="url(#baug-evo_sprint_surge-chv)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M30.8 13.4L39.2 24" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.9"/>`
  ),

  // 17. Flash Cache (common/Silver): winged silver-cyan developer sneaker bursting out of golden blink spark trail
  flash_cache: augmentCard(
    'flash_cache',
    'silver',
    '',
    { bg0: '#13253b', bg1: '#0c1728', bg2: '#050912', glow0: '#38bdf8', glow1: '#fbbf24', cx: 25, cy: 25 },
    `<linearGradient id="baug-flash_cache-sh" x1="12" y1="15" x2="38" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="48%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#1e3a8a"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-flash_cache-wg" x1="9" y1="11" x2="26" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="55%" stop-color="#bae6fd"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>`,
    // Golden blink spark trail behind heel
    `<path d="M8.5 34.5L15.4 29.2L12.6 27.6L19.4 22.8" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>` +
    `<path d="M8.5 34.5L15.4 29.2L12.6 27.6L19.4 22.8" stroke="#fef08a" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow
    `<path d="M13 27.5L19 18L26.5 22.5L36.8 25.5C39.2 26.4 40 28.8 39 31L37.4 33.4L13.4 31.8Z" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.58"/>` +
    // Aerodynamic silver-cyan wing on collar
    `<path d="M18.6 19.6L9.4 12.2L14.2 19.6L8.8 18.6L15.6 23.4Z" fill="url(#baug-flash_cache-wg)" stroke="#0c4a6e" stroke-width="1.05" stroke-linejoin="round"/>` +
    // Tilted developer sneaker body
    `<path d="M13.2 27.8L18.8 18.2L24.8 20.8L27.4 23.4L36.4 25.4C38.8 26 39.8 28.4 38.8 30.8L37.6 32.8L13.6 31.4Z" fill="url(#baug-flash_cache-sh)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Crisp white sole + cyan cushion stripe
    `<path d="M13 30.6L38 32.2L37 34.4L12.6 33Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>` +
    `<path d="M22.2 21.8L25.4 24.4M24.2 20.6L27.2 23.2" stroke="#fef08a" stroke-width="1.25" stroke-linecap="round"/>` +
    `<path d="M19.8 26.8L31.4 28.6" stroke="#ecfeff" stroke-width="1.2" stroke-linecap="round" opacity="0.88"/>` +
    // Blink star sparkles
    `<path d="M35.4 13.4L36.2 15.6L38.4 16.4L36.2 17.2L35.4 19.4L34.6 17.2L32.4 16.4L34.6 15.6Z" fill="#fef08a"/>`
  ),

  // 18. Ghost Protocol (common/Silver, Shadow Ops): sleek translucent frost-cyan incognito phantom cowl gliding over misty speed streaks
  ghost_protocol: augmentCard(
    'ghost_protocol',
    'silver',
    'shadow_ops',
    { bg0: '#15223d', bg1: '#0c1429', bg2: '#050814', glow0: '#22d3ee', glow1: '#818cf8', cx: 24, cy: 23 },
    `<linearGradient id="baug-ghost_protocol-hd" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff" stop-opacity="0.95"/>` +
      `<stop offset="45%" stop-color="#38bdf8" stop-opacity="0.88"/>` +
      `<stop offset="85%" stop-color="#6366f1" stop-opacity="0.72"/>` +
      `<stop offset="100%" stop-color="#1e1b4b" stop-opacity="0.5"/>` +
    `</linearGradient>`,
    // Misty cyan-indigo speed streaks behind cowl
    `<path d="M7.5 18.5H15M6.8 25H13.6M8.4 31.5H16.2M32.5 34.5H39.5" stroke="#22d3ee" stroke-opacity="0.52" stroke-width="1.45" stroke-linecap="round"/>` +
    `<path d="M9.5 36.2C16.2 38.6 29.8 38.6 36.5 35.6" stroke="#818cf8" stroke-opacity="0.45" stroke-width="1.5" stroke-linecap="round"/>` +
    // Drop shadow
    `<path d="M24 10C17.2 10 13 15.4 13 22.8L11.6 35.4L17.4 32.8L24 36.2L30.6 32.8L36.4 35.4L35 22.8C35 15.4 30.8 10 24 10Z" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.56"/>` +
    // Translucent frost-cyan phantom hood / cowl
    `<path d="M24 9.8C17.2 9.8 13.2 15.2 13.2 22.6L11.8 35.2L17.4 32.4L24 35.8L30.6 32.4L36.2 35.2L34.8 22.6C34.8 15.2 30.8 9.8 24 9.8Z" fill="url(#baug-ghost_protocol-hd)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Deep incognito hood shadow cavity
    `<path d="M24 14.2C19.6 14.2 17 17.8 17 22.4C17 26.6 20 29.6 24 29.6C28 29.6 31 26.6 31 22.4C31 17.8 28.4 14.2 24 14.2Z" fill="#090d20" stroke="#a5f3fc" stroke-opacity="0.5" stroke-width="0.95"/>` +
    // Piercing glowing cyan visor eyes
    `<path d="M19.4 22.4L22.6 23.4L20.2 24.4Z" fill="#22d3ee"/>` +
    `<path d="M28.6 22.4L25.4 23.4L27.8 24.4Z" fill="#22d3ee"/>` +
    `<circle cx="21" cy="23.3" r="0.7" fill="#ffffff"/>` +
    `<circle cx="27" cy="23.3" r="0.7" fill="#ffffff"/>` +
    // Hood crest specular highlight
    `<path d="M17.2 14.8C19.2 12.2 21.6 11.4 24 11.4C26.4 11.4 28.8 12.2 30.8 14.8" stroke="#ecfeff" stroke-width="1.2" stroke-linecap="round" opacity="0.9"/>`
  ),

  // 19. Bush Hacker (rare/Gold, Shadow Ops): glowing emerald-gold radar eye peering through parted cyber-office fern leaves
  bush_hacker: augmentCard(
    'bush_hacker',
    'gold',
    'shadow_ops',
    { bg0: '#102c22', bg1: '#0a1c17', bg2: '#040a0a', glow0: '#34d399', glow1: '#fbbf24', cx: 24, cy: 25 },
    `<linearGradient id="baug-bush_hacker-lf" x1="8" y1="12" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6ee7b7"/>` +
      `<stop offset="50%" stop-color="#10b981"/>` +
      `<stop offset="100%" stop-color="#064e3b"/>` +
    `</linearGradient>` +
    `<radialGradient id="baug-bush_hacker-eye" cx="24" cy="25" r="8" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="42%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#059669"/>` +
    `</radialGradient>`,
    // Radar scan rings radiating out behind leaves
    `<circle cx="24" cy="25" r="14.2" stroke="#34d399" stroke-opacity="0.34" stroke-width="1.1" stroke-dasharray="3.5 2.5"/>` +
    `<circle cx="24" cy="25" r="10.4" stroke="#fde047" stroke-opacity="0.45" stroke-width="1.1"/>` +
    // Parted potted-fern leaves (left & right clusters)
    `<path d="M15.4 36.8C10 32.8 7.6 25.4 9.6 17.6C13.6 19.8 16.6 24.4 17.2 31.8Z" fill="url(#baug-bush_hacker-lf)" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M18 35.6C13.4 29.2 12.2 21 15.6 12.6C19.2 16 21 21.8 20.6 30.8Z" fill="url(#baug-bush_hacker-lf)" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M32.6 36.8C38 32.8 40.4 25.4 38.4 17.6C34.4 19.8 31.4 24.4 30.8 31.8Z" fill="url(#baug-bush_hacker-lf)" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M30 35.6C34.6 29.2 35.8 21 32.4 12.6C28.8 16 27 21.8 27.4 30.8Z" fill="url(#baug-bush_hacker-lf)" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Glowing emerald-gold radar eye peering cleanly through center gap
    `<path d="M13 25C16.2 20.2 20 18.2 24 18.2C28 18.2 31.8 20.2 35 25C31.8 29.8 28 31.8 24 31.8C20 31.8 16.2 29.8 13 25Z" fill="#052e16" stroke="#fde047" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="25" r="4.6" fill="url(#baug-bush_hacker-eye)" stroke="#064e3b" stroke-width="0.9"/>` +
    `<circle cx="24" cy="25" r="1.8" fill="#052e16"/>` +
    `<circle cx="22.8" cy="23.6" r="1" fill="#ffffff"/>` +
    // Leaf specular vein accents
    `<path d="M11.6 21.4L14.8 30.4M36.4 21.4L33.2 30.4" stroke="#a7f3d0" stroke-width="0.9" stroke-linecap="round" opacity="0.72"/>`
  ),

  // 20. Recall Optimization (common/Silver): cyan break-room home portal ringed by accelerated silver-blue fast-forward spiral
  recall_opt: augmentCard(
    'recall_opt',
    'silver',
    '',
    { bg0: '#10283d', bg1: '#0a1829', bg2: '#040914', glow0: '#22d3ee', glow1: '#3b82f6', cx: 24, cy: 25 },
    `<linearGradient id="baug-recall_opt-hm" x1="15" y1="12" x2="33" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/>` +
      `<stop offset="50%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#1d4ed8"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-recall_opt-sp" x1="8" y1="24" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee"/>` +
      `<stop offset="55%" stop-color="#e2e8f0"/>` +
      `<stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>`,
    // Teleport portal base ellipse + ascending helical spiral
    `<ellipse cx="24" cy="34.8" rx="14.2" ry="4.4" fill="#0c4a6e" fill-opacity="0.45" stroke="url(#baug-recall_opt-sp)" stroke-width="1.8"/>` +
    `<path d="M11.6 31.2C14.8 34.4 33.2 34.4 36.4 30.8" stroke="#a5f3fc" stroke-width="1.35" stroke-linecap="round"/>` +
    `<path d="M13 25.4C11 22 14.4 17 20.4 15.8" stroke="#38bdf8" stroke-opacity="0.65" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3.5 2"/>` +
    // Drop shadow
    `<path d="M14.5 21.8L24 12.6L33.5 21.8V32.4H14.5Z" transform="translate(1.1 1.6)" fill="#03060e" opacity="0.58"/>` +
    // Break-room home silhouette
    `<path d="M15.8 21.8V32.4H32.2V21.8" fill="url(#baug-recall_opt-hm)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M12.6 22.6L24 12L35.4 22.6" stroke="#0f172a" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M12.6 22.6L24 12L35.4 22.6" stroke="#e0f2fe" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Glowing doorway
    `<rect x="21.4" y="24.8" width="5.2" height="7.6" rx="1" fill="#082f49" stroke="#bae6fd" stroke-width="0.95"/>` +
    // Fast-forward >> chevrons accenting top-right speed boost
    `<path d="M31.6 11.4L35 14L31.6 16.6M35.6 11.4L39 14L35.6 16.6" stroke="#fef08a" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // 21. Bug Bounty (common/Silver): gleaming gold bounty coin stamped with smashed beetle emblem inside silver target ring
  bug_bounty: augmentCard(
    'bug_bounty',
    'silver',
    '',
    { bg0: '#242236', bg1: '#141524', bg2: '#070812', glow0: '#fbbf24', glow1: '#94a3b8', cx: 24, cy: 24 },
    `<linearGradient id="baug-bug_bounty-cn" x1="13" y1="12" x2="35" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="42%" stop-color="#fbbf24"/>` +
      `<stop offset="85%" stop-color="#d97706"/>` +
      `<stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>`,
    // Outer silver target ring with 4 cardinal ticks
    `<circle cx="24" cy="24" r="15.8" stroke="#cbd5e1" stroke-opacity="0.72" stroke-width="1.5"/>` +
    `<path d="M24 6V10.6M24 37.4V42M6 24H10.6M37.4 24H42" stroke="#f8fafc" stroke-width="1.8" stroke-linecap="round"/>` +
    // Drop shadow
    `<circle cx="24" cy="24" r="11.8" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.6"/>` +
    // Gleaming 3D-shaded gold bounty coin
    `<circle cx="24" cy="24" r="11.6" fill="url(#baug-bug_bounty-cn)" stroke="#451a03" stroke-width="1.35"/>` +
    `<circle cx="24" cy="24" r="9.2" stroke="#fef9c3" stroke-opacity="0.78" stroke-width="0.9"/>` +
    // Stamped smashed beetle emblem inside coin
    `<ellipse cx="24" cy="25.2" rx="4.2" ry="5" fill="#451a03"/>` +
    `<circle cx="24" cy="19.6" r="2.2" fill="#451a03"/>` +
    `<path d="M24 20.6V29.8M21.8 18L20.4 16.4M26.2 18L27.6 16.4M19.8 23.2H17.4M28.2 23.2H30.6M19.8 26.4H17.4M28.2 26.4H30.6" stroke="#78350f" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M24 21.4V29.2" stroke="#fde047" stroke-width="0.9" stroke-linecap="round"/>` +
    // Specular coin gleam
    `<path d="M16.6 18.2C18.2 16 20.8 14.8 23.6 14.8" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.88"/>`
  ),

  // 22. Efficient Farming (common/Silver): neat stack of golden sprint-ticket coins sprouting emerald-cyan efficiency up-arrows
  efficient_farming: augmentCard(
    'efficient_farming',
    'silver',
    '',
    { bg0: '#132830', bg1: '#0b1822', bg2: '#050910', glow0: '#fbbf24', glow1: '#34d399', cx: 24, cy: 26 },
    `<linearGradient id="baug-efficient_farming-cn" x1="10" y1="20" x2="30" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="50%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-efficient_farming-up" x1="22" y1="9" x2="36" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a7f3d0"/>` +
      `<stop offset="50%" stop-color="#10b981"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>`,
    // Drop shadow under coin stack
    `<ellipse cx="20.5" cy="36.2" rx="11" ry="3.8" transform="translate(1 1.4)" fill="#03060e" opacity="0.58"/>` +
    // Coin stack (3 stacked discs)
    `<path d="M10.5 31.8V35.2C10.5 37.2 15 38.8 20.5 38.8C26 38.8 30.5 37.2 30.5 35.2V31.8Z" fill="url(#baug-efficient_farming-cn)" stroke="#451a03" stroke-width="1.15"/>` +
    `<ellipse cx="20.5" cy="31.8" rx="10" ry="3.5" fill="#fde047" stroke="#451a03" stroke-width="1.1"/>` +
    `<path d="M10.5 26.8V30.2C10.5 32.2 15 33.8 20.5 33.8C26 33.8 30.5 32.2 30.5 30.2V26.8Z" fill="url(#baug-efficient_farming-cn)" stroke="#451a03" stroke-width="1.15"/>` +
    `<ellipse cx="20.5" cy="26.8" rx="10" ry="3.5" fill="#fef08a" stroke="#451a03" stroke-width="1.1"/>` +
    `<path d="M10.5 21.8V25.2C10.5 27.2 15 28.8 20.5 28.8C26 28.8 30.5 27.2 30.5 25.2V21.8Z" fill="url(#baug-efficient_farming-cn)" stroke="#451a03" stroke-width="1.15"/>` +
    `<ellipse cx="20.5" cy="21.8" rx="10" ry="3.5" fill="#fef9c3" stroke="#78350f" stroke-width="1.1"/>` +
    // Twin emerald-cyan efficiency up-arrows sprouting upward
    `<path d="M27.4 25V12.5M23.6 16.4L27.4 11.4L31.2 16.4" stroke="#064e3b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M27.4 25V12.5M23.6 16.4L27.4 11.4L31.2 16.4" stroke="url(#baug-efficient_farming-up)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M35.6 29.8V19.2M32.4 22.4L35.6 18.2L38.8 22.4" stroke="#064e3b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M35.6 29.8V19.2M32.4 22.4L35.6 18.2L38.8 22.4" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Golden sparkle mote
    `<path d="M14.2 11.4L15 13.4L17 14.2L15 15L14.2 17L13.4 15L11.4 14.2L13.4 13.4Z" fill="#fef08a"/>`
  ),

  // 23. Jungle Contract (rare/Gold): wax-sealed gilded bounty contract parchment crossed by wild emerald-gold claw marks
  jungle_contract: augmentCard(
    'jungle_contract',
    'gold',
    '',
    { bg0: '#17291f', bg1: '#0f1a16', bg2: '#060a09', glow0: '#34d399', glow1: '#fbbf24', cx: 24, cy: 24 },
    `<linearGradient id="baug-jungle_contract-pg" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="55%" stop-color="#fde68a"/>` +
      `<stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-jungle_contract-clw" x1="11" y1="13" x2="37" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a7f3d0"/>` +
      `<stop offset="50%" stop-color="#10b981"/>` +
      `<stop offset="100%" stop-color="#fde047"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<rect x="13" y="10.5" width="22" height="27.5" rx="2.5" transform="translate(1.2 1.8)" fill="#03060e" opacity="0.6"/>` +
    // Rolled parchment contract scroll
    `<rect x="13" y="10.2" width="22" height="27.2" rx="2.4" fill="url(#baug-jungle_contract-pg)" stroke="#78350f" stroke-width="1.3"/>` +
    `<rect x="11" y="9.2" width="26" height="4.2" rx="2" fill="#f59e0b" stroke="#451a03" stroke-width="1.1"/>` +
    `<rect x="11" y="34.8" width="26" height="4.2" rx="2" fill="#d97706" stroke="#451a03" stroke-width="1.1"/>` +
    // Contract text lines
    `<path d="M16.5 17.6H31.5M16.5 21.8H29.2M16.5 26H25" stroke="#92400e" stroke-opacity="0.65" stroke-width="1.4" stroke-linecap="round"/>` +
    // Crimson wax seal bottom-right
    `<circle cx="29.4" cy="30.6" r="4.2" fill="#dc2626" stroke="#450a0a" stroke-width="1.1"/>` +
    `<circle cx="29.4" cy="30.6" r="2.2" fill="#fca5a5" fill-opacity="0.6"/>` +
    // Triple wild emerald-gold beast claw slash marks across parchment
    `<path d="M11.8 18.8C18.2 18.6 25.2 21.6 31.8 27.6M13.6 13.8C20.4 14.4 27.8 18 35.2 24.4M10.4 24.2C16.2 24.4 22.4 27.2 27.4 32" stroke="#052e16" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M11.8 18.8C18.2 18.6 25.2 21.6 31.8 27.6M13.6 13.8C20.4 14.4 27.8 18 35.2 24.4M10.4 24.2C16.2 24.4 22.4 27.2 27.4 32" stroke="url(#baug-jungle_contract-clw)" stroke-width="1.65" stroke-linecap="round"/>` +
    // XP star sparkles
    `<path d="M36.6 12.6L37.4 14.6L39.4 15.4L37.4 16.2L36.6 18.2L35.8 16.2L33.8 15.4L35.8 14.6Z" fill="#6ee7b7"/>`
  ),

  // 24. Pair Shielding (common/Silver): dual interlocked silver-cyan developer avatars embraced by shared steel-blue protective dome
  pair_shield: augmentCard(
    'pair_shield',
    'silver',
    '',
    { bg0: '#12253d', bg1: '#0b1629', bg2: '#050914', glow0: '#38bdf8', glow1: '#94a3b8', cx: 24, cy: 24 },
    `<linearGradient id="baug-pair_shield-dm" x1="9" y1="9" x2="39" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.48"/>` +
      `<stop offset="55%" stop-color="#38bdf8" stop-opacity="0.22"/>` +
      `<stop offset="100%" stop-color="#1e3a8a" stop-opacity="0.42"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-pair_shield-av" x1="12" y1="15" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="55%" stop-color="#94a3b8"/>` +
      `<stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>`,
    // Shared steel-blue protective shield dome
    `<path d="M24 8.6L37.8 13.8V24.6C37.8 32.6 32.2 37.8 24 40.4C15.8 37.8 10.2 32.6 10.2 24.6V13.8L24 8.6Z" fill="url(#baug-pair_shield-dm)" stroke="#38bdf8" stroke-width="1.65" stroke-linejoin="round"/>` +
    // Left developer avatar silhouette
    `<circle cx="19" cy="19.2" r="3.4" fill="url(#baug-pair_shield-av)" stroke="#0f172a" stroke-width="1"/>` +
    `<path d="M13.2 31.6C13.2 27.4 15.6 24.6 19 24.6C22.4 24.6 24.8 27.4 24.8 31.6Z" fill="url(#baug-pair_shield-av)" stroke="#0f172a" stroke-width="1.05" stroke-linejoin="round"/>` +
    // Right developer avatar silhouette
    `<circle cx="29" cy="19.2" r="3.4" fill="#bae6fd" stroke="#0f172a" stroke-width="1"/>` +
    `<path d="M23.2 31.6C23.2 27.4 25.6 24.6 29 24.6C32.4 24.6 34.8 27.4 34.8 31.6Z" fill="#7dd3fc" stroke="#0f172a" stroke-width="1.05" stroke-linejoin="round"/>` +
    // Interlocked link heart/clasp between both developers
    `<circle cx="24" cy="27.6" r="2.6" fill="#0c4a6e" stroke="#fef08a" stroke-width="1.1"/>` +
    `<circle cx="24" cy="27.6" r="0.9" fill="#ffffff"/>` +
    // Bright dome apex highlight
    `<path d="M14.4 14.8L24 11.2L33.6 14.8" stroke="#ecfeff" stroke-width="1.25" stroke-linecap="round" opacity="0.9"/>`
  ),

  // 25. Shared Resources (rare/Gold): luminous emerald-gold dual-port power bank streaming mirrored healing energy bolts
  shared_resources: augmentCard(
    'shared_resources',
    'gold',
    '',
    { bg0: '#122b26', bg1: '#0a1a1d', bg2: '#050a0e', glow0: '#34d399', glow1: '#fbbf24', cx: 24, cy: 24 },
    `<linearGradient id="baug-shared_resources-pb" x1="18" y1="12" x2="30" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="40%" stop-color="#10b981"/>` +
      `<stop offset="100%" stop-color="#064e3b"/>` +
    `</linearGradient>`,
    // Mirrored emerald-gold healing cables / energy bolts streaming left & right
    `<path d="M18.4 24H12.2L9.4 21M18.4 24H12.2L9.4 27" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M29.6 24H35.8L38.6 21M29.6 24H35.8L38.6 27" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Left & right terminal receiver nodes
    `<rect x="6.6" y="19.6" width="4.4" height="8.8" rx="1.4" fill="#065f46" stroke="#6ee7b7" stroke-width="1.1"/>` +
    `<rect x="37" y="19.6" width="4.4" height="8.8" rx="1.4" fill="#78350f" stroke="#fde047" stroke-width="1.1"/>` +
    // Drop shadow
    `<rect x="17.8" y="12.5" width="12.4" height="23.5" rx="3" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.6"/>` +
    // Central dual-port power bank chassis
    `<rect x="21" y="9.8" width="6" height="3.2" rx="1" fill="#fde047" stroke="#451a03" stroke-width="1"/>` +
    `<rect x="17.6" y="12.4" width="12.8" height="23.6" rx="2.8" fill="url(#baug-shared_resources-pb)" stroke="#052e16" stroke-width="1.3"/>` +
    // Charge bars + central glowing healing bolt
    `<rect x="19.8" y="15.2" width="8.4" height="18" rx="1.4" fill="#052e16" fill-opacity="0.58"/>` +
    `<path d="M25.2 17.8L21.4 24.4H24.2L22.8 30.2L26.8 23.6H23.8L25.2 17.8Z" fill="#fef08a"/>` +
    // Twin glowing USB-C side port collars
    `<rect x="16.2" y="22.2" width="2.2" height="3.6" rx="0.6" fill="#a7f3d0"/>` +
    `<rect x="29.6" y="22.2" width="2.2" height="3.6" rx="0.6" fill="#fef08a"/>`
  ),

  // 26. Coordinated Strike (rare/Gold): twin converging gold-crimson laser sights locking onto one fractured high-priority target
  coordinated_strike: augmentCard(
    'coordinated_strike',
    'gold',
    '',
    { bg0: '#2d1324', bg1: '#190a1b', bg2: '#09040d', glow0: '#ef4444', glow1: '#fbbf24', cx: 29, cy: 24 },
    `<linearGradient id="baug-coordinated_strike-gld" x1="7" y1="11" x2="30" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.35"/>` +
      `<stop offset="100%" stop-color="#fde047"/>` +
    `</linearGradient>` +
    `<linearGradient id="baug-coordinated_strike-red" x1="7" y1="37" x2="30" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb7185" stop-opacity="0.35"/>` +
      `<stop offset="100%" stop-color="#f43f5e"/>` +
    `</linearGradient>`,
    // Fractured high-priority target crosshair on right
    `<circle cx="29.5" cy="24" r="10.2" stroke="#fca5a5" stroke-width="1.65" stroke-dasharray="9 3"/>` +
    `<circle cx="29.5" cy="24" r="5.6" fill="#7f1d1d" fill-opacity="0.55" stroke="#fef08a" stroke-width="1.25"/>` +
    `<path d="M29.5 10.6V15.6M29.5 32.4V37.4M16.2 24H21.2M37.8 24H41.6" stroke="#f8fafc" stroke-width="1.5" stroke-linecap="round"/>` +
    // Twin converging laser sight beams (gold from top-left, crimson from bottom-left)
    `<path d="M7.6 12.2L29.5 24" stroke="#fbbf24" stroke-width="4.2" stroke-linecap="round" opacity="0.32"/>` +
    `<path d="M7.6 12.2L29.5 24" stroke="url(#baug-coordinated_strike-gld)" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M7.6 35.8L29.5 24" stroke="#ef4444" stroke-width="4.2" stroke-linecap="round" opacity="0.35"/>` +
    `<path d="M7.6 35.8L29.5 24" stroke="url(#baug-coordinated_strike-red)" stroke-width="2" stroke-linecap="round"/>` +
    // Emitter nodes on left
    `<circle cx="8.6" cy="12.8" r="2.2" fill="#fef08a" stroke="#78350f" stroke-width="0.9"/>` +
    `<circle cx="8.6" cy="35.2" r="2.2" fill="#fb7185" stroke="#7f1d1d" stroke-width="0.9"/>` +
    // Blazing convergence lock burst
    `<path d="M29.5 18.6L31 22.5L34.9 24L31 25.5L29.5 29.4L28 25.5L24.1 24L28 22.5Z" fill="#fffbeb"/>` +
    `<circle cx="29.5" cy="24" r="1.7" fill="#ef4444"/>`
  ),
};

// Painted Silver cyber-chip fallback emblem (unique baug-fallback-* IDs)
export const AUGMENT_FALLBACK_SVG = augmentCard(
  'fallback',
  'silver',
  '',
  { bg0: '#14253b', bg1: '#0c1728', bg2: '#050912', glow0: '#38bdf8', glow1: '#94a3b8', cx: 24, cy: 24 },
  `<linearGradient id="baug-fallback-chp" x1="14" y1="14" x2="34" y2="34" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#e2e8f0"/>` +
    `<stop offset="50%" stop-color="#64748b"/>` +
    `<stop offset="100%" stop-color="#1e293b"/>` +
  `</linearGradient>` +
  `<linearGradient id="baug-fallback-gem" x1="19" y1="19" x2="29" y2="29" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#ecfeff"/>` +
    `<stop offset="50%" stop-color="#38bdf8"/>` +
    `<stop offset="100%" stop-color="#0284c7"/>` +
  `</linearGradient>`,
  `<rect x="14.5" y="14.5" width="19" height="19" rx="3" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.6"/>` +
  `<path d="M19 10V14.5M24 10V14.5M29 10V14.5M19 33.5V38M24 33.5V38M29 33.5V38M10 19H14.5M10 24H14.5M10 29H14.5M33.5 19H38M33.5 24H38M33.5 29H38" stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"/>` +
  `<rect x="14.5" y="14.5" width="19" height="19" rx="3" fill="url(#baug-fallback-chp)" stroke="#0f172a" stroke-width="1.25"/>` +
  `<polygon points="24,18 30,24 24,30 18,24" fill="url(#baug-fallback-gem)" stroke="#082f49" stroke-width="1"/>` +
  `<circle cx="24" cy="24" r="1.4" fill="#ffffff"/>`
);

// ---------------------------------------------------------------------------
// 6 Full-Color Painted Summoner Spell Emblems (matching shared/moba/spells.js)
// ---------------------------------------------------------------------------
export const SPELL_ICONS_FULL = {
  // 1. Flash (Alt+Tab, #ffe066): overlapping translucent dark-glass app windows pierced diagonally by molten gold-white teleport bolt
  flash: spellCard(
    'flash',
    {
      bg0: '#2e2410', bg1: '#1a1509', bg2: '#090704',
      glow0: '#ffe066', glow1: '#f59e0b',
      rim0: '#fef9c3', rim1: '#ffe066', rim2: '#d97706',
      ring: '#ffe066', cx: 24, cy: 24,
    },
    `<linearGradient id="bsp-flash-w1" x1="8" y1="12" x2="27" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#334155"/>` +
      `<stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsp-flash-w2" x1="20" y1="18" x2="39" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/>` +
      `<stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsp-flash-blt" x1="11" y1="36" x2="37" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f59e0b"/>` +
      `<stop offset="45%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Back app window (top-left)
    `<rect x="9.6" y="13.2" width="17.2" height="13.4" rx="2.2" fill="url(#bsp-flash-w1)" stroke="#94a3b8" stroke-width="1.15" opacity="0.88"/>` +
    `<path d="M10.2 16.4H26.2" stroke="#64748b" stroke-width="0.9"/>` +
    `<circle cx="12.2" cy="14.8" r="0.8" fill="#fb7185"/>` +
    `<circle cx="14.6" cy="14.8" r="0.8" fill="#fde047"/>` +
    // Front app window (bottom-right)
    `<rect x="21.4" y="21.2" width="17.2" height="13.4" rx="2.2" transform="translate(1 1.4)" fill="#03060e" opacity="0.55"/>` +
    `<rect x="21.4" y="21.2" width="17.2" height="13.4" rx="2.2" fill="url(#bsp-flash-w2)" stroke="#fef08a" stroke-width="1.2"/>` +
    `<path d="M22 24.4H38" stroke="#fbbf24" stroke-opacity="0.7" stroke-width="0.9"/>` +
    `<circle cx="24" cy="22.8" r="0.8" fill="#34d399"/>` +
    `<circle cx="26.4" cy="22.8" r="0.8" fill="#38bdf8"/>` +
    // Blazing diagonal molten gold-white teleport bolt piercing across windows
    `<path d="M10.6 35.8L22.8 22.8L26.2 26.2L37.4 11.4L25 20.6L21.8 17.4L10.6 35.8Z" stroke="#f59e0b" stroke-width="3.6" stroke-linejoin="round" opacity="0.38"/>` +
    `<path d="M10.6 35.8L22.8 22.8L26.2 26.2L37.4 11.4L25 20.6L21.8 17.4L10.6 35.8Z" fill="url(#bsp-flash-blt)" stroke="#451a03" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M14.2 32.4L22.6 22.6M26.2 24.2L34.8 14.2" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round"/>` +
    // Golden teleport spark motes
    `<path d="M35.2 10.2L36 12.2L38 13L36 13.8L35.2 15.8L34.4 13.8L32.4 13L34.4 12.2Z" fill="#fffbeb"/>` +
    `<circle cx="13.4" cy="34.8" r="1.4" fill="#fef08a"/>`
  ),

  // 2. Heal (Coffee Break, #7ed957): steaming emerald-rimmed porcelain coffee mug with glowing lime-white medical cross and jade wisps
  heal: spellCard(
    'heal',
    {
      bg0: '#102d1d', bg1: '#091b14', bg2: '#040a08',
      glow0: '#7ed957', glow1: '#10b981',
      rim0: '#d9f99d', rim1: '#7ed957', rim2: '#059669',
      ring: '#7ed957', cx: 23, cy: 26,
    },
    `<linearGradient id="bsp-heal-mug" x1="12" y1="18" x2="32" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="48%" stop-color="#bbf7d0"/>` +
      `<stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsp-heal-cof" x1="13" y1="19" x2="31" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#92400e"/>` +
      `<stop offset="100%" stop-color="#451a03"/>` +
    `</linearGradient>`,
    // Rising restorative jade-lime steam wisps
    `<path d="M18.2 16.2C16.8 13.6 19.6 12 18.2 9.4M23.2 15.6C21.8 12.8 24.8 11.2 23.4 8.6M28.2 16.4C26.8 14 29.4 12.4 28.2 10" stroke="#86efac" stroke-width="1.65" stroke-linecap="round"/>` +
    // Drop shadow
    `<rect x="12.5" y="19.8" width="18.6" height="17.8" rx="4" transform="translate(1.2 1.7)" fill="#03060e" opacity="0.58"/>` +
    // Mug handle on right
    `<path d="M30.6 22.8H33.6C36 22.8 37.6 24.5 37.6 26.8C37.6 29.2 36 30.8 33.6 30.8H30.6" stroke="#052e16" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M30.6 22.8H33.6C36 22.8 37.6 24.5 37.6 26.8C37.6 29.2 36 30.8 33.6 30.8H30.6" stroke="#bef264" stroke-width="2.3" stroke-linecap="round"/>` +
    // Porcelain coffee mug body
    `<path d="M12.4 20.6H31V32.4C31 35.4 28.6 37.6 25.6 37.6H17.8C14.8 37.6 12.4 35.4 12.4 32.4V20.6Z" fill="url(#bsp-heal-mug)" stroke="#052e16" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Emerald rim + rich roasted coffee top oval
    `<ellipse cx="21.7" cy="20.6" rx="9.3" ry="2.7" fill="url(#bsp-heal-cof)" stroke="#4ade80" stroke-width="1.2"/>` +
    // Crisp luminous lime-white medical cross on mug belly
    `<rect x="19.9" y="25.2" width="3.6" height="9.4" rx="1" fill="#16a34a" stroke="#052e16" stroke-width="0.7"/>` +
    `<rect x="17" y="28.1" width="9.4" height="3.6" rx="1" fill="#16a34a" stroke="#052e16" stroke-width="0.7"/>` +
    `<path d="M21.7 26.4V33.4M18.2 29.9H25.2" stroke="#ecfccb" stroke-width="1.5" stroke-linecap="round"/>` +
    // Specular mug glaze
    `<path d="M14.6 24.2V32.2" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.82"/>`
  ),

  // 3. Ghost (Overtime, #39c2ff): after-hours neon-cyan holographic speed-runner silhouette & triple velocity chevrons through ghosted grid
  ghost: spellCard(
    'ghost',
    {
      bg0: '#0d2642', bg1: '#08162b', bg2: '#040915',
      glow0: '#39c2ff', glow1: '#3b82f6',
      rim0: '#bae6fd', rim1: '#39c2ff', rim2: '#1d4ed8',
      ring: '#39c2ff', cx: 25, cy: 24,
    },
    `<linearGradient id="bsp-ghost-run" x1="17" y1="11" x2="36" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/>` +
      `<stop offset="48%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#1d4ed8"/>` +
    `</linearGradient>`,
    // Ghosted vertical phase-through gridlines
    `<path d="M16 11V37M24 10V38M32 11V37" stroke="#38bdf8" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="2.5 2.5"/>` +
    // Triple layered electric-blue velocity chevrons trailing left
    `<path d="M9 17.5L13.5 23.5L9 29.5" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M14 16.5L19 23.5L14 30.5" stroke="#7dd3fc" stroke-opacity="0.72" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M19 15.5L24.5 23.5L19 31.5" stroke="#e0f2fe" stroke-opacity="0.88" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Holographic speed-runner silhouette leaning into full sprint
    `<g transform="translate(1 1.6)" opacity="0.55">` +
      `<circle cx="32.5" cy="14.2" r="3.4" fill="#03060e"/>` +
      `<path d="M24 21L30 18.6L35.8 22.8M29.4 19.6L26 26.8L33 30.2L31 36.6M26 26.8L20.4 33.4" stroke="#03060e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>` +
    `<circle cx="32.4" cy="14" r="3.3" fill="url(#bsp-ghost-run)" stroke="#082f49" stroke-width="1.05"/>` +
    `<path d="M23.8 20.8L30 18.4L35.8 22.6M29.4 19.4L26 26.6L33.2 30L31.2 36.4M26 26.6L20.4 33.2" stroke="#082f49" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M23.8 20.8L30 18.4L35.8 22.6M29.4 19.4L26 26.6L33.2 30L31.2 36.4M26 26.6L20.4 33.2" stroke="url(#bsp-ghost-run)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M26 35.8H37.8" stroke="#a5f3fc" stroke-opacity="0.7" stroke-width="1.2" stroke-linecap="round"/>`
  ),

  // 4. Barrier (Ctrl+Z, #bfe6ff): sculpted crystalline ice-blue hexagonal undo shield forged around frosted-white curved return arrow
  barrier: spellCard(
    'barrier',
    {
      bg0: '#142a40', bg1: '#0c192b', bg2: '#050a14',
      glow0: '#bfe6ff', glow1: '#38bdf8',
      rim0: '#f0f9ff', rim1: '#bfe6ff', rim2: '#0284c7',
      ring: '#bfe6ff', cx: 24, cy: 24,
    },
    `<linearGradient id="bsp-barrier-hex" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f0f9ff"/>` +
      `<stop offset="42%" stop-color="#7dd3fc"/>` +
      `<stop offset="82%" stop-color="#0284c7"/>` +
      `<stop offset="100%" stop-color="#1e3a8a"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<polygon points="24,8.8 37.2,16.4 37.2,31.6 24,39.2 10.8,31.6 10.8,16.4" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.6"/>` +
    // Sculpted crystalline hexagonal undo shield
    `<polygon points="24,8.6 37.2,16.2 37.2,31.8 24,39.4 10.8,31.8 10.8,16.2" fill="url(#bsp-barrier-hex)" stroke="#082f49" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Faceted ice bevel planes
    `<polygon points="24,8.6 37.2,16.2 24,24 10.8,16.2" fill="#ffffff" fill-opacity="0.28"/>` +
    `<polygon points="24,11.8 34.4,17.8 34.4,30.2 24,36.2 13.6,30.2 13.6,17.8" fill="#0c4a6e" fill-opacity="0.46" stroke="#e0f2fe" stroke-opacity="0.72" stroke-width="0.95"/>` +
    // Radiant frosted-white curved Ctrl+Z undo return arrow
    `<path d="M17.2 21.8H26.4C29.8 21.8 32 23.9 32 26.8C32 29.7 29.8 31.8 26.4 31.8H21.2" stroke="#082f49" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M21 17.6L15.8 21.8L21 26" stroke="#082f49" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M17.2 21.8H26.4C29.8 21.8 32 23.9 32 26.8C32 29.7 29.8 31.8 26.4 31.8H21.2" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M21 17.6L15.8 21.8L21 26" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Specular crystal gleam
    `<path d="M14.2 16.4L24 10.8" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.9"/>`
  ),

  // 5. Ignite (Escalate, #ff7a1a): roaring corporate-fire orange-crimson flame pillar wrapping blazing golden upward escalation arrow
  ignite: spellCard(
    'ignite',
    {
      bg0: '#36160c', bg1: '#200c08', bg2: '#0b0404',
      glow0: '#ff7a1a', glow1: '#ef4444',
      rim0: '#fed7aa', rim1: '#ff7a1a', rim2: '#dc2626',
      ring: '#ff7a1a', cx: 24, cy: 26,
    },
    `<linearGradient id="bsp-ignite-flm" x1="12" y1="39" x2="36" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#991b1b"/>` +
      `<stop offset="35%" stop-color="#ef4444"/>` +
      `<stop offset="72%" stop-color="#ff7a1a"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsp-ignite-arr" x1="17" y1="16" x2="31" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="48%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<path d="M24 8.5C28.8 14.5 35.6 19.6 35.6 28C35.6 34.4 30.6 39 24 39C17.4 39 12.4 34.4 12.4 28C12.4 22.8 15.8 18.8 18.6 15.4C19.2 18.2 21 19.2 21.8 19.2C20.8 14.8 22.2 11.4 24 8.5Z" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.6"/>` +
    // Roaring corporate-fire outer crimson-orange flame pillar
    `<path d="M24 8.2C28.8 14.4 35.6 19.6 35.6 28C35.6 34.4 30.6 39 24 39C17.4 39 12.4 34.4 12.4 28C12.4 22.8 15.8 18.8 18.6 15.4C19.2 18.2 21 19.2 21.8 19.2C20.8 14.8 22.2 11.2 24 8.2Z" fill="url(#bsp-ignite-flm)" stroke="#450a0a" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Inner glowing amber flame heart
    `<path d="M24 16.4C27.4 20.6 31.2 23.8 31.2 29.2C31.2 33.4 28 36.2 24 36.2C20 36.2 16.8 33.4 16.8 29.2C16.8 24.4 20.8 20.4 24 16.4Z" fill="#fb923c" fill-opacity="0.72"/>` +
    // Blazing golden upward escalation arrow
    `<path d="M24 15.6L30.8 23.6H26.6V33.6H21.4V23.6H17.2L24 15.6Z" fill="url(#bsp-ignite-arr)" stroke="#7c2d12" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M24 18.4V31.4" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" opacity="0.88"/>` +
    // Rising hot ember sparks
    `<circle cx="14.2" cy="14.2" r="1.4" fill="#fef08a"/>` +
    `<circle cx="34.4" cy="15.8" r="1.2" fill="#fed7aa"/>` +
    `<circle cx="36.2" cy="21.4" r="1" fill="#fde047"/>`
  ),

  // 6. Smite (kill -9, #ff3b8a): neon-magenta-crimson terminal crosshair pierced vertically by white-hot -9 termination lightning bolt
  smite: spellCard(
    'smite',
    {
      bg0: '#340f24', bg1: '#1d0817', bg2: '#0a030a',
      glow0: '#ff3b8a', glow1: '#dc2626',
      rim0: '#fbcfe8', rim1: '#ff3b8a', rim2: '#be123c',
      ring: '#ff3b8a', cx: 24, cy: 24,
    },
    `<linearGradient id="bsp-smite-blt" x1="20" y1="7" x2="29" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="40%" stop-color="#fbcfe8"/>` +
      `<stop offset="78%" stop-color="#ff3b8a"/>` +
      `<stop offset="100%" stop-color="#e11d48"/>` +
    `</linearGradient>`,
    // Precision neon-magenta-crimson terminal crosshair ring
    `<circle cx="24" cy="24" r="12.6" stroke="#ff3b8a" stroke-width="2" fill="#4c0519" fill-opacity="0.34"/>` +
    `<circle cx="24" cy="24" r="8.2" stroke="#fda4af" stroke-opacity="0.72" stroke-width="1.1" stroke-dasharray="4 2.4"/>` +
    `<path d="M8.5 24H14.6M33.4 24H39.5" stroke="#fbcfe8" stroke-width="1.9" stroke-linecap="round"/>` +
    // Geometric vector "-9" termination markers flanking the bolt (left "-" dash, right "9" glyph)
    `<path d="M12.6 17.8H16.6" stroke="#fde047" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M35.6 16.6C35.6 15.1 34.4 14 33 14C31.6 14 30.5 15.1 30.5 16.5C30.5 17.9 31.6 18.9 33 18.9C34.4 18.9 35.6 17.9 35.6 16.6ZM35.6 16.6V20.2C35.6 21.8 34.4 22.8 32.6 22.8H31.2" stroke="#fde047" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Lethal white-hot vertical termination lightning bolt
    `<path d="M26.6 7.4L18.4 23.6H23.6L21.2 40.6L30 22.4H24.6L26.6 7.4Z" stroke="#ff3b8a" stroke-width="3.6" stroke-linejoin="round" opacity="0.4"/>` +
    `<path d="M26.6 7.4L18.4 23.6H23.6L21.2 40.6L30 22.4H24.6L26.6 7.4Z" fill="url(#bsp-smite-blt)" stroke="#4c0519" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M25.4 10.6L20.6 22.2H25.2L22.8 35.4" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>`
  ),
};

// Painted gold keycap-bolt fallback emblem (unique bsp-fallback-* IDs)
export const SPELL_FALLBACK_SVG = spellCard(
  'fallback',
  {
    bg0: '#2a2212', bg1: '#17130b', bg2: '#080604',
    glow0: '#fbbf24', glow1: '#38bdf8',
    rim0: '#fef08a', rim1: '#fbbf24', rim2: '#b45309',
    ring: '#fbbf24', cx: 24, cy: 24,
  },
  `<linearGradient id="bsp-fallback-cap" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#475569"/>` +
    `<stop offset="55%" stop-color="#1e293b"/>` +
    `<stop offset="100%" stop-color="#0f172a"/>` +
  `</linearGradient>` +
  `<linearGradient id="bsp-fallback-blt" x1="19" y1="14" x2="29" y2="33" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#ffffff"/>` +
    `<stop offset="48%" stop-color="#fef08a"/>` +
    `<stop offset="100%" stop-color="#f59e0b"/>` +
  `</linearGradient>`,
  `<rect x="12.4" y="12.4" width="23.2" height="23.2" rx="4.5" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.6"/>` +
  `<rect x="12.4" y="12.4" width="23.2" height="23.2" rx="4.5" fill="url(#bsp-fallback-cap)" stroke="#fbbf24" stroke-width="1.35"/>` +
  `<rect x="15.2" y="14.6" width="17.6" height="17.6" rx="2.8" fill="#0f172a" stroke="#94a3b8" stroke-opacity="0.45" stroke-width="0.9"/>` +
  `<path d="M25.6 16.4L19.8 24H23.6L22.2 30.8L28.2 22.8H24.4L25.6 16.4Z" fill="url(#bsp-fallback-blt)" stroke="#451a03" stroke-width="0.9" stroke-linejoin="round"/>`
);

export function hasAugmentIcon(augId) {
  return typeof augId === 'string' && Object.hasOwn(AUGMENT_ICONS, augId);
}

export function hasSpellIcon(spellId) {
  return typeof spellId === 'string' && Object.hasOwn(SPELL_ICONS_FULL, spellId);
}

export function getAugmentSvg(augId) {
  return hasAugmentIcon(augId) ? AUGMENT_ICONS[augId] : AUGMENT_FALLBACK_SVG;
}

export function getSpellSvg(spellId) {
  return hasSpellIcon(spellId) ? SPELL_ICONS_FULL[spellId] : SPELL_FALLBACK_SVG;
}

export function augmentIconHtml(augId, size = 48) {
  const s = Math.max(10, Math.round(Number(size) || 48));
  const key = hasAugmentIcon(augId) ? augId : '_fallback';
  const ck = `aug:${key}:${s}`;
  let out = _iconHtmlCache.get(ck);
  if (out === undefined) {
    const raw = key === '_fallback' ? AUGMENT_FALLBACK_SVG : AUGMENT_ICONS[key];
    const uri = svgDataUriCached('aug', key, raw);
    out = `<span class="bsi bsi-aug" style="width:${s}px;height:${s}px"><img src="${uri}" width="${s}" height="${s}" alt="" draggable="false"></span>`;
    _iconHtmlCache.set(ck, out);
  }
  return out;
}

export function spellIconRichHtml(spellId, size = 28) {
  const s = Math.max(10, Math.round(Number(size) || 28));
  const key = hasSpellIcon(spellId) ? spellId : '_fallback';
  const ck = `sp:${key}:${s}`;
  let out = _iconHtmlCache.get(ck);
  if (out === undefined) {
    const raw = key === '_fallback' ? SPELL_FALLBACK_SVG : SPELL_ICONS_FULL[key];
    const uri = svgDataUriCached('sp', key, raw);
    out = `<span class="bsi bsi-spell bs-sp-ic" style="width:${s}px;height:${s}px;display:inline-flex;align-items:center;justify-content:center;line-height:0;flex-shrink:0"><img src="${uri}" width="${s}" height="${s}" alt="" draggable="false"></span>`;
    _iconHtmlCache.set(ck, out);
  }
  return out;
}

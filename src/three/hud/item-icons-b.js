// src/three/hud/item-icons-b.js - Bespoke painted MOBA item emblems (Batch 2: 20 core/counter/active items + fallback).
// ViewBox 0 0 48 48, default 24x24, unique bi-<itemId>- gradient/clip IDs, zero raw Unicode emojis.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

function standardCard(id, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, rim0, rim1, rim2, cx = 24, cy = 23 } = palette;
  return (
    `<svg viewBox="0 0 48 48" width="24" height="24" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bi-${id}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="52%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-${id}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.52"/>` +
    `<stop offset="55%" stop-color="${glow1}" stop-opacity="0.22"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bi-${id}-rim" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${rim0}"/>` +
    `<stop offset="50%" stop-color="${rim1}"/>` +
    `<stop offset="100%" stop-color="${rim2}"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-${id}-bevel" x1="3" y1="3" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>` +
    `<stop offset="45%" stop-color="#ffffff" stop-opacity="0.06"/>` +
    `<stop offset="100%" stop-color="#000000" stop-opacity="0.25"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bi-${id}-bg)" stroke="url(#bi-${id}-rim)" stroke-width="1.5"/>` +
    `<rect x="2.4" y="2.4" width="43.2" height="43.2" rx="7.2" fill="url(#bi-${id}-glow)"/>` +
    `<rect x="3" y="3" width="42" height="42" rx="6.5" stroke="url(#bi-${id}-bevel)" stroke-width="0.95"/>` +
    `<path d="M5.5 9V6.5C5.5 5.95 5.95 5.5 6.5 5.5H9M39 5.5H41.5C42.05 5.5 42.5 5.95 42.5 6.5V9M42.5 39V41.5C42.5 42.05 42.05 42.5 41.5 42.5H39M9 42.5H6.5C5.95 42.5 5.5 42.05 5.5 41.5V39" stroke="${rim0}" stroke-opacity="0.34" stroke-width="0.9" stroke-linecap="round"/>` +
    body +
    `</svg>`
  );
}

function activeCard(id, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, cx = 24, cy = 24 } = palette;
  const pip = (x, y) =>
    `<polygon points="${x},${y - 3.1} ${x + 3.1},${y} ${x},${y + 3.1} ${x - 3.1},${y}" fill="#22d3ee" fill-opacity="0.38"/>` +
    `<polygon points="${x},${y - 2.1} ${x + 2.1},${y} ${x},${y + 2.1} ${x - 2.1},${y}" fill="url(#bi-${id}-pip)" stroke="#fef9c3" stroke-width="0.55"/>` +
    `<circle cx="${x}" cy="${y}" r="0.7" fill="#ffffff"/>`;

  return (
    `<svg viewBox="0 0 48 48" width="24" height="24" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bi-${id}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="52%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-${id}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.58"/>` +
    `<stop offset="55%" stop-color="${glow1}" stop-opacity="0.24"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bi-${id}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#22d3ee"/>` +
    `<stop offset="28%" stop-color="#fef08a"/>` +
    `<stop offset="52%" stop-color="#fbbf24"/>` +
    `<stop offset="76%" stop-color="#38bdf8"/>` +
    `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-${id}-bevel" x1="45" y1="3" x2="3" y2="45" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.72"/>` +
    `<stop offset="50%" stop-color="#22d3ee" stop-opacity="0.45"/>` +
    `<stop offset="100%" stop-color="#fbbf24" stop-opacity="0.65"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-${id}-pip" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="#fef08a"/>` +
    `<stop offset="55%" stop-color="#fbbf24"/>` +
    `<stop offset="100%" stop-color="#22d3ee"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="#22d3ee" stroke-opacity="0.28" stroke-width="1"/>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bi-${id}-bg)" stroke="url(#bi-${id}-rim)" stroke-width="1.75"/>` +
    `<rect x="2.6" y="2.6" width="42.8" height="42.8" rx="7" fill="url(#bi-${id}-glow)"/>` +
    `<rect x="3.5" y="3.5" width="41" height="41" rx="6" stroke="url(#bi-${id}-bevel)" stroke-width="0.9"/>` +
    body +
    pip(6.5, 6.5) +
    pip(41.5, 6.5) +
    pip(6.5, 41.5) +
    pip(41.5, 41.5) +
    `</svg>`
  );
}

export const ITEM_ICONS_B = {
  // 1. Noise-Cancelling Headphones: violet-indigo ANC studio headphones + magenta/cyan acoustic waves
  headphones: standardCard(
    'headphones',
    {
      bg0: '#1f123d', bg1: '#120a26', bg2: '#070512',
      glow0: '#a855f7', glow1: '#22d3ee',
      rim0: '#e9d5ff', rim1: '#8b5cf6', rim2: '#22d3ee',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bi-headphones-band" x1="10" y1="8" x2="38" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e9d5ff"/>` +
      `<stop offset="35%" stop-color="#c084fc"/>` +
      `<stop offset="72%" stop-color="#7c3aed"/>` +
      `<stop offset="100%" stop-color="#312e81"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-headphones-cup" x1="8" y1="21" x2="18" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d8b4fe"/>` +
      `<stop offset="40%" stop-color="#8b5cf6"/>` +
      `<stop offset="80%" stop-color="#4c1d95"/>` +
      `<stop offset="100%" stop-color="#1e1b4b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-headphones-cupR" x1="40" y1="21" x2="30" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d8b4fe"/>` +
      `<stop offset="40%" stop-color="#8b5cf6"/>` +
      `<stop offset="80%" stop-color="#4c1d95"/>` +
      `<stop offset="100%" stop-color="#1e1b4b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-headphones-wave" x1="17" y1="24" x2="31" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee"/>` +
      `<stop offset="50%" stop-color="#f0abfc"/>` +
      `<stop offset="100%" stop-color="#22d3ee"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M11 25C11 15.8 16.6 9.5 24 9.5C31.4 9.5 37 15.8 37 25" stroke="#04030c" stroke-width="5.2" stroke-linecap="round"/>` +
      `<rect x="7" y="21.5" width="9.5" height="16.5" rx="4.5" fill="#04030c"/>` +
      `<rect x="31.5" y="21.5" width="9.5" height="16.5" rx="4.5" fill="#04030c"/>` +
    `</g>` +
    // Glowing acoustic waves & equalizer core between earcups
    `<path d="M18.2 25.2C16.8 27.6 16.8 31.4 18.2 33.8M29.8 25.2C31.2 27.6 31.2 31.4 29.8 33.8" stroke="#22d3ee" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>` +
    `<path d="M19.8 29.5L21.6 25.2L23.4 33.4L25.4 24.4L27.2 32.2L28.6 29.5" stroke="#22d3ee" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.28"/>` +
    `<path d="M19.8 29.5L21.6 25.2L23.4 33.4L25.4 24.4L27.2 32.2L28.6 29.5" stroke="url(#bi-headphones-wave)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Sculpted headband arch + cushion
    `<path d="M10.8 25.5C10.8 15.5 16.5 9.2 24 9.2C31.5 9.2 37.2 15.5 37.2 25.5" stroke="#0c0720" stroke-width="6.2" stroke-linecap="round"/>` +
    `<path d="M10.8 25.5C10.8 15.5 16.5 9.2 24 9.2C31.5 9.2 37.2 15.5 37.2 25.5" stroke="url(#bi-headphones-band)" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M16.5 11.4C18.8 10 21.3 9.3 24 9.3C26.7 9.3 29.2 10 31.5 11.4" stroke="#f5d0fe" stroke-width="1.4" stroke-linecap="round" opacity="0.9"/>` +
    // Inner dark foam crown pad
    `<path d="M16.2 13.6C18.5 12.1 21.1 11.4 24 11.4C26.9 11.4 29.5 12.1 31.8 13.6" stroke="#1e1b4b" stroke-width="2.2" stroke-linecap="round"/>` +
    // Left earcup: plush pad + metallic shell + cyan ANC ring
    `<rect x="12.5" y="21.5" width="4.4" height="16" rx="2.2" fill="#1e1b4b" stroke="#090718" stroke-width="1"/>` +
    `<path d="M7.2 26.2C7.2 22.8 9.6 21 12.5 21H13.6V38H12.5C9.6 38 7.2 36.2 7.2 32.8V26.2Z" fill="url(#bi-headphones-cup)" stroke="#120926" stroke-width="1.2"/>` +
    `<path d="M9.6 25.2V33.8" stroke="#22d3ee" stroke-width="1.7" stroke-linecap="round"/>` +
    `<path d="M9.6 25.2V33.8" stroke="#ecfeff" stroke-width="0.7" stroke-linecap="round"/>` +
    `<path d="M11.6 23.2V27.6" stroke="#f3e8ff" stroke-width="1" stroke-linecap="round" opacity="0.8"/>` +
    // Right earcup: plush pad + metallic shell + cyan ANC ring
    `<rect x="31.1" y="21.5" width="4.4" height="16" rx="2.2" fill="#1e1b4b" stroke="#090718" stroke-width="1"/>` +
    `<path d="M40.8 26.2C40.8 22.8 38.4 21 35.5 21H34.4V38H35.5C38.4 38 40.8 36.2 40.8 32.8V26.2Z" fill="url(#bi-headphones-cupR)" stroke="#120926" stroke-width="1.2"/>` +
    `<path d="M38.4 25.2V33.8" stroke="#22d3ee" stroke-width="1.7" stroke-linecap="round"/>` +
    `<path d="M38.4 25.2V33.8" stroke="#ecfeff" stroke-width="0.7" stroke-linecap="round"/>` +
    `<path d="M36.4 23.2V27.6" stroke="#f3e8ff" stroke-width="1" stroke-linecap="round" opacity="0.8"/>` +
    // Specular spark on top crown
    `<path d="M24 6.2L24.7 8.1L26.6 8.8L24.7 9.5L24 11.4L23.3 9.5L21.4 8.8L23.3 8.1Z" fill="#f5d0fe" opacity="0.9"/>`
  ),

  // 2. Cloud Credits: luminous sky-blue & violet cloud + emerald health crystal core + gold credit badge
  cloud_credits: standardCard(
    'cloud_credits',
    {
      bg0: '#102442', bg1: '#0b152b', bg2: '#060a16',
      glow0: '#38bdf8', glow1: '#a78bfa',
      rim0: '#bae6fd', rim1: '#6366f1', rim2: '#fbbf24',
      cx: 23, cy: 23,
    },
    `<linearGradient id="bi-cloud_credits-cld" x1="10" y1="11" x2="36" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f0f9ff"/>` +
      `<stop offset="32%" stop-color="#38bdf8"/>` +
      `<stop offset="72%" stop-color="#818cf8"/>` +
      `<stop offset="100%" stop-color="#4c1d95"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-cloud_credits-gem" x1="18" y1="17" x2="28" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d1fae5"/>` +
      `<stop offset="38%" stop-color="#34d399"/>` +
      `<stop offset="78%" stop-color="#059669"/>` +
      `<stop offset="100%" stop-color="#064e3b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-cloud_credits-coin" x1="29" y1="27" x2="41" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="45%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<path d="M14.2 35.8H35C38.8 35.8 41.8 32.9 41.8 29.2C41.8 25.9 39.4 23.2 36.2 22.7C35.4 16.5 30.2 12 24 12C18.5 12 13.9 15.7 12.6 20.8C9.2 21.5 6.8 24.4 6.8 27.9C6.8 32.3 10.1 35.8 14.2 35.8Z" transform="translate(1.2 2)" fill="#030712" opacity="0.58"/>` +
    // Main painted sky-violet cloud body
    `<path d="M14 34.8H34.6C38.4 34.8 41.4 31.9 41.4 28.2C41.4 24.9 39 22.2 35.8 21.7C35 15.5 29.8 11 23.6 11C18.1 11 13.5 14.7 12.2 19.8C8.8 20.5 6.4 23.4 6.4 26.9C6.4 31.3 9.7 34.8 14 34.8Z" fill="url(#bi-cloud_credits-cld)" stroke="#0f172a" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Crisp white specular cloud ridge
    `<path d="M14.2 19.5C15.5 15.4 19.2 12.8 23.6 12.8C27.5 12.8 30.9 14.9 32.7 18.1" stroke="#f0f9ff" stroke-width="1.5" stroke-linecap="round" opacity="0.88"/>` +
    `<path d="M8.6 26.5C8.6 24.3 10.1 22.5 12.2 21.9" stroke="#e0f2fe" stroke-width="1.2" stroke-linecap="round" opacity="0.75"/>` +
    // Fused emerald health crystal core
    `<polygon points="23,16.8 29.2,24.6 23,32.6 16.8,24.6" fill="#052e16" stroke="#a7f3d0" stroke-width="0.8" opacity="0.45" transform="scale(1.08) translate(-1.7 -1.9)"/>` +
    `<polygon points="23,17.2 28.8,24.6 23,32.2 17.2,24.6" fill="url(#bi-cloud_credits-gem)" stroke="#064e3b" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="23,17.2 28.8,24.6 23,24.6" fill="#a7f3d0" fill-opacity="0.45"/>` +
    `<polygon points="23,17.2 17.2,24.6 23,24.6" fill="#ecfdf5" fill-opacity="0.62"/>` +
    `<path d="M23 22V27.4M20.3 24.7H25.7" stroke="#ecfdf5" stroke-width="1.75" stroke-linecap="round"/>` +
    // Golden credit coin badge bottom-right
    `<circle cx="34.8" cy="33.5" r="7.2" fill="#070a14" opacity="0.6" transform="translate(0.9 1.2)"/>` +
    `<circle cx="34.8" cy="33.5" r="6.8" fill="url(#bi-cloud_credits-coin)" stroke="#451a03" stroke-width="1.2"/>` +
    `<circle cx="34.8" cy="33.5" r="4.8" stroke="#fef9c3" stroke-width="0.8" stroke-opacity="0.85"/>` +
    `<polygon points="34.8,30.2 37.5,33.5 34.8,36.8 32.1,33.5" fill="#78350f"/>` +
    `<polygon points="34.8,31.2 36.6,33.5 34.8,35.8 33,33.5" fill="#fef08a"/>` +
    `<path d="M39.2 26.8L39.8 28.4L41.4 29L39.8 29.6L39.2 31.2L38.6 29.6L37 29L38.6 28.4Z" fill="#fef9c3"/>`
  ),

  // 3. Firewall Appliance: blazing orange-crimson brick wall + overlapping violet-cyan hexagonal magic ward
  firewall: standardCard(
    'firewall',
    {
      bg0: '#2d120e', bg1: '#180c17', bg2: '#090710',
      glow0: '#f97316', glow1: '#818cf8',
      rim0: '#fdba74', rim1: '#ef4444', rim2: '#818cf8',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bi-firewall-brk" x1="8" y1="15" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb923c"/>` +
      `<stop offset="45%" stop-color="#dc2626"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-firewall-flm" x1="18" y1="6" x2="22" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="48%" stop-color="#f97316"/>` +
      `<stop offset="100%" stop-color="#ef4444"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-firewall-hex" x1="20" y1="16" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee"/>` +
      `<stop offset="52%" stop-color="#818cf8"/>` +
      `<stop offset="100%" stop-color="#a855f7"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-firewall-ward" cx="30" cy="27" r="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee" stop-opacity="0.48"/>` +
      `<stop offset="65%" stop-color="#818cf8" stop-opacity="0.28"/>` +
      `<stop offset="100%" stop-color="#312e81" stop-opacity="0.1"/>` +
    `</radialGradient>`,
    // Drop shadow
    `<rect x="7.5" y="15.5" width="31" height="24" rx="2.5" transform="translate(1.2 1.8)" fill="#05030a" opacity="0.62"/>` +
    // Blazing parapet flames above brick wall
    `<path d="M11 16C10.5 12.2 13 9.2 14.5 7.5C15.5 10.4 17.6 11.4 18.8 14.8C19.6 11 21.8 8.2 24 6.5C26.2 9.4 28.4 11.2 28.8 15C30.4 12.2 32.5 10.4 33.4 8.5C35.2 11.2 36.2 13.6 35.8 16.5Z" fill="url(#bi-firewall-flm)"/>` +
    `<path d="M14.5 15.8C14.8 13.4 16 11.8 17 10.8C17.8 12.6 18.4 13.8 18.5 15.8ZM22.2 15.8C22.4 12.8 23.4 10.6 24.4 9.4C25.5 11.8 26.2 13.6 26.1 15.8Z" fill="#fef08a" opacity="0.9"/>` +
    // Glowing molten mortar backing
    `<rect x="7.5" y="15.5" width="30.5" height="23.5" rx="2.2" fill="#fb923c" stroke="#450a0a" stroke-width="1.2"/>` +
    // 3 rows of staggered armored bricks
    `<g fill="url(#bi-firewall-brk)" stroke="#2b0709" stroke-width="1">` +
      `<rect x="8.3" y="16.3" width="9.2" height="6.5" rx="1"/>` +
      `<rect x="18.8" y="16.3" width="9.4" height="6.5" rx="1"/>` +
      `<rect x="29.5" y="16.3" width="7.7" height="6.5" rx="1"/>` +
      `<rect x="8.3" y="24" width="5.2" height="6.5" rx="1"/>` +
      `<rect x="14.8" y="24" width="9.8" height="6.5" rx="1"/>` +
      `<rect x="25.9" y="24" width="11.3" height="6.5" rx="1"/>` +
      `<rect x="8.3" y="31.7" width="9.8" height="6.5" rx="1"/>` +
      `<rect x="19.4" y="31.7" width="9.6" height="6.5" rx="1"/>` +
      `<rect x="30.3" y="31.7" width="6.9" height="6.5" rx="1"/>` +
    `</g>` +
    // Brick top highlights
    `<path d="M9.4 17.5H16.4M20 17.5H27M16 25.2H23.4M9.5 32.9H17" stroke="#fed7aa" stroke-width="0.9" stroke-linecap="round" opacity="0.72"/>` +
    // Overlapping luminous violet-cyan hexagonal magic ward
    `<polygon points="30.5,16 39.8,21.4 39.8,32.2 30.5,37.6 21.2,32.2 21.2,21.4" fill="#09071a" fill-opacity="0.52" transform="translate(0.9 1.2)"/>` +
    `<polygon points="30.5,16 39.8,21.4 39.8,32.2 30.5,37.6 21.2,32.2 21.2,21.4" fill="url(#bi-firewall-ward)" stroke="url(#bi-firewall-hex)" stroke-width="2.1" stroke-linejoin="round"/>` +
    `<polygon points="30.5,19.8 36.5,23.3 36.5,30.3 30.5,33.8 24.5,30.3 24.5,23.3" stroke="#a5f3fc" stroke-width="1" stroke-opacity="0.8" stroke-linejoin="round"/>` +
    `<path d="M30.5 22.8L33.4 26.8L30.5 30.8L27.6 26.8Z" fill="#e0f2fe" stroke="#22d3ee" stroke-width="0.8"/>` +
    `<circle cx="30.5" cy="16" r="1.2" fill="#e0f2fe"/>` +
    `<circle cx="39.8" cy="21.4" r="1.1" fill="#c4b5fd"/>` +
    `<circle cx="21.2" cy="32.2" r="1.1" fill="#67e8f9"/>`
  ),

  // 4. Standing Desk: armored steel-and-emerald motorized standing desk + green-gold defensive shield crest
  standing_desk: standardCard(
    'standing_desk',
    {
      bg0: '#0e281d', bg1: '#0a1815', bg2: '#050b0b',
      glow0: '#22c55e', glow1: '#fbbf24',
      rim0: '#86efac', rim1: '#22c55e', rim2: '#fbbf24',
      cx: 24, cy: 21,
    },
    `<linearGradient id="bi-standing_desk-stl" x1="7" y1="20" x2="41" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/>` +
      `<stop offset="45%" stop-color="#94a3b8"/>` +
      `<stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-standing_desk-gld" x1="16" y1="7" x2="32" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="48%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-standing_desk-emr" x1="18" y1="9" x2="30" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#bbf7d0"/>` +
      `<stop offset="45%" stop-color="#22c55e"/>` +
      `<stop offset="100%" stop-color="#14532d"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.6">` +
      `<rect x="6.5" y="21" width="35" height="5" rx="1.6" fill="#030807"/>` +
      `<rect x="11" y="25.5" width="4.5" height="13.5" rx="1" fill="#030807"/>` +
      `<rect x="32.5" y="25.5" width="4.5" height="13.5" rx="1" fill="#030807"/>` +
      `<rect x="8.5" y="37.2" width="9.5" height="2.8" rx="1.2" fill="#030807"/>` +
      `<rect x="30" y="37.2" width="9.5" height="2.8" rx="1.2" fill="#030807"/>` +
    `</g>` +
    // Crossbar & dual motorized armored legs
    `<rect x="14.5" y="27.2" width="19" height="3" rx="1" fill="#334155" stroke="#0f172a" stroke-width="0.9"/>` +
    `<rect x="11" y="25.2" width="4.6" height="13" rx="0.9" fill="url(#bi-standing_desk-stl)" stroke="#0f172a" stroke-width="1.1"/>` +
    `<rect x="32.4" y="25.2" width="4.6" height="13" rx="0.9" fill="url(#bi-standing_desk-stl)" stroke="#0f172a" stroke-width="1.1"/>` +
    // Hydraulic actuator collars & stabilizer feet
    `<rect x="10.2" y="30.2" width="6.2" height="2.4" rx="0.7" fill="#22c55e" stroke="#052e16" stroke-width="0.8"/>` +
    `<rect x="31.6" y="30.2" width="6.2" height="2.4" rx="0.7" fill="#22c55e" stroke="#052e16" stroke-width="0.8"/>` +
    `<rect x="8.2" y="36.8" width="10.2" height="3.2" rx="1.4" fill="url(#bi-standing_desk-stl)" stroke="#0f172a" stroke-width="1.1"/>` +
    `<rect x="29.6" y="36.8" width="10.2" height="3.2" rx="1.4" fill="url(#bi-standing_desk-stl)" stroke="#0f172a" stroke-width="1.1"/>` +
    // Elevation chevrons between legs
    `<path d="M21 35.5L24 32.5L27 35.5M21.8 38.6L24 36.4L26.2 38.6" stroke="#4ade80" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>` +
    // Heavy armored desktop slab + glowing emerald LED strip
    `<rect x="6.5" y="20.8" width="35" height="5.2" rx="1.6" fill="url(#bi-standing_desk-stl)" stroke="#0f172a" stroke-width="1.25"/>` +
    `<line x1="8.5" y1="22.1" x2="39.5" y2="22.1" stroke="#f8fafc" stroke-width="0.9" stroke-linecap="round" opacity="0.8"/>` +
    `<rect x="8.5" y="23.6" width="31" height="1.5" rx="0.75" fill="#22c55e"/>` +
    // Glowing green-gold defensive shield crest mounted on top
    `<path d="M24 6.8L33 10.2V16.6C33 21.1 29.1 24.4 24 26.2C18.9 24.4 15 21.1 15 16.6V10.2L24 6.8Z" fill="#04120b" opacity="0.55" transform="translate(0.9 1.2)"/>` +
    `<path d="M24 6.8L33 10.2V16.6C33 21.1 29.1 24.4 24 26.2C18.9 24.4 15 21.1 15 16.6V10.2L24 6.8Z" fill="url(#bi-standing_desk-gld)" stroke="#422006" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M24 9.1L30.8 11.7V16.5C30.8 19.9 27.9 22.5 24 23.9C20.1 22.5 17.2 19.9 17.2 16.5V11.7L24 9.1Z" fill="url(#bi-standing_desk-emr)"/>` +
    `<path d="M24 9.1V23.9C20.1 22.5 17.2 19.9 17.2 16.5V11.7L24 9.1Z" fill="#dcfce7" fill-opacity="0.28"/>` +
    `<path d="M24 12.2L25.4 15.1L28.4 15.7L26.1 17.8L26.7 20.8L24 19.3L21.3 20.8L21.9 17.8L19.6 15.7L22.6 15.1Z" fill="#fef08a" stroke="#14532d" stroke-width="0.6"/>`
  ),

  // 5. VPN Hoodie: deep-indigo & electric-teal hooded cloak + cyan visor eyes + gold encryption padlock
  vpn_hoodie: standardCard(
    'vpn_hoodie',
    {
      bg0: '#111b40', bg1: '#0a1129', bg2: '#050814',
      glow0: '#14b8a6', glow1: '#3b82f6',
      rim0: '#5eead4', rim1: '#3b82f6', rim2: '#facc15',
      cx: 24, cy: 22,
    },
    `<linearGradient id="bi-vpn_hoodie-clk" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#3b82f6"/>` +
      `<stop offset="45%" stop-color="#1e1b4b"/>` +
      `<stop offset="100%" stop-color="#0b1026"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-vpn_hoodie-trim" x1="12" y1="9" x2="36" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#5eead4"/>` +
      `<stop offset="50%" stop-color="#14b8a6"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-vpn_hoodie-lock" x1="19" y1="29" x2="29" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#facc15"/>` +
      `<stop offset="100%" stop-color="#a16207"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<path d="M24 7.5C16.8 7.5 12.2 13.4 11.4 21.5L7.2 35.8C7.2 37.8 9.2 39.2 12 39.2H36C38.8 39.2 40.8 37.8 40.8 35.8L36.6 21.5C35.8 13.4 31.2 7.5 24 7.5Z" transform="translate(1.2 1.8)" fill="#02040a" opacity="0.65"/>` +
    // Draped shoulders & hood body
    `<path d="M24 7.5C16.8 7.5 12.4 13.2 11.6 21.2L7.4 35.4C7 37.4 8.8 39 11.6 39H36.4C39.2 39 41 37.4 40.6 35.4L36.4 21.2C35.6 13.2 31.2 7.5 24 7.5Z" fill="url(#bi-vpn_hoodie-clk)" stroke="#070a18" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Electric-teal hood rim & tactical shoulder seams
    `<path d="M13 24.5C13.3 15.8 17.2 10 24 10C30.8 10 34.7 15.8 35 24.5" stroke="url(#bi-vpn_hoodie-trim)" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M10.8 35.5L14.5 26.5M37.2 35.5L33.5 26.5" stroke="#14b8a6" stroke-width="1.3" stroke-linecap="round" opacity="0.72"/>` +
    // Deep shadowy face cavity inside hood
    `<path d="M24 12.6C18.8 12.6 15.6 17.2 15.6 23.2C15.6 26.8 19.3 29.4 24 29.4C28.7 29.4 32.4 26.8 32.4 23.2C32.4 17.2 29.2 12.6 24 12.6Z" fill="#03050f" stroke="#1e3a8a" stroke-width="0.9"/>` +
    // Glowing cyan visor eyes inside hood
    `<path d="M18.2 21.2L22.5 22.3L21.5 24L18.4 23Z" fill="#22d3ee" stroke="#ecfeff" stroke-width="0.5"/>` +
    `<path d="M29.8 21.2L25.5 22.3L26.5 24L29.6 23Z" fill="#22d3ee" stroke="#ecfeff" stroke-width="0.5"/>` +
    `<line x1="18.8" y1="22.1" x2="21.8" y2="22.9" stroke="#ffffff" stroke-width="0.9" stroke-linecap="round"/>` +
    `<line x1="29.2" y1="22.1" x2="26.2" y2="22.9" stroke="#ffffff" stroke-width="0.9" stroke-linecap="round"/>` +
    // Golden encryption padlock clasped at chest
    `<path d="M21 31.4V29.3C21 27.6 22.3 26.4 24 26.4C25.7 26.4 27 27.6 27 29.3V31.4" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>` +
    `<rect x="18.8" y="31.2" width="10.4" height="8.4" rx="1.8" fill="url(#bi-vpn_hoodie-lock)" stroke="#422006" stroke-width="1.15"/>` +
    `<line x1="20.4" y1="32.6" x2="27.6" y2="32.6" stroke="#fef9c3" stroke-width="0.85" stroke-linecap="round" opacity="0.85"/>` +
    `<circle cx="24" cy="34.8" r="1.25" fill="#422006"/>` +
    `<path d="M24 35.6V37.6" stroke="#422006" stroke-width="1.35" stroke-linecap="round"/>`
  ),

  // 6. Ultrawide Monitor: curved panoramic golden-rimmed ultrawide display + fiery crimson-gold crit reticle
  ultrawide: standardCard(
    'ultrawide',
    {
      bg0: '#291509', bg1: '#160d12', bg2: '#070910',
      glow0: '#f59e0b', glow1: '#ef4444',
      rim0: '#fde047', rim1: '#f59e0b', rim2: '#dc2626',
      cx: 24, cy: 21,
    },
    `<linearGradient id="bi-ultrawide-gld" x1="6" y1="11" x2="42" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="45%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-ultrawide-scr" x1="8" y1="13" x2="40" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1e293b"/>` +
      `<stop offset="48%" stop-color="#0f172a"/>` +
      `<stop offset="100%" stop-color="#1e1024"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-ultrawide-crit" cx="24" cy="21" r="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.95"/>` +
      `<stop offset="45%" stop-color="#ef4444" stop-opacity="0.55"/>` +
      `<stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Drop shadow
    `<path d="M6.2 12.2Q24 15.2 41.8 12.2V30.4Q24 27.6 6.2 30.4Z" transform="translate(1.2 2)" fill="#04050a" opacity="0.65"/>` +
    // Armored V-stand
    `<path d="M21 29.2H27L28.5 36.2H19.5Z" fill="#64748b" stroke="#0f172a" stroke-width="1.1"/>` +
    `<path d="M13.5 38.8L18.5 35.4H29.5L34.5 38.8L33 40.4H15Z" fill="url(#bi-ultrawide-gld)" stroke="#451a03" stroke-width="1.1" stroke-linejoin="round"/>` +
    // Curved panoramic golden-rimmed display bezel
    `<path d="M5.8 11.8Q24 14.8 42.2 11.8V30.8Q24 28 5.8 30.8Z" fill="url(#bi-ultrawide-gld)" stroke="#451a03" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Curved deep-slate screen panel
    `<path d="M7.8 14Q24 16.6 40.2 14V28.5Q24 26.2 7.8 28.5Z" fill="url(#bi-ultrawide-scr)"/>` +
    // Diagonal screen gloss reflection
    `<path d="M9.5 14.5L17 15.3L12.5 27.6L8.2 28Z" fill="#ffffff" fill-opacity="0.08"/>` +
    // Blazing crimson-gold crit aura inside display
    `<circle cx="24" cy="21.2" r="10.5" fill="url(#bi-ultrawide-crit)"/>` +
    // Fiery sniper crit reticle
    `<circle cx="24" cy="21.2" r="7.4" stroke="#ef4444" stroke-width="1.9"/>` +
    `<circle cx="24" cy="21.2" r="4.4" stroke="#fde047" stroke-width="1.15" stroke-dasharray="3 2"/>` +
    `<path d="M24 9.5V15.5M24 26.9V32.9M12.2 21.2H18.2M29.8 21.2H35.8" stroke="#ef4444" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M24 10.4V15.2M24 27.2V32M13.2 21.2H18M30 21.2H34.8" stroke="#fef08a" stroke-width="1" stroke-linecap="round"/>` +
    // Blazing 4-point sniper crit star core
    `<path d="M24 16.5L25.4 19.8L28.7 21.2L25.4 22.6L24 25.9L22.6 22.6L19.3 21.2L22.6 19.8Z" fill="#fef08a" stroke="#ef4444" stroke-width="0.7"/>` +
    `<circle cx="24" cy="21.2" r="1.4" fill="#ffffff"/>`
  ),

  // 7. Letter Opener: ornate crimson-and-gold diagonal cyber-dagger with glowing scarlet blood-edge glint
  letter_opener: standardCard(
    'letter_opener',
    {
      bg0: '#2d0b14', bg1: '#18070f', bg2: '#090409',
      glow0: '#ef4444', glow1: '#fbbf24',
      rim0: '#fde047', rim1: '#ef4444', rim2: '#991b1b',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bi-letter_opener-slv" x1="20" y1="8" x2="39" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="55%" stop-color="#cbd5e1"/>` +
      `<stop offset="100%" stop-color="#64748b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-letter_opener-bld" x1="20" y1="26" x2="40" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#7f1d1d"/>` +
      `<stop offset="52%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#fecaca"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-letter_opener-gld" x1="12" y1="22" x2="26" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>`,
    // Sweeping scarlet slash arc behind blade
    `<path d="M12 16C18.5 10.5 29.5 8.5 39.5 10.5" stroke="#ef4444" stroke-width="2.2" stroke-linecap="round" opacity="0.32"/>` +
    `<path d="M29 36C35 31 38.5 23 39.8 14" stroke="#fbbf24" stroke-width="1.5" stroke-linecap="round" opacity="0.26"/>` +
    // Drop shadow
    `<g transform="translate(1.4 2)" opacity="0.62">` +
      `<path d="M40 8L28.5 26.8L21.2 19.5Z" fill="#040207"/>` +
      `<path d="M16.8 23.2L24.8 31.2L22.5 33.5L14.5 25.5Z" fill="#040207"/>` +
      `<path d="M18.2 29.8L11.5 36.5" stroke="#040207" stroke-width="5.2" stroke-linecap="round"/>` +
    `</g>` +
    // Razor cyber-dagger blade: upper silver edge + lower glowing scarlet blood-edge
    `<path d="M40.2 7.8L22.2 20.6L25 23.4Z" fill="url(#bi-letter_opener-slv)" stroke="#1e293b" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<path d="M40.2 7.8L25 23.4L27.8 26.2Z" fill="url(#bi-letter_opener-bld)" stroke="#450a0a" stroke-width="0.9" stroke-linejoin="round"/>` +
    // Blood-edge luminous crimson highlight & center ridge
    `<path d="M40 8L28.2 25.8" stroke="#fca5a5" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M39.5 8.5L25.4 22.6" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" opacity="0.9"/>` +
    // Ribbed crimson-obsidian hilt & golden diamond pommel
    `<path d="M19.8 28.2L11.6 36.4" stroke="#1c080d" stroke-width="5.6" stroke-linecap="round"/>` +
    `<path d="M19.8 28.2L11.6 36.4" stroke="#991b1b" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M17.4 29L19 30.6M15.1 31.3L16.7 32.9M12.8 33.6L14.4 35.2" stroke="#fbbf24" stroke-width="1.1" stroke-linecap="round"/>` +
    `<polygon points="10.2,34.4 13.6,37.8 9.2,40 7.8,38.6" fill="url(#bi-letter_opener-gld)" stroke="#451a03" stroke-width="1"/>` +
    // Ornate winged golden crossguard with ruby inlay
    `<path d="M15.6 21.8L26.2 32.4L23.5 34.4L19.5 30.2L17.8 28.5L13.6 24.5Z" fill="url(#bi-letter_opener-gld)" stroke="#451a03" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<circle cx="21" cy="27" r="2.2" fill="#ef4444" stroke="#fef08a" stroke-width="0.9"/>` +
    `<circle cx="20.5" cy="26.5" r="0.7" fill="#ffffff"/>` +
    // Razor glint star near tip
    `<path d="M34.8 11.2L35.7 13.7L38.2 14.6L35.7 15.5L34.8 18L33.9 15.5L31.4 14.6L33.9 13.7Z" fill="#ffffff"/>`
  ),

  // 8. Stack Overflow Premium: fiery-orange stacked knowledge bars erupting from arcane violet-gold chalice/orb
  stackoverflow: standardCard(
    'stackoverflow',
    {
      bg0: '#240f3b', bg1: '#140924', bg2: '#090512',
      glow0: '#f97316', glow1: '#a855f7',
      rim0: '#fbbf24', rim1: '#f97316', rim2: '#a855f7',
      cx: 24, cy: 22,
    },
    `<linearGradient id="bi-stackoverflow-bar" x1="14" y1="8" x2="36" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="45%" stop-color="#fbbf24"/>` +
      `<stop offset="82%" stop-color="#f97316"/>` +
      `<stop offset="100%" stop-color="#c2410c"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-stackoverflow-orb" cx="24" cy="31" r="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f3e8ff"/>` +
      `<stop offset="45%" stop-color="#c084fc"/>` +
      `<stop offset="85%" stop-color="#7e22ce"/>` +
      `<stop offset="100%" stop-color="#3b0764"/>` +
    `</radialGradient>` +
    `<linearGradient id="bi-stackoverflow-cup" x1="10" y1="25" x2="38" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="45%" stop-color="#d97706"/>` +
      `<stop offset="100%" stop-color="#581c87"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.6">` +
      `<path d="M11 26V36.5C11 38.2 12.4 39.5 14 39.5H34C35.6 39.5 37 38.2 37 36.5V26H33V35.5H15V26Z" fill="#04020a"/>` +
    `</g>` +
    // Glowing arcane violet energy orb rising inside chalice
    `<ellipse cx="24" cy="31.5" rx="9.5" ry="6.2" fill="url(#bi-stackoverflow-orb)"/>` +
    `<ellipse cx="24" cy="30.2" rx="6.2" ry="3.2" fill="#f3e8ff" opacity="0.45"/>` +
    // Fiery-orange stacked knowledge bars erupting upward in iconic fan
    `<rect x="15.8" y="29.5" width="16.4" height="3.6" rx="1.1" fill="url(#bi-stackoverflow-bar)" stroke="#431407" stroke-width="1"/>` +
    `<rect x="16.3" y="24.3" width="16.4" height="3.6" rx="1.1" transform="rotate(9 24 26)" fill="url(#bi-stackoverflow-bar)" stroke="#431407" stroke-width="1"/>` +
    `<rect x="17.3" y="19" width="16.4" height="3.6" rx="1.1" transform="rotate(20 25 20.8)" fill="url(#bi-stackoverflow-bar)" stroke="#431407" stroke-width="1"/>` +
    `<rect x="19" y="13.6" width="16.4" height="3.6" rx="1.1" transform="rotate(33 27 15.4)" fill="url(#bi-stackoverflow-bar)" stroke="#431407" stroke-width="1"/>` +
    `<rect x="21.5" y="8.8" width="16.2" height="3.5" rx="1.1" transform="rotate(47 29.5 10.6)" fill="url(#bi-stackoverflow-bar)" stroke="#431407" stroke-width="1"/>` +
    // Ornate golden-violet Stack Overflow chalice cradle
    `<path d="M10.5 25.2H14.5V34.6H33.5V25.2H37.5V35.8C37.5 37.9 35.8 39.5 33.7 39.5H14.3C12.2 39.5 10.5 37.9 10.5 35.8V25.2Z" fill="url(#bi-stackoverflow-cup)" stroke="#1e0a33" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M19 39.5H29L27.2 41.5H20.8Z" fill="#fbbf24" stroke="#451a03" stroke-width="0.9"/>` +
    `<line x1="14.5" y1="36.8" x2="33.5" y2="36.8" stroke="#fef08a" stroke-width="0.9" opacity="0.78"/>` +
    // Arcane sparks
    `<circle cx="13" cy="14" r="1.4" fill="#c084fc"/>` +
    `<circle cx="16.5" cy="9.5" r="1.1" fill="#fef08a"/>` +
    `<path d="M10.5 19.5L11.2 21.1L12.8 21.8L11.2 22.5L10.5 24.1L9.8 22.5L8.2 21.8L9.8 21.1Z" fill="#e9d5ff"/>`
  ),

  // 9. Midnight Oil: ornate brass oil lamp burning fierce violet-magenta & gold arcane flame with embers
  midnight_oil: standardCard(
    'midnight_oil',
    {
      bg0: '#290d33', bg1: '#150821', bg2: '#08040e',
      glow0: '#d946ef', glow1: '#f97316',
      rim0: '#fde047', rim1: '#d946ef', rim2: '#9333ea',
      cx: 24, cy: 20,
    },
    `<linearGradient id="bi-midnight_oil-flm" x1="24" y1="6" x2="24" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f5d0fe"/>` +
      `<stop offset="35%" stop-color="#d946ef"/>` +
      `<stop offset="72%" stop-color="#9333ea"/>` +
      `<stop offset="100%" stop-color="#f97316"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-midnight_oil-core" x1="24" y1="13" x2="24" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="45%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#f97316"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-midnight_oil-brs" x1="9" y1="27" x2="39" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="42%" stop-color="#fbbf24"/>` +
      `<stop offset="78%" stop-color="#b45309"/>` +
      `<stop offset="100%" stop-color="#451a03"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<ellipse cx="24.5" cy="39.5" rx="14.5" ry="3.2" fill="#040208" opacity="0.65"/>` +
    // Fierce violet-magenta outer arcane flame
    `<path d="M24 6.2C27.2 10.8 33.4 14.5 33.2 21.2C33.1 25.8 29.2 29.4 24 29.4C18.8 29.4 14.8 25.9 14.8 21.4C14.8 17.5 16.9 14.3 19.2 11.8C19 14.2 20 15.8 21.2 16.4C20.9 12.2 22.1 8.8 24 6.2Z" fill="url(#bi-midnight_oil-flm)" stroke="#4a044e" stroke-width="1.1" stroke-linejoin="round"/>` +
    // Inner blazing amber-gold flame core
    `<path d="M24.2 13.2C26.4 16.4 29.2 19 29.1 22.8C29 25.9 26.8 28.4 24 28.4C21.2 28.4 19 25.9 19 22.8C19 19.6 21.4 16.8 24.2 13.2Z" fill="url(#bi-midnight_oil-core)"/>` +
    `<path d="M24 19C25.3 21.1 26.2 22.6 26.2 24.5C26.2 26.2 25.2 27.4 24 27.4C22.8 27.4 21.8 26.2 21.8 24.5C21.8 22.6 22.7 21.1 24 19Z" fill="#ffffff" opacity="0.92"/>` +
    // Brass chamberstick thumb handle on right
    `<path d="M33.8 33.2C37.8 32.8 40.4 30.8 40.4 28.6C40.4 26.6 38.6 25.5 36.8 26.2C35.4 26.8 35.1 28.5 36.3 29.6" stroke="url(#bi-midnight_oil-brs)" stroke-width="2.5" stroke-linecap="round"/>` +
    // Ornate brass oil lamp cup, spout collar & saucer
    `<rect x="20.6" y="27.2" width="6.8" height="3.2" rx="1.1" fill="url(#bi-midnight_oil-brs)" stroke="#451a03" stroke-width="1"/>` +
    `<path d="M11 30.6H35.5C35.2 34.4 31.8 37.2 27.4 37.8H19.1C14.8 37.2 11.4 34.4 11 30.6Z" fill="url(#bi-midnight_oil-brs)" stroke="#451a03" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M9.2 37.2H37.4C37.4 39.2 35.5 40.4 32.8 40.4H13.8C11.1 40.4 9.2 39.2 9.2 37.2Z" fill="url(#bi-midnight_oil-brs)" stroke="#451a03" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<line x1="13.5" y1="32.2" x2="32.5" y2="32.2" stroke="#fef9c3" stroke-width="1" stroke-linecap="round" opacity="0.82"/>` +
    // Glowing floating embers
    `<circle cx="13.5" cy="14" r="1.4" fill="#f0abfc"/>` +
    `<circle cx="35.5" cy="13.2" r="1.5" fill="#fbbf24"/>` +
    `<circle cx="16.8" cy="8.8" r="1" fill="#fef08a"/>` +
    `<circle cx="32.8" cy="8.5" r="1.1" fill="#d946ef"/>`
  ),

  // 10. Server Rack Armor: monumental titanium-and-gold server rack tower + emerald fortress shield + LEDs
  server_rack: standardCard(
    'server_rack',
    {
      bg0: '#142030', bg1: '#0d1421', bg2: '#060a12',
      glow0: '#22c55e', glow1: '#fbbf24',
      rim0: '#f1f5f9', rim1: '#94a3b8', rim2: '#fbbf24',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-server_rack-tit" x1="10" y1="7" x2="38" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="35%" stop-color="#cbd5e1"/>` +
      `<stop offset="72%" stop-color="#475569"/>` +
      `<stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-server_rack-gld" x1="12" y1="7" x2="36" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-server_rack-emr" x1="18" y1="19" x2="30" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#bbf7d0"/>` +
      `<stop offset="45%" stop-color="#22c55e"/>` +
      `<stop offset="100%" stop-color="#14532d"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<rect x="10.5" y="7.5" width="27" height="33" rx="3" transform="translate(1.4 2)" fill="#03060c" opacity="0.65"/>` +
    // Monumental titanium fortress rack tower
    `<rect x="10.5" y="7.5" width="27" height="33" rx="2.8" fill="url(#bi-server_rack-tit)" stroke="#0f172a" stroke-width="1.35"/>` +
    // Golden fortress crown & base armor brackets
    `<path d="M10.5 11.2V9.8C10.5 8.5 11.5 7.5 12.8 7.5H35.2C36.5 7.5 37.5 8.5 37.5 9.8V11.2H10.5Z" fill="url(#bi-server_rack-gld)" stroke="#451a03" stroke-width="0.95"/>` +
    `<path d="M10.5 36.8H37.5V38.2C37.5 39.5 36.5 40.5 35.2 40.5H12.8C11.5 40.5 10.5 39.5 10.5 38.2V36.8Z" fill="url(#bi-server_rack-gld)" stroke="#451a03" stroke-width="0.95"/>` +
    // 4 dark recessed server blade bays
    `<rect x="13" y="13" width="22" height="4.8" rx="1" fill="#0f172a" stroke="#334155" stroke-width="0.7"/>` +
    `<rect x="13" y="19.2" width="22" height="4.8" rx="1" fill="#0f172a" stroke="#334155" stroke-width="0.7"/>` +
    `<rect x="13" y="25.4" width="22" height="4.8" rx="1" fill="#0f172a" stroke="#334155" stroke-width="0.7"/>` +
    `<rect x="13" y="31.6" width="22" height="4" rx="1" fill="#0f172a" stroke="#334155" stroke-width="0.7"/>` +
    // Bright status LEDs & blade louvers
    `<circle cx="15.5" cy="15.4" r="1.2" fill="#22c55e"/>` +
    `<circle cx="18.6" cy="15.4" r="1" fill="#38bdf8"/>` +
    `<line x1="22" y1="15.4" x2="32.5" y2="15.4" stroke="#64748b" stroke-width="1.3" stroke-linecap="round"/>` +
    `<circle cx="15.5" cy="21.6" r="1.2" fill="#fbbf24"/>` +
    `<circle cx="15.5" cy="27.8" r="1.2" fill="#22c55e"/>` +
    `<circle cx="15.5" cy="33.6" r="1.1" fill="#22c55e"/>` +
    `<circle cx="32.5" cy="33.6" r="1.1" fill="#fbbf24"/>` +
    // Prominent glowing emerald-and-gold fortress shield crest mounted front-center
    `<path d="M24 17.8L32.8 21.2V27.6C32.8 32.3 29 35.8 24 37.6C19 35.8 15.2 32.3 15.2 27.6V21.2L24 17.8Z" fill="#040d08" opacity="0.6" transform="translate(0.9 1.2)"/>` +
    `<path d="M24 17.8L32.8 21.2V27.6C32.8 32.3 29 35.8 24 37.6C19 35.8 15.2 32.3 15.2 27.6V21.2L24 17.8Z" fill="url(#bi-server_rack-gld)" stroke="#451a03" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M24 20.1L30.6 22.6V27.5C30.6 31 27.8 33.7 24 35.1C20.2 33.7 17.4 31 17.4 27.5V22.6L24 20.1Z" fill="url(#bi-server_rack-emr)"/>` +
    `<path d="M24 20.1V35.1C20.2 33.7 17.4 31 17.4 27.5V22.6L24 20.1Z" fill="#ecfdf5" fill-opacity="0.28"/>` +
    `<path d="M21.2 27.2H26.8M24 24.4V30" stroke="#ecfdf5" stroke-width="2" stroke-linecap="round"/>`
  ),

  // 11. JIT Compiler: jagged golden-crimson lightning bolt tearing across dark-gold processor core
  crit_compiler: standardCard(
    'crit_compiler',
    {
      bg0: '#29150b', bg1: '#150d15', bg2: '#070912',
      glow0: '#facc15', glow1: '#ef4444',
      rim0: '#fef08a', rim1: '#facc15', rim2: '#ef4444',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-crit_compiler-cpu" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#334155"/>` +
      `<stop offset="50%" stop-color="#1e293b"/>` +
      `<stop offset="100%" stop-color="#090d16"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-crit_compiler-gld" x1="11" y1="11" x2="37" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="52%" stop-color="#facc15"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-crit_compiler-blt" x1="36" y1="7" x2="11" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fefce8"/>` +
      `<stop offset="32%" stop-color="#facc15"/>` +
      `<stop offset="68%" stop-color="#fb923c"/>` +
      `<stop offset="100%" stop-color="#ef4444"/>` +
    `</linearGradient>`,
    // Processor IC pins on all 4 sides
    `<g stroke="url(#bi-crit_compiler-gld)" stroke-width="2.1" stroke-linecap="round">` +
      `<path d="M17 8.5V12.5M24 8.5V12.5M31 8.5V12.5"/>` +
      `<path d="M17 35.5V39.5M24 35.5V39.5M31 35.5V39.5"/>` +
      `<path d="M8.5 17H12.5M8.5 24H12.5M8.5 31H12.5"/>` +
      `<path d="M35.5 17H39.5M35.5 24H39.5M35.5 31H39.5"/>` +
    `</g>` +
    // Drop shadow + dark-gold processor body
    `<rect x="12" y="12" width="24" height="24" rx="3.2" transform="translate(1.2 1.8)" fill="#04050c" opacity="0.65"/>` +
    `<rect x="12" y="12" width="24" height="24" rx="3.2" fill="url(#bi-crit_compiler-cpu)" stroke="url(#bi-crit_compiler-gld)" stroke-width="1.65"/>` +
    `<rect x="16" y="16" width="16" height="16" rx="1.8" fill="#0f172a" stroke="#fb923c" stroke-width="1" stroke-opacity="0.78"/>` +
    `<path d="M18.5 19.5H21.5M26.5 28.5H29.5M18.5 28.5H20.5" stroke="#facc15" stroke-width="1.1" stroke-linecap="round" opacity="0.55"/>` +
    // Jagged golden-crimson lightning bolt tearing diagonally across the CPU
    `<path d="M35.8 6.5L16.5 22.8H24.6L11.8 41.5L32.4 23.6H24.4Z" fill="#ef4444" opacity="0.45" transform="scale(1.06) translate(-1.4 -1.4)"/>` +
    `<path d="M35.8 6.5L16.5 22.8H24.6L11.8 41.5L32.4 23.6H24.4Z" fill="#09050a" opacity="0.55" transform="translate(1.2 1.6)"/>` +
    `<path d="M35.8 6.5L16.5 22.8H24.6L11.8 41.5L32.4 23.6H24.4Z" fill="url(#bi-crit_compiler-blt)" stroke="#7f1d1d" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M32.4 10.8L20.5 21.3H26.4L17 34.8" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>` +
    // High-voltage discharge sparks
    `<path d="M38.5 12L41 10.5M9.5 34.5L7 36.2M36.5 33.5L39 35" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>`
  ),

  // 12. Strict Linter: crimson-and-silver crossed razor shears slashing a cracked green-red healing droplet
  grievous_linter: standardCard(
    'grievous_linter',
    {
      bg0: '#2b0d16', bg1: '#170811', bg2: '#09040a',
      glow0: '#ef4444', glow1: '#22c55e',
      rim0: '#f8fafc', rim1: '#ef4444', rim2: '#991b1b',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-grievous_linter-drp" x1="15" y1="12" x2="33" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#4ade80"/>` +
      `<stop offset="44%" stop-color="#22c55e"/>` +
      `<stop offset="56%" stop-color="#fb7185"/>` +
      `<stop offset="100%" stop-color="#b91c1c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-grievous_linter-bld" x1="11" y1="8" x2="35" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="52%" stop-color="#cbd5e1"/>` +
      `<stop offset="100%" stop-color="#64748b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-grievous_linter-hdl" x1="10" y1="28" x2="38" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb7185"/>` +
      `<stop offset="50%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>`,
    // Drop shadow behind droplet
    `<path d="M24 10.5C24 10.5 34.5 21.8 34.5 28.8C34.5 34.8 29.8 39.2 24 39.2C18.2 39.2 13.5 34.8 13.5 28.8C13.5 21.8 24 10.5 24 10.5Z" transform="translate(1.2 1.8)" fill="#040208" opacity="0.6"/>` +
    // Cracked green-to-red healing droplet
    `<path d="M24 10.2C24 10.2 34.4 21.5 34.4 28.6C34.4 34.6 29.8 39 24 39C18.2 39 13.6 34.6 13.6 28.6C13.6 21.5 24 10.2 24 10.2Z" fill="url(#bi-grievous_linter-drp)" stroke="#1f0910" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Jagged fracture crack slicing down the healing droplet
    `<path d="M24.2 14.5L21.8 20.5L26 24.8L22.5 30.8L25.4 37.5" stroke="#450a0a" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24.2 14.5L21.8 20.5L26 24.8L22.5 30.8L25.4 37.5" stroke="#fecdd3" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Crossed razor shear blades (left-top to right-bottom & right-top to left-bottom)
    `<path d="M10.4 9.5C13.8 10.2 18.2 13.5 25.4 23.6L22.2 26.2L11.2 13.8C9.8 12.2 9.4 10.4 10.4 9.5Z" fill="url(#bi-grievous_linter-bld)" stroke="#1e293b" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M37.6 9.5C34.2 10.2 29.8 13.5 22.6 23.6L25.8 26.2L36.8 13.8C38.2 12.2 38.6 10.4 37.6 9.5Z" fill="url(#bi-grievous_linter-bld)" stroke="#1e293b" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Crimson razor edge glints
    `<path d="M11.6 10.6L23.5 23.8M36.4 10.6L24.5 23.8" stroke="#ef4444" stroke-width="1.4" stroke-linecap="round"/>` +
    // Crimson armored shear finger loops
    `<path d="M22.2 26.2L17.4 31.8" stroke="url(#bi-grievous_linter-hdl)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M25.8 26.2L30.6 31.8" stroke="url(#bi-grievous_linter-hdl)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<circle cx="13.8" cy="35.4" r="4.6" stroke="url(#bi-grievous_linter-hdl)" stroke-width="2.8" fill="#18070f" fill-opacity="0.7"/>` +
    `<circle cx="34.2" cy="35.4" r="4.6" stroke="url(#bi-grievous_linter-hdl)" stroke-width="2.8" fill="#18070f" fill-opacity="0.7"/>` +
    // Gleaming central pivot rivet + slash flash
    `<circle cx="24" cy="24.6" r="2.6" fill="#ef4444" stroke="#f8fafc" stroke-width="1.1"/>` +
    `<circle cx="23.5" cy="24.1" r="0.85" fill="#ffffff"/>` +
    `<path d="M8.8 22.5L39.2 16.5" stroke="#fda4af" stroke-width="1.1" stroke-linecap="round" opacity="0.68"/>`
  ),

  // 13. Cold Cache: razor-faceted glacier-cyan & ice-white hexagonal crystal snowflake encasing glowing blue memory chip
  frost_cache: standardCard(
    'frost_cache',
    {
      bg0: '#0a2642', bg1: '#07172b', bg2: '#040a16',
      glow0: '#38bdf8', glow1: '#bae6fd',
      rim0: '#e0f2fe', rim1: '#38bdf8', rim2: '#0284c7',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-frost_cache-ice" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f0f9ff"/>` +
      `<stop offset="38%" stop-color="#bae6fd"/>` +
      `<stop offset="72%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-frost_cache-chip" x1="17" y1="17" x2="31" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#0369a1"/>` +
      `<stop offset="50%" stop-color="#0c4a6e"/>` +
      `<stop offset="100%" stop-color="#082f49"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-frost_cache-core" cx="24" cy="24" r="6" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="48%" stop-color="#7dd3fc"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</radialGradient>`,
    // Drop shadow
    `<polygon points="24,5.5 27.5,14.5 39.5,14.8 33.5,24 39.5,33.2 27.5,33.5 24,42.5 20.5,33.5 8.5,33.2 14.5,24 8.5,14.8 20.5,14.5" transform="translate(1.2 1.8)" fill="#020814" opacity="0.6"/>` +
    // Translucent crystal hex web
    `<polygon points="24,11.5 34.8,17.8 34.8,30.2 24,36.5 13.2,30.2 13.2,17.8" fill="#0284c7" fill-opacity="0.24" stroke="#7dd3fc" stroke-width="1.2"/>` +
    // 6 razor-faceted glacier crystal arms
    `<g stroke="#0c4a6e" stroke-width="0.95" stroke-linejoin="round">` +
      `<polygon points="24,5.5 26.8,13 24,16.5 21.2,13" fill="url(#bi-frost_cache-ice)"/>` +
      `<polygon points="24,42.5 26.8,35 24,31.5 21.2,35" fill="url(#bi-frost_cache-ice)"/>` +
      `<polygon points="40,14.8 35,20.8 30.8,20.2 32.2,16" fill="url(#bi-frost_cache-ice)"/>` +
      `<polygon points="8,33.2 13,27.2 17.2,27.8 15.8,32" fill="url(#bi-frost_cache-ice)"/>` +
      `<polygon points="40,33.2 32.2,32 30.8,27.8 35,27.2" fill="url(#bi-frost_cache-ice)"/>` +
      `<polygon points="8,14.8 15.8,16 17.2,20.2 13,20.8" fill="url(#bi-frost_cache-ice)"/>` +
    `</g>` +
    // Bright white ice-facet ridges
    `<path d="M24 6.5V15.5M24 32.5V41.5M9.2 15.5L16.5 19.8M31.5 28.2L38.8 32.5M38.8 15.5L31.5 19.8M16.5 28.2L9.2 32.5" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" opacity="0.88"/>` +
    // Encased glowing blue memory chip core + frosty pins
    `<g stroke="#bae6fd" stroke-width="1.5" stroke-linecap="round">` +
      `<path d="M21 15.6V18M24 15.6V18M27 15.6V18M21 30V32.4M24 30V32.4M27 30V32.4"/>` +
      `<path d="M15.6 21H18M15.6 24H18M15.6 27H18M30 21H32.4M30 24H32.4M30 27H32.4"/>` +
    `</g>` +
    `<rect x="17.8" y="17.8" width="12.4" height="12.4" rx="2.2" fill="url(#bi-frost_cache-chip)" stroke="#e0f2fe" stroke-width="1.4"/>` +
    `<polygon points="24,20 28,24 24,28 20,24" fill="url(#bi-frost_cache-core)"/>` +
    `<circle cx="24" cy="24" r="1.4" fill="#ffffff"/>`
  ),

  // 14. Thornmail Firewall: heavy spiked dark-bronze & steel server armor plate bristling with crimson-gold thorns
  thornmail_rack: standardCard(
    'thornmail_rack',
    {
      bg0: '#29140c', bg1: '#160d14', bg2: '#09070d',
      glow0: '#ef4444', glow1: '#d97706',
      rim0: '#fbbf24', rim1: '#d97706', rim2: '#ef4444',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-thornmail_rack-plt" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8"/>` +
      `<stop offset="45%" stop-color="#334155"/>` +
      `<stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-thornmail_rack-brz" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde047"/>` +
      `<stop offset="45%" stop-color="#d97706"/>` +
      `<stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-thornmail_rack-spk" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="45%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<polygon points="24,6 30,11 40,9 37,19 42,24 37,29 40,39 30,37 24,42 18,37 8,39 11,29 6,24 11,19 8,9 18,11" transform="translate(1.1 1.6)" fill="#040207" opacity="0.62"/>` +
    // 8 wicked glowing crimson-gold perimeter thorns
    `<g fill="url(#bi-thornmail_rack-spk)" stroke="#450a0a" stroke-width="1" stroke-linejoin="round">` +
      `<polygon points="24,5.4 27.2,12.5 20.8,12.5"/>` +
      `<polygon points="24,42.6 27.2,35.5 20.8,35.5"/>` +
      `<polygon points="5.4,24 12.5,20.8 12.5,27.2"/>` +
      `<polygon points="42.6,24 35.5,20.8 35.5,27.2"/>` +
      `<polygon points="9.2,9.2 17.5,12.4 12.4,17.5"/>` +
      `<polygon points="38.8,9.2 35.6,17.5 30.5,12.4"/>` +
      `<polygon points="9.2,38.8 12.4,30.5 17.5,35.6"/>` +
      `<polygon points="38.8,38.8 30.5,35.6 35.6,30.5"/>` +
    `</g>` +
    // Heavy chamfered dark-bronze & steel server armor plate
    `<polygon points="16.5,11.5 31.5,11.5 36.5,16.5 36.5,31.5 31.5,36.5 16.5,36.5 11.5,31.5 11.5,16.5" fill="url(#bi-thornmail_rack-plt)" stroke="url(#bi-thornmail_rack-brz)" stroke-width="2.1" stroke-linejoin="round"/>` +
    // Glowing red heated server rack louvers inside plate
    `<rect x="15.5" y="16.2" width="17" height="3.2" rx="1" fill="#09070d" stroke="#ef4444" stroke-width="0.9"/>` +
    `<rect x="15.5" y="22.4" width="17" height="3.2" rx="1" fill="#09070d" stroke="#ef4444" stroke-width="0.9"/>` +
    `<rect x="15.5" y="28.6" width="17" height="3.2" rx="1" fill="#09070d" stroke="#ef4444" stroke-width="0.9"/>` +
    `<line x1="17.2" y1="17.8" x2="30.8" y2="17.8" stroke="#f97316" stroke-width="1.2" stroke-linecap="round"/>` +
    `<line x1="17.2" y1="24" x2="30.8" y2="24" stroke="#ef4444" stroke-width="1.2" stroke-linecap="round"/>` +
    `<line x1="17.2" y1="30.2" x2="30.8" y2="30.2" stroke="#f97316" stroke-width="1.2" stroke-linecap="round"/>` +
    // Central protruding spiked crimson-gold armor boss
    `<polygon points="24,18.2 28.4,24 24,29.8 19.6,24" fill="url(#bi-thornmail_rack-spk)" stroke="#fef08a" stroke-width="1"/>` +
    `<circle cx="24" cy="24" r="1.4" fill="#fef9c3"/>`
  ),

  // 15. Cloud Backup: radiant golden-and-sky-blue guardian angel wings cradling a glowing emerald-gold cloud shield
  guardian_backup: standardCard(
    'guardian_backup',
    {
      bg0: '#102442', bg1: '#0b152b', bg2: '#060a16',
      glow0: '#fbbf24', glow1: '#38bdf8',
      rim0: '#fef08a', rim1: '#fbbf24', rim2: '#38bdf8',
      cx: 24, cy: 22,
    },
    `<linearGradient id="bi-guardian_backup-wng" x1="6" y1="10" x2="24" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="42%" stop-color="#fbbf24"/>` +
      `<stop offset="78%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-guardian_backup-wngR" x1="42" y1="10" x2="24" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="42%" stop-color="#fbbf24"/>` +
      `<stop offset="78%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-guardian_backup-gld" x1="16" y1="16" x2="32" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-guardian_backup-emr" x1="18" y1="18" x2="30" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a7f3d0"/>` +
      `<stop offset="48%" stop-color="#34d399"/>` +
      `<stop offset="100%" stop-color="#047857"/>` +
    `</linearGradient>`,
    // Celestial golden halo ring behind top
    `<ellipse cx="24" cy="11.4" rx="7.6" ry="2.4" stroke="#fef08a" stroke-width="1.6" opacity="0.92"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.8)" opacity="0.58">` +
      `<path d="M5.8 14.5C9.5 14 14.2 15.8 18 20L17 31C11.5 29.8 7.5 25.5 5.8 14.5Z" fill="#040712"/>` +
      `<path d="M42.2 14.5C38.5 14 33.8 15.8 30 20L31 31C36.5 29.8 40.5 25.5 42.2 14.5Z" fill="#040712"/>` +
      `<path d="M24 15.5L33 19V27C33 32.5 29 36.8 24 39C19 36.8 15 32.5 15 27V19Z" fill="#040712"/>` +
    `</g>` +
    // Outstretched radiant guardian angel wings (left & right layered plumes)
    `<path d="M5.6 13.8C10.5 13.6 15.4 16 18.8 20.2L17.4 23.6L8.2 19.6C6.8 17.8 5.9 15.8 5.6 13.8Z" fill="url(#bi-guardian_backup-wng)" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M7.6 19.5C11.8 19.8 15.4 21.8 18.2 24.8L17.2 28L9.6 25.2C8.3 23.4 7.7 21.5 7.6 19.5Z" fill="url(#bi-guardian_backup-wng)" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M10.4 25.4C13.4 26 15.8 27.4 17.6 29.6L16.8 32.4C13.6 31.6 11.2 29 10.4 25.4Z" fill="#38bdf8" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M42.4 13.8C37.5 13.6 32.6 16 29.2 20.2L30.6 23.6L39.8 19.6C41.2 17.8 42.1 15.8 42.4 13.8Z" fill="url(#bi-guardian_backup-wngR)" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M40.4 19.5C36.2 19.8 32.6 21.8 29.8 24.8L30.8 28L38.4 25.2C39.7 23.4 40.3 21.5 40.4 19.5Z" fill="url(#bi-guardian_backup-wngR)" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M37.6 25.4C34.6 26 32.2 27.4 30.4 29.6L31.2 32.4C34.4 31.6 36.8 29 37.6 25.4Z" fill="#38bdf8" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Emerald-gold cloud shield cradled in center
    `<path d="M24 15.2L33 18.8V26.8C33 32.2 29.1 36.4 24 38.6C18.9 36.4 15 32.2 15 26.8V18.8L24 15.2Z" fill="url(#bi-guardian_backup-gld)" stroke="#451a03" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M24 17.6L30.8 20.4V26.7C30.8 30.9 27.9 34.2 24 35.9C20.1 34.2 17.2 30.9 17.2 26.7V20.4L24 17.6Z" fill="url(#bi-guardian_backup-emr)"/>` +
    `<path d="M24 17.6V35.9C20.1 34.2 17.2 30.9 17.2 26.7V20.4L24 17.6Z" fill="#ecfdf5" fill-opacity="0.24"/>` +
    // Luminous cloud silhouette inside shield
    `<path d="M20.6 29.2H27.6C28.9 29.2 29.9 28.2 29.9 27C29.9 25.9 29.1 25 28 24.8C27.7 22.8 26 21.4 24 21.4C22.2 21.4 20.7 22.6 20.3 24.2C19.1 24.5 18.2 25.5 18.2 26.7C18.2 28.1 19.3 29.2 20.6 29.2Z" fill="#f0f9ff" stroke="#065f46" stroke-width="0.75"/>`
  ),

  // 16. Root Sudo: blazing gold-and-orange master root skeleton key piercing and shattering a cracked steel shield
  armor_shredder: standardCard(
    'armor_shredder',
    {
      bg0: '#29150b', bg1: '#151218', bg2: '#090910',
      glow0: '#f59e0b', glow1: '#ef4444',
      rim0: '#fde047', rim1: '#f59e0b', rim2: '#64748b',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-armor_shredder-shd" x1="11" y1="11" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#cbd5e1"/>` +
      `<stop offset="52%" stop-color="#64748b"/>` +
      `<stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-armor_shredder-key" x1="39" y1="8" x2="9" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="35%" stop-color="#fde047"/>` +
      `<stop offset="72%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#dc2626"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<path d="M24 10.5L36 15V24.5C36 31.2 31 36.2 24 39C17 36.2 12 31.2 12 24.5V15Z" transform="translate(1.2 1.8)" fill="#04050a" opacity="0.62"/>` +
    // Shattered left half of steel armor shield
    `<path d="M22.8 10.6L11.5 14.8V24.5C11.5 29.2 14 33.2 17.8 35.8L22.5 27.2L19.4 23.4L24.2 17.4Z" fill="url(#bi-armor_shredder-shd)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Shattered right half of steel armor shield (displaced outward by impact)
    `<path d="M26.6 11.4L36.8 15.2V24.8C36.8 31.2 32 36.2 25.2 38.8L22 37.2L26.8 29.2L23.6 25.4L28.5 19Z" fill="url(#bi-armor_shredder-shd)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Molten crimson-orange fault glow along the shatter seam
    `<path d="M24.2 12.2L26 18.2L21.5 24.4L24.8 28.4L19.8 36.6" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>` +
    `<path d="M24.2 12.2L26 18.2L21.5 24.4L24.8 28.4L19.8 36.6" stroke="#fde047" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Flying steel shard chips
    `<polygon points="37.8,29.5 41.2,28.5 39.8,32.2" fill="#94a3b8" stroke="#0f172a" stroke-width="0.7"/>` +
    `<polygon points="9.2,29 12,31.2 8.5,33" fill="#cbd5e1" stroke="#0f172a" stroke-width="0.7"/>` +
    // Blazing gold-orange master root skeleton key piercing diagonally
    `<path d="M31.6 16.4L10.4 37.6" stroke="#451a03" stroke-width="5.6" stroke-linecap="round"/>` +
    `<path d="M31.6 16.4L10.4 37.6" stroke="url(#bi-armor_shredder-key)" stroke-width="3.6" stroke-linecap="round"/>` +
    // Serrated root key teeth at bottom-left
    `<path d="M12.2 35.8L16.5 40.1L18.4 38.2L15.4 35.2L17.4 33.2L20.4 36.2L22.2 34.4L17.6 29.8Z" fill="url(#bi-armor_shredder-key)" stroke="#451a03" stroke-width="1.1" stroke-linejoin="round"/>` +
    // Ornate golden root key bow at top-right
    `<polygon points="35.6,7 41,12.4 35.6,17.8 30.2,12.4" fill="url(#bi-armor_shredder-key)" stroke="#451a03" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<polygon points="35.6,9.8 38.2,12.4 35.6,15 33,12.4" fill="#ef4444" stroke="#fef9c3" stroke-width="0.8"/>` +
    // Impact flash where key pierces shield center
    `<path d="M23.8 19.6L25 22.8L28.2 24L25 25.2L23.8 28.4L22.6 25.2L19.4 24L22.6 22.8Z" fill="#fef9c3" stroke="#ef4444" stroke-width="0.65"/>`
  ),

  // 17. CORS Bypass: unlocked amber-crimson padlock firing electric orange wedge shattering a cyan energy shield
  shield_breaker: standardCard(
    'shield_breaker',
    {
      bg0: '#29140c', bg1: '#111626', bg2: '#070f1c',
      glow0: '#fb923c', glow1: '#22d3ee',
      rim0: '#fde047', rim1: '#ef4444', rim2: '#22d3ee',
      cx: 25, cy: 24,
    },
    `<linearGradient id="bi-shield_breaker-lck" x1="7" y1="18" x2="23" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde047"/>` +
      `<stop offset="45%" stop-color="#fb923c"/>` +
      `<stop offset="85%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-shield_breaker-cy" x1="28" y1="9" x2="41" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#cffafe"/>` +
      `<stop offset="48%" stop-color="#22d3ee"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-shield_breaker-wdg" x1="20" y1="24" x2="42" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="38%" stop-color="#fde047"/>` +
      `<stop offset="78%" stop-color="#fb923c"/>` +
      `<stop offset="100%" stop-color="#ef4444"/>` +
    `</linearGradient>`,
    // Shattering cyan energy shield arc on the right (upper + lower split segments + flying shards)
    `<path d="M27.5 9.2C34 10.6 38.4 15.2 39.6 20.6L34.5 21.8C33.6 17.8 30.8 14.8 26.6 13.6Z" fill="url(#bi-shield_breaker-cy)" stroke="#083344" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M39.6 27.6C38.4 33 34 37.6 27.5 39L26.6 34.6C30.8 33.4 33.6 30.4 34.5 26.4Z" fill="url(#bi-shield_breaker-cy)" stroke="#083344" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="38.2,17.5 42.5,15.5 41.2,20.2" fill="#67e8f9" stroke="#083344" stroke-width="0.75"/>` +
    `<polygon points="38.4,30.5 42.6,32.5 40.8,27.8" fill="#22d3ee" stroke="#083344" stroke-width="0.75"/>` +
    `<polygon points="33.5,14.5 36.2,12 36.4,15.8" fill="#ecfeff" opacity="0.85"/>` +
    // Drop shadow behind padlock
    `<rect x="7" y="19.5" width="16.5" height="15.5" rx="2.8" transform="translate(1.1 1.6)" fill="#04050a" opacity="0.62"/>` +
    // Unlocked open padlock shackle
    `<path d="M10.8 19.8V14.6C10.8 11.4 13.3 9.2 16.4 9.2C18.9 9.2 20.9 10.6 21.6 12.8" stroke="#fef08a" stroke-width="2.9" stroke-linecap="round"/>` +
    `<path d="M10.8 19.8V14.6C10.8 11.4 13.3 9.2 16.4 9.2C18.9 9.2 20.9 10.6 21.6 12.8" stroke="#f59e0b" stroke-width="1.3" stroke-linecap="round"/>` +
    // Armored amber-crimson padlock body
    `<rect x="7.2" y="19.2" width="16.4" height="15.6" rx="2.6" fill="url(#bi-shield_breaker-lck)" stroke="#450a0a" stroke-width="1.3"/>` +
    `<line x1="9.2" y1="21.2" x2="21.5" y2="21.2" stroke="#fef9c3" stroke-width="1" stroke-linecap="round" opacity="0.82"/>` +
    `<circle cx="15.4" cy="25.5" r="2.1" fill="#450a0a"/>` +
    `<path d="M15.4 26.8V30.8" stroke="#450a0a" stroke-width="2.1" stroke-linecap="round"/>` +
    // Electric orange-gold piercing wedge blasting through the cyan barrier
    `<polygon points="21.8,24 31.8,19.2 29.8,22.4 42.2,24 29.8,25.6 31.8,28.8" fill="url(#bi-shield_breaker-wdg)" stroke="#7c2d12" stroke-width="1" stroke-linejoin="round"/>` +
    `<line x1="23.4" y1="24" x2="39.2" y2="24" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>`
  ),

  // 18. Debugger Breakpoint (ACTIVE): golden stasis hourglass/pause monolith inside crystalline aqua time-freeze halo
  freeze_frame: activeCard(
    'freeze_frame',
    {
      bg0: '#0d263d', bg1: '#091529', bg2: '#050916',
      glow0: '#22d3ee', glow1: '#fbbf24',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-freeze_frame-halo" x1="9" y1="9" x2="39" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/>` +
      `<stop offset="45%" stop-color="#22d3ee"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-freeze_frame-gld" x1="16" y1="10" x2="32" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="38%" stop-color="#fef08a"/>` +
      `<stop offset="72%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-freeze_frame-sand" cx="24" cy="24" r="7" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="50%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</radialGradient>`,
    // Crystalline aqua time-freeze halo ring + N/S/E/W crystal clock ticks
    `<circle cx="24" cy="24" r="15.2" stroke="#22d3ee" stroke-width="3.6" stroke-opacity="0.22"/>` +
    `<circle cx="24" cy="24" r="14.6" stroke="url(#bi-freeze_frame-halo)" stroke-width="1.9" stroke-dasharray="16 5"/>` +
    `<polygon points="24,6.4 25.6,9.8 24,11.2 22.4,9.8" fill="#a5f3fc"/>` +
    `<polygon points="24,41.6 25.6,38.2 24,36.8 22.4,38.2" fill="#a5f3fc"/>` +
    `<polygon points="6.4,24 9.8,22.4 11.2,24 9.8,25.6" fill="#a5f3fc"/>` +
    `<polygon points="41.6,24 38.2,22.4 36.8,24 38.2,25.6" fill="#a5f3fc"/>` +
    // Drop shadow behind monolith
    `<g transform="translate(1.1 1.6)" opacity="0.58">` +
      `<rect x="15.2" y="11" width="17.6" height="3.2" rx="1.2" fill="#030712"/>` +
      `<rect x="15.2" y="33.8" width="17.6" height="3.2" rx="1.2" fill="#030712"/>` +
      `<rect x="16.8" y="14.2" width="5.2" height="19.6" rx="1.4" fill="#030712"/>` +
      `<rect x="26" y="14.2" width="5.2" height="19.6" rx="1.4" fill="#030712"/>` +
    `</g>` +
    // Inner crystalline hourglass glass backing
    `<path d="M17.2 14.2H30.8L25.6 24L30.8 33.8H17.2L22.4 24Z" fill="#38bdf8" fill-opacity="0.26" stroke="#bae6fd" stroke-width="0.9"/>` +
    // Gleaming golden pause monolith bars (fused hourglass pillars + breakpoint pause symbol)
    `<rect x="16.4" y="14" width="5.6" height="20" rx="1.5" fill="url(#bi-freeze_frame-gld)" stroke="#451a03" stroke-width="1.15"/>` +
    `<rect x="26" y="14" width="5.6" height="20" rx="1.5" fill="url(#bi-freeze_frame-gld)" stroke="#451a03" stroke-width="1.15"/>` +
    `<line x1="18.2" y1="15.8" x2="18.2" y2="32" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.82"/>` +
    `<line x1="27.8" y1="15.8" x2="27.8" y2="32" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.82"/>` +
    // Ornate golden top & bottom stasis hourglass caps
    `<rect x="14.6" y="10.8" width="18.8" height="3.6" rx="1.4" fill="url(#bi-freeze_frame-gld)" stroke="#451a03" stroke-width="1.15"/>` +
    `<rect x="14.6" y="33.6" width="18.8" height="3.6" rx="1.4" fill="url(#bi-freeze_frame-gld)" stroke="#451a03" stroke-width="1.15"/>` +
    // Suspended glowing stasis sand crystal at exact center
    `<polygon points="24,19.8 27,24 24,28.2 21,24" fill="url(#bi-freeze_frame-sand)" stroke="#78350f" stroke-width="0.7"/>` +
    `<circle cx="24" cy="24" r="1.4" fill="#ffffff"/>`
  ),

  // 19. Git Revert Charm (ACTIVE): radiant emerald-turquoise circular rewind arrow snapping dark chains in cleansing light
  git_revert: activeCard(
    'git_revert',
    {
      bg0: '#0a2b25', bg1: '#07181d', bg2: '#040b12',
      glow0: '#34d399', glow1: '#22d3ee',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-git_revert-arr" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a7f3d0"/>` +
      `<stop offset="40%" stop-color="#34d399"/>` +
      `<stop offset="76%" stop-color="#22d3ee"/>` +
      `<stop offset="100%" stop-color="#0d9488"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-git_revert-chn" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8"/>` +
      `<stop offset="50%" stop-color="#475569"/>` +
      `<stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-git_revert-brst" cx="24" cy="24" r="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>` +
      `<stop offset="45%" stop-color="#a7f3d0" stop-opacity="0.6"/>` +
      `<stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Snapped dark iron CC chains breaking apart diagonally
    `<g transform="rotate(-40 24 24)">` +
      `<rect x="7" y="21.4" width="7.8" height="5.2" rx="2.4" stroke="url(#bi-git_revert-chn)" stroke-width="2.4" fill="none"/>` +
      `<path d="M15.8 21.4H18.4C19.5 21.4 20.2 22.1 20.4 23M15.8 26.6H18.4C19.3 26.6 20 26.1 20.3 25.3" stroke="url(#bi-git_revert-chn)" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="M32.2 21.4H29.6C28.5 21.4 27.8 22.1 27.6 23M32.2 26.6H29.6C28.7 26.6 28 26.1 27.7 25.3" stroke="url(#bi-git_revert-chn)" stroke-width="2.4" stroke-linecap="round"/>` +
      `<rect x="33.2" y="21.4" width="7.8" height="5.2" rx="2.4" stroke="url(#bi-git_revert-chn)" stroke-width="2.4" fill="none"/>` +
    `</g>` +
    // Drop shadow behind circular rewind charm
    `<path d="M13.5 19.2A12.4 12.4 0 1 0 24 11.6C19.8 11.6 16.2 13.6 14 16.6" transform="translate(1 1.6)" stroke="#030a0c" stroke-width="5.2" stroke-linecap="round"/>` +
    // Radiant emerald-turquoise circular rewind band
    `<path d="M15.2 15.2A12.5 12.5 0 1 1 11.8 26.8" stroke="#064e3b" stroke-width="5.6" stroke-linecap="round"/>` +
    `<path d="M15.2 15.2A12.5 12.5 0 1 1 11.8 26.8" stroke="url(#bi-git_revert-arr)" stroke-width="3.9" stroke-linecap="round"/>` +
    `<path d="M24 11.5A12.5 12.5 0 0 1 36.2 21.5" stroke="#ecfdf5" stroke-width="1.15" stroke-linecap="round" opacity="0.82"/>` +
    // Sweeping golden-emerald rewind arrowhead pointing counter-clockwise at top-left
    `<polygon points="10.2,19.4 12.5,10.2 20.6,15.6" fill="url(#bi-git_revert-arr)" stroke="#064e3b" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<polygon points="12.2,17.2 13.4,12.2 17.8,15.1" fill="#ecfdf5" opacity="0.55"/>` +
    // Cleansing light burst + golden 4-point charm star at center
    `<circle cx="24" cy="24" r="9.2" fill="url(#bi-git_revert-brst)"/>` +
    `<path d="M24 16.8L25.8 22.2L31.2 24L25.8 25.8L24 31.2L22.2 25.8L16.8 24L22.2 22.2Z" fill="#fef08a" stroke="#fbbf24" stroke-width="0.7"/>` +
    `<circle cx="24" cy="24" r="2" fill="#ffffff"/>`
  ),

  // 20. Shadow Proxy (ACTIVE): sleek obsidian-violet phantom cyber-sunglasses/visor emerging from neon purple-cyan smoke
  shadow_proxy: activeCard(
    'shadow_proxy',
    {
      bg0: '#1f0d38', bg1: '#100924', bg2: '#060512',
      glow0: '#a855f7', glow1: '#22d3ee',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bi-shadow_proxy-smk" x1="8" y1="36" x2="40" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee" stop-opacity="0.58"/>` +
      `<stop offset="50%" stop-color="#a855f7" stop-opacity="0.52"/>` +
      `<stop offset="100%" stop-color="#c084fc" stop-opacity="0.22"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-shadow_proxy-frm" x1="8" y1="17" x2="40" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e9d5ff"/>` +
      `<stop offset="35%" stop-color="#a855f7"/>` +
      `<stop offset="70%" stop-color="#22d3ee"/>` +
      `<stop offset="100%" stop-color="#c084fc"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-shadow_proxy-lns" x1="10" y1="19" x2="22" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1e1b4b"/>` +
      `<stop offset="52%" stop-color="#0f172a"/>` +
      `<stop offset="100%" stop-color="#020617"/>` +
    `</linearGradient>`,
    // Swirling neon purple-cyan stealth smoke plumes
    `<path d="M9.5 34.5C7.2 31 8.4 26.2 12 24.5C11.2 19 15 13.2 21.2 12.2C25.5 11.5 29.8 13.5 32.5 16.5C36.8 16.8 39.8 20.4 39.4 25C41.2 28.5 39.2 34 34.5 35.4C31.2 38.4 25.5 39.2 21.2 37.5C16.8 39 11.5 37.8 9.5 34.5Z" fill="url(#bi-shadow_proxy-smk)"/>` +
    `<path d="M11 33.8C14.8 36 20.5 36.6 25.8 34.8C30.8 33.2 35.2 34.2 37.8 31.2" stroke="#22d3ee" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>` +
    `<path d="M13.2 14.5C17.5 11.6 24.5 11.4 30.2 14.2" stroke="#c084fc" stroke-width="1.6" stroke-linecap="round" opacity="0.72"/>` +
    // Drop shadow behind cyber-visor sunglasses
    `<path d="M7.5 19.6L21.5 19.2L24 21.6L26.5 19.2L40.5 19.6L38.4 28.2C37.6 30.2 35.6 31.2 33 31.2H29C26.8 31.2 25.2 29.5 24.6 27.2H23.4C22.8 29.5 21.2 31.2 19 31.2H15C12.4 31.2 10.4 30.2 9.6 28.2Z" transform="translate(1.2 1.8)" fill="#02030a" opacity="0.72"/>` +
    // Sleek obsidian-violet phantom cyber-sunglasses frame
    `<path d="M7.6 19.2L21.6 18.8L24 21.4L26.4 18.8L40.4 19.2L38.2 28C37.4 30 35.4 31 32.8 31H29C26.8 31 25.2 29.2 24.6 26.8H23.4C22.8 29.2 21.2 31 19 31H15.2C12.6 31 10.6 30 9.8 28Z" fill="#0f172a" stroke="url(#bi-shadow_proxy-frm)" stroke-width="1.75" stroke-linejoin="round"/>` +
    // Left & right sculpted obsidian lenses
    `<path d="M10.2 21L21.4 20.8L22.2 25.6C21.8 27.8 20.4 29 18.4 29H14.8C12.8 29 11.4 28 11 26.2Z" fill="url(#bi-shadow_proxy-lns)"/>` +
    `<path d="M37.8 21L26.6 20.8L25.8 25.6C26.2 27.8 27.6 29 29.6 29H33.2C35.2 29 36.6 28 37 26.2Z" fill="url(#bi-shadow_proxy-lns)"/>` +
    // Neon cyan & violet holographic lens slashes + proxy HUD glint
    `<path d="M12.4 27.6L16.8 21.4H19.4L15 27.6Z" fill="#22d3ee" fill-opacity="0.72"/>` +
    `<path d="M16.8 27.6L20.4 22.4H21.4L18.2 27.6Z" fill="#c084fc" fill-opacity="0.78"/>` +
    `<path d="M28.6 27.6L33 21.4H35.6L31.2 27.6Z" fill="#22d3ee" fill-opacity="0.72"/>` +
    `<path d="M33 27.6L36.2 23H37L34.4 27.6Z" fill="#c084fc" fill-opacity="0.78"/>` +
    // Glowing brow ridge accent + stealth sparkle
    `<path d="M9.6 19.3H21.2M26.8 19.3H38.4" stroke="#f5d0fe" stroke-width="1" stroke-linecap="round" opacity="0.9"/>` +
    `<circle cx="24" cy="23.4" r="1.2" fill="#22d3ee"/>` +
    `<path d="M14.5 10.2L15.1 11.8L16.7 12.4L15.1 13L14.5 14.6L13.9 13L12.3 12.4L13.9 11.8Z" fill="#a5f3fc"/>`
  ),
};

// Crisp colored cyber-crate fallback emblem (unique bi-fallback- IDs)
export const ITEM_FALLBACK_SVG = standardCard(
  'fallback',
  {
    bg0: '#13243a', bg1: '#0d1626', bg2: '#060a14',
    glow0: '#38bdf8', glow1: '#fbbf24',
    rim0: '#bae6fd', rim1: '#38bdf8', rim2: '#fbbf24',
    cx: 24, cy: 23,
  },
  `<linearGradient id="bi-fallback-top" x1="12" y1="10" x2="36" y2="23" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#bae6fd"/>` +
    `<stop offset="50%" stop-color="#38bdf8"/>` +
    `<stop offset="100%" stop-color="#0284c7"/>` +
  `</linearGradient>` +
  `<linearGradient id="bi-fallback-lft" x1="10" y1="18" x2="24" y2="39" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#475569"/>` +
    `<stop offset="55%" stop-color="#334155"/>` +
    `<stop offset="100%" stop-color="#1e293b"/>` +
  `</linearGradient>` +
  `<linearGradient id="bi-fallback-rgt" x1="24" y1="18" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#334155"/>` +
    `<stop offset="55%" stop-color="#1e293b"/>` +
    `<stop offset="100%" stop-color="#0f172a"/>` +
  `</linearGradient>` +
  `<linearGradient id="bi-fallback-gld" x1="16" y1="16" x2="32" y2="34" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a"/>` +
    `<stop offset="50%" stop-color="#fbbf24"/>` +
    `<stop offset="100%" stop-color="#b45309"/>` +
  `</linearGradient>`,
  // Drop shadow
  `<polygon points="24,10 38,17.5 38,32.5 24,40 10,32.5 10,17.5" transform="translate(1.2 1.8)" fill="#030712" opacity="0.62"/>` +
  // Isometric 3D cyber-crate faces
  `<polygon points="24,9.6 38,17 24,24.4 10,17" fill="url(#bi-fallback-top)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
  `<polygon points="10,17 24,24.4 24,39.2 10,31.8" fill="url(#bi-fallback-lft)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
  `<polygon points="38,17 24,24.4 24,39.2 38,31.8" fill="url(#bi-fallback-rgt)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
  // Glowing cyber energy seams & reinforced crate ribs
  `<path d="M10.8 17.4L24 24.4L37.2 17.4M24 24.4V38.4" stroke="#22d3ee" stroke-width="1.4" stroke-linecap="round"/>` +
  `<path d="M14 23.2L20.8 26.8M14 27.6L20.8 31.2" stroke="#94a3b8" stroke-width="1.3" stroke-linecap="round" opacity="0.72"/>` +
  `<path d="M34 23.2L27.2 26.8M34 27.6L27.2 31.2" stroke="#64748b" stroke-width="1.3" stroke-linecap="round" opacity="0.72"/>` +
  // Golden cyber-latch diamond emblem on lid/front junction
  `<polygon points="24,13.6 28.6,16.1 24,18.6 19.4,16.1" fill="url(#bi-fallback-gld)" stroke="#451a03" stroke-width="0.9"/>` +
  `<polygon points="24,22 27.2,24.4 24,27.2 20.8,24.4" fill="url(#bi-fallback-gld)" stroke="#451a03" stroke-width="0.9"/>` +
  `<circle cx="24" cy="24.4" r="1" fill="#ffffff"/>`
);

// src/three/hud/skill-icons-b5.js - Painted full-color MOBA champion skill emblem SVGs (Batch 5: 24 skills).
// Champions: ledger, roadmap, recruiter, arch, cloudy, router (Q, W, E, R).
// ViewBox 0 0 48 48, 48x48 default root dimensions, unique bsk-<champ>-<slot>-* <defs> IDs,
// metallic standard/ultimate card frames, radial glow backdrops, zero <filter> tags, zero raw emojis.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

function skillCard(key, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, rim0, rim1, rim2, cx = 24, cy = 23 } = palette;
  return (
    `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bsk-${key}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="52%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-${key}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.54"/>` +
    `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.22"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${rim0}"/>` +
    `<stop offset="50%" stop-color="${rim1}"/>` +
    `<stop offset="100%" stop-color="${rim2}"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-bevel" x1="3" y1="3" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.30"/>` +
    `<stop offset="46%" stop-color="#ffffff" stop-opacity="0.06"/>` +
    `<stop offset="100%" stop-color="#000000" stop-opacity="0.26"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsk-${key}-bg)" stroke="url(#bsk-${key}-rim)" stroke-width="1.5"/>` +
    `<rect x="2.4" y="2.4" width="43.2" height="43.2" rx="7.2" fill="url(#bsk-${key}-glow)"/>` +
    `<rect x="3" y="3" width="42" height="42" rx="6.5" stroke="url(#bsk-${key}-bevel)" stroke-width="0.9"/>` +
    `<path d="M10 3.2H38" stroke="#ffffff" stroke-opacity="0.26" stroke-width="0.85" stroke-linecap="round"/>` +
    `<path d="M5.5 9V6.5C5.5 5.95 5.95 5.5 6.5 5.5H9M39 5.5H41.5C42.05 5.5 42.5 5.95 42.5 6.5V9M42.5 39V41.5C42.5 42.05 42.05 42.5 41.5 42.5H39M9 42.5H6.5C5.95 42.5 5.5 42.05 5.5 41.5V39" stroke="${rim0}" stroke-opacity="0.34" stroke-width="0.9" stroke-linecap="round"/>` +
    body +
    `</svg>`
  );
}

function ultCard(key, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, accent, accentHi, cx = 24, cy = 24 } = palette;
  const pip = (x, y) =>
    `<polygon points="${x},${y - 3.1} ${x + 3.1},${y} ${x},${y + 3.1} ${x - 3.1},${y}" fill="${accentHi}" fill-opacity="0.38"/>` +
    `<polygon points="${x},${y - 2.1} ${x + 2.1},${y} ${x},${y + 2.1} ${x - 2.1},${y}" fill="url(#bsk-${key}-pip)" stroke="#fef9c3" stroke-width="0.55"/>` +
    `<circle cx="${x}" cy="${y}" r="0.7" fill="#ffffff"/>`;

  return (
    `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bsk-${key}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="52%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-${key}-glow" cx="${cx}" cy="${cy}" r="22.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.60"/>` +
    `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.25"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${accentHi}"/>` +
    `<stop offset="26%" stop-color="#fef08a"/>` +
    `<stop offset="52%" stop-color="#fbbf24"/>` +
    `<stop offset="76%" stop-color="${accent}"/>` +
    `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-bevel" x1="45" y1="3" x2="3" y2="45" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.74"/>` +
    `<stop offset="50%" stop-color="${accentHi}" stop-opacity="0.46"/>` +
    `<stop offset="100%" stop-color="#fbbf24" stop-opacity="0.66"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-pip" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="#fef9c3"/>` +
    `<stop offset="52%" stop-color="#fbbf24"/>` +
    `<stop offset="100%" stop-color="${accent}"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="${accentHi}" stroke-opacity="0.30" stroke-width="1"/>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsk-${key}-bg)" stroke="url(#bsk-${key}-rim)" stroke-width="1.75"/>` +
    `<rect x="2.6" y="2.6" width="42.8" height="42.8" rx="7" fill="url(#bsk-${key}-glow)"/>` +
    `<rect x="3.5" y="3.5" width="41" height="41" rx="6" stroke="url(#bsk-${key}-bevel)" stroke-width="0.95"/>` +
    body +
    pip(6.5, 6.5) +
    pip(41.5, 6.5) +
    pip(6.5, 41.5) +
    pip(41.5, 41.5) +
    `</svg>`
  );
}

export const SKILL_ICONS_B5 = {
  // ===========================================================================
  // 25. LEDGER (Juggernaut / top - the Accountant)
  // ===========================================================================

  // ledger.q - Audit Trail (#2e7d5b): unfurling emerald calculator receipt tape stamped with gold-green checkmarks
  'ledger.q': skillCard(
    'ledger-q',
    {
      bg0: '#0b2b1f', bg1: '#071b14', bg2: '#040d0a',
      glow0: '#34d399', glow1: '#2e7d5b',
      rim0: '#a7f3d0', rim1: '#2e7d5b', rim2: '#d97706',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-ledger-q-lane" x1="7" y1="40" x2="42" y2="8" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#2e7d5b" stop-opacity="0.15"/>` +
      `<stop offset="52%" stop-color="#34d399" stop-opacity="0.72"/>` +
      `<stop offset="100%" stop-color="#fef08a" stop-opacity="0.92"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-q-tape" x1="11" y1="35" x2="36" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#0f3d2c"/>` +
      `<stop offset="35%" stop-color="#d1fae5"/>` +
      `<stop offset="72%" stop-color="#ecfdf5"/>` +
      `<stop offset="100%" stop-color="#fef9c3"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-q-calc" x1="6" y1="31" x2="21" y2="43" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#34d399"/>` +
      `<stop offset="42%" stop-color="#1f5e44"/>` +
      `<stop offset="100%" stop-color="#082419"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-q-chk" x1="16" y1="14" x2="35" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="55%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#10b981"/>` +
    `</linearGradient>`,
    // Straight lane slash aura underneath
    `<path d="M8 38.5L39.5 7.5" stroke="url(#bsk-ledger-q-lane)" stroke-width="8.5" stroke-linecap="round" opacity="0.28"/>` +
    `<path d="M10 39.5L41 9.5" stroke="#34d399" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="3.2 2.4" opacity="0.72"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M11 32.5L29.5 9.5L32.5 11.2L35.2 9.4L37.4 11.8L39.8 10.6L38.6 15.8L22.2 38.8Z" fill="#03070a"/>` +
      `<rect x="6.5" y="30" width="14.5" height="11.5" rx="2.2" fill="#03070a"/>` +
    `</g>` +
    // Unfurling serrated calculator receipt tape cutting diagonally across lane
    `<path d="M11.2 31.8L29.2 9.4L32.1 11.1L34.9 9.1L37.3 11.4L40.1 10.2L38.4 15.6L21.8 38.4L11.2 31.8Z" fill="url(#bsk-ledger-q-tape)" stroke="#06281c" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Receipt line-item ledger bars
    `<path d="M26.5 15.6L31.4 18.8M22.8 20.4L27.7 23.6M19.1 25.2L24 28.4" stroke="#15803d" stroke-opacity="0.5" stroke-width="1.25" stroke-linecap="round"/>` +
    // Three glowing gold-green audit checkmarks stamped down the receipt
    `<path d="M29.4 13.8L31.1 15.8L35.6 11.6" stroke="#064e3b" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M29.4 13.8L31.1 15.8L35.6 11.6" stroke="url(#bsk-ledger-q-chk)" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M25.6 18.7L27.3 20.7L31.8 16.5" stroke="#064e3b" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M25.6 18.7L27.3 20.7L31.8 16.5" stroke="url(#bsk-ledger-q-chk)" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M21.8 23.6L23.5 25.6L28 21.4" stroke="#064e3b" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M21.8 23.6L23.5 25.6L28 21.4" stroke="url(#bsk-ledger-q-chk)" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Compact dark-emerald calculator printer base at bottom-left
    `<rect x="6.5" y="29.6" width="14.6" height="11.8" rx="2.3" fill="url(#bsk-ledger-q-calc)" stroke="#041910" stroke-width="1.25"/>` +
    `<path d="M8.4 31.3H19.2" stroke="#041910" stroke-width="1.8" stroke-linecap="round"/>` +
    `<rect x="8.6" y="33.4" width="10.4" height="2.4" rx="0.8" fill="#052e16" stroke="#6ee7b7" stroke-width="0.6"/>` +
    `<circle cx="9.8" cy="38.2" r="1.1" fill="#fef08a"/>` +
    `<circle cx="13.8" cy="38.2" r="1.1" fill="#a7f3d0"/>` +
    `<circle cx="17.8" cy="38.2" r="1.1" fill="#a7f3d0"/>` +
    // Crisp specular spark and slow-drag chevrons
    `<path d="M37 22.8L39.8 22.8L39.8 25.6M33.2 27.6L36 27.6L36 30.4" stroke="#6ee7b7" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" opacity="0.78"/>` +
    `<path d="M16.2 12.2L17 10.2L17.8 12.2L19.8 13L17.8 13.8L17 15.8L16.2 13.8L14.2 13Z" fill="#fef08a"/>`
  ),

  // ledger.w - Quarterly Close (#f4e04d): gold-clasped green accounting ledger slamming shut inside budget shield ring
  'ledger.w': skillCard(
    'ledger-w',
    {
      bg0: '#262109', bg1: '#0f1e13', bg2: '#050c09',
      glow0: '#f4e04d', glow1: '#2e7d5b',
      rim0: '#fef08a', rim1: '#f4e04d', rim2: '#15803d',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-ledger-w-ring" x1="7" y1="7" x2="41" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="50%" stop-color="#f4e04d"/>` +
      `<stop offset="100%" stop-color="#34d399"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-w-cov" x1="12" y1="12" x2="34" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#34d399"/>` +
      `<stop offset="38%" stop-color="#1f6e4e"/>` +
      `<stop offset="82%" stop-color="#0f3d2a"/>` +
      `<stop offset="100%" stop-color="#062116"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-w-gold" x1="25" y1="16" x2="38" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="40%" stop-color="#f4e04d"/>` +
      `<stop offset="85%" stop-color="#d97706"/>` +
      `<stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-w-pg" x1="15" y1="33" x2="36" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef3c7"/>` +
      `<stop offset="65%" stop-color="#fde68a"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>`,
    // Impenetrable yellow-emerald budget shield ring
    `<circle cx="24" cy="24" r="17.8" stroke="#f4e04d" stroke-opacity="0.22" stroke-width="4.2"/>` +
    `<circle cx="24" cy="24" r="17.8" stroke="url(#bsk-ledger-w-ring)" stroke-width="1.75" stroke-dasharray="18 4.2"/>` +
    `<circle cx="24" cy="24" r="14.8" stroke="#34d399" stroke-opacity="0.45" stroke-width="0.9"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.60">` +
      `<path d="M12.5 13.5C12.5 12 13.7 11 15.2 11H33.5C34.8 11 35.8 12 35.8 13.2V34.6C35.8 36 34.7 37 33.4 37H15.2C13.7 37 12.5 35.8 12.5 34.2V13.5Z" fill="#030709"/>` +
    `</g>` +
    // Thick ledger page block visible on bottom edge
    `<path d="M14.2 31.8H34.8V35.2C34.8 36.2 34 36.8 33 36.8H15.2C13.6 36.8 12.6 35.7 12.6 34.3V31.8H14.2Z" fill="url(#bsk-ledger-w-pg)" stroke="#1a1204" stroke-width="1.1"/>` +
    `<path d="M15.4 34.3H33.6" stroke="#92400e" stroke-opacity="0.55" stroke-width="0.8"/>` +
    // Heavy leather-bound emerald accounting ledger cover
    `<path d="M12.6 13.4C12.6 11.9 13.8 10.8 15.3 10.8H33.4C34.6 10.8 35.6 11.8 35.6 13V31.4C35.6 32.5 34.6 33.4 33.4 33.4H15.3C13.8 33.4 12.6 32.4 12.6 31V13.4Z" fill="url(#bsk-ledger-w-cov)" stroke="#051c12" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Spine groove + golden brass spine ribs
    `<path d="M16.6 11.4V32.8" stroke="#051c12" stroke-width="1.35"/>` +
    `<path d="M13.4 15.2H16.4M13.4 22.1H16.4M13.4 29H16.4" stroke="#f4e04d" stroke-width="1.35" stroke-linecap="round"/>` +
    // Embossed gold ledger emblem diamond & balance bars on cover
    `<polygon points="24.5,15.4 29.2,21.5 24.5,27.6 19.8,21.5" fill="#062c1c" stroke="#f4e04d" stroke-width="1.1"/>` +
    `<path d="M24.5 18.2V24.8M22.2 20.4H26.8M22.2 22.6H26.8" stroke="#fef08a" stroke-width="1.25" stroke-linecap="round"/>` +
    // Heavy gold latch clasp snapping shut on right edge
    `<rect x="29.4" y="19.6" width="8.6" height="5.8" rx="1.6" fill="url(#bsk-ledger-w-gold)" stroke="#291404" stroke-width="1.15"/>` +
    `<circle cx="33.8" cy="22.5" r="1.25" fill="#291404"/>` +
    `<circle cx="33.8" cy="22.5" r="0.55" fill="#fef9c3"/>` +
    // Slam-shut impact rays around clasp
    `<path d="M39.5 18.2L41.8 16.6M40.4 22.5H43.1M39.5 26.8L41.8 28.4" stroke="#fef08a" stroke-width="1.45" stroke-linecap="round"/>` +
    // Top specular cover highlight
    `<path d="M18.2 12.4H32.6" stroke="#a7f3d0" stroke-opacity="0.72" stroke-width="1.05" stroke-linecap="round"/>`
  ),

  // ledger.e - Compound Interest (#7ed957): swirling emerald-and-gold % growth aura radiating exponential ripples
  'ledger.e': skillCard(
    'ledger-e',
    {
      bg0: '#0e2c14', bg1: '#091b0e', bg2: '#040c06',
      glow0: '#7ed957', glow1: '#f4e04d',
      rim0: '#d9f99d', rim1: '#7ed957', rim2: '#15803d',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-ledger-e-bar" x1="14" y1="33" x2="34" y2="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#15803d"/>` +
      `<stop offset="45%" stop-color="#7ed957"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-e-coin" x1="12" y1="11" x2="22" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="42%" stop-color="#f4e04d"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-e-coin2" x1="26" y1="23" x2="36" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="42%" stop-color="#f4e04d"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-e-swirl" x1="7" y1="24" x2="41" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#7ed957"/>` +
      `<stop offset="55%" stop-color="#f4e04d"/>` +
      `<stop offset="100%" stop-color="#34d399"/>` +
    `</linearGradient>`,
    // Floor exponential zone ticker ripples
    `<ellipse cx="24" cy="35.8" rx="17.2" ry="6.2" stroke="#7ed957" stroke-opacity="0.28" stroke-width="2.6"/>` +
    `<ellipse cx="24" cy="35.8" rx="17.2" ry="6.2" stroke="url(#bsk-ledger-e-swirl)" stroke-width="1.25" stroke-dasharray="10 3.5"/>` +
    `<ellipse cx="24" cy="35.8" rx="11.4" ry="3.8" stroke="#fef08a" stroke-opacity="0.7" stroke-width="1.15"/>` +
    // Swirling orbital compound arrows rising around center
    `<path d="M9.4 29.8C7.6 22.8 11.4 13.8 18.8 10.6" stroke="#7ed957" stroke-width="1.65" stroke-linecap="round" opacity="0.82"/>` +
    `<path d="M16.2 9.4L19.4 10.4L17.4 13.1" stroke="#d9f99d" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M38.8 28.4C40.4 21.8 36.8 13.6 30.2 10.4" stroke="#f4e04d" stroke-width="1.65" stroke-linecap="round" opacity="0.82"/>` +
    `<path d="M39.8 25.4L38.6 28.8L35.8 26.8" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow for % emblem
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M14.8 31.8L33.2 12.2" stroke="#030804" stroke-width="5.2" stroke-linecap="round"/>` +
      `<circle cx="17.2" cy="16.2" r="5" fill="#030804"/>` +
      `<circle cx="30.8" cy="27.6" r="5" fill="#030804"/>` +
    `</g>` +
    // Sculpted 3D emerald-and-gold % slash bar
    `<path d="M14.8 31.6L33.2 12.2" stroke="#052410" stroke-width="6.4" stroke-linecap="round"/>` +
    `<path d="M14.8 31.6L33.2 12.2" stroke="url(#bsk-ledger-e-bar)" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M16.2 29.4L31.4 13.4" stroke="#fef9c3" stroke-opacity="0.78" stroke-width="1.15" stroke-linecap="round"/>` +
    // Top-left gold-emerald coin ring of %
    `<circle cx="17.2" cy="16.2" r="4.9" fill="url(#bsk-ledger-e-coin)" stroke="#1f1303" stroke-width="1.2"/>` +
    `<circle cx="17.2" cy="16.2" r="2.2" fill="#072212" stroke="#fef9c3" stroke-width="0.75"/>` +
    // Bottom-right gold-emerald coin ring of %
    `<circle cx="30.8" cy="27.6" r="4.9" fill="url(#bsk-ledger-e-coin2)" stroke="#1f1303" stroke-width="1.2"/>` +
    `<circle cx="30.8" cy="27.6" r="2.2" fill="#072212" stroke="#fef9c3" stroke-width="0.75"/>` +
    // Exponential ticker sparks
    `<path d="M35.5 15.8L36.2 14L36.9 15.8L38.7 16.5L36.9 17.2L36.2 19L35.5 17.2L33.7 16.5Z" fill="#fef08a"/>` +
    `<path d="M10.4 33.4H12.4V35.2M35.6 33.4H37.6V35.2" stroke="#bef264" stroke-width="1.1" stroke-linecap="round"/>`
  ),

  // ledger.r - Foreclosure (#f4e04d, Ult): gilded vault chains clamping down with blazing yellow-crimson seal locking weapons
  'ledger.r': ultCard(
    'ledger-r',
    {
      bg0: '#2e150a', bg1: '#1a0c12', bg2: '#09050a',
      glow0: '#f4e04d', glow1: '#ef4444',
      accent: '#f4e04d', accentHi: '#fef08a',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-ledger-r-chn" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="42%" stop-color="#f4e04d"/>` +
      `<stop offset="78%" stop-color="#b45309"/>` +
      `<stop offset="100%" stop-color="#451a03"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-r-seal" x1="13" y1="13" x2="35" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fca5a5"/>` +
      `<stop offset="35%" stop-color="#dc2626"/>` +
      `<stop offset="82%" stop-color="#991b1b"/>` +
      `<stop offset="100%" stop-color="#450a0a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ledger-r-lock" x1="18" y1="17" x2="30" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="48%" stop-color="#f4e04d"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>`,
    // Blazing shockwave clamp ring
    `<circle cx="24" cy="24" r="17.4" stroke="#ef4444" stroke-opacity="0.34" stroke-width="2.2" stroke-dasharray="6 4"/>` +
    // Drop shadow for chains + vault seal
    `<g transform="translate(1.2 1.8)" opacity="0.62">` +
      `<path d="M9 10L39 38M39 10L9 38" stroke="#050205" stroke-width="6.5" stroke-linecap="round"/>` +
      `<circle cx="24" cy="24" r="12" fill="#050205"/>` +
    `</g>` +
    // Heavy diagonal gilded steel vault chains
    `<g stroke="#291203" stroke-width="5.2" stroke-linecap="round">` +
      `<path d="M9.5 10.5L15.5 16.5M32.5 31.5L38.5 37.5"/>` +
      `<path d="M38.5 10.5L32.5 16.5M15.5 31.5L9.5 37.5"/>` +
    `</g>` +
    `<g stroke="url(#bsk-ledger-r-chn)" stroke-width="3.2" stroke-linecap="round">` +
      `<path d="M9.5 10.5L15.5 16.5M32.5 31.5L38.5 37.5"/>` +
      `<path d="M38.5 10.5L32.5 16.5M15.5 31.5L9.5 37.5"/>` +
    `</g>` +
    `<path d="M11 12L14 15M34 33L37 36M37 12L34 15M14 33L11 36" stroke="#fef9c3" stroke-width="0.95" stroke-linecap="round"/>` +
    // Scalloped blazing crimson-gold foreclosure vault seal
    `<polygon points="24,10.6 27.6,12.4 31.6,12.4 33.4,16 36.6,18.6 35.8,22.5 37.4,26.2 34.4,28.8 33.4,32.6 29.5,33.4 26.8,36.4 23.2,35.6 19.6,36.8 17,33.8 13.2,32.6 12.6,28.8 9.8,26 11.2,22.4 10.6,18.4 13.8,16 15.8,12.4 19.8,12.4" fill="url(#bsk-ledger-r-seal)" stroke="#2b0606" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="24" r="9.8" fill="#450a0a" stroke="url(#bsk-ledger-r-lock)" stroke-width="1.5"/>` +
    // Disarmed crossed-blade + heavy vault padlock core
    `<path d="M18.2 18.4L29.8 29.6M29.8 18.4L18.2 29.6" stroke="#fca5a5" stroke-opacity="0.55" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M20.8 22.6V20C20.8 18.2 22.2 16.8 24 16.8C25.8 16.8 27.2 18.2 27.2 20V22.6" stroke="url(#bsk-ledger-r-lock)" stroke-width="2.1" stroke-linecap="round"/>` +
    `<rect x="19" y="22.2" width="10" height="7.6" rx="1.7" fill="url(#bsk-ledger-r-lock)" stroke="#2b1204" stroke-width="1.1"/>` +
    `<circle cx="24" cy="25.5" r="1.25" fill="#450a0a"/>` +
    `<path d="M24 26.4V28.2" stroke="#450a0a" stroke-width="1.2" stroke-linecap="round"/>` +
    // Slanted blazing warning stamp bar across lower seal rim
    `<path d="M14.2 31.8L33.8 28.4" stroke="#2b0606" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M14.2 31.8L33.8 28.4" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round"/>`
  ),

  // ===========================================================================
  // 26. ROADMAP (Vanguard / top - the Product Manager)
  // ===========================================================================

  // roadmap.q - Sticky Note (#fff1a8): flying canary-yellow Post-it square with curled corner trailing sticky drag streaks
  'roadmap.q': skillCard(
    'roadmap-q',
    {
      bg0: '#29220a', bg1: '#161424', bg2: '#090913',
      glow0: '#fff1a8', glow1: '#f59e0b',
      rim0: '#fef9c3', rim1: '#facc15', rim2: '#b45309',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-roadmap-q-note" x1="16" y1="9" x2="39" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffef0"/>` +
      `<stop offset="35%" stop-color="#fff1a8"/>` +
      `<stop offset="78%" stop-color="#facc15"/>` +
      `<stop offset="100%" stop-color="#ca8a04"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-roadmap-q-curl" x1="27" y1="23" x2="36" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="55%" stop-color="#eab308"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-roadmap-q-trail" x1="6" y1="39" x2="25" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f59e0b" stop-opacity="0"/>` +
      `<stop offset="55%" stop-color="#fde047" stop-opacity="0.72"/>` +
      `<stop offset="100%" stop-color="#fffef0" stop-opacity="0.95"/>` +
    `</linearGradient>`,
    // Sweeping sticky adhesive drag streaks from bottom-left
    `<path d="M6.8 38.6C11.8 35.8 16.5 32.4 21.8 27.6" stroke="url(#bsk-roadmap-q-trail)" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M8.4 31.8C12.2 29.8 15.8 27.4 19.6 24" stroke="url(#bsk-roadmap-q-trail)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M13.2 40.4C17.4 38.2 21.2 35.5 25.4 31.8" stroke="url(#bsk-roadmap-q-trail)" stroke-width="2" stroke-linecap="round"/>` +
    // Sticky slow droplets pulling off tail
    `<circle cx="10.2" cy="36.2" r="1.5" fill="#fde047"/>` +
    `<circle cx="15.2" cy="38.8" r="1.1" fill="#fef08a"/>` +
    // Drop shadow
    `<path d="M16.2 13.4L34.4 9.6L39.6 25.4L31.4 34.4L21.2 36.2L16.2 13.4Z" transform="translate(1.3 2)" fill="#050408" opacity="0.58"/>` +
    // Luminous tilted canary-yellow Post-it square with folded corner
    `<path d="M15.8 12.6L34.4 9.2L39.4 25.2L30.8 34.2L20.8 36L15.8 12.6Z" fill="url(#bsk-roadmap-q-note)" stroke="#422006" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Top adhesive darker band
    `<path d="M16.4 15.5L35 12.1L34.4 9.2L15.8 12.6Z" fill="#eab308" fill-opacity="0.48"/>` +
    // Crisp dark-ink PM bullet checklist strokes on note face
    `<circle cx="20.4" cy="18.2" r="1" fill="#78350f"/>` +
    `<path d="M22.8 17.8L32.8 16" stroke="#78350f" stroke-width="1.5" stroke-linecap="round"/>` +
    `<circle cx="21.4" cy="22.8" r="1" fill="#78350f"/>` +
    `<path d="M23.8 22.4L33.2 20.6" stroke="#78350f" stroke-width="1.5" stroke-linecap="round"/>` +
    `<circle cx="22.4" cy="27.4" r="1" fill="#78350f"/>` +
    `<path d="M24.8 27L29.8 26" stroke="#78350f" stroke-width="1.5" stroke-linecap="round"/>` +
    // Curled corner fold
    `<path d="M30.8 34.2L29.2 26.8L39.4 25.2Z" fill="url(#bsk-roadmap-q-curl)" stroke="#422006" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M29.8 27.4L37.4 26.1" stroke="#fffef0" stroke-opacity="0.82" stroke-width="0.95" stroke-linecap="round"/>` +
    // Motion spark near top edge
    `<path d="M38.2 11.4L38.9 9.6L39.6 11.4L41.4 12.1L39.6 12.8L38.9 14.6L38.2 12.8L36.4 12.1Z" fill="#fffef0"/>`
  ),

  // roadmap.w - Milestone (#3f8cff): royal-blue roadmap diamond pennant planted into glowing Gantt timeline node
  'roadmap.w': skillCard(
    'roadmap-w',
    {
      bg0: '#0b2042', bg1: '#09132b', bg2: '#050814',
      glow0: '#3f8cff', glow1: '#38bdf8',
      rim0: '#bfdbfe', rim1: '#3f8cff', rim2: '#1d4ed8',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-roadmap-w-flag" x1="17" y1="10" x2="39" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#93c5fd"/>` +
      `<stop offset="38%" stop-color="#3f8cff"/>` +
      `<stop offset="82%" stop-color="#1d4ed8"/>` +
      `<stop offset="100%" stop-color="#1e3a8a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-roadmap-w-pole" x1="15" y1="9" x2="19" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="50%" stop-color="#93c5fd"/>` +
      `<stop offset="100%" stop-color="#1e40af"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-roadmap-w-rail" x1="6" y1="36" x2="42" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1d4ed8" stop-opacity="0.25"/>` +
      `<stop offset="50%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.25"/>` +
    `</linearGradient>`,
    // Horizontal Gantt timeline rail & tick bars at bottom
    `<path d="M6.5 36.2H41.5" stroke="#38bdf8" stroke-opacity="0.28" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M6.5 36.2H41.5" stroke="url(#bsk-roadmap-w-rail)" stroke-width="1.9" stroke-linecap="round"/>` +
    `<rect x="26" y="34.2" width="11.5" height="4" rx="1.6" fill="#1e3a8a" stroke="#60a5fa" stroke-width="0.95"/>` +
    `<rect x="8.5" y="34.6" width="5" height="3.2" rx="1.2" fill="#1e3a8a" stroke="#60a5fa" stroke-width="0.8"/>` +
    // Glowing Gantt beacon node ring around pole base
    `<ellipse cx="17.2" cy="36.2" rx="7.6" ry="3.2" fill="#071a38" stroke="#60a5fa" stroke-width="1.2"/>` +
    `<ellipse cx="17.2" cy="36.2" rx="3.8" ry="1.6" fill="#38bdf8"/>` +
    // Drop shadow for flag & pole
    `<g transform="translate(1.3 1.8)" opacity="0.58">` +
      `<path d="M17.2 9.5V36" stroke="#030712" stroke-width="3.6" stroke-linecap="round"/>` +
      `<path d="M18.2 11.4H39.2L34.4 17.8L39.2 24.2H18.2Z" fill="#030712"/>` +
    `</g>` +
    // Beacon radar pulse arcs from finial
    `<path d="M12.2 10.2C10.8 11.8 10.8 14.2 12.2 15.8M9.4 8.2C7.2 10.8 7.2 15.2 9.4 17.8" stroke="#7dd3fc" stroke-width="1.25" stroke-linecap="round" opacity="0.72"/>` +
    // Swallowtail royal-blue roadmap pennant
    `<path d="M18 11.2H39L34.2 17.7L39 24.2H18V11.2Z" fill="url(#bsk-roadmap-w-flag)" stroke="#0b1d45" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M19.6 13H35.6" stroke="#e0f2fe" stroke-opacity="0.65" stroke-width="1.05" stroke-linecap="round"/>` +
    // Crisp white-cyan milestone diamond emblem on pennant
    `<polygon points="26.8,13.6 31.2,17.7 26.8,21.8 22.4,17.7" fill="#e0f2fe" stroke="#0c2659" stroke-width="1"/>` +
    `<polygon points="26.8,15.3 29.3,17.7 26.8,20.1 24.3,17.7" fill="#38bdf8"/>` +
    // Metallic silver-blue flagpole + diamond finial
    `<path d="M17.2 10.2V36.2" stroke="#081530" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M17.2 10.2V36.2" stroke="url(#bsk-roadmap-w-pole)" stroke-width="2.3" stroke-linecap="round"/>` +
    `<polygon points="17.2,6.4 20,9.4 17.2,12.4 14.4,9.4" fill="#fef08a" stroke="#1e3a8a" stroke-width="1.1"/>`
  ),

  // roadmap.e - Pivot (#6fa8ff): electric sky-blue sweeping U-turn pivot ribbon curving toward glowing milestone beacon dot
  'roadmap.e': skillCard(
    'roadmap-e',
    {
      bg0: '#0c2345', bg1: '#09142b', bg2: '#050915',
      glow0: '#6fa8ff', glow1: '#38bdf8',
      rim0: '#e0f2fe', rim1: '#6fa8ff', rim2: '#2563eb',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-roadmap-e-rib" x1="9" y1="36" x2="36" y2="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1d4ed8"/>` +
      `<stop offset="38%" stop-color="#38bdf8"/>` +
      `<stop offset="76%" stop-color="#93c5fd"/>` +
      `<stop offset="100%" stop-color="#f0f9ff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-roadmap-e-dot" x1="31" y1="10" x2="41" y2="20" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="45%" stop-color="#7dd3fc"/>` +
      `<stop offset="100%" stop-color="#2563eb"/>` +
    `</linearGradient>`,
    // Ghost dash afterimage curve
    `<path d="M32 37.5H16.2C9.4 37.5 7.2 31.8 7.2 26.8C7.2 21.2 11.4 17 17.4 17H28.5" stroke="#38bdf8" stroke-opacity="0.24" stroke-width="7.6" stroke-linecap="round"/>` +
    // Glowing blue milestone beacon diamond-dot target at top-right
    `<circle cx="35.8" cy="15.2" r="6.8" stroke="#6fa8ff" stroke-opacity="0.35" stroke-width="1.3" stroke-dasharray="3.2 2.4"/>` +
    `<circle cx="35.8" cy="15.2" r="4.4" fill="url(#bsk-roadmap-e-dot)" stroke="#0c2459" stroke-width="1.15"/>` +
    `<polygon points="35.8,12.5 38.5,15.2 35.8,17.9 33.1,15.2" fill="#f0f9ff"/>` +
    // Drop shadow for U-turn pivot ribbon
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M32.5 36.2H17.4C11.4 36.2 8.4 31.8 8.4 26.6C8.4 21 12.2 16.4 18.2 16.4H26.4" stroke="#030712" stroke-width="6.2" stroke-linecap="round"/>` +
      `<polygon points="32,16.4 23.6,10.6 25.4,16.4 23.6,22.2" fill="#030712"/>` +
    `</g>` +
    // Sweeping electric sky-blue U-turn pivot ribbon
    `<path d="M32.5 35.8H17.4C11.4 35.8 8.4 31.4 8.4 26.2C8.4 20.6 12.2 16 18.2 16H26.4" stroke="#081a3d" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M32.5 35.8H17.4C11.4 35.8 8.4 31.4 8.4 26.2C8.4 20.6 12.2 16 18.2 16H26.4" stroke="url(#bsk-roadmap-e-rib)" stroke-width="4.8" stroke-linecap="round"/>` +
    `<path d="M29.8 34.4H17.6C13.2 34.4 10.6 31.2 10.6 26.4C10.6 21.8 13.4 17.8 18.4 17.8H25.2" stroke="#f0f9ff" stroke-opacity="0.72" stroke-width="1.2" stroke-linecap="round"/>` +
    // Sharp armored pivot chevron arrowhead
    `<polygon points="32.4,16 23.2,10.2 25.4,16 23.2,21.8" fill="url(#bsk-roadmap-e-rib)" stroke="#081a3d" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Origin start-node marker & speed streaks
    `<circle cx="34.2" cy="35.8" r="2.7" fill="#1e3a8a" stroke="#93c5fd" stroke-width="1.2"/>` +
    `<circle cx="34.2" cy="35.8" r="1" fill="#e0f2fe"/>` +
    `<path d="M12.5 11.4H18.5M7.2 19.6L10.8 19.6" stroke="#bae6fd" stroke-width="1.25" stroke-linecap="round" opacity="0.78"/>`
  ),

  // roadmap.r - Hard Deadline (#ff5252, Ult): blazing crimson red-circled calendar ram bulldozing forward on steel rails
  'roadmap.r': ultCard(
    'roadmap-r',
    {
      bg0: '#360d12', bg1: '#1e0912', bg2: '#0c050a',
      glow0: '#ff5252', glow1: '#fbbf24',
      accent: '#ff5252', accentHi: '#fda4af',
      cx: 25, cy: 24,
    },
    `<linearGradient id="bsk-roadmap-r-rail" x1="7" y1="40" x2="40" y2="27" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/>` +
      `<stop offset="55%" stop-color="#cbd5e1"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-roadmap-r-hdr" x1="12" y1="11" x2="34" y2="19" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff7878"/>` +
      `<stop offset="50%" stop-color="#dc2626"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-roadmap-r-pg" x1="13" y1="18" x2="33" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="72%" stop-color="#fde68a"/>` +
      `<stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-roadmap-r-ram" x1="30" y1="14" x2="41" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="48%" stop-color="#94a3b8"/>` +
      `<stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>`,
    // Unstoppable steel bulldozer rails beneath
    `<path d="M6.8 39.2L37.5 30.8M9.2 42L40.4 33.4" stroke="#090408" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M6.8 39.2L37.5 30.8M9.2 42L40.4 33.4" stroke="url(#bsk-roadmap-r-rail)" stroke-width="1.75" stroke-linecap="round"/>` +
    // Roaring crimson-gold shockwave impact bursts at front nose
    `<path d="M35.8 11.5C40.5 16.2 41.8 24.4 38.4 32.2" stroke="#ff5252" stroke-width="3.4" stroke-linecap="round" opacity="0.45"/>` +
    `<path d="M36.8 13C40.4 17.5 41.2 24.2 38.6 30.6" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M7.6 18.2H13.2M6.8 23.4H11.8M8.4 28.4H13.4" stroke="#fca5a5" stroke-width="1.5" stroke-linecap="round" opacity="0.78"/>` +
    // Drop shadow for calendar ram
    `<g transform="translate(1.3 1.9)" opacity="0.62">` +
      `<path d="M12.5 13.8L31.2 11.4L36.8 22.8L31.4 32.8L12.5 34.4Z" fill="#060205"/>` +
    `</g>` +
    // Calendar ram body + red header + steel spiral rings
    `<path d="M12.5 17.8L31.4 15.6V32.2L12.5 34.2V17.8Z" fill="url(#bsk-roadmap-r-pg)" stroke="#3b070c" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M12.5 13.4L31.4 11.2V17.6L12.5 19.8V13.4Z" fill="url(#bsk-roadmap-r-hdr)" stroke="#3b070c" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M16.4 10.6V14.4M22 10V13.8M27.6 9.4V13.2" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round"/>` +
    // Blazing crimson red-circled deadline mark on calendar face
    `<circle cx="22" cy="25.6" r="5.6" stroke="#dc2626" stroke-width="2.1"/>` +
    `<path d="M19.4 23.2L24.6 28M24.6 23.2L19.4 28" stroke="#991b1b" stroke-width="1.9" stroke-linecap="round"/>` +
    // Armored steel bulldozer wedge prow bolted onto front edge
    `<path d="M31.2 12.6L37.8 22.2L31.2 32.4L31.2 12.6Z" fill="url(#bsk-roadmap-r-ram)" stroke="#1e293b" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M32.6 15.6L36.2 21.8" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.1" stroke-linecap="round"/>` +
    `<circle cx="33.4" cy="22.4" r="1.15" fill="#ff5252"/>`
  ),

  // ===========================================================================
  // 27. RECRUITER (Assassin / jungle - the Headhunter)
  // ===========================================================================

  // recruiter.q - Cold Call (#e0447c): glossy rose-magenta executive handset firing razor-sharp glowing pink ring-wave pulses
  'recruiter.q': skillCard(
    'recruiter-q',
    {
      bg0: '#330e22', bg1: '#1a0916', bg2: '#0b050c',
      glow0: '#e0447c', glow1: '#f472b6',
      rim0: '#fbcfe8', rim1: '#e0447c', rim2: '#9d174d',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-recruiter-q-ph" x1="8" y1="12" x2="25" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fbcfe8"/>` +
      `<stop offset="34%" stop-color="#e0447c"/>` +
      `<stop offset="76%" stop-color="#831843"/>` +
      `<stop offset="100%" stop-color="#2a0818"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-recruiter-q-wav" x1="22" y1="11" x2="41" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fff1f7"/>` +
      `<stop offset="48%" stop-color="#ff7eb6"/>` +
      `<stop offset="100%" stop-color="#e0447c"/>` +
    `</linearGradient>`,
    // Razor-sharp nested pink sonic ring-wave blade arcs launching rightwards
    `<path d="M23.5 17.5C27.2 20.6 27.2 26.8 23.5 30" stroke="#e0447c" stroke-opacity="0.34" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M23.5 17.5C27.2 20.6 27.2 26.8 23.5 30" stroke="url(#bsk-recruiter-q-wav)" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M28.6 13.8C34.2 18.8 34.2 28.6 28.6 33.8" stroke="#e0447c" stroke-opacity="0.30" stroke-width="4.8" stroke-linecap="round"/>` +
    `<path d="M28.6 13.8C34.2 18.8 34.2 28.6 28.6 33.8" stroke="url(#bsk-recruiter-q-wav)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M33.8 10.2C41.2 16.8 41.2 30.6 33.8 37.4" stroke="#e0447c" stroke-opacity="0.28" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M33.8 10.2C41.2 16.8 41.2 30.6 33.8 37.4" stroke="url(#bsk-recruiter-q-wav)" stroke-width="2.1" stroke-linecap="round"/>` +
    // Coiled cord tail at bottom-left
    `<path d="M12.6 37.2C10.2 38.6 11.4 41 13.6 40.4C15.6 39.8 14.4 42.2 16.8 41.6" stroke="#f472b6" stroke-width="1.5" stroke-linecap="round" opacity="0.8"/>` +
    // Drop shadow for executive handset
    `<path d="M18.6 10.6C14.8 10.2 10.6 15.8 9.6 23.2C8.6 30.6 11.2 36.8 15 37.4L19.4 36.2L19.8 30.6L16.2 29.8C15.4 26.2 15.8 21.8 17.6 18.4L21.2 18.8L22.2 13L18.6 10.6Z" transform="translate(1.3 1.8)" fill="#060208" opacity="0.62"/>` +
    // Glossy rose-magenta curved executive phone handset
    `<path d="M18.4 10.2C14.5 9.8 10.4 15.4 9.4 22.8C8.4 30.2 11 36.4 14.8 37L19.2 35.8L19.6 30.2L16 29.4C15.2 25.8 15.6 21.4 17.4 18L21 18.4L22 12.6L18.4 10.2Z" fill="url(#bsk-recruiter-q-ph)" stroke="#240514" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Metallic silver earpiece & mouthpiece acoustic grille caps
    `<path d="M19.8 11.8L21.8 13.2L20.8 18.2L18.6 17.8Z" fill="#f8fafc" stroke="#4a0e2c" stroke-width="0.9"/>` +
    `<path d="M17.4 30.2L19.6 30.6L19.2 35.6L16.8 36.2Z" fill="#f8fafc" stroke="#4a0e2c" stroke-width="0.9"/>` +
    // Glossy specular ridge along spine
    `<path d="M13.2 15.4C11.4 19.4 10.8 25.8 12.2 31.2" stroke="#fce7f3" stroke-opacity="0.82" stroke-width="1.35" stroke-linecap="round"/>` +
    // Ping glint sparks
    `<path d="M36.6 12.2L37.2 10.6L37.8 12.2L39.4 12.8L37.8 13.4L37.2 15L36.6 13.4L35 12.8Z" fill="#fff1f7"/>`
  ),

  // recruiter.w - Non-Compete Clause (#ff7eb6): glowing pink-and-silver restrictive legal contract circle with thorny root locks
  'recruiter.w': skillCard(
    'recruiter-w',
    {
      bg0: '#2d1024', bg1: '#170a18', bg2: '#0a050d',
      glow0: '#ff7eb6', glow1: '#e0447c',
      rim0: '#fce7f3', rim1: '#ff7eb6', rim2: '#be185d',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-recruiter-w-ring" x1="7" y1="7" x2="41" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="48%" stop-color="#ff7eb6"/>` +
      `<stop offset="100%" stop-color="#be185d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-recruiter-w-doc" x1="16" y1="13" x2="32" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="68%" stop-color="#f1f5f9"/>` +
      `<stop offset="100%" stop-color="#cbd5e1"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-recruiter-w-thrn" x1="8" y1="10" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fbcfe8"/>` +
      `<stop offset="52%" stop-color="#ec4899"/>` +
      `<stop offset="100%" stop-color="#831843"/>` +
    `</linearGradient>`,
    // Glowing pink-and-silver restrictive floor circle snapping shut
    `<circle cx="24" cy="24" r="17.2" stroke="#ff7eb6" stroke-opacity="0.24" stroke-width="4"/>` +
    `<circle cx="24" cy="24" r="17.2" stroke="url(#bsk-recruiter-w-ring)" stroke-width="1.8"/>` +
    `<circle cx="24" cy="24" r="13.8" stroke="#fbcfe8" stroke-opacity="0.48" stroke-width="0.9" stroke-dasharray="4 2.5"/>` +
    // Drop shadow for legal contract + thorny lock jaws
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="16.4" y="13.6" width="15.2" height="20.8" rx="1.8" fill="#060208"/>` +
    `</g>` +
    // Crisp silver-parchment legal contract sheet in center
    `<rect x="16.4" y="13.4" width="15.2" height="21" rx="1.8" fill="url(#bsk-recruiter-w-doc)" stroke="#3b0722" stroke-width="1.2"/>` +
    `<path d="M19.2 17.2H28.8M19.2 20.4H28.8M19.2 23.6H26.4" stroke="#64748b" stroke-width="1.25" stroke-linecap="round"/>` +
    // Pink ink signature squiggle & forbidden slash bar
    `<path d="M19.2 29.2C20.8 27 22.4 31 24.4 28.4C25.8 26.8 27 29.8 29 28.6" stroke="#e0447c" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="28.4" cy="31.2" r="2.1" fill="#e0447c" stroke="#3b0722" stroke-width="0.8"/>` +
    // Four inward thorny pink ink-chain root locks clamping onto the contract
    `<path d="M7.6 15.8L14.8 18.8L12.6 14.8L18.2 19.6L12.2 22.2L14.4 20.2L7.2 19.2Z" fill="url(#bsk-recruiter-w-thrn)" stroke="#2b0618" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M40.4 15.8L33.2 18.8L35.4 14.8L29.8 19.6L35.8 22.2L33.6 20.2L40.8 19.2Z" fill="url(#bsk-recruiter-w-thrn)" stroke="#2b0618" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M7.6 32.2L14.8 29.2L12.6 33.2L18.2 28.4L12.2 25.8L14.4 27.8L7.2 28.8Z" fill="url(#bsk-recruiter-w-thrn)" stroke="#2b0618" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M40.4 32.2L33.2 29.2L35.4 33.2L29.8 28.4L35.8 25.8L33.6 27.8L40.8 28.8Z" fill="url(#bsk-recruiter-w-thrn)" stroke="#2b0618" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Top & bottom metallic clamp studs on ring
    `<polygon points="24,5.4 26.2,8.4 24,11.2 21.8,8.4" fill="#fce7f3" stroke="#831843" stroke-width="0.9"/>` +
    `<polygon points="24,36.8 26.2,39.6 24,42.6 21.8,39.6" fill="#fce7f3" stroke="#831843" stroke-width="0.9"/>`
  ),

  // recruiter.e - Poach (#ff9ec7): obsidian-and-rose briefcase vaulting along sharp magenta pounce arc leaving 2 glowing CV sheets
  'recruiter.e': skillCard(
    'recruiter-e',
    {
      bg0: '#2e1026', bg1: '#170a1a', bg2: '#09050d',
      glow0: '#ff9ec7', glow1: '#e0447c',
      rim0: '#fbcfe8', rim1: '#ff9ec7', rim2: '#be185d',
      cx: 26, cy: 21,
    },
    `<linearGradient id="bsk-recruiter-e-arc" x1="8" y1="36" x2="36" y2="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0447c" stop-opacity="0.1"/>` +
      `<stop offset="55%" stop-color="#ff7eb6" stop-opacity="0.88"/>` +
      `<stop offset="100%" stop-color="#fff1f7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-recruiter-e-case" x1="20" y1="11" x2="40" y2="27" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#4c1d3d"/>` +
      `<stop offset="48%" stop-color="#1e1024"/>` +
      `<stop offset="100%" stop-color="#09050e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-recruiter-e-trim" x1="21" y1="13" x2="39" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fff1f7"/>` +
      `<stop offset="50%" stop-color="#ff9ec7"/>` +
      `<stop offset="100%" stop-color="#e0447c"/>` +
    `</linearGradient>`,
    // Sharp sweeping magenta pounce vault arc
    `<path d="M8.5 34.5C11.8 21.8 19.6 13.6 31.8 11.4" stroke="#e0447c" stroke-opacity="0.32" stroke-width="6.4" stroke-linecap="round"/>` +
    `<path d="M8.5 34.5C11.8 21.8 19.6 13.6 31.8 11.4" stroke="url(#bsk-recruiter-e-arc)" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M12.4 37.8C15.8 27.6 22.8 20.6 32.8 18.2" stroke="#ff9ec7" stroke-opacity="0.58" stroke-width="1.35" stroke-linecap="round"/>` +
    // Two fluttering glowing white-and-pink CV resume sheets left behind at bottom-left
    `<g transform="translate(0.9 1.3)" opacity="0.55">` +
      `<path d="M7.5 29.2L15.8 26.8L18.4 36.2L10.1 38.6Z" fill="#060208"/>` +
      `<path d="M16.4 31.4L24.8 30.2L26.2 39.6L17.8 40.8Z" fill="#060208"/>` +
    `</g>` +
    `<path d="M7.4 29L15.6 26.6L18.2 36L10 38.4Z" fill="#fff1f7" stroke="#831843" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<rect x="9.6" y="29.8" width="2.4" height="2.4" rx="0.4" fill="#e0447c"/>` +
    `<path d="M13 30L15 29.4M10.4 33.8L15.8 32.2M11 35.8L15.2 34.6" stroke="#be185d" stroke-width="0.95" stroke-linecap="round"/>` +
    `<path d="M16.4 31.2L24.6 30L26 39.4L17.8 40.6Z" fill="#ffffff" stroke="#831843" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<rect x="18.2" y="32.4" width="2.3" height="2.3" rx="0.4" fill="#ff7eb6"/>` +
    `<path d="M21.4 32.8L23.6 32.5M18.8 36.2L24 35.4M19.2 38.1L23.4 37.5" stroke="#be185d" stroke-width="0.95" stroke-linecap="round"/>` +
    // Drop shadow for vaulting obsidian-rose briefcase
    `<path d="M22.2 14.4L36.8 10.6L40.4 22.8L25.8 26.6Z" transform="translate(1.3 1.8)" fill="#050208" opacity="0.62"/>` +
    // Sleek obsidian-and-rose briefcase tilted mid-pounce at upper-right
    `<path d="M27.2 12.6L26.4 10.1C26.1 9.1 26.7 8.1 27.8 7.8L31.4 6.9C32.4 6.6 33.4 7.2 33.7 8.2L34.5 10.7" stroke="url(#bsk-recruiter-e-trim)" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M22 14.2L37 10.2L40.6 22.6L25.6 26.6L22 14.2Z" fill="url(#bsk-recruiter-e-case)" stroke="url(#bsk-recruiter-e-trim)" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<path d="M23.4 18.8L38.4 14.8" stroke="#ff9ec7" stroke-width="1.15"/>` +
    `<rect x="29.6" y="15.2" width="3.6" height="3.2" rx="0.8" transform="rotate(-15 31.4 16.8)" fill="#fef08a" stroke="#4a0e2c" stroke-width="0.85"/>` +
    `<path d="M24.2 15.2L35.4 12.2" stroke="#fff1f7" stroke-opacity="0.58" stroke-width="0.95" stroke-linecap="round"/>`
  ),

  // recruiter.r - Headhunted (#e0447c, Ult): crimson-magenta sniper crosshair magnet locking onto golden silhouette & vacuuming CVs
  'recruiter.r': ultCard(
    'recruiter-r',
    {
      bg0: '#360b20', bg1: '#1d0717', bg2: '#0b040c',
      glow0: '#e0447c', glow1: '#fbbf24',
      accent: '#e0447c', accentHi: '#f9a8d4',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-recruiter-r-ret" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fbcfe8"/>` +
      `<stop offset="48%" stop-color="#e0447c"/>` +
      `<stop offset="100%" stop-color="#ef4444"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-recruiter-r-sil" x1="19" y1="15" x2="29" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="45%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>`,
    // Magnetic pink suction swirl arcs pulling CVs inward
    `<path d="M10.5 16.8C13.6 15.2 16.4 16.2 18.6 18.6M37.5 16.8C34.4 15.2 31.6 16.2 29.4 18.6M34.8 36.2C31.8 34.4 30.2 32.4 28.8 30.2" stroke="#ff7eb6" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="2.4 1.8" opacity="0.82"/>` +
    // Orbiting miniature glowing white CV pages being vacuumed inward
    `<path d="M8.6 13.8L13.8 12.2L15.2 17.6L10 19.2Z" fill="#fff1f7" stroke="#831843" stroke-width="0.9"/>` +
    `<path d="M10.4 15.2L13.4 14.3M10.8 17L13.8 16.1" stroke="#e0447c" stroke-width="0.85" stroke-linecap="round"/>` +
    `<path d="M34.2 12.2L39.4 13.8L38 19.2L32.8 17.6Z" fill="#fff1f7" stroke="#831843" stroke-width="0.9"/>` +
    `<path d="M34.6 14.3L37.6 15.2M34.2 16.1L37.2 17" stroke="#e0447c" stroke-width="0.85" stroke-linecap="round"/>` +
    `<path d="M31.8 32.4L37.2 31.8L37.8 37.2L32.4 37.8Z" fill="#fff1f7" stroke="#831843" stroke-width="0.9"/>` +
    `<path d="M33.2 34.2H36.2M33.4 35.8H36.4" stroke="#e0447c" stroke-width="0.85" stroke-linecap="round"/>` +
    // Golden executive target head-and-shoulders silhouette inside reticle
    `<g transform="translate(1 1.5)" opacity="0.62">` +
      `<circle cx="24" cy="20" r="4.2" fill="#060208"/>` +
      `<path d="M17.2 31.4C17.6 26.8 20.4 24.8 24 24.8C27.6 24.8 30.4 26.8 30.8 31.4Z" fill="#060208"/>` +
    `</g>` +
    `<circle cx="24" cy="19.6" r="4.1" fill="url(#bsk-recruiter-r-sil)" stroke="#451a03" stroke-width="1.15"/>` +
    `<path d="M17.2 31C17.6 26.4 20.4 24.4 24 24.4C27.6 24.4 30.4 26.4 30.8 31H17.2Z" fill="url(#bsk-recruiter-r-sil)" stroke="#451a03" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M24 24.8L22.8 29.8L24 30.8L25.2 29.8Z" fill="#dc2626"/>` +
    // Blazing crimson-magenta sniper crosshair lock ring + notched rangefinder ticks
    `<circle cx="24" cy="24" r="12.6" stroke="#e0447c" stroke-opacity="0.34" stroke-width="3.6"/>` +
    `<circle cx="24" cy="24" r="12.6" stroke="url(#bsk-recruiter-r-ret)" stroke-width="1.65"/>` +
    `<path d="M24 7.8V14.4M24 33.6V40.2M7.8 24H14.4M33.6 24H40.2" stroke="#2a0516" stroke-width="3.4" stroke-linecap="round"/>` +
    `<path d="M24 7.8V14.4M24 33.6V40.2M7.8 24H14.4M33.6 24H40.2" stroke="#fbcfe8" stroke-width="1.65" stroke-linecap="round"/>` +
    `<circle cx="24" cy="24" r="1.6" fill="#ff2d6f" stroke="#ffffff" stroke-width="0.7"/>`
  ),

  // ===========================================================================
  // 28. ARCH (Artillery / mid - the Software Architect)
  // ===========================================================================

  // arch.q - Monolith Drop (#8a6cff): towering indigo-violet server monolith plummeting onto cracked blueprint target circle
  'arch.q': skillCard(
    'arch-q',
    {
      bg0: '#1c1242', bg1: '#100b2a', bg2: '#070514',
      glow0: '#8a6cff', glow1: '#a78bfa',
      rim0: '#ddd6fe', rim1: '#8a6cff', rim2: '#4c1d95',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-arch-q-front" x1="15" y1="8" x2="25" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#c4b5fd"/>` +
      `<stop offset="35%" stop-color="#7c3aed"/>` +
      `<stop offset="85%" stop-color="#3b0764"/>` +
      `<stop offset="100%" stop-color="#1e1b4b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-arch-q-side" x1="25" y1="10" x2="34" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6d28d9"/>` +
      `<stop offset="62%" stop-color="#312e81"/>` +
      `<stop offset="100%" stop-color="#0f0a24"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-arch-q-top" x1="15" y1="7" x2="33" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f5f3ff"/>` +
      `<stop offset="55%" stop-color="#a78bfa"/>` +
      `<stop offset="100%" stop-color="#6d28d9"/>` +
    `</linearGradient>`,
    // Glowing cracked blueprint target ellipse at bottom
    `<ellipse cx="24" cy="36.8" rx="16.4" ry="5.6" fill="#0d1b3d" fill-opacity="0.72" stroke="#38bdf8" stroke-width="1.25" stroke-dasharray="4.5 2.4"/>` +
    `<ellipse cx="24" cy="36.8" rx="10.8" ry="3.6" stroke="#c4b5fd" stroke-width="1.1"/>` +
    `<path d="M12.5 36.8L17.4 35.6L19.6 37.8M35.5 36.6L30.2 35.8L28.6 38.4M24 39.2L22.6 41.2" stroke="#a78bfa" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>` +
    // High-velocity vertical fall speed lines flanking the monolith
    `<path d="M10.4 9.6V24.6M13.2 13.8V21.6M37.6 9.6V24.6M34.8 13.8V21.6" stroke="#c4b5fd" stroke-width="1.35" stroke-linecap="round" opacity="0.72"/>` +
    // Drop shadow onto target circle
    `<ellipse cx="24.2" cy="36.2" rx="9.4" ry="3.1" fill="#03020a" opacity="0.75"/>` +
    // Isometric towering indigo-violet monolithic server block plummeting downward
    `<polygon points="15.2,11.2 24,7.8 32.8,11.2 24,14.6" fill="url(#bsk-arch-q-top)" stroke="#140933" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<polygon points="15.2,11.2 24,14.6 24,33.6 15.2,30.2" fill="url(#bsk-arch-q-front)" stroke="#140933" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<polygon points="24,14.6 32.8,11.2 32.8,30.2 24,33.6" fill="url(#bsk-arch-q-side)" stroke="#140933" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Glowing violet-cyan server rack LED bars & ventilation louvers
    `<path d="M17.4 16.2L22 18M17.4 20.6L22 22.4M17.4 25L22 26.8" stroke="#38bdf8" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M26 18L30.6 16.2M26 22.4L30.6 20.6M26 26.8L30.6 25" stroke="#c4b5fd" stroke-opacity="0.75" stroke-width="1.2" stroke-linecap="round"/>` +
    `<circle cx="18" cy="28.6" r="1.05" fill="#fef08a"/>` +
    `<circle cx="21.2" cy="29.8" r="1.05" fill="#38bdf8"/>` +
    // Crisp white specular bevel on leading edge
    `<path d="M24 14.8V32.4" stroke="#ede9fe" stroke-opacity="0.85" stroke-width="1.15" stroke-linecap="round"/>`
  ),

  // arch.w - Event Bus (#b7a3ff): glowing lavender-white message-bus packet train surging along twin neon parallel rails
  'arch.w': skillCard(
    'arch-w',
    {
      bg0: '#1d1640', bg1: '#110d29', bg2: '#070614',
      glow0: '#b7a3ff', glow1: '#38bdf8',
      rim0: '#ede9fe', rim1: '#b7a3ff', rim2: '#6d28d9',
      cx: 25, cy: 23,
    },
    `<linearGradient id="bsk-arch-w-rail" x1="6" y1="39" x2="42" y2="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6d28d9" stop-opacity="0.25"/>` +
      `<stop offset="52%" stop-color="#a78bfa"/>` +
      `<stop offset="100%" stop-color="#e0f2fe"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-arch-w-bus" x1="12" y1="28" x2="38" y2="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#7c3aed"/>` +
      `<stop offset="45%" stop-color="#c4b5fd"/>` +
      `<stop offset="85%" stop-color="#f5f3ff"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Twin glowing parallel neon data-bus rails angling diagonally
    `<path d="M6.4 33.8L36.6 10.6M11.6 39.8L41.8 16.6" stroke="#8a6cff" stroke-opacity="0.32" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M6.4 33.8L36.6 10.6M11.6 39.8L41.8 16.6" stroke="url(#bsk-arch-w-rail)" stroke-width="1.65" stroke-linecap="round"/>` +
    // Sideward knockback shove shockwave arcs peeling off nosecone
    `<path d="M29.4 8.6C33.4 9.4 36.2 11.4 37.8 14.4M36.2 21.8C37.6 25.2 36.8 28.6 34.4 31.2" stroke="#38bdf8" stroke-width="1.65" stroke-linecap="round" opacity="0.86"/>` +
    // Drop shadow for packet train
    `<g transform="translate(1.3 1.9)" opacity="0.60">` +
      `<path d="M9.6 31.4L29.8 15.8L38.2 13.6L35.2 22.8L15 38.4Z" fill="#05030e"/>` +
    `</g>` +
    // Trailing packet car
    `<path d="M9.8 31.2L17.4 25.4L22.4 31.8L14.8 37.6Z" fill="#4c1d95" stroke="#13082e" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M12.6 31.4L17 28" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/>` +
    // Glowing bus coupler link
    `<path d="M19.8 28.4L22.2 26.6" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round"/>` +
    // Sleek aerodynamic lavender-white lead message-bus bullet car with wedge plow nose
    `<path d="M19.2 23.8L29.8 15.6L38.4 13.4L34.8 22.4L24.2 30.6L19.2 23.8Z" fill="url(#bsk-arch-w-bus)" stroke="#140933" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Illuminated cyan windshield visor & pulsing packet node windows
    `<polygon points="30.4,17.2 35.8,15.8 33.8,20.8 31.4,20" fill="#0f172a" stroke="#38bdf8" stroke-width="0.95"/>` +
    `<circle cx="23.4" cy="24.2" r="1.3" fill="#38bdf8"/>` +
    `<circle cx="26.8" cy="21.6" r="1.3" fill="#38bdf8"/>` +
    `<path d="M21 23.8L30.2 16.8" stroke="#ffffff" stroke-opacity="0.88" stroke-width="1.15" stroke-linecap="round"/>`
  ),

  // arch.e - Circuit Breaker (#e8e8ff): high-voltage ice-white industrial breaker switch snapping open to project dielectric shield arc
  'arch.e': skillCard(
    'arch-e',
    {
      bg0: '#1a1d38', bg1: '#0f1226', bg2: '#070812',
      glow0: '#e8e8ff', glow1: '#8a6cff',
      rim0: '#ffffff', rim1: '#c4b5fd', rim2: '#6366f1',
      cx: 25, cy: 23,
    },
    `<linearGradient id="bsk-arch-e-shd" x1="16" y1="7" x2="41" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="52%" stop-color="#c4b5fd"/>` +
      `<stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-arch-e-box" x1="8" y1="20" x2="25" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/>` +
      `<stop offset="38%" stop-color="#94a3b8"/>` +
      `<stop offset="82%" stop-color="#334155"/>` +
      `<stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-arch-e-lev" x1="18" y1="15" x2="31" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="48%" stop-color="#ddd6fe"/>` +
      `<stop offset="100%" stop-color="#6366f1"/>` +
    `</linearGradient>`,
    // Crisp glowing violet-white dielectric shield dome arc over upper-right
    `<path d="M16.5 9.8C27.2 7.8 38.6 15.6 39.8 27.4C40.2 31.2 39.2 34.8 37.4 37.8" stroke="#8a6cff" stroke-opacity="0.34" stroke-width="6.2" stroke-linecap="round"/>` +
    `<path d="M16.5 9.8C27.2 7.8 38.6 15.6 39.8 27.4C40.2 31.2 39.2 34.8 37.4 37.8" stroke="url(#bsk-arch-e-shd)" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M21 13.8C28.8 13.2 35.4 19 36 27.2" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.15" stroke-linecap="round" stroke-dasharray="3.4 2.4"/>` +
    // Drop shadow for breaker housing & lever
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<rect x="8.8" y="21.4" width="15.8" height="17.2" rx="2.4" fill="#04050c"/>` +
      `<path d="M18.4 27.4L29.6 16.4" stroke="#04050c" stroke-width="5.2" stroke-linecap="round"/>` +
    `</g>` +
    // Copper busbar terminals protruding from housing
    `<rect x="11.6" y="17.8" width="3.2" height="4.4" rx="0.7" fill="#f59e0b" stroke="#451a03" stroke-width="0.9"/>` +
    `<rect x="18.6" y="17.8" width="3.2" height="4.4" rx="0.7" fill="#f59e0b" stroke="#451a03" stroke-width="0.9"/>` +
    // Industrial platinum-gunmetal breaker housing
    `<rect x="8.8" y="21.2" width="15.8" height="17.2" rx="2.4" fill="url(#bsk-arch-e-box)" stroke="#090d1a" stroke-width="1.3"/>` +
    `<rect x="11.4" y="24" width="10.6" height="11.6" rx="1.4" fill="#0f172a" stroke="#64748b" stroke-width="0.9"/>` +
    `<circle cx="16.7" cy="32.4" r="1.4" fill="#38bdf8"/>` +
    // Sculpted breaker toggle lever snapped sharply open toward upper-right
    `<path d="M17.2 28L28.6 16.6" stroke="#0b0e1f" stroke-width="5.6" stroke-linecap="round"/>` +
    `<path d="M17.2 28L28.6 16.6" stroke="url(#bsk-arch-e-lev)" stroke-width="3.6" stroke-linecap="round"/>` +
    `<rect x="26.2" y="13.4" width="6.2" height="4.2" rx="1.4" transform="rotate(45 29.3 15.5)" fill="#ffffff" stroke="#312e81" stroke-width="1.05"/>` +
    // High-voltage capacitive spark arcs bridging gap to shield
    `<path d="M24 23.2L27.8 22L26.6 25.4L31.4 23.8" stroke="#e8e8ff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M31.6 13.6L33.4 11.4M33.6 18L36.2 17.6" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/>`
  ),

  // arch.r - Cloud Migration (#8a6cff, Ult): radiant violet-and-silver wireframe cloud ascending on golden beams above blueprint horizon
  'arch.r': ultCard(
    'arch-r',
    {
      bg0: '#1f1347', bg1: '#100c2d', bg2: '#070516',
      glow0: '#8a6cff', glow1: '#fbbf24',
      accent: '#8a6cff', accentHi: '#ddd6fe',
      cx: 24, cy: 21,
    },
    `<linearGradient id="bsk-arch-r-beam" x1="24" y1="39" x2="24" y2="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fbbf24" stop-opacity="0.1"/>` +
      `<stop offset="55%" stop-color="#fde047" stop-opacity="0.78"/>` +
      `<stop offset="100%" stop-color="#ffffff" stop-opacity="0.95"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-arch-r-cld" x1="11" y1="10" x2="36" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="35%" stop-color="#c4b5fd"/>` +
      `<stop offset="76%" stop-color="#7c3aed"/>` +
      `<stop offset="100%" stop-color="#312e81"/>` +
    `</linearGradient>`,
    // Perspective blueprint horizon grid at bottom
    `<path d="M7.5 38.6H40.5M9.5 35.2H38.5M14.2 35.2L10.8 40.2M24 35.2V40.4M33.8 35.2L37.2 40.2" stroke="#38bdf8" stroke-opacity="0.46" stroke-width="0.95" stroke-linecap="round"/>` +
    // Three radiant golden upward migration beams lifting cloud
    `<path d="M16.2 38.4V25.2M24 39.2V23.4M31.8 38.4V25.2" stroke="url(#bsk-arch-r-beam)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M21.4 33.8L24 30.8L26.6 33.8M21.4 37.8L24 34.8L26.6 37.8" stroke="#fef08a" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow for wireframe cloud platform
    `<path d="M14.6 27.6H33.8C37.2 27.6 39.8 25.1 39.8 21.8C39.8 18.8 37.6 16.4 34.7 16C33.8 11.2 29.4 7.8 24 7.8C19.2 7.8 15.2 10.7 14 14.9C10.9 15.5 8.8 18 8.8 21.1C8.8 24.8 11.4 27.6 14.6 27.6Z" transform="translate(1.2 1.8)" fill="#050312" opacity="0.62"/>` +
    // Sculpted layered violet-and-silver cyber-cloud platform
    `<path d="M14.4 27H33.6C37 27 39.6 24.5 39.6 21.2C39.6 18.2 37.4 15.8 34.5 15.4C33.6 10.6 29.2 7.2 23.8 7.2C19 7.2 15 10.1 13.8 14.3C10.7 14.9 8.6 17.4 8.6 20.5C8.6 24.2 11.2 27 14.4 27Z" fill="url(#bsk-arch-r-cld)" stroke="#180b3d" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Geometric wireframe mesh facets & glowing architecture nodes etched across cloud
    `<path d="M15.4 23.2L19.6 14.6L28.4 14.6L32.8 23.2L24 19.2L15.4 23.2ZM24 10.2V19.2" stroke="#f5f3ff" stroke-opacity="0.72" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="10.2" r="1.35" fill="#fef08a"/>` +
    `<circle cx="19.6" cy="14.6" r="1.25" fill="#38bdf8"/>` +
    `<circle cx="28.4" cy="14.6" r="1.25" fill="#38bdf8"/>` +
    `<circle cx="24" cy="19.2" r="1.5" fill="#ffffff"/>` +
    `<circle cx="15.4" cy="23.2" r="1.2" fill="#fef08a"/>` +
    `<circle cx="32.8" cy="23.2" r="1.2" fill="#fef08a"/>`
  ),

  // ===========================================================================
  // 29. CLOUDY (Marksman / bot - the Cloud Engineer)
  // ===========================================================================

  // cloudy.q - Autoscale Burst (#3fc6ff): tight sky-blue cone fan of replicating glowing cyber-cloud bolts
  'cloudy.q': skillCard(
    'cloudy-q',
    {
      bg0: '#0a2742', bg1: '#07172b', bg2: '#040a14',
      glow0: '#3fc6ff', glow1: '#7dd3fc',
      rim0: '#e0f2fe', rim1: '#3fc6ff', rim2: '#0284c7',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-cloudy-q-cone" x1="12" y1="34" x2="40" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#3fc6ff" stop-opacity="0.52"/>` +
      `<stop offset="100%" stop-color="#3fc6ff" stop-opacity="0.04"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cloudy-q-bolt" x1="16" y1="28" x2="39" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#0284c7"/>` +
      `<stop offset="50%" stop-color="#3fc6ff"/>` +
      `<stop offset="100%" stop-color="#f0f9ff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cloudy-q-pod" x1="7" y1="26" x2="19" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f0f9ff"/>` +
      `<stop offset="48%" stop-color="#3fc6ff"/>` +
      `<stop offset="100%" stop-color="#0369a1"/>` +
    `</linearGradient>`,
    // Luminous cone fan aura & ripple arcs
    `<polygon points="13.5,33.5 34,6.8 42.5,24.8" fill="url(#bsk-cloudy-q-cone)"/>` +
    `<path d="M21 20.4C24.8 21.8 27.6 24.8 28.8 28.6M26.2 14.4C31.6 16.4 35.6 20.6 37.2 26.2" stroke="#7dd3fc" stroke-opacity="0.46" stroke-width="1.1" stroke-linecap="round"/>` +
    // Drop shadow for bolts & emitter pod
    `<g transform="translate(1.1 1.7)" opacity="0.56">` +
      `<path d="M18.6 24.4L28.8 11.4L24.8 21.2Z" fill="#030812"/>` +
      `<path d="M22.2 26.8L37.4 13.8L29.6 25.4Z" fill="#030812"/>` +
      `<path d="M24 30.8L39.8 22.8L29.2 31.8Z" fill="#030812"/>` +
      `<circle cx="13.2" cy="33.4" r="6.2" fill="#030812"/>` +
    `</g>` +
    // Replicating tier-1 & tier-2 sky-blue plasma darts fanning outward in rapid succession
    `<polygon points="29.6,10.2 19.6,21.2 22.4,22.2 24.8,24.4" fill="url(#bsk-cloudy-q-bolt)" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="38.2,13.4 23.8,23.2 26.6,25.2 28.4,28.2" fill="url(#bsk-cloudy-q-bolt)" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="40.4,22.4 25.4,28.2 27.4,30.6 28.2,33.4" fill="url(#bsk-cloudy-q-bolt)" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="33.4,12.4 27.6,16.8 29.2,18.2" fill="#ffffff"/>` +
    `<polygon points="37.4,19.4 31.2,22.2 32.4,24" fill="#ffffff"/>` +
    // Compact glowing cyber-cloud emitter pod at bottom-left
    `<path d="M9.4 38.4H17.8C19.8 38.4 21.4 36.9 21.4 35C21.4 33.2 20.1 31.8 18.4 31.6C17.9 28.6 15.3 26.4 12.2 26.4C9.5 26.4 7.3 28.2 6.8 30.8C6.6 31.4 6.4 32.1 6.4 33C6.4 36 7.8 38.4 9.4 38.4Z" fill="url(#bsk-cloudy-q-pod)" stroke="#082f49" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<circle cx="13.4" cy="33.8" r="2.2" fill="#e0f2fe" stroke="#0284c7" stroke-width="0.9"/>`
  ),

  // cloudy.w - Switch Region (#bfe6ff): dual-hemisphere cyan-and-cobalt globe ringed by glowing clockwise region-failover arrows
  'cloudy.w': skillCard(
    'cloudy-w',
    {
      bg0: '#0b2242', bg1: '#08142b', bg2: '#040914',
      glow0: '#bfe6ff', glow1: '#38bdf8',
      rim0: '#f0f9ff', rim1: '#7dd3fc', rim2: '#2563eb',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-cloudy-w-edge" x1="12" y1="12" x2="24" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f0f9ff"/>` +
      `<stop offset="48%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cloudy-w-core" x1="24" y1="12" x2="36" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#60a5fa"/>` +
      `<stop offset="48%" stop-color="#2563eb"/>` +
      `<stop offset="100%" stop-color="#172554"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cloudy-w-arr" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="50%" stop-color="#7dd3fc"/>` +
      `<stop offset="100%" stop-color="#3b82f6"/>` +
    `</linearGradient>`,
    // Drop shadow for globe
    `<circle cx="25.1" cy="25.5" r="11.4" fill="#030712" opacity="0.62"/>` +
    // Dual-hemisphere globe: left luminous Edge cyan, right deep Core cobalt
    `<path d="M24 12.6A11.4 11.4 0 0 0 24 35.4Z" fill="url(#bsk-cloudy-w-edge)" stroke="#081a38" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M24 12.6A11.4 11.4 0 0 1 24 35.4Z" fill="url(#bsk-cloudy-w-core)" stroke="#081a38" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Latitude & longitude wireframe arcs across globe
    `<path d="M13.2 24H34.8M15 18.6H33M15 29.4H33" stroke="#e0f2fe" stroke-opacity="0.46" stroke-width="0.9"/>` +
    `<ellipse cx="24" cy="24" rx="5.4" ry="11.2" stroke="#e0f2fe" stroke-opacity="0.52" stroke-width="0.95"/>` +
    `<path d="M24 12.8V35.2" stroke="#ffffff" stroke-width="1.25"/>` +
    // Glowing region node ping dots on each hemisphere
    `<circle cx="18.6" cy="21" r="1.75" fill="#fef08a" stroke="#082f49" stroke-width="0.8"/>` +
    `<circle cx="29.6" cy="27.2" r="1.75" fill="#38bdf8" stroke="#0f172a" stroke-width="0.8"/>` +
    // Top clockwise failover arrow
    `<path d="M10.4 17.6C13.2 10.6 20.6 6.8 28.4 8.2C32.4 8.9 35.6 11 37.8 14" stroke="#07152e" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M10.4 17.6C13.2 10.6 20.6 6.8 28.4 8.2C32.4 8.9 35.6 11 37.8 14" stroke="url(#bsk-cloudy-w-arr)" stroke-width="2.4" stroke-linecap="round"/>` +
    `<polygon points="40.4,17.2 38.6,10.6 33.4,14.8" fill="#f0f9ff" stroke="#0b2452" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Bottom clockwise failover arrow
    `<path d="M37.6 30.4C34.8 37.4 27.4 41.2 19.6 39.8C15.6 39.1 12.4 37 10.2 34" stroke="#07152e" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M37.6 30.4C34.8 37.4 27.4 41.2 19.6 39.8C15.6 39.1 12.4 37 10.2 34" stroke="url(#bsk-cloudy-w-arr)" stroke-width="2.4" stroke-linecap="round"/>` +
    `<polygon points="7.6,30.8 9.4,37.4 14.6,33.2" fill="#7dd3fc" stroke="#0b2452" stroke-width="0.95" stroke-linejoin="round"/>`
  ),

  // cloudy.e - Spot Instance (#bfe6ff): luminous ice-cyan lightning-cloud sprint boots vaulting across dotted compute-node arc
  'cloudy.e': skillCard(
    'cloudy-e',
    {
      bg0: '#0d263e', bg1: '#081628', bg2: '#040b14',
      glow0: '#bfe6ff', glow1: '#38bdf8',
      rim0: '#e0f2fe', rim1: '#93c5fd', rim2: '#0369a1',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-cloudy-e-boot" x1="16" y1="11" x2="36" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="40%" stop-color="#7dd3fc"/>` +
      `<stop offset="82%" stop-color="#0284c7"/>` +
      `<stop offset="100%" stop-color="#0c4a6e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cloudy-e-wing" x1="9" y1="12" x2="23" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="55%" stop-color="#bae6fd"/>` +
      `<stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>`,
    // Dotted ephemeral compute-node hop arc across bottom
    `<path d="M9.6 37.6C16.2 31.4 28.4 31 38.4 36.8" stroke="#38bdf8" stroke-width="1.65" stroke-linecap="round" stroke-dasharray="2.6 2.8" opacity="0.82"/>` +
    `<polygon points="9.6,34.4 12.4,36 12.4,39.2 9.6,40.8 6.8,39.2 6.8,36" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="1"/>` +
    `<polygon points="24,30.2 26.6,31.7 26.6,34.7 24,36.2 21.4,34.7 21.4,31.7" fill="#0284c7" stroke="#e0f2fe" stroke-width="1"/>` +
    `<polygon points="38.4,33.6 41.2,35.2 41.2,38.4 38.4,40 35.6,38.4 35.6,35.2" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="1"/>` +
    // Drop shadow for winged lightning-cloud sprint boot
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M18.6 10.6L26.8 9.2L29.6 18.8L38.2 19.6C40 19.8 40.8 21.6 39.8 23.2L36.8 26.6L19.6 29.4L16.4 18.8Z" fill="#030812"/>` +
    `</g>` +
    // Crackling lightning-cloud wing tuft streaming off heel
    `<path d="M19.8 16.4L9.2 11.4L14.2 17.6L8.2 19.2L15.8 22.8L10.4 25.4L19.6 25.2Z" fill="url(#bsk-cloudy-e-wing)" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Sculpted ice-cyan & silver sprint boot vaulting diagonally upward-right
    `<path d="M18.4 10.6L26.8 9.2L29.6 18.6L37.8 19.4C39.8 19.6 40.6 21.6 39.4 23.4L36.6 26.4L19.6 29.2L16.2 18.6L18.4 10.6Z" fill="url(#bsk-cloudy-e-boot)" stroke="#082f49" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Glowing electric outsole & ankle cuff
    `<path d="M19.6 29.2L36.8 26.4L38.2 24.4L20.4 27Z" fill="#fef08a" stroke="#082f49" stroke-width="0.9"/>` +
    `<path d="M18.8 13.2L26.6 11.9" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>` +
    // Crisp lightning bolt emblem on boot quarter
    `<polygon points="27.2,16.4 22.6,21.4 26.2,21.4 24.4,25.6 30.2,20 26.6,20" fill="#fef08a" stroke="#082f49" stroke-width="0.8" stroke-linejoin="round"/>` +
    // Speed wind streaks
    `<path d="M32.4 10.2H39.6M35.2 13.8H40.8" stroke="#e0f2fe" stroke-width="1.25" stroke-linecap="round" opacity="0.8"/>`
  ),

  // cloudy.r - Load Spike (#3fc6ff, Ult): blazing cyan-and-gold CPU telemetry spike surging past 100% inside electric cloud halo
  'cloudy.r': ultCard(
    'cloudy-r',
    {
      bg0: '#0a2448', bg1: '#0a1432', bg2: '#050816',
      glow0: '#3fc6ff', glow1: '#fbbf24',
      accent: '#3fc6ff', accentHi: '#bae6fd',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-cloudy-r-spk" x1="10" y1="34" x2="36" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8"/>` +
      `<stop offset="48%" stop-color="#7dd3fc"/>` +
      `<stop offset="76%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#f97316"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cloudy-r-cld" x1="8" y1="14" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/>` +
      `<stop offset="50%" stop-color="#3fc6ff"/>` +
      `<stop offset="100%" stop-color="#1d4ed8"/>` +
    `</linearGradient>`,
    // Overcharged electric cloud halo framing telemetry chart
    `<path d="M12.8 36.2H35.4C38.6 36.2 41 33.8 41 30.6C41 27.8 39 25.5 36.3 25.1C35.5 20.6 31.4 17.2 26.4 17.2C22 17.2 18.2 19.8 16.9 23.6C13.6 24.1 11.2 26.6 11.2 29.8C11.2 33.4 11.8 36.2 12.8 36.2Z" fill="#071834" stroke="url(#bsk-cloudy-r-cld)" stroke-width="1.6" stroke-linejoin="round"/>` +
    // Subtle dark telemetry grid lines inside cloud monitor
    `<path d="M14 31.8H37M14 27.6H37M20 22V35.2M28 19V35.2" stroke="#38bdf8" stroke-opacity="0.24" stroke-width="0.85"/>` +
    // Glowing crimson-gold 100% redline threshold dashed line
    `<path d="M9.4 20.4H38.6" stroke="#ef4444" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="3.2 2.2"/>` +
    `<circle cx="38.8" cy="20.4" r="1.4" fill="#ef4444"/>` +
    // Drop shadow for telemetry surge line
    `<path d="M10.4 33.6L16.4 32.8L19.8 27.6L23.4 31.2L27.8 10.6L32.4 25.4L37.8 24.2" transform="translate(1.1 1.6)" stroke="#030712" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/>` +
    // Blazing cyan-to-gold CPU telemetry spike blowing violently past redline
    `<path d="M10.4 33.4L16.4 32.6L19.8 27.4L23.4 31L27.8 10.2L32.4 25.2L37.8 24" stroke="#3fc6ff" stroke-opacity="0.34" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M10.4 33.4L16.4 32.6L19.8 27.4L23.4 31L27.8 10.2L32.4 25.2L37.8 24" stroke="url(#bsk-cloudy-r-spk)" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Dazzling golden-white overcharge star burst at spike apex
    `<polygon points="27.8,5.8 29.2,9.2 32.8,10.2 29.2,11.4 27.8,15 26.4,11.4 22.8,10.2 26.4,9.2" fill="#fffbeb" stroke="#f59e0b" stroke-width="0.8"/>` +
    // High-voltage lightning arcs crackling off cloud rim
    `<path d="M12.4 16.4L15.4 15.2L14.2 18.2L17.4 17M34.2 13.8L37 12.2L36.2 15.4L39.4 14.4" stroke="#fef08a" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // ===========================================================================
  // 30. ROUTER (Marksman / bot - the Network Engineer)
  // ===========================================================================

  // router.q - Ping Burst (#2ee6a6): mint-emerald Ethernet data packet ricocheting cleanly across 3 bright zigzag bounce nodes
  'router.q': skillCard(
    'router-q',
    {
      bg0: '#082c23', bg1: '#061a16', bg2: '#030d0b',
      glow0: '#2ee6a6', glow1: '#34d399',
      rim0: '#a7f3d0', rim1: '#2ee6a6', rim2: '#047857',
      cx: 25, cy: 23,
    },
    `<linearGradient id="bsk-router-q-beam" x1="9" y1="36" x2="38" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#059669"/>` +
      `<stop offset="48%" stop-color="#2ee6a6"/>` +
      `<stop offset="100%" stop-color="#ecfdf5"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-router-q-pkt" x1="27" y1="15" x2="40" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfdf5"/>` +
      `<stop offset="42%" stop-color="#2ee6a6"/>` +
      `<stop offset="100%" stop-color="#065f46"/>` +
    `</linearGradient>`,
    // Sonar ping ripple rings expanding off each bounce node
    `<circle cx="11.2" cy="35.6" r="5.6" stroke="#2ee6a6" stroke-opacity="0.34" stroke-width="1.2"/>` +
    `<circle cx="22.4" cy="13.2" r="6.4" stroke="#2ee6a6" stroke-opacity="0.42" stroke-width="1.25"/>` +
    `<circle cx="35.2" cy="24.2" r="7.4" stroke="#6ee7b7" stroke-opacity="0.38" stroke-width="1.2" stroke-dasharray="3 2"/>` +
    // Sharp neon-mint zigzag ricochet beam across 3 nodes
    `<path d="M11.2 35.6L22.4 13.2L34.4 24.2" stroke="#2ee6a6" stroke-opacity="0.34" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M11.2 35.6L22.4 13.2L34.4 24.2" stroke="url(#bsk-router-q-beam)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M11.2 35.6L22.4 13.2L34.4 24.2" stroke="#ecfdf5" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Bounce nodes 1 and 2
    `<circle cx="11.2" cy="35.6" r="3.4" fill="#064e3b" stroke="#6ee7b7" stroke-width="1.3"/>` +
    `<circle cx="11.2" cy="35.6" r="1.4" fill="#ecfdf5"/>` +
    `<circle cx="22.4" cy="13.2" r="3.8" fill="#064e3b" stroke="#fef08a" stroke-width="1.35"/>` +
    `<circle cx="22.4" cy="13.2" r="1.5" fill="#ffffff"/>` +
    // Drop shadow for leading Ethernet packet diamond
    `<polygon points="35.2,15.6 42.4,24.2 35.2,32.8 28,24.2" transform="translate(1.1 1.6)" fill="#030a08" opacity="0.62"/>` +
    // Faceted glowing mint-emerald Ethernet data packet diamond with gold RJ-45 contact pins
    `<polygon points="35.2,15.4 42.2,24.2 35.2,33 28.2,24.2" fill="url(#bsk-router-q-pkt)" stroke="#04261c" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<polygon points="35.2,15.4 42.2,24.2 35.2,24.2" fill="#a7f3d0" fill-opacity="0.48"/>` +
    `<path d="M33.2 21.8V26.6M35.2 20.6V27.8M37.2 21.8V26.6" stroke="#fef08a" stroke-width="1.35" stroke-linecap="round"/>` +
    // Ricochet spark burst at mid-node
    `<path d="M22.4 6.6L23 8.4L24.8 9L23 9.6L22.4 11.4L21.8 9.6L20 9L21.8 8.4Z" fill="#fef08a"/>`
  ),

  // router.w - Port Scan (#7fffd4): aquamarine sweeping radar magnifying lens scanning circular port grid with blinding sonar flash rings
  'router.w': skillCard(
    'router-w',
    {
      bg0: '#092c29', bg1: '#061a1c', bg2: '#030d0e',
      glow0: '#7fffd4', glow1: '#2ee6a6',
      rim0: '#ccfbf1', rim1: '#7fffd4', rim2: '#0d9488',
      cx: 22, cy: 22,
    },
    `<linearGradient id="bsk-router-w-lens" x1="10" y1="10" x2="32" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="48%" stop-color="#7fffd4"/>` +
      `<stop offset="100%" stop-color="#0f766e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-router-w-hdl" x1="28" y1="28" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#99f6e4"/>` +
      `<stop offset="45%" stop-color="#0d9488"/>` +
      `<stop offset="100%" stop-color="#042f2e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-router-w-swp" x1="21" y1="21" x2="31" y2="12" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#7fffd4" stop-opacity="0.78"/>` +
      `<stop offset="100%" stop-color="#7fffd4" stop-opacity="0.06"/>` +
    `</linearGradient>`,
    // Outer blinding sonar flash rings
    `<circle cx="21.5" cy="21.5" r="16.4" stroke="#7fffd4" stroke-opacity="0.24" stroke-width="1.3" stroke-dasharray="5 3"/>` +
    // Drop shadow for magnifying radar scanner
    `<g transform="translate(1.2 1.8)" opacity="0.60">` +
      `<circle cx="21.5" cy="21.5" r="11.6" fill="#030a0a"/>` +
      `<path d="M29.8 29.8L38.6 38.6" stroke="#030a0a" stroke-width="5.6" stroke-linecap="round"/>` +
    `</g>` +
    // Magnifier handle
    `<path d="M29.6 29.6L38.4 38.4" stroke="#042422" stroke-width="6.4" stroke-linecap="round"/>` +
    `<path d="M29.6 29.6L38.4 38.4" stroke="url(#bsk-router-w-hdl)" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M31.4 31.4L36.8 36.8" stroke="#ccfbf1" stroke-opacity="0.68" stroke-width="1.05" stroke-linecap="round"/>` +
    // Dark circular port-matrix glass interior
    `<circle cx="21.5" cy="21.5" r="11.2" fill="#052224" stroke="url(#bsk-router-w-lens)" stroke-width="2.3"/>` +
    // Sweeping translucent radar wedge
    `<path d="M21.5 21.5L21.5 11A10.5 10.5 0 0 1 30.8 16.4Z" fill="url(#bsk-router-w-swp)"/>` +
    // Circular port-grid crosshair & illuminated port dots
    `<path d="M12.2 21.5H30.8M21.5 12.2V30.8" stroke="#2dd4bf" stroke-opacity="0.45" stroke-width="0.85"/>` +
    `<circle cx="21.5" cy="21.5" r="6.2" stroke="#5eead4" stroke-opacity="0.48" stroke-width="0.9"/>` +
    `<circle cx="17.2" cy="17.2" r="1.2" fill="#5eead4"/>` +
    `<circle cx="17.2" cy="25.8" r="1.2" fill="#5eead4"/>` +
    `<circle cx="25.8" cy="25.8" r="1.2" fill="#5eead4"/>` +
    `<circle cx="26" cy="16.8" r="1.65" fill="#fef08a"/>` +
    // Blinding four-point sonar flash star flaring on scanned port
    `<polygon points="26,12.4 26.8,15.6 30,16.8 26.8,17.8 26,21 25.2,17.8 22,16.8 25.2,15.6" fill="#ffffff"/>` +
    // Curved lens glass specular sheen
    `<path d="M13.8 16.4C15.2 13.8 18 12.2 21.2 12.2" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.2" stroke-linecap="round"/>`
  ),

  // router.e - Port Forward (#2ee6a6): twin emerald RJ-45 gateway arches linked by secure locked-ally cyan packet tunnel
  'router.e': skillCard(
    'router-e',
    {
      bg0: '#082b23', bg1: '#061916', bg2: '#030c0b',
      glow0: '#2ee6a6', glow1: '#38bdf8',
      rim0: '#a7f3d0', rim1: '#2ee6a6', rim2: '#0f766e',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-router-e-arch" x1="8" y1="16" x2="18" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a7f3d0"/>` +
      `<stop offset="45%" stop-color="#2ee6a6"/>` +
      `<stop offset="100%" stop-color="#065f46"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-router-e-tun" x1="12" y1="24" x2="36" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#2ee6a6"/>` +
      `<stop offset="50%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#2ee6a6"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-router-e-pad" x1="20" y1="10" x2="28" y2="19" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="55%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>`,
    // Glowing secure cyan-emerald packet tunnel ribbon arching between twin gateways
    `<path d="M12.5 29C16.8 21.8 31.2 21.8 35.5 29" stroke="#38bdf8" stroke-opacity="0.32" stroke-width="7.4" stroke-linecap="round"/>` +
    `<path d="M12.5 29C16.8 21.8 31.2 21.8 35.5 29" stroke="url(#bsk-router-e-tun)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M21.6 22.8L24.2 24.4L21.6 26M25.6 22.8L28.2 24.4L25.6 26" stroke="#ecfeff" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow for left & right RJ-45 gateway arches
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="6.4" y="18.6" width="11.4" height="19.6" rx="2.6" fill="#030a08"/>` +
      `<rect x="30.2" y="18.6" width="11.4" height="19.6" rx="2.6" fill="#030a08"/>` +
    `</g>` +
    // Left RJ-45 Emerald Network Gateway Arch (Port A)
    `<path d="M6.6 38V21.6C6.6 19.6 8.2 18.2 10.2 18.2H14.2C16.2 18.2 17.8 19.6 17.8 21.6V38H14.6V24.6C14.6 23.2 13.6 22.2 12.2 22.2C10.8 22.2 9.8 23.2 9.8 24.6V38H6.6Z" fill="url(#bsk-router-e-arch)" stroke="#04261c" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M9.6 18.4V20.6M12.2 18.4V20.6M14.8 18.4V20.6" stroke="#fef08a" stroke-width="1.15" stroke-linecap="round"/>` +
    `<ellipse cx="12.2" cy="31.2" rx="2.3" ry="5.6" fill="#38bdf8" fill-opacity="0.72"/>` +
    // Right RJ-45 Emerald Network Gateway Arch (Port B)
    `<path d="M30.2 38V21.6C30.2 19.6 31.8 18.2 33.8 18.2H37.8C39.8 18.2 41.4 19.6 41.4 21.6V38H38.2V24.6C38.2 23.2 37.2 22.2 35.8 22.2C34.4 22.2 33.4 23.2 33.4 24.6V38H30.2Z" fill="url(#bsk-router-e-arch)" stroke="#04261c" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M33.2 18.4V20.6M35.8 18.4V20.6M38.4 18.4V20.6" stroke="#fef08a" stroke-width="1.15" stroke-linecap="round"/>` +
    `<ellipse cx="35.8" cy="31.2" rx="2.3" ry="5.6" fill="#38bdf8" fill-opacity="0.72"/>` +
    // Secure locked-ally golden padlock crest centered above tunnel
    `<path d="M21.8 13.6V11.8C21.8 10.5 22.8 9.6 24 9.6C25.2 9.6 26.2 10.5 26.2 11.8V13.6" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round"/>` +
    `<rect x="20.4" y="13.2" width="7.2" height="5.6" rx="1.3" fill="url(#bsk-router-e-pad)" stroke="#422006" stroke-width="1.05"/>` +
    `<circle cx="24" cy="16" r="1" fill="#422006"/>`
  ),

  // router.r - Broadcast Storm (#2ee6a6, Ult): overloaded emerald-and-gold router antenna erupting into 4-way storm of signal lightning arcs
  'router.r': ultCard(
    'router-r',
    {
      bg0: '#092e23', bg1: '#071c18', bg2: '#040d0b',
      glow0: '#2ee6a6', glow1: '#fbbf24',
      accent: '#2ee6a6', accentHi: '#a7f3d0',
      cx: 24, cy: 20,
    },
    `<linearGradient id="bsk-router-r-box" x1="12" y1="31" x2="36" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#34d399"/>` +
      `<stop offset="38%" stop-color="#065f46"/>` +
      `<stop offset="100%" stop-color="#022c22"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-router-r-ant" x1="22" y1="15" x2="26" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="50%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#059669"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-router-r-arc" x1="8" y1="9" x2="40" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#2ee6a6"/>` +
      `<stop offset="100%" stop-color="#a7f3d0"/>` +
    `</linearGradient>`,
    // Overloaded concentric radio wave rings around transmitter tip
    `<circle cx="24" cy="18.5" r="8.6" stroke="#2ee6a6" stroke-opacity="0.44" stroke-width="1.25" stroke-dasharray="4 2.6"/>` +
    `<circle cx="24" cy="18.5" r="13.8" stroke="#fef08a" stroke-opacity="0.28" stroke-width="1.1" stroke-dasharray="3.5 3"/>` +
    // Four radial blazing neon signal lightning arcs snapping into 4 bounce nodes (NW, NE, W, E)
    `<path d="M24 18.5L17.4 13.8L18.2 11.4L11.2 10.6" stroke="#2ee6a6" stroke-opacity="0.34" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 18.5L17.4 13.8L18.2 11.4L11.2 10.6" stroke="url(#bsk-router-r-arc)" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 18.5L30.6 13.8L29.8 11.4L36.8 10.6" stroke="#2ee6a6" stroke-opacity="0.34" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 18.5L30.6 13.8L29.8 11.4L36.8 10.6" stroke="url(#bsk-router-r-arc)" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 18.5L16.4 20.2L14.8 23.6L9.4 24.8" stroke="#2ee6a6" stroke-opacity="0.34" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 18.5L16.4 20.2L14.8 23.6L9.4 24.8" stroke="url(#bsk-router-r-arc)" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 18.5L31.6 20.2L33.2 23.6L38.6 24.8" stroke="#2ee6a6" stroke-opacity="0.34" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 18.5L31.6 20.2L33.2 23.6L38.6 24.8" stroke="url(#bsk-router-r-arc)" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Four crackling emerald-gold target bounce nodes
    `<circle cx="11.2" cy="10.6" r="2.2" fill="#fef08a" stroke="#064e3b" stroke-width="0.9"/>` +
    `<circle cx="36.8" cy="10.6" r="2.2" fill="#fef08a" stroke="#064e3b" stroke-width="0.9"/>` +
    `<circle cx="9.4" cy="24.8" r="2.2" fill="#6ee7b7" stroke="#064e3b" stroke-width="0.9"/>` +
    `<circle cx="38.6" cy="24.8" r="2.2" fill="#6ee7b7" stroke="#064e3b" stroke-width="0.9"/>` +
    // Drop shadow for router chassis + antenna
    `<g transform="translate(1.1 1.7)" opacity="0.62">` +
      `<rect x="12.2" y="31.6" width="23.6" height="8" rx="2.4" fill="#020806"/>` +
    `</g>` +
    // Towering gold-tipped broadcast antenna mast
    `<path d="M24 18.5V32.2" stroke="#042419" stroke-width="4.8" stroke-linecap="round"/>` +
    `<path d="M24 18.5V32.2" stroke="url(#bsk-router-r-ant)" stroke-width="2.6" stroke-linecap="round"/>` +
    `<circle cx="24" cy="18.5" r="3.8" fill="#fef08a" stroke="#064e3b" stroke-width="1.15"/>` +
    `<circle cx="24" cy="18.5" r="1.7" fill="#ffffff"/>` +
    // Armored emerald-obsidian wireless router chassis base with glowing status LEDs
    `<rect x="12.2" y="31.4" width="23.6" height="8.2" rx="2.4" fill="url(#bsk-router-r-box)" stroke="#021f17" stroke-width="1.3"/>` +
    `<path d="M14.4 33H33.6" stroke="#a7f3d0" stroke-opacity="0.65" stroke-width="0.95" stroke-linecap="round"/>` +
    `<circle cx="16.8" cy="36" r="1.25" fill="#2ee6a6"/>` +
    `<circle cx="20.6" cy="36" r="1.25" fill="#2ee6a6"/>` +
    `<circle cx="24.4" cy="36" r="1.25" fill="#fef08a"/>` +
    `<rect x="28.4" y="34.9" width="4.8" height="2.2" rx="0.9" fill="#022c22" stroke="#6ee7b7" stroke-width="0.75"/>`
  ),
};

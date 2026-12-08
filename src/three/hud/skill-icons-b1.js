// src/three/hud/skill-icons-b1.js - Painted full-color MOBA champion skill emblems (Batch 1: pixel, stack, ops, tester, zero, model).
// ViewBox 0 0 48 48, unique bsk-<champ>-<slot>-* defs IDs, metallic frames (ornate gold/prismatic ultimates), zero emojis, zero SVG filters.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

function skillCard(key, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, rim0, rim1, rim2, cx = 24, cy = 24 } = palette;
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
    `<stop offset="55%" stop-color="${glow1}" stop-opacity="0.22"/>` +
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
    `<stop offset="100%" stop-color="#000000" stop-opacity="0.28"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsk-${key}-bg)" stroke="url(#bsk-${key}-rim)" stroke-width="1.5"/>` +
    `<rect x="2.4" y="2.4" width="43.2" height="43.2" rx="7.2" fill="url(#bsk-${key}-glow)"/>` +
    `<rect x="3" y="3" width="42" height="42" rx="6.5" stroke="url(#bsk-${key}-bevel)" stroke-width="0.9"/>` +
    `<path d="M5.5 9V6.5C5.5 5.95 5.95 5.5 6.5 5.5H9M39 5.5H41.5C42.05 5.5 42.5 5.95 42.5 6.5V9M42.5 39V41.5C42.5 42.05 42.05 42.5 41.5 42.5H39M9 42.5H6.5C5.95 42.5 5.5 42.05 5.5 41.5V39" stroke="${rim0}" stroke-opacity="0.34" stroke-width="0.9" stroke-linecap="round"/>` +
    body +
    `</svg>`
  );
}

function ultCard(key, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, halo, accent, accent2, cx = 24, cy = 24 } = palette;
  const pip = (x, y) =>
    `<polygon points="${x},${y - 3.1} ${x + 3.1},${y} ${x},${y + 3.1} ${x - 3.1},${y}" fill="${halo}" fill-opacity="0.38"/>` +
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
    `<radialGradient id="bsk-${key}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.60"/>` +
    `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.25"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${accent}"/>` +
    `<stop offset="26%" stop-color="#fef08a"/>` +
    `<stop offset="52%" stop-color="#fbbf24"/>` +
    `<stop offset="76%" stop-color="${accent2}"/>` +
    `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-bevel" x1="45" y1="3" x2="3" y2="45" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.72"/>` +
    `<stop offset="50%" stop-color="${accent}" stop-opacity="0.46"/>` +
    `<stop offset="100%" stop-color="#fbbf24" stop-opacity="0.68"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-pip" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="#fef08a"/>` +
    `<stop offset="55%" stop-color="#fbbf24"/>` +
    `<stop offset="100%" stop-color="${accent}"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="${halo}" stroke-opacity="0.30" stroke-width="1"/>` +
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

export const SKILL_ICONS_B1 = {
  // =========================================================================
  // 1. PIXEL (Mage / mid)
  // =========================================================================

  // pixel.q - Laser Fence (#39c2ff): Twin neon cyan-magenta CSS grid anchor pylons stretching a glowing cyan laser ruler beam with px tick marks and pixel sparks
  'pixel.q': skillCard(
    'pixel-q',
    {
      bg0: '#0a2442', bg1: '#071429', bg2: '#040814',
      glow0: '#39c2ff', glow1: '#e879f9',
      rim0: '#bae6fd', rim1: '#39c2ff', rim2: '#c026d3',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-pixel-q-pylon" x1="8" y1="12" x2="16" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f0abfc"/>` +
      `<stop offset="32%" stop-color="#a855f7"/>` +
      `<stop offset="72%" stop-color="#1e3a8a"/>` +
      `<stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-pixel-q-beam" x1="12" y1="24" x2="36" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f0abfc"/>` +
      `<stop offset="22%" stop-color="#39c2ff"/>` +
      `<stop offset="50%" stop-color="#e0f2fe"/>` +
      `<stop offset="78%" stop-color="#39c2ff"/>` +
      `<stop offset="100%" stop-color="#f0abfc"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-pixel-q-cap" x1="9" y1="11" x2="15" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="48%" stop-color="#e879f9"/>` +
      `<stop offset="100%" stop-color="#7e22ce"/>` +
    `</linearGradient>`,
    // Subtle CSS dashed layout grid behind the fence
    `<path d="M7 15.5H41M7 33.5H41M18 7.5V40.5M30 7.5V40.5" stroke="#39c2ff" stroke-opacity="0.18" stroke-width="0.75" stroke-dasharray="2.2 2.2"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.56">` +
      `<rect x="8.5" y="13" width="5.4" height="24.5" rx="1.6" fill="#03060e"/>` +
      `<rect x="34.1" y="13" width="5.4" height="24.5" rx="1.6" fill="#03060e"/>` +
      `<rect x="13" y="21.5" width="22" height="5.5" fill="#03060e"/>` +
    `</g>` +
    // Wide laser field aura and upper/lower magenta containment threads
    `<path d="M13 24H35" stroke="#39c2ff" stroke-opacity="0.34" stroke-width="9.5" stroke-linecap="round"/>` +
    `<path d="M13 18.2H35" stroke="#e879f9" stroke-opacity="0.75" stroke-width="1.35" stroke-dasharray="2.6 1.8"/>` +
    `<path d="M13 29.8H35" stroke="#39c2ff" stroke-opacity="0.65" stroke-width="1.2" stroke-dasharray="2.2 1.8"/>` +
    // Main cyan laser ruler beam
    `<rect x="12.5" y="21.8" width="23" height="4.4" rx="1.2" fill="url(#bsk-pixel-q-beam)" stroke="#082f49" stroke-width="0.8"/>` +
    `<path d="M13.5 23.4H34.5" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.92"/>` +
    // Crisp ruler tick marks along the laser beam
    `<path d="M16.5 21.8V24.6M19.5 21.8V23.8M22.5 21.8V24.6M25.5 21.8V23.8M28.5 21.8V24.6M31.5 21.8V23.8" stroke="#082f49" stroke-width="0.95" stroke-linecap="round"/>` +
    // Vector "px" callout above the laser ruler
    `<path d="M19.2 16.5V11.8H21.2C22.1 11.8 22.6 12.3 22.6 13.1C22.6 13.9 22.1 14.4 21.2 14.4H19.4M24.8 11.9L28 16.2M28 11.9L24.8 16.2" stroke="#031226" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M19.2 16.5V11.8H21.2C22.1 11.8 22.6 12.3 22.6 13.1C22.6 13.9 22.1 14.4 21.2 14.4H19.4M24.8 11.9L28 16.2M28 11.9L24.8 16.2" stroke="#e0f2fe" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Left CSS grid anchor pylon
    `<rect x="7.4" y="34.8" width="7.6" height="3.6" rx="1.1" fill="#1e293b" stroke="#070d1a" stroke-width="1"/>` +
    `<rect x="8.8" y="14.2" width="4.8" height="21.2" rx="1.4" fill="url(#bsk-pixel-q-pylon)" stroke="#070d1a" stroke-width="1.15"/>` +
    `<path d="M10.2 16.4V33.6" stroke="#f5d0fe" stroke-opacity="0.72" stroke-width="1" stroke-linecap="round"/>` +
    `<rect x="7.8" y="10.4" width="6.8" height="4.8" rx="1.2" fill="url(#bsk-pixel-q-cap)" stroke="#1e0836" stroke-width="1.05"/>` +
    `<rect x="9.5" y="11.8" width="3.4" height="2" rx="0.6" fill="#ffffff" opacity="0.88"/>` +
    `<circle cx="11.2" cy="24" r="1.5" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="0.7"/>` +
    // Right CSS grid anchor pylon
    `<rect x="33" y="34.8" width="7.6" height="3.6" rx="1.1" fill="#1e293b" stroke="#070d1a" stroke-width="1"/>` +
    `<rect x="34.4" y="14.2" width="4.8" height="21.2" rx="1.4" fill="url(#bsk-pixel-q-pylon)" stroke="#070d1a" stroke-width="1.15"/>` +
    `<path d="M35.8 16.4V33.6" stroke="#f5d0fe" stroke-opacity="0.72" stroke-width="1" stroke-linecap="round"/>` +
    `<rect x="33.4" y="10.4" width="6.8" height="4.8" rx="1.2" fill="url(#bsk-pixel-q-cap)" stroke="#1e0836" stroke-width="1.05"/>` +
    `<rect x="35.1" y="11.8" width="3.4" height="2" rx="0.6" fill="#ffffff" opacity="0.88"/>` +
    `<circle cx="36.8" cy="24" r="1.5" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="0.7"/>` +
    // Square pixel glitch sparks
    `<rect x="16.2" y="31.5" width="2.5" height="2.5" rx="0.4" fill="#39c2ff"/>` +
    `<rect x="29.4" y="32.2" width="2.3" height="2.3" rx="0.4" fill="#f0abfc"/>` +
    `<rect x="23" y="34.5" width="2" height="2" rx="0.3" fill="#ffffff"/>` +
    `<rect x="30.6" y="10.6" width="1.9" height="1.9" rx="0.3" fill="#39c2ff"/>`
  ),

  // pixel.w - Flexbox Orbs (#7ec8ff): Three aligned glowing ice-blue CSS flex-container orbs linked by crackling neon lightning arcs over a wireframe layout grid
  'pixel.w': skillCard(
    'pixel-w',
    {
      bg0: '#0d2647', bg1: '#08152c', bg2: '#040915',
      glow0: '#7ec8ff', glow1: '#38bdf8',
      rim0: '#e0f2fe', rim1: '#7ec8ff', rim2: '#2563eb',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsk-pixel-w-orb" cx="38%" cy="32%" r="65%">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="28%" stop-color="#bae6fd"/>` +
      `<stop offset="68%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#1d4ed8"/>` +
    `</radialGradient>` +
    `<radialGradient id="bsk-pixel-w-orbC" cx="36%" cy="30%" r="66%">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="26%" stop-color="#e0f2fe"/>` +
      `<stop offset="60%" stop-color="#7ec8ff"/>` +
      `<stop offset="100%" stop-color="#4f46e5"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-pixel-w-arc" x1="11" y1="24" x2="37" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8"/>` +
      `<stop offset="50%" stop-color="#ffffff"/>` +
      `<stop offset="100%" stop-color="#c084fc"/>` +
    `</linearGradient>`,
    // Wireframe CSS flex-container box + alignment axis guides
    `<rect x="7.5" y="14.5" width="33" height="19" rx="3" fill="#071a36" fill-opacity="0.55" stroke="#7ec8ff" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="2.8 1.8"/>` +
    `<path d="M18.5 14.5V33.5M29.5 14.5V33.5M7.5 24H40.5" stroke="#38bdf8" stroke-opacity="0.22" stroke-width="0.8"/>` +
    // CSS flex corner resize handles
    `<rect x="6.2" y="13.2" width="2.6" height="2.6" rx="0.5" fill="#bae6fd" stroke="#0c4a6e" stroke-width="0.6"/>` +
    `<rect x="39.2" y="13.2" width="2.6" height="2.6" rx="0.5" fill="#bae6fd" stroke="#0c4a6e" stroke-width="0.6"/>` +
    `<rect x="6.2" y="32.2" width="2.6" height="2.6" rx="0.5" fill="#bae6fd" stroke="#0c4a6e" stroke-width="0.6"/>` +
    `<rect x="39.2" y="32.2" width="2.6" height="2.6" rx="0.5" fill="#bae6fd" stroke="#0c4a6e" stroke-width="0.6"/>` +
    // Drop shadow under three orbs
    `<g transform="translate(1.1 1.8)" opacity="0.56">` +
      `<circle cx="13" cy="24" r="5" fill="#020612"/>` +
      `<circle cx="24" cy="24" r="6" fill="#020612"/>` +
      `<circle cx="35" cy="24" r="5" fill="#020612"/>` +
    `</g>` +
    // Crackling chain-lightning arcs linking the 3 flex orbs
    `<path d="M13 24L17 19.6L19.4 25.4L24 24L28.6 22.6L31 28.2L35 24" stroke="#38bdf8" stroke-opacity="0.40" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M13 24L17 19.6L19.4 25.4L24 24L28.6 22.6L31 28.2L35 24" stroke="url(#bsk-pixel-w-arc)" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M15.2 28.4L19.2 27.6L21.8 29.8M26.2 18.2L29.2 19.6L32.8 18.6" stroke="#bae6fd" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>` +
    // Left orb
    `<circle cx="13" cy="24" r="5.1" fill="url(#bsk-pixel-w-orb)" stroke="#081a38" stroke-width="1.15"/>` +
    `<ellipse cx="11.3" cy="22" rx="1.6" ry="1.05" transform="rotate(-28 11.3 22)" fill="#ffffff" opacity="0.9"/>` +
    // Right orb
    `<circle cx="35" cy="24" r="5.1" fill="url(#bsk-pixel-w-orb)" stroke="#081a38" stroke-width="1.15"/>` +
    `<ellipse cx="33.3" cy="22" rx="1.6" ry="1.05" transform="rotate(-28 33.3 22)" fill="#ffffff" opacity="0.9"/>` +
    // Center primary flex orb (larger with glitch ring)
    `<circle cx="24" cy="24" r="8.2" stroke="#7ec8ff" stroke-opacity="0.45" stroke-width="1.1" stroke-dasharray="3.2 2.2"/>` +
    `<circle cx="24" cy="24" r="6.2" fill="url(#bsk-pixel-w-orbC)" stroke="#081a38" stroke-width="1.25"/>` +
    `<ellipse cx="21.8" cy="21.5" rx="2.1" ry="1.35" transform="rotate(-28 21.8 21.5)" fill="#ffffff" opacity="0.94"/>` +
    // Top & bottom justify-content alignment ticks + glitch sparks
    `<path d="M13 10.6H35M13 9.2V12M35 9.2V12" stroke="#7ec8ff" stroke-opacity="0.62" stroke-width="1" stroke-linecap="round"/>` +
    `<path d="M24 35.8L24.8 37.6L26.6 38.4L24.8 39.2L24 41L23.2 39.2L21.4 38.4L23.2 37.6Z" fill="#e0f2fe"/>` +
    `<rect x="11.4" y="36.2" width="2" height="2" rx="0.3" fill="#c084fc"/>` +
    `<rect x="34.8" y="36.2" width="2" height="2" rx="0.3" fill="#38bdf8"/>`
  ),

  // pixel.e - Ctrl+Z (#ffffff): Luminous white-cyan translucent mechanical Ctrl+Z keycap trailing a curved counter-clockwise time-rewind ribbon and ghost afterimage
  'pixel.e': skillCard(
    'pixel-e',
    {
      bg0: '#162947', bg1: '#0c162b', bg2: '#050915',
      glow0: '#ffffff', glow1: '#38bdf8',
      rim0: '#ffffff', rim1: '#bae6fd', rim2: '#6366f1',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-pixel-e-skirt" x1="12" y1="18" x2="34" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#bae6fd"/>` +
      `<stop offset="52%" stop-color="#60a5fa"/>` +
      `<stop offset="100%" stop-color="#312e81"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-pixel-e-top" x1="14" y1="18" x2="31" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="58%" stop-color="#e0f2fe"/>` +
      `<stop offset="100%" stop-color="#93c5fd"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-pixel-e-ribbon" x1="39" y1="12" x2="9" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.25"/>` +
      `<stop offset="52%" stop-color="#bae6fd"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Ghost afterimage keycap offset top-right
    `<g opacity="0.34">` +
      `<rect x="22.5" y="10.2" width="17" height="16.5" rx="3.5" fill="#38bdf8" fill-opacity="0.26" stroke="#bae6fd" stroke-width="1" stroke-dasharray="2.4 1.6"/>` +
      `<path d="M28.2 15.8H34L28.2 21.4H34" stroke="#e0f2fe" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>` +
    // Curved counter-clockwise time-rewind ribbon arc behind & above keycap
    `<path d="M37.8 29.8C41.8 22.8 39.2 12.8 31.2 9.8C24.2 7.2 15.8 9.6 11.4 15.8" stroke="#38bdf8" stroke-opacity="0.34" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M37.8 29.8C41.8 22.8 39.2 12.8 31.2 9.8C24.2 7.2 15.8 9.6 11.4 15.8" stroke="url(#bsk-pixel-e-ribbon)" stroke-width="2.5" stroke-linecap="round"/>` +
    `<path d="M8.8 11.8L10.6 17.4L16.2 15.6" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow under hero keycap
    `<rect x="11.8" y="19.6" width="22.4" height="20.6" rx="4.2" fill="#030712" opacity="0.58"/>` +
    // Sculpted mechanical keycap base skirt
    `<rect x="10.5" y="17.8" width="22.4" height="20.6" rx="4.2" fill="url(#bsk-pixel-e-skirt)" stroke="#091229" stroke-width="1.25"/>` +
    // Translucent frost-white concave keycap face
    `<rect x="13" y="19.6" width="17.4" height="15.2" rx="2.6" fill="url(#bsk-pixel-e-top)" stroke="#60a5fa" stroke-width="0.9"/>` +
    `<path d="M14.8 20.6H28.6" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.95"/>` +
    // Crisp vector "^" (Ctrl caret) + "Z" legend on keycap
    `<path d="M15.6 25.2L17.4 22.8L19.2 25.2" stroke="#1e3a8a" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M21 23.2H27.4L21 31.4H27.6" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M21 23.2H27.4L21 31.4H27.6" stroke="#0284c7" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Chrono motes & specular star
    `<circle cx="38.2" cy="18.2" r="1.3" fill="#ffffff" opacity="0.9"/>` +
    `<circle cx="34.8" cy="35.6" r="1.2" fill="#7dd3fc" opacity="0.8"/>` +
    `<path d="M9.4 29.2L10.1 30.8L11.7 31.5L10.1 32.2L9.4 33.8L8.7 32.2L7.1 31.5L8.7 30.8Z" fill="#ffffff"/>`
  ),

  // pixel.r - Framework Rewrite (#b084ff) [ULT]: Violet-cyan cascading terminal beam sweeping across a shattered legacy DOM tree, rebuilding glowing modern component blocks in its wake
  'pixel.r': ultCard(
    'pixel-r',
    {
      bg0: '#27124d', bg1: '#14092b', bg2: '#070412',
      glow0: '#b084ff', glow1: '#22d3ee',
      halo: '#b084ff', accent: '#b084ff', accent2: '#38bdf8',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-pixel-r-beam" x1="11" y1="38" x2="36" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8"/>` +
      `<stop offset="48%" stop-color="#ffffff"/>` +
      `<stop offset="100%" stop-color="#c084fc"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-pixel-r-old" x1="8" y1="10" x2="22" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8"/>` +
      `<stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-pixel-r-mod1" x1="25" y1="22" x2="40" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#67e8f9"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-pixel-r-mod2" x1="22" y1="30" x2="39" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e9d5ff"/>` +
      `<stop offset="50%" stop-color="#b084ff"/>` +
      `<stop offset="100%" stop-color="#6d28d9"/>` +
    `</linearGradient>`,
    // Shattering legacy DOM tree on upper-left
    `<g opacity="0.88">` +
      `<path d="M13.5 14.5L10.5 21M15.5 14.5L19.5 19" stroke="#64748b" stroke-width="1.2" stroke-dasharray="1.8 1.4"/>` +
      `<rect x="10.2" y="9.8" width="8.2" height="5" rx="1" transform="rotate(-10 14.3 12.3)" fill="url(#bsk-pixel-r-old)" stroke="#0f172a" stroke-width="0.95"/>` +
      `<path d="M13.2 10.6L15 14.4" stroke="#f87171" stroke-width="1"/>` +
      `<rect x="7.4" y="20.2" width="6.8" height="4.8" rx="0.9" transform="rotate(14 10.8 22.6)" fill="url(#bsk-pixel-r-old)" stroke="#0f172a" stroke-width="0.9"/>` +
      `<polygon points="18.2,17.2 21.8,16.4 20.6,20.2" fill="#64748b" stroke="#0f172a" stroke-width="0.8"/>` +
      `<rect x="8.8" y="27.8" width="3.2" height="2.6" transform="rotate(-22 10.4 29.1)" fill="#94a3b8" opacity="0.7"/>` +
    `</g>` +
    // Drop shadow for rebuilt modern component blocks
    `<g transform="translate(1.1 1.6)" opacity="0.54">` +
      `<rect x="26.5" y="18.5" width="12.5" height="7.5" rx="1.8" fill="#04020d"/>` +
      `<rect x="21.5" y="29.5" width="9" height="8" rx="1.8" fill="#04020d"/>` +
      `<rect x="32.2" y="29.5" width="7.2" height="8" rx="1.8" fill="#04020d"/>` +
    `</g>` +
    // Rebuilt modern glowing UI component blocks in lower-right wake
    `<rect x="26" y="17.8" width="12.8" height="7.6" rx="1.8" fill="url(#bsk-pixel-r-mod1)" stroke="#082f49" stroke-width="1.1"/>` +
    `<path d="M28.2 20.4H36.6M28.2 22.8H33.4" stroke="#ecfeff" stroke-width="1.15" stroke-linecap="round"/>` +
    `<rect x="21" y="28.8" width="9.2" height="8.2" rx="1.8" fill="url(#bsk-pixel-r-mod2)" stroke="#1e0b42" stroke-width="1.1"/>` +
    `<circle cx="25.6" cy="32.9" r="2.1" fill="#fef08a" stroke="#4c1d95" stroke-width="0.7"/>` +
    `<rect x="31.8" y="28.8" width="7.4" height="8.2" rx="1.8" fill="#34d399" stroke="#064e3b" stroke-width="1.1"/>` +
    `<path d="M33.6 31.6H37.4M33.6 34.2H36.6" stroke="#ecfdf5" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="M31.8 25.4V28.8M25.6 25.4V28.8" stroke="#67e8f9" stroke-width="1.15" stroke-linecap="round"/>` +
    // Cascading violet-cyan terminal rewrite beam slicing diagonally across
    `<path d="M9.5 38.5L37.5 10.5" stroke="#b084ff" stroke-opacity="0.38" stroke-width="9.5" stroke-linecap="round"/>` +
    `<path d="M9.5 38.5L37.5 10.5" stroke="#38bdf8" stroke-opacity="0.56" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M9.5 38.5L37.5 10.5" stroke="url(#bsk-pixel-r-beam)" stroke-width="2.6" stroke-linecap="round"/>` +
    // Terminal chevron sparks riding the sweep wave
    `<path d="M21 20.8L24.5 23.2L21.5 26.4" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M34.5 11.2L35.4 13.4L37.6 14.3L35.4 15.2L34.5 17.4L33.6 15.2L31.4 14.3L33.6 13.4Z" fill="#ffffff"/>` +
    `<path d="M14.2 31.6L14.9 33.2L16.5 33.9L14.9 34.6L14.2 36.2L13.5 34.6L11.9 33.9L13.5 33.2Z" fill="#67e8f9"/>`
  ),

  // =========================================================================
  // 2. STACK (Tank / top)
  // =========================================================================

  // stack.q - SQL Hook (#7ed957): Heavy emerald steel grappling hook forged in the shape of a curved SQL query bracket on a glowing green braided server cable
  'stack.q': skillCard(
    'stack-q',
    {
      bg0: '#0b2b1a', bg1: '#07180f', bg2: '#030b07',
      glow0: '#7ed957', glow1: '#10b981',
      rim0: '#d9f99d', rim1: '#7ed957', rim2: '#15803d',
      cx: 25, cy: 22,
    },
    `<linearGradient id="bsk-stack-q-steel" x1="17" y1="9" x2="39" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfccb"/>` +
      `<stop offset="32%" stop-color="#86efac"/>` +
      `<stop offset="68%" stop-color="#16a34a"/>` +
      `<stop offset="100%" stop-color="#064e3b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-stack-q-cable" x1="7" y1="39" x2="22" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#166534"/>` +
      `<stop offset="50%" stop-color="#7ed957"/>` +
      `<stop offset="100%" stop-color="#dcfce7"/>` +
    `</linearGradient>`,
    // Pull velocity motion arcs
    `<path d="M15.5 14C20 9.8 26.8 8.2 33 9.2M36.5 23.5C37.2 29.2 34.4 34.8 29.2 37.8" stroke="#7ed957" stroke-opacity="0.38" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3.2 2.4"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M7.5 39.5C11.8 35.4 15.2 31.8 20 27" stroke="#020805" stroke-width="5.2" stroke-linecap="round"/>` +
      `<path d="M19.5 27.5L25.5 21.5C27.2 17.2 24.4 12.2 29.5 9.8L37.5 11.2L34.5 17.8L39.5 22.8L34.2 30.8C30.2 32.2 27.2 27.8 24 29.2Z" fill="#020805"/>` +
    `</g>` +
    // Braided glowing green server cable
    `<path d="M7.2 39.8C11.4 35.8 14.5 34.2 16.4 31.6C18.2 29.2 18.8 28.4 21 26.2" stroke="#052e16" stroke-width="5.6" stroke-linecap="round"/>` +
    `<path d="M7.2 39.8C11.4 35.8 14.5 34.2 16.4 31.6C18.2 29.2 18.8 28.4 21 26.2" stroke="url(#bsk-stack-q-cable)" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M9.6 36.2L11.8 38.2M12.6 33.4L14.8 35.4M15.6 30.2L17.8 32.2" stroke="#052e16" stroke-width="1.15" stroke-linecap="round"/>` +
    // Riveted steel collar sleeve
    `<rect x="17.8" y="23.2" width="6.2" height="5.4" rx="1.4" transform="rotate(-45 20.9 25.9)" fill="#1e293b" stroke="#052e16" stroke-width="1.15"/>` +
    `<circle cx="20.9" cy="25.9" r="1.1" fill="#bef264"/>` +
    // Heavy forged SQL-bracket grappling hook (angular brace & barbed twin-fluke tip)
    `<path d="M22.2 23.4L26.2 19.4C24.8 16.2 24.4 13.6 26.6 11.2C29.4 8.2 34.4 8.2 38.4 10.6L32.8 13.6C31.2 14.4 31.2 16.6 32.8 17.6L35.2 15.2L38.2 18.2L35.8 20.6C36.8 22.2 39 22.2 39.8 20.6L37.4 29.4C34.2 32.2 29.8 32 27.2 29.6C25.2 27.8 25.6 25.4 24.4 24.2Z" fill="url(#bsk-stack-q-steel)" stroke="#041c0f" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Razor inner emerald glow bevel along query-bracket fangs
    `<path d="M27.4 12.2C29.8 10.1 33.4 10.1 36.2 11.4M31.6 19.6L36.2 16.8M36.4 27.6C33.8 29.8 30.6 30 28.4 28.2" stroke="#ecfccb" stroke-width="1.15" stroke-linecap="round" opacity="0.92"/>` +
    // Energy impact sparks
    `<path d="M38.6 9.8L39.4 11.6L41.2 12.4L39.4 13.2L38.6 15L37.8 13.2L36 12.4L37.8 11.6Z" fill="#fef08a"/>` +
    `<circle cx="15.4" cy="21" r="1.2" fill="#7ed957" opacity="0.85"/>` +
    `<circle cx="24" cy="36.2" r="1.1" fill="#bbf7d0" opacity="0.75"/>`
  ),

  // stack.w - Access Control (#b6ff8a): Split lime-and-obsidian armored security badge padlock toggling between an open green keyway and an allied team shield emblem
  'stack.w': skillCard(
    'stack-w',
    {
      bg0: '#132d18', bg1: '#09180d', bg2: '#040b06',
      glow0: '#b6ff8a', glow1: '#4ade80',
      rim0: '#ecfccb', rim1: '#b6ff8a', rim2: '#16a34a',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-stack-w-shackle" x1="16" y1="7" x2="32" y2="20" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="52%" stop-color="#94a3b8"/>` +
      `<stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-stack-w-dark" x1="11" y1="18" x2="24" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#334155"/>` +
      `<stop offset="55%" stop-color="#1e293b"/>` +
      `<stop offset="100%" stop-color="#090f18"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-stack-w-lime" x1="24" y1="18" x2="37" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfccb"/>` +
      `<stop offset="40%" stop-color="#86efac"/>` +
      `<stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>`,
    // Stance-toggle curved arrows flanking bottom corners
    `<path d="M9.6 33.4C7.8 29.8 7.8 25.2 9.8 21.8M38.4 21.8C40.2 25.2 40.2 29.8 38.4 33.4" stroke="#b6ff8a" stroke-opacity="0.62" stroke-width="1.35" stroke-linecap="round"/>` +
    `<path d="M8 23.6L9.9 21.2L11.4 23.8M36.6 31.2L38.1 33.8L40 31.4" stroke="#d9f99d" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M12.2 19.5H35.8V30.2C35.8 35.6 30.2 39.2 24 41.2C17.8 39.2 12.2 35.6 12.2 30.2V19.5Z" fill="#020804"/>` +
    `</g>` +
    // Armored padlock shackle (slightly popped open on left to signal open/allies toggle)
    `<path d="M17 17.5V13.8C17 9.9 20.1 7.2 24 7.2C27.9 7.2 31 9.9 31 13.8V19.5" stroke="#040d07" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M17 17.5V13.8C17 9.9 20.1 7.2 24 7.2C27.9 7.2 31 9.9 31 13.8V19.5" stroke="url(#bsk-stack-w-shackle)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M19.8 9.6C21.2 8.7 22.8 8.3 24.4 8.4" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity="0.85"/>` +
    // Split shield-padlock body: left obsidian half
    `<path d="M12 19.2H24V40.8C17.6 38.7 12 35.2 12 29.8V19.2Z" fill="url(#bsk-stack-w-dark)" stroke="#051008" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Right armored lime-emerald half
    `<path d="M24 19.2H36V29.8C36 35.2 30.4 38.7 24 40.8V19.2Z" fill="url(#bsk-stack-w-lime)" stroke="#051008" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Center seam highlight
    `<path d="M24 19.6V40.1" stroke="#fef08a" stroke-width="1.1" stroke-opacity="0.85"/>` +
    // Left half: glowing open green keyway
    `<circle cx="18.2" cy="26.2" r="2.7" fill="#b6ff8a" stroke="#052e16" stroke-width="0.9"/>` +
    `<path d="M17.1 28.4L16.4 33.4H20L19.3 28.4Z" fill="#b6ff8a" stroke="#052e16" stroke-width="0.85" stroke-linejoin="round"/>` +
    `<circle cx="18.2" cy="26.2" r="1.1" fill="#ffffff"/>` +
    // Right half: allied team emblem (stylized ally shoulder + shield chevron)
    `<circle cx="29.8" cy="25.4" r="2.3" fill="#064e3b" stroke="#ecfccb" stroke-width="0.85"/>` +
    `<path d="M26.2 32.8C26.5 30 28 28.8 29.8 28.8C31.6 28.8 33.1 30 33.4 32.8" fill="#064e3b" stroke="#ecfccb" stroke-width="0.95" stroke-linecap="round"/>` +
    `<path d="M27.6 34.4L29.8 36.2L32 34.4" stroke="#fef08a" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Corner security rivets on armor top bar
    `<circle cx="14.5" cy="21.4" r="0.9" fill="#94a3b8"/>` +
    `<circle cx="33.5" cy="21.4" r="0.9" fill="#fef08a"/>`
  ),

  // stack.e - Portal Pair (#7ed957): Twin linked emerald-and-cyan glowing database ring portals connected by a sweeping data-packet arc through dark server space
  'stack.e': skillCard(
    'stack-e',
    {
      bg0: '#082924', bg1: '#05151a', bg2: '#03080d',
      glow0: '#7ed957', glow1: '#22d3ee',
      rim0: '#bbf7d0', rim1: '#7ed957', rim2: '#06b6d4',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsk-stack-e-coreA" cx="50%" cy="50%" r="54%">` +
      `<stop offset="0%" stop-color="#052e16"/>` +
      `<stop offset="58%" stop-color="#15803d"/>` +
      `<stop offset="100%" stop-color="#7ed957"/>` +
    `</radialGradient>` +
    `<radialGradient id="bsk-stack-e-coreB" cx="50%" cy="50%" r="54%">` +
      `<stop offset="0%" stop-color="#082f49"/>` +
      `<stop offset="58%" stop-color="#0284c7"/>` +
      `<stop offset="100%" stop-color="#22d3ee"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-stack-e-arc" x1="12" y1="32" x2="36" y2="15" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#7ed957"/>` +
      `<stop offset="50%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#22d3ee"/>` +
    `</linearGradient>`,
    // Server-space coordinate dots
    `<circle cx="10.5" cy="12" r="0.9" fill="#7ed957" opacity="0.5"/>` +
    `<circle cx="38.5" cy="35" r="0.9" fill="#22d3ee" opacity="0.5"/>` +
    `<circle cx="24" cy="39.5" r="0.8" fill="#a7f3d0" opacity="0.45"/>` +
    // Drop shadows
    `<ellipse cx="15.2" cy="33.4" rx="9" ry="5.6" transform="rotate(-24 15.2 33.4)" fill="#02070a" opacity="0.58"/>` +
    `<ellipse cx="34.2" cy="17.8" rx="9" ry="5.6" transform="rotate(-24 34.2 17.8)" fill="#02070a" opacity="0.58"/>` +
    // Portal A (bottom-left emerald database ring)
    `<ellipse cx="14.2" cy="31.8" rx="9.2" ry="5.8" transform="rotate(-24 14.2 31.8)" stroke="#7ed957" stroke-opacity="0.34" stroke-width="3.6"/>` +
    `<ellipse cx="14.2" cy="31.8" rx="8.4" ry="5" transform="rotate(-24 14.2 31.8)" fill="url(#bsk-stack-e-coreA)" stroke="#d9f99d" stroke-width="1.7"/>` +
    `<ellipse cx="14.2" cy="31.8" rx="5.2" ry="2.8" transform="rotate(-24 14.2 31.8)" stroke="#bbf7d0" stroke-width="0.95" stroke-dasharray="2.4 1.8"/>` +
    // Portal B (top-right cyan database ring)
    `<ellipse cx="33.8" cy="16.2" rx="9.2" ry="5.8" transform="rotate(-24 33.8 16.2)" stroke="#22d3ee" stroke-opacity="0.34" stroke-width="3.6"/>` +
    `<ellipse cx="33.8" cy="16.2" rx="8.4" ry="5" transform="rotate(-24 33.8 16.2)" fill="url(#bsk-stack-e-coreB)" stroke="#bae6fd" stroke-width="1.7"/>` +
    `<ellipse cx="33.8" cy="16.2" rx="5.2" ry="2.8" transform="rotate(-24 33.8 16.2)" stroke="#e0f2fe" stroke-width="0.95" stroke-dasharray="2.4 1.8"/>` +
    // Sweeping bidirectional data-packet arc linking Portal A <-> Portal B
    `<path d="M13.5 31.2C12.8 20.6 22.8 17.5 34.2 16.2" stroke="#7ed957" stroke-opacity="0.35" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M13.5 31.2C12.8 20.6 22.8 17.5 34.2 16.2" stroke="url(#bsk-stack-e-arc)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M34.2 17.2C35.2 27.6 25.4 30.8 14.4 31.8" stroke="#22d3ee" stroke-opacity="0.65" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="2.8 2.2"/>` +
    // Glowing diamond data packets riding the stream
    `<polygon points="21,18.2 23.6,20.8 21,23.4 18.4,20.8" fill="#fef08a" stroke="#052e16" stroke-width="0.85"/>` +
    `<polygon points="27.8,15.4 29.8,17.4 27.8,19.4 25.8,17.4" fill="#ecfeff" stroke="#0c4a6e" stroke-width="0.75"/>` +
    `<polygon points="26.5,27.2 28.4,29.1 26.5,31 24.6,29.1" fill="#86efac" stroke="#052e16" stroke-width="0.75"/>`
  ),

  // stack.r - Database Lock (#55ff55) [ULT]: Towering emerald cylindrical database stack slammed by a massive neon-green heavy padlock with inward gravity shockwave rings
  'stack.r': ultCard(
    'stack-r',
    {
      bg0: '#092e15', bg1: '#06190d', bg2: '#030b06',
      glow0: '#55ff55', glow1: '#fbbf24',
      halo: '#55ff55', accent: '#55ff55', accent2: '#22c55e',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-stack-r-db" x1="12" y1="14" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#86efac"/>` +
      `<stop offset="35%" stop-color="#16a34a"/>` +
      `<stop offset="76%" stop-color="#14532d"/>` +
      `<stop offset="100%" stop-color="#052e16"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-stack-r-top" x1="14" y1="9" x2="34" y2="16" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#dcfce7"/>` +
      `<stop offset="55%" stop-color="#55ff55"/>` +
      `<stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-stack-r-lock" x1="17" y1="21" x2="31" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="34%" stop-color="#55ff55"/>` +
      `<stop offset="78%" stop-color="#16a34a"/>` +
      `<stop offset="100%" stop-color="#052e16"/>` +
    `</linearGradient>`,
    // Inward gravity shockwave rings & pull-in chevrons
    `<ellipse cx="24" cy="36.2" rx="17" ry="6.2" stroke="#55ff55" stroke-opacity="0.34" stroke-width="1.5"/>` +
    `<ellipse cx="24" cy="36.2" rx="13.2" ry="4.4" stroke="#bbf7d0" stroke-opacity="0.52" stroke-width="1.15" stroke-dasharray="3.2 2"/>` +
    `<path d="M8.5 23.5L11.6 25.5L8.5 27.5M39.5 23.5L36.4 25.5L39.5 27.5" stroke="#55ff55" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>` +
    // Drop shadow
    `<ellipse cx="24.8" cy="37.2" rx="11.8" ry="3.6" fill="#020804" opacity="0.65"/>` +
    // Towering 3-tier cylindrical database stack
    `<path d="M13.5 13V34.6C13.5 36.8 18.2 38.6 24 38.6C29.8 38.6 34.5 36.8 34.5 34.6V13Z" fill="url(#bsk-stack-r-db)" stroke="#031509" stroke-width="1.25"/>` +
    `<path d="M13.5 20.2C13.5 22.3 18.2 24 24 24C29.8 24 34.5 22.3 34.5 20.2M13.5 27.4C13.5 29.5 18.2 31.2 24 31.2C29.8 31.2 34.5 29.5 34.5 27.4" stroke="#052e16" stroke-width="1.25"/>` +
    `<path d="M14.4 20.9C16.8 22.4 20.2 23.2 24 23.2C27.8 23.2 31.2 22.4 33.6 20.9M14.4 28.1C16.8 29.6 20.2 30.4 24 30.4C27.8 30.4 31.2 29.6 33.6 28.1" stroke="#86efac" stroke-opacity="0.58" stroke-width="0.9"/>` +
    `<ellipse cx="24" cy="13" rx="10.5" ry="3.7" fill="url(#bsk-stack-r-top)" stroke="#031509" stroke-width="1.2"/>` +
    `<ellipse cx="21.4" cy="12.2" rx="4.2" ry="1.15" fill="#ffffff" opacity="0.65"/>` +
    // Server tier status LEDs
    `<circle cx="16.4" cy="17.2" r="0.95" fill="#fef08a"/>` +
    `<circle cx="16.4" cy="24.4" r="0.95" fill="#55ff55"/>` +
    `<circle cx="16.4" cy="31.6" r="0.95" fill="#55ff55"/>` +
    // Massive heavy padlock slammed onto front of database
    `<path d="M19.8 24.4V20.6C19.8 18.2 21.7 16.4 24 16.4C26.3 16.4 28.2 18.2 28.2 20.6V24.4" stroke="#031509" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M19.8 24.4V20.6C19.8 18.2 21.7 16.4 24 16.4C26.3 16.4 28.2 18.2 28.2 20.6V24.4" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>` +
    `<rect x="16.5" y="23.8" width="15" height="12.8" rx="2.6" fill="url(#bsk-stack-r-lock)" stroke="#031509" stroke-width="1.3"/>` +
    `<path d="M18.2 25.4H29.8" stroke="#fef9c3" stroke-width="1.1" stroke-linecap="round" opacity="0.85"/>` +
    `<circle cx="24" cy="29.4" r="2.1" fill="#031509" stroke="#fef08a" stroke-width="0.7"/>` +
    `<path d="M23.1 30.8L22.6 34.2H25.4L24.9 30.8Z" fill="#031509"/>` +
    // Slam impact sparks
    `<path d="M24 7.2L24.7 9L26.5 9.7L24.7 10.4L24 12.2L23.3 10.4L21.5 9.7L23.3 9Z" fill="#ffffff"/>`
  ),

  // =========================================================================
  // 3. OPS (Support / support)
  // =========================================================================

  // ops.q - Health Check (#ffd23f): Amber-gold circular radar/ECG heartbeat telemetry pulse scanning over a server cluster with a bright green healing pulse spike
  'ops.q': skillCard(
    'ops-q',
    {
      bg0: '#2d2008', bg1: '#181106', bg2: '#0a0804',
      glow0: '#ffd23f', glow1: '#34d399',
      rim0: '#fef08a', rim1: '#ffd23f', rim2: '#b45309',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsk-ops-q-scope" cx="50%" cy="50%" r="52%">` +
      `<stop offset="0%" stop-color="#1e293b" stop-opacity="0.82"/>` +
      `<stop offset="72%" stop-color="#0f172a" stop-opacity="0.92"/>` +
      `<stop offset="100%" stop-color="#451a03"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-ops-q-sweep" x1="24" y1="24" x2="36" y2="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffd23f" stop-opacity="0.52"/>` +
      `<stop offset="100%" stop-color="#ffd23f" stop-opacity="0.04"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ops-q-ecg" x1="8" y1="25" x2="40" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffd23f"/>` +
      `<stop offset="32%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#4ade80"/>` +
      `<stop offset="68%" stop-color="#86efac"/>` +
      `<stop offset="100%" stop-color="#ffd23f"/>` +
    `</linearGradient>`,
    // Drop shadow under circular radar dial
    `<circle cx="25" cy="25.5" r="16.2" fill="#040301" opacity="0.58"/>` +
    // Circular amber-gold radar telemetry housing
    `<circle cx="24" cy="24" r="16.2" fill="url(#bsk-ops-q-scope)" stroke="#ffd23f" stroke-width="1.6"/>` +
    `<circle cx="24" cy="24" r="11.4" stroke="#ffd23f" stroke-opacity="0.28" stroke-width="0.9" stroke-dasharray="2.4 2"/>` +
    `<circle cx="24" cy="24" r="6.4" stroke="#34d399" stroke-opacity="0.25" stroke-width="0.8"/>` +
    // Radar sweep wedge
    `<path d="M24 24L24 8.2A15.8 15.8 0 0 1 36.8 14.8Z" fill="url(#bsk-ops-q-sweep)"/>` +
    // Subtle server cluster blades inside lower radar screen
    `<rect x="14.5" y="27.5" width="4.8" height="8.5" rx="0.9" fill="#1e293b" stroke="#475569" stroke-width="0.8"/>` +
    `<rect x="21.6" y="25.8" width="4.8" height="10.2" rx="0.9" fill="#1e293b" stroke="#475569" stroke-width="0.8"/>` +
    `<rect x="28.7" y="27.5" width="4.8" height="8.5" rx="0.9" fill="#1e293b" stroke="#475569" stroke-width="0.8"/>` +
    `<circle cx="16.9" cy="29.6" r="0.8" fill="#ffd23f"/>` +
    `<circle cx="24" cy="28" r="0.85" fill="#4ade80"/>` +
    `<circle cx="31.1" cy="29.6" r="0.8" fill="#ffd23f"/>` +
    // Compass bezel ticks
    `<path d="M24 6.4V9.2M24 38.8V41.6M6.4 24H9.2M38.8 24H41.6" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>` +
    // Glowing ECG heartbeat telemetry wave with emerald healing spike
    `<path d="M9.2 24.4H16.6L19.2 20.6L21.8 29.8L25.2 13.4L28.4 27.6L30.8 24.4H38.8" stroke="#34d399" stroke-opacity="0.40" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M9.2 24.4H16.6L19.2 20.6L21.8 29.8L25.2 13.4L28.4 27.6L30.8 24.4H38.8" stroke="url(#bsk-ops-q-ecg)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M23.8 18.8L25.2 13.4L26.7 19.6" stroke="#ecfdf5" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Healing plus glint crowning the ECG peak
    `<path d="M32.4 12.6V17.4M30 15H34.8" stroke="#052e16" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M32.4 12.6V17.4M30 15H34.8" stroke="#6ee7b7" stroke-width="1.4" stroke-linecap="round"/>`
  ),

  // ops.w - Hotfix Tether (#7ed957): Glowing emerald fiber-optic patch cable with braided golden wrench clasps pulsing healing energy orbs from node to node
  'ops.w': skillCard(
    'ops-w',
    {
      bg0: '#0d2c19', bg1: '#07180e', bg2: '#040b07',
      glow0: '#7ed957', glow1: '#fbbf24',
      rim0: '#dcfce7', rim1: '#7ed957', rim2: '#d97706',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-ops-w-gold" x1="8" y1="28" x2="18" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="48%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ops-w-goldR" x1="30" y1="8" x2="40" y2="20" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="48%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ops-w-cable" x1="13" y1="34" x2="35" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#4ade80"/>` +
      `<stop offset="50%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#7ed957"/>` +
    `</linearGradient>`,
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.56">` +
      `<path d="M14 34C17.2 24.4 29.8 25.4 34 14" stroke="#020804" stroke-width="5.2" stroke-linecap="round"/>` +
      `<circle cx="11.5" cy="36.2" r="5" fill="#020804"/>` +
      `<circle cx="36.5" cy="11.8" r="5" fill="#020804"/>` +
    `</g>` +
    // Glowing emerald fiber-optic patch cable in dynamic S-curve
    `<path d="M13.8 34.2C16.8 22.8 30.8 25.6 34.2 13.8" stroke="#7ed957" stroke-opacity="0.38" stroke-width="7.4" stroke-linecap="round"/>` +
    `<path d="M13.8 34.2C16.8 22.8 30.8 25.6 34.2 13.8" stroke="#052e16" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M13.8 34.2C16.8 22.8 30.8 25.6 34.2 13.8" stroke="url(#bsk-ops-w-cable)" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M13.8 34.2C16.8 22.8 30.8 25.6 34.2 13.8" stroke="#ecfdf5" stroke-width="1" stroke-linecap="round" stroke-dasharray="4 3"/>` +
    // Bottom-left golden wrench clasp gripping node
    `<path d="M8.6 31.6C10.8 29.8 14.2 30.2 15.8 32.4C17.4 34.6 16.8 37.8 14.4 39.4C12.2 40.8 9.2 40.2 7.8 38L10.6 36.2L11.8 34.4L9.2 33.4Z" fill="url(#bsk-ops-w-gold)" stroke="#291202" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<circle cx="12.5" cy="35.3" r="1.4" fill="#ecfdf5" stroke="#15803d" stroke-width="0.6"/>` +
    // Top-right golden wrench clasp gripping node
    `<path d="M39.4 16.4C37.2 18.2 33.8 17.8 32.2 15.6C30.6 13.4 31.2 10.2 33.6 8.6C35.8 7.2 38.8 7.8 40.2 10L37.4 11.8L36.2 13.6L38.8 14.6Z" fill="url(#bsk-ops-w-goldR)" stroke="#291202" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<circle cx="35.5" cy="12.7" r="1.4" fill="#ecfdf5" stroke="#15803d" stroke-width="0.6"/>` +
    // Pulsing emerald healing energy orbs traveling node to node
    `<circle cx="18.2" cy="27.2" r="2.8" fill="#7ed957" stroke="#052e16" stroke-width="0.9"/>` +
    `<circle cx="17.6" cy="26.5" r="1" fill="#ffffff"/>` +
    `<circle cx="24" cy="24" r="3.5" fill="#bbf7d0" stroke="#15803d" stroke-width="1"/>` +
    `<path d="M24 22.1V25.9M22.1 24H25.9" stroke="#065f46" stroke-width="1.35" stroke-linecap="round"/>` +
    `<circle cx="29.8" cy="20.8" r="2.8" fill="#7ed957" stroke="#052e16" stroke-width="0.9"/>` +
    `<circle cx="29.2" cy="20.1" r="1" fill="#ffffff"/>` +
    // Floating heal sparkles
    `<path d="M13 13.5V17.5M11 15.5H15" stroke="#6ee7b7" stroke-width="1.35" stroke-linecap="round"/>` +
    `<path d="M34.5 31V34.6M32.7 32.8H36.3" stroke="#fef08a" stroke-width="1.3" stroke-linecap="round"/>`
  ),

  // ops.e - Hot Swap (#7ec8ff): Two glowing blue-and-gold hot-swappable server blades trading positions along dual curved high-speed swap arrows with barrier sparks
  'ops.e': skillCard(
    'ops-e',
    {
      bg0: '#0c2444', bg1: '#071429', bg2: '#040914',
      glow0: '#7ec8ff', glow1: '#fbbf24',
      rim0: '#e0f2fe', rim1: '#7ec8ff', rim2: '#f59e0b',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-ops-e-blue" x1="8" y1="10" x2="23" y2="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/>` +
      `<stop offset="45%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#1d4ed8"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ops-e-gold" x1="25" y1="26" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="45%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ops-e-arw1" x1="23" y1="10" x2="39" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#e0f2fe"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ops-e-arw2" x1="25" y1="38" x2="9" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Subtle translucent barrier hex aura at center
    `<polygon points="24,16.5 30.5,20.2 30.5,27.8 24,31.5 17.5,27.8 17.5,20.2" fill="#7ec8ff" fill-opacity="0.14" stroke="#bae6fd" stroke-opacity="0.45" stroke-width="0.9"/>` +
    // Drop shadows for both server blades
    `<g transform="translate(1.1 1.6)" opacity="0.56">` +
      `<rect x="8.2" y="10.2" width="15.2" height="10.4" rx="2.1" fill="#020612"/>` +
      `<rect x="24.6" y="27.4" width="15.2" height="10.4" rx="2.1" fill="#020612"/>` +
    `</g>` +
    // Upper-right curved blue high-speed swap arrow
    `<path d="M26.5 11.4C33.4 11.8 37.8 16.4 37.8 23.2" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M26.5 11.4C33.4 11.8 37.8 16.4 37.8 23.2" stroke="url(#bsk-ops-e-arw1)" stroke-width="2.3" stroke-linecap="round"/>` +
    `<path d="M34.6 20.6L37.8 24.4L40.8 20.4" stroke="#e0f2fe" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Lower-left curved gold high-speed swap arrow
    `<path d="M21.5 36.6C14.6 36.2 10.2 31.6 10.2 24.8" stroke="#f59e0b" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M21.5 36.6C14.6 36.2 10.2 31.6 10.2 24.8" stroke="url(#bsk-ops-e-arw2)" stroke-width="2.3" stroke-linecap="round"/>` +
    `<path d="M7.2 27.6L10.2 23.6L13.4 27.4" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Top-left blue hot-swappable server blade
    `<rect x="7.8" y="9.8" width="15.4" height="10.4" rx="2.1" fill="url(#bsk-ops-e-blue)" stroke="#081a38" stroke-width="1.2"/>` +
    `<rect x="10" y="12.2" width="7.2" height="2" rx="0.7" fill="#082f49"/>` +
    `<rect x="10" y="15.8" width="7.2" height="2" rx="0.7" fill="#082f49"/>` +
    `<circle cx="20.2" cy="13.2" r="1.15" fill="#4ade80" stroke="#052e16" stroke-width="0.45"/>` +
    `<rect x="19.3" y="15.8" width="2" height="2.4" rx="0.5" fill="#fef08a"/>` +
    `<path d="M9.4 11H21.2" stroke="#ffffff" stroke-opacity="0.72" stroke-width="0.9" stroke-linecap="round"/>` +
    // Bottom-right gold hot-swappable server blade
    `<rect x="24.8" y="27.8" width="15.4" height="10.4" rx="2.1" fill="url(#bsk-ops-e-gold)" stroke="#291202" stroke-width="1.2"/>` +
    `<rect x="27" y="30.2" width="7.2" height="2" rx="0.7" fill="#451a03"/>` +
    `<rect x="27" y="33.8" width="7.2" height="2" rx="0.7" fill="#451a03"/>` +
    `<circle cx="37.2" cy="31.2" r="1.15" fill="#38bdf8" stroke="#082f49" stroke-width="0.45"/>` +
    `<rect x="36.3" y="33.8" width="2" height="2.4" rx="0.5" fill="#e0f2fe"/>` +
    `<path d="M26.4 29H38.2" stroke="#fffbeb" stroke-opacity="0.78" stroke-width="0.9" stroke-linecap="round"/>` +
    // Center barrier spark star
    `<path d="M24 20.6L25 23L27.4 24L25 25L24 27.4L23 25L20.6 24L23 23Z" fill="#ffffff"/>`
  ),

  // ops.r - Blue-Green Deploy (#39c2ff) [ULT]: Dual interlocking cyan (BLUE) and emerald (GREEN) deployment halos cradling a radiant phoenix-shield reboot core
  'ops.r': ultCard(
    'ops-r',
    {
      bg0: '#09283c', bg1: '#071724', bg2: '#030a12',
      glow0: '#39c2ff', glow1: '#34d399',
      halo: '#39c2ff', accent: '#39c2ff', accent2: '#34d399',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-ops-r-blue" x1="8" y1="14" x2="29" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/>` +
      `<stop offset="50%" stop-color="#39c2ff"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ops-r-green" x1="19" y1="14" x2="40" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#dcfce7"/>` +
      `<stop offset="50%" stop-color="#34d399"/>` +
      `<stop offset="100%" stop-color="#059669"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ops-r-core" x1="17" y1="14" x2="31" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="35%" stop-color="#fef08a"/>` +
      `<stop offset="72%" stop-color="#38bdf8"/>` +
      `<stop offset="100%" stop-color="#10b981"/>` +
    `</linearGradient>`,
    // Dual interlocking BLUE (cyan) and GREEN (emerald) deployment halos
    `<circle cx="18.2" cy="24.2" r="11.2" stroke="#39c2ff" stroke-opacity="0.34" stroke-width="4.4"/>` +
    `<circle cx="18.2" cy="24.2" r="11.2" stroke="url(#bsk-ops-r-blue)" stroke-width="2.1"/>` +
    `<circle cx="29.8" cy="24.2" r="11.2" stroke="#34d399" stroke-opacity="0.34" stroke-width="4.4"/>` +
    `<circle cx="29.8" cy="24.2" r="11.2" stroke="url(#bsk-ops-r-green)" stroke-width="2.1"/>` +
    // Uplifted radiant phoenix wings fanning from the central shield
    `<path d="M18.6 23.6C13.6 21.8 10.2 17.8 9.2 13.4C12.8 15.2 15.6 17.2 19.2 18.8Z" fill="#7dd3fc" stroke="#082f49" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M29.4 23.6C34.4 21.8 37.8 17.8 38.8 13.4C35.2 15.2 32.4 17.2 28.8 18.8Z" fill="#6ee7b7" stroke="#064e3b" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Drop shadow behind shield core
    `<path d="M25 14.5L32.4 17.8V25.2C32.4 30.8 28.8 35.2 25 37.4C21.2 35.2 17.6 30.8 17.6 25.2V17.8Z" fill="#020810" opacity="0.58"/>` +
    // Radiant phoenix-shield reboot core
    `<path d="M24 13.4L31.6 16.8V24.4C31.6 30 28 34.4 24 36.6C20 34.4 16.4 30 16.4 24.4V16.8Z" fill="url(#bsk-ops-r-core)" stroke="#071a2b" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M24 15.5L29.6 18V24.2C29.6 28.6 27 32.1 24 34C21 32.1 18.4 28.6 18.4 24.2V18Z" fill="#082f49" fill-opacity="0.55"/>` +
    // Glowing golden-white reboot/revive arrow ring inside shield
    `<path d="M21.2 23.8A3.2 3.2 0 1 1 24 27.6" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M19.8 22.8L21.2 24.8L23 23.1" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="24.2" r="1.2" fill="#ffffff"/>` +
    // Crown star
    `<path d="M24 7.8L24.8 9.8L26.8 10.6L24.8 11.4L24 13.4L23.2 11.4L21.2 10.6L23.2 9.8Z" fill="#fef08a"/>`
  ),

  // =========================================================================
  // 4. TESTER (Marksman / bot)
  // =========================================================================

  // tester.q - Unit Test (#ffb347): Amber-gold charged sniper railgun bolt threading through a glowing test-tube lens reticle with piercing velocity rings
  'tester.q': skillCard(
    'tester-q',
    {
      bg0: '#2e1b08', bg1: '#1a0f05', bg2: '#0b0603',
      glow0: '#ffb347', glow1: '#f97316',
      rim0: '#fef3c7', rim1: '#ffb347', rim2: '#c2410c',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-tester-q-bolt" x1="8" y1="38" x2="40" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f97316"/>` +
      `<stop offset="45%" stop-color="#ffb347"/>` +
      `<stop offset="82%" stop-color="#fef9c3"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-tester-q-glass" x1="15" y1="12" x2="31" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.72"/>` +
      `<stop offset="52%" stop-color="#fde68a" stop-opacity="0.34"/>` +
      `<stop offset="100%" stop-color="#f59e0b" stop-opacity="0.58"/>` +
    `</linearGradient>`,
    // Test-tube glass cylinder tilted behind reticle (unit-test lab prop)
    `<g transform="rotate(-38 24 24)">` +
      `<rect x="19.8" y="8.2" width="8.4" height="31.6" rx="4.2" fill="url(#bsk-tester-q-glass)" stroke="#fef3c7" stroke-opacity="0.78" stroke-width="1.15"/>` +
      `<path d="M18.4 9.5H29.6" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>` +
      `<path d="M21.8 14.5H25.2M21.8 19.2H24.6M21.8 28.8H24.6M21.8 33.4H25.4" stroke="#fffbeb" stroke-opacity="0.75" stroke-width="1" stroke-linecap="round"/>` +
    `</g>` +
    // Glowing circular sniper lens reticle
    `<circle cx="24" cy="24" r="11.2" stroke="#ffb347" stroke-opacity="0.38" stroke-width="3"/>` +
    `<circle cx="24" cy="24" r="11.2" stroke="#fef08a" stroke-width="1.3"/>` +
    `<path d="M24 9.6V14.2M24 33.8V38.4M9.6 24H14.2M33.8 24H38.4" stroke="#ffb347" stroke-width="1.45" stroke-linecap="round"/>` +
    // Piercing velocity shockwave rings along the railgun trajectory
    `<ellipse cx="18.2" cy="29.4" rx="2.4" ry="5.6" transform="rotate(-42 18.2 29.4)" stroke="#fdba74" stroke-width="1.25" opacity="0.82"/>` +
    `<ellipse cx="30.6" cy="17.8" rx="2.6" ry="6.4" transform="rotate(-42 30.6 17.8)" stroke="#fef08a" stroke-width="1.45" opacity="0.92"/>` +
    // Supercharged railgun energy bolt threading clean through center
    `<path d="M7.6 39.2L38.8 10.2" stroke="#f97316" stroke-opacity="0.42" stroke-width="7.2" stroke-linecap="round"/>` +
    `<path d="M7.6 39.2L38.8 10.2" stroke="url(#bsk-tester-q-bolt)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<polygon points="40.8,8.4 37.8,16.2 35.4,13.4 32.4,11.2" fill="#ffffff" stroke="#9a3412" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<path d="M11 36L35.4 13.4" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>` +
    // Golden impact sparks
    `<circle cx="34.8" cy="25.6" r="1.2" fill="#fef08a"/>` +
    `<circle cx="14.2" cy="17.2" r="1.1" fill="#fb923c"/>`
  ),

  // tester.w - Scout Drone (#ff9800): Sleek orange-and-gunmetal quad-rotor QA camera drone projecting a bright amber downward spotlight cone revealing a hidden bug silhouette
  'tester.w': skillCard(
    'tester-w',
    {
      bg0: '#2c1906', bg1: '#170e05', bg2: '#090603',
      glow0: '#ff9800', glow1: '#fde047',
      rim0: '#fed7aa', rim1: '#ff9800', rim2: '#9a3412',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-tester-w-cone" x1="24" y1="19" x2="24" y2="42" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.82"/>` +
      `<stop offset="52%" stop-color="#ff9800" stop-opacity="0.42"/>` +
      `<stop offset="100%" stop-color="#ff9800" stop-opacity="0.06"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-tester-w-body" x1="16" y1="10" x2="32" y2="20" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fed7aa"/>` +
      `<stop offset="42%" stop-color="#ff9800"/>` +
      `<stop offset="100%" stop-color="#9a3412"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-tester-w-arm" x1="8" y1="12" x2="40" y2="16" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8"/>` +
      `<stop offset="50%" stop-color="#475569"/>` +
      `<stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>`,
    // Downward volumetric amber spotlight cone
    `<polygon points="21.5,19.4 26.5,19.4 39.2,41.2 8.8,41.2" fill="url(#bsk-tester-w-cone)"/>` +
    `<path d="M16.5 28.5H31.5M13.5 34.5H34.5" stroke="#fef08a" stroke-opacity="0.28" stroke-width="0.85" stroke-dasharray="2.4 2"/>` +
    // Revealed hidden cyber-bug silhouette caught in spotlight + QA target brackets
    `<ellipse cx="24" cy="36.2" rx="7.5" ry="2.2" fill="#451a03" opacity="0.5"/>` +
    `<path d="M18.4 33.4L15.6 31.8M18 35.4H15M18.6 37.2L16.2 38.8M29.6 33.4L32.4 31.8M30 35.4H33M29.4 37.2L31.8 38.8" stroke="#1e0712" stroke-width="1.35" stroke-linecap="round"/>` +
    `<ellipse cx="24" cy="35.2" rx="4.6" ry="3.4" fill="#3b0764" stroke="#11041d" stroke-width="1.1"/>` +
    `<path d="M24 32V38.2" stroke="#f43f5e" stroke-width="0.9"/>` +
    `<circle cx="22.4" cy="33.8" r="0.85" fill="#ff3b8a"/>` +
    `<circle cx="25.6" cy="33.8" r="0.85" fill="#ff3b8a"/>` +
    // Spotted target-lock brackets framing the revealed bug
    `<path d="M15.4 31.2V29.6H17.4M32.6 31.2V29.6H30.6M15.4 38.6V40.2H17.4M32.6 38.6V40.2H30.6" stroke="#fef08a" stroke-width="1.15" stroke-linecap="round"/>` +
    // Drone drop shadow
    `<ellipse cx="24.8" cy="18.2" rx="11" ry="2.4" fill="#090502" opacity="0.45"/>` +
    // Gunmetal quad-rotor arms & spinning translucent rotor blur discs
    `<path d="M9.6 14.2H38.4" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M9.6 14.2H38.4" stroke="url(#bsk-tester-w-arm)" stroke-width="2" stroke-linecap="round"/>` +
    `<ellipse cx="10.4" cy="11.4" rx="5.2" ry="1.4" fill="#e2e8f0" fill-opacity="0.62" stroke="#fed7aa" stroke-width="0.7"/>` +
    `<ellipse cx="37.6" cy="11.4" rx="5.2" ry="1.4" fill="#e2e8f0" fill-opacity="0.62" stroke="#fed7aa" stroke-width="0.7"/>` +
    `<path d="M10.4 11.4V14.2M37.6 11.4V14.2" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>` +
    // Sleek armored orange drone hull & glowing camera gimbal lens
    `<path d="M15.6 14.2C16.2 10.6 19.6 9.2 24 9.2C28.4 9.2 31.8 10.6 32.4 14.2L30.2 18.2H17.8Z" fill="url(#bsk-tester-w-body)" stroke="#1c0d04" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M18.6 11.2H29.4" stroke="#fff7ed" stroke-opacity="0.78" stroke-width="1.1" stroke-linecap="round"/>` +
    `<circle cx="24" cy="18.4" r="3" fill="#0f172a" stroke="#fdba74" stroke-width="1"/>` +
    `<circle cx="24" cy="18.4" r="1.5" fill="#fef08a"/>`
  ),

  // tester.e - Edge Case (#ffffff): Silver-white vaulting acrobatic vector trail leaping cleanly over a red-corner wireframe boundary while tossing a glowing snare grid
  'tester.e': skillCard(
    'tester-e',
    {
      bg0: '#1b2436', bg1: '#0f1420', bg2: '#07090f',
      glow0: '#ffffff', glow1: '#ef4444',
      rim0: '#ffffff', rim1: '#cbd5e1', rim2: '#ef4444',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-tester-e-trail" x1="8" y1="30" x2="40" y2="16" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8" stop-opacity="0.35"/>` +
      `<stop offset="52%" stop-color="#e0f2fe"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-tester-e-wall" x1="21" y1="22" x2="27" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fca5a5"/>` +
      `<stop offset="48%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>`,
    // Red-corner wireframe boundary wall/edge (edge-case viewport border)
    `<path d="M23.5 21.5V39.5M14.5 39.5H33.5" stroke="#ef4444" stroke-opacity="0.32" stroke-width="4.2" stroke-linecap="round"/>` +
    `<rect x="21.6" y="22.2" width="3.8" height="17" rx="1.1" fill="url(#bsk-tester-e-wall)" stroke="#450a0a" stroke-width="1"/>` +
    `<path d="M20.2 21.4H26.8M23.5 21.4V24.6" stroke="#fecaca" stroke-width="1.35" stroke-linecap="round"/>` +
    `<path d="M13 38.8H35" stroke="#ef4444" stroke-width="1.3" stroke-dasharray="2.6 1.8" stroke-linecap="round"/>` +
    // Tossed glowing snare grid trap opening on lower-left ground
    `<g transform="translate(12.2 31.2)">` +
      `<polygon points="0,-4.4 5.8,0 0,4.4 -5.8,0" fill="#38bdf8" fill-opacity="0.22" stroke="#bae6fd" stroke-width="1.1"/>` +
      `<path d="M-3,-2.2L3,2.2M3,-2.2L-3,2.2" stroke="#e0f2fe" stroke-width="0.85"/>` +
      `<circle cx="0" cy="-4.4" r="1.05" fill="#ffffff"/>` +
      `<circle cx="5.8" cy="0" r="1.05" fill="#7dd3fc"/>` +
      `<circle cx="0" cy="4.4" r="1.05" fill="#7dd3fc"/>` +
      `<circle cx="-5.8" cy="0" r="1.05" fill="#ffffff"/>` +
    `</g>` +
    // Silver-white vaulting parabolic acrobatic vector trail leaping cleanly over the red boundary
    `<path d="M8.5 23.8C13.6 10.6 29.8 8.2 37.8 18.6" stroke="#bae6fd" stroke-opacity="0.38" stroke-width="7.2" stroke-linecap="round"/>` +
    `<path d="M8.5 23.8C13.6 10.6 29.8 8.2 37.8 18.6" stroke="url(#bsk-tester-e-trail)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M10.8 25.4C15.4 14.8 28.2 12.6 34.4 19.6" stroke="#ffffff" stroke-opacity="0.6" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="3.2 2.2"/>` +
    // Sharp white landing chevron arrowhead + toss line
    `<path d="M32.4 18.8L39.4 20.6L38.4 13.4" stroke="#0f172a" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M32.4 18.8L39.4 20.6L38.4 13.4" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M21 15.8L14.4 25.6" stroke="#7dd3fc" stroke-opacity="0.72" stroke-width="1.15" stroke-dasharray="2 1.8" stroke-linecap="round"/>` +
    // Apex specular gleam
    `<path d="M23.5 8.2L24.2 10L26 10.7L24.2 11.4L23.5 13.2L22.8 11.4L21 10.7L22.8 10Z" fill="#ffffff"/>`
  ),

  // tester.r - Regression Barrage (#ff5e5e) [ULT]: Crimson orbital QA sniper crosshair locked on a red bug-ticket target with a blazing high-caliber ruby laser streak across a mini map grid
  'tester.r': ultCard(
    'tester-r',
    {
      bg0: '#330b12', bg1: '#1b060b', bg2: '#0b0305',
      glow0: '#ff5e5e', glow1: '#fbbf24',
      halo: '#ff5e5e', accent: '#ff5e5e', accent2: '#ef4444',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-tester-r-beam" x1="8" y1="39" x2="40" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ef4444"/>` +
      `<stop offset="46%" stop-color="#ff5e5e"/>` +
      `<stop offset="78%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-tester-r-bug" x1="20" y1="18" x2="28" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fda4af"/>` +
      `<stop offset="45%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>`,
    // Mini-map tactical grid & lane diagonals
    `<path d="M8 16H40M8 24H40M8 32H40M16 8V40M24 8V40M32 8V40" stroke="#ff5e5e" stroke-opacity="0.18" stroke-width="0.75"/>` +
    `<path d="M10 38L38 10" stroke="#fbbf24" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="2.5 2.5"/>` +
    // Outer orbital crimson-gold sniper crosshair ring
    `<circle cx="24" cy="24" r="14.2" stroke="#ff5e5e" stroke-opacity="0.34" stroke-width="3.2"/>` +
    `<circle cx="24" cy="24" r="13.8" stroke="#ff5e5e" stroke-width="1.5" stroke-dasharray="14 6"/>` +
    `<circle cx="24" cy="24" r="9.4" stroke="#fef08a" stroke-opacity="0.78" stroke-width="1.05"/>` +
    `<path d="M24 7.6V13.4M24 34.6V40.4M7.6 24H13.4M34.6 24H40.4" stroke="#fef08a" stroke-width="1.55" stroke-linecap="round"/>` +
    // Target red QA bug-ticket beetle silhouette dead center
    `<path d="M18.6 21.6L16.2 20M18.2 24H15.6M18.8 26.6L16.6 28.4M29.4 21.6L31.8 20M29.8 24H32.4M29.2 26.6L31.4 28.4" stroke="#fecaca" stroke-width="1.25" stroke-linecap="round"/>` +
    `<ellipse cx="24" cy="24.2" rx="4.9" ry="5.6" fill="url(#bsk-tester-r-bug)" stroke="#450a0a" stroke-width="1.2"/>` +
    `<path d="M24 19.6V29.4M20.2 22.6H27.8" stroke="#450a0a" stroke-width="1.1"/>` +
    `<circle cx="22.4" cy="21" r="0.85" fill="#fef08a"/>` +
    `<circle cx="25.6" cy="21" r="0.85" fill="#fef08a"/>` +
    // Blazing high-caliber ruby orbital laser streak slicing through target
    `<path d="M8.8 39.2L39.2 8.8" stroke="#ef4444" stroke-opacity="0.45" stroke-width="7.8" stroke-linecap="round"/>` +
    `<path d="M8.8 39.2L39.2 8.8" stroke="url(#bsk-tester-r-beam)" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M10.5 37.5L37.5 10.5" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round"/>` +
    // Impact flare burst at dead center
    `<path d="M24 17.5L25.4 22.6L30.5 24L25.4 25.4L24 30.5L22.6 25.4L17.5 24L22.6 22.6Z" fill="#ffffff" fill-opacity="0.92"/>`
  ),

  // =========================================================================
  // 5. ZERO (Assassin / jungle)
  // =========================================================================

  // zero.q - Fork Process (#b084ff): Hooded violet-obsidian cyber ninja splitting into a glowing purple wireframe shadow clone along a forked process-tree branch
  'zero.q': skillCard(
    'zero-q',
    {
      bg0: '#211042', bg1: '#120826', bg2: '#070312',
      glow0: '#b084ff', glow1: '#7c3aed',
      rim0: '#e9d5ff', rim1: '#b084ff', rim2: '#5b21b6',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-zero-q-hood" x1="8" y1="10" x2="21" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#c084fc"/>` +
      `<stop offset="42%" stop-color="#4c1d95"/>` +
      `<stop offset="100%" stop-color="#0f0722"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-zero-q-branch" x1="24" y1="40" x2="24" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8"/>` +
      `<stop offset="55%" stop-color="#b084ff"/>` +
      `<stop offset="100%" stop-color="#f0abfc"/>` +
    `</linearGradient>`,
    // Forked process-tree branch at base (fork())
    `<path d="M24 40.5V34.2M24 34.2L15 29.8M24 34.2L33 29.8" stroke="#b084ff" stroke-opacity="0.38" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 40.5V34.2L15 29.8" stroke="url(#bsk-zero-q-branch)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 34.2L33 29.8" stroke="#e9d5ff" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="2.4 1.6"/>` +
    `<circle cx="24" cy="34.2" r="2.3" fill="#fef08a" stroke="#3b0764" stroke-width="0.9"/>` +
    `<circle cx="24" cy="40.4" r="1.6" fill="#38bdf8"/>` +
    // Drop shadow behind solid ninja
    `<path d="M16.2 10.6C12 10.6 9.4 14.2 9.4 18.8L11.2 28.4H21.2L23 18.8C23 14.2 20.4 10.6 16.2 10.6Z" fill="#04020c" opacity="0.58"/>` +
    // Left figure: solid hooded violet-obsidian cyber ninja
    `<path d="M15 9.6C10.8 9.6 8.2 13.4 8.2 18.2L10 28.2H20L21.8 18.2C21.8 13.4 19.2 9.6 15 9.6Z" fill="url(#bsk-zero-q-hood)" stroke="#090418" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M10.4 17.6C11.6 13.4 13.2 11.4 15 11.2C16.8 11.4 18.4 13.4 19.6 17.6" stroke="#d8b4fe" stroke-opacity="0.65" stroke-width="0.95" stroke-linecap="round"/>` +
    `<path d="M11 19L15 20.4L19 19L18.2 23.2H11.8Z" fill="#090418"/>` +
    `<path d="M12.2 20.2L14.2 20.8M17.8 20.2L15.8 20.8" stroke="#38bdf8" stroke-width="1.45" stroke-linecap="round"/>` +
    `<path d="M10.2 25.4H19.8" stroke="#a855f7" stroke-width="1.4" stroke-linecap="round"/>` +
    // Right figure: glowing purple wireframe shadow clone splitting out
    `<path d="M33 9.6C28.8 9.6 26.2 13.4 26.2 18.2L28 28.2H38L39.8 18.2C39.8 13.4 37.2 9.6 33 9.6Z" fill="#b084ff" fill-opacity="0.22" stroke="#e9d5ff" stroke-width="1.35" stroke-dasharray="3.2 1.7" stroke-linejoin="round"/>` +
    `<path d="M27.6 16.4H38.4M27.8 22.8H38.2M33 10.6V27.4" stroke="#c084fc" stroke-opacity="0.45" stroke-width="0.85"/>` +
    `<path d="M30.2 20.2L32.2 20.8M35.8 20.2L33.8 20.8" stroke="#f0abfc" stroke-width="1.5" stroke-linecap="round"/>` +
    // Split energy arc connecting original to clone
    `<path d="M21.4 17.5C23 16 25 16 26.6 17.5" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>` +
    `<circle cx="24" cy="14.2" r="1.15" fill="#f0abfc"/>`
  ),

  // zero.w - Context Switch (#8a6cff): Translucent indigo smoke-ring swap between two phantom silhouettes with razor-sharp violet double-chevron blink trails
  'zero.w': skillCard(
    'zero-w',
    {
      bg0: '#191142', bg1: '#0e0927', bg2: '#050412',
      glow0: '#8a6cff', glow1: '#38bdf8',
      rim0: '#ddd6fe', rim1: '#8a6cff', rim2: '#4338ca',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-zero-w-blink" x1="12" y1="30" x2="36" y2="16" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6366f1"/>` +
      `<stop offset="52%" stop-color="#c4b5fd"/>` +
      `<stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-zero-w-fig" x1="28" y1="10" x2="40" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e9d5ff"/>` +
      `<stop offset="48%" stop-color="#8a6cff"/>` +
      `<stop offset="100%" stop-color="#312e81"/>` +
    `</linearGradient>`,
    // Swirling indigo stealth smoke rings around both swap anchor points
    `<ellipse cx="14.2" cy="34.2" rx="8.6" ry="3.6" fill="#6366f1" fill-opacity="0.20" stroke="#8a6cff" stroke-opacity="0.62" stroke-width="1.25" stroke-dasharray="4 2"/>` +
    `<ellipse cx="33.8" cy="25.6" rx="8.6" ry="3.6" fill="#38bdf8" fill-opacity="0.16" stroke="#a5b4fc" stroke-opacity="0.65" stroke-width="1.25"/>` +
    // Lower-left fading phantom silhouette (departing stealth ghost)
    `<g opacity="0.48">` +
      `<path d="M14.2 19.6C11.4 19.6 9.6 22.2 9.8 25.4L10.8 33.6H17.6L18.6 25.4C18.8 22.2 17 19.6 14.2 19.6Z" fill="#6366f1" stroke="#c4b5fd" stroke-width="1.15" stroke-dasharray="2.6 1.5"/>` +
      `<path d="M12.2 26.2L13.6 26.6M16.2 26.2L14.8 26.6" stroke="#e0e7ff" stroke-width="1.2" stroke-linecap="round"/>` +
    `</g>` +
    // Upper-right energized materializing phantom silhouette
    `<path d="M34.8 11.4C31.8 11.4 29.8 14 30 17.4L31.2 26H38.4L39.6 17.4C39.8 14 37.8 11.4 34.8 11.4Z" fill="#050312" opacity="0.52"/>` +
    `<path d="M33.8 10.4C30.8 10.4 28.8 13 29 16.4L30.2 25H37.4L38.6 16.4C38.8 13 36.8 10.4 33.8 10.4Z" fill="url(#bsk-zero-w-fig)" stroke="#0e0628" stroke-width="1.2"/>` +
    `<path d="M31.6 17.2L33.2 17.7M36 17.2L34.4 17.7" stroke="#38bdf8" stroke-width="1.45" stroke-linecap="round"/>` +
    // Razor-sharp violet & cyan opposing double-chevron blink trails
    `<path d="M16.2 24.4L27.8 17.2" stroke="#8a6cff" stroke-opacity="0.42" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M16.2 24.4L27.8 17.2" stroke="url(#bsk-zero-w-blink)" stroke-width="1.9" stroke-linecap="round"/>` +
    `<path d="M19.8 18.4L24.2 19.4L22.6 23.6M23.8 16L28.2 17L26.6 21.2" stroke="#ffffff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M31.8 29.6L20.4 35.6" stroke="#6366f1" stroke-opacity="0.72" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M27.6 35.2L23.4 34.1L25.1 30.1M23.8 37.2L19.6 36.1L21.3 32.1" stroke="#c4b5fd" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Blink vanish sparks
    `<path d="M22.4 11.4L23.1 13L24.7 13.7L23.1 14.4L22.4 16L21.7 14.4L20.1 13.7L21.7 13Z" fill="#38bdf8"/>`
  ),

  // zero.e - Brute Force (#d0a0ff): Twin spinning neon-lavender karambit blades carving a circular slash vortex through cracked password-hash lock glyphs
  'zero.e': skillCard(
    'zero-e',
    {
      bg0: '#281147', bg1: '#150829', bg2: '#080313',
      glow0: '#d0a0ff', glow1: '#e879f9',
      rim0: '#f3e8ff', rim1: '#d0a0ff', rim2: '#7e22ce',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-zero-e-blade" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="35%" stop-color="#e9d5ff"/>` +
      `<stop offset="72%" stop-color="#9333ea"/>` +
      `<stop offset="100%" stop-color="#1e1b4b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-zero-e-slash" x1="8" y1="24" x2="40" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a855f7" stop-opacity="0.18"/>` +
      `<stop offset="50%" stop-color="#f5d0fe"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Circular spinning slash vortex arcs
    `<path d="M12.2 13.2A15.8 15.8 0 0 1 38.6 19.6" stroke="#d0a0ff" stroke-opacity="0.38" stroke-width="5.8" stroke-linecap="round"/>` +
    `<path d="M12.2 13.2A15.8 15.8 0 0 1 38.6 19.6" stroke="url(#bsk-zero-e-slash)" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M35.8 34.8A15.8 15.8 0 0 1 9.4 28.4" stroke="#e879f9" stroke-opacity="0.38" stroke-width="5.8" stroke-linecap="round"/>` +
    `<path d="M35.8 34.8A15.8 15.8 0 0 1 9.4 28.4" stroke="url(#bsk-zero-e-slash)" stroke-width="2.4" stroke-linecap="round"/>` +
    // Center cracked password-hash armor lock block
    `<rect x="17.2" y="18.2" width="13.6" height="11.6" rx="2.2" fill="#1e1b4b" stroke="#0b051c" stroke-width="1.2"/>` +
    // Vector "#" hash glyph splitting apart under diagonal fracture
    `<path d="M21.4 21.2L20.6 26.8M26.6 21.2L25.8 26.8M19.4 22.8H28M19 25.2H27.6" stroke="#c084fc" stroke-opacity="0.82" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M16.2 31.2L23.2 24.4L25.4 23.8L31.8 16.8" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M16.2 31.2L31.8 16.8" stroke="#f0abfc" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round"/>` +
    // Top-left spinning curved karambit blade + iconic finger-ring pommel
    `<circle cx="11.4" cy="18.2" r="2.7" fill="#1e1b4b" stroke="#e9d5ff" stroke-width="1.45"/>` +
    `<path d="M12.2 15.6C14.8 10.4 21.6 8.2 28.6 10.2C23.8 11.4 19.6 13.6 16.6 17.6Z" fill="url(#bsk-zero-e-blade)" stroke="#0d0520" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M15.4 13.4C18.6 10.8 22.4 9.8 26.2 10.2" stroke="#ffffff" stroke-width="1" stroke-linecap="round"/>` +
    // Bottom-right opposing spinning curved karambit blade + finger-ring pommel
    `<circle cx="36.6" cy="29.8" r="2.7" fill="#1e1b4b" stroke="#e9d5ff" stroke-width="1.45"/>` +
    `<path d="M35.8 32.4C33.2 37.6 26.4 39.8 19.4 37.8C24.2 36.6 28.4 34.4 31.4 30.4Z" fill="url(#bsk-zero-e-blade)" stroke="#0d0520" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M32.6 34.6C29.4 37.2 25.6 38.2 21.8 37.8" stroke="#ffffff" stroke-width="1" stroke-linecap="round"/>` +
    // Slash sparks
    `<path d="M37.4 11.4L38.1 13.2L39.9 13.9L38.1 14.6L37.4 16.4L36.7 14.6L34.9 13.9L36.7 13.2Z" fill="#ffffff"/>` +
    `<circle cx="10.8" cy="35.6" r="1.2" fill="#f0abfc"/>`
  ),

  // zero.r - Zero-Day (#ff3b8a) [ULT]: Blazing hot-magenta cyber skull-and-dagger plunging through a fractured root-access firewall core with crimson execution sparks
  'zero.r': ultCard(
    'zero-r',
    {
      bg0: '#360922', bg1: '#1d0514', bg2: '#0b0209',
      glow0: '#ff3b8a', glow1: '#f43f5e',
      halo: '#ff3b8a', accent: '#ff3b8a', accent2: '#f43f5e',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-zero-r-blade" x1="24" y1="21" x2="24" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="35%" stop-color="#ff3b8a"/>` +
      `<stop offset="78%" stop-color="#be123c"/>` +
      `<stop offset="100%" stop-color="#4c0519"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-zero-r-skull" x1="18" y1="8" x2="30" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fce7f3"/>` +
      `<stop offset="48%" stop-color="#ff3b8a"/>` +
      `<stop offset="100%" stop-color="#831843"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-zero-r-fw" x1="10" y1="27" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb923c"/>` +
      `<stop offset="52%" stop-color="#e11d48"/>` +
      `<stop offset="100%" stop-color="#450a0a"/>` +
    `</linearGradient>`,
    // Fractured hexagonal root-access firewall core splitting left & right
    `<polygon points="10.2,30.2 19.6,26.8 21.8,37.8 12.6,37.2" fill="url(#bsk-zero-r-fw)" stroke="#2a040e" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="37.8,30.2 28.4,26.8 26.2,37.8 35.4,37.2" fill="url(#bsk-zero-r-fw)" stroke="#2a040e" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M13.5 31.8L18.2 30.2M34.5 31.8L29.8 30.2" stroke="#fef08a" stroke-opacity="0.72" stroke-width="1" stroke-linecap="round"/>` +
    // Impact shockwave cracks & execution flash
    `<path d="M11 26.2L24 31.8L37 26.2" stroke="#ff3b8a" stroke-opacity="0.45" stroke-width="3.6" stroke-linecap="round"/>` +
    // Plunging blazing cyber execution dagger blade
    `<path d="M24 41.2L19.4 23.6H28.6Z" fill="#ff3b8a" fill-opacity="0.35"/>` +
    `<polygon points="24,40.8 20.2,22.8 27.8,22.8" fill="url(#bsk-zero-r-blade)" stroke="#2a0414" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M24 23.4V38.6" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round"/>` +
    // Angular crossguard
    `<path d="M14.8 21.4L24 23.8L33.2 21.4L30.8 24.4L24 25.4L17.2 24.4Z" fill="#fef08a" stroke="#4c0519" stroke-width="1.05" stroke-linejoin="round"/>` +
    // Cyber skull pommel crown
    `<path d="M18.4 14.8C18.4 10.6 20.8 8.6 24 8.6C27.2 8.6 29.6 10.6 29.6 14.8L28.2 19.6L26.2 21.2H21.8L19.8 19.6Z" fill="url(#bsk-zero-r-skull)" stroke="#2a0414" stroke-width="1.2" stroke-linejoin="round"/>` +
    // Fierce glowing eyes & cyber-jaw vents
    `<polygon points="20.4,14.8 23.1,15.6 21.2,17.1" fill="#fef08a"/>` +
    `<polygon points="27.6,14.8 24.9,15.6 26.8,17.1" fill="#fef08a"/>` +
    `<path d="M22.2 19.2V21M24 19V21M25.8 19.2V21" stroke="#2a0414" stroke-width="1" stroke-linecap="round"/>` +
    // Crimson-gold execution sparks
    `<path d="M11.6 17.4L14.8 20.6M36.4 17.4L33.2 20.6" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M13 38.6L15.6 35.8M35 38.6L32.4 35.8" stroke="#fda4af" stroke-width="1.35" stroke-linecap="round"/>`
  ),

  // =========================================================================
  // 6. MODEL (Controller / mid)
  // =========================================================================

  // model.q - Gradient Descent (#00d4aa): Luminous teal 3D loss-curve topographic bowl with glowing cyan data orbs spiraling downward into an exploding local-minimum core
  'model.q': skillCard(
    'model-q',
    {
      bg0: '#072a28', bg1: '#051718', bg2: '#020a0b',
      glow0: '#00d4aa', glow1: '#22d3ee',
      rim0: '#99f6e4', rim1: '#00d4aa', rim2: '#0f766e',
      cx: 24, cy: 27,
    },
    `<linearGradient id="bsk-model-q-bowl" x1="24" y1="11" x2="24" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee" stop-opacity="0.12"/>` +
      `<stop offset="65%" stop-color="#00d4aa" stop-opacity="0.34"/>` +
      `<stop offset="100%" stop-color="#042f2e" stop-opacity="0.88"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-model-q-core" cx="50%" cy="50%" r="54%">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="40%" stop-color="#5eead4"/>` +
      `<stop offset="100%" stop-color="#00d4aa" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Sculpted 3D topographic loss-curve bowl silhouette + contour rings
    `<path d="M7.5 14.5C9.5 31.2 15.8 38.4 24 38.4C32.2 38.4 38.5 31.2 40.5 14.5Z" fill="url(#bsk-model-q-bowl)"/>` +
    `<ellipse cx="24" cy="14.5" rx="16.4" ry="4.4" stroke="#5eead4" stroke-opacity="0.72" stroke-width="1.25"/>` +
    `<ellipse cx="24" cy="21.4" rx="12.6" ry="3.5" stroke="#00d4aa" stroke-opacity="0.62" stroke-width="1.1"/>` +
    `<ellipse cx="24" cy="27.8" rx="8.8" ry="2.6" stroke="#22d3ee" stroke-opacity="0.72" stroke-width="1.05"/>` +
    `<path d="M13.5 17.6C15.2 27.6 19.2 33.8 24 36.2M34.5 17.6C32.8 27.6 28.8 33.8 24 36.2" stroke="#99f6e4" stroke-opacity="0.36" stroke-width="0.9"/>` +
    // Spiraling descent gradient path
    `<path d="M11.6 13.8C16.8 18.2 32.2 17.6 31.2 22.8C30.4 27 17.4 26.2 18.6 30.2C19.4 32.8 22.2 33.8 24 34.4" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="3 1.8"/>` +
    // Exploding local-minimum core at bottom of valley
    `<circle cx="24" cy="34.2" r="7.4" fill="url(#bsk-model-q-core)"/>` +
    `<path d="M24 27.4L25.4 32.6L30.4 34.2L25.4 35.8L24 40.6L22.6 35.8L17.6 34.2L22.6 32.6Z" fill="#ffffff"/>` +
    `<circle cx="24" cy="34.2" r="2.2" fill="#ccfbf1"/>` +
    // Three glowing cyan data orbs accelerating downward along the spiral
    `<circle cx="11.8" cy="14" r="3" fill="#22d3ee" stroke="#042f2e" stroke-width="1"/>` +
    `<circle cx="10.9" cy="13.1" r="1" fill="#ffffff"/>` +
    `<circle cx="31.2" cy="22.4" r="2.6" fill="#5eead4" stroke="#042f2e" stroke-width="0.95"/>` +
    `<circle cx="30.4" cy="21.6" r="0.85" fill="#ffffff"/>` +
    `<circle cx="18.8" cy="29.8" r="2.1" fill="#fef08a" stroke="#042f2e" stroke-width="0.85"/>`
  ),

  // model.w - Overfit (#6cffd6): Three orbiting mint-cyan geometric spline shield plates tightly fitted around a glowing central data crystal
  'model.w': skillCard(
    'model-w',
    {
      bg0: '#082c26', bg1: '#051817', bg2: '#020b0b',
      glow0: '#6cffd6', glow1: '#00d4aa',
      rim0: '#ccfbf1', rim1: '#6cffd6', rim2: '#0d9488',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-model-w-crys" x1="18" y1="14" x2="30" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="35%" stop-color="#99f6e4"/>` +
      `<stop offset="72%" stop-color="#00d4aa"/>` +
      `<stop offset="100%" stop-color="#0f766e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-model-w-plate" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/>` +
      `<stop offset="45%" stop-color="#6cffd6"/>` +
      `<stop offset="100%" stop-color="#0f766e"/>` +
    `</linearGradient>`,
    // Tight spline control orbit ring + data-fit tangent vertices
    `<circle cx="24" cy="24" r="14.2" stroke="#6cffd6" stroke-opacity="0.34" stroke-width="1" stroke-dasharray="2.5 2"/>` +
    // Drop shadow behind central crystal
    `<polygon points="25,15.5 31.2,24.8 25,34.4 18.8,24.8" fill="#020909" opacity="0.58"/>` +
    // Three orbiting tightly-fitted geometric spline shield plates (top, bottom-left, bottom-right)
    `<path d="M13.6 14.6C16.8 10 20.6 8.4 24 8.4C27.4 8.4 31.2 10 34.4 14.6L30.8 16.8C28.6 13.8 26.4 12.6 24 12.6C21.6 12.6 19.4 13.8 17.2 16.8Z" fill="url(#bsk-model-w-plate)" stroke="#042f2e" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M10.4 19.6C8.6 24.4 9.6 30.8 13.8 35.4C15.8 37.4 18.2 38.6 21 39.2L21.4 34.8C18.2 34.2 15.8 32 14.4 28.8C13.4 26.4 13.4 23.6 14.4 21.4Z" fill="url(#bsk-model-w-plate)" stroke="#042f2e" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M37.6 19.6C39.4 24.4 38.4 30.8 34.2 35.4C32.2 37.4 29.8 38.6 27 39.2L26.6 34.8C29.8 34.2 32.2 32 33.6 28.8C34.6 26.4 34.6 23.6 33.6 21.4Z" fill="url(#bsk-model-w-plate)" stroke="#042f2e" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Glowing spline control vertex nodes
    `<circle cx="24" cy="10.4" r="1.4" fill="#ffffff" stroke="#0f766e" stroke-width="0.6"/>` +
    `<circle cx="12.2" cy="30.6" r="1.4" fill="#ffffff" stroke="#0f766e" stroke-width="0.6"/>` +
    `<circle cx="35.8" cy="30.6" r="1.4" fill="#ffffff" stroke="#0f766e" stroke-width="0.6"/>` +
    // Central multifaceted glowing data crystal
    `<polygon points="24,14.6 30.4,24 24,33.4 17.6,24" fill="url(#bsk-model-w-crys)" stroke="#042f2e" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<polygon points="24,14.6 27.2,24 24,33.4 20.8,24" fill="#ffffff" fill-opacity="0.34"/>` +
    `<path d="M18.6 24H29.4M24 15.8V32.2" stroke="#ecfeff" stroke-opacity="0.72" stroke-width="0.9"/>` +
    `<circle cx="24" cy="24" r="2.1" fill="#ffffff"/>`
  ),

  // model.e - Random Forest (#2ecc71): Row of glowing emerald decision-tree nodes and branching cyber-pine canopies forming an impassable verdant root wall
  'model.e': skillCard(
    'model-e',
    {
      bg0: '#0a2b18', bg1: '#06180e', bg2: '#030b06',
      glow0: '#2ecc71', glow1: '#6cffd6',
      rim0: '#bbf7d0', rim1: '#2ecc71', rim2: '#15803d',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-model-e-pine" x1="24" y1="8" x2="24" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#86efac"/>` +
      `<stop offset="48%" stop-color="#2ecc71"/>` +
      `<stop offset="100%" stop-color="#14532d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-model-e-side" x1="12" y1="14" x2="12" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6ee7b7"/>` +
      `<stop offset="55%" stop-color="#16a34a"/>` +
      `<stop offset="100%" stop-color="#052e16"/>` +
    `</linearGradient>`,
    // Impassable verdant cyber-root barrier across the floor
    `<path d="M7.5 38.2C11.5 35.4 15.8 35.8 19.6 38.4C22.4 35.4 25.6 35.4 28.4 38.4C32.2 35.8 36.5 35.4 40.5 38.2" stroke="#042010" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M7.5 38.2C11.5 35.4 15.8 35.8 19.6 38.4C22.4 35.4 25.6 35.4 28.4 38.4C32.2 35.8 36.5 35.4 40.5 38.2" stroke="#2ecc71" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M10.5 40.2C16.5 37.8 31.5 37.8 37.5 40.2" stroke="#6cffd6" stroke-opacity="0.72" stroke-width="1.2" stroke-linecap="round"/>` +
    // Left flanking cyber-pine canopy + trunk
    `<rect x="11.2" y="31.5" width="2.8" height="5.5" fill="#14532d" stroke="#031509" stroke-width="0.8"/>` +
    `<polygon points="12.6,15 18.6,25.2 15.4,25.2 19.4,32.5 5.8,32.5 9.8,25.2 6.6,25.2" fill="url(#bsk-model-e-side)" stroke="#031509" stroke-width="1.1" stroke-linejoin="round"/>` +
    // Right flanking cyber-pine canopy + trunk
    `<rect x="34" y="31.5" width="2.8" height="5.5" fill="#14532d" stroke="#031509" stroke-width="0.8"/>` +
    `<polygon points="35.4,15 41.4,25.2 38.2,25.2 42.2,32.5 28.6,32.5 32.6,25.2 29.4,25.2" fill="url(#bsk-model-e-side)" stroke="#031509" stroke-width="1.1" stroke-linejoin="round"/>` +
    // Center hero cyber-pine decision-tree canopy + trunk
    `<rect x="22.3" y="31.5" width="3.4" height="6.4" fill="#166534" stroke="#031509" stroke-width="0.9"/>` +
    `<polygon points="24,8.6 31.4,20.2 27.6,20.2 33.4,32.8 14.6,32.8 20.4,20.2 16.6,20.2" fill="url(#bsk-model-e-pine)" stroke="#031509" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Glowing binary decision-tree split edges overlaid on the forest wall
    `<path d="M24 12.6L19.8 20.6M24 12.6L28.2 20.6M19.8 20.6L17.4 28.4M19.8 20.6L22.6 28.4M28.2 20.6L25.4 28.4M28.2 20.6L30.6 28.4" stroke="#dcfce7" stroke-width="1.1" stroke-linecap="round"/>` +
    // Luminous decision-tree split nodes
    `<circle cx="24" cy="12.6" r="1.9" fill="#fef08a" stroke="#052e16" stroke-width="0.7"/>` +
    `<circle cx="19.8" cy="20.6" r="1.65" fill="#ecfdf5" stroke="#052e16" stroke-width="0.65"/>` +
    `<circle cx="28.2" cy="20.6" r="1.65" fill="#ecfdf5" stroke="#052e16" stroke-width="0.65"/>` +
    `<circle cx="12.6" cy="19.8" r="1.4" fill="#6cffd6" stroke="#052e16" stroke-width="0.6"/>` +
    `<circle cx="35.4" cy="19.8" r="1.4" fill="#6cffd6" stroke="#052e16" stroke-width="0.6"/>` +
    `<circle cx="17.4" cy="28.4" r="1.25" fill="#bbf7d0"/>` +
    `<circle cx="22.6" cy="28.4" r="1.25" fill="#bbf7d0"/>` +
    `<circle cx="25.4" cy="28.4" r="1.25" fill="#bbf7d0"/>` +
    `<circle cx="30.6" cy="28.4" r="1.25" fill="#bbf7d0"/>`
  ),

  // model.r - Big Data (#00ffcc) [ULT]: Swirling hyper-cyan cosmic data singularity vortex pulling glowing matrix nodes, scatter dots, and chart fragments inward
  'model.r': ultCard(
    'model-r',
    {
      bg0: '#062c2e', bg1: '#04161b', bg2: '#02090d',
      glow0: '#00ffcc', glow1: '#38bdf8',
      halo: '#00ffcc', accent: '#00ffcc', accent2: '#22d3ee',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsk-model-r-well" cx="50%" cy="50%" r="54%">` +
      `<stop offset="0%" stop-color="#020617"/>` +
      `<stop offset="46%" stop-color="#082f49"/>` +
      `<stop offset="76%" stop-color="#00ffcc"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-model-r-arm1" x1="10" y1="12" x2="28" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.22"/>` +
      `<stop offset="55%" stop-color="#00ffcc"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-model-r-arm2" x1="38" y1="36" x2="20" y2="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.25"/>` +
      `<stop offset="55%" stop-color="#00ffcc"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Swirling cosmic data singularity vortex arms (4 spiraling streams pulling inward)
    `<path d="M10.4 16.4C14.8 9.2 26.8 9.4 29.8 18.2C31.2 22.4 27.6 25.4 24.4 24.4" stroke="#00ffcc" stroke-opacity="0.34" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M10.4 16.4C14.8 9.2 26.8 9.4 29.8 18.2C31.2 22.4 27.6 25.4 24.4 24.4" stroke="url(#bsk-model-r-arm1)" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M37.6 31.6C33.2 38.8 21.2 38.6 18.2 29.8C16.8 25.6 20.4 22.6 23.6 23.6" stroke="#00ffcc" stroke-opacity="0.34" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M37.6 31.6C33.2 38.8 21.2 38.6 18.2 29.8C16.8 25.6 20.4 22.6 23.6 23.6" stroke="url(#bsk-model-r-arm2)" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M33.2 10.6C39.6 16.2 38.6 27.2 29.4 29.6" stroke="#38bdf8" stroke-opacity="0.72" stroke-width="1.55" stroke-linecap="round" stroke-dasharray="3.2 2"/>` +
    `<path d="M14.8 37.4C8.4 31.8 9.4 20.8 18.6 18.4" stroke="#5eead4" stroke-opacity="0.72" stroke-width="1.55" stroke-linecap="round" stroke-dasharray="3.2 2"/>` +
    // Chart fragment & matrix node artifacts pulled inward
    `<g transform="rotate(-18 12.6 29.4)">` +
      `<rect x="10.2" y="29.4" width="1.9" height="4.2" rx="0.4" fill="#fef08a"/>` +
      `<rect x="12.8" y="27.6" width="1.9" height="6" rx="0.4" fill="#00ffcc"/>` +
      `<rect x="15.4" y="26.2" width="1.9" height="7.4" rx="0.4" fill="#38bdf8"/>` +
    `</g>` +
    `<path d="M33.4 14.4L37.4 17.6M33.4 14.4L30.8 18.6" stroke="#99f6e4" stroke-width="0.95"/>` +
    `<circle cx="33.4" cy="14.4" r="1.75" fill="#fef08a" stroke="#042f2e" stroke-width="0.6"/>` +
    `<circle cx="37.4" cy="17.6" r="1.45" fill="#00ffcc"/>` +
    `<circle cx="13.6" cy="12.4" r="1.5" fill="#38bdf8"/>` +
    `<circle cx="35.6" cy="34.8" r="1.5" fill="#fef08a"/>` +
    `<circle cx="29.2" cy="36.2" r="1.15" fill="#a7f3d0"/>` +
    `<circle cx="18.6" cy="11.2" r="1.15" fill="#ffffff"/>` +
    // Central event-horizon singularity & hyper-cyan accretion ring
    `<circle cx="24" cy="24" r="6.8" stroke="#00ffcc" stroke-opacity="0.45" stroke-width="3.2"/>` +
    `<circle cx="24" cy="24" r="5.6" fill="url(#bsk-model-r-well)" stroke="#ffffff" stroke-width="1.15"/>` +
    `<circle cx="24" cy="24" r="3" fill="#020617"/>` +
    `<circle cx="22.7" cy="22.7" r="1.05" fill="#ffffff"/>`
  ),
};

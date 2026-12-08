// src/three/hud/skill-icons-b3.js — Painted full-color MOBA champion skill emblem SVGs (Batch 3: 24 skills).
// Champions: sprint, cache, hr, lint, barista, oncall (Q/W/E standard frames, R ornate ultimate frames).
// Coordinate space 48x48, unique bsk-<champ>-<slot>-* gradient IDs, no SVG filter elements, zero raw Unicode emojis.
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
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.56"/>` +
    `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.24"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${rim0}"/>` +
    `<stop offset="50%" stop-color="${rim1}"/>` +
    `<stop offset="100%" stop-color="${rim2}"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-bevel" x1="3" y1="3" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.30"/>` +
    `<stop offset="45%" stop-color="#ffffff" stop-opacity="0.06"/>` +
    `<stop offset="100%" stop-color="#000000" stop-opacity="0.28"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsk-${key}-bg)" stroke="url(#bsk-${key}-rim)" stroke-width="1.5"/>` +
    `<rect x="2.4" y="2.4" width="43.2" height="43.2" rx="7.2" fill="url(#bsk-${key}-glow)"/>` +
    `<rect x="3" y="3" width="42" height="42" rx="6.5" stroke="url(#bsk-${key}-bevel)" stroke-width="0.9"/>` +
    `<path d="M9.5 3.1H38.5" stroke="#ffffff" stroke-opacity="0.28" stroke-width="0.85" stroke-linecap="round"/>` +
    `<path d="M5.5 9V6.5C5.5 5.95 5.95 5.5 6.5 5.5H9M39 5.5H41.5C42.05 5.5 42.5 5.95 42.5 6.5V9M42.5 39V41.5C42.5 42.05 42.05 42.5 41.5 42.5H39M9 42.5H6.5C5.95 42.5 5.5 42.05 5.5 41.5V39" stroke="${rim0}" stroke-opacity="0.36" stroke-width="0.9" stroke-linecap="round"/>` +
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
    `<stop offset="55%" stop-color="${glow1}" stop-opacity="0.26"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a"/>` +
    `<stop offset="26%" stop-color="${accent}"/>` +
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
    `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="${halo}" stroke-opacity="0.32" stroke-width="1"/>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsk-${key}-bg)" stroke="url(#bsk-${key}-rim)" stroke-width="1.75"/>` +
    `<rect x="2.6" y="2.6" width="42.8" height="42.8" rx="7" fill="url(#bsk-${key}-glow)"/>` +
    `<rect x="3.4" y="3.4" width="41.2" height="41.2" rx="6.1" stroke="url(#bsk-${key}-bevel)" stroke-width="0.95"/>` +
    body +
    pip(6.5, 6.5) +
    pip(41.5, 6.5) +
    pip(6.5, 41.5) +
    pip(41.5, 41.5) +
    `</svg>`
  );
}

export const SKILL_ICONS_B3 = {
  // =========================================================================
  // 13. SPRINT (Jungler / jungle) — Scrum Master / Agile Speedster
  // =========================================================================

  // sprint.q — Daily Stand-up (#ffc94d): Amber-gold scrum whistle & shockwave slam over huddle marker
  'sprint.q': skillCard(
    'sprint-q',
    {
      bg0: '#2a1c08', bg1: '#171005', bg2: '#090602',
      glow0: '#ffc94d', glow1: '#f59e0b',
      rim0: '#fef08a', rim1: '#ffc94d', rim2: '#92400e',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-sprint-q-body" x1="11" y1="10" x2="36" y2="27" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="32%" stop-color="#ffd24d"/><stop offset="72%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-sprint-q-ring" x1="8" y1="30" x2="40" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#ffc94d"/><stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>`,
    // Ground slam shadow & concentric huddle shockwave rings
    `<ellipse cx="24" cy="36.2" rx="16.5" ry="5.2" fill="#040302" opacity="0.62"/>` +
    `<ellipse cx="24" cy="34.8" rx="15.8" ry="5.2" stroke="url(#bsk-sprint-q-ring)" stroke-width="1.6" stroke-dasharray="6 2.5"/>` +
    `<ellipse cx="24" cy="34.8" rx="10.4" ry="3.3" fill="#ffc94d" fill-opacity="0.16" stroke="#fef08a" stroke-width="1.25"/>` +
    // Standing meeting huddle beacon marker
    `<circle cx="24" cy="34.6" r="2.2" fill="#fef08a"/>` +
    `<circle cx="19.2" cy="34.9" r="1.35" fill="#fbbf24" opacity="0.88"/>` +
    `<circle cx="28.8" cy="34.9" r="1.35" fill="#fbbf24" opacity="0.88"/>` +
    // Downward slam kinetic streaks
    `<path d="M16 7.5V12.5M24 6V10.5M32 7.5V12.2" stroke="#fef08a" stroke-opacity="0.55" stroke-width="1.3" stroke-linecap="round"/>` +
    // Whistle drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M12.5 16.5L26.5 13C31.5 12 36.2 15.6 36.2 20.6C36.2 25.4 32.1 28.8 27.2 28.2C23.8 27.8 21.8 25.4 20.8 23L11.5 20.8L12.5 16.5Z" fill="#03060e"/>` +
    `</g>` +
    // Metallic lanyard ring
    `<circle cx="37.8" cy="18.6" r="3.1" stroke="#fef08a" stroke-width="1.4"/>` +
    // Sculpted amber-gold scrum whistle
    `<path d="M12.5 16.5L26.5 13C31.5 12 36.2 15.6 36.2 20.6C36.2 25.4 32.1 28.8 27.2 28.2C23.8 27.8 21.8 25.4 20.8 23L11.5 20.8L12.5 16.5Z" fill="url(#bsk-sprint-q-body)" stroke="#231204" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Acoustic notch & inner pea chamber highlight
    `<path d="M19.8 14.7L24.2 13.7L23.5 16.8L19.6 16.5Z" fill="#1c0d04"/>` +
    `<circle cx="28.5" cy="20.6" r="4.1" fill="#78350f" stroke="#fde68a" stroke-width="1"/>` +
    `<circle cx="28.5" cy="20.6" r="1.9" fill="#fef08a"/>` +
    `<path d="M14.2 17.6L21.5 16.1" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.15" stroke-linecap="round"/>` +
    // Blasting sound-wedge burst sparks
    `<path d="M18.2 11.4L15.4 8.2M22.2 10.6L21.6 7.4M10.4 24.4L7.8 26.8" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M10.2 31L11 29.4L11.8 31L13.4 31.8L11.8 32.6L11 34.2L10.2 32.6L8.6 31.8Z" fill="#fef08a"/>` +
    `<path d="M36.5 28.6L37.2 27.2L37.9 28.6L39.3 29.3L37.9 30L37.2 31.4L36.5 30L35.1 29.3Z" fill="#ffc94d"/>`
  ),

  // sprint.w — Sprint Planning (#ffe066): Golden Scrum stopwatch inside translucent timebox cube with CD-refund arrows
  'sprint.w': skillCard(
    'sprint-w',
    {
      bg0: '#24200a', bg1: '#141207', bg2: '#070703',
      glow0: '#ffe066', glow1: '#38bdf8',
      rim0: '#fef9c3', rim1: '#ffe066', rim2: '#a16207',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-sprint-w-cube" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#bae6fd" stop-opacity="0.34"/><stop offset="50%" stop-color="#ffe066" stop-opacity="0.16"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0.28"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-sprint-w-case" x1="14" y1="14" x2="34" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#facc15"/><stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-sprint-w-face" x1="16" y1="16" x2="32" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090d16"/>` +
    `</linearGradient>`,
    // Translucent glass timebox cube backdrop
    `<polygon points="24,6.4 39.2,14.6 39.2,33.4 24,41.6 8.8,33.4 8.8,14.6" fill="url(#bsk-sprint-w-cube)" stroke="#7dd3fc" stroke-opacity="0.65" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M8.8 14.6L24 22.4L39.2 14.6M24 22.4V41.6" stroke="#bae6fd" stroke-opacity="0.28" stroke-width="0.9"/>` +
    // Stopwatch shadow
    `<circle cx="25.1" cy="26.7" r="10.2" fill="#03060e" opacity="0.58"/>` +
    // Crown stem & side pusher
    `<rect x="22" y="11.2" width="4" height="2.8" rx="0.9" fill="#fde047" stroke="#241604" stroke-width="0.9"/>` +
    `<rect x="20.4" y="9.8" width="7.2" height="2.2" rx="1" fill="#fef08a" stroke="#241604" stroke-width="0.9"/>` +
    `<path d="M31.6 15.8L33.8 13.8" stroke="#fde047" stroke-width="2.3" stroke-linecap="round"/>` +
    // Precision golden stopwatch case & dark dial
    `<circle cx="24" cy="25" r="10.4" fill="url(#bsk-sprint-w-case)" stroke="#241604" stroke-width="1.25"/>` +
    `<circle cx="24" cy="25" r="8.2" fill="url(#bsk-sprint-w-face)" stroke="#78350f" stroke-width="0.8"/>` +
    // Glowing 4s timebox sector wedge & hourglass pinch shimmer
    `<path d="M24 25V17.4A7.6 7.6 0 0 1 30.8 28.4Z" fill="#ffe066" fill-opacity="0.46"/>` +
    `<path d="M21 20.6H27L24 24.6L27 29.2H21L24 25.2Z" fill="#fef08a" fill-opacity="0.24"/>` +
    // Crisp dial ticks & hands
    `<path d="M24 18V19.4M24 30.6V32M17 25H18.4M29.6 25H31" stroke="#fef08a" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="M24 25V19.6M24 25L28.5 27.2" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>` +
    `<circle cx="24" cy="25" r="1.4" fill="#ffe066"/>` +
    // Twin cyan-gold CD-refund rewind arrows hugging the timebox
    `<path d="M12.2 19.2A13.6 13.6 0 0 0 14.5 34.8" stroke="#38bdf8" stroke-width="1.75" stroke-linecap="round"/>` +
    `<polygon points="10.4,19.8 13.8,17.2 14.1,21.2" fill="#7dd3fc"/>` +
    `<path d="M35.8 30.8A13.6 13.6 0 0 0 33.5 15.2" stroke="#ffe066" stroke-width="1.75" stroke-linecap="round"/>` +
    `<polygon points="37.6,30.2 34.2,32.8 33.9,28.8" fill="#fef08a"/>`
  ),

  // sprint.e — Story Points (#ffffff): Crisp white-gold Fibonacci planning poker card (13) vaulting over barrier
  'sprint.e': skillCard(
    'sprint-e',
    {
      bg0: '#192438', bg1: '#0f1626', bg2: '#060912',
      glow0: '#ffffff', glow1: '#fbbf24',
      rim0: '#ffffff', rim1: '#cbd5e1', rim2: '#475569',
      cx: 24, cy: 20,
    },
    `<linearGradient id="bsk-sprint-e-arc" x1="6" y1="32" x2="42" y2="12" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.15"/><stop offset="48%" stop-color="#ffffff" stop-opacity="0.9"/><stop offset="100%" stop-color="#fde047" stop-opacity="0.95"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-sprint-e-card" x1="15" y1="7" x2="34" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="68%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#cbd5e1"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-sprint-e-wall" x1="8" y1="34" x2="40" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/><stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>`,
    // Vault barrier wall at bottom
    `<rect x="8.5" y="34.2" width="31" height="6.2" rx="1.6" fill="url(#bsk-sprint-e-wall)" stroke="#090d16" stroke-width="1.2"/>` +
    `<path d="M12.5 34.8L10 39.8M19.5 34.8L17 39.8M26.5 34.8L24 39.8M33.5 34.8L31 39.8" stroke="#f59e0b" stroke-opacity="0.72" stroke-width="1.8" stroke-linecap="round"/>` +
    // Luminous vault ribbon arching cleanly over the barrier
    `<path d="M6.8 33.5C11.5 16.5 29.5 11.2 40.6 25.4" stroke="url(#bsk-sprint-e-arc)" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M9.5 35C14.2 21.8 28.4 17.5 37.8 27.6" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="3 2.5"/>` +
    `<polygon points="41.8,27.8 37.4,26.6 40.6,23.2" fill="#fef08a"/>` +
    // Card shadow & tilted Fibonacci planning poker card
    `<g transform="rotate(-11 23 19.5)">` +
      `<rect x="15.2" y="9.4" width="17.8" height="23.4" rx="2.6" fill="#03060e" opacity="0.58"/>` +
      `<rect x="14.1" y="7.8" width="17.8" height="23.4" rx="2.6" fill="url(#bsk-sprint-e-card)" stroke="#1e293b" stroke-width="1.2"/>` +
      `<rect x="15.9" y="9.6" width="14.2" height="19.8" rx="1.4" stroke="#f59e0b" stroke-width="1"/>` +
      // Corner gold diamond pips
      `<polygon points="18,11.2 19,12.2 18,13.2 17,12.2" fill="#f59e0b"/>` +
      `<polygon points="28,25.8 29,26.8 28,27.8 27,26.8" fill="#f59e0b"/>` +
      // Crisp vector numerals "13"
      `<path d="M19.2 16.2L20.6 15V23.8M19.1 23.8H22.1" stroke="#0f172a" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M23.8 15.8C24.5 15 26.8 14.9 27.3 16.2C27.8 17.4 26.9 18.7 25.2 19.1C27.2 19.4 28.1 20.9 27.4 22.5C26.8 23.9 24.4 24.1 23.5 23.1" stroke="#0f172a" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>` +
    // Impact star glints
    `<path d="M38.5 12L39.3 10.2L40.1 12L41.9 12.8L40.1 13.6L39.3 15.4L38.5 13.6L36.7 12.8Z" fill="#ffffff"/>` +
    `<circle cx="10.4" cy="14.8" r="1.2" fill="#fde047"/>`
  ),

  // sprint.r — All Hands Sprint (#ff9800, Ult): Blaring amber-orange rally megaphone & roaring velocity chevrons
  'sprint.r': ultCard(
    'sprint-r',
    {
      bg0: '#301506', bg1: '#1b0b04', bg2: '#0b0402',
      glow0: '#ff9800', glow1: '#fde047',
      halo: '#ff9800', accent: '#ff9800', accent2: '#ff5722',
      cx: 26, cy: 23,
    },
    `<linearGradient id="bsk-sprint-r-horn" x1="8" y1="16" x2="29" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="35%" stop-color="#ff9800"/><stop offset="78%" stop-color="#ea580c"/><stop offset="100%" stop-color="#7c2d12"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-sprint-r-bell" x1="23" y1="12" x2="29" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#fde047"/><stop offset="100%" stop-color="#f97316"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-sprint-r-wave" x1="27" y1="10" x2="43" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="52%" stop-color="#fde047"/><stop offset="100%" stop-color="#ff6d00"/>` +
    `</linearGradient>`,
    // Roaring radial haste arcs
    `<path d="M29.5 14.5C33.5 17.5 34.4 24.4 31.4 29.8" stroke="#fde047" stroke-opacity="0.52" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M33.2 11.4C38.6 15.8 39.8 25.4 35.6 32.8" stroke="#ff9800" stroke-opacity="0.44" stroke-width="1.4" stroke-linecap="round"/>` +
    // Drop shadow for megaphone
    `<g transform="translate(1.2 1.8)" opacity="0.6">` +
      `<path d="M9.5 22.4L24.5 12.6L28.6 30.2L11.4 28.4Z" fill="#03060e"/>` +
      `<path d="M12.8 28.2L15.4 36.2L19.4 35.2L17.4 28.6Z" fill="#03060e"/>` +
    `</g>` +
    // Megaphone pistol handle & trigger
    `<path d="M12.6 27.6L15.2 35.8C15.5 36.7 16.5 37.1 17.4 36.8L19.2 36.1C19.9 35.8 20.2 35 19.9 34.2L17.8 27.8Z" fill="#475569" stroke="#180903" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M18.2 30.4H20.4" stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round"/>` +
    // Rear emitter cap & flared megaphone horn
    `<rect x="7.8" y="21.6" width="4.4" height="6.8" rx="1.6" transform="rotate(-11 10 25)" fill="#94a3b8" stroke="#180903" stroke-width="1.15"/>` +
    `<path d="M10.4 21.8L24.2 12.4L28.2 29.8L11.6 28.2Z" fill="url(#bsk-sprint-r-horn)" stroke="#1e0a03" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M12.4 22.8L22.6 15.8" stroke="#fffbeb" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/>` +
    // Luminous megaphone bell mouth
    `<ellipse cx="26.2" cy="21.1" rx="3.4" ry="9" transform="rotate(-13 26.2 21.1)" fill="url(#bsk-sprint-r-bell)" stroke="#1e0a03" stroke-width="1.2"/>` +
    `<ellipse cx="26.3" cy="21.1" rx="1.4" ry="4.4" transform="rotate(-13 26.3 21.1)" fill="#7c2d12"/>` +
    // Layered golden-white velocity chevrons (>>>)
    `<path d="M30.4 16.2L34.4 20.2L31.4 25.1" stroke="url(#bsk-sprint-r-wave)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M34.6 15.2L38.9 19.5L35.7 24.8" stroke="url(#bsk-sprint-r-wave)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M38.8 14.4L42.8 18.6L39.9 23.6" stroke="#ffffff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Ember speed sparks
    `<path d="M34.5 32.8L35.3 31L36.1 32.8L37.9 33.6L36.1 34.4L35.3 36.2L34.5 34.4L32.7 33.6Z" fill="#fef08a"/>` +
    `<circle cx="14.5" cy="13.8" r="1.2" fill="#ff9800"/>`
  ),

  // =========================================================================
  // 14. CACHE (Marksman / bot) — Database / Memory Specialist
  // =========================================================================

  // cache.q — Batch Job (#5c7cfa): Stacked cobalt data-packet cartridges piercing in beam + clock-refund glint
  'cache.q': skillCard(
    'cache-q',
    {
      bg0: '#101a3d', bg1: '#0a1026', bg2: '#040714',
      glow0: '#5c7cfa', glow1: '#38bdf8',
      rim0: '#bac8ff', rim1: '#5c7cfa', rim2: '#364fc7',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-cache-q-beam" x1="7" y1="38" x2="41" y2="8" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#364fc7" stop-opacity="0.15"/><stop offset="50%" stop-color="#5c7cfa" stop-opacity="0.88"/><stop offset="100%" stop-color="#e0f2fe"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cache-q-cart" x1="12" y1="14" x2="36" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#dbe4ff"/><stop offset="45%" stop-color="#5c7cfa"/><stop offset="100%" stop-color="#1e3a8a"/>` +
    `</linearGradient>`,
    // Tight diagonal piercing plasma beam & velocity cones
    `<path d="M7.5 38.2L39.8 9.2" stroke="url(#bsk-cache-q-beam)" stroke-width="5.6" stroke-linecap="round"/>` +
    `<path d="M9.5 36.4L40.4 8.6" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M29.8 11.4L39.6 8.8L36.2 18.2" stroke="#bae6fd" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Three stacked cobalt data-packet cartridges piercing along the beam
    `<g transform="rotate(-42 23.5 23.5)">` +
      // Rear cartridge
      `<rect x="10.2" y="19.6" width="8.2" height="8.4" rx="1.6" fill="url(#bsk-cache-q-cart)" stroke="#0b122b" stroke-width="1.15"/>` +
      `<path d="M12.2 21.8H16.4M12.2 25.4H16.4" stroke="#7dd3fc" stroke-width="1.1" stroke-linecap="round"/>` +
      // Middle cartridge
      `<rect x="19.8" y="18.8" width="9" height="9.8" rx="1.7" fill="url(#bsk-cache-q-cart)" stroke="#0b122b" stroke-width="1.2"/>` +
      `<path d="M21.8 21.4H26.8M21.8 24H25.2M21.8 26.2H26.8" stroke="#e0f2fe" stroke-width="1.15" stroke-linecap="round"/>` +
      `<path d="M20.2 28.6H28.4" stroke="#fbbf24" stroke-width="1.2" stroke-dasharray="1.6 1.2"/>` +
      // Lead piercing cartridge tip
      `<path d="M30.2 18.6H35.6L39.6 23.6L35.6 28.6H30.2Z" fill="url(#bsk-cache-q-cart)" stroke="#0b122b" stroke-width="1.2" stroke-linejoin="round"/>` +
      `<circle cx="34.2" cy="23.6" r="1.5" fill="#ffffff"/>` +
    `</g>` +
    // Blue clock-refund glint badge at lower-right
    `<circle cx="35.6" cy="35.4" r="6.2" fill="#0b1636" stroke="#7dd3fc" stroke-width="1.35"/>` +
    `<path d="M35.6 31.8V35.4L38 36.8" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M31.6 32.4L29.6 34.8L33 34.6Z" fill="#38bdf8"/>` +
    `<path d="M12 12.2L12.7 10.6L13.4 12.2L15 12.9L13.4 13.6L12.7 15.2L12 13.6L10.4 12.9Z" fill="#bac8ff"/>`
  ),

  // cache.w — Cache Line (#91a7ff): Dual-mirror periwinkle RAM strip reflecting delayed ghostly echo projectile
  'cache.w': skillCard(
    'cache-w',
    {
      bg0: '#161e42', bg1: '#0d1229', bg2: '#050814',
      glow0: '#91a7ff', glow1: '#60a5fa',
      rim0: '#dbe4ff', rim1: '#91a7ff', rim2: '#4263eb',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-cache-w-ram" x1="19" y1="8" x2="29" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#edf2ff"/><stop offset="42%" stop-color="#91a7ff"/><stop offset="100%" stop-color="#3b5bdb"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cache-w-bolt" x1="28" y1="12" x2="41" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#91a7ff"/><stop offset="100%" stop-color="#4c6ef5"/>` +
    `</linearGradient>`,
    // Ghostly delayed echo projectile on left (one beat behind)
    `<g opacity="0.58">` +
      `<path d="M6.8 31.6L17.6 25.4L13.2 26.2L14.4 22.8L6.8 31.6Z" fill="#91a7ff" fill-opacity="0.32" stroke="#bac8ff" stroke-width="1.2" stroke-dasharray="2.4 1.6" stroke-linejoin="round"/>` +
      `<path d="M7.2 35.6C9.5 34.4 11.4 33.4 13.8 31.8" stroke="#91a7ff" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="2 2"/>` +
      `<circle cx="15.8" cy="26.4" r="3.4" stroke="#dbe4ff" stroke-opacity="0.5" stroke-width="0.9" stroke-dasharray="2 2"/>` +
    `</g>` +
    // Center dual-mirror RAM strip shadow & body
    `<rect x="20.6" y="9.2" width="8.6" height="31.2" rx="1.8" fill="#03060e" opacity="0.6"/>` +
    `<rect x="19.6" y="7.8" width="8.8" height="31.6" rx="1.8" fill="url(#bsk-cache-w-ram)" stroke="#111833" stroke-width="1.2"/>` +
    // Twin reflective mirror edge highlights
    `<path d="M21 9.4V37.6M27 9.4V37.6" stroke="#ffffff" stroke-opacity="0.72" stroke-width="0.9" stroke-linecap="round"/>` +
    // Three dark memory chips on the RAM strip
    `<rect x="21.9" y="11.2" width="4.2" height="5.2" rx="0.8" fill="#182042" stroke="#dbe4ff" stroke-width="0.65"/>` +
    `<rect x="21.9" y="19.4" width="4.2" height="5.2" rx="0.8" fill="#182042" stroke="#dbe4ff" stroke-width="0.65"/>` +
    `<rect x="21.9" y="27.6" width="4.2" height="5.2" rx="0.8" fill="#182042" stroke="#dbe4ff" stroke-width="0.65"/>` +
    // Gold edge connector pins at bottom
    `<path d="M21 36.6H27" stroke="#fbbf24" stroke-width="2" stroke-dasharray="1.3 1"/>` +
    // Solid lead energy projectile emerging right of the RAM mirror
    `<path d="M29.4 20.6L41.8 13.6L37.4 23.2L35.4 19.6L29.4 20.6Z" fill="url(#bsk-cache-w-bolt)" stroke="#0e1738" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M30.8 19.8L39.6 14.8" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>` +
    // Echo reflection arcs & star glints
    `<path d="M16.2 14.5C14.2 16.8 14.2 20.2 16.2 22.5M31.8 25.5C33.8 27.8 33.8 31.2 31.8 33.5" stroke="#bac8ff" stroke-opacity="0.75" stroke-width="1.25" stroke-linecap="round"/>` +
    `<path d="M36.8 31.4L37.5 29.8L38.2 31.4L39.8 32.1L38.2 32.8L37.5 34.4L36.8 32.8L35.2 32.1Z" fill="#dbe4ff"/>`
  ),

  // cache.e — Failover (#ffffff): Crisp ice-white server failover toggle snapping between primary & ghosted secondary pads
  'cache.e': skillCard(
    'cache-e',
    {
      bg0: '#15253b', bg1: '#0c1524', bg2: '#050912',
      glow0: '#ffffff', glow1: '#38bdf8',
      rim0: '#ffffff', rim1: '#bae6fd', rim2: '#334155',
      cx: 28, cy: 20,
    },
    `<linearGradient id="bsk-cache-e-node" x1="25" y1="8" x2="41" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cache-e-snap" x1="12" y1="33" x2="34" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.25"/><stop offset="60%" stop-color="#ffffff"/><stop offset="100%" stop-color="#bae6fd"/>` +
    `</linearGradient>`,
    // Ghosted secondary server pad at bottom-left
    `<ellipse cx="14.2" cy="35.8" rx="7.6" ry="3.4" fill="#38bdf8" fill-opacity="0.10" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="1.1" stroke-dasharray="2.4 1.8"/>` +
    `<rect x="10" y="26.4" width="8.4" height="7.6" rx="1.4" fill="#0f172a" fill-opacity="0.55" stroke="#94a3b8" stroke-opacity="0.72" stroke-width="1.1" stroke-dasharray="2.2 1.4"/>` +
    `<path d="M12 29H16.4M12 31.6H15.2" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="1" stroke-linecap="round"/>` +
    // Phase-shift concentric rings around active primary pad (upper-right)
    `<ellipse cx="33.2" cy="24.2" rx="9.4" ry="4.4" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="1.1"/>` +
    `<ellipse cx="33.2" cy="24.2" rx="6.2" ry="2.8" fill="#ffffff" fill-opacity="0.22" stroke="#ffffff" stroke-width="1.1"/>` +
    // High-voltage snap toggle ribbon connecting secondary -> primary
    `<path d="M16.2 27.6C18.4 17.8 23.2 14.4 27.6 15.8" stroke="url(#bsk-cache-e-snap)" stroke-width="2.8" stroke-linecap="round"/>` +
    `<polygon points="29.4,16.5 25.4,13.6 25.8,18.2" fill="#ffffff"/>` +
    `<path d="M31.6 28.4C29.4 34.4 24.4 36.6 20.6 35.8" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2.5 2"/>` +
    // Active crisp ice-white primary server node block
    `<rect x="28.6" y="10.8" width="11.4" height="12.2" rx="2" fill="#03060e" opacity="0.55"/>` +
    `<rect x="27.5" y="9.5" width="11.4" height="12.2" rx="2" fill="url(#bsk-cache-e-node)" stroke="#0f172a" stroke-width="1.25"/>` +
    `<rect x="29.4" y="11.8" width="7.6" height="2.6" rx="0.8" fill="#0f172a"/>` +
    `<rect x="29.4" y="16.2" width="7.6" height="2.6" rx="0.8" fill="#0f172a"/>` +
    `<circle cx="31.2" cy="13.1" r="0.85" fill="#38bdf8"/>` +
    `<circle cx="31.2" cy="17.5" r="0.85" fill="#4ade80"/>` +
    `<path d="M33.2 13.1H35.6M33.2 17.5H35.6" stroke="#e0f2fe" stroke-width="1" stroke-linecap="round"/>` +
    // Untargetable shimmer diamond glints
    `<path d="M16.4 12.4L17.3 10.4L18.2 12.4L20.2 13.3L18.2 14.2L17.3 16.2L16.4 14.2L14.4 13.3Z" fill="#ffffff"/>` +
    `<circle cx="39.4" cy="34.4" r="1.2" fill="#bae6fd"/>`
  ),

  // cache.r — Full Table Scan (#d64545, Ult): Massive crimson laser scanner sweeping SQL data grid & vaporizing stale rows
  'cache.r': ultCard(
    'cache-r',
    {
      bg0: '#2e0d14', bg1: '#1a070c', bg2: '#0a0305',
      glow0: '#ef4444', glow1: '#d64545',
      halo: '#ef4444', accent: '#ff6b6b', accent2: '#d64545',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-cache-r-grid" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1e293b"/><stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cache-r-laser" x1="5" y1="24" x2="43" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff6b6b"/><stop offset="50%" stop-color="#ffffff"/><stop offset="100%" stop-color="#ff6b6b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cache-r-bloom" x1="24" y1="16" x2="24" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ef4444" stop-opacity="0"/><stop offset="50%" stop-color="#ef4444" stop-opacity="0.72"/><stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>` +
    `</linearGradient>`,
    // SQL Data table backing
    `<rect x="9.8" y="9.8" width="28.4" height="28.4" rx="2.6" fill="url(#bsk-cache-r-grid)" stroke="#475569" stroke-width="1.15"/>` +
    // Table header row & grid lines
    `<rect x="10.4" y="10.4" width="27.2" height="5.2" rx="1.6" fill="#334155"/>` +
    `<path d="M19.2 10.6V37.6M28.6 10.6V37.6M10.4 20.6H37.6M10.4 27.6H37.6M10.4 33.2H37.6" stroke="#64748b" stroke-opacity="0.58" stroke-width="0.9"/>` +
    // Normal blue-slate cells & stale red-amber target cells being scanned
    `<rect x="12" y="17" width="5.4" height="2.2" rx="0.7" fill="#60a5fa" opacity="0.7"/>` +
    `<rect x="21" y="17" width="5.8" height="2.2" rx="0.7" fill="#60a5fa" opacity="0.7"/>` +
    `<rect x="12" y="29.4" width="5.4" height="2.2" rx="0.7" fill="#f87171"/>` +
    `<rect x="21" y="29.4" width="5.8" height="2.2" rx="0.7" fill="#fbbf24"/>` +
    `<rect x="30.4" y="29.4" width="5.4" height="2.2" rx="0.7" fill="#ef4444"/>` +
    // Vaporizing pixel shards bursting off the scanned middle row
    `<rect x="12.4" y="22.4" width="3.2" height="3.2" rx="0.5" fill="#fef08a"/>` +
    `<rect x="21.6" y="22.2" width="4.4" height="3.4" rx="0.5" fill="#ff6b6b"/>` +
    `<rect x="31" y="21.4" width="2.4" height="2.4" transform="rotate(18 32 22.6)" fill="#fef08a"/>` +
    `<rect x="35.2" y="18.8" width="2" height="2" transform="rotate(35 36.2 19.8)" fill="#fca5a5"/>` +
    // Intense crimson plasma sweep bloom
    `<rect x="5.4" y="17.2" width="37.2" height="13.6" fill="url(#bsk-cache-r-bloom)"/>` +
    // Massive horizontal crimson-and-white laser scanner bar
    `<rect x="5.6" y="22" width="36.8" height="4.2" rx="2.1" fill="#dc2626" stroke="#24050a" stroke-width="0.9"/>` +
    `<rect x="6.4" y="23" width="35.2" height="2.2" rx="1.1" fill="url(#bsk-cache-r-laser)"/>` +
    // Heavy metallic left/right laser emitter end-caps
    `<rect x="4.8" y="19.6" width="4" height="9" rx="1.3" fill="#e2e8f0" stroke="#18070c" stroke-width="1.1"/>` +
    `<rect x="39.2" y="19.6" width="4" height="9" rx="1.3" fill="#e2e8f0" stroke="#18070c" stroke-width="1.1"/>` +
    `<circle cx="6.8" cy="24.1" r="1.1" fill="#ff1744"/>` +
    `<circle cx="41.2" cy="24.1" r="1.1" fill="#ff1744"/>`
  ),

  // =========================================================================
  // 15. HR (Hira — Support / support) — People Ops / Corporate Enchanter
  // =========================================================================

  // hr.q — Feedback Hook (#f7a072): Warm peach-coral speech bubble envelope trailing rose-pink charm heart-ribbon
  'hr.q': skillCard(
    'hr-q',
    {
      bg0: '#2d1716', bg1: '#1a0d0e', bg2: '#0b0506',
      glow0: '#f7a072', glow1: '#f472b6',
      rim0: '#fed7aa', rim1: '#f7a072', rim2: '#9a3412',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-hr-q-env" x1="16" y1="10" x2="39" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffedd5"/><stop offset="45%" stop-color="#f7a072"/><stop offset="100%" stop-color="#c2410c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-hr-q-rib" x1="7" y1="36" x2="26" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f472b6"/><stop offset="55%" stop-color="#fb7185"/><stop offset="100%" stop-color="#fda4af"/>` +
    `</linearGradient>`,
    // Magnetic charm pull arcs
    `<path d="M9.4 27.6C11.4 25.4 14.4 24.4 17.2 25.2" stroke="#f472b6" stroke-opacity="0.55" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M12.6 39.2C15.8 39.8 19.2 38.6 21.6 36.2" stroke="#fda4af" stroke-opacity="0.5" stroke-width="1.2" stroke-linecap="round"/>` +
    // Sweeping rose-pink hooked charm ribbon
    `<path d="M23 26.8C18.2 31.6 15.2 36.8 10.6 35.4C7.2 34.4 7.4 29.8 10.6 29.4C12.8 29.1 13.6 31.2 12.2 32.6" stroke="#1c080c" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M23 26.8C18.2 31.6 15.2 36.8 10.6 35.4C7.2 34.4 7.4 29.8 10.6 29.4C12.8 29.1 13.6 31.2 12.2 32.6" stroke="url(#bsk-hr-q-rib)" stroke-width="2.5" stroke-linecap="round"/>` +
    // Speech-bubble envelope shadow
    `<path d="M17.2 12.4H37.8C39.2 12.4 40.3 13.5 40.3 14.9V26.4C40.3 27.8 39.2 28.9 37.8 28.9H27.2L22.4 33.4V28.9H17.2C15.8 28.9 14.7 27.8 14.7 26.4V14.9C14.7 13.5 15.8 12.4 17.2 12.4Z" fill="#03060e" opacity="0.58"/>` +
    // Sculpted peach-coral speech bubble envelope
    `<path d="M16.2 11H36.8C38.2 11 39.3 12.1 39.3 13.5V25C39.3 26.4 38.2 27.5 36.8 27.5H26.2L21.4 32V27.5H16.2C14.8 27.5 13.7 26.4 13.7 25V13.5C13.7 12.1 14.8 11 16.2 11Z" fill="url(#bsk-hr-q-env)" stroke="#29110a" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Envelope V-flap crease & specular line
    `<path d="M14.8 12.4L26.5 20.6L38.2 12.4" stroke="#7c2d12" stroke-opacity="0.72" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M16.5 12.4H36.5" stroke="#fff7ed" stroke-opacity="0.75" stroke-width="1" stroke-linecap="round"/>` +
    // Radiant rose-pink charm heart wax seal on the flap tip
    `<path d="M26.5 23.8C26.5 23.8 22.6 21.2 22.6 18.8C22.6 17.4 23.7 16.4 25 16.4C25.8 16.4 26.3 16.9 26.5 17.5C26.7 16.9 27.2 16.4 28 16.4C29.3 16.4 30.4 17.4 30.4 18.8C30.4 21.2 26.5 23.8 26.5 23.8Z" fill="#f43f5e" stroke="#fff1f2" stroke-width="0.85" stroke-linejoin="round"/>` +
    `<circle cx="24.8" cy="18.2" r="0.8" fill="#ffffff" opacity="0.8"/>` +
    // Charm star sparkles
    `<path d="M10.4 14.6L11.2 12.8L12 14.6L13.8 15.4L12 16.2L11.2 18L10.4 16.2L8.6 15.4Z" fill="#fda4af"/>` +
    `<path d="M35.2 34.4L35.9 32.8L36.6 34.4L38.2 35.1L36.6 35.8L35.9 37.4L35.2 35.8L33.6 35.1Z" fill="#fed7aa"/>`
  ),

  // hr.w — Buddy System (#7ed957): Twin emerald & coral office lanyard rings bound by green-gold protective beam
  'hr.w': skillCard(
    'hr-w',
    {
      bg0: '#0d2917', bg1: '#08180f', bg2: '#040b07',
      glow0: '#7ed957', glow1: '#f7a072',
      rim0: '#bbf7d0', rim1: '#7ed957', rim2: '#166534',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-hr-w-beam" x1="12" y1="24" x2="36" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#7ed957"/><stop offset="50%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f7a072"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-hr-w-left" x1="6" y1="15" x2="21" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#bbf7d0"/><stop offset="52%" stop-color="#4ade80"/><stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-hr-w-right" x1="27" y1="15" x2="42" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffedd5"/><stop offset="52%" stop-color="#fb923c"/><stop offset="100%" stop-color="#c2410c"/>` +
    `</linearGradient>`,
    // Pulsing green-gold damage-sharing energy waves
    `<path d="M15.4 20.4C19.8 17.8 28.2 17.8 32.6 20.4M15.4 27.6C19.8 30.2 28.2 30.2 32.6 27.6" stroke="url(#bsk-hr-w-beam)" stroke-opacity="0.72" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M14.5 24H33.5" stroke="url(#bsk-hr-w-beam)" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M14.5 24H33.5" stroke="#ffffff" stroke-opacity="0.75" stroke-width="1.15" stroke-linecap="round"/>` +
    // Lanyard neck ribbons leading into each clasp
    `<path d="M9.6 8.4L12.6 15.8M16.2 8.4L13.8 15.8" stroke="#4ade80" stroke-width="1.9" stroke-linecap="round"/>` +
    `<path d="M31.8 8.4L34.2 15.8M38.4 8.4L35.4 15.8" stroke="#f7a072" stroke-width="1.9" stroke-linecap="round"/>` +
    // Left emerald lanyard clasp & ID ring
    `<rect x="11.2" y="15.2" width="4.4" height="3.2" rx="0.9" fill="#e2e8f0" stroke="#0b1f12" stroke-width="0.9"/>` +
    `<circle cx="13.4" cy="25.6" r="7.4" fill="#03060e" opacity="0.52"/>` +
    `<circle cx="13.4" cy="24.2" r="6.8" fill="#092114" stroke="url(#bsk-hr-w-left)" stroke-width="2.6"/>` +
    `<circle cx="13.4" cy="24.2" r="2.2" fill="#bbf7d0"/>` +
    // Right coral lanyard clasp & ID ring
    `<rect x="32.4" y="15.2" width="4.4" height="3.2" rx="0.9" fill="#e2e8f0" stroke="#241008" stroke-width="0.9"/>` +
    `<circle cx="34.6" cy="25.6" r="7.4" fill="#03060e" opacity="0.52"/>` +
    `<circle cx="34.6" cy="24.2" r="6.8" fill="#24110a" stroke="url(#bsk-hr-w-right)" stroke-width="2.6"/>` +
    `<circle cx="34.6" cy="24.2" r="2.2" fill="#fed7aa"/>` +
    // Central protective shield-heal emblem on the shared beam
    `<path d="M24 19.2L28 21.2V25.2C28 27.6 26.2 29.4 24 30.4C21.8 29.4 20 27.6 20 25.2V21.2L24 19.2Z" fill="#064e3b" stroke="#fef08a" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M24 22.2V27M21.6 24.6H26.4" stroke="#86efac" stroke-width="1.5" stroke-linecap="round"/>` +
    // Healing sparkles
    `<path d="M23.2 12.6L24 10.8L24.8 12.6L26.6 13.4L24.8 14.2L24 16L23.2 14.2L21.4 13.4Z" fill="#bbf7d0"/>` +
    `<circle cx="24" cy="36.2" r="1.3" fill="#fef08a"/>`
  ),

  // hr.e — Policy Update (#ffd8a8): Unrolled parchment HR scroll spreading amber-gold red-tape hazard ring
  'hr.e': skillCard(
    'hr-e',
    {
      bg0: '#2b1e11', bg1: '#181009', bg2: '#0a0704',
      glow0: '#ffd8a8', glow1: '#f97316',
      rim0: '#ffedd5', rim1: '#ffd8a8', rim2: '#92400e',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-hr-e-paper" x1="14" y1="9" x2="34" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="52%" stop-color="#ffd8a8"/><stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-hr-e-ring" x1="8" y1="31" x2="40" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f97316"/><stop offset="50%" stop-color="#ef4444"/><stop offset="100%" stop-color="#fbbf24"/>` +
    `</linearGradient>`,
    // Amber-gold & crimson red-tape hazard burn puddle
    `<ellipse cx="24" cy="35.6" rx="16.2" ry="5.4" fill="#ea580c" fill-opacity="0.22" stroke="url(#bsk-hr-e-ring)" stroke-width="1.65"/>` +
    `<ellipse cx="24" cy="35.6" rx="11.2" ry="3.4" stroke="#ef4444" stroke-width="1.25" stroke-dasharray="4 2.2"/>` +
    // Scroll drop shadow
    `<rect x="14.2" y="10.4" width="21" height="22.8" rx="2" fill="#03060e" opacity="0.58"/>` +
    // Wooden scroll rollers (top & bottom)
    `<rect x="10.8" y="8.6" width="26.4" height="3.8" rx="1.9" fill="#9a3412" stroke="#1f0d05" stroke-width="1.15"/>` +
    `<rect x="10.8" y="29.8" width="26.4" height="3.8" rx="1.9" fill="#9a3412" stroke="#1f0d05" stroke-width="1.15"/>` +
    `<circle cx="11.6" cy="10.5" r="1.2" fill="#fde68a"/><circle cx="36.4" cy="10.5" r="1.2" fill="#fde68a"/>` +
    `<circle cx="11.6" cy="31.7" r="1.2" fill="#fde68a"/><circle cx="36.4" cy="31.7" r="1.2" fill="#fde68a"/>` +
    // Unrolled parchment body
    `<rect x="13.4" y="11.4" width="21.2" height="19.4" fill="url(#bsk-hr-e-paper)" stroke="#2b1407" stroke-width="1.15"/>` +
    // Crisp policy lines
    `<path d="M16.4 15.2H31.2M16.4 18.6H29.4M16.4 22H25.2M16.4 25.4H24.2" stroke="#78350f" stroke-width="1.45" stroke-linecap="round"/>` +
    // Diagonal crimson red-tape strip & wax seal
    `<path d="M12.6 26.8L35.4 19.6" stroke="#dc2626" stroke-opacity="0.88" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M14.2 26.3L33.8 20.1" stroke="#fecaca" stroke-opacity="0.6" stroke-width="0.7" stroke-dasharray="3 2.5"/>` +
    `<circle cx="29.8" cy="25.6" r="3.4" fill="#dc2626" stroke="#fef08a" stroke-width="1"/>` +
    `<circle cx="29.8" cy="25.6" r="1.2" fill="#fecaca"/>` +
    // Rising ember sparks
    `<circle cx="10.2" cy="28.6" r="1.2" fill="#fb923c"/>` +
    `<circle cx="38.2" cy="27.8" r="1.2" fill="#fde047"/>` +
    `<path d="M38.2 15.2L38.9 13.8L39.6 15.2L41 15.9L39.6 16.6L38.9 18L38.2 16.6L36.8 15.9Z" fill="#ffd8a8"/>`
  ),

  // hr.r — Mandatory Meeting (#ff6b6b, Ult): Blazing coral-crimson calendar invite block + mute-lock shockwave
  'hr.r': ultCard(
    'hr-r',
    {
      bg0: '#300f18', bg1: '#1b080e', bg2: '#0b0306',
      glow0: '#ff6b6b', glow1: '#fbbf24',
      halo: '#ff6b6b', accent: '#ff6b6b', accent2: '#f43f5e',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-hr-r-head" x1="10" y1="10" x2="36" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff8787"/><stop offset="55%" stop-color="#e11d48"/><stop offset="100%" stop-color="#881337"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-hr-r-body" x1="10" y1="17" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fff1f2"/><stop offset="65%" stop-color="#ffe4e6"/><stop offset="100%" stop-color="#fda4af"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-hr-r-lock" x1="27" y1="26" x2="40" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b91c1c"/>` +
    `</linearGradient>`,
    // Radiating red silence shockwave rings
    `<circle cx="24" cy="24" r="18.2" stroke="#ff6b6b" stroke-opacity="0.34" stroke-width="1.3" stroke-dasharray="5 3"/>` +
    `<circle cx="24" cy="24" r="14.6" stroke="#fda4af" stroke-opacity="0.26" stroke-width="1"/>` +
    // Calendar card drop shadow
    `<rect x="11.2" y="12.2" width="26.4" height="24.6" rx="3" fill="#03060e" opacity="0.6"/>` +
    // Giant calendar invite body & crimson header
    `<rect x="10" y="11" width="26.4" height="24.4" rx="3" fill="url(#bsk-hr-r-body)" stroke="#290710" stroke-width="1.3"/>` +
    `<path d="M10 14C10 12.3 11.3 11 13 11H33.4C35.1 11 36.4 12.3 36.4 14V18H10V14Z" fill="url(#bsk-hr-r-head)" stroke="#290710" stroke-width="1.2"/>` +
    // Twin metallic binder rings at top
    `<rect x="15.2" y="8.2" width="2.8" height="5.6" rx="1.4" fill="#f8fafc" stroke="#290710" stroke-width="1"/>` +
    `<rect x="28.4" y="8.2" width="2.8" height="5.6" rx="1.4" fill="#f8fafc" stroke="#290710" stroke-width="1"/>` +
    // Calendar grid dots & bold angled crimson mandatory stamp banner
    `<path d="M13.2 21.4H24.6M13.2 25.2H22.2M13.2 29H23.2" stroke="#fda4af" stroke-width="1.5" stroke-linecap="round"/>` +
    `<g transform="rotate(-10 22.5 24.5)">` +
      `<rect x="12.2" y="21.4" width="20.8" height="6.8" rx="1.2" fill="#e11d48" stroke="#fff1f2" stroke-width="0.9"/>` +
      // Crisp geometric "ALL" / mandatory stamp bars
      `<path d="M14.6 26.2L15.8 23.2L17 26.2M15 25.3H16.6M19 23.2V26.2H20.8M22.6 23.2V26.2H24.4M26.6 23.4H30.4M26.6 25.8H29.4" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>` +
    // Heavy gold-crimson mute-lock padlock badge on lower-right
    `<path d="M30.2 28.8V26.8C30.2 25.1 31.6 23.8 33.3 23.8C35 23.8 36.4 25.1 36.4 26.8V28.8" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>` +
    `<rect x="28.2" y="28.4" width="10.2" height="8.8" rx="2" fill="url(#bsk-hr-r-lock)" stroke="#24060d" stroke-width="1.2"/>` +
    // Mute slash inside lock
    `<circle cx="33.3" cy="32.8" r="2.3" stroke="#ffffff" stroke-width="1.15"/>` +
    `<path d="M31.6 34.5L35 31.1" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round"/>`
  ),

  // =========================================================================
  // 16. LINT (Controller / mid) — Strict Code Reviewer
  // =========================================================================

  // lint.q — Nit Pin (#ff7675): Coral-red fountain pen nib pinned into comment-thread marker + yellow squiggle
  'lint.q': skillCard(
    'lint-q',
    {
      bg0: '#2b1319', bg1: '#180a0e', bg2: '#0a0406',
      glow0: '#ff7675', glow1: '#fde047',
      rim0: '#fecaca', rim1: '#ff7675', rim2: '#991b1b',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-lint-q-nib" x1="18" y1="8" x2="36" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffe4e6"/><stop offset="40%" stop-color="#ff7675"/><stop offset="82%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lint-q-gold" x1="27" y1="9" x2="39" y2="20" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="60%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>`,
    // Glowing comment-thread bubble base at lower-left
    `<ellipse cx="21" cy="36.2" rx="13.2" ry="4.4" fill="#ff7675" fill-opacity="0.18" stroke="#ff7675" stroke-opacity="0.58" stroke-width="1.2"/>` +
    `<path d="M9.6 25.4H27.2C28.6 25.4 29.8 26.6 29.8 28V33.6C29.8 35 28.6 36.2 27.2 36.2H16.6L12.4 39.6V36.2H9.6C8.2 36.2 7 35 7 33.6V28C7 26.6 8.2 25.4 9.6 25.4Z" fill="#1e1218" stroke="#ff7675" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Code line + crisp yellow linter squiggle underline inside comment bubble
    `<path d="M10.4 29.2H24.2" stroke="#e2e8f0" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M10.2 33L12.2 31.6L14.2 33L16.2 31.6L18.2 33L20.2 31.6L22.2 33L24.2 31.6L26.2 33" stroke="#fde047" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Fountain pen nib shadow
    `<path d="M21 29.4L24.8 18.2L34.4 10.6L39.6 15.8L31.8 25.2L21 29.4Z" fill="#03060e" opacity="0.6"/>` +
    // Sculpted coral-red code-reviewer fountain pen nib pinning into the comment
    `<path d="M19.8 28.2L23.8 16.8L31.6 12.6L36.2 17.2L32 24.8L19.8 28.2Z" fill="url(#bsk-lint-q-nib)" stroke="#24070b" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Brushed gold collar ferrule
    `<path d="M31 11.4L34.8 8.2L40.4 13.8L36.8 17.4Z" fill="url(#bsk-lint-q-gold)" stroke="#24070b" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Pen slit, breather hole & metallic edge highlight
    `<path d="M20.6 27.4L27.4 20.6" stroke="#24070b" stroke-width="1.2" stroke-linecap="round"/>` +
    `<circle cx="28.1" cy="19.9" r="1.45" fill="#fef08a" stroke="#24070b" stroke-width="0.75"/>` +
    `<path d="M24.8 17.8L30.8 14.5" stroke="#ffffff" stroke-opacity="0.75" stroke-width="1" stroke-linecap="round"/>` +
    // Pin impact spark
    `<path d="M18.6 26.2L16.2 24.4M19.2 29.6L16.4 30.8" stroke="#fde047" stroke-width="1.35" stroke-linecap="round"/>`
  ),

  // lint.w — Blocker Pin (#d63031): Bold crimson octagonal REQUEST CHANGES stop-badge pin + disarm-lock bars
  'lint.w': skillCard(
    'lint-w',
    {
      bg0: '#2d0b0f', bg1: '#190608', bg2: '#0a0203',
      glow0: '#d63031', glow1: '#ff7675',
      rim0: '#fca5a5', rim1: '#d63031', rim2: '#7f1d1d',
      cx: 24, cy: 21,
    },
    `<linearGradient id="bsk-lint-w-oct" x1="12" y1="8" x2="36" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff6b6b"/><stop offset="42%" stop-color="#d63031"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lint-w-pin" x1="22" y1="30" x2="26" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="60%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/>` +
    `</linearGradient>`,
    // Floor pin ring & radiating crimson disarm-lock bars
    `<ellipse cx="24" cy="39.6" rx="10.2" ry="3" fill="#d63031" fill-opacity="0.24" stroke="#f87171" stroke-width="1.15"/>` +
    `<path d="M6.4 17.6H11.6M6.4 23.6H10.6M36.4 17.6H41.6M37.4 23.6H41.6" stroke="#ff5252" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M8.4 12.2L12.2 15M39.6 12.2L35.8 15M8.4 29.4L12.2 26.8M39.6 29.4L35.8 26.8" stroke="#fca5a5" stroke-opacity="0.62" stroke-width="1.4" stroke-linecap="round"/>` +
    // Sharp steel pushpin needle spiked into floor
    `<path d="M22.2 31.2H25.8L24 40.4Z" fill="url(#bsk-lint-w-pin)" stroke="#1a0406" stroke-width="1.1" stroke-linejoin="round"/>` +
    // Octagon shadow
    `<polygon points="19.6,10.2 30.6,10.2 36.8,16.4 36.8,27.2 30.6,33.4 19.6,33.4 13.4,27.2 13.4,16.4" fill="#03060e" opacity="0.6"/>` +
    // Bold crimson octagonal REQUEST CHANGES stop badge
    `<polygon points="18.6,9 29.4,9 35.6,15.2 35.6,26 29.4,32.2 18.6,32.2 12.4,26 12.4,15.2" fill="url(#bsk-lint-w-oct)" stroke="#240507" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<polygon points="19.5,11.1 28.5,11.1 33.5,16.1 33.5,25.1 28.5,30.1 19.5,30.1 14.5,25.1 14.5,16.1" stroke="#fecaca" stroke-opacity="0.88" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Crisp white-hot X / Request Changes disarm glyph
    `<path d="M19.2 15.8L28.8 25.4M28.8 15.8L19.2 25.4" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>` +
    `<circle cx="24" cy="20.6" r="1.4" fill="#fef08a"/>`
  ),

  // lint.e — Suggestion Pin (#55efc4): Luminous mint-emerald lightbulb comment pin + heal sparkles & speed wisps
  'lint.e': skillCard(
    'lint-e',
    {
      bg0: '#092b24', bg1: '#051814', bg2: '#020b09',
      glow0: '#55efc4', glow1: '#34d399',
      rim0: '#a7f3d0', rim1: '#55efc4', rim2: '#047857',
      cx: 24, cy: 21,
    },
    `<linearGradient id="bsk-lint-e-pin" x1="12" y1="8" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfdf5"/><stop offset="42%" stop-color="#55efc4"/><stop offset="100%" stop-color="#059669"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-lint-e-bulb" cx="24" cy="18.5" r="7.5" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#fef9c3"/><stop offset="100%" stop-color="#34d399"/>` +
    `</radialGradient>`,
    // Ally buff floor ring & upward speed wisps
    `<ellipse cx="24" cy="38.8" rx="12.4" ry="3.6" fill="#55efc4" fill-opacity="0.18" stroke="#55efc4" stroke-opacity="0.62" stroke-width="1.2"/>` +
    `<path d="M10.4 33.4C8.4 29 9.2 24.4 11.4 20.6M37.6 33.4C39.6 29 38.8 24.4 36.6 20.6" stroke="#a7f3d0" stroke-opacity="0.65" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M8.6 26.8L10.8 23.6M39.4 26.8L37.2 23.6" stroke="#55efc4" stroke-width="1.3" stroke-linecap="round"/>` +
    // Teardrop comment-pin shadow
    `<path d="M25.1 9.6C18.6 9.6 13.4 14.8 13.4 21.2C13.4 28.4 25.1 39.8 25.1 39.8C25.1 39.8 36.8 28.4 36.8 21.2C36.8 14.8 31.6 9.6 25.1 9.6Z" fill="#03060e" opacity="0.58"/>` +
    // Sculpted mint-emerald teardrop comment pin
    `<path d="M24 8.4C17.5 8.4 12.3 13.6 12.3 20C12.3 27.2 24 38.4 24 38.4C24 38.4 35.7 27.2 35.7 20C35.7 13.6 30.5 8.4 24 8.4Z" fill="url(#bsk-lint-e-pin)" stroke="#052e22" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Dark inner socket & glowing suggestion lightbulb
    `<circle cx="24" cy="19.8" r="8.2" fill="#063a2c" stroke="#d1fae5" stroke-width="0.9"/>` +
    `<path d="M24 13.4C20.8 13.4 18.6 15.6 18.6 18.5C18.6 20.5 19.8 21.8 21.2 23V24.6H26.8V23C28.2 21.8 29.4 20.5 29.4 18.5C29.4 15.6 27.2 13.4 24 13.4Z" fill="url(#bsk-lint-e-bulb)" stroke="#064e3b" stroke-width="1" stroke-linejoin="round"/>` +
    `<rect x="21.6" y="24.6" width="4.8" height="2.4" rx="0.8" fill="#cbd5e1" stroke="#064e3b" stroke-width="0.8"/>` +
    // Crisp heal-plus filament glow
    `<path d="M24 16.4V20.6M21.9 18.5H26.1" stroke="#059669" stroke-width="1.5" stroke-linecap="round"/>` +
    // Soothing green heal sparkles
    `<path d="M10.8 12.4L11.6 10.6L12.4 12.4L14.2 13.2L12.4 14L11.6 15.8L10.8 14L9 13.2Z" fill="#a7f3d0"/>` +
    `<path d="M36.6 11.8L37.3 10.2L38 11.8L39.6 12.5L38 13.2L37.3 14.8L36.6 13.2L35 12.5Z" fill="#fef08a"/>`
  ),

  // lint.r — Merge When Resolved (#e17055, Ult): 5 PR pin nodes linked by terracotta-gold chain lightning + central merge burst
  'lint.r': ultCard(
    'lint-r',
    {
      bg0: '#30150d', bg1: '#1b0b07', bg2: '#0b0403',
      glow0: '#e17055', glow1: '#fbbf24',
      halo: '#e17055', accent: '#fb923c', accent2: '#e17055',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-lint-r-bolt" x1="8" y1="10" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ff5252"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-lint-r-core" cx="24" cy="24" r="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="#fef08a"/><stop offset="100%" stop-color="#e17055"/>` +
    `</radialGradient>`,
    // Outer ring constellation glow
    `<circle cx="24" cy="24" r="14.8" stroke="#fb923c" stroke-opacity="0.32" stroke-width="1.1" stroke-dasharray="3.5 3"/>` +
    // Sequential jagged chain-lightning arcs linking all 4 outer pins through the central 5th merge node
    `<path d="M12.2 14.2L17.4 16.4L16.2 19.6L24 24L31.4 17.6L30.2 14.8L35.8 14.2" stroke="url(#bsk-lint-r-bolt)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M12.2 33.8L17.8 31.2L17 28L24 24L30.6 29.8L32.4 28.4L35.8 33.8" stroke="url(#bsk-lint-r-bolt)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M12.2 14.2L17.4 16.4L16.2 19.6L24 24L30.6 29.8L32.4 28.4L35.8 33.8" stroke="#ffffff" stroke-opacity="0.72" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    // 4 outer glowing PR pin nodes
    `<circle cx="12.2" cy="14.2" r="3.6" fill="#e17055" stroke="#fef08a" stroke-width="1.2"/><circle cx="12.2" cy="14.2" r="1.3" fill="#ffffff"/>` +
    `<circle cx="35.8" cy="14.2" r="3.6" fill="#d63031" stroke="#fef08a" stroke-width="1.2"/><circle cx="35.8" cy="14.2" r="1.3" fill="#ffffff"/>` +
    `<circle cx="12.2" cy="33.8" r="3.6" fill="#55efc4" stroke="#fef08a" stroke-width="1.2"/><circle cx="12.2" cy="33.8" r="1.3" fill="#ffffff"/>` +
    `<circle cx="35.8" cy="33.8" r="3.6" fill="#ff7675" stroke="#fef08a" stroke-width="1.2"/><circle cx="35.8" cy="33.8" r="1.3" fill="#ffffff"/>` +
    // 5th central supercharged merge burst node
    `<polygon points="24,12.8 26.8,19.4 33.6,20.2 28.2,24.6 30,31.4 24,27.6 18,31.4 19.8,24.6 14.4,20.2 21.2,19.4" fill="url(#bsk-lint-r-core)" stroke="#380e06" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="24" r="4.6" fill="#7c2d12" stroke="#fef08a" stroke-width="1.1"/>` +
    // Resolved merge checkmark inside central node
    `<path d="M21.8 24.1L23.4 25.8L26.6 22.2" stroke="#ffffff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // =========================================================================
  // 17. BARISTA (Brew — Support / support) — Office Cafe Alchemist
  // =========================================================================

  // barista.q — Espresso Shot (#c8864a): 3 arcing scalding caramel-espresso streams from brass portafilter + steam puffs
  'barista.q': skillCard(
    'barista-q',
    {
      bg0: '#29190d', bg1: '#170e07', bg2: '#090503',
      glow0: '#c8864a', glow1: '#fbbf24',
      rim0: '#fde68a', rim1: '#c8864a', rim2: '#78350f',
      cx: 23, cy: 23,
    },
    `<linearGradient id="bsk-barista-q-brass" x1="12" y1="8" x2="29" y2="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef3c7"/><stop offset="45%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-barista-q-jet" x1="20" y1="20" x2="40" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde68a"/><stop offset="45%" stop-color="#c8864a"/><stop offset="100%" stop-color="#451a03"/>` +
    `</linearGradient>`,
    // Three arcing scalding caramel-espresso jet streams (3-fan projectile)
    `<path d="M20.4 22.8C22.4 29.8 18.8 35.6 14.8 39.2" stroke="url(#bsk-barista-q-jet)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M23.8 22.2C28 28.4 28.6 34.4 26.8 39.6" stroke="url(#bsk-barista-q-jet)" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M26.6 20.4C32.8 23.6 37.2 28.4 39.6 34.4" stroke="url(#bsk-barista-q-jet)" stroke-width="3.2" stroke-linecap="round"/>` +
    // Golden crema specular streaks on jets
    `<path d="M20.6 23.6C22 28.8 19.6 33.4 16.6 36.8" stroke="#fef3c7" stroke-opacity="0.72" stroke-width="1" stroke-linecap="round"/>` +
    `<path d="M24 23C27.2 28.2 28 33 26.8 37.4" stroke="#fef3c7" stroke-opacity="0.78" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="M27.2 21C32.2 23.8 35.8 27.6 38 32" stroke="#fef3c7" stroke-opacity="0.72" stroke-width="1" stroke-linecap="round"/>` +
    // Portafilter shadow
    `<g transform="rotate(-26 20 15.5) translate(1.1 1.6)" opacity="0.58">` +
      `<rect x="6.5" y="12.2" width="10.2" height="3.8" rx="1.6" fill="#03060e"/>` +
      `<rect x="15.8" y="9.8" width="13.8" height="9.2" rx="2.2" fill="#03060e"/>` +
    `</g>` +
    // Sculpted mahogany handle & brass portafilter head + spout
    `<g transform="rotate(-26 20 15.5)">` +
      `<rect x="5.8" y="11.8" width="10.8" height="4.2" rx="1.8" fill="#5c240c" stroke="#1b0a04" stroke-width="1.15"/>` +
      `<path d="M7.4 13.1H14.8" stroke="#c8864a" stroke-opacity="0.65" stroke-width="0.9" stroke-linecap="round"/>` +
      `<rect x="15.6" y="9.2" width="14.2" height="9.4" rx="2.4" fill="url(#bsk-barista-q-brass)" stroke="#1b0a04" stroke-width="1.25"/>` +
      `<path d="M14.4 10.6H31" stroke="#fef3c7" stroke-width="1.8" stroke-linecap="round"/>` +
      `<path d="M20.4 18.6H25L24.2 22.2H21.2Z" fill="#d97706" stroke="#1b0a04" stroke-width="1"/>` +
    `</g>` +
    // Blinding ivory steam puffs along fan edge
    `<circle cx="35.8" cy="18.6" r="3.4" fill="#fffbeb" fill-opacity="0.78"/>` +
    `<circle cx="38.8" cy="21.2" r="2.5" fill="#fef3c7" fill-opacity="0.68"/>` +
    `<circle cx="11.6" cy="31.4" r="2.7" fill="#fffbeb" fill-opacity="0.72"/>` +
    `<circle cx="9.6" cy="34.2" r="1.9" fill="#fef3c7" fill-opacity="0.6"/>`
  ),

  // barista.w — Steamed Milk (#f5e6d3): Polished steel frothing pitcher pouring glowing ivory microfoam + emerald heal rings
  'barista.w': skillCard(
    'barista-w',
    {
      bg0: '#162424', bg1: '#0c1516', bg2: '#050a0b',
      glow0: '#f5e6d3', glow1: '#6ee7b7',
      rim0: '#fff7ed', rim1: '#f5e6d3', rim2: '#64748b',
      cx: 25, cy: 25,
    },
    `<linearGradient id="bsk-barista-w-steel" x1="8" y1="8" x2="26" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="#cbd5e1"/><stop offset="78%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-barista-w-foam" x1="14" y1="22" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#f5e6d3"/><stop offset="100%" stop-color="#d6b896"/>` +
    `</linearGradient>`,
    // Emerald-cream healing rings around lower microfoam pool
    `<ellipse cx="26.5" cy="34.6" rx="14.2" ry="5.6" fill="#34d399" fill-opacity="0.16" stroke="#6ee7b7" stroke-width="1.35"/>` +
    `<ellipse cx="26.5" cy="34.6" rx="9.8" ry="3.8" fill="url(#bsk-barista-w-foam)" stroke="#5c4430" stroke-width="1.05"/>` +
    // Latte-art microfoam rosetta swirl inside pool
    `<path d="M21 34.4C22.4 32.2 26.8 31.8 29.4 33.4C31.4 34.6 30.2 36.8 27.2 36.6C25 36.4 24.4 34.8 26.2 34.2" stroke="#9a7250" stroke-width="1.25" stroke-linecap="round"/>` +
    // Silky ivory stream pouring from spout into the swirl
    `<path d="M26.2 20.6C28.4 24.2 27.6 29.4 26.4 33.2" stroke="#3b2616" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M26.2 20.6C28.4 24.2 27.6 29.4 26.4 33.2" stroke="url(#bsk-barista-w-foam)" stroke-width="2.8" stroke-linecap="round"/>` +
    `<path d="M26.4 21.8C27.6 24.8 27.4 28.4 26.6 31.4" stroke="#ffffff" stroke-width="0.95" stroke-linecap="round"/>` +
    // Tilted polished stainless steel frothing pitcher
    `<g transform="rotate(34 17.5 16)">` +
      // Pitcher handle
      `<path d="M11.6 12C7.4 12.2 7.2 20.4 11.8 20.4" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round"/>` +
      `<path d="M11.6 12C7.4 12.2 7.2 20.4 11.8 20.4" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>` +
      // Pitcher body with pouring lip spout
      `<path d="M11.4 9.8H24.6L26.8 11.2L22.8 22.8C22.4 23.8 21.4 24.4 20.2 24.4H13.4C12.2 24.4 11.2 23.6 11.1 22.4L11.4 9.8Z" fill="url(#bsk-barista-w-steel)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
      `<path d="M14.2 12.2V22" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.6" stroke-linecap="round"/>` +
    `</g>` +
    // Emerald heal sparkles & cream haste wisps
    `<path d="M35.6 14.4L36.4 12.4L37.2 14.4L39.2 15.2L37.2 16L36.4 18L35.6 16L33.6 15.2Z" fill="#6ee7b7"/>` +
    `<path d="M11.2 29.8L11.9 28.2L12.6 29.8L14.2 30.5L12.6 31.2L11.9 32.8L11.2 31.2L9.6 30.5Z" fill="#fef3c7"/>` +
    `<path d="M33.2 24.8C36 24 38.2 25.4 39.2 27.6" stroke="#a7f3d0" stroke-opacity="0.7" stroke-width="1.3" stroke-linecap="round"/>`
  ),

  // barista.e — Syrup Spill (#ffb347): Tilted amber-gold syrup bottle splashing glistening honeycomb slow puddle
  'barista.e': skillCard(
    'barista-e',
    {
      bg0: '#2d1b07', bg1: '#190f04', bg2: '#0a0602',
      glow0: '#ffb347', glow1: '#f59e0b',
      rim0: '#fef08a', rim1: '#ffb347', rim2: '#92400e',
      cx: 24, cy: 26,
    },
    `<linearGradient id="bsk-barista-e-pool" x1="8" y1="27" x2="40" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde047"/><stop offset="48%" stop-color="#ffb347"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-barista-e-bot" x1="8" y1="8" x2="27" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef3c7"/><stop offset="45%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>`,
    // Thick glistening amber-gold caramel puddle shadow & splash silhouette
    `<path d="M8.6 34.4C8.4 30.2 14.2 28.4 19.6 29C22.4 26.8 29.4 27 32.2 29.6C37.4 29.8 40.6 32.6 39.6 36.2C38.6 39.6 33.2 41.2 27.6 40.4C24.2 42 16.8 41.6 13.8 39.4C10.2 38.8 8.8 36.8 8.6 34.4Z" fill="#03060e" opacity="0.58"/>` +
    `<path d="M8 33.4C7.8 29.2 13.6 27.4 19 28C21.8 25.8 28.8 26 31.6 28.6C36.8 28.8 40 31.6 39 35.2C38 38.6 32.6 40.2 27 39.4C23.6 41 16.2 40.6 13.2 38.4C9.6 37.8 8.2 35.8 8 33.4Z" fill="url(#bsk-barista-e-pool)" stroke="#451a03" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Subtle honeycomb cells & trapped dark boot-print silhouette inside sticky puddle
    `<polygon points="16.4,32.6 18.8,31.6 21.2,32.6 21.2,35 18.8,36 16.4,35" stroke="#fffbeb" stroke-opacity="0.45" stroke-width="0.9"/>` +
    `<polygon points="21.4,35.2 23.8,34.2 26.2,35.2 26.2,37.6 23.8,38.6 21.4,37.6" stroke="#fffbeb" stroke-opacity="0.45" stroke-width="0.9"/>` +
    `<ellipse cx="31.2" cy="34.2" rx="3.4" ry="1.9" transform="rotate(-14 31.2 34.2)" fill="#78350f" fill-opacity="0.52"/>` +
    `<ellipse cx="35.2" cy="33.2" rx="1.6" ry="1.3" fill="#78350f" fill-opacity="0.52"/>` +
    // Glossy specular puddle highlights
    `<path d="M12.2 32.2C14.2 30.8 17.6 30.6 19.6 31.2" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.35" stroke-linecap="round"/>` +
    // Thick caramel syrup ribbon pouring from bottle
    `<path d="M26 20.8C27.2 24.4 26 28.4 24.8 31.2" stroke="#451a03" stroke-width="4.6" stroke-linecap="round"/>` +
    `<path d="M26 20.8C27.2 24.4 26 28.4 24.8 31.2" stroke="#ffb347" stroke-width="2.9" stroke-linecap="round"/>` +
    `<path d="M26 21.6C26.8 24.4 26 27.2 25.2 29.4" stroke="#fef9c3" stroke-width="1" stroke-linecap="round"/>` +
    // Tilted amber glass syrup bottle
    `<g transform="rotate(42 18 14.5)">` +
      `<rect x="11" y="7.6" width="11.6" height="14.2" rx="2.8" fill="url(#bsk-barista-e-bot)" stroke="#291204" stroke-width="1.2"/>` +
      `<rect x="13" y="11.2" width="7.6" height="6.2" rx="1" fill="#fffbeb" stroke="#92400e" stroke-width="0.75"/>` +
      `<path d="M14.4 13.4H19.2M14.4 15.4H18" stroke="#b45309" stroke-width="1.1" stroke-linecap="round"/>` +
      `<rect x="14.6" y="21.6" width="4.4" height="3.8" rx="1" fill="#fde68a" stroke="#291204" stroke-width="1"/>` +
    `</g>` +
    // Flying splash droplets
    `<circle cx="34.4" cy="24.2" r="1.7" fill="#fde047" stroke="#78350f" stroke-width="0.7"/>` +
    `<circle cx="11.8" cy="25.2" r="1.4" fill="#ffb347"/>`
  ),

  // barista.r — Serve (#7ed957, Ult): Gleaming brass-emerald cafe service bell atop tri-color latte tray
  'barista.r': ultCard(
    'barista-r',
    {
      bg0: '#102919', bg1: '#09180f', bg2: '#040a07',
      glow0: '#7ed957', glow1: '#fbbf24',
      halo: '#7ed957', accent: '#7ed957', accent2: '#f59e0b',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-barista-r-bell" x1="14" y1="12" x2="34" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="38%" stop-color="#facc15"/><stop offset="76%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-barista-r-tray" x1="8" y1="30" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#4ade80"/><stop offset="50%" stop-color="#15803d"/><stop offset="100%" stop-color="#052e16"/>` +
    `</linearGradient>`,
    // Gleaming ringing soundwave arcs around bell
    `<path d="M11.6 15.6C9.6 18.2 9.6 21.8 11.6 24.4M8.4 13.4C5.8 17.2 5.8 22.8 8.4 26.6" stroke="#fef08a" stroke-width="1.45" stroke-linecap="round"/>` +
    `<path d="M36.4 15.6C38.4 18.2 38.4 21.8 36.4 24.4M39.6 13.4C42.2 17.2 42.2 22.8 39.6 26.6" stroke="#86efac" stroke-width="1.45" stroke-linecap="round"/>` +
    // Cafe serving tray & glowing tri-color mix aura (espresso #c8864a, milk #f5e6d3, syrup #ffb347)
    `<ellipse cx="24" cy="35.6" rx="16.8" ry="6.2" fill="#03060e" opacity="0.62"/>` +
    `<ellipse cx="24" cy="34.2" rx="16.4" ry="5.8" fill="url(#bsk-barista-r-tray)" stroke="#fef08a" stroke-width="1.25"/>` +
    // Tri-color latte mix swirl arcs on tray surface
    `<path d="M12.2 34.4C15.2 37 20.6 37.8 25.4 37.2" stroke="#c8864a" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M19.8 31.2C24.4 30.2 31.8 31.2 35.4 33.8" stroke="#f5e6d3" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M26.2 36.8C30.8 36.4 34.4 35.4 36.4 33.8" stroke="#ffb347" stroke-width="2.2" stroke-linecap="round"/>` +
    // Bell base & dome shadow
    `<ellipse cx="24" cy="31.2" rx="11.6" ry="3.2" fill="#064e3b" stroke="#fde68a" stroke-width="1.1"/>` +
    // Top plunger stem & chrome strike button
    `<rect x="22.8" y="10.2" width="2.4" height="4.2" fill="#e2e8f0" stroke="#241304" stroke-width="0.8"/>` +
    `<ellipse cx="24" cy="10" rx="3.4" ry="1.5" fill="#ffffff" stroke="#78350f" stroke-width="0.95"/>` +
    // Sculpted brass service bell dome
    `<path d="M13.6 29.8C13.6 20.4 17.8 14.2 24 14.2C30.2 14.2 34.4 20.4 34.4 29.8Z" fill="url(#bsk-barista-r-bell)" stroke="#241304" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Emerald trim band & curved metallic specular glare
    `<path d="M13.6 28.6C17.8 30.2 30.2 30.2 34.4 28.6" stroke="#7ed957" stroke-width="1.9" stroke-linecap="round"/>` +
    `<path d="M17.2 25.6C17.8 20.4 20.2 17.2 22.8 16.4" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.9" stroke-linecap="round"/>` +
    // Bell chime star sparkle at top
    `<path d="M23.3 6.8L24 5.4L24.7 6.8L26.1 7.5L24.7 8.2L24 9.6L23.3 8.2L21.9 7.5Z" fill="#fef08a"/>`
  ),

  // =========================================================================
  // 18. ONCALL (Pager — Jungler / jungle) — 3 A.M. Incident Responder
  // =========================================================================

  // oncall.q — Ping (#ff5252): Blazing crimson radar-signal chevron lunging on sonar arcs toward pinged red target dot
  'oncall.q': skillCard(
    'oncall-q',
    {
      bg0: '#2d0c12', bg1: '#19070b', bg2: '#0a0305',
      glow0: '#ff5252', glow1: '#fb7185',
      rim0: '#fecaca', rim1: '#ff5252', rim2: '#991b1b',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-oncall-q-chev" x1="12" y1="32" x2="31" y2="15" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#dc2626"/><stop offset="50%" stop-color="#ff5252"/><stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-oncall-q-dot" cx="35.5" cy="12.5" r="7" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#ff5252"/><stop offset="100%" stop-color="#dc2626" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Pinged crimson target dot & sonar rings at upper-right
    `<circle cx="35.5" cy="12.5" r="7" fill="url(#bsk-oncall-q-dot)"/>` +
    `<circle cx="35.5" cy="12.5" r="6.4" stroke="#ff5252" stroke-opacity="0.72" stroke-width="1.2"/>` +
    `<circle cx="35.5" cy="12.5" r="3.4" fill="#ef4444" stroke="#ffffff" stroke-width="1.1"/>` +
    `<path d="M35.5 4.6V7.4M35.5 17.6V20.4M27.6 12.5H30.4M40.6 12.5H43.4" stroke="#fecaca" stroke-width="1.15" stroke-linecap="round"/>` +
    // Trailing glowing sonar arcs from lower-left
    `<path d="M8.6 31.2C11.4 31.8 14.6 34.4 16.2 38.4" stroke="#ff5252" stroke-opacity="0.48" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M12.4 26.8C16.2 27.6 20 30.8 21.8 35.6" stroke="#fb7185" stroke-opacity="0.72" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M7.8 39.2L21.2 26.4" stroke="#ff5252" stroke-opacity="0.6" stroke-width="2.4" stroke-linecap="round"/>` +
    // Lunging radar-signal chevron shadow & blade
    `<path d="M12.6 25.4L30.8 18.2L23.4 36.2L21.6 27.6Z" fill="#03060e" opacity="0.6"/>` +
    `<path d="M11.6 24L30 16.8L22.6 35L20.8 26.2Z" fill="url(#bsk-oncall-q-chev)" stroke="#24050a" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M15.4 24L27.4 19.2" stroke="#ffffff" stroke-opacity="0.86" stroke-width="1.35" stroke-linecap="round"/>` +
    // Lunge spark motes
    `<path d="M14.2 14.8L14.9 13.2L15.6 14.8L17.2 15.5L15.6 16.2L14.9 17.8L14.2 16.2L12.6 15.5Z" fill="#fecaca"/>` +
    `<circle cx="32.4" cy="31.2" r="1.3" fill="#ff5252"/>`
  ),

  // oncall.w — Page Everyone (#ffb347): Vibrating amber-red 3 a.m. belt pager firing piercing neon alert waveform
  'oncall.w': skillCard(
    'oncall-w',
    {
      bg0: '#2d1708', bg1: '#190d05', bg2: '#0a0502',
      glow0: '#ffb347', glow1: '#ff5252',
      rim0: '#fde68a', rim1: '#ffb347', rim2: '#b45309',
      cx: 22, cy: 24,
    },
    `<linearGradient id="bsk-oncall-w-body" x1="7" y1="14" x2="23" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/><stop offset="50%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090d16"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-oncall-w-lcd" x1="9" y1="18" x2="20" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#ffb347"/><stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-oncall-w-wave" x1="21" y1="22" x2="43" y2="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#ffb347"/><stop offset="100%" stop-color="#ff3b3b"/>` +
    `</linearGradient>`,
    // Flashing SEV-1 crimson alert rings on the right
    `<circle cx="36.4" cy="22.8" r="7.4" stroke="#ff5252" stroke-opacity="0.48" stroke-width="1.25" stroke-dasharray="3.5 2"/>` +
    `<circle cx="36.4" cy="22.8" r="4" fill="#ff5252" fill-opacity="0.24" stroke="#fef08a" stroke-width="1.1"/>` +
    // Long piercing neon alert ECG waveform firing across card
    `<path d="M20.6 22.8H25.2L27.2 15.2L29.8 30.8L32.4 17.6L34.4 25.4L36.6 22.8H42.2" stroke="#240903" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M20.6 22.8H25.2L27.2 15.2L29.8 30.8L32.4 17.6L34.4 25.4L36.6 22.8H42.2" stroke="url(#bsk-oncall-w-wave)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polygon points="43.6,22.8 39.8,20.4 39.8,25.2" fill="#fef08a"/>` +
    // Vibration motion lines around belt pager
    `<path d="M6.4 14.4C5.4 16.4 5.4 19 6.4 21M8.2 11.4L10.6 9.6M18.4 34.4L20.4 36.6" stroke="#fde047" stroke-width="1.35" stroke-linecap="round"/>` +
    // Rugged 3 a.m. belt pager shadow & body
    `<g transform="rotate(-8 15 24)">` +
      `<rect x="8.6" y="15.8" width="14.6" height="18.6" rx="2.8" fill="#03060e" opacity="0.62"/>` +
      `<rect x="7.6" y="14.4" width="14.6" height="18.6" rx="2.8" fill="url(#bsk-oncall-w-body)" stroke="#ffb347" stroke-width="1.25"/>` +
      // Glowing backlit amber-red LCD screen
      `<rect x="9.6" y="17" width="10.6" height="7.4" rx="1.2" fill="url(#bsk-oncall-w-lcd)" stroke="#0f172a" stroke-width="0.9"/>` +
      // Urgent alert bar & flashing P1 / exclamation icon on screen
      `<path d="M11.6 20.6H16.4" stroke="#7f1d1d" stroke-width="1.6" stroke-linecap="round"/>` +
      `<path d="M18.2 18.6V21.2" stroke="#dc2626" stroke-width="1.5" stroke-linecap="round"/>` +
      `<circle cx="18.2" cy="22.8" r="0.75" fill="#dc2626"/>` +
      // Rubberized pager buttons & crimson alarm LED
      `<circle cx="11.4" cy="28.4" r="1.6" fill="#ff3b3b" stroke="#fef08a" stroke-width="0.7"/>` +
      `<rect x="14.6" y="27.2" width="5.2" height="2.4" rx="1.1" fill="#94a3b8"/>` +
    `</g>` +
    // Alert pulse sparks
    `<path d="M35.6 11.4L36.3 9.8L37 11.4L38.6 12.1L37 12.8L36.3 14.4L35.6 12.8L34 12.1Z" fill="#ff5252"/>` +
    `<circle cx="35.6" cy="34.4" r="1.25" fill="#fde047"/>`
  ),

  // oncall.e — Postmortem (#ffffff): Stark white incident-report clipboard bursting open with violet-red fear shockwaves
  'oncall.e': skillCard(
    'oncall-e',
    {
      bg0: '#1f132e', bg1: '#120a1c', bg2: '#07040d',
      glow0: '#ffffff', glow1: '#e11d48',
      rim0: '#ffffff', rim1: '#c4b5fd', rim2: '#4c1d95',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-oncall-e-sheet" x1="13" y1="10" x2="35" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="68%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#cbd5e1"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-oncall-e-panic" x1="8" y1="12" x2="40" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#c084fc"/><stop offset="50%" stop-color="#f43f5e"/><stop offset="100%" stop-color="#a855f7"/>` +
    `</linearGradient>`,
    // Eerie jagged violet-red fear panic shockwaves radiating outward
    `<path d="M7.6 16.2L10.8 18.4L7.4 22.4L11.2 25.4L8.2 30.2M40.4 16.2L37.2 18.4L40.6 22.4L36.8 25.4L39.8 30.2" stroke="url(#bsk-oncall-e-panic)" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M10.4 11.4L13.2 13.8M37.6 11.4L34.8 13.8M10.2 35.6L13.2 33.4M37.8 35.6L34.8 33.4" stroke="#f43f5e" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/>` +
    // Clipboard drop shadow & backing board
    `<rect x="13.8" y="11" width="22.6" height="28.6" rx="2.6" fill="#03060e" opacity="0.62"/>` +
    `<rect x="12.6" y="9.8" width="22.8" height="28.6" rx="2.6" fill="#334155" stroke="#0b0614" stroke-width="1.25"/>` +
    // Stark bone-white incident-report page
    `<rect x="14.6" y="12.2" width="18.8" height="24" rx="1.4" fill="url(#bsk-oncall-e-sheet)" stroke="#1e293b" stroke-width="0.9"/>` +
    // Gunmetal clipboard top clamp
    `<rect x="18.2" y="7.8" width="11.6" height="5" rx="1.6" fill="#94a3b8" stroke="#0b0614" stroke-width="1.15"/>` +
    `<circle cx="24" cy="10.2" r="1.2" fill="#0f172a"/>` +
    // Crimson INCIDENT header & report lines
    `<rect x="16.8" y="14.6" width="14.4" height="3.2" rx="0.8" fill="#e11d48"/>` +
    `<path d="M17.2 21H23.2M17.2 24.2H21.8M17.2 31.8H29.8" stroke="#64748b" stroke-width="1.3" stroke-linecap="round"/>` +
    // Glowing crimson-violet fracture bursting out of the center of the report
    `<polygon points="24,18.8 26.8,23.2 31.4,22.4 27.6,26.4 29.8,30.6 24.4,28.4 19.6,30.4 21.8,26 18.8,22.6 22.8,23.2" fill="#e11d48" stroke="#4c1d95" stroke-width="1" stroke-linejoin="round"/>` +
    // Stark white panic exclamation inside fracture
    `<path d="M24 21.6V25.6" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>` +
    `<circle cx="24" cy="27.8" r="1.1" fill="#ffffff"/>`
  ),

  // oncall.r — Rollback (#ff1744, Ult): Ruby-gold double-rewind (<<) server-rack time dial + emerald-crimson restore wave
  'oncall.r': ultCard(
    'oncall-r',
    {
      bg0: '#300816', bg1: '#1a040c', bg2: '#0a0205',
      glow0: '#ff1744', glow1: '#34d399',
      halo: '#ff1744', accent: '#ff1744', accent2: '#34d399',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-oncall-r-wave" x1="8" y1="10" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#34d399"/><stop offset="50%" stop-color="#fef08a"/><stop offset="100%" stop-color="#ff1744"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-oncall-r-rew" x1="14" y1="16" x2="34" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#fef08a"/><stop offset="100%" stop-color="#ff1744"/>` +
    `</linearGradient>`,
    // Subtle dark server-rack LED bezel slots behind time dial
    `<rect x="13.2" y="13.2" width="21.6" height="21.6" rx="10.8" fill="#120710" stroke="#475569" stroke-width="1"/>` +
    `<path d="M16.2 18.8H31.8M16.2 24H31.8M16.2 29.2H31.8" stroke="#334155" stroke-opacity="0.7" stroke-width="1.1"/>` +
    `<circle cx="17.8" cy="18.8" r="0.9" fill="#34d399"/><circle cx="17.8" cy="29.2" r="0.9" fill="#ff5252"/>` +
    // Concentric counter-clockwise emerald-to-crimson restoration rewind ring
    `<path d="M11.8 18.2A13.6 13.6 0 1 0 24 10.4" stroke="url(#bsk-oncall-r-wave)" stroke-width="2.6" stroke-linecap="round"/>` +
    // Counter-clockwise rewind arrowhead at top-left
    `<polygon points="10.2,21.2 9.4,15.6 14.8,17.8" fill="#6ee7b7" stroke="#06281c" stroke-width="0.75" stroke-linejoin="round"/>` +
    // Outer dial chronometer tick marks
    `<path d="M24 7.6V9.6M24 38.4V40.4M7.6 24H9.6M38.4 24H40.4" stroke="#fef08a" stroke-width="1.35" stroke-linecap="round"/>` +
    // Double-rewind (<<) shadow
    `<g transform="translate(1 1.5)" opacity="0.62">` +
      `<polygon points="24.2,17.4 14.8,24 24.2,30.6 24.2,26.6 20.4,24 24.2,21.4" fill="#03060e"/>` +
      `<polygon points="33.4,17.4 24,24 33.4,30.6 33.4,26.6 29.6,24 33.4,21.4" fill="#03060e"/>` +
    `</g>` +
    // Bold sculpted ruby-gold-and-white double-rewind (<<) chevrons
    `<polygon points="23.6,16.6 14.2,24 23.6,31.4 23.6,27 19.6,24 23.6,21" fill="url(#bsk-oncall-r-rew)" stroke="#2b040c" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<polygon points="33,16.6 23.6,24 33,31.4 33,27 29,24 33,21" fill="url(#bsk-oncall-r-rew)" stroke="#2b040c" stroke-width="1.2" stroke-linejoin="round"/>` +
    // Crisp specular edge highlights on chevrons
    `<path d="M16.2 24L22.2 19.2M25.6 24L31.6 19.2" stroke="#ffffff" stroke-opacity="0.88" stroke-width="1.1" stroke-linecap="round"/>` +
    // Emerald health-restoration sparkles
    `<path d="M35.6 12.6L36.3 11L37 12.6L38.6 13.3L37 14L36.3 15.6L35.6 14L34 13.3Z" fill="#6ee7b7"/>` +
    `<circle cx="12.2" cy="34.8" r="1.35" fill="#fef08a"/>`
  ),
};

// src/three/hud/skill-icons-b4.js - Painted full-color MOBA champion skill emblems (Batch 4: 24 skills).
// Champions 19-24: lex, closer, growth, wire, indie, mod (Q/W/E standard frames, R ornate ultimate frames).
// Coordinate space 48x48, unique bsk-<champ>-<slot>-* defs IDs, no SVG filter elements, zero raw Unicode emojis.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

function skillCard(key, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, rim0, rim1, rim2, cx = 24, cy = 23 } = palette;
  return (
    `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bsk-${key}-bg" x1="3" y1="2" x2="45" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="54%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-${key}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.56"/>` +
    `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.22"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${rim0}"/>` +
    `<stop offset="50%" stop-color="${rim1}"/>` +
    `<stop offset="100%" stop-color="${rim2}"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-bevel" x1="3" y1="3" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>` +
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
  const { bg0, bg1, bg2, glow0, glow1, accent0, accent1, haloCol, cx = 24, cy = 24 } = palette;
  const pip = (x, y) =>
    `<polygon points="${x},${y - 3.1} ${x + 3.1},${y} ${x},${y + 3.1} ${x - 3.1},${y}" fill="${haloCol}" fill-opacity="0.38"/>` +
    `<polygon points="${x},${y - 2.1} ${x + 2.1},${y} ${x},${y + 2.1} ${x - 2.1},${y}" fill="url(#bsk-${key}-pip)" stroke="#fef9c3" stroke-width="0.55"/>` +
    `<circle cx="${x}" cy="${y}" r="0.7" fill="#ffffff"/>`;

  return (
    `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bsk-${key}-bg" x1="3" y1="2" x2="45" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="52%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-${key}-glow" cx="${cx}" cy="${cy}" r="22.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.62"/>` +
    `<stop offset="54%" stop-color="${glow1}" stop-opacity="0.26"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${accent0}"/>` +
    `<stop offset="26%" stop-color="#fef08a"/>` +
    `<stop offset="52%" stop-color="#fbbf24"/>` +
    `<stop offset="76%" stop-color="${accent1}"/>` +
    `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-bevel" x1="45" y1="3" x2="3" y2="45" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.72"/>` +
    `<stop offset="50%" stop-color="${accent0}" stop-opacity="0.46"/>` +
    `<stop offset="100%" stop-color="#fbbf24" stop-opacity="0.66"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-pip" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="#fef08a"/>` +
    `<stop offset="55%" stop-color="#fbbf24"/>` +
    `<stop offset="100%" stop-color="${accent0}"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="${haloCol}" stroke-opacity="0.32" stroke-width="1"/>` +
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

export const SKILL_ICONS_B4 = {
  // =========================================================================
  // 19. LEX (Juggernaut / Top) - Legal Counsel
  // =========================================================================

  // lex.q - Cross-Examination: razor-edged golden legal brief sheets fanning in a slash cone + crimson bleed droplets
  'lex.q': skillCard(
    'lex-q',
    {
      bg0: '#2b1e08', bg1: '#181005', bg2: '#090603',
      glow0: '#d4af37', glow1: '#dc2626',
      rim0: '#fef08a', rim1: '#d4af37', rim2: '#78350f',
      cx: 26, cy: 23,
    },
    `<linearGradient id="bsk-lex-q-cone" x1="8" y1="36" x2="41" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f59e0b" stop-opacity="0.06"/>` +
      `<stop offset="55%" stop-color="#fde047" stop-opacity="0.34"/>` +
      `<stop offset="100%" stop-color="#fffbeb" stop-opacity="0.88"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-q-sheet1" x1="12" y1="12" x2="30" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="45%" stop-color="#fde68a"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-q-sheet2" x1="17" y1="16" x2="38" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef3c7"/><stop offset="50%" stop-color="#d4af37"/><stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-q-bleed" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" stop-color="#ff6b6b"/><stop offset="55%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>`,
    // Sweeping razor slash cone backdrop
    `<path d="M8.5 34.5L15.5 10.5C25.5 9 35.5 13.5 41.2 22.8C35.2 29.8 25.5 35.5 8.5 34.5Z" fill="url(#bsk-lex-q-cone)"/>` +
    `<path d="M15.8 10.5C26.2 9.4 35.6 14 41.2 22.8" stroke="#fffbeb" stroke-width="1.8" stroke-linecap="round"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.56">` +
      `<path d="M12.5 31.5L17 11.5L27.5 13.8L22.8 33.8Z" fill="#03060e"/>` +
      `<path d="M14.5 33L25.8 14.5L35.2 20L23.8 38.2Z" fill="#03060e"/>` +
      `<path d="M16 35.2L31 23.2L38.2 31.2L22.5 40.5Z" fill="#03060e"/>` +
    `</g>` +
    // Back brief sheet
    `<path d="M16 35.2L31.4 23.4L38.4 31.4L22.5 40.2Z" fill="url(#bsk-lex-q-sheet2)" stroke="#261304" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M23.5 33.2L32.8 27.2M25.4 35.6L34.5 29.8" stroke="#78350f" stroke-opacity="0.72" stroke-width="1.05" stroke-linecap="round"/>` +
    // Mid brief sheet
    `<path d="M14.2 33.2L25.6 14.4L35.2 20L23.6 38.2Z" fill="url(#bsk-lex-q-sheet1)" stroke="#261304" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M23.6 21.8L30.8 25.8M21.8 25L29 29M20 28.2L26.8 32" stroke="#92400e" stroke-opacity="0.78" stroke-width="1.1" stroke-linecap="round"/>` +
    // Leading razor brief sheet
    `<path d="M12.4 31.4L17 11.2L27.6 13.6L22.8 33.8Z" fill="url(#bsk-lex-q-sheet1)" stroke="#261304" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M18.6 16.5L24.5 17.8M17.8 20L23.7 21.3M17 23.6L22.6 24.8" stroke="#78350f" stroke-opacity="0.8" stroke-width="1.15" stroke-linecap="round"/>` +
    `<path d="M17.4 11.8L27.2 14" stroke="#ffffff" stroke-opacity="0.88" stroke-width="1" stroke-linecap="round"/>` +
    // Razor crescent glint across fanned edges
    `<path d="M11 33.8C22 33 32.8 26.8 39.8 18.2" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round"/>` +
    // Crimson ink-bleed droplets (+2 bleed)
    `<path d="M37 11.2C37 11.2 40.5 14.8 40.5 16.8C40.5 18.6 38.9 19.9 37 19.9C35.1 19.9 33.5 18.6 33.5 16.8C33.5 14.8 37 11.2 37 11.2Z" fill="url(#bsk-lex-q-bleed)" stroke="#2a0606" stroke-width="1"/>` +
    `<circle cx="36.1" cy="16.4" r="1.05" fill="#fecaca" opacity="0.85"/>` +
    `<path d="M39.2 33.6C39.2 33.6 41.6 36.2 41.6 37.6C41.6 38.9 40.5 39.8 39.2 39.8C37.9 39.8 36.8 38.9 36.8 37.6C36.8 36.2 39.2 33.6 39.2 33.6Z" fill="url(#bsk-lex-q-bleed)" stroke="#2a0606" stroke-width="0.9"/>` +
    `<circle cx="32.4" cy="10.4" r="1.4" fill="#ef4444"/>`
  ),

  // lex.w - Exhibit A: gilded yellow "A" evidence tent marker pinned to crimson-ringed floor trap
  'lex.w': skillCard(
    'lex-w',
    {
      bg0: '#2d1c09', bg1: '#190e06', bg2: '#090503',
      glow0: '#ffe08a', glow1: '#dc2626',
      rim0: '#fef9c3', rim1: '#ffe08a', rim2: '#b45309',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-lex-w-front" x1="15" y1="12" x2="31" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="40%" stop-color="#ffe08a"/><stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-w-side" x1="27" y1="12" x2="37" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d4af37"/><stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-w-pin" x1="20" y1="7" x2="27" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff6b6b"/><stop offset="60%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>`,
    // Crimson floor trap ring
    `<ellipse cx="24" cy="34.5" rx="16.5" ry="6.2" fill="#7f1d1d" fill-opacity="0.34" stroke="#ef4444" stroke-width="1.5"/>` +
    `<ellipse cx="24" cy="34.5" rx="12.2" ry="4.2" stroke="#fca5a5" stroke-opacity="0.65" stroke-width="1" stroke-dasharray="3.2 2.4"/>` +
    `<path d="M9.5 34.5H12.5M35.5 34.5H38.5M24 28.6V30.6M24 38.4V40.4" stroke="#ff6b6b" stroke-width="1.3" stroke-linecap="round"/>` +
    // Drop shadow for tent marker
    `<path d="M13.5 35.2L19.5 14L31.5 14.5L36.5 33.8Z" fill="#03060e" opacity="0.56"/>` +
    // Side fold of evidence tent
    `<path d="M27.6 12.2L31.8 13.2L36 32.6L29.6 34.2L27.6 12.2Z" fill="url(#bsk-lex-w-side)" stroke="#241204" stroke-width="1.2" stroke-linejoin="round"/>` +
    // Front gilded face of evidence tent
    `<path d="M18.2 12.2H27.8L31.2 34.4H12.4L18.2 12.2Z" fill="url(#bsk-lex-w-front)" stroke="#241204" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M19.4 13.6H26.6" stroke="#ffffff" stroke-opacity="0.88" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="M14.4 32.5H29.4" stroke="#92400e" stroke-opacity="0.55" stroke-width="1.2" stroke-linecap="round"/>` +
    // Crisp vector "A" letterform engraved on tent face
    `<path d="M17.8 29.2L22.2 17.4L26.2 29.2M19.3 25.5H24.9" stroke="#241204" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M17.8 29.2L22.2 17.4L26.2 29.2M19.3 25.5H24.9" stroke="#7f1d1d" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Crimson thumbtack pin at top crest
    `<path d="M23.2 12.6V10" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="23.2" cy="9.4" r="3" fill="url(#bsk-lex-w-pin)" stroke="#290707" stroke-width="1.05"/>` +
    `<circle cx="22.3" cy="8.5" r="0.9" fill="#fecaca"/>` +
    // Bleed threat sparks near trap perimeter
    `<path d="M9.6 24.4L11 26.8C11 27.6 10.4 28.2 9.6 28.2C8.8 28.2 8.2 27.6 8.2 26.8L9.6 24.4Z" fill="#ef4444" stroke="#2b0606" stroke-width="0.8"/>` +
    `<path d="M38.6 23.6L40 26C40 26.8 39.4 27.4 38.6 27.4C37.8 27.4 37.2 26.8 37.2 26L38.6 23.6Z" fill="#ef4444" stroke="#2b0606" stroke-width="0.8"/>`
  ),

  // lex.e - Subpoena: wax-sealed golden-navy subpoena envelope rocketing along sharp dash trail
  'lex.e': skillCard(
    'lex-e',
    {
      bg0: '#101b36', bg1: '#0a1124', bg2: '#050812',
      glow0: '#c9a227', glow1: '#ef4444',
      rim0: '#fde68a', rim1: '#c9a227', rim2: '#1e3a8a',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-lex-e-trail" x1="5" y1="42" x2="29" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#c9a227" stop-opacity="0"/>` +
      `<stop offset="60%" stop-color="#fde047" stop-opacity="0.55"/>` +
      `<stop offset="100%" stop-color="#fffbeb" stop-opacity="0.95"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-e-env" x1="15" y1="14" x2="39" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#2c4478"/><stop offset="55%" stop-color="#172554"/><stop offset="100%" stop-color="#0b132b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-e-gold" x1="16" y1="11" x2="40" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#c9a227"/><stop offset="100%" stop-color="#854d0e"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-lex-e-wax" cx="40%" cy="35%" r="65%">` +
      `<stop offset="0%" stop-color="#ff7a7a"/><stop offset="55%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</radialGradient>`,
    // Sharp dash wind trails from lower-left
    `<path d="M5.8 39.8L22 25.8M9.5 41.8L25.5 28M6.5 32.5L17.2 23.2" stroke="url(#bsk-lex-e-trail)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M8.5 37.6L20.4 27.6" stroke="#ef4444" stroke-opacity="0.72" stroke-width="1.3" stroke-linecap="round"/>` +
    // Drop shadow
    `<g transform="translate(1.3 1.9) rotate(-25 27 22)" opacity="0.58">` +
      `<rect x="14.5" y="13.5" width="25" height="17" rx="2.4" fill="#03060e"/>` +
    `</g>` +
    // Tilted rocketing golden-navy subpoena envelope
    `<g transform="rotate(-25 27 22)">` +
      `<rect x="14.5" y="13.5" width="25" height="17" rx="2.4" fill="url(#bsk-lex-e-env)" stroke="url(#bsk-lex-e-gold)" stroke-width="1.6"/>` +
      `<path d="M15.6 14.5L27 23.4L38.4 14.5" fill="#1e3a8a" fill-opacity="0.65" stroke="url(#bsk-lex-e-gold)" stroke-width="1.35" stroke-linejoin="round"/>` +
      `<path d="M15.8 29.4L22.8 22.8M38.2 29.4L31.2 22.8" stroke="#c9a227" stroke-opacity="0.55" stroke-width="1"/>` +
      // Crimson wax seal with breaking golden crack
      `<circle cx="27" cy="22.8" r="4.6" fill="url(#bsk-lex-e-wax)" stroke="#2a0606" stroke-width="1.1"/>` +
      `<circle cx="27" cy="22.8" r="3" stroke="#fca5a5" stroke-opacity="0.6" stroke-width="0.7"/>` +
      `<path d="M25 20.6L27.2 22.8L26.2 24.4L28.6 25.6" stroke="#fef08a" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>` +
    // Seal-break crimson & gold sparks ahead of impact
    `<path d="M36.5 9.2L37.4 7.2L38.3 9.2L40.3 10.1L38.3 11L37.4 13L36.5 11L34.5 10.1Z" fill="#fef08a"/>` +
    `<circle cx="40.8" cy="17.8" r="1.4" fill="#ff5a5a"/>` +
    `<circle cx="31.5" cy="8.5" r="1.15" fill="#ef4444"/>`
  ),

  // lex.r - Closing Argument (ULT): mahogany courtroom gavel smashing crimson legal scales + true-damage fissures
  'lex.r': ultCard(
    'lex-r',
    {
      bg0: '#330b10', bg1: '#1a060a', bg2: '#0a0305',
      glow0: '#ff5a5a', glow1: '#f59e0b',
      accent0: '#ff5a5a', accent1: '#fde047', haloCol: '#ff5a5a',
      cx: 25, cy: 26,
    },
    `<linearGradient id="bsk-lex-r-wood" x1="15" y1="10" x2="33" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#c2410c"/><stop offset="48%" stop-color="#7c2d12"/><stop offset="100%" stop-color="#3b0d0c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-r-gold" x1="12" y1="8" x2="36" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-lex-r-handle" x1="9" y1="10" x2="23" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ea580c"/><stop offset="60%" stop-color="#9a3412"/><stop offset="100%" stop-color="#431407"/>` +
    `</linearGradient>`,
    // Detonating crimson true-damage floor fissures & shock ring
    `<ellipse cx="25" cy="36.2" rx="15.8" ry="4.8" fill="#dc2626" fill-opacity="0.28" stroke="#ff5a5a" stroke-width="1.3"/>` +
    `<path d="M24.8 34.4L13.5 39.2M24.8 34.4L36.8 38.8M24.8 34.4L20.5 41.2M24.8 34.4L31.4 41" stroke="#fecaca" stroke-width="1.35" stroke-linecap="round"/>` +
    `<path d="M13.5 39.2L10 37.5M36.8 38.8L40.4 36.8" stroke="#ff5a5a" stroke-width="1.1" stroke-linecap="round"/>` +
    // Tilted crimson-gold legal scales jolting on impact
    `<path d="M12.5 31.8L37.5 30.2" stroke="url(#bsk-lex-r-gold)" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M11 32.2L15.8 32.2C15.5 35 11.3 35 11 32.2Z" fill="#ef4444" stroke="#fef08a" stroke-width="0.85"/>` +
    `<path d="M34.2 30.6L39 30.6C38.7 33.4 34.5 33.4 34.2 30.6Z" fill="#ef4444" stroke="#fef08a" stroke-width="0.85"/>` +
    `<path d="M24.8 31.2V36.8M20.2 37.2H29.4" stroke="url(#bsk-lex-r-gold)" stroke-width="2" stroke-linecap="round"/>` +
    // Drop shadow for gavel
    `<g transform="translate(1.2 1.8) rotate(32 26 20)" opacity="0.58">` +
      `<rect x="17.5" y="10.5" width="16" height="10.5" rx="2.4" fill="#03060e"/>` +
    `</g>` +
    // Gavel handle angled upper-left
    `<path d="M11 11.2L24.5 21.8" stroke="#1e0705" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M11 11.2L24.5 21.8" stroke="url(#bsk-lex-r-handle)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<circle cx="10.8" cy="11" r="2.2" fill="url(#bsk-lex-r-gold)" stroke="#290a04" stroke-width="0.9"/>` +
    // Massive gold-bound mahogany gavel head mid-smash
    `<g transform="rotate(34 27.5 20.5)">` +
      `<rect x="19" y="13.5" width="17" height="12.5" rx="2.6" fill="url(#bsk-lex-r-wood)" stroke="#240806" stroke-width="1.35"/>` +
      `<rect x="19" y="13.5" width="3.5" height="12.5" rx="1.2" fill="url(#bsk-lex-r-gold)" stroke="#240806" stroke-width="1"/>` +
      `<rect x="32.5" y="13.5" width="3.5" height="12.5" rx="1.2" fill="url(#bsk-lex-r-gold)" stroke="#240806" stroke-width="1"/>` +
      `<path d="M23.5 15.8H31.5" stroke="#fdba74" stroke-opacity="0.65" stroke-width="1.2" stroke-linecap="round"/>` +
    `</g>` +
    // Blazing white-crimson impact star at strike point
    `<path d="M25 27.5L26.5 31L30 32.5L26.5 34L25 37.5L23.5 34L20 32.5L23.5 31Z" fill="#fff1f2"/>` +
    `<path d="M17.5 26L15 23.2M34.5 24.5L38 22.2" stroke="#fef08a" stroke-width="1.3" stroke-linecap="round"/>`
  ),

  // =========================================================================
  // 20. CLOSER (Skirmisher / Top) - Sales Closer
  // =========================================================================

  // closer.q - Pitch, Follow-up, Close: triple cascading teal-white lunge chevrons + upward cyan knock-up slam
  'closer.q': skillCard(
    'closer-q',
    {
      bg0: '#072b2a', bg1: '#05181b', bg2: '#030b0e',
      glow0: '#1fb5a8', glow1: '#38bdf8',
      rim0: '#99f6e4', rim1: '#1fb5a8', rim2: '#115e59',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-closer-q-c1" x1="8" y1="36" x2="22" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#0f766e"/><stop offset="100%" stop-color="#2dd4bf"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-closer-q-c2" x1="15" y1="31" x2="31" y2="19" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#14b8a6"/><stop offset="100%" stop-color="#99f6e4"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-closer-q-c3" x1="22" y1="26" x2="38" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee"/><stop offset="55%" stop-color="#ccfbf1"/><stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Sweeping motion arc backdrop
    `<path d="M7.5 37.5C15.5 36.2 25.5 29.8 33.8 14.5" stroke="#1fb5a8" stroke-opacity="0.34" stroke-width="6" stroke-linecap="round"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.6)" opacity="0.54">` +
      `<path d="M8.5 33.8L16.5 31.6L14.2 39.2L11.2 35.6Z" fill="#03060e"/>` +
      `<path d="M15.8 27.6L25.8 24.4L22.8 34L19.4 29.8Z" fill="#03060e"/>` +
      `<path d="M24.2 21.8L35 9.8L39.6 21.4L33.2 18.6L28.5 26.8Z" fill="#03060e"/>` +
    `</g>` +
    // Step 1: Pitch chevron
    `<path d="M8.4 33.8L17.4 30.8L14.8 39.5L12.6 35.4L8.4 33.8Z" fill="url(#bsk-closer-q-c1)" stroke="#052e2b" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Step 2: Follow-up chevron
    `<path d="M15.2 27.8L26.2 23.6L23 34.4L20.4 29.6L15.2 27.8Z" fill="url(#bsk-closer-q-c2)" stroke="#052e2b" stroke-width="1.2" stroke-linejoin="round"/>` +
    // Step 3: Close - upward knock-up spearhead chevron
    `<path d="M22.8 22.8L35.2 9.2L40 21.8L33.8 18.6L28.4 27.6L26.6 22.4L22.8 22.8Z" fill="url(#bsk-closer-q-c3)" stroke="#052e2b" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M27.6 19.6L34.6 11.8" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/>` +
    // Upward knock-up shockwave rings & shards at apex
    `<path d="M26.5 11.4C29.5 7.4 36.2 6.6 40.8 9.8" stroke="#99f6e4" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M38.6 25.5L41.8 23.8M34.2 28.4L37.4 27.2" stroke="#5eead4" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M35.2 6.8L36 5.2L36.8 6.8L38.4 7.6L36.8 8.4L36 10L35.2 8.4L33.6 7.6Z" fill="#ffffff"/>`
  ),

  // closer.w - Quota Pressure: amber-gold rising quota bar chart wrapped in crimson-orange vampiric aura + speed lines
  'closer.w': skillCard(
    'closer-w',
    {
      bg0: '#2d120a', bg1: '#190a07', bg2: '#0a0404',
      glow0: '#ffa94d', glow1: '#ef4444',
      rim0: '#fed7aa', rim1: '#ffa94d', rim2: '#991b1b',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-closer-w-bar" x1="12" y1="14" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="45%" stop-color="#ffa94d"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-closer-w-vamp" x1="8" y1="34" x2="40" y2="12" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ef4444"/><stop offset="52%" stop-color="#f97316"/><stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Kinetic speed lines behind chart
    `<path d="M6.5 14.5H16.5M5.5 21.5H13.5M7 28.5H11.5" stroke="#fdba74" stroke-opacity="0.52" stroke-width="1.3" stroke-linecap="round"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.6)" opacity="0.56">` +
      `<rect x="11" y="29" width="5.2" height="9" rx="1" fill="#03060e"/>` +
      `<rect x="17.8" y="24" width="5.2" height="14" rx="1" fill="#03060e"/>` +
      `<rect x="24.6" y="19" width="5.2" height="19" rx="1" fill="#03060e"/>` +
      `<rect x="31.4" y="13.5" width="5.2" height="24.5" rx="1" fill="#03060e"/>` +
    `</g>` +
    // 4 ascending golden quota bars
    `<rect x="11" y="29" width="5.2" height="9" rx="1.1" fill="url(#bsk-closer-w-bar)" stroke="#260c04" stroke-width="1.15"/>` +
    `<rect x="17.8" y="24" width="5.2" height="14" rx="1.1" fill="url(#bsk-closer-w-bar)" stroke="#260c04" stroke-width="1.15"/>` +
    `<rect x="24.6" y="19" width="5.2" height="19" rx="1.1" fill="url(#bsk-closer-w-bar)" stroke="#260c04" stroke-width="1.15"/>` +
    `<rect x="31.4" y="13.5" width="5.2" height="24.5" rx="1.1" fill="url(#bsk-closer-w-bar)" stroke="#260c04" stroke-width="1.2"/>` +
    `<path d="M32.6 15.2V36.2M25.8 20.6V36.2" stroke="#fffbeb" stroke-opacity="0.6" stroke-width="0.9" stroke-linecap="round"/>` +
    `<path d="M9.5 38.6H38.5" stroke="#fde68a" stroke-width="1.4" stroke-linecap="round"/>` +
    // Wrapping crimson-orange vampiric aura ribbon + rising arrow tip
    `<path d="M9.2 33.4C14 39.2 31.8 36 37.8 25.4C41.8 18.4 34.4 13.8 25 17.5C15.5 21.2 10.6 17.6 15.8 11.8" stroke="#450a0a" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M9.2 33.4C14 39.2 31.8 36 37.8 25.4C41.8 18.4 34.4 13.8 25 17.5C15.5 21.2 10.6 17.6 15.8 11.8" stroke="url(#bsk-closer-w-vamp)" stroke-width="2" stroke-linecap="round"/>` +
    // Rising quota trend arrow crest
    `<path d="M27.5 10.8L35 8.2L35.4 15.6" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="15.8" cy="11.8" r="1.8" fill="#ff5a5a" stroke="#fef08a" stroke-width="0.7"/>`
  ),

  // closer.e - Counteroffer: crisp orange-trimmed contract slammed flat onto circular shield shockwave + slow rings
  'closer.e': skillCard(
    'closer-e',
    {
      bg0: '#2a1608', bg1: '#170c05', bg2: '#090503',
      glow0: '#ff9f43', glow1: '#fb923c',
      rim0: '#ffedd5', rim1: '#ff9f43', rim2: '#9a3412',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-closer-e-doc" x1="12" y1="14" x2="36" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="60%" stop-color="#ffedd5"/><stop offset="100%" stop-color="#fdba74"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-closer-e-hdr" x1="13" y1="15" x2="34" y2="20" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>`,
    // Expanding shield & slowing shockwave rings on desk plane
    `<ellipse cx="24" cy="31.5" rx="18" ry="8.5" fill="#ff9f43" fill-opacity="0.16" stroke="#ff9f43" stroke-width="1.5"/>` +
    `<ellipse cx="24" cy="31.5" rx="13.5" ry="6.2" stroke="#fef08a" stroke-opacity="0.7" stroke-width="1.2" stroke-dasharray="4 2.5"/>` +
    `<path d="M7.8 29.2L5.5 27.6M40.2 29.2L42.5 27.6M13.2 38.6L11.5 40.4M34.8 38.6L36.5 40.4" stroke="#fdba74" stroke-width="1.3" stroke-linecap="round"/>` +
    // Drop shadow for slammed contract
    `<path d="M13 21.8L25.2 13.8L37.8 23.6L24.8 32.8Z" fill="#03060e" opacity="0.58"/>` +
    // Slammed crisp orange-trimmed contract sheet (perspective diamond)
    `<path d="M12.2 20.6L24.8 12.2L37.2 22L24 31.4Z" fill="url(#bsk-closer-e-doc)" stroke="#2c1204" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Orange header band on sheet
    `<path d="M15.4 19.6L24.6 13.8L29 17.2L19.8 23Z" fill="url(#bsk-closer-e-hdr)"/>` +
    // Clause lines & bold orange counter-signature scribble
    `<path d="M21.2 24.4L30.2 18.8M23.2 26.2L32.2 20.6" stroke="#9a3412" stroke-opacity="0.72" stroke-width="1.15" stroke-linecap="round"/>` +
    `<path d="M22.5 28.2C24.2 26.6 25.4 29 27.2 26.8C28.8 24.8 30.2 26.2 32.4 24" stroke="#ea580c" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Downward slam motion streaks above sheet
    `<path d="M20.5 7.5V11.8M25 6.4V10.6M29.5 8V12.2" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M17.5 11.2L19.2 13.2M31.5 11.6L29.8 13.6" stroke="#fb923c" stroke-width="1.2" stroke-linecap="round"/>`
  ),

  // closer.r - Quota Season (ULT): gilded gold-and-teal executive briefcase bursting open into radiant deal sunburst
  'closer.r': ultCard(
    'closer-r',
    {
      bg0: '#1f1e07', bg1: '#0c1616', bg2: '#050a0b',
      glow0: '#ffd23f', glow1: '#1fb5a8',
      accent0: '#2dd4bf', accent1: '#ffd23f', haloCol: '#ffd23f',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-closer-r-case" x1="11" y1="22" x2="37" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1fb5a8"/><stop offset="55%" stop-color="#0f5f5a"/><stop offset="100%" stop-color="#062929"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-closer-r-gold" x1="10" y1="14" x2="38" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="48%" stop-color="#ffd23f"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-closer-r-burst" cx="50%" cy="62%" r="55%">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#fef08a" stop-opacity="0.88"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Shockwave ring & radiant sunburst rays erupting from open briefcase
    `<ellipse cx="24" cy="36.5" rx="16.5" ry="4.6" stroke="#2dd4bf" stroke-opacity="0.58" stroke-width="1.3"/>` +
    `<path d="M24 23L10 9.5H16L24 23ZM24 23L21 7.5H27L24 23ZM24 23L32 9.5H38L24 23Z" fill="#fef08a" fill-opacity="0.34"/>` +
    `<ellipse cx="24" cy="21.5" rx="13" ry="8.5" fill="url(#bsk-closer-r-burst)"/>` +
    // Drop shadow
    `<rect x="11.8" y="23.5" width="25.5" height="15" rx="2.5" fill="#03060e" opacity="0.58"/>` +
    // Blown-open executive briefcase lid (tilted back)
    `<path d="M12.5 22.8L15.4 14.2H32.6L35.5 22.8H12.5Z" fill="#0d4a46" stroke="url(#bsk-closer-r-gold)" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<path d="M20.2 14.2V11.8C20.2 10.8 21 10.2 22 10.2H26C27 10.2 27.8 10.8 27.8 11.8V14.2" stroke="url(#bsk-closer-r-gold)" stroke-width="1.8" stroke-linecap="round"/>` +
    // Blazing interior slit glow
    `<rect x="13" y="20.6" width="22" height="3.2" rx="1" fill="#fffbeb"/>` +
    // Main gilded gold-and-teal briefcase body
    `<rect x="11.2" y="22.8" width="25.6" height="14.6" rx="2.4" fill="url(#bsk-closer-r-case)" stroke="url(#bsk-closer-r-gold)" stroke-width="1.5"/>` +
    // Gold vertical straps & twin clasps
    `<rect x="15.8" y="22.8" width="2.8" height="14.6" fill="url(#bsk-closer-r-gold)"/>` +
    `<rect x="29.4" y="22.8" width="2.8" height="14.6" fill="url(#bsk-closer-r-gold)"/>` +
    `<rect x="21.6" y="21.8" width="4.8" height="3.8" rx="0.9" fill="#fef08a" stroke="#78350f" stroke-width="0.9"/>` +
    // Soaring golden deal sparks & heal glints
    `<path d="M24 8.2L25 10.6L27.4 11.6L25 12.6L24 15L23 12.6L20.6 11.6L23 10.6Z" fill="#ffffff"/>` +
    `<path d="M12.2 12.2L13 13.8L14.6 14.6L13 15.4L12.2 17L11.4 15.4L9.8 14.6L11.4 13.8Z" fill="#5eead4"/>` +
    `<path d="M36 12.5L36.8 14.1L38.4 14.9L36.8 15.7L36 17.3L35.2 15.7L33.6 14.9L35.2 14.1Z" fill="#fef08a"/>`
  ),

  // =========================================================================
  // 21. GROWTH (Jungler / Jungle) - Growth Hacker
  // =========================================================================

  // growth.q - Growth Loop: emerald infinity feedback loop tightening around glowing green reticle + AD up-sparks
  'growth.q': skillCard(
    'growth-q',
    {
      bg0: '#072b11', bg1: '#05180c', bg2: '#030b06',
      glow0: '#5fd35f', glow1: '#16a34a',
      rim0: '#bbf7d0', rim1: '#5fd35f', rim2: '#15803d',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-growth-q-loop" x1="8" y1="16" x2="40" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d9f99d"/><stop offset="48%" stop-color="#5fd35f"/><stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-growth-q-core" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#86efac"/><stop offset="100%" stop-color="#16a34a" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Target crosshair reticle behind infinity loop
    `<circle cx="24" cy="25" r="12.5" stroke="#5fd35f" stroke-opacity="0.34" stroke-width="1.2" stroke-dasharray="3 2.5"/>` +
    `<path d="M24 9.5V15M24 35V40.5M8.5 25H13.5M34.5 25H39.5" stroke="#86efac" stroke-opacity="0.65" stroke-width="1.3" stroke-linecap="round"/>` +
    `<circle cx="24" cy="25" r="6.5" fill="url(#bsk-growth-q-core)"/>` +
    // Drop shadow for infinity loop
    `<path d="M16.5 18.8C10.8 18.8 9.2 26.8 13.8 31.2C18.2 35.4 23.8 29.8 25.2 26.6C26.6 23.4 31.6 17.8 36.2 21.8C40.4 25.4 39.2 33 33.4 33.4C28.4 33.8 25.2 28.4 24 26.2" stroke="#03060e" stroke-opacity="0.58" stroke-width="5.2" stroke-linecap="round"/>` +
    // Painted emerald infinity feedback loop
    `<path d="M15.8 17.8C10 17.8 8.4 25.4 13 29.8C17.6 34 22.8 28.4 24 25C25.2 21.6 30.4 16 35 20.2C39.6 24.4 38 32.2 32.2 32.2C27.4 32.2 24.8 27.2 24 25C23.2 22.8 20.6 17.8 15.8 17.8Z" stroke="#052e16" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M15.8 17.8C10 17.8 8.4 25.4 13 29.8C17.6 34 22.8 28.4 24 25C25.2 21.6 30.4 16 35 20.2C39.6 24.4 38 32.2 32.2 32.2C27.4 32.2 24.8 27.2 24 25C23.2 22.8 20.6 17.8 15.8 17.8Z" stroke="url(#bsk-growth-q-loop)" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Twin directional loop arrowheads
    `<path d="M16.2 15L20.4 18.2L15.8 20.6Z" fill="#ecfccb" stroke="#052e16" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<path d="M31.8 35L27.6 31.8L32.2 29.4Z" fill="#ecfccb" stroke="#052e16" stroke-width="0.9" stroke-linejoin="round"/>` +
    // Center reticle lock dot
    `<circle cx="24" cy="25" r="2.3" fill="#ffffff" stroke="#15803d" stroke-width="1"/>` +
    // Rising +AD permanent growth up-sparks
    `<path d="M12.5 13V8.2M10.1 10.6H14.9" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M32 12.2L35.2 8.8L38.4 12.2" stroke="#bef264" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M35.2 9.4V14.2" stroke="#bef264" stroke-width="1.5" stroke-linecap="round"/>`
  ),

  // growth.w - Track & Tag: glowing tangerine analytics UTM tag dart flying with orange tracking radar pulse
  'growth.w': skillCard(
    'growth-w',
    {
      bg0: '#2d1505', bg1: '#180c04', bg2: '#0a0502',
      glow0: '#ff8a1f', glow1: '#fbbf24',
      rim0: '#fed7aa', rim1: '#ff8a1f', rim2: '#9a3412',
      cx: 25, cy: 23,
    },
    `<linearGradient id="bsk-growth-w-tag" x1="12" y1="34" x2="35" y2="12" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#c2410c"/><stop offset="48%" stop-color="#ff8a1f"/><stop offset="100%" stop-color="#fde047"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-growth-w-tail" x1="6" y1="40" x2="18" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff8a1f" stop-opacity="0"/><stop offset="100%" stop-color="#fef08a" stop-opacity="0.9"/>` +
    `</linearGradient>`,
    // Concentric orange tracking radar pulse arcs ahead of dart
    `<path d="M31.5 9.2C36.5 10.4 39.8 14.2 40.6 19.2" stroke="#ff8a1f" stroke-opacity="0.72" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M33.2 5.8C39.6 7.4 43.2 12.4 43.6 18.2" stroke="#fde047" stroke-opacity="0.44" stroke-width="1.2" stroke-linecap="round"/>` +
    // Trailing flight string & telemetry streak
    `<path d="M6.8 40.2C9.8 36.2 12.2 38.2 15.8 33.4" stroke="url(#bsk-growth-w-tail)" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M8.5 34.4L15 28.5" stroke="#fdba74" stroke-opacity="0.58" stroke-width="1.3" stroke-linecap="round"/>` +
    // Drop shadow
    `<path d="M12.5 31.8L26.2 17.5L36.2 13.8L32.8 24L19 38.2Z" fill="#03060e" opacity="0.58"/>` +
    // Aerodynamic tangerine UTM analytics price-tag dart
    `<path d="M11.6 30.4L25.6 16.4L36.6 12.2L32.4 23.2L18.4 37.2L11.6 30.4Z" fill="url(#bsk-growth-w-tag)" stroke="#2b0d03" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<path d="M26 17.4L34.4 14.2" stroke="#fffbeb" stroke-opacity="0.85" stroke-width="1.15" stroke-linecap="round"/>` +
    // UTM telemetry stripe marks on tag body
    `<path d="M16.5 29.8L22.5 23.8M19.2 32.4L24.4 27.2" stroke="#431407" stroke-opacity="0.76" stroke-width="1.4" stroke-linecap="round"/>` +
    // Embedded tracking radar eyelet dot near tip
    `<circle cx="29.4" cy="19.4" r="3.4" fill="#431407" stroke="#fef08a" stroke-width="1.15"/>` +
    `<circle cx="29.4" cy="19.4" r="1.4" fill="#ffffff"/>` +
    // Dart fletching fins at tail
    `<path d="M11.6 30.4L7.2 29.4L12.8 25.4M18.4 37.2L19.4 41.6L23.4 36" stroke="#fde047" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // growth.e - Viral Burst: neon-lime concentric growth-funnel explosion rings + upward share arrows + 3 recovery orbs
  'growth.e': skillCard(
    'growth-e',
    {
      bg0: '#092c14', bg1: '#05190d', bg2: '#030b06',
      glow0: '#7ee07e', glow1: '#22c55e',
      rim0: '#d9f99d', rim1: '#7ee07e', rim2: '#166534',
      cx: 24, cy: 25,
    },
    `<radialGradient id="bsk-growth-e-blast" cx="50%" cy="54%" r="48%">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="#bef264" stop-opacity="0.78"/><stop offset="100%" stop-color="#22c55e" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-growth-e-arr" x1="24" y1="8" x2="24" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#a3e635"/><stop offset="100%" stop-color="#16a34a"/>` +
    `</linearGradient>`,
    // Concentric expanding explosion rings
    `<circle cx="24" cy="26" r="16.5" stroke="#7ee07e" stroke-opacity="0.34" stroke-width="1.3" stroke-dasharray="4.5 2.5"/>` +
    `<circle cx="24" cy="26" r="12.2" fill="url(#bsk-growth-e-blast)" stroke="#bef264" stroke-opacity="0.78" stroke-width="1.5"/>` +
    `<circle cx="24" cy="26" r="7" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.2"/>` +
    // Drop shadow for viral share arrows
    `<g transform="translate(1 1.6)" opacity="0.52">` +
      `<path d="M24 8.5L29.2 15.2H26V25.5H22V15.2H18.8Z" fill="#03060e"/>` +
    `</g>` +
    // Center upward viral arrow
    `<path d="M24 8.2L29.5 15H26.1V25.8H21.9V15H18.5L24 8.2Z" fill="url(#bsk-growth-e-arr)" stroke="#052e16" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Flanking branching upward share arrows (left & right)
    `<path d="M12.2 13.8L17.4 16L15.4 17.8L19.8 23.2L17.2 25.2L12.8 19.8L10.8 21.6L12.2 13.8Z" fill="url(#bsk-growth-e-arr)" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M35.8 13.8L37.2 21.6L35.2 19.8L30.8 25.2L28.2 23.2L32.6 17.8L30.6 16L35.8 13.8Z" fill="url(#bsk-growth-e-arr)" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Glowing blast core
    `<circle cx="24" cy="26.2" r="3.4" fill="#ffffff" stroke="#15803d" stroke-width="1.1"/>` +
    // 3 green recovery orbs orbiting outer perimeter (heal up to 3 targets)
    `<circle cx="11.2" cy="34.2" r="3.2" fill="#34d399" stroke="#052e16" stroke-width="1.1"/>` +
    `<path d="M11.2 32.6V35.8M9.6 34.2H12.8" stroke="#ecfdf5" stroke-width="1.2" stroke-linecap="round"/>` +
    `<circle cx="24" cy="39.2" r="3.2" fill="#34d399" stroke="#052e16" stroke-width="1.1"/>` +
    `<path d="M24 37.6V40.8M22.4 39.2H25.6" stroke="#ecfdf5" stroke-width="1.2" stroke-linecap="round"/>` +
    `<circle cx="36.8" cy="34.2" r="3.2" fill="#34d399" stroke="#052e16" stroke-width="1.1"/>` +
    `<path d="M36.8 32.6V35.8M35.2 34.2H38.4" stroke="#ecfdf5" stroke-width="1.2" stroke-linecap="round"/>`
  ),

  // growth.r - Hockey Stick (ULT): golden-emerald exponential hockey-stick curve launching rocket through orange target lock
  'growth.r': ultCard(
    'growth-r',
    {
      bg0: '#261805', bg1: '#0e190b', bg2: '#050b06',
      glow0: '#ffb347', glow1: '#5fd35f',
      accent0: '#5fd35f', accent1: '#ff8a1f', haloCol: '#ffb347',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-growth-r-curve" x1="8" y1="38" x2="36" y2="12" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22c55e"/><stop offset="48%" stop-color="#a3e635"/><stop offset="82%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#fffbeb"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-growth-r-nose" x1="27" y1="9" x2="39" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#fde047"/><stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>`,
    // Subtle analytics coordinate grid backdrop
    `<path d="M9 36.5H39M9 28.5H39M9 20.5H39M16 11V38M24 11V38M32 11V38" stroke="#5fd35f" stroke-opacity="0.18" stroke-width="0.8"/>` +
    // Shattering orange target lock reticle in upper-right (Tracked mark)
    `<circle cx="34.5" cy="14.2" r="7.2" stroke="#ff8a1f" stroke-width="1.6" stroke-dasharray="5 2.4"/>` +
    `<path d="M34.5 5.4V9.2M43.2 14.2H39.4M26.2 14.2H29.4" stroke="#ffb347" stroke-width="1.35" stroke-linecap="round"/>` +
    // Drop shadow for curve + rocket
    `<path d="M8.5 37.8C16.5 37.8 22.8 36 27.6 28.6C30.4 24.4 32.5 19.6 34.4 14.8" stroke="#03060e" stroke-opacity="0.58" stroke-width="6.2" stroke-linecap="round"/>` +
    // Exponential hockey-stick thrust curve
    `<path d="M8 36.6C16.8 36.6 22.8 34.8 27.4 27.4C30.2 22.8 32.2 18.2 33.8 14.2" stroke="#0b2912" stroke-width="6.4" stroke-linecap="round"/>` +
    `<path d="M8 36.6C16.8 36.6 22.8 34.8 27.4 27.4C30.2 22.8 32.2 18.2 33.8 14.2" stroke="url(#bsk-growth-r-curve)" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M9.5 36.2C17.4 36 22.8 34 27 26.8C29.4 22.8 31 19 32.4 15.8" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.2" stroke-linecap="round"/>` +
    // Rocket nosecone smashing through target lock
    `<path d="M36.8 9.2L37.4 20.6L32.6 17.6L27.4 17L36.8 9.2Z" fill="url(#bsk-growth-r-nose)" stroke="#2b0c03" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<circle cx="33.8" cy="14.6" r="1.4" fill="#38bdf8" stroke="#0c4a6e" stroke-width="0.6"/>` +
    // Impact sparks & shield shimmer arc around nosecone
    `<path d="M27.8 9.8C31.8 6.4 38.4 7.2 41.2 12.2" stroke="#86efac" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M38.8 9.6L41.4 7.8M40 16.8L42.8 17.8M27.2 24.4L24.6 26.4" stroke="#fef08a" stroke-width="1.3" stroke-linecap="round"/>`
  ),

  // =========================================================================
  // 22. WIRE (Mage / Mid) - UX Designer
  // =========================================================================

  // wire.q - Sketch: sleek mint-teal digital stylus firing glowing cyan Bezier vector curve + anchor handles
  'wire.q': skillCard(
    'wire-q',
    {
      bg0: '#062a26', bg1: '#05171a', bg2: '#030a0d',
      glow0: '#35e0c0', glow1: '#06b6d4',
      rim0: '#a7f3d0', rim1: '#35e0c0', rim2: '#0f766e',
      cx: 23, cy: 25,
    },
    `<linearGradient id="bsk-wire-q-pen" x1="22" y1="8" x2="39" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#ccfbf1"/><stop offset="100%" stop-color="#14b8a6"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-wire-q-ink" x1="8" y1="38" x2="31" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#0ea5e9"/><stop offset="55%" stop-color="#35e0c0"/><stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Bezier tangent handle line & control dots
    `<path d="M12.5 23.2L30.5 33.8" stroke="#7ef0dc" stroke-opacity="0.62" stroke-width="1.1" stroke-dasharray="2.4 2"/>` +
    `<circle cx="12.5" cy="23.2" r="2.1" fill="#062328" stroke="#7ef0dc" stroke-width="1.2"/>` +
    `<circle cx="30.5" cy="33.8" r="2.1" fill="#062328" stroke="#7ef0dc" stroke-width="1.2"/>` +
    // Glowing cyan Bezier vector ink curve
    `<path d="M8.5 38.2C11.5 28.2 17.5 32.8 21.5 28.5C25.5 24.2 21.8 18.2 29.8 17.4" stroke="#06b6d4" stroke-opacity="0.38" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M8.5 38.2C11.5 28.2 17.5 32.8 21.5 28.5C25.5 24.2 21.8 18.2 29.8 17.4" stroke="url(#bsk-wire-q-ink)" stroke-width="2.4" stroke-linecap="round"/>` +
    // Square Bezier anchor vertex on curve
    `<rect x="19.3" y="26.3" width="4.4" height="4.4" rx="0.6" fill="#ffffff" stroke="#0f766e" stroke-width="1.1"/>` +
    `<rect x="6.8" y="36.4" width="3.8" height="3.8" rx="0.5" fill="#35e0c0" stroke="#042f2e" stroke-width="1"/>` +
    // Drop shadow for digital stylus
    `<path d="M24.2 23.4L36.5 9.8L40.5 13.8L28.2 27.2L22.2 28.8Z" fill="#03060e" opacity="0.56"/>` +
    // Sleek digital stylus angled cleanly onto curve tip
    `<g transform="rotate(-44 31 18)">` +
      `<rect x="24.5" y="15.2" width="16.5" height="5.4" rx="2.6" fill="url(#bsk-wire-q-pen)" stroke="#083344" stroke-width="1.2"/>` +
      `<rect x="34.5" y="15.2" width="2.4" height="5.4" fill="#35e0c0"/>` +
      `<path d="M24.8 15.4L19.5 17.9L24.8 20.4Z" fill="#99f6e4" stroke="#083344" stroke-width="1.1" stroke-linejoin="round"/>` +
      `<path d="M27.2 16.8H37.8" stroke="#ffffff" stroke-opacity="0.85" stroke-width="0.9" stroke-linecap="round"/>` +
    `</g>` +
    // Ink emission spark at stylus nib
    `<circle cx="22.8" cy="25.6" r="1.4" fill="#ffffff"/>` +
    `<path d="M35.5 27.5L36.2 25.8L36.9 27.5L38.6 28.2L36.9 28.9L36.2 30.6L35.5 28.9L33.8 28.2Z" fill="#7ef0dc"/>`
  ),

  // wire.w - Auto Layout: aquamarine Figma-style redline alignment ruler with dual haste/slow spacing arrows
  'wire.w': skillCard(
    'wire-w',
    {
      bg0: '#07272c', bg1: '#05151c', bg2: '#030a0f',
      glow0: '#7ef0dc', glow1: '#fb7185',
      rim0: '#ccfbf1', rim1: '#7ef0dc', rim2: '#0e7490',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-wire-w-bar" x1="21" y1="8" x2="27" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#7ef0dc"/><stop offset="100%" stop-color="#0d9488"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-wire-w-card" x1="8" y1="14" x2="18" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1e3a4c"/><stop offset="100%" stop-color="#0c1c28"/>` +
    `</linearGradient>`,
    // Figma redline horizontal alignment measurement lines
    `<path d="M7.5 14H40.5M7.5 34H40.5" stroke="#fb7185" stroke-opacity="0.72" stroke-width="1.05" stroke-dasharray="2.5 2"/>` +
    // Flanking aligned UI component cards
    `<rect x="7.5" y="16" width="10.2" height="16" rx="2.2" fill="url(#bsk-wire-w-card)" stroke="#7ef0dc" stroke-width="1.2"/>` +
    `<rect x="30.3" y="16" width="10.2" height="16" rx="2.2" fill="url(#bsk-wire-w-card)" stroke="#7ef0dc" stroke-width="1.2"/>` +
    // Drop shadow for central layout guide
    `<rect x="22.8" y="9" width="4.4" height="32" rx="1.6" fill="#03060e" opacity="0.56"/>` +
    // Central glowing aquamarine Auto Layout guide ruler
    `<rect x="21.8" y="8" width="4.4" height="32" rx="1.6" fill="url(#bsk-wire-w-bar)" stroke="#042f2e" stroke-width="1.2"/>` +
    `<path d="M22.5 13H24.6M22.5 18H25.2M22.5 23H24.6M22.5 28H25.2M22.5 33H24.6" stroke="#064e3b" stroke-width="1" stroke-linecap="round"/>` +
    // Redline end-cap anchors
    `<rect x="21.5" y="6.8" width="5" height="2.4" rx="0.8" fill="#fb7185" stroke="#4c0519" stroke-width="0.8"/>` +
    `<rect x="21.5" y="38.8" width="5" height="2.4" rx="0.8" fill="#fb7185" stroke="#4c0519" stroke-width="0.8"/>` +
    // Top mint-green forward haste arrows (ally haste)
    `<path d="M9.6 21.2H18.5M15.8 18.6L18.8 21.2L15.8 23.8" stroke="#5eead4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M29.4 21.2H38.2M35.5 18.6L38.5 21.2L35.5 23.8" stroke="#5eead4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Bottom coral-pink opposing drag arrows (enemy slow)
    `<path d="M18.2 27.6H9.6M12.2 25.2L9.4 27.6L12.2 30" stroke="#fb7185" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M38.2 27.6H29.6M32.2 25.2L29.4 27.6L32.2 30" stroke="#fb7185" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // wire.e - Lo-Fi Filter: teal crossed-box wireframe placeholder collapsing over target circle + dashed gridlines
  'wire.e': skillCard(
    'wire-e',
    {
      bg0: '#06262a', bg1: '#04141a', bg2: '#02090d',
      glow0: '#35e0c0', glow1: '#38bdf8',
      rim0: '#99f6e4', rim1: '#35e0c0', rim2: '#115e59',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-wire-e-box" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#0d4a46" stop-opacity="0.72"/><stop offset="100%" stop-color="#07222b" stop-opacity="0.88"/>` +
    `</linearGradient>`,
    // Outer dashed wireframe target circle
    `<circle cx="24" cy="24" r="17" stroke="#35e0c0" stroke-opacity="0.48" stroke-width="1.35" stroke-dasharray="3.5 2.5"/>` +
    `<circle cx="24" cy="24" r="12.5" stroke="#7ef0dc" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="2 2"/>` +
    // Drop shadow for placeholder box
    `<rect x="13.8" y="14.2" width="22.4" height="22.4" rx="1.6" fill="#03060e" opacity="0.58"/>` +
    // Glowing crossed-box wireframe placeholder frame ([X])
    `<rect x="12.8" y="12.8" width="22.4" height="22.4" rx="1.6" fill="url(#bsk-wire-e-box)" stroke="#35e0c0" stroke-width="1.7"/>` +
    `<path d="M13.6 13.6L34.4 34.4M34.4 13.6L13.6 34.4" stroke="#7ef0dc" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M24 13.4V34.6M13.4 24H34.6" stroke="#38bdf8" stroke-opacity="0.4" stroke-width="0.9" stroke-dasharray="2 2"/>` +
    // 4 crisp resize corner handles
    `<rect x="10.8" y="10.8" width="4" height="4" rx="0.6" fill="#ffffff" stroke="#0f766e" stroke-width="1"/>` +
    `<rect x="33.2" y="10.8" width="4" height="4" rx="0.6" fill="#ffffff" stroke="#0f766e" stroke-width="1"/>` +
    `<rect x="10.8" y="33.2" width="4" height="4" rx="0.6" fill="#ffffff" stroke="#0f766e" stroke-width="1"/>` +
    `<rect x="33.2" y="33.2" width="4" height="4" rx="0.6" fill="#ffffff" stroke="#0f766e" stroke-width="1"/>` +
    // Center polymorph lock diamond
    `<polygon points="24,19.8 28.2,24 24,28.2 19.8,24" fill="#042f2e" stroke="#ccfbf1" stroke-width="1.3"/>` +
    `<circle cx="24" cy="24" r="1.5" fill="#ffffff"/>` +
    // Inward collapse arrows at cardinal points
    `<path d="M24 6.5V10.4M22.2 8.8L24 10.6L25.8 8.8" stroke="#99f6e4" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 41.5V37.6M22.2 39.2L24 37.4L25.8 39.2" stroke="#99f6e4" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M6.5 24H10.4M8.8 22.2L10.6 24L8.8 25.8" stroke="#99f6e4" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M41.5 24H37.6M39.2 22.2L37.4 24L39.2 25.8" stroke="#99f6e4" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // wire.r - Final Mockup (ULT): oversized teal-and-gold UI artboard slamming along drag axis + wireframe-lock shockwaves
  'wire.r': ultCard(
    'wire-r',
    {
      bg0: '#062a26', bg1: '#07171c', bg2: '#040a0e',
      glow0: '#2ad0b0', glow1: '#fbbf24',
      accent0: '#35e0c0', accent1: '#fde047', haloCol: '#2ad0b0',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-wire-r-board" x1="11" y1="10" x2="36" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#134e4a"/><stop offset="55%" stop-color="#0a2e36"/><stop offset="100%" stop-color="#05161f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-wire-r-gold" x1="10" y1="9" x2="38" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="52%" stop-color="#35e0c0"/><stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>`,
    // Ground impact shockwaves beneath slammed artboard
    `<ellipse cx="24" cy="37.2" rx="16.5" ry="4.5" fill="#2ad0b0" fill-opacity="0.24" stroke="#7ef0dc" stroke-width="1.3"/>` +
    `<path d="M9.5 34.8L6.8 36.8M38.5 34.8L41.2 36.8M15 39.8L13.5 41.5M33 39.8L34.5 41.5" stroke="#fef08a" stroke-width="1.25" stroke-linecap="round"/>` +
    // Diagonal drag-axis rail behind artboard
    `<path d="M8.5 39.5L39.5 8.5" stroke="#fef08a" stroke-opacity="0.65" stroke-width="1.5" stroke-dasharray="3.2 2.2"/>` +
    `<circle cx="9.2" cy="38.8" r="2.1" fill="#fbbf24" stroke="#422006" stroke-width="0.8"/>` +
    `<circle cx="38.8" cy="9.2" r="2.1" fill="#35e0c0" stroke="#042f2e" stroke-width="0.8"/>` +
    // Drop shadow for tilted UI artboard
    `<g transform="translate(1.3 1.8) rotate(-8 24 23)" opacity="0.58">` +
      `<rect x="10.5" y="10.5" width="27" height="24" rx="2.6" fill="#03060e"/>` +
    `</g>` +
    // Radiant oversized teal-and-gold UI artboard canvas
    `<g transform="rotate(-8 24 23)">` +
      `<rect x="10.5" y="10.5" width="27" height="24" rx="2.6" fill="url(#bsk-wire-r-board)" stroke="url(#bsk-wire-r-gold)" stroke-width="1.75"/>` +
      // Artboard header bar & window dots
      `<path d="M11.2 15.8H36.8" stroke="#35e0c0" stroke-opacity="0.7" stroke-width="1.1"/>` +
      `<circle cx="13.8" cy="13.2" r="1.05" fill="#ff5a5a"/>` +
      `<circle cx="17" cy="13.2" r="1.05" fill="#fbbf24"/>` +
      `<circle cx="20.2" cy="13.2" r="1.05" fill="#35e0c0"/>` +
      // Hero crossed-wireframe card inside artboard
      `<rect x="13.2" y="18" width="11.5" height="13.5" rx="1.2" fill="#0f766e" fill-opacity="0.48" stroke="#7ef0dc" stroke-width="1.1"/>` +
      `<path d="M13.6 18.4L24.3 31.1M24.3 18.4L13.6 31.1" stroke="#99f6e4" stroke-opacity="0.75" stroke-width="0.9"/>` +
      // Right UI skeleton blocks & CTA button
      `<rect x="26.8" y="18.2" width="7.6" height="3.2" rx="0.8" fill="#fef08a"/>` +
      `<path d="M27 24H34.2M27 26.8H32.8" stroke="#7ef0dc" stroke-width="1.3" stroke-linecap="round"/>` +
      `<rect x="26.8" y="29" width="7.6" height="2.6" rx="0.9" fill="#35e0c0"/>` +
    `</g>` +
    // Selection handle glint spark
    `<path d="M35.4 10.6L36.2 8.8L37 10.6L38.8 11.4L37 12.2L36.2 14L35.4 12.2L33.6 11.4Z" fill="#ffffff"/>`
  ),

  // =========================================================================
  // 23. INDIE (Marksman / Bot) - Indie Dev
  // =========================================================================

  // indie.q - Tumble: luminous violet arcade dodge-roll swirl + purple-mint charged pixel-bullet star
  'indie.q': skillCard(
    'indie-q',
    {
      bg0: '#21113d', bg1: '#120a26', bg2: '#070412',
      glow0: '#9b6bff', glow1: '#7cf7c8',
      rim0: '#ddd6fe', rim1: '#9b6bff', rim2: '#5b21b6',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-indie-q-swirl" x1="8" y1="34" x2="34" y2="12" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#5b21b6" stop-opacity="0.2"/><stop offset="52%" stop-color="#9b6bff"/><stop offset="100%" stop-color="#f5d0fe"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-indie-q-star" x1="25" y1="9" x2="40" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#7cf7c8"/><stop offset="100%" stop-color="#9b6bff"/>` +
    `</linearGradient>`,
    // Arcade pixel trail squares along tumble curve
    `<rect x="8.5" y="31.5" width="3.2" height="3.2" fill="#7c3aed" opacity="0.65"/>` +
    `<rect x="13" y="36.2" width="2.8" height="2.8" fill="#a78bfa" opacity="0.72"/>` +
    `<rect x="7.8" y="24.2" width="2.5" height="2.5" fill="#7cf7c8" opacity="0.7"/>` +
    // Drop shadow for dodge-roll swirl
    `<path d="M12.2 31.8C10.2 22.8 16.5 14.2 26.2 14.8C32.4 15.2 36.2 20.6 34.4 27.6C32.6 34.2 24.4 37.2 18.8 33.4" stroke="#03060e" stroke-opacity="0.58" stroke-width="6" stroke-linecap="round"/>` +
    // Luminous violet arcade dodge-roll swirl ribbon
    `<path d="M11.6 30.8C9.6 21.8 15.8 13.4 25.4 13.8C31.8 14.2 35.6 19.8 33.6 26.8C31.8 33.2 23.8 36 18.4 32.4C14.8 30 14.4 24.8 17.8 22.2" stroke="#1e0a3c" stroke-width="6.2" stroke-linecap="round"/>` +
    `<path d="M11.6 30.8C9.6 21.8 15.8 13.4 25.4 13.8C31.8 14.2 35.6 19.8 33.6 26.8C31.8 33.2 23.8 36 18.4 32.4C14.8 30 14.4 24.8 17.8 22.2" stroke="url(#bsk-indie-q-swirl)" stroke-width="3.8" stroke-linecap="round"/>` +
    `<path d="M13 24.5C14.6 17.8 20.2 14.6 25.8 15" stroke="#ffffff" stroke-opacity="0.76" stroke-width="1.2" stroke-linecap="round"/>` +
    // Dodge-roll directional arrow tip inside inner curl
    `<path d="M17.2 19.4L22.2 22.2L17.4 25.2Z" fill="#7cf7c8" stroke="#1e0a3c" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Charged purple-mint pixel-bullet star (empowered next AA)
    `<path d="M33.2 7.5L35.4 13.2L41.2 15.4L35.4 17.6L33.2 23.3L31 17.6L25.2 15.4L31 13.2L33.2 7.5Z" fill="url(#bsk-indie-q-star)" stroke="#1e0a3c" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<rect x="31.5" y="13.7" width="3.4" height="3.4" fill="#ffffff"/>` +
    `<rect x="37.8" y="8.4" width="2.4" height="2.4" fill="#7cf7c8"/>`
  ),

  // indie.w - Crash Report: crimson-header fatal error dialog ("X") hurtling like piercing shuriken + red glitch sparks
  'indie.w': skillCard(
    'indie-w',
    {
      bg0: '#300c13', bg1: '#1a070c', bg2: '#0a0305',
      glow0: '#ff5a5a', glow1: '#f43f5e',
      rim0: '#fecaca', rim1: '#ff5a5a', rim2: '#991b1b',
      cx: 25, cy: 23,
    },
    `<linearGradient id="bsk-indie-w-hdr" x1="12" y1="12" x2="36" y2="19" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff7a7a"/><stop offset="55%" stop-color="#e11d48"/><stop offset="100%" stop-color="#881337"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-indie-w-win" x1="12" y1="18" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-indie-w-streak" x1="5" y1="41" x2="26" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff5a5a" stop-opacity="0"/><stop offset="100%" stop-color="#fecaca" stop-opacity="0.9"/>` +
    `</linearGradient>`,
    // Piercing shuriken flight speed streaks
    `<path d="M5.6 40.4L19.8 27.6M9.8 41.8L23.5 29.8M6.2 33.2L15.4 25.2" stroke="url(#bsk-indie-w-streak)" stroke-width="2" stroke-linecap="round"/>` +
    // Drop shadow for hurtling error dialog
    `<g transform="translate(1.4 1.9) rotate(-18 25 23)" opacity="0.6">` +
      `<rect x="13" y="13" width="24" height="20" rx="2.2" fill="#03060e"/>` +
    `</g>` +
    // Tilted crimson-header fatal error dialog window
    `<g transform="rotate(-18 25 23)">` +
      `<rect x="13" y="13" width="24" height="20" rx="2.2" fill="url(#bsk-indie-w-win)" stroke="#fca5a5" stroke-width="1.35"/>` +
      // Crimson title bar
      `<path d="M13 15.2C13 14 14 13 15.2 13H34.8C36 13 37 14 37 15.2V18.4H13V15.2Z" fill="url(#bsk-indie-w-hdr)" stroke="#2a0608" stroke-width="0.9"/>` +
      // Miniature close box in header
      `<rect x="32.4" y="14.3" width="3" height="2.8" rx="0.5" fill="#fff1f2"/>` +
      `<path d="M15.4 15.7H27" stroke="#fecaca" stroke-width="1.2" stroke-linecap="round"/>` +
      // Bold fatal error circular X emblem
      `<circle cx="21" cy="25.6" r="4.8" fill="#dc2626" stroke="#fecaca" stroke-width="1.05"/>` +
      `<path d="M19 23.6L23 27.6M23 23.6L19 27.6" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>` +
      // Error text lines next to X
      `<path d="M27.8 23.5H34.2M27.8 26.4H33M27.8 29.2H31.5" stroke="#94a3b8" stroke-width="1.35" stroke-linecap="round"/>` +
    `</g>` +
    // Razor edge glint & pixel glitch sparks
    `<path d="M35.2 10.6L39.6 8.2" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>` +
    `<rect x="37.6" y="21.5" width="3.2" height="2" fill="#ff5a5a"/>` +
    `<rect x="10.2" y="15.5" width="2.6" height="2.6" fill="#fb7185"/>` +
    `<rect x="32.2" y="34.8" width="2.8" height="2" fill="#fecaca"/>`
  ),

  // indie.e - Save Point: mint-emerald holographic floppy-disk checkpoint crystal floating over glowing save-pad
  'indie.e': skillCard(
    'indie-e',
    {
      bg0: '#062c22', bg1: '#051815', bg2: '#030b0a',
      glow0: '#7cf7c8', glow1: '#22d3ee',
      rim0: '#d1fae5', rim1: '#7cf7c8', rim2: '#047857',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-indie-e-disk" x1="13" y1="8" x2="35" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d1fae5"/><stop offset="48%" stop-color="#34d399"/><stop offset="100%" stop-color="#047857"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-indie-e-metal" x1="18" y1="8" x2="29" y2="17" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-indie-e-beam" x1="24" y1="38" x2="24" y2="16" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#7cf7c8" stop-opacity="0.45"/><stop offset="100%" stop-color="#7cf7c8" stop-opacity="0"/>` +
    `</linearGradient>`,
    // Circular glowing holographic save-pad pedestal + rising light beam
    `<ellipse cx="24" cy="37.2" rx="15.2" ry="4.6" fill="#10b981" fill-opacity="0.28" stroke="#7cf7c8" stroke-width="1.45"/>` +
    `<ellipse cx="24" cy="37.2" rx="9.5" ry="2.6" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1"/>` +
    `<path d="M12.5 36.2L16.5 19H31.5L35.5 36.2Z" fill="url(#bsk-indie-e-beam)"/>` +
    // Drop shadow on pad
    `<ellipse cx="24" cy="36.8" rx="8.5" ry="2" fill="#03060e" opacity="0.52"/>` +
    // Floating holographic 3.5" floppy-disk checkpoint crystal
    `<path d="M14.2 9.2H30.2L34.4 13.4V29.8C34.4 30.8 33.6 31.6 32.6 31.6H15.4C14.4 31.6 13.6 30.8 13.6 29.8V9.8C13.6 9.5 13.9 9.2 14.2 9.2Z" fill="url(#bsk-indie-e-disk)" stroke="#052e22" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Top metallic shutter plate
    `<rect x="18.2" y="9.2" width="10.4" height="8" rx="0.8" fill="url(#bsk-indie-e-metal)" stroke="#052e22" stroke-width="1"/>` +
    `<rect x="24.4" y="10.8" width="2.4" height="4.8" rx="0.4" fill="#064e3b"/>` +
    // Bottom white holographic label with emerald HP cross (restore HP)
    `<rect x="17" y="20.4" width="14" height="10.8" rx="1.1" fill="#ecfdf5" stroke="#065f46" stroke-width="1"/>` +
    `<path d="M24 22.8V28.6M21.1 25.7H26.9" stroke="#10b981" stroke-width="2.1" stroke-linecap="round"/>` +
    // Specular edge & floating hologram sparkles
    `<path d="M15.4 11V28.5" stroke="#ffffff" stroke-opacity="0.52" stroke-width="1" stroke-linecap="round"/>` +
    `<path d="M10.2 14.2L11 12.6L11.8 14.2L13.4 15L11.8 15.8L11 17.4L10.2 15.8L8.6 15Z" fill="#d1fae5"/>` +
    `<path d="M37.4 20.4L38.1 19L38.8 20.4L40.2 21.1L38.8 21.8L38.1 23.2L37.4 21.8L36 21.1Z" fill="#7cf7c8"/>`
  ),

  // indie.r - Gold Master (ULT): gleaming 24k gold master optical game disc crowned with trophy gleam + hyper-speed star sparks
  'indie.r': ultCard(
    'indie-r',
    {
      bg0: '#2e1f05', bg1: '#1a1104', bg2: '#0a0702',
      glow0: '#ffd23f', glow1: '#9b6bff',
      accent0: '#fde047', accent1: '#9b6bff', haloCol: '#ffd23f',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-indie-r-disc" x1="10" y1="12" x2="38" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="28%" stop-color="#fde047"/><stop offset="56%" stop-color="#f59e0b"/><stop offset="82%" stop-color="#fef08a"/><stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-indie-r-sheen" x1="12" y1="14" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/><stop offset="50%" stop-color="#c084fc" stop-opacity="0.28"/><stop offset="100%" stop-color="#7cf7c8" stop-opacity="0.45"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-indie-r-crown" x1="18" y1="6" x2="30" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#ffd23f"/><stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>`,
    // Arcade speed arcs around optical disc
    `<path d="M8.5 20.5C9.5 14.5 13.8 10.2 19 9M39.5 29.5C38.5 35.5 34.2 39.8 29 41" stroke="#fef08a" stroke-opacity="0.65" stroke-width="1.35" stroke-linecap="round"/>` +
    // Drop shadow for disc
    `<circle cx="25.2" cy="27.4" r="13.5" fill="#03060e" opacity="0.6"/>` +
    // 24k Gold Master optical game disc
    `<circle cx="24" cy="25.8" r="13.5" fill="url(#bsk-indie-r-disc)" stroke="#451a03" stroke-width="1.45"/>` +
    // Iridescent specular data wedges across disc surface
    `<path d="M24 25.8L14.5 16.3C17.2 13.8 20.6 12.4 24.4 12.3L24 25.8Z" fill="url(#bsk-indie-r-sheen)"/>` +
    `<path d="M24 25.8L33.5 35.3C30.8 37.8 27.4 39.2 23.6 39.3L24 25.8Z" fill="url(#bsk-indie-r-sheen)"/>` +
    `<circle cx="24" cy="25.8" r="10.4" stroke="#ffffff" stroke-opacity="0.4" stroke-width="0.8"/>` +
    // Precision inner spindle hub & hole
    `<circle cx="24" cy="25.8" r="5.2" fill="#d97706" fill-opacity="0.45" stroke="#fef9c3" stroke-width="1.1"/>` +
    `<circle cx="24" cy="25.8" r="2.7" fill="#1a1004" stroke="#fde047" stroke-width="1"/>` +
    // Golden trophy crown crest perched atop disc
    `<path d="M18.2 13.6L17 8.4L21.2 11L24 6.8L26.8 11L31 8.4L29.8 13.6H18.2Z" fill="url(#bsk-indie-r-crown)" stroke="#451a03" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Hyper-speed 4-point star sparks
    `<path d="M10.5 11.4L11.5 13.8L13.9 14.8L11.5 15.8L10.5 18.2L9.5 15.8L7.1 14.8L9.5 13.8Z" fill="#ffffff"/>` +
    `<path d="M37.8 11.8L38.7 13.8L40.7 14.7L38.7 15.6L37.8 17.6L36.9 15.6L34.9 14.7L36.9 13.8Z" fill="#fef08a"/>` +
    `<path d="M37 33.4L37.7 35L39.3 35.7L37.7 36.4L37 38L36.3 36.4L34.7 35.7L36.3 35Z" fill="#7cf7c8"/>`
  ),

  // =========================================================================
  // 24. MOD (Warden / Support) - Community Moderator
  // =========================================================================

  // mod.q - Flag Post: bold crimson moderation report pennant planted upright in steel-grey detection ring
  'mod.q': skillCard(
    'mod-q',
    {
      bg0: '#291015', bg1: '#160b0f', bg2: '#090608',
      glow0: '#e04848', glow1: '#94a3b8',
      rim0: '#fca5a5', rim1: '#e04848', rim2: '#475569',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-mod-q-flag" x1="18" y1="10" x2="38" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff7a7a"/><stop offset="45%" stop-color="#e04848"/><stop offset="100%" stop-color="#881337"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-mod-q-pole" x1="16" y1="9" x2="20" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f1f5f9"/><stop offset="55%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>`,
    // Glowing steel-grey & crimson detection zone ring on ground
    `<ellipse cx="22.5" cy="36" rx="15.5" ry="5.4" fill="#475569" fill-opacity="0.28" stroke="#94a3b8" stroke-width="1.4"/>` +
    `<ellipse cx="22.5" cy="36" rx="10.6" ry="3.4" stroke="#e04848" stroke-opacity="0.82" stroke-width="1.3" stroke-dasharray="3.4 2.2"/>` +
    `<path d="M8.5 36H11.2M33.8 36H36.5" stroke="#fca5a5" stroke-width="1.3" stroke-linecap="round"/>` +
    // Drop shadow for flag & pole
    `<path d="M18.8 12.2H20.8V36.8H18.8V12.2ZM20.8 13L38.6 18.8L20.8 25.4Z" fill="#03060e" opacity="0.56"/>` +
    // Bold fluttering crimson moderation report pennant
    `<path d="M18.8 11.4C24.5 11.8 30.8 14.8 38.2 17.6C31.2 20.6 24.8 22.8 18.8 24.4V11.4Z" fill="url(#bsk-mod-q-flag)" stroke="#2b0608" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M20.2 13.2C25 13.8 30 15.8 34.4 17.4" stroke="#fecaca" stroke-opacity="0.72" stroke-width="1" stroke-linecap="round"/>` +
    // Crisp white vector "!" warning mark on pennant
    `<path d="M24.2 14.5V18.8" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>` +
    `<circle cx="24.2" cy="21.2" r="1.05" fill="#ffffff"/>` +
    // Gleaming steel flagpole & finial orb anchored in socket
    `<rect x="16.8" y="10.2" width="2.8" height="25.6" rx="1.2" fill="url(#bsk-mod-q-pole)" stroke="#0f172a" stroke-width="1.05"/>` +
    `<circle cx="18.2" cy="9.6" r="2.2" fill="#e2e8f0" stroke="#0f172a" stroke-width="1"/>` +
    `<ellipse cx="18.2" cy="36" rx="3.4" ry="1.3" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.9"/>`
  ),

  // mod.w - Rules of Engagement: slate-blue hexagonal digital brick firewall deflecting blazing projectile into sparks
  'mod.w': skillCard(
    'mod-w',
    {
      bg0: '#121f33', bg1: '#0a1321', bg2: '#05080f',
      glow0: '#9fb4d0', glow1: '#38bdf8',
      rim0: '#e2e8f0', rim1: '#9fb4d0', rim2: '#334155',
      cx: 26, cy: 24,
    },
    `<linearGradient id="bsk-mod-w-wall" x1="23" y1="8" x2="36" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/><stop offset="42%" stop-color="#9fb4d0"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-mod-w-bolt" x1="7" y1="24" x2="23" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f97316" stop-opacity="0.15"/><stop offset="65%" stop-color="#ff5a5a"/><stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Firewall energy field glow behind barrier
    `<path d="M27.5 8.5C35.2 14.5 35.2 33.5 27.5 39.5" stroke="#38bdf8" stroke-opacity="0.34" stroke-width="7.5" stroke-linecap="round"/>` +
    // Drop shadow for curved firewall shield
    `<path d="M25.6 9.8C32.5 14.2 33.4 33.8 25.6 39.8L31.4 39.8C38.4 33.6 38.4 14.8 31.4 9.8Z" fill="#03060e" opacity="0.58"/>` +
    // Luminous slate-blue curved digital brick firewall
    `<path d="M24.6 8.8C31.4 13.8 32 34.2 24.6 39.2L30.8 39.2C37.4 33.6 37.4 14.4 30.8 8.8H24.6Z" fill="url(#bsk-mod-w-wall)" stroke="#0f172a" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Digital brick/hex grid seams etched across firewall
    `<path d="M27.8 14.5H34.2M29 20.5H35.6M29 27.5H35.6M27.8 33.5H34.2" stroke="#1e293b" stroke-width="1.15" stroke-linecap="round"/>` +
    `<path d="M31.6 10V14.5M32.8 20.5V27.5M31.6 33.5V38" stroke="#1e293b" stroke-width="1.05"/>` +
    `<path d="M26 10.6C30.4 15.8 30.6 32.2 26 37.4" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.2" stroke-linecap="round"/>` +
    // Incoming blazing projectile striking firewall from left
    `<path d="M6.8 24H23.2" stroke="url(#bsk-mod-w-bolt)" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M12.5 24H23.6" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>` +
    // Deflection burst & harmless ricocheting sparks
    `<path d="M25.2 19.2L26.5 22.8L30 24L26.5 25.2L25.2 28.8L23.9 25.2L20.4 24L23.9 22.8Z" fill="#ffffff"/>` +
    `<path d="M24.2 20.5L18.2 13.2M24.2 27.5L18.2 34.8M22 18.8L15.6 17.5M22 29.2L15.6 30.5" stroke="#7dd3fc" stroke-width="1.45" stroke-linecap="round"/>` +
    `<circle cx="16.8" cy="11.8" r="1.35" fill="#fef08a"/>` +
    `<circle cx="16.8" cy="36.2" r="1.35" fill="#38bdf8"/>`
  ),

  // mod.e - Mute: armored steel-slate speaker cone slashed through by crimson-silver ban-hammer mute bar
  'mod.e': skillCard(
    'mod-e',
    {
      bg0: '#181e2b', bg1: '#0e121c', bg2: '#07090f',
      glow0: '#8892a6', glow1: '#e04848',
      rim0: '#cbd5e1', rim1: '#8892a6', rim2: '#334155',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-mod-e-spk" x1="11" y1="14" x2="29" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/><stop offset="48%" stop-color="#8892a6"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-mod-e-slash" x1="9" y1="9" x2="39" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fecaca"/><stop offset="45%" stop-color="#e04848"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>`,
    // Dimmed / broken silenced acoustic wave arcs on right
    `<path d="M32.4 18.2C34.8 21.4 34.8 26.6 32.4 29.8" stroke="#64748b" stroke-opacity="0.65" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2.5 2.4"/>` +
    `<path d="M36.2 14.8C39.8 19.8 39.8 28.2 36.2 33.2" stroke="#475569" stroke-opacity="0.52" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2.8 2.8"/>` +
    // Drop shadow for speaker cone
    `<path d="M11.6 19.6H17.4L28 12.2V37.8L17.4 30.4H11.6Z" fill="#03060e" opacity="0.58"/>` +
    // Armored steel-slate speaker cone
    `<path d="M10.8 18.8H16.8L27.6 11.4V36.6L16.8 29.2H10.8C10 29.2 9.4 28.6 9.4 27.8V20.2C9.4 19.4 10 18.8 10.8 18.8Z" fill="url(#bsk-mod-e-spk)" stroke="#0f172a" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<path d="M16.8 19.2V28.8" stroke="#1e293b" stroke-width="1.2"/>` +
    `<path d="M18.4 19.4L25.6 14.6" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.15" stroke-linecap="round"/>` +
    `<ellipse cx="27.8" cy="24" rx="2.1" ry="11.8" fill="#1e293b" stroke="#94a3b8" stroke-width="1"/>` +
    // Heavy glowing crimson-silver ban-hammer mute slash bar across speaker
    `<path d="M9.6 9.6L38.4 38.4" stroke="#1f0507" stroke-width="6.2" stroke-linecap="round"/>` +
    `<path d="M9.6 9.6L38.4 38.4" stroke="url(#bsk-mod-e-slash)" stroke-width="3.8" stroke-linecap="round"/>` +
    `<path d="M10.4 9.2L37.8 36.6" stroke="#fff1f2" stroke-opacity="0.72" stroke-width="1" stroke-linecap="round"/>` +
    // Ban-hammer end-cap lug at top-left of slash bar
    `<rect x="7.8" y="8.2" width="6.2" height="3.2" rx="1" transform="rotate(-45 10.9 9.8)" fill="#e2e8f0" stroke="#450a0a" stroke-width="0.95"/>` +
    // Silence impact sparks
    `<circle cx="34.2" cy="11.8" r="1.3" fill="#ff5a5a"/>` +
    `<circle cx="13.5" cy="36.2" r="1.2" fill="#fca5a5"/>`
  ),

  // mod.r - Community Guidelines (ULT): crimson-and-steel prohibited-flight anchor ring + ground-lock cage over forbidden zone
  'mod.r': ultCard(
    'mod-r',
    {
      bg0: '#2d0c12', bg1: '#18080c', bg2: '#090406',
      glow0: '#e04848', glow1: '#9fb4d0',
      accent0: '#e04848', accent1: '#9fb4d0', haloCol: '#e04848',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-mod-r-ring" x1="10" y1="8" x2="38" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fecaca"/><stop offset="45%" stop-color="#e04848"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-mod-r-steel" x1="17" y1="12" x2="31" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="52%" stop-color="#9fb4d0"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>`,
    // Forbidden-zone isometric floor ring + vertical ground-lock energy cage bars
    `<ellipse cx="24" cy="36.4" rx="16.2" ry="4.8" fill="#991b1b" fill-opacity="0.34" stroke="#e04848" stroke-width="1.5"/>` +
    `<ellipse cx="24" cy="36.4" rx="10.8" ry="2.8" stroke="#fecaca" stroke-opacity="0.58" stroke-width="1" stroke-dasharray="3 2.2"/>` +
    `<path d="M9.6 22.5V35.2M15.2 26V38.2M32.8 26V38.2M38.4 22.5V35.2" stroke="#ff5a5a" stroke-opacity="0.54" stroke-width="1.25" stroke-linecap="round"/>` +
    // Drop shadow for central anchor ring
    `<circle cx="25" cy="22.8" r="11.8" stroke="#03060e" stroke-opacity="0.58" stroke-width="4.2"/>` +
    // Heavy steel anchor silhouette inside prohibition ring (grounded / no-fly)
    `<path d="M24 13.8V29.5M19.5 18.2H28.5M17.2 24.4C17.8 28.4 20.6 30.2 24 30.2C27.4 30.2 30.2 28.4 30.8 24.4" stroke="#0f172a" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 13.8V29.5M19.5 18.2H28.5M17.2 24.4C17.8 28.4 20.6 30.2 24 30.2C27.4 30.2 30.2 28.4 30.8 24.4" stroke="url(#bsk-mod-r-steel)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="13.2" r="2.2" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.2"/>` +
    // Blazing crimson-and-steel prohibited-flight ring & diagonal slash
    `<circle cx="24" cy="21.6" r="11.8" stroke="#260608" stroke-width="4.8"/>` +
    `<circle cx="24" cy="21.6" r="11.8" stroke="url(#bsk-mod-r-ring)" stroke-width="2.9"/>` +
    `<path d="M16 13.6L32 29.6" stroke="#260608" stroke-width="4.6" stroke-linecap="round"/>` +
    `<path d="M16 13.6L32 29.6" stroke="url(#bsk-mod-r-ring)" stroke-width="2.7" stroke-linecap="round"/>` +
    `<path d="M16.8 13.4L31.4 28" stroke="#fff1f2" stroke-opacity="0.68" stroke-width="0.85" stroke-linecap="round"/>` +
    // Downward ground-lock slam chevrons pinning enemies to floor
    `<path d="M21.4 33.8L24 36.4L26.6 33.8" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 31.2V36" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>`
  ),
};

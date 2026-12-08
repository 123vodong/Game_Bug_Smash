// src/three/hud/skill-icons-b6.js - Painted full-color MOBA skill emblems (Batch 6: em, cabler, viral, clip, ticket, aide; 24 skills).
// ViewBox 0 0 48 48, default 48x48, unique bsk-<champ>-<slot>-* <defs> IDs, zero <filter> tags, zero raw Unicode emojis.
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
    `<linearGradient id="bsk-${key}-bevel" x1="3" y1="3" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>` +
    `<stop offset="45%" stop-color="#ffffff" stop-opacity="0.06"/>` +
    `<stop offset="100%" stop-color="#000000" stop-opacity="0.26"/>` +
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
  const { bg0, bg1, bg2, glow0, glow1, accent, halo = accent, cx = 24, cy = 24 } = palette;
  const pip = (x, y) =>
    `<polygon points="${x},${y - 3.1} ${x + 3.1},${y} ${x},${y + 3.1} ${x - 3.1},${y}" fill="${halo}" fill-opacity="0.36"/>` +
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
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.58"/>` +
    `<stop offset="55%" stop-color="${glow1}" stop-opacity="0.24"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a"/>` +
    `<stop offset="28%" stop-color="${accent}"/>` +
    `<stop offset="52%" stop-color="#fbbf24"/>` +
    `<stop offset="76%" stop-color="${accent}"/>` +
    `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-bevel" x1="45" y1="3" x2="3" y2="45" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.72"/>` +
    `<stop offset="50%" stop-color="${accent}" stop-opacity="0.48"/>` +
    `<stop offset="100%" stop-color="#fbbf24" stop-opacity="0.65"/>` +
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

export const SKILL_ICONS_B6 = {
  // ============================================================================
  // 31. EM (Warden / top)
  // ============================================================================

  // em.q - Action Item (#f5d442): Glowing golden-yellow checklist ticket dart flying forward with unchecked box & red priority flag
  'em.q': skillCard(
    'em-q',
    {
      bg0: '#271f0a', bg1: '#161208', bg2: '#090704',
      glow0: '#f5d442', glow1: '#f97316',
      rim0: '#fef08a', rim1: '#f5d442', rim2: '#b45309',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-em-q-card" x1="11" y1="33" x2="39" y2="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="38%" stop-color="#f5d442"/>` +
      `<stop offset="78%" stop-color="#eab308"/>` +
      `<stop offset="100%" stop-color="#a16207"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-em-q-trail" x1="7" y1="40" x2="24" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f5d442" stop-opacity="0"/>` +
      `<stop offset="55%" stop-color="#f5d442" stop-opacity="0.72"/>` +
      `<stop offset="100%" stop-color="#fef9c3"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-em-q-flag" x1="16" y1="8" x2="29" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fca5a5"/>` +
      `<stop offset="40%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>`,
    // Velocity slipstream trails
    `<path d="M7.5 39.5L21 27.5" stroke="url(#bsk-em-q-trail)" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M11.5 41.2L22.5 31.4" stroke="url(#bsk-em-q-trail)" stroke-width="1.7" stroke-linecap="round" opacity="0.82"/>` +
    `<path d="M6.8 33.4L16.5 24.8" stroke="url(#bsk-em-q-trail)" stroke-width="1.5" stroke-linecap="round" opacity="0.74"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M12.2 27.8L28.8 13L39.6 10.6L35.4 20.6L19.8 35.8L12.2 27.8Z" fill="#03060e"/>` +
      `<path d="M19.5 18.8L17.4 9.2L28.6 11.4L20.4 16.2Z" fill="#03060e"/>` +
    `</g>` +
    // Aerodynamic golden checklist ticket dart
    `<path d="M12.2 27.8L28.8 13L39.6 10.6L35.4 20.6L19.8 35.8L12.2 27.8Z" fill="url(#bsk-em-q-card)" stroke="#241604" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Crisp specular leading edge
    `<path d="M14.6 27.3L29.1 14.4L37.4 12.2" stroke="#fffbeb" stroke-width="1.15" stroke-linecap="round" opacity="0.9"/>` +
    // Unchecked action-item square box + task lines on ticket face
    `<path d="M17.8 27.6L21.5 24.2L24.8 27.6L21.1 31L17.8 27.6Z" fill="#1e1506" stroke="#fef9c3" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M24.2 22L31.4 15.5M26.5 24.3L32.4 19" stroke="#713f12" stroke-width="1.55" stroke-linecap="round"/>` +
    // Crimson priority flag pinned into upper edge of ticket dart
    `<path d="M19.8 21.8L16.8 8.6" stroke="#e2e8f0" stroke-width="1.7" stroke-linecap="round"/>` +
    `<path d="M16.8 8.8L29.4 10.2C26.4 12.2 25.4 13.8 27.2 16L18.2 15.4Z" fill="url(#bsk-em-q-flag)" stroke="#3b0707" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<path d="M18.6 10.4L25.4 11.1" stroke="#fecaca" stroke-width="0.9" stroke-linecap="round" opacity="0.85"/>` +
    // Tip strike glare & sparks
    `<path d="M39.5 7.4L40.2 9.4L42.2 10.1L40.2 10.8L39.5 12.8L38.8 10.8L36.8 10.1L38.8 9.4Z" fill="#fef9c3"/>` +
    `<circle cx="37.4" cy="27.2" r="1.2" fill="#f5d442"/>` +
    `<circle cx="11.2" cy="18.2" r="1.1" fill="#fca5a5" opacity="0.85"/>`
  ),

  // em.w - Pep Talk (#6fa8ff): Radiant royal-blue executive megaphone projecting protective azure team shield dome & uplifting pulse waves
  'em.w': skillCard(
    'em-w',
    {
      bg0: '#0d2045', bg1: '#08132b', bg2: '#040814',
      glow0: '#6fa8ff', glow1: '#38bdf8',
      rim0: '#dbeafe', rim1: '#6fa8ff', rim2: '#1d4ed8',
      cx: 26, cy: 23,
    },
    `<linearGradient id="bsk-em-w-horn" x1="8" y1="18" x2="25" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#eff6ff"/>` +
      `<stop offset="35%" stop-color="#6fa8ff"/>` +
      `<stop offset="78%" stop-color="#2563eb"/>` +
      `<stop offset="100%" stop-color="#172554"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-em-w-dome" x1="27" y1="10" x2="41" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.85"/>` +
      `<stop offset="48%" stop-color="#38bdf8" stop-opacity="0.38"/>` +
      `<stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.72"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-em-w-wave" x1="25" y1="15" x2="36" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="55%" stop-color="#6fa8ff"/>` +
      `<stop offset="100%" stop-color="#22d3ee"/>` +
    `</linearGradient>`,
    // Protective azure team shield dome on right arc
    `<path d="M29.5 10.6C37.8 12.6 41.8 18.8 41.2 25.4C40.6 31.8 36 36.8 29 38.4C33.4 33.4 35.4 28.8 35.4 24.4C35.4 19.6 33.4 14.8 29.5 10.6Z" fill="url(#bsk-em-w-dome)" stroke="#bae6fd" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M31.6 12.4C37.8 14.6 40.3 19.8 39.8 25.2" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.85"/>` +
    // Sonic pep-talk pulse waves
    `<path d="M26.2 17.5C29.4 19.6 30.8 22.8 29.8 26.8C29.2 28.6 28.2 30.2 26.8 31.2" stroke="#6fa8ff" stroke-width="3.2" stroke-linecap="round" opacity="0.28"/>` +
    `<path d="M26.2 17.5C29.4 19.6 30.8 22.8 29.8 26.8C29.2 28.6 28.2 30.2 26.8 31.2" stroke="url(#bsk-em-w-wave)" stroke-width="1.75" stroke-linecap="round"/>` +
    `<path d="M29.4 14.2C33.8 17.2 35.6 21.8 34.4 27.6C33.6 30.6 32.1 32.8 30.2 34.4" stroke="#bae6fd" stroke-width="1.5" stroke-linecap="round" opacity="0.9"/>` +
    // Drop shadow for megaphone
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M8.6 22.8L22.6 13.8L26.2 28.6L10.8 29.8L8.6 22.8Z" fill="#03060e"/>` +
      `<path d="M12.2 29.5L15.4 37.8L19.4 36.8L16.8 29.1Z" fill="#03060e"/>` +
    `</g>` +
    // Megaphone pistol grip handle
    `<path d="M12 29L15.2 37.6C15.5 38.4 16.5 38.8 17.4 38.5L18.8 38C19.6 37.7 20 36.8 19.6 35.9L16.8 28.8Z" fill="#1e293b" stroke="#090d18" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M13.8 30.8L15.8 36.2" stroke="#64748b" stroke-width="1.05" stroke-linecap="round"/>` +
    // Executive royal-blue megaphone body
    `<path d="M8.4 23.2C7.8 23.5 7.6 24.2 7.8 24.9L9.4 29.5C9.6 30.2 10.3 30.6 11 30.5L25.4 29.1L21.8 13.8L8.4 23.2Z" fill="url(#bsk-em-w-horn)" stroke="#091326" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Crisp specular barrel ridge
    `<path d="M10.4 23.4L20.6 16.2" stroke="#eff6ff" stroke-width="1.35" stroke-linecap="round" opacity="0.88"/>` +
    // Polished silver mouthpiece & glowing bell rim
    `<ellipse cx="23.6" cy="21.4" rx="2.6" ry="7.9" transform="rotate(-13 23.6 21.4)" fill="#0f172a" stroke="#dbeafe" stroke-width="1.2"/>` +
    `<ellipse cx="23.9" cy="21.4" rx="1.2" ry="4.8" transform="rotate(-13 23.9 21.4)" fill="#38bdf8"/>` +
    // Uplifting team haste chevron & sparkle
    `<path d="M29.4 8.2L31.4 6.2L33.4 8.2" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M37.4 10.4L38 12L39.6 12.6L38 13.2L37.4 14.8L36.8 13.2L35.2 12.6L36.8 12Z" fill="#fef08a"/>`
  ),

  // em.e - Performance Review (#e8e8e8): Platinum-white rubric scorecard firing silver-red grading beam stamping a bold disarm lock bar
  'em.e': skillCard(
    'em-e',
    {
      bg0: '#212736', bg1: '#121620', bg2: '#07090f',
      glow0: '#e8e8e8', glow1: '#ef4444',
      rim0: '#ffffff', rim1: '#cbd5e1', rim2: '#64748b',
      cx: 26, cy: 24,
    },
    `<linearGradient id="bsk-em-e-card" x1="7" y1="11" x2="21" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="50%" stop-color="#e2e8f0"/>` +
      `<stop offset="100%" stop-color="#94a3b8"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-em-e-beam" x1="18" y1="24" x2="42" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="55%" stop-color="#fca5a5"/>` +
      `<stop offset="100%" stop-color="#ef4444"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-em-e-stamp" x1="27" y1="15" x2="41" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fecaca"/>` +
      `<stop offset="48%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>`,
    // Blazing silver-red grading beam firing left-to-right
    `<path d="M18 19.6L41.6 15.8V32.2L18 28.4Z" fill="#ef4444" opacity="0.22"/>` +
    `<path d="M18 24H41.5" stroke="#ef4444" stroke-width="5.2" stroke-linecap="round" opacity="0.34"/>` +
    `<path d="M18 24H41.5" stroke="url(#bsk-em-e-beam)" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M18 24H39.5" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.92"/>` +
    // Drop shadow for rubric scorecard
    `<rect x="7.4" y="11.5" width="14" height="25" rx="2.2" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.58"/>` +
    // Platinum-white rubric scorecard
    `<rect x="7.4" y="11.5" width="14" height="25" rx="2.2" fill="url(#bsk-em-e-card)" stroke="#1e293b" stroke-width="1.2"/>` +
    // Metallic top clipboard clamp
    `<rect x="11.2" y="9.5" width="6.4" height="3.6" rx="1.1" fill="#64748b" stroke="#0f172a" stroke-width="0.95"/>` +
    `<path d="M12.4 10.7H16.4" stroke="#f8fafc" stroke-width="0.9" stroke-linecap="round"/>` +
    // Rubric rows: checkmarks + red failing X
    `<path d="M10.2 17.8L11.4 19L13.5 16.6M15.2 18H18.8" stroke="#0f172a" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M10.2 23.4L13.2 26.4M13.2 23.4L10.2 26.4" stroke="#dc2626" stroke-width="1.45" stroke-linecap="round"/>` +
    `<path d="M15.2 24.9H18.8" stroke="#dc2626" stroke-width="1.25" stroke-linecap="round"/>` +
    `<path d="M10.2 31.2H18.6" stroke="#64748b" stroke-width="1.2" stroke-linecap="round"/>` +
    // Disarm lock-bar prohibition stamp on beam impact
    `<circle cx="33.5" cy="24" r="8.2" transform="translate(1 1.5)" fill="#03060e" opacity="0.52"/>` +
    `<circle cx="33.5" cy="24" r="8" fill="#180b10" stroke="url(#bsk-em-e-stamp)" stroke-width="2.3"/>` +
    // Silenced/disarmed mini-blade behind prohibition slash
    `<path d="M30.4 27.6L36.8 20.6M34.6 19.6L37.4 22.4" stroke="#94a3b8" stroke-width="1.45" stroke-linecap="round" opacity="0.72"/>` +
    // Bold crimson-silver disarm lock slash bar
    `<path d="M28.2 18.7L38.8 29.3" stroke="#1f0709" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M28.2 18.7L38.8 29.3" stroke="url(#bsk-em-e-stamp)" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M29.4 19.9L34.4 24.9" stroke="#ffffff" stroke-width="0.8" stroke-linecap="round" opacity="0.78"/>` +
    // Beam charge sparks
    `<path d="M25.2 12.6L25.8 14.3L27.5 14.9L25.8 15.5L25.2 17.2L24.6 15.5L22.9 14.9L24.6 14.3Z" fill="#ffffff"/>` +
    `<circle cx="39.8" cy="14" r="1.2" fill="#fca5a5"/>`
  ),

  // em.r - Mandatory 1-on-1 (#4a7bd0, Ult): Frosted glass-and-cobalt conference-room duel ring sealing two combatants inside golden-blue locked door beams
  'em.r': ultCard(
    'em-r',
    {
      bg0: '#0d1e42', bg1: '#081228', bg2: '#040713',
      glow0: '#4a7bd0', glow1: '#fbbf24',
      accent: '#60a5fa', halo: '#60a5fa',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-em-r-glass" x1="9" y1="16" x2="39" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#dbeafe" stop-opacity="0.58"/>` +
      `<stop offset="50%" stop-color="#4a7bd0" stop-opacity="0.34"/>` +
      `<stop offset="100%" stop-color="#1e3a8a" stop-opacity="0.62"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-em-r-lock" x1="19" y1="8" x2="29" y2="19" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="48%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-em-r-beam" x1="8" y1="18" x2="40" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#60a5fa"/>` +
      `<stop offset="50%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#60a5fa"/>` +
    `</linearGradient>`,
    // Floor shadow under conference arena
    `<ellipse cx="24" cy="34.5" rx="16" ry="7.2" fill="#03060e" opacity="0.62"/>` +
    // Back frosted-glass conference wall cylinder
    `<path d="M9.5 22.5C9.5 17.6 16 14.5 24 14.5C32 14.5 38.5 17.6 38.5 22.5V31.5C38.5 36.2 32 39.2 24 39.2C16 39.2 9.5 36.2 9.5 31.5Z" fill="url(#bsk-em-r-glass)" stroke="#93c5fd" stroke-width="1.2"/>` +
    // Frosted vertical glass mullions
    `<path d="M15.5 16.5V37.6M32.5 16.5V37.6" stroke="#dbeafe" stroke-opacity="0.32" stroke-width="0.9"/>` +
    // Two isolated duelists inside the 1-on-1 arena
    `<circle cx="17.8" cy="24.2" r="2.2" fill="#93c5fd" stroke="#0f172a" stroke-width="0.8"/>` +
    `<path d="M14.8 31.4C14.8 28.4 16.1 27.1 17.8 27.1C19.5 27.1 20.8 28.4 20.8 31.4Z" fill="#3b82f6" stroke="#0f172a" stroke-width="0.8"/>` +
    `<circle cx="30.2" cy="24.2" r="2.2" fill="#fca5a5" stroke="#0f172a" stroke-width="0.8"/>` +
    `<path d="M27.2 31.4C27.2 28.4 28.5 27.1 30.2 27.1C31.9 27.1 33.2 28.4 33.2 31.4Z" fill="#ef4444" stroke="#0f172a" stroke-width="0.8"/>` +
    // Center duel clash spark
    `<path d="M24 22.2L24.9 25L27.5 26L24.9 27L24 29.8L23.1 27L20.5 26L23.1 25Z" fill="#fef08a"/>` +
    // Front luminous golden-blue duel ring perimeter
    `<ellipse cx="24" cy="31.5" rx="14.6" ry="7.6" stroke="#60a5fa" stroke-width="2.4" opacity="0.34"/>` +
    `<ellipse cx="24" cy="31.5" rx="14.6" ry="7.6" stroke="#93c5fd" stroke-width="1.25"/>` +
    // Locked door beams sealing top threshold
    `<path d="M9.6 18.8H38.4" stroke="#fbbf24" stroke-width="3.6" stroke-linecap="round" opacity="0.28"/>` +
    `<path d="M9.6 18.8H38.4" stroke="url(#bsk-em-r-beam)" stroke-width="1.7" stroke-linecap="round"/>` +
    // Central gilded conference-room padlock sealing the ring
    `<path d="M21.2 14.2V12.2C21.2 10.4 22.4 9.2 24 9.2C25.6 9.2 26.8 10.4 26.8 12.2V14.2" stroke="#fef08a" stroke-width="1.9" stroke-linecap="round"/>` +
    `<rect x="19.6" y="13.8" width="8.8" height="7.4" rx="1.8" fill="url(#bsk-em-r-lock)" stroke="#2c1704" stroke-width="1.15"/>` +
    `<circle cx="24" cy="17" r="1.2" fill="#1e1b4b"/>` +
    `<path d="M24 17.8V19.6" stroke="#1e1b4b" stroke-width="1.1" stroke-linecap="round"/>`
  ),

  // ============================================================================
  // 32. CABLER (Skirmisher / jungle)
  // ============================================================================

  // cabler.q - Grapple Shot (#f2a900): Heavy industrial amber-gold Cat6 crimper grappling hook firing across brick wall on braided cable
  'cabler.q': skillCard(
    'cabler-q',
    {
      bg0: '#271a07', bg1: '#160f05', bg2: '#090603',
      glow0: '#f2a900', glow1: '#f97316',
      rim0: '#fde68a', rim1: '#f2a900', rim2: '#92400e',
      cx: 27, cy: 20,
    },
    `<linearGradient id="bsk-cabler-q-hook" x1="25" y1="8" x2="40" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="38%" stop-color="#f2a900"/>` +
      `<stop offset="78%" stop-color="#d97706"/>` +
      `<stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cabler-q-wall" x1="12" y1="22" x2="36" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/>` +
      `<stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cabler-q-cbl" x1="8" y1="39" x2="29" y2="19" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#b45309"/>` +
      `<stop offset="50%" stop-color="#f2a900"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Stylized dark office brick-wall obstacle silhouette being crossed
    `<path d="M18.5 27.5H39.5V39.5H18.5Z" fill="url(#bsk-cabler-q-wall)" stroke="#0f172a" stroke-width="1.15" opacity="0.72"/>` +
    `<path d="M18.5 31.5H39.5M18.5 35.5H39.5M25.5 27.5V31.5M32.5 27.5V31.5M22 31.5V35.5M29 31.5V35.5M36 31.5V35.5M25.5 35.5V39.5M32.5 35.5V39.5" stroke="#090d16" stroke-width="1.1"/>` +
    `<path d="M18.5 27.5H39.5" stroke="#fbbf24" stroke-opacity="0.4" stroke-width="0.9"/>` +
    // Drop shadow for taut cable + grappling hook
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<path d="M8.5 39.5L29 19" stroke="#03060e" stroke-width="4.4" stroke-linecap="round"/>` +
      `<path d="M26.5 14L38.2 9.8L34 21.5L30.8 18.2L29.8 17.2Z" fill="#03060e"/>` +
    `</g>` +
    // Taut braided amber-gold Cat6 grapple cable
    `<path d="M8.5 39.5L28.5 19.5" stroke="#241203" stroke-width="4.6" stroke-linecap="round"/>` +
    `<path d="M8.5 39.5L28.5 19.5" stroke="url(#bsk-cabler-q-cbl)" stroke-width="2.8" stroke-linecap="round"/>` +
    `<path d="M11 37L13.4 34.6M15.4 32.6L17.8 30.2M19.8 28.2L22.2 25.8M24.2 23.8L26.6 21.4" stroke="#78350f" stroke-width="1.15" stroke-linecap="round"/>` +
    // Heavy industrial crimper-jaw grappling hook + RJ45 crimp collar
    `<rect x="24.5" y="16.2" width="6.2" height="5.4" rx="1.1" transform="rotate(-45 27.6 18.9)" fill="#334155" stroke="#0f172a" stroke-width="1.1"/>` +
    `<path d="M27.4 13.8C29.8 9.2 35 7.8 39.4 9C35.2 10.6 33.4 12.6 32.2 15.2L35.4 12.6L32.8 15.8C35.4 14.6 37.4 12.8 39 8.6C40.2 13 38.8 18.2 34.2 20.6L31.2 18.6L29.4 16.8Z" fill="url(#bsk-cabler-q-hook)" stroke="#241203" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M30.4 12.4C32.4 10.2 34.8 9.4 37.4 9.5" stroke="#fffbeb" stroke-width="1" stroke-linecap="round" opacity="0.88"/>` +
    // 3x grapple swing pips upper-left
    `<circle cx="11" cy="14" r="1.7" fill="#f2a900" stroke="#fef9c3" stroke-width="0.6"/>` +
    `<circle cx="15.8" cy="11.2" r="1.7" fill="#f2a900" stroke="#fef9c3" stroke-width="0.6"/>` +
    `<circle cx="20.6" cy="9.4" r="1.7" fill="#fef08a" stroke="#ffffff" stroke-width="0.6"/>` +
    // Bite impact glint
    `<path d="M39.5 6.8L40.1 8.6L41.9 9.2L40.1 9.8L39.5 11.6L38.9 9.8L37.1 9.2L38.9 8.6Z" fill="#fef9c3"/>`
  ),

  // cabler.w - Zip Tie (#ffffff): Luminous white serrated nylon zip-tie cinching tightly in midair with glowing cyan locking teeth
  'cabler.w': skillCard(
    'cabler-w',
    {
      bg0: '#122436', bg1: '#0b1522', bg2: '#050910',
      glow0: '#ffffff', glow1: '#22d3ee',
      rim0: '#ffffff', rim1: '#bae6fd', rim2: '#0284c7',
      cx: 22, cy: 25,
    },
    `<linearGradient id="bsk-cabler-w-strap" x1="8" y1="14" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="48%" stop-color="#e2e8f0"/>` +
      `<stop offset="100%" stop-color="#94a3b8"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cabler-w-head" x1="25" y1="13" x2="35" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="55%" stop-color="#cbd5e1"/>` +
      `<stop offset="100%" stop-color="#64748b"/>` +
    `</linearGradient>`,
    // Cyan root-cinch aura ring inside the loop
    `<circle cx="20.8" cy="27.2" r="8.6" stroke="#22d3ee" stroke-width="3.2" opacity="0.28"/>` +
    `<circle cx="20.8" cy="27.2" r="8.6" stroke="#67e8f9" stroke-width="1.15" stroke-dasharray="2.4 2.2"/>` +
    // Inward cinch root chevrons
    `<path d="M16.5 24.4L19.4 27.2L16.5 30M25.1 24.4L22.2 27.2L25.1 30" stroke="#22d3ee" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.58">` +
      `<circle cx="20.8" cy="27.2" r="10.8" stroke="#03060e" stroke-width="4.4"/>` +
      `<path d="M28.2 19.6L40.5 8.2" stroke="#03060e" stroke-width="3.8" stroke-linecap="round"/>` +
    `</g>` +
    // Tapered serrated zip-tie tail whipping out top-right
    `<path d="M27.8 20.2L40.6 8.4" stroke="#0f172a" stroke-width="4.6" stroke-linecap="round"/>` +
    `<path d="M27.8 20.2L40.6 8.4" stroke="url(#bsk-cabler-w-strap)" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M31.4 16.9L32.8 15.6M34.2 14.3L35.6 13M37 11.7L38.4 10.4" stroke="#22d3ee" stroke-width="1.4" stroke-linecap="round"/>` +
    // Circular nylon zip-tie loop
    `<circle cx="20.8" cy="27.2" r="10.8" stroke="#0f172a" stroke-width="5"/>` +
    `<circle cx="20.8" cy="27.2" r="10.8" stroke="url(#bsk-cabler-w-strap)" stroke-width="3.1"/>` +
    // Specular white sheen along nylon strap
    `<path d="M11.6 24.8C12.6 19.6 17.2 16.5 22.4 16.6" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity="0.95"/>` +
    // Chunky square ratchet lock head
    `<rect x="24.8" y="15.2" width="7.8" height="7.4" rx="1.4" transform="rotate(-42 28.7 18.9)" fill="url(#bsk-cabler-w-head)" stroke="#0f172a" stroke-width="1.2"/>` +
    // Glowing cyan locking teeth slot
    `<rect x="27.1" y="17.5" width="3.4" height="2.8" rx="0.6" transform="rotate(-42 28.8 18.9)" fill="#083344" stroke="#22d3ee" stroke-width="0.9"/>` +
    `<circle cx="28.8" cy="18.9" r="0.9" fill="#ecfeff"/>` +
    // Sparkles
    `<path d="M37 18.6L37.6 20.3L39.3 20.9L37.6 21.5L37 23.2L36.4 21.5L34.7 20.9L36.4 20.3Z" fill="#67e8f9"/>`
  ),

  // cabler.e - Static Shock (#ffe14d): Cracking lemon-gold electrostatic arc ring discharging radially from grounded copper wire coil with protective shell
  'cabler.e': skillCard(
    'cabler-e',
    {
      bg0: '#262109', bg1: '#151206', bg2: '#090803',
      glow0: '#ffe14d', glow1: '#f59e0b',
      rim0: '#fef9c3', rim1: '#ffe14d', rim2: '#ca8a04',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-cabler-e-cu" x1="16" y1="16" x2="32" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fed7aa"/>` +
      `<stop offset="42%" stop-color="#ea580c"/>` +
      `<stop offset="82%" stop-color="#b45309"/>` +
      `<stop offset="100%" stop-color="#431407"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-cabler-e-sh" cx="20" cy="19" r="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3" stop-opacity="0.34"/>` +
      `<stop offset="65%" stop-color="#ffe14d" stop-opacity="0.14"/>` +
      `<stop offset="100%" stop-color="#38bdf8" stop-opacity="0.42"/>` +
    `</radialGradient>`,
    // Protective electrostatic bubble shell
    `<circle cx="24" cy="24" r="15.8" fill="url(#bsk-cabler-e-sh)" stroke="#ffe14d" stroke-width="2.6" opacity="0.28"/>` +
    `<circle cx="24" cy="24" r="15.2" stroke="#fef08a" stroke-width="1.25"/>` +
    `<path d="M13.5 16.5C16.2 12.6 20.8 10.6 25.4 11" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round" opacity="0.75"/>` +
    // Drop shadow for copper coil
    `<rect x="17" y="16.5" width="14" height="14.5" rx="3.2" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.58"/>` +
    // Grounded copper wire coil cylinder
    `<rect x="17.2" y="16.6" width="13.6" height="14.2" rx="2.8" fill="url(#bsk-cabler-e-cu)" stroke="#2c1205" stroke-width="1.2"/>` +
    // Individual horizontal copper windings + specular shine
    `<path d="M17.8 20H30.2M17.8 23.6H30.2M17.8 27.2H30.2" stroke="#431407" stroke-width="1.15"/>` +
    `<path d="M19.8 18.4H24.6M19.8 21.8H24.6M19.8 25.4H24.6M19.8 28.9H24.6" stroke="#ffedd5" stroke-width="1" stroke-linecap="round" opacity="0.78"/>` +
    // Ground symbol base underneath coil
    `<path d="M24 31V34.2M20.4 34.4H27.6M21.8 36.4H26.2M23.1 38.2H24.9" stroke="#fef08a" stroke-width="1.35" stroke-linecap="round"/>` +
    // Cracking radial lemon-gold & white electrostatic arcs
    `<path d="M24 16.4L21.8 11.4L25.4 9.6L23.5 6.4" stroke="#ffe14d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.4"/>` +
    `<path d="M24 16.4L21.8 11.4L25.4 9.6L23.5 6.4" stroke="#fef9c3" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M17 22.8L11.6 20.5L10.4 24.2L6.8 22.8" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M31 23.2L36.2 20.6L37.4 24.4L41.4 23" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M16.5 17.2L12.6 13.8L13.8 11.4" stroke="#38bdf8" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M31.5 17.2L35.4 13.8L34.2 11.4" stroke="#38bdf8" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="23.6" r="2.2" fill="#fef9c3" opacity="0.88"/>`
  ),

  // cabler.r - Live Wire (#4fc3f7, Ult): High-voltage frayed electric-blue copper power cable lashing onto glowing target with blinding cyan stun sparks
  'cabler.r': ultCard(
    'cabler-r',
    {
      bg0: '#09223a', bg1: '#051426', bg2: '#030812',
      glow0: '#4fc3f7', glow1: '#fbbf24',
      accent: '#4fc3f7', halo: '#38bdf8',
      cx: 28, cy: 20,
    },
    `<linearGradient id="bsk-cabler-r-ins" x1="8" y1="39" x2="25" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1e293b"/>` +
      `<stop offset="48%" stop-color="#0284c7"/>` +
      `<stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cabler-r-cu" x1="21" y1="25" x2="33" y2="15" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb923c"/>` +
      `<stop offset="55%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Glowing target reticle at upper-right being lashed
    `<circle cx="33.5" cy="15.5" r="7.4" fill="#ef4444" opacity="0.22"/>` +
    `<circle cx="33.5" cy="15.5" r="5.6" stroke="#fca5a5" stroke-width="1.35" stroke-dasharray="3.2 2"/>` +
    `<circle cx="33.5" cy="15.5" r="2.6" fill="#fef08a" stroke="#ef4444" stroke-width="1"/>` +
    // Drop shadow for thick power cable
    `<path d="M8.8 39.2C14.5 34.8 18.8 29.8 24.4 24.2" transform="translate(1.2 1.8)" stroke="#03060e" stroke-width="6.4" stroke-linecap="round" opacity="0.58"/>` +
    // Heavy insulated electric-blue power cable
    `<path d="M8.8 39.2C14.5 34.8 18.8 29.8 24.4 24.2" stroke="#081220" stroke-width="6.8" stroke-linecap="round"/>` +
    `<path d="M8.8 39.2C14.5 34.8 18.8 29.8 24.4 24.2" stroke="url(#bsk-cabler-r-ins)" stroke-width="4.6" stroke-linecap="round"/>` +
    `<path d="M10.4 37C14.8 33.4 18.4 29.3 22.8 24.8" stroke="#bae6fd" stroke-width="1.15" stroke-linecap="round" opacity="0.82"/>` +
    // Stripped jacket collar
    `<path d="M21.8 22.4L26.2 26.8" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>` +
    // Frayed splayed copper power strands lashing onto target
    `<path d="M24.2 24.2L31.4 17M23.6 23.2L28.6 14.6L32.6 15.2M25.2 24.8L33.4 20.6L34.2 16.4" stroke="url(#bsk-cabler-r-cu)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Blinding high-voltage cyan-white stun arcs erupting at impact
    `<path d="M33.5 15.5L27 9.6L29.6 8.2M33.5 15.5L39.6 11.4M33.5 15.5L39.8 19.6L37.6 23.4M33.5 15.5L26.2 29.6" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.34"/>` +
    `<path d="M33.5 15.5L27 9.6L29.6 8.2M33.5 15.5L39.6 11.4M33.5 15.5L39.8 19.6L37.6 23.4" stroke="#ecfeff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Blinding central stun burst star
    `<path d="M33.5 10.6L34.6 14.3L38.3 15.5L34.6 16.7L33.5 20.4L32.4 16.7L28.7 15.5L32.4 14.3Z" fill="#ffffff"/>`
  ),

  // ============================================================================
  // 33. VIRAL (Mage / mid)
  // ============================================================================

  // viral.q - Hot Take (#ff7a45): Blazing tangerine-crimson flame quote-bubble rocketing forward and ricocheting embers
  'viral.q': skillCard(
    'viral-q',
    {
      bg0: '#301208', bg1: '#1b0b06', bg2: '#0b0403',
      glow0: '#ff7a45', glow1: '#ef4444',
      rim0: '#fed7aa', rim1: '#ff7a45', rim2: '#b91c1c',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-viral-q-flm" x1="12" y1="34" x2="36" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#dc2626"/>` +
      `<stop offset="45%" stop-color="#ff7a45"/>` +
      `<stop offset="82%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#fef9c3"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-viral-q-bub" x1="15" y1="15" x2="33" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fff7ed"/>` +
      `<stop offset="35%" stop-color="#fb923c"/>` +
      `<stop offset="82%" stop-color="#ea580c"/>` +
      `<stop offset="100%" stop-color="#9a3412"/>` +
    `</linearGradient>`,
    // Molten rocket flame tail + ricochet bounce arcs
    `<path d="M7.8 36.2C11.5 33.6 14.8 30.8 18 28.4" stroke="#ff7a45" stroke-width="5.2" stroke-linecap="round" opacity="0.34"/>` +
    `<path d="M8.5 35.8C12 33.2 15.2 30.5 18.2 28.2" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M31.6 16.5C34.4 13.6 36.8 11.8 39.2 11.2" stroke="#fbbf24" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="2.1 2"/>` +
    `<path d="M31.2 28.8C34.2 31.4 36.2 33.4 37.8 36.2" stroke="#fb923c" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="2.1 2"/>` +
    // Drop shadow
    `<path d="M14.2 22.8C14.2 15.6 20 11.2 27.6 11.8C32.4 12.2 36 16 35.8 21.6C35.6 26.8 31.6 30.2 25.8 30.4L19.6 34.4L20.6 29.2C16.8 28 14.2 25.8 14.2 22.8Z" transform="translate(1.1 1.8)" fill="#03060e" opacity="0.58"/>` +
    // Outer leaping flame crown around speech bubble
    `<path d="M12.2 23.6C12 17.6 15.8 13.4 20.6 11.6C19.8 10 21.4 8 24.4 7.6C23.8 9.6 25.4 10.6 27.4 10.2C32.4 9.4 37.4 14.4 37.4 20.8C37.4 27 32.8 31.6 26 31.8L18.4 36.2L19.6 30.4C15.2 29.4 12.4 26.8 12.2 23.6Z" fill="url(#bsk-viral-q-flm)" stroke="#3b0a05" stroke-width="1.2" stroke-linejoin="round"/>` +
    // Inner glowing quote bubble core
    `<path d="M16 22.4C16 17.8 20.2 14.6 25.8 14.6C30.8 14.6 34.2 17.6 34.2 21.8C34.2 26 30.6 28.8 25.6 28.8L21.2 31.4L21.9 28.2C18.3 27.4 16 25.2 16 22.4Z" fill="url(#bsk-viral-q-bub)" stroke="#7c2d12" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Crisp white geometric double quote glyphs inside bubble
    `<path d="M21.2 20.4H23.6V22.8C23.6 24.2 22.6 25 21.2 25.2M26.8 20.4H29.2V22.8C29.2 24.2 28.2 25 26.8 25.2" stroke="#ffffff" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Two ricocheting secondary ember orbs
    `<circle cx="39.4" cy="11.2" r="2.7" fill="#fbbf24" stroke="#7c2d12" stroke-width="0.9"/>` +
    `<circle cx="39.2" cy="10.8" r="1.1" fill="#ffffff"/>` +
    `<circle cx="38" cy="36.2" r="2.5" fill="#ff7a45" stroke="#7c2d12" stroke-width="0.9"/>` +
    `<circle cx="37.8" cy="35.8" r="1" fill="#fef08a"/>`
  ),

  // viral.w - Hashtag (#ff4f8b): Razor-sharp neon hot-pink `#` monogram glowing with concentric trending-radar rings
  'viral.w': skillCard(
    'viral-w',
    {
      bg0: '#2e0b1f', bg1: '#180713', bg2: '#0a0308',
      glow0: '#ff4f8b', glow1: '#ec4899',
      rim0: '#fbcfe8', rim1: '#ff4f8b', rim2: '#9d174d',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-viral-w-hash" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="28%" stop-color="#f9a8d4"/>` +
      `<stop offset="66%" stop-color="#ff4f8b"/>` +
      `<stop offset="100%" stop-color="#9d174d"/>` +
    `</linearGradient>`,
    // Concentric trending-radar rings & cardinal reticle ticks
    `<circle cx="24" cy="24" r="17.2" stroke="#ff4f8b" stroke-width="1.1" stroke-opacity="0.34" stroke-dasharray="5 3"/>` +
    `<circle cx="24" cy="24" r="12.4" stroke="#f9a8d4" stroke-width="1.2" stroke-opacity="0.52"/>` +
    `<path d="M24 5.2V8.2M24 39.8V42.8M5.2 24H8.2M39.8 24H42.8" stroke="#fbcfe8" stroke-width="1.25" stroke-linecap="round" opacity="0.65"/>` +
    // Drop shadow for razor hashtag
    `<g transform="translate(1.3 1.9)" opacity="0.6">` +
      `<path d="M20.4 10.6L16.4 37.4M31.6 10.6L27.6 37.4M10.4 18.8H38.2M9.8 29.2H37.6" stroke="#03060e" stroke-width="5.2" stroke-linecap="round"/>` +
    `</g>` +
    // Soft hot-pink neon aura behind hashtag
    `<path d="M20.4 10.6L16.4 37.4M31.6 10.6L27.6 37.4M10.4 18.8H38.2M9.8 29.2H37.6" stroke="#ff4f8b" stroke-width="7.2" stroke-linecap="round" opacity="0.26"/>` +
    // Sculpted razor-sharp neon `#` monogram
    `<path d="M20.4 10.6L16.4 37.4M31.6 10.6L27.6 37.4M10.4 18.8H38.2M9.8 29.2H37.6" stroke="#2d0517" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M20.4 10.6L16.4 37.4M31.6 10.6L27.6 37.4M10.4 18.8H38.2M9.8 29.2H37.6" stroke="url(#bsk-viral-w-hash)" stroke-width="3.2" stroke-linecap="round"/>` +
    // Specular edge ridges on hash bars
    `<path d="M20 11.8L18.4 22.6M31.2 11.8L29.6 22.6M12 18.2H25.2" stroke="#ffffff" stroke-width="0.95" stroke-linecap="round" opacity="0.88"/>` +
    // Trending radar glint stars
    `<path d="M36.8 9.2L37.4 10.8L39 11.4L37.4 12L36.8 13.6L36.2 12L34.6 11.4L36.2 10.8Z" fill="#fef08a"/>` +
    `<circle cx="11.4" cy="36.2" r="1.4" fill="#f9a8d4"/>`
  ),

  // viral.e - Clickbait (#ff9ecb): Pastel-magenta fishing hook dangling sparkling red-play-button thumbnail luring charmed hearts in cone
  'viral.e': skillCard(
    'viral-e',
    {
      bg0: '#2c1024', bg1: '#180916', bg2: '#0b040a',
      glow0: '#ff9ecb', glow1: '#ec4899',
      rim0: '#fce7f3', rim1: '#ff9ecb', rim2: '#be185d',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-viral-e-cone" x1="24" y1="8" x2="24" y2="42" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff9ecb" stop-opacity="0.34"/>` +
      `<stop offset="100%" stop-color="#ec4899" stop-opacity="0.04"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-viral-e-play" x1="16" y1="18" x2="34" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb7185"/>` +
      `<stop offset="48%" stop-color="#ef4444"/>` +
      `<stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-viral-e-hook" x1="18" y1="6" x2="28" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="55%" stop-color="#f9a8d4"/>` +
      `<stop offset="100%" stop-color="#db2777"/>` +
    `</linearGradient>`,
    // Luminous charm cone beam fanning downward
    `<path d="M23.5 9L7.5 39.5H40.5L24.5 9Z" fill="url(#bsk-viral-e-cone)"/>` +
    `<path d="M23.5 9L9.4 39M24.5 9L38.6 39" stroke="#f9a8d4" stroke-opacity="0.32" stroke-width="0.95" stroke-dasharray="2.5 2.5"/>` +
    // Fishing line & pastel-magenta barbed J-hook from top
    `<path d="M24 5.5V16.8C24 20.6 20.8 22.6 18 21.8C15.8 21.2 14.8 19 15.8 17.2L17.6 18.6" stroke="#2d081c" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M24 5.5V16.8C24 20.6 20.8 22.6 18 21.8C15.8 21.2 14.8 19 15.8 17.2L17.6 18.6" stroke="url(#bsk-viral-e-hook)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow for dangling video play thumbnail
    `<rect x="16.4" y="19.8" width="18" height="12.6" rx="3" transform="rotate(-7 25.4 26.1) translate(1.1 1.7)" fill="#03060e" opacity="0.58"/>` +
    // Glossy red clickbait video thumbnail with crisp white play triangle
    `<g transform="rotate(-7 25.4 26.1)">` +
      `<rect x="16.4" y="19.8" width="18" height="12.6" rx="3" fill="url(#bsk-viral-e-play)" stroke="#3b0612" stroke-width="1.2"/>` +
      `<path d="M18.6 21.4H32.2" stroke="#fecdd3" stroke-width="1" stroke-linecap="round" opacity="0.72"/>` +
      `<polygon points="23.2,23 29.4,26.1 23.2,29.2" fill="#ffffff" stroke="#7f1d1d" stroke-width="0.6" stroke-linejoin="round"/>` +
    `</g>` +
    // Two glowing charmed heart silhouettes lured upward in the cone
    `<path d="M13.5 34.4C13.5 32.9 11.4 32.4 10.6 33.8C9.8 32.4 7.7 32.9 7.7 34.4C7.7 36.2 10.6 38.2 10.6 38.2C10.6 38.2 13.5 36.2 13.5 34.4Z" fill="#ff9ecb" stroke="#4c0519" stroke-width="0.9"/>` +
    `<path d="M39.8 35.8C39.8 34.5 38 34.1 37.3 35.3C36.6 34.1 34.8 34.5 34.8 35.8C34.8 37.3 37.3 39 37.3 39C37.3 39 39.8 37.3 39.8 35.8Z" fill="#f472b6" stroke="#4c0519" stroke-width="0.9"/>` +
    // Clickbait glitter sparkles
    `<path d="M34.6 13.2L35.3 15L37.1 15.7L35.3 16.4L34.6 18.2L33.9 16.4L32.1 15.7L33.9 15Z" fill="#fef08a"/>` +
    `<path d="M12.4 25.4L12.9 26.7L14.2 27.2L12.9 27.7L12.4 29L11.9 27.7L10.6 27.2L11.9 26.7Z" fill="#ffffff"/>`
  ),

  // viral.r - Going Viral (#ff4f8b, Ult): Explosive neon-pink-and-gold viral trend graph skyrocketing through five star-linked bounce nodes
  'viral.r': ultCard(
    'viral-r',
    {
      bg0: '#2f0920', bg1: '#180614', bg2: '#09030a',
      glow0: '#ff4f8b', glow1: '#fbbf24',
      accent: '#ff4f8b', halo: '#ff4f8b',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-viral-r-line" x1="10" y1="36" x2="39" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f472b6"/>` +
      `<stop offset="45%" stop-color="#ff4f8b"/>` +
      `<stop offset="80%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-viral-r-fill" x1="24" y1="12" x2="24" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff4f8b" stop-opacity="0.34"/>` +
      `<stop offset="100%" stop-color="#ff4f8b" stop-opacity="0"/>` +
    `</linearGradient>`,
    // Subtle dark-magenta analytics chart grid
    `<path d="M10 16H38M10 23H38M10 30H38M16 11V37M24 11V37M32 11V37" stroke="#f9a8d4" stroke-opacity="0.14" stroke-width="0.8"/>` +
    // Area glow under 5-hop skyrocketing trend graph
    `<path d="M10.5 35.5L17.2 25.4L23.2 29.8L30.8 18.6L38.2 10.6V37H10.5Z" fill="url(#bsk-viral-r-fill)"/>` +
    // Drop shadow for blazing chain
    `<path d="M10.5 35.5L17.2 25.4L23.2 29.8L30.8 18.6L38.2 10.6" transform="translate(1.1 1.7)" stroke="#03060e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.58"/>` +
    // Blazing neon-pink-to-gold 5-hop chain line
    `<path d="M10.5 35.5L17.2 25.4L23.2 29.8L30.8 18.6L38.2 10.6" stroke="#ff4f8b" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.32"/>` +
    `<path d="M10.5 35.5L17.2 25.4L23.2 29.8L30.8 18.6L38.2 10.6" stroke="url(#bsk-viral-r-line)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M10.5 35.5L17.2 25.4L23.2 29.8L30.8 18.6L38.2 10.6" stroke="#ffffff" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>` +
    // Skyrocketing arrowhead at 5th node
    `<path d="M33.2 10.4L38.8 10L38.4 15.6" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    // 5 distinct glowing star-linked bounce nodes
    `<circle cx="10.5" cy="35.5" r="2.7" fill="#ff4f8b" stroke="#fef9c3" stroke-width="0.9"/>` +
    `<circle cx="17.2" cy="25.4" r="3" fill="#ff4f8b" stroke="#fef9c3" stroke-width="0.95"/>` +
    `<circle cx="23.2" cy="29.8" r="2.9" fill="#fb7185" stroke="#fef9c3" stroke-width="0.95"/>` +
    `<circle cx="30.8" cy="18.6" r="3.2" fill="#fbbf24" stroke="#ffffff" stroke-width="1"/>` +
    `<path d="M38.2 6.8L39.2 9.6L42 10.6L39.2 11.6L38.2 14.4L37.2 11.6L34.4 10.6L37.2 9.6Z" fill="#ffffff"/>` +
    `<circle cx="17.2" cy="25.4" r="1.1" fill="#ffffff"/>` +
    `<circle cx="30.8" cy="18.6" r="1.2" fill="#ffffff"/>`
  ),

  // ============================================================================
  // 34. CLIP (Marksman / bot)
  // ============================================================================

  // clip.q - Cold Open (#ffd23f): Snapping black-and-gold director's slate clapperboard firing blazing golden spotlight beam
  'clip.q': skillCard(
    'clip-q',
    {
      bg0: '#271e08', bg1: '#151006', bg2: '#090703',
      glow0: '#ffd23f', glow1: '#f59e0b',
      rim0: '#fef08a', rim1: '#ffd23f', rim2: '#b45309',
      cx: 26, cy: 23,
    },
    `<linearGradient id="bsk-clip-q-beam" x1="21" y1="20" x2="43" y2="20" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="32%" stop-color="#fef08a" stop-opacity="0.9"/>` +
      `<stop offset="72%" stop-color="#ffd23f" stop-opacity="0.48"/>` +
      `<stop offset="100%" stop-color="#f59e0b" stop-opacity="0.05"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-clip-q-slate" x1="8" y1="20" x2="26" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#334155"/>` +
      `<stop offset="55%" stop-color="#1e293b"/>` +
      `<stop offset="100%" stop-color="#090d16"/>` +
    `</linearGradient>`,
    // Blazing golden spotlight bolt wedge firing from clapper jaws
    `<path d="M22.8 18.8L43 10.6V29.4L22.8 22.8Z" fill="url(#bsk-clip-q-beam)"/>` +
    `<path d="M22.5 20.6L42.2 20" stroke="#fef08a" stroke-width="3.6" stroke-linecap="round" opacity="0.45"/>` +
    `<path d="M22.5 20.6L42.2 20" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>` +
    // Drop shadow for clapperboard
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="7.8" y="21.4" width="17.8" height="15" rx="1.8" fill="#03060e"/>` +
      `<path d="M7.8 20.2L24.8 13L26.4 16.8L9.4 24Z" fill="#03060e"/>` +
    `</g>` +
    // Black-and-gold director's slate body
    `<rect x="7.8" y="21.4" width="17.8" height="15" rx="1.8" fill="url(#bsk-clip-q-slate)" stroke="#090b10" stroke-width="1.2"/>` +
    `<rect x="7.8" y="21.4" width="17.8" height="3.6" rx="0.8" fill="#ffd23f" stroke="#090b10" stroke-width="0.9"/>` +
    // Diagonal black clapper stripes on lower bar
    `<path d="M11 21.6L13 24.8M16.2 21.6L18.2 24.8M21.4 21.6L23.4 24.8" stroke="#0f172a" stroke-width="1.8"/>` +
    // Slate chalk lines
    `<path d="M10.4 28.4H22.8M10.4 31.8H18.4" stroke="#cbd5e1" stroke-width="1.15" stroke-linecap="round" opacity="0.82"/>` +
    // Snapping upper hinged clapper arm (angled open mid-clap)
    `<path d="M7.6 19.6L24.2 12.2L25.9 15.9L9.3 23.3Z" fill="#ffd23f" stroke="#090b10" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M11.6 17.8L14.2 21.1M16.4 15.7L19 19M21.2 13.6L23.8 16.9" stroke="#0f172a" stroke-width="1.9"/>` +
    // Brass hinge rivet & snap sparks
    `<circle cx="9.6" cy="21.8" r="1.5" fill="#fef08a" stroke="#713f12" stroke-width="0.8"/>` +
    `<path d="M26.6 15.2L27.4 17.2L29.4 18L27.4 18.8L26.6 20.8L25.8 18.8L23.8 18L25.8 17.2Z" fill="#ffffff"/>` +
    `<circle cx="36.2" cy="14.6" r="1.2" fill="#fef08a"/>`
  ),

  // clip.w - Ring Light (#ffffff): Radiant pure-white LED studio ring light on sleek stand casting cyan-gold buff halo
  'clip.w': skillCard(
    'clip-w',
    {
      bg0: '#142238', bg1: '#0b1322', bg2: '#050810',
      glow0: '#ffffff', glow1: '#38bdf8',
      rim0: '#ffffff', rim1: '#bae6fd', rim2: '#f59e0b',
      cx: 24, cy: 20,
    },
    `<linearGradient id="bsk-clip-w-led" x1="13" y1="9" x2="35" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="50%" stop-color="#e0f2fe"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-clip-w-halo" x1="8" y1="8" x2="40" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8"/>` +
      `<stop offset="50%" stop-color="#ffffff"/>` +
      `<stop offset="100%" stop-color="#fbbf24"/>` +
    `</linearGradient>`,
    // Luminous concentric cyan-gold buff & vision halo
    `<circle cx="24" cy="20" r="16.2" stroke="url(#bsk-clip-w-halo)" stroke-width="1.2" stroke-opacity="0.48" stroke-dasharray="4.2 2.8"/>` +
    `<circle cx="24" cy="20" r="12.5" stroke="#ffffff" stroke-width="5.2" stroke-opacity="0.22"/>` +
    // Sleek dark gunmetal studio tripod stand below
    `<path d="M24 31V41.5M24 36.2L16.4 41.6M24 36.2L31.6 41.6" stroke="#090d16" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M24 31V41.5M24 36.2L16.4 41.6M24 36.2L31.6 41.6" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>` +
    `<rect x="21.8" y="30.2" width="4.4" height="3.2" rx="0.8" fill="#475569" stroke="#0f172a" stroke-width="0.9"/>` +
    // Drop shadow for LED ring light
    `<circle cx="24" cy="20" r="10.8" transform="translate(1.1 1.7)" stroke="#03060e" stroke-width="4.8" opacity="0.55"/>` +
    // Radiant pure-white LED studio ring light
    `<circle cx="24" cy="20" r="10.8" stroke="#1e293b" stroke-width="5.2"/>` +
    `<circle cx="24" cy="20" r="10.8" stroke="url(#bsk-clip-w-led)" stroke-width="3.4"/>` +
    `<circle cx="24" cy="20" r="10.8" stroke="#ffffff" stroke-width="1.4"/>` +
    // Tiny center studio phone holder clip & subtle cyan eye/spotted gleam inside ring
    `<rect x="21.4" y="19.6" width="5.2" height="7.6" rx="1.1" fill="#0f172a" stroke="#64748b" stroke-width="0.95"/>` +
    `<rect x="22.4" y="20.7" width="3.2" height="5.2" rx="0.4" fill="#38bdf8"/>` +
    `<path d="M24 27.2V30.4" stroke="#64748b" stroke-width="1.3"/>` +
    // Four radiant flare glints
    `<path d="M24 5.2L24.7 7.2L26.7 7.9L24.7 8.6L24 10.6L23.3 8.6L21.3 7.9L23.3 7.2Z" fill="#ffffff"/>` +
    `<circle cx="38.2" cy="14.2" r="1.3" fill="#fef08a"/>` +
    `<circle cx="9.8" cy="14.8" r="1.2" fill="#38bdf8"/>`
  ),

  // clip.e - Jump Cut (#ff6b35): Vivid vermilion cinema filmstrip spliced cleanly by glowing orange scissors with twin blink-back arrow
  'clip.e': skillCard(
    'clip-e',
    {
      bg0: '#2d1309', bg1: '#190b07', bg2: '#0a0504',
      glow0: '#ff6b35', glow1: '#fb923c',
      rim0: '#fed7aa', rim1: '#ff6b35', rim2: '#c2410c',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-clip-e-film" x1="7" y1="18" x2="41" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb923c"/>` +
      `<stop offset="50%" stop-color="#ff6b35"/>` +
      `<stop offset="100%" stop-color="#9a3412"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-clip-e-bld" x1="19" y1="14" x2="29" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="55%" stop-color="#fed7aa"/>` +
      `<stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>`,
    // Twin blink-forward & cut-back return arrows curving above and below
    `<path d="M12.5 13.8C17.8 9.2 28.5 9 34.4 12.8" stroke="#fed7aa" stroke-width="1.65" stroke-linecap="round"/>` +
    `<path d="M31.6 10L35.2 13L31 14.4" stroke="#fed7aa" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M35.5 36.2C30.2 40.4 19.5 40.6 13.6 36.8" stroke="#ff6b35" stroke-width="1.65" stroke-linecap="round"/>` +
    `<path d="M16.4 39.6L12.8 36.6L17 35.2" stroke="#ff6b35" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow for split filmstrip halves
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="7" y="19.5" width="14.5" height="12.5" rx="1.2" fill="#03060e"/>` +
      `<rect x="26.5" y="16.5" width="14.5" height="12.5" rx="1.2" fill="#03060e"/>` +
    `</g>` +
    // Left filmstrip frame (slightly lower)
    `<rect x="7" y="19.5" width="14.5" height="12.5" rx="1.2" fill="#180c08" stroke="url(#bsk-clip-e-film)" stroke-width="1.35"/>` +
    `<rect x="9.5" y="22.8" width="9.5" height="5.9" rx="0.6" fill="#ff6b35" opacity="0.45"/>` +
    `<path d="M9.4 20.9H11.2M13.4 20.9H15.2M17.4 20.9H19.2M9.4 30.6H11.2M13.4 30.6H15.2M17.4 30.6H19.2" stroke="#fff7ed" stroke-width="1.2" stroke-linecap="round"/>` +
    // Right filmstrip frame (jumped forward & upward after splice)
    `<rect x="26.5" y="16.5" width="14.5" height="12.5" rx="1.2" fill="#180c08" stroke="url(#bsk-clip-e-film)" stroke-width="1.35"/>` +
    `<rect x="29" y="19.8" width="9.5" height="5.9" rx="0.6" fill="#fbbf24" opacity="0.52"/>` +
    `<path d="M28.9 17.9H30.7M32.9 17.9H34.7M36.9 17.9H38.7M28.9 27.6H30.7M32.9 27.6H34.7M36.9 27.6H38.7" stroke="#fff7ed" stroke-width="1.2" stroke-linecap="round"/>` +
    // Luminous vertical splice cut line
    `<path d="M24 13.5V35.5" stroke="#fef08a" stroke-width="1.15" stroke-dasharray="2.4 2" opacity="0.75"/>` +
    // Glowing orange editing scissors slicing the center splice
    `<path d="M20.6 31.6L26.8 14.8M27.4 31.6L21.2 14.8" stroke="#2c0c04" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M20.6 31.6L26.8 14.8M27.4 31.6L21.2 14.8" stroke="url(#bsk-clip-e-bld)" stroke-width="1.75" stroke-linecap="round"/>` +
    `<circle cx="19.4" cy="33.2" r="2.6" fill="#180c08" stroke="#ff6b35" stroke-width="1.5"/>` +
    `<circle cx="28.6" cy="33.2" r="2.6" fill="#180c08" stroke="#ff6b35" stroke-width="1.5"/>` +
    `<circle cx="24" cy="23.2" r="1.4" fill="#fef08a" stroke="#7c2d12" stroke-width="0.7"/>`
  ),

  // clip.r - Go Live (#ff2d2d, Ult): Blazing crimson studio LIVE on-air beacon pulsing scarlet-and-gold broadcast waves & turbo motion lines
  'clip.r': ultCard(
    'clip-r',
    {
      bg0: '#32090d', bg1: '#1a0608', bg2: '#0b0304',
      glow0: '#ff2d2d', glow1: '#fbbf24',
      accent: '#ff3b3b', halo: '#ff3b3b',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-clip-r-box" x1="10" y1="16" x2="38" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb7185"/>` +
      `<stop offset="32%" stop-color="#ff2d2d"/>` +
      `<stop offset="78%" stop-color="#dc2626"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-clip-r-wav" x1="8" y1="10" x2="40" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#ff2d2d"/>` +
      `<stop offset="100%" stop-color="#fbbf24"/>` +
    `</linearGradient>`,
    // Pulsing concentric scarlet-and-gold broadcast signal arcs top & bottom
    `<path d="M14.5 13.6C17.6 11 20.8 9.8 24 9.8C27.2 9.8 30.4 11 33.5 13.6" stroke="url(#bsk-clip-r-wav)" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M18.2 15.8C20 14.4 22 13.8 24 13.8C26 13.8 28 14.4 29.8 15.8" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M14.5 34.4C17.6 37 20.8 38.2 24 38.2C27.2 38.2 30.4 37 33.5 34.4" stroke="url(#bsk-clip-r-wav)" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M18.2 32.2C20 33.6 22 34.2 24 34.2C26 34.2 28 33.6 29.8 32.2" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>` +
    // Turbo motion speed streaks left & right
    `<path d="M6.8 19.5H10.2M6.2 28.5H9.6M37.8 19.5H41.2M38.4 28.5H41.8" stroke="#fef08a" stroke-width="1.3" stroke-linecap="round" opacity="0.72"/>` +
    // Drop shadow for LIVE beacon pill
    `<rect x="8.8" y="17.6" width="30.4" height="12.8" rx="3.4" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.62"/>` +
    // Blazing crimson studio ON AIR / LIVE beacon box
    `<rect x="8.8" y="17.6" width="30.4" height="12.8" rx="3.4" fill="url(#bsk-clip-r-box)" stroke="#3b070a" stroke-width="1.3"/>` +
    `<path d="M11.6 19.2H36.4" stroke="#fecdd3" stroke-width="1.15" stroke-linecap="round" opacity="0.78"/>` +
    // Glowing recording indicator dot
    `<circle cx="13.8" cy="24" r="3" fill="#fef08a" opacity="0.34"/>` +
    `<circle cx="13.8" cy="24" r="1.9" fill="#ffffff"/>` +
    // Crisp geometric vector path glyphs for LIVE (zero <text> elements)
    `<path d="M18.5 21.1V26.9H21.2M23.5 21.1V26.9M26 21.1L27.9 26.9L29.8 21.1M35.2 21.1H32.2V26.9H35.2M32.2 24H34.6" stroke="#ffffff" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Broadcast burst sparks
    `<path d="M24 6.2L24.6 7.8L26.2 8.4L24.6 9L24 10.6L23.4 9L21.8 8.4L23.4 7.8Z" fill="#fef08a"/>`
  ),

  // ============================================================================
  // 35. TICKET (Catcher / support)
  // ============================================================================

  // ticket.q - Escalate (#4fc3f7): Sky-blue helpdesk headset-cord grapple hook yanking target inward with crisp blue mute-slash ring
  'ticket.q': skillCard(
    'ticket-q',
    {
      bg0: '#0a2138', bg1: '#071324', bg2: '#040912',
      glow0: '#4fc3f7', glow1: '#0ea5e9',
      rim0: '#e0f2fe', rim1: '#4fc3f7', rim2: '#0284c7',
      cx: 26, cy: 21,
    },
    `<linearGradient id="bsk-ticket-q-hook" x1="21" y1="10" x2="36" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f0f9ff"/>` +
      `<stop offset="45%" stop-color="#4fc3f7"/>` +
      `<stop offset="100%" stop-color="#0369a1"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ticket-q-cord" x1="8" y1="39" x2="25" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#0284c7"/>` +
      `<stop offset="55%" stop-color="#4fc3f7"/>` +
      `<stop offset="100%" stop-color="#e0f2fe"/>` +
    `</linearGradient>`,
    // Drop shadow for coiled cord + hook
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M8.5 39C10.8 34.2 14.4 37.2 15.2 32.5C16 28 19.6 31.2 20.6 26.6C21.4 23.2 24.4 24.4 26 21.8" stroke="#03060e" stroke-width="3.6" stroke-linecap="round"/>` +
      `<circle cx="32.4" cy="16.4" r="7.4" stroke="#03060e" stroke-width="3"/>` +
    `</g>` +
    // Coiled spiral helpdesk headset cord
    `<path d="M8.5 39C10.8 34.2 14.4 37.2 15.2 32.5C16 28 19.6 31.2 20.6 26.6C21.4 23.2 24.4 24.4 26 21.8" stroke="#082f49" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M8.5 39C10.8 34.2 14.4 37.2 15.2 32.5C16 28 19.6 31.2 20.6 26.6C21.4 23.2 24.4 24.4 26 21.8" stroke="url(#bsk-ticket-q-cord)" stroke-width="2.3" stroke-linecap="round"/>` +
    // Metallic headset-grapple claw clutching mute ring
    `<path d="M23.5 19.2C24.2 13.8 28.4 9.6 34.2 9.4L31.4 12.6C28.8 13.4 27.6 15.4 27.6 17.6L30.2 20.2C32.4 20.2 34.4 19 35.2 16.4L38.4 13.6C38.2 19.4 34 23.6 28.6 24.3L25.4 22.6Z" fill="url(#bsk-ticket-q-hook)" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Crisp sky-blue silence/mute-slash ring caught inside the grapple
    `<circle cx="32.4" cy="16.4" r="6" fill="#082f49" stroke="#7dd3fc" stroke-width="1.75"/>` +
    `<path d="M28.6 12.6L36.2 20.2" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M28.6 12.6L36.2 20.2" stroke="#4fc3f7" stroke-width="0.9" stroke-linecap="round"/>` +
    // Inward pull-back yank chevrons along cord path
    `<path d="M18.6 16.8L13.8 21.4L18.4 22.4" stroke="#7dd3fc" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M14.4 14L10.6 17.6L14.2 18.4" stroke="#bae6fd" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/>` +
    // Escalation glint
    `<path d="M37.4 7.4L38 9L39.6 9.6L38 10.2L37.4 11.8L36.8 10.2L35.2 9.6L36.8 9Z" fill="#e0f2fe"/>`
  ),

  // ticket.w - Knowledge Base (#b2ebf2): Luminous pale-cyan open technical wiki manual streaming braided teal-green heal & shield data ribbons
  'ticket.w': skillCard(
    'ticket-w',
    {
      bg0: '#0a262c', bg1: '#07161c', bg2: '#040a0e',
      glow0: '#b2ebf2', glow1: '#34d399',
      rim0: '#ecfeff', rim1: '#b2ebf2', rim2: '#0891b2',
      cx: 24, cy: 22,
    },
    `<linearGradient id="bsk-ticket-w-pg" x1="10" y1="22" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="48%" stop-color="#cffafe"/>` +
      `<stop offset="100%" stop-color="#67e8f9"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ticket-w-rib1" x1="15" y1="23" x2="34" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#34d399" stop-opacity="0.35"/>` +
      `<stop offset="55%" stop-color="#6ee7b7"/>` +
      `<stop offset="100%" stop-color="#ecfdf5"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ticket-w-rib2" x1="33" y1="23" x2="14" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee" stop-opacity="0.35"/>` +
      `<stop offset="55%" stop-color="#b2ebf2"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Streaming braided emerald-heal & aqua-shield data ribbons rising from open manual
    `<path d="M18.5 24.5C15.5 19.6 29.5 17 26.5 11.4C25.2 9 20.5 8.2 16.5 10.6" stroke="url(#bsk-ticket-w-rib1)" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M29.5 24.5C32.5 19.6 18.5 17 21.5 11.4C22.8 9 27.5 8.2 31.5 10.6" stroke="url(#bsk-ticket-w-rib2)" stroke-width="2.6" stroke-linecap="round"/>` +
    // Emerald heal plus badge & cyan mini-shield crest atop ribbons
    `<circle cx="15.8" cy="11.6" r="4.2" fill="#064e3b" stroke="#6ee7b7" stroke-width="1"/>` +
    `<path d="M15.8 9.4V13.8M13.6 11.6H18" stroke="#a7f3d0" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M32.2 8.2L35.8 9.6V12.5C35.8 14.5 34.2 16 32.2 16.8C30.2 16 28.6 14.5 28.6 12.5V9.6Z" fill="#083344" stroke="#b2ebf2" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<path d="M32.2 9.6V15.4" stroke="#67e8f9" stroke-width="0.9" opacity="0.75"/>` +
    // Drop shadow for open technical wiki manual
    `<path d="M9.4 25.2C14.8 23.4 20.4 24.2 24 27.2C27.6 24.2 33.2 23.4 38.6 25.2V37.6C33.4 35.8 27.8 36.4 24 39.2C20.2 36.4 14.6 35.8 9.4 37.6Z" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.58"/>` +
    // Hardcover dark-teal base cover
    `<path d="M8.6 26.4L24 39.8L39.4 26.4V38.2C33.6 36.6 27.8 37.4 24 40.4C20.2 37.4 14.4 36.6 8.6 38.2Z" fill="#0e7490" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Luminous open pale-cyan wiki pages
    `<path d="M9.8 24.8C15 23 20.4 23.8 24 26.8C27.6 23.8 33 23 38.2 24.8V36.4C33.2 34.8 27.8 35.4 24 38.2C20.2 35.4 14.8 34.8 9.8 36.4Z" fill="url(#bsk-ticket-w-pg)" stroke="#083344" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M24 26.8V38.2" stroke="#0891b2" stroke-width="1.1"/>` +
    // Crisp technical doc text lines on both pages
    `<path d="M12.6 27.8C15.6 27.2 18.6 27.5 21.2 28.8M12.6 31.4C15.6 30.8 18.6 31.1 21.2 32.4M35.4 27.8C32.4 27.2 29.4 27.5 26.8 28.8M35.4 31.4C32.4 30.8 29.4 31.1 26.8 32.4" stroke="#0891b2" stroke-width="1.15" stroke-linecap="round"/>`
  ),

  // ticket.e - Raise Ticket (#ffd23f): Golden glowing perforated IT support ticket hovering over luminous rescue-pull pad with upward extraction arrow
  'ticket.e': skillCard(
    'ticket-e',
    {
      bg0: '#271e09', bg1: '#161107', bg2: '#090704',
      glow0: '#ffd23f', glow1: '#38bdf8',
      rim0: '#fef08a', rim1: '#ffd23f', rim2: '#d97706',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-ticket-e-stub" x1="11" y1="16" x2="37" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="38%" stop-color="#ffd23f"/>` +
      `<stop offset="82%" stop-color="#d97706"/>` +
      `<stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ticket-e-beam" x1="24" y1="37" x2="24" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.46"/>` +
      `<stop offset="55%" stop-color="#fef08a" stop-opacity="0.22"/>` +
      `<stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>` +
    `</linearGradient>`,
    // Luminous vertical extraction light beam column
    `<path d="M13 36.5L15.6 10.5H32.4L35 36.5Z" fill="url(#bsk-ticket-e-beam)"/>` +
    // Concentric glowing rescue-pull floor pad
    `<ellipse cx="24" cy="36.8" rx="14.5" ry="4.5" fill="#082f49" stroke="#38bdf8" stroke-width="1.35"/>` +
    `<ellipse cx="24" cy="36.8" rx="9.2" ry="2.6" stroke="#fef08a" stroke-width="1.1"/>` +
    // Drop shadow for floating IT support ticket
    `<path d="M10.5 18.2H37.5V21.5C36 21.5 35.2 22.4 35.2 23.6C35.2 24.8 36 25.7 37.5 25.7V29H10.5V25.7C12 25.7 12.8 24.8 12.8 23.6C12.8 22.4 12 21.5 10.5 21.5Z" transform="translate(1.1 1.7)" fill="#03060e" opacity="0.58"/>` +
    // Golden perforated IT support ticket
    `<path d="M10.5 18.2H37.5V21.5C36 21.5 35.2 22.4 35.2 23.6C35.2 24.8 36 25.7 37.5 25.7V29H10.5V25.7C12 25.7 12.8 24.8 12.8 23.6C12.8 22.4 12 21.5 10.5 21.5Z" fill="url(#bsk-ticket-e-stub)" stroke="#2c1704" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M12.5 19.6H35.5" stroke="#fffbeb" stroke-width="0.95" stroke-linecap="round" opacity="0.82"/>` +
    // Perforation tear line & ticket detail bars
    `<path d="M29.4 19V28.2" stroke="#78350f" stroke-width="1.15" stroke-dasharray="1.6 1.5"/>` +
    `<path d="M14.8 22.2H26.4M14.8 25.2H23.2M31.6 21.8V25.4M33.4 21.8V25.4" stroke="#78350f" stroke-width="1.3" stroke-linecap="round"/>` +
    // Luminous cyan-white upward rescue extraction arrow rising above ticket
    `<path d="M24 16.4V7.8M19.4 12L24 7.4L28.6 12" stroke="#38bdf8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.4"/>` +
    `<path d="M24 16.4V7.8M19.4 12L24 7.4L28.6 12" stroke="#ffffff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Lift sparkles
    `<circle cx="14.2" cy="12.8" r="1.2" fill="#7dd3fc"/>` +
    `<circle cx="33.8" cy="12.2" r="1.3" fill="#fef08a"/>`
  ),

  // ticket.r - Major Incident (#ff3b3b, Ult): Flashing scarlet P1 siren atop hollow red-and-gold chained cable snare ring (safe hollow center clearly readable)
  'ticket.r': ultCard(
    'ticket-r',
    {
      bg0: '#310a0c', bg1: '#1a0608', bg2: '#0a0305',
      glow0: '#ff3b3b', glow1: '#fbbf24',
      accent: '#ff3b3b', halo: '#ff4444',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-ticket-r-siren" x1="19" y1="7" x2="29" y2="17" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fecaca"/>` +
      `<stop offset="40%" stop-color="#ff3b3b"/>` +
      `<stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-ticket-r-ring" x1="9" y1="18" x2="39" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="35%" stop-color="#ff3b3b"/>` +
      `<stop offset="72%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#b91c1c"/>` +
    `</linearGradient>`,
    // Alarm light flash beams radiating left & right from P1 siren
    `<path d="M18.6 11.4L8.4 8.4V15.4L18.6 13.4Z" fill="#ff3b3b" opacity="0.28"/>` +
    `<path d="M29.4 11.4L39.6 8.4V15.4L29.4 13.4Z" fill="#fbbf24" opacity="0.28"/>` +
    // Drop shadow for hollow chained snare donut ring
    `<ellipse cx="24" cy="29.2" rx="14.2" ry="9.4" transform="translate(1 1.6)" stroke="#03060e" stroke-width="5.2" opacity="0.6"/>` +
    // Clearly readable SAFE hollow center (cool dark slate interior + subtle safe emerald dashed ring)
    `<ellipse cx="24" cy="29.2" rx="8.4" ry="5.1" fill="#071219" stroke="#34d399" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="2.4 2"/>` +
    // Hollow red-and-gold chained cable snare donut ring
    `<ellipse cx="24" cy="29.2" rx="14.2" ry="9.4" stroke="#3b0709" stroke-width="5.4"/>` +
    `<ellipse cx="24" cy="29.2" rx="14.2" ry="9.4" stroke="url(#bsk-ticket-r-ring)" stroke-width="3.2"/>` +
    // Chained cable link segments around the donut perimeter
    `<ellipse cx="24" cy="29.2" rx="14.2" ry="9.4" stroke="#fef9c3" stroke-width="1.35" stroke-dasharray="4.2 3.8"/>` +
    // Outward root-snare danger notches on cardinal points
    `<path d="M9.6 29.2L7 29.2M38.4 29.2L41 29.2M24 38.6V41.2" stroke="#ff6b6b" stroke-width="1.6" stroke-linecap="round"/>` +
    // Flashing scarlet emergency siren dome seated atop upper ring
    `<path d="M18.8 16.4V12.8C18.8 9.6 21.1 7.6 24 7.6C26.9 7.6 29.2 9.6 29.2 12.8V16.4Z" fill="url(#bsk-ticket-r-siren)" stroke="#3b0709" stroke-width="1.15"/>` +
    `<path d="M21 11.4C21.5 9.8 22.6 9 24 9" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round" opacity="0.88"/>` +
    // Metallic siren base housing crisp P1 vector mark
    `<rect x="17.2" y="16" width="13.6" height="6.2" rx="1.4" fill="#1e293b" stroke="#fbbf24" stroke-width="1"/>` +
    // Geometric vector P1 glyphs (zero <text>)
    `<path d="M20.4 20.8V17.4H22.2C23 17.4 23.4 17.8 23.4 18.4C23.4 19 23 19.4 22.2 19.4H20.4M26.2 18L27.2 17.4V20.8M26 20.8H28.3" stroke="#fef08a" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // ============================================================================
  // 36. AIDE (Enchanter / support)
  // ============================================================================

  // aide.q - Out of Office Reply (#d1c4e9): Sealed lavender-white winged auto-reply email envelope flashing blinding pale-violet glare burst
  'aide.q': skillCard(
    'aide-q',
    {
      bg0: '#1f1535', bg1: '#130d22', bg2: '#080510',
      glow0: '#d1c4e9', glow1: '#a78bfa',
      rim0: '#f5f3ff', rim1: '#d1c4e9', rim2: '#7c3aed',
      cx: 26, cy: 21,
    },
    `<linearGradient id="bsk-aide-q-env" x1="11" y1="20" x2="32" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="48%" stop-color="#e9d5ff"/>` +
      `<stop offset="100%" stop-color="#a78bfa"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-aide-q-wing" x1="7" y1="13" x2="26" y2="27" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f5f3ff"/>` +
      `<stop offset="55%" stop-color="#d1c4e9"/>` +
      `<stop offset="100%" stop-color="#7c3aed"/>` +
    `</linearGradient>`,
    // Blinding pale-violet glare starburst on upper-right impact edge
    `<circle cx="34.8" cy="14.2" r="7.5" fill="#e9d5ff" opacity="0.28"/>` +
    `<path d="M34.8 6.4L36.2 12.2L41.8 14.2L36.2 16.2L34.8 22L33.4 16.2L27.8 14.2L33.4 12.2Z" fill="#ffffff"/>` +
    `<path d="M30.2 9.6L39.4 18.8M39.4 9.6L30.2 18.8" stroke="#d1c4e9" stroke-width="1.35" stroke-linecap="round"/>` +
    // Drop shadow for winged envelope
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M7.2 17.6C11.4 15.8 15.6 17.2 18.4 20.8L10.8 25.4C8.4 23.6 7 20.8 7.2 17.6Z" fill="#03060e"/>` +
      `<rect x="11.8" y="21.2" width="20.4" height="14.2" rx="2" transform="rotate(-12 22 28.3)" fill="#03060e"/>` +
    `</g>` +
    // Feathered lavender-silver messenger wings
    `<path d="M7.2 17.4C11.4 15.4 16 16.8 18.6 20.6L11.2 25.4C8.4 23.8 7 20.8 7.2 17.4Z" fill="url(#bsk-aide-q-wing)" stroke="#2e1065" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<path d="M9.6 19.6L14.8 20.8M9.4 22.2L13.4 23" stroke="#ffffff" stroke-width="0.9" stroke-linecap="round" opacity="0.8"/>` +
    `<path d="M39.8 27.6C38.2 31.8 34.4 34.4 29.8 34.2L31.4 26.8C34.8 25.8 37.8 26.2 39.8 27.6Z" fill="url(#bsk-aide-q-wing)" stroke="#2e1065" stroke-width="1.05" stroke-linejoin="round"/>` +
    // Sealed lavender-white auto-reply email envelope
    `<g transform="rotate(-12 22 28.3)">` +
      `<rect x="11.8" y="21.2" width="20.4" height="14.2" rx="2" fill="url(#bsk-aide-q-env)" stroke="#2e1065" stroke-width="1.2"/>` +
      `<path d="M12.6 22.2L22 29.2L31.4 22.2" stroke="#6d28d9" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M12.6 34.4L18.6 28.8M31.4 34.4L25.4 28.8" stroke="#a78bfa" stroke-width="1" stroke-linecap="round"/>` +
      `<circle cx="22" cy="28.8" r="2.6" fill="#7c3aed" stroke="#f5f3ff" stroke-width="0.9"/>` +
      `<circle cx="22" cy="28.8" r="1" fill="#ffffff"/>` +
    `</g>`
  ),

  // aide.w - Coffee Run (#a1887f): Warm mocha-bronze four-cup cardboard office coffee carrier steaming with glowing emerald-gold restorative wisps
  'aide.w': skillCard(
    'aide-w',
    {
      bg0: '#251a14', bg1: '#150f0c', bg2: '#090705',
      glow0: '#a1887f', glow1: '#34d399',
      rim0: '#e7d7cf', rim1: '#a1887f', rim2: '#5d4037',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-aide-w-tray" x1="8" y1="27" x2="40" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d7ccc8"/>` +
      `<stop offset="42%" stop-color="#a1887f"/>` +
      `<stop offset="100%" stop-color="#4e342e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-aide-w-cup" x1="12" y1="17" x2="22" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/>` +
      `<stop offset="55%" stop-color="#e7d7cf"/>` +
      `<stop offset="100%" stop-color="#8d6e63"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-aide-w-wisp" x1="16" y1="6" x2="32" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a7f3d0"/>` +
      `<stop offset="52%" stop-color="#34d399"/>` +
      `<stop offset="100%" stop-color="#fef08a" stop-opacity="0.35"/>` +
    `</linearGradient>`,
    // Glowing emerald-gold restorative steam wisps rising from cups
    `<path d="M15.2 16.4C13.8 13.4 17.4 11.4 16 7.8" stroke="url(#bsk-aide-w-wisp)" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M23.8 14.8C22.2 11.6 26.2 9.8 24.4 6.2" stroke="url(#bsk-aide-w-wisp)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M32.4 16.4C31 13.4 34.4 11.4 33 7.8" stroke="url(#bsk-aide-w-wisp)" stroke-width="2" stroke-linecap="round"/>` +
    // Drop shadow under coffee carrier
    `<ellipse cx="24" cy="39.8" rx="15.4" ry="3.2" fill="#03060e" opacity="0.6"/>` +
    // Back two takeout coffee cups peeking behind
    `<path d="M13.6 18.2H22.4L21.4 28.8H14.6Z" fill="#bcaaa4" stroke="#2c1a12" stroke-width="1"/>` +
    `<rect x="13" y="16.4" width="10" height="2.4" rx="0.9" fill="#f5f5f4" stroke="#2c1a12" stroke-width="0.9"/>` +
    `<path d="M25.6 18.2H34.4L33.4 28.8H26.6Z" fill="#bcaaa4" stroke="#2c1a12" stroke-width="1"/>` +
    `<rect x="25" y="16.4" width="10" height="2.4" rx="0.9" fill="#f5f5f4" stroke="#2c1a12" stroke-width="0.9"/>` +
    // Front two takeout coffee cups with warm mocha sleeves
    `<path d="M10.4 22.8H20.4L19.2 35.6H11.6Z" fill="url(#bsk-aide-w-cup)" stroke="#2c1a12" stroke-width="1.1"/>` +
    `<path d="M10.9 26.2H19.9L19.5 31H11.3Z" fill="#8d6e63" stroke="#3e2723" stroke-width="0.7"/>` +
    `<rect x="9.6" y="20.6" width="11.6" height="2.6" rx="1" fill="#ffffff" stroke="#2c1a12" stroke-width="1"/>` +
    `<path d="M27.6 22.8H37.6L36.4 35.6H28.8Z" fill="url(#bsk-aide-w-cup)" stroke="#2c1a12" stroke-width="1.1"/>` +
    `<path d="M28.1 26.2H37.1L36.7 31H28.5Z" fill="#8d6e63" stroke="#3e2723" stroke-width="0.7"/>` +
    `<rect x="26.8" y="20.6" width="11.6" height="2.6" rx="1" fill="#ffffff" stroke="#2c1a12" stroke-width="1"/>` +
    // Four-cup cardboard office coffee carrier tray
    `<path d="M7.6 29.8H40.4L38.2 38.6C37.9 39.4 37.2 40 36.2 40H11.8C10.8 40 10.1 39.4 9.8 38.6Z" fill="url(#bsk-aide-w-tray)" stroke="#2c1a12" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M10.4 31.6H37.6" stroke="#efebe9" stroke-width="1" stroke-linecap="round" opacity="0.65"/>` +
    // Center emerald healing cross stamped on carrier front
    `<circle cx="24" cy="35.2" r="3.4" fill="#064e3b" stroke="#fef08a" stroke-width="0.85"/>` +
    `<path d="M24 33.3V37.1M22.1 35.2H25.9" stroke="#6ee7b7" stroke-width="1.45" stroke-linecap="round"/>` +
    // Haste & heal sparkles
    `<path d="M37.4 10.6L38 12.1L39.5 12.7L38 13.3L37.4 14.8L36.8 13.3L35.3 12.7L36.8 12.1Z" fill="#6ee7b7"/>` +
    `<circle cx="10.4" cy="12" r="1.2" fill="#fef08a"/>`
  ),

  // aide.e - Plus One (#b39ddb): Sleek lavender-slate executive travel roller & `+1` VIP badge orbiting inside luminous protective tether halo
  'aide.e': skillCard(
    'aide-e',
    {
      bg0: '#1d1436', bg1: '#110c22', bg2: '#070510',
      glow0: '#b39ddb', glow1: '#818cf8',
      rim0: '#ede9fe', rim1: '#b39ddb', rim2: '#6d28d9',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-aide-e-bag" x1="11" y1="18" x2="25" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ede9fe"/>` +
      `<stop offset="45%" stop-color="#b39ddb"/>` +
      `<stop offset="100%" stop-color="#5b21b6"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-aide-e-vip" x1="25" y1="16" x2="39" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/>` +
      `<stop offset="50%" stop-color="#fbbf24"/>` +
      `<stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-aide-e-orb" x1="7" y1="30" x2="41" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6ee7b7"/>` +
      `<stop offset="50%" stop-color="#c4b5fd"/>` +
      `<stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>`,
    // Back half of luminous protective orbit/tether halo
    `<ellipse cx="24" cy="24.5" rx="16.8" ry="8.4" transform="rotate(-22 24 24.5)" stroke="#b39ddb" stroke-width="3.2" opacity="0.24"/>` +
    `<ellipse cx="24" cy="24.5" rx="16.8" ry="8.4" transform="rotate(-22 24 24.5)" stroke="url(#bsk-aide-e-orb)" stroke-width="1.45" stroke-dasharray="14 6"/>` +
    // Drop shadow for travel roller + VIP badge
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="11.2" y="18.6" width="13.2" height="17.8" rx="2.4" fill="#03060e"/>` +
      `<rect x="26" y="16.4" width="13.4" height="14.4" rx="2.6" fill="#03060e"/>` +
    `</g>` +
    // Telescopic silver handle & rolling wheels of executive carry-on suitcase
    `<path d="M15.4 18.6V11.6H20.2V18.6" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M14.4 11.4H21.2" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>` +
    `<circle cx="14.2" cy="37.8" r="1.7" fill="#334155" stroke="#0f172a" stroke-width="0.9"/>` +
    `<circle cx="21.4" cy="37.8" r="1.7" fill="#334155" stroke="#0f172a" stroke-width="0.9"/>` +
    // Sleek hardshell lavender-slate executive travel roller
    `<rect x="11.2" y="18.6" width="13.2" height="17.8" rx="2.4" fill="url(#bsk-aide-e-bag)" stroke="#2e1065" stroke-width="1.2"/>` +
    `<path d="M14.6 21.2V33.8M17.8 21.2V33.8M21 21.2V33.8" stroke="#5b21b6" stroke-width="1.1" stroke-linecap="round" opacity="0.65"/>` +
    `<path d="M13 20.6V27.4" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity="0.72"/>` +
    // Orbiting `+1` gilded VIP pass badge
    `<path d="M30.8 16.4L32.7 12.2L34.6 16.4" stroke="#ede9fe" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<rect x="26" y="16.4" width="13.4" height="14.4" rx="2.6" fill="#2e1065" stroke="url(#bsk-aide-e-vip)" stroke-width="1.5"/>` +
    `<path d="M29.4 18.4H36" stroke="#fef08a" stroke-width="1" stroke-linecap="round" opacity="0.78"/>` +
    // Geometric vector `+1` glyphs on VIP badge (zero <text>)
    `<path d="M28.6 24.4H32.6M30.6 22.4V26.4M34.6 22.8L36 21.8V26.8M34.6 26.8H37.2" stroke="#fef9c3" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Orbiting emerald heal spark motes
    `<circle cx="9.6" cy="30.6" r="1.5" fill="#6ee7b7"/>` +
    `<circle cx="38.2" cy="12" r="1.4" fill="#fef08a"/>`
  ),

  // aide.r - Clear Your Schedule (#e1bee7, Ult): Radiant lilac-and-gold desk calendar whose red meetings dissolve into white-gold guardian wings & reboot halos
  'aide.r': ultCard(
    'aide-r',
    {
      bg0: '#291233', bg1: '#160a1f', bg2: '#09040f',
      glow0: '#e1bee7', glow1: '#fbbf24',
      accent: '#e1bee7', halo: '#e1bee7',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-aide-r-wing" x1="8" y1="14" x2="40" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="45%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#e1bee7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-aide-r-cal" x1="15" y1="18" x2="33" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="55%" stop-color="#f3e8ff"/>` +
      `<stop offset="100%" stop-color="#c084fc"/>` +
    `</linearGradient>`,
    // Luminous golden-white guardian reboot halo crowning top
    `<ellipse cx="24" cy="10.6" rx="8.8" ry="2.6" stroke="#fbbf24" stroke-width="3.2" opacity="0.34"/>` +
    `<ellipse cx="24" cy="10.6" rx="8.8" ry="2.6" stroke="#fef9c3" stroke-width="1.45"/>` +
    // Radiant layered white-gold & pearl-lilac guardian angel wings unfurling behind calendar
    `<path d="M16.4 24.4C11.4 20.4 8.2 15.8 7.6 13.6C11.4 14.4 14.8 16.4 17.6 19.6L16.4 24.4Z" fill="url(#bsk-aide-r-wing)" stroke="#4c1d95" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M16.2 28.4C11.2 26.8 8.2 23.6 7.4 20.6C10.8 21.4 13.8 22.8 16.8 24.8Z" fill="url(#bsk-aide-r-wing)" stroke="#4c1d95" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M16.8 32.4C12.8 32 10.4 30.2 9.4 27.8C12.2 28.2 14.6 29 17 30.2Z" fill="#e1bee7" stroke="#4c1d95" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<path d="M31.6 24.4C36.6 20.4 39.8 15.8 40.4 13.6C36.6 14.4 33.2 16.4 30.4 19.6L31.6 24.4Z" fill="url(#bsk-aide-r-wing)" stroke="#4c1d95" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M31.8 28.4C36.8 26.8 39.8 23.6 40.6 20.6C37.2 21.4 34.2 22.8 31.2 24.8Z" fill="url(#bsk-aide-r-wing)" stroke="#4c1d95" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M31.2 32.4C35.2 32 37.6 30.2 38.6 27.8C35.8 28.2 33.4 29 31 30.2Z" fill="#e1bee7" stroke="#4c1d95" stroke-width="0.9" stroke-linejoin="round"/>` +
    // Drop shadow for executive desk calendar
    `<rect x="15.2" y="18.2" width="17.6" height="19.6" rx="2.4" transform="translate(1 1.7)" fill="#03060e" opacity="0.58"/>` +
    // Lilac-white executive desk calendar
    `<rect x="15.2" y="18.2" width="17.6" height="19.6" rx="2.4" fill="url(#bsk-aide-r-cal)" stroke="#3b0764" stroke-width="1.2"/>` +
    `<path d="M15.2 20.6C15.2 19.3 16.3 18.2 17.6 18.2H30.4C31.7 18.2 32.8 19.3 32.8 20.6V23H15.2Z" fill="#7c3aed" stroke="#3b0764" stroke-width="1"/>` +
    // Golden spiral binding rings
    `<path d="M19 16.4V20M24 16.4V20M29 16.4V20" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>` +
    // Dissolving crimson meeting blocks turning into golden sparkles on calendar grid
    `<rect x="17.6" y="25.2" width="4.4" height="3.2" rx="0.6" fill="#ef4444" opacity="0.88"/>` +
    `<rect x="17.6" y="30.2" width="4.4" height="3.2" rx="0.6" fill="#f87171" opacity="0.55"/>` +
    `<path d="M24.2 26.8H26.4M24.2 31.8H26.4" stroke="#a855f7" stroke-width="1.1" stroke-linecap="round" opacity="0.5"/>` +
    // Golden cleanse sparkle motes dissolving right side of schedule
    `<path d="M28.6 25L29.2 26.6L30.8 27.2L29.2 27.8L28.6 29.4L28 27.8L26.4 27.2L28 26.6Z" fill="#fbbf24"/>` +
    `<circle cx="29.4" cy="32.4" r="1.3" fill="#fef08a"/>` +
    `<circle cx="34.8" cy="25.6" r="1.1" fill="#fef9c3"/>`
  ),
};

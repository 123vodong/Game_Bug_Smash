// src/three/hud/skill-icons-b2.js — Painted full-color MOBA champion skill emblem SVGs (Batch 2: 24 skills).
// Champions: guard (Brick), cleaner (Mop), courier (Rush), embedded (Volt), dev (Patch), appdev (Swipe).
// Every SVG uses a 48x48 viewBox, 48x48 default root size, unique `bsk-<champ>-<slot>-*` <defs> IDs,
// metallic card frames (ornate gold/prismatic frames for R ultimates), zero <filter> tags, and zero raw emojis.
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
    `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>` +
    `<stop offset="46%" stop-color="#ffffff" stop-opacity="0.06"/>` +
    `<stop offset="100%" stop-color="#000000" stop-opacity="0.26"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsk-${key}-bg)" stroke="url(#bsk-${key}-rim)" stroke-width="1.5"/>` +
    `<rect x="2.4" y="2.4" width="43.2" height="43.2" rx="7.2" fill="url(#bsk-${key}-glow)"/>` +
    `<rect x="3" y="3" width="42" height="42" rx="6.5" stroke="url(#bsk-${key}-bevel)" stroke-width="0.9"/>` +
    `<path d="M10 3.2H38" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.8" stroke-linecap="round"/>` +
    `<path d="M5.5 9V6.5C5.5 5.95 5.95 5.5 6.5 5.5H9M39 5.5H41.5C42.05 5.5 42.5 5.95 42.5 6.5V9M42.5 39V41.5C42.5 42.05 42.05 42.5 41.5 42.5H39M9 42.5H6.5C5.95 42.5 5.5 42.05 5.5 41.5V39" stroke="${rim0}" stroke-opacity="0.34" stroke-width="0.9" stroke-linecap="round"/>` +
    body +
    `</svg>`
  );
}

function ultCard(key, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, accent0, accent1, halo, cx = 24, cy = 24 } = palette;
  const pip = (x, y) =>
    `<polygon points="${x},${y - 3.2} ${x + 3.2},${y} ${x},${y + 3.2} ${x - 3.2},${y}" fill="${halo}" fill-opacity="0.36"/>` +
    `<polygon points="${x},${y - 2.15} ${x + 2.15},${y} ${x},${y + 2.15} ${x - 2.15},${y}" fill="url(#bsk-${key}-pip)" stroke="#fef9c3" stroke-width="0.55"/>` +
    `<circle cx="${x}" cy="${y}" r="0.72" fill="#ffffff"/>`;

  return (
    `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bsk-${key}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="52%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-${key}-glow" cx="${cx}" cy="${cy}" r="23" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.58"/>` +
    `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.25"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-${key}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${accent0}"/>` +
    `<stop offset="28%" stop-color="#fef08a"/>` +
    `<stop offset="52%" stop-color="#fbbf24"/>` +
    `<stop offset="76%" stop-color="${accent1}"/>` +
    `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-bevel" x1="45" y1="3" x2="3" y2="45" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.74"/>` +
    `<stop offset="50%" stop-color="${accent0}" stop-opacity="0.46"/>` +
    `<stop offset="100%" stop-color="#fbbf24" stop-opacity="0.68"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-${key}-pip" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="#fef9c3"/>` +
    `<stop offset="55%" stop-color="#fbbf24"/>` +
    `<stop offset="100%" stop-color="${accent0}"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="${halo}" stroke-opacity="0.30" stroke-width="1"/>` +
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

export const SKILL_ICONS_B2 = {
  // ============================================================================
  // 7. GUARD (Brick — Tank/top)
  // ============================================================================

  // guard.q — Shoulder Bash (#ff5e5e): Navy-steel security pauldron + flashing crimson siren ramming concrete shards
  'guard.q': skillCard(
    'guard-q',
    {
      bg0: '#2e1019', bg1: '#170c1b', bg2: '#09060f',
      glow0: '#ff5e5e', glow1: '#3b82f6',
      rim0: '#fecaca', rim1: '#ff5e5e', rim2: '#2563eb',
      cx: 26, cy: 22,
    },
    `<linearGradient id="bsk-guard-q-steel" x1="8" y1="16" x2="29" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#93c5fd"/><stop offset="32%" stop-color="#3b6cb7"/><stop offset="72%" stop-color="#1e3a6e"/><stop offset="100%" stop-color="#0f1d3a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-guard-q-trim" x1="12" y1="20" x2="29" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/><stop offset="55%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-guard-q-siren" cx="21" cy="14" r="6.5" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fff1f2"/><stop offset="35%" stop-color="#ff5e5e"/><stop offset="100%" stop-color="#991b1b"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-guard-q-rock" x1="30" y1="12" x2="41" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#cbd5e1"/><stop offset="55%" stop-color="#64748b"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-guard-q-streak" x1="5" y1="26" x2="24" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff5e5e" stop-opacity="0"/><stop offset="65%" stop-color="#ff5e5e" stop-opacity="0.72"/><stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Charge speed streaks behind pauldron
    `<path d="M5.5 22H16M4.8 27.5H15M6.5 33H17.5" stroke="url(#bsk-guard-q-streak)" stroke-width="2" stroke-linecap="round"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M9.5 35.5C8.5 26.5 13 18 22.5 17.5C27.5 17.2 30.8 21.2 31.2 27.2L29 36.2L15.5 38.2Z" fill="#03060e"/>` +
      `<polygon points="32,12 39,14 37.5,24 31.5,22" fill="#03060e"/>` +
      `<polygon points="34,26 41.5,28 39,37 32,34.5" fill="#03060e"/>` +
    `</g>` +
    // Siren flash beams
    `<path d="M21 8.5V6.2M15.6 10.6L13.5 8.8M26.4 10.6L28.5 8.8" stroke="#fca5a5" stroke-width="1.5" stroke-linecap="round"/>` +
    // Shattering concrete wall fragments on right
    `<polygon points="32,11.5 38.8,13.5 37.2,23.2 31.8,21.5" fill="url(#bsk-guard-q-rock)" stroke="#0c1220" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<polygon points="34.2,26.2 41.2,28 38.8,37.2 31.8,34.4" fill="url(#bsk-guard-q-rock)" stroke="#0c1220" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<polygon points="37.6,19.8 42.2,21.5 40.4,26.2 36.2,24.4" fill="#94a3b8" stroke="#0c1220" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<path d="M33.2 14L36.2 15.2M34.8 29.2L38.6 30.5" stroke="#f1f5f9" stroke-width="0.9" stroke-linecap="round" opacity="0.72"/>` +
    // Impact shock flash at collision seam
    `<path d="M29.8 18.5L32.8 23.2L36.5 23.8L32.4 26.8L33.6 32L29.6 28.2L26.2 29.8L28.4 25.2Z" fill="#fde047" opacity="0.9"/>` +
    `<path d="M30.2 21.5L32.2 24.4L34.5 24.8L31.9 26.5L32.5 29.2L30 27.1Z" fill="#ffffff"/>` +
    // Flashing lobby siren mounted on pauldron crown
    `<rect x="17.2" y="16.4" width="7.6" height="2.6" rx="1" fill="#334155" stroke="#090d18" stroke-width="0.9"/>` +
    `<path d="M18 16.6C18 12.6 19.3 10.6 21 10.6C22.7 10.6 24 12.6 24 16.6Z" fill="url(#bsk-guard-q-siren)" stroke="#450a0a" stroke-width="1"/>` +
    `<path d="M19.8 12.6C20.2 12 20.9 11.8 21.5 12" stroke="#ffffff" stroke-width="1" stroke-linecap="round"/>` +
    // Armored navy-steel security pauldron
    `<path d="M9.5 34.8C8.6 26.2 13.2 18.2 22.2 17.6C27.2 17.3 30.5 21 30.9 26.8L28.6 35.6L15.2 37.8C12.2 38.2 9.8 36.8 9.5 34.8Z" fill="url(#bsk-guard-q-steel)" stroke="#081022" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Beveled rim ridge & crimson security stripe
    `<path d="M10.4 33.8L28.8 31.8L28.2 35.2L14.8 37.3C12.4 37.6 10.7 36.2 10.4 33.8Z" fill="url(#bsk-guard-q-trim)" stroke="#081022" stroke-width="0.9"/>` +
    `<path d="M13 28.4L29.6 25.4" stroke="#ff5e5e" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M13 28.4L29.6 25.4" stroke="#fecaca" stroke-width="0.8" stroke-linecap="round"/>` +
    `<path d="M13.2 23.4C15.5 20.4 18.8 19 22.8 19" stroke="#e0f2fe" stroke-width="1.2" stroke-linecap="round" opacity="0.85"/>` +
    // Armor rivets
    `<circle cx="13.5" cy="34.8" r="1.05" fill="#e2e8f0" stroke="#0f172a" stroke-width="0.5"/>` +
    `<circle cx="20.4" cy="34.1" r="1.05" fill="#e2e8f0" stroke="#0f172a" stroke-width="0.5"/>` +
    `<circle cx="26.5" cy="33.3" r="1.05" fill="#e2e8f0" stroke="#0f172a" stroke-width="0.5"/>`
  ),

  // guard.w — Clipboard of Rules (#9ec5ff): Reinforced ice-blue clipboard + hexagonal shield + crimson taunt shock rings
  'guard.w': skillCard(
    'guard-w',
    {
      bg0: '#102240', bg1: '#0b1429', bg2: '#060914',
      glow0: '#9ec5ff', glow1: '#38bdf8',
      rim0: '#e0f2fe', rim1: '#9ec5ff', rim2: '#ef4444',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-guard-w-board" x1="12" y1="11" x2="34" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#60a5fa"/><stop offset="48%" stop-color="#2563eb"/><stop offset="100%" stop-color="#172554"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-guard-w-paper" x1="15" y1="14" x2="31" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="70%" stop-color="#dbeafe"/><stop offset="100%" stop-color="#93c5fd"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-guard-w-clip" x1="18" y1="8" x2="28" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="55%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-guard-w-hex" x1="19" y1="17" x2="39" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.72"/><stop offset="48%" stop-color="#60a5fa" stop-opacity="0.46"/><stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.62"/>` +
    `</linearGradient>`,
    // Radiating crimson taunt shock rings
    `<circle cx="24" cy="24" r="18.2" stroke="#ff5e5e" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.62"/>` +
    `<circle cx="24" cy="24" r="14.5" stroke="#fda4af" stroke-width="1.1" opacity="0.45"/>` +
    `<path d="M6.8 18.5C5.2 21.8 5.2 26.2 6.8 29.5M41.2 18.5C42.8 21.8 42.8 26.2 41.2 29.5" stroke="#ff5e5e" stroke-width="1.7" stroke-linecap="round"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="12" y="11" width="21" height="27.5" rx="2.8" fill="#03060e"/>` +
      `<polygon points="31,17.5 39.2,22.2 39.2,31.5 31,36.2 22.8,31.5 22.8,22.2" fill="#03060e"/>` +
    `</g>` +
    // Reinforced office clipboard backing
    `<rect x="11.8" y="10.8" width="21.4" height="27.8" rx="2.8" fill="url(#bsk-guard-w-board)" stroke="#081226" stroke-width="1.2"/>` +
    // Paper rules sheet
    `<rect x="14.2" y="13.8" width="16.6" height="22.4" rx="1.2" fill="url(#bsk-guard-w-paper)" stroke="#1e3a8a" stroke-width="0.8"/>` +
    `<path d="M16.6 18.6H26.4M16.6 22.4H24.6M16.6 26.2H22.2M16.6 30H21.2" stroke="#3b82f6" stroke-width="1.35" stroke-linecap="round"/>` +
    `<path d="M16.4 33L18.1 34.6L21.4 31.2" stroke="#ef4444" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Metallic bulldog clip at top
    `<path d="M18.6 11.4C18.6 9.3 20.2 8 22.5 8C24.8 8 26.4 9.3 26.4 11.4" stroke="#cbd5e1" stroke-width="1.6" stroke-linecap="round"/>` +
    `<rect x="17" y="10.4" width="11" height="4.2" rx="1.2" fill="url(#bsk-guard-w-clip)" stroke="#0f172a" stroke-width="0.95"/>` +
    `<path d="M18.6 11.7H26.4" stroke="#ffffff" stroke-width="0.8" stroke-linecap="round" opacity="0.8"/>` +
    // Projected ice-blue hexagonal shield barrier
    `<polygon points="31.2,17.2 39.4,21.9 39.4,31.3 31.2,36 23,31.3 23,21.9" fill="url(#bsk-guard-w-hex)" stroke="#bae6fd" stroke-width="1.45" stroke-linejoin="round"/>` +
    `<polygon points="31.2,20.2 36.8,23.4 36.8,29.8 31.2,33 25.6,29.8 25.6,23.4" stroke="#ffffff" stroke-opacity="0.72" stroke-width="0.85" stroke-linejoin="round"/>` +
    `<path d="M31.2 17.2V20.2M39.4 21.9L36.8 23.4M23 21.9L25.6 23.4M31.2 36V33" stroke="#e0f2fe" stroke-opacity="0.7" stroke-width="0.8"/>` +
    // Specular spark on shield apex
    `<path d="M31.2 14.4L31.9 16.4L33.9 17.1L31.9 17.8L31.2 19.8L30.5 17.8L28.5 17.1L30.5 16.4Z" fill="#ffffff" opacity="0.95"/>`
  ),

  // guard.e — Barricade (#4a7bd0): Chunky yellow/black striped lobby barrier anchored by glowing steel-blue magnetic clamps
  'guard.e': skillCard(
    'guard-e',
    {
      bg0: '#10203e', bg1: '#0b1428', bg2: '#050914',
      glow0: '#4a7bd0', glow1: '#fbbf24',
      rim0: '#bfdbfe', rim1: '#4a7bd0', rim2: '#f59e0b',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-guard-e-yel" x1="8" y1="14" x2="40" y2="27" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#facc15"/><stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-guard-e-leg" x1="10" y1="24" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#93c5fd"/><stop offset="45%" stop-color="#3b6cb7"/><stop offset="100%" stop-color="#172554"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-guard-e-field" x1="24" y1="8" x2="24" y2="17" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8" stop-opacity="0"/><stop offset="100%" stop-color="#60a5fa" stop-opacity="0.55"/>` +
    `</linearGradient>` +
    `<clipPath id="bsk-guard-e-clip">` +
      `<rect x="7.5" y="15.5" width="33" height="10.2" rx="2"/>` +
    `</clipPath>`,
    // Faint steel-blue energy wall ribs rising above barricade
    `<rect x="9.5" y="8.8" width="29" height="7" rx="1.5" fill="url(#bsk-guard-e-field)"/>` +
    `<path d="M13 15V9.8M20.3 15V9.2M27.7 15V9.2M35 15V9.8" stroke="#93c5fd" stroke-opacity="0.55" stroke-width="1" stroke-linecap="round"/>` +
    // Glowing floor magnetic anchor rings
    `<ellipse cx="13.2" cy="37.2" rx="6.6" ry="2.3" stroke="#38bdf8" stroke-width="1.35" opacity="0.82"/>` +
    `<ellipse cx="34.8" cy="37.2" rx="6.6" ry="2.3" stroke="#38bdf8" stroke-width="1.35" opacity="0.82"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="7.5" y="15.5" width="33" height="10.2" rx="2" fill="#03060e"/>` +
      `<path d="M10.5 25.5H16L17.5 36.5H9Z M32 25.5H37.5L39 36.5H30.5Z" fill="#03060e"/>` +
    `</g>` +
    // Heavy stanchion legs & magnetic floor clamps
    `<path d="M11.2 25.2H15.2L16.4 34.4H10Z" fill="url(#bsk-guard-e-leg)" stroke="#081226" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M32.8 25.2H36.8L38 34.4H31.6Z" fill="url(#bsk-guard-e-leg)" stroke="#081226" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<rect x="8.2" y="33.4" width="10" height="4.4" rx="1.6" fill="url(#bsk-guard-e-leg)" stroke="#081226" stroke-width="1.15"/>` +
    `<rect x="29.8" y="33.4" width="10" height="4.4" rx="1.6" fill="url(#bsk-guard-e-leg)" stroke="#081226" stroke-width="1.15"/>` +
    `<path d="M10 35.6H16.4M31.6 35.6H38" stroke="#7dd3fc" stroke-width="1.3" stroke-linecap="round"/>` +
    // Lower crossbar
    `<rect x="14.8" y="28.4" width="18.4" height="2.8" rx="1" fill="#334155" stroke="#081226" stroke-width="0.95"/>` +
    // Striped yellow-and-black hazard barrier beam
    `<rect x="7.5" y="15.5" width="33" height="10.2" rx="2" fill="url(#bsk-guard-e-yel)"/>` +
    `<g clip-path="url(#bsk-guard-e-clip)">` +
      `<polygon points="10,15 15.2,15 11.2,26.2 6,26.2" fill="#111827"/>` +
      `<polygon points="19.6,15 24.8,15 20.8,26.2 15.6,26.2" fill="#111827"/>` +
      `<polygon points="29.2,15 34.4,15 30.4,26.2 25.2,26.2" fill="#111827"/>` +
      `<polygon points="38.8,15 43,15 39,26.2 34.8,26.2" fill="#111827"/>` +
      `<path d="M8 16.8H40" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.1"/>` +
    `</g>` +
    `<rect x="7.5" y="15.5" width="33" height="10.2" rx="2" stroke="#081226" stroke-width="1.25"/>` +
    // Top amber warning beacons on barricade corners
    `<rect x="10.8" y="12.6" width="4.4" height="3" rx="1.2" fill="#fde047" stroke="#081226" stroke-width="0.9"/>` +
    `<rect x="32.8" y="12.6" width="4.4" height="3" rx="1.2" fill="#fde047" stroke="#081226" stroke-width="0.9"/>`
  ),

  // guard.r — Building Lockdown (#ffd23f, Ult): Golden-amber emergency alarm bell + blast shutters + outward shockwave arrows
  'guard.r': ultCard(
    'guard-r',
    {
      bg0: '#332109', bg1: '#1c1208', bg2: '#0a0704',
      glow0: '#ffd23f', glow1: '#f97316',
      accent0: '#fde047', accent1: '#ff5e5e', halo: '#ffd23f',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsk-guard-r-bell" cx="21" cy="20" r="12" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="32%" stop-color="#fde047"/><stop offset="72%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-guard-r-shut" x1="6" y1="6" x2="42" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#64748b"/><stop offset="50%" stop-color="#334155"/><stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-guard-r-arr" x1="8" y1="24" x2="40" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#ff5e5e"/><stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Blast shutter ribs top & bottom
    `<rect x="9.5" y="6.8" width="29" height="4.2" rx="1" fill="url(#bsk-guard-r-shut)" stroke="#0c0a09" stroke-width="0.85" opacity="0.88"/>` +
    `<path d="M11 8.9H37" stroke="#fbbf24" stroke-opacity="0.55" stroke-width="0.9"/>` +
    `<rect x="9.5" y="37" width="29" height="4.2" rx="1" fill="url(#bsk-guard-r-shut)" stroke="#0c0a09" stroke-width="0.85" opacity="0.88"/>` +
    `<path d="M11 39.1H37" stroke="#fbbf24" stroke-opacity="0.55" stroke-width="0.9"/>` +
    // Concentric alarm shockwave rings
    `<circle cx="24" cy="24" r="16.4" stroke="#ffd23f" stroke-width="1.35" stroke-dasharray="5 3.5" opacity="0.65"/>` +
    `<circle cx="24" cy="24" r="12.8" stroke="#ff5e5e" stroke-width="1.2" opacity="0.55"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<circle cx="24" cy="23.5" r="9.6" fill="#03060e"/>` +
    `</g>` +
    // Outward knockback shockwave chevron arrows (left, right, top-diag, bottom-diag)
    `<path d="M11.6 20.6L7.4 24L11.6 27.4M36.4 20.6L40.6 24L36.4 27.4" stroke="url(#bsk-guard-r-arr)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M15.4 13.8L11.8 11.4M32.6 13.8L36.2 11.4M15.4 33.8L11.8 36.2M32.6 33.8L36.2 36.2" stroke="#ff5e5e" stroke-width="1.9" stroke-linecap="round"/>` +
    // Emergency alarm bell dome
    `<circle cx="24" cy="23.5" r="9.8" fill="url(#bsk-guard-r-bell)" stroke="#291404" stroke-width="1.35"/>` +
    `<circle cx="24" cy="23.5" r="7.2" stroke="#fef9c3" stroke-opacity="0.6" stroke-width="0.9"/>` +
    // Bell specular crescent & center lock bolt
    `<path d="M17.8 19.8C19 17.5 21.3 16.2 24 16.2" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.92"/>` +
    `<circle cx="24" cy="23.5" r="2.6" fill="#78350f" stroke="#fef08a" stroke-width="0.9"/>` +
    `<circle cx="24" cy="23.5" r="1" fill="#fffbeb"/>` +
    // Striker hammer buzzing at lower edge
    `<path d="M24 33.2V36.4" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"/>` +
    `<circle cx="24" cy="34.2" r="2.2" fill="#ff5e5e" stroke="#450a0a" stroke-width="0.9"/>` +
    `<path d="M19.8 34.4C20.4 35.6 21.4 36.2 22.4 36.4M28.2 34.4C27.6 35.6 26.6 36.2 25.6 36.4" stroke="#fde047" stroke-width="1.1" stroke-linecap="round"/>`
  ),

  // ============================================================================
  // 8. CLEANER (Mop — Mage/mid)
  // ============================================================================

  // cleaner.q — Sweep (#c8a165): Angled wooden push-broom sweeping golden-tan sparkle arc across tile lines
  'cleaner.q': skillCard(
    'cleaner-q',
    {
      bg0: '#2c2113', bg1: '#18120c', bg2: '#090705',
      glow0: '#e6c286', glow1: '#c8a165',
      rim0: '#fef3c7', rim1: '#c8a165', rim2: '#78532a',
      cx: 23, cy: 25,
    },
    `<linearGradient id="bsk-cleaner-q-wood" x1="25" y1="7" x2="36" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde68a"/><stop offset="48%" stop-color="#c8a165"/><stop offset="100%" stop-color="#6b4423"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cleaner-q-brist" x1="12" y1="22" x2="29" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef3c7"/><stop offset="52%" stop-color="#d4a359"/><stop offset="100%" stop-color="#784f1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cleaner-q-arc" x1="7" y1="27" x2="40" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb" stop-opacity="0.92"/><stop offset="55%" stop-color="#e6c286" stop-opacity="0.58"/><stop offset="100%" stop-color="#c8a165" stop-opacity="0.08"/>` +
    `</linearGradient>`,
    // Polished office floor tile grid lines
    `<path d="M6 34.5H42M9 39.5H39M16 30L10 42M28 30L25 42M37 30L40 42" stroke="#c8a165" stroke-opacity="0.22" stroke-width="0.85"/>` +
    // Wide golden-tan sweeping dust-and-sparkle fan cone
    `<path d="M8.5 31.2C14.8 39.6 28.6 41.2 39.8 34.4L34.5 29.2C26.4 33.4 17.8 32.6 12.2 27.2Z" fill="url(#bsk-cleaner-q-arc)"/>` +
    `<path d="M9.6 32.2C16.2 38.6 28.2 39.6 38.2 33.8" stroke="#fef3c7" stroke-width="1.6" stroke-linecap="round" opacity="0.88"/>` +
    `<path d="M13 36.2C19.8 40.4 29.8 40.6 37.8 36.8" stroke="#fde68a" stroke-width="1" stroke-linecap="round" opacity="0.65"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M35.5 8.5L23.5 22.8L16.5 19.6L11.5 27.8L27.5 34.8L31.5 26.2L26.2 23.8L38 10.6Z" fill="#03060e"/>` +
    `</g>` +
    // Push-broom bristled brush fibers bent mid-sweep
    `<path d="M15.8 22.4L10.8 28.6C13.8 31.6 21.8 35.4 27.6 35.2L30.8 28.6Z" fill="url(#bsk-cleaner-q-brist)" stroke="#2b1908" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M14.8 25.4L12.6 28.6M18.6 26.8L16.4 31M22.4 28.4L20.4 32.8M26.2 29.6L24.6 33.8" stroke="#784f1d" stroke-width="1" stroke-linecap="round"/>` +
    // Push-broom hardwood head block
    `<path d="M17.2 18.8L32.6 25.6L30.8 29.2L15.4 22.4Z" fill="#92400e" stroke="#231206" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M18 20.2L31.2 26" stroke="#fde68a" stroke-width="0.9" stroke-linecap="round" opacity="0.72"/>` +
    // Angled wooden handle + steel collar
    `<path d="M24.2 21.8L36.2 8.4" stroke="#231206" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M24.2 21.8L36.2 8.4" stroke="url(#bsk-cleaner-q-wood)" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M26 19.8L35.4 9.2" stroke="#fffbeb" stroke-width="0.75" stroke-linecap="round" opacity="0.72"/>` +
    `<circle cx="24.2" cy="21.8" r="2.1" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.9"/>` +
    // Clean-tile 4-point sparkles
    `<path d="M11 16L11.8 18.2L14 19L11.8 19.8L11 22L10.2 19.8L8 19L10.2 18.2Z" fill="#fffbeb"/>` +
    `<path d="M38.5 23L39.1 24.6L40.7 25.2L39.1 25.8L38.5 27.4L37.9 25.8L36.3 25.2L37.9 24.6Z" fill="#fde68a"/>`
  ),

  // cleaner.w — Switch Gear (#bfe6ff): Yin-yang swap arrows pairing golden mop head (top) with splashing soapy bucket (bottom)
  'cleaner.w': skillCard(
    'cleaner-w',
    {
      bg0: '#102636', bg1: '#0a1724', bg2: '#050b14',
      glow0: '#bfe6ff', glow1: '#38bdf8',
      rim0: '#f0f9ff', rim1: '#bfe6ff', rim2: '#c8a165',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-cleaner-w-mop" x1="12" y1="8" x2="26" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="48%" stop-color="#e6c286"/><stop offset="100%" stop-color="#92602a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cleaner-w-bkt" x1="22" y1="24" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/><stop offset="45%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cleaner-w-ar1" x1="12" y1="7" x2="40" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde68a"/><stop offset="100%" stop-color="#c8a165"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cleaner-w-ar2" x1="36" y1="41" x2="8" y2="27" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>`,
    // Circular yin-yang swap arrows
    `<path d="M24.2 7.8C32.2 7.8 38.6 13.4 39.8 20.8" stroke="url(#bsk-cleaner-w-ar1)" stroke-width="2.4" stroke-linecap="round"/>` +
    `<polygon points="40.6,23.6 36.8,19.4 42.2,18.6" fill="#fde68a"/>` +
    `<path d="M23.8 40.2C15.8 40.2 9.4 34.6 8.2 27.2" stroke="url(#bsk-cleaner-w-ar2)" stroke-width="2.4" stroke-linecap="round"/>` +
    `<polygon points="7.4,24.4 11.2,28.6 5.8,29.4" fill="#bae6fd"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M12.5 22C12 15.5 15.5 11.5 20 11.5C24.5 11.5 27.5 15.5 27 22Z" fill="#03060e"/>` +
      `<path d="M22.5 26H36.5L34.5 37.5H24.5Z" fill="#03060e"/>` +
    `</g>` +
    // Upper-left: Fluffy golden cotton mop head + brass clamp
    `<path d="M19.8 7.6V12.2" stroke="#c8a165" stroke-width="2.6" stroke-linecap="round"/>` +
    `<rect x="17" y="10.8" width="5.6" height="3" rx="1" fill="#fbbf24" stroke="#451a03" stroke-width="0.9"/>` +
    `<path d="M17.2 13.6C13.6 14.8 11.6 18.2 12 22.4C14.2 23.2 16 22.8 17.5 21.8C18.8 23.2 20.8 23.4 22.2 21.8C23.8 22.8 25.8 23 27.4 22C27.8 17.8 25.8 14.6 22.4 13.6Z" fill="url(#bsk-cleaner-w-mop)" stroke="#2b1908" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M15.6 15.6C14.8 17.8 14.8 19.8 15.2 21.2M19.8 15V21.6M23.8 15.6C24.6 17.6 24.6 19.6 24.2 21.2" stroke="#784f1d" stroke-width="0.9" stroke-linecap="round"/>` +
    // Lower-right: Splashing icy-blue janitorial bucket
    `<path d="M24 25.6C24 21.6 35 21.6 35 25.6" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M22.2 26.2H36.8L34.8 37.6C34.6 38.4 33.9 38.8 33.1 38.8H25.9C25.1 38.8 24.4 38.4 24.2 37.6Z" fill="url(#bsk-cleaner-w-bkt)" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<ellipse cx="29.5" cy="26.2" rx="7.3" ry="2.2" fill="#e0f2fe" stroke="#082f49" stroke-width="1"/>` +
    `<path d="M24.8 26.2C26.4 24 28.4 23.4 30.2 25.2C31.6 23.2 33.6 23.8 34.4 26" fill="#f0f9ff" stroke="#7dd3fc" stroke-width="0.9"/>` +
    `<path d="M25.4 29.8L26.2 36" stroke="#f0f9ff" stroke-width="1.1" stroke-linecap="round" opacity="0.72"/>` +
    // Floating soapy bubbles
    `<circle cx="37.2" cy="22.8" r="1.6" fill="#e0f2fe" stroke="#38bdf8" stroke-width="0.75"/>` +
    `<circle cx="33.2" cy="19.8" r="1.1" fill="#ffffff"/>`
  ),

  // cleaner.e — Mop Slide (#bfe6ff): Frothy aquamarine soapy wave beneath tilted yellow Caution Wet Floor A-frame sign
  'cleaner.e': skillCard(
    'cleaner-e',
    {
      bg0: '#0d2938', bg1: '#081826', bg2: '#050b14',
      glow0: '#7dd3fc', glow1: '#22d3ee',
      rim0: '#e0f2fe', rim1: '#bfe6ff', rim2: '#eab308',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-cleaner-e-sign" x1="16" y1="9" x2="33" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="52%" stop-color="#facc15"/><stop offset="100%" stop-color="#ca8a04"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-cleaner-e-wave" x1="6" y1="26" x2="42" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/><stop offset="35%" stop-color="#67e8f9"/><stop offset="75%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#0369a1"/>` +
    `</linearGradient>`,
    // Crisp horizontal slide velocity streaks
    `<path d="M6.2 18.5H13.5M5.5 23.5H11.5M35.5 16.5H41.5" stroke="#bae6fd" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<polygon points="22,9.5 31.5,11.2 35.8,31.2 15.5,29.5" fill="#03060e"/>` +
      `<path d="M7 33C13 26.5 25 27.5 34 31.5C37.5 33 40.5 31 41.5 28.5C41.5 36.5 34.5 40.5 23.5 40.5C14 40.5 8 38 7 33Z" fill="#03060e"/>` +
    `</g>` +
    // Back leg of tilted yellow Caution Wet Floor A-frame sign
    `<polygon points="27.2,10.6 31.4,11.4 36.6,29.6 32.8,30" fill="#a16207" stroke="#291a03" stroke-width="1.05" stroke-linejoin="round"/>` +
    // Front face of tilted yellow Caution Wet Floor A-frame sign
    `<polygon points="20.6,9.2 29.2,10.6 33.4,30.6 14.8,29.4" fill="url(#bsk-cleaner-e-sign)" stroke="#291a03" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<rect x="23.2" y="11.2" width="3.8" height="1.5" rx="0.6" transform="rotate(9 25 12)" fill="#1c1917"/>` +
    // Warning triangle + minimalist slipping figure pictogram
    `<polygon points="24.2,14.8 29.2,24.8 18.4,24.2" fill="#fef9c3" stroke="#1c1917" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<circle cx="24.4" cy="18.2" r="1.15" fill="#1c1917"/>` +
    `<path d="M23.8 19.6L22.6 22.6M24.2 20.6L26.6 22.4M22.2 20.4L25.8 19.6" stroke="#1c1917" stroke-width="1.1" stroke-linecap="round"/>` +
    // Surging frothy aquamarine soapy wave below sign
    `<path d="M6.4 33.6C11.2 27.8 18.2 27.8 24.4 30.8C29.8 33.4 35.4 32.6 39.2 27.4C41.8 29.8 41.8 35.8 36.8 38.6C31.2 41.6 15.8 41.6 9.6 38.4C7.2 37.2 6 35.2 6.4 33.6Z" fill="url(#bsk-cleaner-e-wave)" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M9.5 34.4C14.6 31.4 20.8 31.8 26.2 34.2C31.2 36.4 35.8 35.2 38.8 32" stroke="#ecfeff" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M12.2 37.6C18.6 39.4 27.6 39.2 34.2 37.2" stroke="#e0f2fe" stroke-width="1" stroke-linecap="round" opacity="0.78"/>` +
    // Soap foam bubbles
    `<circle cx="11.2" cy="27.8" r="1.8" fill="#ecfeff" stroke="#38bdf8" stroke-width="0.8"/>` +
    `<circle cx="38.2" cy="24.2" r="1.5" fill="#ecfeff" stroke="#38bdf8" stroke-width="0.75"/>` +
    `<circle cx="15.2" cy="25.2" r="1" fill="#ffffff"/>`
  ),

  // cleaner.r — Mop Up (#bfe6ff, Ult): Spinning sudsy cyan-and-gold mop whirlpool flinging droplets and scrub rings
  'cleaner.r': ultCard(
    'cleaner-r',
    {
      bg0: '#0b2638', bg1: '#091828', bg2: '#050b16',
      glow0: '#67e8f9', glow1: '#bfe6ff',
      accent0: '#7dd3fc', accent1: '#fde047', halo: '#bfe6ff',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsk-cleaner-r-vort" cx="24" cy="24" r="17" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff" stop-opacity="0.75"/><stop offset="48%" stop-color="#38bdf8" stop-opacity="0.45"/><stop offset="100%" stop-color="#0284c7" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-cleaner-r-str" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="48%" stop-color="#e6c286"/><stop offset="100%" stop-color="#a16207"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-cleaner-r-hub" cx="23" cy="23" r="5.5" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#78350f"/>` +
    `</radialGradient>`,
    // Swirling foaming whirlpool backdrop
    `<circle cx="24" cy="24" r="17.2" fill="url(#bsk-cleaner-r-vort)"/>` +
    `<path d="M12.5 14.5C18.2 8.2 29.2 8.2 35.4 14.4C39.2 18.2 39.8 24.4 37.4 29.4" stroke="#bae6fd" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M35.5 33.5C29.8 39.8 18.8 39.8 12.6 33.6C8.8 29.8 8.2 23.6 10.6 18.6" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M15.8 12.6C21.2 9.4 28.4 10.2 32.8 14.6" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.85"/>` +
    `<path d="M32.2 35.4C26.8 38.6 19.6 37.8 15.2 33.4" stroke="#ecfeff" stroke-width="1" stroke-linecap="round" opacity="0.85"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<circle cx="24" cy="24" r="10.2" fill="#03060e"/>` +
    `</g>` +
    // Spinning radial golden mop strands flared centrifugally
    `<path d="M24 24C21.2 18 24.6 12.8 29.8 12.6C28.4 16.6 28.2 20.2 24 24Z" fill="url(#bsk-cleaner-r-str)" stroke="#451a03" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M24 24C30 21.2 35.2 24.6 35.4 29.8C31.4 28.4 27.8 28.2 24 24Z" fill="url(#bsk-cleaner-r-str)" stroke="#451a03" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M24 24C26.8 30 23.4 35.2 18.2 35.4C19.6 31.4 19.8 27.8 24 24Z" fill="url(#bsk-cleaner-r-str)" stroke="#451a03" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M24 24C18 26.8 12.8 23.4 12.6 18.2C16.6 19.6 20.2 19.8 24 24Z" fill="url(#bsk-cleaner-r-str)" stroke="#451a03" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Secondary interleaved cyan-foam mop wisps
    `<path d="M24 24C17.8 19.4 15.6 14.2 19.2 11.8M24 24C28.6 17.8 33.8 15.6 36.2 19.2M24 24C30.2 28.6 32.4 33.8 28.8 36.2M24 24C19.4 30.2 14.2 32.4 11.8 28.8" stroke="#ecfeff" stroke-width="1.65" stroke-linecap="round" opacity="0.88"/>` +
    // Center brass mop-hub cap
    `<circle cx="24" cy="24" r="4.6" fill="url(#bsk-cleaner-r-hub)" stroke="#291404" stroke-width="1.15"/>` +
    `<circle cx="24" cy="24" r="1.9" fill="#fef9c3" stroke="#78350f" stroke-width="0.7"/>` +
    // Shimmering flung water droplets & foam bubbles
    `<circle cx="11.2" cy="12.8" r="1.8" fill="#ecfeff" stroke="#38bdf8" stroke-width="0.75"/>` +
    `<circle cx="37.4" cy="13.2" r="1.5" fill="#ecfeff" stroke="#38bdf8" stroke-width="0.7"/>` +
    `<circle cx="36.8" cy="36.2" r="1.8" fill="#ecfeff" stroke="#38bdf8" stroke-width="0.75"/>` +
    `<circle cx="10.8" cy="35.6" r="1.4" fill="#ffffff"/>`
  ),

  // ============================================================================
  // 9. COURIER (Rush — Jungler/jungle)
  // ============================================================================

  // courier.q — Express Delivery (#ff9a3a): Blazing orange delivery scooter front wheel tearing through cracked shortcut wall
  'courier.q': skillCard(
    'courier-q',
    {
      bg0: '#331708', bg1: '#1c0e07', bg2: '#0b0604',
      glow0: '#ff9a3a', glow1: '#f97316',
      rim0: '#fed7aa', rim1: '#ff9a3a', rim2: '#b45309',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-courier-q-flame" x1="5" y1="28" x2="26" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ef4444" stop-opacity="0.1"/><stop offset="55%" stop-color="#ff9a3a"/><stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-courier-q-fend" x1="12" y1="12" x2="32" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fed7aa"/><stop offset="45%" stop-color="#ff9a3a"/><stop offset="100%" stop-color="#c2410c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-courier-q-wall" x1="29" y1="9" x2="41" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8"/><stop offset="55%" stop-color="#475569"/><stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>`,
    // Fiery tire skid streaks behind wheel
    `<path d="M5.5 34.8C11 33.8 16.5 34.4 23 36.2L19.5 38.6C13.6 37.8 8.8 37.8 5.5 34.8Z" fill="url(#bsk-courier-q-flame)"/>` +
    `<path d="M5.5 29.8H14.2M6.8 24.4H12.5" stroke="#fdba74" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<circle cx="21.5" cy="28.5" r="8.8" fill="#03060e"/>` +
      `<polygon points="31,10 38.5,11 37,22 31.5,19.5" fill="#03060e"/>` +
    `</g>` +
    // Glowing cracked shortcut wall splitting open on right
    `<polygon points="30.6,9.5 38.2,11 36.8,21.5 31.2,19.2" fill="url(#bsk-courier-q-wall)" stroke="#090d18" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<polygon points="34.2,26.8 41.2,28.5 39.4,38 33.4,35.8" fill="url(#bsk-courier-q-wall)" stroke="#090d18" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<polygon points="37.4,19.6 42.2,21.2 40.6,26.2 36.4,24.4" fill="#cbd5e1" stroke="#090d18" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M31.6 13.8L35.4 15.2M35.2 31.4L39.4 32.6" stroke="#38bdf8" stroke-width="1.15" stroke-linecap="round"/>` +
    // Impact spark starburst at breakthrough
    `<path d="M29.4 19.6L32.8 23L36.2 23.2L32.4 26L33.4 30.2L29.8 27L27.2 28.4L28.8 24.6Z" fill="#fde047"/>` +
    // Scooter front fork & blazing orange fender
    `<path d="M16.2 10.2L22.2 28.2" stroke="#1e293b" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M16.2 10.2L22.2 28.2" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M12.6 10.4H20.4" stroke="#ff9a3a" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M12.6 22.4C15.8 17.8 23.6 16.8 29.6 20.6L28.4 23.6C23.4 20.8 17.4 21.2 14.6 24.4Z" fill="url(#bsk-courier-q-fend)" stroke="#3b1204" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M16.4 20.6C20 19 24.2 19.2 27.4 21" stroke="#fff7ed" stroke-width="0.95" stroke-linecap="round"/>` +
    // Spinning scooter front wheel + heated orange rim
    `<circle cx="21.5" cy="28.8" r="8.4" fill="#18181b" stroke="#09090b" stroke-width="1.2"/>` +
    `<circle cx="21.5" cy="28.8" r="5.5" fill="#27272a" stroke="#ff9a3a" stroke-width="1.75"/>` +
    `<path d="M21.5 23.6V34M16.3 28.8H26.7M17.8 25.1L25.2 32.5M25.2 25.1L17.8 32.5" stroke="#fdba74" stroke-width="0.9" opacity="0.85"/>` +
    `<circle cx="21.5" cy="28.8" r="2" fill="#fef08a" stroke="#7c2d12" stroke-width="0.8"/>`
  ),

  // courier.w — Pick Up Order (#c8a165): Kraft cardboard parcel sealed with orange express tape + hovering golden receipt tag
  'courier.w': skillCard(
    'courier-w',
    {
      bg0: '#2c1e10', bg1: '#19120a', bg2: '#090704',
      glow0: '#f59e0b', glow1: '#c8a165',
      rim0: '#fef3c7', rim1: '#c8a165', rim2: '#ea580c',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-courier-w-top" x1="11" y1="17" x2="35" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f5deb3"/><stop offset="100%" stop-color="#c8a165"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-courier-w-lft" x1="10" y1="22" x2="24" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d4a359"/><stop offset="100%" stop-color="#8b5e28"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-courier-w-rgt" x1="24" y1="22" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#b07c3c"/><stop offset="100%" stop-color="#613f16"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-courier-w-tape" x1="16" y1="18" x2="32" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="45%" stop-color="#ff9a3a"/><stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-courier-w-rcpt" x1="26" y1="6" x2="38" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="65%" stop-color="#fde68a"/><stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>`,
    // Hovering pickup aura rays
    `<path d="M12.5 15.5L15 12.2L17.5 15.5M15 12.8V17.4" stroke="#fde047" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<polygon points="23,18 36.5,23.2 36.5,34.8 23,40 9.5,34.8 9.5,23.2" fill="#03060e"/>` +
    `</g>` +
    // 3D kraft cardboard thermal delivery parcel
    `<polygon points="23,17.5 36.4,22.8 23,28.1 9.6,22.8" fill="url(#bsk-courier-w-top)" stroke="#2b1908" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="9.6,22.8 23,28.1 23,39.8 9.6,34.5" fill="url(#bsk-courier-w-lft)" stroke="#2b1908" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="36.4,22.8 23,28.1 23,39.8 36.4,34.5" fill="url(#bsk-courier-w-rgt)" stroke="#2b1908" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Glowing orange express tape strip across top & front-left flap
    `<polygon points="18.8,19.2 27.6,26.3 30.8,25 22,17.9" fill="url(#bsk-courier-w-tape)" stroke="#431407" stroke-width="0.85" stroke-linejoin="round"/>` +
    `<polygon points="27.6,26.3 30.8,25 30.8,31.2 27.6,32.5" fill="url(#bsk-courier-w-tape)" stroke="#431407" stroke-width="0.85" stroke-linejoin="round"/>` +
    // Crisp barcode & fragile arrow on left box face
    `<path d="M12.2 28.4L18.4 30.8M12.2 31.2L16.4 32.8" stroke="#fef3c7" stroke-width="1.2" stroke-linecap="round" opacity="0.82"/>` +
    `<path d="M10.4 23L22.6 27.8" stroke="#fffbeb" stroke-width="0.8" opacity="0.65"/>` +
    // Upward-hovering golden thermal receipt tag
    `<path d="M26.5 20.8L29.6 17.5" stroke="#fde047" stroke-width="1.2" stroke-dasharray="2 1.8" stroke-linecap="round"/>` +
    `<path d="M26.8 8.2L37.4 8.2L37.4 18.8L35.6 17.4L33.9 18.8L32.1 17.4L30.4 18.8L28.6 17.4L26.8 18.8Z" fill="url(#bsk-courier-w-rcpt)" stroke="#451a03" stroke-width="1.05" stroke-linejoin="round"/>` +
    `<path d="M29 11.2H35.2M29 13.6H34.2M29 15.8H32.6" stroke="#92400e" stroke-width="1.1" stroke-linecap="round"/>` +
    // Sparkle glint on receipt corner
    `<path d="M38.5 6.4L39.1 8.1L40.8 8.7L39.1 9.3L38.5 11L37.9 9.3L36.2 8.7L37.9 8.1Z" fill="#fffbeb"/>`
  ),

  // courier.e — Deliver (#ffc04d): Checkered racing flag unfurling beside golden tipped parcel + emerald-gold shield sparks
  'courier.e': skillCard(
    'courier-e',
    {
      bg0: '#2d2008', bg1: '#171309', bg2: '#080705',
      glow0: '#ffc04d', glow1: '#34d399',
      rim0: '#fef08a', rim1: '#ffc04d', rim2: '#10b981',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-courier-e-box" x1="16" y1="22" x2="36" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#ffc04d"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-courier-e-shd" x1="14" y1="22" x2="39" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6ee7b7" stop-opacity="0.85"/><stop offset="52%" stop-color="#10b981" stop-opacity="0.32"/><stop offset="100%" stop-color="#fef08a" stop-opacity="0.78"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-courier-e-coin" cx="34" cy="21" r="4.8" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="45%" stop-color="#fde047"/><stop offset="100%" stop-color="#ca8a04"/>` +
    `</radialGradient>`,
    // Speed lines sweeping behind
    `<path d="M5.8 31H12.5M6.5 35.2H14" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round" opacity="0.75"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M10.5 8.5L29 10.5L26.5 21.5L13 20.5L16.5 34H13.5L8.5 9.5Z" fill="#03060e"/>` +
      `<rect x="17.5" y="24" width="16.5" height="14" rx="2" fill="#03060e"/>` +
    `</g>` +
    // Checkered racing flag unfurling upper-left
    `<path d="M9.6 9.2L15.4 33.4" stroke="#e2e8f0" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M10.4 9.6C15.2 8.2 21.2 11.4 28.4 9.6L26.2 19.6C19.6 21.4 14.4 18.2 12.6 19.6Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Checkered squares on flag
    `<polygon points="11.2,10.2 15.2,9.8 16,13.6 12,14" fill="#111827"/>` +
    `<polygon points="19.6,10.4 23.8,10.4 23.2,14.4 19.2,14.4" fill="#111827"/>` +
    `<polygon points="15.8,14 19.6,14.4 20.2,18.4 16.4,18.2" fill="#111827"/>` +
    `<polygon points="23.4,14.4 27.2,13.8 26.2,18.4 22.8,18.8" fill="#111827"/>` +
    // Golden tipped delivery parcel lower-right
    `<polygon points="25.6,22.8 35.8,26.6 25.6,30.4 15.4,26.6" fill="#fef08a" stroke="#451a03" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<polygon points="15.4,26.6 25.6,30.4 25.6,38.8 15.4,35" fill="url(#bsk-courier-e-box)" stroke="#451a03" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<polygon points="35.8,26.6 25.6,30.4 25.6,38.8 35.8,35" fill="#d97706" stroke="#451a03" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M20.2 24.8L30.8 28.5V33.6" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Gleaming gold tip coin floating above parcel
    `<circle cx="34.6" cy="21" r="4.4" fill="url(#bsk-courier-e-coin)" stroke="#713f12" stroke-width="1"/>` +
    `<circle cx="34.6" cy="21" r="2.7" stroke="#fffbeb" stroke-opacity="0.72" stroke-width="0.75"/>` +
    `<path d="M34.6 18.8V23.2" stroke="#713f12" stroke-width="1.1" stroke-linecap="round"/>` +
    // Emerald-gold protective shield crescent & sparks
    `<path d="M13.8 28.5C14.2 37.2 21.8 41.2 29.8 40.4C35.8 39.8 39.8 35.6 40.2 29.6" stroke="url(#bsk-courier-e-shd)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M38.8 11.4L39.4 13.1L41.1 13.7L39.4 14.3L38.8 16L38.2 14.3L36.5 13.7L38.2 13.1Z" fill="#6ee7b7"/>` +
    `<path d="M11 36.2L11.5 37.5L12.8 38L11.5 38.5L11 39.8L10.5 38.5L9.2 38L10.5 37.5Z" fill="#fde047"/>`
  ),

  // courier.r — Peak Hours (#ff3b3b, Ult): Crimson-and-gold 2X surge gauge pinned past redline amid gold coins & turbo flames
  'courier.r': ultCard(
    'courier-r',
    {
      bg0: '#360b0f', bg1: '#1f080b', bg2: '#0c0406',
      glow0: '#ff3b3b', glow1: '#fbbf24',
      accent0: '#ff4d4d', accent1: '#facc15', halo: '#ff3b3b',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-courier-r-arc" x1="9" y1="26" x2="39" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde047"/><stop offset="52%" stop-color="#f97316"/><stop offset="100%" stop-color="#ff2a2a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-courier-r-flm" x1="24" y1="26" x2="24" y2="42" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#ff5e3a"/><stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-courier-r-dial" cx="24" cy="24" r="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#291216"/><stop offset="100%" stop-color="#0f0709"/>` +
    `</radialGradient>`,
    // Turbo flames rising at base
    `<path d="M9.5 37.5C8.5 31.8 12.2 28.5 14 25C15.5 29 19 29.8 24 26.8C29 29.8 32.5 29 34 25C35.8 28.5 39.5 31.8 38.5 37.5C34 41.2 14 41.2 9.5 37.5Z" fill="url(#bsk-courier-r-flm)" opacity="0.88"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M10.5 27.5A13.5 13.5 0 1 1 37.5 27.5Z" fill="#03060e"/>` +
    `</g>` +
    // Surge-pricing tachometer bezel
    `<path d="M10.4 27.8A13.8 13.8 0 1 1 37.6 27.8L35 30.2H13Z" fill="url(#bsk-courier-r-dial)" stroke="#fbbf24" stroke-width="1.35" stroke-linejoin="round"/>` +
    // Glowing surge speed arc + redline zone
    `<path d="M13.5 26.4A10.6 10.6 0 1 1 34.5 26.4" stroke="url(#bsk-courier-r-arc)" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M31.6 17.6A10.6 10.6 0 0 1 34.6 26.2" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity="0.85"/>` +
    // Gauge ticks
    `<path d="M15.2 21.8L17.2 22.6M18.6 16.8L20 18.4M24 14.6V16.8M29.4 16.8L28 18.4" stroke="#fef9c3" stroke-width="1.1" stroke-linecap="round"/>` +
    // Needle pinned violently past redline
    `<path d="M24 25.4L36.2 19.6" stroke="#ff2a2a" stroke-width="3.2" stroke-linecap="round" opacity="0.48"/>` +
    `<path d="M24 25.4L36.2 19.6" stroke="#fffbeb" stroke-width="1.8" stroke-linecap="round"/>` +
    `<circle cx="24" cy="25.4" r="2.6" fill="#fbbf24" stroke="#450a0a" stroke-width="0.9"/>` +
    // Crisp vector-drawn "2X" surge emblem in lower badge
    `<rect x="14.4" y="29.4" width="19.2" height="9.4" rx="2.6" fill="#1c080c" stroke="#fde047" stroke-width="1.15"/>` +
    // Vector "2"
    `<path d="M17.4 32.1C17.4 31.3 18.2 31 19.4 31C20.6 31 21.3 31.5 21.3 32.3C21.3 33.4 17.4 34.8 17.4 36.8H21.6" stroke="#fef08a" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Vector "X"
    `<path d="M24.2 31.2L28.2 36.8M28.2 31.2L24.2 36.8" stroke="#ff5e5e" stroke-width="1.75" stroke-linecap="round"/>` +
    // Surge lightning glyph beside 2X
    `<polygon points="31.2,30.8 29.6,34 31.1,34 30.2,37 32.6,33.3 31,33.3" fill="#fde047"/>` +
    // Flying gold tip coins
    `<circle cx="10.2" cy="14.2" r="2.6" fill="#fde047" stroke="#78350f" stroke-width="0.85"/>` +
    `<circle cx="38.2" cy="13.8" r="2.4" fill="#fde047" stroke="#78350f" stroke-width="0.85"/>`
  ),

  // ============================================================================
  // 10. EMBEDDED (Volt — Support/support)
  // ============================================================================

  // embedded.q — Deploy Turret (#00e5ff): Tripod-mounted cyan microcontroller PCB gun turret + LED barrel + gold heat sink fins
  'embedded.q': skillCard(
    'embedded-q',
    {
      bg0: '#072734', bg1: '#061522', bg2: '#040a12',
      glow0: '#00e5ff', glow1: '#0284c7',
      rim0: '#cffafe', rim1: '#00e5ff', rim2: '#eab308',
      cx: 25, cy: 23,
    },
    `<linearGradient id="bsk-embedded-q-pcb" x1="11" y1="14" x2="29" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee"/><stop offset="45%" stop-color="#0e7490"/><stop offset="100%" stop-color="#083344"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-embedded-q-gold" x1="14" y1="9" x2="26" y2="16" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-embedded-q-gun" x1="27" y1="17" x2="41" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8"/><stop offset="55%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>`,
    // Glowing cyan floor deployment ring
    `<ellipse cx="21" cy="38.2" rx="13.2" ry="3.2" stroke="#00e5ff" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.72"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="11" y="14.5" width="18.5" height="12.5" rx="2.2" fill="#03060e"/>` +
      `<path d="M16 27L11 37.5M25 27L30 37.5M20.5 27V38.5" stroke="#03060e" stroke-width="2.6" stroke-linecap="round"/>` +
    `</g>` +
    // Sturdy tripod stand
    `<path d="M16.5 26.8L11.2 37.4M25 26.8L30.4 37.4M20.8 26.8V38.4" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M16.5 26.8L11.2 37.4M25 26.8L30.4 37.4M20.8 26.8V38.4" stroke="#64748b" stroke-width="1.9" stroke-linecap="round"/>` +
    `<circle cx="20.8" cy="28" r="2.5" fill="#334155" stroke="#00e5ff" stroke-width="0.9"/>` +
    // Solder-gold heat sink fins on top ridge
    `<rect x="13.2" y="10.2" width="2.4" height="5" rx="0.7" fill="url(#bsk-embedded-q-gold)" stroke="#451a03" stroke-width="0.7"/>` +
    `<rect x="17" y="9.2" width="2.4" height="6" rx="0.7" fill="url(#bsk-embedded-q-gold)" stroke="#451a03" stroke-width="0.7"/>` +
    `<rect x="20.8" y="9.2" width="2.4" height="6" rx="0.7" fill="url(#bsk-embedded-q-gold)" stroke="#451a03" stroke-width="0.7"/>` +
    `<rect x="24.6" y="10.2" width="2.4" height="5" rx="0.7" fill="url(#bsk-embedded-q-gold)" stroke="#451a03" stroke-width="0.7"/>` +
    // Twin-rail LED gun barrel extending right
    `<rect x="28.5" y="16.8" width="10.8" height="3.2" rx="1.1" fill="url(#bsk-embedded-q-gun)" stroke="#081226" stroke-width="0.95"/>` +
    `<rect x="28.5" y="21.4" width="9.2" height="2.8" rx="1" fill="url(#bsk-embedded-q-gun)" stroke="#081226" stroke-width="0.95"/>` +
    `<path d="M30 18.4H38.4" stroke="#00e5ff" stroke-width="1.25" stroke-linecap="round"/>` +
    `<circle cx="39.8" cy="18.4" r="2.2" fill="#00e5ff" opacity="0.42"/>` +
    `<circle cx="39.8" cy="18.4" r="1.15" fill="#ecfeff"/>` +
    // Microcontroller PCB turret housing
    `<rect x="10.6" y="14.4" width="19" height="12.6" rx="2.4" fill="url(#bsk-embedded-q-pcb)" stroke="#041520" stroke-width="1.25"/>` +
    // PCB copper trace markings & microcontroller IC
    `<rect x="14.2" y="17.4" width="6.2" height="6.2" rx="1" fill="#0f172a" stroke="#fbbf24" stroke-width="0.85"/>` +
    `<path d="M20.6 19.2H24.6L26 17.8M20.6 22H25.2L26.6 23.6" stroke="#fde047" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="26.2" cy="17.6" r="1.35" fill="#ecfeff" stroke="#00e5ff" stroke-width="0.8"/>` +
    `<path d="M12.2 15.8H27.8" stroke="#cffafe" stroke-opacity="0.55" stroke-width="0.8" stroke-linecap="round"/>`
  ),

  // embedded.w — Overclock (#ff9800): Red-hot molten-orange CPU die engulfed in flames + twin lightning bolts off gold pins
  'embedded.w': skillCard(
    'embedded-w',
    {
      bg0: '#361607', bg1: '#1f0c06', bg2: '#0c0504',
      glow0: '#ff9800', glow1: '#ef4444',
      rim0: '#fde68a', rim1: '#ff9800', rim2: '#dc2626',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-embedded-w-flm" x1="24" y1="6" x2="24" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="42%" stop-color="#ff9800"/><stop offset="100%" stop-color="#b91c1c"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-embedded-w-die" cx="24" cy="24" r="9.5" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="32%" stop-color="#fef08a"/><stop offset="68%" stop-color="#ff6b00"/><stop offset="100%" stop-color="#991b1b"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-embedded-w-pkg" x1="13" y1="14" x2="35" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/><stop offset="50%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090d16"/>` +
    `</linearGradient>`,
    // Roaring overclock flames behind CPU
    `<path d="M12.5 33.5C8.5 27.5 10.2 19.5 15.2 15.5C15.8 11.4 19.4 7.8 23.6 6.2C25.2 10.6 28.4 11.2 31.2 9C35.8 13.5 39.2 21.8 36 32.5C32.2 38.8 16.5 39.2 12.5 33.5Z" fill="url(#bsk-embedded-w-flm)" opacity="0.88"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="13.5" y="14.5" width="21" height="21" rx="2.6" fill="#03060e"/>` +
    `</g>` +
    // Gold CPU pins on all four edges
    `<path d="M17.5 11.4V14.6M21.8 11.4V14.6M26.2 11.4V14.6M30.5 11.4V14.6" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M17.5 35.4V38.6M21.8 35.4V38.6M26.2 35.4V38.6M30.5 35.4V38.6" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M10.4 18.5H13.6M10.4 22.8H13.6M10.4 27.2H13.6M10.4 31.5H13.6" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M34.4 18.5H37.6M34.4 22.8H37.6M34.4 27.2H37.6M34.4 31.5H37.6" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>` +
    // CPU ceramic package
    `<rect x="13.4" y="14.4" width="21.2" height="21.2" rx="2.6" fill="url(#bsk-embedded-w-pkg)" stroke="#431407" stroke-width="1.2"/>` +
    // Molten glowing silicon die core
    `<rect x="16.8" y="17.8" width="14.4" height="14.4" rx="1.8" fill="url(#bsk-embedded-w-die)" stroke="#fef08a" stroke-width="1"/>` +
    `<path d="M20.6 18.6V31.4M27.4 18.6V31.4M17.6 21.6H30.4M17.6 28.4H30.4" stroke="#7c2d12" stroke-opacity="0.42" stroke-width="0.8"/>` +
    // Twin lightning bolts jumping off gold pins
    `<polyline points="12.2,17.2 8.2,13.6 10.6,12.2 6.8,8.4" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polyline points="35.8,31.6 39.8,34.4 37.8,36.2 41.2,39.4" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polyline points="35.6,17.6 39.4,13.8 37.4,12.2 41,8.8" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // embedded.e — Coolant Vent (#9be7ff): Pressurized frost-cyan liquid-nitrogen canister venting hollow cryogenic mist ring + ice shards
  'embedded.e': skillCard(
    'embedded-e',
    {
      bg0: '#0c2638', bg1: '#081726', bg2: '#040a14',
      glow0: '#9be7ff', glow1: '#38bdf8',
      rim0: '#f0f9ff', rim1: '#9be7ff', rim2: '#0284c7',
      cx: 24, cy: 26,
    },
    `<linearGradient id="bsk-embedded-e-can" x1="15" y1="8" x2="31" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="42%" stop-color="#93c5fd"/><stop offset="82%" stop-color="#0284c7"/><stop offset="100%" stop-color="#0c4a6e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-embedded-e-ring" x1="8" y1="26" x2="40" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/><stop offset="50%" stop-color="#67e8f9"/><stop offset="100%" stop-color="#0ea5e9"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-embedded-e-jet" x1="24" y1="22" x2="24" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="65%" stop-color="#9be7ff" stop-opacity="0.72"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>` +
    `</linearGradient>`,
    // Hollow cryogenic mist donut ring across lower field
    `<ellipse cx="24" cy="34.2" rx="15.4" ry="5.8" stroke="#38bdf8" stroke-width="5.2" opacity="0.34"/>` +
    `<ellipse cx="24" cy="34.2" rx="15.4" ry="5.8" stroke="url(#bsk-embedded-e-ring)" stroke-width="2.6"/>` +
    `<ellipse cx="24" cy="34.2" rx="10.2" ry="3.2" stroke="#ecfeff" stroke-width="1" stroke-dasharray="4 3" opacity="0.82"/>` +
    // Venting cryo mist plume downward
    `<polygon points="21.4,23.2 26.6,23.2 31.8,33.4 16.2,33.4" fill="url(#bsk-embedded-e-jet)"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="17.8" y="8.5" width="12.4" height="15.2" rx="4.2" fill="#03060e"/>` +
    `</g>` +
    // Pressurized liquid-nitrogen canister
    `<rect x="17.8" y="8.4" width="12.4" height="15.4" rx="4.4" fill="url(#bsk-embedded-e-can)" stroke="#082f49" stroke-width="1.2"/>` +
    `<rect x="18.6" y="13.8" width="10.8" height="4.4" fill="#0c4a6e" opacity="0.75"/>` +
    `<path d="M20.4 16H27.6" stroke="#67e8f9" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M20.6 10.6V21.4" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.76"/>` +
    // Brass valve collar & downward nozzle
    `<rect x="21.2" y="6.2" width="5.6" height="2.6" rx="0.9" fill="#fbbf24" stroke="#451a03" stroke-width="0.85"/>` +
    `<path d="M19.5 7.4H28.5" stroke="#fde68a" stroke-width="1.2" stroke-linecap="round"/>` +
    `<polygon points="21.6,23.6 26.4,23.6 25.4,26.2 22.6,26.2" fill="#cbd5e1" stroke="#0f172a" stroke-width="0.9"/>` +
    // Crystalline diamond ice shards around donut ring
    `<polygon points="10.5,27.6 12.6,31.2 10.5,34.8 8.4,31.2" fill="#e0f2fe" stroke="#0284c7" stroke-width="0.9"/>` +
    `<polygon points="37.5,27.6 39.6,31.2 37.5,34.8 35.4,31.2" fill="#e0f2fe" stroke="#0284c7" stroke-width="0.9"/>` +
    `<polygon points="24,35.4 26.2,38.4 24,41.2 21.8,38.4" fill="#ffffff" stroke="#0284c7" stroke-width="0.85"/>`
  ),

  // embedded.r — Controlled Burst (#00ffff, Ult): Supercharged cyan-gold EMP capacitor erupting into 3 micro-turret silhouettes
  'embedded.r': ultCard(
    'embedded-r',
    {
      bg0: '#062c36', bg1: '#061824', bg2: '#030a12',
      glow0: '#00ffff', glow1: '#fbbf24',
      accent0: '#00ffff', accent1: '#fde047', halo: '#00ffff',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-embedded-r-cap" x1="18" y1="15" x2="30" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/><stop offset="42%" stop-color="#00ffff"/><stop offset="85%" stop-color="#0284c7"/><stop offset="100%" stop-color="#083344"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-embedded-r-gold" x1="18" y1="14" x2="30" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="55%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>`,
    // Expanding EMP shock halo
    `<circle cx="24" cy="23.5" r="15.8" stroke="#00ffff" stroke-width="1.25" stroke-dasharray="4 3" opacity="0.55"/>` +
    // Branching high-voltage EMP arcs to 3 micro-turrets
    `<polyline points="21.5,20 16.4,17.2 17.6,14.8 13,12.8" stroke="#00ffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.38"/>` +
    `<polyline points="21.5,20 16.4,17.2 17.6,14.8 13,12.8" stroke="#ffffff" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polyline points="26.5,20 31.6,17.2 30.4,14.8 35,12.8" stroke="#00ffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.38"/>` +
    `<polyline points="26.5,20 31.6,17.2 30.4,14.8 35,12.8" stroke="#ffffff" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polyline points="24,29.5 22.2,33.2 25.8,34.4 24,37.8" stroke="#fde047" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>` +
    `<polyline points="24,29.5 22.2,33.2 25.8,34.4 24,37.8" stroke="#ffffff" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    // 3 micro-turret silhouettes (top-left, top-right, bottom-center)
    `<g stroke="#041520" stroke-width="0.9">` +
      `<rect x="8.6" y="10" width="6.8" height="4.6" rx="1.2" fill="#0e7490"/><path d="M15.4 12.2H17.6M10.2 14.6L9.2 17M13.8 14.6L14.8 17" stroke="#67e8f9" stroke-width="1.1" stroke-linecap="round"/>` +
      `<rect x="32.6" y="10" width="6.8" height="4.6" rx="1.2" fill="#0e7490"/><path d="M32.6 12.2H30.4M34.2 14.6L33.2 17M37.8 14.6L38.8 17" stroke="#67e8f9" stroke-width="1.1" stroke-linecap="round"/>` +
      `<rect x="20.6" y="35.6" width="6.8" height="4.4" rx="1.2" fill="#0e7490"/><path d="M22.2 40L21 42M25.8 40L27 42" stroke="#fde047" stroke-width="1.1" stroke-linecap="round"/>` +
    `</g>` +
    `<circle cx="12" cy="12.3" r="1.2" fill="#ecfeff"/>` +
    `<circle cx="36" cy="12.3" r="1.2" fill="#ecfeff"/>` +
    `<circle cx="24" cy="37.8" r="1.2" fill="#fef08a"/>` +
    // Drop shadow for central EMP capacitor core
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="18.6" y="15.4" width="10.8" height="15.2" rx="2.8" fill="#03060e"/>` +
    `</g>` +
    // Supercharged gold-capped cyan EMP capacitor core
    `<rect x="18.6" y="15.4" width="10.8" height="15.2" rx="2.8" fill="url(#bsk-embedded-r-cap)" stroke="#041520" stroke-width="1.25"/>` +
    `<rect x="18.2" y="15" width="11.6" height="3.4" rx="1.2" fill="url(#bsk-embedded-r-gold)" stroke="#451a03" stroke-width="0.9"/>` +
    `<rect x="18.2" y="27.6" width="11.6" height="3.4" rx="1.2" fill="url(#bsk-embedded-r-gold)" stroke="#451a03" stroke-width="0.9"/>` +
    // Central high-voltage plasma bolt emblem inside capacitor
    `<polygon points="24.8,19.2 21.4,23.6 24,23.6 23.2,27 26.8,22.4 24.2,22.4" fill="#ffffff"/>` +
    `<path d="M20.6 19.6V26.4" stroke="#ecfeff" stroke-width="0.95" stroke-linecap="round" opacity="0.72"/>`
  ),

  // ============================================================================
  // 11. DEV (Patch — Fighter/top)
  // ============================================================================

  // dev.q — Refactor (#b084ff): Glowing violet mechanical keyboard swung through crescent cleave arc + green recycle arrows
  'dev.q': skillCard(
    'dev-q',
    {
      bg0: '#23113e', bg1: '#140b26', bg2: '#080512',
      glow0: '#b084ff', glow1: '#7c3aed',
      rim0: '#f3e8ff', rim1: '#b084ff', rim2: '#34d399',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsk-dev-q-arc" x1="8" y1="24" x2="41" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f3e8ff" stop-opacity="0.94"/><stop offset="55%" stop-color="#b084ff" stop-opacity="0.65"/><stop offset="100%" stop-color="#7c3aed" stop-opacity="0.08"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-dev-q-kbd" x1="12" y1="12" x2="36" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#4c1d95"/><stop offset="52%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#0f0a1f"/>` +
    `</linearGradient>`,
    // Luminous violet crescent cleave arc
    `<path d="M7.5 29.8C13.8 40.2 31.2 42.4 40.4 31.6C35.2 35.6 23.4 37.2 14.2 30.8Z" fill="url(#bsk-dev-q-arc)"/>` +
    `<path d="M8.8 30.8C15.8 39.2 30.6 40.6 39.2 32.4" stroke="#f5d0fe" stroke-width="1.65" stroke-linecap="round"/>` +
    // Drop shadow for swung keyboard
    `<g transform="translate(1.1 1.7) rotate(-22 25 22)" opacity="0.58">` +
      `<rect x="11.5" y="16" width="27" height="12.2" rx="2.4" fill="#03060e"/>` +
    `</g>` +
    // Mechanical keyboard angled mid-swing
    `<g transform="rotate(-22 25 22)">` +
      `<rect x="11.5" y="15.8" width="27" height="12.4" rx="2.4" fill="url(#bsk-dev-q-kbd)" stroke="#d8b4fe" stroke-width="1.25"/>` +
      // Glowing RGB violet keycap rows
      `<rect x="13.6" y="18" width="3.2" height="2.4" rx="0.5" fill="#c084fc"/>` +
      `<rect x="17.8" y="18" width="3.2" height="2.4" rx="0.5" fill="#e9d5ff"/>` +
      `<rect x="22" y="18" width="3.2" height="2.4" rx="0.5" fill="#c084fc"/>` +
      `<rect x="26.2" y="18" width="3.2" height="2.4" rx="0.5" fill="#e9d5ff"/>` +
      `<rect x="30.4" y="18" width="6" height="2.4" rx="0.5" fill="#a855f7"/>` +
      `<rect x="13.6" y="21.4" width="4.4" height="2.4" rx="0.5" fill="#a855f7"/>` +
      `<rect x="19" y="21.4" width="3.2" height="2.4" rx="0.5" fill="#d8b4fe"/>` +
      `<rect x="23.2" y="21.4" width="3.2" height="2.4" rx="0.5" fill="#d8b4fe"/>` +
      `<rect x="27.4" y="21.4" width="3.2" height="2.4" rx="0.5" fill="#c084fc"/>` +
      `<rect x="31.6" y="21.4" width="4.8" height="2.4" rx="0.5" fill="#34d399"/>` +
      `<rect x="16.8" y="24.8" width="14.2" height="2" rx="0.6" fill="#f3e8ff"/>` +
    `</g>` +
    // Floating emerald refactor / recycle twin arrows (heal-on-hit motif)
    `<path d="M9.6 14.8C10.2 10.6 14.4 8.4 18.2 10.2" stroke="#34d399" stroke-width="1.9" stroke-linecap="round"/>` +
    `<polygon points="20,11.6 16.4,11.6 18.2,8.4" fill="#6ee7b7"/>` +
    `<path d="M18.8 15.8C17.8 19.6 13.6 21.2 10.2 19.2" stroke="#6ee7b7" stroke-width="1.9" stroke-linecap="round"/>` +
    `<polygon points="8.6,17.6 12.2,17.8 10.2,20.8" fill="#34d399"/>`
  ),

  // dev.w — git checkout (#39c2ff): Glowing cyan-violet-green tri-color Git branch graph diverging into 3 lanes
  'dev.w': skillCard(
    'dev-w',
    {
      bg0: '#0b223d', bg1: '#081426', bg2: '#050914',
      glow0: '#39c2ff', glow1: '#8b5cf6',
      rim0: '#e0f2fe', rim1: '#39c2ff', rim2: '#7ed957',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-dev-w-main" x1="24" y1="9" x2="24" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/><stop offset="50%" stop-color="#39c2ff"/><stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-dev-w-hot" x1="12" y1="12" x2="24" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f472b6"/><stop offset="55%" stop-color="#b084ff"/><stop offset="100%" stop-color="#39c2ff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-dev-w-feat" x1="36" y1="12" x2="24" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#bbf7d0"/><stop offset="55%" stop-color="#7ed957"/><stop offset="100%" stop-color="#39c2ff"/>` +
    `</linearGradient>`,
    // Subtle IDE code-line backdrop rails
    `<path d="M8 14H40M8 24H40M8 34H40" stroke="#39c2ff" stroke-opacity="0.12" stroke-width="0.8"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M24 36.5V12.5M24 31C24 23.5 13 24 13 15.5M24 31C24 23.5 35 24 35 15.5" stroke="#03060e" stroke-width="3.6" stroke-linecap="round"/>` +
    `</g>` +
    // Left branch rail (hotfix — violet/pink)
    `<path d="M24 33C24 25.2 12.8 25.4 12.8 15.6" stroke="#ff3b8a" stroke-width="4.4" stroke-linecap="round" opacity="0.22"/>` +
    `<path d="M24 33C24 25.2 12.8 25.4 12.8 15.6" stroke="url(#bsk-dev-w-hot)" stroke-width="2.5" stroke-linecap="round"/>` +
    // Right branch rail (feature — emerald)
    `<path d="M24 33C24 25.2 35.2 25.4 35.2 15.6" stroke="#7ed957" stroke-width="4.4" stroke-linecap="round" opacity="0.22"/>` +
    `<path d="M24 33C24 25.2 35.2 25.4 35.2 15.6" stroke="url(#bsk-dev-w-feat)" stroke-width="2.5" stroke-linecap="round"/>` +
    // Center main branch rail (cyan)
    `<path d="M24 36.5V12.2" stroke="#39c2ff" stroke-width="4.8" stroke-linecap="round" opacity="0.26"/>` +
    `<path d="M24 36.5V12.2" stroke="url(#bsk-dev-w-main)" stroke-width="2.7" stroke-linecap="round"/>` +
    // Active checkout halo on center commit node
    `<circle cx="24" cy="11.8" r="6.2" stroke="#39c2ff" stroke-width="1" stroke-dasharray="3 2.5" opacity="0.82"/>` +
    // Root commit node
    `<circle cx="24" cy="36.2" r="4.1" fill="#0c2640" stroke="#e0f2fe" stroke-width="1.65"/>` +
    `<circle cx="24" cy="36.2" r="1.7" fill="#39c2ff"/>` +
    // Left commit node (hotfix)
    `<circle cx="12.8" cy="15.2" r="3.9" fill="#2e1036" stroke="#f472b6" stroke-width="1.6"/>` +
    `<circle cx="12.8" cy="15.2" r="1.5" fill="#fbcfe8"/>` +
    // Center commit node (main)
    `<circle cx="24" cy="11.8" r="4.2" fill="#082f49" stroke="#e0f2fe" stroke-width="1.7"/>` +
    `<circle cx="24" cy="11.8" r="1.8" fill="#ffffff"/>` +
    // Right commit node (feature)
    `<circle cx="35.2" cy="15.2" r="3.9" fill="#0c2b18" stroke="#7ed957" stroke-width="1.6"/>` +
    `<circle cx="35.2" cy="15.2" r="1.5" fill="#dcfce7"/>`
  ),

  // dev.e — git checkout -b (#ff3b8a): Hot-magenta double-dash Git fork arrow splitting across dashed wall + twin chevrons
  'dev.e': skillCard(
    'dev-e',
    {
      bg0: '#360d24', bg1: '#1e0818', bg2: '#0c040b',
      glow0: '#ff3b8a', glow1: '#db2777',
      rim0: '#fbcfe8', rim1: '#ff3b8a', rim2: '#9333ea',
      cx: 25, cy: 24,
    },
    `<linearGradient id="bsk-dev-e-ar" x1="8" y1="24" x2="40" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#9333ea"/><stop offset="48%" stop-color="#ff3b8a"/><stop offset="100%" stop-color="#fff1f2"/>` +
    `</linearGradient>`,
    // Dashed phase-wall barrier down center
    `<path d="M24 7.8V40.2" stroke="#7dd3fc" stroke-width="3.6" stroke-dasharray="4.5 3.2" stroke-linecap="round" opacity="0.28"/>` +
    `<path d="M24 7.8V40.2" stroke="#e0f2fe" stroke-width="1.7" stroke-dasharray="4.5 3.2" stroke-linecap="round"/>` +
    // Twin glowing afterimage chevrons trailing on left
    `<path d="M8.8 18.8L13.8 24L8.8 29.2" stroke="#f472b6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>` +
    `<path d="M13.6 18.8L18.6 24L13.6 29.2" stroke="#ff3b8a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M11 24H23C27 24 28.5 16.5 36.5 16.5M23 24C27 24 28.5 31.5 36.5 31.5" stroke="#03060e" stroke-width="4" stroke-linecap="round"/>` +
    `</g>` +
    // Hot-magenta Git fork arrow splitting cleanly across wall
    `<path d="M10.5 24H22.6C26.8 24 28.4 16.4 36.2 16.4" stroke="#ff3b8a" stroke-width="5.2" stroke-linecap="round" opacity="0.30"/>` +
    `<path d="M22.6 24C26.8 24 28.4 31.6 36.2 31.6" stroke="#ff3b8a" stroke-width="5.2" stroke-linecap="round" opacity="0.30"/>` +
    `<path d="M10.5 24H22.6C26.8 24 28.4 16.4 36.2 16.4" stroke="url(#bsk-dev-e-ar)" stroke-width="2.8" stroke-linecap="round"/>` +
    `<path d="M22.6 24C26.8 24 28.4 31.6 36.2 31.6" stroke="url(#bsk-dev-e-ar)" stroke-width="2.8" stroke-linecap="round"/>` +
    // Twin arrowheads (double-dash / recast)
    `<polygon points="40.6,16.4 34.4,12.4 35.6,16.4 34.4,20.4" fill="#fff1f2" stroke="#831843" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<polygon points="40.6,31.6 34.4,27.6 35.6,31.6 34.4,35.6" fill="#fbcfe8" stroke="#831843" stroke-width="0.9" stroke-linejoin="round"/>` +
    // Origin commit node on left + phase-break starburst on wall
    `<circle cx="11.2" cy="24" r="3.4" fill="#2e0b22" stroke="#fbcfe8" stroke-width="1.45"/>` +
    `<circle cx="11.2" cy="24" r="1.3" fill="#ff3b8a"/>` +
    `<path d="M24 20.6L24.8 23.1L27.3 24L24.8 24.9L24 27.4L23.2 24.9L20.7 24L23.2 23.1Z" fill="#ffffff"/>`
  ),

  // dev.r — Merge Conflict (#ff5e5e, Ult): Crossed crimson & cyan Git conflict markers (<<< / >>>) clashing like cyber swords
  'dev.r': ultCard(
    'dev-r',
    {
      bg0: '#340d17', bg1: '#1a0817', bg2: '#09040d',
      glow0: '#ff5e5e', glow1: '#38bdf8',
      accent0: '#ff5e5e', accent1: '#38bdf8', halo: '#ff5e5e',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsk-dev-r-red" x1="10" y1="10" x2="36" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fff1f2"/><stop offset="35%" stop-color="#ff5e5e"/><stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-dev-r-cyn" x1="38" y1="10" x2="12" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ecfeff"/><stop offset="35%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/>` +
    `</linearGradient>`,
    // Clash shockwave rings + subtle conflict divider bars (===)
    `<circle cx="24" cy="24" r="14.5" stroke="#fde047" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.58"/>` +
    `<path d="M18.2 9.4H29.8M18.2 11.8H29.8M18.2 36.2H29.8M18.2 38.6H29.8" stroke="#fef08a" stroke-opacity="0.55" stroke-width="1.15" stroke-linecap="round"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M11 11L37 37M37 11L11 37" stroke="#03060e" stroke-width="5.6" stroke-linecap="round"/>` +
    `</g>` +
    // Crimson cyber conflict sword (top-left to bottom-right)
    `<path d="M10.4 10.4L15.4 11.4L34.6 30.6L30.6 34.6L11.4 15.4Z" fill="url(#bsk-dev-r-red)" stroke="#450a0a" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M13 13L31.4 31.4" stroke="#ffffff" stroke-width="0.9" opacity="0.8"/>` +
    `<path d="M30.2 35.6L35.6 30.2" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M33.2 33.2L37.4 37.4" stroke="#334155" stroke-width="2.8" stroke-linecap="round"/>` +
    // Cyan cyber conflict sword (top-right to bottom-left)
    `<path d="M37.6 10.4L32.6 11.4L13.4 30.6L17.4 34.6L36.6 15.4Z" fill="url(#bsk-dev-r-cyn)" stroke="#082f49" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M35 13L16.6 31.4" stroke="#ffffff" stroke-width="0.9" opacity="0.8"/>` +
    `<path d="M17.8 35.6L12.4 30.2" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M14.8 33.2L10.6 37.4" stroke="#334155" stroke-width="2.8" stroke-linecap="round"/>` +
    // Iconic Git conflict chevrons (<<< left crimson, >>> right cyan)
    `<path d="M13.5 21.4L10.2 24L13.5 26.6M17.5 21.4L14.2 24L17.5 26.6" stroke="#ff5e5e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M34.5 21.4L37.8 24L34.5 26.6M30.5 21.4L33.8 24L30.5 26.6" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    // White-gold central clash starburst
    `<path d="M24 16.8L25.4 22.1L30.8 24L25.4 25.9L24 31.2L22.6 25.9L17.2 24L22.6 22.1Z" fill="#fde047"/>` +
    `<path d="M24 19.6L24.8 23L28.2 24L24.8 25L24 28.4L23.2 25L19.8 24L23.2 23Z" fill="#ffffff"/>`
  ),

  // ============================================================================
  // 12. APPDEV (Swipe — Marksman/bot)
  // ============================================================================

  // appdev.q — Push Notification (#ff4fa3): Pink-bezel smartphone rocketing forward + crimson-gold notification badge bell
  'appdev.q': skillCard(
    'appdev-q',
    {
      bg0: '#350e28', bg1: '#1d0819', bg2: '#0b040c',
      glow0: '#ff4fa3', glow1: '#f43f5e',
      rim0: '#fbcfe8', rim1: '#ff4fa3', rim2: '#fbbf24',
      cx: 25, cy: 23,
    },
    `<linearGradient id="bsk-appdev-q-body" x1="12" y1="14" x2="31" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fbcfe8"/><stop offset="42%" stop-color="#ff4fa3"/><stop offset="100%" stop-color="#831843"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-appdev-q-scr" x1="14" y1="16" x2="29" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#312e81"/><stop offset="100%" stop-color="#0f0a24"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsk-appdev-q-bdg" cx="31" cy="14" r="8" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff5e5e"/><stop offset="68%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsk-appdev-q-tr" x1="5" y1="36" x2="21" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff4fa3" stop-opacity="0"/><stop offset="100%" stop-color="#fbcfe8"/>` +
    `</linearGradient>`,
    // Rocket velocity streaks bottom-left
    `<path d="M5.8 33.4L14.8 25.4M7.8 38.2L17.4 29.8M12.6 40.4L20.4 33.6" stroke="url(#bsk-appdev-q-tr)" stroke-width="2" stroke-linecap="round"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7) rotate(-18 22 25)" opacity="0.58">` +
      `<rect x="14" y="13" width="16" height="24.5" rx="3.2" fill="#03060e"/>` +
    `</g>` +
    // Sleek pink-bezel smartphone rocketing forward
    `<g transform="rotate(-18 22 25)">` +
      `<rect x="14" y="12.8" width="16.2" height="24.6" rx="3.2" fill="url(#bsk-appdev-q-body)" stroke="#3b0724" stroke-width="1.2"/>` +
      `<rect x="15.8" y="15.4" width="12.6" height="19.2" rx="1.6" fill="url(#bsk-appdev-q-scr)"/>` +
      // Notification popup banner on screen
      `<rect x="17" y="17.8" width="10.2" height="4.4" rx="1.2" fill="#ff4fa3" opacity="0.9"/>` +
      `<path d="M18.4 19.6H25.2M18.4 21.1H23" stroke="#fff1f2" stroke-width="0.9" stroke-linecap="round"/>` +
      `<path d="M17.2 26.2L26.8 18.8" stroke="#ffffff" stroke-opacity="0.22" stroke-width="2.2" stroke-linecap="round"/>` +
      `<path d="M20.2 35.8H24" stroke="#fbcfe8" stroke-width="1.1" stroke-linecap="round"/>` +
    `</g>` +
    // Radiant alert ring arcs around badge
    `<path d="M38.2 9.4C40.4 11.4 41.4 14.4 40.8 17.4M26.2 7.2C28.8 5.6 32.4 5.4 35.2 6.8" stroke="#fde047" stroke-width="1.4" stroke-linecap="round"/>` +
    // Crimson-and-gold notification badge bursting with golden bell
    `<circle cx="32.2" cy="14.8" r="7.4" fill="url(#bsk-appdev-q-bdg)" stroke="#fef08a" stroke-width="1.25"/>` +
    // Golden notification bell inside badge
    `<path d="M32.2 10.6C30.2 10.6 29.2 12 29.2 14.2L28.2 16.4H36.2L35.2 14.2C35.2 12 34.2 10.6 32.2 10.6Z" fill="#fde047" stroke="#78350f" stroke-width="0.85" stroke-linejoin="round"/>` +
    `<circle cx="32.2" cy="17.5" r="1.25" fill="#fffbeb"/>`
  ),

  // appdev.w — Burst Update (#ff2d95): Fan of 3 angled neon-magenta smartphones with glowing download-arrow progress bars
  'appdev.w': skillCard(
    'appdev-w',
    {
      bg0: '#350b26', bg1: '#1c0719', bg2: '#0b030c',
      glow0: '#ff2d95', glow1: '#d946ef',
      rim0: '#f5d0fe', rim1: '#ff2d95', rim2: '#38bdf8',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-appdev-w-fan" x1="24" y1="38" x2="24" y2="7" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff2d95" stop-opacity="0.52"/><stop offset="100%" stop-color="#ff2d95" stop-opacity="0"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-appdev-w-ph" x1="17" y1="12" x2="31" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fbcfe8"/><stop offset="45%" stop-color="#ff2d95"/><stop offset="100%" stop-color="#701a75"/>` +
    `</linearGradient>`,
    // Triple-cone firing fan rays
    `<polygon points="24,41 6.5,11 41.5,11" fill="url(#bsk-appdev-w-fan)"/>` +
    // Drop shadow
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<rect x="17.8" y="13" width="12.4" height="22" rx="2.6" fill="#03060e"/>` +
    `</g>` +
    // Left angled smartphone (-24 deg)
    `<g transform="translate(-8 3) rotate(-24 24 24)">` +
      `<rect x="18.6" y="13.5" width="10.8" height="19.6" rx="2.2" fill="url(#bsk-appdev-w-ph)" stroke="#3b0724" stroke-width="1.05"/>` +
      `<rect x="20" y="15.6" width="8" height="15.4" rx="1.1" fill="#130926"/>` +
      `<path d="M24 18.2V23.4M21.8 21.4L24 23.8L26.2 21.4" stroke="#38bdf8" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<rect x="21.2" y="26.4" width="5.6" height="1.8" rx="0.9" fill="#f472b6"/>` +
    `</g>` +
    // Right angled smartphone (+24 deg)
    `<g transform="translate(8 3) rotate(24 24 24)">` +
      `<rect x="18.6" y="13.5" width="10.8" height="19.6" rx="2.2" fill="url(#bsk-appdev-w-ph)" stroke="#3b0724" stroke-width="1.05"/>` +
      `<rect x="20" y="15.6" width="8" height="15.4" rx="1.1" fill="#130926"/>` +
      `<path d="M24 18.2V23.4M21.8 21.4L24 23.8L26.2 21.4" stroke="#38bdf8" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<rect x="21.2" y="26.4" width="5.6" height="1.8" rx="0.9" fill="#f472b6"/>` +
    `</g>` +
    // Center foreground flagship smartphone (0 deg)
    `<rect x="17.6" y="11.6" width="12.8" height="23.4" rx="2.6" fill="url(#bsk-appdev-w-ph)" stroke="#3b0724" stroke-width="1.2"/>` +
    `<rect x="19.2" y="14" width="9.6" height="18.4" rx="1.2" fill="#0f0724"/>` +
    // Glowing cyan-white download arrow + progress bar on center screen
    `<path d="M24 17V24M21.2 21.6L24 24.4L26.8 21.6" stroke="#ecfeff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<rect x="20.6" y="27.2" width="6.8" height="2.4" rx="1.1" fill="#312e81"/>` +
    `<rect x="20.6" y="27.2" width="5.2" height="2.4" rx="1.1" fill="#38bdf8"/>` +
    `<path d="M21.8 33.6H26.2" stroke="#fbcfe8" stroke-width="1" stroke-linecap="round"/>` +
    // Burst sparks above phones
    `<path d="M24 6.6L24.6 8.3L26.3 8.9L24.6 9.5L24 11.2L23.4 9.5L21.7 8.9L23.4 8.3Z" fill="#fff1f2"/>`
  ),

  // appdev.e — Swipe Left (#ffffff): Crisp silver-white touch-gesture swipe arc flicking left + golden-window reload dial
  'appdev.e': skillCard(
    'appdev-e',
    {
      bg0: '#242a3b', bg1: '#141926', bg2: '#070910',
      glow0: '#e2e8f0', glow1: '#fbbf24',
      rim0: '#ffffff', rim1: '#cbd5e1', rim2: '#f59e0b',
      cx: 25, cy: 24,
    },
    `<linearGradient id="bsk-appdev-e-swp" x1="36" y1="22" x2="8" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8" stop-opacity="0.25"/><stop offset="48%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-appdev-e-gold" x1="20" y1="8" x2="39" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="50%" stop-color="#fde047"/><stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>`,
    // Reload dial titanium track (center-right)
    `<circle cx="27.5" cy="24" r="12.6" stroke="#1e293b" stroke-width="4.4"/>` +
    `<circle cx="27.5" cy="24" r="12.6" stroke="#64748b" stroke-width="2" stroke-dasharray="4 2.6"/>` +
    // Highlighted golden timed-reload sweet-spot window on top-right arc
    `<path d="M27.5 11.4A12.6 12.6 0 0 1 39.2 19.4" stroke="#fbbf24" stroke-width="5.2" stroke-linecap="round" opacity="0.34"/>` +
    `<path d="M27.5 11.4A12.6 12.6 0 0 1 39.2 19.4" stroke="url(#bsk-appdev-e-gold)" stroke-width="3" stroke-linecap="round"/>` +
    // Timing needle tick hitting the golden window
    `<path d="M33.2 11.6L35.4 8.8" stroke="#fffbeb" stroke-width="2" stroke-linecap="round"/>` +
    `<circle cx="33.4" cy="12.4" r="2" fill="#ffffff" stroke="#d97706" stroke-width="0.9"/>` +
    // Drop shadow for left swipe ribbon
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M36 29.5C29.5 23.5 20.5 22.5 12.5 24.5" stroke="#03060e" stroke-width="5.2" stroke-linecap="round"/>` +
      `<polygon points="7.5,25.5 15.8,19.8 14.5,25.2 16.5,30.2" fill="#03060e"/>` +
    `</g>` +
    // Luminous silver-white touch-gesture swipe arc flicking sharply left
    `<path d="M35.8 29.8C29.4 23.4 20.6 22.4 13.2 24.4" stroke="#ffffff" stroke-width="5.4" stroke-linecap="round" opacity="0.22"/>` +
    `<path d="M35.8 29.8C29.4 23.4 20.6 22.4 13.2 24.4" stroke="url(#bsk-appdev-e-swp)" stroke-width="3.4" stroke-linecap="round"/>` +
    `<polygon points="7.4,25.6 15.6,19.6 14.2,24.8 16.6,29.8" fill="#ffffff" stroke="#334155" stroke-width="1" stroke-linejoin="round"/>` +
    // Glowing touch-gesture contact ripple node
    `<circle cx="35.6" cy="29.8" r="4.4" stroke="#e2e8f0" stroke-width="1.15" opacity="0.65"/>` +
    `<circle cx="35.6" cy="29.8" r="2.2" fill="#ffffff" stroke="#64748b" stroke-width="0.75"/>` +
    // Crisp speed motes
    `<path d="M18.2 18.8H23.2M20.6 31.4H26.4" stroke="#fde68a" stroke-width="1.3" stroke-linecap="round" opacity="0.82"/>`
  ),

  // appdev.r — App Store Launch (#ff2d95, Ult): Magenta-gold release rocket blasting out of glossy app-icon launcher + 7-ray phone fan
  'appdev.r': ultCard(
    'appdev-r',
    {
      bg0: '#360a28', bg1: '#1e071a', bg2: '#0b030d',
      glow0: '#ff2d95', glow1: '#fbbf24',
      accent0: '#ff2d95', accent1: '#fde047', halo: '#ff2d95',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsk-appdev-r-tile" x1="14" y1="27" x2="34" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f472b6"/><stop offset="50%" stop-color="#db2777"/><stop offset="100%" stop-color="#701a75"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-appdev-r-rkt" x1="20" y1="8" x2="28" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="#fbcfe8"/><stop offset="100%" stop-color="#ff2d95"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsk-appdev-r-jet" x1="24" y1="26" x2="24" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#fde047"/><stop offset="100%" stop-color="#f97316"/>` +
    `</linearGradient>`,
    // 7-ray fan rays + 7 micro flying phone silhouettes around upper arc
    `<path d="M24 30L8.5 23M24 30L10.5 15.2M24 30L16.5 9.8M24 30V7.5M24 30L31.5 9.8M24 30L37.5 15.2M24 30L39.5 23" stroke="#fde047" stroke-opacity="0.34" stroke-width="1.2" stroke-linecap="round"/>` +
    `<rect x="7.4" y="21.4" width="3.4" height="5.2" rx="0.8" transform="rotate(-65 9 24)" fill="#ff4fa3" stroke="#fff1f2" stroke-width="0.6"/>` +
    `<rect x="9.6" y="13.4" width="3.4" height="5.2" rx="0.8" transform="rotate(-44 11 16)" fill="#ff4fa3" stroke="#fff1f2" stroke-width="0.6"/>` +
    `<rect x="15.2" y="8.4" width="3.4" height="5.2" rx="0.8" transform="rotate(-22 17 11)" fill="#fde047" stroke="#fffbeb" stroke-width="0.6"/>` +
    `<rect x="29.4" y="8.4" width="3.4" height="5.2" rx="0.8" transform="rotate(22 31 11)" fill="#fde047" stroke="#fffbeb" stroke-width="0.6"/>` +
    `<rect x="35" y="13.4" width="3.4" height="5.2" rx="0.8" transform="rotate(44 37 16)" fill="#ff4fa3" stroke="#fff1f2" stroke-width="0.6"/>` +
    `<rect x="37.2" y="21.4" width="3.4" height="5.2" rx="0.8" transform="rotate(65 39 24)" fill="#ff4fa3" stroke="#fff1f2" stroke-width="0.6"/>` +
    // Glossy squircle App Store launcher pad at bottom
    `<rect x="14.2" y="27.8" width="19.6" height="12.2" rx="4.2" fill="url(#bsk-appdev-r-tile)" stroke="#fef08a" stroke-width="1.2"/>` +
    `<path d="M17.2 29.6H30.8" stroke="#ffffff" stroke-opacity="0.45" stroke-width="0.9" stroke-linecap="round"/>` +
    // Molten rocket exhaust blasting out of launcher pad
    `<path d="M20.6 27.6L24 38.6L27.4 27.6Z" fill="url(#bsk-appdev-r-jet)"/>` +
    `<path d="M22.2 27.6L24 34.4L25.8 27.6Z" fill="#ffffff"/>` +
    // Drop shadow for central release rocket
    `<g transform="translate(1.1 1.7)" opacity="0.58">` +
      `<path d="M24 7.5C27.8 11.4 28.8 18.2 27.6 26.8H20.4C19.2 18.2 20.2 11.4 24 7.5Z" fill="#03060e"/>` +
    `</g>` +
    // Rocket side fins
    `<path d="M20.2 21.8L16.4 27.4L20.6 26.4Z" fill="#facc15" stroke="#4a044e" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M27.8 21.8L31.6 27.4L27.4 26.4Z" fill="#facc15" stroke="#4a044e" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Sleek release rocket fuselage (7th center launch projectile)
    `<path d="M24 7.4C27.8 11.2 28.8 18.2 27.5 27.2H20.5C19.2 18.2 20.2 11.2 24 7.4Z" fill="url(#bsk-appdev-r-rkt)" stroke="#4a044e" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M21.4 13.4H26.6" stroke="#ff2d95" stroke-width="1.25"/>` +
    `<circle cx="24" cy="18.6" r="2.3" fill="#0ea5e9" stroke="#fef08a" stroke-width="1"/>` +
    `<circle cx="23.4" cy="18" r="0.7" fill="#ffffff"/>`
  ),
};

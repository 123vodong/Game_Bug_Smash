// src/three/hud/skill-icons-stances.js - Painted full-color MOBA stance-variant skill emblems (18 overrides across cleaner, dev, ledger, arch, cloudy).
// ViewBox 0 0 48 48, unique bsks-<champ>-<slot>-<stance>-* defs IDs, metallic frames (ornate gold ultimates for R), zero emojis, zero SVG filters.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

function stanceSkillCard(key, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, rim0, rim1, rim2, cx = 24, cy = 24 } = palette;
  return (
    `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bsks-${key}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="52%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsks-${key}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.54"/>` +
    `<stop offset="55%" stop-color="${glow1}" stop-opacity="0.22"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsks-${key}-rim" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${rim0}"/>` +
    `<stop offset="50%" stop-color="${rim1}"/>` +
    `<stop offset="100%" stop-color="${rim2}"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-${key}-bevel" x1="3" y1="3" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.30"/>` +
    `<stop offset="46%" stop-color="#ffffff" stop-opacity="0.06"/>` +
    `<stop offset="100%" stop-color="#000000" stop-opacity="0.28"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsks-${key}-bg)" stroke="url(#bsks-${key}-rim)" stroke-width="1.5"/>` +
    `<rect x="2.4" y="2.4" width="43.2" height="43.2" rx="7.2" fill="url(#bsks-${key}-glow)"/>` +
    `<rect x="3" y="3" width="42" height="42" rx="6.5" stroke="url(#bsks-${key}-bevel)" stroke-width="0.9"/>` +
    `<path d="M5.5 9V6.5C5.5 5.95 5.95 5.5 6.5 5.5H9M39 5.5H41.5C42.05 5.5 42.5 5.95 42.5 6.5V9M42.5 39V41.5C42.5 42.05 42.05 42.5 41.5 42.5H39M9 42.5H6.5C5.95 42.5 5.5 42.05 5.5 41.5V39" stroke="${rim0}" stroke-opacity="0.36" stroke-width="0.9" stroke-linecap="round"/>` +
    body +
    `</svg>`
  );
}

function stanceUltCard(key, palette, extraDefs, body) {
  const { bg0, bg1, bg2, glow0, glow1, halo, accent, accent2, cx = 24, cy = 24 } = palette;
  const pip = (x, y) =>
    `<polygon points="${x},${y - 3.1} ${x + 3.1},${y} ${x},${y + 3.1} ${x - 3.1},${y}" fill="${halo}" fill-opacity="0.38"/>` +
    `<polygon points="${x},${y - 2.1} ${x + 2.1},${y} ${x},${y + 2.1} ${x - 2.1},${y}" fill="url(#bsks-${key}-pip)" stroke="#fef9c3" stroke-width="0.55"/>` +
    `<circle cx="${x}" cy="${y}" r="0.7" fill="#ffffff"/>`;

  return (
    `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bsks-${key}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="52%" stop-color="${bg1}"/>` +
    `<stop offset="100%" stop-color="${bg2}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bsks-${key}-glow" cx="${cx}" cy="${cy}" r="22" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.60"/>` +
    `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.25"/>` +
    `<stop offset="100%" stop-color="${bg2}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsks-${key}-rim" x1="1.5" y1="1.5" x2="46.5" y2="46.5" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${accent}"/>` +
    `<stop offset="26%" stop-color="#fef08a"/>` +
    `<stop offset="52%" stop-color="#fbbf24"/>` +
    `<stop offset="76%" stop-color="${accent2}"/>` +
    `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-${key}-bevel" x1="45" y1="3" x2="3" y2="45" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="#fef08a" stop-opacity="0.72"/>` +
    `<stop offset="50%" stop-color="${accent}" stop-opacity="0.46"/>` +
    `<stop offset="100%" stop-color="#fbbf24" stop-opacity="0.68"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-${key}-pip" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="#fef08a"/>` +
    `<stop offset="55%" stop-color="#fbbf24"/>` +
    `<stop offset="100%" stop-color="${accent}"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="0.8" y="0.8" width="46.4" height="46.4" rx="8.6" stroke="${halo}" stroke-opacity="0.30" stroke-width="1"/>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bsks-${key}-bg)" stroke="url(#bsks-${key}-rim)" stroke-width="1.75"/>` +
    `<rect x="2.6" y="2.6" width="42.8" height="42.8" rx="7" fill="url(#bsks-${key}-glow)"/>` +
    `<rect x="3.5" y="3.5" width="41" height="41" rx="6" stroke="url(#bsks-${key}-bevel)" stroke-width="0.95"/>` +
    body +
    pip(6.5, 6.5) +
    pip(41.5, 6.5) +
    pip(6.5, 41.5) +
    pip(41.5, 41.5) +
    `</svg>`
  );
}

export const SKILL_STANCE_ICONS = {
  // =========================================================================
  // 1. CLEANER / MOP — Bucket Stance (3 overrides: Q, E, R)
  // =========================================================================

  // cleaner.q.bucket - Bucket Toss (#7ec8ff): Tilted galvanized-blue janitorial mop bucket arcing overhead spilling foaming aqua water jets and slow ripples
  'cleaner.q.bucket': stanceSkillCard(
    'cleaner-q-bucket',
    {
      bg0: '#0b2a4a', bg1: '#07172d', bg2: '#040914',
      glow0: '#7ec8ff', glow1: '#38bdf8',
      rim0: '#e0f2fe', rim1: '#7ec8ff', rim2: '#0284c7',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsks-cleaner-q-bucket-pail" x1="12" y1="11" x2="32" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/>` +
      `<stop offset="35%" stop-color="#7dd3fc"/>` +
      `<stop offset="78%" stop-color="#0284c7"/>` +
      `<stop offset="100%" stop-color="#0c4a6e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-cleaner-q-bucket-splash" x1="20" y1="22" x2="39" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="38%" stop-color="#67e8f9"/>` +
      `<stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>`,
    // Concentric slow ripples on office floor
    `<ellipse cx="29" cy="36.5" rx="13.5" ry="4.4" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="1.3" stroke-dasharray="3.2 2"/>` +
    `<ellipse cx="29" cy="36.5" rx="8.2" ry="2.6" fill="#0ea5e9" fill-opacity="0.28" stroke="#bae6fd" stroke-width="1"/>` +
    // Drop shadow
    `<g transform="translate(1.2 1.8)" opacity="0.52">` +
      `<path d="M12 17L24 9.5L32.5 20.5L22.5 29L12 17Z" fill="#020612"/>` +
    `</g>` +
    // Sweeping motion throw arc behind bucket
    `<path d="M8.5 29.5C7.5 19.5 12.5 11.5 21 9" stroke="#7ec8ff" stroke-opacity="0.52" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="3 2.2"/>` +
    // Splashing aqua water jet pouring down toward splash ring
    `<path d="M25.5 21C31 21.5 36.5 25.5 38 33.5C33.2 31.8 30.8 34.8 27.5 35.8C26.2 30.2 24.4 27 21.8 25.2L25.5 21Z" fill="url(#bsks-cleaner-q-bucket-splash)" stroke="#082f49" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M27.4 23.2C31.2 24.5 33.6 27.5 34.8 31.4" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round" opacity="0.9"/>` +
    // Tilted galvanized mop bucket body
    `<path d="M10.8 18.2L22.2 10.2L31.4 20.6L21.6 29.4L10.8 18.2Z" fill="url(#bsks-cleaner-q-bucket-pail)" stroke="#07192f" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Bucket open rim ellipse & metallic wire handle
    `<ellipse cx="26.5" cy="25" rx="6.8" ry="2.7" transform="rotate(-42 26.5 25)" fill="#0c4a6e" stroke="#e0f2fe" stroke-width="1.2"/>` +
    `<path d="M13.2 14.8C13.6 9.8 18.4 7.4 23.4 10.4" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M14.2 19.2L22.4 13.4" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.35" stroke-linecap="round"/>` +
    // Flying soapy droplets
    `<circle cx="38.2" cy="23.4" r="1.9" fill="#e0f2fe" stroke="#0284c7" stroke-width="0.7"/>` +
    `<circle cx="35.6" cy="17.8" r="1.3" fill="#67e8f9"/>` +
    `<circle cx="17.5" cy="34.5" r="1.5" fill="#bae6fd"/>`
  ),

  // cleaner.e.bucket - Soap Bubble (#7ec8ff): Oversized iridescent cyan-lavender detergent bubble gleaming with curved specular highlights and micro-suds
  'cleaner.e.bucket': stanceSkillCard(
    'cleaner-e-bucket',
    {
      bg0: '#10294c', bg1: '#09152b', bg2: '#050814',
      glow0: '#7ec8ff', glow1: '#c084fc',
      rim0: '#e0f2fe', rim1: '#7ec8ff', rim2: '#a855f7',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsks-cleaner-e-bucket-orb" cx="35%" cy="30%" r="68%">` +
      `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/>` +
      `<stop offset="28%" stop-color="#bae6fd" stop-opacity="0.48"/>` +
      `<stop offset="68%" stop-color="#38bdf8" stop-opacity="0.28"/>` +
      `<stop offset="88%" stop-color="#c084fc" stop-opacity="0.58"/>` +
      `<stop offset="100%" stop-color="#67e8f9" stop-opacity="0.88"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsks-cleaner-e-bucket-rim2" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="38%" stop-color="#67e8f9"/>` +
      `<stop offset="72%" stop-color="#e879f9"/>` +
      `<stop offset="100%" stop-color="#38bdf8"/>` +
    `</linearGradient>`,
    // Pop burst timing ring
    `<circle cx="24" cy="24" r="17.5" stroke="#7ec8ff" stroke-opacity="0.32" stroke-width="1.1" stroke-dasharray="3 2.6"/>` +
    // Drop shadow
    `<circle cx="25.2" cy="26" r="13.5" fill="#03060f" opacity="0.50"/>` +
    // Main giant iridescent soap bubble
    `<circle cx="24" cy="24" r="13.5" fill="url(#bsks-cleaner-e-bucket-orb)" stroke="url(#bsks-cleaner-e-bucket-rim2)" stroke-width="1.75"/>` +
    // Curved glossy specular crescent + secondary violet bounce highlight
    `<path d="M15.8 18.4C17.4 14.8 21 13.2 24.8 13.8" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.95"/>` +
    `<circle cx="14.6" cy="22.4" r="1.4" fill="#ffffff" opacity="0.9"/>` +
    `<path d="M29.8 32.8C32.4 31.4 34 28.8 34.4 25.8" stroke="#f0abfc" stroke-width="1.7" stroke-linecap="round" opacity="0.85"/>` +
    // Subtle bug-trapping slow icon shimmer inside bubble
    `<circle cx="24" cy="24" r="6.5" stroke="#e0f2fe" stroke-opacity="0.35" stroke-width="1" stroke-dasharray="2.2 2.2"/>` +
    // Orbiting micro-suds & sparkle pops
    `<circle cx="10.2" cy="13.2" r="3.2" fill="url(#bsks-cleaner-e-bucket-orb)" stroke="#bae6fd" stroke-width="0.95"/>` +
    `<circle cx="9.2" cy="12" r="0.8" fill="#ffffff"/>` +
    `<circle cx="38.2" cy="14.2" r="2.5" fill="url(#bsks-cleaner-e-bucket-orb)" stroke="#f0abfc" stroke-width="0.85"/>` +
    `<circle cx="37.4" cy="35.6" r="3.4" fill="url(#bsks-cleaner-e-bucket-orb)" stroke="#67e8f9" stroke-width="0.95"/>` +
    `<circle cx="36.2" cy="34.4" r="0.9" fill="#ffffff"/>` +
    `<path d="M11 35.5L12.2 38.2L14.9 39.4L12.2 40.6L11 43.3L9.8 40.6L7.1 39.4L9.8 38.2Z" fill="#e0f2fe"/>`
  ),

  // cleaner.r.bucket - Flood (#00e5ff, Ult): Towering hyper-cyan tidal office floodwave cresting over submerged cubicle tiles with vortex foam
  'cleaner.r.bucket': stanceUltCard(
    'cleaner-r-bucket',
    {
      bg0: '#06324d', bg1: '#051a2e', bg2: '#030a16',
      glow0: '#00e5ff', glow1: '#38bdf8',
      halo: '#00e5ff', accent: '#00e5ff', accent2: '#38bdf8',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsks-cleaner-r-bucket-wave" x1="8" y1="12" x2="40" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/>` +
      `<stop offset="28%" stop-color="#22d3ee"/>` +
      `<stop offset="68%" stop-color="#0284c7"/>` +
      `<stop offset="100%" stop-color="#082f49"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-cleaner-r-bucket-foam" x1="10" y1="10" x2="36" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="55%" stop-color="#a5f3fc"/>` +
      `<stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Submerged office cubicle floor tiles in background
    `<path d="M8 35H40M13 30L9 40M24 30V40M35 30L39 40" stroke="#38bdf8" stroke-opacity="0.28" stroke-width="0.9"/>` +
    // Drop shadow
    `<path d="M9.5 37.5C9.5 23 17 12.5 29 13.5C35.5 14 38.8 18.5 37.5 23.5C33.5 20.8 29.2 21.8 28.2 25.5C32.5 26 36.8 28.5 39.5 37.5H9.5Z" transform="translate(1.2 1.6)" fill="#020814" opacity="0.56"/>` +
    // Towering curling tidal wave body
    `<path d="M8.5 37C8.5 21.8 16.5 11.4 28.8 12.4C35.4 13 38.8 17.6 37.2 22.8C33.2 19.6 28.2 20.8 26.8 25.2C31.8 25.4 36.5 28.4 39.5 37H8.5Z" fill="url(#bsks-cleaner-r-bucket-wave)" stroke="#062238" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Scalding vortex swirl inside wave trough
    `<path d="M13.5 33.8C14.8 25.2 20 18.4 27.6 17.6M16.5 35C18.5 29 22.8 25.5 28.2 26" stroke="#a5f3fc" stroke-opacity="0.72" stroke-width="1.35" stroke-linecap="round"/>` +
    // Cresting foam cap + golden-white surf sparks
    `<path d="M19.8 14.5C24.8 11.2 32.6 11.2 36.8 15.8C38.4 17.6 38.5 20.6 36.8 22.4C34.8 19.2 31.2 18.2 28 19.4C30 16.6 26.8 14.6 22.2 16.2L19.8 14.5Z" fill="url(#bsks-cleaner-r-bucket-foam)" stroke="#0c4a6e" stroke-width="0.9" stroke-linejoin="round"/>` +
    `<path d="M10 36.6C14 34.4 18.5 37.8 23.5 35.6C28.5 33.4 33.2 37.4 38.5 35.6" stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round"/>` +
    // Spray droplets
    `<circle cx="14.5" cy="14" r="1.4" fill="#ffffff"/>` +
    `<circle cx="38.5" cy="25.5" r="1.6" fill="#67e8f9"/>` +
    `<circle cx="33.5" cy="10.2" r="1.2" fill="#fef08a"/>`
  ),

  // =========================================================================
  // 2. DEV / PATCH — Hotfix & Feature Stances (6 overrides: Q, E, R x 2)
  // =========================================================================

  // dev.q.hotfix - Hotfix (#ff3b8a): Blazing hot-magenta emergency patch blade carving a lightning-fast diagonal git-diff slash streak
  'dev.q.hotfix': stanceSkillCard(
    'dev-q-hotfix',
    {
      bg0: '#3f0c27', bg1: '#210717', bg2: '#0f030b',
      glow0: '#ff3b8a', glow1: '#fb7185',
      rim0: '#fbcfe8', rim1: '#ff3b8a', rim2: '#be123c',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsks-dev-q-hotfix-slash" x1="8" y1="38" x2="40" y2="9" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#be123c" stop-opacity="0.25"/>` +
      `<stop offset="42%" stop-color="#ff3b8a"/>` +
      `<stop offset="82%" stop-color="#ffe4e6"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-dev-q-hotfix-blade" x1="16" y1="31" x2="38" y2="10" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f43f5e"/>` +
      `<stop offset="48%" stop-color="#fda4af"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Faint git-diff +/- code lines sliced cleanly diagonally
    `<path d="M9 14H18M9 18H15M31 31H39M28 35H39" stroke="#fb7185" stroke-opacity="0.30" stroke-width="1.3" stroke-linecap="round"/>` +
    // Drop shadow
    `<path d="M8.5 36.5C15 32.5 23 26 39 10.5C32.5 24 23 32.5 11.5 39.5L8.5 36.5Z" transform="translate(1.2 1.8)" fill="#060108" opacity="0.58"/>` +
    // Sweeping blazing dash-slash arc
    `<path d="M7.5 35.5C14.5 30.8 23.5 23.2 38.5 9.5C33.2 21.8 24.4 31.8 11.8 39.2L7.5 35.5Z" fill="url(#bsks-dev-q-hotfix-slash)" stroke="#4c0519" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Razor white-hot blade edge + secondary speed streaks
    `<path d="M12.5 34.8L36.8 11.4" stroke="url(#bsks-dev-q-hotfix-blade)" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M9.5 26.8L22.5 14.5M23.5 34.5L36.5 22.2" stroke="#fda4af" stroke-opacity="0.72" stroke-width="1.25" stroke-linecap="round"/>` +
    // Emergency patch cross-spark at tip
    `<path d="M36 9.5L37.4 13L40.8 14.4L37.4 15.8L36 19.2L34.6 15.8L31.2 14.4L34.6 13Z" fill="#ffffff" stroke="#ff3b8a" stroke-width="0.7"/>` +
    // Crisp crimson dash embers
    `<circle cx="16.5" cy="19.5" r="1.5" fill="#fbcfe8"/>` +
    `<circle cx="31.5" cy="27.5" r="1.4" fill="#ff3b8a"/>` +
    `<circle cx="24" cy="36.5" r="1.2" fill="#fef08a"/>`
  ),

  // dev.q.feature - Feature Creep (#7ed957): Spreading neon-emerald +feature git-branch tendrils radiating pulsing green aura rings
  'dev.q.feature': stanceSkillCard(
    'dev-q-feature',
    {
      bg0: '#0d361d', bg1: '#071d11', bg2: '#030c07',
      glow0: '#7ed957', glow1: '#22c55e',
      rim0: '#dcfce7', rim1: '#7ed957', rim2: '#15803d',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsks-dev-q-feature-aura" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="#bbf7d0" stop-opacity="0.72"/>` +
      `<stop offset="55%" stop-color="#4ade80" stop-opacity="0.28"/>` +
      `<stop offset="100%" stop-color="#15803d" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsks-dev-q-feature-node" x1="18" y1="18" x2="30" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="45%" stop-color="#86efac"/>` +
      `<stop offset="100%" stop-color="#16a34a"/>` +
    `</linearGradient>`,
    // Expanding toxic-emerald burning aura rings
    `<circle cx="24" cy="24" r="17" fill="url(#bsks-dev-q-feature-aura)"/>` +
    `<circle cx="24" cy="24" r="16.2" stroke="#7ed957" stroke-opacity="0.55" stroke-width="1.3" stroke-dasharray="4 2.4"/>` +
    `<circle cx="24" cy="24" r="11.2" stroke="#4ade80" stroke-opacity="0.75" stroke-width="1.4"/>` +
    // Drop shadow
    `<circle cx="25" cy="25.5" r="6.2" fill="#020a05" opacity="0.56"/>` +
    // Branching +feature git tendrils sprouting outward
    `<path d="M24 24L13 13M24 24L35 13M24 24L35.5 34.5M24 24L12.5 34.5" stroke="#052e16" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M24 24L13 13M24 24L35 13M24 24L35.5 34.5M24 24L12.5 34.5" stroke="#86efac" stroke-width="1.6" stroke-linecap="round"/>` +
    // Satellite feature nodes
    `<circle cx="12.5" cy="12.5" r="3" fill="#4ade80" stroke="#052e16" stroke-width="1"/>` +
    `<circle cx="35.5" cy="12.5" r="3" fill="#86efac" stroke="#052e16" stroke-width="1"/>` +
    `<circle cx="35.5" cy="35" r="2.8" fill="#4ade80" stroke="#052e16" stroke-width="1"/>` +
    `<circle cx="12.5" cy="35" r="2.8" fill="#86efac" stroke="#052e16" stroke-width="1"/>` +
    // Glowing central +feature core
    `<circle cx="24" cy="24" r="6.6" fill="url(#bsks-dev-q-feature-node)" stroke="#052e16" stroke-width="1.3"/>` +
    `<path d="M24 20.6V27.4M20.6 24H27.4" stroke="#052e16" stroke-width="2.1" stroke-linecap="round"/>` +
    `<circle cx="24" cy="9" r="1.2" fill="#dcfce7"/>` +
    `<circle cx="39" cy="24" r="1.2" fill="#dcfce7"/>`
  ),

  // dev.e.hotfix - Cherry-pick (#ff3b8a): Faceted neon-crimson cyber git-commit cherry gem warping across a magenta blink-streak portal line
  'dev.e.hotfix': stanceSkillCard(
    'dev-e-hotfix',
    {
      bg0: '#3c0b29', bg1: '#200718', bg2: '#0d030b',
      glow0: '#ff3b8a', glow1: '#ec4899',
      rim0: '#fbcfe8', rim1: '#ff3b8a', rim2: '#9d174d',
      cx: 26, cy: 25,
    },
    `<radialGradient id="bsks-dev-e-hotfix-gem" cx="35%" cy="30%" r="68%">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="30%" stop-color="#f9a8d4"/>` +
      `<stop offset="72%" stop-color="#ff3b8a"/>` +
      `<stop offset="100%" stop-color="#881337"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsks-dev-e-hotfix-warp" x1="8" y1="36" x2="35" y2="17" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff3b8a" stop-opacity="0.1"/>` +
      `<stop offset="55%" stop-color="#f472b6" stop-opacity="0.85"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>`,
    // Ghost origin ring at bottom-left + warp streak
    `<circle cx="11.5" cy="35.5" r="4.5" stroke="#ff3b8a" stroke-opacity="0.48" stroke-width="1.3" stroke-dasharray="2.4 2"/>` +
    `<path d="M12 35L30.5 23.5" stroke="url(#bsks-dev-e-hotfix-warp)" stroke-width="5.2" stroke-linecap="round"/>` +
    `<path d="M11.5 35.5L31 23" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.9"/>` +
    // Drop shadow under cherry commit pair
    `<g transform="translate(1.2 1.7)" opacity="0.54">` +
      `<circle cx="29.5" cy="27.5" r="7.2" fill="#060108"/>` +
      `<circle cx="19.5" cy="24.5" r="5" fill="#060108"/>` +
    `</g>` +
    // Git branch stems arcing from top commit leaf
    `<path d="M29.2 21C29.4 14.5 25.5 10.5 21 9.5C22.4 14 21.2 17.8 19.6 20.5" stroke="#4ade80" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M21 9.5C25.2 7.5 29.8 8.8 31.6 12.2C27.6 13.4 23.8 12.2 21 9.5Z" fill="#4ade80" stroke="#052e16" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Secondary ghosted cherry node
    `<circle cx="19.4" cy="24.2" r="5" fill="#881337" stroke="#f9a8d4" stroke-width="1.1" opacity="0.72"/>` +
    // Primary glowing cyber cherry commit gem
    `<circle cx="29.6" cy="27.6" r="7.4" fill="url(#bsks-dev-e-hotfix-gem)" stroke="#4c0519" stroke-width="1.25"/>` +
    `<polygon points="29.6,22.8 33.4,27.6 29.6,32.4 25.8,27.6" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.95"/>` +
    `<path d="M25.6 25.2C26.4 23.4 28.1 22.4 30 22.6" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>` +
    // Instant blink star sparks
    `<path d="M38.2 14L39.1 16.4L41.5 17.3L39.1 18.2L38.2 20.6L37.3 18.2L34.9 17.3L37.3 16.4Z" fill="#ffffff"/>` +
    `<circle cx="15" cy="14" r="1.3" fill="#f9a8d4"/>`
  ),

  // dev.e.feature - Scope Creep (#7ed957): Coiling lime-emerald backlog ribbons and inward pull chevrons dragging into an expanding sprint vortex
  'dev.e.feature': stanceSkillCard(
    'dev-e-feature',
    {
      bg0: '#10371d', bg1: '#071d10', bg2: '#030c06',
      glow0: '#7ed957', glow1: '#10b981',
      rim0: '#d9f99d', rim1: '#7ed957', rim2: '#15803d',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsks-dev-e-feature-core" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="35%" stop-color="#bef264"/>` +
      `<stop offset="72%" stop-color="#22c55e"/>` +
      `<stop offset="100%" stop-color="#052e16"/>` +
    `</radialGradient>` +
    `<linearGradient id="bsks-dev-e-feature-swirl" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d9f99d"/>` +
      `<stop offset="50%" stop-color="#4ade80"/>` +
      `<stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>`,
    // Outer gravity ring
    `<circle cx="24" cy="24" r="16.5" stroke="#4ade80" stroke-opacity="0.38" stroke-width="1.2" stroke-dasharray="3.2 2.4"/>` +
    // Drop shadow
    `<circle cx="25" cy="25.5" r="7.2" fill="#020a05" opacity="0.55"/>` +
    // Four spiraling suction ribbons curling inward
    `<path d="M11 12.5C17 9 26 11 26.5 18.5M37 11.5C40 17.5 37.5 26 29.5 26.5M36.5 36.5C30.5 39.8 22 37.2 21.5 29.5M11.5 36.5C8.5 30.5 11 22 18.5 21.5" stroke="#052e16" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M11 12.5C17 9 26 11 26.5 18.5M37 11.5C40 17.5 37.5 26 29.5 26.5M36.5 36.5C30.5 39.8 22 37.2 21.5 29.5M11.5 36.5C8.5 30.5 11 22 18.5 21.5" stroke="url(#bsks-dev-e-feature-swirl)" stroke-width="1.95" stroke-linecap="round"/>` +
    // Inward pull chevron tips
    `<path d="M10.5 10.2L15.2 14.8M15.2 10.8V14.8H11.2M37.5 37.8L32.8 33.2M32.8 37.2V33.2H36.8" stroke="#fef08a" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Swirling central sprint-backlog core
    `<circle cx="24" cy="24" r="6.8" fill="url(#bsks-dev-e-feature-core)" stroke="#052e16" stroke-width="1.25"/>` +
    `<rect x="21.4" y="21.4" width="5.2" height="5.2" rx="1" fill="#052e16" fill-opacity="0.72" stroke="#dcfce7" stroke-width="0.8"/>` +
    `<circle cx="24" cy="24" r="1.2" fill="#ffffff"/>`
  ),

  // dev.r.hotfix - Force Push (#ff1744, Ult): Massive scarlet-gold --force hydraulic terminal ram shattering a protected main lock
  'dev.r.hotfix': stanceUltCard(
    'dev-r-hotfix',
    {
      bg0: '#450814', bg1: '#24050c', bg2: '#100206',
      glow0: '#ff1744', glow1: '#f43f5e',
      halo: '#ff1744', accent: '#ff1744', accent2: '#fb7185',
      cx: 24, cy: 24,
    },
    `<linearGradient id="bsks-dev-r-hotfix-ram" x1="8" y1="24" x2="36" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#881337"/>` +
      `<stop offset="45%" stop-color="#ff1744"/>` +
      `<stop offset="82%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-dev-r-hotfix-lock" x1="28" y1="16" x2="40" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde047"/>` +
      `<stop offset="60%" stop-color="#f59e0b"/>` +
      `<stop offset="100%" stop-color="#9a3412"/>` +
    `</linearGradient>`,
    // Shockwave impact lines behind shattered branch lock
    `<path d="M31 11L36 16M33 37L38 32M29 9V14M29 34V39" stroke="#ff5252" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/>` +
    // Drop shadow
    `<polygon points="8,19 23,19 23,13 35,24 23,35 23,29 8,29" transform="translate(1.2 1.8)" fill="#080103" opacity="0.6"/>` +
    // Shattered protected-main padlock halves bursting right
    `<path d="M32.5 16.5C35.8 16.5 38 18.4 38 21.5V23.2H34.5V21.5C34.5 20 33.6 19.2 32.5 19.2V16.5Z" fill="#fde047" stroke="#451a03" stroke-width="0.9"/>` +
    `<polygon points="32,23 39.5,23 38.5,32.5 33.2,31.2 35,27.2" fill="url(#bsks-dev-r-hotfix-lock)" stroke="#451a03" stroke-width="1.05" stroke-linejoin="round"/>` +
    // Massive crimson-gold --force piston arrow slamming through
    `<polygon points="8.5,19.4 21.5,19.4 21.5,13.6 34.8,24 21.5,34.4 21.5,28.6 8.5,28.6" fill="url(#bsks-dev-r-hotfix-ram)" stroke="#3b0410" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<path d="M11 22.6H26.5M23.2 17.4L31.4 24L23.2 30.6" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Crisp "-f" / execute impact fracture sparks
    `<polygon points="34.5,18.2 38.6,14.8 36.2,19.8" fill="#ffffff"/>` +
    `<polygon points="35.2,29.6 39.8,33.2 34.4,32.2" fill="#fef08a"/>` +
    `<circle cx="12.5" cy="14" r="1.4" fill="#fb7185"/>` +
    `<circle cx="14.5" cy="34.5" r="1.3" fill="#fde047"/>`
  ),

  // dev.r.feature - Release (#7ed957, Ult): Radiant emerald-and-gold v1.0 deployment crate erupting skyward with allied heal/shield rings
  'dev.r.feature': stanceUltCard(
    'dev-r-feature',
    {
      bg0: '#0b3820', bg1: '#061f13', bg2: '#030d08',
      glow0: '#7ed957', glow1: '#fbbf24',
      halo: '#7ed957', accent: '#7ed957', accent2: '#4ade80',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsks-dev-r-feature-box" x1="14" y1="18" x2="34" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#dcfce7"/>` +
      `<stop offset="42%" stop-color="#4ade80"/>` +
      `<stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-dev-r-feature-beam" x1="24" y1="9" x2="24" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="48%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#4ade80"/>` +
    `</linearGradient>`,
    // Allied shield halo ring around crate
    `<circle cx="24" cy="25" r="15.8" stroke="#7ed957" stroke-opacity="0.46" stroke-width="1.5" stroke-dasharray="5 2.5"/>` +
    // Drop shadow
    `<polygon points="24,18 35,23.5 35,34.5 24,40 13,34.5 13,23.5" transform="translate(1.2 1.6)" fill="#020904" opacity="0.56"/>` +
    // Radiant upward launch beam & buff chevron
    `<path d="M18.5 16.5L24 10.5L29.5 16.5M20.5 20L24 16L27.5 20" stroke="url(#bsks-dev-r-feature-beam)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Isometric v1.0 release deploy crate
    `<polygon points="24,19.5 34.6,24.6 24,29.6 13.4,24.6" fill="#fef08a" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="13.4,24.6 24,29.6 24,38.8 13.4,33.6" fill="url(#bsks-dev-r-feature-box)" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<polygon points="34.6,24.6 24,29.6 24,38.8 34.6,33.6" fill="#166534" stroke="#052e16" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Crisp heal cross emblem on left face + gold tape stripe
    `<path d="M18.6 29.2V34.2M16.2 31.7H21" stroke="#ffffff" stroke-width="1.65" stroke-linecap="round"/>` +
    `<path d="M27.4 31.4L31.4 29.5M27.4 34.2L31.4 32.3" stroke="#fef08a" stroke-width="1.3" stroke-linecap="round"/>` +
    // Sparkling team-buff motes
    `<circle cx="13.5" cy="14.5" r="1.5" fill="#fef08a"/>` +
    `<circle cx="34.5" cy="14.5" r="1.5" fill="#bbf7d0"/>` +
    `<circle cx="24" cy="8.8" r="1.3" fill="#ffffff"/>`
  ),

  // =========================================================================
  // 3. LEDGER — Overdraft Stance (3 overrides: Q, W, R)
  // =========================================================================

  // ledger.q.overdraft - Write-Off (#ff5a3c): Blazing vermilion VOID accounting stamp hurtling along sharp red-ink dash trails
  'ledger.q.overdraft': stanceSkillCard(
    'ledger-q-overdraft',
    {
      bg0: '#42130b', bg1: '#230906', bg2: '#100403',
      glow0: '#ff5a3c', glow1: '#f97316',
      rim0: '#fed7aa', rim1: '#ff5a3c', rim2: '#b91c1c',
      cx: 25, cy: 24,
    },
    `<linearGradient id="bsks-ledger-q-overdraft-stamp" x1="14" y1="13" x2="38" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="32%" stop-color="#ff5a3c"/>` +
      `<stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-ledger-q-overdraft-trail" x1="7" y1="24" x2="32" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff5a3c" stop-opacity="0.08"/>` +
      `<stop offset="100%" stop-color="#ff5a3c" stop-opacity="0.88"/>` +
    `</linearGradient>`,
    // Torn ledger spreadsheet grid lines behind
    `<path d="M8 14H40M8 24H40M8 34H40M19 10V38" stroke="#fca5a5" stroke-opacity="0.22" stroke-width="0.85"/>` +
    // Blazing red-ink dash speed streaks
    `<path d="M7.5 18.5H27M6.5 24H30M8.5 29.5H27" stroke="url(#bsks-ledger-q-overdraft-trail)" stroke-width="3.2" stroke-linecap="round"/>` +
    // Drop shadow
    `<rect x="17.5" y="15.5" width="21" height="17" rx="3" transform="rotate(-12 28 24) translate(1.2 1.8)" fill="#090201" opacity="0.58"/>` +
    // Tilted heavy red VOID accounting stamp plate hurtling forward
    `<g transform="rotate(-12 28 24)">` +
      `<rect x="17" y="15.2" width="21.5" height="17.6" rx="2.8" fill="url(#bsks-ledger-q-overdraft-stamp)" stroke="#450a0a" stroke-width="1.35"/>` +
      `<rect x="19" y="17.2" width="17.5" height="13.6" rx="1.6" fill="#2a0705" fill-opacity="0.72" stroke="#fef08a" stroke-width="1.05"/>` +
      // Bold geometric X / VOID strike marks
      `<path d="M22.2 20.5L26.8 27.5M26.8 20.5L22.2 27.5M29.4 20.8H34.2M29.4 24H33.4M29.4 27.2H34.2" stroke="#ffffff" stroke-width="1.75" stroke-linecap="round"/>` +
    `</g>` +
    // Fiery forward impact chevron & sparks
    `<path d="M36.5 17L41.2 22.8L37 29.2" stroke="#fef08a" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="14" cy="14" r="1.4" fill="#fca5a5"/>` +
    `<circle cx="15" cy="34.5" r="1.3" fill="#fef08a"/>`
  ),

  // ledger.w.overdraft - Bailout (#ff5a3c): Crimson-and-gold emergency treasury briefcase snapping open pouring amber liquidity sparks
  'ledger.w.overdraft': stanceSkillCard(
    'ledger-w-overdraft',
    {
      bg0: '#40140c', bg1: '#210a06', bg2: '#0f0403',
      glow0: '#ff5a3c', glow1: '#fbbf24',
      rim0: '#fef08a', rim1: '#ff5a3c', rim2: '#991b1b',
      cx: 24, cy: 23,
    },
    `<linearGradient id="bsks-ledger-w-overdraft-case" x1="10" y1="22" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f87171"/>` +
      `<stop offset="48%" stop-color="#dc2626"/>` +
      `<stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-ledger-w-overdraft-gold" x1="24" y1="9" x2="24" y2="27" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="42%" stop-color="#fef08a"/>` +
      `<stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>`,
    // Radiant golden refill fan bursting from open briefcase
    `<polygon points="15,24 24,8.5 33,24" fill="url(#bsks-ledger-w-overdraft-gold)" opacity="0.34"/>` +
    // Drop shadow
    `<rect x="10.5" y="21.5" width="27" height="16.5" rx="3" transform="translate(1.1 1.7)" fill="#080201" opacity="0.58"/>` +
    // Briefcase handle + open top lid
    `<path d="M19.5 17.5V15.4C19.5 14.3 20.4 13.5 21.5 13.5H26.5C27.6 13.5 28.5 14.3 28.5 15.4V17.5" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M10.8 22.8L13.5 17.4H34.5L37.2 22.8H10.8Z" fill="#991b1b" stroke="#450a0a" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Lower treasury briefcase body
    `<rect x="10.5" y="22.5" width="27" height="15.5" rx="2.8" fill="url(#bsks-ledger-w-overdraft-case)" stroke="#450a0a" stroke-width="1.3"/>` +
    // Gold clasps + emergency cross emblem
    `<rect x="15.2" y="21.5" width="3.2" height="4.2" rx="0.7" fill="#fef08a" stroke="#78350f" stroke-width="0.8"/>` +
    `<rect x="29.6" y="21.5" width="3.2" height="4.2" rx="0.7" fill="#fef08a" stroke="#78350f" stroke-width="0.8"/>` +
    `<path d="M24 26.8V34M20.4 30.4H27.6" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>` +
    // Rising amber liquidity coins & refill chevron
    `<path d="M20.2 14.5L24 10.2L27.8 14.5" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="14.5" cy="13.2" r="2" fill="#fde047" stroke="#92400e" stroke-width="0.7"/>` +
    `<circle cx="33.5" cy="13.2" r="2" fill="#fde047" stroke="#92400e" stroke-width="0.7"/>` +
    `<circle cx="24" cy="19.2" r="1.4" fill="#ffffff"/>`
  ),

  // ledger.r.overdraft - Liquidation (#ff5a3c, Ult): Explosive scarlet-gold clearance shockwave blasting flaming invoice shards outward with emerald heal siphons
  'ledger.r.overdraft': stanceUltCard(
    'ledger-r-overdraft',
    {
      bg0: '#45120a', bg1: '#240805', bg2: '#100302',
      glow0: '#ff5a3c', glow1: '#fbbf24',
      halo: '#ff5a3c', accent: '#ff5a3c', accent2: '#f97316',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsks-ledger-r-overdraft-blast" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="32%" stop-color="#fef08a"/>` +
      `<stop offset="68%" stop-color="#ff5a3c"/>` +
      `<stop offset="100%" stop-color="#991b1b" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Outer knockback shockwave ring
    `<circle cx="24" cy="24" r="17.2" stroke="#ff5a3c" stroke-opacity="0.58" stroke-width="1.7" stroke-dasharray="4.5 2.5"/>` +
    `<circle cx="24" cy="24" r="12.2" fill="url(#bsks-ledger-r-overdraft-blast)" opacity="0.82"/>` +
    // Four outward-blasting flaming invoice shards
    `<polygon points="14,13 19,16.5 16.5,19 11.5,15.5" fill="#fef08a" stroke="#7f1d1d" stroke-width="0.9"/>` +
    `<polygon points="34,13 36.5,15.5 31.5,19 29,16.5" fill="#ff5a3c" stroke="#450a0a" stroke-width="0.9"/>` +
    `<polygon points="34,35 29,31.5 31.5,29 36.5,32.5" fill="#fef08a" stroke="#7f1d1d" stroke-width="0.9"/>` +
    `<polygon points="14,35 11.5,32.5 16.5,29 19,31.5" fill="#ff5a3c" stroke="#450a0a" stroke-width="0.9"/>` +
    // Outward blast chevrons N/E/S/W
    `<path d="M21.2 12.2L24 9.2L26.8 12.2M35.8 21.2L38.8 24L35.8 26.8M26.8 35.8L24 38.8L21.2 35.8M12.2 26.8L9.2 24L12.2 21.2" stroke="#fde047" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Central emerald-gold lifesteal core
    `<circle cx="24" cy="24" r="5.6" fill="#052e16" stroke="#fef08a" stroke-width="1.45"/>` +
    `<path d="M24 20.8V27.2M20.8 24H27.2" stroke="#4ade80" stroke-width="2" stroke-linecap="round"/>`
  ),

  // =========================================================================
  // 4. ARCH — Flight Stance (4 overrides: Q, W, E, R)
  // =========================================================================

  // arch.q.flight - Bombard (#c6b8ff): Trio of glowing lavender-white containerized payload pods raining from orbit onto a violet reticle
  'arch.q.flight': stanceSkillCard(
    'arch-q-flight',
    {
      bg0: '#241b4b', bg1: '#120d2c', bg2: '#070515',
      glow0: '#c6b8ff', glow1: '#8b5cf6',
      rim0: '#ede9fe', rim1: '#c6b8ff', rim2: '#6d28d9',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsks-arch-q-flight-pod" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="48%" stop-color="#c6b8ff"/>` +
      `<stop offset="100%" stop-color="#5b21b6"/>` +
    `</linearGradient>`,
    // Ground orbital target reticle
    `<ellipse cx="24" cy="36.2" rx="13.5" ry="4.4" stroke="#a78bfa" stroke-opacity="0.65" stroke-width="1.35"/>` +
    `<ellipse cx="24" cy="36.2" rx="7.2" ry="2.2" fill="#8b5cf6" fill-opacity="0.32" stroke="#ede9fe" stroke-width="1"/>` +
    `<path d="M24 31V41M15 36.2H33" stroke="#c6b8ff" stroke-opacity="0.45" stroke-width="0.9"/>` +
    // Drop streaks from orbit
    `<path d="M14.5 9V21.5M24 7.5V25M33.5 9.5V20.5" stroke="#c6b8ff" stroke-opacity="0.58" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2.5 2"/>` +
    // Left payload pod
    `<g transform="translate(14.5 22.5)">` +
      `<polygon points="0,-5 3.6,-1.2 2.4,4.4 -2.4,4.4 -3.6,-1.2" fill="url(#bsks-arch-q-flight-pod)" stroke="#1e1044" stroke-width="1.1"/>` +
      `<circle cx="0" cy="0.5" r="1.2" fill="#ffffff"/>` +
    `</g>` +
    // Right payload pod
    `<g transform="translate(33.5 21.5)">` +
      `<polygon points="0,-5 3.6,-1.2 2.4,4.4 -2.4,4.4 -3.6,-1.2" fill="url(#bsks-arch-q-flight-pod)" stroke="#1e1044" stroke-width="1.1"/>` +
      `<circle cx="0" cy="0.5" r="1.2" fill="#ffffff"/>` +
    `</g>` +
    // Center primary descending payload pod
    `<g transform="translate(24 27.5)">` +
      `<polygon points="0,-6.4 4.6,-1.6 3.1,5.6 -3.1,5.6 -4.6,-1.6" fill="url(#bsks-arch-q-flight-pod)" stroke="#1e1044" stroke-width="1.25"/>` +
      `<path d="M0,-4.2V3.2" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round"/>` +
    `</g>` +
    `<circle cx="19" cy="34.5" r="1.3" fill="#ffffff"/>` +
    `<circle cx="29.5" cy="33.8" r="1.3" fill="#e9d5ff"/>`
  ),

  // arch.w.flight - Carpet Run (#c6b8ff): Sequential runway of cascading lavender-indigo aerial shock blasts marching along a wireframe lane
  'arch.w.flight': stanceSkillCard(
    'arch-w-flight',
    {
      bg0: '#231a49', bg1: '#120d2a', bg2: '#070514',
      glow0: '#c6b8ff', glow1: '#7c3aed',
      rim0: '#f5f3ff', rim1: '#c6b8ff', rim2: '#6d28d9',
      cx: 24, cy: 24,
    },
    `<radialGradient id="bsks-arch-w-flight-boom" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="38%" stop-color="#ddd6fe"/>` +
      `<stop offset="75%" stop-color="#8b5cf6"/>` +
      `<stop offset="100%" stop-color="#3b0764" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Wireframe diagonal bombing runway lane
    `<polygon points="6.5,33 32,7.5 41.5,17 16,42.5" fill="#4c1d95" fill-opacity="0.28" stroke="#c6b8ff" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="3 2"/>` +
    `<path d="M11.5 37L37 11.5" stroke="#ede9fe" stroke-opacity="0.52" stroke-width="1.25" stroke-dasharray="2.4 2.4"/>` +
    // Blast 1 (trailing, bottom-left)
    `<circle cx="14.5" cy="33.5" r="5.5" fill="url(#bsks-arch-w-flight-boom)"/>` +
    `<circle cx="14.5" cy="33.5" r="3.6" stroke="#ede9fe" stroke-width="1.15"/>` +
    // Blast 2 (mid)
    `<circle cx="23.5" cy="24.5" r="7.2" fill="url(#bsks-arch-w-flight-boom)"/>` +
    `<polygon points="23.5,18.2 25.4,22.6 29.8,24.5 25.4,26.4 23.5,30.8 21.6,26.4 17.2,24.5 21.6,22.6" fill="#ffffff" stroke="#5b21b6" stroke-width="0.8"/>` +
    // Blast 3 (leading climax, top-right)
    `<circle cx="33" cy="15" r="8.4" fill="url(#bsks-arch-w-flight-boom)"/>` +
    `<polygon points="33,7.8 35.2,12.8 40.2,15 35.2,17.2 33,22.2 30.8,17.2 25.8,15 30.8,12.8" fill="#ffffff" stroke="#4c1d95" stroke-width="0.9"/>` +
    // Directional flight arrow & sparks
    `<path d="M9.5 28L13 24.5M18 19.5L21.5 16" stroke="#c6b8ff" stroke-width="1.3" stroke-linecap="round"/>` +
    `<circle cx="28" cy="29.5" r="1.4" fill="#ddd6fe"/>` +
    `<circle cx="19" cy="14" r="1.3" fill="#ffffff"/>`
  ),

  // arch.e.flight - Server Crash (#c6b8ff): Fractured rack-server blade slamming down into a violet BSOD impact crater with stun arcs
  'arch.e.flight': stanceSkillCard(
    'arch-e-flight',
    {
      bg0: '#27194c', bg1: '#130c2b', bg2: '#070515',
      glow0: '#c6b8ff', glow1: '#a855f7',
      rim0: '#f5f3ff', rim1: '#c6b8ff', rim2: '#7e22ce',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsks-arch-e-flight-rack" x1="14" y1="11" x2="34" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/>` +
      `<stop offset="35%" stop-color="#64748b"/>` +
      `<stop offset="100%" stop-color="#1e1b4b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-arch-e-flight-bsod" x1="16" y1="13" x2="32" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#60a5fa"/>` +
      `<stop offset="100%" stop-color="#1d4ed8"/>` +
    `</linearGradient>`,
    // Violet BSOD shock impact crater at bottom
    `<ellipse cx="24" cy="35.5" rx="14.5" ry="4.8" fill="#6d28d9" fill-opacity="0.34" stroke="#c6b8ff" stroke-width="1.5"/>` +
    `<path d="M12.5 34.5L9 37.5M35.5 34.5L39 37.5M19 38.5L17 41.2M29 38.5L31 41.2" stroke="#e9d5ff" stroke-width="1.25" stroke-linecap="round"/>` +
    // Drop shadow
    `<rect x="14.5" y="12.5" width="19" height="19" rx="2.2" transform="rotate(-8 24 22) translate(1.2 1.8)" fill="#05030d" opacity="0.58"/>` +
    // Slamming fractured rack server chassis
    `<g transform="rotate(-8 24 22)">` +
      `<rect x="14.2" y="11.5" width="19.6" height="19.6" rx="2.4" fill="url(#bsks-arch-e-flight-rack)" stroke="#0f0a24" stroke-width="1.35"/>` +
      `<rect x="16.4" y="13.8" width="15.2" height="9.4" rx="1.2" fill="url(#bsks-arch-e-flight-bsod)" stroke="#0f172a" stroke-width="0.9"/>` +
      // BSOD crash glyph ":(" / crack
      `<path d="M19.2 16.6L21.6 19M21.6 16.6L19.2 19M26.2 16.6L28.6 19M28.6 16.6L26.2 19M20 21.4H27.8" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round"/>` +
      // Rack LEDs
      `<circle cx="18.4" cy="27.2" r="1.3" fill="#ff5e5e"/>` +
      `<circle cx="22.4" cy="27.2" r="1.3" fill="#fbbf24"/>` +
      `<rect x="25.5" y="26.2" width="5.6" height="2" rx="0.6" fill="#c6b8ff"/>` +
    `</g>` +
    // Crackling stun lightning arcs bursting off chassis
    `<path d="M11 22L14.5 25L12 28.5M37 21L33.5 24.5L36.5 28" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="8.8" r="1.3" fill="#e9d5ff"/>`
  ),

  // arch.r.flight - Land (#ff9a3c, Ult): Fiery amber-gold orbital reentry thruster capsule slamming downward with orange slow shockwaves
  'arch.r.flight': stanceUltCard(
    'arch-r-flight',
    {
      bg0: '#421d08', bg1: '#230f05', bg2: '#100602',
      glow0: '#ff9a3c', glow1: '#fbbf24',
      halo: '#ff9a3c', accent: '#ff9a3c', accent2: '#f97316',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsks-arch-r-flight-pod" x1="17" y1="10" x2="31" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/>` +
      `<stop offset="45%" stop-color="#c6b8ff"/>` +
      `<stop offset="100%" stop-color="#4c1d95"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-arch-r-flight-heat" x1="14" y1="22" x2="34" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/>` +
      `<stop offset="42%" stop-color="#fef08a"/>` +
      `<stop offset="78%" stop-color="#ff9a3c"/>` +
      `<stop offset="100%" stop-color="#dc2626"/>` +
    `</linearGradient>`,
    // Blazing ground reentry shockwave crater
    `<ellipse cx="24" cy="36.2" rx="15.2" ry="4.8" fill="#ea580c" fill-opacity="0.34" stroke="#ff9a3c" stroke-width="1.6"/>` +
    `<ellipse cx="24" cy="36.2" rx="9.2" ry="2.6" fill="#fef08a" fill-opacity="0.32" stroke="#fef08a" stroke-width="1.1"/>` +
    // Downward atmospheric reentry fire streaks
    `<path d="M13 10L16.5 22M35 10L31.5 22M24 7.5V14.5" stroke="#ff9a3c" stroke-opacity="0.72" stroke-width="1.75" stroke-linecap="round"/>` +
    // Reentry plasma heat shield cone under capsule
    `<path d="M14.5 26.8C17.5 32.8 30.5 32.8 33.5 26.8L30.8 23.2H17.2L14.5 26.8Z" fill="url(#bsks-arch-r-flight-heat)" stroke="#7c2d12" stroke-width="1.15" stroke-linejoin="round"/>` +
    // Orbital capsule hull slamming down
    `<path d="M24 12.2L31 23.8H17L24 12.2Z" fill="url(#bsks-arch-r-flight-pod)" stroke="#1e1044" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="20" r="2.2" fill="#0f172a" stroke="#fef08a" stroke-width="0.95"/>` +
    `<path d="M21 26.5L24 30.2L27 26.5" stroke="#ffffff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Radial impact debris sparks
    `<circle cx="11.5" cy="32.5" r="1.5" fill="#fef08a"/>` +
    `<circle cx="36.5" cy="32.5" r="1.5" fill="#ff9a3c"/>`
  ),

  // =========================================================================
  // 5. CLOUDY — Core Region Stance (2 overrides: Q, R)
  // =========================================================================

  // cloudy.q.core - Cold Storage (#2a5bd7): Razor-sharp deep-cobalt cryogenic glacier bolt streaking from an archive-vault ice crystal
  'cloudy.q.core': stanceSkillCard(
    'cloudy-q-core',
    {
      bg0: '#0d1f54', bg1: '#071130', bg2: '#030716',
      glow0: '#3b82f6', glow1: '#2a5bd7',
      rim0: '#dbeafe', rim1: '#60a5fa', rim2: '#1d4ed8',
      cx: 25, cy: 24,
    },
    `<linearGradient id="bsks-cloudy-q-core-bolt" x1="9" y1="35" x2="39" y2="11" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1d4ed8"/>` +
      `<stop offset="45%" stop-color="#60a5fa"/>` +
      `<stop offset="82%" stop-color="#e0f2fe"/>` +
      `<stop offset="100%" stop-color="#ffffff"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-cloudy-q-core-ice" x1="10" y1="22" x2="26" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#93c5fd"/>` +
      `<stop offset="100%" stop-color="#1e3a8a"/>` +
    `</linearGradient>`,
    // Cryo archive hex grid watermark
    `<polygon points="24,8 37.5,16 37.5,32 24,40 10.5,32 10.5,16" stroke="#60a5fa" stroke-opacity="0.22" stroke-width="1"/>` +
    // Drop shadow
    `<polygon points="9,36.5 22,20 39.5,9.5 28.5,27 9,36.5" transform="translate(1.2 1.8)" fill="#020512" opacity="0.58"/>` +
    // Frost contrail behind glacier bolt
    `<path d="M8.5 36L24 23.5" stroke="#3b82f6" stroke-opacity="0.52" stroke-width="6.5" stroke-linecap="round"/>` +
    `<path d="M9.5 31L18.5 23.5M14.5 37.5L24.5 29.5" stroke="#93c5fd" stroke-opacity="0.72" stroke-width="1.35" stroke-linecap="round"/>` +
    // Razor-sharp faceted cobalt cryogenic lance
    `<polygon points="10.2,35.6 22.8,19.4 39.2,9.2 28.8,26.2" fill="url(#bsks-cloudy-q-core-bolt)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<polygon points="10.2,35.6 25.8,22.8 28.8,26.2" fill="url(#bsks-cloudy-q-core-ice)"/>` +
    `<path d="M16.5 30.2L36.5 11.6" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>` +
    // Orbiting frost diamond shards
    `<polygon points="34.5,27.5 37.5,29.8 34.5,32.1 31.5,29.8" fill="#bae6fd" stroke="#1e3a8a" stroke-width="0.7"/>` +
    `<polygon points="14.5,13.5 17,15.5 14.5,17.5 12,15.5" fill="#93c5fd" stroke="#1e3a8a" stroke-width="0.7"/>` +
    `<circle cx="38.2" cy="18.2" r="1.2" fill="#ffffff"/>`
  ),

  // cloudy.r.core - Orbital Strike (#2a5bd7, Ult): High-orbit cobalt-and-gold cloud satellite array firing a vertical sapphire laser column
  'cloudy.r.core': stanceUltCard(
    'cloudy-r-core',
    {
      bg0: '#0b1e54', bg1: '#06102e', bg2: '#020614',
      glow0: '#60a5fa', glow1: '#2a5bd7',
      halo: '#3b82f6', accent: '#60a5fa', accent2: '#2a5bd7',
      cx: 24, cy: 25,
    },
    `<linearGradient id="bsks-cloudy-r-core-beam" x1="17" y1="24" x2="31" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#1d4ed8" stop-opacity="0.25"/>` +
      `<stop offset="28%" stop-color="#60a5fa"/>` +
      `<stop offset="50%" stop-color="#ffffff"/>` +
      `<stop offset="72%" stop-color="#60a5fa"/>` +
      `<stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.25"/>` +
    `</linearGradient>` +
    `<linearGradient id="bsks-cloudy-r-core-sat" x1="12" y1="9" x2="36" y2="16" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/>` +
      `<stop offset="50%" stop-color="#93c5fd"/>` +
      `<stop offset="100%" stop-color="#1e40af"/>` +
    `</linearGradient>`,
    // Ground disarm shockwave rings
    `<ellipse cx="24" cy="37.2" rx="14.5" ry="4.4" fill="#2563eb" fill-opacity="0.35" stroke="#60a5fa" stroke-width="1.5"/>` +
    `<ellipse cx="24" cy="37.2" rx="8.4" ry="2.4" fill="#e0f2fe" fill-opacity="0.45" stroke="#fef08a" stroke-width="1.15"/>` +
    // Towering vertical sapphire orbital laser pillar
    `<rect x="17.5" y="15.5" width="13" height="22" fill="url(#bsks-cloudy-r-core-beam)"/>` +
    `<rect x="22" y="15.5" width="4" height="22" fill="#ffffff" opacity="0.92"/>` +
    // Concentric beam compression rings
    `<ellipse cx="24" cy="23.5" rx="9" ry="2.2" stroke="#bae6fd" stroke-width="1.15" opacity="0.82"/>` +
    `<ellipse cx="24" cy="30.5" rx="11" ry="2.6" stroke="#fef08a" stroke-width="1.15" opacity="0.72"/>` +
    // High-orbit cloud satellite wings + golden emitter lens
    `<rect x="9.2" y="10.2" width="8.5" height="4.8" rx="1" fill="#1e3a8a" stroke="#93c5fd" stroke-width="1"/>` +
    `<rect x="30.3" y="10.2" width="8.5" height="4.8" rx="1" fill="#1e3a8a" stroke="#93c5fd" stroke-width="1"/>` +
    `<path d="M12.2 10.2V15M14.8 10.2V15M33.2 10.2V15M35.8 10.2V15" stroke="#60a5fa" stroke-width="0.75"/>` +
    `<polygon points="18.2,9.2 29.8,9.2 27.6,16.2 20.4,16.2" fill="url(#bsks-cloudy-r-core-sat)" stroke="#0f172a" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="14.5" r="2.2" fill="#ffffff" stroke="#2563eb" stroke-width="0.8"/>`
  ),
};

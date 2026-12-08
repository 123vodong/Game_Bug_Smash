// src/three/hud/item-icons-a.js — Painted full-color MOBA item emblem SVGs (Batch 1: 21 items).
// Every SVG uses a 48x48 viewBox, 24x24 default root dimensions (for cached resizing),
// unique `bi-<itemId>-*` <defs> IDs, role-coded metallic card frames, and zero raw emojis.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

function emblem(id, cfg, extraDefs, body) {
  const { bg0, bg1, glow0, glow1, rim0, rim1, rim2 } = cfg;
  return (
    `<svg viewBox="0 0 48 48" width="24" height="24" fill="none" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="bi-${id}-bg" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${bg0}"/>` +
    `<stop offset="100%" stop-color="${bg1}"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-${id}-glow" cx="50%" cy="46%" r="54%">` +
    `<stop offset="0%" stop-color="${glow0}" stop-opacity="0.54"/>` +
    `<stop offset="56%" stop-color="${glow1}" stop-opacity="0.22"/>` +
    `<stop offset="100%" stop-color="${glow1}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="bi-${id}-rim" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${rim0}"/>` +
    `<stop offset="50%" stop-color="${rim1}"/>` +
    `<stop offset="100%" stop-color="${rim2}"/>` +
    `</linearGradient>` +
    extraDefs +
    `</defs>` +
    `<rect x="1.5" y="1.5" width="45" height="45" rx="8" fill="url(#bi-${id}-bg)" stroke="url(#bi-${id}-rim)" stroke-width="1.5"/>` +
    `<rect x="2.5" y="2.5" width="43" height="43" rx="7" fill="url(#bi-${id}-glow)"/>` +
    `<rect x="3" y="3" width="42" height="42" rx="6.6" stroke="#ffffff" stroke-opacity="0.14" stroke-width="0.8"/>` +
    `<path d="M9.5 3.1H38.5" stroke="#ffffff" stroke-opacity="0.34" stroke-width="0.9" stroke-linecap="round"/>` +
    `<path d="M4.2 10.5V8.5C4.2 6.1 6.1 4.2 8.5 4.2H10.5" stroke="${rim0}" stroke-opacity="0.58" stroke-width="1" stroke-linecap="round"/>` +
    `<path d="M43.8 37.5V39.5C43.8 41.9 41.9 43.8 39.5 43.8H37.5" stroke="${rim1}" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round"/>` +
    body +
    `</svg>`
  );
}

export const ITEM_ICONS_A = {
  // 1. Coffee — Steaming golden-amber porcelain mug overflowing with frothy espresso, emerald healing wisps
  coffee: emblem(
    'coffee',
    { bg0: '#0a261c', bg1: '#181208', glow0: '#34d399', glow1: '#fbbf24', rim0: '#6ee7b7', rim1: '#f59e0b', rim2: '#065f46' },
    `<linearGradient id="bi-coffee-cup" x1="10" y1="20" x2="33" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef3c7"/><stop offset="32%" stop-color="#f59e0b"/><stop offset="75%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-coffee-hdl" x1="31" y1="21" x2="39" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fde68a"/><stop offset="55%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-coffee-froth" x1="12" y1="14" x2="31" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fffbeb"/><stop offset="55%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-coffee-wisp" x1="16" y1="6" x2="28" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a7f3d0"/><stop offset="55%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669" stop-opacity="0.25"/>` +
    `</linearGradient>`,
    `<ellipse cx="22.5" cy="40" rx="12.5" ry="2.8" fill="#03070a" opacity="0.62"/>` +
    // Emerald healing wisps rising from hot mug
    `<path d="M16.5 16.5C15 13.4 18.8 11.6 17.5 7.4" stroke="url(#bi-coffee-wisp)" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M22.2 15.2C20.5 11.6 25.2 10.2 23.4 5.8" stroke="url(#bi-coffee-wisp)" stroke-width="2.3" stroke-linecap="round"/>` +
    `<path d="M27.8 16.4C26.4 13.6 29.8 11.8 28.6 8.2" stroke="url(#bi-coffee-wisp)" stroke-width="1.8" stroke-linecap="round"/>` +
    // Porcelain handle
    `<path d="M31.2 21.8C37.6 21.8 38.2 33 30.8 33.8" stroke="#180c04" stroke-width="4.8" stroke-linecap="round"/>` +
    `<path d="M31.2 21.8C37.6 21.8 38.2 33 30.8 33.8" stroke="url(#bi-coffee-hdl)" stroke-width="2.8" stroke-linecap="round"/>` +
    `<path d="M32.4 22.8C35.8 23.2 36.2 26.8 35.4 29.4" stroke="#fef3c7" stroke-opacity="0.72" stroke-width="0.9" stroke-linecap="round"/>` +
    // Mug body
    `<path d="M10.4 19.2H32.6L30.8 35.8C30.4 38.4 27.2 40 21.5 40C15.8 40 12.6 38.4 12.2 35.8L10.4 19.2Z" fill="url(#bi-coffee-cup)" stroke="#1b0e05" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M13.3 22.2L14.3 35.4" stroke="#fffbeb" stroke-opacity="0.7" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M28.8 22.2L27.8 35.6" stroke="#78350f" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round"/>` +
    // Emerald heal emblem stamped on mug front
    `<circle cx="21.5" cy="30.2" r="4.6" fill="#064e3b" stroke="#fde68a" stroke-width="0.9"/>` +
    `<path d="M21.5 27.4V33M18.7 30.2H24.3" stroke="#6ee7b7" stroke-width="1.9" stroke-linecap="round"/>` +
    // Espresso rim & overflowing golden crema froth
    `<ellipse cx="21.5" cy="19.3" rx="11.1" ry="3.1" fill="#451a03" stroke="#1b0e05" stroke-width="1.1"/>` +
    `<path d="M11.6 19C12.2 15.2 16.5 14.2 19 16C20.8 13.5 25.4 13.6 26.9 16.2C29.5 15 32.1 16.8 31.3 19.4C30.1 21 26.5 21.6 24.4 21.5C23.5 21.5 23.2 24.2 21.6 24.2C20.2 24.2 20 21.8 18.8 21.6C15.4 21.4 12.4 20.5 11.6 19Z" fill="url(#bi-coffee-froth)" stroke="#78350f" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<ellipse cx="18.2" cy="17.3" rx="2.6" ry="1.1" fill="#ffffff" opacity="0.8"/>` +
    `<circle cx="25.2" cy="17.8" r="1.1" fill="#ffffff" opacity="0.75"/>` +
    // Healing sparkles
    `<path d="M12.2 10.6L13 8.8L13.8 10.6L15.6 11.4L13.8 12.2L13 14L12.2 12.2L10.4 11.4Z" fill="#6ee7b7"/>` +
    `<path d="M33.2 10.2L33.9 8.6L34.6 10.2L36.2 10.9L34.6 11.6L33.9 13.2L33.2 11.6L31.6 10.9Z" fill="#fef3c7"/>`
  ),

  // 2. Gaming Mouse — Sleek crimson-and-obsidian angled esports mouse with blazing red LED scroll wheel & DPI streak
  mouse: emblem(
    'mouse',
    { bg0: '#27070c', bg1: '#11060b', glow0: '#ef4444', glow1: '#fb923c', rim0: '#fca5a5', rim1: '#ef4444', rim2: '#7f1d1d' },
    `<linearGradient id="bi-mouse-shell" x1="14" y1="12" x2="34" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/><stop offset="48%" stop-color="#1e293b"/><stop offset="100%" stop-color="#0b111c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-mouse-plate" x1="15" y1="10" x2="32" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff7a59"/><stop offset="45%" stop-color="#ef4444"/><stop offset="100%" stop-color="#991b1b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-mouse-wheel" x1="22" y1="13" x2="26" y2="21" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ef4444"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-mouse-streak" x1="6" y1="36" x2="24" y2="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb923c" stop-opacity="0"/><stop offset="60%" stop-color="#fb923c" stop-opacity="0.85"/><stop offset="100%" stop-color="#fef08a"/>` +
    `</linearGradient>`,
    // Blazing DPI speed streaks
    `<path d="M5.5 34.5C11 38.8 18.8 40.6 26.8 39.5" stroke="url(#bi-mouse-streak)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M7.5 29.2C10.5 32 14.5 33.8 18.5 34.4" stroke="#ef4444" stroke-opacity="0.72" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M35.5 11.2C38.5 13.8 40.5 17.5 41.2 21.8" stroke="#fb923c" stroke-opacity="0.65" stroke-width="1.5" stroke-linecap="round"/>` +
    // Angled esports mouse
    `<g transform="rotate(-28 24 25)">` +
      `<ellipse cx="25.5" cy="27.2" rx="10.2" ry="14.8" fill="#050408" opacity="0.62"/>` +
      `<path d="M24 10.2C24 6.8 27.6 5.6 31.2 4.8" stroke="#64748b" stroke-width="1.7" stroke-linecap="round"/>` +
      `<path d="M15 20.8C15 13 18.8 9.6 24 9.6C29.2 9.6 33 13 33 20.8L32.2 31.4C31.8 36.8 28.4 39.8 24 39.8C19.6 39.8 16.2 36.8 15.8 31.4L15 20.8Z" fill="url(#bi-mouse-shell)" stroke="#090c14" stroke-width="1.3"/>` +
      // Glowing crimson flank LED rails
      `<path d="M15.8 23.2L16.6 32.8C17.2 35.8 19.2 37.8 21.8 38.5" stroke="#ef4444" stroke-width="1.4" stroke-linecap="round"/>` +
      `<path d="M32.2 23.2L31.4 32.8C30.8 35.8 28.8 37.8 26.2 38.5" stroke="#fb923c" stroke-width="1.4" stroke-linecap="round"/>` +
      // Left and right crimson armor click buttons
      `<path d="M15.6 20.8C15.8 14.2 18.8 10.8 23.2 10.4V22.4L15.6 21.6V20.8Z" fill="url(#bi-mouse-plate)" stroke="#0f172a" stroke-width="0.9"/>` +
      `<path d="M32.4 20.8C32.2 14.2 29.2 10.8 24.8 10.4V22.4L32.4 21.6V20.8Z" fill="url(#bi-mouse-plate)" stroke="#0f172a" stroke-width="0.9"/>` +
      // Crisp specular highlight on click buttons
      `<path d="M17.4 18.8C17.8 14.6 19.6 12.2 22 11.8" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.3" stroke-linecap="round"/>` +
      `<path d="M30.6 18.8C30.2 14.6 28.4 12.2 26 11.8" stroke="#fecaca" stroke-opacity="0.52" stroke-width="1.1" stroke-linecap="round"/>` +
      // Blazing LED scroll wheel
      `<rect x="21.9" y="13" width="4.2" height="8" rx="2" fill="url(#bi-mouse-wheel)" stroke="#1e0a0a" stroke-width="0.9"/>` +
      `<path d="M22.7 15.2H25.3M22.7 17H25.3M22.7 18.8H25.3" stroke="#fffbeb" stroke-opacity="0.82" stroke-width="0.8" stroke-linecap="round"/>` +
      // Palm rest glowing emblem
      `<path d="M20.4 29.2L24 33.2L27.6 29.2" stroke="#fb923c" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="24" cy="27.2" r="1.4" fill="#fef08a"/>` +
    `</g>` +
    `<circle cx="38.2" cy="11.5" r="1.3" fill="#fef08a"/>` +
    `<circle cx="9.8" cy="37.2" r="1.2" fill="#fb923c"/>`
  ),

  // 3. Tech Book — Glowing royal-blue/violet hardcover developer spellbook bound in gold with luminous {} braces
  tech_book: emblem(
    'tech_book',
    { bg0: '#120d36', bg1: '#0a081e', glow0: '#a78bfa', glow1: '#38bdf8', rim0: '#fde68a', rim1: '#a78bfa', rim2: '#4338ca' },
    `<linearGradient id="bi-tech_book-cov" x1="14" y1="9" x2="36" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#818cf8"/><stop offset="48%" stop-color="#6366f1"/><stop offset="100%" stop-color="#312e81"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-tech_book-spn" x1="9" y1="10" x2="15" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6366f1"/><stop offset="55%" stop-color="#3730a3"/><stop offset="100%" stop-color="#1e1b4b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-tech_book-gld" x1="10" y1="9" x2="38" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-tech_book-pgs" x1="14" y1="35" x2="40" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/><stop offset="55%" stop-color="#93c5fd"/><stop offset="100%" stop-color="#6366f1"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-tech_book-aura" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.72"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>` +
    `</radialGradient>`,
    `<ellipse cx="24.5" cy="40.2" rx="14.5" ry="2.8" fill="#04050e" opacity="0.62"/>` +
    // Bookmark ribbon peeking from bottom
    `<path d="M18.6 35.8L17.6 42.6L20.6 40.6L23.2 42.8L23.2 36.2Z" fill="#38bdf8" stroke="#0f172a" stroke-width="0.95" stroke-linejoin="round"/>` +
    // Stacked gilded/glowing page block
    `<path d="M12.2 35.6L35.6 37.8L39.4 34.4V13.4L35.6 11.4V35.8L12.2 35.6Z" fill="url(#bi-tech_book-pgs)" stroke="#1e1b4b" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M36.8 14.5V34.6M38.1 14.2V34.2" stroke="#312e81" stroke-opacity="0.42" stroke-width="0.7"/>` +
    // Hardcover spine
    `<path d="M9.6 11.4C9.6 9.8 11.4 8.8 14.2 9V35.8C11.4 35.8 9.6 36.8 9.6 38.4V11.4Z" fill="url(#bi-tech_book-spn)" stroke="#0f0c29" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M10.4 15H13.8M10.4 23H13.8M10.4 31H13.8" stroke="url(#bi-tech_book-gld)" stroke-width="1.7" stroke-linecap="round"/>` +
    // Front cover
    `<path d="M14.2 9L36 11.4V37.6L14.2 35.8V9Z" fill="url(#bi-tech_book-cov)" stroke="#0f0c29" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Ornate gold inlay border & corner clasps
    `<path d="M16.5 11.8L33.6 13.7V35.1L16.5 33.6V11.8Z" stroke="url(#bi-tech_book-gld)" stroke-opacity="0.78" stroke-width="1.1"/>` +
    `<path d="M30.8 10.8L36 11.4V16.4L30.8 10.8Z" fill="url(#bi-tech_book-gld)" stroke="#78350f" stroke-width="0.7"/>` +
    `<path d="M30.8 37.1L36 37.6V32.6L30.8 37.1Z" fill="url(#bi-tech_book-gld)" stroke="#78350f" stroke-width="0.7"/>` +
    // Luminous arcane code glow + {} braces
    `<circle cx="25.1" cy="23.6" r="8.2" fill="url(#bi-tech_book-aura)"/>` +
    `<path d="M22.8 18.2C21.2 18.2 20.6 19 20.6 20.4V21.8C20.6 22.8 19.9 23.4 18.9 23.6C19.9 23.8 20.6 24.4 20.6 25.4V26.8C20.6 28.2 21.2 29 22.8 29" stroke="#0b1126" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M27.4 18.2C29 18.2 29.6 19 29.6 20.4V21.8C29.6 22.8 30.3 23.4 31.3 23.6C30.3 23.8 29.6 24.4 29.6 25.4V26.8C29.6 28.2 29 29 27.4 29" stroke="#0b1126" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M22.8 18.2C21.2 18.2 20.6 19 20.6 20.4V21.8C20.6 22.8 19.9 23.4 18.9 23.6C19.9 23.8 20.6 24.4 20.6 25.4V26.8C20.6 28.2 21.2 29 22.8 29" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M27.4 18.2C29 18.2 29.6 19 29.6 20.4V21.8C29.6 22.8 30.3 23.4 31.3 23.6C30.3 23.8 29.6 24.4 29.6 25.4V26.8C29.6 28.2 29 29 27.4 29" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M22.4 18.4C21.2 18.6 20.8 19.2 20.8 20.4V22M27.8 18.4C29 18.6 29.4 19.2 29.4 20.4V22" stroke="#f0f9ff" stroke-opacity="0.88" stroke-width="0.85" stroke-linecap="round"/>` +
    `<circle cx="25.1" cy="23.6" r="1.4" fill="#fef08a"/>` +
    `<path d="M16 11L34.5 13" stroke="#ffffff" stroke-opacity="0.58" stroke-width="1" stroke-linecap="round"/>`
  ),

  // 4. Ergonomic Chair — Sculpted emerald-and-graphite gaming chair with bright green lumbar bolster & metallic wheelbase
  chair: emblem(
    'chair',
    { bg0: '#072117', bg1: '#0c1420', glow0: '#22c55e', glow1: '#10b981', rim0: '#86efac', rim1: '#22c55e', rim2: '#1e293b' },
    `<linearGradient id="bi-chair-grn" x1="13" y1="8" x2="35" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#86efac"/><stop offset="42%" stop-color="#22c55e"/><stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-chair-shl" x1="16" y1="10" x2="32" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/><stop offset="50%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-chair-mtl" x1="12" y1="34" x2="36" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f1f5f9"/><stop offset="50%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>`,
    `<ellipse cx="24" cy="40.6" rx="13.5" ry="2.4" fill="#03070b" opacity="0.62"/>` +
    // Metallic 5-star wheelbase & hydraulic piston
    `<rect x="22.4" y="31.5" width="3.2" height="6.2" rx="1" fill="url(#bi-chair-mtl)" stroke="#0f172a" stroke-width="0.9"/>` +
    `<path d="M12.4 39.4L24 36.6L35.6 39.4M24 36.6V40.6" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M12.4 39.4L24 36.6L35.6 39.4M24 36.6V40.6" stroke="url(#bi-chair-mtl)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="12.2" cy="40.2" r="1.7" fill="#334155" stroke="#090d16" stroke-width="0.8"/>` +
    `<circle cx="24" cy="41" r="1.7" fill="#334155" stroke="#090d16" stroke-width="0.8"/>` +
    `<circle cx="35.8" cy="40.2" r="1.7" fill="#334155" stroke="#090d16" stroke-width="0.8"/>` +
    // T-shaped ergonomic armrests
    `<path d="M10 23.2H14.5M12.2 23.2V29.8L15 30.8" stroke="#0f172a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M10 23.2H14.5M12.2 23.2V29.8L15 30.8" stroke="#64748b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M38 23.2H33.5M35.8 23.2V29.8L33 30.8" stroke="#0f172a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M38 23.2H33.5M35.8 23.2V29.8L33 30.8" stroke="#64748b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Contoured racing backrest (emerald side bolsters + graphite core)
    `<path d="M14.6 28.4L13.2 15.8C13.2 10.2 17.4 7.4 24 7.4C30.6 7.4 34.8 10.2 34.8 15.8L33.4 28.4H14.6Z" fill="url(#bi-chair-grn)" stroke="#091310" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M17.6 28.2L17 15C17 11.8 19.8 10 24 10C28.2 10 31 11.8 31 15L30.4 28.2H17.6Z" fill="url(#bi-chair-shl)" stroke="#0f172a" stroke-width="1"/>` +
    // Harness slots & headrest bolster
    `<rect x="19.8" y="13.8" width="3.2" height="2" rx="0.8" fill="#091310"/>` +
    `<rect x="25" y="13.8" width="3.2" height="2" rx="0.8" fill="#091310"/>` +
    `<rect x="19.2" y="9.2" width="9.6" height="3.6" rx="1.7" fill="url(#bi-chair-grn)" stroke="#064e3b" stroke-width="0.9"/>` +
    // Glowing bright green lumbar bolster
    `<rect x="16.2" y="21.4" width="15.6" height="5.6" rx="2.7" fill="url(#bi-chair-grn)" stroke="#064e3b" stroke-width="1"/>` +
    `<path d="M18.6 22.8H29.4" stroke="#dcfce7" stroke-opacity="0.82" stroke-width="1.1" stroke-linecap="round"/>` +
    // Ergonomic seat pan
    `<path d="M12.2 29C12.2 27.6 15.2 27 24 27C32.8 27 35.8 27.6 35.8 29L34.8 32.2C34.2 33.2 29.8 33.6 24 33.6C18.2 33.6 13.8 33.2 13.2 32.2L12.2 29Z" fill="url(#bi-chair-shl)" stroke="#090d16" stroke-width="1.2"/>` +
    `<path d="M14.2 29.4H33.8" stroke="#4ade80" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M14.8 14.8C15.2 11.5 17.6 9.4 20.6 8.8" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.2" stroke-linecap="round"/>`
  ),

  // 5. Company Hoodie — Armored steel-blue & silver company hoodie torso with metallic chest crest & reinforced collar
  hoodie: emblem(
    'hoodie',
    { bg0: '#0b1b33', bg1: '#0a111f', glow0: '#60a5fa', glow1: '#94a3b8', rim0: '#e2e8f0', rim1: '#60a5fa', rim2: '#1e3a5f' },
    `<linearGradient id="bi-hoodie-fab" x1="12" y1="12" x2="36" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#60a5fa"/><stop offset="48%" stop-color="#2563eb"/><stop offset="100%" stop-color="#1e3a5f"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-hoodie-arm" x1="8" y1="14" x2="40" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="45%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-hoodie-hd" x1="16" y1="7" x2="32" y2="17" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#3b82f6"/><stop offset="55%" stop-color="#1e3a5f"/><stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>`,
    `<ellipse cx="24" cy="40.4" rx="13" ry="2.4" fill="#03070e" opacity="0.62"/>` +
    // Draped hood crown behind collar
    `<path d="M15.8 15.4C15.2 9.2 19 6.8 24 6.8C29 6.8 32.8 9.2 32.2 15.4H15.8Z" fill="url(#bi-hoodie-hd)" stroke="#0a1220" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<ellipse cx="24" cy="13.2" rx="5.2" ry="3.2" fill="#09111f"/>` +
    // Broad armored hoodie torso & sleeves
    `<path d="M16.2 14.2L8.8 18.2L6.8 31.6L12.6 32.8L14.2 25L14.4 39H33.6L33.8 25L35.4 32.8L41.2 31.6L39.2 18.2L31.8 14.2H16.2Z" fill="url(#bi-hoodie-fab)" stroke="#09111e" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Metallic shoulder armor pauldrons
    `<path d="M16.2 14.4L8.8 18.2L8 23.2C11.4 22.8 14.6 20.8 16.4 18.4L16.2 14.4Z" fill="url(#bi-hoodie-arm)" stroke="#0f172a" stroke-width="1"/>` +
    `<path d="M31.8 14.4L39.2 18.2L40 23.2C36.6 22.8 33.4 20.8 31.6 18.4L31.8 14.4Z" fill="url(#bi-hoodie-arm)" stroke="#0f172a" stroke-width="1"/>` +
    // Reinforced metallic collar rim & drawstring aglets
    `<path d="M16 14C18 19.2 30 19.2 32 14C29.4 16.4 18.6 16.4 16 14Z" fill="url(#bi-hoodie-arm)" stroke="#0f172a" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M21 17.8V23.4M27 17.8V23.4" stroke="#e2e8f0" stroke-width="1.25" stroke-linecap="round"/>` +
    `<circle cx="21" cy="24" r="1.1" fill="#60a5fa"/><circle cx="27" cy="24" r="1.1" fill="#60a5fa"/>` +
    // Ribbed metallic cuffs, hem & pocket seam
    `<rect x="14.4" y="35.6" width="19.2" height="3.4" rx="1" fill="url(#bi-hoodie-arm)" stroke="#0f172a" stroke-width="0.95"/>` +
    `<path d="M17.2 35.4L18.6 31.2H29.4L30.8 35.4" stroke="#1e3a5f" stroke-width="1.2" stroke-linejoin="round"/>` +
    // Metallic hexagonal company chest crest
    `<path d="M24 20.8L28.4 22.6V26.6C28.4 29 26.4 30.8 24 31.8C21.6 30.8 19.6 29 19.6 26.6V22.6L24 20.8Z" fill="url(#bi-hoodie-arm)" stroke="#0f172a" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M24 22.6L26.8 23.8V26.4C26.8 28 25.5 29.2 24 29.9C22.5 29.2 21.2 28 21.2 26.4V23.8L24 22.6Z" fill="#2563eb"/>` +
    `<path d="M22.6 25.4L24 26.8L25.8 24.6" stroke="#e0f2fe" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Shoulder specular highlights
    `<path d="M10.2 18.8L14.8 16.4" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M37.8 18.8L33.2 16.4" stroke="#ffffff" stroke-opacity="0.58" stroke-width="1.1" stroke-linecap="round"/>`
  ),

  // 6. Power Bank — Sleek sapphire-cyan portable battery brick with glowing electric-blue charge bars & gold bolt
  power_bank: emblem(
    'power_bank',
    { bg0: '#06192e', bg1: '#0a1024', glow0: '#38bdf8', glow1: '#0ea5e9', rim0: '#bae6fd', rim1: '#0ea5e9', rim2: '#0369a1' },
    `<linearGradient id="bi-power_bank-bdy" x1="13" y1="9" x2="35" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#38bdf8"/><stop offset="45%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#0c4a6e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-power_bank-cap" x1="13" y1="9" x2="34" y2="14" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="55%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-power_bank-blt" x1="19" y1="15" x2="29" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#facc15"/><stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>`,
    // Electric sparks around brick
    `<path d="M7.5 16L10.5 17.5M38.5 31L41.5 32.5M36.5 11.2L39.2 9.4" stroke="#7dd3fc" stroke-width="1.5" stroke-linecap="round"/>` +
    `<g transform="rotate(-11 24 24)">` +
      `<rect x="14.5" y="11" width="21.5" height="29.5" rx="4.6" fill="#030812" opacity="0.62"/>` +
      // 3D beveled side casing
      `<rect x="15.2" y="9.8" width="20.6" height="29.4" rx="4.4" fill="#073452" stroke="#081526" stroke-width="1.2"/>` +
      // Main sapphire metallic body
      `<rect x="12.8" y="9" width="20.6" height="29.4" rx="4.4" fill="url(#bi-power_bank-bdy)" stroke="#081526" stroke-width="1.25"/>` +
      // Brushed silver USB port top cap
      `<path d="M12.8 13.4C12.8 11 14.8 9 17.2 9H29C31.4 9 33.4 11 33.4 13.4V14.2H12.8V13.4Z" fill="url(#bi-power_bank-cap)" stroke="#081526" stroke-width="1.1"/>` +
      `<rect x="16.4" y="10.8" width="5.2" height="1.8" rx="0.6" fill="#0f172a"/>` +
      `<rect x="24.2" y="10.8" width="5.2" height="1.8" rx="0.6" fill="#0f172a"/>` +
      // Glossy diagonal sheen across body
      `<path d="M14.4 15.8L22.5 15.8L14.4 28.4Z" fill="#ffffff" opacity="0.22"/>` +
      // Recessed dark telemetry LED bar
      `<rect x="15.6" y="31.4" width="15" height="4.4" rx="1.5" fill="#061224" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="0.8"/>` +
      `<rect x="17" y="32.5" width="2.4" height="2.2" rx="0.5" fill="#e0f2fe"/>` +
      `<rect x="20.2" y="32.5" width="2.4" height="2.2" rx="0.5" fill="#7dd3fc"/>` +
      `<rect x="23.4" y="32.5" width="2.4" height="2.2" rx="0.5" fill="#38bdf8"/>` +
      `<rect x="26.6" y="32.5" width="2.4" height="2.2" rx="0.5" fill="#38bdf8"/>` +
      // Gold lightning bolt emblem
      `<path d="M25.4 15.6L18.2 24.4H22.8L21.3 30.2L28.8 21.3H24.2L25.4 15.6Z" fill="url(#bi-power_bank-blt)" stroke="#1e1305" stroke-width="1.05" stroke-linejoin="round"/>` +
      `<path d="M24.4 17.5L20.4 23H23.2" stroke="#ffffff" stroke-opacity="0.78" stroke-width="0.9" stroke-linecap="round"/>` +
    `</g>` +
    `<circle cx="38.2" cy="14.5" r="1.3" fill="#facc15"/>`
  ),

  // 7. Pomodoro Timer — Vivid scarlet-crimson & brass Pomodoro tomato timer with gleaming cyan countdown dial arc
  pomodoro: emblem(
    'pomodoro',
    { bg0: '#260815', bg1: '#0d0e22', glow0: '#f43f5e', glow1: '#22d3ee', rim0: '#fde68a', rim1: '#f43f5e', rim2: '#0e7490' },
    `<radialGradient id="bi-pomodoro-tom" cx="38%" cy="32%" r="68%">` +
      `<stop offset="0%" stop-color="#fda4af"/><stop offset="38%" stop-color="#f43f5e"/><stop offset="78%" stop-color="#be123c"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</radialGradient>` +
    `<linearGradient id="bi-pomodoro-brs" x1="15" y1="7" x2="33" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-pomodoro-lf" x1="16" y1="11" x2="32" y2="17" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#6ee7b7"/><stop offset="55%" stop-color="#10b981"/><stop offset="100%" stop-color="#047857"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-pomodoro-arc" x1="17" y1="21" x2="31" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a5f3fc"/><stop offset="55%" stop-color="#22d3ee"/><stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>`,
    `<ellipse cx="24" cy="40.4" rx="12.6" ry="2.6" fill="#05040c" opacity="0.62"/>` +
    // Plump glossy scarlet tomato body
    `<path d="M24 14.4C33.4 14.4 39.2 19.2 39.2 27C39.2 34.8 33 40 24 40C15 40 8.8 34.8 8.8 27C8.8 19.2 14.6 14.4 24 14.4Z" fill="url(#bi-pomodoro-tom)" stroke="#24050e" stroke-width="1.3"/>` +
    `<path d="M12.2 22.8C13.2 19.2 16.2 17 19.8 16.4" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.7" stroke-linecap="round"/>` +
    // Brass crown wind-up knob & calyx leaves
    `<path d="M16.2 15.6C18.5 13 21.5 12.6 24 14.4C26.5 12.6 29.5 13 31.8 15.6C29.4 16.5 26.8 16.4 24 15.4C21.2 16.4 18.6 16.5 16.2 15.6Z" fill="url(#bi-pomodoro-lf)" stroke="#064e3b" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M21 8.4H27L26 11.4H22L21 8.4Z" fill="url(#bi-pomodoro-brs)" stroke="#451a03" stroke-width="1" stroke-linejoin="round"/>` +
    `<rect x="22.8" y="11" width="2.4" height="3.6" fill="url(#bi-pomodoro-brs)" stroke="#451a03" stroke-width="0.8"/>` +
    // Equatorial brass divider seam
    `<path d="M9.4 27.6H15.2M32.8 27.6H38.6" stroke="url(#bi-pomodoro-brs)" stroke-width="1.8" stroke-linecap="round"/>` +
    // Brass-rimmed circular countdown dial
    `<circle cx="24" cy="27.6" r="8.8" fill="#0b1324" stroke="url(#bi-pomodoro-brs)" stroke-width="2"/>` +
    `<circle cx="24" cy="27.6" r="7.5" stroke="#1e293b" stroke-width="0.8"/>` +
    // Gleaming cyan countdown arc (~265 deg)
    `<path d="M24 21.4A6.2 6.2 0 1 1 18.2 29.8" stroke="url(#bi-pomodoro-arc)" stroke-width="2.5" stroke-linecap="round"/>` +
    `<path d="M24 21.4A6.2 6.2 0 0 1 30.2 27.6" stroke="#ecfeff" stroke-opacity="0.85" stroke-width="1" stroke-linecap="round"/>` +
    // Gold pointer hand & pivot
    `<path d="M24 27.6L28 24.4" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>` +
    `<circle cx="24" cy="27.6" r="1.6" fill="url(#bi-pomodoro-brs)"/>` +
    `<circle cx="24" cy="20.4" r="0.8" fill="#fde68a"/>`
  ),

  // 8. Office Sneakers — Dynamic teal-and-white turbo office sneaker in side profile with glowing cyan sole & speed trail
  sneakers: emblem(
    'sneakers',
    { bg0: '#051f29', bg1: '#081320', glow0: '#06b6d4', glow1: '#67e8f9', rim0: '#cffafe', rim1: '#06b6d4', rim2: '#0e7490' },
    `<linearGradient id="bi-sneakers-up" x1="12" y1="15" x2="39" y2="31" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="52%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#67e8f9"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-sneakers-tl" x1="12" y1="17" x2="34" y2="29" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#67e8f9"/><stop offset="48%" stop-color="#06b6d4"/><stop offset="100%" stop-color="#0e7490"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-sneakers-sl" x1="10" y1="31" x2="41" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a5f3fc"/><stop offset="50%" stop-color="#22d3ee"/><stop offset="100%" stop-color="#0891b2"/>` +
    `</linearGradient>`,
    // Speed wind streaks behind heel
    `<path d="M4.6 19.2H12.2M3.8 24H10.6M5.4 28.8H11" stroke="#67e8f9" stroke-opacity="0.82" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M6.4 21.6H9.8M6.8 26.4H9.4" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1" stroke-linecap="round"/>` +
    `<ellipse cx="25.8" cy="36.8" rx="15" ry="2.6" fill="#020810" opacity="0.6"/>` +
    // Sneaker collar & tongue
    `<path d="M12.2 18.8C13.6 15.8 16.5 16.5 19.2 18.6L23.2 13.8C25.2 13.6 26.8 15.2 27.6 18.2L22.5 22.8L12.2 18.8Z" fill="url(#bi-sneakers-tl)" stroke="#08202d" stroke-width="1.2" stroke-linejoin="round"/>` +
    // Crisp white & cyan leather upper
    `<path d="M10.4 31.4L12.2 18.8C14.8 19.4 17.8 20.6 20.4 19.4L24.8 17.2L32.8 23.6C37.2 24.4 40.8 26.2 41.4 30.2L40.4 31.6H10.4V31.4Z" fill="url(#bi-sneakers-up)" stroke="#08202d" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Aerodynamic teal wing stripe
    `<path d="M13 27.6C19 27.2 26.4 25.6 32.8 23.4L35.4 25.4C28.4 28.6 20.2 29.8 12.2 29.8L13 27.6Z" fill="url(#bi-sneakers-tl)"/>` +
    // Glowing cyan speed laces
    `<path d="M24.2 19.4L26.8 18.2M26.8 21.4L29.4 20.2M29.4 23.4L31.8 22.2" stroke="#06b6d4" stroke-width="1.6" stroke-linecap="round"/>` +
    // Glowing cyan turbo sole & air cushion window
    `<path d="M9.6 31.2H41.6C41.8 33.6 39.8 35.4 36.8 35.6H12.6C10.2 35.6 9 33.8 9.6 31.2Z" fill="url(#bi-sneakers-sl)" stroke="#08202d" stroke-width="1.2"/>` +
    `<rect x="13.8" y="32.4" width="7.4" height="2" rx="1" fill="#ecfeff"/>` +
    `<path d="M24.5 33.4H37.8" stroke="#083344" stroke-opacity="0.55" stroke-width="1.1" stroke-linecap="round"/>` +
    // Toe box glossy highlight
    `<path d="M33.2 25.4C36.2 25.8 38.4 27 39.4 28.8" stroke="#ffffff" stroke-opacity="0.88" stroke-width="1.4" stroke-linecap="round"/>`
  ),

  // 9. Sticky Notes — Fan of bright neon-yellow & lavender sticky notes with curled bottom corner & glowing violet pushpin
  sticky_notes: emblem(
    'sticky_notes',
    { bg0: '#150b32', bg1: '#0b1026', glow0: '#a78bfa', glow1: '#38bdf8', rim0: '#fde047', rim1: '#a78bfa', rim2: '#4c1d95' },
    `<linearGradient id="bi-sticky_notes-lav" x1="8" y1="13" x2="29" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ede9fe"/><stop offset="45%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#6d28d9"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-sticky_notes-sky" x1="18" y1="13" x2="39" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e0f2fe"/><stop offset="48%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-sticky_notes-yel" x1="13" y1="14" x2="35" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#fde047"/><stop offset="100%" stop-color="#eab308"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-sticky_notes-crl" x1="27" y1="29" x2="34" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-sticky_notes-pin" cx="35%" cy="30%" r="65%">` +
      `<stop offset="0%" stop-color="#f5d0fe"/><stop offset="45%" stop-color="#a855f7"/><stop offset="100%" stop-color="#581c87"/>` +
    `</radialGradient>`,
    `<ellipse cx="24" cy="39.5" rx="14.5" ry="2.6" fill="#04050e" opacity="0.6"/>` +
    // Back-left lavender note
    `<g transform="rotate(-15 20 26)">` +
      `<rect x="9.5" y="15" width="20.5" height="21.5" rx="1.6" fill="url(#bi-sticky_notes-lav)" stroke="#1e1040" stroke-width="1.15"/>` +
      `<rect x="9.5" y="15" width="20.5" height="3.8" rx="1" fill="#7c3aed" opacity="0.55"/>` +
    `</g>` +
    // Back-right electric-cyan note
    `<g transform="rotate(14 28 26)">` +
      `<rect x="18" y="15" width="20.5" height="21.5" rx="1.6" fill="url(#bi-sticky_notes-sky)" stroke="#082038" stroke-width="1.15"/>` +
      `<rect x="18" y="15" width="20.5" height="3.8" rx="1" fill="#0369a1" opacity="0.52"/>` +
    `</g>` +
    // Hero front neon-yellow note with curled bottom-right corner
    `<path d="M13.2 14.2H34.8V29.6L27.6 36.8H13.2V14.2Z" fill="url(#bi-sticky_notes-yel)" stroke="#1f1506" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<rect x="13.8" y="14.8" width="20.4" height="3.6" fill="#eab308" opacity="0.48"/>` +
    // Note lines & checkboxes
    `<path d="M16.4 21.8H30.8M16.4 25.4H28.8M16.4 29H24.6" stroke="#854d0e" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M16.4 32.4H22.2" stroke="#a16207" stroke-opacity="0.72" stroke-width="1.5" stroke-linecap="round"/>` +
    // Curled corner shadow & lifted flap
    `<path d="M27.6 36.8L34.8 29.6L33 36.8H27.6Z" fill="#09071a" opacity="0.45"/>` +
    `<path d="M27.6 36.8C28.4 32.8 30.2 30.4 34.8 29.6C32.4 33.4 30.4 35.4 27.6 36.8Z" fill="url(#bi-sticky_notes-crl)" stroke="#422006" stroke-width="0.95" stroke-linejoin="round"/>` +
    `<path d="M29.4 33.6C30.4 32 31.8 31 33.4 30.4" stroke="#ffffff" stroke-opacity="0.75" stroke-width="0.9" stroke-linecap="round"/>` +
    // Glowing violet crystal pushpin
    `<circle cx="24" cy="11.8" r="6.2" fill="#a78bfa" opacity="0.32"/>` +
    `<path d="M24 14.5V17.4" stroke="#cbd5e1" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="24" cy="11.6" r="4.1" fill="url(#bi-sticky_notes-pin)" stroke="#1e0a38" stroke-width="1.15"/>` +
    `<circle cx="22.6" cy="10.2" r="1.2" fill="#ffffff" opacity="0.88"/>`
  ),

  // 10. Caffeine Pills — Cracking golden-amber & electric-orange energy pill capsule bursting with cyan lightning sparks
  caffeine: emblem(
    'caffeine',
    { bg0: '#241306', bg1: '#071b24', glow0: '#f59e0b', glow1: '#22d3ee', rim0: '#fde047', rim1: '#f59e0b', rim2: '#06b6d4' },
    `<linearGradient id="bi-caffeine-gld" x1="8" y1="17" x2="23" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="48%" stop-color="#fde047"/><stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-caffeine-org" x1="25" y1="17" x2="40" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fdba74"/><stop offset="48%" stop-color="#f97316"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-caffeine-pls" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="#ecfeff"/><stop offset="45%" stop-color="#22d3ee" stop-opacity="0.82"/><stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>` +
    `</radialGradient>`,
    // Central electric cyan burst plasma
    `<circle cx="24" cy="24" r="12.5" fill="url(#bi-caffeine-pls)"/>` +
    `<ellipse cx="24" cy="39.6" rx="11.5" ry="2.4" fill="#04080e" opacity="0.58"/>` +
    // Tilted cracking energy capsule halves
    `<g transform="rotate(-35 24 24)">` +
      // Left golden half
      `<path d="M11 17.6C6.4 17.6 6.4 30.4 11 30.4H21.2L22.8 26.8L20.4 24L22.8 21.2L21.2 17.6H11Z" fill="url(#bi-caffeine-gld)" stroke="#1f1004" stroke-width="1.3" stroke-linejoin="round"/>` +
      `<path d="M11.2 20.1H19.4" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.8" stroke-linecap="round"/>` +
      // Right electric-orange half
      `<path d="M26.8 17.6L28.4 21.2L26 24L28.4 26.8L26.8 30.4H37C41.6 30.4 41.6 17.6 37 17.6H26.8Z" fill="url(#bi-caffeine-org)" stroke="#1f1004" stroke-width="1.3" stroke-linejoin="round"/>` +
      `<path d="M29.4 20.1H36.6" stroke="#ffedd5" stroke-opacity="0.72" stroke-width="1.6" stroke-linecap="round"/>` +
      // Glowing cyan core plasma in fracture seam
      `<path d="M22.4 18.8L24.8 21.4L23.2 24L25.4 26.6L23.4 29.2" stroke="#ecfeff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>` +
    // Bursting cyan lightning sparks shooting outward
    `<path d="M19.8 17.2L15.4 12.2L18 11.2L14 6.8" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M19.8 17.2L15.4 12.2L18 11.2L14 6.8" stroke="#ecfeff" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M28.2 30.8L32.8 35.6L30.2 36.8L34.2 41.2" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M28.2 30.8L32.8 35.6L30.2 36.8L34.2 41.2" stroke="#ecfeff" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M29.5 18.2L35.4 15.2L34.2 13L39.2 10.6" stroke="#22d3ee" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M18.5 29.8L12.6 32.8L13.8 35L8.8 37.4" stroke="#22d3ee" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="10.4" cy="14.5" r="1.3" fill="#fde047"/>` +
    `<circle cx="38.2" cy="33.4" r="1.3" fill="#fde047"/>`
  ),

  // 11. Red Pen — Dramatic diagonal ruby-crimson fountain/marker pen nib glowing scarlet with a luminous blood-red droplet
  red_pen: emblem(
    'red_pen',
    { bg0: '#27060b', bg1: '#110409', glow0: '#dc2626', glow1: '#fb7185', rim0: '#fecdd3', rim1: '#dc2626', rim2: '#7f1d1d' },
    `<linearGradient id="bi-red_pen-brl" x1="19" y1="6" x2="29" y2="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fb7185"/><stop offset="45%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-red_pen-gld" x1="18" y1="20" x2="30" y2="25" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-red_pen-nib" x1="18" y1="24" x2="30" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffe4e6"/><stop offset="35%" stop-color="#fb7185"/><stop offset="75%" stop-color="#dc2626"/><stop offset="100%" stop-color="#881337"/>` +
    `</linearGradient>` +
    `<radialGradient id="bi-red_pen-drp" cx="38%" cy="32%" r="65%">` +
      `<stop offset="0%" stop-color="#fecdd3"/><stop offset="42%" stop-color="#ef4444"/><stop offset="100%" stop-color="#881337"/>` +
    `</radialGradient>`,
    // Crimson slash sheen
    `<path d="M36 37L12 13" stroke="#fb7185" stroke-opacity="0.16" stroke-width="8" stroke-linecap="round"/>` +
    // Diagonal ruby fountain pen (rotated +45 deg: top-right to bottom-left nib)
    `<g transform="rotate(45 24 24)">` +
      `<path d="M21 7H29.5L28.5 23.5L31 30L25.2 39.5L19.4 30L21.5 23.5Z" fill="#090205" opacity="0.58"/>` +
      // Lacquered crimson barrel
      `<path d="M19.8 6.8C19.8 5.2 21.6 4.4 24 4.4C26.4 4.4 28.2 5.2 28.2 6.8L27.6 20.6H20.4L19.8 6.8Z" fill="url(#bi-red_pen-brl)" stroke="#1f050a" stroke-width="1.25"/>` +
      `<path d="M21.8 7.5V18.8" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/>` +
      // Gold grip collar ring
      `<rect x="19.2" y="20.4" width="9.6" height="3.6" rx="1.1" fill="url(#bi-red_pen-gld)" stroke="#3b1604" stroke-width="1"/>` +
      // Sculpted razor fountain pen nib
      `<path d="M20.2 24L18.2 29.8L24 39.2L29.8 29.8L27.8 24H20.2Z" fill="url(#bi-red_pen-nib)" stroke="#24050d" stroke-width="1.2" stroke-linejoin="round"/>` +
      `<path d="M21 25.5L19.8 29.6L23.2 35.8" stroke="#ffffff" stroke-opacity="0.75" stroke-width="1.1" stroke-linecap="round"/>` +
      // Luminous golden slit channel & breather heart
      `<path d="M24 38.6V29.4" stroke="#fef08a" stroke-width="1.35" stroke-linecap="round"/>` +
      `<circle cx="24" cy="28.6" r="1.6" fill="#fef08a" stroke="#7f1d1d" stroke-width="0.7"/>` +
    `</g>` +
    // Luminous blood-red droplet suspended beneath nib tip
    `<circle cx="11.4" cy="38.2" r="5.6" fill="#dc2626" opacity="0.32"/>` +
    `<path d="M11.4 33C11.4 33 15 37.2 15 39.4C15 41.4 13.4 42.8 11.4 42.8C9.4 42.8 7.8 41.4 7.8 39.4C7.8 37.2 11.4 33 11.4 33Z" fill="url(#bi-red_pen-drp)" stroke="#29040b" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<circle cx="10.2" cy="38.6" r="1.1" fill="#ffffff" opacity="0.88"/>` +
    `<circle cx="36.2" cy="24.4" r="1.2" fill="#fef08a"/>`
  ),

  // 12. Jetpack Sneakers — Twin-thruster cyan-armored sneaker/boot blasting bright orange-gold rocket exhaust flames
  jetpack: emblem(
    'jetpack',
    { bg0: '#061d28', bg1: '#230d06', glow0: '#06b6d4', glow1: '#ff7a1a', rim0: '#67e8f9', rim1: '#ff7a1a', rim2: '#0e7490' },
    `<linearGradient id="bi-jetpack-bt" x1="15" y1="8" x2="41" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a5f3fc"/><stop offset="45%" stop-color="#06b6d4"/><stop offset="100%" stop-color="#0e7490"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-jetpack-mtl" x1="12" y1="18" x2="36" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/><stop offset="50%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-jetpack-flm" x1="22" y1="24" x2="7" y2="42" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="38%" stop-color="#fde047"/><stop offset="72%" stop-color="#ff7a1a"/><stop offset="100%" stop-color="#dc2626"/>` +
    `</linearGradient>`,
    // Twin roaring orange-gold rocket exhaust flames
    `<path d="M13.5 23.6C8.2 26.2 5.4 31.8 5.2 37.8C9.8 35.6 13.8 32.8 16.4 27.6Z" fill="url(#bi-jetpack-flm)" stroke="#7c2d12" stroke-width="0.8"/>` +
    `<path d="M13.6 25.2C10.4 27.4 8.6 30.8 8.2 34.4C11.2 32.8 13.4 30.6 15 27.2Z" fill="#fef9c3" opacity="0.9"/>` +
    `<path d="M21.4 30.4C16.2 33.4 13.6 37.8 12.8 42.8C18.2 41.2 22.8 38.2 25.4 32.8Z" fill="url(#bi-jetpack-flm)" stroke="#7c2d12" stroke-width="0.8"/>` +
    `<path d="M21.4 31.8C18.4 34.2 16.8 37.2 16.2 40.2C19.2 38.8 21.8 36.6 23.4 33Z" fill="#fef9c3" opacity="0.9"/>` +
    // Armored cyan rocket boot angled upward-right
    `<path d="M17.2 10.6L26 8.4L28.4 17.6L36.2 19.6C40.2 20.6 42.4 23.6 41.6 27.4L16.4 29.8L14.6 24.4L17.2 10.6Z" fill="url(#bi-jetpack-bt)" stroke="#081e2b" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Armored steel sole & wing fin
    `<path d="M15.8 28.4L41.6 26.2C42 28.6 40.2 30.6 37.2 31L18.4 32.6C16.2 32.8 15 30.8 15.8 28.4Z" fill="url(#bi-jetpack-mtl)" stroke="#09111d" stroke-width="1.15"/>` +
    `<path d="M19.8 15.6L27.4 13.2L25.4 17.6L29.6 17.2L23.2 22.6L24.4 18.8L19.8 15.6Z" fill="#ecfeff" stroke="#0e7490" stroke-width="0.8" stroke-linejoin="round"/>` +
    // Twin metallic rocket thruster nozzles
    `<path d="M13.6 19.4L17.8 21.2L15.4 26.8L10.6 24.8L13.6 19.4Z" fill="url(#bi-jetpack-mtl)" stroke="#09111d" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M21.2 28.6L26.4 28.2L25.2 33.4L19.4 32.4L21.2 28.6Z" fill="url(#bi-jetpack-mtl)" stroke="#09111d" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M11.6 24.2L14.8 25.6M20.2 32L24.6 32.8" stroke="#fde047" stroke-width="1.5" stroke-linecap="round"/>` +
    // Toe specular highlight & flying sparks
    `<path d="M33.4 21C36.6 21.6 38.8 22.8 39.6 24.8" stroke="#ffffff" stroke-opacity="0.85" stroke-width="1.4" stroke-linecap="round"/>` +
    `<circle cx="7.4" cy="40.8" r="1.2" fill="#fde047"/>` +
    `<circle cx="29.2" cy="39.4" r="1.2" fill="#ff7a1a"/>`
  ),

  // 13. Fuzzy Slippers — Cozy thick armored slate-blue & cream plush slipper reinforced with gleaming steel toe guard
  slippers: emblem(
    'slippers',
    { bg0: '#0b1a2e', bg1: '#0a1320', glow0: '#60a5fa', glow1: '#38bdf8', rim0: '#e2e8f0', rim1: '#60a5fa', rim2: '#1e3a5f' },
    `<linearGradient id="bi-slippers-pl" x1="10" y1="18" x2="36" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#93c5fd"/><stop offset="48%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#1e3a8a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-slippers-fl" x1="9" y1="14" x2="26" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="60%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#cbd5e1"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-slippers-st" x1="27" y1="21" x2="40" y2="33" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ffffff"/><stop offset="38%" stop-color="#cbd5e1"/><stop offset="76%" stop-color="#64748b"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>`,
    // Mobility air lines & cast shadow
    `<path d="M4.8 25.4H8.6M5.8 29.2H8.4" stroke="#38bdf8" stroke-opacity="0.72" stroke-width="1.5" stroke-linecap="round"/>` +
    `<ellipse cx="24.5" cy="38.2" rx="15.5" ry="2.6" fill="#03070e" opacity="0.62"/>` +
    // Thick armored cushion sole
    `<path d="M8.4 31.8H39.8C40.6 34.4 38.8 36.8 35.6 36.8H11.8C9 36.8 7.6 34.6 8.4 31.8Z" fill="#1e293b" stroke="#09111d" stroke-width="1.25"/>` +
    `<path d="M11.2 34.2H37.2" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round"/>` +
    // Plush quilted slate-blue upper
    `<path d="M9.6 31.8L10.2 21.4C10.4 19.2 12.4 18.2 15.2 18.8L25.4 20.6C31.8 21.2 37.8 24 39.8 29.2V31.8H9.6Z" fill="url(#bi-slippers-pl)" stroke="#0a162b" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M14.5 23.6L19.5 30.8M20.5 23.2L25.5 30.8M13.2 28.4L24.5 25.2" stroke="#1e3a8a" stroke-opacity="0.52" stroke-width="1" stroke-linecap="round"/>` +
    // Thick cream-white scalloped plush fleece cuff
    `<path d="M8.4 20.8C8.4 16.8 11.8 15.4 14.6 16.8C16.6 14.6 20.4 15 21.8 17.2C24.4 16.4 26.8 18.6 25.4 21.4C23 23.4 17.4 24 12.6 23.4C9.8 23.2 8.4 22.2 8.4 20.8Z" fill="url(#bi-slippers-fl)" stroke="#334155" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<ellipse cx="16.8" cy="19.6" rx="4.2" ry="1.4" fill="#1e3a8a"/>` +
    `<path d="M11 18.2C12.2 17.2 13.8 17 15.2 17.6" stroke="#ffffff" stroke-opacity="0.92" stroke-width="1.2" stroke-linecap="round"/>` +
    // Gleaming riveted steel armor toe guard
    `<path d="M27.6 21C34.2 21.8 39.6 25.2 40.2 31.8H28.8C27.2 28.6 26.8 24.4 27.6 21Z" fill="url(#bi-slippers-st)" stroke="#0f172a" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M30.2 23.2C33.8 23.8 36.8 26 38 29.4" stroke="#ffffff" stroke-opacity="0.88" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="29.4" cy="23.6" r="1" fill="#334155"/><circle cx="29" cy="26.8" r="1" fill="#334155"/><circle cx="29.8" cy="29.8" r="1" fill="#334155"/>`
  ),

  // 14. Smartwatch — Sleek titanium smartwatch with luminous turquoise circular HUD face, gold hands & orbital haste ring
  smartwatch: emblem(
    'smartwatch',
    { bg0: '#061c26', bg1: '#0d1324', glow0: '#22d3ee', glow1: '#facc15', rim0: '#a5f3fc', rim1: '#22d3ee', rim2: '#334155' },
    `<linearGradient id="bi-smartwatch-str" x1="18" y1="6" x2="30" y2="42" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/><stop offset="50%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-smartwatch-bzl" x1="13" y1="13" x2="35" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="45%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-smartwatch-orb" x1="7" y1="30" x2="41" y2="18" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#22d3ee"/><stop offset="60%" stop-color="#a5f3fc"/><stop offset="100%" stop-color="#facc15"/>` +
    `</linearGradient>`,
    // Back half of glowing orbital haste ring
    `<path d="M40.6 19C38.4 13.4 26.8 11.4 15.8 16.2C9.6 18.8 6.4 23.2 7.4 27.6" stroke="#22d3ee" stroke-opacity="0.45" stroke-width="1.8" stroke-linecap="round"/>` +
    // Cast shadow
    `<circle cx="25.2" cy="25.4" r="11.6" fill="#030710" opacity="0.58"/>` +
    // Tapered titanium-slate sport straps
    `<path d="M18.2 6.4H29.8L28.4 14.8H19.6L18.2 6.4Z" fill="url(#bi-smartwatch-str)" stroke="#090f1a" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M19.6 33.2H28.4L29.8 41.6H18.2L19.6 33.2Z" fill="url(#bi-smartwatch-str)" stroke="#090f1a" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M21.4 9.5H26.6M21.4 38.5H26.6" stroke="#22d3ee" stroke-opacity="0.65" stroke-width="1.3" stroke-linecap="round"/>` +
    // Gold side crown button
    `<rect x="34.8" y="21.4" width="3.4" height="5.2" rx="1.2" fill="#facc15" stroke="#451a03" stroke-width="0.95"/>` +
    // Brushed titanium circular watch bezel & dark glass HUD screen
    `<circle cx="24" cy="24" r="11.5" fill="url(#bi-smartwatch-bzl)" stroke="#090f1a" stroke-width="1.3"/>` +
    `<circle cx="24" cy="24" r="8.8" fill="#051624" stroke="#1e293b" stroke-width="0.9"/>` +
    // Luminous turquoise HUD ring & cardinal ticks
    `<circle cx="24" cy="24" r="6.8" stroke="#22d3ee" stroke-opacity="0.32" stroke-width="1.6"/>` +
    `<path d="M24 17.2A6.8 6.8 0 1 1 17.6 26.4" stroke="#22d3ee" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M24 16.4V18M24 30V31.6M16.4 24H18M30 24H31.6" stroke="#67e8f9" stroke-width="1.1" stroke-linecap="round"/>` +
    // Crisp gold clock hands & crystal glass sheen
    `<path d="M24 24V19.6M24 24L28.2 26.2" stroke="#facc15" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="24" r="1.5" fill="#fef08a"/>` +
    `<path d="M17.8 20.6C19 18.2 21.4 17 24 17" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.2" stroke-linecap="round"/>` +
    // Front sweep of glowing orbital haste ring + speed tip
    `<path d="M7.4 27.6C9.4 34.4 22.8 35.6 34 29.2C38.6 26.6 41.2 22.6 40.6 19" stroke="url(#bi-smartwatch-orb)" stroke-width="2.1" stroke-linecap="round"/>` +
    `<path d="M37.6 19.6L41 18.2L41.4 21.8" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`
  ),

  // 15. Rubber Duck — Iconic bright golden-yellow rubber duck wearing a mini cyan dev headset, radiating soft teal mana ripples
  rubber_duck: emblem(
    'rubber_duck',
    { bg0: '#07212c', bg1: '#0a1628', glow0: '#22d3ee', glow1: '#facc15', rim0: '#fef08a', rim1: '#22d3ee', rim2: '#0e7490' },
    `<linearGradient id="bi-rubber_duck-bdy" x1="12" y1="12" x2="34" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#facc15"/><stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-rubber_duck-bil" x1="32" y1="18" x2="41" y2="23" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fdba74"/><stop offset="50%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-rubber_duck-hs" x1="21" y1="14" x2="28" y2="22" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a5f3fc"/><stop offset="50%" stop-color="#22d3ee"/><stop offset="100%" stop-color="#0e7490"/>` +
    `</linearGradient>`,
    // Concentric luminous teal mana ripples
    `<ellipse cx="23.5" cy="36.8" rx="17.2" ry="4.4" stroke="#22d3ee" stroke-opacity="0.45" stroke-width="1.3"/>` +
    `<ellipse cx="23.5" cy="36.6" rx="12.6" ry="3.1" fill="#06b6d4" fill-opacity="0.16" stroke="#67e8f9" stroke-opacity="0.72" stroke-width="1.2"/>` +
    // Rubber duck body & tail
    `<path d="M9.4 26.8C10.8 24.8 13.6 25.4 16 26.4C19.6 25 25 25 29.4 26.6C34 28.2 35.8 31.8 34 35.2C32 38 26.6 38.8 21.4 38.8C14.6 38.8 9.2 36 9.4 30.8C9.5 29 8.8 28 9.4 26.8Z" fill="url(#bi-rubber_duck-bdy)" stroke="#3d2204" stroke-width="1.25" stroke-linejoin="round"/>` +
    // Sculpted duck wing
    `<path d="M15.2 29.6C18.8 28.6 24.8 29.2 26.6 32.4C24.8 35.4 17.8 36 14.8 33.4C13.8 32.2 14 30.2 15.2 29.6Z" fill="#fde047" stroke="#b45309" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M16.8 31.2C19.4 30.6 22.4 31 24 32.2" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.1" stroke-linecap="round"/>` +
    // Duck bill & sunny golden head
    `<path d="M33.2 18.4C36.8 18.4 40.6 19.4 40.6 21C40.6 22.6 36.8 23.4 32.8 23C31.8 21.8 32 19.4 33.2 18.4Z" fill="url(#bi-rubber_duck-bil)" stroke="#431407" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<circle cx="27" cy="18.6" r="7.8" fill="url(#bi-rubber_duck-bdy)" stroke="#3d2204" stroke-width="1.25"/>` +
    `<path d="M23.5 13.4C25.4 12.2 27.8 12.2 29.8 13.4" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.4" stroke-linecap="round"/>` +
    // Glossy eye
    `<circle cx="30.6" cy="17.2" r="1.6" fill="#0f172a"/>` +
    `<circle cx="31.1" cy="16.6" r="0.55" fill="#ffffff"/>` +
    // Mini cyan dev headset (headband, glowing earcup, boom mic)
    `<path d="M20.6 17.6C20.2 11.2 24.6 9.2 29.8 10.6" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round"/>` +
    `<path d="M20.6 17.6C20.2 11.2 24.6 9.2 29.8 10.6" stroke="#67e8f9" stroke-width="1" stroke-linecap="round"/>` +
    `<ellipse cx="24.2" cy="18.8" rx="3.1" ry="3.7" fill="url(#bi-rubber_duck-hs)" stroke="#082032" stroke-width="1.15"/>` +
    `<ellipse cx="24.2" cy="18.8" rx="1.4" ry="1.8" stroke="#ecfeff" stroke-width="0.95"/>` +
    `<path d="M25.4 21.8C28.2 24.4 32.8 24.6 35.4 23.4" stroke="#1e293b" stroke-width="1.7" stroke-linecap="round"/>` +
    `<circle cx="35.6" cy="23.3" r="1.4" fill="#22d3ee" stroke="#082032" stroke-width="0.75"/>` +
    `<circle cx="11.2" cy="15.4" r="1.2" fill="#67e8f9"/>`
  ),

  // 16. Team Lunch — Rich multi-compartment bento lunch box with vibrant salmon-orange, emerald greens, rice white & healing aura
  team_lunch: emblem(
    'team_lunch',
    { bg0: '#062218', bg1: '#111815', glow0: '#22c55e', glow1: '#fde047', rim0: '#86efac', rim1: '#fb923c', rim2: '#15803d' },
    `<linearGradient id="bi-team_lunch-box" x1="7" y1="13" x2="41" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ef4444"/><stop offset="50%" stop-color="#991b1b"/><stop offset="100%" stop-color="#450a0a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-team_lunch-slm" x1="25" y1="16" x2="38" y2="26" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fed7aa"/><stop offset="48%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ea580c"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-team_lunch-veg" x1="10" y1="27" x2="23" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#86efac"/><stop offset="48%" stop-color="#22c55e"/><stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-team_lunch-egg" x1="25" y1="27" x2="38" y2="37" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#fde047"/><stop offset="100%" stop-color="#d97706"/>` +
    `</linearGradient>`,
    // Rising healing aura wisps & sparkles
    `<path d="M13.5 11.4C12.8 9.2 15.2 8.4 14.4 6.2M20.5 11C19.8 8.8 22.2 8 21.4 5.8" stroke="#86efac" stroke-opacity="0.78" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M10.2 8.4L10.8 7L11.4 8.4L12.8 9L11.4 9.6L10.8 11L10.2 9.6L8.8 9Z" fill="#fde047"/>` +
    // Shadow beneath bento box
    `<rect x="8.8" y="15.2" width="33" height="26.2" rx="4.2" fill="#030807" opacity="0.6"/>` +
    // Lacquered bento box casing & inner obsidian tray
    `<rect x="7.4" y="13.2" width="33.2" height="26.4" rx="4.2" fill="url(#bi-team_lunch-box)" stroke="#1a0606" stroke-width="1.3"/>` +
    `<rect x="9.4" y="15.2" width="29.2" height="22.4" rx="2.6" fill="#0f172a"/>` +
    // Top-left: Fluffy white sushi rice + umeboshi plum + sesame
    `<rect x="10.4" y="16.2" width="12.8" height="9.6" rx="1.6" fill="#f8fafc"/>` +
    `<path d="M11.6 18.2C14.5 16.8 19.2 16.8 22 18.2" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>` +
    `<circle cx="16.8" cy="21" r="2.2" fill="#ef4444" stroke="#991b1b" stroke-width="0.7"/>` +
    `<circle cx="16.2" cy="20.4" r="0.65" fill="#fecaca"/>` +
    `<circle cx="12.8" cy="19.6" r="0.6" fill="#334155"/><circle cx="20.6" cy="22.8" r="0.6" fill="#334155"/>` +
    // Top-right: Vibrant seared salmon fillets
    `<rect x="24.8" y="16.2" width="12.8" height="9.6" rx="1.6" fill="#1e293b"/>` +
    `<rect x="25.6" y="17.2" width="11.2" height="3.6" rx="1.4" fill="url(#bi-team_lunch-slm)" stroke="#7c2d12" stroke-width="0.75"/>` +
    `<rect x="25.6" y="21.4" width="11.2" height="3.6" rx="1.4" fill="url(#bi-team_lunch-slm)" stroke="#7c2d12" stroke-width="0.75"/>` +
    `<path d="M27.8 17.6L29.2 20.4M31.6 17.6L33 20.4M27.8 21.8L29.2 24.6M31.6 21.8L33 24.6" stroke="#fff7ed" stroke-opacity="0.75" stroke-width="0.9" stroke-linecap="round"/>` +
    // Bottom-left: Emerald greens & broccoli florets
    `<rect x="10.4" y="27.2" width="12.8" height="9.4" rx="1.6" fill="#064e3b"/>` +
    `<circle cx="14.2" cy="31.2" r="3" fill="url(#bi-team_lunch-veg)" stroke="#052e16" stroke-width="0.7"/>` +
    `<circle cx="19.2" cy="31" r="2.8" fill="url(#bi-team_lunch-veg)" stroke="#052e16" stroke-width="0.7"/>` +
    `<circle cx="16.8" cy="33.8" r="2.6" fill="url(#bi-team_lunch-veg)" stroke="#052e16" stroke-width="0.7"/>` +
    `<circle cx="13.5" cy="30.2" r="0.9" fill="#dcfce7" opacity="0.8"/>` +
    // Bottom-right: Golden rolled tamago omelet
    `<rect x="24.8" y="27.2" width="12.8" height="9.4" rx="1.6" fill="#422006"/>` +
    `<rect x="25.8" y="28.2" width="5" height="7.4" rx="1.5" fill="url(#bi-team_lunch-egg)" stroke="#78350f" stroke-width="0.75"/>` +
    `<rect x="31.6" y="28.2" width="5" height="7.4" rx="1.5" fill="url(#bi-team_lunch-egg)" stroke="#78350f" stroke-width="0.75"/>` +
    `<path d="M27.2 29.6V34.2M33 29.6V34.2" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.9" stroke-linecap="round"/>` +
    // Lacquered chopsticks resting on top-right
    `<path d="M26.5 8.6L42.2 13.8" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M25.2 11L41.4 16.4" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M36.8 12L42.2 13.8M36 14.6L41.4 16.4" stroke="#dc2626" stroke-width="2.1" stroke-linecap="round"/>`
  ),

  // 17. RGB Mechanical Keyboard — Perspective-angled dark mechanical keyboard blazing with vivid rainbow RGB keycap glow
  rgb_keyboard: emblem(
    'rgb_keyboard',
    { bg0: '#1f0921', bg1: '#0c0c20', glow0: '#ff4fa3', glow1: '#22d3ee', rim0: '#ff4fa3', rim1: '#fbbf24', rim2: '#22d3ee' },
    `<linearGradient id="bi-rgb_keyboard-rgb" x1="6" y1="24" x2="42" y2="24" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#ff3b5c"/><stop offset="28%" stop-color="#fbbf24"/><stop offset="56%" stop-color="#22d3ee"/><stop offset="80%" stop-color="#a855f7"/><stop offset="100%" stop-color="#ff4fa3"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-rgb_keyboard-dck" x1="8" y1="14" x2="40" y2="36" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#334155"/><stop offset="52%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090e1a"/>` +
    `</linearGradient>`,
    // Vivid rainbow underglow halo
    `<ellipse cx="24" cy="35.6" rx="18.6" ry="5.2" fill="url(#bi-rgb_keyboard-rgb)" opacity="0.45"/>` +
    // Coiled USB cable exiting top center
    `<path d="M24 14.2C24 10.6 26.8 9.2 30.2 8.8" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/>` +
    // Perspective keyboard deck & 3D front chin
    `<path d="M9.2 14.4H38.8L43.2 32.8H4.8L9.2 14.4Z" fill="url(#bi-rgb_keyboard-dck)" stroke="#090c14" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M4.8 32.8H43.2L41.8 36.8H6.2L4.8 32.8Z" fill="#0f172a" stroke="#090c14" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M7.2 34.8H40.8" stroke="url(#bi-rgb_keyboard-rgb)" stroke-width="1.8" stroke-linecap="round"/>` +
    // Blazing rainbow RGB backlight bed under keycaps
    `<path d="M10.8 16.4H37.2L40.6 30.8H7.4L10.8 16.4Z" fill="url(#bi-rgb_keyboard-rgb)"/>` +
    // Perspective mechanical keycap grid (dark caps letting vivid RGB glow blaze between every key)
    // Row 1
    `<rect x="11.6" y="17.2" width="3.8" height="2.4" rx="0.6" fill="#111827"/>` +
    `<rect x="16.4" y="17.2" width="3.8" height="2.4" rx="0.6" fill="#111827"/>` +
    `<rect x="21.2" y="17.2" width="3.8" height="2.4" rx="0.6" fill="#111827"/>` +
    `<rect x="26" y="17.2" width="3.8" height="2.4" rx="0.6" fill="#111827"/>` +
    `<rect x="30.8" y="17.2" width="5.4" height="2.4" rx="0.6" fill="#111827"/>` +
    // Row 2
    `<rect x="10.6" y="20.6" width="4.4" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="16" y="20.6" width="4" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="21" y="20.6" width="4" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="26" y="20.6" width="4" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="31" y="20.6" width="6.2" height="2.6" rx="0.6" fill="#111827"/>` +
    // Row 3
    `<rect x="9.6" y="24.2" width="5" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="15.6" y="24.2" width="4.2" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="20.8" y="24.2" width="4.2" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="26" y="24.2" width="4.2" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="31.2" y="24.2" width="7" height="2.6" rx="0.6" fill="#111827"/>` +
    // Row 4 (modifiers + wide RGB spacebar)
    `<rect x="8.6" y="27.8" width="5.4" height="2.6" rx="0.6" fill="#111827"/>` +
    `<rect x="15.2" y="27.8" width="17.6" height="2.6" rx="0.7" fill="#111827"/>` +
    `<rect x="34" y="27.8" width="5.4" height="2.6" rx="0.6" fill="#111827"/>` +
    // Glowing top-legend highlights on keycaps + metallic deck gleam
    `<path d="M16.8 29.1H31.2" stroke="url(#bi-rgb_keyboard-rgb)" stroke-width="0.95" stroke-linecap="round"/>` +
    `<path d="M10.8 15.2H22.5" stroke="#ffffff" stroke-opacity="0.62" stroke-width="1" stroke-linecap="round"/>` +
    `<path d="M37.4 10.6L38 9.2L38.6 10.6L40 11.2L38.6 11.8L38 13.2L37.4 11.8L36 11.2Z" fill="#ff4fa3"/>` +
    `<circle cx="10.2" cy="11.2" r="1.2" fill="#fbbf24"/>`
  ),

  // 18. Second Monitor — Twin angled widescreen code monitors side-by-side displaying amber & cyan syntax bars on metallic dual-arm stand
  second_monitor: emblem(
    'second_monitor',
    { bg0: '#1d1012', bg1: '#091826', glow0: '#fb923c', glow1: '#38bdf8', rim0: '#fb923c', rim1: '#cbd5e1', rim2: '#38bdf8' },
    `<linearGradient id="bi-second_monitor-std" x1="16" y1="26" x2="32" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#e2e8f0"/><stop offset="50%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-second_monitor-bzl" x1="5" y1="12" x2="43" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#475569"/><stop offset="50%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-second_monitor-scL" x1="6" y1="14" x2="22" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#2b140c"/><stop offset="100%" stop-color="#10080d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-second_monitor-scR" x1="26" y1="14" x2="42" y2="28" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#082036"/><stop offset="100%" stop-color="#070e1c"/>` +
    `</linearGradient>`,
    `<ellipse cx="24" cy="40.2" rx="12" ry="2.3" fill="#03070e" opacity="0.62"/>` +
    // Metallic dual-arm stand & heavy desk base
    `<path d="M13.5 26.8L24 31.4L34.5 26.8" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M13.5 26.8L24 31.4L34.5 26.8" stroke="url(#bi-second_monitor-std)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<rect x="22.4" y="30" width="3.2" height="7.4" fill="url(#bi-second_monitor-std)" stroke="#0f172a" stroke-width="0.9"/>` +
    `<path d="M15.4 39.6L17.4 36.6H30.6L32.6 39.6H15.4Z" fill="url(#bi-second_monitor-std)" stroke="#0f172a" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M18.2 37.6H29.8" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.9" stroke-linecap="round"/>` +
    // Left angled widescreen monitor (amber code syntax)
    `<path d="M5 12L22.8 15V30.4L5 28.4V12Z" fill="url(#bi-second_monitor-bzl)" stroke="#090e1a" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M6.6 13.8L21.3 16.3V28.6L6.6 26.9V13.8Z" fill="url(#bi-second_monitor-scL)"/>` +
    `<path d="M8.2 16.4L14.4 17.4M8.2 19.2L18.6 20.8M9.8 22L16.4 23M8.2 24.6L13.2 25.3" stroke="#fb923c" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M15.8 17.6L19.6 18.2M17.8 23.2L19.8 23.5" stroke="#fde047" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M7.4 14.6L13.2 15.6L7.4 21.8Z" fill="#ffffff" opacity="0.16"/>` +
    `<circle cx="20.4" cy="29.4" r="0.7" fill="#fb923c"/>` +
    // Right angled widescreen monitor (cyan code syntax)
    `<path d="M25.2 15L43 12V28.4L25.2 30.4V15Z" fill="url(#bi-second_monitor-bzl)" stroke="#090e1a" stroke-width="1.25" stroke-linejoin="round"/>` +
    `<path d="M26.7 16.3L41.4 13.8V26.9L26.7 28.6V16.3Z" fill="url(#bi-second_monitor-scR)"/>` +
    `<path d="M28.4 18.4L34.6 17.3M28.4 21L38.8 19.2M30 23.4L36.8 22.2M28.4 26L34 25" stroke="#38bdf8" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M36 17.1L39.8 16.4M35.4 24.8L39.6 24.1" stroke="#a78bfa" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M27.4 17.1L33.4 16.1L27.4 23.2Z" fill="#ffffff" opacity="0.16"/>` +
    `<circle cx="27.6" cy="29.4" r="0.7" fill="#38bdf8"/>`
  ),

  // 19. Energy Drink Crate — Glowing lime-and-cyan 4-pack of crackling neon energy drink cans with golden bolt crest
  energy_crate: emblem(
    'energy_crate',
    { bg0: '#0a2110', bg1: '#061c26', glow0: '#84cc16', glow1: '#22d3ee', rim0: '#d9f99d', rim1: '#84cc16', rim2: '#22d3ee' },
    `<linearGradient id="bi-energy_crate-lm" x1="9" y1="14" x2="22" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#d9f99d"/><stop offset="48%" stop-color="#84cc16"/><stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-energy_crate-cy" x1="26" y1="14" x2="39" y2="30" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#a5f3fc"/><stop offset="48%" stop-color="#22d3ee"/><stop offset="100%" stop-color="#0e7490"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-energy_crate-ld" x1="10" y1="10" x2="38" y2="16" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f8fafc"/><stop offset="55%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-energy_crate-cr" x1="8" y1="25" x2="40" y2="40" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#334155"/><stop offset="55%" stop-color="#1e293b"/><stop offset="100%" stop-color="#0a101b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-energy_crate-blt" x1="20" y1="26" x2="29" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#fde047"/><stop offset="100%" stop-color="#f59e0b"/>` +
    `</linearGradient>`,
    `<ellipse cx="24" cy="40.6" rx="15.4" ry="2.4" fill="#03080a" opacity="0.62"/>` +
    // Crackling neon electricity sparks above crate
    `<path d="M9.5 11.4L12.4 9.2L11.6 7.4M38.5 11.4L35.6 9.2L36.4 7.4" stroke="#a3e635" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Back row: 2 taller neon cans peeking behind
    `<rect x="13.8" y="10.4" width="9.2" height="16" rx="2.2" fill="url(#bi-energy_crate-cy)" stroke="#081b24" stroke-width="1.15"/>` +
    `<ellipse cx="18.4" cy="10.8" rx="4.4" ry="1.5" fill="url(#bi-energy_crate-ld)" stroke="#1e293b" stroke-width="0.9"/>` +
    `<rect x="25" y="10.4" width="9.2" height="16" rx="2.2" fill="url(#bi-energy_crate-lm)" stroke="#0c200f" stroke-width="1.15"/>` +
    `<ellipse cx="29.6" cy="10.8" rx="4.4" ry="1.5" fill="url(#bi-energy_crate-ld)" stroke="#1e293b" stroke-width="0.9"/>` +
    // Front row: 2 hero neon energy drink tallboys
    `<rect x="9.6" y="14.2" width="11.6" height="17.5" rx="2.5" fill="url(#bi-energy_crate-lm)" stroke="#0a1f0e" stroke-width="1.25"/>` +
    `<ellipse cx="15.4" cy="14.6" rx="5.5" ry="1.8" fill="url(#bi-energy_crate-ld)" stroke="#1e293b" stroke-width="0.95"/>` +
    `<path d="M12.2 17.6V24.6" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.6" stroke-linecap="round"/>` +
    `<rect x="26.8" y="14.2" width="11.6" height="17.5" rx="2.5" fill="url(#bi-energy_crate-cy)" stroke="#071d29" stroke-width="1.25"/>` +
    `<ellipse cx="32.6" cy="14.6" rx="5.5" ry="1.8" fill="url(#bi-energy_crate-ld)" stroke="#1e293b" stroke-width="0.95"/>` +
    `<path d="M29.4 17.6V24.6" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.6" stroke-linecap="round"/>` +
    // Heavy tactical 4-pack carrier crate
    `<path d="M7.4 25H40.6L39 38.4C38.8 39.8 37.6 40.5 36.2 40.5H11.8C10.4 40.5 9.2 39.8 9 38.4L7.4 25Z" fill="url(#bi-energy_crate-cr)" stroke="#090f18" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M8.8 26.2H39.2" stroke="#a3e635" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M11 32.8H16.6M31.4 32.8H37" stroke="#22d3ee" stroke-opacity="0.72" stroke-width="1.5" stroke-linecap="round"/>` +
    // Centered golden bolt shield crest
    `<polygon points="24,25.4 29.8,28.4 29.8,36.4 24,39.4 18.2,36.4 18.2,28.4" fill="#0b1520" stroke="#84cc16" stroke-width="1.15" stroke-linejoin="round"/>` +
    `<path d="M25.4 27.2L20.4 33H23.8L22.6 37.8L27.8 31.8H24.4L25.4 27.2Z" fill="url(#bi-energy_crate-blt)" stroke="#451a03" stroke-width="0.85" stroke-linejoin="round"/>`
  ),

  // 20. Git Blame Gauntlet — Heavy crimson-and-gunmetal cybernetic power gauntlet clenched with glowing scarlet execution claws
  gauntlet: emblem(
    'gauntlet',
    { bg0: '#28060a', bg1: '#11060b', glow0: '#dc2626', glow1: '#f97316', rim0: '#fde047', rim1: '#dc2626', rim2: '#334155' },
    `<linearGradient id="bi-gauntlet-arm" x1="12" y1="16" x2="35" y2="35" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#f97316"/><stop offset="44%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-gauntlet-mtl" x1="12" y1="24" x2="35" y2="41" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#94a3b8"/><stop offset="50%" stop-color="#475569"/><stop offset="100%" stop-color="#1e293b"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-gauntlet-clw" x1="24" y1="6" x2="24" y2="20" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef9c3"/><stop offset="36%" stop-color="#fde047"/><stop offset="72%" stop-color="#f97316"/><stop offset="100%" stop-color="#dc2626"/>` +
    `</linearGradient>`,
    // Fiery execution slash aura behind claws
    `<path d="M13 15L19 6.5M23 14.5L26.5 5.5M32.5 16L36.5 8" stroke="#f97316" stroke-opacity="0.45" stroke-width="3.6" stroke-linecap="round"/>` +
    // Three glowing scarlet-gold execution claws erupting from knuckles
    `<path d="M14.4 18.2L15.4 7.4L19.6 17.6Z" fill="url(#bi-gauntlet-clw)" stroke="#450a0a" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M21.4 17.2L24.4 5.6L27.2 17.2Z" fill="url(#bi-gauntlet-clw)" stroke="#450a0a" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M28.6 17.8L33.4 7.8L33.8 18.6Z" fill="url(#bi-gauntlet-clw)" stroke="#450a0a" stroke-width="1" stroke-linejoin="round"/>` +
    // Cast shadow
    `<ellipse cx="24" cy="40.8" rx="12" ry="2.2" fill="#050205" opacity="0.64"/>` +
    // Heavy gunmetal armored wrist cuff / vambrace
    `<path d="M14.6 32.8H33.4L34.8 40.6H13.2L14.6 32.8Z" fill="url(#bi-gauntlet-mtl)" stroke="#090b12" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M15.6 36.2H32.4" stroke="#f97316" stroke-width="1.6" stroke-linecap="round"/>` +
    // Clenched crimson cybernetic power fist
    `<path d="M12.4 21.8C12.4 18.2 15.6 16.6 24 16.6C32.4 16.6 35.6 18.2 35.6 21.8L34.2 33.2H13.8L12.4 21.8Z" fill="url(#bi-gauntlet-arm)" stroke="#1a0508" stroke-width="1.3" stroke-linejoin="round"/>` +
    // Segmented armored knuckle plates
    `<path d="M18.2 17V24.2M24 16.8V24.4M29.8 17V24.2" stroke="#1a0508" stroke-width="1.35"/>` +
    `<path d="M13.6 24H34.4" stroke="#450a0a" stroke-width="1.3"/>` +
    `<path d="M14.6 19.2H17M20 18.8H22.6M25.6 18.8H28.2M31.2 19.2H33.4" stroke="#fde047" stroke-opacity="0.82" stroke-width="1.2" stroke-linecap="round"/>` +
    // Heavy gunmetal thumb guard clamping across lower-left
    `<path d="M11.6 26C11.6 24 14.4 23.2 18.6 23.6L23.4 24.8C25.2 25.4 25 28.8 22.8 29.6L14.6 30.2C12.4 30.2 11.4 28.2 11.6 26Z" fill="url(#bi-gauntlet-mtl)" stroke="#090b12" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M13.8 25.4L21.4 26.2" stroke="#e2e8f0" stroke-opacity="0.72" stroke-width="1.1" stroke-linecap="round"/>` +
    // Incandescent execution power core gem on back of fist
    `<circle cx="28.6" cy="28.6" r="3.1" fill="#fde047" stroke="#7f1d1d" stroke-width="1.2"/>` +
    `<circle cx="28.6" cy="28.6" r="1.4" fill="#ffffff"/>`
  ),

  // 21. Kanban Board — Golden-framed 3-column tactical Kanban board with glowing amber, emerald & cyan task cards + metallic shield trim
  kanban: emblem(
    'kanban',
    { bg0: '#1f1509', bg1: '#0c1724', glow0: '#f59e0b', glow1: '#38bdf8', rim0: '#fef08a', rim1: '#f59e0b', rim2: '#334155' },
    `<linearGradient id="bi-kanban-gld" x1="6" y1="8" x2="42" y2="39" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-kanban-slt" x1="7" y1="11" x2="41" y2="38" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#334155"/><stop offset="55%" stop-color="#1e293b"/><stop offset="100%" stop-color="#0f172a"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-kanban-amb" x1="10" y1="18" x2="17" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-kanban-cyn" x1="20" y1="18" x2="28" y2="34" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#bae6fd"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/>` +
    `</linearGradient>` +
    `<linearGradient id="bi-kanban-grn" x1="31" y1="18" x2="38" y2="32" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0%" stop-color="#bbf7d0"/><stop offset="55%" stop-color="#22c55e"/><stop offset="100%" stop-color="#15803d"/>` +
    `</linearGradient>`,
    `<rect x="7.8" y="13.2" width="35" height="27.2" rx="3.4" fill="#04070d" opacity="0.62"/>` +
    // Heavy golden-framed tactical Kanban board
    `<rect x="6.5" y="11" width="35" height="27.2" rx="3.4" fill="url(#bi-kanban-slt)" stroke="url(#bi-kanban-gld)" stroke-width="2.2"/>` +
    // Top central metallic shield crest clasp
    `<path d="M24 6.6L28.6 8.4V11.8C28.6 13.6 26.6 15 24 15.8C21.4 15 19.4 13.6 19.4 11.8V8.4L24 6.6Z" fill="url(#bi-kanban-gld)" stroke="#3b1d06" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M24 8.6L26.6 9.6V11.6C26.6 12.6 25.4 13.4 24 14C22.6 13.4 21.4 12.6 21.4 11.6V9.6L24 8.6Z" fill="#334155"/>` +
    `<circle cx="24" cy="11.2" r="1.1" fill="#fef08a"/>` +
    // 3 tactical column tracks
    `<rect x="9.2" y="16.2" width="8.6" height="19.4" rx="1.4" fill="#09111f"/>` +
    `<rect x="19.7" y="16.2" width="8.6" height="19.4" rx="1.4" fill="#09111f"/>` +
    `<rect x="30.2" y="16.2" width="8.6" height="19.4" rx="1.4" fill="#09111f"/>` +
    // Column 1 (To Do): Glowing amber task cards
    `<rect x="10.4" y="17.8" width="6.2" height="5.2" rx="1.1" fill="url(#bi-kanban-amb)"/>` +
    `<rect x="10.4" y="24.4" width="6.2" height="4.8" rx="1.1" fill="url(#bi-kanban-amb)"/>` +
    `<path d="M11.6 19.8H15.4M11.6 21.4H14.2M11.6 26.8H15.2" stroke="#451a03" stroke-width="1" stroke-linecap="round"/>` +
    // Column 2 (Doing): Glowing cyan active task cards
    `<rect x="20.9" y="17.8" width="6.2" height="6" rx="1.1" fill="url(#bi-kanban-cyn)"/>` +
    `<rect x="20.9" y="25.2" width="6.2" height="6.4" rx="1.1" fill="url(#bi-kanban-cyn)"/>` +
    `<path d="M22.1 20H25.9M22.1 21.8H24.7M22.1 27.6H25.9M22.1 29.4H24.5" stroke="#082f49" stroke-width="1" stroke-linecap="round"/>` +
    // Column 3 (Done): Glowing emerald completed task cards with crisp checkmarks
    `<rect x="31.4" y="17.8" width="6.2" height="5.2" rx="1.1" fill="url(#bi-kanban-grn)"/>` +
    `<rect x="31.4" y="24.4" width="6.2" height="5.2" rx="1.1" fill="url(#bi-kanban-grn)"/>` +
    `<path d="M32.8 20.5L34.1 21.7L36.2 19.3M32.8 27.1L34.1 28.3L36.2 25.9" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Metallic shield corner rivets & bottom lip highlight
    `<circle cx="8.6" cy="13.2" r="0.9" fill="#fef08a"/><circle cx="39.4" cy="13.2" r="0.9" fill="#fef08a"/>` +
    `<circle cx="8.6" cy="36" r="0.9" fill="#f59e0b"/><circle cx="39.4" cy="36" r="0.9" fill="#f59e0b"/>` +
    `<path d="M10.5 12H18M30 12H37.5" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.9" stroke-linecap="round"/>` +
    `<path d="M18.5 38.2H29.5" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round"/>`
  ),
};

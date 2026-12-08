// src/ui/VersionBadge.js — Global bottom-left version watermark across all 2D and 3D game screens.
// Idempotent: calling mountVersionBadge() multiple times returns the same element on window.__bsVersion.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { GAME_VERSION, GAME_VERSION_LABEL } from '../../shared/version.js';

export function mountVersionBadge() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (window.__bsVersion) return window.__bsVersion;

  const badge = document.createElement('div');
  badge.id = 'bs-version-badge';
  badge.dataset.version = GAME_VERSION;
  badge.textContent = GAME_VERSION_LABEL;
  badge.style.cssText = [
    'position: fixed',
    'left: calc(8px + env(safe-area-inset-left, 0px))',
    'bottom: calc(5px + env(safe-area-inset-bottom, 0px))',
    'z-index: 9501',
    'pointer-events: none',
    'user-select: none',
    'font: 600 10px/1 Consolas, "Courier New", monospace',
    'color: rgba(188, 210, 228, 0.56)',
    'text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85)',
    'letter-spacing: 0.4px',
  ].join(';');

  const attach = () => {
    if (!badge.isConnected && document.body) document.body.appendChild(badge);
  };
  if (document.body) attach();
  else window.addEventListener('DOMContentLoaded', attach, { once: true });

  window.__bsVersion = { version: GAME_VERSION, label: GAME_VERSION_LABEL, el: badge };
  return window.__bsVersion;
}

// src/core/WebShortcutGuard.js - Web-game browser shortcut guard, Fullscreen Keyboard Lock,
// and active-match beforeunload protection.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
//
// Browser security note:
// Outside Fullscreen mode, Chromium/Firefox reserve Ctrl+W / Ctrl+T / Ctrl+N / Ctrl+Tab / Alt+F4
// before keydown reaches JS. This guard:
//   1. Cancels all interceptable browser shortcuts (Ctrl+R/S/P/F/G/D/A/H/J/K/L/U/O/E/Q/B/zoom,
//      Alt+Left/Right/menu-steal, F1/F3/F5/F6/F7/F10, Tab, Backspace, Space/Arrows, Ctrl+Wheel,
//      contextmenu) via preventDefault() WITHOUT stopPropagation() so game handlers still run.
//   2. Automatically engages Chromium's Keyboard Lock API (`navigator.keyboard.lock`) in Fullscreen
//      mode so Ctrl+W / Ctrl+T / Ctrl+N / Ctrl+Tab route to the game instead of closing tabs.
//   3. Installs a `beforeunload` confirmation while an active match is running so accidental
//      Ctrl+W outside Fullscreen prompts instead of silently closing the tab.

const FULLSCREEN_LOCK_KEYS = [
  'KeyW', 'KeyQ', 'KeyE', 'KeyR',
  'KeyT', 'KeyN', 'KeyD', 'KeyF',
  'KeyP', 'KeyS', 'KeyA', 'KeyB',
  'KeyG', 'Tab', 'Escape',
];

const BLOCKED_CTRL_CODES = new Set([
  'KeyW', 'KeyQ', 'KeyE', 'KeyR',
  'KeyS', 'KeyP', 'KeyF', 'KeyG',
  'KeyD', 'KeyA', 'KeyB', 'KeyH',
  'KeyJ', 'KeyK', 'KeyL', 'KeyO',
  'KeyU', 'KeyT', 'KeyN',
  'Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4',
  'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9',
  'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6',
  'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract',
  'Tab',
]);

const BLOCKED_TYPING_CTRL_CODES = new Set([
  'KeyR', 'KeyS', 'KeyP', 'KeyW',
]);

const BLOCKED_FN_CODES = new Set([
  'F1', 'F3', 'F5', 'F6', 'F7', 'F10',
]);

const BLOCKED_NAV_CODES = new Set([
  'Tab', 'Backspace', 'Space',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'PageUp', 'PageDown',
]);

const BLOCKED_ALT_CODES = new Set([
  'AltLeft', 'AltRight',
  'ArrowLeft', 'ArrowRight',
  'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyD', 'KeyF',
  'KeyA', 'KeyS', 'KeyG', 'KeyT', 'KeyP', 'KeyB',
]);

function isTypingTarget(el) {
  if (!el || typeof el !== 'object') return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return false;
}

export function isFullscreenActive() {
  if (typeof document === 'undefined') return false;
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

export async function toggleGameFullscreen(targetEl = null) {
  if (typeof document === 'undefined') return false;
  try {
    if (isFullscreenActive()) {
      if (typeof document.exitFullscreen === 'function') await document.exitFullscreen();
      else if (typeof document.webkitExitFullscreen === 'function') document.webkitExitFullscreen();
      return false;
    }
    const el = targetEl || document.documentElement;
    if (el && typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' });
      return true;
    }
    if (el && typeof el.webkitRequestFullscreen === 'function') {
      el.webkitRequestFullscreen();
      return true;
    }
  } catch (_) {
    // Fullscreen can be rejected if not triggered by user gesture or disallowed by iframe policy.
  }
  return isFullscreenActive();
}

export function installWebShortcutGuard({ isMatchActive = () => true, onFullscreenChange = null } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      dispose() {},
      toggleFullscreen: toggleGameFullscreen,
      isFullscreen: () => false,
    };
  }

  let disposed = false;

  const syncKeyboardLock = () => {
    if (disposed) return;
    const kb = navigator && navigator.keyboard;
    const fs = isFullscreenActive();
    if (kb) {
      try {
        if (fs && typeof kb.lock === 'function') {
          const p = kb.lock(FULLSCREEN_LOCK_KEYS);
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } else if (!fs && typeof kb.unlock === 'function') {
          kb.unlock();
        }
      } catch (_) { /* unsupported browser or policy */ }
    }
    if (typeof onFullscreenChange === 'function') {
      try { onFullscreenChange(fs); } catch (_) { /* ignore */ }
    }
  };

  const onKeyDown = (ev) => {
    if (disposed) return;
    const code = ev.code || '';
    const ctrlOrMeta = !!(ev.ctrlKey || ev.metaKey);

    // Always allow F11 (Fullscreen toggle), F12 and Ctrl+Shift+I/J/C (DevTools).
    if (code === 'F11' || code === 'F12') return;
    if (ctrlOrMeta && ev.shiftKey && (code === 'KeyI' || code === 'KeyJ' || code === 'KeyC')) return;

    const typing = isTypingTarget(ev.target) || isTypingTarget(document.activeElement);
    if (typing) {
      if (code === 'F5') { ev.preventDefault(); return; }
      if (ctrlOrMeta && BLOCKED_TYPING_CTRL_CODES.has(code)) { ev.preventDefault(); return; }
      if (ev.altKey && (code === 'ArrowLeft' || code === 'ArrowRight')) { ev.preventDefault(); return; }
      return;
    }

    if (ctrlOrMeta && BLOCKED_CTRL_CODES.has(code)) {
      ev.preventDefault();
      return;
    }
    if (ev.altKey && BLOCKED_ALT_CODES.has(code)) {
      ev.preventDefault();
      return;
    }
    if (BLOCKED_FN_CODES.has(code)) {
      ev.preventDefault();
      return;
    }
    if (!ctrlOrMeta && !ev.altKey && BLOCKED_NAV_CODES.has(code)) {
      ev.preventDefault();
    }
  };

  const onWheel = (ev) => {
    if (disposed) return;
    if (ev.ctrlKey || ev.metaKey) ev.preventDefault();
  };

  const onContextMenu = (ev) => {
    if (disposed) return;
    if (isTypingTarget(ev.target)) return;
    ev.preventDefault();
  };

  const onBeforeUnload = (ev) => {
    if (disposed) return;
    let active = false;
    try { active = !!isMatchActive(); } catch (_) { active = false; }
    if (active) {
      ev.preventDefault();
      ev.returnValue = '';
    }
  };

  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('wheel', onWheel, { passive: false, capture: true });
  window.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('beforeunload', onBeforeUnload);
  document.addEventListener('fullscreenchange', syncKeyboardLock);
  document.addEventListener('webkitfullscreenchange', syncKeyboardLock);
  syncKeyboardLock();

  return {
    toggleFullscreen: toggleGameFullscreen,
    isFullscreen: isFullscreenActive,
    dispose() {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('wheel', onWheel, { passive: false, capture: true });
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('fullscreenchange', syncKeyboardLock);
      document.removeEventListener('webkitfullscreenchange', syncKeyboardLock);
      try {
        if (navigator && navigator.keyboard && typeof navigator.keyboard.unlock === 'function') {
          navigator.keyboard.unlock();
        }
      } catch (_) { /* ignore */ }
    },
  };
}

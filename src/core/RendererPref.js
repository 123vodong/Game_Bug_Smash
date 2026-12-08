// src/core/RendererPref.js — Smart 3D default capability probe, renderer preference
// resolution, startup crash-guard, and clean switch URL builder.
// Zero framework imports; runs identically in browser startup and headless Node tests.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

export const RENDERER_PREF_KEY = 'bs.renderer';            // localStorage: 'auto' | '3d' | '2d'
export const BOOT_GUARD_KEY = 'bs.3d.booting';             // sessionStorage: '1' while 3D boots
export const FALLBACK_KEY = 'bs.3d.fallback';              // sessionStorage: fallback reason string
export const FALLBACK_TOASTED_KEY = 'bs.3d.fallback.seen'; // sessionStorage: '1' once toast shown
export const MIN_MAX_TEXTURE_SIZE = 2048;
export const THREE_SUPPORTED_SCENES = new Set([
  'menu', 'team', 'story', 'hunt', 'arena', 'lobby', 'custom', 'select',
]);
export const SOFTWARE_RENDERER_RE =
  /SwiftShader|llvmpipe|Microsoft Basic Render|Software Adapter|Software Rasterizer|Apple Software|Mesa OffScreen/i;

const FALLBACK_REASONS = new Set([
  'fallback_no_webgl2',
  'fallback_software',
  'fallback_crashed',
]);

function safeStorage(kind) {
  try {
    if (typeof window !== 'undefined') {
      const s = window[kind];
      return s && typeof s.getItem === 'function' ? s : null;
    }
    if (typeof globalThis === 'undefined') return null;
    const desc = Object.getOwnPropertyDescriptor(globalThis, kind);
    if (!desc || !Object.prototype.hasOwnProperty.call(desc, 'value')) return null;
    const s = desc.value;
    return s && typeof s.getItem === 'function' ? s : null;
  } catch {
    return null;
  }
}

function defaultLocalStorage() {
  return safeStorage('localStorage');
}

function defaultSessionStorage() {
  return safeStorage('sessionStorage');
}

function defaultLocation() {
  try {
    return typeof globalThis !== 'undefined' && globalThis.location ? globalThis.location : null;
  } catch {
    return null;
  }
}

function defaultCreateCanvas() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.document && typeof globalThis.document.createElement === 'function') {
      return globalThis.document.createElement('canvas');
    }
  } catch { /* ignore */ }
  return null;
}

function safeGet(store, key) {
  if (!store || typeof store.getItem !== 'function') return null;
  try { return store.getItem(key); } catch { return null; }
}

function safeSet(store, key, val) {
  if (!store || typeof store.setItem !== 'function') return;
  try { store.setItem(key, String(val)); } catch { /* ignore */ }
}

function safeRemove(store, key) {
  if (!store || typeof store.removeItem !== 'function') return;
  try { store.removeItem(key); } catch { /* ignore */ }
}

function inspectAndLoseContext(gl) {
  let maxTextureSize = 0;
  try {
    maxTextureSize = Number(gl.getParameter?.(gl.MAX_TEXTURE_SIZE)) || 0;
  } catch {
    maxTextureSize = 0;
  }
  let renderer = '';
  try {
    const dbg = gl.getExtension?.('WEBGL_debug_renderer_info');
    if (dbg && typeof gl.getParameter === 'function') {
      renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    }
  } catch {
    renderer = '';
  }
  try {
    gl.getExtension?.('WEBGL_lose_context')?.loseContext?.();
  } catch { /* ignore */ }
  return { maxTextureSize, renderer };
}

/**
 * Probe hardware-accelerated WebGL2 availability via a throwaway 1x1 canvas.
 * Immediately disposes the WebGL2 context and zeroes backing-store dimensions.
 */
export function probeWebGL2Capability(opts = {}) {
  const { createCanvas, document: docLike } = opts || {};
  const factory = typeof createCanvas === 'function'
    ? createCanvas
    : (docLike && typeof docLike.createElement === 'function'
      ? () => docLike.createElement('canvas')
      : defaultCreateCanvas);

  let canvas = null;
  try {
    canvas = factory();
    if (!canvas || typeof canvas.getContext !== 'function') {
      return { supported: false, reason: 'no_webgl2', maxTextureSize: 0, renderer: '' };
    }
    canvas.width = 1;
    canvas.height = 1;

    const baseAttrs = {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    };

    let gl = null;
    try {
      gl = canvas.getContext('webgl2', { ...baseAttrs, failIfMajorPerformanceCaveat: true });
    } catch {
      gl = null;
    }

    if (gl) {
      const { maxTextureSize, renderer } = inspectAndLoseContext(gl);
      if (SOFTWARE_RENDERER_RE.test(renderer)) {
        return { supported: false, reason: 'software', maxTextureSize, renderer };
      }
      if (maxTextureSize < MIN_MAX_TEXTURE_SIZE) {
        return { supported: false, reason: 'no_webgl2', maxTextureSize, renderer };
      }
      return { supported: true, reason: 'ok', maxTextureSize, renderer };
    }

    let softGl = null;
    try {
      softGl = canvas.getContext('webgl2', { ...baseAttrs, failIfMajorPerformanceCaveat: false });
    } catch {
      softGl = null;
    }

    if (softGl) {
      const { maxTextureSize, renderer } = inspectAndLoseContext(softGl);
      return { supported: false, reason: 'software', maxTextureSize, renderer };
    }

    return { supported: false, reason: 'no_webgl2', maxTextureSize: 0, renderer: '' };
  } catch {
    return { supported: false, reason: 'no_webgl2', maxTextureSize: 0, renderer: '' };
  } finally {
    if (canvas) {
      try {
        canvas.width = 0;
        canvas.height = 0;
      } catch { /* ignore */ }
    }
  }
}

/** Read saved renderer preference ('auto' | '3d' | '2d'), defaulting to 'auto'. */
export function getRendererPref(storage = undefined) {
  const st = storage !== undefined ? storage : defaultLocalStorage();
  const raw = String(safeGet(st, RENDERER_PREF_KEY) || '').trim().toLowerCase();
  if (raw === '3d' || raw === '2d' || raw === 'auto') return raw;
  return 'auto';
}

/** Save renderer preference ('auto' | '3d' | '2d') and clear session crash-guard flags. */
export function setRendererPref(pref, storage = undefined, session = undefined) {
  const norm = String(pref || '').trim().toLowerCase();
  const val = norm === '3d' || norm === '2d' || norm === 'auto' ? norm : 'auto';
  const st = storage !== undefined ? storage : defaultLocalStorage();
  const ss = session !== undefined ? session : defaultSessionStorage();
  safeSet(st, RENDERER_PREF_KEY, val);
  safeRemove(ss, BOOT_GUARD_KEY);
  safeRemove(ss, FALLBACK_KEY);
  safeRemove(ss, FALLBACK_TOASTED_KEY);
  return val;
}

/**
 * Resolve active renderer mode ('3d' | '2d') and decision reason.
 * Precedence: URL override > saved '2d' > crash-guard > saved '3d' > WebGL2 auto probe.
 */
export function resolveRendererMode(opts = {}) {
  const { search, storage, session, probeFn, location: locLike } = opts || {};
  const st = storage !== undefined ? storage : defaultLocalStorage();
  const ss = session !== undefined ? session : defaultSessionStorage();
  const rawSearch = search !== undefined
    ? search
    : (locLike && typeof locLike.search === 'string'
      ? locLike.search
      : (defaultLocation()?.search || ''));

  const pref = getRendererPref(st);

  let urlParam = '';
  try {
    const qs = new URLSearchParams(String(rawSearch || ''));
    urlParam = String(qs.get('renderer') || '').trim().toLowerCase();
  } catch {
    urlParam = '';
  }
  if (urlParam === '2d') return { mode: '2d', reason: 'url', pref, probe: null };
  if (urlParam === '3d') return { mode: '3d', reason: 'url', pref, probe: null };

  if (pref === '2d') return { mode: '2d', reason: 'saved', pref: '2d', probe: null };

  const booting = safeGet(ss, BOOT_GUARD_KEY) === '1';
  const tripped = safeGet(ss, FALLBACK_KEY);
  if (booting || tripped) {
    if (booting) {
      safeSet(ss, FALLBACK_KEY, 'fallback_crashed');
      safeRemove(ss, BOOT_GUARD_KEY);
    }
    return { mode: '2d', reason: 'fallback_crashed', pref, probe: null };
  }

  if (pref === '3d') return { mode: '3d', reason: 'saved', pref: '3d', probe: null };

  const probe = (typeof probeFn === 'function' ? probeFn : probeWebGL2Capability)();
  if (probe && probe.supported) {
    return { mode: '3d', reason: 'auto_webgl2', pref: 'auto', probe };
  }
  if (probe && probe.reason === 'software') {
    return { mode: '2d', reason: 'fallback_software', pref: 'auto', probe };
  }
  return { mode: '2d', reason: 'fallback_no_webgl2', pref: 'auto', probe: probe || null };
}

/** Mark 3D startup in progress (tripped into crash-guard if tab reloads before healthy). */
export function mark3dBootStart(session = undefined) {
  const ss = session !== undefined ? session : defaultSessionStorage();
  safeSet(ss, BOOT_GUARD_KEY, '1');
}

/** Mark 3D startup healthy and clear startup/fallback session guards. */
export function mark3dBootHealthy(session = undefined) {
  const ss = session !== undefined ? session : defaultSessionStorage();
  safeRemove(ss, BOOT_GUARD_KEY);
  safeRemove(ss, FALLBACK_KEY);
}

/** Trip 3D fallback guard for the current browser tab session. */
export function trip3dFallback(reason = 'fallback_crashed', session = undefined) {
  const ss = session !== undefined ? session : defaultSessionStorage();
  safeRemove(ss, BOOT_GUARD_KEY);
  safeSet(ss, FALLBACK_KEY, reason || 'fallback_crashed');
}

export const markBootStart = mark3dBootStart;
export const markBootOk = mark3dBootHealthy;
export const triggerFallbackTo2d = trip3dFallback;

/** Return a fallback toast reason at most once per tab session, then null. */
export function consumeFallbackToastReason(resolvedReason, session = undefined) {
  if (!FALLBACK_REASONS.has(resolvedReason)) return null;
  const ss = session !== undefined ? session : defaultSessionStorage();
  if (safeGet(ss, FALLBACK_TOASTED_KEY) === '1') return null;
  safeSet(ss, FALLBACK_TOASTED_KEY, '1');
  return resolvedReason;
}

/**
 * Build a clean reload URL preserving query parameters (scene, server, room, join, champ,
 * offline, sandbox, botLevel, touch, q) while stripping any stale `renderer` override.
 */
export function buildRendererSwitchUrl(_nextPref, locationLike = undefined) {
  const loc = locationLike !== undefined ? locationLike : defaultLocation();
  if (!loc) return '/';

  let origin = '';
  let pathname = '/';
  let search = '';
  let hash = '';

  if (typeof loc === 'string') {
    try {
      const u = new URL(loc, 'http://localhost');
      origin = /^https?:\/\//i.test(loc) ? u.origin : '';
      pathname = u.pathname || '/';
      search = u.search || '';
      hash = u.hash || '';
    } catch {
      return '/';
    }
  } else if (typeof loc.href === 'string' && !loc.pathname && !loc.search) {
    try {
      const u = new URL(loc.href);
      origin = u.origin;
      pathname = u.pathname || '/';
      search = u.search || '';
      hash = u.hash || '';
    } catch {
      return '/';
    }
  } else {
    origin = typeof loc.origin === 'string' && loc.origin !== 'null' ? loc.origin : '';
    pathname = typeof loc.pathname === 'string' && loc.pathname ? loc.pathname : '/';
    search = typeof loc.search === 'string' ? loc.search : '';
    hash = typeof loc.hash === 'string' ? loc.hash : '';
  }

  const params = new URLSearchParams(search);
  params.delete('renderer');
  const qs = params.toString();
  return `${origin}${pathname}${qs ? `?${qs}` : ''}${hash}`;
}

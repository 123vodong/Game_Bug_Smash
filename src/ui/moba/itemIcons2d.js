// src/ui/moba/itemIcons2d.js — 2D Phaser texture bridge for MOBA SVG item emblems.
// Rasterizes the 41 painted SVG emblems (plus fallback) into 64x64 Phaser CanvasTextures
// once per TextureManager so MobaHud, ShopPanel, Scoreboard, and EndScreen share them.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

import { ITEM_ICONS_A } from '../../three/hud/item-icons-a.js';
import { ITEM_ICONS_B, ITEM_FALLBACK_SVG } from '../../three/hud/item-icons-b.js';

const ITEM_SVG = { ...ITEM_ICONS_A, ...ITEM_ICONS_B };
const TEX_SIZE = 64;

export const ITEM_TEX_PREFIX = 'bs_item_';

const managerState = new WeakMap();

/** Normalize an SVG snippet for Image data-URI decoding at 64x64. */
function normalizeSvg(svgStr) {
  if (typeof svgStr !== 'string') return '';
  return svgStr.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
    let a = attrs || '';
    if (!/\bxmlns\s*=/.test(a)) a = ` xmlns="http://www.w3.org/2000/svg"${a}`;
    if (/\bwidth\s*=/.test(a)) a = a.replace(/\bwidth\s*=\s*["'][^"']*["']/i, `width="${TEX_SIZE}"`);
    else a += ` width="${TEX_SIZE}"`;
    if (/\bheight\s*=/.test(a)) a = a.replace(/\bheight\s*=\s*["'][^"']*["']/i, `height="${TEX_SIZE}"`);
    else a += ` height="${TEX_SIZE}"`;
    return `<svg${a}>`;
  });
}

/** Texture key for an item id (falls back to the cyber-crate emblem if unknown). */
export function itemTexKey(id) {
  return ITEM_TEX_PREFIX + (id && ITEM_SVG[id] ? id : '_fallback');
}

/** True once the Phaser TextureManager holds the rasterized emblem for `id`. */
export function hasItemTexture(scene, id) {
  return !!(scene?.textures && scene.textures.exists(itemTexKey(id)));
}

/**
 * Ensure all MOBA item SVG emblems are rasterized into `scene.textures` once per TextureManager.
 * Notifies `onReady` in batches as textures finish decoding (or asynchronously if already ready),
 * auto-unsubscribes on scene shutdown, and returns an unsubscribe function.
 */
export function ensureItemTextures(scene, onReady) {
  const textures = scene?.textures;
  if (!textures || typeof Image === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let state = managerState.get(textures);
  if (!state) {
    state = { started: false, done: false, listeners: new Set() };
    managerState.set(textures, state);
  }

  let unsub = () => {};
  if (typeof onReady === 'function') {
    let active = true;
    const invoke = () => {
      if (!active || !scene.textures || scene.sys?.isDestroyed) return;
      try { onReady(); } catch (_) { /* ignore listener errors */ }
    };
    const remove = () => {
      active = false;
      state.listeners.delete(invoke);
    };
    unsub = remove;

    if (state.done) {
      if (typeof queueMicrotask === 'function') queueMicrotask(invoke);
      else Promise.resolve().then(invoke);
    } else {
      state.listeners.add(invoke);
    }

    scene.events?.once?.('shutdown', remove);
    scene.events?.once?.('destroy', remove);
  }

  if (state.started) return unsub;
  state.started = true;

  const entries = [...Object.entries(ITEM_SVG), ['_fallback', ITEM_FALLBACK_SVG]];
  let remaining = entries.length;
  let rafId = 0;

  const flushListeners = () => {
    rafId = 0;
    const snapshot = Array.from(state.listeners);
    for (let i = 0; i < snapshot.length; i++) {
      try { snapshot[i](); } catch (_) { /* ignore listener errors */ }
    }
  };

  const scheduleNotify = () => {
    if (remaining <= 0) {
      if (rafId) {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        else clearTimeout(rafId);
        rafId = 0;
      }
      state.done = true;
      flushListeners();
      state.listeners.clear();
      return;
    }
    if (rafId || !state.listeners.size) return;
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(flushListeners);
    } else {
      rafId = setTimeout(flushListeners, 16);
    }
  };

  for (let i = 0; i < entries.length; i++) {
    const [id, rawSvg] = entries[i];
    const key = ITEM_TEX_PREFIX + id;
    if (textures.exists(key)) {
      remaining--;
      continue;
    }

    const svg = normalizeSvg(rawSvg);
    if (!svg) {
      remaining--;
      continue;
    }

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        if (textures.game !== null && !textures.exists(key)) {
          const canvas = document.createElement('canvas');
          canvas.width = TEX_SIZE;
          canvas.height = TEX_SIZE;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
            ctx.drawImage(img, 0, 0, TEX_SIZE, TEX_SIZE);
            textures.addCanvas(key, canvas);
          }
        }
      } catch (_) { /* texture manager may be torn down */ }
      remaining--;
      scheduleNotify();
    };
    img.onerror = () => {
      remaining--;
      scheduleNotify();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  if (remaining <= 0) {
    state.done = true;
    const flushDone = () => {
      flushListeners();
      state.listeners.clear();
    };
    if (typeof queueMicrotask === 'function') queueMicrotask(flushDone);
    else Promise.resolve().then(flushDone);
  }

  return unsub;
}

/**
 * Bind an item emblem texture to a Phaser Image, falling back to an emoji Text object
 * while textures are still decoding (or hiding both when `itemId` is empty).
 */
export function applyItemIcon(scene, imgObj, fallbackTextObj, itemId, displaySize, fallbackEmoji = '') {
  const okImg = !!(imgObj && imgObj.scene);
  const okTxt = !!(fallbackTextObj && fallbackTextObj.scene);

  if (!itemId) {
    if (okImg) imgObj.setVisible(false);
    if (okTxt) fallbackTextObj.setText('').setVisible(false);
    return false;
  }

  if (okImg && hasItemTexture(scene, itemId)) {
    const key = itemTexKey(itemId);
    if (imgObj.texture?.key !== key) imgObj.setTexture(key);
    if (displaySize) imgObj.setDisplaySize(displaySize, displaySize);
    if (!imgObj.visible) imgObj.setVisible(true);
    if (okTxt && fallbackTextObj.visible) fallbackTextObj.setVisible(false);
    return true;
  }

  if (okImg && imgObj.visible) imgObj.setVisible(false);
  if (okTxt) fallbackTextObj.setText(fallbackEmoji || '').setVisible(true);
  return false;
}

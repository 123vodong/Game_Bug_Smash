// src/ui/moba/skillIcons2d.js - Lazy on-demand 2D Phaser CanvasTexture bridge (64x64) for MOBA skills,
// Code Augments, and Summoner Spells. Rasterizes only requested keys per TextureManager with rAF batching.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

import { getSkillSvg, hasSkillIcon, SKILL_STANCE_ICONS } from '../../three/hud/skill-icons.js';
import {
  getAugmentSvg,
  getSpellSvg,
  AUGMENT_ICONS,
  SPELL_ICONS_FULL,
} from '../../three/hud/augment-spell-icons.js';

export const SKILL_TEX_PREFIX = 'bs_sk_';
export const AUGMENT_TEX_PREFIX = 'bs_aug_';
export const SPELL_TEX_PREFIX = 'bs_sp_';

const TEX_SIZE = 64;
const SKILL_SLOTS = ['q', 'w', 'e', 'r'];

const managerState = new WeakMap();

/** Normalize an SVG snippet for Image data-URI decoding at 64x64. */
function normalizeSvg(svgStr) {
  if (typeof svgStr !== 'string' || !svgStr) return '';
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

function getOrCreateState(textures) {
  let state = managerState.get(textures);
  if (!state) {
    state = {
      inFlight: new Set(),
      failed: new Set(),
      listeners: new Map(),
      dirtyKeys: new Set(),
      rafId: 0,
    };
    managerState.set(textures, state);
  }
  return state;
}

function scheduleFlush(state) {
  if (state.rafId || !state.dirtyKeys.size) return;
  const flush = () => {
    state.rafId = 0;
    const toCall = new Set();
    for (const key of state.dirtyKeys) {
      const bucket = state.listeners.get(key);
      if (bucket) {
        for (const fn of bucket) toCall.add(fn);
        state.listeners.delete(key);
      }
    }
    state.dirtyKeys.clear();
    for (const fn of toCall) {
      try { fn(); } catch (_) { /* ignore listener errors */ }
    }
  };
  if (typeof requestAnimationFrame === 'function') {
    state.rafId = requestAnimationFrame(flush);
  } else {
    state.rafId = setTimeout(flush, 16);
  }
}

/**
 * Lazily queue a list of `{ key, rawSvg }` entries into `scene.textures` with deduplicated decoding,
 * rAF listener coalescing, and automatic unsubscribe on scene shutdown/destroy.
 */
function queueSvgTextures(scene, items, onReady) {
  const textures = scene?.textures;
  if (!textures || typeof Image === 'undefined' || typeof document === 'undefined' || !items.length) {
    return () => {};
  }

  const state = getOrCreateState(textures);
  const trackedKeys = [];
  let active = true;

  const invoke = typeof onReady === 'function'
    ? () => {
        if (!active || !scene.textures || scene.sys?.isDestroyed) return;
        try { onReady(); } catch (_) { /* ignore listener errors */ }
      }
    : null;

  const remove = () => {
    if (!active) return;
    active = false;
    if (invoke) {
      for (let i = 0; i < trackedKeys.length; i++) {
        const key = trackedKeys[i];
        const bucket = state.listeners.get(key);
        if (bucket) {
          bucket.delete(invoke);
          if (!bucket.size) state.listeners.delete(key);
        }
      }
    }
    scene.events?.off?.('shutdown', remove);
    scene.events?.off?.('destroy', remove);
  };

  if (invoke) {
    scene.events?.once?.('shutdown', remove);
    scene.events?.once?.('destroy', remove);
  }

  let anyAlreadyReady = false;
  let anyPending = false;

  for (let i = 0; i < items.length; i++) {
    const { key, rawSvg } = items[i];
    if (!key || !rawSvg) continue;

    if (textures.exists(key)) {
      anyAlreadyReady = true;
      continue;
    }

    if (state.failed.has(key)) continue;

    if (invoke) {
      let bucket = state.listeners.get(key);
      if (!bucket) {
        bucket = new Set();
        state.listeners.set(key, bucket);
      }
      bucket.add(invoke);
      trackedKeys.push(key);
    }
    anyPending = true;

    if (state.inFlight.has(key)) continue;

    const svg = normalizeSvg(rawSvg);
    if (!svg) {
      state.failed.add(key);
      state.listeners.delete(key);
      continue;
    }

    state.inFlight.add(key);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      state.inFlight.delete(key);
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
      state.dirtyKeys.add(key);
      scheduleFlush(state);
    };
    img.onerror = () => {
      state.inFlight.delete(key);
      state.failed.add(key);
      state.listeners.delete(key);
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  if (invoke && anyAlreadyReady) {
    const fireReady = () => {
      invoke();
      if (!anyPending) remove();
    };
    if (typeof queueMicrotask === 'function') queueMicrotask(fireReady);
    else Promise.resolve().then(fireReady);
  } else if (invoke && !anyPending) {
    remove();
  }

  return remove;
}

/** Texture key for a champion skill slot (optional stance override if registered). */
export function skillTexKey(champId, slot, stance = '') {
  if (typeof champId !== 'string' || !champId || typeof slot !== 'string' || !slot) {
    return null;
  }
  if (typeof stance === 'string' && stance && Object.hasOwn(SKILL_STANCE_ICONS, `${champId}.${slot}.${stance}`)) {
    return `${SKILL_TEX_PREFIX}${champId}_${slot}_${stance}`;
  }
  if (hasSkillIcon(champId, slot)) {
    return `${SKILL_TEX_PREFIX}${champId}_${slot}`;
  }
  return null;
}

/** Texture key for a Code Augment ID (falls back to the silver chip emblem if unknown). */
export function augmentTexKey(augId) {
  return AUGMENT_TEX_PREFIX + (typeof augId === 'string' && Object.hasOwn(AUGMENT_ICONS, augId) ? augId : '_fallback');
}

/** Texture key for a Summoner Spell ID (falls back to the keycap-bolt emblem if unknown). */
export function spellTexKey(spellId) {
  return SPELL_TEX_PREFIX + (typeof spellId === 'string' && Object.hasOwn(SPELL_ICONS_FULL, spellId) ? spellId : '_fallback');
}

/** True once `scene.textures` holds the rasterized texture for a champion skill. */
export function hasSkillTexture(scene, champId, slot, stance = '') {
  const key = skillTexKey(champId, slot, stance);
  return !!(key && scene?.textures && scene.textures.exists(key));
}

/** True once `scene.textures` holds the rasterized texture for a Code Augment. */
export function hasAugmentTexture(scene, augId) {
  return !!(scene?.textures && scene.textures.exists(augmentTexKey(augId)));
}

/** True once `scene.textures` holds the rasterized texture for a Summoner Spell. */
export function hasSpellTexture(scene, spellId) {
  return !!(scene?.textures && scene.textures.exists(spellTexKey(spellId)));
}

function collectChampSkillItems(champId, seen, out) {
  if (typeof champId !== 'string' || !champId) return;
  for (let i = 0; i < SKILL_SLOTS.length; i++) {
    const slot = SKILL_SLOTS[i];
    const key = skillTexKey(champId, slot);
    if (key && !seen.has(key)) {
      const rawSvg = getSkillSvg(champId, slot);
      if (rawSvg) {
        seen.add(key);
        out.push({ key, rawSvg });
      }
    }
    const prefix = `${champId}.${slot}.`;
    for (const stKey of Object.keys(SKILL_STANCE_ICONS)) {
      if (!stKey.startsWith(prefix)) continue;
      const stance = stKey.slice(prefix.length);
      const texKey = skillTexKey(champId, slot, stance);
      if (texKey && !seen.has(texKey)) {
        seen.add(texKey);
        out.push({ key: texKey, rawSvg: SKILL_STANCE_ICONS[stKey] });
      }
    }
  }
}

/** Lazily rasterize the 4 skill textures (Q/W/E/R) for one champion into `scene.textures`. */
export function ensureSkillTextures(scene, champId, onReady) {
  const items = [];
  collectChampSkillItems(champId, new Set(), items);
  return queueSvgTextures(scene, items, onReady);
}

/** Alias for `ensureSkillTextures` for callers referencing the explicit per-champion name. */
export function ensureSkillTexturesForChamp(scene, champId, onReady) {
  return ensureSkillTextures(scene, champId, onReady);
}

/** Optional on-demand batch prefetcher for multiple champions' skills. */
export function prefetchSkillBatch(scene, champIds, onReady) {
  const list = Array.isArray(champIds) ? champIds : (champIds ? [champIds] : []);
  const seen = new Set();
  const items = [];
  for (let i = 0; i < list.length; i++) {
    collectChampSkillItems(list[i], seen, items);
  }
  return queueSvgTextures(scene, items, onReady);
}

/** Lazily rasterize the requested Summoner Spell textures into `scene.textures`. */
export function ensureSpellTextures(scene, spellIds, onReady) {
  const list = Array.isArray(spellIds) ? spellIds : (spellIds ? [spellIds] : []);
  const seen = new Set();
  const items = [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    if (!id) continue;
    const key = spellTexKey(id);
    if (!seen.has(key)) {
      seen.add(key);
      items.push({ key, rawSvg: getSpellSvg(id) });
    }
  }
  return queueSvgTextures(scene, items, onReady);
}

/** Lazily rasterize the requested Code Augment textures into `scene.textures`. */
export function ensureAugmentTextures(scene, augIds, onReady) {
  const list = Array.isArray(augIds) ? augIds : (augIds ? [augIds] : []);
  const seen = new Set();
  const items = [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    if (!id) continue;
    const key = augmentTexKey(id);
    if (!seen.has(key)) {
      seen.add(key);
      items.push({ key, rawSvg: getAugmentSvg(id) });
    }
  }
  return queueSvgTextures(scene, items, onReady);
}

function bindTextureOrFallback(scene, imgObj, fallbackTextObj, key, displaySize, fallbackText) {
  const okImg = !!(imgObj && imgObj.scene);
  const okTxt = !!(fallbackTextObj && fallbackTextObj.scene);

  if (okImg && key && scene?.textures?.exists(key)) {
    if (imgObj.texture?.key !== key) imgObj.setTexture(key);
    if (displaySize) imgObj.setDisplaySize(displaySize, displaySize);
    if (!imgObj.visible) imgObj.setVisible(true);
    if (okTxt && fallbackTextObj.visible) fallbackTextObj.setVisible(false);
    return true;
  }

  if (okImg && imgObj.visible) imgObj.setVisible(false);
  if (okTxt) fallbackTextObj.setText(fallbackText || '').setVisible(true);
  return false;
}

/** Bind a rasterized champion skill texture to a Phaser Image, falling back cleanly while decoding. */
export function applySkillIcon(scene, imgObj, fallbackTextObj, champId, slot, displaySize, fallbackEmoji = '', stance = '') {
  if (!champId || !slot) {
    if (imgObj && imgObj.scene) imgObj.setVisible(false);
    if (fallbackTextObj && fallbackTextObj.scene) fallbackTextObj.setText('').setVisible(false);
    return false;
  }
  return bindTextureOrFallback(scene, imgObj, fallbackTextObj, skillTexKey(champId, slot, stance), displaySize, fallbackEmoji);
}

/** Bind a rasterized Summoner Spell texture to a Phaser Image, falling back cleanly while decoding. */
export function applySpellIcon(scene, imgObj, fallbackTextObj, spellId, displaySize, fallbackEmoji = '') {
  if (!spellId) {
    if (imgObj && imgObj.scene) imgObj.setVisible(false);
    if (fallbackTextObj && fallbackTextObj.scene) fallbackTextObj.setText('').setVisible(false);
    return false;
  }
  return bindTextureOrFallback(scene, imgObj, fallbackTextObj, spellTexKey(spellId), displaySize, fallbackEmoji);
}

/** Bind a rasterized Code Augment texture to a Phaser Image, falling back cleanly while decoding. */
export function applyAugmentIcon(scene, imgObj, fallbackTextObj, augId, displaySize, fallbackEmoji = '') {
  if (!augId) {
    if (imgObj && imgObj.scene) imgObj.setVisible(false);
    if (fallbackTextObj && fallbackTextObj.scene) fallbackTextObj.setText('').setVisible(false);
    return false;
  }
  return bindTextureOrFallback(scene, imgObj, fallbackTextObj, augmentTexKey(augId), displaySize, fallbackEmoji);
}

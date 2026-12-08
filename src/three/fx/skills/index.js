// Per-skill VFX registry: champion id -> slot (q/w/e/r/atk) -> { cast(k,m), land(k,m,x,y), fl? }, plus summoner spells (D/F).
// Lazy-loads per-champion skill modules on demand so matches only download the active champions' VFX instead of all 36.
// Generic kind mapping (true radius/range telegraphs) always remains the fallback + fairness baseline until loaded.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import spells from './spells.js';
export { createKit } from './kit.js';

const SKILL_LOADERS = Object.freeze({
  pixel: () => import('./pixel.js'),
  stack: () => import('./stack.js'),
  ops: () => import('./ops.js'),
  tester: () => import('./tester.js'),
  zero: () => import('./zero.js'),
  model: () => import('./model.js'),
  guard: () => import('./guard.js'),
  cleaner: () => import('./cleaner.js'),
  courier: () => import('./courier.js'),
  embedded: () => import('./embedded.js'),
  dev: () => import('./dev.js'),
  appdev: () => import('./appdev.js'),
  sprint: () => import('./sprint.js'),
  cache: () => import('./cache.js'),
  hr: () => import('./hr.js'),
  lint: () => import('./lint.js'),
  barista: () => import('./barista.js'),
  oncall: () => import('./oncall.js'),
  lex: () => import('./lex.js'),
  closer: () => import('./closer.js'),
  growth: () => import('./growth.js'),
  wire: () => import('./wire.js'),
  indie: () => import('./indie.js'),
  mod: () => import('./mod.js'),
  ledger: () => import('./ledger.js'),
  roadmap: () => import('./roadmap.js'),
  recruiter: () => import('./recruiter.js'),
  arch: () => import('./arch.js'),
  cloudy: () => import('./cloudy.js'),
  router: () => import('./router.js'),
  em: () => import('./em.js'),
  cabler: () => import('./cabler.js'),
  viral: () => import('./viral.js'),
  clip: () => import('./clip.js'),
  ticket: () => import('./ticket.js'),
  aide: () => import('./aide.js'),
});

export const SKILL_IDS = Object.freeze(Object.keys(SKILL_LOADERS));

// Dynamically populated as individual champion skill modules load.
export const REGISTRY = {};

const _pending = new Map();

function isKnownSkillId(champId) {
  return typeof champId === 'string' && Object.prototype.hasOwnProperty.call(SKILL_LOADERS, champId);
}

export function isSkillLoaded(champId) {
  return typeof champId === 'string' && Object.prototype.hasOwnProperty.call(REGISTRY, champId);
}

/**
 * Lazily load a single champion's skill VFX module into REGISTRY.
 * Idempotent and deduplicated across concurrent callers; resolves null for unknown ids or fetch failures.
 */
export function ensureSkill(champId) {
  if (!isKnownSkillId(champId)) return Promise.resolve(null);
  if (Object.prototype.hasOwnProperty.call(REGISTRY, champId)) {
    return Promise.resolve(REGISTRY[champId]);
  }
  const existing = _pending.get(champId);
  if (existing) return existing;

  const p = SKILL_LOADERS[champId]()
    .then((mod) => {
      const entry = (mod && (mod.default || mod)) || null;
      if (entry) REGISTRY[champId] = entry;
      return entry;
    })
    .catch((err) => {
      _pending.delete(champId);
      console.warn('[fx/skills] lazy load failed:', champId, err);
      return null;
    });

  _pending.set(champId, p);
  return p;
}

/**
 * Preload skill VFX modules for an iterable of champion ids (or a single id).
 */
export function preloadSkills(champIds) {
  if (!champIds) return Promise.resolve([]);
  const iterable = typeof champIds === 'string' ? [champIds] : champIds;
  const seen = new Set();
  const tasks = [];
  for (const id of iterable) {
    if (!isKnownSkillId(id) || seen.has(id)) continue;
    seen.add(id);
    tasks.push(ensureSkill(id));
  }
  return tasks.length ? Promise.all(tasks) : Promise.resolve([]);
}

/**
 * Preload all 36 champion skill VFX modules (intended for lab/audit tools).
 */
export function preloadAllSkills() {
  return preloadSkills(SKILL_IDS);
}

/**
 * Synchronous skill handler lookup. If a valid champion's module is not yet loaded,
 * triggers background loading via ensureSkill() and returns null cleanly as a fallback.
 */
export function resolveSkill(champ, slot) {
  if (!champ) return null;
  const c = REGISTRY[champ];
  if (c) return c[slot] || null;
  if (isKnownSkillId(champ)) {
    ensureSkill(champ);
  }
  return null;
}

export const resolveSpell = (id) => spells[id] || null;
